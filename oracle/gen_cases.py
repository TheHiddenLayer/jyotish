"""Cross-check case generator (docs/ARCHITECTURE.md "Cross-check canonical dump" input format).

Usage: python -I oracle/gen_cases.py N out.json [--seed S] [--edge-fraction F]

Writes a JSON array of N cases { id, jd_ut, lat, lon, alt, tz_offset_hours, delta_t }:
- random cases: jd_ut uniform over 1900-01-01 .. 2100-12-31 (UT), latitude uniform in [-60, 66], longitude uniform in
  [-180, 180), alt 0, tz_offset_hours = longitude/15 rounded to the nearest half hour (the oracle does no zone lookup;
  the offset only fixes the civil date);
- edge cases (default 20 % of N, at least one of each kind when N allows): instants placed just before / exactly at /
  just after a boundary, found by root finding on Swiss Ephemeris sidereal longitudes (Lahiri, default settings):
    moon-nak     Moon at a nakshatra boundary (k * 13°20')          -> nakshatra/pada, vimshottari seed, tithi spans
    moon-sign    Moon at a sign boundary                            -> D1/vargas, ashtakavarga
    sun-sign     Sun at a sign boundary (sankranti)                 -> vargas, masa
    lagna-sign   Lagna at a sign boundary                           -> D1/vargas, houses, arudhas
    lagna-nak    Lagna at a nakshatra boundary
    tithi        Moon-Sun elongation at a tithi boundary (k * 12°)  -> tithi/karana
  each with a time offset drawn from {-1 s, -1 ms, 0, +1 ms, +1 s} so both sides of the boundary are exercised.
  (The exact-boundary instant is the root to ~1e-9 day, so either side may come out; both implementations must agree.)
- delta_t: ΔT in days at jd_ut from the APP's Swiss Ephemeris build (sweph 2.10.04), obtained by running
  `node scripts/deltat.mjs` (node must be on PATH, or set JYOTISH_NODE). Both dump runners fix it with
  swe_set_delta_t_userdef for the whole case, so ΔT-table differences between pyswisseph 2.10.03 and sweph 2.10.04
  (Moon up to ~1.5e-4 deg) do not appear as diffs. Edge-case boundaries are located with that same ΔT (a first
  search with pyswisseph's own ΔT, then a refinement with the sweph ΔT fixed), so the +-1 ms offsets stay meaningful.
The same seed always gives the same file.
"""

import json
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile

import swisseph as swe

HERE = os.path.dirname(os.path.abspath(__file__))
EPHE = os.path.normpath(os.path.join(HERE, "..", "resources", "ephe"))
DELTAT_SCRIPT = os.path.normpath(os.path.join(HERE, "..", "scripts", "deltat.mjs"))

JD_1900 = 2415020.5  # 1900-01-01 0h UT
JD_2101 = 2488434.5  # 2101-01-01 0h UT
LAT_MIN, LAT_MAX = -60.0, 66.0
NAK = 360.0 / 27.0
EDGE_KINDS = ["moon-nak", "moon-sign", "sun-sign", "lagna-sign", "lagna-nak", "tithi"]
OFFSETS_S = [-1.0, -0.001, 0.0, 0.001, 1.0]


def _norm(x):
    r = math.fmod(x, 360.0)
    return r + 360.0 if r < 0 else r


def _sid(jd, ipl):
    xx, flag = swe.calc_ut(jd, ipl, swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED)
    if flag < 0 or (flag & swe.FLG_SWIEPH) == 0:
        raise RuntimeError("Swiss Ephemeris file not used")
    return _norm(xx[0])


def _lagna(jd, lat, lon):
    _c, ascmc = swe.houses_ex(jd, lat, lon, b"W", swe.FLG_SIDEREAL)
    return _norm(ascmc[0])


def _quantity(kind, lat, lon):
    if kind in ("moon-nak", "moon-sign"):
        return lambda t: _sid(t, swe.MOON)
    if kind == "sun-sign":
        return lambda t: _sid(t, swe.SUN)
    if kind in ("lagna-sign", "lagna-nak"):
        return lambda t: _lagna(t, lat, lon)
    if kind == "tithi":
        return lambda t: _norm(_sid(t, swe.MOON) - _sid(t, swe.SUN))
    raise ValueError(kind)


def _step(kind):
    return {"moon-nak": NAK, "moon-sign": 30.0, "sun-sign": 30.0, "lagna-sign": 30.0, "lagna-nak": NAK,
            "tithi": 12.0}[kind]


def sweph_delta_t(jds):
    """ΔT (days) of the app's SE build (sweph 2.10.04) for each JD UT, via `node scripts/deltat.mjs`."""
    node = os.environ.get("JYOTISH_NODE") or shutil.which("node")
    if not node:
        raise RuntimeError("node not found (needed for sweph ΔT); set JYOTISH_NODE")
    with tempfile.TemporaryDirectory() as tmp:
        src, dst = os.path.join(tmp, "jds.json"), os.path.join(tmp, "dt.json")
        with open(src, "w") as f:
            json.dump([float(x) for x in jds], f)
        subprocess.run([node, DELTAT_SCRIPT, src, dst], check=True)
        with open(dst) as f:
            out = json.load(f)
    if len(out) != len(jds) or not all(isinstance(x, float) and abs(x) < 1.0 for x in out):
        raise RuntimeError("deltat.mjs returned an invalid result")
    return out


