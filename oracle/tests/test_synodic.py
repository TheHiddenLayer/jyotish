"""Oracle tests for synodic.py: the synodic cycle SU1 `synodicCycle` and the `synodic-ext` cross-check section, package
IR-SU (+O) (docs/spec/redesign/IR-SU.md, cited "SU §x").

Expected values come only from the spec delta's external vectors (SU §7: the NAO Koyomi Station conjunctions,
oppositions and moon phases, Astromitra's combustion periods, read from the spec's tables at test time; the greatest
elongations and the orb switch derived from the published PAC-NL26 rows, whose working is redone here from the printed
rows) and from test/fixtures/external/E13a.json (the PAC-NL26 and VAYA stations, SU §7.2), never from the TypeScript
engine (whose sources for this package were not read). The invariance, structure, refusal and frame tests (SU §9 items
2, 5, 6 and 8) check properties of the oracle's own output against the rules and the survey bounds of SU §2.11, and the
range test the oracle's served instants against SU §1's table. The leg-sense tests (SU §4.1, §8.4, §9 item 11) check
the `sense` of series.py's elongation series against the oracle's own SU1, the instants SU §4.1 prints where SU1
refuses (COMPUTED), the charts of Request 14 and, for the Moon, Mars, Jupiter and Saturn, the sign and the printed
extremes of r over the whole range (SU §4.1, SCOPE C29).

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
import series as SR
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


def r_geo(body, t):
    """The elongation rate r(t) = vgeo(t, P) − vgeo(t, Su) (SU §0.2), °/day, straight from astro.body_position."""
    return astro.body_position(t, body)["speedLon"] - astro.body_position(t, "Su")["speedLon"]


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


NAO_TOL = 35  # SU §7.1: NAO's printed minute is good to ±30 s (its rounding is inferred from the instants, not stated
# by the page), and 5 s for the almanac's ephemeris and ΔT
STATION_TOL = {"Me": 60, "Ve": 60, "Ju": 120, "Sa": 180}  # SU §7.2 (transits §10)
GE_TOL = {"Me": 30, "Ve": 60}  # SU §7.3, seconds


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
    """SU §7.3: SU1's maxElongEast / maxElongWest within ±30 s (Me) or ±60 s (Ve) and e ±3e-5° of the derived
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
        ("maxElongEast", ("abs", GE["SU1-GE-01"][0], GE_TOL["Me"])),
        ("stationRetro", ("abs", station_ut("Me", "stationRetro", "2026-02-26"), 60)),
        ("asta", ("window", AM["SU1-AM-07"][0])),
        ("conjInf", ("abs", NAO["SU1-NAO-02"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-07"][1])),
        ("stationDirect", ("abs", station_ut("Me", "stationDirect", "2026-03-20"), 60)),
        ("maxElongWest", ("abs", GE["SU1-GE-02"][0], GE_TOL["Me"])),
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
        ("maxElongEast", ("abs", GE["SU1-GE-07"][0], GE_TOL["Ve"])),
        ("stationRetro", ("abs", station_ut("Ve", "stationRetro", "2026-10-03"), 60)),
        ("asta", ("window", AM["SU1-AM-03"][0])),
        ("conjInf", ("abs", NAO["SU1-NAO-08"], NAO_TOL)),
        ("udaya", ("window", AM["SU1-AM-03"][1])),
        ("stationDirect", ("abs", station_ut("Ve", "stationDirect", "2026-11-14"), 60)),
        ("maxElongWest", ("abs", GE["SU1-GE-08"][0], GE_TOL["Ve"])),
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
    - NAO-PH angular greatest elongations: SU1's (SU1-GE-01 … 07, ±30 s Me, ±60 s Ve) lie in another hour than NAO's,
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


def _window_lanes(replies, u0, u1):
    """SU §4 item 4: (the (leg, sense) of the legs of A and B that meet [U0, U1), in order; the lane and chevron change
    events, kinds maxElongEast and maxElongWest with U0 < t < U1)."""
    legs = [(lg["leg"], lg["sense"]) for r in replies for lg in r["legs"] if lg["t0"] < u1 and lg["t1"] > u0]
    kinds = ("maxElongEast", "maxElongWest")
    return legs, [ev for r in replies for ev in r["events"] if ev["kind"] in kinds and u0 < ev["jdUt"] < u1]


def test_birth_day_window():
    """SU §7.8: SU1-UT-1 (Mercury, 2026-02-26 IST: one request, the station the one change; with the §7.5 orbs also
    asta and udaya; the near leg all day), SU1-UT-2 (the Moon, 2026-12-09 IST: two requests, B.start = A.end, no change
    in the day; one leg null east in each) and SU1-UT-3 (Mercury, 2026-02-19 IST: one request, no C/R change, the lane
    and chevron change at GE-01 inside the day)."""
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
    c.eq("UT-1 legAt near; the near leg, sense west, all day", (replies[0]["legAt"], _window_lanes(replies, u0, u1)),
         ("near", ([("near", "west")], [])))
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
    c.eq("UT-2 A's and B's one leg, null east: no lane or chevron change", _window_lanes(replies, u0, u1),
         ([(None, "east"), (None, "east")], []))
    u0, u1 = jd_of("2026-02-19 00:00", IST), jd_of("2026-02-20 00:00", IST)
    replies, ch = _window_changes("Me", u0, u1)
    c.eq("UT-3 one request (A.end 2026-05-14 ≥ U1)", len(replies), 1)
    c.eq("UT-3 A.legAt far (U0 before GE-01)", replies[0]["legAt"], "far")
    c.eq("UT-3 no C/R change", ch, [])
    # e rises to GE-01 and falls after it (SU §7.8: +18.0444 at U0, +18.0865 at GE-01, +18.0849 at U1), so it stays
    # above the direct orb 14 all day: C is false all day
    c.eq("UT-3 C false all day", (e_geo("Me", u0) >= 14, e_geo("Me", u1) >= 14), (True, True))
    legs, lanes = _window_lanes(replies, u0, u1)
    c.eq("UT-3 the far leg east, then the near leg west", legs, [("far", "east"), ("near", "west")])
    c.eq("UT-3 one lane and chevron change: maxElongEast", [x["kind"] for x in lanes], ["maxElongEast"])
    if lanes:
        near(c, "UT-3 GE-01 14:35:21.0 UT (20:05 IST)", lanes[0]["jdUt"], GE["SU1-GE-01"][0], GE_TOL["Me"])
        c.eq("UT-3 the change is the near leg's start", replies[0]["legs"][1]["t0"], lanes[0]["jdUt"])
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


def _side_of_e(body, kind):
    """SU §2.5: (the value e equals, whether e ≥ 0) at a conjunction or opposition. refine returns the bracket's right
    end, so e lies on the side `east` has there: e rises through 0 at a conjSup and the Moon's conj and falls through 0
    at a conjInf and the conj of Ma, Ju and Sa; the Moon's e rises through +180 and wraps to near −180, and that of Ma,
    Ju and Sa falls through −180 and wraps to near +180."""
    if kind == "opposition":
        return (-180.0, False) if body == "Mo" else (180.0, True)
    return 0.0, kind == "conjSup" or (kind == "conj" and body == "Mo")


def _retro_at(cyc, t):
    """The motion of the piece a flip at t was found on: retrograde inside (t0, t1] of a vakra arc."""
    return any(a["t0"] < t <= a["t1"] for a in cyc["arcs"] if a["kind"] == "vakra")


def _within(c, label, value, bounds):
    c.eq("%s %.4f in [%g, %g]" % (label, value, bounds[0], bounds[1]),
         bounds[0] - SURVEY_ROUND <= value <= bounds[1] + SURVEY_ROUND, True)


def test_structure_2020_2030():
    """SU §9 item 5 and the SU §2.11 survey, on every cycle of 2020-2030 (default settings): the per-body kinds and order;
    start ≤ every event < end; ids unique and formed from K; legs tile [start, end) bit for bit; each Me/Ve arc inside
    one leg; asta and udaya alternate from C(start); |e| = orb at asta and udaya, e = 0 at a conjunction and
    |e| = 180 at an opposition, each within abs(r)·1 ms with r at the event (SU §2.5; at most 1.7e-7°, so within item
    5's 1e-6°), and e on the side of 0 or ±180 that SU §2.5 gives each conjunction and opposition kind; vakra arcs from
    a stationRetro to the next stationDirect, inside the near leg (Me, Ve) or around the opposition (Ma, Ju, Sa); no orb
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
                bound = abs(r_geo(body, x["jdUt"])) * SY.MS  # SU §2.5: abs(r)·1 ms, r at the event
                if x["kind"] in ("asta", "udaya"):
                    o = orbs["retrograde"] if _retro_at(cyc, x["jdUt"]) else orbs["direct"]
                    c.close("%s %s |e| = orb" % (tag, x["kind"]), abs(x["e"]), o, bound)
                elif x["kind"] in ("conjSup", "conjInf", "conj", "opposition"):
                    target, east = _side_of_e(body, x["kind"])
                    c.eq("%s %s e ≥ 0" % (tag, x["kind"]), x["e"] >= 0, east)
                    c.close("%s %s e = %g" % (tag, x["kind"], target), x["e"], target, bound)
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
    """(code, message) of the engine error that fn raises, SU1's or SU2's; (None, None) when it raises none."""
    try:
        fn()
    except (SY.SynodicError, SR.SeriesError) as e:
        return e.code, str(e)
    return None, None


def _refused(t):
    """The grahas of SU §1's six whose SU1 request at t is refused, in SU1's order."""
    return [b for b in SY.BODIES if _code(lambda b=b: SY.synodic_cycle(b, t))[0]]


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


# SU §9 item 6: the UT instants of the extreme births of each date D, besides the ends of [D − 2 d, D + 5 d): D 00:00
# under +18 h and D 23:59 under −18 h; on 1800-06-01 also 00:00 under America/Metlakatla at 0° E (+24:00) and 23:59
# under Asia/Manila at 40° W (−26:40).
REFUSED_DAYS = (
    ("1800-06-01", ["Ma", "Ju", "Ve", "Sa"],
     ["1800-05-31 06:00", "1800-06-02 17:59", "1800-05-31 00:00", "1800-06-03 02:39"]),
    ("2399-06-01", ["Ju", "Ve"], ["2399-05-31 06:00", "2399-06-02 17:59"]),
)
DELHI_LMT = 77.209 / 15.0 / 24.0  # SU §4 item 6: New Delhi's local mean time, days ahead of UT


def test_served_range():
    """SU §1's table (COMPUTED): the served instants of each body run from its first start-kind conjunction inside the
    range up to (not including) its last, each in UT rounded to the minute (so within 30 s). SU §9 item 6: a request a
    day inside either end is served with that conjunction as its start or end, and a request a day outside is
    DATE_OUT_OF_RANGE. A birth dated D has its UT instants in [D − 2 d, D + 5 d), D the date's 00:00 UT; no served end
    of the table lies in that span, so 1800-06-01 has no cycle for Ma, Ju, Ve and Sa at either end of it or at the
    extreme births SU §9 item 6 names, and 2399-06-01 none for Ju and Ve. The mixed days of Mars at New Delhi: on
    1801-10-23 (local mean time) the request at U0 is refused and the one at U1 = U0 + 1 d served, its start inside
    (U0, U1); on 2399-10-01 (IST) the request at U0 is served, its end inside the window, and the one at U1 refused."""
    _reset_sky()
    c = Checker("SU §1 served range")
    i = SPEC.index("| Body | Served from | Served until |")
    rows = _tables("\n".join(ln.strip() for ln in SPEC[i:SPEC.index("\n\n", i)].splitlines()))[0]  # a list item's table
    c.eq("one row per body", [r[0] for r in rows], list(SY.BODIES))
    served = {body: (jd_of(first), jd_of(last)) for body, first, last in rows}
    for body, first, last in rows:
        t0, t1 = served[body]
        c.eq("%s a day before %s refused" % (body, first), _code(lambda b=body, t=t0 - 1.0: SY.synodic_cycle(b, t))[0],
             "DATE_OUT_OF_RANGE")
        near(c, "%s served from %s" % (body, first), SY.synodic_cycle(body, t0 + 1.0)["start"], t0, 30)
        near(c, "%s served until %s" % (body, last), SY.synodic_cycle(body, t1 - 1.0)["end"], t1, 30)
        c.eq("%s a day after %s refused" % (body, last), _code(lambda b=body, t=t1 + 1.0: SY.synodic_cycle(b, t))[0],
             "DATE_OUT_OF_RANGE")
    for day, refused, births in REFUSED_DAYS:
        lo = jd_of(day + " 00:00") - 2.0
        hi = lo + 7.0
        c.eq("%s: no served end in [%s, %s)" % (day, iso(lo), iso(hi)),
             [b for b, ends in served.items() if any(lo <= t < hi for t in ends)], [])
        c.eq("%s: the table's refused set" % day, [b for b, (t0, t1) in served.items() if not t0 <= lo < t1], refused)
        for t in [lo, hi - SEC] + [jd_of(x) for x in births]:
            c.eq("%s refused at %s" % (day, iso(t)), _refused(t), refused)
    u0 = jd_of("1801-10-23 00:00", DELHI_LMT)
    c.eq("1801-10-23 U0", iso(u0), "1801-10-22 18:51:09.840")
    c.eq("Ma at 1801-10-23 U0 refused", _code(lambda: SY.synodic_cycle("Ma", u0))[0], "DATE_OUT_OF_RANGE")
    start = SY.synodic_cycle("Ma", u0 + 1.0)["start"]
    c.eq("Ma at 1801-10-23 U1: start %s inside (U0, U1)" % iso(start), u0 < start < u0 + 1.0, True)
    near(c, "Ma at 1801-10-23 U1: start", start, jd_of("1801-10-23 12:53"), 30)
    u0 = jd_of("2399-10-01 00:00", IST)
    c.eq("2399-10-01 U0", iso(u0), "2399-09-30 18:30:00.000")
    end = SY.synodic_cycle("Ma", u0)["end"]
    c.eq("Ma at 2399-10-01 U0: end %s inside (U0, U1)" % iso(end), u0 < end < u0 + 1.0, True)
    near(c, "Ma at 2399-10-01 U0: end", end, jd_of("2399-09-30 21:26"), 30)
    c.eq("Ma at 2399-10-01 U1 refused", _code(lambda: SY.synodic_cycle("Ma", u0 + 1.0))[0], "DATE_OUT_OF_RANGE")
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
# SU §4.1 / §9 item 11 the leg sense of SU2's elongation series (SCOPE C3, C29)
# ---------------------------------------------------------------------------------------------

DELHI = {"lat": 28.6139, "lon": 77.209, "alt": 0.0}  # New Delhi (SU §4 item 6, Request 14: 77.209° E)
# SU §4.1 "Where SU1 refuses" (COMPUTED with the engine and pyswisseph, the same to the millisecond): Venus's near leg
# and Mercury's turns west and east after its last served instant, each with the grid pair that holds it
REFUSED_TURNS = (("Ve", "2399-02-16 09:22:06.839", "west", (2597322, 2597323)),
                 ("Ve", "2399-07-08 09:19:13.194", "east", (2597464, 2597465)),
                 ("Me", "2399-11-18 12:49:02.460", "west", (2597598, 2597599)),
                 ("Me", "2399-12-27 11:14:59.237", "east", (2597636, 2597637)))
MS_S = 0.001  # 1 ms, in seconds (SU §9 item 11: the COMPUTED turns within 1 ms)
# SU §4.1 "Transit mode where no transit chart exists", the low gap (COMPUTED with the engine): Mercury's turn east of
# 1800-01-17 in TT (the engine's turn plus the engine's ΔT, 18.607 s) and the grid pair that holds it. SU §9 item 11
# bounds the oracle's turn plus its own ΔT within 7 ms of it: the band of r's sign changes there is 5.7 ms wide and a
# bisection ends within refine's last step (0.64 ms) after a sign change in it.
LOW_GAP_TURN_TT = ("TT JD 2378512.901672679", 2378512.901672679, (2378512, 2378513))
LOW_GAP_TT_MS = 7.0
# SU §4.1 and §11 Request 22, the two gap instants: SU1's refused set of SU §1's six and the sense of each over a
# minute from the instant (no turn)
GAP_INSTANTS = (("2399-12-01 00:00:00", ["Ma", "Me", "Ju", "Ve"],
                 {"Mo": "east", "Ma": "west", "Me": "west", "Ju": "west", "Ve": "east", "Sa": "west"}),
                ("1800-01-31 23:59:59", ["Ma", "Me", "Ju", "Ve", "Sa"],
                 {"Mo": "east", "Ma": "west", "Me": "east", "Ju": "west", "Ve": "east", "Sa": "west"}))
# SU §4.1 "The Moon, Mars, Jupiter and Saturn never turn" (SCOPE C29): their sense on every window, the sense of SU1's
# one leg (SU §2.6)
NEVER_TURN = {"Mo": "east", "Ma": "west", "Ju": "west", "Sa": "west"}
# SU §4.1 (COMPUTED; the extremes of SU §2.11's survey): r at every point of the step-1 grid of the whole range, °/d, as
# printed to three decimals: (least, greatest, the greatest change between neighbouring points)
R_RANGE = {"Mo": (10.741, 14.391, 0.513), "Ma": (-1.421, -0.199, 0.016), "Ju": (-1.155, -0.723, 0.023),
           "Sa": (-1.103, -0.821, 0.011)}


def _sense(body, start, end, overrides=None, place=None):
    """The `sense` of `body`'s elongation series from SU2's transit_series over [start, end] (IR-SKY §3.5)."""
    tr = SR.transit_series([body], start, end, SR.settings(overrides), place, True)
    return tr["elongation"][0]["sense"]


def _su1_senses(body, t0, t1):
    """SU1's legs (t0, t1, sense) and greatest elongations (jdUt, the sense from then on: west from a maxElongEast,
    east from a maxElongWest, SU §2.6) over the cycles of `body` from the one holding t0 to the one holding t1."""
    cycles = _cycles(body, t0, t1)
    legs = [(lg["t0"], lg["t1"], lg["sense"]) for cy in cycles for lg in cy["legs"]]
    ges = [(ev["jdUt"], "west" if ev["kind"] == "maxElongEast" else "east") for cy in cycles for ev in cy["events"]
           if ev["kind"].startswith("maxElong")]
    return legs, ges


def _su1_sense(legs, ges, start, end):
    """SU §4.1 "Agreement with SU1": atStart the sense of SU1's leg that holds start; turns SU1's greatest elongations
    with start < jdUt < end, each with the sense from then on."""
    at_start = next(sense for t0, t1, sense in legs if t0 <= start < t1)
    return {"atStart": at_start, "turns": [{"jdUt": g, "sense": sense} for g, sense in ges if start < g < end]}


def test_sense_field():
    """SU §4.1 / IR-SKY §3.5: every elongation series carries `sense` after maxErrorDeg, an object {atStart, turns} for
    Mo, Ma, Me, Ju, Ve and Sa and null for Ra and Ke (leg_sense: null for every body outside SU §1's six), equal to
    leg_sense over the series window, with the Moon {atStart: east, turns: []} and Mars, Jupiter and Saturn {atStart:
    west, turns: []} (SCOPE C29); under topocentric settings the same field, bit for bit (SU §4.1 "Frames")."""
    _reset_sky()
    c = Checker("SU §4.1 field")
    s = SR.settings()
    t = jd_of("2026-02-16 00:00")  # the window holds GE-01 of Mercury (SU §7.3)
    for b in SR.CANON:
        got = SY.leg_sense(b, t, t + 8.3, s)
        c.eq("%s leg_sense" % b, None if got is None else list(got),
             ["atStart", "turns"] if b in SY.BODIES else None)
    tr = SR.transit_series(list(SR.CANON), t, t + 8.3, s, None, True)
    c.eq("elongation entry keys", [list(b) for b in tr["elongation"]], [["body", "patches", "maxErrorDeg", "sense"]] * 8)
    c.eq("sense null except SU1's six", [b["body"] for b in tr["elongation"] if b["sense"] is not None],
         ["Mo", "Ma", "Me", "Ju", "Ve", "Sa"])
    senses = [b["sense"] for b in tr["elongation"]]
    c.eq("the six: leg_sense over the window", [x for x in senses if x is not None],
         [SY.leg_sense(b, t, t + 8.3, s) for b in SY.BODIES])
    c.eq("Mo east, Ma, Ju and Sa west, no turn", [(b["body"], b["sense"]) for b in tr["elongation"]
                                                   if b["body"] in NEVER_TURN],
         [(b, {"atStart": NEVER_TURN[b], "turns": []}) for b in NEVER_TURN])
    c.eq("Me turns west at GE-01 inside the window", [x["sense"] for x in senses[2]["turns"]], ["west"])
    for lat, lon in OBSERVERS:
        top = SR.transit_series(list(SR.CANON), t, t + 8.3, SR.settings(TOPO), _place(lat, lon), True)
        c.eq("topocentric at %g, %g: the same field" % (lat, lon), [b["sense"] for b in top["elongation"]], senses)
    c.done()


def test_sense_su1_agreement():
    """SU §9 item 11: for each of SU1's six grahas over 2020-2030 (one window over the whole span; 40 windows each of
    1, 8.3 and 40 days at random instants, a quarter of them starting on an integer JD; and, for Mercury and Venus,
    windows that start or end exactly at each greatest elongation of the decade), atStart is the sense of SU1's leg that
    holds S and turns are SU1's maxElongEast (west) and maxElongWest (east) with S < jdUt < E, bit for bit: so a turn at
    exactly S is atStart's and one at exactly E is left out, and the Moon, Mars, Jupiter and Saturn, whose one leg has
    no greatest elongation, never turn (SCOPE C29). Through transit_series under topocentric settings, at three
    observers, the field is the geocentric one, bit for bit."""
    _reset_sky()
    c = Checker("SU §9.11 sense = SU1")
    t0, t1 = DECADE
    s = SR.settings()
    rnd = random.Random(4101)
    for body in SY.BODIES:
        legs, ges = _su1_senses(body, t0, t1)
        decade = [(g, sense) for g, sense in ges if t0 < g < t1]
        c.eq("%s the decade's greatest elongations" % body, len(decade),
             DECADE_COUNT[body] if body in SY.INFERIOR else 0)
        whole = SY.leg_sense(body, t0, t1, s)
        c.eq("%s over the whole decade" % body, whole, _su1_sense(legs, ges, t0, t1))
        c.eq("%s: every greatest elongation of the decade a turn" % body, len(whole["turns"]), len(decade))
        if body in NEVER_TURN:
            c.eq("%s over the whole decade: %s, no turn" % (body, NEVER_TURN[body]), whole,
                 {"atStart": NEVER_TURN[body], "turns": []})
        windows = []
        for length in (1.0, 8.3, 40.0):
            for i in range(40):
                start = rnd.uniform(t0, t1 - length)
                if i % 4 == 0:
                    start = float(math.floor(start))
                windows.append((start, start + length))
        c.eq("%s windows starting on an integer JD" % body, sum(1 for a, _b in windows if a == math.floor(a)), 30)
        for start, end in windows:
            c.eq("%s [%s, %s]" % (body, iso(start), iso(end)), SY.leg_sense(body, start, end, s),
                 _su1_sense(legs, ges, start, end))
        for g, sense in decade:
            at_s = SY.leg_sense(body, g, g + 8.3, s)
            c.eq("%s turn at exactly S %s: atStart's" % (body, iso(g)), at_s, _su1_sense(legs, ges, g, g + 8.3))
            c.eq("%s turn at exactly S %s: atStart %s, not a turn" % (body, iso(g), sense),
                 (at_s["atStart"], [x for x in at_s["turns"] if x["jdUt"] == g]), (sense, []))
            at_e = SY.leg_sense(body, g - 8.3, g, s)
            c.eq("%s turn at exactly E %s" % (body, iso(g)), at_e, _su1_sense(legs, ges, g - 8.3, g))
            c.eq("%s turn at exactly E %s: left out" % (body, iso(g)), [x for x in at_e["turns"] if x["jdUt"] == g], [])
        for lat, lon in OBSERVERS[1:4]:
            place = _place(lat, lon)
            for start, end in windows[40:80] + [(g, g + 8.3) for g, _s in decade] + [(g - 8.3, g) for g, _s in decade]:
                c.eq("%s topocentric at %g, %g [%s, %s]" % (body, lat, lon, iso(start), iso(end)),
                     _sense(body, start, end, TOPO, place), SY.leg_sense(body, start, end, s))
    c.done()


def test_sense_birth_days():
    """SU §9 item 11 over the birth days of SU §7.8: SU2's sense over [U0, U1] gives the lane at U0 and the lane and
    chevron changes of SU §4 item 4, from SU1's legs and greatest elongations in the day, bit for bit: SU1-UT-1
    (Mercury, west all day), SU1-UT-2 (the Moon, two requests: east all day, no change; SCOPE C29), SU1-UT-3 (Mercury
    east at U0, west from GE-01)."""
    _reset_sky()
    c = Checker("SU §7.8 sense")
    for label, body, day, next_day, want in (("UT-1", "Me", "2026-02-26", "2026-02-27", ("west", [])),
                                             ("UT-2", "Mo", "2026-12-09", "2026-12-10", ("east", [])),
                                             ("UT-3", "Me", "2026-02-19", "2026-02-20", ("east", ["west"]))):
        u0, u1 = jd_of(day + " 00:00", IST), jd_of(next_day + " 00:00", IST)
        got = _sense(body, u0, u1, place=DELHI)
        replies, _ch = _window_changes(body, u0, u1)
        legs, lanes = _window_lanes(replies, u0, u1)
        c.eq("%s %s: %d request(s)" % (label, body, len(replies)), len(replies), 2 if body == "Mo" else 1)
        c.eq("%s %s: the lane at U0 and the changes of SU §4 item 4" % (label, body), got,
             {"atStart": legs[0][1], "turns": [{"jdUt": ev["jdUt"], "sense": "west" if ev["kind"] == "maxElongEast"
                                                else "east"} for ev in lanes]})
        c.eq("%s %s: the senses of A's and B's legs in the day, each change once" % (label, body),
             [sense for i, (_leg, sense) in enumerate(legs) if i == 0 or sense != legs[i - 1][1]],
             [got["atStart"]] + [x["sense"] for x in got["turns"]])
        c.eq("%s %s: sense at U0, then the turns" % (label, body), (got["atStart"], [x["sense"] for x in got["turns"]]),
             want)
        if got["turns"]:
            near(c, "%s GE-01 14:35:21.0 UT" % label, got["turns"][0]["jdUt"], GE["SU1-GE-01"][0], GE_TOL["Me"])
    c.done()


def test_sense_where_su1_refuses():
    """SU §9 item 11 where SU1 refuses (SU §4.1, Request 14): the turns SU §4.1 prints (COMPUTED) within 1 ms, each in
    the grid pair SU §4.1 prints, with SU1 refusing at each, and Mercury west from its turn to the last accepted birth
    date, then east from 2399-12-27 to the range end (no chart reaches it; a series window does, SU §4.1); Venus east
    with no turn over the first 300 days of the range (to 1800-10-28); the Request 14 charts, from atStart over a window
    of one minute from the chart's instant: 2399-04-01 (known time) Venus west, 1800-06-01 (known time) Venus east and
    Request 14's Transit-mode chart of 2399-11-20 12:00 UT: Mercury west, Venus east, Mars and Jupiter west (the Moon
    and Saturn served); 2399-02-16 at New Delhi with an unknown time, Venus refused, east at U0 and west from
    09:22:06.839 UT (14:52 IST); 2399-10-03 at New Delhi with an unknown time, Mercury's mixed day (A served until its
    end inside the window, B refused), east all day. SCOPE C29: Mars, Jupiter and Saturn west, and the Moon east, with
    no turn, wherever SU1 refuses them: over every UT instant a birth dated 1800-06-01 (Ma, Ju, Sa) or 2399-06-01 (Ju)
    can have ([D − 2 d, D + 5 d), SU §9 item 6), at Request 14's Transit-mode charts of 1801-10-01 12:00 UT (Mars) and
    2399-11-20 12:00 UT (Mars and Jupiter), and for the Moon at JD_UT_MIN + 1 and 2399-12-29 12:00 UT (two series
    instants); under geocentric and topocentric settings."""
    _reset_sky()
    c = Checker("SU §4.1 where SU1 refuses")
    windows = {"Ve": (jd_of("2399-01-01 00:00"), jd_of("2399-11-30 00:00")),
               "Me": (jd_of("2399-10-03 00:00"), astro.JD_MAX)}
    for body, (a, b) in windows.items():
        want = [(when, sense, pair) for x, when, sense, pair in REFUSED_TURNS if x == body]
        got = _sense(body, a, b, place=DELHI)
        c.eq("%s [%s, %s]: east at the start, then %s" % (body, iso(a), iso(b), [x[1] for x in want]),
             (got["atStart"], [x["sense"] for x in got["turns"]]), ("east", [x[1] for x in want]))
        for turn, (when, sense, pair) in zip(got["turns"], want):
            c.eq("%s printed in SU §4.1" % when, "%s UT" % when in SPEC, True)
            near(c, "%s turn %s %s" % (body, sense, when), turn["jdUt"], jd_of(when), MS_S)
            c.eq("%s pair [%d, %d] printed in SU §4.1" % (when, pair[0], pair[1]), "[%d, %d]" % pair in SPEC, True)
            c.eq("%s turn in the pair (%d, %d]" % (when, pair[0], pair[1]), pair[0] < turn["jdUt"] <= pair[1], True)
            c.eq("%s SU1 refuses at %s" % (body, when),
                 _code(lambda b=body, t=turn["jdUt"]: SY.synodic_cycle(b, t))[0], "DATE_OUT_OF_RANGE")
    first = _sense("Ve", astro.JD_MIN, astro.JD_MIN + 300.0)
    c.eq("Ve over the first 300 days of the range (to %s): east, no turn" % iso(astro.JD_MIN + 300.0)[:10],
         (iso(astro.JD_MIN + 300.0)[:10], first), ("1800-10-28", {"atStart": "east", "turns": []}))
    for body, when, mode, want in (("Ve", "2399-04-01 12:00", "known time", "west"),
                                   ("Ve", "1800-06-01 12:00", "known time", "east"),
                                   ("Me", "2399-11-20 12:00", "Transit mode", "west"),
                                   ("Ve", "2399-11-20 12:00", "Transit mode", "east")):
        t = jd_of(when)
        c.eq("%s: SU1 refuses %s" % (when, body), _code(lambda b=body, t=t: SY.synodic_cycle(b, t))[0],
             "DATE_OUT_OF_RANGE")
        c.eq("%s %s: %s %s" % (when, mode, body, want), _sense(body, t, t + 60 * SEC, place=DELHI),
             {"atStart": want, "turns": []})
    c.eq("2399-11-20 12:00 Transit mode: SU1 refuses Ma, Me, Ju and Ve and serves Mo and Sa",
         _refused(jd_of("2399-11-20 12:00")), ["Ma", "Me", "Ju", "Ve"])
    u0, u1 = jd_of("2399-02-16 00:00", IST), jd_of("2399-02-17 00:00", IST)
    c.eq("2399-02-16: SU1 refuses Venus at U0", _code(lambda: SY.synodic_cycle("Ve", u0))[0], "DATE_OUT_OF_RANGE")
    got = _sense("Ve", u0, u1, place=DELHI)
    c.eq("2399-02-16: Venus east at U0, then west", (got["atStart"], [x["sense"] for x in got["turns"]]),
         ("east", ["west"]))
    if got["turns"]:
        near(c, "2399-02-16: the turn 09:22:06.839 UT", got["turns"][0]["jdUt"], jd_of("2399-02-16 09:22:06.839"), MS_S)
        c.eq("2399-02-16: far side until 14:52 IST", iso(got["turns"][0]["jdUt"] + IST)[11:16], "14:52")
    u0, u1 = jd_of("2399-10-03 00:00", IST), jd_of("2399-10-04 00:00", IST)
    a_end = SY.synodic_cycle("Me", u0)["end"]
    c.eq("2399-10-03: A served, its end %s inside the window" % iso(a_end), u0 < a_end < u1, True)
    near(c, "2399-10-03: A.end, Mercury's last served conjunction", a_end, jd_of("2399-10-02 23:09"), 30)
    c.eq("2399-10-03: B refused", _code(lambda: SY.synodic_cycle("Me", u1))[0], "DATE_OUT_OF_RANGE")
    c.eq("2399-10-03: Mercury east all day", _sense("Me", u0, u1, place=DELHI), {"atStart": "east", "turns": []})
    spans = [(b, jd_of(day + " 00:00") - 2.0, jd_of(day + " 00:00") + 5.0)
             for day, refused, _births in REFUSED_DAYS for b in refused if b in NEVER_TURN]
    spans += [("Ma", jd_of("1801-10-01 12:00"), jd_of("1801-10-01 12:00") + 60 * SEC)]
    t = jd_of("2399-11-20 12:00")
    spans += [(b, t, t + 60 * SEC) for b in ("Ma", "Ju")]
    spans += [("Mo", t, t + 60 * SEC) for t in (astro.JD_MIN + 1.0, jd_of("2399-12-29 12:00"))]
    c.eq("the refused Mo, Ma, Ju and Sa of SU §4.1", [(b, iso(a)[:16]) for b, a, _e in spans],
         [("Ma", "1800-05-30 00:00"), ("Ju", "1800-05-30 00:00"), ("Sa", "1800-05-30 00:00"),
          ("Ju", "2399-05-30 00:00"), ("Ma", "1801-10-01 12:00"), ("Ma", "2399-11-20 12:00"),
          ("Ju", "2399-11-20 12:00"), ("Mo", "1800-01-02 01:09"), ("Mo", "2399-12-29 12:00")])
    for body, a, b in spans:
        c.eq("%s: SU1 refuses at %s and at %s" % (body, iso(a), iso(b)),
             [_code(lambda body=body, t=t: SY.synodic_cycle(body, t))[0] for t in (a, b)], ["DATE_OUT_OF_RANGE"] * 2)
        for frame, overrides in (("geocentric", None), ("topocentric", TOPO)):
            c.eq("%s [%s, %s] %s: %s, no turn" % (body, iso(a), iso(b), frame, NEVER_TURN[body]),
                 _sense(body, a, b, overrides, DELHI), {"atStart": NEVER_TURN[body], "turns": []})
    c.done()


def test_sense_transit_gaps():
    """SU §9 item 11 and §11 Request 22, outside the transit chart's span, which birth instants reach and, under SCOPE
    C90, a Transit instant reaches only as `now` under a clock outside the span (SU §4.1 "Transit mode where no transit
    chart exists"), and at the transit chart's last instant; each sense is read from atStart over a window of
    one minute from the instant, and SU1's refusals over SU §1's six grahas. The low gap: over [JD_UT_MIN, 1800-02-01
    00:00 UT] Mercury is west at the start with one turn, east, in the grid pair [2378512, 2378513], SU1 refusing at
    it; the turn is checked in TT, the oracle's turn plus its own ΔT (swe.deltat) within 7 ms of TT JD
    2378512.901672679 (the engine's turn plus the engine's ΔT), not in UT, where the two ΔT models differ by 0.275 s
    (SU §1, §4.1). The two gap instants: at 2399-12-01 00:00:00 UT SU1 refuses Ma, Me, Ju and Ve and serves Mo and Sa,
    with Mo east, Ma west, Me west, Ju west, Ve east and Sa west; at 1800-01-31 23:59:59 UT SU1 refuses Ma, Me, Ju, Ve
    and Sa and serves Mo, with Mo east, Ma west, Me east, Ju west, Ve east and Sa west; no turn at either. The last
    instant with a transit chart, 2399-11-30 23:59:59 UT: SU1 refuses Mercury, west (the chart itself is TypeScript
    only). Beyond the range, at 1799-12-31 12:00 UT and 2400-01-01 12:00 UT: SU1 refuses each of the six and the series
    over one minute from the instant refuses, each with DATE_OUT_OF_RANGE."""
    _reset_sky()
    c = Checker("SU §4.1 Transit-mode gaps")
    printed = " ".join(SPEC.split())
    label, tt, pair = LOW_GAP_TURN_TT
    c.eq("%s printed in SU §4.1" % label, label in printed, True)
    c.eq("[%d, %d] printed in SU §4.1" % pair, "[%d, %d]" % pair in printed, True)
    end = jd_of("1800-02-01 00:00")
    got = _sense("Me", astro.JD_MIN, end)
    c.eq("Me over [JD_UT_MIN, 1800-02-01 00:00]: west at the start, one turn east",
         (got["atStart"], [x["sense"] for x in got["turns"]]), ("west", ["east"]))
    for turn in got["turns"]:
        g = turn["jdUt"]
        c.eq("Me turn %s UT in the pair (%d, %d]" % (iso(g), pair[0], pair[1]), pair[0] < g <= pair[1], True)
        c.close("Me turn plus the oracle's ΔT against %s (ms)" % label, (g + swe.deltat(g) - tt) * 86400000.0, 0.0,
                LOW_GAP_TT_MS)
        c.eq("Me: SU1 refuses at %s" % iso(g), _code(lambda g=g: SY.synodic_cycle("Me", g))[0], "DATE_OUT_OF_RANGE")
    for when, refused, want in GAP_INSTANTS:
        t = jd_of(when)
        c.eq("%s: SU1 refuses %s" % (when, refused), _refused(t), refused)
        c.eq("%s: the six senses, no turn" % when, [(b, _sense(b, t, t + 60 * SEC)) for b in SY.BODIES],
             [(b, {"atStart": want[b], "turns": []}) for b in SY.BODIES])
    t = jd_of("2399-11-30 23:59:59")
    c.eq("2399-11-30 23:59:59: SU1 refuses Me", _code(lambda: SY.synodic_cycle("Me", t))[0], "DATE_OUT_OF_RANGE")
    c.eq("2399-11-30 23:59:59: Me west", _sense("Me", t, t + 60 * SEC), {"atStart": "west", "turns": []})
    for when in ("1799-12-31 12:00", "2400-01-01 12:00"):
        t = jd_of(when)
        c.eq("%s: SU1 refuses each of the six" % when,
             [_code(lambda b=b, t=t: SY.synodic_cycle(b, t))[0] for b in SY.BODIES], ["DATE_OUT_OF_RANGE"] * 6)
        c.eq("%s: the series over one minute refuses" % when,
             _code(lambda t=t: SR.transit_series(list(SY.BODIES), t, t + 60 * SEC, SR.settings(), None, True))[0],
             "DATE_OUT_OF_RANGE")
    c.done()


def test_sense_range_ends_and_rule(monkeypatch):
    """SU §9 item 11, the windows at both range ends and the boundary cases of SU §4.1's rule. The points are the
    distinct sample instants of IR-SKY §2.1's step-1 grid, the instant two patches share counted once (IR-SKY §2.2's
    range-end vectors); at the low end the first pair begins at S, so atStart is the sign of r at S, for each of SU1's
    six grahas, and at the high end the last pair ends at E; the series' field of the Moon (east), Mars, Jupiter and
    Saturn (west) has no turn over the windows at both range ends (SCOPE C29); a turn in an integer pair is the same,
    bit for bit, from a window that reaches the range end and from one that does not. With a stand-in for the speeds
    (SE never gives an r of exactly 0 at a point): r = 0 is west, a turn at exactly S is atStart's, and one at exactly E
    is left out."""
    _reset_sky()
    c = Checker("SU §4.1 range ends and rule")
    s = SR.settings()
    for start, end, want in ((astro.JD_MIN, astro.JD_MIN + 2.0, [astro.JD_MIN, 2378497.0, 2378498.0, 2378499.0]),
                             (astro.JD_MAX - 2.0, astro.JD_MAX, [2597639.0, 2597640.0, 2597641.0, astro.JD_MAX])):
        points = SY.sense_points(start, end)
        c.eq("points over [%r, %r]" % (start, end), points, want)
        patches = SR.grid(start, end, 1.0)
        samples = [t for p in patches for t in SR.instants(*p)]
        c.eq("the distinct step-1 samples, the shared instant once", (points, len(samples) - len(points)),
             (sorted(set(samples)), len(patches) - 1))
    for body in SY.BODIES:
        got = SY.leg_sense(body, astro.JD_MIN, astro.JD_MIN + 2.0, s)
        c.eq("%s at the low end: atStart the sign of r at S" % body, got["atStart"],
             "east" if r_geo(body, astro.JD_MIN) > 0 else "west")
    for body, want in NEVER_TURN.items():
        for start, end in ((astro.JD_MIN, astro.JD_MIN + 2.0), (astro.JD_MIN + 0.25, astro.JD_MIN + 40.0),
                           (astro.JD_MAX - 2.0, astro.JD_MAX), (astro.JD_MAX - 40.0, astro.JD_MAX - 0.25)):
            c.eq("%s series [%s, %s]: %s, no turn" % (body, iso(start), iso(end), want), _sense(body, start, end),
                 {"atStart": want, "turns": []})
    for body, start, end, inner in (("Me", astro.JD_MIN, astro.JD_MIN + 120.0, (2378497.0, astro.JD_MIN + 120.0)),
                                    ("Me", astro.JD_MAX - 40.0, astro.JD_MAX, (astro.JD_MAX - 40.0, 2597641.0))):
        edge = SY.leg_sense(body, start, end, s)
        same = SY.leg_sense(body, inner[0], inner[1], s)
        c.eq("%s [%s, %s] holds turns" % (body, iso(start), iso(end)), len(edge["turns"]) > 0, True)
        c.eq("%s [%s, %s]: the turns of the inner window, bit for bit" % (body, iso(start), iso(end)),
             [x for x in edge["turns"] if inner[0] < x["jdUt"] < inner[1]], same["turns"])

    def stand_in(rate):
        def body_position(t, code, topo=None, node_type="mean"):
            return {"lon": 0.0, "speedLon": 0.0 if code == "Su" else rate(t)}
        return body_position

    k = 2461000.0
    monkeypatch.setattr(astro, "body_position", stand_in(lambda t: 0.0))
    c.eq("r = 0 everywhere: west, no turn", SY.leg_sense("Me", k - 2.5, k + 2.5, s), {"atStart": "west", "turns": []})
    monkeypatch.setattr(astro, "body_position", stand_in(lambda t: k - t))
    c.eq("r = 0 at a point after r > 0: a turn west exactly there", SY.leg_sense("Me", k - 2.5, k + 2.5, s),
         {"atStart": "east", "turns": [{"jdUt": k, "sense": "west"}]})
    c.eq("r = 0 at p_0 = S: west at S", SY.leg_sense("Ve", k, k + 2.5, s), {"atStart": "west", "turns": []})
    monkeypatch.setattr(astro, "body_position", stand_in(lambda t: (k + 0.25) - t))
    g = SY.leg_sense("Me", k - 2.5, k + 2.5, s)["turns"][0]["jdUt"]
    c.eq("a turn inside a pair: (k, k + 1]", k < g <= k + 1.0, True)
    c.eq("a turn at exactly S: atStart's", SY.leg_sense("Me", g, k + 2.5, s), {"atStart": "west", "turns": []})
    c.eq("a turn at exactly E: left out", SY.leg_sense("Me", k - 2.5, g, s), {"atStart": "east", "turns": []})
    monkeypatch.setattr(astro, "body_position", stand_in(lambda t: t - k))
    got = SY.leg_sense("Me", k, k + 2.5, s)
    c.eq("r = 0 at S, then r > 0: west at S, east from just after it",
         (got["atStart"], [(x["sense"], k < x["jdUt"] <= k + SY.MS) for x in got["turns"]]), ("west", [("east", True)]))
    monkeypatch.undo()
    c.done()


def _signed(x):
    """A rate as SU §4.1 prints it: three decimals, with its sign (U+2212 for a negative one)."""
    return "%s%.3f" % ("+" if x > 0 else "−", abs(x))


def test_sense_never_turns():
    """SU §4.1 "The Moon, Mars, Jupiter and Saturn never turn" and §9 item 11 (SCOPE C29): r = vgeo(P) − vgeo(Su), read
    straight from astro.body_position (geocentric, the default ayanāṃśa), keeps one sign at every point of the step-1
    grid of the whole range (JD_UT_MIN, every integer JD from 2378497 to 2597641, JD_UT_MAX; sense_points over the
    range): positive (`rising`) for the Moon and not positive for Mars, Jupiter and Saturn. Its least and greatest
    value and its greatest change between neighbouring points are the figures SU §4.1 prints (to three decimals, so
    within half a unit of the last place), each change is less than the least |r| there, so that no pair can hold a
    turn, and the least |r| of the four is Mars's, 0.199 °/d at JD 2500973 (2135-05-01). leg_sense over the whole
    range reads r at every one of those points and gives the Moon {atStart: east, turns: []} and Mars, Jupiter and
    Saturn {atStart: west, turns: []}."""
    _reset_sky()
    c = Checker("SU §4.1 never turn")
    printed = " ".join(SPEC.split())
    ranges = "the Moon %s to %s °/d, Mars %s to %s, Jupiter %s to %s, Saturn %s to %s" % tuple(
        _signed(x) for b in NEVER_TURN for x in R_RANGE[b][:2])
    changes = "r changes by at most %.3f (Mo), %.3f (Ma), %.3f (Ju) and %.3f °/d (Sa)" % tuple(
        R_RANGE[b][2] for b in NEVER_TURN)
    for label, text in (("the ranges of r", ranges), ("the changes", changes),
                        ("the least |r|", "The least |r| is 0.199 °/d (Mars at JD 2500973, 2135-05-01)")):
        c.eq("SU §4.1 prints %s: %s" % (label, text), text in printed, True)
    points = [astro.JD_MIN] + [float(k) for k in range(2378497, 2597642)] + [astro.JD_MAX]
    c.eq("sense_points over the whole range: JD_UT_MIN, the integers, JD_UT_MAX",
         SY.sense_points(astro.JD_MIN, astro.JD_MAX) == points, True)
    sun = [astro.body_position(t, "Su")["speedLon"] for t in points]
    s = SR.settings()
    least = []
    for body, (lo, hi, step) in R_RANGE.items():
        r = [astro.body_position(t, body)["speedLon"] - v for t, v in zip(points, sun)]
        c.eq("%s: rising at every point %s" % (body, NEVER_TURN[body] == "east"),
             sorted({x > 0 for x in r}), [NEVER_TURN[body] == "east"])
        c.close("%s least r (°/d)" % body, min(r), lo, 5e-4)
        c.close("%s greatest r (°/d)" % body, max(r), hi, 5e-4)
        change = max(abs(b - a) for a, b in zip(r, r[1:]))
        c.close("%s greatest change between neighbouring points (°/d)" % body, change, step, 5e-4)
        i = min(range(len(r)), key=lambda k: abs(r[k]))
        c.eq("%s: every change less than the least |r|" % body, change < abs(r[i]), True)
        least.append((abs(r[i]), body, points[i]))
        c.eq("%s leg_sense over the whole range" % body, SY.leg_sense(body, astro.JD_MIN, astro.JD_MAX, s),
             {"atStart": NEVER_TURN[body], "turns": []})
    low, body, t = min(least)
    c.eq("the least |r| of the four", (body, t, iso(t)[:10]), ("Ma", 2500973.0, "2135-05-01"))
    c.close("the least |r| (°/d)", low, 0.199, 5e-4)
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


# ---------------------------------------------------------------------------------------------
# SU §8.4 the `sense` leaf of series-ext
# ---------------------------------------------------------------------------------------------


def test_series_ext_sense():
    """SU §8.4: each series-ext transit.elongation entry carries `sense` after `patches`: null for Rāhu and Ketu, and
    for SU1's six grahas {at_start, turns: [{t_jd, sense}]} from transit_series' field, the Moon's {at_start: east,
    turns: []} and Mars's, Jupiter's and Saturn's {at_start: west, turns: []} (SCOPE C29). A case whose window [jd_ut,
    jd_ut + 8.3] holds Mercury's GE-01 gives one turn west at SU1's maxElongEast under the case's ΔT, bit for bit.
    Tolerances through compare.tolerance: t_jd 1e-5 d; the other float leaves keep IR-SKY §8.3's; at_start, sense and
    the list length are compared exactly (strings, lengths)."""
    _reset_sky()
    c = Checker("SU §8.4 series-ext sense")
    ge01 = GE["SU1-GE-01"][0]
    case = _case(math.floor(ge01) - 3.5)  # 2026-02-16 00:00 UT
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            out = SR.series_ext(case)
        tr = SR.transit_series(list(SR.CANON), case["jd_ut"], case["jd_ut"] + 8.3, SR.settings(), None, True)
        g = next(ev["jdUt"] for ev in SY.synodic_cycle("Me", ge01)["events"] if ev["kind"] == "maxElongEast")
    finally:
        _reset_sky()
    el = out["transit"]["elongation"]
    c.eq("entry keys", [list(b) for b in el], [["body", "max_error_deg", "patches", "sense"]] * 8)
    c.eq("null for Ra and Ke only", [b["body"] for b in el if b["sense"] is None], ["Ra", "Ke"])
    c.eq("Mo east, Ma, Ju and Sa west, no turn", [(b["body"], b["sense"]) for b in el if b["body"] in NEVER_TURN],
         [(b, {"at_start": NEVER_TURN[b], "turns": []}) for b in NEVER_TURN])
    c.eq("the leaf is transit_series' field", [b["sense"] for b in el],
         [None if b["sense"] is None else {"at_start": b["sense"]["atStart"], "turns": [
             {"t_jd": x["jdUt"], "sense": x["sense"]} for x in b["sense"]["turns"]]} for b in tr["elongation"]])
    me = next(b["sense"] for b in el if b["body"] == "Me")
    c.eq("Me: east at jd_ut, one turn west at SU1's maxElongEast %s" % iso(g), me,
         {"at_start": "east", "turns": [{"t_jd": g, "sense": "west"}]})
    c.eq("JSON round trip", json.loads(json.dumps(out, allow_nan=False)) == out, True)
    for path, want in ((["series-ext", "transit", "elongation", 2, "sense", "turns", 0, "t_jd"], (1e-5, False)),
                       (["series-ext", "transit", "elongation", 2, "patches", 0, "t0_jd"], (1e-9, False)),
                       (["series-ext", "transit", "elongation", 2, "max_error_deg"], (1e-9, False))):
        c.eq("tolerance %s" % ".".join(str(p) for p in path[1:]), compare.tolerance(path), want)
        stats = [str(p) for p in path]  # compare.print_stats passes the indices as digit strings
        c.eq("stats tolerance %s" % ".".join(stats[1:]), compare.tolerance(stats), want)
    c.done()
