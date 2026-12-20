"""Vectors of docs/spec/redesign/IR-PA.md (§6) for oracle/py/panchanga_cycle.py and PA5 in oracle/py/panchanga.py.

D1-D4 are derived (IR-PA §6.1, §6.3-§6.5: computed by the spec's author with the oracle's helpers and pyswisseph's
built-in ΔT, which these tests use too), compared at 1 s for instants and exactly for flags, indices, labels and lists;
so are the poles' equinox sunrises of IR-PA §5. D5 is external (IR-PA §6.6: E5-VD-15, from JPL Horizons), its instant
compared at the vector's 10 s and its label, list position and day records exactly. X1-X12 are read from Drik Panchang day and month pages (IR-PA §6.2, DRIK-DP3, DRIK-MP; panchanga §6 DRIK-DP for X12),
compared only under `upperLimbRefracted` (ruling R-J) at the IR-PA §6 Drik tolerances: tithi and karaṇa ±2 min,
nakṣatra ±2 min, yoga ±3 min, sunrise ±1 min; the derived instants of the same rows at 1 s under both conventions.
The two panchanga §17.2 vectors that IR-PA §6.2 names (New Delhi 2026-06-15, 2026-06-05) are read again through the
cycle record. Also: the section's key order (IR-PA §8), its tolerances, its settings and its refusal.

Run with pytest:
    python -I -m pytest oracle/tests/test_panchanga_cycle.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import functools

import pytest
import swisseph as swe

import dump
import dump_settings
import panchanga as p
import panchanga_cycle as pc
import panchanga_periods as pp

SEC = 1.0 / 86400
MIN = 60 * SEC
DERIVED_TOL = 1 * SEC  # IR-PA §6: a derived instant is compared at 1 s
DRIK_TITHI = 2 * MIN  # IR-PA §6 (panchanga §17): tithi and karaṇa
DRIK_NAKSHATRA = 2 * MIN
DRIK_YOGA = 3 * MIN
DRIK_SUNRISE = 1 * MIN
PAC_MINUTE = 1 * MIN  # PAC-PH prints the new moon to the minute

IST, CET, GMT, BST = 5.5, 1.0, 0.0, 1.0
KRAT = 7.0  # Asia/Krasnoyarsk in 2031 (IR-PA §6.6)
CHENNAI = (13.0878, 80.2785)  # IR-PA §6.1
DELHI = (28.63576, 77.22445)  # IR-PA §7, GeoNames 1261481
LONDON = (51.50853, -0.12574)  # IR-PA §7, GeoNames 2643743
TROMSO = (69.6489, 18.95508)  # IR-PA §6.3
NORILSK = (69.3558, 88.1893)  # IR-PA §6.6

H, D, U = "hinduGeometric", "discCentreRefracted", "upperLimbRefracted"
DEFINITIONS = (H, D, U)


def at(text, offset_hours):
    """'YYYY-MM-DD hh:mm[:ss.ss]' civil time at `offset_hours` east of UT -> JD UT."""
    date, time = text.split()
    y, m, d = (int(v) for v in date.split("-"))
    parts = time.split(":")
    hours = int(parts[0]) + int(parts[1]) / 60 + (float(parts[2]) / 3600 if len(parts) > 2 else 0.0)
    return swe.julday(y, m, d, hours - offset_hours, swe.GREG_CAL)


def near(got, text, offset_hours, tol, label):
    exp = at(text, offset_hours)
    assert got is not None, "%s: got None, expected %s" % (label, text)
    assert abs(got - exp) <= tol, "%s: got %r, expected %s (off by %.2f s, tol %.0f s)" % (
        label, got, text, (got - exp) * 86400, tol * 86400)


def settings(definition, **extra):
    patch = {"core.sunrise.definition": definition}
    patch.update(extra)
    return pp.settings(patch)


@functools.lru_cache(maxsize=None)
def cycle_at(place, instant, offset_hours, definition):
    """The oracle's PanchangaCycle at a place and civil instant (k = 0 for every place of these vectors)."""
    lat, lon = place
    return pc.panchanga_cycle(at(instant, offset_hours), lat, lon, 0.0, settings(definition), 0)


def element(cyc, limb, index):
    els = [e for e in cyc[limb]["elements"] if e["index"] == index]
    assert len(els) == 1, (limb, index)
    return els[0]


def flagged(cyc):
    """{(limb, index): 'kshaya' | 'vriddhi'} over the three records."""
    out = {}
    for limb in pc.LIMBS:
        for e in cyc[limb]["elements"]:
            assert not (e["kshaya"] and e["vriddhi"])
            if e["kshaya"] or e["vriddhi"]:
                out[(limb, e["index"])] = "kshaya" if e["kshaya"] else "vriddhi"
    return out


def sunrise_on(cyc, date):
    rows = [r for r in cyc["sunrises"] if r["date"] == date]
    assert len(rows) == 1, date
    return rows[0]


# ------------------------------------------------------------------------------------------------ D1: R-J, Chennai

D1_JD = 2461382.7708333  # IR-PA §6.1: 2026-12-08 12:00 IST
D1_RECORDS = {  # IR-PA §6.1 working 1 (JD UT)
    "tithi": (2461353.793139981, 2461383.536012636),
    "nakshatra": (2461366.517457412, 2461393.936277555),
    "yoga": (2461375.781417774, 2461401.286522017),
}
D1_FIRST_LAST = {H: ("06:09:08.85", "06:32:15.66"), D: ("06:06:44.80", "06:29:45.31"),
                 U: ("06:05:35.29", "06:28:32.26")}
D1_SPANS = {  # IR-PA §6.1 working 4 (IST)
    ("tithi", 8): ("2026-11-18 06:05:40.33", "2026-11-19 07:06:43.35"),
    ("tithi", 11): ("2026-11-21 06:32:01.90", "2026-11-22 04:57:00.79"),
    ("tithi", 19): ("2026-11-28 06:40:21.93", "2026-11-29 03:57:41.64"),
    ("tithi", 29): ("2026-12-08 04:13:04.10", "2026-12-09 06:21:51.49"),
    ("nakshatra", 21): ("2026-12-13 06:12:28.36", "2026-12-14 09:12:28.43"),
    ("yoga", 19): ("2026-12-20 08:10:13.05", "2026-12-21 05:07:27.70"),
    ("yoga", 25): ("2026-12-25 08:28:50.10", "2026-12-26 04:16:33.37"),
}
D1_FLAGS = {  # IR-PA §6.1 working 4: (flag, counted sunrises) per element; every other element is unflagged
    H: {("tithi", 8): ("vriddhi", ["2026-11-18 06:12:30.46", "2026-11-19 06:12:58.04"]),
        ("tithi", 11): ("kshaya", []), ("tithi", 19): ("kshaya", []),
        ("nakshatra", 21): ("vriddhi", ["2026-12-13 06:25:38.13", "2026-12-14 06:26:10.85"]),
        ("yoga", 19): ("kshaya", []), ("yoga", 25): ("kshaya", [])},
    D: {("tithi", 8): ("vriddhi", ["2026-11-18 06:10:04.58", "2026-11-19 06:10:31.94"]),
        ("tithi", 11): ("kshaya", []), ("tithi", 19): ("kshaya", []),
        ("tithi", 29): ("vriddhi", ["2026-12-08 06:20:22.95", "2026-12-09 06:20:56.10"]),
        ("nakshatra", 21): ("vriddhi", ["2026-12-13 06:23:08.06", "2026-12-14 06:23:40.70"]),
        ("yoga", 19): ("kshaya", []), ("yoga", 25): ("kshaya", [])},
    U: {("tithi", 8): ("vriddhi", ["2026-11-18 06:08:54.06", "2026-11-19 06:09:21.30"]),
        ("tithi", 11): ("kshaya", []), ("tithi", 19): ("kshaya", []),
        ("tithi", 29): ("vriddhi", ["2026-12-08 06:19:10.41", "2026-12-09 06:19:43.49"]),
        ("nakshatra", 21): ("vriddhi", ["2026-12-13 06:21:55.22", "2026-12-14 06:22:27.82"]),
        ("yoga", 19): ("kshaya", []), ("yoga", 25): ("kshaya", [])},
}
D1_FIELDS = {  # IR-PA §6.1 working 5: (IST, JD UT, elong, moonLon, yogaSum, udaya t/n/y, nearBoundary)
    H: [("2026-12-08 06:22:52.50", 2461382.536718799, 348.998037, 220.693475, 92.388913, (29, 16, 6), []),
        ("2026-12-09 06:23:25.77", 2461383.537103829, 0.011956, 232.723697, 105.435438, (0, 17, 7), [])],
    D: [("2026-12-08 06:20:22.95", 2461382.534987833, 348.978881, 220.672561, 92.366241, (29, 16, 6), []),
        ("2026-12-09 06:20:56.10", 2461383.535371481, 359.992976, 232.702957, 105.412938, (29, 17, 7),
         ["tithi:sunrise", "karana:sunrise"])],
    U: [("2026-12-08 06:19:10.41", 2461382.534148214, 348.969589, 220.662417, 92.355244, (29, 16, 6), []),
        ("2026-12-09 06:19:43.49", 2461383.534531085, 359.983769, 232.692896, 105.402023, (29, 17, 7), [])],
}
ANGLE_TOL = 5e-6  # degrees: the IR-PA §6.1 angles are printed to 1e-6
# IR-PA §6.1: the 12-09 sunrise minus the new moon, in seconds.
D1_GAPS = {H: 94.3, D: -55.4, U: -128.0}


