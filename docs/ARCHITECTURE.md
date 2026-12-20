# Architecture

## Layers

```
src/engine/      pure TypeScript calculation engine (Node-only: uses sweph). No Electron, no DOM.
src/shared/      types shared by main, preload, renderer (types + pure helpers only, no sweph)
src/engine-host/ the engine hosts (plan E18): Electron utility processes (a supervisor, and the engine on its thread or on
                 a worker thread) that run src/engine off the main thread; the protocol and channel table they share
                 with main. No DOM, no window.
src/main/        Electron main process: the engine hosts' client, IPC handlers, chart file storage, place search, window
src/preload/     contextBridge exposing a typed `window.jyotish` API (invoke-only)
src/renderer/    React UI (no Node access). Imports only from @shared and its own files.
test/            vitest suites (engine unit/rule tests, integration)
oracle/          independent Python implementation (written from docs/spec only) + cross-check harness
docs/spec/       authoritative rule specs with citations
```

## Module ownership

One owner per file at a time. The authority is the ownership matrix of `docs/plan/plan-final.md` §8: Wave 0
(C1, C2, U1a, U1b) creates the seams below, each Wave 1 package then owns the files of its unit, and INT owns the
frozen hubs. A package that needs a change in a file it does not own asks its owner (or INT) instead of editing it.

### Engine (`src/engine/`)

| File | Contents | W1 owner |
|---|---|---|
| `settings.ts` (composer), `src/shared/settings/<unit>.ts` | defaults, schema, validating merge, defaults epoch (D21) | frozen (C1); units: the unit's package |
| `time/civil.ts` | civil wall-clock fields, calendar range, UTC → JD (`TimeError`) | E4c |
| `time/zone.ts` | IANA offsets through the tz seam, DST gap / overlap detection | E4a |
| `time/lmt.ts`, `time/resolve.ts`, `time/zoneTables.ts` | LMT era handling; civil time → UT1 / TT (`resolveTime`, including a `pinnedResolution`, astro-core §4.7 ZR-4); the frozen zone tables of astro-core §4.4 and §4.7 (data only) | E4b |
| `time/birthplaceClock.ts` | `withBirthplaceClock`: a chart's birthplace clock by the presence rule of astro-core §4.4 LM-10 "Which charts", over `shownSpan` (the birth minus `MAX_PRE_BIRTH_PERIOD_DAYS` of `dasha/lookBack.ts` to the end of the forward range); called by `resolveChartTime` | E4b |
| `time/index.ts` | barrel of the time modules (move-only split of the former `time.ts`) | frozen |
| `timeInput.ts` | `resolveTimeInput` seam: a non-clock birth time → `TimeResolution` (null for a clock time). The one such mode is the iṣṭakāla (astro-core §4.1.1); Julian-calendar input is deferred and has no seam | E4c |
| `ephemeris.ts`, `vedicDay.ts` | sweph wrapper, including the canonical sunrise windows and the moon events (`nextMoonEvent`, `moonEventsBetween`, astro-core §6.5); `vedicDayAt`: the `@shared/types` `VedicDay` (sunrise to sunrise) around an instant | E5 |
| `math.ts` | angle normalisation, sign / nakshatra indexing with exact boundary rules, root finding | — |
| `panchanga.ts`, `panchangaPeriods.ts` | birth and day panchanga (`pakshaForDashas`); the day divisions and day periods of the day panchanga: kalams, muhūrtas, horās, choghaḍiyā, moonrise and moonset over the day (panchanga §15–§16) | E6a, E6b |
| `dignity.ts`, `vargas.ts` | relationships, dignities, drishti, combustion, yuddha, avasthas; divisional charts | E7a |
| `shadbala.ts`, `dumpStrengthExt.ts` | shadbala, bhava bala, ishta / kashta | E7b |
| `deeptadi.ts` | Dīptādi avasthās under `jaimini.avastha.deeptadiScheme` (`bphs45`, `phaladeepika3`; jaimini-misc §11.3); pure, computed for every chart (`chart.avasthas.deeptadi`) | E7c |
| `jaimini.ts` | chara karakas, arudhas, rasi drishti, special lagnas, upagrahas | E8 |
| `specialPoints.ts`, `argala.ts` | special points (points §1–§6); argalā and virodhārgalā (points §7) | E9 |
| `natures.ts`, `functional.ts` | `natures.ts`: the single implementation of the natural natures (functional §1 = strength §B0.3), for `ChartResult.natures` and as ±1 for Pakṣa and Dṛk bala and the Dīptādi avasthās: Mercury's nearest co-tenant by `abs(λg − λMe)`, and an exactly equidistant tie of differing natures falls back to benefic (it never throws). `functional.ts`: functional natures for the D1 Lagna (functional §2): the BPHS 34 table, the derivation, the flags, and the dispute and qualification trace lines | E10a |
| `yogas/**` | yogas of the `core@1` catalog: facts read from the chart, the condition DSL, the catalog and `chartYogas` (yogas spec) | E10b |
| `kuja.ts`, `matching.ts` | natal Kuja dosha with its sourced cancellations (compatibility §4); Aṣṭakūṭa matching of two charts, the doṣas and the match warnings (compatibility §1–§3, §5, §6) | E11 |
| `sensitivity.ts` | birth-time sensitivity in time units (astro-core §1.4): stability windows and changes of the Lagna in every varga, the Moon's sign, nakṣatra and pada and the vāra, and their warnings (`sensitivityWarningsOf`) | E12 |
| `transits.ts` | transit ledger and Saturn cycle (transits §3–§4); gochara and the kakṣyā are the pure modules of `src/shared/astro/` | E13a |
| `dasha/**` | vimshottari, yogini, ashtottari, chara | E14 |
| `ashtakavarga.ts` | BAV, SAV, prastara, shodhana, pinda | — |
| `chart.ts`, `unknownTime.ts` | `computeChart` composing every module through one `ChartContext`, `resolveChartTime`; unknown birth time (`resolveUnknownTime` when `timeKnown` is false: the day's window, the working moment, the Moon's segments and daśā seeds, the indeterminate facts; unknown-time spec) | E15 |
| `notImplemented.ts` | `NotImplementedError` (`code: 'NOT_IMPLEMENTED'`), exported for computations whose package has not landed; every engine seam has landed, so nothing in `src/engine` throws it now | frozen |
| `index.ts`, `dump.ts` | public API; canonical dump | frozen (INT) |
| `dumpExt/<unit>.ts`, `dumpExt/index.ts` | extension sections of the dump; registry | the unit's package; registry frozen |

`src/shared/tz/` (tz seam) is owned by E4a; `src/shared/format.ts` by E14; `src/shared/astro/` holds pure astronomy
shared with the renderer (E13a: `gochara.ts`, `kakshya.ts`). `src/shared/theme/canvas.ts` (`BG_CANVAS`, the
`--bg-canvas` colour of each scheme, DOM-free so main can read it) is frozen (INT): it must equal the renderer's
`--bg-canvas` (`styles/tokens.css`, `model/tokens.ts`), which `test/integration/main-window.test.ts` pins.

### Main process (`src/main/`)

| File | Contents | W1 owner |
|---|---|---|
| `index.ts` | wiring only: startup order, smoke mode, fatal errors | frozen (INT) |
| `window.ts` | main window chrome, show-once, theme and `?theme=` query (D25) | frozen (INT) |
| `security.ts`, `menu.ts` | web-contents hardening, permission denial; the launch policy (a packaged build refuses to start with any command-line switch it does not need, before `ready`: D30); application menu (null: default menu) | E2 |
| `vault.ts`, `storage.ts`, `backup.ts`, `handlers/storage.ts`, `validate/storage.ts` | chart library (§Storage): Keychain cipher and vault states, ChartStore, versions, backups, the startup library notice; `libraryStatus`, `vaultAction`, `exportLibrary`, `importLibrary` | E1 |
| `places.ts`, `handlers/places.ts`, `validate/places.ts` | gazetteer: ranked search with aliases, `nearestPlaces` (§Gazetteer) | E16 |
| `engineHost.ts`, `ipc.ts`, `handlers/engine.ts`, `validate/engine.ts`; `src/engine-host/**` | engine host client (utility hosts A and B; in-process only for vitest and the `JYOTISH_ENGINE_HOST=in-process` diagnostic), IPC registration, engine channels, `coalesceKey` validation; the hosts themselves (supervisor, host A's inline executor, host B's engine thread, protocol, channel table, in-process host) | E18 |
| `settingsStore.ts`, `handlers/settings.ts`, `validate/settings.ts` | settings.json, D21 pending / accept | frozen (INT) |
| `handlers/index.ts`, `validate/index.ts`, `validate/core.ts` | handler composition, error mapping, Result envelope; validation primitives | frozen (INT) |
| `resources.ts` | location of the bundled data files | — |

## Process model and main-process structure

- **Startup** (`src/main/index.ts`): data files (fatal if missing) → security (`security.ts`) → menu (`menu.ts`) →
  settings (the saved theme) → IPC registration, with the chart library and the engine host passed to the handlers as
  promises they await → window (`window.ts`) → vault (`vault.ts`; it starts the H4 library notice on its own) → engine
  host (`startEngineHost`, async; its rejection, e.g. a Swiss Ephemeris initialisation failure, is fatal: error box,
  exit 1) → smoke run. The H4 notice (unreadable chart files) never delays the library: it scans once, prints to stdout
  under `JYOTISH_SMOKE` or `JYOTISH_E2E` (no modal, D33), and otherwise waits until the window has been shown before
  attaching its modal (never before the first paint; nothing when the window closed first). E1 retires it in `vault.ts`
  once `LibraryStatus` ships.
- **Window** (D25, `window.ts`): 1440×900, minimum 1280×720 (with `hiddenInset` the page fills the window, so this is
  also the CSS viewport at 100 % zoom). 1440×900 is the design's window reference (docs/plan/DESIGN.md §2.3: reference
  renders, canvas arithmetic, self-checks). The minimum width is 1280, not plan-redesign's / North Star's 1100,
  because the design's responsive tiers stop at 1280: the 900–1279 tier (two slots) is not designed, and the
  prototype's status bar, view bar and Overview canvas overflow sideways at 1100. A CSS viewport below 1280 still
  happens when the user zooms in (⌘+ at a 1280 window); for that the shell (U1b) turns the inspector into an overlay
  drawer and lets the header's Born / Place block give way first, and its e2e step proves no sideways scroll and a
  fixed toolbar, time bar and status bar at 1164 and 1100 CSS px (docs/spec/redesign/U1.md §10). The design has no
  height tier (its pages are checked at 900 tall only); the minimum height stays 720. `titleBarStyle: 'hiddenInset'`, created hidden and shown once, on
  `ready-to-show`; if the renderer has not painted after 5 s it is shown anyway. Whichever comes first cancels the
  other, so a window hidden or minimised later is never re-shown by this code; smoke runs stay hidden. The palette is
  resolved in main from `display.theme` plus `nativeTheme` (dark, high contrast): the window background is that
  scheme's `--bg-canvas` (`src/shared/theme/canvas.ts`), from creation on, and follows OS appearance changes and
  settings saves. The renderer page carries the saved theme **setting** as `?theme=<display.theme>` (`system |
  parchment-light | parchment-dark | hc-light | hc-dark`; `system` is resolved by the renderer with
  `prefers-color-scheme`). The query is a boot hint for the renderer's first frame (U1a), not the source of truth
  (that is `settings.json`): main keeps it current with `history.replaceState` (no navigation) on every settings save
  and every page load, so a reload boots in the saved theme, not in the one the window was created with. The renderer
  does not rewrite `?theme=`.
  - Traffic lights and drag region (U1b): measured on macOS 26.7 (AppKit's standard window buttons, rendered
    offscreen in a window styled as `hiddenInset`), the buttons are 14 × 14 pt, 23 pt apart (60 × 14 pt in all), and
    `hiddenInset` alone puts them at x 19, y 19, 4 pt below the centre of the 44 px toolbar.
    `trafficLightPosition: { x: 16, y: 15 }` moves them to x 16–76, y 15–29: centred on the toolbar row, at the
    design's 16 px inset. The toolbar keeps that rectangle clear (`.traffic-space`, 60 × 14), its empty space is the
    window's drag region (`-webkit-app-region: drag`) and every control in it is `no-drag`; the shell e2e step
    asserts all three.
