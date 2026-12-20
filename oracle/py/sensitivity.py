"""Independent oracle: birth-time sensitivity in time units (plan package E12), and the "sensitivity-ext" section.

Written only from docs/spec/astro-core.md §1.4-§1.4.14 (cited AC §x) and docs/spec/vargas.md §1.3, §2-§4 (cited V §x),
with the external vectors of test/fixtures/external/E12.json. The TypeScript sources and diff of package E12 were not
read (N-version discipline, plan-fixes §0.2 rule 2). Fix round 1 (2026-12-07): the AC §1.4.7 clock labels
(birth_wall_ms_ishtakala, zone_offset_fn, clock_fn, clock_wall_ms, label) were rewritten from the revised spec text
by the E12 fix agent, with zoneinfo as this side's independent zone data.
Builds on the oracle's own astro.py (Lagna, Moon, sidereal mode, Vedic day), sunwin.py (canonical sunrises R(n)) and
vargas.py (default varga rules, splitLongitude, partIndex).

What is computed (AC §1.4.1). For each discrete fact, on the 1 ms grid jd(k) = jdUt + k/86400000 (AC §1.4.3):
    nextMs = min { k : 1 <= k <= H, c(k) != v0 }                      or None
    prevMs = 1 + max { j : -H <= j <= -1, c(j) != v0 }               or None
    W      = [ k : -U_ms < k <= U_ms and c(k) != c(k-1) ]            (None when it holds more than 16 changes)
    status = stable iff W empty; belowResolution iff W non-empty, both edges non-null and nextMs - prevMs < 2 U_ms;
             unstable otherwise
The facts are the Lagna in every charted varga (only when |lat| + eps_true < 89.99°), moonSign, moonNakshatra,
moonPada and vara (only when the birth's Vedic day has a vara). Values are the classifications c themselves: the
oracle's varga rules on the sidereal Lagna, signIndex / JM §10.1 q on the chart's Moon, vedicDayAt(t).vara.

Method (this module's own; AC §1.4.5 is non-normative). The Lagna and the Moon are monotone (AC §1.4.4), so for a
boundary longitude b the grid instant at which the fact first reaches b is found by INTEGER bisection over the fact's
whole span [-H, H] on the unwrapped arc A(k) = norm(lambda(k) - lambda(-H)) (which is < 360° over the span: the Lagna
covers < 360° in 12 h, the Moon < 50° in 72 h). The boundary b itself comes from the part partition of the varga
(V §1.3: a sign can change only at a part start whose sign differs from the preceding part's), found with the
classification's own arithmetic (splitLongitude, partIndex, the D30 strict '<' segments, JM §10.1 q). The bisection
result is then snapped with the classification c itself (AC §1.4.5 step 5), so every reported edge is a boundary of the
predicate on the grid (INV-059). One root per distinct boundary longitude serves every varga (memoised), and every
Lagna / Moon longitude is memoised per grid instant. The vara edges are the instants where c can change: every canonical
sunrise R(n), and R(n) + 1 where R(n + 1) does not exist (AC §6.4.2 end = nextSunrise ?? sunrise + 1); each is
snapped to the first grid instant at or after it, as in AC §1.4.5 "Vara". Each day's vara is read with the date-line
shift k_n of the clock in force at its own sunrise (AC §1.4.5 "Vāra", E4b/E15 fix round 5), so a sunrise whose day has
the vara of the day before it is no edge.

Settings (flat dotted CalcSettings paths): SENS_DEFAULTS below, and astro.SKY_DEFAULTS for the ayanamsa, the Moon frame
and the sunrise; both overlaid with the current dump case's calc patch (py/dump_settings.py) and then explicit
overrides. VARIANTS declares exactly the AC §1.4.10 leaves.

Instrument package IR-BT (docs/spec/redesign/IR-BT.md, cited IR-BT §x), written from that spec delta only (with V §2,
§5, §5.1 and AC §1.4); the TypeScript of the package was not read:
- BT1 `sensitivity_window`: the chart's facts (every field the chart's, so the status is relative to U) with `changes`
  over (-W, W], at most MAX_BT1_CHANGES (None beyond), from the same fact evaluators as `compute` (IR-BT §2.2).
- BT2 `part_name`: the V §5 / §5.1 part names, written here from the spec's tables (vargas.py has none), attached to
  every BT1 Lagna change and every VA1 change under the varga's default method (IR-BT §3.1).
- VA1 `varga_cells`: the varga sign changes of the nine grahas on the grid in (-U, U], every charted varga (IR-BT §5).
  This module's own method: the speed sampled every VA1_STEP_MS and each sign change of it bisected on the grid (the
  stations), and on each monotonic piece every part a varga enters found by integer bisection on its part index, the
  classification's own arithmetic, so no snap is needed.
- BT5 `wall_at`: AC §1.4.7's wall(k) at each requested offset (IR-BT §4).
- `sensitivity_window_ext`: the "sensitivity-window-ext" dump section (IR-BT §9), with VA2 from
  unknown_time.vimshopaka_day_range.
"""

import copy
import math
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

import astro
import dump_settings
import sunwin
import timeinput as TI
import unknown_time
import vargas as V

# ---------------------------------------------------------------------------------------------------------------------
# Constants (AC §1.4.2, §1.4.3, §1.4.4, §1.4.8)
# ---------------------------------------------------------------------------------------------------------------------

MS_PER_DAY = 86400000
LAGNA_HORIZON_MS = 21600000  # AC §1.4.3: 6 h, PF E12 item 1
MOON_HORIZON_MS = 129600000  # AC §1.4.3: 36 h, longer than the longest nakshatra
MAX_WINDOW_CHANGES = 16  # AC §1.4.3: W with more changes is reported as None
POLAR_LIMIT_DEG = 89.99  # AC §1.4.4: Lagna facts iff |lat| + eps_true < 89.99°
DEFAULT_UNCERTAINTY_SEC = 300  # AC §1.4.2 / §1.4.9
MAX_UNCERTAINTY_SEC = 21600  # AC §1.4.9: whole seconds 0..21600
TIME_ACCURACY_PRESETS = (0, 5, 15, 30, 60)  # AC §1.4.2: input.timeAccuracyMin values
WARNING_SOURCE = "astro-core §1.4.8"

# AC §1.4.1 / V §2, §4: chart varga order (SHODASHAVARGA_KEYS, then EXTRA_VARGA_KEYS; D150 only with
# vargas.experimental)
SHODASHAVARGA_KEYS = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40",
                      "D45", "D60"]
EXTRA_VARGA_KEYS = ["D5", "D6", "D8", "D11", "D81", "D108", "D144", "D150"]

# Settings this module reads (besides astro.SKY_DEFAULTS), with their defaults for NEW settings
SENS_DEFAULTS = {
    "core.birthTimeUncertaintySec": DEFAULT_UNCERTAINTY_SEC,  # AC §1.4.9
    "vargas.experimental": False,  # V §4 (D150)
    "vargas.d2.method": "parashara",  # V §3.1
    "vargas.d3.method": "parashara",  # V §3.2
    "vargas.d60.countFrom": "sign",  # V §3.6
    "vargas.shashtiamsa.natureSource": "santhanam",  # V §5.1 (IR-BT §3.1: the D60 names' order in even signs)
}
D2_METHODS = ("parashara", "parivritti", "pvrEvenReverse", "kashinatha", "suprajarama")
D3_METHODS = ("parashara", "jagannatha", "parivritti", "somanatha")
D60_COUNT_FROM = ("sign", "aries")
NATURE_SOURCES = ("santhanam", "phaladeepika")

# AC §1.4.10: the section declares exactly these leaves. `core.ayanamsa.mode` is one of them: this section's own Lagna
# and Moon use the patched ayanamsa (astro.sky_settings + apply_sidereal_mode), as the spec requires. Consequence:
# oracle/tests/test_dump_registry.py::test_dump_case_calc_variants, which still uses core.ayanamsa.mode as its example
# of a leaf that NO section implements, reports sensitivity-ext as non-null. That premise is out of date for this
# section; the request to INT to give the test another example leaf is the one recorded at astro.PENDING_LEAVES.
VARIANTS = {"sensitivity-ext": [
    "core.birthTimeUncertaintySec",
    "vargas.experimental",
    "core.positions.topocentric",
    "vargas.d2.method",
    "vargas.d3.method",
    "vargas.d60.countFrom",
    "core.sunrise.definition",
    "core.ayanamsa.mode",
], "sensitivity-window-ext": [  # IR-BT §9: exactly the leaves of oracle/variants/sensitivityWindow.json
    "core.birthTimeUncertaintySec",
    "vargas.experimental",
    "core.positions.topocentric",
    "core.nodes.type",
    "vargas.d2.method",
    "vargas.d3.method",
    "vargas.d60.countFrom",
    "vargas.shashtiamsa.natureSource",
    "vargas.vimshopaka.saptavargaWeights",
    "vargas.vimshopaka.includeNodes",
    "vargas.vimshopaka.dignityMode",
    "vargas.vimshopaka.horaSpecial",
    "vargas.vimshopaka.grading",
    "core.sunrise.definition",
    "core.ayanamsa.mode",
]}