@functools.lru_cache(maxsize=None)
def d1(definition):
    return pc.panchanga_cycle(D1_JD, CHENNAI[0], CHENNAI[1], 0.0, settings(definition), 0)


@pytest.mark.parametrize("definition", DEFINITIONS)
def test_d1_records_and_sunrises(definition):
    cyc = d1(definition)
    assert cyc["jdUt"] == D1_JD
    assert cyc["calendarAyanamsa"] == "LAHIRI" and cyc["sunriseDefinition"] == definition
    for limb, (start, end) in D1_RECORDS.items():
        rec = cyc[limb]
        assert abs(rec["start"] - start) <= DERIVED_TOL and abs(rec["end"] - end) <= DERIVED_TOL, limb
        assert rec["classified"], limb
    assert cyc["polarUndefined"] is False
    assert cyc["newMoons"] == [cyc["tithi"]["start"], cyc["tithi"]["end"]]
    # INSTRUMENTS-PORT R-J's new moon (the app's ΔT) and PAC-PH's printed minute
    assert abs(cyc["newMoons"][1] - 2461383.536008808) <= DERIVED_TOL
    near(cyc["newMoons"][1], "2026-12-09 06:22", IST, PAC_MINUTE, "R-J new moon vs PAC-PH")
    # §6.1 working 2: 47 sunrises, 2026-11-10 ... 12-26, one label a day
    rows = cyc["sunrises"]
    assert len(rows) == 47
    first, last = D1_FIRST_LAST[definition]
    near(rows[0]["jdUt"], "2026-11-10 " + first, IST, DERIVED_TOL, "first sunrise")
    near(rows[-1]["jdUt"], "2026-12-26 " + last, IST, DERIVED_TOL, "last sunrise")
    first_jdn = swe.julday(2026, 11, 10, 12.0)
    assert [r["date"] for r in rows] == [pp.gregorian(int(first_jdn) + i) for i in range(47)]


@pytest.mark.parametrize("definition", DEFINITIONS)
def test_d1_kshaya_vriddhi(definition):
    cyc = d1(definition)
    exp = D1_FLAGS[definition]
    assert flagged(cyc) == {key: flag for key, (flag, _srs) in exp.items()}
    for (limb, index), (_flag, srs) in exp.items():
        e = element(cyc, limb, index)
        start, end = D1_SPANS[(limb, index)]
        near(e["start"], start, IST, DERIVED_TOL, "%s %d start" % (limb, index))
        near(e["end"], end, IST, DERIVED_TOL, "%s %d end" % (limb, index))
        assert len(e["sunrises"]) == len(srs), (limb, index, e["sunrises"])
        for got, text in zip(e["sunrises"], srs):
            near(got, text, IST, DERIVED_TOL, "%s %d sunrise" % (limb, index))
    if definition == H:  # Amāvāsyā holds one sunrise: neither kṣaya nor vṛddhi
        e = element(cyc, "tithi", 29)
        assert len(e["sunrises"]) == 1 and not e["kshaya"] and not e["vriddhi"]
        near(e["sunrises"][0], "2026-12-08 06:22:52.50", IST, DERIVED_TOL, "Amāvāsyā sunrise")


@pytest.mark.parametrize("definition", DEFINITIONS)
def test_d1_sunrise_fields(definition):
    cyc = d1(definition)
    for (local, jd, elong, moon_lon, yoga_sum, udaya, nb), date in zip(D1_FIELDS[definition],
                                                                        ("2026-12-08", "2026-12-09")):
        r = sunrise_on(cyc, date)
        near(r["jdUt"], local, IST, DERIVED_TOL, "sunrise " + date)
        assert abs(r["jdUt"] - jd) <= DERIVED_TOL
        assert abs(r["elong"] - elong) <= ANGLE_TOL, (date, r["elong"])
        assert abs(r["moonLon"] - moon_lon) <= ANGLE_TOL, (date, r["moonLon"])
        assert abs(r["yogaSum"] - yoga_sum) <= ANGLE_TOL, (date, r["yogaSum"])
        assert (r["udaya"]["tithi"], r["udaya"]["nakshatra"], r["udaya"]["yoga"]) == udaya, date
        assert r["nearBoundary"] == nb, (date, r["nearBoundary"])
    gap = (sunrise_on(cyc, "2026-12-09")["jdUt"] - cyc["newMoons"][1]) * 86400
    assert abs(gap - D1_GAPS[definition]) <= 0.06, gap


def test_d1_records_do_not_depend_on_the_sunrise_settings():
    """IR-PA §2.8 I7: definition, P, T and useElevation leave the records unchanged, bit for bit."""
    base = d1(H)
    variants = [d1(D), d1(U),
                pc.panchanga_cycle(D1_JD, CHENNAI[0], CHENNAI[1], 6.0,
                                   settings(U, **{"core.sunrise.useElevation": True, "core.sunrise.pressureHPa": 900,
                                                  "core.sunrise.temperatureC": 30}), 0)]
    for v in variants:
        for limb in pc.LIMBS:
            assert [(e["start"], e["end"]) for e in v[limb]["elements"]] == \
                   [(e["start"], e["end"]) for e in base[limb]["elements"]], limb
            assert (v[limb]["start"], v[limb]["end"]) == (base[limb]["start"], base[limb]["end"])


@pytest.mark.parametrize("definition", DEFINITIONS)
def test_d1_identities(definition):
    """IR-PA §2.8 I1, I5, I6 on D1."""
    cyc = d1(definition)
    jd = cyc["jdUt"]
    for limb, n in (("tithi", 30), ("nakshatra", 27), ("yoga", 27)):
        rec = cyc[limb]
        els = rec["elements"]
        assert [e["index"] for e in els] == list(range(n))
        assert els[0]["start"] == rec["start"] and els[-1]["end"] == rec["end"]
        assert all(els[i]["end"] == els[i + 1]["start"] for i in range(n - 1))
        assert rec["start"] <= jd < rec["end"]
    # I5: each new moon is panchanga §11's transitionAfter(E, 0) within 10 ms
    with p.basis(p.cal_settings(pp.settings())):
        assert abs(p.transition_after(p.f_elong, 0.0, cyc["newMoons"][0] - 1) - cyc["newMoons"][0]) * 86400 <= 0.01
        assert abs(p.transition_after(p.f_elong, 0.0, jd) - cyc["newMoons"][1]) * 86400 <= 0.01
    # I6
    listed = [r["jdUt"] for r in cyc["sunrises"]]
    assert all(a < b for a, b in zip(listed, listed[1:]))
    for limb in pc.LIMBS:
        for e in cyc[limb]["elements"]:
            assert all(r in listed for r in e["sunrises"])


