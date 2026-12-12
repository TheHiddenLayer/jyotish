"""Oracle tests for synodic.py: the synodic cycle SU1 `synodicCycle` and the `synodic-ext` cross-check section, package
IR-SU (+O) (docs/spec/redesign/IR-SU.md, cited "SU §x").

Expected values come only from the spec delta's external vectors (SU §7: the NAO Koyomi Station conjunctions,
oppositions and moon phases, Astromitra's combustion periods, read from the spec's tables at test time; the greatest
elongations and the orb switch derived from the published PAC-NL26 rows, whose working is redone here from the printed
rows) and from test/fixtures/external/E13a.json (the PAC-NL26 and VAYA stations, SU §7.2), never from the TypeScript
engine (whose sources for this package were not read). The invariance, structure, refusal and frame tests (SU §9 items
2, 5, 6 and 8) check properties of the oracle's own output against the rules and the survey bounds of SU §2.11.

Run: python -I -m pytest oracle/tests/test_synodic.py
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

import _vec
from _vec import Checker

import swisseph as swe

import astro
import compare
import dignity as dg
import dump
import dump_settings
import synodic as SY

SPEC = _vec.read_spec(os.path.join("redesign", "IR-SU.md"))
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E13a.json"), encoding="utf-8") as _f:
    E13A = {v["id"]: v for v in json.load(_f)["vectors"]}

SEC = 1.0 / 86400.0
JST = 9.0 / 24.0
IST = 5.5 / 24.0
MEASURE = SY.MEASURE_KEY
SWITCH = {"core.combustion.orbs.Me.direct": 15, "core.combustion.orbs.Me.retrograde": 12}  # SU §7.5
ROUND6 = 5e-7  # half a unit of the sixth decimal (rows printed to 1e-6)

# SU §2.11 "Event order in every cycle" (asta and udaya aside)
ORDER = {
    "Mo": ["conj", "opposition"],
    "Ma": ["conj", "stationRetro", "opposition", "stationDirect"],
    "Ju": ["conj", "stationRetro", "opposition", "stationDirect"],
    "Sa": ["conj", "stationRetro", "opposition", "stationDirect"],
    "Me": ["conjSup", "maxElongEast", "stationRetro", "conjInf", "stationDirect", "maxElongWest"],
    "Ve": ["conjSup", "maxElongEast", "stationRetro", "conjInf", "stationDirect", "maxElongWest"],
}
# SU §2.11 survey bounds (1800-2399): cycle length (d), |e| at the stations, greatest elongation |e|
SURVEY = {
    "Me": ((104.51, 131.69), (14.55, 21.83), (17.83, 27.79)),
    "Ve": ((575.60, 591.74), (28.32, 29.22), (45.33, 47.28)),
    "Ma": ((766.37, 803.55), (129.06, 146.39), None),
    "Ju": ((395.35, 402.96), (113.89, 117.37), None),
    "Sa": ((376.32, 380.16), (108.52, 109.11), None),
    "Mo": ((29.27, 29.83), None, None),
}
SURVEY_ROUND = 0.005  # the survey prints two decimals
# SU §2.11 / §9 item 8 topocentric observers (lat, lon, elevation 0): the five of the first survey, then the three where
# the global grid found its maxima (Me 0° N 20° E, Ve 0° N 30° E, the Moon 5° N 65° W)
OBSERVERS = [(0.0, 0.0), (28.6, 77.2), (60.0, 18.95), (-45.0, -70.0), (78.2, 15.6),
             (0.0, 20.0), (0.0, 30.0), (5.0, -65.0)]
# SU §2.11 for 2020-2030: the bounds (the lane-end overshoot of Me and Ve in degrees, the Moon's conjunction offset in
# hours) and the grid's maxima, 98 % of which the worst found must reach (SU §9 item 8)
TOPO_BOUND = {"Me": 0.0007, "Ve": 0.005, "Mo": 2.0}
TOPO_GRID_MAX = {"Me": 0.00065, "Ve": 0.0045, "Mo": 1.993}
TOPO_WINDOW = {"Me": 1.0, "Ve": 2.5}  # days either side of a greatest elongation
DECADE = (swe.julday(2020, 1, 1, 0.0), swe.julday(2030, 1, 1, 0.0))  # its 63 Me and 13 Ve GEs and 123 new moons
DECADE_COUNT = {"Me": 63, "Ve": 13, "Mo": 123}


def _reset_sky():
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)  # the engine ΔT (SE's own model), not a dump case's fixed value
    astro.init()


_reset_sky()

# ---------------------------------------------------------------------------------------------
# spec tables and time helpers (UTC is taken as UT1: |UT1 − UTC| < 0.9 s, inside every tolerance here)
# ---------------------------------------------------------------------------------------------


def _section(heading):
    i = SPEC.index(heading)
    j = SPEC.find("\n### ", i + len(heading))
    return SPEC[i:] if j < 0 else SPEC[i:j]


def _tables(text):
    """Every markdown table of `text`: a list of tables, each a list of rows (cells); header and rule rows dropped."""
    out, cur = [], None
    for ln in text.splitlines():
        if not ln.startswith("|"):
            cur = None
            continue
        cells = [x.strip() for x in ln.strip().strip("|").split("|")]
        if cur is None:
            cur = []
            out.append(cur)
        elif not set("".join(cells)) <= set("-: "):
            cur.append(cells)
    return out


def num(text):
    return float(text.replace("−", "-"))


_DT = re.compile(r"^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?Z?$")


def jd_of(text, offset=0.0):
    """JD of 'YYYY-MM-DD HH:MM[:SS.s]' read on a clock `offset` days ahead of UT (JST, IST; 0 for UT and TT)."""
    y, mo, d, hh, mi, ss = _DT.match(text).groups()
    return swe.julday(int(y), int(mo), int(d), int(hh) + int(mi) / 60.0 + float(ss or 0) / 3600.0) - offset


def tt_to_ut(jd_tt):
    u = jd_tt
    for _ in range(4):
        u = jd_tt - swe.deltat(u)
    return u


def iso(jd):
    """'YYYY-MM-DD HH:MM:SS.sss' (UT, rounded to the millisecond)."""
    ms = round(jd * 86400000.0) + 43200000
    day, ms = divmod(ms, 86400000)
    y, m, d, _h = swe.revjul(float(day), swe.GREG_CAL)
    return "%04d-%02d-%02d %02d:%02d:%02d.%03d" % (y, m, d, ms // 3600000, ms // 60000 % 60, ms // 1000 % 60,
                                                    ms % 1000)


def e_geo(body, t):
    """Geocentric e(t) (SU §0.2) straight from astro.body_position, independent of synodic.py's evaluator."""
    return astro.signed_diff(astro.body_position(t, body)["lon"], astro.body_position(t, "Su")["lon"])


def near(c, label, got, exp, tol_s):
    c.close(label + " (s)", (got - exp) * 86400.0, 0.0, tol_s)


def in_window(c, label, got, printed):
    """SU §7.4: [printed − 5 s, printed + 65 s)."""
    c.eq("%s %s in [%s − 5 s, + 65 s)" % (label, iso(got), iso(printed)),
         printed - 5 * SEC <= got < printed + 65 * SEC, True)


def events_near(body, t, overrides=None):
    """The events of the cycles at t ± 1 d: together they hold every event within a day of t."""
    seen = {}
    for q in (t - 1.0, t + 1.0):
        for ev in SY.synodic_cycle(body, q, overrides)["events"]:
            seen[ev["id"]] = ev
    return sorted(seen.values(), key=lambda ev: ev["jdUt"])


def find(c, label, body, kind, t, overrides=None):
    """The one `kind` event of `body` within a day of t (a failure when there is not exactly one)."""
    got = [ev for ev in events_near(body, t, overrides) if ev["kind"] == kind and abs(ev["jdUt"] - t) < 1.0]
    c.eq("%s: one %s %s within a day of %s" % (label, body, kind, iso(t)), len(got), 1)
    return got[0] if got else None


def without_leg_at(reply):
    return {k: v for k, v in reply.items() if k != "legAt"}


# ---------------------------------------------------------------------------------------------
# SU §7.3 working: the 8-point Lagrange interpolant of the rows, its derivative and the bisection
# ---------------------------------------------------------------------------------------------


def _basis(n, j, x):
    p = 1.0
    for m in range(n):
        if m != j:
            p *= (x - m) / (j - m)
    return p


def _basis_d(n, j, x):
    tot = 0.0
    for i in range(n):
        if i == j:
            continue
        p = 1.0 / (j - i)
        for m in range(n):
            if m not in (i, j):
                p *= (x - m) / (j - m)
        tot += p
    return tot


def lag(ys, x):
    return sum(y * _basis(len(ys), j, x) for j, y in enumerate(ys))


def lag_d(ys, x):
    return sum(y * _basis_d(len(ys), j, x) for j, y in enumerate(ys))


def bisect60(f, a, b):
    """SU §7.3: bisection, 60 halvings, of a sign change of f on [a, b]."""
    fa = f(a)
    for _ in range(60):
        m = (a + b) / 2.0
        fm = f(m)
        if (fm > 0) == (fa > 0):
            a, fa = m, fm
        else:
            b = m
    return (a + b) / 2.0


def rounding_shift(ys, x, slope, r):
    """Bound on the move of a root at x when every row moves by at most r: r·Σ|ℓ_j(x)| / |slope| (days)."""
    return r * sum(abs(_basis(len(ys), j, x)) for j in range(len(ys))) / abs(slope)


