# Jyotish Desktop — Goal Frame

GOAL:
A macOS-runnable Electron desktop application ("Jyotish") that casts Vedic (sidereal, Parashari) horoscopes
whose every computed value is traceable to a cited classical/astronomical rule and is cross-checked
against an independent implementation, presented in traditional chart forms with modern enhancements.

CONTEXT:
- Project root: `jyotish/` (this folder). Greenfield.
- Ephemeris: Swiss Ephemeris via npm `sweph@2.10.4` (N-API prebuilt, works in Node 25 and Electron without rebuild).
  Data files present: `resources/ephe/sepl_18.se1, semo_18.se1, seas_18.se1` (1800–2400 CE).
- Places: `resources/geo/cities15000.txt` (GeoNames, CC-BY 4.0) incl. IANA timezone column.
- Independent oracle env (Python 3.14 venv): `/private/tmp/claude-502/s/678853720157/scratchpad/venv/bin/python`
  with `skyfield` + `pyswisseph`; JPL `oracle/de440s.bsp` for an ephemeris independent of Swiss Ephemeris.
- Specs (research output, authoritative for implementation): `docs/spec/*.md`.

CONSTRAINTS:
- Vedic only. No tropical/Western features (tropical longitudes may appear only as an internal/debug value).
- Every rule implemented must cite its source in the spec (BPHS chapter/verse, Phaladeepika, Surya Siddhanta,
  Swiss Ephemeris docs, Indian Astronomical Ephemeris). Where traditions disagree, implement a documented default
  and expose the alternative as a setting — never silently pick.
- Engine is pure TypeScript, deterministic, no UI imports; runs in Node for tests and in Electron main process.
- Electron security: contextIsolation on, nodeIntegration off, sandboxed renderer, IPC via typed preload bridge, strict CSP.
- Offline: no network calls at runtime.
- No suppressing lint/type errors to get green.

PRIORITY: 1. correctness  2. traceability to sources  3. traditional fidelity of display  4. UX polish  5. performance

PLAN:
1. Research workflow — parallel topic researchers write `docs/spec/*.md` with rules, formulas, citations,
   conventions/settings, and reference test vectors; adversarial critics try to refute each spec; fixes applied.
2. Build workflow — scaffold (electron-vite + React + TS + vitest), then engine modules in parallel against specs,
   then UI (North/South/East Indian charts, vargas, dashas, panchanga, ashtakavarga, shadbala, transits).
3. N-version verification — independent Python implementations written from specs only (blind to TS code),
   diffed against the TS engine over many random charts; JPL DE440 oracle for positions; published reference values.
4. Goal-check loop — each DONE WHEN item checked by an agent; failures fixed; repeat until all pass or reported.

DONE WHEN:
  Static:
    - `npm run typecheck` clean; `npm run lint` clean (no disables without written reason)
  Build:
    - `npm run build` produces Electron bundles with no warnings that indicate errors
  Unit:
    - `npm test` green; engine modules each have rule-table tests derived from spec text
  Correctness (cross-check):
    - Sidereal positions agree with JPL DE440 (skyfield) minus Lahiri ayanamsa to < 1 arcsec (planets), < 2 arcsec (Moon) over 200+ random instants 1900–2100
    - Lahiri ayanamsa matches published Indian Astronomical Ephemeris / Swiss Ephemeris reference values
    - Vargas D1–D60 (Shodashavarga + extras), Vimshottari (5 levels), panchanga elements + end times, sunrise/sunset,
      ashtakavarga (BAV/SAV), shadbala, chara karakas, arudhas, special lagnas, upagrahas:
      zero mismatches vs independent Python implementation across 500 random charts (tolerances stated per quantity)
    - Known-chart regression vectors (documented in spec, with source) pass
  E2E:
    - App launches (`npm run dev` / built app), a chart can be created from a city search + date/time,
      all views render; screenshots captured; no console errors
  Observability:
    - No error-level logs in main or renderer during the E2E run
  Boundary:
    - Saved chart file format versioned (JSON with `schemaVersion`)
  Cannot-verify:
    - Interpretive/predictive judgment quality; Windows/Linux packaging; code signing/notarization
  Escalation:
    - None required (local greenfield project)

OUTPUT: see `docs/VERIFICATION.md` (written at end).