- **IPC** (`src/shared/api.ts`, `src/preload/index.ts`, `src/main/handlers/*`): one handler per channel, grouped by unit
  (engine, storage, places, settings). Every handler validates its argument (`src/main/validate/*`) before anything
  else and returns a `Result<T>`; exceptions map to an `EngineErrorCode` by their `code`. Every channel of plan C2 has
  landed in main (`libraryStatus`, `vaultAction`, `exportLibrary`, `importLibrary`: E1; `nearestPlaces`: E16;
  `computeMatch`: E11; `transitLedger`: E13a); `NOT_IMPLEMENTED` (the renderer shows the message alone, its code in
  the details) remains for a vault action without its host (`StorageError`, tests and smoke helpers). The
  browser-only mock API (`src/renderer/src/mock/mockApi.ts`) answers `libraryStatus` and `nearestPlaces` itself, and
  `NOT_IMPLEMENTED` ("… is not available in the browser preview") for `vaultAction`, `exportLibrary`,
  `importLibrary`, `computeMatch` and `transitLedger`, and for an unknown birth time, an iṣṭakāla input and a pinned
  resolution, which its light engine does not resolve. `pendingDefaultChanges` / `acceptDefaultChanges` (D21) are
  implemented by `SettingsStore`.
- **Coalescing** (D35): `computeChart`, `resolveTime`, `dayPanchanga` and `transitLedger` requests may carry
  `coalesceKey` (a string of at most `COALESCE_KEY_MAX` = 64 characters, validated in `validate/engine.ts`; anything else
  is `INVALID_INPUT`). It is passed to the engine host unchanged. In the utility hosts, requests of one channel with the
  same key are latest-wins: a queued request that a newer one overtakes answers `CANCELLED` at once. In host B so does
  a running one, whose cancel flag is raised (the transit ledger reads it, transits §1.4) and whose result, should it
  still arrive, is dropped. Host A computes on its supervisor's thread, so a running chart is never overtaken (it
  takes milliseconds; the newer request is read when it ends), and a coalesced request starts one turn after it
  arrives, so that a newer one already waiting replaces it first. A 60 Hz scrub therefore keeps at most one request
  waiting behind the running one, and answers arrive in request order. The in-process host answers every request.
