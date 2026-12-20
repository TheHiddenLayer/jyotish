# Implementation scope for this pass

Authority order: this file > `plan-final.md` > `plan-fixes.md` / `plan-redesign.md` > `docs/NORTH-STAR.md`.
Visual design authority: the judged design system `docs/plan/DESIGN.md` (copied in when the design workflow finishes);
it supersedes the token/typography values in `plan-redesign.md` §1 where they differ. Structure, behaviour and
ownership still come from `plan-final.md`.

## In scope

Wave 0 (serial): H (hotfix lane), C1 (contracts + settings defaults epoch), C2 (process/IPC/engine seams),
U1a (tokens, typography, CSS split, theme boot, e2e harness split), U1b (shell, palette, keymap, components).

Wave 1 (parallel, disjoint files; "+O" = paired independent oracle agent working from the spec delta only):
- Engine: E4b, E4c (ishtakāla only; Julian calendar deferred), E5 (no pre-1800 ephemeris files), E6a +O, E6b +O,
  E7a +O, E7b +O, E7c +O, E8 +O, E9 +O, E10a +O, E10b +O, E11 +O, E12 +O, E13a +O, E14 +O, E15 +O.
- Platform: E1 (Phase 1 only), E2, E16, E17, E18.
- Intake: I1, I2.
- UI: U2, U3, U4, U5, U6, U7b, U8a.

Wave 2A: S1–S8 (surfaces only for in-scope engine packages). Wave 2B: INT. Then a detail-QA loop.

## Deferred (do not create stubs, channels or settings for these)

- E4a pinned tzdb with backzone (needs a tzdata download; to be offered to the owner separately). Until then the
  existing ICU-based zone path stays, and the app must SAY so: `zoneRules.source = 'runtime-icu'` in provenance and a
  `TIME_HISTORICAL_ZONE` info warning for pre-1970 births in zones known to differ under backzone.
- Julian calendar input and pre-1800 ephemeris files (E4c Julian part, E5 pre-1800 part).
- E6c regional solar calendars, E13b eclipses/returns, varshaphal, E1 Phase 2 (DEK/recovery key), KP sub-lords,
  graha ārūḍhas, Nabhāsa yogas, PDF/print export, multi-document time cursor (see plan-final §10).

## Process rules for every agent

- Work in this branch's shared worktree. Other agents edit
  other files concurrently: touch ONLY files your package owns (plan-final §8). If you need a change elsewhere,
  write it under "Requests" in your report.
- Never run `git checkout`, `git reset`, `git stash`, `git clean`, `git commit` or anything that rewrites other
  files. No `eslint-disable`, no `@ts-ignore`, no loosened tolerances.
- Gate script: `$SCRATCH/gate.sh quick|full`, not in the repo (typecheck, lint, vitest;
  full adds oracle pytest + 500-case TS↔Python cross-check). Python venv:
  `$PY` (README).
- While other packages are mid-edit, a global typecheck may show errors in files you do not own; judge your own
  files (`npx tsc --noEmit -p tsconfig.node.json 2>&1 | grep <your paths>`) and run your own tests
  (`npx vitest run <your test paths>`).
- Engine rule changes: spec delta first (docs/spec), then TS, with at least one EXTERNAL vector (published worked
  example, JHora/PyJHora output, almanac) per changed rule. Never generate expected values from the TS code itself.
- Attention to detail is the owner's top demand: every user-visible string, number, alignment and state matters.

## Design authority (final)

- `docs/plan/DESIGN.md` is the judged design system ("Observatory", final, after three detail-QA rounds). The reference
  prototype is `docs/plan/design/prototype/` (open `01-home.html` … `08-vargas.html` with `?scheme=light|dark`); its
  `js/chart.js` packer and `verify()`, `js/core.js` formatters and `jyotish.css` tokens are ported, not reinvented.
  Reference renders (1440×900 @2x, both schemes) live in the session scratchpad `design/final/shots/`.
- Fonts: use the bundled files in `docs/plan/design/prototype/fonts/` (the Inter latin face is patched by
  `tools/patch-inter.py` so tabular figures do not widen the hyphen). Copy them into the renderer assets; do not
  re-download.

### Port deltas (the prototype shows things this pass does not ship; the React port must say the truth instead)

- Time zones: E4a is deferred, so nothing may say "tzdb 2026a". The status bar and intake "Resolved" header show the
  runtime zone source, e.g. `tzdata <process.versions.tz> (ICU)`, and pre-1970 births in backzone-affected zones carry
  the `TIME_HISTORICAL_ZONE` info warning instead of the "post-1970 offset" check.
- The "Library verified · N charts recomputed, no drift" activity row appears only if the recompute-and-compare
  actually ran (E17/I2); otherwise omit it. "Copied D9 as SVG" is allowed only if SVG copy ships; PDF/print is deferred.
- Shell fixtures (`fixtures.js`: names, tags, notes, activity log) are never shipped as data; the port reads the vault.
- Every astronomical value shown must come from the engine through IPC (D24); the prototype's `core.js` derivations
  that are astrology (not formatting) move into the engine with an oracle vector, or are dropped.

- **IAST spelling (orchestrator decision):** the anusvāra is always `ṃ`: Viṃśottarī, Viṃśopaka, Navāṃśa, Ayanāṃśa, Saṃvatsara, even where DESIGN.md or the prototype write `m` (they mix "Vimśottarī" with "Navāṃśa"). Identifiers, settings ids and stored values keep their ASCII spelling; only displayed text changes. The e2e IAST check enforces it.
- **View digits:** each section keeps DESIGN's fixed digit. Digit 6 (Yogas) stays unbound until its Wave 2A surface ships, so the view bar shows 1–5, 7, 8 in the meantime; INT confirms the gap is closed. **Closed (INT-R, 2026-12-09):** S2's Yogas view is registered (shell/TabContent.tsx `yogas`, styles/index.css, the shortcuts sheet's Yogas group); the view bar binds 1–8 and only 9 (Notes, omitted) is inert (e2e shell and help steps).

### Design-to-scope reconciliation (orchestrator decision; overrides plan-final §10 where it says so)

The design is the target. Where it shows something whose engine or storage work is deferred, the element is
**omitted** (never a placeholder, never a disabled control, never fixture data). Ship in this pass:

| Design element | Ships? | Owner | Notes |
|---|---|---|---|
| Toolbar: Home, chart tabs (open charts, each with its own view state), `+`, ⌘K field | yes | U1b | Overrides §10 "multi-document tabs" for tabs only; there is still no shared time cursor. |
| Chart header identity row + chips (Time ±, ayanāṃśa value, profile) | yes | U1b | Vāra note ("Śanivāra, before sunrise") from engine vedic-day data, not renderer logic. |
| View bar 1–8: Overview, Vargas, Daśā, Transit, Strength (Aṣṭakavarga inside), Yogas, Jaimini, Pañcāṅga | yes | U1b (registry), S2 (Yogas) | **Notes** section omitted (notes editor deferred). |
| View-bar right side: style segmented; Daśā system/Sibling/Level/Now; Vargas Grid/Matrix + Scheme | yes | U1b / U4 / U8a | **Lens** and **Practitioner/Research density** omitted (deferred §10), and so is the Research sky strip. |
| Time bar: MD/AD/PD chain, life ribbon, next-24-months strip, Now pill | yes | U1b shell, U4 data | ← / → select the previous / next change and focus it in the Daśā inspector (no time cursor; nothing recomputes). |
| Inspector 320: Graha / Bhāva / Period focus, Related chips, "Why" derivations (nakṣatra/pada, daśā period) | yes | U1b stub, U3, U4 | Derivation numbers come from engine output with provenance; the renderer only formats. No Notes block. |
| Moon porthole (phase at birth) | yes | E5 adds Moon illuminated fraction + waxing flag to engine output; U1b/U3 draw | Never computed in the renderer. |
| Planet table incl. Motion/day, Latitude, D9 column, State chips (C, R, Yd won/lost) | yes | U3 | Yuddha winner from E7a's single implementation. |
| Command palette with grouped results + chart preview pane | yes | U1b | Grammar footer lists only commands that exist ("2031-05 moves the time cursor" omitted). |
| Intake sheet: label column, interpret-as-you-type echoes, gazetteer, live preview, Resolved panel, sensitivity strip | yes | I1/I2 (+E12, E16) | "tzdb 2026a" replaced per port deltas above. |
| Home: Library table, Today pañcāṅga panel, prep brief, Daśā activity lanes, Coming up | yes | U7b (+U5 for Today, U4 helpers) | **Recent / activity log** omitted (no activity store this pass). |
| Daśā explorer: lanes, funnel, pinned treegrid, period inspector, Between the lords | yes | U4 (+S4) | Notes anchored to periods omitted. |
| Vargas grid + Vimśopaka + Same-sign panel; Matrix | yes | U8a | |
| Export (SVG/PDF/print), notes, tags editor, lenses, explain mode beyond the two Why stacks | no | — | Deferred. |

### Orchestrator rulings after the Wave 1 engine integration (2026-12-08; override plan-final where they say so)

Principle: a classical text beats an unsourced convention, and the clock a birth record was written in beats the
zone database's modern reading. Every ruling below keeps the other reading available as a DISPUTED choice with its
sources, never hidden.

1. **Gochara of the nodes (`transits.gochara.nodes`): DEFAULT `asSun`.** Phaladīpikā 26.2 says *tigmāṃśuvad
   bhoginau* (the two serpents are like the Sun: 3, 6, 10, 11 from the Moon; Sastri tr., Adh. XXVI śl. 2: printed p. 286, p. 321 in wisdomlib's numbering). No verse was located for
   "both nodes as Saturn" (plan-fixes E13 item 3, NORTH-STAR §2.23 ★). This overrides plan-final E13a: `asSaturn`
   stays a DISPUTED variant and raises `UNVERIFIED_RULE` when chosen. "Rāhu like Saturn, Ketu like Mars" (NS §2.9) is
   the nodes' natural relationship, not a gochara rule.
2. **Vaśya split (PF E11 item 2): not added.** Every source that divides Sagittarius and Capricorn divides them at 15°
   (BPHS 4.17–20, Tiwari pp. 148–149, PyJHora); the MC 6.23 commentaries class whole signs inside a different point
   scheme, so a "split" setting would mix two schemes and give Sagittarius no sourced class (compatibility §10 item 4).
3. **Historical legal time (astro-core §11 item 20): apply the territory's legal clock by default** where the
   birthplace lies inside a territory whose law then fixed a clock the zone id does not reproduce: Dublin Mean Time
   (−0:25:21) everywhere in Ireland from 1880-08-02 to 1916-10-01 (Statutes (Definition of Time) Act 1880; Time
   (Ireland) Act 1916), and German legal time (CET from 1893-04-01, with German summer time 1916–1918) in
   Alsace-Lorraine until France restored its own time there in 1918 (exact date from a cited source). The
   result carries an info note naming the law, and offers the zone's own reading as the alternative. Backzone
   standard offsets (ZR-2 `BACKZONE_STANDARD`) stay offered as a warning, not applied; ZR-6 `TIME_LEGACY_ZONE_ID`
   stays a warning; the WET/EET offers after 1970 stay as implemented. The plan-final D10 "same-offset" reading
   stays as LM-5 implements it.
4. **Davao-type slivers (LM-4):** an unknown time on a date that never reached noon stays refused, with the true
   message ("did not reach noon … the clocks went from A straight to B").
5. **Argala vipareeta [11,3] (jaimini D-13/D-18):** the current DEFAULT and its DISPUTED record stand.
6. **Deferred:** a Moon-nature (Aṣṭamī) setting for natures (strength §C.7a); choosing which occurrence of a repeated
   date an iṣṭakāla means (IK-7 step 7 keeps refusing and says why).
7. **Performance exception, recorded not hidden:** the 80-year transit ledger meets its < 3 s budget on the default
   settings; with true nodes (≈3.4 s) or topocentric positions (≈15.5 s) it exceeds it. It runs off the main thread
   and the UI must show progress for it; the bench reports both figures. Measured since: true nodes ≈3.3–6.4 s,
   topocentric ≈13.5–29.3 s depending on machine load (transits §3.9).
8. **Territory From instant:** both territories of ruling 3 start at 00:00 of the birthplace's local mean time on
   the statutory date (Ireland 1880-08-02, as backzone Europe/Belfast "LMT 1880 Aug 2"; Alsace-Moselle 1893-04-01).
9. **Later dates of a territory-legal chart** (daśā dates, transits, any instant other than birth) are shown on the
   clock the birthplace kept at that instant: the territory's legal clock inside its window, the chart's zone
   outside it. The engine exposes that clock in the chart result; the renderer only formats.
10. **Long transit ledgers** (more than about 2 years) get their own 120 s answer timeout on the engine host; the
   30 s background timeout stays for everything else; a newer request with the same coalesce key still cancels. The answer
   timeout counts from when the host starts work on a request, not from when it was accepted, so a short request
   queued behind a long ledger is not timed out by the wait.
11. **Clarifications of rulings 8 and 9 (2026-12-08, after the second engine follow-up):**
   - Ruling 8 applies to every Irish birthplace whatever its zone id (Europe/London, Europe/Dublin, Eire, GB-Eire):
     ruling 3 says "everywhere in Ireland".
   - Before the territory's From instant, the birthplace clock follows the chart's own pre-standard-time rule (the same
     effectiveOffsetFn the birth uses: the birthplace's mean time by default, the zone's LMT under zoneLmt), never a
     zone reading the place did not keep. One clock model per chart.
   - Ruling 9 extends to every chart entered in zone mode whose clock over time is not simply its IANA zone (an LMT-era
     birth, or a birth at a territory birthplace): later dates follow the clock the birthplace kept at each instant. A
     chart entered on a fixed offset or in LMT mode keeps that one clock for every instant (the user chose the clock).
     A pinned saved birth keeps its pinned offset for the birth itself.
   - The daśā calendar-year boundaries of such charts follow the same clock.
12. **Countdowns across midnight:** under 24 h of elapsed time a countdown uses the clock form (`in 13h 42m`); at
   24 h or more it counts civil days in the chart's clock (`in 2 d`). "In 1 d" for an event 31 minutes away misinforms;
   DESIGN §2's "under one day" is read as elapsed time (display §9.6.5 item 8; return to E14 fix round 1's rule).
13. **Which charts carry the birthplace clock (after the third engine follow-up; astro-core LM-10 "Which charts"):**
   option (a). The presence test covers every instant a chart can show, not only the birth: the span from the birth
   minus a look-back bound to the end of the chart's forward range. The look-back bound is the longest period any
   offered daśā can have begun before the birth (derived from the daśā tables in code, not a typed literal; about 21
   years), which also covers the birth day's sunrise and the start of its tithi and nakṣatra. `resolveChartTime`
   computes it, so the resolveTime channel and the chart stay identical. Ottawa 1895 and Buffalo 1883 become cases.
   - An iṣṭakāla chart whose offset comes from the zone (iana, iana-choice, iana-zoneLmt) is a zone chart for rulings 9
     and 11: its sunrise and later dates follow the birthplace clock, never the birth's one offset.
   - A pinned saved birth's ±1 s birth segment is the engine's device for "the birth keeps its pinned offset"; no view
     names it as a clock the birthplace kept (the daśā Times title leaves it out and merges the neighbours).
14. **Spellings settled:** *saṃkrānti* (the anusvāra is always ṃ, संक्रान्ति), *Gocara* (गोचर), and *Brāhma muhūrta*
   (ब्राह्म मुहूर्त: the vṛddhi adjective, as Manusmṛti 4.92 *brāhme muhūrte budhyeta*). Engine strings, specs, oracle
   twins, tests and renderer labels change together.
15. **Out-of-OWNS edits of the third engine follow-up, ratified:** the strings group's message-text edit at
   `src/shared/settings/panchanga.ts:59` and its twins in jaimini/matching/transits specs, oracle and tests (text only,
   diffed, nothing weakened); the host group's `verdict()` fixture in `oracle/tests/test_matching.py` (a one-case
   dump instead of an empty one, required by the empty-dump refusal; all 17 exit-status assertions unchanged).