# ---------------------------------------------------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------------------------------------------------


def _is_int_value(v):
    return (isinstance(v, int) and not isinstance(v, bool)) or (isinstance(v, float) and v.is_integer())


def sens_settings(overrides=None):
    """SENS_DEFAULTS, then the current dump case's calc patch, then `overrides` (only SENS keys are taken from it).
    Validated (AC §1.4.9 range; V §3 method values)."""
    s = {k: dump_settings.value(k, v) for k, v in SENS_DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k in SENS_DEFAULTS:
            s[k] = v
    u = s["core.birthTimeUncertaintySec"]
    if not (_is_int_value(u) and 0 <= u <= MAX_UNCERTAINTY_SEC):
        raise ValueError("invalid core.birthTimeUncertaintySec %r (whole seconds 0..21600)" % (u,))
    s["core.birthTimeUncertaintySec"] = int(u)
    if not isinstance(s["vargas.experimental"], bool):
        raise ValueError("invalid vargas.experimental %r" % (s["vargas.experimental"],))
    if s["vargas.d2.method"] not in D2_METHODS:
        raise ValueError("invalid vargas.d2.method %r" % (s["vargas.d2.method"],))
    if s["vargas.d3.method"] not in D3_METHODS:
        raise ValueError("invalid vargas.d3.method %r" % (s["vargas.d3.method"],))
    if s["vargas.d60.countFrom"] not in D60_COUNT_FROM:
        raise ValueError("invalid vargas.d60.countFrom %r" % (s["vargas.d60.countFrom"],))
    if s["vargas.shashtiamsa.natureSource"] not in NATURE_SOURCES:
        raise ValueError("invalid vargas.shashtiamsa.natureSource %r" % (s["vargas.shashtiamsa.natureSource"],))
    return s


def split_overrides(overrides):
    """(sens overrides, sky overrides) of a flat {dotted path: value} dict; an unknown path raises KeyError."""
    sens, sky = {}, {}
    for k, v in (overrides or {}).items():
        if k in SENS_DEFAULTS:
            sens[k] = v
        elif k in astro.SKY_DEFAULTS:
            sky[k] = v
        else:
            raise KeyError("sensitivity oracle: unsupported setting %s" % k)
    return sens, sky


def resolve_uncertainty(time_accuracy_min, setting_sec):
    """AC §1.4.2: (U_sec, source). input.timeAccuracyMin (0, 5, 15, 30 or 60) when present, else the setting."""
    if time_accuracy_min is not None:
        if time_accuracy_min not in TIME_ACCURACY_PRESETS or isinstance(time_accuracy_min, bool):
            raise ValueError("invalid timeAccuracyMin %r" % (time_accuracy_min,))
        return int(time_accuracy_min) * 60, "chart"
    return int(setting_sec), "settings"


def charted_vargas(sens):
    """AC §1.4.1: the vargas the chart computes, in chart order (D150 only with vargas.experimental)."""
    extra = EXTRA_VARGA_KEYS if sens["vargas.experimental"] else [k for k in EXTRA_VARGA_KEYS if k != "D150"]
    return SHODASHAVARGA_KEYS + extra


# ---------------------------------------------------------------------------------------------------------------------
# Varga classification with the chart's methods (V §2, §3.1, §3.2, §3.6, §4)
# ---------------------------------------------------------------------------------------------------------------------

# V §1.1 sign lords (index = sign)
SIGN_LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]
# V §3.1 Kashinatha day-strong (Sun's hora) and night-strong (Moon's hora) sign of each lord
KASHINATHA_DAY = {"Su": 4, "Mo": 3, "Ma": 7, "Me": 5, "Ju": 11, "Ve": 6, "Sa": 10}
KASHINATHA_NIGHT = {"Su": 4, "Mo": 3, "Ma": 0, "Me": 2, "Ju": 8, "Ve": 1, "Sa": 9}
# V §3.1 RS-D2 table (`suprajarama`): sign -> (half 0, half 1)
SUPRAJARAMA = [(7, 9), (1, 11), (5, 0), (3, 6), (4, 2), (2, 3), (6, 4), (0, 5), (11, 1), (9, 7), (10, 8), (8, 10)]
# V §3.2 jagannatha: the movable sign of the element, by s % 4 (fire Ar, earth Cp, air Li, water Cn)
JAGANNATHA_START = [0, 9, 6, 3]


def _is_odd_sign(s):
    """V §1.1: odd sign <=> s % 2 == 0 (Aries = 1 = odd)."""
    return s % 2 == 0


def d2_sign(s, p, method):
    """V §2 / §3.1: D2 sign of part p (0, 1) of sign s."""
    if method == "parashara":
        return 4 if (p == 0) == _is_odd_sign(s) else 3
    if method == "parivritti":
        return (2 * s + p) % 12
    if method == "pvrEvenReverse":
        return (2 * s + p) % 12 if _is_odd_sign(s) else (2 * s + 1 - p) % 12
    if method == "kashinatha":
        lord = SIGN_LORD[s]
        sun_hora = (p == 0) == _is_odd_sign(s)
        return KASHINATHA_DAY[lord] if sun_hora else KASHINATHA_NIGHT[lord]
    if method == "suprajarama":
        return SUPRAJARAMA[s][p]
    raise ValueError("vargas.d2.method %r" % (method,))


def d3_sign(s, p, method):
    """V §2 / §3.2: D3 sign of part p (0..2) of sign s."""
    if method == "parashara":
        return (s + 4 * p) % 12
    if method == "jagannatha":
        return (JAGANNATHA_START[s % 4] + 4 * p) % 12
    if method == "parivritti":
        return (3 * s + p) % 12
    if method == "somanatha":
        k = s // 2
        return (3 * k + p) % 12 if _is_odd_sign(s) else (11 - 3 * k - p) % 12
    raise ValueError("vargas.d3.method %r" % (method,))


def varga_sign(lon, key, sens):
    """The chart's varga sign of a sidereal longitude (AC §1.4.1 c(t) for the `lagna` fact of varga `key`).

    Default methods: vargas.varga_sign. Variants (V §3.1, §3.2, §3.6) from the same splitLongitude / partIndex."""
    if key == "D2" and sens["vargas.d2.method"] != "parashara":
        s, d = V.split_longitude(lon)
        return d2_sign(s, V.part_index(d, 2), sens["vargas.d2.method"])
    if key == "D3" and sens["vargas.d3.method"] != "parashara":
        s, d = V.split_longitude(lon)
        return d3_sign(s, V.part_index(d, 3), sens["vargas.d3.method"])
    if key == "D60" and sens["vargas.d60.countFrom"] == "aries":
        _s, d = V.split_longitude(lon)
        return V.part_index(d, 60) % 12  # V §3.6: p mod 12
    return V.varga_sign(lon, key)


# V §2.1: D30 segment starts (degrees in sign) by parity; the segment of d is the first whose end exceeds d (strict '<')
D30_STARTS_ODD = [0.0, 5.0, 10.0, 18.0, 25.0]
D30_STARTS_EVEN = [0.0, 5.0, 12.0, 20.0, 25.0]


class Partition:
    """The parts of one classification around 360°: start longitude and value of each part, in zodiacal order, and
    `of(lon)` -> the part index, with the classification's own arithmetic (V §1.2, §1.3, §2.1; JM §10.1)."""

    def __init__(self, starts, values, of):
        self.starts = starts
        self.values = values
        self.of = of
        self.count = len(starts)

    def sign_change_edges(self):
        """V §1.3: the part indices whose value differs from the preceding part's (the part before 0 is the last)."""
        return [g for g in range(self.count) if self.values[g] != self.values[g - 1]]

    def next_edge_start(self, g, v):
        """Start of the first part after g whose value is not v (V §1.3 forward walk)."""
        for i in range(1, self.count + 1):
            h = (g + i) % self.count
            if self.values[h] != v:
                return self.starts[h]
        raise RuntimeError("partition has a single value")

    def run_start(self, g, v):
        """Start of the run of parts with value v that contains part g (backward walk)."""
        for _ in range(self.count):
            h = (g - 1) % self.count
            if self.values[h] != v:
                return self.starts[g]
            g = h
        raise RuntimeError("partition has a single value")


