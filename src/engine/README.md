# Engine core contracts (for module authors)

This note covers the core files: `src/shared/{types,constants,api,format}.ts` and
`src/engine/{settings,math,ephemeris}.ts` and `src/engine/time/`. The specs in `docs/spec/*.md` are the authority. Every rule in code
cites its spec section.

## Conventions (normative)

- Longitudes are **sidereal** degrees in `[0, 360)`. Signs are `0..11` (Aries = 0). Nakshatras are `0..26`, padas
  `1..4`. Weekdays are `0..6` (Sunday = 0). Planet codes are `Su Mo Ma Me Ju Ve Sa Ra Ke`, and the lagna is `As`
  (display §1). Specs that write `SU`/`La` map 1:1 onto these codes.
- Every interval is half-open `[lo, hi)`: a value exactly on a boundary belongs to the **later** segment.
- Use `math.ts` for all indexing. Do not write your own floor/modulo:
  - `norm`, `signIndex`, `degInSign`, `splitLongitude`, `arc`, `signedDiff`, `wrap180`, `partIndex(d, N)`
    (multiply first: `floor((d*N)/30)`), `nakshatraOf(lon)` (multiply first: `floor(λ·108/360)`), `countSigns`,
    `kthSign`, `weekdayAt`, `dateLineShift(offsetMinutes, lon)`, `varaOfSunrise(sr, lon, shift)`.
  - Root finders: `transitionAfter` / `transitionBefore` (panchanga §9.1, tolerance 0.01 s, returns the first
    instant of the new element), `findRoot`, `findRootsInRange`.
- Instants are Julian Days in **UT1** (`jdUt`). TT is used only where a name says `jdTt`.
- `null` means "undefined for this chart", for example polar sunrise. It always comes with a `ChartWarning`. Never
  substitute a fallback value silently.

## Settings (`settings.ts`)

- `DEFAULT_CALC_SETTINGS` holds every key from every spec, grouped as `core` (astro-core), `vargas`, `jaimini`,
  `dasha`, `panchanga` and `strength`. Read `settings.<group>.<key>` exactly as named in your spec. For example
  `jaimini-misc`'s `node.type` is `core.nodes.type`, and panchanga's sunrise definition is
  `core.sunrise.definition`.
- `mergeCalcSettings(patch, base?)` validates every leaf. It throws `SettingsError` (`code: 'INVALID_SETTINGS'`) that
  lists every invalid or unknown key. `validateCalcSettings(obj)` returns the list of issues.
- `effectiveChalitSystem(s)` resolves `'sameAsBhavaSystem'`. `dashaYearDays(s)` gives days per year for dashas §1.2.
  `applyKpPreset(s)` is the KP preset (astro-core §5.3, Review log 12). The main-process `SettingsStore` applies it
  in the save that turns `core.kp.enabled` on, and values in the same patch win. The engine never applies it.
- `upgradeCalcSettings(raw, base)` and `upgradeDisplaySettings(raw, base)` are the tolerant loaders for persisted
  data. They keep every valid leaf, fill missing or invalid leaves from `base`, drop unknown keys and return the
  issues. Use `mergeCalcSettings` for strict validation of a patch.
- Display settings (`DEFAULT_DISPLAY_SETTINGS`) live in `@shared/constants` so that the renderer can import them.

## Time (`time/`: `civil.ts`, `zone.ts`, `lmt.ts`, `resolve.ts`, re-exported by `time/index.ts`)

- Needs `initEphemeris` first: UTC → (jdTt, jdUt1) goes through `swe_utc_to_jd`.
- `resolveTime(input, settings)` returns a `TimeResolution`. Gaps and overlaps return `status: 'nonexistent' |
  'ambiguous'` with `candidates`, earlier UTC first, and no JD. A gap or overlap is never resolved silently.
  `input.offsetChoice` (verified against the candidates) or the batch setting
  `time.ambiguityResolution = earlier|later` resolves it.
- `requireResolved(r)` narrows the result or throws `TimeError('TIME_UNRESOLVED')`. Out-of-range civil dates
  (outside 1800-02-01 .. 2399-11-30) throw `TimeError('DATE_OUT_OF_RANGE')`.
