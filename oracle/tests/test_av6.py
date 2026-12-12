"""Oracle tests for AV6, the per-contributor unknown-time keys `ashtakavarga.prastara.<C>`, package IR-AV (+O)
(docs/spec/redesign/IR-AV.md §6, §10.5, cited "AV §x").

The rule (AV §6.1) is shipped and unchanged: unknown_time.py's state walk lists `ashtakavarga.prastara.<C>` (La written
As) when the contributor's 7 × 12 column takes more than one value over the unknown-time window, and the record key
`ashtakavarga` when some `ashtakavarga.*` key is listed. These tests check:
- AV §10.5's six vectors (derived, SWE) through unknown_time's keys: the listed prastāra keys, `As` iff the Lagna
  sampled at 30-s steps takes at least two signs (AV §6.3 item 2), the record key iff some key of the family and no key
  of the family when no column moves and no node changes sign (AV §6.1), a graha's
  key listed iff its `bodies.<C>.sign` key is (AV §6.3 item 1), Λ where the vector states it, and the sign-change
  instants the table prints (the oracle's own bisection on SWE, to the printed 0.1 s). AV6-DEL's change is also
  checked against the published Drik Panchang reading "Meṣa until 04:14". AV6-GUAM, the 2-s date-line sliver of
  E15-V28, lists no key of the family;
- soundness and completeness at 30-s steps over each vector's window: an unlisted contributor keeps one column, a
  listed one takes more than one (AV §11's sweep, on the oracle's positions and Lagna, independent of the state walk);
- AV §11 on 23 unknown-time charts (the six vectors, the E15-V25 and V26 slivers and 15 generated ones, three of them
  polar): soundness, completeness, `As` iff two sampled Lagna signs (always in a window over 13.81 h) and the record
  key rules of AV §6.1;
- AV §6.1's node exception on computeAshtakavarga's rows (moving only the nodes moves an ekādhipatya row under
  planetsLagnaNodes and planetsNodes only, never a prastāra column), and AV §6.4's Rāhu in the three 1844 slivers;
- AV §6.2's lemma by enumeration (8 contributors × 3 variants × 11 rotations) and its two period-6 rows;
- AV §6.3 item 2's derived figures, recomputed from SE's ascendant (swe.houses_armc) as its "Derived" bullet states:
  the longest stay of the Lagna in one sign below and beyond the polar circle, the maximum 13.80 h at 84.09°, the flips
  and the long gap from the closed form; and every tzdata day the item names is longer than that maximum.
Expected values come only from the spec text, the published reading and E15's window; the TypeScript sources were not
read.

Run: python -I -m pytest oracle/tests/test_av6.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import math
import os
import random
import re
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
import unknown_time as ut

with open(os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-AV.md"), encoding="utf-8") as _f:
    SPEC = _f.read()
SPEC_WORDS = " ".join(SPEC.split())  # each run of whitespace one space, for wrapped sentences
TABLE = {r.split("|")[1].strip(): r for r in SPEC.splitlines() if r.startswith("| AV6-")}  # AV §10.5's rows

SEVEN = list(S.PLANETS)
CONTRIB_AS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"]  # AV §1 CONTRIB (the oracle's La is As)
VARIANTS = ("bphs", "varahamihira", "bphsLiteralText")
STEP = 30.0 / 86400.0  # AV §10.5 and §11: 30-s steps

CHN = {"lat": 13.0878, "lon": 80.2785, "elevation": None, "tz": "Asia/Kolkata"}
DEL = {"lat": 28.6139, "lon": 77.2090, "elevation": None, "tz": "Asia/Kolkata"}
TRO = {"lat": 69.6492, "lon": 18.9553, "elevation": None, "tz": "Europe/Oslo"}
GUAM = {"lat": 13.47567, "lon": 144.74, "elevation": 0, "tz": "Pacific/Guam"}  # E15-V28's place
# the UTC instant at which a zone's LMT era ends, for the 1844 date-line slivers (E15-V25, V26, V28; test_unknown_time)
LMT_END = {"AV6-GUAM": UT.GUAM_LMT_END, "E15-V25": UT.MANILA_LMT_END, "E15-V26": UT.MANILA_LMT_END}

# AV §10.5: id, place, date, the graha sign changes in [U0, U1) as (body, from, to, local clock time), the listed
# prastāra keys, Λ where the table states it (sign indices, Aries 0)
VECTORS = [
    ("AV6-REF", CHN, "1987-08-23", [], ["As"], list(range(12))),
    ("AV6-CHN15", CHN, "1980-03-15", [("Sa", "Vi", "Le", "05:07:39.8")], ["As", "Sa"], None),
    ("AV6-CHN16", CHN, "1980-03-16", [("Mo", "Aq", "Pi", "20:04:49.1")], ["As", "Mo"], None),
    ("AV6-DEL", DEL, "2024-06-05", [("Mo", "Ar", "Ta", "04:13:54.2")], ["As", "Mo"], None),
    ("AV6-TRO", TRO, "2026-07-21", [("Mo", "Vi", "Li", "04:24:43.3")], ["As", "Mo"], [0, 1, 3, 4, 5, 6, 7, 9, 10, 11]),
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


def _run(place, date, lmt_end=None):
    """unknown_time on the civil day at place (zone time, default settings): (resolved window, analysis), computed
    once per chart for all tests. lmt_end: the ISO instant at which the zone's LMT era ends (the 1844 slivers). SE's
    sidereal mode is reset after it, for _sign."""
    key = (place["tz"], place["lat"], place["lon"], date)
    if key not in _RUNS:
        res, a, _s = UT.run(place, date, {}, full=False, lmt_end=None if lmt_end is None else UT.iso_ms(lmt_end))
        _RUNS[key] = res, a
    astro.init()
    return _RUNS[key]


def _local_jd(place, date, clock):
    """'HH:MM:SS.f' on date in place's zone -> JD UT."""
    y, m, d = (int(x) for x in date.split("-"))
    h, mi, sec = clock.split(":")
    wall = datetime(y, m, d, int(h), int(mi), tzinfo=ZoneInfo(place["tz"])) + timedelta(seconds=float(sec))
    utc = wall.astimezone(timezone.utc)
    return swe.julday(utc.year, utc.month, utc.day,
                      utc.hour + utc.minute / 60.0 + (utc.second + utc.microsecond / 1e6) / 3600.0)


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
    ts.append(U1 - 1.0 / 86400000.0)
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