_PARTITIONS = {}


def varga_partition(key, sens):
    """Partition of varga `key` under the chart's methods. Part starts: 30 s + 30 p / N (equal parts) or the V §2.1 D30
    segment starts; each part's value is the classification at the part's midpoint (constant within a part)."""
    sig = (key, sens["vargas.d2.method"], sens["vargas.d3.method"], sens["vargas.d60.countFrom"])
    if sig in _PARTITIONS:
        return _PARTITIONS[sig]
    starts, values = [], []
    if key == "D30":
        for s in range(12):
            st = D30_STARTS_ODD if _is_odd_sign(s) else D30_STARTS_EVEN
            ends = st[1:] + [30.0]
            for lo, hi in zip(st, ends):
                starts.append(30.0 * s + lo)
                values.append(varga_sign(30.0 * s + (lo + hi) / 2.0, key, sens))

        def of(lon):
            s, d = V.split_longitude(lon)
            st = D30_STARTS_ODD if _is_odd_sign(s) else D30_STARTS_EVEN
            ends = st[1:] + [30.0]
            for i, hi in enumerate(ends):
                if d < hi:
                    return 5 * s + i
            return 5 * s + 4  # unreachable for d < 30
    else:
        n = int(key[1:])
        for s in range(12):
            for p in range(n):
                starts.append(30.0 * s + (30.0 * p) / n)
                values.append(varga_sign(30.0 * s + (30.0 * (p + 0.5)) / n, key, sens))

        def of(lon, n=n):
            s, d = V.split_longitude(lon)
            return n * s + V.part_index(d, n)
    part = Partition(starts, values, of)
    _PARTITIONS[sig] = part
    return part


# ---------------------------------------------------------------------------------------------------------------------
# Part names (BT2; V §5 and §5.1, BPHS ch. 6, Santhanam's spellings; IR-BT §3)
# ---------------------------------------------------------------------------------------------------------------------

# V §5 table: lists in the odd-sign order (or for all signs where it says so). D9 and D45 are listed by modality
# (0 movable, 1 fixed, 2 dual), D20 has its own even-sign list.
D3_NAMES = ["Narada", "Agastya", "Durvasa"]
D4_NAMES = ["Sanaka", "Sananda", "Kumara", "Sanatana"]
D7_NAMES = ["Kshara", "Ksheera", "Dadhi", "Ghrita", "Ikshurasa", "Madya", "Shuddhajala"]
D9_NAMES = [["Deva", "Manushya", "Rakshasa"], ["Manushya", "Rakshasa", "Deva"], ["Rakshasa", "Manushya", "Deva"]]
D10_NAMES = ["Indra", "Agni", "Yama", "Rakshasa", "Varuna", "Vayu", "Kubera", "Isana", "Brahma", "Anantha"]
D12_NAMES = ["Ganesa", "Aswini Kumara", "Yama", "Sarpa"]
D16_NAMES = ["Brahma", "Vishnu", "Siva", "Surya"]
D20_ODD_NAMES = ["Kali", "Gauri", "Jaya", "Lakshmi", "Vijaya", "Vimala", "Sati", "Tara", "Jvalamukhi", "Sveta",
                 "Lalita", "Bagalamukhi", "Pratyangira", "Sachi", "Raudri", "Bhavani", "Varada", "Jaya", "Tripura",
                 "Sumukhi"]
D20_EVEN_NAMES = ["Daya", "Megha", "Chinnasi", "Pisachini", "Dhoomavathi", "Matangi", "Bala", "Bhadra", "Aruna",
                  "Anala", "Pingala", "Chuchchuka", "Ghora", "Vaarahi", "Vaishnavi", "Sita", "Bhuvanesvari",
                  "Bhairavi", "Mangala", "Aparajita"]
D24_NAMES = ["Skanda", "Parsudhara", "Anala", "Viswakarma", "Bhaga", "Mitra", "Maya", "Antaka", "Vrishadhwaja",
             "Govinda", "Madana", "Bhima"]
D27_NAMES = ["Dastra", "Yama", "Agni", "Brahma", "Chandra", "Isa", "Aditi", "Jiva", "Ahi", "Pitara", "Bhaga", "Aryama",
             "Surya", "Tvashta", "Marut", "Sakragni", "Mitra", "Vasava", "Rakshasa", "Varuna", "Visvadeva", "Govinda",
             "Vasu", "Varuna", "Ajapa", "Ahirbudhanya", "Pusha"]
D30_NAMES = ["Agni", "Vayu", "Indra", "Kubera", "Varuna"]  # V §2.1: per odd-sign segment; even signs reversed (lords)
D40_NAMES = ["Vishnu", "Chandra", "Marichi", "Tvashta", "Dhata", "Siva", "Ravi", "Yama", "Yaksha", "Gandharva", "Kala",
             "Varuna"]
D45_NAMES = [["Brahma", "Siva", "Vishnu"], ["Siva", "Vishnu", "Brahma"], ["Vishnu", "Brahma", "Siva"]]
# V §5.1: the Shashtiamsa names 1..60 for odd signs (index = number - 1)
SHASHTIAMSA_NAMES = [
    "Ghora", "Rakshasa", "Deva", "Kubera", "Yaksha", "Kinnara", "Bhrashta", "Kulaghna", "Garala", "Vahni",
    "Maya", "Purishaka", "Apampathi", "Marutwan", "Kala", "Sarpa", "Amrita", "Indu", "Mridu", "Komala",
    "Heramba", "Brahma", "Vishnu", "Maheswara", "Deva", "Ardra", "Kalinasa", "Kshiteesa", "Kamalakara", "Gulika",
    "Mrityu", "Kaala", "Davagni", "Ghora", "Yama", "Kantaka", "Sudha", "Amrita", "Poornachandra", "Vishadagdha",
    "Kulanasa", "Vamsakshaya", "Utpata", "Kaala", "Saumya", "Komala", "Seetala", "Karaladamshtra", "Chandramukhi",
    "Praveena", "Kalapavaka", "Dandayudha", "Nirmala", "Saumya", "Kroora", "Atiseetala", "Amrita", "Payodhi",
    "Bhramana", "Chandrarekha (Indurekha)",
]
# V §5: "same" (list[p mod n] in every sign) and "reversed" (odd list[p mod n], even list[(N - 1 - p) mod n]) lists
SAME_NAMES = {"D3": D3_NAMES, "D4": D4_NAMES, "D12": D12_NAMES, "D40": D40_NAMES}
REVERSED_NAMES = {"D7": D7_NAMES, "D10": D10_NAMES, "D16": D16_NAMES, "D24": D24_NAMES, "D27": D27_NAMES,
                  "D60": SHASHTIAMSA_NAMES}
# IR-BT §3.1: the vargas whose default method carries names (D1, D2 and the V §4 extras have no name list)
NAMED_VARGAS = ("D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60")


def carries_names(key, sens):
    """IR-BT §1, §3.1: varga `key` names its parts under the settings: a named varga under its default method (D3
    `parashara`; D60 under either countFrom, whose sign rule does not change the names)."""
    return key in NAMED_VARGAS and not (key == "D3" and sens["vargas.d3.method"] != "parashara")


def d30_segment(d, s):
    """V §2.1: the segment 0..4 of degree d in sign s (strict '<': a boundary belongs to the next segment)."""
    st = D30_STARTS_ODD if _is_odd_sign(s) else D30_STARTS_EVEN
    ends = st[1:] + [30.0]
    return next(i for i, hi in enumerate(ends) if d < hi)


