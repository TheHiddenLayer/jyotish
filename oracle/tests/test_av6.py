"""Oracle tests for AV6, the per-contributor and per-cell unknown-time keys `ashtakavarga.prastara.<C>` and
`ashtakavarga.prastara.<T>.<C>.<s>`, package IR-AV (+O) (docs/spec/redesign/IR-AV.md §6, §10.5, cited "AV §x").

The rule (AV §6.1) is shipped and unchanged: unknown_time.py's state walk lists `ashtakavarga.prastara.<C>` (La written
As) when the contributor's 7 × 12 column takes more than one value over the unknown-time window, and the record key
`ashtakavarga` when some `ashtakavarga.*` key is listed. Ruling C9 (AV §6.5) adds the cell keys: the same walk lists
`ashtakavarga.prastara.<T>.<C>.<s>` when the bindu P[T][C][s] takes both values. These tests check:
- AV §10.5's six vectors (derived, SWE) through unknown_time's keys: the listed prastāra keys, `As` iff the Lagna
  sampled at 30-s steps takes at least two signs (AV §6.3 item 2), the record key iff some key of the family and no key
  of the family when no column moves and no node changes sign (AV §6.1), a graha's
  key listed iff its `bodies.<C>.sign` key is (AV §6.3 item 1) with the premise of that item's second caveat (no Moon
  sign boundary in the window's last 10 ms), Λ where the vector states it, and the sign-change
  instants the table prints as civil times (the oracle's own bisection on SWE, a UT1 Julian date, against the printed
  clock converted to UT1, to the printed 0.1 s). AV6-DEL's change is also checked against the published Drik Panchang
  reading "Meṣa until 04:14". AV6-GUAM, the 2-s date-line sliver of E15-V28, lists no key of the family;
- AV §10.5's cells: each vector's listed cell keys equal the cells table AV §10.5 prints and the fixture's
  `expected.cells`, with the printed signs Σ_C and the counts listed / fixed (a point all day);
- soundness and completeness at 30-s steps over each vector's window: an unlisted contributor keeps one column, a
  listed one takes more than one (AV §11's sweep, on the oracle's positions and Lagna, independent of the state walk);
- AV §11 on 23 unknown-time charts (the six vectors, the E15-V25 and V26 slivers and 15 generated ones, three of them
  polar): soundness, completeness, a graha's key listed iff its sign key is (with the same premise), `As` iff two
  sampled Lagna signs (always in a window over 13.81 h) and the record key rules of AV §6.1; per cell (AV §6.5), the
  two spellings, a cell listed iff its bindu takes both values at the samples, the cells equal to the rule "A cell from
  the signs", and `prastara.<C>` listed iff one of C's cells is (the union);
- AV §6.5 items 1 and 2 from the tables under all three variants: every row has 3 to 9 houses, a contributor in two
  adjacent signs lists 2 × runs cells per row, and a Λ of 10 signs or more lists all 84 cells;
- AV §6.1's node exception on computeAshtakavarga's rows (moving only the nodes moves an ekādhipatya row under
  planetsLagnaNodes and planetsNodes only, never a prastāra column), and AV §6.4's Rāhu in the three 1844 slivers;
- AV §6.2's lemma by enumeration (8 contributors × 3 variants × 11 rotations) and its two period-6 rows;
- AV §6.3 item 2's derived figures, recomputed from SE's ascendant (swe.houses_armc) as its "Derived" bullet states:
  the longest stay of the Lagna in one sign below and beyond the polar circle, the maximum 13.80 h at 84.09°, the flips
  and the long gap from the closed form; and every tzdata day the item names is longer than that maximum, with Casey's
  eight 21-h days each followed by one 27-h day;
- AV §6.3 item 2's list of days shorter than 22 h, complete over 1800-2399 on every zone of
  zoneinfo.available_timezones() (the zones' TZif files read as zoneinfo reads them);
- AV §6.3 item 2's LMT-era windows: Antarctica/South_Pole on 1868-11-01, the day New Zealand's LMT line ends, under the
  default lmtPolicy at five longitudes and under zoneLmt, with `As` listed where the item states it;
- AV §6.3 item 2's date-line windows: Asia/Manila at 14.6° on the dates beside its 1844-12-31 jump under the default
  lmtPolicy, their lengths and ends, `As` listed where the item states it, and the refusal of 1844-12-31 at lon −60°.
Expected values come only from the spec text, the published reading, E15's window and TZDB's New Zealand and Manila
LMT lines; the fixture's `expected.cells`, a transcription of the spec, is checked against the spec's own table too. The
TypeScript sources were not read.

Run: python -I -m pytest oracle/tests/test_av6.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import io
import itertools
import json
import math
import os
import random
import re
import struct
import zoneinfo
from collections import Counter, deque
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
import swisseph as swe

import _vec
from _vec import Checker

import astro
import strength as S
import test_unknown_time as UT  # run(place, date, patch, full): resolve_unknown + analyse with the system tz database
import timeinput as ti
import unknown_time as ut

with open(os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-AV.md"), encoding="utf-8") as _f:
    SPEC = _f.read()
SPEC_WORDS = " ".join(SPEC.split())  # each run of whitespace one space, for wrapped sentences
TABLE = {r.split("|")[1].strip(): r for r in SPEC.splitlines() if r.startswith("| AV6-")}  # AV §10.5's rows
# AV §10.5's cells table (§6.5), each row [C over Σ_C, id, the listed signs by target, listed / fixed (a point all day)]
CELL_TABLE = [[x.strip() for x in r.split("|")[1:-1]] for r in SPEC.splitlines()
              if re.match(r"\| (?:\w\w over [^|]*|none) \| AV6-", r)]

SEVEN = list(S.PLANETS)
CONTRIB_AS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"]  # AV §1 CONTRIB (the oracle's La is As)
VARIANTS = ("bphs", "varahamihira", "bphsLiteralText")
STEP = 30.0 / 86400.0  # AV §10.5 and §11: 30-s steps
MS = 1.0 / 86400000.0  # a millisecond, in days

CHN = {"lat": 13.0878, "lon": 80.2785, "elevation": None, "tz": "Asia/Kolkata"}
DEL = {"lat": 28.6139, "lon": 77.2090, "elevation": None, "tz": "Asia/Kolkata"}
TRO = {"lat": 69.6492, "lon": 18.9553, "elevation": None, "tz": "Europe/Oslo"}
GUAM = {"lat": 13.47567, "lon": 144.74, "elevation": 0, "tz": "Pacific/Guam"}  # E15-V28's place
# the UTC instant at which a zone's LMT era ends, for the 1844 date-line slivers (E15-V25, V26, V28; test_unknown_time)
LMT_END = {"AV6-GUAM": UT.GUAM_LMT_END, "E15-V25": UT.MANILA_LMT_END, "E15-V26": UT.MANILA_LMT_END}

# AV §10.5: id, place, date, the graha sign changes in [U0, U1) as (body, from, to, the civil time as printed: UTC plus
# the zone's offset, to 0.1 s), the listed prastāra keys, Λ where the table states it (sign indices, Aries 0)
VECTORS = [
    ("AV6-REF", CHN, "1987-08-23", [], ["As"], list(range(12))),
    ("AV6-CHN15", CHN, "1980-03-15", [("Sa", "Vi", "Le", "05:07:39.3")], ["As", "Sa"], None),
    ("AV6-CHN16", CHN, "1980-03-16", [("Mo", "Aq", "Pi", "20:04:48.6")], ["As", "Mo"], None),
    ("AV6-DEL", DEL, "2024-06-05", [("Mo", "Ar", "Ta", "04:13:54.1")], ["As", "Mo"], None),
    ("AV6-TRO", TRO, "2026-07-21", [("Mo", "Vi", "Li", "04:24:43.0")], ["As", "Mo"], [0, 1, 3, 4, 5, 6, 7, 9, 10, 11]),
    ("AV6-GUAM", GUAM, "1844-12-31", [], [], [5]),
]
# the graha signs that hold over the whole window, where the table prints them
ALL_DAY = {"AV6-REF": {"Su": "Le", "Mo": "Cn", "Ma": "Le", "Me": "Le", "Ju": "Ar", "Ve": "Le", "Sa": "Sc"},
           "AV6-GUAM": {"Su": "Sg", "Mo": "Vi", "Ma": "Li", "Me": "Cp", "Ju": "Pi", "Ve": "Sc", "Sa": "Cp"}}
PLACE_TEXT = {"AV6-GUAM": "Pacific/Guam at 144.74° E (13.47567° N), 1844-12-31: the 2-s sliver of E15-V28 "
                          "(14:21:00.400Z … 14:21:02.400Z)"}


@pytest.fixture(autouse=True)
def _restore_se():
    """Every test leaves SE's sidereal mode as the other test files expect it."""
    yield
    astro.init()


def in_spec(c, literal):
    c.eq("%r printed in AV §10.5 / §6" % literal, literal in SPEC_WORDS, True)


_RUNS = {}


def _run(place, date, lmt_end=None, patch=None):
    """unknown_time on the civil day at place (zone time; default settings, or those of the settings patch): (resolved
    window, analysis), computed once per chart for all tests. lmt_end: the ISO instant at which the zone's LMT era ends
    (the 1844 slivers, New Zealand's 1868 line). SE's sidereal mode is reset after it, for _sign."""
    key = (place["tz"], place["lat"], place["lon"], date, json.dumps(patch, sort_keys=True))
    if key not in _RUNS:
        res, a, _s = UT.run(place, date, patch, full=False, lmt_end=None if lmt_end is None else UT.iso_ms(lmt_end))
        _RUNS[key] = res, a
    astro.init()
    return _RUNS[key]


