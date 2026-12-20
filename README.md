# Jyotish

Jyotish is a desktop app for macOS that casts **Vedic (sidereal, Parāśarī) horoscopes**. It is built with Electron,
TypeScript and React.

Every value the app computes follows a rule written down in `docs/spec/*.md`, together with its source (BPHS,
Phaladīpikā, Sūrya Siddhānta, the Swiss Ephemeris documentation, the Indian Astronomical Ephemeris, and others).
Each value is also cross-checked against a separate Python implementation that was written from those specs alone.
Planet positions are checked against NASA/JPL's DE440 ephemeris.

The app computes; it does not interpret. It makes no predictions and gives no readings. It works fully offline and
makes no network calls while running.

![Overview: D1, Candra lagna and D9 charts, the graha table and the Candra inspector](docs/screenshots/0.2/overview.png)

## Download

**[Download the latest release](https://github.com/TheHiddenLayer/jyotish/releases/latest)** (macOS 13 Ventura or
later, on Apple Silicon: M1 or later):

1. Download `Jyotish-<version>-arm64.dmg` from the release page.
2. Open it and drag **Jyotish** onto **Applications**.
3. Open Jyotish from Applications. The app is not notarized by Apple, so macOS blocks the first launch:
   - macOS 15 (Sequoia) and later: click **Done** in the warning, then open **System Settings → Privacy &
     Security**, scroll down to the line about Jyotish and click **Open Anyway**, and confirm.
   - macOS 13 and 14: right-click Jyotish in Applications, choose **Open**, then click **Open** again.

   After that it opens normally. If macOS says the app is "damaged", run
   `xattr -dr com.apple.quarantine /Applications/Jyotish.app` in Terminal and open it again.
4. On first launch the app asks for a chart style and opens a sample chart. Your saved charts are encrypted with a
   key that macOS keeps in your login Keychain; if macOS asks whether Jyotish may use it, click **Always Allow**.

There is also a `.zip` with the same app, and `SHA256SUMS.txt` to check both downloads
(`shasum -a 256 -c SHA256SUMS.txt`). Intel Macs, Windows and Linux are not packaged yet; you can run from source
(below).

| Pañcāṅga Orrery | Bhāva River | Gocara Strands |
|---|---|---|
| ![Pañcāṅga Orrery: tithi, nakṣatra, yoga and karaṇa rings around the Sun and Moon](docs/screenshots/0.2/orrery.png) | ![Bhāva River: the daśā periods that link to bhāva 10, with gocara below](docs/screenshots/0.2/river.png) | ![Gocara Strands: Jupiter and Saturn crossing the natal Moon over two years](docs/screenshots/0.2/strands.png) |

## Running it

You need Node.js (v25 was used in testing) and npm. Electron is installed as a dev dependency.

```sh
npm install        # install dependencies
npm run dev        # start the app with live reload (electron-vite dev)
npm run build      # production bundles into out/
npm start          # run the production bundles (electron-vite preview)
```

Checks:

```sh
npm run typecheck  # TypeScript, main + renderer
npm run lint       # ESLint
npm test           # vitest: about 12,600 unit, rule-table, regression and integration tests
npm run e2e        # builds, then drives the real app with Playwright; screenshots go to dist-e2e/shots
```

The independent cross-check needs a Python 3 venv (`pip install -r oracle/requirements.txt`) and, for the JPL check,
`oracle/de440s.bsp` (32 MB, not committed) from https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp. Steps are in
`docs/ARCHITECTURE.md`. In the docs, `$PY` means that venv's `python` and `$SCRATCH` means a throwaway working folder
used during research (its scripts are not part of the repository).

```sh
python -I oracle/gen_cases.py 500 cases.json --seed 4242
node scripts/dump-ts.mjs cases.json ts.json
python -I oracle/dump.py cases.json py.json
python -I oracle/compare.py py.json ts.json --stats --require-match-pairs
#   expect "OK: no mismatches" and "match pairs: N pairs, 0 mismatches"
python -I oracle/jpl_check.py                                # JPL DE440 + published ayanamsa values
```