def rounding_shift_d(ys, x, r):
    """The same for a root of the derivative (an extremum): r·Σ|ℓ_j'(x)| / |L''(x)|."""
    h = 1e-3
    curv = (lag_d(ys, x + h) - lag_d(ys, x - h)) / (2 * h)
    return r * sum(abs(_basis_d(len(ys), j, x)) for j in range(len(ys))) / abs(curv)


def _dms(text):
    d, m, s = text.split()
    return int(d) + int(m) / 60.0 + float(s) / 3600.0


# ---------------------------------------------------------------------------------------------
# The vectors of SU §7.1-§7.5, read from the spec's tables
# ---------------------------------------------------------------------------------------------

NAO_ROWS = _tables(_section("### 7.1 Conjunctions and oppositions"))[0]
NAO = {r[0]: jd_of(r[2], JST) for r in NAO_ROWS}  # id -> JD UT
_GE_TABLES = _tables(_section("### 7.3 Greatest elongations in longitude"))
LAMBDA_ROWS, GE_ROWS = _GE_TABLES[0], _GE_TABLES[1]
AM_ROWS = _tables(_section("### 7.4 Combustion entry and exit"))[0]
AM = {r[0]: (jd_of(r[2], IST), jd_of(r[4], IST)) for r in AM_ROWS}  # id -> (asta printed, udaya printed) JD UT
SWITCH_ROWS = _tables(_section("### 7.5 The orb switch at a station"))[0]


def _ge_ut(row):
    """A GE row's UT instant: its UT column on the TT date (UT is about 69 s before TT; none crosses midnight)."""
    return jd_of(row[2][:10] + " " + row[3])


GE = {r[0]: (_ge_ut(r), num(r[4])) for r in GE_ROWS}  # id -> (JD UT, e)


def station_ut(body, kind, date):
    """The E13A-X PAC-NL26 station of `body` of `kind` on the TT date 'YYYY-MM-DD', as JD UT."""
    station = "retrograde" if kind == "stationRetro" else "direct"
    for x in E13A["PAC-%s-2026" % body.upper()]["expected"]["events"]:
        if x["kind"] == "station" and x["station"] == station and x["tt"].startswith(date):
            return tt_to_ut(x["jdTt"])
    raise KeyError((body, kind, date))


NAO_TOL = 35  # SU §7.1: NAO prints the minute rounded (±30 s), and 5 s for the almanac's ephemeris and ΔT
STATION_TOL = {"Me": 60, "Ve": 60, "Ju": 120, "Sa": 180}  # SU §7.2 (transits §10)
GE_TOL = {"Me": 120, "Ve": 300}  # SU §7.3, seconds


# ---------------------------------------------------------------------------------------------
# SU §7.1 conjunctions and oppositions (NAO-PH, NAO-MP)
# ---------------------------------------------------------------------------------------------


def test_nao_conjunctions_oppositions():
    """SU §7.1: thirteen NAO-PH events within ±35 s; the table's UT column is JST − 9 h."""
    _reset_sky()
    c = Checker("SU §7.1 NAO-PH")
    c.eq("ids", [r[0] for r in NAO_ROWS], ["SU1-NAO-%02d" % i for i in range(1, 14)])
    for vid, event, nao, ut, _check in NAO_ROWS:
        body, kind = event.split()
        t = NAO[vid]
        c.eq("%s UT column" % vid, iso(t)[5:16], ut)
        ev = find(c, vid, body, kind, t)
        if ev:
            near(c, "%s %s %s" % (vid, body, kind), ev["jdUt"], t, NAO_TOL)
            c.close("%s e at a conjunction or opposition" % vid, abs(ev["e"]) if kind != "opposition"
                    else 180 - abs(ev["e"]), 0.0, 1e-6)
    c.done()


def test_nao_moon_phases():
    """SU §7.1 SU1-NAO-14: the 12 new moons (conj) and 13 full moons (opposition) of 2026, ±35 s."""
    _reset_sky()
    c = Checker("SU §7.1 NAO-MP")
    sec = _section("### 7.1 Conjunctions and oppositions")
    new = sec[sec.index("New:"):sec.index("Full:")]
    full = sec[sec.index("Full:"):sec.index("Tolerance ±35 s; the check")]
    stamp = re.compile(r"(\d\d)-(\d\d) (\d\d):(\d\d)")
    phases = [("conj", m) for m in stamp.findall(new)] + [("opposition", m) for m in stamp.findall(full)]
    c.eq("12 new and 13 full", (len(stamp.findall(new)), len(stamp.findall(full))), (12, 13))
    for kind, (mo, d, hh, mi) in phases:
        t = jd_of("2026-%s-%s %s:%s" % (mo, d, hh, mi), JST)
        ev = find(c, "NAO-14", "Mo", kind, t)
        if ev:
            near(c, "NAO-14 Mo %s 2026-%s-%s %s:%s JST" % (kind, mo, d, hh, mi), ev["jdUt"], t, NAO_TOL)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.2 stations (E13A-X: PAC-NL26 and VAYA)
# ---------------------------------------------------------------------------------------------


def test_stations_e13a():
    """SU §7.2: the twelve PAC-NL26 stations of 2026 as SU1 stationRetro / stationDirect events, with the transits §10
    tolerances and the station longitude ±0.0005°; the VAYA Saturn stations ±3 min. The fixture's instants are the ones
    SU §7.2 prints."""
    _reset_sky()
    c = Checker("SU §7.2 stations")
    para = _section("### 7.2 Stations")
    printed = sorted(re.findall(r"\b[RD]\s+(\d\d-\d\dT\d\d:\d\d:\d\d\.\d)", para))
    seen = []
    for body in ("Me", "Ve", "Ju", "Sa"):
        v = E13A["PAC-%s-2026" % body.upper()]
        tol = v["tolerance"]["events"][body]
        c.eq("%s tolerance is SU §7.2's" % body, tol["stationSeconds"], STATION_TOL[body])
        for x in [x for x in v["expected"]["events"] if x["kind"] == "station"]:
            seen.append(x["tt"][5:])
            kind = "stationRetro" if x["station"] == "retrograde" else "stationDirect"
            t = tt_to_ut(x["jdTt"])
            ev = find(c, "PAC " + x["tt"], body, kind, t)
            if ev:
                near(c, "PAC %s %s %s TT" % (body, kind, x["tt"]), ev["jdUt"], t, tol["stationSeconds"])
                c.close("PAC %s %s lon" % (body, x["tt"]), ev["lon"], x["lon"], tol["stationLonDeg"], angle=True)
    c.eq("the fixture's stations are the twelve SU §7.2 prints", sorted(seen), printed)
    vaya = E13A["VAYA-SA-STATION"]
    c.eq("VAYA tolerance", vaya["tolerance"]["minutes"], 3)
    for x in vaya["expected"]["events"]:
        kind = "stationRetro" if x["station"] == "retrograde" else "stationDirect"
        t = jd_of(x["utc"])
        ev = find(c, "VAYA " + x["utc"], "Sa", kind, t)
        if ev:
            near(c, "VAYA Sa %s %s" % (kind, x["utc"]), ev["jdUt"], t, 180)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.3 greatest elongations in longitude (derived from PAC-NL26)
# ---------------------------------------------------------------------------------------------


def _ge_rows(row):
    """(first row's 0h TT JD, the eight e_k, rounding of each e_k) of a GE row: its own cell, or the λ table ('above')."""
    if row[5] == "above":
        ys = [astro.signed_diff(_dms(r[1]), _dms(r[2])) for r in LAMBDA_ROWS]
        return jd_of("2026-" + LAMBDA_ROWS[0][0] + " 00:00"), ys, 1e-9
    m = re.match(r"^(?:(\d{4})-)?(\d\d)-(\d\d) … [\d-]+: (.*)$", row[5])
    year = m.group(1) or row[2][:4]
    return jd_of("%s-%s-%s 00:00" % (year, m.group(2), m.group(3))), [num(x) for x in m.group(4).split(",")], ROUND6


def test_greatest_elongation_working():
    """SU §7.3 working redone from the printed rows: the 8-point Lagrange interpolant through rows k0−3 … k0+4, the root
    of its derivative in [k0−1, k0+1] by 60 halvings, and its value. From the λ rows (GE-01) it reproduces the table to
    its printed digits; from the printed six-decimal e_k rows (GE-02 … GE-08), to within the rounding bound of those
    rows. The UT column is TT − ΔT (SE)."""
    c = Checker("SU §7.3 GE working")
    for r in LAMBDA_ROWS:
        c.close("λ row %s e_k" % r[0], astro.signed_diff(_dms(r[1]), _dms(r[2])), num(r[3]), ROUND6 + 1e-12)
    c.eq("eight GE rows", [r[0] for r in GE_ROWS], ["SU1-GE-%02d" % i for i in range(1, 9)])
    for row in GE_ROWS:
        t0, ys, r = _ge_rows(row)
        c.eq("%s eight rows" % row[0], len(ys), 8)
        x = bisect60(lambda z: lag_d(ys, z), 2.0, 4.0)
        tt = jd_of(row[2])
        dt = rounding_shift_d(ys, x, r) * 86400.0
        near(c, "%s instant (rounding bound %.2f s)" % (row[0], dt), t0 + x, tt, dt + 0.05 + 1e-3)
        e_bound = r * sum(abs(_basis(8, j, x)) for j in range(8)) + ROUND6 + 1e-12
        c.close("%s value" % row[0], lag(ys, x), num(row[4]), e_bound)
        near(c, "%s UT = TT − ΔT" % row[0], _ge_ut(row), tt_to_ut(tt), 0.05 + 0.02)
    c.done()


