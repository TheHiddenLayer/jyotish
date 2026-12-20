# Jyotish: engine and architecture fix plan

Author: engine/architecture lead. Input: about 70 adversarially verified findings. Every `fixCorrection` from the verifiers is applied. Where verifiers disagreed, the decision is recorded in §2.

Scope: correctness, conventions, security, architecture, performance and missing computations. Pure presentation work (new views, layout, catalogs) belongs to the UX plan. §6 lists the data contract this plan hands to UX for each item.

Repo: this repository.

---

## 0. Ground rules for every package

### 0.1 Baseline gate

Each PR must pass, in order:
1. `npm run typecheck && npm run lint && npm test`. The 2392 existing tests stay green, with expected values changed only where the package intentionally changes a rule.
2. `cd oracle && python -m pytest -q`.
3. The cross-check pipeline:

```
python -I oracle/gen_cases.py 500 /tmp/c.json --seed 7
node scripts/dump-ts.mjs /tmp/c.json /tmp/ts.json
python -I oracle/dump.py /tmp/c.json /tmp/py.json
python -I oracle/compare.py /tmp/py.json /tmp/ts.json --stats
```

   It must report 0 mismatches. Every extension the package owns must be non-null on both sides.
4. The package's variant sweep, described in §0.3.

### 0.2 Keeping the N-version check meaningful

TS/Python agreement only proves fidelity to the spec, so every rule change follows these steps:
1. **Spec first.** Write the `docs/spec/*` delta with verse or source citations and new vectors. Merge it in the same PR, but write it before any code.
2. **Independent implementations.** The TS change and the `oracle/py` change are written by different agents. The oracle agent sees only the spec delta, not the TS diff.
3. **At least one external vector per changed rule.** It must not come from either implementation. Examples: `zdump` of a backzone build; Drik Panchang or Rashtriya Panchang times; a JHora/PyJHora value; a worked example from a book (Raman's *Graha and Bhava Balas*, *Three Hundred Important Combinations*, *Muhurtha*; Santhanam's BPHS). Record each one in `docs/VERIFICATION.md` (via E-INT).
4. **Never regenerate vectors from TS alone.** Generate them with the oracle, diff against TS, and hand-check at least one.
5. **Changed defaults.** A default that changes for existing charts gets a line in `docs/RELEASE-NOTES.md` (E-INT) and a one-time in-app notice (UX hand-off).

### 0.3 Variant sweeps

The dump uses default settings. E0 makes the runners honour `dump_settings.calc` (a partial `CalcSettings`) per case, and passes `dump_settings` to every Python section. Each Python section raises on any variant key it does not implement, so unsupported variants fail loudly. Each package adds `oracle/variants/<unit>.json`, a list of settings patches, and must show 0 mismatches over 100 cases × each patch.

### 0.4 File ownership

After E0 merges, a file has exactly one owning package. The ownership matrix is in §4.

- **Markdown specs.** Two large spec files are owned by section: `astro-core.md` and `jaimini-misc.md`. The owning section is named in each package. Git merges disjoint hunks.
- **Append-only logs.** Spec "Review log" tails, `VERIFICATION.md`, `README.md` and the release notes are written only by E-INT, from the "doc delta" section of each PR description.
- **Mid-flight needs.** If a package discovers it needs a change in a file it does not own, it does not edit the file. It files the delta in its PR description, and E-INT, or the owner, applies it.

### 0.5 Measured performance baseline

Measured with a vitest probe on this machine; the probe has been deleted.

| Operation | Cost |
|---|---|
| `computeChart`, default settings | 10.1 ms |
| `computeChart` with `yearLength=trueSolarSidereal` | 22.9 ms |
| `dayPanchanga` | 9.6 ms |
| `lagnaPosition` | 10.7 µs per call |
| `siderealLongitude` | 5.0 µs per call |
| Lagna scan over 12 h at 30 s steps | 14.6 ms |
| `findStations('Sa')` over 80 years | 149 ms |
| `findStations('Ra')`, true node, 80 years, 0.5 d step | 732 ms |

All of this runs synchronously on the Electron main thread today (`src/main/handlers.ts` calls the engine directly). Today's per-request costs are acceptable. The new computations in this plan push single requests into hundreds of ms or seconds: the transit ledger, eclipse lists, lifetime returns, stability windows, unknown-time candidates and library fingerprint re-checks. That justifies E18. See §3.

---

## 1. Phases and order (by value)

```
Phase H (serial, ~0.5 d):  H  hotfix lane
Phase 0 (serial, ~1.5 d):  E0 contracts and hub refactor (behaviour-neutral, byte-identical dump)
Phase 1 (parallel):        E1 VAULT · E16 GEO · E3 INTAKE · E7 GRAHA · E4 TIME · E5 SKY · E6 PANCHANGA(a)
                           E2 SEC · E18 HOST · E17 SAVED · E12 SENS · E15 UNKNOWN · E8 JAIMINI
                           E10 YOGA · E11 MATCH · E13 TRANSITS(a) · E9 POINTS · E14 DASHA
Phase 1b (after deps):     E6(b) needs E5 (moonrise, polar predicate) · E13(b) needs E18 (heavy endpoints)
                           E17 acceptance needs E4 (pinnedResolution) · E3 zone check needs E16 (nearestPlaces)
                           E8 special lagnas need E5 (vedicDayAt)
Phase 2:                   E1(b) envelope key (DEK) + recovery key · E4(b) LAT input · E8(b) graha arudhas
                           E13(c) Varshaphal
Phase F:                   E-INT integration, docs, release notes, dead-code removal
```

| Rank | Package | Why it ranks here |
|---|---|---|
| 1 | H | Data loss on Edit→Clear (critical). Wrong duration on every chart. UL marker on the wrong sign. A locked library looks empty. |
| 2 | E0 | Unblocks all parallel work. |
| 3 | E1 VAULT | Library silently empty or unrecoverable after Keychain denial or key loss. Plaintext fail-open. |
| 4 | E16 GEO | "Calcutta" resolves to South Africa, "Baroda" to the wrong town: wrong charts for ordinary Indian inputs. |
| 5 | E3 INTAKE | Coordinates and zone can disagree silently (up to 168° Lagna error). An edit flips the DST fold choice. |
| 6 | E7 GRAHA | Moon's paksha bala jumps 120 virupas at every syzygy, affecting about 50% of births. No dignity in vargas. Yuddha defined three times. |
| 7 | E4 TIME | Pre-1970 offsets wrong in merged zones. PMT/DMT replaced by birthplace LMT. No pre-1800 charts, Julian calendar or ishtakala input. |
| 8 | E5 SKY | Polar vara and sunrise wrong. USER ayanamsa off by 16.6″. |
| 9 | E6 PANCHANGA | Masa, adhika and samvatsara follow the chart ayanamsa. Topocentric nakshatra contradiction. Missing day muhurtas and solar calendar. |
| 10 | E2 SEC | Fuses at their defaults let any same-user process decrypt the library. DevTools and Reload in production. |
| 11 | E18 HOST | Prerequisite for the heavy endpoints of E12, E13 and E15. |
| 12 | E17 SAVED | Saved charts that fail to re-resolve cannot be opened. tzdata drift. Saved-settings notice shown only on Overview. |
| 13 | E12 SENS | Birth-time sensitivity is measured in arc, not time; the D9 Lagna is unstable in 75% of charts. |
| 14 | E15 UNKNOWN | No unknown-time mode; a noon chart is presented as exact. |
| 15 | E8 JAIMINI | Mandi duplicates Gulika. Karakamsha missing. Varga arudhas missing. |
| 16 | E10 YOGA | Yogas, functional natures and chart-level natural natures missing. |
| 17 | E11 MATCH | Kuja dosha and Ashtakoota missing. |
| 18 | E13 TRANSITS | Ledger, Sade Sati, gochara, kakshya, eclipses and returns missing. |
| 19 | E9 POINTS | Indu Lagna, Bhrigu Bindu, Yogi, 64th navamsa, Pushkara, argala missing. |
| 20 | E14 DASHA | Calendar-year mode and Sūrya Siddhānta year (the duration bug itself is fixed in H). |
| 21 | E-INT | Integration. |

---

## 2. Decision log (findings or verifiers disagreed)

| # | Topic | Decision | Basis |
|---|---|---|---|
| D1 | Moon paksha default | Default `alwaysBenefic`. Keep `byNature` and add `ramanAshtami` as named variants. Ishta/Kashta C(Moon) is fold(Mo−Su)/3 under every `moonMode`. | Two of three verifiers. BPHS 27.18 and 28.3–4 (cheshta kendra = Mo−Su folded). Continuity at both syzygies. Raman, *Graha and Bhava Balas* §137 and Ex. 61–63. **Gate:** record JHora 8.0's Moon paksha bala for one waning-Moon chart in VERIFICATION. If JHora uses byNature, ship anyway, but state the divergence in the help text and release notes. |
| D2 | Mandi default | `gulikaPoint: start` + `mandiPoint: middle`, labelled "JHora convention", not "classical". Presets: `jhora` (default), `pvrBook`, `bphsSynonym` (both start). Add `keralaGhatiTable`. | Removes the duplicate-row defect. Matches North Star CAN-036 and JHora. The verifiers agree it is a policy choice, so it is labelled as one. |
| D3 | Saved-chart open policy | Keep "recompute under current global settings" (display.md Review log 13). Pin the **time resolution** when drift is tzdata-only. Never lock the user out of a chart. Show the saved-settings difference on every tab. | Arch-perf verifiers (2 of 3 refuted "pin settings"). Time-astro verdict on pinning tz drift. |
| D4 | Place alias ranking | Index aliases only for IN, PK, BD, NP, LK, MM and BT, plus a curated alias table. An exact alias match ranks in the primary-exact tier only when the alias holder's population is at least 10× the largest primary-exact holder's; otherwise it ranks just below that tier. Aliases are never fuzzy-matched. The alias is always shown in the result. | Verifier 3. Pure population ranking breaks "Victoria" (Hong Kong alias) and "Salem". |
| D5 | Calendar ayanamsa | `panchanga.calendarAyanamsa`, default `LAHIRI`, with `chart` and any `AyanamsaMode`. The birth nakshatra and pada stay on the chart ayanamsa; birth yoga follows the calendar ayanamsa. | All three verifiers. |
| D6 | Topocentric panchanga | Option (b): keep the panchanga geocentric, label it, compute the dual (topocentric) values and warn when they differ. The dasha paksha follows the same Moon as the dasha seed. | All three verifiers; North Star CAN-058. |
| D7 | Kemadruma / Gajakesari defaults | `kemadruma.bphs-37.11` and `gajakesari.bphs-36.3` are defaults. `kemadruma.bj-13.3` (Brihat Jataka 2/12) and `gajakesari.moon-kendra` are named variants. | The project's BPHS-first canon. North Star §2.22 is corrected (E-INT). |
| D8 | Functional nature | The BPHS ch. 34 per-Lagna table is normative, with graded verdicts. Rules derived from general principles are shown as a trace; conflicts are flagged (e.g. Venus for Taurus Lagna). | canon-gaps verifier. North Star §2.9 corrected for the 8th-lord rule and the neutralisation of malefic kendra lords. |
| D9 | Dasha year length | Keep sidereal 365.256363004 as default. Add a named `suryaSiddhanta` (365.258756) option. Amend North Star R4, §2.17 and CAN-046. | dashas verifier (Phaladeepika XIX.4; PyJHora/JHora). |
| D10 | LMT vs national mean time | Curated, cited allow-list of legal mean-time eras (initially France PMT from 1891-03-16, Ireland DMT from 1880-08-02); every other entry is gated on a source being verified. Other same-offset, non-LMT tzdb lines get an "alternatives" warning. No blanket rule based on abbreviations. | Two of three verifiers (MMT before 1919 was not a national time). |
| D11 | Dasha duration display | An epsilon in `durationYmd` (1e-6 d before the first floor, 1e-9 on the quotients). | Verifier 2's probe: 0 wrong out of 27,000. The year-offset approach still produced about 4,000 wrong. |
| D12 | Kuja house set | Three named presets: `lagneVyaye` {1,4,7,8,12} (default), `dhaneVyaye` {2,4,7,8,12}, `union` {1,2,4,7,8,12}. | Verifier. North Star's "South {1,2,4,7,8,12}" is actually the union. |
| D13 | Mercury natural nature | Keep the `majority` default. Expose the basis. Add an info note when the `nearest` tie-break decides the result. | Verifier: changing the default is a project decision, not a fix. |
| D14 | Unknown-time anchor | `core.time.unknownAnchor`: `localNoon` (default) or `sunrise`, always shown. | Verifier (some practitioners use a sunrise chart). |
| D15 | Edit→Clear | Clear starts a **new** chart (H). Overwrites keep previous versions (E1). If identity fields changed during an edit, ask "Replace / Save as new" (E3). | Combines all three verifier positions. Nothing is ever lost. |
| D16 | Off-main-thread compute | Two Electron `utilityProcess` hosts (interactive and background). **Not** `worker_threads`: Swiss Ephemeris keeps its C globals (`swed`) per process, so two threads in one process would race on `set_sid_mode`/`set_topo`. | §3. |
| D17 | USER ayanamsa | New `userAyanT0Kind: true \| mean`, default `true` (nutation at t0 is subtracted before `set_sid_mode`). The default value is SE LAHIRI's true value at t0. The migration sets `mean` for existing USER settings, so their charts do not move. | Verifier. |
| D18 | Hora bala | Clamp the index to 23 and keep clock-hour horas. The "day-night cycle / 24" variant is not bundled, because it moves every hora boundary. | Verifier. |
| D19 | Sputa drishti | Delete the copy in `dignity.ts`. Use the production `[lo, hi)` intervals everywhere and fix the JU cells of the jaimini-misc §4.2 T-SD table. | Verifier. |
| D20 | Graha yuddha | One group, `core.grahaYuddha` {maxSeparationDeg, victorRule ∈ northernLatitude \| lesserLongitude \| higherLongitude \| brightness, venusAlwaysWins, excludeCombust=false}. `strength.shadbala.yuddha` keeps only `method`. Shadbala consumes `DignityResult.yuddha`. | All verifiers. Both longitude rules stay tagged UNVERIFIED. |

---

## 3. Should engine compute move off the Electron main thread? Yes, in E18