def _local_jd(place, date, clock):
    """'HH:MM:SS.f', a civil time on date in place's zone, -> the Julian date in UT1, the scale of the bisected
    crossings: the clock converted to UTC, then to UT1 with SE's UT1 - UTC (swe.utc_to_jd; AV §10.5)."""
    y, m, d = (int(x) for x in date.split("-"))
    h, mi, sec = clock.split(":")
    wall = datetime(y, m, d, int(h), int(mi), tzinfo=ZoneInfo(place["tz"])) + timedelta(seconds=float(sec))
    utc = wall.astimezone(timezone.utc)
    return swe.utc_to_jd(utc.year, utc.month, utc.day, utc.hour, utc.minute, utc.second + utc.microsecond / 1e6,
                         swe.GREG_CAL)[1]


def _sign(P, t):
    """P's sidereal sign at t under the unknown-time chart's sky (Lahiri, mean nodes, geocentric)."""
    return astro.sign_index(astro.body_position(t, P, None, "mean")["lon"])


def _crossing(P, a, b):
    """The instant in (a, b] at which P leaves its sign at a: a 30-s step bisected 40 times, past a JD's resolution
    (about 40 µs near 2.4e6)."""
    sa = _sign(P, a)
    for _ in range(40):
        m = (a + b) / 2.0
        a, b = (m, b) if _sign(P, m) == sa else (a, m)
    return b


def _changes(U0, U1):
    """Every graha's sign changes in [U0, U1) at 30-s steps, each bisected: [(body, from, to, jd)]."""
    out = []
    for P in SEVEN:
        t, prev = U0, _sign(P, U0)
        while t < U1:
            t2 = min(t + STEP, U1)
            cur = _sign(P, t2)
            if cur != prev:
                out.append((P, prev, cur, _crossing(P, t, t2)))
            t, prev = t2, cur
    return out


def _samples(place, U0, U1):
    """The D1 signs of the seven grahas, Rāhu (mean node) and the Lagna at 30-s steps over [U0, U1), and at its last
    millisecond (a window shorter than a step, a date-line sliver, is sampled at both ends)."""
    out, k = [], 0
    ts = []
    while U0 + k * STEP < U1:
        ts.append(U0 + k * STEP)
        k += 1
    ts.append(U1 - MS)
    for t in ts:
        sg = {P: _sign(P, t) for P in SEVEN + ["Ra"]}
        sg["La"] = astro.sign_index(astro.lagna(t, place["lat"], place["lon"]))
        out.append(sg)
    return out


def _column(C, signs, variant="bphs"):
    """AV §6.1: contributor C's 7 × 12 column, [P[T][C] for T in SEVEN]."""
    ci = CONTRIB_AS.index(C)
    return tuple(tuple(S.prastara(T, signs, variant)[ci]) for T in SEVEN)


# ---------------------------------------------------------------------------------------------------------------------
# AV §10.5 vectors
# ---------------------------------------------------------------------------------------------------------------------


def _keys(place, date, lmt_end=None, patch=None):
    """(res, analysis, the indeterminate keys, the listed prastāra contributors) of one chart (_run's arguments). A
    contributor's key has three parts, `ashtakavarga.prastara.<C>` (AV §6.1); a cell's has five (AV §6.5, _cells)."""
    res, a = _run(place, date, lmt_end, patch)
    keys = a["indeterminate"]
    parts = [k.split(".") for k in keys]
    return res, a, keys, [p[2] for p in parts if p[:2] == ["ashtakavarga", "prastara"] and len(p) == 3]


def _cells(keys):
    """AV §6.5: the listed cell keys `ashtakavarga.prastara.<T>.<C>.<s>` as {C: {T: [s, ...]}}, the form of the
    fixture's `expected.cells`, the contributors and targets with no listed cell left out."""
    out = {}
    for k in keys:
        p = k.split(".")
        if p[:2] == ["ashtakavarga", "prastara"] and len(p) == 5:
            out.setdefault(p[3], {}).setdefault(p[2], []).append(int(p[4]))
    return {C: {T: sorted(ss) for T, ss in rows.items()} for C, rows in out.items()}


def _bindus(samples, variant="bphs"):
    """{(T, C, s): the values the bindu P[T][C][s] takes over the sampled states} (strength §A3, C in CONTRIB_AS),
    under the unknown-time chart's bavVariant (the default, bphs)."""
    out = {}
    for state in {tuple(sorted(sg.items())) for sg in samples}:
        for T in SEVEN:
            p = S.prastara(T, dict(state), variant)
            for ci, C in enumerate(CONTRIB_AS):
                for s in range(12):
                    out.setdefault((T, C, s), set()).add(p[ci][s])
    return out


# AV §6.1 and §6.5: the two spellings of a listed `ashtakavarga.prastara.` key (the sign in decimal, without padding)
SPELLED = re.compile(r"ashtakavarga\.prastara\.(?:Su|Mo|Ma|Me|Ju|Ve|Sa|As)"
                     r"|ashtakavarga\.prastara\.(?:Su|Mo|Ma|Me|Ju|Ve|Sa)\.(?:Su|Mo|Ma|Me|Ju|Ve|Sa|As)\.(?:[0-9]|1[01])")


def _cell_checks(c, label, keys, prast, samples):
    """AV §6.5 on one chart: every listed `ashtakavarga.prastara.` key has one of the two spellings; a cell (T, C, s) is
    listed iff its bindu takes both values over the samples (soundness and completeness per cell); the listed cells are
    §6.5's rule "A cell from the signs" on C's sampled signs Σ_C with the offsets table (bav_offsets); and
    `prastara.<C>` is listed iff one of C's cells is (the union)."""
    c.eq("%s every ashtakavarga.prastara. key spelled as AV §6.1 or §6.5" % label,
         [k for k in keys if k.startswith("ashtakavarga.prastara.") and not SPELLED.fullmatch(k)], [])
    listed = {(T, C, s) for C, rows in _cells(keys).items() for T, ss in rows.items() for s in ss}
    moved = {cell for cell, values in _bindus(samples).items() if len(values) == 2}
    c.eq("%s a cell listed iff its bindu takes both values at the samples (cells in one only)" % label,
         sorted(listed ^ moved), [])
    table = S.bav_offsets("bphs")["table"]
    rule = set()
    for C in CONTRIB_AS:
        sigma = {sg["La" if C == "As" else C] for sg in samples}
        rule |= {(T, C, s) for T in SEVEN for s in range(12)
                 if len({(s - g) % 12 + 1 in table[T][C] for g in sigma}) == 2}
    c.eq("%s the cells: AV §6.5's rule on the sampled signs (cells in one only)" % label, sorted(listed ^ rule), [])
    c.eq("%s prastara.<C> listed iff one of C's cells is (the union)" % label, sorted(prast, key=CONTRIB_AS.index),
         sorted({C for _T, C, _s in listed}, key=CONTRIB_AS.index))


def _printed_cells(c, vid, lam):
    """AV §10.5's cells table for one vector: (its rows' count, {C: (Σ_C, {T: [s, ...]}, (listed, fixed, a point all
    day))}), the `none` row giving no contributor. Σ_C is a graha's printed signs (each name checked against its
    printed index), all 12 signs for `As over all 12`, and the vector's Λ (VECTORS) for `As over Λ (…)`."""
    rows = [r for r in CELL_TABLE if r[1] == vid]
    out = {}
    for head, _vid, signs, counts in rows:
        if head == "none":
            c.eq("%s the none row" % vid, (signs, counts), ("none", "0"))
            continue
        C, over = head.split(" over ")
        if C != "As":
            named = re.findall(r"(\w\w) \((\d+)\)", over)
            c.eq("%s %s's printed sign names and indices agree" % (vid, C), [_vec.SIGNS.index(n) for n, _x in named],
                 [int(x) for _n, x in named])
            sigma = sorted(int(x) for _n, x in named)
        elif over == "all 12":
            sigma = list(range(12))
        else:
            m = re.fullmatch(r"Λ \((\d+) signs, no (\w\w) or (\w\w)\)", over)
            c.eq("%s As over Λ as printed: its size and the signs it misses" % vid,
                 (len(lam), sorted(set(range(12)) - set(lam))),
                 (int(m.group(1)), sorted(_vec.SIGNS.index(x) for x in m.group(2, 3))))
            sigma = lam
        if signs == "every sign, in every row":
            cells = {T: list(range(12)) for T in SEVEN}
        else:
            cells = {T: sorted(_vec.SIGNS.index(x) for x in g.split()) for T, g in zip(SEVEN, signs.split("; "))}
        m = re.fullmatch(r"(\d+) / (\d+)(?: \((\d+)\))?", counts)
        out[C] = sigma, cells, (int(m.group(1)), int(m.group(2)), int(m.group(3) or 0))
    return len(rows), out


def _fixture():
    """test/fixtures/external/IR-AV.json's vectors by id (the TypeScript side's transcription of AV §10)."""
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        return {v["id"]: v for v in json.load(f)["vectors"]}


def _record_checks(c, label, keys, prast, samples):
    """AV §6.1: the record key `ashtakavarga` is listed iff some `ashtakavarga.*` key is; a prastāra key is one of
    them; with no column moving (no prastāra key) and no node changing sign (Rāhu's sampled sign; the nodes are
    occupants under the default planetsLagnaNodes), no key of the family is listed."""
    family = any(k.startswith("ashtakavarga.") for k in keys)
    c.eq("%s record key ashtakavarga iff some ashtakavarga.* key" % label, "ashtakavarga" in keys, family)
    if prast:
        c.eq("%s a prastāra key listed: the record key too" % label, "ashtakavarga" in keys, True)
    elif len({sg["Ra"] for sg in samples}) == 1:
        c.eq("%s no column moves and no node changes sign: no key of the family" % label, family, False)