def test_greatest_elongations():
    """SU §7.3: SU1's maxElongEast / maxElongWest within ±120 s (Me) or ±300 s (Ve) and e ±3e-5° of the derived
    vectors."""
    _reset_sky()
    c = Checker("SU §7.3 GE")
    for vid, (t, e) in GE.items():
        row = next(r for r in GE_ROWS if r[0] == vid)
        body, kind = row[1].split()
        ev = find(c, vid, body, kind, t)
        if ev:
            near(c, "%s %s %s" % (vid, body, kind), ev["jdUt"], t, GE_TOL[body])
            c.close("%s e" % vid, ev["e"], e, 3e-5)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.4 combustion entry and exit (AM-COMB)
# ---------------------------------------------------------------------------------------------


def test_am_comb():
    """SU §7.4: each asta and udaya in [printed − 5 s, printed + 65 s) IST, with |e| equal to the row's orb (the orb of
    the motion, SU §2.4 item 1) within 1e-6°."""
    _reset_sky()
    c = Checker("SU §7.4 AM-COMB")
    c.eq("ids", [r[0] for r in AM_ROWS], ["SU1-AM-%02d" % i for i in range(1, 13)])
    for vid, graha, asta, _ca, udaya, _cu, orb in AM_ROWS:
        o = num(orb.split()[0])
        for kind, printed in (("asta", AM[vid][0]), ("udaya", AM[vid][1])):
            ev = find(c, vid, graha, kind, printed)
            if ev:
                in_window(c, "%s %s %s" % (vid, graha, kind), ev["jdUt"], printed)
                c.close("%s %s |e| = orb %s" % (vid, kind, orb), abs(ev["e"]), o, 1e-6)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.5 the orb switch at a station (derived)
# ---------------------------------------------------------------------------------------------


def test_orb_switch_working():
    """SU §7.5 working redone from the printed e_k rows 02-22 … 03-01: the crossings of 15 and 12 and e at the E13A-X
    station, within the rounding bound of the six-decimal rows."""
    c = Checker("SU §7.5 working")
    para = _section("### 7.5 The orb switch at a station")
    ys = [num(x) for x in re.search(r"e_k = ([^(]*) \(from", para).group(1).replace("\n", " ").split(",")]
    c.eq("eight rows", len(ys), 8)
    t0 = jd_of("2026-02-22 00:00")
    rows = {r[0]: r for r in SWITCH_ROWS}
    for vid, level, lo in (("SU1-SWITCH-1", 15.0, 4.0), ("SU1-SWITCH-3", 12.0, 6.0)):
        x = bisect60(lambda z, v=level: lag(ys, z) - v, lo, lo + 1.0)
        dt = rounding_shift(ys, x, lag_d(ys, x), ROUND6) * 86400.0
        near(c, "%s crossing of %g (rounding bound %.2f s)" % (vid, level, dt), t0 + x, jd_of(rows[vid][2]),
             dt + 0.05 + 1e-3)
    station = next(x for x in E13A["PAC-ME-2026"]["expected"]["events"] if x["tt"].startswith("2026-02-26"))
    c.eq("SWITCH-2 TT is the E13A-X station", rows["SU1-SWITCH-2"][2], station["tt"].replace("T", " "))
    x = station["jdTt"] - t0
    e_bound = ROUND6 * sum(abs(_basis(8, j, x)) for j in range(8)) + ROUND6
    c.close("SWITCH-2 e at the station", lag(ys, x), num(rows["SU1-SWITCH-2"][4]), e_bound)
    for vid in rows:
        near(c, "%s UT = TT − ΔT" % vid, jd_of(rows[vid][2][:10] + " " + rows[vid][3]), tt_to_ut(jd_of(rows[vid][2])),
             0.07)
    c.done()


def test_orb_switch():
    """SU §7.5 with Mercury's orbs {direct 15, retrograde 12}: asta at SWITCH-1 (±10 s, e = +15); the stationRetro and
    an udaya at the same instant, in that order (±60 s, e ±0.0005°); asta at SWITCH-3 in AM-07's window; the asta arcs
    [SWITCH-1, station) and [SWITCH-3, AM-07 udaya). With the default orbs only SWITCH-3 and the second arc exist."""
    _reset_sky()
    c = Checker("SU §7.5 orb switch")
    rows = {r[0]: r for r in SWITCH_ROWS}
    t1 = jd_of(rows["SU1-SWITCH-1"][2][:10] + " " + rows["SU1-SWITCH-1"][3])
    t2 = jd_of(rows["SU1-SWITCH-2"][2][:10] + " " + rows["SU1-SWITCH-2"][3])
    am07 = AM["SU1-AM-07"]
    cyc = SY.synodic_cycle("Me", jd_of("2026-03-01 00:00"), SWITCH)
    ev = cyc["events"]
    asta1 = [x for x in ev if x["kind"] == "asta" and abs(x["jdUt"] - t1) < 0.5]
    c.eq("one asta at SWITCH-1", len(asta1), 1)
    if asta1:
        near(c, "SWITCH-1 asta", asta1[0]["jdUt"], t1, 10)
        c.close("SWITCH-1 e", asta1[0]["e"], 15.0, 1e-6)
    i = next((k for k, x in enumerate(ev) if x["kind"] == "stationRetro"), None)
    c.eq("stationRetro then udaya at the same instant", (ev[i + 1]["kind"], ev[i + 1]["jdUt"] == ev[i]["jdUt"]),
         ("udaya", True))
    near(c, "SWITCH-2 station", ev[i]["jdUt"], t2, 60)
    c.close("SWITCH-2 e", ev[i]["e"], num(rows["SU1-SWITCH-2"][4]), 0.0005)
    c.eq("the switch's e is the station's (one value e(s))", ev[i + 1]["e"], ev[i]["e"])
    asta3 = [x for x in ev if x["kind"] == "asta" and abs(x["jdUt"] - am07[0]) < 0.5]
    c.eq("one asta at SWITCH-3", len(asta3), 1)
    if asta3:
        in_window(c, "SWITCH-3 asta (AM-07)", asta3[0]["jdUt"], am07[0])
        c.close("SWITCH-3 e", asta3[0]["e"], 12.0, 1e-6)
    arcs = [a for a in cyc["arcs"] if a["kind"] == "asta"]
    two = [a for a in arcs if t1 - 0.5 < a["t0"] < am07[0] + 0.5]
    c.eq("two asta arcs around the station", len(two), 2)
    if len(two) == 2 and asta1 and asta3:
        c.eq("first arc [SWITCH-1 asta, station)", (two[0]["t0"], two[0]["t1"]), (asta1[0]["jdUt"], ev[i]["jdUt"]))
        c.eq("second arc starts at SWITCH-3", two[1]["t0"], asta3[0]["jdUt"])
        in_window(c, "second arc ends at AM-07 udaya", two[1]["t1"], am07[1])
    default = SY.synodic_cycle("Me", jd_of("2026-03-01 00:00"))
    dev = default["events"]
    c.eq("default orbs: no asta at SWITCH-1", [x for x in dev if x["kind"] == "asta" and abs(x["jdUt"] - t1) < 0.5],
         [])
    st = next(x for x in dev if x["kind"] == "stationRetro")
    c.eq("default orbs: no switch at the station (14.888 ≥ 14)",
         [x["kind"] for x in dev if x["jdUt"] == st["jdUt"]], ["stationRetro"])
    c.eq("default orbs: the SWITCH-3 asta and its arc", [a["t0"] for a in default["arcs"] if a["kind"] == "asta"
                                                          and abs(a["t0"] - am07[0]) < 0.5],
         [x["jdUt"] for x in dev if x["kind"] == "asta" and abs(x["jdUt"] - am07[0]) < 0.5])
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.6 whole cycles; §2.10 worked example
# ---------------------------------------------------------------------------------------------


def _expect(c, label, ev, kind, spec):
    """ev has `kind` and its instant meets spec: ('abs', t, seconds) or ('window', printed) (SU §7.4)."""
    if ev is None:
        c.eq("%s: %s present" % (label, kind), None, kind)
        return
    c.eq("%s kind" % label, ev["kind"], kind)
    if spec[0] == "abs":
        near(c, "%s %s" % (label, kind), ev["jdUt"], spec[1], spec[2])
    else:
        in_window(c, "%s %s" % (label, kind), ev["jdUt"], spec[1])


def _expect_list(c, label, events, expected):
    c.eq("%s kinds" % label, [ev["kind"] for ev in events[:len(expected)]], [k for k, _s in expected])
    for i, (kind, spec) in enumerate(expected):
        _expect(c, "%s #%d" % (label, i), events[i] if i < len(events) else None, kind, spec)