- **Engine host** (`src/main/engineHost.ts`, `EngineHost`): `computeChart`, `resolveTime`, `dayPanchanga`,
  `expandDasha`, `computeMatch`, `transitLedger`, `versions` (AppInfo), `dispose`. Every implementation runs the same
  channel table (`src/engine-host/channels.ts`), so a request means the same thing wherever it is computed. The
  `resolveTime` channel resolves with `resolveChartTime`, exactly as `computeChart` does, so both channels give the same
  instant or the same error for one input. `ComputeChartRequest.opts.sensitivity` (D36) is passed through (absent means
  the natal default, `true`); match sub-charts are computed with `sensitivity: false`. `startEngineHost` is async: it
  resolves once the Swiss Ephemeris is initialised (host A's handshake; in a smoke run both hosts') and rejects with
  `EPHEMERIS_FILE` (or `ENGINE_UNAVAILABLE`: the host is missing, exits before it is ready, or gives no handshake
  within 20 s), which `index.ts` treats as fatal.
  - **Utility hosts** (the app, e2e and smoke runs; plan E18, D16): two Electron utility processes forked from
    `out/main/engine-host/index.js`, host A "Jyotish Engine (interactive)" (`computeChart`, `resolveTime`,
    `dayPanchanga`, `expandDasha`, `computeMatch`) and host B "Jyotish Engine (background)" (`transitLedger`), routed by
    `CHANNEL_ROLE` (`src/engine-host/protocol.ts`). A starts with the app and stays; B starts on its first request
    and exits after 60 s without one (`HOST_IDLE_EXIT_MS`; 0.2–0.3 s to start again, it held ~210 MB after an 80-year
    ledger). A smoke run (`JYOTISH_SMOKE=1`) starts both and waits for both handshakes, so `check:packaged` (§7, a
    smoke run of the release bundle) forks both under the fuses: utility processes and host B's engine thread from
    `app.asar`, `sweph` from `app.asar.unpacked`, in the hardened-runtime helper. In each, a supervisor on the
    process's main thread (`src/engine-host/server.ts`: serial queue in arrival order, coalescing, cancellation by id,
    timing) runs the engine where `HOST_ENGINE_THREAD` says. Exactly one thread per process loads the Swiss Ephemeris
    (its C library keeps global state per process).
    - Host A computes on its main thread (`src/engine-host/inlineExecutor.ts`, loaded by a dynamic import on that path
      only). Chromium runs a utility process's main thread at the user-interactive QoS (macOS priority 47, as
      Electron's main thread), a worker thread at the default QoS (31), and neither Node nor Electron can raise a
      worker's QoS: on a busy machine (load 5–7 on 11 cores) the chart's engine p95 on a worker was 10.8–18.2 ms
      against 9.2–9.7 ms on Electron's main thread, and host A's p95 reached 22.4 ms, over D36. On its main thread the
      engine runs as fast as on Electron's (the bench's control run: within 0.3 ms at p95, at loads up to 9; host A's
      p95 11.6–12.2 ms in six runs), and one hop (worker → supervisor) is gone. While it computes, the supervisor reads
      no message: a running chart is never overtaken (charts take milliseconds and do not read the cancel flag), a
      coalesced request starts one turn after it arrives (so that a newer one already waiting replaces it first), and
      a host A that says nothing within the grace period after a timeout is restarted by main.
    - Host B computes on one worker thread (`out/main/engine-host/engine-thread.js`). Its supervisor never computes,
      so a cancel or an overtaking request is seen while the engine runs; the running job's cancel flag is a
      `SharedArrayBuffer` slot behind `signal.aborted`, which the ledger's loop reads. The default QoS suits its
      background work.
    An idle supervisor starts a request in the turn that received it (a coalesced one in host A: a turn later); behind
    a running or queued job the next one is picked a turn later, after any message that overtakes it.
  - Messages (`protocol.ts`): main → host `init` (role, ephemeris path, app version, grace period), `request` (id,
    channel, the validated request), `cancel` (id); host → main `ready` (`sweVersion`, `tzdataVersion`, start-up time)
    or `init-failed` (the engine's coded error, e.g. `EPHEMERIS_FILE`), `response` (id, the result or a coded error, and
    the job's timing), `stuck`. A result is `v8.serialize`d once by the thread that computed it (host B's engine thread
    transfers the bytes to its supervisor) and forwarded to main, which deserialises it once.
  - Failures: no answer within 5 s (host A) or 30 s (host B) → `TIMEOUT`, and the host is told to cancel the request.
    A transit ledger whose window is longer than two years gets its own 120 s instead of host B's 30 s
    (`LONG_LEDGER_TIMEOUT_MS`, `answerTimeoutMs` in `protocol.ts`; orchestrator ruling 10, 2026-12-08): an 80-year ledger
    with topocentric positions took up to 29.3 s at a load of about 9 on 11 cores (transits §3.9), and the validator
    accepts windows up to 120 years. Shorter ledgers and every other request keep their host's timeout. When the count
    starts depends on the host (`ANSWER_TIMEOUT_FROM`; ruling 10, last sentence):
    - Host A counts from when main accepts the request, a wait for the host to start or restart included.
    - Host B counts from when it starts work on the request. A request queued behind a long ledger is not timed out by
      the wait: a two-year ledger behind an 80-year one gets its full 30 s once it starts. Main counts a request as
      started once it is the oldest unanswered request sent to the running host. The host runs requests one at a time,
      in the order sent, so that happens when the request before it answers or times out. It can be up to the 1 s
      grace period early, while a cancelled job stops. The wait for host B to start is bounded by the 20 s start
      timeout instead, and a request sent again after a crash or a restart (`stuck`, or silence after a timeout)
      counts from zero on the new host.

    Either way, a request that runs past its own limit times out, and the host is told to stop it. The longer
    wait changes nothing else: a newer request with the same `coalesceKey` still cancels a long ledger at once, and the
    surface that starts one must show indeterminate progress while it runs, and while another ledger waits behind it
    (rulings 7 and 10; transits §12 item 10).
    A host that exits unexpectedly is restarted (A at once, unless it crashed three times within 60 s, then on demand;
    B on demand) and its unanswered requests are sent again, once: a request in flight during a second crash answers
    `ENGINE_UNAVAILABLE`. An engine is never stopped from inside its process (terminating a thread during a native
    Swiss Ephemeris call aborts the process): when a cancelled job of host B has not stopped 1 s later the host
    reports `stuck`, and when a host sends no message at all within 1 s after one of its requests timed out (host A,
    whose only thread is still in that calculation), main kills and restarts it; the requests it held are sent to the
    new one, without counting as a replay. On
    `will-quit`, and on `quit` (which `app.exit()` emits alone: smoke runs, the fatal start-up path), main shuts both
    hosts down for good, so Electron stopping them at quit is not taken for a crash and nothing is forked again. A
    host's stdout and stderr reach main's log, prefixed `[engine-host:<role>]`; `ipc.ts` logs `TIMEOUT` and
    `ENGINE_UNAVAILABLE` as errors and `CANCELLED` not at all.
  - Main's share of a request: validate, post, decode one payload (`v8.deserialize`), hand the value to IPC (which
    Electron serialises on the main thread again, with V8's ValueSerializer). For a ~330 KB `ChartResult` that is
    about 1.0 ms and 0.6 ms; the decoded value is garbage once Electron has serialised it, and when V8's
    young-generation GC (a scavenge) lands in the decode (every 20–30 charts) it adds 1.3–3.8 ms to that task, so
    main's longest self-caused stall during a run of charts is 4.4–6.6 ms; and when the old generation fills with
    decoded results (sooner after an 80-year ledger), a mark-compact stops main for 8.7–11.5 ms (main's V8 heap holds
    only 40–90 MB). Both are around or over the plan's 5 ms budget. The work grows with the result: an 80-year transit
    ledger (~4.7 MB) costs main about 15 ms to decode and about 10 ms to serialise, over the budget. None of this is
    the host's to remove: only a MessagePort from the hosts to the renderer (plan-final R27, "Later") or,
    for the ledger, a paged `TransitLedger` takes results off main; both are INT/C2 decisions, and the bench fails
    until one is made. Main never loads the engine: `out/main/index.js` requires the protocol chunk and the settings
    code its validation uses, not the engine chunk (`sweph`); the in-process host is a dynamic import
    (`src/engine-host/inProcess.ts`).
  - Measured by `npm run bench:host` (`scripts/bench-host.mjs`, against the built app): latency per channel (host
    latency split into engine time and host overhead), clone cost, main's work per request (its decode plus its IPC
    serialisation, ≤ 5 ms), main-thread blocking per phase (≤ 5 ms), an 80-year ledger, a 60 Hz scrub, cancellation,
    a killed host, memory, main never loading `sweph`, host B's idle exit, and a control run with the engine on main
    (`JYOTISH_ENGINE_HOST=in-process`). Blocking is judged on every run by the stalls main causes itself: a 1 ms timer
    chain on main reads main's own CPU time (`process.threadCpuUsage`), so time main waits for a core on a busy machine
    is not counted, and the control run checks that the instrument sees the engine's calls when they run on main; GC
    pauses on main are reported with it. `monitorEventLoopDelay` (the plan's instrument, which also counts the
    scheduler's stalls) is judged when the idle floor is ≤ 5 ms and printed otherwise. The bench fails on the D36
    budget (host A p95 ≤ 35 ms for the natal chart with sensitivity, ≤ 15 ms without) and on any other check; nothing
    is waived, and the summary names every failed check. `--via-host` runs the app once with each host, rotating four
    settings profiles (ayanāṃśa, node, topocentric, true-solar daśā year) across consecutive requests on both hosts,
    and requires every Result to be byte-identical.
  - **In-process** (`src/engine-host/inProcess.ts`; vitest, and the diagnostic `JYOTISH_ENGINE_HOST=in-process`): the
    engine on the calling thread; it answers every request (no queue, coalescing or timeout). `JYOTISH_HOST_METRICS=1`
    prints either host's timing to stdout (`[engine-host:metrics] {json}`: `HostMetricEvent`, `InProcessMetricEvent`).
  - Build and packaging: `electron.vite.config.ts` gives the main build three entries (`index`, `engine-host/index`,
    `engine-host/engine-thread`); modules they share go to `out/main/chunks/` (a host's supervisor loads the protocol
    chunk; the engine chunk, with `sweph`, is required by host B's engine thread, by host A's inline-executor chunk,
    which a host loads only in role A, and by the in-process host's chunk, which main loads only on that path). In the packaged app they are read from `app.asar` (utility processes
    and worker threads load from asar) and `sweph` from `app.asar.unpacked` (`asarUnpack`).
- **Not created** (SCOPE "Deferred": no stubs, channels or settings; checked against `src/` and `resources/` on
  2026-12-07):
  - the `eclipses`, `returns` and `varshaphal` channels, the `events.ts`, `returns.ts` and `varshaphal.ts` modules, and
    the `solEclipseWhenGlob`, `solEclipseWhenLoc`, `lunEclipseWhen`, `lunEclipseWhenLoc` wrappers (E13b, varshaphal);
  - `solarCalendar.ts` (E6c, regional solar calendars);
  - the `getZoneRules` channel and a pinned tzdb (E4a): zone rules come from the runtime ICU data (`zoneRulesFor`
    gives `source: 'runtime-icu'`; Engine seams below);
  - the `equationOfTime` wrapper (LAT input is on the Later list, R25);
  - Julian-calendar input (`timeInput.ts` has no seam for it) and ephemeris files before 1800 (`resources/ephe` holds
    only `sepl_18`, `semo_18` and `seas_18`, which cover 1800 to 2400);
  - KP sub-lords (the KP preset sets only the Krishnamurti ayanāṃśa and Placidus cusps, astro-core §5.3; the epoch-0
    display key `table.showKpSubLord` stays in stored settings and the Settings view hides it, plan-final S8), graha
    ārūḍhas, Nabhāsa yogas (`core@2`), and report, PDF and print export.

  Whoever revives one of these packages adds its wrapper to `ephemeris.ts` through E5 and its channel through INT.

## Gazetteer

Offline place search and nearest places (plan E16, D4). Code: `src/main/places.ts` (`PlaceIndex`, pure), handlers in
`src/main/handlers/places.ts`, validation in `src/main/validate/places.ts`, types in `src/shared/types/place.ts`; tests
in `test/integration/main-places.test.ts`.

- **Data.** `resources/geo/places.json` is built by `node scripts/build-geo.mjs` from the GeoNames dumps beside it
  (`cities15000.txt`, `admin1CodesASCII.txt`, `countryInfo.txt`; CC BY 4.0, credited in Help) and the curated table
  `scripts/geo-aliases.json`. The build prints the SHA-256 of each input, and asks the app's own search
  (`src/main/places.ts`, loaded through TypeScript's `transpileModule`) wherever it needs to know what a query finds;
  the tests rebuild in a scratch directory and require the committed file to match byte for byte. 34,267 places,
  5.44 MB; loaded lazily in main (about 0.1 s) and warmed up at startup. A row holds the GeoNames id, names, admin1 and
  country names, coordinates, IANA zone, population and elevation, plus optional `ca` (curated aliases), `al`
  (GeoNames alternate names) and `ds` (district flag). Build of 2026-12-07: 70 curated aliases on 59 places; 2,356
  GeoNames alternate names on 1,443 places.
- **Curated table.** The historical, colonial-era, current official and frequent variant names that must work
  (Bombay, Bambai, Madras, Calcutta, Poona, Bangalore, Allahabad, Benares, Benaras, Kotah, Chittor, Berhampore, Dacca,
  Chhatrapati Sambhajinagar, …), each with its GeoNames id, the record's primary name and country code (the build fails
  if any drifts) and a cited source; the build also runs each through the noise rules below. `exclude` takes a
  GeoNames alternate name off one record (31, each cited): 11 names of another place ("Berhampore" off Brahmapur,
  Odisha; "Rajnagar" off Sylhet; …) and 20 spellings of a primary name that other records bear too, listed by GeoNames
  on one of them only ("Hiderabad" and "Haydarabad" on Hyderabad, Sindh; "Chetpet" on one of two Chetputs, Tamil
  Nadu): kept, such a spelling would override the order the search gives that name's places; excluded, they rank as
  the name does. The tests fail when a kept spelling overrides it, unless it is the place's own name rather than a
  spelling of the shared one ("Kheragarh", the Agra-district town GeoNames calls Khairāgarh, before Khairagarh,
  Chhattisgarh). The build fails when a record no longer lists an excluded name. `districts` lists GeoNames populated
  places that name an area inside a larger city (Victoria, Hong Kong), which rank after other places of the same name.
- **GeoNames alternate names.** Column 4, kept only for IN, PK, BD, NP, LK, MM and BT (D4), in four steps:
  1. noise: dropped unless Latin-script, capitalised, 4+ characters, at most 3 words, single-spaced, not an all-capitals
     code, not a "Name - translit" pair and ASCII once folded; dropped as transliterations: Russian / Polish "dz"
     anywhere ("Godzhra"), consonant + "kh" at the start or end of a word ("Bkhopal", "Deogarkh"), Greek "nk" / "nt"
     at the start of a word, Baltic endings on the place's own name ("Bhopalas"), and consonant + "kh" inside a word
     when reading "kh" as "h" gives the place's own name ("Ludkhijana"); dropped as descriptions: an administrative
     word ("Lakshmipur Zila", "Huyen Bhola"), a trailing country name ("Hyderabad i Pakistan") or a multi-word region
     ("Indore Madhya Pradesh"). The build fails if a transliteration or description pattern matches the primary name
     of any South Asian place (it keeps the patterns from catching real names such as "Satkhira");
  2. the curated `exclude` list;
  3. a spelling held by several places is kept for all of them only when it is also a curated alias (which then
     outranks the GeoNames holders: "Kotah" gives Kota, then Quetta) or when the holders share a primary name
     (Hyderabad, Telangana and Sindh). Any other shared spelling must be decided in `geo-aliases.json`: `exclude`
     takes it off some holders, or `shared`, listing exactly its holders, drops it from all of them (20 spellings,
     44 entries; "Jaypur", listed on Jeypore and Jaipur, still gives Jaipur by its own name; each note names the
     holders the search still gives among its first ten results, and the tests check them). The build fails on an
     undecided shared spelling, listing its holders and which of them the search finds by their own names, and
     on a `shared` entry whose holders have changed;
  4. redundant: dropped only when the search over every place, without the spelling, already gives its place first
     (for a spelling held by several places of one name: one of them; it is then dropped from all). A spelling that
     finds its place only behind others, through a partial or fuzzy match, is kept, because the fuzzy tier runs only
     when tiers 0–3 leave room and ranks last: "Faizabad" gave Faridabad, then Hafizabad, Pakistan, before Fyzābād;
     "Thana" gave Thanatpin, Myanmar, with Thāne (1.8 M) not among the first ten; "Deli" and "Daka" left Delhi and
     Dhaka out. The tests check every dropped spelling against the real search over the whole database.
  Build of 2026-12-07 removed: format 17,486, transliteration 665, descriptive word 38, qualifier 2, excluded 31,
  shared 44, redundant 1,763 (1,757 spellings); it kept 504 spellings that the search finds without them, but behind
  another place. Language-tagged and historic-flagged names need the per-country `alternatenames` dumps, which are
  not bundled (owner request).
- **Search tiers.** The query is folded (case, diacritics, spaces); text after a comma must prefix-match the region,
  country name or country code. Tiers: 0 exact, 1 prefix, 2 word prefix, 3 substring (3+ characters), 4 fuzzy prefix
  (OSA distance ≤ 1 for 4–7 characters, ≤ 2 for 8+; primary names only, and only computed when tiers 0–3 leave fewer
  hits than the limit; a key is skipped early when none of its first budget+1 letters occurs among the query's first
  budget+1, a necessary condition the tests check against the full distance). Curated aliases take part in tiers 0–3;
  GeoNames alternate names in tier 0 only.
- **Ranking within a tier.** (1) Key kind: primary names first; a curated alias joins them only when its place is at
  least 10× as populous as the largest of them, otherwise it follows them ("Calcutta": Kolkata, 4.6 M, before
  Calcutta, South Africa, 36 k; "Bijapur": Vijayapura, Karnataka, before Bījāpur, Chhattisgarh); a GeoNames alternate
  name follows both ("New Delhi" stays New Delhi, though GeoNames lists it as an alternate name of Delhi; "Kotah": Kota
  by its curated alias before Quetta by its GeoNames one). (2) Districts last. (3) In tiers 1–4 only, population ×5 for
  a South Asian place, so "chen" gives Chennai before Chengdu (whose GeoNames figure is the prefecture's) while a
  foreign place 5× as populous still leads; tier 0 ranks a complete name's holders by population alone ("Nazareth":
  Israel's before Tamil Nadu's). (4) Population, name, GeoNames id.
- **Regional preference, measured** (factor 5 against 1, build of 2026-12-07). The 28,783 distinct full names of
  places outside South Asia: no top result changes (when the factor also applied in tier 0 it changed 9: Nazareth,
  Israel; Mansa, Zambia; Banga, Philippines; Lar, Iran; Kandi, Benin; Nawa, Syria; Kulu, Turkey; Adra, Spain; Maghar,
  Israel; the tests pin them). 3-, 4- and 5-letter prefixes of places outside South Asia with 100,000+ people: 11.1 % (204 of
  1,833), 4.2 % (154 of 3,632) and 1.3 % (54 of 4,292) change their top result, to a South Asian place ("che":
  Chennai, not Chengdu; "mat": Mathura, not Matola; "mark": Mārkāpur, not Markham).
- **Results.** `search` returns `PlaceHit` = `Place` (`countryCode`, `admin1`, `geonameId`) plus display annotations
  that are never stored: `country`, `population`, `altName` (the first curated alias), `matchedAlias` (the alias the
  query matched). The stored-place validator keeps only `name`, `lat`, `lon`, `elevation`, `tz`, `countryCode`,
  `admin1`, `geonameId`. `Place` still declares the four annotations as optional (transitional) until the renderer
  and `api.ts` move to `PlaceHit` (requests to C2/INT and I2).
- **Nearest places.** `nearestPlaces(lat, lon, k ≤ 20)` returns `{ place: PlaceHit, distanceKm, tz }`, nearest first
  (ties: the more populous). A 1° × 1° grid; the search doubles a spherical cap from 25 km until it holds k places
  (bounding cells by the cap's latitude band and longitude half-width, the whole circle at a pole), so the answer
  equals a full scan. Great-circle distance by haversine on the IUGG mean radius 6371.0088 km. The intake's zone
  plausibility check (plan I1/I2) reads it.
- **Budget.** Search p95 ≤ 20 ms over 3-character, 6-character and full-name queries. Measured 2026-12-07 on an
  Apple M3 Pro (11 cores) at load average 8.8–9.3, 300 queries × 5 rounds × 3 runs: p50 2.5–3.3 ms, p95 per round
  4.5–9.2 ms (best round 4.5–4.7 ms), slowest single query per round 5.5–21.8 ms. The test asserts the best p95 of
  five rounds, so one round slowed by other processes does not fail it. Nearest places p95 about 1 ms. The GeoNames
  `cities1000` small-town set is not bundled: it needs a download, and stays on the Later list until its size
  (≤ 10 MB) and latency budgets are measured.

## Storage

The chart library (plan E1 Phase 1; GOALS "Boundary"). Code: `src/main/storage.ts` (`ChartStore`, pure Node, the
reference for every rule below), `src/main/vault.ts` (Electron: the Keychain cipher, relaunch, quit, the backup
dialogs, the startup notice, `openVault`), `src/main/backup.ts` (backup format), `src/main/handlers/storage.ts`,
`src/main/validate/storage.ts`, types in `src/shared/types/storage.ts`. Tests: `test/integration/main-storage.test.ts`
(format, versions, provenance), `main-storage-encryption.test.ts` (vault states, maintenance writes, notice texts),
`main-export.test.ts` (backups), `main-vault.test.ts` (Electron side, pins, channels), `main-vault-notice.test.ts`.

- **Folder** (`userData/charts`). `<uuid>.json`: one chart each (`SavedChartFile`, `schemaVersion: 1`), written
  atomically and durably (a temp file, mode 0600, flushed with `FileHandle.sync`, which libuv turns into F_FULLFSYNC on
  macOS, then renamed over the old file: a crash or a power loss leaves the old file or the new one, whole); results
  are never stored. `.keycheck.json`: the key check. `.versions/<id>/<time>.json`: the file each overwrite or restore
  replaced, byte for byte, newest 5 kept (`.versions/.keycheck/` for a replaced key check). `unreadable-<time>/`:
  charts moved aside by `newLibrary` (or by an import into a `keyMismatch` library), kept, and reported by every
  `libraryStatus` as `aside`. Dot files and non-`.json` names are never charts.
- **Encryption at rest.** Every chart is an envelope `{ jyotishEncrypted: 1, alg: "electron-safeStorage", kid, data }`
  holding the chart JSON encrypted with Electron `safeStorage` (async API), whose key is the macOS Keychain item
  "jyotish Safe Storage" (`<app name> Safe Storage`; `package.json` is named `jyotish` with no `productName`, and no
  builder `extraMetadata` renames it: `main-vault.test.ts` pins both, because a rename orphans every library key).
  `kid` names the library key; the key check is an envelope of `jyotish-keycheck:<kid>`. Envelopes written before key
  ids have no `kid`. Jyotish never writes a chart unencrypted: without a Keychain, saving is off (`allowPlaintext`
  exists for tests only).
- **Damaged or another key.** In an `unlocked` library an envelope that does not open is classed by its `kid`: the
  library's, or that of an envelope that opened in the same scan, is damaged (`invalid`, "Damaged: it does not decrypt
  with the library key."); another `kid` is `keyMismatch`; no `kid` is `invalid`, "Does not open with the library key:
  damaged, or encrypted with another key." (nothing on disk tells the two apart, and the class never depends on which
  neighbours still lack a `kid`). Only `keyMismatch` files are ever moved aside.
- **Vault states** (`VaultState`), decided on every scan: `unlocked` (the key opens the key check or a chart, or nothing
  is encrypted yet); `accessDenied` (macOS did not give the key now: Deny in the Keychain prompt, a locked Keychain,
  or a failed encrypt/decrypt round trip, the canary); `keyMismatch` (a working key that opens neither the key check
  nor any chart; never concluded without a working canary); `unavailable` (no Keychain). Only `vault.ts` classifies
  safeStorage rejections: "temporarily unavailable" is temporary (`accessDenied`), anything else permanent; the
  Electron 45.6.1 strings are pinned against the framework binary. Envelopes and a key check of another `alg` (a newer
  version) are reported as unreadable, never lock, and are never replaced or moved.
- **Keychain prompt after an update.** The ad-hoc signature changes with every build, so macOS asks again for the
  Keychain item. "Always Allow" opens the library. "Deny" gives `accessDenied`: every chart is listed as locked in
  `libraryStatus` and in the startup notice, saving is off, nothing is moved, and "Quit and Reopen" (`vaultAction`
  `retry`, a relaunch: Chromium keeps a failed key lookup for the life of the process) asks again. No path shows an
  empty library while chart files exist: `listCharts` returns what it can read, `libraryStatus` lists every other file.
- **Writes are recoverable.** `save` writes only while `unlocked` (else `VAULT_LOCKED`, nothing written; the store scans
  again before every save, so moving the blocking files out turns saving back on without a restart). An overwrite keeps
  the replaced file in `.versions` (`ChartStore.versions` / `restoreVersion`; the IPC channels are an INT request:
  `src/shared/api.ts` is frozen). An overwrite, a restore and a key check written again each copy the file they replace
  first and rotate old versions out only after the new file is written; a write that fails (a full disk, a read-only
  folder) removes its copy again, so the file and every kept version stay as they were however often it is retried.
  `deleteChart` moves the file and its versions to the OS trash. Writes the store makes on its own (plaintext charts
  from before encryption, envelopes safeStorage asks to re-encrypt) encrypt the original text byte for byte (a settings
  snapshot is never rewritten, D21), replace the file only after the new envelope has been decrypted again and gave that
  text back, keep the file's modification time, skip a file that changed since it was read, and happen only while
  `unlocked`, after the key check is written. They keep no copy of the replaced file (for a plaintext chart that copy
  would be plaintext beside the envelopes); the durable write above covers a power loss. Unreadable chart files are
  never modified or deleted.
- **`libraryStatus`** (D32; `listCharts` keeps its shape): `{ vault, unreadable: [{ id, reason, message }], folder,
  aside? }`, `reason` `accessDenied | keyMismatch | invalid`, sorted by id; `aside` (only when there is one):
  `[{ folder, charts, movedAtIso }]`, the `unreadable-<time>/` folders that hold charts, newest first, so an empty
  library can say where its earlier charts are kept. **`vaultAction`**: `retry` (relaunch), `quit`,
  `newLibrary` (moves the `keyMismatch` charts, their versions and a key check that does not open into
  `unreadable-<time>/`, writes a new key check, returns the status with `movedTo`; refused while the key is not
  available).
- **Backups** (D31). `exportLibrary` writes every readable chart, as stored, to a file the user chooses: with a
  passphrase, scrypt (N = 2^17, r = 8, p = 1, `maxmem` 256 MiB, async; passphrase NFC-normalised) + AES-256-GCM
  (`.jyotishbak`); without one, indented JSON, only after a warning the user confirms. Reading accepts N ∈ [2^14, 2^17],
  r ≤ 8, p ≤ 4. Export and import share one size limit, `BACKUP_MAX_BYTES` = 250 MB (about 22,000 charts unencrypted,
  32,000 encrypted; below V8's longest string, 536,870,888 characters, since import reads the file as one string):
  export encodes first and refuses a larger backup before any dialog, so it never writes a backup import would refuse. `importLibrary` validates every chart; an identical chart is skipped, a different one with an existing
  id is kept under a new id, nothing is overwritten; an encrypted backup answers `passphrase: "required" | "wrong"` and
  the next call with a passphrase reuses the chosen file (10 minutes). Into a `keyMismatch` library it first moves the
  unreadable charts aside (`movedTo`), once the backup has opened.
- **Provenance** (plan E1 item 6). `load` returns unknown top-level keys in `extensions` (written back unchanged on
  overwrite), the stored settings snapshot in `rawSettings` when the tolerant upgrade changed it, and
  `settingsIssues` (`invalid | unknown | missing`, D37: removals declared by an epoch step are silent), derived
  structurally from the schema (no message matching). Summaries carry `hasNotes`, `notesSnippet` (≤ 80 graphemes) and
  `tags`; `saveChart` stores an optional `fingerprint` (plan E17), dropped on an overwrite without one.
- **Startup notice** (H4 reworded, D33): `openVault` starts one scan on its own (it never delays the library). If files
  are hidden or saving is off, one notice names the state, every unreadable file (sorted, 20 names, then "and N more"),
  what to do and the folder: a native modal attached to the main window once shown ("Quit and Reopen" / "Continue"
  while the key is not available, else "OK"), or one stdout line under `JYOTISH_SMOKE` / `JYOTISH_E2E`. The in-app
  notice reads the same through `libraryStatus` (U7b); D33 retires the modal once that ships. The `save` error is short
  and refers to this notice.
- **Deferred: Phase 2** (a data-encryption key wrapped by the Keychain key, and a recovery key): not built. A library
  written by it would carry another `alg` and is reported, never damaged, by this version.

## Engine seams

- **Time zones** (`src/shared/tz`): `zoneOffsetMinutes`, `isValidZone`, `zoneAbbreviation` (null), `tzdbVersion`,
  `zoneRulesFor` (`{ source: 'runtime-icu', version }`). The engine (`time/zone.ts`) and `format.ts`
  (`jdUtToWallParts`) read zone rules only through it, so E4a can replace the runtime ICU data with a pinned tzdb in one
  place. Behaviour-neutral: `test/core/tz-seam.test.ts` checks it against luxon to the bit.
- **Time input** (`resolveChartTime` in `chart.ts`, used by `computeChart` and by the `resolveTime` channel): the first
  of `resolveUnknownTime` (`unknownTime.ts`, E15), `resolveTimeInput` (`timeInput.ts`, E4c) and `resolveTime` (the civil
  clock, `time/resolve.ts`, E4b) that applies resolves the birth moment. The two seams return a full `TimeResolution`
  (or null to pass), not a rewritten input: `LocalDateTime` holds whole seconds, so rewriting an ishtakāla or
  sunrise-anchored moment (a fractional vighaṭī; one vighaṭī is 24 s) as a clock input would round it. All three have
  landed: `timeKnown: false` resolves to the working moment of the birth date (unknown-time UT-4), `timeMode:
  'ishtakala'` to sunrise + ghaṭīs + vighaṭīs (astro-core §4.1.1), and a `pinnedResolution` (reuse of a recorded
  resolution) applies the saved offset (astro-core §4.7 ZR-4). An ishtakāla input that reaches `resolveTime` directly
  is `INVALID_INPUT`.
- **Vedic day** (`vedicDayAt` in `vedicDay.ts`, E5): returns the `@shared/types` `VedicDay` contract (astro-core
  §6.4.3): `sunrise`, `sunset` and `nextSunrise` (null when that event does not exist; `sunrise` null when the instant
  lies in no Vedic day), `vara` `{ index, lord }` whenever the sunrise exists, `dayNight` (`'day'`, `'night'` or null),
  `flags` (`dayParts`: the sunset exists before the day's end; `ishta`: the sunrise exists; `night`: the sunset and the
  next sunrise exist) and `missing` (`['sunrise']` for no day, else the null members of sunset and next sunrise, in
  that order). It is the only polar predicate. `ChartContext.day` is this value; `shadbala.ts` (its only sunrise
  source, strength §B3.0), `jaimini.ts` (special lagnas, upagrahas), `panchangaPeriods.ts`, `timeInput.ts`,
  `sensitivity.ts` and `unknownTime.ts` read it. `test/core/vedic-day-seam.test.ts` checks the seam over a year at
  Ujjain and Tromsø.
- **ChartContext** (`chart.ts`): after the base chart is computed, one context (input, settings, `opts` with defaults,
  time resolution, JD UT / TT, observer, bodies, lagna, longitudes, houses, the Vedic day, warnings) is passed to every
  seam in a fixed order (`applySeams`): unknown time first (every later seam may read `chart.unknownTime`), then
  natures, functional, yogas, kuja, points, argala, deeptadi and sensitivity, and the unknown-time `indeterminate` keys
  last. A seam returns its section, or `undefined` when it computed none (only defined sections are attached).
  Packages fill their seam module; only E15 edits `chart.ts`.

## Cross-check canonical dump (shared contract between TS engine and Python oracle)

Input case (JSON): `{ "id": str, "jd_ut": float, "lat": float, "lon": float, "alt": float, "tz_offset_hours": float,
"delta_t": float }` (time zone already resolved — the oracle does not do tz lookup; tz is tested separately).

- `delta_t`: ΔT in **days** at `jd_ut` from the app's SE build (sweph 2.10.04), = `sweDeltaTSeconds(jd_ut)/86400`.
  `oracle/gen_cases.py` gets it by running `node scripts/deltat.mjs`. It locates the edge-case boundaries with
  the same ΔT, so the ±1 ms edge offsets stay on the intended side.
- Both runners fix SE's ΔT to `delta_t` for the whole case with `swe_set_delta_t_userdef`, and restore
  `SE_DELTAT_AUTOMATIC` afterwards. The TS side uses `withUserDeltaT` in `test/integration/dump-runner.ts`;
  `oracle/dump.py` does the same. This is a **cross-check-only** step and the app path never calls it.
  - Why: pyswisseph 2.10.03 and sweph 2.10.04 have different ΔT tables, which moves the Moon by up to 1.5e-4°.
    That is library-version noise, not rule logic. With the same ΔT, both SE builds return bit-identical
    `calc_ut`, `houses_ex`, `get_ayanamsa_ex_ut` and `rise_trans` results for identical arguments.
  - All quantities of a case, including sunrises and end times days away, use the case's constant ΔT. The physical
    error is the ΔT drift over that span, < 0.1 s over 30 days. Measured against the app's own ΔT model: birth-instant
    quantities are bit-identical; others differ by ≤ 2.2e-8° / 6e-8 d.
  - A case file without `delta_t` is rejected by both runners. `oracle/dump.py` writes `{id, error}` for that
    case, and `scripts/dump-ts.mjs` fails.
- Sunrise, sunset and next sunrise follow the canonical search of astro-core §6.2 Review log change 7, in both
  implementations (`src/engine/ephemeris.ts` and `oracle/py/sunwin.py`). Every SE sunrise search starts at
  `A(n) = (n − 0.75) − lon/360` (18:00 LMT before day n), so a sunrise does not depend on the query instant.
  With the same ΔT, the two sides get identical sunrise instants. This removes the ~0.01–0.17 s `rise_trans`
  start noise that otherwise moves Gulika/Mandi and the special lagnas by up to 1e-3°.

Pipeline: `python -I oracle/gen_cases.py N cases.json --seed S` → `node scripts/dump-ts.mjs cases.json ts.json` and
`python -I oracle/dump.py cases.json py.json` → `python -I oracle/compare.py py.json ts.json [--stats]
[--require-match-pairs]` (the gate passes both flags). Cases are matched by `id`; an id that occurs more than once in
either dump is a mismatch (key `<id>`), because matching by id would compare only one of its entries.

Match sidecar (compatibility §8.3): when the case file holds at least two plain cases (objects with a string `id` and no
`dump_settings`), each runner also writes the `MatchResult`s of every §8.2 pair (`oracle/variants/match-pairs.json`) and
then of one random pair per plain case to `x.match.json` beside its dump `x.json`; an empty leg writes none and removes
a stale one. `compare.py` compares the two sidecars after the dumps by the §8.2 rule (every field exact, floats at 1e-9,
a warning's `message` not compared) and prints `match pairs: N pairs, M mismatches`. Any pair mismatch, an `error`
entry, an entry with neither an `error` nor a computed result (a `match` object with a numeric `total`; key `<entry>`:
two such entries compare equal, so a leg of them would compare nothing), a missing pair, a repeated pair id or a
sidecar on one side only (even an empty one) is a mismatch (exit 1); a sidecar entry that is not a JSON object, has no
string `id` or has a `match.warnings` that is not a list of objects, and a dump entry that is not a JSON object or has
no string or integer `id`, are input errors (exit 2). An empty leg (neither sidecar, or two without a pair) leaves the
verdict to the dumps, except under `--require-match-pairs`, the gate's flag, where it is a mismatch too, and so are two
dumps without a case (key `<cases>`): the gate's generated cases are plain, so its leg can never be empty unless a
runner stopped writing it (compatibility §8.3 "Comparison"). Under the same flag a dump case that holds no key but
`id` and `error` is a mismatch (key `<case>`, once per case and side), since two such cases compare equal and nothing
would be compared, and so is a top-level section that is null in the same case on both sides (key `<section>`, once
per section, case and side): a section that raises is written as null, so two runners that raised on the same case,
in one case or in all, would compare null against null there and compare nothing. No section of the gate's cases is
null by its contract: they lie at latitudes −60° to 66° (`oracle/gen_cases.py`), and the one top-level section a
contract can null, `shadbala`, is null only on a Vedic day without a usable sunrise (strength §B3.0), which the default
sunrise never gives there. A section null on one side only is a "null vs value" mismatch with or without the flag. A
malformed command line (an
unknown or repeated option, `--examples` without a non-negative integer, `--json` without a value, not two dump paths)
prints the reason and the usage line and exits 2.

Output (JSON object, all longitudes sidereal degrees [0,360), default settings):
```
ayanamsa: float
bodies: { Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke: { lon, lat, speed, retro: bool } }, As: { lon }
vargas: { "D1"|"D2"|...: { Su..Ke, As: sign_index 0..11 } }
nakshatra: { Su..Ke, As: { index 0..26, pada 1..4 } }
vimshottari: [ { lord, start_jd, end_jd, sub: [ { lord, start_jd, end_jd } ] } ]   (2 levels in dump; 5 levels tested separately)
panchanga: { sunrise_jd, sunset_jd, next_sunrise_jd, vara 0..6, tithi 1..30, tithi_end_jd, nakshatra 0..26, nakshatra_end_jd, yoga 0..26, yoga_end_jd, karana 0..59, karana_end_jd }
ashtakavarga: { bav: { Su..Sa: [12 ints] }, sav: [12 ints] }
shadbala: { Su..Sa: { sthana, dig, kala, cheshta, naisargika, drik, total_rupas } }
karakas: { AK, AmK, BK, MK, PiK, GK, DK }   (planet codes)
arudhas: { A1..A12: sign_index }
special_lagnas: { hora, ghati, bhava: lon }
upagrahas: { gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu: lon }
```
Tolerances (contract, enforced by `oracle/compare.py`): longitudes, ayanamsa, body latitude and speed 1e-6°
(implementations sharing SE and ΔT); JD times 1e-5 day (~1 s); shadbala 0.01 virupa (`total_rupas` 0.01/60 rupa);
any other float 1e-9; integers, booleans, strings and nulls exact. With ΔT and sunrise searches aligned, every SE-derived quantity is
expected to agree far inside these bounds. The 500-case run (seed 7, 2026-12-06) had max |diff| 0 for bodies, sunrises,
end times and dashas, and ≤ 1.2e-13 elsewhere. So any diff above tolerance is a rule-logic difference. Do not
loosen a tolerance to absorb one.

### Extension registry

Every top-level key after `dashas-ext` is an extension section owned by one unit. Both sides emit every key, in this
order. Every unit's package has filled its section; a section is `null` for a case only where its unit's contract
says so, or when it raises (one stderr line, below):

| Key | TypeScript (`src/engine/dumpExt/`) | Oracle (`oracle/py/`) | Owner |
|---|---|---|---|
| `time-ext` | `time.ts` `timeExtDump` | `timeinput.time_ext` | E4c |
| `sky-ext` | `sky.ts` `skyExtDump` | `sunwin.sky_ext` | E5 |
| `panchanga2-ext` | `panchangaPeriods.ts` `panchanga2ExtDump` | `panchanga_periods.panchanga2_ext` | E6b |
| `graha-ext` | `graha.ts` `grahaExtDump` | `dignity.graha_ext` | E7a |
| `avastha-ext` | `avastha.ts` `avasthaExtDump` | `avastha.avastha_ext` | E7c |
| `jaimini2-ext` | `jaimini.ts` `jaimini2ExtDump` | `jaimini.jaimini2_ext` | E8 |
| `points-ext` | `points.ts` `pointsExtDump` | `points.points_ext` | E9 |
| `functional-ext` | `functional.ts` `functionalExtDump` | `functional.functional_ext` | E10a |
| `yogas-ext` | `yogas.ts` `yogasExtDump` | `yogas.yogas_ext` | E10b |
| `matching-ext` | `matching.ts` `matchingExtDump` | `matching.matching_ext` | E11 |
| `sensitivity-ext` | `sensitivity.ts` `sensitivityExtDump` | `sensitivity.sensitivity_ext` | E12 |
| `transits-ext` | `transits.ts` `transitsExtDump` | `transits.transits_ext` | E13a |
| `unknown-ext` | `unknownTime.ts` `unknownExtDump` | `unknown_time.unknown_ext` | E15 |
| `panchanga-birth-ext` | `panchangaBirth.ts` `panchangaBirthExtDump` | `panchanga_ext.panchanga_birth_ext` | E6a (panchanga §8.4) |
| `series-ext` | `series.ts` `seriesExtDump` | `series.series_ext` | IR-SKY (GO4 + SU2, PA1; IR-SKY §8) |
| `panchanga-cycle-ext` | `panchangaCycle.ts` `panchangaCycleExtDump` | `panchanga_cycle.panchanga_cycle_ext` | IR-PA (PA2 + PA4, PA5; IR-PA §8) |
| `calendar-year-ext` | `calendarYear.ts` `calendarYearExtDump` | `calendar_year.calendar_year_ext` | IR-PA3 (PA3; IR-PA3 §6) |
| `transit-spans-ext` | `transitSpans.ts` `transitSpansExtDump` | `transit_spans.transit_spans_ext` | IR-GO (GO1, GO2, GO3, GO5; IR-GO §8) |
| `synodic-ext` | `synodic.ts` `synodicExtDump` | `synodic.synodic_ext` | IR-SU (SU1; IR-SU §8.1) |
| `bhavesha-ext` | `bhavesha.ts` `bhaveshaExtDump` | `bhavesha.bhavesha_ext` | IR-OV (OV1 + OV2; IR-OV §7) |
| `bhava-links-ext` | `bhavaLinks.ts` `bhavaLinksExtDump` | `bhava_links.bhava_links_ext` | IR-DA (DA1; IR-DA §7.1) |
| `dasha-window-ext` | `dashaWindow.ts` `dashaWindowExtDump` | `dasha_window.dasha_window_ext` | IR-DA (DA2, DA3; IR-DA §7.2) |
| `sensitivity-window-ext` | `sensitivityWindow.ts` `sensitivityWindowExtDump` | `sensitivity.sensitivity_window_ext` | IR-BT (BT1, BT2, VA1, VA2; BT5 unit-tested on both sides, IR-BT §9, §12 Q7) |
| `karaka-stability-ext` | `karakaStability.ts` `karakaStabilityExtDump` | `karaka_stability.karaka_stability_ext` | IR-JA (JA1–JA4; IR-JA §8) |
| `av-trace-ext` | `avTrace.ts` `avTraceExtDump` | `strength.av_trace_ext` | IR-AV (AV1–AV4, IR-AV §9; AV6 compared by `unknown-ext`, §12 Q10) |

- TypeScript: `DUMP_EXT` in `dumpExt/index.ts` (the order) maps each key to `(ctx: DumpExtContext) => section | null`,
  with `ctx = { id, chart, dumpSettings, case }`. A section that throws becomes `null` with one stderr line.
- Python: `oracle/py/dump_registry.py` (`EXTERNAL`, `EXT_KEYS`, `KEY_ORDER`). `oracle/dump.py` imports each function
  defensively: a missing module or function, or one that raises, gives `null` and a stderr note.
- `test/integration/dump.test.ts` and `oracle/tests/test_dump_registry.py` check that both registries hold the same keys
  in the same order.
- `panchanga-birth-ext` (registered 2026-12-08, after `unknown-ext`) is the birth panchanga of panchanga §8.4. The
  gate's generated cases are at default settings, where neither of its notes is emitted (`notes: []`; panchanga §2.5.5
  "When", §8.2), so the gate compares their absence only. Their texts (`PANCHANGA_CALENDAR_AYANAMSA`,
  `PANCHANGA_TOPOCENTRIC_DIFFERS`) are compared by the variant sweep `oracle/variants/panchanga.json`, which names the
  section (its seven calendar-ayanamsa, USER, topocentric and ayana/ṛtu-system patches). The oracle declares the
  calendar-ayanamsa, USER, topocentric, ayana/ṛtu-system and karaṇa-order leaves for it, not `core.ayanamsa.mode`, so
  a chart-ayanamsa patch nulls it on the oracle side.
- The eleven keys from `series-ext` to `av-trace-ext` are the instrument port's (INSTRUMENTS-PORT §5.3; registered by
  IC, `docs/spec/redesign/IC.md` §13, each filled by the IR package in the last column). A key whose unit has not landed
  is left out of the dump on both sides rather than written `null` (IC §13 "Omitted until landed"); every one of them
  has landed on both sides. Each key's shape, rules and tolerances are the "Extension: <key>" text in the section of
  its IR spec (`docs/spec/redesign/IR-<id>.md`) named in the last column, until INT folds them into this file in 2B.
- Two shipped sections gained fields in the port, with no change of key or order: `yogas-ext` gains each condition's
  `refs`, `label` and `fact` and each item's `figure` (YO1–YO3; field owner IR-YO, rules IR-YO §2–§4, record IR-YO
  §6), and `graha-ext` gains `combustionOrbs`, the nine grahas' `{direct, retrograde}` orbs or `null` (SU3; section
  owner E7a, field owner IR-SU, IR-SU §8.2).
