"""Tests for the "dashas-ext" dump section (oracle/py/dashas_ext.py, docs/ARCHITECTURE.md "Extension: dashas-ext").

Spec vectors exercised through the dump section itself: Y-08, Y-09, Y-10 (Yogini), A-11, A-12, A-13, AP-01
(Ashtottari), C-01, C-02 (Chara), V-13, V-17, V-18 (Vimshottari MDs/ADs feeding the chains). It also checks the
contract invariants and the dump.py wiring.

    python -I -m pytest oracle/tests/test_dashas_ext.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json


import swisseph as swe

import dashas as d
import dashas_ext as dx

SEC = 1.0 / 86400
TOL = 0.02 * SEC  # spec values printed to 0.01 s
SID = 365.256363004


def jd_of(s, offset_hours=0.0):
    date, time = s.split()
    y, m, dd = (int(x) for x in date.split("-"))
    hh, mm, ss = time.split(":")
    return swe.julday(y, m, dd, int(hh) + int(mm) / 60 + float(ss) / 3600 - offset_hours, swe.GREG_CAL)


def near(jd, s):
    assert abs(jd - jd_of(s)) <= TOL, (s, jd, (jd - jd_of(s)) * 86400)


JD_AMIT = jd_of("1942-10-11 09:30:00")
CASE_AMIT = {"id": "Amitabh", "jd_ut": JD_AMIT, "lat": 25.45, "lon": 81.85, "alt": 0.0, "tz_offset_hours": 5.5}
JD_EX50 = jd_of("2000-04-28 09:50:00")
CASE_EX50_NY = {"id": "Ex50ny", "jd_ut": JD_EX50, "lat": 40.7, "lon": -74.0, "alt": 0.0, "tz_offset_hours": -4.0}

_cache = {}


def ext(case):
    key = json.dumps(case, sort_keys=True)
    if key not in _cache:
        _cache[key] = dx.dashas_ext(case)
    return _cache[key]


# --------------------------------------------------------------------------- shape / invariants


def _check_children(node, n_children):
    sub = node["sub"]
    assert len(sub) == n_children
    assert sub[0]["start_jd"] == node["start_jd"] and sub[-1]["end_jd"] == node["end_jd"]
    for a, b in zip(sub, sub[1:]):
        assert a["end_jd"] == b["start_jd"]


def _check_list(mds, n_children, jd_birth):
    for a, b in zip(mds, mds[1:]):
        assert a["end_jd"] == b["start_jd"]
    limit = jd_birth + 120 * SID
    # §1.5 / Review log C1: the stop test is on years; the float JD running sum of a period ending at exactly
    # 120 years may land a few ulp (< 1e-8 d) below the limit.
    assert mds[-1]["end_jd"] >= limit - 1e-8
    for m in mds:
        _check_children(m, n_children)


def test_shape_and_keys():
    for case in (CASE_AMIT, CASE_EX50_NY):
        x = ext(case)
        assert sorted(x) == ["ashtottari", "chara", "vimshottari_chains", "yogini"]
        y = x["yogini"]
        assert set(y[0]) == {"yogini", "lord", "start_jd", "end_jd", "sub"}
        assert set(y[0]["sub"][0]) == {"yogini", "lord", "start_jd", "end_jd"}
        _check_list(y, 8, case["jd_ut"])
        assert y[-2]["end_jd"] < case["jd_ut"] + 120 * SID
        ch = x["chara"]
        assert set(ch[0]) == {"sign", "cycle", "years", "start_jd", "end_jd", "sub"}
        assert set(ch[0]["sub"][0]) == {"sign", "start_jd", "end_jd"}
        assert ch[0]["start_jd"] == case["jd_ut"]
        assert [m["cycle"] for m in ch[:12]] == [1] * 12 and all(m["cycle"] == 2 for m in ch[12:])
        _check_list(ch, 12, case["jd_ut"])
        tot = [sum(m["years"] for m in ch[:k + 1]) for k in range(len(ch))]
        assert tot[-1] >= 120 and (len(ch) == 12 or tot[-2] < 120)  # §1.5 stop rule on integer years
        for m in ch:
            assert isinstance(m["sign"], int) and isinstance(m["years"], int)
            assert m["sub"][-1]["sign"] == m["sign"]
        a = x["ashtottari"]
        assert set(a) == {"applicable", "forced", "periods"} and a["forced"] is False
        if a["periods"] is not None:
            _check_list(a["periods"], 8, case["jd_ut"])
        assert len(x["vimshottari_chains"]) == 3
        json.dumps(x)  # serialisable


# --------------------------------------------------------------------------- Yogini Y-08..Y-10


def test_Y08_Y09_via_ext():
    y = ext(CASE_AMIT)["yogini"]
    assert (y[0]["yogini"], y[0]["lord"]) == ("Pingala", "Su")
    near(y[0]["start_jd"], "1942-03-25 09:25:33.79")
    exp = [("Pingala", "1944-03-24 21:43:53.32"), ("Dhanya", "1947-03-25 16:11:22.61"),
           ("Bhramari", "1951-03-25 16:48:01.66"), ("Bhadrika", "1956-03-24 23:33:50.48"),
           ("Ulka", "1962-03-25 12:28:49.06"), ("Siddha", "1969-03-25 07:32:57.41"),
           ("Sankata", "1977-03-25 08:46:15.51"), ("Mangala", "1978-03-25 14:55:25.28"),
           ("Pingala", "1980-03-25 03:13:44.80"), ("Dhanya", "1983-03-25 21:41:14.09"),
           ("Bhramari", "1987-03-25 22:17:53.15"), ("Bhadrika", "1992-03-25 05:03:41.97")]
    for md, (name, end) in zip(y, exp):
        assert md["yogini"] == name, (md["yogini"], name)
        near(md["end_jd"], end)
    assert y[6]["lord"] == "Ra" and y[7]["lord"] == "Mo"  # Sankata, Mangala
    ads = [("Pingala", "1942-05-04 23:26:34.87"), ("Dhanya", "1942-07-04 20:28:06.50"),
           ("Bhramari", "1942-09-24 00:30:08.67"), ("Bhadrika", "1943-01-03 11:32:41.38"),
           ("Ulka", "1943-05-05 05:35:44.64"), ("Siddha", "1943-09-24 06:39:18.43"),
           ("Sankata", "1944-03-04 14:43:22.77"), ("Mangala", "1944-03-24 21:43:53.32")]
    for ad, (name, end) in zip(y[0]["sub"], ads):
        assert ad["yogini"] == name
        near(ad["end_jd"], end)
    assert y[0]["sub"][3]["start_jd"] <= JD_AMIT < y[0]["sub"][3]["end_jd"]  # Bhadrika running at birth


def test_Y10_via_ext():
    y = ext(CASE_EX50_NY)["yogini"]
    assert y[0]["yogini"] == "Pingala"
    near(y[0]["start_jd"], "1998-12-19 08:09:17.51")
    near(y[0]["end_jd"], "2000-12-18 20:27:37.04")
    assert y[1]["yogini"] == "Dhanya"
    near(y[1]["end_jd"], "2003-12-19 14:55:06.33")
    assert y[2]["yogini"] == "Bhramari"
    near(y[2]["end_jd"], "2007-12-19 15:31:45.38")


# --------------------------------------------------------------------------- Ashtottari A-11..A-13, AP-01


def test_A11_A12_AP01_via_ext():
    a = ext(CASE_AMIT)["ashtottari"]
    assert a["applicable"] is True and a["forced"] is False  # AP-01
    p = a["periods"]
    near(p[0]["start_jd"], "1938-03-25 08:48:54.74")
    exp = [("Ma", "1946-03-25 10:02:12.84"), ("Me", "1963-03-25 18:37:58.82"), ("Sa", "1973-03-25 08:09:36.46"),
           ("Ju", "1992-03-25 05:03:41.97"), ("Ra", "2004-03-25 06:53:39.13"), ("Ve", "2025-03-25 16:06:04.16"),
           ("Su", "2031-03-26 05:01:02.75"), ("Mo", "2046-03-26 01:18:29.20"), ("Ma", "2054-03-26 02:31:47.31")]
    for md, (lord, end) in zip(p, exp):
        assert md["lord"] == lord
        near(md["end_jd"], end)
    ads = [("Ma", "1938-10-27 19:34:20.52"), ("Me", "1940-01-30 18:25:52.82"), ("Sa", "1940-10-27 07:52:40.05"),
           ("Ju", "1942-03-25 09:25:33.79"), ("Ra", "1943-02-13 01:33:42.47"), ("Ve", "1944-09-03 05:47:57.66"),
           ("Su", "1945-02-12 13:52:02.00"), ("Mo", "1946-03-25 10:02:12.84")]
    for ad, (lord, end) in zip(p[0]["sub"], ads):
        assert ad["lord"] == lord
        near(ad["end_jd"], end)


def test_A13_forced_and_null():
    x = ext(CASE_EX50_NY)["ashtottari"]
    assert x == {"applicable": False, "forced": False, "periods": None}, x
    forced = dict(CASE_EX50_NY, dump_settings={"ashtottari_force": True})
    a = ext(forced)["ashtottari"]
    assert a["applicable"] is False and a["forced"] is True
    p = a["periods"]
    assert p[0]["lord"] == "Ju" and p[1]["lord"] == "Ra" and p[2]["lord"] == "Ve"
    near(p[0]["start_jd"], "1996-01-09 12:31:05.45")
    near(p[0]["end_jd"], "2015-01-09 09:25:10.96")
    near(p[1]["end_jd"], "2027-01-09 11:15:08.12")
    near(p[2]["end_jd"], "2048-01-09 20:27:33.15")
    assert [s["lord"] for s in p[0]["sub"]] == ["Ju", "Ra", "Ve", "Su", "Mo", "Ma", "Me", "Sa"]  # A-05 dashaLord
    try:
        dx.dashas_ext(dict(CASE_EX50_NY, dump_settings={"ashtottari_force": 1}))
    except ValueError:
        pass
    else:
        raise AssertionError("non-boolean ashtottari_force accepted")


# --------------------------------------------------------------------------- Chara C-01, C-02


def test_C01_C02_via_ext():
    ch = ext(CASE_AMIT)["chara"]
    names = "Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi".split()
    got = [(names[m["sign"]], m["years"]) for m in ch[:12]]
    assert got == [("Aq", 9), ("Pi", 8), ("Ar", 5), ("Ta", 4), ("Ge", 3), ("Cn", 9), ("Le", 11), ("Vi", 12),
                   ("Li", 11), ("Sc", 10), ("Sg", 7), ("Cp", 8)], got
    # C-02 sid: Cp starts 2031-10-12 (IST), cycle-1 end 2039-10-12 11:48 IST
    y, mo, dd, h = swe.revjul(ch[11]["start_jd"] + 5.5 / 24)
    assert (y, mo, dd) == (2031, 10, 12)
    y, mo, dd, h = swe.revjul(ch[11]["end_jd"] + 5.5 / 24)
    assert (y, mo, dd, int(h), int((h - int(h)) * 60)) == (2039, 10, 12, 11, 48)
    # C-03 second cycle (default horizon stops at Ge, the first cycle-2 MD reaching birth + 120 y)
    assert [(names[m["sign"]], m["years"]) for m in ch[12:]] == [("Aq", 3), ("Pi", 4), ("Ar", 7), ("Ta", 8),
                                                                 ("Ge", 9)]
    # AD order of the Aq MD (forward, 9th from Aq = Li odd-footed): Pi .. Aq
    assert [names[s["sign"]] for s in ch[0]["sub"]] == "Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq".split()


# --------------------------------------------------------------------------- Vimshottari chains


def _search_full_tree(tree, at):
    path = []
    level = tree
    while level:
        hit = [n for n in level if n["start_jd"] <= at < n["end_jd"]]
        assert len(hit) == 1
        path.append({k: hit[0][k] for k in ("lord", "start_jd", "end_jd")})
        level = hit[0].get("sub")
    return path


def test_vimshottari_chains():
    for case in (CASE_AMIT, CASE_EX50_NY):
        x = ext(case)["vimshottari_chains"]
        assert [c["offset_years"] for c in x] == [10.0, 33.3, 71.7]
        full = d.vimshottari_levels(case, 5)
        top = d.vimshottari(case)
        for c in x:
            assert c["at_jd"] == case["jd_ut"] + c["offset_years"] * 365.256363004
            assert len(c["chain"]) == 5
            assert c["chain"] == _search_full_tree(full, c["at_jd"])
            md = [m for m in top if m["lord"] == c["chain"][0]["lord"] and m["start_jd"] == c["chain"][0]["start_jd"]]
            assert md and md[0]["end_jd"] == c["chain"][0]["end_jd"]
            assert {k: c["chain"][1][k] for k in c["chain"][1]} in [
                {k: s[k] for k in ("lord", "start_jd", "end_jd")} for s in md[0]["sub"]]
    # V-17/V-18 anchors: Amitabh +10 y (1952-10) lies in the RA MD, AD RA-SU (1952-05-25 .. 1953-04-19)
    c = ext(CASE_AMIT)["vimshottari_chains"][0]["chain"]
    assert c[0]["lord"] == "Ra"
    near(c[0]["end_jd"], "1955-11-06 23:34:59.85")
    assert c[1]["lord"] == "Su"
    near(c[1]["start_jd"], "1952-05-25 20:21:23.17")
    near(c[1]["end_jd"], "1953-04-19 13:53:37.95")
    # V-13 anchor: Ex50 +33.3 y (2033-08) is in the JU MD 2020-07-27 .. 2036-07-27
    c = ext(CASE_EX50_NY)["vimshottari_chains"][1]["chain"]
    assert c[0]["lord"] == "Ju"
    near(c[0]["start_jd"], "2020-07-27 13:46:35.37")
    near(c[0]["end_jd"], "2036-07-27 16:13:11.59")


# --------------------------------------------------------------------------- dump.py wiring


def test_dump_wiring():
    import dump
    case = dict(CASE_AMIT, delta_t=swe.deltat(JD_AMIT))
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    out = dump.dump_case(case, externals)
    keys = list(out)  # dashas-ext is the last contract key; only the extension registry follows it
    landed = [k for k in dump.dump_registry.EXT_KEYS  # IC §13: a key omitted until landed is absent
              if k not in dump.dump_registry.OMIT_UNTIL_LANDED or externals[k][0] is not None]
    assert "error" not in out and keys[keys.index("dashas-ext") + 1:] == landed
    assert out["dashas-ext"]["ashtottari"]["applicable"] is True
    assert out["dashas-ext"]["vimshottari_chains"][0]["chain"][0]["start_jd"] == out["vimshottari"][0]["start_jd"]
    bad = dict(case, dump_settings={"ashtottari_force": "yes"})
    assert dump.dump_case(bad, externals)["dashas-ext"] is None