- LMT-era IANA times use the birthplace longitude by default (astro-core §4.4). Indian zones before 1956 return
  `historicalAlternatives` and a warning: each clock within its period and, for Calcutta and Bombay time, within 50 km
  of the city (§4.5, Port-C ruling C87; the table and the test in `@shared/constants` `indiaClocksOffered`).
  - `isLmtEra` requires `hasLmtLine(zone)`, so `UTC` and `Etc/*` are never treated as LMT (Review log 8).
  - Gaps, overlaps and single solutions are all tested with `effectiveOffsetFn(zone, lon, policy)`, which is the
    birthplace clock during the LMT era (Review log 9). `civilNoonOffset(place, date, s)` is that clock's offset
    at local noon, and `dayPanchanga` uses it.

## Ephemeris (`ephemeris.ts`) — the only module that may import `sweph`

- Call `initEphemeris(<resources>/ephe)` once, in the main process at startup and in `beforeAll` in tests.
- Every function takes `(jdUt, geo, settings)` and sets the SE sidereal mode itself. Do not rely on SE global state,
  and do not call sweph directly.
- Errors are `EphemerisError` with `code`:
  - `EPHEMERIS_FILE`: Moshier fallback or a missing file. This is always fatal.
  - `EPHEMERIS_ERROR`: an SE error.
  - `DATE_OUT_OF_RANGE`: a JD outside 2378496.548..2597641.493.
  - `INTERNAL`: a self-check failed, for example the Sripati check against SE `'S'`, or a Sun/Moon speed ≤ 0.
- Positions:
  - `siderealPosition(jdUt, body, settings, geo?)`: raw λ/β/distance/speeds.
  - `siderealLongitude`: the fast path for root finders.
  - `bodyPositions(jdUt, geo, settings)`: the full `BodyPosition` record for all 9 grahas, including nakshatra,
    retrograde/stationary flags, declination and RA. Ketu = Rahu + 180°, latitude 0, same speed.
  - `equatorialPosition`: RA/δ (true equator of date, never sidereal).
- Ayanamsa:
  - `trueAyanamsaUt`, `meanAyanamsaUt`, `ayanamsaTt(jdTt, s, kind)`.
  - `ayanamsaValue` returns the chart record. `display` never changes positions.
  - `fixedStarSiderealLongitude`.
- Houses:
  - `lagnaAndMc` / `lagnaPosition`.
  - `bhavaHouses(jdUt, geo, s, system)`: Sripati is computed directly and asserted equal to SE.
  - Placidus beyond the polar circle returns `fallbackToPorphyry: true` with the SE error text.
  - `bhavaOf(lon, sandhis)`, `wholeSignHouse`.
  - `computeHouses(...)` returns `HousesResult` and pushes `HOUSES_POLAR_FALLBACK` warnings.
- Sun:
  - `nextSunEvent(jd, geo, s, 'rise'|'set')` returns `null` for SE's flag −2 (circumpolar) and when a refracted
    search's march (astro-core §6.2.1 rule 7) finds no accepted event within 2 d.
  - `sunriseOnCivilDate`, `sunriseBefore` (the sunrise that starts the Hindu day containing `jdUt`),
    `sunTimesOnCivilDate`, `hinduDayAt(jdUt)` (includes the vara).
  - The definition comes from `core.sunrise.definition`, default `hinduGeometric`.
  - SE's slow search (astro-core §6.2, C51) halves each crossing on a 2-h grid that starts 2 h before the search
    start, so raw SE rise times vary by up to 2 × 6.9 ms with the search start (before C51 the fast search varied by
    ~0.17 s, and a Hindu-rising search started < ~10 min after a sunrise could return a wrong next sunrise). So
    every sunrise comes from the **canonical search**
    (astro-core §6.2 Review log 7): one `nextSunEvent` per local-mean day from `A(n) = (n − 0.75) − lon/360`
    (18:00 LMT before day n), via `canonicalSunrise(n)`, `sunriseWindowOf(t)`, `nextSunriseAfter(sr)`. The sunset
    is `nextSunEvent(sunrise, 'set')`. The same day's sun times are then bit-identical from any instant, and
    identical to the Python oracle's under one ΔT (astro-core §6.3 "ΔT"), which sets SE's slow search too
    (oracle/py/astro.py `_se_event`, oracle/py/panchanga.py `_rise_set`). Do not call `nextSunEvent` for a sunrise
    from any other start.
  - Vara = `varaOfSunrise(sr, lon, k)` = `(floor(sr + 0.75 + lon/360) + 1 + k) mod 7`, where `k = dateLineShift`
    is 0 except where the civil date is a whole day from local mean time, as at Kiritimati and Apia.
    `sunriseOnCivilDate` searches LMT date D − k. `GeoPosition.dateLineShift` carries k, and `computeChart` sets
    it from the resolved offset (astro-core §6.2 Review log 10).
  - `useElevation` with a refracted definition and elevation > 0 lowers the horizon by SE's dip
    (`rise_trans_true_hor`, horhgt −100). It never applies to `hinduGeometric` (Review log 11).
