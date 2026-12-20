"""Registry of the cross-check dump sections owned by oracle modules (docs/ARCHITECTURE.md "Extension registry").

Shared by oracle/dump.py (which section function to call) and oracle/compare.py (whose TOLERANCE hook applies).
Frozen with dump.py (plan C2; reopened once by package IC, docs/spec/redesign/IC.md §13): a package adds its section
by implementing the registered function in its own module, never by editing this file.
"""

# dump key -> list of (module, function) candidates, tried in order
EXTERNAL = {
    "vimshottari": [("dashas", "vimshottari"), ("dasha", "vimshottari")],
    "panchanga": [("panchanga", "panchanga")],
    "panchanga-ext": [("panchanga_ext", "panchanga_ext")],  # ARCHITECTURE "Extension: panchanga-ext"
    "ashtakavarga": [("strength", "ashtakavarga"), ("ashtakavarga", "ashtakavarga")],
    "shadbala": [("strength", "shadbala"), ("shadbala", "shadbala")],
    "dashas-ext": [("dashas_ext", "dashas_ext")],  # ARCHITECTURE "Extension: dashas-ext"
    "strength-ext": [("strength_ext", "strength_ext")],  # ARCHITECTURE "Extension: strength-ext"
    # Extension registry (plan C2): null on both sides until the owning package lands.
    "time-ext": [("timeinput", "time_ext")],  # E4c
    "sky-ext": [("sunwin", "sky_ext")],  # E5
    "panchanga2-ext": [("panchanga_periods", "panchanga2_ext")],  # E6b
    "graha-ext": [("dignity", "graha_ext")],  # E7a
    "avastha-ext": [("avastha", "avastha_ext")],  # E7c
    "jaimini2-ext": [("jaimini", "jaimini2_ext")],  # E8
    "points-ext": [("points", "points_ext")],  # E9
    "functional-ext": [("functional", "functional_ext")],  # E10a
    "yogas-ext": [("yogas", "yogas_ext")],  # E10b
    "matching-ext": [("matching", "matching_ext")],  # E11
    "sensitivity-ext": [("sensitivity", "sensitivity_ext")],  # E12
    "transits-ext": [("transits", "transits_ext")],  # E13a
    "unknown-ext": [("unknown_time", "unknown_ext")],  # E15
    "panchanga-birth-ext": [("panchanga_ext", "panchanga_birth_ext")],  # E6a (panchanga §8.4)
    # Instrument keys (IC §13): omitted from the dump, not null, until the owning IR package lands (OMIT_UNTIL_LANDED).
    "series-ext": [("series", "series_ext")],  # IR-SKY: GO4 (+SU2), PA1
    "panchanga-cycle-ext": [("panchanga_cycle", "panchanga_cycle_ext")],  # IR-PA: PA2 + PA4, PA5
    "calendar-year-ext": [("calendar_year", "calendar_year_ext")],  # IR-PA3: PA3
    "transit-spans-ext": [("transit_spans", "transit_spans_ext")],  # IR-GO: GO1, GO2, GO3, GO5
    "synodic-ext": [("synodic", "synodic_ext")],  # IR-SU: SU1
    "bhavesha-ext": [("bhavesha", "bhavesha_ext")],  # IR-OV: OV1 + OV2
    "bhava-links-ext": [("bhava_links", "bhava_links_ext")],  # IR-DA: DA1
    "dasha-window-ext": [("dasha_window", "dasha_window_ext")],  # IR-DA: DA2, DA3
    "sensitivity-window-ext": [("sensitivity", "sensitivity_window_ext")],  # IR-BT: BT1, BT2, VA1, VA2 (BT5 unit-tested on both sides, IR-BT §12 Q7)
    "karaka-stability-ext": [("karaka_stability", "karaka_stability_ext")],  # IR-JA: JA1, JA2, JA3, JA4
    "av-trace-ext": [("strength", "av_trace_ext")],  # IR-AV: AV1–AV4 (AV6 is compared by unknown-ext; IR-AV §9, §12 Q10)
}

# Extension keys, in dump order after "dashas-ext" (= src/engine/dumpExt/index.ts DUMP_EXT_KEYS)
EXT_KEYS = [
    "time-ext", "sky-ext", "panchanga2-ext", "graha-ext", "avastha-ext", "jaimini2-ext", "points-ext",
    "functional-ext", "yogas-ext", "matching-ext", "sensitivity-ext", "transits-ext", "unknown-ext",
    "panchanga-birth-ext",
    "series-ext", "panchanga-cycle-ext", "calendar-year-ext", "transit-spans-ext", "synodic-ext", "bhavesha-ext",
    "bhava-links-ext", "dasha-window-ext", "sensitivity-window-ext", "karaka-stability-ext", "av-trace-ext",
]

# IC §13 "Omitted until landed": an extension key listed here whose function dump.py cannot find is left out of every
# case's dump (one note per run), never null, so compare.py and its null_sections rule see nothing there until both
# sides land it. A landed function that raises still gives null, and a key not listed here without a function is null.
OMIT_UNTIL_LANDED = (
    "series-ext", "panchanga-cycle-ext", "calendar-year-ext", "transit-spans-ext", "synodic-ext", "bhavesha-ext",
    "bhava-links-ext", "dasha-window-ext", "sensitivity-window-ext", "karaka-stability-ext", "av-trace-ext",
)

# Keys computed by dump.py's core_dump, and the module whose VARIANTS declares the calc variants each implements
CORE_OWNERS = {
    "ayanamsa": "astro", "bodies": "astro", "vargas": "vargas", "nakshatra": "astro",
    "karakas": "jaimini", "arudhas": "jaimini", "special_lagnas": "jaimini", "upagrahas": "jaimini",
}

# Canonical key order of a dumped case (= src/engine/dump.ts CanonicalDump, test/integration/dump.test.ts)
KEY_ORDER = (["id", "ayanamsa", "bodies", "vargas", "nakshatra", "vimshottari", "panchanga", "panchanga-ext",
              "ashtakavarga", "shadbala", "strength-ext", "karakas", "arudhas", "special_lagnas", "upagrahas",
              "dashas-ext"] + EXT_KEYS)
