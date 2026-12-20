"""Oracle tests of package IR-BT's BT1 (the sensitivity window), BT2 (part names), BT5 (wall-clock readings) and VA1
(the varga cells of the grahas): docs/spec/redesign/IR-BT.md §2-§5 and §9 (cited IR-BT §x), with every vector of its
§10.1-§10.3, as the spec prints them and as test/fixtures/external/IR-BT.json records them. VA2 is tested in
test_vimshopaka_day_range.py, and the D1 exaltation key (§6.3, §10.5) in test_exalted_key.py.

Written from the spec delta only (the TypeScript of the package was not read). Every reported change is re-derived by
direct ephemeris evaluation on the 1 ms grid, and the lists are checked for completeness against independent scans.

Run: python -I -m pytest oracle/tests/test_sensitivity_window.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import calendar
import json
import os
import random
import re
from datetime import datetime

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump
import dump_registry
import dump_settings
import sensitivity as S
import timeinput as TI

IR_BT = os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-BT.md")
VARIANT_FILE = os.path.join(_vec.ORACLE, "variants", "sensitivityWindow.json")
SIGN = {a: i for i, a in enumerate(_vec.SIGNS)}
CAP = 64  # IR-BT §2.2 (IC §5): BT1's list is null when (-W, W] holds more than 64 changes

# IR-BT §10 places (latitude, longitude, elevation m)
PUNE = (18.51957, 73.85535, 0.0)  # GeoNames Pune, as E12-X-P01
CHENNAI = (13.0878, 80.2785, 6.0)
DELHI = (28.6139, 77.2090, 216.0)
NEW_YORK = (40.7128, -74.0060, 10.0)
DUBLIN = (53.3331, -6.2489, 0.0)
TROMSO = (69.6496, 18.956, 0.0)  # AC E12-X-W01


# ---------------------------------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------------------------------


def utc_ms(y, mo, d, h=0, mi=0, s=0):
    return calendar.timegm((y, mo, d, h, mi, s, 0, 0, 0)) * 1000


def clock_birth(y, mo, d, h, mi, s, off_min):
    """(jdUt1, birthWallMs) of a clock birth at offset off_min (AC §1.4.7; jdConversion utcToJd)."""
    wall = S.birth_wall_ms_clock(y, mo, d, h, mi, s)
    return TI.clock_jd_ut(wall - off_min * 60000), wall


def hms(wall_ms):
    """'HH:MM:SS.mmm' of a UTC-encoded wall reading."""
    return "%s.%03d" % (S.label(wall_ms).strftime("%H:%M:%S"), wall_ms % 1000)


def find(facts, fact, varga=None):
    return next(f for f in facts if f["fact"] == fact and f["varga"] == varga)


def triples(changes):
    return [(c["atMs"], c["from"], c["to"]) for c in changes]


def names(changes):
    return [(c["part"]["fromName"], c["part"]["toName"]) if "part" in c else None for c in changes]


def lagna_c(jd, lat, lon, key, sens):
    """AC §1.4.1 c(k) of the Lagna fact of varga `key`, by direct evaluation."""
    return lambda k: S.varga_sign(astro.lagna(S.jd_at(jd, k), lat, lon), key, sens)


def moon_c(jd, fact):
    return lambda k: S.moon_value(fact, astro.body_position(S.jd_at(jd, k), "Mo", None, "mean")["lon"])


def stepwise(changes, value0):
    """The value at grid instant k of the step function a change list describes: the `to` of the last change at or
    before k, else the first change's `from` (value0 when the list is empty)."""
    def v(k):
        cur = changes[0]["from"] if changes else value0
        for c in changes:
            if c["atMs"] <= k:
                cur = c["to"]
        return cur
    return v


def seeded_charts(n, seed, lat_max=60.0):
    """n charts (jd_ut, lat, lon, tz_offset_hours) over 1950-2050, |lat| <= lat_max (IR-BT §11 item 1)."""
    rng = random.Random(seed)
    out = []
    for _ in range(n):
        lon = rng.uniform(-180.0, 180.0)
        out.append((rng.uniform(2433282.5, 2469807.5), rng.uniform(-lat_max, lat_max), lon, float(round(lon / 15.0))))
    return out


# ---------------------------------------------------------------------------------------------------------------------
# BT1-P-01 and BT2-T-01 (IR-BT §10.1)
# ---------------------------------------------------------------------------------------------------------------------

PUNE_BIRTH = (1991, 3, 14, 6, 22, 0)
PUNE_D9 = [  # atMs, from, to, fromName, toName, wall (IST)
    (-1485535, "Cp", "Aq", "Manushya", "Rakshasa", "05:57:14.465"),
    (-840350, "Aq", "Pi", "Rakshasa", "Deva", "06:07:59.650"),
    (-200760, "Pi", "Ar", "Deva", "Manushya", "06:18:39.240"),
    (434162, "Ar", "Ta", "Manushya", "Rakshasa", "06:29:14.162"),
    (1065359, "Ta", "Ge", "Rakshasa", "Deva", "06:39:45.359"),
    (1693783, "Ge", "Cn", "Deva", "Rakshasa", "06:50:13.783"),
]
# the published times (JHB, as E12-X-P01) and their tolerances against the label: D9 ±60 s, D1 ±90 s
PUBLISHED = [("D9", -200760, (6, 19, 0), 60), ("D9", 434162, (6, 29, 0), 60), ("D1", 1693783, (6, 50, 0), 90)]


def _pune(window_sec, overrides=None):
    jd, wall = clock_birth(*PUNE_BIRTH, 330)
    o = {"core.birthTimeUncertaintySec": 180}
    o.update(overrides or {})
    astro.init()
    return jd, wall, S.sensitivity_window(window_sec, jd, PUNE[0], PUNE[1], PUNE[2], 5.5, o)


def test_bt1_p01_pune():
    """IR-BT §10.1 BT1-P-01: the D9 and D1 facts field by field at windowSec 1800, the walls, the published times."""
    c = Checker("IR-BT BT1-P-01")
    jd, wall, win = _pune(1800)
    c.eq("jdUt (UT1)", jd, 2448329.5361166038)
    c.close("Lagna", astro.lagna(jd, PUNE[0], PUNE[1]), 321.05157604837166, 1e-9)
    c.eq("windowSec", win["windowSec"], 1800)
    d9 = find(win["facts"], "lagna", "D9")
    c.eq("D9 chart fields", [d9[k] for k in ("value", "prevMs", "nextMs", "horizonMs", "status")],
         [0, -200760, 434162, S.LAGNA_HORIZON_MS, "stable"])
    c.eq("D9 changes", triples(d9["changes"]), [(k, SIGN[a], SIGN[b]) for k, a, b, _f, _t, _w in PUNE_D9])
    c.eq("D9 names", names(d9["changes"]), [(f, t) for _k, _a, _b, f, t, _w in PUNE_D9])
    clock = S.clock_fn("zone", 330, u0=wall - 330 * 60000, F=S.zone_offset_fn("Asia/Kolkata"))
    c.eq("D9 walls", [hms(w) for w in S.wall_at([k for k, *_ in PUNE_D9], wall, 330, clock)["wallMs"]],
         [w for *_, w in PUNE_D9])
    d1 = find(win["facts"], "lagna", "D1")
    c.eq("D1 chart fields", [d1[k] for k in ("value", "prevMs", "nextMs", "status")], [10, -4140031, 1693783, "stable"])
    c.eq("D1 changes (no part)", d1["changes"], [{"atMs": 1693783, "from": 10, "to": 11}])
    c.eq("D1 prevMs wall", hms(S.wall_at([-4140031], wall, 330, clock)["wallMs"][0]), "05:12:59.969")
    for varga, k, t, tol in PUBLISHED:
        got = S.label(S.wall_at([k], wall, 330, clock)["wallMs"][0])
        c.eq("%s %d within %d s of the published %02d:%02d" % (varga, k, tol, t[0], t[1]),
             abs((got - datetime(1991, 3, 14, *t)).total_seconds()) <= tol, True)
    # the chart's own list at U = 180 s is empty: every non-changes field above is the chart's (status stable)
    chart = S.compute(jd, PUNE[0], PUNE[1], PUNE[2], 5.5, {"core.birthTimeUncertaintySec": 180})
    c.eq("chart D9 list at U", find(chart["facts"], "lagna", "D9")["changes"], [])
    c.done()


def test_bt1_p01_wide_window():
    """IR-BT §10.1: the same birth at windowSec 7200: D1 two changes, D3 seven, D9 22, D60 147 so null."""
    c = Checker("IR-BT BT1-P-01 W = 7200 s")
    _jd, _wall, win = _pune(7200)
    c.eq("D1", triples(find(win["facts"], "lagna", "D1")["changes"]), [(-4140031, 9, 10), (1693783, 10, 11)])
    c.eq("D3 count", len(find(win["facts"], "lagna", "D3")["changes"]), 7)
    c.eq("D9 count", len(find(win["facts"], "lagna", "D9")["changes"]), 22)
    c.eq("D60 null", find(win["facts"], "lagna", "D60")["changes"], None)
    c.done()