**Evidence.**
- Today `src/main/handlers.ts` runs `computeChart`, `dayPanchanga`, `expandDasha` and `resolveTime` synchronously on the main process, which on macOS also runs the AppKit loop for every window.
- Today's requests cost 10–23 ms (§0.5). That is fine for now. No arch-perf finding reported jank, so this package is not justified by today's code alone.
- It is justified by planned work:
  - E13 ledger over a lifetime: Saturn stations 149 ms; true-node stations 732 ms; plus ingress roots for 9 bodies, eclipses and returns. Measured 1–3 s on the main thread.
  - E12 stability windows: up to about 15 ms of Lagna scanning per chart, plus Moon bracketing.
  - E15 unknown-time candidates: several `computeDashas` runs plus `elementsInWindow`.
  - E17 fingerprint comparison on open.
  - E1 library-wide re-encryption.
  - The Transits scrub, which issues one compute per step.
- Any of these on the main thread freezes window dragging, menus and every other IPC call.
- North Star R16 and B3/B4/B10 put compute in a worker.

**Design (E18).**
- Two `utilityProcess` hosts:
  - Host A, interactive: `computeChart`, `resolveTime`, `dayPanchanga`, `expandDasha`, scrub requests, `computeMatch`.
  - Host B, background: `transitLedger`, `eclipses`, `returns`, `varshaphal`, library fingerprint re-check, re-encryption helpers (crypto only), and the place index if E16's p95 budget is missed.
- Each host loads `sweph` once (a separate process, so separate SE globals) and serialises requests. CAN-015 is satisfied because every engine call already sets the sidereal mode and topocentric position (`applySiderealMode`).
- RPC: `{id, channel, arg, coalesceKey?, priority}`. Requests sharing a `coalesceKey` (the scrub) are latest-wins: queued superseded requests are dropped, and a superseded result is never returned. Main supports cancellation by id; long loops (ledger, windows) check a cancel flag between root brackets. Timeouts are 30 s for B and 5 s for A, with a crash restart and one replay.
- Structured clone only; no shared caches.
- The `utilityProcess` entry runs under the fuse settings E2 adds. Electron documents `utilityProcess` as the replacement for `child_process.fork` when RunAsNode is off; E2's packaged check verifies this.
- **Not doing:** a WASM engine (North Star R16 and §4.2). It is a full rewrite that would reset the N-version baseline, and the native addon in a `utilityProcess` meets the B-targets.

---

## 4. Ownership matrix after E0

`settings/<u>` means `src/shared/settings/<u>.ts` (defaults, schema and upgrades for that unit). `meta/<u>` means `src/renderer/src/model/settingsMeta/<u>.ts`. `types/<u>` means `src/shared/types/<u>.ts`.

| Pkg | Owned code | Owned settings/meta/types | Owned spec | Owned oracle | Owned tests |
|---|---|---|---|---|---|
| E1 | `src/main/storage.ts`, `src/main/vault.ts`, `src/main/handlers/storage.ts`, `src/main/validate/storage.ts`, `src/renderer/src/components/LibraryStatus.tsx` | `types/storage` | ARCHITECTURE §Storage (new) | — | `test/integration/main-storage*.test.ts`, `main-vault.test.ts`, `main-export.test.ts`, `test/e2e/steps/vault.mjs` |
| E2 | `electron-builder.yml`, `electron-builder.e2e.yml`, `build/entitlements.mac.plist`, `scripts/make-dmg.sh`, `scripts/check-packaged.mjs`, `src/main/menu.ts`, `src/main/security.ts`, `src/renderer/index.html` | — | — | — | `test/integration/main-menu.test.ts`, `test/e2e/steps/security.mjs` |
| E3 | `src/renderer/src/views/BirthForm.tsx`, `src/renderer/src/model/birthInput.ts`, `src/renderer/src/components/PlaceSearch.tsx`, `src/renderer/src/model/intakeChecks.ts`, `src/renderer/src/model/calendarAdoption.ts` | — | — | — | `test/ui/birthInput.test.ts`, `test/ui/intakeChecks.test.ts`, `test/e2e/steps/intake.mjs` |
| E4 | `src/engine/time.ts`, `src/engine/timeInput.ts`, `src/shared/tz/**`, `src/shared/constants.ts`, `scripts/build-tz.mjs`, `resources/tz/**`, `resources/ephe/` (new files) | `settings/time`, `meta/time`, `types/time` | astro-core §1.3, §4 | `oracle/py/timeinput.py`, `oracle/gen_cases.py` | `test/core/time.test.ts`, `test/core/tz-pinned.test.ts`, `test/core/julian.test.ts`, `test/core/timeInput.test.ts`, `test/regression/lmt-era-detection.test.ts`, `test/regression/chart-zone-lmt.test.ts`, `test/fixtures/tz-zdump-vectors.json` |
| E5 | `src/engine/ephemeris.ts`, `src/engine/vedicDay.ts` | `settings/sky`, `meta/sky`, `types/positions` | astro-core §2, §5, §6 | `oracle/py/sunwin.py`, `oracle/py/astro.py`, `oracle/tests/test_astro.py` | `test/core/ephemeris.test.ts`, `test/core/ayanamsa.test.ts`, `test/regression/{sunrise-elevation,vara-civil-day,polar-edge}.test.ts` |
| E6 | `src/engine/panchanga.ts`, `src/engine/panchangaPeriods.ts`, `src/engine/solarCalendar.ts`, `src/engine/dumpExt/panchanga2.ts` | `settings/panchanga`, `meta/panchanga`, `types/panchanga` | `panchanga.md` | `oracle/py/panchanga.py`, `panchanga_ext.py`, `solar_calendar.py`, `oracle/tests/test_panchanga*.py` | `test/panchanga/**`, `test/regression/year-info-range-start.test.ts` |
| E7 | `src/engine/dignity.ts`, `shadbala.ts`, `vargas.ts`, `dumpStrengthExt.ts`, `deeptadi.ts`, `src/renderer/src/model/labels.ts` | `settings/{vargas,strength,yuddha,avastha}`, `meta/{vargas,strength,yuddha,avastha}`, `types/{dignity,vargas,strength}` | `strength.md`; `vargas.md` (except §1.3); jaimini-misc §4, §11, §12; astro-core §7; `display.md` §6.1 | `oracle/py/{strength,strength_ext,vargas,dignity}.py` and their tests | `test/{dignity,strength,vargas}/**`, `test/regression/{kendradi-sripati,av-expected-totals}.test.ts`, `test/ui/labels.test.ts` |
| E8 | `src/engine/jaimini.ts` | `settings/jaimini`, `meta/jaimini`, `types/jaimini` | jaimini-misc all sections except §4, §11, §12 | `oracle/py/jaimini.py`, `oracle/tests/test_jaimini.py` | `test/jaimini/**` |
| E9 | `src/engine/specialPoints.ts`, `argala.ts`, `dumpExt/points.ts` | `settings/points`, `meta/points`, `types/points` | `points.md` (new) | `oracle/py/points.py` + test | `test/points/**` |
| E10 | `src/engine/natures.ts`, `functional.ts`, `yogas/**`, `dumpExt/yogas.ts` | `settings/yogas`, `meta/yogas`, `types/yogas` | `yogas.md`, `functional.md` (new) | `oracle/py/{yogas,functional}.py` + tests | `test/yogas/**` |
| E11 | `src/engine/kuja.ts`, `matching.ts`, `dumpExt/matching.ts` | `settings/matching`, `meta/matching`, `types/matching` | `compatibility.md` (new) | `oracle/py/matching.py` + test | `test/matching/**` |
| E12 | `src/engine/sensitivity.ts`, `dumpExt/sensitivity.ts` | `settings/sensitivity`, `meta/sensitivity`, `types/sensitivity` | astro-core §1.4; vargas §1.3 | `oracle/py/sensitivity.py` + test | `test/sensitivity/**` |
| E13 | `src/engine/transits.ts`, `events.ts`, `varshaphal.ts`, `dumpExt/transits.ts` | `settings/transits`, `meta/transits`, `types/transits` | `transits.md`, `varshaphal.md` (new) | `oracle/py/transits.py` + test | `test/transits/**`, `test/fixtures/transit-external.json` |
| E14 | `src/engine/dasha/**`, `src/shared/format.ts` | `settings/dasha`, `meta/dasha`, `types/dashas` | `dashas.md`; `display.md` §9.6 | `oracle/py/{dashas,chara,dashas_ext}.py` + tests | `test/dasha/**`, `test/core/format.test.ts`, `test/regression/{chara-*,true-solar-dasha-range,expand-dasha-topocentric}.test.ts` |
| E15 | `src/engine/chart.ts`, `src/engine/unknownTime.ts` | `types/{chart,unknownTime}` | `unknown-time.md` (new) | `oracle/py/unknown_time.py` + test | `test/integration/chart.test.ts`, `test/unknown-time/**` |
| E16 | `scripts/build-geo.mjs`, `resources/geo/**`, `src/main/places.ts`, `src/main/handlers/places.ts`, `src/main/validate/places.ts` | `types/place` | ARCHITECTURE §Gazetteer (new) | — | `test/integration/main-places.test.ts` |
| E17 | `src/renderer/src/model/saved.ts`, `model/openChart.ts`, `components/SavedChartChip.tsx` | — | — | — | `test/regression/saved-chart-reopen.test.ts`, `test/ui/openChart.test.ts` |
| E18 | `electron.vite.config.ts`, `src/engine-host/**`, `src/main/engineHost.ts`, `src/main/handlers/engine.ts`, `src/main/ipc.ts`, `scripts/bench-host.mjs` | — | ARCHITECTURE §Layers, §Process model | — | `test/integration/engine-host.test.ts`, `test/integration/main-handlers.test.ts` |
| E-INT | `src/engine/index.ts`, `src/main/index.ts`, `src/renderer/src/App.tsx` (seams only), `package.json`, `src/engine/dump.ts`, `test/integration/dump.test.ts`, `oracle/dump.py`, `oracle/compare.py`, `test/e2e/e2e.mjs`, `test/integration/settings-sweep.test.ts` | `src/engine/settings.ts` (composer), `src/shared/types.ts` (barrel), `src/shared/api.ts`, `src/preload/*` | Review-log tails of every spec, `VERIFICATION.md`, `README.md`, `NORTH-STAR.md`, `RELEASE-NOTES.md` | `oracle/variants/` runner | — |

Everything under `src/renderer/src/views/*` and `components/*` that is not listed above belongs to the UX plan.

---

## 5. Work packages

### H. Hotfix lane (serial, before E0; one agent; about 0.5 d)

**Goal.** Ship four cheap fixes for data loss and wrong-on-every-chart bugs before the large refactor.

**Files.** Temporary ownership, released when H merges:
- `src/renderer/src/views/BirthForm.tsx`
- `src/renderer/src/App.tsx`
- `src/shared/format.ts`
- `src/renderer/src/components/Dasha.tsx` (line 469 only)
- `src/renderer/src/model/labels.ts`
- `src/renderer/src/views/Jaimini.tsx` (~line 155 only)
- `src/shared/constants.ts` (`SPECIAL_POINT_LABELS` only)
- `src/main/storage.ts`
- `src/main/index.ts`
- `docs/spec/display.md` (§2.5 line 253, §6.2 overlay list, §9.6)
- `test/core/format.test.ts`
- `test/ui/labels.test.ts` (new)
- `test/integration/main-storage-encryption.test.ts`
- `test/e2e/e2e.mjs`

**Changes.**
1. **H1, Edit→Clear data loss (critical).**
   - Add an `onClear?: () => void` prop to `BirthForm`.
   - In App.tsx: `onClear={form === 'edit' ? () => setForm('new') : undefined}`. The `key={form}` remount gives `initial=null`, `editingId=null`, the "New chart" heading and an empty PlaceSearch.
   - Clear without `onClear` keeps today's local reset.
2. **H2, dasha duration ulp bug.**
   - In `durationYmd` (`format.ts:321-333`): `D = days + 1e-6` once at the top, then `y = floor(D/Y + 1e-9)` and `m = floor(r1/(Y/12) + 1e-9)`.
   - Pass `display.format.numerals` to the timeline-tooltip call at `Dasha.tsx:469`.
   - State the tolerance in display §9.6.
3. **H3, UL marker.**
   - `labels.ts:207`: `pada.house === 1 ? 'AL' : pada.house === chart.arudhas.ulHouse ? 'UL' : \`A${pada.house}\``.
   - `Jaimini.tsx` pada row label: `A${p.house}${p.house === a.ulHouse ? ' (UL)' : ''}`.
   - Add `'A12'` to `SPECIAL_POINT_LABELS`.
   - display.md §2.5 line 253: "UL = Upapada (A12, or A2 per `jaimini.arudha.upapadaHouse`)". §6.2: the overlay draws AL, UL and the remaining padas.
4. **H4, locked library fails closed (stop-gap until E1).**
   - Have `ChartStore.list()` count the files it could not read.
   - In `src/main/index.ts`, if the count is above 0, show `dialog.showMessageBox` once: "N saved charts could not be decrypted (Keychain access denied or key changed). They are untouched on disk. Quit and reopen to retry." The store then refuses `save()` with `IO_ERROR 'library locked'`.
   - If `cipher === undefined` and any envelope file exists, the store is also read-only. No plaintext writes next to encrypted files.

**Tests.**
- **H1:** an e2e step: Edit → Clear → enter a new person → Compute leaves `listCharts().length === 2` and keeps the original name.
- **H2:** for every `yearLength` (sidereal, gregorian, tropical, julian, savana):
  - every Vimśottarī, Yoginī, Aṣṭottarī and Chara MD renders as `${years}y 0m 0d`;
  - Mo/Mo renders as `0y 10m 0d`;
  - Ra/Ve renders as `3y 0m 0d`;
  - Ra/Mo and Mo/Ra render as `1y 6m 0d`;
  - Su/Mo renders as `0y 6m 0d`.
- **H3:** with `byLagnaParity` and an even Lagna (Delhi 2000-01-01 00:30 IST), the 'UL' body's sign equals `chart.arudhas.ul + 1`, and an 'A12' body exists.
- **H4:** a wrong-key fake cipher gives `list()` unreadable count 3 and `save()` rejects. With no cipher and an existing envelope, `save()` rejects. Update the current expectation that `list()` returns `[]`.

**Acceptance.** The baseline gate passes. The oracle is unaffected (all four changes are display or storage).