@pytest.mark.parametrize("definition", (D, U))
def test_d1_day_records(definition):
    """IR-PA §2.8 I2-I4 against the oracle's own day record (panchanga_periods.day_record, PS §16.1): the udaya
    element's span within 1 s, kṣaya entries matched, the vṛddhi tag of an element's first sunrise, the udaya indices,
    and the `:sunrise` entries of the four elements that the day record checks (PS §9.4)."""
    cyc = d1(definition)
    s = settings(definition)
    sky = pp.SunSky(CHENNAI[0], CHENNAI[1], 0.0, 0, s)
    kshaya_in_days = set()
    first_vriddhi = {}
    for r in cyc["sunrises"]:
        y, m, dd = (int(v) for v in r["date"].split("-"))
        rec = pp.day_record(y, m, dd, CHENNAI[0], CHENNAI[1], s=s, sky=sky)
        assert rec["sun"]["sunrise"] == r["jdUt"], r["date"]
        assert rec["udaya"] == r["udaya"], r["date"]
        for limb in pc.LIMBS:
            span = cyc[limb]
            e = element(cyc, limb, r["udaya"][limb])
            if r["jdUt"] in e["sunrises"]:  # skip a listed sunrise that lies outside this limb's record
                assert abs(rec[limb][0]["start"] - e["start"]) <= DERIVED_TOL, (r["date"], limb)
                assert abs(rec[limb][0]["end"] - e["end"]) <= DERIVED_TOL, (r["date"], limb)
            for entry in rec[limb]:
                if entry["kshaya"] and span["start"] - DERIVED_TOL <= entry["start"] < span["end"]:
                    k = element(cyc, limb, entry["index"])
                    assert abs(entry["start"] - k["start"]) <= DERIVED_TOL
                    assert abs(entry["end"] - k["end"]) <= DERIVED_TOL
                    kshaya_in_days.add((limb, entry["index"]))
            first_vriddhi.setdefault((limb, r["udaya"][limb], r["jdUt"]), rec["vriddhi"][limb])
        assert [x + ":sunrise" for x in rec["flags"]["nearBoundary"]] == \
               [x for x in r["nearBoundary"] if x.split(":")[0] in ("tithi", "nakshatra", "yoga", "karana")]
    for limb in pc.LIMBS:
        for e in cyc[limb]["elements"]:
            if e["sunrises"]:
                assert e["vriddhi"] == first_vriddhi[(limb, e["index"], e["sunrises"][0])], (limb, e["index"])
            if cyc["sunrises"][0]["jdUt"] <= e["start"] and e["end"] <= cyc["sunrises"][-1]["jdUt"]:
                assert e["kshaya"] == ((limb, e["index"]) in kshaya_in_days), (limb, e["index"])


@pytest.mark.parametrize("thr", (60, 3600))
def test_near_boundary_shortcut_is_exact(thr):
    """IR-PA §2.4: the allowed shortcut gives the list of the two root searches (D1's sunrises, all three
    definitions)."""
    s = pp.settings()
    seen = 0
    with p.basis(p.cal_settings(s)):
        for definition in DEFINITIONS:
            for r in d1(definition)["sunrises"]:
                ls, lm = p.sun_moon(r["jdUt"])
                fast = pc.near_boundary(r["jdUt"], ls, lm, thr)
                assert fast == pc.near_boundary(r["jdUt"], ls, lm, thr, shortcut=False), r["date"]
                seen += len(fast)
    assert seen > 0


def test_near_boundary_threshold_zero():
    """IR-PA §5: thr = 0 gives nearBoundary = [] for every sunrise."""
    cyc = pc.panchanga_cycle(D1_JD, CHENNAI[0], CHENNAI[1], 0.0, settings(D, **{"panchanga.nearBoundarySeconds": 0}),
                             0)
    assert all(r["nearBoundary"] == [] for r in cyc["sunrises"])
    assert sunrise_on(d1(D), "2026-12-09")["nearBoundary"] == ["tithi:sunrise", "karana:sunrise"]


# ------------------------------------------------------------------------------------------------ X1-X5: Chennai

def test_x1_chennai_2026_12_08_09():
    """X1, DRIK-DP3 Chennai 2026-12-08 and 12-09 (upperLimbRefracted, Lahiri)."""
    cyc = d1(U)
    near(sunrise_on(cyc, "2026-12-08")["jdUt"], "2026-12-08 06:19", IST, DRIK_SUNRISE, "sunrise 12-08")
    near(sunrise_on(cyc, "2026-12-09")["jdUt"], "2026-12-09 06:20", IST, DRIK_SUNRISE, "sunrise 12-09")
    ama = element(cyc, "tithi", 29)  # "Amavasya upto Full Night"; "Amavasya upto 06:21 AM"
    assert ama["vriddhi"] and ama["sunrises"] == [sunrise_on(cyc, d)["jdUt"] for d in ("2026-12-08", "2026-12-09")]
    near(ama["end"], "2026-12-09 06:21", IST, DRIK_TITHI, "Amavasya end")
    near(element(cyc, "nakshatra", 16)["end"], "2026-12-08 18:16", IST, DRIK_NAKSHATRA, "Anuradha end")
    near(element(cyc, "nakshatra", 17)["end"], "2026-12-09 21:00", IST, DRIK_NAKSHATRA, "Jyeshtha end")
    near(element(cyc, "yoga", 6)["end"], "2026-12-08 08:07", IST, DRIK_YOGA, "Sukarma end")
    near(element(cyc, "yoga", 7)["end"], "2026-12-09 08:40", IST, DRIK_YOGA, "Dhriti end")
    # "Nagava upto 06:21 AM": karaṇa 59 (Naga, PS §6 spelling variant Nagava) ends with tithi 29, at the new moon
    assert cyc["karana"]["names"][59] == "Naga"
    near(cyc["newMoons"][1], "2026-12-09 06:21", IST, DRIK_TITHI, "Nagava end")
    for date, udaya in (("2026-12-08", (29, 16, 6)), ("2026-12-09", (29, 17, 7))):
        u = sunrise_on(cyc, date)["udaya"]
        assert (u["tithi"], u["nakshatra"], u["yoga"]) == udaya, date


def _day_sequence(first_date, first_index, n_days, count, repeats=(), skips=()):
    """{date: index} for n_days consecutive dates from first_date: one step a day, except that a date in `repeats`
    keeps the previous index and a date in `skips` advances by two (indices mod count)."""
    out = {}
    jdn = int(swe.julday(*(int(v) for v in first_date.split("-")), 12.0))
    idx = first_index
    for i in range(n_days):
        date = pp.gregorian(jdn + i)
        if i:
            idx = (idx + (0 if date in repeats else 2 if date in skips else 1)) % count
        out[date] = idx
    return out


def test_x2_chennai_tithi_month_pages():
    """X2, DRIK-MP Chennai 2026-11 and 2026-12: the sunrise tithi of every day from Nov 10 (Pratipada) to Dec 9."""
    exp = _day_sequence("2026-11-10", 0, 30, 30, repeats=("2026-11-19", "2026-12-09"),
                        skips=("2026-11-22", "2026-11-29"))
    # the printed anchors: Navami (8) Nov 18, 19; Ekadashi (10) Nov 21; Trayodashi (12) Nov 22; Chaturthi (18) Nov 28;
    # Shashthi (20) Nov 29; Amavasya (29) Dec 8, 9
    assert [exp[d] for d in ("2026-11-18", "2026-11-19", "2026-11-21", "2026-11-22", "2026-11-28", "2026-11-29",
                             "2026-12-08", "2026-12-09")] == [8, 8, 10, 12, 18, 20, 29, 29]
    cyc = d1(U)
    got = {r["date"]: r["udaya"]["tithi"] for r in cyc["sunrises"] if r["date"] in exp}
    assert got == exp
    assert {i for (limb, i), f in flagged(cyc).items() if limb == "tithi" and f == "vriddhi"} == {8, 29}
    assert {i for (limb, i), f in flagged(cyc).items() if limb == "tithi" and f == "kshaya"} == {11, 19}


