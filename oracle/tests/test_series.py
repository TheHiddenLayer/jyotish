"""Oracle tests for series.py: the transit series GO4 (with the SU2 elongation), the Sun–Moon series PA1, the inclusive
counts GO6 `houseFrom` and DA4 `lordRelation`, and the `series-ext` cross-check section, package IR-SKY (+O)
(docs/spec/redesign/IR-SKY.md, cited "SKY §x").

Expected values come from the spec delta's vectors (SKY §6), never from the TypeScript engine (whose sources for this
package were not read):
- published: PAC-NL26 daily nirayana longitudes (V-GO4-01..10), USNO primary phases (V-GO4-12..15, each at its own
  elongation rate ė, checked against SE), VAYA node ingresses (V-GO4-16, 17, with the fit that identifies the node
  type and the zone), PAC-PH and Drik Panchang instants (V-PA1-01..06), MEEUS 48.a and JPL Horizons illuminated
  fractions (V-PA1-08, 09), PD 26.2, AstroSage's Sade Sati rows, MC 6.31 with the Pīyūṣadhārā and Tiwari's
  ready-reckoner (V-GO6-01..04, V-DA4-01..04, 06), each at the tolerance SKY §6 gives;
- independent ephemeris: JPL DE440 through skyfield (test/fixtures/jpl-de440.json, V-GO4-18), not a printed value;
- derived from published: the elongations from two printed PAC rows (V-GO4-11a..e), the Sun's ingress from the
  printed PAC rows (V-PA1-07, at E13A-X's 10 s for Sun crossings), the MC 6.31 pairs (V-DA4-05);
- derived: the true node's central difference (V-GO4-19), the grid (V-GO4-20, SKY §2.2), the day ranges of two civil
  days at New Delhi against SE's e at every minute (V-GO4-21a, b, by the oracle's own implementation of SKY §3.9), the
  worked k̇ (V-PA1-10), the display-spec counts and the domain (V-GO6-05, 06).
The spec's COMPUTED columns (H − SE, H(e), the H crossings) are reproduced to half a unit of their last printed digit:
an independent implementation of the same text gives the same figures.
The bounds (SKY §3.4, §4.5) are checked at 2 000 random instants per body and basis (seeds fixed), plus the probes of
SKY §7.1 item 3 at the same instants, each over its own span, every 1/1024 d: over ±2 d, the worst superior
conjunction of each body on the engine's grid k·1 d (geocentric, at least 95% of the SKY §12 figure), the worst events
for the step 1/4 d (topocentric, New Delhi) and the true-node outlier in both bases; over ±0.5 d, the topocentric Moon
at the worst close perigee of SKY §3.4; inside the edge patch at each range end, all nine with their elongations and
true nodes in both bases (at least 95% of each of the true node's four figures of SKY §3.4); over ±1 d, the passages of SKY §3.10 under the three star-anchored ayanāṃśas
(TRUE_PUSHYA, TRUE_REVATI, TRUE_CITRA), within their bounds since Port-C ruling C1 (SKY's R17 option (a)), each
probe finding at least 95% of each figure of SKY §3.10's table from 1e-7 up.

Run: python -I -m pytest oracle/tests/test_series.py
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

import pytest
import swisseph as swe

import _vec
from _vec import Checker

import astro
import compare
import dump
import dump_settings
import series as S
import transits
from variants import run as variants

SEC = 1.0 / 86400.0
IST = 5.5
ARCSEC = 1.0 / 3600.0
GEO = S.settings()  # defaults: Lahiri, mean nodes, geocentric, calendar Lahiri
TOPO = S.settings({"core.positions.topocentric": True})
TRUE = S.settings({"core.nodes.type": "true"})
TOPO_TRUE = S.settings({"core.positions.topocentric": True, "core.nodes.type": "true"})
EQUATOR = {"lat": 0.0, "lon": 0.0, "alt": 0.0}
DELHI = {"lat": 28.6139, "lon": 77.209, "alt": 216.0}  # SKY §7.1 item 3: the observer of SKY §3.10's figures
LONGYEARBYEN = {"lat": 78.22, "lon": 15.65, "alt": 0.0}  # SKY §3.8: the northernmost observer measured
OBSERVERS = (EQUATOR, DELHI, LONGYEARBYEN)


@pytest.fixture(autouse=True)
def _restore_se():
    """Every test leaves SE's sidereal mode and ΔT as the other test files expect them."""
    yield
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    astro.init()


def dms(d, m, s):
    return d + m / 60.0 + s / 3600.0


def tt_to_ut(jd_tt):
    """SKY §6: jd_ut = jd_tt − ΔT(jd_ut), iterated, with SE's own ΔT."""
    ut = jd_tt
    for _ in range(4):
        ut = jd_tt - swe.deltat(ut)
    return ut


def civil(y, m, d, hh, mm, ss=0.0, offset=0.0):
    """Civil time at `offset` hours east of UT -> JD UT."""
    return swe.julday(y, m, d, hh + mm / 60.0 + ss / 3600.0) - offset / 24.0


def printed(text):
    """A number printed in the spec -> (value, half a unit of its last printed digit)."""
    mant, _, exp = text.lower().partition("e")
    places = len(mant.split(".")[1]) if "." in mant else 0
    return float(text), 0.5 * 10.0 ** (int(exp or 0) - places)


def check_printed(c, label, got, text):
    exp, half = printed(text)
    c.close(label + " (= the spec's " + text + ")", got, exp, half * (1 + 1e-9))


def lon_at(series, body, t):
    b = next(x for x in series["series"] if x["body"] == body)
    return S.interpolate(b["patches"], "lon", "speed", t, True)


def e_at(series, body, t):
    """The interpolated elongation, mapped back to [−180, 180) (SKY §2.4 last paragraph)."""
    b = next(x for x in series["elongation"] if x["body"] == body)
    return S.wrap180(S.interpolate(b["patches"], "e", "eRate", t, True))


def crossing(sm, values, rates, target, lo, hi):
    """The instant in [lo, hi] where the interpolated angle channel passes `target` upwards, bisected until lo and hi
    are adjacent doubles (2^−31 d, about 40 µs, everywhere in the range: SKY §1)."""
    def f(t):
        return astro.signed_diff(S.interpolate(sm["patches"], values, rates, t, True), target)
    assert f(lo) < 0 < f(hi), (f(lo), f(hi))
    while True:
        m = (lo + hi) / 2.0
        if m in (lo, hi):
            break
        if f(m) < 0:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2.0


def chart_position(t, body, s, place=None):
    """The chart's own position function (astro.body_position) under s, at t."""
    astro.apply_sidereal_mode(s)
    topo = None
    if s["core.positions.topocentric"]:
        topo = (place["lon"], place["lat"], float(place.get("alt", 0.0) or 0.0))
    return astro.body_position(t, body, topo, s["core.nodes.type"])


def fmt(t, offset=0.0):
    y, m, d, h = swe.revjul(t + offset / 24.0)
    return "%04d-%02d-%02d %.6f h" % (y, m, d, h)


# ------------------------------------------------------------------------------------------------ SKY §2 the grid


def test_grid_vectors():
    """V-GO4-20 (derived, SKY §2.2): the six windows' patches, exactly."""
    c = Checker("SKY §2.2 grid vectors")
    s0 = 2460676.5
    c.eq("[S, S + 8.3], h = 1", S.grid(s0, s0 + 8.3, 1.0), [(2460676.0, 1.0, 10)])
    c.eq("E as a double", s0 + 8.3, 2460684.8)
    c.eq("[S, S + 8.3], h = 1/4", S.grid(s0, s0 + 8.3, 0.25), [(2460676.5, 0.25, 35)])
    c.eq("[S, S + 8.3], h = 1/16", S.grid(s0, s0 + 8.3, 0.0625), [(2460676.5, 0.0625, 134)])
    c.eq("jdUtMin", S.JD_MIN, 2378496.548)
    c.eq("jdUtMax", S.JD_MAX, 2597641.493)
    c.eq("[jdUtMin, + 2]", S.grid(S.JD_MIN, S.JD_MIN + 2, 1.0),
         [(2378496.548, 0.4520000000484288, 2), (2378497.0, 1.0, 3)])
    c.eq("[jdUtMax − 2, jdUtMax]", S.grid(S.JD_MAX - 2, S.JD_MAX, 1.0),
         [(2597639.0, 1.0, 3), (2597641.0, 0.49299999978393316, 2)])
    c.eq("inside one step", S.grid(2460676.6, 2460676.7, 1.0), [(2460676.0, 1.0, 2)])
    c.done()


def _random_windows(rng, k):
    """k windows over the whole range, a quarter of them touching a range end."""
    out = []
    for i in range(k):
        length = rng.choice((1e-6, 0.01, 0.3, 1.0, 2.3, 8.3, 30.0, 400.0))
        if i % 4 == 0:
            start = S.JD_MIN + rng.uniform(0.0, 1.5)
        elif i % 4 == 1:
            start = S.JD_MAX - length - rng.uniform(0.0, 1.5)
        else:
            start = rng.uniform(S.JD_MIN, S.JD_MAX - length)
        out.append((start, start + length))
    return out


def test_grid_properties():
    """SKY §2.1 properties (each a test, SKY §7.1 item 1), for 1 000 random windows per step: patches in time order,
    n ≥ 2, adjacent patches share their end instant, the window is covered within the range, the uniform patch lies on
    k·h with the instants t0 + j·stepDays exact, edge patches only at the range ends."""
    c = Checker("SKY §2.1 grid properties")
    rng = random.Random(4401)
    for h in (1.0, 0.25, 0.0625):
        for start, end in _random_windows(rng, 1000):
            ps = S.grid(start, end, h)
            label = "h %g [%r, %r]" % (h, start, end)
            ok = 1 <= len(ps) <= 3 and all(n >= 2 for _, _, n in ps)
            ok = ok and ps[0][0] <= start and ps[-1][0] + (ps[-1][2] - 1) * ps[-1][1] >= end
            ok = ok and ps[0][0] >= S.JD_MIN and ps[-1][0] + (ps[-1][2] - 1) * ps[-1][1] <= S.JD_MAX
            for (t0, step, n), (u0, _, _) in zip(ps, ps[1:]):
                ok = ok and t0 + (n - 1) * step == u0
            for t0, step, n in ps:
                if step == h:  # the uniform patch: on the epoch grid, every instant exact
                    ok = ok and t0 / h == math.floor(t0 / h)
                    ok = ok and all(t == (t0 / h + j) * h for j, t in enumerate(S.instants(t0, step, n)))
                    ok = ok and t0 >= start - h and t0 + (n - 1) * step <= end + h
                else:  # an edge patch: only where a step beyond the window leaves the range
                    ok = ok and n == 2 and (t0 == start and math.floor(start / h) * h < S.JD_MIN
                                            or t0 + step == end and math.ceil(end / h) * h > S.JD_MAX)
            c.eq(label, ok, True)
    c.done()


def test_window_independence():
    """SKY §2.1: two overlapping requests give bit-identical samples at their common instants and bit-identical
    interpolated values over the overlap (a pan never moves a drawn curve)."""
    c = Checker("SKY §2.1 window independence")
    rng = random.Random(4402)
    for s in (GEO, TOPO_TRUE):
        a = S.transit_series(["Mo", "Ra"], 2460700.3, 2460771.9, s, DELHI, True)
        b = S.transit_series(["Ra", "Mo"], 2460712.71, 2460800.2, s, DELHI, True)
        for body in ("Mo", "Ra"):
            pa = next(x for x in a["series"] if x["body"] == body)["patches"][0]
            pb = next(x for x in b["series"] if x["body"] == body)["patches"][0]
            sa = dict(zip(S.instants(pa["t0"], pa["stepDays"], pa["n"]), zip(pa["lon"], pa["speed"])))
            sb = dict(zip(S.instants(pb["t0"], pb["stepDays"], pb["n"]), zip(pb["lon"], pb["speed"])))
            common = sorted(set(sa) & set(sb))
            c.eq("%s %s: common instants" % (s["core.positions.topocentric"], body), len(common) > 50, True)
            c.eq("%s %s: equal samples" % (s["core.positions.topocentric"], body),
                 [t for t in common if sa[t] != sb[t]], [])
            for _ in range(200):
                t = rng.uniform(2460712.71, 2460771.9)
                c.eq("%s %s H(%r)" % (s["core.positions.topocentric"], body, t), lon_at(a, body, t), lon_at(b, body, t))
                c.eq("%s %s e(%r)" % (s["core.positions.topocentric"], body, t), e_at(a, body, t), e_at(b, body, t))
    c.done()


def test_edge_patches_join():
    """SKY §2.1: at a range end the edge patch and the uniform patch share their end instant and both carry the same
    sample there, so the interpolant is continuous across the join."""
    c = Checker("SKY §2.1 edge patches")
    for s in (GEO, TOPO_TRUE):
        for start, end in ((S.JD_MIN, S.JD_MIN + 3.1), (S.JD_MAX - 3.1, S.JD_MAX)):
            tr = S.transit_series(list(S.CANON), start, end, s, EQUATOR, True)
            for b in tr["series"] + tr["elongation"]:
                ps = b["patches"]
                c.eq("%s two patches" % b["body"], len(ps), 2)
                p, q = ps
                vals = "lon" if "lon" in p else "e"
                c.eq("%s shared instant" % b["body"], p["t0"] + (p["n"] - 1) * p["stepDays"], q["t0"])
                c.eq("%s shared sample" % b["body"], p[vals][-1], q[vals][0])
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §3 GO4 samples


