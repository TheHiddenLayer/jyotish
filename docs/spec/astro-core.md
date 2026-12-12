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
| SS | Sūrya Siddhānta, tr. E. Burgess (1860), as hosted at `https://www.swaveda.com/texts/surya-siddhanta/<chapter>/`. Chapter.verse. |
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
saṃkrānti in the panchanga spec, would call SE outside the file range; the ≥30-day margin covers one lunation
plus time-zone and ΔT shifts.) Every internal SE call must additionally assert
`2378496.548 ≤ jdUt ≤ 2597641.493`.

> **E5:** these four values are no longer hand-set constants. They are the output of `ephemerisRange()` (§1.3.1) for
> the bundled files, and every engine range check reads that output.

#### 1.3.1 `ephemerisRange()`: the usable range of the files present (E5)

The engine derives its range from the ephemeris files it finds. It does this once, in `initEphemeris`, right after
`set_ephe_path`. All units are days. JD values are IEEE doubles.

1. **Blocks.** SE-GEN 2.1.1: "Each Swiss Ephemeris file covers a period of 600 years". The planetary file
   `sepl_NN.se1` and the Moon file `semo_NN.se1`, with NN a multiple of 6 written with two digits, cover the years
   100·NN to 100·NN + 599 CE. The SE-GEN 2.1.1 table lists "sepl_18.se1 semo_18.se1 seas_18.se1 1800 CE - 2399 CE".
   - Block NN is **present** when both `sepl_NN.se1` and `semo_NN.se1` exist in the ephemeris directory. This is a
     file-existence check only, with no hashing and no header read. The asteroid file `seas_NN.se1` is not required.
   - This pass bundles only block 18. Pre-1800 blocks and BCE files (`seplmNN`) are deferred (SCOPE). Items 1, 2 and
     4 cover them unchanged. Item 3's last check does not: see the note after item 3.
   - A corrupt or empty file of the block next to the run is still opened by SE during the item 3 bisection. SE
     2.10.04 then fails that call and the next one as well (COMPUTED, `p_empty3.cjs`: with an empty `sepl_12.se1`
     beside block 18, the Sun at T_s − 1 returns −1, and so does the Sun at T_s + 1 right after it). The item 3
     precondition then throws `INTERNAL`: the app does not start, and never runs on Moshier.
2. **Run and nominal bounds.** Take the maximal run of present blocks NN_lo, NN_lo + 6, …, NN_hi that contains 18.
   - If block 18 is not present, `initEphemeris` throws `EphemerisError('EPHEMERIS_FILE', …)` and names the missing
     file(s). The app never starts on Moshier.
   - The nominal bounds are JD TT at 0h:
     ```
     T_s = julday(100·NN_lo, 1, 1, 0, cal)
     T_e = julday(100·NN_hi + 600, 1, 1, 0, cal)
     ```
     `cal` is Gregorian for years ≥ 1600 and Julian before, as in SE's `gen_filename_range` (sweph.c).
   - For the bundled files: T_s = 2378496.5 (1800-01-01) and T_e = 2597641.5 (2400-01-01). Both are checked against
     the USNO Julian Date converter (vector E5-RNG-01).
3. **Usable bounds (UT).** The predicate `ok(t)` is true when, for every body b in {Sun, Moon, Mercury, Venus, Mars,
   Jupiter, Saturn, true node}, `calc_ut(t, b, SEFLG_SWIEPH|SEFLG_SPEED)` returns `flag ≥ 0` and
   `flag & SEFLG_SWIEPH ≠ 0`. The mean node is left out because it is analytical and always reports `SEFLG_SWIEPH`
   (§1.3, first trap).
   ```
   lo = T_s − 1;  hi = T_s + 1                  // require ok(lo) = false and ok(hi) = true, else INTERNAL
   repeat 40 times: m = (lo + hi) / 2;  if ok(m) then hi = m else lo = m
   jdUtMin = ceil(hi · 1000) / 1000
   lo = T_e − 1;  hi = T_e + 1                  // require ok(lo) = true and ok(hi) = false, else INTERNAL
   repeat 40 times: m = (lo + hi) / 2;  if ok(m) then lo = m else hi = m
   jdUtMax = floor(lo · 1000) / 1000
   require T_s < jdUtMin < T_s + 0.1 and T_e − 0.1 < jdUtMax < T_e, else INTERNAL
   ```
   Rounding inward to 0.001 d (86.4 s) keeps both ends on the usable side.
   - **The last check assumes a small ΔT** (corrected in E5 fix round 1). It compares TT block edges with UT
     instants: jdUtMin ≈ T_s − ΔT(T_s) + p and jdUtMax ≈ T_e − ΔT(T_e). p is the light-time push of the slowest
     body (Saturn, 0.046–0.064 d for 8.0–11.1 AU; 0.0475 d at 1800). So the check holds only while ΔT(T_s) < p and ΔT(T_e) < 0.1 d.
   - **ΔT at block edges** (COMPUTED, pyswisseph 2.10.03 `deltat`):

     | Edge | 0 CE | 600 | 1200 | 1800 | 2400 | 3000 | 3600 |
     |---|---|---|---|---|---|---|---|
     | ΔT (d) | 0.1227 | 0.0535 | 0.0094 | 0.0002 | 0.0060 | 0.0381 | 0.0968 |

   - **What passes.** Runs that start at 1200 CE or later and end by 3600 CE pass; the bundled run passes.
   - **What fails.** A run that starts at 0 CE fails the start check, and one that starts at 600 CE passes or fails
     depending on Saturn's distance. `initEphemeris` would then throw INTERNAL, and the app would not start.
   - **For the pre-1800 follow-up.** Bound both ends by ΔT:
     `T_s − ΔT(T_s) < jdUtMin < T_s − ΔT(T_s) + 0.1` and `T_e − ΔT(T_e) − 0.1 < jdUtMax < T_e − ΔT(T_e)`. For the
     bundled files this gives the same result.
4. **Civil limits.** Every whole UT day of an accepted civil date keeps a 30-day margin to the usable range. That
   margin is the one of REVIEW change 2: it covers one lunation, saṃkrānti searches, time zones and ΔT.
   - `civilMin` = the earliest Gregorian date D with `julday(D, 0h) ≥ jdUtMin + 30`.
   - `civilMax` = the latest Gregorian date D with `julday(D, 0h) + 1 ≤ jdUtMax − 30`.
5. **Result.**
   ```
   EphemerisRange = { blocks: number[]            // present blocks of the run, ascending (bundled: [18])
                      nominalJdTt: [T_s, T_e],
                      jdUtMin, jdUtMax,
                      civilMin: {year, month, day}, civilMax: {year, month, day} }
   ```
   - The value is frozen and cached. `ephemerisRange()` returns it and throws `INTERNAL` before `initEphemeris`.
   - `assertJdUtInRange` and the engine's civil-date check read this value.
   - The renderer validates dates before IPC using the static copies `CIVIL_DATE_MIN`, `CIVIL_DATE_MAX` and the JD
     bounds in `src/shared/constants/time.ts` (owner E4c). They must equal `ephemerisRange()` for the bundled files,
     and an E5 test asserts it.

Bundled files (COMPUTED, sweph 2.10.04, `p4.cjs`; first usable UT instant per body):

| Body | Sun | Moon | Mercury | Venus | Mars | Jupiter | Saturn | true node |
|---|---|---|---|---|---|---|---|---|
| first JD UT | 2378496.5054631 | 2378496.4997996 | 2378496.5038727 | 2378496.5038603 | 2378496.5127363 | 2378496.5239254 | 2378496.5473000 | 2378496.4997845 |

All bodies stop at 2597641.4939864 (2400-01-01 0h TT − ΔT 519.58 s), with or without `SEFLG_SPEED`/`SEFLG_SIDEREAL`.
This gives `jdUtMin = 2378496.548` and `jdUtMax = 2597641.493`. `civilMin = 1800-02-01`: JD 2378527.5 ≥ 2378526.548,
while 1800-01-31 (2378526.5) fails. `civilMax = 2399-11-30`: 2597609.5 + 1 ≤ 2597611.493, while 2399-12-01
(2597610.5 + 1) fails. These are exactly the hand-set values above.

Why these ends: SE 2.10.04 opens a file by its nominal 600-year block, not by the file header. The sepl_18 header
runs to 2400-01-10. At the start, each body's light-time pushes the ephemeris instant it needs back before
1800-01-01 0h TT; for Saturn that is about 0.047 d, the latest. At the end, ΔT moves 2400-01-01 0h TT to
UT 2597641.49399.

**The oracle does not reproduce this.**
- With the same files, pyswisseph 2.10.03 still selects files by the header range and returns `SEFLG_SWIEPH` at
  JD UT 2597642.5, i.e. 2400-01-02 (COMPUTED). Its start (2378496.54729675) rounds to the same 2378496.548.
- So `ephemerisRange` is not in the cross-check dump. The TypeScript tests pin it to vectors E5-RNG-01..03 and to the
  values above.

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

Nearness to a boundary is judged in **time**, not in arc (E12, §1.4.1–§1.4.14). For the Lagna in every varga, and
for the Moon's sign, nakṣatra and pada and the vāra, the engine reports the instants at which each fact changes
around the recorded birth time and inside its uncertainty window. The former arc test (`core.boundaryWarningArcmin`,
default 2′, an app convention with no classical source) is removed (§1.4.9). One arc threshold cannot stand for one
birth-time uncertainty: 2′ is about 8 s of Lagna motion but about 4 min of Moon motion.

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

#### 1.4.1 Birth-time sensitivity: what is computed (E12; PF E12, plan-final D36, D37)

A recorded birth time is known only to within some uncertainty `U`. For each discrete fact below the engine reports:
- the **stability window**: the nearest change before and after the recorded instant;
- every change **inside the uncertainty window** `[birth − U, birth + U]`;
- a **status**: `stable`, `unstable` or `belowResolution`.

Basis: NS §2.26 (stability windows by root-finding; "resolution honesty"), CAN-059, and R36 / INV-059 / CAN-066 (every
emitted edge is a boundary of the classification predicate, to ≤ 1 ms). Jagannatha Hora offers the same per-varga
quantity (JHB, §1.4.13: right-clicking a divisional chart gives the "time to be added or subtracted to change the
lagna"; secondary). The windows, the status rule and the warning thresholds are **app conventions**: no classical text
defines them. The classifications they test are the classical ones, from the sections cited in the table.

**Facts**, in output order:

| # | `fact` | `varga` | `value` | Classification `c(t)` | Defined in |
|---|---|---|---|---|---|
| 1 | `lagna` | each varga the chart computes, in chart order (`SHODASHAVARGA_KEYS`, then `EXTRA_VARGA_KEYS`; D150 only when `vargas.experimental`) | varga sign 0..11 | `vargaSign(lagna(t), V, settings)` | §5.1; vargas §1.2, §1.3, §2–§4, with the chart's methods |
| 2 | `moonSign` | null | sign 0..11 | `signIndex(moon(t))` | §1.4 |
| 3 | `moonNakshatra` | null | 0..26 | `nakshatraOf(moon(t)).index` | jaimini-misc §10.1 (multiply first: `q = floor(λ·108/360)`, `nak = floor(q/4)`) |
| 4 | `moonPada` | null | pada index 0..107 (pada = `idx mod 4 + 1`, nakṣatra = `floor(idx/4)`) | `nakshatraOf(moon(t)).padaIndex` | jaimini-misc §10.1 |
| 5 | `vara` | null | weekday 0..6 (0 = Sunday), or null | `vedicDayAt(t).vara?.index ?? null`, the weekday read with the date-line shift of the clock at that day's sunrise (§1.4.5 "Vāra") | §6.4.3; unknown-time UT-10.7 |

- `lagna(t)` is the §5.1 Lagna at `t`: `houses_ex2` with `SEFLG_SIDEREAL`, the chart's ayanamsa and the chart's
  latitude and longitude.
- `moon(t)` is the chart's own Moon longitude at `t`: the §2.1 sidereal position under the chart's settings
  (topocentric iff `core.positions.topocentric`). It is the function that gives `bodies.Mo.lon`.
- The value at the birth instant is the chart's own value: D1 `lagna.sign`, each `vargas.charts[V].lagnaSign`,
  `bodies.Mo.sign`, `bodies.Mo.nakshatra.index`, `bodies.Mo.nakshatra.padaIndex` and `day.vara.index`.
- `moonSign` is not in PF E12 item 1. It is added because the arc test it replaces covered the Moon's sign, and the
  Moon's sign (Chandra lagna) is the reference for transits.
- The Lagna's nakṣatra (also covered by the arc test) is not a separate fact. The Lagna's pada is its D9 sign
  (`padaIndex mod 12` is the navāṃśa sign), and every Lagna nakṣatra edge is a D9 edge.
- Not computed in this pass:
  - the hora lord. NS CAN-059 and UX-010 (MUST) and NS §5.4.3 list it; PF E12 and plan-final E12 do not
    (§1.4.14 item 6);
  - the varga signs of other points (Gulika, HL, GL, the grahas) and bhāva placements, NS §2.26's lazy facts;
  - the dasha boundary shift of NS §2.26 and §5.4.3 (not in PF E12 or plan-final E12).

**When it is computed.** `ChartResult.sensitivity` is computed iff `opts.sensitivity` is true (D36: default true for
the natal chart; false for transit, scrub and match sub-charts) **and** the birth time is known
(`input.timeKnown !== false`; unknown-time charts belong to E15). Otherwise it is `null` and none of the §1.4.8
warnings is raised. The result is metadata: it changes no other chart value and enters no cache key.

#### 1.4.2 The uncertainty `U`

```
U_sec = input.timeAccuracyMin · 60            if input.timeAccuracyMin is present (0, 5, 15, 30 or 60)   source 'chart'
      = settings.core.birthTimeUncertaintySec otherwise (whole seconds 0..21600, default 300)            source 'settings'
U_ms  = 1000 · U_sec
```
- The window is symmetric and closed: `[birth − U, birth + U]`. `ChartInput` has no asymmetric window, so NS §5.4.3's
  asymmetric preset (UX-005) is not in this pass (§1.4.14 item 11).
- `timeAccuracyMin = 0` ("exact") gives `U = 0`. The windows are still reported, every status is `stable` and no
  warning is raised: the user has stated that the time is exact.
- The default of 300 s is PF E12 item 2. It matches the smallest non-exact intake preset (±5 min, NS §5.4.3).
- Any other `timeAccuracyMin` (not one of the five presets) is an invalid input: `computeChart` throws
  `TimeError('INVALID_INPUT')` when the sensitivity result is computed. It is never rounded to a preset.

#### 1.4.3 The time grid and the normative edges

Every instant is an integer number `k` of milliseconds from the birth instant:
```
jd(k) = jdUt + k / 86400000       // IEEE double, exactly this expression: the quotient first, then the sum
c(k)  = the fact's classification (§1.4.1) at jd(k)
v0    = c(0)                      // the chart's own value of the fact
```
`jdUt` is `ChartResult.time.jdUt`. `jd(k)` is strictly increasing in `k`: the ulp of a JD near 2.45e6 is about 40 µs.

Each fact has a **horizon** `H` in ms:

| Fact | `H` (ms) | Why |
|---|---|---|
| `lagna` (every varga) | 21 600 000 (6 h) | PF E12 item 1. It equals the largest `U`. |
| `moonSign`, `moonNakshatra`, `moonPada` | 129 600 000 (36 h) | Longer than the longest nakṣatra (13°20′ at the Moon's slowest, about 11.8°/day, is about 27.2 h), so both nakṣatra and both pada edges are always found. A Moon sign lasts about 47–61 h, so one `moonSign` edge, or both, can lie beyond the horizon and be null. |
| `vara` | none | Its edges come from the Vedic day (§6.4.2). |

**Definitions** (normative; any algorithm that returns these values conforms; §1.4.5 gives one):
```
nextMs = min { k : 1 ≤ k ≤ H, c(k) ≠ v0 }                 or null if there is none
prevMs = 1 + max { j : −H ≤ j ≤ −1, c(j) ≠ v0 }           or null if there is none
W      = [ k : −U_ms < k ≤ U_ms and c(k) ≠ c(k − 1) ]     ascending: the changes inside the window
```
For `vara` the bounds `±H` are dropped.

- **Half-open intervals (the §1.4 boundary rule).** `v0` holds on `[prevMs, nextMs)`.
  - `prevMs ≤ 0` is the first millisecond of the birth's value, and `c(prevMs − 1) ≠ v0 = c(prevMs)`.
  - `nextMs ≥ 1` is the first millisecond of the next value, and `c(nextMs − 1) = v0 ≠ c(nextMs)`.
  - This is INV-059 and CAN-066 at 1 ms resolution.
- **Which window changes count.** A change "at `k`" means `c(k − 1) ≠ c(k)`.
  - A change at `k = −U_ms` is not in `W`: every instant of the window already shows the new value.
  - A change at `k = +U_ms` is in `W`: the window's last instant shows the new value.
- **Status:**
  ```
  stable            iff W is empty
                    (equivalently: (prevMs = null or prevMs ≤ −U_ms) and (nextMs = null or nextMs > U_ms))
  belowResolution   iff W is not empty and prevMs ≠ null and nextMs ≠ null and nextMs − prevMs < 2·U_ms
  unstable          otherwise
  ```
  - `belowResolution`: the birth's value lasts less than the uncertainty window, so no birth time inside the window
    has it for certain (NS §2.26 "resolution honesty").
  - `unstable`: the fact changes inside the window, but a narrower uncertainty around the recorded time could fix it.
- **`changes`.** `W` as `{atMs: k, from: c(k − 1), to: c(k)}` in ascending `k`.
  - It is `null` when `W` has more than **16** changes (`MAX_WINDOW_CHANGES`). A lane of more than 16 segments carries
    no usable information, and the bound caps the cost (§1.4.11).
  - `[]` (stable) and `null` (too many to list) are different.
- **Margins** (for the §1.4.8 warnings).
  - The before-edge is in the window iff `prevMs ≠ null` and `prevMs > −U_ms`. Its margin is `−prevMs` (0 for
    `prevMs = 0`, never the IEEE −0: compute it as `0 − prevMs`).
  - The after-edge is in the window iff `nextMs ≠ null` and `nextMs ≤ U_ms`. Its margin is `nextMs`.
  - The nearest edge is the one with the smaller margin. A tie goes to the before-edge.

#### 1.4.4 Why the definitions are computable: monotonic motion and the polar rule

- **Lagna.** For `|φ| < 90° − ε` the ascendant's ecliptic longitude increases strictly with sidereal time
  (`dλ/dθ > 0` iff `|tan φ · tan ε| < 1`). The sidereal value does too: the ayanamsa moves about 50″ a year. Beyond
  that latitude (the polar circle) the ascendant moves backwards between two discontinuities (WIKI-ASC, §1.4.13). SE
  keeps it on the eastern horizon (§5.1), so it also jumps.
  - COMPUTED (pyswisseph 2.10.03, Lahiri, 2024-03-20, a 2-day scan in 20 s steps at 18.95° E): the minimum ascendant
    speed is 220°/day at 60°, 181°/day at 66.0° and 174°/day at 66.4°. At 66.6° it is −212 227°/day (166 of 8,640
    samples ≤ 0), and at 67.0° −18 421°/day.
  - **Rule.** Lagna facts are computed iff `|lat| + ε_true(jdUt) < 89.99°`, where `ε_true` is SE's true obliquity
    (`calc_ut(jdUt, SE_ECL_NUT, 0)`, element 0). The 0.01° margin is far larger than the change of `ε_true` over the
    ±6 h horizon (< 0.0002°).
  - Otherwise `lagnaComputed = false`, no `lagna` fact is reported, and `SENSITIVITY_LAGNA_POLAR` (info) is raised.
  - Examples: Rovaniemi (66.50° N; 66.50 + 23.44 = 89.94) is computed; Tromsø (69.65° N) is not.
- **Moon.** The geocentric Moon never moves backwards (11.8–15.4°/day). The topocentric parallax in longitude is at
  most about 1°, with a diurnal rate of at most about 0.26°/h, below the geocentric 0.49°/h. So the topocentric Moon
  never moves backwards either.
- **Vāra.** It is constant between the instants of §6.4.2: `R(n)` and `end = nextSunrise ?? sunrise + 1`. Two
  consecutive days have the same vāra only where the clock's date-line shift falls by one between their sunrises, on
  a date the clocks repeated (Apia 1892-07-04, Kwajalein 1969-09-30, the Alaskan zones 1867-10-19); that sunrise is not
  an edge (§1.4.5).
- **Consequences.**
  - A `lagna` fact can change only where the Lagna crosses a **sign-change edge** of its varga (vargas §1.3): the start
    of a part whose sign differs from the preceding part's.
  - The Moon facts change only at multiples of 30°, 40/3° and 10/3°.
  - Each crossing flips `c` exactly once on the grid. At 174°/day the Lagna moves 2e-6° per ms (the Moon 1.4e-7° per
    ms), far more than the ≈ 1e-13° float noise of a longitude.

#### 1.4.5 Reference algorithm (non-normative)

Forward, for a monotone fact (`lagna` when computed, and the three Moon facts), from a grid instant `k0` with
`c(k0) = v`:
1. **Partition.**
   - `lagna` V: V's parts. These are N equal parts per sign (vargas §1.3), or the five unequal D30 segments of
     vargas §2.1 under the default D30 method.
   - `moonSign`: 12 parts of 30°. `moonNakshatra`: 27 parts of 40/3°. `moonPada`: 108 parts of 10/3°.
   - Find the part of `λ(jd(k0))` with the classification's own integer arithmetic (`splitLongitude` and `partIndex`,
     the D30 segment, or `q = floor(λ·108/360)`). Never compare a float with a boundary to find it.
2. **Target.** Walk the parts forward to the first part whose sign (value) is not `v`. Take its start longitude `b`
   (`30s + 30p/N`, `30s` plus the D30 segment start, `40n/3` or `10n/3`).
3. **Horizon test** (optional speed-up). If `arc(λ0 → λ(jd(H))) < arc(λ0 → b)`, return null.
4. **Root.** Solve `signedDiff(λ(s), b) = 0` for real seconds `s`, with `jd = jdUt + s/86400`. For example, use
   bracketed Newton with the speed SE returns (`houses_ex2` ascmc speed; `calc_ut` speed; both in °/day) until
   `|Δs| < 1e-4 s`.
5. **Snap to the grid.**
   ```
   k = ceil(1000 · s*)
   while c(k − 1) ≠ v: k = k − 1
   while c(k) = v:     k = k + 1
   ```
   Return `k`, or null if `k > H`.

Backward, from `k0`:
- Walk the parts backward to the start `b` of the run of parts with value `v` that contains `λ(jd(k0))`.
- Solve for the root `s*` as in step 4.
- Snap:
  ```
  k = ceil(1000 · s*)
  while c(k − 1) = v: k = k − 1
  while c(k) ≠ v:     k = k + 1
  ```
- Return `k` as `prevMs`, or null if `k − 1 < −H`.

The window changes:
- From `nextMs`, continue forward with the new value while the change stays `≤ U_ms`.
- From `prevMs`, continue backward while the change stays `> −U_ms`.
- Stop at the 17th change: `changes` is then `null`.

**Shared work.** One Lagna root per distinct boundary longitude serves every varga that changes there. For example,
every sign start serves D1, D9 and most other vargas.

**Vāra.**
- `prevMs` is the smallest `k` with `jd(k) ≥ day.sunrise`:
  ```
  k = ceil((day.sunrise − jdUt) · 86400000)
  while jd(k − 1) ≥ day.sunrise: k = k − 1
  while jd(k) < day.sunrise:     k = k + 1
  ```
- `nextMs` is found the same way for `end = day.nextSunrise ?? day.sunrise + 1` (§6.4.2). Its `to` value is the vāra
  of `vedicDayAt(jd(nextMs))`, or null if that day has none (polar).
- Further window changes repeat this from `vedicDayAt(jd(nextMs))` forward and from `vedicDayAt(jd(prevMs − 1))`
  backward.
- The sunrise instants are the canonical `R(n)` of §6.4.1. So `vedicDayAt(jd(k))` returns them bit for bit at every
  `k` (G3), and the predicate flips exactly at the computed `k`.
- The weekday of each day (E4b/E15 fix round 5, E15's request to E12). The vāra of the day of window `n` is
  `mod(n + 1 + k_n, 7)` (§6.4.3), with `k_n` the date-line shift of the clock in force at its sunrise `R(n)`, as for
  the chart's own vāra (unknown-time UT-10.7):
  - `timeMode` `zone` or `ishtakala`: `k_n = dateLineShift(F(R(n)), λ)`, `F` the birthplace clock
    (`effectiveOffsetFn` under `core.time.lmtPolicy`, §4.4 LM-5);
  - `fixedOffset` and `lmt`: the birth's `k` (one offset all along);
  - the birth's own day: the chart's `day.vara` (for an iṣṭakāla, IK-3's `k`).
  Sunrise instants do not depend on `k`; only the weekday they begin does.
- A sunrise whose day has the vāra of the day before it is not an edge: `nextMs` is the first day start ahead whose
  vāra differs from `v0`, `prevMs` the start of the run of days with `v0`, and each further window change likewise
  skips equal values. A null vāra (no Vedic day) differs from every weekday.
- Vectors (`test/sensitivity/result.test.ts`, `birthTimeUncertaintySec` 21 600):
  - Pacific/Apia (13.83333° S, 171.76667° W) 1892-07-04 03:00 on the second clock (`offsetChoice` = 4λ = −687.06667,
    the birthplace's mean time under the default `birthplaceLongitude`; UTC 14:27:04Z): both sunrises around it begin a
    Monday.
    The one before (about 17:55Z on 07-03) is read on the first clock, +12:32:56 (`k = 1`), so it is the sunrise of
    07-04; the next (about 17:55Z on 07-04) is read on −11:27:04 (`k = 0`) and is again 07-04's. TZ-MAIN Pacific/Apia:
    `12:33:04 - LMT 1892 Jul 5` then `-11:26:56 - LMT 1911` (`zdump -v`: `Mon Jul  4 11:26:56 1892 UT = Mon Jul  4
    00:00:00 1892 LMT isdst=0 gmtoff=-41216`). Status `stable`, value 1 (1892-07-04 is a Monday), no change.
  - Pacific/Apia 2011-12-31 08:00 (+14:00): the change at the sunrise of about 2011-12-30T17:00Z (E4c-C1, from
    timeanddate) is from Thursday (4; the sunrise of 12-29 on −10:00, `k = 0`) to Saturday (6; on +14:00, `k = 1`).
    Samoa skipped 2011-12-30 (TZ-MAIN: `-11:00 WS -11/-10 2011 Dec 29 24:00`, then `13:00 WS +13/+14`). The same
    birth as an iṣṭakāla (E4c-C2) and the 03:00 birth before that sunrise (E4c-C1) report the same change ahead. Under
    `fixedOffset` +14:00 one `k` holds and the day before reads Friday (5), as that clock would.
- Changed 2026-12-07 (E4b/E15 fix round 5, the unknown-time §16 request to E12): every day but the birth's was read
  with the birth's `k`, and every sunrise was an edge. The first vector was `unstable` with a change from 1 to 1, the
  second reported the change from Friday (5), a day Samoa did not have.

#### 1.4.6 Output: `ChartResult.sensitivity`

```
SensitivityResult {
  uncertaintySec: number                    // U_sec (§1.4.2)
  uncertaintySource: 'chart' | 'settings'   // §1.4.2
  birthWallMs: number | null                // §1.4.7
  lagnaComputed: boolean                    // §1.4.4
  facts: SensitivityFact[]                  // §1.4.1 order: lagna facts in chart varga order, then
}                                           //   moonSign, moonNakshatra, moonPada, vara
SensitivityFact {
  fact: 'lagna' | 'moonSign' | 'moonNakshatra' | 'moonPada' | 'vara'
  varga: VargaKey | null                    // non-null exactly for 'lagna'
  value: number                             // v0
  prevMs: number | null                     // §1.4.3
  nextMs: number | null                     // §1.4.3
  prevWallMs: number | null                 // wall(prevMs), §1.4.7
  nextWallMs: number | null                 // wall(nextMs), §1.4.7
  horizonMs: number | null                  // H of §1.4.3; null for vara
  status: 'stable' | 'unstable' | 'belowResolution'
  changes: { atMs: number; wallMs: number | null; from: number | null; to: number | null }[] | null
}                                           //   wallMs = wall(atMs), §1.4.7
```
- Every `*Ms` field, `value`, `from` and `to` is an integer.
- A `*WallMs` / `wallMs` field is null exactly when its edge is null or `birthWallMs` is null.
- The `vara` fact is present iff `day.vara` is non-null at the birth. Its `from` and `to` can be null (a polar day with
  no following sunrise). Every other fact's `from` and `to` are non-null.
- With `lagnaComputed = false` the list starts at `moonSign`.

#### 1.4.7 Clock labels (intake strip, Overview strip)

The UI writes an edge as a reading of the birthplace clock, for example "D9 changes 04:40:14 / 04:54:33". The engine
gives every reported edge its reading, so the renderer only formats:
```
o            = time.offsetMinutes                       the birth's offset (minutes east; may be fractional)
birthWallMs  = Date.UTC(y, mo − 1, d, h, mi, s)          timeMode zone, fixedOffset or lmt: input.dateTime, exactly
             = floor(u0 + o·60000 + 0.5)                 timeMode ishtakala: the IK-8 echo's w (§4.1.1)
             = null                                      if o is null
u0           = Date.UTC(input.dateTime) − o·60000        clock modes: the UTC instant of §4.2 (ms, may be fractional)
             = utcMsOfJdUt(jdUt, core.time.jdConversion) timeMode ishtakala (§4.1.1 IK-8)
F(u)         = effectiveOffsetFn(zone(place.tz), place.lon, core.time.lmtPolicy, place.lat)(u)       (§4.4 LM-5)
clock(k)     = o                                         timeMode fixedOffset or lmt
             = F(u0 + k)                                 timeMode zone, unless time.unpinned.drift = true
             = o + F(u0 + k) − F(u0)                     timeMode zone with time.unpinned.drift = true; timeMode ishtakala
wall(k)      = birthWallMs + k + floor(60000·(clock(k) − o) + 0.5)       integer ms; null if birthWallMs is null
label(k)     = the wall time encoded by floor(wall(k) / 1000) seconds (UTC-encoded wall time)
```
`prevWallMs = wall(prevMs)`, `nextWallMs = wall(nextMs)` and each change's `wallMs = wall(atMs)`.
- **Exact for clock inputs.** No label goes through the JD. The JD's double carries about 40 µs of rounding, which is
  enough to turn 04:52:00 into 04:51:59.999 and a truncated "04:51:59". `u0 + k` is the edge's UTC instant in the
  resolver's own arithmetic, and `clock(k) − o` is 0 or a whole clock change.
- **The clock in force at the edge.** Each label is what the birthplace's clocks showed at the edge's instant: the
  offset function that resolved the birth (`F`, §4.2–§4.4) read at that instant. When the clocks changed between the
  birth and an edge (a DST change, the end of an LMT era), the label includes the change (§1.4.14 item 7).
  - Example (E12-X-C01): New York, 2024-11-03 01:30 EDT (`offsetChoice` −240, `timeAccuracyMin` 60). The D1 Lagna
    changes 2 h 4 min 34 s later, at 07:34:34 UTC (to the second). US clocks went back from 02:00 EDT to 01:00 EST
    at 06:00 UTC, so the label is 02:34:34 (UTC−5), not the 03:34:34 that the birth's own offset gives.
  - **Marking.** `wall(k) − birthWallMs − k` is the clock change between the birth and the edge (−3 600 000 in the
    example), and the edge's offset is `o + change / 60000`. The change is 0 unless the clocks changed. The UI marks
    a label with a non-zero change with its offset ("02:34:34 UTC−5"), because such a reading can repeat (a fall-back
    hour) or seem out of step with the elapsed time.
- **A recorded time in a gap** (§4.3: it never showed on the zone's clocks; `F(u0) ≠ o`). The labels are still the
  readings the zone's clocks showed. Example (E12-X-C03): New York 2024-03-10 02:30 read as EST (`offsetChoice`
  −300) is 07:30 UTC, when the clocks read 03:30 EDT. An edge 5 min later would read 03:35:00 (change
  +3 600 000), and one 40 min earlier (06:50 UTC, before the jump) 01:50:00 (change 0).
- **A pinned offset** (§4.7 ZR-4). Without drift, today's rules give the pinned offset at the birth, and the labels
  are today's readings. With drift, today's rules do not describe the recorded clock at the birth: the labels keep the
  pinned offset and add only the changes today's rules make between the birth and the edge.
- **Iṣṭakāla.** The birth has no recorded reading. Its wall time is the IK-8 echo exactly (`floor(birthWallMs / 1000)`
  is the echo's second), and the clock changes are counted from the birth, so `wall(0) = birthWallMs`.
- **Truncation** (the §1.4 display rule). The new value starts somewhere inside the labelled second.
- The renderer only formats. It never recomputes an edge or a label (D24).
- **Changed** (E12 fix round 1, 2026-12-07).
  - Every label used to be `floor((birthWallMs + k) / 1000)`, with the birth's offset throughout, and §1.4.14 item 7
    argued that re-resolving could give a reading the clock never showed. The reverse is true: across a clock change,
    the one-offset label is the reading the clocks did not show (the example above).
  - The iṣṭakāla `birthWallMs` used to be `floor((jdUt − 2440587.5)·86400000 + o·60000 + 0.5)`. That closed form
    ignores UT1 − UTC (§4.1: at most 0.81 s over 1972–2025), and in 54 of 180 sampled iṣṭakāla births (New Delhi,
    1975–2017) it named a
    different second from the chart's own IK-8 echo.

#### 1.4.8 Warnings

Raised only when the sensitivity result is computed (§1.4.1). They are appended to the chart's warnings in this order:

| # | Code | Severity | Raised when | `data` |
|---|---|---|---|---|
| 1 | `SENSITIVITY_LAGNA_POLAR` | info | `lagnaComputed = false` | `{}` |
| 2 | `BOUNDARY_SIGN` | warning | `lagna` D1 is not `stable` | `{fact: 'lagna', varga: 'D1', marginMs, side}` |
| 3 | `VARGA_LAGNA_UNSTABLE` | warning | `lagna` D9 or `lagna` D10 is not `stable` | `{fact: 'lagna', varga, vargas, marginMs, side}` |
| 4 | `BOUNDARY_SIGN` | warning | `moonSign` is not `stable` | `{fact: 'moonSign', varga: null, marginMs, side}` |
| 5 | `BOUNDARY_NAKSHATRA` | warning | `moonNakshatra` is not `stable` | `{fact: 'moonNakshatra', varga: null, marginMs, side}` |
| 6 | `BOUNDARY_PADA` | warning | `moonPada` is not `stable`, and `moonNakshatra` and `moonSign` are both `stable` | `{fact: 'moonPada', varga: null, marginMs, side}` |
| 7 | `BOUNDARY_VARA` | warning | `vara` is not `stable` | `{fact: 'vara', varga: null, marginMs, side}` |

- **`data`.**
  - `marginMs` is the nearest in-window margin of §1.4.3, an integer.
  - `side` is `'before'` or `'after'`: which edge is nearest.
  - PF's `{fact, marginSec, side}` becomes `marginMs`, so that the cross-check compares integers.
- **`VARGA_LAGNA_UNSTABLE`.**
  - Only D9 and D10 are considered: NS §2.26's eager set, and the D1/D9/D10 strip of plan-final package S1.
  - `vargas` lists the ones that are not `stable`, comma-joined in chart order (`'D9'`, `'D10'` or `'D9,D10'`).
  - `varga`, `marginMs` and `side` describe the nearest edge among them. A tie goes to chart order (D9 first).
  - Why not every varga: at `U` = 5 min, D16–D150 are `unstable` or `belowResolution` in nearly every chart, so a
    banner for them would carry no information. Their status is in the result, for the varga views to grey them.
- **`BOUNDARY_PADA`.** A Moon sign or nakṣatra change is always a pada change, so the pada warning is raised only when
  it is the sole Moon change.
- **`BOUNDARY_VARA`** is new: a vāra change inside the window changes the hora sequence, Gulika and Māndi, and the
  vāra bala.
- **Messages** (exact; `⍽` below stands for U+00A0 NO-BREAK SPACE, every other space is U+0020):
  ```
  span(ms) : s = floor(ms / 1000); if s = 0: "under 1⍽s"
             else the non-zero parts of h = floor(s / 3600), m = floor(s / 60) mod 60, r = s mod 60,
             written "{h}⍽h", "{m}⍽min", "{r}⍽s" and joined by one space
  U        : "{U_sec / 60}⍽min" when U_sec is a whole number of minutes, else span(U_ms)
  W        : "within the ±{U} birth-time uncertainty"          when uncertaintySource = 'chart'
             "within the assumed ±{U} birth-time uncertainty"  when uncertaintySource = 'settings'
  when     : "{span(marginMs)} {before|after} the recorded time"
  BOUNDARY_SIGN (lagna)    "Lagna sign changes {W}: {when}"
  VARGA_LAGNA_UNSTABLE     "Varga Lagna changes {W}: " followed by one
                           "{V} {span(margin of V)} {before|after}" per listed varga, joined by ", "
  BOUNDARY_SIGN (moonSign) "Moon sign changes {W}: {when}"
  BOUNDARY_NAKSHATRA       "Moon nakṣatra changes {W}: {when}"
  BOUNDARY_PADA            "Moon pāda changes {W}: {when}"
  BOUNDARY_VARA            "Vāra changes {W}: {when} (the Vedic day starts at sunrise)"
  SENSITIVITY_LAGNA_POLAR  "Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump"
  ```
  - The `source` of each is `"astro-core §1.4.8"`.
  - A figure and its unit are one unbreakable item ("4⍽min 28⍽s"): a banner never ends a line on "4" and starts the
    next on "min". The parts and the words around them keep ordinary spaces, so a long message still wraps.
  - Example: `marginMs` 153 200 with `U_ms` 300 000 from the chart (`timeAccuracyMin` 5) gives "Lagna sign changes
    within the ±5⍽min birth-time uncertainty: 2⍽min 33⍽s after the recorded time".
  - Example: D9 after 153 200 ms and D10 before 250 900 ms, same `U`, give "Varga Lagna changes within the ±5⍽min
    birth-time uncertainty: D9 2⍽min 33⍽s after, D10 4⍽min 10⍽s before".
  - Example: the same Lagna edge with no `timeAccuracyMin` and the default setting (300 s) gives "Lagna sign changes
    within the assumed ±5⍽min birth-time uncertainty: 2⍽min 33⍽s after the recorded time".
  - `U` is written as the intake's accuracy chips say it, in whole minutes (`±60⍽min`, never `±1⍽h`); only a setting
    that is not a whole number of minutes is written as a span (`±1⍽min 30⍽s`, `±45⍽s`). A margin is a distance and is
    always `span` (`1⍽h 2⍽min`). `src/shared/astro/sensitivity.ts` holds `span`, this `U` and the §1.4.3 nearest edge
    for the engine and the screens alike.
  - Changed 2026-12-09 (Wave 2A engine pass, QA): `U` was `span(U_ms)`, so a ±60-minute accuracy read "±1⍽h" in the
    banner and "±60 min" on the chip beside it; and the banner said "the ±5⍽min birth-time uncertainty" also when the
    user had stated none, as if the 5 minutes were theirs. Now `U` is in minutes, and a `U` from Settings is "assumed".
  - The terms are IAST, as the screens write them: "nakṣatra", "pāda" (the nakṣatra quarter; the ārūḍha pada is
    another word) and "Vāra" (strings pass, 2026-12-08: they were "nakshatra", "pada" and "Vara", and every
    figure–unit space was U+0020). The ids `moonPada` and `BOUNDARY_PADA` are unchanged.
- The arc-based `BOUNDARY_SIGN` and `BOUNDARY_NAKSHATRA` of the removed `boundaryWarningArcmin` test are no longer
  raised. The codes are reused for the time rule.
- `BOUNDARY_VARGA` (vargas §1.3, 1e-6°) is unrelated and unchanged.
- D22 tiers: every `warning` above is a banner; `SENSITIVITY_LAGNA_POLAR` goes in the info popover.

#### 1.4.9 Settings (unit `sensitivity`, `src/shared/settings/sensitivity.ts`; D21, D37)

| Key | Default | Range | Notes |
|---|---|---|---|
| `core.birthTimeUncertaintySec` | 300 | whole seconds 0..21600 | Added at epoch 1 (C1). It is `U` when the chart has no `timeAccuracyMin` (§1.4.2). Metadata only, never a cache key. |
| `core.boundaryWarningArcmin` | — | — | `REMOVED: [{key: 'core.boundaryWarningArcmin', epoch: 1}]`, with no `mapTo`. |

- **Upgrade step** `UPGRADES[1].migrate`. It is idempotent and runs before epoch 1's `REMOVED` and `added`. If the raw
  object has `core.boundaryWarningArcmin === 0` (the user had turned the arc warnings off) and no
  `core.birthTimeUncertaintySec`, it sets `core.birthTimeUncertaintySec = 0`, so the warnings stay off.
- Any other stored arc value is dropped silently. An arc has no time equivalent (2′ is about 8 s of Lagna motion and
  about 4 min of Moon motion).
- An epoch-0 `settings.json` upgrades with no issue and no pending default change, because this is not a
  `DEFAULT_CHANGES` entry.
- The warnings themselves change for every user: they become time-based. INT states this in the release notes.
- **Catalogue** (`settingsMeta/sensitivity.ts`):
  - `core.birthTimeUncertaintySec`: label "Birth-time uncertainty (s)"; source "astro-core §1.4.2"; range 0–21600,
    step 1, integer.
  - Its help text: "How far the recorded birth time may be off, in seconds. Facts that change within this window are
    flagged. A chart’s own time accuracy takes precedence."
  - The `core.boundaryWarningArcmin` item is removed.

#### 1.4.10 Cross-check section `sensitivity-ext` (ARCHITECTURE extension registry; owner E12)

TypeScript: `dumpExt/sensitivity.ts` `sensitivityExtDump`. Oracle: `oracle/py/sensitivity.py` `sensitivity_ext`.
For each case, with the case's settings (`U` is `core.birthTimeUncertaintySec`; dump cases carry no
`timeAccuracyMin` and no `timeKnown`; the runner passes `opts.sensitivity = true`):
```
{ "uncertainty_ms": int,
  "lagna_computed": bool,
  "facts": [ { "fact": str, "varga": str | null, "value": int,
               "prev_ms": int | null, "next_ms": int | null, "horizon_ms": int | null,
               "status": "stable" | "unstable" | "belowResolution",
               "changes": [ [at_ms, from, to], ... ] | null }, ... ],
  "warnings": [ { "code": str, "fact": str | null, "varga": str | null, "vargas": str | null,
                  "margin_ms": int | null, "side": str | null }, ... ] }
```
- `facts` follow the §1.4.1 order and `warnings` the §1.4.8 order. For `SENSITIVITY_LAGNA_POLAR` every field but
  `code` is null. Messages, `birthWallMs` and the wall labels (`prevWallMs`, `nextWallMs`, `wallMs`) are not dumped
  (the dump input has no wall time and no zone); §1.4.7 is checked by unit tests on both sides (§1.4.12, E12-X-C).
- **Exact comparison.** Every leaf is an int, bool, string or null, so the section is compared exactly and needs no
  `TOLERANCE` hook.
  - PF E12's "1 s tolerance on window edges" is superseded. On the 1 ms grid both sides return the same integers as
    long as they see the same SE values, which the pinned-ΔT contract guarantees (ARCHITECTURE: bit-identical
    `calc_ut`, `houses_ex` and `rise_trans`).
  - A 1 ms difference would need a Lagna or Moon longitude within about 1e-12° of a boundary at a grid instant, seen on
    one side only. It is reported as a mismatch and never absorbed.
- `oracle/gen_cases.py` places edge cases at −1 s, −1 ms, 0, +1 ms and +1 s from Lagna and Moon sign and nakṣatra
  boundaries. These exercise `prevMs = 0` and `nextMs = 1`. Its latitudes (−60° to 66°) always give
  `lagna_computed = true`; the polar rule is covered by unit tests on both sides.
- **Variant sweep** `oracle/variants/sensitivity.json`, `sections: ["sensitivity-ext"]`, patches:
  - `core.birthTimeUncertaintySec` 0, 60, 900, 3600 and 21600;
  - `vargas.experimental = true` (adds D150);
  - `core.positions.topocentric = true`;
  - `vargas.d2.method = 'parivritti'`, `vargas.d3.method = 'jagannatha'`, `vargas.d60.countFrom = 'aries'`;
  - `core.sunrise.definition = 'upperLimbRefracted'`;
  - `core.ayanamsa.mode = 'RAMAN'`.
  - `oracle/py/sensitivity.py` declares exactly these leaves: `VARIANTS = {"sensitivity-ext": [...]}`, as
    `panchanga_ext.py` does. Its own Lagna and Moon use the patched ayanamsa (`set_sid_mode`), so
    `core.ayanamsa.mode` is a declared leaf of this section only.

#### 1.4.11 Cost (D36; plan-final E12)

- **Budget.** `computeChart` on the default natal sample chart, with `opts.sensitivity` true minus false, median of 20
  runs each after 3 warm-up runs: ≤ 15 ms (vitest). E18 measures the whole request against D36 (host-A p95 ≤ 35 ms with
  sensitivity).
- **Estimate.**
  - Measured unit costs (sweph 2.10.04 in Node, E12 research): `houses_ex2(…, 'W')` about 9 µs; `calc_ut` of the Moon
    about 4 µs.
  - At `U` = 300 s the default 23 vargas have about 50 Lagna changes in the window plus 46 nearest edges. Many share a
    boundary longitude, which gives about 100 distinct roots of 4–5 Lagna evaluations each: about 4 ms.
  - `MAX_WINDOW_CHANGES` limits a large `U` to 17 changes per fact. That is at most 24 × 17 roots, about 2,000
    evaluations or about 18 ms, reached only from `U` ≈ 1 h.
  - Clock labels (§1.4.7): one `F` evaluation per distinct reported edge in timeMode zone and ishtakala, about 4 µs
    each under the default `lmtPolicy` (Node 25, fix round 1). The sample chart at `U` = 300 s has 50 distinct edges:
    0.18 ms (median of 20), inside a measured total of 2.9 ms extra for the whole result.

#### 1.4.12 Tests (`test/sensitivity/**`; the oracle has its own)

- **INV-059.** Check every reported edge against `c` itself (direct ephemeris evaluation, never the algorithm):
  - `c(nextMs − 1) = v0 ≠ c(nextMs)`;
  - `c(prevMs − 1) ≠ v0 = c(prevMs)`;
  - for every change in `W`: `c(at − 1) = from ≠ to = c(at)`.
- **Status.** `stable` ⇔ `W` is empty, and the `belowResolution` rule of §1.4.3, on 200 random charts at
  `U` ∈ {0, 300, 3600} s.
- **Containment.** The D9 interval `[prevMs, nextMs)` lies inside the D1 interval, because every D1 edge is a D9 edge
  (vargas §1.3; a null edge counts as unbounded). D2, D10 and D24 have no such property (vargas §1.3; E12-X-R01).
- **PF acceptance.** 200 random charts (|lat| ≤ 60°) at `U` = 300 s: `BOUNDARY_SIGN` with `varga: 'D1'` is present iff
  `c_D1(−300000) ≠ v0` or `c_D1(300000) ≠ v0`. The test samples the two endpoints independently. That is valid because
  the Lagna cannot leave a sign and re-enter it within 10 min at these latitudes.
- **Synthetic edge.** For a birth 30 000 ms before a D1 edge (the edge located in the test by bisection on `c`),
  `nextMs = 30000` exactly.
- **PF Delhi.** The sample chart (New Delhi 28.6139 N 77.2090 E, 2000-01-01 17:30 IST) reproduces PF E12's "D9 +90 s,
  D60 +50 s" within PF's 10 s. The test also asserts the independent check of E12-I-09 (`nextMs` 88 889 and 43 610).
- **Clock labels** (§1.4.7). Every reported edge's `wall` follows the cited clock (E12-X-C01–C04, below). A
  fixedOffset or lmt chart keeps `birthWallMs + k` across a zone's clock change. A pinned offset with drift adds only
  the changes since the birth. An iṣṭakāla chart's `floor(birthWallMs / 1000)` is its own IK-8 echo second (180
  births, 1975–2017).
- **Full rotation.** At a non-polar place, from a birth more than 1 s from every edge, chain the forward search of
  §1.4.3 (each step restarted at the previous edge) over 86 164 s. The count of changes equals the "sign-change edges"
  of vargas §1.3 for D1, D2, D9, D10, D24 and D60.
- **Values** agree with the chart's own fields (§1.4.1).
- **Gating.** `opts.sensitivity = false` and `timeKnown = false` both give `null` and no §1.4.8 warning. `U = 0` gives
  all `stable` and no warning.
- **Polar.** Tromsø (69.65° N) gives `lagnaComputed = false` with the info warning, and the Moon and vāra facts are
  still present.
- **Cap.** At `U` = 3600 s, `changes` is null for D60 and listed for D1.
- **Messages** match §1.4.8 for the two examples.
- **Settings.** An epoch-0 `settings.json` with `boundaryWarningArcmin: 2` upgrades with no issue and the key gone.
  With `0` it gives `birthTimeUncertaintySec = 0`. A second upgrade changes nothing.
- **Cost** per §1.4.11.
- **External vectors** of §1.4.13.

#### 1.4.13 External vectors (full records in `test/fixtures/external/E12.json`)

Sources (accessed 2026-12-07; page text read with a web fetch; no value comes from this repository's code):

| Key | Source |
|---|---|
| DRIK-LT | Drik Panchang "Udaya Lagna with Pushkara Navamsha", `https://www.drikpanchang.com/muhurat/lagna.html?date=DD%2FMM%2FYYYY`. Default place New Delhi, 28°38′08″ N, 77°13′28″ E, 216 m, Asia/Kolkata. Times to the minute in 12-h notation; next-day times suffixed ("Jun 02"). |
| DRIK-DP | Drik Panchang day panchang, `https://www.drikpanchang.com/panchang/day-panchang.html?date=DD%2FMM%2FYYYY` (New Delhi as above): sunrise, weekday, the Moon's nakṣatra pada "upto" times, Moonsign "upto". |
| JHB | P. Chahal, "Is Your Birth Time Correct? The Complete DIY Rectification (BTR) Guide for Jagannatha Hora", jagannathhora.com (first published December 2025, rewritten November 2026). An unofficial tutorial site, not by the JHora author; secondary. Worked example: 14 March 1991, Pune. |
| BPHS-S | vargas §0: BPHS ch. 6 vv. 5–6 (D2) and vv. 13–14 (D10), through the vargas §2 rules. |
| WIKI-ASC, WIKI-AC | Wikipedia, "Ascendant" (above the Arctic Circle the ascendant has two discontinuities and decreases between them) and "Arctic Circle" (66°33′51.2″ N; Rovaniemi 6 km south of it). |
| USC-260A | 15 U.S.C. § 260a(a) (as amended by Pub. L. 109-58 § 110, from 2007): standard time advanced one hour "commencing at 2 o'clock antemeridian on the second Sunday of March" and "ending at 2 o'clock antemeridian on the first Sunday of November". In 2024: 2024-03-10T07:00Z and 2024-11-03T06:00Z for New York. |
| USC-261-263 | 15 U.S.C. § 261(a) (the second zone is UTC "retarded by 5 hours") and § 263 (the second zone is "eastern standard time"). |

| Ids | Count | Rule tested | Source | Tolerance |
|---|---|---|---|---|
| E12-X-L01–L26 | 26 | `lagna` D1 edges, value, window change, `unstable` at `U` = 900 s and `BOUNDARY_SIGN` side. Two births per edge: 10 min before (`nextMs`) and 10 min after (`prevMs`) the printed instant M. | DRIK-LT, 2024-06-01 and 2024-09-02, New Delhi | `label − M ∈ [0, +90] s` |
| E12-X-M01–M12 | 12 | `moonPada` edges (3 are also `moonNakshatra` edges, 1 a `moonSign` edge), statuses, and which Moon warning appears (§1.4.8 pada suppression) | DRIK-DP, 2024-06-01, 2024-06-04 and 2024-09-02 | `label − M ∈ [−60, +60] s` |
| E12-X-V01–V03 | 3 | `vara` edge = sunrise (setting `core.sunrise.definition = 'upperLimbRefracted'`, Drik's convention per panchanga §1.3), weekday values, `BOUNDARY_VARA` | DRIK-DP, the same dates | `label − M ∈ [−60, +60] s` |
| E12-X-P01 | 1 | `lagna` D1 and D9 values and edges at `U` = 180 s (setting); D9 `stable`, so no `VARGA_LAGNA_UNSTABLE` naming D9 | JHB | D9 ±60 s, D1 ±90 s ("about 6:50") |
| E12-X-R01 | 1 | No D10 change at Ar→Ta and no D2 change at any sign start (vargas §1.3), so their intervals are not inside the D1 interval | DRIK-LT 2024-06-01 04:25 and BPHS-S | D1 `[0, +90] s`; D10 and D2 next edges at least 5 and 45 min after the D1 edge |
| E12-X-W01–W02 | 2 | Polar rule (§1.4.4): Tromsø 69.65° N, no Lagna facts and `SENSITIVITY_LAGNA_POLAR`; Rovaniemi 66.50° N, Lagna facts computed | WIKI-ASC, WIKI-AC | exact |
| E12-X-C01–C04 | 4 | Clock labels (§1.4.7) across the 2024 New York clock changes: 01:30 on 2024-11-03 read as EDT and as EST, and 02:30 on 2024-03-10 (in the gap) read as EST and as EDT, at `timeAccuracyMin` 60. Every reported edge's wall time is `u + 60000·offset(u)`; C01 also checks the §1.4.7 example and C03 the gap example | USC-260A, USC-261-263 | exact |

Informational, not pass/fail (records E12-I-01–I-10): JHB's approximate Lagna durations at "Indian latitudes" (D1
1 h 25 min – 2 h 20 min, D9 10–16 min, D10 9–15 min, D12 8–12 min, D60 about 2 min), the D10 change about 9 s before
the P01 birth (not discussed by JHB), Drik's "Push. Nav." column (not navāṃśa edges), PF's Delhi probe (now asserted,
§1.4.12 "PF Delhi"; I-09 records the independent check), and the monotonicity scan of §1.4.4.

How the tolerances were set (an independent pyswisseph 2.10.03 script, Lahiri, in the E12 research scratch; used only
to size the bands, never as expected values):
- **DRIK-LT.** Over the 26 rows the SE crossing lies 19.1 to 78.4 s after Drik's printed minute.
  - If Drik truncates to the minute, its instants are 18.4–19.1 s earlier than SE's on every row; if it rounds,
    48.4–49.1 s earlier. Cause UNVERIFIED.
  - The engine's truncated label is then 18.1–78.4 s after M, inside `[0, +90]` with 18 s to spare below and 11.6 s
    above.
- **DRIK-DP Moon.** Over the 12 rows the SE crossing lies −15.8 to +41.2 s from Drik's minute.
  - Drik is 15.8–18.8 s later than SE `LAHIRI` if it truncates, or 11.2–14.2 s earlier if it rounds.
  - Panchanga §1.4's ayanamsa fit (+22.9″ ≈ +42 s of Moon motion) and its early tithi ends both bear on this. The
    band ±60 s holds either way.
- **Sunrise.** Drik rounds to the nearest minute (panchanga §1.3). SE gives 05:23:34.8, 05:23:05.0 and 05:59:49.2 IST:
  residuals −25.2, +5.0 and −10.8 s.
- **JHB.** SE gives D9 changes at −200.3 s and +434.6 s and the D1 change at +1694.3 s from 06:22:00 IST, against the
  published 6:19, 6:29 and "about 6:50".
  - The ±3 min window 06:19:00–06:25:00 lies inside the Aries navāṃśa with 20 s to spare, as JHB concludes.
  - JHB gives no coordinates. The vector uses GeoNames Pune (18.51957° N, 73.85535° E). Moving the place 0.1° moves
    these edges by at most 24 s, and D9 stays `stable` east of about 73.77° E.

#### 1.4.14 Open questions (where sources disagree; choice and reason)

1. **Edge resolution.** PF E12 bisects to 0.5 s and compares the oracle with a 1 s tolerance. NS R36 / CAN-066 ask for
   ≤ 1 ms. **Choice:** the integer-ms grid of §1.4.3, compared exactly. The result is then a property of the predicate,
   not of the search, so both implementations agree to the millisecond.
2. **Which vargas.** PF E12 computes D1, D9 and D10 fully and D60 "nearest change only (±10 min horizon), otherwise
   below resolution". The plan-final orchestration note asks for every varga Lagna's changes inside the window.
   **Choice:** every computed varga gets `prevMs` and `nextMs` (6 h horizon), its window changes (up to 16) and a status.
   With shared roots this fits the budget (§1.4.11). "Below resolution" is a status (NS §2.26), not a missing value.
3. **Warnings per fact.** PF E12 raises one warning per fact, with `{fact, marginSec, side}`. **Choice:** one
   `VARGA_LAGNA_UNSTABLE` per chart, for D9 and D10 only; `marginMs`; the pada warning only when the pada is the sole
   Moon change. D22 makes each warning a banner, and per-varga banners would appear on every chart (§1.4.8).
4. **Sign change or part change.** JHB's "D10 9 to 15 minutes" counts every dasāṃśa part. Under BPHS ch. 6 vv. 13–14
   the D10 sign does not change at the start of an even sign, so a D10 Lagna can last up to about 28 min at Delhi
   (two merged parts). D2 and D24 behave alike (vargas §1.3). **Choice:** the change of the varga **sign**, the fact
   the user reads. What JHora's "time to change the lagna" counts was not verified.
5. **Drik offsets.** Against SE `LAHIRI`, Drik's lagna instants are 18.4–19.1 s early on all 26 rows if Drik truncates
   (48.4–49.1 s if it rounds). Its Moon instants are 15.8–18.8 s late if it truncates (11.2–14.2 s early if it rounds)
   (§1.4.13). The cause is UNVERIFIED, as in panchanga §1.4. **Choice:** keep SE `LAHIRI` and set the vector tolerances
   from the observed residuals plus Drik's minute display. No Drik-compatibility mode.
6. **`moonSign` added; hora lord and Lagna nakṣatra not computed** (§1.4.1).
   - NS CAN-059 and UX-010 (MUST) list the hora lord; PF E12 and plan-final E12 do not. Its edges are not roots: they
     are the hora boundaries of the Vedic day, under the pañcāṅga's hora definition (INV-029). The predicate belongs
     to the hora module, which E12 does not own. **Choice:** not in this pass. It is a request to INT to schedule it
     as a sixth fact (`horaLord`, value = graha index) with the same §1.4.3 definitions.
   - The Lagna nakṣatra needs no fact of its own: its edges are D9 edges (§1.4.1).
7. **A clock change inside the window** (a DST change, the end of an LMT era). **Choice:** each edge is labelled with
   the birthplace's clock at that instant (`F` of §4.4 LM-5, the function that resolved the birth; §1.4.7), and the
   UI marks a label whose offset differs from the birth's. A label answers "what would the birth record say for a
   birth at this instant", and a record made then shows the zone's clock then. The birth's own offset would label a
   fall-back edge one hour late (§1.4.7 example). Fix round 1 (2026-12-07) reversed the earlier choice, which kept the
   birth's offset and gave the opposite reason.
8. **`timeAccuracyMin = 0`.** It means `U = 0`, not ±30 s for a time written to the minute. The user's statement is
   honoured; the intake offers ±5 min as the smallest non-exact choice.
9. **Polar latitudes.** NS asks to "flag instability, never crash". **Choice:** no Lagna windows beyond
   `|lat| + ε_true ≥ 89.99°` (§1.4.4), with an info warning. A non-monotone Lagna would need a separate scan
   definition, for a handful of births.
10. **Removal of the arc warning** changes every user's warnings (D37 makes it silent in the settings). Only the
    explicit "off" (0) is carried over (§1.4.9).
11. **Asymmetric window.** NS §5.4.3 and UX-005 (MUST) offer an asymmetric uncertainty window at intake; `ChartInput`
    has only `timeAccuracyMin`. **Choice:** symmetric `U` in this pass. The §1.4.3 definitions extend unchanged with
    `−U_before_ms < k ≤ U_after_ms`, once E4b/E15 add the input field (a request to INT).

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
| `FAGAN_BRADLEY` | 0 | 24°02'31.36" mean at B1950.0 (JD TT 2433282.42346), Newcomb precession; SE 2.09+ subtracts 0.41256" (SE-GEN 2.8.11) | Western sidereal (Fagan/Bradley "synetic vernal point"); §2.4.2 |
| `USHA_SHASHI` | 4 | 18°39'39.46" mean at J1900.0 (JD TT 2415020.0); ζ Psc (Revatī) near 29°50' Pisces | Usha & Shashi (1978), via R. Hand; §2.4.2 |
| `USER` | 255 | `t0` (JD TT), value V at t0 (deg), and whether V is true or mean, all supplied by the user | SE-PRG 11.1; §2.4.1 |

The fixed-star ayanamsas (27, 28, 29) work with the shipped files without `sefstars.txt` (COMPUTED: both
libraries returned Spica via `fixstar2_ut('Spica')` and computed TRUE_CITRA/TRUE_PUSHYA without a star file).

#### 2.4.1 `USER` mode (E5; plan D17, PF E5 item 4)

**Settings.** The settings unit `sky` holds three keys:
- `core.ayanamsa.userT0JdTt` = t0, in JD TT;
- `core.ayanamsa.userAyanT0Deg` = V, in degrees;
- `core.ayanamsa.userAyanT0Kind` = `'true'` or `'mean'`.

The same three keys apply whenever the USER ayanāṃśa is used: as the chart ayanāṃśa (`core.ayanamsa.mode`) and as
the Pañcāṅga calendar ayanāṃśa (`panchanga.calendarAyanamsa`). There is only one set of USER parameters
(panchanga §2.5).

**SE convention.** SE-PRG 11.1. EXPERIMENT (COMPUTED, sweph 2.10.04 and pyswisseph 2.10.03, `p1.cjs`):
`set_sid_mode(SE_SIDM_USER, t0, ayan_t0)` makes `ayan_t0` the **mean** ayanāṃśa at t0.
`get_ayanamsa_ex(t0, SEFLG_SWIEPH|SEFLG_NONUT)` equals `ayan_t0` to 4e-11", and the true value at t0 is
`ayan_t0 + Δψ(t0)`.

**Rule.** Run this before every computation, as for every mode:
```
Δψ(t0)  = swe_calc(t0, SE_ECL_NUT, SEFLG_SWIEPH).data[2]   // nutation in longitude, degrees, at JD TT t0 (SE model)
ayan_t0 = V              if kind = 'mean'
        = V − Δψ(t0)     if kind = 'true'                   // one IEEE subtraction
set_sid_mode(SE_SIDM_USER, t0, ayan_t0)
```
- With kind `'true'`, the true ayanāṃśa at t0 (`get_ayanamsa_ex(t0, SEFLG_SWIEPH)`) equals V to 1e-12°.
- With kind `'mean'`, the mean ayanāṃśa at t0 equals V.
- Both identities hold modulo 360°: SE returns every ayanāṃśa in [0°, 360°), so a negative V (the schema allows
  −360 … 360) reads back as V + 360. The sidereal positions are the same either way (COMPUTED, sweph 2.10.04:
  V = −5.5 at t0 = 2597000.5 gives 354.5).
- `data[2]` equals `get_ayanamsa_ex(t0, SWIEPH) − get_ayanamsa_ex(t0, SWIEPH|NONUT)` under any mode to 2e-12°. The
  `SE_ECL_NUT` call is used because it needs no sidereal mode.
- Δψ at 1956-03-21 0h TT is 0.0046602448306° = 16.776881" (COMPUTED). The sign is checked against MEEUS Ex. 22.a
  (vector E5-AYA-03).

**Defaults.**
- **t0** = 2435553.5 (1956-03-21 0h TT, the IAE/CRC Lahiri epoch). Unchanged.
- **kind** = `'true'` for fresh settings. Settings stored before epoch 1 get `'mean'` (UPGRADES[1], D21), so their
  charts do not move. This is already in the settings unit.
- **V** = **23.250221199425269** (= 23°15'00.7963"), held in the frozen constant `USER_AYANAMSA_DEFAULT_DEG`.
  - It is SE's `LAHIRI` true ayanāṃśa at t0 in sweph 2.10.04 (pyswisseph 2.10.03 gives the same double).
  - With kind `'true'`, the unedited USER mode therefore reproduces `LAHIRI`: |USER − LAHIRI| ≤ 2.1e-10", true and
    mean, at 1800, 1900, 1950, 2000, 2025 and 2399 (COMPUTED).
  - A test asserts that `get_ayanamsa_ex(2435553.5, SEFLG_SWIEPH)` in mode `LAHIRI` equals the constant to 1e-12°.
    That test fails on purpose if an SE update moves Lahiri.
  - Derivation from published values:
    - 23°15'00.658" (IAE 1989 p. 556, quoted in SE-GEN 2.8.5);
    - + 0.13036" (SE-GEN 2.8.11, the Lahiri precession correction);
    - + 0.0080" (Δψ at t0 under SE's IAU 2000B model minus Wahr 1980: 16.7769" − 16.7689"; the Wahr value
      0.004658035° is the one sweph.h subtracts in its Lahiri entry);
    - = 23°15'00.7963". Vector E5-AYA-04.
- The previous default V = 23.250182778 (= 23°15'00.6580") was the IAE value itself. Changing a default needs a
  `DEFAULT_CHANGES` entry (D21) in `src/shared/settings/sky.ts`:
  ```
  { key: 'core.ayanamsa.userAyanT0Deg', from: 23.250182778, to: 23.250221199425269, epoch: 1,
    rationale: <text below>, source: 'astro-core §2.4.1 (USER mode); SE-GEN 2.8.11' }
  ```
  The rationale, shown to the user, is: "The USER ayanāṃśa now starts from the Swiss Ephemeris Lahiri value at its
  epoch (23°15′00.7963″ on 21 March 1956, nutation included), so an unedited USER mode gives exactly the Lahiri
  chart. Your settings keep 23°15′00.6580″ until you adopt this. It changes only what is computed with the USER
  ayanāṃśa: nothing while neither the chart nor the calendar ayanāṃśa is USER."

Each combination of V and kind, compared with `LAHIRI` at 2000-01-01 0h UT (COMPUTED, `aya_chk.py`; sweph 2.10.04
gives the same):

| V | kind | USER − LAHIRI (true) | Who has it |
|---|---|---|---|
| 23.250182778 (old default) | mean (legacy) | +16.6386" | existing settings, unchanged charts |
| 23.250182778 | true | −0.1383" | an existing user who adopts only the kind change |
| 23.250221199425269 (new default) | true | −2.0e-10" | fresh settings, or both changes adopted |
| 23.250221199425269 | mean | +16.7769" (= Δψ at t0) | a user who adopts only the V change |

**Help texts** (`src/renderer/src/model/settingsMeta/sky.ts`; the source is `astro-core §2.4.1; SE-PRG 11.1` for all
three, and `SPEC_PENDING` is removed):
- `userT0JdTt`, label "User ayanāṃśa epoch (JD TT)": "Reference epoch t0, as a Julian Day in Terrestrial Time.
  Used only when the chart ayanāṃśa or the Pañcāṅga calendar ayanāṃśa is USER."
- `userAyanT0Deg`, label "User ayanāṃśa at epoch (°)": "Ayanāṃśa at t0, in degrees. The default is the Swiss
  Ephemeris Lahiri value at 21 March 1956 (23°15′00.7963″, true), so an unedited USER mode gives the Lahiri chart.
  Used only when the chart or the calendar ayanāṃśa is USER."
- `userAyanT0Kind`, label "User ayanāṃśa value kind". The options are `true` "True (with nutation)" and `mean`
  "Mean (Swiss Ephemeris SE_SIDM_USER convention)". Help: "Whether the value at t0 is true (with nutation), as the
  built-in ayanāṃśas are shown, or mean (Swiss Ephemeris SE_SIDM_USER convention). Settings saved before this
  choice existed keep Mean, so their charts do not move. Used only when the chart or the calendar ayanāṃśa is USER."

#### 2.4.2 `FAGAN_BRADLEY` and `USHA_SHASHI` (E5; PF E5 item 5)

- **`FAGAN_BRADLEY`**, SE id 0, label **"Fagan-Bradley (Western sidereal)"**.
  - Definition (SE-GEN 2.8.2): "ayanamsha = 24°02'31.36" for 1 Jan. 1950 with Spica at 29 vi 06'05" (without
    aberration)".
  - The Fagan/Bradley "synetic vernal point" 335°57'28.64" (= 360° − 24°02'31.36") is a **mean** value "for the
    epoch 1950.0". sweph.h quotes Fagan/Firebrace for this. SE reads the epoch as B1950 (t0 = JD TT 2433282.42346)
    with Newcomb precession.
  - Since 2.09, SE applies a correction of 0.41256" (SE-GEN 2.8.11 table, "0 Fagan-Bradley 0.41256" Newcomb"). It
    keeps the sidereal positions of the Newcomb-based definition under SE's Vondrák 2011 precession.
  - So SE's mean value at t0 is 24°02'31.36" − 0.41256" = 24°02'30.94744" (COMPUTED 24°02'30.9474" =
    24.041929837°). Vectors E5-AYA-07 and E5-AYA-08.
  - It is the Western sidereal ayanāṃśa, offered for comparison. The label says so.
- **`USHA_SHASHI`**, SE id 4, label **"Usha-Shashi"**.
  - Definition (SE-GEN 2.8.3): "Usha-Shashi ayanamsha: ayanamsha = 18°39'39.46 1 Jan. 1900 zePsc (Revatî) 29pi50'
    (today)".
  - sweph.h has `{J1900, 360 − 341.33904}`, i.e. 18.66096° = 18°39'39.456" mean at JD TT 2415020.0. There is no
    precession correction: the mode is not in the SE-GEN 2.8.11 table. Vectors E5-AYA-09 and E5-AYA-10.
  - The book is Usha & Shashi, *Hindu Astrological Calculations* (Sagar, 1978). SE took the value from Robert Hand
    and says "We do not have this book", so the primary source is UNVERIFIED (§11).
- Both modes are added to `SELECTABLE_AYANAMSA_MODES`, which then holds every mode of the §2.4 table: the 14 of
  `AYANAMSA_MODES` (`src/shared/constants/tables.ts`, the modes of the first release) plus these two, which
  `AYANAMSA_SE_ID` already maps. They are therefore valid for `core.ayanamsa.mode` and for
  `panchanga.calendarAyanamsa`. No default changes.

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
| 0 FAGAN_BRADLEY (E5) | 23.348580846 = 23°20'54.8910" | 24.041015209 = 24°02'27.6548" | 24.736411134 = 24°44'11.0801" | 25.0896057795 = 25°05'22.5808" |
| 4 USHA_SHASHI (E5) | 18.665821744 = 18°39'56.9583" | 19.358256182 = 19°21'29.7223" | 20.053652167 = 20°03'13.1478" | 20.406846837 = 20°24'24.6486" |

Mean ayanamsa (no nutation), Lahiri family plus the E5 modes:

| Mode | 1900 | 1950 | 2000 | 2025 |
|---|---|---|---|---|
| 1 LAHIRI | 22.460530592 = 22°27'37.9101" | 23.158725144 = 23°09'31.4105" | 23.857073231 = 23°51'25.4636" | 24.206343097 = 24°12'22.8351" |
| 46 LAHIRI_ICRC | 22.460227255 = 22°27'36.8181" | 23.158421806 = 23°09'30.3185" | 23.856769894 = 23°51'24.3716" | 24.206039759 = 24°12'21.7431" |
| 43 LAHIRI_1940 | 22.445761346 = 22°26'44.7408" | 23.143955982 = 23°08'38.2415" | 23.842304138 = 23°50'32.2949" | 24.191574031 = 24°11'29.6665" |
| 44 LAHIRI_VP285 | 22.466924848 = 22°28'00.9295" | 23.165116966 = 23°09'54.4211" | 23.863462108 = 23°51'48.4636" | 24.212730309 = 24°12'45.8291" |
| 27 TRUE_CITRA | 22.444752508 | 23.142277204 | 23.839949597 | 24.188982084 |
| 0 FAGAN_BRADLEY (E5) | 23.343738215 = 23°20'37.4576" | 24.041932776 = 24°02'30.9580" | 24.740280872 = 24°44'25.0111" | 25.089550741 = 25°05'22.3827" |
| 4 USHA_SHASHI (E5) | 18.660979113 = 18°39'39.5248" | 19.359173750 = 19°21'33.0255" | 20.057521905 = 20°03'27.0789" | 20.406791799 = 20°24'24.4505" |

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
| 0 FAGAN_BRADLEY (E5) | 179°06'03.6515" | 179°06'01.2399" | 179°05'58.8074" | 179°05'57.9528" |
| 4 USHA_SHASHI (E5) | 183°47'01.5842" | 183°46'59.1724" | 183°46'56.7397" | 183°46'55.8850" |

E5 rows (FAGAN_BRADLEY, USHA_SHASHI): COMPUTED with sweph 2.10.04 (`p3.cjs`) and re-run in pyswisseph 2.10.03
(`aya_chk.py`). The two agree to ≤ 1e-9°. The FAGAN_BRADLEY 2025 true value is given to 10 decimals because the
libraries straddle the 9th-decimal rounding (sweph 25.0896057795304, pyswisseph 25.0896057794036).
Under FAGAN_BRADLEY Spica is near 29°06' Virgo, as the definition intends (§2.4.2). Under USHA_SHASHI it is
near 3°47' Libra, and ζ Psc (Revatī) is near 29°49' Pisces: 359°49'18" in 2025, derived from TRUE_REVATI, which
fixes ζ Psc at 359°50' (20.395254936° − 20.406846837° = −41.7"). SE-GEN 2.8.3 says "29pi50' (today)".

#### 2.5.1 Published values of the E5 modes vs SE

| Mode | Source | Instant | Kind | Published | SE production | Δ (SE − published) | Vector, tolerance |
|---|---|---|---|---|---|---|---|
| FAGAN_BRADLEY | SE-GEN 2.8.2 | JD TT 2433282.42346 (B1950.0) | mean | 24°02'31.36" | 24°02'30.9474" | −0.4126" = the documented −0.41256" correction (SE-GEN 2.8.11) | E5-AYA-07: published − 0.41256", 0.001" |
| FAGAN_BRADLEY | Erlewine, Astro*Dictionary "Ayanamsa" (1950.0 = 1950 Jan 0.923 UT) | B1950.0 | mean | 24°02'31" (to 1") | 24°02'30.9474" | −0.05" | E5-AYA-08, 0.5" (published rounding) |
| USHA_SHASHI | SE-GEN 2.8.3; sweph.h `360 − 341.33904` | JD TT 2415020.0 (J1900.0) | mean | 18°39'39.46" | 18°39'39.4560" | −0.004" | E5-AYA-09, 0.006" (published rounding) |
| USHA_SHASHI | Erlewine, Astro*Dictionary "Ayanamsa" | B1950.0 | mean | 19°21'33" (to 1") | 19°21'33.0149" | +0.015" | E5-AYA-10, 0.5" |

Erlewine's table gives the other modes at the same instant as well. The values match the SE mean ayanāṃśa at
B1950: Lahiri 23°09'31" (SE 23°09'31.3999") and Raman 21°42'45" (SE 21°42'44.7150"). So the table is a mean-value table.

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

### 2.7 Per-graha fields for the planet table (E5)

Every `BodyPosition` (`src/shared/types/positions.ts`) carries these fields for all nine grahas. They come from the
single `calc_ut` call of §1.2: flags `SEFLG_SWIEPH|SEFLG_SPEED|SEFLG_SIDEREAL`, plus `SEFLG_TOPOCTR` when
`positions.topocentric` is on.

| Field | Unit and meaning | Su, Mo, Ma, Me, Ju, Ve, Sa | Ra | Ke |
|---|---|---|---|---|
| `lon` | sidereal longitude, degrees [0, 360) | `data[0]` | `data[0]` of the node type (§3.2) | `norm(lon_Ra + 180)` |
| `lat` | ecliptic latitude of date, degrees, signed (north +) | `data[1]` | exactly `0` | exactly `0` |
| `speedLon` | sidereal longitude speed, degrees/day, signed: tropical speed − true-ayanāṃśa rate (§2.2) | `data[3]` | `data[3]` | `speedLon_Ra` |
| `speedLat` | latitude speed, degrees/day | `data[4]` | exactly `0` | exactly `0` |
| `distanceAu` | distance, AU | `data[2]` | `data[2]` as SE returns it | `distanceAu_Ra` |

- **Nodes.** A lunar node is a point of the ecliptic by definition (§3.1: the intersection of the Moon's orbit with
  the ecliptic), so its latitude and latitude speed are 0.
  - SE returns |lat| ≈ 1e-16 for the true node (round-off).
  - The engine stores the literal `0` (positive zero, never `−0`) for `lat` and `speedLat` of both nodes, whatever
    the node type. Otherwise the planet table could show "−0°00′00″".
  - Ketu's `speedLon` equals Rahu's, with the same sign (§3.1).
- **Frame.** Geocentric by default; topocentric when `positions.topocentric` is on (§2.1). `lat` is unaffected by
  the sidereal conversion: SE rotates along the ecliptic of date, so the sidereal latitude equals the tropical one.
- **The Sun's latitude** is not 0: about ±0.0002° (the Earth–Moon barycentre offset, e.g. +0.0002274° at J2000).
  It is kept as SE returns it.
- **Display** (U3, renderer formatting only):
  - "Motion/day" shows `speedLon` as a signed d°m′s″ per day.
  - "Latitude" shows `lat` as a signed d°m′s″.
  - Both are truncated per §1.4, never rounded.
  - No value is derived in the renderer.
- **Precision against JPL** (vectors E5-PT-01..05, Horizons DE441 at 2000-01-01 12:00 UT):
  - |β_SE − β_Horizons| ≤ 1.1e-5° (0.04"). The residual is the ecliptic-of-date model: SE uses Vondrák 2011
    precession, Horizons the IAU 1976/1980 ecliptic.
  - Tropical speed vs the Horizons finite difference: ≤ 4.4e-6 °/d for Sun–Saturn. For the Moon it is 2.5e-5 °/d,
    because SE's Moon speed differs by 2.0e-5 °/d from the finite difference of SE's own positions (COMPUTED,
    `spd.py`).
  - These residuals are far below the 1" display resolution.

### 2.8 The Moon's phase at the chart instant (E5)

The Moon's `BodyPosition` carries `phase: MoonPhase`. The other grahas have no `phase` field. It feeds the Moon
porthole and the inspector ("Waning · 2.1% lit at birth"), and is never computed in the renderer.

```
MoonPhase = {
  illuminatedFraction: number      // k in [0, 1]
  waxing: boolean
  elongationDeg: number            // norm(λMo − λSu), [0, 360)
  phaseAngleDeg: number            // i in [0, 180]
  frame: 'geocentric' | 'topocentric'
}
```

**Inputs.** The chart's own Sun and Moon `BodyPosition`s: `lon`, `lat`, `distanceAu`. There is no extra SE call.
`frame` echoes `positions.topocentric`. Sidereal and tropical inputs give the same result, because the ayanāṃśa
cancels in the differences and β is the same.

**Computation** (evaluate in this order; angles in radians inside):
```
u(λ, β)  = (cos β · cos λ, cos β · sin λ, sin β)
uM = u(λMo, βMo);  uS = u(λSu, βSu);  R = Su.distanceAu;  Δ = Mo.distanceAu
ψ  = atan2(|uM × uS|, uM · uS)           // elongation of the Moon from the Sun (MEEUS 48.2, vector form)
i  = atan2(R · sin ψ, Δ − R · cos ψ)     // phase angle Sun–Moon–observer (MEEUS 48.3), in [0, π]
k  = (1 + cos i) / 2                     // illuminated fraction (MEEUS 48.1)
illuminatedFraction = k
phaseAngleDeg       = i in degrees
elongationDeg       = norm(λMo − λSu)    // from the sidereal `lon` values as stored
waxing              = elongationDeg < 180
```
- **Boundary (half-open).** Elongation [0, 180) is waxing and [180, 360) is waning. Exact new moon (0) is waxing and
  exact full moon (180) is waning. This is the śukla/kṛṣṇa split of the tithi (panchanga §3: tithi index 0..14 is
  śukla, i.e. elongation in [0°, 180°)).
- **Which paksha it matches.** In the same frame, `waxing` equals the paksha. With `positions.topocentric` off, that
  is the birth `panchanga.paksha`. With it on, it is the topocentric dual paksha (panchanga §8.2); the birth
  panchanga itself stays geocentric.
- **Fraction vs elongation.** `elongationDeg` (longitude only) decides `waxing`, and ψ (full 3D angle, with the
  Moon's latitude) decides k. So k does not reach 1 at full moon or 0 at new moon. At the full moon of 2024-12-15
  09:02 UT, ψ = 175.05° and k = 0.99815 (vector E5-PH-02/03).
- **Precision.** k agrees with MEEUS Ex. 48.a to the published 4 decimals. Against JPL Horizons "Illu%" it agrees
  within 1.5e-5 (COMPUTED, `phase_chk.py`, 8 instants). Horizons' fraction is not exactly (1 + cos i)/2 of its own
  printed phase angle, by up to 1.5e-5. The display shows 0.1 %.
- **Display** (U1b/U3): the percentage is `100·k`, truncated to the shown precision (§1.4). The caption is
  "Waxing" or "Waning" from `waxing`.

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
software: treats civil UTC as UT1; differs by |UT1 − UTC| ≲ 1 s ⇒ Moon ≤ 0.65" at its fastest 15.4°/day, Ascendant
~15" at a typical rate). Its info warning `TIME_JULDAY_LEGACY` reads `Legacy julday conversion: civil UTC treated as
UT1 (difference up to about 1 s; none before 1972)`.

|UT1 − UTC| as `swe_utc_to_jd` gives it (COMPUTED 2026-12-07 (E4b fix round 5, E14's request), every day at 00:00Z,
1960–2100; E14 fix round 3 measured the same): 0 before 1972; at most 0.81 s over 1972–2025 (0.8116 s on
1973-01-01, both the engine's SE 2.10.04 and pyswisseph 2.10.03), as SE then has measured values; past them SE
extrapolates ΔT and the difference reaches about 1 s (0.9997 s at 2030-08-07 00:00Z with SE 2.10.04, 1.0007 s that day
in E14's sampling; 0.9995 s on 2033-09-16 with pyswisseph 2.10.03) before SE reads UTC as UT1. IERS keeps the real
|UT1 − UTC| below 0.9 s, but the engine's bound is the model's. Changed 2026-12-07 (E4b fix round 5): this section,
§1.4.7, §4.1.1 IK-8 and the warning said "< 0.9 s".

ΔT is SE's internal model (SE-PRG 9; for 2.10.04: "Stephenson, Morrison and Hohenkerk 2016 with the addendum
2020; table ... predictions until 2033", SE-PRG 28.3). No user override in normal mode.

Gregorian calendar throughout (app range 1800–2399 is entirely Gregorian).

**Place input (PL-1 … PL-3).** Every chart input carries a `place` (`src/shared/types/place.ts`) whatever its
`timeMode`: zone, fixedOffset, lmt, iṣṭakāla (§4.1.1 IK-7 step 5) and an unknown birth time alike. The engine checks it
before any ephemeris call; each failure throws `TimeError('INVALID_INPUT')`. `computeChart` checks `place`, then
`elevation` and the type of `tz` (`checkInput`, `src/engine/chart.ts`); `resolveTime` (and its derived form for an
unknown birth time) checks `lat` and `lon` after the date (`src/engine/time/resolve.ts`); the zone's existence is
checked where the zone is read (§4.2). IK-7 step 5 lists the iṣṭakāla path's own order. `<x>` below is the offending
value as JavaScript `String(x)` prints it.
- **PL-1.** `place` is an object (`input.place must be an object`).
- **PL-2.** `lat` is a finite number from −90 to 90 (degrees, north positive; `latitude <x> out of range`) and `lon` a
  finite number from −180 to 180 (degrees, east positive; `longitude <x> out of range`). `tz` is a string
  (`input.place.tz must be an IANA zone id string`). In zone mode and for an iṣṭakāla, whose offsets come from the
  zone, it must name a zone the runtime knows (`Unknown IANA time zone "<tz>"`, §4.2). A chart on a fixed offset or in
  LMT mode reads no zone rules (step 1 above; it keeps that one clock for every instant, §4.4 LM-10 "Which charts"), so
  its `tz` is stored as given and not looked up; the IPC validator checks only its form (`src/main/validate/places.ts`).
- **PL-3.** `elevation` is a finite number of metres or `null` (`computeChart`: `input.place.elevation must be a finite
  number (metres) or null`; the `resolveTime` channel for an iṣṭakāla: IK-7 step 5's text).
  - `null` is an elevation that is not known: a gazetteer place whose source gives none (GeoNames has no elevation and
    its terrain model no data there). Every computation reads it as 0 m wherever a place becomes an observer
    (`elevationOf` and `placeGeo` in `src/engine/math.ts`, `geo.elevation = elevation ?? 0`; the oracle reads `None`
    as 0.0 the same way). The computed result is therefore the same as for 0. An elevation is read only by the rise and
    set searches under `core.sunrise.useElevation` (§6.1, §6.5) and by topocentric positions.
  - A reader that shows the elevation says it is unknown and never prints `0 m`, which would claim sea level.
  - The gazetteer (`scripts/build-geo.mjs` `elevationOfRow`) takes GeoNames' elevation column when it is given, else
    its terrain model (`dem`), else `null`. An elevation column of exactly 0 that the terrain model puts 30 m or more
    away is a placeholder, not a height, and the terrain model is used instead. 30 m covers the model's own error
    (SRTM's absolute height error is under 16 m at 90%; Farr et al. 2007, *Rev. Geophys.* 45, RG2004) and its reading
    of roofs over a city at sea level. Vectors (GeoNames cities15000; elevation column, `dem` → stored): Chagni 0,
    1637 → 1637; Józsefváros 0, 110 → 110; Bukit Bintang (Kuala Lumpur) 0, 56 → 56; Loboc 0, 47 → 47; New Orleans 0,
    18 → 0 (the city lies at about −2 to +6 m); Bandar Sunway 0, −18 → 0; Tromsø empty, −9999 → `null`. The 29
    explicit zeros have `dem` from −18 to 18 or from 47 up, nothing between (`test/integration/main-places.test.ts`).
  - The IPC validator (`src/main/validate/places.ts`) and the stored home place (`display.home.place`,
    `src/shared/settings/display.ts`) accept the same `null` and bound a number to −1000 … 9000 m.
- Changed 2026-12-09 (Wave 2A engine pass; QA: Tromsø, Maracaibo and Monaco showed "0 m above sea level"): an unknown
  elevation was stored as 0, indistinguishable from a place at sea level, and `null` was rejected. The rule was first
  written only in IK-7 step 5 (the iṣṭakāla input) and cited elsewhere as "§5.1 step 5", which is the Lagna section;
  it now sits here, for every time mode, and IK-7 step 5 refers to it. The gazetteer's placeholder bound was first
  100 m, which kept Bukit Bintang and Loboc at 0 and printed "0 m" for them; it is now 30 m.

`timeMode = "ishtakala"` is not a clock reading. Steps 1–3 above do not apply to it: §4.1.1 gives the instant
directly from the sunrise. Steps 4–5 are unchanged, and the stored record adds the iṣṭakāla echo (§4.1.1 IK-8).

#### 4.1.1 Iṣṭakāla input (`timeMode: "ishtakala"`)

Added 2026-12-07 (plan package E4c; plan-fixes E4 item 6; NORTH-STAR §2.1, CAN-010, ORC-T9). Julian-calendar input
is deferred and is not part of this subsection. The rule ids IK-1 … IK-9 are referenced by the tests and by the
external vectors in `test/fixtures/external/E4c.json`.

Citation keys used only in this subsection:

| Key | Source |
|---|---|
| PVR-TB | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* (Sagar, 2000; free PDF re-issued by the author, 2010), `https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf`. Page numbers are the printed ones. The author also wrote Jagannatha Hora. |
| DRIK-VT | Drik Panchang, "Vedic Time – Ishtakala", `https://www.drikpanchang.com/utilities/vedic-time/vedic-time-ishtakala.html` (read 2026-12-07). |
| DRIK-DP | Drik Panchang day panchang, `https://www.drikpanchang.com/panchang/day-panchang.html?date=07/12/2026` (New Delhi) and `...?geoname-id=1275339&date=07/12/2026` (Mumbai), read 2026-12-07. |
| TAD | timeanddate.com sun tables, `https://www.timeanddate.com/sun/norway/tromso?month=11&year=2026`, `...?month=12&year=2026`, `https://www.timeanddate.com/sun/samoa/apia?month=12&year=2026` (read 2026-12-07; upper limb with refraction; whole minutes). |
| PYJH-SRC | PyJHora 5.0.6 source, `jhora/utils.py` `udhayadhi_nazhikai` (third-party Python port of JHora; read, not executed). |
| JPL-HZ | NASA/JPL Horizons API (DE441) observer tables of the Sun, airless, as recorded in E5's vectors E5-VD-12, -13 and -15 (`test/fixtures/external/E5.json`, retrieved 2026-12-07). |

**IK-1. Units (mean ghaṭī, the default).**
- An iṣṭakāla is the time elapsed from the sunrise `S` that begins the Vedic day of birth, written as whole
  ghaṭīs plus vighaṭīs. 60 vighaṭī = 1 ghaṭī.
- The elapsed count in vighaṭīs is `E = ghati·60 + vighati` (a real number; a vipala is 1/60 vighaṭī and is entered
  as a fraction of `vighati`).
- Setting `core.time.ishtakalaGhatiUnit` (settings unit `time`):

  | Value | 1 ghaṭī | 1 vighaṭī | Source |
  |---|---|---|---|
  | `mean24min` (DEFAULT) | 24 min = 1/60 d | 24 s = 1/3600 d | PVR-TB §5.4 p. 47 defines the ghaṭī as 1/60 of a day, i.e. 24 minutes; p. 192 n. 52 counts 2.5 ghaṭīs per clock hour. Worked examples: PVR-TB Example 8/9 and Exercise 8 (pp. 46–47, answers p. 50), p. 199. PYJH-SRC uses the same 2.5 per hour. |
  | `dayFraction` | (N − S)/60 | (N − S)/3600 | DRIK-VT: Drik's 60-ghaṭī ("Ishtakala") clock divides sunrise to next sunrise into 60 ghaṭīs and is the one Drik recommends for recording birth times. |

  `N` is the next sunrise (IK-3). The two units agree at `E = 0` and differ by `(E/3600)·|(N − S) − 1 d|`: at New
  Delhi on 2026-12-07 (`N − S` = 24 h 00 min 42 s, DRIK-DP) that is 21 s at 30 ghaṭī; at Tromsø on 2026-11-26
  (24 h 24 min, TAD) it is 12 min.
- This setting is independent of `jaimini.specialLagna.ghatiUnit` (jaimini-misc §8). Each module reads only its own
  key, and the two may differ.
- The rule of `core.time.ishtakalaGhatiUnit` is this table, and E4c has landed (§4.1.1 IK-1 … IK-9). Request to S8
  (renderer, recorded 2026-12-08 by the time group, as unknown-time §16 does for `core.time.unknownAnchor`): in
  `src/renderer/src/model/settingsMeta/time.ts` the key still cites `SPEC_PENDING` with `pending('E4c', 'S8', …)`;
  cite `astro-core §4.1.1 IK-1` instead and drop the pending marker.

**IK-2. Units (`dayFraction`).** As in the table above. Under `dayFraction` the Vedic day is exactly 60 ghaṭī, so every
valid input has `E < 3600` (ghati ≤ 59).

**IK-3. Which sunrise (`vedicDayDate`).**
- `vedicDayDate` is the civil date, at the birthplace, of the sunrise `S` that begins the Vedic day of birth. For a
  birth between midnight and sunrise it is the **previous** civil date. PVR-TB Exercise 8 (p. 47) counts a birth at
  03:11:48 on 1961-05-28 from the 06:19:18 sunrise of 1961-05-27; its published answers (p. 50) imply 52.1875 ghaṭī
  elapsed (vector E4c-A1). PYJH-SRC does the same for a birth before sunrise.
- `S` is the sunrise that the app's day Pañcāṅga shows for that civil date at that place, under the current
  `core.sunrise.*` settings (§6.1). In the order of operations:
  ```
  c   = civilNoonOffset(place, vedicDayDate, settings).minutes   // §4.4 Review log 9: zone clock, or birthplace LMT
  k   = dateLineShift(c, λ)                                      // §6.2 Review log 10; 0 except across the date line
  geo = { lat: φ, lon: λ, elevation: elevation ?? 0, dateLineShift: k }   // §4.1 PL-3: null (unknown) is 0 m
  S   = sunriseOnCivilDate(vedicDayDate, geo, settings)          // §6.4.1 (canonical window n, PF bound r ≥ jd0)
  day = vedicDayAt(S, geo, settings)                             // §6.4.3 (E5); day.sunrise must equal S bit for bit
  N   = day.nextSunrise
  ```
  If `day.sunrise ≠ S`, that is an engine invariant violation (`INTERNAL`), never a user error.
- Across the date line `k ≠ 0` matters: at Apia (Pacific/Apia, UTC+13, λ −171.77°) `k = +1`, and the sunrise of
  civil 2026-12-07 is the one TAD lists for 7 December (05:50), not the sunrise one civil day later (vector E4c-P10).
- **Polar note: `S` on the previous clock date.** `S` is dated by local mean time (§6.4.1, "two frames"): the
  clock differs from it by δ = c − 4λ − 1440k minutes. When δ < 0, a sunrise in the first |δ| minutes after local
  mean midnight falls before the clock midnight, so on the clock `S` lies on the civil date before `vedicDayDate`
  (`civilDaySunrise`'s `sunriseClockDate: 'previous'`). Only a clock more than 11 h 43 min ahead of local mean time
  could put it on the next date (§6.4.1); the 26 polar clocks of E5's scan run from 76 min behind to 175 min ahead
  (§6.4.4).
  - Where. It needs a sunrise less than |δ| after local mean midnight: near the polar circles, around the start and end
    of the midnight sun, or under a clock hours behind local mean time. At the zones' own coordinates (zone.tab) the
    only clocks 2 h or more behind it are the "-00" (UTC) that tzdb gives the Antarctic stations while unstaffed, 4.2 h
    (Antarctica/Mawson) to 10.6 h (Antarctica/Macquarie) behind, and three that are 2.1–2.2 h behind (+09 at Kwajalein
    1941–1944 and Nauru 1942–1945, +05 at Vostok since 2023-12-18), which matter only near the polar circles. Under a
    "-00" clock `S` lies on the previous clock date whenever the sunrise is less than |δ| after local mean midnight,
    also away from the polar circles: at Macquarie Island (54.5° S, δ = −10.6 h, before 1948) on every date.
  - In the IK-7 step 7 sweep, every accepted date whose `S` lies on another clock date has `S` under a "-00" clock
    (330 inputs, all at UTC+0:00).
  - Changed 2026-12-07 (E4c fix round 2): this note said that it "happens only near the polar circles". Before step 7
    refused a date that the clock enters only after its noon, it also happened at Vigan (17.6° N, Asia/Manila
    1844-12-31, default `lmtPolicy`), whose `S` was 1844-12-30's (IK-7 step 7). The "-00" clocks were not considered.
  - External example (vector E4c-P16, from JPL Horizons via E5-VD-13): Vorkuta, 67.4974 N 64.0611 E, Moscow time
    (UTC+3, δ = −76 min), `hinduGeometric`. The `S` of `vedicDayDate` 2020-07-08 is the sunrise at 23:04 MSK on
    Tuesday 2020-07-07 (00:20 local mean time on Wednesday). 2 ghaṭī 30 vighaṭī later is 00:04 on 2020-07-08, the
    `vedicDayDate` itself, so IK-8 adds no previous-date sentence (E4c-P17). E5 measured 251 such sunrises among
    4 821 at Vorkuta in 2020–2035 (§6.4.3).
  - COMPUTED example: at 66.6° N, 18.95508° E on the clock UTC+1 (zone `Etc/GMT-1`, or a cross-check case with
    `tz_offset_hours` 1; δ = −15.8 min), the sunrise at 23:52:33 on 2026-06-24 is 00:08:22 LMT on 2026-06-25, so it
    is the `S` of `vedicDayDate` 2026-06-25 (`N − S` = 24.128 h; `N` is at 00:00:14 on 2026-06-26, so the clock date
    2026-06-25 has no sunrise). Under the real zone Europe/Oslo (CEST, δ = +44.2 min) the same sunrise is at 00:52:33
    on 2026-06-25 and the dates agree.
  - This is the exception stated under IK-INV1. The messages (IK-8, Errors) then name the sunrise's own civil date.
    The "previous civil date" sentence of IK-8 is judged against `vedicDayDate`, not against the date of `S`: on the
    UTC+1 clock, 0 ghaṭī 18 vighaṭī is 23:59:45 on 2026-06-24 and 0 ghaṭī 30 vighaṭī is 00:04:33 on 2026-06-25, and
    neither has the sentence (`countedFromPreviousCivilDate: false`).
- **E5's rule is in force.** A civil date with no sunrise of its own (`sunriseOnCivilDate` NONE) is never given the next
  date's sunrise. The older rule (Review log change 7) gave Tromsø, `hinduGeometric`, 2026-01-18 and 2026-07-21 the
  sunrises of 01-19 and 07-22. Both dates are now `TIME_ISHTAKALA_POLAR`, and the Sun does not rise on either clock
  date, so their message is the plain "No sunrise" text of IK-6.

**IK-4. The instant.** Evaluate exactly in this order (IEEE doubles; JD in days):
```
E = ghati*60 + vighati
mean24min:    L = (N - S)*3600      t = S + E/3600
dayFraction:  L = 3600              t = S + (E/3600)*(N - S)
```
`jdUt = t`. `jdTt = t + ΔT(t)/86400`, with ΔT from `swe_deltat` exactly as for every other `jdUt` (a user-defined ΔT
in force is used). The instant is UT1, because `S` and `N` are. Nothing is evaluated at `t` before IK-5 passes.

**IK-5. Range (half-open Vedic day).** The input is valid only if `E < L` **and** `t < N`. Otherwise it is refused
with `TIME_ISHTAKALA_RANGE`. The day is `[S, N)`: `E = 0` gives `t = S` exactly, and `E = L` (which is `t = N`) is
already the next Vedic day. The second test only matters within a rounding step of the boundary.
- Under `mean24min` a valid count can exceed 60 ghaṭī when the Vedic day is longer than 24 h. Example: New Delhi,
  2026-12-07, upper-limb sunrise. Drik's day is 24 h 00 min 42 s (DRIK-DP), which is 60 ghaṭī 1.75 vighaṭī. So
  60 ghaṭī 0 vighaṭī is valid, and 60 ghaṭī 1.75 vighaṭī is not.
- Under `dayFraction`, 60 ghaṭī 0 vighaṭī is always out of range.

**IK-6. No sunrise (polar).** `TIME_ISHTAKALA_POLAR` is raised when `S` is NONE (`missing: "sunrise"`), or when `S`
exists but `N` is NONE (`missing: "nextSunrise"`), whatever the unit. The range rule (NORTH-STAR §2.1) and the
`dayFraction` unit both need `N`.
- **A NONE `S` is not always "no sunrise"** (§6.4.1 "two frames", consumer duty). The Sun can still rise during
  `vedicDayDate` on the clock. The message reads E5's flag and does not re-derive it:
  ```
  D     = vedicDayDate;  D1 = the civil date after D
  m(X)  = the UTC instant at which the clock f (IK-8) first reads X 00:00:00 or later:
          W − o·60 000 for the first (largest) o of resolveOffsets(f, W), W = X 00:00:00 read as UTC (§4.2);
          when 00:00:00 is skipped (no such o), the instant of that clock change (gapInfo, §4.3)
  clock = { start: jdUt(m(D)), end: jdUt(m(D1)) }      // jdUt: the clock path utcMsToJd(·, jdConversion) (§4.1 step 3)
  cd    = civilDaySunrise(D, clock, geo, settings)      // §6.4.1 "The flag"; cd.sunrise is NONE here
  ```
  - **A clock day of other length** (added in E4c fix round 2). A clock change of more than 2.4 h on D makes
    `clock.end − clock.start` shorter than 0.9 d or longer than 1.1 d, and E5's `civilDaySunrise` takes only 0.9 … 1.1 d
    (it throws `RangeError`; Request to E5 in the E4c fix-round-2 report). Its answer depends on `clock` only through
    which of the date's sunrises R(n) and R(n + 1) lie in it (§6.4.1 "The flag": kind (b) is R(n) at or after
    `clock.start`, kind (a) is R(n + 1) in `[clock.start, clock.end)`). So for such a day, with `s`, `e` the two ends:
    ```
    cd = civilDaySunrise(D, {start: s, end: s + 1}, geo, settings)
    if cd.clockSunrise is not NONE:  keep it only if cd.clockSunrise.at < e (else cd.clockSunrise = NONE)
    elif e − s > 1:                  cd = civilDaySunrise(D, {start: e − 1, end: e}, geo, settings)
    ```
    The second call can add only a kind (a) sunrise in `[e − 1, e)`: its kind (b) would need R(n) ≥ e − 1 > s, which
    the first call would have found.
    - Examples (tzdb `zdump -v`, tzdata 2026f; no sunrise by hand from the Sun's declination over the clock day,
      pyswisseph): America/Danmarkshavn 1996-01-01 is read from 03:00Z (the clocks went from `Sun Dec 31 23:59:59
      1995 -03` to `Mon Jan 1 03:00:00 1996 GMT`), a 21 h day in the polar night (declination −23.06° … −22.99°, so
      the highest altitude at 76.77° N is at most 90° − 76.77° − 22.99° = −9.8°). Antarctica/Vostok 1994-01-31 is
      read from 1994-01-30T17:00Z (00:00 +07) to 1994-02-01T00:00Z (`Mon Jan 31 23:59:59 1994 +07`, then `Mon Jan 31
      17:00:00 1994 -00`), a 31 h day under the midnight sun (declination −17.58° … −17.22°, so the lowest altitude at
      78.40° S is at least 78.40° + 17.22° − 90° = +5.6°). Both give message 1.
    - Before this rule, 50 inputs of the IK-7 step 7 sweep threw that `RangeError` out of the resolver, all polar
      dates with no sunrise on the clock: America/Cambridge_Bay 1919-12-31, America/Danmarkshavn 1996-01-01,
      America/Inuvik 1952-12-31, Antarctica/Davis 1957-01-13, Antarctica/Vostok 1957-12-16, 1994-01-31 and
      1994-11-01. All now give message 1.
  - `cd.clockSunrise` NONE: the Sun does not rise on the clock date D (message 1 under Errors).
  - kind `startsNextDay` (§6.4.1 (a)): the sunrise `r = cd.clockSunrise.at` on D begins the Vedic day of `V = D1`.
    If `r` is the IK-3 sunrise of D1 (`sunriseOnCivilDate(D1)` with D1's own `geo`), an iṣṭakāla from that sunrise is
    entered as `vedicDayDate` D1 (message 2; `suggestedVedicDayDate` D1). Then the clock runs behind local mean time:
    `r` ≥ the local mean midnight that starts D1 and `r` < `m(D1)`.
  - kind `beforeLocalMeanMidnight` (§6.4.1 (b)), with `V = D`; or kind `startsNextDay` when `r` is not the IK-3
    sunrise of D1: `r` begins the Vedic day of `V` but lies before the local mean midnight that starts `V`. This app
    dates a sunrise by local mean time (§6.4.1, the PF bound `r ≥ jd0`), so no civil date has `r` as its `S`
    (message 3), and no iṣṭakāla can be counted from it. That refusal is an app convention, not a classical rule
    ("Where sources disagree" item 6). Kind (a) of this form was not met in the scan below: every kind (a) there had
    the clock behind local mean time and was the IK-3 sunrise of D1.
  - Examples (external, JPL Horizons via E5's vectors; `hinduGeometric`): Vorkuta (Moscow time), `vedicDayDate`
    2020-07-07: the sunrise at 23:04 MSK that evening begins the Vedic day of 2020-07-08 (E4c-P18, from E5-VD-12).
    Norilsk (69.3558 N 88.1893 E, Krasnoyarsk time, δ = +67 min), `vedicDayDate` 2031-05-24: the sunrise at
    01:07 KRAT begins the Vedic day of 2031-05-24 but is 4.7 s before local mean midnight (E4c-P19, from E5-VD-15).
  - Scan (E4c, 2026-12-07): E5's 26 polar clocks (zone and longitude pairs, from 76 min behind to 175 min ahead of
    local mean time), latitudes 64° … 72° (south for the Antarctic zones) in steps of 0.5°, every date of 2025, all
    three definitions, `vedicDayDate` = the date at 0 ghaṭī 0 vighaṭī: 483 990 dates.
    - `S` exists on 389 027. 1 243 of these sunrises fall on the previous clock date, as §6.4.1 and §6.4.4 count
      them (396, 439 and 408 under `hinduGeometric`, `discCentreRefracted` and `upperLimbRefracted`). The 1 086 of
      them that have a next sunrise (348, 389, 349) resolve, and on every one the echo names that date (IK-8). The
      other 157 (48, 50, 59) have no `N` and are `TIME_ISHTAKALA_POLAR` (`missing: "nextSunrise"`), whose message
      prints no clock time. In all, 1 685 have no `N`.
    - Changed 2026-12-07 (E4c fix round 1): this item said "1 086 of these sunrises fall on the previous clock date".
      The scan had counted the previous-date sunrises only among the inputs that resolve, so the 157 without `N` were
      missing. A rerun of the same grid (TypeScript `civilDaySunrise` and `vedicDayAt(S).nextSunrise`) gives the
      split above, which adds up to §6.4.4's table.
    - Message 1 on 94 792 dates.
    - Message 2 on 126. On every one the clock is behind local mean time, and the suggested `vedicDayDate` at
      0 ghaṭī 0 vighaṭī resolves to exactly that sunrise.
    - Message 3 on 45, all kind (b), each sunrise before the local mean midnight that starts `V`.
    - On every date with no `S`, the clock day `m(D)` … `m(D1)` gives the same `civilDaySunrise` result as the
      zone's own start of day (Luxon `startOf('day')`).
- The `vedicDayAt` flag `ishta` also treats `t < S + 1 d` as defined when `N` is NONE. That fallback is for
  displaying the iṣṭa of a clock-time birth; an iṣṭakāla **input** is never accepted on it.
- Examples (TAD, upper-limb sunrise): Tromsø 2026-12-07 has no sunrise (polar night); 2026-11-27 has a sunrise
  (11:20) but no next sunrise until January; 2026-11-26 is an ordinary 24 h 24 min day (vectors E4c-P11 … P14).

**IK-7. Input validation.** These checks run in this order before any ephemeris call. Each failure throws
`TimeError`.
1. `input.ishtakala` is an object (`INVALID_INPUT`, "timeMode \"ishtakala\" needs input.ishtakala").
2. `vedicDayDate`: integer `year`, `month` and `day` forming a real Gregorian date (`INVALID_INPUT`), within
   `ephemerisRange().civilMin … civilMax` (§1.3.1 item 4: 1800-02-01 … 2399-11-30 with the bundled files;
   `DATE_OUT_OF_RANGE`, with the §1.3 message).
3. `ghati` is an integer from 0 to 999 (`INVALID_INPUT`). No valid count reaches the bound: `N` is the sunrise of the
   next canonical window (§6.4.2, `nextSunrise = R(n + 1)`), so a Vedic day with a next sunrise is shorter than 2 d and
   every count in it is below 120 ghaṭī. A count from 120 to 999 ghaṭī passes this step and is refused by IK-5, whose
   text names the day's length. The bound keeps `E` below 60 000 and `E·100` (IK-8) far below 2^53, so the count in
   the messages and every `details` value stay finite numbers; IK-8 prints the count in full, with no exponent.
   - Changed 2026-12-07 (E4c fix round 4): this said that the bound keeps `E` and `E·100` "exact integers", but `E`
     has the fraction of `vighati`, and that every message value is "printed in full": the as-entered `vighati` was
     still printed in exponent form below 1e-6 (IK-8).
   - Changed 2026-12-07 (E4c fix round 3): the step set no upper bound. From about 1.7e306 ghaṭī `E·100` overflowed,
     and the RANGE text read `Iṣṭakāla Infinity ghaṭī NaN vighaṭī …`; at 1e308 `E` itself was infinite, so
     `details.elapsedVighati` was not a finite number (it serialised as `null`), against the Errors paragraph. From
     1e21 the count printed in exponent form (`1e+21 ghaṭī`).
4. `vighati` is finite and `0 ≤ vighati < 60` (`INVALID_INPUT`: a full 60 carries into `ghati`). It is never rounded.
5. Place, by §4.1 PL-1 … PL-3 in this order: `input.place` is an object; latitude and longitude ranges (PL-2);
   `elevation` is a finite number (metres; the sunrise reads it under `core.sunrise.useElevation`) or `null`, an
   elevation that is not known and read as 0 m (PL-3); `place.tz` is a string naming a valid IANA zone (PL-2)
   (`INVALID_INPUT`).
   - Changed 2026-12-09 (Wave 2A engine pass; QA: Tromsø, Maracaibo and Monaco showed "0 m above sea level"): an unknown
     elevation was stored as 0, indistinguishable from a place at sea level. `null` was rejected here; it is now the
     unknown value, and the computed result is the same as for 0. The rule itself moved to §4.1 PL-3 the same day, so
     that it covers every time mode, not only the iṣṭakāla input.
6. `timeKnown === false` with `timeMode "ishtakala"` is `INVALID_INPUT` ("an iṣṭakāla is a known birth time").
7. The birthplace clock must read `vedicDayDate` before its noon and reach that noon on the date, and the date must
   name one Vedic day (`INVALID_INPUT`). With the clock `f` of IK-8 and `m(X)` and D1 as in IK-6, let `m12` be the
   first instant at which the clock reads `D 12:00:00` or later (the same rule as `m`, applied to that wall time). The
   input is valid only if `m(D) < m12 < m(D1)`: the clock reads D before noon, and it reads D's noon, or jumps over it,
   before D ends. Three cases fail that, checked in this order:
   - `m(D) ≥ m(D1)`: the clock skipped the date (message "did not occur");
   - `m12 ≥ m(D1)`: the clock left the date before its noon ("did not reach noon");
   - otherwise (`m(D) = m12`): the clock entered the date only at or after its noon ("did not begin before noon").

   A date that passes is then checked once more (added in E4c fix round 3). Let `O` be the offsets of
   `resolveOffsets(f, D 12:00:00)` (§4.2; largest first, that is the earlier reading first). If two of them give
   different date-line shifts `dateLineShift(o, λ)` (§6.2 Review log 10), the clock read D's noon on two clocks whose
   civil dates name different local-mean-time dates, so D names two Vedic days, one on each clock. This fourth case
   fails ("occurred twice"). Every date it found in the sweep below is a setback of the clocks by about a day, when a
   place changed from the Asian to the American side of the date line; a DST overlap that contains noon keeps one `k`
   and passes.

   A clock that keeps one offset all day passes every date, and so does an ordinary clock change (a DST gap or overlap
   at 02:00 or at midnight).
   - Why: IK-3 takes `c` from the clock at the date's noon. A date that the clock skips, leaves before its noon or
     enters only after it has no noon of its own, so `c` is a neighbouring date's offset (Apia 2011-12-30 gets
     −10:00, the offset of 12-29; Manila 1844-12-31 gets the offset of 1845-01-01, under either policy). Then `k`
     names an LMT date that a neighbour names too, and the two share one `S` (§6.4.1 G2 fails). Examples:
     - Pacific/Apia (added in E4c fix round 1): `vedicDayDate` 2011-12-30 and 2011-12-31 both resolved to the sunrise
       at 07:05:21 on 2011-12-31 (UTC+14:00). 10 ghaṭī on "2011-12-30" then echoed 11:05:21 on 2011-12-31, four hours
       after that date's own sunrise, with IK-8's "before that day's sunrise" sentence.
     - Vigan, Asia/Manila, default `lmtPolicy` (added in E4c fix round 2): `vedicDayDate` 1844-12-30 and 1844-12-31
       both resolved to the sunrise at 06:34:17 on 1844-12-30 (UTC−15:58:27), and 10 ghaṭī on either echoed 10:34:17
       on 1844-12-30. The clock read 1844-12-31 only in the 2 min 19 s after the jump, and IK-3 took that date's
       offset from after the jump.
   - Why the fourth case: a date whose noon the clock reads on two clocks with different `k` has two noons, and IK-3
     can take `c` from only one of them. Before E4c fix round 3 it took whichever reading `civilNoonOffset` returns
     (§4.4; the second at Alaska 1867-10-19, Samoa 1892-07-04 and Rarotonga 1899-12-25, the first at Kwajalein
     1969-09-30, where noon read as UTC falls before the change), without telling the user. The Vedic day of the other
     reading then had no `vedicDayDate`, and an iṣṭakāla counted from its sunrise resolved a whole day off. Example
     (Pacific/Pago_Pago, default `lmtPolicy`, 14.2781 S 170.7025 W): a birth at 10:00 on the first 1892-07-04 (on
     UTC+12:37:11), 528.04 vighaṭī after that day's sunrise and entered from 1892-07-04, resolved 24.0011 h later, at
     10:00:04 on the second 1892-07-04, with only the info notice TIME_ISHTAKALA_RESOLVED. The clock path makes the
     user choose between the two readings (12:00 is ambiguous, §4.3), so this step refuses the date and points to it.
   - The three input modes on such dates (COMPUTED, TypeScript engine, default settings unless named):
     - A date the clock skips (Apia 2011-12-30; Manila 1844-12-31 under `zoneLmt`): the clock path refuses every wall
       time of it as nonexistent (§4.3), unknown time refuses it (unknown-time UT-3, "The date … did not occur at this
       place: the clocks skipped it"), and so does this step.
     - A date the clock leaves before its noon (Manila at 120.9822° E): the clock path accepts the readings before the
       jump (00:00:00 … 00:00:03) and refuses 12:00 as nonexistent; unknown time refuses the date (unknown-time UT-4.1,
       "The date … did not reach noon at this place: the clocks went from … straight to …, so it has no working moment
       for an unknown birth time"), and so does this step.
       - Changed 2026-12-07 (E4c fix round 5): the parenthesis quoted "Noon did not occur at this place on …", a
         message unknown time replaced in its fix round 1 (by UT-3's "skipped" text) and again in its fix round 5 (by
         the text above, after the round-4 review found "skipped" false for a date the clock did read).
     - A date the clock enters only after its noon (Vigan, 120.38694° E): the clock path refuses 12:00 as nonexistent
       and accepts the readings after the jump (23:57:41 … 23:59:59); unknown time accepts the date, with a window of
       139 s (UT-3); this step refuses it. A birth in that window belongs to the Vedic day that began at the sunrise of
       1844-12-30, and its iṣṭakāla is entered from 1844-12-30 (IK-INV1 holds for it; `timeInput.test.ts`, "a clock
       birth on 1844-12-31").
     - A date that occurred twice, its noon read on two clocks a day apart (the fourth case; the sweep below lists
       them): the clock path finds 12:00 ambiguous and resolves it with `offsetChoice` (§4.3), unknown time accepts
       the date with a window of about 48 h (unknown-time §3, "A repeated date"), and this step refuses it. Neither of
       its two Vedic days can be entered as an iṣṭakāla (IK-INV1, "Where sources disagree" item 7). A birth in either
       is entered as a clock time on the reading's offset, which the message names.
   - Changed 2026-12-07 (E4c fix round 3): this step accepted a date that occurred twice. IK-3 silently counted from
     one of its two sunrises, and that item said so and left the choice open. The fourth case and its message are
     new.
   - External examples (TZ-MAIN `zdump -v`, tzdata 2026f; vectors E4c-P20 … P29):
     - Pacific/Apia 2011-12-30: `Thu Dec 29 23:59:59 2011 -10` is followed by `Sat Dec 31 00:00:00 2011 +14`.
     - Pacific/Kiritimati 1994-12-31: `Fri Dec 30 23:59:59 1994 -10`, then `Sun Jan 1 00:00:00 1995 +14`.
     - Pacific/Kwajalein 1993-08-21: `Fri Aug 20 23:59:59 1993 -12`, then `Sun Aug 22 00:00:00 1993 +12`.
     - Asia/Manila 1844-12-31: `Mon Dec 30 23:59:59 1844 LMT` (−15:56:08), then `Wed Jan 1 00:00:00 1845 LMT`
       (+8:03:52), the jump at `Tue Dec 31 15:56:08 1844 UT`. Under `lmtPolicy: "zoneLmt"` the date did not occur.
       Under the default `birthplaceLongitude` the two LMT lines become the birthplace's mean time (§4.4: 4λ − 1440
       and 4λ minutes) while the jump instant stays tzdb's, so at the jump the clock goes from (15:56:08 + 4λ) on
       1844-12-30 to the same reading one day later. East of the zone's LMT meridian (+8:03:52, λ = 120.966667°) that
       reading is past midnight: at Manila (λ = 120.9822°, 4λ = 8:03:55.728) the clock reads 1844-12-31 from 00:00:00
       to 00:00:03.728 and jumps to 1845-01-01 00:00:03.728, so the date did not reach noon (P24). West of it the
       reading is before midnight: at Vigan (GeoNames 1679980, 17.57472 N 120.38694 E, 4λ = 8:01:32.8656) the clock
       jumps from 1844-12-30 23:57:40.8646 to 1844-12-31 23:57:40.8656, so the date did not begin before noon (P25).
       Under `birthplaceLongitude` every Philippine birthplace west of 120.966667° E (Vigan, Puerto Princesa) is refused
       as "did not begin before noon", and every one east of it (Manila, Davao) as "did not reach noon".
     - Dates that occurred twice (fourth case; added in E4c fix round 3):
       - Pacific/Apia 1892-07-04: `Mon Jul 4 23:59:59 1892 LMT` (gmtoff 45184 s = +12:33:04) is followed by
         `Mon Jul 4 00:00:00 1892 LMT` (−41216 s = −11:26:56), the jump at `Mon Jul 4 11:26:56 1892 UT`. Under
         `zoneLmt` the clocks went back from 1892-07-04 23:59:59 to 1892-07-04 00:00:00 (P26). Under the default
         `birthplaceLongitude` at Apia (λ = −171.766667°, 4λ = −11:27:04) the two LMT lines read +12:32:56 and
         −11:27:04, so at the same instant the clocks went back from 1892-07-04 23:59:51.999 to 1892-07-03 23:59:52
         (P29). Pacific/Pago_Pago and Pacific/Midway list the same change at 11:22:48 UT (+12:37:12 to −11:22:48).
       - Pacific/Kwajalein 1969-09-30: `Tue Sep 30 23:59:59 1969 +11`, then `Tue Sep 30 01:00:00 1969 -12`, the jump at
         `Tue Sep 30 13:00:00 1969 UT` (P27). The clocks read 1969-09-30 from 01:00:00 to 23:59:59 twice, and the noon
         of each reading names a different Vedic day (k = 0 on +11:00 and −1 on −12:00 at λ = 167.42°).
       - America/Sitka 1867-10-19 (the Alaska transfer): `Sat Oct 19 15:29:59 1867 LMT` (53927 s = +14:58:47), then
         `Fri Oct 18 15:30:00 1867 LMT` (−32473 s = −9:01:13), the jump at `Sat Oct 19 00:31:13 1867 UT`. Under `zoneLmt`
         the clocks went back from 1867-10-19 15:29:59 to 1867-10-18 15:30:00 (P28): 1867-10-18 from 15:30 and
         1867-10-19 until 15:30 were read twice, and only 1867-10-19's noon was among them.
       - Pacific/Rarotonga 1899-12-25: `Mon Dec 25 23:59:59 1899 LMT` (48056 s = +13:20:56), then
         `Mon Dec 25 00:00:00 1899 LMT` (−38344 s = −10:39:04), the jump at `Mon Dec 25 10:39:04 1899 UT`.
         America/Juneau and America/Nome list the Alaska change at the same instant as Sitka, each with its own LMT
         (+15:02:19 then −8:57:41, and +12:58:22 then −11:01:38).
   - Sweep (E4c fix round 3, 2026-12-07; COMPUTED, TypeScript engine with the runtime ICU tz data 2026a). Every zone of
     zone.tab (tzdata 2026f) and every clock change of 90 min or more in 1800–2399 that the system `zdump` lists (919
     changes); the dates from two days before to two days after each change; the zone.tab coordinates and longitudes
     ±1° and ±3° from them (for a zone.tab latitude beyond 60°, also at 55° of the same sign); both `lmtPolicy`
     values; `hinduGeometric`; 0 ghaṭī 0 vighaṭī. 87 930 inputs resolve and 720 are refused: 480
     `TIME_ISHTAKALA_POLAR`, 79 "did not occur", 12 "did not reach noon", 9 "did not begin before noon" (these two
     only at the 1844 change of Asia/Manila, Pacific/Guam, Saipan, Palau and Kosrae) and 140 "occurred twice". The
     last are the 12 repeated dates, at every longitude and under both policies, and nothing else: seven Alaskan zones
     (Adak, Anchorage, Juneau, Metlakatla, Nome, Sitka, Yakutat) on 1867-10-19, Pacific/Apia, Pago_Pago and Midway on
     1892-07-04, Pacific/Rarotonga on 1899-12-25 and Pacific/Kwajalein on 1969-09-30. Among the accepted dates of one
     place, in date order:
     - no two share a sunrise (G2);
     - the Vedic day of each runs to the sunrise of the next (`N` = the next `S`), except across a repeated date, where
       the two Vedic days it names have no date (from `N` of the day before to `S` of the day after: 48.00–48.11 h);
     - `S` lies on its own clock date except under the Antarctic "-00" clocks (IK-3 polar note).
     - Changed 2026-12-07 (E4c fix round 3): the round-2 sweep accepted the repeated dates (88 070 resolved, 580
       refused). Each then took one of its two Vedic days, and the other had no date (a gap of 24.00–24.05 h).
   - The oracle holds no zone data. Its `resolve` takes this step's clock as an optional function of the UTC instant
     (default: the constant civil offset, on which every date is read from its midnight through its noon), and its
     tests build that function from the zdump listings above (for P24, P25 and P29, with the birthplace mean time by
     hand arithmetic). For the fourth case it also takes the birthplace longitude, for `k`. The IK-9 section has a
     constant offset per case, so the cross-check never meets this step.
8. After IK-5, the echo's civil date (IK-8) must also lie within that range (`DATE_OUT_OF_RANGE`). Without this, a
   pre-dawn birth entered on 2399-11-30 would land on 2399-12-01 and erode the §1.3 search margins.
- Messages (E4c, 2026-12-07; every text is exact, and `<x>` is the offending value as JavaScript `String(x)` prints it):
  - Step 1: `timeMode "ishtakala" needs input.ishtakala`.
  - Step 2, checked in this order:
    - `ishtakala.vedicDayDate must be a date {year, month, day}` when it is not an object.
    - `ishtakala.vedicDayDate.<field> must be an integer (got <x>)`, for `year`, `month` and then `day`.
    - `ishtakala.vedicDayDate.month 13 out of range 1..12`.
    - `ishtakala.vedicDayDate.day 29 out of range 1..28`, where the upper bound is the length of that month.
    - The §1.3 text (`Date 1800-01-31 is outside the supported range 1800-02-01 .. 2399-11-30`).
  - Step 3: `ishtakala.ghati must be a whole number of ghaṭīs from 0 to 999 (got <x>)` (`… (got 1e+21)`).
  - Step 4: `ishtakala.vighati must be at least 0 and below 60 (got <x>); 60 vighaṭī make 1 ghaṭī`.
  - Step 5, checked in this order:
    - `input.place must be an object`.
    - The `resolveTime` texts `latitude <x> out of range` and `longitude <x> out of range`.
    - `elevation <x> must be a finite number (metres) or null` (a string, `NaN`, an infinity, `undefined`).
    - `input.place.tz must be an IANA zone id string` when `tz` is not a string.
    - The `resolveTime` text `Unknown IANA time zone "<tz>"` for a string that names no zone (including `""`).
  - Step 6: `an iṣṭakāla is a known birth time (timeKnown: false cannot be used with timeMode "ishtakala")`.
  - Step 7, where `<A>` is the clock reading at `J − 1 ms` and `<B>` the reading at `J`, each printed
    `YYYY-MM-DD HH:MM:SS` by the echo rule of IK-8 with `f` at that instant. The jump `J` is `m(D1)` in the first two
    cases and `m(D)` in the third. In the fourth it is the first instant after `m12` at which `f` differs from `f(m12)`,
    found to 1 ms (between `m12` and the last reading of `D 12:00:00` the offset changes; hourly steps from `m12`, then
    bisection):
    - `ishtakala.vedicDayDate <D> did not occur at this place: the clocks went from <A> straight to <B>`
      (Apia: `… 2011-12-30 did not occur at this place: the clocks went from 2011-12-29 23:59:59 straight to
      2011-12-31 00:00:00`);
    - `ishtakala.vedicDayDate <D> did not reach noon at this place: the clocks went from <A> straight to <B>`
      (Manila at 120.9822° E, default policy: `… 1844-12-31 did not reach noon at this place: the clocks went from
      1844-12-31 00:00:03 straight to 1845-01-01 00:00:03`);
    - `ishtakala.vedicDayDate <D> did not begin before noon at this place: the clocks went from <A> straight to <B>`
      (Vigan, default policy: `… 1844-12-31 did not begin before noon at this place: the clocks went from
      1844-12-30 23:57:40 straight to 1844-12-31 23:57:40`);
    - `ishtakala.vedicDayDate <D> occurred twice at this place: the clocks went back from <A> to <B>, so <D> names two
      Vedic days, one on each clock (<O>). Enter the clock time instead`, where `<O>` is the offsets `O` in their order,
      each as `UTC<±h:mm[:ss]>` (the IK-8 offset format), joined by ` and ` (Kwajalein: `… 1969-09-30 occurred twice
      at this place: the clocks went back from 1969-09-30 23:59:59 to 1969-09-30 01:00:00, so 1969-09-30 names two
      Vedic days, one on each clock (UTC+11:00 and UTC−12:00). Enter the clock time instead`).
  - Step 8: `The birth falls on <YYYY-MM-DD> at this place, outside the supported range 1800-02-01 .. 2399-11-30`.
  - The range in the step 2 and step 8 texts is `ephemerisRange()`'s, printed `YYYY-MM-DD .. YYYY-MM-DD`. The static
    `CIVIL_DATE_MIN` and `CIVIL_DATE_MAX` (`src/shared/constants/time.ts`) are the renderer's copies of it for the
    bundled files, and the engine does not read them (§1.3.1 item 5).
  - Changed 2026-12-07 (E4c reconciliation): the first text pinned only the month, latitude and zone examples. The two
    implementations then differed for a non-existent day, a non-finite elevation and a non-string `tz`. The texts
    above settle those three cases.
  - Changed 2026-12-07 (E4c fix round 1): step 7 is new, and the former step 7 is step 8. Before it, a date the clock
    skipped was accepted and shared its sunrise with a neighbouring date (the Apia example under step 7).
  - Changed 2026-12-07 (E4c fix round 2): step 7 required only `m12 < m(D1)`, so a date that the clock enters only
    after its noon was accepted and shared its sunrise with the previous date (the Vigan example under step 7). The
    rule is now `m(D) < m12 < m(D1)`, with the third message. Step 7 also said that the three input modes agree on
    every refused date; they do not on a date entered after its noon, which unknown time accepts.
  - Changed 2026-12-07 (E4c fix round 3): the step 3 text was `… a whole number of ghaṭīs ≥ 0 (got <x>)`, with no
    upper bound; step 7 has the fourth message.
- Not read for this mode: `input.dateTime` (replaced by the echo, IK-8), `fixedOffsetMinutes` and `offsetChoice`.
- `pinnedResolution` is not consulted. It pins a clock offset, and an iṣṭakāla instant depends on no clock offset.
- The instant does not depend on `core.time.jdConversion`, `lmtPolicy` or `indiaHistoricalWarning`. `lmtPolicy`
  enters only through `c` in IK-3, which sets `k` and the echo.

**IK-8. Resolution record (`TimeResolution`).**
- UTC of the instant (`utcMs`, ms since 1970-01-01T00:00Z, fractional) is the inverse of the clock path (§4.1 steps 2–3,
  `utcMsToJd`):
  - `"julday"`: `utcMs = (t − 2440587.5)·86 400 000`.
  - `jdConversion = "utcToJd"`: start from that closed form and apply exactly three steps
    `utcMs ← utcMs + (t − utcMsToJd(utcMs).jdUt)·86 400 000`. The clock path differs from the closed form only by the
    slowly varying UT1 − UTC (about 1 s at most, none before 1972; §4.1), so each step shrinks the error by a factor
    below 1e-6. The
    round trip `utcMs → t → utcMs` measured ≤ 21 µs at 20 000 instants 1800–2399 under both conversions (COMPUTED,
    sweph 2.10.04; the JD's own resolution is ~40 µs), and `timeInput.test.ts` checks < 0.1 ms on both sides of the
    1972 and 2016 leap seconds. Inside an inserted leap second (23:59:60 UTC) the millisecond time line has no
    preimage, and the result is within 1 s.
  - Changed 2026-12-07 (E4c implementation): the first draft used `swe_jdut1_to_utc`, which the engine's sweph
    wrapper (`ephemeris.ts`) does not expose. Inverting the engine's own clock path gives the same UTC to well under
    1 ms and is exact for that path by construction. Only `utcIso`, the echo and the message clock times use it, and
    the cross-check section (IK-9) uses none of them.
- `offsetMinutes = f(utcMs)`, with `f = effectiveOffsetFn(zone, λ, lmtPolicy, φ)` (§4.4 LM-5, Review log 9).
  `lmtEra = isLmtEra(zone, utcMs, (φ, λ))`. The birthplace `(φ, λ)` places the LM-10 territories, exactly as
  `resolveTime` does. Example: Dublin under Europe/London before 1880-08-02 kept its own mean time (LM-3 step 6), so
  the echo is on Dublin mean time (UTC−0:25:02), not GMT, and `offsetSource` is `"birthplaceLmt"`; from 1880-08-02 to
  1916-10-01 it is on DMT or Irish summer time, `"territoryLegal"` (owner ruling 3, LM-10 "Applied legal time").
  `offsetSource` is `"territoryLegal"` on a territory's legal clock (`lmtEra` false), else `"birthplaceLmt"` (LMT era,
  `birthplaceLongitude`), `"iana-zoneLmt"` (LMT era, `zoneLmt`) or `"iana"`, LM-7's single-solution labels at the
  instant (`clockSourceAt` in `src/engine/time/lmt.ts`, which `resolveTime` and unknown time also use). It labels the
  clock used for the echo, not how the instant was found. The `ishtakala` field says that.
- Wall-time echo (`ishtakala.wall: LocalDateTime`): `w = floor(utcMs + offsetMinutes·60 000 + 0.5)` (integer ms).
  The echo is the UTC calendar fields of `floor(w / 1000)·1000`, so its seconds are truncated.
  - Rounding to the millisecond first removes the µs noise of the inversion (a birth entered as 04:00:00 echoes
    04:00:00, not 03:59:59).
  - Truncating the seconds keeps the echo on the instant's civil date (23:59:59.7 echoes 23:59:59, not the next day).
  - The chart must use the echo wherever the civil birth date or time is needed: `ChartResult.input.dateTime` is the
    echo, and panchanga §8's civil weekday note reads the echo's date. The `input.dateTime` a caller sends is a
    placeholder (IK-7: not read; the intake sends `vedicDayDate` at 12:00:00).
  - Changed 2026-12-07 (E15 `chart.ts`, recorded in E4c fix round 3): `computeChart` passed the caller's `input` to
    `computeChartAt` unchanged, so `ChartResult.input.dateTime` and the civil weekday came from the placeholder. It now
    computes with `{...input, dateTime: time.ishtakala.wall}` (`resolveChartTime`, then `computeChart`). Test vector
    (`timeInput.test.ts`, now an ordinary test): Mumbai, `vedicDayDate` 2025-06-21, 55 ghaṭī 0 vighaṭī, placeholder
    2025-06-21 12:00:00. The echo is 04:05:45 on Sunday 2025-06-22, before that day's sunrise, so the vāra is Saturday
    and differs from the civil weekday; the chart reports the echo as `input.dateTime` and `differsFromCivil: true`.
  - The vāra carries the date-line shift `k` of the clock in force at the sunrise `S` that began the Vedic day, not at
    the birth: the vāra is that sunrise's weekday (§6.4.3), and panchanga §15.14 reads `k` "at the sunrise, not at t".
    For an iṣṭakāla this is the `k` IK-3 used (`dateLineShift(c, λ)`, `c = civilNoonOffset(vedicDayDate)`).
    Example (vectors E4c-C1, E4c-C2): Pacific/Apia (13.8333 S 171.7667 W), 2011-12-31 03:00:00 on the +14:00 clock
    (2011-12-30T13:00Z, before that date's sunrise), and the same birth as the iṣṭakāla `vedicDayDate` 2011-12-29,
    50 ghaṭī 0 vighaṭī (20 h after the 07:04:47 sunrise on the −10:00 clock; echo 2011-12-31 03:04:47). The Vedic day
    began at the sunrise of Thursday 2011-12-29 (k = 0), so the vāra is Thursday (index 4, Guru), not Friday (index 5),
    a weekday Samoa skipped (zdump: `Thu Dec 29 23:59:59 2011 -10`, then `Sat Dec 31 00:00:00 2011 +14`). The civil
    weekday is Saturday (6) either way.
  - Changed 2026-12-07 (E15 `chart.ts`, recorded in E4c fix round 5): this was a Pending item (owners E15 and E5/E6a;
    Requests in the E4c fix-round-3 and fix-round-4 reports). `computeChartAt` took `k` from the birth instant's offset
    (`dateLineShift(time.offsetMinutes, λ)`) and reported Friday for C1 and C2. It now names the vāra on `dayGeo`,
    whose `k` is `vedicDayShift` (unknown-time UT-10.7): IK-3's `k` for an iṣṭakāla, `dateLineShift(f(S), λ)` for a
    clock time in a zone (`f` the birthplace clock of §4.4 LM-5), and the birth's `k` for a fixed offset or LMT. The
    birth's civil date keeps `k` at t (Review log 10). C1 and C2 ran as expected failures (`it.fails`, a `pending` field
    in E4c.json) until then; the field is gone and they are ordinary tests in `timeInput.test.ts` and
    `oracle/tests/test_timeinput.py`. The civil-date sunrise part of the old item is not the chart's: `computeChartAt`
    reads no civil-date sunrise, and the day Pañcāṅga and panchanga periods take `k` from `civilNoonOffset(D)` (Review
    log 10), which stays with E5/E6a.
  - In a DST overlap the echo is a wall time that occurred twice. `offsetMinutes` says which one, and re-entering it
    as a clock time needs `offsetChoice = offsetMinutes`.
- `utcIso` is the ISO-8601 string of `floor(utcMs + 0.5)` ms. Other fields:
  - `status: "ok"`, `jdUt = t`, `jdTt` as in IK-4, `deltaTSeconds = (jdTt − jdUt)·86400`;
  - `candidates = [{offsetMinutes, utcIso, jdUt, jdTt}]`, `gap = null`, `zone = place.tz`;
  - `tzdataVersion` and `zoneRules` as `resolveTime` reports them;
  - `jdConversion` is the setting (it affects only `utcIso` and the echo);
  - `historicalAlternatives = []`.
- `ishtakala = {input, ghatiUnit, sunriseDefinition, sunriseJdUt: S, nextSunriseJdUt: N, wall}`. The input as given
  is the source of truth. The rest records what it was resolved against.
- `warnings` holds `TIME_ISHTAKALA_RESOLVED` (severity `info`, source `"astro-core §4.1.1"`), then, when they apply,
  `TIME_LEGACY_ZONE_ID`, `TIME_HISTORICAL_ZONE` and `TIME_TERRITORY_LEGAL_TIME` (below), in that order (ZR-5's), and
  nothing else.
  - Message:
    `Birth time from iṣṭakāla <G> ghaṭī <V> vighaṭī after the sunrise of <vedicDayDate> at <HH:MM:SS> (UTC<±h:mm[:ss]>);
    <unit phrase>; sunrise: <definition label>.`
  - When the echo's civil date is later than `vedicDayDate`, it continues:
    ` Counted from the previous civil date's sunrise: the birth on <birth date> is before that day's sunrise.`
    It is judged against `vedicDayDate`, not against the civil date of `S`. In the IK-3 polar note `S` lies on the
    previous civil date, which the clock time's ` on <YYYY-MM-DD>` already says, and the birth's own date can have no
    sunrise at all.
  - Unit phrase: `mean ghaṭī of 24 min` or `ghaṭī = 1/60 of sunrise to next sunrise`.
  - Definition label: the `core.sunrise.definition` labels of the settings UI, i.e. `Hindu (disc centre, no
    refraction)`, `Disc centre, refracted` or `Upper limb, refracted`.
  - The other views show the sunrise on the same clock when it is a clock of the birthplace's own: such a chart
    carries `birthplaceClock` (§4.4 LM-10 "Display of other dates", "Which charts", third case; SCOPE ruling 13,
    2026-12-08: the model is the birthplace's own somewhere from the birth minus the daśā look-back bound to the end of
    the forward range, a span that holds S). Buffalo (GN 5110629) 1883-11-18, 20 ghaṭī: the sunrise 12:16:24.201Z is in
    America/New_York's LMT era (until 17:00:00Z, zdump -v), the birth 20:16:24.201Z on EST; the message says `at
    07:00:53 (UTC−05:15:31)` and the views show 07:00:53 (before: 07:16:24, the birth's −5:00). An iṣṭakāla whose offset
    comes from the zone (`iana`, `iana-choice`, `iana-zoneLmt`) is a zone chart (ruling 13): without the descriptor the
    views read S on the IANA zone, the clock this message names there (Omaha 1883-11-18, 20 ghaṭī, under `zoneLmt`: `at
    07:29:45 (UTC−05:50:36)` and 07:29:45 in the views, not 07:20:21 at the birth's CST; §4.4 LM-10 examples).
  - `<G> <V>` format `E` as follows. Round `E` and the day length `L` (IK-4; 3600 under `dayFraction`) to 0.01
    vighaṭī: `Er = floor(E·100 + 0.5)/100`, `Lr = floor(L·100 + 0.5)/100`.
    - When `Er < Lr`: `G = floor(Er/60)` and `V = Er − 60·G`, with `V` printed with at most two decimals and no
      trailing zeros (`11.25`, `0`).
    - Otherwise the count is printed as entered, so that rounding never prints it as the length of its day or more:
      `G = ghati` and `V = vighati`, each in plain decimal notation (`59 ghaṭī 59.995 vighaṭī`, `60 ghaṭī 5 vighaṭī`,
      and `999 ghaṭī 0.0000001 vighaṭī` for `vighati = 1e-7`).
      - Plain decimal notation: the shortest digit string that reads back as the same double (the nearest to `x` when
        several are shortest; JavaScript `String(x)` and Python `repr(x)` both find it), written with no exponent, no
        trailing zeros after the point, no point for a whole number, `0.` before a value below 1, and `0` for −0.
        So `1e-7` prints `0.0000001` and `1.5e-7` prints `0.00000015`. A subnormal `vighati` prints every zero:
        `5e-324` is `0.`, 323 zeros and `5`. A value typed with at most 15 significant digits prints as typed, less
        redundant zeros.
      - Every count with `E ≥ L` takes this branch (rounding is monotone, so `E ≥ L` gives `Er ≥ Lr`), and so does a
        count with `E < L` and `Er = Lr`. A refused count is therefore repeated as typed: `61 ghaṭī 59.996 vighaṭī`,
        which the first rule would print `62 ghaṭī 0 vighaṭī`.
      - Vectors E4c-P32 (refused, `mean24min`, 999 ghaṭī 1e-7 vighaṭī) and E4c-P33 (refused, `dayFraction`,
        60 ghaṭī 1e-7 vighaṭī, `Er = Lr`). Accepted: New Delhi (28.6356 N, 77.2244 E, 216 m), `vedicDayDate`
        2030-06-10, upper limb, refracted, `mean24min`, 60 ghaṭī 1e-7 vighaṭī. That day is 86 400.05 s long
        (`L` = 3600.0020 vighaṭī), so `E` = 3600.0000001 is below `L` and both round to 3600.00: the message reads
        `Birth time from iṣṭakāla 60 ghaṭī 0.0000001 vighaṭī after the sunrise of 2030-06-10 at …`.
    - The day length `<GL> <VL>` (Errors, `TIME_ISHTAKALA_RANGE`) is `L` printed by the first rule (`Er` read as `Lr`).
    - Changed 2026-12-07 (E4c fix round 4): `G` and `V` were JavaScript `String(x)`, which writes a number below 1e-6
      with an exponent. Under `mean24min` the refused 999 ghaṭī 1e-7 vighaṭī then read `Iṣṭakāla 999 ghaṭī 1e-7
      vighaṭī does not fall …`. An accepted count printed so too when `E` and `L` round to the same 0.01 vighaṭī
      (the New Delhi example above read `… iṣṭakāla 60 ghaṭī 1e-7 vighaṭī after …`).
    - Changed 2026-12-07 (E4c fix round 3): the count was always rounded. Under `dayFraction` the accepted
      59 ghaṭī 59.995 vighaṭī then read `60 ghaṭī 0 vighaṭī`, a count IK-5 says is always out of range, and the
      refused 59 ghaṭī 59.9999999999 vighaṭī read `60 ghaṭī 0 vighaṭī` in a day `60 ghaṭī 0 vighaṭī` long (Mumbai,
      `vedicDayDate` 2025-06-21).
  - When the civil date of `S` (the echo rule at `S`) is not `vedicDayDate` (IK-3 polar note), the clock
    time is followed by ` on <YYYY-MM-DD>`, that civil date: `… after the sunrise of 2026-06-25 at 23:52:33 on
    2026-06-24 (UTC+01:00); …`.
  - The sunrise clock time uses the echo rule above at `S`, and the offset is `f` at `S`. Offsets are formatted as
    in `resolveTime` messages (§4.4 LM-8 `F`): sign `+` or U+2212 `−`, two-digit hours and minutes, and `:ss` only
    when the rounded second is non-zero (`UTC+05:30`, `UTC−00:25:21`; unpadded hours until 2026-12-09).
  - `data`: `{vedicDayDate: "YYYY-MM-DD", ghati, vighati, ghatiUnit, sunriseDefinition, sunriseJdUt, nextSunriseJdUt,
    elapsedVighati: E, dayVighati: L, birthCivilDate: "YYYY-MM-DD", countedFromPreviousCivilDate: boolean}`, the last
    being the condition of the sentence above.
- `TIME_LEGACY_ZONE_ID` (fix round 5): §4.7 ZR-6's warning, with its message, `data` and severity, when `place.tz` is
  one of the `LEGACY_IDS`. The id's zone sets `c` (IK-3), so the date-line shift, the sunrise counted from and the echo
  all depend on it, and the instant is in doubt when the id meant another zone's time. Vector: `NST` at St. John's,
  the birth of E4b-ZR6-01 (1975-06-01T00:00:00Z, read on Pacific/Auckland at +12:00) entered as an iṣṭakāla. With
  `c` = +12:00, `k = 1`, so it is counted from the sunrise of `vedicDayDate` 1975-06-01, which is the sunrise of local
  mean date 05-31 and reads `… on 1975-05-31 (UTC+12:00)`; read as America/St_Johns (`k = 0`), the same count from
  the sunrise of 1975-06-01 is a day later.
- `TIME_HISTORICAL_ZONE` (added in E4c fix round 1; SCOPE port delta: pre-1970 births in backzone-affected zones must
  say so). The instant depends on no zone rule, but the echo and the sunrise clock time in the message do, and the app
  shows the echo as the birth's clock time. So the §4.7 ZR-2 condition applies to `timeMode = "ishtakala"` too:
  `time.historicalZoneWarning = true`, `place.tz` in table ZR-T1, and `S < E`, where `S` is the sunrise counted from
  (IK-3, as an instant) and `E` is ZR-2's bound (1970-01-01T00:00:00Z; 1996-03-31T01:00:00Z for WET and
  1980-09-28T01:00:00Z for EET). Since the instant `t` is never before `S`, this is `min(S, t) < E`: the notice is
  raised when either clock time in the message falls before the bound.
  - Changed 2026-12-08 (E4c fix round 6): the condition was `t < E`. A birth after the bound counted from a sunrise
    before it then got no notice, although the message's sunrise clock time was read on the runtime's history. Vector
    E4c-P35: `WET` at Lisbon (38.72509 N, 9.1498 W, as E4b-ZR2-27), `vedicDayDate` 1996-03-30, 50 ghaṭī (`mean24min`,
    Hindu sunrise). The sunrise is about 06:28:32Z on 03-30 (Meeus by hand), before `E` (1996-03-31T01:00:00Z), and
    the birth 20 h later, about 02:28:32Z on 03-31, after it. The runtime's WET is Lisbon, on CET +1:00 until then (TZ-MAIN `zdump -v
    Europe/Lisbon`: `Sun Mar 31 00:59:59 1996 UT = Sun Mar 31 01:59:59 1996 CET isdst=0 gmtoff=3600`, then `Sun Mar
    31 01:00:00 1996 UT = Sun Mar 31 02:00:00 1996 WEST isdst=1 gmtoff=3600`), so the sunrise reads about 07:28:32;
    TZ-BZ's WET read about 06:28:32 then (`Sun Mar 31 00:59:59 1996 UT = Sun Mar 31 00:59:59 1996 WET isdst=0
    gmtoff=0`, then `Sun Mar 31 01:00:00 1996 UT = Sun Mar 31 02:00:00 1996 WEST isdst=1 gmtoff=3600`). Now the
    notice is raised (`Before 1996-03-31`); before, it was not.
  - The data stay keyed on the instant `t`: `legalOffsetMinutes` and `standardOffsetMinutes` below, and the readings
    on those clocks, are read at `t`, the birth. In E4c-P35 `s(t)` is +1:00 (TZ-BZ WEST), equal to `o`, so the
    message gives no standard reading.
  - Severity `info` always (the instant is not in doubt), source `"astro-core §4.7"`, and ZR-2's `data`:
    `{zone, mainDataZone, tzdataVersion, source: "runtime-icu"}`, plus `legalOffsetMinutes: g` when a `BACKZONE_LEGAL`
    entry holds `t`, and `standardOffsetMinutes: s(t)` for a `BACKZONE_STANDARD` name (ZR-2's `s`, read at the
    instant: one offset, as an instant has one reading on any clock).
  - Message: `Before <E> the runtime's tz data (tzdata <version>, ICU) gives <Name> the history of <Main>. <Bz> The
    iṣṭakāla instant is counted from the sunrise and does not depend on it, but the clock times shown for the birth and
    the sunrise do; check the time standard on the birth record before comparing them with it.` (`<E>`, `<Name>`,
    `<Main>`, `<version>` as in ZR-2.) `<Bz>` is `IANA's backzone file keeps a separate, less reliable history for
    <Name>.`, or for a `BACKZONE_STANDARD` name ZR-2's second sentence up to `ahistorical`: `IANA's backzone file
    defines <Std> as the fixed standard time UTC<F(std)><Su>, extended to every date, which tzdb calls ahistorical.`
  - When a `BACKZONE_LEGAL` entry holds `t` and `|o − g| ≥ 0.5` min (`o` = `offsetMinutes`), the message continues:
    ` Its backzone history gives <name> (<abbr> <F(g)>), the legal time of <territory> from <start> to <end> (<act>):
    on that clock the birth was at <HH:MM:SS> on <YYYY-MM-DD>.` The fields and `F` are ZR-2's (§4.4 LM-8), the reading
    is the echo rule at `utcMs` with the offset `g`, and `data` adds `legalWall: "YYYY-MM-DDTHH:MM:SS"`.
  - For a `BACKZONE_STANDARD` name with `|o − s(t)| ≥ 0.5` min (fix round 5), it continues: ` On <Std> (UTC<F(s(t))> at
    that instant) the birth was at <HH:MM:SS> on <YYYY-MM-DD>.`, the echo rule at `utcMs` with the offset `s(t)`, and
    `data` adds `standardWall: "YYYY-MM-DDTHH:MM:SS"`.
  - Nothing is offered for entry: the instant would not change.
  - Examples (vectors E4b-ZR2-01, E4b-ZR2-11 and E4b-ZR2-27, sources TZ-MAIN and TZ-BZ):
    - Amsterdam 1937-01-15 (runtime: Brussels history, offset 0). TZ-BZ keeps Amsterdam Mean Time +0:19:32 until
      1937-07-01 (winter), so a birth the app echoes at 10:00:00 read about 10:19:32 on the Amsterdam clock. The
      notice says that the shown clock times may differ from the record. It names no offset, because the app does not
      hold Amsterdam's backzone offsets.
    - Stockholm 1890 (runtime: Berlin history, so the birthplace's mean time, +1:12:16.490 at 18.06871° E). SET
      (+1:00:14) holds, so the reading on SET is given, 12 min 2.49 s earlier than the echo (to the truncated second).
    - `WET` at Lisbon, the birth of 1975-01-01T11:00:00Z (E4b-ZR2-27), entered as an iṣṭakāla. The runtime's WET is
      Lisbon, on CET +1:00 from 1966-10-02 to 1976-09-26 (`zdump -v Europe/Lisbon`: `Sat Sep 25 23:59:59 1976 UT = Sun
      Sep 26 00:59:59 1976 CET isdst=0 gmtoff=3600`), so the echo is 12:00:00. TZ-BZ's WET is +0:00 until its first
      summer time (`Sun Apr  3 00:59:59 1977 UT = Sun Apr  3 00:59:59 1977 WET isdst=0 gmtoff=0`). The notice is
      raised (`Before 1996-03-31`), and continues ` On WET (UTC+00:00 at that instant) the birth was at 11:00:00 on
      1975-01-01.` (LM-8 `F`; test/core/timeInput.test.ts, oracle/tests/test_timeinput.py).
  - The rule is §4.7's, extended here (ZR-2 and ZR-5 name this path).
  - Changed 2026-12-07 (E4c fix round 5; E4b fix-round-3 request): the condition was `t < 1970-01-01T00:00:00Z` for
    every name, the second sentence was always the generic one, and the standard reading and `TIME_LEGACY_ZONE_ID` were
    not given. The WET birth above got no notice, and `NST` none either, although the clock path raises both.
- `TIME_TERRITORY_LEGAL_TIME` (owner ruling 3, 2026-12-08; LM-10 "Applied legal time"; IK-8 fix of 2026-12-08: the
  sunrise too), info, source `"astro-core §4.4"`, when the birth instant `t` or the sunrise `S` the count starts from is
  on a territory's legal clock (`inside`, `From ≤ u < Until`, with the birthplace's own `From`, LM-10). The instant does
  not depend on it; the echo and the sunrise clock time do, and the ruling asks for a note naming the law.
  - Offsets: `oS`, the clock's offset at `S` (the one `TIME_ISHTAKALA_RESOLVED` gives the sunrise), and
    `o = offsetMinutes` at `t`, written as in `TIME_ISHTAKALA_RESOLVED` (LM-8 `F`, no space after `UTC`:
    `UTC+01:00`, `UTC−00:25:21`). `<S>`, `<T>` and `<Z>` are LM-10's.
  - Message when both are on the legal clock: `<S>: the clock times shown are <T> (UTC<oS> at the sunrise and the
    birth).` when `oS` and `o` are written alike, else `<S>: the clock times shown are <T> (UTC<oS> at the sunrise,
    UTC<o> at the birth).` (the legal clock's own change between them: Irish summer time from 1916-05-21, German
    summer time 1916–1918).
  - Message when only one is: `<S>: the iṣṭakāla gives the sunrise on <CS> (UTC<oS>) and the birth on <CT> (UTC<o>).`
    The one on the legal clock is named `<T>`; the other is named by the clock LM-5 reads at its instant: `the
    birthplace's mean time` when its source is `birthplaceLmt` (before `From`), else `<Z>` (after `Until`, or before
    `From` under `zoneLmt`).
    - Changed 2026-12-08 (fix of the R9 review): it read `<S>: the sunrise is shown on <CS> (UTC<oS>), the birth on
      <CT> (UTC<o>).` Only `TIME_ISHTAKALA_RESOLVED` (the sunrise) and the echo (the birth) give the two times on the
      clocks named. The chart's other views show every instant on the chart's own zone, and there the sunrise is on
      another clock. A birth off the legal clock with its sunrise on it carries no `birthplaceClock` (LM-10 "Display of
      other dates": R9 and this group's task confine it to `territoryLegal`), so the views show the sunrise at the
      birth's offset: Strasbourg 1918-11-11, 12 ghaṭī, the sunrise 06:35:19Z reads 07:35:19 (German time) in the
      message and 06:35:19 elsewhere. A birth on the legal clock with its sunrise before `From` shows that sunrise on the
      chart's IANA zone, as R9 names it before `From` (E4c-P36: Colmar's 05:15:48.1Z reads 05:45:13 in the message, on
      the birthplace's mean time, and 05:25:09 elsewhere, on Paris Mean Time). The new wording says which clock the
      iṣṭakāla gives each time on, and claims nothing about other views.
    - Since SCOPE ruling 11 (2026-12-08) both charts carry `birthplaceClock` (a birth at a territory birthplace, on the
      chart's own clock model), so the other views show those sunrises on the clock the message names: Strasbourg
      1918-11-11's at 07:35:19 (German time), E4c-P36's at 05:45:13 (Colmar's mean time). The message is unchanged.
  - When `t` is on the legal clock and the zone's own reading `h = f₀(t)` (LM-5) differs from `o` by 0.5 min or more,
    the message continues ` On <N> (UTC<±h:mm[:ss]> at that instant) the birth was at <HH:MM:SS> on <YYYY-MM-DD>.` with
    the offset `h`, the clock time by the echo rule at `utcMs` with the offset `h`, and `<N>` = `the birthplace's mean
    time` when `f₀(t)` is the birthplace's mean time, else `<Z>`. When `t` is not on the legal clock there is no such
    reading: the birth's clock is the zone's own. Nothing is offered for entry: the instant would not change.
  - `data: {territory, position: "inside", offsetMinutes: o, legalApplied: true, zoneOffsetMinutes: h,
    sunriseOffsetMinutes: oS, legalAtSunrise, legalAtBirth}`, plus `zoneWall: "YYYY-MM-DDTHH:MM:SS"` when the message
    gives that reading. `territory` is `t`'s, else `S`'s (one birthplace, one territory).
  - The unknown-time sunrise record (unknown-time UT-4.2) builds the note for its working moment alone, with no
    sunrise: `<S>: the clock times shown are <T> (UTC<o> at the working moment).`, the reading sentence with `the
    working moment` for `the birth`, and `data` without the last three fields.
  - Changed 2026-12-08 (orchestrator, IK-8 S/t): the note was keyed on `t` alone and gave one offset, `(UTC<o> at the
    birth)`. A sunrise on the legal clock with the birth after `Until` got no note, though the sunrise time was on the
    legal clock (E4c-P37); a sunrise before `From` with the birth after it was said to be on the legal clock (E4c-P36);
    and a sunrise on DMT with the birth on Irish summer time gave the birth's offset only (E4c-P38).
  - Examples (`test/fixtures/external/E4c.json`, sunrise by hand from MEEUS, clocks from TZ-ZDUMP, GN, RG-1893,
    IE-1880; `test/core/timeInput.test.ts` and the oracle's `test_pipeline_tier`):
    - E4c-P36, Colmar (Europe/Paris), `vedicDayDate` 1893-03-31, 55 ghaṭī `mean24min`: S = 1893-03-31T05:15:48.1Z is
      before Colmar's `From` (23:30:34.599Z), t = 1893-04-01T03:15:48.1Z after it: `… summer time 1916–1918): the
      iṣṭakāla gives the sunrise on the birthplace's mean time (UTC+00:29:25) and the birth on German time (UTC+01:00).
      On the birthplace's mean time (UTC+00:29:25 at that instant) the birth was at 03:45:13 on 1893-04-01.`
    - E4c-P37, Belfast (Europe/London), 1916-09-30, 55 ghaṭī: S = 1916-09-30T06:28:58.1Z on Irish summer time, t =
      1916-10-01T04:28:58.1Z after `Until` (02:25:21Z) on GMT: `… summer time from 1916-05-21): the iṣṭakāla gives the
      sunrise on Dublin time (UTC+00:34:39) and the birth on Great Britain's time (UTC+00:00).`
    - E4c-P38, Belfast (Europe/London), 1916-05-20, 57 ghaṭī: S = 1916-05-20T04:17:32.3Z on DMT, t =
      1916-05-21T03:05:32.3Z on Irish summer time (from 02:25:21Z): `… the clock times shown are Dublin time
      (UTC−00:25:21 at the sunrise, UTC+00:34:39 at the birth). On Great Britain's time (UTC+01:00 at that instant) the
      birth was at 04:05:32 on 1916-05-21.`
    - Strasbourg 1900-06-01, 15 ghaṭī 0 vighaṭī (`test/regression/chart-zone-lmt.test.ts`): the echo is on German
      time, `UTC+01:00`, `offsetSource: "territoryLegal"`, and the note reads `… German time (UTC+01:00 at the sunrise
      and the birth). On the birthplace's mean time (UTC+00:30:59 at that instant) the birth was at …`.
- Not emitted, because the instant depends on no clock offset or zone rule: `TIME_INDIA_HISTORICAL`,
  `TIME_LMT_BIRTHPLACE`, `TIME_LMT_ZONE`, `TIME_FIXED_OFFSET`, `TIME_JULDAY_LEGACY`, `TIME_AMBIGUOUS`,
  `TIME_NONEXISTENT`. The zone only labels the echo and chooses `k`.

**Errors.** Both are `TimeError` codes, and the resolution throws; there is no partial `TimeResolution`. `details`
(`EngineErrorInfo.details`) carries `{vedicDayDate, ghati, vighati, ghatiUnit, sunriseDefinition}`, plus the
fields listed for each code. In the engine they are `TimeError.details`; the IPC error mapping must copy them into
`EngineErrorInfo.details`. Every value is a string, a finite number, a boolean or `null` (tested), so they fit that
type as they are.
- **Pending (owners E18, `src/engine-host/protocol.ts`, and C2/INT, `src/main/handlers/index.ts`).** As of 2026-12-07
  both boundaries drop `details`: `toWireError` keeps `name`, `message`, `code`, `issues` and `stack`, and `toErrorInfo`
  copies only `issues`. The renderer therefore receives neither the RANGE nor the POLAR details, nor message 2's
  `suggestedVedicDayDate`. Requests are in the E4c fix-round-1 report.
- `TIME_ISHTAKALA_RANGE`. Extra `details`: `{elapsedVighati: E, dayVighati: L, sunriseJdUt: S, nextSunriseJdUt: N}`.
  Message:
  `Iṣṭakāla <G> ghaṭī <V> vighaṭī does not fall in the Vedic day that began at sunrise on <vedicDayDate>: that day is
  <GL> ghaṭī <VL> vighaṭī long (sunrise <HH:MM:SS>, next sunrise <YYYY-MM-DD HH:MM:SS>)<R>. A birth at or after the
  next sunrise belongs to the next Vedic day.`
  - `<G> <V>` and `<GL> <VL>` as in IK-8 (the count as entered whenever its rounding would reach the day length).
    Under `dayFraction` `<GL> <VL>` reads `60 ghaṭī 0 vighaṭī`.
  - `<R>` names the reason when the count as entered is below the day length:
    - When `E < L` the count was refused by IK-5's second test (its instant `t` rounds to `N`), and `<R>` reads
      `, and the instant of this count rounds to the next sunrise`.
    - When `E ≥ L` but `vighati < L − 60·ghati`, the count as entered is below the day length and only the double sum
      `E = ghati·60 + vighati` reached `L` (it can only equal it: rounding is monotonic and `L` is a double). `60·ghati`
      is exact, and the test `vighati < L − 60·ghati` gives the exact answer, so it compares the typed count with `L`
      exactly: when `60·ghati ≤ 2L`, Sterbenz's lemma makes the subtraction exact (`E ≥ L` with `vighati < 60` gives
      `60·ghati > L − 60 − ulp(L) ≥ L/2`, because `L > 1800`: two sunrises are more than 12 h apart, the Sun passing
      an upper and a lower culmination between them, and `L = 3600` under `dayFraction`); otherwise `L − 60·ghati` is
      below `−L`, negative however it rounds, and `vighati ≥ 0`, so the test is false as it is exactly. Changed
      2026-12-08: this said Sterbenz held "whenever `E ≥ L`", which fails for large counts (999 ghaṭī: `60·ghati` =
      59 940 > 2L). `<R>` reads
      `, and this count rounds to the day's length in the arithmetic`. Example (vector E4c-P34): New Delhi 28.6356 N
      77.2244 E, 216 m, `vedicDayDate` 2030-06-10, `dayFraction` (so `L = 3600`), upper limb, refracted, 59 ghaṭī
      59.99999999999999 vighaṭī: in IEEE-754 doubles 3540 + 59.99999999999999 = 3600 exactly (the spacing of doubles
      at 3600 is 4.5e-13, and the exact 3600 − 3540 − 59.99999999999999 ≈ 7.1e-15 is below half of it), while
      3600 − 3540 = 60 > 59.99999999999999.
    - Otherwise `<R>` is empty: the count as entered is the day length or more.
    - Changed 2026-12-07 (E4c fix round 5): `<R>` was empty whenever `E ≥ L`, so the E4c-P34 count, below the day
      length as typed and printed as typed, was refused with no reason, the symptom fix round 3 added `<R>` for.
  - Example of the first reason (vector E4c-P31:
    Mumbai 19°04′22″ N 72°52′57″ E, 8 m, `vedicDayDate` 2026-12-07, `dayFraction`, upper limb, refracted; the clock
    times as both implementations print them on 2026-12-07, see below): `Iṣṭakāla 59 ghaṭī 59.9999999999 vighaṭī
    does not fall in the Vedic day that began at sunrise on 2026-12-07: that day is 60 ghaṭī 0 vighaṭī long (sunrise
    06:58:57, next sunrise 2026-12-08 06:59:34), and the instant of this count rounds to the next sunrise. A birth at
    or after the next sunrise belongs to the next Vedic day.`
    - The printed seconds are not robust. A clock time is a UTC reading, and under `jdConversion = "utcToJd"` it
      depends on the library's default ΔT as well as on the sunrise. The two sunrises agree within 1.1 ms in UT1,
      but the engine's ΔT here is 69.13 s (sweph 2.10.4) and the oracle's 68.80 s (pyswisseph, SE 2.10.03), so the
      engine reads both clock times 0.33 s later: sunrise 06:58:57.98 against 06:58:57.66, next sunrise 06:59:34.62
      against 06:59:34.29. The engine's sunrise is 17 ms before 06:58:58, so another ΔT can change a printed second.
      Vector P31 matches the seconds with `\d`.
    - Changed 2026-12-07 (E4c fix round 4): the example said its clock times, the oracle's, were 0.3 s or more from a
      whole second. That holds for neither implementation: the oracle's next sunrise is 0.29 s past a whole second,
      and the engine's sunrise 17 ms before one.
  - When the civil date of `S` is not `vedicDayDate`, `sunrise <HH:MM:SS>` reads `sunrise <YYYY-MM-DD HH:MM:SS>`.
  - Changed 2026-12-07 (E4c fix round 3): `<R>` is new; without it a count below the day length was refused with no
    reason given.
- `TIME_ISHTAKALA_POLAR`. Extra `details`: `{missing: "sunrise" | "nextSunrise"}`. With `missing: "sunrise"` also
  `{clockSunriseJdUt: r | null, clockSunriseKind: "startsNextDay" | "beforeLocalMeanMidnight" | null,
  suggestedVedicDayDate: "YYYY-MM-DD" | null}` (IK-6: `cd.clockSunrise` and, for message 2, `V`).
  - Missing sunrise (IK-6). `<r>` is `<HH:MM:SS> on <YYYY-MM-DD>`, the echo rule at `r` with `f` at `r`; `<V>` and
    `<D>` are dates.
    1. No clock sunrise: `No sunrise at this place on <vedicDayDate> (sunrise: <definition label>), so an iṣṭakāla
       cannot be counted from it. Enter the clock time instead.`
    2. Kind (a), `r` the sunrise of `V`: `The sunrise at this place at <r> (sunrise: <definition label>) begins the
       Vedic day of <V>: the clock here runs behind local mean time, by which that sunrise is on <V>. No Vedic day is
       named for <D>. To count an iṣṭakāla from that sunrise, enter <V>; otherwise enter the clock time instead.`
    3. Otherwise: `The sunrise at this place at <r> (sunrise: <definition label>) begins the Vedic day of <V>, but it
       falls before local mean midnight, and this app dates sunrises by local mean time, so <V> has no sunrise of
       record from which to count an iṣṭakāla. Enter the clock time instead.` The refusal is an app convention
       ("Where sources disagree" item 6).
  - Missing next sunrise: `No next sunrise after the sunrise of <vedicDayDate> at this place (sunrise: <definition
    label>), so that Vedic day has no length to check an iṣṭakāla against. Enter the clock time instead.`
- Changed 2026-12-09 (engine cohesion pass): the missing-next-sunrise text read "… so the length of that Vedic day is
  undefined and an iṣṭakāla cannot be checked against it." "Undefined" is a developer's word (the e2e check of
  developer strings flags it in any view); the sentence now says what the place lacks (E4c-P12, Tromsø 2026-11-27,
  `upperLimbRefracted`: test/core/timeInput.test.ts, oracle/tests/test_timeinput.py).
- Changed 2026-12-07 (E4c integration with E5 fix round 1 and E4b):
  - The missing-sunrise text said "No sunrise at this place on <vedicDayDate>" also when the Sun rises on that clock
    date (§6.4.1 kinds (a) and (b)), which E5's consumer duty forbids. Messages 2 and 3 and the three details are new.
  - The "previous civil date" sentence was judged against the civil date of `S`. In the IK-3 polar note that claimed
    "the birth on 2026-06-25 is before that day's sunrise" for a clock date with no sunrise at all.
  - `f` and `isLmtEra` did not receive the birthplace latitude, so an Irish birthplace before 1880-08-02 under
    Europe/London echoed GMT while `resolveTime` used Dublin mean time (LM-10), against IK-INV1.
  - The civil range is `ephemerisRange()`'s (§1.3.1 item 5), no longer the static constants.
- Changed 2026-12-07 (E4c fix round 1): message 3 read "… begins the Vedic day of <V> but falls before local mean
  midnight, and sunrises are dated by local mean time, so it is not the sunrise of <V> …". A sunrise that begins the
  Vedic day of `V` is `V`'s Vedic-day sunrise (§6.4.1 (b), G1), so the sentence contradicted itself. The new text says
  what is true: by this app's dating, `V` has no sunrise of record.

**Saved charts and setting changes.**
- The `{vedicDayDate, ghati, vighati}` input is the source of truth. The saved file also keeps the settings snapshot
  (sunrise definition and ghaṭī unit) and `resolved.jdUt`.
- Changing `core.sunrise.*`, `core.time.ishtakalaGhatiUnit` or the ephemeris moves the instant. That is correct
  behaviour, and it must be visible:
  - On open, a re-resolution whose `jdUt` differs from the saved `resolved.jdUt` by more than 1 ms is surfaced
    (plan E17), naming the old and the new sunrise. It is never replaced silently.
  - While a chart is open, `TIME_ISHTAKALA_RESOLVED` always names the sunrise and the unit in use.

**Invariants (tests).**
- IK-INV1 (round trip; ORC-T9 generalised). Take a clock-time chart with instant `t₀` and `S₀ = vedicDayAt(t₀).sunrise`,
  whose next sunrise exists. Let `D` be the echo date of `S₀`, and assume `sunriseOnCivilDate(D) = S₀`. That holds
  unless `S₀` lies on another clock date than the date its Vedic day is named for, or before local mean midnight
  (§6.4.1 "two frames", IK-3 polar note, IK-6), or the Vedic day is named for no date at all. The first happens near
  the polar circles and under the Antarctic "-00" clocks (IK-3 polar note), the second only near the polar circles,
  and the third on a date that occurred twice (IK-7 step 7, fourth case: Alaska 1867-10-19, Samoa 1892-07-04,
  Rarotonga 1899-12-25, Kwajalein 1969-09-30), which step 7 refuses, so that neither of its two Vedic days has a
  `vedicDayDate`. Then `{D, ghati, vighati}` from `E₀ = (t₀ − S₀)·3600`
  (`ghati = floor(E₀/60)`, `vighati = E₀ − 60·ghati`) resolves under `mean24min` to `t₀` within 1e-9 d. The echo
  equals the clock entry to the second, and `offsetMinutes` equals the clock resolution's offset.
  - Changed 2026-12-07 (E4c fix round 2): this said the exceptions happen "only near the polar circles". The "-00"
    clocks and the repeated dates were not considered. A clock birth on a date the clock enters only after its noon
    is not an exception: its `S₀` is the previous date's, and `D` is that date (Vigan 1844-12-31 23:58:30, IK-7 step 7).
  - Changed 2026-12-07 (E4c fix round 3): on a date that occurred twice one of the two Vedic days had a `vedicDayDate`
    (the one IK-3 happened to take) and the other none. Step 7 now refuses the date, so neither has one, and an
    iṣṭakāla in either day is never resolved to the other.
  - ORC-T9 instance: Mumbai (19.0760 N, 72.8777 E, Asia/Kolkata), 2025-06-22 04:00:00 IST, default settings. This gives
    `vedicDayDate` 2025-06-21 and ghati ≈ 55.
- IK-INV2. An accepted input has `vedicDayAt(t).sunrise = S` and `vedicDayAt(t).flags.ishta = true`.
- IK-INV3. `E = 0` ⇒ `jdUt = S` exactly. For a fixed `vedicDayDate`, `t` is non-decreasing in `E`.
- IK-INV4. Under `dayFraction`, when `S` and `N` exist, every input with `E < 3600` whose instant `t` (IK-4) rounds below
  `N` is accepted. Only a count within about 1e-6 vighaṭī (some 20 µs, half the resolution of a JD near 2.4e6) of 3600
  has `t` round to `N`; IK-5's second test refuses it, with the RANGE text's `<R>`. At Mumbai on 2026-12-07 (upper
  limb, refracted) 59 ghaṭī 59.995 vighaṭī is accepted 0.12 s before `N` and 59 ghaṭī 59.9999999999 vighaṭī is
  refused (vectors E4c-P30 and P31). A count such as 59 ghaṭī 59.999999 vighaṭī falls within one or two JD steps of
  `N`, so whether it is accepted depends on the last bits of `N`; no example rests on it.
  - Changed 2026-12-07 (E4c fix round 3): this said "every input with `E < 3600` is accepted", which IK-5's second test
    contradicts within a rounding step of 3600.

**IK-9. Cross-check section `time-ext`** (TypeScript `dumpExt/time.ts`, oracle `oracle/py/timeinput.py`
`time_ext`).
- Per case `{jd_ut, lat, lon, alt, tz_offset_hours, delta_t}`, with the case's ΔT fixed as for every section. The
  section reads only `core.sunrise.*`. It probes both units, so `core.time.ishtakalaGhatiUnit` has no effect; the
  oracle lists that key as supported.
- The oracle does no zone lookup, so the civil offset is the case's: `o = tz_offset_hours·60` minutes. Every
  `sunriseOnCivilDate`/`vedicDayAt` call uses `k = dateLineShift(o, lon)`.
```
x   = jd_ut + 0.5 + tz_offset_hours/24
JDN = floor(x);  f = x − JDN
D   = the proleptic Gregorian date whose 12:00 UT is JD = JDN            // "vedic_day_date"
S, N per IK-3 for D (with k above)
probes: for (g, v) in [(0, 0), (gc, vc), (29, 59.75), (59, 59.5), (60, 0), (60, 30)],
        for unit in ["mean24min", "dayFraction"]                         // this nesting order
        where Ec = f*3600, gc = floor(Ec/60), vc = Ec − 60*gc
        → {"unit", "ghati": g, "vighati": v, "jd_ut": t | null, "error": null | "TIME_ISHTAKALA_RANGE" | "TIME_ISHTAKALA_POLAR"}
roundtrip: St = vedicDayAt(jd_ut).sunrise; if NONE → all fields null, error "TIME_ISHTAKALA_POLAR"
        else Dt = the date of JDNt = floor(St + 0.5 + tz_offset_hours/24), Et = (jd_ut − St)*3600,
             gt = floor(Et/60), vt = Et − 60*gt, resolved under mean24min
        → {"vedic_day_date", "ghati", "vighati", "jd_ut" | null, "error" | null}
section = {"vedic_day_date": "YYYY-MM-DD", "sunrise": S | null, "next_sunrise": N | null, "probes": [...12],
           "roundtrip": {...}}
```
- Floats are compared at 1e-9; integers, strings and `null` exactly.
- Every line is evaluated as written, left to right, in IEEE doubles; both sides must get the same `gc`, `vc`, `gt`
  and `vt`. Example: a case at 04:00:00 local time has `x` a hair below the exact value, so `gc = 9` and
  `vc = 59.9999994…`, not `10` and `0`. Nothing rounds them.
- When `S` or `N` is NONE, every probe is `{jd_ut: null, error: "TIME_ISHTAKALA_POLAR"}`.
- The section never throws for a range or polar outcome. Only an unexpected exception makes it `null`.

**External vectors** (`test/fixtures/external/E4c.json`; none derived from this repository's code):
- Arithmetic tier, which tests IK-1, IK-2, IK-4 and IK-5 with the sunrise the source gives, exactly or to its rounding:
  - PVR-TB Exercise 8 (pre-dawn birth, 52 ghaṭī 11.25 vighaṭī → 03:11:48 on the next civil date);
  - PVR-TB Example 8/9 (31 ghaṭī 55 vighaṭī → 19:23);
  - PVR-TB p. 192 n. 52 (42.5 ghaṭī) and p. 199 (710 min, 29.6 ghaṭī);
  - DRIK-DP day lengths (New Delhi 24 h 00 min 42 s; Mumbai 24 h 00 min 36 s), giving `dayFraction` instants and the
    mean range edge.
- Pipeline tier, which tests IK-3, IK-5 and IK-6 with the engine's own sunrise (`upperLimbRefracted`):
  - Drik's sunrise to the second (DRIK-VT: New Delhi 07:00:46, Mumbai 06:59:03 on 2026-12-07), tolerance ±10 s.
    Swiss Ephemeris with P = 1013.25 hPa and T = 15 °C puts these sunrises 5.0–5.1 s earlier than Drik. That is a
    sunrise-model difference, not an iṣṭakāla one.
  - TAD whole minutes (Apia; Tromsø), tolerance ±120 s and ±300 s respectively. Tromsø's grazing sunrises differ by
    1.5–2 min between models.
  - JPL Horizons airless Sun-centre crossings (the `hinduGeometric` event), taken from E5's vectors E5-VD-12, -13 and
    -15 (key JPL-HZ): Vorkuta on Moscow time, a sunrise on the previous clock date (E4c-P16, P17) and a date whose clock
    sunrise begins the next date's Vedic day (P18); Norilsk on Krasnoyarsk time, a sunrise before local mean midnight
    (P19). Tolerance ±60 s at Vorkuta (topocentric Horizons against the geocentric engine) and ±10 s at Norilsk
    (E5 removed the parallax).

**Where sources disagree, and the choice made.**
1. **Mean ghaṭī or 1/60 of the day.**
   - PVR-TB, PYJH-SRC and NORTH-STAR (★) use the mean 24-minute ghaṭī.
   - DRIK-VT says the 2.5-ghaṭī-per-hour shortcut is not correct and uses 1/60 of sunrise to next sunrise.
   - Choice: the default stays `mean24min`, because it is the JHora author's textbook convention and the contract
     default since settings epoch 1. `dayFraction` is offered and is cited to Drik in the settings help.
   - The two differ by at most `|(N − S) − 24 h|`, reached at the end of the day. COMPUTED (pyswisseph 2.10.03,
     `hinduGeometric`, year 2026): 30 s at the equator, 70 s at 28.6° (Delhi), 84 s at 35°, 3 min at 60°, and
     many minutes near the polar circles (IK-1).
2. **Drik's 30-ghaṭī clock** (day and night each 30 ghaṭī; DRIK-VT says it is for muhūrta). It is not offered,
   because it is not a birth-time convention and adding it would be a contract change.
3. **Sidereal nāḍī.** SS 1.11–12 (Burgess) makes 60 nāḍī a sidereal day (1 nāḍī ≈ 23 min 56 s). It is not offered;
   no source applies it to iṣṭakāla.
4. **PYJH-SRC arithmetic.** It is not used as a vector source. `udhayadhi_nazhikai` adds clock seconds as tharparai
   without the factor 2.5. For 20 h 52 min 30 s it gives 52:10:30 instead of 52:11:15 (nāḻikai:vināḍi:tharparai).
   Its convention (previous day's sunrise; 2.5 per hour) agrees with IK-1 and IK-3.
5. **Sunrise definition.** Iṣṭakāla follows whatever `core.sunrise.definition` the chart uses, and the warning names
   it.
   - Drik and TAD use the upper limb with refraction. The default `hinduGeometric` sunrise is about 4 min later at
     Delhi (§6.3), so the same iṣṭakāla gives an instant about 4 min later.
   - No source fixes the sunrise definition for iṣṭakāla specifically. The one-definition rule of NORTH-STAR §2.15
     applies.
6. **A Vedic day whose sunrise falls before local mean midnight** (IK-6 message 3; added in E4c fix round 1).
   - No source cited here treats such a day: they count an iṣṭakāla from the sunrise that begins the Vedic day,
     whatever its clock time.
   - The refusal is this app's convention, not a classical rule. §6.4.1 dates every sunrise by local mean time (the PF
     bound `r ≥ jd0`, PF E5 item 1) so that two civil dates never share a sunrise (G2). A sunrise before local mean
     midnight then belongs to no civil date, and `vedicDayDate` cannot name it.
   - It happens only near the polar circles: 45 of the 483 990 dates of the IK-6 scan. For such a birth the clock
     time is still accepted, and `vedicDayAt` places it in that Vedic day.
7. **A date that occurred twice** (IK-7 step 7, fourth case; added in E4c fix round 3).
   - No source cited here treats it. An iṣṭakāla names its Vedic day by the civil date of its sunrise (IK-3), and on
     such a date two sunrises a day apart each began a Vedic day under the same civil date: Samoa's "two Fourths of
     July" in 1892, Alaska's two 1867-10-19s (Russian and American date), Rarotonga's two Christmas Days in 1899,
     Kwajalein's two 1969-09-30s. A birth record that gives only the date and the ghaṭīs does not say which.
   - Options considered:
     - Take one reading silently (the behaviour before this round): one of the two Vedic days is resolved a day off,
       with only an info notice.
     - Accept an occurrence choice, as `offsetChoice` does for an ambiguous clock time (§4.3). That is a contract change
       (a new field of `IshtakalaInput`, `src/shared/types/time.ts`, owner E4b, and an intake control, S7), outside
       this package.
     - Refuse the date and name the two clocks (chosen). The clock path already resolves both readings, with
       `offsetChoice` (12:00 is ambiguous there), so a birth on either day stays enterable; the message names the
       offsets the clock path offers.
   - Choice: refuse (`INVALID_INPUT`, IK-7 step 7). If an occurrence choice is added later, it replaces this refusal
     and IK-INV1 regains these dates.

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

tz data version: luxon uses the runtime's ICU (`Intl`), which carries the IANA **main** data only (no backzone).
Node 25.8.1 reports tz 2026a (ICU 78.3); Electron 45.6.1, whose utility process runs the engine, reports tz 2026e
(ICU 78.2). The engine records `process.versions.tz` in every saved chart. The pinned tzdb with backzone (plan E4a)
is deferred, so this runtime path is the zone-rule source of this release, and the app says so (§4.7).

> **Corrected (plan E4b, 2026-12-07).** An earlier version of this paragraph said that the test suite asserts the
> Asia/Kolkata vectors of §4.6 in the Electron main process as well as in Node. No such test existed. §4.6 now
> records what was actually checked and in which runtimes.

### 4.3 Nonexistent and ambiguous local times (must be surfaced)

- Nonexistent (gap): show "This local time did not occur in <zone> on <date> (clocks jumped from A to B)". Offer
  the two interpretations: `utc = wall − offsetBefore` and `utc = wall − offsetAfter`, plus "enter UTC offset".
  No default is applied silently.
  - A and B are the clock readings at the transition (`gap.wallBefore`, `gap.wallAfter`) as `hh:mm:ss`. When their
    dates differ, each is written `YYYY-MM-DD hh:mm:ss`. A date-line change skips a whole day, and the time of day alone
    read "from 00:00:00 to 00:00:00": Pacific/Apia 2011-12-30 (clocks jumped from 2011-12-30 00:00:00 to 2011-12-31
    00:00:00), and Asia/Manila 1844-12-31 on the birthplace clock of §4.4 LM-4. (E4b implementation, 2026-12-07.)
- Ambiguous (overlap): show both candidate UTC instants with their offsets (e.g. "+06:30 (war time)" / "+05:30
  (IST)"). User must choose; the choice is stored in the chart file (`offsetChoice`).
- `<utc>`, a candidate's UTC instant in these messages and in the junction messages of §4.4 LM-10, is the candidate's
  `utcIso`: the instant `wall − c` truncated toward zero to the millisecond, as the ECMAScript `Date` time value does
  (`new Date(utcMs).toISOString()`), so before 1970 it is rounded up. Example (E4b-R8-01): Belfast 1880-08-01 23:59:00
  on the birthplace's −0:23:42.098 is 00:22:42.0984Z, written `1880-08-02T00:22:42.099Z` (until ruling R8 the
  example was E4b-R3-10, Belfast 1880-08-02 00:00:30, `00:24:12.099Z`, now resolved on DMT). Stated 2026-12-08 (owner
  ruling 3's vectors): an external generator that rounded to the nearest millisecond wrote `.098`. The `utcIso`
  field itself is asserted within 1 ms.
- Junctions (E4b fix round 3). Where the gap or overlap comes from a change of the readings applied at a birthplace
  inside an LM-10 territory, and the zone's own clocks show the wall time once, "clocks jumped" and "occurred twice in
  <zone>" would describe a clock change that did not happen. The message then names the readings and what the
  territory's clocks did (§4.4 LM-10 "Junctions"). Same code, severity and source.
  - Fix round 4: the same holds where the zone's own clocks also show the wall time twice, but at other offsets than
    the candidates (Strasbourg 1911-03-10 23:50:39 … 23:59:59: Paris showed it at +0:09:21 and +0:00, the candidates
    are the birthplace's +0:30:59 and +0:00). "Occurred twice in Europe/Paris" with +0:30:59, an offset Paris never
    had, was misleading; the junction message names the readings and Paris's own two offsets.
- Setting `time.ambiguityResolution` is fixed to `"ask"`; batch/CLI tools may pass `"earlier" | "later"`
  explicitly.

### 4.4 LMT, legal mean time and city mean-time lines (pre-standard time)

Revised 2026-12-07 (plan package E4b; decision D10 and its plan-final clarification; fix round 1 the same day: LM-1
legacy ids, LM-2 (b), the `-00` lines of LM-3, LM-6 gated rows, LM-10 territories; fix round 2: Ireland before the
1880 Act, LM-3 step 6; fix round 4: LM-10's legal time read at the wall time, the latitude required). This subsection
replaces the
original rule and restates Review log changes 8 and 9, which stay in force as restated here. The rule ids LM-1 …
LM-10 are referenced by `test/core/time.test.ts`, `test/regression/lmt-era-detection.test.ts`,
`test/regression/chart-zone-lmt.test.ts` and the external vectors in `test/fixtures/external/E4b.json`. There is no
oracle counterpart: the Python oracle does no zone lookup (ARCHITECTURE contract) and the dump consumes `jd_ut`, so
this package adds no dump keys.

**Why.** An IANA zone begins with an LMT line for its reference city (Asia/Kolkata: +5:53:28, Kolkata), not for the
birthplace. Before standard time a clock showed the mean time of its own place, so by default the birthplace
longitude replaces that line. The original offset-only test (`isLmtEra` = "the offset equals the 1600 offset")
missed three facts:
1. Some zones continue the LMT line with a line of the **same offset** under another name, because the reference
   city's mean time became a named and sometimes legal time: Paris PMT from 1891-03-16, Dublin DMT from 1880-08-02,
   Moscow MMT from 1880. The runtime data keeps offsets only, so these lines looked like LMT. Where the named time
   was the national legal time, the zone's offset is what the clocks showed, at Brest as in Paris.
2. Other zones follow the LMT line with a city mean time of a **different** offset (Asia/Kolkata MMT, i.e. Madras
   time; Europe/Istanbul IMT). These were already read as the zone's offset. Whether a given birthplace kept that
   time or its own is not known.
3. Some zones have a **second LMT line** after a calendar or date-line change (Alaska after 1867-10-18, Manila after
   1844-12-31, Guam, Palau, Kosrae, Apia, Pago Pago, Rarotonga, Lima). Their offset differs from the first
   line, so every birthplace got the zone city's LMT.

Sources for §4.4 and §4.7 (all read 2026-12-07):

| Key | Source |
|---|---|
| TZ-MAIN | IANA tz database release 2026f, main data: the zic input `/usr/share/zoneinfo/tzdata.zi` installed by macOS (header `# version 2026f-rearguard`) `zdump -v` of the compiled files beside it, and `zone.tab`. The compiled files hold the main data only (`Europe/Stockholm` is byte-identical to `Europe/Berlin`). The same release is tag `2026f` of `https://github.com/eggert/tz`. |
| TZ-BZ | The same release's `backzone` file, `https://raw.githubusercontent.com/eggert/tz/2026f/backzone`: 123 `Zone` lines, 13 `Link` lines and 3 `#PACKRATLIST zone.tab Link` lines. |
| TZ-TH | The same release's `theory.html`: "Use “LMT” for local mean time of locations before the introduction of standard time"; "For times taken from a city’s longitude, use the traditional xMT notation"; "many, perhaps most, of the tz database’s pre-1970 and future timestamps are either wrong or misleading"; the backzone file "is less reliable and does not necessarily follow database guidelines". |
| TZ-EU, TZ-ASIA, TZ-SAM, TZ-NAM, TZ-AUS, TZ-AFR, TZ-ETC | The same release's `europe`, `asia`, `southamerica`, `northamerica`, `australasia`, `africa` and `etcetera` source files. Comments are quoted where they are used. |
| FR-1891 | Loi du 14 mars 1891 "relative à l'adoption de l'heure temps moyen de Paris, comme heure légale en France et en Algérie" (title as indexed in the *Annales des Mines* table 1882–1891, `https://www.annales.org/archives/annales/TABLE_1882_1891/59-61.pdf`). TZ-EU: the law (Journal officiel scan `https://gallica.bnf.fr/ark:/12148/bpt6k64415343.texteImage`) "was published on 1891-03-15, so it could only take force on 1891-03-16". |
| FR-1911 | Loi du 9 mars 1911, article unique: "L'heure légale en France et en Algérie est l'heure, temps moyen de Paris, retardée de neuf minutes vingt et une secondes", and its arrêté: "A partir de la nuit du 10 au 11 mars 1911, à minuit". Transcribed on the tz mailing list, `https://lists.iana.org/hyperkitty/list/tz@iana.org/message/JUDUVVBB6JUWQCTKQ56MYKZFTHY4UCPO/`. |
| IE-1880 | Statutes (Definition of Time) Act 1880 (43 & 44 Vict. c. 9), dated "[2nd August 1880.]". Section 1: time in any Act, deed or other legal instrument means Greenwich mean time in Great Britain and "in the case of Ireland, Dublin mean time". Text: `https://polyomino.org.uk/british-time/1880c9`; record: `https://www.legislation.gov.uk/ukpga/Vict/43-44/9/enacted`. TZ-EU: royal assent 1880-08-02, "the legal transition time". |
| IT-1866 | TZ-EU, Italy (Stephen Trainor, 2019-05-06, quoting the Planetario di Venezia history): Rome mean time took effect on 1866-12-12 "in the railways, the post office and the telegraph"; "Milano set the public watches on the Rome time on the same day", Torino and Bologna on 1867-01-01, Venezia on 1880-05-01, "the last city was Cagliari in 1886". |
| AR-1894 | Argentine decrees of 1894-08-01 (national railways to keep the time of the Córdoba Observatory meridian) and 1894-09-25 (that time official for all public offices). Secondary sources only; no decree text was found: *La Nación*, `https://www.lanacion.com.ar/sociedad/el-reloj-del-cabildo-hora-oficial-dia-nid2321414`; *El Cronista*, `https://www.cronista.com/informacion-gral/cambio-de-hora-en-la-argentina-esta-fue-la-ultima-vez-que-se-hizo-en-el-pais-y-para-que-serviria-volver-a-implementarlo`; P. Rieznik, "Velocidad telegráfica y coordinación horaria en la Argentina (1875-1913)", `https://bdu.siu.edu.ar/bdu/Record/I28-R245-article-6763`. TZ-SAM dates the change 1894-10-31 from a secondary website. |
| PH-1844 | TZ-ASIA, Philippines: "The Spanish initially used American (west-of-Greenwich) time"; governor-general Clavería's proclamation of 1844-08-16 announced that "1844-12-30 was to be immediately followed by 1845-01-01". |
| GN | GeoNames coordinates as carried in `resources/geo/places.json` and `resources/geo/cities15000.txt` (the vectors' input coordinates, and LM-10's validation set). |
| ICU | The runtime's ICU 78 (Node 25.8.1: ICU 78.3; Electron 45.6.1: ICU 78.2). Besides the tzdb names it accepts 25 three-letter ids from the JDK's legacy table; `new Intl.DateTimeFormat("en", {timeZone: id}).resolvedOptions().timeZone` gives each one's zone (probed 2026-12-07). |
| RG-1893 | Gesetz, betreffend die Einführung einer einheitlichen Zeitbestimmung, vom 12. März 1893 (RGBl. 1893 Nr. 7, S. 93), text at `https://de.wikisource.org/wiki/Gesetz,_betreffend_die_Einf%C3%BChrung_einer_einheitlichen_Zeitbestimmung`: "Die gesetzliche Zeit in Deutschland ist die mittlere Sonnenzeit des fünfzehnten Längengrades östlich von Greenwich", in force with 1 April 1893. Its territory was the German Empire, Alsace-Lorraine included. |
| FRANKFURT-1871 | Treaty of Frankfurt, signed 1871-05-10 (cession of Alsace and part of Lorraine, today the departments Moselle, Bas-Rhin and Haut-Rhin); Treaty of Versailles art. 51: the territories are "restored to French sovereignty as from the date of the Armistice of November 11, 1918". |
| OSM | OpenStreetMap boundary relations 51854 (Moselle), 7415 (Bas-Rhin), 7403 (Haut-Rhin), read through Nominatim's polygon output 2026-12-07 and simplified. Data © OpenStreetMap contributors, Open Database License 1.0 (`https://www.openstreetmap.org/copyright`). |
| SE-1878 | TZ-BZ 2026f, Sweden: Swedish Time is "the meridian of the Observatory of Stockholm" less 12 minutes, 01:00:14; "The law is dated 1878-05-31" (SFS 1878:14), in force 1879-01-01; replaced on 1900-01-01 by the law of 1899-06-16. |

**LM-1. Notation and conventions.**
- `z` is the zone id as entered (`place.tz`). Every comparison of `z` with an id in a table of §4.4 or §4.7 is ASCII
  case-insensitive, because the runtime accepts any letter case (`europe/paris` is a valid zone).
- `u` is a UTC instant in ms. `off(z, u)` is the runtime offset in minutes east of UTC (§4.2). Its value in whole
  seconds is `S(z, u) = round(off(z, u)·60)`. Every tzdb offset is a whole number of seconds, so the rounding only
  removes binary noise.
- `λ` is the birth longitude in degrees, east positive; `φ` the latitude, north positive. `geo = (φ, λ)` is the
  birthplace (LM-10).
- Legacy ids (fix round 1). ICU also accepts the 25 ids of table `LEGACY_IDS`, which are not tzdb names, so no
  tzdb table can list them. Each is read as the main-data zone ICU gives it, in every lookup of §4.4, §4.5 and
  §4.7, as if it were an `ALIASES` entry (LM-2): `ACT` Australia/Darwin, `AET` Australia/Sydney, `AGT`
  America/Argentina/Buenos_Aires, `ART` Africa/Cairo, `AST` America/Anchorage, `BET` America/Sao_Paulo, `BST`
  Asia/Dhaka, `CAT` Africa/Maputo, `CNT` America/St_Johns, `CST` America/Chicago, `CTT` Asia/Shanghai, `EAT`
  Africa/Nairobi, `ECT` Europe/Paris, `IET` America/Indiana/Indianapolis, `IST` Asia/Kolkata, `JST` Asia/Tokyo, `MIT`
  Pacific/Apia, `NET` Asia/Yerevan, `NST` Pacific/Auckland, `PLT` Asia/Karachi, `PNT` America/Phoenix, `PRT`
  America/Puerto_Rico, `PST` America/Los_Angeles, `SST` Pacific/Guadalcanal, `VST` Asia/Ho_Chi_Minh (ICU spells
  some targets by an older name: `Asia/Calcutta`, `Asia/Saigon`, `America/Buenos_Aires`, `America/Indianapolis`;
  the table holds the main-data name). Tested: each id is valid and has its target's offset at every `hasLmtLine`
  sample. Before this, `IST` 1880 read no MMT line and raised no §4.5 warning, and `ECT` 1900 read Paris PMT as LMT.
- `runtimeZoneOf(z)` = the backzone name's runtime zone (§4.7 ZR-T1), else the `ALIASES` or `LEGACY_IDS` target,
  else `z`. Rules about the clock the runtime gives use it: §4.5's zone list (so `IST`, `ist`, `Asia/Calcutta`
  and `asia/kolkata` all raise `TIME_INDIA_HISTORICAL`) and LM-10. Messages print `place.tz` as entered.
- `lmtLineOffset(z) = off(z, Date.UTC(1600, 0, 1))`, the offset of the zone's first line. `hasLmtLine(z)` is Review
  log 8's test, unchanged: the offset is not the same at every Jan 1 and Jul 1 00:00 UTC of 1600–2400.
- Every interval is half-open in UTC, `[from, until)`: the instant `from` belongs to the line and `until` does not.

**LM-2. Tables (frozen from TZ-MAIN 2026f; data in the engine, never read from the runtime).**
- `SEGMENTS` (table LM-T1 at the end of this subsection, 114 rows) holds
  - (a) rows #1–#109: every line of a main-data `Zone` that
    - is not the zone's first line, in a zone whose first line has FORMAT `LMT`;
    - has RULES `-` (a constant offset);
    - has FORMAT `LMT` (a second LMT line), or a city mean time: FORMAT matching `^[A-Z]+MT$`, other than `LMT`, with
      an offset that is not a multiple of 15 minutes. This is TZ-TH's xMT convention, and it implements the plan's
      clarification of D10 ("a constant mean-solar offset (not a multiple of 15 min) whose abbreviation is not LMT");
  - (b) rows #110–#114 (fix round 1): the other lines, in such a zone, whose standard time is a named mean time with
    an offset that is not a multiple of 15 minutes: a name not spelled `xMT` (Newfoundland `NST`, from FORMAT `N%sT`),
    or an `xMT` line whose RULES are a rule name (Bermuda `BMT`, Moscow `MMT` 1916–1917). A line with a rule name gives
    a row only up to the zone's first summer time (its first `isdst = 1` instant in `zdump -v`): after that the same
    offset can be a winter reading of a DST zone, which the runtime cannot tell apart, and stays `other`. Goose Bay's
    1884–1918 `NST` is two TZ-MAIN lines with the same offset and no change between them, merged into row #112.
    Found by scanning every non-first line of TZ-MAIN for a non-`LMT`, non-numeric FORMAT with an offset that is
    not a multiple of 15 minutes; these five are all of them.
- Two rows are classified by their TZ-MAIN comment, not their FORMAT. Row #83 (Europe/Lisbon 1884–1912) and row #5
  (Africa/Sao_Tome 1884–1912) have FORMAT `LMT` and the comment `# Lisbon MT`, and TZ-EU says that before 1912
  "Lisbon was at -0:36:44.68". Both carry the abbreviation `Lisbon MT` in the table, so LM-3 reads them as city mean
  times. For São Tomé this matters: its offset is Lisbon's, 1:03:41 from São Tomé's own LMT line. Every other `LMT`
  row has the first line's offset, or differs from it by 24 h (a date-line change) or by 24 s (Lima).
- Each row's `from` is the previous line's UNTIL and its `until` is the row's own UNTIL, both converted to UTC by
  zic's rules: suffix `u` is UT, suffix `s` is the line's standard offset, and no suffix is the wall clock of the
  line that ends there. Column "= LMT-line offset" says whether the row's offset equals the zone's first-line offset.
- Excluded on purpose: summer-time lines (Dublin's 1916 summer time, Riga's 1918–1919 summer time), the parts of
  (b)'s lines after the first summer time (St. John's `NST` winters 1918–1935, Goose Bay's `NST` of November and
  December 1918, Bermuda after 1917), numeric abbreviations of rounded standard times (for example `+0720`, `+1220`,
  `-1040`, `+1112`, `-1120`), and `GMT`.
- `ALIASES` (39 entries, listed under LM-T1): the main-data `Link` names whose target has a `SEGMENTS` row or an
  LM-10 territory, minus the backzone names of §4.7 (whose own history differs). Backward-compatible names such as
  `Asia/Calcutta`, `Eire`, `W-SU`, `Canada/Newfoundland` and `GB` therefore classify like their targets.
- `LEGACY_IDS` (25 entries): LM-1.
- `NO_LOCAL_TIME` (14 entries): the main-data zones whose first line has FORMAT `-00` ("local time unknown", offset
  0) instead of `LMT`, with that line's end in UTC (`zdump -v`): America/Cambridge_Bay 1920-01-01, America/Inuvik
  1953-01-01, America/Iqaluit 1942-08-01, America/Rankin_Inlet 1957-01-01, America/Resolute 1947-08-31,
  Antarctica/Casey 1969-01-01, Antarctica/Davis 1957-01-13, Antarctica/Macquarie 1899-11-01, Antarctica/Mawson
  1954-02-13, Antarctica/Palmer 1965-01-01, Antarctica/Rothera 1976-12-01, Antarctica/Troll 2005-02-12,
  Antarctica/Vostok 1957-12-16, Pacific/Kanton 1937-08-31 (all at 00:00Z). `Factory` is left out.
- `LEGAL`: LM-6.
- Consistency (tested): for every row, `S(z, u)` equals the row's offset at `from`, at the midpoint and at
  `until − 1 s`. Checked 2026-12-07 in Node 25.8.1 (ICU 78.3, tz 2026a) and Electron 45.6.1 (ICU 78.2, tz 2026e):
  109 of 109 rows agree; rows #110–#114 were added in fix round 1 and checked in both runtimes (114 of 114;
  `$SCRATCH/e4b-fix1/elcheck.cjs`). Each `NO_LOCAL_TIME` zone has offset 0 up to its end, and every zone but Troll
  changes offset there (Troll's `+00` continues the offset until 2005-03-27); each `LEGACY_IDS` id has its target's
  offset at every `hasLmtLine` sample. Same script, both runtimes.

**LM-3. The line in force at an instant.** `segmentAt(z, u, geo)`; `geo` is the birthplace, or an explicit none for a
lookup that concerns no birthplace (then no LM-10 territory applies; fix round 4: required, no longer optional, so a
caller cannot drop the territories by leaving it out). Every result also carries `territory = territoryAt(z, u, geo)`
(LM-10, null when `geo` is none) and `legal`, the row's `LEGAL` entry or none (step 3):
```
1. if z is a backzone name (§4.7, ZR-2 table), with runtime zone m (the table's left column):
       if NO_LOCAL_TIME has m with end N, u < N and off(z, u) = 0:
                                                            return { kind: "lmt", abbr: "-00", row: none }
       if a SEGMENTS row r has r.zone = m, r.abbr = "LMT", r.from ≤ u < r.until and S(z, u) = r.offsetSec:
                                                            return { kind: "lmt", abbr: "LMT", row: r }
       if hasLmtLine(z) and off(z, u) = lmtLineOffset(z):  return { kind: "lmt", abbr: "LMT", row: none }
       go to step 6
2. c = ALIASES[z] or LEGACY_IDS[z] if listed, else z
3. if a SEGMENTS row r has r.zone = c, rowFrom(r, geo) ≤ u < r.until and S(z, u) = r.offsetSec:
       legal = the LEGAL entry of r, except none when territory.position = "inside" and territory excludes it (LM-10)
       return { kind: (r.abbr = "LMT" ? "lmt" : "meanTime"), abbr: r.abbr, row: r, legal }
4. if NO_LOCAL_TIME has c with end N:
       if u ≥ N:                                    return { kind: "other" }
       if off(z, u) = 0:                            return { kind: "lmt", abbr: "-00", row: none }
5. if hasLmtLine(z) and u < lmtLineEnd(z):          return { kind: "lmt", abbr: "LMT", row: none }
6. if territory.position = "inside", its entry t has a pre-legal line p (LM-10), u < t.From and S(z, u) = p.offsetSec:
                                                    return { kind: "lmt", abbr: p.abbr, row: none, territoryLmt: yes }
7. return { kind: "other" }
```
- `rowFrom(r, geo)` (steps 1 and 3; fix of 2026-12-08, `rowFromAt` in `src/engine/time/lmt.ts`): `r.from`, except for
  a row whose start is a territory's legal time (`ROW_STARTS_AT_BIRTHPLACE` in `zoneTables.ts`: row #79, Europe/Dublin
  DMT, for `IRELAND`) at a birthplace inside that territory's ring, where it is the birthplace's `From`
  (`legalFromAt`, LM-10; R8). Before `rowFrom` the zone's offset still equals its LMT line's (−1521 s, DMT's too), so
  the instant is read by step 5, the LMT era. LM-9 item 6, last bullet.
- `-00` (steps 1 and 4; fix round 1). TZ-TH: `-00` means local time is unknown, and its offset 0 is a placeholder,
  not a mean time. The line is read like an LMT line (the default applies `4λ`, as before) but keeps its name, so the
  LM-8 notes no longer call 0 "the zone's LMT". Step 4 also ends the era at the `-00` line's own end: Antarctica/Troll
  kept offset 0 as `+00` from 2005-02-12 to 2005-03-27, which `lmtLineEnd` cannot see, and is `other` there. A
  backzone name of such a zone (America/Pangnirtung, Pacific/Enderbury) reads its main zone's `-00` line before
  Review log 8's offset test. Later `-00` lines (station closures: Antarctica/Davis 1964-10-31T17:00Z to
  1969-02-01, Antarctica/Macquarie 1919-03-31T14:00Z to 1948-03-25, Antarctica/Vostok 1994-01-31T17:00Z to
  1994-11-01) are not first lines and stay `other` with the placeholder 0 (LM-9 item 11).
- `lmtLineEnd(z)` is the first instant at which the runtime offset differs from `lmtLineOffset(z)`. Let `s1` be the
  first of `hasLmtLine`'s samples (Jan 1 and Jul 1 00:00 UTC, 1600–2400, in time order) whose offset differs, and
  `s0` the sample before it. `lmtLineEnd(z)` is the smallest integer ms `T` with `s0 < T ≤ s1` and
  `off(z, T) ≠ lmtLineOffset(z)`, found by bisection (the offset changes once between `s0` and `s1` in every zone).
  Memoised per zone.
  - Checked 2026-12-07 for the 418 ids of `Intl.supportedValuesOf("timeZone")` in Node 25.8.1, plus `UTC` (which
    has no LMT line). `lmtLineEnd` equals the first offset change that `zdump -v` reports from TZ-MAIN 2026f in all
    418 zones, and Electron 45.6.1 gives the same values.
- Step 5 ends the LMT era at the zone's first change of offset. Review log 8's test (offset equal to the 1600
  offset, at any date) also matched later lines that come back to that offset:
  - America/St_Johns NST −3:30:52 in the winters of 1917–1935 (the summers were already read as NDT, the zone's);
  - Atlantic/Bermuda BMT in the winters of 1917–1930;
  - Antarctica/Troll `+00` in every winter since 2005, so a modern birth there got `4λ` instead of UTC;
  - the later `-00` periods of Antarctica/Davis, Antarctica/Vostok and Antarctica/Macquarie.
  These now read the zone's offset. Before 1917 St. John's and Bermuda are rows #111 and #110 (step 3).
- Step 1: a backzone name's runtime history is another zone's (§4.7).
  - Its zone's `LMT` rows say that the region kept local mean time (a date-line change, or a return to LMT), so the
    birthplace's own LMT applies: Pacific/Saipan under Guam's second LMT line (row #104), Africa/Kinshasa and the
    other names merged into Africa/Lagos under Lagos's (row #2).
  - Its zone's city mean-time rows describe the other zone's city, so they give no `meanTime`, no `LEGAL` reading
    and no LM-8 warning. Review log 8's test, kept here, still gives the birthplace LMT where such a row has the
    LMT-line offset: Europe/Monaco under Paris PMT (Monaco is not France), America/Rosario under Córdoba CMT,
    Indian/Cocos under Rangoon RMT.
- Step 3's last condition, and step 4's `off(z, u) = 0`, ignore a row the runtime disagrees with. A runtime with other
  data then falls back to step 5, and no table offset is ever applied that the runtime does not give.
- Step 6 (fix round 2): inside an LM-10 territory, before its own legal time, the zone's line was not the clock there
  and the birthplace kept its own mean time. Only `IRELAND` has such a line: Europe/London's GMT (offset 0) from
  1847-12-01 to 1880-08-02 (LM-10). The line keeps its name for the LM-8 notes (`abbr` "GMT"), and `territoryLmt`
  tells the notes that the era comes from the territory, not from an LMT line of the zone. Like step 3, it is read only
  where the runtime gives the line's offset. A backzone name (step 1) reaches step 6 too: Europe/Belfast, whose TZ-BZ
  history is LMT until 1880-08-02.
- Applied legal time (owner ruling 3, 2026-12-08; LM-10 "Applied legal time"). Every result also carries
  `territoryLegal`: yes when `territory.position = "inside"` and `u ≥ t.From(λ)`, the start of the territory's own legal
  time at the birthplace, up to `Until`, where `territoryAt` ends; otherwise no, and always no when `geo` is none.
  `t.From(λ)` is 00:00 of the statutory date on the birthplace's mean time, `<date>T00:00Z − bLmt(t.zone, <date>, λ)`,
  which is `<date>T00:00Z − 4λ` in both territories (`k = 0`; `legalFromAt` in `src/engine/time/lmt.ts`), for both
  (orchestrator ruling R8, 2026-12-08): Ireland 1880-08-02 (Belfast 00:23:42.0984Z, Tralee 00:38:48.6336Z; LM-9 item
  6), Alsace-Moselle 1893-04-01 (Strasbourg 1893-03-31T23:29:01.0728Z; LM-9 item 9). The first ms of the legal time is
  the first integer ms at or after it. Steps 1–7 are unchanged, so the line's `kind`, `abbr`, `row` and
  `legal` stay the zone's; `territoryLegal` tells LM-5 that the clock there was the territory's legal time `g`, not the
  zone's line, and LM-7 labels it.

**LM-4. Birthplace mean time.**
```
bLmt(z, u, λ) = 4λ + 1440·k  minutes,   k = floor((off(z, u) − 4λ)/1440 + 0.5)
```
- `k` is Review log 10's `dateLineShift(off(z, u), λ)` (`Math.round` is `floor(x + 0.5)`). Hence
  `dateLineShift(bLmt, λ) = k`, and the §6.2 vara of the chart follows the zone's calendar.
- `k = 0` wherever the zone's offset is within 12 h of `4λ`, which is every zone except a few date-line histories.
- Where a zone line counts the calendar from the other side of the date line, `k = ±1` keeps the birthplace's mean
  time on the zone's calendar date. Example (PH-1844): Asia/Manila is −15:56:08 before 1845, because Spanish Manila
  kept the American date. At Manila (120.9822° E) `4λ` is +8:03:55.7 and `k = −1`, so `bLmt` is −15:56:04.3. The
  original `lon × 4` put such births one calendar day off.
- Where `k` changes, the birthplace clock skips or repeats a calendar day, and §4.3 reports it like any gap or overlap
  (E4b implementation, checked against `zdump -v` of TZ-MAIN 2026f): on the zone's clock (`zoneLmt`, or a birthplace
  on the zone's reference meridian, 120.966667° E) the wall date 1844-12-31 did not occur at Asia/Manila (PH-1844;
  `Tue Dec 31 15:56:07 1844 UT = Mon Dec 30 23:59:59 1844 LMT`, then `15:56:08 UT = Wed Jan  1 00:00:00 1845 LMT`),
  and in the Alaska zones a whole day of wall times occurred twice (America/Sitka: 1867-10-19 15:29:59 LMT was
  followed by 1867-10-18 15:30:00 LMT, so 1867-10-18 15:30 to 1867-10-19 15:30 repeated). Under the default the end
  of the LMT era keeps TZDB's instant, so at a birthplace the jump's readings move with `4λ` and a sliver of the
  skipped date stays: Manila (120.9822° E) keeps 1844-12-31 00:00:00 … 00:00:03.728, and 118° E keeps the 11 min 52 s
  at its end (§4.1.1 IK-7 step 7, unknown-time UT-4.1).
  - Changed 2026-12-08: this said the date did not occur at Manila, which holds only on the zone's clock (E4b
    leftover; probe: under the default 00:00:02 resolves to 1844-12-31T15:56:06.272Z and 00:00:05 does not occur).
- `timeMode = "lmt"` is unchanged: offset `4λ`, no zone, no `k`.

**LM-5. `isLmtEra` and the wall clock's offset function.** With `seg = segmentAt(z, u, geo)`:
```
isLmtEra(z, u, geo) = ¬seg.territoryLegal
               ∧ (seg.kind = "lmt"
                  ∨ (seg.kind = "meanTime" ∧ seg.legal = none ∧ seg.row has "= LMT-line offset" = yes))
offsetAt(u)    = g_t(u)          if seg.territoryLegal (either policy; t = seg.territory's entry; LM-10
                                 "Applied legal time", owner ruling 3)
               = bLmt(z, u, λ)   if time.lmtPolicy = "birthplaceLongitude" and isLmtEra(z, u)
               = off(z, u)       otherwise
```
- `effectiveOffsetFn(z, λ, lmtPolicy, φ)` returns `offsetAt` (with `geo = (φ, λ)`). `φ` is required (fix round 4;
  `isLmtEra(z, u, geo)` likewise takes the birthplace): before, it was optional and a caller that left it out silently
  got no LM-10 territory. Every caller now passes it (§4.1.1 iṣṭakāla, unknown time, the panchanga periods,
  sensitivity, `civilNoonOffset`), and the type makes a new caller pass it too. It is Review log 9's function with LM-4 in place of `lon × 4`. It is used for the single-solution test, the gap test and the overlap candidates (§4.2, §4.3), for
  `civilNoonOffset` (Review log 10) and for the iṣṭakāla echo (§4.1.1 IK-8). Under `lmtPolicy = "zoneLmt"` it is
  `off(z, u)` everywhere except on a territory's legal clock (owner ruling 3).
- The zone's own reading `f₀` (owner ruling 3): `offsetAt` without its first line, that is LM-5 as it stood before
  the ruling (`bLmt` while the zone's line is in the LMT era under `birthplaceLongitude`, else `off(z, u)`). It equals
  `offsetAt` wherever `territoryLegal` is no. LM-10's applied note offers it as the alternative reading
  (`zoneReadingFn` in `src/engine/time/lmt.ts`).
- **`civilNoonOffset(place, D)`** is the offset of `offsetAt` at the noon of civil date `D`, the wall time
  `T = D 12:00:00`, read as §4.2 reads a wall time:
  ```
  R = resolveOffsets(offsetAt, T)                  // §4.2, descending: the earlier instant first
  civilNoonOffset(D) = R[0]                        if R has one or two readings
                     = gap(offsetAt, T).offsetAfter  if R is empty (the clock jumped over the noon, §4.3)
  ```
  A noon read twice takes the first reading, the noon that unknown-time UT-4.1 anchors on (`firstOfTwo`); a noon the
  clock jumped over takes the offset in force just after the jump (unknown-time UT-4.2 `afterGap`). So `k` of
  `dayPanchanga(D)`, of IK-3 and of the unknown-time sunrise search is the same on every date, and on a date the
  clock read twice the day Pañcāṅga shows the sunrise of the first occurrence.
  - Changed 2026-12-07 (E4b fix round 5; Request E4b of unknown-time §16): the rule was only "the civil offset at local
    noon", and the code computed `offsetAt(T − offsetAt(T))` with `T` read as UTC, documented as "the offset in force
    just after it" for a gap or an overlap. Sweep (COMPUTED, TypeScript engine): every zone.tab zone at its zone.tab
    coordinates, the dates from two days before to three days after each clock change of 90 min or more in 1800–2399
    that the system `zdump` (tzdata 2026f) lists, under both policies, 11 028 (date, policy) pairs. On the 10 982 whose
    noon is read once the old and new values are equal. Of the 26 with a noon read twice, the old value was the second
    reading on 22: the seven Alaskan zones on 1867-10-19, Pacific/Apia, Pago_Pago and Midway on 1892-07-04 and
    Pacific/Rarotonga on 1899-12-25, under both policies; on the other 4 (Pacific/Kwajalein 1969-09-30, Pacific/Kanton
    1937-08-30) it was already the first. Of the 20 with no noon, the old value was the offset before the jump on 10,
    the dates the clock skipped going east (Pacific/Kanton and Kiritimati 1994-12-31, Pacific/Kwajalein 1993-08-21,
    Pacific/Fakaofo and Apia 2011-12-30), and after it on the other 10, 1844-12-31 at Asia/Manila, Pacific/Guam,
    Saipan, Palau and Kosrae, where the clock jumped a day forward from the American side. Every changed value
    changes `k`.
  - Vector (`test/core/time.test.ts`): Pacific/Apia (13.83333 S, 171.76667 W), 1892-07-04. TZDB (zdump 2026f):
    `Mon Jul  4 11:26:55 1892 UT = Mon Jul  4 23:59:59 1892 LMT isdst=0 gmtoff=45184`, then
    `Mon Jul  4 11:26:56 1892 UT = Mon Jul  4 00:00:00 1892 LMT isdst=0 gmtoff=-41216`: 12:00 was read twice, first
    at +45 184 s. Under `zoneLmt` `civilNoonOffset` is 45184/60 = 753.0667 min (`k` = 1); under the default policy it
    is LM-4's 4λ + 1440 = 752.93332 min (`k` = 1), and the day Pañcāṅga's sunrise is the first occurrence's,
    1892-07-03T17:55:02.9Z (unknown-time E15-V27, JPL Horizons), not 1892-07-04T17:55:07.1Z.
- Unchanged from the original rule (COMPUTED): `isLmtEra` is true for Asia/Kolkata 1850 (first line, 353.4667 min)
  and Asia/Kathmandu 1900, and false for Asia/Kolkata 1880 (MMT, 321.1667 min, a different offset) and 1950.
- What changes, by the kind of line in force (default policy):

  | Line at `u` | Example | Before E4b | From E4b |
  |---|---|---|---|
  | First LMT line | Asia/Kolkata 1850 | birthplace LMT | unchanged |
  | Second LMT line | America/Anchorage 1890; Asia/Manila 1880 | the zone city's LMT | birthplace LMT (LM-4) |
  | Later line back at the first line's offset, no `SEGMENTS` row | America/St_Johns January 1925; Antarctica/Troll January 2020 | birthplace LMT | the zone's offset (LM-3 step 4) |
  | First LMT line across the date line | Asia/Manila 1840 | `4λ`, one calendar day off | birthplace LMT on the zone's date (LM-4) |
  | Same-offset city mean time in `LEGAL` | Europe/Paris 1891-03-16 … 1911-03-11 | birthplace LMT | the zone's offset (the legal time) |
  | Same-offset city mean time, not in `LEGAL` | Europe/Moscow MMT 1880–1916; St. John's NST 1884–1917 and Bermuda BMT 1890–1917 (fix round 1) | birthplace LMT | unchanged, plus the LM-8 warning |
  | `LEGAL` row inside an LM-10 territory that excludes it | Europe/Paris PMT at Strasbourg 1891–1911 (fix round 1) | the zone's offset (PMT) | birthplace LMT, plus the LM-10 note |
  | Zone line inside an LM-10 territory before its legal time (LM-3 step 6) | Europe/London GMT at Belfast 1847-12-01 … 1880-08-02 (fix round 2) | the zone's offset (GMT), with no note; at Belfast the wall times 1847-11-30 23:37:32 … 1847-12-01 00:01:15 were a gap | birthplace LMT, plus the LM-10 note; no gap at 1847-12-01 (LM-10 "Junctions") |
  | `-00` first line | America/Iqaluit 1930 | birthplace LMT | unchanged; the note names `-00` (LM-8) |
  | `+00` after a `-00` line, before `lmtLineEnd` | Antarctica/Troll 2005-02-12 … 2005-03-27 (fix round 1) | birthplace LMT | the zone's offset |
  | Different-offset city mean time | Asia/Kolkata MMT 1870–1906; Europe/Istanbul IMT; Goose Bay NST 1884–1935 and Moscow MMT 1916–1917 (fix round 1) | the zone's offset | unchanged, plus the LM-8 warning |
  | Anything else (standard time, DST, war time) | | the zone's offset | unchanged |
  | Any line inside an LM-10 territory from its legal time to `Until` (owner ruling 3, 2026-12-08) | Europe/Paris at Strasbourg 1893-04-01 … 1918-11-11T11:00Z; Europe/London at Belfast 1880-08-02 … 1916-10-01T02:25:21Z | the zone's offset (PMT, WET, WEST; GMT, BST) | the territory's legal time (CET and German summer time; DMT and Irish summer time) under either policy, `offsetSource` `territoryLegal`, with LM-10's info note offering the zone's own reading `f₀` (from fix round 1 until the ruling: `f₀`, with the legal time offered) |

- Why the two kinds of unlisted city mean time keep different readings. A change of offset in a zone's history
  records an act of adoption (Madras time for the Indian railways in 1870). A renamed line with the same offset only
  records that the reference city's own mean time got a name. Keeping both readings also leaves every chart outside
  the `LEGAL` rows and the date-line and second-LMT cases where it was: D10 says "keep birthplace LMT", and ORC-T6 and
  ORC-T7 keep Madras time for Asia/Kolkata. Plan-final's clarification of D10 can be read the other way for
  different-offset lines (LM-9 item 10); the owner ruled on 2026-12-08 (ruling 3) that LM-5's reading stays.

**LM-6. `LEGAL`: verified legal mean times (the D10 allow-list).** A `LEGAL` row is the legal time of its territory
for the whole row interval.

| Id | `SEGMENTS` rows | Name | Territory and period | Sources |
|---|---|---|---|---|
| FR-1891 | #86 Europe/Paris PMT; #1 Africa/Algiers PMT | Paris Mean Time | France and Algeria, 1891-03-16 to 1911-03-11 | FR-1891 (start), FR-1911 (end) |
| IE-1880 | #79 Europe/Dublin DMT | Dublin Mean Time | Ireland, 1880-08-02 to 1916-10-01 | IE-1880 |

- The bounds are TZ-MAIN's. Paris switched at 1891-03-16 00:00 PMT (1891-03-15T23:50:39Z) and Algiers at 00:00 of
  its own LMT (1891-03-15T23:47:48Z); both ended at 1911-03-11 00:00 PMT (1911-03-10T23:50:39Z), as FR-1911 says.
  Dublin's row ends at 1916-05-21 02:00 DMT, when summer time began (DMT + 1 h, a DST line, not a `SEGMENTS` row).
  Legal DMT ended on 1916-10-01 (TZ-EU).
- At a `LEGAL` row's `from` the birthplace clock jumps from its own mean time to the legal time. Under the default
  policy that is a gap (or overlap) of the birthplace clock, handled by §4.3 like any other. Example: at Brest
  (−4.48628°) the wall times from 1891-03-15 23:32:42.3 to 1891-03-16 00:00:00 did not occur.
- Gated (not enabled). Each needs a primary or atlas source that dates the adoption as the civil legal time:

  | `SEGMENTS` rows | Why gated |
  |---|---|
  | #91 Europe/Rome RMT | IT-1866: Rome time reached public clocks city by city (Milan 1866-12-12 … Cagliari 1886). There is no single legal date. |
  | #80 Europe/Helsinki HMT | TZ-EU cites only Milne's offset ("official document"). No adoption act was found. |
  | #74 Europe/Athens AMT | TZ-EU gives no adoption act. None was found. |
  | #75 Europe/Brussels BMT | TZ-EU cites "several contemporary sources" for the 1892 end only. |
  | #9–#20 America/Argentina/* CMT | AR-1894 dates the decrees 1894-08-01 and 1894-09-25; TZ-SAM's 1894-10-31 comes from a secondary website. The sources disagree. |
  | #47–#49 America/Santiago SMT; #25–#27 America/Coyhaique; #44–#46 America/Punta_Arenas | TZ-SAM calls Santiago time official only for 1916–1919, from a source it labels [2], whose −4:42:46.3 differs from the rows by 1.3 s. |
  | #6 Africa/Tunis PMT | FR-1891 names France and Algeria only. |
  | #83 Europe/Lisbon, #5 Africa/Sao_Tome Lisbon MT | TZ-EU cites the 1911 decree that ended it, not an act that made it the legal time (LM-9 item 5). |
  | #38 America/Montevideo MMT | TZ-SAM cites Ley No. 3920 of 1908-06-10, which "placed the determination of legal time under the auspices of the National Institute for the Prediction of Time"; TZ-SAM adds "It is unclear exactly what offset was used during this period". The Diario Oficial page of the law (`https://www.impo.com.uy/diariooficial/1908/06/18/12`) gave no readable text on 2026-12-07. The act is cited, the offset is not. (Fix round 1.) |
  | #57 Asia/Ho_Chi_Minh PLMT | TZ-ASIA quotes a book: the 1906 change "standardized Indochina to Phù Liễn Observatory". No act text was found. (Fix round 1.) |
  | #99 Europe/Zurich BMT | TZ-EU cites the federal telegraph law of 1851-11-23 and its notice of 1853-07-16, which set telegraph and postal time, and says "legal civil time probably changed at still some other transition date". (Fix round 1.) |
  | Europe/Amsterdam AMT | Backzone only (TZ-BZ). The runtime has no Amsterdam line, so §4.7 ZR-2 covers it. Deferred to plan E4a. |

- Every other `SEGMENTS` row is unlisted. Fix round 1 reviewed the TZ-MAIN comments of every row for a cited
  adoption act: besides FR-1891, IE-1880 and the gated rows above, none cites one (the acts TZ-NAM cites for Bermuda
  concern summer time only; the Cook Islands Act 1915 that TZ-AUS cites sets time by "the meridian of that island",
  which supports the birthplace reading of row #109). Rows #110–#114 are unlisted.

**LM-7. Resolution record.** For a resolved offset `o` (a single solution, an `offsetChoice`, or batch
`earlier`/`later`), let `ue` be the instant whose line decided `o`:
- a self-consistent solution (single or overlap): `ue = wall − o`;
- a gap candidate: `ue = T − 1 ms` for `offsetBefore` and `ue = T` for `offsetAfter`, where `T` is the transition
  instant found by `gapInfo` (§4.3).

Then `e = isLmtEra(z, ue)`, `seg = segmentAt(z, ue)`, `zo = off(z, ue)` and `b = bLmt(z, ue, λ)`.
- `lmtEra = e`.
- `offsetSource`:
  - `territoryLegal` if `seg.territoryLegal` (owner ruling 3, LM-10 "Applied legal time"; a new `OffsetSource`
    value in `types/time`), for a single solution and for a chosen candidate, under either policy; `e` is then false;
  - else `birthplaceLmt` if `e` and the policy is `birthplaceLongitude`;
  - otherwise, for a single solution, `iana-zoneLmt` if `e` (policy `zoneLmt`), else `iana`;
  - otherwise, for a chosen candidate, `iana-choice`.
- Correction (E4b): the era of a gap candidate used to be taken at `wall − o`. In a gap at the end of an LMT era that
  instant lies on the other side of the transition, so a birthplace-LMT candidate was labelled `iana-choice` and the
  zone candidate `birthplaceLmt`.
- New optional field `TimeResolution.meanTime`, present if and only if `seg.kind = "meanTime"` and `seg.territoryLegal`
  is no (owner ruling 3: the zone's mean-time line was not the clock there):
  `{abbr: seg.abbr, zoneOffsetMinutes: zo, birthplaceLmtMinutes: b, applied, legalId}`, where `applied` is
  `"birthplaceLmt"` if `e` and the policy is `birthplaceLongitude`, else `"zone"`, and `legalId` is `seg.legal`'s id
  (`"FR-1891"`, `"IE-1880"`) or `null` (also `null` inside an LM-10 territory that excludes the row's legal time).
- `e`, `seg` and `meanTime` are taken at the birthplace: `segmentAt(z, ue, geo)` with `geo = (φ, λ)`.
- An unresolved result (`ambiguous` or `nonexistent` without a choice) has no `meanTime` and none of LM-8 items 1–4.
  It carries LM-10's unresolved note (LM-8 item 5; fix round 3), read from the record of each candidate on its own side,
  as above: `ue = wall − c` for an overlap candidate `c`, `T − 1 ms` or `T` for a gap candidate. The records give the
  territory and the line; the territory's legal time is read at the wall time (LM-10 `G`, fix round 4), not at `ue`.
- LM-7 and LM-8 apply to `timeMode = "zone"`. `fixedOffset` and `lmt` consult no zone. `ishtakala` uses
  `effectiveOffsetFn` and `isLmtEra` for its echo only (§4.1.1 IK-8): no `meanTime` and none of the LM-8 notes, except
  that an echo on a territory's legal clock carries its own info `TIME_TERRITORY_LEGAL_TIME` (IK-8, owner ruling 3).

**LM-8. Notes and warnings.** They follow the §4.3 gap or overlap warning, in this order (full order: §4.7 ZR-5).
`F(m)` formats minutes as the §4.3 messages do: the sign `+`, or `−` (U+2212) when `m < 0`, then `hh:mm` (two-digit
hours and minutes), then `:ss` only when the seconds are not 0, from `Sec = floor(|m|·60 + 0.5)`: `+05:30`,
`−00:25:21`, `+12:32:56`. Every offset an engine message writes is `F` (§4.3, LM-8, LM-10, ZR-2, ZR-3, IK-8,
unknown-time UT-9), with `UTC` before it and no space where the message names UTC (`UTC+05:30`); the one
implementation is `formatUtcOffsetBody` (src/shared/format.ts), and its oracle twin `timeinput.format_offset`.
Changed 2026-12-09 (engine cohesion pass): `F` wrote unpadded hours (`+5:30`, `−0:25:21`), and ZR-2 and ZR-3 wrote
`UTC +5:30` with a space, while the chart header beside every message writes `UTC+05:30` (DESIGN §4, display
model/time `formatOffset`): the same offset read two ways on one screen (the unknown-time banner over the header,
the notes beside it). Offsets in this spec's prose, tables, zdump quotations and dated "before" records keep the
tzdb notation `h:mm`; the message templates and their current examples use `F`. Vectors: every message of
test/fixtures/external/E4b.json, E4c.json and E15.json (its `beforeRuling3`, `beforeRuling3Fix` and `beforeFix`
records are unchanged; `beforeRuling8`, an assertion of oracle/tools/e4b_territory.py, follows `F`). `<tz>` is `place.tz` as entered. Every entry has
`source: "astro-core §4.4"`.
1. `e` and policy `birthplaceLongitude`: `TIME_LMT_BIRTHPLACE` (info).
   - Message: `Local Mean Time of birthplace used (F(o)) instead of the zone's <A> (F(zo))`, where `<A>` is
     `seg.abbr` (`LMT` for an LMT line; `GMT` for Europe/London's line inside Ireland before 1880-08-02, LM-3 step 6).
     For a true LMT line this is the pre-E4b message, except that `zo` is now the offset at `ue`, not the 1600 offset.
   - A `-00` line (fix round 1): `Local Mean Time of birthplace used (F(o)): tzdb gives no local time ("-00") for <tz>
     before <N>`, where `<N>` is the `NO_LOCAL_TIME` end of `runtimeZoneOf(z)` as `YYYY-MM-DD`. Before the fix it
     said `instead of the zone's LMT (+0:00)`, which named a placeholder as a mean time.
   - `data: {offsetMinutes: o, zoneLmtMinutes: zo, zoneAbbr: <A>}` (for `-00`: `zoneLmtMinutes: 0`, `zoneAbbr: "-00"`).
2. `e` and policy `zoneLmt`: `TIME_LMT_ZONE` (info).
   - Message for an LMT line: `Zone Local Mean Time F(o) used (reference city of <tz>, not the birthplace)`
     (unchanged). For a city mean time: `Zone <abbr> F(o) used (a city's mean time kept by <tz>, not the
     birthplace's)`. For a `-00` line: `Zone placeholder offset F(o) used: tzdb gives no local time ("-00") for <tz>
     before <N>; the birthplace's mean time is not used`. For a territory's pre-legal line (LM-3 step 6; fix round 2):
     `Zone <abbr> F(o) used (the offset <tz> gives, not the birthplace's mean time)`.
   - `data: {offsetMinutes: o, zoneAbbr: <A>}`.
3. `seg.kind = "meanTime"` and `seg.legal` is set: `TIME_LEGAL_MEAN_TIME` (info; new code in `types/time`).
   - Message: `<Name> (<abbr> F(zo)) used: the legal time of <territory> from <start> to <end> (<act>). Birthplace
     mean time would be F(b).`
   - FR-1891: `Paris Mean Time`, `France and Algeria`, `1891-03-16`, `1911-03-11`, `law of 14 March 1891`.
     IE-1880: `Dublin Mean Time`, `Ireland`, `1880-08-02`, `1916-10-01`, `Statutes (Definition of Time) Act 1880`.
   - `data: {legalId, abbr, offsetMinutes: zo, birthplaceLmtMinutes: b}`.
4. `seg.kind = "meanTime"`, `seg.legal` is none, `|zo − b| ≥ 0.5` min, `TIME_INDIA_HISTORICAL` (§4.5) is not raised
   in the same resolution, and the birthplace is not `inside` an LM-10 territory (whose note says what the clocks
   kept there): `TIME_ZONE_MEAN_TIME_ALTERNATIVE` (warning).
   - Message when `applied = "birthplaceLmt"`: `Birthplace mean time used (F(b)). <tz> then kept <abbr> (F(zo)), a
     city's mean time not verified as the legal time. If the birth record used <abbr>, enter F(zo) as a fixed
     offset.`
   - Message when `applied = "zone"`: `<abbr> (F(zo)) used, the city mean time that <tz> then kept; it is not
     verified as the legal time. If the birth record used local mean time, enter the birthplace's F(b) as a fixed
     offset.`
   - The messages do not name the city: an `xMT` line need not be the mean time of the zone's own city (Asia/Kolkata
     MMT is Madras time, America/Argentina/Buenos_Aires CMT is Córdoba time).
   - `data: {abbr, zoneOffsetMinutes: zo, birthplaceLmtMinutes: b, applied, differenceSeconds: (zo − b)·60}`.
   - Threshold: 30 s is half the one-minute resolution of a recorded birth time, so a smaller difference cannot
     change the recorded minute. In the city whose mean time the line is, the two readings differ by seconds (Moscow:
     11 s) and the warning stays silent.
   - India: §4.5's alternatives already offer LMT and the Madras, Calcutta and Bombay times, so the same choice is
     not asked twice. With `time.indiaHistoricalWarning = false` this warning appears for Asia/Kolkata, Asia/Dhaka and
     Asia/Colombo city mean times.
5. `TIME_TERRITORY_LEGAL_TIME`: LM-10. It follows item 3 and precedes item 4. An unresolved result carries it too,
   after the §4.3 warning (LM-10 "Unresolved results", fix round 3).
   - A record with `seg.territoryLegal` (owner ruling 3) gets none of items 1–4: `e` is false, and the zone's
     mean-time line (PMT, DMT) was not the clock there. Its only note is item 5, the info of LM-10 "Applied legal
     time", which names the law and offers the zone's own reading.

**LM-9. Where sources disagree, and the choice made.**
1. **Moscow MMT (and other unlisted same-offset lines).** D10 rests on two of three verifiers finding that MMT before
   1919 was not a national time. TZ-EU's only legal reference is the decree that introduced UT-based zones (Decree
   No. 59 of 1919-02-08, in force 1919-07-01). Choice: unlisted, so birthplace LMT stays the default with the MMT
   reading offered.
2. **Rome RMT.** IT-1866 shows the adoption spread over twenty years, and for Milan it says public clocks showed Rome
   time from 1866-12-12, so the RMT reading is the likely one there. Choice: gated; the LM-8 warning offers RMT.
3. **Argentina CMT.** AR-1894 (1894-08-01 and 1894-09-25) and TZ-SAM (1894-10-31) disagree on the date. Choice:
   gated. Only America/Argentina/Cordoba has the same offset as its LMT line, so the other Argentine zones keep CMT
   (as before) with the warning.
4. **Start of Algerian PMT.** FR-1891 gives the day, not the hour. TZ-MAIN switches Algiers at 00:00 of its own LMT
   and Paris at 00:00 PMT. Choice: TZ-MAIN's bounds.
5. **Lisbon MT 1884–1912** (rows #83 and #5). TZ-MAIN writes FORMAT `LMT` although its comment says "Lisbon MT",
   and TZ-EU cites the 1911 decree that "made legal time throughout Portugal and her possessions" Greenwich-based,
   but no act that made Lisbon MT the legal time before it. Choice: city mean time (LM-2), not in `LEGAL`. The
   applied offsets do not change (Portugal: birthplace LMT; São Tomé: Lisbon MT, as before), and the LM-8 warning
   now offers the other reading.
6. **Northern Ireland.** GN gives every Northern Irish place the zone Europe/London (LMT −0:01:15 until 1847-12-01,
   then GMT). LM-10's `IRELAND` territory covers births in Ireland under Europe/London, `GB`, `GB-Eire` or the
   backzone name Europe/Belfast.
   - 1880-08-02 to 1916-10-01 (fix round 1). IE-1880 made DMT the legal time of all Ireland. A warning offers DMT (or
     Irish summer time in 1916). Choice: the zone's GMT stays applied, because no zone line gives DMT there and
     applying it would be a new kind of offset source; the owner's ruling on applying it is requested.
     **Ruled 2026-12-08 (owner ruling 3):** DMT, and Irish summer time from 1916-05-21, is applied by default under
     either policy, with the new offset source `territoryLegal`, and an info note offers Great Britain's time (LM-10
     "Applied legal time"; E4b-R3-01 … -11, -25). From ruling R8 the period begins at each birthplace at 00:00 of
     1880-08-02 on its own mean time (the last bullet of this item).
   - 1847-12-01 to 1880-08-02 (fix round 2). Before the Act Ireland kept no GMT: TZ-MAIN ends Europe/Dublin's LMT line
     on 1880-08-02, TZ-BZ gives Europe/Belfast "-0:23:40 - LMT 1880 Aug 2", and TZ-EU says of London's 1847-12-01 that
     "we condense this complicated story into a single transition date for London" while "We don't know as much about
     Dublin, so we use 1880-08-02, the legal transition time". Before fix round 2 these births silently got GMT
     (Belfast 1860, 1870, Derry 1875: +0:00 with no note), and the wall times at Belfast from 1847-11-30 23:37:32 to
     1847-12-01 00:01:15 were reported as a gap, a clock change that did not happen there. Choice: London's GMT line is
     read as the LMT era inside Ireland (LM-3 step 6), so the default applies the birthplace's mean time (Belfast
     −0:23:42.098 at GN's 5.92541° W; TZ-BZ's Belfast LMT is −0:23:40) with an LM-10 info note; under `zoneLmt` GMT is
     kept and the note offers the birthplace's mean time. Whether a given record of 1847–1880 used the birthplace's own
     mean time or Dublin's is not known; recorded in §11. (From ruling R8 this period ends at the birthplace's own
     `From`, 00:00 of 1880-08-02 on its mean time.)
   - Between the two readings the birthplace clock changes at 1880-08-02 00:25:21Z from its own mean time to GMT (LM-10
     "Junctions"). Recorded in §11. (Superseded by ruling 3, then ruling R8: the change is from the birthplace's mean
     time to DMT, at the birthplace's `From`.)
   - Fix round 3: that gap is reported as a change of the readings applied, not of London's clocks, and the unresolved
     result already offers DMT, before the choice (LM-10 "Unresolved results"). Applying DMT, which needs the owner's
     ruling (§11 item 20), would remove the gap. Ruling 3 applies it: the 1880-08-02 change is now Ireland's own, from
     local mean time to DMT, an overlap (Belfast: 1 min 38.902 s, E4b-R3-10), and the gap is gone (E4b-LM10-15 now
     resolves on DMT). Ruling R8 moves that change to the birthplace's own midnight (the last bullet of this item):
     Belfast's overlap is now the wall times 1880-08-01 23:58:21.099 … 23:59:59.999 (E4b-R8-01), and E4b-R3-10
     (00:00:30) resolves on DMT.
   - Fix round 4: Dublin time is read at the wall time (LM-10 `G`). On 1916-05-21 Great Britain's and Ireland's
     summer times both began at 02:00 local time (TZ-MAIN: London 02:00Z, Dublin 02:25:21Z), so at an Irish birthplace
     under Europe/London the wall times 02:00 … 02:59:59 did not occur in Dublin time either. The note said "−0:25:21 at
     this local time" (Dublin's offset at London's transition) and offered it, which gives an instant at which Irish
     clocks read 03:25 or later; it now says that the time did not occur in Dublin time and offers both readings.
   - The instant DMT began (orchestrator ruling R8, 2026-12-08). Both territories start at 00:00 of the birthplace's
     mean time on the statutory date, as Alsace-Moselle has since the fix of 2026-12-08 (item 9). IE-1880 is dated
     "[2nd August 1880.]" and names no hour. TZ-BZ starts DMT at Belfast at Belfast's own mean midnight (`Zone
     Europe/Belfast -0:23:40 - LMT 1880 Aug 2`), and TZ-MAIN starts it at Dublin at Dublin's (`Zone Europe/Dublin
     -0:25:21 - LMT 1880 Aug 2`, 00:25:21Z); the rule reads both the same way for every Irish birthplace, under
     Europe/London's names and under Europe/Dublin's (last bullet). `From = 1880-08-02T00:00Z − 4λ` (GN coordinates;
     exact, then its first ms): Belfast (5.92541° W) 00:23:42.0984Z, .099Z; Dublin (6.24889° W) 00:24:59.7336Z,
     .734Z; Newry (6.33739° W) 00:25:20.9736Z, .974Z; Derry (7.30934° W) 00:29:14.2416Z, .242Z; Cork (8.47061° W)
     00:33:52.9464Z, .947Z; Galway (9.05095° W) 00:36:12.228Z; Tralee (9.70264° W) 00:38:48.6336Z, .634Z.
     - East of Dublin's meridian (DMT −0:25:21 is behind the birthplace's mean time) the change is an overlap: at
       Belfast the wall times 1880-08-01 23:58:21.099 … 23:59:59.999 occurred twice (E4b-R8-01, 23:59: `ambiguous`
       between −0:23:42 and −0:25:21). DMT reads `From` (00:23:42.0984Z) as 23:58:21.0984, so its first ms,
       00:23:42.099Z, reads 23:58:21.099: the first wall time read twice. Belfast 1880-08-02 00:00:00 itself is read
       once, on DMT (00:25:21Z; on Belfast's mean time it would be `From` itself, which is DMT): E4b-R8-04, `ok`, the
       note offering the birthplace's −0:23:42 and Great Britain's +0:00 as fixed offsets.
     - West of it (DMT ahead) it is a gap: at Derry the wall times 1880-08-02 00:00:00 … 00:03:53.241 did not occur
       (E4b-R8-02, 00:02: `nonexistent`), 00:00:00.000 included (E4b-R8-05): Derry's mean time read 23:59:59.999 at
       00:29:14.241Z, the last ms before `From`.
     - Under `zoneLmt` the clock before `From` is GMT, so at Belfast GMT to DMT repeats 1880-08-01 23:58:21.099 …
       1880-08-02 00:23:42.098 (E4b-R8-03, 00:10: `ambiguous` between +0:00 and −0:25:21). The law's start is the same
       instant under either policy.
     - Changed vectors (each with `beforeRuling8`): E4b-LM10-19, Tralee 1880-08-01 23:50, was a gap at Dublin's
       00:25:21Z and is now `ok` on Tralee's mean time (−0:38:49, before Tralee's `From`) with the pre-legal info;
       E4b-R3-10, Belfast 1880-08-02 00:00:30, was an overlap and is now `ok` on DMT; E4b-LM7-02, Cork 1880-08-01
       23:55 under Europe/Dublin, was a gap at 00:25:21Z and is now `ok` on Cork's mean time (−0:33:53,
       `birthplaceLmt`; last bullet). Until R8 the whole island changed at 00:25:21Z.
     - Europe/Dublin and `Eire` (fix of 2026-12-08 after the orchestrator's review; option (a)). TZ-MAIN `Zone
       Europe/Dublin -0:25:21 - LMT 1880 Aug 2` puts every birthplace under these names on Dublin's start, 00:25:21Z.
       R8 reads the Act the same way for every Irish birthplace, so inside Ireland's ring (LM-10 table) the zone's DMT
       row (#79, LM-T1) starts at the birthplace's `From` (LM-3 step 3, `rowFromAt`), and the LMT era (LM-3 step 5;
       gmtoff −1521 on zdump's LMT and DMT lines alike) is read until then. Outside the ring, and with no birthplace,
       the row starts at 00:25:21Z. The offset source stays the zone's: `iana` with `TIME_LEGAL_MEAN_TIME` IE-1880 on
       DMT, `birthplaceLmt` or `iana-zoneLmt` before `From`. Europe/Dublin is not a territory's zone, so there is no
       `territoryLegal` and no territory note (`territoryAt` is null). Examples (TZ-MAIN `zdump -v Europe/Dublin`,
       GN): Tralee 1880-08-01 23:50 is `ok` on Tralee's mean time (E4b-R8-06); 1880-08-02 00:00:00 and 00:05 did not
       occur (`clocks jumped from 00:00:00 to 00:13:27`, E4b-R8-07, -08); Cork the same with a jump to 00:08:31
       (E4b-R8-09 … -11); Dublin (GN, 0.09° east of Dunsink) under `Eire`, 1880-08-01 23:59:50 occurred twice, at
       −0:25 (its mean time, −0:24:59.7) and −0:25:21 (E4b-R8-13; the overlap is 23:59:38.734 … 23:59:59.999);
       Tralee 00:05 under `zoneLmt` is `ok` on the zone's −0:25:21 (E4b-R8-14). Before this fix (TS and generator)
       the row started at 00:25:21Z at every birthplace: Tralee's gap was the wall times 1880-08-01 23:46:32.367 …
       23:59:59.999 (its mean time to DMT), Dublin's overlap 1880-08-02 00:00:00 … 00:00:21.266. Option (b), leaving
       Europe/Dublin on tzdb's single instant and recording the difference, was not taken: R8 reads the Act for every
       Irish birthplace and names no zone, and under (b) two places a few km apart across today's border (Newry under
       Europe/London, the next town south under Europe/Dublin) would read the same Act at different instants. To be
       confirmed by the orchestrator (recorded in the Review log).
7. **Newfoundland and Labrador 1884–1935.** TZ-MAIN labels America/St_Johns and America/Goose_Bay `NST` from 1884,
   St. John's at its LMT offset; the lines have FORMAT `N%sT` and, for St. John's, a rule name. Fix round 1 adds them
   by LM-2 (b) as rows #111–#113, up to each zone's first NDT; the row bounds come from TZ-MAIN, which the runtime's
   offsets confirm (LM-2 consistency). Choice: St. John's keeps birthplace LMT until 1917-04-08 (same offset as its
   LMT line, unlisted) and now offers NST; Goose Bay keeps NST (another offset) and now offers the birthplace's mean
   time. No act making NST the legal time of Newfoundland was found, so neither row is in `LEGAL` (§11).
8. **Whether Indian records used mean or apparent solar time** stays UNVERIFIED (§11); `fixedOffset` corrects it.
9. **Alsace-Moselle 1871–1918** (fix round 1). FR-1891 made PMT the legal time of "France and Algeria", but from
   1871-05-10 to 1918-11-11 Alsace-Moselle was German (FRANKFURT-1871), and its legal time from 1893-04-01 was CET
   (RG-1893). The runtime gives it Europe/Paris, so before this fix a Strasbourg birth of 1891–1911 got PMT as "the
   legal time". Choice (LM-10): inside the territory PMT is not a legal time, so the default reads the birthplace's
   mean time (LM-5), and from 1893-04-01 German time is offered by a warning, not applied (as item 6; owner's ruling
   requested). **Ruled 2026-12-08 (owner ruling 3):** German time (CET, and German summer time 1916–1918) is applied
   by default from 1893-04-01 00:00 of the birthplace's mean time (fix of 2026-12-08, below) to the end of the
   territory under either policy, with an info note that
   offers the zone's own reading (the birthplace's mean time while PMT is excluded, France's time after it; LM-10
   "Applied legal time"; E4b-R3-12 … -18). Before 1893-04-01 the birthplace's mean time stays (E4b-R3-14). The territory is today's department boundary of Moselle, Bas-Rhin and Haut-Rhin (OSM); the
   1871–1918 frontier is known to differ from it in places, which were not surveyed (UNVERIFIED, §11), so within
   3 km of the line the note is conditional and France's reading stays. The instant at which clocks in Alsace-Moselle
   returned to French time after the Armistice is not known (French troops entered from 17 November 1918; the
   restitution dates from the Armistice, Treaty of Versailles art. 51). Choice: the territory ends at the Armistice,
   1918-11-11 11:00 Paris time (11:00Z). Recorded in §11.
   - Owner ruling 3 asks for the date France restored its time there, from a cited source. None of the sources at
     hand settles it: the cached TZ-EU, TZ-MAIN and TZ-BZ (2026f) have no Alsace-Moselle line or comment, and
     Versailles art. 51 dates the return of the territory, not of its clocks. So the bound stays the armistice
     transition that tzdb itself assumes for occupied Belgium, the nearest documented case: TZ-EU `Zone
     Europe/Brussels … 1:00 C-Eur CE%sT 1918 Nov 11 11:00u`, with the comment "Assume Brussels switched to WET in
     1918 when the armistice took effect." (`zdump -v Europe/Brussels`: `Mon Nov 11 10:59:59 1918 UT = Mon Nov 11
     11:59:59 1918 CET`, then `Mon Nov 11 11:00:00 1918 UT = Mon Nov 11 11:00:00 1918 WET`). Like tzdb's Brussels
     date it is an assumption (§11 item 19 (b)). At that instant the applied clock goes from German time (+1:00) to
     France's WET (+0:00), so at Strasbourg the wall times 1918-11-11 11:00:00 … 11:59:59 occurred twice (E4b-R3-18).
   - Luxembourg (recorded 2026-12-08). TZ-BZ has a later date nearby: `Zone Europe/Luxembourg 0:24:36 - LMT 1904 Jun`,
     `1:00 Lux CE%sT 1918 Nov 25`, `0:00 Lux WE%sT 1929 Oct 6 2:00s`, under the comment "Whitman disagrees with most
     of these dates in minor ways; go with Shanks & Pottenger." Compiled with `zic` (those lines and the `Lux`,
     `Belgium`, `C-Eur` and `EU` rules they use) and listed with `zdump -v`: `Sun Nov 24 22:59:59 1918 UT = Sun Nov 24
     23:59:59 1918 CET`, then `Sun Nov 24 23:00:00 1918 UT = Sun Nov 24 23:00:00 1918 WET`, 13 d 12 h after the
     Armistice. The Armistice instant is kept. Luxembourg was a neutral state under German occupation, not part of the
     German Empire, so its date says when its own clocks changed, not Alsace-Moselle's. It is backzone data, which
     tzdb calls less reliable, taken from one compilation that another (Whitman) disputes in its dates. Adopting it
     would replace one unsourced assumption with another. It does show that the true instant may be up to about two
     weeks after the Armistice (§11 item 19 (b)).
   - At the end of PMT (1911-03-10T23:50:39Z) the readings applied inside the territory change from the birthplace's
     mean time to France's WET, an overlap of the birthplace clock (Strasbourg: 31 minutes), while Alsace kept German
     time (LM-10 "Junctions"). From fix round 3 the unresolved result offers German time before the choice (LM-10
     "Unresolved results"), and the message says the overlap is one of the readings.
   - Fix round 4: fix round 3 said so only from 1911-03-11 00:00:00. For the wall times 1911-03-10 23:50:39 … 23:59:59
     Paris's own overlap (PMT, then WET) also applies, and the message stayed §4.3's: "occurred twice in Europe/Paris"
     with the candidates +0:30:59 or +0:00, an offset Paris never had, and nothing about Alsace's clocks. A result whose
     candidates are not the zone's own is now a junction (LM-10 "Junctions"): the message names the readings, Paris's
     own +0:09:21 and +0:00, and the German time Alsace kept.
   - The instant German time began (owner ruling 3, fix of 2026-12-08). RG-1893 makes German time the legal time
     "with 1 April 1893" and names no hour, and no cached source says how the clocks of Alsace-Moselle were set that
     night. The ruling's first implementation took 1893-04-01 00:00 CET (1893-03-31T23:00Z), uncited. The rule now
     follows tzdb's reading of the same law for Germany. TZ-MAIN `Zone Europe/Berlin 0:53:28 - LMT 1893 Apr` (and
     `Europe/Kaliningrad 1:22:00 - LMT 1893 Apr`, `Europe/Vienna 1:05:21 - LMT 1893 Apr`) ends LMT at 00:00 of 1 April
     on the outgoing clock: a zic UNTIL without a time is 00:00 of the line in force (`zdump -v Europe/Berlin`: `Fri
     Mar 31 23:06:31 1893 UT = Fri Mar 31 23:59:59 1893 LMT`, then `Fri Mar 31 23:06:32 1893 UT = Sat Apr 1 00:06:32
     1893 CET`). Before German time a birthplace in Alsace-Moselle kept its own mean time (PMT excluded, LM-10).
   - So German time begins at 1893-04-01 00:00 of the birthplace's mean time: `From = 1893-04-01T00:00Z − 4λ` (λ in
     degrees east). The law's start is an instant, so the rule is the same under either `lmtPolicy`; the policy names
     only the clock read before it. Under `zoneLmt` that clock is PMT, which reads 23:39:55 at Colmar's switch. The
     first ms of German time is the first integer ms at or after `From`:
     - Strasbourg (7.74553° E): 1893-03-31T23:29:01.073Z;
     - Colmar (7.35584° E): 23:30:34.599Z;
     - Mulhouse (7.32866° E): 23:30:41.122Z;
     - Metz (6.17269° E): 23:35:18.555Z.
   - The birthplace clock then goes from 1893-03-31 23:59:59.999 to 1893-04-01 00:29:01.073 at Strasbourg, so the
     wall times 1893-04-01 00:00:00 … 00:29:01 did not occur. That gap is E4b-R3-26 (Colmar 00:15). Colmar
     1893-03-31 23:45 (E4b-R3-16) and Strasbourg 23:50 (E4b-LM10-27) are again on the birthplace's mean time.
   - TZ-EU's note on Italy's law of 1893-08-10 does not apply here. That law took effect at "the instant at which,
     according to the time specified in the 1st article, the 1st of November 1893 will begin", so its switch is at
     the new time's midnight (`RMT 1893 Oct 31 23:00u`). It is another country's statute.
   - Ireland (orchestrator ruling R8, 2026-12-08): DMT too begins at 00:00 of the birthplace's mean time on its
     statutory date, 1880-08-02 (item 6, last bullet). Until R8 Ireland kept one instant for the island,
     1880-08-02T00:25:21Z, 00:00 Dublin mean time (TZ-MAIN `Zone Europe/Dublin -0:25:21 - LMT 1880 Aug 2`), while TZ-BZ
     starts DMT at Belfast at Belfast's own mean midnight (`Zone Europe/Belfast -0:23:40 - LMT 1880 Aug 2`, 00:23:40Z on
     its −0:23:40), and §11 item 19 (f) held the difference open. R8 closes it.
10. **Plan-final's clarification of D10 against LM-5** (fix round 1). The clarification defines "same-offset" as "a
    tzdb segment whose offset is a constant mean-solar offset (not a multiple of 15 min) and whose abbreviation is not
    `LMT`". Read literally, a different-offset city mean time such as Asia/Kolkata MMT (+5:21:10, 1870–1906) is then
    "same-offset", so D10's default (birthplace LMT, the other reading offered) would apply to Mumbai 1880, giving
    +4:51:31.8. LM-5 keeps the zone's MMT there (+5:21:10), as ORC-T6 and ORC-T7 require, and offers the
    birthplace's mean time. Choice: LM-5 unchanged (the North-Star oracle values hold); the owner's ruling is
    requested. A ruling for the literal reading would change the default offset of every different-offset row of
    LM-T1 (for example Mumbai 1880 by −29:38, Izmir 1900 by −8:23). **Ruled 2026-12-08 (owner ruling 3):** "The
    plan-final D10 'same-offset' reading stays as LM-5 implements it."
11. **Later `-00` lines** (fix round 1; LM-3). Antarctica/Davis 1964–1969, Antarctica/Macquarie 1919–1948 and
    Antarctica/Vostok 1994 are station closures that TZ-MAIN marks `-00` after other lines. Choice: read as `other`,
    so the placeholder 0 applies with no note; a birth at a closed station is not a realistic input.
12. **Stockholm SET 1879–1900** (fix round 1). Plan-final E4b's test "Stockholm 1890 → +1:00:14" needs the backzone
    history, which the runtime does not give (Europe/Stockholm is Europe/Berlin before 1970). Choice: deferred with
    plan E4a; §4.7 ZR-2 now raises a warning that offers SET (`BACKZONE_LEGAL`). Vector E4b-ZR2-11 keeps
    `e4aExpected: "+1:00:14"`.

**LM-10. Territories whose legal time was not their zone's** (fix round 1; new code `TIME_TERRITORY_LEGAL_TIME` in
`types/time`). A zone gives one history for its whole area; where part of that area kept another legal time, the
birthplace decides. Table `TERRITORIES`:

| Id | Zone (`runtimeZoneOf`) | Period (UTC, half-open) | Excludes | Legal time `g(u)` | From | Before From, inside | Area | Band |
|---|---|---|---|---|---|---|---|---|
| `ALSACE-MOSELLE` | Europe/Paris | 1871-05-10T00:00Z … 1918-11-11T11:00Z (FRANKFURT-1871, the Armistice) | FR-1891 | `60 + max(0, off(Europe/Berlin, u) − 60)`: CET (RG-1893) with German summer time 1916–1918 | 1893-04-01 00:00 of the birthplace's mean time, `1893-04-01T00:00Z − 4λ` (Strasbourg 1893-03-31T23:29:01.073Z; tzdb's reading of RG-1893, LM-9 item 9) | the zone's lines: Paris LMT, then PMT, which the exclusion puts in the LMT era | the departments Moselle, Bas-Rhin, Haut-Rhin (OSM) | 3 km |
| `IRELAND` | Europe/London | 1847-12-01T00:01:15Z … 1916-10-01T02:25:21Z (from `lmtLineEnd(Europe/London)`, fix round 2; to TZ-MAIN Dublin's end of IST 1916) | none | `off(Europe/Dublin, u)`: DMT, and Irish summer time from 1916-05-21 | 1880-08-02 00:00 of the birthplace's mean time, `1880-08-02T00:00Z − 4λ` (IE-1880; orchestrator ruling R8, as TZ-BZ starts Europe/Belfast; Belfast 00:23:42.0984Z, LM-9 item 6; until R8 Dublin's 1880-08-02T00:25:21Z for the island, TZ-MAIN Dublin's end of LMT) | pre-legal line `GMT`, offset 0 (LM-3 step 6): the birthplace kept its own mean time (TZ-MAIN Europe/Dublin, TZ-BZ Europe/Belfast: LMT until 1880-08-02) | the island of Ireland with Rathlin and the coastal islands, against Great Britain and Man | none (sea) |

From owner ruling 3 (2026-12-08) the legal time `g` is the clock at an `inside` birthplace from `From` to `Until`, under
either policy ("Applied legal time", the last part of this rule). The notes below up to it ("The readings `G`" …
"Unresolved results") now concern the records that are not on that clock: the border band, the times before `From`,
and the records after `Until` whose note takes the territory (Ireland, "The territory of a note").

- Geometry. Alsace-Moselle's ring is the border line `L` (the French-facing boundary of the three departments, from
  the Luxembourg tripoint at 5.8918479° E 49.4956979° N to the Swiss border at 7.1302577° E 47.5029465° N; 106
  vertices, OSM-derived, simplified) closed east of the Rhine through (7.1302577, 47), (9.5, 47), (9.5, 50.5),
  (5.8918479, 50.5). Only births in its zone are tested against it. Ireland's ring is the 8-vertex polygon
  (−11, 51.2), (−5.7, 51.2), (−5.7, 53.9), (−5.3, 54.2), (−5.35, 54.8), (−5.9, 55.15), (−6.3, 55.45), (−11, 55.45),
  which leaves out Man, Kintyre and the Rhins of Galloway. Inside = even-odd ray test in degrees. Distance to `L`
  = the least distance to its segments in the equirectangular plane at the birthplace's latitude, with
  1° = 6371.0088·π/180 km.
- `territoryAt(z, u, geo)`: the entry whose zone is `runtimeZoneOf(z)` and whose period holds `u`; `position =
  "border"` if the birthplace is within the band of `L` (either side), else `"inside"` if it is in the ring, else none.
- Validation (tested, GN `cities15000`): all 692 French places are `inside` exactly when their department is 57, 67
  or 68, and none is in the band (nearest: Hayange 4.6 km, Pont-à-Mousson 6.3 km); all 910 places of GB, IE and IM
  are `inside` Ireland exactly when they are in IE or Northern Ireland (GB admin1 `NIR`), in 1870 and in 1900 (fix
  round 2), and every Northern Irish place among them carries Europe/London.
- Effect on the line (LM-3 step 3): `inside` a territory that excludes a `LEGAL` entry, that entry is not the row's
  legal time. Paris PMT then has the LMT-line offset and no legal status, so it is in the LMT era (LM-5): the default
  reads the birthplace's mean time, `meanTime.legalId` is null, and no `TIME_LEGAL_MEAN_TIME` is raised. In the band
  the row keeps its legal time.
- The readings `G` of the wall time on the territory's legal clock (fix round 4). With `t` the entry and `w` the wall
  time as entered, `G` is read at `w`, not at a record's instant: the offsets `x` with `g(w − x) = x`, where `g` is
  defined from `From` to `Until` only, except that `IRELAND`'s is read on past `Until` (fix round 6, below).
  - **one** reading `g`; **twice**, `g₁` and then `g₂` (an overlap of the legal clock, `g₁ > g₂`); **none**, when `w`
    falls in a gap of the legal clock: `g` changes from `g_b` to `g_a > g_b` at an instant `T` of the period with
    `T + g_b ≤ w < T + g_a` (`<A>` and `<B>` are the clock readings `T + g_b` and `T + g_a`, written as in §4.3);
    `T` is exact, and is not an integer ms where a legal time starts at the birthplace's mean midnight (`legalFromAt`;
    Derry 1880-08-02T00:29:14.2416Z), so the gap's first wall time is 00:00:00.000 (E4b-R8-05). Fix of 2026-12-08:
    `clockReadingsAt` located `T` at its first integer ms `T'` and tested `T' + g_b ≤ w`, which dropped that first
    wall time; it now tests `T' − 1 ms + g_b < w`, which no wall time with a reading passes. The same holds for `H`
    and for the birthplace clock's own gaps;
    otherwise **outside**: the legal time does not cover `w` (before `From` on the legal clock, for example
    Strasbourg 1893-03-31 23:50, when German clocks did not yet read German legal time).
  - `<G>` = `F(g) at this local time` (one), `this local time occurred twice in <T>, at F(g₁) and then at F(g₂)`
    (twice), `this local time did not occur in <T> (its clocks jumped from <A> to <B>)` (none). For an applied offset
    `o`, the offered set `X(o)` is the readings `x` with `|o − x| ≥ 0.5` min (one or twice), or the sides of `{g_b,
    g_a}` with `|o − x| ≥ 0.5` min (none; fix of 2026-12-08: a side equal to `o` was offered too);
    `<X>` writes it `F(x)` or `F(x₁) or F(x₂)`. `G` matches `o` when `X(o)` is empty, that is when `G` is one reading
    within 0.5 min of `o` (fix round 5: a wall time read twice no longer matches when `o` is one of its readings; the
    other is offered).
  - `<W>` and `<M>` (fix round 5) say which reading `o` is when `G` is twice and `o` is within 0.5 min of exactly one
    of them: `<W>` = `: the first of the two` or `: the second of the two`, `<M>` = ` and meant the second` or
    ` and meant the first` (the other one). Both are empty otherwise.
  - Why: before fix round 4 the note read `g(ue)`, the legal time at the record's instant. Where the legal clock
    changed between `w − g` and `ue`, the note named an offset at which the territory's clocks never showed `w`, and
    entering it gave another instant. At Belfast on 1916-05-21 02:30 (Europe/London's gap) it said "−0:25:21 at this
    local time", but Dublin's clocks also jumped from 02:00 to 03:00 that night (TZ-MAIN Europe/Dublin `zdump -v`:
    `Sun May 21 02:25:20 1916 UT = Sun May 21 01:59:59 1916 DMT`, then `02:25:21 UT = 03:00:00 IST`), so entering
    −0:25:21 gave 02:55:21Z, when Irish clocks read 03:30 IST.
- The legal clock across `Until` (fix round 6). `IRELAND`'s period ends at a change of Irish clocks: Europe/Dublin
  went from IST (+0:34:39) to GMT at 1916-10-01T02:25:21Z (TZ-MAIN `zdump -v Europe/Dublin`: `Sun Oct  1 02:25:20
  1916 UT = Sun Oct  1 02:59:59 1916 IST isdst=1 gmtoff=2079`, then `Sun Oct  1 02:25:21 1916 UT = Sun Oct  1 02:25:21
  1916 GMT isdst=0 gmtoff=0`), and from then on its line is GMT with Great Britain's rules (`0:00 GB-Eire %s`), the
  zone's own time. So its `g` is read on past `Until`: `g(u) = off(Europe/Dublin, u)` for every `u` from `From`. The
  wall times 1916-10-01 02:25:21 … 02:59:59 then occurred twice in Dublin time, at +0:34:39 and then at +0:00.
  `ALSACE-MOSELLE`'s period ends at the Armistice, not at a change of Alsace's clocks (when they went to French time
  is not known, §11 item 19 (b)), so its `g` stays undefined from `Until`.
  - The territory of a note. The notes below take a record's territory from `territoryAt(z, ue, geo)`. When that is
    none, they take an entry whose `g` is read past `Until` (Ireland) when, for a reading `x` of its `G` (one or
    twice), `territoryAt(z, w − x, geo)` returns it: the territory's clocks read the wall time inside its period. The
    record's line (LM-3, LM-5, LM-7) still reads `territoryAt` at `ue`; only the note's territory changes. A gap of
    `g` cannot be the reading here: Dublin's next change after `Until` is 1917-04-08 (TZ-MAIN), far beyond the
    ±36 h in which `G` is read.
  - Why: with `g` cut at `Until`, Belfast 1916-10-01 02:40 (Europe/London's overlap, BST until 02:00Z, then GMT)
    had `G` one reading, +0:34:39, though Irish clocks read 02:40 at 02:05:21Z (+0:34:39) and again at 02:40Z
    (+0:00). The record of the later candidate (02:40Z, +0:00) is after `Until`, so it had no territory: with
    `ambiguityResolution = "later"` or `offsetChoice` +0:00 the time was resolved on Great Britain's clock with only
    the §4.3 warning and no word that Irish clocks also read it twice, against §4.3's rule; with +1:00 the note offered
    +0:34:39 alone. Fix round 6 then gave (vector E4b-LM10-30; dated text, the vector's `beforeRuling3` records, from
    before owner ruling 3 applied Dublin time and LM-8 `F` padded the hours), with +0:00: `Ireland's legal time …
    (Statutes (Definition of Time) Act 1880; summer time from 1916-05-21): this local time occurred twice in Dublin
    time, at +0:34:39 and then at +0:00. +0:00 was used, the offset Europe/London gives (Great Britain's time): the
    second of the two. If the birth record used Dublin time and meant the first, enter +0:34:39 as a fixed offset.`;
    with +1:00 both readings were offered (`… +1:00 was used, the offset Europe/London gives (Great Britain's time). If
    the birth record used Dublin time, enter +0:34:39 or +0:00 as a fixed offset.`); unresolved, `… If the birth
    record used Dublin time, enter +0:34:39 as a fixed offset or choose +0:00.` (rule 1 below). E4b-LM10-21 (02:30,
    unresolved) changed the same way. Since ruling 3 the candidates are Dublin time's +00:34:39 and the zone's +00:00,
    and the notes read ("Applied legal time" below, F6-2): unresolved, `… this local time occurred twice in Dublin
    time, at +00:34:39 and then at +00:00. If the birth record used Great Britain's time (which read this local time
    twice, at +01:00 and then at +00:00), enter +01:00 as a fixed offset or choose +00:00.`; with +00:00 chosen, `…
    +00:00 was used, the offset Europe/London gives (Great Britain's time): the second of the two. If the birth record
    used Dublin time and meant the first, choose +00:34:39.`
- Note (after LM-8 item 3, before item 4; `source: "astro-core §4.4"`). With `t` the entry (the territory of a note,
  above), `G` as above, `b = bLmt`, `o` the applied offset:
  - `inside`, `G` not outside and not matching `o`: warning `<S>: <G>. F(o) was used, <U><W>. If the birth record used
    <T><M>, enter <X> as a fixed offset.`
  - `inside`, `G` outside, the excluded row in force (Alsace-Moselle 1891-03-16 … 1893-04-01): info `<P>`.
  - `inside`, `G` outside, a pre-legal line in force (LM-3 step 6; Ireland 1847-12-01 … 1880-08-02; fix round 2):
    info `<P>` when the birthplace's mean time was applied; under `zoneLmt`, when `|o − b| ≥ 0.5`, warning `<P> F(o)
    was used, the offset <tz> gives (<Z>). If the birth record used local mean time, enter the birthplace's F(b) as a
    fixed offset.`
  - `border`, `G` not outside and not matching `o`: warning `The birthplace is within 3 km of the border of <name>.
    <S>: <G>. F(o) was used, <U><W>. If the birthplace was in <name> and the birth record used <T><M>, enter <X> as a
    fixed offset.`
  - `border`, `G` outside, the excluded row in force, `|o − b| ≥ 0.5`: warning `The birthplace is within 3 km of the
    border of <name>. <P> If the birthplace was in <name> and the birth record used local mean time, enter the
    birthplace's F(b) as a fixed offset.`
  - Otherwise none (before 1891-03-16 both sides kept local mean time).
  - Fix round 5 (vectors E4b-LM10-28, -29): German summer time ended at 1916-09-30T23:00Z (TZ-MAIN Europe/Berlin
    `zdump -v`: `Sat Sep 30 22:59:59 1916 UT = Sun Oct  1 00:59:59 1916 CEST`, then `23:00:00 UT = Sun Oct  1 00:00:00
    1916 CET`), so 00:30 on 1916-10-01 occurred twice in Alsace, at
    22:30Z (+2:00) and at 23:30Z (+1:00). Paris's clock (WEST until 1916-10-01T23:00Z) read it once, at +1:00, German
    time's second reading, and the note was not raised: the time was resolved on France's clock with no word that the
    clock the record probably used read it twice, against §4.3's rule that an ambiguous time is never resolved
    silently. Fix round 5 then gave (dated text, the vectors' `beforeRuling3` records): `… this local time occurred
    twice in German time, at +2:00 and then at +1:00. +1:00 was used, the offset Europe/Paris gives (France's time):
    the second of the two. If the birth record used German time and meant the first, enter +2:00 as a fixed offset.`
    The same at Strasbourg 1917-09-17 02:30 and Colmar 1918-09-16 02:15. Since owner ruling 3 German time is the clock
    applied `inside`, both German readings are the candidates, and the note reads `… this local time occurred twice in
    German time, at +02:00 and then at +01:00. If the birth record used France's time, choose +01:00.` (§11 item 19
    (e)). Fix round 5's form is now the `border` note, where France's clock is applied: `… at +02:00 and then at +01:00.
    +01:00 was used, the offset Europe/Paris gives (France's time): the second of the two. If the birthplace was in
    Alsace-Moselle and the birth record used German time and meant the first, enter +02:00 as a fixed offset.`
  - Fix round 4: `<G>` replaces `F(g) at this instant` (one reading: `F(g) at this local time`). Near a change of
    the legal clock the note can now also fire where `g(ue)` matched `o`, or stay silent where it did not; and at
    the edge of the period `G` can be outside where `g(ue)` was set (Strasbourg 1893-03-31 23:50 under the
    birthplace's mean time: the info `<P>`, no longer an offer of +1:00 for a wall time German clocks never showed in
    German legal time).
  - `<U>` = `the birthplace's mean time` when the applied source is `birthplaceLmt`, followed inside the territory,
    while the excluded row is in force, by `; Paris Mean Time, the legal time of France and Algeria (law of 14 March
    1891), did not apply there`; otherwise `the offset <tz> gives (<Z>)`.
  - Alsace-Moselle: `<S>` = `Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11, and from
    1893-04-01 its legal time was German time (Reich law of 12 March 1893; summer time 1916–1918)`; `<T>` = `German
    time`; `<Z>` = `France's time`; `<P>` = `Alsace-Moselle was part of the German Empire from 1871-05-10 to
    1918-11-11: Paris Mean Time, the legal time of France from 1891-03-16 (law of 14 March 1891), did not apply
    there, and German legal time began only on 1893-04-01.`
  - Ireland: `<S>` = `Ireland's legal time from 1880-08-02 to 1916-10-01 was Dublin Mean Time (Statutes (Definition
    of Time) Act 1880; summer time from 1916-05-21)`; `<T>` = `Dublin time`; `<Z>` = `Great Britain's time`; `<P>` =
    `Until 1880-08-02 Irish places kept local mean time (tzdb: Europe/Dublin, backzone Europe/Belfast), then Dublin
    Mean Time, the legal time of Ireland from that day (Statutes (Definition of Time) Act 1880); the zone's Greenwich
    Mean Time (Great Britain's time from 1847-12-01) was not kept there.` (fix round 2; the tzdb attribution because
    §11 item 16 (b) records what is not known).
  - `data: {territory, position, offsetMinutes: o, legalOffsetMinutes, birthplaceLmtMinutes: b, excludedLegalId}`
    (`"FR-1891"` inside while the excluded row is in force, else null). `legalOffsetMinutes` is `g` when `G` is one
    reading, else null. Fix round 4: when `G` is twice or none, `data` adds `legalReading` (`"twice"` or `"none"`),
    `legalBeforeMinutes` (`g₁` or `g_b`) and `legalAfterMinutes` (`g₂` or `g_a`); the values are primitives, as every
    `ChartWarning.data` value is.
- Not kept under a pin (§4.7 ZR-4), like the other line notes.
- Every caller passes the birthplace (fix round 4). The plan requests of fix rounds 1–2 have landed: iṣṭakāla
  (§4.1.1, `timeInput.ts`), unknown time (`unknownTime.ts`), the panchanga periods (`panchangaPeriods.ts`),
  sensitivity (`sensitivity.ts`) and `civilNoonOffset` pass `place.lat`. The latitude of `effectiveOffsetFn` and the
  birthplace of `isLmtEra` and `segmentAt` are now required parameters (LM-3, LM-5), so a new caller cannot drop the
  territories by leaving them out. `test/regression/chart-zone-lmt.test.ts` checks that every path gives the same
  offset and source: the clock, the unknown-time noon and sunrise records, iṣṭakāla, `civilNoonOffset`, the
  panchanga periods' day start (`clockDay`) and the chart-zone clock labels (`wallLabeller`). Owner ruling 3
  (2026-12-08) adds the legal clock: Strasbourg 1892 (+0:30:58.927, `birthplaceLmt`, before German time) and 1900
  (+1:00, `territoryLegal`), Metz 1917-07-01 (+2:00, `territoryLegal`), Belfast 1870 (−0:23:42.098, `birthplaceLmt`),
  1900 (−0:25:21, `territoryLegal`) and 1916-07-01 (+0:34:39, `territoryLegal`), and outside the territories
  Holyhead 1900 (+0:00, `iana`) and Brest 1900 (+0:09:21, `iana`).
- Example (E4b-LM10-01): Strasbourg (7.74553° E), 1900-06-01 12:00, Europe/Paris: +0:30:58.927 (birthplace; before
  the fix +0:09:21, PMT), with the offer of +1:00. From owner ruling 3: +1:00 (`territoryLegal`), with the info note
  offering the birthplace's +0:30:59.
- Example (E4b-LM10-10, fix round 2): Belfast (−5.92541°), 1870-06-01 12:00, Europe/London: −0:23:42.098 (birthplace;
  TZ-BZ Europe/Belfast LMT −0:23:40; before the fix +0:00 with no note). Unchanged by owner ruling 3 (before
  1880-08-02).
- Junctions (fix round 2). Where the reading applied inside a territory changes and the zone's does not, or not in the
  same way, the birthplace clock has a gap or an overlap of its own, which §4.3 reports like any other:
  - Ireland, 1880-08-02T00:25:21Z: the birthplace's mean time (step 6) ends and GMT (applied with the DMT offer)
    begins. At Belfast the wall times 1880-08-02 00:01:38.902 … 00:25:21 did not occur under these readings
    (E4b-LM10-15). Ireland's clocks changed then from local mean time to DMT (TZ-BZ Belfast: an overlap of 1:41), so
    the gap comes from the GMT reading of 1880–1916; the GMT candidate, once chosen, carries the DMT offer.
  - Alsace-Moselle, 1911-03-10T23:50:39Z (end of PMT): the birthplace's mean time ends and France's WET (applied with
    the German-time offer) begins, so at Strasbourg the wall times 1911-03-10 23:50:39 … 1911-03-11 00:21:37.927
    occurred twice under these readings, while Alsace kept CET (fix round 1 behaviour, now recorded).
  - Messages (fix round 3; fix round 4: the zone's own readings may differ in number or value). A `nonexistent` or
    `ambiguous` result is a junction when a candidate's record (LM-7) is `inside` a territory and the zone's own
    readings of the wall time (§4.2 on `off(z, ·)`, without the LM-5 substitution) are not the candidates: they give
    one offset (fix round 3), two other offsets than the candidates, or none while the result is `ambiguous` or its
    gap has other offsets on either side (fix round 4). The §4.3 warning (same code, severity and source) then reads:
    - gap: `This local time did not occur on <date> under the readings applied here (<R₁> F(offsetBefore) until <A>,
      then <R₂> F(offsetAfter) from <B>); the clocks of <tz> <Zc><K>.`
    - overlap: `This local time occurred twice on <date> under the readings applied here: F(c₁) (<utc₁>), <R₁>, or
      F(c₂) (<utc₂>), <R₂>; the clocks of <tz> <Zc><K>.`
    - `<Zc>` says what the zone's own clocks did: for one offset, `did not change then` (gap) or `showed it once`
      (overlap), as in fix round 3; for two, `showed it twice, at F(z₁) and then at F(z₂)` (`z₁ > z₂`); for none,
      `jumped from <A'> to <B'>`, the zone's own gap as in §4.3.
    - `<date>`, `<A>`, `<B>`, `c`, `<utc>` as in §4.3 (candidates in `candidates` order). For a gap, `<R₁>` is the
      record of `offsetBefore` and `<R₂>` that of `offsetAfter`. `<R>` = `<T>` (`Dublin time`, `German time`) when
      the record is on the territory's legal clock (`territoryLegal`, owner ruling 3), else `the birthplace's mean
      time` when the record is in the LMT era (`e`) under `birthplaceLongitude`, else `the offset <tz> gives`.
    - `<K>` says what the territory's clocks did, from each record's `k`: `k = g` with `<D>` = `<T>` when `g` is set,
      else `k = b` with `<D>` = `local mean time` (before `From` the birthplace kept its own mean time, table above).
      With the two records in UTC order: `, and in <name> the clocks stayed on <D> (F(k))` when `<D>` and `F(k)` are
      the same for both, else `, and in <name> the clocks went from <D₁> (F(k₁)) to <D₂> (F(k₂))`. Empty when a
      record has no territory.
    - A gap or overlap of the zone's own clocks whose offsets are the candidates' keeps the §4.3 message, with the
      unresolved note below.
    - Example (E4b-LM10-24, fix round 4): Strasbourg, 1911-03-10 23:55, Europe/Paris. Paris's own clocks showed it
      twice (PMT, then WET: TZ-MAIN `0:09:21 - PMT 1911 Mar 11`), at +0:09:21 and +0:00; the candidates are the
      birthplace's +0:30:58.927 and +0:00. Before fix round 4 the §4.3 message said `This local time occurred twice
      in Europe/Paris on 1911-03-10: +0:30:59 (1911-03-10T23:24:01.073Z) or +0:00 (…)`, with an offset Paris never
      had and nothing on Alsace's clocks. Fix round 4 (dated text, the vector's `beforeRuling3` record; owner rulings 3
      and 8 then put Alsace-Moselle on German time, and LM-8 `F` pads the offsets of current messages): `This local
      time occurred twice on 1911-03-10 under the readings applied here: +0:30:59 (1911-03-10T23:24:01.073Z), the
      birthplace's mean time, or +0:00 (1911-03-10T23:55:00.000Z), the offset Europe/Paris gives; the clocks of Europe/Paris showed it twice, at +0:09:21 and then at +0:00, and in
      Alsace-Moselle the clocks stayed on German time (+1:00).`
    - Example (E4b-LM10-15; dated fix-round-4 text, the vector's `beforeRuling3` record, before owner rulings 3 and 8
      and LM-8 `F`): `This local time did not occur on 1880-08-02 under the readings applied here (the
      birthplace's mean time −0:23:42 until 00:01:38, then the offset Europe/London gives +0:00 from 00:25:21); the
      clocks of Europe/London did not change then, and in Ireland the clocks went from local mean time (−0:23:42) to
      Dublin time (−0:25:21).` Before fix round 3: `… did not occur in Europe/London on 1880-08-02 (clocks jumped
      from 00:01:38 to 00:25:21)`, a change London's clocks did not make.
  - No third candidate. DMT at Belfast in 1880, or German time at Strasbourg in 1911, is not a candidate: a candidate
    is an offset under which the wall time is self-consistent for the offset function applied (§4.2), and
    `offsetChoice` must name one (§4.3). A third, outside that function, would be a fixed offset under another name.
    The unresolved note offers it as a fixed offset instead.
  If the owner rules that a territory's legal time is applied (LM-9 items 6 and 9, §11 item 20), each junction becomes
  the territory's own clock change (Ireland 1880-08-02: LMT to DMT; Alsace-Moselle 1893-04-01: LMT to CET). The owner
  so ruled on 2026-12-08 (ruling 3); the junctions that remain or appear are listed under "Applied legal time".
- Unresolved results (fix round 3). Before this round an unresolved result had no territory note, so at Strasbourg on
  1911-03-11 00:10 (E4b-LM10-16) German time was offered only after a candidate was chosen. Now an `ambiguous` or
  `nonexistent` result without a choice carries one `TIME_TERRITORY_LEGAL_TIME` (ZR-5 position 8, after the §4.3
  warning; `source: "astro-core §4.4"`). For each candidate `c`, in `candidates` order, take its LM-7 record on its own
  side and its territory hit. With no hit, there is no note. Otherwise, let `<Bd>` = `The birthplace is within 3 km of
  the border of <name>. ` and `<Cd>` = `the birthplace was in <name> and ` when the position is `border`, both empty
  when it is `inside`:
  0. (Owner ruling 3.) A candidate's record is on the territory's legal clock (`territoryLegal`): the info of
     "Applied legal time" below, for no applied offset. Rules 1–3 are then not read.
  1. `G` (above, of the first hit's territory) is not outside: warning `<Bd><S>: <G>. If <Cd>the birth record used
     <T>, <Ch>`, where `<Ch>` = `choose <Xc>.` when every reading `x` of `<X>` has a candidate `c` with `|c − x| < 0.5`
     min (`<Xc>` is `<X>` with each `x` replaced by its candidate's `F(c)`); when `<X>` has two readings and only one
     has such a candidate (fix round 6), the two in reading order, `enter F(x₁) as a fixed offset or choose F(c₂).` or
     `choose F(c₁) or enter F(x₂) as a fixed offset.`; else `enter <X> as a fixed offset.` Before fix round 6 that
     mixed case took the `enter` form for both, asking for a fixed offset that a candidate already gives; no vector
     reached it until Ireland's legal clock was read past `Until` (E4b-LM10-30: Belfast 1916-10-01 02:40, candidates
     +1:00 and +0:00, readings +0:34:39 and +0:00: `… enter +0:34:39 as a fixed offset or choose +0:00.`, the vector's
     dated `beforeRuling3` record; since ruling 3 its candidates are +00:34:39 and +00:00 and the offer is the zone's
     reading, `… enter +01:00 as a fixed offset or choose +00:00.`).
     Fix round 3 read `g` at the first record that had one (`g(ue)`), which at Belfast on 1916-05-21 02:30 said
     "−0:25:21 at this local time" for a wall time that Dublin's clocks skipped (the reason above). Fix round 4 gave
     (dated text, the vector's `beforeRuling3` record): `Ireland's legal time … summer time from 1916-05-21): this local
     time did not occur in Dublin time (its clocks jumped from 02:00:00 to 03:00:00). If the birth record used Dublin
     time, enter −0:25:21 or +0:34:39 as a fixed offset.` (E4b-LM10-25). Since ruling 3 both Dublin offsets are the
     candidates (rule 0) and the zone's readings are offered: `… this local time did not occur in Dublin time (its
     clocks jumped from 02:00:00 to 03:00:00). If the birth record used Great Britain's time (on which this local time
     did not occur: its clocks jumped from 02:00:00 to 03:00:00), enter +00:00 or +01:00 as a fixed offset.` Tested at every change of the birthplace clock in the territory periods at eight birthplaces
     (Strasbourg, Colmar, Mulhouse, Metz, the border point of E4b-LM10-05, Belfast, Tralee, Galway; 45 changes): each
     carries the note, and its readings are self-consistent on the legal clock (`g(w − x) = x` for each reading;
     for none, for neither side).
  2. Else a record for which the resolved note (above, with `o = c`) would offer the birthplace's mean time (a
     pre-legal line under `zoneLmt`, or `border` with the excluded row in force): warning `<Bd><P> If <Cd>the birth
     record used local mean time, <Ch>`, where `<Ch>` = `choose F(c).` when a candidate `c` has `|c − b| < 0.5` min,
     else `enter the birthplace's F(b) as a fixed offset.`
  3. Else a record for which the resolved note would be the info `<P>`: info `<P>`.
  4. Else none.
  - `data: {territory, position, offsetMinutes: null, legalOffsetMinutes, birthplaceLmtMinutes: b, excludedLegalId}`
    plus, when `G` is twice or none, `legalReading`, `legalBeforeMinutes` and `legalAfterMinutes`, as for the
    resolved note: `b` is the first hit record's, and `excludedLegalId` is `"FR-1891"` when a record is `inside` with
    the excluded row in force, else null.
  - Fix round 4, `G` outside: at Tralee on 1880-08-01 23:50 (E4b-LM10-19) the GMT record (at `T`, 00:25:21Z) has a
    `g`, but DMT, the legal time from 1880-08-02 00:00 DMT, never read 23:50 on 08-01, so rule 1 no longer applies
    and rule 3 gives the info `<P>`. From ruling R8 Tralee's DMT begins at 00:00 of Tralee's own mean time
    (00:38:48.634Z). 23:50 on that clock is 00:28:48.634Z, before it, and DMT, ahead of Tralee's clock, starts at
    00:13:27.634 on 08-02. So the wall time is read once, on the birthplace's mean time: E4b-LM10-19 is `ok` (−0:38:49)
    with the pre-legal info (`beforeRuling8`: a gap with rule 3's info).
  - Example (E4b-LM10-16; dated text, the vector's `beforeRuling3` record): Strasbourg, 1911-03-11 00:10,
    Europe/Paris: `ambiguous` between +0:30:58.927 (the birthplace's mean time) and +0:00 (WET), with `TIME_AMBIGUOUS`
    (the junction message) and `TIME_TERRITORY_LEGAL_TIME` (warning) `Alsace-Moselle was part of … summer time
    1916–1918): +1:00 at this local time. If the birth record used German time, enter +1:00 as a fixed offset.` Since
    owner ruling 3 it resolves on German time ("Applied legal time" below): `… +01:00 was used, German time. If the
    birth record used local mean time, enter the birthplace's +00:30:59 as a fixed offset; if it used France's time,
    enter +00:00 as a fixed offset.`
  - A chosen result keeps the resolved note for the chosen offset, as before.
- **Applied legal time** (owner ruling 3, 2026-12-08: SCOPE "Orchestrator rulings after the Wave 1 engine
  integration", item 3, which overrides plan-final; it rules LM-9 items 6 and 9 and §11 item 20 for the territories).
  - Rule. At a birthplace `inside` a territory (not in the band), for `From ≤ u < Until`, the clock is the legal time
    `g(u)` under both `lmtPolicy` values (LM-3 `territoryLegal`, LM-5):
    - Ireland, under Europe/London and every name whose runtime zone it is (`GB`, `GB-Eire`, the backzone name
      Europe/Belfast): Dublin Mean Time −0:25:21 from 1880-08-02 00:00 of the birthplace's mean time (orchestrator
      ruling R8: `1880-08-02T00:00Z − 4λ`, Belfast 00:23:42.0984Z; LM-9 item 6), Irish summer time +0:34:39 from
      1916-05-21T02:25:21Z, to 1916-10-01T02:25:21Z (TZ-MAIN `zdump -v Europe/Dublin`: `DMT … gmtoff=-1521`, `IST …
      gmtoff=2079`). Europe/Dublin and `Eire` need no legal clock: their own lines are DMT and IST, read as before
      (E4b-R3-04, Cork under Europe/Dublin: `iana`, `TIME_LEGAL_MEAN_TIME` IE-1880), except that inside the ring the
      DMT row starts at the birthplace's `From` too (fix of 2026-12-08, LM-9 item 6 last bullet, `rowFromAt`).
    - Alsace-Moselle, under Europe/Paris (and its names): German legal time from 1893-04-01 00:00 of the birthplace's
      mean time (RG-1893; LM-9 item 9: `1893-04-01T00:00Z − 4λ`, Strasbourg 1893-03-31T23:29:01.073Z), +1:00, and +2:00
      in the German summer times of 1916–1918 (TZ-MAIN `zdump -v Europe/Berlin`), to
      the Armistice, 1918-11-11T11:00Z (LM-9 item 9: no cached source dates the return of French time, so the bound
      is the armistice transition tzdb assumes for Brussels).
    - The zone id does not decide: `territoryAt` matches by `runtimeZoneOf` and the birthplace. Places outside keep
      their zone's reading: Holyhead and Stranraer (GB), Douglas (Europe/Isle_of_Man), Nancy (Europe/Paris), Basel
      (Europe/Zurich), Saarbrücken (Europe/Berlin) (E4b-R3-19 … -24).
    - Why both policies: the ruling applies the law's clock "by default"; `lmtPolicy` chooses between the birthplace's
      and the zone city's mean time where no law fixed a clock, and here one did (E4b-R3-09: Belfast 1900 under
      `zoneLmt`, −0:25:21).
    - The band keeps the notes above (the birthplace may lie on either side); so do the times before `From` (the
      birthplace's mean time, LM-3 step 6 and LM-5) and Ireland's records after `Until`.
  - Record (LM-7): `offsetSource = "territoryLegal"` (single solution or chosen candidate), `lmtEra = false`, no
    `meanTime`, and none of LM-8 items 1–4.
  - `H`, the zone's own readings of the wall time: the readings of `w` on `f₀` (LM-5, the clock before the ruling), one,
    twice or none as for `G`. Each reading `x` is named by `f₀`'s clock at its own instant (`w − x`, or `T − 1 ms` and
    `T` for the two sides of a gap): `local mean time` where `f₀` is the birthplace's mean time there, else `<Z>`. For
    an applied offset `o`, `X_H(o)` is the readings of `H` with `|o − x| ≥ 0.5` min (one or twice), or the sides of
    the jump with `|o − x| ≥ 0.5` min (none); for no applied offset (unresolved), every reading.
    - Fix of 2026-12-08: both sides of a jump were offered, even the one equal to `o`. Metz 1917-03-24 23:30 is on
      German time, +1:00 (E4b-R3-27). France's clock jumped from WET to WEST then, so the note offered "enter +0:00
      or +1:00 as a fixed offset", and +1:00 was the offset used. It now offers +0:00 only. Same rule for `X(o)`
      above and ZR-2's `X` (E4b-ZR2-30, -31).
  - Note: `TIME_TERRITORY_LEGAL_TIME`, **info** (the ruling: "an info note naming the law"), ZR-5 position 8, `source:
    "astro-core §4.4"`. Message `<S>: <Used>.<Ho>`:
    - `<Used>` = `F(o) was used, <T>` when `G` is one reading (or outside); when `G` is twice or none, `<G>; F(o) was
      used`, followed when `G` is twice and `o` is within 0.5 min of exactly one of its readings by `, the first of the
      two` or `, the second of the two`.
    - `<Ho>`, the offer of the zone's own reading: empty when `X_H(o)` is empty. Otherwise a space and one clause per
      run of readings of `X_H(o)` with the same name, in reading order, joined by `; ` and ended by `.`: the first
      `If the birth record used <N><D><M>, <Act>`, the next `if it used <N><D><M>, <Act>`.
      - `<N>` is the readings' name, `local mean time` or `<Z>`.
      - `<D>`, only when there is one clause, `H` is twice or none, and every reading of `H` (for none, both sides of
        the jump) has the clause's name (fix of 2026-12-08): ` (which read this local time twice, at
        F(h₁) and then at F(h₂))` or ` (on which this local time did not occur: its clocks jumped from <A> to <B>)`,
        `<A>` and `<B>` as in §4.3. Newry 1880-08-02 00:00:10 (E4b-R8-12): `f₀` jumped from Newry's mean time
        (−0:25:20.97, within 0.5 min of DMT, so not offered) to GMT at Newry's `From`, and only `<Z>`'s side is
        offered; the note said `If the birth record used Great Britain's time (on which this local time did not occur:
        its clocks jumped from 00:00:00 to 00:25:21), enter +0:00 …`, while Great Britain's clocks did not change
        then. It now reads `If the birth record used Great Britain's time, enter +00:00 as a fixed offset.`
      - `<M>` = ` and meant the second` or ` and meant the first` when `H` is twice and `o` is within 0.5 min of
        exactly one of its readings (the other one is offered), else empty.
      - `<Act>` is rule 1's `<Ch>` over the clause's readings and the result's other candidates (F6-2, below), without
        its final `.`: `choose F(c)` for a reading that a candidate gives, else `enter F(x) as a fixed offset`, written
        `enter the birthplace's F(x) as a fixed offset` for local mean time.
    - `data`: `{territory, position: "inside", offsetMinutes: o, legalOffsetMinutes, birthplaceLmtMinutes: b,
      excludedLegalId, legalApplied: true, zoneOffsetMinutes}` plus, when `G` is twice or none, `legalReading`,
      `legalBeforeMinutes` and `legalAfterMinutes` as above, and when `H` is twice or none, `zoneReading`,
      `zoneBeforeMinutes` and `zoneAfterMinutes` (`zoneOffsetMinutes` is the one reading of `H`, else null).
      `excludedLegalId` is `"FR-1891"` while the record's zone row is PMT, as before. Every territory note that is not
      applied carries `legalApplied: false`.
  - Unresolved (rule 0 above). When a candidate's record has `territoryLegal`, the result carries one info
    `<S>[: <G>].<Ho>`: `: <G>` is left out when `G` is outside, and `<Ho>` offers every reading of `H`, with `choose`
    for those the candidates give. `data` is the applied note's with `offsetMinutes: null`, from the first such record.
  - F6-2 for resolved notes (E4b leftover, this round): every offer of a resolved result (this note, the notes above,
    ZR-2's) gives `choose F(c)` for a reading that one of the result's other candidates gives, as rule 1 does for an
    unresolved one; a single solution has no other candidate. Before, a chosen result asked for the other candidate
    as a fixed offset (Belfast 1916-10-01 02:40 with `offsetChoice` +1:00, before the ruling: `… enter +0:34:39 or
    +0:00 as a fixed offset.`, +0:00 being the other candidate). Now, at the same wall time (E4b-LM10-30, candidates
    +0:34:39 and +0:00): with +0:34:39 chosen, `… +00:34:39 was used, the first of the two. If the birth record used
    Great Britain's time (which read this local time twice, at +01:00 and then at +00:00), enter +01:00 as a fixed
    offset or choose +00:00.`; with +0:00 chosen (`iana-choice`, the record after `Until`, the warning above), `… If
    the birth record used Dublin time and meant the first, choose +00:34:39.`
  - Junctions. `<R>` names the legal clock (`Dublin time`, `German time`) for a `territoryLegal` record. The clock
    changes of the readings applied become:
    - Ireland 1880-08-02 00:00 of the birthplace's mean time (orchestrator ruling R8; Belfast 00:23:42.0984Z, LM-9
      item 6): from the birthplace's mean time to DMT, Ireland's own change. East of Dublin's meridian it is an
      overlap: at Belfast the wall times 1880-08-01 23:58:21.099 … 23:59:59.999 occurred twice (E4b-R8-01: 23:59, `the
      clocks of Europe/London showed it once, and in Ireland the clocks went from local mean time (−00:23:42) to Dublin
      time (−00:25:21)`). West of it, a gap: at Derry 1880-08-02 00:00:00 … 00:03:53.241 (E4b-R8-02; 00:00:00 itself,
      E4b-R8-05, `nonexistent` with the junction message and DMT's −0:25:21 and Great Britain's +0:00 offered). Until R8 the
      change was at 00:25:21Z everywhere, and at Belfast the wall times 1880-08-02 00:00:00 … 00:01:38.902 occurred twice
      (E4b-R3-10, 00:00:30, now `ok` on DMT, `beforeRuling8`), where fix round 2's readings had a gap of 23 min 42 s
      (E4b-LM10-15, 00:10, now resolves on DMT).
    - Ireland 1916-05-21T02:25:21Z: DMT to IST. Its candidates are Dublin's (−0:25:21, +0:34:39), not London's, so the
      gap is a junction (E4b-R3-11). At `Until` the clock goes from IST to London's GMT at 02:25:21Z, as Dublin's own
      clocks did: an overlap of the wall times 02:25:21 … 02:59:59 on 1916-10-01 (E4b-LM10-21, -30, still ambiguous).
    - Alsace-Moselle 1893-04-01 00:00 of the birthplace's mean time (Colmar 1893-03-31T23:30:34.599Z, LM-9 item 9):
      from the birthplace's mean time to CET, a gap (Colmar: 1893-04-01 00:00:00 … 00:30:34; E4b-R3-26). Until the
      fix of 2026-12-08 the switch was at 23:00Z and the gap was 1893-03-31 23:29:25.4 … 1893-04-01 00:00:00
      (E4b-R3-16, `beforeRuling3Fix`). The 1911-03-10T23:50:39Z junction (end of PMT) is gone: German time holds on
      both sides (E4b-LM10-16 and -24 now resolve on +1:00).
    - Alsace-Moselle's German summer-time changes are the clock's own; France's are no longer applied there
      (E4b-LM10-17, 1916-06-14 23:30, resolves on +2:00; E4b-LM10-26, 1916-04-30 23:30, did not occur).
    - Alsace-Moselle 1918-11-11T11:00Z: from German time to France's WET, an overlap of 1 h at every birthplace
      (E4b-R3-18, 11:30: `… +01:00 (1918-11-11T10:30:00.000Z), German time, or +00:00 (1918-11-11T11:30:00.000Z),
      the offset Europe/Paris gives; the clocks of Europe/Paris showed it once.`).
  - The iṣṭakāla echo (§4.1.1 IK-8) and every other reader of `effectiveOffsetFn` (unknown time, the panchanga
    periods, sensitivity, `civilNoonOffset`) follow the same clock with no change of their own
    (`test/regression/chart-zone-lmt.test.ts`).
  - Saved charts are never re-resolved: a saved chart's pinned offset and source stay as stored (§4.7 ZR-4); the
    chart reports `unpinned` with `drift: true` where ruling 3 changes the offset. Belfast 1900 pinned at +0:00
    (`iana`) keeps +0:00 and reports `unpinned = {offsetMinutes: −25.35, offsetSource: "territoryLegal", drift:
    true}`; a pin with `offsetSource: "territoryLegal"` is accepted (`test/core/time.test.ts`).
  - Display of other dates (orchestrator rulings 9 and 11, 2026-12-08; display §8 notes item 12). The other dates of a
    chart entered in zone mode whose clock over time is not simply its IANA zone (daśā dates, transits, sunrise times)
    are shown on the clock the birthplace kept at each instant, on the chart's own clock model: the clock
    `effectiveOffsetFn` reads (LM-5) under the chart's `lmtPolicy`. One clock model per chart (ruling 11). The engine
    gives that clock in the chart result, and the renderer only formats it.
    - Which charts (rulings 11 and 13): a chart entered in zone mode (a clock time in an IANA zone, a choice or a pin,
      an unknown time, an iṣṭakāla; `TimeResolution.zone` set) whose birth is resolved and is
      - an LMT-era birth (`lmtEra`, the record's, or `isLmtEra` at the birth under today's rules: `birthplaceLmt`,
        `iana-zoneLmt`), or
      - a birth at a territory birthplace: `offsetSource` `territoryLegal`, or a birthplace inside an LM-10 territory of
        the zone at any date (`territoryOfBirthplace`: the territory of `runtimeZoneOf(zone)` whose ring holds the
        birthplace outside its band, or the territory that starts a row of the zone there, Ireland for Europe/Dublin's
        DMT and its link Eire; ruling 11: ruling 8 holds "everywhere in Ireland", whatever the zone id). Any offset
        source: `iana`, `iana-choice`, `iana-zoneLmt`, `birthplaceLmt`, `territoryLegal`. An iṣṭakāla whose sunrise is on
        the legal clock is one.
      - a chart that can show an instant on a clock of the birthplace's own (SCOPE ruling 13, option (a), 2026-12-08;
        ruling 11, "one clock model per chart"): the model below is `fixed` at some instant of the span from the birth
        minus L to the end of the chart's forward range, both ends included (`ownClockWithin` over `shownSpan`,
        `src/engine/time/birthplaceClock.ts`).
        - L, the look-back bound, is the longest period any offered daśā can have begun before the birth: dashas §1.4
          `MAX_PRE_BIRTH_PERIOD_DAYS` (`src/engine/dasha/lookBack.ts`), derived from the daśā tables and the settings
          schema, never typed. A nakṣatra daśā's first mahādaśā begins `elapsed × years` daśā years before the birth
          with `elapsed < 1`, and Chara's begins at the birth (dashas §5.2), so the years are the largest table entry:
          Aṣṭottarī's Venus, 21 (BPHS 46.17–20; Vimśottarī's largest is 20, BPHS 46.15, Yoginī's 8, BPHS 46.195–199).
          The longest daśā year any `dasha.yearLength` can have is `custom` at its schema maximum, 400 days (dashas
          §0.3; a civil year has at most 366, a true solar year the sidereal year's 365.256 within its margin). So
          L = 21 × 400 = 8400 days (23.0 Julian years), whatever the chart's settings: the time resolution does not
          change with a daśā setting.
        - The end is `CLOCK_SCAN_END`, 2400-01-01T00:00Z (`src/engine/time/lmt.ts`): the daśās run `maxAgeYears` past the
          birth, the transit views, the Now pill and the time bar read any later date, and the model has no change
          after it (its last segment holds for every later instant).
        - The span also holds every instant the time resolution reports, taken in explicitly: the birth `ms(b)`; an
          unknown time's window ends U0 and U1 and the sunrises its warning names (unknown-time UT-9 `data`:
          `windowStartJdUt`, `windowEndJdUt`, `sunriseJdUt`, `clockSunriseJdUt`); an iṣṭakāla's sunrise and the next
          one (`ishtakala.sunriseJdUt`, `nextSunriseJdUt`, IK-8). Each JD UT is read as the views read it, display
          §9.6.0 `instantMs`. The birth's own pañcāṅga instants (its Vedic day's sunrise, the start of its tithi and
          nakṣatra, about 27 h before it at most) lie inside.
        - `resolveChartTime` decides it without computing the daśās, so the `resolveTime` channel and the chart carry
          the same descriptor (`test/core/time.test.ts` checks both for every example below). The unknown-time
          alternatives (`unknownTimeAlternatives`, the UT-6 candidates without a chart) apply the same function to
          the same record, so their calendar zone is the chart's too (unknown-time UT-6.3, UT-10.1; E15-V36).
        - Such a birth is after the LMT era (otherwise the first case holds) and less than L after its end: a clock
          time whose daśās can have begun in the LMT era (Ottawa 1895, Tokyo 1888, Mumbai 1860, Kolkata 1863), a birth
          the day a zone's standard time began (Buffalo 1883-11-18: an unknown time, whose window starts in the LMT era;
          a clock time at 15:00, whose Vedic day's sunrise is in it), an iṣṭakāla counted from a sunrise in it (Omaha,
          Mumbai below) or within L of it (Niort below).
      The descriptor is absent when it would be the IANA zone alone, its birth segment counted (`[{null, zone}]`: under
      `zoneLmt` outside a territory the model is the zone at every instant, the zone's LMT line included, so a chart
      there carries one only for a birth segment, below), for every other zone chart (Holyhead 1900, Ujjain 1990,
      Kolkata 1880 on MMT and Buffalo 1906-11-18 12:00:00 EST, each more than L after its zone's LMT era: Kolkata's
      span starts 1857-01-12T06:38:50Z, after 1854-06-27T18:06:32Z, and Buffalo's at 1883-11-18T17:00:00Z, EST's first
      second, where 11:59:59 EST reaches the LMT's last and carries it), for an unresolved birth, and for a chart on a
      fixed offset or in LMT mode, which keeps that one clock for every instant (the user chose the clock; ruling 11).
      A zone chart without it is shown on its IANA zone (display §9.6.0 `chartWallZone`).
      - An iṣṭakāla whose offset comes from the zone (`iana`, `iana-choice`, `iana-zoneLmt`) is a zone chart (ruling
        13): it carries the descriptor under the same rule, and its sunrise (IK-8's) and its later dates read on it;
        without it, on the IANA zone, never on the birth's one offset. Its IK-8 note gives the sunrise on the clock
        LM-5 reads there, which is the model's (Niort, Omaha and Mumbai below).
      - The birth's ±1 s segment (a pin, a reading chosen in a gap; below) is not a clock the birthplace kept, and it
        never makes a chart pass the three cases above (`ownClockWithin` reads the model; a pin's recorded source can:
        a pin on `birthplaceLmt` or `iana-zoneLmt` is an LMT-era record, the first case, so Omaha 1900 pinned on its
        mean time under `zoneLmt` is included, and the same chart pinned on −5:30 `iana` is not). A chart they include
        keeps its birth segment even where the rest of its list is the zone, because the absence test reads the list with
        the segment in it (choice (b) of the fifth time follow-up, Review log "Ruling 13 follow-up"): the birth reads on
        the offset its record used and every other instant on the zone, a clock the birthplace kept, as ruling 11 asks
        ("A pinned saved birth keeps its pinned offset for the birth itself"). London (GN 2643743, −0.12574°)
        1840-01-12 12:00 saved under `birthplaceLongitude` (pinned on −0.50296 min, `birthplaceLmt`) and reopened under
        `zoneLmt` is an LMT-era birth whose model is Europe/London at every instant (zdump -v: LMT gmtoff −75 until
        1847-12-01T00:01:14 UT); today's rules give the zone's −0:01:15, so `drift`. It carries `[{null, zone
        Europe/London}, {1840-01-12T12:00:29.178Z, fixed −0.50296}, {12:00:31.178Z, zone Europe/London}]` (ms(b) =
        12:00:00 + 0:00:30.1776 = 12:00:30.178Z, §4.3): the birth shows as 12:00:00, 12:00:32Z as 11:59:17 (the zone's
        LMT), 1900-06-01T12:00Z as 12:00:00 (GMT). A chart the cases leave out carries none, pinned or not: Holyhead
        1900 pinned at −0:25:21 (`iana`; its span starts 1877, after London's LMT era) reports `drift`, and
        `chartWallZone` reads its drifted pin at every instant (§4.7 ZR-4), as before ruling 11. No view names the birth
        segment as a clock the birthplace kept (ruling 13, last bullet; display §9.6.0 `keptClockSegments`, which gives
        London's list as `[{null, zone Europe/London}]`).
      - Settled by ruling 13, option (a) (2026-12-08): the open bullet of the third time follow-up (instants the chart
        shows that its time resolution does not report: a daśā's first periods, up to 21 years before the birth, and
        the starts of the birth's pañcāṅga elements). Before, the span ran from the earliest to the latest instant the
        resolution reports (`reportedSpan`), so Mumbai 1860's Vimśottarī MD 1 (1845-10-02T03:06:33Z) showed as 09:00:01
        on Kolkata's LMT where the model reads 07:58:04, and the Buffalo clock time 1883-11-18 15:00 showed its sunrise
        (12:16:24.201Z) as 07:20:22, not 07:00:53. Both carry the descriptor now (examples below). The bound replaces
        the computed first period start, which `resolveChartTime` does not have; it can over-include a chart none of
        whose periods starts in the LMT era, which costs only the clock label: its readings after the LMT era are the
        zone's, as before.
    - `TimeResolution.birthplaceClock` (`src/shared/types/time.ts`), set by `withBirthplaceClock`
      (`src/engine/time/birthplaceClock.ts`, which `resolveChartTime` in `src/engine/chart.ts` and
      `unknownTimeAlternatives` in `src/engine/unknownTime.ts` call on the record their seam resolved)
      from `birthplaceClockOf(zone, geo, lmtPolicy, {utcMs: ms(b), offsetMinutes})` (`src/engine/time/lmt.ts`), where
      `ms(b) = Date.parse(utcIso)` is the ms of the birth `b` as the record gives it (§4.3: truncated toward zero, so
      before 1970 up to 1 ms after the birth). It is a list of `BirthplaceClockSegment`s in time order, `{fromUtcMs,
      kind: "zone", zone}` or `{fromUtcMs, kind: "fixed", offsetMinutes}`. Each is in force from its `fromUtcMs`
      (`null`: from the start) to the next one's. `clockSegmentAt(segments, utcMs)` returns the segment in force.
    - The clock model, `birthplaceClockAt(zone, u, geo, policy)`: LM-5's `offsetAt(u)` with its kind. `fixed` where it
      is a clock of the birthplace's own: the territory's legal clock `g` from `From` to `Until` inside a territory
      (owner ruling 3, either policy); under `birthplaceLongitude` the birthplace's mean time 4λ + 1440k (LM-4) while
      `isLmtEra` (LM-3 step 6 inside a territory before `From`: Belfast before 1880-08-02, Strasbourg before
      1893-04-01). `zone` elsewhere: the zone's offset, read by its own rules (`zone` is the id entered: `GB` stays
      `GB`). `effectiveOffsetFn` is the same function's offset, so the birth and the other dates share it.
    - Layout: one segment at each change of kind or of fixed offset, the first from null (the model at
      1600-01-01T00:00Z, LM-1, for every earlier instant). The changes are found at the candidate instants, each read at
      its first ms: the end of the zone's LMT line (`lmtLineEnd`) and of its `-00` line, the start at the birthplace
      (`rowFromAt`) and the end of each `SEGMENTS` row of the zone (its main-data zone for a backzone name), and for each
      territory of the zone its period, `From` at the birthplace (`legalFromAt`, first ms `⌈From⌉`) and the legal
      clock's changes (Irish summer time 1916-05-21T02:25:21Z; German summer time 1916–1918, six changes), each found to
      the ms. Each interval between two candidates is read at its first and last ms, and a change the tables do not
      list would be bisected to the ms (a guard: none is known). Between candidates the zone's offset changes only where
      the model is `zone`.
    - Before `From` (ruling 11, settling R9-3): the chart's own pre-standard-time rule, never a zone reading the place
      did not keep. Under `birthplaceLongitude` (DEFAULT) the birthplace's mean time: a Belfast chart shows 1870-06-01
      12:00Z as 11:36:17.9 (4λ = −0:23:42.098 at GN −5.92541°), not 12:00:00 (GMT). Under `zoneLmt` the zone: the zone's
      LMT line, then its standard time (GMT from 1847-12-01 for Belfast, PMT for Strasbourg), as `effectiveOffsetFn`
      reads it there. Before ruling 11 the list gave `{null, zone}` before `From` under both policies (R9's text, "the
      chart's IANA zone outside it").
    - The birth keeps the offset its record used (ruling 11: "A pinned saved birth keeps its pinned offset for the birth
      itself"). Where `offsetMinutes` is not the model's at `ms(b)` (more than 1e-9 min apart: a pin, §4.7 ZR-4; a
      reading chosen in a gap, §4.3), a `fixed` segment at `offsetMinutes` covers `[ms(b) − 1000, ms(b) + 1000)`, and
      the model resumes at `ms(b) + 1000` with its value there. The second on either side holds `ms(b)`, the exact
      instant and the instant of the birth's JD UT1, which the renderer reads (`instantMs(jdUt)`; UT1 − UTC is under
      0.9 s, §4.1). In the gap at a birthplace's `From` (west of Dublin's meridian in Ireland, everywhere in
      Alsace-Moselle) the legal reading, a candidate the user may choose, is an instant before `From`, where the model is
      the birthplace's mean time: the birth reads back on the offset chosen and the instants after its second on the
      mean time until `From`. This replaces the 2026-12-08 rule of R9-5 (the legal segment from `ms(b) − 1`, which put
      the instants between the birth and `From` on the legal clock). A pin on the zone's reading in a territory window
      (saved before ruling 3) keeps that reading for the birth and the legal clock elsewhere.
    - Examples (`test/core/time.test.ts`, "Display of other dates", values from TZ-MAIN `zdump -v` and GN; the model's
      agreement with `effectiveOffsetFn` at weekly instants 1700–2100 and at every segment start ±1 ms is tested too):
      - Belfast 1900-06-01 12:00 (Europe/London, `territoryLegal`): −0:23:42.0984 (4λ); −0:25:21 from
        1880-08-02T00:23:42.099Z; +0:34:39 from 1916-05-21T02:25:21Z; zone Europe/London from 1916-10-01T02:25:21Z.
        1870-06-01T12:00Z shows as 11:36:17, 1910-06-01T12:00Z as 11:34:39, 1916-07-01T12:00Z as 12:34:39,
        1930-07-01T12:00Z as 13:00:00 (BST). Belfast 1870-06-01 12:00 (`birthplaceLmt`), Belfast 1920 (`iana`) and
        Belfast 1916-10-01 02:40 on +0:00 (`iana-choice`) carry the same list: 1900 on DMT, 1930 on BST.
      - Strasbourg 1900-06-01 12:00 (Europe/Paris): +0:30:58.9272 (4λ); +1:00 from 1893-03-31T23:29:01.073Z; +2:00
        and +1:00 at Europe/Berlin's six summer-time changes of 1916–1918; zone Europe/Paris from 1918-11-11T11:00Z.
        1880-06-01T12:00Z shows as 12:30:58, 1917-07-01T12:00Z as 14:00:00, 1925-07-01T12:00Z as 13:00:00 (Paris
        summer time). Strasbourg 1892 (`birthplaceLmt`) and the iṣṭakāla of 1918-11-11, 12 ghaṭī (sunrise on German
        time, birth after the Armistice, `iana`), carry the same list.
      - London (GN 2643743, −0.12574°) 1840-01-12 12:00 (`birthplaceLmt`): −0:00:30.1776 (4λ); zone Europe/London from
        1847-12-01T00:01:15Z (zdump: LMT until 00:01:14 UT). 1900-06-01T12:00Z shows as 12:00:00 (GMT). Under `zoneLmt`
        the descriptor is absent; the same chart saved under `birthplaceLongitude` (pinned on −0.50296 min) and
        reopened under `zoneLmt` carries the zone with the pin's second ("Which charts", the birth-segment bullet).
      - Kolkata (GN 1275004, 88.36304°) 1850-01-12 12:00 (`birthplaceLmt`): +5:53:27.1296 (4λ); zone Asia/Kolkata from
        1854-06-27T18:06:32Z (zdump: HMT from then). 1890-06-01T12:00Z shows as 17:21:10 (MMT, gmtoff=19270),
        1950-06-01T12:00Z as 17:30:00 (IST). Kolkata 1863-01-12 12:00 is on HMT (`iana`, +5:53:20, 06:06:40Z), a city
        mean time with an offset of its own (LM-T1 #61), not the LMT era; under ruling 13 its span starts
        1840-01-13T06:06:40Z, in the LMT era, so it carries the same list (before ruling 13 it carried none and the
        renderer read its dates on the zone, the same readings after 1854). Kolkata 1880-01-12 12:00 on MMT (+5:21:10,
        06:38:50Z) carries none: its span starts 1857-01-12T06:38:50Z.
      - Cork (GN 2965140, −8.47061°) under Europe/Dublin or Eire, 1900 (`iana`, DMT): −0:33:52.9464 (4λ); the zone from
        Cork's `From` 1880-08-02T00:33:52.947Z, where its DMT row starts (R8). 1870-06-01T12:00Z shows as 11:26:07,
        1910-06-01T12:00Z as 11:34:39. Under GB-Eire (a link to Europe/London) the Irish list with −0:33:52.9464 first.
      - Under `zoneLmt`: Belfast 1870 (`iana-zoneLmt`, GMT): zone Europe/London; then as Belfast 1900. Strasbourg 1892
        (PMT): zone Europe/Paris; then as Strasbourg 1900.
      - Derry (GN 2643736, −7.30934°) 1880-08-02 00:02 with −0:25:21 chosen (`From` 00:29:14.2416Z; the clocks jumped
        from 00:00:00 to 00:03:53.2416): the birth is 00:27:21Z, on Derry mean time (−0:29:14.2416) in the model, so
        −0:25:21 from 00:27:20Z, −0:29:14.2416 from 00:27:22Z, then −0:25:21 from 00:29:14.242Z, then as Belfast. The
        birth shows as 00:02:00, 00:27:22Z as 23:58:07, and From's first ms as 00:03:53. A pin on the same reading gives
        the same list. Belfast 1880-08-02 00:00:00 (00:25:21Z, after its `From`) has no birth segment. Belfast 1900 12:00
        pinned on +0:00 (`iana`): +0:00 from 11:59:59Z, −0:25:21 from 12:00:01Z.
      - Strasbourg 1893-04-01 00:10 with +1:00 chosen (`From` 1893-03-31T23:29:01.0728Z; the clocks jumped from
        00:00:00 to 00:29:01.07): the birth is 23:10:00Z, so +1:00 from 23:09:59Z and the mean time from 23:10:01Z; it
        shows as 00:10:00, and 23:20:00Z as 23:50:58. Colmar (GN 3024297) at the same wall time: the same birth
        segment, then Colmar's mean time until its `From` 23:30:34.599Z.
      - Buffalo (GN 5110629, −78.87837°; 4λ = −315.51348 min = −5:15:30.8088) under America/New_York, whose LMT
        (gmtoff −17762) ends at 1883-11-18T17:00:00Z (zdump -v: `Sun Nov 18 17:00:00 1883 UT = Sun Nov 18 12:00:00 1883
        EST`). An unknown time on 1883-11-18 (`iana`: the noon is 17:00:00Z, EST's first 12:00:00; window
        05:15:30.809Z to 1883-11-19T05:00:00Z) and an iṣṭakāla of 20 ghaṭī from that day's sunrise (12:16:24.201Z; the
        birth 20:16:24.201Z, `iana`) carry `[{null, fixed −315.51348}, {1883-11-18T17:00:00Z, zone America/New_York}]`:
        the window start shows as 00:00:00 (New York's LMT −4:56:02 would read 00:19:28), the sunrise as 07:00:53 (the
        IK-8 message's; New York's LMT 07:20:22), the noon as 12:00:00 and the birth as 15:16:24. Under ruling 13 the
        same charts on 1883-11-19, on EST from end to end, carry it too (their spans start 8400 days earlier, in the LMT
        era; before ruling 13 they carried none). The unknown time under `zoneLmt` (its noon 16:56:02Z on New York's LMT,
        `iana-zoneLmt`, the model the zone throughout) carries none.
      - Ruling 13, clock times (`test/core/time.test.ts`, "ruling 13"; transitions from TZ-MAIN `zdump -v`, 4λ from GN).
        The daśā and pañcāṅga instants below are the engine's at the time of writing. The tests check each against the
        oracle's within the stated distance and never pin it; they assert the readings, worked by hand, at the literal
        instants given, and that the engine's instant reads on the birthplace's mean time (its UTC + 4λ, the 4λ typed in
        the test):
        - Ottawa (GN 6094817, 45.41117, −75.69812°; 4λ = −302.79248 min = −5:02:47.5488) 1895-01-01 12:00 EST
          (America/Toronto, `iana`, 17:00:00Z; Toronto's LMT, gmtoff −19052, ends at 1895-01-01T05:17:32Z): `[{null,
          fixed −302.79248}, {1895-01-01T05:17:32Z, zone America/Toronto}]`. Its Vimśottarī MD 1 (Rāhu) starts
          1877-06-01T21:48:32.707Z (the oracle 21:49:34.098Z, 61 s apart, Review log "Ruling 13") and shows as 16:45:45
          on Ottawa mean time, where Toronto's LMT reads 16:31:00. The nakṣatra in force at the birth (Śatabhiṣā) starts
          1894-12-31T14:32:21.655Z (the oracle 14:32:21.665Z) and shows as 09:29:34, not 09:14:49. Under `zoneLmt` none.
        - Tokyo (GN 1850147, 35.6895, 139.69171°; 4λ = +558.76684 min = +9:18:46.0104) 1888-01-02 12:00 JST
          (Asia/Tokyo, 03:00:00Z; the LMT, gmtoff 33539, ends at 1887-12-31T15:00:00Z): `[{null, fixed 558.76684},
          {1887-12-31T15:00:00Z, zone Asia/Tokyo}]`. MD 1 (Mercury) 1880-01-21T02:30:30.424Z (the oracle 02:31:54.476Z)
          shows as 11:49:16, not 11:49:29 (LMT +9:18:59).
        - Buffalo 1883-11-18 15:00 EST (20:00:00Z): Buffalo's list above. Its Vedic day's sunrise 12:16:24.201Z shows as
          07:00:53, not 07:20:22; its tithi (Kṛṣṇa 5) starts 1883-11-18T04:08:17.8Z (the oracle 04:08:17.818Z), on the
          17th at 22:52 Buffalo mean time, not 23:12. Buffalo 1906-11-18 11:59:59 EST (16:59:59Z, whose span starts at
          the LMT's last second, 1883-11-18T16:59:59Z: 8400 days = 23 × 365 + 5 leap days) carries the list; 12:00:00
          EST does not.
        - Mumbai (GN 1275339, 19.07283, 72.88261°; 4λ = +291.53044 min = +4:51:31.8264) 1860-06-01 12:00 HMT
          (Asia/Kolkata, `iana`, +5:53:20): `[{null, fixed 291.53044}, {1854-06-27T18:06:32Z, zone Asia/Kolkata}]`. MD 1
          (Rāhu) 1845-10-02T03:06:33.067Z (the oracle 03:09:53.204Z, 200 s apart: the larger ΔT difference at 1860 and a
          faster Moon, Review log "Ruling 13", ΔT note) shows as 07:58:04, not 09:00:01 (Kolkata's LMT +5:53:28).
        - Belfast 2000 (`iana`, a territory birthplace) still carries its list: the span reaches 2400.
        - Holyhead (53.31, −4.63°) 1900-06-01 12:00 pinned on −0:25:21 (`iana`; the zone gives GMT): `drift`, no
          descriptor (its span starts 1877, after London's LMT ended at 1847-12-01T00:01:15Z, and its ±1 s birth segment
          does not count), so `chartWallZone` reads −0:25:21 at every instant. London 1840 pinned on its mean time
          under `zoneLmt` (an LMT-era birth) keeps its birth segment: "Which charts", the birth-segment bullet.
        - The boundary of L, external vectors E4b-R13-01 … -06 (`test/fixtures/external/E4b.json`, kind
          `birthplaceClock`; TS `test/core/time-external-e4b.test.ts`, oracle `oracle/tests/test_timeinput_clock.py`).
          Beijing (GN 1816670, 39.9075, 116.39723°; 4λ = +465.58892 min = +7:45:35.3352) under Asia/Shanghai, whose LMT
          (gmtoff 29143) ends at 1900-12-31T15:54:17Z (zdump -v: `Mon Dec 31 15:54:17 1900 UT = Mon Dec 31 23:54:17 1900
          CST isdst=0 gmtoff=28800`). That instant + 8400 days is 1923-12-31T15:54:17Z (23 × 365 + 5 leap days,
          1904 … 1920), 23:54:17 CST. A clock time of 1923-12-31 23:54:16 CST (15:54:16Z: its span starts at the LMT's
          last second) carries `[{null, fixed 465.58892}, {1900-12-31T15:54:17Z, zone Asia/Shanghai}]`; 23:54:17 CST
          and 23:54:16 under `zoneLmt` carry none. An unknown time on 1923-12-31 (noon 04:00:00Z) carries the list, on
          1924-01-01 (noon 1924-01-01T04:00:00Z, span from 1901-01-01T04:00:00Z) none. Ottawa 1895-01-01 12:00 EST
          carries its list above.
      - Ruling 13, iṣṭakālas whose offset comes from the zone (`iana`; the sunrise S from the oracle's resolver, its
        IK-8 text worked by hand; a later date shows on the chart's zone as given):
        - Niort (GN 2990355, 46.32313, −0.45877°; 4λ = −1.83508 min) under Europe/Paris, 1911-03-10, 59 ghaṭī: S =
          06:31:33.440Z on PMT (gmtoff 561, until 1911-03-10T23:50:39Z), message `at 06:40:54 (UTC+00:09:21)`, the birth
          the next morning on WET. Paris's LMT ended at 1891-03-15T23:50:39Z, within 8400 days of the birth, so under
          `birthplaceLongitude` it carries `[{null, fixed −1.83508}, {1891-03-15T23:50:39Z, zone Europe/Paris}]`, whose
          segment at S is the zone (06:40:54). Under `zoneLmt` none, and the views read the zone: 06:40:54 too.
          1925-07-01T12:00Z shows as 13:00:00 (WEST) under both.
        - Omaha (GN 5074472, 41.25626, −95.94043°; 4λ = −383.76172 min = −6:23:45.7032) under America/Chicago,
          1883-11-18, 20 ghaṭī: S = 13:20:21.278Z, before Chicago's LMT (gmtoff −21036) ends at 18:00:00Z; the birth
          21:20:21.278Z on CST. Under `birthplaceLongitude` `[{null, fixed −383.76172}, {1883-11-18T18:00:00Z, zone
          America/Chicago}]`, message `at 06:56:35 (UTC−06:23:46)`, and the views show S as 06:56:35. Under `zoneLmt`
          none: message `at 07:29:45 (UTC−05:50:36)`, the views (on the zone) 07:29:45. 1918-06-01T12:00Z shows as
          07:00:00 (CDT) under both.
        - Mumbai under Asia/Kolkata, 1854-06-27, 59 ghaṭī: S = 00:36:37.968Z in the LMT era; the birth
          1854-06-28T00:12:37.968Z on HMT. Under `birthplaceLongitude` `[{null, fixed 291.53044},
          {1854-06-27T18:06:32Z, zone Asia/Kolkata}]`, message and views `05:28:09 (UTC+04:51:32)`. Under `zoneLmt` none,
          message and views `06:30:05 (UTC+05:53:28)`. 1950-06-01T12:00Z shows as 17:30:00 (IST) under both.
        Before ruling 13 the renderer read a descriptor-less iṣṭakāla at the birth's one offset (07:20:21 for Omaha's S
        under `zoneLmt`, 06:31:33 for Niort's, 06:29:57 for Mumbai's), not at the clock the message names.
    - The renderer formats the list (`src/shared/format.ts` `chartWallZone`, `src/renderer/src/model/time.ts`
      `chartZone`: a `clock` chart zone whenever `birthplaceClock` is present and the time mode is not fixedOffset or
      lmt). The daśā calendar-year boundaries of such charts follow the same clock (ruling 11; dashas §1.2.2,
      `dashaCalendarZone`). `test/regression/chart-zone-lmt.test.ts` expects a `clock` chart zone for every chart that
      carries the list.
    - Settled (ruling 11; owner daśā): the calendar-year boundaries of `src/engine/dasha/calendarYear.ts` read
      `chartWallZone`, which is the `clock` zone whenever `birthplaceClock` is present (it was the birth's fixed offset
      for a `territoryLegal` chart before).
    - Before R9 (recorded 2026-12-08): the renderer formatted a chart's other instants in `chartZone`, the IANA zone
      for `iana`, `iana-choice` and `iana-zoneLmt` and otherwise the birth's fixed offset. A Strasbourg 1900 chart
      showed a daśā date in 1925 at +1:00, when the birthplace clock read France's +0:00, and a Belfast 1900 chart
      showed 1930 at −0:25:21, when Belfast read GMT or BST. A zone that followed the birthplace clock was proposed
      to the display owner.
  - Sources. IE-1880 for Ireland's DMT; the Time (Ireland) Act 1916, which the ruling also names, is not among the
    cached sources, so the period's end is TZ-MAIN's Europe/Dublin change from IST to GMT at 1916-10-01T02:25:21Z
    (fix round 6) and the note's sentence cites IE-1880 only, as before. RG-1893 for German time, TZ-MAIN Europe/Berlin
    for its summer times, and LM-9 item 9 for the Armistice bound.
  - Examples (vectors E4b-R3-01 … -27 and E4b-R8-01 … -14 in `test/fixtures/external/E4b.json`, generated from
    `zdump -v` and GN by `$SCRATCH/tg6/e4b/gen_r3.py`, for the fix of 2026-12-08 by `$SCRATCH/r3f/gen_r3_fix.py` over
    it, and from ruling R8 by `oracle/tools/e4b_territory.py`, which rebuilds every territory vector from frozen inputs,
    independent of this code; `oracle/tests/test_timeinput_e4b_territory.py` compares it with the fixture):
    - E4b-R3-01, Belfast 1900-06-01 12:00, Europe/London: −0:25:21 (`territoryLegal`), 12:25:21.000Z: `Ireland's legal
      time from 1880-08-02 to 1916-10-01 was Dublin Mean Time (Statutes (Definition of Time) Act 1880; summer time from
      1916-05-21): −00:25:21 was used, Dublin time. If the birth record used Great Britain's time, enter +00:00 as a fixed
      offset.` Before the ruling: +0:00 (`iana`), with a warning offering −0:25:21.
    - E4b-R3-12, Strasbourg 1900-06-01 12:00, Europe/Paris: +1:00 (`territoryLegal`): `Alsace-Moselle was part of the
      German Empire from 1871-05-10 to 1918-11-11, and from 1893-04-01 its legal time was German time (Reich law of 12
      March 1893; summer time 1916–1918): +01:00 was used, German time. If the birth record used local mean time, enter
      the birthplace's +00:30:59 as a fixed offset.`
    - E4b-R3-17, Strasbourg 1911-03-11 00:10 (two clauses: `f₀` read it on the birthplace's mean time and on WET):
      `… +01:00 was used, German time. If the birth record used local mean time, enter the birthplace's +00:30:59 as a
      fixed offset; if it used France's time, enter +00:00 as a fixed offset.`
    - E4b-R3-11, Belfast 1916-05-21 02:30 (nonexistent, rule 0): `… this local time did not occur in Dublin time (its
      clocks jumped from 02:00:00 to 03:00:00). If the birth record used Great Britain's time (on which this local time
      did not occur: its clocks jumped from 02:00:00 to 03:00:00), enter +00:00 or +01:00 as a fixed offset.`
    - E4b-R3-26, Colmar 1893-04-01 00:15 (nonexistent, rule 0, `G` outside): `Alsace-Moselle was part of … summer time
      1916–1918). If the birth record used local mean time, choose +00:29:25.` (E4b-R3-16, Colmar 1893-03-31 23:45, read
      so until the fix of 2026-12-08; it is now before `From`, on the birthplace's mean time with the info `<P>`.)
    - E4b-R3-27, Metz 1917-03-24 23:30 (ok, +1:00): `… +01:00 was used, German time. If the birth record used France's
      time (on which this local time did not occur: its clocks jumped from 1917-03-24 23:00:00 to 1917-03-25
      00:00:00), enter +00:00 as a fixed offset.`
    - E4b-R8-01, Belfast 1880-08-01 23:59 (ambiguous, rule 0): `Ireland's legal time … summer time from 1916-05-21):
      −00:25:21 at this local time. If the birth record used local mean time, choose −00:23:42.`
    - E4b-R8-02, Derry 1880-08-02 00:02 (nonexistent): the readings are the birthplace's mean time −0:29:14 until
      00:00:00, then Dublin time −0:25:21 from 00:03:53.
    - E4b-R8-03, Belfast 1880-08-02 00:10 under `zoneLmt` (ambiguous): `… −00:25:21 at this local time. If the birth
      record used Great Britain's time, choose +00:00.`
    - E4b-R8-04, Belfast 1880-08-02 00:00:00 (ok, DMT): `… −00:25:21 was used, Dublin time. If the birth record used
      local mean time, enter the birthplace's −00:23:42 as a fixed offset; if it used Great Britain's time, enter +00:00
      as a fixed offset.` Before the fix of `clockReadingsAt` (2026-12-08) `H` was outside and nothing was offered.
    - E4b-R8-05, Derry 1880-08-02 00:00:00 (nonexistent): `This local time did not occur on 1880-08-02 under the
      readings applied here (the birthplace's mean time −00:29:14 until 00:00:00, then Dublin time −00:25:21 from
      00:03:53); …`, and the territory info `… If the birth record used local mean time, choose −00:29:14; if it used
      Great Britain's time, enter +00:00 as a fixed offset.`
    - E4b-R8-06 … -11, -13, -14: Tralee, Cork and Dublin under Europe/Dublin and `Eire` (LM-9 item 6, last bullet).
    - E4b-R8-12, Newry 1880-08-02 00:00:10 (ok, DMT): `… −00:25:21 was used, Dublin time. If the birth record used
      Great Britain's time, enter +00:00 as a fixed offset.` (`<D>` above).

Table LM-T1, `SEGMENTS` (TZ-MAIN 2026f; offsets as h:mm:ss; `#` is the row id used above):

| # | Zone | Abbr | Offset | From (UTC, inclusive) | Until (UTC, exclusive) | = LMT-line offset |
|---|---|---|---|---|---|---|
| 1 | Africa/Algiers | PMT | +0:09:21 | 1891-03-15T23:47:48Z | 1911-03-10T23:50:39Z | no |
| 2 | Africa/Lagos | LMT | +0:13:35 | 1908-07-01T00:00:00Z | 1913-12-31T23:46:25Z | yes |
| 3 | Africa/Monrovia | MMT | −0:43:08 | 1882-01-01T00:43:08Z | 1919-03-01T00:43:08Z | yes |
| 4 | Africa/Monrovia | MMT | −0:44:30 | 1919-03-01T00:43:08Z | 1972-01-07T00:44:30Z | no |
| 5 | Africa/Sao_Tome | Lisbon MT (FORMAT `LMT`) | −0:36:45 | 1883-12-31T23:33:04Z | 1912-01-01T00:00:00Z | no |
| 6 | Africa/Tunis | PMT | +0:09:21 | 1881-05-11T23:19:16Z | 1911-03-10T23:50:39Z | no |
| 7 | America/Adak | LMT | −11:46:38 | 1867-10-19T00:31:13Z | 1900-08-20T23:46:38Z | no |
| 8 | America/Anchorage | LMT | −9:59:36 | 1867-10-19T00:31:13Z | 1900-08-20T21:59:36Z | no |
| 9 | America/Argentina/Buenos_Aires | CMT | −4:16:48 | 1894-10-31T03:53:48Z | 1920-05-01T04:16:48Z | no |
| 10 | America/Argentina/Catamarca | CMT | −4:16:48 | 1894-10-31T04:23:08Z | 1920-05-01T04:16:48Z | no |
| 11 | America/Argentina/Cordoba | CMT | −4:16:48 | 1894-10-31T04:16:48Z | 1920-05-01T04:16:48Z | yes |
| 12 | America/Argentina/Jujuy | CMT | −4:16:48 | 1894-10-31T04:21:12Z | 1920-05-01T04:16:48Z | no |
| 13 | America/Argentina/La_Rioja | CMT | −4:16:48 | 1894-10-31T04:27:24Z | 1920-05-01T04:16:48Z | no |
| 14 | America/Argentina/Mendoza | CMT | −4:16:48 | 1894-10-31T04:35:16Z | 1920-05-01T04:16:48Z | no |
| 15 | America/Argentina/Rio_Gallegos | CMT | −4:16:48 | 1894-10-31T04:36:52Z | 1920-05-01T04:16:48Z | no |
| 16 | America/Argentina/Salta | CMT | −4:16:48 | 1894-10-31T04:21:40Z | 1920-05-01T04:16:48Z | no |
| 17 | America/Argentina/San_Juan | CMT | −4:16:48 | 1894-10-31T04:34:04Z | 1920-05-01T04:16:48Z | no |
| 18 | America/Argentina/San_Luis | CMT | −4:16:48 | 1894-10-31T04:25:24Z | 1920-05-01T04:16:48Z | no |
| 19 | America/Argentina/Tucuman | CMT | −4:16:48 | 1894-10-31T04:20:52Z | 1920-05-01T04:16:48Z | no |
| 20 | America/Argentina/Ushuaia | CMT | −4:16:48 | 1894-10-31T04:33:12Z | 1920-05-01T04:16:48Z | no |
| 21 | America/Asuncion | AMT | −3:50:40 | 1890-01-01T03:50:40Z | 1931-10-10T03:50:40Z | yes |
| 22 | America/Bogota | BMT | −4:56:16 | 1884-03-13T04:56:16Z | 1914-11-23T04:56:16Z | yes |
| 23 | America/Caracas | CMT | −4:27:40 | 1890-01-01T04:27:44Z | 1912-02-12T04:27:40Z | no |
| 24 | America/Costa_Rica | SJMT | −5:36:13 | 1890-01-01T05:36:13Z | 1921-01-15T05:36:13Z | yes |
| 25 | America/Coyhaique | SMT | −4:42:45 | 1890-01-01T04:48:16Z | 1910-01-10T04:42:45Z | no |
| 26 | America/Coyhaique | SMT | −4:42:45 | 1916-07-01T05:00:00Z | 1918-09-10T04:42:45Z | no |
| 27 | America/Coyhaique | SMT | −4:42:45 | 1919-07-01T04:00:00Z | 1927-09-01T04:42:45Z | no |
| 28 | America/Grand_Turk | KMT | −5:07:10 | 1890-01-01T04:44:32Z | 1912-02-01T05:07:10Z | no |
| 29 | America/Guayaquil | QMT | −5:14:00 | 1890-01-01T05:19:20Z | 1931-01-01T05:14:00Z | no |
| 30 | America/Havana | HMT | −5:29:36 | 1890-01-01T05:29:28Z | 1925-07-19T17:29:36Z | no |
| 31 | America/Jamaica | KMT | −5:07:10 | 1890-01-01T05:07:10Z | 1912-02-01T05:07:10Z | yes |
| 32 | America/Juneau | LMT | −8:57:41 | 1867-10-19T00:31:13Z | 1900-08-20T20:57:41Z | no |
| 33 | America/La_Paz | CMT | −4:32:36 | 1890-01-01T04:32:36Z | 1931-10-15T04:32:36Z | yes |
| 34 | America/Lima | LMT | −5:08:36 | 1890-01-01T05:08:12Z | 1908-07-28T05:08:36Z | no |
| 35 | America/Managua | MMT | −5:45:12 | 1890-01-01T05:45:08Z | 1934-06-23T05:45:12Z | no |
| 36 | America/Martinique | FFMT | −4:04:20 | 1890-01-01T04:04:20Z | 1911-05-01T04:04:20Z | yes |
| 37 | America/Metlakatla | LMT | −8:46:18 | 1867-10-19T00:31:13Z | 1900-08-20T20:46:18Z | no |
| 38 | America/Montevideo | MMT | −3:44:51 | 1908-06-10T03:44:51Z | 1920-05-01T03:44:51Z | yes |
| 39 | America/Nome | LMT | −11:01:38 | 1867-10-19T00:31:13Z | 1900-08-20T23:01:38Z | no |
| 40 | America/Panama | CMT | −5:19:36 | 1890-01-01T05:18:08Z | 1908-04-22T05:19:36Z | no |
| 41 | America/Paramaribo | PMT | −3:40:52 | 1911-01-01T03:40:40Z | 1935-01-01T03:40:52Z | no |
| 42 | America/Paramaribo | PMT | −3:40:36 | 1935-01-01T03:40:52Z | 1945-10-01T03:40:36Z | no |
| 43 | America/Port-au-Prince | PPMT | −4:49:00 | 1890-01-01T04:49:20Z | 1917-01-24T16:49:00Z | no |
| 44 | America/Punta_Arenas | SMT | −4:42:45 | 1890-01-01T04:43:40Z | 1910-01-10T04:42:45Z | no |
| 45 | America/Punta_Arenas | SMT | −4:42:45 | 1916-07-01T05:00:00Z | 1918-09-10T04:42:45Z | no |
| 46 | America/Punta_Arenas | SMT | −4:42:45 | 1919-07-01T04:00:00Z | 1927-09-01T04:42:45Z | no |
| 47 | America/Santiago | SMT | −4:42:45 | 1890-01-01T04:42:45Z | 1910-01-10T04:42:45Z | yes |
| 48 | America/Santiago | SMT | −4:42:45 | 1916-07-01T05:00:00Z | 1918-09-10T04:42:45Z | yes |
| 49 | America/Santiago | SMT | −4:42:45 | 1919-07-01T04:00:00Z | 1927-09-01T04:42:45Z | yes |
| 50 | America/Santo_Domingo | SDMT | −4:40:00 | 1890-01-01T04:39:36Z | 1933-04-01T16:40:00Z | no |
| 51 | America/Sitka | LMT | −9:01:13 | 1867-10-19T00:31:13Z | 1900-08-20T21:01:13Z | no |
| 52 | America/Yakutat | LMT | −9:18:55 | 1867-10-19T00:31:13Z | 1900-08-20T21:18:55Z | no |
| 53 | Asia/Baghdad | BMT | +2:57:36 | 1889-12-31T21:02:20Z | 1917-12-31T21:02:24Z | no |
| 54 | Asia/Bangkok | BMT | +6:42:04 | 1879-12-31T17:17:56Z | 1920-03-31T17:17:56Z | yes |
| 55 | Asia/Colombo | MMT | +5:19:32 | 1879-12-31T18:40:36Z | 1905-12-31T18:40:28Z | no |
| 56 | Asia/Dhaka | HMT | +5:53:20 | 1889-12-31T17:58:20Z | 1941-09-30T18:06:40Z | no |
| 57 | Asia/Ho_Chi_Minh | PLMT | +7:06:30 | 1906-06-30T16:53:30Z | 1911-04-30T16:53:30Z | yes |
| 58 | Asia/Irkutsk | IMT | +6:57:05 | 1879-12-31T17:02:55Z | 1920-01-24T17:02:55Z | yes |
| 59 | Asia/Jakarta | BMT | +7:07:12 | 1867-08-09T16:52:48Z | 1923-12-31T16:40:00Z | yes |
| 60 | Asia/Jerusalem | JMT | +2:20:40 | 1879-12-31T21:39:06Z | 1917-12-31T21:39:20Z | no |
| 61 | Asia/Kolkata | HMT | +5:53:20 | 1854-06-27T18:06:32Z | 1869-12-31T18:06:40Z | no |
| 62 | Asia/Kolkata | MMT | +5:21:10 | 1869-12-31T18:06:40Z | 1905-12-31T18:38:50Z | no |
| 63 | Asia/Makassar | MMT | +7:57:36 | 1919-12-31T16:02:24Z | 1932-10-31T16:02:24Z | yes |
| 64 | Asia/Manila | LMT | +8:03:52 | 1844-12-31T15:56:08Z | 1899-09-06T04:00:00Z | no |
| 65 | Asia/Pontianak | PMT | +7:17:20 | 1908-04-30T16:42:40Z | 1932-10-31T16:42:40Z | yes |
| 66 | Asia/Singapore | SMT | +6:55:25 | 1900-12-31T17:04:35Z | 1905-05-31T17:04:35Z | yes |
| 67 | Asia/Tbilisi | TBMT | +2:59:11 | 1879-12-31T21:00:49Z | 1924-05-01T21:00:49Z | yes |
| 68 | Asia/Tehran | TMT | +3:25:44 | 1915-12-31T20:34:16Z | 1935-06-12T20:34:16Z | yes |
| 69 | Asia/Yangon | RMT | +6:24:47 | 1879-12-31T17:35:13Z | 1919-12-31T17:35:13Z | yes |
| 70 | Asia/Yekaterinburg | PMT | +3:45:05 | 1916-07-02T19:57:27Z | 1919-07-15T00:14:55Z | no |
| 71 | Atlantic/Azores | HMT | −1:54:32 | 1884-01-01T01:42:40Z | 1912-01-01T02:00:00Z | no |
| 72 | Atlantic/Madeira | FMT | −1:07:36 | 1884-01-01T01:07:36Z | 1912-01-01T01:00:00Z | yes |
| 73 | Atlantic/Stanley | SMT | −3:51:24 | 1890-01-01T03:51:24Z | 1912-03-12T03:51:24Z | yes |
| 74 | Europe/Athens | AMT | +1:34:52 | 1895-09-13T22:25:08Z | 1916-07-27T22:26:08Z | yes |
| 75 | Europe/Brussels | BMT | +0:17:30 | 1879-12-31T23:42:30Z | 1892-05-01T00:00:00Z | yes |
| 76 | Europe/Bucharest | BMT | +1:44:24 | 1891-09-30T22:15:36Z | 1931-07-23T22:15:36Z | yes |
| 77 | Europe/Chisinau | CMT | +1:55:00 | 1879-12-31T22:04:40Z | 1918-02-14T22:05:00Z | no |
| 78 | Europe/Chisinau | BMT | +1:44:24 | 1918-02-14T22:05:00Z | 1931-07-23T22:15:36Z | no |
| 79 | Europe/Dublin | DMT | −0:25:21 | 1880-08-02T00:25:21Z | 1916-05-21T02:25:21Z | yes |
| 80 | Europe/Helsinki | HMT | +1:39:49 | 1878-05-30T22:20:11Z | 1921-04-30T22:20:11Z | yes |
| 81 | Europe/Istanbul | IMT | +1:56:56 | 1879-12-31T22:04:08Z | 1910-09-30T22:03:04Z | no |
| 82 | Europe/Kyiv | KMT | +2:02:04 | 1879-12-31T21:57:56Z | 1924-05-01T21:57:56Z | yes |
| 83 | Europe/Lisbon | Lisbon MT (FORMAT `LMT`) | −0:36:45 | 1884-01-01T00:36:45Z | 1912-01-01T00:00:00Z | yes |
| 84 | Europe/Minsk | MMT | +1:50:00 | 1879-12-31T22:09:44Z | 1924-05-01T22:10:00Z | no |
| 85 | Europe/Moscow | MMT | +2:30:17 | 1879-12-31T21:29:43Z | 1916-07-02T21:29:43Z | yes |
| 86 | Europe/Paris | PMT | +0:09:21 | 1891-03-15T23:50:39Z | 1911-03-10T23:50:39Z | yes |
| 87 | Europe/Prague | PMT | +0:57:44 | 1849-12-31T23:02:16Z | 1891-09-30T23:02:16Z | yes |
| 88 | Europe/Riga | RMT | +1:36:34 | 1879-12-31T22:23:26Z | 1918-04-15T00:23:26Z | yes |
| 89 | Europe/Riga | RMT | +1:36:34 | 1918-09-16T00:23:26Z | 1919-04-01T00:23:26Z | yes |
| 90 | Europe/Riga | RMT | +1:36:34 | 1919-05-22T00:23:26Z | 1926-05-10T22:23:26Z | yes |
| 91 | Europe/Rome | RMT | +0:49:56 | 1866-12-11T23:10:04Z | 1893-10-31T23:00:00Z | yes |
| 92 | Europe/Simferopol | SMT | +2:16:00 | 1879-12-31T21:43:36Z | 1924-05-01T21:44:00Z | no |
| 93 | Europe/Sofia | IMT | +1:56:56 | 1879-12-31T22:26:44Z | 1894-11-29T22:03:04Z | no |
| 94 | Europe/Tallinn | TMT | +1:39:00 | 1879-12-31T22:21:00Z | 1918-01-31T22:21:00Z | yes |
| 95 | Europe/Tallinn | TMT | +1:39:00 | 1919-06-30T23:00:00Z | 1921-04-30T22:21:00Z | yes |
| 96 | Europe/Vilnius | WMT | +1:24:00 | 1879-12-31T22:18:44Z | 1916-12-31T22:36:00Z | no |
| 97 | Europe/Vilnius | KMT | +1:35:36 | 1916-12-31T22:36:00Z | 1919-10-09T22:24:24Z | no |
| 98 | Europe/Warsaw | WMT | +1:24:00 | 1879-12-31T22:36:00Z | 1915-08-04T22:36:00Z | yes |
| 99 | Europe/Zurich | BMT | +0:29:46 | 1853-07-15T23:25:52Z | 1894-05-31T23:30:14Z | no |
| 100 | Indian/Maldives | MMT | +4:54:00 | 1879-12-31T19:06:00Z | 1959-12-31T19:06:00Z | yes |
| 101 | Pacific/Apia | LMT | −11:26:56 | 1892-07-04T11:26:56Z | 1911-01-01T11:26:56Z | no |
| 102 | Pacific/Bougainville | PMMT | +9:48:32 | 1879-12-31T13:37:44Z | 1894-12-31T14:11:28Z | no |
| 103 | Pacific/Easter | EMT | −7:17:28 | 1890-01-01T07:17:28Z | 1932-09-01T07:17:28Z | yes |
| 104 | Pacific/Guam | LMT | +9:39:00 | 1844-12-31T14:21:00Z | 1900-12-31T14:21:00Z | no |
| 105 | Pacific/Kosrae | LMT | +10:51:56 | 1844-12-31T13:08:04Z | 1900-12-31T13:08:04Z | no |
| 106 | Pacific/Pago_Pago | LMT | −11:22:48 | 1892-07-04T11:22:48Z | 1911-01-01T11:22:48Z | no |
| 107 | Pacific/Palau | LMT | +8:57:56 | 1844-12-31T15:02:04Z | 1900-12-31T15:02:04Z | no |
| 108 | Pacific/Port_Moresby | PMMT | +9:48:32 | 1879-12-31T14:11:20Z | 1894-12-31T14:11:28Z | no |
| 109 | Pacific/Rarotonga | LMT | −10:39:04 | 1899-12-25T10:39:04Z | 1952-10-16T10:39:04Z | no |
| 110 | Atlantic/Bermuda | BMT | −4:19:18 | 1890-01-01T04:19:18Z | 1917-04-06T04:19:18Z | yes |
| 111 | America/St_Johns | NST | −3:30:52 | 1884-01-01T03:30:52Z | 1917-04-08T05:30:52Z | yes |
| 112 | America/Goose_Bay | NST | −3:30:52 | 1884-01-01T04:01:40Z | 1918-04-14T05:30:52Z | no |
| 113 | America/Goose_Bay | NST | −3:30:52 | 1919-01-01T03:30:52Z | 1935-03-30T03:30:52Z | no |
| 114 | Europe/Moscow | MMT | +2:31:19 | 1916-07-02T21:29:43Z | 1917-07-01T20:28:41Z | no |

Rows #110–#114 are LM-2 (b) (fix round 1); each ends at the first `isdst = 1` line of `zdump -v` or at the line's
UNTIL.

`ALIASES` (TZ-MAIN 2026f `Link` lines; alias → zone): `America/Atka` → America/Adak, `America/Buenos_Aires` → America/Argentina/Buenos_Aires, `America/Catamarca` → America/Argentina/Catamarca, `America/Cordoba` → America/Argentina/Cordoba, `America/Jujuy` → America/Argentina/Jujuy, `America/Mendoza` → America/Argentina/Mendoza, `Asia/Calcutta` → Asia/Kolkata, `Asia/Dacca` → Asia/Dhaka, `Asia/Istanbul` → Europe/Istanbul, `Asia/Rangoon` → Asia/Yangon, `Asia/Saigon` → Asia/Ho_Chi_Minh, `Asia/Ujung_Pandang` → Asia/Makassar, `Canada/Newfoundland` → America/St_Johns, `Chile/Continental` → America/Santiago, `Chile/EasterIsland` → Pacific/Easter, `Cuba` → America/Havana, `Eire` → Europe/Dublin, `Europe/Bratislava` → Europe/Prague, `Europe/Busingen` → Europe/Zurich, `Europe/Kiev` → Europe/Kyiv, `Europe/Mariehamn` → Europe/Helsinki, `Europe/San_Marino` → Europe/Rome, `Europe/Uzhgorod` → Europe/Kyiv, `Europe/Vatican` → Europe/Rome, `Europe/Zaporozhye` → Europe/Kyiv, `GB` → Europe/London (LM-10), `GB-Eire` → Europe/London (LM-10), `Iran` → Asia/Tehran, `Israel` → Asia/Jerusalem, `Jamaica` → America/Jamaica, `Pacific/Samoa` → Pacific/Pago_Pago, `Poland` → Europe/Warsaw, `Portugal` → Europe/Lisbon, `Singapore` → Asia/Singapore, `Turkey` → Europe/Istanbul, `US/Alaska` → America/Anchorage, `US/Aleutian` → America/Adak, `US/Samoa` → Pacific/Pago_Pago, `W-SU` → Europe/Moscow.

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
Madras (+5:21:10), IST (+5:30), war time (+6:30) and LMT as one-click `fixedOffset` alternatives. The zone test
compares `runtimeZoneOf` ids case-insensitively (§4.4 LM-1; fix round 1), so the backward names `Asia/Calcutta` and
`Asia/Dacca`, the legacy ids `IST`, `BST` and `PLT`, and any letter case (`asia/kolkata`) are these zones.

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

**Re-derived (plan E4b, 2026-12-07).**
- The Asia/Kolkata rows above were checked against an external source, `zdump -v Asia/Kolkata` of TZ-MAIN 2026f
  (§4.4 sources):
  - LMT +5:53:28 until 1854-06-27T18:06:32Z, then HMT +5:53:20 until 1869-12-31T18:06:40Z;
  - MMT +5:21:10 until 1905-12-31T18:38:50Z, then IST +5:30;
  - +6:30 from 1941-09-30T18:30:00Z to 1942-05-14T17:30:00Z and from 1942-08-31T18:30:00Z to 1945-10-14T17:30:00Z.
- Every Kolkata row follows from these intervals.
- The §4.2 resolver on luxon 3.7.2 gives the same rows in Node 25.8.1 (tz 2026a) and in Electron 45.6.1's own
  runtime (tz 2026e, run with `ELECTRON_RUN_AS_NODE=1`). This checks the zone data of both runtimes. It is not a test
  in the Electron main process; §4.2 records that no such test existed.

External vectors for §4.4 (`test/fixtures/external/E4b.json`). Zone offsets are from `zdump -v` of TZ-MAIN 2026f,
coordinates from GN, legal status from the §4.4 sources. "Before E4b" is the pre-E4b rule's result. Default settings.
Offsets are exact to 1e-9 min; UTC instants are rounded to 1 ms.

| Id | Zone | Wall time; place (λ) | Offset (source) | UTC | Notes | Before E4b |
|---|---|---|---|---|---|---|
| brest-1900-pmt | Europe/Paris | 1900-03-10 08:00; Brest (−4.48628°) | +0:09:21 (`iana`) | 07:50:39.000Z | `TIME_LEGAL_MEAN_TIME` FR-1891; birthplace would be −0:17:56.707 | −0:17:56.707 |
| oran-1900-pmt | Africa/Algiers | 1900-06-01 12:00; Oran (−0.63588°) | +0:09:21 (`iana`) | 11:50:39.000Z | FR-1891 (row #1 is not the LMT-line offset, so this rule was already right) | same |
| cork-1900-dmt | Europe/Dublin | 1900-06-01 12:00; Cork (−8.47061°) | −0:25:21 (`iana`) | 12:25:21.000Z | `TIME_LEGAL_MEAN_TIME` IE-1880 | −0:33:52.946 |
| cork-1870-lmt | Europe/Dublin | 1870-06-01 12:00; Cork | −0:33:52.946 (`birthplaceLmt`) | 12:33:52.946Z | before IE-1880 | same |
| lyon-1890-lmt | Europe/Paris | 1890-06-01 12:00; Lyon (4.84789°) | +0:19:23.494 (`birthplaceLmt`) | 11:40:36.506Z | before FR-1891; zone LMT +0:09:21 | same |
| brest-1891-gap | Europe/Paris | 1891-03-15 23:45; Brest | nonexistent | +0:09:21 → 1891-03-15T23:35:39.000Z; −0:17:56.707 → 1891-03-16T00:02:56.707Z | gap 23:32:42.293 → 00:00:00 (wall); chosen candidates are labelled `iana-choice` and `birthplaceLmt` | single, −0:17:56.707 |
| cork-1880-gap | Europe/Dublin | 1880-08-01 23:55; Cork | nonexistent | −0:25:21 → 1880-08-02T00:20:21.000Z; −0:33:52.946 → 1880-08-02T00:28:52.946Z | gap 23:51:28.054 → 00:00:00 (wall) | single, −0:33:52.946 |
| vologda-1900-mmt | Europe/Moscow | 1900-06-01 12:00; Vologda (39.88398°) | +2:39:32.155 (`birthplaceLmt`) | 09:20:27.845Z | `TIME_ZONE_MEAN_TIME_ALTERNATIVE`, MMT +2:30:17, −555.155 s | same, no warning |
| moscow-1900-mmt | Europe/Moscow | 1900-06-01 12:00; Moscow (37.61781°) | +2:30:28.274 (`birthplaceLmt`) | 09:29:31.726Z | no alternative warning (−11.274 s) | same |
| tabriz-1925-tmt | Asia/Tehran | 1925-06-01 12:00; Tabriz (46.2919°) | +3:05:10.056 (`birthplaceLmt`) | 08:54:49.944Z | alternative TMT +3:25:44, +1233.944 s | same, no warning |
| milan-1880-rmt | Europe/Rome | 1880-06-01 12:00; Milan (9.18951°) | +0:36:45.482 (`birthplaceLmt`) | 11:23:14.518Z | alternative RMT +0:49:56, +790.518 s (LM-9 item 2) | same, no warning |
| mandalay-1900-rmt | Asia/Yangon | 1900-06-01 12:00; Mandalay (96.08359°) | +6:24:20.062 (`birthplaceLmt`) | 05:35:39.938Z | `meanTime` RMT present; no warning (+26.938 s < 30 s) | same |
| porto-1900-lisbonmt | Europe/Lisbon | 1900-06-01 12:00; Porto (−8.61097°) | −0:34:26.633 (`birthplaceLmt`) | 12:34:26.633Z | alternative Lisbon MT −0:36:45, −138.367 s | same, no warning |
| izmir-1900-imt | Europe/Istanbul | 1900-06-01 12:00; Izmir (27.13838°) | +1:56:56 (`iana`) | 10:03:04.000Z | alternative birthplace +1:48:33.211, `applied: "zone"`, +502.789 s | same, no warning |
| saotome-1900-lisbonmt | Africa/Sao_Tome | 1900-06-01 12:00; São Tomé (6.7299°) | −0:36:45 (`iana`) | 12:36:45.000Z | alternative birthplace +0:26:55.176, −3820.176 s | same, no warning |
| chennai-1900-mmt | Asia/Kolkata | 1900-01-01 12:00; Chennai (80.27847°) | +5:21:10 (`iana`) | 06:38:50.000Z | `TIME_INDIA_HISTORICAL` only (ORC-T7) | same |
| mumbai-1880-mmt | Asia/Kolkata | 1880-01-01 12:00; Mumbai (72.88261°) | +5:21:10 (`iana`) | 06:38:50.000Z | `TIME_INDIA_HISTORICAL` only; with `indiaHistoricalWarning = false`, the alternative warning with birthplace +4:51:31.826, +1778.174 s (ORC-T6) | same |
| fairbanks-1890-lmt2 | America/Anchorage | 1890-06-01 12:00; Fairbanks (−147.71639°) | −9:50:51.934 (`birthplaceLmt`) | 21:50:51.934Z | second LMT line | −9:59:36 |
| manila-1880-lmt2 | Asia/Manila | 1880-06-01 12:00; Manila (120.9822°) | +8:03:55.728 (`birthplaceLmt`) | 03:56:04.272Z | second LMT line | +8:03:52 |
| manila-1840-dateline | Asia/Manila | 1840-06-01 12:00; Manila | −15:56:04.272 (`birthplaceLmt`, `k = −1`) | 1840-06-02T03:56:04.272Z | American date (PH-1844) | +8:03:55.728, 1840-06-01T03:56:04.272Z |
| cornerbrook-1925-nst | America/St_Johns | 1925-01-15 12:00; Corner Brook (−57.95202°) | −3:30:52 (`iana`) | 15:30:52.000Z | after `lmtLineEnd` (1917-04-08T05:30:52Z) | −3:51:48.485 |
| cornerbrook-1910-lmt | America/St_Johns | 1910-01-15 12:00; Corner Brook | −3:51:48.485 (`birthplaceLmt`) | 15:51:48.485Z | row #111 NST (fix round 1): `meanTime` NST, `TIME_ZONE_MEAN_TIME_ALTERNATIVE` offers −3:30:52, +1256.485 s | same, no warning |
| troll-2020-utc | Antarctica/Troll | 2020-01-15 12:00; Troll (2.535°, `zone.tab`) | +0:00 (`iana`) | 12:00:00.000Z | after `lmtLineEnd` (2005-03-27T01:00:00Z) | +0:10:08.400 |
| saipan-1880-lmt2 | Pacific/Saipan | 1880-06-01 12:00; Saipan (145.7545°) | +9:43:01.080 (`birthplaceLmt`) | 02:16:58.920Z | backzone name, Guam's second LMT line; `TIME_HISTORICAL_ZONE`; TZ-BZ +9:43:00 | +9:39:00 |
| kinshasa-1910-lmt2 | Africa/Kinshasa | 1910-06-01 12:00; Kinshasa (15.31357°) | +1:01:15.257 (`birthplaceLmt`) | 10:58:44.743Z | backzone name; `TIME_HISTORICAL_ZONE` | same |
| monaco-1900 | Europe/Monaco | 1900-06-01 12:00; Monaco (7.42145°) | +0:29:41.148 (`birthplaceLmt`) | 11:30:18.852Z | backzone name: no `LEGAL`, no `meanTime`; `TIME_HISTORICAL_ZONE` | same |

Fix round 1 vectors (same file; ids as in the fixture; the last column is the round-0 E4b result). Coordinates:
GN `cities15000`, `zone.tab` for Iqaluit and Goose Bay (to 5 decimals), and a point 1.79 km west of LM-10's line `L`
for the band. German legal time from RG-1893 and Europe/Berlin's `zdump -v` summer lines; positions from the
generator's own geometry over the OSM-derived line.

| Id | Zone | Wall time; place (λ) | Offset (source) | UTC | Warnings | Before fix round 1 |
|---|---|---|---|---|---|---|
| E4b-LM10-01 | Europe/Paris | 1900-06-01 12:00; Strasbourg (7.74553°) | +0:30:58.927 (`birthplaceLmt`) | 11:29:01.073Z | `TIME_LMT_BIRTHPLACE`, `TIME_TERRITORY_LEGAL_TIME` (offers +1:00) | +0:09:21 (`TIME_LEGAL_MEAN_TIME`) |
| E4b-LM10-02 | Europe/Paris | 1892-06-01 12:00; Metz (6.17269°) | +0:24:41.446 (`birthplaceLmt`) | 11:35:18.554Z | `TIME_LMT_BIRTHPLACE`, `TIME_TERRITORY_LEGAL_TIME` (info: neither PMT nor German time) | +0:09:21 (`TIME_LEGAL_MEAN_TIME`) |
| E4b-LM10-03 | Europe/Paris | 1912-06-01 12:00; Strasbourg (7.74553°) | +0:00 (`iana`) | 12:00:00.000Z | `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-04 | Europe/Paris | 1916-07-01 12:00; Strasbourg (7.74553°) | +1:00 (`iana`) | 11:00:00.000Z | `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-05 | Europe/Paris | 1900-06-01 12:00; band point 48.75° N (6.47°) | +0:09:21 (`iana`) | 11:50:39.000Z | `TIME_LEGAL_MEAN_TIME`, `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-06 | Europe/Paris | 1892-06-01 12:00; band point 48.75° N (6.47°) | +0:09:21 (`iana`) | 11:50:39.000Z | `TIME_LEGAL_MEAN_TIME`, `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-07 | Europe/London | 1900-06-01 12:00; Belfast (-5.92541°) | +0:00 (`iana`) | 12:00:00.000Z | `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-08 | GB | 1900-06-01 12:00; Lisburn (-6.03527°) | +0:00 (`iana`) | 12:00:00.000Z | `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM10-09 | Europe/Belfast | 1900-06-01 12:00; Belfast (-5.92541°) | +0:00 (`iana`) | 12:00:00.000Z | `TIME_HISTORICAL_ZONE`, `TIME_TERRITORY_LEGAL_TIME` | same offset, no territory note |
| E4b-LM2-01 | Atlantic/Bermuda | 1900-06-01 12:00; Hamilton (-64.78303°) | −4:19:07.927 (`birthplaceLmt`) | 16:19:07.927Z | `TIME_LMT_BIRTHPLACE` | same |
| E4b-LM2-02 | America/Goose_Bay | 1900-06-01 12:00; Goose Bay (-60.41667°) | −3:30:52 (`iana`) | 15:30:52.000Z | `TIME_ZONE_MEAN_TIME_ALTERNATIVE` | same |
| E4b-LM2-03 | Europe/Moscow | 1917-01-15 12:00; Moscow (37.61781°) | +2:31:19 (`iana`) | 09:28:41.000Z | `TIME_ZONE_MEAN_TIME_ALTERNATIVE` | same |
| E4b-LM3-07 | America/Iqaluit | 1930-06-01 12:00; Iqaluit (-68.46667°) | −4:33:52.001 (`birthplaceLmt`) | 16:33:52.001Z | `TIME_LMT_BIRTHPLACE` | same offset; the note said `the zone's LMT (+0:00)` |
| E4b-LM3-08 | America/Iqaluit | 1930-06-01 12:00; Iqaluit (-68.46667°) | +0:00 (`iana-zoneLmt`) | 12:00:00.000Z | `TIME_LMT_ZONE` | same |
| E4b-LM3-09 | Antarctica/Troll | 2005-03-01 12:00; Troll (2.535°) | +0:00 (`iana`) | 12:00:00.000Z | none | the +00 line was read as the LMT era up to lmtLineEnd |
| E4b-LM6-06 | America/Montevideo | 1915-06-01 12:00; Salto (-57.95983°) | −3:51:50.359 (`birthplaceLmt`) | 15:51:50.359Z | `TIME_LMT_BIRTHPLACE`, `TIME_ZONE_MEAN_TIME_ALTERNATIVE` | same |
| E4b-LM1-01 | IST | 1880-01-01 12:00; Mumbai (72.88261°) | +5:21:10 (`iana`) | 06:38:50.000Z | `TIME_INDIA_HISTORICAL` | no TIME_INDIA_HISTORICAL, no historicalAlternatives, no meanTime |
| E4b-LM1-02 | IST | 1943-06-01 12:00; Delhi (77.23149°) | +6:30 (`iana`) | 05:30:00.000Z | `TIME_INDIA_HISTORICAL` | no TIME_INDIA_HISTORICAL, no historicalAlternatives |
| E4b-LM1-03 | asia/kolkata | 1880-01-01 12:00; Mumbai (72.88261°) | +5:21:10 (`iana`) | 06:38:50.000Z | `TIME_INDIA_HISTORICAL` | no TIME_INDIA_HISTORICAL (case-sensitive check) |
| E4b-LM1-04 | ECT | 1900-03-10 08:00; Brest (-4.48628°) | +0:09:21 (`iana`) | 07:50:39.000Z | `TIME_LEGAL_MEAN_TIME` | birthplace LMT, TIME_LMT_BIRTHPLACE (PMT read as the LMT line) |
| E4b-LM1-05 | AST | 1890-06-01 12:00; Fairbanks (-147.71639°) | −9:50:51.934 (`birthplaceLmt`) | 21:50:51.934Z | `TIME_LMT_BIRTHPLACE` | zone offset (second LMT line not found) |
| E4b-ZR2-17 | Europe/Stockholm | 1890-06-01 12:00; Gothenburg (11.96679°) | +0:47:52.030 (`birthplaceLmt`) | 11:12:07.970Z | `TIME_HISTORICAL_ZONE`, `TIME_LMT_BIRTHPLACE` | same |

Fix round 2 vectors (same file; Ireland before the 1880 Act, LM-3 step 6 and LM-10; the last column is the fix-round-1
result). Coordinates: GN `cities15000` (Belfast 2655984, Derry 2643736). Lines: `zdump -v` of TZ-MAIN Europe/London and
Europe/Dublin; TZ-BZ Europe/Belfast `-0:23:40 - LMT 1880 Aug 2`. Positions from the generator's own test of the LM-10
ring.

| Id | Zone | Wall time; place (λ) | Offset (source) | UTC | Warnings | Before fix round 2 |
|---|---|---|---|---|---|---|
| E4b-LM10-10 | Europe/London | 1870-06-01 12:00; Belfast (−5.92541°) | −0:23:42.098 (`birthplaceLmt`) | 12:23:42.098Z | `TIME_LMT_BIRTHPLACE` (`the zone's GMT (+00:00)`), `TIME_TERRITORY_LEGAL_TIME` (info) | +0:00 (`iana`), no note |
| E4b-LM10-11 | Europe/London | 1875-06-01 12:00; Derry (−7.30934°) | −0:29:14.242 (`birthplaceLmt`) | 12:29:14.242Z | as E4b-LM10-10 | +0:00 (`iana`), no note |
| E4b-LM10-12 | Europe/London | 1847-11-30 23:50; Belfast | −0:23:42.098 (`birthplaceLmt`) | 1847-12-01T00:13:42.098Z | as E4b-LM10-10 | nonexistent: gap 1847-11-30 23:37:32 → 1847-12-01 00:01:15 |
| E4b-LM10-13 | Europe/Belfast | 1870-06-01 12:00; Belfast | −0:23:42.098 (`birthplaceLmt`) | 12:23:42.098Z | `TIME_HISTORICAL_ZONE`, `TIME_LMT_BIRTHPLACE`, `TIME_TERRITORY_LEGAL_TIME` (info) | +0:00 (`iana`), `TIME_HISTORICAL_ZONE` only |
| E4b-LM10-14 | Europe/London, `lmtPolicy = zoneLmt` | 1870-06-01 12:00; Belfast | +0:00 (`iana-zoneLmt`) | 12:00:00.000Z | `TIME_LMT_ZONE` (`Zone GMT +0:00 used …`), `TIME_TERRITORY_LEGAL_TIME` (warning, offers −0:23:42) | +0:00 (`iana`), no note |
| E4b-LM10-15 | Europe/London | 1880-08-02 00:10; Belfast | nonexistent: +0:00 → 00:10:00.000Z; −0:23:42.098 → 00:33:42.098Z | — | `TIME_NONEXISTENT`, gap 00:01:38.902 → 00:25:21 (wall); the +0:00 choice (`iana-choice`) offers DMT −0:25:21, the −0:23:42.098 choice (`birthplaceLmt`) has the info note | +0:00 (`iana`), DMT offered |

Fix round 3 vectors (same file; LM-10 "Unresolved results" and "Junctions", §4.7 ZR-2 `BACKZONE_STANDARD`, ZR-6).
Coordinates: GN `cities15000` (Tralee 2961123, Berlin 2950159, New York City 5128581, Phoenix 5308655, Honolulu
5856195, Lisbon 2267057, Athens 264371, St. John's 6324733, London 2643743). Offsets: `zdump -v` of TZ-MAIN; standard
offsets: `zdump -v` of TZ-BZ's seven standard names compiled with zic. The generator states the reading on each side
of the transition from the rules of §4.4 and computes candidates, records, positions, `g` and messages itself. Each
unresolved vector carries the §4.3 warning and `TIME_TERRITORY_LEGAL_TIME`; "J" marks the junction message.

| Id | Zone | Wall time; place | Result | Territory note | Before fix round 3 |
|---|---|---|---|---|---|
| E4b-LM10-16 | Europe/Paris | 1911-03-11 00:10; Strasbourg | ambiguous: +0:30:58.927 (23:39:01.073Z) or +0:00 (00:10Z); J, "stayed on German time (+1:00)" | warning, enter +1:00; choices as LM-10 | no note before the choice |
| E4b-LM10-24 | Europe/Paris | 1911-03-10 23:55; Strasbourg | ambiguous, §4.3 message (Paris's clocks also showed 23:55 twice) | warning, enter +1:00 | no note before the choice |
| E4b-LM10-17 | Europe/Paris | 1916-06-14 23:30; Strasbourg | nonexistent, §4.3 (France's summer time) | warning, enter +2:00 | no note |
| E4b-LM10-18 | Europe/Paris | 1916-10-01 23:30; Strasbourg | ambiguous, §4.3 | warning, choose +1:00 | no note |
| E4b-LM10-19 | Europe/London | 1880-08-01 23:50; Tralee | nonexistent; J, gap 1880-08-01 23:46:32 → 1880-08-02 00:25:21 | warning, enter −0:25:21 | "clocks jumped", no note |
| E4b-LM10-20 | Europe/London | 1880-08-02 00:20; Tralee | as E4b-LM10-19 | as E4b-LM10-19 | as E4b-LM10-19 |
| E4b-LM10-15 | Europe/London | 1880-08-02 00:10; Belfast | nonexistent; J (LM-10 example) | warning, enter −0:25:21 | "clocks jumped", no note |
| E4b-LM10-21 | Europe/London | 1916-10-01 02:30; Belfast | ambiguous, §4.3 (London's summer time ends; the +0:00 record is after the period) | warning, Dublin time read twice: enter +0:34:39 or choose +0:00 (fix round 6; fix rounds 3–5: one reading, enter +0:34:39) | no note |
| E4b-LM10-22 | Europe/Paris | 1891-03-16 00:08; border point | ambiguous, §4.3: +0:25:53 or +0:09:21 | warning, band text, choose +0:25:53 | no note |
| E4b-LM10-23 | Europe/London, `zoneLmt` | 1847-12-01 00:00:30; Belfast | nonexistent, §4.3 (London's LMT to GMT) | warning, enter the birthplace's −0:23:42 | no note |

| Id | Zone | Wall time; place | Offset (runtime) | `s(t)` (TZ-BZ) | `TIME_HISTORICAL_ZONE` |
|---|---|---|---|---|---|
| E4b-ZR2-18 | CET | 1900-06-01 12:00; Berlin | +0:00 (Brussels WET) | +1:00 | warning, offers +1:00 |
| E4b-ZR2-19 | CET | 1917-06-01 12:00; Berlin | +2:00 (Brussels CEST) | +2:00 | info |
| E4b-ZR2-20 | MET | 1930-01-15 12:00; Berlin | +0:00 (Brussels WET) | +1:00 | warning, offers +1:00 |
| E4b-ZR2-21 | EST | 1900-06-01 12:00; New York City | −5:19:36 (Panama CMT) | −5:00 | warning, offers −5:00 |
| E4b-ZR2-22 | EST | 1950-06-01 12:00; New York City | −5:00 (Panama EST) | −5:00 | info |
| E4b-ZR2-23 | MST | 1943-06-01 12:00; Phoenix | −6:00 (Phoenix MWT) | −7:00 | warning, offers −7:00 |
| E4b-ZR2-24 | HST | 1930-06-01 12:00; Honolulu | −10:30 (Honolulu HST) | not in the table | info, plain message |
| E4b-ZR2-25 | WET | 1967-06-01 12:00; Lisbon | +1:00 (Lisbon CET 1966–1976) | +0:00 | warning, offers +0:00 |
| E4b-ZR2-26 | EET | 1900-06-01 12:00; Athens | +1:34:54.682 (birthplace, LMT line) | +2:00 | warning, offers +2:00; `TIME_LMT_BIRTHPLACE` |

ZR-6: E4b-ZR6-01 `NST`, 1975-06-01 12:00 at St. John's: +12:00 (Pacific/Auckland) with `TIME_LEGACY_ZONE_ID`;
E4b-ZR6-02 `bst` at London: +6:00 (Asia/Dhaka) with the warning naming `bst`. E4b-LM1-01, -02, -04 and -05 (`IST`,
`ECT`, `AST`) gain the warning at ZR-5 position 2.

Fix round 4 vectors (same file; readings at the wall time, LM-10 `G` and §4.7 ZR-2 `S`; ZR-2's bound `E`; offers
for unresolved results). Coordinates: GN `cities15000` as above, Stockholm 2673730. Offsets: `zdump -v` of TZ-MAIN.
Readings: the generator solves them itself, interval by interval, over `zdump -v` lines (TZ-MAIN Europe/Berlin and
Europe/Dublin for `G`, TZ-BZ's standard names compiled with zic for `S`, TZ-MAIN for a zone's own readings). `E`:
TZ-BZ's `zdump -v` against TZ-MAIN's `zdump -v` of the runtime zone, 1970–2030. The rows of E4b-LM10-19 and
E4b-LM10-24 in the fix-round-3 table give that round's result.

| Id | Zone | Wall time; place | Result | Note (fix round 4) | Before fix round 4 |
|---|---|---|---|---|---|
| E4b-ZR2-27 | WET | 1975-01-01 12:00; Lisbon | +1:00 (Lisbon CET) | `TIME_HISTORICAL_ZONE` warning, `Before 1996-03-31`, offers +0:00 | no notice |
| E4b-ZR2-28 | WET | 1993-01-15 12:00; Lisbon | +1:00 (Lisbon CET, 1992–1996) | warning, offers +0:00 | no notice |
| E4b-ZR2-29 | EET | 1975-07-01 12:00; Athens | +3:00 (Athens EEST) | warning, `Before 1980-09-28`, offers +2:00 | no notice |
| E4b-ZR2-37 | WET | 1996-03-31 00:30; Lisbon | +1:00 (Lisbon CET until 01:00Z) | warning, offers +0:00 (the last hour before `E`) | no notice |
| E4b-ZR2-36 | WET | 1996-06-01 12:00; Lisbon | +1:00 (Lisbon WEST) | none (`t ≥ E`) | same |
| E4b-ZR2-30 | CET | 1916-04-30 23:30; Berlin | +1:00 (Brussels: CEST from 23:00Z) | warning, did not occur in CET (1916-04-30 23:00:00 to 1916-05-01 00:00:00), enter +1:00 or +2:00 (from 2026-12-08: +2:00) | offered +2:00 (`s` at the instant) |
| E4b-ZR2-31 | CET | 1940-04-01 02:30; Berlin | +1:00 (Brussels WEST) | warning, did not occur in CET (02:00:00 to 03:00:00), enter +1:00 or +2:00 (from 2026-12-08: +2:00) | offered +2:00 |
| E4b-ZR2-32 | CET | 1892-05-01 00:30; Berlin | ambiguous: +0:53:38.527 (birthplace, Brussels's BMT has its LMT line's offset) or +0:00 | warning, enter +1:00 | info, no offer |
| E4b-ZR2-33 | CET | 1946-05-19 02:30; Berlin | nonexistent: +2:00 or +1:00 | warning, choose +1:00 | info, no offer |
| E4b-ZR2-34 | CET | 1916-10-01 00:30; Berlin | ambiguous: +2:00 or +1:00 | warning, occurred twice in CET, choose +2:00 or +1:00 | info, no offer |
| E4b-ZR2-35 | Europe/Stockholm | 1878-12-31 23:50; Stockholm | +1:12:16.490 (`birthplaceLmt`) | warning, offers SET +1:00:14 (wall − g = 22:49:46Z, after SET began) | info (the instant, 22:37:43.510Z, is before SET) |
| E4b-LM10-25 | Europe/London | 1916-05-21 02:30; Belfast | nonexistent, §4.3 (London and Dublin both skipped it) | warning, did not occur in Dublin time, enter −0:25:21 or +0:34:39; each choice the same offer | `−0:25:21 at this local time` |
| E4b-LM10-26 | Europe/Paris | 1916-04-30 23:30; Strasbourg | +0:00 (`iana`) | warning, did not occur in German time (1916-04-30 23:00:00 to 1916-05-01 00:00:00), enter +1:00 or +2:00 | offered +2:00 (`g` at the instant) |
| E4b-LM10-27 | Europe/Paris | 1893-03-31 23:50; Strasbourg | +0:30:58.927 (`birthplaceLmt`) | info `<P>` (`G` outside) | warning, offered +1:00 |

Updated, each with `beforeFixRound4`: E4b-LM10-01, -03, -04, -05, -07, -08, -09 and the choices of E4b-LM10-16
(`at this local time`); E4b-LM10-15 (its −0:23:42.098 choice now offers DMT −0:25:21, a warning, as Dublin's clock
read 00:10 then in DMT; its +0:00 choice is reworded); E4b-LM10-19 (rule 3, the info); E4b-LM10-24 (the junction
message, Paris's clocks `showed it twice, at +0:09:21 and then at +0:00`); E4b-ZR2-18, -20, -21 and -23 (the offer
sentence); E4b-ZR2-25 and -26 (also `<E>` and `<Su>`). No applied offset or instant changes.

Owner ruling 3 vectors (2026-12-08; same file, E4b-R3-01 … -25, listed with their sources under LM-10 "Applied legal
time"). The ruling changed E4b-LM10-01 … -30, each with `beforeRuling3` (what the code before the ruling gave); their
rows in the tables above give the values before the ruling. For example E4b-LM10-01 and -03 (Strasbourg 1900, 1912)
now read +1:00 (`territoryLegal`), 11:00:00.000Z, with `TIME_TERRITORY_LEGAL_TIME` alone, and E4b-LM10-07 … -09
(Belfast and Lisburn 1900) −0:25:21 (`territoryLegal`), 12:25:21.000Z; E4b-LM10-10 (Belfast 1870, before the 1880 Act)
keeps its offset and message; its note's data gained `legalApplied: false`.

§4.7 vectors (`TIME_HISTORICAL_ZONE`, `TIME_ETC_GMT_SIGN`, `pinnedResolution`, `zoneRules`) are in the same file and
in §4.7.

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

### 4.7 Zone-rule source, provenance and zone notices (runtime ICU; plan E4b)

Written 2026-12-07 (plan package E4b). The pinned tzdb with backzone (plan E4a) is deferred, so the runtime's ICU
data (§4.2) is the zone-rule source of this release. This subsection says how the app reports that, which births it
flags, and how a saved resolution is reused. Rule ids ZR-1 … ZR-6 are referenced by `test/core/time.test.ts` and
`test/fixtures/external/E4b.json`. Sources: the table at the top of §4.4.

**ZR-1. Provenance.**
- `TimeResolution.zoneRules = {source: "runtime-icu", version: tzdbVersion()}`, where `tzdbVersion()` is
  `process.versions.tz` of the process that resolved the time, or `"unknown"`.
- It is present whenever zone rules were consulted: `timeMode = "zone"` (with or without `pinnedResolution`) and
  `"ishtakala"` (§4.1.1 IK-8). It is absent for `fixedOffset` and `lmt`.
- `TimeResolution.tzdataVersion` is the same version, except under `pinnedResolution` (ZR-4).
- UI wording: `tzdata <version> (ICU)`, for example `tzdata 2026e (ICU)`. The app never claims a pinned tzdb or the
  backzone data in this release.

**ZR-2. `TIME_HISTORICAL_ZONE` (info; a warning where `BACKZONE_LEGAL` or `BACKZONE_STANDARD` applies).**
- Raised when all of these hold:
  - `time.historicalZoneWarning = true` (DEFAULT);
  - `timeMode = "zone"`, or `"ishtakala"` with §4.1.1 IK-8's own message, always info and with no offer (the bound
    `E` is the same; E4c fix round 5; there the instant tested is the sunrise counted from, `S < E`, E4c fix round 6);
  - `place.tz` is in table ZR-T1 (ASCII case-insensitive);
  - `t < E`, where `t` is the resolved UTC instant (under `pinnedResolution`, the pinned one), or for an unresolved
    result the instant of `candidates[0]`, and `E` is 1970-01-01T00:00:00Z, except for the `BACKZONE_STANDARD`
    entries WET (`E` = 1996-03-31T01:00:00Z) and EET (`E` = 1980-09-28T01:00:00Z), fix round 4, below.
  - `E` and the date `<E>` that the message writes come from one function, `historicalZoneBound(place.tz)`
    (`src/engine/time/zoneTables.ts`), for `resolveTime` and the iṣṭakāla path alike (2026-12-08, E4b leftover:
    `timeInput.ts` kept its own copy of the 1970 bound, the kind of drift that left the iṣṭakāla notice on 1970 for
    WET and EET until E4c fix round 5).
- Why: the runtime data merges these zones into another zone's history before 1970 (TZ-TH: pre-1970 timestamps are
  often "wrong or misleading"), while TZ-BZ keeps a separate history for them. TZ-TH calls backzone "less reliable",
  so this release does not apply it. It only says that the birth's zone has another documented history.
- Message: `Before <E> the runtime's tz data (tzdata <version>, ICU) gives <Name> the history of <Main>. IANA's
  backzone file keeps a separate, less reliable history for <Name>; check the time standard on the birth record.`
  - `<E>` is `1970`, or `E`'s date (`1996-03-31` for WET, `1980-09-28` for EET).
  - `<Name>` is `place.tz` as entered and `<Main>` is its row's runtime zone in table ZR-T1.
  - `<version>` is `zoneRules.version`.
- `data: {zone: <Name>, mainDataZone: <Main>, tzdataVersion: <version>, source: "runtime-icu"}`, plus
  `legalOffsetMinutes: g` when a `BACKZONE_LEGAL` entry holds the wall time (below); the warning's `source` is
  `"astro-core §4.7"` (as for ZR-3).
- Offers are read at the wall time `w` as entered, on the backzone's own clock (fix round 4), not at `t`, and an
  unresolved result carries them too. Below, `o` is the applied offset (under a pin, the pinned one). For an offered
  set `X` (one or two offsets), `<X>` = `F(x)` or `F(x₁) or F(x₂)`, and `<Act>` is, against the candidates the result
  can still be given (an unresolved result's candidates; a resolved result's other candidates, none for a single
  solution): `choose <Xc>.` when every `x` has a candidate `c` with `|c − x| < 0.5` min (`<Xc>` names those
  candidates' `F(c)` in the same way); when `X` has two offsets and only one has such a candidate, the two in order,
  `enter F(x₁) as a fixed offset or choose F(c₂).` or `choose F(c₁) or enter F(x₂) as a fixed offset.` (fix round 6,
  the same rule as LM-10's `<Ch>`; no ZR-2 vector reaches it); else `enter <X> as a fixed offset.` Any offer makes the
  notice a **warning**; without one it is info.
  - Changed 2026-12-08 (F6-2 for resolved results, with owner ruling 3): a resolved result always took the `enter`
    form, so after a choice the other candidate was asked for as a fixed offset (`CET` 1944-09-17 02:30 at Brussels
    with `offsetChoice` +1:00: `enter +2:00 as a fixed offset.`, +2:00 being the other candidate). Now `choose +02:00.`
- `BACKZONE_LEGAL` (fix round 1): a backzone history that is a cited legal time. One entry: Europe/Stockholm, Swedish
  Time `SET` +1:00:14 (SE-1878), from 1879-01-01 00:00 LMT (+1:12:12; 1878-12-31T22:47:48Z) to 1900-01-01 00:00 SET
  (1899-12-31T22:59:46Z), TZ-BZ's bounds. The entry holds the wall time when `w − g` lies in those bounds (fix round
  4; before, when they held `t`), that is for the wall times 1878-12-31 23:48:02 … 1899-12-31 23:59:59. Then SET is
  offered (`X = {g}`) when `|o − g| ≥ 0.5` min, or always for an unresolved result, and the message ends with ` Its
  backzone history gives Swedish Time (SET +01:00:14), the legal time of Sweden from 1879-01-01 to 1900-01-01 (law SFS
  1878:14): if the birth record used it, <Act>` (`enter +01:00:14 as a fixed offset.` in every case so far).
- Plan-final E4b's test "Stockholm 1890 → +1:00:14 with no alternatives warning, because SET is a national time" is
  **not met in this release and is deferred with plan E4a**: the runtime gives Europe/Stockholm Berlin's history, so
  1890 resolves to the birthplace's mean time (+1:12:16.490 at Stockholm), and SET is offered, not applied (LM-9
  item 12; vectors E4b-ZR2-11 and E4b-ZR2-17). Applying SET here would be the first offset taken from backzone data,
  which is E4a's scope.
- `BACKZONE_STANDARD` (fix round 3): the backzone names that are fixed standard times, not places. TZ-BZ 2026f: "The
  following zones pretend that standard time extends backward indefinitely into the past, and so are ahistorical. In
  current TZDB these entries are links to geographical locations that agree with the ahistorical zones since 1970",
  followed by `Zone HST -10:00 - HST`, `Zone MST -7:00 - MST`, `Zone EST -5:00 - EST`, `Zone WET 0:00 EU WE%sT`,
  `Zone CET 1:00 C-Eur CE%sT`, `Zone MET 1:00 C-Eur ME%sT` and `Zone EET 2:00 EU EE%sT`. Before 1970 the runtime gives
  these names a place's history (table ZR-T1), so before this round a birth of 1900 entered as `EST` got Panama's CMT
  (−5:19:36) and one entered as `CET` got Brussels's WET (+0:00), with an info notice only.
  - Entries: EST, MST, WET, EET, CET, MET, each with standard offset `std` (−5:00, −7:00, +0:00, +2:00, +1:00, +1:00).
    `s(u) = std`, except that CET and MET add 1:00 inside the C-Eur summer intervals, from `zdump -v` of TZ-BZ's CET
    compiled with zic (MET's dump is the same; UTC, half-open): 1916-04-30T22:00Z … 1916-09-30T23:00Z,
    1917-04-16T01:00Z … 1917-09-17T01:00Z, 1918-04-15T01:00Z … 1918-09-16T01:00Z, 1940-04-01T01:00Z …
    1942-11-02T01:00Z, 1943-03-29T01:00Z … 1943-10-04T01:00Z, 1944-04-03T01:00Z … 1944-10-02T01:00Z,
    1945-04-02T01:00Z … 1945-09-16T01:00Z. WET and EET add 1:00 inside the EU summer intervals (fix round 4), from
    `zdump -v` of TZ-BZ's WET and EET compiled with zic (the same UTC instants for both, each at 01:00Z):
    1977-04-03 … 1977-09-25, 1978-04-02 … 1978-10-01, 1979-04-01 … 1979-09-30, 1980-04-06 … 1980-09-28,
    1981-03-29 … 1981-09-27, 1982-03-28 … 1982-09-26, 1983-03-27 … 1983-09-25, 1984-03-25 … 1984-09-30,
    1985-03-31 … 1985-09-29, 1986-03-30 … 1986-09-28, 1987-03-29 … 1987-09-27, 1988-03-27 … 1988-09-25,
    1989-03-26 … 1989-09-24, 1990-03-25 … 1990-09-30, 1991-03-31 … 1991-09-29, 1992-03-29 … 1992-09-27,
    1993-03-28 … 1993-09-26, 1994-03-27 … 1994-09-25, 1995-03-26 … 1995-09-24, 1996-03-31 … 1996-10-27 (the
    EU rules begin in 1977; later intervals are never read, as `E` comes first).
  - WET and EET after 1970 (fix round 4). The TZ-BZ comment's "agree … since 1970" holds for EST, MST, CET and MET,
    not for these two. `zdump -v` of TZ-BZ's WET and EET (zic) against the runtime's `Intl` offsets of the same names
    (Node 25.8.1, tz 2026a, and Electron 45.6.1, tz 2026e: the same transitions), 1970–2030, differing by 30 s or
    more:
    - WET (runtime Europe/Lisbon): 89 964 hours in 20 intervals. +1:00 against +0:00 from 1970-01-01 to
      1976-09-26T00:00Z (Portugal on CET); one week in 1977 (1977-03-27T00:00Z … 1977-04-03T01:00Z) and one hour at
      the autumn change of 1977 and at each change of 1981–1985 (Portugal changed at 00:00Z, the EU rules at 01:00Z); and from
      1992-09-27T01:00Z to 1996-03-31T01:00Z (Portugal on CET: +1:00 against +0:00 in winter, +2:00 against +1:00 in
      summer).
    - EET (runtime Europe/Athens): 10 192 hours in 10 intervals. +3:00 against +2:00 from 1975-04-11T22:00Z to
      1975-11-25T22:00Z and from 1976-04-11T00:00Z to 1976-10-10T00:00Z (Greek summer time before the EU rules), and
      hours to days at the changes of 1977–1980, the last ending 1980-09-28T01:00Z.
    - CET, MET, EST, MST: 0 hours. So `E` is 1996-03-31T01:00:00Z for WET and 1980-09-28T01:00:00Z for EET (the end
      of each name's last interval), and 1970 for the others. Before fix round 4 a birth entered as `WET` on
      1975-01-01 12:00, or as `EET` on 1975-07-01 12:00, got Lisbon's +1:00 or Athens's +3:00 with no notice.
  - HST is left out: Hawaii's standard time was −10:30 until 1947-06-08 (TZ-MAIN Pacific/Honolulu, which the runtime
    gives HST), so TZ-BZ's −10:00 before then is not what a record marked HST used. HST keeps the plain info notice.
  - The readings `S` of the wall time on the entry's clock `s` (fix round 4): the offsets `x` with `s(w − x) = x`.
    **One** reading `s`; **twice**, `s₁` then `s₂` (`s₁ > s₂`, an overlap of `s`); **none**, when `w` falls in a gap
    of `s`: `s` changes from `s_b` to `s_a > s_b` at `T` with `T + s_b ≤ w < T + s_a` (`<A>`, `<B>` the clock readings
    `T + s_b` and `T + s_a`, written as in §4.3). `s` is defined at every instant, so one of the three holds.
  - Message for an entry: the first sentence as above, and the second becomes `IANA's backzone file defines <Std> as
    the fixed standard time UTC<F(std)><Su>, extended to every date, which tzdb calls ahistorical; check the time
    standard on the birth record.`, where `<Std>` is the entry's name and `<Su>` is ` (with Central European summer
    time, UTC<F(std + 60)>, in 1916–1918 and 1940–1945)` for CET and MET, ` (with European summer
    time, UTC<F(std + 60)>, from 1977)` for WET and EET (fix round 4), else empty.
  - Offer: `X` is the readings of `S` that are 0.5 min or more from `o`: `{s}` (one) when `|o − s| ≥ 0.5` min;
    `{s₁, s₂}` (twice) when `o` is within 0.5 min of neither, and the other reading when `o` is within 0.5 min of one
    (fix round 5); the sides of `{s_b, s_a}` 0.5 min or more from `o` (none; fix of 2026-12-08, as LM-10 `X_H(o)`: both
    were offered, the one equal to `o` too); for an unresolved result, every reading. An empty `X` is no offer. The
    message then ends with ` <Gs>: if the birth record used <Std>, <Act>`, where `<Gs>` is `At this local time that
    standard time was F(s)` (one), `This local time occurred twice in <Std>, at F(s₁) and then at F(s₂)` (twice), or
    `This local time did not occur in <Std> (its clocks jumped from <A> to <B>)` (none). When `S` is twice and `o` is
    one of its readings, it ends instead with ` <Gs>; F(o), which was used, is the <first|second>: if the birth record
    used <Std> and meant the <second|first>, enter F(x) as a fixed offset.` (`x` the other reading).
  - Fix round 5 (vectors E4b-ZR2-38, -39): `X = {s₁, s₂}` only "when `o` is within 0.5 min of neither", so a wall time
    the standard clock read twice, of which `o` was one reading, got the info notice and no word of the other
    reading. TZ-BZ WET (zic, `zdump -v`) left summer time at 1977-09-25T01:00Z, so `WET 1977-09-25 01:30` occurred
    twice on it, at 00:30Z (+1:00) and at 01:30Z (+0:00); the runtime's Lisbon had changed at 00:00Z and read it once,
    at +0:00. Now: `… This local time occurred twice in WET, at +01:00 and then at +00:00; +00:00, which was used, is the
    second: if the birth record used WET and meant the first, enter +01:00 as a fixed offset.` (warning). EET
    1979-09-30 03:30 (Athens +2:00; TZ-BZ EET +3:00 then +2:00) likewise offers +3:00.
  - Why the wall time (fix round 4): fix round 3 read `s(t)`, at the runtime's instant. Inside TZ-BZ's own spring
    changes that offered an offset under which the entered wall time did not exist. `zdump -v` of TZ-BZ CET:
    `Sun Apr 30 21:59:59 1916 UT = Sun Apr 30 22:59:59 1916 CET`, then `22:00:00 UT = Mon May 1 00:00:00 1916 CEST`;
    and `Mon Apr 1 00:59:59 1940 UT = 01:59:59 CET`, then `01:00:00 UT = 03:00:00 CEST`. `CET 1916-04-30 23:30` (the
    runtime's Brussels gives +1:00) was offered +2:00, which gives 21:30Z, when CET clocks read 22:30; `CET
    1940-04-01 02:30` likewise. Both wall times are in CET's gap, and the notice now says so and offers the side the
    runtime did not apply: `enter +02:00 as a fixed offset.` (fix round 4 offered both sides, +1:00, the offset used,
    included, until the fix of 2026-12-08).
  - `data` adds `standardOffsetMinutes`: `s` when `S` is one reading, else null; when `S` is twice or none, `data`
    also adds `standardReading` (`"twice"` or `"none"`), `standardBeforeMinutes` (`s₁` or `s_b`) and
    `standardAfterMinutes` (`s₂` or `s_a`).
  - Unresolved results (fix round 4). Before, an unresolved result never got the offer, even when neither candidate
    was the standard time: `CET 1892-05-01 00:30` at Berlin is ambiguous between the birthplace's +0:53:38.527 and
    Brussels's +0:00, with an info notice; +1:00 came only once a candidate was chosen. As LM-10 does since fix round
    3, the offer is now made before the choice (`choose` when a candidate is the standard time, as at
    `CET 1946-05-19 02:30`, Brussels's gap, where +1:00 is a candidate).
  - Choice: offered, not applied (owner's ruling requested, §11 item 20; **ruled 2026-12-08**, owner ruling 3: the
    backzone standard offsets stay offered as a warning, not applied). Applying it would take an offset from
    backzone data, which is plan E4a's scope, and a record marked `CET` or `EST` may still have used a local or war
    time.
- Other backzone names get no offered offset, because their backzone offsets are not in the app. Plan E4a will replace
  this notice with its own (backzone offset applied, main-data offset offered).
- Table ZR-T1 holds every name that TZ-BZ 2026f defines by a `Zone` or `Link` line, its `#PACKRATLIST zone.tab
  Link` lines included (136 names), paired with the zone the runtime resolves it to (TZ-MAIN `Link` lines).
  - `Asia/Hanoi` is left out: TZ-MAIN has no such name, and both runtimes reject it as a zone.
  - Checked 2026-12-07: for all 135 names, every 6-hourly offset from 1800 to 2030 is the same as the runtime zone's,
    in Node 25.8.1 (tz 2026a) and Electron 45.6.1 (tz 2026e).
  - The list is the whole backzone file, not only the names in `zone.tab` that `PACKRATLIST=zone.tab` keeps. Every
    name in it is one a user can enter.

Table ZR-T1 (TZ-BZ 2026f names, grouped by the runtime zone that supplies their pre-1970 history):

| Runtime (main-data) zone | Backzone names merged into it before 1970 |
|---|---|
| Africa/Abidjan | Africa/Accra, Africa/Bamako, Africa/Banjul, Africa/Conakry, Africa/Dakar, Africa/Freetown, Africa/Lome, Africa/Nouakchott, Africa/Ouagadougou, Africa/Timbuktu, Atlantic/Reykjavik, Atlantic/St_Helena, Iceland |
| Africa/Johannesburg | Africa/Maseru, Africa/Mbabane |
| Africa/Lagos | Africa/Bangui, Africa/Brazzaville, Africa/Douala, Africa/Kinshasa, Africa/Libreville, Africa/Luanda, Africa/Malabo, Africa/Niamey, Africa/Porto-Novo |
| Africa/Maputo | Africa/Blantyre, Africa/Bujumbura, Africa/Gaborone, Africa/Harare, Africa/Kigali, Africa/Lubumbashi, Africa/Lusaka |
| Africa/Nairobi | Africa/Addis_Ababa, Africa/Asmara, Africa/Asmera, Africa/Dar_es_Salaam, Africa/Djibouti, Africa/Kampala, Africa/Mogadishu, Indian/Antananarivo, Indian/Comoro, Indian/Mayotte |
| America/Argentina/Catamarca | America/Argentina/ComodRivadavia |
| America/Argentina/Cordoba | America/Rosario |
| America/Iqaluit | America/Pangnirtung |
| America/Panama | America/Atikokan, America/Cayman, America/Coral_Harbour, EST |
| America/Phoenix | America/Creston, MST |
| America/Puerto_Rico | America/Anguilla, America/Antigua, America/Aruba, America/Blanc-Sablon, America/Curacao, America/Dominica, America/Grenada, America/Guadeloupe, America/Kralendijk, America/Lower_Princes, America/Marigot, America/Montserrat, America/Port_of_Spain, America/St_Barthelemy, America/St_Kitts, America/St_Lucia, America/St_Thomas, America/St_Vincent, America/Tortola, America/Virgin |
| America/Tijuana | America/Ensenada |
| America/Toronto | America/Montreal, America/Nassau, America/Nipigon, America/Thunder_Bay |
| America/Winnipeg | America/Rainy_River |
| Asia/Bangkok | Asia/Phnom_Penh, Asia/Vientiane, Indian/Christmas |
| Asia/Dubai | Asia/Muscat, Indian/Mahe, Indian/Reunion |
| Asia/Jerusalem | Asia/Tel_Aviv |
| Asia/Kuching | Asia/Brunei |
| Asia/Qatar | Asia/Bahrain |
| Asia/Riyadh | Antarctica/Syowa, Asia/Aden, Asia/Kuwait |
| Asia/Shanghai | Asia/Chongqing, Asia/Chungking, Asia/Harbin |
| Asia/Singapore | Asia/Kuala_Lumpur |
| Asia/Urumqi | Asia/Kashgar |
| Asia/Yangon | Indian/Cocos |
| Australia/Hobart | Australia/Currie |
| Europe/Athens | EET |
| Europe/Belgrade | Europe/Ljubljana, Europe/Sarajevo, Europe/Skopje, Europe/Zagreb |
| Europe/Berlin | Arctic/Longyearbyen, Atlantic/Jan_Mayen, Europe/Copenhagen, Europe/Oslo, Europe/Stockholm |
| Europe/Brussels | CET, Europe/Amsterdam, Europe/Luxembourg, MET |
| Europe/Chisinau | Europe/Tiraspol |
| Europe/Lisbon | WET |
| Europe/London | Europe/Belfast, Europe/Guernsey, Europe/Isle_of_Man, Europe/Jersey |
| Europe/Paris | Europe/Monaco |
| Europe/Zurich | Europe/Vaduz |
| Indian/Maldives | Indian/Kerguelen |
| Pacific/Auckland | Antarctica/McMurdo, Antarctica/South_Pole |
| Pacific/Guadalcanal | Pacific/Pohnpei, Pacific/Ponape |
| Pacific/Guam | Pacific/Saipan |
| Pacific/Honolulu | HST, Pacific/Johnston |
| Pacific/Kanton | Pacific/Enderbury |
| Pacific/Pago_Pago | Pacific/Midway |
| Pacific/Port_Moresby | Antarctica/DumontDUrville, Pacific/Chuuk, Pacific/Truk, Pacific/Yap |
| Pacific/Tarawa | Pacific/Funafuti, Pacific/Majuro, Pacific/Wake, Pacific/Wallis |

What the runtime gives, and what TZ-BZ gives (external vectors in `E4b.json`; the TZ-BZ values are plan E4a's
acceptance targets, not used in this release):

| Zone | Wall time | Runtime offset (this release) | TZ-BZ 2026f offset |
|---|---|---|---|
| Europe/Amsterdam | 1937-01-15 12:00 | +0:00 (Brussels, WET) | +0:19:32 (AMT, Amsterdam Mean Time) |
| Europe/Amsterdam | 1938-06-01 06:00 | +1:00 (Brussels, WEST) | +1:20 (`+0120`, summer time on +0:20) |
| Europe/Oslo | 1965-07-15 12:00 | +1:00 (Berlin, CET) | +2:00 (CEST, Norway 1965 summer time) |
| Atlantic/Reykjavik | 1960-01-15 12:00 | +0:00 (Abidjan, GMT) | −1:00 (`-01`) |
| Europe/Luxembourg | 1910-06-01 12:00 | +0:00 (Brussels, WET) | +1:00 (CET) |
| America/Port_of_Spain | 1943-06-01 12:00 | −3:00 (Puerto Rico, war time) | −4:00 (AST) |
| Africa/Kampala | 1940-06-01 12:00 | +2:45 (Nairobi) | +2:30 (`+0230`) |
| Africa/Kampala | 1950-06-01 12:00 | +3:00 (Nairobi, EAT) | +2:45 (`+0245`) |
| Africa/Dar_es_Salaam | 1940-06-01 12:00 | +2:45 (Nairobi) | +3:00 (EAT) |
| Africa/Dar_es_Salaam | 1950-06-01 12:00 | +3:00 (Nairobi, EAT) | +2:45 (`+0245`) |
| Europe/Stockholm | 1890-06-01 12:00 | birthplace LMT +1:12:16.490 at 18.06871° E (Berlin's LMT era) | +1:00:14 (SET, "Swedish Time", 1879–1900) |
| Pacific/Saipan | 1880-06-01 12:00 | birthplace LMT +9:43:01.08 at 145.7545° E (Guam's second LMT line, §4.4 LM-3 step 1) | +9:43:00 (LMT) |
| Africa/Kinshasa | 1910-06-01 12:00 | birthplace LMT +1:01:15.257 at 15.31357° E (Lagos's second LMT line) | +1:00 (WAT, from 1897-11-09) |
| Europe/Monaco | 1900-06-01 12:00 | birthplace LMT +0:29:41.148 at 7.42145° E (Paris PMT has Paris's LMT offset) | +0:09:21 (PMT, 1892-06-01 to 1911-03-29) |

**ZR-3. `TIME_ETC_GMT_SIGN` (info).**
- Raised when `timeMode = "zone"` and `place.tz` matches `/^etc\/gmt([+-])(\d{1,2})$/i` with `N = int(group 2) ≥ 1`.
  `Etc/GMT+0`, `Etc/GMT-0` and `Etc/GMT` raise nothing, and an offset id such as `+05:00` does not match.
- The zone's offset is `o = −60·N` minutes for `+` and `+60·N` for `−` (TZ-ETC: "Be consistent with POSIX TZ settings
  in the Zone names, even though this is the opposite of what many people expect"; its `Etc/GMT+4` example is
  "4 hours behind UT"). ORC-T3: `Etc/GMT+5` is −18 000 s.
- Message: `Etc/GMT<s><N> means UTC<F(o)>: IANA Etc/GMT names use the POSIX sign, so "+" is west of Greenwich. For
  UTC<F(−o)> use Etc/GMT<s'><N> or a fixed offset.` (`UTC<F(o)>`: `UTC` and `F(o)` with no space between, `UTC−05:00`,
  since 2026-12-09; it read `UTC −5:00`.)
  - `<s>` is the matched sign, `<s'>` the other one, `<N>` is printed without leading zeros, and `F` is §4.4 LM-8's
    format. The id is printed in canonical case whatever the input case.
  - When `Etc/GMT<s'><N>` does not exist (TZ-ETC has `Etc/GMT-1` … `Etc/GMT-14` and `Etc/GMT+1` … `Etc/GMT+12`, so
    this is `Etc/GMT-13` and `Etc/GMT-14`), the last sentence is `For UTC<F(−o)> use a fixed offset.`
- `data: {offsetMinutes: o}`.

**ZR-4. `pinnedResolution` (plan E4 item 4; D3).**
- Read only for `timeMode = "zone"`. For `fixedOffset` and `lmt` it is ignored and `unpinned` is absent. `ishtakala`
  does not consult it (§4.1.1).
- Valid when `offsetMinutes` is finite with `|offsetMinutes| ≤ 1440`, `offsetSource` is one of the seven
  `OffsetSource` values (`territoryLegal` added with owner ruling 3, LM-7), and `tzdataVersion` is a string. Otherwise
  `TimeError("INVALID_INPUT")`. Request to C2/INT (2026-12-08): the IPC validator's copy of the list
  (`src/main/validate/engine.ts`, `OFFSET_SOURCES`) must add `territoryLegal`, or a chart saved on a territory's legal
  clock fails validation on the way back to the engine. The list is now one export, `OFFSET_SOURCES` in
  `src/shared/types/time.ts`, built from a record keyed by every `OffsetSource`, so a new source that is not added
  there fails the typecheck. `resolve.ts` uses it, and the request is now that the validator import it instead of
  keeping a copy.
- `R0` is the full resolution of the same input without the pin (§4.2–§4.4). If `R0` fails with `TIME_UNRESOLVED`
  only because a stale `offsetChoice` matches no candidate, `R0` is recomputed without `offsetChoice`. Any other
  `TimeError` of `R0` is thrown.
- Result:
  - `status = "ok"`, `offsetMinutes = pin.offsetMinutes`, `offsetSource = pin.offsetSource`;
  - `utcMs = wall − pin.offsetMinutes·60 000`; `jdUt`, `jdTt`, `deltaTSeconds` and `utcIso` follow from it with the
    current `time.jdConversion` (§4.1);
  - `candidates = [that instant]`, `gap = null`, `zone = place.tz`;
  - `lmtEra = (pin.offsetSource ∈ {"birthplaceLmt", "iana-zoneLmt"})` (false for `territoryLegal`);
  - `tzdataVersion = pin.tzdataVersion`, the version the applied offset came from. `zoneRules` follows ZR-1 and names
    the runtime's version, used for `R0` and the notices;
  - `historicalAlternatives = R0.historicalAlternatives`; no `meanTime`;
  - `unpinned = {offsetMinutes, offsetSource, jdUt, drift}`: the first three are `R0`'s, all `null` when `R0` is not
    `ok`; `drift` is defined below.
- Warnings: `R0`'s `TIME_JULDAY_LEGACY`, `TIME_ETC_GMT_SIGN`, `TIME_LEGACY_ZONE_ID` (ZR-6, fix round 3) and
  `TIME_INDIA_HISTORICAL`, and `TIME_HISTORICAL_ZONE`
  evaluated at the pinned instant and offset (ZR-2's `t < E` at the pinned instant; its offers read at the wall time
  and compared with the pinned offset, fix round 4), in ZR-5 order. Nothing
  else: the gap, overlap, LMT and territory notes (LM-8, LM-10) describe how an offset is chosen, and the pin
  replaced that choice.
- Drift (for plan E17's chip): `R0` is not `ok`, or `|R0.offsetMinutes − pin.offsetMinutes| > 1e-9`. The engine
  reports it as `unpinned.drift` (added in the E4b implementation, so that the renderer reads it instead of computing
  it; D24).

**ZR-5. Warning order** (`timeMode = "zone"`):
1. `TIME_JULDAY_LEGACY`
2. `TIME_ETC_GMT_SIGN` or `TIME_LEGACY_ZONE_ID` (ZR-6; never both, as no legacy id is an `Etc/GMT` name)
3. `TIME_INDIA_HISTORICAL`
4. `TIME_HISTORICAL_ZONE`
5. `TIME_NONEXISTENT` or `TIME_AMBIGUOUS`
6. `TIME_LMT_BIRTHPLACE` or `TIME_LMT_ZONE`
7. `TIME_LEGAL_MEAN_TIME`
8. `TIME_TERRITORY_LEGAL_TIME` (§4.4 LM-10; fix round 1)
9. `TIME_ZONE_MEAN_TIME_ALTERNATIVE`

Codes 7 and 9 and `TIME_ETC_GMT_SIGN` are raised only in this mode. `TIME_LEGACY_ZONE_ID`, `TIME_HISTORICAL_ZONE` and
(owner ruling 3) `TIME_TERRITORY_LEGAL_TIME` are raised in `ishtakala` too, after its `TIME_ISHTAKALA_RESOLVED` and in
this order (§4.1.1 IK-8; E4c fix round 5: before, `ishtakala` had at most `TIME_HISTORICAL_ZONE` besides it).
`fixedOffset` and `lmt` keep their §4.1 notes.

**ZR-6. `TIME_LEGACY_ZONE_ID` (warning; fix round 3; new code in `types/time`).**
- Raised when `timeMode` is `"zone"` or `"ishtakala"` (§4.1.1 IK-8, E4c fix round 5) and `place.tz` is one of the 25
  `LEGACY_IDS` (§4.4 LM-1; ASCII case-insensitive), at any date.
- Why: these three-letter ids are not tzdb names. ICU accepts them from the JDK's legacy table and reads each one as a
  single zone (LM-1), but tzdb's own abbreviations give the same letters to other zones' times (`zdump -v` of TZ-MAIN
  2026f, 1900–2027): `IST` (read as Asia/Kolkata) is also Europe/Dublin's Irish Standard Time and Asia/Jerusalem's;
  `BST` (read as Asia/Dhaka) is Europe/London's summer time; `NST` (read as Pacific/Auckland) is America/St_Johns's;
  `AST` (read as America/Anchorage) is also America/Halifax's; `CST` (read as America/Chicago) is also Asia/Shanghai's
  and America/Havana's; `PST` (read as America/Los_Angeles) is also Asia/Manila's. Before fix round 3 such an id
  resolved with no notice. The intake's zone field already refuses these ids (`test/ui/parseInput.test.ts`); a saved
  or imported chart, or an IPC caller, can still carry one.
- Message: `<ID> is a legacy three-letter id, not an IANA zone name: the runtime's ICU data reads it as <Zone>. The same
  letters can name another zone's time; if <Zone> is not the birthplace's zone, enter the birthplace's IANA zone
  name.` `<ID>` is `place.tz` as entered and `<Zone>` its `LEGACY_IDS` target.
- `data: {id: <ID>, zone: <Zone>}`; `source: "astro-core §4.7"`.
- Kept under a pin (ZR-4): it is about the id, not about how the offset was chosen.
- Severity warning, not info: the instant itself is in doubt when the id meant another zone. Owner's ruling requested
  (§11 item 20); **ruled 2026-12-08** (owner ruling 3): it stays a warning. `ishtakala` (§4.1.1 IK-8) raises it too since E4c fix round 5: the id's zone decides the date-line
  shift, the sunrise counted from and the echo.

**Engine-derived wall times** (answer to unknown-time §16's request to E4b). `resolveDerivedClockTime` in
`src/engine/time` is `resolveTime` without the §1.3 civil-date range check, for wall times the engine derives itself:
unknown-time UT-2 resolves `D + 1 00:00:00`, which for `D = CIVIL_DATE_MAX` lies one day past the civil range and inside
the §1.3 ephemeris margins. Every other rule of §4.2–§4.7 applies unchanged. User input always goes through
`resolveTime`.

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

> **E5 (label).** The engine computes no KP sub-lords (deferred). The setting must not suggest full Krishnamurti
> Paddhati, so its catalogue entry in `settingsMeta/sky.ts` reads:
> - label: "Krishnamurti ayanāṃśa + Placidus cusps (no sub-lords)";
> - help: "A preset, not full KP. Turning it on sets the ayanāṃśa to Krishnamurti and the bhāva system to
>   Placidus. Both stay individually changeable afterwards. KP sub-lords are not computed."
>
> The behaviour is unchanged (Review log change 12).

### 5.4 High-latitude behaviour

SE-PRG 14 / SE-GEN 6.4: "Placidus and Koch house cusps as well as Gauquelin sectors cannot be computed beyond the
polar circle. In such cases, swe_houses() switches to Porphyry houses ... and returns the error code ERR."
COMPUTED (sweph 2.10.04): Tromsø (69.6492 N, 18.9553 E) 2025-12-21 10:00 UT, `houses_ex2(..., 'P')` →
`flag = −1`, `error = "within polar circle, switched to Porphyry"`, cusps = Porphyry.

Engine rule: if `flag < 0` for any house call, set `houses.warning = r.error`; show the cusps only with the label
"Placidus cusps are not computed beyond the polar circle — Porphyry shown" (`HOUSES_POLAR_FALLBACK`; SE-PRG 14's own
statement; until 2026-12-09 "Placidus undefined at this latitude — Porphyry shown", whose "undefined" is a developer's
word). Whole-sign, Sripati and Lagna remain valid (Lagna always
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

> **E5:** §6.4 defines the polar case precisely: which events exist, which quantities each one enables, and the
> `vedicDayAt` contract. It replaces the `sunriseOnCivilDate`, `sunriseBefore` and `nextSunriseAfter` lines of Review
> log change 7. §6.5 adds moonrise and moonset.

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

### 6.4 The Vedic day and the polar predicate (E5; PF E5 items 1–3)

The Vedic day containing an instant, and which sunrise-anchored quantities exist, are decided here and only here.
E6 (pañcāṅga), E7b (shadbala), E8 (special lagnas) and E4c (iṣṭakāla) consume `vedicDayAt`. None of them
re-derives these flags.

**Notation.**
- λ is the place longitude (east positive) and t is a JD UT. All instants are JD UT.
- `k = geo.dateLineShift` (Review log change 10); 0 when absent.
- The windows are those of Review log change 7:
  ```
  w(t) = floor(t + 0.75 + λ/360)
  A(n) = (n − 0.75) − λ/360
  R(n) = nextRise(A(n))  if that is not NONE and < A(n) + 1,  else NONE    // the sunrise of window n
  ```
- `nextRise` and `nextSet` follow §6.2 for the current `core.sunrise.*` settings: definition, P, T, `useElevation`
  and Review log change 11.

#### 6.4.1 Sunrise of a civil date (PF E5 item 1)

```
sunriseOnCivilDate(Y, M, D):
  J   = julday(Y, M, D, 0h, Gregorian) − k      // ends in .5
  n   = J + 0.5                                 // an integer, exact in IEEE
  jd0 = J − λ/360                               // local mean midnight that starts LMT date (Y, M, D) − k
  r   = R(n)
  return r  if r ≠ NONE and r ≥ jd0,  else NONE
```
- **The PF bound.** R(n) lies in [A(n), A(n) + 1) = [jd0 − 0.25, jd0 + 0.75). So the PF bound `jd0 ≤ r < jd0 + 1`
  reduces to `r ≥ jd0`, and window n + 1 is never consulted.
- **What changed from Review log change 7**, which took "the first of R(n), R(n + 1) that is ≥ jd0":
  - When R(n) is NONE, or R(n) < jd0 (a sunrise in the 6 h before local mean midnight; it occurs only near the polar
    circles), the old rule returned R(n + 1).
  - R(n + 1) is the next date's sunrise. Two dates then shared one sunrise, and the vara was the next date's.
  - Examples at Tromsø (vectors E5-VD-01, -03): 2026-01-18 got the 2026-01-19 sunrise, and 2025-07-21 got the
    2025-07-22 sunrise. Both are now NONE.
  - A sunrise R(n) < jd0 is not the sunrise of date (Y, M, D), but it still starts Vedic day n (§6.4.2). The instants
    from it to local mean midnight carry the weekday of (Y, M, D), one more than the weekday of their LMT date
    (§6.4.3 G6 and the INV-055 resolution).
- **Which day (Y, M, D) is: two frames.** The rule reads (Y, M, D) − k as an **LMT date**, the day from local mean
  midnight jd0 to jd0 + 1. Callers pass the civil date of their clock and the k of that clock (Review log change 10),
  and k corrects whole days only. Within the day the clock differs from local mean time by
  δ = offset − 4λ − 1440·k minutes (|δ| ≤ 12 h; 0 for an LMT chart). Examples: −76 min at Vorkuta on Moscow time, and
  +67 min at Norilsk on Krasnoyarsk time. The rule never uses δ, so on the clock (the **clock frame**) its result
  behaves as follows:
  - **It can lie on the previous clock date.** When δ < 0, a sunrise in the first |δ| of the LMT date falls before
    the clock midnight. Example: Vorkuta (67.4974 N 64.0611 E, MSK), 2020-07-08. The result is Tuesday
    2020-07-07 23:03:35 MSK, which is 00:19:49 local mean time on Wednesday (vector E5-VD-13).
  - **It can be NONE although the Sun rises on that clock date.** There are two kinds:
    - (a) The clock sunrise starts the Vedic day named for the next date. Example: Vorkuta, Tuesday 2020-07-07. The
      midnight sun ends with a sunrise at 23:03:35 MSK, which is Wednesday by local mean time. No Vedic day is named
      for that Tuesday (E5-VD-12).
    - (b) The clock sunrise is the date's own Vedic-day sunrise, but it falls before local mean midnight, so the PF
      bound rejects it. Example: Norilsk (69.3558 N 88.1893 E, KRAT), Saturday 2031-05-24. The Sun rises at
      01:07:10 KRAT, 4.7 s before local mean midnight, and starts the Vedic day named for that Saturday (E5-VD-15).
  - **It never lies on the next clock date**, unless the clock is more than 11 h 43 min ahead of local mean time. A
    sunrise is before 12:17 local mean time.
  - **Measured** (§6.4.4, clock-frame scan):
    - 1 243 of 389 027 non-NONE results lie on the previous clock date;
    - 171 NONE dates have a clock sunrise, 126 of kind (a) and 45 of kind (b).
  - **Consumer duty.** A consumer that shows a civil date's day must label a sunrise on another clock date ("on the
    previous civil date"). It must not present a NONE of kind (a) or (b) as "the Sun does not rise" (Requests to E6a,
    E6b and U1b in the E5 fix-round-1 report). Kind (b) is a consequence of the PF bound `jd0 ≤ r`.
  - **The flag.** `civilDaySunrise(civil, clock, geo, settings)` (`src/engine/vedicDay.ts`, type `CivilDaySunrise`)
    gives these facts, so consumers read them and do not re-derive them. `clock` is the date on the caller's clock (the
    UT instants of its two midnights). It returns `sunrise` (= `sunriseOnCivilDate`), `sunriseClockDate`
    ('previous' / 'same' / 'next') and, for a NONE date, `clockSunrise` with its kind: 'startsNextDay' (a) or
    'beforeLocalMeanMidnight' (b). It searches windows n and n + 1 only. That is complete for a clock less than
    11 h 43 min ahead of local mean time, because R(n − 1) < jd0 − 0.488 d. Tested against a plain rise search from
    the clock midnight at Vorkuta and Norilsk (`test/regression/polar-edge.test.ts`) and against vectors
    E5-VD-12..15.
- **Guarantees.**
  - (G1) A non-NONE result has vara `(n + 1 + k) mod 7`, the weekday of (Y, M, D). This holds in both frames: the
    result is always the sunrise of the Vedic day named for (Y, M, D), wherever it falls on the clock.
  - (G2) Two different civil dates never share a sunrise.

#### 6.4.2 The Vedic day containing an instant (PF E5 item 2)

```
vedicDayIndex(t):
  w = w(t)
  if R(w) ≠ NONE and R(w) ≤ t:   return w
  if R(w − 1) = NONE:            return NONE
  if R(w) ≠ NONE:                return w − 1      // t is before this window's sunrise
  if t < R(w − 1) + 1:           return w − 1      // window w has no sunrise: day w − 1 lasts at most 1 d
  return NONE
sunriseBefore(t) = R(vedicDayIndex(t)), or NONE when the index is NONE
```
- **The PF margin is 0.** The last branch is PF item 2's `t − r < 1 d + margin` with margin = 0. It is the same
  1-day fallback as the `ishta` flag below, so a day can never be "found" but not "ishta-defined".
- **No w − 2 look-back.** Review log change 7 searched windows w, w − 1 and w − 2 with `r > t − 2`. That made a
  "day" of up to 2 days with no sunrise in it.

**Events of day n.** Every instant of the day gives these values bit for bit:
```
sunrise     = R(n)
nextSunrise = R(n + 1)                          // NONE if window n + 1 has none; no further look-ahead
end         = nextSunrise ?? sunrise + 1        // the day's end, used by every rule below
s           = nextSet(sunrise)                  // searched from the canonical sunrise itself (Review log change 7)
sunset      = s  if s ≠ NONE and sunrise < s < end,  else NONE
```
Review log change 7's `nextSunriseAfter` looked at windows w + 1 and w + 2. It is replaced by R(n + 1) alone.

#### 6.4.3 `vedicDayAt(t, geo, settings)`: the contract (PF E5 item 3)

`VedicDay` (`src/shared/types/positions.ts`):
```
n = vedicDayIndex(t)
if n = NONE:
  { sunrise: null, sunset: null, nextSunrise: null, vara: null, dayNight: null,
    flags: { dayParts: false, ishta: false, night: false }, missing: ['sunrise'] }
else:
  sunrise, sunset, nextSunrise as in §6.4.2
  vara     = { index: (n + 1 + k) mod 7, lord: VARA_LORDS[index] }     // 0 = Sunday; never null here
  dayParts = sunset ≠ null                      // sunrise < sunset < end by construction
  night    = sunset ≠ null and nextSunrise ≠ null
  ishta    = true                               // sunrise ≤ t < end by construction of vedicDayIndex
  dayNight = 'day'    if dayParts and t < sunset
           = 'night'  if night and t ≥ sunset
           = null     otherwise
  missing  = the null members of [sunset, nextSunrise], in that order, as 'sunset' | 'nextSunrise'
```
What each flag enables:

| Flag | Defined quantities | Needs |
|---|---|---|
| `vara` (non-null) | weekday and its lord, the day's hora sequence, vāra-based rules (vāra bala, upagraha day lords) | sunrise |
| `ishta` | iṣṭakāla of the instant (t − sunrise against the day length `end − sunrise`), and the ghaṭī-based special lagnas (Hora, Ghaṭī, Bhāva lagna, Prāṇapada) | sunrise |
| `dayParts` | Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit, day horas, day choghaḍiyā, Gulika/Māndi by day | sunrise and sunset |
| `night` | night horas, night choghaḍiyā, Gulika/Māndi by night, `dayNight = 'night'`, kṣaya/vṛddhi (needs `nextSunrise`) | sunset and next sunrise |

- **Conflict resolved: vara needs only the sunrise.** PF item 3 lists vara with the day-part quantities ("defined iff
  sunrise and sunset exist"). But PF's own Tromsø test expects "2025-05-21 12:00 local: vara Wednesday, no dayNight"
  on a day that has a sunrise and no sunset (vector E5-VD-05).
  - The weekday is the day's sunrise-to-sunrise identity (SS 1.36; BPHS-G Ch. 27, the first hora of the day is ruled
    by the weekday lord). It needs no sunset.
  - So `vara` is non-null exactly when the sunrise exists. Only the day-part quantities wait for the sunset.
  - This changes the comment on `VedicDay.vara` ("null exactly when `flags.dayParts` is false") to "null exactly
    when `sunrise` is null".
- **`missing`** lists the events that do not exist for an existing day. With no day at all it is just
  `['sunrise']`: the later events are undefined, not missing.
- **`SUNRISE_POLAR`.** Whoever raises it (pañcāṅga, shadbala, special lagnas, the chart) raises it only when an event it
  needs is missing. It attaches `data.missing` as a **string**: the members of `VedicDay.missing`, in that order (sunrise,
  sunset, nextSunrise), joined with ',' and no spaces, e.g. `'sunset,nextSunrise'`. The string is never empty.
  `ChartWarning.data` holds scalars only (`src/shared/types/warnings.ts`). A raiser that also reports other events
  uses the same encoding for its own list, e.g. panchanga §15.0.2 with the previous day's sunrise and sunset. Severity,
  text and any further `data` keys are the raiser's.
- **`dayNight` is new in `VedicDay`.** The birth pañcāṅga's `dayNight` must be `VedicDay.dayNight`. Today it is
  `jdUt < sunset ? 'day' : 'night'`, which gives "night" on a polar day without a next sunrise.

**Guarantees** (property tests, |φ| 64–72°, all three definitions):
- (G3) Every instant of one Vedic day gives the same `sunrise`, `sunset`, `nextSunrise` and `vara`.
- (G4) `vedicDayAt(sunriseOnCivilDate(D)).sunrise` = `sunriseOnCivilDate(D)` bit for bit. This is the iṣṭakāla
  invariant, §4.1.1 IK-3.
- (G5) If `ishta`, then 0 ≤ t − sunrise < end − sunrise. So the iṣṭakāla is < 60 ghaṭī under `dayFraction`. Under
  `mean24min` it is < 60 ghaṭī only when the day is ≤ 24 h. Near the polar circles a day can be longer: Tromsø
  2025-07-22 lasts 24 h 18 min (vector E5-VD-04). See §4.1.1 IK-5.
- (G6) **The vāra and the civil weekday** (NORTH-STAR INV-055), in both frames of §6.4.1. D(t) is the date number of t
  in the frame:
  - **LMT frame:** D = floor(t + 0.5 + λ/360) + k.
  - **Clock frame:** D = floor(t + 0.5 + off/1440), with off the clock's UTC offset in minutes at t (the zone's
    offset, or the chart's fixed offset; LMT for an LMT chart).

  The civil weekday is wd = (D + 1) mod 7. N = D − k is the window of the Vedic day named for that date. For every t
  whose vara is non-null:
  ```
  vara = (wd + 1) mod 7   if R(N + 1) ≠ NONE and R(N + 1) ≤ t     // the next date's Vedic day began before this date's midnight
       = (wd − 1) mod 7   else if R(N) = NONE or t < R(N)         // the Vedic day named for this date has not begun
       = wd               otherwise
  ```
  - **Why.** vara = (n + 1 + k) mod 7 for the day n of t, and n ∈ {N − 1, N, N + 1}.
  - **LMT frame.** n ∈ {N − 1, N, N + 1} always holds. t lies in [R(n), end), and that lies inside
    [A(n), A(n) + 2) = [jd0 − 0.25, jd0 + 1.75), with jd0 the local mean midnight that starts LMT date n.
  - **Clock frame.** It holds whenever the clock is less than 11 h 43 min ahead of local mean time (after k).
    - n = N − 2 needs a clock that far ahead. Day N − 2 ends before 12:17 local mean time on LMT date N − 1, at
      R(N − 1) or at R(N − 2) + 1, and a sunrise comes before 12:17 local mean time.
    - n = N + 2 is impossible. It needs t ≥ R(N + 2) ≥ A(N + 2), which is 18:00 local mean time on LMT date N + 1.
  - **`varaCivilShift`.** `varaCivilShift(day, civilDate)` (`src/engine/vedicDay.ts`, type `VaraCivilShift`) returns the
    clock-frame class: +1, −1 or 0 (−2 beyond 11 h 43 min). It is exact, because the weekday difference mod 7 decides a
    shift in −2…+1. Consumers that label the vāra against the civil weekday (the birth pañcāṅga's `vara`, the chart
    header's vāra note) read it and do not re-derive it.
- (G1), (G2) from §6.4.1.

**INV-055 at the polar edge and on zone clocks (resolution, E5 reconcile; corrected in E5 fix round 1).** NORTH-STAR
INV-055 says the vara is wd or wd − 1, and wd − 1 iff local midnight ≤ t < sunrise. G6 agrees in both frames, except
for its first line (the "+1 class"). An instant after a sunrise that falls before the midnight starting the date its
Vedic day is named for already has the next weekday.
- **LMT frame** (midnight = local mean midnight). The +1 class runs from a window sunrise R(n) < jd0 (§6.4.1) to jd0.
- **Clock frame** (midnight = the clock's midnight, the "local midnight" of INV-055 for a zone-clock chart). The +1
  class runs from such a sunrise to the clock midnight. It has two causes:
  - (i) the LMT case above, moved by δ;
  - (ii) a clock that runs behind local mean time (δ < 0). Every window sunrise in the first |δ| after local mean
    midnight falls on the previous clock date.
- **Shared condition.** Both causes need a sunrise within minutes or about an hour of midnight, so both occur only at
  high latitudes near the start and end of the midnight sun. Cause (ii) is far more frequent and lasts longer
  (§6.4.4, clock-frame scan).
- **Why the next weekday.** The vāra changes at sunrise (NORTH-STAR CAN-040; SS 1.36 counts the civil day "from rising
  to rising of the sun"), and consecutive Vedic days carry consecutive weekdays, so the hora sequence runs on (the
  25th hora lord is the next vara's lord, NORTH-STAR §2.16). The two alternatives each break one of these:
  - naming the day by the civil weekday of its sunrise gives two Vedic days of one weekday in a row;
  - not counting that sunrise as a day start (R(n) := NONE when R(n) < jd0) keeps the previous day running after a
    real sunrise, and leaves the next civil date without any vāra.
- **Where it happens, LMT frame.** Only near the polar circles, when the apparent midnight comes before the mean midnight
  (equation of time > 0) and the Sun's lowest point grazes the horizon. Measured on the §6.4.4 grid (COMPUTED, the
  oracle `astro.py` / `sunwin.py`; the TypeScript engine gives the same events, §6.6 cross-check): 21 of the 89 951
  window sunrises fall before local mean midnight (hinduGeometric 9, discCentreRefracted 7, upperLimbRefracted 5),
  at most 11.1 min before it (upperLimbRefracted, 70.5° S 100° E, 2025-11-15). Twenty are at 67–72° S in November
  and December; one is at 70.5° N on 2025-05-17 (0.19 min). The G6 relation held for every one of 1 438 723 probe
  instants in a day (63 of them in the first line).
- **Example** (COMPUTED, both implementations): 67° S 0°, hinduGeometric, λ = 0 so LMT = UT. Wednesday 2025-12-10 has
  its sunrise at 00:13:46.4 and its sunset at 23:49:19.0; the Sun's centre rises again at 23:56:35.6. That sunrise
  starts Thursday's Vedic day, which has no sunset and no next sunrise (the midnight sun begins) and so ends at
  2025-12-11 23:56:35.6. Instants from 23:56:35.6 to 24:00 on Wednesday have vāra Thursday. Thursday 2025-12-11 has no
  sunrise of its own (§6.4.1: `sunriseOnCivilDate` is NONE); its instants up to 23:56:35.6 have vāra Thursday.
- **Where it happens, clock frame.** Measured on the clock-frame scan of §6.4.4 (COMPUTED, oracle):
  - 1 255 of 389 084 window sunrises fall on an earlier clock date than the date their Vedic day is named for: 1 243
    from cause (ii) and 12 from cause (i).
  - On that grid the latest is 74.3 min before the clock midnight (discCentreRefracted, 68° N 64.06° E, 2025-05-27 22:45:43 MSK).
    hinduGeometric has 402 of them, up to 63.2 min.
  - At Vorkuta (hinduGeometric, 2020–2035) 251 of 4 821 sunrises fall this way, up to 77.5 min before midnight
    (2026-06-04 22:42:27 MSK). That sunrise is also 1.5 min before local mean midnight, so both causes act.
  - G6 held in both frames for every one of the 13 223 192 probe instants that have a vāra. 8 805 of them are in the
    clock-frame +1 class and 342 in the LMT-frame +1 class.
- **Example, clock behind local mean time** (vectors E5-VD-12..14; JPL Horizons airless, COMPUTED by both
  implementations). Vorkuta, 67.4974 N 64.0611 E, Moscow time (UTC+3), which is 76 min behind local mean time;
  hinduGeometric.
  - The midnight sun ends on Tuesday 2020-07-07, with a sunset at 22:34 MSK and a sunrise at 23:03:35 MSK. By local
    mean time that sunrise is 00:19:49 on Wednesday, so it starts the Vedic day named for Wednesday.
  - At Tuesday 23:30 MSK the vāra is therefore Wednesday, one more than the civil weekday. `varaCivilShift` is +1.
  - At Tuesday 23:00 MSK there is no Vedic day: the previous sunrise is more than 1 d earlier.
  - `sunriseOnCivilDate` gives NONE for Tuesday 2020-07-07, kind (a). For Wednesday 2020-07-08 it gives the Tuesday
    23:03:35 sunrise, and for Thursday 2020-07-09 the Wednesday 23:17:49 sunrise.
- **The North Star amendment.** plan-final INT item 4 does not list INV-055. The amendment is an explicit Request to INT
  in the E5 fix-round-1 report. It replaces the second sentence of INV-055 with: "The Vedic vara is
  civilWeekday − 1 iff midnight ≤ birth < the sunrise that starts the Vedic day of the birth date (or that day has
  none); civilWeekday + 1 iff the birth follows a sunrise that falls before the midnight starting the date its Vedic
  day is named for (near the polar circles, a sunrise minutes before local mean midnight, or, where the zone clock
  runs behind local mean time, a sunrise between the local mean midnight and the zone midnight); civilWeekday
  otherwise. Midnight and dates are taken in one frame: the zone clock's for a zone-clock chart, local mean time for
  an LMT chart; a clock more than 11 h 43 min ahead of local mean time can also give civilWeekday − 2 (astro-core
  §6.4.3 G6)." Until INT folds it, the E5 acceptance item "INV-055" is met as G6, and the
  orchestrator is asked to accept that wording.

**Search range.** One query runs canonical searches in windows w − 1, w and w + 1 and one sunset search, all inside
[t − 2, t + 2]. That is no wider than before, so the §1.3 margins hold.

#### 6.4.4 Measured effect (COMPUTED, sweph 2.10.04, `p10.cjs`, `p12.cjs`)

- **Scan.** φ = ±64° … ±72° in steps of 0.5°, λ ∈ {−150°, 0°, 100°}, every civil date of 2025, all three
  definitions: 111 996 date–place–definition cases.
- **§6.4.1 rule.** 89 930 sunrises. Vara mismatches: 0. Dates sharing a sunrise: 0.
- **PF item 1 as written** (old candidates R(n), R(n + 1), then `jd0 ≤ r < jd0 + 1`) gives exactly the same result in
  all 111 996 cases. So restricting the rule to window n changes nothing measurable, and it makes G1 hold by
  construction.
- **The Review log change 7 rule** took R(n + 1) on 405 dates, 401 of which then shared their sunrise with the next
  date. The Tromsø vectors E5-VD-01 and -03 are of this kind.
- **That scan is LMT-only.** It dates every instant by local mean time (λ ∈ {−150°, 0°, 100°} with k = 0). It cannot
  show the clock frame of §6.4.1 and §6.4.3.

**Clock-frame scan (E5 fix round 1; COMPUTED, oracle `astro.py` / `sunwin.py`, pyswisseph 2.10.03, zone offsets from
Python `zoneinfo`; script `$SCRATCH/e5f1/zonegrid.py`).**
- **Places.** 26 real high-latitude zone and longitude pairs, at φ 64°–72° in steps of 0.5° in the zone's hemisphere:
  - Moscow time at 30°, 40.5°, 53°, 60° and 64.06° E;
  - Yekaterinburg at 66.6° E; Krasnoyarsk at 88.19° E (Norilsk) and 100° E; Yakutsk at 128.87° E;
    Srednekolymsk at 147.9° E; Anadyr at 169.8° W (k = 1);
  - Anchorage at 156.79° W; Inuvik at 133.72° W; Nuuk at 51.7° W; Reykjavík at 21.9° W;
  - Oslo at 18.96° E and 31.1° E; Helsinki at 27° E;
  - the Antarctic zones Syowa, Mawson, Davis, Casey, Dumont d'Urville, Rothera, Palmer and Troll at their stations'
    longitudes.
- **Clock offsets.** The clocks run from 76 min behind local mean time to 175 min ahead.
- **Coverage.** All three definitions and every clock date of 2025: 389 084 window sunrises and 483 990 day views.
- **Clock date of an instant:** D = floor(t + 0.5 + off/1440). k comes from the offset at local noon, as `dayPanchanga`
  takes it.
- **Results.**

| | hinduGeometric | discCentreRefracted | upperLimbRefracted | total |
|---|---|---|---|---|
| window sunrises on an earlier clock date than their named date (cause ii + i) | 402 (396 + 6) | 444 (439 + 5) | 409 (408 + 1) | 1 255 |
| latest, minutes before the clock midnight | 63.2 | 74.3 | 71.1 | |
| day-view sunrise on the previous clock date (§6.4.1) | 396 | 439 | 408 | 1 243 |
| day view NONE although the Sun rises that clock date: kind (a) + kind (b) | 38 + 10 | 42 + 18 | 46 + 17 | 126 + 45 |
| G6 failures, clock frame / LMT frame (13 223 192 probe instants with a vāra) | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

- **Probe instants per clock date.** The 24 clock hours, the instant before the next clock midnight, and each nearby
  window sunrise together with its two neighbours at ±1e-7 d.
- **Named places, hinduGeometric, 2020–2035** (`$SCRATCH/e5f1/places.py`):
  - Vorkuta (67.4974 N 64.0611 E): 251 of 4 821 sunrises on the previous clock date, up to 77.5 min before midnight;
    16 day views of kind (a), one in each July.
  - Naryan-Mar (67.6713 N 53.087 E): 46 sunrises, up to 29.1 min; 16 day views of kind (a).
  - Norilsk (69.3558 N 88.1893 E): one day view of kind (b), on 2031-05-24.

### 6.5 Moonrise and moonset (E5; PF E5 item 6)

**Definition family.** `core.sunrise.definition` selects the Moon's definition too, with the same P, T and
`useElevation`:

| `sunrise.definition` | Moon `rsmi` bits | Meaning for the Moon |
|---|---|---|
| `hinduGeometric` (default) | `SE_BIT_DISC_CENTER \| SE_BIT_NO_REFRACTION` (768) | centre of the disc on the geometric horizon, no refraction, topocentric, with the Moon's latitude |
| `discCentreRefracted` | `SE_BIT_DISC_CENTER` (256) | centre of the disc, with refraction |
| `upperLimbRefracted` | 0 | upper limb, with refraction (the USNO / almanac moonrise) |

- **Why `hinduGeometric` is not `SE_BIT_HINDU_RISING`.** For the Moon, `SE_BIT_GEOCTR_NO_ECL_LAT` would ignore the
  horizontal parallax (54′–61′) and the latitude (up to 5.3°). That moves moonrise by 20 minutes or more from the
  geometric event at the place.
  - New Delhi 2025-01-01: `SE_BIT_HINDU_RISING` gives 08:15:17 IST. Bits 768 give 08:36:35.8 IST, and JPL Horizons
    (airless, topocentric, disc centre) gives 08:36:35.8 IST (vector E5-MR-02).
  - The Sun's 8.8″ parallax makes the geocentric choice harmless for the Sun. For the Moon it is not harmless.
  - No classical or almanac source defines a "Hindu moonrise" (§11). The rule keeps the Sun's family (disc centre,
    no refraction) and drops only what would misplace the Moon.
- **Elevation and dip.** These follow Review log change 11 exactly.
  - geopos = `[λ, φ, useElevation ? elevation : 0]`.
  - When `useElevation` is on, the elevation is > 0 and the definition is refracted, the engine calls
    `rise_trans_true_hor(…, horhgt = −100)`.
  - For `hinduGeometric`, `useElevation` changes only the topocentric parallax: a height h moves the Moon's direction
    at the horizon by h/Δ (1.34″ for 2500 m), so an event moves by about 0.1 s (COMPUTED, sweph 2.10.04, New Delhi
    2025-07-01 at 2500 m: 0.10 s; `test/regression/sunrise-elevation.test.ts`).
- **The SE call.**
  ```
  moonSearch(t, kind) = rise_trans(t, SE_MOON, null, SEFLG_SWIEPH, (kind = rise ? SE_CALC_RISE : SE_CALC_SET) | bits,
                                   geopos, P, T)          // or rise_trans_true_hor per the dip rule
  ```
  - Flag −2 (no event: circumpolar, or nothing within SE's search horizon) gives NONE. Flag −1 throws.
  - The §1.3 error-text and range assertions apply exactly as for the Sun.

**Canonical windows.** These are the Sun's windows: same `w(t)` and `A(n)`, with the place longitude. Every Moon
event comes from one chained search per window, so its value does not depend on the query instant.
```
E(n, kind):                          // the events of one kind in window n, ascending
  list = []
  e = moonSearch(A(n), kind)
  while e ≠ NONE and e < A(n + 1):
    append e to list
    e = moonSearch(e + 10/1440, kind)     // restart 10 minutes after the event found
  return list
nextMoonEvent(t, geo, s, kind) = the first e ≥ t in E(w(t), kind) ++ E(w(t) + 1, kind),  else null
moonEventsBetween(t0, t1, geo, s) = every e of both kinds in windows w(t0) … w(t1) with t0 ≤ e < t1,
                                    as [{ kind: 'rise' | 'set', jdUt: e }] sorted by jdUt, a rise before
                                    a set at an identical jdUt (a total order; it never occurs in practice)
                                    (requires t0 < t1 and t1 − t0 ≤ 32 d, else RangeError)
```
- **Half-open everywhere.** An event exactly at t counts as next. An event exactly at t1 belongs to the next span.
- **Horizon.** `nextMoonEvent` looks at least 24 h ahead: through A(w(t) + 2) > t + 1. So `null` means "no event of
  this kind in at least the next 24 h", not "never".
  - At Tromsø the Moon stays up or down for days (2025-01-09…01-15 up, 2025-01-22…01-30 down; vectors E5-MR-04,
    -05, -06).
  - A consumer that needs the next event days ahead calls `moonEventsBetween` over the span it needs.
- **Why the 10-minute restart.** A Moon event never follows another of the same kind within 10 minutes, because a
  rise needs a set in between. The restart avoids the post-event search quirk (Review log change 7) and still lets a
  window hold two events of one kind: near the poles a window can contain two rises.
  - SE uses its sampling method (2-hour steps over a 26-hour horizon) beyond |φ| 60°. A rise and set pair less than
    about 2 hours apart at grazing incidence could be missed. None was missed in validation.
- **Validation** (COMPUTED, `p11.cjs`): 90 days at New Delhi, Tromsø and Reykjavík against a brute-force 2-minute
  altitude scan. 0 missing, 0 extra, max |Δ| 1.99 min (the grid step); 395 events. The canonical result does not
  depend on the query instant. By contrast, a raw `rise_trans` started 0.5–5 min after an event at Tromsø returned
  NONE (`p6.cjs`, `p7.cjs`).
- **Consumers.** E6b's civil-day moonrise and moonset are `moonEventsBetween(civil midnight, next civil midnight)`
  in the place's clock. E6b defines that in panchanga.md.

### 6.6 Cross-check section `sky-ext` (E5)

TypeScript `src/engine/dumpExt/sky.ts` `skyExtDump`; oracle `oracle/py/sunwin.py` `sky_ext`. The section uses the
case's calc settings (`dump_settings.calc` applied) and the case's `delta_t` (ARCHITECTURE "Cross-check canonical
dump").

**Places.** Two places per case, P0 and P1, both with the case's lon:
- P0 has φ0 = the case lat and the case alt.
- P1 is a derived high-latitude place: `φ1 = s · (64 + (|φ0| mod 8))`, with s = +1 if φ0 ≥ 0, else −1. `mod` is
  the IEEE remainder of a positive number (JS `%`, Python `%`). Case latitudes lie in [−60, 66], so |φ1| ∈ [64, 72).
  The section thus covers the polar edge for every case, without new case generation.
- P1 stands at a fixed elevation of 1000 m (E5 fix round 1). The section reads an elevation only under
  `core.sunrise.useElevation` (geopos altitude 0 otherwise, §6.1 and §6.5). So the default dump does not change, and
  the `useElevation` patches below take the dip branch of Review log change 11 (and the Moon's parallax under
  `hinduGeometric`) at the polar edge, although every `gen_cases` case has alt 0. At 68.5° N on 2025-03-21 the 1000 m
  dip moves the upperLimbRefracted sunrise 12.2 min earlier (COMPUTED, oracle).
- Both places use `k = dateLineShift(tz_offset_hours · 60, lon)` (Review log change 10).

**Shape.**
```
"sky-ext": {
  "ayanamsa": { "true": float, "mean": float },          // at jd_ut, case settings (USER kind applied); tol 1e-9
  "moon_phase": { "illuminated_fraction", "waxing", "elongation_deg", "phase_angle_deg", "frame" },   // §2.8
  "places": [ place(P0), place(P1) ]
}
place = {
  "lat": φ,
  "civil": { "date": "YYYY-MM-DD", "sunrise_jd": float | null },
  "days": [ day(t) for t in (jd_ut, jd_ut + 0.4, jd_ut − 0.65) ],
  "moon": { "next_rise_jd": float | null, "next_set_jd": float | null,
            "events": [ { "kind": "rise" | "set", "at_jd": float }, … ] }
}
day(t) = { "t_jd": t, "index": n | null, "sunrise_jd", "sunset_jd", "next_sunrise_jd": float | null,
           "vara": 0..6 | null, "flags": { "day_parts", "ishta", "night" }, "missing": [str],
           "day_night": "day" | "night" | null }
```
- **`civil.date`.** N = floor(jd_ut + tz_offset_hours/24 + 0.5), and the date is the Gregorian date whose
  `julday(…, 0h)` is N − 0.5. `civil.sunrise_jd` = `sunriseOnCivilDate(date)`.
- **Moon fields.** `moon.events` = `moonEventsBetween(jd_ut − 1, jd_ut + 1)`. `next_rise_jd` and `next_set_jd` are
  `nextMoonEvent(jd_ut, …)`.
- **Tolerances.** The default rules apply: `_jd` keys 1e-5 d; other floats 1e-9; everything else exact. The index n
  is exact.
- **`ephemerisRange` is not in the section** (§1.3.1: the oracle's SE build differs at 2400).

**Variant file** `oracle/variants/sky.json` (E5): `sections` ["ayanamsa", "bodies", "sky-ext"]. The file holds six
patches:
1. `sunrise.definition` = `discCentreRefracted`;
2. `sunrise.definition` = `upperLimbRefracted`;
3. `upperLimbRefracted` with `useElevation` true (the dip, at P1);
4. `discCentreRefracted` with `useElevation` true (the dip, at P1);
5. `useElevation` true under the default `hinduGeometric` (the Moon's topocentric parallax at P1; the Sun does not
   move);
6. `positions.topocentric` true.

Four more patches are specified but cannot be in the file yet:
- `ayanamsa.mode` = `FAGAN_BRADLEY`;
- `ayanamsa.mode` = `USHA_SHASHI`;
- `USER` with the defaults;
- `USER` with `userAyanT0Kind` `mean` and `userAyanT0Deg` 23.250182778.

The oracle implements `core.ayanamsa.mode` (`astro.sky_settings`), but the leaf is not declared:
- The frozen `oracle/tests/test_dump_registry.py` uses it as its example of an undeclared leaf
  (`astro.PENDING_LEAVES`).
- Until INT gives that test another example leaf (Request in the E5 report), these four patches are swept by a runner
  that declares the leaf in its own process only (`$SCRATCH/e5f1/sweep_e5.py`).
- `oracle/tests/test_astro.py` also covers these modes: the E5-AYA vectors, the §2.5 tables, and `sky-ext` under a USER
  case scope.
- When the leaf is declared, the four patches move into the file.

The official runner `oracle/variants/run.py` stops when `scripts/dump-ts.mjs` exits non-zero. An earlier Request to INT
asked for a longer timeout on `test/integration/dump.test.ts`, because the TypeScript dump of a sweep (all sections for
every patched case) could pass vitest's 60 s test timeout. It is obsolete: `scripts/dump-ts.mjs` now runs the engine
outside the test runner, with no per-test time limit (recorded 2026-12-08 by the time group).

Acceptance: 0 diffs for the 500-case dump, for every patch in the file, and for the four pending patches in the scratch
runner.

### 6.7 E5 test vectors

All expected values come from outside this repository. They are recorded with their sources, the method used to
obtain them and their tolerances in `test/fixtures/external/E5.json`. Summary:

| Id | Rule | Place / instant | Expected (source) |
|---|---|---|---|
| E5-RNG-01..03 | §1.3.1 | bundled block 18 | nominal JD TT 2378496.5 / 2597641.5; civil 1800-02-01 / 2399-11-30 (SE-GEN 2.1.1, USNO JD) |
| E5-AYA-01..06 | §2.4.1 USER | t0 1956-03-21 0h TT; J2000; 1990 | identities, MEEUS 22.a Δψ −3.788", IAE 1989/2019 Lahiri values |
| E5-AYA-07..10 | §2.4.2 FB, US | B1950, J1900 | SE-GEN 2.8.2/2.8.3/2.8.11, Erlewine |
| E5-PT-01..05 | §2.7 | J2000 12:00 UT; 1992-12-20 0h TD | JPL Horizons β and speeds; MEEUS 33.a Venus β; node β = 0 |
| E5-PH-01..09 | §2.8 | 1992-04-12 0h TD; Dec 2024 – Jan 2025 | MEEUS 48.a k = 0.6786; Horizons Illu% and longitudes; USNO phase instants |
| E5-VD-01..16 | §6.4 | Tromsø 69.6489 N 18.95508 E; 67 S 0; Vorkuta 67.4974 N 64.0611 E (MSK); Norilsk 69.3558 N 88.1893 E (KRAT) | JPL Horizons airless Sun-centre crossings (±60 s; Norilsk ±10 s on the geocentric value derived from Horizons); civil weekdays and clock dates |
| E5-MR-01..07 | §6.5 | New Delhi 28.6139 N 77.2090 E; Tromsø | USNO rise/set (upper limb), JPL Horizons airless centre crossings |

**The ±60 s tolerance of the Sun vectors.** SE `hinduGeometric` is geocentric; Horizons is topocentric. At
Tromsø's grazing sunrises the Sun's 8.8″ parallax shifts the event by 10–23 s. Measured |SE − Horizons| over the 8
events of these vectors: 11–22 s, with rises early and sets late, as the parallax predicts. The 1-minute Horizons
steps are interpolated linearly.
- **Vorkuta** (E5-VD-12..14): 13–27 s.
- **Norilsk** (E5-VD-15, -16). On 2031-05-23 the Sun's centre dips only 16.5″ below the horizon, so the parallax
  moves the topocentric rise by 93 s (Horizons 18:08:43 UT).
  - These vectors use the geocentric rise derived from the Horizons elevations instead: a quadratic fit to the 1-minute
    elevations, raised by the solar horizontal parallax 8.686″, gives 18:07:09.9 UT.
  - SE matches it to 0.02 s; the tolerance is 10 s. It lies 4.7 s before local mean midnight, which is what makes
    the date NONE by the PF bound (§6.4.1, kind (b)).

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
  The warning is `COMBUSTION_KALAMSHA_FALLBACK` (info, `data: {body}`), message `No kālāṃśa distance for <id> at this
  latitude (it or the Sun does not rise and set here); ecliptic longitude used` (until 2026-12-09 "Kālāṃśa distance
  undefined for <id> …": "undefined" is a developer's word in a message).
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

### 7.4 Planetary war (graha yuddha): the single definition

**Rewritten by E7a (plan D20, plan-fixes E7 item 2).** This section is the only definition of graha yuddha in the app.
`computeDignity` (`src/engine/dignity.ts`, `grahaYuddha`) is the only detector. Every consumer reads its output
(`DignityResult.yuddha`, `DignityResult.yuddhaExcluded`): Shadbala's Yuddha bala (strength §B3.6), the Dīptādi
"defeated in war" input (jaimini-misc §11.3), and the planet table and inspector chips. No consumer may detect wars
itself, hard-code an orb, or throw on a tie. jaimini-misc §12 and strength §B3.6 point here. Before E7a there were three
contradictory implementations: this one, jaimini-misc §12's group, and a Shadbala loop with a hard-coded `< 1°`, a
`higherLongitude` victor and exceptions on equal latitude or longitude.

Source keys used only in §7.4, besides SS and BPHS-S of the citation table: **BS** = Varahamihira, *Brihat Samhita*
ch. 17, tr. N. Chidambaram Iyer (1884), `https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc228918.html`;
**RAMAN-GBB** = B.V. Raman, *Graha and Bhava Balas*, 13th ed., archive.org item `1050-jyotish-books-with-siderial-zodiac`
(strength spec key RAMAN; OCR text layer); **NS** = `docs/NORTH-STAR.md` §2.10 (design authority, not a classical
source).

#### 7.4.1 Settings: `core.grahaYuddha`

| Key | Values | Default | Meaning | Source |
|---|---|---|---|---|
| `maxSeparationDeg` | number in [0, 30] | **1.0** | A pair qualifies iff its separation is strictly below this. 0 disables graha yuddha. | RAMAN-GBB §76 [V]: "in conjunction and the distance between them is less than one degree". SS 7.19 is the classical analogue, but its interval is not a longitude difference (§7.4.9). |
| `victorRule` | `northernLatitude` \| `lesserLongitude` \| `higherLongitude` \| `brightness` | **`northernLatitude`** (NS §2.10 ★) | First step of the decision chain (§7.4.4). | **DISPUTED** (§7.4.11 item 7). `northernLatitude` (latitude before brightness): C.G. Rajan (BPHS-S notes ch. 11); jagannathhora.com and panchangbodh.com (secondary); NS §2.10. SS 7.21 and BS 17.9 count north as a mark of the victor, but both let the powerful or bright planet win even when it is the southern one (SS 7.21, BS 17.10), so they do not support latitude first. `brightness` (brightness before latitude): BS 17.10; SS 7.21. `lesserLongitude`: RAMAN-GBB §76 [V], BPHS-S notes ch. 11 ("Normally, we are taught"). `higherLongitude`: no primary source located (UNVERIFIED). |
| `venusAlwaysWins` | boolean | **false** | Venus wins every war it takes part in, before the chain. | **DISPUTED** (§7.4.11 item 8). Burgess on SS 7.23 ("Venus is generally victor, whether situated to the north or to the south") and BS 17 footnote 7 ("as Venus is ever bright, he is generally the successful planet") say "generally" and give brightness as the reason. Only secondary sites state it as a rule (jagannathhora.com, panchangbodh.com's calculator). |
| `excludeCombust` | boolean | **false** | A qualifying pair with a combust member (§7.2) is not a war. | No primary source (UNVERIFIED). Basis offered: SS 7.1 assigns a planet's meeting with the Sun to heliacal setting (astamana), not to encounter. |

- `strength.shadbala.yuddha.method` (`bphs` \| `ramanDiameter`) stays in the `yuddha` settings unit: it sets only the
  amount of Yuddha bala, never who is at war or who wins (strength §B3.6).
- The keys this group replaces are removed at defaults epoch 1 (§7.4.8).

#### 7.4.2 Participants

Mars, Mercury, Jupiter, Venus and Saturn only, in this fixed order (`STAR`: Ma, Me, Ju, Ve, Sa). The Sun, the Moon,
Rahu and Ketu never take part. Sources: SS 7.1 "Of the star-planets there take place, with one another, encounter
(yuddha) and conjunction (samāgama)"; BPHS-S notes ch. 11 "The luminaries do not enter into war"; RAMAN-GBB §76 "All
the planets excepting Ravi and Chandra may enter into war".

#### 7.4.3 Condition

For each unordered pair (a, b) of participants, with a before b in `STAR` order:

```
λx  = the chart's sidereal longitude of x (BodyPosition.lon)
βx  = the chart's ecliptic latitude of x (BodyPosition.lat): the same frame as λ, i.e. geocentric unless
      core.positions.topocentric (§2.1)
sep = |signedDiff(λa, λb)|        // §1.4; degrees in [0, 180]; ayanamsa-independent; sign boundaries are ignored
qualifies(a, b)  ⇔  sep < maxSeparationDeg          // strict; no epsilon; equality is not a war
```

A qualifying pair is then classified, in this order:
1. If `excludeCombust` and (`combustion[a].combust` or `combustion[b].combust`): an **exclusion** with reason
   `combust`. The victor is not evaluated. `combust` is the chart's §7.2 result under the chart's combustion settings.
2. Otherwise the victor is decided by §7.4.4. A decided pair is a **war**; an undecided pair is an **exclusion** with
   reason `samagama`.

Three or more planets mutually within the orb: every qualifying pair is evaluated independently, so a planet can win
one war and lose another.

#### 7.4.4 Victor

Steps. Each returns a winner or "undecided". The tie threshold is `1e-9` in each step's unit (degrees for λ and β,
magnitudes for m).

| Step | Rule name | Decides |
|---|---|---|
| N | `northernLatitude` | `|βa − βb| < 1e-9` → undecided. Otherwise the larger (algebraic) β wins: −0.6° is north of −1.1°. |
| L | `lesserLongitude` | `d = signedDiff(λa, λb)`. `|d| < 1e-9` → undecided. `d < 0` → a wins, else b. Zodiacal, not numeric: λa = 359.8, λb = 0.3 gives d = −0.5, so a wins. |
| H | `higherLongitude` | The mirror of L: `d > 0` → a wins, else b; `|d| < 1e-9` → undecided. |
| B | `brightness` | `ma` or `mb` null → undecided. `|ma − mb| < 1e-9` → undecided. The smaller magnitude (brighter) wins. `m` = apparent visual magnitude, SE `swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH)` attribute 4 (geocentric). `chart.ts` always supplies the five magnitudes; a pure call without them treats B as undecided. |

Chains:

| `victorRule` | Chain |
|---|---|
| `northernLatitude` (default) | N, B |
| `brightness` | B, N |
| `lesserLongitude` | L, N, B |
| `higherLongitude` | H, N, B |

```
victor(a, b):
  if venusAlwaysWins and 'Ve' in {a, b}: return (winner 'Ve', rule 'venusAlwaysWins')
  for step in chain[victorRule]:
    w = step(a, b)
    if w != undecided: return (winner w, rule step.name)
  return undecided                                   // samāgama
```

- Why these chains. SS 7.20–21 and BS 17.9–10 list several marks: the victor is northern, brilliant and large, and
  the vanquished is southern, faint and small. When north and brilliance point to different planets, both texts let
  brilliance or power win. SS 7.21 adds "and even in the south if powerful (balin)" (Burgess does not say how power
  is judged). BS 17.10 makes the planet with a "large, bright, shining disc" triumphant "though he might be the
  southern planet". Read this way, the texts are closest to `brightness` (B, then N). The default `northernLatitude`
  (N, then B) is NS §2.10 ★ ("Winner ★: the more northern ecliptic latitude"; "Tie-break by brightness: COULD"). It is
  C.G. Rajan's rule (BPHS-S notes ch. 11: "The one with higher latitude is declared winner") and the reading of
  jagannathhora.com and panchangbodh.com (secondary; panchangbodh.com cites SS VII.21 and BS 17.9–10 for it, without
  the two clauses above). N and B name different victors in about half of all real wars, most often when Venus, the
  brightest of the five, is the southern planet (measurement below; YD-5, YD-6). **DISPUTED**: §7.4.11 item 7.
- The longitude rules are modern conventions (Raman; "normally taught" per Santhanam). They fall back to N, then B:
  Rajan's published example has longitudes equal to the minute and is decided by latitude (vector YD-1). Neither
  longitude rule is used as a fallback of another rule: no source uses it as a tie-breaker.
- N against B (COMPUTED, pyswisseph 2.10.03, Lahiri, geocentric, `e7a-nb-disagree.py`). Every day at 00:00 UT from
  1950-01-01 to 2049-12-31, every pair of Ma, Me, Ju, Ve, Sa with |Δλ| < 1°: 3008 pair-days in 1045 passes (a pass =
  consecutive qualifying days of one pair). N and B name different victors on 1598 pair-days (53.1 %) and in 556
  passes (53.2 %). The brighter planet, which loses under N, is Venus in 272 of those passes (of the 528 passes with
  Venus), Mercury in 142, Jupiter in 78, Mars in 33 and Saturn in 31. Venus is brighter than each of the other four
  on every day from 1900-01-01 to 2099-12-31, by at least 0.49 mag (`e7a-venus-bright.py`). So under `brightness`
  Venus wins every war it takes part in, and `venusAlwaysWins` changes no victor there (only the reported `rule`).
- **Samāgama.** BS 17.11: when both planets are equally bright, large and shining, "the conjunction is known as
  Samāgama", a meeting rather than a fight. The engine reports such a pair as an exclusion with reason `samagama`,
  never a war and never an exception. With real ephemeris positions N practically always decides (a 1e-9° latitude
  tie between two planets is not physically expected); the branch exists for determinism.
- Deliberate changes from the pre-E7a engine: `northernLatitude` used to fall back to `lesserLongitude` after
  brightness, and now ends in samāgama; `brightness` without magnitudes used to throw, and now falls to N; an
  undecidable pair used to throw. The Shadbala loop's `higherLongitude` victor and its exceptions are gone (E7b).

#### 7.4.5 Output

```
DignityResult.yuddha: YuddhaPair[]                  // wars only
YuddhaPair {
  a, b: StarPlanetId               // a before b in STAR order (Ma, Me, Ju, Ve, Sa)
  separationDeg: number            // sep of §7.4.3, unrounded
  latA, latB: number               // βa, βb
  magA, magB: number | null        // apparent magnitudes (null only in pure calls without them)
  winner: StarPlanetId
  loser: StarPlanetId              // {winner, loser} = {a, b}
  rule: 'venusAlwaysWins' | 'northernLatitude' | 'lesserLongitude' | 'higherLongitude' | 'brightness'
}
DignityResult.yuddhaExcluded: YuddhaExclusion[]     // qualifying pairs that are not wars
YuddhaExclusion {
  a, b: StarPlanetId; separationDeg: number
  reason: 'combust' | 'samagama'
  combustA, combustB: boolean      // combustion[a].combust, combustion[b].combust (always filled)
}
```

- Both lists are ordered by (index of a, index of b) in `STAR` order, e.g. (Ma, Sa) before (Me, Ju).
- `rule` different from `victorRule` (and from `venusAlwaysWins`) means a fallback step decided; the UI says so.
- Determinism: the output is a pure function of λ, β, m and the combustion flags. The cross-check (`graha-ext`,
  vargas §1.5.5) compares it exactly (categorical fields) and to 1e-9 (floats). Both sides take m from the app's SE
  build there: pyswisseph 2.10.03's `swe_pheno` differs from sweph 2.10.04's by up to ~1e-5 mag (vargas §12 item 15).

#### 7.4.6 Warnings

| Code | Severity | Emitted | Message | `data` |
|---|---|---|---|---|
| `UNVERIFIED_RULE` | info | once per chart while `victorRule = higherLongitude` | "Graha yuddha victor by higher longitude: no primary source located" | — |
| `UNVERIFIED_RULE` | info | once per chart while `excludeCombust = true` | "Combust planets excluded from graha yuddha: no primary source located" | — |
| `YUDDHA_FALLBACK` | info | per war whose `rule` is neither `victorRule` nor `venusAlwaysWins` | `<A> and <B>: graha yuddha decided by <rule> (<victorRule> could not decide)` | `{a, b, rule, victorRule}` |
| `YUDDHA_SAMAGAMA` | info | per exclusion with reason `samagama` | `<A> and <B> are within the graha yuddha orb but no victor can be decided: samāgama, not a war` | `{a, b, separationDeg}` |

`<A>`, `<B>` are the English names (Mars, Mercury, Jupiter, Venus, Saturn); `<rule>` and `<victorRule>` are the literal
rule names. Source of every row: `astro-core §7.4`. `lesserLongitude`, `brightness` and `venusAlwaysWins` carry no
warning: each has a read source. `northernLatitude` and `venusAlwaysWins` are DISPUTED (§7.4.11 items 7–8), which
the Settings view marks; a dispute is not a missing source, so it raises no `UNVERIFIED_RULE`. Combust exclusions carry no per-pair warning: the user chose the setting, the
`UNVERIFIED_RULE` row says it is active, and `yuddhaExcluded` lists the pairs. The pre-E7a warning "Both jaimini.yuddha
and core.grahaYuddha are customised…" is removed with the group it described.

#### 7.4.7 Consumers

- Shadbala Yuddha bala (strength §B3.6): pairs, `winner` and `loser` from `DignityResult.yuddha` of the same chart; no
  detection. `yuddhaExcluded` pairs get no Yuddha bala.
- Dīptādi (jaimini-misc §11.3): a graha is "defeated in war" iff it is the `loser` of at least one pair.
- Planet table and inspector: "Yd won / lost" with the opponent and `rule`; exclusions are information only.

#### 7.4.8 Settings upgrade (D21, D37; declared in `src/shared/settings/yuddha.ts`)

`REMOVED` (epoch 1; silent):

| Key | `mapTo` | Why |
|---|---|---|
| `jaimini.yuddha.maxSeparationDeg` | `core.grahaYuddha.maxSeparationDeg` | same meaning and range |
| `jaimini.yuddha.winnerRule` | — | `latitudeVenusAlwaysWins` has no single target; the `migrate` step maps it |
| `strength.shadbala.yuddha.victor` | `core.grahaYuddha.victorRule` | both of its values are valid `victorRule` values |
| `strength.shadbala.yuddha.venusAlwaysWins` | `core.grahaYuddha.venusAlwaysWins` | same meaning |

`UPGRADES[1].added`: `core.grahaYuddha.excludeCombust` with `legacy: false` (equal to the default; no behaviour
change). `DEFAULT_CHANGES`: none. The `victorRule` enum gains `higherLongitude` and `brightness`; no entry is needed
for a widened enum.

`UPGRADES[1].migrate(raw, ctx)` runs on settings objects older than epoch 1 (and on saved-chart snapshots, which are
upgraded from epoch 0), before `REMOVED` and `added` (`src/shared/settings/epochs.ts`). It merges the three epoch-0
groups key by key with precedence **core > jaimini > strength** (plan-fixes E7 item 2):

```
C = raw.core.grahaYuddha   J = raw.jaimini.yuddha   S = raw.strength.shadbala.yuddha     (each may be absent)
jr = J.winnerRule if it is one of northernLatitude | brightness | latitudeVenusAlwaysWins, else absent
candidates (in precedence order), each (source key, value), present only if the key is present and valid:
  maxSeparationDeg: C.maxSeparationDeg, J.maxSeparationDeg                      valid: finite number in [0, 30]
  victorRule:       C.victorRule                                                valid: one of the four rules
                    J.winnerRule → (jr == brightness ? 'brightness' : 'northernLatitude')
                    S.victor                                                    valid: northernLatitude | higherLongitude
  venusAlwaysWins:  C.venusAlwaysWins                                           valid: boolean
                    J.winnerRule → (jr == latitudeVenusAlwaysWins)
                    S.venusAlwaysWins                                           valid: boolean
customised = a candidate whose value differs from the new default (1.0, 'northernLatitude', false)
for each field:
  chosen = the first customised candidate (none → the field is left as it is)
  if chosen comes from J or S and C is an object: C[field] = chosen.value
  conflicting = the other customised candidates whose value differs from chosen.value
  if conflicting is not empty:
    ctx.note("core.grahaYuddha.<field>: kept <chosen key> = <stored value>; dropped <key> = <stored value>[, …]
              (graha yuddha settings merged; astro-core §7.4)")
```

- Strength has no separation key: its epoch-0 loop used a hard-coded 1°.
- `<stored value>` is `JSON.stringify` of the stored raw value (so a J candidate prints its `winnerRule` string).
- Invalid values are ignored by `migrate`. `REMOVED` then drops the old key, or moves it with `mapTo` when the
  target is absent, where the loader reports the invalid value against the new key. If C is absent or not an object,
  `migrate` writes nothing and notes nothing, and `mapTo` cannot move either (it writes only inside an existing
  parent group): the old keys are dropped and the loader reports `core.grahaYuddha` as missing or invalid, defaults
  used. Every settings file the app wrote at epoch 0 holds C, so this only concerns hand-edited files.
- Behaviour notes. The merge changes what each consumer used at epoch 0 whenever the old groups were customised
  differently. Epoch 0 used, for `DignityResult.yuddha`, J's group whenever J differed from its defaults (sep from J;
  rule `brightness` iff `jr = brightness`, else `northernLatitude`; Venus iff `jr = latitudeVenusAlwaysWins`), and
  C's group otherwise; and for Shadbala it used `{1.0, S.victor, S.venusAlwaysWins}`. Let M be the merged triple
  (C's valid values where no candidate was chosen; defaults where C is invalid or absent). Then:
  - if M differs from the epoch-0 dignity triple: `ctx.note("Graha yuddha now uses separation < <sep>°, victor
    <rule>, Venus always wins <bool> (was < <sep0>°, <rule0>, <bool0>) (astro-core §7.4)")`;
  - if M differs from the epoch-0 Shadbala triple: `ctx.note("Yuddha bala now uses separation < <sep>°, victor
    <rule>, Venus always wins <bool> (was < 1°, <rule0>, <bool0>) (astro-core §7.4; strength §B3.6)")`.
  Numbers print with JavaScript `String(x)`. Notes are informational and never upgrade issues (D37).
- Tests (plan-final §2 item 5 and §5 E7a):
  1. an epoch-0 `settings.json` holding the full defaults upgrades with no issue, no note and identical chart output;
  2. an epoch-0 file with non-default old keys maps per key as above, reports each conflict, and yields no
     "unknown key" issue;
  3. `migrate` is idempotent on its own output;
  4. examples: J `winnerRule = latitudeVenusAlwaysWins` alone → `victorRule` stays `northernLatitude`,
     `venusAlwaysWins = true`, no conflict note, a Shadbala behaviour note; C `maxSeparationDeg = 1.5` and J
     `maxSeparationDeg = 0.5` → 1.5, one conflict note and both behaviour notes (epoch 0 used 0.5 for dignity and 1 for
     Shadbala); S `victor = higherLongitude` alone → `victorRule = higherLongitude`, a dignity behaviour note, no
     Shadbala note.

#### 7.4.9 Sources (citations corrected by E7a)

- **SS 7.1, 7.18–7.23** (Burgess 1860, read at swaveda.com/texts/surya-siddhanta/7/; 7.20–7.23 re-read 2026-12-07 in
  E7a fix round 1). 7.19: "when the interval is less than a degree, the encounter is named 'dexter' (apasavya)". 7.20:
  "If the interval be more than a degree, it is 'conjunction' (samāgama), if both are endued with power (bala)".
  7.20–21 then describe the vanquished planet: covered, faint, without brilliancy, rough, colourless and situated to
  the south. 7.21: "One situated to the north, having brilliancy, large, is victor (jayin) — and even in the south if
  powerful (balin)". The last clause lets a powerful southern planet win; Burgess's note does not explain how a planet
  is judged "powerful" (§7.4.11 item 7). Burgess on 7.23: "Venus is generally victor, whether situated to the north
  or to the south". Burgess reports that the commentator measures this interval in minutes along the secondary to
  the prime vertical, at the coincidence of observed place (7.18). It is therefore **not** a window in ecliptic
  longitude. The earlier text of this section cited SS 7.19 for the `|Δλ| < 1°` window; that citation is withdrawn.
  The window keeps 1° in longitude, from RAMAN-GBB §76 and NS §2.10 ("sep < 1° in longitude, across sign boundaries").
- **BS 17.9–12** (Chidambaram Iyer 1884, wisdomlib): the southern, dim or small planet is defeated (17.9); the large,
  bright planet wins "though he might be the southern planet" (17.10); equal brightness means samāgama (17.11);
  footnote 7: "as Venus is ever bright, he is generally the successful planet" (re-read 2026-12-07, E7a fix round 1).
- **RAMAN-GBB** (B.V. Raman, *Graha and Bhava Balas*, the strength spec's source RAMAN) §76, pp. 60–61, read in the
  OCR text layer: war when two planets are "in conjunction and the distance between them is less than one degree";
  "The conquering planet is the one whose longitude is less". Example 34: no war in the Standard Horoscope (YD-7).
  Raman's chapter summary says "when two planets are in the same degree" (looser wording, §7.4.11).
- **BPHS-S notes to ch. 11** (Santhanam, printed pp. 125–126): "Normally, we are taught that when two planets are on
  the same degree there occurs a war and the one with lesser longitude is declared winner"; C.G. Rajan: identical
  longitudes to the minute of arc, both latitudes on the same side, "The one with higher latitude is declared winner",
  example of Mars and Saturn on 15 December 1925 (YD-1).
- **BPHS 27.20**: only the transfer of the Shadbala difference (strength §B3.6).
- Secondary (re-read 2026-12-07, E7a fix round 1): jagannathhora.com, "Graha Yuddha (Planetary War)" by P. Chahal
  (an unofficial tutorial site, not by the JHora author): "north wins, Venus excepted, brightness as arbiter in
  doubt"; it attributes the north rule to the Sūrya Siddhānta tradition, the Venus rule to "several authorities"
  (none named), and notes that the texts "disagree more here than almost anywhere else in jyotisha"; "one degree of
  separation within the same sign". panchangbodh.com, "Graha Yuddha (Planetary War) Calculator": 1° in longitude;
  latitude first, citing SS VII.21 and BS 17.9–10; brightness only on an exact latitude tie; its text says Venus "is
  generally the victor", its calculator that Venus wins every war. With Rajan, these are the only sources read that
  put latitude before brightness. The default rests on NS §2.10 ★, which follows them (§7.4.11 item 7). Neither site
  treats combust planets.

Test vectors (COMPUTED `yud.py`, Lahiri; all pairs among Ma, Me, Ju, Ve, Sa with |Δλ| < 1°; default settings except the last column):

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

The table above is unchanged by E7a and stays valid under §7.4.4 (no tie occurs in it).

#### 7.4.10 External vectors (E7a; full records in `test/fixtures/external/E7a.json`)

Expected values come from the publications named; where a value is derived, the derivation uses only the published
facts and the rules above (never this repository's code). β, λ and m quoted in parentheses are an independent
pyswisseph 2.10.03 check (Lahiri), not the expected value.

| # | Source | Instant / input | Published facts | Expected |
|---|---|---|---|---|
| YD-1 | BPHS-S notes ch. 11 pp. 125–126 (C.G. Rajan) | pure inputs as printed: Ma and Sa both λ 209°24′, β Ma +0°21′, Sa +2°25′ (15 Dec 1925, 03:47) | "He declares Saturn as the winner as he has advanced latitude" | war (sep 0 < 1). `northernLatitude`: Sa, rule `northernLatitude`. `lesserLongitude` and `higherLongitude`: L/H undecided (sep 0) → N → Sa, rule `northernLatitude` (fallback). `brightness` without magnitudes: B undecided → Sa by N. (pyswisseph at 1925-12-14 22:17 UT: Δλ −0.009°, β +0.361 / +2.080, m 1.64 / 0.60.) The OCR text prints Saturn "2 N 25", 0.34° more than SE's +2°04.8′, while Mars's "0 N 21" matches SE's +0°21.6′; "2 N 05" misread is likely, but the page image was not checked. The outcome is the same under either value. Saturn is both north and brighter, so YD-1 does not separate N from B (§7.4.11 item 7). |
| YD-2 | Wikipedia "Great conjunction"; britastro.org; timeanddate.com | 2020-12-21 18:20 UT; and 2020-12-21 00:00 UT for the longitude rules | "Jupiter was 0.1° south of Saturn"; minimum separation 6.1′ at 18:20 UTC; 30° east of the Sun; Jupiter overtakes Saturn (conjunction on 21 Dec) | war. `northernLatitude`: Sa (Ju loser). At 00:00 UT (before the conjunction Jupiter trails): `lesserLongitude` Ju, `higherLongitude` Sa. Elongation 30° > orbs 11 / 15: not combust, so `excludeCombust` changes nothing. (β −0.480 / −0.379.) |
| YD-3 | obliquity.com SkyEye March 2023; Astronomy.com "Sky This Month" March 2023 | 2023-03-02 12:00 UT | Venus "less than a degree north of Jupiter on the second day"; Jupiter −2.1, Venus −3.9 | war, reported as a = Ju, b = Ve; `northernLatitude` Ve; `brightness` Ve; `venusAlwaysWins` Ve (rule `venusAlwaysWins`); `lesserLongitude` Ju (the conjunction was in the morning of 2 March, after which Venus, faster, leads). (β Ve −0.606, Ju −1.107.) |
| YD-4 | obliquity.com March 2023; Astronomy.com March 2023; Indiana Univ. Star Trak March 2023 | 2023-03-02 12:00 UT | Mercury "half a degree south of Saturn on 2 March"; "Mercury shines at magnitude –0.6 and Saturn is fainter at 0.8"; the conjunction "takes place only 13° west of the Sun", "both are too close to the Sun to be seen" | Me/Sa qualifies (sep ≈ 0.17). `excludeCombust = false`: war; `northernLatitude` Sa; `brightness` Me; `lesserLongitude` Me (Mercury, faster, has not yet reached Saturn). `excludeCombust = true`: no war; `yuddhaExcluded` = [{a Me, b Sa, reason `combust`, combustA true, combustB true}] (elongation ≈ 12.2–13° < Mercury's direct orb 14 and Saturn's 15). The same chart holds YD-3's war, so with `excludeCombust = false` `yuddha` = [Me/Sa, Ju/Ve] in that order. |
| YD-5 | Astronomy.com "The Sky Today", 12 Aug 2025 | 2025-08-12 08:00 UT (4 A.M. EDT) | "Venus passes 0.9° south of Jupiter"; Venus −4.0, Jupiter −1.9 | war; `northernLatitude` Ju (Ve loser); `brightness` Ve; `venusAlwaysWins = true` Ve. The rules disagree: the default makes the dimmer, northern Jupiter the victor, where SS 7.21 and BS 17.10 make the bright Venus win (§7.4.11 item 7). (Δλ ≈ 0.02 at 06:00 UT; β Ju −0.064, Ve −0.925; elongation 35.7°.) |
| YD-6 | Astronomy.com "The Sky This Week", 9–16 Aug 2024; timeanddate.com | 2024-08-14 17:00 UT (1 P.M. EDT) | "Mars will pass 0.3° due north of the gas giant"; "Jupiter blazes at magnitude –2.2; Mars, at magnitude 0.8"; minimum distance 0.306° | war; `northernLatitude` Ma; `brightness` Ju. The rules disagree: the default makes the dimmer, northern Mars the victor, where SS 7.21 and BS 17.10 make the bright Jupiter win (§7.4.11 item 7). (β Ma −0.388, Ju −0.694; elongation 65.6°.) |
| YD-7 | RAMAN-GBB Ex. 34 (p. 62) | pure inputs: Standard Horoscope Ma 229°31′, Me 181°32′, Ju 84°01′, Ve 171°10′, Sa 124°23′ | "No two planets are in the same longitude. Therefore there is no Yuddhabala." | `yuddha` = [], `yuddhaExcluded` = [] (closest pair Me/Ve 10.4°). |
| YD-8 | obliquity.com SkyEye April 2024 | 2024-04-19 10:00 UT | "Mercury and Venus … come to within 1.7° at 10:00"; "barely 12° away from the Sun" | The pair qualifies (Δλ ≈ 0.07° < 1) although the published minimum angular separation is 1.7°: the window is in longitude, not angular distance (§7.4.11 item 3). `venusAlwaysWins = true`: Ve. Not used for combustion (Mercury, retrograde, is ≈ 12.3° from the Sun, within 0.35° of its retrograde orb 12). |
| YD-9 | BS 17.11 (text clause) | pure inputs: Ma λ 100.0, β +0.5, m 1.0; Sa λ 100.3, β +0.5, m 1.0; neither combust | equal brightness: "the conjunction is known as Samāgama" | `northernLatitude` and `brightness`: `yuddha` = [], `yuddhaExcluded` = [{a Ma, b Sa, reason `samagama`}], warning `YUDDHA_SAMAGAMA`. `lesserLongitude`: war, Ma (rule `lesserLongitude`). |

#### 7.4.11 Open questions (where sources disagree; choice and reason)

1. **Measurement plane of "north".** Ecliptic latitude (chosen), declination, or SS's interval along the secondary
   to the prime vertical. Chosen because Rajan and every modern source read here state the rule in latitude. In YD-3 both
   ecliptic latitude and declination put Venus north (δ +4.23° vs +3.78° at the conjunction, §7.3).
2. **Same side of the ecliptic** (Rajan: "both northern or both southern"). Not applied: no other source read has it,
   and it would cancel pairs such as YD-8 (Mercury north, Venus south). A future setting needs a primary source.
3. **Window shape.** Longitude difference across sign boundaries (chosen; RAMAN-GBB §76, NS) vs "within the same
   sign" (jagannathhora.com), "in the same degree" (Raman's summary, Santhanam's "normally taught"), or angular
   distance (YD-8 shows the difference). PyJHora's `planets_in_graha_yudh` uses yet another test (equal longitude
   with latitude bands of 20″, 1° and 2°) and is not followed.
4. **Lesser vs higher longitude.** Raman §76 and Santhanam's note say lesser; no primary source for higher was
   located. Both are offered (D20), higher with an `UNVERIFIED_RULE` warning; the default stays `northernLatitude`.
5. **`excludeCombust`: either or both members.** Chosen "either" (a combust planet is invisible and cannot be judged
   by brightness or disc, BS 17.9–10). No source states either form; the flag is off by default.
6. **Astronomy.com March 2023** says the true conjunction "takes place when the giant planet is due north of Venus",
   while obliquity.com says Venus is north of Jupiter. The ephemeris (β Ve −0.62 > Ju −1.11; δ +4.23 > +3.78) agrees
   with obliquity.com; YD-3 uses obliquity.com's statement.
7. **DISPUTED: latitude or brightness first (the `victorRule` default).**
   - Brightness over latitude: SS 7.21 ("and even in the south if powerful (balin)") and BS 17.10 ("though he might
     be the southern planet") let the bright, large planet beat the northern one.
   - Latitude first, brightness only as a tie-break: C.G. Rajan (BPHS-S notes ch. 11), jagannathhora.com and
     panchangbodh.com (secondary). NS §2.10 makes this the default ★, with brightness a COULD tie-break.
   - Effect: the two orders name different victors in about half of real wars (§7.4.4: 53.2 % of the passes from
     1950 to 2049). YD-5 has northern Jupiter against bright Venus, and YD-6 northern Mars against bright Jupiter. The
     choice decides who gains and who loses Yuddha bala (strength §B3.6) and who is "defeated in war" for Dīptādi
     (jaimini-misc §11.3).
   - Choice: the default stays `northernLatitude`, because NS §2.10 ★ fixes it. `brightness` is offered as the reading
     closest to both texts. **Owner ruling requested** (E7a fix round 1): keep `northernLatitude` (Rajan, NS), or make
     `brightness` the default (SS 7.21, BS 17.10). A change of default goes through a defaults epoch (D21).
   - The Settings view marks `core.grahaYuddha.victorRule` DISPUTED with these positions.
8. **DISPUTED: Venus always wins** (`venusAlwaysWins`, default `false`).
   - Burgess (note on SS 7.23) and Chidambaram Iyer (BS 17 footnote 7) say only that Venus is "generally" the victor,
     and Iyer gives the reason: Venus is ever bright. The `brightness` rule already gives exactly that, because Venus
     outshines the other four on every day from 1900 to 2099 (§7.4.4).
   - An unconditional rule before all others is stated only by secondary sites: jagannathhora.com ("several
     authorities", none named) and panchangbodh.com's calculator.
   - Kept as an option, off by default. The Settings view marks it DISPUTED.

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

## 9. Experiment scripts (throwaway, under `$SCRATCH/research/`)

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
| `ayanamsa.mode` | `LAHIRI` (1) | §2.4 list incl. `FAGAN_BRADLEY` (0) and `USHA_SHASHI` (4) (E5), `USER` |
| `ayanamsa.userT0JdTt` | 2435553.5 | any JD TT in [jdUtMin, jdUtMax] of §1.3.1 |
| `ayanamsa.userAyanT0Deg` | 23.250221199425269 (E5; was 23.250182778, `DEFAULT_CHANGES` epoch 1) | [−360, 360] |
| `ayanamsa.userAyanT0Kind` | `true` (settings from before epoch 1: `mean`) | `mean` |
| `ayanamsa.display` | `true` | `mean` |
| `nodes.type` | `mean` | `true` |
| `nodes.alwaysRetrograde` | `true` | `false` |
| `positions.topocentric` | `false` | `true` |
| `time.mode` | `zone` | `fixedOffset`, `lmt` |
| `time.lmtPolicy` | `birthplaceLongitude` | `zoneLmt` |
| `time.ambiguityResolution` | `ask` (UI) | `earlier`, `later` (batch only) |
| `time.jdConversion` | `utcToJd` | `julday` |
| `time.indiaHistoricalWarning` | `true` | `false` |
| `time.historicalZoneWarning` | `true` (§4.7 ZR-2) | `false` |
| `houses.rasiChart` | `wholeSign` (fixed) | — |
| `houses.bhavaSystem` | `sripati` | `equalMadhya`, `placidus`, `porphyry` |
| `houses.chalitSystem` | = `houses.bhavaSystem` | same list |
| `kp.enabled` | `false` | `true` (preset: KRISHNAMURTI + placidus; label "Krishnamurti ayanāṃśa + Placidus cusps (no sub-lords)", §5.3) |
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
| `birthTimeUncertaintySec` | 300 | whole seconds 0..21600 (§1.4.2; `boundaryWarningArcmin` REMOVED at epoch 1, §1.4.9) |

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
12. Usha-Shashi primary source: Usha & Shashi, *Hindu Astrological Calculations* (Sagar, 1978). SE took the value
    from Robert Hand and says "We do not have this book" (sweph.h). The value is verified only against SE-GEN 2.8.3
    and Erlewine's 1950.0 table (§2.5.1).
13. The "Hindu" definition of moonrise. No classical or almanac source was found that fixes the Moon's rising
    definition (centre or limb, refraction, parallax). §6.5 `hinduGeometric` (topocentric centre, no refraction)
    is an app convention that keeps the Sun's family. Drik Panchang's moonrise definition was not retrieved.
14. That the Fagan/Bradley "1950.0" epoch is Besselian B1950. SE assumes so (sweph.h: "If '1950.0' means the
    standard epoch B1950"); Erlewine's table is also for B1950.
15. The legal status of the city mean times that §4.4 LM-6 gates or does not list: Rome RMT, Helsinki HMT, Athens
    AMT, Brussels BMT, Argentina CMT (decrees of 1894-08-01 and 1894-09-25 vs tzdb's 1894-10-31), Santiago SMT, Tunis
    PMT, Lisbon MT, Montevideo MMT (Ley 3920 of 1908 names no offset), Saigon PLMT, Zurich BMT, Moscow MMT, Tehran
    TMT and the other `SEGMENTS` rows. The app offers both readings (LM-8) and calls none of them a legal time.
16. Northern Ireland 1847–1916 (§4.4 LM-9 item 6, LM-10). Places there carry Europe/London (GMT from 1847-12-01).
    (a) 1880–1916: Dublin Mean Time was the legal time of all Ireland (Statutes (Definition of Time) Act 1880); a
    warning offered DMT and GMT stayed applied until owner ruling 3 (2026-12-08), which applies DMT and offers Great
    Britain's time in an info note. Which time a given Northern Irish birth record used is still not known.
    (b) 1847-12-01 to 1880-08-02 (fix round 2): the birthplace's mean time is applied, after TZ-MAIN (Europe/Dublin)
    and TZ-BZ (Europe/Belfast), which give Irish places local mean time until 1880-08-02; tzdb itself says it knows
    little about Dublin before the Act, and whether a record of those years used the birthplace's or Dublin's mean
    time is not known. (c) The birthplace clock's change at 1880-08-02 00:25:21Z between the readings of (b) and (a)
    is a gap (Belfast: 23:42), while Ireland's clocks went from local mean time to DMT (TZ-BZ Belfast: an overlap of
    1:41); LM-10 "Junctions". From fix round 3 the message says so and the unresolved result offers DMT; the gap itself
    stays until the owner rules on applying DMT (item 20). Ruled (owner ruling 3): DMT is applied, so the change is
    Ireland's own, from local mean time to DMT (Belfast: an overlap of 1:38.902), and the gap is gone. From ruling R8
    (2026-12-08) it is at 00:00 of the birthplace's own mean time, as TZ-BZ has it for Belfast, so east of Dublin's
    meridian it is an overlap before midnight (Belfast 1880-08-01 23:58:21.099 … 23:59:59.999) and west of it a gap
    after midnight (Derry 1880-08-02 00:00:00 … 00:03:53.241); IE-1880 names no hour, so this reading is tzdb's, not
    the statute's. The same start holds under Europe/Dublin and `Eire` inside Ireland (fix of 2026-12-08; LM-9 item
    6, last bullet), where tzdb itself has one instant, 00:25:21Z, for the island. (d) Fix round 4: Dublin time is read at the wall time
    (LM-10 `G`). The wall times 1916-05-21 02:00 … 02:59:59 did not occur in Dublin time either (TZ-MAIN
    Europe/Dublin: DMT 02:00 to IST 03:00 at 02:25:21Z); which clock a record of that night used is not known, and
    both Dublin offsets are offered. (e) Fix round 6: at the end of the period Irish clocks read 1916-10-01 02:25:21 …
    02:59:59 twice, at IST +0:34:39 and then at GMT +0:00 (TZ-MAIN Europe/Dublin: IST to GMT at 02:25:21Z), while
    Great Britain's clocks read 02:00 … 02:59:59 twice, at BST +1:00 and GMT +0:00. Which clock, and which of its two
    readings, a record of that night used is not known; the note names both Dublin readings and offers the one not
    applied (LM-10 "The legal clock across `Until`").
17. Newfoundland and Labrador 1884–1935. Whether tzdb's `NST` (rows #111–#113) was a legal time is not known; no act
    was found (§4.4 LM-9 item 7). Both readings are offered.
18. The pre-1970 histories of the backzone names (§4.7 ZR-2). Neither the runtime's merged history nor the backzone
    history is verified, and tzdb calls the backzone "less reliable". For the fixed standard names (EST, MST, WET,
    EET, CET, MET; fix round 3) the backzone history is by tzdb's own account ahistorical: the standard offset is
    offered, not applied, and which time a record marked with such a name used is not verified. HST gets no offer
    (Hawaii kept −10:30 until 1947). Fix round 4: tzdb's "agree with the ahistorical zones since 1970" does not hold
    for WET and EET; the runtime's Lisbon and Athens histories differ from them until 1996-03-31 and 1980-09-28
    (`zdump -v` of TZ-BZ against the runtime's `Intl` offsets), so the notice and its offer extend to those dates.
    The offer is read at the wall time on the backzone's own clock, and an unresolved result carries it.
19. Alsace-Moselle 1871–1918 (§4.4 LM-9 item 9, LM-10): (a) the territory is today's department boundary, which
    differs from the 1871–1918 frontier in places not surveyed here (hence the 3 km band); (b) the instant clocks
    there returned to French time after the Armistice is not known (the territory ends at 1918-11-11 11:00Z); owner
    ruling 3 asks for that date from a cited source, and none of the cached sources gives one, so the bound stays the
    armistice transition that tzdb assumes for Brussels (LM-9 item 9). TZ-BZ's Europe/Luxembourg goes from CET to WET
    at 1918-11-24T23:00Z, 13 d 12 h later, after a compilation whose dates another disputes; it is a neutral state's
    clock, not Alsace-Moselle's, so the Armistice is kept, but the true instant may be up to about two weeks later
    (LM-9 item 9); (c) whether civil records of 1893–1918 used
    German legal time or local time is not verified; German time was offered, not applied, until owner ruling 3
    (2026-12-08), which applies it and offers the zone's own reading; (d) the overlap at 1911-03-10T23:50:39Z between the birthplace's mean time and France's WET is a
    change of the readings applied, not of Alsace's clocks (LM-10 "Junctions"); from fix round 3 its message says so
    and the unresolved result offers German time. Fix round 3's message covered only the wall times from
    1911-03-11 00:00:00, where Paris's own clocks showed the wall time once; for 1911-03-10 23:50:39 … 23:59:59, where
    they showed it twice (+0:09:21, then +0:00) but at other offsets than the candidates (+0:30:59, +0:00), the §4.3
    message stayed. From fix round 4 the junction message covers the whole overlap and names Paris's own two offsets.
    (e) The legal clock is read at the wall time (LM-10 `G`, fix round 4), from 1893-04-01 00:00 of the birthplace's
    mean time. Since owner ruling 3 it is the clock applied there, so its own summer-time changes decide the result.
    A wall time in a German summer-time gap did not occur: the result is `nonexistent` with both German offsets as
    candidates, since whether a civil record of such a night used the clock before or after the change is not known,
    and France's reading is offered (E4b-LM10-26, Strasbourg 1916-04-30 23:30: `… this local time did not occur in
    German time (its clocks jumped from 1916-04-30 23:00:00 to 1916-05-01 00:00:00). If the birth record used France's
    time, enter +00:00 as a fixed offset.`). Likewise a wall time German clocks read twice at the end of summer time
    (fix round 5): which of the two a record meant is not known, so the result is `ambiguous` with both German
    readings as candidates. Example (E4b-LM10-28), Strasbourg 1916-10-01 00:30:
    `ambiguous` between +2:00 (1916-09-30T22:30Z) and +1:00 (23:30Z), on which Paris's clock showed it once; the note
    reads `… this local time occurred twice in German time, at +02:00 and then at +01:00. If the birth record used
    France's time, choose +01:00.` With +2:00 chosen it reads `…; +02:00 was used, the first of the two. If the birth
    record used France's time, choose +01:00.`, and with +1:00 chosen `…; +01:00 was used, the second of the two.`, with
    nothing offered, since France's +1:00 is the reading used. (Fix round 5's wording, from before the ruling: France's
    +1:00 applied and German time's first reading +2:00 offered, `beforeRuling3`.) (f) The hour the legal times began:
    RG-1893 and IE-1880 name none, and tzdb's reading (00:00 of the outgoing clock, here the birthplace's mean time) is
    applied in both territories (LM-9 items 6 and 9). Ireland kept Dublin's single instant (00:25:21Z), while TZ-BZ
    starts Belfast at its own mean midnight (00:23:40Z), until orchestrator ruling R8 (2026-12-08) closed that
    difference: Belfast now starts at 00:23:42.0984Z, its mean midnight at GN's longitude.
20. The owner rulings requested in fix round 1 (§4.4 LM-9 items 6, 9, 10): applying a territory's legal time (German
    CET, Dublin DMT) by default instead of offering it, and plan-final's reading of "same-offset" in D10 against LM-5
    (ORC-T6, ORC-T7). Fix round 3 adds: (a) DMT in Ireland 1880–1916 again, since applying it would also remove the
    false 1880-08-02 gap (LM-10 "Junctions"); (b) the backzone standard offsets of §4.7 ZR-2 `BACKZONE_STANDARD`,
    offered as a warning rather than applied or left as info; (c) the severity of ZR-6 `TIME_LEGACY_ZONE_ID`
    (warning). Fix round 4 adds: (d) the WET and EET offers after 1970 (ZR-2, to 1996-03-31 and 1980-09-28) and the
    offers on unresolved results. Until ruled, the defaults above hold.
    **Ruled 2026-12-08** (SCOPE "Orchestrator rulings after the Wave 1 engine integration", ruling 3): the territories'
    legal times are applied by default, with an info note naming the law and the zone's own reading offered (§4.4
    LM-10 "Applied legal time"); this also settles (a). (b) The `BACKZONE_STANDARD` offsets stay offered as a warning,
    not applied; (c) ZR-6 stays a warning; (d) the WET and EET offers after 1970 stay as implemented; and plan-final's
    D10 "same-offset" reading stays as LM-5 implements it (LM-9 item 10). What stays unverified is listed in items 16
    and 19.
21. Legacy three-letter ids (§4.7 ZR-6, fix round 3). Which zone a saved or imported chart meant by `IST`, `BST`,
    `NST`, `AST`, `CST` or `PST` cannot be known from the id; the runtime's reading is applied with a warning.

---

## Review log

Adversarial review, 2026-12-06. Re-derivation scripts are in
`$SCRATCH/research/rev_core/`:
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
     `sunriseBefore` searches start up to 2 days before the instant, and lunation and saṃkrānti searches need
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
     `$SCRATCH/verify/`.
   - **Corrected by E5 (§6.4).** The claim "the events selected are the same" does not hold at the polar edge.
     - The window searches stay exactly as above.
     - `sunriseOnCivilDate` now uses window n only, with `r ≥ jd0`, and never takes R(n + 1).
     - `sunriseBefore` is now `R(vedicDayIndex(t))`, without the w − 2 look-back.
     - `nextSunriseAfter` of day n is now R(n + 1), without w + 2.
     - The sunset must come before the day's end.
     - "Polar behaviour is unchanged in kind" is replaced by the §6.4.3 flags.

8. **§4.4 `isLmtEra` needs an LMT line (implementation review, 2026-12-06).** The bare test
   `z.offset(t) == z.offset(1600)` is also true for zones that never had an LMT line and never changed offset
   (`UTC`, `Etc/GMT-5`, fixed-offset zones). Under the default policy those charts were silently moved to
   `lon × 4 min`. Rule:
   ```
   hasLmtLine(z) = z's offset is not the same at every Jan 1 and Jul 1 00:00 UTC of 1600..2400
   isLmtEra(z, utcMs) = hasLmtLine(z) ∧ z.offset(utcMs) == z.offset(Date.UTC(1600,0,1))
   ```
   The scan is memoised per zone. Asia/Kolkata 1850 stays true; `UTC` and `Etc/GMT-5` are false for every date.
   Implementation: `src/engine/time.ts` at the time (`hasLmtLine`, `isLmtEra`; now `src/engine/time/lmt.ts`, as
   revised by §4.4 LM-3 and LM-5). Test: `test/regression/lmt-era-detection.test.ts`.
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
   in `src/engine/time.ts` at the time (now `src/engine/time/lmt.ts` for the first two and
   `src/engine/time/resolve.ts` for `resolveTime`). Test: `test/regression/lmt-era-detection.test.ts`.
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
      For a chart's civil date, `offsetMinutes` is the resolved birth offset. For its vāra and Vedic day it is the
      offset of the clock in force at the sunrise that began the Vedic day (unknown-time UT-10.7, `vedicDayShift` in
      `chart.ts`; IK-3's `c` for an iṣṭakāla; the birth offset for a fixed offset or LMT). For `dayPanchanga(date)`,
      it is the effective offset (change 9) at local noon of that date (`civilNoonOffset`). If the offset is unknown,
      k = 0. The polar fallback start is also moved by k.
    - Changed 2026-12-07 (E4c fix round 5, after E15 `chart.ts`): the rule said "For a chart, `offsetMinutes` is the
      resolved birth offset" for the vāra too. That names a weekday the clock skipped when the clock crossed the date
      line between the sunrise and the birth: Pacific/Apia 2011-12-31 03:00 (+14:00, k 1) lies in the Vedic day of
      Thursday 2011-12-29's sunrise on −10:00 (k 0), and the birth-offset rule gave Friday (§4.1.1 IK-8, vectors
      E4c-C1 and E4c-C2).
    - **Consequences.** Consecutive windows give consecutive varas while `k` is constant (qualified 2026-12-08,
      fix round 6). Where the clock's date-line shift changes between two sunrises, the vara repeats when `k` falls
      by 1 (a date the clocks repeated: Apia 1892-07-04, Kwajalein 1969-09-30, the Alaskan zones 1867-10-19) and
      skips one weekday when `k` rises by 1 (a date the clocks skipped: Apia 2011-12-30, Kwajalein 1993-08-21), as
      §1.4.4 (Vāra) and unknown-time UT-10.7 say; the vāra is read with `k` at the sunrise that began the day.
      Every instant of one Hindu day gives the same vara, and the vara of a day panchanga is the weekday of its
      civil date. For |offset − 4λ| < 12 h,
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

### E5 changes (plan E5, 2026-12-07)

Probe scripts are in `$SCRATCH/e5/` (`p1.cjs`–`p11.cjs`, `tools/*.py`). External data (USNO, JPL Horizons, Erlewine)
are in `$SCRATCH/e5/ext/` and `hz/`. Vectors: `test/fixtures/external/E5.json`.

- **E5-1, §1.3.1 `ephemerisRange()`.** The range constants are derived from the files present: 600-year blocks, a
  bisection of the usable UT ends, and civil limits with a 30-day margin. The bundled values are unchanged. The oracle
  cannot reproduce the 2400 end (pyswisseph 2.10.03 selects files by header range), so the range is not in the dump.
- **E5-2, §2.4.1 USER mode.**
  - `userAyanT0Kind = 'true'` subtracts SE's Δψ(t0) before `set_sid_mode`, because SE reads `ayan_t0` as a mean
    value.
  - The default V becomes SE's Lahiri true value at t0, 23.250221199425269. It needs a `DEFAULT_CHANGES` entry from
    23.250182778.
  - Before this change, USER read the default V as mean: +16.64" from Lahiri.
- **E5-3, §2.4.2 / §2.5 FAGAN_BRADLEY and USHA_SHASHI.** Both are wired and selectable, with true, mean and Spica
  values. Published anchors are in §2.5.1. The 0.41256" FB correction (SE-GEN 2.8.11) explains the 0.41"
  difference from the published 24°02'31.36".
- **E5-4, §2.7 planet-table fields.** Latitude, speeds and distance are listed for every graha. Node latitude and
  latitude speed are stored as exactly +0.
- **E5-5, §2.8 Moon phase.** `bodies.Mo.phase` holds the illuminated fraction (MEEUS ch. 48), the waxing flag
  (half-open, equal to the paksha in the same frame), the elongation and the phase angle.
- **E5-6, §5.3.** The KP preset label states "no sub-lords".
- **E5-7, §6.4 polar predicate.**
  - `sunriseOnCivilDate` uses window n only, with `r ≥ jd0`.
  - `vedicDayIndex` has no w − 2 look-back and a 1-day fallback.
  - The day's next sunrise is R(n + 1) only, and the sunset must come before the day's end.
  - `vedicDayAt` gives the vara whenever the sunrise exists, `dayParts` needs a sunset, `night` needs sunset and next
    sunrise, and `dayNight` is new.
  - `missing` is `['sunrise']` when there is no day.
  - Saved polar charts can change (release notes).
- **E5-8, §6.5 moonrise and moonset.** Moon events use the Sun's definition family (`hinduGeometric` becomes
  topocentric centre, no refraction), the Sun's canonical windows, and chained searches restarted 10 min after
  each event. `nextMoonEvent` returns null beyond its ≥ 24 h horizon. `moonEventsBetween` covers spans.
- **E5-9, §6.6.** `sky-ext` dump section and `oracle/variants/sky.json`.
- **E5-10, implementation (TypeScript).** Four clarifications from the implementation and its tests:
  - §2.4.1: the USER identities hold modulo 360°, because SE returns the ayanāṃśa in [0°, 360°).
  - §2.4.2: `SELECTABLE_AYANAMSA_MODES` is `AYANAMSA_MODES` plus the two new modes; `AYANAMSA_MODES` itself keeps
    the 14 modes of the first release.
  - §1.3.1: a corrupt file of the adjacent block makes the bisection precondition fail (`INTERNAL`).
  - §6.5: `moonEventsBetween` orders a rise before a set at an identical instant. For `hinduGeometric` the
    elevation moves a Moon event by about 0.1 s at 2500 m, not by milliseconds.
- **E5-11, reconcile (TypeScript vs oracle).**
  - 500-case cross-check (seed 4242): `ayanamsa`, `bodies` and `sky-ext` have 0 mismatches. Every `_jd` leaf of
    `sky-ext` (sunrises, sunsets, next sunrises, Moon events; P0 and the |φ| 64–72° place P1) agrees bit for bit; the
    largest float difference is 3.6e-14° (`phase_angle_deg`).
  - Variant sweep, all eight §6.6 patches × 100 cases on `ayanamsa`, `bodies`, `sky-ext`: 0 mismatches. Patches 4–7
    (`core.ayanamsa.mode`) were run with that leaf declared in the oracle process only, because the frozen
    `oracle/tests/test_dump_registry.py` still uses it as its example of an undeclared leaf (`astro.PENDING_LEAVES`).
  - No implementation disagreed, so no rule changed. One gap between this spec and NORTH-STAR INV-055 was found and
    resolved in the spec: §6.4.3 G6 and "INV-055 at the polar edge". A window sunrise before local mean midnight
    starts a Vedic day whose weekday is one more than the civil weekday of its instants before midnight. Both
    implementations already behaved this way; tests now pin it (`test/regression/polar-edge.test.ts`,
    `oracle/tests/test_astro.py`).

### E4b changes (plan E4b, 2026-12-07)

Probe scripts are in `$SCRATCH/e4b/` (`segcheck.cjs`, `merge.cjs`, `lmtend.cjs`, `reent.cjs`, `kol.cjs`,
`tools/*.py`). External data: TZ-MAIN and TZ-BZ 2026f and the legal sources listed in §4.4. Vectors:
`test/fixtures/external/E4b.json`.

- **E4b-1, §4.4 LM-2, LM-3, LM-5, LM-6: legal mean times and city mean-time lines.** This corrects Review log 8.
  - The offset-only test read same-offset named lines as LMT. Paris PMT (1891-03-16 to 1911-03-11) and Dublin DMT
    (1880-08-02 to 1916) were legal times, and births away from Paris or Dublin now take them.
  - Other city mean times keep their reading and now raise `TIME_ZONE_MEAN_TIME_ALTERNATIVE`, which offers the
    other reading. Their applied offsets do not change.
  - New: `TIME_LEGAL_MEAN_TIME` (info) and `TimeResolution.meanTime`.
- **E4b-2, §4.4 LM-3 step 4: the LMT era ends at the zone's first offset change (`lmtLineEnd`).** This also corrects
  Review log 8. A later return to the 1600 offset is no longer LMT. America/St_Johns winters 1917–1935,
  Atlantic/Bermuda winters 1917–1930, Antarctica/Troll winters since 2005 and the Antarctic `-00` periods now take
  the zone's offset.
- **E4b-3, §4.4 LM-3, LM-4: second LMT lines and the date line.** This corrects Review log 9's `lon × 4`.
  - Second LMT lines (Alaska 1867–1900, Manila 1845–1899, Guam, Palau, Kosrae, Apia, Pago Pago, Rarotonga, Lima)
    now give the birthplace LMT, not the zone city's.
  - `bLmt` adds `1440·k` (`k = dateLineShift`), so a birth under a calendar kept across the date line stays on the
    zone's date. Example: Manila before 1845.
- **E4b-4, §4.4 LM-7: gap candidates.** A candidate's era is taken on its own side of the transition (`T − 1 ms` or
  `T`), not at `wall − o`. Before this change, a chosen candidate at the end of an LMT era got the other
  candidate's `offsetSource`.
- **E4b-5, §4.2 and §4.6.** §4.2 had said the Kolkata vectors were asserted in the Electron main process; no such
  test existed. §4.2 now names the runtime ICU source. The §4.6 Kolkata vectors were re-derived against `zdump` of
  TZ-MAIN 2026f and checked in both runtimes.
- **E4b-6, §4.7 ZR-1, ZR-2.**
  - `zoneRules = {source: "runtime-icu", version}` is carried in every zone-mode result.
  - `TIME_HISTORICAL_ZONE` is raised for the 135 backzone names before 1970, with no alternative (plan E4a is
    deferred).
  - The setting `time.historicalZoneWarning` is added to §10.
- **E4b-7, §4.7 ZR-3.** `TIME_ETC_GMT_SIGN`, with ORC-T3.
- **E4b-8, §4.7 ZR-4.** `pinnedResolution` is applied. It used to throw "Reusing a pinned time resolution" as not
  implemented. The result carries `unpinned`, so plan E17 can preview the re-resolution.
- **E4b-9, §4.7 ZR-5.** One warning order for zone mode.
- **Saved charts that re-resolve differently** (input for plan E17's release notes; round 0 against HEAD, superseded by
  the consolidated list under fix round 3):
  - Europe/Paris 1891-03-16 to 1911-03-11 away from Paris, and Europe/Dublin (and `Eire`) 1880-08-02 to
    1916-05-21: the legal time. Africa/Algiers already used PMT (its LMT line has another offset).
  - Births in a second LMT line or across the date line (list in E4b-3).
  - America/St_Johns, Atlantic/Bermuda and Antarctic zones after `lmtLineEnd` (E4b-2).
  - Charts saved with a chosen gap candidate at the end of an LMT era: the label changes, the offset does not.

### E4b fix round 1 (2026-12-07)

Probe and generator scripts are in `$SCRATCH/e4b-fix1/` (`gen_e4b.py`, `geo/build.py`, `geo/ire.py`). External
data: TZ-MAIN and TZ-BZ 2026f (`zdump -v`, `tzdata.zi`), the sources RG-1893, FRANKFURT-1871, OSM, SE-1878, ICU
added to §4.4, GN `cities15000`. Vectors: 22 added to `test/fixtures/external/E4b.json` (73 in all), 2 updated.

- **F1-1, §4.4 LM-10 (new), LM-3, LM-9 items 6 and 9: territories.** FR-1891 was applied to Alsace-Moselle births
  of 1891–1911, which were German. Inside the territory PMT is no longer a legal time (birthplace LMT by default),
  German legal time from 1893-04-01 is offered, and the 3 km border band keeps France's reading with a conditional
  offer. Ireland under Europe/London (and `GB`, `GB-Eire`, Europe/Belfast) 1880–1916 is offered DMT. New code
  `TIME_TERRITORY_LEGAL_TIME`, ZR-5 position 8.
- **F1-2, §4.4 LM-2 (b), LM-9 item 7: rows #110–#114.** Newfoundland and Labrador `NST`, Bermuda `BMT` and Moscow
  `MMT` 1916–1917 are city mean-time rows; LM-9 item 7's "cannot be told apart at runtime" was wrong (the rows' bounds
  are TZ-MAIN's and the runtime's offsets confirm them). Applied offsets do not change; `meanTime` and the LM-8
  warning are new. `ALIASES` gains `Canada/Newfoundland`, `GB`, `GB-Eire`.
- **F1-3, §4.4 LM-1, §4.5: legacy ids and letter case.** ICU's 25 three-letter ids are read as their zones, and the
  §4.5 India check compares `runtimeZoneOf` ids case-insensitively (`IST`, `ist`, `asia/kolkata`).
- **F1-4, §4.4 LM-3, LM-8: `-00` first lines.** The notes no longer call the placeholder 0 "the zone's LMT"; Troll
  2005-02-12 … 03-27 takes the zone's +00.
- **F1-5, §4.4 LM-6: gated rows** #38 Montevideo, #57 Saigon PLMT, #99 Zurich BMT, and the review of every row's
  TZ-MAIN comments.
- **F1-6, §4.4 LM-9 item 10: D10 clarification vs LM-5.** Recorded, default unchanged, owner ruling requested.
- **F1-7, §4.7 ZR-2: Stockholm SET.** `BACKZONE_LEGAL` turns the notice into a warning that offers +1:00:14; plan-final
  E4b's Stockholm test is deferred with E4a (LM-9 item 12).
- **Saved charts that re-resolve differently (round 0 → fix round 1 only):** Europe/Paris births inside
  Alsace-Moselle 1891-03-16 … 1911-03-11 went back from round 0's PMT to the birthplace's mean time, as at HEAD
  `97c3ae4` (the offset grows by 0:14 in western Moselle to 0:24 on the Rhine, so the UTC instant moves earlier by as much). This
  is no difference against HEAD; see the consolidated list in fix round 3. Antarctica/Troll 2005-02-12 … 2005-03-27:
  4λ → +00. Every other change adds or rewords a note.

### E4b fix round 2 (2026-12-07)

Generator and probes are in `$SCRATCH/e4b-fix2/` (`gen_e4b.py` = fix round 1's generator plus the fix-round-2
section; it still reproduces the 73 earlier vectors byte for byte). External data: TZ-MAIN 2026f (`zdump -v`
Europe/London, Europe/Dublin), TZ-BZ 2026f (`Zone Europe/Belfast -0:23:40 - LMT 1880 Aug 2`), TZ-EU 2026f (the
1847-12-01 / 1880-08-02 comment), GN `cities15000` (Belfast 2655984, Derry 2643736). Vectors: 6 added to
`test/fixtures/external/E4b.json` (79 in all).

- **F2-1, §4.4 LM-3 step 6 (new), LM-5, LM-8 items 1–2, LM-9 item 6, LM-10, §11 items 16 and 19: Ireland before the
  1880 Act.** The `IRELAND` territory began at the Act (1880-08-02), so Irish births under Europe/London, `GB`,
  `GB-Eire` and Europe/Belfast got GMT with no note from 1847-12-01, and at Belfast the wall times 1847-11-30
  23:37:32 … 1847-12-01 00:01:15 were a gap that never happened there. The territory now starts at
  `lmtLineEnd(Europe/London)`, and before its legal time London's GMT line is read as the LMT era at Irish
  birthplaces: birthplace mean time with an info note (under `zoneLmt`: GMT with a warning offering the birthplace's
  mean time). The junction this leaves at 1880-08-02 (Belfast: a gap of 23:42 under the applied readings, where
  TZ-BZ has an overlap of 1:41) and the existing one in Alsace-Moselle at 1911-03-11 are recorded in LM-10
  "Junctions" and §11.
- **Saved charts that re-resolve differently (fix round 1 → fix round 2; the same against HEAD):** births inside Ireland under Europe/London, `GB`, `GB-Eire` or
  Europe/Belfast from 1847-12-01T00:01:15Z to 1880-08-02T00:25:21Z: the offset goes from +0:00 to the birthplace's
  `4λ` (Belfast −0:23:42, Derry −0:29:14; about −0:22 on the Ards Peninsula to −0:42 in west Kerry), so the UTC
  instant moves later by as much. Charts saved
  with a chosen candidate of the former 1847-12-01 gap at an Irish birthplace now resolve without a choice. A
  birth at an Irish birthplace on 1880-08-02 in the new gap of the birthplace clock (Belfast 00:01:38.902 …
  00:25:21) now needs a choice.

### E4b fix round 3 (2026-12-07)

Generator and probes are in `$SCRATCH/e4b-fix3/` (`gen_e4b.py` = fix round 2's generator plus the fix-round-3
section; `bz/std.zi` and `bz/out/`: TZ-BZ's seven standard names with the EU and C-Eur rules, compiled with zic;
`head.probe.ts`: HEAD `97c3ae4` against this round). External data: TZ-MAIN and TZ-BZ 2026f (`zdump -v`), GN
`cities15000`. Vectors: 20 added to `test/fixtures/external/E4b.json` (99 in all), 5 updated (E4b-LM1-01, -02, -04,
-05, E4b-LM10-15), each with `beforeFixRound3`; the generator reproduces the other 74 byte for byte. The vectors now
also assert the severity of the warnings they name.

- **F3-1, §4.4 LM-7, LM-8 item 5, LM-10 "Unresolved results": the territory note before the choice.** An unresolved
  result had no territory note, so at Strasbourg on 1911-03-11 00:10 German time was offered only once a candidate was
  chosen. Now the unresolved result carries one note, read from each candidate's record on its own side.
- **F3-2, §4.3, §4.4 LM-10 "Junctions", LM-9 items 6 and 9: the junction messages.** At Belfast on 1880-08-02 the gap
  was reported as "clocks jumped" in Europe/London, which London's clocks did not do. Where a gap or overlap comes from
  a change of the readings applied inside a territory and the zone's clocks show the wall time once, the message names
  the readings and says what the territory's clocks did. DMT is not added as a third candidate (LM-10). Applying DMT
  needs the owner's ruling (§11 item 20 (a)).
- **F3-3, §4.7 ZR-2 `BACKZONE_STANDARD`: the fixed standard names.** EST, MST, WET, EET, CET and MET before 1970 now
  offer their TZ-BZ standard offset as a warning where the runtime's place history differs by 30 s or more; HST keeps
  the plain notice (Hawaii kept −10:30 until 1947). Owner's ruling requested (§11 item 20 (b)).
- **F3-4, §4.7 ZR-6 (new): `TIME_LEGACY_ZONE_ID`.** The 25 legacy ids resolved with no notice; `IST`, `BST`, `NST`,
  `AST`, `CST` and `PST` are tzdb abbreviations of other zones too. Warning at ZR-5 position 2, kept under a pin.
- **F3-5, settings help** (`src/renderer/src/model/settingsMeta/time.ts`, `core.time.lmtPolicy`): it said that the
  legal Paris and Dublin mean times "apply either way", which is false inside Alsace-Moselle and for Irish places
  under Europe/London, and it did not say that PMT was the legal time of France and Algeria. Reworded;
  `core.time.historicalZoneWarning` now mentions the offers. `src/shared/types/time.ts`: the comments that called
  `TIME_HISTORICAL_ZONE` info only now say that it is a warning when it offers a time.
- **Saved charts that re-resolve differently, against HEAD `97c3ae4`** (consolidated for plan E17's release notes;
  it replaces the lists under "E4b changes", "E4b fix round 1" and "E4b fix round 2", which compare each round with the
  one before it; probed with `head.probe.ts`). The UTC instant is `wall − offset`, so a larger offset gives an earlier
  instant.
  - Europe/Paris, in any letter case and as the legacy id `ECT`, 1891-03-16 … 1911-03-11, outside Alsace-Moselle,
    the 3 km band included: birthplace mean time → PMT +0:09:21. The instant moves earlier west of PMT's meridian
    (2°20′15″ E) and later east of it: Brest earlier by 27:18, Paris (GN 2.3488° E) later by 3 s, Nancy
    later by 15:23, the band point later by 16:32. Africa/Algiers, Europe/Monaco and births inside Alsace-Moselle:
    unchanged.
  - Europe/Dublin and `Eire`, any letter case, 1880-08-02 … 1916-05-21: birthplace mean time → DMT −0:25:21. The
    instant moves earlier west of Dunsink (6°20′15″ W) and later east of it: Cork earlier by 8:32, Dublin (GN
    6.24889° W) later by 21 s.
  - Second LMT lines and the date line (E4b-3), aliases, legacy ids (`AST`, `MIT`) and backzone names included:
    America/Anchorage, `US/Alaska`, `AST` and the other Alaskan zones 1867–1900 (Fairbanks 1890: earlier by 8:44);
    Asia/Manila 1845–1899 (earlier by 4 s); Pacific/Guam, Pacific/Saipan (earlier by 4:01), Palau, Kosrae 1845–1900;
    Pacific/Apia and `MIT` 1892–1911 (later by 8 s); Pacific/Pago_Pago, `US/Samoa`, `Pacific/Samoa` and
    Pacific/Midway (later by 26:41) 1892–1911; Pacific/Rarotonga 1899–1952; America/Lima 1890–1908 (earlier by 29 s). Before a calendar's date-line
    change the instant moves by a whole day: Fairbanks before 1867-10-18 earlier by one day, Manila before 1845 later
    by one day; likewise Pacific/Apia and `MIT`, Pacific/Pago_Pago, `US/Samoa` and Pacific/Midway before 1892-07-04,
    Pacific/Rarotonga before 1899-12-26 (each earlier by one day), and Pacific/Guam, Pacific/Saipan, Pacific/Palau and
    Pacific/Kosrae before 1845-01-01 (each later by one day).
  - First LMT line on the other side of the date line, with no calendar change (LM-4, `k = +1`; fix round 4, found by
    the round-3 verifier): the zone's first line counts the date from west of 180° while the birthplace lies east of
    it, so HEAD's `4λ` was a day off. Pacific/Tongatapu before 1945-09-10 (Nuku'alofa −11:40:48 → +12:19:12; Neiafu
    likewise); Pacific/Wallis (Tarawa's line) before 1901-01-01 (Mata-Utu −11:44:42 → +12:15:18); Pacific/Chatham,
    and Pacific/Auckland at the Chatham Islands, before 1868-11-02 (Waitangi −11:46:14 → +12:13:46); Pacific/Fiji at
    places east of 180° before 1915-10-26 (Lakeba −11:55:12 → +12:04:48; Taveuni, west of 180°, unchanged);
    Asia/Anadyr at places east of 180° before 1924-05-02 (Provideniya −11:33:12 → +12:26:48). The instant moves
    earlier by one day. Probed against HEAD `97c3ae4` (`$SCRATCH/advrev-e4b-r3/e.out`, `$SCRATCH/e4b-fix4/probe/g.out`;
    TZ-MAIN `zdump -v` gives the line ends).
  - After `lmtLineEnd` (E4b-2): America/St_Johns, `CNT` and `Canada/Newfoundland` winters 1917-04-08 … 1935 (birthplace
    mean time → NST; Corner Brook earlier by 20:56), Atlantic/Bermuda winters 1917–1930 (→ BMT; Hamilton later by
    10 s), Antarctica/Troll from 2005-02-12 (4λ → +00; later by 10:08) and the later Antarctic `-00` periods
    (Davis 1964–1969: birthplace mean time → the placeholder 0, later by 5:11:52 at the station).
  - Ireland under Europe/London, `GB`, `GB-Eire` and Europe/Belfast, 1847-12-01T00:01:15Z … 1880-08-02T00:25:21Z:
    +0:00 → the birthplace's 4λ (Belfast −0:23:42); the instant moves later by 0:22 (Ards) to 0:42 (west Kerry).
  - Gaps and overlaps that move: Brest 1891-03-15 23:45 ok → nonexistent; Brest 1911-03-10 23:50 nonexistent → ok;
    Brest 1911-03-10 23:55 ok → ambiguous; Nancy 1891-03-16 00:10 ok → ambiguous; Cork 1880-08-01 23:55 ok →
    nonexistent; Belfast 1847-11-30 23:50 nonexistent → ok; Belfast 1880-08-02 00:10 ok → nonexistent. A chart saved
    with a chosen candidate of a gap or overlap that no longer exists resolves without the choice; one saved in a new
    gap or overlap needs a choice.
  - Charts saved with a chosen gap candidate at the end of an LMT era: the label changes, the offset does not (E4b-4).
  - Not a difference against HEAD: Alsace-Moselle 1891-03-16 … 1911-03-11 (fix round 1 undid round 0's PMT there).
  - Every other change adds or rewords a note or warning.

### E4b fix round 4 (2026-12-07)

Generator and probes are in `$SCRATCH/e4b-fix4/` (`gen_e4b.py` = fix round 3's generator patched by `patch_gen.py`
with `r4_section.py`; `bz/out/`: TZ-BZ's seven standard names compiled with zic, now read to 1997; `rt/`: the
runtime's transitions of the same names in Node 25.8.1 and Electron 45.6.1, and `diff.py`, which compares them with
the zdump; `probe/`: the probes of this round). External data: TZ-MAIN and TZ-BZ 2026f (`zdump -v`), GN `cities15000`.
Vectors: 14 added to `test/fixtures/external/E4b.json` (113 in all), 17 updated with `beforeFixRound4`, taken field by
field from the generator's fix-round-3 output (`run/E4b.r3regen.json`, byte-identical to the fixture before this
round). The other 82 assert the same values as before; 6 of them (E4b-LM10-17, -18, -20, -21, -22, -23) change only
their `how` text, which now describes the junction test of this round.

- **F4-1, §4.7 ZR-2, §11 item 18: WET and EET after 1970.** TZ-BZ's comment says the standard names agree with the
  runtime's places "since 1970"; that holds for EST, MST, CET and MET, not for WET (89 964 hours in 20 intervals:
  Lisbon on CET 1970–1976 and 1992–1996, and hours at the changes of 1977 and 1981–1985) and EET (10 192 hours in 10
  intervals: Greek summer time 1975–1976 and the changes of 1977–1980). `E` is
  now 1996-03-31T01:00Z for WET and 1980-09-28T01:00Z for EET, and the EU summer intervals of 1977–1996 are in the
  table. A birth entered as `WET` on 1975-01-01 12:00, `WET` on 1993-01-15 12:00 or `EET` on 1975-07-01 12:00 got
  Lisbon's +1:00 or Athens's +3:00 with no notice; it now gets the warning that offers +0:00 or +2:00
  (E4b-ZR2-27 … -29, -36, -37).
- **F4-2, release notes: the first LMT line on the other side of the date line** (`k = +1`, LM-4). Pacific/Tongatapu,
  Pacific/Wallis, Pacific/Chatham and Pacific/Auckland at Chatham, Pacific/Fiji and Asia/Anadyr east of 180°: a day
  earlier than at HEAD `97c3ae4` (bullet in the consolidated list under fix round 3). Apia, Pago Pago, Rarotonga, Guam
  and Palau were already listed with their calendar changes.
- **F4-3, §4.4 LM-10 "Every caller passes the birthplace".** The latitude requests of fix rounds 1–2 have landed
  (iṣṭakāla, unknown time, panchanga periods, sensitivity, `civilNoonOffset`). The birthplace is now a required
  parameter of `effectiveOffsetFn`, `isLmtEra` and `segmentAt` (null only for a lookup that concerns no birthplace).
  `test/regression/chart-zone-lmt.test.ts` checks that the clock, unknown-time and iṣṭakāla paths give the same
  offset and source at Strasbourg 1900, Belfast 1870, Belfast 1900 and Brest 1900, with expected offsets of 4λ (GN)
  or the TZ-MAIN line.
- **F4-4, §4.4 LM-10: the readings `G` of the wall time.** The note read `g(ue)`, the legal time at the record's
  instant. Near a change of the legal clock that named an offset under which the territory's clocks never showed the
  wall time: at Belfast on 1916-05-21 02:30 it offered −0:25:21, but Dublin's clocks jumped from 02:00 to 03:00 that
  night too (TZ-MAIN Europe/Dublin `zdump -v`). The note now reads the legal clock at the wall time and says when the
  time did not occur there or occurred twice, offering both offsets (E4b-LM10-25, -26), and gives the info where
  the legal clock does not cover the wall time (E4b-LM10-19, -27). The 45-change test now asserts that each note's
  readings are self-consistent on the legal clock (41 one reading, 3 none, 1 outside).
- **F4-5, §4.7 ZR-2: offers read at the wall time, and for unresolved results.** `s(t)` at the runtime's instant
  offered +2:00 for `CET 1916-04-30 23:30` and `CET 1940-04-01 02:30`, wall times that TZ-BZ's CET clock skipped
  (its `zdump -v`). `S` is now read at the wall time: a gap offers both sides (E4b-ZR2-30, -31), an overlap both
  readings (E4b-ZR2-34). `BACKZONE_LEGAL` holds the wall time when `w − g` lies in its bounds (E4b-ZR2-35). An
  unresolved result now carries the offer, `choose` when a candidate is the standard time (E4b-ZR2-32, -33).
- **F4-6, §4.4 LM-10 "Junctions": the zone's own readings.** Fix round 3 called a gap or overlap a junction only when
  the zone's clocks showed the wall time once. At Strasbourg on 1911-03-10 23:55 Paris's clocks showed it twice, at
  +0:09:21 and +0:00, while the candidates are +0:30:58.927 and +0:00, so the §4.3 message named an offset Paris never
  had. It is now a junction whenever the zone's own readings are not the candidates, and `<Zc>` says what the zone's
  clocks did (E4b-LM10-24).
- **Saved charts.** No applied offset or instant changes in this round. The notes change as above; the new notices
  are those of F4-1 (WET 1970–1996-03-31, EET 1970–1980-09-28) and F4-5 (unresolved results of the standard names).

### E4b fix round 5 (2026-12-07; with E4c, E15 and E12's vāra item)

Generator: `$SCRATCH/tg5/e4b/gen_e4b.py`, fix round 4's generator plus a round-5 pass that compares its output with
`run/E4b.r4check.json` (byte-identical to the fixture before this round; `gen_e4b.r4.py` is the round-4 copy) and marks
each new or changed vector. External data: TZ-MAIN and TZ-BZ 2026f (`zdump -v`; TZ-BZ's standard names compiled with
zic in `bz/out/`), GN `cities15000`. Vectors: 4 added to `test/fixtures/external/E4b.json` (117 in all), each with
`beforeFixRound5`; the other 113 assert the same values as before.

- **F5-1, §4.7 ZR-2 and §4.4 LM-10: the other reading of a wall time read twice.** When the backzone standard clock
  or the territory's legal clock read the wall time twice and the applied offset was one of the readings, nothing was
  offered (`X` held only readings 0.5 min or more from `o`, and both had to be). The notice now names the reading used
  and offers the other: `WET 1977-09-25 01:30` (+0:00 used, +1:00 offered), `EET 1979-09-30 03:30` (+3:00 offered),
  Strasbourg 1916-10-01 00:30 and 1917-09-17 02:30 (German time; E4b-ZR2-38, -39, E4b-LM10-28, -29).
- **F5-2, §4.4 LM-5: `civilNoonOffset(D)` defined.** The first reading of a noon read twice, the offset just after the
  jump for a noon the clock skipped (unknown-time UT-4.1, UT-4.2). It changed on 22 of the 26 (date, policy) pairs
  with a repeated noon and 10 of the 20 with none (sweep in LM-5). Vector: Apia 1892-07-04.
- **F5-3, §4.1.1 IK-8 (E4c fix round 5; the request of E4b fix round 3): the iṣṭakāla notices.** `TIME_HISTORICAL_ZONE`
  takes ZR-2's bound `E` (WET to 1996-03-31, EET to 1980-09-28), the `BACKZONE_STANDARD` sentence, and the birth's
  reading on the standard clock with `standardOffsetMinutes` and `standardWall`; `TIME_LEGACY_ZONE_ID` (ZR-6) is raised
  on this path too, after `TIME_ISHTAKALA_RESOLVED` and before `TIME_HISTORICAL_ZONE` (ZR-5). Vectors: E4b-ZR2-27
  (WET 1975 at Lisbon) and E4b-ZR6-01 (`NST` at St. John's), each entered as an iṣṭakāla.
- **F5-4, §4.1, §1.4.7, IK-8: UT1 − UTC.** "< 0.9 s" was IERS's bound, not the engine's: SE's `swe_utc_to_jd` gives 0
  before 1972, at most 0.81 s over 1972–2025 and about 1 s where it extrapolates ΔT (2030 with SE 2.10.04, 2033 with
  pyswisseph 2.10.03; measured daily, as E14 fix round 3 did). The text, the `civil.ts` comment and the
  `TIME_JULDAY_LEGACY` message now say so.
- **F5-5, §1.4.5 "Vāra" (E15's request to E12, unknown-time §16).** The sensitivity vāra reads each day's weekday with
  `k` at its sunrise and skips a sunrise whose day has the same vāra (Apia 1892-07-04 03:00 now stable; Apia
  2011-12-31 08:00 changes from Thursday, not Friday).
- **E4c and E15 in this round** (their own sections record them): IK-7's Manila sliver and UT-4.1's "did not reach
  noon" message (E15-V24), and `TIME_ISHTAKALA_RANGE`'s second reason, a count that rounds to the day's length (E4c-P34).
- **Saved charts.** No applied offset or instant changes. Every date whose `civilNoonOffset` changed is one that IK-7
  step 7 refuses (skipped, or read twice with two `k`), so no iṣṭakāla moves; the day Pañcāṅga of the 22 repeated
  dates now shows the first occurrence's sunrise. New or changed notes: F5-1's offers (info becomes warning), F5-3's iṣṭakāla notices, the
  `TIME_JULDAY_LEGACY` text, and the sensitivity vāra of births within a day of a date-line change.

### E4b fix round 6 (2026-12-08; with E4c and E15)

Generator: `$SCRATCH/tg6/e4b/gen_e4b.py`, fix round 5's generator (`gen_e4b.r5.py`, which reproduces the fixture
before this round byte for byte) plus a round-6 pass that compares its output with `run/E4b.r5.json` and marks each
new or changed vector. External data as in fix round 5 (TZ-MAIN and TZ-BZ 2026f `zdump -v`, GN). Vectors: 2 added to
`test/fixtures/external/E4b.json` (119 in all) and 1 changed, each with `beforeFixRound6` (checked against the code
before this round); the other 116 assert the same values as before.

- **F6-1, §4.4 LM-10: the legal clock across `Until`.** `IRELAND`'s period ends at a change of Irish clocks (IST to
  GMT at 1916-10-01T02:25:21Z), so Irish clocks read 02:25:21 … 02:59:59 twice, the second time after `Until`. `g` was
  cut at `Until`, so `G` had one reading (+0:34:39), and the later candidate's record (after `Until`) had no territory:
  Belfast 02:40 resolved on +0:00 carried no note. Now `IRELAND`'s `g` reads on past `Until` (Europe/Dublin's own
  offsets), and a note takes its territory from a reading of `w` inside the period ("The territory of a note").
  Vectors: E4b-LM10-30 (Belfast 02:40: unresolved, +1:00 and +0:00 chosen), E4b-LM10-31 (Belfast 03:00, the bound: no
  note), E4b-LM10-21 changed (Belfast 02:30, unresolved: `… occurred twice in Dublin time, at +0:34:39 and then at
  +0:00. If the birth record used Dublin time, enter +0:34:39 as a fixed offset or choose +0:00.`). The 45-change
  test of rule 1 now counts one 38, twice 3, none 3, outside 1 (the middle of London's 1916-10-01 overlap at Belfast,
  Tralee and Galway). `ALSACE-MOSELLE`'s `g` stays cut at the Armistice (§11 item 19 (b)).
- **F6-2, LM-10 rule 1 `<Ch>` and ZR-2 `<Act>`: one reading with a candidate, one without.** The form was all-or-
  nothing, so a reading that a candidate already gives was asked for as a fixed offset. Now each reading takes its own
  form, in reading order (`enter F(x₁) as a fixed offset or choose F(c₂).`). Only F6-1's vectors reach it.
- **F6-3, §4.1.1 IK-8 (E4c fix round 6): `TIME_HISTORICAL_ZONE` tests the sunrise.** The condition `t < E` became
  `S < E` (`min(S, t) < E`): the message shows the sunrise's clock time too. Data stay keyed on `t`. Vector E4c-P35
  (WET at Lisbon, `vedicDayDate` 1996-03-30, 50 ghaṭī: the sunrise before 1996-03-31T01:00Z, the birth after it).
- **F6-4, §6.2 Review log 10 "Consequences".** "Consecutive windows give consecutive varas" holds while `k` is
  constant; where `k` changes between two sunrises the vara repeats or skips (§1.4.4, unknown-time UT-10.7).
- **F6-5, §4.7 ZR-6: one builder.** `TIME_LEGACY_ZONE_ID` was built in two places (`resolve.ts` and `timeInput.ts`).
  `timeInput.ts` now calls `legacyIdNotice` from `src/engine/time/resolve.ts`; the text is unchanged (E4b-ZR6-01).
- **Saved charts.** No applied offset or instant changes. New or changed notes: the Irish note at Belfast, Tralee and
  Galway on 1916-10-01 02:25:21 … 02:59:59 (F6-1, F6-2), and the iṣṭakāla `TIME_HISTORICAL_ZONE` of a sunrise before `E`
  with the birth after it (F6-3).

### Owner ruling 3 and E4b leftovers (2026-12-08; time group)

Source: SCOPE "Orchestrator rulings after the Wave 1 engine integration (2026-12-08)", ruling 3 (final). Generator:
`$SCRATCH/tg6/e4b/gen_r3.py`, the fix-round-6 generator plus a ruling-3 pass. External data: TZ-MAIN `zdump -v`
(Europe/London, Europe/Dublin, Europe/Paris, Europe/Berlin), the Armistice instant TZ-EU gives for Brussels, GN
`cities15000` coordinates, IE-1880 and RG-1893 as cited under LM-10; the generator reads no repository code. Vectors: 25 added to
`test/fixtures/external/E4b.json` (E4b-R3-01 … -25; 144 in all) and 30 changed (E4b-LM10-01 … -30), each with
`beforeRuling3`; the other 89 assert the same values as before.

- **R3-1, §4.4 LM-3, LM-5, LM-7, LM-10 "Applied legal time": the territory's legal clock by default.** Inside the
  Ireland ring from 1880-08-02 to `Until` (1916-10-01T02:25:21Z) the clock is Dublin Mean Time (−0:25:21) and then Irish
  summer time; inside Alsace-Moselle from 1893-04-01 to the Armistice German time (+1:00, German summer time in
  1916–1918). Both lmt policies apply it (`g_t(u)` precedes the policy in LM-5). The record has `offsetSource`
  `territoryLegal`, `lmtEra` false, no `meanTime` and none of LM-8 items 1–4. The note is info, names the law and offers
  the zone's own reading (`f₀`, the clock before the ruling), with `legalApplied` and the zone's reading in its data.
  Outside the territories nothing changes (Holyhead, Stranraer, Douglas, Nancy, Basel, Saarbrücken: E4b-R3-19 … -24).
  Vectors: Belfast 1900 (R3-01), Derry 1890 (R3-02), Cork 1905 (R3-03; under Europe/Dublin R3-04 stays `iana`),
  Dublin 1912 (R3-05), Belfast 1916-09-30 and 10-02 (R3-07, -08), Strasbourg 1900 (R3-12), Metz 1917 summer (R3-13),
  Colmar 1893-03-31/04-01 (R3-14 … -16).
- **R3-2, the Alsace end date.** No cached source dates France's restoration of its time in Alsace-Moselle. The period
  ends at 1918-11-11T11:00Z, the Armistice transition tzdb itself documents (TZ-EU, Europe/Brussels: "Assume Brussels
  switched to WET in 1918 when the armistice took effect", `zdump -v` 10:59:59 UT CET, 11:00:00 UT WET); LM-9 item 9.
  The Time (Ireland) Act 1916 is not cached either; Irish `Until` stays tzdb's Europe/Dublin line.
- **R3-3, junctions.** The 1880 and 1893 gaps become overlaps or vanish, the 1911 PMT junction is gone, and the
  Armistice and `Until` become ordinary §4.3 overlaps; rule 0 covers the unresolved results inside a territory
  (E4b-R3-10, -11, -16, -18). `<utc>` in a message is the candidate's `utcIso` (§4.3), so E4b-R3-10 writes
  00:24:12.0984 as `.099` (truncation toward zero before 1970, i.e. upward).
- **R3-4, §4.1.1 IK-8: the iṣṭakāla echo on a territory's legal clock.** New info `TIME_TERRITORY_LEGAL_TIME`, keyed on
  the birth instant `t`, naming the law and, when the zone's reading differs by 0.5 min or more, the birth on it
  (Belfast 1900, Strasbourg 1900, Metz 1917: round trips of E4b-R3-01, -12, -13 in `test/core/timeInput.test.ts` and
  the oracle's `test_territory_legal_notice`). Unknown time (unknown-time UT-4.2, the chart clock `f`),
  `civilNoonOffset`, `panchangaPeriods` and sensitivity read the same clock (`clockSourceAt`); the "Every caller" test
  under LM-10 lists the cases.
- **R3-5, F6-2 for resolved results (ZR-2 `<Act>`, LM-10).** A resolved result offers the other candidates, not the
  chosen one: CET 1944-09-17 02:30 Brussels with `offsetChoice` +1:00 now ends `choose +2:00.`; E4b-LM10-30's choices
  read `… enter +1:00 as a fixed offset or choose +0:00.` and `… meant the first, choose +0:34:39.`.
- **R3-6, the territory of a note (performance).** A note's territory is tested on the ring and on the period's end
  before any reading of the legal clock: a London or Belfast birth in 2000, and London 1916-10-01 02:40, never evaluate
  Europe/Dublin (`test/regression/lmt-era-detection.test.ts`, a pass-through counter on the zone); Belfast
  1916-10-01 02:40 does.
- **R3-7, ZR-2 bound `E`: one definition.** `historicalZoneBound(tz)` (`src/engine/time/zoneTables.ts`) is the only
  computation of `E` and its `<Su>`; `resolve.ts` and `timeInput.ts` call it.
- **R3-8, small corrections.** Errors `<R>`: the Sterbenz argument holds when `60·ghati ≤ 2L`; above it the test is exact
  because `L − 60·ghati < −L` (999 ghaṭī). LM-4: Manila 1844-12-31 was skipped only on the zone's clock; the
  birthplace's own clock kept 00:00:00 … 00:00:03.728, and 118° E the last 11 min 52 s. IK-1:
  `core.time.ishtakalaGhatiUnit` has its rule here; request to S8 to drop `SPEC_PENDING`. ZR-4: seven `OffsetSource`
  values; request to C2/INT for the IPC validator. Review log 8/9 and §6.6: the stale `src/engine/time.ts` names and
  the dump-timeout request.
- **Oracle.** `oracle/py/timeinput.py`: `territory_legal_notice` (IK-8) and `resolve(..., territory=None)`.
  `oracle/py/sensitivity.py`: §1.4.5's `k_n` per sunrise (`compute(..., clock=…)`, `vara_fact(..., k_of, birth_vara)`),
  tested on Apia 1892 and 2011, Kiritimati 1994 and Kwajalein 1969 from their `zdump -v` lines with a clock-reading
  INV-059 check (`test_vara_per_sunrise_clock`); the same births are in `test/sensitivity/result.test.ts`.
- **Saved charts.** A saved chart is never re-resolved: its pinned `offsetMinutes` and instant are kept, and a chart
  saved before the ruling inside a territory reads `time.unpinned.drift` true against the new default
  (`test/core/time.test.ts`, "owner ruling 3 never re-resolves a saved chart"); a chart saved under the ruling pins
  `territoryLegal`. New charts inside the territories move by the offset difference (Belfast 1900: 0:25:21 later in UT
  than on GMT; Strasbourg 1900: 0:29:01.073 earlier than on the birthplace's mean time).

### Owner ruling 3, fix round (2026-12-08; time group)

Source: the orchestrator's open items on ruling 3 (same day). Generator: `$SCRATCH/r3f/gen_r3_fix.py`, a pass over
`gen_r3.py` that changes only the start of Alsace's legal time and the gap offer, from the same external data (zdump,
GN, the statutes; no repository code). Vectors: E4b-R3-26 and -27 added (146 in all); E4b-R3-16, E4b-LM10-27,
E4b-ZR2-30 and -31 changed, each with `beforeRuling3Fix`; the other 140 assert the same values. Unknown time:
E15-V29 added.

- **RF-1, ZR-4: one list of offset sources.** `OFFSET_SOURCES` is exported from `src/shared/types/time.ts`, built from a
  record keyed by every `OffsetSource`. A new source that is not added fails the typecheck. `resolve.ts` uses it.
  The IPC validator (`src/main/validate/engine.ts`, owner C2/INT) still has its own copy without `territoryLegal`,
  and the request is that it import this one.
- **RF-2, LM-9 item 9, LM-10: the instant German time began in 1893.** It was 1893-04-01 00:00 CET (23:00Z),
  uncited. It is now tzdb's reading of RG-1893 for Europe/Berlin: 00:00 of the outgoing clock, which in
  Alsace-Moselle is the birthplace's mean time, `1893-04-01T00:00Z − 4λ` (Strasbourg 23:29:01.073Z, Metz
  23:35:18.555Z). This applies to the clock time, the readings `G`, the iṣṭakāla echo, unknown time,
  `civilNoonOffset`, the pañcāṅga periods and sensitivity, all of which read `legalFromAt` in
  `src/engine/time/lmt.ts`. Ireland is unchanged (§11 item 19 (f)). Vectors: E4b-R3-16 (Colmar 1893-03-31 23:45,
  now the birthplace's mean time), E4b-LM10-27 (back to its fix-round-4 value), E4b-R3-26 (Colmar 1893-04-01 00:15,
  the gap).
- **RF-3, LM-10 `X(o)`, `X_H(o)`, ZR-2 `X`: a gap offers only the side or sides 0.5 min or more from `o`.** Metz
  1917-03-24 23:30 offered `+0:00 or +1:00` with +1:00 applied. It now offers `+0:00` (E4b-R3-27). The CET gaps of
  1916 and 1940 now offer `+2:00` (E4b-ZR2-30, -31). `offeredReadings` in `resolve.ts` is one rule for one reading,
  two readings and a gap.
- **RF-4, unknown-time UT-4.2: the sunrise record's territory note.** The record copied the noon record's notes. On
  1918-11-11 at Strasbourg the sunrise is on German time and noon, after the Armistice, on France's time, so the
  sunrise record was `territoryLegal` with no note. It now drops `N`'s note of an applied legal clock and carries
  IK-8's note for `S`, worded for "the working moment" (E15-V29). `territoryLegalNotice` in `src/engine/timeInput.ts`
  takes that subject. The oracle has `unknown_time.sunrise_record_notes` and
  `timeinput.territory_legal_notice(..., subject)`.
- **RF-5, display of a `territoryLegal` chart's other dates** (LM-10 "Applied legal time", display): the current
  fixed-offset choice is recorded, and a zone that follows the birthplace clock is proposed to the display owner.
- **Oracle.** The oracle has no `resolveTime`. The independent side for RF-2 and RF-3 is the external generator
  above, which the TS vectors check. For RF-4 it is `oracle/tests/test_unknown_time.py`
  (`test_v29_strasbourg_armistice_sunrise_note`, `test_sunrise_record_notes_rule`).
- **Saved charts.** They are never re-resolved. A chart saved under the first ruling-3 code with a wall time near the
  1893 switch keeps its pinned offset and instant, and now reports `unpinned.drift` (probe: Colmar 1893-03-31 23:45
  pinned at +1:00, where the new default is +0:29:25; 1893-04-01 00:15 pinned at +1:00, where the new default is the
  gap). No other applied offset changes.

### Orchestrator rulings R8 and R9, IK-8 sunrise note (2026-12-08; orchestrator)

Source: the orchestrator's rulings of 2026-12-08 on the ruling-3 leftovers. R10 (the `transitLedger` timeout) is not
this group's work. Generator: `oracle/tools/e4b_territory.py`, now in the repository. Its header lists its only inputs:
frozen `zdump -v` lines of TZ-MAIN 2026f (`oracle/tools/data/e4b-zdump-1840-1925.txt`), GN rows, the statutes (IE-1880,
RG-1893, FRANKFURT-1871, FR-1891), the Armistice instant, R8, and Alsace-Moselle's border line
(`oracle/tools/data/alsace-moselle-border.json`). It reads no repository code. It consolidates the scratch generators of
fix rounds 1–6, ruling 3 and its fix round, and with `IRELAND_FROM_SINGLE = True` it rebuilds the pre-R8 vectors
exactly. `oracle/tests/test_timeinput_e4b_territory.py` rebuilds every territory vector (E4b-LM10-*, E4b-R3-*,
E4b-R8-*, except the 3 km band's E4b-LM10-05, -06, -22) and compares it with the fixture. Vectors: E4b-R8-01 … -03
added (149 in all); E4b-LM10-19 and E4b-R3-10 changed, each with `beforeRuling8`; the other 144 assert the same values.
E4c-P36 … P38 added (IK-8).

- **R8-1, §4.4 LM-3, LM-9 items 6 and 9, LM-10: both territories start at 00:00 of the birthplace's mean time on the
  statutory date.** Ireland 1880-08-02 (as TZ-BZ starts Europe/Belfast), Alsace-Moselle 1893-04-01 (unchanged).
  `legalFromAt` (`src/engine/time/lmt.ts`) is one formula, `legalFromMs − bLmt(off(t.zone, legalFromMs), λ)`, and the
  territory table's `legalFromAtMeanMidnight` flag is gone. Belfast's change from its mean time to DMT is an overlap
  of 1880-08-01 23:58:21.099 … 23:59:59.999 (E4b-R8-01), Derry's a gap of 1880-08-02 00:00:00 … 00:03:53.241
  (E4b-R8-02), and under `zoneLmt` Belfast's GMT to DMT an overlap of 23:58:21.099 … 00:23:42.098 (E4b-R8-03). Tralee
  1880-08-01 23:50 is before Tralee's start and resolves on its mean time (E4b-LM10-19); Belfast 1880-08-02 00:00:30
  resolves on DMT (E4b-R3-10). §11 items 16 (c) and 19 (f). The oracle's `test_unknown_time.py` reads Ireland's bound
  per birthplace too.
- **R9-1, §4.4 LM-10 "Display of other dates": the birthplace clock in the chart result.** `TimeResolution`
  carries `birthplaceClock` for a `territoryLegal` result: the IANA zone before `From`, the legal clock in fixed
  segments split at its own changes, then the IANA zone from `Until` (`BirthplaceClockSegment`, `clockSegmentAt` in
  `src/shared/types/time.ts`; `birthplaceClockOf` in `lmt.ts`; set by `resolveChartTime`). Tested on Belfast and
  Strasbourg 1900 against `zdump -v` (`test/core/time.test.ts`). The renderer half, which formats a date on the
  segment in force, is requested of the renderer owner. Until it lands `test/regression/chart-zone-lmt.test.ts`
  keeps the fixed-offset expectation. The daśā calendar-year boundaries (`chartWallZone`) stay on the birth's fixed
  offset; that is open for the daśā owner.
- **IK-8-1, §4.1.1 IK-8: the territory note covers the sunrise and the birth.** It is raised when `S` or `t` is on a
  legal clock, gives each one's offset, and names both clocks when only one is the legal clock. `data` gains
  `sunriseOffsetMinutes`, `legalAtSunrise` and `legalAtBirth`. Vectors at the two boundaries: E4c-P36 (Colmar
  1893-03-31, the sunrise before German time began, the birth after) and E4c-P37 (Belfast 1916-09-30, the sunrise on
  Irish summer time, the birth after `Until`). E4c-P38 (Belfast 1916-05-20, DMT then Irish summer time) covers both on
  the legal clock at different offsets. Sunrises are by hand from MEEUS, clocks from TZ-ZDUMP. The unknown-time call,
  with no sunrise, is unchanged. Oracle: `timeinput.territory_legal_notice(..., sunrise)` and
  `resolve(..., sunrise_offset_minutes)`. The pipeline tier checks `expected.territoryLegal`, and
  `test_territory_legal_notice` checks both forms.
- **§11 item 19 (e)** now describes what the code does since ruling 3: German summer-time gaps and overlaps inside the
  territory are unresolved on German time, and France's reading is offered (E4b-LM10-26, -28). The old text described
  fix round 5's France-applied behaviour.
- **LM-9 item 9, §11 item 19 (b): Luxembourg.** TZ-BZ's Europe/Luxembourg goes from CET to WET at 1918-11-24T23:00Z
  (`zic` and `zdump -v` of the backzone lines). It is recorded, and the Armistice instant is kept, with the reasons
  given there.
- **Oracle lint.** `oracle/tests/test_unknown_time.py` had a `noqa` on a lambda assignment. It is now a nested `def`.

### Rulings R8 and R9 recorded; their follow-up items (2026-12-08; orchestrator)

Source: the orchestrator's rulings of 2026-12-08 (SCOPE "Orchestrator rulings after the Wave 1 engine integration";
final) and its review of the section above. R10 (the `transitLedger` timeout) is not this group's work.

- **R8 (ruling).** A territory's `From` is 00:00 of the birthplace's local mean time on the statutory date (LM-9 items
  6 and 9, LM-10 `legalFromAt`).
- **R9 (ruling).** The later dates of a `territoryLegal` chart are shown on the clock the birthplace kept. The engine
  gives it in the chart result (`TimeResolution.birthplaceClock`); the renderer only formats it (LM-10 "Display of
  other dates").
- **R8-2, the gap's first wall time (LM-10 `G`, `H`).** At exactly 1880-08-02 00:00:00, `clockReadingsAt` found no
  gap where the change instant is fractional (a birthplace's `From`: Derry 00:29:14.2416Z, Belfast 00:23:42.0984Z),
  so `H` was outside there. The territory notes of Belfast 00:00:00 and Derry 00:00:00 offered none of the zone's
  readings, and Derry's had no `zoneReading` data. Fixed (`hi − 1 ms + before < wall`). Vectors
  E4b-R8-04 (Belfast) and E4b-R8-05 (Derry), from the generator. Unit tests at the edges: `test/core/time.test.ts`,
  "a gap at the birthplace's mean midnight".
- **R8-3, R8 under Europe/Dublin and `Eire` (option (a)).** Inside Ireland's ring the zone's DMT row (#79) starts at the
  birthplace's `From` (LM-3 `rowFrom`, `rowFromAt`; `ROW_STARTS_AT_BIRTHPLACE`); the offset source stays the zone's
  (`iana` on DMT, `birthplaceLmt` / `iana-zoneLmt` before it), with no territory note. LM-9 item 6, last bullet,
  gives the reasons and the rejected option (b). The orchestrator is asked to confirm this reading of "every Irish
  birthplace". Vectors: E4b-R8-06 … -11 (Tralee and Cork, 23:50, 00:00:00 and 00:05), E4b-R8-13 (Dublin under
  `Eire`, 23:59:50, an overlap), E4b-R8-14 (Tralee under `zoneLmt`). Changed: E4b-LM7-02, Cork 1880-08-01 23:55 under
  Europe/Dublin, from a gap to `ok` on Cork's mean time (`beforeRuling8` keeps the gap and its choices).
  E4b-LM6-03 and -04 (Cork 1900, 1870) rebuild unchanged.
- **R8-4, correction of R8-1: 23:58:21.098 → .099.** DMT reads Belfast's `From`, 00:23:42.0984Z, as 23:58:21.0984, so
  the first wall time read twice is 23:58:21.099, not .098 (the last GMT one under `zoneLmt`, 00:23:42.098, stands).
  Corrected in LM-9 item 6, LM-10 "Junctions", §11 item 16 (c), R8-1 above, the rule texts of E4b-R8-01, -03 and
  E4b-R3-10 (`00:23:42.0984Z`), and `lmt.ts`.
- **R8-5, LM-10 `<D>`.** The clause described `f₀`'s jump as the zone's (`Great Britain's time (on which this local time
  did not occur: its clocks jumped …)`) when `f₀` changed only because the birthplace's mean time gave way to GMT at
  `From`. It is now given only when every reading of `H` has the clause's name. Vector E4b-R8-12 (Newry 00:00:10). No
  existing vector changed.
- **IK-8-2, the oracle's IK-8 pipeline check.** `oracle/tests/test_timeinput.py` read the clocks of E4c-P36 … P38
  (`legalAtSunrise`, `legalAtBirth`, the clock names, both offsets and `h = f₀(t)`) from the vectors it checks. It
  now derives them from `oracle/tools/e4b_territory.py`'s `Clock` at the `S` worked by hand in each vector's
  `obtained` and `t = S + ghaṭī × 24 min`. It compares them with the vector, then builds the LM-10 row from them.
- **R9-2, the renderer half is one request.** It covers `src/shared/format.ts` (owner display or daśā),
  `src/renderer/src/model/time.ts`, `src/renderer/src/views/Dashas.tsx`, `src/renderer/src/shell/TimeBar.tsx` (the
  zone shown is the one in force at the instant shown; region from the chart's country for a birthplace clock) and
  `test/dasha/e14-external.test.ts` (daśā), to land together. `test/regression/chart-zone-lmt.test.ts` changes to
  the R9 expectation only after they land.
- **R9-3, open for the orchestrator.** Before `From` the descriptor names the chart's IANA zone (R9's literal
  reading), not the birthplace's mean time that the birthplace kept (LM-10 "Display of other dates").
- **Open (daśā).** The calendar-year boundaries of `src/engine/dasha/calendarYear.ts` (`chartWallZone`) stay on the
  birth's fixed offset for a `territoryLegal` chart.
- **Vectors.** E4b: 160 in all. Added: E4b-R8-04 … -14. Changed: E4b-LM7-02, with `beforeRuling8`. Rule text corrected
  only: E4b-R3-10, E4b-R8-01, -03. `oracle/tests/test_timeinput_e4b_territory.py` rebuilds the territory vectors,
  now including E4b-LM6-03, -04 and E4b-LM7-02.
- **Differential sweep.** The generator and the engine compared on 29 394 wall times (`resolveChartTime` with every
  candidate chosen): every territory boundary of both territories at Belfast, Lisburn, Derry, Bangor, Newry, Galway,
  Tralee, Cork and Dublin under Europe/London, Belfast under `GB`, Tralee, Cork, Galway, Dublin and Newry under
  Europe/Dublin, Dublin under `Eire`, Holyhead, and Strasbourg, Metz and Colmar, under both policies (the band
  excluded). 0 differ.

### R9 review: a birth before `From`, scope, IK-8 wording (2026-12-08; orchestrator)

Source: the orchestrator's rulings of 2026-12-08 (SCOPE rulings 8–10, final) and the review of the two sections above.
R10 (the `transitLedger` timeout of 120 s for ledgers longer than about 2 years) is not this group's work.

- **R9-5, a legal reading before `From` (LM-10 "Display of other dates").** A `territoryLegal` result whose instant
  is before the birthplace's `From` had no `birthplaceClock`. The legal reading chosen in the gap at `From` is such
  an instant: Derry 1880-08-02 00:02 on −0:25:21 is 00:27:21Z, before 00:29:14.2416Z. A pin on that reading is the
  same. Other examples: Galway under Europe/London at 00:05, and Strasbourg and Colmar 1893-04-01 00:10 on +1:00
  (1893-03-31T23:10Z). `resolveChartTime` looked the territory up with `legalTerritoryAt`, which tests `From`. It now
  takes `territoryAt` at the birth (position `inside`) and does not test `From`. The descriptor's first legal segment
  starts at `ms(b) − 1` when `ms(b) ≤ ⌈From⌉`, so the birth reads back on the offset used (00:02:00). With `⌈From⌉`
  it would read on the chart's zone (00:27:21 GMT). Tests: `test/core/time.test.ts`, "a legal reading chosen in the
  gap at From …": Derry chosen and pinned, Belfast 00:00:00 after its `From`, Strasbourg and Colmar 00:10. The values
  come from GN and `zdump -v` arithmetic. The renderer request gains the same two births
  (`test/regression/chart-zone-lmt.test.ts`; verified in a mirror with the whole request applied).
- **R9-4, scope, recorded for the orchestrator.** The descriptor stays absent for every source but `territoryLegal`.
  The task of 2026-12-08 says so: "null/absent for every other offsetSource". So a chart at a territory birthplace
  whose birth is off the legal clock (Belfast 1920, Strasbourg 1919, a pin on the zone's reading, an iṣṭakāla on
  Armistice day whose sunrise was on German time) shows its instants in the window on its zone or at the birth's
  offset. LM-10 "Display of other dates" lists these cases and the extension a ruling would need. Test: `absent for
  every other offset source` now includes Belfast 1920 and that iṣṭakāla.
- **R9-3, unchanged.** Before `From` the descriptor names the chart's IANA zone. That is the text of SCOPE ruling 9
  ("the chart's zone outside it"), which this pass's task repeats. The review asked the orchestrator to confirm it
  against the alternative, the birthplace's mean time (`{null, fixed 4λ}`). That question stays listed here.
- **R8-3, unchanged.** Option (a), R8 at every Irish birthplace under Europe/Dublin and `Eire` too, stays listed for the
  orchestrator's confirmation. SCOPE ruling 8 names the territory and the birthplace's mean time, not a zone id.
- **IK-8-3, wording of the note when `S` and `t` are on different clocks (§4.1.1 IK-8).** It said `the sunrise is shown
  on <CS> …, the birth on <CT> …`. Other views do not show the sunrise on `<CS>`: R9-4 above covers the iṣṭakāla on
  Armistice day, and R9-3 covers E4c-P36's sunrise before `From`. It now reads `the iṣṭakāla gives the sunrise on <CS>
  (UTC<oS>) and the birth on <CT> (UTC<o>).` Changed in TS (`territoryLegalNotice`), the oracle
  (`timeinput.territory_legal_notice`), and E4c-P36 and P37 (`messagePattern`; the clocks and offsets are unchanged,
  and each vector's `obtained` records the old wording). The both-on-the-legal-clock and unknown-time forms (`the clock
  times shown are …`) stay: in both cases the chart is `territoryLegal` and every view shows the instant on the legal
  clock.
- **Routed, not changed here: UT-9 `windowSeconds` on the eve of a per-birthplace `From` (unknown-time owner).** With
  R8 (and LM-9 item 9's per-birthplace start in Alsace-Moselle) the gap at `From` starts at exactly 00:00:00 of the
  birthplace's mean time, and its new offset leaves a fractional reading at the change (Strasbourg 00:29:01.07,
  Derry 00:03:53.24). UT-2's one-second step then puts `U1` of the eve up to 1 s after the change, and `windowSeconds`
  rounds the excess up. Strasbourg 1893-03-31, Derry and Galway (Europe/London) 1880-08-01 report 86 401 and "lasted
  24 h 0 min 1 s (clock change)". Each of those days ran from 00:00 to 00:00 of the birthplace's mean time, exactly
  24 h. Colmar, Metz and Cork (Europe/Dublin) stay below 0.5 s and print nothing. The day after loses the same
  fraction: Strasbourg 1893-04-01 reports 84 658 s, against 84 658.93 s from the change; Derry 1880-08-02 reports
  86 166, against 86 166.76. UT-2 and UT-9 (`docs/spec/unknown-time.md`) are not this group's spec, so the rule is
  not changed here. Proposal to the owner: measure `windowSeconds` from the gap's change instant
  (`gap.transitionUtcIso`) when `firstInstantAtOrAfter(D 00:00:00)` is `afterGap`, and to it when `lastExitOf(D+1
  00:00:00)` resolves through `nonexistent`; leave `U0` and `U1` as they are. A probe of every E15 vector with a window
  (`$SCRATCH/tg-ut/ut.test.ts`, output `ut.out`) changes none of them: V08, V25, V26 and V28 start in a gap and give
  82 800, 712, 139 (139.134) and 2 (2.4) either way. Only the six days at the two `From`s change: the three eves
  become 86 400 (no sentence), Strasbourg 1893-04-01 84 659 ("23 h 30 min 59 s" for "23 h 30 min 58 s"), Derry
  1880-08-02 86 167 ("23 h 56 min 7 s" for "23 h 56 min 6 s") and Galway 1880-08-02 85 749 (for 85 748). New E15
  vectors for the owner: Strasbourg 1893-03-31 and Derry 1880-08-01 (86 400, no "lasted" sentence).
- **Open (daśā), unchanged.** `src/engine/dasha/calendarYear.ts` (`chartWallZone`) keeps the birth's fixed offset for a
  `territoryLegal` chart.
- **Renderer, unchanged.** The renderer half of R9 has not landed (`src/renderer/src/model/time.ts` has no `clock`
  zone), so `test/regression/chart-zone-lmt.test.ts` keeps its fixed-offset expectation. The six request diffs still
  apply to the worktree. With all of them applied in a mirror, `tsc` (web, node) is clean, and chart-zone-lmt,
  e14-external and time.test give 197 passed.

### Ruling 11: one clock model per chart (2026-12-08; time group)

Source: SCOPE ruling 11 (final), "Clarifications of rulings 8 and 9", and the orchestrator's task of 2026-12-08.

- **R9-3, settled (ruling 11, second bullet).** Before a territory's `From` the descriptor follows the chart's own
  `effectiveOffsetFn`: the birthplace's mean time under `birthplaceLongitude`, the zone (its LMT line, then its standard
  time) under `zoneLmt`. A Belfast chart shows 1870-06-01T12:00Z as 11:36:17.9, on 4λ = −23.70164 min = −0:23:42.0984 at
  GN −5.92541° (LM-4). The task gave "−0:23:40 per zdump-free LMT arithmetic 4λ": −0:23:40 is TZ-BZ's Belfast LMT
  (`Zone Europe/Belfast -0:23:40 - LMT 1880 Aug 2`), not 4λ at GN's longitude, which LM-4 prescribes and the birth itself
  uses. The tests use 4λ. `birthplaceClockOf` now builds the list from `birthplaceClockAt`, the function
  `effectiveOffsetFn` reads, so the two cannot drift apart (LM-10 "Display of other dates").
- **R9-4, settled (ruling 11, third bullet).** The descriptor covers every chart entered in zone mode whose clock over
  time is not simply its IANA zone: an LMT-era birth (`birthplaceLmt`, `iana-zoneLmt`: the birthplace's mean time
  until the zone's first standard time, then the zone; under `zoneLmt` outside a territory the list would be the zone
  alone and is omitted), and a birth at a territory birthplace on any offset source, including an iṣṭakāla whose
  sunrise is on the legal clock. A chart on a fixed offset or in LMT mode has none. Kolkata 1863-01-12 (the task's
  example) is on HMT, `iana`, not the LMT era (LM-T1 #61 has its own offset, +5:53:20), so it has none: its 1890 and
  1950 dates are shown on the zone (MMT +5:21:10, IST), as the task expects. Kolkata 1850 (`birthplaceLmt`) carries
  `[{null, fixed 4λ}, {1854-06-27T18:06:32Z, zone}]` and shows the same two readings.
- **R9-5, replaced (ruling 11, third bullet: "A pinned saved birth keeps its pinned offset for the birth itself").**
  Where the record's offset is not the model's at the birth (a pin, a reading chosen in a gap), a fixed segment at the
  record's offset covers the second on either side of `ms(b)`, then the model resumes. The legal segment no longer
  starts at `ms(b) − 1`: Derry 1880-08-02 00:02 on −0:25:21 shows 00:27:22Z on Derry mean time (23:58:07), not DMT.
- **R8-3, settled (ruling 11, first bullet).** Ruling 8 holds at every Irish birthplace whatever its zone id
  (Europe/London, Europe/Dublin, `Eire`, `GB-Eire`): option (a) stands. The descriptor follows it: Cork under
  Europe/Dublin or `Eire` keeps Cork mean time until Cork's `From`, then the zone.
- **Unknown time (unknown-time owner's proposal above, now done).** UT-2 and UT-9 measure `windowSeconds` from and to
  the gap's change instant (`docs/spec/unknown-time.md`, "Changed 2026-12-08"); E15 V30 … V34.
- **The band vectors (LM-10 "Unresolved" and "Resolved" border texts).** `oracle/tools/e4b_territory.py` builds the
  3 km band notes too: E4b-LM10-05, -06 and -22 rebuild, and `oracle/tests/test_timeinput_e4b_territory.py` compares
  every territory vector.
- **Daśā and renderer.** The calendar-year boundaries (`dashaCalendarZone`) and `chartZone` read the descriptor
  whenever it is present (both landed by their owners); `test/regression/chart-zone-lmt.test.ts` expects a `clock`
  chart zone for each chart that now carries one (requested of its owner).

### Ruling 11: instants the time resolution reports (2026-12-08; time group, third follow-up)

Source: the review of the second follow-up ("Ruling 11 presence rule only checks the birth instant for non-territory
charts").

- **Changed.** "Which charts" listed LMT-era births and territory birthplaces only, and tested the LMT era at the birth
  alone. A birth just after a zone's LMT era whose own resolution reports an instant inside it got no descriptor, so
  that instant showed on the zone's LMT line, a clock the chart's model does not use. Buffalo (GN 5110629, −78.87837°)
  under America/New_York, whose LMT (gmtoff −17762) ends at 1883-11-18T17:00:00Z (zdump -v): an unknown time on
  1883-11-18 has its noon on EST (17:00:00Z, `iana`) and its window start at 00:00:00 of Buffalo's mean time
  (05:15:30.809Z), which the views showed as 00:19:28; an iṣṭakāla of 20 ghaṭī counted from that day's sunrise
  (12:16:24.201Z, the birth 20:16:24.201Z on EST) has the IK-8 message "after the sunrise of 1883-11-18 at 07:00:53
  (UTC−05:15:31)" (LM-8 `F`, test/core/time.test.ts), and the views showed the sunrise at 07:16:24 (the birth's fixed −5:00, an iṣṭakāla's chart zone
  without a descriptor). Now a chart whose model is `fixed` anywhere in the span its resolution reports carries the
  descriptor (LM-10 "Which charts", third case; `ownClockWithin` in `src/engine/time/lmt.ts`, `reportedSpan` in
  `src/engine/chart.ts`, `unknownTimeInstants` in `src/engine/unknownTime.ts`). Both Buffalo charts carry
  `[{null, fixed −315.51348}, {1883-11-18T17:00:00Z, zone America/New_York}]`, and the window start and the sunrise read
  00:00:00 and 07:00:53 in every view (`test/core/time.test.ts`, "a birth after the LMT era whose resolution reports an
  instant in it"; the sunrise and the message from the oracle's own resolver, `oracle/py/timeinput.py` `resolve`).
  Vector E15-V35 (`test/fixtures/external/E15.json`, unknown-time) holds the Buffalo unknown time: its window, noon and
  message, which the oracle checks on a clock built from zdump (4λ until 17:00:00Z, then EST), and the descriptor and
  the window start's reading, which the TS tests check.
- **Checked.** A sweep over every zone whose LMT line ends 1801–2399 (two GeoNames places per zone; unknown times and
  iṣṭakālas of 0, 20, 40 and 59 ghaṭī on the day before, of and after the change; `birthplaceLongitude` with both
  anchors and `zoneLmt`; 23 328 charts) found no instant of a resolution shown on another clock than the model's where
  the model is `fixed`. The model and the descriptor still agree everywhere they are compared (weekly 1700–2100 and at
  every segment start ±1 ms; Buffalo added to that test).
- **Not changed (another owner).** An iṣṭakāla without a descriptor is shown on the birth's fixed offset (dashas §1.2.2
  and §1.6: the IANA zone only for `timeMode = "zone"`; `chartWallZone`, `chartZone`). Where the zone itself changes
  between the sunrise and the birth, the views show the sunrise on the birth's offset, not on the zone's clock that
  the IK-8 message reads: Niort (GN 2990355) 1911-03-10, 59 ghaṭī, the sunrise 06:31:33Z on PMT (+0:09:21, a legal
  mean time, FR-1891) reads 06:40:54 in the message and 06:31:33 (WET, the birth's) elsewhere; under `zoneLmt` every
  iṣṭakāla whose Vedic day holds a zone's LMT end. Not a clock of the birthplace's own, so not a descriptor case;
  reported to the display and daśā owners.
- **Open for the orchestrator.** Instants the chart reports that its time resolution does not (daśā periods before the
  birth, the birth's pañcāṅga element starts and Vedic-day sunrise): LM-10 "Which charts", last bullet. Settled by
  SCOPE ruling 13 (next entry).

### Ruling 13: which charts carry the birthplace clock (2026-12-08; time group, fourth follow-up)

Source: SCOPE ruling 13, option (a), which settles the open bullet above, and its iṣṭakāla and pin-segment bullets.

- **Changed (engine).** The third case of LM-10 "Which charts" now tests the span from the birth minus the look-back
  bound L to the end of the chart's forward range, both ends included, together with every instant the resolution
  reports (`shownSpan` in `src/engine/chart.ts`, replacing `reportedSpan`; `ownClockWithin` in
  `src/engine/time/lmt.ts`, whose `CLOCK_SCAN_END`, 2400-01-01, is now exported as the forward end).
  - L is dashas §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS` (`src/engine/dasha/lookBack.ts`, the daśā owner's, derived from
    `VIM_YEARS`, `YOGINI`, `ASH_YEARS` and the settings schema). 21 daśā years (Aṣṭottarī's Venus, BPHS 46.17–20)
    times the longest year any `dasha.yearLength` can have (`custom` at 400 days, dashas §0.3) gives 8400 days.
  - This group's first draft derived the same 8400 in `chart.ts`. It was replaced by the import so there is one
    definition.
  - `test/core/time.test.ts` "ruling 13: the look-back bound L" checks the value against the cited tables. It also
    executes Aṣṭottarī and Vimśottarī with the Moon at the end of a Venus arc under five year lengths. Every first
    period starts at most L before the birth, and under `custom` 400 days within a day of it.
  - `resolveChartTime` computes the span without the daśās, so the `resolveTime` channel and `computeChart` carry
    the same descriptor. The tests compare both for every new example and for the ruling 11 list.
- **Newly carrying the descriptor.**
  - Clock-time births less than L after their zone's LMT era: Ottawa 1895-01-01 12:00 EST, Tokyo 1888-01-02 12:00
    JST, Buffalo 1883-11-18 15:00 EST, Mumbai 1860-06-01 12:00 HMT, and Kolkata 1863-01-12 12:00 HMT (LM-10 and the
    ruling 11 entry above listed it as carrying none).
  - The Buffalo unknown time and iṣṭakāla on 1883-11-19 (listed as carrying none before).
  - Buffalo 1906-11-18 up to 11:59:59 EST. At 12:00:00 its span starts at EST's first second, 1883-11-18T17:00:00Z
    (8400 days = 23 × 365 + 5 leap days), and it carries none.
  - Still carrying none: Kolkata 1880 (MMT), Holyhead 1900, Ujjain 1990, every chart under `zoneLmt` outside a
    territory whose birth keeps the model's offset, and Holyhead 1900 pinned on −0:25:21. The pinned Holyhead's ±1 s
    birth segment is not a clock the birthplace kept (ruling 13, last bullet). An LMT-era birth pinned off the zone's
    LMT line and reopened under `zoneLmt` keeps its birth segment (next entry).
  - A Belfast birth of 2000 still carries its territory's clock: the span reaches 2400.
- **Iṣṭakālas (ruling 13, first bullet).**
  - The engine needs no rule of its own. An iṣṭakāla whose offset comes from the zone carries the descriptor under
    the same test, and its sunrise and later dates read on it.
  - Without the descriptor the renderer reads the IANA zone. This is the zone group's `chartWallZone` and
    `chartZone`, already in place (display §9.6.0, dashas §1.2.2 `Z`).
  - Vectors are in LM-10 "Examples": Niort 1911-03-10 + 59 ghaṭī, Omaha 1883-11-18 + 20 ghaṭī, and Mumbai
    1854-06-27 + 59 ghaṭī, each under `birthplaceLongitude` and `zoneLmt`. The tests check the sunrise to 1 ms against
    the oracle's resolver, the IK-8 note, the descriptor, the chart's zone kind, the sunrise as the views read it,
    and one later date.
  - This also settles the third follow-up's "Not changed (another owner)" bullet: Niort's sunrise reads 06:40:54 in
    every view.
- **Evidence.**
  - Zone transitions come from TZ-MAIN `zdump -v` on this machine: Toronto LMT until 1895-01-01T05:17:31 UT; Tokyo
    LMT until 1887-12-31T14:59:59 UT; New York LMT until 1883-11-18T16:59:59 UT; Chicago LMT until 17:59:59 UT and
    CDT 1918; Paris PMT from 1891-03-15T23:50:39 UT, WET from 1911-03-10T23:50:39 UT, WEST 1925; Kolkata HMT from
    1854-06-27T18:06:32 UT, MMT from 1869-12-31T18:06:40 UT.
  - 4λ comes from the GN coordinates.
  - Every reading is worked by hand from those (for example, Ottawa's MD 1: 21:48:32.707 − 5:02:47.549 = 16:45:45).
  - The sunrises and pañcāṅga starts are the oracle's (`oracle/py/timeinput.py` `resolve`, `oracle/py/panchanga.py`).
  - The daśā starts are checked against the oracle's (`oracle/py/dashas.py` `vimshottari_mds`): Ottawa 61 s apart,
    Tokyo 84 s, Mumbai 200 s. This entry first pinned the engine's instants exactly as regression anchors; the fifth
    follow-up dropped those pins (next entry).
- **ΔT note.**
  - The engine's Swiss Ephemeris 2.10.04 gives ΔT −4.97828 s at 1895. The oracle's pyswisseph 2.10.03 gives
    −4.98878 s.
  - The Moon then differs by about 1.4e-6°. The cross-check's cases run 1900–2100 (`oracle/gen_cases.py`), so
    `compare.py` does not meet these dates.
  - A Vimśottarī balance multiplies the difference by its lord's years per nakṣatra: 1.4e-6° / 13°20′ × 18 years
    (Rāhu) ≈ 60 s. The distance grows with the ΔT difference at the birth and the Moon's speed there, not with the
    elapsed part of the balance (both Ottawa's and Mumbai's MD 1 are Rāhu's 18 years). Measured at each birth (engine
    `sweDeltaTSeconds`, pyswisseph `swe.deltat`, pyswisseph's Moon speed): Ottawa 1895-01-01T17:00Z 0.010492 s at
    11.856°/day → 1.440e-6° → 61.3 s; Tokyo 1888-01-02T03:00Z 0.013359 s at 13.512°/day → 2.089e-6° → 84.1 s (Mercury,
    17 years); Mumbai 1860-06-01T06:06:40Z 9.100684 s against 9.071880 s, 0.028804 s at 14.090°/day → 4.697e-6° →
    200.1 s.
  - The tests therefore allow 120 s (300 s for Mumbai: the larger ΔT difference at 1860, 0.0288 s against 0.0105 s at
    1895, and a faster Moon) against the oracle. No tolerance elsewhere changed.
- **Other owners.**
  - `test/regression/chart-zone-lmt.test.ts` (the zone group's) already expects the ruling's two consequences there:
    - Brest 1900 (Europe/Paris) carries a clock: its span starts 1877, in Paris's LMT era, before
      1891-03-15T23:50:39Z.
    - The Niort iṣṭakāla under the default policy carries `[{null, fixed −1.83508}, {1891-03-15T23:50:39Z, zone
      Europe/Paris}]`, whose segment at the sunrise is the zone, so it reads the same 06:40:54.
  - Display §9.6.0 and dashas §1.2.2, §1.4 already name ruling 13's look-back.
  - In this entry the oracle did not compute the descriptor and the TS tests alone carried it (E15-V35 "TS only"). The
    fifth follow-up added an oracle presence twin (next entry).

### Ruling 13 follow-up (2026-12-08; time group, fifth follow-up)

Source: the review of the fourth follow-up (four minor findings).

- **The birth segment of an included chart: choice (b), code unchanged.**
  - The finding: the text said the birth's ±1 s segment "never makes a chart carry the descriptor", but the absence
    test ("the IANA zone alone") reads the list with the segment in it. So a chart the cases include whose model is
    its zone at every instant carries `[zone, the pin's second, zone]` only because of its drifted pin. Examples are
    London 1840 pinned on its mean time and Galway 1900 (Europe/Dublin, a territory birthplace) pinned at +0:00, both
    under `zoneLmt`. Holyhead 1900 pinned at −0:25:21, which no case includes, carries none.
  - Choice (a), deciding "the zone alone" from the model before the birth segment, would give London's chart no
    descriptor. Its drifted pin would then be read at every instant (§4.7 ZR-4, `chartWallZone`), so a daśā date of
    1900 would show on −0:00:30, a clock London never kept, instead of GMT.
  - Choice (b) keeps the code: the birth reads on its pin and every other instant on the zone. That is ruling 11
    ("later dates follow the clock the birthplace kept at each instant"; "A pinned saved birth keeps its pinned
    offset for the birth itself").
  - The text now says what the code does: the segment never makes a chart pass the cases, but a chart they include
    keeps it. Changed: LM-10 "Which charts" (the absence sentence and the birth-segment bullet), the London example,
    the entry above's "Still carrying none", the `withBirthplaceClock` comment (`src/engine/chart.ts`) and the
    `TimeResolution.birthplaceClock` comment (`src/shared/types/time.ts`).
  - Holyhead's reading of its pin at every instant is ZR-4's, as before ruling 11. Ruling 11 extends ruling 9 only to
    charts whose clock over time is not simply their zone.
  - Vector (`test/core/time.test.ts`, "ruling 13: the test covers …"): London (GN 2643743) 1840-01-12 12:00 pinned on
    −0.50296 min (`birthplaceLmt`) under `zoneLmt` carries `[{null, zone Europe/London}, {1840-01-12T12:00:29.178Z,
    fixed −0.50296}, {12:00:31.178Z, zone Europe/London}]`, the same in `computeChart`. Its readings are 12:00:00 at
    the birth, 11:59:17 at 12:00:32Z (zdump: LMT gmtoff −75) and 12:00:00 at 1900-06-01T12:00Z, and
    `keptClockSegments` gives `[{null, zone Europe/London}]`. Holyhead's drifted pin gives `chartWallZone` = fixed
    −0:25:21. A probe that applied choice (a) failed this test.
- **No daśā instant is pinned.**
  - The fourth follow-up pinned the engine's Vimśottarī starts (Ottawa 1877-06-01T21:48:32.707Z, Tokyo
    1880-01-21T02:30:30.424Z, Mumbai 1845-10-02T03:06:33.067Z). Those expected values were copied from the code under
    test.
  - The tests now check each instant against the oracle within 120 s or 300 s, check that it lies before the zone's
    LMT end (zdump), and check that it reads on the birthplace's mean time (its UTC plus the 4λ typed in the test).
  - The readings worked by hand (16:45:45 and 16:31:00, 11:49:16 and 11:49:29, 07:58:04 and 09:00:01) are asserted at
    those literal instants, where they test the clock.
  - The same holds for the pañcāṅga instants of Ottawa and Buffalo: the nakṣatra start is read at the oracle's
    14:32:21.665Z, the Buffalo sunrise at 12:16:24.201Z, and its tithi start at 04:08:17.818Z (22:52:47 and 23:12:15).
- **Mumbai's 200 s.** The text blamed "a longer balance". The cause is the larger ΔT difference at the birth in 1860
  (0.0288 s against 0.0105 s at Ottawa's 1895) and a faster Moon (14.09°/day against 11.86°/day). Both MD 1s are
  Rāhu's 18 years, and the distance does not depend on the elapsed part. The figures were measured at each birth and
  are recorded in the ΔT note above. The tolerances stay as they were.
- **External vectors and an oracle twin for the presence rule.**
  - E4b-R13-01 … -06 (`test/fixtures/external/E4b.json`, kind `birthplaceClock`) are worked by hand from zdump -v
    lines (listed in each vector), the GN row and L = 21 × 400 days:
    - Beijing 1923-12-31 23:54:16 CST carries the list; 23:54:17 does not.
    - 23:54:16 under `zoneLmt` does not.
    - An unknown time on 1923-12-31 carries it; one on 1924-01-01 does not.
    - Ottawa 1895-01-01 12:00 EST carries it.
  - `test/core/time-external-e4b.test.ts` checks them on `resolveChartTime` and on `computeChart`. A probe that
    shortened L by one day failed E4b-R13-01 and -04.
  - `oracle/py/timeinput_clock.py` is the presence twin, written from this section's text and dashas §1.4. It derives
    L from oracle/py/dashas.py's tables and the 400-day bound of dashas §0.3, builds LM-5's model from a zdump listing,
    and applies the span test. `oracle/tests/test_timeinput_clock.py` rebuilds the six vectors, checks the twin's
    edges at E + L − 1 ms and E + L, and compares the frozen lines with this machine's zdump.
  - The twin also checks E15-V35's descriptor (`oracle/tests/test_unknown_time.py`). E15-V35 is no longer "TS only".
  - The twin covers birthplaces outside the LM-10 territories whose LMT era is lines named LMT with a single LM-4 k.
    The territory clocks stay with `oracle/tools/e4b_territory.py`.

### Ruling 13: the unknown-time alternatives (2026-12-08; time group, sixth follow-up)

Source: the review of the fifth follow-up (one minor finding, from before ruling 13).

- **The finding.** `unknownTimeAlternatives` (`src/engine/unknownTime.ts`: the UT-3 to UT-6 results without a chart)
  built its daśā candidates' calendar zone (unknown-time UT-6.3) from the UT-4.2 record as `resolveUnknownTime`
  returns it, which never went through the presence rule of LM-10 "Which charts". Its `time` had no
  `birthplaceClock` where the chart and the `resolveTime` channel had one, so under `calendarYear` it read the
  anniversaries of an instant in the zone's LMT era on the zone's LMT line, or, where the working noon itself fell
  in that era (`offsetSource` `birthplaceLmt`), on the birthplace's fixed mean time. The chart's own candidates
  (`chartUnknownTime`, from the chart's `time`) were right.
  - Measured (the verifier's probes, re-derived by hand in the seventh follow-up's review): Buffalo 1883-11-18,
    `md1EndLatest` of Vimśottarī Jupiter, Yoginī Piṅgalā and Aṣṭottarī Sun 1 168.809 s later than the chart's (New
    York's LMT −4:56:02 against Buffalo mean time −5:15:30.8088); Ottawa 1895-01-01 884.451 s earlier on all three
    (Toronto's LMT −5:17:32 against Ottawa mean time −5:02:47.549); Mumbai 1854-06-27 on the fixed mean time
    +4:51:31.826 instead of HMT +5:53:20 and MMT +5:21:10, later by 3 708.174 s (Jupiter, Dhanyā, Sun), 1 778.174 s
    (Saturn) and 3 502.4 s (Piṅgalā). Charts that
    only ruling 13 includes (Buffalo 1883-11-19, Mumbai 1860-06-01) agreed on both paths. Only tests call the
    function.
- **Changed (engine).** The presence rule moved, unchanged, from `src/engine/chart.ts` to
  `src/engine/time/birthplaceClock.ts`: `withBirthplaceClock`, `shownSpan`, and `unknownTimeInstants` (from
  `src/engine/unknownTime.ts`, which `shownSpan` reads; there it would have made an import cycle). `resolveChartTime`
  calls it as before, and `unknownTimeAlternatives` now calls it on its record, so its `time` is
  `resolveChartTime`'s and its calendar zone `dashaCalendarZone(input, time)` minus `birthUtcMs`, as the chart's. The
  module imports dashas §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS` from `src/engine/dasha/lookBack.ts` directly (still one
  derivation) and is not exported from `src/engine/time/index.ts`.
- **Spec.** Unknown-time UT-6.3's calendar-zone bullet now reads "the chart's calendar zone without the birth
  instant, `dashaCalendarZone(input, time)` minus `birthUtcMs`: the birthplace clock when the record carries
  `birthplaceClock`, else `{kind: 'iana', zone}` in `zone` mode, `{kind: 'fixed', offsetMinutes}` otherwise", with a
  change record; UT-10.1 names the presence rule; LM-10 above names the new module.
- **Vector E15-V36** (`test/fixtures/external/E15.json`): Buffalo 1883-11-18 under `calendarYear`.
  - Every anniversary n ≥ 1 of U0 (00:00:00 of Buffalo mean time, 05:15:30.8088Z) is 00:00:00 EST on 18 November,
    05:00:00Z: `o0 − oStar` = −18 930 809 + 18 000 000 ms (zdump: no change from 1883-11-18T17:00Z to 1918-03-31T07:00Z).
    On the LMT line it is 05:19:28.809Z, 1 168 809 ms later.
  - With the Moon at U0 from the Swiss Ephemeris (pyswisseph, 81.92721281°, Punarvasu), Vimśottarī Jupiter's latest
    end is 1897-07-27T02:08:20.285Z and Yoginī Piṅgalā's 1885-08-04T16:38:32.535Z (5e-6° of Moon longitude through
    the balance arc; ΔT differs by 0.0156 s between the engine's SE build and pyswisseph 2.10.03 at U0).
  - `test/unknown-time/vectors.test.ts` checks that `unknownTimeAlternatives` carries `resolveChartTime`'s record
    (descriptor included) and the chart's candidates, the two ends against the vector, and each end against
    `A(n) + f (A(n+1) − A(n))` on the 05:00:00Z anniversaries with the engine's Moon to 1 ms. A probe that took the
    record without the descriptor failed all four tests (by 1 168 808.8 ms on the hand relation).
  - `oracle/tests/test_unknown_time.py` checks the vector on the oracle: its clock (this machine's tz database through
    LM-5) and the zone's LMT line as calendar zones, the ends and their 1 168 809 ms distance, and the hand relation
    with the oracle's Moon.

### Not changed, still open (see §11)

- The defaults for nodes (mean) and sunrise (hinduGeometric) are supported only by classical and SE/Drik
  arguments. The JHora defaults remain UNVERIFIED. The local PyJHora copy (`dl/pyjhora/const.py`,
  `jhora/utils.py`) defaults to true nodes and to `BIT_HINDU_RISING` without refraction. That is third-party
  evidence; it agrees with the sunrise default and disagrees with the node default.