- `oracle/py/dignity_jaimini.py` is a re-export shim over `dignity.py` (JM §1–§5) and `jaimini.py` (JM §6 onward), for
  modules that still import it.

### `dump_settings.calc` (per-case settings variants)

A case may carry `dump_settings.calc`, a CalcSettings patch (nested object; a list is a leaf).
- TypeScript (`caseCalcSettings` in `test/integration/dump-runner.ts`): merged onto the defaults with
  `mergeCalcSettings`; an unknown key, an invalid value, or a `calc` that is not an object makes the case `{id, error}`.
- Oracle (`oracle/py/dump_settings.py`): a section declares the patch leaves it implements in its module's `VARIANTS`
  dict (`{dump key: [dotted calc path, ...]}`) and reads them with `value(path, default)` inside `case_scope(case)`.
  Before a section runs, `check(case, supported)` raises `UnsupportedVariant` for any leaf it does not implement, so the
  section is `null` instead of silently computed with the default rule (PF §0.3). The core keys use the `VARIANTS` of
  their modules (`CORE_OWNERS`: `astro`, `vargas`, `jaimini`). A `calc` that is not an object makes the case an error.
- A case without `calc` is unaffected on both sides.

### Per-module tolerance hook

For an extension key, `oracle/compare.py` looks for a `TOLERANCE(path)` function in the modules of the key's `EXTERNAL`
entry, in order (the first importable module that defines one wins; cached per key). If found, its value for a leaf
path (`tol` or `(tol, circular)`, a finite `tol >= 0`) replaces the default rules for that key; any other value is an
error. The contract keys (`ayanamsa` …
`dashas-ext`) never consult a hook: their tolerances above stay fixed. Whoever adds a hook documents its table in the
key's ARCHITECTURE section and must not use it to absorb a rule-logic difference.