def _iff_checks(c, label, res, keys, prast, samples):
    """AV §6.3 item 1: a graha's `prastara.<C>` is listed iff its `bodies.<C>.sign` is. The premise of the item's second
    caveat is asserted with it: the Moon's sidereal sign at U1 − 10 ms equals its sign at _samples' last instant,
    U1 − 1 ms, so no Moon sign boundary lies in the window's last 10 ms, where UT-5's root (up to 10 ms after the
    boundary) could reach U1 and leave `bodies.Mo.sign` unlisted while the state walk lists `prastara.Mo`."""
    c.eq("%s no Moon sign boundary in the last 10 ms" % label, _sign("Mo", res["U1"] - 10.0 * MS), samples[-1]["Mo"])
    for C in SEVEN:
        c.eq("%s prastara.%s listed iff bodies.%s.sign" % (label, C, C), C in prast, "bodies.%s.sign" % C in keys)


def test_av6_vectors():
    """AV §10.5: the listed prastāra keys; `As` listed iff the Lagna sampled at 30-s steps (and the window's last
    millisecond) takes at least two signs (AV §6.3 item 2); the record key rules of AV §6.1 (_record_checks); a
    graha's key listed iff its sign key is, and no Moon sign boundary in the window's last 10 ms (_iff_checks); Λ where
    stated; the sign-change instants, civil times compared in UT1 (to the printed 0.1 s); the all-day signs of AV6-REF
    and AV6-GUAM; AV6-GUAM's window (E15-V28, 1 ms) and no key of the family in it; AV6-DEL against Drik Panchang.
    The cells (AV §6.5): the listed cell keys equal AV §10.5's cells table and the fixture's `expected.cells`; each
    row's Σ_C (a graha's sampled signs, the Lagna's Λ) and its counts listed / fixed (a point at every sample) are as
    printed; AV6-CHN15 has 126 `ashtakavarga.prastara.` keys; on AV6-CHN16 `ashtakavarga.prastara.Su.Mo.8` is
    unlisted, with a point at every sample."""
    c = Checker("AV §10.5 AV6")
    fixture = _fixture()
    windows = {}
    for vid, place, date, changes, listed, lam in VECTORS:
        res, a, keys, prast = _keys(place, date, LMT_END.get(vid))
        windows[vid] = res["U0"], res["U1"]
        c.eq("%s prastāra keys" % vid, sorted(prast, key=CONTRIB_AS.index), sorted(listed, key=CONTRIB_AS.index))
        samples = _samples(place, res["U0"], res["U1"])
        sampled = {sg["La"] for sg in samples}
        c.eq("%s As listed iff the sampled Lagna takes two signs" % vid, "As" in prast, len(sampled) >= 2)
        _record_checks(c, vid, keys, prast, samples)
        _iff_checks(c, vid, res, keys, prast, samples)
        walk_lam = sorted(ut.StateWalk(a["ctx"], a["arcs"]).lagna_signs("D1", res["U0"], res["U1"]))
        if lam is not None:
            c.eq("%s Λ" % vid, walk_lam, lam)
            c.eq("%s sampled Lagna signs within Λ" % vid, sampled <= set(lam), True)
        # AV §10.5's cells (§6.5)
        cells = _cells(keys)
        n_rows, printed = _printed_cells(c, vid, lam)
        c.eq("%s rows of the cells table" % vid, n_rows, max(1, len(listed)))
        c.eq("%s contributors of the cells table" % vid, sorted(printed, key=CONTRIB_AS.index),
             sorted(listed, key=CONTRIB_AS.index))
        c.eq("%s cell keys as AV §10.5's cells table prints them" % vid, cells,
             {C: rows for C, (_sigma, rows, _n) in printed.items()})
        c.eq("%s cell keys: the fixture's expected.cells" % vid, cells, fixture[vid]["expected"]["cells"])
        bindus = _bindus(samples)
        for C, (sigma, _rows, counts) in printed.items():
            c.eq("%s %s's signs Σ_C as printed" % (vid, C), walk_lam if C == "As" else sorted({sg[C] for sg in samples}),
                 sigma)
            n = sum(len(ss) for ss in cells[C].values())
            point = sum(1 for T in SEVEN for s in range(12) if bindus[(T, C, s)] == {1})
            c.eq("%s %s listed / fixed (a point all day)" % (vid, C), (n, 84 - n, point), counts)
        if vid == "AV6-CHN15":
            c.eq("AV6-CHN15 ashtakavarga.prastara. keys", sum(1 for k in keys if k.startswith("ashtakavarga.prastara.")),
                 126)
        if vid == "AV6-CHN16":
            c.eq("AV6-CHN16 prastara.Su.Mo.8 unlisted, its values at the samples",
                 ("ashtakavarga.prastara.Su.Mo.8" in keys, bindus[("Su", "Mo", 8)]), (False, {1}))
        got = _changes(res["U0"], res["U1"])
        c.eq("%s graha sign changes" % vid, [(P, f, t) for P, f, t, _e in got],
             [(P, _vec.SIGNS.index(f), _vec.SIGNS.index(t)) for P, f, t, _clock in changes])
        for (P, _f, _t, e), (_P, _sf, _st, clock) in zip(got, changes):
            c.close("%s %s change at %s (s)" % (vid, P, clock), (e - _local_jd(place, date, clock)) * 86400.0, 0.0,
                    0.05)
        last = TABLE[vid].split("|")[4]
        c.eq("%s keys as AV §10.5 prints them" % vid, re.findall(r"`(\w\w)`", last), listed)
        for P, f, t, clock in changes:
            c.eq("%s %s change printed" % (vid, P), "%s → %s at %s" % (f, t, clock) in TABLE[vid], True)
        coords = PLACE_TEXT.get(vid, "%.4f° N, %.4f° E" % (place["lat"], place["lon"]))
        c.eq("%s date and place printed" % vid, date in TABLE[vid] and coords in SPEC_WORDS, True)
        for P, sg in ALL_DAY.get(vid, {}).items():  # no change in the window (above): the sign at U0 holds throughout
            c.eq("%s %s all day" % (vid, P), _sign(P, res["U0"]), _vec.SIGNS.index(sg))
    in_spec(c, "none (Su Le, Mo Cn, Ma Le, Me Le, Ju Ar, Ve Le, Sa Sc all day)")
    in_spec(c, "Λ = Ar Ta Cn Le Vi Li Sc Cp Aq Pi (never Ge or Sg, UT-7.1(d))")
    in_spec(c, "on AV6-CHN15, for example, the 2 contributor keys come with 40 of Saturn's cells and 84 of the Lagna's, "
               "126 `ashtakavarga.prastara.` keys in all.")
    in_spec(c, "Dhanu (8) is the 11th house from Aq and the 10th from Pi, so `ashtakavarga.prastara.Su.Mo.8` holds a "
               "point all day and is not listed.")
    in_spec(c, "No other contributor has a cell listed in these vectors.")
    # AV6-GUAM (AV §6.3 item 2, §6.4): the 2-s window of E15-V28; nothing changes sign, so no key of the family
    in_spec(c, "none (Su Sg, Mo Vi, Ma Li, Me Cp, Ju Pi, Ve Sc, Sa Cp); Λ = Vi only | none, and no `ashtakavarga` key "
               "(§6.3 item 2)")
    u0, u1 = windows["AV6-GUAM"]
    for label, jd, stamp in (("U0", u0, (14, 21, 0.4)), ("U1", u1, (14, 21, 2.4))):
        exp = swe.julday(1844, 12, 31, stamp[0] + stamp[1] / 60.0 + stamp[2] / 3600.0)
        c.close("AV6-GUAM %s (ms)" % label, (jd - exp) * 86400000.0, 0.0, 1.0)
    in_spec(c, "no `ashtakavarga` key is listed, not even the record key (AV6-GUAM). The Lagna's degree still varies, "
               "so `lagna` is listed.")
    _res, a, _s = UT.run(GUAM, "1844-12-31", {}, full=True, lmt_end=UT.iso_ms(LMT_END["AV6-GUAM"]))  # every UT-7.2 key
    keys = a["indeterminate"]
    c.eq("AV6-GUAM: no ashtakavarga key (full list)",
         [k for k in keys if k == "ashtakavarga" or k.startswith("ashtakavarga.")], [])
    c.eq("AV6-GUAM: lagna listed (full list)", "lagna" in keys, True)
    astro.init()
    # published: Drik Panchang's day panchang for New Delhi, 5 June 2024, gives Meṣa (the Moon's sign) until 04:14
    in_spec(c, "DRIK-DP gives Meṣa until 04:14 on 5 June")
    (_P, _f, _t, e), = _changes(*windows["AV6-DEL"])
    c.eq("AV6-DEL inside Drik's minute (04:13, 04:14]",
         _local_jd(DEL, "2024-06-05", "04:13:00") < e <= _local_jd(DEL, "2024-06-05", "04:14:00"), True)
    c.done()


def test_av6_fixture_transcription():
    """test/fixtures/external/IR-AV.json (the TypeScript side's transcription of AV §10.5) lists the same keys, places,
    dates and Λ as this file's, transcribed independently from the spec."""
    c = Checker("AV §10.5 IR-AV.json")
    fix = _fixture()
    for vid, place, date, _changes_, listed, lam in VECTORS:
        v = fix[vid]
        c.eq("%s input" % vid, (v["input"]["date"], v["input"]["place"]["lat"], v["input"]["place"]["lon"],
                                v["input"]["place"]["tz"]), (date, place["lat"], place["lon"], place["tz"]))
        c.eq("%s listed" % vid, v["expected"]["listed"], listed)
        if vid in ("AV6-TRO", "AV6-GUAM"):
            c.eq("%s Λ" % vid, v["expected"]["lagnaSigns"], lam)
        elif lam is not None:
            c.eq("%s Λ" % vid, "Λ = all 12 signs" in v["expected"]["graha"], len(lam) == 12)
    c.done()


