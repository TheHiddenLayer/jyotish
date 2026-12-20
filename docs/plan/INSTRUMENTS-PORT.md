# Instruments port plan (Wave 2A)

Status: **plan** for porting the ten Tier 1 instruments of `INSTRUMENTS.md` (T1-01 … T1-10) from the prototypes in
`docs/plan/design/prototype/instruments/` into the React app as part of Wave 2A. `INSTRUMENTS.md` stays authoritative on
*what* each instrument is; this file decides *who builds it, in which files, on which engine data, how it is tested,
and in which order*. Where this file proposes a change to `INSTRUMENTS.md` it is listed in §9 for ratification and is
not built until ratified. Process rules from `plan-final.md` §2 and `SCOPE.md` apply unchanged: one owner per file per
wave, spec delta first, N-version engine work (TS agent + "+O" oracle agent), the full gate, no `eslint-disable` or
`@ts-ignore`, packages never write `docs/screenshots/`, and SCOPE's "omitted, never a placeholder".

**Ratified 2026-12-08** (SCOPE "Instrument rulings", final): §9 records the ruling on every item, and §9.1 lists
what rulings I1–I10 change in each package. `INSTRUMENTS.md` carries the amendments (its preamble); where this plan's
older text below differs from §9 or §9.1, §9 and §9.1 win.

**Closed 2026-12-09** (the lead's rulings R-H to R-Q, §9.2): the port starts now. The prototypes are frozen design
references; every spec question they raised is settled in `INSTRUMENTS.md`, and every open prototype defect is a named
acceptance test in its §6 package, with its evidence (§6). P0 is closed. Spec round 3 of the same day (rulings R-R to
R-U, §9.2) settled the cold view switch, T1-01's readout words and T1-10's unknown-time sources.

Reading order: §0 summary → §1 inputs and findings → §2 port principles (tradition first) → §3 packages and ownership →
§4 the shared instrument kit → §5 engine contracts and request packages → §6 one section per instrument → §7 sequence
and gating → §8 requests to other packages → §9 ratification list → §10 out of scope.

---

## 0. Summary

- **The traditional presentation stays the page.** Every instrument is a lens beside or behind its traditional
  companion (chart, table, tree, day scroll, limb list); default segments do not change; every instrument fact is
  read from the same engine field as the companion and is proven equal by an e2e test (T-EQ); selection is shared in
  both directions (T-LINK). Two new port tests make this mechanical: **T-TRAD** (the companion is present, visible and
  unchanged at its default) and **T-IDLE** (nothing moves on its own).
- **New packages** (§3): **P0** closed the prototypes as frozen design references (2026-12-09, §9.2); **IK** builds
  the shared renderer kit (`src/renderer/src/instruments/`); **IC** lands every engine contract (types, channels,
  stubs, dump keys) in one contracts window; **IR-SKY, IR-PA, IR-PA3, IR-GO, IR-SU, IR-OV, IR-DA, IR-YO, IR-BT, IR-JA,
  IR-AV** implement the engine requests, each with a "+O" oracle agent; **S9–S18** build one instrument each by taking
  over the host view's files after the host S package merges; **IQ** runs detail QA.
- **Phases** (§7): 2A-0 (P0 ∥ IK ∥ IC, alongside S1–S8) → 2A-1 (IR-* in INSTRUMENTS §6 order, alongside S1–S8) → 2A-2
  (instruments on existing data: Strata, Kakṣyā base, Kāraka base, Sandhi base, Yoga participant rings) → 2A-3
  (instruments on new data: Strands, Orrery, Sūryāntara, Bhāveśa, River, Yoga figures) → 2A-5 (IQ, once the 2A-3
  packages have merged) → Wave 2B INT folds the docs. 2A-4 (deferred layers) starts for each layer once its engine
  package is accepted and does not hold IQ back; a layer merged after IQ re-runs IQ's rows for its instrument (§7.1,
  §7.2). Critical path ≈ 14.5 working days (IK → S12 → S17 → IQ; IC → IR-SKY → IR-GO → S18 → IQ is ≈ 13.5; §7.2).
- **Nothing waits as a placeholder.** A layer whose engine request has not passed acceptance is absent (no disabled
  control, no "coming soon"); it lands in 2A-4 or later. A shipped layer whose slow engine reply is still on its way
  when its view opens holds a fixed-size pending state (`<series>: computing`), named with its figure in its package
  and prefetched when the chart opens (R-R, §6); that is not a placeholder.

---

## 1. Inputs and findings

### 1.1 Prototype state

Ten prototypes exist, each with three adversarial review rounds (serious / minor findings per round). After round 3
each received a final fix that **was not reviewed again**.

| Prototype | Surface | R1 | R2 | R3 | Trend of serious findings |
|---|---|---|---|---|---|
| 01 Orrery | Pañcāṅga (8) | 28/32 | 14/32 | 19/28 | not converged (14 → 19) |
| 02 Bhāva River | Daśā (3) `Periods · Bhāva` | 27/19 | 24/30 | 14/35 | converging |
| 03 Gocara Strands | Transit (4) | 29/23 | 23/35 | 20/29 | slow |
| 04 Varga Strata | Vargas (2) `Grid · Matrix · Strata` | 20/18 | 10/25 | 14/25 | not converged (10 → 14) |
| 05 Kakṣyā Field | Strength · Aṣṭakavarga (5) | 27/26 | 16/28 | 19/27 | not converged (16 → 19) |
| 06 Sandhi Ladder | Intake → Overview state | 29/29 | 11/23 | 17/23 | not converged (11 → 17) |
| 07 Kāraka Ladder | Jaimini (7) | 23/26 | 15/32 | 11/31 | converging |
| 08 Bhāveśa Web | Overview slot option | 24/25 | 13/22 | 13/22 | flat |
| 09 Yoga Figures | Yogas (6) | 25/27 | 23/27 | 14/27 | converging |
| 10 Sūryāntara Dial | Strength · Gati (5) | 23/22 | 22/21 | 18/17 | slow |

**Conclusion.** The prototypes are **design references, not verified implementations**. Their geometry, packers and
audits are the best available starting point and are ported by intent; their data files (`data/*.js`, generated by
`tools/gen_*.py` from the oracle) are **never shipped** (SCOPE port delta: every astronomical value comes from the
engine). P0 (§3, §9) closed them on 2026-12-09 as frozen design references (R-H, §9.2): the port starts now, and
their open defects are acceptance tests in the §6 packages.