**Risk.** Low. H4 adds a modal at startup for affected users; this is intended.

---

### E0. Contracts and hub refactor (serial; one agent; about 1.5 d; behaviour-neutral)

**Goal.** Split every hub file so later packages own disjoint files. Pre-declare every new type, setting, warning code, IPC channel and dump extension, backed by stubs.

**Files.** E0 temporarily owns all hubs: `src/shared/types.ts`, `api.ts`, `constants.ts`, `src/engine/settings.ts`, `index.ts`, `chart.ts`, `dump.ts`, `src/main/{index,handlers,validate,ipc}.ts`, `src/preload/*`, `src/renderer/src/model/settingsMeta.ts`, `mock/defaults.ts`, `App.tsx`, `views/Overview.tsx` (ChartHeader seam only), `oracle/dump.py`, `oracle/compare.py`, `oracle/py/dignity_jaimini.py`, `test/integration/dump.test.ts`, `test/e2e/e2e.mjs`, `package.json`, `docs/ARCHITECTURE.md` (ownership table and extension registry).

**Changes.**
1. **Types split.**
   - Move `src/shared/types.ts` into `src/shared/types/{core,place,time,warnings,positions,houses,vargas,dignity,jaimini,dashas,panchanga,strength,chart,storage,ipc}.ts`. `types.ts` becomes a barrel.
   - `WarningCode` becomes a union of per-unit unions, each declared in its unit file.
   - Add the new contract types:
     - `types/{yogas,matching,transits,sensitivity,points,unknownTime}.ts`
     - `ChartInput`:
       - `calendar?: 'gregorian'|'julian'`
       - `timeMode` gains `'ishtakala'|'lat'`
       - `ishtakala?: {vedicDayDate, ghati, vighati}`
       - `timeKnown?: boolean`
       - `timeAccuracyMin?: 0|5|15|30|60`
       - `timeSource?: 'certificate'|'hospital'|'family'|'rectified'|'other'|'unspecified'`
       - `pinnedResolution?: {offsetMinutes, offsetSource, tzdataVersion}`
       - `tags?: string[]`
     - `Place` gains `admin1?`, `countryCode?`, `geonameId?`, `matchedAlias?`.
     - `VargaPosition.dignity: VargaDignity | null`
     - `KarakasResult.karakamsha`
     - `AvasthasResult.deeptadi`
     - `ArudhasResult.byVarga`
     - `UpagrahasResult.gulikaEqualsMandi`
     - Birth and day panchanga extras: `calendarAyanamsa`, `ayanaSystem`, `rituSystem`, `topocentric`, `periods`, `solar`, `moonEvents`.
     - `ChartResult`: `natures`, `functional`, `yogas`, `kuja`, `points`, `argala`, `sensitivity`, `indeterminate`, `unknownTime`.
     - `ListChartsResult = {charts, unreadable, vault}`
     - `SavedChartFile`: `extensions?`, `fingerprint?`, `rawSettings?`
     - `EngineErrorCode`: `VAULT_LOCKED`, `NOT_IMPLEMENTED`.
2. **Settings split.**
   - Create `src/shared/settings/{time,sky,yuddha,sensitivity,vargas,avastha,jaimini,dasha,panchanga,strength,points,yogas,matching,transits,display}.ts`. Each exports `DEFAULTS`, `SCHEMA` and `UPGRADES`.
   - `src/engine/settings.ts` composes them and keeps its exported API: `DEFAULT_CALC_SETTINGS`, `mergeCalcSettings`, `upgradeCalcSettings`, and the rest.
   - `mock/defaults.ts` re-exports the shared defaults (this removes the hand copy). `test/ui/settings.test.ts` equality becomes trivial.
   - The yuddha keys stay where they are today, but their defaults and schema live in `settings/yuddha.ts` (owned by E7) and are spread into `core`, `jaimini` and `strength`.
   - Add every new key, with a default that does not change any current output (the consumers are stubs):
     - `core.time`: `unknownAnchor`, `historicalZoneWarning`, `ishtakalaGhatiUnit`
     - `core.ayanamsa.userAyanT0Kind`
     - `core.birthTimeUncertaintySec` = 300
     - `panchanga`: `calendarAyanamsa`, `solarCalendar`, `samvatsara.south`
     - `dasha.chara.yearLength` = `inherit`
     - `strength.shadbala.paksha.moonMode` adds the `ramanAshtami` member (default unchanged here)
     - `jaimini.upagraha.mandiPoint` adds `keralaGhatiTable` (default unchanged here)
     - `jaimini.avastha.deeptadiScheme`
     - the `points`, `yogas`, `matching` and `transits` groups
   - The new `AyanamsaMode` members `FAGAN_BRADLEY` and `USHA_SHASHI`, with SE ids 0 and 4, are added in `constants.ts`.
3. **settingsMeta split.** Move `settingsMeta.ts` into `settingsMeta/<unit>.ts` plus an index.
4. **IPC.**
   - New channels in `api.ts` and the preload:
     - `nearestPlaces`
     - `vaultStatus`, `vaultAction` (retry, newLibrary)
     - `exportLibrary`, `importLibrary`
     - `computeMatch`
     - `transitLedger`, `eclipses`, `returns`, `varshaphal`
     - `getZoneRules` (reserved)
   - Split handlers into `src/main/handlers/{engine,storage,places,settings}.ts` and validators into `src/main/validate/<unit>.ts`.
   - New channels return `NOT_IMPLEMENTED` until their package lands.
   - The `listCharts` result shape changes to `ListChartsResult`, using today's data and `unreadable: []`. The renderer is updated to read `.charts`.
5. **Engine stubs.** Each new module is created with its final signature and a stub return value (`null`, `[]`, or a delegating value). `chart.ts` calls them:
   - `natures.ts`: **moves** `planetNatures` out of `shadbala.ts`, with no behaviour change. shadbala imports it.
   - `functional.ts`, `yogas/index.ts`, `kuja.ts`, `matching.ts`, `specialPoints.ts`, `argala.ts`
   - `sensitivity.ts`: `sensitivityWarnings()` delegates to today's `boundaryWarnings`.
   - `unknownTime.ts`
   - `timeInput.ts`: `resolveTimeInput` returns the identity.
   - `transits.ts`, `events.ts`, `varshaphal.ts`, `panchangaPeriods.ts`, `solarCalendar.ts`, `deeptadi.ts`
   - `vedicDay.ts`: wraps today's `hinduDayAt` / `sunriseBefore`.
   - `panchanga.ts` gains `pakshaForDashas(p)`, which returns `p.paksha`. `chart.ts` passes it to `computeDashas`.
6. **Pass-through wrappers** added to `ephemeris.ts` so only E5 edits it later:
   - `equationOfTime(jdUt)`
   - `solEclipseWhenGlob`, `solEclipseWhenLoc`, `lunEclipseWhen`, `lunEclipseWhenLoc`
   - Also export `makeTrueSolarInstant` from `dasha/common.ts`.
7. **Timezone seam.**
   - Add `src/shared/tz/index.ts`: `zoneOffsetMinutes(zone, utcMs)`, `zoneAbbreviation(zone, utcMs)` (null today), `tzdbVersion()`, `zoneRulesFor(zone)`. All backed by luxon/Intl for now.
   - `time.ts` (`ianaZone`, `offsetFnOf`, `hasLmtLine`) and `format.ts:284` `jdUtToWallParts` call the seam instead of luxon directly.
8. **Main decomposition.**
   - `src/main/index.ts` becomes wiring only.
   - `vault.ts` holds today's cipher setup.
   - `menu.ts` returns `null`, so the default menu stays for now.
   - `security.ts` is a no-op.
   - `engineHost.ts` exposes an `EngineHost` interface with an in-process implementation.
9. **Renderer seams.**
   - Extract `openSaved` / `open` from `App.tsx` into `model/openChart.ts`.
   - Mount `<LibraryStatus/>` in the sidebar; it renders today's empty-state text.
   - Mount `<SavedChartChip/>` in `ChartHeader`; it renders nothing.
10. **Oracle and dump.**
    - Split `dignity_jaimini.py` into `dignity.py` and `jaimini.py`, keeping `dignity_jaimini.py` as a re-export shim.
    - Register these extension keys in `EXTERNAL`, in `src/engine/dump.ts` and in the key order of `dump.test.ts`: `time-ext`, `sky-ext`, `panchanga2-ext`, `graha-ext`, `jaimini2-ext`, `points-ext`, `yogas-ext`, `matching-ext`, `sensitivity-ext`, `transits-ext`, `unknown-ext`. TS stubs and missing Python modules both produce `null`.
    - `compare.py` gains a per-head `TOLERANCE(path)` hook imported from the owning module.
    - Both runners apply `dump_settings.calc`.
    - Add the `oracle/variants/` runner script.
11. **e2e.** `test/e2e/e2e.mjs` loads `test/e2e/steps/*.mjs` in name order.
12. **package.json scripts:** `tz:build`, `check:packaged`, `oracle:sweep`, `bench:host`.

**Tests and acceptance.**
- Baseline gate green with **no expected-value changes**.
- The 500-case dump is byte-identical to the pre-E0 dump for every pre-existing key.
- Every new extension key is `null` on both sides.
- `npm run e2e` is green.
- ARCHITECTURE has the new ownership table and extension registry.

**Risk.** Medium: a large mechanical diff. Mitigations: byte-identical dump comparison; no logic edits allowed; one reviewer checks "moves only".

---

### E1. VAULT: library lock states, recovery, export (Phase 1a about 2 d; Phase 2 about 2 d)

**Goal.**
- A locked or unreadable library never looks empty.
- Keys are never mixed, and plaintext is never written silently.
- Keys are re-wrapped when Electron asks for it.
- Overwrites are recoverable.
- A portable backup exists.
- Saved-file provenance survives.

**Files.** See the §4 row for E1.

**Changes, Phase 1a.**
1. **Startup.** E-INT reorders `src/main/index.ts` so the window is created first, from E1's PR delta.
   - `vault.openVault()` runs: `isAsyncEncryptionAvailable()`, then a **canary** `encryptStringAsync` / `decryptStringAsync` round trip, then decrypt of `charts/.keycheck.json` (alg, `kid` UUID, ciphertext of a constant).
   - Classify the result:
     - `unlocked`
     - `accessDenied`: the rejection text contains "temporarily unavailable". Pin this with a test against Electron 45.6.1 strings.
     - `keyMismatch`: keycheck exists and decryption fails permanently, or envelopes exist and none decrypt.
     - `unavailable`
   - Electron 45 reports `is_available_ = true` even without a key, so availability alone proves nothing.
2. **`ChartStore`.**
   - `list()` returns `{charts, unreadable: [{id, reason: 'accessDenied'|'keyMismatch'|'invalid'}], vault}`.
   - `save()` throws `VAULT_LOCKED` unless the vault is `unlocked`.
   - Plaintext is allowed only with `allowPlaintext: true` (test-only option).
   - Every envelope written gets `kid`.
   - New envelopes are never written in a folder whose keycheck `kid` differs from the current key.
3. **`vaultAction`.**
   - `retry` runs `app.relaunch()` then `app.exit(0)`. Retrying in-process cannot work because Chromium caches the failed encryptor.
   - `newLibrary` moves old files to `charts/unreadable-<ISO>/`, then writes a new keycheck.
4. **`shouldReEncrypt`.**
   - `ChartCipher.decrypt` returns `{plain, reencrypt}`.
   - `list()` rewrites with the condition `(!encrypted || reencrypt) && cipher`, atomically, keeping timestamps. A rewrite failure is a warning, not fatal.
5. **Versioned overwrite.** `save()` with an existing id first moves the current file to `charts/.versions/<id>/<ISO>.json`, as is, still encrypted, keeping the last 5. A `restoreVersion` action is exposed as a UX hand-off.
6. **Provenance.**
   - `parseSavedChart` keeps unknown keys in `extensions` and the raw settings snapshot in `rawSettings`, and returns the upgrade `issues` to the caller; E17 turns them into a warning.
   - Plaintext migration encrypts the **original JSON text**, not a re-serialisation.
   - `summaryOf` adds `hasNotes`, `notesSnippet` (≤ 80 chars) and `tags`.
7. **Export and import.**
   - `exportLibrary({passphrase?})` uses a main-process save dialog.
     - With a passphrase: `.jyotishbak` = scrypt (N=2^17, r=8, p=1) + AES-256-GCM over a JSON array of decrypted `SavedChartFile`s. Uses `node:crypto` only.
     - Without a passphrase: plaintext JSON with a blocking "unencrypted" confirmation.
   - `importLibrary` resolves duplicate ids by keeping both: it assigns a new id if the content differs.
8. **`LibraryStatus.tsx`** shows:
   - "N saved charts are locked (Keychain access denied)" with Retry and Quit;
   - "Saved charts were encrypted with a key this Mac no longer has" with Import backup and "Start a new library (old files kept)";
   - the plain empty state only when `unreadable.length === 0`.
9. **Keychain service name.** Add a test asserting the packaged `package.json` name is `jyotish` and has no `productName`. This name decides the "jyotish Safe Storage" Keychain item, so it is load-bearing.

**Phase 2: envelope key and recovery key.**
- A random 256-bit DEK encrypts files with AES-256-GCM.
- The DEK is wrapped twice: by safeStorage, and by a recovery key derived with scrypt from a 26-character base32 code shown once.
- Legacy `alg: 'electron-safeStorage'` envelopes are migrated on first unlock.
- `keyMismatch` can then be recovered with the code.

**Tests.**
- Fake ciphers that reject with "temporarily unavailable" versus with a permanent error give `accessDenied` versus `keyMismatch`.
- A new Chromium key (keycheck fails) blocks saves.
- No cipher plus existing envelopes blocks saves.
- `reencrypt` causes a rewrite.
- `.versions` rotation works.
- Export, wipe, then import with a different fake cipher round-trips to an equal library.
- An unknown key survives load and save.
- An e2e step with `--use-mock-keychain`.

**Acceptance.**
- No path shows "No saved charts yet." while files exist.
- No plaintext is written when any envelope exists.
- Every overwrite is recoverable.
- All storage tests pass.

**Risk.** Medium. Electron's error strings are an unstable API; mitigated by pinning them in a test and falling back to `keyMismatch` only after the canary succeeds. Crypto parameters need review.

---