def test_bt2_t01_names():
    """IR-BT §10.1 BT2-T-01: the D60 and D3 names at W = 1800 s, under phaladeepika and under jagannatha."""
    c = Checker("IR-BT BT2-T-01")
    _jd, _wall, win = _pune(1800)
    d60 = {x["atMs"]: x for x in find(win["facts"], "lagna", "D60")["changes"]}
    c.eq("D60 count", len(d60), 38)
    for k, a, b, f, t in ((-200760, "Ta", "Ge", "Vishadagdha", "Kulanasa"),
                          (1693783, "Cp", "Pi", "Chandrarekha (Indurekha)", "Chandrarekha (Indurekha)"),
                          (-9836, "Cn", "Le", "Vamsakshaya", "Utpata"), (85477, "Le", "Vi", "Utpata", "Kaala")):
        c.eq("D60 at %d" % k, (d60[k]["from"], d60[k]["to"], d60[k]["part"]), (SIGN[a], SIGN[b],
                                                                                  {"fromName": f, "toName": t}))
    d3 = find(win["facts"], "lagna", "D3")["changes"]
    c.eq("D3", [(x["atMs"], x["from"], x["to"]) for x in d3], [(-200760, SIGN["Ge"], SIGN["Li"]),
                                                                (1693783, SIGN["Li"], SIGN["Pi"])])
    c.eq("D3 names", names(d3), [("Agastya", "Durvasa"), ("Durvasa", "Narada")])
    _jd, _wall, pd = _pune(1800, {"vargas.shashtiamsa.natureSource": "phaladeepika"})
    pd60 = {x["atMs"]: x["part"] for x in find(pd["facts"], "lagna", "D60")["changes"]}
    c.eq("phaladeepika: Aquarius (odd) names unchanged", [pd60[k] for k in (-200760, -9836, 85477)],
         [d60[k]["part"] for k in (-200760, -9836, 85477)])
    c.eq("phaladeepika at Pi 0", pd60[1693783], {"fromName": "Chandrarekha (Indurekha)", "toName": "Ghora"})
    _jd, _wall, jg = _pune(1800, {"vargas.d3.method": "jagannatha"})
    jd3 = find(jg["facts"], "lagna", "D3")["changes"]
    c.eq("jagannatha: D3 changes carry no part", [("part" in x) for x in jd3], [False] * len(jd3))
    c.eq("jagannatha: Aq 20 is Aq -> Ge (Aquarius air, from Libra)", (jd3[0]["atMs"], jd3[0]["from"], jd3[0]["to"]),
         (-200760, SIGN["Aq"], SIGN["Ge"]))
    c.eq("jagannatha: D60 keeps its names", find(jg["facts"], "lagna", "D60")["changes"],
         find(win["facts"], "lagna", "D60")["changes"])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# BT1 against the chart and against scans (IR-BT §2.2, §11 item 1)
# ---------------------------------------------------------------------------------------------------------------------

CHART_FIELDS = ("fact", "varga", "value", "prevMs", "nextMs", "horizonMs", "status")


def test_bt1_relation_to_the_chart():
    """IR-BT §2.2: every non-changes field equals the chart's, and relations (a), (b), (c) to the chart's list, on the
    reference chart and seeded charts, W in {300, 1800, 7200} s and U in {0, 300, 3600, 21600} s; the module's cap is
    §2.2's 64."""
    c = Checker("IR-BT §2.2 relation to the chart")
    c.eq("MAX_BT1_CHANGES = IR-BT §2.2's 64", S.MAX_BT1_CHANGES, CAP)
    charts = [(2447030.473605839, CHENNAI[0], CHENNAI[1], 5.5)] + seeded_charts(3, 20261211)
    seen = {"a": 0, "b": 0, "c": 0}
    for jd, lat, lon, tzh in charts:
        for u in (0, 300, 3600, 21600):
            o = {"core.birthTimeUncertaintySec": u}
            astro.init()
            chart = S.compute(jd, lat, lon, 0.0, tzh, o)
            for w in (300, 1800, 7200):
                win = S.sensitivity_window(w, jd, lat, lon, 0.0, tzh, o)
                tag = "jd %.4f U %d W %d" % (jd, u, w)
                c.eq(tag + " fact set", [f["fact"] + str(f["varga"]) for f in win["facts"]],
                     [f["fact"] + str(f["varga"]) for f in chart["facts"]])
                um, wm = 1000 * u, 1000 * w
                for f, g in zip(win["facts"], chart["facts"]):
                    t = "%s %s %s" % (tag, f["fact"], f["varga"])
                    c.eq(t + " fields", [f[k] for k in CHART_FIELDS], [g[k] for k in CHART_FIELDS])
                    fc, gc = f["changes"], g["changes"]
                    if fc is not None:
                        c.eq(t + " inside (-W, W], ascending", [x["atMs"] for x in fc],
                             sorted(x["atMs"] for x in fc if -wm < x["atMs"] <= wm))
                        c.eq(t + " at most 64", len(fc) <= CAP, True)
                    if wm >= um and fc is not None and gc is not None:
                        seen["a"] += 1
                        c.eq(t + " (a)", triples([x for x in fc if -um < x["atMs"] <= um]), triples(gc))
                    if wm <= um and gc is not None:
                        seen["b"] += 1
                        c.eq(t + " (b)", None if fc is None else triples(fc),
                             triples([x for x in gc if -wm < x["atMs"] <= wm]))
                    if wm <= um and fc is None:
                        seen["c"] += 1
                        c.eq(t + " (c)", gc, None)
    c.eq("relations (a) and (b) exercised", seen["a"] > 0 and seen["b"] > 0, True)
    c.done()


def test_bt1_changes_and_completeness():
    """IR-BT §11 item 1: every change re-derived (c(at - 1) = from != to = c(at)); c constant between consecutive
    changes at 1-s samples (Lagna) and 10-s samples (Moon); a null list has more than 64 changes by the 1-s scan."""
    c = Checker("IR-BT BT1 re-derivation and scans")
    sens = S.sens_settings()
    nulls = 0
    for jd, lat, lon, tzh in [(2447030.473605839, CHENNAI[0], CHENNAI[1], 5.5)] + seeded_charts(2, 7):
        astro.init()
        for w in (1800, 7200):
            win = S.sensitivity_window(w, jd, lat, lon, 0.0, tzh)
            wm = 1000 * w
            ks = list(range(-wm + 1000, wm + 1, 1000))
            asc = [astro.lagna(S.jd_at(jd, k), lat, lon) for k in ks]
            for f in win["facts"]:
                tag = "jd %.4f W %d %s %s" % (jd, w, f["fact"], f["varga"])
                if f["fact"] == "lagna":
                    cf = lagna_c(jd, lat, lon, f["varga"], sens)
                    scan = [S.varga_sign(x, f["varga"], sens) for x in asc]
                elif f["fact"] != "vara":
                    cf = moon_c(jd, f["fact"])
                    ks10 = list(range(-wm + 10000, wm + 1, 10000))
                    scan = [cf(k) for k in ks10]
                else:
                    continue
                sample_ks = ks if f["fact"] == "lagna" else ks10
                if f["changes"] is None:
                    nulls += 1
                    flips = sum(1 for a, b in zip([cf(-wm)] + scan, scan) if a != b)
                    c.eq(tag + " null: more than 64 changes", flips > CAP, True)
                    continue
                for x in f["changes"]:
                    c.eq(tag + " change %d" % x["atMs"], (cf(x["atMs"] - 1), cf(x["atMs"])), (x["from"], x["to"]))
                c.eq(tag + " chained", [x["to"] for x in f["changes"][:-1]], [x["from"] for x in f["changes"][1:]])
                v = stepwise(f["changes"], f["value"])
                c.eq(tag + " complete at the samples", [v(k) for k in sample_ks], scan)
    c.eq("null lists exercised", nulls > 0, True)
    c.done()


def test_bt1_refusals_polar_and_vara():
    """IR-BT §2.1, §2.4: an unknown time is refused with its message; a windowSec that is not an integer from 1 to
    7200 is refused with its message (both INVALID_INPUT, §7's exact strings); at Tromsø (polar) no Lagna fact, the
    Moon facts listed and the vara when the day has one; a birth on a boundary lists its change at 0."""
    c = Checker("IR-BT BT1 refusals and edges")
    try:
        S.sensitivity_window(3600, 2451545.0, 28.6, 77.2, time_known=False)
        c.eq("unknown time refused", "no error", "TimeError")
    except TI.TimeError as e:
        c.eq("unknown time code", e.code, "INVALID_INPUT")
        c.eq("unknown time message", e.message, "sensitivityWindow: the birth time is unknown")
    for bad in (0, 7201, 1.5, True, "60"):
        try:
            S.sensitivity_window(bad, 2451545.0, 28.6, 77.2)
            c.eq("windowSec %r refused" % (bad,), "accepted", "TimeError")
        except TI.TimeError as e:
            c.eq("windowSec %r code" % (bad,), e.code, "INVALID_INPUT")
            c.eq("windowSec %r message" % (bad,), e.message,
                 "sensitivityWindow: windowSec must be an integer from 1 to 7200")
    c.eq("windowSec 7200.0 reads 7200", S.sensitivity_window(7200.0, 2451545.0, 28.6, 77.2, 0.0, 5.5)["windowSec"],
         7200)
    astro.init()
    # §2.2: the chart's facts (the vara iff day.vara is non-null). 2024-06-07 is in Tromsø's midnight sun (no sunrise,
    # day.vara null); 2024-03-26 has a sunrise, so the vara is listed.
    for jd, expected in ((2460463.0, ["moonSign", "moonNakshatra", "moonPada"]),
                         (2460390.0, ["moonSign", "moonNakshatra", "moonPada", "vara"])):
        polar = S.sensitivity_window(7200, jd, TROMSO[0], TROMSO[1], 0.0, 2.0)
        chart = S.compute(jd, TROMSO[0], TROMSO[1], 0.0, 2.0)
        c.eq("Tromsø %s facts" % jd, [f["fact"] for f in polar["facts"]], expected)
        c.eq("Tromsø %s facts are the chart's" % jd, [f["fact"] for f in chart["facts"]], expected)
    # a birth exactly on a D9 boundary: the Pune birth moved to its D9 change at -200 760 ms
    jd0 = S.jd_at(clock_birth(*PUNE_BIRTH, 330)[0], -200760)
    on = S.sensitivity_window(1800, jd0, PUNE[0], PUNE[1], 0.0, 5.5, {"core.birthTimeUncertaintySec": 180})
    d9 = find(on["facts"], "lagna", "D9")
    c.eq("boundary birth: prevMs 0 and the change at 0 listed", (d9["prevMs"], 0 in [x["atMs"] for x in d9["changes"]]),
         (0, True))
    c.eq("boundary birth: status from U (the change at 0 is inside (-U, U])", d9["status"], "unstable")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# BT2: names by direct evaluation, the derived properties, and the name tables against the spec text
# ---------------------------------------------------------------------------------------------------------------------


