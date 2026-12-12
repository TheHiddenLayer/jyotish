# Verification report (GOALS.md OUTPUT)

Date: 2026-12-06. Machine: macOS (Darwin 25.6.0), Node v25.8.1, Electron 45.6.1, sweph 2.10.4 (SE 2.10.04),
oracle Python 3.14 venv (pyswisseph 2.10.03, skyfield 1.55, JPL `oracle/de440s.bsp`).

The final goal-check pass ran every check below again from scratch. It did not reuse earlier reports. Scratch outputs
(logs, case files and dumps) are in `$SCRATCH/verify/`. That folder can be
cleared, so every number needed is copied into this file.

**Verdict: every DONE WHEN layer passes.** The goal check found no failures, so this pass changed no source code.
It wrote only this file and `README.md`.

---

## 1. Per-layer results

### Static: PASS

| Command | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.web.json`) | exit 0, 0 diagnostics |
| `npm run lint` (`eslint .`) | exit 0, 0 problems |
| `grep -rn eslint-disable src test scripts` | 0 occurrences, so no suppressions need a written reason |

### Build: PASS

| Command | Result |
|---|---|
| `npm run build` (`electron-vite build`) | exit 0. 0 lines matching `warn`. Three bundles: `out/main/index.js` (300.10 kB), `out/preload/index.js` (1.97 kB), `out/renderer/` (index.html, `index-*.js` 1,166 kB, CSS 47 kB, Noto font subsets) |

There were no build warnings. One note: vitest (not the build) prints a Vite `configLoader: 'native'` notice about
the ESM syntax in `vitest.config.ts`. It is informational and does not indicate an error.

### Unit: PASS

`npm test` (`vitest run`): **61 test files, 2388 passed, 2 skipped, 0 failed** (2390 tests, 331 suites), 6.1 s.

The 2 skipped tests are the env-gated cross-check runners. They run only under `scripts/dump-ts.mjs` and
`scripts/jpl-ts.mjs`. Both runners were run separately below, so nothing is actually skipped.

| Area (`test/…`) | Tests | What they are |
|---|---|---|
| core | 291 | math/indexing boundary tables, time zone/LMT/DST vectors (astro-core §4.6), ephemeris vectors (§3.4, §5.5, §6.3), settings schema |
| vargas | 570 | V5/V6/V7 rule tables, every varga scheme, PUBLISHED PVR worked examples (vargas §11.1), Bill Cosby full-pipeline vector (§11.2), Vimshopaka W1 (BPHS-S pp. 98–99) |
| panchanga | 454 | index vectors §17.1, sunrise-dependent day vectors §17.4, PAC-PH new/full-moon instants §17.3, DRIK-DP masa/year/ayana/ritu §17.10 |
| integration | 258 (+2 env-gated) | whole-chart composition, settings sweep (every non-default enum/bool value), canonical-dump contract shape, committed JPL DE440 fixture (24 random instants + 4 §2.5 dates), main-process handlers/storage/validation/places |
| jaimini | 205 | karakas, arudhas, rasi drishti, special lagnas, upagrahas, T-NK nakshatra/tara vectors, end-to-end C-A/C-B/C-C charts |
| ui | 184 | display §4.5 formatting, §5.2 North sign numbering, §7.5 layout vectors, §13.3 example charts, contrast/glyph coverage |
| dasha | 137 | Vimshottari V-01…V-17 (PVR Ex. 50/51, BPHS 46.16, V-15 savana instant), Yogini Y-01 (BPHS 46.195–199), Ashtottari A-01…A-06 (PVR §17.2), Chara C-01…C-12 (AIFAS ch. 6–8, Amitabh and Lata Mangeshkar charts) |
| dignity | 128 | spec rule tables (relationships, dignities, drishti, combustion, yuddha) |
| strength | 95 | Ashtakavarga PUBLISHED PVR Charts 6/7/12 and Examples 40–43 (A8.1–A8.4b), shodhana branch vectors A8.6, real-chart A8.7. Shadbala unit vectors B12.1/B12.1c, full-chart vectors B12.2, invariants B12.3 |
| regression | 68 | one test per accepted review finding (F1–F18) |

The independent oracle's own spec-vector tests also pass. Command: `python -I oracle/tests/test_*.py`.

| Oracle test file | Result |
|---|---|
| astro | 345 vectors passed |
| chara | 12 passed |
| dashas_ext | 8 passed |
| dashas | 28 passed (worst date deviation 0.0152 s) |
| dignity_jaimini | 603 passed |
| panchanga_ext | 1241 passed |
| panchanga | 13 passed |
| strength_ext | 3264 passed |
| strength | 28 passed |
| vargas | 2339 passed |

All 10 files reported 0 failed.

### Correctness: cross-check against the independent Python oracle: PASS (0 mismatches)

```
P=$PY
$P -I oracle/gen_cases.py 500 cases4242.json --seed 4242          # 400 random + 100 boundary-edge cases
#   + dump_settings.ashtottari_force=true on every 5th case (100 cases), to also exercise forced Ashtottari
node scripts/dump-ts.mjs cases4242f.json ts.json                  # exit 0 (11.9 s)
$P -I oracle/dump.py     cases4242f.json py.json                  # exit 0 (34.7 s)
$P -I oracle/compare.py py.json ts.json --stats --require-match-pairs
#   (updated 2026-12-08: the gate now passes --require-match-pairs and also expects "match pairs: N pairs,
#   0 mismatches"; this report's 2026-12-06 run predates the match-pair leg and printed "OK: no mismatches", exit 0)
```

There were 500 cases. Neither side produced an `error` entry or a null section. Every one of the 16 top-level sections
was present on both sides. Tolerances are the contract values in `docs/ARCHITECTURE.md`, with no loosening:
longitudes 1e-6°, `*_jd` 1e-5 d, shadbala 0.01 virupa, other floats 1e-9, and everything else exact.

| Section | Numeric key patterns | Leaves compared | max \|diff\| | Mismatches |
|---|---|---|---|---|
| ayanamsa | 1 | 500 | 0 | 0 |
| bodies (lon/lat/speed/retro, As) | 28 | 14,000 | 0 | 0 |
| vargas D1–D12, D16, D20, D24, D27, D30, D40, D45, D60 (20 charts × 10 points) | 200 | 100,000 | 0 | 0 |
| nakshatra (index, pada) | 20 | 10,000 | 0 | 0 |
| vimshottari (MD + AD) | 4 | 100,000 | 0 | 0 |
| panchanga (sunrise/sunset/next sunrise, vara, tithi, nakshatra, yoga, karana + end times) | 12 | 6,000 | 0 | 0 |
| panchanga-ext (masa, years, samvatsaras, ayana, ritu, solar month, kalams, Abhijit, 24 horas, choghadiya) | 38 | 55,380 | 4.6e-8 d (`year_start_jd`; tol 1e-5) | 0 |
| ashtakavarga (BAV, SAV) | 8 | 48,000 | 0 | 0 |
| shadbala (6 components + total) | 49 | 24,500 | 1.1e-13 | 0 |
| strength-ext (vimshopaka, bhava bala, ishta/kashta, reduced AV, all vargas, avasthas, tara, drishti virupas, rasi drishti, sree/pranapada, upapada, karakas) | 408 | 325,000 | 6.3e-13 | 0 |
| karakas (AK…DK) | strings | 4,000 | exact | 0 |
| arudhas A1–A12 | 12 | 6,000 | 0 | 0 |
| special_lagnas (hora, ghati, bhava) | 3 | 1,500 | 0 | 0 |
| upagrahas (gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu) | 7 | 3,500 | 1.1e-13 | 0 |
| dashas-ext: Yogini MD+AD; Ashtottari MD+AD (286 cases non-null: 222 applicable + forced); Chara MD+AD (9,990 MDs); **Vimshottari 5-level chains** (1,500 chains × 5 levels) | 20 | 728,136 | 0 | 0 |
| **Total numeric leaves** | | **1,422,516** | | **0** |

Vimshottari to 5 levels is covered in two places. `dashas-ext.vimshottari_chains` does it through the app's own
`expandDasha` path, and the unit tests also cover V-01 to V-17.

Since 2026-12-08, `--require-match-pairs` also fails a dump case that holds nothing but `id` (and `error`), once per
case and side (key `<case>`), and a section that is null in the same case on both sides (key `<section>`, once per
section, case and side; a section that raises is written as null), so dumps of such cases, or runners that raised on
the same cases, cannot pass by comparing nothing. The same day the
`panchanga-birth-ext` section (panchanga §8.4) joined the cross-check, but the gate's cases use the default settings,
where its `PANCHANGA_CALENDAR_AYANAMSA` note is never emitted: the gate checks only that it is absent, and the note's
text is cross-checked by the variant sweep `oracle/variants/panchanga.json`, which names the section since 2026-12-08
(7 patches × 40 cases, every patch OK; `oracle/variants/run.py variants/panchanga.json --cases 40`). The earlier ad hoc
runs of 2026-12-08, 0 mismatches each: 12 calendar-ayanamsa patches × 12 cases (`oracle/variants/run.py`;
132 of these notes and 6 `PANCHANGA_TOPOCENTRIC_DIFFERS` notes), and 10 chart-ayanamsa patches × 10 cases (100 and
3; `core.ayanamsa.mode` declared for the oracle in memory only, because `oracle/py/panchanga_ext.py` does not declare
it for this section).

### Correctness: JPL DE440 (independent ephemeris): PASS

```
$P -I oracle/jpl_check.py --n 250 --seed 4242 --workdir … --json jpl4242.json   # fresh seed: RESULT: PASS
$P -I oracle/jpl_check.py                                                        # documented seed 440: RESULT: PASS
```

Method. The check uses 250 random UT instants from 1900-01-01 to 2101-01-01, plus the four astro-core §2.5 dates. The
app's sidereal longitude (default Lahiri, SE's own ΔT) is compared with the DE440 apparent longitude (skyfield, true
ecliptic and equinox of date, at the app's TT) minus the app's true Lahiri ayanamsa. GOALS.md requires < 1″ for
planets and < 2″ for the Moon. The internal tolerance is 0.05″.

**Max error per body (seed 4242 / seed 440):**

| Body | true − true | mean − mean | Goal |
|---|---|---|---|
| Su | 0.00151″ / 0.00153″ | 0.00036″ | 1″ |
| Mo | 0.00640″ / 0.00786″ | 0.00715″ | 2″ |
| Me | 0.00155″ / 0.00153″ | 0.00036″ | 1″ |
| Ve | 0.00160″ / 0.00152″ | 0.00059″ | 1″ |
| Ma | 0.00165″ / 0.00152″ | 0.00036″ | 1″ |
| Ju | 0.00184″ / 0.01368″ | 0.00102″ | 1″ |
| Sa | 0.00167″ / 0.00160″ | 0.00056″ | 1″ |
| True Rahu vs DE440 osculating node | 0.122″ / 0.045″ | | 0.5″ (AC §3.3) |
| Mean Rahu vs Meeus ch. 22 − mean ayanamsa | 0.324″ / 0.326″ | | 1″ |
| Spica: app sidereal vs DE440 − app ayanamsa | 0.00167″ | | 0.05″ |

Every result is at least 70 times inside the GOALS.md bound. Other results from the same run:

- (true − mean) ayanamsa matches the IAU2000A Δψ to a max of 0.0018″.
- TRUE_CITRA puts DE440 Spica at 180° to within 0.0017″.
- With LAHIRI, Spica sits 32.8″ to 80.8″ short of 180°. This is the documented "about 1′", with annual aberration
  ±20.5″.

### Correctness: Lahiri against published IAE / CRC / Rashtriya Panchang values: PASS

Same run (astro-core §2.6), separate from DE440:

| Row | Published | App − published | Tolerance |
|---|---|---|---|
| CRC-1956 (LAHIRI_ICRC) | 23°15′00″ | 0.296″ | 0.4″ |
| CRC-1959 (LAHIRI_ICRC) | 23°17′16″ | 0.323″ | 0.4″ |
| RP-1961 (LAHIRI_ICRC) | 23°18′47″ | 0.037″ | 0.4″ |
| IAE1989-1989 mean | 23°42′12.34″ | 0.073″ | 0.2″ |
| IAE1989-1990 mean | 23°43′02.62″ | 0.044″ | 0.2″ |
| IAE2019-2000 mean | 23°51′25.53″ | 0.002″ | 0.2″ |
| IAE2019-2019 mean | 24°07′21.20″ | 0.122″ | 0.2″ |
| IAE2019-2020 mean | 24°08′11.46″ | 0.124″ | 0.2″ |
| IAE1989-1950 mean (informational) | 23°09′30.79″ | 0.620″ | 0.7″ |

- All 14 rows match the SE production value to ≤ 4.5e-5″.
- The §2.5 true and mean Lahiri values at 1900, 1950, 2000 and 2025 match to ≤ 1.6e-6″.
- The §2.5 Spica values match to ≤ 4.5e-5″.

### Correctness: known-chart / published regression vectors: PASS

All are in `npm test` (above):

- PVR Vimshottari Ex. 50/51 and BPHS 46.16 (V-09…V-15).
- Yogini Y-01, and Ashtottari A-01…A-06.
- AIFAS Chara examples, plus the Amitabh (C-01) and Lata Mangeshkar (C-12) charts.
- PVR Ashtakavarga Charts 6/7/12 and Examples 40–43.
- Bill Cosby Jupiter full pipeline (PVR-VA Ex. 27) and Vimshopaka W1.
- Shadbala B12.2 full charts.
- Drik sunrise/sunset, New Delhi 2025-01-01 (astro-core §6.3).
- PAC-PH new/full moons and DRIK-DP masa/year/ayana/ritu (panchanga §17).
- Display §13.3 example charts.
- One regression test per accepted review finding (`test/regression/*`, 14 files, 68 tests).

### E2E: PASS

`npm run e2e` (`npm run build && node test/e2e/e2e.mjs`): exit 0. Result: **"E2E PASSED: 58 checks, 0 failures,
43 screenshots"**.

The run drives the built app through Playwright `_electron`, with a temporary `--user-data-dir`:

- The real engine bridge is used (no MOCK badge).
- First-run chart-style dialog.
- New chart: search for Chennai, pick it, enter 1980-03-15 06:45:00. The zone is Asia/Kolkata (+05:30) and the
  header shows the time exactly as entered.
- Every tab is visited.
- North, South and East styles; English, IAST and Devanagari labels; light and dark themes.
- Geometry checks: every planet label sits in the sign cell the engine computed, in all 3 styles. SAV numbers are in
  the correct cells in all 3 styles (total 337). There is no overflow and no font tofu.
- Vargas: the UNVERIFIED badge is on exactly D5, D6, D8, D11, D81, D108 and D144.
- Help dialog: GeoNames (CC BY 4.0) and Swiss Ephemeris credits, with https links that open in a new window.
- Save, reload, reopen from the sidebar, then re-check placements and the planet table.
- DST overlap (New York 2021-11-07 01:30): both offsets are offered, the later one is chosen, and the header reads
  UTC−05:00.
- DST gap (2021-03-14 02:30): the dialog names the clock jump 02:00 to 03:00.

Screenshots are in `docs/screenshots/`, and the report is `docs/screenshots/e2e-report.json`:

| # | Screenshot | # | Screenshot | # | Screenshot |
|---|---|---|---|---|---|
| 01 | first-run-chart-style | 02 | boot-sample-chart | 03 | place-search-chennai |
| 04 | birth-form-filled | 05 | overview-north-en-light | 06 | overview-north-D1-closeup |
| 07 | overview-south-en-light | 08 | overview-south-D1-closeup | 09 | overview-east-en-light |
| 10 | overview-east-D1-closeup | 11 | overview-north-iast | 12 | overview-north-devanagari |
| 13 | overview-north-devanagari-D1-closeup | 14 | overview-south-devanagari-D1-closeup | 15 | overview-east-devanagari-D1-closeup |
| 16 | overview-north-dark | 17 | vargas-north | 18 | vargas-south |
| 19 | vargas-east | 20 | vargas-enlarged-D9 | 21 | vargas-vimshopaka |
| 22 | dashas-vimshottari | 23 | dashas-vimshottari-level5 | 24 | dashas-yogini |
| 25 | dashas-astottari | 26 | dashas-carajaimini | 27 | panchanga |
| 28 | panchanga-bottom | 29 | ashtakavarga | 30 | ashtakavarga-bottom |
| 31 | strength | 32 | strength-bottom | 33 | jaimini |
| 34 | jaimini-bottom | 35 | transits | 36 | transits-bottom |
| 37 | settings | 38 | settings-bottom | 39 | settings-display |
| 40 | reloaded-from-sidebar | 41 | dst-ambiguous-prompt | 42 | dst-resolved-chart |
| 43 | dst-gap-prompt | | | | |

Spot check of 05 (D1/D9 for the Chennai chart). The lagna and Sun are in Pisces at sunrise. Mars, Jupiter and Saturn
are retrograde together in Leo, which matches the known 1980 configuration. Screenshot 27 (pañcāṅga) shows Monday
2026-12-07, which is the current civil date at Chennai.

### Observability: PASS

| Source | Count |
|---|---|
| Renderer console messages | 0 (0 errors, 0 warnings) |
| Page errors | 0 |
| Main stdout | 0 lines |
| Main stderr | 2 lines, both Playwright's own debugger notices ("Debugger ending on ws://…", "For help, see …") |

The main-stderr lines contain no `[main]`, `[storage]`, `Uncaught`, `Error:`, `:ERROR:` or `:FATAL:` lines. The
E2E harness fails the run on any of those.

### Boundary: PASS

Saved chart files are JSON with `schemaVersion: 1` (`src/shared/types.ts` `SavedChartFile`, `src/main/storage.ts`).
Other versions are rejected, or upgraded through the `CHART_MIGRATIONS` framework. The settings file also has
`schemaVersion: 1`, with a tolerant upgrade and a pre-upgrade backup. Tested in `test/integration/main-storage.test.ts`
and `test/regression/settings-store.test.ts`.

GOALS constraints were also confirmed in code:

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`.
- Navigation is blocked; only `https:` links are handed to the OS browser.
- CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; …`.
- No runtime network calls: there is no `fetch`, XHR, WebSocket or `net.request` in `src/`.

---

## 2. What changed overall (all phases)

- **Research.** Seven specs in `docs/spec/` (astro-core, vargas, dashas, panchanga, strength, jaimini-misc, display),
  about 9,000 lines. Each spec has citations, settings tables and reference vectors, and each went through an
  adversarial review recorded in its Review log.
- **Engine.** Pure TypeScript (`src/engine/`) on Swiss Ephemeris 2.10.04:
  - time and zones (IANA, LMT, DST ambiguity and gaps)
  - positions, ayanamsa and houses
  - 24 vargas plus Vimshopaka
  - dignity, combustion and yuddha
  - Vimshottari (5 levels), Yogini, Ashtottari and Chara dashas
  - birth and day panchanga, masa and samvatsara
  - Ashtakavarga, Shadbala, Bhava bala and Ishta/Kashta
  - Jaimini karakas, arudhas, rasi drishti, special lagnas and upagrahas
- **App.** Electron main, typed invoke-only preload and React renderer: North, South and East charts; Vargas; Daśās;
  Pañcāṅga; Aṣṭakavarga; Strength; Jaimini; Transits; Settings with spec citations; an offline GeoNames place search;
  versioned chart and settings storage.
- **N-version oracle.** `oracle/py/*.py` was written from the specs only, along with the canonical dump contract and 3
  extensions (strength-ext, panchanga-ext, dashas-ext). The converge loop found 306 Chara MD/AD length mismatches in
  round 1 (a rule-logic difference, resolved in that round). Round 2 had 0 mismatches.
- **JPL check.** `oracle/jpl_check.py` (DE440 via skyfield, nodes, Spica, IAE/CRC/RP rows), plus a committed fixture
  test `test/integration/jpl-de440.test.ts`.
- **E2E.** `test/e2e/e2e.mjs` (Playwright `_electron` against the built app).
- **Review fixes accepted, each with a regression test:**
  - F1: year-info at the start of the range.
  - F2/F17: true-solar dasha outside the ephemeris now gives a warning instead of a failure.
  - F3/F12: topocentric `expandDasha` over IPC.
  - F4: UTC/Etc zones are not treated as the LMT era.
  - F5/F8/F18: vara and civil day at the date line and at polar latitudes.
  - F6: the KP preset now applies.
  - F7: gaps and overlaps under birthplace LMT.
  - F9: `sunrise.useElevation` now has an effect.
  - F10: Kendradi always uses Sripati.
  - F11: the chart zone follows `offsetSource`.
  - F14: settings saves are serialized.
  - F15: settings and chart migration.
- **This pass.** No code changes, because all checks were green. Wrote `docs/VERIFICATION.md` and `README.md`.

---

## 3. Ranked uncertainties and recommendations

The cross-check proves that the TS engine and the Python oracle implement **the same reading of the specs**. It
cannot prove that a spec's reading of a classical text is the right one. These are the remaining risks, highest
impact first.

### DISPUTED defaults (each has a default and an alternative exposed as a setting)

1. **Shadbala special aspects, `strength.drishti.specialModel`.** Default `bphsAdditive` (Santhanam's notes,
   +15/+30/+45). Alternatives: `bphsVerse` (the BPHS 26.9–12 verses) and `pvrOverride`. This affects Drik bala for
   every chart. The Jupiter +45 constant is itself UNVERIFIED (jaimini-misc §15.2/§15.13).
   *Recommendation:* compare with a second translation (G.C. Sharma) or with JHora output before calling the default
   "traditional". Show the active model in the Strength tab.
2. **Moon Paksha bala, `strength.shadbala.paksha.moonMode`.** (Updated 2026-12-08 for the default change of plan D1′;
   this report's run used the earlier default.) DEFAULT `alwaysBenefic` for new settings: her Paksha bala is her phase
   value x = fold(Moon − Sun)/3 in every phase (Raman, *Graha and Bhava Balas*, ch. XI Summary p. 106; inferred from
   BPHS 27.18 with 28.3–4; the value the AIFAS *Text Book on Shadbala* prints for a waning Moon; strength §B3.2).
   Settings saved before defaults epoch 1 keep `byNature` until the user adopts the change (D21). Alternatives:
   `ramanAshtami` (Raman §53: benefic from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī) and `byNature` (Santhanam's note: a waning
   Moon is malefic, 60 − x). Her value counts twice in the Shadbala total, so `alwaysBenefic` and `byNature` differ by
   up to 120 virupas (2 × 60) for a waning Moon, and so does the Bhava bala of every house whose madhya lies in Cancer
   (up to four houses at high latitudes). Her nature for aspects and for Mercury does not change (strength §B0.3).
   *Recommendation:* keep the default; JHora output for a waning Moon (strength C.7a) would settle it against
   `ramanAshtami`. Surface the setting in the Moon's Shadbala row tooltip.
3. **Abda/Masa ahargana count, `strength.shadbala.abdaMasa.aharganaCount`.** Default `elapsed` (Surya Siddhanta
   1.51–52). Alternative: `inclusive` (Raman Table I / PyJHora). The two differ on the last day of each 30- or
   360-day period, which is about 3.3% of births for the Masa lord and 0.28% for the Abda lord.
   *Recommendation:* keep the default. Verify against the Raman *Graha and Bhava Balas* book, which the research
   could not access.
4. **Saptavarga Vimshopaka weights, `vargas.vimshopaka.saptavargaWeights`.** Default `santhanamTable`. Alternative:
   `chapter6Order`. The Sanskrit verse does not assign the numbers to vargas.
   *Recommendation:* settle it with a second printed translation or with observed JHora output.
5. **Varnada final direction, `jaimini.varnada.finalCountBy`.** Default `lagnaParity` (Raman/Rath via secondary
   sources). Alternative: `resultParity` (literal Sharma/Santhanam, which can only produce odd-numbered signs).
   *Recommendation:* keep the default. The literal reading makes one branch of the verse unreachable.
6. **Chara `bphs` variant, node dignity.** Not a setting: the spec leaves it out of v1 because no node
   exaltation/debilitation table is specified. The default `knrao` variant is unaffected, since K.N. Rao ignores
   this exception.
   *Recommendation:* add a node-dignity table to dashas.md before offering it.

### UNVERIFIED items with the highest practical impact (from the spec registers)

7. **JHora defaults were never observed directly** (all specs). Any claim that the app matches JHora is unverified.
   Default nodes are `mean` and the default sunrise is `hinduGeometric` (disc centre, no refraction). PyJHora's
   defaults are true nodes, which disagrees, and the same sunrise, which agrees.
   *Recommendation:* run a JHora comparison on 10–20 charts if a JHora install is available. Do not advertise JHora
   parity until then.
8. **Indian civil-time history before 1955** (astro-core §11.6, §11.10): Calcutta and Bombay Time, war-time 1941 vs
   1942, and whether LMT records used mean or apparent time. This affects old Indian birth charts by minutes, which
   can change the lagna and dashas.
   *Recommendation:* keep the `indiaHistoricalWarning`. Encourage `fixedOffset` or `lmt` entry when the source
   record's convention is known.
9. **Dasha year length** (dashas §8.1–2, §8.11). The default is the sidereal year 365.256363004 d. PyJHora uses
   365.256364, and Parashara's Light is claimed to use 365.25. The difference is a few hours per decade in sub-period
   dates.
   *Recommendation:* the setting exists (`dasha.yearLength` / `customYearDays`). Document it in the Daśās "About"
   panel.
10. **Classical verse sources for Rahu kalam, Yamaganda and Gulika tables, Abhijit, Choghadiya, and the samvatsara
    order** (panchanga §19.1). The northern Barhaspatya bija (−8) is *fitted* to Drik 2024–2030 (§19.4).
    *Recommendation:* add Drik vectors outside 2024–2030 (for example 1950 and 2080) to the regression tests.
11. **Varga schemes with no primary source** (vargas §12.3–5): Somanatha D3; D108, D144 and D150; D81; D5, D6, D8
    and D11 (PVR only).
    - D150 is computed only when `vargas.experimental` is on.
    - Somanatha D3 and D150 carry an `EXPERIMENTAL` warning, which shows as a badge in the UI.
    - **RESOLVED.** D5, D6, D8, D11, D81, D108 and D144 (`SECONDARY_SOURCE_VARGA_KEYS` in `src/shared/types.ts`)
      are charted with `unverified: true` and one info-level `UNVERIFIED_RULE` warning (source "vargas §4, §12").
      The Vargas tab shows an UNVERIFIED badge on these tiles and a note in the enlarged view. Covered by
      `test/vargas/vimshopaka.test.ts` and an E2E check.
12. **Display conventions** (display §14): the East Indian lagna marking, the regional South "mirrored" layout, and
    the Hindi markers व/अ. These are UI conventions only, and settings exist.
    *Recommendation:* no action.
13. **Ashtakavarga/Shadbala text-vs-table conflicts** (strength C.4–C.6, C.9): moolatrikona ranges, Ekadhipatya
    `emptyGreaterRule`, multiplier conflicts, and Bhava-bala twilight. The defaults follow the published worked
    examples, which pass.
    *Recommendation:* no action beyond the existing settings.

### Minor observations (not failures)

- **GeoNames attribution. RESOLVED.** The "?" help dialog now has a Credits section: GeoNames (CC BY 4.0, with
  links to https://www.geonames.org/ and the licence), the Swiss Ephemeris (Astrodienst AG, AGPL v3 or Swiss
  Ephemeris Professional License), and a note that calculation rules are cited in `docs/spec`. The links use
  `target="_blank"`, so the main process denies the window and opens only `https://` URLs via `shell.openExternal`.
  E2E checks the credits.
- **CSP allows `style-src 'unsafe-inline'`.** React inline styles need it, and scripts stay `'self'` only.
  *Recommendation:* acceptable. Revisit if a nonce-based setup is adopted.
- **The production renderer bundle included the mock API chunk** (`mockApi-*.js`, 62 kB). **RESOLVED.** The dynamic
  import in `src/renderer/src/api.ts` is now behind `import.meta.env.DEV`, so production builds do not emit it.
  Without the bridge, a production build shows the bridge error instead. After `npm run build`, `out/renderer`
  contains only `index-*.js`, and grepping it for `jyotish.mock`, `createMockApi` or `mockApi` finds nothing.
- **Cross-check ΔT.** Both cross-check runners pin ΔT to the app's value (contract). App-path differences that come
  only from ΔT are covered by the JPL check, which uses SE's own ΔT and stays ≤ 0.008″.

---

## 4. Cannot verify

- The quality of interpretive or predictive judgments. The app computes values and does not interpret them.
- Windows and Linux packaging; code signing and notarization (macOS); installers. Only the unpackaged `out/` build
  was exercised.
- `npm run dev` (Vite dev server with HMR) was not exercised in this pass. E2E runs the production build, the same
  bundles `npm start` previews.
- Parity with Jagannatha Hora, Parashara's Light or Kala: none of them was available.
- Primary classical texts flagged UNVERIFIED in the spec registers. The spec citations rely on the editions listed in
  each spec's source table.
- Dates outside the bundled ephemeris range (1800–2400 CE). The engine reports `DATE_OUT_OF_RANGE` or
  `DASHA_RANGE_LIMITED` rather than computing.