The latest results are in [`docs/VERIFICATION.md`](docs/VERIFICATION.md):

- 0 mismatches over 500 random and boundary charts (about 1.4 million values compared).
- Planets agree with JPL to ≤ 0.014″ and the Moon to ≤ 0.008″.
- All unit, integration and cross-check tests pass, and so does every functional check of the E2E run (about 21,000
  checks). On a busy machine some animation frame-time budgets are missed; those budgets and the measured figures are
  recorded in `docs/plan/SCOPE.md`.

## Packaging for macOS

```bash
npm run dist:mac
```

Produces, in `dist/`:
- `mac-arm64/Jyotish.app`: the application bundle (Apple Silicon)
- `Jyotish-<version>-arm64.dmg`: drag-to-Applications disk image (built by `scripts/make-dmg.sh` with `hdiutil`)
- `Jyotish-<version>-arm64-mac.zip`

How the bundle is laid out (`electron-builder.yml`):
- Swiss Ephemeris files and `places.json` are in `Contents/Resources/resources/`, outside the asar archive,
  because native code opens them.
- The `sweph` native module is unpacked from asar. Only its `darwin-arm64` prebuild ships.

Run the end-to-end suite against the packaged app with `npm run e2e:packaged`.

Notes:
- **Apple Silicon only.** sweph 2.10.4 ships no `darwin-x64` prebuild. An Intel or universal build would need sweph
  compiled from source for x64.
- **Ad-hoc signed, not notarized.** No Developer ID certificate was available. On the Mac that built it, the app
  opens normally. On another Mac, Gatekeeper blocks the first launch until it is allowed once (see Download above).
  To keep the build strictly ad hoc and off your keychain, build with
  `CSC_KEYCHAIN="$TMPDIR/none.keychain-db" npm run dist:mac`. To distribute properly, set `mac.identity` to a
  Developer ID Application certificate (the hardened runtime is already on) and add notarization credentials.
- **First launch is slower.** macOS verifies a newly signed binary once. Later launches are fast.
- **Shared data folder.** The dev build and the packaged app both use `~/Library/Application Support/Jyotish`, so
  saved charts and settings are shared between them.
- **Licence.** The Swiss Ephemeris is AGPL-3.0. Distributing this app means providing its source under the AGPL,
  or buying the Swiss Ephemeris Professional License.

## Features

**Instruments.** Ten drawings, each answering one question beside the tables it explains. Every one can be read as
text (Copy as text, screen readers) and used from the keyboard.
- **Pañcāṅga Orrery** (Pañcāṅga): where the day stands in the lunation, which of the five limbs runs now and how much
  of it is left; a day and a year view, drawn against the sky or locked to the Sun.
- **Bhāva River** (Daśā): in which Mahā-, Antar- and Pratyantardaśā the lord rules or occupies a chosen bhāva, with
  the slow grahas' transits of it underneath.
- **Gocara Strands** (Transit): two years of the slow grahas crossing the natal Moon or Lagna, with their own
  aṣṭakavarga strength, their stations and Śani's Moon-counted zones.
- **Varga Strata** (Vargas): which vargas carry each graha's Viṃśopaka score and which pull it down.
- **Kakṣyā Field** (Strength · Aṣṭakavarga): each graha's bindus around the zodiac, slot by slot.
- **Sandhi Ladder** (the birth-time chip, or ⌘K): which facts of the chart could change within the birth time's
  tolerance, and at which clock times.
- **Kāraka Ladder** (Jaimini): how far apart the grahas that decide the Cara kārakas are, and whether a rank could
  swap.
- **Bhāveśa Web** (Overview): where the lord of each bhāva sits and where the chains of lordship end.
- **Yoga Figures** (Yogas): which grahas and bhāvas make the selected yoga, and which conditions pass or fail.
- **Sūryāntara Dial** (Strength · Gati): how far each graha is from the Sun and where it is in its cycle with the
  Sun (combustion, retrogression).