# SKY §3.4, restated: M_B (geocentric, topocentric), and the nodes' by node type
SPEC_M = {"Su": (1e-6, 1e-4), "Mo": (5e-4, 5e-4), "Ma": (2e-3, 5e-4), "Me": (3e-3, 1e-3), "Ju": (6e-3, 2e-3),
          "Ve": (1.5e-3, 5e-4), "Sa": (6e-3, 2e-3)}
SPEC_NODE_M = {"mean": 1e-6, "true": 5e-4}


def _instants_of(patches):
    for p in patches:
        for j, t in enumerate(S.instants(p["t0"], p["stepDays"], p["n"])):
            yield p, j, t


def test_go4_samples_are_the_charts():
    """SKY §3.2, §3.5 (SKY §7.1 item 2): at every sample, for each basis and node type, lon and speed are the chart's
    own (astro.body_position), the true node's speed the central difference over t ± 1/8 d; Ketu = norm(Rāhu + 180)
    with Rāhu's speed; e = signedDiff(λ_B, λ_☉) and eRate = speed_B − speed_☉ with the chart's Sun at the same instant
    and basis; steps, maxErrorDeg (SKY §3.3, §3.4), CANON order and basis echo."""
    c = Checker("SKY §3.2-§3.5 samples")
    start, end = 2460900.37, 2460960.81
    for s in (GEO, TRUE, TOPO, TOPO_TRUE):
        topo, nodes = s["core.positions.topocentric"], s["core.nodes.type"]
        tag = "%s/%s" % ("topo" if topo else "geo", nodes)
        tr = S.transit_series(["Ke", "Sa", "Ra", "Mo", "Su", "Me", "Ju", "Ve", "Ma"], start, end, s, DELHI, True)
        c.eq(tag + " echo", (tr["start"], tr["end"], tr["basis"]),
             (start, end, {"ayanamsa": "LAHIRI", "nodes": nodes, "topocentric": topo}))
        c.eq(tag + " CANON order", [b["body"] for b in tr["series"]], list(S.CANON))
        c.eq(tag + " elongation order", [b["body"] for b in tr["elongation"]], list(S.CANON[1:]))
        m_su = S.max_error("Su", topo, nodes)
        for b in tr["series"]:
            body = b["body"]
            want_step = (0.0625 if body == "Mo" else 0.25) if topo else 1.0
            c.eq("%s %s step" % (tag, body), [p["stepDays"] for p in b["patches"]], [want_step])
            exp_m = SPEC_NODE_M[nodes] if body in ("Ra", "Ke") else SPEC_M[body][1 if topo else 0]
            c.eq("%s %s maxErrorDeg" % (tag, body), b["maxErrorDeg"], exp_m)
            bad = []
            for p, j, t in _instants_of(b["patches"]):
                if body == "Ke":
                    ra = next(x for x in tr["series"] if x["body"] == "Ra")["patches"][0]
                    want = (astro.norm(ra["lon"][j] + 180.0), ra["speed"][j])
                elif body == "Ra" and nodes == "true":
                    lam = chart_position(t, "Ra", s, DELHI)["lon"]
                    hi = chart_position(t + 0.125, "Ra", s, DELHI)["lon"]
                    lo = chart_position(t - 0.125, "Ra", s, DELHI)["lon"]
                    want = (lam, astro.signed_diff(hi, lo) / 0.25)
                else:
                    pos = chart_position(t, body, s, DELHI)
                    want = (pos["lon"], pos["speedLon"])
                if (p["lon"][j], p["speed"][j]) != want:
                    bad.append(t)
            c.eq("%s %s samples = the chart's" % (tag, body), bad, [])
        for b in tr["elongation"]:
            body = b["body"]
            own = next(x for x in tr["series"] if x["body"] == body)
            c.eq("%s %s elongation patches" % (tag, body), [(p["t0"], p["stepDays"], p["n"]) for p in b["patches"]],
                 [(p["t0"], p["stepDays"], p["n"]) for p in own["patches"]])
            c.eq("%s %s elongation maxErrorDeg" % (tag, body), b["maxErrorDeg"], own["maxErrorDeg"] + m_su)
            bad = []
            for p, q in zip(b["patches"], own["patches"]):
                for j, t in enumerate(S.instants(p["t0"], p["stepDays"], p["n"])):
                    su = chart_position(t, "Su", s, DELHI)
                    want = (astro.signed_diff(q["lon"][j], su["lon"]), q["speed"][j] - su["speedLon"])
                    if (p["e"][j], p["eRate"][j]) != want or not -180.0 <= p["e"][j] < 180.0:
                        bad.append(t)
            c.eq("%s %s e and eRate exact" % (tag, body), bad, [])
    c.eq("no elongation when not asked", S.transit_series(["Mo"], start, end, GEO)["elongation"], None)
    c.eq("Sun alone with elongation", S.transit_series(["Su"], start, end, GEO, None, True)["elongation"], [])
    c.eq("alwaysRetrograde changes nothing",
         S.transit_series(list(S.CANON), start, end, S.settings({"core.nodes.alwaysRetrograde": False}), None, True),
         S.transit_series(list(S.CANON), start, end, GEO, None, True))
    c.done()


def test_go4_ketu_is_rahu_plus_180():
    """INSTRUMENTS-PORT §5.4 (SKY §3.8): interpolated Ketu and Rāhu differ by 180° within 1e-9°, both node types and
    bases, at 2 000 random instants."""
    c = Checker("SKY §3.8 Ketu = Rāhu + 180°")
    rng = random.Random(4403)
    for s in (GEO, TRUE, TOPO, TOPO_TRUE):
        worst = 0.0
        for _ in range(500):
            t = rng.uniform(S.JD_MIN, S.JD_MAX - 3.0)
            tr = S.transit_series(["Ra", "Ke"], t - 1.3, t + 1.7, s, EQUATOR)
            worst = max(worst, abs(astro.signed_diff(lon_at(tr, "Ke", t), lon_at(tr, "Ra", t) + 180.0)))
        c.eq("%s/%s worst ≤ 1e-9" % (s["core.positions.topocentric"], s["core.nodes.type"]), worst <= 1e-9, True)
    c.done()


def test_go4_errors(monkeypatch, tmp_path):
    """SKY §3.1 (and §4.1 for PA1): each validation row gives its code. The two ephemeris rows, for both channels: SE
    pointed at a directory without the files gives the Moshier fallback (EPHEMERIS_FILE), and at one whose block-18
    files are empty an SE error (EPHEMERIS_ERROR); then the path is restored."""
    c = Checker("SKY §3.1 errors")

    def code(fn, *args):
        try:
            fn(*args)
        except S.SeriesError as e:
            return e.code
        return None

    mid = 2460676.5
    for label, (a, b) in (("start NaN", (math.nan, mid)), ("end inf", (mid, math.inf)), ("start = end", (mid, mid)),
                          ("start > end", (mid + 1, mid)), ("over 120 years", (mid - 43830.5, mid)),
                          ("bool start", (True, mid)), ("string end", (mid, "2460677"))):
        c.eq("GO4 " + label, code(S.transit_series, ["Su"], a, b, GEO), "INVALID_INPUT")
        c.eq("PA1 " + label, code(S.sun_moon_series, a, b, GEO), "INVALID_INPUT")
    for label, (a, b) in (("start before jdUtMin", (S.JD_MIN - 1e-6, S.JD_MIN + 1.0)),
                          ("end after jdUtMax", (S.JD_MAX - 1.0, S.JD_MAX + 1e-6))):
        c.eq("GO4 " + label, code(S.transit_series, ["Su"], a, b, GEO), "DATE_OUT_OF_RANGE")
        c.eq("PA1 " + label, code(S.sun_moon_series, a, b, GEO), "DATE_OUT_OF_RANGE")
    for label, bodies in (("empty", []), ("ten", list(S.CANON) + ["Su"]), ("duplicate", ["Mo", "Mo"]),
                          ("unknown id", ["Su", "As"]), ("not a list", "Su")):
        c.eq("bodies " + label, code(S.transit_series, bodies, mid, mid + 1, GEO), "INVALID_INPUT")
    c.eq("exactly 120 years is allowed", len(S.transit_series(["Ra"], mid - 43830.0, mid, GEO)["series"][0]["patches"]),
         1)
    c.eq("the range ends themselves are allowed",
         (S.transit_series(["Ra"], S.JD_MIN, S.JD_MIN + 1, GEO)["start"],
          S.sun_moon_series(S.JD_MAX - 1, S.JD_MAX, GEO)["end"]), (S.JD_MIN, S.JD_MAX))
    missing, empty = tmp_path / "missing", tmp_path / "empty"
    missing.mkdir()
    empty.mkdir()
    for name in ("sepl_18.se1", "semo_18.se1"):
        (empty / name).write_bytes(b"")
    monkeypatch.setattr(astro, "EPHE_PATH", str(missing))  # no files: SE falls back to Moshier
    c.eq("Moshier result", code(S.transit_series, ["Ma"], mid, mid + 1, GEO), "EPHEMERIS_FILE")
    c.eq("Moshier result PA1", code(S.sun_moon_series, mid, mid + 1, GEO), "EPHEMERIS_FILE")
    monkeypatch.setattr(astro, "EPHE_PATH", str(empty))  # files of 0 bytes: SE returns an error (flag −1)
    c.eq("SE error", code(S.transit_series, ["Ma"], mid, mid + 1, GEO), "EPHEMERIS_ERROR")
    c.eq("SE error PA1", code(S.sun_moon_series, mid, mid + 1, GEO), "EPHEMERIS_ERROR")
    monkeypatch.undo()
    astro.init()
    c.eq("the files restored", code(S.sun_moon_series, mid, mid + 1, GEO), None)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §6.1 GO4 vectors

PAC_SERIES = (2461038.0, 2461416.0)  # SKY §6.1: 2025-12-28T12:00Z … 2027-01-10T12:00Z, h = 1 d
# (id, body, 0h TT date, printed PAC-NL26, the spec's H − PAC (″), the spec's H − SE (°))
PAC_VECTORS = (
    ("V-GO4-01", "Su", (2026, 1, 1), (256, 20, 45.4864), "-0.014", "-2.6e-8"),
    ("V-GO4-02", "Mo", (2025, 12, 29), (358, 42, 17.0338), "0.156", "1.04e-4"),
    ("V-GO4-03", "Mo", (2025, 12, 30), (12, 58, 29.4486), "0.233", "1.30e-4"),
    ("V-GO4-04", "Ve", (2026, 1, 6), (261, 16, 26.9642), "-0.023", "4.1e-8"),
    ("V-GO4-05", "Ma", (2026, 1, 9), (264, 37, 0.846), "-0.026", "-7.9e-9"),
    ("V-GO4-06", "Me", (2026, 1, 21), (276, 17, 7.1806), "-0.020", "1.1e-7"),
    ("V-GO4-07", "Sa", (2026, 3, 25), (340, 26, 57.8029), "-0.173", "-5.8e-8"),
    ("V-GO4-08", "Ju", (2026, 7, 29), (102, 3, 59.296), "-0.195", "-7.7e-6"),
    ("V-GO4-09", "Sa", (2026, 7, 26), (350, 31, 7.2818), "-0.209", "-2.9e-10"),
    ("V-GO4-10", "Me", (2026, 6, 29), (92, 0, 25.9596), "0.009", "-1.4e-6"),
)


def _pac_series():
    return S.transit_series(list(S.CANON), PAC_SERIES[0], PAC_SERIES[1], GEO, None, True)


def test_go4_pac_longitudes():
    """V-GO4-01..10 (published, PAC-NL26 at 0h TT): |H − PAC| ≤ M_B + 0.001° (E13A-X's tolerance for PAC values); the
    instants fall mid-interval (s ≈ 0.4992). The spec's H − PAC and H − SE columns are reproduced."""
    c = Checker("V-GO4-01..10 PAC-NL26")
    tr = _pac_series()
    s_by = {b["body"]: b["maxErrorDeg"] for b in tr["series"]}
    for vid, body, (y, m, d), pac, col_pac, col_se in PAC_VECTORS:
        t = tt_to_ut(swe.julday(y, m, d, 0.0))
        h = lon_at(tr, body, t)
        exp = dms(*pac)
        c.close("%s %s |H − PAC|" % (vid, body), h, exp, s_by[body] + 0.001, angle=True)
        c.close("%s s mid-interval" % vid, t - math.floor(t), 0.4992, 5e-5)
        check_printed(c, "%s H − PAC (″)" % vid, astro.signed_diff(h, exp) / ARCSEC, col_pac)
        check_printed(c, "%s H − SE (°)" % vid, astro.signed_diff(h, chart_position(t, body, GEO)["lon"]), col_se)
    c.done()


# (id, body, date, printed body, printed Sun, expected e (°), the spec's H(e) − expected (″))
ELONG_VECTORS = (
    ("V-GO4-11a", "Sa", (2026, 3, 25), (340, 26, 57.8029), (340, 7, 35.9229), "0.3227444", "-0.19"),
    ("V-GO4-11b", "Ju", (2026, 7, 29), (102, 3, 59.296), (101, 41, 22.267), "0.3769525", "-0.20"),
    ("V-GO4-11c", "Ve", (2026, 1, 6), (261, 16, 26.9642), (261, 26, 23.2422), "-0.1656328", "-0.01"),
    ("V-GO4-11d", "Ma", (2026, 1, 9), (264, 37, 0.846), (264, 29, 46.709), "0.1205936", "-0.01"),
    ("V-GO4-11e", "Me", (2026, 1, 21), (276, 17, 7.1806), (276, 43, 12.3996), "-0.4347831", "-0.01"),
)