def test_x3_chennai_tithi_day_pages():
    """X3, DRIK-DP3 Chennai 2026-11-18, 11-21, 11-28."""
    cyc = d1(U)
    near(sunrise_on(cyc, "2026-11-18")["jdUt"], "2026-11-18 06:09", IST, DRIK_SUNRISE, "sunrise 11-18")
    navami = element(cyc, "tithi", 8)  # "Navami upto Full Night"
    assert navami["vriddhi"] and navami["sunrises"][0] == sunrise_on(cyc, "2026-11-18")["jdUt"]
    near(sunrise_on(cyc, "2026-11-21")["jdUt"], "2026-11-21 06:10", IST, DRIK_SUNRISE, "sunrise 11-21")
    near(element(cyc, "tithi", 10)["end"], "2026-11-21 06:31", IST, DRIK_TITHI, "Ekadashi end")
    near(element(cyc, "tithi", 11)["end"], "2026-11-22 04:56", IST, DRIK_TITHI, "Dwadashi end")
    assert element(cyc, "tithi", 11)["kshaya"]
    near(sunrise_on(cyc, "2026-11-28")["jdUt"], "2026-11-28 06:14", IST, DRIK_SUNRISE, "sunrise 11-28")
    near(element(cyc, "tithi", 18)["end"], "2026-11-28 06:39", IST, DRIK_TITHI, "Chaturthi end")
    near(element(cyc, "tithi", 19)["end"], "2026-11-29 03:56", IST, DRIK_TITHI, "Panchami end")
    assert element(cyc, "tithi", 19)["kshaya"]


def test_x4_chennai_nakshatra_month_pages():
    """X4, DRIK-MP Chennai: the sunrise nakṣatra from Nov 22 (Ashwini) to Dec 19 (Revati), Shravana on Dec 13 and 14,
    no skip; DRIK-DP3 2026-12-13."""
    exp = _day_sequence("2026-11-22", 0, 28, 27, repeats=("2026-12-14",))
    assert exp["2026-12-12"] == 20 and exp["2026-12-13"] == exp["2026-12-14"] == 21 and exp["2026-12-19"] == 26
    cyc = d1(U)
    got = {r["date"]: r["udaya"]["nakshatra"] for r in cyc["sunrises"] if r["date"] in exp}
    assert got == exp
    near(element(cyc, "nakshatra", 20)["end"], "2026-12-13 06:12", IST, DRIK_NAKSHATRA, "U Ashadha 30:12+")
    near(element(cyc, "nakshatra", 21)["end"], "2026-12-14 09:12", IST, DRIK_NAKSHATRA, "Shravana 09:12")
    near(element(cyc, "nakshatra", 26)["end"], "2026-12-19 15:58", IST, DRIK_NAKSHATRA, "Revati 15:58")
    near(cyc["nakshatra"]["end"], "2026-12-19 15:58", IST, DRIK_NAKSHATRA, "cycle end")
    near(sunrise_on(cyc, "2026-12-13")["jdUt"], "2026-12-13 06:22", IST, DRIK_SUNRISE, "sunrise 12-13")
    shravana = element(cyc, "nakshatra", 21)  # "Shravana upto Full Night"
    assert shravana["vriddhi"] and shravana["sunrises"][0] == sunrise_on(cyc, "2026-12-13")["jdUt"]
    assert {i for (limb, i), f in flagged(cyc).items() if limb == "nakshatra"} == {21}


def test_x5_chennai_yoga_kshaya():
    """X5, DRIK-DP3 Chennai 2026-12-20 and 2026-12-25."""
    cyc = d1(U)
    near(sunrise_on(cyc, "2026-12-20")["jdUt"], "2026-12-20 06:26", IST, DRIK_SUNRISE, "sunrise 12-20")
    near(element(cyc, "yoga", 18)["end"], "2026-12-20 08:10", IST, DRIK_YOGA, "Parigha end")
    near(element(cyc, "yoga", 19)["end"], "2026-12-21 05:07", IST, DRIK_YOGA, "Shiva end")
    near(sunrise_on(cyc, "2026-12-25")["jdUt"], "2026-12-25 06:28", IST, DRIK_SUNRISE, "sunrise 12-25")
    near(element(cyc, "yoga", 24)["end"], "2026-12-25 08:28", IST, DRIK_YOGA, "Brahma end")
    near(element(cyc, "yoga", 25)["end"], "2026-12-26 04:16", IST, DRIK_YOGA, "Indra end")
    assert element(cyc, "yoga", 19)["kshaya"] and element(cyc, "yoga", 25)["kshaya"]


# ------------------------------------------------------------------------------------------------ X6-X11

# Each row: id, place, offset, instant inside the element, (limb, index), derived span, flag, the derived counted
# sunrises under U and H (civil time), Drik sunrises [(date, minute)], Drik (start, end) (civil minute; the start is
# the previous element's printed end, None when the page prints none), PA5 day.
X_ROWS = [
    ("X6", DELHI, IST, "2025-08-02 12:00", ("yoga", 23), ("2025-08-02 05:30:14.67", "2025-08-03 06:24:21.80"),
     {U: ("vriddhi", ["2025-08-02 05:43:10.96", "2025-08-03 05:43:44.80"]),
      H: ("vriddhi", ["2025-08-02 05:47:10.55", "2025-08-03 05:47:43.94"])},
     [("2025-08-02", "05:43"), ("2025-08-03", "05:44")], (None, "2025-08-03 06:24"), "2025-08-02"),
    ("X8", DELHI, IST, "2026-04-20 12:00", ("tithi", 3), ("2026-04-20 07:28:00.83", "2026-04-21 04:15:21.46"),
     {U: ("kshaya", []), H: ("kshaya", [])},
     [("2026-04-20", "05:51")], ("2026-04-20 07:27", "2026-04-21 04:14"), None),
    ("X9", DELHI, IST, "2025-12-06 12:00", ("nakshatra", 5), ("2025-12-06 08:48:47.67", "2025-12-07 06:13:35.04"),
     {U: ("kshaya", []), H: ("kshaya", [])},
     [("2025-12-06", "07:00"), ("2025-12-07", "07:01")], ("2025-12-06 08:48", "2025-12-07 06:13"), None),
    ("X10", LONDON, GMT, "2025-12-16 12:00", ("yoga", 6), ("2025-12-16 07:53:05.02", "2025-12-17 08:46:42.28"),
     {U: ("vriddhi", ["2025-12-16 08:00:40.18", "2025-12-17 08:01:25.10"]),
      H: ("vriddhi", ["2025-12-16 08:07:30.44", "2025-12-17 08:08:15.77"])},
     [("2025-12-16", "08:01"), ("2025-12-17", "08:01")], (None, "2025-12-17 08:47"), "2025-12-16"),
    ("X11", LONDON, BST, "2026-06-04 12:00", ("yoga", 24), ("2026-06-04 04:33:00.86", "2026-06-05 05:12:39.89"),
     {U: ("vriddhi", ["2026-06-04 04:46:58.58", "2026-06-05 04:46:20.85"]),
      H: ("vriddhi", ["2026-06-04 04:53:42.30", "2026-06-05 04:53:05.79"])},
     [("2026-06-04", "04:47"), ("2026-06-05", "04:46")], (None, "2026-06-05 05:13"), "2026-06-04"),
]
# X8, X9: the derived sunrises around the kṣaya element (IR-PA §6.2), which counts none
X_KSHAYA_SUNRISES = {
    "X8": {U: ["2026-04-20 05:50:50.11", "2026-04-21 05:49:50.41"], H: ["2026-04-20 05:54:41.19",
                                                                       "2026-04-21 05:53:41.84"]},
    "X9": {U: ["2025-12-06 07:00:08.13", "2025-12-07 07:00:51.52"], H: ["2025-12-06 07:04:19.32",
                                                                       "2025-12-07 07:05:03.00"]},
}