### E2. SEC: fuses, hardened runtime, production menu (about 1 d)

**Goal.** Stop same-user code from running inside the app's code identity, which is the identity the Keychain trusts. Remove DevTools and Reload from production builds.

**Files.** See the §4 row for E2.

**Changes.**
1. **Fuses in `electron-builder.yml`:**
   ```
   electronFuses: {
     runAsNode: false,
     enableNodeOptionsEnvironmentVariable: false,
     enableNodeCliInspectArguments: false,
     onlyLoadAppFromAsar: true,
     enableEmbeddedAsarIntegrityValidation: true,
     enableCookieEncryption: true
   }
   ```
   `electron-builder.e2e.yml` extends the release config with `electronFuses: null`; it exists only for `e2e:packaged`, because Playwright passes `--inspect`.
2. **Hardened runtime.**
   - `hardenedRuntime: true` with `build/entitlements.mac.plist`: `com.apple.security.cs.allow-jit`, plus `com.apple.security.cs.disable-library-validation` while the signature stays ad hoc (`sweph.node` has no Team ID).
   - **Do not** add `allow-dyld-environment-variables`. With this setup, `DYLD_INSERT_LIBRARIES` is blocked even with ad-hoc signing.
3. **Menu.** `menu.ts` builds a template from the `appMenu`, `fileMenu`, `editMenu`, `windowMenu` and help roles, and a View menu with zoom and full-screen only. `reload`, `forceReload` and `toggleDevTools` are added only when `!app.isPackaged`.
4. **`security.ts`.** When `app.isPackaged` and any of `inspect`, `inspect-brk`, `remote-debugging-port` or `remote-debugging-pipe` is present, call `app.exit(1)`. No fuse covers CDP access to the renderer.
5. **CSP.** Add `base-uri 'none'; form-action 'none'; object-src 'none'` and remove `data:` from `font-src`.
6. **`scripts/check-packaged.mjs`.**
   - Reads the release bundle's fuses with `@electron/fuses read` and asserts all six.
   - Asserts that the `utilityProcess` host starts (smoke test with fuses on).
   - With `RELEASE=1`, fails when `codesign -dr -` contains `cdhash`, meaning there is no Developer ID.
7. **Docs (via E-INT).** Release notes and README tell users to choose "Always Allow" after each ad-hoc update until Developer ID signing exists. That signing is an owner action needing a paid Apple account and is out of engineering scope.

**Tests.**
- `main-menu.test.ts`: a pure template builder, packaged and unpackaged.
- `check:packaged` on a `--dir` build.
- `e2e:packaged` against the e2e artifact.

**Acceptance.**
- The fuse read matches.
- `ELECTRON_RUN_AS_NODE=1 Jyotish.app/... -e "..."` does not run JS.
- `--inspect` makes the packaged app exit.
- The packaged app has no DevTools menu item.
- The app still launches and computes, through the E18 host.

**Risk.**
- Library validation versus the ad-hoc `sweph.node`: covered by the entitlement.
- ASAR integrity with `asarUnpack`: electron-builder handles it; verified by `check:packaged`.

---

### E3. INTAKE: birth-form correctness (about 2 d; zone check after E16)

**Goal.**
- Edits never destroy data.
- Coordinates, zone and place cannot silently disagree.
- DST choices persist.
- New input fields exist for unknown and uncertain time, the calendar, and ishtakala.

**Files.** See the §4 row for E3.

**Changes.**
1. **Replace or save as new.** When editing and the name, date/time or place differ from `props.initial`, show a dialog: Replace "<old name>" / Save as new chart (omit the id) / Cancel. This adds to H1.
2. **Coordinate, place and zone guard** in `intakeChecks.ts` (pure functions):
   - Keep the picked `Place`. When the lat/lon move more than 25 km from it, show an inline note: "Coordinates are N km from <picked>; place name and zone came from <picked>". Offer "Use nearest place's zone" and "Keep". Never clear user fields.
   - Zone plausibility through `nearestPlaces(lat, lon, 5)` (E16): warn when none of the nearest places within 150 km uses the entered zone **or** shares its UTC offset at the birth instant.
   - **No `lon×4` test.** It flags 136 correct gazetteer cities, for example Kashgar, A Coruña and San Juan, Argentina.
   - `Etc/GMT±N` note: "Etc/GMT+5 means UTC−05:00 (POSIX sign); use Fixed offset for +05:00."
   - Show the resolved offset and UTC instant (from the `resolveTime` result already fetched) before Compute.
3. **DST fold and gap choice.**
   - Add a hidden `offsetChoice` field to `BirthFields`. `fieldsFromInput` copies it.
   - On submit, call `resolveTime` with `offsetChoice: null`. Reuse the saved choice silently only if all of these hold:
     - it matches a candidate within `OFFSET_MATCH_TOL`;
     - date, time, tz, timeMode, lon and the active `lmtPolicy` are unchanged.
   - Otherwise open `ResolutionDialog`. Autofocus the matching candidate and label it "(saved choice)". When nothing matches, focus the dialog container, overriding `ui.tsx:161-165`'s fallback to `list[1]`.
   - A stale choice is never sent to the engine, where it would throw `TIME_UNRESOLVED` on a mismatch.
   - Freeze the result: after any resolution by candidate pick or by `ambiguityResolution`, write `{offsetMinutes}` into `input.offsetChoice` before saving.
4. **New fields.**
   - Time defaults to **blank**, so `EMPTY_FIELDS.time = ''`. The user must enter a time or tick "Time unknown", which sets `timeKnown=false` and disables the time field.
   - Accuracy select (exact, ±5, ±15, ±30, ±60) and time-source select.
   - Calendar select. The Gregorian/Julian suggestion uses a `calendarAdoption.ts` country table (GB and colonies including IN: 1752-09-14; RU: 1918-02-14; GR: 1923-03-01; plus the Catholic-country 1582-10-15 group). Before 1582-10-15 the choice is required.
   - `timeMode` gains `ishtakala` (vedic day date, ghati, vighati) and later `lat` (E4 Phase 2).
5. **Place metadata.**
   - Carry `admin1`, `countryCode`, `geonameId` and `matchedAlias` through `birthInput.ts:115`.
   - `PlaceSearch` rows show "Kolkata (Calcutta), West Bengal, India", using the full country name from `Intl.DisplayNames(['en'], {type: 'region'})`, which is allowed in the renderer.
   - Enter semantics are unchanged (the APG pattern).

**Tests.**
- `fieldsFromInput` → `buildInput` preserves `offsetChoice` when nothing time-related changed, and drops it when the date changed.
- The distance and zone-plausibility pure functions, including Delhi with lon −74, a New York zone with Indian coordinates, and `Etc/GMT+5` at 83°E.
- Negative cases that must not warn: Kashgar on Asia/Shanghai, A Coruña on Europe/Madrid, Mendoza.
- e2e steps:
  - fold → "later" → rename gives the same `jdUt`;
  - an LMT-era fold with a changed lon re-prompts instead of throwing;
  - Edit → change name and date → "Save as new" makes 2 charts.

**Acceptance.** No probe from the intake gap audit (P1, P2, P3d, P4a, P4b, P8) can produce a silent wrong instant or data loss.

**Risk.** Medium, because this is UI state. The new form fields depend on the E0 contract only; the engine behaviour behind them lands in E4 and E15.

---

### E4. TIME: pinned tzdb with backzone, legal mean times, pre-1800 and Julian, ishtakala (Phase 1 about 4 d; Phase 2 about 1 d)

**Goal.** Civil-to-UT conversion that is historically right, pinned and identical in every runtime, plus the missing input modes.

**Files.** See the §4 row for E4.

**Changes.**

1. **Pinned tzdb with backzone.**
   - `scripts/build-tz.mjs`:
     - Inputs: the pinned `tzdata<ver>.tar.gz` and `tzcode<ver>.tar.gz`, each verified by SHA-256.
     - Builds with `zic` twice: the default build, and with `PACKRATDATA=backzone PACKRATLIST=zone.tab`.
     - Parses the TZif v2+ files (RFC 8536) for every zone in `zone1970.tab`, in backzone, and referenced by `places.json`.
     - Emits the committed `resources/tz/tzdb-<ver>-backzone.json`:
       `{version, build: 'backzone', zones: {id: {t: [utcSec], o: [offsetSec], dst: [], abbr: [], footer: POSIX-TZ}}, links, divergence: {id: [{fromUtc, toUtc}]}}`.
       `divergence` lists the windows where the backzone build differs from the default build.
     - Also emits `test/fixtures/tz-zdump-vectors.json`: `zdump -v` samples from the backzone build, about 5,000 instants across the affected zones, used as the external oracle.
   - `src/shared/tz/`:
     - `tzif.ts`: binary search plus a POSIX footer evaluator (`Mm.w.d`, `Jn`, `n` rules) for instants after the last transition.
     - `offset(zone, utcMs)`, `abbreviation(zone, utcMs)`, `lmtEndUtc(zone)`: the first transition whose abbreviation is not `LMT`.
     - `tzdbVersion() = '<ver>+backzone'`.
     - The table loads lazily in main and host. `ChartResult.time.zoneRules` and `DayPanchanga.zoneRules` carry the compact rules for every zone they reference, so the renderer's `jdUtToWallParts` is synchronous and uses the same data. That covers dasha and panchanga display.
     - The `system` display zone keeps using Intl; this is documented.
   - `time.ts`: `ianaZone`, `offsetFnOf`, `hasLmtLine` and `isLmtEra` all go through the seam. LMT-era detection must use the same table: Stockholm's LMT era ends in 1879, not 1893.
   - `TIME_HISTORICAL_ZONE` (info). For instants inside a `divergence` window: "Offset from tzdb backzone (less reliable before 1970); main tzdb gives X". The main-data offset is added to `historicalAlternatives` as a one-click `fixedOffset`, reusing the India mechanism.
   - `TimeResolution.tzdataVersion` and `ChartMeta.tzdataVersion` become `'<ver>+backzone'`.
2. **Legal mean time** (D10).
   - `LEGAL_MEAN_TIME` table, with citations:
     - Europe/Paris from 1891-03-16 (loi du 14 mars 1891)
     - Europe/Dublin from 1880-08-02 (Statutes (Definition of Time) Act 1880)
     - Gated entries, each needing a cited primary or atlas source before it is enabled: Rome, Helsinki, Amsterdam AMT, Brussels BMT, Athens AMT, Argentina CMT, Santiago SMT.
   - `isLmtEra(z, u)`:
     - true before `lmtEndUtc(z)`;
     - false after a listed legal date;
     - for an unlisted same-offset, non-LMT segment (for example Moscow MMT or Tehran TMT), keep birthplace LMT and add `TIME_ZONE_MEAN_TIME_ALTERNATIVE` (warning) with both candidates as alternatives.
   - The `TIME_LMT_BIRTHPLACE` message says "zone's LMT" only for a true LMT line. Otherwise it names the tzdb abbreviation.
3. **Etc/GMT info.** `TIME_ETC_GMT_SIGN` (info) whenever the zone matches `/^Etc\/GMT[+-]\d+$/`.
4. **`pinnedResolution`.** When it is present, `resolveTime` uses its offset and keeps the zone id and source labels. When the current table gives a different offset, it adds `SAVED_RESOLUTION_DIFFERS`-style data so E17 can preview it.
5. **Pre-1800 charts and the Julian calendar.**
   - Bundle `sepl_12.se1` and `semo_12.se1` (1200–1800); `_06` is optional. Source: Swiss Ephemeris (AGPL), with SHA-256 checksums recorded.
   - Derive `JD_UT_MIN`/`MAX` from the files actually present at init, keep the ≥ 30-day civil margin, and update `CIVIL_DATE_MIN`/`MAX`.
   - Moshier stays forbidden.
   - `ChartInput.calendar === 'julian'`: convert the wall date to the proleptic-Gregorian civil date of the same JD at the input boundary (pure arithmetic). Everything downstream is unchanged.
   - `parseDate`, `daysInMonth` and `validateLocalDateTime` follow the chosen calendar's leap rule, so Julian 1700-02-29 is valid.
   - The original calendar and date are echoed in `TimeResolution`.
6. **Ishtakala** (`timeInput.ts`, called by `chart.ts` before `resolveTime`).
   - `jdUt = sunriseOnCivilDate(vedicDayDate) + (ghati·60 + vighati)·24 s` for the `mean24min` unit. The `dayFraction` unit scales by (next sunrise − sunrise)/60 ghati.
   - Range check against the sunrise-to-next-sunrise length: `TIME_ISHTAKALA_RANGE` error. Polar days give `TIME_ISHTAKALA_POLAR` error.
   - The ghati unit is its own setting (`core.time.ishtakalaGhatiUnit`); it is **not** `jaimini.specialLagna.ghatiUnit`.
   - The ishtakala input is stored as the source of truth, together with the sunrise definition and the resolved `jdUt`. Changing the sunrise setting re-resolves visibly (warning).
7. **Phase 2: LAT input.** LMT = LAT − E(t), with E from `equationOfTime`, iterated twice.

**Spec.** astro-core:
- §4.2: replace "luxon uses the runtime's ICU" with the pinned-tzdb/backzone policy and the reliability caveat.
- §4.4: legal mean time; correct Review log 8.
- §4.6: re-derive the Kolkata vectors and remove the false statement that they are asserted in the Electron main process.
- §1.3: range derived from the files.
- §4.1: calendar, ishtakala and LAT.

**Oracle.**
- No zone lookup in the oracle (the ARCHITECTURE contract is unchanged).
- New `timeinput.py`: ishtakala → `jd_ut` using `sunwin.py`, and Julian → Gregorian.
- New `time-ext` dump: cases carry `{ishtakala | julianDate}`.
- `gen_cases.py` adds pre-1800 cases (1200–1800) as a separate seed set.

**Tests.**
- Every zdump vector: `offset()` equals zdump to the second.
- Named backzone vectors:
  - Amsterdam: 1937-01-15 → +0:19:32; 1938-06-01 06:00 → +1:20.
  - Reykjavik 1960-01-15 → −1:00.
  - Oslo 1965-07-15 → +2:00.
  - Luxembourg 1910 → +1:00.
  - Port of Spain 1943-06-01 → −4:00.
  - Kampala: 1940 → +2:30; 1950 → +2:45.
  - Dar es Salaam: 1940 → +3:00; 1950 → +2:45.
  - Stockholm 1890 → +1:00:14.
  - Stockholm 1945, Copenhagen 1940s, Addis Ababa 1937–42: take the expected value from zdump.