def test_go4_elongation_pac():
    """V-GO4-11a..e (derived from published): e = signedDiff(PAC_B, PAC_☉) of the two printed rows of the day (the
    working redone here), |H(e) − e| ≤ M_B + M_☉ + 0.002°; the spec's H(e) − expected column reproduced."""
    c = Checker("V-GO4-11 SU2 elongation")
    tr = _pac_series()
    m_by = {b["body"]: b["maxErrorDeg"] for b in tr["elongation"]}
    for vid, body, (y, m, d), pb, psu, exp_text, col in ELONG_VECTORS:
        working = astro.signed_diff(dms(*pb), dms(*psu))
        check_printed(c, vid + " working", working, exp_text)
        t = tt_to_ut(swe.julday(y, m, d, 0.0))
        he = e_at(tr, body, t)
        c.close(vid + " |H(e) − e|", he, working, m_by[body] + 0.002)
        check_printed(c, vid + " H(e) − e (″)", (he - float(exp_text)) / ARCSEC, col)
    c.done()


# USNO-PHASES via E5.json: (id, phase, UT, expected e, the vector's own rate ė (°/d), its printed tolerance (°), the
# spec's H(e))
USNO_VECTORS = (
    ("V-GO4-12", "Full Moon", (2024, 12, 15, 9, 2), -180.0, 13.265, "0.00511", "-179.99715"),
    ("V-GO4-13", "First quarter", (2025, 1, 6, 23, 56), 90.0, 13.060, "0.00504", "89.99732"),
    ("V-GO4-14", "Last quarter", (2025, 1, 21, 20, 31), -90.0, 10.807, "0.00425", "-89.99845"),
    ("V-GO4-15", "New Moon", (2025, 1, 29, 12, 36), 0.0, 12.935, "0.00499", "0.00014"),
)


def test_go4_usno_phases():
    """V-GO4-12..15 (published, USNO primary phases to the minute): the Moon's interpolated elongation at the phase
    instant, series [0h UT ten days before, + 30 d), within ė × 30 s + M_Mo + M_☉ (circular), ė the vector's own rate
    (SKY §6.1: no single rate under 14.4 °/d bounds every vector). ė is checked against SE: the Moon's geocentric
    elongation rate every second over the printed minute ± 30 s, rounded up to 0.001 °/d, is ė. The spec's tolerance
    and H(e) reproduced; V-GO4-13 also against JPL Horizons' elongation 89.9973325 (E5-PH-05)."""
    c = Checker("V-GO4-12..15 USNO phases")
    for vid, name, (y, mo, d, hh, mm), exp, rate, tol_text, col in USNO_VECTORS:
        t = civil(y, mo, d, hh, mm)
        se_rate = []
        for k in range(-30, 31):
            mo_k, su_k = chart_position(t + k * SEC, "Mo", GEO), chart_position(t + k * SEC, "Su", GEO)
            se_rate.append(mo_k["speedLon"] - su_k["speedLon"])
        c.eq("%s ė = SE's rate over the minute ± 30 s (%.6f), rounded up to 0.001" % (vid, max(se_rate)),
             math.ceil(max(se_rate) * 1000.0) / 1000.0, rate)
        y0, m0, d0, _ = swe.revjul(swe.julday(y, mo, d, 0.0) - 10.0)
        start = swe.julday(y0, m0, d0, 0.0)
        tr = S.transit_series(["Mo"], start, start + 30.0, GEO, None, True)
        c.eq(vid + " samples at integer JD", tr["elongation"][0]["patches"][0]["t0"] % 1.0, 0.0)
        tol = rate * 30.0 * SEC + S.max_error("Mo", False, "mean") + S.max_error("Su", False, "mean")
        check_printed(c, "%s %s tolerance" % (vid, name), tol, tol_text)
        he = e_at(tr, "Mo", t)
        c.close("%s %s" % (vid, name), he, exp, tol, angle=True)
        check_printed(c, vid + " H(e)", he, col)
        if vid == "V-GO4-13":
            c.close(vid + " JPL-HZ elongation", he, 89.9973325, tol)
    c.done()


def _node_crossing(node_type, lo, hi):
    """The instant in [lo, hi] at which Rāhu of `node_type` (the chart's, geocentric Lahiri) falls through 330°,
    bisected until lo and hi are adjacent doubles."""
    s = TRUE if node_type == "true" else GEO

    def above(t):
        return astro.signed_diff(chart_position(t, "Ra", s)["lon"], 330.0) > 0

    assert above(lo) and not above(hi)
    while (lo + hi) / 2.0 not in (lo, hi):
        mid = (lo + hi) / 2.0
        if above(mid):
            lo = mid
        else:
            hi = mid
    return hi


def test_go4_nodes_vaya():
    """V-GO4-16, 17 (published, VAYA-RA-2025 / VAYA-KE-2025): mean Rāhu enters Kumbha (330°) and Ketu Siṃha (150°) at
    2025-05-18T14:04Z, within 3 min × 0.053 °/d + M_Ra; the spec's patch, samples and H reproduced. The fit that
    identifies the node type and the zone (COMPUTED, SKY §6.1): the mean node reaches 330° at 14:04:33.4 UT; the true
    node first does on 2025-05-29 at 18:47:37 UT (the first hour at or past 330° from the VAYA minute on, then
    bisected); the minute read as IST leaves the mean node 0.012° from 330°, outside the tolerance."""
    c = Checker("V-GO4-16, 17 nodes")
    tr = S.transit_series(["Ra", "Ke"], 2460810.5, 2460820.5, GEO)
    ra = tr["series"][0]["patches"]
    c.eq("V-GO4-16 patch", [(p["t0"], p["stepDays"], p["n"]) for p in ra], [(2460810.0, 1.0, 12)])
    t = civil(2025, 5, 18, 14, 4)
    check_printed(c, "V-GO4-16 instant", t, "2460814.0861111")
    j = 4
    check_printed(c, "sample at JD 2460814.0", ra[0]["lon"][j], "330.0045837")
    check_printed(c, "speed at JD 2460814.0", ra[0]["speed"][j], "-0.0529920")
    check_printed(c, "sample at JD 2460815.0", ra[0]["lon"][j + 1], "329.9515917")
    check_printed(c, "speed at JD 2460815.0", ra[0]["speed"][j + 1], "-0.0529920")
    tol = 3.0 * 60.0 * SEC * 0.053 + tr["series"][0]["maxErrorDeg"]
    c.close("V-GO4-16 tolerance", tol, 1.1e-4, 5e-6)
    for vid, body, exp, col in (("V-GO4-16", "Ra", 330.0, "330.0000205"), ("V-GO4-17", "Ke", 150.0, "150.0000205")):
        h = lon_at(tr, body, t)
        c.close("%s %s at the VAYA minute" % (vid, body), h, exp, tol, angle=True)
        check_printed(c, vid + " H", h, col)
    c.close("V-GO4-16 fit: the mean node reaches 330° at 14:04:33.4 UT", _node_crossing("mean", t - 1.0, t + 1.0),
            civil(2025, 5, 18, 14, 4, 33.4), 0.05 * SEC)
    hours = [k for k in range(1, 24 * 14 + 1)
             if astro.signed_diff(chart_position(t + k / 24.0, "Ra", TRUE)["lon"], 330.0) <= 0]
    c.eq("V-GO4-16 fit: the true node reaches 330° within 14 days", bool(hours), True)
    if hours:
        true = _node_crossing("true", t + (hours[0] - 1) / 24.0, t + hours[0] / 24.0)
        c.close("V-GO4-16 fit: the true node first reaches 330° on 2025-05-29 at 18:47:37 UT", true,
                civil(2025, 5, 29, 18, 47, 37.0), 0.5 * SEC)
    off = abs(astro.signed_diff(chart_position(civil(2025, 5, 18, 14, 4, 0.0, IST), "Ra", GEO)["lon"], 330.0))
    check_printed(c, "V-GO4-16 fit: the minute read as IST leaves the mean node from 330° by", off, "0.012")
    c.eq("V-GO4-16 fit: the IST reading is outside the tolerance", off > tol, True)
    c.done()


def _de440():
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "jpl-de440.json"), encoding="utf-8") as f:
        return json.load(f)


def test_go4_de440():
    """V-GO4-18 (independent ephemeris, JPL DE440 via test/fixtures/jpl-de440.json): H + trueAyanamsaUt(t) − DE440
    for Su, Mo, Ju, Sa at ref-2000, ref-2025, r050, window [t − 1, t + 1], within M_B + 0.05″ (the fixture's
    planets-and-Moon tolerance); the spec's figures over these three cases and four bodies (largest 0.266″, Mo at r050;
    Su, Ju, Sa within 0.019″) reproduced. Then SKY §7.1 item 4: all 28 fixture instants for Su … Sa, and the true node
    against Ra_osc within M_Ra + 0.5″."""
    c = Checker("V-GO4-18 DE440")
    fx = _de440()
    cases = {x["id"]: x for x in fx["cases"]}
    planets_tol = fx["tolerances_arcsec"]["planets_and_moon"] * ARCSEC
    node_tol = fx["tolerances_arcsec"]["true_node"] * ARCSEC
    c.eq("fixture tolerances", (planets_tol / ARCSEC, node_tol / ARCSEC), (0.05, 0.5))
    worst, worst_suju = (0.0, None), 0.0
    for cid, case in cases.items():
        t = case["jd_ut"]
        tr = S.transit_series(list(S.CANON), t - 1.0, t + 1.0, TRUE)
        aya = astro.ayanamsa_ut(t, TRUE, "true")
        for b in tr["series"]:
            key = "Ra_osc" if b["body"] == "Ra" else b["body"]
            if key not in case["de440_true_ecliptic_of_date"]:
                continue
            d = astro.signed_diff(astro.norm(lon_at(tr, b["body"], t) + aya), case["de440_true_ecliptic_of_date"][key])
            tol = b["maxErrorDeg"] + (node_tol if key == "Ra_osc" else planets_tol)
            c.close("%s %s" % (cid, key), d, 0.0, tol)
            if cid in ("ref-2000", "ref-2025", "r050") and key in ("Su", "Mo", "Ju", "Sa"):
                if abs(d) > worst[0]:
                    worst = (abs(d), (cid, key))
                if key != "Mo":
                    worst_suju = max(worst_suju, abs(d))
    c.eq("V-GO4-18 largest at", worst[1], ("r050", "Mo"))
    check_printed(c, "V-GO4-18 largest (″)", worst[0] / ARCSEC, "0.266")
    c.eq("V-GO4-18 Su, Ju, Sa within 0.019″", worst_suju / ARCSEC <= 0.0195, True)
    c.done()


def test_go4_true_node_central_difference():
    """V-GO4-19 (derived, SKY §3.2, finding F1): at 2029-06-21 00:00 UT SE's true-node speed is an outlier (+0.128223
    °/d against −0.005545 and −0.005840 at ±0.001 d); the series' speed there (a topocentric grid, h = 1/4, has a sample
    on it) is the central difference (250.4421388573 − 250.4435288118) / 0.25 = −0.0055598 °/d. At the range ends the
    difference is one-sided."""
    c = Checker("V-GO4-19 true node")
    t = 2462308.5
    check_printed(c, "the instant", civil(2029, 6, 21, 0, 0), "2462308.5")
    raw = [chart_position(t + dt, "Ra", TRUE)["speedLon"] for dt in (0.0, -0.001, 0.001)]
    check_printed(c, "SE speed at t (the outlier)", raw[0], "0.128223")
    check_printed(c, "SE speed at t − 0.001", raw[1], "-0.005545")
    check_printed(c, "SE speed at t + 0.001", raw[2], "-0.005840")
    lo, hi = chart_position(t - 0.125, "Ra", TRUE)["lon"], chart_position(t + 0.125, "Ra", TRUE)["lon"]
    check_printed(c, "λ(t − 1/8)", lo, "250.4435288118")
    check_printed(c, "λ(t + 1/8)", hi, "250.4421388573")
    check_printed(c, "the working", (hi - lo) / 0.25, "-0.0055598")
    tr = S.transit_series(["Ra", "Ke"], t - 1.0, t + 1.0, TOPO_TRUE, DELHI)
    for b in tr["series"]:
        p = b["patches"][0]
        j = S.instants(p["t0"], p["stepDays"], p["n"]).index(t)
        check_printed(c, b["body"] + " sample speed on the outlier", p["speed"][j], "-0.0055598")
    for start, end, at in ((S.JD_MIN, S.JD_MIN + 1.0, S.JD_MIN), (S.JD_MAX - 1.0, S.JD_MAX, S.JD_MAX)):
        tr = S.transit_series(["Ra"], start, end, TRUE)
        ps = tr["series"][0]["patches"]
        p = ps[0] if at == start else ps[-1]
        j = 0 if at == start else p["n"] - 1
        lo, hi = max(at - 0.125, S.JD_MIN), min(at + 0.125, S.JD_MAX)
        c.eq("one-sided at %r: span" % at, hi - lo, 0.125)
        lam_hi, lam_lo = chart_position(hi, "Ra", TRUE)["lon"], chart_position(lo, "Ra", TRUE)["lon"]
        c.eq("one-sided at %r: speed" % at, p["speed"][j], astro.signed_diff(lam_hi, lam_lo) / (hi - lo))
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §3.9 day range

# SKY §6.1 V-GO4-21: (id, the IST civil day, the printed U0, {body: (true range, samples strictly inside, the reply's
# samples or None)}); a true range is SE's geocentric Lahiri e every minute of the day, unwrapped from e(U0)
DAY_RANGES = (
    ("V-GO4-21a", (2025, 1, 14), "2460689.2708333", {
        "Me": (("-16.0792", "-15.6110"), ("-15.7388",), ("-16.2043", "-15.7388", "-15.2634")),
        "Ve": (("47.0950", "47.1237"), ("47.1036",), None),
        "Mo": (("177.9479", "190.2955"), ("-173.0183",), ("174.5530", "-173.0183", "-160.9008"))}),
    ("V-GO4-21b", (2025, 3, 8), "2460742.2708333", {
        "Me": (("18.1262", "18.1564"), ("18.1451",), ("18.1369", "18.1451", "18.0288"))}),
)