def test_mercury_cycle_2026a():
    """SU §7.6 SU1-ME-2026A (the §2.10 example): the same reply at three instants with legAt far, near, far; ten events
    in order with their ids and sources; the sweeps; the four arcs with their clip flags."""
    _reset_sky()
    c = Checker("SU §7.6 ME-2026A")
    replies = [SY.synodic_cycle("Me", jd_of(t)) for t in ("2026-01-21 16:00", "2026-03-01 00:00", "2026-05-14 14:00")]
    c.eq("legAt", [r["legAt"] for r in replies], ["far", "near", "far"])
    c.eq("one reply", [without_leg_at(r) == without_leg_at(replies[0]) for r in replies], [True] * 3)
    cyc = replies[0]
    near(c, "start NAO-01", cyc["start"], NAO["SU1-NAO-01"], NAO_TOL)
    near(c, "end NAO-03", cyc["end"], NAO["SU1-NAO-03"], NAO_TOL)
    expected = [
        ("conjSup", ("abs", NAO["SU1-NAO-01"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-06"][1])),
        ("maxElongEast", ("abs", GE["SU1-GE-01"][0], 120)),
        ("stationRetro", ("abs", station_ut("Me", "stationRetro", "2026-02-26"), 60)),
        ("asta", ("window", AM["SU1-AM-07"][0])),
        ("conjInf", ("abs", NAO["SU1-NAO-02"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-07"][1])),
        ("stationDirect", ("abs", station_ut("Me", "stationDirect", "2026-03-20"), 60)),
        ("maxElongWest", ("abs", GE["SU1-GE-02"][0], 120)),
        ("asta", ("window", AM["SU1-AM-08"][0])),
    ]
    c.eq("ten events", len(cyc["events"]), 10)
    _expect_list(c, "ME-2026A", cyc["events"], expected)
    c.eq("ids", [ev["id"] for ev in cyc["events"]], [
        "Me.2461062.conjSup.0", "Me.2461062.udaya.0", "Me.2461062.maxElongEast.0", "Me.2461062.stationRetro.0",
        "Me.2461062.asta.0", "Me.2461062.conjInf.0", "Me.2461062.udaya.1", "Me.2461062.stationDirect.0",
        "Me.2461062.maxElongWest.0", "Me.2461062.asta.1"])
    ge1, ge2 = GE["SU1-GE-01"][1], GE["SU1-GE-02"][1]
    c.eq("legs", [(lg["leg"], lg["sense"]) for lg in cyc["legs"]], [("far", "east"), ("near", "west"), ("far", "east")])
    for lg, want in zip(cyc["legs"], (ge1, ge2 - ge1, -ge2)):
        c.close("sweep %s %s" % (lg["leg"], lg["sense"]), lg["sweep"], want, 1e-4)
    ev = {x["id"]: x["jdUt"] for x in cyc["events"]}
    c.eq("arcs", [(a["kind"], a["t0"], a["t1"], a["clipStart"], a["clipEnd"]) for a in cyc["arcs"]], [
        ("asta", cyc["start"], ev["Me.2461062.udaya.0"], True, False),
        ("vakra", ev["Me.2461062.stationRetro.0"], ev["Me.2461062.stationDirect.0"], False, False),
        ("asta", ev["Me.2461062.asta.0"], ev["Me.2461062.udaya.1"], False, False),
        ("asta", ev["Me.2461062.asta.1"], cyc["end"], False, True)])
    src = re.search(r"The constant `'(.*?)'`", _section("### 2.8 `source`"), re.S).group(1).replace("\n", " ")
    c.eq("source (SU §2.8)", cyc["source"], src)
    c.done()


def test_venus_cycle_2026():
    """SU §7.6 SU1-VE-2026: the prefix of the Venus cycle starting at NAO-07 and its first arc."""
    _reset_sky()
    c = Checker("SU §7.6 VE-2026")
    cyc = SY.synodic_cycle("Ve", NAO["SU1-NAO-07"] + 1.0)
    near(c, "start NAO-07", cyc["start"], NAO["SU1-NAO-07"], NAO_TOL)
    _expect_list(c, "VE-2026", cyc["events"], [
        ("conjSup", ("abs", NAO["SU1-NAO-07"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-02"][1])),
        ("maxElongEast", ("abs", GE["SU1-GE-07"][0], 300)),
        ("stationRetro", ("abs", station_ut("Ve", "stationRetro", "2026-10-03"), 60)),
        ("asta", ("window", AM["SU1-AM-03"][0])),
        ("conjInf", ("abs", NAO["SU1-NAO-08"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-03"][1])),
        ("stationDirect", ("abs", station_ut("Ve", "stationDirect", "2026-11-14"), 60)),
        ("maxElongWest", ("abs", GE["SU1-GE-08"][0], 300)),
    ])
    a = cyc["arcs"][0]
    c.eq("first arc asta [start, AM-02 udaya) clipStart", (a["kind"], a["t0"], a["clipStart"], a["clipEnd"]),
         ("asta", cyc["start"], True, False))
    in_window(c, "first arc ends at AM-02 udaya", a["t1"], AM["SU1-AM-02"][1])
    c.done()


def test_moon_cycle_2026_11():
    """SU §7.6 SU1-MO-2026-11: the lunation from the new moon of 2026-11-09 (NAO-MP and the derived combustion
    instants)."""
    _reset_sky()
    c = Checker("SU §7.6 MO-2026-11")
    cyc = SY.synodic_cycle("Mo", jd_of("2026-11-20 00:00"))
    near(c, "start (NAO 16:02 JST)", cyc["start"], jd_of("2026-11-09 16:02", JST), NAO_TOL)
    near(c, "end (NAO 09:52 JST)", cyc["end"], jd_of("2026-12-09 09:52", JST), NAO_TOL)
    c.eq("four events", len(cyc["events"]), 4)
    _expect_list(c, "MO-2026-11", cyc["events"], [
        ("conj", ("abs", jd_of("2026-11-09 16:02", JST), NAO_TOL)),
        ("udaya", ("abs", jd_of("2026-11-10 08:30:37.2"), 10)),
        ("opposition", ("abs", jd_of("2026-11-24 23:54", JST), NAO_TOL)),
        ("asta", ("abs", jd_of("2026-12-07 22:43:03.5"), 10)),
    ])
    c.close("udaya e = +12", cyc["events"][1]["e"], 12.0, 1e-6)
    c.close("asta e = −12", cyc["events"][3]["e"], -12.0, 1e-6)
    c.eq("one leg", [(lg["leg"], lg["sense"]) for lg in cyc["legs"]], [(None, "east")])
    c.close("sweep 360", cyc["legs"][0]["sweep"], 360.0, 1e-6)
    c.eq("e(start), e(end) within 1.7e-7° of 0", [abs(cyc["legs"][0]["e0"]) < 1.7e-7, abs(cyc["legs"][0]["e1"]) < 1.7e-7],
         [True, True])
    ev = cyc["events"]
    c.eq("arcs", [(a["kind"], a["t0"], a["t1"], a["clipStart"], a["clipEnd"]) for a in cyc["arcs"]],
         [("asta", cyc["start"], ev[1]["jdUt"], True, False), ("asta", ev[3]["jdUt"], cyc["end"], False, True)])
    c.eq("legAt", cyc["legAt"], None)
    c.done()


def test_outer_cycles_2026():
    """SU §7.6 SU1-JU-2026, SU1-SA-2026, SU1-MA-2026: event order, the cycles' shared boundaries, the clipped arcs; one
    leg, null, sense west."""
    _reset_sky()
    c = Checker("SU §7.6 JU/SA/MA-2026")
    ju = SY.synodic_cycle("Ju", jd_of("2026-03-01 00:00"))
    near(c, "JU end NAO-11", ju["end"], NAO["SU1-NAO-11"], NAO_TOL)
    _expect_list(c, "JU-2026 from 2026-01-01", [x for x in ju["events"] if x["jdUt"] >= jd_of("2026-01-01 00:00")], [
        ("opposition", ("abs", NAO["SU1-NAO-10"], NAO_TOL)),
        ("stationDirect", ("abs", station_ut("Ju", "stationDirect", "2026-03-11"), 120)),
        ("asta", ("window", AM["SU1-AM-01"][0])),
    ])
    last = ju["arcs"][-1]
    c.eq("JU last arc asta [AM-01 asta, end) clipEnd", (last["kind"], last["t1"], last["clipEnd"]),
         ("asta", ju["end"], True))
    in_window(c, "JU last arc starts at AM-01 asta", last["t0"], AM["SU1-AM-01"][0])
    sa = SY.synodic_cycle("Sa", NAO["SU1-NAO-12"] + 1.0)
    _expect_list(c, "SA-2026", sa["events"], [
        ("conj", ("abs", NAO["SU1-NAO-12"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-04"][1])),
        ("stationRetro", ("abs", station_ut("Sa", "stationRetro", "2026-07-26"), 180)),
        ("opposition", ("abs", NAO["SU1-NAO-13"], NAO_TOL)),
        ("stationDirect", ("abs", station_ut("Sa", "stationDirect", "2026-12-11"), 180)),
    ])
    sa0 = SY.synodic_cycle("Sa", NAO["SU1-NAO-12"] - 1.0)
    c.eq("SA cycle before ends where SA-2026 starts", sa0["end"], sa["start"])
    _expect(c, "SA cycle before, last event", sa0["events"][-1], "asta", ("window", AM["SU1-AM-04"][0]))
    ma = SY.synodic_cycle("Ma", NAO["SU1-NAO-09"] + 1.0)
    near(c, "MA start NAO-09", ma["start"], NAO["SU1-NAO-09"], NAO_TOL)
    _expect(c, "MA second event", ma["events"][1], "udaya", ("window", AM["SU1-AM-05"][1]))
    ma0 = SY.synodic_cycle("Ma", NAO["SU1-NAO-09"] - 1.0)
    c.eq("MA cycle before ends where MA-2026 starts", ma0["end"], ma["start"])
    _expect(c, "MA cycle before, last event", ma0["events"][-1], "asta", ("window", AM["SU1-AM-05"][0]))
    last = ma0["arcs"][-1]
    c.eq("MA cycle before, last arc asta [AM-05 asta, end) clipEnd",
         (last["kind"], last["t0"], last["t1"], last["clipEnd"]), ("asta", ma0["events"][-1]["jdUt"], ma0["end"], True))
    for name, cyc in (("JU", ju), ("SA", sa), ("MA", ma)):
        c.eq("%s one leg null west, legAt null" % name, ([(lg["leg"], lg["sense"]) for lg in cyc["legs"]],
                                                          cyc["legAt"]), ([(None, "west")], None))
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.7 contrasts (asserted: false; the stated differences are asserted instead)
# ---------------------------------------------------------------------------------------------

# NAO-PH angular greatest elongations: (the SU §7.3 vector SU1's side is, NAO date and hour JST, NAO value °′)
ANGULAR = [
    ("SU1-GE-01", "2026-02-20 03", (18, 7)),
    ("SU1-GE-02", "2026-04-04 07", (27, 49)),
    ("SU1-GE-03", "2026-06-16 05", (24, 31)),
    ("SU1-GE-04", "2026-08-02 17", (19, 28)),
    ("SU1-GE-05", "2026-10-12 19", (25, 10)),
    ("SU1-GE-06", "2026-11-21 08", (19, 37)),
    ("SU1-GE-07", "2026-08-15 15", (45, 53)),
]


def test_contrasts():
    """SU §7.7 (asserted: false): SU1 follows none of these definitions, by the stated differences. SU1's side of each
    is the §7.2 or §7.3 vector the record names, found with that vector's tolerance.
    - NAO-PH angular greatest elongations: SU1's (SU1-GE-01 … 07, ±120 s Me, ±300 s Ve) lie in another hour than NAO's,
      within 9 h of it, and the angular value is never below SU1's |e| in longitude.
    - NAO-PH stations in right ascension (Me 02-26 01:46 JST, Sa 07-28 08:09 JST): SU1's sidereal-longitude stations
      (SU1-ST-PAC, E13A-X's, ±60 s Me, ±180 s Sa) lie hours away.
    - DRIK-ASTA observed Śukra asta/udaya: only the published instants are expected values. At each, |e| is more than
      1° inside Venus's orb of the motion (8° R or 10°) and no SU1 asta or udaya lies within a day; SU1's asta span
      contains each of Drik's two spans, and the 2025-12 to 2026-02 one is SU1-AM-02's. §7.7's |e| values at Drik's
      instants (5.6°, 0.05°, 6.4°, 6.2°) are checks and are not asserted."""
    _reset_sky()
    c = Checker("SU §7.7 contrasts")
    for vid, nao_hour, (d, m) in ANGULAR:
        body, kind = next(r for r in GE_ROWS if r[0] == vid)[1].split()
        ev = find(c, "angular GE " + vid, body, kind, GE[vid][0])
        if not ev:
            continue
        near(c, "%s %s %s" % (vid, body, kind), ev["jdUt"], GE[vid][0], GE_TOL[body])
        nao = jd_of(nao_hour + ":30", JST)  # the middle of NAO's printed hour
        c.eq("%s %s %s JST: another hour, within 9 h" % (body, kind, nao_hour),
             0.5 / 24 < abs(ev["jdUt"] - nao) < 9.0 / 24, True)
        c.eq("%s %s NAO %d°%02d′ ≥ SU1 |e| − ½′" % (body, kind, d, m), d + m / 60.0 >= abs(ev["e"]) - 0.5 / 60, True)
    for body, nao, date in (("Me", "2026-02-26 01:46", "2026-02-26"), ("Sa", "2026-07-28 08:09", "2026-07-26")):
        ev = find(c, "RA station", body, "stationRetro", station_ut(body, "stationRetro", date))
        if ev:
            near(c, "SU1-ST-PAC %s stationRetro" % body, ev["jdUt"], station_ut(body, "stationRetro", date),
                 STATION_TOL[body])
            c.eq("%s RA station %s JST is hours from SU1's (%s UT)" % (body, nao, iso(ev["jdUt"])),
                 abs(ev["jdUt"] - jd_of(nao, JST)) > 6 / 24.0, True)
    # DRIK-ASTA's two Śukra spans (asta, udaya; IST), Venus's orb of the motion there (R in March 2025) and the AM-COMB
    # row whose span SU1's equals (SU §7.7)
    drik = [("2025-03-19 19:00", "2025-03-23 05:52", 8.0, None),
            ("2025-12-11 06:35", "2026-02-01 18:27", 10.0, "SU1-AM-02")]
    for asta, udaya, orb, am in drik:
        ta, tu = jd_of(asta, IST), jd_of(udaya, IST)
        for stamp, t in ((asta, ta), (udaya, tu)):
            c.eq("DRIK %s IST inside the %g° orb by > 1°" % (stamp, orb), abs(e_geo("Ve", t)) < orb - 1.0, True)
            near_ev = [x for x in events_near("Ve", t) if x["kind"] in ("asta", "udaya") and abs(x["jdUt"] - t) < 1.0]
            c.eq("DRIK %s IST: no SU1 asta or udaya within a day" % stamp, near_ev, [])
        # SU1's asta span contains Drik's: the last SU1 flip at or before Drik's asta is an asta, and the next flip
        # (no udaya in between) is an udaya after Drik's udaya
        flips = [x for cy in _cycles("Ve", ta - 60.0, tu + 60.0) for x in cy["events"]
                 if x["kind"] in ("asta", "udaya")]
        prior = [x for x in flips if x["jdUt"] <= ta]
        after = [x for x in flips if x["jdUt"] > ta]
        c.eq("DRIK %s IST: the last SU1 flip before it" % asta, prior[-1]["kind"] if prior else None, "asta")
        c.eq("DRIK %s IST: the next SU1 flip" % asta, after[0]["kind"] if after else None, "udaya")
        if prior and after:
            c.eq("DRIK %s IST: SU1's udaya %s is after Drik's" % (udaya, iso(after[0]["jdUt"])), after[0]["jdUt"] > tu,
                 True)
            if am:
                in_window(c, "DRIK %s span: SU1's asta is %s's" % (asta[:7], am), prior[-1]["jdUt"], AM[am][0])
                in_window(c, "DRIK %s span: SU1's udaya is %s's" % (asta[:7], am), after[0]["jdUt"], AM[am][1])
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §7.8 / §4 the birth-day window (S16's rule applied to SU1's replies)
# ---------------------------------------------------------------------------------------------


def _window_changes(body, u0, u1, overrides=None):
    """SU §4 items 1-3: (replies, the C and R change events with U0 < t < U1)."""
    a = SY.synodic_cycle(body, u0, overrides)
    replies = [a]
    if a["end"] < u1:
        replies.append(SY.synodic_cycle(body, u1, overrides))
    kinds = ("stationRetro", "stationDirect", "asta", "udaya")
    return replies, [ev for r in replies for ev in r["events"] if ev["kind"] in kinds and u0 < ev["jdUt"] < u1]


def test_birth_day_window():
    """SU §7.8: SU1-UT-1 (Mercury, 2026-02-26 IST: one request, the station the one change; with the §7.5 orbs also
    asta and udaya) and SU1-UT-2 (the Moon, 2026-12-09 IST: two requests, B.start = A.end, no change in the day)."""
    _reset_sky()
    c = Checker("SU §7.8 birth-day window")
    u0, u1 = jd_of("2026-02-26 00:00", IST), jd_of("2026-02-27 00:00", IST)
    replies, ch = _window_changes("Me", u0, u1)
    c.eq("UT-1 one request", len(replies), 1)
    c.eq("UT-1 one change: stationRetro", [x["kind"] for x in ch], ["stationRetro"])
    if ch:
        near(c, "UT-1 station", ch[0]["jdUt"], station_ut("Me", "stationRetro", "2026-02-26"), 60)
    # e falls all day (SU §7.8: +15.3817 at U0, +14.888 at the station, +14.3786 at U1), above the direct orb 14 before
    # the station and the retrograde orb 12 after it, so C is false all day
    c.eq("UT-1 C false all day", (e_geo("Me", u0) >= 14, e_geo("Me", u1) >= 12), (True, True))
    replies, ch = _window_changes("Me", u0, u1, SWITCH)
    rows = {r[0]: r for r in SWITCH_ROWS}
    c.eq("UT-1 switch orbs: asta, stationRetro, udaya", [x["kind"] for x in ch], ["asta", "stationRetro", "udaya"])
    if len(ch) == 3:
        near(c, "UT-1 asta 04:06:10 UT", ch[0]["jdUt"], jd_of("2026-02-26 " + rows["SU1-SWITCH-1"][3]), 10)
        c.eq("UT-1 udaya at the station", ch[2]["jdUt"], ch[1]["jdUt"])
    u0, u1 = jd_of("2026-12-09 00:00", IST), jd_of("2026-12-10 00:00", IST)
    c.eq("UT-2 C combust all day (|e| < 12 at both ends, no flip)", (abs(e_geo("Mo", u0)) < 12, abs(e_geo("Mo", u1)) < 12),
         (True, True))
    replies, ch = _window_changes("Mo", u0, u1)
    c.eq("UT-2 two requests", len(replies), 2)
    if len(replies) == 2:
        a, b = replies
        near(c, "UT-2 A.end new moon (NAO 09:52 JST)", a["end"], jd_of("2026-12-09 09:52", JST), NAO_TOL)
        c.eq("UT-2 B.start = A.end", b["start"], a["end"])
        c.eq("UT-2 ids never collide", set(x["id"] for x in a["events"]) & set(x["id"] for x in b["events"]), set())
        near(c, "UT-2 A's last asta (derived)", a["events"][-1]["jdUt"], jd_of("2026-12-07 22:43:03.5"), 10)
        first_udaya = next(x for x in b["events"] if x["kind"] == "udaya")
        c.eq("UT-2 B's first udaya after U1", first_udaya["jdUt"] > u1, True)
    c.eq("UT-2 no change in the day", ch, [])
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §9 item 2 invariance; §2.3 requests at a conjunction
# ---------------------------------------------------------------------------------------------


def test_invariance():
    """SU §9 item 2: for each body, the replies at 40 random instants of one cycle are deep-equal except legAt, and
    legAt is the leg holding the instant (SU §2.6)."""
    _reset_sky()
    c = Checker("SU §9.2 invariance")
    rnd = random.Random(2026)
    for body in SY.BODIES:
        ref = SY.synodic_cycle(body, jd_of("2026-06-01 00:00"))
        base = without_leg_at(ref)
        for _ in range(40):
            t = rnd.uniform(ref["start"], ref["end"])
            got = SY.synodic_cycle(body, t)
            c.eq("%s at %s: the same reply" % (body, iso(t)), without_leg_at(got) == base, True)
            c.eq("%s at %s: legAt" % (body, iso(t)), got["legAt"],
                 next(lg["leg"] for lg in ref["legs"] if lg["t0"] <= t < lg["t1"]))
    c.done()


def test_requests_at_conjunctions():
    """SU §2.3: a request exactly at a conjunction gets the cycle that begins there (half-open); the instant just
    before it gets the previous cycle, which ends there bit for bit."""
    _reset_sky()
    c = Checker("SU §2.3 half-open")
    for body in SY.BODIES:
        cyc = SY.synodic_cycle(body, jd_of("2026-06-01 00:00"))
        at = SY.synodic_cycle(body, cyc["start"])
        c.eq("%s at start: the same cycle" % body, without_leg_at(at) == without_leg_at(cyc), True)
        before = SY.synodic_cycle(body, math.nextafter(cyc["start"], -math.inf))
        c.eq("%s just before start: the previous cycle ends at start" % body, before["end"], cyc["start"])
        nxt = SY.synodic_cycle(body, cyc["end"])
        c.eq("%s at end: the next cycle starts at end" % body, nxt["start"], cyc["end"])
        c.eq("%s the closing conjunction is absent" % body, [x for x in cyc["events"] if x["jdUt"] >= cyc["end"]], [])
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §9 item 5 structure (2020-2030, every cycle of every body)
# ---------------------------------------------------------------------------------------------


def _cycles(body, t0, t1, overrides=None, place=None):
    """The consecutive cycles of `body` from the one holding t0 to the one holding t1, each asked at the previous end."""
    out = [SY.synodic_cycle(body, t0, overrides, place)]
    while out[-1]["end"] <= t1:
        out.append(SY.synodic_cycle(body, out[-1]["end"], overrides, place))
    return out


def _retro_at(cyc, t):
    """The motion of the piece a flip at t was found on: retrograde inside (t0, t1] of a vakra arc."""
    return any(a["t0"] < t <= a["t1"] for a in cyc["arcs"] if a["kind"] == "vakra")


def _within(c, label, value, bounds):
    c.eq("%s %.4f in [%g, %g]" % (label, value, bounds[0], bounds[1]),
         bounds[0] - SURVEY_ROUND <= value <= bounds[1] + SURVEY_ROUND, True)


def test_structure_2020_2030():
    """SU §9 item 5 and the SU §2.11 survey, on every cycle of 2020-2030 (default settings): the per-body kinds and order;
    start ≤ every event < end; ids unique and formed from K; legs tile [start, end) bit for bit; each Me/Ve arc inside
    one leg; asta and udaya alternate from C(start); |e| = orb within 1e-6° at asta and udaya; vakra arcs from a
    stationRetro to the next stationDirect, inside the near leg (Me, Ve) or around the opposition (Ma, Ju, Sa); no orb
    switch and no cut with the default orbs; lengths and |e| within the survey's ranges."""
    _reset_sky()
    c = Checker("SU §9.5 structure")
    s = SY.settings()
    ids = set()
    for body in SY.BODIES:
        orbs = dg.combustion_orbs(body, {k: s[k] for k in dg.GRAHA_DEFAULTS})
        cycles = _cycles(body, jd_of("2020-01-01 00:00"), jd_of("2030-12-31 00:00"))
        for prev, cyc in zip(cycles, cycles[1:]):
            c.eq("%s cycles chain" % body, cyc["start"], prev["end"])
        for cyc in cycles:
            tag = "%s %s" % (body, iso(cyc["start"])[:10])
            ev = cyc["events"]
            c.eq("%s order" % tag, [x["kind"] for x in ev if x["kind"] not in ("asta", "udaya")], ORDER[body])
            c.eq("%s first event is the start" % tag, (ev[0]["kind"], ev[0]["jdUt"]),
                 (SY.START_KIND[body], cyc["start"]))
            c.eq("%s events in [start, end)" % tag, all(cyc["start"] <= x["jdUt"] < cyc["end"] for x in ev), True)
            c.eq("%s sorted" % tag, [x["jdUt"] for x in ev] == sorted(x["jdUt"] for x in ev), True)
            big_k = math.ceil(cyc["start"]) - 1
            counts = {}
            for x in ev:
                want = "%s.%d.%s.%d" % (body, big_k, x["kind"], counts.get(x["kind"], 0))
                counts[x["kind"]] = counts.get(x["kind"], 0) + 1
                c.eq("%s id" % tag, x["id"], want)
                c.eq("%s id unique" % tag, x["id"] in ids, False)
                ids.add(x["id"])
                c.eq("%s lon, e ranges" % tag, (0 <= x["lon"] < 360, -180 <= x["e"] < 180), (True, True))
            legs = cyc["legs"]
            c.eq("%s legs tile" % tag, [legs[0]["t0"]] + [lg["t1"] for lg in legs],
                 [cyc["start"]] + [lg["t0"] for lg in legs[1:]] + [cyc["end"]])
            bounds = [lg["t0"] for lg in legs[1:]]
            for a in cyc["arcs"]:
                c.eq("%s arc inside one leg" % tag, any(lg["t0"] <= a["t0"] < a["t1"] <= lg["t1"] for lg in legs), True)
                c.eq("%s arc not cut (default orbs)" % tag, a["t0"] in bounds or a["t1"] in bounds, False)
            cs = [x["kind"] for x in ev if x["kind"] in ("asta", "udaya")]
            c_start = bool(cyc["arcs"]) and cyc["arcs"][0]["kind"] == "asta" and cyc["arcs"][0]["clipStart"]
            c.eq("%s C(start)" % tag, c_start, True)
            c.eq("%s asta and udaya alternate from C(start)" % tag, cs,
                 [("udaya", "asta")[i % 2] for i in range(len(cs))])
            for x in ev:
                if x["kind"] in ("asta", "udaya"):
                    o = orbs["retrograde"] if _retro_at(cyc, x["jdUt"]) else orbs["direct"]
                    c.close("%s %s |e| = orb" % (tag, x["kind"]), abs(x["e"]), o, 1e-6)
            stations = {x["jdUt"] for x in ev if x["kind"].startswith("station")}
            c.eq("%s no orb switch" % tag, [x for x in ev if x["kind"] in ("asta", "udaya") and x["jdUt"] in stations],
                 [])
            vakra = [a for a in cyc["arcs"] if a["kind"] == "vakra"]
            if body == "Mo":
                c.eq("%s no vakra" % tag, vakra, [])
            else:
                sr = [x["jdUt"] for x in ev if x["kind"] == "stationRetro"]
                sd = [x["jdUt"] for x in ev if x["kind"] == "stationDirect"]
                c.eq("%s one vakra arc [stationRetro, stationDirect)" % tag,
                     [(a["t0"], a["t1"], a["clipStart"], a["clipEnd"]) for a in vakra], [(sr[0], sd[0], False, False)])
                if body in SY.INFERIOR:
                    c.eq("%s vakra inside the near leg" % tag, legs[1]["t0"] < sr[0] and sd[0] < legs[1]["t1"], True)
                else:
                    opp = next(x["jdUt"] for x in ev if x["kind"] == "opposition")
                    c.eq("%s vakra around the opposition" % tag, sr[0] < opp < sd[0], True)
            lengths, st_e, ge_e = SURVEY[body]
            _within(c, "%s length" % tag, cyc["end"] - cyc["start"], lengths)
            for x in ev:
                if st_e and x["kind"].startswith("station"):
                    _within(c, "%s |e| at %s" % (tag, x["kind"]), abs(x["e"]), st_e)
                if ge_e and x["kind"].startswith("maxElong"):
                    _within(c, "%s |e| at %s" % (tag, x["kind"]), abs(x["e"]), ge_e)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §9 item 6 refusals and the range
# ---------------------------------------------------------------------------------------------


class _Signal:
    """An AbortSignal-like object whose `aborted` turns true from its n-th read on (n = 0: from the first)."""

    def __init__(self, n):
        self.n = n
        self.reads = 0

    @property
    def aborted(self):
        self.reads += 1
        return self.reads > self.n


def _code(fn):
    try:
        fn()
    except SY.SynodicError as e:
        return e.code, str(e)
    return None, None


def test_refusals_and_range():
    """SU §9 item 6: Su, Ra, Ke INVALID_INPUT; a non-finite instant INVALID_INPUT; invalid settings INVALID_SETTINGS; a
    raised signal CANCELLED (polled before the first evaluation and every 1 000); Mars at JD_UT_MIN + 100 and
    JD_UT_MAX − 10 DATE_OUT_OF_RANGE, at 2379200 and 2597500 served (the first and last Mars conjunctions of the range
    in [2379157, 2379158] and [2597549, 2597550])."""
    _reset_sky()
    c = Checker("SU §9.6 refusals")
    for b in ("Su", "Ra", "Ke"):
        c.eq("%s refused" % b, _code(lambda b=b: SY.synodic_cycle(b, 2461000.5)),
             ("INVALID_INPUT", "INVALID_INPUT: The synodic cycle is defined for the Moon, Mars, Mercury, Jupiter, Venus "
              "and Saturn, not for %s" % b))
    c.eq("not a graha", _code(lambda: SY.synodic_cycle("As", 2461000.5))[0], "INVALID_INPUT")
    for jd in (math.nan, math.inf, -math.inf, True, None, "2461000.5"):
        c.eq("instant %r" % (jd,), _code(lambda jd=jd: SY.synodic_cycle("Me", jd)),
             ("INVALID_INPUT", "INVALID_INPUT: The synodic cycle needs a finite instant"))
    for bad in ({"core.combustion.orbs.Me.direct": 31}, {"core.combustion.orbs.Ve.retrograde": -0.5},
                {"core.combustion.orbs.Mo.direct": True}, {"core.combustion.orbs.Ju.direct": "11"},
                {"core.combustion.orbs.Ma.retrograde": math.nan}, {"core.combustion.saturnOrb": 17},
                {MEASURE: "degrees"}, {"core.combustion.useRetrogradeOrbs": "yes"},
                {"core.positions.topocentric": 1}):
        c.eq("settings %r" % (bad,), _code(lambda bad=bad: SY.synodic_cycle("Me", 2461000.5, bad))[0],
             "INVALID_SETTINGS")
    sig = _Signal(0)
    c.eq("raised signal", _code(lambda: SY.synodic_cycle("Ma", 2461000.5, signal=sig))[0], "CANCELLED")
    c.eq("polled before the first evaluation", sig.reads, 1)
    sig = _Signal(1)
    c.eq("signal raised during the scan", _code(lambda: SY.synodic_cycle("Ma", 2461000.5, signal=sig))[0], "CANCELLED")
    c.eq("polled at the 1 000th evaluation", sig.reads, 2)
    sig = _Signal(10 ** 6)
    SY.synodic_cycle("Ma", 2461000.5, signal=sig)
    c.eq("a Mars cycle polls about every 1 000 of its ~2 000 evaluations", 2 <= sig.reads <= 4, True)
    c.eq("topocentric without a place", _code(lambda: SY.synodic_cycle(
        "Me", 2461000.5, {"core.positions.topocentric": True}))[0], "INVALID_INPUT")
    for jd in (astro.JD_MIN + 100, astro.JD_MAX - 10):
        c.eq("Mars at %r" % jd, _code(lambda jd=jd: SY.synodic_cycle("Ma", jd)),
             ("DATE_OUT_OF_RANGE", "DATE_OUT_OF_RANGE: The synodic cycle of Ma at JD_UT %r reaches beyond the "
              "ephemeris range JD_UT 2378496.548..2597641.493" % jd))
    first = SY.synodic_cycle("Ma", 2379200)
    c.eq("first Mars conjunction of the range in I_2379157", (2379157 < first["start"] <= 2379158,
                                                              first["events"][0]["id"]), (True, "Ma.2379157.conj.0"))
    last = SY.synodic_cycle("Ma", 2597500)
    c.eq("last Mars conjunction of the range in I_2597549", 2597549 < last["end"] <= 2597550, True)
    c.eq("grid bounds", (SY.GRID_MIN, SY.GRID_MAX), (2378497, 2597641))
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §9 item 8 frames
# ---------------------------------------------------------------------------------------------

TOPO = {"core.positions.topocentric": True}


def _place(lat, lon):
    return {"lat": lat, "lon": lon, "alt": 0.0}


def _e_topo(body, t, place):
    topo = (place["lon"], place["lat"], place["alt"])
    return astro.signed_diff(astro.body_position(t, body, topo)["lon"], astro.body_position(t, "Su", topo)["lon"])


def test_frames():
    """SU §9 item 8: under topocentric settings, at the eight observers, the stations and greatest elongations equal the
    geocentric ones bit for bit (they use the geocentric speeds, SU §0.3) and the Moon's conjunction moves by at most
    2.0 h (over the decade: test_moon_conjunction_offset); under kālāṃśa there are no asta, udaya or asta arcs and
    everything else equals the longitude reply."""
    _reset_sky()
    c = Checker("SU §9.8 frames")
    t = jd_of("2026-06-01 00:00")
    for body in SY.BODIES:
        geo = SY.synodic_cycle(body, t)
        motion = [(x["kind"], x["jdUt"]) for x in geo["events"]
                  if x["kind"].startswith("station") or x["kind"].startswith("maxElong")]
        for lat, lon in OBSERVERS:
            top = SY.synodic_cycle(body, t, TOPO, _place(lat, lon))
            tag = "%s at %g, %g" % (body, lat, lon)
            c.eq("%s stations and GEs bit for bit" % tag, [(x["kind"], x["jdUt"]) for x in top["events"]
                                                           if x["kind"].startswith("station")
                                                           or x["kind"].startswith("maxElong")], motion)
            if body == "Mo":
                c.eq("%s conjunction within %g h" % (tag, TOPO_BOUND["Mo"]),
                     abs(top["start"] - geo["start"]) <= TOPO_BOUND["Mo"] / 24.0, True)
            c.eq("%s e is topocentric" % tag, top["events"][1]["e"] != geo["events"][1]["e"], True)
        kal = SY.synodic_cycle(body, t, {MEASURE: "kalamsha"})
        strip = dict(geo, events=[x for x in geo["events"] if x["kind"] not in ("asta", "udaya")],
                     arcs=[a for a in geo["arcs"] if a["kind"] != "asta"])
        c.eq("%s kālāṃśa: no asta, udaya or asta arc; the rest unchanged" % body, kal, strip)
    c.done()


def _overshoot(body, ge, place):
    """SU §2.11: how far the topocentric e passes the lane end e(g) (the event's own e, topocentric) toward the
    elongation within ±1 d (Me) or ±2.5 d (Ve) of the greatest elongation g: sampled every 15 min, then refined to 1 s
    around the best sample (1-minute steps over ±15 min, then 1-second steps over ±1 min)."""
    sign = 1.0 if ge["kind"] == "maxElongEast" else -1.0

    def past(t):
        return sign * (_e_topo(body, t, place) - ge["e"])

    n = int(round(TOPO_WINDOW[body] * 96))
    best = max((ge["jdUt"] + k / 96.0 for k in range(-n, n + 1)), key=past)
    for step, span in ((1 / 1440.0, 15), (1 / 86400.0, 60)):
        best = max((best + i * step for i in range(-span, span + 1)), key=past)
    return past(best)


def test_lane_end_overshoot():
    """SU §9 item 8 / §2.11: under topocentric settings, at the eight observers, over 2020-2030 (the decade's 63 Mercury
    and 13 Venus greatest elongations), the topocentric e passes the lane end by at most 0.0007° (Me) and 0.005° (Ve),
    and the worst overshoot found reaches 98 % of the grid's maximum (0.00065°, 0.0045°)."""
    _reset_sky()
    c = Checker("SU §2.11 lane-end overshoot")
    t0, t1 = DECADE
    for body in SY.INFERIOR:
        worst = (-math.inf, "")
        for lat, lon in OBSERVERS:
            place = _place(lat, lon)
            ges = [x for cyc in _cycles(body, t0, t1, TOPO, place) for x in cyc["events"]
                   if x["kind"].startswith("maxElong") and t0 <= x["jdUt"] < t1]
            c.eq("%s at %g, %g: the decade's greatest elongations" % (body, lat, lon), len(ges), DECADE_COUNT[body])
            for x in ges:
                over = _overshoot(body, x, place)
                where = "%s %s at %g, %g" % (x["kind"], iso(x["jdUt"])[:10], lat, lon)
                worst = max(worst, (over, where))
                c.eq("%s %s: overshoot %.6f ≤ %g" % (body, where, over, TOPO_BOUND[body]), over <= TOPO_BOUND[body],
                     True)
        c.eq("%s worst overshoot %.6f (%s) ≥ 98 %% of the grid's %g" % (body, worst[0], worst[1], TOPO_GRID_MAX[body]),
             worst[0] >= 0.98 * TOPO_GRID_MAX[body], True)
    c.done()


def test_moon_conjunction_offset():
    """SU §9 item 8 / §2.11: under topocentric settings, at the eight observers, the conjunction of each of the decade's
    123 new moons (2020-2030) lies within 2.0 h of the geocentric one, and the largest offset found reaches 98 % of the
    grid's maximum (1.993 h)."""
    _reset_sky()
    c = Checker("SU §2.11 the Moon's topocentric conjunction")
    t0, t1 = DECADE
    geo = [cy["start"] for cy in _cycles("Mo", t0, t1) if t0 <= cy["start"] < t1]
    c.eq("the decade's new moons", len(geo), DECADE_COUNT["Mo"])
    worst = (-math.inf, "")
    for lat, lon in OBSERVERS:
        top = [cy["start"] for cy in _cycles("Mo", t0 - 1.0, t1 + 1.0, TOPO, _place(lat, lon))]
        for g in geo:
            hours = min(abs(t - g) for t in top) * 24.0
            where = "%s at %g, %g" % (iso(g)[:10], lat, lon)
            worst = max(worst, (hours, where))
            c.eq("new moon %s: offset %.4f h ≤ %g" % (where, hours, TOPO_BOUND["Mo"]), hours <= TOPO_BOUND["Mo"], True)
    c.eq("worst offset %.4f h (%s) ≥ 98 %% of the grid's %g" % (worst[0], worst[1], TOPO_GRID_MAX["Mo"]),
         worst[0] >= 0.98 * TOPO_GRID_MAX["Mo"], True)
    c.done()


# ---------------------------------------------------------------------------------------------
# SU §8.1 the synodic-ext section; §8.3 the variant files
# ---------------------------------------------------------------------------------------------


def _case(jd=2451545.0, calc=None):
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    if calc is not None:
        c["dump_settings"] = {"calc": calc}
    return c


def _spec_patches():
    """The patches SU §8.3 lists, per variant file (the backticked JSON objects of each numbered list)."""
    sec = SPEC[SPEC.index("### 8.3 Variant sweeps"):SPEC.index("## 9. Tests")]
    files = {}
    for part in re.split(r"\n- `oracle/variants/", sec)[1:]:
        name = part[:part.index("`")]
        files[name] = [json.loads(m) for m in re.findall(r"^\s+\d+\. `(\{.*\})`", part, re.M)]
    return files


def test_dump_section():
    """SU §8.1: registered, computed for a plain case, keys and order, the six cycles equal synodic_cycle's, JSON-safe;
    a cycle beyond the range is the DATE_OUT_OF_RANGE row (any other error: test_dump_section_other_errors); TOLERANCE
    as specified; VARIANTS exactly the §8.1 leaves; a declared patch is honoured and an undeclared leaf nulls the
    section. SU §8.3: the two variant files carry the spec's patches, their sections implement every leaf, and every
    patch validates."""
    _reset_sky()
    c = Checker("SU §8 synodic-ext")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    fn, supported = externals["synodic-ext"]
    c.eq("registered function", fn, SY.synodic_ext)
    c.eq("declared variants", supported, tuple(SY.VARIANTS["synodic-ext"]))
    c.eq("VARIANTS leaves (SU §8.1)", sorted(SY.VARIANTS["synodic-ext"]), sorted(
        ["core.combustion.measure", "core.combustion.useRetrogradeOrbs", "core.combustion.saturnOrb",
         "core.positions.topocentric"] + ["core.combustion.orbs.%s.%s" % (p, m) for p in ("Mo", "Ma", "Me", "Ju", "Ve")
                                          for m in ("direct", "retrograde")]))
    case = _case()
    out = dump.dump_case(case, externals, dump.core_variants())
    sx = out["synodic-ext"]
    c.eq("keys", list(sx), ["jd_ut", "cycles"])
    c.eq("jd_ut", sx["jd_ut"], case["jd_ut"])
    c.eq("bodies in order", [x["body"] for x in sx["cycles"]], list(SY.BODIES))
    c.eq("cycle keys", list(sx["cycles"][2]), ["body", "start_jd", "end_jd", "leg_at", "legs", "events", "arcs"])
    c.eq("leg keys", list(sx["cycles"][2]["legs"][0]), ["leg", "t0_jd", "t1_jd", "e0", "e1", "sweep", "sense"])
    c.eq("event keys", list(sx["cycles"][2]["events"][0]), ["id", "kind", "t_jd", "e", "lon"])
    c.eq("arc keys", list(sx["cycles"][2]["arcs"][0]), ["kind", "t0_jd", "t1_jd", "e0", "e1", "clip_start", "clip_end"])
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        own = [SY.cycle_json(SY.synodic_cycle(b, case["jd_ut"], place=case)) for b in SY.BODIES]
    finally:
        _reset_sky()
    c.eq("cycles are synodic_cycle's", sx["cycles"], own)
    c.eq("JSON round trip", json.loads(json.dumps(sx, allow_nan=False)), sx)
    edge = _case(astro.JD_MAX - 10)
    swe.set_delta_t_userdef(edge["delta_t"])
    try:
        with dump_settings.case_scope(edge):
            refused = SY.synodic_ext(edge)["cycles"][1]
    finally:
        _reset_sky()
    c.eq("refused cycle: the error code only", refused, {"body": "Ma", "error": "DATE_OUT_OF_RANGE"})
    for path, want in ((["synodic-ext", "cycles", 0, "start_jd"], (1e-5, False)),
                       (["synodic-ext", "cycles", 0, "events", 3, "t_jd"], (1e-5, False)),
                       (["synodic-ext", "cycles", 0, "events", 3, "e"], (1e-6, True)),
                       (["synodic-ext", "cycles", 0, "events", 3, "lon"], (1e-6, True)),
                       (["synodic-ext", "cycles", 0, "legs", 0, "e0"], (1e-6, True)),
                       (["synodic-ext", "cycles", 0, "arcs", 0, "e1"], (1e-6, True)),
                       (["synodic-ext", "cycles", 0, "legs", 0, "sweep"], (1e-6, False)),
                       (["synodic-ext", "jd_ut"], (1e-9, False))):
        c.eq("tolerance %s" % ".".join(str(p) for p in path[-2:]), compare.tolerance(path), want)
    for label, calc, body in (("kālāṃśa patch honoured: no asta or udaya", {"core": {"combustion": {
            "measure": "kalamsha"}}}, None), ("orb patch honoured: Mercury never combust", {"core": {"combustion": {
            "orbs": {"Me": {"direct": 0, "retrograde": 0}}}}}, "Me")):
        pc = _case(calc=calc)
        dump_settings.check(pc, supported)
        swe.set_delta_t_userdef(pc["delta_t"])
        try:
            with dump_settings.case_scope(pc):
                cycles = SY.synodic_ext(pc)["cycles"]
        finally:
            _reset_sky()
        c.eq(label, [x["kind"] for cy in cycles if body in (None, cy["body"]) for x in cy["events"]
                     if x["kind"] in ("asta", "udaya")], [])
    undeclared = dump.dump_case(_case(calc={"core": {"declination": {"mode": "eclipticPoint"}}}), externals,
                                dump.core_variants())
    c.eq("undeclared leaf -> null", undeclared["synodic-ext"], None)
    spec = _spec_patches()
    c.eq("SU §8.3 names two files", sorted(spec), ["synodic-frame.json", "synodic.json"])
    for name, sections in (("synodic.json", ["synodic-ext", "graha-ext"]), ("synodic-frame.json", ["synodic-ext"])):
        with open(os.path.join(_vec.ORACLE, "variants", name), encoding="utf-8") as f:
            vf = json.load(f)
        c.eq("%s sections" % name, vf["sections"], sections)
        c.eq("%s patches are SU §8.3's" % name, vf["patches"], spec[name])
        leaves = sorted({p for patch in vf["patches"] for p in dump_settings.leaf_paths(patch)})
        c.eq("%s leaves implemented by synodic-ext" % name,
             [x for x in leaves if x not in SY.VARIANTS["synodic-ext"]], [])
        in_graha = [x for x in leaves if x in dg.VARIANTS["graha-ext"]]
        c.eq("%s leaves implemented by graha-ext exactly when named" % name, in_graha == leaves,
             "graha-ext" in sections)
        for patch in vf["patches"]:
            with dump_settings.case_scope({"dump_settings": {"calc": patch}}):
                SY.settings()
                dg.graha_settings()
    c.done()


def test_dump_section_other_errors(monkeypatch, capsys):
    """SU §8.1 "Errors" and §9 item 10: DATE_OUT_OF_RANGE is the only error a row carries (test_dump_section). Any other
    error of SU1, raised here for Mars (the second body) by a stand-in for synodic_cycle, fails the whole section:
    synodic_ext raises it, and dump.py writes the section as null with a note on stderr."""
    _reset_sky()
    c = Checker("SU §8.1 errors")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    case = _case()
    real = SY.synodic_cycle

    def failing(code):
        def cycle(body, jd_ut, overrides=None, place=None, signal=None):
            if body == "Ma":
                raise SY.SynodicError(code, "raised by the test for %s" % body)
            return real(body, jd_ut, overrides, place, signal)
        return cycle

    for code in ("INVALID_INPUT", "INVALID_SETTINGS", "CANCELLED", "INTERNAL"):
        monkeypatch.setattr(SY, "synodic_cycle", failing(code))
        swe.set_delta_t_userdef(case["delta_t"])
        try:
            with dump_settings.case_scope(case):
                c.eq("%s raised through synodic_ext" % code, _code(lambda: SY.synodic_ext(case)),
                     (code, "%s: raised by the test for Ma" % code))
        finally:
            _reset_sky()
    capsys.readouterr()
    out = dump.dump_case(case, externals, dump.core_variants())  # the stand-in still raises INTERNAL for Mars
    err = capsys.readouterr().err
    monkeypatch.undo()
    c.eq("INTERNAL: the section is null", out["synodic-ext"], None)
    c.eq("INTERNAL: the note on stderr", "[oracle dump] synodic-ext failed for case 'J2000-Ujjain': SynodicError("
         "'INTERNAL: raised by the test for Ma')\n" in err, True)
    c.done()