- Legal-time vectors:
  - Brest 1900-03-10 08:00 → +0:09:21 (07:50:39Z).
  - Cork 1900 → −0:25:21.
  - Vologda 1900 → birthplace LMT plus the alternatives warning.
  - Paris zone before 1891-03-16 → birthplace LMT.
  - Kolkata 1850 is still LMT era.
- Julian: 1582-10-04 Julian = JD 2299159.5 (ORC-T1); a 1630 Julian chart; the range edges.
- ORC-T9: a 04:00 IST birth entered as ishtakala on the previous civil date; a range-violation case.
- A test that runs the time vectors under `ELECTRON_RUN_AS_NODE` (CI script) gives identical results.

**Acceptance.**
- No zone offset anywhere depends on the runtime's ICU.
- All vectors pass.
- The 500-case dump is unchanged, because the oracle consumes `jd_ut`.
- The release note lists chart classes that will re-resolve; E17 then pins or prompts them.

**Risk.** High, the biggest package.
- The `zic` build needs the macOS CLT. The generated JSON is committed, so normal builds do not run `zic`.
- POSIX footer bugs: covered by the zdump vectors past 2037.
- Bundle size: about 1–2 MB JSON, lazily loaded.

---

### E5. SKY: polar sunrise predicate, ayanamsas, moonrise (about 2 d)

**Goal.** One definition of the polar case for every sunrise-anchored quantity. Correct USER ayanamsa semantics. Two more ayanamsas. Moonrise and moonset for E6.

**Files.** See the §4 row for E5.

**Changes.**
1. **`sunriseOnCivilDate`** (`ephemeris.ts:675-685`): accept a candidate `r` only when `jd0 ≤ r < jd0 + 1`, where `jd0` already includes the date-line shift. Otherwise return null.
2. **`sunriseBefore`** (`ephemeris.ts:690-697`): drop the w−2 look-back.
   - If window w has a sunrise and it is ≤ t, return it.
   - If window w's sunrise is > t, return window w−1's sunrise.
   - If window w has no sunrise, return w−1's sunrise only when `t − r < 1 d + margin`; otherwise null.
3. **`vedicDay.ts`.** `vedicDayAt(t, geo, s) → {sunrise, sunset, nextSunrise, vara, flags}`:
   - vara and the day-part quantities (kalams, Abhijit, day horas and choghadiya) are defined iff `sunrise` and `sunset` exist and `sunrise < sunset`;
   - ishta kala is defined iff `sunrise` exists and `t < (nextSunrise ?? sunrise + 1)`;
   - night quantities, `dayNight = 'night'` and kshaya/vriddhi need `nextSunrise`.
   
   This becomes the only predicate: E6, E8 and E7 (shadbala) consume it. `SUNRISE_POLAR` carries `data.missing` (which event is missing).
4. **USER ayanamsa** (D17).
   - `applySiderealMode`: when `userAyanT0Kind === 'true'`, subtract SE's nutation in longitude at t0. Get it from `get_ayanamsa_ex` with and without `SEFLG_NONUT`.
   - The default `userAyanT0Deg` is the SE LAHIRI true value at JD 2435553.5 under this build. The engine computes and freezes it in a constant with a test.
   - The settings migration sets `userAyanT0Kind: 'mean'` for stored USER settings that have no kind.
   - Help text: "true (with nutation) or mean (Swiss Ephemeris SE_SIDM_USER convention)".
5. **FAGAN_BRADLEY (SE 0) and USHA_SHASHI (SE 4)** are wired. Fagan-Bradley is labelled "Western sidereal". Spec §2.4 rows and §2.5 true and mean values at the reference epochs, with Spica longitudes.
6. **`nextMoonEvent(jdStart, geo, s, 'rise'|'set')`.** The same definition family as the Sun, with a canonical start for start-independence. Returns null when there is no event.

**Spec.**
- astro-core §6.2: corrected Review log 7 (the events selected differ at the polar edge) and the predicate above.
- astro-core §2: USER semantics and the new modes.

**Oracle.**
- `sunwin.py`: the same bound and look-back.
- `astro.py`: the ayanamsa list and USER kind.
- `sky-ext` dump: `vedicDayAt` for 3 instants per case at high latitude (`gen_cases` adds a |lat| 64–72 set via the variant file).

**Tests.**
- Tromsø (69.6489 N, 18.95508 E):
  - 2026-01-18 and 2025-07-21 day panchanga are polar;
  - 2026-01-19 (sr0 11:35 CET) and 2025-07-22 (sr0 01:12 CEST) keep their sunrises;
  - 2025-05-21 12:00 local: vara Wednesday, no dayNight;
  - 2025-05-22 23:00: vara null;
  - 2025-11-22 day view: vara Saturday with Rahu kalam;
  - 2025-11-23 23:00: vara null.
- −67°/0° 2026-01-01 is polar.
- Property test over |φ| 64–72°, for all three sunrise definitions:
  - a non-null day vara always equals the civil weekday;
  - no two consecutive dates share sr0;
  - ishta < 60 ghati whenever defined.
- The default USER mode equals LAHIRI (true and mean) to within 0.01″ at 1900, 2000 and 2025.
- FAGAN_BRADLEY and USHA_SHASHI match `get_ayanamsa_ex_ut` against the §2.5 values.

**Acceptance.** The 500-case dump has 0 diffs. The high-latitude variant sweep has 0 diffs. INV-055 holds.

**Risk.** Medium. Polar semantics change saved polar charts; this goes in the release notes.

---

### E6. PANCHANGA: calendar ayanamsa, polar consumers, topocentric, muhurta periods, solar calendar (Phase a about 3 d; Phase b about 3 d)

**Goal.** Almanac facts that match almanacs. Explicit labels for frames. The day-panchanga essentials and the solar calendar.

**Files.** See the §4 row for E6.

**Changes, Phase a** (no E5 dependency).
1. **`calendarAyanamsa`** (D5).
   - Build `calSettings` once (geocentric, calendar ayanamsa) and pass it to:
     - `amantaMonth`, including its `sankrantiNearInstant` and `angleCrossingBefore/After` calls
     - `purnimantaMonth`
     - `chaitraStarts`, `yearStart`, `yearInfoAt`
     - `meshaSankranti`, `jovianAtMeshaSankranti`
     - `rituAt` (lunar and `solarSidereal`), `ayanaAt` (sidereal)
     - the day `sunRashi` and `sankrantiToday` lists
     - the day panchanga's nakshatra, yoga and moon-rashi spans
     - birth yoga
   - Birth nakshatra, pada, `sunSign` and `moonSign` stay on the chart ayanamsa.
   - Echo `calendarAyanamsa` in Birth and Day panchanga, plus an info note when it differs from the chart ayanamsa.
   - `SURYASIDDHANTA` is labelled "approximation" as a calendar ayanamsa.
2. **Topocentric** (D6).
   - When `meta.topocentric`, `birthPanchanga.topocentric = {nakshatra, pada, moonSign, tithi, karana, yoga, paksha}` computed with the topocentric Moon.
   - Emit `PANCHANGA_TOPOCENTRIC_DIFFERS` (warning) when any differ.
   - `pakshaForDashas` returns the topocentric paksha when topocentric is on.
   - The same check covers `taras` (the jaimini-misc §10.2 hand-off value).
   - Update the settings help text at settingsMeta:85.
3. **Basis echo.** `ayanaSystem` and `rituSystem` in Day and Birth panchanga.
4. **Solar calendar.**
   - `solarCalendar.ts`: solar month = sidereal Sun rashi under `calSettings`. Day 1 follows the regional rule (Sewell & Dikshit):
     - Tamil: sankranti between sunrise and sunset → that day, else the next day.
     - Kerala: sankranti before 3/5 of daytime → that day, else the next day.
     - Bengal: sankranti between sunrise and midnight → the next day; after midnight → the day after next.
     - Odisha: the civil day containing the sankranti.
   - Kollam year changes at Simha sankranti (Chingam 1); `kanni` is the north-Kerala variant.
   - Bangabda starts at Baishakh 1.
   - `samvatsara.south: 'ugadi' | 'meshaSankranti'`. For `meshaSankranti`, idx = (G_start − 1987) mod 60.
   - The "(south)" label is replaced by naming the basis (UX hand-off).

**Changes, Phase b** (after E5).
5. **Polar.** `birthPanchanga` and `dayPanchanga` use `vedicDayAt`. When `sr0` and `ss0` exist but `sr1` does not, the day view keeps vara, kalams and Abhijit and nulls only the night items. `SUNRISE_POLAR` is pushed whenever anything is nulled.
6. **`panchangaPeriods.ts`:**
   - Durmuhurta: vara → 0–2 muhurta spans, day or night, per Muhurta Chintamani. VERIFY against Drik before default-on.
   - Nishita: the 8th night muhurta.
   - Brahma muhurta: the 14th muhurta of the previous night.
   - Varjyam and Amrita kala: computed for **every** nakshatra overlapping the day, with 0–2 spans; a 4-ghati window at the table offset, scaled by nakshatra duration / 60.
   - Moonrise and moonset from `nextMoonEvent`, with an explicit "no moonrise today".
   - Optional Tara and Chandra bala against an opened natal chart. `dayPanchanga` gains an optional `natal: {moonNakshatra, moonSign}` and reuses `taraOf` from jaimini.ts.
   - The 30 muhurtas are already computed and are exposed unchanged.

**Spec.**
- `panchanga.md`: Conventions line, §12–§14, a new §15 with sources (Muhurta Chintamani; Sewell & Dikshit), §16 day-panchanga fields, §17.8 Drik vectors.
- Lift the §10 "out of scope" note on civil-day assignment.

**Oracle.** `panchanga.py` and `panchanga_ext.py` thread `calendar_ayanamsa`. New `solar_calendar.py`. The `panchanga2-ext` dump covers periods, solar date, Kollam and Bangabda.

**Tests.**
- Under core RAMAN with the default calendar ayanamsa:
  - 2021-03-20 12:00 IST New Delhi → Phalguna, Śaka 1942, Śarvari;
  - 2023-08-01 → Adhika Śrāvaṇa;
  - 2026-06-20 → nija Jyeṣṭha;
  - 2021-04-14 starts Śaka 1943 / Plava under every chart ayanamsa.
- `calendarAyanamsa='chart'` reproduces today's outputs exactly.
- Chennai 1992-02-05 08:56 IST topocentric: warning plus dual values (23/1 vs 22/4).
- Puthandu 2021-04-14; 2023-03-25 is Śubhakṛt under `meshaSankranti`.
- Drik cross-check for 10 dates × 3 cities: kalams, Durmuhurta, Varjyam and moonrise within ±1 min under `upperLimbRefracted`.
- Tamil and Kerala panchangam vectors for solar dates.

**Acceptance.**
- Dump diffs are 0, including `panchanga2-ext`.
- The variant sweep (calendarAyanamsa × 4, solarCalendar × 4) has 0 diffs.
- The external vectors are recorded.

**Risk.** Medium. The default calendar ayanamsa changes masa and year labels for non-Lahiri users; this goes in the release notes and a one-time banner.

---

### E7. GRAHA: varga dignity, single yuddha, Moon paksha, hora, deeptadi (about 4 d)

**Goal.** Dignity read in every varga, one graha-yuddha truth, a continuous and documented Moon strength, and clean strength edge cases.

**Files.** See the §4 row for E7.

**Changes.**
1. **Varga dignity.**
   - Pure `vargaDignity(planet, vargaSign, d1Signs, settings)` returns `{inExaltSign, inDebilSign, inMtSign, inOwnSign, lord, naisargika, tatkalika (from D1), compound, display}`. Display precedence: debilitated, then exalted, then MT, then own. `partition` is null outside D1.
   - Nodes use `nodeDignitySigns(settings.jaimini.dignity.nodeScheme)`.
   - Attached to `VargaPosition.dignity`.
   - `isGoodVargaSign` and the `exaltMtOwnFull` branch of `vishwaFor` reuse it.
   - Spec: vargas §1.4 states that tatkalika comes from D1 (with an optional future `temporalBasis: varga`).
   - `labels.ts` drops the `isRasi` gate for exalt, debil, own and MT. Combust stays D1-only.
2. **Single yuddha** (D20).
   - `settings/yuddha.ts`: merged group plus an upgrade step. Each old key that differs from its default maps onto the new group. Conflicts resolve with precedence core > jaimini > strength and are reported per key.
   - `dignity.ts` `grahaYuddha` adds `excludeCombust`.
   - `shadbala.ts` deletes its detection loop (lines 801-834, including the hard-coded `< 1` and the throws on equal latitude or longitude) and takes pairs, winner and loser from `DignityResult.yuddha`. It keeps only the amount method (`bphs` / `ramanDiameter`).
   - Spec: astro-core §7.4, jaimini-misc §12 and strength §B3.6 all point to the single definition.
3. **Moon paksha** (D1).
   - Add `moonMode: 'ramanAshtami'`: benefic from the start of Śukla Aṣṭamī (elongation 84°) to the start of Kṛṣṇa Aṣṭamī (264°). The spec records the 4-virupa step at each boundary.
   - Default `alwaysBenefic`.
   - Ishta/Kashta `geometric` C(Moon) = fold(Mo−Su)/3 always. Re-check C(Sun) against Raman Ex. 60/62 (fold(sayana Sun + 90)/3) behind a VER gate; if the book confirms, change it too.
   - Echo `strength.context.moonPakshaMode`.
   - Fix the false sentence at spec §B3.2 l.779. Cite Raman, *Graha and Bhava Balas* §53 p.38 and §55(c), and quote Santhanam's note.
4. **Hora bala.** `shadbala.ts:411`: in `equal` mode, `k = Math.min(23, floor((t − sr)·24))`. Spec §B3.4.
5. **Polar.** Shadbala's sunrise context uses `vedicDayAt` (after E5).
6. **Deeptadi** (`deeptadi.ts`).
   - `avastha.deeptadiScheme: 'bphs45' | 'phaladeepika3'`.
   - BPHS 45: Dīpta, Svastha, Pramudita, Śānta, Dīna, Duḥkhita, Khala, Vikala, Kopa. Phaladeepika 3: ten states.
   - Separate rule IDs. Precedence is documented: combust/Kopa overrides; VER-014.
   - Inputs: the dignity label, combustion, yuddha defeat, and conjunction with a natural malefic (from `natures.ts`).
   - Name tables keyed by value, replacing `DEEPTADI_NAMES`.
   - Nodes are UNDEFINED.