@pytest.mark.parametrize("row", X_ROWS, ids=[r[0] for r in X_ROWS])
@pytest.mark.parametrize("definition", (U, H))
def test_x_rows(row, definition):
    xid, place, off, instant, (limb, index), (start, end), flags, drik_sunrises, drik_span, pa5_date = row
    cyc = cycle_at(place, instant, off, definition)
    e = element(cyc, limb, index)
    near(e["start"], start, off, DERIVED_TOL, xid + " start")
    near(e["end"], end, off, DERIVED_TOL, xid + " end")
    flag, srs = flags[definition]
    assert e[flag] and not e["kshaya" if flag == "vriddhi" else "vriddhi"], (xid, e)
    assert len(e["sunrises"]) == len(srs)
    for got, text in zip(e["sunrises"], srs):
        near(got, text, off, DERIVED_TOL, xid + " counted sunrise")
    for text in X_KSHAYA_SUNRISES.get(xid, {}).get(definition, []):
        r = sunrise_on(cyc, text.split()[0])
        near(r["jdUt"], text, off, DERIVED_TOL, xid + " sunrise")
        assert r["udaya"][limb] != index
    if definition == U:  # Drik is read only under the upper-limb refracted sunrise (R-J)
        for date, minute in drik_sunrises:
            near(sunrise_on(cyc, date)["jdUt"], date + " " + minute, off, DRIK_SUNRISE, xid + " Drik sunrise")
        tol = {"tithi": DRIK_TITHI, "nakshatra": DRIK_NAKSHATRA, "yoga": DRIK_YOGA}[limb]
        if drik_span[0] is not None:
            near(e["start"], drik_span[0], off, tol, xid + " Drik start")
        near(e["end"], drik_span[1], off, tol, xid + " Drik end")
    if pa5_date is not None:  # PA5: yogaVriddhi on the element's first day, from the oracle's day_panchanga
        y, m, dd = (int(v) for v in pa5_date.split("-"))
        assert p.day_panchanga(y, m, dd, place[0], place[1], definition)["yoga_vriddhi"] is True
        assert sunrise_on(cyc, pa5_date)["jdUt"] == e["sunrises"][0]


def test_x7_convention_divergence():
    """X7, DRIK-DP3 New Delhi 2025-11-15 and 11-16 (R-J): under U Viṣkambha holds both sunrises (Drik: "Vishkambha upto
    Full Night"); under H it holds one, and the vṛddhi moves to Prīti on 11-16."""
    u = cycle_at(DELHI, "2025-11-15 12:00", IST, U)
    near(sunrise_on(u, "2025-11-15")["jdUt"], "2025-11-15 06:44", IST, DRIK_SUNRISE, "Drik sunrise 11-15")
    near(sunrise_on(u, "2025-11-16")["jdUt"], "2025-11-16 06:45", IST, DRIK_SUNRISE, "Drik sunrise 11-16")
    vis = element(u, "yoga", 0)
    near(vis["start"], "2025-11-15 06:25:42.10", IST, DERIVED_TOL, "Viṣkambha start")
    near(vis["end"], "2025-11-16 06:46:21.39", IST, DERIVED_TOL, "Viṣkambha end")
    near(vis["end"], "2025-11-16 06:47", IST, DRIK_YOGA, "Drik Vishkambha end")
    assert vis["vriddhi"] and len(vis["sunrises"]) == 2
    near(vis["sunrises"][0], "2025-11-15 06:43:43.68", IST, DERIVED_TOL, "U sunrise 11-15")
    near(vis["sunrises"][1], "2025-11-16 06:44:31.13", IST, DERIVED_TOL, "U sunrise 11-16")
    assert abs((vis["end"] - vis["sunrises"][1]) * 1440 - 1.8) < 0.05  # margin 1.8 min
    assert not element(u, "yoga", 1)["vriddhi"]
    assert p.day_panchanga(2025, 11, 15, *DELHI, U)["yoga_vriddhi"] is True
    h = cycle_at(DELHI, "2025-11-15 12:00", IST, H)
    for date, text in (("2025-11-15", "06:47:45.94"), ("2025-11-16", "06:48:33.88"), ("2025-11-17", "06:49:21.99")):
        near(sunrise_on(h, date)["jdUt"], date + " " + text, IST, DERIVED_TOL, "H sunrise " + date)
    vis_h = element(h, "yoga", 0)
    assert len(vis_h["sunrises"]) == 1 and not vis_h["vriddhi"] and not vis_h["kshaya"]
    priti = element(h, "yoga", 1)
    near(priti["start"], "2025-11-16 06:46:21.39", IST, DERIVED_TOL, "Prīti start")
    near(priti["end"], "2025-11-17 07:22:48.87", IST, DERIVED_TOL, "Prīti end")
    assert priti["vriddhi"] and priti["sunrises"][0] == sunrise_on(h, "2025-11-16")["jdUt"]
    assert abs((priti["sunrises"][0] - priti["start"]) * 1440 - 2.2) < 0.05  # margin 2.2 min
    assert p.day_panchanga(2025, 11, 15, *DELHI, H)["yoga_vriddhi"] is False
    assert p.day_panchanga(2025, 11, 16, *DELHI, H)["yoga_vriddhi"] is True


def test_x11_bst_date_label():
    """X11: the 06-04 sunrise (04:46:58 BST, 03:46:58 UT) is labelled 2026-06-04 (k = round((60 + 0.503)/1440) = 0)."""
    assert p.date_line_shift(BST, LONDON[1]) == 0
    cyc = cycle_at(LONDON, "2026-06-04 12:00", BST, U)
    near(sunrise_on(cyc, "2026-06-04")["jdUt"], "2026-06-04 04:46:58.58", BST, DERIVED_TOL, "06-04 sunrise")


def test_x12_karana_names():
    """X12, DRIK-DP 2024-10-31 and 11-01 (panchanga §6): Shakuni → 15:52, Chatushpada → 05:06, Nagava → 18:16. Under the
    default order names[57..59] are Shakuni, Chatushpada, Naga; karaṇa 57 ends with tithi 28 and karaṇa 59 with
    tithi 29 (each tithi holds karaṇas 2i and 2i + 1, PS §6)."""
    cyc = cycle_at(DELHI, "2024-10-31 12:00", IST, U)
    assert cyc["karana"]["names"][57:] == ["Shakuni", "Chatushpada", "Naga"]
    near(element(cyc, "tithi", 28)["end"], "2024-10-31 15:52", IST, DRIK_TITHI, "Shakuni end")
    near(element(cyc, "tithi", 29)["end"], "2024-11-01 18:16", IST, DRIK_TITHI, "Nagava end")


@pytest.mark.parametrize("definition", (U, H))
def test_panchanga_17_2_through_the_cycle(definition):
    """panchanga §17.2 / §17.4 read through the cycle record (IR-PA §6.2): New Delhi 2026-06-15, yoga Gaṇḍa kṣaya (Drik
    Shula → 08:56, Ganda → 06-16 04:39) and Śukla Pratipadā kṣaya; 2026-06-05, Śravaṇa "Full Night" (vṛddhi)."""
    cyc = cycle_at(DELHI, "2026-06-15 12:00", IST, definition)
    ganda = element(cyc, "yoga", 9)
    near(ganda["start"], "2026-06-15 08:55:46", IST, DERIVED_TOL, "Gaṇḍa start (panchanga §17.2)")
    near(ganda["end"], "2026-06-16 04:39:12", IST, DERIVED_TOL, "Gaṇḍa end (panchanga §17.2)")
    near(ganda["start"], "2026-06-15 08:56", IST, DRIK_YOGA, "Drik Shula end")
    near(ganda["end"], "2026-06-16 04:39", IST, DRIK_YOGA, "Drik Ganda end")
    assert ganda["kshaya"] and element(cyc, "tithi", 0)["kshaya"]
    cyc = cycle_at(DELHI, "2026-06-05 12:00", IST, definition)
    shravana = element(cyc, "nakshatra", 21)
    near(shravana["end"], "2026-06-06 06:03:34", IST, DERIVED_TOL, "Śravaṇa end (panchanga §17.2)")
    assert shravana["vriddhi"] and shravana["sunrises"][0] == sunrise_on(cyc, "2026-06-05")["jdUt"]