### Variant sweeps

`python -I oracle/variants/run.py [variant.json ...] [--cases N] [--seed S] [--out DIR]` (`npm run oracle:sweep`).
A variant file `oracle/variants/<unit>.json`, owned by the unit's package, is
`{ "sections": ["graha-ext", ...], "patches": [ {CalcSettings patch}, ... ] }`. N generated cases (default 100, seed
4242) are repeated once per patch (id `<id>#p<i>`, patch in `dump_settings.calc`), dumped by both sides and compared on
the named sections (every key when `sections` is absent). A sweep never passes silently:
- a variant file whose `sections` is empty, names a key that is not a dump section (`KEY_ORDER` without `id`), or
  repeats one is rejected (exit 2);
- a named section (without `sections`: a contract key, `ayanamsa` … `dashas-ext`) that is `null` in any TypeScript
  case (an extension not implemented yet, or a patch its side does not support), or a run where every TypeScript case
  is an error, is reported `NOT COMPUTED` and fails the sweep, because nothing was compared;
- an unimplemented variant on the oracle side shows as mismatches.

Output ends with `variant sweep: OK` or `variant sweep: FAILED (<m> mismatches, <u> uncomputed sections)`. Exit status
0 = everything compared and equal, 1 = mismatches or uncomputed sections, 2 = usage or run error. With no file
arguments every `oracle/variants/*.json` is swept. `oracle/tests/test_dump_registry.py` covers the rejection and
uncomputed rules.

## Extension: dashas-ext