def _minute_scan(u0, bodies):
    """SKY §6.1 V-GO4-21: the chart's geocentric Lahiri e of each body at every minute of [u0, u0 + 1] (1 441
    instants), unwrapped from e(u0): {body: [e unwrapped]}."""
    out = {b: [] for b in bodies}
    for i in range(1441):
        t = u0 + i / 1440.0
        su = chart_position(t, "Su", GEO)["lon"]
        for b in bodies:
            e = astro.signed_diff(chart_position(t, b, GEO)["lon"], su)
            w = out[b]
            w.append(e if not w else w[-1] + S.wrap180(e - w[-1]))
    return out


def _se_e(t, body):
    """The chart's geocentric Lahiri e and eRate of `body` at t."""
    b, su = chart_position(t, body, GEO), chart_position(t, "Su", GEO)
    return astro.signed_diff(b["lon"], su["lon"]), b["speedLon"] - su["speedLon"]


def _samples(b):
    """[(t, e)] of an elongation series' samples, in time order."""
    return [(t, p["e"][j]) for p, j, t in _instants_of(b["patches"])]


def _unwrapped(values):
    out = [S.wrap180(values[0])]
    for x in values[1:]:
        out.append(out[-1] + S.wrap180(x - out[-1]))
    return out


def test_go4_day_range():
    """SKY §3.9, V-GO4-21a, b (derived; SKY §7.1 item 6, §7.2): the oracle's own day range (series.day_range, written
    from SKY §3.9) on the oracle's reply over each civil day at New Delhi, series geocentric, Lahiri, mean nodes, all
    nine with elongation over [U0, U1]. For all eight elongations: [lo, hi] contains the chart's e at every minute of
    the day (1 441 instants, unwrapped from e(U0)), [lo + M, hi − M] lies within the minute range ± M, the samples
    strictly inside the window are at most two, and the |e| range of SKY §3.9 contains |e| at every minute. The tabled
    true ranges agree with the minute scan within 1e-4°, the tabled samples are the reply's; the samples strictly inside
    miss Mercury's day range by more than M and the reply's three overstate it (21a); the Moon's range is unwrapped
    across ±180 (21a); Mercury's e turns inside the day between samples, and the candidates without the extremum miss
    the greatest e by more than M (21b)."""
    c = Checker("V-GO4-21 day range")
    for vid, (y, mo, d), u0_text, rows in DAY_RANGES:
        u0 = civil(y, mo, d, 0, 0, 0.0, IST)
        u1 = u0 + 1.0
        check_printed(c, vid + " U0", u0, u0_text)
        tr = S.transit_series(list(S.CANON), u0, u1, GEO, None, True)
        scan = _minute_scan(u0, list(S.CANON[1:]))
        ranges = {}
        for b in tr["elongation"]:
            body, m, ps = b["body"], b["maxErrorDeg"], b["patches"]
            w = scan[body]
            lo, hi = S.day_range(ps, "e", "eRate", u0, u1, m)
            ranges[body] = (lo, hi)
            tag = "%s %s [%.6f, %.6f]" % (vid, body, lo, hi)
            c.eq(tag + " lo < hi, hi − lo < 360", lo < hi and hi - lo < 360.0, True)
            c.eq(tag + " contains e at every minute (the first minutes outside)",
                 [i for i, x in enumerate(w) if not lo <= x <= hi][:5], [])
            c.eq(tag + " [lo + M, hi − M] within the minute range ± M (%.6f, %.6f)" % (min(w), max(w)),
                 min(w) - m <= lo + m and hi - m <= max(w) + m, True)
            c.eq(tag + " at most two samples strictly inside", len([t for t, _ in _samples(b) if u0 < t < u1]) <= 2,
                 True)
            least, greatest = S.distance_range(lo, hi)
            dist = [abs(S.wrap180(x)) for x in w]
            c.eq(tag + " |e| range [%.6f, %.6f] contains |e| at every minute" % (least, greatest),
                 least <= min(dist) and max(dist) <= greatest, True)
        c.eq(vid + " outside the series: None", S.day_range(tr["elongation"][0]["patches"], "e", "eRate", u0 - 5.0, u1,
                                                            1e-3), None)
        for body, (true_range, inside_text, reply_text) in rows.items():
            b = next(x for x in tr["elongation"] if x["body"] == body)
            w = scan[body]
            for label, got, text in (("true lo", min(w), true_range[0]), ("true hi", max(w), true_range[1])):
                c.close("%s %s %s (the spec's %s)" % (vid, body, label, text), got, float(text), 1e-4)
            samples = _samples(b)
            inside = [e for t, e in samples if u0 < t < u1]
            c.eq("%s %s samples strictly inside" % (vid, body), len(inside), len(inside_text))
            for got, text in zip(inside, inside_text):
                check_printed(c, "%s %s sample inside" % (vid, body), got, text)
            if reply_text is not None:
                c.eq("%s %s reply samples" % (vid, body), len(samples), len(reply_text))
                for (_, got), text in zip(samples, reply_text):
                    check_printed(c, "%s %s reply sample" % (vid, body), got, text)
        me = next(x for x in tr["elongation"] if x["body"] == "Me")
        m_me, w_me = me["maxErrorDeg"], scan["Me"]
        check_printed(c, vid + " M of Me", m_me, "0.003001")
        if vid == "V-GO4-21a":
            ins = [e for t, e in _samples(me) if u0 < t < u1]
            miss = max(min(ins) - min(w_me), max(w_me) - max(ins))
            check_printed(c, vid + " Me: the samples alone miss (°)", miss, "0.34")
            c.eq(vid + " Me: the samples inside miss the day range by more than M", miss > m_me, True)
            reply = [e for _, e in _samples(me)]
            c.eq(vid + " Me: the reply's samples overstate the day range by more than M",
                 min(reply) < min(w_me) - m_me and max(reply) > max(w_me) + m_me, True)
            check_printed(c, vid + " Mo e(U0)", _se_e(u0, "Mo")[0], "177.9479")
            check_printed(c, vid + " Mo e(U1)", _se_e(u1, "Mo")[0], "-169.7045")
            lo, hi = ranges["Mo"]
            c.eq(vid + " Mo: the range is unwrapped across ±180", lo < 180.0 < hi and hi - lo < 360.0, True)
            c.eq(vid + " Mo: greatest |e| 180", S.distance_range(lo, hi)[1], 180.0)
        else:
            check_printed(c, vid + " Me e(U0)", _se_e(u0, "Me")[0], "18.1510")
            check_printed(c, vid + " Me e(U1)", _se_e(u1, "Me")[0], "18.1262")
            lo_t, hi_t = u0, u1  # SE's turn: eRate = 0, bisected until lo_t and hi_t are adjacent doubles
            c.eq(vid + " Me: eRate changes sign in the day", _se_e(lo_t, "Me")[1] > 0 > _se_e(hi_t, "Me")[1], True)
            while (lo_t + hi_t) / 2.0 not in (lo_t, hi_t):
                mid = (lo_t + hi_t) / 2.0
                if _se_e(mid, "Me")[1] > 0:
                    lo_t = mid
                else:
                    hi_t = mid
            check_printed(c, vid + " Me turns at JD", lo_t, "2460742.570408")
            check_printed(c, vid + " Me e at the turn", _se_e(lo_t, "Me")[0], "18.156418")
            ext = [t for t in S.extrema(me["patches"], "e", "eRate") if u0 < t < u1]
            inside = [t for t, _ in _samples(me) if u0 < t < u1]
            c.eq(vid + " Me: one interpolant extremum inside the day, between U0 and the sample inside",
                 (len(ext), len(inside), all(u0 < t < inside[0] for t in ext)), (1, 1, True))
            if ext:
                c.close(vid + " Me: the extremum is a candidate, the greatest", ranges["Me"][1] - m_me,
                        S.wrap180(S.interpolate(me["patches"], "e", "eRate", ext[0], True)), 1e-12)
            without = _unwrapped([S.interpolate(me["patches"], "e", "eRate", t, True) for t in [u0] + inside + [u1]])
            miss = max(w_me) - max(without)
            check_printed(c, vid + " Me: the candidates without the extremum miss the greatest e by (°)", miss,
                          "0.0054")
            c.eq(vid + " Me: that miss is more than M", miss > m_me, True)
    for arc, want in (((-1.0, 2.0), (0.0, 2.0)), ((10.0, 20.0), (10.0, 20.0)), ((-20.0, -10.0), (10.0, 20.0)),
                      ((170.0, 190.0), (170.0, 180.0)), ((-190.0, -175.0), (170.0, 180.0)),
                      ((350.0, 365.0), (0.0, 10.0)), ((-5.0, 185.0), (0.0, 180.0))):
        c.eq("SKY §3.9 |e| range over the arc %r" % (arc,), S.distance_range(*arc), want)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §3.4 bounds


def _bound_check(c, rng, s, label, n=2000):
    """|H − P(t)| ≤ maxErrorDeg (circular) for every body, and |H(e) − e(t)| ≤ its maxErrorDeg, at n random instants
    1800–2400, each from a request [t, t + 1e-6] (the observers cycle through OBSERVERS under topocentric)."""
    worst = {}
    nodes = s["core.nodes.type"]
    for i in range(n):
        t = rng.uniform(S.JD_MIN, S.JD_MAX - 1.0)
        place = OBSERVERS[i % len(OBSERVERS)]
        tr = S.transit_series(list(S.CANON), t, t + 1e-6, s, place, True)  # sets s's sidereal mode
        topo = (place["lon"], place["lat"], place["alt"]) if s["core.positions.topocentric"] else None
        su = astro.body_position(t, "Su", topo, nodes)
        for b in tr["series"]:
            p = astro.body_position(t, b["body"], topo, nodes)
            d = abs(astro.signed_diff(lon_at(tr, b["body"], t), p["lon"])) / b["maxErrorDeg"]
            worst[b["body"]] = max(worst.get(b["body"], 0.0), d)
            if b["body"] != "Su":
                e = next(x for x in tr["elongation"] if x["body"] == b["body"])
                de = abs(astro.signed_diff(e_at(tr, b["body"], t), astro.signed_diff(p["lon"], su["lon"])))
                worst["e" + b["body"]] = max(worst.get("e" + b["body"], 0.0), de / e["maxErrorDeg"])
    for k, v in worst.items():
        c.eq("%s %s: worst |H − P| / maxErrorDeg = %.3f ≤ 1" % (label, k, v), v <= 1.0, True)


def test_go4_bounds_geocentric():
    """SKY §3.4, §3.5 (SKY §7.2): the declared bounds at 2 000 random instants per body, geocentric, both node types."""
    c = Checker("SKY §3.4 bounds, geocentric")
    _bound_check(c, random.Random(4404), GEO, "geo/mean")
    _bound_check(c, random.Random(4405), TRUE, "geo/true")
    c.done()


def test_go4_bounds_topocentric():
    """SKY §3.4, §3.5 (SKY §7.2): the declared bounds at 2 000 random instants per body, topocentric (equator, New
    Delhi, Longyearbyen), both node types."""
    c = Checker("SKY §3.4 bounds, topocentric")
    _bound_check(c, random.Random(4406), TOPO, "topo/mean")
    _bound_check(c, random.Random(4407), TOPO_TRUE, "topo/true")
    c.done()


# SKY §7.1 item 3: geocentric, the worst superior conjunction of each body on the engine's grid k·1 d with its SKY §12
# figure (defl2.py (b), h = 1); topocentric at New Delhi, the worst for the step 1/4 d (defl2.py, defl3.py)
GEO_DEFLECTION_EVENTS = (("Me", 2593392.34, 1.6895e-3), ("Ve", 2581916.57, 6.420e-4), ("Ma", 2477426.42, 9.798e-4),
                         ("Ju", 2499942.36, 3.0668e-3), ("Sa", 2539401.81, 2.4875e-3))
TOPO_DEFLECTION_EVENTS = (("Me", 2576589.84), ("Me", 2434871.50), ("Ve", 2546302.61), ("Ma", 2402551.95),
                          ("Ju", 2463232.86), ("Sa", 2383620.91), ("Sa", 2555654.69))
TRUE_NODE_OUTLIER = 2462308.5  # SKY §3.2, F1: SE's true-node speed is an outlier here
# SKY §3.4: the topocentric Moon's worst close perigee of 2000–2030 (§12 moontopo.py), JD 2451919.844 on the 1/1024-d
# lattice, for the observer at 180° E on the equator; its figure, and the worst of the random intervals
MOON_PERIGEE = 2451919 + 864 / 1024
MOON_PERIGEE_FIGURE = 1.186e-4
MOON_RANDOM_FIGURE = 1.15e-4
EQUATOR_180E = {"lat": 0.0, "lon": 180.0, "alt": 0.0}


def _probe(body, ev, s, place, half=2.0):
    """SKY §7.1 item 3: the series of `body` over [ev − 2, ev + 2] under s; the worst |H − P| (circular) evaluated
    every 1/1024 d over ±half d of ev (an error peak falls near s = 1/3 of a step, between the points of a coarser
    probe); and the series."""
    tr = S.transit_series([body], ev - 2.0, ev + 2.0, s, place)
    worst = 0.0
    n = round(half * 1024)
    for k in range(-n, n + 1):
        t = ev + k / 1024.0
        worst = max(worst, abs(astro.signed_diff(lon_at(tr, body, t), chart_position(t, body, s, place)["lon"])))
    return worst, tr