def test_av6_soundness_and_completeness():
    """AV §11 (the 30-s sweep) on the §10.5 dates: every contributor whose key is absent gives one column at every
    30-s sample of [U0, U1) and at its last millisecond (the oracle's own positions and Lagna); every listed one gives
    more than one. The columns are computed under all three variants, which list the same keys (AV §6.4)."""
    c = Checker("AV §11 AV6 sweep")
    for vid, place, date, _changes_, listed, _lam in VECTORS:
        res, _a = _run(place, date, LMT_END.get(vid))
        samples = _samples(place, res["U0"], res["U1"])
        states = {tuple(sorted(s.items())) for s in samples}
        for variant in VARIANTS:
            for C in CONTRIB_AS:
                cols = {_column(C, dict(st), variant) for st in states}
                c.eq("%s %s %s columns > 1 iff listed" % (vid, variant, C), len(cols) > 1, C in listed)
    c.done()


# AV §11's 23 unknown-time charts: the six §10.5 vectors, the E15-V25 and V26 date-line slivers (UT-4.1) and 15
# generated ones (_generated_charts)
SLIVERS = [("E15-V25", {"lat": 10.0, "lon": 118.0, "elevation": 0, "tz": "Asia/Manila"}, "1844-12-31"),
           ("E15-V26", {"lat": 17.57472, "lon": 120.38694, "elevation": 0, "tz": "Asia/Manila"}, "1844-12-31")]
GEN_ZONES = [("Asia/Kolkata", 78.0), ("America/New_York", -75.0), ("Europe/London", 0.0), ("Australia/Sydney", 150.0),
             ("America/St_Johns", -53.0), ("Asia/Tehran", 52.0), ("Pacific/Apia", -172.0), ("America/Sao_Paulo", -47.0)]


def _generated_charts():
    """15 generated (id, place, date), seed 611: dates 1900-2100 (day 1-28), twelve places within 60° of the equator in
    the zones of GEN_ZONES (within 8° of the zone's meridian), and three polar ones: two at 67°-78° N in Europe/Oslo,
    one at 70°-78° S in Antarctica/McMurdo."""
    rnd = random.Random(611)
    out = []
    for i in range(15):
        date = "%04d-%02d-%02d" % (rnd.randint(1900, 2100), rnd.randint(1, 12), rnd.randint(1, 28))
        if i in (4, 9):
            place = {"lat": rnd.uniform(67.0, 78.0), "lon": rnd.uniform(5.0, 30.0), "elevation": 0, "tz": "Europe/Oslo"}
        elif i == 14:
            place = {"lat": -rnd.uniform(70.0, 78.0), "lon": rnd.uniform(160.0, 175.0), "elevation": 0,
                     "tz": "Antarctica/McMurdo"}
        else:
            tz, lon0 = GEN_ZONES[rnd.randrange(len(GEN_ZONES))]
            place = {"lat": rnd.uniform(-60.0, 60.0), "lon": lon0 + rnd.uniform(-8.0, 8.0), "elevation": 0, "tz": tz}
        out.append(("GEN-%02d" % i, place, date))
    return out


def test_av6_charts():
    """AV §11 and §14 item 12 on the 23 charts: soundness (a contributor whose key is absent gives one 7 × 12 column at
    every 30-s sample of [U0, U1) and at its last millisecond, under all three variants); completeness (a listed graha's
    sampled sign takes two values); a graha's key listed iff its `bodies.<C>.sign` key is, and no Moon sign boundary in
    the window's last 10 ms (AV §6.3 item 1 and its second caveat's premise, _iff_checks); `As` listed iff the sampled
    Lagna takes two signs, and always in a window longer than 13.81 h (AV §6.3 item 2); the record key rules of AV §6.1
    (_record_checks); per cell (AV §6.5, _cell_checks), the two spellings, a cell listed iff its bindu takes both values
    at the samples, the cells equal to §6.5's rule on the sampled signs, and the union."""
    c = Checker("AV §11 AV6 23 charts")
    charts = [(vid, place, date) for vid, place, date, *_rest in VECTORS] + SLIVERS + _generated_charts()
    c.eq("23 charts", len(charts), 23)
    c.eq("polar charts: the three generated and AV6-TRO", sum(1 for _v, pl, _d in charts if abs(pl["lat"]) > 66.57),
         4)
    for vid, place, date in charts:
        res, _a, keys, prast = _keys(place, date, LMT_END.get(vid))
        samples = _samples(place, res["U0"], res["U1"])
        states = {tuple(sorted(s.items())) for s in samples}
        for variant in VARIANTS:
            for C in CONTRIB_AS:
                if C not in prast:
                    c.eq("%s %s %s absent: one column" % (vid, variant, C),
                         len({_column(C, dict(st), variant) for st in states}), 1)
        for C in SEVEN:
            if C in prast:
                c.eq("%s %s listed: its sampled sign changes" % (vid, C), len({sg[C] for sg in samples}) >= 2, True)
        _iff_checks(c, vid, res, keys, prast, samples)
        lagna = {sg["La"] for sg in samples}
        c.eq("%s As listed iff the sampled Lagna takes two signs" % vid, "As" in prast, len(lagna) >= 2)
        if (res["U1"] - res["U0"]) * 24.0 > 13.81:
            c.eq("%s window over 13.81 h: As listed" % vid, "As" in prast, True)
        _record_checks(c, vid, keys, prast, samples)
        _cell_checks(c, vid, keys, prast, samples)
    c.done()


def test_av6_node_exception():
    """AV §6.1 at the level of computeAshtakavarga (strength.ashtakavarga_full): on 100 generated placements, moving
    only the nodes (Rāhu to each other sign, Ketu opposite) never changes a prastāra column, the BAV, the SAV or a
    trikoṇa row; it changes an ekādhipatya row under planetsLagnaNodes and planetsNodes (in some placements) and under
    neither planetsLagna nor planetsOnly. AV §6.4: in the three 1844-12-31 slivers (E15-V25, V26, V28) Rāhu stands
    more than 11° inside Vṛścika at both ends of the window, 221.2° (mean node) and 222.5° (true node)."""
    c = Checker("AV §6.1 nodes / §6.4 slivers")
    in_spec(c, "Under those two settings Rāhu and Ketu are occupants, and no column carries their signs.")
    rnd = random.Random(61)
    moved = Counter()
    for _ in range(100):
        base = {P: rnd.randrange(12) for P in SEVEN + ["La"]}
        ra = rnd.randrange(12)
        placements = [dict(base, Ra=(ra + d) % 12, Ke=(ra + d + 6) % 12) for d in range(12)]  # d = 0: the original
        p0 = [S.prastara(T, placements[0]) for T in SEVEN]
        c.eq("prastāra unmoved by the nodes", all([S.prastara(T, sg) for T in SEVEN] == p0 for sg in placements[1:]),
             True)
        for occupants in ("planetsLagnaNodes", "planetsNodes", "planetsLagna", "planetsOnly"):
            s = {"strength.ashtakavarga.ekadhipatya.occupants": occupants}
            a0 = S.ashtakavarga_full(placements[0], s)
            for signs in placements[1:]:
                a1 = S.ashtakavarga_full(signs, s)
                c.eq("%s BAV, SAV and trikoṇa unmoved" % occupants, (a1["bav"], a1["sav"], a1["trikona"]),
                     (a0["bav"], a0["sav"], a0["trikona"]))
                moved[occupants] += a1["ekadhipatya"] != a0["ekadhipatya"]
    c.eq("an ekādhipatya row moved by the nodes alone",
         {o: moved[o] > 0 for o in ("planetsLagnaNodes", "planetsNodes", "planetsLagna", "planetsOnly")},
         {"planetsLagnaNodes": True, "planetsNodes": True, "planetsLagna": False, "planetsOnly": False})
    in_spec(c, "all fall on 1844-12-31, when Rāhu stood at 221.2° (mean node; 222.5° true), more than 11° inside "
               "Vṛścika (derived, SWE, Lahiri, at each window's two ends)")
    slivers = [("AV6-GUAM", GUAM, "1844-12-31")] + SLIVERS
    for vid, place, date in slivers:
        res, _a = _run(place, date, LMT_END.get(vid))
        for end in (res["U0"], res["U1"]):
            for node, printed in (("mean", "221.2"), ("true", "222.5")):
                lon = astro.body_position(end, "Ra", None, node)["lon"]
                c.eq("%s Rāhu (%s node) at %.6f" % (vid, node, end), ("%.1f" % lon, lon - 210.0 > 11.0), (printed, True))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# AV §6.2 lemma and AV §6.3 item 2
# ---------------------------------------------------------------------------------------------------------------------


