"""Oracle tests for astro.py against the test vectors of docs/spec/astro-core.md (AC) and the
nakshatra vectors of docs/spec/jaimini-misc.md §13 T-NK.

Run: python -I oracle/tests/test_astro.py   (or under pytest if available)
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _vec  # noqa: E402
from _vec import Checker  # noqa: E402

import swisseph as swe  # noqa: E402
import astro  # noqa: E402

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


if __name__ == "__main__":
    _vec.run_module(globals())