- Cross-check only: `withUserDeltaT(days, fn)` fixes SE's ΔT for the duration of `fn`
  (`swe_set_delta_t_userdef`, restored afterwards). The app path never uses it (docs/ARCHITECTURE.md contract).
- Cross-check only: `withEphemerisMemo(fn)` stores `swe_calc_ut` and `swe_rise_trans` results for the duration of
  `fn`, keyed by their arguments and by the SE state they read (sidereal mode, observer, ΔT generation), so a repeated
  call returns the stored result. `test/integration/dump-runner.ts` wraps each dump case in it (with
  `scripts/dump-ts.mjs`); the app path never uses it. Outside `fn` every call goes to SE as before.
- Combustion (astro-core §7.2): `combustion(jdUt, geo, bodies, s, warnings)`. The comparison is strict `<`. Sun and
  nodes are never combust. Kalamsha is used when selected; if it is undefined, the result falls back to longitude
  with a warning. Dignity code can consume this result directly.
- Events: `findStations(body, t0, t1, s)` and `findConjunctions(a, b, t0, t1, s)` (tolerance ≤ 0.5 s).
- `boundaryWarnings({As, Mo}, s)` checks for a Lagna or Moon within `boundaryWarningArcmin` of a sign or nakshatra
  boundary.
- `sweUtcToJd` exists for `time/civil.ts` only. `sweJulday` serves `time/civil.ts` and the civil-date round-trip
  checks of `dumpExt/panchangaPeriods.ts` and `dumpExt/sky.ts`; `sweDeltaTSeconds` serves `time/civil.ts`,
  `timeInput.ts`, `unknownTime.ts` and `shadbala.ts` (`index.ts` re-exports it for the tests and the cross-check
  harness).

## Formatting (`@shared/format`)

- Pure and DOM-safe.
- `formatLongitude(lon, {style, rounding, secondsDecimals, script, numerals})` truncates by default and is
  bit-identical to `swe_split_deg`. `formatDecimal6` provides the decimal style. `formatTruncated(x, decimals)` is
  for other decimal quantities, such as distances, balances and percentages. Never use `toFixed` for displayed
  quantities: it rounds.
- Time helpers: `formatClock`, `formatPanchangaTime`, `formatDurationYmd(days, yearDays)`, `formatGhati`,
  `timelineX`, `wallPartsAt(jdUt, zone)` (display §9.6.0: nearest millisecond; `zone` is IANA, fixed or a
  birthplace clock).
- Never derive a sign or nakshatra from a formatted string.

## IPC (`@shared/api`)

`window.jyotish: JyotishApi`. Channel names are in `IPC`. Every method returns `Result<T>`, which is either
`{ok: true, value}` or `{ok: false, error: {code, message}}` with an `EngineErrorCode`. The main process maps
`TimeError`, `EphemerisError` and `SettingsError` by their `.code`.
- `expandDasha` carries the chart's `geo`, which is required when `core.positions.topocentric` is on, so that
  lazily expanded `trueSolarSidereal` boundaries match the eager ones (dashas Review log R2).
- With `trueSolarSidereal`, mahadashas whose boundaries need the Sun outside the ephemeris range are omitted, and
  the tree carries `DASHA_RANGE_LIMITED`. The chart itself never fails for this reason (dashas Review log R1).