# ------------------------------------------------------------------------------------------------ PA5

def test_pa5_polar_and_missing_next_sunrise():
    """IR-PA §4, §9: no sunrise (Tromsø 2026-12-01) gives false; so does a sunrise without a next sunrise (Tromsø
    2026-11-22, the last before the polar night, D2)."""
    assert p.day_panchanga(2026, 12, 1, *TROMSO)["yoga_vriddhi"] is False
    sr0 = p.sunrise_on_civil_date(2026, 11, 22, *TROMSO)
    _ss0, sr1 = p.day_bounds(sr0, *TROMSO)
    assert sr0 is not None and sr1 is None
    assert p.yoga_vriddhi(sr0, sr1) is False


def test_pa5_equals_same_yoga_at_both_sunrises():
    """IR-PA §4: yogaVriddhi ⇔ the yoga at sr0 is the yoga at sr1 (up to the 10 ms root tolerance), New Delhi,
    2025-08-01 … 2025-08-31 and 2025-11-01 … 2025-11-30, both conventions."""
    hits = 0
    for definition in (U, H):
        for y, m, n in ((2025, 8, 31), (2025, 11, 30)):
            for dd in range(1, n + 1):
                sr0 = p.sunrise_on_civil_date(y, m, dd, *DELHI, definition)
                _ss0, sr1 = p.day_bounds(sr0, *DELHI, definition)
                v = p.yoga_vriddhi(sr0, sr1)
                assert v == (p.element_index_at("yoga", sr0) == p.element_index_at("yoga", sr1)), (y, m, dd)
                hits += v
    assert hits >= 3  # X6 (U, H), X7 (U 11-15, H 11-16)


# ------------------------------------------------------------------------------------------------ D2, D3: polar

def test_d2_tromso_windows():
    """IR-PA §6.3 working 1: the last sunrise before the polar night, the NONE windows, the next sunrise (CET)."""
    sky = pp.SunSky(TROMSO[0], TROMSO[1], 0.0, 0, pp.settings())
    n = int(swe.julday(2026, 11, 22, 12.0))
    near(sky.R(n), "2026-11-22 10:58:32.79", CET, DERIVED_TOL, "last sunrise")
    assert abs(sky.R(n) - 2461366.915657298) <= DERIVED_TOL
    assert all(sky.R(m) is None for m in range(n + 1, int(swe.julday(2027, 1, 18, 12.0)) + 1))
    m = int(swe.julday(2027, 1, 19, 12.0))
    near(sky.R(m), "2027-01-19 11:44:43.0", CET, DERIVED_TOL, "next sunrise")
    assert abs(sky.R(m) - 2461424.947720411) <= DERIVED_TOL


def test_d2_tromso_before_the_polar_night():
    """IR-PA §6.3 working 2, jdUt = 2461357.0 (2026-11-12 13:00 CET)."""
    cyc = pc.panchanga_cycle(2461357.0, TROMSO[0], TROMSO[1], 0.0, settings(H), 0)
    t = cyc["tithi"]
    near(t["start"], "2026-11-09 08:02:07.29", CET, DERIVED_TOL, "tithi start")
    near(t["end"], "2026-12-09 01:51:51.49", CET, DERIVED_TOL, "tithi end")
    assert t["classified"] is False and not any(e["kshaya"] or e["vriddhi"] for e in t["elements"])
    t0 = element(cyc, "tithi", 0)
    assert len(t0["sunrises"]) == 2
    near(t0["sunrises"][0], "2026-11-09 09:07:49.82", CET, DERIVED_TOL, "tithi 0 sunrise 1")
    near(t0["sunrises"][1], "2026-11-10 09:13:51.99", CET, DERIVED_TOL, "tithi 0 sunrise 2")
    assert all(element(cyc, "tithi", i)["sunrises"] == [] for i in range(13, 30))
    k = cyc["nakshatra"]
    near(k["start"], "2026-10-25 14:52:19.29", CET, DERIVED_TOL, "nakshatra start")
    near(k["end"], "2026-11-22 01:25:08.32", CET, DERIVED_TOL, "nakshatra end")
    assert k["classified"] is True
    assert {i: f for (limb, i), f in flagged(cyc).items() if limb == "nakshatra"} == {3: "kshaya", 17: "vriddhi"}
    rohini, jyeshtha = element(cyc, "nakshatra", 3), element(cyc, "nakshatra", 17)
    near(rohini["start"], "2026-10-28 08:56:16.78", CET, DERIVED_TOL, "Rohiṇī start")
    near(rohini["end"], "2026-10-29 06:41:45.46", CET, DERIVED_TOL, "Rohiṇī end")
    near(jyeshtha["start"], "2026-11-11 07:08:23.90", CET, DERIVED_TOL, "Jyeṣṭhā start")
    near(jyeshtha["end"], "2026-11-12 09:49:16.34", CET, DERIVED_TOL, "Jyeṣṭhā end")
    near(jyeshtha["sunrises"][0], "2026-11-11 09:20:04.12", CET, DERIVED_TOL, "Jyeṣṭhā sunrise 1")
    near(jyeshtha["sunrises"][1], "2026-11-12 09:26:27.52", CET, DERIVED_TOL, "Jyeṣṭhā sunrise 2")
    y = cyc["yoga"]
    near(y["start"], "2026-11-06 00:39:45.57", CET, DERIVED_TOL, "yoga start")
    near(y["end"], "2026-12-01 07:45:14.50", CET, DERIVED_TOL, "yoga end")
    assert y["classified"] is False
    assert cyc["polarUndefined"] is True
    rows = cyc["sunrises"]
    assert len(rows) == 28
    near(rows[0]["jdUt"], "2026-10-26 07:54:32.41", CET, DERIVED_TOL, "first sunrise")
    near(rows[-1]["jdUt"], "2026-11-22 10:58:32.79", CET, DERIVED_TOL, "last sunrise")
    assert rows[-1]["nearBoundary"] == []


def test_d2_tromso_in_the_polar_night():
    """IR-PA §6.3 working 3, jdUt = 2461394.9583333 (2026-12-20 12:00 CET)."""
    cyc = pc.panchanga_cycle(2461394.9583333, TROMSO[0], TROMSO[1], 0.0, settings(H), 0)
    for limb, start, end in (("tithi", "2026-12-09 01:51:51.49", "2027-01-07 21:24:23.61"),
                             ("nakshatra", "2026-12-19 11:28:14.38", "2027-01-15 19:21:18.21"),
                             ("yoga", "2026-12-01 07:45:14.50", "2026-12-26 19:52:35.50")):
        near(cyc[limb]["start"], start, CET, DERIVED_TOL, limb + " start")
        near(cyc[limb]["end"], end, CET, DERIVED_TOL, limb + " end")
        assert cyc[limb]["classified"] is False
        assert all(e["sunrises"] == [] and not e["kshaya"] and not e["vriddhi"] for e in cyc[limb]["elements"])
    assert cyc["sunrises"] == [] and cyc["polarUndefined"] is True