16. **IC's out-of-hub edits (2A-0), ratified** (`docs/spec/redesign/IC.md` §18; each file returns to its owner with
   only these lines changed): `src/main/engineHost.ts` `startUtilityEngineHost`'s `call` routes by
   `requestRole(channel, req)`, the prefetch route of R-R (§18.1); `views/Overview.tsx` `slotVarga` and
   `components/Inspector.tsx` `slotVarga`/`slotV` add `!== 'bhavesha'` (a stored `'bhavesha'` shows D9 until S17) and
   the comment above `OVERVIEW_SLOT_OPTIONS` in `model/settingsMeta/display.ts` (§18.2); `bridge.ts` `METHODS` gains
   the eighteen method names (§18.3); `shared/types/unknownTime.ts` gains `UnknownTimeResult.vimshopakaDayRange?` and
   its two type imports (§18.4); `test/integration/dump-runner.ts` `caseTrialOffset` (§18.5); `dump.test.ts`,
   `oracle/tests/test_dump_registry.py` and `test_dashas_ext.py` `test_dump_wiring` gain the eleven instrument keys,
   a key without a function absent from the dump, every shipped key still asserted computed in order (§18.6);
   `engine-host.test.ts` parity gains one valid request per instrument channel and the BT6 trial chart (§18.7);
   `NakshatraWheel.tsx` reads `resolveDirection(display.chartStyle, display.wheel.direction)` and
   `settingsMeta/display.ts` offers `Follow the chart style` first, with its help (§18.8). The state fixtures of
   ruling I7 are `test/fixtures/instrument-states.json` (§18.12). **Accepted exception to 2A-0's "0 behaviour
   change":** ruling I2's `'auto'` default (§15.2): on a fresh install the nakṣatra wheel beside a South Indian chart
   turns clockwise and Settings shows `Follow the chart style`; an epoch-0 settings file on `'anticlockwise'` is asked
   once, as one more changed-defaults item (the e2e's file: 6 items where it had 5); no computed value changes; source
   PVR-TB §1.3.4, Figure 1. The e2e's transits step restores `'auto'`, the default (§18.16, applied by the lead).
   **Requests recorded:** IR-PA and IR-SU each land their field with the request to make it required
   (`DayPanchanga.yogaVriddhi`, `CombustionInfo.orbs`), and INT applies it with every producer the typecheck names
   (§18.11). The session's permission handlers grant `clipboard-sanitized-write` to the app's own main-frame page and
   deny everything else (`src/main/security.ts` `permissionGranted`, applied by the lead for IK §14; NORTH-STAR SEC-005).
   **Each IR package edits its own key's row** of `ORACLE_EXT_SECTION_KEYS` in `test/integration/dump.test.ts` (and its
   oracle twin's row) when its unit lands, a one-row edit of an INT file, ratified here so that IC §18.6's all-or-nothing
   test holds the landed keys.

### Instrument rulings (2026-12-08, after the instruments workflow; amend INSTRUMENTS.md and INSTRUMENTS-PORT.md)

Basis: the owner's direction (traditional presentations are first-class and never contradicted; instruments are aids;
deeply intuitive; accuracy paramount) and the completeness critique of the instruments run.

- **Port ratification list (INSTRUMENTS-PORT §9):** R1, R2 (`⇧S`), R3, R4, R5 (`trialOffsetMs`), R13, R18, R20, R21
  accepted as proposed. R6: no exception to the motion limit; the Stamp is split into DERIVE steps of ≤ 480 ms each.
  R12: the follow uses an existing motion token; no new easing. R11: the Daśā lanes panel opens on **Periods**; Bhāva
  is the second segment. R7–R10, R14–R17, R19: the geometry amendments stand as recorded, subject to the gates below.
- **I1 Tradition first in layout.** On every surface the traditional view is the default view and keeps its designed
  width at 1280 and 1440 (day scroll ≥ 404 px, AvGrid columns ≥ 28 px, the gocara table and the chart cards
  unsqueezed). Where an instrument and its companion do not both fit, the instrument becomes a segment or a card the
  user opens, never a squeeze. Every instrument card can be collapsed; the choice persists per surface.
- **I2 Wheel direction follows the chart style** by default: South Indian clockwise, North and East anticlockwise;
  `display.wheel.direction` overrides it. An instrument never turns against the chart the user reads beside it.
- **I3 No hand-typed values** in the spec, fixtures or goldens: examples are generated from the engine dump of the
  reference chart, or marked format-only. The yoga figure family and lit/ringed rules live in the engine (IR-YO), not
  in a generator.
- **I4 Data text ≥ 10 px**, no exceptions (the 9 and 9.5 px station letters, chips, tags and badges are raised).
- **I5 One time control:** the time bar's instant. An instrument header carries only its own event steppers (named for
  the event, e.g. `Station [ ]`), never a second "Instant". An instrument following "now" updates at most once a minute
  and without motion; tests run under a frozen clock.
- **I6 Accessibility:** every instrument has Copy as text and a spoken list equal to it (T-A11Y), honours Increase
  Contrast, and has pointer targets ≥ 24 px (invisible hit areas over thin marks).
- **I7 Gates cover more than one state:** a second chart, Devanagari labels, reduced motion, unknown birth time, a polar
  place, the six DESIGN widths at 1x and 2x, and a keyboard focus sweep; the perf budget (first paint ≤ 50 ms, scrub
  p95 ≤ 8 ms, median of repeated runs) stands.
