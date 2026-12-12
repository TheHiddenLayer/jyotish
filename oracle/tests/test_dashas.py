"""Spec test vectors for oracle/py/dashas.py (docs/spec/dashas.md §6).

Run with pytest:
    python -I -m pytest oracle/tests/test_dashas.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import swisseph as swe

import dashas as d

SID = 365.256363004
SEC = 1.0 / 86400
# Spec §6 tolerance for ephemeris-dependent dates: <= 1 s.  Values are printed to 0.01 s,
# so we also track the worst deviation and require it to be <= 0.02 s (print rounding).
DATE_TOL = 0.02 * SEC
MAX_DEV = [0.0]


def jd_of(s, offset_hours=0.0):
    """'YYYY-MM-DD hh:mm:ss.ss' (UT unless offset given) -> JD UT."""
    date, time = s.split()
    y, m, dd = (int(x) for x in date.split("-"))
    hh, mm, ss = time.split(":")
    h = int(hh) + int(mm) / 60 + float(ss) / 3600 - offset_hours
    return swe.julday(y, m, dd, h, swe.GREG_CAL)


def near_date(jd, s, tol=DATE_TOL):
    dev = abs(jd - jd_of(s))
    MAX_DEV[0] = max(MAX_DEV[0], dev)
    assert dev <= tol, "%s: got %r, deviation %.4f s" % (s, jd, dev * 86400)


def close(a, b, tol=1e-12):
    assert abs(a - b) <= tol * max(1.0, abs(b)), "%r != %r" % (a, b)


# Charts (spec §6.1 V-13, V-17)
JD_EX50 = jd_of("2000-04-28 09:50:00")
JD_AMIT = jd_of("1942-10-11 09:30:00")
CASE_EX50 = {"id": "Ex50", "jd_ut": JD_EX50, "lat": 0.0, "lon": 0.0, "alt": 0.0, "tz_offset_hours": -4.0}
LAM_EX50 = 302.38761203488144   # V-13 literal
LAM_AMIT = 190.31712702634854   # V-17 literal
CASE_AMIT = {"id": "Amitabh", "jd_ut": JD_AMIT, "lat": 25.45, "lon": 81.85, "alt": 0.0, "tz_offset_hours": 5.5}


# --------------------------------------------------------------------------- Vimshottari


def test_V01_to_V08_seed_values():
    cases = [
        (0.0, 0, "Ke", 0.0, 7.0),                                        # V-01
        (13.333333333333334, 1, "Ve", 0.0, 20.0),                        # V-02
        (13.3333333, 0, "Ke", 0.9999999974999999, 1.7500000670800375e-08),  # V-03
        (53.33333333333333, 3, "Mo", None, 4.440892098500626e-15),       # V-04
        (359.9999999, 26, "Me", 0.9999999924999976, 1.2750004074746357e-07),  # V-05
        (360.0, 0, "Ke", 0.0, 7.0),                                      # V-06
        (120.0, 9, "Ke", 0.0, 7.0), (240.0, 18, "Ke", 0.0, 7.0), (200.0, 15, "Ju", 0.0, 16.0),
        (40.0, 3, "Mo", 0.0, 10.0), (346.6666666666667, 26, "Me", 0.0, 17.0),  # V-08
        (93.33333333333333, 7, "Sa", 0.0, 19.0), (186.66666666666666, 14, "Ra", 0.0, 18.0),
        (333.3333333333333, 25, "Sa", 0.0, 19.0),                        # V-08b
    ]
    for lam, nak, lord, frac, bal in cases:
        s = d.vimshottari_seed(lam)
        assert s["nak"] == nak and s["lord"] == lord, (lam, s)
        if frac is not None:
            assert s["frac"] == frac, (lam, s["frac"], frac)
        assert s["balance_years"] == bal, (lam, s["balance_years"], bal)
    q = 53.33333333333333 * 27 / 360
    assert q == 3.9999999999999996  # V-04


def test_V07_negative():
    s = d.vimshottari_seed(-0.5)
    assert s["nak"] == 26 and s["lord"] == "Me"
    close(s["frac"], 0.9625)
    close(s["balance_years"], 0.6375)


def test_V09_V10_pvr():
    s = d.vimshottari_seed(302.3833333333333)
    assert s["nak"] == 22 and s["lord"] == "Ma"
    close(1 - s["frac"], 257 / 800, 1e-12)
    assert s["balance_years"] == 2.248750000000019, s["balance_years"]
    for star, lord, bal in [(4, "Sa", 6.10375), (5, "Me", 5.46125), (8, "Su", 1.9275)]:
        s = d.vimshottari_seed(302.3833333333333, start_star=star)
        assert s["lord"] == lord
        close(s["balance_years"], bal, 1e-12)


def test_V11_time_balance_arithmetic():
    # BPHS-S 46.16 example: bhayat 3495 palas, bhabhog 3571 palas, Mars 7 y.
    expired = 7 * 3495 / 3571
    close(expired, 6.851022122654719)
    close(7 - expired, 0.14897787734528142)


def test_V12_venus_ad_lengths():
    kids = d.subdivide(0.0, 20.0, d.VIM_ORDER, d.VIM_YEARS, 120, "Ve")
    assert [k for k, _, _ in kids] == ["Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me", "Ke"]
    dur = {k: e - s for k, s, e in kids}
    close(dur["Ve"], 20 / 6)
    close(dur["Su"], 1.0)
    close(dur["Mo"], 20 / 12)
    close(dur["Ma"], 7 / 6)


V13_MD = [("Ma", "1995-07-28 03:57:31.29", "2002-07-27 23:01:39.63"), ("Ra", None, "2020-07-27 13:46:35.37"),
          ("Ju", None, "2036-07-27 16:13:11.59"), ("Sa", None, "2055-07-28 13:07:17.10"),
          ("Me", None, "2072-07-27 21:43:03.08"), ("Ke", None, "2079-07-28 16:47:11.42"),
          ("Ve", None, "2099-07-28 19:50:26.69"), ("Su", None, "2105-07-29 08:45:25.28"),
          ("Mo", None, "2115-07-29 22:17:02.91"), ("Ma", None, "2122-07-29 17:21:11.26")]


def _check_md_list(mds, expected):
    assert len(mds) == len(expected), (len(mds), len(expected))
    for md, (lord, start, end) in zip(mds, expected):
        assert md["lord"] == lord, (md["lord"], lord)
        if start:
            near_date(md["start_jd"], start)
        near_date(md["end_jd"], end)


def test_V13_ex50_mds():
    assert JD_EX50 == 2451662.909722222
    lam = d.moon_longitude(JD_EX50)
    assert lam == LAM_EX50, repr(lam)
    s = d.vimshottari_seed(lam)
    assert s["frac"] == 0.6790709026161075
    assert s["balance_years"] == 2.2465036816872477
    _check_md_list(d.vimshottari(CASE_EX50), V13_MD)


def test_V14_ex50_ads():
    md = d.vimshottari(CASE_EX50)[0]
    exp = [("Ma", "1995-12-24 07:28:15.77"), ("Ra", "1997-01-10 19:55:53.02"), ("Ju", "1997-12-17 17:40:26.14"),
           ("Sa", "1999-01-26 13:29:35.46"), ("Me", "2000-01-23 18:35:40.64"), ("Ke", "2000-06-20 22:06:25.13"),
           ("Ve", "2001-08-21 01:17:06.52"), ("Su", "2001-12-26 21:26:18.94"), ("Mo", "2002-07-27 23:01:39.63")]
    near_date(md["sub"][0]["start_jd"], "1995-07-28 03:57:31.29")
    for ad, (lord, end) in zip(md["sub"], exp):
        assert ad["lord"] == lord
        near_date(ad["end_jd"], end)
    # beforeBirth flags: first five end before birth; MA-KE is running at birth
    assert all(ad["end_jd"] <= JD_EX50 for ad in md["sub"][:5])
    assert md["sub"][5]["start_jd"] <= JD_EX50 < md["sub"][5]["end_jd"]


def test_V15_ex50_savana():
    mds = d.vimshottari(CASE_EX50, year_length="savana")
    near_date(mds[0]["end_jd"], "2002-07-16 03:37:30.5", tol=0.06 * SEC)
    assert mds[2]["lord"] == "Ju"
    near_date(mds[2]["start_jd"], "2020-04-12 03:37:30.52")
    # Published PVR anchor: 2002-07-15 local (UTC-4) within +-2 d
    assert abs(mds[0]["end_jd"] - jd_of("2002-07-15 19:00:00", -4.0)) < 2.0


def test_V16_ex50_time_method():
    lam = d.moon_longitude(JD_EX50)
    nak = d.nakshatra_frac(lam)[0]
    elapsed, ingress, egress = d.time_elapsed(JD_EX50, nak)
    near_date(ingress, "2000-04-27 16:05:20.41")
    near_date(egress, "2000-04-28 18:06:29.83")
    close(JD_EX50 - ingress, 0.7393471244722605, 1e-9)
    close(egress - ingress, 1.084136868827045, 1e-9)
    close(elapsed, 0.6819684356571867, 1e-9)
    s = d.vimshottari_seed(lam, JD_EX50, balance_method="time")
    close(s["balance_years"], 2.2262209503996933, 1e-9)
    md_long = d.vimshottari(CASE_EX50)[0]["end_jd"]
    md_time = d.vimshottari(CASE_EX50, balance_method="time")[0]["end_jd"]
    assert abs((md_time - md_long) - (-7.408)) < 0.001, md_time - md_long


V17_MD = [("Ra", "1937-11-06 08:50:04.11", "1955-11-06 23:34:59.85"), ("Ju", None, "1971-11-07 02:01:36.07"),
          ("Sa", None, "1990-11-06 22:55:41.57"), ("Me", None, "2007-11-07 07:31:27.55"),
          ("Ke", None, "2014-11-07 02:35:35.90"), ("Ve", None, "2034-11-07 05:38:51.17"),
          ("Su", None, "2040-11-06 18:33:49.75"), ("Mo", None, "2050-11-07 08:05:27.39"),
          ("Ma", None, "2057-11-07 03:09:35.73"), ("Ra", None, "2075-11-07 17:54:31.47")]


def test_V17_amitabh_mds():
    assert JD_AMIT == 2430643.8958333335
    lam = d.moon_longitude(JD_AMIT)
    # Spec literal was produced without SEFLG_SPEED; with the astro-core §1.2 flags SE returns a value
    # 1 ulp lower (190.31712702634852).  Pure-arithmetic checks below use the spec's literal lambda.
    assert abs(lam - LAM_AMIT) < 1e-12, repr(lam)
    s = d.vimshottari_seed(LAM_AMIT)
    assert s["nak"] == 14 and s["lord"] == "Ra"
    assert s["frac"] == 0.27378452697614186
    assert s["balance_years"] == 13.071878514429446
    _check_md_list(d.vimshottari(CASE_AMIT), V17_MD)


def test_V18_amitabh_ads():
    md = d.vimshottari(CASE_AMIT)[0]
    exp = [("Ra", "1940-07-19 13:26:48.47"), ("Ju", "1942-12-13 04:12:47.90"), ("Sa", "1945-10-19 03:44:54.73"),
           ("Me", "1948-05-07 13:26:16.62"), ("Ke", "1949-05-26 01:53:53.87"), ("Ve", "1952-05-25 20:21:23.17"),
           ("Su", "1953-04-19 13:53:37.95"), ("Mo", "1954-10-19 11:07:22.60"), ("Ma", "1955-11-06 23:34:59.85")]
    for ad, (lord, end) in zip(md["sub"], exp):
        assert ad["lord"] == lord
        near_date(ad["end_jd"], end)
    assert md["sub"][1]["start_jd"] <= JD_AMIT < md["sub"][1]["end_jd"]


def test_V19_amitabh_time_method():
    lam = d.moon_longitude(JD_AMIT)
    elapsed, ingress, egress = d.time_elapsed(JD_AMIT, d.nakshatra_frac(lam)[0])
    near_date(ingress, "1942-10-11 03:17:52.21")
    near_date(egress, "1942-10-12 01:50:22.27")
    close(JD_AMIT - ingress, 0.25842352118343115, 1e-9)
    close(egress - ingress, 0.939236824400723, 1e-9)
    close(elapsed, 0.2751420243220526, 1e-9)
    s = d.vimshottari_seed(lam, JD_AMIT, balance_method="time")
    close(s["balance_years"], 13.047443562203053, 1e-9)
    dd = d.vimshottari(CASE_AMIT, balance_method="time")[0]["end_jd"] - d.vimshottari(CASE_AMIT)[0]["end_jd"]
    assert abs(dd - (-8.925)) < 0.001, dd


def _check_path(path, exp):
    assert [p["lord"] for p in path] == [e[0] for e in exp], [p["lord"] for p in path]
    for p, (_lord, s, e) in zip(path, exp):
        if s:
            near_date(p["start_jd"], s)
        if e:
            near_date(p["end_jd"], e)


def test_V20_ex50_running_paths():
    t = jd_of("2025-01-01 00:00:00")
    _check_path(d.vimshottari_running(CASE_EX50, t, 5), [
        ("Ju", "2020-07-27 13:46:35.37", "2036-07-27 16:13:11.59"),
        ("Sa", "2022-09-14 18:54:08.20", "2025-03-28 02:29:20.94"),
        ("Ju", "2024-11-24 17:28:39.24", "2025-03-28 02:29:20.94"),
        ("Me", "2024-12-30 17:06:21.40", "2025-01-17 04:34:57.31"),
        ("Me", "2024-12-30 17:06:21.40", "2025-01-02 04:31:54.49")])
    p = d.vimshottari_running(CASE_EX50, t, 5, year_length="savana")
    assert [x["lord"] for x in p] == ["Ju", "Me", "Me", "Su", "Ju"]
    near_date(p[4]["start_jd"], "2024-12-31 12:18:04.12")
    near_date(p[4]["end_jd"], "2025-01-01 06:47:49.72")
    p = d.vimshottari_running(CASE_EX50, t, 5, year_length="julian")
    assert [x["lord"] for x in p] == ["Ju", "Sa", "Ju", "Me", "Me"]
    near_date(p[4]["end_jd"], "2025-01-02 00:45:45.95")
    p = d.vimshottari_running(CASE_EX50, t, 5, year_length="gregorian")
    assert [x["lord"] for x in p] == ["Ju", "Sa", "Ju", "Me", "Me"]
    near_date(p[4]["start_jd"], "2024-12-30 08:53:47.89")
    near_date(p[4]["end_jd"], "2025-01-01 20:19:12.86")


def test_V21_amitabh_running_paths():
    t = jd_of("2000-01-01 00:00:00")
    _check_path(d.vimshottari_running(CASE_AMIT, t, 5), [
        ("Me", "1990-11-06 22:55:41.57", "2007-11-07 07:31:27.55"),
        ("Ma", "1999-05-08 15:13:34.56", "2000-05-04 20:19:39.75"),
        ("Ke", "1999-12-27 01:17:58.89", "2000-01-17 04:23:50.19"),
        ("Su", "1999-12-31 19:23:47.93", "2000-01-01 20:45:05.50"),
        ("Ma", "1999-12-31 22:46:38.27", "2000-01-01 00:15:22.80")])
    p = d.vimshottari_running(CASE_AMIT, t, 5, year_length="julian")
    assert [x["lord"] for x in p][3:] == ["Su", "Sa"]
    near_date(p[4]["start_jd"], "1999-12-31 22:42:05.88")
    near_date(p[4]["end_jd"], "2000-01-01 02:42:57.91")
    p = d.vimshottari_running(CASE_AMIT, t, 5, year_length="gregorian")
    assert [x["lord"] for x in p][3:] == ["Su", "Ve"]
    near_date(p[4]["start_jd"], "1999-12-31 21:29:12.20")
    near_date(p[4]["end_jd"], "2000-01-01 01:42:44.55")
    p = d.vimshottari_running(CASE_AMIT, t, 5, year_length="savana")
    assert [x["lord"] for x in p] == ["Me", "Ra", "Ju", "Me", "Ve"]


def test_V22_prana_extremes():
    def dur(path):
        y = d.VIM_YEARS[path[0]]
        for p in path[1:]:
            y = y * d.VIM_YEARS[p] / 120
        return y
    close(dur(["Su"] * 5), 3.75e-05)
    close(dur(["Ke"] * 5), 8.105227623456790e-05)
    close(dur(["Ve"] * 5), 0.015432098765432098)
    assert abs(dur(["Su"] * 5) * SID - 0.013697114) < 1e-9
    # Check against the generated tree: SU-SU-SU-SU-SU inside a real Sun MD
    md = [m for m in d.vimshottari_tree(JD_EX50, 302.38761203488144, 1) if m["lord"] == "Su"][0]
    node = d._tree(md["lord"], md["start_jd"], md["end_jd"], 5, d._vim_children)
    for _ in range(4):
        node = node["sub"][0]
    assert node["lord"] == "Su"
    assert abs((node["end_jd"] - node["start_jd"]) - 3.75e-05 * SID) < 1e-9


def test_V23_invariants():
    import random
    rnd = random.Random(42)
    for _ in range(40):
        jd = 2415020.5 + rnd.random() * 73000
        lam = rnd.random() * 360
        tree = d.vimshottari_tree(jd, lam, 3)
        # (c) exactly one MD contains jd
        assert sum(1 for m in tree if m["start_jd"] <= jd < m["end_jd"]) == 1
        for a, b in zip(tree, tree[1:]):
            assert a["end_jd"] == b["start_jd"]  # (d) bit-exact
        assert abs((tree[8]["end_jd"] - tree[0]["start_jd"]) - 120 * SID) < 1e-9  # (e)
        stack = list(tree)
        while stack:
            n = stack.pop()
            if "sub" in n:
                kids = n["sub"]
                assert kids[0]["lord"] == n["lord"]  # (b)
                assert kids[0]["start_jd"] == n["start_jd"] and kids[-1]["end_jd"] == n["end_jd"]  # (a)
                for a, b in zip(kids, kids[1:]):
                    assert a["end_jd"] == b["start_jd"]
                stack.extend(kids)
    # 10 MDs normally, exactly 9 when elapsed == 0 (§1.5)
    assert len(d.vimshottari_tree(JD_EX50, 302.38761203488144, 1)) == 10
    assert len(d.vimshottari_tree(JD_EX50, 120.0, 1)) == 9


def test_levels_depth5_shape():
    tree = d.vimshottari_levels(CASE_AMIT, 5)
    n = 0
    stack = list(tree)
    while stack:
        x = stack.pop()
        n += 1
        stack.extend(x.get("sub", []))
    assert n == len(tree) * (1 + 9 + 81 + 729 + 6561)
    # dump shape: 2 levels only
    dump = d.vimshottari(CASE_AMIT)
    assert set(dump[0].keys()) == {"lord", "start_jd", "end_jd", "sub"}
    assert all("sub" not in ad for ad in dump[0]["sub"])


# --------------------------------------------------------------------------- Yogini


def test_Y01_Y02_table():
    table = ["Bhramari", "Bhadrika", "Ulka", "Siddha", "Sankata", "Mangala", "Pingala", "Dhanya"]
    for nak in range(27):
        lam = nak * 40 / 3 + 1.0
        assert d.yogini_seed(lam)["yogini"] == table[nak % 8], nak
    s = d.yogini_seed(60.0)  # Mrigashira
    assert s["yogini"] == "Sankata" and s["lord"] == "Ra"


def test_Y03_to_Y07():
    s = d.yogini_seed(0.0)
    assert s["yogini"] == "Bhramari" and s["lord"] == "Ma" and s["balance_years"] == 4.0
    s = d.yogini_seed(60.0)
    assert s["yogini"] == "Sankata" and s["frac"] == 0.5 and s["balance_years"] == 4.0
    s = d.yogini_seed(66.66666666666667)
    assert s["nak"] == 5 and s["yogini"] == "Mangala"
    assert s["frac"] == 8.881784197001252e-16 and s["balance_years"] == 0.9999999999999991
    s = d.yogini_seed(359.99)
    assert s["yogini"] == "Ulka" and s["lord"] == "Sa"
    close(s["frac"], 0.99925)
    close(s["balance_years"], 0.0045, 1e-12)
    s = d.yogini_seed(13.333333333333334)
    assert s["yogini"] == "Bhadrika" and s["balance_years"] == 5.0


def test_Y08_Y09_amitabh():
    s = d.yogini_seed(LAM_AMIT)
    assert s["yogini"] == "Pingala" and s["lord"] == "Su"
    assert s["balance_years"] == 1.4524309460477163, s["balance_years"]
    tree = d.yogini(CASE_AMIT, levels=2)
    exp = [("Pingala", "1942-03-25 09:25:33.79", "1944-03-24 21:43:53.32"), ("Dhanya", None, "1947-03-25 16:11:22.61"),
           ("Bhramari", None, "1951-03-25 16:48:01.66"), ("Bhadrika", None, "1956-03-24 23:33:50.48"),
           ("Ulka", None, "1962-03-25 12:28:49.06"), ("Siddha", None, "1969-03-25 07:32:57.41"),
           ("Sankata", None, "1977-03-25 08:46:15.51"), ("Mangala", None, "1978-03-25 14:55:25.28"),
           ("Pingala", None, "1980-03-25 03:13:44.80"), ("Dhanya", None, "1983-03-25 21:41:14.09"),
           ("Bhramari", None, "1987-03-25 22:17:53.15"), ("Bhadrika", None, "1992-03-25 05:03:41.97")]
    for md, (y, s0, e) in zip(tree, exp):
        assert md["yogini"] == y
        if s0:
            near_date(md["start_jd"], s0)
        near_date(md["end_jd"], e)
    ads = [("Pingala", "1942-05-04 23:26:34.87"), ("Dhanya", "1942-07-04 20:28:06.50"),
           ("Bhramari", "1942-09-24 00:30:08.67"), ("Bhadrika", "1943-01-03 11:32:41.38"),
           ("Ulka", "1943-05-05 05:35:44.64"), ("Siddha", "1943-09-24 06:39:18.43"),
           ("Sankata", "1944-03-04 14:43:22.77"), ("Mangala", "1944-03-24 21:43:53.32")]
    for ad, (y, e) in zip(tree[0]["sub"], ads):
        assert ad["yogini"] == y
        near_date(ad["end_jd"], e)
    assert tree[0]["sub"][3]["start_jd"] <= JD_AMIT < tree[0]["sub"][3]["end_jd"]
    # generation horizon (§1.5)
    assert tree[-1]["end_jd"] >= JD_AMIT + 120 * SID > tree[-2]["end_jd"]


def test_Y10_ex50():
    s = d.yogini_seed(d.moon_longitude(JD_EX50))
    assert s["yogini"] == "Pingala"
    assert s["frac"] == 0.6790709026161075
    assert s["balance_years"] == 0.641858194767785, s["balance_years"]
    tree = d.yogini(CASE_EX50, levels=1)
    near_date(tree[0]["start_jd"], "1998-12-19 08:09:17.51")
    near_date(tree[0]["end_jd"], "2000-12-18 20:27:37.04")
    near_date(tree[1]["end_jd"], "2003-12-19 14:55:06.33")
    near_date(tree[2]["end_jd"], "2007-12-19 15:31:45.38")


def test_yogini_equal_subdivision():
    tree = d.yogini(CASE_AMIT, levels=2, subdivision="equal")
    md = tree[0]
    lens = [ad["end_jd"] - ad["start_jd"] for ad in md["sub"]]
    assert max(lens) - min(lens) < 1e-9 and md["sub"][0]["yogini"] == "Pingala"


# --------------------------------------------------------------------------- Ashtottari


def test_A01_to_A03():
    s = d.ashtottari_seed(144.0)
    assert s["lord"] == "Mo"
    close(s["balance_years"], 6.0)
    mds = d.ashtottari_tree(2451545.0, 144.0, levels=1)
    assert [m["lord"] for m in mds[:4]] == ["Mo", "Ma", "Me", "Sa"]
    s = d.ashtottari_seed(10.0)
    assert s["lord"] == "Ra"
    close(s["elapsed"], 0.6875)
    close(s["balance_years"], 3.75)
    s = d.ashtottari_seed(350.0)
    assert s["lord"] == "Ra"
    close(s["elapsed"], 0.3125)
    close(s["balance_years"], 8.25)


def test_A04_A05_ads():
    kids = d.subdivide(0.0, 6.0, d.ASH_ORDER, d.ASH_YEARS, 108, "Su")
    dur = {k: e - s for k, s, e in kids}
    close(dur["Mo"], 6 * 15 / 108)
    close(dur["Ma"], 6 * 8 / 108)
    close(dur["Me"], 6 * 17 / 108)
    order = [k for k, _, _ in d.subdivide(0.0, 19.0, d.ASH_ORDER, d.ASH_YEARS, 108, d.ashtottari_ad_first("Ju"))]
    assert order == ["Ju", "Ra", "Ve", "Su", "Mo", "Ma", "Me", "Sa"]
    order = [k for k, _, _ in d.subdivide(0.0, 19.0, d.ASH_ORDER, d.ASH_YEARS, 108,
                                          d.ashtottari_ad_first("Ju", "nextLord"))]
    assert order == ["Ra", "Ve", "Su", "Mo", "Ma", "Me", "Sa", "Ju"]


def test_A06_to_A10():
    s = d.ashtottari_seed(60.0)
    assert s["lord"] == "Ve"
    close(s["elapsed"] * 21, 17.5)
    close(s["balance_years"], 3.5)
    s = d.ashtottari_seed(66.66666666666667)
    assert s["lord"] == "Su" and s["k"] == 0
    assert abs(s["balance_years"] - 6.0) < 1e-14
    s = d.ashtottari_seed(120.0)
    assert s["lord"] == "Mo" and s["elapsed"] == 0 and s["balance_years"] == 15.0
    a09 = [(260, 0.1666667, 0.125, 8.333333333, 8.75), (270, 0.4166667, 0.3333333, 5.833333333, 6.666666667),
           (278, 0.6166667, 0.5789474, 3.833333333, 4.210526316), (285, 0.7916667, 0.8325893, 2.083333333, 1.674107143),
           (293.3, 0.9991667, 0.9993304, 0.008333333, 0.006696429)]
    for lam, e27, e28, b27, b28 in a09:
        s27 = d.ashtottari_seed(lam)
        s28 = d.ashtottari_seed(lam, scheme="bphs28Abhijit")
        assert abs(s27["elapsed"] - e27) < 1e-7 and abs(s28["elapsed"] - e28) < 1e-7, (lam, s27, s28)
        assert abs(s27["balance_years"] - b27) < 1e-8 and abs(s28["balance_years"] - b28) < 1e-8, lam
    for scheme in ("arc27", "bphs28Abhijit"):
        s = d.ashtottari_seed(59.0, scheme=scheme)
        assert s["lord"] == "Ve"
        close(s["elapsed"], 0.808333333333333, 1e-9)
        close(s["balance_years"], 4.025, 1e-12)


def test_A11_A12_amitabh():
    s = d.ashtottari_seed(LAM_AMIT)
    assert s["lord"] == "Ma" and s["k"] == 2 and s["c"] == 4
    assert s["elapsed"] == 0.5684461317440355, s["elapsed"]
    assert s["balance_years"] == 3.4524309460477163, s["balance_years"]
    tree = d.ashtottari(CASE_AMIT, levels=2)
    exp = [("Ma", "1938-03-25 08:48:54.74", "1946-03-25 10:02:12.84"), ("Me", None, "1963-03-25 18:37:58.82"),
           ("Sa", None, "1973-03-25 08:09:36.46"), ("Ju", None, "1992-03-25 05:03:41.97"),
           ("Ra", None, "2004-03-25 06:53:39.13"), ("Ve", None, "2025-03-25 16:06:04.16"),
           ("Su", None, "2031-03-26 05:01:02.75"), ("Mo", None, "2046-03-26 01:18:29.20"),
           ("Ma", None, "2054-03-26 02:31:47.31")]
    for md, (lord, s0, e) in zip(tree, exp):
        assert md["lord"] == lord
        if s0:
            near_date(md["start_jd"], s0)
        near_date(md["end_jd"], e)
    ads = [("Ma", "1938-10-27 19:34:20.52"), ("Me", "1940-01-30 18:25:52.82"), ("Sa", "1940-10-27 07:52:40.05"),
           ("Ju", "1942-03-25 09:25:33.79"), ("Ra", "1943-02-13 01:33:42.47"), ("Ve", "1944-09-03 05:47:57.66"),
           ("Su", "1945-02-12 13:52:02.00"), ("Mo", "1946-03-25 10:02:12.84")]
    for ad, (lord, e) in zip(tree[0]["sub"], ads):
        assert ad["lord"] == lord
        near_date(ad["end_jd"], e)
    assert tree[0]["sub"][4]["start_jd"] <= JD_AMIT < tree[0]["sub"][4]["end_jd"]


def test_A13_ex50():
    s = d.ashtottari_seed(d.moon_longitude(JD_EX50))
    assert s["lord"] == "Ju" and s["k"] == 0
    assert s["elapsed"] == 0.2263569675387025, s["elapsed"]
    assert s["balance_years"] == 14.699217616764653, s["balance_years"]
    tree = d.ashtottari(CASE_EX50, levels=1)
    near_date(tree[0]["start_jd"], "1996-01-09 12:31:05.45")
    near_date(tree[0]["end_jd"], "2015-01-09 09:25:10.96")
    assert tree[1]["lord"] == "Ra"
    near_date(tree[1]["end_jd"], "2027-01-09 11:15:08.12")
    assert tree[2]["lord"] == "Ve"
    near_date(tree[2]["end_jd"], "2048-01-09 20:27:33.15")


def test_AP_applicability():
    S = {n: i for i, n in enumerate(["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"])}
    rows = [("Aq", "Ta", "Le", True), ("Ar", "Cn", "Ar", False), ("Ar", "Cn", "Cn", True), ("Ar", "Cn", "Sc", True),
            ("Ar", "Cn", "Le", False), ("Ar", "Cn", "Pi", True), ("Ar", "Cn", "Vi", False), ("Ta", "Ta", "Le", True),
            ("Ta", "Ta", "Ta", False), ("Aq", "Sc", "Ta", True), ("Cn", "Cp", "Li", True), ("Cn", "Cp", "Sg", False)]
    for lag, ll, ra, exp in rows:
        assert d.ashtottari_applicable_signs(S[lag], S[ll], S[ra]) == exp, (lag, ll, ra)
    assert d.SIGN_LORD[S["Aq"]] == "Sa" and d.SIGN_LORD[S["Sc"]] == "Ma"
    # AP-01 is the Amitabh chart itself
    assert d.ashtottari_applicable(CASE_AMIT) is True


# --------------------------------------------------------------------------- report


def test_zz_worst_deviation_report():
    """Informational (pytest -s; run last): the worst date deviation the date checks above recorded (MAX_DEV)."""
    print("worst date deviation %.4f s" % (MAX_DEV[0] * 86400))