7. **Sputa drishti** (D19). Delete `sputaDrishtiVirupas` from `dignity.ts`. Move the T-SD tests to `drishtiValue(…, 'bphsVerse')`. jaimini-misc §4.2 becomes a pointer to strength §B0.4, with JU cells 0 at δ=150 and 15 at δ=270.
8. **Settings help text** (`meta/strength`): Mercury-rule options with sources (majority = PVR via PyJHora; anyMalefic = BJ 2.5 / Santhanam; tie rule `nearest` = V.P. Jain via PyJHora, UNVERIFIED).

**Oracle.**
- `strength.py`: `moon_mode` parameter and default; hora clamp; `yuddha_pairs` replaced by the dignity pairs; Ishta C(Moon).
- `vargas.py`: varga dignity.
- `dignity.py`: yuddha `exclude_combust`; deeptadi.
- `graha-ext` dump: varga dignity for D2–D60, deeptadi and yuddha pairs.
- Regenerate the §B12.2 V1–V5 and B8 tables from the oracle and diff them against TS.

**Tests.**
- Varga dignity:
  - Moon with D9 in Taurus → exalted;
  - Venus with D9 in Virgo → debilitated (Delhi 2000);
  - Mercury at Taurus 27° → D9 Virgo → exalted;
  - Saturn debilitated in D1 with D9 Leo → no debil marker in D9.
- Yuddha: a sweep over every victor rule × orb (0.5, 1, 1.5) × excludeCombust, asserting shadbala wars equal `dignity.yuddha` pairs, winner and loser alike.
  - Delhi 2023-03-02 12:00 IST under `brightness`: Mercury beats Saturn in both.
  - 2020-12-11 12:00 IST at orb 1.5: both report a Jupiter/Saturn war.
- Moon paksha:
  - continuity under `alwaysBenefic`: |Δ(paksha + cheshta)| < 1 virupa across elongation 180° and 0° on random dates;
  - New Delhi 2024-04-23 full Moon ±10 min reproduces the finding's numbers under `byNature`.
  - Update `settings.test.ts:55`.
- Hora: lat 51.5, lon 18, 2024-10-01, 30 s before the next sunrise → index 23, lord Venus; Delhi 2024-10-01 also gives 23.
- Deeptadi: tables per scheme, with one worked example per state.

**Acceptance.**
- Dump diffs 0, including `graha-ext` and `strength-ext`.
- Variant sweeps over `moonMode`, the yuddha rules and `deeptadiScheme` have 0 diffs.
- External: Raman Ex. 61–63 C(Moon) values recorded.
- JHora gate D1 recorded.

**Risk.** Medium-high. The default flip changes the Moon's Shadbala for about 50% of charts; this goes in the release notes.

---

### E8. JAIMINI: Mandi conventions, Karakamsha, polar special lagnas, varga arudhas (Phase 1 about 2 d; Phase 2 about 1 d)

**Files.** See the §4 row for E8.

**Changes.**
1. **Mandi** (D2).
   - Default `mandiPoint: 'middle'`.
   - New `keralaGhatiTable`:
     - Day: sunrise + T_day[w] × (sunset − sunrise)/30, with T_day = 26, 22, 18, 14, 10, 6, 2 for Sun..Sat.
     - Night: sunset + T_night[w] × (nextSunrise − sunset)/30, with T_night = 10, 6, 2, 26, 22, 18, 14.
   - Presets, via `applyUpagrahaPreset` in `settings/jaimini.ts`:
     - `jhora`: gulika start, mandi middle
     - `pvrBook`: gulika middle, mandi start, `afterSaturn`
     - `bphsSynonym`: both start
   - `jaiminiSettingWarnings`: 'middle' gets a named-convention note (info, JHora attribution). UNVERIFIED stays only for 'end'.
   - `upagrahas.gulikaEqualsMandi`, so the UI can render one row.
   - Correct spec §9.3 lines 584, 590 and 1082. The table values lie inside Saturn's portion; neither 'end' nor 'middle' approximates them.
   - Fill the Māndi setting description with sources.
2. **Karakamsha and Swamsha.**
   - `KarakasResult.karakamsha = {candidates: [{planet, d9Sign}], ambiguous}`, using `vargaSign(lon, 'D9', settings)`. That is the same function the vargas module uses, so it is consistent with the D9 method shown.
   - On an AK tie, every tied candidate is listed with the `jaimini.karakaTie` warning. The slot is never null.
   - Rule ID `jaimini.karakamsha.rath-pvr`. New spec §6.2.
3. **Special lagnas (polar).** `specialLagnasFromInputs` nulls HL, BL, GL and Pranapada under the `vedicDayAt` predicate (after E5); today it checks only `sunrise === null`.
4. **Varga arudhas.**
   - `ArudhasResult.byVarga[V]` is computed eagerly for every charted varga with `arudhaPadas(vargaLagnaSign, vargaLons)`, where `vargaLons = vargaSign·30 + inVargaDeg`. It is cheap and pure.
   - Optional future setting: "rasi vs divisional longitudes".
   - The overlay is a UX hand-off; the `labels.ts` gate is changed by E7 on request.
5. **Phase 2: graha arudhas.** For each planet in sign Sp and each own sign O: A = (2·O − Sp) mod 12, with the 1st/7th → 10th exception.
   - The anchor (O or Sp) needs a cited primary source first (VER gate). Until then it ships as UNVERIFIED with both anchors as variants.
   - Labelled per own sign, e.g. "Ma-pada (Ar)".

**Oracle.**
- `jaimini.py` `time_upagrahas`: default `mandi_point='middle'` and the table variant.
- Karakamsha and `byVarga` arudhas in the `jaimini2-ext` dump.
- Re-derive the C-A/C-B/C-C Mandi vectors.

**Tests.**
- Gulika ≠ Mandi under the defaults.
- A Sunday-day table vector with a 12h56m day: Mandi = sunrise + 26/30 · dinamana. One night vector.
- Karakamsha, including a tie case.
- Varga arudhas for D9 and D10 on Delhi 2000.

**Acceptance.** Dump diffs 0. A variant sweep over each `mandiPoint` and preset has 0 diffs.

**Risk.** Low-medium. The default changes Mandi's position for about 35% of charts; this goes in the release notes.

---

### E9. POINTS: special points and argala (about 2 d)

**Files.** See the §4 row for E9.

**Changes.** All pure functions in `specialPoints.ts` and `argala.ts`. Results go to `ChartResult.points` and `ChartResult.argala`.
1. **Indu Lagna.**
   - Kalas: Su 30, Mo 16, Ma 6, Me 8, Ju 10, Ve 12, Sa 1.
   - K = kala(9th lord from Lagna) + kala(9th lord from Moon).
   - IL sign = moonSign + ((K mod 12) || 12) − 1. The spec states this inclusive count explicitly.
   - Optional degree: the Moon's degree in its sign, labelled the JHora convention.
   - Source attribution (Uttara Kalamrita vs Phaladeepika) is UNVERIFIED until the verse is read.
2. **Bhrigu Bindu** = Ra + ((Mo − Ra) mod 360)/2, using the chart's node type.
3. **Yogi and Avayogi.**
   - Yogi = Su + Mo + 93°20′.
   - `points.avayogi: 'plus186d40'` (default, PVR/JHora) or `'sixthNakshatra'`.
   - Yogi planet = the nakshatra lord of Yogi. Duplicate Yogi = the sign lord of Yogi. Avayogi planet = the nakshatra lord of Avayogi.
4. **Beeja and Kshetra sphuta**, lower priority: Beeja = Su + Ve + Ju; Kshetra = Mo + Ma + Ju.
5. **64th navamsa and 22nd drekkana** from both the Lagna and the Moon: the D9 and D3 signs of λ+210° with their lords. **Pinned to the Parashari D3 and D9**, independent of the profile's D3 method, under rule ID `points.khara.parashari`.
6. **Pushkara navamsa.** p = floor(d / (10/3)). Fire {6, 8}; earth {2, 4}; air {5, 7}; water {0, 2}.
7. **Argala** (Jaimini Upadesa Sutras 1.1.5–1.1.10; BPHS 31).
   - Pairs 2/12, 4/10, 11/3 and 5/9 (secondary), plus vipareeta from malefics in the 3rd (natures from `natures.ts`).
   - Each entry: `{giver planets, obstructor planets, counts, rule, outcome}`. Counts decide; a tie is recorded as such. The strength tie-break defaults to 'none' (named).
   - `points.argala.ketuReversal` variant flag.
   - Reference points: Lagna, AL, and houses 1–12.

**Spec, oracle, tests.**
- New `docs/spec/points.md` with citations. `oracle/py/points.py` and a `points-ext` dump.
- Tests:
  - Indu: an Aquarius 9th case (Saturn, 1) and a Scorpio case (Mars, 6);
  - Pushkara boundaries: Ar 20°00′00″ is in, 19°59′59″ is out, Cn 3°20′00″ is out;
  - 64th navamsa sign = (d9Sign(λ) + 3) mod 12 (invariant);
  - argala on a fixture.

**Acceptance.** Dump diffs 0; avayogi variant sweep 0.

**Risk.** Low.

---

### E10. YOGA: natures, functional nature, yoga engine (about 5 d)

**Files.** See the §4 row for E10.

**Changes.**
1. **`natures.ts`** (moved by E0).
   - `chartNatures(lons, settings) → {nature, ruleId, basis: {coTenants, tieBreakUsed}}` is **always** computed, including polar charts. Result in `ChartResult.natures`.
   - `NATURE_TIE_BREAK` (info, UNVERIFIED) when Mercury's `nearest` tie-break decides the result.
   - The default rule is unchanged (D13).
2. **`functional.ts`** (D8).
   - A normative per-Lagna table from BPHS 34.19–46, with verse references and graded verdicts: auspicious, slightly auspicious, neutral, malefic.
   - Flags: yogakaraka (derived: kendra plus trikona lord), rajayogaKaraka (as named in the verse), maraka (as named, plus the 2nd and 7th lords), badhaka (11th, 9th and 7th lord for movable, fixed and dual Lagnas), kendradhipati.
   - A derivation trace from 34.2–7, 14 and the Laghu Parashari association rule for the 2nd, 12th and 8th lords, attached to each verdict as its reason. Table vs derivation conflicts are flagged (e.g. Venus for Taurus Lagna).
   - `functional.basis: 'bphs34-table' | 'derived'`.
   - The planet-table "houses ruled" column is a UX hand-off.
   - **VER-F1:** read every verse in Santhanam's e-text before coding. The verifier corrections apply: Libra rajayoga-karakas are the Moon and Mercury (34.33), Saturn is the derived yogakaraka, and Venus is neutral (34.34).
3. **`yogas/`.**
   - A declarative predicate DSL over chart facts: house-from(ref), lordOf, dignityIn(varga), conjunct, aspects (graha or rashi), exchange, count/atLeast, occupied/empty with exclusions, hemmed, natureSet(profile), not/any/all.
   - Each result: `{id, ruleVariant, present, participants, conditions: [{factKey, value, pass}], cancellations, modifiers}`. No score and no prose.
   - Catalog `core@1`:
     - Pañca Mahāpuruṣa (BPHS 75.1–2)
     - Gajakesari (`bphs-36.3` default: Jupiter in a kendra from Lagna or Moon, plus benefic yuti or drishti; not debilitated, combust or in an enemy sign as three separate conditions; variant `moon-kendra`)
     - Kemadruma (`bphs-37.11` default; `bj-13.3` variant; nodes excluded in both; the Sun counted in the Lagna-kendra clause of the BPHS variant)
     - Sunaphā, Anaphā, Durudharā
     - Veśi, Vāśi, Ubhayacarī
     - Adhi
     - Budhāditya (tagged minor)
     - Chandra-Mangala
     - Parāśarī Rāja (kendra-trikona lord conjunction, mutual full aspect, exchange)
     - Dhana (lords of 2 and 11 with lords of 1, 5, 9)
     - Viparīta
     - Neecha-bhanga (a)–(f), each as a separate condition
     - Parivartana (maha, khala, dainya)
     - Amala
     - Śakaṭa
   - Nabhasa yogas are deferred (§7).

**Spec, oracle, tests.**
- `docs/spec/yogas.md` and `functional.md`, with verse citations. Oracle `yogas.py` and `functional.py` (natures imported from `strength.py`). `yogas-ext` dump.
- Tests:
  - at least one positive and one negative fixture per yoga, built from placed longitudes;
  - ORC-B1 (Mercury with only the Sun flips Adhi);
  - incidence guards from the **shipped** predicates over 300 seeded charts;
  - a functional snapshot for all 12 Lagnas;
  - a polar chart still yields natures.
- External: hand-check 5 charts from Raman's *Three Hundred Important Combinations*.

**Acceptance.** Dump diffs 0. Variant sweep over the Kemadruma/Gajakesari variants and the functional basis has 0 diffs. The external checks are recorded.

**Risk.** Medium-high: rule scope creep. Mitigation: ship `core@1` exactly as listed; additions need a spec PR.

---

### E11. MATCH: Kuja dosha and Ashtakoota (about 3 d)

**Files.** See the §4 row for E11.

**Changes.**
1. **`kuja.ts`.**
   - House set preset (D12) and counting basis (whole-sign default; `chalit` option).
   - Reference points are configurable (default La, Mo, Ve).
   - Per reference point: `{house, inSet}`.
   - `cancellations[]`: each with a rule ID and source, shown as "variant (source: …)" and gated with VERIFY. Examples: own sign or exaltation; Jupiter conjunction or aspect; the manual-specific sign and house exemptions.
   - No single yes/no "Manglik" field.
2. **`matching.ts`.**
   - `ashtakoota(bride, groom, settings)` reads only Moon sign and nakshatra. It reuses `taraOf` and `naturalRelation`.
   - Each koota returns `{max, points, basis, ruleId}`.
   - Tara: counts in both directions; remainder 0 counts as 9; the result is in {0, 1.5, 3}.
   - Graha Maitri: built from the naisargika 7×7 table.
   - Disputed tables are settings: Tara direction, Gana table, Vashya splits for the Sagittarius and Capricorn halves, Bhakoot and Nadi exception lists.
   - Doshas and exceptions are listed separately and never folded into the total. The total is marked `partial` until VER-011 passes.
   - `MATCH_NEAR_BOUNDARY` when either Moon is within a 10′ orb of a nakshatra or sign boundary.
   - The 18/36 threshold is labelled a convention.