**Kit extensions the prototypes wrote locally** (to fold into IK, §4): scalar Hermite without wrap; registered
multi-segment paths and stroked sector outlines for the audits; a radial time frame; full-precision time primitives
(`S.line`'s 3-decimal rounding is about 10 min at 120 years); coordinate hit-testing; a 1-D label packer (04, 07);
rule-line and control-row fit ladders; layer cross-fade for SHIFT; F6 ruler helpers and audits; digit-normalised width
measurement (tabular digits measured as `0` to hit the cache); a persistent `<svg>` whose visual layer is replaced per
frame with the hit layer rebuilt at rest; a REVEAL clock that reads on-screen opacity.

### 1.2 Renderer seams that exist today

- No `src/renderer/src/instruments/` directory.
- `shell/viewRegistry.ts`: `SECTION_DEFS` digits 1–8; Strength `subs` = Ṣaḍbala, Aṣṭakavarga (no Gati). Vargas has no
  registry subs: `views/Vargas.tsx` reads the free-form `sub` (`type Layout = 'grid' | 'matrix'`, line 53;
  `sub === 'matrix'`, line 136) and registers palette commands `vargas.layout.*`.
- `views/Overview.tsx` `overviewSlots()`: `[D1 'ov-D1', D1 from moon 'ov-moon', slotVarga]`; the third card is
  driven by `display.ui.overviewSlot2` (a stored `'moon'` or `'D1'` falls back to D9); chips D9 D10 D7 D60.
- `src/shared/settings/display.ts:108` `overviewSlot2: e(...ALL_VARGA_KEYS, 'moon')`; `types/display.ts:65`
  `VargaKey | 'moon'`.
- `shell/workspaceModel.ts` `ChartTab{id, section, sub, selection, period, visited}`: a per-tab focus object exists;
  **no view instant and no tolerance**.
- `shell/TabContent.tsx`: views receive `{chart, sub, onSub, idPrefix}`; `performance.mark('tab:<id>')`.
- `views/Transits.tsx`: local `at` state; `transitInput(place, jdUt)`; `computeChart` with `opts.sensitivity: false`,
  `coalesceKey: 'transit-…'`; uses `transitLedger`; imports `KeyCap, PanelTitle, useViewKeys, usePlaceFieldKey` from
  `./Panchanga` (these exports must survive S15).
- `views/Panchanga.tsx`: date and place persist in sessionStorage `jyotish.ui.panchanga.v1`.
- `views/Strength.tsx` `StrengthSection` renders its Segmented control into `ViewBarSlot`.
- `components/ChartView.tsx`: `window.__chartVerify.charts[...]` with `ChartVerifyEntry{chartId, varga, style, s, sc,
  dpr, problems, renders, fit}`; the instrument registry follows the same pattern.
- `model/wheel.ts`: `WHEEL_C=200`, `WHEEL_R`, `wheelTheta`, `wheelPoint`, `sectorPath`, `spreadRingLabels`,
  `ringMinSep`, `breakSegment`, `strokePieces`, `labelBox`, `STROKE_CLEAR=2`, `placeRing`, `ringStrokes`,
  `NAK_SHORT_IAST`, `nakRingLabel`. No `sunTheta`, no `countTheta`.
- `measure.ts` `measureText(text, f, weight)` (SVG probe with `tnum`); vitest falls back to `testMeasure`.
- `styles/tokens.css`: `--ease-standard/enter/exit`; `--dur-quick 80 / fast 120 / base 180 / slow 240`; reduced motion
  at lines 204–208 (`@media (prefers-reduced-motion)` with `:root:not([data-reduced-motion='false'])`, and
  `:root[data-reduced-motion='true']`). No `--dur-shift/-morph/-explain`, no `--link-solid/-tint`, no `--strata-fill`.
- `test/ui/css-scope.test.ts`: view sheets scoped `.view-<v>`; colour literals only in `tokens.css`; no `font`
  shorthand; weights 400/500/600; `U1_SHEETS` list.
- UI unit tests compute real charts in vitest (`computeChart`, `initEphemeris` from `@engine/index`) and render with
  `renderToStaticMarkup`; no fixture is needed to test an instrument.
- `test/e2e/e2e.mjs` imports step modules explicitly; `dashasClock` installs Playwright `page.clock` for the rest of
  the run, so it runs last.

### 1.3 D24 gaps in shipped code that the port closes

| Gap | Where | Closed by |
|---|---|---|
| Renderer house count for "Between the lords" | `components/DashaInspector.tsx` `BetweenLords` → `signCount(sign(a), sign(b))`, `model/dasha.ts:413` | DA4 `lordRelation` (IR-SKY), adopted by S18 |
| Four copies of the inclusive count | `model/geometry.ts:25 houseOfSign`, `engine/math.ts:153 houseOfSign`, `engine/functional.ts:30 houseOfSign`, `engine/yogas/facts.ts:149 countFrom` | GO6 `houseFrom` in `src/shared/astro/houseFrom.ts` (IR-SKY migrates the engine copies; S13 the renderer copy) |
| Planet table "Owns" column derives lordship | `components/PlanetTable.tsx` (INSTRUMENTS §5 OV1 note) | OV1 `ChartResult.bhavesha`, adopted by S17 |
| Hard-coded BAV/SAV totals | `model/ashtakavarga.ts` `BAV_TOTALS`, `SAV_TOTAL` | S10 reads `ashtakavarga.expectedTotals` (335 under `bphsLiteralText`) |

### 1.4 Key conflicts

- `s` = `style.cycle` (chart scope, shell handler) collides with INSTRUMENTS T1-04 "`S` selects Strata" (§9 R2).
- `d` = `degrees.toggle` (chart scope, shell handler) collides with `D` Derive (T1-05, T1-07, T1-09). Resolution
  without amendment: Derive is an **element** binding active only while the instrument holds focus; the instrument's
  handler calls `preventDefault`, and AppShell's dispatcher returns on `e.defaultPrevented` (`AppShell.tsx:599`), so
  `d` keeps toggling degrees everywhere else (§9 R3 records it).
- `[`/`]` are `vargas.step` (element) and `,`/`.`/`g`/`n` are `day.*` (element): instruments on those views reuse them
  with the same meaning (step, day, go-to-date, now) and never rebind them.

### 1.5 Ownership gaps in Wave 2A

`plan-final.md` §8 leaves these files without a W2A owner ("—"): `src/engine/*`, `src/engine-host/**`, the unit
type files `src/shared/types/*`, `src/shared/settings/<unit>.ts`, `src/shared/astro/*`, U2's `ChartView.tsx` /
`model/{geometry,layout,labels,interaction,chartScene}.ts` / `chart.css` / `e2e/lib/charts.mjs`, U8a's
`views/Vargas.tsx` (and `VargaMatrix.tsx`, `model/vargaView.ts`, `vargas.css`, `steps/vargas.mjs`),
`components/{Sensitivity,DashaInspector,DayScroll,DayParts}.tsx`, `model/{intakeView,jaiminiView,ashtakavarga}.ts`,
`components/{AvGrid,StrengthBar}.tsx`. The hub files (`src/shared/api.ts`, `src/shared/types.ts`, preload, renderer
`api.ts`, `mock/*`, `main/handlers/index.ts`, `main/validate/index.ts`, `engine/{index,dump}.ts`,
`oracle/{dump,compare}.py`, `styles/{index,tokens}.css`, `model/tokens.ts`, `shell/*` except viewRegistry and keymap,
`test/e2e/e2e.mjs`) are INT's in W2A. §3.3 assigns all of these.

---

## 2. Port principles: tradition first-class, made testable

1. **The traditional view is the default and stays on screen.** Where the instrument is a segment, the default
   segment is the traditional one (Vargas `Grid`, Daśā `Periods`, Strength `Ṣaḍbala`, Transit companion `Gocara`);
   where the instrument shares the page, the companion keeps a fixed, unscrolled place at 1440 × 900 and 1280 × 800.
   **T-TRAD** (new, every instrument): from a *tradition manifest* captured from the host package's merged build
   before the instrument package touches it (companion regions by role and accessible name, the default `sub`, the
   companion's column headers), assert after the port: every entry still present and visible, the default `sub`
   unchanged, the companion's existing e2e step passes unmodified, and at both window sizes the companion and the
   instrument are both in the viewport. "Unmodified" binds the traditional surface's facts and their checks: every
   value, count, name and order check of the step stays as it was. A geometric check that an instrument's ratified
   placement makes obsolete is re-anchored only by a lead ruling, as ruling C10 does for `steps/ashtakavarga.mjs`
   (§6.2), and the detail-QA round verifies the diff against it.
2. **Never contradict, by construction and by test.** The instrument and its companion read the **same engine
   object** through one data hook per surface (`use<Surface>Data`), never two fetches. Where the companion today
   derives a fact (§1.3), the companion is migrated to the engine field **in the same package**, before the
   instrument draws it. **T-EQ** asserts `data-*` on instrument marks equal the companion's cells.
3. **Same selection, both ways.** One focus object per tab (existing `ChartTab.selection` / `ChartTab.period`), one
   view instant per tab, one tolerance U (§4.8). **T-LINK** (new): hover in the instrument REVEALs the companion row
   and the reverse; click/Enter in either selects in both and in the inspector; hover never selects.
4. **Fail closed toward tradition.** A failed check replaces the drawing with the DESIGN error empty-state naming the
   numbers (`Instrument withheld: …`), and the companion stays. **T-FAIL** runs in vitest on corrupted engine results
   (§4.6), so no fault hook ships.
5. **Motion only as a verb.** No ambient, idle or autoplay motion. **T-IDLE** (new): 2 s after mount and after every
   interaction settles, `document.getAnimations()` is empty and two screenshots 500 ms apart are byte-identical; a
   mount settles once the last named exception's series has landed (R-R, §6), and INSTRUMENTS §1.14's 3 s without a
   DOM mutation start there too.
6. **Tradition supplies the frame.** Sign order, the anticlockwise zodiac, kakṣyā order, kāraka order, inclusive
   counting, varga weights: drawn exactly as the engine states them (INSTRUMENTS §1.1.4). The renderer never computes
   a lord, a count, an aspect, a dignity, a station, a crossing, a name (D24, INSTRUMENTS §1.12).
7. **The vision is not trimmed to today's data.** Layers that need engine requests are sequenced (2A-3, 2A-4), not
   cut; until they land they are absent, never placeholders.

---

## 3. Packages and ownership

### 3.1 New packages

| Pkg | Title | Agents | Estimate |
|---|---|---|---|
| P0 | Prototype closure and ratification | 1 reviewer + 1 author | closed 2026-12-09 (§9.2) |
| IK | Instrument kit (renderer grammar, tokens, audits, motion, bus, prefetch, e2e helpers) | 1 | 4.5 d |
| IC | Instrument contracts (types, channels, stubs, mocks, dump and oracle registration, display enum, BT6) | 1 + O | 1.5 d |
| IR-SKY | GO4 (+SU2) and PA1 series; GO6 `houseFrom`; DA4 `lordRelation` | 1 + O | 2 d |
| IR-PA | PA2 + PA4 `panchangaCycle`; PA5 `yogaVriddhi` | 1 + O | 2 d |
| IR-PA3 | PA3 `calendarYear` | 1 + O | 1.5 d |
| IR-GO | GO1, GO2, GO5; GO3 shared function | 1 + O | 2.5 d |
| IR-SU | SU1 `synodicCycle`; SU3 orbs | 1 + O | 2 d |
| IR-OV | OV1 + OV2 `ChartResult.bhavesha` | 1 + O | 1.5 d |
| IR-DA | DA1 `bhavaLinks`; DA2 envelope; DA3 window | 1 + O | 2.5 d |
| IR-YO | YO1 refs, YO2 figure, YO3 labels | 1 + O | 2 d |
| IR-BT | BT1 window, BT2 part names, BT5 `wallAt`, VA1 `vargaCells`, VA2 `vimshopakaDayRange` | 1 + O | 3 d |
| IR-JA | JA1 stability, JA2 range, JA3 alternates, JA4 `karakaDay` | 1 + O | 2.5 d |
| IR-AV | AV1 next bindu, AV2 trace, AV3 offsets, AV4 citation, AV6 per-contributor unknown-time keys | 1 + O | 2 d |
| S9 | T1-04 Varga Strata | 1 | 2.5 d |
| S10 | T1-05 Kakṣyā Field | 1 | 3.5 d (+1 d layers) |
| S11 | T1-07 Kāraka Ladder | 1 | 2 d (+1 d layers) |
| S12 | T1-06 Sandhi Ladder | 1 | 4 d (+1 d layers) |
| S13 | T1-09 Yoga Figures | 1 | 1 d rings + 2.5 d figures |
| S14 | T1-03 Gocara Strands | 1 | 3.5 d |
| S15 | T1-01 Pañcāṅga Orrery | 1 | 3.5 d (+1 d Year) |
| S16 | T1-10 Sūryāntara Dial | 1 | 3.5 d |
| S17 | T1-08 Bhāveśa Web | 1 | 2.5 d |
| S18 | T1-02 Bhāva River | 1 | 4 d (+1 d layers) |
| IQ | Detail QA (all ten) | 2 reviewers + fixers from S9–S18 | 3.5 d |

Later (not in this wave unless ratified): AV5, BT3, BT4, OV3, DA5, ST1 (Tier 2).

Estimates updated 2026-12-09 (R-Q) to include the acceptance tests each package carries from the closing pass (§6) and
IQ's VoiceOver pass (§7.1): IK +1 d, S10 +0.5, S12 +1, S14 +0.5, S16 +1, S17 +0.5, S18 +0.5, IQ +1. S15 is unchanged:
the udaya layer left it (R-L) and the readout words and their tests take its place. The second review round
(2026-12-09) adds three unknown-time requests, so that no instrument draws a noon value where the engine has no day
range yet (R-K): VA2 to IR-BT (+1 d), JA4 to IR-JA (+1 d) and AV6 to IR-AV (+0.5 d). None is on the critical path
(§7.2). Spec round 3 (R-R) adds IK's idle prefetcher and the pending state (`kit/cache.ts`, `ui/PendingSeries.tsx`):
IK +0.5 d, which moves the critical path to ≈ 14.5 working days (§7.2).

### 3.2 Host file handoffs (S9–S18)

An instrument package takes its host files **only after the host package has merged**; the handoff is the merge
commit. Where two instrument packages need the same file, they are serialised (S12 then S17 on `Overview.tsx`; S9 is
alone on Vargas). S12's BT layers (2A-4) need `views/Overview.tsx`, `styles/views/overview.css` and
`steps/overview.mjs` again after S17 has taken them: S17's merge commit hands them back to S12 for those layers, and
any later S17 change to them waits for S12's layer merge.

| Pkg | Instrument | Host files taken over (from) | New files | Phase |
|---|---|---|---|---|
| S9 | T1-04 Strata | `views/{Vargas,VargaMatrix}.tsx`, `model/vargaView.ts`, `styles/views/vargas.css`, `test/e2e/steps/vargas.mjs` (unassigned in W2A) | `instruments/strata/**` | 2A-2; VA1 layer 2A-4 |
| S10 | T1-05 Kakṣyā | `views/Ashtakavarga.tsx`, `components/AvGrid.tsx`, `model/ashtakavarga.ts`, `styles/views/ashtakavarga.css`, `steps/ashtakavarga.mjs` (from S6) | `instruments/kakshya/**` | 2A-2 base; AV layers 2A-4 |
| S11 | T1-07 Kāraka | `views/Jaimini.tsx`, `model/jaiminiView.ts`, `styles/views/jaimini.css`, `steps/jaimini.mjs` (from S6) | `instruments/karaka/**` | 2A-2 base; JA layers 2A-4 |
| S12 | T1-06 Sandhi | `views/Overview.tsx`, `styles/views/overview.css`, `steps/overview.mjs` (from S1); `components/Sensitivity.tsx`, `model/intakeView.ts` (unassigned) | `instruments/sandhi/**` | 2A-2 base; BT layers 2A-4 |
| S13 | T1-09 Yoga Figures | `views/Yogas.tsx`, `model/yogas.ts`, `styles/views/yogas.css`, `steps/yogas.mjs` (from S2); `components/ChartView.tsx`, `model/{chartScene,layout,geometry}.ts`, `styles/chart.css`, `test/e2e/lib/charts.mjs` (unassigned) for an additive `figure` overlay | `instruments/yoga/**` | rings 2A-2; figures 2A-3 |
| S14 | T1-03 Strands | `views/Transits.tsx`, `components/NakshatraWheel.tsx` (the shipped transit wheel; S14-A1), `model/gochara.ts`, `styles/views/transits.css`, `steps/transits.mjs` (from S5) | `instruments/strands/**` | 2A-3 |
| S15 | T1-01 Orrery | `views/Panchanga.tsx` (keeps the exports `Transits.tsx` imports), `components/{DayScroll,DayParts}.tsx`, `styles/views/panchanga.css`, `steps/panchanga.mjs` (from S5) | `instruments/orrery/**` | 2A-3; Year after IR-PA3 and the `kshayaFollows` rewording (§6.7) |
| S16 | T1-10 Sūryāntara | `views/Strength.tsx`, `styles/views/strength.css`, `steps/strength.mjs` (from S6); `shell/viewRegistry.ts` for the Gati sub (from S2) | `instruments/suryantara/**` | 2A-3 |
| S17 | T1-08 Bhāveśa | `views/Overview.tsx`, `styles/views/overview.css`, `steps/overview.mjs` (from S12); `components/PlanetTable.tsx` (from S1) | `instruments/bhavesha/**` | 2A-3 |
| S18 | T1-02 River | `views/Dashas.tsx`, `components/{Dasha,DashaTimeline,DashaInspector}.tsx`, `model/dasha.ts`, `styles/views/dashas.css`, `steps/dashas.mjs` (from S4) | `instruments/river/**` | 2A-3; DA2/DA3 and opt-in rows 2A-4 |

`steps/dashas-clock.mjs` stays INT's; S18 does not touch it.

### 3.3 Hub files: the contracts window

The hub files are touched **once**, in 2A-0, by two packages with disjoint edits, exactly as W0-C2 did in Wave 0; then
they freeze again (changes after that go to INT as requests).

- **IK** (renderer hubs, additive only): `styles/tokens.css` (A2–A5), `styles/index.css` (one `@import` of
  `instruments.css`), `model/tokens.ts`, `test/ui/{css-scope,tokens}.test.ts`, `model/wheel.ts` (`sunTheta`,
  `countTheta`: IK's **first** commit, merged before S5 starts so S5 never conflicts), `test/e2e/e2e.mjs` (loader for
  `steps/instruments/*.mjs` before `dashasClock` and `steps/instruments/*.motion.mjs` after it),
  `shell/ChartHeader.tsx` and `shell/StatusBar.tsx` (one mount point each for `<InstrumentHeaderChips>` and
  `<InstrumentStatus>`, both IK components, empty unless the bus has content).
- **IC** (contract hubs): `src/shared/types/instruments.ts` (new) and the barrel `src/shared/types.ts`;
  optional-field additions in the unit type files (`chart.ts`, `panchanga.ts`, `dignity.ts`, `yogas.ts`,
  `sensitivity.ts`, `jaimini.ts`, `strength.ts`, `ipc.ts`, `display.ts`); `src/shared/api.ts` channels and request
  types; `src/preload/*`; renderer `api.ts`; `mock/*`; `src/main/handlers/{index,engine}.ts`;
  `src/main/validate/{index,engine}.ts`; `src/engine-host/{channels,hostApi,protocol,server}.ts`;
  `src/engine/index.ts` (exports), `src/engine/chart.ts` (composition seams for `bhavesha`, BT6);
  `src/engine/notImplemented.ts` stubs; `src/engine/dumpExt/index.ts` + empty unit files; `scripts/dump-ts.mjs`;
  `oracle/py/dump_registry.py`, `oracle/{dump,compare}.py`; `scripts/bench-host.mjs` (cases);
  `src/shared/settings/display.ts` (`'bhavesha'` enum value with the epoch-0 upgrade test).
- After IC merges, each IR package owns only its own new engine files, its `dumpExt/<unit>.ts`, its
  `oracle/py/<module>.py` (+O) and tests, and the engine files listed for it in §5.3. No IR package edits a hub.

### 3.4 Concurrency rules

- One owner per file at a time; a handoff is a merge. An instrument package never edits a file still owned by a
  running host package; it files a request (§8).
- IR packages run in parallel on disjoint files. The only shared engine files are `engine/dignity.ts` (IR-SU, SU3),
  `engine/ashtakavarga.ts` (IR-AV), `engine/jaimini.ts` (IR-JA), `engine/sensitivity.ts` (IR-BT),
  `engine/panchanga.ts` (IR-PA), `engine/yogas/**` (IR-YO) and the four count copies (IR-SKY): each has exactly one
  IR owner.
- Instrument packages own new files under `instruments/<slug>/` and never edit `instruments/kit/` or
  `instruments/ui/`; a kit change goes to IK as a request (IK stays on call through 2A-5).

---

## 4. The instrument kit (IK)

### 4.1 Files

```
src/renderer/src/instruments/
  kit/frames.ts      F1 re-export of wheelTheta; sunTheta, countTheta (implemented in model/wheel.ts); F4 timeX / timeXInv;
                     F5 lonY / lonYInv with wrap seams; F6 rulerX; radial time frame; caption strings per frame
  kit/series.ts      cubic Hermite on engine samples: angle (unwrap by nearest difference) and scalar; window cache
                     keyed (tabId, settings hash, body, window); maxErrorDeg guard (> 0.01° fails closed)
  kit/scene.ts       Scene model: layers {static, dynamic, hit, text}; registered paths, multi-segment paths,
                     stroked sector outlines; full-precision coordinates (8 decimals) for time-mapped geometry
  kit/measure.ts     wraps measure.ts; digit-normalised widths (tabular digits measured as '0'); width cache
  kit/ring.ts        zodiac bezel (0.868 / 0.711 / 0.742 R_b), sector bands, pāda ticks, ring labels via
                     spreadRingLabels / ringMinSep, elbow leaders ending 2 px short
  kit/lanes.ts       DESIGN §4.7 lanes + A1 third rung and below-resolution midline; now pin; knock-out chips;
                     two-rung key ladder; A1 hysteresis
  kit/ruler.ts       F6 in-sign ruler, ticks, audits
  kit/pack1d.ts      1-D interval label packer with leaders (prototypes 04, 07)
  kit/audit.ts       __verify.instruments[id] registry: texts, strokes, overlaps, clipped, crossings (Liang–Barsky,
                     as labelStrokes), angleErrMax, timeErrMax, counts, frameMs, nodes; advance-width check 0.25 px;
                     tnum and no-font-shorthand checks
  kit/checks.ts      named invariant checks (INSTRUMENTS §1.9 table) returning {ok, text, withheldText}
  kit/motion.ts      verbs SCRUB / SHIFT / MORPH / DERIVE / REVEAL; durations read from CSS tokens; interruptible
                     tweens that retarget from the current frame; final frame committed as state (equals cold render)
  kit/bus.ts         per-tab instrument store (view instant, trial offset, open states, and each instrument's
                     segment, X, reference, zoom, window and mode, restored on return to the view; R-Q);
                     useSyncExternalStore
  kit/cache.ts       engine-request cache and coalescing (one in-flight request per key, coalesceKey per tab); the
                     idle prefetcher (R-R): each host view's module registers, at load, a function from the chart,
                     the settings and the tab's bus state (kit/bus.ts) to its slow requests; the prefetcher calls
                     every registered function when a chart opens and again when that tab state changes (S18's
                     window, S16's mode, S15's day and scope, S10's instant, S14's window or instant for GO4, GO5
                     and the ledger, S12's window for BT5), and issues the requests one at a time at the lowest
                     priority on engine host B, the background host of src/main/engineHost.ts (IC's prefetch route,
                     §5.1), so a prefetch never delays a cold request on host A; never a 120-year call; a view never
                     mounted is prefetched too
  kit/keys.ts        element-key helper: one Tab stop, roving focus, preventDefault on handled keys, D29 gating
  kit/inspector.ts   registry of inspector sections contributed by instruments
  kit/format.ts      thin wrappers over model/format.ts and model/time.ts (angles 5°38′27″, ISO dates, U+2212);
                     under an unknown birth time a longitude or motion is its day path or range from
                     unknownTime.arcs (the Grahas table's cellVaries / arcShown form), never one value (R-K)
  ui/InstrumentCard.tsx  card chrome: title row 28, body = card − 76, gap 6, rule line 18 (607 px body at 683)
  ui/MeasuredMount.tsx   reads its box (ResizeObserver), draws at that width, never CSS-scaled
  ui/RuleLine.tsx        rule + source + variant tags; checks on the right; fit ladder
  ui/Withheld.tsx        fail-closed empty state naming the failed check and the numbers
  ui/PendingSeries.tsx   pending state of a slow series (R-R): its area at final size, nothing drawn inside, no
                         spinner; the readout and spoken list say `<series>: computing`; no layout shift on landing
  ui/InstantChip.tsx     `at 2027-03-16 07:35 · Now N` in ViewBarSlot
  ui/CopyAsText.tsx      the screen-reader list as plain text
  ui/InstrumentHeaderChips.tsx, ui/InstrumentStatus.tsx   bus-driven header chip and status text
src/renderer/src/styles/instruments.css        kit classes (.inst-*), no colour literals
test/ui/instruments/kit/*.test.ts               kit unit tests
test/e2e/lib/instruments.mjs                    T-ANG, T-TIME, T-COUNT, T-EQ, T-AUDIT, T-MOTION, T-A11Y, T-PERF,
                                                T-TRAD, T-LINK, T-IDLE helpers
docs/spec/redesign/IK.md                        display-spec delta (A1–A8 as built), for INT to fold
```

### 4.2 Rendering model

Pure layout functions (`layout<Instrument>(engineData, box, state) → Scene`) produce plain data; React renders the
Scene as SVG. The static layer is memoised on (data, box, theme, settings); motion frames re-render only the dynamic
layer inside a persistent `<svg>` (the prototypes' pattern); the hit layer is rebuilt at rest. At the end of every
tween the final frame is committed to React state, so the DOM after motion is exactly the cold render (T-MOTION).
Text is measured with `kit/measure.ts`; every text box is registered with the audit. Above 2,500 SVG nodes the dense
layer moves to a `<canvas>` under an SVG overlay holding all text, hit targets and focus rings (INSTRUMENTS §1.11); IK
builds this only if a P0 perf baseline or an S package measures an instrument over budget (otherwise it is not
written: no dead code).

### 4.3 Frames

`sunTheta(e, direction)` = −90° − e (anticlockwise) or −90° + e (clockwise); `countTheta(k, direction)` = −90° ∓
30°·(k − 1). Both live in `model/wheel.ts` beside `wheelTheta` (INSTRUMENTS §1.2 rule) and are re-exported by
`kit/frames.ts`. F4 `timeX(t) = x₀ + W·(t − t₀)/(t₁ − t₀)` and its inverse at full precision. F5
`lonY(λ) = y_ref − k·wrap(λ − λ_ref)` with longitude increasing upward and explicit wrap seams (a strand path breaks
at the seam; no vertical jump segment). Captions per frame are kit constants (`Sky · Meṣa top`, `Sun at top`,
`from Lagna`, …).

### 4.4 Series

Engine series carry value and derivative per sample and `maxErrorDeg` (§5.2). `kit/series.ts` interpolates with cubic
Hermite only between engine samples, unwraps angles by the nearest difference (valid while |rate|·step < 180°, asserted),
and refuses (fails closed with `Withheld`) if `maxErrorDeg > 0.01`. It never extrapolates past the series window.
Fetch window = visible window plus one window on each side; cache per (tab, settings hash, body, window).

### 4.5 Audits and checks

Every instrument registers `window.__verify.instruments[id]` (A7) beside the existing `__chartVerify`, with the
INSTRUMENTS §1.3 fields plus `frameMs` (rolling p95 of scrub frames), `nodes` and `firstPaintMs`. `overlaps`,
`clipped`, `crossings` must be 0. Checks (`kit/checks.ts`) run on engine output **before** drawing; a failure renders
`Withheld` with the check's text and leaves the companion untouched.

### 4.6 T-FAIL without a fault hook

Each instrument's vitest suite computes the reference chart with the engine, corrupts one field per named check
(`structuredClone` then e.g. `sav[3] -= 2`, drop a kakṣyā mark, shift a boundary by 1 day, set `maxErrorDeg = 0.02`),
renders with `renderToStaticMarkup`, and asserts: the drawing's root is absent, `Withheld` names the check and the
numbers, and the companion markup is present and unchanged. Nothing test-only ships.

### 4.7 Motion

- Tokens (A2): `--dur-shift: 320ms; --dur-morph: 480ms; --dur-explain: 480ms;` added to `tokens.css`, and the
  reduced-motion rule (lines 204–208) extended to set them to `0ms`.
- `kit/motion.ts` reads durations from computed style at the start of each tween, so `display.a11y.reducedMotion` and
  `prefers-reduced-motion` are one source of truth; a 0 ms duration commits the final frame synchronously.
- MORPH interpolates along exact geometric paths (angles along arcs, never chords); discontinuous quantities snap;
  changed labels cross-fade with `--dur-fast`. SHIFT moves one `<g>` only. REVEAL is CSS opacity only
  (`--dur-fast` in, `--dur-quick` out). DERIVE is user-advanced; under reduced motion the steps stay discrete.
- Every tween is interruptible: a new input retargets from the current frame.
- T-MOTION: `*.motion.mjs` steps install Playwright `page.clock` (which fakes `requestAnimationFrame` and
  `performance.now`), so they run after `dashasClock`; they capture frame strips at 0/25/50/75/100 % of every
  MORPH/SHIFT and compare the last to a cold render (same DOM serialisation, then pixel equality). CSS REVEALs are
  checked by seeking `document.getAnimations()`.

### 4.8 Selection, instant and tolerance (A6)

- **Focus object**: the existing `ChartTab.selection` (graha or bhāva) and `ChartTab.period`, through the workspace's
  existing setters. Instruments read and write them; they never add a second selection.
- **View instant** (I5, §9.1: one time control, the time bar's instant): `kit/bus.ts` holds `instant: JdUt | 'now'`
  per tab (keyed by the tab id carried in `idPrefix`), held to the transit chart's span, [1800-02-01 00:00:00,
  2399-12-01 00:00:00) UT, read to the millisecond, inside `setInstant`, which leaves the instant where it was for any
  other number and returns false, while the kit's status item announces the range message once and the writer adds none
  (SCOPE C90; IR-SU Request 14), shared by Transit, Pañcāṅga, Strength's Gati dial and the
  Aṣṭakavarga transit markers. When not now, the **time bar** shows `at <date time> · Now N` beside the MD/AD/PD
  chain (a request to the time bar's owner, §8); `N` returns to now. Instrument headers carry only their own event
  steppers (`Station [ ]`), never an `InstantChip`. It never crosses tabs. When the deferred app-wide time cursor
  ships, the bus field becomes it with no instrument change.
- **Tolerance**: U = `ChartResult.sensitivity.uncertaintySec`, read-only for every instrument except the Sandhi
  ladder, which is the only place a trial offset exists (`bus.trialOffsetMs`).

### 4.9 Keys

Instrument keys are element bindings (`handler: 'element'`) in one new keymap scope `instrument` (S2 adds the rows so
the shortcuts sheet lists them and `findDuplicates` stays clean; §8). `kit/keys.ts` gives each instrument one Tab stop,
roving focus inside it, `preventDefault` on handled keys (so the shell ignores them), and D29 gating of single-letter
keys through the existing `singleKeys` state.

### 4.10 Tokens and CSS

`tokens.css` gains A2 (motion), A3 `--link-solid: light-dark(#434D61, #A9B3C7)`, A4 `--link-tint: light-dark(#B9C2D2,
#3A4560)`, A5 `--strata-fill: light-dark(#DDE3EC, #1A2234)`. `tokens.test.ts` asserts the contrast figures INSTRUMENTS
§1.13 states. `instruments.css` holds only kit classes; each instrument's rules go into its host view sheet scoped
`.view-<v>`; `css-scope.test.ts` adds `instruments.css` to `U1_SHEETS`.

### 4.11 Kit tests (`test/ui/instruments/kit/*.test.ts`)

- frames: `sunTheta`/`countTheta` against hand values for both directions; `timeXInv(timeX(t)) − t` < 1 ms at a
  120-year span with 8-decimal rounding; F5 wrap seams split paths.
- series: Hermite error < 0.01° against the engine at 500 random instants (Sun, Moon, Jupiter, Rāhu); refuses
  `maxErrorDeg > 0.01`; no extrapolation.
- ring, lanes, pack1d: no overlaps ≥ 1 px; leaders end 2 px short; third rung and midline triggers.
- audit: a planted overlap, clip and crossing are each counted.
- motion: with durations forced to 0 the final frame is committed synchronously; a retarget mid-tween starts from the
  current frame; final frame equals cold layout.
- bus: two tabs keep separate instants; `N` restores `'now'`. Each instrument's segment, X, reference, zoom, window
  and mode survive a view switch and a tab switch in their own tab, never cross tabs, and a new tab opens at the
  defaults (R-Q).

Added by the closing pass (2026-12-09, R-K, R-Q; each from a prototype owner's request or the closing critique, §9.2):

- unknown time (R-K): for the reference chart with the time unknown, `kit/format.ts` gives every graha's longitude
  as its day path or range from `unknownTime.arcs`, never one value, and its motion as `undetermined` wherever the
  day changes it (SCOPE C15's one rule, `planetFacts.cellVaries`; IK.md §9); every kit primitive that places a graha
  (ring, lanes, frames) lays out a graha that moves 1′ or more over the day as a range (two edges and the band
  between, or an arc; a drawing's threshold, IK.md §9); a planted noon value of every graha's position forms, and of
  its motion wherever the day changes it, fails the kit's T-STATE scan in each format (D°MM′, D°MM′SS″, degrees and
  minutes in words). The prototype kit's `grahaTable` and companion speech fail this (critic P1-1, §9.2).
- frames: T-ANG and T-TIME read every built-in frame (F1–F6) from the drawn geometry; a frame's own check never stands
  in for that reading, and the counts are kept per frame (the prototype kit's round-3 fix, §9.2).
- measure: every fit function (the caption and rule-line fit ladders) measures in the same fractional pixels as the
  clipped audit, so a text the fit accepts never clips (09's `fitCaption` measured whole pixels, and its captions
  clipped at 1390 and 1394 px); widths are measured after `document.fonts.ready` and again on `loadingdone`.
- contrast: the kit's hatch pattern (`--hatch`, used by 09's veto hatch) is checked as a stroke against INSTRUMENTS
  §1.13 (the prototype's `#k-hatch` was too faint; 01).
- focus: after a bus event the kit restores focus only when it was inside that instrument before the event (the
  prototype's `restoreFocus` re-focused the last hit whenever the focus was on `<body>`; 05 and 07 worked around it).
- grid bounds: every boundary the engine gives is checked against its integer arc-minute or arc-second grid, printed or
  not (the prototype gate checked printed spans only, so a single boundary printed one unit low was caught only by
  the source lint; critic P3-6).

Added by spec round 3 (2026-12-09, R-R):

- prefetch and pending state (R-R): the prefetcher issues each registered slow request once per chart and settings
  when the chart opens, one at a time, only while no view request waits, and only to engine host B (§5.1), so a
  prefetch never delays a cold request on host A (a host B request of a view, such as S14's ledger, goes before every
  queued prefetch, and a prefetch already running there finishes first); never a 120-year call; a view's request for a
  key the prefetcher has in flight is coalesced with it, never sent twice; `PendingSeries` holds its area at the final
  size (the boxes of every other mark and text are equal before and after the series lands), draws nothing inside it
  and no spinner, and sets the readout's (or the caption's) and the spoken list's `<series>: computing` words; a series
  that reads two requests stays a `PendingSeries` while either is unresolved and never draws a part of itself (a
  planted reply to one of them leaves it pending); a planted slow reply leaves the instrument's other series painted
  within the 150 ms.
- registration (R-R): each host view's module registers its function at load, not on mount, so a view never mounted
  is prefetched: with a chart open and a registered view never shown, its slow requests are issued and cached, and its
  first switch paints whole from the cache; a change of the tab state a function reads (a window, a mode, a day, a
  scope, an instant) calls it again and prefetches the new keys; a function's requests never cross tabs.

### 4.12 e2e helpers (`test/e2e/lib/instruments.mjs`)

`angleOf(path)` parses SVG geometry (not `data-*`) for T-ANG; `timeOf(x)` inverts F4 for T-TIME;
`countMarks(id, kind)`; `eqCompanion(instr, companion, map)` for T-EQ; `auditInstrument(id)` reads the registry at
1440 and 1280 in light and dark; `frameStrip(id, action)`; `a11yTabStops(id)`; `perf(id)` (at 1440 and 1280: first
paint as the p95 of 20 cold mounts, a new window each; scrub as the p95 frame time over 120 key steps; MORPH as the
p95 frame time over every frame of the transition; each the median of 3 runs; node count);
`traditionManifest(capture|assert)`; `linkBothWays(instrSel, companionSel)`; `idle(id)`. Every instrument step also
calls `verifyNoDevStrings`.

Added by the closing pass (2026-12-09, R-K, R-Q):

- `auditInstrument` measures only after `document.fonts.ready` resolves after the data-ready mark (03), and also runs
  after a switch to another view and back (03: a stale layout after a switch).
- the focus sweep reads each step's ring two animation frames after its key, from a capture taken for that step,
  never one taken before the key (the stale-capture flake of 04 and 08).
- `noNoonValues(id)` (R-K): with the time unknown, scans the instrument, its companion, its inspector rows, its spoken
  list and Copy as text for a single value of every graha's position forms, and of its motion wherever the day
  changes it (SCOPE C15; IK.md §9), in any format, and fails on one.
- state coverage: every view, segment and mode a package declares (01's Year scope and Sun frame, 03's Strands view,
  05's opened Field card, 10's Transit mode) is audited under `labels=hi`, an unknown time, a polar place and reduced
  motion, and measured by `perf(id)`, not only the default (the prototype gate loaded each mode 4 times with none of
  these; critic P3-8).
- a host view with no instrument card on screen (Vargas Matrix, 04) is loaded by its host step with its own checks
  and is named as waived from the instrument audits in the instrument step, never skipped silently (the prototype
  gate loaded 04's Matrix 0 times).
- `perf(id)` records the 1-minute load average and the Electron process count beside each result and takes the
  first-paint mark before the instrument's own audits run; `viewSwitch(id)` measures the cold view switch of §6 at
  1440 and 1280 (R-R): the p95 of 20 switches, each with the prefetcher off and the cache empty, from the key press to
  the paint is ≤ 150 ms with each named exception's pending state inside it; no box of another mark or text moves when
  an exception's series lands; and each exception's series lands within its figure, timed from the view's first
  request. A second run of 20 switches, each with another view's prefetch running on engine host B when the key is
  pressed (the cache empty for the view switched to), holds the same p95 ≤ 150 ms: a prefetch never delays a cold
  request on host A (§4.1). `idle(id)` (T-IDLE) starts its 3 s once the last named exception's series has landed.
- the audits also run at the reduced heights 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800 (the 06 items asked for
  all four: a card whose body scrolls is audited, walked by T-A11Y and probe-dragged at each).
- `axTree(id)`: the instrument's accessibility subtree (names, roles, values, live announcements), which IQ's VoiceOver
  pass (§7.1) compares with what VoiceOver reads.

---

## 5. Engine contracts (IC) and request packages (IR-*)

### 5.1 IC: what lands in the contracts window

IC declares every request and field of §5.3 with the exact names below; adds IPC channels, validators, host routing
(with the prefetch route of R-R: a request IK's prefetcher issues goes to engine host B, the background host of
`src/main/engineHost.ts`, whatever its channel's `CHANNEL_ROLE` in `src/engine-host/protocol.ts`, so a prefetch never
delays a cold request on host A; §4.1), preload and renderer API methods, mocks, the `notImplemented` stubs, dump-key
registration (TS and oracle) with empty unit files, bench cases, and the `'bhavesha'` value of
`display.ui.overviewSlot2`. It **implements BT6** fully (it is
a one-line composition change in `chart.ts` and is needed by S12's 2A-2 base). Behaviour of every existing channel is
unchanged; the 500-case cross-check stays at 0 mismatches. Its spec delta is `docs/spec/redesign/IC.md`.

**BT6 (port addition, §9 R5).** `ChartRequestOpts.trialOffsetMs?: number` (in `src/shared/types/ipc.ts`). The
engine computes the chart at the recorded instant plus the offset in milliseconds, with every other input unchanged;
`ChartResult.meta` echoes it. Needed because `ChartInput` holds whole seconds while flip instants are on a 1 ms grid:
the Sandhi slots must show exactly what the ladder rows show at the probe (T-EQ). Oracle: `dump.py` honours the same
option; cross-check at ±1 ms around 20 known flips.

### 5.2 Shared conventions

```ts
// src/shared/types/instruments.ts (IC)
import type { JdUt, PlanetId, AyanamsaMode, CalcSettings, ChartInput, Place, VargaKey } from './…'

/** Half-open [start, end) in JD UT. */
export interface Span { start: JdUt; end: JdUt }

/** Uniform samples; angles in degrees, rates in degrees per day. */
export interface LonPatch { t0: JdUt; stepDays: number; n: number; lon: number[]; speed: number[] }
export interface ElongPatch { t0: JdUt; stepDays: number; n: number; e: number[]; eRate: number[] } // e in [−180, 180)

export interface BodySeries { body: PlanetId; patches: LonPatch[]; maxErrorDeg: number }
/** SU2: the sense of a graha's leg over the series window (IR-SU §4.1, SCOPE C3, C29): `'east'` where the
 *  geocentric elongation rate is positive, `'west'` where it is not; `atStart` at `start`, and at each greatest
 *  elongation in longitude inside (start, end) a turn with the sense from then on (only Mercury and Venus turn). */
export interface ElongSense { atStart: 'east' | 'west'; turns: { jdUt: JdUt; sense: 'east' | 'west' }[] }
/** `sense`: the Moon, Mars, Mercury, Jupiter, Venus and Saturn; null for Rāhu and Ketu. */
export interface ElongationSeries { body: PlanetId; patches: ElongPatch[]; maxErrorDeg: number; sense: ElongSense | null }

export interface SeriesBasis { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; topocentric: boolean }
```

Every request extends `CoalescedRequest`; chart-scoped requests take `{input: ChartInput, settings: CalcSettings}`
(INSTRUMENTS' "chartId"), exactly like `TransitLedgerRequest`. Every record that states a rule carries `source:
string` (spec section or classical reference) for the rule line. `maxErrorDeg ≤ 0.01` is asserted by the engine's
own test before return.

### 5.3 Requests, owners, files, oracle cross-checks

| Id | Pkg | Engine file(s) | Oracle (+O) | Cross-check and external vector |
|---|---|---|---|---|
| GO4 (+SU2) | IR-SKY | `src/engine/series.ts` (new) | `oracle/py/series.py` | Hermite max error vs direct SE positions at 2,000 random instants ≤ `maxErrorDeg` ≤ 0.01°; positions vs `test/fixtures/jpl-de440.json`; topocentric on/off; Ketu = Rāhu + 180° ≤ 1e-9° |
| PA1 | IR-SKY | `src/engine/series.ts` | `series.py` | as GO4 in the **calendar** basis (`calendarAyanamsa`); phase vs `bodies.Mo.phase` at sample instants ≤ `maxErrorPhase` |
| GO6 | IR-SKY | `src/shared/astro/houseFrom.ts` (new); migrate `engine/math.ts`, `engine/functional.ts`, `engine/yogas/facts.ts`, `src/shared/astro/gochara.ts` to it | oracle's own count (already independent) | all 144 (sign, ref) pairs; 500-case cross-check unchanged (behaviour-neutral migration) |
| DA4 | IR-SKY | `src/shared/astro/houseFrom.ts` | same | 144 pairs; `bFromA + aFromB = 14` except equal signs (1, 1) |
| PA2 + PA4 | IR-PA | `src/engine/panchangaCycle.ts` (new) | `oracle/py/panchanga_cycle.py` | element spans equal `dayPanchanga` spans within 1 s; kṣaya/vṛddhi vs a published almanac 2025–2027 at Delhi and London, 0 mismatches, each comparison naming its sunrise convention (R-J): a Drik-style almanac only under `upperLimbRefracted` and with its nakṣatra and yoga cells at ayanāṃśa Lahiri (Drik's), recorded with the vector, the oracle twin under the default `hinduGeometric`; the Chennai vector below under all three definitions; karaṇa names under both `fixedOrder` values; 8 Viṣṭi in 60 |
| PA5 | IR-PA | `src/engine/panchanga.ts` | `oracle/py/panchanga.py` | `yogaVriddhi` vs almanac 2025–2027 (same set, same convention rule, R-J) |
| PA3 | IR-PA3 | `src/engine/calendarYear.ts` (new) | `oracle/py/calendar_year.py` | 2026 Delhi Lahiri: Adhika Jyeṣṭha, new moon 4.48 h before Mithuna saṃkrānti (10.7′); under Raman, Yukteshwar, True Puṣya: Adhika Āṣāḍha; one kṣaya-month year from the literature |
| GO1 | IR-GO | `src/engine/transitSpans.ts` (new) | `oracle/py/transit_spans.py` | span ends equal `transitLedger` crossings within 1 s; 120 y of Ma Ju Sa Ra Ke < 500 ms (bench); retrograde exits and re-entries separate |
| GO2 | IR-GO | `transitSpans.ts` | `transit_spans.py` | aspect sets Ju 5/7/9, Sa 3/7/10 whole sign; tagged `modern` with source K. N. Rao |
| GO3 | IR-GO | `src/shared/astro/doubleTransit.ts` (new), called by `transitSpans.ts` | `transit_spans.py` (independent) | span equality on 20 charts × 2 variants; tagged `unverified` |
| GO5 | IR-GO | `transitSpans.ts` | `transit_spans.py` | contact instants within 1 s of the oracle; pass numbers on a known triple-pass (Saturn over a natal point near a station) and the true node's longer runs (IR-GO V-GO5-06) |
| SU1 | IR-SU | `src/engine/synodic.ts` (new) | `oracle/py/synodic.py` | conjunctions and oppositions vs a tropical almanac (NAO) within 1 min (elongation is frame-independent); stations vs PAC-NL26 (sidereal: stations depend on the frame) with the transits §10 tolerances; greatest elongations in longitude derived from PAC-NL26 (almanacs print the angular one; IR-SU §0.3, §7.7); asta entry/exit vs `dignity.combustion` flips within 1 s, for geocentric settings and the longitude measure |
| SU3 | IR-SU | `src/engine/dignity.ts` | `oracle/py/dignity.py` | orbs per graha equal settings `core.combustion.orbs` / `saturnOrb` / `useRetrogradeOrbs` for every variant in the sweep |
| OV1 + OV2 | IR-OV | `src/engine/bhavesha.ts` (new); `chart.ts` composition (seam by IC) | `oracle/py/bhavesha.py` | the lordship entries the authors of nine printed charts state, marked per house (IR-OV §8.1), and `houses[].lord` equal to the derived lords on the 500-case cross-check; no complete published lordship table could be read without downloading (IR-OV §10 Q7; ruling C4); OV2 property tests (every house reaches exactly one terminal; terminals are fixed points or cycles; basins partition 1–12); reference chart reads `Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2`; `exchanges` equal the `parivartana.*` yoga items; the same tests with the Moon as reference on an unknown-time chart whose signs all hold over the day (R-N) |
| DA1 | IR-DA | `src/engine/bhavaLinks.ts` (new) | `oracle/py/bhava_links.py` | per-lord booleans vs the published claims of four printed charts (Raman Charts 10, 11, 20; Santhanam's note to BPHS 36.5–6), marked per entry, and derived vectors with their working, both references (IR-DA §8.1–§8.2); full and partial dṛṣṭi equal `dignity.grahaAspects` |
| DA2 | IR-DA | `src/engine/dasha/window.ts` (new) | `oracle/py/dasha_window.py` | dual computation: recompute the tree at ±U and on both sides of every edge in the window, and compare each counterpart's start (same MD cycle and key path) with the shift within 1 s (IR-DA §3.7) |
| DA3 | IR-DA | `dasha/window.ts` | `dasha_window.py` | equals the union of `expandDasha` calls for the same window; 120 y depth 3 ≤ 500 ms |
| YO1–YO3 | IR-YO | `src/engine/yogas/{catalog,dsl,facts,index}.ts`, `yogas/figures.ts` (new) | `oracle/py/yogas.py` | refs and labels for the yogas in B. V. Raman, *Three Hundred Important Combinations*, on 5 charts; every condition has refs; `yogas-ext` dump extended |
| BT1 | IR-BT | `src/engine/sensitivityWindow.ts` (new) | `oracle/py/sensitivity.py` | every flip re-derived by recompute at flip ± 1 ms; equals `sensitivity.facts` inside ±U |
| BT2 | IR-BT | `src/engine/sensitivity.ts` | `sensitivity.py` | D60 part names vs `SHASHTIAMSA_NAMES` at each flip |
| BT5 | IR-BT | `sensitivityWindow.ts` | `sensitivity.py` | DST transition, LMT-era and Irish DMT vectors; equals `SensitivityChange.wallMs` at every change |
| VA1 | IR-BT | `src/engine/sensitivity.ts` | `sensitivity.py` | per varga and graha, recompute at ±U and at each reported change ± 1 ms |
| VA2 | IR-BT | `src/engine/unknownTime.ts` (the Viṃśopaka walk) | `oracle/py/unknown_time.py` | dual computation: each `score` and `vishwa` low and high equal the extremes of a direct `vimshopakaForPlanet` recompute at 30 s steps over `unknownTime.window` and at every piece and cell edge ± 1 ms, and `grades` equal the grades of those scores; a score whose `vargas.vimshopaka.<S>.<P>` key is not listed has `lo = hi`; Chennai 1980-03-15 and 1980-03-16 with an unknown time (the unknown-time spec's vectors), all four schemes |
| JA1 | IR-JA | `src/engine/karakaStability.ts` (new) | `oracle/py/karaka_stability.py` | recompute ranks either side of each event (± `epsMs`); golden instant JD 2416075.28631 shows the near-tie as the engine flags it: no `KARAKA_TIE` at t₀ (the Moon 66″ behind Rāhu) and the AK change at +115 841 ms (IR-JA §11 Q16, JA1-D-02) |
| JA2 | IR-JA | `karakaStability.ts` | `karaka_stability.py` | interval ends by recompute at ±U |
| JA3 | IR-JA | `src/engine/jaimini.ts` | `oracle/py/jaimini.py` | alternates equal a full recompute under the other scheme |
| JA4 | IR-JA | `karakaStability.ts` | `karaka_stability.py` | holders and change instants by recompute either side of each change (± `epsMs`) over `unknownTime.window`; each advancement range equals the extremes of a recompute at 30 s steps and at every change; the stretches tile the window; one holder per rank all day exactly where the engine's `karakas` key is not listed (Chennai 1980-03-16 with an unknown time) |
| AV1 | IR-AV | `src/engine/kakshyaNext.ts` (new) | `oracle/py/strength.py` (AV part) | next entry within 1 s of the oracle; lord gave a bindu per `prastara` |
| AV2 | IR-AV | `src/engine/ashtakavarga.ts` | `strength.py` | branch per sign reproduces `trikona` and `ekadhipatya` |
| AV3 | IR-AV | `ashtakavarga.ts` | `strength.py` | identity test: offsets rotated by each contributor's natal sign reproduce `prastara` exactly, under all three `bavVariant` values |
| AV4 | IR-AV | `ashtakavarga.ts` | — | citation string present and names the classical source |
| AV6 | IR-AV | `src/engine/unknownTime.ts` | `oracle/py/unknown_time.py` | soundness: a contributor whose key is absent gives the same `prastara` column at 30 s steps over the window; completeness: each listed graha's sign changes in the window; `As` listed iff the Lagna takes two signs over the window (none listed in Guam's 2-s date-line sliver, AV6-GUAM); the reference chart with an unknown time lists the contributor `As` only (and its 84 cells), Chennai 1980-03-16 the contributors `As` and `Mo`; per cell (IR-AV §6.5): a cell is listed iff its bindu takes both values at 30-s steps, and `prastara.<C>` iff one of its cells is; Chennai 1980-03-16 lists 50 of the Moon's cells and not `prastara.Su.Mo.8` |

**Sunrise convention vector (R-J).** At Chennai, the reference place, the new moon of 2026-12-09 falls at 06:21:51 IST
(JD_UT 2461383.536008808, the engine's at the app's ΔT; at pyswisseph's built-in ΔT, which IR-PA §6.1's derived
records use, it is 0.33 s later: JD_UT 2461383.536012636, 06:21:51.49 IST). Amāvāsyā began at 04:13:04 IST on
2026-12-08, so it holds that day's sunrise under all three definitions (06:22:52 `hinduGeometric`, 06:20:22
`discCentreRefracted`, 06:19:10 `upperLimbRefracted`, IST). The engine's default `hinduGeometric` sunrise of
2026-12-09 (disc centre, no refraction) is 94.6 s after the new moon, so Amāvāsyā holds one sunrise and is not vṛddhi.
`discCentreRefracted` is 55.1 s before it and `upperLimbRefracted` (the PAC-table sunrise a Drik-style almanac uses)
127.7 s before it, so under either refracted definition Amāvāsyā holds both sunrises and is vṛddhi. An almanac
comparison that does not name its convention therefore mismatches at the reference place itself. Drik's nakṣatra and
yoga cells are compared at ayanāṃśa Lahiri (Drik's), recorded with the vector. IR-PA tests this vector under all three
settings; S15's readout words follow `sunriseDefinition` (§6.7, unit tests). Evidence:
`$EV/inst3/critic3/sr-chennai-20261209.txt` and `sr.py` (`$EV`: §6); Amāvāsyā's start and the 2026-12-08 sunrises,
with the new moon bisected again at the app's ΔT (0.33 s from the instant at pyswisseph's built-in ΔT):
`$EV/inst4/sr/sr-chennai-20261208-09.txt` and its `sr.py`.

New dump keys (registered by IC, filled by the IR owner): `series-ext`, `panchanga-cycle-ext`, `calendar-year-ext`,
`transit-spans-ext`, `synodic-ext`, `bhavesha-ext`, `bhava-links-ext`, `dasha-window-ext`, `sensitivity-window-ext`,
`karaka-stability-ext`, `av-trace-ext`. `yogas-ext` and `graha-ext` gain fields. EXT_KEYS order in
`dump_registry.py` mirrors `DUMP_EXT_KEYS`. Every IR package writes its spec delta first (`docs/spec/<unit>.md` owned
section, or `docs/spec/redesign/IR-<id>.md` where no section owner exists) and records at least one external vector.

### 5.4 Exact contracts

The block below is IC §4's, verbatim (`src/shared/types/instruments.ts` declares it, comments included; the comments
that state an IR package's rule are that package's words, IC §18.17). Where the two differ, IC §4 and the types file
win, and this copy is brought in line.

```ts
// GO4 (+SU2) — IPC 'jyotish:transitSeries'
export interface TransitSeriesRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; startJdUt: JdUt; endJdUt: JdUt
  /** SU2: also return elongation-from-Sun samples for these bodies. Under an unknown birth time T1-10 asks over
   *  [unknownTime.window.start, unknownTime.window.end]; its capsule spans the day range of e, IR-SKY §3.9: the range
   *  of the interpolant over the window, widened by maxErrorDeg (R-U). */
  elongation?: boolean
}
export interface TransitSeries {
  start: JdUt; end: JdUt; basis: SeriesBasis
  series: BodySeries[]
  elongation: ElongationSeries[] | null
}

// PA1 — 'jyotish:sunMoonSeries' (calendar basis)
export interface SunMoonSeriesRequest extends CoalescedRequest { place: Place; settings: CalcSettings; startJdUt: JdUt; endJdUt: JdUt }
export interface SunMoonPatch {
  t0: JdUt; stepDays: number; n: number
  sunLon: number[]; sunSpeed: number[]; moonLon: number[]; moonSpeed: number[]
  elong: number[]; elongRate: number[]          // (λ☾ − λ☉) mod 360
  yogaSum: number[]; yogaRate: number[]         // (λ☉ + λ☾) mod 360
  phaseK: number[]; phaseKRate: number[]        // illuminated fraction, per day
}
export interface SunMoonSeries {
  start: JdUt; end: JdUt; calendarAyanamsa: AyanamsaMode; topocentric: boolean
  patches: SunMoonPatch[]; maxErrorDeg: number; maxErrorPhase: number
}

// PA2 + PA4 — 'jyotish:panchangaCycle'
export interface PanchangaCycleRequest extends CoalescedRequest { place: Place; settings: CalcSettings; jdUt: JdUt }
export interface CycleElement { index: number; start: JdUt; end: JdUt; sunrises: JdUt[]; kshaya: boolean; vriddhi: boolean }
export interface CycleRecord {
  start: JdUt; end: JdUt
  // false: a Vedic day meeting [start, end) lacks a sunrise or a next sunrise (IR-PA §2.6); every kshaya and vriddhi is
  // then false
  classified: boolean
  elements: CycleElement[]
}
export interface CycleSunrise {
  jdUt: JdUt
  // the date of the Vedic day this sunrise starts (astro-core §6.4.1 G1); near the polar circles it can be the civil
  // date after the sunrise's own (IR-PA §2.4)
  date: string
  elong: number; moonLon: number; yogaSum: number // calendar basis, at the sunrise
  udaya: { tithi: number; nakshatra: number; yoga: number }
  nearBoundary: string[]                          // same vocabulary as DayPanchanga.flags.nearBoundary
}
export interface PanchangaCycle {
  jdUt: JdUt; calendarAyanamsa: AyanamsaMode; sunriseDefinition: SunriseDefinition
  polarUndefined: boolean                         // some record is not classified (IR-PA §2.6)
  tithi: CycleRecord; nakshatra: CycleRecord; yoga: CycleRecord
  sunrises: CycleSunrise[]                        // every sunrise from the earliest cycle start to the latest end
  newMoons: [JdUt, JdUt]                          // the lunation containing jdUt
  karana: {                                       // PA4: names under panchanga.karana.fixedOrder; the UI never derives one
    fixedOrder: PanchangaSettings['karana']['fixedOrder']
    names: KaranaName[]                           // 60
    vishti: boolean[]                             // 60, exactly 8 true
    fixed: boolean[]                              // 60
  }
}

// PA5 — field
interface DayPanchanga { yogaVriddhi: boolean }   // like tithiVriddhi, nakshatraVriddhi

// PA3 — 'jyotish:calendarYear'
export interface CalendarYearRequest extends CoalescedRequest { place: Place; settings: CalcSettings; year: number } // Caitra of `year`
export interface CalendarMonth extends MasaInfo { start: JdUt; end: JdUt; kshayaFollows: boolean }
export interface CalendarYear {
  start: JdUt; end: JdUt; calendarAyanamsa: AyanamsaMode
  months: CalendarMonth[]
  sankrantis: { jdUt: JdUt; sign: number }[]
  margins: { newMoonJdUt: JdUt; sankrantiJdUt: JdUt; sign: number; hours: number; arcmin: number }[]
  sun: BodySeries
  source: string
}

// GO1 — 'jyotish:transitSignSpans'
export interface TransitSignSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; startJdUt: JdUt; endJdUt: JdUt
}
export interface SignSpan extends Span { sign: number; enteredBy: 'direct' | 'retrograde' | 'open'; leftBy: 'direct' | 'retrograde' | 'open' }
export interface TransitSignSpans { start: JdUt; end: JdUt; basis: SeriesBasis; spans: { body: PlanetId; signs: SignSpan[]; vakra: Span[] }[] }

// GO2 — 'jyotish:gocaraAspectSpans'
export interface GocaraAspectSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; body: 'Ju' | 'Sa'; targetSign: number; startJdUt: JdUt; endJdUt: JdUt
}
export interface GocaraAspectSpans {
  body: 'Ju' | 'Sa'; targetSign: number
  occupy: Span[]; aspect: (Span & { nth: 3 | 5 | 7 | 9 | 10 })[]
  tag: 'modern'; source: string
}

// GO3 — 'jyotish:doubleTransitSpans' (engine calls src/shared/astro/doubleTransit.ts)
export interface DoubleTransitSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; x: number; reference: 'lagna' | 'moon'
  variant: 'x' | 'xOrLordSign'; startJdUt: JdUt; endJdUt: JdUt
}
export interface DoubleTransitSpans { spans: Span[]; variant: 'x' | 'xOrLordSign'; unverified: true; source: string }

// GO5 — 'jyotish:transitContacts'
export interface TransitContactsRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; natalPoints: (PlanetId | 'As')[]
  startJdUt: JdUt; endJdUt: JdUt
}
export interface TransitContact {
  body: PlanetId; point: PlanetId | 'As'; pointLon: number; jdUt: JdUt
  motion: 'direct' | 'retrograde'
  /** Position in the run of alternating contacts (IR-GO §5.2): 1, 2, 3 for Ma–Sa under geocentric positions; the true node up to 9 (IR-GO §5.3). */
  pass: number
}
export interface TransitContacts { contacts: TransitContact[] }

// GO6 and DA4 — src/shared/astro/houseFrom.ts (pure; the engine uses the same functions)
export function houseFrom(sign: number, refSign: number): number            // inclusive, 1…12
export function lordRelation(aSign: number, bSign: number): { bFromA: number; aFromB: number }

// SU1 — 'jyotish:synodicCycle'
// Under an unknown birth time T1-10 asks at unknownTime.window.start, and again at window.end where the reply's `end`
// falls inside the window; its stationRetro, stationDirect, asta and udaya events inside the window are T1-10's C / R
// change times (R-U). Its maxElongEast and maxElongWest events inside the window are T1-10's lane and chevron change
// times for Mercury and Venus (IR-SU §4 item 4).
export interface SynodicCycleRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; body: PlanetId; jdUt: JdUt }
export interface SynodicLeg { leg: 'far' | 'near' | null; t0: JdUt; t1: JdUt; e0: number; e1: number; sweep: number; sense: 'east' | 'west' }
export interface SynodicEvent {
  id: string; jdUt: JdUt; e: number; lon: number
  kind: 'conjSup' | 'conjInf' | 'conj' | 'opposition' | 'stationRetro' | 'stationDirect'
      | 'asta' | 'udaya' | 'maxElongEast' | 'maxElongWest'
}
export interface SynodicArc { kind: 'asta' | 'vakra'; t0: JdUt; t1: JdUt; e0: number; e1: number; clipStart: boolean; clipEnd: boolean }
export interface SynodicCycle { body: PlanetId; start: JdUt; end: JdUt; legs: SynodicLeg[]; events: SynodicEvent[]; arcs: SynodicArc[]; legAt: 'far' | 'near' | null; source: string }

// SU3 — field
interface CombustionInfo { orbs: { direct: number; retrograde: number } | null }  // in `measure`; equal when useRetrogradeOrbs is off; null for Su, Ra, Ke

// OV1 + OV2 — ChartResult field (computed with the chart; cheap)
export interface BhaveshaHouse {
  h: number; sign: number; lord: PlanetId; lordHouse: number; countFromHouse: number
  ownHouse: boolean; dusthanaFrom: 6 | 8 | 12 | null; occupants: PlanetId[]
}
export interface BhaveshaResult {
  reference: 'lagna' | 'moon'   // 'moon': time unknown and every sign holds over the day (R-N)
  houses: BhaveshaHouse[]                                     // 12
  cycles: {
    // members from the smallest house in the map's direction; sorted by first member (IR-OV §3.3)
    terminals: { members: number[]; kind: 'own' | 'exchange' | 'cycle'; basin: number[] }[]
    terminalOf: number[]                                      // index h − 1 → terminal index
    // per house h (index h − 1): h, f(h), … up to and including the first repeated house (IR-OV §3.2)
    paths: number[][]
  }
  // one per terminal of kind 'exchange', a < b; yogaKey the chart's `parivartana:X-Y` item key, null only without
  // `yogas` (IR-OV §3.4)
  exchanges: { a: number; b: number; yogaKey: string | null }[]
  source: string
}
interface ChartResult { bhavesha?: BhaveshaResult }

// DA1 — 'jyotish:bhavaLinks'
export interface BhavaLinksRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; reference: 'lagna' | 'moon' }
export interface BhavaLinkLord {
  rules: boolean; occupies: boolean; nodeWithLord: boolean
  aspects: boolean; conjunctLx: boolean; aspectsLx: boolean
  rulesDusthanaFromX: 6 | 8 | 12 | null
  reasons: (
    | { kind: 'rules' | 'occupies' | 'nodeWithLord' | 'aspects' | 'conjunctLx' | 'aspectsLx'; text: string; source: string }
    // the rail's mark (IR-DA §5, ruling C5): 'excepted' (BPHS 34.2–7's 8th-lord exceptions), 'disputed' (IR-DA §10
    // Q3: lordship alone, or a 6th or 12th lord in the bhāva that also rules a koṇa from it), null otherwise; the
    // renderer reads it and never parses `source`
    | { kind: 'dusthana'; text: string; source: string; qualifier: 'excepted' | 'disputed' | null }
  )[]
  indirect: { via: PlanetId; kind: string; source: string }[]   // [] until a sourced rule (IR-DA §10 Q5)
}
export interface BhavaLinkX {
  x: number; sign: number; lord: PlanetId; lordSign: number; lordHouse: number; houseFromLagna: number
  occupants: PlanetId[]; fullDrishti: PlanetId[]; partialDrishti: PlanetId[]; sav: number
  matterVarga: { varga: VargaKey; refSign: number; xSign: number; lord: PlanetId; lordSign: number; house: number; source: string } | null
  // only the grahas with a link, CANON order; undefined = no link (IR-DA §2.3)
  lords: Partial<Record<PlanetId, BhavaLinkLord>>
}
export interface BhavaLinks {
  reference: 'lagna' | 'moon'; houses: BhavaLinkX[]
  coLordVariant: string                             // always 'parashariSingle' (IR-DA §2.1)
  source: string
}
// The bhāva kāraka (BPHS 32.31–34) is added only with a sourced table and external vector (§9 R11).

// DA2 — 'jyotish:dashaBoundaryEnvelope'
export interface DashaBoundaryEnvelopeRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; system: DashaSystem; uncertaintySec: number
  depth: 1 | 2 | 3; startJdUt: JdUt; endJdUt: JdUt
}
export interface DashaBoundaryEnvelope {
  system: DashaSystem; uncertaintySec: number
  boundaries: {
    path: number[]                                  // 0-based: the MD's index in `periods`, then child indices (IR-DA §3.2)
    level: number; jdUt: JdUt
    // the least and greatest shift over every integer ms of [−U, U]; ≤ 0 and ≥ 0; the hull of `pieces`, not itself a
    // band when there are several (IR-DA §3.4)
    shiftMinusDays: number; shiftPlusDays: number
    // the shift's [min, max] over each stretch of trial instants on which the counterpart does not jump: ascending,
    // disjoint, pieces[0][0] = shiftMinusDays, the last max shiftPlusDays, one piece holds 0; zero is +0 (IR-DA §3.4)
    pieces: [number, number][]
  }[]
  maxDevDays: number
}

// DA3 — 'jyotish:expandDashaWindow' (returns the existing DashaPeriod shape, nested to depth)
export interface ExpandDashaWindowRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; system: DashaSystem; startJdUt: JdUt; endJdUt: JdUt; depth: number
}

// YO1–YO3 — fields on YogaCondition (and on every cancellation and modifier record)
interface YogaCondition {
  refs?: { grahas: PlanetId[]; houses: number[]; signs: number[]; from: PlanetId | 'As' | null; count: number | null; role: string | null; veto: boolean }
  label?: string      // YO3: the condition in words (yogas §2 grammar)
  fact?: string       // YO3: the evaluated fact in words, e.g. 'Jupiter in house 10 from the Moon'
}
interface YogaResultItem { figure?: { template: string } }   // YO2: family template id per catalog id
// S2 R16 (IR-YO §4.4) — fields present exactly when the item's `applicable` is 'undetermined'. valueVaries: true when
// the condition's `fact`, built from the working moment's fact key, differs between two alternatives of the
// unknown-time window (IR-YO §4.4), which includes every change of `value` and is conservative where yogas §4.1's
// alternatives are; with no window, true for every field except the two fields of a null-valued condition and the
// `passVaries` of a test `always`. passVaries and appliesVaries: as valueVaries, for `pass` and for the check's
// `applies`. Decided over the alternatives, never by sampling.
interface YogaCondition { valueVaries?: boolean; passVaries?: boolean }
interface YogaRuleCheck { appliesVaries?: boolean }

// BT1 — 'jyotish:sensitivityWindow'
export interface SensitivityWindowRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; windowSec: number } // ≤ 7200
// facts: the chart's facts; `changes` over (−W, W], null beyond 64; `status` the chart's, relative to U (IR-BT §2.2)
export interface SensitivityWindow { windowSec: number; facts: SensitivityFact[] }
// BT2 — field: on `lagna` and VA1 changes under the varga's default method; absent elsewhere (IR-BT §3.1)
interface SensitivityChange { part?: { fromName: string; toName: string } }
// BT5 — 'jyotish:wallAt'
export interface WallAtRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; ms: number[] } // offsets from t₀
export interface WallAt { wallMs: number[] }   // same function as SensitivityChange.wallMs
// VA1 — field: per charted varga (chart order) and graha (PLANET_IDS), only cells with a change inside (−U, U]; no cap;
// [] at U = 0 (IR-BT §5.1). Never 'As': the Lagna's varga changes are the `lagna` facts.
interface SensitivityResult { vargaCells?: { varga: VargaKey; body: PlanetId; changes: SensitivityChange[] }[] }
// VA2 — field on UnknownTimeResult (unknown birth time only; from the unknown-time Viṃśopaka walk, so no request)
export interface VimshopakaDayRange {
  // n/40, exact (IR-BT §6.1), over unknownTime.window; lo = hi where `vargas.vimshopaka.<S>.<P>` is not listed
  score: { lo: number; hi: number }
  grades: string[]                    // every grade the score takes over the window, in band order
  contributions: { varga: VargaKey; weight: number; vishwa: { lo: number; hi: number } }[]  // the record's order
}
interface UnknownTimeResult { vimshopakaDayRange?: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>> }