def test_av6_lemma():
    """AV §6.2 (derived, from the tables alone): rotating contributor C's rows by d ∈ 1..11 changes its column, for
    all 8 contributors under all 3 variants (264 cases), through the prastāra and through the offsets table; the column
    reads only C's sign; Sa←Ju = {5, 6, 11, 12} has period 6 in all three variants, Ve←Ma = {3, 5, 6, 9, 11, 12}
    period 6 under varahamihira (and not under the other two)."""
    c = Checker("AV §6.2 lemma")
    in_spec(c, "Checked by enumeration for all 8 contributors under all 3 variants, 8 × 3 × 11 cases, all true.")
    rnd = random.Random(62)
    cases = 0
    for variant in VARIANTS:
        table = S.bav_offsets(variant)["table"]
        for C in CONTRIB_AS:
            key = "La" if C == "As" else C
            base = {k: rnd.randrange(12) for k in SEVEN + ["La", "Ra", "Ke"]}
            col0 = _column(C, dict(base, **{key: 0}), variant)
            for d in range(1, 12):
                cases += 1
                c.eq("%s %s d=%d column changes" % (variant, C, d), _column(C, dict(base, **{key: d}), variant) != col0,
                     True)
                c.eq("%s %s d=%d some row not invariant" % (variant, C, d),
                     any({(h - 1 + d) % 12 for h in table[T][C]} != {h - 1 for h in table[T][C]} for T in SEVEN), True)
            other = {k: rnd.randrange(12) for k in SEVEN + ["La", "Ra", "Ke"]}
            c.eq("%s %s column reads only C's sign" % (variant, C),
                 _column(C, dict(other, **{key: 5}), variant), _column(C, dict(base, **{key: 5}), variant))
    c.eq("cases", cases, 8 * 3 * 11)

    def period(houses):
        return next(d for d in range(1, 13) if {(h - 1 + d) % 12 for h in houses} == {h - 1 for h in houses})

    in_spec(c, "Sa←Ju = {5, 6, 11, 12} has period 6 in all three variants")
    in_spec(c, "Ve←Ma = {3, 5, 6, 9, 11, 12} has period 6 under `varahamihira`")
    for variant in VARIANTS:
        table = S.bav_offsets(variant)["table"]
        c.eq("%s Sa←Ju" % variant, (table["Sa"]["Ju"], period(table["Sa"]["Ju"])), ([5, 6, 11, 12], 6))
        c.eq("%s Ve←Ma period" % variant, period(table["Ve"]["Ma"]), 6 if variant == "varahamihira" else 12)
    c.eq("varahamihira Ve←Ma", S.bav_offsets("varahamihira")["table"]["Ve"]["Ma"], [3, 5, 6, 9, 11, 12])
    c.done()


def _runs(houses):
    """AV §10.5's printed working: the number of maximal runs of consecutive houses, read around the circle (12 before
    1)."""
    return sum(1 for x in houses if (x - 2) % 12 + 1 not in houses)


def test_av6_cell_runs():
    """AV §6.5 items 1 and 2, from the tables under all three variants (bav_offsets, and strength.prastara with every
    other sign fixed): every row H[T][C] has 3 to 9 houses; with C in two adjacent signs (σ and σ + 1, for each of the
    12 σ), row T of the two prastāras differs in exactly 2 × runs(H[T][C]) cells and holds a point in both in
    |H| − runs of them; with the Lagna over any set of 10, 11 or 12 signs, all 84 of its cells take both values; and
    under bphs the printed runs of the Moon's, Saturn's and the Lagna's rows, with the counts printed for two adjacent
    signs, listed / fixed (a point all day): 50 / 34 (12), 40 / 44 (22) and 50 listed."""
    c = Checker("AV §6.5 runs")
    for lit in ("Every row of the three variants has 3 to 9 houses, so it is never empty or full and the count is never "
                "0.", "Under `bphs` the Moon's rows give runs 3, 4, 3, 5, 5, 2, 3 (targets Su–Sa): 50 cells listed and "
                "34 fixed, 12 of them a point all day", "Saturn's rows give runs 3, 3, 3, 3, 3, 2, 3: 40 cells listed "
                "and 44 fixed, 22 of them a point all day", "so a Λ of 10 signs or more lists all 84 cells",
                "A Λ of two adjacent signs lists 2 × runs(H[T][As]) cells per row. Under `bphs` the runs are 3, 3, 4, "
                "5, 3, 3, 4, so 50 cells are listed."):
        in_spec(c, lit)
    rnd = random.Random(65)
    for variant in VARIANTS:
        table = S.bav_offsets(variant)["table"]
        for C in CONTRIB_AS:
            key, ci = "La" if C == "As" else C, CONTRIB_AS.index(C)
            base = {k: rnd.randrange(12) for k in SEVEN + ["La", "Ra", "Ke"]}
            # row T of C with C in each sign x
            rows = {T: [S.prastara(T, dict(base, **{key: x}), variant)[ci] for x in range(12)] for T in SEVEN}
            for T in SEVEN:
                H = table[T][C]
                c.eq("%s %s←%s has 3 to 9 houses" % (variant, T, C), 3 <= len(H) <= 9, True)
                pairs = [(rows[T][x], rows[T][(x + 1) % 12]) for x in range(12)]
                c.eq("%s %s←%s in two adjacent signs: (cells listed, a point in both)" % (variant, T, C),
                     {(sum(a[s] != b[s] for s in range(12)), sum(a[s] & b[s] for s in range(12))) for a, b in pairs},
                     {(2 * _runs(H), len(H) - _runs(H))})
            if C == "As":
                for n in (10, 11, 12):
                    c.eq("%s As over every Λ of %d signs: all 84 cells take both values" % (variant, n),
                         all(len({rows[T][x][s] for x in lam}) == 2 for lam in itertools.combinations(range(12), n)
                             for T in SEVEN for s in range(12)), True)
    bphs = S.bav_offsets("bphs")["table"]
    for C, runs, counts in (("Mo", [3, 4, 3, 5, 5, 2, 3], (50, 34, 12)), ("Sa", [3, 3, 3, 3, 3, 2, 3], (40, 44, 22)),
                            ("As", [3, 3, 4, 5, 3, 3, 4], (50,))):
        got = [_runs(bphs[T][C]) for T in SEVEN]
        c.eq("bphs %s runs, targets Su-Sa" % C, got, runs)
        full = (2 * sum(got), 84 - 2 * sum(got), sum(len(bphs[T][C]) - r for T, r in zip(SEVEN, got)))
        c.eq("bphs %s in two adjacent signs: listed, fixed, a point all day (as far as printed)" % C,
             full[:len(counts)], counts)
    c.done()


SIDEREAL_DAY_H = 86164.0905 / 3600.0  # hours of a sidereal day: one turn of the ARMC
ARMC_STEP = 0.05  # AV §6.3 item 2 "Derived": ARMC steps of 0.05° (12 s of time)


def _ascendants(lat, eps):
    """SE's tropical ascendant (swe.houses_armc, whole sign: the Asc routine of houses_ex2, flips included) at ARMC
    steps of 0.05° over two turns."""
    return [swe.houses_armc(i * ARMC_STEP, lat, eps, b"W")[1][0] for i in range(int(round(720.0 / ARMC_STEP)) + 1)]


def _flips(asc):
    """The steps (index i: between ARMC (i − 1)·step and i·step) where the ascendant jumps by more than 90°, with the
    jump (°)."""
    out = []
    for i in range(1, len(asc)):
        d = ((asc[i] - asc[i - 1] + 180.0) % 360.0) - 180.0
        if abs(d) > 90.0:
            out.append((i, d))
    return out


def _longest_stay(asc):
    """AV §6.3 item 2 "Derived": the longest stretch without a flip in which the tropical ascendant stays within some
    30° arc (its range under 30°, so one half-open sign can hold it under the most unfavourable ayanāṃśa), in hours of
    sidereal time. Inside a stretch the ascendant is unwrapped; the window is found with two monotone deques."""
    cuts = [0] + [i for i, _d in _flips(asc)] + [len(asc)]
    best = 0
    for a, b in zip(cuts, cuts[1:]):
        u = [asc[a]]
        for i in range(a + 1, b):
            u.append(u[-1] + ((asc[i] - asc[i - 1] + 180.0) % 360.0) - 180.0)
        top, bottom, lo = deque(), deque(), 0
        for hi, v in enumerate(u):
            while top and u[top[-1]] <= v:
                top.pop()
            top.append(hi)
            while bottom and u[bottom[-1]] >= v:
                bottom.pop()
            bottom.append(hi)
            while u[top[0]] - u[bottom[0]] >= 30.0:
                lo += 1
                if top[0] < lo:
                    top.popleft()
                if bottom[0] < lo:
                    bottom.popleft()
            best = max(best, hi - lo)
    return best * ARMC_STEP / 360.0 * SIDEREAL_DAY_H


def _stay(lat, eps=23.45):
    return _longest_stay(_ascendants(lat, eps))


def _k(lat, eps=23.45):
    """AV §6.3 item 2: k = cot φ · cot ε."""
    return 1.0 / math.tan(math.radians(lat)) / math.tan(math.radians(eps))


def _long_gap_hours(lat, eps=23.45):
    """AV §6.3 item 2: the long gap between the two flips, (180° + 2·asin |k|) / 360° of a sidereal day."""
    return (180.0 + 2.0 * math.degrees(math.asin(abs(_k(lat, eps))))) / 360.0 * SIDEREAL_DAY_H


# AV §6.3 item 2 "The windows UT-3 accepts": the tzdata zones it names, and the length (h) of their days shorter than
# 23 h that it states (each zone's shortest), dated where it dates them (Troll's 26-h day too)
TZ_NAMED = {"America/St_Johns": 22.0, "Antarctica/Troll": 22.0, "Asia/Yangon": 21.5, "Indian/Cocos": 21.5,
            "Pacific/Nauru": 21.5, "Antarctica/Casey": 16.0, "America/Danmarkshavn": 21.0, "Asia/Ust-Nera": 21.0,
            "Antarctica/Mawson": 18.0, "Antarctica/Davis": 17.0, "Antarctica/Vostok": 17.0,
            "Antarctica/Macquarie": 14.0}
TZ_DATED = [("Antarctica/Troll", "2024-03-31", 22.0), ("Antarctica/Troll", "2024-10-27", 26.0),
            ("Asia/Yangon", "1942-05-01", 21.5), ("Indian/Cocos", "1942-05-01", 21.5),
            ("Pacific/Nauru", "1945-09-08", 21.5),
            ("America/Danmarkshavn", "1996-01-01", 21.0), ("Asia/Ust-Nera", "1981-04-01", 21.0),
            ("Antarctica/Casey", "2009-10-18", 21.0), ("Antarctica/Mawson", "1954-02-13", 18.0),
            ("Antarctica/Davis", "1957-01-13", 17.0), ("Antarctica/Davis", "1969-02-01", 17.0),
            ("Antarctica/Vostok", "1957-12-16", 17.0), ("Antarctica/Vostok", "1994-11-01", 17.0),
            ("Antarctica/Casey", "1969-01-01", 16.0), ("Antarctica/Macquarie", "1899-11-01", 14.0),
            ("Antarctica/Macquarie", "1948-03-25", 14.0), ("Antarctica/Casey", "2010-03-05", 27.0),
            ("Antarctica/Casey", "2023-03-09", 27.0)]