def test_go4_deflection_and_outlier_probes():
    """SKY §7.1 item 3 (SKY §7.2): every probe evaluated every 1/1024 d over ±2 d of its instant unless stated,
    |H − P| ≤ M_B.
    Geocentric, the worst superior conjunction of each body on the engine's grid k·1 d: the probe also finds at least
    95% of the SKY §12 figure (it is at the peak). Topocentric at New Delhi, the worst events for the step 1/4 d. The
    topocentric Moon at the close perigee of SKY §3.4 (observer at 180° E on the equator), every 1/1024 d over
    ±0.5 d: at least 95% of 1.186e-4, more than the random intervals' 1.15e-4, at most M_Mo. The true-node outlier at
    JD 2462308.5 in both bases, the topocentric grid (h = 1/4) putting a sample on it."""
    c = Checker("SKY §3.4 deflection probes")
    for body, ev, figure in GEO_DEFLECTION_EVENTS:
        worst, tr = _probe(body, ev, GEO, DELHI)
        m = tr["series"][0]["maxErrorDeg"]
        c.eq("%s %r geo: worst %.4e ≤ M_B %g" % (body, ev, worst, m), worst <= m, True)
        c.eq("%s %r geo: worst %.4e ≥ 95%% of the figure %g" % (body, ev, worst, figure), worst >= 0.95 * figure, True)
    for body, ev in TOPO_DEFLECTION_EVENTS:
        worst, tr = _probe(body, ev, TOPO, DELHI)
        m = tr["series"][0]["maxErrorDeg"]
        c.eq("%s %r topo New Delhi: worst %.4e ≤ M_B %g" % (body, ev, worst, m), worst <= m, True)
    worst, tr = _probe("Mo", MOON_PERIGEE, TOPO, EQUATOR_180E, half=0.5)
    m = tr["series"][0]["maxErrorDeg"]
    tag = "Mo %r topo 0° N 180° E: worst %.4e" % (MOON_PERIGEE, worst)
    c.eq("%s ≤ M_Mo %g" % (tag, m), worst <= m, True)
    c.eq("%s ≥ 95%% of the figure %g" % (tag, MOON_PERIGEE_FIGURE), worst >= 0.95 * MOON_PERIGEE_FIGURE, True)
    c.eq("%s > the random intervals' %g" % (tag, MOON_RANDOM_FIGURE), worst > MOON_RANDOM_FIGURE, True)
    for s in (TRUE, TOPO_TRUE):
        worst, tr = _probe("Ra", TRUE_NODE_OUTLIER, s, DELHI)
        tag = "Ra %r %s" % (TRUE_NODE_OUTLIER, "topo New Delhi" if s["core.positions.topocentric"] else "geo")
        m = tr["series"][0]["maxErrorDeg"]
        c.eq("%s: worst %.4e ≤ M_B %g" % (tag, worst, m), worst <= m, True)
        if s["core.positions.topocentric"]:
            c.eq(tag + ": a sample on the outlier", any(TRUE_NODE_OUTLIER in S.instants(p["t0"], p["stepDays"], p["n"])
                                                        for p in tr["series"][0]["patches"]), True)
    c.done()


# SKY §3.4 "The edge patches": the windows of the probe at the two range ends, and the true node's worst |H − P| in its
# edge patch there, measured at S = jdUtMin and E = jdUtMax, geocentric and topocentric (New Delhi)
EDGE_WINDOWS = (("low", S.JD_MIN, S.JD_MIN + 2.0), ("high", S.JD_MAX - 2.0, S.JD_MAX))
TRUE_NODE_EDGE_FIGURES = {("geo", "low"): 1.69e-4, ("geo", "high"): 5.35e-5, ("topo", "low"): 7.53e-5,
                          ("topo", "high"): 2.63e-5}


def _edge_worst(tr, s, edge):
    """SKY §7.1 item 3, the edge patches: for every series and elongation of tr, its edge patch at the `edge` end
    ('low': the first patch; 'high': the last) and the worst |H − P| (circular) at the instants k/1024 d inside that
    patch, against the chart's position function under s (New Delhi when topocentric).
    {key: ((t0, stepDays, n), worst, maxErrorDeg)}, keyed by body, and 'e' + body for an elongation."""
    exact = {}

    def lon(t, body):
        if (t, body) not in exact:
            exact[t, body] = chart_position(t, body, s, DELHI)["lon"]
        return exact[t, body]

    out = {}
    for prefix, items in (("", tr["series"]), ("e", tr["elongation"])):
        for b in items:
            p = b["patches"][0 if edge == "low" else -1]
            t0, h = p["t0"], p["stepDays"]
            worst = 0.0
            for k in range(math.ceil(t0 * 1024), math.floor((t0 + h) * 1024) + 1):
                t = k / 1024.0
                if prefix:
                    got, want = e_at(tr, b["body"], t), astro.signed_diff(lon(t, b["body"]), lon(t, "Su"))
                else:
                    got, want = lon_at(tr, b["body"], t), lon(t, b["body"])
                worst = max(worst, abs(astro.signed_diff(got, want)))
            out[prefix + b["body"]] = ((t0, h, p["n"]), worst, b["maxErrorDeg"])
    return out


def test_go4_edge_patches():
    """SKY §3.4 "The edge patches", §3.8 "Range ends", §7.1 item 3 (SKY §7.2, §10 R35): the series over
    [jdUtMin, jdUtMin + 2] and [jdUtMax − 2, jdUtMax], all nine with their elongations, true nodes, geocentric and
    topocentric (New Delhi), against the chart's position function every 1/1024 d inside each body's edge patch (n = 2,
    starting at jdUtMin or ending at jdUtMax; SKY §2.1). Every series and elongation stays within its maxErrorDeg, and
    the probe finds at least 95% of each of the true node's four figures, where its speed at the range end is a
    one-sided difference (SKY §3.2): 1.69e-4 (low) and 5.35e-5 (high) geocentric, 7.53e-5 and 2.63e-5 topocentric."""
    c = Checker("SKY §3.4 edge patches")
    keys = sorted(S.CANON + tuple("e" + b for b in S.CANON[1:]))
    for s in (TRUE, TOPO_TRUE):
        basis = "topo" if s["core.positions.topocentric"] else "geo"
        for edge, start, end in EDGE_WINDOWS:
            tr = S.transit_series(list(S.CANON), start, end, s, DELHI, True)
            measured = _edge_worst(tr, s, edge)
            tag = "%s %s" % (basis, edge)
            c.eq(tag + ": every series and elongation is probed", sorted(measured), keys)
            for key, ((t0, h, n), worst, bound) in sorted(measured.items()):
                c.eq("%s %s: an edge patch" % (tag, key), (n, t0 if edge == "low" else t0 + h),
                     (2, start if edge == "low" else end))
                c.eq("%s %s: worst %.4e within the bound %g" % (tag, key, worst, bound), worst <= bound, True)
            figure = TRUE_NODE_EDGE_FIGURES[basis, edge]
            worst = measured["Ra"][1]
            c.eq("%s Ra (true node): worst %.4e at least 95%% of SKY §3.4's %g" % (tag, worst, figure),
                 worst >= 0.95 * figure, True)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §3.10 true stars

# SKY §3.10: the Sun's passage of each star-anchored ayanāṃśa's reference star (mode, passage JD, the swing printed for
# that passage in arcseconds: the largest |SE's own ayanāṃśa − AC §2.2.1 (1)| every 1/1440 d over the passage ± 1 d,
# SKY §12 `irsky-c3/swing3.py`). None for TRUE_CITRA: Spica's swing peaks 2.07 d from the passage, outside the probe's
# ± 1 d, so the TRUE_CITRA probe checks the figures and bounds alone (SKY §3.10).
TRUE_STAR_PASSAGES = (("TRUE_PUSHYA", 2461253.815, 2.668), ("TRUE_REVATI", 2460775.347, 1.095),
                      ("TRUE_CITRA", 2460965.823, None))
TRUE_STAR_BODIES = ("Su", "Mo", "Ju", "Ra")
PA1_RATES = {"sunLon": "sunSpeed", "moonLon": "moonSpeed", "elong": "elongRate", "yogaSum": "yogaRate"}
# SKY §3.10 "Measured under C1", the whole table as printed: the engine's worst |H − P| every 1/1024 d over the passage
# ± 1 d, per mode, basis (GO4 geocentric, GO4 topocentric at New Delhi, PA1 under 'chart') and channel (Ra: mean node).
TRUE_STAR_FIGURES = {
    "TRUE_PUSHYA": {"geo": {"Su": 3.762e-8, "Mo": 6.816e-6, "Ju": 1.503e-7, "Ra": 5.730e-9},
                    "topo": {"Su": 2.631e-5, "Mo": 7.814e-5, "Ju": 4.791e-6, "Ra": 9.329e-9},
                    "PA1": {"sunLon": 8.874e-9, "moonLon": 1.188e-6, "yogaSum": 1.183e-6, "elong": 1.193e-6}},
    "TRUE_REVATI": {"geo": {"Su": 3.626e-8, "Mo": 1.821e-5, "Ju": 2.703e-9, "Ra": 2.899e-9},
                    "topo": {"Su": 2.726e-5, "Mo": 7.120e-5, "Ju": 4.633e-6, "Ra": 2.492e-8},
                    "PA1": {"sunLon": 8.939e-9, "moonLon": 9.206e-7, "yogaSum": 9.124e-7, "elong": 9.287e-7}},
    "TRUE_CITRA": {"geo": {"Su": 4.810e-8, "Mo": 1.800e-5, "Ju": 4.906e-9, "Ra": 4.520e-9},
                   "topo": {"Su": 2.669e-5, "Mo": 7.182e-5, "Ju": 5.945e-6, "Ra": 1.107e-8},
                   "PA1": {"sunLon": 1.084e-8, "moonLon": 9.645e-7, "yogaSum": 9.565e-7, "elong": 9.725e-7}},
}
# SKY §3.10 "What the tests hold": the probe finds at least 95% of each figure from 1e-7 up. Below it the twins' SE
# builds (sweph 2.10.04, pyswisseph 2.10.03) part, by factors of 0.25 to 1.19, so those figures are not checked.
TRUE_STAR_FIGURE_FLOOR = 1e-7


def _true_star_worst(mode, ev):
    """SKY §3.10: the worst |H − P| (circular) every 1/1024 d over ev ± 1 d under `mode` with calendarAyanamsa 'chart'
    and mean nodes: GO4 Su, Mo, Ju, Ra and the elongations of Mo, Ju, Ra (keyed 'e' + body) in each basis, and PA1's
    four angle channels on the calendar basis. {basis: {channel: (worst, the series' maxErrorDeg)}}."""
    out = {}
    lattice = [ev + k / 1024.0 for k in range(-1024, 1025)]
    for basis in ("geo", "topo"):
        s = S.settings({"core.ayanamsa.mode": mode, "panchanga.calendarAyanamsa": "chart",
                        "core.positions.topocentric": basis == "topo"})
        tr = S.transit_series(list(TRUE_STAR_BODIES), ev - 1.0, ev + 1.0, s, DELHI, True)
        bound = {b["body"]: b["maxErrorDeg"] for b in tr["series"]}
        bound.update(("e" + b["body"], b["maxErrorDeg"]) for b in tr["elongation"])
        worst = dict.fromkeys(bound, 0.0)
        for t in lattice:
            exact = {b: chart_position(t, b, s, DELHI)["lon"] for b in TRUE_STAR_BODIES}
            for b in TRUE_STAR_BODIES:
                worst[b] = max(worst[b], abs(astro.signed_diff(lon_at(tr, b, t), exact[b])))
                if b != "Su":
                    e = astro.signed_diff(exact[b], exact["Su"])
                    worst["e" + b] = max(worst["e" + b], abs(astro.signed_diff(e_at(tr, b, t), e)))
        out[basis] = {k: (worst[k], bound[k]) for k in bound}
    s = S.settings({"core.ayanamsa.mode": mode, "panchanga.calendarAyanamsa": "chart"})
    sm = S.sun_moon_series(ev - 1.0, ev + 1.0, s)
    cs = S.cal_settings(s)
    worst = dict.fromkeys(PA1_RATES, 0.0)
    for t in lattice:
        su, mo = chart_position(t, "Su", cs)["lon"], chart_position(t, "Mo", cs)["lon"]
        exact = {"sunLon": su, "moonLon": mo, "elong": astro.norm(mo - su), "yogaSum": astro.norm(su + mo)}
        for ch, rate in PA1_RATES.items():
            h = S.interpolate(sm["patches"], ch, rate, t, True)
            worst[ch] = max(worst[ch], abs(astro.signed_diff(h, exact[ch])))
    out["PA1"] = {ch: (w, sm["maxErrorDeg"]) for ch, w in worst.items()}
    return out


def _swing(mode, ev):
    """The largest |SE's own ayanāṃśa (get_ayanamsa_ex_ut, SEFLG_SWIEPH) − AC §2.2.1 (1)| every 1/1440 d over ev ± 1 d
    under `mode`, in arcseconds (SKY §12 `irsky-c3/swing3.py`)."""
    astro.apply_sidereal_mode(S.settings({"core.ayanamsa.mode": mode}))
    return max(abs(swe.get_ayanamsa_ex_ut(t, swe.FLG_SWIEPH)[1] - astro.ayanamsa(t))
               for t in (ev + k / 1440.0 for k in range(-1440, 1441))) * 3600.0


