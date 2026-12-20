"""Spec test vectors for oracle/py/panchanga.py (docs/spec/panchanga.md §17, astro-core.md §6.3).

Run with pytest:
    python -I -m pytest oracle/tests/test_panchanga.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import swisseph as swe

import panchanga as p

SEC = 1.0 / 86400
TOL = 1.0 * SEC  # panchanga.md §17: COMPUTED instants +-1 s (listed values rounded to the second)
MAX_DEV = [0.0]
IST = 5.5
DELHI = (28.63576, 77.22445)
CHENNAI = (13.08778, 80.27833)
TRONDHEIM = (63.43049, 10.39506)
TROMSO = (69.6489, 18.95508)


def jd_of(s, offset_hours=0.0):
    """'YYYY-MM-DD hh:mm:ss[.ss]' local (offset_hours east of UT) -> JD UT."""
    date, time = s.split()
    y, m, dd = (int(x) for x in date.split("-"))
    hh, mm, ss = time.split(":")
    return swe.julday(y, m, dd, int(hh) + int(mm) / 60 + float(ss) / 3600 - offset_hours, swe.GREG_CAL)


def near(jd, s, offset_hours=0.0, tol=TOL):
    dev = abs(jd - jd_of(s, offset_hours))
    MAX_DEV[0] = max(MAX_DEV[0], dev)
    assert dev <= tol, "%s: got %r, off by %.3f s" % (s, jd, dev * 86400)


# --------------------------------------------------------------------------- §17.1 index vectors


def test_17_1_index_vectors():
    # (lamS, lamM, tithi no., karana k, nakshatra no., pada, yoga no.)
    rows = [
        (0, 0, 1, 0, 1, 1, 1), (0, 11.999999, 1, 1, 1, 4, 1), (0, 12, 2, 2, 1, 4, 1), (0, 6, 1, 1, 1, 2, 1),
        (100, 280, 16, 30, 22, 1, 2), (350, 349.9999, 30, 59, 27, 1, 26), (359.5, 0.5, 1, 0, 1, 1, 1),
        (200, 374, 15, 29, 2, 1, 17), (10, 352, 29, 57, 27, 2, 1), (10, 358, 30, 58, 27, 4, 1),
        (0, 354, 30, 59, 27, 3, 27), (0, 336, 29, 56, 26, 1, 26), (0, 40 / 3, 2, 2, 2, 1, 2),
        (0, 10 / 3, 1, 0, 1, 2, 1), (0, 120, 11, 20, 10, 1, 10), (123.456, 301.789, 15, 29, 23, 3, 5),
        (0, -1e-17, 1, 0, 1, 1, 1),
    ]
    for s, m, ti, k, nk, pada, yo in rows:
        ix = p.indices(s, m)
        got = (ix["tithi"] + 1, ix["karana"], ix["nakshatra"] + 1, ix["pada"], ix["yoga"] + 1)
        assert got == (ti, k, nk, pada, yo), ((s, m), got, (ti, k, nk, pada, yo))
    assert p.norm(-1e-17) == 0.0


# --------------------------------------------------------------------------- §17.2 transition instants

# element, 0-based index, end instant (IST unless the block says otherwise)
T17_2_IST = """
tithi 28 2024-10-31 15:53:23|tithi 29 2024-11-01 18:17:09|nakshatra 13 2024-11-01 00:44:41|nakshatra 14 2024-11-02 03:31:03
yoga 0 2024-10-31 09:50:29|yoga 1 2024-11-01 10:40:45|karana 57 2024-10-31 15:53:23|karana 58 2024-11-01 05:07:19
karana 59 2024-11-01 18:17:09|tithi 0 2024-11-02 20:22:23|nakshatra 15 2024-11-03 05:58:27|yoga 2 2024-11-02 11:17:58
karana 0 2024-11-02 07:22:19
tithi 15 2025-01-15 03:21:42|tithi 16 2025-01-16 03:23:44|nakshatra 6 2025-01-14 10:17:01|nakshatra 7 2025-01-15 10:28:09
yoga 0 2025-01-15 02:58:16|yoga 1 2025-01-16 01:46:29|karana 30 2025-01-14 15:34:59|karana 31 2025-01-15 03:21:42
karana 32 2025-01-15 15:17:45
tithi 28 2025-02-27 08:55:09|tithi 29 2025-02-28 06:14:50|tithi 0 2025-03-01 03:16:47|nakshatra 22 2025-02-27 15:43:45
nakshatra 23 2025-02-28 13:40:30|yoga 19 2025-02-27 23:40:54|yoga 20 2025-02-28 20:07:40|karana 57 2025-02-27 08:55:09
karana 58 2025-02-27 19:37:46|karana 59 2025-02-28 06:14:50|karana 0 2025-02-28 16:47:28
tithi 1 2025-04-29 17:31:35|tithi 2 2025-04-30 14:12:30|nakshatra 2 2025-04-29 18:47:07|nakshatra 3 2025-04-30 16:18:04
yoga 3 2025-04-29 15:53:34|yoga 4 2025-04-30 12:01:28|karana 2 2025-04-29 07:19:33|karana 3 2025-04-29 17:31:35
karana 4 2025-04-30 03:48:49|karana 5 2025-04-30 14:12:30
tithi 28 2025-10-20 15:45:27|tithi 29 2025-10-21 17:55:11|nakshatra 12 2025-10-20 20:16:57|nakshatra 13 2025-10-21 22:58:56
yoga 26 2025-10-21 02:34:56|yoga 0 2025-10-22 03:16:16|karana 57 2025-10-20 15:45:27|karana 58 2025-10-21 04:48:31
karana 59 2025-10-21 17:55:11|tithi 0 2025-10-22 20:17:14|nakshatra 14 2025-10-23 01:51:49|yoga 1 2025-10-23 04:05:36
karana 0 2025-10-22 07:04:55
tithi 29 2025-12-20 07:13:21|nakshatra 17 2025-12-19 22:51:25|nakshatra 18 2025-12-21 01:21:49|yoga 8 2025-12-19 15:46:49
yoga 9 2025-12-20 16:17:19|karana 58 2025-12-19 18:08:19|karana 59 2025-12-20 07:13:21
tithi 2 2026-04-20 07:28:01|tithi 3 2026-04-21 04:15:21|tithi 4 2026-04-22 01:20:21|nakshatra 3 2026-04-21 02:08:33
nakshatra 4 2026-04-21 23:58:41|yoga 3 2026-04-20 16:11:17|yoga 4 2026-04-21 12:31:17|karana 5 2026-04-20 07:28:01
karana 6 2026-04-20 17:49:59|karana 7 2026-04-21 04:15:21|karana 8 2026-04-21 14:45:10
tithi 22 2026-05-10 15:07:03|tithi 23 2026-05-11 15:25:04|nakshatra 22 2026-05-11 00:50:16|nakshatra 23 2026-05-12 01:28:52
yoga 24 2026-05-11 02:09:02|yoga 25 2026-05-12 01:04:29|karana 45 2026-05-10 15:07:03|karana 46 2026-05-11 03:22:09
karana 47 2026-05-11 15:25:04
tithi 19 2026-06-06 01:20:43|tithi 20 2026-06-07 02:41:41|nakshatra 21 2026-06-06 06:03:34|yoga 24 2026-06-05 09:42:40
yoga 25 2026-06-06 10:04:39|karana 38 2026-06-05 12:28:51|karana 39 2026-06-06 01:20:43|karana 40 2026-06-06 14:05:22
tithi 29 2026-06-15 08:24:10|tithi 0 2026-06-16 04:31:22|tithi 1 2026-06-17 00:52:54|nakshatra 4 2026-06-15 19:08:38
nakshatra 5 2026-06-16 16:12:32|yoga 8 2026-06-15 08:55:46|yoga 9 2026-06-16 04:39:12|yoga 10 2026-06-17 00:34:51
karana 59 2026-06-15 08:24:10|karana 0 2026-06-15 18:26:40|karana 1 2026-06-16 04:31:22|karana 2 2026-06-16 14:39:40
tithi 5 2026-06-20 15:47:10|tithi 6 2026-06-21 15:21:10|nakshatra 9 2026-06-20 09:26:00|nakshatra 10 2026-06-21 09:31:36
yoga 14 2026-06-20 12:48:30|yoga 15 2026-06-21 11:21:34|karana 11 2026-06-20 15:47:10|karana 12 2026-06-21 03:28:18
karana 13 2026-06-21 15:21:10
tithi 19 2026-07-05 13:31:18|tithi 20 2026-07-06 13:47:44|nakshatra 23 2026-07-05 15:12:57|nakshatra 24 2026-07-06 16:07:54
yoga 2 2026-07-05 16:40:17|yoga 3 2026-07-06 15:51:13|karana 39 2026-07-05 13:31:18|karana 40 2026-07-06 01:44:07
karana 41 2026-07-06 13:47:44
"""
T17_2_CEST = """
tithi 24 2025-06-21 03:49:17|tithi 25 2025-06-22 00:58:08|tithi 26 2025-06-22 21:52:34|nakshatra 0 2025-06-21 16:20:27
nakshatra 1 2025-06-22 14:08:38|yoga 5 2025-06-21 16:59:06|yoga 6 2025-06-22 13:27:22|karana 49 2025-06-21 03:49:17
karana 50 2025-06-21 14:25:56|karana 51 2025-06-22 00:58:08|karana 52 2025-06-22 11:26:42
"""


def _parse(block):
    for line in block.strip().splitlines():
        for item in line.split("|"):
            el, idx, date, time = item.split()
            yield el, int(idx), date + " " + time


def _check_end(el, idx, when, offset):
    f, S, _n, _ix = p._ELEMENTS[el]
    t_end = jd_of(when, offset)
    probe = t_end - 0.02  # ~29 min before the end: inside the element (min durations >= 10 h, §9.1)
    assert p.element_index_at(el, probe) == idx, (el, idx, when, p.element_index_at(el, probe))
    near(p.transition_after(f, (idx + 1) * S, probe), when, offset)


def test_17_2_transition_instants():
    n = 0
    for el, idx, when in _parse(T17_2_IST):
        _check_end(el, idx, when, IST)
        n += 1
    for el, idx, when in _parse(T17_2_CEST):
        _check_end(el, idx, when, 2.0)
        n += 1
    assert n == 132, n


def test_17_2_padas_and_start_times():
    # Shatabhisha (nak 23) pada ends 2025-02-27/28 (global padas 92..95)
    for g, when in [(92, "2025-02-27 21:14:48"), (93, "2025-02-28 02:44:30"), (94, "2025-02-28 08:13:02"),
                    (95, "2025-02-28 13:40:30")]:
        near(p.transition_after(p.f_moon, (g + 1) * 10 / 3, jd_of(when, IST) - 0.02), when, IST)
    t = jd_of("2025-01-14 12:00:00", IST)
    for el, idx, s, e in [("tithi", 15, "2025-01-14 03:56:55", "2025-01-15 03:21:42"),
                          ("nakshatra", 7, "2025-01-14 10:17:01", "2025-01-15 10:28:09"),
                          ("yoga", 0, "2025-01-14 04:38:56", "2025-01-15 02:58:16"),
                          ("karana", 30, "2025-01-14 03:56:55", "2025-01-14 15:34:59")]:
        i, s_jd, e_jd = p.element_span(el, t)
        assert i == idx
        near(s_jd, s, IST)
        near(e_jd, e, IST)
    # Moon rashi Kanya ends 2024-10-31 11:15:38; Sun rashi Vrishabha ends 2026-06-15 12:53:01
    near(p.transition_after(p.f_moon, 180.0, jd_of("2024-10-31 06:00:00", IST)), "2024-10-31 11:15:38", IST)
    near(p.transition_after(p.f_sun, 60.0, jd_of("2026-06-10 00:00:00", IST)), "2026-06-15 12:53:01", IST)


# --------------------------------------------------------------------------- §17.3 new / full moons

T17_3 = """
180 2025-12-05 04:44:05|0 2025-12-20 07:13:21|180 2026-01-03 15:32:55|0 2026-01-19 01:21:59|180 2026-02-02 03:39:15
0 2026-02-17 17:31:09|180 2026-03-03 17:07:54|0 2026-03-19 06:53:29|180 2026-04-02 07:41:58|0 2026-04-17 17:21:49
180 2026-05-01 22:53:11|0 2026-05-17 01:31:03|180 2026-05-31 14:15:13|0 2026-06-15 08:24:10|180 2026-06-30 05:26:42
0 2026-07-14 15:13:37|180 2026-07-29 20:05:44|0 2026-08-12 23:06:45|180 2026-08-28 09:48:32|0 2026-09-11 08:57:00
180 2026-09-26 22:19:03|0 2026-10-10 21:20:05|180 2026-10-26 09:41:49|0 2026-11-09 12:32:07|180 2026-11-24 20:23:34
0 2026-12-09 06:21:51|180 2026-12-24 06:58:14|0 2027-01-08 01:54:24|90 2026-01-26 10:17:24|270 2026-01-10 21:18:24
90 2026-07-21 16:35:36|270 2026-07-08 00:59:00
"""


def test_17_3_lunations():
    n = 0
    for line in T17_3.strip().splitlines():
        for item in line.split("|"):
            target, date, time = item.split()
            when = date + " " + time
            near(p.transition_after(p.f_elong, float(target), jd_of(when, IST) - 3.0), when, IST)
            n += 1
    assert n == 32


# --------------------------------------------------------------------------- §17.4 day vectors

# place, offset, date, vara, U (sr, ss, next sr), H (sr, ss, next sr), udaya tithi no., status checks
T17_4 = [
    (DELHI, IST, "2024-10-31", 4, ("06:32:34", "17:36:28", "06:33:17"), ("06:36:29", "17:32:33", "06:37:13"), 29,
     {"tithi": "normal"}),
    (DELHI, IST, "2024-11-01", 5, ("06:33:17", "17:35:42", "06:34:00"), ("06:37:13", "17:31:47", "06:37:56"), 30,
     {"tithi": "normal"}),
    (DELHI, IST, "2025-01-14", 2, ("07:15:04", "17:45:27", "07:14:58"), ("07:19:12", "17:41:19", "07:19:06"), 16,
     {"tithi": "normal"}),
    (DELHI, IST, "2025-02-27", 4, ("06:48:17", "18:19:38", "06:47:16"), ("06:52:06", "18:15:49", "06:51:05"), 29,
     {"tithi": "kshaya"}),
    (DELHI, IST, "2025-04-29", 2, ("05:42:08", "18:55:08", "05:41:16"), ("05:46:03", "18:51:13", "05:45:11"), 2,
     {"tithi": "normal"}),
    (DELHI, IST, "2025-10-20", 1, ("06:25:01", "17:46:23", "06:25:40"), ("06:28:52", "17:42:33", "06:29:30"), 29, {}),
    (DELHI, IST, "2025-10-21", 2, ("06:25:40", "17:45:25", "06:26:18"), ("06:29:30", "17:41:34", "06:30:09"), 30, {}),
    (DELHI, IST, "2025-12-19", 5, ("07:08:33", "17:27:47", "07:09:06"), ("07:12:47", "17:23:34", "07:13:19"), 30,
     {"tithi": "vriddhi"}),
    (DELHI, IST, "2026-04-20", 1, ("05:50:50", "18:49:40", "05:49:50"), ("05:54:41", "18:45:49", "05:53:42"), 3,
     {"tithi": "kshaya"}),
    (DELHI, IST, "2026-05-10", 0, ("05:33:41", "19:01:40", "05:33:01"), ("05:37:41", "18:57:40", "05:37:01"), 23, {}),
    (DELHI, IST, "2026-06-05", 5, ("05:23:00", "19:16:18", "05:22:54"), ("05:27:10", "19:12:08", "05:27:04"), 20,
     {"nakshatra": "vriddhi"}),
    (DELHI, IST, "2026-06-15", 1, ("05:22:54", "19:20:17", "05:23:01"), ("05:27:06", "19:16:05", "05:27:12"), 30,
     {"tithi": "kshaya", "yoga": "kshaya"}),
    (DELHI, IST, "2026-06-20", 6, ("05:23:38", "19:21:41", "05:23:50"), ("05:27:50", "19:17:29", "05:28:02"), 6, {}),
    (DELHI, IST, "2026-07-05", 0, ("05:28:23", "19:22:51", "05:28:49"), ("05:32:33", "19:18:40", "05:32:59"), 20, {}),
    (CHENNAI, IST, "2025-01-14", 2, ("06:34:59", "18:00:59", "06:35:09"), ("06:38:39", "17:57:20", "06:38:48"), 16,
     {}),
    # U under SE's slow search (astro-core §6.2, Port-C ruling C51; the values of astro-core's review log "C1 wave 3
    # review 2", COMPUTED): 03:02:36.870 / 23:37:52.844 / 03:02:53.962, from 03:02:38 / 03:02:55 under the fast search
    (TRONDHEIM, 2.0, "2025-06-21", 6, ("03:02:37", "23:37:53", "03:02:54"), ("03:19:47", "23:20:43", "03:20:03"), 25,
     {}),
]


def _next_date(date):
    y, m, dd = (int(x) for x in date.split("-"))
    yy, mm, d2, _h = swe.revjul(swe.julday(y, m, dd, 12.0) + 1)
    return "%04d-%02d-%02d" % (yy, mm, d2)


def test_17_4_day_vectors():
    for (lat, lon), off, date, vara, U, H, udaya, status in T17_4:
        y, m, dd = (int(x) for x in date.split("-"))
        for definition, times in (("upperLimbRefracted", U), ("hinduGeometric", H)):
            dp = p.day_panchanga(y, m, dd, lat, lon, definition)
            near(dp["sunrise"], date + " " + times[0], off)
            near(dp["sunset"], date + " " + times[1], off)
            near(dp["nextSunrise"], _next_date(date) + " " + times[2], off)
            assert dp["vara"] == vara, (date, dp["vara"])
            assert dp["udaya_tithi"] + 1 == udaya, (date, definition, dp["udaya_tithi"] + 1)
            for el, st in status.items():
                assert dp[el + "_status"] == st, (date, definition, el, dp[el + "_status"])
                if st == "kshaya":
                    assert any(e["kshaya"] for e in dp[el + "_list"])


def test_17_4_delhi_2025_12_20_near_boundary():
    # H sunrise JD 2461029.5717513, Amavasya ends JD 2461029.5717711 (1.7 s later)
    sr = p.sunrise_on_civil_date(2025, 12, 20, *DELHI)
    assert abs(sr - 2461029.5717513) < 2e-7 * 5, sr
    end = p.transition_after(p.f_elong, 360.0, sr - 0.5)
    assert abs(end - 2461029.5717711) < 1e-5, end
    assert p.element_index_at("tithi", sr) == 29  # Amavasya still prevails at H sunrise


def test_17_4_polar_tromso():
    assert p.sunrise_on_civil_date(2025, 6, 21, *TROMSO) is None
    dp = p.day_panchanga(2025, 6, 21, *TROMSO)
    assert dp["polarUndefined"]
    dump = p.panchanga({"jd_ut": jd_of("2025-06-21 12:00:00"), "lat": TROMSO[0], "lon": TROMSO[1]})
    assert dump["sunrise_jd"] is None and dump["vara"] is None
    assert dump["tithi_end_jd"] is not None  # element instants still computed (§7 polar)


# --------------------------------------------------------------------------- astro-core §6.3 sunrise


def test_astro_core_6_3_hindu_sunrise():
    rows = [  # place, date, JD_UT of Hindu sunrise, vara
        ((23.1765, 75.7683), "2025-01-01", 2460676.571019, 3), ((23.1765, 75.7683), "2025-06-21", 2460847.511036, 6),
        ((28.6139, 77.2090), "2025-01-01", 2460676.575123, 3), ((28.6139, 77.2090), "2025-06-21", 2460847.498743, 6),
        ((13.0827, 80.2707), "2025-01-01", 2460676.545152, 3), ((13.0827, 80.2707), "2025-06-21", 2460847.512180, 6),
        ((51.5072, -0.1276), "2025-01-01", 2460676.842321, 3), ((51.5072, -0.1276), "2025-06-21", 2460847.659826, 6),
    ]
    for (lat, lon), date, jd, vara in rows:
        y, m, dd = (int(x) for x in date.split("-"))
        sr = p.sunrise_on_civil_date(y, m, dd, lat, lon)
        assert abs(sr - jd) < 1e-6, (date, lat, sr, jd)
        assert p.weekday(sr, lon) == vara
    # Hindu sunset New Delhi 2025-01-01 17:31:24.2 IST
    sr = p.sunrise_on_civil_date(2025, 1, 1, 28.6139, 77.2090)
    near(p.next_set(sr, 28.6139, 77.2090), "2025-01-01 17:31:24.2", IST, tol=0.2 * SEC)
    # Vara edge case: 2025-01-01 07:00 IST before sunrise -> previous day's sunrise, Tuesday
    t = jd_of("2025-01-01 07:00:00", IST)
    sb = p.sunrise_before(t, 28.6139, 77.2090)
    assert abs(sb - 2460675.574938) < 1e-6, sb
    assert p.weekday(sb, 77.2090) == 2
    assert p.weekday(2451545.0, 0.0) == 6


def test_astro_core_6_3_upper_limb_and_centre():
    rows = [  # place, date, upper-limb sunrise UT, minutes later for centre+refr, hindu
        ((23.1765, 75.7683), "2025-01-01", "2025-01-01 01:38:17.44", 1.30, 3.98),
        ((23.1765, 75.7683), "2025-03-21", "2025-03-21 01:00:05.14", 1.16, 3.59),
        ((23.1765, 75.7683), "2025-06-21", "2025-06-21 00:11:55.71", 1.27, 3.96),
        ((23.1765, 75.7683), "2025-12-21", "2025-12-21 01:33:41.09", 1.30, 3.99),
        ((28.6139, 77.2090), "2025-01-01", "2025-01-01 01:43:58.22", 1.37, 4.21),
        ((28.6139, 77.2090), "2025-06-21", "2025-06-20 23:53:59.38", 1.35, 4.20),
        ((13.0827, 80.2707), "2025-03-21", "2025-03-21 00:42:29.52", 1.10, 3.39),
        ((51.5072, -0.1276), "2025-06-21", "2025-06-21 03:43:13.78", 2.23, 6.92),
        # Tromso: spec gives only the latitude 69.6492N; longitude 18.95508E (panchanga.md §17.4) is assumed,
        # so this row gets a 0.1 s tolerance (high-latitude sunrise is sensitive to the coordinates).
        ((69.6492, 18.95508), "2025-03-21", "2025-03-21 04:38:21.38", 3.07, 9.46),
    ]
    for (lat, lon), date, up, dc, hg in rows:
        y, m, dd = (int(x) for x in date.split("-"))
        u = p.sunrise_on_civil_date(y, m, dd, lat, lon, "upperLimbRefracted")
        near(u, up, tol=(0.1 if lat > 69 else 0.02) * SEC)
        c = p.sunrise_on_civil_date(y, m, dd, lat, lon, "discCentreRefracted")
        h = p.sunrise_on_civil_date(y, m, dd, lat, lon, "hinduGeometric")
        assert abs((c - u) * 1440 - dc) < 0.006, (date, (c - u) * 1440)
        assert abs((h - u) * 1440 - hg) < 0.006, (date, (h - u) * 1440)
    for date in ("2025-01-01", "2025-06-21", "2025-12-21"):
        y, m, dd = (int(x) for x in date.split("-"))
        assert p.sunrise_on_civil_date(y, m, dd, 69.6492, 18.95508) is None


def _hindu_altitude(t, lat, lon):
    """astro-core §6.1 hinduGeometric: the true altitude of the Sun's centre from its geocentric apparent longitude with
    the ecliptic latitude set to 0 (true obliquity), no refraction."""
    x = swe.calc_ut(t, swe.SUN, swe.FLG_SWIEPH)[0]
    eps = swe.calc_ut(t, swe.ECL_NUT, 0)[0][0]
    ra, dec, dist = swe.cotrans((x[0], 0.0, x[2]), -eps)
    return swe.azalt(t, swe.EQU2HOR, (lon, lat, 0.0), 0.0, 0.0, (ra, dec, dist))[1]


def _hindu_crossing(t, lat, lon):
    """The rising crossing of _hindu_altitude within 0.01 d of t, 60 halvings (it does not use SE's search)."""
    lo, hi = t - 0.01, t + 0.01
    assert _hindu_altitude(lo, lat, lon) < 0 <= _hindu_altitude(hi, lat, lon)
    for _ in range(60):
        m = (lo + hi) / 2
        if _hindu_altitude(m, lat, lon) < 0:
            lo = m
        else:
            hi = m
    return hi


def test_se_rise_quirk_guard():
    # rise_trans(SE_BIT_HINDU_RISING) started a few seconds after a sunrise returns a wrong instant at
    # high latitude (Trondheim: 18 min late).  next_rise() must return the true next sunrise
    # (panchanga.md §17.4 Trondheim H next sunrise 2025-06-22 03:20:03 CEST).
    lat, lon = TRONDHEIM
    sr = p.sunrise_on_civil_date(2025, 6, 21, lat, lon)
    for off in (1e-4, 60 * SEC, 300 * SEC, 0.01, 0.3):
        near(p.next_rise(sr + off, lat, lon), "2025-06-22 03:20:03", 2.0)
    # Searched from just after a sunrise and from the sunset, the next sunrise is the same crossing. Each search is SE's
    # slow one (astro-core §6.2, Port-C ruling C51), which halves the crossing on its own 2-h grid to within 6.9 ms of
    # it (20 halvings of 2 h), so the two can differ by up to 13.7 ms (astro-core §6.5 "One value").
    for lat, lon in (DELHI, (51.5, 0.0), (60.0, 10.0)):
        for day in range(0, 365, 30):
            r = p.next_rise(2460676.5 + day, lat, lon)
            a = p.next_rise(r + 1e-4, lat, lon)
            b = p.next_rise(p.next_set(r, lat, lon), lat, lon)
            crossing = _hindu_crossing(a, lat, lon)
            for e in (a, b):
                assert abs(e - crossing) * 86400 <= 0.0069, (lat, day, (e - crossing) * 86400)


# --------------------------------------------------------------------------- dump object


def test_dump_delhi_2025_01_14_noon():
    case = {"id": "delhi", "jd_ut": jd_of("2025-01-14 12:00:00", IST), "lat": DELHI[0], "lon": DELHI[1],
            "alt": 0.0, "tz_offset_hours": IST}
    dump = p.panchanga(case)
    assert set(dump) == {"sunrise_jd", "sunset_jd", "next_sunrise_jd", "vara", "tithi", "tithi_end_jd", "nakshatra",
                         "nakshatra_end_jd", "yoga", "yoga_end_jd", "karana", "karana_end_jd"}
    near(dump["sunrise_jd"], "2025-01-14 07:19:12", IST)
    near(dump["sunset_jd"], "2025-01-14 17:41:19", IST)
    near(dump["next_sunrise_jd"], "2025-01-15 07:19:06", IST)
    assert dump["vara"] == 2
    assert dump["tithi"] == 16
    near(dump["tithi_end_jd"], "2025-01-15 03:21:42", IST)
    assert dump["nakshatra"] == 7
    near(dump["nakshatra_end_jd"], "2025-01-15 10:28:09", IST)
    assert dump["yoga"] == 0
    near(dump["yoga_end_jd"], "2025-01-15 02:58:16", IST)
    assert dump["karana"] == 30
    near(dump["karana_end_jd"], "2025-01-14 15:34:59", IST)


def test_dump_before_sunrise_uses_previous_day():
    # 2025-01-15 06:00 IST is before the 07:19:06 H sunrise -> Hindu day of 2025-01-14 (Tuesday)
    case = {"jd_ut": jd_of("2025-01-15 06:00:00", IST), "lat": DELHI[0], "lon": DELHI[1]}
    dump = p.panchanga(case)
    near(dump["sunrise_jd"], "2025-01-14 07:19:12", IST)
    near(dump["next_sunrise_jd"], "2025-01-15 07:19:06", IST)
    assert dump["vara"] == 2
    assert dump["tithi"] == 17  # 16 ended 03:21:42
    near(dump["tithi_end_jd"], "2025-01-16 03:23:44", IST)


def test_transition_exact_boundary_goes_to_next():
    # §9.1: an exact hit at t0 belongs to the later element; searching from a computed end must find the next end.
    t = jd_of("2025-01-14 12:00:00", IST)
    e1 = p.transition_after(p.f_elong, 192.0, t)
    e2 = p.transition_after(p.f_elong, 204.0, e1)
    near(e2, "2025-01-16 03:23:44", IST)


# --------------------------------------------------------------------------- report


def test_zz_worst_deviation_report():
    """Informational (pytest -s; run last): the worst instant deviation the date checks above recorded (MAX_DEV)."""
    print("worst instant deviation %.3f s" % (MAX_DEV[0] * 86400))