# AV §6.3 item 2: Casey's eight 21-h days from 2009-10-18 on (none later through 2399), and the 27-h day that follows
# each when the clock went back (AV §14 item 12, Port-C fix round 3, read with Python zoneinfo)
CASEY_21 = ["2009-10-18", "2011-10-28", "2016-10-22", "2018-10-07", "2019-10-04", "2020-10-04", "2021-10-03",
            "2022-10-02"]
CASEY_27 = ["2010-03-05", "2012-02-22", "2018-03-11", "2019-03-17", "2020-03-08", "2021-03-13", "2022-03-12",
            "2023-03-09"]


def _day_lengths(tz, lo=1800, hi=2100):
    """{date: hours} of the days of zone tz in years lo..hi shorter than 23 h or longer than 25 h, the length being the
    time from D 00:00 to D+1 00:00 on the zone clock (Python zoneinfo, the system tzdata; a 00:00 in a gap is read with
    the offset before it, as datetime's fold=0 does)."""
    z = ZoneInfo(tz)
    one = timedelta(days=1)
    d = datetime(lo, 1, 1).date()
    prev = datetime(d.year, d.month, d.day, tzinfo=z).astimezone(timezone.utc)
    out = {}
    while d.year <= hi:
        n = d + one
        nxt = datetime(n.year, n.month, n.day, tzinfo=z).astimezone(timezone.utc)
        h = (nxt - prev).total_seconds() / 3600.0
        if not 23.0 <= h <= 25.0:
            out[d.isoformat()] = h
        d, prev = n, nxt
    return out


def test_av6_lagna_derived():
    """AV §6.3 item 2 (derived), recomputed as its "Derived" bullet states, from SE's ascendant (swe.houses_armc,
    whole sign) at ARMC steps of 0.05° over two turns:
    - below the polar circle, no flip and the longest stay 2.16 h at 0°, 3.25 h at 60°, 4.13 h at 66.45° and 4.25 h at
      66.545° (ε = 23.45°);
    - beyond it, two flips per turn at the ARMC θ with sin θ = −k (k = cot φ · cot ε, within one step), each a jump of
      180°, the long gap (180° + 2·asin k) / 360° of a sidereal day; the longest stay 5.77 h at 70°, 8.45 h at 80°,
      13.51 h at 85°, 12.04 h at 89.75°, and 13.80 h at 84.09°, where it is the whole long gap (13.80 h), which at
      84.08° does not fit;
    - the maximum over 0°-89° in 1° steps, 66.48°-66.545° and 83.90°-84.30° in 0.01° steps, at ε = 23.45° (and the
      fine range at 23.43°), is 13.80 h, at 84.09° (23.45°); the southern latitudes give the northern figures;
    - every tzdata day AV §6.3 item 2 names (1800-2100: the zones' days shorter than 23 h, the dated ones at their
      stated lengths, Casey's two 27-h days among them, each zone's shortest as stated) is longer than that maximum;
      from 2009-10-18 through 2399 Casey's days outside 23-25 h are its eight 21-h days, each followed by one 27-h day
      (CASEY_21, CASEY_27); Troll has one 22-h and one 26-h day in every year from 2005 (to 2100) and no other day
      outside 23-25 h. test_av6_short_days_complete checks that the list is complete."""
    c = Checker("AV §6.3 item 2")
    for lit in ("2.16 h at the equator, 3.25 h at 60°, 4.13 h at 66.45° and 4.25 h at 66.545°, just below the circle "
                "(ε = 23.45°)", "at the ARMC θ with `sin θ = −k`, `k = cot φ · cot ε`. Each flip jumps it by exactly "
                "180°", "The two gaps between flips are `(180° ∓ 2·asin k) / 360°` of a sidereal day",
                "The longest stay is 13.80 h, at 84.09°", "the long gap there is 13.80 h",
                "The longest stay is 5.77 h at 70°, 8.45 h at 80°, 13.51 h at 85° and 12.04 h at 89.75°",
                "which is at most 13.8 h at any latitude", "ARMC steps of 0.05° (12 s of time) over two turns, "
                "with ε = 23.43° and 23.45°"):
        in_spec(c, lit)
    c.eq("ARMC step in seconds of sidereal time", round(ARMC_STEP / 360.0 * 86400.0), 12)
    figures = [(0.0, "2.16"), (60.0, "3.25"), (66.45, "4.13"), (66.545, "4.25"), (70.0, "5.77"), (80.0, "8.45"),
               (84.09, "13.80"), (85.0, "13.51"), (89.75, "12.04")]
    for lat, hours in figures:
        for sgn in (1.0, -1.0):
            asc = _ascendants(sgn * lat, 23.45)
            c.eq("longest stay at %+.3f° (h)" % (sgn * lat), "%.2f" % _longest_stay(asc), hours)
            fl = _flips(asc)
            if lat < 90.0 - 23.45:
                c.eq("no flip at %+.3f°" % (sgn * lat), fl, [])
                continue
            a = math.degrees(math.asin(_k(sgn * lat)))
            c.eq("two flips per turn at %+.3f°" % (sgn * lat), len(fl), 4)
            first = [i * ARMC_STEP for i, _d in fl[:2]]  # the first turn's flips, ARMC (°) at the step's end
            for th in ((180.0 + a) % 360.0, (360.0 - a) % 360.0):  # the two solutions of sin θ = −k
                c.close("%+.3f° a flip at θ = %.3f° (within a step)" % (sgn * lat, th),
                        min(abs(((x - th + 180.0) % 360.0) - 180.0) for x in first), 0.0, ARMC_STEP)
            c.eq("%+.3f° jumps of 180°" % (sgn * lat), [abs(abs(d) - 180.0) < 0.01 for _i, d in fl], [True] * 4)
            gap = first[1] - first[0]
            for got, exp in zip(sorted((gap, 360.0 - gap)), (180.0 - 2.0 * abs(a), 180.0 + 2.0 * abs(a))):
                c.close("%+.3f° gap between flips (°)" % (sgn * lat), got, exp, ARMC_STEP)
    c.eq("long gap at 84.09° (h)", "%.2f" % _long_gap_hours(84.09), "13.80")
    c.close("at 84.09° the stay is the whole long gap (h)", _stay(84.09), _long_gap_hours(84.09),
            ARMC_STEP / 360.0 * SIDEREAL_DAY_H)
    c.eq("at 84.08° the long gap does not fit", _stay(84.08) < _long_gap_hours(84.08) - 0.1, True)
    scanned = {}
    for lat in [float(x) for x in range(0, 90)] + [66.48, 66.52, 66.54, 66.545] + \
            [round(83.9 + 0.01 * i, 2) for i in range(41)]:
        scanned[lat] = _stay(lat)
    top = max(scanned, key=scanned.get)
    c.eq("maximum at ε = 23.45° (h, at °)", ("%.2f" % scanned[top], top), ("13.80", 84.09))
    fine_2343 = max(_stay(round(83.9 + 0.01 * i, 2), 23.43) for i in range(41))
    c.eq("maximum at ε = 23.43° over 83.90°-84.30° (h)", "%.2f" % fine_2343, "13.80")
    c.eq("below the polar circle the largest is at 66.545°", max(v for x, v in scanned.items() if x < 66.56),
         scanned[66.545])
    bound = max(scanned[top], fine_2343)
    for lit in ("Antarctica/Casey, America/Danmarkshavn (1996-01-01) and Asia/Ust-Nera (1981-04-01) have 21-h days, "
                "Casey from 2009-10-18 on", "Mawson (1954-02-13) has an 18-h day, and Davis and Vostok have 17-h days "
                "(Davis 1957-01-13 and 1969-02-01, Vostok 1957-12-16 and 1994-11-01)",
                "Casey 1969-01-01 is 16 h, and Antarctica/Macquarie 1899-11-01 and 1948-03-25 are 14 h",
                "the St John's double-daylight days of 1988 are 22 h and 26 h", "All of these are longer than 13.8 h",
                "Asia/Yangon and Indian/Cocos (1942-05-01) and Pacific/Nauru (1945-09-08) have 21.5-h days",
                "Antarctica/Troll has a 22-h and a 26-h day every year since 2005 (2024-03-31 and 2024-10-27, read "
                "with Python `zoneinfo`)"):
        in_spec(c, lit)
    days = {tz: _day_lengths(tz) for tz in TZ_NAMED}
    for tz, shortest in TZ_NAMED.items():
        short = {d: h for d, h in days[tz].items() if h < 23.0}
        c.eq("%s shortest day (h)" % tz, min(short.values()), shortest)
        c.eq("%s every day shorter than 23 h is longer than the longest stay %.3f h" % (tz, bound),
             all(h > bound for h in short.values()), True)
    for tz, d, h in TZ_DATED:
        c.eq("%s %s (h)" % (tz, d), days[tz].get(d), h)
    c.eq("St John's 1988: 22 h and 26 h", sorted(h for d, h in days["America/St_Johns"].items() if d[:4] == "1988"),
         [22.0, 26.0])
    c.eq("Troll: a 22-h and a 26-h day each year from 2005, no other day outside 23-25 h",
         sorted((int(d[:4]), h) for d, h in days["Antarctica/Troll"].items()),
         [(y, h) for y in range(2005, 2101) for h in (22.0, 26.0)])
    in_spec(c, "Casey from 2009-10-18 on: eight days (%s and %s) and none later through 2399, each followed by a 27-h "
               "day when the clock went back (%s to %s)" % (", ".join(CASEY_21[:-1]), CASEY_21[-1], CASEY_27[0],
                                                             CASEY_27[-1]))
    c.eq("Casey from 2009-10-18 through 2399: its eight 21-h days, each followed by one 27-h day, and no other day "
         "outside 23-25 h",
         sorted((d, h) for d, h in _day_lengths("Antarctica/Casey", 2009, 2399).items() if d >= "2009-10-18"),
         [day for d21, d27 in zip(CASEY_21, CASEY_27) for day in ((d21, 21.0), (d27, 27.0))])
    c.done()