Optional top-level key `"dashas-ext"` of each case object in the canonical dump (same case input, same ΔT
fixing). It cross-checks the dasha systems that the base dump omits. Rules: `docs/spec/dashas.md` (cited as DS §x).
Python side: `oracle/py/dashas_ext.py` (Yogini, Ashtottari and Vimshottari from `oracle/py/dashas.py`, Chara from
`oracle/py/chara.py`). `oracle/dump.py` writes `null` for the key if the section raises.

### Inputs and settings

- `λ_MO` = sidereal Moon longitude at `jd_ut` (bit-identical to `bodies.Mo.lon`). Lagna = `bodies.As.lon`. Rahu =
  `bodies.Ra.lon` (mean node), Ketu = `norm(Ra + 180)`. Signs are `floor(norm(λ)/30)`, so 0 = Aries … 11 = Pisces.
- Every setting is the DS §0.3 default: `yearLength = sidereal`, so `yd = 365.256363004`. Also
  `balanceMethod = longitude`, `maxAgeYears = 120`, `yogini.subdivision = proportional`,
  `ashtottari.nakshatraScheme = arc27`, `ashtottari.antardashaStart = dashaLord`,
  `ashtottari.applicability = rahuFromLagnaLord`, `chara.variant = knrao`, `chara.secondCycle = twelveMinusFirst`
  and `chara.ketuInSeedReverses = false`.
- Per-case dump setting (optional input field): `"dump_settings": { "ashtottari_force": bool }`. If it is absent,
  the value is `false`. A non-boolean value is an error for the section.
- Stop rule (DS §1.5, Review log C1): the MD list stops after the first MD whose end offset in years from
  birth reaches 120 (`end_y >= 120`). `end_y` is the running sum `start_y + years`, with
  `start_y = −(elapsed × years[first])` for the nakshatra dashas and `0` for Chara. The stop test is never made
  on the float JD running sum. In Chara, cycle 2 ends at exactly age 120 for most charts, and the JD sum
  there lands a few ulp below `jd_ut + 120 * yd`.

### Output shape

```
"dashas-ext": {
  "yogini":     [ { yogini, lord, start_jd, end_jd, sub: [ 8 × { yogini, lord, start_jd, end_jd } ] } ],
  "ashtottari": { applicable: bool, forced: bool,
                  periods: null | [ { lord, start_jd, end_jd, sub: [ 8 × { lord, start_jd, end_jd } ] } ] },
  "chara":      [ { sign, cycle, years, start_jd, end_jd, sub: [ 12 × { sign, start_jd, end_jd } ] } ],
  "vimshottari_chains": [ 3 × { offset_years, at_jd, chain: [ 5 × { lord, start_jd, end_jd } ] } ]
}
```
- Every `*_jd` is a JD in UT (float days). Planet codes are `Su Mo Ma Me Ju Ve Sa Ra Ke`. `sign`, `cycle` and
  `years` are JSON integers. Yogini names are exactly `Mangala Pingala Dhanya Bhramari Bhadrika Ulka Siddha Sankata`.
- Every list is in chronological order. For every node, `sub[0].start_jd == start_jd` and
  `sub[last].end_jd == end_jd` exactly, and each sibling's `start_jd` is the previous sibling's `end_jd`.
- All intervals are half-open `[start_jd, end_jd)`. `beforeBirth` and `zeroLength` flags are not emitted. Both can
  be derived from the fields above.

**Common MD list (Yogini, Ashtottari, Vimshottari):** DS §1.4-§1.5, §2.2.
- Compute `(nak, frac)` multiply-first (DS §0.2), then `elapsed`.
- The first MD starts at `t0 = jd_ut − ((elapsed × years[first]) × yd)`, evaluated left to right. It may lie
  before birth.
- `end = start + years[lord] * yd`. The next MD starts at the previous `end`, which is a running float sum.
- Stop after the first MD with `end_y >= 120` (stop rule above; `end_y = start_y + Σ years`).

**Proportional children (Yogini, Ashtottari, Vimshottari):** DS §1.1.
- Child `i` starts at `parentStart + D * cum_i / total`, where `D = parentEnd − parentStart`.
- `cum_i` is the integer sum of the years of children `0..i−1`, and `total` is 36, 108 or 120.
- The last child ends at exactly `parentEnd`.

**`yogini`:** DS §3.
- First yogini = `YOGINI[r−1]` with `r = (nak + 1 + 3) mod 8` (0 → 8).
- The MDs cycle in the order Mangala … Sankata, with years 1 … 8.
- `lord` is the yogini's planet: Mangala Mo, Pingala Su, Dhanya Ju, Bhramari Ma, Bhadrika Me, Ulka Sa, Siddha Ve,
  Sankata Ra.
- ADs are proportional with total 36 and start from the MD's own yogini.
- The list length varies with the chart (26-30 MDs were seen in a 60-case run). It is compared exactly.

**`ashtottari`:** DS §4.
- `applicable` uses the DS §4.4 `rahuFromLagnaLord` rule: `sign(Ra) ≠ sign(As)` AND
  `((sign(Ra) − sign(LL)) mod 12) + 1 ∈ {1,4,5,7,9,10}`. LL is the single Parashari lord of the Lagna sign
  (Sc → Ma, Aq → Sa).
- `forced` echoes `dump_settings.ashtottari_force`.
- `periods` is non-null iff `applicable || forced`.
- MD seed: `(L, k, c) = ASH_GROUP[nak]` (DS §4.2 table) and `elapsed = (k + frac) / c`. The order is
  `Su Mo Ma Me Sa Ju Ra Ve`, with years `6 15 8 17 10 19 12 21`.
- ADs are proportional with total 108 and start from the MD lord.

**`chara`** (`knrao`): DS §5.
- MD sequence:
  - It starts from `asc = sign(As)`.
  - It runs forward iff `(asc + 8) mod 12 ∈ {0,1,2,6,7,8}`. Otherwise it runs backward.
  - Cycle-1 MD `i` (i = 0..11) is sign `(asc ± i) mod 12`.
- `years`:
  - Cycle 1 uses the DS §5.3 `knrao` rule: count − 1, or 12 for own sign or both co-lords in the sign. There is
    no exaltation adjustment.
  - Co-lords: the number of other grahas Su..Ke in the lord's sign (excluding itself) decides, then the higher
    plain degree-in-sign, and on a final tie Ma or Sa wins.
  - Cycle 2 uses `max(0, 12 − years₁)`.
- Generation:
  - The first MD starts at exactly `jd_ut`. There is no balance.
  - Each MD ends at `end = start + years * yd`, and the next MD starts at that end (running sum).
  - All 12 cycle-1 MDs are always emitted.
  - Cycle-2 MDs (`cycle: 2`, same sign sequence) are emitted only if `Σ years₁ < 120` (integer). They stop
    after the first MD whose integer years-from-birth total is `>= 120`. Both tests are on years, never on JD.
  - A 0-year MD is emitted with `start_jd == end_jd` and still has 12 (zero-length) ADs.
- ADs:
  - The AD signs are `adOrder(P)` (DS §5.6): `(P ± i) mod 12` for i = 1..12. The direction is forward iff
    `(P + 8) mod 12` is odd-footed, so the MD sign itself is last.
  - Boundaries are `start + D * i / 12`, and the last AD ends at exactly `end`.

**`vimshottari_chains`:** DS §2.5.
- There are 3 entries, in this order: `offset_years` = `10`, `33.3`, `71.7`.
- `at_jd = jd_ut + offset_years * 365.256363004`. This is one float64 multiply, then one add.
- `chain[0..4]` are the MD, AD, PD, SD and PR periods (levels 1-5) with `start_jd <= at_jd < end_jd`.
- The chain is built from the same MD list as the top-level `vimshottari`, so `chain[0]` and `chain[1]` equal
  entries of that list. Each level's children use DS §1.1 with total 120, starting from the parent's own lord.

### Tolerances (`oracle/compare.py`, generic recursive comparison)

- Any key ending in `_jd`, including `at_jd`: 1e-5 day.
- `offset_years`: 1e-9 (generic float).
- Everything else is exact: `yogini`/`lord` strings, `sign`/`cycle`/`years` integers, `applicable`/`forced`
  booleans, `periods: null`, and every list length (number of MDs and children).
- Both sides perform the same float64 operations on the same `λ_MO` bits. So agreement is expected to be
  bit-exact. If the two sides' Moon differs by 1e-9°, boundaries move by up to about 5.5e-7 d (DS §1.3: 0.1522 d per
  arcsecond for a 20-year first lord).
- A mismatch in a list length, string or integer is a rule-logic difference.

## Extension: strength-ext

Optional top-level key `"strength-ext"` of each case object in the canonical dump (same case input, same ΔT fixing,
DEFAULT settings everywhere). It cross-checks the strength / varga / Jaimini quantities that the base dump omits.
Rules: `docs/spec/strength.md` (S §x), `docs/spec/vargas.md` (V §x), `docs/spec/jaimini-misc.md` (JM §x),
`docs/spec/astro-core.md` (AC §x). Python side: `oracle/py/strength_ext.py` (built on `strength.py`, `vargas.py`,
`dignity_jaimini.py`, `astro.py`); tests `oracle/tests/test_strength_ext.py`. `oracle/dump.py` writes `null` for the
whole key if the section raises.

### Inputs and conventions

- `λ_X` for X ∈ `Su Mo Ma Me Ju Ve Sa Ra Ke` and `λ_As` are bit-identical to `bodies.*.lon` / `bodies.As.lon`
  (sidereal Lahiri, mean node, Ketu = `norm(Ra + 180)`). Sign `s = floor(norm(λ)/30)`, 0 = Aries … 11 = Pisces;
  `(s, d)` = V §1.2 `splitLongitude`. Odd sign ⇔ `s % 2 == 0`. All angles in degrees, strengths in virupas.
- `norm360(x) = x − 360·floor(x/360)`, then 360 → 0 (S §0); `fold(x)`: `x = norm360(x)`, `x > 180 ? 360 − x : x`.
- Shadbala inputs and every shadbala component are exactly those of the base `shadbala` key (S §B12 defaults:
  Porphyry `swe_houses_ex(jd_ut, lat, lon, 'O', SEFLG_SIDEREAL)` for Asc = `ascmc[0]`, MC = `ascmc[1]`; nature of
  S §B0.3 with Mercury majority rule, nodes counted, tie → nearest co-tenant).
- Sunrise / sunset / next sunrise: the canonical AC §6.2 search (Review log 7), `hinduGeometric`, exactly as for the
  base `shadbala` (Tribhaga) and `special_lagnas`. For the strength quantities they are the Vedic day of the birth
  (S §B3.0: `vedicDayAt`, AC §6.4.3): `sr` = its sunrise (`sr ≤ jd`), `ss` = its sunset, `nsr` = its next sunrise,
  each possibly null. S §B3.0 `defined` = a day birth (`sr` and `ss` exist, `jd < ss`) or a night birth (`jd ≥ ss` and
  `nsr` exists); a day birth needs no next sunrise. The base `shadbala`, `bhava_bala` and `ishta_kashta` are `null`
  exactly when `defined` fails (polar).
- Object key order is not significant (compare.py matches keys); list order is. Codes `Su..Ke`, `As` as everywhere.

### Output shape

```
"strength-ext": {
  "vimshopaka":  { "shadvarga"|"saptavarga"|"dasavarga"|"shodasavarga": { Su..Sa: float } },
  "bhava_bala":  null | { "birth_period": "day"|"night"|"twilight",
                          "houses": [ 12 × { madhya: lon, sign: 0..11, lord: code, dig_class: str,
                                             adhipati, dig, drishti, occupation, day_night, total: float } ] },
  "ishta_kashta": null | { Su..Sa: { ishta: float, kashta: float } },
  "ashtakavarga_reduced": { "trikona":     { Su..Sa: [12 ints] },
                            "ekadhipatya": { Su..Sa: [12 ints] },
                            "pinda":       { Su..Sa: { rasi: int, graha: int, shodhya: int } } },
  "vargas_all":  { D1 D2 D3 D4 D5 D6 D7 D8 D9 D10 D11 D12 D16 D20 D24 D27 D30 D40 D45 D60 D81 D108 D144 D150:
                   { Su..Ke, As: sign 0..11 } },
  "avasthas":    { "baladi":    { Su..Ke: "BALA"|"KUMARA"|"YUVA"|"VRIDDHA"|"MRITA" },
                   "jagradadi": { Su..Ke: "JAGRAT"|"SWAPNA"|"SUSHUPTI"|null } },
  "tara":        { Su..Ke: 1..9 },
  "drishti_virupas": { Su..Sa (aspecting): { Su Mo Ma Me Ju Ve Sa Ra Ke As (aspected): float } },
  "rasi_drishti": { "signs": [12 × [12 × bool]],  "bodies": { Su..Ke, As: { Su..Ke, As: bool } } },
  "special_lagnas": { varnada: 0..11 | null, sree: lon, pranapada: lon | null },
  "upapada": 0..11,
  "karakas": { "eight":               { AK, AmK, BK, MK, PiK, PK, GK, DK },
               "sevenNoPitri":        { AK, AmK, BK, MK, PK, GK, DK },
               "sevenMatruPutraSame": { AK, AmK, BK, "MK/PK", PiK, GK, DK } }
}
```
Index conventions: every sign is a 0-based index (0 = Aries). `bhava_bala.houses[i]` is bhava `i + 1` (house 1 =
index 0). Array rows of `trikona` / `ekadhipatya` are indexed by sign (0 = Aries). `rasi_drishti.signs[a][b]` is
"sign a aspects sign b". `tara` is the 1-based tara number (1 = Janma … 9 = Parama Mitra).