def _find_boundary(kind, t0, lat, lon, scan_dt=None):
    """Instant >= t0 where the quantity reaches its next boundary; bisection to 1e-10 day."""
    f = _quantity(kind, lat, lon)
    step = _step(kind)
    v0 = f(t0)
    target = (math.floor(v0 / step) + 1) * step  # next boundary (may be 360 == 0)

    def g(t):  # signed angular distance to the target, in (-180, 180]
        d = _norm(f(t) - target + 180.0) - 180.0
        return d

    # scan forward until g changes sign from < 0 to >= 0
    dt = scan_dt or {"moon-nak": 0.1, "moon-sign": 0.1, "sun-sign": 1.0, "lagna-sign": 0.005, "lagna-nak": 0.002,
                     "tithi": 0.1}[kind]
    a, ga = t0, g(t0)
    for _ in range(200000):
        b = a + dt
        gb = g(b)
        if ga < 0 <= gb and abs(gb - ga) < 90:
            for _ in range(100):
                m = 0.5 * (a + b)
                if g(m) < 0:
                    a = m
                else:
                    b = m
                if b - a < 1e-10:
                    break
            return b
        a, ga = b, gb
    raise RuntimeError("no boundary found for %s after %r" % (kind, t0))


def _tz(lon):
    return round(lon / 15.0 * 2.0) / 2.0


def random_case(rng, i):
    lat = rng.uniform(LAT_MIN, LAT_MAX)
    lon = rng.uniform(-180.0, 180.0)
    jd = rng.uniform(JD_1900, JD_2101)
    return {"id": "R%04d" % i, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": _tz(lon)}


def edge_case(rng, i, kind):
    """Edge case with the boundary located using pyswisseph's own ΔT (refined in generate())."""
    lat = rng.uniform(LAT_MIN, LAT_MAX)
    lon = rng.uniform(-180.0, 180.0)
    t0 = rng.uniform(JD_1900, JD_2101 - 40.0)
    tb = _find_boundary(kind, t0, lat, lon)
    off = OFFSETS_S[rng.randrange(len(OFFSETS_S))]
    return {"id": "E%04d-%s%+gs" % (i, kind, off), "kind": kind, "tb": tb, "off": off, "lat": lat, "lon": lon,
            "alt": 0.0, "tz_offset_hours": _tz(lon)}


def _refine_edge(e, dt_days):
    """Re-locate the boundary with ΔT fixed to the sweph value (the shift is seconds at most; start 86 s early)."""
    swe.set_delta_t_userdef(dt_days)
    try:
        tb = _find_boundary(e["kind"], e["tb"] - 0.001, e["lat"], e["lon"], scan_dt=0.002)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    if abs(tb - e["tb"]) > 0.0005:
        raise RuntimeError("edge %s: boundary moved by %.1f s under sweph ΔT" % (e["id"], (tb - e["tb"]) * 86400))
    return {"id": e["id"], "jd_ut": tb + e["off"] / 86400.0, "lat": e["lat"], "lon": e["lon"], "alt": e["alt"],
            "tz_offset_hours": e["tz_offset_hours"]}


def generate(n, seed=1, edge_fraction=0.2):
    swe.set_ephe_path(EPHE)
    swe.set_sid_mode(swe.SIDM_LAHIRI, 0, 0)  # astro-core §2.3 DEFAULT LAHIRI
    rng = random.Random(seed)
    n_edge = int(round(n * edge_fraction))
    cases = [random_case(rng, i) for i in range(n - n_edge)]
    edges = [edge_case(rng, n - n_edge + j, EDGE_KINDS[j % len(EDGE_KINDS)]) for j in range(n_edge)]
    if edges:
        dts = sweph_delta_t([e["tb"] for e in edges])
        cases.extend(_refine_edge(e, dt) for e, dt in zip(edges, dts))
    for c, dt in zip(cases, sweph_delta_t([c["jd_ut"] for c in cases])):
        c["delta_t"] = dt  # ARCHITECTURE contract: sweph ΔT (days) at jd_ut
    return cases


def main(argv):
    args = list(argv[1:])
    seed, edge = 1, 0.2
    if "--seed" in args:
        k = args.index("--seed")
        seed = int(args[k + 1])
        del args[k:k + 2]
    if "--edge-fraction" in args:
        k = args.index("--edge-fraction")
        edge = float(args[k + 1])
        del args[k:k + 2]
    if len(args) != 2:
        sys.stderr.write("usage: gen_cases.py N out.json [--seed S] [--edge-fraction F]\n")
        return 2
    n = int(args[0])
    if n < 1:
        sys.stderr.write("N must be >= 1\n")
        return 2
    cases = generate(n, seed, edge)
    with open(args[1], "w") as f:
        json.dump(cases, f, indent=1)
    sys.stderr.write("wrote %d cases (%d edge) to %s\n" % (len(cases), sum(c["id"].startswith("E") for c in cases),
                                                           args[1]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