_POSIX_NAME = r"<[^>]*>|[A-Za-z]{3,}"  # a POSIX TZ zone name: quoted, or three letters or more
_POSIX_OFFSET = r"[+-]?\d{1,3}(?::\d{1,2}){0,2}"  # [+-]hh[:mm[:ss]], positive west of Greenwich


def _posix_seconds(text):
    """A POSIX TZ offset [+-]hh[:mm[:ss]] in seconds east of Greenwich (the string counts west)."""
    h, m, s = (int(x) for x in (text.lstrip("+-").split(":") + ["0", "0"])[:3])
    return (1 if text[0] == "-" else -1) * (3600 * h + 60 * m + s)


def _tzif(key):
    """The TZif file (RFC 8536, version 2 or later) that zoneinfo reads for key, from the first zoneinfo.TZPATH
    directory that holds it: (its bytes, its transitions from the 64-bit block as (UTC s, offset before, offset after), the
    footer's standard offset and daylight offset or None). Offsets are seconds east; before the first transition the
    offset is time type 0's (RFC 8536 §3.2)."""
    path = next(p for p in (os.path.join(d, key) for d in zoneinfo.TZPATH) if os.path.isfile(p))
    with open(path, "rb") as f:
        data = f.read()
    if data[:4] != b"TZif" or data[4] == 0:
        raise ValueError("%s: not a TZif file of version 2 or later" % key)
    isut, isstd, leap, n, ntypes, nchars = struct.unpack(">6l", data[20:44])
    p = 44 + 5 * n + 6 * ntypes + nchars + 8 * leap + isstd + isut  # the second header, after the 32-bit block
    isut, isstd, leap, n, ntypes, nchars = struct.unpack(">6l", data[p + 20:p + 44])
    p += 44
    times = struct.unpack(">%dq" % n, data[p:p + 8 * n])
    offsets = [struct.unpack(">l", data[p + 9 * n + 6 * i:p + 9 * n + 6 * i + 4])[0] for i in range(ntypes)]
    after = [offsets[i] for i in data[p + 8 * n:p + 9 * n]]
    footer = data[p + 9 * n + 6 * ntypes + nchars + 12 * leap + isstd + isut:].decode("ascii").strip("\n")
    m = re.fullmatch(r"(%s)(%s)(?:(%s)(%s)?(?:,.*)?)?" % (_POSIX_NAME, _POSIX_OFFSET, _POSIX_NAME, _POSIX_OFFSET),
                     footer)
    if m is None:
        raise ValueError("%s: footer %r" % (key, footer))
    std = _posix_seconds(m.group(2))
    dst = None if m.group(3) is None else std + 3600 if m.group(4) is None else _posix_seconds(m.group(4))
    return data, list(zip(times, [offsets[0]] + after[:-1], after)), std, dst


def test_av6_short_days_complete():
    """AV §6.3 item 2's list of tzdata days shorter than 22 h is complete over 1800-2399, on every zone of
    zoneinfo.available_timezones(). A day's length is _day_lengths's (Python zoneinfo on the zone's TZif bytes); a date
    keeps the date sequence when its 00:00 falls on it (a skipped date's falls on the next). Every day within two days
    of an explicit transition is measured, so two transitions in one day are caught too. The transitions are read from
    the TZif file, and zoneinfo gives the offsets each states on either side of it. After the last one, the footer's
    rule alternates its two offsets (zoneinfo's offsets in 2399 are those two), at most 2 h apart in every zone, so no
    later day is shorter than 22 h. The days found are the dated ones, Casey's eight 21-h days from 2009-10-18 to
    2022-10-02 (CASEY_21; none later through 2399), and those of Asia/Rangoon, whose TZif bytes are Asia/Yangon's; the
    shortest is Macquarie's 14 h, on its two dates."""
    c = Checker("AV §6.3 item 2 short days")
    in_spec(c, "every day of 1800–2399 shorter than 22 h that keeps the date sequence, found from the transitions "
               "whose forward jump exceeds 2 h")
    in_spec(c, "The shortest is Macquarie's 14 h.")
    lo, hi = (datetime(y, 1, 1, tzinfo=timezone.utc).timestamp() for y in (1800, 2400))
    one = timedelta(days=1)
    data, short, unstated, footers, wide = {}, {}, [], [], []
    for key in sorted(zoneinfo.available_timezones()):
        data[key], transitions, std, dst = _tzif(key)
        z = ZoneInfo.from_file(io.BytesIO(data[key]), key=key)

        def offset(t):
            return (UT.EPOCH + timedelta(seconds=t)).astimezone(z).utcoffset().total_seconds()

        dates = set()
        for t, before, after in transitions:
            if lo - 3 * 86400 <= t < hi + 3 * 86400:
                if (offset(t - 1), offset(t)) != (before, after):
                    unstated.append((key, t, offset(t - 1), offset(t), before, after))
                for o in (before, after):
                    d0 = (UT.EPOCH + timedelta(seconds=t + o)).date()
                    dates.update(d0 + k * one for k in range(-2, 3))
        for d in dates:
            if 1800 <= d.year <= 2399:
                n = d + one
                start = datetime(d.year, d.month, d.day, tzinfo=z).astimezone(timezone.utc)
                stop = datetime(n.year, n.month, n.day, tzinfo=z).astimezone(timezone.utc)
                h = (stop - start).total_seconds() / 3600.0
                if h < 22.0 and start.astimezone(z).date() == d:
                    short[(key, d.isoformat())] = h
        late = {offset(datetime(2399, mo, dd, 12, tzinfo=timezone.utc).timestamp()) for mo in range(1, 13)
                for dd in (1, 15)}
        if late != ({std} if dst is None else {std, dst}):
            footers.append((key, sorted(late), std, dst))
        if dst is not None and abs(dst - std) > 7200:
            wide.append(key)
    c.eq("zoneinfo's offsets on either side of every transition in range are the TZif file's", unstated, [])
    c.eq("zoneinfo's offsets in 2399 are the footer's", footers, [])
    c.eq("footer rules more than 2 h apart", wide, [])
    unnamed = {key for key, _d in short} - set(TZ_NAMED)
    c.eq("zones not named, with a day under 22 h: Asia/Rangoon, Yangon's TZif bytes",
         {key: data[key] == data["Asia/Yangon"] for key in unnamed}, {"Asia/Rangoon": True})
    found = {("Asia/Yangon" if key == "Asia/Rangoon" else key, d): h for (key, d), h in short.items()}
    dated = {(tz, d): h for tz, d, h in TZ_DATED if h < 22.0}
    c.eq("every dated day under 22 h found, at its length", {kd: found.get(kd) for kd in dated}, dated)
    c.eq("Casey's days under 22 h from 2009-10-18 through 2399: the eight dates, 21 h each",
         {d: h for (tz, d), h in found.items() if tz == "Antarctica/Casey" and d >= "2009-10-18"},
         {d: 21.0 for d in CASEY_21})
    c.eq("no other day under 22 h",
         {kd: h for kd, h in found.items()
          if kd not in dated and not (kd[0] == "Antarctica/Casey" and kd[1] in CASEY_21)}, {})
    shortest = min(found.values())
    c.eq("the shortest day (h) and where", (shortest, sorted(kd for kd, h in found.items() if h == shortest)),
         (14.0, [("Antarctica/Macquarie", "1899-11-01"), ("Antarctica/Macquarie", "1948-03-25")]))
    c.done()


# AV §6.3 item 2 and §6.4, the day an LMT line ends far west of the zone's meridian: Antarctica/South_Pole (a link to
# Pacific/Auckland) on 1868-11-01. TZDB's New Zealand LMT line (11:39:04, "LMT 1868 Nov 2") ends at 12:20:56 UT, and
# the clock goes to +11:30.
NZ_LMT_END = "1868-11-01T12:20:56.000Z"
ZONE_LMT = {"core": {"time": {"lmtPolicy": "zoneLmt"}}}
# (lat, lon, settings patch, the window (h) as printed, `prastara.As` listed where the item states it, else None)
LMT_WINDOWS = [(-89.99, 0.0, None, "12.50", True), (-84.09, 10.0, None, "13.17", True),
               (-89.99, -5.2, None, "12.15", True), (-89.99, 20.0, None, "13.83", None),
               (-89.99, -6.0, None, "36.10", None), (-89.99, 0.0, ZONE_LMT, "24.15", None)]