def part_name(lon, key, sens):
    """IR-BT §1 name_V(lon): the V §5 / §5.1 name of the part of sidereal longitude `lon` in varga `key`, or None where
    the varga carries no names under the settings (carries_names)."""
    if not carries_names(key, sens):
        return None
    s, d = V.split_longitude(lon)
    odd = _is_odd_sign(s)
    if key == "D30":
        seg = d30_segment(d, s)
        return D30_NAMES[seg if odd else 4 - seg]  # even signs: the deity follows the lord (V §2.1, UNVERIFIED there)
    n = int(key[1:])
    p = V.part_index(d, n)
    if key == "D60" and sens["vargas.shashtiamsa.natureSource"] == "phaladeepika":
        return SHASHTIAMSA_NAMES[p]  # V §5.1 Phaladeepika: the natures swap in even signs, the names are not reversed
    if key in SAME_NAMES:
        names = SAME_NAMES[key]
        return names[p % len(names)]
    if key in REVERSED_NAMES:
        names = REVERSED_NAMES[key]
        return names[(p if odd else n - 1 - p) % len(names)]
    if key == "D20":
        return (D20_ODD_NAMES if odd else D20_EVEN_NAMES)[p]
    return (D9_NAMES if key == "D9" else D45_NAMES)[s % 3][p % 3]  # D9, D45: by modality


# Moon facts (AC §1.4.1 rows 2-4; JM §10.1). Part starts are pada starts q * 10 / 3 (q = 9 s for a sign, 4 n for a
# nakshatra), so the three facts share their boundary longitudes exactly.


def pada_index(lon):
    """JM §10.1: q = floor(norm(lon) * 108 / 360), 0..107 (astro.nakshatra_pada)."""
    np_ = astro.nakshatra_pada(lon)
    return 4 * np_["index"] + np_["pada"] - 1


def moon_value(fact, lon):
    """AC §1.4.1 c(t) of a Moon fact: signIndex, nakshatraOf(...).index, nakshatraOf(...).padaIndex."""
    if fact == "moonSign":
        return astro.sign_index(lon)
    if fact == "moonNakshatra":
        return astro.nakshatra_pada(lon)["index"]
    if fact == "moonPada":
        return pada_index(lon)
    raise ValueError(fact)


def _pada_start(q):
    return q * 10.0 / 3.0


MOON_PARTITIONS = {
    "moonSign": Partition([_pada_start(9 * s) for s in range(12)], list(range(12)), astro.sign_index),
    "moonNakshatra": Partition([_pada_start(4 * n) for n in range(27)], list(range(27)),
                               lambda lon: astro.nakshatra_pada(lon)["index"]),
    "moonPada": Partition([_pada_start(q) for q in range(108)], list(range(108)), pada_index),
}


# ---------------------------------------------------------------------------------------------------------------------
# The grid and a monotone longitude track (AC §1.4.3, §1.4.4)
# ---------------------------------------------------------------------------------------------------------------------


def jd_at(jd_ut, k):
    """AC §1.4.3: jd(k) = jdUt + k / 86400000 (the quotient first, then the sum; IEEE double)."""
    return jd_ut + k / MS_PER_DAY


class Track:
    """A monotone sidereal longitude lambda(k) on the grid, memoised, with roots over the span [-H, H]."""

    def __init__(self, jd_ut, lon_fn, horizon_ms):
        self.jd_ut = jd_ut
        self.lon_fn = lon_fn
        self.h = horizon_ms
        self._lam = {}
        self._roots = {}
        self.ref = self.lam(-horizon_ms)

    def lam(self, k):
        v = self._lam.get(k)
        if v is None:
            v = self.lon_fn(jd_at(self.jd_ut, k))
            self._lam[k] = v
        return v

    def _arc(self, k):
        return astro.norm(self.lam(k) - self.ref)

    def root(self, b):
        """The smallest grid k in [-H, H] with arc(lambda(-H) -> lambda(k)) >= arc(lambda(-H) -> b): the first grid
        instant at or past boundary longitude b, or None if the track does not reach b by +H. Integer bisection (the
        arc is non-decreasing over the span, which covers less than 360°)."""
        if b in self._roots:
            return self._roots[b]
        target = astro.norm(b - self.ref)
        lo, hi = -self.h, self.h
        if self._arc(hi) < target:
            k = None
        elif self._arc(lo) >= target:
            k = lo
        else:
            while hi - lo > 1:
                mid = (lo + hi) // 2
                if self._arc(mid) >= target:
                    hi = mid
                else:
                    lo = mid
            k = hi
        self._roots[b] = k
        return k


SNAP_GUARD = 100000  # a snap that walks this far means the root and the classification disagree: a bug, not data


class MonotoneFact:
    """One monotone fact: a Track, its Partition and classification c(lon) (AC §1.4.5 steps 1-5, with this module's
    own root finder)."""

    def __init__(self, track, partition, classify):
        self.track = track
        self.part = partition
        self.classify = classify

    def c(self, k):
        return self.classify(self.track.lam(k))

    def _part_of(self, k, v):
        g = self.part.of(self.track.lam(k))
        if self.part.values[g] != v:
            raise RuntimeError("partition value %r != classification %r at k=%d" % (self.part.values[g], v, k))
        return g

    def forward(self, k0, v):
        """The first k > k0 with c(k) != v, where c(k0) = v (AC §1.4.5 forward + snap); None if the boundary is not
        reached within the track's span."""
        b = self.part.next_edge_start(self._part_of(k0, v), v)
        k = self.track.root(b)
        if k is None:
            return None
        n = 0
        while self.c(k - 1) != v:
            k -= 1
            n += 1
            if n > SNAP_GUARD:
                raise RuntimeError("forward snap did not converge")
        while self.c(k) == v:
            k += 1
            n += 1
            if n > SNAP_GUARD:
                raise RuntimeError("forward snap did not converge")
        return k

    def backward(self, k0, v):
        """The start k <= k0 of the grid run of value v containing k0 (c(k - 1) != v = c(k)); None if the run's start
        boundary is not within the track's span."""
        b = self.part.run_start(self._part_of(k0, v), v)
        k = self.track.root(b)
        if k is None:
            return None
        n = 0
        while self.c(k - 1) == v:
            k -= 1
            n += 1
            if n > SNAP_GUARD:
                raise RuntimeError("backward snap did not converge")
        while self.c(k) != v:
            k += 1
            n += 1
            if n > SNAP_GUARD:
                raise RuntimeError("backward snap did not converge")
        return k

    def evaluate(self, window_ms, cap=MAX_WINDOW_CHANGES):
        """(value, prevMs, nextMs, changes) per AC §1.4.3: changes in (-window_ms, window_ms], None when they are more
        than `cap` (the search stops at the (cap + 1)-th). The chart's list is window U, cap 16; BT1's window W, cap 64
        (IR-BT §2.2, §2.3)."""
        h = self.track.h
        v0 = self.c(0)
        nxt = self.forward(0, v0)
        if nxt is not None and nxt > h:
            nxt = None
        prv = self.backward(0, v0)
        if prv is not None and prv - 1 < -h:
            prv = None
        changes = []
        overflow = False
        # forward: the changes in (0, window_ms]
        if nxt is not None and nxt <= window_ms:
            k, v = nxt, self.c(nxt)
            changes.append((k, v0, v))
            while len(changes) <= cap:
                k2 = self.forward(k, v)
                if k2 is None or k2 > window_ms:
                    break
                v2 = self.c(k2)
                changes.append((k2, v, v2))
                k, v = k2, v2
            overflow = len(changes) > cap
        # backward: the changes in (-window_ms, 0]
        if not overflow and prv is not None and prv > -window_ms:
            k, v = prv, self.c(prv - 1)
            changes.append((k, v, v0))
            while len(changes) <= cap:
                k2 = self.backward(k - 1, v)
                if k2 is None or k2 <= -window_ms:
                    break
                v2 = self.c(k2 - 1)
                changes.append((k2, v2, v))
                k, v = k2, v2
            overflow = len(changes) > cap
        return v0, prv, nxt, (None if overflow else sorted(changes))


# ---------------------------------------------------------------------------------------------------------------------
# Vara (AC §1.4.1 row 5, §1.4.5 "Vara", §6.4.2-§6.4.3)
# ---------------------------------------------------------------------------------------------------------------------


def first_k_at_or_after(jd_ut, t):
    """AC §1.4.5 "Vara": the smallest k with jd(k) >= t."""
    k = math.ceil((t - jd_ut) * MS_PER_DAY)
    while jd_at(jd_ut, k - 1) >= t:
        k -= 1
    while jd_at(jd_ut, k) < t:
        k += 1
    return k


