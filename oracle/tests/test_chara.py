"""Spec test vectors for oracle/py/chara.py (docs/spec/dashas.md §6.4: C-01..C-12, CE-01..CE-14).

Run with pytest:
    python -I -m pytest oracle/tests/test_chara.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import swisseph as swe

import chara as c

SIGNS = c.SIGNS
SI = {n: i for i, n in enumerate(SIGNS)}
SID = 365.256363004
GREG = 365.2425


def sgn(seq):
    return [SIGNS[s] for s in seq]


def amitabh():
    jd = swe.julday(1942, 10, 11, 9.5, swe.GREG_CAL)  # V-17: 15:00 IST = 09:30 UT
    return jd, c.placements({"jd_ut": jd, "lat": 25.45, "lon": 81.85})


def lata():
    jd = swe.julday(1929, 9, 28, 22 + 44 / 60 + 59 / 3600 - 5.5, swe.GREG_CAL)  # C-12, read as UTC+5:30
    return jd, c.placements({"jd_ut": jd, "lat": 22.72, "lon": 75.86})


def build(spec, asc="Ar 0"):
    """Constructed placement: {'Ma': 'Ta 5', ...}; unspecified grahas go to spec['_park']."""
    park = spec.pop("_park", None)
    pl = {}
    for g in c.GRAHAS + ["As"]:
        v = spec.get(g, park if g != "As" else asc)
        if v is None:
            raise ValueError("no placement for %s" % g)
        s, deg = v.split()
        pl[g] = 30 * SI[s] + float(deg)
    return pl


def local_date(jd, offset_h=5.5):
    y, m, d, _h = swe.revjul(jd + offset_h / 24, swe.GREG_CAL)
    return "%04d-%02d-%02d" % (y, m, d)


def local_hm(jd, offset_h=5.5):
    y, m, d, h = swe.revjul(jd + offset_h / 24, swe.GREG_CAL)
    hh = int(h)
    mm = int((h - hh) * 60)
    return "%04d-%02d-%02d %02d:%02d" % (y, m, d, hh, mm)


# --------------------------------------------------------------------------- C-01 .. C-04


def test_C01_amitabh_years():
    jd, pl = amitabh()
    pos = {g: (SIGNS[c.sign_of(pl[g])], round(c.deg_in_sign(pl[g]), 1)) for g in pl}
    assert pos == {"As": ("Aq", 1.9), "Su": ("Vi", 24.4), "Mo": ("Li", 10.3), "Ma": ("Vi", 22.6),
                   "Me": ("Vi", 23.7), "Ju": ("Cn", 0.5), "Ve": ("Vi", 15.2), "Sa": ("Ta", 19.2),
                   "Ra": ("Le", 8.8), "Ke": ("Aq", 8.8)}, pos
    exp = {"Aq": 9, "Pi": 8, "Ar": 5, "Ta": 4, "Ge": 3, "Cn": 9, "Le": 11, "Vi": 12, "Li": 11, "Sc": 10,
           "Sg": 7, "Cp": 8}
    got = {SIGNS[s]: c.md_years(s, pl) for s in range(12)}
    assert got == exp, got
    assert sum(got.values()) == 97
    assert c.resolve_lord(SI["Aq"], pl) == "Sa" and c.resolve_lord(SI["Sc"], pl) == "Ma"


def test_C02_amitabh_order_and_dates():
    jd, pl = amitabh()
    md = c.chara_mds(jd, pl, year_length="gregorian")
    assert sgn([m[0] for m in md[:12]]) == "Aq Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp".split()
    exp = ["1942-10-11", "1951-10-11", "1959-10-11", "1964-10-10", "1968-10-10", "1971-10-11", "1980-10-10",
           "1991-10-11", "2003-10-11", "2014-10-11", "2024-10-10", "2031-10-11"]
    assert [local_date(m[3]) for m in md[:12]] == exp, [local_date(m[3]) for m in md[:12]]
    assert local_hm(md[11][4]) == "2039-10-11 03:32", local_hm(md[11][4])
    md = c.chara_mds(jd, pl)  # sidereal
    assert local_date(md[11][3]) == "2031-10-12"
    assert local_hm(md[11][4]) == "2039-10-12 11:48", local_hm(md[11][4])
    # ketuInSeedReverses = true reproduces the printed AIFAS order and dates (+-1 day, gregorian)
    md = c.chara_mds(jd, pl, year_length="gregorian", ketu_in_seed_reverses=True)
    assert sgn([m[0] for m in md[:12]]) == "Aq Cp Sg Sc Li Vi Le Cn Ge Ta Ar Pi".split()
    printed = [(1942, 10, 11), (1951, 10, 11), (1959, 10, 11), (1966, 10, 11), (1976, 10, 11), (1987, 10, 11),
               (1999, 10, 11), (2010, 10, 11), (2019, 10, 11), (2022, 10, 11), (2026, 10, 11), (2031, 10, 11)]
    for m, (y, mo, d) in zip(md[:12], printed):
        ref = swe.julday(y, mo, d, 12.0 - 5.5, swe.GREG_CAL)
        assert abs(m[3] - ref) <= 1.0, (SIGNS[m[0]], local_date(m[3]), (y, mo, d))
    assert abs(md[11][4] - swe.julday(2039, 10, 11, 6.5, swe.GREG_CAL)) <= 1.0


def test_C03_second_cycle():
    jd, pl = amitabh()
    md = c.chara_mds(jd, pl, max_age_years=200)  # full cycle 2 (limit beyond 144 y)
    c2 = {SIGNS[m[0]]: m[2] for m in md if m[1] == 2}
    assert c2 == {"Aq": 3, "Pi": 4, "Ar": 7, "Ta": 8, "Ge": 9, "Cn": 3, "Le": 1, "Vi": 0, "Li": 1, "Sc": 2,
                  "Sg": 5, "Cp": 4}, c2
    assert sum(c2.values()) == 47 and sum(m[2] for m in md if m[1] <= 2) == 144
    # §5.5 "Cycles 3, 4, ...": the two-cycle pattern repeats (cycle 3 = cycle-1 years) until §1.5 stops it at 200 y:
    # cycle 3 runs Aq 9 Pi 8 Ar 5 Ta 4 Ge 3 Cn 9 Le 11 Vi 12 (144 + 61 = 205 >= 200; Cn ends at 182 < 200).
    c3 = [(SIGNS[m[0]], m[2]) for m in md if m[1] == 3]
    assert c3 == [("Aq", 9), ("Pi", 8), ("Ar", 5), ("Ta", 4), ("Ge", 3), ("Cn", 9), ("Le", 11), ("Vi", 12)], c3
    assert sum(m[2] for m in md) == 205 and sum(m[2] for m in md[:-1]) < 200
    assert max(m[1] for m in md) == 3
    vi = [m for m in md if m[1] == 2 and SIGNS[m[0]] == "Vi"][0]
    assert vi[3] == vi[4]  # zeroLength
    # default horizon (120 y): cycle 2 stops after the period whose end >= birth + 120*yd
    md = c.chara_mds(jd, pl)
    assert md[-1][4] >= jd + 120 * SID and md[-2][4] < jd + 120 * SID
    assert sgn([m[0] for m in md[12:]]) == "Aq Pi Ar Ta Ge".split()
    # repeatSame
    md = c.chara_mds(jd, pl, second_cycle="repeatSame")
    assert [m[2] for m in md[12:]] == [m[2] for m in md[:len(md) - 12]]


def test_C04_bphs():
    jd, pl = amitabh()
    got = {SIGNS[s]: c.md_years(s, pl, "bphs") for s in range(12)}
    assert got == {"Aq": 9, "Pi": 9, "Ar": 5, "Ta": 3, "Ge": 4, "Cn": 9, "Le": 11, "Vi": 12, "Li": 10, "Sc": 10,
                   "Sg": 8, "Cp": 8}, got


def test_bphs_step5_counts_not_adjusted_years():
    # §5.3 bphs step 5 (E14 reconciliation): SA (debilitated in Ar) and RA both in Ar -> equal counts (Aq -> Ar
    # backward = 11) -> step 7 final tie -> SA: 11 - 1 - 1 = 9 (RA would give 10).  knrao: 1 companion each,
    # RA 20 deg > SA 11.3 deg -> RA, 10.
    pl = build({"Sa": "Ar 11.3", "Ra": "Ar 20", "Ke": "Li 20", "_park": "Li 10"}, asc="Ge 5")
    assert c.resolve_lord(10, pl, "bphs") == "Sa" and c.md_years(10, pl, "bphs") == 9
    assert c.resolve_lord(10, pl, "knrao") == "Ra" and c.md_years(10, pl, "knrao") == 10


# --------------------------------------------------------------------------- C-05 .. C-10


def test_C05_direction_table():
    exp = {"Ar": True, "Ta": False, "Ge": False, "Cn": False, "Le": True, "Vi": True, "Li": True, "Sc": False,
           "Sg": False, "Cp": False, "Aq": True, "Pi": True}
    assert {SIGNS[s]: c.forward_from(s) for s in range(12)} == exp


def test_C06_gemini_order():
    assert sgn(c.md_sequence(SI["Ge"])) == "Ge Ta Ar Pi Aq Cp Sg Sc Li Vi Le Cn".split()


def test_C07_to_C09_ad_order():
    assert sgn(c.ad_order(SI["Le"])) == "Vi Li Sc Sg Cp Aq Pi Ar Ta Ge Cn Le".split()
    assert sgn(c.ad_order(SI["Sc"])) == "Li Vi Le Cn Ge Ta Ar Pi Aq Cp Sg Sc".split()
    assert sgn(c.ad_order(SI["Ar"])) == "Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi Ar".split()
    assert sgn(c.ad_order(SI["Ta"])) == "Ar Pi Aq Cp Sg Sc Li Vi Le Cn Ge Ta".split()


def test_C10_durations():
    # MD 11 y -> AD 11 months; savana: AD of 330 d -> PD 27.5 d
    node = c._node(SI["Le"], 0.0, 11 * 360.0, 3)
    ads = node["sub"]
    assert len(ads) == 12 and ads[-1]["end_jd"] == 11 * 360.0 and ads[-1]["sign"] == SI["Le"]
    for a in ads:
        assert abs((a["end_jd"] - a["start_jd"]) - 330.0) < 1e-9
        assert len(a["sub"]) == 12
        for p in a["sub"]:
            assert abs((p["end_jd"] - p["start_jd"]) - 27.5) < 1e-9
        assert sgn([p["sign"] for p in a["sub"]]) == sgn(c.ad_order(a["sign"]))
    node = c._node(SI["Ar"], 0.0, 7 * 360.0, 2)
    assert all(abs((a["end_jd"] - a["start_jd"]) - 210.0) < 1e-9 for a in node["sub"])


def test_C11_bphs_example():
    # Reconstructed (inferred) chart; only Aq 8 and Ar 1 are binding (spec C-11)
    pl = build({"Ma": "Ta 10", "Mo": "Ge 10", "Ra": "Ge 12", "Su": "Cp 10", "Sa": "Le 10", "Me": "Aq 10",
                "Ve": "Aq 12", "Ju": "Aq 14", "Ke": "Sg 12"}, asc="Aq 10")
    assert sgn(c.md_sequence(SI["Aq"]))[:3] == ["Aq", "Pi", "Ar"]
    assert c.resolve_lord(SI["Aq"], pl, "bphs") == "Ra"
    assert c.md_years(SI["Aq"], pl, "bphs") == 8
    assert c.md_years(SI["Ar"], pl, "bphs") == 1


def test_C12_lata():
    jd, pl = lata()
    assert SIGNS[c.sign_of(pl["As"])] == "Ta" and abs(c.deg_in_sign(pl["As"]) - 29.74) < 0.01
    md = c.chara_mds(jd, pl)
    exp = [("Ta", 3), ("Ar", 6), ("Pi", 10), ("Aq", 10), ("Cp", 1), ("Sg", 5), ("Sc", 11), ("Li", 10), ("Vi", 12),
           ("Le", 11), ("Cn", 12), ("Ge", 3)]
    got = [(SIGNS[m[0]], m[2]) for m in md[:12]]
    assert got == exp, got
    assert c.resolve_lord(SI["Aq"], pl) == "Ra"


# --------------------------------------------------------------------------- CE-01 .. CE-14


def test_CE_edge_cases():
    rows = [
        # (id, dasha sign, placements, knrao, bphs)
        ("CE-01", "Ar", {"Ma": "Ar 10"}, 12, 12),
        ("CE-02", "Ar", {"Ma": "Pi 10"}, 11, 11),
        ("CE-03", "Ta", {"Ve": "Ge 10"}, 1, 1),
        ("CE-04", "Cn", {"Mo": "Ge 10"}, 1, 1),
        ("CE-05", "Cn", {"Mo": "Le 10"}, 11, 11),
        ("CE-06", "Sc", {"Ma": "Sc 10", "Ke": "Sc 20"}, 12, 12),
        ("CE-07", "Sc", {"Ke": "Sc 10", "Ma": "Ge 10"}, 7, 7),
        ("CE-08", "Aq", {"Sa": "Aq 10", "Ra": "Le 10"}, 6, 6),
        ("CE-09", "Vi", {"Me": "Vi 10"}, 12, 12),
        ("CE-10", "Pi", {"Ju": "Cn 10"}, 8, 9),
        ("CE-11", "Li", {"Ve": "Vi 10"}, 11, 10),
        ("CE-12", "Sg", {"Ju": "Cp 10"}, 1, 0),
        ("CE-13", "Sc", {"Ma": "Ta 5", "Ke": "Sg 20", "Ra": "Ge 20"}, 1, 1),
        ("CE-14", "Aq", {"Sa": "Ge 10", "Ju": "Ge 5", "Ra": "Cn 10", "Mo": "Cn 5", "Ve": "Cn 20"}, 7, None),
    ]
    for cid, sign, spec, kn, bp in rows:
        spec = dict(spec)
        spec["_park"] = "Li 15"  # unspecified grahas: a sign that no row's lord or co-lord occupies
        pl = build(spec)
        S = SI[sign]
        assert c.md_years(S, pl, "knrao") == kn, (cid, "knrao", c.md_years(S, pl, "knrao"))
        if bp is not None:
            assert c.md_years(S, pl, "bphs") == bp, (cid, "bphs", c.md_years(S, pl, "bphs"))
    # CE-13 decisions: knrao by degree (tie on 0 companions), bphs by modality (Sg dual > Ta fixed)
    pl = build({"Ma": "Ta 5", "Ke": "Sg 20", "Ra": "Ge 20", "_park": "Le 15"})
    assert c.resolve_lord(SI["Sc"], pl, "knrao") == "Ke" and c.resolve_lord(SI["Sc"], pl, "bphs") == "Ke"
    # CE-12 bphs: zero-length first cycle, 12 in the second
    pl = build({"Ju": "Cp 10", "_park": "Le 15"}, asc="Sg 1")
    md = c.chara_mds(2451545.0, pl, variant="bphs")
    sg = [m for m in md if m[0] == SI["Sg"]]
    assert sg[0][2] == 0 and sg[0][3] == sg[0][4] and sg[1][1] == 2 and sg[1][2] == 12


def test_tree_shape():
    jd, pl = amitabh()
    tree = c.chara_tree(jd, pl, levels=2)
    assert tree[0]["start_jd"] == jd
    for a, b in zip(tree, tree[1:]):
        assert a["end_jd"] == b["start_jd"]
    for md in tree:
        assert len(md["sub"]) == 12 and md["sub"][-1]["sign"] == md["sign"]
        assert md["sub"][0]["start_jd"] == md["start_jd"] and md["sub"][-1]["end_jd"] == md["end_jd"]
        for a, b in zip(md["sub"], md["sub"][1:]):
            assert a["end_jd"] == b["start_jd"]