3. **IPC `computeMatch`** (host A) takes two `ChartInput`s and the settings. Both charts are recomputed under the current settings, and their `SAVED_SETTINGS_DIFFER` warnings are surfaced. Natal Kuja is reused from each chart.

**Spec.** `compatibility.md`. Sources:
- Ashtakoota: Muhurta Chintamani, Vivaha Prakarana; Raman's *Muhurtha* tables.
- Kuja: the "lagne vyaye…" and "dhane vyaye…" verses. **Not BPHS.**

**Oracle and tests.**
- `matching.py`. `matching-ext` dump for natal Kuja. A pair-case file `oracle/variants/match-pairs.json` with 200 random pairs compared through a `match-ext` runner.
- Tests:
  - INV-040: each score in [0, max]; maxima sum to 36; partner swap leaves scores unchanged except Varna, Vashya and Gana;
  - Su–Mo Maitri = 5;
  - 3 published worked examples with their conventions stated.

**Acceptance.** Pair-case diffs 0; external examples match.

**Risk.** Medium, because the tables are disputed. Mitigation: settings plus the `partial` label.

---

### E12. SENS: birth-time sensitivity in time units (about 2 d)

**Files.** See the §4 row for E12.

**Changes.**
1. **Stability windows.**
   - `sensitivity.ts` computes `stabilityWindows(chart) → [{fact, value, tMinusSec | null, tPlusSec | null}]` for:
     - the D1, D9 and D10 Lagna signs, sharing one Lagna sample series, with a ±6 h horizon;
     - the D60 Lagna, nearest change only (±10 min horizon), otherwise "below resolution";
     - the Moon's nakshatra and pada;
     - vara (from `vedicDayAt`).
   - Method: a coarse scan stepping by (arc to the next part edge)/speed, capped at 120 s. Detection is on `vargaSign(...) ≠ initial` (part edges are not always sign changes, e.g. Parashari D2). Then bisection to 0.5 s.
2. **Uncertainty setting.** `core.birthTimeUncertaintySec` (default 300). When the chart's `timeAccuracyMin` is set, it takes precedence. It is metadata only and does not enter cache keys.
3. **Warnings.**
   - `BOUNDARY_SIGN`, `BOUNDARY_NAKSHATRA` and the new `BOUNDARY_PADA` and `VARGA_LAGNA_UNSTABLE` (severity warning) fire when min(|t±|) < uncertainty. Data: `{fact, marginSec, side}`.
   - `boundaryWarningArcmin` is migrated away; the arc test is dropped.
   - `BOUNDARY_VARGA` (1e-6°) stays as an internal oracle cross-check.
4. **Cost** (§0.5): about 15–25 ms per chart, which is acceptable in host A. Windows beyond D1/D9/D10/D60 are computed lazily (UX request through host B).

**Spec.**
- astro-core §1.4: the threshold is in time.
- vargas §1.3: the practitioner warning is separate from the 1e-6 cross-check.
- Fix the `types.ts:205` comment.

**Oracle and tests.**
- `sensitivity.py` and a `sensitivity-ext` dump, with a 1 s tolerance on window edges.
- Tests:
  - a synthetic chart 30 s before a D1 cusp → tPlus ≈ +30 s ± 1 s;
  - the D9 window ⊆ the D1 window;
  - classify(edge − 1 ms) ≠ classify(edge + 1 ms) (INV-059);
  - Delhi 2000-01-01 17:30 reproduces D60 +50 s and D9 +90 s within 10 s.

**Acceptance.** Dump diffs 0. On 200 random charts with ±5 min, every chart whose D1 Lagna changes gets a warning.

**Risk.** Low-medium (cost). Measured inside the E18 bench.

---

### E13. TRANSITS: ledger, Saturn cycle, gochara, kakshya, eclipses, returns (Phase a about 4 d; Phase b about 2 d; Phase c about 3 d)

**Files.** See the §4 row for E13.

**Changes, Phase a** (pure engine; may run in-process for tests).
1. **`transitLedger(natalInput, t0, t1, settings, opts)`.**
   - Stations via `findStations`, with step ≤ 0.5 d for true nodes.
   - For each monotonic segment, sign and nakshatra crossings by bracketing plus `findRoot`. Retrograde re-entries are separate events.
   - Uses the **same settings snapshot** as the natal chart.
   - Times are UTC JD; display is in a labelled zone (UX).
2. **Saturn cycle.**
   - Sade Sati: sign-based (12th, 1st, 2nd from the natal Moon) by default; degree-window variant.
   - Every raw interval is listed, plus the merged span and its phases.
   - Aṣṭama (8th).
   - Kaṇṭaka (4, 7, 10), with reference `moon` (default) or `lagna`.
   - "Dhaiya" is labelled explicitly (4th/8th small panoti).
3. **Gochara** (Phaladeepika 26) from the Moon: Su 3,6,10,11; Mo 1,3,6,7,10,11; Ma 3,6,11; Sa 3,6,11; Me 2,4,6,8,10,11; Ju 2,5,7,9,11; Ve 1,2,3,4,5,8,9,11,12; nodes as Saturn by default.
   - Vedha pairs exclude nodes by default; nodes-as-Saturn is a variant.
4. **`kakshyaOf(lon)`**: index = floor(mod(lon, 30)/3.75), clamped to 0..7. Lord = `KAKSHYA_ORDER[index]`. Bindu = `natal.ashtakavarga.prastara[p][lord][transitSign]`.
   - Columns: BAV = `natal.bav[p][transitSign]` (raw, never the reduced rows) and SAV = `natal.sav[sign]`. Ra, Ke and La get "—" for BAV.
   - Resolve the display.md §8.4(b) vs strength §A3 conflict: contributor order is the default; kakshya order is a toggle (UX).

**Changes, Phase b** (needs E18: heavy endpoints are served by host B).
5. **`events.ts` eclipses.**
   - Loop `sol_eclipse_when_glob` and `lun_eclipse_when`. Each result: the eclipsed luminary's sidereal longitude, type, greatest-eclipse instant in UT, and `visibleAtPlace` from the `*_loc` functions.
   - `nearNatal`: half-open |Δλ| < `orbDeg` (default 3°) against natal As, Su and Mo, plus same-nakshatra as the natal Moon. Both thresholds are settings.
6. **Returns.**
   - Solar return via `makeTrueSolarInstant`, at the residence place (setting `residence` or `birthplace`).
   - Jupiter and Saturn sign returns derived from the ledger.
7. **IPC.** `transitLedger`, `eclipses` and `returns`, with cancellation.