def test_true_star_passages():
    """SKY §3.10, §7.1 item 3 (SKY §7.2) under Port-C ruling C1, which is SKY's ruling R17 option (a): the star-anchored
    ayanāṃśa leaves out the Sun's deflection of its star (AC §2.2.1), so the cases pinned at the passages become bounds
    (SKY §10 R17). At the Sun's passage of the reference star of TRUE_PUSHYA (JD 2461253.815), TRUE_REVATI
    (JD 2460775.347) and TRUE_CITRA (JD 2460965.823), the worst |H − P| every 1/1024 d over the passage ± 1 d stays
    within the series' maxErrorDeg: GO4 Su, Mo, Ju, Ra and their elongations in both bases (New Delhi for topocentric),
    and PA1's sunLon, moonLon, elong and yogaSum with calendarAyanamsa 'chart'. The probe measures: it finds at least
    95% of each figure of SKY §3.10's table from 1e-7 up (SKY §10 R26). The passage is there: SE's own ayanāṃśa leaves
    (1) by at least 95% of the swing printed for it."""
    c = Checker("SKY §3.10 true-star passages (C1)")
    go4 = sorted(TRUE_STAR_BODIES + ("eMo", "eJu", "eRa"))
    channels = {"geo": go4, "topo": go4, "PA1": sorted(PA1_RATES)}
    for mode, ev, swing in TRUE_STAR_PASSAGES:
        if swing is not None:
            got = _swing(mode, ev)
            c.eq("%s: SE's own ayanāṃśa leaves (1) by %.3f″, at least 95%% of SKY's %g″" % (mode, got, swing),
                 got >= 0.95 * swing, True)
        measured = _true_star_worst(mode, ev)
        c.eq("%s: every channel is probed" % mode, {b: sorted(row) for b, row in measured.items()}, channels)
        for basis, row in measured.items():
            for ch, (worst, bound) in row.items():
                c.eq("%s %s %s: worst %.4e within the bound %g" % (mode, basis, ch, worst, bound), worst <= bound, True)
        for basis, row in TRUE_STAR_FIGURES[mode].items():
            for ch, figure in row.items():
                if figure >= TRUE_STAR_FIGURE_FLOOR:
                    worst = measured[basis][ch][0]
                    c.eq("%s %s %s: worst %.4e at least 95%% of SKY §3.10's %g" % (mode, basis, ch, worst, figure),
                         worst >= 0.95 * figure, True)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §4 PA1

BIRTH01 = S.settings({"core.ayanamsa.mode": "RAMAN"})  # chart RAMAN, calendar LAHIRI (PC BIRTH-01)


def test_pa1_samples_and_basis():
    """SKY §4.1, §4.3 (SKY §7.1 PA1): every channel at every sample is its definition on the calendar basis; phaseK is
    the chart's bodies.Mo.phase.illuminatedFraction at the same instant under geocentric settings; the basis echo
    (BIRTH-01: calendarAyanamsa LAHIRI, topocentric false); topocentric settings (the place's only effect) change
    nothing."""
    c = Checker("SKY §4 PA1 samples")
    start, end = 2460676.3, 2460679.6
    sm = S.sun_moon_series(start, end, GEO)
    c.eq("echo", {k: v for k, v in sm.items() if k != "patches"},
         {"start": start, "end": end, "calendarAyanamsa": "LAHIRI", "topocentric": False, "maxErrorDeg": 1e-5,
          "maxErrorPhase": 1e-6})
    c.eq("grid h = 1/4", [(p["t0"], p["stepDays"], p["n"]) for p in sm["patches"]], S.grid(start, end, 0.25))
    bad = []
    for p, j, t in _instants_of(sm["patches"]):
        su, mo = chart_position(t, "Su", GEO), chart_position(t, "Mo", GEO)
        chart = astro.chart_bodies(t, DELHI["lat"], DELHI["lon"], 0.0, astro.sky_settings())
        want = {"sunLon": su["lon"], "sunSpeed": su["speedLon"], "moonLon": mo["lon"], "moonSpeed": mo["speedLon"],
                "elong": astro.norm(mo["lon"] - su["lon"]), "elongRate": mo["speedLon"] - su["speedLon"],
                "yogaSum": astro.norm(su["lon"] + mo["lon"]), "yogaRate": su["speedLon"] + mo["speedLon"],
                "phaseK": chart["Mo"]["phase"]["illuminatedFraction"]}
        bad += ["%s at %r" % (k, t) for k, v in want.items() if p[k][j] != v]
    c.eq("channels = definitions, phaseK = the chart's", bad, [])
    b01 = S.sun_moon_series(start, end, BIRTH01)
    c.eq("BIRTH-01 basis", (b01["calendarAyanamsa"], b01["topocentric"]), ("LAHIRI", False))
    c.eq("BIRTH-01 = default (calendar LAHIRI both)", b01, sm)
    c.eq("topocentric settings change nothing", S.sun_moon_series(start, end, TOPO), sm)
    chart = S.sun_moon_series(start, end, S.settings({"core.ayanamsa.mode": "RAMAN",
                                                       "panchanga.calendarAyanamsa": "chart"}))
    c.eq("calendar 'chart' resolves to the chart's mode", chart["calendarAyanamsa"], "RAMAN")
    c.eq("calendar RAMAN moves the longitudes", chart["patches"][0]["sunLon"] != sm["patches"][0]["sunLon"], True)
    c.eq("calendar RAMAN keeps phaseK (ψ is frame-free)",
         max(abs(a - b) for a, b in zip(chart["patches"][0]["phaseK"], sm["patches"][0]["phaseK"])) < 1e-12, True)
    c.done()


def _pa1_crossing(s, values, rates, target, guess):
    sm = S.sun_moon_series(guess - 1.0, guess + 1.0, s)
    return crossing(sm, values, rates, target, guess - 0.5, guess + 0.5)


# (id, settings, channel, rate, target, published instant (civil), offset, tolerance (s), the spec's H crossing)
PA1_INSTANTS = (
    ("V-PA1-01 PAC-PH new moon", GEO, "elong", "elongRate", 0.0, (2026, 12, 9, 6, 22), IST, 60.0,
     (2026, 12, 9, 6, 21, "51.49")),
    ("V-PA1-02 PAC-PH first quarter", GEO, "elong", "elongRate", 90.0, (2026, 1, 26, 10, 17), IST, 60.0,
     (2026, 1, 26, 10, 17, "23.78")),
    ("V-PA1-03 BIRTH-01 Vaidhṛti ends", BIRTH01, "yogaSum", "yogaRate", 0.0, (2025, 1, 14, 4, 39), IST, 60.0,
     (2025, 1, 14, 4, 38, "55.66")),
    ("V-PA1-04 BIRTH-01 Moon enters Karka", BIRTH01, "moonLon", "moonSpeed", 90.0, (2025, 1, 14, 4, 19), IST, 60.0,
     (2025, 1, 14, 4, 19, "30.33")),
    ("V-PA1-05 Śūla ends", GEO, "yogaSum", "yogaRate", 120.0, (2026, 6, 15, 8, 56), IST, 60.0,
     (2026, 6, 15, 8, 55, "45.72")),
    ("V-PA1-06 Mṛgaśirā ends", GEO, "moonLon", "moonSpeed", dms(66, 40, 0), (2026, 6, 15, 19, 8), IST, 60.0,
     (2026, 6, 15, 19, 8, "38.28")),
)


def test_pa1_published_instants():
    """V-PA1-01..06 (published, PAC-PH and Drik Panchang, IST to the minute): the crossing of the interpolant, found by
    bisection, within 60 s (SKY §6.2); the spec's H crossings reproduced to 0.005 s."""
    c = Checker("V-PA1-01..06 instants")
    for vid, s, values, rates, target, (y, mo, d, hh, mm), off, tol, (hy, hmo, hd, hhh, hmm, hss) in PA1_INSTANTS:
        pub = civil(y, mo, d, hh, mm, 0.0, off)
        t = _pa1_crossing(s, values, rates, target, pub)
        c.close(vid + " within %g s of %s" % (tol, fmt(pub, off)), t, pub, tol * SEC)
        val, half = printed(hss)
        c.close(vid + " = the spec's %02d:%02d:%s" % (hhh, hmm, hss), t, civil(hy, hmo, hd, hhh, hmm, val, off),
                half * SEC)
    chart_basis = S.settings({"core.ayanamsa.mode": "RAMAN", "panchanga.calendarAyanamsa": "chart"})
    t = _pa1_crossing(chart_basis, "yogaSum", "yogaRate", 0.0, civil(2025, 1, 13, 23, 51, 47.0, IST))
    c.close("V-PA1-03 on the chart basis RAMAN: 2025-01-13 23:51:47 IST", t, civil(2025, 1, 13, 23, 51, 47.0, IST),
            0.5 * SEC)
    c.done()


def test_pa1_sun_ingress_pac():
    """V-PA1-07 (derived from published): the Sun 8 → 9 (sunLon = 270) from the PAC-NL26 rows, E13A-X `PAC-SU-2026`
    2026-01-14T09:38:28.8 TT = 09:37:19.9 UT, within 10 s (E13A-X's tolerance for Sun crossings, E13a.json); the spec's
    H crossing 09:37:20.3 UT reproduced."""
    c = Checker("V-PA1-07 Sun ingress")
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E13a.json"), encoding="utf-8") as f:
        e13 = {v["id"]: v for v in json.load(f)["vectors"]}["PAC-SU-2026"]
    ev = next(e for e in e13["expected"]["events"] if e["kind"] == "sign" and (e["from"], e["to"]) == (8, 9))
    c.eq("E13A-X instant", (ev["tt"], ev["jdTt"]), ("2026-01-14T09:38:28.8", 2461054.901722))
    tol = e13["tolerance"]["events"]["Su"]["crossingSeconds"]
    c.eq("E13A-X tolerance (s)", tol, 10)
    pub = tt_to_ut(ev["jdTt"])
    c.close("TT → UT = 09:37:19.9", pub, civil(2026, 1, 14, 9, 37, 19.9), 0.05 * SEC)
    t = _pa1_crossing(GEO, "sunLon", "sunSpeed", 270.0, pub)
    c.close("V-PA1-07 within 10 s", t, pub, tol * SEC)
    c.close("V-PA1-07 = the spec's 09:37:20.3 UT", t, civil(2026, 1, 14, 9, 37, 20.3), 0.05 * SEC)
    c.done()


def test_pa1_phase_k():
    """V-PA1-08, 09 (published): phaseK at MEEUS Example 48.a (1992-04-12 0h TD; k = 0.6786 ± 5e-5, JPL Horizons
    0.6785466 ± 3e-5) and at E5-PH-05 (2025-01-06 23:56 UT; JPL Horizons 0.5012358 ± 3e-5); the spec's instant, ΔT and
    H values reproduced."""
    c = Checker("V-PA1-08, 09 phaseK")
    t8 = tt_to_ut(swe.julday(1992, 4, 12, 0.0))
    check_printed(c, "V-PA1-08 jd_ut", t8, "2448724.4993226")
    check_printed(c, "V-PA1-08 ΔT (s)", (swe.julday(1992, 4, 12, 0.0) - t8) / SEC, "58.53")
    t9 = civil(2025, 1, 6, 23, 56)
    for vid, t, refs, col in (("V-PA1-08", t8, ((0.6786, 5e-5, "MEEUS"), (0.6785466, 3e-5, "JPL-HZ")), "0.6785630"),
                              ("V-PA1-09", t9, ((0.5012358, 3e-5, "JPL-HZ"),), "0.5012356")):
        sm = S.sun_moon_series(t - 1.0, t + 1.0, GEO)
        k = S.interpolate(sm["patches"], "phaseK", "phaseKRate", t, False)
        for exp, tol, src in refs:
            c.close("%s against %s" % (vid, src), k, exp, tol)
        check_printed(c, vid + " H", k, col)
    c.done()


def test_pa1_phase_k_rate_worked():
    """V-PA1-10 (derived): k̇ at the V-PA1-09 instant (2025-01-06 23:56:00 UT, JD 2460682.49722222; SKY §6.2) by the
    SKY §4.4 formula, with the spec's working: the inputs (SE geocentric, Lahiri), c, ψ, ċ (here by a numerical
    derivative of u), ρ, i and k reproduced to their printed digits, k̇ = 0.1139302 /d, and a central difference of k
    over ±0.001 d within 2e-8 of it (the spec: agreement 1.2e-8)."""
    c = Checker("V-PA1-10 phaseKRate")
    t = civil(2025, 1, 6, 23, 56)  # the V-PA1-09 instant
    check_printed(c, "the instant", t, "2460682.49722222")
    su, mo = chart_position(t, "Su", GEO), chart_position(t, "Mo", GEO)
    astro.apply_sidereal_mode(GEO)
    sx = S.position(t, swe.SUN, S.FLAGS)
    mx = S.position(t, swe.MOON, S.FLAGS)
    c.eq("SKY position = the chart's (lon, lat, distance, speeds)",
         [(x["lon"], x["lat"], x["distanceAu"], x["speedLon"], x["speedLat"]) for x in (sx, mx)],
         [(x["lon"], x["lat"], x["distanceAu"], x["speedLon"], x["speedLat"]) for x in (su, mo)])
    for label, got, text in (("Sun λ", sx["lon"], "262.7209584"), ("Sun β", sx["lat"], "9.21e-6"),
                             ("R", sx["distanceAu"], "0.9833409495"), ("Sun λ̇", sx["speedLon"], "1.0191510"),
                             ("Sun β̇", sx["speedLat"], "3.618e-5"), ("Ṙ", sx["speedDist"], "1.14585e-5"),
                             ("Moon λ", mx["lon"], "352.7182624"), ("Moon β", mx["lat"], "1.4385621"),
                             ("D", mx["distanceAu"], "0.0024762869"), ("Moon λ̇", mx["speedLon"], "14.0790111"),
                             ("Moon β̇", mx["speedLat"], "1.1937797"), ("Ḋ", mx["speedDist"], "-3.1269e-6")):
        check_printed(c, label, got, text)

    def unit(p):
        lam, bet = math.radians(p["lon"]), math.radians(p["lat"])
        return [math.cos(bet) * math.cos(lam), math.cos(bet) * math.sin(lam), math.sin(bet)]

    def unit_rate(p, dt=1e-4):  # a numerical derivative of u, independent of the formula's u̇
        q = dict(p, lon=p["lon"] + p["speedLon"] * dt, lat=p["lat"] + p["speedLat"] * dt)
        r = dict(p, lon=p["lon"] - p["speedLon"] * dt, lat=p["lat"] - p["speedLat"] * dt)
        return [(a - b) / (2 * dt) for a, b in zip(unit(q), unit(r))]

    us, um = unit(sx), unit(mx)
    cc = sum(a * b for a, b in zip(um, us))
    dc = sum(a * b for a, b in zip(unit_rate(mx), us)) + sum(a * b for a, b in zip(um, unit_rate(sx)))
    r, d = sx["distanceAu"], mx["distanceAu"]
    rho = math.sqrt(r * r + d * d - 2 * r * d * cc)
    check_printed(c, "c", cc, "4.7043e-5")
    check_printed(c, "ψ", math.degrees(math.acos(cc)), "89.99730")
    check_printed(c, "ċ", dc, "-0.2278657")
    check_printed(c, "ρ", rho, "0.9833440")
    check_printed(c, "i", math.degrees(math.acos((d - r * cc) / rho)), "89.85841")
    phase = astro.moon_phase(sx, mx, "geocentric")
    check_printed(c, "k", phase["illuminatedFraction"], "0.5012356")
    rate = S.phase_k_rate(sx, mx)
    check_printed(c, "k̇", rate, "0.1139302")

    def k(at):
        return astro.moon_phase(S.position(at, swe.SUN, S.FLAGS), S.position(at, swe.MOON, S.FLAGS))[
            "illuminatedFraction"]

    c.close("central difference ±0.001 d", (k(t + 0.001) - k(t - 0.001)) / 0.002, rate, 2e-8)
    c.done()


