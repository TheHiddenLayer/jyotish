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
    """AC §6.3 Hindu sunrise / sunset / vara (default hinduGeometric)."""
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
        c.close(lab + " sunrise", sr, jd_sr, 1e-6)
        ss = astro.next_set(sr, lat, lon)
        # local sunset clock time (fraction of day) on the civil date
        ss_frac = (ss + 0.5 + tz / 24.0) % 1.0
        c.close(lab + " sunset", ss_frac * 86400.0, _hms(*ss_local) * 86400.0, 0.06)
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
    """AC §6.3 definition-difference table (upper limb UT; offsets in minutes) and polar NONE."""
    c = Checker("AC §6.3 sunrise variants")
    places = {"Ujjain": (23.1765, 75.7683), "New Delhi": (28.6139, 77.2090),
              "Chennai": (13.0827, 80.2707), "London": (51.5072, -0.1276),
              "Tromso": (69.6492, 18.9553)}
    rows = [  # place, date, upper limb UT (y,m,d,h,mi,s), +centre min, +hindu min
        ("Ujjain", (2025, 1, 1), (2025, 1, 1, 1, 38, 17.44), 1.30, 3.98),
        ("Ujjain", (2025, 3, 21), (2025, 3, 21, 1, 0, 5.15), 1.16, 3.59),
        ("Ujjain", (2025, 6, 21), (2025, 6, 21, 0, 11, 55.72), 1.27, 3.96),
        ("Ujjain", (2025, 12, 21), (2025, 12, 21, 1, 33, 41.10), 1.30, 3.99),
        ("New Delhi", (2025, 1, 1), (2025, 1, 1, 1, 43, 58.22), 1.37, 4.21),
        ("New Delhi", (2025, 6, 21), (2025, 6, 20, 23, 53, 59.39), 1.35, 4.20),
        ("Chennai", (2025, 3, 21), (2025, 3, 21, 0, 42, 29.52), 1.10, 3.39),
        ("London", (2025, 6, 21), (2025, 6, 21, 3, 43, 13.82), 2.23, 6.92),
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
        c.close(lab + " upper", u * 86400.0, exp_u * 86400.0, 0.02)
        ce = astro.next_rise(jd0, lat, lon, centre)
        hi = astro.next_rise(jd0, lat, lon)
        c.close(lab + " centre-upper min", (ce - u) * 1440.0, dc, 0.0051)
        c.close(lab + " hindu-upper min", (hi - u) * 1440.0, dh, 0.0051)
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