def test_bt2_names_direct_and_properties():
    """IR-BT §3.1, §3.2 on the BT1 lists of the reference chart and seeded charts (W = 7200 s): part equals
    part_name of the Lagna at at - 1 and at at by direct evaluation, present exactly where the varga carries names;
    one name per segment (each change's fromName is the previous change's toName); fromName = toName at every sign
    start for D7, D16, D27, D30, D60, at an odd sign's start for D10 and D24, at a movable sign's start for D9."""
    c = Checker("IR-BT BT2 names")
    sens = S.sens_settings()
    flips = 0
    for jd, lat, lon, tzh in [(2447030.473605839, CHENNAI[0], CHENNAI[1], 5.5)] + seeded_charts(3, 99):
        astro.init()
        win = S.sensitivity_window(7200, jd, lat, lon, 0.0, tzh)
        d1_starts = {x["atMs"]: x["to"] for x in find(win["facts"], "lagna", "D1")["changes"]}
        for f in win["facts"]:
            if f["changes"] is None:
                continue
            for x in f["changes"]:
                tag = "jd %.4f %s %s %d" % (jd, f["fact"], f["varga"], x["atMs"])
                if f["fact"] != "lagna" or not S.carries_names(f["varga"], sens):
                    c.eq(tag + " no part", "part" in x, False)
                    continue
                exp = [S.part_name(astro.lagna(S.jd_at(jd, k), lat, lon), f["varga"], sens) for k in
                       (x["atMs"] - 1, x["atMs"])]
                c.eq(tag + " part", [x["part"]["fromName"], x["part"]["toName"]], exp)
                s_new = d1_starts.get(x["atMs"])
                if s_new is not None and (f["varga"] in ("D7", "D16", "D27", "D30", "D60")
                                          or (f["varga"] in ("D10", "D24") and s_new % 2 == 0)
                                          or (f["varga"] == "D9" and s_new % 3 == 0)):
                    flips += 1
                    c.eq(tag + " one name at the sign start", x["part"]["fromName"], x["part"]["toName"])
            if f["fact"] == "lagna" and S.carries_names(f["varga"], sens):
                ch = f["changes"]
                c.eq("jd %.4f %s one name per segment" % (jd, f["varga"]), [x["part"]["toName"] for x in ch[:-1]],
                     [x["part"]["fromName"] for x in ch[1:]])
    c.eq("sign-start flips exercised", flips > 0, True)
    c.eq("named vargas", [k for k in S.charted_vargas({"vargas.experimental": True}) if S.carries_names(k, sens)],
         list(S.NAMED_VARGAS))
    c.eq("D3 jagannatha carries none", S.carries_names("D3", dict(sens, **{"vargas.d3.method": "jagannatha"})), False)
    c.eq("D60 countFrom aries keeps names", S.carries_names("D60", dict(sens, **{"vargas.d60.countFrom": "aries"})),
         True)
    c.done()


def test_bt2_name_rules():
    """V §5 rules through part_name: odd and even signs, the D30 segments (even signs follow the lords), D9 and D45 by
    modality, D20's two lists, and the D60 order under both natureSource values (V §5.1)."""
    c = Checker("IR-BT BT2 V §5 rules")
    sens = S.sens_settings()
    pd = dict(sens, **{"vargas.shashtiamsa.natureSource": "phaladeepika"})
    cases = [  # (longitude, varga, settings, name)
        (0.1, "D3", sens, "Narada"), (30 + 25.0, "D3", sens, "Durvasa"),
        (30 + 1.0, "D7", sens, "Shuddhajala"), (1.0, "D7", sens, "Kshara"),
        (30 + 1.0, "D10", sens, "Anantha"), (29.0, "D10", sens, "Anantha"),
        (120 + 5.625, "D16", sens, "Surya"), (90 + 18.75, "D16", sens, "Vishnu"),
        (90 + 18.75, "D24", sens, "Vrishadhwaja"), (90 + 18.75, "D40", sens, "Chandra"),
        (30 + 0.1, "D20", sens, "Daya"), (0.1, "D20", sens, "Kali"), (30 + 29.9, "D20", sens, "Aparajita"),
        (2.0, "D30", sens, "Agni"), (30 + 2.0, "D30", sens, "Varuna"), (30 + 13.0, "D30", sens, "Indra"),
        (30 + 26.0, "D30", sens, "Agni"), (5.0, "D30", sens, "Vayu"), (30 + 5.0, "D30", sens, "Kubera"),
        (0.1, "D9", sens, "Deva"), (30 + 0.1, "D9", sens, "Manushya"), (60 + 0.1, "D9", sens, "Rakshasa"),
        (0.1, "D45", sens, "Brahma"), (30 + 0.1, "D45", sens, "Siva"), (60 + 0.1, "D45", sens, "Vishnu"),
        (0.1, "D60", sens, "Ghora"), (30 + 0.1, "D60", sens, "Chandrarekha (Indurekha)"),
        (30 + 0.1, "D60", pd, "Ghora"), (30 + 29.9, "D60", pd, "Chandrarekha (Indurekha)"),
        (0.1, "D12", sens, "Ganesa"), (30 + 1.0, "D12", sens, "Ganesa"), (30 + 3.0, "D12", sens, "Aswini Kumara"),
        (0.1, "D1", sens, None), (0.1, "D2", sens, None), (0.1, "D81", sens, None), (0.1, "D150", sens, None),
    ]
    for lon, key, st, exp in cases:
        c.eq("%s at %.3f" % (key, lon), S.part_name(lon, key, st), exp)
    c.done()


def _spec_names():
    """The V §5 table's lists and the §5.1 names, read from docs/spec/vargas.md."""
    text = _vec.read_spec("vargas.md")
    rows = {r[0]: r[1] for r in _vec.md_table_after(text, "## 5. Deity / amsa-name tables")}

    def lst(cell):
        return [x.strip() for x in re.sub(r"\([^)]*\)", "", cell).split(";")[0].split(",")]
    by_mod = {}
    for key in ("D9", "D45"):
        parts = dict(re.match(r"\s*(movable|fixed|dual):\s*(.*)", p).groups() for p in rows[key].split(";"))
        by_mod[key] = [lst(re.sub(r"\(.*", "", parts[m])) for m in ("movable", "fixed", "dual")]
    d60 = [r[1] for r in _vec.md_table_after(text, "### 5.1 Shashtiamsa (D60) names, full table")]
    return rows, lst, by_mod, d60


def test_bt2_name_tables_match_the_spec():
    """IR-BT §3.1: the name strings are the V §5 and §5.1 table strings byte for byte."""
    c = Checker("IR-BT BT2 tables = vargas.md §5")
    rows, lst, by_mod, d60 = _spec_names()
    for key, ours in (("D3", S.D3_NAMES), ("D4", S.D4_NAMES), ("D7", S.D7_NAMES), ("D10", S.D10_NAMES),
                      ("D12", S.D12_NAMES), ("D16", S.D16_NAMES), ("D24", S.D24_NAMES), ("D27", S.D27_NAMES),
                      ("D30", S.D30_NAMES), ("D40", S.D40_NAMES), ("D20 odd", S.D20_ODD_NAMES),
                      ("D20 even", S.D20_EVEN_NAMES)):
        c.eq(key, ours, lst(rows[key]))
    c.eq("D9 by modality", S.D9_NAMES, by_mod["D9"])
    c.eq("D45 by modality", S.D45_NAMES, by_mod["D45"])
    c.eq("D60 (§5.1)", S.SHASHTIAMSA_NAMES, d60)
    c.eq("D60 #60 keeps its parenthesis", S.SHASHTIAMSA_NAMES[59], "Chandrarekha (Indurekha)")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# VA1 (IR-BT §5, §10.2)
# ---------------------------------------------------------------------------------------------------------------------

CHENNAI_JD = 2447030.473605839  # 1987-08-23 04:52:00 IST
SHODASHA = set(S.SHODASHAVARGA_KEYS)
VA1_D02 = [  # varga, body, [(atMs, from, to, fromName, toName)]
    ("D16", "Su", [(-1424203, "Li", "Sc", "Siva", "Surya")]),
    ("D16", "Mo", [(-950814, "Cp", "Aq", "Siva", "Vishnu")]),
    ("D24", "Mo", [(-950814, "Vi", "Li", "Govinda", "Vrishadhwaja")]),
    ("D27", "Mo", [(57972, "Ta", "Ge", "Bhaga", "Pitara")]),
    ("D27", "Ve", [(-332854, "Le", "Vi", "Chandra", "Isa")]),
    ("D40", "Mo", [(-950814, "Li", "Sc", "Vishnu", "Chandra")]),
    ("D45", "Mo", [(-1556114, "Cn", "Le", "Brahma", "Siva"), (3285703, "Le", "Vi", "Siva", "Vishnu")]),
    ("D60", "Mo", [(-2766772, "Cn", "Le", "Maheswara", "Vishnu"), (864960, "Le", "Vi", "Vishnu", "Brahma")]),
    ("D60", "Me", [(3451876, "Sg", "Cp", "Amrita", "Indu")]),
]


def _cells(cells, body=None):
    return [(x["varga"], x["body"], [(y["atMs"], y["from"], y["to"], y["part"]["fromName"], y["part"]["toName"])
                                     for y in x["changes"]])
            for x in cells if x["varga"] in SHODASHA and (body is None or x["body"] == body)]


def _expect(rows):
    return [(v, b, [(k, SIGN[a], SIGN[t], f, n) for k, a, t, f, n in ch]) for v, b, ch in rows]


def test_va1_d01_d02_chennai():
    """IR-BT §10.2 VA1-D-01 (U = 300 s, one Shodashavarga entry) and VA1-D-02 (U = 3600 s), with the walls."""
    c = Checker("IR-BT VA1-D-01, D-02")
    astro.init()
    cells = S.varga_cells(CHENNAI_JD, *CHENNAI)
    c.eq("D-01", _cells(cells), _expect([("D27", "Mo", [(57972, "Ta", "Ge", "Bhaga", "Pitara")])]))
    _jd, wall = clock_birth(1987, 8, 23, 4, 52, 0, 330)
    c.eq("D-01 wall", hms(S.wall_at([57972], wall, 330, S.clock_fn("fixedOffset", 330))["wallMs"][0]), "04:52:57.972")
    c.close("D-01 Moon at the change", astro.body_position(S.jd_at(CHENNAI_JD, 57972), "Mo")["lon"], 108.888888939,
            1e-6)
    cells = S.varga_cells(CHENNAI_JD, *CHENNAI, {"core.birthTimeUncertaintySec": 3600})
    c.eq("D-02", _cells(cells), _expect(VA1_D02))
    c.done()


