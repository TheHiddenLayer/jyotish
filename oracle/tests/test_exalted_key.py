"""Oracle tests of the UT-7.2 key `dignity.<P>.exalted` (whether P's D1 dignity label is `exalted`; SCOPE C98):
docs/spec/redesign/IR-BT.md §6.3 (cited IR-BT §x) and docs/spec/unknown-time.md UT-7.2's row of the same name, with
EX-D-01 and EX-D-02 of IR-BT §10.5 under both exaltation scopes, as the spec prints them and as
test/fixtures/external/IR-BT.json records them, and IR-BT §11 item 9's dual computation on its branch days and on
seeded random unknown-time charts (UT-13 T13).

Written from the spec only (the TypeScript of the key was not read). The dual computation reads the D1 label directly
(jaimini-misc §2.4 dignityOf, the oracle's dignity.dignity, with the nine signs of the same instant) at 5-min steps over
[U0, U1) and at U1 - 1 ms, and requires the key exactly where that label is `exalted` at some instants and not at
others.

Run: python -I -m pytest oracle/tests/test_exalted_key.py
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
import math
import os
import random
from datetime import datetime, timezone

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dignity as dg
import dump_settings
import sensitivity as S
import unknown_time as ut

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-BT.json")
EX_IDS = ["EX-D-01", "EX-D-02"]
CHENNAI = {"lat": 13.0878, "lon": 80.2785, "elevation": 6.0}  # IR-BT §10.4 and §10.5
IST = "Asia/Kolkata"
IST_MS = 330 * 60000  # the IST clock reading is UTC + 5:30 (IR-BT §10.5)
MS_DAY = 1.0 / 86400000.0  # one ms in days
STEP_DAYS = 5 * 60 / 86400.0  # IR-BT §11 item 9: 5-min steps
SCOPES = ("bphsSplit", "wholeSign")  # jaimini.dignity.exaltationScope
SIGN = {a: i for i, a in enumerate(_vec.SIGNS)}


def utc_ms(y, mo, d, h=0, mi=0, s=0):
    return calendar.timegm((y, mo, d, h, mi, s, 0, 0, 0)) * 1000


def _fixture():
    with open(FIXTURE, encoding="utf-8") as f:
        return {v["id"]: v for v in json.load(f)["vectors"]}


def _ymd(inp):
    dt = inp["dateTime"]
    return dt["year"], dt["month"], dt["day"]


def chennai_day(ymd, overrides=None):
    """The analysed unknown-time chart of IR-BT §10.5's input: Chennai, timeKnown false, Asia/Kolkata, the civil date,
    under `overrides`."""
    s = ut.settings(overrides)
    res = ut.resolve_unknown({"date": ymd, "place": CHENNAI, "timeMode": "zone", "timeKnown": False}, s,
                             S.zone_offset_fn(IST))
    return res, ut.analyse(res, CHENNAI)


def exalted_listed(a):
    """The `dignity.<P>.exalted` keys of an analysed chart (UT-7.2's conditional keys)."""
    return sorted(k for k in a["conditional"] if k.startswith("dignity.") and k.endswith(".exalted"))


def label_at(a, t, P):
    """jaimini-misc §2.4 dignityOf of P at instant t (the D1 label, DignityKey value) on an analysed chart."""
    return sky_label(a["sky"], t, P)


def sky_label(sky, t, P):
    """jaimini-misc §2.4 dignityOf of P at instant t on a ChartSky, from the nine longitudes of t, under the sky's
    relationshipMode, exaltationScope and nodeScheme."""
    gs = ut.graha_part(sky.s)
    lons = {G: sky.lon_of(G)(t) for G in ut.PLANET_IDS}
    signs = {G: ut.sign_idx(x) for G, x in lons.items()}
    return dg.DIGNITY_KEY[dg.dignity(P, lons[P], signs, gs["jaimini.dignity.relationshipMode"],
                                     gs["jaimini.dignity.exaltationScope"], gs["jaimini.dignity.nodeScheme"])]


def scan_instants(a):
    """IR-BT §11 item 9: U0 + i·5 min in [U0, U1), and U1 - 1 ms."""
    U0, U1 = a["ctx"]["U0"], a["ctx"]["U1"]
    n = int(math.ceil((U1 - U0) / STEP_DAYS))
    return [t for t in (U0 + i * STEP_DAYS for i in range(n)) if t < U1] + [U1 - MS_DAY]


def scanned(a):
    """{P: the set of values of 'P's label is exalted'} over scan_instants."""
    ts = scan_instants(a)
    return {P: {label_at(a, t, P) == "exalted" for t in ts} for P in ut.PLANET_IDS}


def dual_keys(a):
    """The keys IR-BT §6.3 requires by the direct scan: P exalted at some scanned instants and not at others."""
    return sorted("dignity.%s.exalted" % P for P, v in scanned(a).items() if len(v) > 1)


def check_rule(c, tag, a):
    """IR-BT §6.3 on one analysed chart: the keys equal the direct scan's; `dignity` listed whenever one is; only the
    nine grahas' keys of the family."""
    got = exalted_listed(a)
    c.eq(tag + " keys = the direct scan's", got, dual_keys(a))
    c.eq(tag + " dignity listed with a key", not got or "dignity" in a["indeterminate"], True)
    c.eq(tag + " the nine grahas only", [k for k in got if k.split(".")[1] not in ut.PLANET_IDS], [])
    return got


def crossing(a, P, lon_deg):
    """The instant (JD UT1) at which P's longitude reaches lon_deg inside the window, bisected to 60 halvings (IR-BT
    §10.5's method; the longitude moves one way across it)."""
    f = a["sky"].lon_of(P)
    lo, hi = a["ctx"]["U0"], a["ctx"]["U1"]
    rising = f(hi) > f(lo)
    for _ in range(60):
        m = (lo + hi) / 2
        if (f(m) < lon_deg) == rising:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def ist_reading_ms(t):
    """IR-BT §10.5: the IST clock reading of instant t through swe.jdut1_to_utc, as UTC-encoded ms (a float: the
    reading's fraction of a ms kept)."""
    y, mo, d, h, mi, sec = swe.jdut1_to_utc(t, swe.GREG_CAL)
    return utc_ms(y, mo, d, h, mi) + 1000.0 * sec + IST_MS


def iso_second(ms):
    """'YYYY-MM-DDTHH:MM:SS' of a UTC-encoded ms reading, truncated to the second."""
    return datetime.fromtimestamp(ms // 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §10.5: the windows and the sky, as the spec prints them
# ---------------------------------------------------------------------------------------------------------------------

# IR-BT §10.5 (graha, at U0, at U1, retrograde at both ends), every longitude truncated to the digits printed; the
# retrograde grahas (speed below 0) are those the spec marks R and the mean nodes, whose speed is always negative
SKY_0306 = [("Mo", "Ta 1.7526", "Ta 13.9492", False), ("Su", "Aq 20.97", "Aq 21.97", False),
            ("Ma", "Ar 15.36", "Ar 16.05", False), ("Me", "Aq 9.02", "Aq 8.30", True),
            ("Ju", "Pi 7.03", "Pi 7.27", False), ("Ve", "Cp 9.18", "Cp 10.35", False),
            ("Sa", "Sc 26.94", "Sc 26.99", False), ("Ra", "Pi 19.44", "Pi 19.38", True),
            ("Ke", "Vi 19.44", "Vi 19.38", True)]
SKY_0916 = [("Me", "Vi 18.9994", "Vi 20.4609", False), ("Su", "Le 28.69", "Le 29.66", False),
            ("Mo", "Ge 7.38", "Ge 19.34", False), ("Ma", "Le 21.56", "Le 22.20", False),
            ("Ju", "Ar 4.86", "Ar 4.77", True), ("Ve", "Vi 5.08", "Vi 6.33", False),
            ("Sa", "Sc 21.45", "Sc 21.49", False), ("Ra", "Pi 9.16", "Pi 9.10", True),
            ("Ke", "Vi 9.16", "Vi 9.10", True)]
# IR-BT §10.5: the windows in JD UT1 at full precision
WINDOWS = {(1987, 3, 6): (2446860.2708307453, 2446861.2708307295),
           (1987, 9, 16): (2447054.270827682, 2447055.2708276664)}
# IR-BT §10.5: the change of each vector's label, the IST reading to the nearest ms as the spec prints it in parentheses
CHANGE_MS = {"EX-D-01": 865, "EX-D-02": 576}


def _truncated(text):
    """'Ta 1.7526' -> (sign index, degrees in the sign as an integer count of the last printed decimal, decimals)."""
    sign, deg = text.split()
    n = len(deg.partition(".")[2])
    return SIGN[sign], int(round(float(deg) * 10 ** n)), n


def test_ex_windows_and_sky():
    """IR-BT §10.5: the windows are the IST civil days [D-1 18:30Z, D 18:30Z), in JD UT1 the printed values exactly;
    every graha's longitude at U0 and U1 truncated to the printed digits, its retrograde mark at both ends; the eight
    grahas other than the vector's own stay outside their exaltation signs at 15-min steps and at the window's end."""
    c = Checker("IR-BT §10.5 windows and sky")
    astro.init()
    for ymd, table in (((1987, 3, 6), SKY_0306), ((1987, 9, 16), SKY_0916)):
        res, a = chennai_day(ymd)
        c.eq("%s window ms" % (ymd,), (res["u0_ms"], res["u1_ms"]),
             (utc_ms(ymd[0], ymd[1], ymd[2] - 1, 18, 30), utc_ms(*ymd, 18, 30)))
        c.eq("%s window JD UT1" % (ymd,), (res["U0"], res["U1"]), WINDOWS[ymd])
        sky = a["sky"]
        for P, at0, at1, retro in table:
            for tag, t, text in (("U0", res["U0"], at0), ("U1", res["U1"], at1)):
                sg, units, n = _truncated(text)
                x = sky.lon_of(P)(t)
                c.eq("%s %s at %s" % (ymd, P, tag), (ut.sign_idx(x), math.floor((x - 30 * sg) * 10 ** n)), (sg, units))
                c.eq("%s %s retrograde at %s" % (ymd, P, tag), sky.speed_of(P)(t) < 0, retro)
        n = int(round((res["U1"] - res["U0"]) * 96))
        ts = [res["U0"] + i / 96.0 for i in range(n)] + [res["U1"]]
        own = table[0][0]
        c.eq("%s the other eight outside their exaltation signs" % (ymd,),
             [P for P, *_r in table[1:] for t in ts if ut.sign_idx(sky.lon_of(P)(t)) == dg.EXALT_SIGN[P]], [])
        c.eq("%s %s in its exaltation sign all day" % (ymd, own),
             all(ut.sign_idx(sky.lon_of(own)(t)) == dg.EXALT_SIGN[own] for t in ts), True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# test/fixtures/external/IR-BT.json: EX-D-01 and EX-D-02 field by field, under both exaltation scopes
# ---------------------------------------------------------------------------------------------------------------------


def test_ex_fixture_vectors():
    """EX-D-01 and EX-D-02: every `dignity.<P>.exalted` key of the day exactly under each variant (the defaults and
    exaltationScope wholeSign), equal to the direct scan's; under the defaults the listed and unlisted keys, the
    working chart's label, and the label's change: its IST clock reading truncated to the second (and to the nearest
    ms, as printed), found by bisection on the graha's longitude, with the labels one second either side."""
    c = Checker("IR-BT §10.5 EX-D fixture")
    fx = _fixture()
    c.eq("the fixture's EX vectors", sorted(i for i in fx if i.startswith("EX-")), EX_IDS)
    astro.init()
    for vid in EX_IDS:
        v = fx[vid]
        ymd = _ymd(v["input"])
        c.eq(vid + " input", (v["input"]["timeKnown"], v["input"]["place"]["tz"],
                              [v["input"]["place"][k] for k in ("lat", "lon", "elevation")]),
             (False, IST, [CHENNAI[k] for k in ("lat", "lon", "elevation")]))
        c.eq(vid + " variants' scopes", [x["settings"].get("jaimini.dignity.exaltationScope", "bphsSplit")
                                         for x in v["variants"]], list(SCOPES))
        for var in v["variants"]:
            tag = "%s %s" % (vid, var["settings"] or "defaults")
            _res, a = chennai_day(ymd, dict(v["settings"], **var["settings"]))
            c.eq(tag + " exalted keys", check_rule(c, tag, a), sorted(var["exaltedKeys"]))
        res, a = chennai_day(ymd, v["settings"])
        keys = set(a["indeterminate"])
        c.eq(vid + " listed", [k for k in v["indeterminate"].get("listed", []) if k not in keys], [])
        c.eq(vid + " not listed", [k for k in v["indeterminate"]["notListed"] if k in keys], [])
        for P, lab in v["workingLabels"].items():
            c.eq("%s working label %s" % (vid, P), label_at(a, res["working"]["jd"], P), lab)
        ch = v["change"]
        t = crossing(a, ch["body"], ch["lonDeg"])
        ms = ist_reading_ms(t)
        c.eq(vid + " change (IST, truncated to the second)", iso_second(ms), ch["istClock"])
        c.eq(vid + " change (IST, to the nearest ms)", int(round(ms)) % 1000, CHANGE_MS[vid])
        c.eq(vid + " labels one second either side", (label_at(a, t - 1 / 86400.0, ch["body"]),
                                                       label_at(a, t + 1 / 86400.0, ch["body"])),
             (ch["from"], ch["to"]))
    c.done()


def test_ex_dump_family():
    """UT-12: `dignity.<P>.exalted` is a family of `indeterminate_conditional`. The dump case of each §10.5 day
    (Chennai, the fixed offset +5:30, the instant of its working moment) lists the day's keys there: the Moon's on
    1987-03-06, none on 1987-09-16, where `vargas.D1.Me.dignity` is listed."""
    c = Checker("IR-BT §6.3 unknown-ext family")
    astro.init()
    for ymd, want, also in (((1987, 3, 6), ["dignity.Mo.exalted"], []),
                            ((1987, 9, 16), [], ["vargas.D1.Me.dignity"])):
        res, _a = chennai_day(ymd)
        jd = res["working"]["jd"]
        case = {"id": "ex-%04d-%02d-%02d" % ymd, "jd_ut": jd, "lat": CHENNAI["lat"], "lon": CHENNAI["lon"],
                "alt": CHENNAI["elevation"], "tz_offset_hours": 5.5, "delta_t": swe.deltat(jd)}
        with dump_settings.case_scope(case):
            out = ut.unknown_ext(case)
        got = out["indeterminate_conditional"]
        c.eq("%s date" % (ymd,), out["date"], "%04d-%02d-%02d" % ymd)
        c.eq("%s exalted keys" % (ymd,), [k for k in got if k.endswith(".exalted")], want)
        c.eq("%s also listed" % (ymd,), [k for k in also if k not in got], [])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §11 item 9: the branch days and seeded random charts, against the direct scan
# ---------------------------------------------------------------------------------------------------------------------

# (date, settings, the graha whose branch the day exercises, (its sign at U0, at U1) or its degree crossing, the keys
# the day must list under bphsSplit). The days of IR-BT §11 item 9: the Moon entering Ta (Ar -> Ta), Mercury passing
# Vi 15°, the Sun entering Ar and leaving it, the mean Rāhu entering Ta and Ketu Sc under each nodeScheme (under
# bphs47 and bphs47AltOwn Ta and Sc are their exaltation signs; under pvr Ge and Sg, which they leave; under 'none'
# they have no exaltation).
BRANCH_DAYS = [((1987, 3, 5), {}, "Mo", ("Ar", "Ta"), ["dignity.Mo.exalted"]),
               ((1987, 9, 13), {}, "Me", ("Vi 15",), ["dignity.Me.exalted"]),
               ((1987, 4, 14), {}, "Su", ("Pi", "Ar"), ["dignity.Su.exalted"]),
               ((1987, 5, 15), {}, "Su", ("Ar", "Ta"), ["dignity.Su.exalted"])]
BRANCH_DAYS += [((2002, 2, 16), {"jaimini.dignity.nodeScheme": ns}, "Ra", ("Ge", "Ta"),
                 [] if ns == "none" else ["dignity.Ke.exalted", "dignity.Ra.exalted"]) for ns in dg.NODE_SCHEMES]


def test_branch_days():
    """IR-BT §11 item 9: on each branch day, under both exaltation scopes, the keys equal the direct scan's; the day
    is the branch it names (the graha's signs at U0 and U1, or its degree crossing); under bphsSplit it lists its
    graha's key (Rāhu's and Ketu's under every nodeScheme but 'none', which lists neither), so the test is not
    empty."""
    c = Checker("IR-BT §11 item 9 branch days")
    astro.init()
    for ymd, settings, P, branch, must in BRANCH_DAYS:
        for scope in SCOPES:
            tag = "%s %s %s" % (ymd, settings or "defaults", scope)
            res, a = chennai_day(ymd, dict(settings, **{"jaimini.dignity.exaltationScope": scope}))
            got = check_rule(c, tag, a)
            f = a["sky"].lon_of(P)
            x0, x1 = f(res["U0"]), f(res["U1"])
            if len(branch) == 2:
                c.eq(tag + " the branch", (_vec.SIGNS[ut.sign_idx(x0)], _vec.SIGNS[ut.sign_idx(x1)]), branch)
                if P == "Ra":  # Ketu is Rāhu + 180°: Sg -> Sc
                    k = a["sky"].lon_of("Ke")
                    c.eq(tag + " Ketu's branch", (ut.sign_idx(k(res["U0"])), ut.sign_idx(k(res["U1"]))),
                         ((SIGN[branch[0]] + 6) % 12, (SIGN[branch[1]] + 6) % 12))
            else:
                sg, deg = branch[0].split()
                c.eq(tag + " the branch", (ut.sign_idx(x0), ut.sign_idx(x1), x0 - 30 * SIGN[sg] < float(deg)
                                           <= x1 - 30 * SIGN[sg]), (SIGN[sg], SIGN[sg], True))
            if scope == "bphsSplit":
                c.eq(tag + " lists the branch's keys", [k for k in must if k not in got], [])
                if not must:
                    c.eq(tag + " no node key", [k for k in got if k.split(".")[1] in ("Ra", "Ke")], [])
    c.done()


def first_change(sky, P, t0):
    """The first instant after t0 at which whether P's label is `exalted` changes: 1-day steps (a change and its return
    inside one step are passed over), then bisection to 1 ms; the instant after the change."""
    v0 = sky_label(sky, t0, P) == "exalted"
    t = t0
    while (sky_label(sky, t + 1.0, P) == "exalted") == v0:
        t += 1.0
    a, b = t, t + 1.0
    while b - a > MS_DAY:
        m = (a + b) / 2
        if (sky_label(sky, m, P) == "exalted") == v0:
            a = m
        else:
            b = m
    return b


def test_random_charts():
    """IR-BT §11 item 9: 12 seeded random unknown-time charts, each on a day when a graha's exaltation changes (the
    civil date of its first change after a random instant of 1900-2100; the grahas in turn from Mercury, so each of
    the nine is drawn and Rāhu and Ketu fall under pvr), at a random place (|lat| <= 60°) with a fixed-offset clock of
    the longitude's nearest half hour, each exaltation scope with each nodeScheme in turn and the true node on every
    third (Ketu's case among them): the day lists that graha's key, and the keys equal the direct scan's."""
    c = Checker("IR-BT §11 item 9 random charts")
    astro.init()
    rng = random.Random(61215)
    for i in range(12):
        overrides = {"jaimini.dignity.exaltationScope": SCOPES[i % 2],
                     "jaimini.dignity.nodeScheme": dg.NODE_SCHEMES[(i // 2) % 4],
                     "core.nodes.type": "true" if i % 3 == 2 else "mean"}
        P = ut.PLANET_IDS[(i + 3) % 9]
        lat, lon = rng.uniform(-60, 60), rng.uniform(-180, 180)
        off = 30.0 * round(lon / 7.5)
        place = {"lat": lat, "lon": lon, "elevation": 0.0}
        s = ut.settings(overrides)
        t = first_change(ut.ChartSky(s, lat, lon), P, rng.uniform(2415020.5, 2488069.5))
        y, m, d, _h = swe.revjul(t + off / 1440.0, swe.GREG_CAL)
        res = ut.resolve_unknown({"date": (y, m, d), "place": place, "timeMode": "fixedOffset",
                                  "fixedOffsetMinutes": off, "timeKnown": False}, s)
        a = ut.analyse(res, place)
        tag = "random %d %s %04d-%02d-%02d %s" % (i, P, y, m, d, sorted(overrides.values()))
        c.eq(tag + " the change inside the window", res["U0"] <= t < res["U1"], True)
        c.eq(tag + " lists its key", "dignity.%s.exalted" % P in check_rule(c, tag, a), True)
    c.done()