@pytest.mark.parametrize("lat", (90.0, -90.0))
def test_d3_poles(lat):
    """IR-PA §6.4: at the poles every R(n) of the cycle's windows is NONE; a pole has one sunrise a year, at its spring
    equinox (§5). The records equal D1's (they do not depend on the place)."""
    cyc = pc.panchanga_cycle(D1_JD, lat, 0.0, 0.0, settings(H), 0)
    base = d1(H)
    for limb, start, end in (("tithi", "2026-11-09 07:02:07.29", "2026-12-09 00:51:51.49"),
                             ("nakshatra", "2026-11-22 00:25:08.32", "2026-12-19 10:28:14.38"),
                             ("yoga", "2026-12-01 06:45:14.50", "2026-12-26 18:52:35.50")):
        near(cyc[limb]["start"], start, GMT, DERIVED_TOL, limb + " start")
        near(cyc[limb]["end"], end, GMT, DERIVED_TOL, limb + " end")
        assert [(e["start"], e["end"]) for e in cyc[limb]["elements"]] == \
               [(e["start"], e["end"]) for e in base[limb]["elements"]]
        assert cyc[limb]["classified"] is False
    assert cyc["sunrises"] == [] and cyc["polarUndefined"] is True


@pytest.mark.parametrize("lat, instant", ((90.0, "2026-03-20 14:45:57.75"), (-90.0, "2026-09-23 00:05:13.53")))
def test_d3_poles_at_their_spring_equinox(lat, instant):
    """IR-PA §5 (derived, hinduGeometric, longitude 0): a cycle holding the pole's spring-equinox window lists its one
    sunrise, the only one of the 400 windows around it, and all three records are still unclassified."""
    cyc = pc.panchanga_cycle(at(instant, GMT), lat, 0.0, 0.0, settings(H), 0)
    rows = cyc["sunrises"]
    assert len(rows) == 1 and rows[0]["date"] == instant.split()[0] and rows[0]["nearBoundary"] == []
    near(rows[0]["jdUt"], instant, GMT, DERIVED_TOL, "equinox sunrise")
    assert all(cyc[limb]["classified"] is False for limb in pc.LIMBS) and cyc["polarUndefined"] is True
    assert all(not e["kshaya"] and not e["vriddhi"] for limb in pc.LIMBS for e in cyc[limb]["elements"])
    sky = pp.SunSky(lat, 0.0, 0.0, 0, pp.settings())
    n = sky.w(rows[0]["jdUt"])
    assert [m for m in range(n - 200, n + 200) if sky.R(m) is not None] == [n]


# ------------------------------------------------------------------------------------------------ D5: kind (b)

D5_JD = at("2031-05-24 12:00", KRAT)  # IR-PA §6.6
E5_VD_15 = 2463010.2549757  # test/fixtures/external/E5.json E5-VD-15 (JPL Horizons, geocentric): 2031-05-23 18:07:09.9 UT
E5_TOL = 10 * SEC  # the vector's tolerance for instants


@functools.lru_cache(maxsize=None)
def d5():
    return pc.panchanga_cycle(D5_JD, NORILSK[0], NORILSK[1], 0.0, settings(H), p.date_line_shift(KRAT, NORILSK[1]))


def test_d5_norilsk_sunrise_before_local_mean_midnight():
    """IR-PA §6.6 (§5, AC §6.4.1 kind (b)): the sunrise of window 2031-05-24 rises at 01:07 KRAT, 4.7 s before the
    local mean midnight that starts 05-24. The cycle lists it labelled 2031-05-24, the day it starts, as its last
    sunrise (the midnight sun follows), with nearBoundary []. The day record of 05-24 has no sunrise; that of 05-23 has
    the previous listed sunrise as sr0 and this one as sr1."""
    assert p.date_line_shift(KRAT, NORILSK[1]) == 0  # k = round((420 − 4·88.1893)/1440) = 0
    cyc = d5()
    rows = cyc["sunrises"]
    hits = [i for i, r in enumerate(rows) if abs(r["jdUt"] - E5_VD_15) <= E5_TOL]
    assert hits == [len(rows) - 1], [(r["date"], r["jdUt"]) for r in rows]
    last, prev = rows[-1], rows[-2]
    assert last["date"] == "2031-05-24" and last["nearBoundary"] == []
    assert prev["date"] == "2031-05-23"
    assert cyc["polarUndefined"] is True
    s = settings(H)
    sky = pp.SunSky(NORILSK[0], NORILSK[1], 0.0, 0, s)
    n = int(swe.julday(2031, 5, 24, 12.0))
    assert sky.R(n) == last["jdUt"] and sky.R(n + 1) is None
    assert last["jdUt"] < sky.jd0(2031, 5, 24)  # before the local mean midnight that starts 05-24
    c0 = at("2031-05-24 00:00", KRAT)  # the date on the KRAT clock: [c0, c0 + 1)
    day = pp.day_record(2031, 5, 24, NORILSK[0], NORILSK[1], s=s, sky=sky, clock=(c0, c0 + 1))
    assert day["sun"]["sunrise"] is None and day["flags"]["polarUndefined"] is True
    assert day["sunriseClock"]["clockSunrise"] == {"at": last["jdUt"], "kind": "beforeLocalMeanMidnight"}
    before = pp.day_record(2031, 5, 23, NORILSK[0], NORILSK[1], s=s, sky=sky)
    assert before["sun"]["sunrise"] == prev["jdUt"] and before["sun"]["nextSunrise"] == last["jdUt"]


# ------------------------------------------------------------------------------------------------ D4: PA4, refusal

@pytest.mark.parametrize("order", ("shakuniChatushpadaNaga", "suryaSiddhanta"))
def test_d4_karana_table(order):
    """IR-PA §6.5 (PA4, SS 2.67-2.69)."""
    t = pc.karana_table(order)
    assert t["fixedOrder"] == order and len(t["names"]) == len(t["vishti"]) == len(t["fixed"]) == 60
    assert t["names"][0] == "Kimstughna" and t["names"][1] == "Bava" and t["names"][8] == "Bava"
    assert t["names"][7] == "Vishti" and t["names"][56] == "Vishti"
    assert t["names"][57:] == (["Shakuni", "Chatushpada", "Naga"] if order == "shakuniChatushpadaNaga"
                               else ["Shakuni", "Naga", "Chatushpada"])
    assert t["names"][:57] == pc.karana_table("shakuniChatushpadaNaga")["names"][:57]
    assert [k for k in range(60) if t["vishti"][k]] == [7, 14, 21, 28, 35, 42, 49, 56]
    assert t["vishti"] == [pp.is_bhadra(k) for k in range(60)]  # isBhadra (panchanga §15.10)
    assert [k for k in range(60) if t["fixed"][k]] == [0, 57, 58, 59]
    # SS 2.68: each movable karaṇa occurs eight times a month
    movable = [n for k, n in enumerate(t["names"]) if not t["fixed"][k]]
    assert len(movable) == 56 and all(movable.count(n) == 8 for n in set(movable)) and len(set(movable)) == 7


def test_d4_refusal():
    """IR-PA §1, §6.5: 70 days of ephemeris on each side of jdUt; INVALID_INPUT within them, with the spec's message."""
    for jd in (p.JD_MIN_USABLE + 69.9, p.JD_MAX_USABLE - 69.9):
        with pytest.raises(pc.InvalidInput) as e:
            pc.panchanga_cycle(jd, *CHENNAI)
        assert str(e.value) == ("request.jdUt: the pañcāṅga cycle needs 70 days of ephemeris on each side of the "
                                "instant")
        assert pc.panchanga_cycle_ext({"jd_ut": jd, "lat": CHENNAI[0], "lon": CHENNAI[1], "alt": 0.0,
                                       "tz_offset_hours": IST}) is None
    for jd in (p.JD_MIN_USABLE + 70, p.JD_MAX_USABLE - 70):
        cyc = pc.panchanga_cycle(jd, *CHENNAI)
        assert cyc["polarUndefined"] is False and len(cyc["sunrises"]) >= 29  # the tithi record alone spans > 29 d


# ------------------------------------------------------------------------------------------------ the dump section

