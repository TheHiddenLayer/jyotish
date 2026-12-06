# Engine core contracts (for module authors)

This note covers the core files: `src/shared/{types,constants,api,format}.ts` and
`src/engine/{settings,math,time,ephemeris}.ts`. The specs in `docs/spec/*.md` are the authority. Every rule in code
cites its spec section.

## Conventions (normative)

- Longitudes are **sidereal** degrees in `[0, 360)`. Signs are `0..11` (Aries = 0). Nakshatras are `0..26`, padas
  `1..4`. Weekdays are `0..6` (Sunday = 0). Planet codes are `Su Mo Ma Me Ju Ve Sa Ra Ke`, and the lagna is `As`
  (display §1). Specs that write `SU`/`La` map 1:1 onto these codes.
- Every interval is half-open `[lo, hi)`: a value exactly on a boundary belongs to the **later** segment.
- Use `math.ts` for all indexing. Do not write your own floor/modulo:
  - `norm`, `signIndex`, `degInSign`, `splitLongitude`, `arc`, `signedDiff`, `wrap180`, `partIndex(d, N)`
    (multiply first: `floor((d*N)/30)`), `nakshatraOf(lon)` (multiply first: `floor(λ·108/360)`), `countSigns`,
    `kthSign`, `weekdayAt`.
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
  `applyKpPreset(s)` is a UI-time preset (astro-core §5.3); the engine never re-applies it.
- Display settings (`DEFAULT_DISPLAY_SETTINGS`) live in `@shared/constants` so that the renderer can import them.

## Time (`time.ts`)

- Needs `initEphemeris` first: UTC → (jdTt, jdUt1) goes through `swe_utc_to_jd`.
- `resolveTime(input, settings)` returns a `TimeResolution`. Gaps and overlaps return `status: 'nonexistent' |
  'ambiguous'` with `candidates`, earlier UTC first, and no JD. A gap or overlap is never resolved silently.
  `input.offsetChoice` (verified against the candidates) or the batch setting
  `time.ambiguityResolution = earlier|later` resolves it.
- `requireResolved(r)` narrows the result or throws `TimeError('TIME_UNRESOLVED')`. Out-of-range civil dates
  (outside 1800-02-01 .. 2399-11-30) throw `TimeError('DATE_OUT_OF_RANGE')`.
- LMT-era IANA times use the birthplace longitude by default (astro-core §4.4). Indian zones before 1956 return
  `historicalAlternatives` and a warning.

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
  - `nextSunEvent(jd, geo, s, 'rise'|'set')` returns `null` when circumpolar.
  - `sunriseOnCivilDate`, `sunriseBefore` (the sunrise that starts the Hindu day containing `jdUt`),
    `sunTimesOnCivilDate`, `hinduDayAt(jdUt)` (includes the vara).
  - The definition comes from `core.sunrise.definition`, default `hinduGeometric`.
  - SE rise times vary by about 0.1 s with the search start. Never compare sunrise instants for exact equality.
- Combustion (astro-core §7.2): `combustion(jdUt, geo, bodies, s, warnings)`. The comparison is strict `<`. Sun and
  nodes are never combust. Kalamsha is used when selected; if it is undefined, the result falls back to longitude
  with a warning. Dignity code can consume this result directly.
- Events: `findStations(body, t0, t1, s)` and `findConjunctions(a, b, t0, t1, s)` (tolerance ≤ 0.5 s).
- `boundaryWarnings({As, Mo}, s)` checks for a Lagna or Moon within `boundaryWarningArcmin` of a sign or nakshatra
  boundary.
- `sweUtcToJd`, `sweJulday` and `sweDeltaTSeconds` exist for `time.ts` only.

## Formatting (`@shared/format`)

- Pure and DOM-safe.
- `formatLongitude(lon, {style, rounding, secondsDecimals, script, numerals})` truncates by default and is
  bit-identical to `swe_split_deg`. `formatDecimal6` provides the decimal style.
- Time helpers: `formatClock`, `formatPanchangaTime`, `formatDurationYmd(days, yearDays)`, `formatGhati`,
  `timelineX`, `jdUtToWallParts(jdUt, zone)`.
- Never derive a sign or nakshatra from a formatted string.

## IPC (`@shared/api`)

`window.jyotish: JyotishApi`. Channel names are in `IPC`. Every method returns `Result<T>`, which is either
`{ok: true, value}` or `{ok: false, error: {code, message}}` with an `EngineErrorCode`. The main process maps
`TimeError`, `EphemerisError` and `SettingsError` by their `.code`.