**`vimshopaka`** (V §7, `saptavargaWeights = santhanamTable`, `dignityMode = ownOrRelationship`,
`includeNodes = false`, no hora special rule).
- Weights (V §7.1): shadvarga D1 6, D2 2, D3 4, D9 5, D12 2, D30 1; saptavarga D1 5, D2 2, D3 3, D7 1, D9 2.5,
  D12 4.5, D30 2; dasavarga D1 3, D60 5, and D2 D3 D7 D9 D10 D12 D16 D30 1.5 each; shodasavarga D1 3.5, D2 1,
  D3 1, D9 3, D16 2, D30 1, D60 4, and D4 D7 D10 D12 D20 D24 D27 D40 D45 0.5 each.
- For planet P and varga v: `vs` = the `vargas_all[v][P]` sign, `L` = single Parashari lord of `vs` (Sc → Ma,
  Aq → Sa). vishwa = 20 if `L == P`; else by the JM §3.3 panchadha relation P → L, with the temporary part from the
  **D1** signs of P and L (the same for every varga): great friend 18, friend 15, neutral 10, enemy 7, great enemy 5.
- `value = Σ_v weight[v] · vishwa / 20`. Range [5, 20].

**`bhava_bala`** (S §B9; `bhavaSystem = sripati`, `twilightSigns = dual`, `twilightMinutes = 24`). `null` iff S §B3.0
`defined` fails (above), the same condition under which the base `shadbala` is `null`.
- `madhya` of bhava h (1..12) = `norm360(cusps[h])` of `swe_houses_ex(jd_ut, lat, lon, 'O', SEFLG_SIDEREAL)`.
- Bhava span: `start_h = norm360(m_{h−1} + norm360(m_h − m_{h−1}) / 2)` (h−1 of bhava 1 is bhava 12). Bhava h is
  the forward arc `[start_h, start_{h+1})`: λ is inside iff `norm360(λ − start_h) < norm360(start_{h+1} − start_h)`.
- `sign` = sign of `madhya`; `lord` = its single Parashari lord; `adhipati` = the S §B7 total (virupas) of `lord`,
  i.e. the base dump's `shadbala[lord].total_rupas × 60` before any rounding.
- `dig_class` and reference point (S §B9.3), from `(s, d)` of `madhya`: `"nara"` for Ge, Vi, Li, Aq and Sg d < 15 →
  ref Asc + 180; `"chatushpada"` for Ar, Ta, Le, Cp d < 15, Sg d ≥ 15 → ref MC + 180; `"keeta"` for Cn, Sc → ref
  Asc; `"jalachara"` for Cp d ≥ 15, Pi → ref MC. `dig = fold(madhya − ref) / 3`. Asc/MC are `ascmc[0]`/`ascmc[1]`
  of the same Porphyry call.
- `drishti = Σ_{Y ∈ Su..Sa} nature(Y) · w(Y) · D(norm360(madhya − λ_Y), Y)`, `w = 1` for Ju and Me, `0.25`
  otherwise (S §B6, `drik.jupiterMercuryFull = true`), `nature` = ±1 of S §B0.3, `D` = the `drishti_virupas`
  function below.
- `occupation` = +60 for each of Ju, Me inside the bhava span, −60 for each of Sa, Ma, Su inside it (Mo, Ve, Ra,
  Ke ignored). Emitted as a float.
- `birth_period` (S §B9.4), with `sr`, `ss`, `nsr` of the Vedic day (above) and `w = 24 / 1440` day:
  `"twilight"` iff `|jd − sr| < w` or `|jd − ss| < w` or (`nsr` exists and `|jd − nsr| < w`): strict, and checked
  first; the `nsr` term is skipped when `nsr` is null (a day birth on the last day before a polar night, which it
  cannot change: for a day birth `jd < ss < nsr`). Else `"day"` iff `jd < ss`; else `"night"`.
- `day_night` = 15 if (day and sign ∈ {Ge, Le, Vi, Li, Sc, Aq}) or (night and sign ∈ {Ar, Ta, Cn, Sg, Cp}) or
  (twilight and sign ∈ {Ge, Vi, Sg, Pi}); else 0. Twilight replaces the day/night test (S §B12.2 V2).
- `total = adhipati + dig + drishti + occupation + day_night`.

**`ishta_kashta`** (S §B8, `method = geometric`). `null` exactly when the base `shadbala` is `null` (S §B3.0:
Ishta and Kashta are fields of the Shadbala record, although U and C need no sunrise). `U` = Uchcha bala (S §B1.1).
`C` = Cheshta bala (S §B4, cheshta kendra / 3) for Ma..Sa; `C(Su) = fold(λSu,trop + 90) / 3`, with `λSu,trop` the
Sun's apparent tropical longitude (`swe_calc_ut` without `SEFLG_SIDEREAL`); `C(Mo) = fold(λ_Mo − λ_Su) / 3`, the
`x` of S §B3.2 whatever `moonMode` says. C is the same under both methods and is not read from the Ayana or the Paksha
bala (`C(Mo)` equals the Moon's single Paksha bala exactly when she takes `x`: always under the DEFAULT
`alwaysBenefic`). `ishta = sqrt(U · C)`, `kashta = sqrt((60 − U) · (60 − C))`. No clamp: U and C lie in [0, 60].

**`ashtakavarga_reduced`** (S §A4–A6, defaults). Always present. Input = the S §A3 BAV rows of the D1 signs of
Su..Sa and the Lagna (equal to the base `ashtakavarga.bav` whenever that is non-null).
- `trikona`: S §A4 (`twoZerosRule = noChange`).
- `ekadhipatya`: S §A5 applied to the trikona row; occupied signs = signs of Su..Sa, Ra, Ke and the Lagna
  (`planetsLagnaNodes`); `emptyGreaterRule = makeEqual`, `equalOneOccupied = emptyToZero`; Cn and Le untouched.
- `pinda`: `rasi = Σ_s ekadhipatya[s] · [7,10,8,4,10,5,7,8,9,5,11,12][s]`; `graha = Σ_{P∈Su..Sa}
  ekadhipatya[sign(P)] · {Su 5, Mo 5, Ma 8, Me 5, Ju 10, Ve 7, Sa 5}[P]`; `shodhya = rasi + graha`.

**`vargas_all`**: V §9 default methods (D2 parashara Le/Cn, D3 parashara, D60 `countFrom = sign`, D108
`d9ThenD12`, D144 `d12ThenD12`, D150 `ownSignForward`), `p = floor((d·N)/30)` clamped (V §1.3). The 20 keys shared
with the base `vargas` must equal it.

**`avasthas`** (JM §11).
- `baladi`: `k = min(4, floor(d/6))`; odd sign → `[BALA, KUMARA, YUVA, VRIDDHA, MRITA][k]`, even sign → index
  `4 − k`. All nine grahas (nodes: JM [IMPL]).
- `jagradadi`: label = JM §2.4 dignity (`exaltationScope = bphsSplit`, `nodeScheme = bphs47`,
  `relationshipMode = panchadha` with the D1 signs of all nine grahas). `"JAGRAT"` if EXALTED, MOOLATRIKONA or OWN,
  or the sign is the planet's exaltation sign (sign level); `"SWAPNA"` if GREAT_FRIEND, FRIEND, NEUTRAL;
  `"SUSHUPTI"` if ENEMY, GREAT_ENEMY, DEBILITATED; `null` if NONE (only nodes outside their dignity signs).

**`tara`** (JM §10.2): `j` = Moon's nakshatra index, `t` = the body's, both `floor(norm(λ)·108/360) div 4`
(multiply first, JM §0.2). `c = ((t − j) mod 27) + 1`, `tara = ((c − 1) mod 9) + 1`. `tara.Mo` is always 1.

**`drishti_virupas`** (S §B0.4, `specialModel = bphsAdditive`): `a = norm360(λ_X − λ_Y)` (X aspected, Y aspecting),
bands lower-inclusive / upper-exclusive: [0,30) 0; [30,60) (a−30)/2; [60,90) (a−60)+15; [90,120) (120−a)/2+30;
[120,150) 150−a; [150,180) 2(a−150); [180,300) (300−a)/2; [300,360) 0. Then Ma +15 on [90,120) ∪ [210,240),
Ju +30 on [120,150) ∪ [240,270), Sa +45 on [60,90) ∪ [270,300). Diagonal (X = Y) is 0. Ra/Ke never aspect.

**`rasi_drishti`** (JM §5): `signs[a][b]` = `b ∈ rasiAspects(a)` (movable → fixed except a+1; fixed → movable except
a−1; dual → other duals). `bodies[A][B] = signs[sign(A)][sign(B)]` (so a body never aspects its own sign).

**`special_lagnas`** (JM §8.4–8.6, `ghatiUnit = civil24min`, `varnada.addSubBy = signParity`,
`varnada.finalCountBy = lagnaParity`, `pranapada.sunAt = birth`).
- `sree = norm(λ_As + 360·f)`, `x = λ_Mo·27/360`, `f = x − floor(x)`. Always present.
- With `sr` = sunrise before birth: `S0` = sidereal Sun at `sr`, `Δmin = (jd_ut − sr)·1440`,
  `HL = norm(S0 + 12·(Δmin/24))` (same HL as base `special_lagnas.hora`).
- `varnada`: `cnt(s) = isOdd(s) ? s+1 : 12−s`; `a = cnt(sign(As))`, `b = cnt(sign(HL))`; `r = a + b` if sign(As)
  and sign(HL) have the same parity, else `|a − b|`; `r = r mod 12`, 0 → 12; result `r − 1` if sign(As) is odd,
  else `(12 − r) mod 12`.
- `pranapada = norm(λ_Su + 2·(Δmin·2.5) + {movable 0, fixed 240, dual 120}[sign(λ_Su) mod 3])` with `λ_Su` at birth.
- `varnada` and `pranapada` are `null` iff no sunrise (the same condition that makes base `special_lagnas.hora`
  null).

**`upapada`**: JM §7 `upapadaHouse = twelfth` with `exceptions = bphs`, `coLord = pvrStrength` = base
`arudhas.A12`.

**`karakas`** (JM §6.1, `tiePrecision = full`, Rahu advancement `30 − d`, Ketu never participates; Rahu takes part
only in `eight`). Value = the planet code; a tie group is its codes joined by `/` in the order
`Su Mo Ma Me Ju Ve Sa Ra` (e.g. `"Su/Mo"`), and the following `|G| − 1` names are `null` (vacant).

### Tolerances (`oracle/compare.py`, `_strength_ext_tolerance`)

| Leaves | Tolerance |
|---|---|
| `bhava_bala.houses[*].madhya`, `special_lagnas.sree`, `special_lagnas.pranapada` | 1e-6°, circular |
| other `bhava_bala` floats (`adhipati dig drishti occupation day_night total`), `ishta_kashta.*` | 0.01 virupa (as base `shadbala`) |
| `drishti_virupas.*.*` | 1e-6 virupa |
| `vimshopaka.*.*` | 1e-9 (generic float; values are sums of multiples of 0.025) |
| every integer, string, boolean, `null`, list length | exact |

- All discrete outputs (signs, classes, labels, tara, karakas, `birth_period`, occupation and day/night points,
  BAV reductions) are functions of bit-identical SE inputs (positions, Porphyry cusps, sunrises) through the
  expressions above, so any mismatch is a rule-logic difference. Implement the expressions in the stated order
  (`norm360`, multiply-first nakshatra, `floor((d·N)/30)`), otherwise last-ulp differences at band edges become
  false mismatches.
- `adhipati` inherits the base shadbala tolerance (it *is* a shadbala total); `pranapada` moves 7200°/day, so it
  relies on the identical sunrise instant (AC §6.2 Review log 7), like `special_lagnas.ghati`.

## Extension: panchanga-ext