**Changes, Phase c.**
8. **`varshaphal.ts`, minimal.**
   - Varṣa Praveśa by `findRoot` on the signed difference of the sidereal Sun (not `swe_solcross_ut`, so it follows the engine's ayanamsa path), at a place chosen by setting.
   - Muntha.
   - Tajika aspects (3/11 and 5/9 friendly; 1/7 and 4/10 inimical). The conjunction rule is cited as a convention.
   - Deeptāṃśa orbs (Su 15, Mo 12, Ma 8, Me 7, Ju 9, Ve 7, Sa 9; mean of the pair).
   - Puṇya saham (day/night with the +30° rule).
   - The year lord is **deferred** until `varshaphal.md` specifies the Neelakanthi pancha-vargiya rule.

**Spec, oracle, tests.**
- `transits.md` (Phaladeepika 26, with Sade Sati conventions) and `varshaphal.md`. `transits.py` and a `transits-ext` dump over a 2-year window per case.
- External vectors (`transit-external.json`, ±2 min):
  - Saturn enters Pisces at 2025-03-29T16:15Z (Vedicmarga 21:46 IST).
  - Jupiter enters Gemini at 2025-05-14T17:06Z (published about 22:35 IST).
  - Eclipses: 2024-04-08 total solar (about 18:17 UT greatest); 2025-03-14 total lunar (about 06:59 UT).
- Sade Sati raw intervals for a natal Moon in Pisces: [2022-04-29, 2022-07-12], [2023-01-17, 2029-08-08], [2029-10-05, 2030-04-17], asserted as UTC instants (Saturn enters Aries at 2027-06-02T23:58Z).
- INV-041: solar returns 365.25636 d apart to within 30 min over 100 years. A Feb 29 birth needs no special case.
- INV-042 crossing-count parity.
- Kakshya boundaries at 0°, 3°45′ − ε, 3°45′, 26°15′ and 29°59′59″.

**Acceptance.**
- Dump diffs 0.
- External vectors within tolerance.
- An 80-year ledger for 9 bodies completes in < 3 s in host B, with main-thread max block ≤ 5 ms during it (E18 bench).

**Risk.** Medium: root-finding robustness near stations. Mitigated by bracketing per monotonic segment.

---

### E14. DASHA: year modes (about 1.5 d)

The duration display bug itself is fixed in H.

**Files.** See the §4 row for E14.

**Changes.**
1. **`yearLength: 'calendarYear'`** (North Star §2.17).
   - Whole elapsed years = the same birth wall time in the birth IANA zone on the anniversary. Feb 29 becomes Feb 28 in common years. A DST or offset change keeps the same wall time (documented).
   - Fractional remainders are scaled by the following civil year.
   - Zone offsets come through `src/shared/tz` (E4's data once it lands).
2. **`dasha.chara.yearLength: 'inherit' | DashaYearLength`**, so Chara can use calendar years while Vimśottarī stays sidereal.
3. **Named option `suryaSiddhanta`** (365.258756).
4. **Spec.**
   - §5.8: correct the "±1 day with gregorian" claim; 2-day misses occur, e.g. birth 1980-01-13, N=53.
   - §0.3/§1.2: the new modes.
   - §1.7 and display §9.6: tolerance text, aligned with H2.

**Oracle and tests.**
- `dashas.py` and `chara.py` take the calendar-year mode, given the `tz_offset` history as a case input (no zone lookup in the oracle; `gen_cases` passes the offsets at each anniversary). `dashas-ext` variant.
- Tests:
  - Chara MD starts equal the birth wall time on each anniversary;
  - a Feb 29 birth;
  - a birth near midnight;
  - a birth in a DST zone.

**Acceptance.** Variant sweep 0 diffs.

**Risk.** Low.

---

### E15. UNKNOWN: unknown-time mode, plus `chart.ts` ownership (about 3 d)

**Files.** See the §4 row for E15.

**Changes.**
1. **Working moment.** When `input.timeKnown === false`, `chart.ts` computes at the working moment set by `core.time.unknownAnchor`: local noon (default) or sunrise. It emits `TIME_UNKNOWN` (warning) naming the anchor.
2. **Indeterminate facts.** `ChartResult.indeterminate: string[]` covers:
   - Lagna, houses and bhavas;
   - every varga Lagna;
   - arudhas, special lagnas, upagraha signs;
   - all of Shadbala and Bhava bala;
   - hora lord, Gulika, Mandi and kalavelas;
   - Ashtottari applicability;
   - Chara dasha;
   - the Vimśottarī Lagna seed option;
   - vara if a sunrise falls in the window;
   - tithi, karana and yoga if they change in the window;
   - the Moon's varga placements that change in the window.
3. **Moon alternatives.** `ChartResult.unknownTime`:
   - The window is the civil day [00:00, 24:00) in the birth zone via `resolveTime`, so DST and LMT apply at both ends.
   - Moon sign and nakshatra alternatives via `elementsInWindow`.
   - Dasha candidates per Moon-nakshatra segment: `{seedLord, utWindow, md1EndEarliest, md1EndLatest}` (Vimśottarī and Yoginī 1–3, Aṣṭottarī 1–2).
   - No dasha tree is chosen until the user picks a candidate (UX).
4. **Other `chart.ts` duties.**
   - Deduplicate identical warnings per chart (e.g. two `SUNRISE_POLAR`).
   - Call `resolveTimeInput` (E4) before `resolveTime`.
   - Pass `pakshaForDashas` (E6).

**Spec, oracle, tests.**
- New `docs/spec/unknown-time.md`. `unknown_time.py` and an `unknown-ext` dump for cases with `timeKnown=false`.
- Tests:
  - ORC-DS8: Moon in the last ~1° of a nakshatra at near-maximum speed gives 3 contiguous Vimśottarī candidates covering the civil day;
  - INV-057 candidate count;
  - indeterminate flags present;
  - `timeKnown=true` charts are byte-identical to before.

**Acceptance.** Dump diffs 0. Existing chart tests unchanged.

**Risk.** Medium, because the UI must grey out Lagna-dependent panels (UX hand-off). Until UX ships, the engine warning is the visible signal.

---

### E16. GEO: aliases, small towns, nearest places (about 2 d)

**Files.** See the §4 row for E16.

**Changes.**
1. **Aliases in `build-geo.mjs`.**
   - Read column 4 (alternatenames). Keep Latin-script names of at least 4 characters. Drop all-caps 3-letter IATA codes, transliteration noise, and names longer than 3 words.
   - Only for IN, PK, BD, NP, LK, MM and BT, merged with a **curated alias table** (`scripts/geo-aliases.json`) that guarantees coverage of:
     - Bombay, Madras, Calcutta, Poona, Bangalore, Mysore, Trivandrum, Benares/Banaras, Cawnpore, Gauhati, Baroda, Calicut, Cochin, Pondicherry, Simla, Tanjore, Trichy, Trichur, Quilon, Palghat, Bezwada, Jubbulpore, Ootacamund, Belgaum, Gurgaon, Hubli, Allahabad, Dacca.
   - Store `al: string[]` per row.
2. **Ranking in `places.ts`** (D4).
   - Alias keys take part in tiers 0–3 only; never fuzzy.
   - An exact alias match joins the primary-exact tier only when the alias holder's population is at least 10× the largest primary-exact holder's; otherwise it goes immediately after that tier.
   - The result carries `matchedAlias`.
3. **Small towns.** Add GeoNames `cities1000`, feature class P, for IN, PK, BD, NP and LK, pinned by SHA-256. Budget: ≤ 40 MB on disk and search p95 ≤ 20 ms for 3-character queries. If the budget is missed, the index moves to host B (E18).
4. **`nearestPlaces(lat, lon, k)`** IPC: a simple grid index; returns `{place, distanceKm, tz}`.
5. **Search results** carry `admin1`, `countryCode` and `geonameId`.

**Tests** (`main-places.test.ts`).
- First result for each historical name: Bombay → Mumbai (1275339), Calcutta → Kolkata (1275004), Madras → Chennai (1264527), Bangalore → Bengaluru (1277333), Poona → Pune (1259229), Allahabad → Prayagraj (1278994), Baroda → Vadodara (1253573), Benares → Varanasi (1253405), Calicut → Kozhikode.
- "Calcutta, IN" → Kolkata.
- Unchanged results: Salem → Salem, Tamil Nadu; Victoria → Victoria, Canada (not Hong Kong); Delhi → Delhi; Paris → Paris, France.
- Hubli does not return Dublin first.
- `nearestPlaces` on a fixture.

**Acceptance.** All fixtures pass. Size and latency budgets are met.

**Risk.** Low-medium (data size). Saved charts are unaffected because they store resolved coordinates.

---

### E17. SAVED: opening saved charts safely (about 1.5 d; acceptance after E4)

**Files.** See the §4 row for E17.

**Changes.**
1. **No lockout.**
   - `openChart.ts` catches `TIME_UNRESOLVED`. If `file.resolved.offsetMinutes` matches a candidate, it reopens with that `offsetChoice` and a `SAVED_RESOLUTION_DIFFERS` warning. Otherwise it opens BirthForm in edit mode with the resolution prompt pre-filled.
   - At boot, failures notify the user and never silently fall back to the sample chart.
2. **tzdata-only drift.** When the saved and current resolutions differ and `lmtPolicy` and `jdConversion` are unchanged (the `tzdataVersion` differs), open with `pinnedResolution` from `file.resolved` (D3). The chip offers "Re-resolve with current tzdata", which previews the old and new offset, Lagna degree and current dasha, and writes the new `file.resolved` only on accept.
3. **Setting-driven drift** (a deliberate change to `lmtPolicy` or `jdConversion`): apply the current settings and offer "Use saved instant".
4. **Settings.** Keep the global-settings model. The chip offers "Apply this chart's saved settings" (patches the global settings) when `SAVED_SETTINGS_DIFFER` is present.
5. **Chip.** `SavedChartChip` in ChartHeader shows on every tab: "Saved with other settings (n)" / "Time zone data changed". Offsets render as ±HH:MM:SS.
6. **Fingerprint and provenance.**
   - At save time, compute and store `fingerprint = {lagnaSign, d9LagnaSign, moonNak, moonPada, vimMd/AdAtBirth, first 3 MD boundaries rounded to the day, appVersion, sweVersion, tzdbVersion}`. On open, diff it and show "results changed since this chart was saved (vA → vB)" (info).
   - `SAVED_SETTINGS_UNREADABLE` from E1's issues.
   - A warning when `file.app.version` is newer than the running app.
7. **Edits.** Keep `file.resolved` when date, time, place and time mode are unchanged (e.g. a rename).

**Tests** (`saved-chart-reopen.test.ts`).
- Amsterdam 1930 with saved offset 79.533 reopens with `jdUt === file.resolved.jdUt` unless re-resolution is accepted.
- Mumbai 1854-06-27 23:30 saved under `zoneLmt` opens under the defaults, through the fallback or the prompt, not a toast.
- Chennai 1985 saved under the KP preset shows the chip outside Overview.
- A rename keeps `resolved`.

**Acceptance.** No saved chart is unopenable. Pinned charts are bit-identical on reopen.

**Risk.** Low.

---

### E18. HOST: engine off the Electron main thread (about 3 d)

**Goal.** Keep the main process and UI responsive as compute grows (§3).

**Files.** See the §4 row for E18.

**Changes.**
1. **`electron.vite.config.ts`.** Add an `engineHost` build entry, `src/engine-host/index.ts`, output to `out/engine-host/index.js`, with the `@engine` and `@shared` aliases.
2. **`src/engine-host/server.ts`.** A transport-agnostic `EngineHostServer` (pure; unit-testable with an in-memory channel). It holds:
   - the channel → engine function map;
   - a serial queue;
   - `coalesceKey` latest-wins;
   - cancellation flags (`AbortSignal`-like objects passed into E12 and E13 loops);
   - timing metrics.
   
   `index.ts` binds it to `process.parentPort`.
3. **`src/main/engineHost.ts`.**
   - Spawns host A and host B with `utilityProcess.fork` (`serviceName`, `stdio: 'pipe'`) and initialises each with the ephemeris path.
   - Request ids, timeouts (A 5 s, B 30 s), crash restart with one replay, and a ready handshake that reports `sweVersion` and `tzdbVersion` (for AppInfo).
   - In SMOKE mode and in vitest, the in-process implementation from E0 is used.
4. **`handlers/engine.ts`** routes channels:
   - host A: `computeChart`, `resolveTime`, `dayPanchanga`, `expandDasha`, `computeMatch`
   - host B: `transitLedger`, `eclipses`, `returns`, `varshaphal`, lazy sensitivity, fingerprint batch
   
   Main keeps storage, settings and places (unless E16 misses its budget).
5. **`scripts/bench-host.mjs`** measures, under `npm run e2e`'s Electron:
   - p50 and p95 per channel;
   - main-thread max blocking (`monitorEventLoopDelay`) during an 80-year ledger;
   - scrub at 60 Hz for 5 s (coalescing working).

**Tests.**
- `engine-host.test.ts` (in-memory transport):
  - a computeChart result through the host is deep-equal to the in-process one;
  - coalescing drops superseded requests;
  - cancel stops a ledger;
  - after a crash, a replay succeeds once and then errors.
- Dump through the host is byte-identical to in-process (500 cases, via an `--via-host` runner flag in the smoke harness).
- `main-handlers.test.ts` is updated.

**Acceptance.**
- Main-thread max blocking ≤ 5 ms during any engine request.
- Host A p95 for computeChart ≤ 30 ms.
- Packaged app with E2 fuses on works.
- Determinism: byte-identical dumps.

**Risk.** Medium:
- packaging of the `utilityProcess` entry inside asar with the unpacked `sweph` (covered by E2 `check:packaged`);
- memory, about 2 × 40 MB.

---

### E-INT. Integration (Phase F, about 2 d)

**Files.** See the §4 row for E-INT.

**Changes.**
1. Apply every PR's "doc delta":
   - spec Review-log entries;
   - `VERIFICATION.md`: the external evidence table, the JHora gate (D1) and the VER items;
   - README features and limitations: gazetteer, tzdb, pre-1800, yogas, matching, transits;
   - `RELEASE-NOTES.md` listing chart classes whose values change:
     - Moon Shadbala (D1)
     - Mandi (D2)
     - non-Lahiri masa and year (D5)
     - LMT/PMT/DMT births
     - backzone pre-1970 births
     - polar charts
     - USER ayanamsa (migrated to 'mean', so no change)
2. NORTH-STAR amendments where it was wrong:
   - R4, §2.17, line 1101 and CAN-046: sidereal year;
   - §2.9: functional table and 8th-lord rule;
   - §2.22: Kemadruma and Gajakesari variants;
   - §2.25a: Kuja presets;
   - CAN-036: "JHora convention".
3. Reorder `src/main/index.ts`: window first, then vault, then hosts. Wire `menu.ts` and `security.ts`.
4. Delete dead code:
   - `boundaryWarnings` if E12 no longer uses it;
   - the `dignity_jaimini.py` shim;
   - the old yuddha keys once E7's migration is merged.
5. Final gate: full baseline; every variant sweep; `npm run e2e`; `e2e:packaged`; `check:packaged`; `bench:host`.

---

## 6. UX hand-offs

This plan produces the data. The UX plan renders it. None of these renderer files is owned here.

| Item | Engine output that is ready | UX surface |
|---|---|---|
| Varga dignity column and inspector | `VargaPosition.dignity` | Chart data table, enlarged varga, Vimshopaka relation label |
| Yuddha chip | `DignityResult.yuddha` (winner, loser, rule) | PlanetTable flags, inspector; Strength "Yuddha" row names the opponent |
| Moon paksha mode, DISPUTED badge, natures | `strength.context.moonPakshaMode`, `ChartResult.natures` | Strength tab "Kāla context" |
| Bhāva table and Chalit chart; KP sub-lord option hidden; KP preset relabelled "Krishnamurti ayanāṃśa + Placidus cusps (no sub-lords)" | `houses.bhava`, `houses.chalit` (already computed) | New panel; `meta/sky` text changed by E5 |
| Chandra and Karakamsha reference Lagna | `pointSign(Mo)`, `karakamsha` | ChartView `anchor` prop |
| D60 names, natures and deities | `vargas.shashtiamsa`, `positions[*].deity` | PlanetTable column, enlarged varga |
| Label catalogs (tara, ritu, choghadiya, varga method) | IDs only | `names.ts` |
| Dasha-at-date ("As of") | `runningPath`, `expandDasha` | Dashas view; input interpreted in `dashaZone(chart)`, with time of day |
| Year and zone subtitle on the running-dasha panel | `dashaYearDays`, `dashaZone` | Overview panel, status bar |
| Panchanga periods, solar date, basis labels, calendar ayanamsa note, topocentric dual values | E6 fields | Panchanga view, PanchangaBlock |
| Sensitivity strip and greying | `ChartResult.sensitivity` | Overview strip, varga tile badges |
| Unknown-time greying and candidates | `indeterminate`, `unknownTime` | All views; Dashas candidate chooser |
| Yogas, functional nature, Kuja, argala, special points | E9, E10, E11 results | Yogas view, Overview flags line, Jaimini screen |
| Compatibility | `computeMatch` | Compare view, with explicit bride and groom roles |
| Transit ledger, Sade Sati, gochara, BAV/SAV, kakshya, eclipses, returns | E13 IPC | Transits view (shared cursor, ledger table) |
| Library search, sort, notes, tags; notes disclosure in header | `ChartSummary.hasNotes`, `notesSnippet`, `tags` | Sidebar, ChartHeader |
| Print / PDF report, SVG/PNG copy, CSV | — (new main `export.ts` owned by UX) | Report route, `printToPDF` |
| Restore previous version | E1 `.versions` plus action | Library context menu |
| Unsaved-work guard (Cmd+R, Cmd+Q) | — | Dirty flag plus `beforeunload` |

---

## 7. Not doing, and why

1. **WASM engine, monorepo packages and the North Star L0–L4 cache architecture** (R16, §4.2, INV-043 in its WASM form). This is a rewrite that would reset the N-version baseline and fixes no defect. The native addon in a `utilityProcess` meets the B-targets (§3).
2. **`worker_threads` for compute.** Swiss Ephemeris C globals are process-wide, so threads would race (D16).
3. **Opening saved charts with their own pinned settings by default.** Two arch-perf verifiers refuted it, and display.md Review log 13 documents the global-settings model. Only the time resolution is pinned, and the saved settings are one click away (E17).
4. **KP sub-lords and significators.** North Star R33 defers the whole KP block. The option is hidden and the preset relabelled instead.
5. **Moshier fallback outside the files.** It contradicts the astro-core §1.3 invariant. `_12` (and `_06`) files are bundled instead.
6. **Exact timezone-boundary polygons** (timezone-boundary-builder, tens of MB). The nearest-gazetteer zone plausibility check (E3/E16) catches every reproduced case without the lon×4 false positives.
7. **Blanket "end LMT at the first abbreviation change".** Refuted: MMT before 1919 was not a national time (D10).
8. **Flipping Mercury's natural-nature default to `anyMalefic`.** A project decision, not a defect; exposed and annotated instead (D13).
9. **Ahoratra/24 hora variant.** It moves every hora boundary; only the clamp is a fix (D18).
10. **Nabhasa yogas.** All 32 are needed together (INV-039) and the source tables are long. Deferred to a `core@2` catalog.
11. **Pushkara bhaga, Mrityu bhaga and Varshaphal year lord.** Sources conflict, or no spec exists yet. Deferred until a cited table or spec PR lands (VER).
12. **Graha arudhas in Phase 1.** The exception anchor (O vs Sp) needs a primary source; scheduled for E8 Phase 2 behind UNVERIFIED.
13. **Chara AD by civil months.** No consumer request; the AIFAS 360-day arithmetic is ambiguous.
14. **Topocentric panchanga option (a)** (moving janma nakshatra timings to topocentric). It contradicts panchanga §2.3 place-independence; option (b) is used (D6).
15. **Removing CSP `style-src 'unsafe-inline'`, and an `openExternal` allow-list.** There is no untrusted content and the links are hard-coded, so this is not material (verifier).
16. **Developer ID signing and notarization.** These need a paid Apple account, an owner action. The plan adds the release gate and the user guidance (E2) and a recovery path that does not depend on the signing identity (E1 Phase 2).
17. **Electron `shouldReEncrypt` as the main key-rotation mechanism.** It is always false on Electron 45/macOS. It is wired (E1) but not relied on; the DEK design handles rotation.
18. **Pinning the Keychain service name by adding `productName`.** It would move `userData` and orphan the library. A test pins the current name instead (E1).
19. **Hindu-calendar-date input, compare-tab concurrency and a third worker.** North Star R33 defers them.
20. **UI-only workflows** (§6) belong to the UX plan.

---

## 8. Cross-package dependency summary

| Package | Depends on |
|---|---|
| E0 | H |
| All Phase 1 packages | E0 |
| E6(b) | E5: `vedicDayAt`, `nextMoonEvent` |
| E8 special lagnas | E5: `vedicDayAt` |
| E7 shadbala polar context | E5: `vedicDayAt` |
| E3 zone check | E16: `nearestPlaces` |
| E3 ishtakala, calendar and unknown-time fields | E0 contract only; behaviour from E4 and E15 |
| E17 acceptance | E4: `pinnedResolution`; E1: issues and fingerprint storage |
| E13(b) endpoints shipped to UI | E18 |
| E12 lazy windows | E18 (host B) |
| E14 calendar-year exact zones | E4 (works on the E0 luxon seam before that) |
| E10 deeptadi malefic-conjunction input for E7 | E0's moved `natures.ts` |
| E9 argala | E0's moved `natures.ts` |
| E-INT | Everything else |