// JA1 — 'jyotish:karakaOrderStability'
export interface KarakaOrderStabilityRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; windowSec: number }
export interface KarakaSwapEvent {
  atMs: number; jdUt: JdUt
  kind: 'cross' | 'wrap'                                    // 'wrap' iff a participant changes D1 sign at atMs
  grahas: PlanetId[]                                        // the sign-changers and the pairs whose relation changed, CANON order
  // fromRank, toRank: 0-based slot, the index into karakaNames(scheme); tied grahas share it (IR-JA §2.2)
  moves: { graha: PlanetId; fromRank: number; toRank: number }[]
  tiesStarted: PlanetId[][]; tiesEnded: PlanetId[][]        // CANON-ordered groups, in slot order
  before: PlanetId[]; after: PlanetId[]                     // rank order, 7 or 8
}
export interface KarakaOrderStability {
  windowSec: number; scheme: KarakasResult['scheme']
  events: KarakaSwapEvent[]                                 // every change of the kāraka map in (−W, W] that IR-JA §2.3's search finds, no cap
  epsMs: number
}
// JA2 — 'jyotish:advancementRange'
export interface AdvancementRangeRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; uncertaintySec: number }
export interface AdvancementRange { uncertaintySec: number; byPlanet: Partial<Record<PlanetId, { intervals: [number, number][]; ends: [number, number]; wraps: boolean }>> }
// JA3 — field
interface KarakasResult { alternates?: { scheme: KarakasResult['scheme']; assignments: KarakaAssignment[] }[] }
// JA4 — 'jyotish:karakaDay' (called only when the chart has `unknownTime`; a known-time input is INVALID_INPUT)
export interface KarakaDayRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings }
// one per tied holder over the same interval; null on a vacant rank
export interface KarakaDayStretch { planet: PlanetId | null; start: JdUt; end: JdUt; advancement: { lo: number; hi: number } | null }
export interface KarakaDay {
  scheme: KarakasResult['scheme']; window: { start: JdUt; end: JdUt }   // = unknownTime.window
  ranks: { karaka: KarakaCode; stretches: KarakaDayStretch[] }[]       // scheme order; each rank's stretches tile the window
  karakamsha: { start: JdUt; end: JdUt; atmakaraka: PlanetId; d9Sign: number | null }[]  // one entry per AK-group member; d9Sign null on an AK tie
  epsMs: number; source: string                                         // advancement as KarakaAssignment (Rāhu 30 − d)
}