**Charts**
- **Chart styles.** North Indian (diamond), South Indian (fixed signs) and East Indian (Bengal/Odisha).
- **Labels.** English, IAST or Devanāgarī, with Latin or Devanāgarī numerals.
- **Themes.** Light (parchment) and dark, and high-contrast versions of both (also following the macOS
  Increase contrast setting).
- **Tabs, library and search.** Several charts open in tabs; Home lists the saved charts. ⌘K finds charts, views,
  commands and settings; `?` lists every keyboard shortcut.
- **Accessibility.** Every chart has a "show as table" view.

**Birth data**
- **Place search.** Offline search over about 34,000 places (GeoNames cities ≥ 15,000 inhabitants). The search fills
  in coordinates and the IANA time zone.
- **Historical time.** Handles local mean time (LMT) before standard time and the Indian historical-time warning.
- **DST.** Asks you to choose when a clock time is ambiguous (DST overlap) or does not exist (DST gap).
- **Time entry.** A fixed UTC offset or LMT can be entered directly.
- **Unknown or uncertain birth time.** A chart can be cast without a birth time: every fact the time could change is
  marked open. With an assumed accuracy (say ±5 min), the app warns when a varga Lagna or another fact changes
  inside it.

**Calculations**
- **Rāśi and grahas.** Sidereal positions, speed, retrograde and stationary status, nakṣatra and pada, and dignity.
  Also combustion, graha yuddha (planetary war) and avasthās.
- **Bhāvas.** Bhāva (Śrīpati) and Chalit houses.
- **Vargas.** D1–D12, D16, D20, D24, D27, D30, D40, D45, D60, D81, D108, D144, plus D150 (experimental). The
  Ṣoḍaśavarga, vargottama and Viṃśopaka bala.
- **Daśās.**
  - Viṃśottarī to 5 levels (MD, AD, PD, SD, PrD).
  - Yoginī.
  - Aṣṭottarī, with an applicability check.
  - Chara (Jaimini; K.N. Rao or BPHS variant).
- **Pañcāṅga.**
  - Birth and day pañcāṅga: vāra, tithi, nakṣatra, yoga and karaṇa, each with its end time.
  - Sunrise and sunset; amānta and pūrṇimānta month, including adhika and kṣaya months.
  - Vikrama and Śaka years and the samvatsara; ayana, ṛtu and the solar month.
  - Rāhu kālam, Yamagaṇḍa, Gulika kālam, Abhijit, horās and choghaḍiyā.
- **Aṣṭakavarga.** BAV and SAV, with trikoṇa and ekādhipatya reductions.
- **Strength.**
  - Ṣaḍbala: sthāna, dig, kāla, ceṣṭā, naisargika and dṛk.
  - Bhāva bala.
  - Iṣṭa and kaṣṭa phala.
- **Jaimini.**
  - Chara kārakas.
  - Ārūḍhas A1–A12 and upapada.
  - Rāśi dṛṣṭi.
  - Special lagnas: horā, ghaṭī, bhāva, śrī, prāṇapada and varṇada.
  - Upagrahas: Gulika, Māndi, Dhūma, Vyatīpāta, Pariveṣa, Indracāpa and Upaketu.
- **Transits.** Gocara for any instant: a transit wheel (natal and transit rings), the gocara table and Gocara
  Strands.
- **Yogas.** A catalogue of yogas, each with its conditions shown as passing or failing, and the functional natures
  of BPHS ch. 34.
- **Compare.** Aṣṭakūṭa matching (the eight kūṭas, out of 36 guṇas) of the open chart with a saved one.

**Settings and files**
- **Settings.** Every calculation convention where traditions differ is a setting. Each setting cites its spec
  section, and "Find a setting" searches them.
- **Saved charts.** Versioned JSON files (`schemaVersion`), with migration of older files, encrypted at rest with a
  key held in the macOS Keychain. Only birth data is stored; results are recomputed when a chart is opened.

## Calculation defaults and their sources