def test_av6_lmt_windows():
    """AV §6.3 item 2 and §6.4: Antarctica/South_Pole on 1868-11-01, through unknown_time with the LMT line's end at
    12:20:56 UT (_run's lmt_end). South_Pole's TZif bytes are Auckland's, its first line ends at that instant, and its
    offset goes from +11:39:04 to +11:30 there. Under the default lmtPolicy the window at lon 0 is 00:00-12:30 UT,
    12.50 h; it is 13.17 h at lon 10°, 13.83 h at lon 20°, 12.15 h at lon -5.2° and 36.10 h at lon -6°, and 24.15 h at
    lon 0 under zoneLmt. `prastara.As` is listed at (-89.99°, 0°), (-84.09°, 10°) and (-89.99°, -5.2°), where the Lagna
    sampled at 30-s steps flips (jumps by more than 90° in a step); in every window `As` is listed iff the sampled
    Lagna takes two signs, and the record key rules of AV §6.1 hold (_record_checks)."""
    c = Checker("AV §6.3 item 2 LMT-era windows")
    for lit in ("Example: Antarctica/South_Pole, a link to Pacific/Auckland, on 1868-11-01. New Zealand's LMT "
                "(+11:39:04) ended at 12:20:56 UT, and the clock went to +11:30.",
                "so the window is 00:00–12:30 UT, 12.50 h. It is 13.17 h at lon 10°, 13.83 h at lon 20° and 12.15 h at "
                "lon −5.2°. Under `zoneLmt` the day is 24.15 h.", "the window is long: 36.10 h at lon −6° (measured)",
                "`prastara.As` is listed at (−89.99°, 0°), (−84.09°, 10°) and (−89.99°, −5.2°), because each window "
                "contains a flip"):
        in_spec(c, lit)
    end = UT.iso_ms(NZ_LMT_END)
    c.eq("South_Pole's TZif bytes are Auckland's", _tzif("Antarctica/South_Pole")[0] == _tzif("Pacific/Auckland")[0],
         True)
    c.eq("South_Pole's first line ends at 12:20:56 UT", UT.first_line_end("Antarctica/South_Pole"), end)
    pole = ZoneInfo("Antarctica/South_Pole")
    c.eq("offsets before and at it", [(UT.EPOCH + timedelta(milliseconds=end + d)).astimezone(pole).utcoffset()
                                      for d in (-1, 0)], [timedelta(hours=11, minutes=39, seconds=4),
                                                          timedelta(hours=11, minutes=30)])
    for lat, lon, patch, hours, as_listed in LMT_WINDOWS:
        place = {"lat": lat, "lon": lon, "elevation": 0, "tz": "Antarctica/South_Pole"}
        label = "(%.2f°, %.1f°)%s" % (lat, lon, " zoneLmt" if patch else "")
        res, _a, keys, prast = _keys(place, "1868-11-01", NZ_LMT_END, patch)
        c.eq("%s window (h)" % label, "%.2f" % ((res["u1_ms"] - res["u0_ms"]) / 3600000.0), hours)
        samples = _samples(place, res["U0"], res["U1"])
        c.eq("%s As listed iff the sampled Lagna takes two signs" % label, "As" in prast,
             len({sg["La"] for sg in samples}) >= 2)
        _record_checks(c, label, keys, prast, samples)
        if as_listed is not None:
            steps = int((res["U1"] - res["U0"]) / STEP) + 1
            lagna = [astro.lagna(res["U0"] + k * STEP, lat, lon) for k in range(steps)]
            c.eq("%s As listed, and the Lagna flips" % label,
                 ("As" in prast, any(abs((b - a + 180.0) % 360.0 - 180.0) > 90.0 for a, b in zip(lagna, lagna[1:]))),
                 (as_listed, True))
    res, _a = _run({"lat": -89.99, "lon": 0.0, "elevation": 0, "tz": "Antarctica/South_Pole"}, "1868-11-01", NZ_LMT_END)
    c.eq("(-89.99°, 0°) window 00:00-12:30 UT", (res["u0_ms"], res["u1_ms"]),
         (UT.iso_ms("1868-11-01T00:00:00.000Z"), UT.iso_ms("1868-11-01T12:30:00.000Z")))
    c.done()


# AV §6.3 item 2, the bullet "A date-line change" (the default lmtPolicy only): Asia/Manila's −15:56:08 LMT line ends at
# JUMP and the zone goes to +8:03:52, and LM-4 moves the birthplace clock by a whole day there. _run takes the end of
# Manila's LMT era, LMT_END["E15-V25"], as for the slivers; the places are at latitude 14.6°.
JUMP = "1844-12-31T15:56:08.000Z"
# (date, lon, the window as the item prints it, `prastara.As` listed where AV §14 item 12 states it, else None)
DATELINE_WINDOWS = [("1844-12-31", 100.0, "5032 s", True), ("1844-12-31", 0.0, "8.06 h", True),
                    ("1844-12-31", -58.0, "11.93 h", True), ("1844-12-30", -58.0, "12.07 h", True),
                    ("1845-01-01", -60.0, "12.06 h", True), ("1845-01-01", -85.0, "13.73 h", True),
                    ("1845-01-01", -179.9, "20.06 h", None), ("1844-12-30", -32.0, "13.8022 h", None),
                    ("1844-12-30", -32.1, "13.7956 h", None), ("1845-01-01", -86.0, "13.7978 h", None),
                    ("1845-01-01", -86.1, "13.8044 h", None)]


def _manila(lon):
    return {"lat": 14.6, "lon": lon, "elevation": 0, "tz": "Asia/Manila"}


def _length(res, printed):
    """The window [U0, U1) in printed's unit and to its decimals: UT-9's windowSeconds ('5032 s') or hours
    ('8.06 h')."""
    value, unit = printed.split()
    if unit == "s":
        return "%d s" % ut.window_seconds(res["u0_ms"], res["u1_ms"])
    return "%.*f h" % (len(value.split(".")[1]), (res["u1_ms"] - res["u0_ms"]) / 3600000.0)


def test_av6_dateline_windows():
    """AV §6.3 item 2 (the bullet "A date-line change") and §6.4, AV §14 item 12 (Port-C fix rounds 3 and 4):
    Asia/Manila at latitude 14.6° under the default lmtPolicy, through unknown_time with Manila's LMT era (_run's
    lmt_end). 1844-12-31 runs from the jump to 24:00 and its noon was skipped (5032 s at 100° E, 8.06 h at lon 0,
    11.93 h at −58°); 1844-12-30 runs from 00:00 to the jump (12.07 h at −58°; 13.8022 h at −32° and 13.7956 h at
    −32.1°, either side of −32.03°); west of −59.03° 1845-01-01 runs from the jump to 24:00 and keeps its noon (12.06 h
    at −60°, 13.73 h at −85°, 20.06 h at −179.9°; 13.7978 h at −86° and 13.8044 h at −86.1°, either side of −86.03°).
    In each window `As` is listed iff the sampled Lagna takes two signs, and it is listed in the six windows AV §14
    item 12 names; the record key rules of AV §6.1 hold (_record_checks). 1844-12-31 at lon −60° is refused with
    UT-4.1's message: the clock leaves the date before its noon."""
    c = Checker("AV §6.3 item 2 date-line windows")
    for lit in ("Asia/Manila's −15:56:08 LMT line (TZDB) ends at 1844-12-31T15:56:08Z, and the zone goes to +8:03:52.",
                "1844-12-31 runs from the jump to 24:00, 8:03:52 − 4λ: 712 s at 118° E (E15-V25), but 1 h 23 min 52 s "
                "at 100° E, 8.06 h at lon 0 and 11.93 h at lon −58°. Its noon was skipped",
                "1844-12-30 runs from 00:00 to the jump, 15:56:08 + 4λ: 12.07 h at lon −58°, and shorter than 13.8 h "
                "for λ in (−59.03°, −32.03°).",
                "It leaves 1844-12-31 before its noon, and UT-4.1 refuses that date.",
                "The date after the jump, 1845-01-01, runs from the jump to 24:00, again 8:03:52 − 4λ: 12.06 h at lon "
                "−60°, 13.73 h at lon −85° and 20.06 h at lon −179.9°, shorter than 13.8 h for λ in (−86.03°, "
                "−59.03°). Its noon is kept",
                "1844-12-30 lasts 13.8022 h at −32° and 13.7956 h at −32.1°, and 1845-01-01 13.7978 h at −86° and "
                "13.8044 h at −86.1°.",
                "On each the Lagna takes two signs and `prastara.As` is listed.",
                "1844-12-31 at lon 100° is 5032 s (1 h 23 min 52 s)"):
        in_spec(c, lit)
    jump = UT.iso_ms(JUMP)
    for date, lon, printed, as_listed in DATELINE_WINDOWS:
        place = _manila(lon)
        label = "Manila %s at lon %.1f°" % (date, lon)
        res, _a, keys, prast = _keys(place, date, LMT_END["E15-V25"])
        c.eq("%s window" % label, _length(res, printed), printed)
        before = date == "1844-12-30"  # the date before the jump ends there; the others start there
        c.eq("%s %s at the jump" % (label, "U1" if before else "U0"), res["u1_ms" if before else "u0_ms"], jump)
        c.eq("%s noon" % label, res["working"]["noonResolution"], "afterGap" if date == "1844-12-31" else "single")
        samples = _samples(place, res["U0"], res["U1"])
        c.eq("%s As listed iff the sampled Lagna takes two signs" % label, "As" in prast,
             len({sg["La"] for sg in samples}) >= 2)
        if as_listed is not None:
            c.eq("%s As listed" % label, "As" in prast, as_listed)
        _record_checks(c, label, keys, prast, samples)
    # UT-4.1's message, <A> and <B> the readings at JUMP − 1 ms and at JUMP. At lon −60° (4λ = −240 min) LM-4's
    # k = round((c − 4λ) / 1440) is 0 before the jump (c = −956.13 min) and 1 after it (c = +483.87 min): the offsets
    # are −4 h and +20 h, so the clock reads 1844-12-31 11:56:07.999 (seconds truncated) and then 1845-01-01 11:56:08.
    try:
        _run(_manila(-60.0), "1844-12-31", LMT_END["E15-V25"])
        c.eq("Manila 1844-12-31 at lon -60.0° refused", False, True)
    except ti.TimeError as e:
        c.eq("Manila 1844-12-31 at lon -60.0° refused (UT-4.1)", (e.code, e.message),
             ("INVALID_INPUT", "The date 1844-12-31 did not reach noon at this place: the clocks went from 1844-12-31 "
              "11:56:07 straight to 1845-01-01 11:56:08, so it has no working moment for an unknown birth time"))
    c.done()