// AV1 — 'jyotish:nextKakshyaBindu'
export interface NextKakshyaBinduRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; body: PlanetId; jdUt: JdUt
  /** AV1 (IR-AV §2.2): the place the search observes from under topocentric positions; absent or null, the
   *  birthplace. Not read under geocentric positions. */
  observer?: Place | null
}
export interface NextKakshyaBindu {
  body: PlanetId; jdUt: JdUt; searchEnd: JdUt
  next: { jdUt: JdUt; sign: number; slot: number; lord: string; motion: 'direct' | 'retrograde' } | null
}
// AV2–AV4 — fields on AshtakavargaResult
interface AshtakavargaResult {
  // AV2 (IR-AV §3): per target in SEVEN order, 12 records in sign order; branch ids of §3.2–§3.3; absent when the birth
  // time is unknown (§3.5). `nodes`: the pair's branch and value without the nodes as occupants, where that differs
  // (S §A5 UNVERIFIED; IR-AV §3.4)
  shodhanaTrace?: Record<string, {
    sign: number
    trikona: { branch: string; before: number; after: number }
    ekadhipatya: { branch: string; before: number; after: number; nodes?: { counted: ('Ra' | 'Ke')[]; branch: string; after: number } }
  }[]>
  // AV3 (IR-AV §4): target → contributor → houses: the table in force, houses ascending; rotated by each contributor's
  // sign it is `prastara`
  bavOffsets?: { variant: 'bphs' | 'varahamihira' | 'bphsLiteralText'; table: Record<string, Record<string, number[]>> }
  // AV3 (IR-AV §4.1, ruling C92): true iff every `bavOffsets.table[T][C]` is strictly ascending houses in 1…12 and,
  // turned by C's sign, is exactly `prastara[T][C]`, for every target and contributor. Set wherever `bavOffsets` is;
  // the Kakṣyā Field offers its Stamp only where it is true
  bavOffsetsHold?: boolean
  kakshyaSource?: string   // AV4: the classical sources of the kakṣyā order (IR-AV §5)
}
// AV6 — keys in ChartResult.indeterminate (unknown birth time only): 'ashtakavarga.prastara.<C>' for each contributor
//   C (Su Mo Ma Me Ju Ve Sa As) whose prastāra column can change over unknownTime.window: As when the Lagna takes two
//   signs over the window; a graha C when `bodies.<C>.sign` is listed, up to the known limits of IR-AV §6.3 item 1 (a
//   station within the interpolant's error of a sign boundary; a Moon ingress less than 10 ms before U1). The record
//   key 'ashtakavarga' is listed iff some 'ashtakavarga.*' key is. Per cell (ruling C9, IR-AV §6.5):
//   'ashtakavarga.prastara.<P>.<C>.<s>' (target P of Su–Sa, contributor C, sign s of 0–11, as prastara[P][C][s]) is
//   listed exactly where that cell's bindu differs over the window; 'ashtakavarga.prastara.<C>' is listed iff one of
//   C's cells is.
```

**AV6 per cell (ruling C9; IC §4, IR-AV §6.5).** The unknown-time engine also lists
`ashtakavarga.prastara.<P>.<C>.<s>` (target P, contributor C, sign s) exactly where that cell's bindu differs across
the day's span (W8, W14); the per-contributor key above stays, as the union of its cells. A cell the tradition fixes for
the whole day is then never drawn open. Owners: IR-AV (spec first, engine, oracle twin), after IR3; S10 then opens the
field's and the prastāra's slots per cell (`kxInput.open`, IN-kakshya §9; §6.2).

Engine budgets (added to `bench:host` by IC, enforced by each IR package): every default-window request ≤ 150 ms (JA4
included); GO1 120 years Ma Ju Sa Ra Ke ≤ 500 ms; DA3 120 years depth 3 ≤ 500 ms; BT1 at W = 60 min ≤ 150 ms; BT6
trial chart ≤ 15 ms (sensitivity off); the shipped `transitLedger` over the strands' default 36-month window, all nine
grahas, ≤ 150 ms (S14's first paint reads its stations and crossings; IC adds the case, S14 enforces it). VA2 and AV6
ride on the unknown-time walk the chart already runs and add no request. The shipped `dayPanchanga` for one
day ≤ 150 ms (S15's readout lines 1 and 5) and the shipped `expandDasha` one level down ≤ 15 ms a call (S18's PD row
until DA3): `bench:host` already times both; IC adds the budgets, and S15 and S18 enforce them. The shipped
`computeChart` at a committed instant with `sensitivity: false` ≤ 15 ms (S16's Transit-mode motion table; `bench:host`
already holds it to its D36 budget, host A p95 ≤ 15 ms, as for BT6's trial chart), so it is not slow by itself. The
cold view switch is 150 ms for every view (R-R, §6): a series whose requests here sum to more than 66 ms is a named
exception with a pending state, its figure built from these budgets.

---

## 6. The ten instruments

Each section lists: owner and phase; files; engine data (existing fields, then requests and the layer that waits); items
to ratify; unit tests (geometry assertions, `test/ui/instruments/<slug>.test.ts`, on the reference chart CHART1 computed
with the engine plus the named edge charts); e2e steps (`test/e2e/steps/instruments/<slug>.mjs` and
`<slug>.motion.mjs`); performance; reduced motion; tradition first-class and linked; states. Every instrument also
passes the common set: T-AUDIT (1440 and 1280, light and dark), T-FAIL per named check, T-A11Y (one Tab stop, listed
keys, accessible name, spoken list equals Copy as text), T-PERF (at 1440 and 1280: first paint ≤ 50 ms as the p95 of 20
cold mounts, a new window each, R-F; scrub: p95 frame time ≤ 8 ms over 120 key steps; MORPH: p95 frame time ≤ 8 ms over
every frame of the transition; each the median of 3 runs; the cold view switch as the p95 of 20 switches, each with the
prefetcher off and the cache empty, and once more with another view's prefetch running on host B, R-R; nodes ≤ 2,500;
INSTRUMENTS §1.11, §1.14), T-TRAD, T-LINK, T-IDLE (its 3 s start once the last named exception's series has landed).

Added by the closing pass (2026-12-09; rulings R-H, R-K, R-Q; the cold view switch as replaced by R-R in spec
round 3):

- **Cold view switch** (R-Q, replaced by R-R in spec round 3; INSTRUMENTS §1.11). One budget for every package: with
  the chart open and the host view not yet shown in this session, from the key press on the view's number key, the
  instrument is painted at its final size with every series that does not wait on a named slow request, p95 ≤ 150 ms
  at 1440 and 1280 on the reference chart (`viewSwitch(id)`, p95 of 20 switches at each width, each with the
  prefetcher off and the request cache empty, since with them on nothing is pending, §4.12), provisional until IQ
  measures the packaged app (§7.1). A series waits on a slow request when the §5.4 budgets of the requests it waits
  on, summed, are over 66 ms (150 − 34 − 50); every §5.4 request is slow by itself but BT6's trial chart, the shipped
  `computeChart` at a committed instant and the shipped `expandDasha` (15 ms a call each). A series paints only when
  every request it reads has resolved; until then it is a `PendingSeries`. A partial paint (a chip at a wrong time, a
  dot without the label T-COUNT counts, a strand without its vakra dashes) is a wrong paint, never a pending state
  (R-R, INSTRUMENTS §1.11). A series that waits on a slow request is a **named exception**: it holds the fixed-size
  pending state (`ui/PendingSeries.tsx`, §4.1: its area at its final size, nothing drawn inside it, no spinner, no
  layout shift when it lands; the readout, or the caption where there is none, and the spoken list say
  `<series>: computing`), and the package's Performance line names it with its request(s) and its figure: the §5.4
  budgets of its requests and of those the view issues before them (one engine host process runs one job at a time),
  plus the 50 ms paint, timed from the view's first request (the 34 ms shell switch before it is not in the figure),
  so the k-th of a view's 150 ms requests lands within k × 150 + 50 ms, and a series that reads several requests lands
  with the last of them. Slow requests are prefetched in idle time when a chart opens: each host view's module
  registers, at load, a function from the chart, the settings and the tab's bus state (`kit/bus.ts`) to its slow
  requests; IK's prefetcher (`kit/cache.ts`, §4.1, §4.11) calls every registered function when a chart opens and again
  when that tab state changes, and issues the requests one at a time at the lowest priority on engine host B (IC's
  prefetch route, §5.1), so a prefetch never delays a cold request on host A, and never a 120-year call; a view opened
  later, one never shown included, usually paints whole within the 150 ms. Every Performance line below reads
  `150 ms (R-R)` and then names its exceptions, or says it has none. A `Withheld`, an empty frame or a pending state
  never stands in for a series that is not a named exception. *Derivation (a note, not the budget):* the shell's
  measured switch is 34 ms (the slowest key-to-`tab:<id>` time of the nine digit switches in the Wave 2 e2e log,
  `$EV/w2c/final2.log` line 5205, `test/e2e/steps/shell.mjs`: 11–34 ms, no engine wait); with the 50 ms first paint a
  view that waits on no request needs 84 ms, and one default-window request at its 150 ms budget would make
  234 ms (34 + 150 + 50), hence the named exceptions.
- **Per-tab persistence** (R-Q). The segment, X, reference, zoom, window and mode an instrument offers are held per
  tab in `kit/bus.ts`: a switch to another view or tab and back restores them; they never cross tabs; a new tab opens
  at the defaults. Each package's e2e sets each one it has, switches view and tab, and reads it back.
- **Unknown birth time** (R-K). No package prints, draws or speaks a noon value as if known: a longitude or motion
  under an unknown time is its day range or path (INSTRUMENTS §1.1 item 8), in the instrument, its companion, its
  inspector rows, its spoken list and Copy as text. Each package's unknown-time e2e state runs `noNoonValues(id)`
  (§4.12).
- **Acceptance tests from the prototypes** (R-H). A package whose prototype closed with open defects lists them under
  *Acceptance (closing pass)*: each is a test the package passes before it merges, with the evidence that shows the
  defect. Evidence paths start at `$EV`, the closing pass's throwaway working folder (not in
  the repo). It is not durable: a package copies the evidence it cites (the crop, the probe's JSON) into its
  `docs/spec/redesign/IN-<slug>.md` note when it starts. Each item has an id `S<nn>-A<k>`, two digits for the package
  (`S09` for S9) and k counting its items from 1, and the test's name carries the id (e.g.
  `S15-A5 near sunrise is visible text`).

### 6.1 S9 · T1-04 Varga Strata (Vargas, view 2)

- **Phase**: 2A-2 (existing data). VA1 and VA2 layers in 2A-4.
- **Files**: `views/Vargas.tsx` (`type Layout = 'grid' | 'matrix' | 'strata'`, palette command `vargas.layout.strata`),
  `instruments/strata/{layout,Strata,keys}.ts(x)`, `styles/views/vargas.css`, `steps/vargas.mjs` (unchanged
  assertions, but its unknown-time Viṃśopaka checks, which read the day's range from VA2 where they read the
  varies-marked working-moment score: ruling C7, IN-strata §4 The host surfaces), `steps/instruments/strata{,.motion}.mjs`.
- **Data**: `vargas.vimshopaka[scheme][p]` (`score`, `grade`, `contributions[]`: `varga`, `weight`, `sign`, `signLord`,
  `vishwa`, `points`), `vargas.vargottama`, `vargas.charts[v].positions[p]` (`dignity`, `lord`, `method`). VA1
  `SensitivityResult.vargaCells` adds the dotted `--caution` label underline and `D60 Sg → Cp at +3:12` titles. Under an
  unknown time: VA2 `unknownTime.vimshopakaDayRange[scheme][p]` (`score.lo`/`hi`, `grades`, `contributions[]`: `varga`,
  `weight`, `vishwa.lo`/`hi`; §5.4), which alone decides an open column (`vishwa.lo < hi`), and `indeterminate`
  (`vargas.vimshopaka.<scheme>.<P>` and its `.grade`, which the `viśva day range` check holds VA2 to; `vargas.<K>.<P>`
  and `vargas.<K>.<P>.sign`, which mark a sign's label; `vargas.<K>.<P>.dignity`), none of which opens a column.
- **Ratify**: R2 (`S` key), R9 (header keys over true column centres via `pack1d`, grade as `band k of 4`, annotation
  6.5 px above band base, level-line casing, MORPH label rules, Viṃśopaka table in the inspector), R13 (`⌥1–3` has no
  slots on Vargas).
- **Unit tests**: at S = 865 and 705 (the bodies 1057 and 897 the app gives beside its scroll bar) and 874 and 714
  (with none; INSTRUMENTS T1-04 Placement, IN-strata §1), all four sets, every graha: Σ w_j = S ± 0.5 px;
  w_j = S·weight_j/20 ± 0.25 px; step_j = h·vishwa_j/20 ± 0.25 px; filled area/(S·h) = score/20 ± 1e-4; level
  line ± 0.25 px; columns = `contributions.length`; Σ weights = 20 (check); Σ points = score (check). Label rule: a
  column label shows iff its measured width + 4 ≤ w_j. MORPH: at t ∈ {0, .25, .5, .75, 1} the strip stays a partition
  (Σ widths = S ± 0.5), leaving columns shrink monotonically to 0, entering ones grow from 0, t = 1 equals the cold
  layout of the target set. Header keys: ≥ 1 px apart; a leader only for a key packed off its column, a slant that
  ends at its true column centre ± 0.25 px.
  Unknown time, with VA2: step_j = h·`vishwa.lo`_j/20 and the caution band's top = h·`vishwa.hi`_j/20 ± 0.25 px, or,
  where a level line's or the stratum top's ink stands within 1 px over that height, that line's near edge, at most 1.5
  px over it; level lines at `score.lo` and `score.hi` ± 0.25 px; the printed `lo–hi` and `bands a–b of 4` are VA2's; a
  column is open exactly where VA2's `vishwa.lo < hi`; VA2 absent from the fixture: the `viśva day range` check
  withholds the card, and the spoken list, the inspector and the table read `undetermined`. T-FAIL: weights summing to
  19.5; points ≠ score; a noon score, viśva or grade printed or drawn under an unknown time.
- **e2e**: open Vargas (Grid is default: T-TRAD); select Strata by the segmented control, the palette command and the
  ratified key; T-EQ every column's sign and marks = Matrix cell; T-LINK both ways with the Viṃśopaka bala table
  under the card (a hovered cell lights its graha's row there, a hovered table graha marks its cells; the Matrix is
  not on screen with the strata, INSTRUMENTS T1-04 Companion); arrows move cell by cell and the row's graha becomes
  the focus object; Enter opens that varga chart as Grid does; set MORPH frame strip (motion step); 1280 audit.
- **Performance**: ≤ 900 nodes (9 strata × ≤ 16 columns + labels); scheme MORPH frame ≤ 8 ms. Cold view switch:
  150 ms (R-R), Vargas with Strata as the tab's segment; no named exception (VA1 and VA2 are fields, no request).
- **Reduced motion**: a set change commits instantly; labels appear at their final places; no cross-fade.
- **Tradition**: Grid stays the default and Matrix stays one key away; the Viṃśopaka side card stays; graha focus is
  shared with Matrix, and hover with the Viṃśopaka bala table on screen; every sign drawn equals the Matrix cell
  (T-EQ).
- **States**: unknown time (INSTRUMENTS T1-04, R-K): each step is the varga's lowest viśva of the day (VA2), an open
  column (VA2's `vishwa.lo < hi`, never the sign, dignity or part keys) carries a dotted `--caution` band (the
  conditional texture) up to its highest, the score is the day's range between two level lines, printed `lo–hi`, and a
  grade that changes reads `bands a–b of 4`; a column and a score that hold draw as known; with no VA2 day range of a
  scored graha the `viśva day range` check withholds the card. The host surfaces (ruling C7): the Matrix score cell,
  the Grid's Viṃśopaka card, the Viṃśopaka bala table and S16's Strength Viṃśopaka panel print VA2's day range
  (`lo–hi`), the score alone where `lo = hi`, and `undetermined` (the shared Varies mark and title) where VA2 gives
  none, never the working moment's score under a varies mark; the row name and Copy as text say the same range;
  `steps/vargas.mjs` and `test/ui/vargaNames.test.ts` hold these against VA2 and known-time charts of the birth day.
  No noon value anywhere. Scheme missing a varga: fail closed by the Σ weights check.
- **Acceptance (closing pass)**: **S09-A1** the Matrix layout, which has no instrument card, is loaded by
  `steps/vargas.mjs` with its own checks and named in the Strata step as waived from the instrument audits (§4.12);
  the prototype gate loaded 04's Matrix 0 times although the page had changed its Viṃśopaka cell (critic P2-4). The
  score column and row name are INSTRUMENTS T1-04's as amended (`band k of 4`, the grade words,
  `gradeBandsTitle('bphs4')`).

### 6.2 S10 · T1-05 Kakṣyā Field (Strength · Aṣṭakavarga, view 5)

- **Phase**: 2A-2 base (field, Graha ⇄ Field, loupe, Śodhana counts from `trikona`/`ekadhipatya`); 2A-3 transit
  markers (GO4 via IR-SKY); 2A-4 Stamp (AV3), Śodhana branches (AV2), next-entry chips (AV1), citation (AV4),
  per-contributor open slots under an unknown time (AV6).
- **Files**: `views/Ashtakavarga.tsx`, `components/AvGrid.tsx` (under an unknown time its dotted `lagnaVaries` bar on
  the working Lagna's column is kept, W8-compliant, and S10 aligns the instrument's mark to it; R-K),
  `model/ashtakavarga.ts` (remove `BAV_TOTALS` / `SAV_TOTAL`; read `expectedTotals`), `instruments/kakshya/**`,
  `styles/views/ashtakavarga.css`, `steps/ashtakavarga.mjs`, `steps/instruments/kakshya{,.motion}.mjs`.
- **Data**: `ashtakavarga` (`bav`, `sav`, `prastara[target][contributor][sign]`, `trikona`, `ekadhipatya`,
  `expectedTotals`, `invariantsOk`), `KakshyaRow`, `KAKSHYA_ORDER`, `KAKSHYA_SPAN_DEG`
  (`src/shared/astro/kakshya.ts`), `display.av.{pointGlyph,savBands}`, settings
  `strength.ashtakavarga.{bavVariant,savIncludesLagna}`; under an unknown time `indeterminate` (`ashtakavarga`, and
  from AV6 `ashtakavarga.prastara.<C>`) and `unknownTime.moonSigns`. Requests GO1 (the loupe's default sign), GO4 (the
  transit triangles), AV1–AV4, AV6 (§5.4); AV5 later. GO4's window is `fetchWindow` clamped to `[JD_UT_MIN,
  JD_UT_MAX]` (`ephemerisRange()`, astro-core §1.3.1) before asking: over IPC an unclamped window past the range is
  `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`, and `DATE_OUT_OF_RANGE` never reaches the renderer, so
  no consumer branches on it (IR-SKY §3.1, R2). The loupe's default sign, and with it the kakṣyā slot, never comes
  from GO4: near a sign boundary the interpolant may fall in the other sign (IR-SKY R2).
- **Ratified** (§9): R6 **without** the exception: the Stamp is split into user-advanced DERIVE steps of ≤ 480 ms each
  (appear, rotate, drop); R7 as amended by R-O (SAV bar 8 px vs 12; the sign band never under the 30 px its text needs,
  the disc inside it then scaling by (F/2 − band)/266; loupe × M, the smallest M from 3 up whose slot lords clear; pins
  10 × 9 on the Graha ring and 6 × 4.5 on a Field ring, both × F/600, a stroke under its own pin left out where 6 × its
  half-width is not clear (`data-cover`); dashed pin for AV1). Sizes (R-O, INSTRUMENTS T1-05): AvGrid 576 px at 1440 and
  516 at 1280 as shipped; the field card 516 px (F = 488) at 1440 and 416 px (F = 388) at 1280 (the card less its 14 px
  side inset each side, the host's rail under C12, its 1 px line being a shadow outside the layout, and the shipped 8 px
  `.av-cols` gap: 576 + 8 + 516 = 1100 and 516 + 8 + 416 = 940); beside a classic 11 px scroll bar the card is 505 and
  405 px and F = 477 and 377 (IN-kakshya §1; R-O's 482 / 382 counted the line, and 484 / 384 the kit's 16 px inset
  before C12); Field in place where its audits hold and its pins keep half their size, else `G` opens it as a card at F
  = 600.
- **Unit tests**: at F = 600, 488, 477, 388 and 377: slot k of sign s spans `wheelTheta(30s + 3.75k)` to `wheelTheta(30s
  + 3.75(k+1))` within 1e-9°; each mark's mid-angle = `wheelTheta(30s + 3.75k + 1.875)` ± 0.01°; marks per ring = `bav`
  row total = `expectedTotals.bav[g]`; Σ marks = `expectedTotals.sav` (337, and 335 under `bphsLiteralText`); 96 slots
  per ring; SAV bar length = 34·k·SAV/56 ± 0.25 px with k the field's scale (F/600, or (F/2 − band)/266 where the sign
  band holds its 30 px); the mean label = `truncFixed(Σ/12, 1)` (`mean 28.0` on the reference chart, R-I); loupe angles
  = M·(λ − λ_c) ± 0.01° with M the loupe's magnification; M is the rule's (INSTRUMENTS T1-05 Loupe): the smallest
  integer from 3 up at which, for every two neighbouring slot lords, 2·r·sin(M·3°45′/2) ≥ hypot((w₁ + w₂)/2 + 1, h + 1)
  with the port's own measured ink widths and height, in Latin and in Devanagari (`labels=hi`), and at M − 1 (when M >
  3) some pair fails it; the test records M and the margin per script and asserts no fixed M; the loupe's lines (`Ar ·
  SAV 29` over `Ju BAV 6` on the reference chart, one line where it fits) fit inside the fan's inner arc at F = 600,
  488, 477, 388 and 377, in Latin and under `labels=hi` (INSTRUMENTS T1-05 Loupe); transit triangle =
  `wheelTheta(Hermite λ at instant)` and |Hermite − computeChart λ| ≤ 0.01° at 50 instants; both orientations and both
  directions. Mode MORPH: radii interpolate along r only, angles constant to 1e-9°. Stamp (2A-4): each contributor ring
  rotates by exactly 30° × its natal sign along the arc, and the bindus it drops equal the `prastara` column (AV3
  identity). T-FAIL: SAV 335 under `bphs`; a BAV row off by one; `invariantsOk = false`.
- **e2e**: Strength opens on Ṣaḍbala (T-TRAD); switch to Aṣṭakavarga; AvGrid (576 px at 1440, 516 at 1280) and the
  prastāra table visible at their shipped widths beside the field card (516 px, F = 488; 416 px, F = 388; 505 and 405
  px, F = 477 and 377, beside a classic scroll bar), the clipped audit guarding the sign columns; T-EQ every mark ↔
  prastāra cell, sign-band numerals ↔ AvGrid SAV; hover sign → AvGrid column, ring → row, slot → prastāra cell, and the
  reverse (T-LINK); `G` toggles Graha ⇄ Field in place where Field holds, and otherwise opens the Field card at F = 600
  across the canvas row (the grid and prastāra below it, the workspace scrolling), `G` or `esc` closing it, at 1440 and
  at 1280; `G` never does nothing (motion strip); `D` steps Śodhana counts; a time-bar instant change moves the
  triangles (SCRUB); the time bar reads `at … · Now N` (I5). The host step `steps/ashtakavarga.mjs` keeps every value,
  count, name and order check as it was; its changes of IN-kakshya §11 stand (ruling C10): the checks R-O's
  beside-the-grid placement made obsolete are re-anchored (the column feet read per card, the unknown-time head
  baselines and control rows per card, the lead title's x read 14 px into its own card by `sameLeadInCard`, its
  typography, baseline and y unchanged, "nothing moves" by the cards' tops in the view), and checks are added (under an unknown time every
  house number in the grid's and the prastāra's heads carries the varies mark, C17); the detail-QA round verifies the
  diff against this.
- **Performance**: ≤ 1,200 nodes (marks as one path per ring, ticks one path per ring); first paint ≤ 50 ms. Cold view
  switch: 150 ms (R-R), Strength with Aṣṭakavarga as the tab's segment; the field, the SAV track and the counts come
  with the chart, and in 2A-2 the loupe too. Named exceptions: from 2A-3 the transit triangles ← GO4 at the view
  instant, and the loupe's default sign (the transiting graha's sign, INSTRUMENTS T1-05 Loupe; the loupe holds its
  pending state until then) ← the ledger's sign span at the view instant (GO1): both 200 ms; from 2A-4 the focused
  graha's next-entry chip and dashed pin ← AV1, after GO4: 350 ms. AV2–AV4 are fields and AV6 keys of the unknown-time
  walk (no request).
- **Reduced motion**: mode change and Stamp steps are discrete; focus cross-fades are instant.
- **Tradition**: the BAV/SAV grid and the prastāra table stay on screen in the right column and remain the full
  numeric record; the field's rule line names `[BAV <bavVariant>]` and `[glyph <pointGlyph>]`, and the field draws
  `rekha-bindu` or digits exactly as the grid does.
- **States**: `invariantsOk = false` or a total mismatch: Withheld; unknown time (one rule with INSTRUMENTS T1-05 and
  T1-03 States and §6.6): a slot is open where its own prastāra cell can change over the birth day: only a contributor
  whose sign changes can open slots (`As` where AV6 lists it, a graha where its sign changes, the Moon whenever
  `unknownTime.moonSigns` has more than one entry), and only in the cells whose bindu differs between its signs (ruling
  C9), each open slot a dotted `--caution` stroke titled `may hold a point`; which slots are open is AV6's keys (SCOPE
  W14), `ashtakavarga.prastara.<C>` for each contributor with an open slot and `ashtakavarga.prastara.<P>.<C>.<s>` for
  each open cell; the sign-band numerals, SAV bars and loupe counts read `undetermined` in the Varies mark until AV5;
  the BAV row totals and Σ SAV hold, so the checks stand; no Lagna radial; the working Lagna's sign carries only the
  Varies mark: AvGrid's and the prastāra's dotted `lagnaVaries` bar is kept (W8-compliant), and S10 aligns the field's
  mark to it, the dotted Varies rule on that sign-band cell (R-K). T-STATE: the field's Varies-marked sign is AvGrid's
  `lagnaVaries` column; the open slots are exactly the cells AV6 lists; the reference chart's unknown state opens the As
  slots only, and Chennai 1980-03-16 (the Moon leaves Kumbha that day) all 84 As slots and 50 of the Moon's 84 (IR-AV
  §6.5). Per cell (ruling C9, §5.4): a slot is open exactly where its cell `ashtakavarga.prastara.<P>.<C>.<s>` is
  listed, read in one place (`kxInput.open`, IN-kakshya §9) for the field's ring and fan slots, `data-slots`, the cell
  names and the prastāra (an undetermined mark in a varying cell, the plain digit in a fixed one), and a cell the
  tradition fixes for the whole day is never drawn open; T-STATE holds the Sun's ring's Sg slot from the Moon solid on
  Chennai 1980-03-16 (a point all day) and counts the open slots per ring against the engine's cell keys.
- **Accepted deviations (ruling C11, INSTRUMENTS T1-05)**, each fact still reachable: no ring hover chip at 12
  o'clock in Field (the readout names the hovered ring); under an unknown time the sign band's Varies rule may drop
  its word where the rule's title and spoken name say `varies with birth time`; under an unknown time the loupe's fan
  may stand down in Graha at 1280 where the readout and the spoken list still give the slots' lords.
- **Acceptance (closing pass)**: **S10-A1** the sizes above (R-O). The prototype converged at sizes that differ from
  these (critic P2-2): a 488 px companion, F = 365 at 1280 and 525 at 1440, and `Graha only` at 1280 in place of
  Field. Those are frozen-prototype limits and are not ported (evidence `$EV/inst3/05-kakshya-field/gate-r3/`, the
  1280 and 1440 shots).

### 6.3 S11 · T1-07 Kāraka Ladder (Jaimini, view 7)

- **Phase**: 2A-2 base (F6 ladder, fold-replay Derive); 2A-4 JA1 time-line column and swap diamonds, JA2 ranges, JA3
  alternate scheme column, JA4 unknown-time day ladder.
- **Files**: `views/Jaimini.tsx`, `model/jaiminiView.ts`, `instruments/karaka/**`, `styles/views/jaimini.css`,
  `steps/jaimini.mjs`, `steps/instruments/karaka{,.motion}.mjs`.
- **Data**: `karakas` (`scheme`, `assignments[]`: `karaka`, `planet`, `advancement`; `byPlanet`,
  `karakamsha{candidates, ambiguous, ruleId}`), `KARAKA_TIE`, `bodies[p].lon`, D1 `VargaPosition.sign` (for Derive
  rows; the renderer never derives a sign); under an unknown time the `karakas` key in `indeterminate` (unknown-time
  spec: listed where a participant's sign, a pair's order or the kārakāṃśa can change over the day). Requests JA1–JA3,
  and JA4 `karakaDay` (§5.4), the unknown-time state's source: each rank's holders in turn with their stretches, each
  holder's advancement range and each AK's kārakāṃśa over the window.
- **Ratify**: R8 (the Margin column becomes a per-boundary time line: birth ± 6 h, ±U zone, diamonds at JA1
  events; the magnifier for pairs that may swap).
- **Unit tests**: tick x = x₀ + P·advancement/30 ± 0.01°·P/30 at the app's two body widths (P = W − 340: 717 at 1440,
  557 at 1280; INSTRUMENTS T1-07, IN-karaka §1); rows = the table's rows (one per tie holder, and the vacant role: the
  PiK row under `sevenNoPitri`, the role after a tie; the `MK/PK` row under `sevenMatruPutraSame`); row order = the
  table's order; Rāhu's tick uses the engine's advancement
  (30° − d is never recomputed); magnifier only for pairs the engine flags. Derive: step 1 x ∝ λ/360 on the strip;
  step 2 row = engine sign; step 3 collapse preserves x within the sign; step 4 Rāhu reflection lands on its engine
  advancement; step 5 ranks = assignments; each step's final frame equals its cold layout. Golden: JD 2416075.28631
  shows the near-tie as the engine flags it: no tie mark at t₀ (the Moon 66″ behind Rāhu), and the AK swap diamond at
  +115 841 ms (IR-JA §11 Q16, JA1-D-02). Unknown time (T-STATE), with JA4: each rank's holders and change times = JA4's
  `stretches`, one caution wash per connected stretch of the union of the rank's holders' ranges (gaps under 1 px
  merged), its ends the ranges' ends ± 0.01°·P/30; a stretch under 6 px a bracket, under 2.5 px one cap; before JA4 (JA4
  absent from the fixture): a role reads `undetermined` where `karakas.<role>` is listed, or `karakas` alone with no
  item key, else its holder is named with no tick and its advancement `undetermined`; the kārakāṃśa reads `undetermined`
  where `karakas`, `karakas.karakamsha` or `karakas.AK` is listed; no text U+2192 outside a `title` (W3).
  T-FAIL: a rank that does not follow advancement; a noon advancement printed under an unknown time.
- **e2e**: T-EQ row order, each role's holders and `Advanced` text = the table; one Tab stop, the ladder's rows roving
  (`↑`/`↓`/`Home`/`End`, IN-karaka §5); Enter or Space sets the graha focus shared with the tab, or clears it;
  `D`/`⇧D`/`esc` through the five steps (motion strips); scheme switch SHIFT re-sort.
- **Performance**: ≤ 400 nodes. Cold view switch: 150 ms (R-R), Jaimini; the ladder, the table and the fold-replay
  Derive come with the chart, so there is no named exception before 2A-4. Named exceptions in 2A-4: the Margin time
  line, the swap diamonds and the swap words ← JA1: 200 ms; the dotted ±U washes ← JA2, after JA1: 350 ms; under an
  unknown time the day ladder ← JA4, issued first: 200 ms (the reference chart has a known time, so JA4 is not called
  there). JA3 is a field.
- **Reduced motion**: the five Derive steps are discrete states; scheme re-sort is instant.
- **Tradition**: the Cara kāraka table keeps its place, width and content (I1); the ladder is a full-width card
  directly under the view's first row and repeats the table's rows (same order, holders and advancement text, T-EQ);
  the table remains complete on its own and the kārakāṃśa cell is unchanged.
- **States**: tie flagged: both rows carry the tie mark and the `ties flagged ✓` check; ±U: ranks that vary within ±U
  drawn dotted `--caution` once JA2 lands (absent before); unknown birth time (INSTRUMENTS T1-07 States, R-K): from
  JA4, each rank's holders in turn over the birth day (the shared SVG arrow between holders in visible text, `then` in
  the spoken list and Copy as text, `AK: Sa until 08:51:33, then Mo`, U+2192 only in a `title`: SCOPE W3), its
  advancement as the day's range, the local times it changes hands, the kārakāṃśa as its groups, each fact that varies
  marked on its own (W14); until JA4 ships, a role reads `undetermined` where the engine lists `karakas.<role>`, or
  `karakas` alone with no item key, and otherwise names its holder with no tick and its advancement `undetermined` in
  the Varies mark, and the kārakāṃśa reads `undetermined` where `karakas`, `karakas.karakamsha` or `karakas.AK` is
  listed; the table's Graha cell and the Kārakāṃśa card state each role as the ladder does (W16, W17); no advancement,
  longitude or motion at the noon working instant in the ladder, the table or the inspector; Show how needs a birth
  time. A vacant role's narrow form writes `vacant` alone.
- **Acceptance (closing pass)**: none: 07 converged with nothing open (§9.2).

### 6.4 S12 · T1-06 Sandhi Ladder (Intake → Overview state)

- **Phase**: 2A-2 base on ±U with `sensitivity.facts` and BT6 trial charts; 2A-4 BT1 window presets beyond ±U, BT5
  wall-clock ticks, BT2 part names. BT3, BT4 later.
- **Files**: `views/Overview.tsx` (the Sandhi state: slots switch to D1, D9 and the nearest-flip varga at the trial
  time; the planet-table area becomes the ladder card: 1100 × 288 at 1440 × 900, 940 × 242 at 1280 × 800 and
  940 × 342 at 1280 × 900, a body shorter than its stack scrolling with snap points under a pinned footer, the
  bracket row, which never scrolls out of sight and under which the fold cue names only rows (ruling C14), never
  squeezed; INSTRUMENTS T1-06), `components/Sensitivity.tsx` (`Expand`),
  `model/intakeView.ts`, `instruments/sandhi/**`, `styles/views/overview.css`, `steps/overview.mjs`,
  `steps/instruments/sandhi{,.motion}.mjs`.
- **Data**: `ChartResult.sensitivity` (`uncertaintySec`, `uncertaintySource`, `birthWallMs`, `lagnaComputed`,
  `facts[]`: `fact`, `varga`, `value`, `prevMs`, `nextMs`, `prevWallMs`, `nextWallMs`, `horizonMs`, `status`,
  `changes[{atMs, wallMs, from, to}]`), `time.historicalAlternatives`, `time.meanTime`, `dashas.*.seedSensitivity`;
  BT6 trial charts (`computeChart` with `opts{sensitivity: false, trialOffsetMs}`, `coalesceKey: 'sandhi-trial'`);
  under an unknown time `unknownTime` (`window`, `moonSigns`, `moonNakshatras`, `dashaCandidates`, `unavailable`,
  `arcs`: the day ladder's groups and edges and the graha table's day ranges). Requests BT1, BT2, BT5.
- **Ratify**: R5 (BT6), R17 as reconciled with T1-06 and I5 (R-M; §9): the probe is the card's only time control and
  the view bar adds no probe buttons (it keeps the shipped `Now`); the Flip stepper (`[` `]`) sits in the card's title
  row; Pin and `Back to t₀` sit in the inspector's birth-time hero with the probe's readout; the probe knock-out mask
  stands. R4 (the temporary slot set and the return to the user's slots on close).
- **Unit tests**: x(ms) = x₀ + P·(ms + W)/(2W) at P = 826 and 666 for W ∈ {5, 15, 30, 60, 120} min; every edge x maps
  back to its `atMs` within 1 s; segments per row = changes + 1 inside ±W and tile [−W, W) (Σ widths = P ± 0.5); a
  value's segment spans [change_i, change_{i+1}); resolution-bar statuses = engine statuses; ±U band
  half-width = P·U/(2W) ± 0.25 px; a capped bar cell (`changes = null`) counts `>16`, and a row past BT1's cap says
  `more than 64 changes within ±120 min`; the unknown-time day ladder: four groups (Lagna, Moon, Daśā, Day), every edge
  at its engine instant within 1 s through its own `day` frame. T-FAIL: overlapping changes; a gap in the tiling.
- **e2e**: open from the intake `Expand`, the header `Time ±15m` chip and ⌘K `Birth-time sensitivity`; the keys of
  T1-06 (`←`/`→` ±1 min, `⇧←`/`⇧→` ±10 s, `[`/`]` flips, `Home`, `P`, `+`/`−`, `E`, `↑`/`↓` and `Enter` in the row
  list, and on the focused probe `↑`/`↓` ±1 min and `PageUp`/`PageDown` ±10 min); at five probe positions (t₀, each
  side of the nearest flip at ±1 ms, ±U) T-EQ: the three slots show the values the rows show (via BT6); status bar and
  slot headers read `Trial … not the recorded time` while off t₀; `esc` returns to t₀, then clears the selection, then
  closes and restores the user's slots; the recorded time is never changed (the saved chart is byte-identical after
  the session).
- **Performance**: trial chart ≤ 15 ms engine, coalesced; probe frame ≤ 8 ms; ≤ 800 nodes. Cold view switch: 150 ms
  (R-R), from `Expand`, the chip, or the Overview's number key with the Sandhi state as the tab's. S12 issues BT6 (the
  trial chart, 15 ms, not slow) first; the frame paints by 34 + 15 + 50 = 99 ms; BT1 and BT5 (2A-4) follow under
  their own budgets and are `PendingSeries` until each resolves. Named exceptions (2A-4), timed from BT6: the flips
  beyond ±U ← BT1 (its §5.4 budget, ≤ 150 ms at W = 60 min): 215 ms (15 + 150 + 50), the rows reading `not listed`
  there until BT1 ships; the wall-clock axis labels ← BT5: 365 ms on a cold switch (15 + 150 + 150 + 50: BT6, BT1,
  BT5 and the paint; T1-06's default W is the smallest preset over U, so a cold window always reaches beyond ±U and
  BT1 goes first), and 200 ms (150 + 50, BT5 alone, timed from the change) only after the user narrows W ≤ U. BT2's
  part names are a field.
- **Reduced motion**: slot fact cross-fades are instant; window preset SHIFT is instant.
- **Tradition**: the three chart slots stay on top and are the traditional companion; the intake Resolved panel (zone,
  LMT, alternatives) stays available; every flip is a fact also listed in the intake Sensitivity block.
- **States** (INSTRUMENTS T1-06 as amended, R-E; reconciled here by R-M): unknown time: no probe and no trial time;
  the card is the day ladder of the birth's civil day from `unknownTime` (groups Lagna, Moon, Daśā and Day; the Cara
  seed's lane `not computed: its seed is the Lagna, undetermined`) beside the Candra lagna chart and the graha table,
  which print and speak every graha's longitude as its day range (R-K); the shipped chip still opens the S4
  unknown-time view, and this card is its day ladder. Polar (`lagnaComputed = false`): no resolution bar and no key
  line; one LAGNA row says `Lagna stability windows are not computed this close to the pole: the Lagna can move
  backwards or jump`; slot 3 is the Candra lagna; the Flip stepper is `aria-disabled` when no flip is listed; no `E`.
  Caps: a capped bar cell (`changes = null`) counts `>16`; a row past BT1's cap says `more than 64 changes within ±120
  min` past them and `not listed` before them, until BT1 ships.
- **Acceptance (closing pass)**: **S12-A1** `P` at the probe near an open end of the bracket raises no audit error and
  keeps the pin's tag clear of the bracket, over every state and viewport the prototype failed: its pin sweep raised
  `instrument sandhi: .sl-bra crosses “P1 …”` in 123 of 306 loads, ref ±5 min at 1440 × 900 (6 of 18) and 1280 × 900
  (3 of 18), c2 ±5 at 1440 × 900 (3 of 9), and polar ±5, ±15 and ±30 at 1440 × 900 (6 of 15, 21 of 39, 18 of 21),
  1280 × 900 (6, 21, 18) and 1280 × 800 (3, 9, 9); ref and c2 at 1280 × 800 passed. S12 runs those states at those
  three viewports with the sweep's pin and probe positions (repro
  `06-sandhi-ladder.html?chart=polar&w=15&pins=780000&probe=780000` at 1440 × 900; evidence
  `$EV/inst3/06-sandhi-ladder/rev-truth-r3/pins/cur2.json` from `psweep2.cjs`, `shots2/`). **S12-A2** At 1280 × 720 a
  pointer drag of the probe never scrolls the body: the axis row and the Varga Lagnas row stay in view through the
  drag (the prototype scrolled 60 px as the drag started; evidence
  `$EV/inst3/06-sandhi-ladder/rev-craft-read-r3/shotsT2/`, `shotsT4/`). **S12-A3** T1-06's T-A11Y walk of a scrolling
  body at every body height that scrolls (1280 × 720 and × 800 among them), and S12-A2's named test
  `S12-A2 probe drag does not scroll the body` at 1280 × 720: the r3 verify lens confirmed the keyboard part of R-E;
  it refuted the pointer sentence (a probe grab scrolls the body at 1280 × 720), so the pointer case is a test S12
  passes, not a property the prototype shows. The inspector's chart and the three slots are the app's ChartView (R-A),
  so the prototype's Observatory legend keys under 10 px do not carry over.

### 6.5 S13 · T1-09 Yoga Figures (Yogas, view 6)

- **Phase**: 2A-2 participant rings on the plain D1 chart (existing `participants`), with the overlay's cross-fade
  (INSTRUMENTS T1-09 Motion: every ring drawn and REVEALed by opacity; IN-yoga §11); 2A-3 figures, lit bhāvas, badges,
  clause isolation and Show how (YO1–YO3).
- **Files**: `views/Yogas.tsx`, `model/yogas.ts`, `styles/views/yogas.css`, `steps/yogas.mjs` (from S2);
  `components/ChartView.tsx`, `model/{chartScene,layout}.ts` (additive `figure?: FigureOverlay` prop and an overlay
  layer packed by the same packer and audited by the same `verify()`), `model/geometry.ts` (`houseOfSign` delegates to
  `houseFrom`), `styles/chart.css`, `test/e2e/lib/charts.mjs`; `instruments/yoga/**`,
  `steps/instruments/yoga{,.motion}.mjs`.
- **Data**: `yogas` (`catalog`, `presentCount`, `yogas[]`: `key`, `id`, `ruleVariant`, `present`, `applicable`,
  `applicabilityReason`, `minor`, `participants`, `conditions[]{id, group, factKey, value, pass}`, `cancellations`,
  `modifiers`, `source{text, ref}`, `flags`). Requests YO1 `refs`, YO2 `figure.template`, YO3 `label`, `fact`.
- **Placement** (INSTRUMENTS T1-09 Placement and size; ruling R-E): the Yogas view keeps S2's two columns, the list and
  the conditions card at their designed widths (I1); the figure is the `Yoga Figures` choice of the `Yoga detail`
  segment in the view bar, picking column 2's card at every wide and compact size, `Conditions` by default and kept per
  chart tab; collapse gives the column back to the conditions card; the chart's edge s from the row's measured height
  and column 2's width, floor 395, ceiling 599 (522 at 1440 × 900 with the banner, 402 at 1280 × 800; IN-yoga §1).
- **Ratify**: R10 (lit bhāvas `--bg-active` vs `--accent-wash-2`; dashed edge for a failing clause's bhāvas; badge
  tray; pills packed once for all yogas so the chart never moves; a cancellation's bhāvas hatched with `--hatch`).
- **Unit tests**: with no `figure` prop the ChartView markup is byte-identical to the pre-port markup for North, South,
  East at s = 324 and 270 (regression guard: the other views' charts, drawn without a figure; the pre-port hashes exist
  only at these sizes); the figure's own tests at the s of the placement at 1440 × 900 and 1280 × 800 and at the floor
  and the ceiling (INSTRUMENTS T1-09 Tests); ringed tokens = participants; lit bhāvas = ∪ `refs.houses` of passing
  clauses; dashed bhāvas = refs of failing clauses; badges = clauses with `count` or `role`; hatched = refs with `veto`;
  pill positions identical across every yoga of the chart; overlay adds ≤ 200 nodes. T-FAIL: a participant missing from
  the chart's bodies; a clause without refs.
- **e2e**: the list and the conditions card present with Gajakesari (S2's assertions unchanged), `Conditions` the
  default segment (T-TRAD); `↑`/`↓` moves the yoga, the overlay's rings REVEAL (`--dur-fast` in, `--dur-quick` out,
  opacity only) and the chart does not move (bounding boxes of every chart text unchanged); from 2A-3, clause isolation
  and the cancellation hatch through the figure card's legend (ruling C13, INSTRUMENTS T1-09 Interaction): the caption
  column lists the clauses and the cancellations, Enter on a clause's row leaves that clause's marks alone in the
  figure (the clause and its marks on screen together, no segment switch), Enter on a cancellation's row hatches its
  bhāvas, Esc clears, and the `Conditions` card stays the text form; selecting a
  participant selects the graha everywhere (T-LINK) while selecting a yoga leaves the focus object unchanged;
  `verify()` clean in all three styles, both sizes, both themes.
- **Performance**: yoga change ≤ 400 ms total; overlay ≤ 200 nodes. Cold view switch: 150 ms (R-R), Yogas; no named
  exception (YO1–YO3 are fields of the chart's yogas, no request).
- **Reduced motion**: overlay swaps instantly; Show how steps are discrete.
- **Tradition**: the user's own D1 chart in their chart style is the figure's ground; the list and the conditions
  card are the traditional list and condition table, complete without the figure; the rule line quotes the source in
  its short form and, for an item whose rule a setting chooses, `[<the Settings option's words>]`, never an
  engine id, set as the kit sets a variant tag: `[rule in force]` where those words are the line's source and
  `[rule in force (<their other words>)]` where they begin with it, as `[rule in force (from the Moon only)]` (SCOPE
  C89, C108; INSTRUMENTS T1-09 Rule line).
- **States**: `applicable = 'undetermined'`: refs drawn dotted `--caution` with `applicabilityReason` in `title`;
  absent yogas show the figure of the failing clauses of the groups that fail only (dashed); present yogas their passing
  clauses only. Under an unknown time every drawn bhāva number counted from the varying Lagna, the chart's and the
  figure's, carries the varies mark in every chart style and in the spoken labels (ruling C17, INSTRUMENTS §1.1 item 8).
- **Acceptance (closing pass)**: **S13-A1** the Yoga Figures card leaves no blank band: below the figure's key the
  card ends, or the next content follows, within the card's own spacing at 1440 and 1280 (the prototype left about
  120 px blank at 1440 and about 170 px at 1280 between the key and the rule line; evidence
  `$EV/inst3/final/gate-09-yoga-figures/09-yoga-figures_ref_1440_light_1x.png` and `…_ref_1280_light_1x.png`).
  **S13-A2** Captions fit by fractional measure (§4.11): none clips at 1390 or 1394 px, where the prototype's did.
  **S13-A3** The rule line gains `[disputed]` when a yogas §11 DISPUTED decision shapes the rule, and its checks add
  `disputes named ✓` (INSTRUMENTS T1-09, R-P).

### 6.6 S14 · T1-03 Gocara Strands (Transit, view 4)

- **Phase**: 2A-3 (GO4 via IR-SKY; GO5 via IR-GO; GO6 gutter counts).
- **Files**: `views/Transits.tsx` (the local `at` becomes the tab view instant from the bus),
  `components/NakshatraWheel.tsx` (the shipped transit wheel, from S5 with the Transit files; §3.2),
  `model/gochara.ts`, `instruments/strands/**`, `styles/views/transits.css`, `steps/transits.mjs`,
  `steps/instruments/strands{,.motion}.mjs`.
- **Data**: `TransitLedger` (`events`, `initial`, `saturn{sadeSati, ashtama, kantaka, dhaiya}`, `basis`, `natal`),
  `GocharaRow`, `KakshyaRow`, `ashtakavarga.bav`, `prastara`. Requests GO4 `transitSeries`, GO5 `transitContacts`,
  GO6 `houseFrom` (gutter house numbers). GO4's window is clamped to the ephemeris range before asking, as S10's
  (§6.2; IR-SKY R2); the strands' retrograde spans, stations and sign crossings come from the ledger, never from the
  series (IR-SKY §3.7).
- **Ratify**: R16 (companion switch `Gocara | Ledger`, both traditional; at 1280 the Ref key and the `Bodies` word drop;
  chord tolerance 0.003 px; ledger values used at event instants).
- **Unit tests**: y(λ) = y_ref − k·wrap(λ − λ_ref) with k = H/390 (1.415 px/° at H = 552); for 200 random instants
  per strand |y − y(computeChart λ)| ≤ 0.01°·k; strand paths break at every wrap seam (no segment longer than the
  seam); station circles and sign crossings at x(`jdUt`) with x⁻¹ within 1 s; vakra stretches dashed 4/3 exactly over
  the ledger's retrograde spans; Rāhu/Ketu double hairline; contacts = GO5 contacts with pass numbers, a numeral
  never across a staff line, and a group with no room for its numeral counted (`contactsLeft`), its passes in its
  rings' titles and the spoken list (ruling C19); BAV chips = `bav[g][sign]`; Sāṛhe Sātī zone spans = `saturn.sadeSati.merged`; axis prints `1 px = 0.71°` (exaggeration
  printed). T-FAIL: Ketu ≠ Rāhu + 180°; a station missing from the series window.
- **e2e**: wheel and gocara table visible at 1440 and 1280 (T-TRAD); hover shows the preview line; click commits the
  instant and the companion wheel's transit ring moves (T-LINK through the bus); selecting a ledger row moves the
  instant to its `jdUt`; `[`/`]` step events; `R` cycles the reference with a SHIFT (motion strip); T-EQ counts of
  stations and crossings = ledger events in the window.
- **Performance**: series for the default 36-month window ≤ 150 ms; pan/zoom frame ≤ 8 ms; nodes ≤ 2,500 (canvas
  fallback only if measured over). The Traditional view (the default) draws the strands only when the Strands view is
  first shown, so the strands' first paint is measured in the Strands view's own loads (the prototype's
  Traditional-view gocara figure, 18.3 ms, timed a mount that drew no strands). Cold view switch: 150 ms (R-R),
  Transit with Strands as the tab's segment; the axis, the reference staff and the gutter (GO6 is a pure function)
  paint within it. Named exceptions, issued in this order for the window: the stations, sign crossings and Sāṛhe Sātī
  zones ← the shipped `transitLedger`: 200 ms (150 + 50); then each strand as one series, its path with its widths,
  its BAV chips and its vakra dashes ← the ledger and GO4 (the width class and the chip change at the ledger's sign
  entries and the dashes run over its retrograde spans: INSTRUMENTS T1-03 Marks, R16's ledger values at event
  instants), a `PendingSeries` until both have resolved: 350 ms (150 + 150 + 50); then the contacts ← GO5: 500 ms
  (150 + 150 + 150 + 50).
- **Reduced motion**: reference change SHIFT instant; scrubbing unchanged (user-driven).
- **Tradition**: the transit wheel (natal ring + transit ring) and the gocara table (house from Moon, favourable,
  vedha) stay in the right column at both widths; the ledger table remains the full textual record.
- **States**: unknown time (INSTRUMENTS T1-03 States, R-K): no Lagna (no staff, contacts, reference or house column);
  the natal Candra as its range over the birth date from `unknownTime.arcs` (two edge staff lines and the band between,
  contacts with both edges, the caption `natal Moon varies within the birth date`, the range in the caption and the
  spoken list, never a noon degree); every other natal graha that moves 1′ or more over the day drawn as its day range
  on the companion wheel and not pinnable; the aṣṭakavarga by INSTRUMENTS T1-05's rule (one rule with §6.2): one strand
  width, no BAV chips and no gutter SAV until AV5, and under `Background: Kakṣyā` the focused graha's kakṣyā dots drawn
  where their prastāra cell holds all day and as dotted `--caution` open dots where AV6 lists the cell
  (`ashtakavarga.prastara.<focus>.<C>.<s>`, ruling C9, IR-AV §6.5). `TRANSIT_SEARCH_CLIPPED`: the Śani lane says so at
  its open end; ephemeris range end: `beyond ephemeris`.
- **Acceptance (closing pass)**: **S14-A1** no leader runs behind a label, a chip or a pill (INSTRUMENTS T1-03, the
  Strands label paragraph and the Stations clause). The components under test are the port's: the strands' partner label
  and its leader and the station letters and their leaders (`instruments/strands/**`), and the shipped transit wheel
  (`components/NakshatraWheel.tsx`, natal and transit rings, which S14 takes over from S5, §3.2) beside them in the
  Strands view. Over the Strands-view states in English and `labels=hi`, including `c2` at 2032-06-08 at 1280 and 1440,
  no leader of either enters another graha's label, chip or pill. The prototype's evidence is its own cakra, which the
  port does not carry (§9.2, the 03 row): its relayout and close packing (`ringPlace`) put a leader behind another
  graha's label in 18 of its 53 English Strands states (Śani's label over Sūrya's leader at that instant; evidence
  `$EV/inst3/03-gocara-strands/rev-craft-read-r3/shots-ck/ck-c2-2032-1280-ck.png`, `shots-ck2/`). The stations, the
  partner label with its leader and the retrograde marker are T1-03's as amended (R-P). The companion is the shipped
  Transit view's chart (D1 Rāśi with transits, in the label mode's script; R-B), so GS-K1 and GS-K2 do not carry over.
  **S14-A2** Under an unknown birth time with `Background: Kakṣyā`, the focused graha's kakṣyā dots follow T1-05's rule
  (States above): drawn where their prastāra cell holds all day, dotted `--caution` open dots where AV6 lists the cell
  (`ashtakavarga.prastara.<focus>.<C>.<s>`, ruling C9), and `noNoonValues(id)` passes. The frozen 03 page draws no
  kakṣyā dots under an unknown time (`kakṣyā: bindus undetermined`, `js/03-gocara-strands.js` `kakNote`), a
  frozen-prototype limit (§9.2, the 03 row).

### 6.7 S15 · T1-01 Pañcāṅga Orrery (Pañcāṅga, view 8)

- **Phase**: 2A-3 Day scope (PA1 via IR-SKY; PA2, PA4, PA5 via IR-PA); Year scope after IR-PA3 (2A-4) and, as a
  second entry condition, the rewording of `kshayaFollows` as the kṣaya lunation itself in panchanga §12.2 and in the
  `MasaInfo.kshayaFollows` doc comment (IR-PA3 §9 R4, R9, R11); until both land the Year scope's kṣaya label has two
  readings in its own sources.
- **Files**: `views/Panchanga.tsx` (exports `KeyCap, PanelTitle, useViewKeys, usePlaceFieldKey` kept),
  `components/DayScroll.tsx` (adds an `instant` prop: the instant's 1 px accent now-line), `components/DayParts.tsx`,
  `instruments/orrery/**`, `styles/views/panchanga.css`, `steps/panchanga.mjs`, `steps/instruments/orrery{,.motion}.mjs`.
  The hub disc reuses `components/MoonDisc.tsx` read-only.
- **Data**: `DayPanchanga` (`tithi[]`, `nakshatra[]` with `padaEnds`, `yoga[]`, `karana[]` with `name`, `udaya*`,
  `tithiVriddhi`, `nakshatraVriddhi`, `DayElementSpan.kshaya`, `calendarAyanamsa`, `sunriseDefinition`, `sun`, `masa`,
  `flags.{nearBoundary,polarUndefined}`); under an unknown time `unknownTime.moonNakshatras` (the janma outlines).
  Requests PA1 `sunMoonSeries` (its `phaseK` at the view instant is the hub MoonDisc's phase; the chart's
  `bodies.Mo.phase`, the birth instant's, is not read), PA2 `panchangaCycle`, PA4 karaṇa names (in PA2), PA5
  `yogaVriddhi`, PA3 `calendarYear`. PA1's window is clamped to the ephemeris range before asking, as S10's GO4
  window (§6.2; IR-SKY R2).
- **Ratify**: R14 (tithi and karaṇa bezels share r 113; hands end at r 166; hub MoonDisc r 22; Moon hand r 4 body
  marker; 2 px pakṣa band; pāda ticks 3 px; yoga construction radial; kāla strip in the companion; R14's sunrise
  ticks moved with the udaya layer to Tier 2: R-C, R-L, INSTRUMENTS §3 `Udaya layer`, §10 here), R18 (Play under
  reduced motion), R21 (date field ↔ instant).
- **Unit tests**: at the 480 dial: Sun and Moon hands at F1(λ) in Sky and at `sunTheta(e)` in Sun frame ± 0.01°; tithi
  cell i spans `sunTheta(12i)`…`sunTheta(12i + 12)`; karaṇa 60 cells of 6°, 8 Viṣṭi from `karana.vishti`; 27 nakṣatra
  sectors, 108 pāda ticks, 54-cell and 30-cell rings as INSTRUMENTS T1-01 counts; yoga pointer at F1 of `yogaSum`;
  readout line 3 names exactly the engine's `kshaya`, `tithiVriddhi`, `nakshatraVriddhi` and `yogaVriddhi` flags for
  the cycles in view, under the instant's `sunriseDefinition` (R-J); the Chennai vector (§5.3): at Chennai on
  2026-12-08 at 12:00 IST (Amāvāsyā began at 04:13:04 IST; the new moon is 2026-12-09 06:21:51 IST), line 3 lists
  Amāvāsyā under vṛddhi (`two sunrises (vṛddhi): Amāvāsyā` ⟨format⟩, or its shorter form) under `discCentreRefracted`
  and `upperLimbRefracted` only, and under the default `hinduGeometric` names no kṣaya or vṛddhi for it; line 3's
  precedence (INSTRUMENTS T1-01 Readout) at 486 px on synthetic flag sets: steps (1) to (4) taken in order and only as
  far as needed, every lossless step before the lossy one (part (ii)'s named shorter forms, its none-variant's
  `<limbs>: no kṣaya or vṛddhi` among them (ruling C20), then part (i)'s short form, then part (ii)'s counts), part (i)
  never dropped and no form of it the bare `no udaya` (R-T), and a fail-closed card at step (4); line 4 (R-S) on
  synthetic sets of 1 to 5 near sunrises over 1 to 3 limbs: the soonest one's full date and limb always visible text, the rest as
  `and N more` with each named in its `title`, the widest form fitting 486 px in Latin and under `labels=hi`, the line
  empty and silent with none near, and the readout's height and every line's place the same either way; under an unknown
  time the janma outlines are the `unknownTime.moonNakshatras` entries, dashed with the Varies mark for two or more and
  plain for one, with no noon Moon hand or tick; Hermite hands vs `dayPanchanga` element boundaries within 1 s. MORPH
  Sky → Sun: every mark rotates by −λ☉ along its arc; at f the angle = θ₀ − f·λ☉ (mod 360) ± 1e-9°; the final frame
  equals the cold Sun-frame render. Year: spiral r = 60 + 130·(t − t_start)/(t_end − t_start); adhika arc crosses no
  saṃkrānti spoke; 2026 Delhi Lahiri labels `Adhika Jyeṣṭha` with margin 4.48 h; a label or callout left out is
  counted (`yearLabelsLeft`, `calloutsLeft`) and named on line 5, in the spoken list, Copy as text and the dial's name,
  each form held to the placement, and the Lahiri sweep of every adhika and kṣaya year 1900–2100 at Delhi pinned
  (ruling C21; IN-orrery §13.3). T-FAIL: 59 karaṇa cells; a readout
  naming a kṣaya the engine does not flag.
- **e2e**: limb list, day scroll and calendar lines in the right column (570 / 410 px) unchanged (T-TRAD); T-EQ
  current cell index of each ring = limb-list element, kṣaya/vṛddhi flags = engine; hover a cell → limb row and
  day-scroll segment REVEAL and the reverse; `←`/`→` ±1 h, `⇧` ±1 day, `[`/`]` new moons, `↑`/`↓` ring focus, `N`,
  Space play/pause (no autoplay: T-IDLE); dragging the Moon hand scrubs; the day scroll follows the instant; 2025–2027
  at Delhi and London: the readout's kṣaya / vṛddhi words name exactly the engine's flags (36 instants per place;
  the almanac comparison is IR-PA's, under its named sunrise convention, §5.3, R-J). Year (ruling C21):
  `yearLabelsLeft` and `calloutsLeft` are 0 for 2026 and 2018 at 1440 and 1280, in Latin and under `labels=hi`; for
  1982 in Latin at 1280 × 800 and 1440 × 900, line 5 and the dial's name name a text exactly when the drawing leaves one
  out, and Copy as text is the spoken list with the note (IN-orrery §13.3).
- **Performance**: ≤ 700 nodes; scrub frame ≤ 8 ms (Hermite only); PA1 window = the lunation ± one. Cold view switch:
  150 ms (R-R), Pañcāṅga with the tab's scope; the rings of the frame that does not turn with the Sun (Sky: the sign
  band, the nakṣatra band with the janma outline and the gaṇḍānta points, and the yoga ring; Sun: the tithi and karaṇa
  bezels), the legend and the readout's five line places paint within it. λ☉ and the Moon's phase at the view instant
  come only from PA1 (`DayPanchanga` has no longitude at the instant). Named exceptions, issued in this order: the
  hands and the yoga pointers, the rings that turn with the Sun (Sky: the tithi and karaṇa bezels, F2; Sun: the whole
  dial turns by −λ☉, so the sign and nakṣatra bands and the yoga ring), the hub MoonDisc's phase ← PA1 for the lunation
  ± one: 200 ms; the current cells' outlines, the elapsed wash, line 2 and lines 1 and 5 ← the shipped `dayPanchanga`
  for the day (the day record, the step's `Day record`): 350 ms; lines 3 and 4 and the rule line's `8 Viṣṭi` and `udaya
  ⇔ kṣaya/vṛddhi` checks ← PA2 with PA4's karaṇa names: 500 ms. With Year as the tab's scope (2A-4) the spiral ← PA3,
  issued first: 200 ms, and line 2 and the centre's `Śaka` year ← the day record: 350 ms (IN-orrery §13.1). PA5 is a
  field of `dayPanchanga`.
- **Reduced motion**: Sky ⇄ Sun is instant; REVEALs instant; Play advances in whole-day steps once per second
  (R18) instead of a continuous sweep.
- **Tradition**: the limb list (tithi, nakṣatra, yoga, karaṇa, vāra with end times) stays the authoritative read;
  the day scroll and calendar lines stay; the rule line names `[calendar: <calendarAyanamsa>]`, `[sunrise:
  <sunriseDefinition>]`, `[karaṇa order: <fixedOrder>]`.
- **States**: polar: line 1 the record's own sunrise words (INSTRUMENTS T1-01 Readout: `No sunrise at this place for
  this date`, or `sunrise 11:44 starts this date’s Vedic day` on panchanga §15.14's second-branch record); wherever any cycle lacks an udaya
  classification, line 3 is INSTRUMENTS T1-01's two parts (R-L, R-T): (i)
  `tithi, nakṣatra: not classified (a day of the cycle has no sunrise)` ⟨format⟩, short
  `tithi, nakṣatra: not classified (no sunrise)` ⟨format⟩, in every form and never the bare `no udaya`; (ii) the
  classified cycles' kṣaya / vṛddhi words, or `yoga: no kṣaya or vṛddhi still to come` ⟨format⟩, short
  `yoga: no kṣaya or vṛddhi` ⟨format⟩ (ruling C20; never the comma form `no kṣaya, vṛddhi`, which can be read as
  `vṛddhi present`); fitted to the 486 px line by the Readout's precedence, every lossless step before
  the lossy one: (1) (ii)'s named shorter forms, the none-variant's `<limbs>: no kṣaya or vṛddhi` among them, (2) (i)'s
  short form, (3) (ii)'s counts, (4) fail closed (§1.9) if (i) and (ii) at their shortest still overflow. The spoken
  list, Copy as text and the inspector state (i) in its long form only,
  `<limbs>: not classified (a day of the cycle has no sunrise)`, never a short form and never `no udaya` (R-T). T-STATE
  at 1280 and 1440: a polar place at an instant where some cycles lack the classification and a sunrise near an end is
  flagged, nothing clipped. `nearBoundary` (R-S): line 4 is reserved, the readout's fixed height including it, empty and
  silent when no sunrise is near an end; it names the soonest near sunrise by its full date and limb as visible text
  (`near an end: 2026-12-13 (nakṣatra)` ⟨format⟩) at 1440 and 1280, in Sky and Sun, only the remainder (`and N more`) in
  a `title`, never a count and never month-day alone. Unknown birth time: no Lagna; the janma outline on each
  `unknownTime.moonNakshatras` entry, dashed with the Varies mark when there is more than one and plain when there is
  exactly one; no noon Moon hand or tick. Chart basis ≠ calendar basis: the janma outline keeps the chart's nakṣatra and
  says `janma: chart basis`.
- **Acceptance (closing pass)**: **S15-A1** polar (the prototype's `chart=polar` fixture, Tromsø), at instants where
  only some cycles have an udaya classification, line 3 keeps part (i), `not classified`, for the others (the prototype
  dropped its qualifier, e.g. at 2026-11-12 13:00 CET; evidence
  `$EV/inst3/01-pancanga-orrery/rev-truth-r3/probe/polmix.json`, `polmix2.json`), and T-EQ finds no form of part (i)
  that is the bare `no udaya` (R-T). At that fixture the inspector and Copy as text state part (i) in its long form,
  `<limbs>: not classified (a day of the cycle has no sunrise)`, never a short form (at 2026-11-12 13:00 CET the
  prototype's data leave the tithi and yoga cycles unclassified, `polmix2.json`:
  `tithi, yoga: not classified (a day of the cycle has no sunrise)` ⟨format⟩). **S15-A2** The near-boundary fixture is
  the prototype's: the Pañcāṅga place Howrah, 22.57688 N, 88.31857 E, elevation 8 m, Asia/Kolkata (the app gazetteer's
  row, `resources/geo/places.json` id 1270396, which the generator picked; `data/01-pancanga-orrery-near.js` and the
  render `$EV/inst3/01-pancanga-orrery/rev-truth-r3/basic/near.json` use it), set as the home place, or, with the home
  place unset, as the saved chart's birth place (the Pañcāṅga place is the home place, else the birth place; the
  prototype's reference place, Chennai, is not the fixture); the instant 2026-12-07 10:48 IST; the default settings. Its
  soonest near sunrise is on 2026-12-13 (a nakṣatra end). `steps/instruments/orrery.mjs` loads it as a saved chart with
  a frozen instant; T1-01 States' generator rule picks another if the engine stops flagging it. At that fixture the
  readout names the near sunrise's date and limb at 1440 and 1280, in Sky and Sun; it never reads
  `1 sunrise near an end`, and no form prints month-day alone such as `12-13` (evidence
  `$EV/inst3/01-pancanga-orrery/rev-truth-r3/basic/near.json`, `rev-craft-read-r3/crops/`). **S15-A3** The bare render
  (`?bare=1`, the T-COMP read) sets neither the readout nor the legend (the prototype's bare renders still set its
  readout lines 2–4; evidence `$EV/grade-r3b/`, `$EV/inst3/01-pancanga-orrery/blind-r3/`). **S15-A4** T-PERF in Sky, Sun
  and Year at 1440 and 1280, with the load average recorded: the prototype was in budget at load ≈ 3 and over it at load
  24–34 (evidence `$EV/inst3/01-pancanga-orrery/rev-truth-r3/perf1/report.json`; §9.2). **S15-A5** (R-S) Under the
  near-boundary fixture (S15-A2; `?fixture=near` in the prototype), at 1440 and 1280, in Sky and Sun, the soonest near
  sunrise's full date and limb are visible text on line 4, never only in a `title`, and the readout's height and the
  places of its lines and of the legend equal those at an instant with no sunrise near an end (no layout shift); the
  frozen page keeps its near words on line 3 (§9.2, the 01 row; evidence
  `$EV/inst3/01-pancanga-orrery/rev-truth-r3/basic/near.json`). At S15-A1's polar fixture at 2026-11-12 13:00 CET, where
  the tithi and yoga cycles lack the classification and the nakṣatra cycle flags nothing still to come, line 3 takes
  part (ii)'s none-variant short form `nakṣatra: no kṣaya or vṛddhi` ⟨format⟩ (ruling C20) at step (1), before part
  (i)'s short form or any count, and never fails closed (INSTRUMENTS T1-01 Readout; the long line does not fit
  486 px). **S15-A6** Under an
  unknown birth time the janma outlines are the `unknownTime.moonNakshatras` entries, dashed with the Varies mark when
  there are two or more and plain when there is one, with no noon Moon hand or tick, and `noNoonValues(id)` passes for
  the Orrery (§4.12). T-COMP for T1-01 is clause 1 (R-C), which passed in the closing pass (INSTRUMENTS T1-01
  Comprehension; evidence `$EV/inst-close-result.json`, `closed[0].blind`, the reads in
  `$EV/inst3/01-pancanga-orrery/blind-r3/` and the grade in `$EV/grade-r3b/`).

### 6.8 S16 · T1-10 Sūryāntara Dial (Strength · Gati, view 5)

- **Phase**: 2A-3 (SU1, SU3 via IR-SU; SU2 elongation via IR-SKY GO4).
- **Files**: `views/Strength.tsx` (third segment `Gati`), `shell/viewRegistry.ts` (Strength `subs` gains `gati`;
  taken from S2 after S2 merges), `instruments/suryantara/**`, `styles/views/strength.css`, `steps/strength.mjs`,
  `steps/instruments/suryantara{,.motion}.mjs`.
- **Data**: `bodies[p].{lon, speedLon, retrograde}`, `dignity.combustion[p]` (`combust`, `distanceDeg`, `orbDeg`,
  `measure`, `fellBackToLongitude`), `strength.shadbala[p].cheshta`, `cheshtaKendra`, ledger stations. Requests SU1
  `synodicCycle`, SU2 (`TransitSeries.elongation`), SU3 `CombustionInfo.orbs`. Transit mode's Motion/day comes from
  `computeChart` at the committed instant (never interpolated; `sensitivity: false`, its §5.4 budget ≤ 15 ms). Under an
  unknown time: `unknownTime.window`, with SU2 asked over it and SU1's events inside it (R-U, §5.4; its `maxElongEast`
  and `maxElongWest` events are Me's and Ve's lane and chevron change times, IR-SU §4 item 4), and
  `unknownTime.arcs.<P>.stations`, which each R change time equals (T1-08's station times; unit tests). Where SU1
  refuses a graha's cycle (`DATE_OUT_OF_RANGE`; IR-SU §11 Request 14, rulings C2 and C3; States): each refused graha's
  travel chevron, and Me's and Ve's lane, from SU2's `ElongationSeries.sense` (§5.2; C3, C29), C and R from the chart in
  Birth mode with a known time, from the transit chart in Transit mode, and from `indeterminate`
  (`dignity.combustion.<P>`) and `unknownTime.arcs.<P>.stations` under an unknown time.
- **Ratify**: R15 (legs named by the conjunction they pass, far/near; chevrons for travel direction; label placement
  order, now INSTRUMENTS T1-10's label placement precedence, which settles which rule gives way (R-H); at 1280 the
  legend carries the lane key; cycle almanac in the companion; motion not printed between whole days).
- **Unit tests**: at B = 600 and 520: dots at `sunTheta(e)` ± 0.01° for both directions; asta and vakra arc ends at the
  engine's e ± 0.01°; arcs = SU1 `arcs` in the cycle; clipped ends drawn open; orb rings at ±`orbs.direct` and
  ±`orbs.retrograde`; chevron direction = the `sense` of SU1's leg at the instant, never the sign of SU2's `eRate`,
  which a topocentric parallax flips near a greatest elongation (IR-SU §11 Request 6); no circle for life time (only the
  synodic cycle). T-STATE (unknown time, R-U): each capsule spans the day range of e of IR-SKY §3.9 over
  `unknownTime.window` within 0.01°; each C or R change time is an SU1 `stationRetro`, `stationDirect`, `asta` or
  `udaya` event inside the window within 1 s, and each R change time equals the station in
  `unknownTime.arcs.<P>.stations` (T1-08's station times, §6.9) within 1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s
  for Sa (IR-SU §4), under geocentric settings until IR-SU Request 7 lands; for Me and Ve the lane and the chevron
  change exactly at each SU1 `maxElongEast` or `maxElongWest` event inside the window within 1 s, the capsule running
  along one lane to the ±GE connector and back along the other, with one lane and one chevron for the whole day where no
  such event falls in it (SU1-UT-3: far side until 20:05, near side from then); Motion / day reads `undetermined` in the
  Varies mark and no Motion / day range is printed, the mean nodes' rows excepted, which print as known (C15). T-STATE (a refused cycle): IR-SU Request 14's test charts, as
  INSTRUMENTS T1-10 Tests lists them (1800-06-01 known and unknown, Mars, Jupiter and Saturn a west chevron from
  `sense`; 2399-06-01, Jupiter a west chevron from `sense`; the mixed days 1801-10-23 and 2399-10-01, Mars refused all
  day, a west chevron from `sense`; 2399-04-01 known, Venus near lane and west chevron from `sense.atStart`; 2399-02-16
  unknown, `far side until 14:52, near side from then`; 2399-10-03 unknown, Mercury far and east all day; Transit at
  1801-10-01 12:00 UT, Mars from the transit chart, a west chevron from `sense`; Transit at 2399-11-20 12:00 UT, Mercury
  near and west, Venus far and east, Mars and Jupiter west, each from `sense`; Transit at the edges of the transit
  chart's span (SCOPE C90: `setInstant` holds the tab's instant to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT, read
  to the millisecond): the dial's `→` from 2399-11-30 00:00:00 UT and `←` from 1800-02-01 23:59:00 UT leave the instant
  where it was, the kit's status announcing the range message and the dial nothing of its own, and `→` from 2399-11-29
  23:59:00 UT and `←` from 1800-02-02 00:00:00 UT move it (the dial stands at the start of a minute; the last
  millisecond on either side is `setInstant`'s own test); the Request 16 days (its geocentric half has landed) and the
  Request 7 day once it lands): every refused graha drawn, its track plain with no arc, `beyond ephemeris` in its title,
  spoken list and Copy as text. T-FAIL: combust flag contradicting distance ≤ orb; Sun not at the
  top.
- **e2e**: Strength opens on Ṣaḍbala (T-TRAD); Gati shows the motion table (From Sun, Motion/day, State C/R, Orb,
  Ceṣṭā) beside the dial at 1440 and 1280 (Motion/day dropped at 1280, stated in the inspector); T-EQ From Sun, C,
  R = motion table = planet table chips; `↑`/`↓` graha, Enter focus shared with the tab and the Graha inspector's
  combustion hero; Birth ⇄ Transit and `←`/`→` ±1 day in Transit (the time bar's instant, `at … · Now N`, I5).
- **Performance**: ≤ 600 nodes; series ≤ 150 ms; scrub ≤ 8 ms and first paint ≤ 50 ms at 1440 and at 1280 (S16-A5). Cold
  view switch: 150 ms (R-R), Strength with Gati as the tab's segment; Birth's tracks and orb rings (SU3 is a field) and
  the motion table come with the chart. Each dialled graha is one series: its dot, its label with its travel chevron,
  its `C` / `R` superscripts and its cycle (its legs, asta and vakra arcs and events). The chart carries the
  superscripts' facts, `bodies[p].retrograde` (which the engine sets from the sign of `bodies[p].speedLon`,
  `motionState` in `src/engine/ephemeris.ts`) and `dignity.combustion[p].combust`, but not the label's: the chevron's
  direction is the `sense` of SU1's leg at the instant (not the sign of `eRate`; IR-SU §11 Request 6), which
  `ChartResult` does not have and the renderer does not derive from the two speeds (INSTRUMENTS §1.12); label rule 2
  places the label by the graha's own arc end ticks (SU1 `arcs`); and Me's and Ve's lane is SU1's `legAt`. So no dot
  paints from the chart alone: the dot, the label and its glyphs are one series pending on the graha's SU1 call
  (INSTRUMENTS T1-10 T-COUNT). Named exceptions: the six grahas ← their SU1 calls, issued Me and Ve first, then Sa, Ju,
  Ma and Mo: the k-th at k × 150 + 50 ms (200 ms for the first, 950 ms for the sixth). In Transit mode the view issues
  first the shipped `computeChart` at the committed instant (`sensitivity: false`, ≤ 15 ms, §5.4; not slow by itself),
  so the motion table, its Motion / day included, paints within the 150 ms (34 + 15 + 50 = 99 ms), its cells that read
  that chart the named exception `Transit chart` at 15 + 50 = 65 ms from the view's first request (SCOPE C96;
  IN-suryantara §9 delta 80; the e2e step's `viewSwitch`); then GO4 with SU2 elongation (each dot's e at the instant),
  then the SU1 calls in the same order: each graha ← GO4 and its SU1 call, the k-th at 15 + 150 + k × 150 + 50 ms (365
  ms to 1,115 ms). Under an unknown time (`Birth day`) the motion table's From Sun ranges ← GO4 with SU2 over
  `unknownTime.window`: 200 ms; each graha's capsule (Me's and Ve's lane and chevron from the legs of the graha's SU1
  replies over the window, IR-SU §4 item 4), its label with its chevron, its cycle and its C
  / R change times ← GO4 and the graha's SU1 calls (at the window's start, and at its end where a new cycle begins in
  the day), landing with the last of them: (n + 1) × 150 + 50 ms for the n-th SU1 call. The motion table's Motion / day
  reads `undetermined` there and waits on nothing. A graha whose SU1 call is refused lands with that refusal in its
  refused state (INSTRUMENTS T1-10 States), never pending for good; a refused graha in Birth mode with a known time
  waits on one more GO4 `elongation` request for its chevron, and Me's and Ve's lane (its `sense.atStart`; C3, C29),
  issued after the refusal: that graha lands within one more 150 ms step of its SU1 figure.
- **Reduced motion**: nothing tweens (SCRUB only); unchanged.
- **Tradition**: the motion table is a traditional table built from the planet table's own columns and stays on
  screen; the planet table's C/R chips are the same values; the rule line cites astro-core §7.2 and names `[orb
  <measure>]`.
- **States**: Sun, Rāhu, Ketu are not dialled (listed in the table with `—` and the reason); `fellBackToLongitude`: tag
  in `title` and on the rule line; unknown birth time (INSTRUMENTS T1-10 States, R-K, R-U): `Birth day`, each graha a
  hollow `--caution` capsule from the least to the greatest e of the SU2 interpolant over the birth day
  [`unknownTime.window` start, end] (GO4 with `elongation`; the day range of IR-SKY §3.9); C and R for the whole day or
  from / until the local time of an SU1 event of kind `stationRetro`, `stationDirect`, `asta` or `udaya` inside the
  window (SU1 asked at the window's start, and again at its end where the first reply's cycle ends inside the window);
  under `combustion.measure = 'kalamsha'` SU1 lists no asta or udaya, so C reads varying for the whole day from the
  unknown-time key `dignity.combustion.<P>`, with no change times (IR-SU §2.4 item 6, §11 Request 6); for Me and Ve the
  lane and the travel chevron from the legs of those replies over the window, never from `legAt` alone (its value at the
  window's start): a `maxElongEast` (far lane, east, to near lane, west) or `maxElongWest` (near, west, to far, east)
  event inside the window changes both at its local time, the capsule runs along one lane to the ±GE connector and back
  along the other, and the label, the spoken list and Copy as text state the change (`far side until 20:05, near side
  from then` ⟨format⟩, IR-SU vector SU1-UT-3), never one lane and one chevron for the whole day (R-K); the motion
  table's From Sun is the same interpolant's day range, and its Motion / day reads `undetermined` in the Varies mark
  until the engine's `speedLon` day range ships (INSTRUMENTS §5 engine notes, D24), as T1-08's Motion does, except
  the mean nodes' rows, whose motion holds all day and prints as known (ruling C15: one rule in
  `planetFacts.cellVaries`, read alike by the Grahas table, the Inspector and this table); the graha
  inspector in day ranges (Motion `undetermined`; the distance from the Sun, under `combustion.measure = 'longitude'`,
  the range [min, max] of |e| over the SU2 interpolant in `unknownTime.window`, and under `'kalamsha'` `undetermined` in
  the Varies mark); no noon value; a new synodic cycle inside the day drawn as T1-10 says. A refused cycle (IR-SU §11
  Request 14; C2 and C3; INSTRUMENTS T1-10 States, which this follows): in Birth mode with a known time and in Transit
  mode, a graha whose SU1 call is refused; under an unknown time, a graha whose call at the window's start, or at its
  end, is refused, and then for the whole day, the first reply's served part included (C2). Its track is plain, with
  no asta or vakra arc and no arc end ticks, and `beyond ephemeris` is in the label's title, the spoken list and Copy
  as text; every refused graha's chevron, and Me's and Ve's lane, follow SU2's `sense` (C3, C29: east for Mo, west for
  Ma, Ju and Sa, never turning); in Birth mode with a known time the dot, C, R and the motion table's row are the
  chart's; in Transit mode, whatever the natal birth time, the transit chart's; under an unknown time the SU2 capsule
  and From Sun range as for a served graha, C the chart's for the day only where `dignity.combustion.<P>` is not in
  `indeterminate` (else varying, no change times), R the chart's for the day only where
  `unknownTime.arcs.<P>.stations` is empty (else varying, its change times those stations).
  Strength's Viṃśopaka panel (this package's `views/Strength.tsx`) under an unknown time prints each graha's score and
  grade as the Vargas view's Viṃśopaka bala table does (ruling C7, §6.1 States): VA2's day range `lo–hi`, the score
  alone where `lo = hi`, `undetermined` where VA2 gives none, read through `vargaView`'s `vimshopakaDay`
  (IN-strata §10).
- **Acceptance (closing pass)**: **S16-A1** Label rules 1–4 of T1-10 (never across the Sun; never on its own drawn track
  past its own arc end tick, tested against the lane as drawn at that angle; never in the hub keep-out or over other
  text or dots; `RING_MAX` gives way) and its rule 5's ranked tiers (ruling C22: a label on another graha's track and a
  leader along its own counted in `labelsOnTracks` and `leadersAlongOwn`, the sweep's reading of the drawn scene equal
  to both counts, none at the reference birth), with one label and one chevron per graha in every frame, over
  whole-day and fractional-instant sweeps (2-hour steps) of Transit mode at the six widths and under `labels=hi`; and on a cold
  switch, in Birth and in Transit mode, no graha's dot is drawn before its label and chevron: each graha's dot, label,
  chevron and `C` / `R` land together, all six with the last of the six SU1 calls (IN-suryantara §9 delta 72;
  `suryantara.test.ts`, delta 72's 720 landing orders), each a `PendingSeries` until then (Performance above;
  INSTRUMENTS T1-10 T-COUNT). The prototype put labels across the Sun or on their own track on several Transit days, and
  dropped Budha's label at days 660.167–660.5 at 1280 (`at=2461642.054166667`); its gate never loaded a sweep or a
  fractional instant (evidence `$EV/inst3/10-suryantara-dial/rev-truth-r3/shots/`,
  `rev-craft-read-r3/crops/B_d660.333_Me_top.png`, `crops/B_hid662_1280_top.png`). **S16-A2** Rule 2's test is the lane
  as drawn: Budha's and Śukra's lanes span only [−GE, +GE], and the prototype's `ownApart` tested the radius only,
  moving Budha's label to the morning side on days 121 and 591 (evidence `rev-craft-read-r3/crops/A_z121_1440_me.png`,
  `A_z591_1440_wide.png`). **S16-A3** On every deep-link or `?at=` load the time bar's pill names the instant the dial
  shows (the prototype's read `Now 2026-12-07 10:48 IST` while the dial showed another instant; 03 fixed the same by
  setting the instant through the bus after mount; evidence `rev-craft-read-r3/pill/res.json`). **S16-A4** (ruling C65,
  its port form) An instant outside the charts' range reached through the bus is refused and stated: `setInstant`
  refuses a step out of [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT, the kit's status announcing the range message
  (SCOPE C90), and an instant the bus holds that the engine does not chart (now under a clock outside the span) draws no
  graha and states `beyond ephemeris` (IN-suryantara §9 deltas 50, 75 and 88; `suryantara.test.ts`, its S16-A4 and delta
  75 cases; the e2e step's edge block; `kit/bus.test.ts`). There is no `?at=` deep link. **S16-A5** T-PERF: scrub p95 ≤
  8 ms and first paint p95 ≤ 50 ms at 1440 and 1280. The prototype failed on a quiet machine: scrub 12.2 / 11.5 ms and
  first paint 62.0 ms at 1280 in the final run, and scrub 10.3 / 13.5 ms and first paint 59.8 ms at 1280 in the
  critique's run (evidence `$EV/inst3/final/gate-10-suryantara-dial/`, `$EV/inst3/critic3/gate-10-suryantara-dial/`,
  `$EV/inst3/10-suryantara-dial/gate-r3/`). **S16-A6** Under an unknown birth time no Motion / day range is printed
  before the engine's `speedLon` day range ships (D24; R-U): the motion table, the graha inspector, the spoken list and
  Copy as text read `undetermined` in the Varies mark (the mean nodes' Motion / day as known, C15), and
  `noNoonValues(id)` passes. The graha inspector's distance
  from the Sun is, under `combustion.measure = 'longitude'`, the range [min, max] of |e| over `unknownTime.window` by
  IR-SKY §3.9 (equal to it within 0.01°), and under `'kalamsha'` reads `undetermined` in the Varies mark, never one
  value (INSTRUMENTS T1-10 States).

### 6.9 S17 · T1-08 Bhāveśa Web (Overview slot option)

- **Phase**: 2A-3 (OV1, OV2 via IR-OV). OV3 chalit later.
- **Files**: `views/Overview.tsx` (the `overviewSlot2` card accepts `'bhavesha'`; picker chip `Bhāveśa`),
  `components/PlanetTable.tsx` (the Owns column reads `bhavesha.houses`, no derivation), `instruments/bhavesha/**`,
  `styles/views/overview.css`, `steps/overview.mjs`, `steps/instruments/bhavesha{,.motion}.mjs`. Settings label from
  S8 (§8).
- **Data**: `houses`, `bodies`, `yogas.yogas[]` (`parivartana.maha|khala|dainya` with `participants`). Requests
  OV1 + OV2 `ChartResult.bhavesha`, its reference the Lagna, or the Moon when the time is unknown and every sign holds
  over the day (R-N). Occupants within a bhāva in the companion chart's order: by degree with the time known, in graha
  order under an unknown time (C80).
- **Ratify**: R4 (placement: the `overviewSlot2` card, D1 stays in slot 1, Candra in slot 2), R12 (fan slots on a
  6 px chord, end moves ≤ 55°/75°, tip tangent ≤ 25°, departure ≤ 60°, arrowheads 5×3 / 6×4 / 6.5×4.5; focus 2 px
  accent; arrivals `--text-1` (text-2 dark); terminal rims in ink; word placement and corner key, its rows 20 px
  apart). **Ruled** (§9): the
  follow uses an existing motion token (`--dur-explain`, `--ease-standard`); the cubic-bezier(.45, 0, .55, 1)
  exception is rejected; no new easing.
- **Unit tests**: at s = 324 and 270: node centres exactly at `countTheta(k)` (≤ 0.01°, both directions); 12 threads
  including loops; each thread from h to `lordHouse`; exchange pairs = `parivartana.*` items = `bhavesha.exchanges`
  (check); count tags = `countFromHouse`; readout text from OV2 (`Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2` on
  CHART1); no thread crosses a label or numeral (`labelStrokes`), 0 overflow chips; Follow hops = `paths[h]`.
  Inspector under unknown time (T-STATE): Latitude = `latLo` and `latHi` as printed (one value where they print alike;
  a fixture with a graha whose ends print alike and one whose ends differ), never the noon `bodies.<P>.lat`; Motion
  `undetermined` with a direction word exactly where `stations` is empty and the station times exactly where it is
  not, never the noon `speedLon`. T-FAIL: 11 threads; exchanges ≠ yoga items; a noon latitude or speed printed under
  an unknown time.
- **e2e**: the slot picker offers `Bhāveśa`; D1 stays in slot 1 (T-TRAD); node focus = bhāva focus: the D1 chart fills
  bhāva X and the inspector opens Bhāva X, and selecting a bhāva in D1 focuses the node (T-LINK); thread hover
  highlights the lord in the planet table; `F` follows one hop per press (motion strip), starting at the focused
  bhāva, else at a selected graha's bhāva (counted from the web's reference), else at bhāva 1; planet table
  Owns = engine.
- **Performance**: ≤ 300 nodes; first paint p95 ≤ 50 ms at 1440 and 1280 (S17-A1). Cold view switch: 150 ms (R-R),
  Overview with Bhāveśa in slot 3; no named exception (OV1 and OV2 are in the chart, no request).
- **Reduced motion**: Follow hops are discrete (the dot appears at each node); focus REVEAL instant.
- **Tradition**: the D1 chart in slot 1 and the bhāva inspector (Lord, Occupants) are the companion and stay; every
  thread is a lordship stated in the inspector and in the planet table's Owns column, from the same OV1 field.
- **States** (INSTRUMENTS T1-08 States, ruling R-N; R19 as amended): unknown time with every sign held over the day:
  the web counts from the Candra lagna (OV1 and OV2 with the Moon as reference); the frame reads `from Candra lagna ·
  Lagna undetermined`; an exchange is drawn without its class word; occupants are a listing only, with no degree for a
  graha that moves over the day; a combust C the engine leaves undetermined reads `combust at local noon` in the
  shared Varies mark (SCOPE W16); nothing claims an order kept or a combustion span over the day. Unknown time with a
  sign that changes during the day: the S1 unknown-time banner text replaces the web (R19). Polar: the web counts from
  the engine's D1 Lagna, with a `polar Lagna` tag in the words of `SENSITIVITY_LAGNA_POLAR`. Inspector under unknown
  time (INSTRUMENTS T1-08 States): Latitude prints its day range from `unknownTime.arcs.<P>.latLo` to `latHi` (UT-8,
  W14) in the Varies mark, each end in the Latitude format, joined by `to`, and one value where both ends print alike
  (D24); Motion reads `undetermined` in the Varies mark (no `speedLon` day range yet, INSTRUMENTS §5), with a
  direction word only where `arcs.<P>.stations` is empty and the station times (`station at 14:20` ⟨format⟩) where it
  is not; a node's Latitude, and with mean nodes its Motion, as with the time known; in every state a node's Latitude
  reads `a node: on the ecliptic`. The mean-node exception lives in `planetFacts.cellVaries` alone (ruling C15): the
  Grahas table's own `vy` override (`motionHolds`) is removed and `test/ui/planetTable.test.ts` follows, so the Grahas
  table, the Inspector and the Gati table read the same.
- **Acceptance (closing pass)**: **S17-A1** T-PERF first paint p95 ≤ 50 ms at 1440 and 1280 with the load average
  recorded, and IQ re-runs it under load: the prototype passed at load ≈ 3 with medians of 33–37 ms, but a
  closing-pass review saw p95 over 50 ms in 2 of 3 runs at load 9.5–17, and one gate measured 65.5 ms at 1440
  (evidence `$EV/inst3/08-bhavesha-web/gate-r3/`, `$EV/inst3/08-bhavesha-web/rev-craft-read-r3/perf-*.txt`,
  `$EV/inst3/critic3/gate-08-bhavesha-web/`). **S17-A2** The unknown-time and polar states above, against the engine
  and the oracle. **S17-A3** Follow from a graha and the 20 px key-row gap, as above. **S17-A4** The focus sweep
  passes without the stale-capture flake (§4.12). **S17-A5** The inspector's Latitude under an unknown time is the
  engine's day range (States, unit tests): the frozen prototype prints `undetermined` with
  `no day range from the engine` (`js/08-bhavesha-web.js` `CONT_WHY`), which the engine's `arcs.<P>.latLo` and `latHi`
  make wrong for Latitude (a frozen-prototype limit, R-H; it stays right for Motion).

### 6.10 S18 · T1-02 Bhāva River (Daśā, view 3)

- **Phase**: 2A-3 (DA1 via IR-DA; DA4 and GO4 via IR-SKY; GO1–GO3 via IR-GO; OV1 for "Lords in the natal chart");
  2A-4 DA2 caution bands, DA3 semantic zoom without per-parent calls, opt-in rows (Yoginī, Aṣṭottarī, Cara MD+AD).
  ST1 events band is Tier 2.
- **Files**: `views/Dashas.tsx` (lanes panel segmented `Periods · Bhāva`), `components/{Dasha,DashaTimeline,
  DashaInspector}.tsx` (the treegrid gains `Link to X`; `BetweenLords` reads DA4), `model/dasha.ts` (remove
  `signCount`), `instruments/river/**`, `styles/views/dashas.css`, `steps/dashas.mjs`,
  `steps/instruments/river{,.motion}.mjs`. `steps/dashas-clock.mjs` untouched.
- **Data**: `DashaTree` (`periods`, `children`, `startJdUt`/`endJdUt`, `beforeBirth`, `balanceYears`,
  `seedSensitivity`, `applicabilityRule`), `dashaAt`, `expandDasha`, `dignity.grahaAspects`, `ashtakavarga.sav`,
  `houses`. Requests DA1 `bhavaLinks`, DA2, DA3, DA4 `lordRelation`, GO1 `transitSignSpans`, GO2
  `gocaraAspectSpans`, GO3 `doubleTransitSpans`.
- **Ratified** (§9): R11 (opens on Periods in the app, Bhāva the second segment; no bhāva kāraka row until sourced; key and yyyy-mm on one line; no
  events band; controls in the card row; at 1280 the Source and Within-parent columns drop; window steps are SHIFTs;
  A1 hysteresis; geometry: relation strip 12, AD 70, PD 112, lanes 27, bracket 4, rail 2 after a 2 px gap, body 288;
  trimmed head fact line). The tree columns `Link to X` 100 + `6/8/12` 44 are superseded (R-P, INSTRUMENTS T1-02): one
  `Link to X` column at its widest cell (139 px measured on the prototype's reference charts, the rail's `L8 from 10`
  included), shown from 1600 px; below that the river, its titles, the period inspector's Link rows and sr-only cells
  carry the link.
- **Unit tests**: at W = 902 and 742 and zooms {120 y, running MD, AD, 1 month}: every boundary x maps back to
  `startJdUt` within 1 s (8-decimal coordinates); segments per row = engine children in the window; solids = DA1
  `rules ∨ occupies`; tint = `aspects`; rail = `rulesDusthanaFromX`, written `L<n> from X`, never a bare ordinal; a
  rail whose `dusthana` reason has a non-null `qualifier` drawn dotted with its ring (open `excepted`, filled
  `disputed`) and its words in the title, the spoken list and Copy as text, read from `qualifier`, never from `source`
  (rulings C5, C31 and C54, INSTRUMENTS T1-02 Link body; the words by `occupies` and `rules`, IR-DA §5); the
  all-three row's marks = the spans where the MD, AD and PD lords all rule or occupy X (DA1), with its pointer
  `next YYYY-MM ±N d ›` / `‹ last YYYY-MM` where it fits (±N d only while the time is not exact) and
  `none in this life` with no span; transit bar ends = GO1/GO2 span ends within 1 s; DA2 band
  half-width = |shift|·W/(t₁ − t₀) ± 0.25 px; A1: a segment narrower than its key is fill only with a `<title>`; a
  lane whose median segment < 2 px is a 1 px midline with `below resolution · zoom in`; the relation strip n/m = DA4.
  T-FAIL: Σ MD ≠ 120 y; a gap between contiguous boundaries.
- **e2e**: Periods is default and the tree is always visible (T-TRAD); T-EQ the tree's `Link to X` column (below
  1600 px the period inspector's Link rows and the sr-only cells) = the river for every visible period; no bare ordinal
  or bare `6/8/12` after a graha or a link verb in the card, the tree, the inspector or the spoken list (R-P); the
  empty-lane words step `no relation to X in view` (+ ` after birth`) → `none in view after birth` → `none`, and the
  gocara legend `in X · aspects X in transit · double transit` → `… · double transit` → `in X · aspects X · both`, by
  width; `A` / `⇧A` move to the next / last all-three span; the relation strip's ▾ / ▵ are spoken in words; the
  promise card's mean reads `mean 28.0` (R-I); selecting a segment selects the tree row and the period inspector, and
  the reverse; X picker sets the bhāva focus (Overview fills it if visited); `←`/`→` sibling, `↑`/`↓` level, `[`/`]`
  boundary, `+`/`−` zoom, `N` now; X or Ref change SHIFT (motion strip); "Between the lords" n/m = DA4. Under
  Devanagari numerals every figure the river writes, in the card, its titles, the tree's and the inspector's link
  cells and words, the spoken list, Copy as text and the rule line's checks, takes the setting's digits, and every
  citation (`BPHS 26.2–5; ch. 52–60`, `BPHS 34.2–7`, `PD 15.1`) keeps its Latin digits (ruling C23; INSTRUMENTS §1.10;
  IN-river).
- **Performance**: ≤ 1,500 nodes at the 120-year zoom; pan/zoom frame ≤ 8 ms; GO1 120 y ≤ 500 ms. Cold view switch:
  150 ms (R-R), Daśā with the tab's segment; on Periods (the default) no named exception. On Bhāva the stack's MD and
  AD rows, the relation strip (DA4, a pure function) and the natal lords (OV1, in the chart) paint within it, and the
  named exceptions, issued in this order for the window in view (never the 120-year GO1 call), are: the link bodies,
  tints and rail ← DA1: 200 ms; the PD row ← the shipped `expandDasha`, one call per AD in view (nine at the default
  zoom, the running MD; 9 × 15 = 135 ms, slow together): 335 ms in 2A-3, or one DA3 call in 2A-4: 350 ms; the
  all-three row and its pointer (the spans where the MD, AD and PD lords all rule or occupy X) ← DA1 and the PD row:
  335 ms in 2A-3 (350 ms in 2A-4); the gocara lane ← GO1, then GO2 for Ju and for Sa, then GO3: 485, 635, 785 and
  935 ms in 2A-3 (500, 650, 800 and 950 ms in 2A-4); in 2A-4 the DA2 caution bands: 1,100 ms.
- **Reduced motion**: SHIFT instant; link-body cross-fades instant; pan/zoom unchanged.
- **Tradition**: the daśā treegrid stays below the card, always visible, with its periods, dates and inspector; the
  river's facts are readable as text in the `Link to X` column; the rule line cites `BPHS 26.2–5; ch. 52–60` and
  tags `gocara aspects: K. N. Rao` (kind modern, said by the kit).
- **States**: unknown time: the S4 candidate chooser replaces the stack until a candidate is picked; X not
  resolvable within ±U: `X depends on birth time within ±15m` in `--caution` and links dotted; polar Lagna: Ref forced
  to Candra and says so.
- **Acceptance (closing pass)**: **S18-A1** the prototype's open items were all in the spec, which now describes the
  page (R-P): every e2e check above that names R-P or R-I is one, against the page's own output (evidence
  `$EV/inst3/02-bhava-river/rev-truth-r3/rail.txt`, `spk.txt`,
  `$EV/inst3/02-bhava-river/rev-craft-read-r3/D/resD.json`).

---

## 7. Sequence and gating

### 7.1 Phases

| Phase | Runs | Starts when | A package merges when |
|---|---|---|---|
| 2A-0 | P0 ∥ IK ∥ IC (alongside S1–S8) | Wave 1 accepted (S1–S8 start rule) | IK: kit tests + T-AUDIT on a kit demo mount in vitest + full gate. IC: full gate with 0 behaviour change (500-case 0 mismatches, sweep unchanged), every new channel returns `NOT_IMPLEMENTED` through IPC and mock, epoch-0 settings upgrade test. P0: review round done, baselines captured, ratification list answered by the owner |
| 2A-1 | IR-* in order GO4/PA1/GO6/DA4 (IR-SKY) → PA2/PA4/PA5 (IR-PA) → SU1/SU3 (IR-SU) → OV1/OV2 (IR-OV) → DA1/DA2/DA3 (IR-DA) → GO1/GO2/GO3/GO5 (IR-GO) → YO1–YO3 (IR-YO) → BT1/BT2/BT5/VA1/VA2 (IR-BT) → JA1–JA4 (IR-JA) → AV1–AV4/AV6 (IR-AV) → PA3 (IR-PA3); all parallel after IC, priority by this order when agents are scarce | IC merged | spec delta first; TS + "+O" oracle from the delta only; ≥ 1 external vector per rule; oracle pytest; 500-case cross-check 0 mismatches including the new dump key; variant sweep; bench budget (§5.4) |
| 2A-2 | S9, S10 base, S11 base, S12 base, S13 rings | IK merged; P0 ratified; host package merged (S6 for S10/S11, S1 for S12, S2 for S13; S9 needs none); S12 also IC (BT6) | full gate + the instrument's T-tests + T-TRAD/T-LINK/T-IDLE; the host's existing e2e step passes unchanged (§2 principle 1: its value, count, name and order checks; the geometric checks ruling C10 re-anchors in `steps/ashtakavarga.mjs` excepted) |
| 2A-3 | S14, S15 Day, S16, S17, S18, S13 figures | the instrument's IR packages accepted (S14: IR-SKY, IR-GO; S15: IR-SKY, IR-PA; S16: IR-SKY, IR-SU, S2 merged; S17: IR-OV, S12 merged; S18: IR-DA, IR-SKY, IR-GO, IR-OV, S4 merged; S13 figures: IR-YO) | as 2A-2 |
| 2A-4 | deferred layers: S10 (AV1–AV4, AV6), S11 (JA1–JA4), S12 (BT1, BT2, BT5), S9 (VA1, VA2), S15 Year (PA3), S18 (DA2, DA3, opt-in rows) | the layer's IR package accepted | as 2A-2, plus the layer's T-tests |
| 2A-5 | IQ | S9–S18 merged through 2A-3 (a 2A-4 layer merged later re-runs IQ's rows for its instrument, §7.2) | per instrument: the §1.14 table light and dark at 1440 and 1280; frame strips for every MORPH/SHIFT; ≥ 2 adversarial detail-QA rounds, repeated until 0 serious findings; a family review side by side against the P0 reference renders (same card, type, lanes, ink); IAST check (ruling 14: `ṃ` for anusvāra, `saṃkrānti`); a **VoiceOver pass per instrument** on the packaged app (R-Q): open the host view, move VoiceOver to the instrument, hear its accessible name, step every listed key and hear each value and announcement, read the spoken list and compare it with Copy as text and `axTree(id)` (§4.12), follow the companion link both ways, and repeat under an unknown birth time; findings recorded per instrument; the cold view switch of §6 (R-R) measured on the packaged app, each named exception within its figure |
| 2B | INT | IQ done | INT folds `docs/spec/redesign/{IK,IC,IR-*,IN-*}.md`, A1–A8 into DESIGN and `display.md`, refreshes screenshots |

Aṣṭottarī `pakshaDayNight` ±U applicability (SCOPE C99 item 11) is deferred to 2B; in 2A the Bhāva River leaves the word
unmarked.

### 7.2 Critical path and parallelism

**Recomputed 2026-12-09 (R-Q; spec round 3 adds IK's prefetcher and pending state, +0.5 d, R-R).** P0 is closed (§9.2)
and off the path: no prototype reopens, and the six that did not converge (01, 02, 03, 06, 08, 10) carry their open
defects as acceptance tests inside S15, S18, S14, S12, S17 and S16, which the §3.1 estimates now include. Two chains
are within a day of each other:

- IK (4.5 d) → S12 (4 d) → S17 (2.5 d) → IQ (3.5 d) ≈ **14.5 working days**, the longer, assuming S1 has merged by the
  time IK does (S12 takes the Overview files from S1) and IR-OV is accepted by then (IC 1.5 d + IR-OV 1.5 d). S17
  waits for S12 because both own `Overview.tsx` (§3.2).
- IC (1.5 d) → IR-SKY (2 d) → IR-GO (2.5 d) → S18 (4 d) → IQ (3.5 d) ≈ 13.5 working days. IR-DA and IR-OV run
  alongside IR-GO, so S18 waits only on the slowest of the three.

IQ runs after the 2A-3 packages; 2A-4 layers re-run IQ's affected rows (not on the path). The S12 BT layers (2A-4) are
unchanged and come after the path: they need the Overview files back from S17 (§3.2), so they start after S17 merges
and after IR-BT is accepted (+1 d). The largest new schedule risk off the path is S16 (3.5 d from about day 4.5, once
IK, IR-SKY and IR-SU are in): its label and perf acceptance tests (§6.8) are page work the prototype did not finish.
2A-2 instruments run while 2A-1 engine work proceeds. At most four S9–S18 agents and four IR pairs run at once, so
file ownership stays disjoint and review capacity matches.

### 7.3 Gate commands (every package)

1. `npm run typecheck && npm run lint && npm test`
2. oracle pytest (`oracle/tests`)
3. the 500-case cross-check: `oracle/gen_cases.py` → `scripts/dump-ts.mjs` → `oracle/dump.py` → `oracle/compare.py
   --stats`, 0 mismatches
4. `npm run oracle:sweep` (the package's variants)
5. `$SCRATCH/e2e.sh <shots-dir>` (the serialised e2e wrapper, not in the repo) with `<shots-dir>` under `$SCRATCH`,
   0 failures, 0 console errors; never `docs/screenshots/`
6. engine packages: `npm run bench:host` within §5.4 budgets

---

## 8. Requests to other packages

| To | Request | Needed by |
|---|---|---|
| S1 | One hook call in `components/Inspector.tsx` that renders sections from `instruments/kit/inspector.ts` (graha combustion hero, bhāva lordship, period links, birth-time hero) | S12, S16, S17, S18 (2A-2) |
| S1 | Planet table hand-off to S17 after merge; Overview files hand-off to S12 | 2A-2 |
| S2 | Keymap scope `instrument` with element rows for every instrument key (§6); ratified Strata key; the Yogas view hand-off to S13; `viewRegistry.ts` hand-off to S16 for the Gati sub | 2A-2 |
| S4 | Daśā files hand-off to S18 after merge | 2A-3 |
| S5 | Start from IK's first commit (`sunTheta`, `countTheta` in `model/wheel.ts`), which lands before S5 starts; keep the `Panchanga.tsx` exports `Transits.tsx` imports; hand off the Transit files (with `components/NakshatraWheel.tsx`) to S14 and the Pañcāṅga files to S15 after merge | 2A-0, 2A-3 |
| S6 | Aṣṭakavarga and Jaimini files hand-off to S10 and S11; Strength files to S16 | 2A-2 |
| S7 | BirthForm Sensitivity block gains `Expand`, which opens the Overview in the Sandhi state after compute (calls the bus) | S12 |
| S8 | Label and help for `display.ui.overviewSlot2 = 'bhavesha'` (`Bhāveśa Web`, SCOPE C69); the reduced-motion help text names the instrument behaviour | S17 |
| Time bar owner (U1b shell) | I5: the time bar carries the view instant (`at <date time> · Now N` beside the MD/AD/PD chain when not now; `N` returns to now), read from IK's bus; its own ←/→ change selection is unchanged | S10, S14, S15, S16 |
| INT | Fold A1–A8 into DESIGN and `display.md`; fold every `docs/spec/redesign/*` delta; `RELEASE-NOTES.md` lines for the instruments; refresh screenshots | 2B |

---

## 9. Ratification list (P0, before any S9–S18 package starts)

**Ratified 2026-12-08** (SCOPE "Instrument rulings"); the last column records each ruling, and §9.1 adds I1–I10.
**P0 status 2026-12-09:** §9.2 records, per prototype, whether it converged and what is left.

P0 runs **one adversarial review round on every final-fixed prototype**, captures `tools/shoot.cjs` and
`tools/perf.cjs` baselines into the scratchpad (reference renders for IQ's family review), and asks the owner to
ratify each item below as an amendment to `INSTRUMENTS.md` (recorded in `docs/spec/redesign/IN-<slug>.md`).

| # | Item | Proposal | Ruling (2026-12-08) |
|---|---|---|---|
| R1 | P0 closure | One review round per final fix; a prototype with new serious findings is fixed before its S package starts | Accepted; **amended by R-H (2026-12-09)**: the port starts now; the prototypes are frozen design references; every spec question is settled in `INSTRUMENTS.md`, and every open prototype defect is a named acceptance test in its §6 package with its evidence (§9.2) |
| R2 | Strata key | `s` keeps cycling the chart style on Vargas (it is the Grid's main control); Strata = `⇧S` plus the segment and palette command | Accepted (`⇧S`) |
| R3 | Derive key | `D`/`⇧D` only while an instrument has focus (element binding); `d` keeps toggling degrees elsewhere | Accepted |
| R4 | Overview reconciliation | Bhāveśa is a value of the `overviewSlot2` card (the third card); D1 stays first, Candra second; the Sandhi state temporarily shows D1, D9 and the nearest-flip varga and restores the user's slots on close | Accepted |
| R5 | BT6 | `ChartRequestOpts.trialOffsetMs` (§5.1) | Accepted (`trialOffsetMs`) |
| R6 | Kakṣyā Stamp step | Accept the 1,160 ms composite step (80 + 120 + 480 + 480) as one DERIVE step, or cut it to 480 ms | **No exception** to the motion limit: the Stamp is split into DERIVE steps of ≤ 480 ms each |
| R7 | Kakṣyā geometry | SAV bar 8 px; sign band at F = 520; loupe ×3/×4; pin sizes; dashed AV1 pin | Stands, **amended by R-O (2026-12-09)**: pins 10 × 9 (Graha ring) and 6 × 4.5 (Field ring), both × F/600; F = 482 at 1440 and F = 382 at 1280 beside the shipped AvGrid (576 / 516 px) and its 8 px `.av-cols` gap (488 / 388, and 477 / 377 beside a classic scroll bar, in §6.2: R-O's figures counted the card's line; the 14 px side inset is C12's); the sign band never under its 30 px; loupe × M, the smallest from 3 up whose lords clear; Field in place where it holds, else the opened F = 600 card (T1-05, §6.2) |
| R8 | Kāraka Δ column | Per-boundary time line (birth ± 6 h, ±U, JA1 diamonds) and the swap magnifier | Stands as recorded, subject to the gates |
| R9 | Strata header | Keys over true column centres with a 1-D packer; `band k of 4`; level casing; Viṃśopaka table in the inspector | Stands as recorded, subject to the gates |
| R10 | Yoga figure ink | `--bg-active` lit wash; dashed failing refs; badge tray; once-packed pills; veto hatch | Stands as recorded, subject to the gates |
| R11 | River geometry and scope | The ten listed deviations; the bhāva kāraka only with a sourced table | **The Daśā lanes panel opens on Periods**; Bhāva is the second segment. The ruling names only this part; the listed deviations and the bhāva-kāraka condition are treated as recorded, subject to the gates, until the owner rules otherwise |
| R12 | Bhāveśa geometry | Thread geometry amendments; the follow easing exception (or a token for it) | **The follow uses an existing motion token; no new easing** (the cubic-bezier exception is rejected). The ruling names only the easing; the thread geometry is treated as recorded, subject to the gates, until the owner rules otherwise |
| R13 | Strata `⌥1–3` | Drop (Vargas has no slots); Enter opens the enlarged varga chart | Accepted |
| R14 | Orrery geometry | The listed radii and tick deviations; kāla strip in the companion | Stands as recorded, subject to the gates; **amended by R-L (2026-12-09)**: the udaya / sunrise-tick layer is Tier 2 (INSTRUMENTS §3 `Udaya layer`, §10 here), and S15 carries only the readout words (line 3, and the near words on line 4, R-S) |
| R15 | Sūryāntara | Leg naming, chevrons, label order, 1280 legend, cycle almanac, whole-day motion | Stands as recorded, subject to the gates |
| R16 | Strands | `Gocara · Ledger` companion switch; 1280 drops; chord tolerance | Stands as recorded, subject to the gates |
| R17 | Sandhi | View-bar Probe/Flip steppers; inspector birth-time hero; knock-out mask | Stands, **reconciled with T1-06 and I5 (R-M, 2026-12-09)**: no probe buttons in the view bar (the probe is the card's only time control; the view bar keeps `Now`); the Flip stepper `[` `]` in the card's title row; Pin and `Back to t₀` in the inspector's birth-time hero; the knock-out mask stands (§6.4) |
| R18 | Play under reduced motion | Whole-day steps once per second | Accepted |
| R19 | Unstated states | Strata unknown-time dotted columns; Bhāveśa unknown-time replacement; Sūryāntara Sun/nodes rows | Stands for Strata and Sūryāntara; **Bhāveśa amended by R-N (2026-12-09)**: under an unknown time with every sign held, the Candra-lagna web; at a polar place, the Lagna web with the polar warning; the S1 banner only when a sign changes during the day (T1-08 States, §6.9) |
| R20 | Spelling | INSTRUMENTS' `saṅkrānti` becomes `saṃkrānti` (ruling 14) in UI strings | Accepted (`saṃkrānti`, ruling 14; INSTRUMENTS.md amended) |
| R21 | Pañcāṅga date field | The date field moves the instant to the same clock time on the chosen date; `,`/`.` move it ±1 day | Accepted |

### 9.1 Rulings I1–I10: what changes per package

The rulings are final; `INSTRUMENTS.md` §1 and §1.14 carry them as grammar and tests. The prototype kit
(`instruments/js/kit.js`) and gate (`instruments/tools/gate.cjs`) implement each one, so P0's baselines already hold
them; the port carries them as follows.

| Ruling | Change | Packages |
|---|---|---|
| I1 Tradition first in layout | Companions keep their designed width at 1280 and 1440 (day scroll ≥ 404 px, AvGrid columns ≥ 28 px, gocara table, chart cards); a squeezed instrument becomes a segment or a card the user opens; every instrument card collapses to a rail, persisted per surface; T-TRAD adds the width assertion | IK (card collapse, persistence, `data-min-w` audit); S10 (beside the shipped AvGrid, 576 / 516 px, and its 8 px gap, the field card is 516 px, F = 488, at 1440 and 416 px, F = 388, at 1280, and F = 477 / 377 beside a classic scroll bar; Field in place where it holds, else `G` opens it as a card at F = 600; R-O, §6.2), S11 (the ladder a full-width card under the Cara kāraka table, which keeps its width and content; §6.3), S13 (the `Yoga detail` segment in the view bar, `Conditions` by default; §6.5), S14, S15, S17; IQ |
| I2 Direction follows the chart style | South Indian clockwise, North and East anticlockwise; `display.wheel.direction` becomes an override (default: follow the style); T-DIR | IC (display enum: an `auto` default), IK (`wheelTheta`, `sunTheta`, `countTheta` read the resolved direction; e2e helper for T-DIR); every circular instrument (S10, S15, S16, S17) |
| I3 No hand-typed values | Spec examples, fixtures and goldens come from the engine dump of the reference chart or are marked format-only (`instruments/tools/spec-values.cjs` checks the spec); the yoga figure family and lit/ringed rules are engine output | IC (dump keys for every golden), IR-YO (family and lit/ringed rules in the engine with their oracle), S9–S18 goldens, P0 |
| I4 Data text ≥ 10 px | No exceptions: station letters, chips, tags, badges, axis numerals and lane `yyyy-mm` inside instruments are raised; the kit audit fails below 10 px | IK (audit), S9, S13, S14, S16, S17, S18 |
| I5 One time control | The instant is the time bar's (the time bar shows `at … · Now N`); headers carry only event steppers named for the event; ←/→ move the instant only while an instrument has focus (element binding, as R3), so the time bar keeps its own ←/→; "now" updates at most once a minute without motion; tests run under a frozen clock | IK (bus, steppers, frozen-clock helper), the time bar's owner (§8 request), S14, S15, S16, S10; Sūryāntara's radiogroup is `Birth · Transit` |
| I6 Accessibility | Copy as text = the spoken list (T-A11Y), Increase Contrast honoured (`prefers-contrast: more` tokens), pointer targets ≥ 24 px or WCAG 2.5.8 spacing (invisible hit areas over thin marks), a focus ring at every Tab stop | IK (copy/spoken-list component, hit areas, contrast tokens, focus sweep helper); every S package |
| I7 Gates cover more than one state | Second chart, Devanagari labels, reduced motion, unknown birth time, polar place, the six DESIGN widths at 1x and 2x, keyboard focus sweep; perf on medians of repeated runs | IK e2e helpers, IC (fixtures for the states), S9–S18 e2e steps, IQ |
| I8 Comprehension tested | T-COMP blind read per instrument; a failure is reworked or moves to Tier 2; the owner's read and a practitioner sign-off are recorded as pending, never claimed | P0, IQ |
| I9 Names | Title case in both words; IAST per ruling 14 (`Viṃśottarī`, `saṃkrānti`) | S9–S18 strings, S8 help text |
| I10 Convergence | After the first QA round only new blocker or major findings; at most four rounds; what is left is listed | P0, IQ |

### 9.2 P0 status per prototype (2026-12-09: closing pass, final serial evidence; closed by R-H)

**Closed (ruling R-H).** The port starts now. The prototypes are frozen design references. Every spec question they
raised is settled in `INSTRUMENTS.md`, and every open implementation defect is a named acceptance test in its §6
package, citing its evidence under `$EV` (§6); the table's last column says where each open item went. R1 is amended
accordingly (§9). The sources under `docs/plan/design/prototype/instruments/` change no further, apart from the edits
of this pass listed at the end of this section, none of which changes what an instrument draws.

The prototypes had the earlier four-round pass (I10), then the Close phase: up to three more rounds, each with four
lenses (truth against Swiss Ephemeris, the T-COMP blind read, craft and tradition, motion and interaction) and a fix
after each round. This section records the final evidence on the final sources, taken after the Close phase.

- **Serial run, 2026-12-09 19:06–20:13 local.** One Electron job at a time, from the worktree root, while another
  workflow ran Electron in parallel. The md5 of the 96 instrument sources (pages, kit, tools, data), of the
  Observatory files they read (`js/*.js`, `jyotish.css`) and of `INSTRUMENTS.md` was the same at the start and at
  the end.
- **Kit:**
  - `tools/gate-selftest.cjs`: exit 0 (91 ok, 533 s). liar2 (104 loads) fails 23 of its 23 targeted checks. The
    controls pass: an instrument view gated as its own loads (10 loads), a default view whose contrast defers to its
    instrument view (4 loads), two gate modes (8 loads), an engine range one unit above the grid, and an honest page
    `check(el)`.
  - `tools/spec-values.cjs`: exit 0 (32 reference values, no unmarked example). After this pass's spec edits it
    derives 33 (the T1-04 row name added) and checks that the SAV mean reads `mean 28.0` everywhere (R-I); exit 0.
    After spec round 3 and its fix-up it reads T1-05's loupe lines as `Ar · SAV 29` over `Ju BAV 6` and holds every
    `mean <number>`, in either case and with a backtick, `:`, `=`, `≈`, `~` or `(` between the two, to `mean 28.0`
    (R-I, below); exit 0, 33 values, 2 `mean 28.0` (`$EV/inst4/r3fix/sv.txt`). After the second fix-up it also holds
    `average <number>`, the connective words `of`, `is`, `SAV` and `value` between the two, and the reverse form
    `<number> (SAV mean)` to 28.0; exit 0, 33 values, 2 `mean 28.0` (`$EV/inst4/neg/fixup/sv.txt`).
  - `00-kit` full gate: exit 0, 104 loads. Perf: first paint p95 24.7 / 25.2 ms (1440 / 1280), scrub 2.9 / 2.7 ms,
    morph 3.1 / 3.2 ms.
- **Full gate per page:** `tools/gate.cjs <slug>`, 104 loads per view and 4 per gate mode. The gate now loads the
  declared `instrumentView` and every declared `gateModes` entry as their own loads, so no view needs `--query`.
- **Perf (R-F):** budgets unchanged (first paint ≤ 50 ms as the p95 of 20 cold mounts, a new window each; scrub and
  morph p95 ≤ 8 ms, the median of 3 runs; at 1440 and at 1280).
  - The 1-minute load average was recorded before each gate and sampled every 10 s during it. Each row gives the load
    during that gate's perf phase.
  - The rule was to re-run a page's perf job once when it failed on perf only with the load above 6. No page met
    that: the one perf failure (10) came at load 1.8–2.2.
- **Gallery:**
  - `tools/thumbs.cjs` (run with Electron, as its header says): exit 0, 10 pages × 2 schemes, none refused.
  - `index.html` shot light and dark at 1440 and 1280: 0 errors at the run; that shot predates the rule-line edit
    below. Round 2 put the rule line in the page's clipped audit (`data-role="foot"`; `kit.js` `CLIP_SCOPE`), and the
    first shot after that cut it at 1280 (`clipped rl-what … (text 1118.313 px in 1069.141 px)`, light;
    `$EV/inst4/gal-r2-pre/report.json`). The visible words were shortened to `design references (frozen) · gate and
    convergence state: INSTRUMENTS-PORT.md §9.2`, the rest moved into the line's `title`, and `index.html` was re-shot
    light and dark at 1440 and 1280: 0 errors, 0 clipped (`$EV/inst4/gal-r2/index-{light,dark}-{1440,1280}.png`,
    `report.json`; the foot line at 1280: `crop-foot-light-1280.png`, `crop-foot-dark-1280.png`).
  - Status line at the run: `Pages 10/10 ✓ · Oracle 42/42 ✓`. That check says only that each page was shot clean;
    it never covered the gates, and 10's gate exits 1 (critic P3-5). The gallery's rule line now reads `design
    references (frozen)` and points here for gate and convergence state, and the check is named `Pictures n/10`
    (R-P; `js/gallery.js`, README "Gate").

**Rulings applied in the closing pass (the lead's, 2026-12-09):**

- **R-A, the I4 NOTE: closed, nothing changed.** The companion chart's R / C markers under 10 px come from the
  Observatory `chart.js` that the prototypes borrow. That is out of the prototypes' scope: in the port the companion
  is the app's own ChartView, which follows the app's marker minimums (D26). The gate still prints the NOTE, which is
  not a failure, and its text now says that R-A closed it (`tools/gate.cjs`, R-P):
  - 00-kit (102 loads), 03 (106 loads) and 08 (204 loads);
  - 06: the companion (14 loads), and the inspector's Observatory chart and legend keys (100 loads).

  R-A as worded names the companion's R / C markers. R-P extends it to every chart the port draws with ChartView,
  which includes 06's inspector chart and its legend keys (critic P3-4): in the port that chart is the app's
  ChartView with the app's Chart key, so the same closure holds.
- **R-B, 03's companion D1: a recorded prototype limit (GS-K1, GS-K2).** The D1 is natal-only and stays Latin under
  `labels=hi`. In the port the companion is the shipped Transit view's chart: D1 Rāśi with transits, in the script of
  the label mode.
- **R-C, the 01 udaya layer: moved to Tier 2.**
  - 01's kṣaya / vṛddhi / hatch encoding was reworked once and read blind again. The fresh read missed clauses 2 and
    3 again.
  - So the sunrise ticks, the kṣaya / vṛddhi flags, the open tick and the avoid hatch moved to Tier 2 (INSTRUMENTS §3
    `Udaya layer`; T1-01 amended).
  - The Orrery keeps the tithi at a glance and states kṣaya / vṛddhi in its readout words only.
- **R-D, grid boundaries:** printed from integer arc-minutes / arc-seconds. `grid-bounds` passes on all eleven pages
  in this run: text, attributes, rulers and page sources, including 01's source lint, which failed in the kit's
  round-2 run.
- **R-E, T1-06:** its owner amended T1-06 to describe the page. `spec-values.cjs` still exits 0.
- **R-F, perf:** measured as set out above.
- **R-G, `?at=` outside the generated coverage:** the instant is clamped and the page says so in words.
  - **03:** clamped to the nearest covered day. The note uses the present tense while the view stays there and the
    past tense once the instant moves. Gate modes `view=strands&at=2040-03-01` and `at=2020-01-01` pass.
  - **10:** clamped to the nearer end of the oracle window (now ± 400 d), with a note above the dial row. A
    non-numeric `?at=` is named, and the view stays at now. The time-bar pill does not follow yet (T1-10 row).

**Rulings of the close-out (the lead's, 2026-12-09), and where each is written:**

- **R-H, P0 closed; the port starts.** Above; R1 (§9); §6's *Acceptance (closing pass)* items; the table below. 01's
  T-COMP is clause 1, which passed. T1-10's open label question is settled in T1-10 (`RING_MAX` gives way).
- **R-I, the SAV mean is `mean 28.0` everywhere.** Σ 337 / 12 = 28.083…, truncated to one place as the app's Inspector
  prints it (`Math.floor(savMean * 10) / 10`). T1-02's promise card and T1-05's SAV track were amended (they said
  `mean 28.08`). `spec-values.cjs` derives the value by truncation and fails on any other value within 0.1 of the
  mean: three planted specs (28.08 in a code span, 28.1 in a code span, 28.1 in prose) each exit 1
  (`$EV/inst4/neg/neg-proof.txt`). 02's and 05's page comments cited `spec: 28.1`; they now cite 28.0. 08's kit
  request for 28.1 is moot. Spec round 3 widened the check: every `mean <number>` in the spec must read exactly
  `mean 28.0`, and a spec with none fails. Its fix-up made the match case-blind and let a backtick, `:`, `=`, `≈`, `~`
  or `(` stand between the word and the number; on the real spec it still finds exactly the two `mean 28.0`. Four
  values (`mean 28.08`, `mean 28.1`, `mean 28.2` and `mean 28`) were each planted in T1-02's note and in T1-05's
  track, and fourteen forms in a new prose line (those four, `Mean 28.2`, `Mean 28`, `mean ≈ 28.2`, `mean: 28.2`, SAV
  mean with `28.2` in a code span, `mean = 28.2`, `mean ~ 28.2`, `mean (28.2)`, `MEAN 28.2`, and `mean` and `28.2`
  across a line break): all 22 specs exit 1, and the real spec and a control prose line of correct figures exit 0. The
  round-3 match let nine of those prose forms pass, `Mean 28.2` to `MEAN 28.2` (the review's plants,
  `$EV/inst4/neg/r3qa/hole-1.md` to `hole-5.md`). Evidence: `$EV/inst4/neg/r3/neg-proof.txt` (the fix-up section, with
  the old match's verdicts as a control) and the copies in `$EV/inst4/neg/r3/fixup/`. The second fix-up also lets the
  connective words `of`, `is`, `SAV` and `value` stand between the word and the number, reads `average` as `mean`, and
  matches the reverse form `<number> (SAV mean)` or `<number> (mean)`. Twelve new prose plants (`SAV mean of 28.2`,
  `SAV mean is 28.2`, `average 28.2`, `28.2 (SAV mean)`, `mean SAV 28.2`, `Average of 28.2`, `mean value of 28.2`,
  `28.2 (mean)`, `SAV mean of 28`, `SAV mean of` and `28.2` across a line break, `28 (the SAV mean)`,
  `AVERAGE IS 28.2`) and the thirteen earlier prose forms each exit 1; the real spec (two `mean 28.0`) and a control
  line of correct figures in every form exit 0; the pre-fix-up match passed all twelve new plants. Evidence:
  `$EV/inst4/neg/fixup/neg-proof.txt` and the copies beside it.
- **R-J, almanac tests name their sunrise convention.** A Drik-style almanac only under `upperLimbRefracted`; the
  oracle twin under the default `hinduGeometric`; the Chennai 2026-12-09 vector. Written in §5.3, §6.7 and T1-01
  Tests. R-J's 06:21:50 corrected to 06:21:51 IST (06:21:51.16; `$EV/inst4/sr/sr-chennai-20261208-09.txt`). Spec
  round 3: Drik's nakṣatra and yoga cells are compared at ayanāṃśa Lahiri (Drik's), recorded with the vector (T1-01
  Tests, §5.3).
- **R-K, never a noon value as if known.** INSTRUMENTS §1.1 item 8 and T-STATE; T1-03, T1-05, T1-06, T1-07, T1-08 and
  T1-10 States; §4.1, §4.11, §4.12 (the kit test and `noNoonValues`) and §6's preamble here. **Frozen-prototype
  limit** (critic P1-1): under unknown time the prototype kit's `grahaTable` prints noon longitudes to the arc-second
  for every graha it does not list as undetermined (06's table shows the Sun at `5°55′38″` against its day arc
  `5°26′43″ → 6°24′33″`), and its companion chart speaks noon degrees, on 00-kit the Moon's and Mars's too; its
  T-STATE looks only for the D°MM′SS″ form of the grahas it lists. The app's Grahas table (`cellVaries`) is right,
  and the port's T-STATE is INSTRUMENTS §1.14's (evidence `$EV/inst3/critic3/probe/noon-summary.txt` and
  `noon-out.json`; `$EV/inst3/critic3/gate-06-sandhi-ladder/06-sandhi-ladder_unknown_1280_dark_2x.png`).
- **R-L, the udaya items leave §6.7.** They are listed in INSTRUMENTS §3 `Udaya layer` and §10 here. T1-01's near
  words name the full date and limb, never a count; the polar qualifier stays, worded by R-T
  (`not classified (no sunrise)`), and the near words have their own line 4 (R-S). 01's open majors are S15 acceptance
  tests (S15-A1, S15-A2 and S15-A5; the bare render is S15-A3 and the perf blocker S15-A4).
- **R-M, §6.4 reconciled with T1-06.** Card sizes, the unknown-time day ladder, the polar words, the caps, R17 (§9),
  and two S12 acceptance tests (S12-A1, S12-A2).
- **R-N, Bhāveśa states.** T1-08 States; INSTRUMENTS §5 OV1 / OV2; §5.3–§5.4, §6.9 and R19 here. "Mars never changes
  order" and a combustion span over the day are not claimed: occupants are a listing, and `combust at local noon`
  carries the Varies mark. 08's perf is an S17 acceptance test (S17-A1).
- **R-O, T1-05 sizes against the app.** The shipped AvGrid is 576 / 516 px and the shipped `.av-cols` gap 8 px, so the
  field card is 516 px (F = 482) at 1440 and 416 px (F = 382) at 1280 (round 2 corrected a 10 px gap to the shipped
  8 px), with Field in place where it holds and otherwise opened as a card at F = 600 (since C12, F = 488 / 388, and 477
  / 377 beside a classic scroll bar, §6.2). T1-05, §6.2, R7, §9.1 I1.
- **R-P, the owners' spec edits and wording.** The specEdits of 02 (as the page draws them, correcting the two that
  misdescribed it), 03, 04, 05, 08 and 09 are applied to `INSTRUMENTS.md`; never a bare ordinal after a graha; the kit
  owner's §1.11 / §1.14 patch; R-A over every ChartView chart; the gate's NOTE text; `Ceṣṭā` (§6.8); the gallery's
  status line.
- **R-Q, process.** IQ's VoiceOver pass per instrument (§7.1); a cold view-switch budget for every package (§6;
  replaced by R-R in spec round 3); per-tab persistence of segment, X, reference, zoom, window and mode (§4.1, §4.11,
  §6); the IK additions (§4.11, §4.12); 09's blank card as an S13 test (§6.5); §7.2's critical path recomputed.

**Rulings of spec round 3 (the lead's, 2026-12-09), and where each is written:**

- **R-R, one cold view switch budget.** 150 ms p95 at 1440 and 1280 on the reference chart, provisional until IQ
  measures the packaged app: the instrument painted at its final size with every series that does not wait on a named
  slow request. A series whose §5.4 request budgets sum to more than 66 ms is a named exception: a fixed-size pending
  state (no layout shift, no spinner, `<series>: computing` in the readout), its request(s) and its figure (the request
  budgets + the 50 ms paint) in its package's Performance line, prefetched in idle time by IK when a chart opens, on
  engine host B, so a prefetch never delays a cold request on host A. A series paints only when every request it reads
  has resolved; a partial paint is a wrong paint, never a pending state. S12 issues BT6 (the trial chart, 15 ms, not
  slow) first; the frame paints by 34 + 15 + 50 = 99 ms; BT1 and BT5 (2A-4) follow under their own budgets as
  `PendingSeries`. Written in INSTRUMENTS §1.11 and §1.14; here §0, §3.1 and §7.2 (IK +0.5 d, path ≈ 14.5 working days),
  §4.1, §4.11, §4.12, §5.1 (the prefetch route), §5.4 (the `dayPanchanga`, `expandDasha` and `computeChart` budgets),
  §6's preamble and every Performance line. Round 2's per-view figures (84 to 684 ms) are gone; the 34 ms shell switch
  stays as a derivation note.
- **R-S, the near words on their own line.** T1-01's readout is five lines; line 4 is reserved for the near words (the
  fixed height includes it; empty and silent when no sunrise is near an end); the soonest near sunrise's full date and
  limb are always visible at 1440 and 1280, in Sky and Sun, and only `and N more` may sit in a title; line 3's
  precedence takes every lossless step before the lossy one. T1-01 Placement, Readout, States and Tests; §6.7 (unit
  tests, States, S15-A5).
- **R-T, the polar qualifier.** Short `tithi, nakṣatra: not classified (no sunrise)`, long
  `tithi, nakṣatra: not classified (a day of the cycle has no sunrise)`; T-EQ checks that no form of part (i) is the
  bare `no udaya`, which a jyotiṣī reads as kṣaya. T1-01 Readout, States and Tests; §6.7 (States, S15-A1); the 01 row
  below.
- **R-U, T1-10 under an unknown time.** Motion / day reads `undetermined` with the Varies mark until the engine's
  `speedLon` day range ships (D24), as T1-08's Motion does; the capsules are the least to the greatest e of SU2's
  interpolant over the birth day [`unknownTime.window` start, end] (IR-SKY §3.9), and the C / R change times are SU1's
  `stationRetro`, `stationDirect`, `asta` and `udaya` events inside it. T1-10 Data, States and Tests; INSTRUMENTS §5
  (GO4, SU1, the engine notes); §5.4 (GO4 and SU1 comments) and §6.8 (Data, unit tests, States, S16-A6) here.
- **The round's other fixes.** S14 owns `components/NakshatraWheel.tsx`, handed over from S5 (§3.2, §6.6, §8). IQ runs
  after the 2A-3 packages, and a 2A-4 layer re-runs IQ's affected rows (§7.1, §7.2). S15's unknown-time janma and
  `noNoonValues` (T1-01 States; S15-A6). R14 amended for R-L (§9). T1-06's day path in §1.1 item 8's range form and
  its slots named `ChartView slots (R-A)`. 03's missing kakṣyā dots under an unknown time are a frozen-prototype limit
  (S14-A2). The almanac cells at ayanāṃśa Lahiri (§5.3, T1-01 Tests). The R-I check widened (above). T-PERF sampled at
  1440 and 1280 in §4.12 and §6 as in INSTRUMENTS §1.14. Every acceptance item has an id `S<nn>-A<k>` that its test's
  name carries (§6). T1-05's loupe lines name their table, `Ju BAV 6`; AvGrid's dotted `lagnaVaries` bar is kept
  (W8-compliant) and S10 aligns the field's mark to it (§6.2). 01's clause-1 pass cites its evidence (§6.7, the 01
  row). Number–unit pairs split across a line were rejoined in both files, and so was the INSTRUMENTS.md line that
  began with `+` (`+ the source from OV1`).
- **The round's fix-up (the reviewer's findings on spec round 3).** Every series that waits on a slow request is a named
  exception with its pending state: S15's hands, yoga pointers, the rings that turn with the Sun, the hub MoonDisc's
  phase, the current cells' outlines, the elapsed wash and line 2 wait on PA1, issued first (λ☉ and the phase at the
  instant come only from PA1; since IN-orrery §3, those three wait on the day record, 350 ms, §6.7); S16's grahas wait
  on SU1 (each graha's dot with its label, chevron and C / R as one series since the second fix-up, below), and Transit
  mode's `computeChart` at the committed instant has a §5.4 budget of 15 ms (`sensitivity: false`) and is issued first;
  S14's strands, with their BAV chips, wait on GO4 (and on the ledger, issued first, since the second fix-up); S10's
  loupe takes its default sign from GO1 from 2A-3 (IR-SKY R2); S18's all-three row and pointer wait on DA1 and the PD
  row (§6.2, §6.6, §6.7, §6.8, §6.10). S12 issues BT6 first (§6.4; restated by the second fix-up). `viewSwitch` runs
  with the prefetcher off and the cache empty, its p95 from the key press and each figure from the view's first request;
  T-IDLE's 3 s start once the last exception has landed (INSTRUMENTS §1.11, §1.14; §2, §4.12, §6). Each host view's
  module registers its slow-request function at load, called when a chart opens and when the tab state it reads changes,
  so a view never mounted is prefetched (INSTRUMENTS §1.11; §4.1, §4.11). The 01 row's part (i) names both forms
  (below). The port's near-boundary fixture is named: Howrah at 2026-12-07 10:48 IST, its soonest near sunrise on
  2026-12-13 (S15-A2). Under an unknown time each R change time of T1-10 equals T1-08's station time from
  `unknownTime.arcs.<P>.stations` within 1 s (T1-10 Tests, §6.8; since IR-SU §4,
  1.4 s for Ju and 3 s for Sa, under geocentric settings). T1-05's loupe lines stack and are fitted in the hub at
  F = 600, 482 and 382 by an S10 unit test (T1-05 Loupe, §6.2; since IN-kakshya §1 and C12, at F = 600, 488, 477, 388
  and 377). T1-01 names the prototype's four-line readout where a blind read cites its lines 3 and 4 (T1-01
  Comprehension, INSTRUMENTS §3 `Udaya layer`), and T1-01 Data lists `unknownTime.moonNakshatras`. §6's T-PERF names the
  MORPH frames; §7.2 starts S16 at about day 4.5. The last comparator and dimension splits (`F = 482`, `F = 600`, `P =
  726`, `634 × 683`) and the formula splits of both files were rejoined (a lint of operators at a line's end or start,
  beside number–unit splits: none left, `$EV/inst4/r3fix/lint.txt`).
- **The round's second fix-up (the reviewer's findings on the fix-up, and the lead's rulings on them).** A series
  paints only when every request it reads has resolved and is a `PendingSeries` until then; a partial paint (a chip at
  a wrong time, a dot without the label T-COUNT counts, a strand without its vakra dashes) is a wrong paint (INSTRUMENTS
  §1.11; §6's preamble, §4.11). S14 issues the ledger first (stations, sign crossings and Sāṛhe Sātī zones: 200 ms);
  each strand, with its widths, its BAV chips and its vakra dashes, is one series on the ledger and GO4 (350 ms); GO5's
  contacts follow (500 ms; §6.6). S16: the chart carries the C and R facts (`bodies[p].retrograde`, from the sign of
  `bodies[p].speedLon`; `dignity.combustion[p].combust`) but not the chevron's (`eRate`) or the label's place (SU1
  `arcs`; Me's and Ve's `legAt`), so each graha's dot, label, chevron and C / R are one series on its SU1 call:
  200 ms to 950 ms in Birth mode, 365 ms to 1,115 ms in Transit mode, (n + 1) × 150 + 50 ms under an unknown time
  (§6.8, S16-A1; T1-10 T-COUNT). S12 issues BT6 first and paints by 99 ms; BT1's flips land by 215 ms and BT5's labels
  by 365 ms on a cold switch (T1-06's default W is over U), by 200 ms only after the user narrows W ≤ U (§6.4). The
  ruled 350 ms for BT5's labels left out BT6's 15 ms: §6 times every figure from the view's first request, here BT6, as
  S16's Transit-mode figures count `computeChart`'s 15 ms; the lead ratified 365 ms and 215 ms. Prefetches run on
  engine host B, so they never delay a cold request on host A (INSTRUMENTS §1.11; §4.1, §4.11, §5.1), and `viewSwitch`
  adds a run with another view's prefetch running at the same p95 ≤ 150 ms (§4.12, T-PERF); the prefetch triggers add
  S14's window or instant (GO4, GO5, the ledger) and S12's window (BT5) (§4.1). T-PERF separates scrub (p95 frame time
  over 120 key steps) from MORPH (p95 frame time over every frame of the transition) (INSTRUMENTS §1.11, §1.14; §4.12,
  §6). T1-01 and §6.7: part (ii)'s none-variant short form `<limbs>: no kṣaya or vṛddhi` (ruling C20) is in precedence
  step (1), and S15-A5 asserts it at the polar fixture; the hub MoonDisc's phase is PA1's `phaseK` at the view instant, not the
  chart's `bodies.Mo.phase` (Data; INSTRUMENTS §5 PA1); the spoken list, Copy as text and the inspector state part (i)
  in its long form, which S15-A1 asserts in the inspector and Copy; S15-A2 names the fixture's place, Howrah at
  22.57688 N, 88.31857 E: the app gazetteer's row (`resources/geo/places.json` id 1270396), which the generator picked,
  and the place in `data/01-pancanga-orrery-near.js`, from which the `near.json` render was drawn. The ruled coordinates
  are in neither file, so S15-A2 keeps these, ratified by the lead. T1-10 States: under an unknown time the
  inspector's distance from the Sun is the [min, max] of |e| over the SU2 interpolant in `unknownTime.window`, and
  `undetermined` under kālāṃśa (S16-A6). §0's phase order matches §7.1 and §7.2 (IQ after 2A-3; 2A-4 does not hold it
  back). `spec-values.cjs` also catches connective words, `average` and the reverse form of the SAV mean (the R-I bullet
  above).

"Converged" means what I10 asks: the last round raised no new blocker or major finding, and every full gate on the
final sources exits 0. The owner's read and a practitioner sign-off (I8) are **pending for all ten** and are not
claimed. The Close phase re-ran the blind read for 01 only; the other rows carry the earlier pass's round-4 read.
Under R-H, convergence no longer holds a package back: what was open at close is carried as the last column says.

| Prototype (package) | Full gate on the final sources (this run) | T-COMP blind read | Converged | Open at close | Carried to the package as |
|---|---|---|---|---|---|
| T1-01 Pañcāṅga Orrery (S15) | **Exit 0**, 228 loads: default, `view=sun` (instrument view) and 5 gate modes (`scope=year`, `scope=year&view=sun`, `kc=chog`, `fixture=near`, `fixture=near&view=sun`). Every check passes. Perf at load 2.3–3.5: first paint p95 35.5 / 34.9 ms (1440 / 1280), `view=sun` 34.0 / 33.0 ms. Scrub 4.2 / 4.7 ms (`view=sun` 4.4 / 4.4 ms); morph 2.2 / 2.3 ms (2.0 / 2.0 ms) | **Clause 1 passes** (R-H). In both Close-phase reads the reader named the tithi from the Moon hand on the Sun-locked bezel at a glance (Kṛṣṇa 14, about a third elapsed, matching E = 339°55′). Clauses 2 (kṣaya / vṛddhi) and 3 (the hatch) were read in neither round, so the udaya layer moved to Tier 2 (R-C) and T-COMP for T1-01 is clause 1. The round-3 page has had no blind read of its own (evidence: `$EV/inst-close-result.json`, `closed[0].blind`; the reads in `$EV/inst3/01-pancanga-orrery/blind-r3/`; the grade in `$EV/grade-r3b/`) | **No.** 3 rounds; 3 majors open. Closed by R-H | (1) Polar: where only some cycles have an udaya classification, readout line 3 drops `no udaya` and says `no kṣaya or vṛddhi still to come in these cycles` for cycles with polar-night days. (2) `?fixture=near`: line 3 names the near sunrise only as a count (`1 sunrise near an end`), at 1440 and 1280, in Sky and Sun. (3) The dated short form (`12-13`) can be misread. (4) The bare render still sets readout lines 2–4. (5) Perf: in budget in this run at load ≈ 3; a reviewer saw it fail at load 24–34. (6) Under spec round 3 (R-S, R-T): the page keeps its near words on line 3, and its polar words read `no <limbs> kṣaya or vṛddhi: a day of its cycle has no sunrise`, with `no udaya` in its inspector | (1) Spec: T1-01 Readout and States, part (i) in every form: long `tithi, nakṣatra: not classified (a day of the cycle has no sunrise)`, short `tithi, nakṣatra: not classified (no sunrise)`, never the bare `no udaya` (R-L, R-T); S15-A1 (§6.7). (2) Spec: line 4 names the soonest near sunrise by its full date and limb as visible text (R-L, R-S); S15-A2, S15-A5. (3) Spec: the full date and limb in every form, never month-day alone (R-L); S15-A2. (4) Spec: T1-01 bare render (I8); S15-A3. (5) S15-A4. (6) Spec: T1-01's line 4 and part (i) (R-S, R-T); the page's forms are frozen-prototype limits, tested by S15-A5 and S15-A1. The udaya items left §6.7 for INSTRUMENTS §3 and §10 (R-L); the almanac convention is named (R-J, §5.3) |
| T1-02 Bhāva River (S18) | **Exit 0**, 208 loads: default (Periods, R11) and `lanes=bhava` (instrument view). Every check passes. Perf at load 2.2–3.0: River first paint p95 25.9 / 26.8 ms (Periods view 26.1 / 24.1 ms). River scrub 5.1 / 4.1 ms and morph 4.6 / 3.1 ms | PASS (earlier pass, rounds 3 and 4); not re-run | **No** (spec). 3 rounds. Closed by R-H | (1) The owner's T1-02 edits were unapplied, so the spec still prescribed a bare `6/8/12` in the Link column, which the page rejects on purpose (a bare ordinal after a graha reads as the graha's placement). (2) Two of the proposed edits misdescribed the page: they left out the Link column's tint values (`with L<X>`, `aspects L<X>`) and put `L8 from 10` in the spoken list, which says `also rules the 8th from 10` | (1)–(2) Spec: T1-02 amended as the page draws it (R-P): one `Link to X` column from 1600 px with its values and `L8 from 10`; spoken `also rules the 8th from 10`; the legend key `L6/8/12 from X`; the empty-lane and legend ladders; the all-three row and its pointer; the relation strip in words; `mean 28.0` (R-I). S18 e2e (§6.10) checks each against the page, with the no-bare-ordinal check (S18-A1) |
| T1-03 Gocara Strands (S14) | **Exit 0**, 248 loads: default (Traditional), `view=strands` (instrument view) and 10 gate modes: the two R-G clamps, zoom with pins, polar, unknown, `c2` (incl. the crowded 2032-06-08 cakra and Śani's partner label at JD 2462792.6) and `menu=bodies`. Every check passes; the I4 NOTE prints (R-A). Perf at load 29.8–33.6 (the parallel workflow). Strands view: first paint p95 45.7 / 41.5 ms, cakra 30.2 / 30.5 ms, scrub 4.0 / 3.2 ms, morph 1.3 / 1.3 ms. Traditional view: cakra 31.6 / 31.9 ms, scrub 2.9 / 3.0 ms. Its gocara figure (18.3 ms) times a mount that draws no strands: they are drawn when the Strands view is first shown | PASS (earlier pass); not re-run | **No.** 3 rounds; 1 major open. Closed by R-H | (1) The cakra's relayout and close packing put a transit leader behind another graha's label in 18 of the 53 English Strands states. (2) GS-K1 (the companion D1 has no transits) and GS-K2 (it stays Latin under `labels=hi`), recorded under R-B. (3) The owner's T1-03 edits were unapplied, and §6.6 lacked the note on when the strands are drawn. (4) The 03 owner's r3 note on the prototype's cakra was not recorded. (5) Under an unknown time the page draws no kakṣyā dots (`kakṣyā: bindus undetermined`), where T1-05's rule draws the dots of the contributors that hold all day | (1) Spec: T1-03 `No leader runs behind a label, a chip or a pill` (R-P); S14-A1 (§6.6). (2) Frozen-prototype limit: the port's companion is the shipped Transit chart (§6.6). (3) Applied (R-P): stations, the partner label and its leader, the retrograde marker, and the unknown-time States (R-K); §6.6 Performance. (4) Carried as the owner's note, prototype only: the prototype cakra keeps every ring label within 15° of its λ, and in a crowded sign packs its own labels closer (`SEL_PAD` + 1 side by side, 2 px vertically) and lays the ring out again before any label is left out (`ringPlace`). The port does not carry that cakra: the Strands view keeps the shipped transit wheel (`components/NakshatraWheel.tsx`, S14's from S5), and S14 tests the leader rule on it and on the strands' partner and station leaders (S14-A1, §6.6, round 2). (5) Frozen-prototype limit (spec round 3); S14-A2 (§6.6) |
| T1-04 Varga Strata (S9) | **Exit 0**, 224 loads: default (Grid), `view=strata` (instrument view) and 4 gate modes (`view=strata&vim=shadvarga`, `…saptavarga`, `…dasavarga`, `vim=shadvarga`). Every check passes. Perf at load 3.7–4.3: first paint p95 28.5 / 29.9 ms (`view=strata` 29.5 / 30.0 ms), scrub ≤ 1.9 ms, morph ≤ 4.4 ms | The blind statement gives the spec's read: widths are weights, the filled area is the score, the level line is the score. The bare "3 of 4" it misread is now R9's `band k of 4` beside the score, with the grade word. Not read blind since | **Yes.** 2 rounds; nothing open | (1) The owner's score-column and row-name edits were unapplied. (2) Its Matrix gate mode was loaded 0 times (critic P2-4) | (1) Applied (R-P): `band k of 4`, the grade words, `gradeBandsTitle('bphs4')`, and the row name `Jupiter: 9.82, <grade>, band <k> of 4 (<band range>)`, which `spec-values.cjs` now derives. (2) IK: the Matrix waiver named, never silent (§4.12); S09-A1 (§6.1) |
| T1-05 Kakṣyā Field (S10) | **Exit 0**, 124 loads: default and 5 gate modes (`mode=field`, `stamp=3`, `stamp=8`, `shodhana=1`, `shodhana=2`). Every check passes. Perf at load 2.6–3.2: first paint p95 35.0 / 38.5 ms, scrub 2.8 / 2.7 ms, morph 3.2 / 0.6 ms | PASS (earlier pass); not re-run. The earlier minors (the SAV bars not read as bars, a weak transit pin) are addressed on the page by the outlined SAV lane and the 10 × 9 Graha-ring pin; not read blind since | **Yes** (page). 3 rounds; nothing open on the page, but its layout differs from the spec it was gated against (critic P2-2) | (1) The owner's T1-05 edits were unapplied. (2) Layout: a 488 px companion, F = 365 at 1280 and 525 at 1440, and `Graha only` at 1280, against the spec's 384 / 456 px column and F = 512 / 600, which assumed a narrower AvGrid than ships. (3) Under spec round 3: the loupe line prints `Ju 5`, not naming the table its count is from, and the companion AvGrid and prastāra draw no Lagna mark under an unknown time | (1) Applied (R-P): pins 10 × 9 and 6 × 4.5, the Lagna 1 px clear of strokes and bars, the outlined SAV lane, Stamp and Śodhana from F = 320 with the note `no Stamp, Śodhana` below it, the hub's compact forms and the rule-line tags; `mean 28.0` (R-I). (2) Spec: R-O sizes (AvGrid 576 / 516 px as shipped; F = 482 / 382 beside the shipped 8 px gap; Field in place or the opened F = 600 card); S10 tests and S10-A1 (§6.2). The prototype's sizes and `Graha only` are frozen-prototype limits. (3) Frozen-prototype limits: the spec's loupe lines name their table (`Ar · SAV 29` over `Ju BAV 6`, T1-05), and the port keeps the shipped grid's and prastāra's dotted `lagnaVaries` bar and aligns the field's mark to it (§6.2) |
| T1-06 Sandhi Ladder (S12) | **Exit 0**, 116 loads: default and 3 gate modes (`chart=polar&pins=-360000,150000&probe=-360000`, `pins=-360000,150000&probe=150000`, `probe=1440000`). Every check passes. Two I4 NOTEs print, closed by R-A. Perf at load 2.9–4.0: first paint p95 23.8 / 23.2 ms, scrub 4.1 / 2.9 ms, morph 1.2 / 1.2 ms | The blind statement gives the spec's read: the ±U band, the flips inside it, and the span that holds as recorded. In bare view the bracket now carries its figures without the sentence (`D10 −6:01 to +2:33 D9`, in this run's bare render). The chip encoding still needs the key | **No.** 3 rounds; 2 blockers and 1 major open. Closed by R-H | (1) `P` at the probe near an open end of the bracket makes the page's audit raise `instrument sandhi: .sl-bra crosses “P1 +13:00”`; no gate load pins there, and the closing pin sweep failed 123 of its 306 loads (ref, c2 and polar; S12-A1). (2) At 1280 × 720 a probe drag scrolls the body 60 px, and the axis and Varga Lagnas rows leave the view. (3) The r3 verify lens confirmed the keyboard part of R-E; it refuted the pointer sentence (a probe grab scrolls the body at 1280 × 720). (4) §6.4 was not reconciled with T1-06 (critic P2-1). (5) Under unknown time the kit's `grahaTable` and companion print and speak noon longitudes (critic P1-1) | (1)–(3) S12-A1 to S12-A3 (§6.4); (3)'s pointer case is the named test `S12-A2 probe drag does not scroll the body` (S12-A2, S12-A3). (4) §6.4 reconciled (R-M): card sizes, the day ladder, the polar words, the caps, R17. (5) Spec: §1.1 item 8, T-STATE and T1-06 (R-K; T1-06's day path in §1.1 item 8's range form, its slots the app's ChartView, R-A); IK kit test and `noNoonValues` (§4.11, §4.12); a frozen-prototype limit |
| T1-07 Kāraka Ladder (S11) | **Exit 0**, 132 loads: default and 7 gate modes (`case=golden`, `case=tie`, `case=aktie`, `karaka=sevenMatruPutraSame`, `karaka=sevenNoPitri`, `derive=3`, `u=60`). Every check passes. Perf at load 3.3–3.4: first paint p95 34.1 / 35.8 ms, scrub 1.5 / 1.0 ms, morph 1.6 / 2.0 ms | PASS (earlier pass); not re-run | **Yes.** 2 rounds; nothing open | Nothing on the page. Keyboard: ↑ / ↓ / Home / End REVEAL in the drawing and in the traditional table, and one Tab or ⇧Tab leaves either and ends the REVEAL. The kit's `restoreFocus` re-focuses the last hit on any bus event while the focus is on `<body>`; 05 and 07 work around it on the page | IK: focus restore (§4.11). Spec: T1-07 unknown-time States (R-K); §6.3 States; §6.3 lists no acceptance item |
| T1-08 Bhāveśa Web (S17) | **Exit 0**, 208 loads: default (D9 in slot 3) and `slot2=bhavesha` (instrument view). Every check passes, contrast on the default view included; the I4 NOTE prints (R-A). Perf at load 2.8–3.5: first paint p95 37.3 / 39.7 ms (median 33.4 / 36.7 ms), morph 1.5 / 1.3 ms, no scrub hook; the default view's perf defers to the instrument view | The blind statement gives the spec's read: one arrow per bhāva, convergence on the 2nd, loops at home. Graded at the earlier closing; not re-run. Without the key, the "12th" chip and the default focus on bhāva 10 are unexplained | **No** (spec; perf headroom). 3 rounds. Closed by R-H | (1) Spec and this plan said the S1 banner replaces the web under unknown time and at a polar place; the page draws the Candra-lagna web and the polar Lagna web, correct per the engine and the oracle. (2) Perf headroom: medians 33–37 ms; p95 over 50 ms in 2 of 3 runs at load 9.5–17, and 65.5 ms at 1440 in one Close-phase gate. (3) Round 1's Follow-from-graha text, the 20 px key-row gap and the inspector's Motion / Latitude rule were unapplied. (4) The focus sweep's stale-capture flake. (5) A kit request for `mean 28.1` | (1) Spec: T1-08 States, INSTRUMENTS §5 OV1 / OV2, §5.3–§5.4 here, §6.9 and R19 (R-N). (2) S17-A1 (§6.9). (3) Applied (R-P); S17-A3, S17-A5. (4) IK (§4.12); S17-A4. (5) Moot: the mean is `mean 28.0` (R-I) |
| T1-09 Yoga Figures (S13) | **Exit 0**, 116 loads: default and 3 gate modes (`walk=figures`, and with `style=east` and `style=south`). Every check passes. Perf at load 2.5–2.8: first paint p95 23.3 / 25.5 ms, scrub 3.8 / 3.9 ms, morph 0.1 / 0.1 ms | PASS (earlier pass); not re-run | **Yes.** 2 rounds; nothing open | (1) I3: the generator restates the lit-bhāva sets (proven equal to the oracle) until IR-YO moves them into the engine. (2) The owner's rule-line `[disputed]` and badge-placement edits were unapplied. (3) A blank band below the figure's key, about 120 px at 1440 and 170 px at 1280. (4) `fitCaption` measures whole pixels while the clipped audit measures fractions (captions clip at 1390 and 1394 px) | (1) IR-YO (I3). (2) Applied (R-P); S13-A3. (3) S13-A1 (§6.5). (4) IK (§4.11); S13-A2 |
| T1-10 Sūryāntara Dial (S16) | **Exit 1, perf only.** 108 loads: default and `mode=transit`; every other check passes. At load 1.8–2.2 (a quiet machine, so no re-run): scrub p95 12.2 ms at 1440 (runs 14.1, 12.2, 11.4) and 11.5 ms at 1280 (runs 11.5, 11.4, 12.7), against 8 ms; first paint p95 62.0 ms at 1280 (median 58.0 ms), against 50 ms. First paint at 1440 is 35.4 ms and passes | The blind statement gives the spec's read: the Sun at the top, true elongation per track, heavy arc = asta, dashed arc = vakra. Graded at the earlier closing; not re-run. East and west are readable only from the hub's word | **No.** 3 rounds; blockers open on labels, perf and R-G. Closed by R-H | (1) Perf over budget at both widths on a quiet machine (gate column). (2) On several Transit days a label stands across the Sun from its dot or on its own track past its own end tick; Budha's label can be dropped (`leadZ`); `ownApart` tests the radius only; which rule gives way was an open spec question. (3) On `?at=` loads the time-bar pill reads `Now 2026-12-07 10:48 IST` while the dial shows another instant. (4) The R-G audit raises `__errors` for a correct note on a non-numeric `?at=`. (5) No gate load sweeps days or fractional instants | (1) S16-A5 (§6.8). (2) Spec: T1-10 label placement precedence, `RING_MAX` giving way (R-H); S16-A1, S16-A2. (3) S16-A3. (4) S16-A4. (5) S16-A1: sweeps at whole days and 2-hour steps, six widths, `labels=hi` |

**01, 02, 03, 06, 08 and 10 did not converge.** Under R-H their open items are the acceptance tests of S15, S18, S14,
S12, S17 and S16 (§6), or spec amendments already made. For 02, and for most of 08, the fix was in `INSTRUMENTS.md`
and this plan, and it is applied, each edit checked against the page. 08 still needs perf headroom under load, and 10
fails its perf budget on a quiet machine; both are package tests. **04, 05, 07 and 09 converged**; the owners' T1 spec
edits for them, and for 02, 03 and 08, are applied (R-P). The frozen-prototype limits (the kit's noon `grahaTable` and
companion speech, R-K; 05's sizes and `Graha only`; 03's GS-K1 and GS-K2; and, from spec round 3, 01's near words on
line 3 and its polar words, 03's missing kakṣyā dots under an unknown time, and 05's `Ju 5` loupe line and its grid
and prastāra with no Lagna mark under an unknown time) are not ported.

**Kit (IK).** The two kit defects listed here before the closing pass are fixed, and the self-test proves it. They
were: the gate never loaded a declared instrument view, and the contrast job had no waiver for a default view that
declares one.

- The gate loads a declared `instrumentView` and every `gateModes` entry as their own loads (control: a clean
  instrument view, 10 loads). This run loaded `view=sun` (01), `lanes=bhava` (02), `view=strands` (03),
  `view=strata` (04) and `slot2=bhavesha` (08) without `--query`.
- The contrast job waives a default view that declares an instrument view, and checks the instrument view instead
  (control: 4 loads). 08's default view now passes contrast.
- The blocker and the major from the kit's QA are also fixed:
  - a frame's `check(el)` never stands in for the kit's own reading of a built-in frame;
  - hook answers are counted frame by frame.

  Seeds in this self-test cover both.

What is left for IK:

1. Applied (R-P): `INSTRUMENTS.md` §1.11 and §1.14 carry the kit owner's patch: R-F at both widths (first paint the
   p95 of 20 cold mounts, a new window each), and T-ANG / T-TIME run in the kit, with `check(el)` only for a page
   frame of no built-in kind. `spec-values.cjs` exits 0.
2. Residual limit: the gate holds the kit's counts to the marks drawn frame by frame, not mark by mark. If a frame
   loses an audited mark and gains an unaudited one after the audit, its counts stay equal. The README states this.
3. `gate.cjs` compares `timeErrMax > 1000` and labels it ms, but the kit reports seconds. Nothing slips through today,
   because the kit's own over-1-second check fails the load, but the label is wrong. The prototype gate is frozen;
   the port's helpers report time errors in seconds throughout.
4. The owners' kit requests and the critique's kit items are carried into IK's own lists (R-Q; §4.11 and §4.12): the
   load average and Electron process count beside each perf result; the first-paint mark taken before an instrument's
   own audits; `fonts.ready` after data-ready, and an audit after a view switch (03); the focus sweep's stale capture
   (04, 08); fit functions measuring in fractions (09); the faint hatch (01); state coverage of every view and mode
   under `labels=hi`, unknown time, a polar place, reduced motion and perf (critic P3-8); the named Matrix waiver (04,
   critic P2-4); focus restore (05, 07); the reduced heights; grid bounds on every engine boundary, printed or not
   (critic P3-6); the R-K kit test and `noNoonValues` (06, critic P1-1); per-tab persistence; and the `axTree` helper
   for IQ's VoiceOver pass. The requests that only concern the prototype code (a batch measure for `J.tw`, a lighter
   `PAINT.build`) are not ported as such; 10's `?sweep=1`, fractional-instant and focus-state jobs are S16's
   acceptance test S16-A1.
5. Edits to the frozen sources in this pass. None changes what an instrument draws, but they change the md5s recorded
   for the serial run above, whose evidence stands for the code it ran:
   - `js/02-bhava-river.js` and `js/05-kakshya-field.js`: header comments cite `mean 28.0` (R-I); comment lines only.
     In round 2 the 05 comment's cite of the shipped mean moved from `Inspector.tsx:1105` to `Inspector.tsx:1629–1633`
     (the comment and the floor to one place); a comment line only.
   - `tools/gate.cjs`: the two I4 NOTE strings say R-A closed them (R-P).
   - `js/gallery.js` and the prototype README: the gallery's rule line and the `Pictures n/10` check (R-P); in round 2
     the rule line's visible words shortened (the rest in its `title`) and the line put in the clipped audit
     (`data-role="foot"`), with the README saying so; shots in the Gallery bullet above.
   - `tools/spec-values.cjs`: derives the T1-04 row name with its grade band, and the R-I check; in spec round 3,
     T1-05's loupe line `Ar · SAV 29 · Ju BAV 6` and the widened R-I check (every `mean <number>` reads `mean 28.0`);
     in its fix-up, the loupe lines `Ar · SAV 29` over `Ju BAV 6` and the R-I match made case-blind, with a backtick,
     `:`, `=`, `≈`, `~` or `(` allowed between the word and the number (R-I bullet above); in its second fix-up, the
     connective words, `average` and the reverse form `<number> (SAV mean)` in the R-I match, and the header comment
     wrapped to 120 columns.

---

## 10. Out of scope (this wave)

- Tier 2 instruments and engine requests AV5, BT3, BT4, OV3, DA5, ST1 (life events, vault-encrypted), unless the owner
  promotes them.
- The app-wide time cursor (the per-tab instant is built to become it), tzdb E4a, Julian/pre-1800 beyond what S7
  ships, E6c, E13b, varṣaphal, KP sub-lords, Nabhāsa, PDF/SVG export.
- Any graha colour palette (rejected, INSTRUMENTS §1.4); any circle for life time (killed, §4).
- Shipping prototype data, prototype `kit.js`, or any fixture: the prototypes stay under `docs/plan/design/prototype/`
  as frozen design references (R-H).
- The udaya layer (INSTRUMENTS §3 `Udaya layer`; R-C, R-L): R14's sunrise ticks, the kṣaya / vṛddhi flags, the open
  tick and the avoid hatch, with the tests that went with them in §6.7: the `CycleSunrise` tick unit tests and the
  check `ticks ⇔ kṣaya/vṛddhi ✓`, the T-FAIL tick that contradicts a kṣaya flag, the e2e of 0 tick / flag mismatches
  2025–2027 at Delhi and London (whose almanac comparison stays IR-PA's, under its named convention, R-J), tick
  REVEALs, and the nearBoundary hollow tick. They return with the layer if the owner promotes it. S15 states kṣaya
  and vṛddhi in its readout words only.