Where sources disagree, the app uses a documented default and offers the alternatives as settings. It never picks one
silently. Specs are cited as `<spec> §<section>`. The full rule text and citations are in `docs/spec/`.

| Quantity | Default | Source | Alternatives (setting) |
|---|---|---|---|
| Ephemeris | Swiss Ephemeris 2.10.04 files, 1800–2400 CE (no Moshier fallback) | astro-core §1.3, SE docs | none |
| Zodiac / ayanāṃśa | **Lahiri** (Chitrapaksha, as in the Indian Astronomical Ephemeris and Rashtriya Panchang) | astro-core §2.3, Calendar Reform Committee 1955 | LAHIRI_ICRC, LAHIRI_1940, LAHIRI_VP285, TRUE_CITRA, KRISHNAMURTI (+VP291), RAMAN, YUKTESHWAR, TRUE_PUSHYA, TRUE_REVATI, SURYASIDDHANTA, SS_CITRA, USER (`core.ayanamsa.mode`) |
| Positions | Geocentric apparent longitude of date | astro-core §2.1 | topocentric (`core.positions.topocentric`) |
| Lunar nodes | **Mean** Rāhu; Ketu = Rāhu + 180°; always retrograde | astro-core §3.2 (Sūrya Siddhānta mean motion) | true/osculating (`core.nodes.type`) |
| Houses | Whole-sign rāśi chart; Śrīpati bhāvas | astro-core §5.2–5.3 | equal-from-madhya, Placidus, Porphyry; KP preset (`core.kp.enabled`) |
| Sunrise | **Hindu geometric**: disc centre on the true horizon, no refraction | astro-core §6.1 (Sūrya Siddhānta practice; SE `BIT_HINDU_RISING`) | disc centre refracted, upper limb refracted (Drik "edge") (`core.sunrise.definition`) |
| Day | Sunrise to sunrise | astro-core §6.2, SS 1.36 | none |
| Combustion orbs | Mo 12°, Ma 17°, Me 14°/12° (retro), Ju 11°, Ve 10°/8°, Sa 15° | astro-core §7.2 (SS 9.6–9.9) | kālāṃśa measure, Saturn 16° |
| Vargas | Parāśara schemes (D2 Parāśara horā, D3 Parāśara drekkāṇa, D60 counted from the sign) | vargas §3 (BPHS ch. 6) | Parivṛtti, Jagannātha, Somanātha, Kāśīnātha, … (`vargas.*`) |
| Viṃśottarī | Moon seed; balance by longitude; **sidereal year 365.256363004 d** | dashas §1 (BPHS ch. 46) | Julian, Gregorian, tropical, sāvana (360 d), true solar, custom year; balance by time |
| Yoginī / Aṣṭottarī / Chara | Proportional sub-periods; Aṣṭottarī applies when Rāhu, not in the lagna, is in a kendra or koṇa from the lagna lord (BPHS 46.17–20); Chara as K.N. Rao | dashas §2–5 (BPHS 46, 51; AIFAS) | equal split; other applicability rules; BPHS Chara |
| Ayana / ṛtu | Sidereal ayana; lunar ṛtu | panchanga §2.1 | tropical ayana; solar (sidereal or tropical) ṛtu |
| Horā | Unequal (day/12, night/12) | panchanga §15.4 | equal 60-minute horās |
| Aṣṭakavarga | BPHS bindu tables; SAV without the lagna | strength §A (BPHS ch. 66–72) | other variants |
| Ṣaḍbala | BPHS ch. 27 with Santhanam's notes; ceṣṭā from the Meeus mean model | strength §B | see the disputed items below |
| Kārakas | 8 chara kārakas (including Rāhu) | jaimini-misc §3 (BPHS ch. 32) | 7-kāraka schemes (`jaimini.karaka.scheme`) |

**Disputed rules.** For each of these, the default and its alternative are a setting. Details are in
`docs/VERIFICATION.md` §3.