- **I8 Comprehension is tested, not asserted:** each instrument gets a blind read (a fresh reviewer sees only the
  instrument, no legend, no caption, and states its insight; pass = the spec's 3-second read). An instrument that fails
  is reworked or moves to Tier 2. The owner's own read and a practitioner sign-off are external acceptance items:
  recorded as pending, never claimed.
- **I9 Names:** title case for both words ("Gocara Strands", "Sandhi Ladder"); IAST per ruling 14 (Viṃśottarī,
  saṃkrānti).
- **I10 Convergence:** prototype fix rounds follow the screen-pass rule: after the first QA round only new blocker or
  major findings are raised; at most four rounds; what is left is listed, not hidden.

### Instrument close-out rulings (2026-12-09; recorded in INSTRUMENTS-PORT §9.2)

- **R-A** The port draws companion and inspector charts with the app's ChartView (D26): the prototypes' I4 NOTE on
  their own chart markers is closed. **R-B** 03's natal-only Latin D1 is a recorded prototype limit. **R-C** 01's
  kṣaya/vṛddhi and hatch read moved to the Tier 2 Udaya layer after its second failed blind read. **R-D** Grid
  boundaries are printed from integer arc-minutes/seconds. **R-E** Where a page is right per engine and oracle and the
  T1 prose is stale, the T1 prose is amended. **R-F** Perf is measured on cold mounts, p95 of 20, at 1440 and 1280;
  budgets unchanged. **R-G** An `?at=` outside coverage is clamped and the page says so.
- **R-H (amends R1)** The port starts now; the prototypes are frozen design references. Spec-level questions are
  settled in INSTRUMENTS.md / INSTRUMENTS-PORT.md before a package starts; open implementation defects (perf, label
  placement, wiring, audits, layout) become named acceptance tests of the package that reimplements the instrument.
- **R-I** The SAV mean is one value everywhere, truncated like the app: `mean 28.0`.
- **R-J** Almanac comparisons name their sunrise convention: Drik Panchang only under the upper-limb refracted
  sunrise; the default geometric sunrise is compared against the oracle. Chennai 2026-12-09 is the divergence vector.
- **R-K** Under an unknown birth time an instrument never prints or speaks a noon value as known: moving quantities are
  shown as their day range or carry the varies mark; T-STATE checks every graha against its day arc.
- **R-L..R-Q** S15 drops the udaya layer (Tier 2) and states the near-boundary words exactly; S12 follows the amended
  T1-06; S17 follows the page's unknown-time Candra-lagna and polar-Lagna webs; T1-05's spec geometry stands if it fits
  the app's view (never a squeeze); owners' correct specEdits and the kit's §1.11/§1.14 patch are applied; IQ gains a
  VoiceOver pass, each package an engine-plus-paint budget and per-tab persistence of instrument state.
- **R-R (spec round 3)** One cold-view-switch budget: the instrument is painted at its final size with every series
  that does not wait on a named slow request within p95 ≤ 150 ms at 1440 and 1280 (provisional until IQ measures the
  packaged app). A series that waits on a slow request holds a fixed-size pending state in place (no layout shift)
  and is a named exception with its figure and request; such requests are prefetched in idle time when a chart opens,
  on engine host B, so a prefetch never delays a cold request on host A. A series paints only when every request it
  reads has resolved: a partial paint (a chip at a wrong time, a dot without its label) is a wrong paint.
  **R-S** Near-boundary words are always visible text: part (iii) of the Orrery's line 3 moves to a reserved line 4,
  never only into a title. **R-T** The polar qualifier says `not classified (no sunrise)`, never a bare "no udaya",
  which a jyotiṣī reads as kṣaya. **R-U** Under an unknown time a quantity with no engine day range reads
  `undetermined` with the varies mark (Motion / day included) until its engine request ships; a value that does not
  vary (a single janma nakṣatra) is shown plain. R-J's new moon is 06:21:51 IST (06:21:51.16), not 06:21:50.

### Wave 2A cohesion rulings (2026-12-09)

- **W1** One shared yoga-instance formatter; Nīcabhaṅga is named by its debilitated graha. **W2** One relation
  vocabulary on DIGNITY_NAMES per label mode. **W3** No text U+2192; the shared SVG arrow. **W4** Engine text never says
  "undefined"; offsets `UTC+05:30`; "undetermined"; the polar text comes from the engine. **W5** "Sūrya Siddhānta"
  everywhere, the spec included. **W6** Unverified is always the shared Badge. **W7** Compare titles are IAST with the
  sa-Deva gloss; "Pītāmbarā cakra". **W8** Unknown time: a fact is marked wherever it varies and never where it cannot;
  engine fields first. **W9** Empty-state hints never point at disabled or absent controls; "assumed ±N" vs
  "recorded ±N". **W10** A picked Daśā seed is named on every surface.
- **W11** Time uncertainty is written one way: `±15 min` (no-break space), chips and prose alike. **W12** No Devanagari
  sign abbreviation equals or is one mark from a graha letter (Makara `मक`). **W13** One Devanagari figure scale.
  **W14** "Varies" is decided per shown fact, by the engine for astrological facts; never a card-wide tag over rows that
  cannot vary. **W15** An empty value is `—` with a spoken "none"; a value never starts with `—` followed by words.
  **W16** "undetermined" and "varies" always use the shared Varies mark. **W17** One order and one wording across
  surfaces (Flags line in the Yogas list's order; one partial-aspect note). **W18** One shared Devanagari offset for
  dotted varies rules. **W19** The focused pill keeps an open mark's ink; its dotted rule marks it. **W20** No `noqa`
  in the oracle. **W21** W5 covers docs/spec. **W22** The two Today surfaces pick the day by one rule. **W23** Duration
  runs accept the engine's no-break space.

### Port-C rulings (2026-12-12; the lead, after the IR lanes)

- **C1 (IR-GO R8 = IR-SKY R17): the true-star ayanāṃśas leave out the Sun's light deflection of their reference star.**
  Under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` (SE 27, 28, 29) the ayanāṃśa is the star's place without the
  deflection. A station is the planet's reversal against the stars, and the bending of one star's light near the Sun
  is not a motion of the zodiac: no jyotiṣī counts Saturn turning three times in a day because the Sun passes δ Cnc.
  The star's precession, nutation and annual aberration stay (SE's apparent place otherwise), so the values equal SE's
  near the Sun's passage of the star (at most ±2.7″ for δ Cnc; 0.24″ at 2 d from it, 0.048″ at 10 d, 0.024″ at 20 d,
  0.010″ at 45 d; over 0.01″ on about 90 days of each year: 91.5 d TRUE_PUSHYA, 90.1 d TRUE_REVATI, 89.3 d TRUE_CITRA
  in 2026; IR-PA3 §2.5 and R14; checked with pyswisseph 2.10.03). Realization, one value everywhere (positions, speeds, the motion predicate, the
  dashboard's ayanāṃśa, every scan), in both twins:
  1. the true ayanāṃśa is `get_ayanamsa_ex_ut(t, SEFLG_SWIEPH | SEFLG_NOGDEFL)` (SE honours the flag for these
     modes: −2.60″ at JD 2484630.30, measured), the mean one the same with `SEFLG_NONUT`;
  2. a sidereal position is the tropical apparent position (`SEFLG_SWIEPH`, `SEFLG_TOPOCTR` where set; the planet's
     own deflection stays) minus (1), and its speed the tropical speed minus (1)'s rate, which AC §2.2 defines
     exactly (one rule in both twins); `SEFLG_SIDEREAL` is not used under these three modes;
  3. the other modes are unchanged bit for bit.
  The second question (the star's aberration and nutation) is ruled: they stay. TEMPORA's unexplained +6″ is recorded,
  not fitted. Owners: AC §2.2 and T §2–§3 (`docs/spec/astro-core.md`, `docs/spec/transits.md`,
  `src/engine/ephemeris.ts`, `src/engine/transits.ts`, `oracle/py/astro.py`, `oracle/py/transits.py`, and every other
  oracle module that calls SE's sidereal path directly, `oracle/py/panchanga.py` `_sid_lon` (IR-PA3 R13) included:
  the C1 oracle twin routes each through astro.py with a targeted edit), spec first;
  the pinned true-star vectors of AC are recomputed under (1) and marked so. Acceptance: R8 (a)–(e) of IR-GO §10 and
  IR-SKY §3.10's figures within their bounds (R17 option a), the LAHIRI results unchanged bit for bit, the 500-case
  cross-check 0 mismatches.
- **C2 (IR-SU Request 14, ruling 1): a mixed unknown-time day is refused whole.** One source for a graha's C and R
  within a day; the alternative draws a cycle cut at `A.end` that no other T1-10 state draws.
- **C3 (IR-SU Request 14, ruling 2): the sign of the geocentric r of Mercury and Venus comes with SU2's elongation
  patch**, which is served wherever SU1 refuses: the sign at the instant and, over an unknown-time window, the zero of
  r inside it (names by IC and IR-SKY). A refusal's details stay data-free.
- **C4 (IR-OV §12 item 4): INSTRUMENTS-PORT §5.3's OV row is reworded** to "the lordship entries the authors of nine
  printed charts state, marked per house (IR-OV §8.1), and `houses[].lord` equal to the derived lords on the 500-case
  cross-check; no complete published lordship table could be read without downloading (IR-OV §10 Q7)". A JHora
  printout is a download and needs the user's permission; it is not sought for this pass.
- **C5 (IR-DA §12 item 8): the dusthāna rail is drawn for an excepted 8th lord and for the disputed 6th and 12th
  lords, with a mark that names the exception or the dispute.** The lordship is a fact and the tradition is shown,
  never hidden: the rail takes the qualified stroke of the instrument's existing vocabulary and a small mark; the
  title, the spoken list and Copy as text say "excepted (BPHS 34.2–7)" or "disputed (lordship alone, IR-DA §10 Q3)".
  The engine supplies the qualifier as a field of the `dusthana` reason (`null`, `'excepted'` or `'disputed'`; IC
  spells it); the renderer never parses `source`.
- **C6 (severity for every later review).** Serious means one of: a value shown, spoken or dumped is wrong against
  the spec or the tradition on a chart the app accepts; the twins disagree on the cross-check or a variant sweep; an
  acceptance item is missing or its test asserts nothing; a crash or refusal on accepted input; a gate check red. An
  invariant that fails only inside SE's numerical noise (about 1e-9° or 1 s) and changes no shown, spoken or dumped
  value, count or order on such a chart is minor: the owner records its bound in the spec as a known limit. A
  finding already reported is raised again only with new evidence that the fix did not hold.

### Port-C rulings after the lanes (2026-12-12; the lead)

- **C7 (IN-strata §9): under an unknown time the host surfaces print the day's Viṃśopaka range, as the strata do.**
  VA2 (`vimshopakaDayRange`) has landed, so ruling (b): the Matrix score cell, the Grid's Viṃśopaka card, the
  Viṃśopaka bala table and S16's Strength Viṃśopaka panel print the engine's day range (`lo–hi`), the score alone
  where `lo = hi`, and `undetermined` (the shared mark and title) where VA2 gives none. None prints the working
  moment's score under a varies mark: one number for an unknown-time chart misstates it. `steps/vargas.mjs` and
  `test/ui/vargaNames.test.ts` change their unknown-time expectations to this, read against VA2 and known-time charts
  of the birth day, never against the renderer's own rule. PORT §6.1 States is amended.
- **C8 (IN-strata §3): confirmed as built.** A column whose marks fit only on their own line, less than 1 px below
  the row's line, stands there; a row may show two baselines at most 1 px apart. Marks stay nearest their value.
- **C9 (IN-kakshya §9, §12): AV6 is extended to cells.** The unknown-time engine lists
  `ashtakavarga.prastara.<P>.<C>.<s>` exactly where that cell's bindu differs across the day's span (W8, W14); the
  per-contributor key stays, as the union. A cell the tradition fixes for the whole day is never drawn open. Owners:
  IR-AV (spec first, engine, oracle twin), after IR3; S10 then opens the field's and the prastāra's cells per cell.
- **C10 (IN-kakshya §11): the host step's changes stay.** They re-anchor geometric checks that R-O's beside-the-grid
  placement made obsolete (column feet, per-card baselines, the lead title's x) and add checks (the house heads under
  an unknown time). T-TRAD's "unchanged" binds the traditional surface's facts and their checks: every value, count,
  name and order check of `steps/ashtakavarga.mjs` stays as it was, and the detail-QA round verifies the diff against
  this.
- **C11 (IN-kakshya §13): the three T1-05 deviations are accepted, each fact still reachable.** (1) No ring hover
  chip at 12 o'clock: the readout names the hovered ring. (2) The sign band's Varies rule may drop its word under an
  unknown time where the rule's title and spoken name say "varies with birth time". (3) The fan may stand down in Graha
  at 1280 under an unknown time where the readout and the spoken list still give the slots' lords. INSTRUMENTS T1-05
  records them as deviations.
- **C12 (IN-karaka §12): the card chrome split stands.** INSTRUMENTS §1.3's instrument card (title 600 13 px, gloss
  12, padding 12/16) is one face for every instrument; host panels keep theirs, and a view's one-title-face check
  admits exactly these two. Where an instrument card shares a column with host panels whose texts stand on a rail (the
  Jaimini panels' 14 px), the card's side inset takes the host's rail; top and bottom stay the kit's.
- **C13 (T1-09 `Yoga detail`): option (a).** The figure card's caption column lists the clauses and cancellations as
  the figure's legend; Enter on a legend row isolates that clause's marks or hatches that cancellation, Esc clears.
  The clause and its marks are on screen together, and no segment switch hides the conditions. The `Conditions` card
  stays the text form. INSTRUMENTS T1-09 (Interaction, Cancellation) and PORT §6.5's e2e are amended; S13 builds it.
- **C14 (T1-06 R7): the Sandhi Ladder pins its bracket row as the footer**, as T1-06 says. The bracket row is the
  reading line of the ladder (where the birth window stands against the boundaries) and never scrolls out of sight;
  the fold cue names only rungs below the fold.
- **C15 (Motion under an unknown time, S17 and the shell): one rule in `planetFacts.cellVaries`.** A graha's Motion /
  day prints `undetermined` (R-U, the shared mark) wherever the day changes it; the mean nodes' motion holds all day
  and prints as known. The exception lives in `cellVaries` alone, so the Grahas table, the Inspector and the Gati
  table read the same; PlanetTable's own `vy` override is removed and `test/ui/planetTable.test.ts` follows.
- **C16 (S13 P8): the e2e harness launches Electron with `--disable-gpu-rasterization`.** The zero-tolerance pixel
  checks of motion (§4.7) compare deterministic captures; GPU raster's one-level differences are not the product's.
  The flag is the harness's only; T-PERF budgets are unchanged, and the lead's final perf figures are measured on the
  packaged app with the GPU on.
- **C17 (unknown time, chart furniture): a drawn bhāva number counted from a varying Lagna carries the varies mark**
  (W8), in every chart style and in the spoken labels, as the Aṣṭakavarga heads do (C10).
- **C18 (S13 finding 15): the centring rule's cost is accepted.** A badge that would read as another graha's is listed
  in words; more listed badges (36 of 344 at 522 and 599 px, North) is the price of never misreading one.
- **C19 (S14, 24 Aug at 1280): the spec's fallback stands.** A contact group with no room for its numeral is counted
  (`contactsLeft`) and its pass is in the ring's title; no numeral is ever set across a staff line.
- **C20 (S15 item 6): the none-variant reads `<limbs>: no kṣaya or vṛddhi`.** The comma form can be read as
  "vṛddhi present". PORT §6.7 and S15-A5 follow.
- **C21 (IN-orrery §13.3, and every instrument): a label that cannot be placed is never dropped silently.** It is
  listed in words in the card's note (and is in the title, the spoken list and Copy as text), as S13's badges and
  S14's contacts are; the sweep's remaining cases are known limits on those terms. The beside-on-baseline spacing
  (2 em, half a pitch) holds between two labels as built.
- **C22 (IN-suryantara Delta 25): the along-own-track leader rule is ranked**, not hard: a hard rule fails closed on
  Candra near the new moon. Every such leader is counted and listed in IN-suryantara §10.
- **C23 (citations under Devanagari numerals): a citation stays in Latin digits everywhere** (`BPHS 34.2–7`): it names
  an edition's verse and is copied and searched as printed. One shared numeral helper skips citations; the river's
  titles and spoken words, the kit's rule line and every view follow.
- **C24 (IK green, item 13): a tween draws its own frame at p = 1, and the commit follows one frame later.** The p = 1
  frame and the committed scene must raster alike, pixel for pixel; that is what the kit's frameStrip checks. Durations
  and easing do not change. Every builder's motion step counts the extra frame instead of working around it.
- **C25 (IK green, item 10): pixel checks keep zero tolerance.** A capture counts only once two consecutive captures of
  the card are byte-identical; a capture that never settles fails, and the failure names its diagnostics: the card's
  subpixel origin, the device pixel ratio, and whether the card or an ancestor is a composited layer. A difference with
  an identical DOM is treated as a defect until those diagnostics explain it (a text antialias switch on layer
  promotion, a fractional offset); it is never retried away or tolerated.
- **C26 (IK green): the IK agent's two fixes in S11's karaka files stand** (every new label drawn whole at p ≥ 1;
  a tween re-planned when a JA layer arrives mid-tween), each with its IN-karaka delta and a test that fails on the old
  code. S11 reviews them in its green-up pass. The optional stroke-on-equal-ink audit is deferred unless a precise
  method turns up; IK.md says so.
- **C27 (AC §6.2, R14): a refracted rise or set is accepted only when it is one.** SE's extended refraction is not
  monotonic in cold, dense air near the poles, so its rise search can return instants that are not risings. Remedy
  (b): an event counts only when the Sun's true altitude moves the right way and lies within R0(P, T) plus the
  semidiameter and the dip of the horizon; otherwise the search goes on (a bounded loop) or returns NONE. The P/T
  input range stays as it is. Both twins, spec first in AC §6.2; the scan of r14b.mjs is the acceptance (0 false
  events at every P/T row).
- **C28 (IR-SKY §3.10 under C1): the true-star series pins become bounds.** The oracle twin's conversion stands: the
  C1 path is held within M_B and maxErrorDeg, and the 'swing present' check applies to SE's own deflected path only,
  so a return to that path fails. IR-SKY rewrites §3.10 to the resolved state; the TypeScript pins follow.
- **C29 (IR-SU Request 14, ruling 3): `sense` covers the Moon, Mars, Jupiter and Saturn too**, by the same rule (for
  them it never turns, and under geocentric settings it costs no evaluation). A refused graha's lane and chevron then
  come from `sense` for every body, never from the renderer (D24). The IC type and IC.md's row follow.
- **C30 (IR-SU Request 15): remedy (a).** The TypeScript dump emits `series-ext.transit.elongation[*].sense`; the
  oracle keeps emitting it. IR-SU owns the leaf end to end this round, with targeted edits in IR-SKY's
  `src/engine/dumpExt/series.ts` and `test/engine/series-dump.test.ts`. The 100-case cross-check is green on it
  before the lane closes.
- **C31 (IR-DA §12 item 8(a)): the visible words for `disputed` name the books, never a developer id.** By the
  entry's `occupies` flag: `disputed (PD 15.1 against PD 15.5)` with it, `disputed (lordship alone)` without it. The
  title spells out both readings in words. IN-river §3 and the river's words follow (S18).
- **C32 (IR-DA §5 step 3): the widening to the lord of the 5th or 9th in the bhāva stands.** BPHS 34.2–7's 'The Lord of
  a Kon will give auspicious results', applied from the bhāva (IR-DA §0, [IMPL]), names that lord's lordship as
  auspicious, against PD 15.5 (C54); PD 15.1, quoted whole in IR-DA §0 and marked verified, names the bhāva's own lord.
  The oracle twin follows.
- **C33 (IR-YO R9, astro-core §7.2): the kālāṃśa horizon keeps the hour-angle rule, as a stated deviation.** AC §7.2
  says it is not SS 9.2–9.5's longitude-order rule and why; the yogas spec carries the same tag. Adopting the
  longitude-order rule is listed in the final report as an open choice for the user, not made here.
- **C34 (IR-PA3 sequencing): C1 reaches the oracle's `_sid_lon` (R13) before the TRUE_REVATI and TRUE_CITRA patches
  are added to the calendarYear sweep.** The sweep is never accepted red at a barrier.
- **C35 (panchanga §12.2 and U5): one term, `kṣaya`.** The tag on the two-saṃkrānti lunation reads `kṣaya`, never
  `kṣaya follows`. Its title: `Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name <next>
  is dropped from the year (almanacs differ in which name they drop).`, with <next> the engine's dropped name.
  U5.md, test/ui/panchangaDay.test.ts, the Day view's tag and the Year scope's label all follow (S15).
- **C36 (IN-sandhi §11 T-PERF, the sixteen at ±60 and ±120 min): the budget stays 800 nodes at every window; a
  stretch's hover title comes from the plot's pointer title.** The plot already sets its `title` to the stretch under
  the pointer (`stretchTitleAt`). A `<title>` per stretch is no longer drawn, at any window, so a hover reads the same
  words as before. The drawn words, the `data-row` / `data-value` fills and the rows' spoken lines are unchanged. IK A1's
  lane rule gains this exception: an instrument that sets the plot's pointer title carries its lane titles there (the
  same words, one node). The `it.fails` marker goes. The unit test asserts ≤ 800 nodes with the sixteen at every window.
  The e2e hovers a narrow stretch and reads the plot's title as that stretch's words.
- **C37 (IN-sandhi §9 R33, Devanagari labels): every varga part is written in Devanagari under `labels = hi`, in every
  view** (the Vargas deity column, the Strata, the Sandhi lanes). Each spelling is the app's IAST name transliterated
  by the standard IAST ↔ Devanagari mapping, which is lossless for Sanskrit. A unit test maps each back to its IAST, and
  D60's agree with `SHASHTIAMSA_SPELLED`. Owner: S9, in `model/vargaNames.ts`, which exports one `partName(varga,
  name, mode)`; S12 then drops its own. Until that lands, IN-sandhi §9 lists the mixed script as a known difference.
- **C38 (IN-orrery §13.1): the Year is drawn in the Sky frame only.** In the Sun's frame every month's run would fall
  on one ray. The Sky · Sun control stays in place, disabled, and its title says why. INSTRUMENTS.md (lines 675–676,
  T1-01 Tests) and INSTRUMENTS-PORT (line 495, §6.7) follow (lead).
- **C39 (IN-orrery §11, R-R): the Sun sign's weight (500 to 600) joins PORT §6.7's PA3 named exception (200 ms).**
  The change of weight sits at a centred anchor and moves no text.
- **C40 (IN-orrery §13.1): on a birthplace-LMT clock, Year instants are named `UTC+05:53:15`**, as the calendar lines
  are. Kept.
- **C41 (IN-orrery §13.3): a callout over another month's spoke is a known limit on C21's terms** (9 of 150 Lahiri
  renders, 1900–2100, Delhi). The spoke breaks round the callout, so no ink crosses it. It is listed in §13.3.
- **C42 (C21 for the Year): the note naming a text left out stands on readout line 5**, the Year's note line. The
  title row has about 40 px free beside its three controls at 488 px. Accepted.
- **C43 (IN-river §11.3, the three opt-in rows at the whole life): the budgets stand** (2,500 nodes; scrub ≤ 8 ms p95
  with the rows on). First, a fill row's boundaries and link bodies become one path each. A segment's hover title
  comes from the plot's pointer title, as in C36. If the view is still over budget, periods narrower than 2 px at the
  view's scale are drawn as one run mark per run. Its title and spoken words name the count and the span (`14
  pratyantardaśās, Mar 1987 to Jan 1988; zoom in to read them`), so no fact is hidden. A whole-life three-row unit
  case asserts both budgets.
- **C44 (IN-river, IR-DA §12 item 4): the pointer reads the DA2 piece.** Where its two sides differ at the shown
  precision, it writes `−N d / +M d`, and `±N d` only where they are equal. A symmetric `rate × U` is not shown.
- **C45 (IN-river): the opt-in rows' periods are selectable as the main rows' are** (`river.select`, Enter / Space,
  and the inspector's link). A drawn period never leads nowhere.
- **C46 (daśā level names, every host string): they are common nouns.** They are lower case in running text (`the
  first mahādaśā's balance`) and take a capital only where a sentence, label, heading or title starts. The river follows
  now (S18); other lanes follow as they touch those strings; the glossary carries the rule (lead). C31 replaces C5's
  words: no `IR-DA §10 Q3` and no `§` in any visible string. C14 answers T1-06 R7 (the bracket row is the pinned
  footer).

Rulings C47–C75 answer the questions of the green-up's first two waves (2026-12-13).

- **C47 (AC §6.2.1, C27's lost settings): no event is lost to a rejected false one.** After a setting is rejected
  below the band, the engine finds the root of h_ref − h_g on SE's step before it by its own bisection (within about
  7 ms of SE's precision). This is a new rule for both twins, spec first. The 'Known limit' figures are re-measured,
  and an event the engine found itself is marked so in the dump.
- **C48 (AC §6.2.1 rule 7): confirmed within C27's "otherwise the search goes on"**, including SE's result from a
  later start (up to 3.3 ms from its first result).
- **C49 (validators): one height floor, −500 m**, the engine's. The lowest dry land is about −430 m. The validators
  and the engine's typed INVALID_INPUT agree.
- **C50 (AC §6.5, Moon windows): each Moon window starts its chain at A(n) − 2 h and drops events before A(n).**
  No moonset is lost to SE's fast-search skip. Both twins, spec first.
- **C51 (AC §6.2): `SE_BIT_FORCE_SLOW_METHOD` at every latitude**, if the rise/set series stay within their budgets
  on the bench. Otherwise it is forced poleward of 55° only, and the spec says which. The §6.3 vectors and the oracle
  twin follow. Accuracy first: SE's fast search puts a grazing event up to 116 s from the crossing.
- **C52 (IK rule line): the check label, fold and count are set at 500**, as the frozen prototype's `<b>`.
- **C53 (C9 barrier): nothing is held.** The hub (INT) applies the filed diffs to soundness.test.ts and
  w14-items.test.ts, the STATE_KEY change and test_unknown_time_items.py in the barrier that carries IR-AV's C9 hunks
  (TS and oracle), and the gate is green with all of them.
- **C54 (IR-DA §12 item 8 (e)): C31 is amended by IR-DA's option (2).** The words follow the book that names the
  graha, by the entry's `rules` and `occupies`: `disputed (PD 15.1 against PD 15.5)` for the bhāva's own lord,
  `disputed (BPHS 34.2–7 against PD 15.5)` for the lord of the 5th or 9th from it, and `disputed (lordship alone)`
  where it only rules. IR-DA writes the exact strings in the spec first. The engine and the oracle's text check
  follow, then S18.
- **C55 (IR-GO R13, R15, R19): the lead's quiet run decides.** Before it, AC takes R23 (3), so the memo is not
  cleared mid-request (C1 lane). A line that misses its budget on the quiet run (line 11 at 500 ms, line 2 at
  150 ms, S14's GO5 under topocentric positions or an unknown time) is named a slow series under R-R. No budget
  changes.
- **C56 (R13, oracle `_sid_lon`): C1's oracle twin owns** the oracle/py/panchanga.py edit (:67, :212, :541) and
  unknown_time.py's four mode resets, as C1's owner list says, first in wave 3. IR-PA3-oracle keeps #p9 and #p10;
  there is no nine-patch fallback (C34).
- **C57 (IN-kakshya deviations): the forms listed are accepted on C11's terms** (each fact reachable in words),
  with two exceptions. The per-contributor open slots go once C9's read side lands. The Devanagari gloss left out at
  1280 is listed per C21. The fold given up at the workspace top (#7) is accepted and recorded. Catalogue names in
  IAST stay as proper names in titles.
- **C58 (card titles): one title baseline for every card in a row.** IK aligns the kit card's title baseline with
  the host cards' (C12's rail top and bottom stay). Each instrument's shots are rechecked.
- **C59 (R-R, how "cold" is met, every instrument): cold means a first mount with the tab's request cache empty and
  the prefetcher paused.** IK provides `window.__verify.cache = { clear(tabId), pausePrefetch(on), hold(key) }`, a
  remount helper for views kept under `<Activity>`, and a prepare hook that presets an instrument's segment. viewSwitch
  calls a switch warm when no view request preceded the timed paint. There are no waivers (S11's JA1/JA2/JA4, Budha's
  SU1 in Birth day). A check that waits on these hooks fails with its reason until they land.
- **C60 (IN-sandhi §11, Expand): timed like the number key** (p95 of 20 presses, each making a chart, alone and with
  host B busy). The chart's computing is a named slow request. The Sandhi state shows its pending state within 150 ms
  and its computed state within the chart's own first-paint budget.
- **C61 (R-H against R23): a knock-out gap opened by a label that lands is not movement.** IK's "moves nothing"
  check compares a stroke by its geometry (its path's ends and extent), not by its ink pieces.
- **C62 (R-R "moves nothing", the Orrery's companion): there is no exception.** The companion's boxes are sized
  independent of the day's values (column widths and line counts fixed for the label mode). A new day record changes
  text only, and the Year's head reserves its `.hday` row.
- **C63 (S13): both accepted and recorded.** The lit fill's contrast stands, since the words carry the lit bhāvas and
  colour is not the only signal. The Yoga Figures card hugs its content (S13-A1).
- **C64 (C21, room for the note): a compact visible rung `+N` comes last on the LeftNote ladder** (IK), so the note
  is never invisible. Its title names what is left out in words. S14, S12 and every instrument follow.
- **C65 (S16): four answers.**
  - S16-A4 takes its port form: an instant outside coverage reached through the bus is refused and stated (delta 50,
    tested). There is no `?at=` deep link.
  - The Viṃśopaka day span copies the Vargas view's caution wash: one quantity, one drawing.
  - C22's trade-off is accepted and listed.
  - asta, udaya, vakrī and mārgī follow the label mode (अस्त, उदय, वक्री, मार्गी).
- **C66 (S17): three answers.**
  - The focus line left unplaced at 324 anticlockwise is accepted on C21's terms.
  - The class chip left out where the readout cannot state `(by bhāvas)` is accepted, listed per C21.
  - The held-scroll change in Overview.tsx stands; the shell (U3) and S12 rerun their e2e.
- **C67 (T1-04, band top): the contract is amended to the built rule.** Where a level line's ink stands within 1 px
  over the height, the band ends at the line's near edge, at most 1.5 px over (IN-strata §10's text). INSTRUMENTS.md
  and PORT §6.1 follow (lead).
- **C68 (hub): three answers.**
  - Request 16 rule B under topocentric settings bisects r's sign changes on the state walk's six sub-steps. The spec
    states that it is not provably exact until Request 7.
  - The kalāṃśa conservatism of test (d) is accepted.
  - The station read of combustCuts is recorded as a known limit in yogas §4.1.
- **C69 (shell): four answers.**
  - C17's North numeral shift (up to 3 px at s ≤ 270) is accepted (U2 deviation 8).
  - The settings option reads `Bhāveśa Web`.
  - U7's now line: option (a) and (b). The now line is drawn at snap(X(now)), as the leaders are. A leader whose
    marker stands on the now line's pixel starts on the line and leans away; the audits test
    `(x1 − nowX)·(x2 − nowX) ≥ 0`.
  - The life ribbon's `+3` mark stands.
- **C70 (T1-01): the Orrery's selection is built.** Click or Enter selects a ring cell; the limb row takes the
  selected mark and Enter works on a focusable row; the inspector names it; T-LINK runs linkBothWays.
- **C71 (the Orrery's host T-TRAD): the deviations are accepted on C10/C11's terms.** The Horā is named in the
  full-width strip, the vāra line takes rung 1, and the Place row is re-anchored. Every value, count, name and order
  check of the host step is as shipped, and Abhijit's check is the shipped one with the clock frozen.
- **C72 (the kit's rule line, every instrument): the citation outranks tags and checks.** The give-way order is:
  1. the checks fold to a count;
  2. the tags shorten;
  3. the tags move to the title;
  4. the source moves to the title;
  5. the what shortens.

  IK changes `ruleLadder`; the Orrery and the river follow.
- **C73 (T1-02, the river's caption band): the ±U key is drawn at the band's right end**, as the plan and the frozen
  prototype draw it: the wash swatch and `±5 min: where a boundary can fall`, with no symmetric day figure (C44). The
  title-row chip stays.
- **C74 (I5, the river's `Boundary [ ]`): I5 holds.** An event-named stepper sets the tab's instant to the previous or
  next boundary, and the window follows to keep it in view. Window pans stay on the window keys.
- **C75 (ruling 14, spellings): `duḥsthāna` (दुःस्थान), one form app-wide** (the river, model/dasha.ts COUNT_NAMES,
  yogas, the specs, C5's and C54's words). The third yoginī follows BPHS 46's verse as printed in the edition the
  names table cites (the review reads धन्या / Dhanyā; names.ts has धान्या / Dhānyā). The names owner checks the verse
  in a readable edition, never by download, and records it with its provenance.

Rulings C76–C81 answer the questions of the strands' and the Grahas table's last wave-1 fixes (2026-12-13).

- **C76 (S14, R-H against IN-strands §4 and §5): option (1), no waiver.** C61 extends to furniture broken around
  series texts. A stroke re-broken around strand labels, station letters or contact numerals that land is compared by
  its line, not by its pieces. A scene's own pending words ("strands: computing", "ledger: computing") carry
  `data-pending`, and their leaving is the named landing, not movement. IK builds the rule line's pending check state
  (the label with a neutral icon, heard as "computing"), so a line fitted with its checks pending keeps its rung when
  they land. The strands pass their three check labels pending. Kit work is queued after IK's wave-3 pass; until it
  lands, the checks it serves fail.
- **C77 (S14, C21/C42): the strands' note line is always reserved.** Whether anything is left out is known only when
  the series land, so a line that appeared then would move the plot (C62). The 18 px stands at every width.
- **C78 (S14 item 25): the kakṣyā key stays at x 0 over the sign column**, provided it covers no label, ring or stroke
  at any width the kit checks.
- **C79 (ruling 14, spellings): `Sāṛhe Sātī` (साढ़े साती), one form app-wide.** ढ़ is ṛh (ISO 15919, the
  scheme the app uses for letters IAST lacks); `Sāḍe` drops both the flap and the aspiration. `Ḍhaiyā` (ढैया) is
  right as it is. Visible strings and code comments change together: the strands, model/saturnCycle.ts, the
  Transits view, its settings, the engine's notes, the tests and the specs.
- **C80 (S17 item 20, unknown time): occupant blocks are drawn in graha order** (Su Mo Ma Me Ju Ve Sa Ra Ke) whenever
  the birth time is unknown, in the Bhāveśa web and in U2's Candra-lagna chart alike, whatever the day does. A degree
  order the day can reverse is not a birth fact. The block's title states the basis (`graha order: birth time
  unknown`). Under a known time the order stays by degree.
- **C81 (S17 item 17, C59): IK adds the section option** `freshTab(ctx, name, { section })`, so an Overview-hosted card
  mounts afresh when its view is opened. Until it lands, the four "each run cold" checks fail; no waiver. The timed
  figures are reported as measured.

Rulings C82–C85 answer the lead's audit of test strength against main (2026-12-13). A changed check must be as
strict as the one it replaced unless a ruling or a spec section says otherwise.

- **C82 (UTC offsets): ±18 h is the input limit, and astro-core §4.1 states it.** tzdb holds historical local mean
  times beyond ±14 h (Asia/Manila −15:56:08 before 1845, America/Sitka +14:58:47 and America/Juneau +15:02:19 before
  1867), so `+15:00` is a valid entry; the spec gives the limit and that reason, and the validators, IPC and engine
  cite it.
- **C83 (checks that cannot fail): a line that reports must not count as a check.** `ctx.check(true, …)` and its kin
  become log lines, or real checks of what they print (yogas.mjs row heights against the wrap rule).
- **C84 (chart geometry in the e2e and unit tests): exact again.** The North sign numbers are checked against their
  anchors computed from display §5 at the drawn size (within 0.6 px; within 3 px at s ≤ 270 under an unknown time,
  C69/C17), not by house membership. The South Lagna marker is checked against its exact endpoints for each
  `lagnaMarker` (1e-6). The label bounds check measures the glyphs (or states in the spec why the hit rect stands
  for them, with its 2 px trim). geometry.test.ts restores "each East centroid inside its own region and no other".
- **C85 (self-tests and exactness of unit checks):**
  - A check that claims a T-FAIL case shows it failing: strata's dayShown gets a negative control (a rendering that
    shows a day value under an unknown time, caught).
  - settings.test.ts pins its key sets (`toEqual`, or `toMatchObject` plus an exact key list).
  - main-handlers.test.ts proves the stored input equals what was sent, after the documented normalization.
  - An oracle-dependent test that cannot run says so: it fails in the gate (which sets `JYOTISH_ORACLE_PYTHON`)
    and prints its skip reason elsewhere.
- **C86 (S17 wave 3 #2, a `+N` read as an addend; S14 wave 3 #20):**
  - The Bhāveśa web takes option (b). On the rest ladder, the exchange's class word and its convention
    (`Dainya (by bhāvas)`) outrank the counts clause (`9 of 12 → 3 ⇄ 12`). The class is a traditional name that the
    face draws nowhere else, and the threads already draw the count. A rung that gives up the counts clause keeps
    it in its title, in the spoken list and in Copy as text. It is not a label left out, so it adds nothing to the
    note.
  - Kit-wide guard (IK): the kit audit flags a drawn `+N` note when the nearest text before it on the same
    baseline, within 2 em, ends in a figure. Each instrument fixes its own ladder where the check fires: a rung
    that ends in a word, or `N not drawn`. C64's `+N` stands everywhere else.
  - S14 #20: IN-strands §4 stands. The instant line breaks about the texts. Labels are laid in the base scene and
    are never laid again when the instant changes.
- **C87 (C1 §4.5 and hub item 10, India's historical clocks): bounded by period and by place, in 2A.**
  - War time (+06:30) is offered only in [1941-10-01, 1942-05-15) ∪ [1942-09-01, 1945-10-15), local time. Its
    title names tzdb's own doubt about these dates.
  - Calcutta time is offered 1884–1948 and Bombay time 1884–1955. These are year-level ends, cited to the source C1
    reads. The offsets are the ones that source and tzdb give.
  - A city clock is offered only where the place lies within 50 km of that city's reference point. C1 picks the
    point and cites it. The 50 km figure is an [IMPL] convention, stated as one. LMT stays as offered now.
  - An explicit UTC offset stays available everywhere (C82), so no clock is out of reach.
  - Order of work: C1 writes the §4.5 delta and its sources first. The hub then changes resolve.ts:103-111 and
    src/shared/constants/time.ts. The oracle twin (oracle/py/timeinput.py), the renderer mock and the E4b vectors
    follow, each with tests at the period ends and at the radius.
- **C88 (C1: C47, C50, C51):**
  - C47 is amended. Rule 7's march meets it, on two conditions:
    - The spec states why no true event can lie between a rejected setting and the march's next search.
    - A synthetic test in both twins plants a rejected false setting just before a true one, and the true one is
      found.
    Without both, the bisection is built as C47 first said. No dump mark is needed while the engine never finds
    an event itself.
  - C50 stands as built, with option (b):
    - The chain starts at A(n) − 2 h.
    - Its restart floor is A(n) − 2 s.
    - It adds the boundary searches b(m) and the NONE tail.
  - One value decides an event at a window boundary. When window n's chain returns e within 1 s of A(n + 1), the
    engine uses window n + 1's first search (memoised in the request) in its place. Window n keeps that value only
    if it is < A(n + 1).
  - This is spec first, in both twins. Tests at 67.0774° N and 62.7308° N (25° E, September 2024) check two
    things: rises and sets alternate, and nextMoonEvent gives the same answer from A(n) − 1 h as from A(n).
  - C51 stands as first written: `SE_BIT_FORCE_SLOW_METHOD` at every latitude, with no fallback. The lead's
    quiet bench of 2026-12-14 (load 3.5, host p95) settles its condition:
    - line 1 (BT6) 14.1 ms and the chart without sensitivity 14.3 ms, each against 15 ms;
    - the chart with sensitivity 19.2 ms against 35 ms;
    - line 20 34.9 ms, line 7 3.2 ms and line 9 12.6 ms, each against 150 ms.
    The margin under 15 ms is thin, so the final gate's bench re-judges these lines.
  - The same bench settles C55. Line 2 is 94.1 ms against 150 ms, line 11 is 259 ms against 500 ms, and GO5
    under the default settings is 24.0 ms. No slow series is named. GO5 under topocentric positions and under an
    unknown time is measured at the final gate.
- **C89 (C72 as IK built it; S13 #1/#9/#12, a citation drawn twice):**
  - IK's two readings are confirmed:
    - Tags move to the title one at a time, last first.
    - The ladder is not cumulative: once the source is in the title, the tags are tried again beside the short
      `what`.
    The citation still outranks the tags. A rung that draws tags without the citation is reached only when the
    citation cannot stand even alone.
  - Kit-wide: where a variant tag's words equal the line's source, the tag draws `rule in force`. Its title names
    the setting and the other option. IK builds this in the kit, and S13's figure ruleTags follow.
- **C90 (IR-SU §11 Request 14): option (a).**
  - The tab instant is held to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT inside setInstant (IK), so every
    writer is bound. That includes the dial's step and the River's boundary step.
  - A refused move announces DATE_RANGE_MESSAGE.
  - IR-SU and each affected IN spec state the cost: the civil-day ends lost at the two edges, and the River's
    boundary steps.
- **C91 (IR-YO Q24): `[VERIFIED PD 6.32]`.**
  - The verse's counts fit only the pair reading. Of the 66 pairs of bhāvas, 30 hold a duḥsthāna (66 − C(9,2)). 8
    hold the 3rd and no duḥsthāna. The other 28 are Mahā. The lead checked the arithmetic.
  - The lordship reading moves into the Sources, as the reading the count rules out.
  - The cross-lane edits are the ones IR-YO lists: IR-YO itself, S13 and S17, with S2.md done at the 2B fold.
  - The class word now needs no convention qualifier. S17 drops `(by bhāvas)` and `(convention)` where they marked
    Q24, and C86's rung reads `9 ⟲ · 3 ⇄ 12 Dainya`.
- **C92 (S10):**
  - The Stamp turns the shorter way (option a). T1-05 and the plan's unit test are reworded at the 2B fold, and
    IN-kakshya states it.
  - `stampHolds` becomes an engine flag (option b). IR-AV adds it, with its oracle twin, its IC type and IC.md's
    row. S10 reads the flag and drops the renderer's comparison.
  - The open pin keeps the open chevron (option a), so colour is never the only signal.
- **C93 (S12 R37): the probe always has a focus ring.** Where the cap cannot stand, the ring is drawn round the
  head and stem. T-A11Y is unchanged.
- **C94 (S13 #1/#6, OR groups): S13's proposal stands.**
  - For an absent item, the figure draws, steps and speaks only the failing clauses of the groups that fail.
  - For a present item, it draws only the passing clauses.
  - The conditions card keeps every clause in its groups.
  - IR-YO amends §3.2 and §8(h). PORT §6.5 States is amended at the 2B fold.
- **C95 (S15, C62 and the vāra line): kept as built.** The place and the sunrise stand still. The slack sits after
  the vāra's separator, and IN-orrery §1 (3) states it.
- **C96 (S16 #16): the named 'Transit chart' exception at 65 ms stands.** The spec shows how the figure is derived.
- **C97 (S18, rows on): the budgets stand (C43).**
  - First, fewer nodes per block.
  - IK builds a transform tween for the static layer: it moves during a scale Shift and is laid out again only at
    commit. S18 adopts it.
  - The lead then measures the rows-on figures on a quiet run. Whatever still misses is stated in the spec as a
    known limit, with its figures, for 2B. A budget is never changed.
  - Blocks may come one frame after the first paint, as a named pending series, only where their room is reserved.
    Nothing may move when they land (R-H).
- **C98 (S9):**
  - exaltOpen stays in words for now. Once IR-BT's key lands, both surfaces draw the open arrow with the Varies
    mark, and only where the engine says the exaltation holds for part of the day.
  - Nine strata are accepted, with what is left out listed (C21). The state is opt-in and off by default, and the
    body does not scroll.
  - The failing test at strength.test.ts:597 belongs to S16 and does not gate S9's acceptance.
- **C99 (hub):**
  - Item 11 (pakshaDayNight ±U) goes to 2B. It is recorded in INSTRUMENTS-PORT §7, and the river already states
    that it leaves the word unmarked.
  - Item 8 (smoke mode): no detached waiter.
    - When `--user-data-dir` is given, smoke mode uses it and the caller removes it.
    - Otherwise it uses `tmpdir()/jyotish-smoke-<pid>`. At start it removes every `jyotish-smoke-<pid>` whose pid
      is not alive.
    - A unit test covers the sweep.
  - C23: the place words gain `note`, `exercise` and Raman's numbered `yoga`. A bare dotted verse after a citation
    in the same sentence counts as cited. Unit tests cover both. Views that do not convert numerals are unchanged.
- **C100 (shell, U2):**
  - The full diagonal is drawn `/`, (x, y+95)–(x+95, y), as display §5.3 and main have it. The renderer and the
    legend sample flip, and the e2e and the unit test follow. A change from a spec is never left unrecorded.
  - Deviation 24 is accepted: the South full diagonal is cut by knock-out windows, the app's idiom for lines
    broken about texts.
  - C69 covers the C17 push at every s, as the function U2 deviation 8 defines. C84 reads the same way: the e2e
    checks the computed, pushed anchor within 0.6 px.
  - C80 extends to every chart card under an unknown time: D1, the Candra lagna and the vargas, with the same
    title. Under a known time, the setting's order applies.
- **C101 (bench 2026-12-14, a regression): no prefetch starts host B.** Every bench up to 2026-12-13 passed 'host B
  is not started before its first request' (scripts/bench-host.mjs:712). Since wave 3, opening a chart starts it.
  - A prefetch may queue host-B work only once a request the user caused has started host B in the session. The
    cold budgets are measured with the prefetch paused (C59), so they lose nothing by this.
  - IK finds the request that starts host B. If it is a prefetch, IK fixes the prefetcher as above. If it is a
    view's own request at a chart's open, it is routed by IC's host table (a short interactive request belongs on
    host A), and the hub fixes the routing. The check stays as it is.
  - The main-thread stalls the same bench reports (the 80-year ledger's decode, and GC during chart decodes) are
    plan-final R27, which the plan places in 'Later' (§10), together with a MessagePort from the hosts to the
    renderer. They fail on every earlier bench too. They stay failing, unwaived, and the final report states
    them.
- **C102 (IK #66, S18 items 4 and 14): an Unverified Badge stands next to the words of what it qualifies.** The
  River's build is accepted as an amendment to INSTRUMENTS §1.9: the Badge sits in the caption band beside
  'double transit', and the rule line no longer carries it. Kit-wide: a Badge is never drawn directly after another
  author's tag. W6's drawn word stays `Unverified`, and the kit is unchanged.
- **C103 (IK #70): LeftNote stays in strata.** Moving it into the kit is 2B work. No new shared component lands
  while the lanes converge.
- **C104 (IK #45, S18 items 8 and 11): C97 is amended.** The River adopts scaleShiftTween in 2B, not now. IK
  removes scaleShiftTween, axisScale and scaleStatic, which have no caller (no dead code). The rows-on misses go
  into IN-river as a known limit, with the lead's quiet figures, for 2B. noonInstants, instantRange and
  instantRangeSaid stay, because the River calls them.
- **C105 (hub problem 3, S16 #3/#6/#9): kālāṃśa combustion under an unknown time keeps the conservative list.**
  Option (b): all six keys may say varies. UT-7.2 (§835, §1158) and IN-suryantara §7 state this as a known limit,
  next to the State column, and C68 extends by name to `dignity.combustion.<P>` under kalamsha. Sampling per graha
  is 2B, with C33.
- **C106 (shell #1, C60 with the BirthForm dialogs): option A.** The press resolves the time first.
  - When no dialog is needed, the pending tab opens at once, and C60's 150 ms runs from the press.
  - When a dialog is needed (offset choice, India historical, identity change), the tab opens on the answer, and
    the 150 ms runs from the answer. Cancelling opens no tab.
- **C107 (S9 major 2, W17): a sign the day decides says `exalted (varies with birth time)` on both surfaces.**
  The strata's wording is adopted. The shell changes VargaMatrix cellWords, test/ui/vargaNames.test.ts:588 and
  vargas.mjs:3573 together. The plain `exalted` after `sign varies` states a working-moment fact as known (R-K).
- **C108 (S13 F): C89 extends to a tag whose words begin with the line's source.** That tag draws
  `rule in force (from the Moon only)`. Its title names the setting and the other value, and the spoken lines say
  it as drawn. The kit's ruleInForce builds it.
- **C109 (S14 #2/#7/#13): option (a).** C61/C76 extend: circles, leaders and chips that land with a series excuse
  lost ink inside their §4 ink-to-ink clearance, as landed text boxes already do. IK extends the R-H check, and
  S14 keeps the line breaks as built.
- **C110 (S14 #17): C72 stands.** The settings tag gives way to the long statement and the citation, and moves to
  the title as one piece at 1366 and 1512. T1-03 is unchanged.
- **C111 (S15 items 3 and 13): the hub owns the C51 re-pins in test/panchanga/day.test.ts** (:89, :214, :283) and
  panchanga.md §17.4 and §17.8. The values come from the slow search in both twins, not from S15's figures alone.
  The test tolerance (±1 s) stays.
- **C112 (S17 item 40): C66 extends to every size and direction, on C21's terms.** A focus line without a corner is
  said in the readout, the spoken list and Copy as text. IK.md §4 is unchanged.
- **C113 (S17 item 47): the reference alone (`from Lagna`, `polar Lagna`) is accepted as the frame's last
  wording.** Its title names the whole frame.
- **C114 (S17, IN-bhavesha §10): the frame/key gaps and precedence stand as built in review 2.**
- **C115 (C1 rule 7 (c)): option (A); C88 is amended.** §6.2.1's argument meets condition (ii) for (c), on its
  computed extrema. The planted test is owed for (a) only, in both twins. The oracle's twin of
  ephemeris-planted-search lands before the gate. (c) gets a repo test of its own: over the "Measured" rows,
  (5) rejects no result of (c)'s search. This moves the slowrows check from the scratchpad into test/core, so the
  argument's premise is tested. No bisection, and no dump mark.
- **C116 (S12 #14, labels): the D3 name is one word in two scripts: `Drekkāṇa` with `द्रेक्काण`.** The IAST
  form the app already shows stands, and the Devanagari follows it. The shell changes labels.ts:370 and its test.
- **C117 (the user, wave 5; IN-orrery §2): a label never dodges a moving stroke. A tithi numeral stands at its
  cell's place, and the Moon hand passes behind its knock-out chip.** The user reported that during Play the numeral
  the hand neared "spazzes out". Measured: each instant searched afresh for a place clear of the hand, radius first
  and then sideways, so the numeral jumped 0.5 to 7 px between neighbouring frames, 86 times over one crossing. The
  numeral's place now depends on its cell and the Sun only. Its chip is its ink grown by `STROKE_CLEAR`, and it
  stands wherever the hand comes that near the ink or meets the em box. The chip keeps more than 1 px from the
  cell's boundaries and the band's circles, so it hides only the hand. This supersedes the review-3 rule (placed
  clear of the hand, the chip only near the cell's middle). The cost: the hand now passes behind the current
  numeral's chip at about 60 % of instants with Latin numerals and 73 % with Devanagari, against 23 to 25 % before
  (a sweep every 0.5° of elongation at 12 Sun longitudes). The numeral stays readable and still, the hand shows on
  both sides of the band, and the elapsed wash runs across the chip to the hand's line, so the Moon's place in the
  cell is always seen. Tests: the orrery unit test holds every numeral fixed over the hand's sweep; the motion step
  plays frame by frame in both frames.

Rulings after wave 5 (the close-out's last fix wave). The work they call for lands in the freeze pass, before the
IQ detail-QA.

- **C118 (IK §11, C102 on the rule line): option (a).** A Badge whose subject is the rule's statement never stands
  on the rule line. On every rung that draws the source, a tag's left neighbour is the citation, so a Badge there
  reads as the citation unverified. The Badge goes beside drawn words of its own, off the rule line, as the River's
  and the Kakṣyā's do. The kit is unchanged. Moves: the Strands' split, Sāṛhe Sātī and Kaṇṭaka Badges (S14), the
  Kakṣyā's `nodes occupy` tag (S10, kakshya/model.ts:589, which then pushes no unverified tag), and the Strata's
  three Viṃśopaka Badges under non-default settings (S9, strata/layout.ts:469-472). IK corrects IK.md §11 and its
  §14 requests to S10 and IKe first. IKe's check asserts that no rule line carries a Badge whose subject is the
  statement.
- **C119 (shell 46, SrText spacing): 2B.** Chromium names `Śodhana<span class=visually-hidden>, off</span>` as
  `Śodhana , off`, because the hidden run's absolute position makes it a block in the name computation. A space
  before a comma is not voiced, so nothing a listener hears is wrong. The fix (the name set on the control, visible
  words first) touches every call site, and goes into the final report as a 2B item.
- **C120 (S9 item 2, the unknown-time score block): option (a).** R9 as amended by R-P stands: the score's em box is
  centred on its level line or lines, and the lines go under it where they fit, else over. The order of reading is
  fixed in words: the spoken list and Copy as text give each row's score before its lines. The IQ pass checks that.
- **C121 (C1 and S15: the epoch-0 golden under C51): yes, the three sun leaves only.** In all 10 cases of
  test/fixtures/settings-epoch0-golden.json, `panchanga.sun.sunrise`, `sunset` and `nextSunrise` are re-pinned once,
  from a committed raw-SE script with `SE_BIT_FORCE_SLOW_METHOD` (pyswisseph and sweph agree bit for bit), not from
  the app's code. Every other leaf stays the pre-C1 release's, and the comparison is unchanged. The hub owns the
  fixture and its tests (calendar-ayanamsa.test.ts P4, settings-epoch.test.ts). Spec first: panchanga.md §2.5.3 P4
  says the projection is never regenerated, except these three leaves, re-pinned once under C51 by that script.
- **C122 (C1: panchanga.md §15.11): the hub owns all of panchanga.md**, §15.11 included. The lead added
  `SE_BIT_FORCE_SLOW_METHOD` to its SE call and its rsmi bits in this ruling's pass.
- **C123 (C1 §4.5, Madras time): bounded, as C87 bounds the other clocks.** Madras time is offered for local times
  in [1870-01-01, 1906-01-01), tzdb's MMT line, wherever the India historical clocks are offered. It was the
  railway and telegraph clock across India, so no city radius applies. Its title names that use and the source.
  C1 writes the §4.5 delta first; the hub changes resolve.ts and src/shared/constants/time.ts; the oracle twin and
  the vectors follow, with tests at both ends.
- **C124 (C1, astro-core §6.5): both readings are confirmed as built.** v(m) is F(m), or b(m) where F(m) returns an
  earlier event of the same kind less than 2 h before (the "One value" argument). In air with a fold, F(m) stays
  rule 7's result; SE's own search from A(m) − 2 h is not taken. §6.5's "Raised with the lead" becomes "Ruled (C124)".
- **C125 (IR-GO: line 11 under the star-anchored modes, line 2 under non-default settings): the final gate's bench
  times them**, by §9.3's method, beside GO5 under topocentric positions and under an unknown time. A row that misses
  its budget is a slow series under R-R by C55. No budget changes.
- **C126 (IR-SKY R15): C55 extends to GO4 transitSeries under topocentric positions by name.** It is a slow series
  under R-R: prefetched on host B, cancellable, the series held in R-R's fixed-size pending state. S14 and S16 keep
  the pending state as built, and the final bench records its figure.
- **C127 (IR-BT R-K, C98): C98 covers the shell's D1 and Candra main-chart tokens.** A graha exalted for part of the
  birth day, but not at noon, is not shown as not exalted. labels.ts reads `dignity.<P>.exalted` and draws the open
  arrow with the Varies mark and the spoken words, only where the engine says the exaltation holds for part of the
  day (labels.ts `indeterminateOf`, `spokenToken` and `chartTokenSet`). This is an accuracy defect, and the shell fixes it in the
  freeze pass.
- **C128 (S10, C102 with no trace): both cases are confirmed.** After ekādhipatya, under an unknown time where the
  setting counts the nodes, the top-left `nodes [Unverified]` row stands: the compact form beside its own words,
  since no sign can be named without the trace. Under a known time where the nodes change no pair, no Badge is drawn,
  and the rule tag `nodes count` names the setting: no figure shown rests on the unverified rule.
- **C129 (S12, C60 Expand): option (a), built now.** An Expand that paints nothing for the whole compute and save is a
  visible defect, and C106 already rules the shell's flow. Order: the shell opens the pending tab at the press, or at
  the dialog's answer, and records the pending tab as 'the chart'. Then S12's card goes from `chart: null` to the
  computed state as one element, with the Overview's slot heights reserved. The 8 checks stay as written.
- **C130 (S14, a Moon-sign change under `display.format.timeZone` 'system'): the birth clock.** A Moon-sign
  change during the birth day answers "if born before …", and the birth time is entered on the birth clock. The
  Strands lane, the gocara rows and the Daśā candidates stand as built. The Inspector's owner moves the Moon-sign
  Alternatives (Inspector.tsx:2345, :2445) to chartZone, and IN-strands §9 drops "pending".
- **C131 (S14 #44, C21's spacing and the rule clearance): as built, both.** (a) The 2-em spacing goes before the rule
  clearance: two texts closer than that read as one word, a worse misreading than a letter on a sign rule, and
  IN-strands §4 already keeps a rule only where no slot is free. (b) A BAV chip's framed knock-out box is exempt from
  the spacing: its frame parts it from its neighbours. IN-strands §4 drops "pending".
- **C132 (S16 #7, the Sūryāntara rule line): C72 applies**, as C110 applied it to S14. The tags move to the title
  before the source. A short-source rung in ruleLadder is a kit change, which goes into the final report as a 2B item
  for IK.

Rulings after the freeze pass (2026-12-16). The freeze pass left work that one lane filed for files another lane owned
after that lane had finished. The land pass works it with the lanes dissolved: three clusters with disjoint file sets.

- **C133 (IR-BT §14 item 17): yes, C107 covers the main chart.** By C127 the shell's D1 and Candra tokens are under
  C98, so C107's wording holds there too. A token whose arrow is drawn open, whether by its own key or by its sign,
  says `exalted (varies with birth time)` or `debilitated (varies with birth time)`. A plain `exalted` states a
  working-moment fact as known (R-K). The trailing `(sign varies with birth time)` stays, as on the Matrix. Work:
  U2.md §2 first, then labels.ts spokenToken, then a unit case (soundness chart 10 under localNoon, Mercury on D1 and
  the Candra chart).
- **C134 (the shell's stale-preview Expand): option (b), with (a) for the dialog.** While the Sensitivity section is
  stale, Expand is aria-disabled and says why. It is pressed only on a current preview, so the opening tab draws its
  meta and banner, and nothing moves when the chart lands. A historical-clock answer in the India dialog changes the
  instant after the press. That case is a stated limit in U3 §1, with its measured shift. An e2e case presses Expand
  on a stale section and finds it disabled.
- **C135 (S12, the Expand switch's exceptions): option (a).** Under C129 the opening card has one pending area,
  `the chart`, and asks no layer. So the switch's exceptions narrow to `{ 'the chart': CHART_FIRST_PAINT_MS }`, and
  IN-sandhi §8 says why. BT1's and BT5's landings stay timed by the number-key, Time-chip and cold off-t₀ switches.
  The kit's checks are unchanged.
- **C136 (S14, the short zone keys at 1280): option (a), as built.** The Badge qualifies the zone as drawn, and the
  drawn zone's extent rests on the unverified basis. Each key's title and its spoken line name that basis. No short
  form that names the basis fits: the room is 409.6 px with 24.4 px spare. Ruling 14 still bans `SS:` and `K:`.
  IN-strands §8 records this.
- **C137 (the shell, station times under `display.format.timeZone` 'system'): C130 covers them.** On an
  unknown-time chart a station time on the birth day answers "if born before …" just as a Moon-sign change does. So
  the Inspector's StationsAt, and the Grahas table's station asides, read the birth clock (chartZone) and the birth
  day on that clock. A known-time chart is unchanged. U3 states it, with a unit case under 'system'.
- **C138 (S9, the Viṃśopaka Badges): as built.** The view's rules note `.vg-rules`, directly above the Strata card,
  carries them, because the card's body has no room for a words-plus-Badge row in every state (IN-strata §5). The
  Grid, Matrix and table forms stay as before. They are outside C118 and on the detail-QA list.

Rulings after the land pass (2026-12-17).

- **C139 (S12, the Expand switch's exceptions again): C135 is amended to option (a), C129's set.** C135's premise
  does not hold. The opening card's body takes its box from its own observer a frame after the mount (SandhiLadder
  `useBox`), and the kit reads the paint a frame after it finds the registry entry. So in some runs of every set the
  chart lands first, and the paint the kit reads is the landed card's, with BT1 and BT5 just asked. Seven runs show
  it (G1-w7-r1 to G1-w7-f2-r1). Option (b), tried at the card alone, left the failures in place and moved the Varga
  Lagnas bar's cells in the Time-chip and number-key switches, so it was taken back. The switch's exceptions are the
  number key's, plus `the chart`: `{ 'changes over the window': 215, 'clock readings': 365, 'the chart':
  CHART_FIRST_PAINT_MS }`. These are the layers' published budgets (INSTRUMENTS-PORT §6.4), so every landing stays
  timed: `the chart` is pending at the paint in at least one cold run of every set. The kit's checks are unchanged.
  IN-sandhi §8 and §11 record the ruling.
- **C140 (the chart's "Show as table", the words for an arrow): the table says what the token's spoken line says.**
  The table's token cell draws its arrow hidden from screen readers. It voiced an open arrow on a fixed sign as
  `(exalted varies with birth time)`, it voiced nothing for an arrow open with its sign, and it voiced nothing for a
  plain arrow. Each drawn arrow is now said in spokenToken's words, from one helper in labels.ts that spokenToken
  uses too: `exalted` or `debilitated`; `exalted (varies with birth time)` where the arrow is open by its own key or
  its sign (C107, C133); `EXALT_OPEN_WORDS` where the working moment has none (C127). The words follow the arrow, as
  in the spoken line. U2 §2 states this, and a unit case renders ChartTable.
- **C141 (IK's kit, a held run of the cold view switch): the held run reads its paint once its held series show
  pending.** Under C139 the lead's quiet run (lead-w7-r2) found the other half of the race. At 1440 × 900 cold, the
  chart was pending at the paint in 20 of 20 runs, so BT1 and BT5 were never pending there. The kit's three held runs
  could not help: those series are asked only from the landed chart, after the paint the kit reads, so holding them
  held nothing at that paint. C135's set fails when the chart lands first, and C139's set fails when it never does. A
  named exception that a view asks only after another lands is still timed, as R-H asks. So in a held run, `switchRun`
  waits, frame by frame after the registry entry, until every held series shows pending on screen, at most `landMs`,
  and then reads the paint. A held series is still timed from the first view request after the press, an upper bound
  that counts the chart's own time too. Held runs stay out of the p95 and are checked as the others. A held series that
  never shows pending is still counted as not pending, and the R-H check fails as before. Nothing is loosened: a run
  that is not held reads its paint as before. C139's set stands. IK §16 states the rule, and e2eHelpers.test.ts has a
  case for it.

Rulings after detail-QA round 1 (2026-12-17). Round 1 confirmed 21 serious findings across eleven areas; a fix pass
lands them in five clusters with disjoint files. A minor in a cluster's own files is fixed when it is small. A minor
that only touches specs or plans goes to the docs phase. A timing miss measured under load stays a gate item (C16,
C55), and no budget changes.

- **C142 (S9, the Viṃśopaka Badges on the other surfaces): C138 is amended.** The Grid's Viṃśopaka card, the
  Matrix's Viṃśopaka column and the Viṃśopaka bala table print the same scores as the Strata card. Under an
  unverified setting they printed them with nothing on screen to say so. So the view's rules note `.vg-rules` (the
  words and the shared Badge per rule) is drawn in every layout, above it, whenever an unverified Viṃśopaka rule is
  in force. The Viṃśopaka bala panel names the same rules with their Badges in its note. The Grid card's one-line
  foot keeps its words, and its title names the rules in force. IN-strata §5 states it. The e2e reads the rules on
  every surface that prints a score, under `dignityMode` alone and under all three settings.
- **C143 (Strength under an unknown time, the bars and the verdict words): the bars keep their ink; their words take
  the mark.** A Ṣaḍbala or Bhāva bala bar is a stack of parts told apart by ink step (U6 §2.1), so one `--text-3`
  fill would erase the parts. The bar stays a picture of the working chart. Its title is the working chart's value
  and takes the mark: a marked row's bar title ends in `VARIES_TITLE` (`variesTip`), and a screen reader hears that
  it varies. A marked ratio loses its verdict in words as it loses its check symbol (U6 §1): neither `meets` nor
  `below the required minimum` is said. A marked Bhāva bala row's header title also ends in `VARIES_TITLE`. U6
  states it. Unit case: on the unknown-time chart, every `[title]` in a marked row ends in `VARIES_TITLE`, and no
  marked ratio holds verdict words. The e2e reads the bar titles.
- **C144 (IK, the rule line's wordless Badge): the Badge goes with the tag it qualifies.** C118 leaves one Badge on
  the rule line: the Kāraka scheme's, with no words of its own, after its seven-kāraka scheme tag. A rung that moves
  that tag to the title now moves the Badge with it. The title names the tag and says that it is unverified, and the
  spoken line hears the two together. C72's give-way order is unchanged, so on such a rung the line draws no Badge.
  Today that rung is reached only by the Kāraka Ladder under a seven-kāraka scheme at 1280 × 800 and 200 % zoom. A
  Badge drawn after the `what` box, which read as the citation unverified, never occurs. IK §11 and §14 and
  IN-karaka §3.1 state it. The e2e adds the two seven-kāraka schemes at 1280 × 800 at 175 % and 200 % zoom, where
  the Badge checks run.
- **C145 (Daśās and the River under a picked seed, the birth-time sensitivity): the engine gives its range, and the
  text decides the mark.** Under a picked seed the Daśā line's chip `Birth +1 min → −N d` and the River's header
  `boundaries move −N d per +1 min` printed the seed birth's rate as known. The rate changes over the seed's span:
  the working-moment seed Ketu on New Delhi 2025-10-08 reads −1.99 to −2.00. Each seed candidate (unknown-time
  UT-6) now carries `sensitivityRange`: the least and the greatest `daysPerMinute` over its `utWindow`, including
  any extreme of the Moon's speed inside the span. The unknown-time spec states it, and the oracle computes it from
  that spec alone. The chip, at 2 places, and the River's rate, at 1 place truncated, take the shared Varies mark
  where the text printed for the least differs from the text printed for the greatest, and are plain where it cannot
  differ. The mark's title names the seed's birth and the range, in the form of the share's and balance's titles. The
  chip's title says `at the birth these periods assume` (`atBirth`). Each spoken summary says the same. This holds
  for every surface that prints `seedSensitivity` under a seed. U4 §2 and IN-river §8 state it. The e2e marks the
  working seed Ketu on E2E Delhi UT and leaves Venus plain.
- **C146 (the Pañcāṅga day step at the range's first day): the instant is held inside the range.** When the clock's
  instant falls outside the new day's record and the day before it lies before the range, the instant goes to the
  record's sunrise. Where that sunrise lies before the range's first instant, it goes to that first instant instead,
  said once (R-G, `heldWords`). A date entered inside the range is never answered with the range message. The view's
  limbs and the Orrery stay on one instant (T-EQ). IN-orrery states it in the align paragraph. Unit and e2e cases
  cover Tokyo, 1800-02-01, from 1801-01-08 07:10 local mean time.
- **C147 (the shell, a re-shown tab's first frame): fixed now, not 2B.** The pane's host joined the document only
  after the content's layout effects had measured. So each re-shown tab painted one or two frames of a wrong layout:
  Daśās' lanes were missing and its panels jumped by up to 162 px, Yogas' panels were 360 px tall instead of 644,
  and Transit's legend sat 214 px off. The host now joins the document before the content's layout effects run, and
  a re-shown tab's first painted frame equals its settled layout. U1 states it. The e2e shows Daśās, Yogas and
  Transit again and checks that the panel boxes of the first two frames equal the settled ones within 1 px.

Rulings after the detail-QA fix pass (2026-12-17). The fix pass closed four of its five clusters. The shell's cluster
left two causes of a moving first frame, a unit test that could not fail, and a new blocker. A second short pass
lands these and the open minors in five clusters with disjoint files, before detail-QA round 2. The preamble of
C142-C147 still says how minors and timing misses are handled.

- **C148 (C147's reach): the rule stands for every section.** A re-shown tab's first painted frame equals its
  settled layout within 1 px, for every box drawn in the visible pane. Two causes remained after the host fix, and
  both land now. The Overview set `--fill` on its canvas after the slot charts had measured, so at 1440 × 900 its
  first frame drew each chart 4 px small. `--fill` is now measured in a layout effect that runs before the slot
  charts' own. A re-shown section asked the engine again for the key it already held, because `<Activity>` creates
  `useSwr`'s effect again, and `useDelayed`'s kept token then showed the slow state at once. So Transit's Saturn
  panel drew its progress row for two frames and stood 26 px too tall. An effect created again for the same key and
  attempt now asks nothing; a new key or a retry still asks. The swr unit case fails on the old code. The shell e2e
  shows every section again at 1440 × 900 and 1280 × 900, with Transit also scrolled to its Saturn panel. It reads
  the status bar on the sample chart, whose bar gives way at 1280, so that read can fail. The status-bar unit test
  fails when the fit measures in a passive effect. C147's last sentence and U1 say so.
- **C149 (an unknown birth time, the chart's ayanāṃśa): the engine gives its range, and the text decides the mark.**
  The status bar and the header chip printed and spoke the working moment's ayanāṃśa to the arcsecond as known. The
  ayanāṃśa moves about 0.14″ a day, and nutation can turn its rate. On about one date in seven its printed arcsecond
  differs across the day: Chennai 1974-08-23 reads 23°30′27″ at the window's start and 23°30′28″ at its end. The
  engine now gives `unknownTime.ayanamsaRange`, the least and the greatest of the chart's printed ayanāṃśa value
  (`displayDeg`, true or mean as the display setting selects) over the window, any turn of its rate inside the
  window included. The unknown-time spec states it first, and the oracle computes it from that spec alone. Every
  surface that prints the chart's ayanāṃśa takes the shared Varies mark where the text printed for the least differs
  from the text printed for the greatest, and is plain where it cannot differ. These surfaces are the status bar's
  item, its spoken form and its `+n` list entry, and the header chip in every form, with its title and accessible
  name. The mark's title names the range in the form of C145's titles. U1 states it. The unit cases render those
  surfaces: Chennai 1974-08-23 is marked and 1980-03-16 is plain. The e2e adds a marked unknown-time chart, because
  its fixture date is plain.
- **C150 (C145 under a year that is not linear): option (a).** Under `calendarYear` and `trueSolarSidereal` the
  engine gives no `sensitivityRange` (UT-6.5), so the rate is marked on any seed with a span, as built. Its title
  then names no range and says in words that the range is not worked out under that year. UT-6.5 and U4 §2 state
  it. An exact range there, which needs a pure first-mahādaśā evaluation, goes to 2B.
- **C151 (Strength's Viṃśopaka bala panel): C142 reaches it, and C143 is amended.** Strength's panel prints the same
  four scores as the Vargas view. Under an unverified Viṃśopaka rule, its note now names the rules in force with
  their Badges, as the Vargas table's note does. U6 states it. A unit case covers it, and the e2e reads it under
  `dignityMode` alone and under all three settings. The graha button's title names the graha and no value, so it
  keeps its plain title in a marked row. C143's unit case reads every title in a marked row but that button's.
- **C152 (vargas-30, the Viṃśopaka weights): a setting is named once in a sentence.** In the Viṃśopaka bala table's
  note, while a rule item names the Saptavarga weights, the count phrase drops its weights clause: `7 vargas. Rules
  in force: Saptavarga weights BPHS ch. 6 order [Unverified] · …`. Elsewhere each surface keeps its form: prose says
  `<name> weights`, and a tag says `weights <name>` with its key first, as every tag does. U8 is unchanged.
- **C153 (Home's Today on a day whose Nakṣatra line wraps): option (c), narrowed.** The lord now wraps to a second
  line (panchanga-70). So Home's Today closes its section gaps to a 3 px floor, and the whole day fits at
  1280 × 800. The floor applies only at window heights where it lets the day fit. Below the least height at which
  the longest day with a single line broken fits at the floor (amended by C157), the panel scrolls with its old air
  (8 px, and 6 px before sunrise), as before this pass. A day that fits keeps its layout to the pixel. U5 §4 states
  the band with its measured figures. The e2e reads a day that does not wrap at 1280 × 760 with the old gaps, and a
  wrap day at 1280 × 800 with no scroll.
- **C154 (C144, the moved Badge's title): inside its tag's brackets.** A wordless Badge that moves with its tag
  writes its title inside that tag's brackets, after the tag's own title, as a further sentence: `7 kārakas, no PiK
  (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified: BPHS 32.1–2 … by secondary sources only.)`.
  So each moved tag again has one bracketed title, and no `.;` occurs. The spoken line says the same. IK §11 and
  IN-karaka §3.1 state it, and `ruleLine.test.ts` and `karaka.mjs` follow it.
- **C155 (C113's list): the list is open.** Each reference alone is accepted as the frame's last wording: `from
  Lagna`, `polar Lagna`, and `Candra lagna` under the Moon's reference. IN-bhavesha §3 and §10 keep their C113
  citations.
- **C156 (panchanga-74, the date field's focus ring): accepted as built.** The marked field's 2 px focus ring ends
  1 px above the message box. The box keeps IN-orrery §5's 4 px cover above the Place row, and IN-orrery §5 says so
  in the docs phase.

Rulings after the second detail-QA fix pass (2026-12-18):

- **C157 (C153's band): option (a), 798 px.** The floor holds from 798 px, the least height at which the longest day
  with a single line broken fits at 3 px. A day with two lines broken (a kṣaya nakṣatra whose `then` line also
  wraps; 2 of 1,896 instants measured) needs 812 px and scrolls at the 3 px floor from 798 to 811 px. U5 §4 states it
  as the one exception, and C153's wording follows. U5 §4, the CSS comment and the e2e comment name the single-line
  day, not "the longest such day".
- **C158 (C150's title): the setting by its Settings name and option label.** The title says `…; its range over
  that span is not worked out under the Daśā year length “Calendar years (birth anniversaries)”.` (`“True solar
  return”`): the setting's label and its option's label (`model/settingsMeta`), not the status bar's lower-case name
  set after a singular noun. U4 §2, IN-river §8, UT-6.5's `null` bullet, `seedRateTitle` and its two unit tests
  follow.
- **C159 (H5's useHeadRung width observer): 2B.** The Sandhi header rung's own width observer sets the width without
  flushSync. It was not observed to paint a stale rung; a frame-by-frame resize check and the one-line flushSync go
  to 2B together.
- **C160 (the unknown-ext variant sweep): the mean display is swept.** `oracle/variants/unknown.json` gains a patch
  with `core.ayanamsa.display` `mean`, which the oracle declares in VARIANTS['unknown-ext']. UT-8.1's bisection
  states that a midpoint whose sign is not the left end's, 0 included, becomes the right end (UT-7.1(a)'s rule), and
  §16's +O bullet names the declared display variant.
- **C161 (the noon-value scan's in-sign form): a test flake, 2B.** The e2e noon scan (`noNoonValues`, `scanNoon`)
  finds a noon value written in its sign (`2 degrees 22 minutes`) anywhere in a scope, so a value of the instant that
  prints alike fails it: the Orrery's spoken Sun at Dhanus 2°22′ against the unknown-time chart's Prāṇapada noon
  value, 2°22′ in its sign (2026-12-18, about 05:00 PST; the same step passed 20 minutes before). It is not an app
  defect. The fix lets an instrument register the values of its instant so the scan skips a text that is one of them;
  it goes to 2B with a unit case built on that collision.

Rulings after detail-QA round 2 (2026-12-18). Round 2 confirmed 18 serious findings in nine areas (about ten distinct
defects) and 20 minors. A third fix pass (IQF3, five clusters J1-J5) lands them; the full gate follows it. The
preamble of C142-C147 still says how minors and timing misses are handled: the timing misses of round 2 (the Sandhi
landing, the River's first paint, scrub and view switch, the Sūryāntara Transit scrub, the Orrery's reduced-motion
MORPH) are re-measured at the gate on a quiet machine, budgets unchanged.

- **C162 (the Sūryāntara Dial's printed From Sun under an unknown time): the figures are values e takes.** The dial
  printed its day range from the enclosure widened by SU2's declared error, so a printed bound was not e at the
  window's end, was often a minute e never reaches that day, and near a conjunction or an opposition put the graha on
  the wrong side of the Sun (Saturn 2012-04-16, Jupiter 2019-12-28, Chennai). A path prints e at U0 and at U1 from the
  engine's positions at those instants; a span prints the least and the greatest e over the window, unwidened; each is
  set at the printed precision as every other day range is (C145, C149: the least and greatest value the chart takes).
  The declared error widens only the drawn capsule, never a printed, spoken or copied figure, nor the east/west words,
  the hub readout or the inspector's |e| range. IN-suryantara §9 delta 14 and IR-SKY R12 are amended, their fixtures
  corrected (Saturn 1987-08-23 +105°24′ → +104°27′), and the e2e compares each printed bound with the engine's e at
  the window's ends.
- **C163 (the Orrery's out-of-range words): they state the real limit, in the display's numerals.** PA2 is asked only
  where its 70 days on each side lie inside the ephemeris (`JD_UT_MIN`, `JD_UT_MAX`), so kṣaya and vṛddhi are computed
  from about 12 March 1800 to about 22 October 2399, not "within 70 days of the supported range's end". The words name
  the nearer limit as a date derived from `JD_UT_MIN + 70 d` or `JD_UT_MAX − 70 d`, and give the reason (the cycles
  need 70 days of ephemeris on each side). Readout line 3 carries a short stand-in, so the spoken list and Copy as
  text say it, as the Year scope does with its own range state. Every out-of-range sentence (PA2's and PA3's, on the
  card, its title, the dial's name, the spoken list, the announcement, the inspector and the Māsa card) sets its
  figures in the display's numerals (INSTRUMENTS §1.10, C23). IN-orrery §3 and its condition at :320 are corrected;
  where IN-orrery says the spoken list keeps Latin digits, it follows INSTRUMENTS §1.10.
- **C164 (the intake under an unknown time on a clock-change day): the Zone and LMT rows vary.** With the time
  unknown, the Resolved panel printed the noon resolution's offset and zone name as known. When the civil day holds
  more than one UTC offset (its length is not 24 h, or its first and last instants differ in offset), the Zone row
  prints each offset with its zone name in time order (`UTC−04:00 EDT → UTC−05:00 EST`) under the shared Varies mark,
  titled with the change in the engine's words (the civil day and its length at the place); the LMT row prints the LMT
  offset, which holds all day, and its gap against each clock in the same order. The unknown time's echo names the
  clock change, as the known time's window does. A day with one offset is plain. The intake's spec states it; unit
  cases and a dst e2e case hold New York 2021-11-07 and 2021-03-14 (marked) and 2021-11-08 (plain).
- **C165 (the Bhāva River under the working-moment seed, and a failed request): a known-time input, and failed
  words.** The River asks every engine call under an unknown time with `candidateInput(natal, row.at)` (IN-river's
  rule; the working seed was the exception). A request that fails is never spoken or drawn as running: its series and
  every series that waits on it say `<label>: could not be computed` (the Orrery's `standInText` words), its pending
  hatch is dropped, and the card's note names every failed or blocked series. `useRiverLinks` exposes the failed
  state, and the period inspector's and the treegrid's Link cells say the same words instead of `computing`. The e2e
  adds the River under the working seed on the unknown-time fixture.
- **C166 (C161 amended): the noon-scan collision is fixed now, in the harness.** A value of the instant that prints
  like a noon value fails the scan for a whole day at a time (the Transit companion's Jupiter Le 2°44′ against the
  noon Lagna Sc 2°44′ on 2026-12-18), so the scan skips a match whose text is also a value of the page's instant (the
  instrument's and its host view's), read from the engine or a registration, with a unit case on that collision. No
  app change unless a registration needs one.
- **C167 (the e2e and the system pasteboard): a check reads the page's own write.** Every e2e run on the machine
  shares one pasteboard, so no check reads it back: Copy as text is compared through the page's captured `writeText`
  (the kit's `pressCopy`). This covers strata, the Sandhi Ladder's three reads and the Bhāveśa note.
- **C168 (motion steps and the start tab): leave by `backOn`, read the start after a settled selection.** A step that
  claims the chart it began on shows again ends with `backOn` (it checks it); a step that reads its start tab does so
  after the selection settles (tabs activate in a transition).
- **C169 (the Yoga Figures' chart aids): 2B.** The figure draws the full chart's aids (the Moon's-sign ring, the Lagna
  lord's underline, South's lagna mark) and its key explains none of them. Keying them or turning them off in the
  figure is a design choice for 2B; no fact is wrong.

### Rulings after the third detail-QA fix pass (2026-12-18)

The third fix pass closed 30 of round 2's 33 assigned items in the clusters; the lead applied the checked requests the
clusters could not (the inspector's From Sun under C162, the Pañcāṅga ayanāṃśa unit case under U1 C149, the settled
start-tab reads and River's closing `backOn` under C168, IK §9 and §15 for C166 and C167). These rule what remained.

- **C170 (the chart header's Born line under an unknown time): the UTC offset is the working moment's, said so.** The
  line printed `time unknown · working 12:00 EST · UTC−05:00`, the noon offset a field of its own titled only with the
  zone id, so on a clock-change day (New York 2021-11-07, a 25 h day that began on EDT) it read as the chart's one
  offset while the intake's Resolved panel prints both (C164). Under an unknown time the offset joins the working
  span, under its title: `working 12:00 EST (UTC−05:00)`, on every date, so the header states no offset for the day. A
  known time keeps `· UTC−05:00`. The U1 Born paragraph, unknown-time.md and ChartHeader's doc comment state it; a
  header unit case holds New York 2021-11-07 and 2021-03-14 and 2021-11-08, and the dst e2e reads the line on them.
- **C171 (C164 amended): a day is marked when its two ends differ in offset.** A clock jump at midnight makes a day
  that is not 24 h long yet holds one offset (São Paulo 2018-11-04: 00:00 −03:00 never happened; the day ran 01:00 to
  24:00 on −02:00, 23 h). There is no second offset to print, so the intake's rows are plain; the chart's TIME_UNKNOWN
  banner still states the day's length. C164's parenthetical reads "its first and last instants differ in offset"; the
  day's length decides only where the engine gives no reading for an end. The intake's unit case pins São Paulo.
- **C172 (C165 completed): the River's working seed and its failed state.** (a) Under the working-moment seed the PD
  row reads the tree's own loader (`expandDasha` per AD in view) instead of DA3 at `candidateInput`: that input is
  floored to whole seconds, so DA3 there returns AD ids (which carry the start's JD) that never match the tree's;
  every other call asks at `candidateInput` as C165 rules. IN-river §11.1 states the exception. (b) One name for a
  failed series on every surface: the drawn note names the Promise card when its DA1 rows failed, as the spoken list
  and Copy as text do, rather than folding it into Link bodies. (c) The failure note's line counts in the body's shown
  height, so content past the box gets the scroller (`.scroll`, a Tab stop, its label; IN-river §6) and the age row is
  never cut. (d) The kit's e2e hooks gain `window.__verify.cache.fail(keyPrefix)` (requests whose key starts with the
  prefix settle as failed; `fail(null)` clears), beside `hold`; the River's e2e uses it to check in the app that a
  failed series' hatch is gone, its words say `could not be computed` and the note names every failed series. (e) The
  Dashas e2e's working-seed check compares each Link to 10 cell and each inspector row with the River's link for that
  period (T-EQ), not only that it is no longer `computing`.
- **C173 (spoken angles and the Orrery's last askable minute).** (a) `planetFacts.angleSpoken` sets its digits in the
  display's numerals (`toNumerals(…, f.numerals)`), as `angleText` does: display §4.4 and INSTRUMENTS §1.10 put spoken
  words under the setting, and IK §9 says the kit's formatter follows it, yet it wrote Latin digits under every
  setting. Every user is re-read under Devanagari numerals (the Orrery's own `n.num` becomes a no-op; the noon scan's
  word forms follow, matching the page). (b) At the end of PA2's span the out-of-range words name the last whole
  minute in which every instant is asked (`PA2_LAST − (60 000 − 1) ms`, mirroring the start's `+ (60 000 − 1) ms`):
  the old words named 16:49 PDT at Los Angeles while 16:49:55.2–16:49:59.99 was not computed and line 1 read 16:49. A
  unit case holds Los Angeles 23:49:56 UT.
- **C174 (2B adds).** The Resolved panel's check-chip titles under Devanagari numerals (the engine's TIME_AMBIGUOUS
  and TIME_NONEXISTENT messages hold ISO instants, which `citedNumerals` cannot convert cleanly; a wording rule is
  needed, BirthForm.tsx's ResolvedPanel); the Orrery's `[` / `]` new-moon keys in the first and last lunation of PA2's
  span (they land outside it and announce `could not be computed`; whether they land by the day record or hold is a
  design choice); partial e2e runs whose motion steps reload and reopen the previous step's chart; the Strands'
  Devanagari scan beyond the reference chart's default state; shell.mjs messages built from textContent (diagnostic
  text only).

### Rulings after the fourth detail-QA fix pass (2026-12-18)

The fourth fix pass closed the River's failed state (C172) in full and C173's two items in the app; the lead applied
the checked requests the clusters could not (shell.mjs's Born and palette regexes under C170, the noon scan's word
forms under C173(a), the combustion dial's orb in the display's numerals, the Orrery and Sūryāntara steps' own label
mode, and an e2e read of the PA2 end words). These rule what remained.

- **C175 (C170 completed): every surface that prints the working moment's offset says so.** (a) The command palette's
  chart preview, which U1 binds to the header's Born grammar, printed `time unknown · working 12:00 IST · UTC+05:30`,
  the offset a field of its own; it now reads as the header does, `working 12:00 IST (UTC+05:30)`, the offset inside
  the working span under the header's title (with its clock), and a known time keeps `· UTC+05:30`. (b) Home's library
  row has no clock for the offset to belong to (`time?`), so under an unknown time it states none, and its title keeps
  the zone id (`Sunday · America/New_York`); a known time keeps `· UTC−05:00`. U1 Palette, U7 Born · local and
  unknown-time.md §4.2 state both; a palette unit case holds New York 2021-11-07, 2021-03-14 and 2021-11-08 in both
  numeral systems, and the dst e2e reads Home's rows with two known-time controls.
- **C176 (C172(d) amended): `fail(key)` names a request as `hold` does.** A River key starts `river|<tabId>|<settings
  hash>|`, which a step cannot build, so `window.__verify.cache.fail(key)` fails a request whose key starts with `key`
  or whose series label equals it, the two names `hold` takes; `fail(null)` clears. IK §13 and §16 state it.
- **C177 (2B adds).** Spoken figures outside `angleSpoken` under Devanagari numerals: `model/format.ts` `spokenDeg`
  and `spokenLatLon` (ui.tsx `Deg` and `LatLon`, the status bar's ayanāṃśa, Library's place) and `model/labels.ts`
  `spokenToken`, `endSpoken` and `dayPathSpoken` still write Latin digits, so since C173(a) one value can be said in
  two numeral systems on a page (the status bar's ayanāṃśa beside PanchangaBlock's); the rule is C173(a)'s, every
  spoken figure in the display's numerals, and the change reaches every chart's spoken tokens, so it is planned as one
  pass with its e2e re-read. The River's fold cue when a failure note makes the drawing scroll and no opt-in row is
  shown (the age row below the fold, only the scroll bar says so: name it, or state in IN-river §11.3 that the bar is
  the cue). The River's pending state naming the card's DA1 rows two ways (the hatch `Link bodies`, the spoken list
  `Promise card: computing`; C172(b) rules only the failed state).

### Rulings of the close-out's docs pass (2026-12-19)

The docs pass applied the doc items IQ round 1 deferred and wave 6's open requests, each checked against the code:
INSTRUMENTS T1-02, T1-06, T1-09 and the AV1 row; INSTRUMENTS-PORT §5.4, §6.5 and §6.10; IR-AV, IR-SU, IR-SKY, IR-PA3,
IR-BT, IR-OV, IN-yoga, IN-strands, IN-bhavesha and U7. These rule what was left.

- **C178 (C110 amended): its widths were read before C118.** C110's order stands: the settings tag gives way to the
  long statement and the citation, and moves to the title as one piece before the source does. The widths it named,
  1366 and 1512, were read while the Unverified Badge stood on the line. As built since C118, at a known time under
  the default settings, C89's ladder tries the tag again once the source is in the title: the tag moves to the title
  at 1440 alone, `settings` stands beside the long statement at 1366 (the citation in the title) and beside the
  citation at 1512. IN-strands §8 gives each width's line as the e2e's T-AUDIT prints it.
- **C179 (IQ round 1, overview-17; INSTRUMENTS §1.9): a rule line cites a book where one defines the rule, else the
  app's own spec section, in words.** The section is written `<spec> section <n>`, never `§` and never a package id
  such as `IR-DA` (C46). So Sandhi's `astro-core section 1.4` stands: no book defines the birth-time ranges it states.
  IN-karaka and IN-strata cite books because books define their rules. IN-sandhi's day ladder keeps its source in
  plain words, and its note no longer says that a page names no spec identifier. 2B: the Orrery's `panchanga section
  9.3` (the udaya rule) and `panchanga section 12.2` (the amānta month) take a book citation where panchanga.md names
  a book for the rule.
- **C180 (2B adds, from IQ round 1's deferred items and the docs pass).** (a) The Sūryāntara dial draws the shared
  Unverified Badge beside the orb words when Saturn's orb is 16° (C102; IN-suryantara §9). (b) The Kakṣyā ring's sides
  break by about 0.77 px near the inner corners at F = 377 in Graha (kakshya `layout.ts` `ringFrame`): close the
  break, or accept it under IN-kakshya's Deviations. (c) An e2e state opens an LMT chart and a fixed-offset chart in
  the Strands and Transit views (C130's birth clock is held by unit tests only). (d) The Overview's heading-note check
  (`test/e2e/lib/charts.mjs`, the Devanagari XS 202 chart) has failed intermittently with its cause untraced; the
  check stays as written. (e) The e2e reads the Yoga Figures' natural rung at 1280 × 800, where the reference chart's
  Kemadruma takes rung 1 unforced (IN-yoga §13.4).

### Rulings of the close-out's gate (2026-12-19)

The close-out's full e2e (2026-12-19) failed three checks that are not timing: the River seed check read the label
mode an earlier step left (a test-order fault, fixed in the step), a shell click timed out once while Home re-rendered
(it passed again in a targeted run), and the Orrery's frame after a MORPH. This rules the last.

- **C181 (C16 and C25 amended): the harness also launches Electron with `--disable-partial-raster`.** With partial
  raster, Chromium re-rasters only the changed part of a tile. In the close-out's full e2e and in three targeted runs
  on 2026-12-19, the Orrery's last frame after the MORPH to Sun differed from its cold render in 19 to 27 pixels, by
  one level each, along two ring arcs (the outer edges of the sign ring and the nakṣatra ring). C25's diagnostics read
  an identical DOM, DPR 2 and every origin on whole device pixels. The same build with the switch passed twice, and a
  run without it at the same time failed again. So the difference is the raster's, not the product's, as C16's was,
  and the check keeps zero tolerance. The dial is drawn at the run's own time (its clock paused at the real time), so
  where its arcs fall on the pixel grid can change from day to day; the check passed in every run until 2026-12-18.
  The switch is the harness's only and goes where C16's does (not under `E2E_GPU_RASTER=1`); a check fails unless the
  app's command line holds it. T-PERF budgets are unchanged: its frame times are main-thread times, which raster does
  not enter. IK §16 follows.
- **C182 (C51, C55, C88, C125, C126): the close-out's quiet run decides.** `npm run bench:host` (2026-12-19, load 1.4
  to 2.0 on 11 cores) fails 8 of its 109 checks. The 8 are the class ARCHITECTURE.md names (main's decode and IPC
  serialisation of an 80-year ledger, 24.3 ms; mark-compact GC stalls of 5.6 to 5.7 ms; event-loop delay maxima of 5.2
  to 27.8 ms), and they wait for INT/C2's decision on a MessagePort or a paged ledger, as on 2026-12-14 (10 failures
  then). The topocentric 80-year ledger stays ruling 7's exception (12.39 s). C51 stands: line 1 (BT6) is 13.7 ms and
  the chart without sensitivity 14.1 ms, each against 15 ms. The rows C125 and C126 name were timed in process by
  IR-GO §9.3's method (`$SCRATCH/gate-go5/gate-rows.mjs`, 7 runs a row, p95; each star-anchored request a first
  request with the memo emptied). Within budget: line 14 under topocentric positions (125 ms), true nodes (94 ms) and
  the star-anchored modes (34 ms); S14's largest GO5 request under true nodes (100 ms) and TRUE_PUSHYA (56 ms); lines
  12 and 13 under TRUE_PUSHYA (4 and 20 ms); line 2 under true nodes (132 ms); PA3's year in every calendar mode (15
  ms at most). Each miss is a named slow series under R-R, with no budget changed: GO5 under an unknown time (line
  14's shape 180 to 190 ms, S14's 200 to 202 ms; with topocentric positions 387 to 404 ms and 524 ms); S14's largest
  GO5 request under topocentric positions (230 ms); line 2 under the star-anchored modes (161 to 165 ms; the
  topocentric ledger, 631 ms, was already named); line 11 under TRUE_REVATI and TRUE_PUSHYA (511 and 510 ms against
  500 ms; TRUE_CITRA 499.7 ms; medians 481 to 490 ms). Line 11 under true nodes (about 2.0 s) keeps R13's remedy, as
  S18 asks the nodes over the window in view only. GO4 under topocentric positions (C126) is 964 ms. The figures are
  engine times; the host adds about 0.4 to 2.5 ms. IR-GO §9.3, IR-SKY §9.2 and IR-PA3 §8 record them.

## Shared tooling for every agent

- Serialised e2e: `$SCRATCH/e2e.sh <your-shots-dir>` (takes a lock because
  the build writes the shared `out/`; screenshots go to the directory you name, never `docs/screenshots`). Do not
  run `npm run e2e` directly while other agents are active.
- **Fast test loop (2026-12-08; follow it, the machine is shared):**
  1. Unit first: `npx vitest run <the test files of what you changed>` (seconds).
  2. While fixing, run only your areas: `e2e.sh <your-shots-dir> E2E_STEPS=<step file names>` (e.g.
     `E2E_STEPS=panchanga` or `E2E_STEPS=dashas,dashas-clock`; it adds `boot` and `new-chart`, which every area needs).
     About 2 min instead of about 14; it prints `E2E PASSED (partial: …)`. Step names are the files in `test/e2e/steps/`.
  3. Run the full e2e (no E2E_STEPS) once, when your list is done, as the evidence you report. A partial pass is never
     the final evidence; a full run after every small edit is wasted.
  4. The full gate (`gate-all.sh`, about 5 min: TypeScript, oracle tests and cross-check in parallel lanes) only in a
     gate stage, not in fix rounds.
  The test window is hidden (transparent, never takes the focus; checks and screenshots unchanged). Never pass
  `JYOTISH_E2E_VISIBLE=1`. Unchanged sources reuse a cached build automatically.