def _keys(vid, place, date):
    """(res, the indeterminate keys, the listed prastāra contributors) of one chart."""
    res, a = _run(place, date, LMT_END.get(vid))
    keys = a["indeterminate"]
    return res, a, keys, [k.split(".")[-1] for k in keys if k.startswith("ashtakavarga.prastara.")]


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


def test_av6_vectors():
    """AV §10.5: the listed prastāra keys; `As` listed iff the Lagna sampled at 30-s steps (and the window's last
    millisecond) takes at least two signs (AV §6.3 item 2); the record key rules of AV §6.1 (_record_checks); a
    graha's key listed iff its sign key is; Λ where stated; the sign-change instants (to the printed 0.1 s); the
    all-day signs of AV6-REF and AV6-GUAM; AV6-GUAM's window (E15-V28, 1 ms) and no key of the family in it; AV6-DEL
    against Drik Panchang."""
    c = Checker("AV §10.5 AV6")
    windows = {}
    for vid, place, date, changes, listed, lam in VECTORS:
        res, a, keys, prast = _keys(vid, place, date)
        windows[vid] = res["U0"], res["U1"]
        c.eq("%s prastāra keys" % vid, sorted(prast, key=CONTRIB_AS.index), sorted(listed, key=CONTRIB_AS.index))
        samples = _samples(place, res["U0"], res["U1"])
        sampled = {sg["La"] for sg in samples}
        c.eq("%s As listed iff the sampled Lagna takes two signs" % vid, "As" in prast, len(sampled) >= 2)
        _record_checks(c, vid, keys, prast, samples)
        for C in SEVEN:
            c.eq("%s prastara.%s listed iff bodies.%s.sign" % (vid, C, C), C in prast, "bodies.%s.sign" % C in keys)
        if lam is not None:
            walk = ut.StateWalk(a["ctx"], a["arcs"])
            c.eq("%s Λ" % vid, sorted(walk.lagna_signs("D1", res["U0"], res["U1"])), lam)
            c.eq("%s sampled Lagna signs within Λ" % vid, sampled <= set(lam), True)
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
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        fix = {v["id"]: v for v in json.load(f)["vectors"]}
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
    `bodies.<C>.sign` is listed and its sampled sign takes two values); `As` listed iff the sampled Lagna takes two
    signs, and always in a window longer than 13.81 h (AV §6.3 item 2); the record key rules of AV §6.1
    (_record_checks)."""
    c = Checker("AV §11 AV6 23 charts")
    charts = [(vid, place, date) for vid, place, date, *_rest in VECTORS] + SLIVERS + _generated_charts()
    c.eq("23 charts", len(charts), 23)
    c.eq("polar charts: the three generated and AV6-TRO", sum(1 for _v, pl, _d in charts if abs(pl["lat"]) > 66.57),
         4)
    for vid, place, date in charts:
        res, _a, keys, prast = _keys(vid, place, date)
        samples = _samples(place, res["U0"], res["U1"])
        states = {tuple(sorted(s.items())) for s in samples}
        for variant in VARIANTS:
            for C in CONTRIB_AS:
                if C not in prast:
                    c.eq("%s %s %s absent: one column" % (vid, variant, C),
                         len({_column(C, dict(st), variant) for st in states}), 1)
        for C in SEVEN:
            if C in prast:
                c.eq("%s %s listed: its sign key listed and its sign changes" % (vid, C),
                     ("bodies.%s.sign" % C in keys, len({sg[C] for sg in samples}) >= 2), (True, True))
        lagna = {sg["La"] for sg in samples}
        c.eq("%s As listed iff the sampled Lagna takes two signs" % vid, "As" in prast, len(lagna) >= 2)
        if (res["U1"] - res["U0"]) * 24.0 > 13.81:
            c.eq("%s window over 13.81 h: As listed" % vid, "As" in prast, True)
        _record_checks(c, vid, keys, prast, samples)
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
# 23 h that it states, dated where it dates them
TZ_NAMED = {"America/St_Johns": 22.0, "Antarctica/Casey": 16.0, "America/Danmarkshavn": 21.0, "Asia/Ust-Nera": 21.0,
            "Antarctica/Mawson": 18.0, "Antarctica/Davis": 17.0, "Antarctica/Vostok": 17.0,
            "Antarctica/Macquarie": 14.0}
TZ_DATED = [("America/Danmarkshavn", "1996-01-01", 21.0), ("Asia/Ust-Nera", "1981-04-01", 21.0),
            ("Antarctica/Casey", "2009-10-18", 21.0), ("Antarctica/Mawson", "1954-02-13", 18.0),
            ("Antarctica/Casey", "1969-01-01", 16.0), ("Antarctica/Macquarie", "1899-11-01", 14.0),
            ("Antarctica/Macquarie", "1948-03-25", 14.0)]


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
      stated lengths, each zone's shortest as stated, Casey's 21-h days from 2009-10-18 on) is longer than that
      maximum."""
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
                "Casey from 2009-10-18 on", "Mawson (1954-02-13) has an 18-h day, and Davis and Vostok have 17-h days",
                "Casey 1969-01-01 is 16 h, and Antarctica/Macquarie 1899-11-01 and 1948-03-25 are 14 h",
                "the St John's double-daylight days of 1988 are 22 h and 26 h", "All of these are longer than 13.8 h"):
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
    c.eq("Casey's short days from 2009-10-18 on: 21 h",
         sorted({h for d, h in days["Antarctica/Casey"].items() if d >= "2009-10-18" and h < 23.0}), [21.0])
    c.done()
