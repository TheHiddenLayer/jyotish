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

- Work in `<repo>`. Other agents edit
  other files concurrently: touch ONLY files your package owns (plan-final §8). If you need a change elsewhere,
  write it under "Requests" in your report.
- Never run `git checkout`, `git reset`, `git stash`, `git clean`, `git commit` or anything that rewrites other
  files. No `eslint-disable`, no `@ts-ignore`, no loosened tolerances.
- Gate script: `<scratch>/gate.sh quick|full` (typecheck, lint, vitest;
  full adds oracle pytest + 500-case TS↔Python cross-check). Python venv:
  `<scratch>/venv/bin/python`.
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

## Shared tooling for every agent

- Serialised e2e: `<scratch>/e2e.sh <your-shots-dir>` (takes a lock because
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