def test_pa1_bounds_and_rate():
    """SKY §4.5, §4.4 (SKY §7.2): at 2 000 random instants 1800–2400 the interpolated sunLon, moonLon, elong and yogaSum
    lie within maxErrorDeg of the exact values and phaseK within maxErrorPhase; at each instant the analytic phaseKRate
    is within 1e-6 /d of a central difference of k over ±0.001 d."""
    c = Checker("SKY §4.5 PA1 bounds")
    rng = random.Random(4408)
    worst = {}
    for _ in range(2000):
        t = rng.uniform(S.JD_MIN + 0.01, S.JD_MAX - 1.0)
        sm = S.sun_moon_series(t, t + 1e-6, GEO)
        su, mo = S.position(t, swe.SUN, S.FLAGS), S.position(t, swe.MOON, S.FLAGS)
        exact = {"sunLon": su["lon"], "moonLon": mo["lon"], "elong": astro.norm(mo["lon"] - su["lon"]),
                 "yogaSum": astro.norm(su["lon"] + mo["lon"])}
        for ch, v in exact.items():
            h = S.interpolate(sm["patches"], ch, PA1_RATES[ch], t, True)
            worst[ch] = max(worst.get(ch, 0.0), abs(astro.signed_diff(h, v)) / sm["maxErrorDeg"])
        k = S.interpolate(sm["patches"], "phaseK", "phaseKRate", t, False)
        worst["phaseK"] = max(worst.get("phaseK", 0.0),
                              abs(k - astro.moon_phase(su, mo)["illuminatedFraction"]) / sm["maxErrorPhase"])
        ka = astro.moon_phase(S.position(t + 0.001, swe.SUN, S.FLAGS), S.position(t + 0.001, swe.MOON, S.FLAGS))
        kb = astro.moon_phase(S.position(t - 0.001, swe.SUN, S.FLAGS), S.position(t - 0.001, swe.MOON, S.FLAGS))
        cd = (ka["illuminatedFraction"] - kb["illuminatedFraction"]) / 0.002
        worst["phaseKRate"] = max(worst.get("phaseKRate", 0.0), abs(S.phase_k_rate(su, mo) - cd) / 1e-6)
    for ch, v in worst.items():
        c.eq("%s: worst / bound = %.3f ≤ 1" % (ch, v), v <= 1.0, True)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §5 GO6, DA4


def test_house_from_vectors():
    """SKY §6.3: V-GO6-01..04 and V-DA4-01..04, 06 (published: PD 26.2, AstroSage's Sade Sati rows, MC 6.31 with the
    Pīyūṣadhārā p. 342, Tiwari p. 158), V-DA4-05 (derived from published: the MC 6.31 pairs), V-GO6-05 (derived from
    the display spec's 1-based vectors) and V-GO6-06 (the domain, derived)."""
    c = Checker("SKY §6.3 GO6, DA4")
    c.eq("V-GO6-01 PD 26.2 the 1st (ādya)", [S.house_from(s, s) for s in range(12)], [1] * 12)
    c.eq("V-GO6-02 Saturn in Aquarius, Rising (12th)", S.house_from(10, 11), 12)
    c.eq("V-GO6-03 Saturn in Pisces, Peak (1st)", S.house_from(11, 11), 1)
    c.eq("V-GO6-04 Saturn in Aries, Setting (2nd)", S.house_from(0, 11), 2)
    c.eq("V-DA4-01 Ar–Sc 6/8", S.lord_relation(0, 7), {"bFromA": 8, "aFromB": 6})
    c.eq("V-DA4-02 Ta–Li 6/8", S.lord_relation(1, 6), {"bFromA": 6, "aFromB": 8})
    c.eq("V-DA4-03 Cp–Aq 2/12", S.lord_relation(9, 10), {"bFromA": 2, "aFromB": 12})
    c.eq("V-DA4-04 Pi–Le 6/8", S.lord_relation(11, 4), {"bFromA": 6, "aFromB": 8})
    c.eq("V-DA4-04 Ar–Sg 5/9", S.lord_relation(0, 8), {"bFromA": 9, "aFromB": 5})
    c.eq("V-DA4-04 Pi–Ar 2/12", S.lord_relation(11, 0), {"bFromA": 2, "aFromB": 12})
    pairs = [S.lord_relation(a, b) for a in range(12) for b in range(12) if a != b]
    c.eq("V-DA4-05 MC 6.31: every distinct pair sums to 14 (132)",
         (len(pairs), [r for r in pairs if r["bFromA"] + r["aFromB"] != 14]), (132, []))
    c.eq("V-DA4-05 the doṣa pairs occur", {(r["bFromA"], r["aFromB"]) for r in pairs} >= {(6, 8), (8, 6), (9, 5),
                                                                                         (5, 9), (2, 12), (12, 2)},
         True)
    c.eq("V-DA4-06 Tiwari 1/1", S.lord_relation(3, 3), {"bFromA": 1, "aFromB": 1})
    c.eq("V-DA4-06 Tiwari 3/11", S.lord_relation(0, 2), {"bFromA": 3, "aFromB": 11})
    c.eq("V-DA4-06 Tiwari 4/10", S.lord_relation(0, 3), {"bFromA": 4, "aFromB": 10})
    c.eq("V-DA4-06 Tiwari 7/7", S.lord_relation(0, 6), {"bFromA": 7, "aFromB": 7})
    for (s1, l1), h in (((1, 3), 11), ((3, 3), 1), ((2, 3), 12), ((12, 1), 12), ((1, 12), 2), ((7, 7), 1)):
        c.eq("V-GO6-05 DSP (%d, %d) → %d" % (s1, l1, h), S.house_from(s1 - 1, l1 - 1), h)

    def refused(fn, *args):
        try:
            fn(*args)
        except ValueError as e:
            return str(e)
        return None

    for args, name in (((-1, 0), "sign"), ((12, 0), "sign"), ((1.5, 0), "sign"), ((math.nan, 0), "sign"),
                       ((0, "3"), "refSign"), ((math.inf, 0), "sign"), ((True, 0), "sign"), ((12, 13), "sign"),
                       ((0, -1), "refSign")):
        c.eq("V-GO6-06 houseFrom%r" % (args,), refused(S.house_from, *args), "%s must be a sign index 0..11" % name)
    for args, name in (((-1, 0), "aSign"), ((0, 12), "bSign"), ((0.5, 13), "aSign")):
        c.eq("V-GO6-06 lordRelation%r" % (args,), refused(S.lord_relation, *args),
             "%s must be a sign index 0..11" % name)
    c.eq("V-GO6-06 houseFrom(−0, 0)", S.house_from(-0.0, 0), 1)
    c.eq("integral float accepted", S.house_from(5.0, 2), 4)
    c.done()


def test_house_from_all_pairs():
    """SKY §5.1, §7.3: all 144 pairs against ((s − r) mod 12) + 1 written here and against the oracle's own gocara count
    transits.house (reference first, T §0.1); the identities."""
    c = Checker("SKY §5.1 all pairs")
    for s in range(12):
        for r in range(12):
            h = S.house_from(s, r)
            c.eq("houseFrom(%d, %d)" % (s, r), (h, transits.house(r, s)), ((s - r) % 12 + 1,) * 2)
            c.eq("houseFrom(r + n − 1, r) = n", S.house_from((r + h - 1) % 12, r), h)
            rel = S.lord_relation(s, r)
            c.eq("lordRelation(%d, %d)" % (s, r), rel, {"bFromA": S.house_from(r, s), "aFromB": h})
            c.eq("lordRelation swaps", S.lord_relation(r, s), {"bFromA": rel["aFromB"], "aFromB": rel["bFromA"]})
            want = (1, 1) if s == r else (7, 7) if (s - r) % 12 == 6 else None
            if want is not None:
                c.eq("lordRelation(%d, %d) fixed pair" % (s, r), (rel["bFromA"], rel["aFromB"]), want)
    c.done()


# ------------------------------------------------------------------------------------------------ SKY §8 the section

SECTION_KEYS = ["transit", "sun_moon"]  # SKY §8.1 (the series-ext row of ORACLE_EXT_SECTION_KEYS)
TRANSIT_KEYS = ["start_jd", "end_jd", "basis", "series", "elongation"]
BASIS_KEYS = ["ayanamsa", "nodes", "topocentric"]
SERIES_KEYS = ["body", "max_error_deg", "patches"]
ELONG_KEYS = SERIES_KEYS + ["sense"]  # IR-SU §8.4: `sense` after `patches` (its values: test_synodic.py)
SENSE_KEYS = ["at_start", "turns"]  # SKY §8.1: a non-null `sense`
TURN_KEYS = ["t_jd", "sense"]
LON_PATCH_KEYS = ["t0_jd", "step_days", "n", "lon", "speed"]
ELONG_PATCH_KEYS = ["t0_jd", "step_days", "n", "e", "e_rate"]
SUN_MOON_KEYS = ["start_jd", "end_jd", "calendar_ayanamsa", "topocentric", "max_error_deg", "max_error_phase",
                 "patches"]
SUN_MOON_PATCH_KEYS = ["t0_jd", "step_days", "n", "sun_lon", "sun_speed", "moon_lon", "moon_speed", "elong",
                       "elong_rate", "yoga_sum", "yoga_rate", "phase_k", "phase_k_rate"]

CASE = {"id": "J2000-Ujjain", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}


def _ext(case, patch=None):
    c = dict(case)
    if patch:
        c["dump_settings"] = {"calc": patch}
    with dump_settings.case_scope(c):
        return S.series_ext(c)


def test_section_shape_and_values():
    """SKY §8.1: key order at every level, the windows, the nine series and eight elongation series in CANON order, the
    default patch counts, and the values = transitSeries / sunMoonSeries of the case."""
    c = Checker("SKY §8.1 section")
    out = _ext(CASE)
    jd = CASE["jd_ut"]
    c.eq("section keys", list(out), SECTION_KEYS)
    tr, sm = out["transit"], out["sun_moon"]
    c.eq("transit keys", list(tr), TRANSIT_KEYS)
    c.eq("basis", tr["basis"], {"ayanamsa": "LAHIRI", "nodes": "mean", "topocentric": False})
    c.eq("basis keys", list(tr["basis"]), BASIS_KEYS)
    c.eq("transit window", (tr["start_jd"], tr["end_jd"]), (jd, jd + 8.3))
    c.eq("series bodies", [b["body"] for b in tr["series"]], list(S.CANON))
    c.eq("elongation bodies", [b["body"] for b in tr["elongation"]], list(S.CANON[1:]))
    for b in tr["series"] + tr["elongation"]:
        lon = b in tr["series"]
        c.eq(b["body"] + " keys", (list(b), [list(p) for p in b["patches"]]),
             (SERIES_KEYS if lon else ELONG_KEYS, [LON_PATCH_KEYS if lon else ELONG_PATCH_KEYS]))
        c.eq(b["body"] + " one patch of 10", [(p["t0_jd"], p["step_days"], p["n"]) for p in b["patches"]],
             [(2451545.0, 1.0, 10)])
    c.eq("sun_moon keys", list(sm), SUN_MOON_KEYS)
    c.eq("sun_moon patch keys", [list(p) for p in sm["patches"]], [SUN_MOON_PATCH_KEYS])
    c.eq("sun_moon window and basis", [sm[k] for k in SUN_MOON_KEYS[:6]], [jd, jd + 2.3, "LAHIRI", False, 1e-5, 1e-6])
    c.eq("sun_moon one patch of 11", [(p["t0_jd"], p["step_days"], p["n"]) for p in sm["patches"]],
         [(2451545.0, 0.25, 11)])
    place = {"lat": CASE["lat"], "lon": CASE["lon"], "alt": CASE["alt"]}
    want = S.transit_series(list(S.CANON), jd, jd + 8.3, GEO, place, True)
    c.eq("transit values", [b["patches"][0]["lon"] for b in tr["series"]],
         [b["patches"][0]["lon"] for b in want["series"]])
    c.eq("transit rates", [b["patches"][0]["e_rate"] for b in tr["elongation"]],
         [b["patches"][0]["eRate"] for b in want["elongation"]])
    c.eq("max_error_deg", [b["max_error_deg"] for b in tr["series"] + tr["elongation"]],
         [b["maxErrorDeg"] for b in want["series"] + want["elongation"]])
    want_sm = S.sun_moon_series(jd, jd + 2.3, GEO)["patches"][0]
    c.eq("sun_moon values", [sm["patches"][0][k] for k in SUN_MOON_PATCH_KEYS[3:]],
         [want_sm[k] for k in ("sunLon", "sunSpeed", "moonLon", "moonSpeed", "elong", "elongRate", "yogaSum",
                               "yogaRate", "phaseK", "phaseKRate")])
    c.eq("serialises", json.loads(json.dumps(out, allow_nan=False)) == out, True)
    c.done()


