# Jyotish: final merged plan (engine fixes + renderer redesign)

Inputs: `plan-fixes.md` (H, E0–E18, E-INT) and `plan-redesign.md` (U1–U9). This document supersedes both where they disagree.
Repo: this repository.

Structure: §1 lists the review findings that changed the plans, with evidence. §2 gives the global rules. §3 records new and amended decisions. §4–§7 give the waves. §8 is the ownership matrix. §9 is the gating table. §10 is the Later list.

---

## 1. Review findings against the two input plans

All probes ran under `test/_probe/planrev/` and have been deleted. "PF" = plan-fixes, "PR" = plan-redesign.

| ID | Sev | Finding | Evidence | Resolution here |
|---|---|---|---|---|
| R1 | critical (process) | **Changing a default never reaches existing users.** `SettingsStore.saveNow` writes the **whole** `{calc, display}` object to `settings.json` on any save, theme changes included. The PF default flips (D1 Moon paksha, D2 Mandi) and the "values change for ~50% / ~35% of charts" release notes would therefore apply only to fresh installs, so two users of the same build would get different Shadbala and Mandi without being told. | `src/main/storage.ts:343-363`. Probe: after `save({display:{theme}})` the file holds `calc.jaimini.upagraha.mandiPoint = "start"` and `calc.strength.shadbala.paksha.moonMode = "byNature"`. | New D21: a settings defaults-epoch registry plus a one-time Adopt/Keep notice. New keys get the behaviour-preserving value for existing settings. Built in C1 (Wave 0). |
| R2 | major | **Removing or moving a key flags every saved chart.** `upgradeCalcSettings` reports `"<path>: unknown key (dropped)"` for each removed key. PF-E1 returns these issues and PF-E17 turns them into `SAVED_SETTINGS_UNREADABLE`. E12 (removing `boundaryWarningArcmin`) and E7/E-INT (moving the yuddha keys) would therefore warn on every pre-upgrade chart and back up `settings.json` on every load. | Probe: `upgradeCalcSettings({...defaults, core:{legacyRemovedKey}})` → `issues: ["core.legacyRemovedKey: unknown key (dropped)"]`. `storage.ts:106, 188, 321-328`. | New D37: removals and moves declared in each unit's `UPGRADES` are silent. Only invalid values produce issues. |
| R3 | major | **E1 export would throw.** Node's `scrypt` defaults to `maxmem` 32 MiB. N=2^17, r=8 needs 128 MiB. | Probe: `scryptSync(...,{N:2**17,r:8,p:1})` → "memory limit exceeded". With `maxmem: 256 MiB` it succeeds in 218 ms. | E1 sets `maxmem: 256*1024*1024` and uses the async `crypto.scrypt`. Tested. |
| R4 | major | **e2e:packaged can never pass with PF-E2's `security.ts`.** `security.ts` exits a packaged app when it sees `--inspect` or `--remote-debugging-port`, and Playwright's `electron.launch` always passes `--inspect=0 --remote-debugging-port=0`. PR-U1 acceptance #6 (⌘R in a packaged build) would fail for the same reason. | `node_modules/playwright-core/lib/coreBundle.js`: `"--inspect=0", "--remote-debugging-port=0", ...options.args`. | New D30: the e2e artifact is built to `dist-e2e/` with `extraMetadata.jyotishE2E=true`. ASAR integrity protects that flag in release builds. `security.ts` honours it. `e2e:packaged` points at `dist-e2e`. |
| R5 | major | **Files collide between the two plans** (each plan was internally disjoint, but not with the other). `types.ts` (E0 split vs U1/U7 edits); `constants.ts` (H, E0, E4 own vs U1 freeze); `engine/settings.ts` (E0 vs U1); `settingsMeta.ts` (E0 per-unit split owned by E* vs U8 monolith); `App.tsx` (H, E0 seams, E-INT vs U1); `main/index.ts` (E0/E2/E-INT menu vs U1 menu, i.e. the menu built twice); `e2e.mjs` (E0 step loader vs U1 driver split, i.e. split twice); `labels.ts` (H, E7 vs U2); BirthForm/PlaceSearch/birthInput (H1, E3 vs U7); `saved.ts` (E17 vs U7); `storage.ts`/`handlers.ts`/`validate.ts` (E0, E1, E16, E18 vs U7); `api.ts`/preload (E-INT vs U7); unreadable-library UI three times (H4 modal, E1 `LibraryStatus`, U7 notice); `ui.tsx` (E3 overriding the focus fallback vs U1 freeze); `display.md`; `package.json`; `Jaimini.tsx` and `Dasha.tsx` (H vs U6/U4). | Matrices: PF §4 and PR §7.1. | One ownership matrix (§8). The duplicated features are merged into single packages. |
| R6 | major | **Wave 0 cannot be done by one agent per package.** E0 ("1.5 d, one agent") covers every hub, about 20 stubs, the oracle split, the e2e loader and renderer seams. U1 covers the design system, the whole shell and the e2e refactor. Both are serial and touch the same hubs. | PF §5 E0; PR §7 U1. | Split into C1 → {C2 ∥ U1a} → U1b (§4). |
| R7 | major | **New engine outputs would ship with no UI.** PR §8 puts Yogas, Kuja, Aṣṭakūṭa, special points, ishtakāla, Julian input and unknown time in "Later", while PF builds them as "UX hand-offs". PF-E15 relies on warnings as the visible signal, but PR-U1 collapses warnings into a "⚠ n" popover. | PF §6; PR §8 item 3; PR §2.1 chart header. | Wave 2A surface packages (S1–S8). New D22 tiers the warnings. |
| R8 | major | **Chart markers break the redesign's own minimum font size.** Markers at 0.68 em of the abbreviation size come to 6.8, 7.5, 8.2, 8.8 and 9.5 px at XS, S, M, L and XL. Secondary points at 0.85× are 8.5 px at XS. U2's e2e check "every chart text ≥ 9 CSS px" therefore fails by construction. The same flaw is in North Star §6.8.1. | Arithmetic from PR §4 and NS lines 2520-2531. | New D26: marker size = max(9 px, 0.68 em). Below M, markers sit on the baseline rather than as superscripts. |
| R9 | major | **Dignity marks disappear from varga thumbnails on wide windows.** ↑/↓ show only at M and above. Varga tiles fall to class S (s≈300) once four columns fit (about 1,500 px of canvas, e.g. 1920 wide with the inspector open), so varga dignity, E7's main deliverable, vanishes from the tiles. The marks are SVG symbols, not text, so the font minimum does not apply to them. | PR §3.2 grid `minmax(296px,1fr)`; size table §4. | D26: ↑/↓ shown at S and above. |
| R10 | major | **Dark-theme Aṣṭakavarga cells fail contrast.** Text-primary on ramp step 4 is 4.36:1 and on step 5 is 3.07:1 (computed), below the plan's own 4.5:1 rule. The highest bindus, the cells that matter most, are the least legible. | Computed from PR §1.2 composites. | New D27: a per-step `--ink-on-N` text token, checked in the token tests. |
| R11 | minor | **The hollow ring means two things on the Transits chart.** It marks the Chandra reference and also prefixes every transit token. | PR §4; NS line 2549/2553. | D26: transit tokens drop the ring and keep their dashed-separated band. The ring means only Chandra. |
| R12 | major | **The renderer would duplicate, and get wrong, engine astrology.** (a) U4's seed sensitivity divides by a fixed 13°20′. Aṣṭottarī balances over a 3- or 4-nakshatra group (40° or 53°20′), and the Saturn group has unequal Abhijit parts, so the result is 3–4× too large. (b) U8 adds a static D60 name table, but the engine already returns `vargas.shashtiamsa` with `natureSource` and even-sign reversal; a static table would ignore that setting. (c) U5 kakṣyā duplicates E13. (d) U6 kārakāṃśa duplicates E8. | `src/engine/dasha/ashtottari.ts:36-38, 74-98`; `src/engine/vargas.ts:244-264, 803`; `types.ts:905-954`. | New D24: one implementation per computation, in the engine or a `src/shared/astro/*` pure module. |
| R13 | major | **U3's Overview table drops existing capabilities.** It removes the Avasthā column (leaving `display.avastha.kind` dead), the speed toggle and sorting, and its "Lord" column is ambiguous between sign lord and nakṣatra lord. | `PlanetTable.tsx:85-112` today; PR §3.1. | New D28. |
| R14 | major | **U4's adaptive durations lose the days.** In the treegrid "2y 8m" drops the days, but practitioners read y-m-d (and H2 has just fixed `durationYmd`). The as-of picker is date-only, which is not enough for levels 4–5. | PR §3.3. | New D23. |
| R15 | minor | **Settings UI allows ages the engine rejects.** `maxAgeYears` goes to 360 in the UI but the engine accepts 1–250, so the extra range fails with `INVALID_SETTINGS`. A one-line fix, but U8 schedules it late. | `settingsMeta.ts:170` vs `engine/settings.ts:280`. | Moved into the hotfix lane (H5). |
| R16 | major | **U7's date-correct fixed-offset prefill uses `Intl`**, i.e. the runtime ICU, which contradicts E4 ("no offset depends on runtime ICU"). | PR §3.10. | New D35: the prefill comes from the engine through `resolveTime`, coalesced. |
| R17 | minor | **U7 accepts fractional seconds, but the engine does not.** `validate.ts:99` and `time.ts:56-74` require integer seconds (astro-core §4.1). | Code. | New D34: reject with a clear message and leave the engine unchanged. |
| R18 | major | **H4's native startup modal would stall e2e.** U7's "corrupt envelope" e2e step triggers H4's `dialog.showMessageBox`, an app-modal native alert that Playwright cannot dismiss. | PF H4; PR U7 e2e. | New D33: no modal under `JYOTISH_SMOKE` or `JYOTISH_E2E`. E1's `LibraryStatus` replaces it. |
| R19 | major | **E12 breaks the host latency budget.** It adds 15–25 ms to **every** `computeChart`, including transit and scrub computes, on a 10.1 ms baseline (22.9 ms under trueSolar). E18's acceptance of p95 ≤ 30 ms then fails. | PF §0.5, E12 item 4, E18 acceptance. | New D36: sensitivity is opt-in per request, and the budget is a measured value. |
| R20 | minor | **D1's evidence does not discriminate.** The transcribed Raman example has Mo−Su = 130.39° (a waxing Moon), where `byNature` and `alwaysBenefic` agree, so it cannot settle the question. The only explicit translator rule (Santhanam) and PyJHora both use `byNature`. | `strength.md:771-791, 1640-1669`. Probe arithmetic. | D1′: flip the default only if a waning-Moon external vector confirms it. Otherwise keep `byNature` and show DISPUTED. Either way R1 applies. |
| R21 | minor | **One birth pañcāṅga block mixes two ayanamsas** (D5): nakṣatra on the chart ayanamsa, yoga on the calendar ayanamsa. | PF D5. | Every ayanamsa-dependent limb carries a `basis` field and a visible label (D5′). |
| R22 | minor | **Plain-letter shortcuts with no off switch** (`s`, `d`, `v`, `n`, `g`, `,`, `.`, `b`, 1–8) fail WCAG 2.1.4. | PR §5. | New D29: `display.ui.singleKeyShortcuts`, default on. |
| R23 | minor | **E0's `listCharts` shape change ripples** into App, mock and Library across both plans. | PF E0.4. | New D32: `listCharts` is unchanged; a new `libraryStatus` channel is added. |
| R24 | major | **Engine estimates assume one agent, but the oracle rule needs two.** §0.2 requires an independent oracle agent per rule change. | PF §0.2. | Every engine package lists its "+O" oracle agent and files. |
| R25 | minor | **E4 is too big, and its pre-1800 range derivation touches a file E5 owns** (`ephemeris.ts`). | PF E4. | Split into E4a/E4b/E4c. Pre-1800 files and range move to E5. LAT goes to Later. |
| R26 | minor | **E2 needs a `package.json` edit it does not own.** `check-packaged` uses `@electron/fuses`, which must become a direct devDependency. | PF E2.6. | C1 pre-adds all Wave-1 dependencies and scripts. |
| R27 | minor | **IPC payload cost through the host.** `ChartResult` is about 290 KB as JSON. A v8 serialize+deserialize takes about 1.6 ms per hop (probe), and E18 puts two hops on main. That fits the 5 ms block budget today but grows with each new result field. | Probe. | E18's bench asserts the cost. A MessagePort straight to the renderer is in Later. |

