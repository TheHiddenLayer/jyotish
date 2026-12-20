"""Oracle tests for astro.py and sunwin.py against the test vectors of docs/spec/astro-core.md (AC), the
nakshatra vectors of docs/spec/jaimini-misc.md §13 T-NK, and (plan E5) every external vector of
test/fixtures/external/E5.json (AC §1.3.1, §2.4.1, §2.4.2, §2.5, §2.7, §2.8, §6.4, §6.5, §6.6).

Run: python -I -m pytest oracle/tests/test_astro.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import datetime
import json
import math
import os
import tempfile

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump_settings
import sunwin

astro.init()


def test_norm_sign_table():
    """AC §1.4 pure-function vectors."""
    c = Checker("AC §1.4 norm/sign")
    rows = [  # input, norm, signIndex, degInSign
        (0, 0, 0, 0), (29.999999999, 29.999999999, 0, 29.999999999), (30, 30, 1, 0),
        (359.99999999999994, 359.99999999999994, 11, 29.99999999999994), (360, 0, 0, 0),
        (-0.0000001, 359.9999999, 11, 29.9999999), (-1e-17, 0, 0, 0), (720.5, 0.5, 0, 0.5),
        (-390, 330, 11, 0), (180, 180, 6, 0),
    ]
    for x, n, s, d in rows:
        c.close("norm(%r)" % x, astro.norm(x), n, 1e-12)
        c.eq("signIndex(%r)" % x, astro.sign_index(x), s)
        c.close("degInSign(%r)" % x, astro.deg_in_sign(x), d, 1e-9)
    c.close("signedDiff(1,359)", astro.signed_diff(1, 359), 2, 1e-12)
    c.close("signedDiff(359,1)", astro.signed_diff(359, 1), -2, 1e-12)
    c.done()


def test_ayanamsa():
    """AC §2.5 true LAHIRI ayanamsa at Jan 1 0h UT."""
    c = Checker("AC §2.5 ayanamsa")
    for jd, exp in [(2415020.5, 22.465373224), (2433282.5, 23.157807576),
                    (2451544.5, 23.853203493), (2460676.5, 24.206398135)]:
        c.close("ayan %s" % jd, astro.ayanamsa(jd), exp, 2e-9)
    c.done()


def test_nodes():
    """AC §3.4 mean node vectors (default nodes.type mean)."""
    c = Checker("AC §3.4 mean nodes")
    rows = [(2415020.5, 236.695934, 56.695934), (2433282.5, 348.954488, 168.954488),
            (2440587.5, 321.847558, 141.847558), (2447892.5, 294.740766, 114.740766),
            (2451544.5, 101.213920, 281.213920), (2460676.5, 337.290982, 157.290982),
            (2451545.0, 101.187424, 281.187424)]
    for jd, ra, ke in rows:
        r, k = astro.body(jd, "Ra"), astro.body(jd, "Ke")
        c.close("Ra %s" % jd, r["lon"], ra, 1e-6, angle=True)
        c.close("Ra speed %s" % jd, r["speed"], -0.052992, 1e-6)
        c.close("Ke %s" % jd, k["lon"], ke, 1e-6, angle=True)
        c.eq("Ra/Ke retro %s" % jd, (r["retro"], k["retro"]), (True, True))
        c.eq("Ke lat/speed %s" % jd, (k["lat"], k["speed"]), (0.0, r["speed"]))
    c.done()


def test_lagna():
    """AC §5.5 Lagna / MC / true ayanamsa (rows 7-9 have no printed jdUt: julday(UT) used)."""
    c = Checker("AC §5.5 Lagna")
    rows = [  # lat, lon, jd, lagna, sign(1-based), mc, ayan
        (28.6139, 77.2090, 2451544.75, 332.464682, 12, 243.779090, 23.853213),
        (19.0760, 72.8777, 2448088.0208333, 250.756783, 9, 170.913263, 23.728760),
        (51.5072, -0.1276, 2446145.5, 218.550686, 8, 154.529347, 23.647005),
        (-33.8688, 151.2093, 2455479.625, 289.923934, 10, 193.160205, 24.012018),
        (0.0, 0.0, 2460463.25, 227.999371, 8, 134.921478, 24.196942),
        (13.0827, 80.2707, 2432412.2708333, 33.997523, 2, 294.536607, 23.121821),
        (22.5726, 88.3639, swe.julday(1975, 11, 30, 23.75), 214.060093, 8, 128.306787, 23.524079),
        (40.7128, -74.0060, swe.julday(2001, 9, 11, 12.75), 170.273977, 6, 82.581030, 23.876044),
        (64.1466, -21.9426, swe.julday(1960, 6, 21, 0.0), 250.410031, 9, 225.650894, 23.304030),
        (23.1765, 75.7683, 2415020.5, 234.274610, 8, 153.128525, 22.465373),
        (69.6492, 18.9553, swe.julday(2025, 12, 21, 10.0), 23.405377, 1, 235.838386, None),  # printed jd too coarse here
    ]
    for i, (lat, lon, jd, lag, sg, mcv, aya) in enumerate(rows, 1):
        L = astro.lagna(jd, lat, lon)
        # printed to 6 decimals; jdUt itself printed to 7 decimals (~0.009 s -> ~0.04")
        c.close("#%d lagna" % i, L, lag, 2e-5, angle=True)
        c.eq("#%d sign" % i, astro.sign_index(L) + 1, sg)
        c.close("#%d mc" % i, astro.mc(jd, lat, lon), mcv, 2e-5, angle=True)
        if aya is not None:
            c.close("#%d ayan" % i, astro.ayanamsa(jd), aya, 1e-6)
    # whole-sign house test (AC §5.5): Lagna 332.464682, Sun 256.006011 -> house 10
    c.eq("house", astro.house_of(256.006011, 332.464682), 10)
    c.done()


def _hms(h, m, s):
    return (h + m / 60.0 + s / 3600.0) / 24.0


def test_hindu_sunrise():
    """AC §6.3 Hindu sunrise / sunset / vara (default hinduGeometric), each value to half its last digit (pyswisseph's
    own ΔT, AC §6.3 "ΔT")."""
    c = Checker("AC §6.3 Hindu sunrise")
    places = {"Ujjain": (23.1765, 75.7683, 5.5), "New Delhi": (28.6139, 77.2090, 5.5),
              "Chennai": (13.0827, 80.2707, 5.5), "Kolkata": (22.5726, 88.3639, 5.5),
              "London": (51.5072, -0.1276, 0.0), "New York": (40.7128, -74.0060, -5.0),
              "Sydney": (-33.8688, 151.2093, 10.0)}
    rows = [  # place, Y, M, D, JD_UT sunrise, sunset local (h, m, s), vara
        ("Ujjain", 2025, 1, 1, 2460676.571019, (17, 48, 49.4), 3),
        ("Ujjain", 2025, 6, 21, 2460847.511036, (19, 11, 35.0), 6),
        ("New Delhi", 2025, 1, 1, 2460676.575123, (17, 31, 24.2), 3),
        ("New Delhi", 2025, 6, 21, 2460847.498743, (19, 17, 45.5), 6),
        ("Chennai", 2025, 1, 1, 2460676.545152, (17, 50, 0.5), 3),
        ("Chennai", 2025, 6, 21, 2460847.512180, (18, 33, 54.8), 6),
        ("Kolkata", 2025, 1, 1, 2460676.535171, (16, 59, 38.6), 3),
        ("Kolkata", 2025, 6, 21, 2460847.476915, (18, 19, 56.3), 6),
        ("London", 2025, 1, 1, 2460676.842321, (15, 55, 37.9), 3),
        ("London", 2025, 6, 21, 2460847.659826, (20, 14, 34.4), 6),
        ("New York", 2025, 1, 1, 2460677.017505, (16, 34, 32.3), 3),
        ("Sydney", 2025, 1, 1, 2460676.286278, (19, 4, 53.0), 3),
        ("Sydney", 2025, 6, 21, 2460847.378160, (16, 49, 18.4), 6),
    ]
    for name, y, m, d, jd_sr, ss_local, vara in rows:
        lat, lon, tz = places[name]
        jd0 = swe.julday(y, m, d, 0.0) - lon / 360.0  # AC §6.2 sunriseOnCivilDate
        sr = astro.next_rise(jd0, lat, lon)
        lab = "%s %04d-%02d-%02d" % (name, y, m, d)
        c.close(lab + " sunrise", sr, jd_sr, 5e-7)
        ss = astro.next_set(sr, lat, lon)
        # local sunset clock time (fraction of day) on the civil date
        ss_frac = (ss + 0.5 + tz / 24.0) % 1.0
        c.close(lab + " sunset", ss_frac * 86400.0, _hms(*ss_local) * 86400.0, 0.05)
        c.eq(lab + " vara", astro.weekday(sr, lon), vara)

    # Vara edge case: New Delhi 2025-01-01 01:30 UT -> previous day's sunrise, Tuesday
    lat, lon, _ = places["New Delhi"]
    t = swe.julday(2025, 1, 1, 1.5)
    sb = astro.sunrise_before(t, lat, lon)
    c.close("vara edge sunriseBefore", sb, 2460675.574938, 1e-6)
    c.eq("vara edge weekday", astro.weekday(sb, lon), 2)
    day = astro.hindu_day(t, lat, lon)
    c.eq("vara edge hindu_day", day["vara"], 2)
    c.done()


def test_sunrise_definitions():
    """AC §6.3 definition-difference table (upper limb UT; offsets in minutes), the Drik cross-check's sunrises and
    sunsets (New Delhi 2025-01-01, IST) and polar NONE, under SE's slow search (AC §6.2, Port-C ruling C51), each
    value to half its last digit."""
    c = Checker("AC §6.3 sunrise variants")
    places = {"Ujjain": (23.1765, 75.7683), "New Delhi": (28.6139, 77.2090),
              "Chennai": (13.0827, 80.2707), "London": (51.5072, -0.1276),
              "Tromso": (69.6492, 18.9553)}
    rows = [  # place, date, upper limb UT (y,m,d,h,mi,s), +centre min, +hindu min
        ("Ujjain", (2025, 1, 1), (2025, 1, 1, 1, 38, 17.44), 1.30, 3.98),
        ("Ujjain", (2025, 3, 21), (2025, 3, 21, 1, 0, 5.14), 1.16, 3.59),
        ("Ujjain", (2025, 6, 21), (2025, 6, 21, 0, 11, 55.71), 1.27, 3.96),
        ("Ujjain", (2025, 12, 21), (2025, 12, 21, 1, 33, 41.09), 1.30, 3.99),
        ("New Delhi", (2025, 1, 1), (2025, 1, 1, 1, 43, 58.22), 1.37, 4.21),
        ("New Delhi", (2025, 6, 21), (2025, 6, 20, 23, 53, 59.38), 1.35, 4.20),
        ("Chennai", (2025, 3, 21), (2025, 3, 21, 0, 42, 29.52), 1.10, 3.39),
        ("London", (2025, 6, 21), (2025, 6, 21, 3, 43, 13.78), 2.23, 6.92),
        ("Tromso", (2025, 3, 21), (2025, 3, 21, 4, 38, 21.38), 3.07, 9.46),
    ]
    upper = astro.SunOpts("upperLimbRefracted")
    centre = astro.SunOpts("discCentreRefracted")
    for name, (y, m, d), (uy, um, ud, uh, umi, us), dc, dh in rows:
        lat, lon = places[name]
        jd0 = swe.julday(y, m, d, 0.0) - lon / 360.0
        u = astro.next_rise(jd0, lat, lon, upper)
        exp_u = swe.julday(uy, um, ud, uh + umi / 60.0 + us / 3600.0)
        lab = "%s %04d-%02d-%02d" % (name, y, m, d)
        c.close(lab + " upper", u * 86400.0, exp_u * 86400.0, 0.005)
        ce = astro.next_rise(jd0, lat, lon, centre)
        hi = astro.next_rise(jd0, lat, lon)
        c.close(lab + " centre-upper min", (ce - u) * 1440.0, dc, 0.0051)
        c.close(lab + " hindu-upper min", (hi - u) * 1440.0, dh, 0.0051)
    # the Drik cross-check (DRIK-SR): SE's sunrise and sunset under each definition, IST, to 0.1 s; the upper limb's
    # sunset was 17:35:36.549 under SE's fast search, 17:35:36.552 under the slow one
    lat, lon = places["New Delhi"]
    jd0 = swe.julday(2025, 1, 1, 0.0) - lon / 360.0
    for opts, rise_ist, set_ist in ((upper, (7, 13, 58.2), (17, 35, 36.6)), (centre, (7, 15, 20.7), (17, 34, 14.1)),
                                    (None, (7, 18, 10.6), (17, 31, 24.2))):
        lab = "Drik %s" % (opts.definition if opts else "hinduGeometric")
        sr = astro.next_rise(jd0, lat, lon, opts)
        c.close(lab + " sunrise", ((sr + 0.5 + 5.5 / 24.0) % 1.0) * 86400.0, _hms(*rise_ist) * 86400.0, 0.05)
        ss = astro.next_set(sr, lat, lon, opts)
        c.close(lab + " sunset", ((ss + 0.5 + 5.5 / 24.0) % 1.0) * 86400.0, _hms(*set_ist) * 86400.0, 0.05)
    lat, lon = places["Tromso"]
    for y, m, d in [(2025, 1, 1), (2025, 6, 21), (2025, 12, 21)]:
        jd0 = swe.julday(y, m, d, 0.0) - lon / 360.0
        for opts in (None, upper, centre):
            c.eq("Tromso %d-%d-%d NONE" % (y, m, d), astro.next_rise(jd0, lat, lon, opts), None)
    c.done()


def test_positions():
    """AC §7.1 J2000 table and full position vectors (Lahiri, mean node)."""
    c = Checker("AC §7.1 positions")
    j2000 = [  # body, lon, lat, speed, retro
        ("Su", 256.515696, 0.000227, 1.019394, False),
        ("Mo", 199.470529, 5.170741, 12.021264, False),
        ("Me", 248.036054, -0.994829, 1.556218, False),
        ("Ve", 217.712566, 2.066349, 1.209003, False),
        ("Ma", 304.110080, -1.067785, 0.775634, False),
        ("Ju", 1.399865, -1.262188, 0.040721, False),
        ("Sa", 16.542441, -2.444855, -0.019985, True),
        ("Ra", 101.187424, 0.0, -0.052992, True),
    ]
    for p, lon, lat, sp, r in j2000:
        b = astro.body(2451545.0, p)
        c.close("J2000 %s lon" % p, b["lon"], lon, 1e-6, angle=True)
        c.close("J2000 %s lat" % p, b["lat"], lat, 1e-6)
        c.close("J2000 %s speed" % p, b["speed"], sp, 1e-6)
        c.eq("J2000 %s retro" % p, b["retro"], r)

    order = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra"]
    full = [
        (2415020.5, "257.687988 249.950959 261.402369 236.532397 218.670572 283.909067 245.251435 236.695934R"),
        (2432412.2708333, "117.989017 93.983569 67.456238 103.674277 205.877686 112.561196 110.473051 35.069725R"),
        (2446004.6666667, "194.272955 279.912321 264.812594 206.892310 255.056900 229.639595 204.101720 34.780875R"),
        (2451544.5, "256.006011 193.440082 303.722266 247.258603 1.379926 217.108207 16.552661R 101.213920R"),
        (2460676.5, "256.607213 269.707182 97.711525R 235.663580 49.009063R 303.505711 320.317673 337.290982R"),
        (2488069.0, "254.839828 125.161605 4.067605 261.940017 175.897675 294.214085 180.347284 325.708960R"),
    ]
    for jd, vals in full:
        for p, v in zip(order, vals.split()):
            retro = v.endswith("R")
            exp = float(v.rstrip("R"))
            b = astro.body(jd, p)
            # jd itself printed to 7 decimals for two rows: Moon moves ~0.005"/1e-7 d
            c.close("%s %s lon" % (jd, p), b["lon"], exp, 2e-6, angle=True)
            c.eq("%s %s retro" % (jd, p), b["retro"], retro)
    c.done()


def test_ephemeris_guard():
    """AC §1.3: no silent Moshier — out-of-range instants must raise."""
    c = Checker("AC §1.3 range guard")
    for jd in (2378496.0, 2597700.0):
        try:
            astro.body(jd, "Su")
            c.eq("raise %s" % jd, False, True)
        except astro.EphemerisError:
            c.eq("raise %s" % jd, True, True)
    c.done()


def test_nakshatra():
    """JM §13 T-NK nakshatra/pada vectors (multiply-first rule)."""
    c = Checker("JM T-NK nakshatra/pada")
    rows = [(0, 1, 1), (3.3333333, 1, 1), (3.33333333334, 1, 2), (13.3333333333, 1, 4),
            (13.333333333334, 2, 1), (119.9999, 9, 4), (120.0, 10, 1), (359.9999, 27, 4),
            (93.983569, 8, 1), (317.748576, 24, 4), (199.470529, 15, 4),
            (93.33333333333333, 8, 1), (186.66666666666666, 15, 1)]
    for lon, nak, pada in rows:
        r = astro.nakshatra_pada(lon)
        c.eq("nak(%r)" % lon, (r["index"] + 1, r["pada"]), (nak, pada))
    c.done()


def test_hindu_day_consistency():
    """AC §6.2 / panchanga §7: hindu_day next sunrise equals the next civil date's sunrise
    (guards against the rise_trans start-time sensitivity) and polar days are undefined."""
    c = Checker("AC §6.2 hindu_day consistency")
    for lat, lon, y, m, d in [(51.5074, -0.1278, 2000, 1, 1), (28.6139, 77.2090, 1947, 8, 14),
                              (19.0760, 72.8777, 1990, 6, 15), (-33.8688, 151.2093, 2025, 6, 21)]:
        noon = swe.julday(y, m, d, 12.0) - lon / 360.0
        day = astro.hindu_day(noon, lat, lon)
        nxt = astro.next_rise(swe.julday(y, m, d + 1, 0.0) - lon / 360.0, lat, lon)
        c.close("%s next sunrise" % ((lat, lon, y, m, d),), day["next_sunrise"] * 86400.0,
                nxt * 86400.0, 0.01)
        sr = astro.next_rise(swe.julday(y, m, d, 0.0) - lon / 360.0, lat, lon)
        c.close("%s sunrise" % ((lat, lon, y, m, d),), day["sunrise"] * 86400.0, sr * 86400.0,
                0.01)
    c.eq("Tromso polar night", astro.hindu_day(2461030.9166667, 69.6492, 18.9553), None)
    c.done()


# =============================================================================================
# Plan E5 (AC §1.3.1, §2.4.1, §2.4.2, §2.5, §2.7, §2.8, §6.4, §6.5, §6.6): every external vector of
# test/fixtures/external/E5.json, plus the spec's own stated properties. Every test restores the default sidereal mode
# (astro.init) because other test modules read the global SE state.
# =============================================================================================

E5_PATH = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E5.json")
with open(E5_PATH, encoding="utf-8") as _f:
    E5 = {v["id"]: v for v in json.load(_f)["vectors"]}

ARCSEC = 1.0 / 3600.0
SECOND = 1.0 / 86400.0


def _utc(s):
    """'2026-01-19T10:35:52.0Z' or '2025-01-01T03:02Z' -> JD (UTC taken as UT1; the vectors' tolerances cover it)."""
    d, t = s.rstrip("Z").split("T")
    y, m, dd = (int(x) for x in d.split("-"))
    parts = t.split(":")
    h = int(parts[0]) + int(parts[1]) / 60.0 + (float(parts[2]) if len(parts) > 2 else 0.0) / 3600.0
    return swe.julday(y, m, dd, h, swe.GREG_CAL)


def _tt_to_ut(jd_tt):
    """JD TT -> JD UT with the library's ΔT (the vectors: 'convert to UT with the engine's ΔT')."""
    ut = jd_tt - swe.deltat(jd_tt)
    return jd_tt - swe.deltat(ut)


def _settings_of(v):
    st = v["input"].get("settings", {})
    if isinstance(st, str):  # "defaults (...)" or "defaults with core.ayanamsa.mode = USER"
        return astro.sky_settings({"core.ayanamsa.mode": "USER"} if "USER" in st else None)
    return astro.sky_settings(st)


def _opts(definition="hinduGeometric"):
    return astro.SunOpts(definition)


def _place(v):
    p = v["input"]["place"]
    return p["lat"], p["lon"]


def _dms(s):
    """23°15'00.6580" -> degrees."""
    s = s.replace("″", '"').replace("′", "'")
    d, rest = s.split("°")
    m, rest = rest.split("'")
    sec = rest.rstrip('"')
    return int(d) + int(m) / 60.0 + float(sec) / 3600.0


def test_e5_ephemeris_range():
    """E5-RNG-01..03 (AC §1.3.1): blocks, nominal bounds, usable start, civil limits; end-side arithmetic."""
    c = Checker("E5-RNG ephemerisRange")
    try:
        v1, v2, v3 = E5["E5-RNG-01"], E5["E5-RNG-02"], E5["E5-RNG-03"]
        # RNG-01: the bundled files are exactly the fixture's input; block 18; nominal JD TT (USNO, exact)
        names = sorted(f for f in os.listdir(astro.EPHE_PATH) if f.endswith(".se1"))
        c.eq("RNG-01 bundled files", names, sorted(v1["input"]["files"]))
        blocks = astro.present_blocks()
        c.eq("RNG-01 blocks", blocks, v1["expected"]["blocks"])
        run = astro.block_run(blocks)
        t_s, t_e = astro.nominal_bounds(run)
        c.eq("RNG-01 nominal", [t_s, t_e], v1["expected"]["nominalJdTt"])
        c.eq("RNG-01 USNO 1800-01-01", t_s, float(v1["published"]["USNO-JD 1800-01-01 00:00:00"]))
        c.eq("RNG-01 USNO 2400-01-01", t_e, float(v1["published"]["USNO-JD 2400-01-01 00:00:00"]))
        # RNG-02 start: open interval, rounded inward to 0.001 d. AC §1.3.1: pyswisseph's start rounds to 2378496.548.
        jd_min = astro.usable_start(t_s)
        lim = v2["expected"]["jdUtMin"]
        c.eq("RNG-02 jdUtMin in (%r, %r)" % (lim["gt"], lim["lt"]), lim["gt"] < jd_min < lim["lt"], True)
        c.eq("RNG-02 jdUtMin multiple of 0.001", round(jd_min * 1000) == jd_min * 1000, True)
        c.eq("RNG-02 jdUtMin = AC §1.3.1 value", jd_min, 2378496.548)
        c.eq("RNG-02 usable just after", astro.usable_ok(jd_min), True)
        c.eq("RNG-02 not usable 0.001 d before", astro.usable_ok(jd_min - 0.001), False)
        # RNG-02 end: AC §1.3.1 "The oracle does not reproduce this" — pyswisseph 2.10.03 keeps SEFLG_SWIEPH past
        # 2400-01-01 (header range), so the spec's own bracket guard must fire (INTERNAL), never a wrong range.
        try:
            astro.usable_end(t_e)
            c.eq("RNG-02 end guard fires under pyswisseph 2.10.03", False, True)
        except astro.EphemerisError as e:
            c.eq("RNG-02 end guard fires under pyswisseph 2.10.03", str(e).startswith("INTERNAL"), True)
        # the end-side arithmetic with injected predicates: ends inside the external interval round inward
        lim = v2["expected"]["jdUtMax"]
        for cut in (2597641.41, 2597641.45, 2597641.4939864, 2597641.4999):
            got = astro.usable_end(t_e, ok=lambda t, cut=cut: t <= cut)
            c.eq("RNG-02 end %r in interval, inward" % cut,
                 (lim["gt"] < got < lim["lt"], got <= cut < got + 0.001, round(got * 1000) == got * 1000),
                 (True, True, True))
        # the whole AC §1.3.1 pipeline, with the library predicate before 2500000 and the spec's stated sweph end
        # ("All bodies stop at 2597641.4939864") after it

        def hybrid(t):
            return astro.usable_ok(t) if t < 2500000.0 else t <= 2597641.4939864

        rng = astro.ephemeris_range(ok=hybrid)
        c.eq("RNG-01..03 ephemeris_range", rng, {
            "blocks": [18], "nominalJdTt": [2378496.5, 2597641.5], "jdUtMin": 2378496.548, "jdUtMax": 2597641.493,
            "civilMin": v3["expected"]["civilMin"], "civilMax": v3["expected"]["civilMax"]})
        # RNG-03: for ANY jdUtMin in (2378496.5, 2378497.5) and jdUtMax in (2597641.0, 2597641.5): 1800-02-01 /
        # 2399-11-30; the USNO JDs of the neighbouring dates
        for d, key in ((1800, 1, 31), "USNO-JD 1800-01-31"), ((1800, 2, 1), "USNO-JD 1800-02-01"), \
                      ((2399, 11, 30), "USNO-JD 2399-11-30"), ((2399, 12, 1), "USNO-JD 2399-12-01"):
            c.eq("RNG-03 %s" % key, swe.julday(d[0], d[1], d[2], 0.0, swe.GREG_CAL), float(v3["published"][key]))
        for jmin in (2378496.5000001, 2378496.548, 2378497.0, 2378497.4999999):
            for jmax in (2597641.0000001, 2597641.493, 2597641.4999999):
                c.eq("RNG-03 civil(%r, %r)" % (jmin, jmax), astro.civil_limits(jmin, jmax),
                     (v3["expected"]["civilMin"], v3["expected"]["civilMax"]))
        # item 1-2 logic on a scratch directory (file existence only)
        with tempfile.TemporaryDirectory() as tmp:
            def touch(*names):
                for n in names:
                    open(os.path.join(tmp, n), "w").close()
            touch("sepl_18.se1")
            c.eq("blocks: semo missing", astro.present_blocks(tmp), [])
            try:
                astro.block_run([])
                c.eq("no block 18 raises EPHEMERIS_FILE", False, True)
            except astro.EphemerisError as e:
                c.eq("no block 18 raises EPHEMERIS_FILE", str(e).startswith("EPHEMERIS_FILE"), True)
            touch("semo_18.se1", "sepl_12.se1", "semo_12.se1", "sepl_24.se1", "sepl_06.se1", "semo_06.se1")
            c.eq("blocks present", astro.present_blocks(tmp), [6, 12, 18])
            c.eq("run 6..18", astro.block_run([6, 12, 18]), [6, 12, 18])
            c.eq("run not contiguous", astro.block_run([6, 18, 30]), [18])
        c.eq("cal 1599 Julian", astro._cal_of_year(1599), swe.JUL_CAL)
        c.eq("cal 1600 Gregorian", astro._cal_of_year(1600), swe.GREG_CAL)
    finally:
        swe.close()  # pyswisseph's file state is history dependent past the file end: start clean
        astro.init()
    c.done()


def test_e5_user_ayanamsa():
    """E5-AYA-01..06 (AC §2.4.1 USER kind and default), plus the spec's stated identities."""
    c = Checker("E5-AYA USER")
    try:
        for vid in ("E5-AYA-01", "E5-AYA-02", "E5-AYA-03", "E5-AYA-04", "E5-AYA-05", "E5-AYA-06"):
            v = E5[vid]
            got = astro.ayanamsa_tt(v["input"]["jdTt"], _settings_of(v), v["input"]["which"])
            c.close(vid, got, v["expected"]["deg"], v["tolerance"]["deg"])
        c.close("AYA-01 dms", _dms(E5["E5-AYA-01"]["expected"]["dms"]), E5["E5-AYA-01"]["expected"]["deg"], 1e-9)
        # AYA-04's published derivation: 23°15'00.658" + 0.13036"
        c.close("AYA-04 derivation", 23.0 + 15 / 60.0 + (0.658 + 0.13036) / 3600.0,
                E5["E5-AYA-04"]["expected"]["deg"], 1e-11)
        # AC §2.4.1 defaults for fresh settings
        d = astro.sky_settings()
        c.eq("default t0", d["core.ayanamsa.userT0JdTt"], 2435553.5)
        c.eq("default V", d["core.ayanamsa.userAyanT0Deg"], 23.250221199425269)
        c.eq("default kind", d["core.ayanamsa.userAyanT0Kind"], "true")
        c.eq("previous default V", astro.USER_AYANAMSA_PREVIOUS_DEFAULT_DEG, 23.250182778)
        lahiri = astro.sky_settings()
        user = astro.sky_settings({"core.ayanamsa.mode": "USER"})
        # "A test asserts that get_ayanamsa_ex(2435553.5, SEFLG_SWIEPH) in mode LAHIRI equals the constant to 1e-12°"
        c.close("V = SE LAHIRI true at t0", astro.ayanamsa_tt(2435553.5, lahiri, "true"),
                astro.USER_AYANAMSA_DEFAULT_DEG, 1e-12)
        # Δψ at 1956-03-21 0h TT = 0.0046602448306° = 16.776881"
        dpsi = astro.nutation_longitude(2435553.5)
        c.close("Δψ(t0) deg", dpsi, 0.0046602448306, 1e-13)
        c.close("Δψ(t0) arcsec", dpsi * 3600.0, 16.776881, 5e-7)
        # data[2] = true - mean ayanamsa at t0 under any mode (2e-12°)
        for mode in ("LAHIRI", "FAGAN_BRADLEY", "USHA_SHASHI", "USER", "TRUE_CITRA"):
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            diff = astro.ayanamsa_tt(2435553.5, s, "true") - astro.ayanamsa_tt(2435553.5, s, "mean")
            c.close("Δψ = true - mean under %s" % mode, diff, dpsi, 2e-12)
        # kind 'true': the true value at t0 is V; kind 'mean': the mean value at t0 is V (any V, any t0). SE reports an
        # ayanamsa in [0, 360), so a negative V (allowed: AC §10 range [-360, 360]) comes back as V + 360: the identity
        # holds mod 360 (sidereal longitudes are unaffected).
        for t0, v in ((2435553.5, 23.250221199425269), (2451545.0, 23.0), (2415020.0, 22.0), (2446895.5, -1.5)):
            st = {"core.ayanamsa.mode": "USER", "core.ayanamsa.userT0JdTt": t0, "core.ayanamsa.userAyanT0Deg": v}
            st["core.ayanamsa.userAyanT0Kind"] = "true"
            c.close("true kind t0=%r V=%r" % (t0, v), astro.ayanamsa_tt(t0, astro.sky_settings(st), "true"), v, 1e-12,
                    angle=True)
            st["core.ayanamsa.userAyanT0Kind"] = "mean"
            c.close("mean kind t0=%r V=%r" % (t0, v), astro.ayanamsa_tt(t0, astro.sky_settings(st), "mean"), v, 1e-12,
                    angle=True)
        neg = astro.sky_settings({"core.ayanamsa.mode": "USER", "core.ayanamsa.userT0JdTt": 2446895.5,
                                  "core.ayanamsa.userAyanT0Deg": -1.5, "core.ayanamsa.userAyanT0Kind": "mean"})
        c.close("negative V reported as V + 360", astro.ayanamsa_tt(2446895.5, neg, "mean"), 358.5, 1e-12)
        # the unedited USER mode reproduces LAHIRI to 2.1e-10" (true and mean). AC §2.4.1 names 1800 ... 2399; the
        # oracle's range guard allows the civil limits 1800-02-01 and 2399-11-30, used for the two ends.
        for y, m, dd in ((1800, 2, 1), (1900, 1, 1), (1950, 1, 1), (2000, 1, 1), (2025, 1, 1), (2399, 11, 30)):
            jd = swe.julday(y, m, dd, 0.0)
            for which in ("true", "mean"):
                diff = astro.ayanamsa_ut(jd, user, which) - astro.ayanamsa_ut(jd, lahiri, which)
                c.close("USER default - LAHIRI %d %s (arcsec)" % (y, which), diff * 3600.0, 0.0, 2.1e-10)
        # the four combinations at 2000-01-01 0h UT (USER - LAHIRI, true)
        jd = 2451544.5
        base = astro.ayanamsa_ut(jd, lahiri, "true")
        for v, kind, exp, tol in ((23.250182778, "mean", 16.6386, 5e-5), (23.250182778, "true", -0.1383, 5e-5),
                                  (23.250221199425269, "true", 0.0, 2.1e-10),
                                  (23.250221199425269, "mean", 16.7769, 5e-5)):
            s = astro.sky_settings({"core.ayanamsa.mode": "USER", "core.ayanamsa.userAyanT0Deg": v,
                                    "core.ayanamsa.userAyanT0Kind": kind})
            c.close("USER %r %s - LAHIRI (arcsec)" % (v, kind), (astro.ayanamsa_ut(jd, s, "true") - base) * 3600.0,
                    exp, tol)
        # settings validation (AC §10)
        for bad in ({"core.ayanamsa.userAyanT0Kind": "apparent"}, {"core.ayanamsa.userAyanT0Deg": 361.0},
                    {"core.ayanamsa.mode": "FAGAN"}, {"core.positions.topocentric": 1}):
            try:
                astro.sky_settings(bad)
                c.eq("invalid %r rejected" % bad, False, True)
            except ValueError:
                c.eq("invalid %r rejected" % bad, True, True)
    finally:
        astro.init()
    c.done()


# AC §2.5 E5 rows (true, mean, Spica) at Jan 1 0h UT of 1900, 1950, 2000, 2025
_E5_TRUE = {"FAGAN_BRADLEY": (23.348580846, 24.041015209, 24.736411134, 25.0896057795),
            "USHA_SHASHI": (18.665821744, 19.358256182, 20.053652167, 20.406846837)}
_E5_MEAN = {"FAGAN_BRADLEY": (23.343738215, 24.041932776, 24.740280872, 25.089550741),
            "USHA_SHASHI": (18.660979113, 19.359173750, 20.057521905, 20.406791799)}
_E5_SPICA = {"FAGAN_BRADLEY": ("179°06'03.6515\"", "179°06'01.2399\"", "179°05'58.8074\"", "179°05'57.9528\""),
             "USHA_SHASHI": ("183°47'01.5842\"", "183°46'59.1724\"", "183°46'56.7397\"", "183°46'55.8850\"")}
_E5_DATES = (2415020.5, 2433282.5, 2451544.5, 2460676.5)


def test_e5_fagan_bradley_usha_shashi():
    """E5-AYA-07..10 (AC §2.4.2, §2.5.1) and the AC §2.5 FAGAN_BRADLEY / USHA_SHASHI rows."""
    c = Checker("E5-AYA FB/US")
    try:
        c.eq("SE ids", (astro.AYANAMSA_SE_ID["FAGAN_BRADLEY"], astro.AYANAMSA_SE_ID["USHA_SHASHI"]), (0, 4))
        for vid in ("E5-AYA-07", "E5-AYA-08", "E5-AYA-09", "E5-AYA-10"):
            v = E5[vid]
            got = astro.ayanamsa_tt(v["input"]["jdTt"], _settings_of(v), v["input"]["which"])
            c.close(vid, got, v["expected"]["deg"], v["tolerance"]["deg"])
            c.close(vid + " dms", _dms(v["expected"]["dms"]), v["expected"]["deg"], 1e-9)
        # AYA-07's derivation: 24°02'31.36" - 0.41256"; AYA-09: sweph.h 360 - 341.33904 = 18°39'39.456"
        c.close("AYA-07 derivation", 24 + 2 / 60.0 + (31.36 - 0.41256) / 3600.0, E5["E5-AYA-07"]["expected"]["deg"],
                1e-11)
        s_us = astro.sky_settings({"core.ayanamsa.mode": "USHA_SHASHI"})
        c.close("AYA-09 sweph.h constant", astro.ayanamsa_tt(2415020.0, s_us, "mean"), 360 - 341.33904, 1e-9)
        for mode in ("FAGAN_BRADLEY", "USHA_SHASHI"):
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            for i, jd in enumerate(_E5_DATES):
                c.close("%s true %s" % (mode, jd), astro.ayanamsa_ut(jd, s, "true"), _E5_TRUE[mode][i], 1e-9)
                c.close("%s mean %s" % (mode, jd), astro.ayanamsa_ut(jd, s, "mean"), _E5_MEAN[mode][i], 1e-9)
                xx, _name, _flag = swe.fixstar2_ut("Spica", jd, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)
                c.close("%s Spica %s" % (mode, jd), xx[0], _dms(_E5_SPICA[mode][i]), 0.00015 * ARCSEC)
        # AC §2.5 note: TRUE_REVATI fixes ζ Psc at 359°50'; under USHA_SHASHI ζ Psc is then 359°49'18" in 2025
        s_tr = astro.sky_settings({"core.ayanamsa.mode": "TRUE_REVATI"})
        zeta = 359.0 + 50 / 60.0 + (astro.ayanamsa_ut(2460676.5, s_tr) - astro.ayanamsa_ut(2460676.5, s_us))
        c.close("zeta Psc under USHA_SHASHI 2025", zeta, 359 + 49 / 60.0 + 18 / 3600.0, 0.5 * ARCSEC)
    finally:
        astro.init()
    c.done()


def test_e5_planet_table_fields():
    """E5-PT-01..05 (AC §2.7): latitude and speeds of every graha; nodes at exactly +0."""
    c = Checker("E5-PT planet table")
    try:
        v = E5["E5-PT-01"]
        b = astro.chart_bodies(v["input"]["jdUt"], 0.0, 0.0)
        for p, exp in v["expected"]["lat"].items():
            c.close("PT-01 %s lat" % p, b[p]["lat"], exp, v["tolerance"]["lat"])
        # PT-02: tropical speed = speedLon + true-ayanamsa rate (central difference over +-1 h)
        v = E5["E5-PT-02"]
        jd = v["input"]["jdUt"]
        lahiri = astro.sky_settings()
        rate = (astro.ayanamsa_ut(jd + 1 / 24, lahiri) - astro.ayanamsa_ut(jd - 1 / 24, lahiri)) / (2 / 24)
        b = astro.chart_bodies(jd, 0.0, 0.0)
        for p, exp in v["expected"]["tropicalSpeedDegPerDay"].items():
            tol = v["tolerance"]["Mo"] if p == "Mo" else v["tolerance"]["Su,Me,Ve,Ma,Ju,Sa"]
            c.close("PT-02 %s speed" % p, b[p]["speedLon"] + rate, exp, tol)
        # PT-03: Venus at 1992-12-20 0h TD
        v = E5["E5-PT-03"]
        lat = astro.body_position(_tt_to_ut(v["input"]["jdTt"]), "Ve")["lat"]
        c.close("PT-03 Ve lat vs MEEUS", lat, v["expected"]["lat"], v["tolerance"]["lat (vs MEEUS)"])
        c.close("PT-03 Ve lat vs Horizons", lat, v["expected"]["horizons"], v["tolerance"]["lat (vs Horizons)"])
        # PT-04: nodes, both node types
        for nt in ("mean", "true"):
            b = astro.chart_bodies(2451545.0, 0.0, 0.0, 0.0, astro.sky_settings({"core.nodes.type": nt}))
            for p in ("Ra", "Ke"):
                for f in ("lat", "speedLat"):
                    x = b[p][f]
                    c.eq("PT-04 %s %s %s is +0" % (nt, p, f), (x == 0.0, math.copysign(1.0, x)), (True, 1.0))
            c.eq("PT-04 %s Ke lon" % nt, b["Ke"]["lon"], astro.norm(b["Ra"]["lon"] + 180.0))
            c.eq("PT-04 %s Ke speedLon" % nt, b["Ke"]["speedLon"], b["Ra"]["speedLon"])
            c.eq("PT-04 %s Ke distance" % nt, b["Ke"]["distanceAu"], b["Ra"]["distanceAu"])
            c.eq("PT-04 %s no phase off the Moon" % nt, [p for p in astro.PLANETS if "phase" in b[p]], ["Mo"])
        # SE's raw node latitude is round-off, not +0 (AC §2.7): the rule is what makes it +0
        raw = swe.calc_ut(2451545.0, swe.TRUE_NODE, astro.FLAGS_SID)[0][1]
        c.eq("PT-04 raw true-node lat is not exactly 0", raw != 0.0 and abs(raw) < 1e-12, True)
        # the dump's bodies shape carries the same +0
        _aya, bd = astro.positions({"jd_ut": 2451545.0, "lat": 28.6139, "lon": 77.209, "alt": 0.0})
        c.eq("dump Ra/Ke lat +0", [math.copysign(1.0, bd[p]["lat"]) for p in ("Ra", "Ke")], [1.0, 1.0])
        c.eq("dump bodies keys", sorted(bd["Sa"]), ["lat", "lon", "retro", "speed"])
        # PT-05: Saturn retrograde at J2000
        sa = astro.body_position(2451545.0, "Sa")
        c.eq("PT-05 Sa speedLon < 0", sa["speedLon"] < 0, True)
        c.eq("PT-05 Sa retro", sa["retro"], True)
        c.close("PT-05 Sa speed vs Horizons tropical (sidereal is ~4e-5 lower)", sa["speedLon"],
                E5["E5-PT-05"]["expected"]["horizonsTropicalSpeed"], 6e-5)
        # AC §2.7: the Sun's latitude is kept as SE returns it (+0.0002274° at J2000); sidereal lat = tropical lat
        su = astro.body_position(2451545.0, "Su")
        c.close("Sun lat J2000", su["lat"], 0.0002274, 5e-8)
        for p in ("Su", "Mo", "Ve", "Sa"):
            trop = swe.calc_ut(2451545.0, astro._SE_ID[p], swe.FLG_SWIEPH | swe.FLG_SPEED)[0]
            c.close("%s sidereal lat = tropical lat" % p, astro.body_position(2451545.0, p)["lat"], trop[1], 1e-12)
            c.close("%s distance" % p, astro.body_position(2451545.0, p)["distanceAu"], trop[2], 1e-12)
        # topocentric frame (AC §2.1): only the Moon moves much
        topo = astro.sky_settings({"core.positions.topocentric": True})
        bg = astro.chart_bodies(2451545.0, 28.6139, 77.209, 0.0)
        bt = astro.chart_bodies(2451545.0, 28.6139, 77.209, 0.0, topo)
        c.eq("topocentric Moon differs by parallax (0.1°..1.1°)",
             0.1 < abs(astro.signed_diff(bt["Mo"]["lon"], bg["Mo"]["lon"])) < 1.1, True)
        c.eq("topocentric nodes unchanged", (bt["Ra"]["lon"], bt["Ke"]["lon"]), (bg["Ra"]["lon"], bg["Ke"]["lon"]))
        c.eq("phase frames", (bg["Mo"]["phase"]["frame"], bt["Mo"]["phase"]["frame"]), ("geocentric", "topocentric"))
    finally:
        astro.init()
    c.done()


def test_e5_moon_phase():
    """E5-PH-01..09 (AC §2.8): illuminated fraction, waxing flag, elongation and phase angle; boundaries."""
    c = Checker("E5-PH Moon phase")
    try:
        v = E5["E5-PH-01"]
        ph = astro.chart_bodies(_tt_to_ut(v["input"]["jdTt"]), 0.0, 0.0)["Mo"]["phase"]
        c.close("PH-01 k vs MEEUS", ph["illuminatedFraction"], v["expected"]["illuminatedFraction"],
                v["tolerance"]["illuminatedFraction (vs MEEUS)"])
        c.close("PH-01 k vs Horizons", ph["illuminatedFraction"], v["expected"]["horizonsIlluminatedFraction"],
                v["tolerance"]["illuminatedFraction (vs Horizons)"])
        c.eq("PH-01 waxing", ph["waxing"], v["expected"]["waxing"])
        c.close("PH-01 elongation vs Horizons", ph["elongationDeg"], v["expected"]["horizonsElongationDeg"], 0.001)
        for i in range(2, 10):
            vid = "E5-PH-%02d" % i
            v = E5[vid]
            ph = astro.chart_bodies(v["input"]["jdUt"], 0.0, 0.0)["Mo"]["phase"]
            e, t = v["expected"], v["tolerance"]
            c.close(vid + " k", ph["illuminatedFraction"], e["illuminatedFraction"], t["illuminatedFraction"])
            c.close(vid + " elongation", ph["elongationDeg"], e["elongationDeg"], t["elongationDeg"])
            c.close(vid + " phase angle", ph["phaseAngleDeg"], e["phaseAngleDeg"], t["phaseAngleDeg"])
            c.eq(vid + " waxing", ph["waxing"], e["waxing"])
            c.eq(vid + " frame", ph["frame"], "geocentric")
            # the published Horizons longitudes give the same elongation
            hz = astro.norm(float(v["published"]["JPL-HZ Moon"]["ObsEcLon"])
                            - float(v["published"]["JPL-HZ Sun"]["ObsEcLon"]))
            c.close(vid + " elongation = Horizons lon difference", hz, e["elongationDeg"], 1e-7)
        # sidereal and tropical inputs give the same result (the ayanamsa cancels; β is the same)
        jd = E5["E5-PH-04"]["input"]["jdUt"]
        trop = {}
        for p in ("Su", "Mo"):
            xx = swe.calc_ut(jd, astro._SE_ID[p], swe.FLG_SWIEPH | swe.FLG_SPEED)[0]
            trop[p] = {"lon": astro.norm(xx[0]), "lat": xx[1], "distanceAu": xx[2]}
        pt = astro.moon_phase(trop["Su"], trop["Mo"])
        ps = astro.chart_bodies(jd, 0.0, 0.0)["Mo"]["phase"]
        for f in ("illuminatedFraction", "elongationDeg", "phaseAngleDeg"):
            c.close("tropical = sidereal %s" % f, pt[f], ps[f], 1e-9)
        # half-open boundary and the atan2 quadrants (synthetic positions)
        su = {"lon": 100.0, "lat": 0.0, "distanceAu": 1.0}
        for mlon, waxing in ((100.0, True), (280.0, False), (99.9999999, False), (279.9999999, True)):
            ph = astro.moon_phase(su, {"lon": mlon, "lat": 0.0, "distanceAu": 0.0025})
            c.eq("waxing at elongation %r" % astro.norm(mlon - 100.0), ph["waxing"], waxing)
        new = astro.moon_phase(su, {"lon": 100.0, "lat": 0.0, "distanceAu": 0.0025})
        full = astro.moon_phase(su, {"lon": 280.0, "lat": 0.0, "distanceAu": 0.0025})
        c.close("exact new moon k = 0", new["illuminatedFraction"], 0.0, 1e-15)
        c.close("exact new moon i = 180", new["phaseAngleDeg"], 180.0, 1e-12)
        c.close("exact full moon k = 1", full["illuminatedFraction"], 1.0, 1e-15)
        quarter = astro.moon_phase(su, {"lon": 190.0, "lat": 0.0, "distanceAu": 0.0025})
        c.close("quarter: i = 90 + asin(Δ/R)", quarter["phaseAngleDeg"], 90.0 - math.degrees(math.atan2(0.0025, 1.0)),
                1e-12)
        # a 5° latitude keeps k off 1 at an exact longitude opposition (AC §2.8 "Fraction vs elongation")
        off = astro.moon_phase(su, {"lon": 280.0, "lat": 5.0, "distanceAu": 0.0025})
        c.eq("full moon with latitude: waning, k < 1", (off["waxing"], off["illuminatedFraction"] < 0.999), (False, True))
    finally:
        astro.init()
    c.done()


def _vd_check(c, label, d, e, tol_s):
    """Compare a sunwin vedic_day_at dict with a fixture 'expected' block."""
    for key, field in (("sunrise", "sunrise"), ("sunset", "sunset"), ("nextSunrise", "next_sunrise")):
        if key not in e:
            continue
        if e[key] is None:
            c.eq("%s %s null" % (label, key), d[field], None)
        else:
            c.close("%s %s (s)" % (label, key), None if d[field] is None else d[field] * 86400.0,
                    e[key]["jdUt"] * 86400.0, tol_s)
            c.close("%s %s utc (s)" % (label, key), None if d[field] is None else d[field] * 86400.0,
                    _utc(e[key]["utc"]) * 86400.0, tol_s + 0.06)
    if "vara" in e:
        c.eq(label + " vara", d["vara"], e["vara"])
    if "flags" in e:
        f = d["flags"]
        c.eq(label + " flags", {"dayParts": f["day_parts"], "ishta": f["ishta"], "night": f["night"]}, e["flags"])
    if "missing" in e:
        c.eq(label + " missing", d["missing"], e["missing"])


def test_e5_vedic_day():
    """E5-VD-01..11 (AC §6.4): sunriseOnCivilDate, vedicDayAt and its flags at the polar edge."""
    c = Checker("E5-VD polar predicate")
    names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    for i in range(1, 12):
        vid = "E5-VD-%02d" % i
        v = E5[vid]
        inp, e = v["input"], v["expected"]
        lat, lon = _place(v)
        c.eq(vid + " elevation 0, k = 0", (inp["place"]["elevation"], astro.date_line_shift(1.0, lon),
                                          astro.date_line_shift(2.0, lon)), (0, 0, 0))
        tol = 60.0 if v["tolerance"] == "exact" else float(v["tolerance"]["instants"].split()[0])
        days = astro.sun_days(lat, lon, _opts(), 0)
        if "date" in inp:
            y, m, d = (int(x) for x in inp["date"].split("-"))
            sr = days.sunrise_on_civil_date_jd(swe.julday(y, m, d, 0.0, swe.GREG_CAL))
            c.eq(vid + " civil via astro", astro.sunrise_on_civil_date(y, m, d, lat, lon, _opts()), sr)
            if e["sunrise"] is None:
                c.eq(vid + " sunriseOnCivilDate null", sr, None)
            else:
                c.close(vid + " sunriseOnCivilDate (s)", None if sr is None else sr * 86400.0,
                        e["sunrise"]["jdUt"] * 86400.0, tol)
                # G1: its vara is the civil weekday of the date (Python's calendar, 0 = Sunday)
                vara = days.vedic_day_at(sr)["vara"]
                c.eq(vid + " vara = civil weekday", vara, datetime.date(y, m, d).isoweekday() % 7)
                if "varaName" in e:
                    c.eq(vid + " vara name", names[vara], e["varaName"])
                # G4
                c.eq(vid + " vedicDayAt(sr).sunrise is sr", days.vedic_day_at(sr)["sunrise"], sr)
        probes = inp.get("vedicDayAtUtc") or inp.get("utc")
        if probes:
            for ts in ([probes] if isinstance(probes, str) else probes):
                d = astro.vedic_day_at(_utc(ts), lat, lon, _opts())
                _vd_check(c, "%s @%s" % (vid, ts), d, e, tol)
                if "dayNight" in e:
                    exp = e["dayNight"][ts] if isinstance(e["dayNight"], dict) else e["dayNight"]
                    c.eq("%s @%s dayNight" % (vid, ts), d["day_night"], exp)
                if e.get("vara") is not None and "varaName" in e:
                    c.eq("%s @%s vara name" % (vid, ts), names[d["vara"]], e["varaName"])
                c.eq("%s @%s vara lord" % (vid, ts), d["vara_lord"],
                     None if d["vara"] is None else sunwin.VARA_LORDS[d["vara"]])
                # hindu_day needs all three events
                hd = astro.hindu_day(_utc(ts), lat, lon, _opts())
                c.eq("%s @%s hindu_day" % (vid, ts), hd is None, d["sunset"] is None or d["next_sunrise"] is None
                     or d["sunrise"] is None)
    # VD-05: the day's sunrise is also the sunriseOnCivilDate of 2025-05-21
    lat, lon = _place(E5["E5-VD-05"])
    d = astro.vedic_day_at(_utc(E5["E5-VD-05"]["input"]["utc"]), lat, lon, _opts())
    c.eq("VD-05 = sunriseOnCivilDate(2025-05-21)", astro.sunrise_on_civil_date(2025, 5, 21, lat, lon, _opts()),
         d["sunrise"])
    # VD-04: a Vedic day longer than 24 h (24 h 18 min 34 s, ±2 min)
    lat, lon = _place(E5["E5-VD-04"])
    d = astro.vedic_day_at(_utc("2025-07-22T12:00:00Z"), lat, lon, _opts())
    c.close("VD-04 day length (s)", (d["next_sunrise"] - d["sunrise"]) * 86400.0, 24 * 3600 + 18 * 60 + 34, 120.0)
    c.done()


def _fake_sky(rises, sets):
    """Synthetic event lists (λ = 0, so A(n) = n - 0.75): next_rise/next_set return the first listed event >= start."""
    def first(events):
        return lambda a: next((e for e in sorted(events) if e >= a), None)
    return first(rises), first(sets)


def test_e5_vedic_day_boundaries():
    """AC §6.4.1-§6.4.3 boundary semantics on synthetic events (every branch and half-open edge)."""
    c = Checker("E5 Vedic-day boundaries")
    rises = [8.75, 9.75, 10.75, 19.75, 21.75, 29.75, 30.75, 39.3, 49.75, 50.75, 60.75, 61.25]
    sets = [9.25, 10.25, 20.0, 30.75, 40.0, 50.5]
    nr, ns = _fake_sky(rises, sets)
    sd = sunwin.SunDays(0.0, nr, ns, 0)
    # R(n): a rise at exactly A(n) + 1 belongs to window n + 1
    c.eq("R(10)", sd.R(10), 9.75)
    c.eq("R(21) none", sd.R(21), None)
    c.eq("R(61): rise at A(61) + 1 = 61.25 is not in window 61", (sd.R(61), sd.R(62)), (60.75, 61.25))
    # an ordinary day
    d = sd.vedic_day_at(10.0)
    c.eq("ordinary day", (d["index"], d["sunrise"], d["sunset"], d["next_sunrise"], d["day_night"], d["missing"]),
         (10, 9.75, 10.25, 10.75, "day", []))
    c.eq("t = sunset is night", sd.vedic_day_at(10.25)["day_night"], "night")
    c.eq("t = sunrise starts the day", sd.vedic_day_at(9.75)["index"], 10)
    c.eq("just before sunrise: previous day", sd.vedic_day_at(9.7499999)["index"], 9)
    c.eq("t = next sunrise starts the next day", sd.vedic_day_at(10.75)["index"], 11)
    # no next sunrise: the day lasts sunrise + 1 at most, half-open
    d = sd.vedic_day_at(20.5)
    c.eq("no next sunrise", (d["index"], d["sunset"], d["next_sunrise"], d["flags"], d["day_night"], d["missing"]),
         (20, 20.0, None, {"day_parts": True, "ishta": True, "night": False}, None, ["nextSunrise"]))
    c.eq("before that sunset: day", sd.vedic_day_at(19.9)["day_night"], "day")
    c.eq("t = sunrise + 1 - eps", sd.vedic_day_at(20.7499999)["index"], 20)
    d = sd.vedic_day_at(20.75)
    c.eq("t = sunrise + 1: no day", (d["index"], d["missing"], d["flags"]["ishta"]), (None, ["sunrise"], False))
    # sunset only strictly inside (sunrise, end)
    c.eq("sunset = end is no sunset", sd.vedic_day_at(30.0)["sunset"], None)
    c.eq("sunset = end: missing", sd.vedic_day_at(30.0)["missing"], ["sunset"])
    c.eq("sunset inside (sunrise, end)", sd.vedic_day_at(50.0)["sunset"], 50.5)
    sd2 = sunwin.SunDays(0.0, nr, _fake_sky([], [49.75])[1], 0)
    c.eq("sunset at the sunrise instant rejected", sd2.vedic_day_at(50.0)["sunset"], None)
    sd3 = sunwin.SunDays(0.0, nr, _fake_sky([], [11.0])[1], 0)
    c.eq("sunset after the next sunrise rejected", sd3.vedic_day_at(10.0)["sunset"], None)
    # sunriseOnCivilDate: window n only, r >= jd0
    c.eq("civil: R(n) < jd0 -> None (never R(n + 1))", sd.sunrise_on_civil_date_jd(39.5), None)
    c.eq("civil: R(n) = jd0 -> R(n)", sunwin.SunDays(0.0, _fake_sky([49.5], [])[0]).sunrise_on_civil_date_jd(49.5),
         49.5)
    c.eq("civil ordinary", sd.sunrise_on_civil_date_jd(9.5), 9.75)
    try:
        sd.sunrise_on_civil_date_jd(9.75)
        c.eq("civil JD must end in .5", False, True)
    except ValueError:
        c.eq("civil JD must end in .5", True, True)
    # vara with the date-line shift k; the lord
    for k in (-1, 0, 1):
        d = sunwin.SunDays(0.0, nr, ns, k).vedic_day_at(10.0)
        c.eq("vara k=%d" % k, (d["vara"], d["vara_lord"]), ((11 + k) % 7, sunwin.VARA_LORDS[(11 + k) % 7]))
    # the callable wrappers agree with the class
    c.eq("sunrise_before", sunwin.sunrise_before(20.5, 0.0, nr), 19.75)
    c.eq("sunrise_before none", sunwin.sunrise_before(20.75, 0.0, nr), None)
    c.eq("next_sunrise_after: R(n + 1) only", (sunwin.next_sunrise_after(19.75, 0.0, nr),
                                               sunwin.next_sunrise_after(9.75, 0.0, nr)), (None, 10.75))
    c.eq("vedic_day_index", (sunwin.vedic_day_index(20.5, 0.0, nr), sunwin.vedic_day_index(21.0, 0.0, nr)),
         (20, None))
    c.done()


def test_e5_moon_events():
    """E5-MR-01..07 (AC §6.5): moonEventsBetween and nextMoonEvent."""
    c = Checker("E5-MR moonrise/moonset")
    for i in range(1, 8):
        vid = "E5-MR-%02d" % i
        v = E5[vid]
        inp, e = v["input"], v["expected"]
        lat, lon = _place(v)
        st = inp["settings"]
        settings = [{}] if isinstance(st, str) else ([st] if isinstance(st, dict) else st)
        tol = 0.0 if v["tolerance"] == "exact" else v["tolerance"].get("instants") or v["tolerance"].get("value")
        tol = 0.0 if not tol else float(tol.split()[0])
        for s in settings:
            sky = astro.sky_settings(s)
            mw = astro.moon_windows(lat, lon, astro.sun_opts(sky))
            lab = "%s %s" % (vid, sky["core.sunrise.definition"])
            if v["kind"] == "moonEventsBetween":
                got = mw.events_between(_utc(inp["fromUtc"]), _utc(inp["toUtc"]))
                c.eq(lab + " kinds", [k for k, _e in got], [x["kind"] for x in e["events"]])
                for (k, jd), x in zip(got, e["events"]):
                    c.close("%s %s (s)" % (lab, k), jd * 86400.0, _utc(x["utc"]) * 86400.0, tol)
                    if "jdUt" in x:
                        c.close("%s %s jd (s)" % (lab, k), jd * 86400.0, x["jdUt"] * 86400.0, tol)
            else:
                vals = []
                for q in inp["queries"]:
                    vals.append(mw.next_event(_utc(q["fromUtc"]), q["kind"]))
                    # a fresh window object (no memo) gives the same double
                    fresh = astro.moon_windows(lat, lon, astro.sun_opts(sky)).next_event(_utc(q["fromUtc"]), q["kind"])
                    c.eq("%s %s fresh = memo" % (lab, q["fromUtc"]), fresh, vals[-1])
                if "allEqual" in e:
                    c.eq(lab + " bit-identical", len(set(vals)), 1)
                    c.close(lab + " value (s)", vals[0] * 86400.0, _utc(e["value"]["utc"]) * 86400.0, tol)
                else:
                    for q, got in zip(inp["queries"], vals):
                        x = e[q["fromUtc"]]
                        if x is None:
                            c.eq("%s %s null" % (lab, q["fromUtc"]), got, None)
                        else:
                            c.close("%s %s (s)" % (lab, q["fromUtc"]), None if got is None else got * 86400.0,
                                    _utc(x["utc"]) * 86400.0, tol)
    # AC §6.5 MR-01 "local" times in IST agree with the UTC ones (the fixture's own consistency)
    for x in E5["E5-MR-01"]["expected"]["events"]:
        h, m = (int(p) for p in x["local"].split()[0].split(":"))
        c.close("MR-01 IST = UTC + 5:30 (%s)" % x["kind"], (_utc(x["utc"]) + 5.5 / 24) % 1.0,
                ((h * 60 + m) / 1440.0 + 0.5) % 1.0, 1e-9)
    # half-open span and the RangeError
    lat, lon = _place(E5["E5-MR-01"])
    mw = astro.moon_windows(lat, lon, _opts("upperLimbRefracted"))
    (k, rise), = [ev for ev in mw.events_between(_utc("2024-12-31T18:30:00Z"), _utc("2025-01-01T09:00:00Z"))]
    c.eq("event exactly at t1 belongs to the next span", mw.events_between(rise - 0.5, rise), [])
    c.eq("event exactly at t0 counts", mw.events_between(rise, rise + 0.1)[0], ("rise", rise))
    c.eq("event exactly at t is next", mw.next_event(rise, "rise"), rise)
    for t0, t1 in ((rise, rise), (rise, rise - 1), (rise, rise + 32.0001)):
        try:
            mw.events_between(t0, t1)
            c.eq("span %r rejected" % (t1 - t0), False, True)
        except ValueError:
            c.eq("span %r rejected" % (t1 - t0), True, True)
    c.eq("32 d span accepted", isinstance(mw.events_between(rise, rise + 32.0), list), True)
    c.done()


def _moon_altitude_events(lat, lon, t0, t1, step_min=2.0):
    """Brute force: sign changes of the geometric (airless) altitude of the Moon's topocentric centre on a grid, linearly
    interpolated (the hinduGeometric Moon of AC §6.5). Independent of rise_trans."""
    swe.set_topo(lon, lat, 0.0)
    out, prev = [], None
    n = int(math.ceil((t1 - t0) * 1440.0 / step_min))
    for i in range(n + 1):
        t = t0 + i * step_min / 1440.0
        xx = swe.calc_ut(t, swe.MOON, swe.FLG_SWIEPH | swe.FLG_TOPOCTR)[0]
        alt = swe.azalt(t, swe.ECL2HOR, (lon, lat, 0.0), 0.0, 0.0, (xx[0], xx[1], xx[2]))[1]
        if prev is not None and (prev[1] < 0) != (alt < 0):
            tc = prev[0] + (t - prev[0]) * prev[1] / (prev[1] - alt)
            out.append(("rise" if alt >= 0 else "set", tc))
        prev = (t, alt)
    return out


def test_e5_moon_brute_force():
    """AC §6.5 validation in the oracle: the canonical-window events equal a brute-force altitude scan (hinduGeometric =
    topocentric centre, no refraction) at New Delhi and Tromsø, including days with a circumpolar Moon."""
    c = Checker("E5 Moon vs altitude scan")
    doubles = 0
    for name, lat, lon, start, days in (("New Delhi", 28.6139, 77.209, "2025-01-01T00:00:00Z", 6),
                                        ("Tromso", 69.6489, 18.95508, "2025-01-05T00:00:00Z", 12),
                                        ("Tromso", 69.6489, 18.95508, "2025-01-19T00:00:00Z", 13),
                                        ("Tromso", 69.6489, 18.95508, "2025-08-26T00:00:00Z", 28)):
        t0 = _utc(start)
        t1 = t0 + days
        ref = _moon_altitude_events(lat, lon, t0, t1)
        mw = astro.moon_windows(lat, lon, _opts())
        got = mw.events_between(t0, t1)
        # windows holding two events of one kind (the 10-minute restart finds the second)
        doubles += sum(1 for n in range(sunwin.window_of(t0, lon), sunwin.window_of(t1, lon) + 1)
                       for kind in ("rise", "set") if len(mw.E(n, kind)) > 1)
        c.eq("%s %s kinds" % (name, start), [k for k, _ in got], [k for k, _ in ref])
        for (k, a), (_k, b) in zip(got, ref):
            c.close("%s %s %s (s)" % (name, start, k), a * 86400.0, b * 86400.0, 30.0)
        # chained events alternate rise/set
        c.eq("%s %s alternate" % (name, start), all(got[j][0] != got[j + 1][0] for j in range(len(got) - 1)), True)
    c.eq("a window with two events of one kind was exercised", doubles >= 3, True)
    c.done()


def _g6_class(days, t, lon, k=0):
    """AC §6.4.3 G6 (NORTH-STAR INV-055 with its polar-edge exception): (expected vara, class) for an instant in a day.
    N = floor(t + 0.5 + λ/360) is t's LMT date; wd its civil weekday from the Python calendar (independent of vara_index)."""
    n_date = math.floor(t + 0.5 + lon / 360.0)
    wd = (datetime.date(2000, 1, 1) + datetime.timedelta(days=n_date - 2451545 + k)).isoweekday() % 7
    r_n, r_n1 = days.R(n_date), days.R(n_date + 1)
    if r_n1 is not None and r_n1 <= t:
        return (wd + 1) % 7, "+1"  # the next date's sunrise came before local mean midnight
    if r_n is None or t < r_n:
        return (wd - 1) % 7, "-1"  # the day began on the previous date
    return wd, "0"


def test_e5_polar_properties():
    """AC §6.4 guarantees G1-G6 over |φ| 64-72°, λ ∈ {-150, 0, 100}, all three definitions, every date of 2025, plus an
    independent reformulation of vedicDayIndex (latest canonical sunrise <= t whose day has not ended). G6 is INV-055
    with the AC §6.4.3 polar-edge exception, probed also at every window sunrise that precedes local mean midnight."""
    c = Checker("E5 polar properties")
    j2025 = swe.julday(2025, 1, 1, 0.0, swe.GREG_CAL)
    base = datetime.date(2025, 1, 1)
    stats = {"dates": 0, "sunrises": 0, "probes": 0, "ishta": 0}
    g6 = {"+1": 0, "-1": 0, "0": 0}
    pre_midnight = []
    bad = []
    for definition in ("hinduGeometric", "discCentreRefracted", "upperLimbRefracted"):
        for lat in (64.0, 66.5, 69.0, 72.0, -64.0, -66.5, -69.0, -72.0):
            for lon in (-150.0, 0.0, 100.0):
                k = 0
                days = astro.sun_days(lat, lon, _opts(definition), k)
                prev = None
                for i in range(365):
                    stats["dates"] += 1
                    jm = j2025 + i
                    sr = days.sunrise_on_civil_date_jd(jm - k)
                    if sr is not None:
                        stats["sunrises"] += 1
                        d = days.vedic_day_at(sr)
                        date = base + datetime.timedelta(days=i)
                        if d["vara"] != date.isoweekday() % 7:  # G1
                            bad.append(("G1", definition, lat, lon, str(date)))
                        if d["sunrise"] != sr:  # G4
                            bad.append(("G4", definition, lat, lon, str(date)))
                        if prev is not None and prev == sr:  # G2
                            bad.append(("G2", definition, lat, lon, str(date)))
                    prev = sr
                    probes = [jm - lon / 360.0 + frac for frac in (0.13, 0.5, 0.87)]
                    r_n = days.R(int(jm + 0.5))
                    if sr is None and r_n is not None:  # AC §6.4.1: a window sunrise before local mean midnight
                        jd0 = jm - lon / 360.0
                        pre_midnight.append((definition, lat, lon, str(base + datetime.timedelta(days=i))))
                        if not (jd0 - 0.25 <= r_n < jd0):
                            bad.append(("pre-midnight bound", definition, lat, lon, r_n, jd0))
                        probes += [r_n, (r_n + jd0) / 2, jd0 - 1e-7]
                    for t in probes:
                        stats["probes"] += 1
                        d = days.vedic_day_at(t)
                        # independent reformulation: the latest R(m) <= t (m = w, w-1, w-2, w-3) with t < end(m)
                        w = sunwin.window_of(t, lon)
                        ref = None
                        for m in (w, w - 1, w - 2, w - 3):
                            r = days.R(m)
                            if r is not None and r <= t:
                                nxt = days.R(m + 1)
                                end = nxt if nxt is not None else r + 1
                                ref = m if t < end else None
                                break
                        if d["index"] != ref:
                            bad.append(("index", definition, lat, lon, t, d["index"], ref))
                        if d["index"] is None:
                            if d["missing"] != ["sunrise"] or any(d["flags"].values()) or d["vara"] is not None:
                                bad.append(("no-day shape", definition, lat, lon, t))
                            continue
                        stats["ishta"] += 1
                        want, cls = _g6_class(days, t, lon, k)  # G6
                        g6[cls] += 1
                        if d["vara"] != want:
                            bad.append(("G6", cls, definition, lat, lon, t, d["vara"], want))
                        sunrise, sunset, nxt = d["sunrise"], d["sunset"], d["next_sunrise"]
                        end = nxt if nxt is not None else sunrise + 1
                        if not (0 <= t - sunrise < end - sunrise):  # G5: iṣṭakāla < 60 ghaṭī (dayFraction)
                            bad.append(("G5", definition, lat, lon, t))
                        if sunset is not None and not (sunrise < sunset < end):
                            bad.append(("sunset bound", definition, lat, lon, t))
                        if d["flags"] != {"day_parts": sunset is not None, "ishta": True,
                                          "night": sunset is not None and nxt is not None}:
                            bad.append(("flags", definition, lat, lon, t))
                        if d["missing"] != [n for n, x in (("sunset", sunset), ("nextSunrise", nxt)) if x is None]:
                            bad.append(("missing", definition, lat, lon, t))
                        dn = "day" if sunset is not None and t < sunset else (
                            "night" if sunset is not None and nxt is not None else None)
                        if d["day_night"] != dn:
                            bad.append(("dayNight", definition, lat, lon, t))
                        # G3: a fresh (un-memoised) query of the same instant gives the same events bit for bit
                        if i % 61 == 0:
                            f = astro.vedic_day_at(t, lat, lon, _opts(definition), k)
                            if (f["sunrise"], f["sunset"], f["next_sunrise"], f["vara"]) != \
                                    (sunrise, sunset, nxt, d["vara"]):
                                bad.append(("G3", definition, lat, lon, t))
    c.eq("violations (first 5)", bad[:5], [])
    c.eq("scan covered polar days and nights", (stats["sunrises"] < stats["dates"], stats["ishta"] < stats["probes"]),
         (True, True))
    # AC §6.4.3: 72° S 0° has a window sunrise before local mean midnight under every definition (November 2025)
    c.eq("pre-midnight sunrises at 72 S 0 E", sorted({x[0] for x in pre_midnight if x[1:3] == (-72.0, 0.0)}),
         ["discCentreRefracted", "hinduGeometric", "upperLimbRefracted"])
    c.eq("G6 classes all occur", all(v > 0 for v in g6.values()), True)
    print("  polar scan: %(dates)d civil dates, %(sunrises)d sunrises, %(probes)d probe instants, %(ishta)d in a day"
          % stats)
    print("  G6 classes: %s; pre-midnight window sunrises: %d" % (g6, len(pre_midnight)))
    c.done()


def test_e5_inv055_polar_edge():
    """AC §6.4.3 INV-055 resolution, the worked example: 67° S 0°, hinduGeometric (λ = 0, LMT = UT). Wednesday 2025-12-10
    sunrise 00:13:46.4, sunset 23:49:19.0, and a second sunrise at 23:56:35.6, before local mean midnight: it starts
    Thursday's Vedic day (vara 4), which has neither sunset nor next sunrise; 2025-12-11 has no sunrise of its own."""
    c = Checker("E5 INV-055 polar edge")
    days = astro.sun_days(-67.0, 0.0, _opts("hinduGeometric"), 0)

    def hms(jd):
        y, m, d, h = swe.revjul(jd, swe.GREG_CAL)
        return "%04d-%02d-%02d %s" % (y, m, d, "%02d:%02d:%04.1f" % (int(h), int(h * 60) % 60, (h * 3600) % 60))

    wed = swe.julday(2025, 12, 10, 0.0, swe.GREG_CAL)
    c.eq("Wed sunrise", hms(days.sunrise_on_civil_date_jd(wed)), "2025-12-10 00:13:46.4")
    c.eq("Thu has no sunrise of its own", days.sunrise_on_civil_date_jd(wed + 1), None)
    noon = days.vedic_day_at(wed + 0.5)
    c.eq("Wed noon", (noon["vara"], hms(noon["sunset"]), hms(noon["next_sunrise"]), noon["day_night"], noon["missing"]),
         (3, "2025-12-10 23:49:19.0", "2025-12-10 23:56:35.6", "day", []))
    late = wed + (23 + 58 / 60.0) / 24.0
    v = days.vedic_day_at(late)
    c.eq("Wed 23:58 is Thursday's day", (v["vara"], v["vara_lord"], hms(v["sunrise"]), v["sunset"], v["next_sunrise"],
                                          v["missing"], v["day_night"]),
         (4, "Ju", "2025-12-10 23:56:35.6", None, None, ["sunset", "nextSunrise"], None))
    c.eq("Wed 23:58 G6 class", _g6_class(days, late, 0.0), (4, "+1"))
    c.eq("Thu noon keeps Thursday", days.vedic_day_at(wed + 1.5)["vara"], 4)
    c.eq("Thu 23:58: no Vedic day", days.vedic_day_at(late + 1)["index"], None)
    c.done()


def _case(lat=28.6139, lon=77.209, jd=2451545.0, tz=5.5, calc=None):
    case = {"id": "T", "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": tz, "delta_t": 0.0007}
    if calc is not None:
        case["dump_settings"] = {"calc": calc}
    return case


def test_e5_sky_ext():
    """AC §6.6 sky-ext: shape, P1 rule, civil date, probes and consistency with the direct functions; VARIANTS."""
    c = Checker("E5 sky-ext")
    try:
        c.eq("P1 north", sunwin.high_latitude(28.6139), 64 + (28.6139 % 8))
        c.eq("P1 south", sunwin.high_latitude(-33.8688), -(64 + (33.8688 % 8)))
        c.eq("P1 zero", sunwin.high_latitude(0.0), 64.0)
        c.eq("P1 range", all(64 <= abs(sunwin.high_latitude(x / 10.0)) < 72 for x in range(-600, 661)), True)
        c.eq("civil date", sunwin.civil_date_of(2451545.0, 5.5), (2451544.5, "2000-01-01"))
        c.eq("civil date west", sunwin.civil_date_of(2451545.0, -13.0), (2451543.5, "1999-12-31"))
        for case in (_case(), _case(lat=-33.8688, lon=151.2093, jd=2460847.2, tz=10.0),
                     _case(lat=65.9, lon=-150.0, jd=2460847.9, tz=-10.0), _case(lat=-60.0, lon=0.0, jd=2461041.5, tz=0)):
            with dump_settings.case_scope(case):
                out = sunwin.sky_ext(case)
            lab = "case %r/%r" % (case["lat"], case["jd_ut"])
            c.eq(lab + " keys", list(out), ["ayanamsa", "moon_phase", "places"])
            s = astro.sky_settings()
            c.eq(lab + " ayanamsa", out["ayanamsa"], {"true": astro.ayanamsa_ut(case["jd_ut"], s, "true"),
                                                      "mean": astro.ayanamsa_ut(case["jd_ut"], s, "mean")})
            ph = astro.chart_bodies(case["jd_ut"], case["lat"], case["lon"])["Mo"]["phase"]
            c.eq(lab + " moon_phase", out["moon_phase"], {
                "illuminated_fraction": ph["illuminatedFraction"], "waxing": ph["waxing"],
                "elongation_deg": ph["elongationDeg"], "phase_angle_deg": ph["phaseAngleDeg"], "frame": "geocentric"})
            c.eq(lab + " place lats", [p["lat"] for p in out["places"]],
                 [case["lat"], sunwin.high_latitude(case["lat"])])
            k = astro.date_line_shift(case["tz_offset_hours"], case["lon"])
            for p in out["places"]:
                j, date = sunwin.civil_date_of(case["jd_ut"], case["tz_offset_hours"])
                y, m, d = (int(x) for x in date.split("-"))
                c.eq(lab + " civil", p["civil"], {"date": date, "sunrise_jd": astro.sunrise_on_civil_date(
                    y, m, d, p["lat"], case["lon"], _opts(), k)})
                c.eq(lab + " probe instants", [x["t_jd"] for x in p["days"]],
                     [case["jd_ut"], case["jd_ut"] + 0.4, case["jd_ut"] - 0.65])
                for x in p["days"]:
                    d = astro.vedic_day_at(x["t_jd"], p["lat"], case["lon"], _opts(), k)
                    c.eq(lab + " day", x, {"t_jd": x["t_jd"], "index": d["index"], "sunrise_jd": d["sunrise"],
                                           "sunset_jd": d["sunset"], "next_sunrise_jd": d["next_sunrise"],
                                           "vara": d["vara"], "flags": d["flags"], "missing": d["missing"],
                                           "day_night": d["day_night"]})
                ev = p["moon"]["events"]
                c.eq(lab + " events sorted, in [jd-1, jd+1)", all(case["jd_ut"] - 1 <= e["at_jd"] < case["jd_ut"] + 1
                                                                 for e in ev) and
                     [e["at_jd"] for e in ev] == sorted(e["at_jd"] for e in ev), True)
                for kind in ("rise", "set"):
                    nxt = p["moon"]["next_%s_jd" % kind]
                    later = [e["at_jd"] for e in ev if e["kind"] == kind and e["at_jd"] >= case["jd_ut"]]
                    c.eq(lab + " next %s consistent with events" % kind, nxt is None or nxt >= case["jd_ut"], True)
                    if later:
                        c.eq(lab + " next %s = first later event" % kind, nxt, later[0])
        # VARIANTS: a sunrise / topocentric patch is honoured; the frame follows the setting
        case = _case(calc={"core": {"positions": {"topocentric": True}, "sunrise": {"definition": "upperLimbRefracted"}}})
        dump_settings.check(case, sunwin.VARIANTS["sky-ext"])
        dump_settings.check(case, astro.VARIANTS["bodies"])
        dump_settings.check(case, astro.VARIANTS["ayanamsa"])
        with dump_settings.case_scope(case):
            out = sunwin.sky_ext(case)
            _aya, bd = astro.positions(case)
        c.eq("topocentric frame", out["moon_phase"]["frame"], "topocentric")
        topo = astro.chart_bodies(case["jd_ut"], case["lat"], case["lon"], 0.0,
                                  astro.sky_settings({"core.positions.topocentric": True}))
        c.eq("topocentric dump Moon", bd["Mo"]["lon"], topo["Mo"]["lon"])
        d = astro.vedic_day_at(case["jd_ut"], case["lat"], case["lon"], _opts("upperLimbRefracted"))
        c.eq("upperLimb sunrise", out["places"][0]["days"][0]["sunrise_jd"], d["sunrise"])
        # AC §6.6: P1 stands at 1000 m, read only under useElevation (the Review log 11 dip branch of the sweep)
        c.eq("P1 elevation", sunwin.P1_ELEVATION_M, 1000.0)
        case = _case(lat=4.5, jd=2460755.2, calc={"core": {"sunrise": {"definition": "upperLimbRefracted",
                                                                       "useElevation": True}}})
        with dump_settings.case_scope(case):
            out = sunwin.sky_ext(case)
        lat1 = sunwin.high_latitude(4.5)
        p1 = out["places"][1]["days"][0]
        dip = astro.vedic_day_at(case["jd_ut"], lat1, case["lon"],
                                 astro.SunOpts("upperLimbRefracted", use_elevation=True, elevation=1000.0))
        flat = astro.vedic_day_at(case["jd_ut"], lat1, case["lon"], _opts("upperLimbRefracted"))
        c.eq("P1 dip sunrise", (p1["sunrise_jd"], p1["sunset_jd"]), (dip["sunrise"], dip["sunset"]))
        c.eq("P1 dip moves the events", (dip["sunrise"] != flat["sunrise"], dip["sunset"] != flat["sunset"]),
             (True, True))
        d0 = astro.vedic_day_at(case["jd_ut"], 4.5, case["lon"],
                                astro.SunOpts("upperLimbRefracted", use_elevation=True, elevation=0.0))
        c.eq("P0 keeps the case altitude 0", out["places"][0]["days"][0]["sunrise_jd"], d0["sunrise"])
        # core.ayanamsa.mode is implemented but not declared (astro.PENDING_LEAVES)
        c.eq("mode leaf pending", ("core.ayanamsa.mode" in sunwin.VARIANTS["sky-ext"],
                                   "core.ayanamsa.mode" in astro.VARIANTS["bodies"], astro.PENDING_LEAVES),
             (False, False, ["core.ayanamsa.mode"]))
        # USER patch through the case scope (kind 'mean', V = old default) moves the ayanamsa by Δψ-sized amounts
        case = _case(calc={"core": {"ayanamsa": {"mode": "USER", "userAyanT0Kind": "mean",
                                                 "userAyanT0Deg": 23.250182778}}})
        with dump_settings.case_scope(case):
            out = sunwin.sky_ext(case)
        c.close("USER legacy - LAHIRI (arcsec)", (out["ayanamsa"]["true"] - astro.ayanamsa_ut(
            2451545.0, astro.sky_settings(), "true")) * 3600.0, 16.6386, 5e-3)
    finally:
        astro.init()
    c.done()


def test_e5_variant_file():
    """AC §6.6 oracle/variants/sky.json: sections and the patches the oracle declares today."""
    c = Checker("E5 sky.json")
    path = os.path.join(_vec.ORACLE, "variants", "sky.json")
    with open(path, encoding="utf-8") as f:
        var = json.load(f)
    c.eq("sections", var["sections"], ["ayanamsa", "bodies", "sky-ext"])
    for i, patch in enumerate(var["patches"]):
        case = _case(calc=patch)
        for key, sup in (("ayanamsa", astro.VARIANTS["ayanamsa"]), ("bodies", astro.VARIANTS["bodies"]),
                         ("sky-ext", sunwin.VARIANTS["sky-ext"])):
            try:
                dump_settings.check(case, sup)
                c.eq("patch %d declared for %s" % (i, key), True, True)
            except dump_settings.UnsupportedVariant as e:
                c.eq("patch %d declared for %s" % (i, key), str(e), None)
    c.done()


# =============================================================================================
# AC §2.2.1 (Port-C ruling C1): the star-anchored ayanāṃśas leave out the Sun's light deflection of their star. The
# twin of the 'astro-core §2.2.1' block of test/core/ephemeris.test.ts: astro.py checked against SE called directly
# with the spec's flags and arithmetic, under the SE state astro.py set last. Every test restores the default mode.
# =============================================================================================

C1_MODES = ("TRUE_CITRA", "TRUE_REVATI", "TRUE_PUSHYA")
OTHER_MODES = tuple(m for m in astro.AYANAMSA_SE_ID if m not in C1_MODES)
C1_H = 2.0 ** -10  # AC §2.2.1 (3)
C1_BODIES = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS,
             "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}
# 1900, J2000, the δ Cnc passage of 2026 and the Sun 0.08° from δ Cnc in 2090 (IR-GO F4), 1986's ζ Psc passage
C1_INSTANTS = (2415020.5, 2451545.0, 2461253.815, 2484630.3, 2446530.34)
DELHI_TOPO = (77.209, 28.6139, 216.0)  # set_topo order (lon, lat, alt)
NOGDEFL = swe.FLG_SWIEPH | swe.FLG_NOGDEFL


def _c1_settings(mode, nodes="mean", topocentric=False):
    return astro.sky_settings({"core.ayanamsa.mode": mode, "core.nodes.type": nodes,
                               "core.positions.topocentric": topocentric})


def _c1_m(t):
    """AC §2.2.1 (2) under the mode set last."""
    return swe.get_ayanamsa_ex_ut(t, NOGDEFL | swe.FLG_NONUT)[1]


def _c1_rate(t):
    """AC §2.2.1 (3)."""
    lo, hi = max(t - C1_H, astro.JD_MIN), min(t + C1_H, astro.JD_MAX)
    return (_c1_m(hi) - _c1_m(lo)) / (hi - lo)


# AC §2.5 rows marked C1 at Jan 1 0h UT of 1900, 1950, 2000, 2025 (_E5_DATES), recomputed under AC §2.2.1 (1), (2), (6)
_C1_TRUE = {"TRUE_CITRA": (22.449596567, 23.141361086, 23.836081331, 24.189038579),
            "TRUE_PUSHYA": (21.334223767, 22.027220390, 22.723178701, 23.076704467),
            "TRUE_REVATI": (18.650139833, 19.344247225, 20.041321815, 20.395253961)}
_C1_MEAN = {"TRUE_CITRA": (22.444753936, 23.142278654, 23.839951069, 24.188983540)}
_C1_SPICA = {"TRUE_CITRA": ("179°59'59.9949\"", "179°59'59.9948\"", "179°59'59.9947\"", "179°59'59.9948\""),
             "TRUE_PUSHYA": ("181°06'55.3369\"", "181°06'50.9013\"", "181°06'46.4442\"", "181°06'44.3976\"")}


def test_c1_reference_values():
    """AC §2.5's rows marked C1, to half a unit of their last printed digit (5e-10°; Spica 0.00005″)."""
    c = Checker("AC §2.5 C1 rows")
    try:
        for mode, rows in _C1_TRUE.items():
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            for jd, exp in zip(_E5_DATES, rows):
                c.close("%s true %s" % (mode, jd), astro.ayanamsa_ut(jd, s, "true"), exp, 5e-10)
        for mode, rows in _C1_MEAN.items():
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            for jd, exp in zip(_E5_DATES, rows):
                c.close("%s mean %s" % (mode, jd), astro.ayanamsa_ut(jd, s, "mean"), exp, 5e-10)
        for mode, rows in _C1_SPICA.items():
            astro.apply_sidereal_mode(astro.sky_settings({"core.ayanamsa.mode": mode}))
            for jd, exp in zip(_E5_DATES, rows):
                c.close("%s Spica %s" % (mode, jd), astro.fixed_star_lon("Spica", jd), _dms(exp), 0.00005 * ARCSEC)
    finally:
        astro.init()
    c.done()


def test_c1_ayanamsa_flags():
    """AC §2.2.1 (1), (2), (7): every ayanāṃśa call takes SEFLG_NOGDEFL under the three modes and SE's own flags under
    every other mode, bit for bit; SE honours the flag (at JD 2484630.30 SE's TRUE_PUSHYA value minus (1) is −2.60″; on
    1 January 2000 the three differ from SE's by more than 5e-4″ and less than 0.01″)."""
    c = Checker("AC §2.2.1 (1) (2) ayanamsa")
    try:
        c.eq("modes", (len(OTHER_MODES), sorted(astro.AYANAMSA_SE_ID[m] for m in C1_MODES)),
             (len(astro.AYANAMSA_SE_ID) - 3, [27, 28, 29]))
        for mode in C1_MODES + OTHER_MODES:
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            extra = swe.FLG_NOGDEFL if mode in C1_MODES else 0
            for t in C1_INSTANTS:
                at = "%s %r" % (mode, t)
                tr = astro.ayanamsa_ut(t, s, "true")
                c.eq(at + " true", tr, swe.get_ayanamsa_ex_ut(t, swe.FLG_SWIEPH | extra)[1])
                c.eq(at + " mean", astro.ayanamsa_ut(t, s, "mean"),
                     swe.get_ayanamsa_ex_ut(t, swe.FLG_SWIEPH | extra | swe.FLG_NONUT)[1])
                c.eq(at + " TT true", astro.ayanamsa_tt(t, s, "true"),
                     swe.get_ayanamsa_ex(t, swe.FLG_SWIEPH | extra)[1])
                c.eq(at + " TT mean", astro.ayanamsa_tt(t, s, "mean"),
                     swe.get_ayanamsa_ex(t, swe.FLG_SWIEPH | extra | swe.FLG_NONUT)[1])
                c.eq(at + " display", astro.ayanamsa(t), tr)
        one = astro.ayanamsa_ut(2484630.3, astro.sky_settings({"core.ayanamsa.mode": "TRUE_PUSHYA"}))
        c.close("SE TRUE_PUSHYA - (1) at JD 2484630.30 (arcsec)",
                (swe.get_ayanamsa_ex_ut(2484630.3, swe.FLG_SWIEPH)[1] - one) * 3600.0, -2.60, 0.005)
        for mode in C1_MODES:
            d = abs(astro.ayanamsa_ut(2451544.5, astro.sky_settings({"core.ayanamsa.mode": mode}))
                    - swe.get_ayanamsa_ex_ut(2451544.5, swe.FLG_SWIEPH)[1]) * 3600.0
            c.eq("%s |(1) - SE| on 2000-01-01 in (5e-4, 0.01) arcsec (%.5f)" % (mode, d), 5e-4 < d < 0.01, True)
    finally:
        astro.init()
    c.done()


def test_c1_positions():
    """AC §2.2.1 (4): a position is the mean-equinox call minus (2), its speed minus (2)'s rate, bit for bit; geocentric
    and topocentric (New Delhi), mean and true nodes; latitude, distance and their speeds as returned (nodes +0,
    AC §2.7); the flag r's (calc_ut); Ketu from Rāhu (AC §3.1)."""
    c = Checker("AC §2.2.1 (4) positions")
    try:
        for mode in C1_MODES:
            for nodes, topocentric in (("mean", False), ("true", False), ("mean", True)):
                s = _c1_settings(mode, nodes, topocentric)
                astro.apply_sidereal_mode(s)
                topo = DELHI_TOPO if topocentric else None
                for t in C1_INSTANTS:
                    for b, ipl in C1_BODIES.items():
                        at = "%s %s %s %r %s" % (mode, nodes, "topo" if topocentric else "geo", t, b)
                        p = astro.body_position(t, b, topo, nodes)
                        if b == "Ra" and nodes == "true":
                            ipl = swe.TRUE_NODE
                        flags = swe.FLG_SWIEPH | swe.FLG_SPEED | (swe.FLG_TOPOCTR if topocentric else 0)
                        d, flag = swe.calc_ut(t, ipl, flags | swe.FLG_NONUT)
                        c.eq(at + " lon", p["lon"], astro.norm(d[0] - _c1_m(t)))
                        c.eq(at + " speedLon", p["speedLon"], d[3] - _c1_rate(t))
                        c.eq(at + " distanceAu", p["distanceAu"], d[2])
                        c.eq(at + " lat, speedLat", (p["lat"], p["speedLat"]),
                             (0.0, 0.0) if b == "Ra" else (d[1], d[4]))
                        c.eq(at + " flag", astro.calc_ut(t, ipl, flags | swe.FLG_SIDEREAL)[1], flag)
                    ra, ke = astro.body_position(t, "Ra", topo, nodes), astro.body_position(t, "Ke", topo, nodes)
                    c.eq("%s %s Ke %r" % (mode, nodes, t), (ke["lon"], ke["speedLon"]),
                         (astro.norm(ra["lon"] + 180.0), ra["speedLon"]))
    finally:
        astro.init()
    c.done()


def test_c1_rate_at_the_range_ends():
    """AC §2.2.1 (3): the rate is the central difference inside the usable range and one-sided at its ends, never
    evaluated outside it."""
    c = Checker("AC §2.2.1 (3) rate")
    try:
        astro.apply_sidereal_mode(astro.sky_settings({"core.ayanamsa.mode": "TRUE_PUSHYA"}))

        def v(t):
            return swe.calc_ut(t, swe.SATURN, swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_NONUT)[0][3]

        lo, hi, j2000 = astro.JD_MIN, astro.JD_MAX, 2451545.0
        c.eq("jdUtMin", astro.body_position(lo, "Sa")["speedLon"], v(lo) - (_c1_m(lo + C1_H) - _c1_m(lo)) / C1_H)
        c.eq("jdUtMax", astro.body_position(hi, "Sa")["speedLon"], v(hi) - (_c1_m(hi) - _c1_m(hi - C1_H)) / C1_H)
        c.eq("J2000", astro.body_position(j2000, "Sa")["speedLon"],
             v(j2000) - (_c1_m(j2000 + C1_H) - _c1_m(j2000 - C1_H)) / (2 * C1_H))
    finally:
        astro.init()
    c.done()


def test_c1_other_modes_unchanged():
    """AC §2.2.1: under every other mode positions, the Lagna, the MC and the houses are SE's SEFLG_SIDEREAL values, bit
    for bit."""
    c = Checker("AC §2.2.1 other modes")
    try:
        for mode in OTHER_MODES:
            astro.apply_sidereal_mode(astro.sky_settings({"core.ayanamsa.mode": mode}))
            for t in C1_INSTANTS:
                for b, ipl in C1_BODIES.items():
                    p = astro.body_position(t, b)
                    d = swe.calc_ut(t, ipl, astro.FLAGS_SID)[0]
                    c.eq("%s %r %s" % (mode, t, b), (p["lon"], p["speedLon"], p["distanceAu"]),
                         (astro.norm(d[0]), d[3], d[2]))
                cusps, ascmc = swe.houses_ex(t, 51.5, -0.12, b"P", swe.FLG_SIDEREAL)
                h = astro.houses(t, 51.5, -0.12, b"P")
                c.eq("%s %r houses" % (mode, t), h, (list(cusps), ascmc[0], ascmc[1], ascmc[2]))
                c.eq("%s %r Lagna, MC" % (mode, t), (astro.lagna(t, 51.5, -0.12), astro.mc(t, 51.5, -0.12)),
                     (astro.norm(ascmc[0]), astro.norm(ascmc[1])))
    finally:
        astro.init()
    c.done()


def test_c1_houses():
    """AC §2.2.1 (5), §5.1: the Lagna, the MC and the cusps are the tropical call minus (1), bit for bit, ARMC as
    returned; within 1e-9° of SE's houses_ex(SEFLG_SIDEREAL | SEFLG_NOGDEFL) (AC §2.2.1 says bit for bit in sweph
    2.10.04; pyswisseph 2.10.03's sidereal houses differ from the tropical call minus get_ayanamsa_ex_ut by up to
    5.7e-10° before about 1955 under every mode, LAHIRI included, measured on 1 200 random instants 1800-2399)."""
    c = Checker("AC §2.2.1 (5) houses")
    try:
        for mode in C1_MODES:
            s = astro.sky_settings({"core.ayanamsa.mode": mode})
            astro.apply_sidereal_mode(s)
            for t in C1_INSTANTS:
                for lat, lon in ((28.6139, 77.209), (-33.87, 151.21), (64.13, -21.94)):
                    at = "%s %r %r" % (mode, t, lat)
                    a = astro.ayanamsa_ut(t, s, "true")
                    cusps, ascmc = swe.houses_ex(t, lat, lon, b"P", 0)
                    h = astro.houses(t, lat, lon, b"P")
                    exp = ([astro.norm(x - a) for x in cusps], astro.norm(ascmc[0] - a), astro.norm(ascmc[1] - a),
                           ascmc[2])
                    c.eq(at, h, exp)
                    c.eq(at + " Lagna, MC", (astro.lagna(t, lat, lon), astro.mc(t, lat, lon)), exp[1:3])
                    c.eq(at + " 'W' has no cusps", astro.houses(t, lat, lon, b"W")[0], None)
                    se_c, se_a = swe.houses_ex(t, lat, lon, b"P", swe.FLG_SIDEREAL | swe.FLG_NOGDEFL)
                    for i, (got, want) in enumerate(zip(list(h[0]) + [h[1], h[2]], list(se_c) + [se_a[0], se_a[1]])):
                        c.close("%s vs SE SIDEREAL|NOGDEFL #%d" % (at, i), got, want, 1e-9, angle=True)
    finally:
        astro.init()
    c.done()


def test_c1_speed_departure():
    """AC §2.2.1 "Why (4) and (5) take these forms": the speed departs from the derivative of the longitude exactly as
    SE's own sidereal speed does under LAHIRI, to 5e-9 °/d (a fourth-order difference over 2^-6 d)."""
    c = Checker("AC §2.2.1 speed departure")
    step = 2.0 ** -6

    def departure(s, b, t):
        astro.apply_sidereal_mode(s)
        nodes = s["core.nodes.type"]

        def lon(u):
            return astro.body_position(u, b, None, nodes)["lon"]

        d = (8 * astro.signed_diff(lon(t + step), lon(t - step))
             - astro.signed_diff(lon(t + 2 * step), lon(t - 2 * step))) / (12 * step)
        return astro.body_position(t, b, None, nodes)["speedLon"] - d

    try:
        for mode in C1_MODES:
            for nodes in ("mean", "true"):
                s, lahiri = _c1_settings(mode, nodes), _c1_settings("LAHIRI", nodes)
                for t in (2415020.5, 2433282.5, 2451545.0, 2461253.815, 2484630.3, 2446530.34, 2560000.25):
                    for b in ("Su", "Me", "Ve", "Ma", "Ju", "Sa", "Ra"):
                        c.close("%s %s %r %s" % (mode, nodes, t, b), departure(s, b, t), departure(lahiri, b, t), 5e-9)
    finally:
        astro.init()
    c.done()


def test_c1_no_reversal_from_the_deflection():
    """IR-GO F5 (AC §2.2.1, T §2): Saturn 1997 under TRUE_PUSHYA turns once near the passage of δ Cnc, at its station
    against the stars (1997-08-01 16:16 UT, sampled every 0.002 d: within 4 min); SE's own sidereal speed turns five
    times."""
    c = Checker("AC §2.2.1 Saturn 1997")
    try:
        astro.apply_sidereal_mode(astro.sky_settings({"core.ayanamsa.mode": "TRUE_PUSHYA"}))
        tc = 2450661.38
        c1, se, prev = [], [], None
        for k in range(-1500, 1501):
            t = tc + k * 0.002
            w = astro.body_position(t, "Sa")["speedLon"]
            v = swe.calc_ut(t, swe.SATURN, astro.FLAGS_SID)[0][3]
            if prev is not None:
                if (prev[0] >= 0) != (w >= 0):
                    c1.append(t)
                if (prev[1] >= 0) != (v >= 0):
                    se.append(t)
            prev = (w, v)
        c.eq("SE's speed turns five times", len(se), 5)
        c.eq("C1's speed turns once", len(c1), 1)
        c.close("at the station against the stars (min)", (c1[0] - swe.julday(1997, 8, 1, 16 + 16 / 60.0)) * 1440.0,
                0.0, 4.0)
    finally:
        astro.init()
    c.done()


def test_c1_smoothness():
    """AC §2.2.1 "Smoothness" (T §3.2): around the 2026 passage of δ Cnc the second derivative of (1) stays below
    5e-5 °/d²; SE's own TRUE_PUSHYA value exceeds 1e-2 °/d²."""
    c = Checker("AC §2.2.1 smoothness")
    try:
        s = astro.sky_settings({"core.ayanamsa.mode": "TRUE_PUSHYA"})
        astro.apply_sidereal_mode(s)
        d = 1 / 64.0

        def second(f, t):
            return (f(t + d) - 2 * f(t) + f(t - d)) / (d * d)

        def own(t):
            return swe.get_ayanamsa_ex_ut(t, swe.FLG_SWIEPH)[1]

        grid = [2461253.815 - 1.5 + 0.01 * k for k in range(301)]
        max_c1 = max(abs(second(astro.ayanamsa, t)) for t in grid)
        max_se = max(abs(second(own, t)) for t in grid)
        c.eq("C1 below 5e-5 (%.3g)" % max_c1, max_c1 < 5e-5, True)
        c.eq("SE over 1e-2 (%.3g)" % max_se, max_se > 1e-2, True)
    finally:
        astro.init()
    c.done()


# =============================================================================================
# AC §6.2.1 (Port-C ruling C27): a refracted rise or set counts only when it is one; AC §6.2 "Observer range". The twin
# of the 'astro-core §6.2.1' and 'astro-core §6.2 observer range' blocks of test/core/ephemeris.test.ts: astro.py's
# searches against SE's own calls, against rules 1-8 written out again here from them, and against a brute-force
# crossing that does not use SE's search. Instants pinned by AC §6.2.1 or by the TypeScript engine (COMPUTED, sweph
# 2.10.04) are checked to 0.02 s: the oracle runs pyswisseph 2.10.03, whose ΔT is 0.14 s smaller in 2025 (AC §4.6's
# ΔT table). That moves a Sun event by about 1 ms and a Moon event by up to 11 ms here, and it can put SE's slow
# search's last bisection (6.9 ms) in the neighbouring step (12 ms at 89.07° N).
# =============================================================================================

SR_TOL_S = 0.02
SR_RISE, SR_SET = "rise", "set"
# One halving of SE's slow search: a 2-h step halved 20 times (AC §6.2 "SE's slow search"), in seconds.
SE_HALVING_S = 7200 / 2.0 ** 20


def _sr_plant(monkeypatch, plants):
    """Wrap astro._se_event, astro.py's one SE search (rise_trans, or rise_trans_true_hor under the dip rule): every
    search is logged as (ipl, rise, start), and a planted (ipl, rise, start) returns the planted result in place of
    SE's. Everything else is SE's own; the tests' reference searches call swisseph directly. Returns the log."""
    log = []
    se_event = astro._se_event

    def planted(jd_start, ipl, rsmi, geopos, opts):
        key = (ipl, bool(rsmi & swe.CALC_RISE), jd_start)
        log.append(key)
        return plants[key] if key in plants else se_event(jd_start, ipl, rsmi, geopos, opts)

    monkeypatch.setattr(astro, "_se_event", planted)
    return log


def _sr_opts(definition, pressure, temperature, use_elevation=False, elevation=0.0):
    return astro.SunOpts(definition, pressure, temperature, use_elevation, elevation)


def _sr_pos(lat, lon, o):
    return (lon, lat, float(o.elevation) if o.use_elevation else 0.0)


def _sr_dip(o):
    """Review log 11 (every definition here is refracted)."""
    return o.use_elevation and o.elevation > 0


def _sr_se(start, ipl, lat, lon, o, event, slow=True):
    """SE's own search, called as AC §6.2 / §6.5 call it (SE_BIT_FORCE_SLOW_METHOD, Port-C ruling C51; the dip rule of
    Review log 11): its first result or None. slow=False is SE's fast search, which C51 leaves out: the record of the
    events it misplaced."""
    rsmi = ((swe.CALC_RISE if event == SR_RISE else swe.CALC_SET)
            | (swe.BIT_DISC_CENTER if o.definition == "discCentreRefracted" else 0)
            | (swe.BIT_FORCE_SLOW_METHOD if slow else 0))
    pos = _sr_pos(lat, lon, o)
    if _sr_dip(o):
        res, tret = swe.rise_trans_true_hor(start, ipl, rsmi, pos, o.pressure, o.temperature, -100.0, swe.FLG_SWIEPH)
    else:
        res, tret = swe.rise_trans(start, ipl, rsmi, pos, o.pressure, o.temperature, swe.FLG_SWIEPH)
    return None if res == -2 else tret[0]


def _sr_alt(t, ipl, lat, lon, o):
    """AC §6.2.1 (4): (the centre's true topocentric altitude, the reference point's)."""
    pos = _sr_pos(lat, lon, o)
    swe.set_topo(pos[0], pos[1], pos[2])
    d = swe.calc_ut(t, ipl, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL | swe.FLG_TOPOCTR)[0]
    centre = swe.azalt(t, swe.EQU2HOR, pos, 1013.25, 15.0, (d[0], d[1], d[2]))[1]
    s = math.asin((696000.0 if ipl == swe.SUN else 1737.5) / (149597870.7 * d[2])) / (math.pi / 180)
    return centre, centre + (s if o.definition == "upperLimbRefracted" else 0.0)


def _sr_rate(t, ipl, lat, lon, o):
    """The centre's rate over t ± 2^-13 d (AC §6.2.1 (5a))."""
    d = 2.0 ** -13
    return (_sr_alt(t + d, ipl, lat, lon, o)[0] - _sr_alt(t - d, ipl, lat, lon, o)[0]) / (2 * d)


def _sr_horizon(lat, lon, o):
    """AC §6.2.1 (1)-(3): (H, h_g, app, P')."""
    a = _sr_pos(lat, lon, o)[2]
    P, T = o.pressure, o.temperature
    H = 0.0001 + swe.refrac_extended(0.0, a, P, T, 0.0065, swe.TRUE_TO_APP)[1][3] if _sr_dip(o) else 0.0
    P1 = 1013.25 * math.pow(1 - 0.0065 * a / 288, 5.255) if P == 0 else P

    def app(h):
        return swe.refrac_extended(h, a, P1, T, 0.0065, swe.TRUE_TO_APP)[0]

    k = 1
    while app(H + 1 - k * 2.0 ** -10) >= H:
        k += 1
    lo, hi = H + 1 - k * 2.0 ** -10, H + 1 - (k - 1) * 2.0 ** -10
    for _ in range(50):
        m = (lo + hi) / 2
        if app(m) >= H:
            hi = m
        else:
            lo = m
    return H, hi, app, P1


def _sr_band(lat, lon, o):
    """AC §6.2.1 (5b), (6): (L, U, fold), L and U the least and the greatest of H and h_g."""
    H, hg, app, _P1 = _sr_horizon(lat, lon, o)
    L = min(H, hg)
    fold = any(app(L - 0.01 - j * 2.0 ** -10) >= H for j in range(1, int((L - 0.01 + 10) * 1024) + 1))
    return L, max(H, hg), fold


def _sr_accepted(t, ipl, lat, lon, o, event, band=None):
    """AC §6.2.1 (5): the reference point lies in the band and the centre moves the event's way."""
    L, U, _fold = band or _sr_band(lat, lon, o)
    rate = _sr_rate(t, ipl, lat, lon, o)
    ref = _sr_alt(t, ipl, lat, lon, o)[1]
    return (rate > 0 if event == SR_RISE else rate < 0) and L - 0.01 <= ref <= U + 0.01


def _sr_rule(start, ipl, lat, lon, o, event):
    """AC §6.2.1 (7), (8) run from SE's own calls (its slow search, C51): the event a refracted search from `start`
    returns."""
    band = _sr_band(lat, lon, o)
    L, _U, fold = band

    def ok(t):
        return t is not None and _sr_accepted(t, ipl, lat, lon, o, event, band)

    if not fold:
        t = _sr_se(start, ipl, lat, lon, o, event)  # (7a)
        if t is None or ok(t):
            return t
    elif event == SR_RISE and _sr_accepted(start, ipl, lat, lon, o, event, band):
        t = _sr_se(start, ipl, lat, lon, o, event)  # (7b)
        if ok(t) and t < start + 1 / 12.0:
            return t
    rho = 361 * abs(math.cos(lat * (math.pi / 180))) + 20  # (8)
    x = start
    h = _sr_alt(x, ipl, lat, lon, o)[1]
    while x < min(start + 2, astro.JD_MAX):
        nx = min(x + max(2.0 ** -16, abs(h - L) / rho), astro.JD_MAX)
        hn = _sr_alt(nx, ipl, lat, lon, o)[1]
        if (h >= L > hn) if event == SR_SET else (h < L <= hn):
            t = _sr_se(max(nx - 1 / 12.0, astro.JD_MIN) if event == SR_SET else x, ipl, lat, lon, o, event)
            if ok(t) and t > start:
                return t
        x, h = nx, hn
    return None


def _sr_brute(t0, t1, ipl, lat, lon, o, event, step_s=30.0):
    """The first instant in [t0, t1) where SE's apparent altitude of the reference point crosses H the event's way
    with (5) holding there: steps of step_s, then 50 halvings. It does not use SE's search."""
    H, _hg, app, _P1 = _sr_horizon(lat, lon, o)
    band = _sr_band(lat, lon, o)

    def f(t):
        return app(_sr_alt(t, ipl, lat, lon, o)[1]) - H

    def crosses(v, w):
        return v < 0 <= w if event == SR_RISE else v >= 0 > w

    t, v = t0, f(t0)
    while t < t1:
        u = min(t + step_s / 86400.0, t1)
        w = f(u)
        if crosses(v, w):
            lo, hi = t, u
            for _ in range(50):
                m = (lo + hi) / 2
                if crosses(v, f(m)):
                    hi = m
                else:
                    lo = m
            if _sr_accepted(hi, ipl, lat, lon, o, event, band):
                return hi
        t, v = u, w
    return None


def _sr_canonical(n, lat, lon, o):
    """AC §6.4 R(n) through astro.next_rise."""
    return sunwin.canonical_sunrise(n, lon, lambda t: astro.next_rise(t, lat, lon, o))


def _sr_crossing(c, t, ipl, lat, lon, o, event, at, hg=None):
    """The event crosses h_g (within SE's convergence and bisection) with the centre moving the event's way."""
    c.eq(at + " found", t is not None, True)
    if t is None:
        return
    hg = _sr_horizon(lat, lon, o)[1] if hg is None else hg
    rate = _sr_rate(t, ipl, lat, lon, o)
    c.eq(at + " direction", rate > 0 if event == SR_RISE else rate < 0, True)
    c.close(at + " at h_g", _sr_alt(t, ipl, lat, lon, o)[1], hg, 3.1e-4)


def test_sr_r14_polar_examples():
    """AC §6.2.1 the defect: SE returns a sunrise with the Sun falling 2° below the horizon crossing (89.14° N, centre;
    89.07° N 100° E, upper limb; 1100 hPa, -100 °C); the oracle finds none in the window, where the Sun never reaches
    it, and none in 1013.25 hPa and 15 °C."""
    c = Checker("AC §6.2.1 R14 polar examples")
    cases = [(2579448, 89.14, 0.0, "discCentreRefracted", swe.julday(2350, 3, 10, 17 + 55 / 60.0 + 50.14 / 3600.0),
              -4.053),
             (2461107, 89.07, 100.0, "upperLimbRefracted", swe.julday(2026, 3, 6, 13 + 18 / 60.0 + 26.8 / 3600.0),
              -5.954)]
    for n, lat, lon, definition, se_r, centre in cases:
        o = _sr_opts(definition, 1100.0, -100.0)
        a = sunwin.search_start(n, lon)
        se = _sr_se(a, swe.SUN, lat, lon, o, SR_RISE)
        c.close("%d SE's R (s)" % n, se * 86400.0, se_r * 86400.0, SR_TOL_S)
        hg = _sr_horizon(lat, lon, o)[1]
        c.close("%d h_g = -R0 at 1100 hPa, -100 °C" % n, hg, -1.7817, 5e-5)
        c.eq("%d SE's R falls" % n, _sr_rate(se, swe.SUN, lat, lon, o) < 0, True)
        c.close("%d centre at SE's R" % n, _sr_alt(se, swe.SUN, lat, lon, o)[0], centre, 5e-4)
        c.eq("%d R(n)" % n, _sr_canonical(n, lat, lon, o), None)
        c.eq("%d R(n) standard air" % n, _sr_canonical(n, lat, lon, _sr_opts(definition, 1013.25, 15.0)), None)
        top = max(_sr_alt(a + k / 1440.0, swe.SUN, lat, lon, o)[1] for k in range(1440))
        c.eq("%d top %.3f below h_g - 0.05" % (n, top), top < hg - 0.05, True)
    c.done()


def test_sr_away_from_the_poles():
    """AC §6.2.1: SE's first sunrise lies 2° below the crossing with the Sun rising (64.9° N 75.7683° E, 300 m, dip,
    1013.25 hPa, -100 °C; Ujjain, 500 m, dip, 1 hPa, -100 °C; upper limb, from 2025-01-01 0h UT); the oracle's is the
    crossing, 31.9 and 9.4 min after SE's."""
    c = Checker("AC §6.2.1 away from the poles")
    start = swe.julday(2025, 1, 1, 0.0)
    for lat, elevation, pressure, minutes in ((64.9, 300.0, 1013.25, 31.9), (23.1765, 500.0, 1.0, 9.4)):
        lon = 75.7683
        o = _sr_opts("upperLimbRefracted", pressure, -100.0, True, elevation)
        H, hg, _app, _P1 = _sr_horizon(lat, lon, o)
        se = _sr_se(start, swe.SUN, lat, lon, o, SR_RISE)
        at = "%.4f" % lat
        c.eq(at + " SE's rises", _sr_rate(se, swe.SUN, lat, lon, o) > 0, True)
        c.eq(at + " SE's 1.9° below", _sr_alt(se, swe.SUN, lat, lon, o)[1] < min(H, hg) - 1.9, True)
        c.eq(at + " fold", _sr_band(lat, lon, o)[2], True)
        e = astro.next_rise(start, lat, lon, o)
        c.eq(at + " rule 7", e, _sr_rule(start, swe.SUN, lat, lon, o, SR_RISE))
        c.close(at + " minutes after SE's", (e - se) * 1440.0, minutes, 0.05)
        _sr_crossing(c, e, swe.SUN, lat, lon, o, SR_RISE, at, hg)
    c.done()


def test_sr_below_80_hpa():
    """AC §6.2.1 (3), (6), (7): Ujjain at 500 m, 1/50/79 hPa, -100/15/100 °C, both definitions, with and without
    useElevation: the air has a fold at -100 °C only; without one the oracle's events are SE's slow search's, bit for
    bit, and without the dip rule each crosses h_g (H at sea level), where SE's fast search, which C51 leaves out, put
    some above the horizon, at h_f; with one they are rule 7's and pass (5)."""
    c = Checker("AC §6.2.1 below 80 hPa")
    lat, lon, start = 23.1765, 75.7683, swe.julday(2025, 1, 1, 0.0)
    fast_above = 0
    for pressure in (1.0, 50.0, 79.0):
        for temperature in (-100.0, 15.0, 100.0):
            for definition in astro.REFRACTED_DEFINITIONS:
                for use_elevation in (False, True):
                    o = _sr_opts(definition, pressure, temperature, use_elevation, 500.0)
                    fold = _sr_band(lat, lon, o)[2]
                    c.eq("%g %g %s fold" % (pressure, temperature, use_elevation), fold, temperature == -100.0)
                    for event in (SR_RISE, SR_SET):
                        at = "%g %g %s %s %s" % (pressure, temperature, definition, use_elevation, event)
                        e = (astro.next_rise if event == SR_RISE else astro.next_set)(start, lat, lon, o)
                        if fold:
                            c.eq(at, e, _sr_rule(start, swe.SUN, lat, lon, o, event))
                            c.eq(at + " (5)", _sr_accepted(e, swe.SUN, lat, lon, o, event), True)
                        else:
                            c.eq(at, e, _sr_se(start, swe.SUN, lat, lon, o, event))
                            if not use_elevation:
                                _sr_crossing(c, e, swe.SUN, lat, lon, o, event, at)
                                fast = _sr_se(start, swe.SUN, lat, lon, o, event, slow=False)
                                if _sr_alt(fast, swe.SUN, lat, lon, o)[1] > 0.01:
                                    fast_above += 1
    c.eq("SE's fast search above the horizon (h_f) %d" % fast_above, fast_above > 0, True)
    c.done()


def test_sr_usual_air():
    """AC §6.2.1: in usual air the events are SE's, bit for bit: Sun and Moon, rise and set, with and without the dip
    rule, five places from 33.9° S to 78.2° N. The Moon's window chain (AC §6.5) halves the same crossing, from its
    own starts: within 13.7 ms of SE's search from A(n)."""
    c = Checker("AC §6.2.1 usual air")
    places = [(23.1765, 75.7683, 500.0), (51.5072, -0.1276, 0.0), (69.6492, 18.9553, 100.0),
              (-33.8688, 151.2093, 50.0), (78.2232, 15.6267, 10.0)]
    for lat, lon, elevation in places:
        for pressure, temperature in ((1013.25, 15.0), (900.0, -20.0), (1050.0, 35.0), (0.0, 0.0)):
            for definition in astro.REFRACTED_DEFINITIONS:
                for use_elevation in (False, True):
                    o = _sr_opts(definition, pressure, temperature, use_elevation, elevation)
                    moon = astro.moon_windows(lat, lon, o)
                    for n in (2460677, 2460770, 2460850, 2460940):
                        a = sunwin.search_start(n, lon)
                        for event in (SR_RISE, SR_SET):
                            at = "%g %g %g %s %s %d %s" % (lat, pressure, temperature, definition, use_elevation, n,
                                                           event)
                            e = (astro.next_rise if event == SR_RISE else astro.next_set)(a, lat, lon, o)
                            c.eq(at, e, _sr_se(a, swe.SUN, lat, lon, o, event))
                            m = _sr_se(a, swe.MOON, lat, lon, o, event)
                            c.eq(at + " moon", astro.moon_search(a, lat, lon, event, o), m)
                            if m is not None and m < sunwin.search_start(n + 1, lon):
                                c.close(at + " moon window (s)", moon.next_event(a, event) * 86400.0, m * 86400.0,
                                        0.0137)
    c.done()


def test_sr_polar_false_events():
    """AC §6.2.1: near the pole in 1100 hPa and -100 °C SE returns false sunrises and false sunsets; every event the
    oracle returns crosses h_g the right way, and a window without one has no crossing (5-min samples, <= 27°/d)."""
    c = Checker("AC §6.2.1 polar false events")
    se_false = {SR_RISE: 0, SR_SET: 0}
    found = {SR_RISE: 0, SR_SET: 0}
    for definition in astro.REFRACTED_DEFINITIONS:
        o = _sr_opts(definition, 1100.0, -100.0)
        for lat, lon in ((89.0, 0.0), (-89.4, 270.0)):
            hg = _sr_horizon(lat, lon, o)[1]
            for n in range(2461042, 2461407, 9):
                a = sunwin.search_start(n, lon)
                for event in (SR_RISE, SR_SET):
                    at = "%s %g %d %s" % (definition, lat, n, event)
                    sign = 1 if event == SR_RISE else -1
                    se = _sr_se(a, swe.SUN, lat, lon, o, event)
                    if se is not None and se < a + 1:
                        if _sr_rate(se, swe.SUN, lat, lon, o) * sign <= 0 or \
                                _sr_alt(se, swe.SUN, lat, lon, o)[1] < hg - 0.01:
                            se_false[event] += 1
                    e = (astro.next_rise if event == SR_RISE else astro.next_set)(a, lat, lon, o)
                    if e is not None and e < a + 1:
                        found[event] += 1
                        _sr_crossing(c, e, swe.SUN, lat, lon, o, event, at, hg)
                    else:
                        prev = _sr_alt(a, swe.SUN, lat, lon, o)[1] - hg
                        crossed = False
                        for k in range(1, 288):
                            cur = _sr_alt(a + k / 288.0, swe.SUN, lat, lon, o)[1] - hg
                            crossed = crossed or (sign * prev < 0 <= sign * cur)
                            prev = cur
                        c.eq(at + " no crossing", crossed, False)
    c.eq("SE's false rises and sets %r" % se_false, se_false[SR_RISE] > 0 and se_false[SR_SET] > 0, True)
    c.eq("events found %r" % found, found[SR_RISE] > 0 and found[SR_SET] > 0, True)
    c.done()


def test_sr_march():
    """AC §6.2.1 (7c), the march, under the slow search in air with a fold (review 1): the sunset SE's search skips (45°
    N, 1000 m, dip, 1013.25 hPa, -40 °C; within 7 ms of the brute-force crossing 2461074.2197269294); a sunrise whose
    real crossing SE steps over (47.9° N 77° E, 4500 m, dip, -25 °C); one where SE returns none (63.5° N, 1000 m, dip,
    -40 °C); the graze 7 minutes under L (64.9° N 75.7683° E, 1000 m, dip, 1100 hPa, -100 °C, upper limb)."""
    c = Checker("AC §6.2.1 (7c) march")
    o = _sr_opts("discCentreRefracted", 1013.25, -40.0, True, 1000.0)
    L = _sr_band(45.0, 0.0, o)[0]
    c.eq("45° N fold", _sr_band(45.0, 0.0, o)[2], True)
    r = _sr_canonical(2461074, 45.0, 0.0, o)
    se = _sr_se(r, swe.SUN, 45.0, 0.0, o, SR_SET)
    c.eq("45° N SE's set rejected", _sr_accepted(se, swe.SUN, 45.0, 0.0, o, SR_SET), False)
    c.eq("45° N SE's set 1.7° below L", _sr_alt(se, swe.SUN, 45.0, 0.0, o)[1] < L - 1.7, True)
    days = astro.sun_days(45.0, 0.0, o)
    c.eq("45° N civil sunrise 2026-02-02", days.sunrise_on_civil_date_jd(swe.julday(2026, 2, 2, 0.0)), r)
    sunset = days.sunset_of_day(2461074)
    c.eq("45° N sunset rule 7", sunset, _sr_rule(r, swe.SUN, 45.0, 0.0, o, SR_SET))
    c.close("45° N sunset (s)", sunset * 86400.0, 2461074.2197269294 * 86400.0, 0.007)
    _sr_crossing(c, sunset, swe.SUN, 45.0, 0.0, o, SR_SET, "45° N sunset")
    for definition in astro.REFRACTED_DEFINITIONS:
        o = _sr_opts(definition, 1013.25, -25.0, True, 4500.0)
        a = sunwin.search_start(2461198, 77.0)
        se = _sr_se(a, swe.SUN, 47.9, 77.0, o, SR_RISE)
        c.eq("47.9° N %s SE's rejected" % definition, _sr_accepted(se, swe.SUN, 47.9, 77.0, o, SR_RISE), False)
        r = _sr_canonical(2461198, 47.9, 77.0, o)
        c.eq("47.9° N %s rule 7" % definition, r, _sr_rule(a, swe.SUN, 47.9, 77.0, o, SR_RISE))
        c.eq("47.9° N %s after SE's" % definition, r is not None and (r - se) * 1440.0 > 4, True)
        _sr_crossing(c, r, swe.SUN, 47.9, 77.0, o, SR_RISE, "47.9° N " + definition)
    o = _sr_opts("discCentreRefracted", 1013.25, -40.0, True, 1000.0)
    a = sunwin.search_start(2461227, 0.0)
    c.eq("63.5° N SE's none", _sr_se(a, swe.SUN, 63.5, 0.0, o, SR_RISE), None)
    r = _sr_canonical(2461227, 63.5, 0.0, o)
    c.eq("63.5° N rule 7", r, _sr_rule(a, swe.SUN, 63.5, 0.0, o, SR_RISE))
    _sr_crossing(c, r, swe.SUN, 63.5, 0.0, o, SR_RISE, "63.5° N")
    lat, lon = 64.9, 75.7683
    o = _sr_opts("upperLimbRefracted", 1100.0, -100.0, True, 1000.0)
    L = _sr_band(lat, lon, o)[0]
    a = sunwin.search_start(2461231, lon)
    r = _sr_canonical(2461231, lat, lon, o)
    c.eq("graze rule 7", r, _sr_rule(a, swe.SUN, lat, lon, o, SR_RISE))
    _sr_crossing(c, r, swe.SUN, lat, lon, o, SR_RISE, "graze")
    c.eq("graze under L 4 min before", _sr_alt(r - 4 / 1440.0, swe.SUN, lat, lon, o)[1] < L, True)
    c.eq("graze above L 10 min before", _sr_alt(r - 10 / 1440.0, swe.SUN, lat, lon, o)[1] > L, True)
    c.close("graze SE's (s)", r * 86400.0, _sr_se(a, swe.SUN, lat, lon, o, SR_RISE) * 86400.0, 0.007)
    c.done()


def test_sr_nagqu_2026():
    """AC §6.2.1: Nagqu (31.48° N 92.06° E, 4500 m, dip, 1013.25 hPa, -25 °C): every civil day of 2026 has a sunrise and
    a sunset, each crossing h_g the right way."""
    c = Checker("AC §6.2.1 Nagqu 2026")
    lat, lon = 31.48, 92.06
    for definition in astro.REFRACTED_DEFINITIONS:
        o = _sr_opts(definition, 1013.25, -25.0, True, 4500.0)
        c.eq(definition + " fold", _sr_band(lat, lon, o)[2], True)
        hg = _sr_horizon(lat, lon, o)[1]
        days = astro.sun_days(lat, lon, o)
        j0 = swe.julday(2026, 1, 1, 0.0)
        for d in range(365):
            at = "%s day %d" % (definition, d)
            n = int(j0 + d + 0.5)
            _sr_crossing(c, days.sunrise_on_civil_date_jd(j0 + d), swe.SUN, lat, lon, o, SR_RISE, at + " sunrise", hg)
            _sr_crossing(c, days.sunset_of_day(n), swe.SUN, lat, lon, o, SR_SET, at + " sunset", hg)
    c.done()


def test_sr_inside_the_band():
    """AC §6.2.1 (7b) in air with a fold where h_g lies 0.138° above L = H = 0 (-500 m under useElevation, 1 hPa,
    -100 °C; 70° N 0° E and Ujjain): a rising searched 15 s before the sunrise, with the reference point already above
    L, is SE's search from the start, within 7 ms of the brute-force crossing. The 2-h bound at 70° N: a rising searched
    3 s after the sunrise still passes (5), and SE's result from it, the next day's sunrise, passes (5) too but lies
    after s0 + 2 h, so the march gives the event, which differs from SE's (disc centre from window 2461075, upper limb
    from 2461074). Vectors (C1 review 2, COMPUTED): R(2461074) at 70° N = 2461073.9166003624 (centre) and
    2461073.9125326243 (upper limb)."""
    c = Checker("AC §6.2.1 (7b)")
    vectors = {"discCentreRefracted": 2461073.9166003624, "upperLimbRefracted": 2461073.9125326243}
    bound = {"discCentreRefracted": 2461075, "upperLimbRefracted": 2461074}
    for lat, lon in ((70.0, 0.0), (23.1765, 75.7683)):
        for definition in astro.REFRACTED_DEFINITIONS:
            at = "%g %s" % (lat, definition)
            o = _sr_opts(definition, 1.0, -100.0, True, -500.0)
            L, _U, fold = _sr_band(lat, lon, o)
            c.eq(at + " fold", fold, True)
            c.close(at + " h_g - L", _sr_horizon(lat, lon, o)[1] - L, 0.138, 5e-4)
            r = _sr_canonical(2461074, lat, lon, o)
            if lat == 70.0:
                c.close(at + " R(2461074) (s)", r * 86400.0, vectors[definition] * 86400.0, SR_TOL_S)
            start = r - 15 / 86400.0
            c.eq(at + " above L at the start", _sr_alt(start, swe.SUN, lat, lon, o)[1] > L + 0.05, True)
            c.eq(at + " (5) at the start", _sr_accepted(start, swe.SUN, lat, lon, o, SR_RISE), True)
            e = astro.next_rise(start, lat, lon, o)
            c.eq(at + " SE's from the start", e, _sr_se(start, swe.SUN, lat, lon, o, SR_RISE))
            c.eq(at + " rule 7", e, _sr_rule(start, swe.SUN, lat, lon, o, SR_RISE))
            truth = _sr_brute(r - 1 / 24.0, r + 1 / 24.0, swe.SUN, lat, lon, o, SR_RISE)
            c.close(at + " brute (s)", e * 86400.0, truth * 86400.0, 0.007)
            c.close(at + " R brute (s)", r * 86400.0, truth * 86400.0, 0.007)
            if lat != 70.0:
                continue
            r = _sr_canonical(bound[definition], lat, lon, o)
            after = r + 3 / 86400.0
            at += " %d, 3 s after the sunrise:" % bound[definition]
            c.eq(at + " (5)", _sr_accepted(after, swe.SUN, lat, lon, o, SR_RISE), True)
            se = _sr_se(after, swe.SUN, lat, lon, o, SR_RISE)
            c.eq(at + " SE's passes (5)", _sr_accepted(se, swe.SUN, lat, lon, o, SR_RISE), True)
            c.eq(at + " SE's after s0 + 2 h", se > after + 1 / 12.0, True)
            e = astro.next_rise(after, lat, lon, o)
            c.eq(at + " rule 7", e, _sr_rule(after, swe.SUN, lat, lon, o, SR_RISE))
            c.eq(at + " the next day's", 0.99 < e - r < 1, True)
            c.eq(at + " not SE's", e != se, True)
            truth = _sr_brute(e - 1 / 24.0, e + 1 / 24.0, swe.SUN, lat, lon, o, SR_RISE)
            c.close(at + " brute (s)", e * 86400.0, truth * 86400.0, 0.007)
    c.done()


def test_sr_fast_search_losses():
    """AC §6.2.1 "Measured" under SE's slow search (C51): sunrises of air with a fold where SE's fast search ran before
    C51 (C1 review 2's vectors) are rule 7's, each within 7 ms of the brute-force crossing, with a sunset within 7 ms
    of its crossing and a vara: Fairbanks 64.84° N -147.72°, upper limb, window 2461042; Yakutsk 62.03° N 129.73° E,
    upper limb 2461368 and centre 2461391; Moscow 55.75° N 37.62° E, upper limb, 2461381 (all 1013.25 hPa, -50 °C);
    64.9° N 0° E, 1100 hPa, -60 °C, centre, 2461042. SE's fast search's sunrise lies seconds off the crossing in some
    of them."""
    c = Checker("AC §6.2.1 the fast search's windows")
    cases = [("Fairbanks", 64.84, -147.72, "upperLimbRefracted", 1013.25, -50.0, 2461042),
             ("Yakutsk", 62.03, 129.73, "upperLimbRefracted", 1013.25, -50.0, 2461368),
             ("Yakutsk", 62.03, 129.73, "discCentreRefracted", 1013.25, -50.0, 2461391),
             ("Moscow", 55.75, 37.62, "upperLimbRefracted", 1013.25, -50.0, 2461381),
             ("64.9° N", 64.9, 0.0, "discCentreRefracted", 1100.0, -60.0, 2461042)]
    fast_off = 0.0
    for name, lat, lon, definition, pressure, temperature, n in cases:
        at = "%s %s %d" % (name, definition, n)
        o = _sr_opts(definition, pressure, temperature)
        c.eq(at + " fold", _sr_band(lat, lon, o)[2], True)
        a = sunwin.search_start(n, lon)
        r = _sr_canonical(n, lat, lon, o)
        c.eq(at + " rule 7", r, _sr_rule(a, swe.SUN, lat, lon, o, SR_RISE))
        truth = _sr_brute(a, a + 1, swe.SUN, lat, lon, o, SR_RISE)
        c.close(at + " brute (s)", r * 86400.0, truth * 86400.0, 0.007)
        fast_off = max(fast_off, abs(_sr_se(a, swe.SUN, lat, lon, o, SR_RISE, slow=False) - truth) * 86400.0)
        day = astro.vedic_day_at(r + 1 / 24.0, lat, lon, o)
        c.eq(at + " day", (day["sunrise"], day["vara"] is not None), (r, True))
        sunset = _sr_brute(r, r + 1, swe.SUN, lat, lon, o, SR_SET)
        c.close(at + " sunset brute (s)", day["sunset"] * 86400.0, sunset * 86400.0, 0.007)
    c.eq("SE's fast search a second off (%.2f s)" % fast_off, fast_off > 1, True)
    c.done()


def test_sr_fairbanks_2026():
    """AC §6.2.1 under SE's slow search (C51): every sunrise of 2026 at Fairbanks (64.84° N, sea level, 1013.25 hPa,
    -50 °C, upper limb) is found and crosses h_g the right way, and every ninth is rule 7's from SE's own calls. Under
    the fast search the march lost 36 (C1 review 2)."""
    c = Checker("AC §6.2.1 Fairbanks 2026")
    lat, lon = 64.84, -147.72
    o = _sr_opts("upperLimbRefracted", 1013.25, -50.0)
    c.eq("fold", _sr_band(lat, lon, o)[2], True)
    hg = _sr_horizon(lat, lon, o)[1]
    for n in range(2461042, 2461407):
        r = _sr_canonical(n, lat, lon, o)
        _sr_crossing(c, r, swe.SUN, lat, lon, o, SR_RISE, "%d" % n, hg)
        if (n - 2461042) % 9 == 0:
            c.eq("%d rule 7" % n, r, _sr_rule(sunwin.search_start(n, lon), swe.SUN, lat, lon, o, SR_RISE))
    c.done()


def test_sr_65n():
    """AC §6.2.1 under SE's slow search (C51) at 65.0° N 0° E, 1013.25 hPa, -60 °C, upper limb, where SE's fast search
    ran before C51 (to 65.0° for the Sun, the limit included): every third sunrise of 2026-2027 crosses h_g the right
    way, and every ninth is rule 7's from SE's own calls; SE's fast search from A(n) put sunrises over a minute off
    (C1 wave 3: up to 107 s)."""
    c = Checker("AC §6.2.1 65.0° N")
    lat, lon = 65.0, 0.0
    o = _sr_opts("upperLimbRefracted", 1013.25, -60.0)
    c.eq("fold", _sr_band(lat, lon, o)[2], True)
    hg = _sr_horizon(lat, lon, o)[1]
    fast_off = 0.0
    for n in range(2461042, 2461772, 3):
        a = sunwin.search_start(n, lon)
        r = _sr_canonical(n, lat, lon, o)
        _sr_crossing(c, r, swe.SUN, lat, lon, o, SR_RISE, "%d" % n, hg)
        if (n - 2461042) % 9 == 0:
            c.eq("%d rule 7" % n, r, _sr_rule(a, swe.SUN, lat, lon, o, SR_RISE))
        fast = _sr_se(a, swe.SUN, lat, lon, o, SR_RISE, slow=False)
        if r is not None and fast is not None and abs(fast - r) < 0.5:
            fast_off = max(fast_off, abs(fast - r) * 86400.0)
    c.eq("SE's fast search over a minute off (%.1f s)" % fast_off, fast_off > 60, True)
    c.done()


def test_sr_moon_59n():
    """AC §6.2.1, §6.5 under SE's slow search (C51), the Moon at 59.5° N 0° E, 1013.25 hPa, -50 °C, upper limb, in air
    with a fold where SE's fast search ran before C51: the moonrise of window 2461138 (A = 2461137.25, 2026-04-07) is
    the window chain's first search's, from A(n) - 2 h, rule 7's from that start, and within 7 ms of the brute-force
    crossing."""
    c = Checker("AC §6.2.1 Moon 59.5° N")
    lat, lon = 59.5, 0.0
    o = _sr_opts("upperLimbRefracted", 1013.25, -50.0)
    c.eq("fold", _sr_band(lat, lon, o)[2], True)
    a = sunwin.search_start(2461138, lon)
    c.eq("A", a, 2461137.25)
    mw = astro.moon_windows(lat, lon, o)
    rises = mw.E(2461138, SR_RISE)
    c.eq("one moonrise", len(rises), 1)
    first = astro.moon_search(a - 2 / 24.0, lat, lon, SR_RISE, o)
    c.eq("the first search's", rises[0], first)
    c.eq("rule 7", first, _sr_rule(a - 2 / 24.0, swe.MOON, lat, lon, o, SR_RISE))
    c.eq("next moonrise", mw.next_event(a, SR_RISE), first)
    truth = _sr_brute(a, a + 1, swe.MOON, lat, lon, o, SR_RISE)
    c.close("brute (s)", first * 86400.0, truth * 86400.0, 0.007)
    c.done()


def test_sr_range_end():
    """AC §6.2.1 (7c): the march evaluates no altitude past the ephemeris range: at 89° N in 1100 hPa and -100 °C the
    last windows have no sunrise, as in usual air, and nothing raises."""
    c = Checker("AC §6.2.1 range end")
    for o in (_sr_opts("discCentreRefracted", 1100.0, -100.0), _sr_opts("discCentreRefracted", 1013.25, 15.0)):
        for n in (2597640, 2597641):
            c.eq("%d window inside the range" % n, sunwin.search_start(n, 0.0) + 1 < astro.JD_MAX, True)
            c.eq("%g %d R(n)" % (o.temperature, n), _sr_canonical(n, 89.0, 0.0, o), None)
    c.done()


def test_sr_observer_range():
    """AC §6.2 "Observer range": an observer below -500 m or above 25 000 m makes every rise and set search raise
    INVALID_INPUT, at every latitude, Sun and Moon, every definition; without useElevation the searches take 0 m; -500
    m and 25 000 m are inside the range. SE's slow search, every search's (C51), refuses -600 m (flag -1, which
    pyswisseph raises)."""
    c = Checker("AC §6.2 observer range")
    t = swe.julday(2026, 3, 1, 0.0)

    def code_of(f):
        try:
            f()
        except astro.EphemerisError as e:
            return e.code, str(e)
        return None

    for lat in (70.0, 45.0):
        for elevation in (-600.0, 25001.0):
            for definition in astro.SUNRISE_DEFINITIONS:
                o = _sr_opts(definition, 1013.25, 15.0, True, elevation)
                msg = "elevation %d m out of range for rise and set (-500 … 25000 m)" % elevation
                for event in (SR_RISE, SR_SET):
                    at = "%g %g %s %s" % (lat, elevation, definition, event)
                    sun = astro.next_rise if event == SR_RISE else astro.next_set
                    c.eq(at + " Sun", code_of(lambda: sun(t, lat, 0.0, o)), ("INVALID_INPUT", msg))
                    c.eq(at + " Moon", code_of(lambda: astro.moon_search(t, lat, 0.0, event, o)),
                         ("INVALID_INPUT", msg))
                flat = _sr_opts(definition, 1013.25, 15.0, False, elevation)
                c.eq("%g %g %s at 0 m" % (lat, elevation, definition), astro.next_rise(t, lat, 0.0, flat) is not None,
                     True)
    for lat in (70.0, 45.0):
        try:
            swe.rise_trans(t, swe.SUN, swe.CALC_RISE | swe.BIT_FORCE_SLOW_METHOD, (0.0, lat, -600.0), 1013.25, 15.0,
                           swe.FLG_SWIEPH)
            refused = False
        except swe.Error:
            refused = True
        c.eq("%g SE's slow search refuses -600 m" % lat, refused, True)
    for elevation in (-500.0, 25000.0):
        for definition in astro.SUNRISE_DEFINITIONS:
            o = _sr_opts(definition, 1013.25, 15.0, True, elevation)
            c.eq("%g %s Sun" % (elevation, definition), code_of(lambda: astro.next_rise(t, 70.0, 0.0, o)), None)
            c.eq("%g %s Moon" % (elevation, definition), code_of(lambda: astro.moon_search(t, 70.0, 0.0, SR_RISE, o)),
                 None)
    c.done()


def test_sr_planted_rule_7a(monkeypatch):
    """AC §6.2.1 "No true event lies between a rejected result and the next search" and "Checked" (Port-C rulings C47,
    C88, C115), rule 7 (a) only, the planted test C115 owes in both twins: the twin of the first describe of
    ephemeris-planted-search.test.ts. Ujjain (23.1765° N 75.7683° E, AC §5.5 vector 10), sea level, 1013.25 hPa, 15 °C
    (air without a fold), the sunset searched from s0 = 2461119.8 (2026-03-20 07:12 UT), under both refracted
    definitions. Unplanted, astro.next_set makes one SE search, from s0, and its result lies within one halving of SE's
    slow search (7200/2^20 s) of the brute-force crossing (SE's apparent altitude of the reference point falling
    through 0; 30-s steps, then 50 halvings). A false setting planted at that result - 300 s or + 300 s, as the result
    of the search from s0, is rejected by (5) and not returned. The oracle then makes exactly one more search, the
    march's (7c), from p - 2 h, where p, the march's sample below L, lies after the crossing by at most the march's
    least step, 2^-16 d. The result is SE's own slow search from there, bit for bit, within one halving of the crossing
    and two of the unplanted result. A rejection in (c) is not planted: the plant would replace the very search
    AC §6.2.1's argument is about, and C115 rules that the argument meets C88's second condition for (c)."""
    c = Checker("AC §6.2.1 planted rule 7 (a)")
    lat, lon, s0 = 23.1765, 75.7683, 2461119.8
    plants = {}
    log = _sr_plant(monkeypatch, plants)
    for definition in astro.REFRACTED_DEFINITIONS:
        o = _sr_opts(definition, 1013.25, 15.0)
        c.eq(definition + " air without a fold", _sr_band(lat, lon, o)[2], False)
        plants.clear()
        del log[:]
        unplanted = astro.next_set(s0, lat, lon, o)
        c.eq(definition + " one search, from s0", log, [(swe.SUN, False, s0)])
        crossing = _sr_brute(unplanted - 600 / 86400.0, unplanted + 600 / 86400.0, swe.SUN, lat, lon, o, SR_SET)
        c.eq(definition + " unplanted within one halving", abs(unplanted - crossing) * 86400 < SE_HALVING_S, True)
        for offset_s in (-300, 300):
            at = "%s %+d s" % (definition, offset_s)
            false_setting = unplanted + offset_s / 86400.0
            plants.clear()
            plants[(swe.SUN, False, s0)] = false_setting
            del log[:]
            e = astro.next_set(s0, lat, lon, o)
            c.eq(at + " (5) rejects the plant", _sr_accepted(false_setting, swe.SUN, lat, lon, o, SR_SET), False)
            c.eq(at + " not the plant", e != false_setting, True)
            c.eq(at + " two searches", len(log), 2)
            c.eq(at + " the first from s0", log[0], (swe.SUN, False, s0))
            start = log[-1][2]
            p_after = start + 1 / 12.0 - crossing
            c.eq(at + " the march's from p - 2 h after s0", start > s0, True)
            c.eq(at + " p after the crossing by %.6f s, at most 2^-16 d" % (p_after * 86400),
                 0 < p_after <= 2.0 ** -16, True)
            c.eq(at + " SE's own search from p - 2 h", e, _sr_se(start, swe.SUN, lat, lon, o, SR_SET))
            c.eq(at + " within one halving of the crossing", abs(e - crossing) * 86400 < SE_HALVING_S, True)
            c.eq(at + " within two of the unplanted", abs(e - unplanted) * 86400 < 2 * SE_HALVING_S, True)
    c.done()


# =============================================================================================
# AC §6.5 "Canonical windows" E(n): the chain from A(n) - 2 h (Port-C ruling C50), restarting never before A(n) - 2β and
# searching on after a NONE (C1 wave 3 review), an event within β = 1 s of a window start A(m) taking one value, v(m):
# window m's first search F(m), or the boundary search b(m) where F(m) returns an earlier event of the kind (C1 wave 3
# review 2, Port-C ruling C88). The twin of the Moon-window tests of test/core/ephemeris.test.ts and
# test/core/ephemeris-planted-search.test.ts: sunwin.MoonWindows against SE's own searches, against a brute-force scan
# of the quantity SE halves, against E(n) written out again here from the spec's pseudo-code, and with planted results.
# =============================================================================================

MW_BETA = 1 / 86400.0
# ΔT (days) of the app's SE build (sweph 2.10.04) at A(n), 25° E, for the windows of the TypeScript tests' fixed
# places (COMPUTED, `scripts/deltat.mjs` through oracle/gen_cases.py's sweph_delta_t, as a dump case fixes ΔT:
# ARCHITECTURE "Cross-check canonical dump"). With the same ΔT the two builds return bit-identical rise_trans results
# (AC §6.2 Review log change 7, "Consequences"), so the oracle meets the figures the spec measured on the engine. Under
# pyswisseph 2.10.03's own ΔT, 0.12 s smaller here, the moonrise crossings of those places lie 2.45 ms and 1.33 ms
# after A(n), and the fold-air moonset's 0.72 ms before it.
MW_ENGINE_DELTA_T = {2460574: 0.000800392345436835, 2460576: 0.0008003892450293077, 2460590: 0.0008003669269340575}


def _mw_engine_delta_t(n, check):
    """Run check() with SE's ΔT fixed to the engine build's at window n (MW_ENGINE_DELTA_T), SE's own model after."""
    swe.set_delta_t_userdef(MW_ENGINE_DELTA_T[n])
    try:
        check()
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _mw_brute(t0, t1, lat, lon, o, step_s=30.0):
    """Every crossing in [t0, t1) of the horizon line by the quantity SE halves for the Moon (AC §6.5; §6.2.1 (2), (4)):
    the centre's true topocentric altitude under hinduGeometric, SE's apparent altitude of the reference point under
    the refracted definitions; steps of step_s, then 50 halvings. [(kind, jd)] ascending. It does not use SE's
    search."""
    if o.definition in astro.REFRACTED_DEFINITIONS:
        H, _hg, app, _P1 = _sr_horizon(lat, lon, o)

        def f(t):
            return app(_sr_alt(t, swe.MOON, lat, lon, o)[1]) - H
    else:
        def f(t):
            return _sr_alt(t, swe.MOON, lat, lon, o)[0]

    out = []
    t, v = t0, f(t0)
    while t < t1:
        u = min(t + step_s / 86400.0, t1)
        w = f(u)
        if (v < 0) != (w < 0):
            lo, hi = t, u
            for _ in range(50):
                m = (lo + hi) / 2
                if (f(m) < 0) == (v < 0):
                    lo = m
                else:
                    hi = m
            out.append((SR_RISE if w >= 0 else SR_SET, hi))
        t, v = u, w
    return out


def _mw_chain_first_written(n, kind, lat, lon, o):
    """C50's chain as first written (AC §6.5 "Why the chain never restarts before b(n)'s start"): from A(n) - 2 h,
    restarting 10 minutes after each event, stopping at the first NONE or event >= A(n + 1); events from A(n) on."""
    a, a1 = sunwin.search_start(n, lon), sunwin.search_start(n + 1, lon)
    out = []
    e = astro.moon_search(a - 2 / 24.0, lat, lon, kind, o)
    while e is not None and e < a1:
        if e >= a:
            out.append(e)
        e = astro.moon_search(e + 10 / 1440.0, lat, lon, kind, o)
    return out


def _mw_chain_review(n, kind, lat, lon, o):
    """§6.5's chain as the C1 wave 3 review amended it, before review 2: the floor at A(n) and no boundary rule."""
    a, a1 = sunwin.search_start(n, lon), sunwin.search_start(n + 1, lon)
    out = []
    e = astro.moon_search(a - 2 / 24.0, lat, lon, kind, o)
    if e is None:
        e = astro.moon_search(a, lat, lon, kind, o)
    while e is not None and e < a1:
        if e >= a:
            out.append(e)
        e = astro.moon_search(max(e + 10 / 1440.0, a), lat, lon, kind, o)
    return out


def _mw_chain_spec(n, kind, lat, lon, o):
    """AC §6.5 E(n, kind), written out again from the spec's pseudo-code on astro.moon_search."""
    a, a1 = sunwin.search_start(n, lon), sunwin.search_start(n + 1, lon)

    def search(s):
        return astro.moon_search(s, lat, lon, kind, o)

    def v(m):
        """v(m): window m's first search F(m) when it is not NONE and >= A(m) - 2β, else b(m) (Port-C ruling C88)."""
        am = sunwin.search_start(m, lon)
        f = search(am - 2 / 24.0)
        if f is not None and f >= am - 2 * MW_BETA:
            return f
        e = search(am - 2 * MW_BETA)
        assert e is not None
        return e

    out = []
    s = a - 2 / 24.0
    while True:
        e = search(s)
        if e is None:
            if s + 1 >= a1 + MW_BETA:
                return out
            s = a - 2 * MW_BETA if s < a - 2 * MW_BETA else a1 - 2 * MW_BETA
            continue
        if abs(e - a) < MW_BETA:
            e = v(n)
        if abs(e - a1) < MW_BETA:
            e = v(n + 1)
        if e >= a1:
            return out
        if e >= a:
            out.append(e)
        s = max(e + 10 / 1440.0, a - 2 * MW_BETA)


def test_mw_late_in_the_window():
    """AC §6.5 "Why the chain never restarts before b(n)'s start" (C1 wave 3 review): a short appearance or
    disappearance late in a window, which C50's chain as first written lost (Trondheim 63.4305° N 10.3951° E, the
    moonrise of 2025-08-30, the Moon's centre up for 80 minutes; Anchorage 61.2181° N 149.9003° W twice; 60.5° N and
    63° N 25° E; 62° N 25° E under upperLimbRefracted; 1013.25 hPa, 15 °C). Every event of the window is the
    brute-force scan's, within 7 ms; the window's first search, from A(n) - 2 h, does not return the late one, and the
    chain as first written loses it."""
    c = Checker("AC §6.5 late in the window")
    cases = [("Trondheim", 63.4305, 10.3951, "hinduGeometric", 2460918, SR_RISE),
             ("Anchorage", 61.2181, -149.9003, "hinduGeometric", 2460564, SR_RISE),
             ("Anchorage", 61.2181, -149.9003, "hinduGeometric", 2461301, SR_RISE),
             ("60.5° N", 60.5, 25.0, "hinduGeometric", 2460948, SR_RISE),
             ("63° N", 63.0, 25.0, "hinduGeometric", 2461316, SR_SET),
             ("62° N", 62.0, 25.0, "upperLimbRefracted", 2461316, SR_SET)]
    for name, lat, lon, definition, n, kind in cases:
        at = "%s %s %d" % (name, definition, n)
        o = _sr_opts(definition, 1013.25, 15.0)
        a, a1 = sunwin.search_start(n, lon), sunwin.search_start(n + 1, lon)
        truth = [(k, t) for k, t in _mw_brute(a - 0.1, a1 + 0.1, lat, lon, o) if a <= t < a1]
        mw = astro.moon_windows(lat, lon, o)
        for k in (SR_RISE, SR_SET):
            want = [t for kk, t in truth if kk == k]
            got = mw.E(n, k)
            c.eq("%s %s count" % (at, k), len(got), len(want))
            for e, t in zip(got, want):
                c.close("%s %s (s)" % (at, k), e * 86400.0, t * 86400.0, 0.007)
        late = [t for k, t in truth if k == kind][-1]
        c.eq(at + " late: more than 22 h after A(n)", (late - a) * 24.0 > 22, True)
        first = astro.moon_search(a - 2 / 24.0, lat, lon, kind, o)
        c.eq(at + " not the first search's", first is None or abs(first - late) > MW_BETA, True)
        c.eq(at + " lost as first written",
             all(abs(e - late) > MW_BETA for e in _mw_chain_first_written(n, kind, lat, lon, o)), True)
    c.done()


def test_mw_c50_restarts():
    """AC §6.5 (Port-C ruling C50; the floor A(n) - 2β): the restarts that follow an event before A(n), upper limb,
    1013.25 hPa, 15 °C. Ujjain, moonrise, window 2461044: the first search, from A(n) - 2 h, returns the moonrise 106
    minutes before A(n), and the window's moonrise is SE's search from A(n) - 2 s, bit for bit (not the one from A(n)).
    Trondheim, moonset, window 2461298: the first search returns the moonset 1.8 minutes before A(n), and the window's
    is the search 10 minutes after it, which starts after A(n). Each within 7 ms of the brute-force crossing."""
    c = Checker("AC §6.5 C50 restarts")
    o = _sr_opts("upperLimbRefracted", 1013.25, 15.0)
    for name, lat, lon, n, kind, minutes in (("Ujjain", 23.1765, 75.7683, 2461044, SR_RISE, -106.32),
                                             ("Trondheim", 63.4305, 10.3951, 2461298, SR_SET, -1.785)):
        at = "%s %d %s" % (name, n, kind)
        a, a1 = sunwin.search_start(n, lon), sunwin.search_start(n + 1, lon)
        first = astro.moon_search(a - 2 / 24.0, lat, lon, kind, o)
        c.close(at + " first search (min from A(n))", (first - a) * 1440.0, minutes, 0.01)
        events = astro.moon_windows(lat, lon, o).E(n, kind)
        c.eq(at + " one event", len(events), 1)
        if name == "Ujjain":
            c.eq(at + " restart before the floor", first + 10 / 1440.0 < a - 2 * MW_BETA, True)
            c.eq(at + " the floor's search", events[0], astro.moon_search(a - 2 * MW_BETA, lat, lon, kind, o))
            c.eq(at + " not the search from A(n)", events[0] != astro.moon_search(a, lat, lon, kind, o), True)
        else:
            c.eq(at + " restart after A(n)", first + 10 / 1440.0 > a, True)
            c.eq(at + " the restart's search", events[0], astro.moon_search(first + 10 / 1440.0, lat, lon, kind, o))
        truth = [t for k, t in _mw_brute(a, a1, lat, lon, o) if k == kind]
        c.eq(at + " brute count", len(truth), 1)
        c.close(at + " brute (s)", events[0] * 86400.0, truth[0] * 86400.0, 0.007)
    c.done()


def _mw_rise_crossing(a, lat, lon):
    """The moonrise crossing near A (hinduGeometric: the centre's true topocentric altitude crosses 0), 60 halvings."""
    o = _sr_opts("hinduGeometric", 1013.25, 15.0)
    lo, hi = a - 0.02, a + 0.02
    assert _sr_alt(lo, swe.MOON, lat, lon, o)[0] < 0 <= _sr_alt(hi, swe.MOON, lat, lon, o)[0]
    for _ in range(60):
        m = (lo + hi) / 2
        if _sr_alt(m, swe.MOON, lat, lon, o)[0] < 0:
            lo = m
        else:
            hi = m
    return hi


def _mw_tune(a, lon, lat0, target_ms):
    """The latitude near lat0 (within 0.001°) whose moonrise crossing lies target_ms after A, by bisection."""
    lo, hi = lat0 - 0.001, lat0 + 0.001
    f_lo = (_mw_rise_crossing(a, lo, lon) - a) * 864e5 - target_ms
    assert f_lo * ((_mw_rise_crossing(a, hi, lon) - a) * 864e5 - target_ms) < 0
    for _ in range(60):
        m = (lo + hi) / 2
        f_m = (_mw_rise_crossing(a, m, lon) - a) * 864e5 - target_ms
        if (f_m < 0) == (f_lo < 0):
            lo, f_lo = m, f_m
        else:
            hi = m
    return (lo + hi) / 2


def test_mw_boundary_events():
    """AC §6.5 "Boundary events" (C1 wave 3 review 2; Port-C ruling C88), hinduGeometric at 25° E, under pyswisseph's
    own ΔT: the moonrise whose crossing lies within 10 ms of A(n) (window 2460574 near 67.0774° N, window 2460576 near
    62.7308° N, September 2024; the latitude tuned so that the crossing runs from 10 ms before A(n) to 10 ms after it
    in 0.25-ms steps, 81 rows each). F(n), SE's search from A(n) - 2 h, returns it in every row, so v(n) is F(n). In
    every row the moonrise is listed once, at F(n)'s value, within 6.9 ms of the crossing and on the crossing's side of
    A(n), in window n - 1 when that value precedes A(n) and in window n otherwise; rises and sets alternate from
    A(n) - 1 d to A(n) + 1 d; nextMoonEvent gives that value from A(n) - 1 h, A(n) - 1 min, the earlier of A(n) and the
    value, and the value, and the next day's moonrise from 1 s after it. Two earlier forms fail in some rows: the chain
    before review 2 (its floor at A(n), no boundary rule) lists the moonrise twice, and b(n), the boundary rule's
    value before C88, lies on the other side of A(n) from the crossing."""
    c = Checker("AC §6.5 boundary events")
    lon = 25.0
    o = _sr_opts("hinduGeometric", 1013.25, 15.0)
    for n, lat0 in ((2460574, 67.0774), (2460576, 62.7308)):
        a = sunwin.search_start(n, lon)
        lat0 = _mw_tune(a, lon, lat0, 0.0)
        twice = b_side = 0
        for k in range(-40, 41):
            lat = _mw_tune(a, lon, lat0, k * 0.25)
            at = "%d %.9f" % (n, lat)
            crossing = _mw_rise_crossing(a, lat, lon)
            mw = astro.moon_windows(lat, lon, o)
            before, after = mw.E(n - 1, SR_RISE), mw.E(n, SR_RISE)
            listed = [e for e in before + after if abs(e - crossing) < MW_BETA]
            f = astro.moon_search(a - 2 / 24.0, lat, lon, SR_RISE, o)
            c.eq(at + " listed once, at F(n)", listed, [f])
            c.eq(at + " in its window", f in before, f < a)
            c.close(at + " crossing (ms)", f * 864e5, crossing * 864e5, 6.9)
            # the crossing lies in (crossing - 1 ulp, crossing]: the first double at or above the horizon
            c.eq(at + " the crossing's side", f < a, crossing <= a)
            kinds = [kind for kind, _e in mw.events_between(a - 1, a + 1)]
            c.eq(at + " alternate", all(x != y for x, y in zip(kinds, kinds[1:])), True)
            for t in (a - 1 / 24.0, a - 1 / 1440.0, min(a, f), f):
                c.eq(at + " next from %.9f" % t, mw.next_event(t, SR_RISE), f)
            nxt = mw.next_event(f + MW_BETA, SR_RISE)
            c.eq(at + " next day's", nxt is not None and 0.5 < nxt - f < 1.5, True)
            old = _mw_chain_review(n - 1, SR_RISE, lat, lon, o) + _mw_chain_review(n, SR_RISE, lat, lon, o)
            twice += len([e for e in old if abs(e - crossing) < MW_BETA]) > 1
            b_side += (astro.moon_search(a - 2 * MW_BETA, lat, lon, SR_RISE, o) < a) != (crossing <= a)
        c.eq("%d listed twice before review 2 (%d of 81)" % (n, twice), twice > 0, True)
        c.eq("%d b(n) on the other side of A(n) (%d of 81)" % (n, b_side), b_side > 0, True)
    c.done()


def test_mw_boundary_one_value():
    """AC §6.5 "One value" and "The crossing's side" (Port-C ruling C88), the twin of ephemeris.test.ts 'a moonrise
    whose crossing lies 1 ms after A(n) is listed once ...': 67.07741172° N 25° E, window 2460574, and 62.730758534° N
    25° E, window 2460576, hinduGeometric, under the engine's ΔT (MW_ENGINE_DELTA_T). The brute-force crossing lies
    0 to 2 ms after A(n). Window n - 1's restart 10 minutes after its moonrise, and b(n), the search from A(n) - 2β, put
    the moonrise before A(n); F(n), SE's search from A(n) - 2 h, puts it after. It is listed once, at F(n)'s value,
    >= A(n) and within 6.9 ms of the crossing, in window n only; rises and sets alternate over A(n) ± 0.5 d; next_event
    gives it from A(n) - 1 h, A(n) - 1 min, A(n) and itself, and from 1e-9 d after it a moonrise more than 0.5 d
    later."""
    c = Checker("AC §6.5 one value (C88)")
    lon = 25.0
    o = _sr_opts("hinduGeometric", 1013.25, 15.0)
    for lat, n in ((67.07741172, 2460574), (62.730758534, 2460576)):
        at = "%.9f %d" % (lat, n)

        def check():
            a0, a = sunwin.search_start(n - 1, lon), sunwin.search_start(n, lon)
            truth = _mw_brute(a - 1 / 24.0, a + 1 / 24.0, lat, lon, o)
            c.eq(at + " one crossing within 1 h of A(n)", [kind for kind, _t in truth], [SR_RISE])
            crossing = truth[0][1]
            c.eq(at + " crossing 0 to 2 ms after A(n) (%.3f ms)" % ((crossing - a) * 864e5),
                 0 < (crossing - a) * 864e5 < 2, True)
            previous = astro.moon_search(a0 - 2 / 24.0, lat, lon, SR_RISE, o)
            c.eq(at + " window n - 1's moonrise", previous >= a0, True)
            c.eq(at + " its restart's value before A(n)",
                 astro.moon_search(previous + 10 / 1440.0, lat, lon, SR_RISE, o) < a, True)
            first = astro.moon_search(a - 2 / 24.0, lat, lon, SR_RISE, o)
            c.eq(at + " F(n) >= A(n)", first >= a, True)
            c.eq(at + " b(n) < A(n)", astro.moon_search(a - 2 * MW_BETA, lat, lon, SR_RISE, o) < a, True)
            mw = astro.moon_windows(lat, lon, o)
            events = mw.events_between(a - 0.5, a + 0.5)
            kinds = [kind for kind, _e in events]
            c.eq(at + " alternate", all(x != y for x, y in zip(kinds, kinds[1:])), True)
            near = [e for kind, e in events if kind == SR_RISE and abs(e - crossing) < MW_BETA]
            c.eq(at + " listed once, at F(n)", near, [first])
            c.close(at + " crossing (ms)", first * 864e5, crossing * 864e5, 6.9)
            counts = [mw.E(n - 1, SR_RISE).count(first), mw.E(n, SR_RISE).count(first)]
            c.eq(at + " in windows n - 1, n", counts, [0, 1])
            for t in (a - 1 / 24.0, a - 1 / 1440.0, a, first):
                c.eq(at + " next from %.9f" % t, mw.next_event(t, SR_RISE), first)
            nxt = mw.next_event(first + 1e-9, SR_RISE)
            c.eq(at + " after it, a later moonrise", nxt is not None and nxt > first + 0.5, True)

        _mw_engine_delta_t(n, check)
    c.done()


def test_mw_boundary_planted_b(monkeypatch):
    """AC §6.5 "One value" (Port-C ruling C88): v(m) is b(m) where window m's first search returns an earlier event of
    the kind. The twin of ephemeris-planted-search.test.ts's second describe: 67.07741172° N 25° E, window 2460574,
    hinduGeometric, under the engine's ΔT, with an earlier moonrise, A(n) - 30 min, planted as the result of the
    moonrise search from A(n) - 2 h. (Two moonrises less than 2 h apart need a maximum and a minimum of the Moon's
    altitude less than 2 h apart, measured only poleward of 88.8°: AC §6.5 "The crossing's side". The plant makes one
    here.) The planted search is made and its result is listed nowhere; rises and sets alternate over A(n) ± 0.5 d; the
    moonrise near A(n) is listed once, at b(n)'s value, SE's own search from A(n) - 2 s (within one halving of A(n)),
    in one window, n - 1 when b(n) < A(n); next_event from A(n) - 1 h gives it."""
    c = Checker("AC §6.5 planted b(m) (C88)")
    lat, lon, n = 67.07741172, 25.0, 2460574
    o = _sr_opts("hinduGeometric", 1013.25, 15.0)
    a = sunwin.search_start(n, lon)
    earlier = a - 30 / 1440.0
    log = _sr_plant(monkeypatch, {(swe.MOON, True, a - 2 / 24.0): earlier})

    def check():
        rsmi = swe.CALC_RISE | swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION | swe.BIT_FORCE_SLOW_METHOD
        res, tret = swe.rise_trans(a - 2 * MW_BETA, swe.MOON, rsmi, (lon, lat, 0.0), 1013.25, 15.0, swe.FLG_SWIEPH)
        c.eq("b(n) found", res, 0)
        b = tret[0]
        c.eq("b(n) within one halving of A(n)", abs(b - a) * 86400 < SE_HALVING_S, True)
        mw = astro.moon_windows(lat, lon, o)
        events = mw.events_between(a - 0.5, a + 0.5)
        c.eq("the planted search made", (swe.MOON, True, a - 2 / 24.0) in log, True)
        c.eq("its result listed nowhere", [e for _k, e in events if e == earlier], [])
        kinds = [kind for kind, _e in events]
        c.eq("alternate", all(x != y for x, y in zip(kinds, kinds[1:])), True)
        c.eq("listed once, at b(n)", [(kind, e) for kind, e in events if abs(e - a) < MW_BETA], [(SR_RISE, b)])
        counts = [mw.E(n - 1, SR_RISE).count(b), mw.E(n, SR_RISE).count(b)]
        c.eq("in one window", counts, [1, 0] if b < a else [0, 1])
        c.eq("next from A(n) - 1 h", mw.next_event(a - 1 / 24.0, SR_RISE), b)

    _mw_engine_delta_t(n, check)
    c.done()


def test_mw_fold_side():
    """AC §6.5 "In air with a fold the side is not kept" (C1 wave 4 review 1), the twin of ephemeris.test.ts '§6.5 "The
    crossing's side" in air with a fold': 51.489162681° N 25° E, sea level, discCentreRefracted, 1013.25 hPa, -50 °C,
    window 2460590 (A(n) 2024-10-05 18:00 LMT), the moonset, under the engine's ΔT. Not a rule change: rule 7 and v(m)
    give it. The crossing lies A(n) + 1.006 ms. F(n), rule 7's march from A(n) - 2 h, gives A(n) - 0.523 ms, within
    6.9 ms of it; SE's own search from A(n) - 2 h, which rule 7 does not take here, falls after A(n). The moonset is
    listed once, by window n - 1, with rises and sets alternating over A(n) ± 0.5 d; next_event gives it from
    A(n) - 1 h, A(n) - 1 min and itself, and from A(n) the next day's moonset, A(n) + 87 485.44 s."""
    c = Checker("AC §6.5 fold side")
    lat, lon, n = 51.489162681, 25.0, 2460590
    o = _sr_opts("discCentreRefracted", 1013.25, -50.0)

    def check():
        c.eq("air with a fold", _sr_band(lat, lon, o)[2], True)
        a = sunwin.search_start(n, lon)
        # the first crossing of the horizon line falling with (5) holding there (the edges of the fold below the band
        # are crossings too)
        crossing = _sr_brute(a - 1 / 24.0, a + 1 / 24.0, swe.MOON, lat, lon, o, SR_SET)
        c.eq("crossing - A(n) (ms)", round((crossing - a) * 864e5, 3), 1.006)
        f = astro.moon_search(a - 2 / 24.0, lat, lon, SR_SET, o)
        c.eq("F(n) is rule 7's", f, _sr_rule(a - 2 / 24.0, swe.MOON, lat, lon, o, SR_SET))
        c.eq("F(n) - A(n) (ms)", round((f - a) * 864e5, 3), -0.523)
        c.close("F(n) to the crossing (ms)", f * 864e5, crossing * 864e5, 6.9)
        se = _sr_se(a - 2 / 24.0, swe.MOON, lat, lon, o, SR_SET)
        c.eq("SE's own search from A(n) - 2 h after A(n)", se > a, True)
        mw = astro.moon_windows(lat, lon, o)
        events = mw.events_between(a - 0.5, a + 0.5)
        kinds = [kind for kind, _e in events]
        c.eq("alternate", all(x != y for x, y in zip(kinds, kinds[1:])), True)
        c.eq("listed once", [e for kind, e in events if kind == SR_SET and abs(e - crossing) < MW_BETA], [f])
        c.eq("in windows n - 1, n", [mw.E(n - 1, SR_SET).count(f), mw.E(n, SR_SET).count(f)], [1, 0])
        for t in (a - 1 / 24.0, a - 1 / 1440.0, f):
            c.eq("next from %.9f" % t, mw.next_event(t, SR_SET), f)
        nxt = mw.next_event(a, SR_SET)
        c.eq("next from A(n) (s)", round((nxt - a) * 86400, 2), 87485.44)

    _mw_engine_delta_t(n, check)
    c.done()


def test_mw_chain_and_brute_force():
    """AC §6.5 E(n) at the places of the review's late-window losses, 1013.25 hPa, 15 °C: every window of 2025 at
    Trondheim (hinduGeometric and upperLimbRefracted) and Anchorage (hinduGeometric) equals E(n) written out again from
    the spec's pseudo-code, bit for bit; over August and September 2025 at Trondheim every event is the brute-force
    scan's, none lost, none added, none listed twice, each within 6.9 ms (rises and sets, hinduGeometric)."""
    c = Checker("AC §6.5 chain")
    for name, lat, lon, definition in (("Trondheim", 63.4305, 10.3951, "hinduGeometric"),
                                       ("Trondheim", 63.4305, 10.3951, "upperLimbRefracted"),
                                       ("Anchorage", 61.2181, -149.9003, "hinduGeometric")):
        o = _sr_opts(definition, 1013.25, 15.0)
        mw = astro.moon_windows(lat, lon, o)
        for n in range(2460677, 2461042):
            for kind in (SR_RISE, SR_SET):
                c.eq("%s %s %d %s" % (name, definition, n, kind), mw.E(n, kind),
                     _mw_chain_spec(n, kind, lat, lon, o))
    lat, lon = 63.4305, 10.3951
    o = _sr_opts("hinduGeometric", 1013.25, 15.0)
    n0, n1 = sunwin.window_of(swe.julday(2025, 8, 1, 0.0), lon), sunwin.window_of(swe.julday(2025, 10, 1, 0.0), lon)
    mw = astro.moon_windows(lat, lon, o)
    listed = [(kind, e) for n in range(n0, n1) for kind in (SR_RISE, SR_SET) for e in mw.E(n, kind)]
    truth = _mw_brute(sunwin.search_start(n0, lon), sunwin.search_start(n1, lon), lat, lon, o)
    c.eq("brute-force events %d" % len(truth), len(truth) > 60, True)
    matched = [[e for k, e in listed if k == kind and abs(e - t) < MW_BETA] for kind, t in truth]
    c.eq("none lost", sum(1 for m in matched if not m), 0)
    c.eq("none listed twice", sum(1 for m in matched if len(m) > 1), 0)
    c.eq("none added", len(listed), len(truth))
    c.eq("within 6.9 ms", max(abs(m[0] - t) for m, (_k, t) in zip(matched, truth) if m) * 864e5 <= 6.9, True)
    c.done()