DELHI_BIRTH = (2020, 9, 10, 3, 48, 0)
VA1_D03_MARS = [("D45", "Ma", [(-16033119, "Vi", "Li", "Vishnu", "Brahma"),
                               (16039078, "Li", "Vi", "Brahma", "Vishnu")]),
                ("D60", "Ma", [(-16033119, "Sc", "Sg", "Kulaghna", "Garala"),
                               (16039078, "Sg", "Sc", "Garala", "Kulaghna")])]
VA1_D04_MARS = [("D45", "Ma", [(-4425557, "Li", "Vi", "Brahma", "Vishnu")]),
                ("D60", "Ma", [(-4425557, "Sg", "Sc", "Garala", "Kulaghna")])]


def test_va1_d03_d04_station():
    """IR-BT §10.2 VA1-D-03 (a station of Mars inside ±6 h: a change and its reversal) and VA1-D-04 (topocentric: one
    station inside ±6 h, one crossing), with the walls."""
    c = Checker("IR-BT VA1-D-03, D-04")
    jd, wall = clock_birth(*DELHI_BIRTH, 330)
    c.eq("jdUt", jd, 2459102.429164505)
    astro.init()
    geo = S.varga_cells(jd, *DELHI, {"core.birthTimeUncertaintySec": 21600})
    c.eq("D-03 Mars", _cells(geo, "Ma"), _expect(VA1_D03_MARS))
    c.close("D-03 Mars at the birth", astro.body_position(jd, "Ma")["lon"], 4.000253606, 1e-8)
    clock = S.clock_fn("fixedOffset", 330)
    c.eq("D-03 walls", [S.label(w) for w in S.wall_at([-16033119, 16039078], wall, 330, clock)["wallMs"]],
         [datetime(2020, 9, 9, 23, 20, 46), datetime(2020, 9, 10, 8, 15, 19)])
    topo = S.varga_cells(jd, *DELHI, {"core.birthTimeUncertaintySec": 21600, "core.positions.topocentric": True})
    c.eq("D-04 Mars", _cells(topo, "Ma"), _expect(VA1_D04_MARS))
    c.eq("D-04 wall", hms(S.wall_at([-4425557], wall, 330, clock)["wallMs"][0]), "02:34:14.443")
    # the spec lists the stations by the first whole minute after each (minute samples of the speed's sign)
    track = S.BodyTrack(jd, "Ma", (DELHI[1], DELHI[0], DELHI[2]), "mean")
    ends = S.monotonic_pieces(track, 36 * 3600000)
    c.eq("D-04 topocentric stations inside ±36 h (min)", [-(-k // 60000) for k in ends[1:-1]],
         [-1679, -1225, -367, 350, 955, 1939])
    c.eq("D-04 one of them inside ±6 h", [-(-k // 60000) for k in ends[1:-1] if abs(k) < 21600000], [350])
    c.done()


class StubSpeed:
    """A synthetic speed for monotonic_pieces: sign -1 on each half-open interval [a, b) of `reversals`, 0 at each
    instant of `zeros`, +1 elsewhere."""

    def __init__(self, reversals=(), zeros=()):
        self.reversals = reversals
        self.zeros = set(zeros)

    def speed_sign(self, k):
        if k in self.zeros:
            return 0
        return -1 if any(a <= k < b for a, b in self.reversals) else 1


def test_va1_station_cuts_synthetic():
    """IR-BT §5.2 steps 1-2 ('A sample inside a reversal') and §11 items 3 and 5: the cuts of the oracle's own sampling
    (VA1_STEP_MS) on synthetic speeds at U = 3600 s. The k = 0 sample inside the 18-s reversal [-8000, 10000): one
    station in each adjacent step, at the reversal's ends, each piece [e_i, e_i+1) of one speed sign. The reversal
    [1000, 19000), between two samples: no station (the bounded exception). A sample with speed exactly 0 is a cut;
    -U and U are never repeated, also when the speed's sign first differs at U itself. The speed reversed on
    [-3000000, -2999000) and [-1000, 3000000): at the reference algorithm's step (3600000, §5.2 step 1) the step
    (-U, 0] changes sign three times and is cut at -1000, the change the bisection reaches; at the oracle's own step the
    first reversal lies between two samples (the bounded exception) and the cuts are the same. Derived: the speed
    reversed on [100000, 200000), [1000000, 2000000) and [3000000, U]: at step 3600000 the step (0, U] changes sign five
    times, and the bisection's m = 1800000 (reversed: hi), then m = 900000 (forward: lo), leave (900000, 1800000],
    whose one change is 1000000: the cut is the third change, neither the first nor the last; at the oracle's step the
    step (0, 1800000] holds the first three, the same first m = 900000 leaves the third, and the two changes of
    (1800000, U] lie between two samples."""
    c = Checker("IR-BT §5.2 station cuts, synthetic speeds")
    um = 3600000
    c.eq("k = 0 is a sample at U = 3600 s", um % S.VA1_STEP_MS, 0)
    inside = StubSpeed([(-8000, 10000)])
    ends = S.monotonic_pieces(inside, um)
    c.eq("k = 0 inside [-8000, 10000): a station in each adjacent step", ends, [-um, -8000, 10000, um])
    c.eq("each piece [e_i, e_i+1) of one speed sign (its sign, the reversal's ends strictly inside it)",
         [(inside.speed_sign(a), [x for x in (-8000, 10000) if a < x < b]) for a, b in zip(ends, ends[1:])],
         [(1, []), (-1, []), (1, [])])
    c.eq("[1000, 19000) between two samples: no station", S.monotonic_pieces(StubSpeed([(1000, 19000)]), um),
         [-um, um])
    c.eq("speed exactly 0 at the k = 0 sample: a cut", S.monotonic_pieces(StubSpeed(zeros=[0]), um), [-um, 0, um])
    c.eq("speed exactly 0 at -U and at U: not repeated", S.monotonic_pieces(StubSpeed(zeros=[-um, um]), um),
         [-um, um])
    c.eq("the sign first differs at U: U not repeated", S.monotonic_pieces(StubSpeed([(um, um + 1)]), um), [-um, um])
    three = StubSpeed([(-3000000, -2999000), (-1000, 3000000)])
    five = StubSpeed([(100000, 200000), (1000000, 2000000), (3000000, um + 1)])
    for step in (3600000, S.VA1_STEP_MS):
        c.eq("three sign changes in (-U, 0] at step %d: cut at -1000" % step, S.monotonic_pieces(three, um, step),
             [-um, -1000, 3000000, um])
        c.eq("five sign changes in (0, U] at step %d: cut at the third" % step, S.monotonic_pieces(five, um, step),
             [-um, 1000000, um])
    c.done()


def _flip_speed(base, flips, zeros):
    """A StubSpeed of sign `base` before the first instant of `flips`, flipping at each (v(f - 1) != v(f)), and 0 at
    each instant of `zeros`."""
    far = 10 ** 15
    points = ([-far] if base < 0 else []) + sorted(flips)
    return StubSpeed(list(zip(points[0::2], points[1::2] + [far])), zeros)


def test_va1_station_cuts_seeded():
    """IR-BT §11 item 3 and §5.2 step 2 on 2 000 seeded sign patterns, at the oracle's own step (VA1_STEP_MS): U of
    300, 3600 or 21600 s; sign flips anywhere (alone, or as a short reversal), at samples, 1 ms off samples and at U;
    speed 0 at samples. The cuts run from -U to U, strictly ascending; each inner cut is a sample with speed 0 or has
    sign v(k - 1) != sign v(k). Per step (k_j, k_j+1]: a sample k_j+1 < U with speed 0 is its only cut; a step whose
    end speeds have opposite non-zero signs holds one station s with v(s - 1) = v(k_j) != v(s), one of the step's
    flips of odd rank (the first, third, ...), so the first when the sign changes once in it (s = U adds no cut); any
    other step holds no cut."""
    c = Checker("IR-BT §5.2 station cuts, 2 000 seeded sign patterns")
    rng = random.Random(20261212)
    seen = {"one change": 0, "three or more changes": 0, "speed 0": 0, "station at U": 0}
    for n in range(2000):
        um = 1000 * rng.choice((300, 3600, 21600))
        samples = list(range(-um, um, S.VA1_STEP_MS)) + [um]
        flips = set()
        for _ in range(rng.randint(0, 10)):
            kind = rng.choice(("anywhere", "reversal", "sample", "off", "U"))
            if kind in ("anywhere", "reversal"):
                f = rng.randint(-um + 1, um)
                flips.update([f, f + rng.randint(1, 30000)] if kind == "reversal" else [f])
            elif kind == "U":
                flips.add(um)
            else:
                flips.add(rng.choice(samples) + (rng.choice((-1, 1)) if kind == "off" else 0))
        zeros = {k for k in samples if rng.random() < 0.1}
        speed = _flip_speed(rng.choice((1, -1)), flips, zeros)
        v = speed.speed_sign
        ends = S.monotonic_pieces(speed, um)
        tag = "pattern %d (U %d ms)" % (n, um)
        c.eq(tag + " from -U to U", (ends[0], ends[-1]), (-um, um))
        c.eq(tag + " strictly ascending", all(a < b for a, b in zip(ends, ends[1:])), True)
        c.eq(tag + " each inner cut a sample with speed 0 or a sign change",
             [k for k in ends[1:-1] if not (k in zeros or v(k - 1) != v(k))], [])
        for a, b in zip(samples, samples[1:]):
            got = [k for k in ends if a < k <= b and k != um]
            sa, sb = v(a), v(b)
            if sb == 0 and b != um:
                seen["speed 0"] += 1
                c.eq(tag + " step (%d, %d]: the sample with speed 0" % (a, b), got, [b])
            elif sa != 0 and sb != 0 and sa != sb:
                inside = sorted(f for f in flips if a < f <= b)
                station = got if got else [um] if b == um else []
                c.eq(tag + " step (%d, %d]: one station, a flip of odd rank" % (a, b),
                     len(station) == 1 and station[0] in inside[0::2] and v(station[0] - 1) == sa != v(station[0]),
                     True)
                seen["one change"] += len(inside) == 1
                seen["three or more changes"] += len(inside) >= 3
                seen["station at U"] += station == [um]
            else:
                c.eq(tag + " step (%d, %d]: no cut" % (a, b), got, [])
    c.eq("each kind exercised", {k: x > 0 for k, x in seen.items()}, {k: True for k in seen})
    c.done()


# IR-BT §10.2 VA1-P-01: New Delhi at Drik Panchang's printed place, U = 900 s. Per birth (IST): the published minute,
# the pāda indices of the published nakshatra end (and the Moon signs of the published Moonsign end), and the Moon's D1
# and D9 entries as the spec's table prints them: varga, atMs, from, to, fromName, toName, wall.
NEW_DELHI_DRIK = (28 + 38 / 60.0 + 8 / 3600.0, 77 + 13 / 60.0 + 28 / 3600.0, 216.0)  # 28°38′08″ N 77°13′28″ E
VA1_P01 = [
    ((2024, 6, 1, 10, 15, 0), (10, 25), (100, 101), None,
     [("D9", 641104, "Le", "Vi", "Manushya", "Deva", "10:25:41.104")]),
    ((2024, 6, 1, 10, 35, 0), (10, 25), (100, 101), None,
     [("D9", -558896, "Le", "Vi", "Manushya", "Deva", "10:25:41.104")]),
    ((2024, 6, 5, 4, 4, 0), (4, 14), (8, 9), ("Ar", "Ta"),
     [("D1", 594089, "Ar", "Ta", None, None, "04:13:54.089"),
      ("D9", 594089, "Sg", "Cp", "Rakshasa", "Manushya", "04:13:54.089")]),
    ((2024, 6, 5, 4, 24, 0), (4, 14), (8, 9), ("Ar", "Ta"),
     [("D1", -605912, "Ar", "Ta", None, None, "04:13:54.088"),
      ("D9", -605912, "Sg", "Cp", "Rakshasa", "Manushya", "04:13:54.088")]),
]


def test_va1_p01_new_delhi():
    """IR-BT §10.2 VA1-P-01 (published, DRIK-DP; ms derived): the Moon's D1 and D9 entries of vargaCells exactly as the
    spec prints them (no D1 entry on 06-01), with the walls; the D9 signs are the pāda indices mod 12 and the D1 signs
    the published Moonsigns; each label (the wall truncated to the second) within ±60 s of the published minute."""
    c = Checker("IR-BT VA1-P-01")
    astro.init()
    clock = S.clock_fn("fixedOffset", 330)  # Asia/Kolkata: +05:30 throughout 2024
    for birth, (ph, pm), padas, moonsigns, rows in VA1_P01:
        tag = "%04d-%02d-%02d %02d:%02d" % birth[:5]
        jd, wall = clock_birth(*birth, 330)
        cells = S.varga_cells(jd, *NEW_DELHI_DRIK, {"core.birthTimeUncertaintySec": 900})
        moon = [x for x in cells if x["body"] == "Mo" and x["varga"] in ("D1", "D9")]
        got = [(x["varga"], y["atMs"], y["from"], y["to"], (y.get("part") or {}).get("fromName"),
                (y.get("part") or {}).get("toName"), hms(S.wall_at([y["atMs"]], wall, 330, clock)["wallMs"][0]))
               for x in moon for y in x["changes"]]
        c.eq(tag + " the Moon's D1 and D9 entries", got,
             [(v, k, SIGN[a], SIGN[b], f, t, w) for v, k, a, b, f, t, w in rows])
        d9 = [r for r in rows if r[0] == "D9"]
        c.eq(tag + " D9 signs = pāda indices mod 12", [(SIGN[r[2]], SIGN[r[3]]) for r in d9],
             [(padas[0] % 12, padas[1] % 12)])
        c.eq(tag + " D1 signs = the published Moonsigns", [(r[2], r[3]) for r in rows if r[0] == "D1"],
             [moonsigns] if moonsigns else [])
        published = datetime(birth[0], birth[1], birth[2], ph, pm)
        for r in rows:
            label = S.label(S.wall_at([r[1]], wall, 330, clock)["wallMs"][0])
            c.eq("%s %s label %s within 60 s of %02d:%02d" % (tag, r[0], label.time(), ph, pm),
                 abs((label - published).total_seconds()) <= 60, True)
    c.done()


def test_va1_scans():
    """IR-BT §11 item 3 on seeded charts at U in {300, 3600, 21600} s and both node types: each change re-derived at
    at - 1 and at; the sign at -U equal to the first from and at +U to the last to; completeness at 10-s samples of
    every graha and charted varga and at each station ± 1 ms; ordering (chart order, then CANON); no empty entry;
    [] at U = 0; computed at Tromsø."""
    c = Checker("IR-BT VA1 scans")
    total = 0
    for jd, lat, lon, _tzh in [(CHENNAI_JD, CHENNAI[0], CHENNAI[1], 5.5)] + seeded_charts(2, 4242):
        for node in ("mean", "true"):
            for u in (300, 3600, 21600):
                o = {"core.birthTimeUncertaintySec": u, "core.nodes.type": node}
                astro.init()
                cells = S.varga_cells(jd, lat, lon, 0.0, o)
                sens = S.sens_settings(o)
                keys = S.charted_vargas(sens)
                tag = "jd %.4f %s U %d" % (jd, node, u)
                order = [(keys.index(x["varga"]), astro.PLANETS.index(x["body"])) for x in cells]
                c.eq(tag + " ordered", order, sorted(order))
                c.eq(tag + " no empty entry", [x for x in cells if not x["changes"]], [])
                um = 1000 * u
                by = {(x["varga"], x["body"]): x["changes"] for x in cells}
                for b in astro.PLANETS:
                    tr = S.BodyTrack(jd, b, None, node)
                    stations = S.monotonic_pieces(tr, um)[1:-1]
                    ks = sorted(set(list(range(-um, um + 1, 10000)) + [um] +
                                    [s + d for s in stations for d in (-1, 0, 1)]))
                    lams = {k: tr.lam(k) for k in ks}
                    for key in keys:
                        ch = by.get((key, b), [])
                        total += len(ch)

                        def cf(k, key=key):
                            return S.varga_sign(tr.lam(k), key, sens)
                        for x in ch:
                            c.eq("%s %s %s %d" % (tag, key, b, x["atMs"]), (cf(x["atMs"] - 1), cf(x["atMs"])),
                                 (x["from"], x["to"]))
                            c.eq("%s %s %s inside (-U, U]" % (tag, key, b), -um < x["atMs"] <= um, True)
                        if ch:
                            c.eq("%s %s %s ends" % (tag, key, b), (cf(-um), cf(um)), (ch[0]["from"], ch[-1]["to"]))
                        v = stepwise(ch, cf(0))
                        bad = [k for k in ks if v(k) != S.varga_sign(lams[k], key, sens)]
                        c.eq("%s %s %s complete" % (tag, key, b), bad, [])
    c.eq("changes exercised", total > 100, True)
    c.eq("U = 0 gives []", S.varga_cells(CHENNAI_JD, *CHENNAI, {"core.birthTimeUncertaintySec": 0}), [])
    polar = S.varga_cells(2460463.0, *TROMSO, {"core.birthTimeUncertaintySec": 3600})
    c.eq("Tromsø computed (the Moon changes)", any(x["body"] == "Mo" for x in polar), True)
    c.eq("not computed for an unknown time", S.varga_cells(CHENNAI_JD, *CHENNAI, time_known=False), None)
    c.done()


# V §3.1, in half indices h = 2 s + p (the half that starts at 15 h degrees): the halves whose D2 sign equals the
# preceding half's, so that their start is no sign change (merged parts, V §1.3), read from V §3.1's tables:
# parashara Le, Cn in odd signs and Cn, Le in even ones (every sign start); kashinatha Cn 15° (the Moon's two signs are
# Cn), Le 15° (the Sun's are Le) and Aq 0° (Cp's second half and Aq's first are Saturn's day sign, Aq); suprajarama
# Vi 0° (Le's second half and Vi's first are Ge) and Pi 0° (Aq's second half and Pi's first are Sg); none under
# parivritti and pvrEvenReverse.
D2_MERGED_HALVES = {"parashara": set(range(0, 24, 2)), "parivritti": set(), "pvrEvenReverse": set(),
                    "kashinatha": {7, 9, 20}, "suprajarama": {10, 22}}


def _merged_crossings(lams, merged):
    """The indices i at which samples i and i + 1 of a longitude lie on either side of a half start in `merged` (a
    sample step moves far less than 15°)."""
    hs = [int(x // 15.0) % 24 for x in lams]
    out = []
    for i, (a, b) in enumerate(zip(hs, hs[1:])):
        if a != b and (b if b == (a + 1) % 24 else a) in merged:
            out.append(i)
    return out


def test_d2_methods():
    """V §3.1 in BT1 and VA1 (IR-BT §2.2, §5.1; the merged parts of §3.2, §5.3): under each D2 method, every change of
    the D2 Lagna fact over (-W, W] (W = 7200 s) and of each graha's D2 cell over (-U, U] (U = 21600 s) re-derived
    (c(at - 1) = from != to = c(at)), and the lists complete at 1-s (Lagna) and 10-s (grahas, and each station ± 1 ms)
    samples; no change lies between two samples on either side of a merged half start, and every method with merged
    starts has one crossed by the Lagna or a graha."""
    c = Checker("IR-BT D2 methods")
    wm, um = 7200000, 21600000

    def prev_sign(h, m):
        g = (h - 1) % 24
        return S.d2_sign(g // 2, g % 2, m)
    c.eq("merged halves = V §3.1's tables", {m: {h for h in range(24) if S.d2_sign(h // 2, h % 2, m) == prev_sign(h, m)}
                                            for m in S.D2_METHODS}, D2_MERGED_HALVES)
    crossed = {m: 0 for m in S.D2_METHODS}
    cell_changes = 0
    for jd, lat, lon, tzh in [(CHENNAI_JD, CHENNAI[0], CHENNAI[1], 5.5)] + seeded_charts(4, 7):
        astro.init()
        ks = list(range(-wm, wm + 1, 1000))
        asc = [astro.lagna(S.jd_at(jd, k), lat, lon) for k in ks]
        tracks = {b: S.BodyTrack(jd, b, None, "mean") for b in astro.PLANETS}
        gks = {b: sorted(set(list(range(-um, um + 1, 10000)) +
                             [s + d for s in S.monotonic_pieces(tr, um)[1:-1] for d in (-1, 0, 1)]))
               for b, tr in tracks.items()}
        for m in S.D2_METHODS:
            o = {"vargas.d2.method": m}
            sens = S.sens_settings(o)
            tag = "jd %.4f %s" % (jd, m)
            ch = find(S.sensitivity_window(7200, jd, lat, lon, 0.0, tzh, o)["facts"], "lagna", "D2")["changes"]
            cf = lagna_c(jd, lat, lon, "D2", sens)
            for x in ch:
                c.eq(tag + " Lagna change %d" % x["atMs"], (cf(x["atMs"] - 1), cf(x["atMs"]), x["from"] != x["to"]),
                     (x["from"], x["to"], True))
            v = stepwise(ch, cf(0))
            c.eq(tag + " Lagna complete", [k for k, a in zip(ks, asc) if v(k) != S.varga_sign(a, "D2", sens)], [])
            for i in _merged_crossings(asc, D2_MERGED_HALVES[m]):
                crossed[m] += 1
                c.eq(tag + " Lagna merged start at %d" % ks[i + 1], [x for x in ch if ks[i] < x["atMs"] <= ks[i + 1]],
                     [])
            cells = S.varga_cells(jd, lat, lon, 0.0, dict(o, **{"core.birthTimeUncertaintySec": 21600}))
            by = {x["body"]: x["changes"] for x in cells if x["varga"] == "D2"}
            for b, tr in tracks.items():
                gch = by.get(b, [])
                cell_changes += len(gch)

                def gc(k, tr=tr):
                    return S.varga_sign(tr.lam(k), "D2", sens)
                for x in gch:
                    c.eq("%s %s change %d" % (tag, b, x["atMs"]), (gc(x["atMs"] - 1), gc(x["atMs"]),
                                                                   x["from"] != x["to"]), (x["from"], x["to"], True))
                v = stepwise(gch, gc(0))
                c.eq("%s %s complete" % (tag, b), [k for k in gks[b] if v(k) != gc(k)], [])
                for i in _merged_crossings([tr.lam(k) for k in gks[b]], D2_MERGED_HALVES[m]):
                    crossed[m] += 1
                    c.eq("%s %s merged start at %d" % (tag, b, gks[b][i + 1]),
                         [x for x in gch if gks[b][i] < x["atMs"] <= gks[b][i + 1]], [])
    c.eq("every method with merged starts has one crossed", {m: n > 0 for m, n in crossed.items()},
         {m: bool(D2_MERGED_HALVES[m]) for m in S.D2_METHODS})
    c.eq("graha D2 changes exercised", cell_changes > 0, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# BT5 (IR-BT §4, §10.3)
# ---------------------------------------------------------------------------------------------------------------------


def _zone_wall(y, mo, d, h, mi, s, o, F):
    """(birthWallMs, clock) of a timeMode zone birth read at offset o (offsetChoice) with the clock F (AC §1.4.7)."""
    wall = S.birth_wall_ms_clock(y, mo, d, h, mi, s)
    return wall, S.clock_fn("zone", o, u0=wall - o * 60000, F=F)


def test_bt5_t01_new_york_fall_back():
    """IR-BT §10.3 BT5-T-01 (USC-260A, USC-261-263): New York 2024-11-03 01:30 EDT; and as fixedOffset -240."""
    c = Checker("IR-BT BT5-T-01")
    wall, clock = _zone_wall(2024, 11, 3, 1, 30, 0, -240, S.zone_offset_fn("America/New_York"))
    ms = [-1800000, 0, 1799999, 1800000, 7474000]
    got = S.wall_at(ms, wall, -240, clock)["wallMs"]
    c.eq("walls", [hms(w) for w in got], ["01:00:00.000", "01:30:00.000", "01:59:59.999", "01:00:00.000",
                                          "02:34:34.000"])
    c.eq("changes", [w - wall - k for w, k in zip(got, ms)], [0, 0, 0, -3600000, -3600000])
    fixed = S.wall_at(ms, wall, -240, S.clock_fn("fixedOffset", -240))["wallMs"]
    c.eq("fixedOffset -240", [hms(w) for w in fixed], ["01:00:00.000", "01:30:00.000", "01:59:59.999",
                                                       "02:00:00.000", "03:34:34.000"])
    c.eq("lmt: birthWallMs + k", S.wall_at(ms, wall, -240, S.clock_fn("lmt", -240))["wallMs"], [wall + k for k in ms])
    # AC §1.4.7's example: the chart's D1 Lagna change (nextMs at U = 60 min), read by wallAt, is 02:34:34
    jd = TI.clock_jd_ut(wall + 240 * 60000)
    astro.init()
    chart = S.compute(jd, NEW_YORK[0], NEW_YORK[1], NEW_YORK[2], -4.0, time_accuracy_min=60)
    nxt = find(chart["facts"], "lagna", "D1")["nextMs"]
    c.eq("D1 nextMs to the second", nxt // 1000, 7474)
    c.eq("wallAt at the chart's D1 nextMs", S.label(S.wall_at([nxt], wall, -240, clock)["wallMs"][0]),
         datetime(2024, 11, 3, 2, 34, 34))
    c.done()


NY_LMT_END = utc_ms(1883, 11, 18, 17, 0, 0)  # TZ-MAIN `Z America/New_York -4:56:2 - LMT 1883 N 18 17u`


def test_bt5_t02_end_of_lmt():
    """IR-BT §10.3 BT5-T-02: New York 1883-11-18 11:30 under birthplaceLongitude (4λ before the first non-LMT line,
    LM-4) and under zoneLmt; the clocks read noon twice."""
    c = Checker("IR-BT BT5-T-02")
    zone = S.zone_offset_fn("America/New_York")
    c.eq("TZ-MAIN line: LMT -4:56:02 until 17:00Z, then EST", (round(zone(NY_LMT_END - 1) * 60), zone(NY_LMT_END)),
         (-(4 * 3600 + 56 * 60 + 2), -300.0))
    lon = NEW_YORK[1]
    o = 4 * lon
    F = S.lmt_era_offset_fn("America/New_York", lon, NY_LMT_END)
    c.eq("o = 4λ (LM-4, k = 0)", F(NY_LMT_END - 1), o)
    wall, clock = _zone_wall(1883, 11, 18, 11, 30, 0, o, F)
    c.eq("u0 = 16:26:01.440Z", wall - o * 60000, utc_ms(1883, 11, 18, 16, 26, 1) + 440)
    got = S.wall_at([2030000, 2040000], wall, o, clock)["wallMs"]
    c.eq("birthplaceLongitude walls", [hms(w) for w in got], ["12:03:50.000", "12:00:01.440"])
    c.eq("birthplaceLongitude change", got[1] - wall - 2040000, -238560)
    o2 = zone(NY_LMT_END - 1)
    F2 = S.lmt_era_offset_fn("America/New_York", lon, NY_LMT_END, "zoneLmt")
    wall2, clock2 = _zone_wall(1883, 11, 18, 11, 30, 0, o2, F2)
    got2 = S.wall_at([2030000, 2040000], wall2, o2, clock2)["wallMs"]
    c.eq("zoneLmt walls", [hms(w) for w in got2], ["12:03:50.000", "12:00:02.000"])
    c.eq("zoneLmt change", got2[1] - wall2 - 2040000, -238000)
    c.done()


def test_bt5_t03_t04_dublin():
    """IR-BT §10.3 BT5-T-03 (1916-10-01 02:30, a repeated wall time, read as IST and as GMT) and BT5-T-04 (1916-05-21
    01:30 DMT, the spring-forward jump to Irish summer time); TZ-MAIN Europe/Dublin."""
    c = Checker("IR-BT BT5-T-03, T-04")
    F = S.zone_offset_fn("Europe/Dublin")
    ist, gmt, dmt = 34.65, 0.0, -25.35
    wall, clock = _zone_wall(1916, 10, 1, 2, 30, 0, ist, F)
    got = S.wall_at([1799999, 1800000, 3600000], wall, ist, clock)["wallMs"]
    c.eq("T-03 IST walls", [hms(w) for w in got], ["02:59:59.999", "02:25:21.000", "02:55:21.000"])
    c.eq("T-03 IST change", got[1] - wall - 1800000, -2079000)
    wall, clock = _zone_wall(1916, 10, 1, 2, 30, 0, gmt, F)
    got = S.wall_at([-279001, -279000, -1], wall, gmt, clock)["wallMs"]
    c.eq("T-03 GMT walls", [hms(w) for w in got], ["02:59:59.999", "02:25:21.000", "02:29:59.999"])
    c.eq("T-03 GMT change", got[0] - wall + 279001, 2079000)
    wall, clock = _zone_wall(1916, 5, 21, 1, 30, 0, dmt, F)
    got = S.wall_at([1799999, 1800000], wall, dmt, clock)["wallMs"]
    c.eq("T-04 walls", [hms(w) for w in got], ["01:59:59.999", "03:00:00.000"])
    c.eq("T-04 jump", got[1] - got[0], 1 + 3600000)
    c.done()


def test_bt5_order_duplicates_and_refusal():
    """IR-BT §4.2: the readings keep the request's order and duplicates; §4.1: an unknown time is refused; an
    iṣṭakāla's wall(0) is its birthWallMs."""
    c = Checker("IR-BT BT5 contract")
    wall, clock = _zone_wall(2024, 11, 3, 1, 30, 0, -240, S.zone_offset_fn("America/New_York"))
    ms = [7474000, 0, 7474000, -1800000, 1800000]
    got = S.wall_at(ms, wall, -240, clock)["wallMs"]
    c.eq("order and duplicates", got, [S.clock_wall_ms(wall, -240, k, clock) for k in ms])
    c.eq("empty request", S.wall_at([], wall, -240, clock), {"wallMs": []})
    try:
        S.wall_at([0], wall, -240, clock, time_known=False)
        c.eq("unknown time refused", "no error", "TimeError")
    except TI.TimeError as e:
        c.eq("unknown time", (e.code, e.message), ("INVALID_INPUT", "wallAt: the birth time is unknown"))
    jd = 2460617.75
    w0 = S.birth_wall_ms_ishtakala(jd, 330.0)
    anchored = S.clock_fn("ishtakala", 330.0, u0=TI.utc_ms_of(jd), F=S.zone_offset_fn("Asia/Kolkata"), anchored=True)
    c.eq("iṣṭakāla wall(0) = birthWallMs", S.wall_at([0], w0, 330.0, anchored)["wallMs"], [w0])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# test/fixtures/external/IR-BT.json: BT1-P-01, BT2-T-01, VA1-P-01, VA1-D-01 … D-04 and BT5-T-01 … T-04 field by
# field (VA2's vectors are run by test_vimshopaka_day_range.py)
# ---------------------------------------------------------------------------------------------------------------------

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-BT.json")
FIXTURE_IDS = ["BT1-P-01", "BT2-T-01", "VA1-P-01", "VA1-D-01", "VA1-D-02", "VA1-D-03", "VA1-D-04", "BT5-T-01",
               "BT5-T-02", "BT5-T-03", "BT5-T-04"]
LMT_END = {"America/New_York": NY_LMT_END}  # TZ-MAIN; the fixture's other births are after their zones' LMT lines


def _fixture():
    with open(FIXTURE, encoding="utf-8") as f:
        return {v["id"]: v for v in json.load(f)["vectors"]}


def _iso(wall_ms):
    return "%s.%03d" % (S.label(wall_ms).strftime("%Y-%m-%dT%H:%M:%S"), wall_ms % 1000)


def _birth(inp, settings):
    """(jdUt, birthWallMs, o, clock) of a fixture input. fixedOffset: its offset. zone: the offset o with
    F(wall - o) = o on the zone's clock F (AC §1.4.7; LM-4's mean time before the zone's first non-LMT line under
    core.time.lmtPolicy birthplaceLongitude, the default), offsetChoice where the reading is repeated."""
    dt = inp["dateTime"]
    wall = S.birth_wall_ms_clock(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])
    if inp["timeMode"] == "fixedOffset":
        o = inp["fixedOffsetMinutes"]
        clock = S.clock_fn("fixedOffset", o)
    else:
        tz = inp["place"]["tz"]
        policy = settings.get("core.time.lmtPolicy", "birthplaceLongitude")
        F = S.lmt_era_offset_fn(tz, inp["place"]["lon"], LMT_END[tz], policy) if tz in LMT_END else S.zone_offset_fn(tz)
        fits = sorted(x for x in {F(wall + h * 3600000) for h in range(-48, 49)} if F(wall - x * 60000) == x)
        choice = inp.get("offsetChoice", {}).get("offsetMinutes")
        if (choice is None and len(fits) != 1) or (choice is not None and choice not in fits):
            raise ValueError("%s: offsets %r, choice %r" % (inp["name"], fits, choice))
        o = fits[0] if choice is None else choice
        clock = S.clock_fn("zone", o, u0=wall - o * 60000, F=F)
    return TI.clock_jd_ut(wall - o * 60000), wall, o, clock


def _place(inp):
    p = inp["place"]
    return p["lat"], p["lon"], float(p["elevation"])


def _rows(changes, wall, o, clock, like):
    """The oracle's changes as the fixture's rows [atMs, from, to, fromName, toName, wall], each cut to the length of
    the row it is compared with (`like`; a list of the same length, else the rows uncut)."""
    walls = S.wall_at([x["atMs"] for x in changes], wall, o, clock)["wallMs"]
    rows = [[x["atMs"], x["from"], x["to"], (x.get("part") or {}).get("fromName"), (x.get("part") or {}).get("toName"),
             _iso(w)] for x, w in zip(changes, walls)]
    return [r[:len(e)] for r, e in zip(rows, like)] if len(rows) == len(like) else rows


def _check_fact(c, tag, got, chart, exp, birth):
    """One fixture fact against BT1's record `got` (and the chart's, for chartChanges); a field this driver does not
    know fails."""
    _jd, wall, o, clock = birth
    for key, val in exp.items():
        if key in ("fact", "varga", "note"):
            continue
        if key in ("value", "prevMs", "nextMs", "status"):
            c.eq("%s %s" % (tag, key), got[key], val)
        elif key == "changes":
            c.eq(tag + " changes", None if got["changes"] is None else _rows(got["changes"], wall, o, clock, val), val)
        elif key == "changeCount":
            c.eq(tag + " changeCount", len(got["changes"]), val)
        elif key == "changesInclude":
            rows = _rows(got["changes"], wall, o, clock, [])
            c.eq(tag + " changesInclude", [e for e in val if e not in [r[:len(e)] for r in rows]], [])
        elif key == "partAbsent":
            c.eq(tag + " partAbsent", bool(got["changes"]) and all("part" not in x for x in got["changes"]), val)
        elif key == "chartChanges":
            c.eq(tag + " chartChanges", triples(chart["changes"]), [tuple(e[:3]) for e in val])
        else:
            c.eq(tag + " field known to the driver", key, None)


def test_fixture_bt1_bt2():
    """IR-BT.json BT1-P-01 (both windows, the published times within their tolerances) and BT2-T-01 (every variant)."""
    c = Checker("IR-BT fixture BT1, BT2")
    fx = _fixture()
    # VA2- and EX- vectors: test_vimshopaka_day_range.py and test_exalted_key.py (IR-BT §14 item 15)
    c.eq("the fixture's BT1, BT2, VA1 and BT5 vectors", sorted(i for i in fx if not i.startswith(("VA2-", "EX-"))),
         sorted(FIXTURE_IDS))
    astro.init()
    v = fx["BT1-P-01"]
    birth = _birth(v["input"], v["settings"])
    jd, wall, o, clock = birth
    lat, lon, elev = _place(v["input"])
    c.eq("BT1-P-01 jdUt", jd, v["expected"]["jdUt"])
    c.close("BT1-P-01 Lagna", astro.lagna(jd, lat, lon), v["expected"]["lagnaLon"], 1e-9)
    chart = S.compute(jd, lat, lon, elev, o / 60.0, v["settings"])
    for w in v["expected"]["windows"]:
        win = S.sensitivity_window(w["windowSec"], jd, lat, lon, elev, o / 60.0, v["settings"])
        for ef in w["facts"]:
            tag = "BT1-P-01 W=%d %s %s" % (w["windowSec"], ef["fact"], ef["varga"])
            _check_fact(c, tag, find(win["facts"], ef["fact"], ef["varga"]), find(chart["facts"], ef["fact"],
                                                                                   ef["varga"]), ef, birth)
    pub = v["published"]
    win = S.sensitivity_window(1800, jd, lat, lon, elev, o / 60.0, v["settings"])
    d9, d1 = find(win["facts"], "lagna", "D9"), find(win["facts"], "lagna", "D1")
    c.eq("published D9, D1 signs", (d9["value"], d1["value"]), (pub["d9"], pub["d1"]))
    for label, k, text, tol in (("D9 prev", d9["prevMs"], pub["d9PrevWall"], pub["toleranceSec"]["D9"]),
                                ("D9 next", d9["nextMs"], pub["d9NextWall"], pub["toleranceSec"]["D9"]),
                                ("D1 next", d1["nextMs"], pub["d1NextWall"], pub["toleranceSec"]["D1"])):
        h, mi = (int(x) for x in text.split()[0].split(":"))
        got = S.wall_at([k], wall, o, clock)["wallMs"][0]
        c.eq("published %s %s within %d s" % (label, text, tol),
             abs(got - S.birth_wall_ms_clock(1991, 3, 14, h, mi, 0)) <= tol * 1000, True)
    v = fx["BT2-T-01"]
    birth = _birth(v["input"], v["settings"])
    jd, _wall, o, _clock = birth
    lat, lon, elev = _place(v["input"])
    for var in v["variants"]:
        st = dict(v["settings"], **var["settings"])
        win = S.sensitivity_window(v["windowSec"], jd, lat, lon, elev, o / 60.0, st)
        for ef in var["expected"]:
            _check_fact(c, "BT2-T-01 %s %s" % (var["settings"], ef["varga"]), find(win["facts"], "lagna", ef["varga"]),
                        None, ef, birth)
    c.done()


def test_fixture_va1():
    """IR-BT.json VA1-D-01 … D-04: the Shodashavarga cells (of the vector's body where it names one) with names and
    walls; D-04 with ΔT pinned to the vector's value."""
    c = Checker("IR-BT fixture VA1")
    fx = _fixture()
    astro.init()
    for vid in ("VA1-D-01", "VA1-D-02", "VA1-D-03", "VA1-D-04"):
        v = fx[vid]
        if "deltaTSec" in v:
            swe.set_delta_t_userdef(v["deltaTSec"] / 86400.0)
        try:
            birth = _birth(v["input"], v["settings"])
            jd, wall, o, clock = birth
            cells = S.varga_cells(jd, *_place(v["input"]), v["settings"])
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        exp = v["expected"]
        if "jdUt" in exp:
            c.eq(vid + " jdUt", jd, exp["jdUt"])
        mine = [x for x in cells if x["varga"] in SHODASHA and x["body"] == exp.get("body", x["body"])]
        want = exp["shodashavargaCells"]
        c.eq(vid + " cells", [(x["varga"], x["body"]) for x in mine], [(x["varga"], x["body"]) for x in want])
        for x, e in zip(mine, want):
            c.eq("%s %s %s" % (vid, x["varga"], x["body"]), _rows(x["changes"], wall, o, clock, e["changes"]),
                 e["changes"])
    c.done()


def test_fixture_va1_p01():
    """IR-BT.json VA1-P-01: per probe, the Moon's D1 and D9 entries with names and walls, every change inside the
    probe's atMsRange, its label within the published tolerance of the published minute, and the published edges' pāda
    indices (mod 12) and Moon signs as the entries' D9 and D1 signs."""
    c = Checker("IR-BT fixture VA1-P-01")
    v = _fixture()["VA1-P-01"]
    pub = v["published"]
    astro.init()
    for p in v["probes"]:
        b = p["birth"]
        tag = "VA1-P-01 %04d-%02d-%02d %02d:%02d" % (b["year"], b["month"], b["day"], b["hour"], b["minute"])
        birth = _birth(dict(v["input"], dateTime=b), v["settings"])
        jd, wall, o, clock = birth
        cells = S.varga_cells(jd, *_place(v["input"]), v["settings"])
        moon = [x for x in cells if x["body"] == "Mo" and x["varga"] in ("D1", "D9")]
        c.eq(tag + " entries", [x["varga"] for x in moon], [e["varga"] for e in p["moonCells"]])
        edge = next(e for e in pub["edges"] if e["wall"] == p["publishedWall"])
        published = datetime.strptime(p["publishedWall"], "%Y-%m-%dT%H:%M")
        for x, e in zip(moon, p["moonCells"]):
            c.eq("%s %s" % (tag, x["varga"]), _rows(x["changes"], wall, o, clock, e["changes"]), e["changes"])
            for y in x["changes"]:
                c.eq("%s %s %d in atMsRange" % (tag, x["varga"], y["atMs"]),
                     p["atMsRange"][0] <= y["atMs"] <= p["atMsRange"][1], True)
                label = S.label(S.wall_at([y["atMs"]], wall, o, clock)["wallMs"][0])
                c.eq("%s %s label within %d s of %s" % (tag, x["varga"], pub["toleranceSec"], p["publishedWall"]),
                     abs((label - published).total_seconds()) <= pub["toleranceSec"], True)
            signs = [(y["from"], y["to"]) for y in x["changes"]]
            if x["varga"] == "D9":
                c.eq(tag + " D9 signs = the edge's pāda indices mod 12", signs,
                     [(edge["padaIndexFrom"] % 12, edge["padaIndexTo"] % 12)])
            else:
                c.eq(tag + " D1 signs = the edge's Moon signs", signs, [(edge["moonSignFrom"], edge["moonSignTo"])])
        c.eq(tag + " a D1 entry iff the edge is a Moonsign end", "D1" in [x["varga"] for x in moon],
             "moonSignFrom" in edge)
    c.done()


def test_fixture_bt5():
    """IR-BT.json BT5-T-01 … T-04: every case's readings."""
    c = Checker("IR-BT fixture BT5")
    fx = _fixture()
    for vid in ("BT5-T-01", "BT5-T-02", "BT5-T-03", "BT5-T-04"):
        for i, case in enumerate(fx[vid]["cases"]):
            _jd, wall, o, clock = _birth(case["input"], case["settings"])
            c.eq("%s case %d" % (vid, i), [_iso(w) for w in S.wall_at(case["ms"], wall, o, clock)["wallMs"]],
                 case["wall"])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# The dump section (IR-BT §9)
# ---------------------------------------------------------------------------------------------------------------------

SECTION_KEYS = ["window", "varga_cells", "vimshopaka_day_range"]  # IR-BT §9 (its ORACLE_EXT_SECTION_KEYS row)
FACT_KEYS = ["fact", "varga", "value", "prev_ms", "next_ms", "horizon_ms", "status", "changes"]
CASE = {"id": "J2000-Ujjain", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}


def _dumped(case):
    ext = {"sensitivity-window-ext": dump._resolve("sensitivity-window-ext")}
    return dump.dump_case(dict(case, delta_t=swe.deltat(case["jd_ut"])), ext, dump.core_variants())


def test_dump_section():
    """IR-BT §9: the section's keys and shapes, the window = sensitivity_window at W = 3600 s and the cells =
    varga_cells, both under the case's settings, and the section registered for dump.py."""
    c = Checker("IR-BT sensitivity-window-ext")
    c.eq("registered", dump_registry.EXTERNAL["sensitivity-window-ext"], [("sensitivity", "sensitivity_window_ext")])
    out = _dumped(CASE)["sensitivity-window-ext"]
    c.eq("section keys", list(out), SECTION_KEYS)
    c.eq("the spec's top-level keys", re.findall(r'^  "([a-z_]+)": ', _section_text(), flags=re.M), SECTION_KEYS)
    win = out["window"]
    c.eq("window keys", list(win), ["window_sec", "facts"])
    c.eq("window_sec", win["window_sec"], 3600)
    c.eq("fact keys", [list(f) for f in win["facts"]], [FACT_KEYS] * len(win["facts"]))
    with dump_settings.case_scope(CASE):
        swe.set_delta_t_userdef(swe.deltat(CASE["jd_ut"]))
        try:
            astro.init()
            ref = S.sensitivity_window(3600, CASE["jd_ut"], CASE["lat"], CASE["lon"], 0.0, 5.5)
            cells = S.varga_cells(CASE["jd_ut"], CASE["lat"], CASE["lon"], 0.0)
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    c.eq("window = sensitivity_window", win, S.window_to_dump(ref))
    c.eq("varga_cells = varga_cells", out["varga_cells"],
         [[x["varga"], x["body"], [[y["atMs"], y["from"], y["to"], (y.get("part") or {}).get("fromName"),
                                    (y.get("part") or {}).get("toName")] for y in x["changes"]]] for x in cells])
    named = [ch for f in win["facts"] if f["changes"] for ch in f["changes"] if ch[3] is not None]
    c.eq("names dumped on Lagna changes", len(named) > 0 and all(isinstance(ch[4], str) for ch in named), True)
    c.eq("Moon facts and the vara carry no names", [ch[3:] for f in win["facts"] if f["fact"] != "lagna"
                                                    for ch in (f["changes"] or [])],
         [[None, None] for f in win["facts"] if f["fact"] != "lagna" for _ in (f["changes"] or [])])
    c.eq("serialises", json.loads(json.dumps(out, allow_nan=False)) == out, True)
    c.done()


def _section_text():
    with open(IR_BT, encoding="utf-8") as f:
        text = f.read()
    return text[text.index("## 9. Cross-check section"):text.index("## 10. External vectors")]


def _spec_variant_patches():
    """IR-BT §9's variant sweep as (dotted leaf, value) pairs, in the spec's order, read from its text:
    `core.birthTimeUncertaintySec` followed by its values, each `a.b.c = value`, and each bare `name = value`, which
    continues the dotted prefix of the leaf before it (`vargas.vimshopaka.saptavargaWeights = ...`, `includeNodes =
    true`). A quoted value is a string, an unquoted one JSON (`true`, a number)."""
    text = " ".join(_section_text().split())
    sweep = text[text.index("**Variant sweep**"):text.index("Each module's `VARIANTS`")]
    us = re.search(r"`core\.birthTimeUncertaintySec` (\d+(?:(?:, | and )\d+)*)", sweep).group(1)
    out = [("core.birthTimeUncertaintySec", int(u)) for u in re.split(r", | and ", us)]
    prefix = None
    for leaf, raw in re.findall(r"`([\w.]+) = ([^`]+)`", sweep):
        if "." in leaf:
            prefix = leaf.rsplit(".", 1)[0]
        else:
            leaf = prefix + "." + leaf
        out.append((leaf, json.loads(raw.replace("'", '"'))))
    return out


def _leaf_value(patch, leaf):
    for k in leaf.split("."):
        patch = patch[k]
    return patch


def test_dump_variants():
    """IR-BT §9: VARIANTS declares exactly the leaves of oracle/variants/sensitivityWindow.json, whose patches, leaf and
    value, are the spec's list as §9 prints it, and every patch computes the section; a leaf it does not declare nulls
    it."""
    c = Checker("IR-BT variants")
    with open(VARIANT_FILE) as f:
        var = json.load(f)
    c.eq("sections", var["sections"], ["sensitivity-window-ext"])
    leaves = [leaf for p in var["patches"] for leaf in dump_settings.leaf_paths(p)]
    c.eq("VARIANTS = the variant file's leaves", sorted(S.VARIANTS["sensitivity-window-ext"]), sorted(set(leaves)))
    patches = [(leaf, _leaf_value(p, leaf)) for p in var["patches"] for leaf in dump_settings.leaf_paths(p)]
    c.eq("the variant file's patches = IR-BT §9's list", sorted(patches, key=json.dumps),
         sorted(_spec_variant_patches(), key=json.dumps))
    c.eq("uncertainty patches 0, 3600, 21600", [p["core"]["birthTimeUncertaintySec"] for p in var["patches"]
                                                 if "birthTimeUncertaintySec" in p.get("core", {})], [0, 3600, 21600])
    case = dict(CASE, jd_ut=2447030.473605839, lat=CHENNAI[0], lon=CHENNAI[1])
    for i, p in enumerate(var["patches"]):
        out = _dumped(dict(case, dump_settings={"calc": p}))
        c.eq("patch %d computes" % i, list(out.get("sensitivity-window-ext") or {}), SECTION_KEYS)
    out = _dumped(dict(case, dump_settings={"calc": {"jaimini": {"karaka": {"scheme": "sevenNoPitri"}}}}))
    c.eq("an undeclared leaf nulls the section", out["sensitivity-window-ext"], None)
    jg = _dumped(dict(case, dump_settings={"calc": {"vargas": {"d3": {"method": "jagannatha"}}}}))
    d3 = find_dumped(jg, "D3")
    c.eq("jagannatha: D3 names null", [ch[3:] for ch in d3], [[None, None]] * len(d3))
    nodes = _dumped(dict(case, dump_settings={"calc": {"vargas": {"vimshopaka": {"includeNodes": True}}}}))
    c.eq("includeNodes: Ra and Ke ranged", list(nodes["sensitivity-window-ext"]["vimshopaka_day_range"]["shadvarga"]),
         astro.PLANETS)
    c.done()


def find_dumped(out, varga):
    return next(f for f in out["sensitivity-window-ext"]["window"]["facts"] if f["varga"] == varga)["changes"]