Plan items checked and **found sound**, so kept as written:
- H2 epsilon.
- H3 UL (`ulHouse: 2|12` exists, `jaimini.ts:339-341`).
- D17 USER ayanamsa nutation (mirrors SE's own −0.004658° Lahiri t0 adjustment).
- E4 backzone vectors (Amsterdam, Kampala, Dar es Salaam, Reykjavík, Oslo, Luxembourg, Port of Spain).
- E9 Indu kalas and Pushkara indices.
- E13 gochara houses, kakṣyā and Tājika orbs.
- E6 regional solar-month rules, Kollam and Bangabda.
- E11 Tara and Maitri arithmetic.
- The Kerala Māndi table.
- CSP removal of `data:` from `font-src` (the current build has no data-URI fonts).
- React 19.3.1 has `<Activity>`.

---

## 2. Global rules (apply to every package)

1. **Gate** (from PF §0.1), run in order:
   - `npm run typecheck && npm run lint && npm test`
   - `oracle` pytest
   - the 500-case cross-check (`gen_cases` → `dump-ts` → `dump.py` → `compare.py --stats`), 0 mismatches
   - the package's variant sweep
   - `E2E_SHOTS_DIR=$TMPDIR/e2e-<id> npm run e2e`, 0 failures and 0 console errors
   - Packages never write `docs/screenshots/`.
2. **N-version discipline** (PF §0.2):
   - Every engine package is **two agents**. The TS agent writes the spec delta first. The "+O" oracle agent implements `oracle/py` from the spec delta only, never seeing the TS diff.
   - At least one external vector per changed rule, recorded in the PR's doc delta.
   - Vectors are never generated from TS alone.
3. **Ownership.** After Wave 0, each file has exactly one owner per wave (§8).
   - New files belong to the package that creates them.
   - A change needed in someone else's file goes in the PR's "Requests" section, for the owner (same wave) or for INT.
4. **Docs.**
   - Spec files with section owners are edited only in the owned sections.
   - Review-log tails, `VERIFICATION.md`, `README.md`, `RELEASE-NOTES.md`, `NORTH-STAR.md` and `display.md` are edited only by INT, from each PR's "Doc delta". The one exception is H, which runs before the freeze.
   - Redesign display-spec deltas go to `docs/spec/redesign/<id>.md`.
5. **Settings changes** (D21, D37). A package that adds, removes, moves or re-defaults a key must declare it in its unit's `settings/<unit>.ts`:
   - `DEFAULT_CHANGES: {key, from, to, epoch, rationale, source}[]`
   - `REMOVED: {key, epoch, mapTo?}[]`
   - It must also add a test that an epoch-0 `settings.json` (the full object as written today) upgrades with **no issues** and **no behaviour change** until the user adopts.
6. **No astrology in the renderer** (D24). View models may look values up and format them. Computations live in `src/engine/**` or `src/shared/astro/**` (pure, imported by both sides).
7. **e2e.**
   - Each package owns its `test/e2e/steps/<name>.mjs` files.
   - Shared harness files (`e2e.mjs`, `lib/harness.mjs`, `lib/fonts.mjs`) belong to U1a in Wave 0, then INT.
   - `lib/charts.mjs` belongs to U2.
   - Every view step calls `verifyNoDevStrings`.

---

## 3. Decisions (new or amended; PF D1–D20 stand unless amended)

| # | Decision |
|---|---|
| D1′ | **Moon paksha.** `moonMode` keeps three values (`byNature`, `alwaysBenefic`, `ramanAshtami`). The default flips to `alwaysBenefic` **only if** a waning-Moon worked example (Raman *Graha and Bhava Balas* or an equivalent printed source), or JHora output for a waning-Moon chart, gives the benefic value. The transcribed Raman example is waxing and does not count. Otherwise `byNature` stays the default, with a DISPUTED chip naming both sources. In both cases the change reaches existing users only through D21. Ishta/Kashta C(Moon) = fold(Mo−Su)/3 stands (BPHS 28.3–4). |
| D2′ | **Māndi.** As PF D2 (preset `jhora` as the default for fresh installs, labelled as a convention). Existing users keep `start` until they adopt it through D21. |
| D5′ | **Birth pañcāṅga ayanamsa.** As PF D5, plus every ayanamsa-dependent limb (nakṣatra, yoga, moonSign, sunSign) carries `basis: 'chart' \| 'calendar'`. When the two ayanamsas differ, the UI labels each limb's basis. |
| D21 | **Settings defaults epoch.** `settings.json` gains a top-level `defaultsEpoch` (`schemaVersion` stays 1, because today's loader moves aside any file with another version). On load, every `DEFAULT_CHANGES` entry with an epoch above the stored one whose stored value equals `from` becomes a pending change. The app shows **one** notice listing them with source and rationale: Adopt all / Keep current / Review in Settings. New keys are filled for existing settings with the behaviour-preserving value (`calendarAyanamsa: 'chart'`, `userAyanT0Kind: 'mean'`, …); fresh installs get the recommended default. Saved-chart snapshots are never rewritten. |
| D22 | **Warning tiers.** Warnings with `severity: 'warning'` or `'error'` render as a persistent banner stack under the chart header, dismissible per chart per session. `info` goes in the "ⓘ n" popover. `TIME_UNKNOWN`, `VARGA_LAGNA_UNSTABLE`, `BOUNDARY_*`, `SAVED_RESOLUTION_DIFFERS`, `SUNRISE_POLAR` and `PANCHANGA_TOPOCENTRIC_DIFFERS` are severity `warning`. |
| D23 | **Durations.** The treegrid Duration column and tooltips use `formatDurationYmd` (fixed by H2) for every period of 1 day or more. The adaptive `fmtDuration` is used only for timeline labels, "n d left" and sub-day periods. The as-of control has a date plus an optional time, interpreted in `dashaZone(chart)`. |
| D24 | **One implementation per computation.** Seed sensitivity comes from E14 (`dashaSeedSensitivity`, per system, using the actual balance span). Kakṣyā comes from `src/shared/astro/kakshya.ts` (E13a). D60 names come from the engine's `vargas.shashtiamsa`. Kārakāṃśa comes from E8. Chalit comes from `houses.chalit`. |
| D25 | **Menu and window.** C2 owns `src/main/window.ts` (hiddenInset, `show:false`/`ready-to-show`, canvas background, `?theme=` query). E2 owns `src/main/menu.ts`: the role menu, with no reload, forceReload or DevTools when packaged. U1 does not touch main. |
| D26 | **Chart marks.** R/C marker font size = max(9 CSS px, 0.68 em). At XS and S they sit on the baseline (no superscript). Secondary points: max(9 px, 0.85×). ↑/↓ (SVG symbols) show at S, M, L and XL; XS shows R only. Transit tokens: weight 500, `--text-secondary`, in their own band below a dashed separator, **without** the hollow ring. The ring is reserved for Chandra. |
| D27 | **Text on the ink ramp.** Each step has an `--ink-on-N` token: text-primary on light steps, `--bg-canvas` on dark steps where needed. Contrast ≥ 4.5:1 for every step in every palette. |
| D28 | **Planet table.** Columns: Graha, Rāśi, Longitude, Nakṣatra, Pada, **Rāśi lord**, **Nakṣ. lord**, House (`9 → 10` from chalit), Owns, Dignity, Kāraka, **Avasthā** (follows `display.avastha.kind`), State, D9. The speed column stays an optional toggle. Header sorting stays. |
| D29 | **Single-key shortcuts.** `display.ui.singleKeyShortcuts` (default true). When false, plain-letter and digit shortcuts are inert; modifier shortcuts still work. While a `v`+digits sequence is pending, digit view-switching is suspended. |
| D30 | **e2e artifact.** `electron-builder.e2e.yml` builds to `dist-e2e/` with `electronFuses: null` and `extraMetadata.jyotishE2E: true`. `security.ts` skips the debug-flag exit only when `app.isPackaged` **and** that flag is set. `e2e:packaged` targets `dist-e2e`. Release builds never carry the flag, and ASAR integrity protects it. |
| D31 | **Export scrypt parameters.** N=2^17, r=8, p=1, `maxmem` 256 MiB, async. |
| D32 | **Library status channel.** `listCharts` keeps its shape. A new `libraryStatus` IPC returns `{unreadable: [{id, reason}], vault}`. |
| D33 | **H4 modal.** Suppressed under `JYOTISH_SMOKE=1` or `JYOTISH_E2E=1` (the e2e harness sets it). It is removed once E1's `LibraryStatus` ships. |
| D34 | **Seconds.** Integer seconds stay. The form rejects fractional seconds with "Seconds must be whole (0–59)". |
| D35 | **Offset prefill.** Any offset the renderer shows (prefill, echo) comes from `resolveTime` with a `coalesceKey`, never from `Intl`. The one exception is the documented `system` display zone. |
| D36 | **Sensitivity on demand.** `ChartRequest.opts.sensitivity` (default true for the natal chart; false for transit, scrub and match sub-charts). E18's budget: host-A p95 ≤ 35 ms for the default natal chart *with* sensitivity, ≤ 15 ms without; measured, not assumed. |
| D37 | **Removed and moved keys.** Silent when declared in `REMOVED`. Upgrade issues are only `invalid value` and `unknown undeclared key`. E17's `SAVED_SETTINGS_UNREADABLE` fires only for `invalid value`. |

---

## 4. Wave 0: shared foundations (serial except C2 ∥ U1a)

Order: **H → C1 → (C2 ∥ U1a) → U1b**. Nothing in Wave 1 starts until U1b merges.

### W0-H. Hotfix lane (one agent, ~0.75 d)
- **Files** (temporary): `src/renderer/src/views/BirthForm.tsx`, `src/renderer/src/App.tsx`, `src/shared/format.ts`, `src/renderer/src/components/Dasha.tsx`, `src/renderer/src/model/labels.ts`, `src/renderer/src/views/Jaimini.tsx`, `src/shared/constants.ts` (`SPECIAL_POINT_LABELS`), `src/main/storage.ts`, `src/main/index.ts`, `src/renderer/src/model/settingsMeta.ts` (one line), `docs/spec/display.md` (§2.5, §6.2, §9.6), `test/core/format.test.ts`, `test/ui/labels.test.ts` (new), `test/integration/main-storage-encryption.test.ts`, `test/e2e/e2e.mjs`.
- **Changes:**
  - PF H1–H4 as written, except that H4 follows D33.
  - **H5:** `maxAgeYears` UI maximum 360 → 250.
- **Tests:**
  - PF H tests.
  - An H5 meta-vs-schema test: every numeric meta min/max lies inside the engine schema bounds. This catches the whole class, not just this key.
- **Acceptance:** baseline gate; oracle unaffected; the e2e H1 step passes.

### W0-C1. Contracts split and settings epoch (one agent, ~1.5 d; behaviour-neutral)
- **Files:**
  - `src/shared/types.ts` becomes a barrel over `src/shared/types/{core,place,time,warnings,positions,houses,vargas,dignity,jaimini,dashas,panchanga,strength,chart,storage,ipc,yogas,matching,transits,sensitivity,points,unknownTime,display}.ts`.
  - `src/shared/constants.ts` becomes a barrel over `src/shared/constants/{time,labels,display,tables}.ts`.
  - `src/engine/settings.ts` becomes the composer over `src/shared/settings/{time,sky,yuddha,sensitivity,vargas,avastha,jaimini,dasha,panchanga,strength,points,yogas,matching,transits,display,epochs}.ts`.
  - `src/renderer/src/model/settingsMeta.ts` becomes `settingsMeta/{index,<unit>}.ts`.
  - `src/renderer/src/mock/defaults.ts`; new `src/main/settingsStore.ts`, moved out of `storage.ts`; `package.json` and `package-lock.json`.
  - `test/core/settings.test.ts`, `test/ui/settings.test.ts`, `test/regression/settings-store.test.ts`, new `test/core/settings-epoch.test.ts`.
- **Changes:**
  1. The PF E0 items 1–3: the type split, every new contract type, field and warning code, and the settings split with every new key.
  2. New-key defaults follow D21: the behaviour-preserving value for upgraded settings and the recommended value for fresh installs. This is implemented as `UPGRADES[epoch]`.
  3. U1's display keys are pre-declared here, together with `ui.singleKeyShortcuts`: `ui.{density, libraryOpen, inspectorOpen, overviewSlot2}`, `chartAids.*`, `home.place`, `format.dateOrder`.
  4. `SettingMeta` is extended to `{label, help, cite, disputed?: {sources: string[]}, technical: {key}}`. Existing entries are converted mechanically: today's cite becomes `cite`, and the key path becomes `technical.key`.
  5. The D21 machinery:
     - `epochs.ts` aggregates every unit's `DEFAULT_CHANGES` and `REMOVED`.
     - `SettingsStore.load` computes `pendingDefaultChanges` and leaves the stored values alone.
     - `acceptDefaultChanges(keys)` / `dismissDefaultChanges()` record the epoch.
  6. `package.json`:
     - all new scripts: `tz:build`, `check:packaged`, `oracle:sweep`, `bench:host`, `e2e:packaged` → `dist-e2e`;
     - devDependencies `@fontsource-variable/inter`, `@electron/fuses`;
     - removal of the `noto-serif*` packages, but only after U1a lands. C1 adds and U1a removes the imports; the package removal itself is listed as a C1 follow-up that INT applies.
- **Tests:**
  - Byte-identical 500-case dump.
  - An epoch-0 full `settings.json` fixture (captured from today's `SettingsStore` output) loads with 0 issues and identical values.
  - A fresh install gets the recommended defaults.
  - A declared removal produces no issue.
- **Acceptance:** gate green with no expected-value changes; `mock/defaults` equals the shared defaults.

### W0-C2. Process, IPC and engine seams (one agent + one oracle agent, ~1.5 d; parallel with U1a)
- **Files:**
  - Main: `src/main/index.ts`, `src/main/window.ts` (new), `src/main/vault.ts` (new), `src/main/menu.ts` (new, returns null), `src/main/security.ts` (new, no-op), `src/main/engineHost.ts` (new, in-process), `src/main/handlers/{index,engine,storage,places,settings}.ts`, `src/main/validate/{index,<unit>}.ts`, `src/main/ipc.ts`.
  - Preload and API: `src/preload/*`, `src/shared/api.ts`, `src/renderer/src/api.ts`, `src/renderer/src/mock/{mockApi,engineLite,fixture,places}.ts`.
  - Engine:
    - stubs `natures.ts` (moved from shadbala, no behaviour change), `functional.ts`, `yogas/index.ts`, `kuja.ts`, `matching.ts`, `specialPoints.ts`, `argala.ts`, `sensitivity.ts`, `unknownTime.ts`, `timeInput.ts`, `transits.ts`, `events.ts`, `returns.ts`, `panchangaPeriods.ts`, `solarCalendar.ts`, `deeptadi.ts`, `vedicDay.ts`;
    - `src/engine/time/{index,civil,zone,lmt,resolve}.ts` (a move-only split of `time.ts`);
    - `src/engine/chart.ts`, `src/engine/panchanga.ts` (seam calls only), `src/engine/ephemeris.ts` (pass-through wrappers plus a `nextMoonEvent` stub returning null), `src/engine/dasha/common.ts` (export);
    - `src/engine/index.ts`, `src/engine/dump.ts`, `src/engine/dumpExt/*` stubs;
    - `src/shared/tz/index.ts`, `src/shared/format.ts` (tz seam call only), `src/shared/astro/` (empty package).
  - Oracle and scripts: `oracle/dump.py`, `oracle/compare.py`, `oracle/py/{dignity,jaimini}.py` plus the `dignity_jaimini.py` shim, `oracle/variants/run.py`, `scripts/dump-ts.mjs`.
  - Tests and docs: `test/integration/{dump,main-handlers,main-validate}.test.ts`, `docs/ARCHITECTURE.md`.
- **Changes:**
  1. PF E0 items 4–8 and 10, except that `listCharts` is unchanged (D32).
  2. New channels as `NOT_IMPLEMENTED` stubs: `libraryStatus`, `vaultAction`, `exportLibrary`, `importLibrary`, `nearestPlaces`, `computeMatch`, `transitLedger`, `eclipses`, `returns`, `varshaphal`, `getZoneRules`, `pendingDefaultChanges`, `acceptDefaultChanges`.
  3. `chart.ts` builds one `ChartContext` (input, settings, time resolution, lons, houses, sunrise context via `vedicDayAt`, `opts`) and passes it to every stub. Later packages then never need to edit `chart.ts` signatures; only E15 edits `chart.ts`.
  4. `ChartRequest.opts` is declared as `{sensitivity?: boolean}` (D36).
  5. `window.ts`:
     - window chrome per D25;
     - `backgroundColor` and `?theme=` resolved from the settings file plus `nativeTheme`;
     - `JYOTISH_E2E` read by `index.ts` for D33.
  6. Main order: settings → window → vault → engine host. Ephemeris init failure keeps its current fatal path.
  7. Oracle:
     - the dignity/jaimini split;
     - registration of `time-ext`, `sky-ext`, `panchanga2-ext`, `solar-ext`, `graha-ext`, `avastha-ext`, `jaimini2-ext`, `points-ext`, `functional-ext`, `yogas-ext`, `matching-ext`, `sensitivity-ext`, `transits-ext`, `events-ext`, `unknown-ext` (each `null` on both sides);
     - a per-module `TOLERANCE` hook;
     - the `dump_settings.calc` per case.
- **Tests:**
  - Byte-identical dump for pre-existing keys, and every new key `null`.
  - `main-handlers` covers every new channel returning `NOT_IMPLEMENTED`.
  - `npm run e2e` green, using U1a's harness if it has already merged, otherwise the old one.
- **Acceptance:** behaviour-neutral, except the window chrome (visually checked in U1b's e2e).

### W0-U1a. Tokens, typography, CSS split, theme boot, e2e harness split (one agent, ~2 d; parallel with C2)
- **Files:**
  - `src/renderer/src/main.tsx`, `src/renderer/src/theme.ts`, `src/renderer/src/model/tokens.ts`, `src/renderer/src/measure.ts`.
  - `src/renderer/src/styles.css`, replaced by `src/renderer/src/styles/{index,tokens,base,shell,controls,tables,chart}.css` and `src/renderer/src/styles/views/{overview,dashas,panchanga,transits,ashtakavarga,strength,jaimini,birthform,library,vargas,settings}.css` (mechanical moves, scoped under `.view-*`).
  - Tests: `test/ui/tokens.test.ts`, `test/ui/css-scope.test.ts` (new).
  - e2e: `test/e2e/e2e.mjs`, `test/e2e/lib/{harness,fonts,charts}.mjs`, `test/e2e/steps/*.mjs` (the pure split).
  - Docs: `docs/spec/redesign/U1.md`.
- **Changes:**
  - PR §1.1–§1.4 (tokens, palettes, typography, spacing, motion, breakpoints), with the D27 `--ink-on-N` tokens added.
  - Synchronous `applyTheme` from the `?theme=` query.
  - Legacy `--c-*` and `--s*` aliases kept.
  - The e2e split:
    - The first commit is a pure split with the same check count.
    - Then `E2E_SHOTS_DIR`, `JYOTISH_E2E=1`, `verifyNoDevStrings`, and the fonts regex `/^"?(Noto |Inter)/` with `NOT_IN_CMAP` kept.
    - `verifyFonts` also asserts that the IAST set ā ī ū ṛ ṝ ḷ ḹ ṅ ñ ṭ ḍ ṇ ś ṣ ṃ ḥ renders with no missing glyph.
- **Tests:**
  - Token contrast for every palette, including D27.
  - ΔE(hover, selected) ≥ 5.
  - tokens.css equals Light.
  - CSS-scope test.
- **Acceptance:**
  - Every pre-existing e2e check passes with the same count.
  - A dark cold start shows no light frame (needs C2's `window.ts`; if C2 is not merged, U1b checks this).

### W0-U1b. Shell, stores, components, keymap (one agent, ~3 d; after C2 and U1a)
- **Files:**
  - `src/renderer/src/App.tsx` (≤ 120 lines).
  - New `src/renderer/src/shell/{AppShell,Toolbar,ChartHeader,WarningBanner,ViewBar,StatusBar,CommandPalette,ShortcutsSheet,HelpDialog,SettingsRoute,TabContent,DefaultsNotice,viewRegistry,commands,keymap}.ts(x)`.
  - `src/renderer/src/state.tsx`, `src/renderer/src/components/{ui,ErrorBoundary}.tsx`.
  - `src/renderer/src/model/{format,names,time}.ts`.
  - Stubs handed on: `src/renderer/src/model/openChart.ts` (to E17), `components/SavedChartChip.tsx` (to E17), `components/LibraryStatus.tsx` (to U7b), `shell/Library.tsx` (to U7b), `components/Inspector.tsx` (to U3).
  - `src/renderer/src/components/ChartView.tsx`: prop stubs `reference`, `caption`, `highlightSigns` only.
  - Tests: `test/ui/{keymap,format,shell}.test.ts`; `test/e2e/steps/{boot,help,shell}.mjs`.
- **Changes:**
  - PR §2 (shell), §2.2 (behaviour fixes), §3.11 (palette and shortcuts), §5 (keymap), and P1, P2, P7, P9, P10, P11, P13.
  - D22 banner plus info popover; D29 setting honoured by `keymap.ts`.
  - `DefaultsNotice` (D21) renders `pendingDefaultChanges`.
  - `ui.tsx` `Dialog` gains `initialFocus?: RefObject | 'container'`, the hook I2 needs for the resolution dialog.
  - `openChart.ts` is extracted from `App.tsx`.
- **Tests:**
  - keymap: no duplicates per scope; D29 inertness.
  - shell e2e (PR U1 `steps/shell.mjs`), plus:
    - a `pendingDefaultChanges` fixture shows the notice once;
    - a `warning`-severity chart warning shows as a banner.
- **Acceptance:**
  - PR U1 acceptance 1–5 and 7–9.
  - Acceptance 6 (⌘R) moves to E2.

---

## 5. Wave 1: parallel packages (disjoint files)

Notes:
- "+O" marks a paired oracle agent that owns the listed `oracle/` files and works from the spec delta only.
- "Codes against" means the dependency is a Wave-0 contract or stub, so the work can run in parallel. Acceptance that depends on another package's behaviour is gated in §9.
- Suggested concurrency is about 10–12 agents at a time. The grouping below is a scheduling hint, not a dependency.

### Engine: time and sky

**E4a. TZ-PIN: pinned tzdb with backzone** (~2.5 d)
- **Files:** `scripts/build-tz.mjs`, `resources/tz/**`, `src/shared/tz/**`, `src/engine/time/zone.ts`, `test/core/tz-pinned.test.ts`, `test/fixtures/tz-zdump-vectors.json`, astro-core §4.2.
- **Changes:**
  - PF E4 item 1: SHA-pinned tzdata/tzcode, two `zic` builds, a TZif and POSIX-footer evaluator, the `divergence` table, `TIME_HISTORICAL_ZONE`, and `zoneRules` carried in results.
  - No offset depends on ICU.
- **Tests:**
  - All zdump vectors to the second, including past 2037.
  - PF's named backzone vectors.
  - Identical results under `ELECTRON_RUN_AS_NODE`.
- **Acceptance:** 500-case dump unchanged (the oracle consumes `jd_ut`); bundle ≤ 2 MB, lazy-loaded.

**E4b. LMT-POLICY: legal mean time, pinned resolution, Etc/GMT** (~1.5 d; codes against E4a's seam)
- **Files:** `src/engine/time/{lmt,resolve}.ts`, `src/shared/settings/time.ts`, `settingsMeta/time.ts`, `src/shared/types/time.ts`, astro-core §4.4 and §4.6, `test/regression/{lmt-era-detection,chart-zone-lmt}.test.ts`, `test/core/time.test.ts`.
- **Changes:**
  - PF E4 items 2–4 (D10 allow-list with citations, `TIME_ZONE_MEAN_TIME_ALTERNATIVE`, `TIME_ETC_GMT_SIGN`, `pinnedResolution`).
  - **Clarification of D10:** "same-offset" means a tzdb segment whose offset is a constant mean-solar offset (not a multiple of 15 min) and whose abbreviation is not `LMT`.
- **Tests:** PF legal-time vectors; Stockholm 1890 → +1:00:14 with no alternatives warning, because SET is a national time.
- **Acceptance:** vectors pass; dump unchanged.

**E4c. CAL-INPUT: Julian calendar and ishtakāla** (~2 d) +O
- **Files:** `src/engine/time/civil.ts`, `src/engine/timeInput.ts`, `src/shared/constants/time.ts`, `oracle/py/timeinput.py` (+O), `oracle/gen_cases.py` (+O: pre-1800 seed set), `test/core/{julian,timeInput}.test.ts`, astro-core §4.1.
- **Changes:**
  - PF E4 item 5 (Julian; calendar-aware `parseDate`, `daysInMonth` and `validateLocalDateTime`).
  - PF E4 item 6 (ishtakāla with `core.time.ishtakalaGhatiUnit`, using the `vedicDayAt` seam).
  - `CIVIL_DATE_MIN` and `CIVIL_DATE_MAX` come from `ephemerisRange()` (E5).
- **Tests:** ORC-T1 (1582-10-04 Julian = JD 2299159.5); a 1630 Julian chart; ORC-T9 (ishtakāla); range violations.
- **Acceptance:** `time-ext` 0 diffs.

**E5. SKY: polar predicate, ayanamsas, moonrise, pre-1800 ephemeris** (~2.5 d) +O
- **Files:** `src/engine/ephemeris.ts`, `src/engine/vedicDay.ts`, `resources/ephe/` (new `sepl_12.se1`, `semo_12.se1` with SHA-256 in `resources/ephe/SHA256SUMS`), `src/shared/settings/sky.ts`, `settingsMeta/sky.ts`, `src/shared/types/positions.ts`, astro-core §1.3, §2, §5 and §6, `oracle/py/{sunwin,astro}.py` (+O), `oracle/tests/test_astro.py` (+O), `test/core/{ephemeris,ayanamsa}.test.ts`, `test/regression/{sunrise-elevation,vara-civil-day,polar-edge}.test.ts`.
- **Changes:**
  - PF E5 items 1–6.
  - The pre-1800 files plus `ephemerisRange()` (moved here from E4).
  - USER `userAyanT0Kind`, with existing settings migrated to `mean` through D21 regardless of the current mode.
  - The KP preset label in `meta/sky`.
- **Tests:**
  - PF E5 tests, plus `ephemerisRange()` reflects the files present.
  - A 1250 CE chart computes with `SEFLG_SWIEPH` (no Moshier).
- **Acceptance:** dump 0 diffs; high-latitude sweep 0 diffs; INV-055.

### Engine: pañcāṅga

**E6a. PANCHANGA-CAL: calendar ayanamsa, topocentric dual, basis echo** (~2.5 d) +O
- **Files:** `src/engine/panchanga.ts`, `src/shared/settings/panchanga.ts`, `settingsMeta/panchanga.ts`, `src/shared/types/panchanga.ts`, `panchanga.md` (Conventions, §1–§14), `oracle/py/{panchanga,panchanga_ext}.py` (+O), `oracle/tests/test_panchanga*.py` (+O), `test/panchanga/**`, `test/regression/year-info-range-start.test.ts`.
- **Changes:** PF E6 items 1–3, with D5′ `basis` fields. Default `calendarAyanamsa` is `LAHIRI` for fresh installs and `chart` for upgraded settings (D21).
- **Tests:** PF E6 calendar and topocentric tests; `calendarAyanamsa='chart'` reproduces today's output exactly.
- **Acceptance:** dump 0 diffs; `calendarAyanamsa` × 4 sweep 0 diffs.

**E6b. PANCHANGA-PERIODS: day muhūrtas, varjyam, moonrise, polar consumers** (~2.5 d) +O
- **Files:** `src/engine/panchangaPeriods.ts`, `src/engine/dumpExt/panchangaPeriods.ts`, `panchanga.md` §15–§16, `oracle/py/panchanga_periods.py` (+O), `test/panchanga-periods/**`.
- **Changes:** PF E6 items 5–6, consuming `vedicDayAt` and `nextMoonEvent`. Durmuhurta is VERIFY-gated against Drik before it is on by default.
- **Tests:** Drik cross-check, 10 dates × 3 cities, ±1 min under `upperLimbRefracted`; polar day keeps vara, kalams and Abhijit when sr0 and ss0 exist.
- **Acceptance:** `panchanga2-ext` 0 diffs (after E5).

**E6c. SOLAR-CAL: regional solar months, Kollam, Bangabda, southern samvatsara** (~2 d) +O
- **Files:** `src/engine/solarCalendar.ts`, `src/engine/dumpExt/solar.ts`, `panchanga.md` §17 (new), `oracle/py/solar_calendar.py` (+O), `test/solar/**`.
- **Changes:** PF E6 item 4.
- **Tests:** Puthandu 2021-04-14; 2023-03-25 is Śubhakṛt under `meshaSankranti`; Tamil and Kerala almanac vectors; Bengal midnight rule (both sides).
- **Acceptance:** `solar-ext` 0 diffs; `solarCalendar` × 4 sweep 0 diffs.

### Engine: graha strength and Jaimini

**E7a. GRAHA-DIGNITY: varga dignity, single yuddha, sputa drishti** (~2 d) +O
- **Files:** `src/engine/dignity.ts`, `src/engine/vargas.ts`, `src/shared/settings/{vargas,yuddha}.ts`, `settingsMeta/{vargas,yuddha}.ts`, `src/shared/types/{dignity,vargas}.ts`, `vargas.md` (except §1.3), jaimini-misc §4 and §12, astro-core §7, `oracle/py/{vargas,dignity}.py` (+O), `test/{dignity,vargas}/**`.
- **Changes:**
  - PF E7 items 1, 2 and 7: `vargaDignity` on `VargaPosition.dignity`; `core.grahaYuddha` gains `excludeCombust`; the old keys are declared `REMOVED` with `mapTo` (D37).
  - Do **not** edit `labels.ts`; U2 consumes the data.
- **Tests:** PF E7 varga-dignity and yuddha tests; an epoch-0 settings file with non-default old yuddha keys maps with per-key reporting and no "unknown key" issue.
- **Acceptance:** `graha-ext` 0 diffs; yuddha sweep 0 diffs.

**E7b. SHADBALA: yuddha consumption, Moon paksha, hora clamp, polar context, Mercury help** (~2 d) +O
- **Files:** `src/engine/shadbala.ts`, `src/engine/dumpStrengthExt.ts`, `src/shared/settings/strength.ts`, `settingsMeta/strength.ts`, `src/shared/types/strength.ts`, `strength.md`, `oracle/py/{strength,strength_ext}.py` (+O), `test/strength/**`, `test/regression/{kendradi-sripati,av-expected-totals}.test.ts`.
- **Changes:**
  - PF E7 items 3, 4, 5 and 8, under D1′: the default flip only with the waning-Moon vector, and always through D21.
  - Shadbala's yuddha pairs come from `DignityResult.yuddha`.
- **Tests:** PF E7 Moon-paksha, hora and yuddha-equality tests; a waning-Moon external vector recorded (Raman or JHora).
- **Acceptance:** `strength-ext` 0 diffs; `moonMode` sweep 0 diffs.

**E7c. AVASTHA: Dīptādi** (~1.5 d) +O
- **Files:** `src/engine/deeptadi.ts`, `src/shared/settings/avastha.ts`, `settingsMeta/avastha.ts`, jaimini-misc §11, `oracle/py/avastha.py` (+O), `test/avastha/**`.
- **Changes:** PF E7 item 6 (`bphs45` and `phaladeepika3` schemes; inputs from dignity, combustion, yuddha and `natures.ts`).
- **Tests:** One worked example per state per scheme.
- **Acceptance:** `avastha-ext` 0 diffs; scheme sweep 0 diffs.

**E8. JAIMINI: Māndi conventions, kārakāṃśa, polar special lagnas, varga ārūḍhas** (~2 d) +O
- **Files:** `src/engine/jaimini.ts`, `src/shared/settings/jaimini.ts`, `settingsMeta/jaimini.ts`, `src/shared/types/jaimini.ts`, jaimini-misc (all sections except §4, §11, §12), `oracle/py/jaimini.py` (+O), `oracle/tests/test_jaimini.py` (+O), `test/jaimini/**`.
- **Changes:** PF E8 items 1–4, with D2′ through D21. Graha ārūḍhas go to Later.
- **Tests:** PF E8 tests.
- **Acceptance:** `jaimini2-ext` 0 diffs; Māndi sweep 0 diffs.

### Engine: points, natures, yogas, matching

**E9. POINTS: Indu, Bhṛgu Bindu, Yogi, 64th navāṃśa, Pushkara, argalā** (~2 d) +O
- **Files:** `src/engine/{specialPoints,argala}.ts`, `src/engine/dumpExt/points.ts`, `src/shared/settings/points.ts`, `settingsMeta/points.ts`, `src/shared/types/points.ts`, `docs/spec/points.md`, `oracle/py/points.py` (+O), `test/points/**`.
- **Changes:** PF E9.
- **Tests:** PF E9 tests.
- **Acceptance:** `points-ext` 0 diffs.

**E10a. NATURES-FUNCTIONAL** (~2 d) +O
- **Files:** `src/engine/{natures,functional}.ts`, `docs/spec/functional.md`, `oracle/py/functional.py` (+O), `test/functional/**`.
- **Changes:** PF E10 items 1–2 (natures always computed, including polar charts; the BPHS 34 table is normative and the derivation is a trace). VER-F1 comes before code.
- **Tests:** A snapshot for all 12 lagnas; ORC-B1; a polar chart yields natures.
- **Acceptance:** `functional-ext` 0 diffs.

**E10b. YOGAS: predicate DSL and the `core@1` catalog** (~4 d) +O
- **Files:** `src/engine/yogas/**`, `src/engine/dumpExt/yogas.ts`, `src/shared/settings/yogas.ts`, `settingsMeta/yogas.ts`, `src/shared/types/yogas.ts`, `docs/spec/yogas.md`, `oracle/py/yogas.py` (+O), `test/yogas/**`.
- **Changes:** PF E10 item 3, catalog exactly as listed. Additions need a spec PR.
- **Tests:**
  - At least one positive and one negative fixture per yoga.
  - Incidence guards over 300 charts.
  - Raman *300 Combinations*: 5 charts hand-checked.
- **Acceptance:** `yogas-ext` 0 diffs; variant sweep 0 diffs.

**E11. MATCH: Kuja doṣa and Aṣṭakūṭa** (~3 d) +O
- **Files:** `src/engine/{kuja,matching}.ts`, `src/engine/dumpExt/matching.ts`, `src/shared/settings/matching.ts`, `settingsMeta/matching.ts`, `src/shared/types/matching.ts`, `docs/spec/compatibility.md`, `oracle/py/matching.py` (+O), `oracle/variants/match-pairs.json` (+O), `test/matching/**`.
- **Changes:** PF E11. The `computeMatch` route was pre-wired by C2 to `matching.computeMatch`. Sub-charts are computed with `opts.sensitivity=false`.
- **Tests:** INV-040; Su–Mo Maitri = 5; 3 published examples.
- **Acceptance:** 200 pair cases with 0 diffs; total marked `partial` until VER-011.

### Engine: sensitivity, transits, dashas, unknown time

**E12. SENS: birth-time sensitivity in time units** (~2 d) +O
- **Files:** `src/engine/sensitivity.ts`, `src/engine/dumpExt/sensitivity.ts`, `src/shared/settings/sensitivity.ts`, `settingsMeta/sensitivity.ts`, `src/shared/types/sensitivity.ts`, astro-core §1.4, vargas §1.3, `oracle/py/sensitivity.py` (+O), `test/sensitivity/**`.
- **Changes:** PF E12, with D36 opt-in and D37 (`boundaryWarningArcmin` declared `REMOVED`).
- **Tests:** PF E12 tests; a cost test of ≤ 15 ms of extra compute for the default chart (vitest timing, median of 20).
- **Acceptance:** `sensitivity-ext` 0 diffs; 200 random charts at ±5 min, each with a warning wherever D1 changes.

**E13a. TRANSITS-LEDGER: ledger, Saturn cycle, gochara, kakṣyā** (~4 d) +O
- **Files:** `src/engine/transits.ts`, `src/engine/dumpExt/transits.ts`, `src/shared/astro/kakshya.ts` (pure; the renderer imports it), `src/shared/settings/transits.ts`, `settingsMeta/transits.ts`, `src/shared/types/transits.ts`, `docs/spec/transits.md`, `oracle/py/transits.py` (+O), `test/transits/**`, `test/fixtures/transit-external.json`.
- **Changes:** PF E13 items 1–4, with loops taking a cancel flag.
- **Tests:** PF E13 external vectors (Saturn into Pisces, Jupiter into Gemini, Sade Sati intervals); kakṣyā boundaries; INV-042.
- **Acceptance:** `transits-ext` 0 diffs.

**E14. DASHA: year modes and seed sensitivity** (~2 d) +O
- **Files:** `src/engine/dasha/**`, `src/shared/format.ts`, `src/shared/settings/dasha.ts`, `settingsMeta/dasha.ts`, `src/shared/types/dashas.ts`, `dashas.md`, `oracle/py/{dashas,chara,dashas_ext}.py` (+O), `test/dasha/**`, `test/core/format.test.ts`, `test/regression/{chara-*,true-solar-dasha-range,expand-dasha-topocentric}.test.ts`.
- **Changes:**
  - PF E14 (`calendarYear`, `dasha.chara.yearLength: inherit`, `suryaSiddhanta`).
  - **New:** `dashaSeedSensitivity(chart) → {system, daysPerMinute, basis}` per system, using the true balance span:
    - 13°20′ for Vimśottarī and Yoginī;
    - the group span for Aṣṭottarī;
    - Abhijit parts under `bphs28Abhijit`;
    - `null` for Chara (D24).
- **Tests:**
  - PF E14 tests.
  - A finite-difference check: recompute at birth ± 60 s and compare the first MD end against the reported `daysPerMinute`, within 2%, for all three nakṣatra systems.
- **Acceptance:** `dashas-ext` sweep 0 diffs.

**E15. UNKNOWN-TIME and `chart.ts`** (~3 d) +O
- **Files:** `src/engine/{chart,unknownTime}.ts`, `src/shared/types/{chart,unknownTime}.ts`, `docs/spec/unknown-time.md`, `oracle/py/unknown_time.py` (+O), `test/integration/chart.test.ts`, `test/unknown-time/**`.
- **Changes:** PF E15. `TIME_UNKNOWN` has severity `warning` (D22). Warnings are deduplicated. `resolveTimeInput` is wired.
- **Tests:** ORC-DS8; INV-057; `timeKnown=true` charts byte-identical.
- **Acceptance:** `unknown-ext` 0 diffs.

### Platform

**E1. VAULT: lock states, recovery, versions, export** (~2.5 d)
- **Files:** `src/main/storage.ts`, `src/main/vault.ts`, `src/main/handlers/storage.ts`, `src/main/validate/storage.ts`, `src/shared/types/storage.ts`, `test/integration/{main-storage,main-storage-encryption,main-vault,main-export}.test.ts`, ARCHITECTURE §Storage (doc delta).
- **Changes:**
  - PF E1 Phase 1a items 1–7 and 9.
  - `libraryStatus` (D32) instead of a new `listCharts` shape.
  - Upgrade issues classified per D37.
  - `exportLibrary` per D31.
  - No UI; `LibraryStatus.tsx` belongs to U7b.
  - Phase 2 (DEK and recovery key) goes to Later.
- **Tests:**
  - PF E1 tests.
  - scrypt with production parameters succeeds; with the default `maxmem` it fails (a guard test).
  - An epoch-0 chart file with a removed key loads with no issue.
- **Acceptance:** no path returns an empty library while unreadable files exist; no plaintext is written beside envelopes.

**E2. SEC: fuses, hardened runtime, production menu** (~1.5 d)
- **Files:** `electron-builder.yml`, `electron-builder.e2e.yml` (new; outputs `dist-e2e/`), `build/entitlements.mac.plist`, `scripts/make-dmg.sh`, `scripts/check-packaged.mjs`, `src/main/menu.ts`, `src/main/security.ts`, `src/renderer/index.html`, `test/integration/main-menu.test.ts`, `test/e2e/steps/security.mjs`.
- **Changes:** PF E2 items 1–6, with D25 (menu ownership) and D30 (e2e artifact).
- **Tests:**
  - Menu-builder unit test, packaged and unpackaged.
  - `check:packaged` reads all six fuses and starts a host.
  - `e2e:packaged` against `dist-e2e` includes PR U1's former acceptance #6 (Meta+R does not reload).
  - A release-artifact test: launching with `--inspect` exits with code 1, using `child_process`, not Playwright.
- **Acceptance:** PF E2 acceptance.

**E16. GEO: aliases, nearest places** (~2 d)
- **Files:** `scripts/build-geo.mjs`, `scripts/geo-aliases.json`, `resources/geo/**`, `src/main/places.ts`, `src/main/handlers/places.ts`, `src/main/validate/places.ts`, `src/shared/types/place.ts`, `test/integration/main-places.test.ts`.
- **Changes:** PF E16 items 1, 2, 4 and 5. The small-town `cities1000` set goes to Later unless its budget measures at ≤ 10 MB and p95 ≤ 20 ms.
- **Tests:** PF E16 tests.
- **Acceptance:** fixtures pass; search p95 ≤ 20 ms.

**E17. SAVED: opening saved charts safely** (~1.5 d)
- **Files:** `src/renderer/src/model/{saved,openChart}.ts`, `src/renderer/src/components/SavedChartChip.tsx`, `test/regression/saved-chart-reopen.test.ts`, `test/ui/openChart.test.ts`.
- **Changes:** PF E17, with `SAVED_SETTINGS_UNREADABLE` only for invalid values (D37). The chip uses U1 components and tokens.
- **Tests:** PF E17 tests; an epoch-0 chart shows no chip from removed keys.
- **Acceptance:** no chart can become unopenable (after E4b and E1).

**E18. HOST: engine off the main thread** (~3 d)
- **Files:** `electron.vite.config.ts`, `src/engine-host/**`, `src/main/engineHost.ts`, `src/main/handlers/engine.ts`, `src/main/ipc.ts`, `scripts/bench-host.mjs`, `test/integration/{engine-host,main-handlers}.test.ts`.
- **Changes:** PF E18, with the D36 budget.
- **Tests:**
  - PF E18 tests.
  - The bench reports the clone cost per channel and fails if main blocks for more than 5 ms.
- **Acceptance:**
  - Byte-identical dump via the host.
  - p95 per D36.
  - Packaged app with fuses works (after E2).

### Intake

**I1. INTAKE-MODEL** (~2 d)
- **Files:** `src/renderer/src/model/{birthInput,intakeChecks,calendarAdoption,parseInput}.ts`, `test/ui/{birthInput,intakeChecks,parseInput}.test.ts`.
- **Changes:**
  - PF E3 items 2 and 3 (pure parts: distance and zone plausibility, `offsetChoice` reuse predicate, Etc/GMT note) and item 4's field model.
  - PR §3.10 parsing: date in 4 forms with `format.dateOrder`, time with am/pm, DMS latitude/longitude, D34.
  - `EMPTY_FIELDS.time = ''`.
- **Tests:**
  - A parsing table.
  - Negative zone cases: Kashgar, A Coruña, Mendoza.
  - `offsetChoice` kept vs dropped.
- **Acceptance:** pure and 100% branch-covered on the checks.

**I2. INTAKE-VIEW: birth form and place search** (~2.5 d; after I1)
- **Files:** `src/renderer/src/views/BirthForm.tsx`, `src/renderer/src/components/PlaceSearch.tsx`, `src/renderer/src/styles/views/birthform.css`, `test/e2e/steps/{new-chart,dst}.mjs`.
- **Changes:**
  - PR §3.10 layout.
  - The Update / Save-as-new dialog (merging H1, E3.1 and U7).
  - The coordinates/zone guard using `nearestPlaces`.
  - D35 echo through `resolveTime` with `coalesceKey`.
  - The resolution dialog uses `Dialog initialFocus`, labels the saved choice, and never sends a stale choice.
  - New fields (time unknown, accuracy, source, calendar, ishtakāla), gated "coming soon" until E4c and E15 merge, then live in S7.
  - Stale-Enter fix.
  - Dirty-guard registration.
- **Tests:** e2e:
  - "Chen" + immediate Enter → Chennai;
  - "6:45 am" → 06:45:00;
  - date echo with "Saturday";
  - fold "later" → rename keeps `jdUt`;
  - Edit → change name and date → Save as new gives 2 charts;
  - ⌘N on a dirty form → discard dialog.
- **Acceptance:** none of the intake-gap probes P1, P2, P3d, P4a, P4b or P8 can produce a silent wrong instant or data loss.

### UI (redesign)

**U2. CHART renderer** (~3 d)
- **Files:** `src/renderer/src/components/ChartView.tsx`, `src/renderer/src/model/{geometry,layout,labels,interaction,chartScene}.ts`, `src/renderer/src/components/chartSymbols.tsx`, `src/renderer/src/styles/chart.css`, `test/ui/{geometry,layout,interaction,chartScene,labels}.test.ts`, `test/e2e/lib/charts.mjs`, `docs/spec/redesign/U2.md`.
- **Changes:**
  - PR §4, with D26.
  - Varga dignity marks from `VargaPosition.dignity`, falling back to today's D1-only rule while the field is null; combust stays D1-only.
  - Aspect hatch follows the active aspect system (graha drishti on Overview, rāśi drishti on Jaimini), passed as a prop.
- **Tests:**
  - PR U2 tests, with the min-font check applied to **all** text including markers.
  - ↑/↓ symbols present at S.
  - No hollow ring on transit tokens.
- **Acceptance:** PR U2 acceptance 1–8, with acceptance 2 holding for markers too.

**U3. OVERVIEW, planet table, birth pañcāṅga block, inspector** (~2.5 d)
- **Files:** `src/renderer/src/views/Overview.tsx`, `src/renderer/src/components/{PlanetTable,PanchangaBlock,Inspector}.tsx`, `src/renderer/src/styles/views/overview.css`, `test/ui/planetTable.test.ts`, `test/e2e/steps/overview.mjs`, `docs/spec/redesign/U3.md`.
- **Changes:** PR §3.1 and the inspector, with D28 columns and D5′ per-limb basis labels when they differ. Fields not yet provided (yogas, kuja, points) are not rendered until S1.
- **Tests:** PR U3 e2e; the Avasthā column follows `display.avastha.kind`; the speed toggle and sorting still work.
- **Acceptance:** PR U3 acceptance.

**U4. DAŚĀS** (~2.5 d)
- **Files:** `src/renderer/src/views/Dashas.tsx`, `src/renderer/src/components/{Dasha,DashaTimeline}.tsx`, `src/renderer/src/model/dasha.ts`, `src/renderer/src/styles/views/dashas.css`, `test/ui/dasha.test.ts`, `test/e2e/steps/dashas.mjs`, `docs/spec/redesign/U4.md`.
- **Changes:**
  - PR §3.3, with D23 (y-m-d in the treegrid; date+time as-of).
  - The seed-sensitivity line reads `dashaSeedSensitivity` (E14) and is hidden while it is null (D24).
  - The re-expand fix.
- **Tests:**
  - PR U4 e2e.
  - Durations ≥ 1 d in the treegrid match `formatDurationYmd`.
  - No renderer computation of sensitivity (lint rule or grep test).
- **Acceptance:** PR U4 acceptance with item 4 → "line present when the engine supplies it".

**U5. PAÑCĀṄGA, TRANSITS, nakṣatra wheel** (~2.5 d)
- **Files:** `src/renderer/src/views/{Panchanga,Transits}.tsx`, `src/renderer/src/components/NakshatraWheel.tsx`, `src/renderer/src/model/{wheel,gochara}.ts`, `src/renderer/src/styles/views/{panchanga,transits}.css`, `test/ui/{wheel,gochara}.test.ts`, `test/e2e/steps/{panchanga,transits}.mjs`, `docs/spec/redesign/U5.md`.
- **Changes:**
  - PR §3.4–§3.5.
  - `gochara.ts` is a view model only and imports `src/shared/astro/kakshya.ts` (D24). Until E13a merges, the kakṣyā column shows "—".
  - Transit sub-charts are requested with `opts.sensitivity=false`.
- **Tests:** PR U5 tests.
- **Acceptance:** PR U5 acceptance.

**U6. AṢṬAKAVARGA, STRENGTH, JAIMINI** (~2.5 d)
- **Files:** `src/renderer/src/views/{Ashtakavarga,Strength,Jaimini}.tsx`, `src/renderer/src/model/ashtakavarga.ts`, `src/renderer/src/components/{StrengthBar,AvGrid}.tsx`, `src/renderer/src/styles/views/{ashtakavarga,strength,jaimini}.css`, `test/ui/{strength,avgrid}.test.ts`, `test/e2e/steps/{ashtakavarga,strength,jaimini}.mjs`, `docs/spec/redesign/U6.md`.
- **Changes:**
  - PR §3.6–§3.8, with D27 cell text.
  - Kārakāṃśa reads `karakas.karakamsha` (E8) and shows "—" until then (D24).
  - The Strength conventions strip includes `moonPakshaMode` with a DISPUTED chip.
- **Tests:** PR U6 tests; AV cell contrast ≥ 4.5:1 in the dark theme (computed-style e2e).
- **Acceptance:** PR U6 acceptance.

**U7b. LIBRARY** (~1.5 d)
- **Files:** `src/renderer/src/shell/Library.tsx`, `src/renderer/src/components/LibraryStatus.tsx`, `src/renderer/src/model/sample.ts`, `src/renderer/src/styles/views/library.css`, `test/e2e/steps/library.mjs`, `docs/spec/redesign/U7.md`.
- **Changes:**
  - Filter and rows per PR §2.1.
  - `LibraryStatus` shows the E1 states through `libraryStatus`: locked (Retry / Quit), key mismatch (Import / New library), and the empty state only when `unreadable` is empty.
  - Notes snippet when present.
- **Tests:** e2e: a corrupt envelope in `userData/charts` shows the notice with no native modal (D33).
- **Acceptance:** "No saved charts yet" never shows while files exist.

**U8a. SETTINGS view and VARGAS** (~2.5 d)
- **Files:** `src/renderer/src/views/{Settings,Vargas}.tsx`, `src/renderer/src/model/settingsMeta/{index,display}.ts`, `src/renderer/src/model/vargaNames.ts`, `src/renderer/src/styles/views/{settings,vargas}.css`, `test/ui/{settings,vargaNames}.test.ts`, `test/e2e/steps/{settings,vargas}.mjs`, `docs/spec/redesign/U8.md`.
- **Changes:**
  - PR §3.2 and §3.9, rendering the C1 meta schema (Technical disclosure, Disputed chip, modified dot and reset, Find).
  - The D60 column reads `vargas.shashtiamsa`; there is no static D60 table (D24).
  - Meta copy for units other than display is **not** in scope (S8).
- **Tests:**
  - PR U8 tests.
  - The D60 column equals `chart.vargas.shashtiamsa[p].name` for 9 grahas under both `natureSource` values.
- **Acceptance:** PR U8 acceptance 2–4.

---

## 6. Wave 2A: surface integration (parallel; each package owns the listed files for this wave)

These packages turn Wave-1 engine data into visible features. Each lands only after its engine dependencies have passed acceptance.

| ID | Title | Owner files | Changes | Tests and acceptance |
|---|---|---|---|---|
| S1 | Overview surfaces | `views/Overview.tsx`, `components/{PlanetTable,PanchangaBlock,Inspector}.tsx`, `styles/views/overview.css`, `test/e2e/steps/overview.mjs` | <ul><li>Flags line: yogas present, Kuja (per reference point), functional role chips.</li><li>Special points block.</li><li>Sensitivity strip (E12).</li><li>Unknown-time greying of `indeterminate` facts, with Moon alternatives (E15).</li><li>Varga dignity and yuddha in the inspector.</li></ul> | <ul><li>e2e: a `timeKnown=false` chart greys the Lagna row, and a banner is present.</li><li>The strip shows ±sec for the D1, D9 and D10 Lagna.</li></ul> |
| S2 | Yogas view and view registry | `views/Yogas.tsx` (new), `model/yogas.ts` (new), `shell/viewRegistry.ts`, `shell/keymap.ts`, `styles/views/yogas.css`, `test/e2e/steps/yogas.mjs` | <ul><li>A Yogas tab listing present yogas, conditions with pass/fail, and cancellations; the rule variant is named.</li><li>A functional-nature table for the Lagna (E10a).</li><li>The tab is registered, and keymap ⌘9 is added.</li></ul> | <ul><li>e2e: Gajakesari fixture present, with its conditions shown.</li><li>No score or prose shown.</li></ul> |
| S3 | Compare (matching) | `views/Compare.tsx` (new), `model/compare.ts` (new), `styles/views/compare.css`, `test/e2e/steps/compare.mjs` | <ul><li>Opened from ⌘K, "Compare with…": pick a saved chart, with explicit bride and groom roles.</li><li>The 8 kūṭas with basis and rule.</li><li>The doṣas listed separately.</li><li>`partial` badge.</li><li>Kuja for each chart.</li></ul> | <ul><li>e2e: a two-chart pair shows 8 rows.</li><li>Swapping roles changes only Varna, Vashya and Gana.</li></ul> |
| S4 | Daśā surfaces | `views/Dashas.tsx`, `components/{Dasha,DashaTimeline}.tsx`, `styles/views/dashas.css`, `test/e2e/steps/dashas.mjs` | <ul><li>Unknown-time candidate chooser (E15).</li><li>Year-mode subtitle, including calendarYear and Chara inherit (E14).</li><li>Seed-sensitivity line live.</li></ul> | e2e: an unknown-time chart shows 2–3 candidates and no tree until one is picked. |
| S5 | Pañcāṅga and transit surfaces | `views/{Panchanga,Transits}.tsx`, `model/gochara.ts`, `styles/views/{panchanga,transits}.css`, `test/e2e/steps/{panchanga,transits}.mjs` | <ul><li>Periods: durmuhurta, varjyam, amṛta, Brahma muhūrta, niśītha, moonrise and moonset (E6b).</li><li>Solar date with its regional basis (E6c).</li><li>Calendar-ayanamsa note and topocentric dual values (E6a).</li><li>Transit ledger table, Sade Sati phases, kakṣyā column live (E13a).</li><li>Eclipses and returns (E13b) once E18 is in.</li></ul> | <ul><li>e2e: ledger rows for a 2-year window.</li><li>The Sade Sati panel lists raw intervals plus the merged span.</li><li>No raw enums.</li></ul> |
| S6 | Jaimini, strength and AV surfaces | `views/{Jaimini,Strength,Ashtakavarga}.tsx`, `styles/views/{jaimini,strength,ashtakavarga}.css`, `test/e2e/steps/{jaimini,strength,ashtakavarga}.mjs` | <ul><li>Kārakāṃśa with tie candidates.</li><li>Varga ārūḍhas selector.</li><li>A single Gulika/Māndi row when equal.</li><li>Argalā table (E9).</li><li>Dīptādi (E7c).</li><li>Kāla context (moon mode, natures).</li></ul> | e2e: the Jaimini kārakāṃśa cell is non-empty and there is no "undefined". |
| S7 | Intake new modes | `views/BirthForm.tsx`, `components/PlaceSearch.tsx`, `styles/views/birthform.css`, `test/e2e/steps/{new-chart,dst}.mjs` | <ul><li>Enable the time-unknown, accuracy, source, Julian calendar and ishtakāla fields (E4c, E15).</li><li>Calendar suggestion via `calendarAdoption`.</li></ul> | <ul><li>e2e: a 1630 Julian chart computes.</li><li>An ishtakāla birth equals the clock-time entry (ORC-T9).</li></ul> |
| S8 | Settings copy pass | `src/renderer/src/model/settingsMeta/**` (all units) | <ul><li>Human label and one-line help for every leaf.</li><li>Disputed chips with sources (moonMode, mandiPoint, Mercury rule, Kuja set, Gana table, …).</li><li>KP preset relabelled "Krishnamurti ayanāṃśa + Placidus cusps (no sub-lords)".</li><li>The KP sub-lord column option hidden.</li></ul> | A unit test that every CalcSettings and DisplaySettings leaf has label, help and `technical.key`, and that numeric bounds lie inside the schema bounds. |

---

## 7. Wave 2B: integration (serial, one agent; about 2.5 d)

**INT. Integration, docs, release.**
- **Files:**
  - Code: `src/engine/index.ts`, `src/main/index.ts` (wiring only), `src/renderer/src/App.tsx` (seams only), `package.json` and `package-lock.json`, `src/shared/settings/epochs.ts` (final review).
  - e2e harness: `test/e2e/{e2e.mjs,lib/harness.mjs,lib/fonts.mjs}`.
  - Docs: `docs/spec/display.md` and the review-log tails of every spec, `docs/VERIFICATION.md`, `docs/RELEASE-NOTES.md` (new), `README.md`, `docs/NORTH-STAR.md`, `docs/ARCHITECTURE.md` (final), `docs/screenshots/`.
- **Changes:**
  1. Fold the `docs/spec/redesign/*.md` deltas and every PR's doc delta.
  2. `VERIFICATION.md`: the external evidence table, the D1′ waning-Moon gate result, and the VER items.
  3. `RELEASE-NOTES.md`:
     - every `DEFAULT_CHANGES` entry, with the note that existing users are asked through the notice;
     - LMT/PMT/DMT, backzone, polar and pre-1800 behaviour;
     - the advice to choose Keychain "Always Allow" after each ad-hoc update.
  4. North Star amendments:
     - PF E-INT item 2;
     - §6.8.1 marker minimums (D26);
     - the transit ring (D26);
     - single-key shortcuts (D29).
  5. Remove the legacy `--c-*`/`--s*` aliases, the `dignity_jaimini.py` shim, `boundaryWarnings` and the old yuddha keys (whose `REMOVED` entries stay).
  6. Remove the `noto-serif*` packages.
  7. Refresh the screenshots.
- **Final gate:**
  - full baseline;
  - every variant sweep;
  - `npm run e2e`;
  - `e2e:packaged` (`dist-e2e`);
  - `check:packaged` (release);
  - `bench:host`;
  - `dist:mac` smoke;
  - epoch-0 upgrade fixtures (settings and charts) with 0 issues and identical values until the user adopts.

---

## 8. Ownership matrix

Wave 0 owners are temporary. The Wave 1 owner keeps a file until Wave 2A, where a listed S package takes it. INT owns everything in §7.

| File or glob | W0 | W1 | W2A |
|---|---|---|---|
| `src/shared/types/*` (unit files) | C1 | the unit's E package (storage → E1, place → E16, time → E4b, positions → E5, panchanga → E6a, dignity/vargas → E7a, strength → E7b, jaimini → E8, points → E9, yogas → E10b, matching → E11, sensitivity → E12, transits → E13a, dashas → E14, chart/unknownTime → E15, display → U8a) | — |
| `src/shared/types.ts`, `constants.ts` (barrels), `src/engine/settings.ts` (composer), `settings/epochs.ts` | C1 | frozen | INT |
| `src/shared/settings/<unit>.ts`, `settingsMeta/<unit>.ts` | C1 | the unit's E package (display → U8a) | settingsMeta/** → S8 |
| `src/shared/constants/time.ts` | C1 | E4c | — |
| `src/shared/constants/{labels,display,tables}.ts` | C1 (H before) | frozen | INT |
| `src/shared/tz/**` | C2 (index seam) | E4a | — |
| `src/shared/astro/kakshya.ts` | — | E13a | — |
| `src/shared/format.ts` | H, then C2 (seam) | E14 | — |
| `src/shared/api.ts`, `src/preload/*`, `src/renderer/src/api.ts`, `mock/*` | C2 (defaults: C1) | frozen (requests → INT) | INT |
| `src/main/index.ts`, `window.ts`, `handlers/{index,settings}.ts`, `validate/index.ts`, `settingsStore.ts` | C2 / C1 | frozen | INT |
| `src/main/{storage,vault}.ts`, `handlers/storage.ts`, `validate/storage.ts` | H / C2 | E1 | — |
| `src/main/{places}.ts`, `handlers/places.ts`, `validate/places.ts` | C2 | E16 | — |
| `src/main/{engineHost,ipc}.ts`, `handlers/engine.ts`, `src/engine-host/**`, `electron.vite.config.ts` | C2 | E18 | — |
| `src/main/{menu,security}.ts`, `electron-builder*.yml`, entitlements, `make-dmg.sh`, `check-packaged.mjs`, `src/renderer/index.html` | C2 (stubs) | E2 | — |
| `src/engine/time/zone.ts` | C2 | E4a | — |
| `src/engine/time/{lmt,resolve}.ts` | C2 | E4b | — |
| `src/engine/time/civil.ts`, `src/engine/timeInput.ts` | C2 | E4c | — |
| `src/engine/{ephemeris,vedicDay}.ts`, `resources/ephe/` | C2 | E5 | — |
| `src/engine/panchanga.ts` | C2 | E6a | — |
| `src/engine/panchangaPeriods.ts` | C2 | E6b | — |
| `src/engine/solarCalendar.ts` | C2 | E6c | — |
| `src/engine/{dignity,vargas}.ts` | — | E7a | — |
| `src/engine/{shadbala,dumpStrengthExt}.ts` | — | E7b | — |
| `src/engine/deeptadi.ts` | C2 | E7c | — |
| `src/engine/jaimini.ts` | — | E8 | — |
| `src/engine/{specialPoints,argala}.ts` | C2 | E9 | — |
| `src/engine/{natures,functional}.ts` | C2 | E10a | — |
| `src/engine/yogas/**` | C2 | E10b | — |
| `src/engine/{kuja,matching}.ts` | C2 | E11 | — |
| `src/engine/sensitivity.ts` | C2 | E12 | — |
| `src/engine/transits.ts` | C2 | E13a | — |
| `src/engine/{events,returns}.ts` | C2 | E13b (W1B) | — |
| `src/engine/dasha/**` | C2 (export) | E14 | — |
| `src/engine/{chart,unknownTime}.ts` | C2 | E15 | — |
| `src/engine/{index,dump}.ts`, `dumpExt/*` (stubs) | C2 | dumpExt/<unit> → unit owner; index and dump frozen | INT |
| `oracle/{dump,compare}.py`, `oracle/variants/run.py` | C2 | frozen | INT |
| `oracle/py/<module>.py` and tests | C2 (split) | the matching "+O" agent | — |
| `App.tsx`, `state.tsx`, `ui.tsx`, `shell/*` (except Library, viewRegistry, keymap), `model/{format,names,time}.ts`, `theme.ts`, `tokens.ts`, `main.tsx`, `measure.ts`, `styles/{index,tokens,base,shell,controls,tables}.css` | U1a / U1b (H touches App first) | frozen | INT |
| `shell/{viewRegistry,keymap}.ts` | U1b | frozen | S2 |
| `ChartView.tsx`, `model/{geometry,layout,labels,interaction,chartScene}.ts`, `chartSymbols.tsx`, `styles/chart.css`, `e2e/lib/charts.mjs` | U1a (css), U1b (prop stubs), H (labels) | U2 | — |
| `views/Overview.tsx`, `PlanetTable`, `PanchangaBlock`, `Inspector`, `overview.css`, `steps/overview` | U1b (Inspector stub) | U3 | S1 |
| `views/Dashas.tsx`, `Dasha.tsx`, `DashaTimeline.tsx`, `model/dasha.ts`, `dashas.css`, `steps/dashas` | H (Dasha.tsx) | U4 | S4 |
| `views/{Panchanga,Transits}.tsx`, `NakshatraWheel`, `model/{wheel,gochara}.ts`, css, steps | — | U5 | S5 |
| `views/{Ashtakavarga,Strength,Jaimini}.tsx`, `model/ashtakavarga.ts`, `StrengthBar`, `AvGrid`, css, steps | H (Jaimini.tsx) | U6 | S6 |
| `views/BirthForm.tsx`, `PlaceSearch.tsx`, `birthform.css`, `steps/{new-chart,dst}` | H (BirthForm) | I2 | S7 |
| `model/{birthInput,intakeChecks,calendarAdoption,parseInput}.ts` | — | I1 | — |
| `shell/Library.tsx`, `LibraryStatus.tsx`, `model/sample.ts`, `library.css`, `steps/library` | U1b (stubs) | U7b | — |
| `model/{saved,openChart}.ts`, `SavedChartChip.tsx` | U1b (extract) | E17 | — |
| `views/{Settings,Vargas}.tsx`, `settingsMeta/{index,display}.ts`, `vargaNames.ts`, css, steps | C1 (split) | U8a | S8 (settingsMeta) |
| `test/e2e/{e2e.mjs,lib/harness.mjs,lib/fonts.mjs}`, `steps/{boot,help,shell}.mjs` | U1a / U1b | frozen | INT |
| `package.json`, lockfile | H (none), C1 | frozen (requests → INT) | INT |
| Spec files | sections as named per package | | INT (review logs, display.md, VERIFICATION, README, NORTH-STAR, RELEASE-NOTES) |

---

## 9. Dependencies and acceptance gates

| Package | Can start | Merge or acceptance needs |
|---|---|---|
| C1 | after H | — |
| C2, U1a | after C1 | — |
| U1b | after C2 and U1a | — |
| All of Wave 1 | after U1b | as below |
| E4b | W1 | acceptance after E4a |
| E4c | W1 | range acceptance after E5 |
| E6b | W1 | polar and moonrise acceptance after E5 |
| E7b | W1 | yuddha-equality acceptance after E7a; polar after E5; D1′ flip after its external vector |
| E7c | W1 | after E7a (dignity labels) |
| E8 | W1 | polar special lagnas after E5 |
| E13b (W1B) | after E13a and E18 | — |
| E17 | W1 | acceptance after E4b (`pinnedResolution`) and E1 (issue classes) |
| I2 | after I1 | zone check after E16 |
| U2 | W1 | varga dignity acceptance after E7a |
| U4 | W1 | sensitivity line after E14 |
| U5 | W1 | kakṣyā after E13a |
| U6 | W1 | kārakāṃśa after E8 |
| S1–S8 | after their engine packages pass acceptance | S5 eclipses and returns after E13b; S7 after E4c and E15 |
| INT | after everything | — |

---

## 10. Later (not in this pass)

- E1 Phase 2: DEK and recovery key.
- E8 Phase 2: graha ārūḍhas.
- E13c: Varṣaphal.
- LAT input (E4 Phase 2).
- GeoNames `cities1000` small towns, unless it meets the E16 budget.
- A WASM engine, and the North Star L0–L4 caches.
- Multi-document tabs and the time cursor.
- Report, PDF, SVG and PNG export.
- Notes and tags editor, collections, trash.
- A main→renderer menu command channel.
- A MessagePort from the host direct to the renderer (R27).
- Nabhāsa yogas (`core@2`).
- Pushkara bhāga and Mṛtyu bhāga.
- KP sub-lords.
- Hindu-calendar-date input.
- Research density columns, lenses and explain mode.
- Visual-regression diffing.