| Setting | Default | Alternative |
|---|---|---|
| `strength.drishti.specialModel` | Santhanam's +15/+30/+45 special aspects | `bphsVerse`, `pvrOverride` |
| `strength.shadbala.paksha.moonMode` | `byNature` | `alwaysBenefic` |
| `strength.shadbala.abdaMasa.aharganaCount` | `elapsed` | `inclusive` |
| `vargas.vimshopaka.saptavargaWeights` | `santhanamTable` | `chapter6Order` |
| `jaimini.varnada.finalCountBy` | `lagnaParity` | `resultParity` |

## License

Copyright (C) 2026 TheHiddenLayer

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General
Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any
later version. It is distributed WITHOUT ANY WARRANTY; see [`LICENSE`](LICENSE) for the full text.

AGPL-3.0 is required here because the app links the Swiss Ephemeris under its AGPL option (see below). Bundled
third-party data and fonts keep their own licences.

## Data and licenses

- **Swiss Ephemeris** (Astrodienst AG), used through the `sweph` npm binding, together with the `.se1` data files in
  `resources/ephe/`.
  - Licence. Swiss Ephemeris is **dual-licensed**: the GNU Affero GPL v3 (AGPL), or the commercial Swiss Ephemeris
    Professional License. The `sweph` binding is offered under AGPL-3.0-or-later or LGPL-3.0-or-later, but that
    does not change the licence of the Swiss Ephemeris library it contains.
  - What it means for you. If you distribute this app, or offer it to users over a network, under the AGPL, you
    must make the complete corresponding source code of the whole app available under the AGPL. To distribute a
    closed-source or proprietary build, you must buy a Swiss Ephemeris professional licence from Astrodienst.
- **GeoNames** place data (`resources/geo/cities15000.txt`, `admin1CodesASCII.txt` and `countryInfo.txt`, and the
  derived `places.json`), licensed under **Creative Commons Attribution 4.0 (CC BY 4.0)**. Place data © GeoNames
  (https://www.geonames.org/). Any redistribution must keep this attribution. The app shows it in the Credits section
  of the "?" help dialog.
- **JPL DE440** (`oracle/de440s.bsp`) is a US-government work and is public domain. It is used **only in tests** and
  in the verification oracle. It is not bundled into the app and the app never reads it.
- **IANA time zone database** (public domain), through luxon and the ICU data in Electron.
- **Fonts.** Inter, Source Serif 4 and Noto Sans Devanagari (SIL Open Font License 1.1), bundled as woff2 subsets in
  `src/renderer/src/assets/fonts/` with their licence (`OFL.txt`); the Inter latin subset is a Modified Version (its
  `tnum` lookups), as `OFL.txt` records.
- Other npm dependencies, such as luxon (MIT) and React (MIT), are under their own licences in `node_modules/`.

## Limitations

- **No interpretation.** The app does not provide predictions or readings, and does not judge results.
- **Date range.** Charts work only for 1800–2400 CE, the range of the bundled ephemeris files. Outside this range
  the app reports an error, or limits the daśā tree, instead of computing.
- **Platform.** Developed and tested on macOS only. There are no signed, notarized or packaged installers, and
  Windows and Linux builds are untested.
- **Unverified points in the sources.** Some conventions rest on secondary sources or on readings of the texts that
  could not be confirmed. The spec registers mark these UNVERIFIED or DISPUTED.
  - Jagannātha Hora's defaults were never observed directly, so the app does not claim JHora parity.
  - Indian civil time before 1955 is uncertain.
  - The sources of some vargas are uncertain: D150 and Somanātha D3 (EXPERIMENTAL), and D5, D6, D8, D11, D81, D108
    and D144 (secondary sources only; shown with an UNVERIFIED badge).
  - The northern samvatsara rule is fitted to 2024–2030 Drik Panchang values.
- **Historical birth times.** For old records, check whether the time was standard time, local mean time or a
  railway or city time. Then enter a fixed offset or LMT if needed.
- **Kālacakra daśā** is not implemented.
- **Western/tropical features** are deliberately absent.