def vara_fact(days, jd_ut, u_ms, k_of=None, birth_vara=None, cap=MAX_WINDOW_CHANGES):
    """(value, prevMs, nextMs, changes) of the vara, or None if the birth's Vedic day has no vara. changes: in
    (-u_ms, u_ms], None when more than `cap` (BT1 passes its window W and 64, IR-BT §2.3).

    c(k) = the vara of the Vedic day at jd(k) (None outside every Vedic day). The day of window n is [R(n), end(n)) with
    end(n) = R(n + 1) ?? R(n) + 1 (AC §6.4.2), so c can change only at R(n) and at R(n) + 1 where R(n + 1) is None.
    AC §1.4.5 "Vāra" (E4b/E15 fix round 5): the vara of day n is mod(n + 1 + k_n, 7) (AC §6.4.3), k_n = k_of(n), the
    date-line shift of the clock in force at R(n) (timeMode zone and ishtakala: dateLineShift(F(R(n)), λ)); k_of None
    reads every day with the shift of `days` (fixedOffset and lmt: one offset all along). The birth's own day has the
    chart's vara, birth_vara (an iṣṭakāla: IK-3's k), by default its own mod(n + 1 + k_n, 7). A sunrise whose day has
    the vara of the day before it is no edge: prevMs is the start of the run of days with v0, nextMs the first day start
    ahead whose vara differs (a missing day, None, differs from every weekday)."""
    d0 = days.vedic_day_at(jd_ut)
    if d0["vara"] is None:
        return None
    n0 = d0["index"]

    def vara_of(n):
        return sunwin.vara_index(n, days.k if k_of is None else k_of(n))

    v0 = birth_vara if birth_vara is not None else vara_of(n0)

    def vara_of_day(n):
        return v0 if n == n0 else vara_of(n)

    def c(k):
        n = days.vedic_day_index(jd_at(jd_ut, k))
        return None if n is None else vara_of_day(n)

    # prevMs: back over the days before n0 that end at the next day's sunrise (always so when that sunrise exists) and
    # have v0; nextMs: forward over the days that follow without a gap and have v0
    n = n0
    while days.R(n - 1) is not None and vara_of_day(n - 1) == v0:
        n -= 1
    prv = first_k_at_or_after(jd_ut, days.R(n))
    n = n0
    while days.R(n + 1) is not None and vara_of_day(n + 1) == v0:
        n += 1
    end = days.R(n + 1) if days.R(n + 1) is not None else days.R(n) + 1
    nxt = first_k_at_or_after(jd_ut, end)
    # W: every candidate instant whose grid edge lies in (-U_ms, U_ms]
    lon = days.lon
    n_lo = sunwin.window_of(jd_at(jd_ut, -u_ms), lon) - 2
    n_hi = sunwin.window_of(jd_at(jd_ut, u_ms), lon) + 1
    cands = set()
    for n in range(n_lo, n_hi + 1):
        r = days.R(n)
        if r is None:
            continue
        cands.add(r)
        if days.R(n + 1) is None:
            cands.add(r + 1)
    ks = sorted({first_k_at_or_after(jd_ut, e) for e in cands})
    changes = []
    for k in ks:
        if -u_ms < k <= u_ms:
            a, b = c(k - 1), c(k)
            if a != b:
                changes.append((k, a, b))
    return v0, prv, nxt, (None if len(changes) > cap else changes)


# ---------------------------------------------------------------------------------------------------------------------
# Status, margins, warnings (AC §1.4.3, §1.4.8)
# ---------------------------------------------------------------------------------------------------------------------


def status_of(prv, nxt, changes, u_ms):
    """AC §1.4.3 status."""
    if changes is not None and len(changes) == 0:
        return "stable"
    if prv is not None and nxt is not None and nxt - prv < 2 * u_ms:
        return "belowResolution"
    return "unstable"


def nearest_margin(prv, nxt, u_ms):
    """AC §1.4.3 margins: (marginMs, side) of the nearest in-window edge (tie -> before), or None if neither edge is in
    the window."""
    before = -prv if (prv is not None and prv > -u_ms) else None
    after = nxt if (nxt is not None and nxt <= u_ms) else None
    if before is None and after is None:
        return None
    if after is None or (before is not None and before <= after):
        return before, "before"
    return after, "after"


NBSP = "\u00a0"  # AC §1.4.8: U+00A0 NO-BREAK SPACE between each figure and its unit


def span_text(ms):
    """AC §1.4.8 span(ms): figure and unit joined by U+00A0, the parts by one ordinary space."""
    s = ms // 1000
    if s == 0:
        return "under 1" + NBSP + "s"
    h, m, r = s // 3600, (s // 60) % 60, s % 60
    parts = []
    if h:
        parts.append("%d%sh" % (h, NBSP))
    if m:
        parts.append("%d%smin" % (m, NBSP))
    if r:
        parts.append("%d%ss" % (r, NBSP))
    return " ".join(parts)