def me_of(transit):
    """Mercury's `sense` in a `transit` section (the third elongation entry, CANON order)."""
    return transit["elongation"][2]["sense"]


def test_section_sense():
    """SKY §8.1 and §8.3, the `sense` leaf (§10 SU-15, SU-C29, R27 item 1): null for Ra and Ke only; for Mo, Ma, Me,
    Ju, Ve and Sa {at_start, turns: [{t_jd, sense}]}, the entry's ElongationSeries.sense with at_start = atStart and
    t_jd = jdUt, the turns strictly inside (start_jd, end_jd) in time order, each sense 'east' or 'west'. Mo, Ma, Ju
    and Sa never turn (SKY §3.5, SCOPE C29): turns is [], at_start 'east' for Mo (r > 0) and 'west' for Ma, Ju and Sa
    (r < 0). The case's window [2026-02-16 0h UT, + 8.3 d] holds Mercury's greatest elongation east SU1-GE-01
    (IR-SU §7.3, 14:35:21.0 UT on 2026-02-19, ±30 s), so a turn is mapped; its value is IR-SU's (test_synodic.py).
    Through compare.py, a turn's t_jd passes within 1e-5 d and fails beyond it, and at_start, a turn's sense, a null
    sense and the length of turns are exact."""
    c = Checker("SKY §8.1 sense")
    case = dict(CASE, id="GE-01-Ujjain", jd_ut=swe.julday(2026, 2, 16, 0.0))
    tr = _ext(case)["transit"]
    place = {"lat": case["lat"], "lon": case["lon"], "alt": case["alt"]}
    want = S.transit_series(list(S.CANON), case["jd_ut"], case["jd_ut"] + 8.3, GEO, place, True)
    c.eq("sense null for Ra and Ke only", [b["body"] for b in tr["elongation"] if b["sense"] is not None],
         ["Mo", "Ma", "Me", "Ju", "Ve", "Sa"])
    c.eq("Mo, Ma, Ju and Sa never turn: Mo east, Ma, Ju and Sa west",
         {b["body"]: b["sense"] for b in tr["elongation"] if b["body"] in ("Mo", "Ma", "Ju", "Sa")},
         {"Mo": {"at_start": "east", "turns": []}, "Ma": {"at_start": "west", "turns": []},
          "Ju": {"at_start": "west", "turns": []}, "Sa": {"at_start": "west", "turns": []}})
    for b, w in zip(tr["elongation"], want["elongation"]):
        sense = b["sense"]
        if sense is None:
            continue
        c.eq(b["body"] + " keys", (list(sense), [list(t) for t in sense["turns"]]),
             (SENSE_KEYS, [TURN_KEYS] * len(sense["turns"])))
        c.eq(b["body"] + " = ElongationSeries.sense", sense,
             {"at_start": w["sense"]["atStart"],
              "turns": [{"t_jd": t["jdUt"], "sense": t["sense"]} for t in w["sense"]["turns"]]})
        c.eq(b["body"] + " senses", {sense["at_start"]} | {t["sense"] for t in sense["turns"]} <= {"east", "west"},
             True)
        times = [t["t_jd"] for t in sense["turns"]]
        c.eq(b["body"] + " turns inside the window, in time order",
             all(tr["start_jd"] < t < tr["end_jd"] for t in times) and times == sorted(times), True)
    me = me_of(tr)
    c.eq("Me: east at the start, west from its one turn", (me["at_start"], [t["sense"] for t in me["turns"]]),
         ("east", ["west"]))
    c.close("Me: the turn is SU1-GE-01", me["turns"][0]["t_jd"], civil(2026, 2, 19, 14, 35, 21.0), 30.0 * SEC)
    compare._HOOKS.clear()
    base = {"series-ext": {"transit": tr}}
    for label, edit, why in (
            ("t_jd + 0.5e-5 d", lambda t: me_of(t)["turns"][0].update(t_jd=me["turns"][0]["t_jd"] + 0.5e-5), []),
            ("t_jd + 2e-5 d", lambda t: me_of(t)["turns"][0].update(t_jd=me["turns"][0]["t_jd"] + 2e-5), ["tol 1e-05"]),
            ("at_start", lambda t: me_of(t).update(at_start="west"), ["exact"]),
            ("a turn's sense", lambda t: me_of(t)["turns"][0].update(sense="east"), ["exact"]),
            ("a null sense", lambda t: t["elongation"][4].update(sense=None), ["null vs value"]),
            ("the length of turns", lambda t: me_of(t)["turns"].pop(), ["list length"])):
        other = json.loads(json.dumps(base))
        edit(other["series-ext"]["transit"])
        rep = compare.Report()
        compare.compare_values(case["id"], [], base, other, rep)
        c.eq("compare.py: " + label, [e["why"] for k in rep.by_key.values() for e in k["examples"]], why)
    compare._HOOKS.clear()
    c.done()


def test_section_settings():
    """SKY §8.2 sweep leaves: alwaysRetrograde changes nothing; topocentric changes the transit steps and the observer
    and not sun_moon; true nodes change Rāhu and Ketu only; the chart's ayanamsa moves transit and leaves the calendar
    basis; calendarAyanamsa 'chart' follows the chart's; USER computes; DATE_OUT_OF_RANGE makes the section null."""
    c = Checker("SKY §8.2 settings")
    base = _ext(CASE)
    c.eq("alwaysRetrograde false", _ext(CASE, {"core": {"nodes": {"alwaysRetrograde": False}}}), base)
    topo = _ext(CASE, {"core": {"positions": {"topocentric": True}}})
    c.eq("topocentric: sun_moon unchanged", topo["sun_moon"], base["sun_moon"])
    c.eq("topocentric: basis", topo["transit"]["basis"]["topocentric"], True)
    c.eq("topocentric: steps", [(b["body"], [(p["step_days"], p["n"]) for p in b["patches"]])
                                for b in topo["transit"]["series"]],
         [(b, [(0.0625 if b == "Mo" else 0.25, 134 if b == "Mo" else 35)]) for b in S.CANON])
    c.eq("topocentric: Sun max_error_deg", topo["transit"]["series"][0]["max_error_deg"], 1e-4)
    true = _ext(CASE, {"core": {"nodes": {"type": "true"}}})
    c.eq("true nodes: only Ra and Ke change",
         [b["body"] for b, d in zip(true["transit"]["series"], base["transit"]["series"]) if b != d], ["Ra", "Ke"])
    c.eq("true nodes: sun_moon unchanged", true["sun_moon"], base["sun_moon"])
    raman = _ext(CASE, {"core": {"ayanamsa": {"mode": "RAMAN"}}})
    c.eq("RAMAN: transit basis", raman["transit"]["basis"]["ayanamsa"], "RAMAN")
    c.eq("RAMAN: calendar stays LAHIRI", raman["sun_moon"], base["sun_moon"])
    c.eq("RAMAN: the longitudes move", raman["transit"]["series"][0] != base["transit"]["series"][0], True)
    c.eq("RAMAN: the elongations do not (the ayanāṃśa cancels)",
         max(abs(x - y) for b, d in zip(raman["transit"]["elongation"], base["transit"]["elongation"])
             for x, y in zip(b["patches"][0]["e"], d["patches"][0]["e"])) < 1e-9, True)
    chart = _ext(CASE, {"core": {"ayanamsa": {"mode": "TRUE_CITRA"}}, "panchanga": {"calendarAyanamsa": "chart"}})
    c.eq("calendar 'chart'", (chart["transit"]["basis"]["ayanamsa"], chart["sun_moon"]["calendar_ayanamsa"]),
         ("TRUE_CITRA", "TRUE_CITRA"))
    c.eq("calendar 'chart' with chart LAHIRI = default", _ext(CASE, {"panchanga": {"calendarAyanamsa": "chart"}}), base)
    user = _ext(CASE, {"core": {"ayanamsa": {"mode": "USER"}}})
    c.eq("USER: computed", user["transit"]["basis"]["ayanamsa"], "USER")
    late = dict(CASE, jd_ut=S.JD_MAX - 5.0)
    c.eq("DATE_OUT_OF_RANGE -> null", _ext(late), None)
    c.done()


def test_dump_wiring():
    """dump.py resolves series-ext to series_ext with its VARIANTS (the key has landed, IC §13), computes it for a plain
    case, and nulls it for a calc leaf it does not declare."""
    c = Checker("dump.py series-ext")
    fn, supported = dump._resolve("series-ext")
    c.eq("resolved", (fn, supported), (S.series_ext, tuple(S.VARIANTS["series-ext"])))
    case = dict(CASE, delta_t=swe.deltat(CASE["jd_ut"]))
    externals = {"series-ext": (fn, supported)}
    out = dump.dump_case(case, externals, dump.core_variants())
    c.eq("computed", list(out["series-ext"]), SECTION_KEYS)
    patched = dict(case, dump_settings={"calc": {"core": {"declination": {"mode": "eclipticPoint"}}}})
    c.eq("undeclared leaf -> null", dump.dump_case(patched, externals, dump.core_variants())["series-ext"], None)
    c.done()


def test_tolerance_hook():
    """SKY §8.3 through compare.tolerance (the hook found by the registry)."""
    c = Checker("SKY §8.3 TOLERANCE")
    compare._HOOKS.clear()
    for path, want in (
            (["series-ext", "transit", "series", 3, "patches", 0, "lon", 7], (1e-6, True)),
            (["series-ext", "transit", "elongation", 0, "patches", 0, "e", 0], (1e-6, True)),
            (["series-ext", "sun_moon", "patches", 0, "sun_lon", 2], (1e-6, True)),
            (["series-ext", "sun_moon", "patches", 0, "moon_lon", 2], (1e-6, True)),
            (["series-ext", "sun_moon", "patches", 0, "elong", 2], (1e-6, True)),
            (["series-ext", "sun_moon", "patches", 0, "yoga_sum", 2], (1e-6, True)),
            (["series-ext", "transit", "series", 3, "patches", 0, "speed", 7], (1e-6, False)),
            (["series-ext", "transit", "elongation", 0, "patches", 0, "e_rate", 0], (1e-6, False)),
            (["series-ext", "sun_moon", "patches", 0, "sun_speed", 1], (1e-6, False)),
            (["series-ext", "sun_moon", "patches", 0, "moon_speed", 1], (1e-6, False)),
            (["series-ext", "sun_moon", "patches", 0, "elong_rate", 1], (1e-6, False)),
            (["series-ext", "sun_moon", "patches", 0, "yoga_rate", 1], (1e-6, False)),
            (["series-ext", "sun_moon", "patches", 0, "phase_k", 1], (1e-9, False)),
            (["series-ext", "sun_moon", "patches", 0, "phase_k_rate", 1], (1e-9, False)),
            (["series-ext", "transit", "start_jd"], (1e-9, False)),
            (["series-ext", "sun_moon", "end_jd"], (1e-9, False)),
            (["series-ext", "transit", "series", 0, "patches", 0, "t0_jd"], (1e-9, False)),
            (["series-ext", "transit", "series", 0, "patches", 0, "step_days"], (1e-9, False)),
            (["series-ext", "transit", "elongation", 2, "max_error_deg"], (1e-9, False)),
            (["series-ext", "transit", "elongation", 2, "sense", "turns", 0, "t_jd"], (1e-5, False)),
            (["series-ext", "sun_moon", "max_error_phase"], (1e-9, False))):
        c.eq(".".join(str(p) for p in path[1:]), compare.tolerance(path), want)
        stats_path = [str(p) for p in path]  # compare.print_stats passes the indices as digit strings
        c.eq("stats " + ".".join(stats_path[1:]), compare.tolerance(stats_path), want)
    compare._HOOKS.clear()
    c.done()


def test_variant_file():
    """SKY §8.2: oracle/variants/series.json sweeps series-ext only, with the nine patches §8.2 lists (TRUE_PUSHYA with
    calendarAyanamsa 'chart' among them, the star-anchored mode of SKY §3.10); every patch leaf is declared, and every
    patch computes the section."""
    c = Checker("SKY §8.2 variant file")
    v = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "series.json"))
    c.eq("sections", v["sections"], ["series-ext"])
    c.eq("patches", len(v["patches"]), 9)
    c.eq("TRUE_PUSHYA with calendarAyanamsa 'chart'",
         {"core": {"ayanamsa": {"mode": "TRUE_PUSHYA"}}, "panchanga": {"calendarAyanamsa": "chart"}} in v["patches"], True)
    for i, patch in enumerate(v["patches"]):
        c.eq("patch %d leaves declared" % i,
             [p for p in dump_settings.leaf_paths(patch) if p not in S.VARIANTS["series-ext"]], [])
        c.eq("patch %d computes" % i, list(_ext(CASE, patch) or {}), SECTION_KEYS)
    c.done()