SECTION_KEYS = ["jd_ut", "places", "karana"]  # IR-PA §8 (the panchanga-cycle-ext row of ORACLE_EXT_SECTION_KEYS)
PLACE_KEYS = ["lat", "calendar_ayanamsa", "sunrise_definition", "polar_undefined", "new_moons", "tithi", "nakshatra",
              "yoga", "sunrises", "day"]
RECORD_KEYS = ["start_jd", "end_jd", "classified", "elements"]
ELEMENT_KEYS = ["index", "start_jd", "end_jd", "sunrises", "kshaya", "vriddhi"]
SUNRISE_KEYS = ["at_jd", "date", "elong", "moon_lon", "yoga_sum", "udaya", "near_boundary"]
KARANA_KEYS = ["fixed_order", "names", "vishti", "fixed"]

CASE_D1 = {"id": "R-J", "jd_ut": D1_JD, "lat": CHENNAI[0], "lon": CHENNAI[1], "alt": 6.0, "tz_offset_hours": IST}


def _ext(case, patch=None):
    c = dict(case)
    if patch:
        c["dump_settings"] = {"calc": patch}
    with dump_settings.case_scope(c):
        return pc.panchanga_cycle_ext(c)


def test_section_shape_and_values():
    """IR-PA §8: key order, P0 = the case, P1 at s·(64 + (|φ0| mod 8)) and 1000 m, the case's clock and day."""
    out = _ext(CASE_D1)
    assert list(out) == SECTION_KEYS and out["jd_ut"] == D1_JD
    assert list(out["karana"]) == KARANA_KEYS and out["karana"]["fixed_order"] == "shakuniChatushpadaNaga"
    assert len(out["places"]) == 2
    assert out["places"][0]["lat"] == CHENNAI[0] and out["places"][1]["lat"] == 64 + (CHENNAI[0] % 8)
    cyc = d1(H)
    p0 = out["places"][0]
    for pl in out["places"]:
        assert list(pl) == PLACE_KEYS
        assert pl["calendar_ayanamsa"] == "LAHIRI" and pl["sunrise_definition"] == H
        for limb in pc.LIMBS:
            assert list(pl[limb]) == RECORD_KEYS
            assert all(list(e) == ELEMENT_KEYS for e in pl[limb]["elements"])
        assert all(list(r) == SUNRISE_KEYS for r in pl["sunrises"])
        assert pl["new_moons"] == [{"at_jd": pl["tithi"]["start_jd"]}, {"at_jd": pl["tithi"]["end_jd"]}]
        assert pl["day"] == {"date": "2026-12-08", "yoga_vriddhi": False}
        for limb in pc.LIMBS:  # one set of records for both places (IR-PA §2.1)
            assert [(e["start_jd"], e["end_jd"]) for e in pl[limb]["elements"]] == \
                   [(e["start_jd"], e["end_jd"]) for e in p0[limb]["elements"]]
    assert p0["polar_undefined"] is False and out["places"][1]["polar_undefined"] is True
    assert [r["at_jd"] for r in p0["sunrises"]] == [r["jdUt"] for r in cyc["sunrises"]]
    assert [r["date"] for r in p0["sunrises"]] == [r["date"] for r in cyc["sunrises"]]
    assert [r["near_boundary"] for r in p0["sunrises"]] == [r["nearBoundary"] for r in cyc["sunrises"]]


def test_section_day_yoga_vriddhi():
    """IR-PA §8 "Day": PA5 on the case's civil date at P0 (X6: New Delhi 2025-08-02, both conventions)."""
    case = {"id": "X6", "jd_ut": at("2025-08-02 12:00", IST), "lat": DELHI[0], "lon": DELHI[1], "alt": 0.0,
            "tz_offset_hours": IST}
    for patch in (None, {"core": {"sunrise": {"definition": U}}}):
        day = _ext(case, patch)["places"][0]["day"]
        assert day == {"date": "2025-08-02", "yoga_vriddhi": True}, patch


def test_section_d5_label_and_day():
    """IR-PA §8 on D5's inputs (§6.6, Norilsk, UTC+7, the default hinduGeometric): the case's fixed offset labels the
    kind (b) sunrise 2031-05-24, as the entry does, and it is the last with near_boundary []; the case's day,
    2031-05-24, has no sunrise, so its yoga_vriddhi is false (§4)."""
    case = {"id": "D5", "jd_ut": D5_JD, "lat": NORILSK[0], "lon": NORILSK[1], "alt": 0.0, "tz_offset_hours": KRAT}
    p0 = _ext(case)["places"][0]
    assert p0["polar_undefined"] is True
    assert [(r["at_jd"], r["date"], r["near_boundary"]) for r in p0["sunrises"]] == \
           [(r["jdUt"], r["date"], r["nearBoundary"]) for r in d5()["sunrises"]]
    assert p0["sunrises"][-1]["date"] == "2031-05-24" and p0["sunrises"][-1]["near_boundary"] == []
    assert p0["day"] == {"date": "2031-05-24", "yoga_vriddhi": False}


def test_section_settings():
    """IR-PA §8 sweep leaves: the karaṇa order and the threshold change what they name; topocentric changes nothing;
    a leaf the section does not read is refused by dump.py (null), never computed with the default."""
    base = _ext(CASE_D1)
    ss = _ext(CASE_D1, {"panchanga": {"karana": {"fixedOrder": "suryaSiddhanta"}}})
    assert ss["karana"]["fixed_order"] == "suryaSiddhanta" and ss["karana"]["names"][57:] == ["Shakuni", "Naga",
                                                                                              "Chatushpada"]
    assert ss["places"] == base["places"]
    assert _ext(CASE_D1, {"core": {"positions": {"topocentric": True}}}) == base
    wide = _ext(CASE_D1, {"panchanga": {"nearBoundarySeconds": 3600}})
    assert sum(len(r["near_boundary"]) for r in wide["places"][0]["sunrises"]) > 0
    assert sum(len(r["near_boundary"]) for r in base["places"][0]["sunrises"]) == 0
    raman = _ext(CASE_D1, {"panchanga": {"calendarAyanamsa": "RAMAN"}})
    assert raman["places"][0]["calendar_ayanamsa"] == "RAMAN"
    assert raman["places"][0]["nakshatra"]["start_jd"] != base["places"][0]["nakshatra"]["start_jd"]
    externals = {"panchanga-cycle-ext": dump._resolve("panchanga-cycle-ext")}
    assert externals["panchanga-cycle-ext"][0] is pc.panchanga_cycle_ext
    case = dict(CASE_D1, delta_t=swe.deltat(D1_JD), dump_settings={"calc": {"panchanga": {"hora": {"system":
                                                                                                    "equal60"}}}})
    assert dump.dump_case(case, externals)["panchanga-cycle-ext"] is None


def test_section_tolerance():
    """IR-PA §8: the TOLERANCE hook."""
    head = ["panchanga-cycle-ext", "places", 0]
    assert pc.TOLERANCE(head + ["sunrises", 3, "elong"]) == (1e-6, True)
    assert pc.TOLERANCE(head + ["sunrises", 3, "moon_lon"]) == (1e-6, True)
    assert pc.TOLERANCE(head + ["sunrises", 3, "yoga_sum"]) == (1e-6, True)
    assert pc.TOLERANCE(head + ["tithi", "elements", 2, "sunrises", 0, "at_jd"]) == (1e-5, False)
    assert pc.TOLERANCE(head + ["new_moons", 1, "at_jd"]) == (1e-5, False)
    assert pc.TOLERANCE(head + ["lat"]) == (1e-9, False)
    assert pc.TOLERANCE(["panchanga-cycle-ext", "jd_ut"]) == (1e-9, False)


def test_dump_wiring():
    """The registered function computes the key for a plain case (IC §13), in its place in the key order."""
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    out = dump.dump_case(dict(CASE_D1, delta_t=swe.deltat(D1_JD)), externals)
    assert "error" not in out and list(out["panchanga-cycle-ext"]) == SECTION_KEYS
    assert list(out) == [k for k in dump.dump_registry.KEY_ORDER if k in out]