def uncertainty_text(u_sec):
    """AC §1.4.8 U: whole minutes as the intake's chips say them ("60 min", never "1 h"), else span(U_ms)."""
    if u_sec > 0 and u_sec % 60 == 0:
        return "%d%smin" % (u_sec // 60, NBSP)
    return span_text(1000 * u_sec)


_FACT_PHRASE = {"moonSign": "Moon sign", "moonNakshatra": "Moon nakṣatra", "moonPada": "Moon pāda",
                "vara": "Vāra"}


def _when(margin, side):
    return "%s %s the recorded time" % (span_text(margin), side)


def warning_message(code, u_ms, data, source="chart"):
    """AC §1.4.8 message templates (exact). source: uncertaintySource ('chart' | 'settings'; W says "assumed" for
    'settings', a U the user did not state)."""
    if code == "SENSITIVITY_LAGNA_POLAR":
        return ("Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or "
                "jump")
    if source not in ("chart", "settings"):
        raise ValueError("uncertaintySource %r" % (source,))
    head = "within the %s±%s birth-time uncertainty: " % ("assumed " if source == "settings" else "",
                                                          uncertainty_text(u_ms // 1000))
    if code == "VARGA_LAGNA_UNSTABLE":
        items = ["%s %s %s" % (v, span_text(m), side) for v, m, side in data["items"]]
        return "Varga Lagna changes " + head + ", ".join(items)
    when = _when(data["marginMs"], data["side"])
    if code == "BOUNDARY_SIGN" and data["fact"] == "lagna":
        return "Lagna sign changes " + head + when
    if code == "BOUNDARY_VARA":
        return "Vāra changes " + head + when + " (the Vedic day starts at sunrise)"
    return "%s changes %s%s" % (_FACT_PHRASE[data["fact"]], head, when)


def _fact_warning(code, fact, varga, u_ms, source):
    margin, side = nearest_margin(fact["prevMs"], fact["nextMs"], u_ms)
    data = {"fact": fact["fact"], "varga": varga, "marginMs": margin, "side": side}
    return {"code": code, "severity": "warning", "source": WARNING_SOURCE, "data": data,
            "message": warning_message(code, u_ms, data, source)}


def warnings_for(facts, lagna_computed, u_ms, source="chart"):
    """AC §1.4.8 warnings, in table order. source: the result's uncertaintySource."""
    out = []
    if not lagna_computed:
        out.append({"code": "SENSITIVITY_LAGNA_POLAR", "severity": "info", "source": WARNING_SOURCE, "data": {},
                    "message": warning_message("SENSITIVITY_LAGNA_POLAR", u_ms, {})})
    lag = {f["varga"]: f for f in facts if f["fact"] == "lagna"}
    other = {f["fact"]: f for f in facts if f["fact"] != "lagna"}
    if "D1" in lag and lag["D1"]["status"] != "stable":
        out.append(_fact_warning("BOUNDARY_SIGN", lag["D1"], "D1", u_ms, source))
    unstable = [v for v in ("D9", "D10") if v in lag and lag[v]["status"] != "stable"]  # chart order
    if unstable:
        items = []
        for v in unstable:
            m, side = nearest_margin(lag[v]["prevMs"], lag[v]["nextMs"], u_ms)
            items.append((v, m, side))
        best = items[0]
        for it in items[1:]:
            if it[1] < best[1]:  # tie -> chart order (D9 first)
                best = it
        data = {"fact": "lagna", "varga": best[0], "vargas": ",".join(unstable), "marginMs": best[1],
                "side": best[2]}
        out.append({"code": "VARGA_LAGNA_UNSTABLE", "severity": "warning", "source": WARNING_SOURCE, "data": data,
                    "message": warning_message("VARGA_LAGNA_UNSTABLE", u_ms, {"items": items}, source)})
    ms, mn, mp = other.get("moonSign"), other.get("moonNakshatra"), other.get("moonPada")
    if ms is not None and ms["status"] != "stable":
        out.append(_fact_warning("BOUNDARY_SIGN", ms, None, u_ms, source))
    if mn is not None and mn["status"] != "stable":
        out.append(_fact_warning("BOUNDARY_NAKSHATRA", mn, None, u_ms, source))
    if mp is not None and mp["status"] != "stable" and mn["status"] == "stable" and ms["status"] == "stable":
        out.append(_fact_warning("BOUNDARY_PADA", mp, None, u_ms, source))
    va = other.get("vara")
    if va is not None and va["status"] != "stable":
        out.append(_fact_warning("BOUNDARY_VARA", va, None, u_ms, source))
    return out


# ---------------------------------------------------------------------------------------------------------------------
# The sensitivity result (AC §1.4.1, §1.4.6)
# ---------------------------------------------------------------------------------------------------------------------


def true_obliquity(jd_ut):
    """AC §1.4.4: eps_true = calc_ut(jdUt, SE_ECL_NUT, 0) element 0."""
    xx, _flag = swe.calc_ut(jd_ut, swe.ECL_NUT, 0)
    return xx[0]


def lagna_computed_at(jd_ut, lat):
    """AC §1.4.4 polar rule: |lat| + eps_true(jdUt) < 89.99°."""
    return abs(lat) + true_obliquity(jd_ut) < POLAR_LIMIT_DEG


def _fact_record(fact, varga, value, prv, nxt, horizon, changes, u_ms):
    return {"fact": fact, "varga": varga, "value": value, "prevMs": prv, "nextMs": nxt, "horizonMs": horizon,
            "status": status_of(prv, nxt, changes, u_ms),
            "changes": None if changes is None else [{"atMs": k, "from": a, "to": b} for k, a, b in changes]}


class FactSource:
    """One AC §1.4.1 fact of a chart: `fact`, `varga`, `horizon` (ms or None), `evaluate(window_ms, cap)` -> (value,
    prevMs, nextMs, changes) and `names`: for a Lagna fact of a varga that carries names (BT2), k -> (fromName,
    toName) of a change at k (the Lagna at k - 1 and at k, IR-BT §3.1); None for every other fact."""

    def __init__(self, fact, varga, horizon, evaluate, names=None):
        self.fact = fact
        self.varga = varga
        self.horizon = horizon
        self.evaluate = evaluate
        self.names = names


def _settings(overrides):
    """(sens, sky) settings of a chart: SENS_DEFAULTS and astro.SKY_DEFAULTS under the dump case's patch and
    `overrides`."""
    sens_o, sky_o = split_overrides(overrides)
    return sens_settings(sens_o), astro.sky_settings(sky_o)


def _lagna_names(track, key, sens):
    """BT2 names of the Lagna fact of varga `key` (IR-BT §3.1), or None when the varga carries none."""
    if not carries_names(key, sens):
        return None
    return lambda k: (part_name(track.lam(k - 1), key, sens), part_name(track.lam(k), key, sens))


def chart_facts(jd_ut, lat, lon, alt, tz_offset_hours, sens, sky, clock=None, birth_vara=None,
                jd_conversion="utcToJd"):
    """(lagnaComputed, [FactSource]) of one chart in AC §1.4.1 order: the Lagna in every charted varga (only inside
    the polar rule), moonSign, moonNakshatra, moonPada, and the vara iff the birth's Vedic day has one. Sets the
    chart's sidereal mode. `compute` evaluates the sources over U, `sensitivity_window` also over W, both from the
    same memoised tracks. clock, birth_vara and jd_conversion as in `compute`."""
    astro.apply_sidereal_mode(sky)
    sources = []
    lagna_ok = lagna_computed_at(jd_ut, lat)
    if lagna_ok:
        track = Track(jd_ut, lambda jd: astro.lagna(jd, lat, lon), LAGNA_HORIZON_MS)
        for key in charted_vargas(sens):
            fact = MonotoneFact(track, varga_partition(key, sens), lambda x, key=key: varga_sign(x, key, sens))
            sources.append(FactSource("lagna", key, LAGNA_HORIZON_MS, fact.evaluate, _lagna_names(track, key, sens)))

    topo = (lon, lat, alt) if sky["core.positions.topocentric"] else None
    node_type = sky["core.nodes.type"]
    moon_track = Track(jd_ut, lambda jd: astro.body_position(jd, "Mo", topo, node_type)["lon"], MOON_HORIZON_MS)
    for name in ("moonSign", "moonNakshatra", "moonPada"):
        fact = MonotoneFact(moon_track, MOON_PARTITIONS[name], lambda x, name=name: moon_value(name, x))
        sources.append(FactSource(name, None, MOON_HORIZON_MS, fact.evaluate))

    shift = astro.date_line_shift(tz_offset_hours, lon)
    days = astro.sun_days(lat, lon, astro.sun_opts(sky, alt), shift)
    k_of = None
    if clock is not None:
        def k_of(n):
            return astro.date_line_shift(clock(TI.utc_ms_of(days.R(n), jd_conversion)) / 60.0, lon)
    if days.vedic_day_at(jd_ut)["vara"] is not None:
        sources.append(FactSource("vara", None, None,
                                  lambda w, cap: vara_fact(days, jd_ut, w, k_of, birth_vara, cap)))
    return lagna_ok, sources


def compute(jd_ut, lat, lon, alt=0.0, tz_offset_hours=None, overrides=None, time_accuracy_min=None,
            time_known=True, sensitivity=True, clock=None, birth_vara=None, jd_conversion="utcToJd"):
    """AC §1.4.1-§1.4.8 for one chart instant. Returns None when not computed (opts.sensitivity false, or
    timeKnown === false), else {uncertaintySec, uncertaintySource, lagnaComputed, facts, warnings}. The changes are
    {atMs, from, to}: the BT2 names of the Lagna changes are `sensitivity_window`'s (IR-BT §9: the chart's own names
    are the same function and are checked by a TypeScript unit test), and VA1 is `varga_cells`.

    overrides: flat {dotted path: value} over SENS_DEFAULTS and astro.SKY_DEFAULTS (after any dump-case patch).
    clock: for timeMode zone and ishtakala, F, the birthplace clock (UTC ms -> offset minutes east; AC §4.4 LM-5), read
    at each Vedic day's sunrise for its vara (AC §1.4.5 "Vāra": k_n = dateLineShift(F(R(n)), λ), R(n) taken to UTC ms by
    utcMsOfJdUt under jd_conversion); None for fixedOffset and lmt (tz_offset_hours's k for every day).
    birth_vara: the chart's own day.vara for the birth's day (an iṣṭakāla: IK-3's k), when it is not the k_n reading.
    Leaves the chart's sidereal mode set (as astro.positions does)."""
    if not sensitivity or time_known is False:
        return None
    sens, sky = _settings(overrides)
    u_sec, source = resolve_uncertainty(time_accuracy_min, sens["core.birthTimeUncertaintySec"])
    u_ms = 1000 * u_sec
    lagna_ok, sources = chart_facts(jd_ut, lat, lon, alt, tz_offset_hours, sens, sky, clock, birth_vara,
                                    jd_conversion)
    facts = [_chart_record(src, u_ms) for src in sources]
    return {"uncertaintySec": u_sec, "uncertaintySource": source, "lagnaComputed": lagna_ok, "facts": facts,
            "warnings": warnings_for(facts, lagna_ok, u_ms, source)}


def _chart_record(src, u_ms):
    """The chart's record of one fact source (AC §1.4.6): its changes over U, at most 16."""
    value, prv, nxt, changes = src.evaluate(u_ms, MAX_WINDOW_CHANGES)
    return _fact_record(src.fact, src.varga, value, prv, nxt, src.horizon, changes, u_ms)


# ---------------------------------------------------------------------------------------------------------------------
# BT1 the sensitivity window and BT2 part names (IR-BT §2, §3)
# ---------------------------------------------------------------------------------------------------------------------

MAX_BT1_CHANGES = 64  # IR-BT §2.2 (IC §5): more changes in (-W, W] give None; the search stops at the 65th
MAX_WINDOW_SEC = 7200  # IC §6: windowSec an integer 1..7200 (inside every horizon, IR-BT §2.2)


def change_record(k, a, b, names=None):
    """{atMs, from, to} of a change at k, with BT2's part {fromName, toName} when `names` is given (IR-BT §3.1)."""
    rec = {"atMs": k, "from": a, "to": b}
    if names is not None:
        from_name, to_name = names(k)
        rec["part"] = {"fromName": from_name, "toName": to_name}
    return rec


def sensitivity_window(window_sec, jd_ut, lat, lon, alt=0.0, tz_offset_hours=None, overrides=None,
                       time_accuracy_min=None, time_known=True, clock=None, birth_vara=None, jd_conversion="utcToJd"):
    """BT1 (IR-BT §2.2): {windowSec, facts}. The facts are the chart's (`compute`: the same facts in the same order,
    every field but `changes` the chart's, so `status` is relative to the chart's U); `changes` lists every change in
    (-W, W] (W = window_sec s), ascending, with BT2's part on a Lagna change of a named varga, or is None when they
    are more than MAX_BT1_CHANGES. An unknown time is refused (IR-BT §2.1); the other arguments as in `compute`."""
    if time_known is False:
        raise TI.TimeError(TI.INVALID_INPUT, "sensitivityWindow: the birth time is unknown")
    if not (_is_int_value(window_sec) and 1 <= window_sec <= MAX_WINDOW_SEC):
        raise TI.TimeError(TI.INVALID_INPUT, "sensitivityWindow: windowSec must be an integer from 1 to %d"
                           % MAX_WINDOW_SEC)
    sens, sky = _settings(overrides)
    u_sec, _source = resolve_uncertainty(time_accuracy_min, sens["core.birthTimeUncertaintySec"])
    u_ms, w_ms = 1000 * u_sec, 1000 * int(window_sec)
    _lagna_ok, sources = chart_facts(jd_ut, lat, lon, alt, tz_offset_hours, sens, sky, clock, birth_vara,
                                     jd_conversion)
    facts = []
    for src in sources:
        rec = _chart_record(src, u_ms)
        changes = src.evaluate(w_ms, MAX_BT1_CHANGES)[3]
        rec["changes"] = None if changes is None else [change_record(k, a, b, src.names) for k, a, b in changes]
        facts.append(rec)
    return {"windowSec": int(window_sec), "facts": facts}


# ---------------------------------------------------------------------------------------------------------------------
# VA1 the varga cells of the grahas (IR-BT §5)
# ---------------------------------------------------------------------------------------------------------------------

VA1_STEP_MS = 1800000  # the speed's sampling step: half the reference algorithm's hour (IR-BT §5.2 is non-normative)


class BodyTrack:
    """λ_b and its speed (the same SE call) on the grid jd(k), memoised: the chart's own longitude function of graha b
    (AC §2.1, §3; Ketu = Rahu + 180° with Rahu's speed), under the current sidereal mode."""

    def __init__(self, jd_ut, body, topo, node_type):
        self.jd_ut = jd_ut
        self.body = body
        self.topo = topo
        self.node_type = node_type
        self._at = {}

    def at(self, k):
        v = self._at.get(k)
        if v is None:
            p = astro.body_position(jd_at(self.jd_ut, k), self.body, self.topo, self.node_type)
            v = (p["lon"], p["speedLon"])
            self._at[k] = v
        return v

    def lam(self, k):
        return self.at(k)[0]

    def speed_sign(self, k):
        v = self.at(k)[1]
        return (v > 0) - (v < 0)


def monotonic_pieces(track, u_ms, step_ms=VA1_STEP_MS):
    """The ends -U = e_0 < e_1 < ... < e_m = U of the pieces (e_i, e_i+1] of (-U, U] on which λ_b is monotonic: the
    speed is sampled at k_0 = -U, k_1 = -U + step, ..., and U; a sample whose speed is exactly 0 is a station, and in
    a step whose end speeds have opposite non-zero signs the station is an integer k of (k_j, k_j+1] with sign v(k - 1)
    = sign v(k_j) != sign v(k), by bisection (lo = k_j, hi = k_j+1; while hi - lo > 1: m = (lo + hi) // 2, lo <- m if
    sign v(m) = sign v(k_j) else hi <- m; the station is hi): the first such k when the sign changes once in the step,
    otherwise the change the bisection reaches (IR-BT §5.2 step 2). [-U] alone when U = 0."""
    ks = list(range(-u_ms, u_ms, step_ms)) + [u_ms]
    ends = {-u_ms, u_ms}
    for a, b in zip(ks, ks[1:]):
        sa, sb = track.speed_sign(a), track.speed_sign(b)
        if sa == 0:
            ends.add(a)
        elif sb != 0 and sb != sa:
            lo, hi = a, b
            while hi - lo > 1:
                mid = (lo + hi) // 2
                if track.speed_sign(mid) == sa:
                    lo = mid
                else:
                    hi = mid
            ends.add(hi)
    return sorted(ends)


def piece_changes(track, ea, eb, key, sens):
    """The changes (k, from, to) of c_{V,b} = varga_sign(λ_b(k), V) at k in (ea, eb], λ_b monotonic there. Each part
    the longitude enters is a part index g of V's partition (V §1.3, the classification's own arithmetic), unwrapped
    around 360° from λ(ea); a part whose value differs from the part it is entered from is a change, at the first grid
    instant whose part index has reached it (integer bisection on the part index, which is monotone with λ)."""
    part = varga_partition(key, sens)
    la = track.lam(ea)

    def g(k):
        lam = track.lam(k)
        return part.of(lam) + part.count * round((la - lam) / 360.0)

    ga, gb = g(ea), g(eb)
    step = 1 if gb > ga else -1
    out = []
    for h in range(ga + step, gb + step, step):
        before, after = part.values[(h - step) % part.count], part.values[h % part.count]
        if before == after:
            continue
        lo, hi = ea, eb  # g(lo) has not reached h, g(hi) has
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if (g(mid) >= h) if step > 0 else (g(mid) <= h):
                hi = mid
            else:
                lo = mid
        c0, c1 = varga_sign(track.lam(hi - 1), key, sens), varga_sign(track.lam(hi), key, sens)
        if (c0, c1) != (before, after):
            raise RuntimeError("VA1 %s %s: the grid is not monotonic at k=%d (%r -> %r, expected %r -> %r)"
                               % (key, track.body, hi, c0, c1, before, after))
        out.append((hi, before, after))
    return out


def varga_cells(jd_ut, lat, lon, alt=0.0, overrides=None, time_accuracy_min=None, time_known=True,
                sensitivity=True):
    """VA1 (IR-BT §5.1): SensitivityResult.vargaCells, [{varga, body, changes}] for every charted varga (chart order)
    and graha (CANON) whose varga sign changes on the grid in (-U, U]: every k with c_{V,b}(k - 1) != c_{V,b}(k), in
    ascending k, each with BT2's part when V carries names. A cell without a change has no entry; U = 0 gives []. No
    cap. None where the chart computes no sensitivity (as `compute`); computed at polar latitudes."""
    if not sensitivity or time_known is False:
        return None
    sens, sky = _settings(overrides)
    u_sec, _source = resolve_uncertainty(time_accuracy_min, sens["core.birthTimeUncertaintySec"])
    u_ms = 1000 * u_sec
    astro.apply_sidereal_mode(sky)
    topo = (lon, lat, alt) if sky["core.positions.topocentric"] else None
    keys = charted_vargas(sens)
    found = {}
    for b in astro.PLANETS:
        track = BodyTrack(jd_ut, b, topo, sky["core.nodes.type"])
        ends = monotonic_pieces(track, u_ms)
        for key in keys:
            ch = [c for ea, eb in zip(ends, ends[1:]) for c in piece_changes(track, ea, eb, key, sens)]
            if ch:
                names = None
                if carries_names(key, sens):
                    def names(k, track=track, key=key):
                        return part_name(track.lam(k - 1), key, sens), part_name(track.lam(k), key, sens)
                found[(key, b)] = [change_record(k, a, c, names) for k, a, c in sorted(ch)]
    return [{"varga": key, "body": b, "changes": found[(key, b)]}
            for key in keys for b in astro.PLANETS if (key, b) in found]


# ---------------------------------------------------------------------------------------------------------------------
# Clock labels (AC §1.4.7)
# ---------------------------------------------------------------------------------------------------------------------

def birth_wall_ms_clock(y, mo, d, h, mi, s):
    """AC §1.4.7, clock inputs: Date.UTC(y, mo - 1, d, h, mi, s) of input.dateTime, exactly."""
    return int((datetime(y, mo, d, h, mi, s, tzinfo=timezone.utc)
                - datetime(1970, 1, 1, tzinfo=timezone.utc)).total_seconds()) * 1000


def birth_wall_ms_ishtakala(jd_ut, offset_minutes, jd_conversion="utcToJd"):
    """AC §1.4.7, timeMode ishtakala: the IK-8 echo's w = floor(u0 + o*60000 + 0.5) with u0 = utcMsOfJdUt(jdUt,
    core.time.jdConversion) (AC §4.1.1 IK-8); None when the offset is None."""
    if offset_minutes is None:
        return None
    return int(math.floor(TI.utc_ms_of(jd_ut, jd_conversion) + offset_minutes * 60000 + 0.5))


def zone_offset_fn(tz):
    """The zone's UTC offset (minutes east) at a UTC instant u (ms), from the system tzdata (zoneinfo). This is the
    oracle's F of AC §1.4.7 for zones and dates outside any LMT era (AC §4.4 LM-5 then reads the zone offset)."""
    zone = ZoneInfo(tz)

    def f(u):
        return datetime.fromtimestamp(u / 1000.0, tz=zone).utcoffset().total_seconds() / 60.0
    return f


def clock_fn(time_mode, o, u0=None, F=None, anchored=False):
    """AC §1.4.7 clock(k), the birthplace clock's offset (minutes east) at edge k:
        o                          timeMode fixedOffset or lmt
        F(u0 + k)                  timeMode zone, unless time.unpinned.drift
        o + F(u0 + k) - F(u0)      timeMode zone with drift (anchored=True); timeMode ishtakala (anchored=True)"""
    if time_mode in ("fixedOffset", "lmt"):
        return lambda k: o
    if anchored:
        f0 = F(u0)
        return lambda k: o + F(u0 + k) - f0
    return lambda k: F(u0 + k)


def clock_wall_ms(birth_wall_ms, o, k, clock):
    """AC §1.4.7 wall(k) = birthWallMs + k + floor(60000*(clock(k) - o) + 0.5) (integer ms); None when birthWallMs
    is None."""
    if birth_wall_ms is None:
        return None
    return birth_wall_ms + k + int(math.floor(60000 * (clock(k) - o) + 0.5))


def label(wall_ms):
    """AC §1.4.7: the UTC-encoded wall time of floor(wall(k) / 1000) seconds, as a naive datetime."""
    return datetime(1970, 1, 1) + timedelta(seconds=wall_ms // 1000)


def lmt_era_offset_fn(tz, lon, lmt_end_ms, policy="birthplaceLongitude"):
    """AC §4.4 LM-4, LM-5 F for a zone outside the LM-10 territories whose LMT era ends at `lmt_end_ms` (UTC ms of the
    start of its first line that is not LMT, LM-3, read from the zone's tzdata line by the caller): under
    `birthplaceLongitude` the birthplace's mean time 4λ + 1440k (LM-4) before that instant and the zone from it; under
    `zoneLmt` the zone (zoneinfo, zone_offset_fn) throughout."""
    zone = zone_offset_fn(tz)
    if policy == "zoneLmt":
        return zone
    if policy != "birthplaceLongitude":
        raise ValueError("unknown lmtPolicy %r" % (policy,))
    mean = 4 * lon + 1440 * math.floor((zone(lmt_end_ms - 1) - 4 * lon) / 1440 + 0.5)

    def f(u):
        return mean if u < lmt_end_ms else zone(u)
    return f


def wall_at(ms, birth_wall_ms, o, clock, time_known=True):
    """BT5 (IR-BT §4.2): {wallMs: [wall(k) for k in ms]}, AC §1.4.7's wall(k) of the chart's offset o, birthWallMs and
    clock (clock_fn), in the order of `ms` with duplicates kept: the function that gives every SensitivityChange.wallMs.
    An unknown time is refused (IR-BT §4.1); a resolved time always has o, so every reading is a number."""
    if time_known is False:
        raise TI.TimeError(TI.INVALID_INPUT, "wallAt: the birth time is unknown")
    return {"wallMs": [clock_wall_ms(birth_wall_ms, o, k, clock) for k in ms]}


# ---------------------------------------------------------------------------------------------------------------------
# Settings upgrade (AC §1.4.9): UPGRADES[1].migrate and REMOVED
# ---------------------------------------------------------------------------------------------------------------------

REMOVED_EPOCH1 = ("core.boundaryWarningArcmin",)


def migrate_epoch1(raw):
    """AC §1.4.9 UPGRADES[1].migrate, then the epoch-1 REMOVED key dropped silently. `raw` is a nested settings object;
    a new object is returned. Idempotent."""
    out = copy.deepcopy(raw)
    core = out.get("core")
    if isinstance(core, dict):
        arc = core.get("boundaryWarningArcmin", None)
        if (arc == 0 and not isinstance(arc, bool) and "boundaryWarningArcmin" in core
                and "birthTimeUncertaintySec" not in core):
            core["birthTimeUncertaintySec"] = 0
        core.pop("boundaryWarningArcmin", None)
    return out


# ---------------------------------------------------------------------------------------------------------------------
# Cross-check section "sensitivity-ext" (AC §1.4.10; ARCHITECTURE "Extension registry")
# ---------------------------------------------------------------------------------------------------------------------


def to_dump(res):
    """AC §1.4.10 shape of a compute() result."""
    facts = []
    for f in res["facts"]:
        facts.append({"fact": f["fact"], "varga": f["varga"], "value": f["value"], "prev_ms": f["prevMs"],
                      "next_ms": f["nextMs"], "horizon_ms": f["horizonMs"], "status": f["status"],
                      "changes": None if f["changes"] is None
                      else [[c["atMs"], c["from"], c["to"]] for c in f["changes"]]})
    warnings = []
    for w in res["warnings"]:
        d = w["data"]
        warnings.append({"code": w["code"], "fact": d.get("fact"), "varga": d.get("varga"), "vargas": d.get("vargas"),
                         "margin_ms": d.get("marginMs"), "side": d.get("side")})
    return {"uncertainty_ms": 1000 * res["uncertaintySec"], "lagna_computed": res["lagnaComputed"], "facts": facts,
            "warnings": warnings}


def sensitivity_ext(case):
    """The "sensitivity-ext" object for one dump case (AC §1.4.10): the case's settings (U from
    core.birthTimeUncertaintySec; no timeAccuracyMin, no timeKnown), opts.sensitivity = true."""
    alt = float(case.get("alt", 0.0) or 0.0)
    res = compute(case["jd_ut"], case["lat"], case["lon"], alt, case.get("tz_offset_hours"))
    return to_dump(res)


# ---------------------------------------------------------------------------------------------------------------------
# Cross-check section "sensitivity-window-ext" (IR-BT §9; IC §13)
# ---------------------------------------------------------------------------------------------------------------------

DUMP_WINDOW_SEC = 3600  # IR-BT §9: BT1 at W = 3600 s


def _change_dump(c):
    """[at_ms, from, to, from_name, to_name] of a change record (the names null where `part` is absent)."""
    part = c.get("part")
    return [c["atMs"], c["from"], c["to"], part["fromName"] if part else None, part["toName"] if part else None]


def window_to_dump(win):
    """IR-BT §9 "window" of a sensitivity_window() result (no wall readings: a dump case's clock never changes)."""
    facts = [{"fact": f["fact"], "varga": f["varga"], "value": f["value"], "prev_ms": f["prevMs"],
              "next_ms": f["nextMs"], "horizon_ms": f["horizonMs"], "status": f["status"],
              "changes": None if f["changes"] is None else [_change_dump(c) for c in f["changes"]]}
             for f in win["facts"]]
    return {"window_sec": win["windowSec"], "facts": facts}


def sensitivity_window_ext(case):
    """The "sensitivity-window-ext" object for one dump case (IR-BT §9): BT1 and BT2 at W = DUMP_WINDOW_SEC, VA1 and
    BT2 at the case's U (core.birthTimeUncertaintySec; no timeAccuracyMin), VA2 over the case's civil day (UT-12's
    window, unknown_time.vimshopaka_day_range). BT5 and every wall reading are not dumped (IR-BT §9, Q7)."""
    alt = float(case.get("alt", 0.0) or 0.0)
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    win = sensitivity_window(DUMP_WINDOW_SEC, jd, lat, lon, alt, case.get("tz_offset_hours"))
    cells = varga_cells(jd, lat, lon, alt)
    return {"window": window_to_dump(win),
            "varga_cells": [[c["varga"], c["body"], [_change_dump(x) for x in c["changes"]]] for c in cells],
            "vimshopaka_day_range": unknown_time.vimshopaka_day_range(case)}