Optional top-level key `"panchanga-ext"` of each case object in the canonical dump (same case input, same ΔT
fixing). It cross-checks the **day panchanga of the civil date of birth at the place**: masa, years and samvatsaras,
ayana, ritu, paksha, the solar month and its sankranti, Rahu kalam / Yamaganda / Gulika kalam, Abhijit, the 24
horas and the choghadiya. Rules: `docs/spec/panchanga.md` (cited as PS §x) and `docs/spec/astro-core.md` (AC §x).
Python side: `oracle/py/panchanga_ext.py` (root finder, element functions and canonical sunrises from
`oracle/py/panchanga.py` and `oracle/py/sunwin.py`). Vectors: `oracle/tests/test_panchanga_ext.py`.
`oracle/dump.py` writes `null` for the key if the section raises.

### Day, sunrise and settings

- **Civil date.** `jdn = floor(jd_ut + tz_offset_hours / 24 + 0.5)`. Evaluate `tz_offset_hours / 24` first, add it
  to `jd_ut`, then add `0.5`. `(Y, M, D)` is the proleptic Gregorian date of `jdn`. A birth between local midnight
  and sunrise still uses its own civil date. This differs from the base `panchanga` key, which uses the Hindu day
  that contains `jd_ut`.
- **Day boundaries** (PS §7, AC §6.2 Review log 7, the same canonical searches as the base dump):
  `sr0 = sunriseOnCivilDate(Y, M, D)`, `ss0 = nextSet(sr0)`, `sr1 = nextSunriseAfter(sr0)`. All use
  `hinduGeometric`, P = 1013.25 hPa, T = 15 °C and altitude 0.
- **Evaluation instant.** Every day-level value (paksha, masa, years, ayana, ritu, solar month) is evaluated at the
  instant `sr0` (PS §12.4, §13.1, §14.2).
- **Settings.** Every setting is the PS §2.1 default: `masa.display = both`, `year.startsAtAdhikaChaitra = true`,
  `samvatsara.north = jovianAtMeshaSankranti`, `ritu.system = lunar`, `ayana.system = sidereal`,
  `hora.system = unequal`, `abhijit.wednesday = none`, `choghadiya.enabled = true`, ayanamsa `LAHIRI`.
- **Longitudes.** `λS` and `λM` are sidereal (PS Conventions). `E = norm(λM − λS)`.
- **Root finder.** This is PS §9.1 `transitionAfter` / `transitionBefore`, with STEP 0.25 d for `E` and 2 d for
  `λS`. Refinement continues to an interval of ≤ 0.01 s, and the solver returns `b`.
- **Polar.** `polar = true` iff `sr0`, `ss0` or `sr1` is NONE, or `sr0 < ss0 < sr1` does not hold. In that case
  `date`, `polar`, `sunrise_jd`, `sunset_jd` and `next_sunrise_jd` are emitted (each `*_jd` is a value or `null`),
  and every other key is `null`. This includes masa and years, because their day-level instant `sr0` is undefined.

### Output shape (keys emitted in this order)

```
"panchanga-ext": {
  "date": "YYYY-MM-DD", "polar": bool,
  "sunrise_jd", "sunset_jd", "next_sunrise_jd",
  "vara": 0..6,
  "paksha": 0 | 1,
  "masa": { "amanta": 0..11, "amanta_adhika": bool, "kshaya_follows": bool,
            "purnimanta": 0..11, "purnimanta_adhika": bool, "amanta_start_jd", "amanta_end_jd" },
  "year": { "year_start_jd", "shaka", "vikram", "vikram_kartikadi", "kali",
            "samvatsara_south": 0..59, "samvatsara_north": 0..59, "samvatsara_kartikadi": 0..59,
            "jovian_running": 0..59 },
  "ayana": 0 | 1,
  "ritu": 0..5,
  "solar_month": { "sun_sign": 0..11, "sankranti_jd", "next_sankranti_jd", "sankranti_today_jd": float | null },
  "rahu_kalam": { "start_jd", "end_jd" }, "yamaganda": { ... }, "gulika_kalam": { ... },
  "abhijit": { "start_jd", "end_jd" } | null,
  "horas": [ 24 × { "lord", "start_jd", "end_jd" } ],
  "choghadiya": { "day": [ 8 × { "lord", "quality", "start_jd", "end_jd" } ],
                  "night": [ 8 × { "lord", "quality", "start_jd", "end_jd" } ] }
}
```

**Units and index conventions**
- Every `*_jd` is a JD in UT, as float days. Every interval is half-open `[start_jd, end_jd)`.
- All indices are 0-based JSON integers:
  - `vara`: 0 = Sunday … 6 = Saturday.
  - `paksha`: 0 = Shukla, 1 = Krishna.
  - `masa` (PS §12.1): 0 = Chaitra … 11 = Phalguna.
  - Samvatsara (PS §13.2): 0 = Prabhava … 26 = Vijaya … 59 = Akshaya.
  - `ayana`: 0 = Uttarayana, 1 = Dakshinayana.
  - `ritu`: 0 = Vasanta, 1 = Grishma, 2 = Varsha, 3 = Sharad, 4 = Hemanta, 5 = Shishira.
  - `sun_sign`: 0 = Mesha … 11 = Meena.
- `lord` is a planet code: `Su Mo Ma Me Ju Ve Sa`. Choghadiya names are not emitted, because the name is a function
  of the lord (PS §15.5): Su Udveg, Mo Amrit, Ma Rog, Me Labh, Ju Shubh, Ve Chal, Sa Kaal. The choghadiya `quality`
  (`favourable | neutral | unfavourable`, PS §15.5) is emitted although it too is a function of the lord: it is the
  day record's own field (`ChoghadiyaSpan.quality`), which the cross-check checks on both sides.
- Years (`shaka`, `vikram`, `vikram_kartikadi`, `kali`) are JSON integers.

**Field rules**
- `vara = weekday(sr0, lon)` (AC §6.2). `paksha = 0` iff `E(sr0) < 180`.
- **`masa`.** `A = amantaMonth(sr0)` (PS §12.2).
  - The new moons are `nm1 = transitionBefore(E, 0, sr0)` and `nm2 = transitionAfter(E, 0, sr0)`.
  - The rashis at the new moons are `r1 = min(floor(λS(nm1)/30), 11)` and `r2 = min(floor(λS(nm2)/30), 11)`.
  - `amanta = (r1 + 1) mod 12`, `amanta_adhika = ((r2 − r1) mod 12 == 0)` and
    `kshaya_follows = ((r2 − r1) mod 12 == 2)`.
  - `amanta_start_jd = nm1` and `amanta_end_jd = nm2`.
  - `purnimanta` and `purnimanta_adhika` follow PS §12.3. If A is adhika, the result is (A.name, true). If
    `E(sr0) < 180`, it is (A.name, false). Otherwise it is (`amantaMonth(nm2 + 1e-6).name`, false).
- **`year`.** Let `G = Y`, the civil year of `date`.
  - `year_start_jd` (PS §13.1, Adhika Chaitra starts the year):
    - Start with `M = amantaMonth(julday(G, 2, 15, 0h UT))`.
    - Repeat at most 4 times: if `M.name == 0`, return `M.nm1`; otherwise set `M = amantaMonth(M.nm2 + 1e-6)`.
    - If no Chaitra is found, the section raises (kshaya Chaitra does not occur 1900–2100).
  - `shaka = G − 78` if `sr0 >= year_start_jd`, else `G − 79`.
  - `vikram = shaka + 135` and `kali = shaka + 3179`.
  - `vikram_kartikadi = shaka + 135` if `masa.amanta >= 7` (Kartika … Phalguna, with an adhika Kartika counted as
    Kartika), else `shaka + 134`.
  - `samvatsara_south = (shaka + 11) mod 60` and `samvatsara_kartikadi = (vikram_kartikadi + 8) mod 60` (PS §13.3).
  - `samvatsara_north = jovianIdx(MS)` (PS §13.4), where `MS = transitionAfter(λS, 0, julday(shaka + 78, 3, 1, 0h UT))`
    is the Mesha Sankranti of the Gregorian year in which the VS year begins.
    - `jovianIdx(t) = (floor((t − K) * 364212 * 12 / 1577917828) + 26) mod 60`, evaluated left to right.
    - `K = 588465.5 − 75.7683 / 360`.
  - `jovian_running = jovianIdx(sr0)`.
- `ayana = 1` iff `90 <= λS(sr0) < 270`, else `0` (sidereal, PS §14.1).
- `ritu = floor(masa.amanta / 2)` (lunar, PS §14.2). An adhika month takes the ritu of its name.
- **`solar_month`** (PS §10).
  - `sun_sign = r = min(floor(λS(sr0) / 30), 11)`.
  - `sankranti_jd = transitionBefore(λS, 30r, sr0)` and `next_sankranti_jd = transitionAfter(λS, 30(r+1), sr0)`.
    A target of 360 is the same as 0.
  - `sankranti_today_jd = next_sankranti_jd` if `next_sankranti_jd < sr1`, else `null`. This is the sankranti
    inside the Hindu day `[sr0, sr1)`.
- **Periods.** Compute `D = ss0 − sr0` and `N = sr1 − ss0` once. Then evaluate each boundary as `base + (k * L) / n`
  with integer `k`, which is `base + k * L / n` left to right.
  - `rahu_kalam`, `yamaganda` and `gulika_kalam` (PS §15.1): the part `p` comes from the vara table, and the
    interval is `[sr0 + (p−1)*D/8, sr0 + p*D/8)`. The parts (Rahu, Yama, Gulika) by vara 0..6 are (8,5,7), (2,4,6),
    (7,3,5), (5,2,4), (6,1,3), (4,7,2), (3,6,1).
  - `abhijit` (PS §15.3): `null` if `vara == 3`; otherwise `[sr0 + 7*D/15, sr0 + 8*D/15)`.
  - `horas` (PS §15.4, `unequal`):
    - `CHALDEAN = [Sa, Ju, Ma, Su, Ve, Me, Mo]` and `k0` = index of the vara lord.
    - `lord_i = CHALDEAN[(k0 + i) mod 7]`.
    - For `i < 12`, the interval is `[sr0 + i*D/12, sr0 + (i+1)*D/12)`.
    - For `i >= 12`, it is `[ss0 + (i−12)*N/12, ss0 + (i−11)*N/12)`.
  - `choghadiya` (PS §15.5): `WL = [Su, Mo, Ma, Me, Ju, Ve, Sa]`.
    - Day part `j`: `lord = WL[(vara + 5j) mod 7]`, interval `[sr0 + j*D/8, sr0 + (j+1)*D/8)`.
    - Night part `j`: `lord = WL[(vara + 4 + 4j) mod 7]`, interval `[ss0 + j*N/8, ss0 + (j+1)*N/8)`.

### Tolerances (`oracle/compare.py`, generic recursive comparison)

- Any key ending in `_jd`: 1e-5 day. This uses the generic suffix rule, so `compare.py` needs no section-specific
  code.
- Everything else is exact: `date` string, `polar` and adhika/kshaya booleans, all integers, `lord` strings, `null`
  (`abhijit` on Wednesday, `sankranti_today_jd`, polar), and the list lengths (24 horas, 8 + 8 choghadiya).
- Expected agreement:
  - Sunrise and sunset are bit-identical (base contract), so the periods (kalams, Abhijit, horas, choghadiya) agree
    to ≤ 1e-9 d.
  - New moons, sankrantis and `year_start_jd` depend only on the solver, which may be bisection or Illinois
    (PS §9.1). Each side is within 0.01 s of the root, so they agree to < 2.5e-7 d.
  - An integer could flip only if a sankranti fell within 0.01 s of a new moon (the closest in 1900–2100 is 33 min,
    PS §17.6) or of `sr0`. So any integer or boolean mismatch is a rule-logic difference.

### Spec gaps resolved by this contract (record; not spec changes)

1. "Civil date" uses the case zone (`tz_offset_hours`), but `sunriseOnCivilDate` (AC §6.2) uses *local mean*
   midnight. For a zone far from LMT, the sunrise found can fall on another zone date. The contract follows the spec
   (LMT window) and does not correct it.
2. The Gregorian year `G` of the Shaka rule (PS §13.1, "from the year start in Gregorian year G") is the civil year
   of `date`. The year-start search starts at 15 Feb 0h UT. Every year start falls in 14 Mar – 13 Apr
   for 1900–2100 (checked: 1945-03-14 earliest, 1983-04-13 latest; every Mesha Sankranti falls in April).
3. PS §13.1 states Kartikadi VS as "from the start of amanta Kartika". This contract takes it as the month-name test
   `amanta >= 7`. With an adhika Kartika (none in 2000–2100), the adhika month already counts.
4. The Mesha Sankranti search start (1 Mar of `shaka + 78`) is not in the spec.
5. Polar days null the masa and year fields too, although PS §17.4 says masa is "still defined at an instant".
6. `sankranti_today_jd` is how the contract encodes PS §16 `sankrantiInstantIfToday`. The festival-day assignment
   is out of scope (PS §10).
7. The PS §17.7 model Jovian year-change times are **truncated** to the minute, although the PS §17 intro says they
   are rounded. The model minus the listed value lies in [−0.5, +56.3] s for all 25 instants. The tests accept
   [−1, +61) s.
