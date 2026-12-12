"""Oracle tests of package IR-BT's VA2 (UnknownTimeResult.vimshopakaDayRange): docs/spec/redesign/IR-BT.md §6, §9 and
§10.4 (cited IR-BT §x), with VA2-D-01 … D-03 as the spec prints them and as test/fixtures/external/IR-BT.json records
them (the full viśva lists and the distinct scores of every scheme and graha).

Written from the spec delta only (the TypeScript of the package was not read). Besides the vectors, IR-BT §11 item 4's
dual computation: the ranges equal the extremes of direct Viṃśopaka evaluations (vargas.vimshopaka, with the seven D1
signs of the same instant) at 30-s steps over [U0, U1) and at every cell and piece edge ± 1 ms.

Run: python -I -m pytest oracle/tests/test_vimshopaka_day_range.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import calendar
import json
import os
import re

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump
import dump_settings
import sensitivity as S
import unknown_time as ut
import vargas as vg

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-BT.json")
VA2_IDS = ["VA2-D-01", "VA2-D-02", "VA2-D-03"]
CHENNAI = {"lat": 13.0878, "lon": 80.2785, "elevation": 6.0}  # IR-BT §10.4
MS_DAY = 1.0 / 86400000.0  # one ms in days
SAMPLE_DAYS = 30.0 / 86400.0  # IR-BT §11 item 4: 30-s steps
BANDS = {"s": "someGood", "m": "mediocre", "w": "whollyFavourable"}  # IR-BT §10.4 VA2-D-03's letters


def utc_ms(y, mo, d, h=0, mi=0, s=0):
    return calendar.timegm((y, mo, d, h, mi, s, 0, 0, 0)) * 1000


def chennai_day(ymd, s=None):
    """(resolve_unknown result, ChartSky) of the §10.4 input: Chennai, timeKnown false, Asia/Kolkata, the civil date."""
    s = ut.settings() if s is None else s
    res = ut.resolve_unknown({"date": ymd, "place": CHENNAI, "timeMode": "zone", "timeKnown": False}, s,
                             S.zone_offset_fn("Asia/Kolkata"))
    return res, ut.ChartSky(s, CHENNAI["lat"], CHENNAI["lon"], CHENNAI["elevation"])


def vimshopaka_at(sky, t, P, S_, vs):
    """vargas.vimshopaka of graha P at instant t: the nine longitudes of t, so the seven D1 signs are t's. Returns
    (n, {varga: vishwa}) with score = n / 40."""
    lons = {G: sky.lon_of(G)(t) for G in ut.PLANET_IDS}
    w = vg.scheme_weights(S_, vs["vargas.vimshopaka.saptavargaWeights"])
    total, parts = vg.vimshopaka(P, lons, S_, None, vs["vargas.vimshopaka.saptavargaWeights"],
                                 vs["vargas.vimshopaka.dignityMode"], vs["vargas.vimshopaka.horaSpecial"])
    return int(round(40 * total)), {K: int(round(20 * parts[K] / w[K])) for K in w}


def dual(sky, U0, U1, grahas, vs):
    """IR-BT §11 item 4: {(scheme, P): (set of n, {varga: set of vishwa})} over the instants U0 + i·30 s in [U0, U1),
    U1 - 1 ms, and each edge (a change of P's sixteen varga signs or of the seven D1 signs, bisected to 1 ms between
    samples) at a - 1 ms, a, b and b + 1 ms. The score depends on those signs only (V §7.2: the D2 sign also fixes the
    horā lord), so an evaluation is memoised by them. Default varga methods (vargas.varga_sign)."""
    n_steps = int(round((U1 - U0) / SAMPLE_DAYS))
    ts = [U0 + i * SAMPLE_DAYS for i in range(n_steps)] + [U1 - MS_DAY]
    out = {}
    for P in grahas:
        def key(t):
            return (tuple(vg.varga_sign(sky.lon_of(P)(t), K) for K in vg.SHODASHAVARGA),
                    tuple(ut.sign_idx(sky.lon_of(G)(t)) for G in ut.SEVEN))

        edges = []

        def bisect(a, b, ka, kb):
            if b - a <= 1.5 * MS_DAY:
                edges.extend((a - MS_DAY, a, b, b + MS_DAY))
                return
            m = (a + b) / 2
            km = key(m)
            if km != ka:
                bisect(a, m, ka, km)
            if km != kb:
                bisect(m, b, km, kb)
        keys = [key(t) for t in ts]
        for i in range(len(ts) - 1):
            if keys[i] != keys[i + 1]:
                bisect(ts[i], ts[i + 1], keys[i], keys[i + 1])
        seen = {}
        for t in ts + [x for x in edges if U0 <= x < U1]:
            k = key(t)
            if k not in seen:
                seen[k] = {S_: vimshopaka_at(sky, t, P, S_, vs) for S_ in ut.VIMSHOPAKA_SCHEMES}
        for S_ in ut.VIMSHOPAKA_SCHEMES:
            ns = {v[S_][0] for v in seen.values()}
            vis = {K: {v[S_][1][K] for v in seen.values()} for K in vg.scheme_weights(S_)}
            out[(S_, P)] = (ns, vis)
    return out


def dump_shape(by_scheme):
    """IR-BT §9's "vimshopaka_day_range" shape of a vimshopaka_day_range_of result."""
    return {S_: {P: {"score": [r["score"]["lo"], r["score"]["hi"]], "grades": r["grades"],
                     "contributions": [[c["varga"], c["weight"], c["vishwa"]["lo"], c["vishwa"]["hi"]]
                                       for c in r["contributions"]]}
                 for P, r in by_graha.items()}
            for S_, by_graha in by_scheme.items()}


def _fixture():
    with open(FIXTURE, encoding="utf-8") as f:
        return {v["id"]: v for v in json.load(f)["vectors"]}


def _ymd(inp):
    dt = inp["dateTime"]
    return dt["year"], dt["month"], dt["day"]


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §10.4: the window and the sky
# ---------------------------------------------------------------------------------------------------------------------

# IR-BT §10.4 "Over it (SWE)": (graha, at U0, at U1) as the spec prints them; the start of 03-16 is the end of 03-15.
# Each value is checked to half a unit of its last printed decimal.
SKY_0315 = [("Sa", "Vi 0.0169", "Le 29.9377"), ("Mo", "Aq 2.28", "Aq 17.28"), ("Su", "Pi 0.76", "Pi 1.75"),
            ("Ma", "Le 5.55", "Le 5.27"), ("Me", "Aq 15.02", "Aq 14.58"), ("Ju", "Le 9.32", "Le 9.20"),
            ("Ve", "Ar 15.32", "Ar 16.42")]
SKY_0316 = [("Mo", "Aq 17.28", "Pi 2.49"), ("Su", "Pi 1.75", "Pi 2.75"), ("Ma", "Le 5.27", "Le 4.9985"),
            ("Me", "Aq 14.58", "Aq 14.23"), ("Ju", "Le 9.20", "Le 9.09"), ("Ve", "Ar 16.42", "Ar 17.51"),
            ("Sa", "Le 29.94", "Le 29.86")]


def _printed(text):
    """'Le 4.9985' -> (sign index, degrees in the sign, half a unit of the last decimal)."""
    sign, deg = text.split()
    return _vec.SIGNS.index(sign), float(deg), 0.5 * 10.0 ** -len(deg.partition(".")[2])


def _crossing_ist(res, sky, P):
    """The IST clock reading (UTC-encoded ms) of P's one D1 sign change in the window, bisected to below 1 ms: the
    elapsed time from U0 added to the window's start reading u0 + 5 h 30 min."""
    a, b = res["U0"], res["U1"]
    f = sky.lon_of(P)
    s0 = ut.sign_idx(f(a))
    while b - a > 0.1 * MS_DAY:
        m = (a + b) / 2
        if ut.sign_idx(f(m)) == s0:
            a = m
        else:
            b = m
    return res["u0_ms"] + (b - res["U0"]) * 86400000 + 330 * 60000


def test_va2_window_and_sky():
    """IR-BT §10.4: the windows are the IST civil days [D-1 18:30Z, D 18:30Z); the seven grahas' positions at their
    ends; the only D1 changes are Saturn's (Leo from 05:07:39 IST on 03-15) and the Moon's (Pisces from 20:04:48 IST
    on 03-16), IST clock readings (UTC + 5:30) truncated to the second, whose AC §1.4.7 labels read 05:07:39.289 and
    20:04:48.614; no station inside either window at 15-min steps."""
    c = Checker("IR-BT VA2 §10.4 window and sky")
    astro.init()
    for ymd, table, mover, ist, label_ms in (((1980, 3, 15), SKY_0315, "Sa", (5, 7, 39), 289),
                                             ((1980, 3, 16), SKY_0316, "Mo", (20, 4, 48), 614)):
        res, sky = chennai_day(ymd)
        c.eq("%s window" % (ymd,), (res["u0_ms"], res["u1_ms"]),
             (utc_ms(ymd[0], ymd[1], ymd[2] - 1, 18, 30), utc_ms(*ymd, 18, 30)))
        for P, *ends in table:
            for tag, t, (sg, deg, tol) in zip(("U0", "U1"), (res["U0"], res["U1"]), map(_printed, ends)):
                x = sky.lon_of(P)(t)
                c.eq("%s %s sign at %s" % (ymd, P, tag), ut.sign_idx(x), sg)
                c.close("%s %s at %s" % (ymd, P, tag), x - 30 * sg, deg, tol)
        movers = [P for P in ut.SEVEN if ut.sign_idx(sky.lon_of(P)(res["U0"])) != ut.sign_idx(sky.lon_of(P)(res["U1"]))]
        c.eq("%s the one D1 change" % (ymd,), movers, [mover])
        # IR-BT §10.4, exactly: the reading truncated to the second, and the AC §1.4.7 label (UT1-elapsed ms added to
        # the window's start) truncated to the ms. The crossings are 0.05 and 0.18 ms past those ms, and the bisection
        # overshoots by under 0.1 ms. A UT1 clock (UT1 - UTC about +0.47 s) would read 05:07:39.757 and 20:04:49.079.
        at = _crossing_ist(res, sky, mover)
        c.eq("%s %s D1 change (IST, truncated to the second)" % (ymd, mover), int(at // 1000),
             utc_ms(*ymd, *ist) // 1000)
        c.eq("%s %s D1 change (IST label, truncated to the ms)" % (ymd, mover), int(at), utc_ms(*ymd, *ist) + label_ms)
        n = int(round((res["U1"] - res["U0"]) * 96))
        signs = {P: {sky.speed_of(P)(res["U0"] + i / 96.0) > 0 for i in range(n + 1)} for P in ut.SEVEN}
        c.eq("%s no station at 15-min steps" % (ymd,), [P for P in ut.SEVEN if len(signs[P]) > 1], [])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §10.4 VA2-D-01 … D-03, as the spec prints them
# ---------------------------------------------------------------------------------------------------------------------


def _range(cell):
    """'10.0–12.8' or '10' -> (lo, hi) as floats."""
    lo, _, hi = cell.partition("–")
    return float(lo), float(hi or lo)


def _spec_band(x):
    """IR-BT §10.4 VA2-D-03: "every score in [5, 10) is someGood, in [10, 15] mediocre"."""
    return "someGood" if 5 <= x < 10 else "mediocre" if 10 <= x <= 15 else None


def _check_record(c, tag, got, score, grades, vishwa=None):
    c.eq(tag + " score", (got["score"]["lo"], got["score"]["hi"]), score)
    c.eq(tag + " grades", got["grades"], grades)
    if vishwa is not None:
        c.eq(tag + " vishwa", [(x["varga"], x["vishwa"]["lo"], x["vishwa"]["hi"]) for x in got["contributions"]],
             vishwa)


def test_va2_d01_spec_table():
    """IR-BT §10.4 VA2-D-01 (1980-03-16, shadvarga, every graha), read from the spec's table: score, grades and the
    viśva lo-hi of each varga in the record's order D1, D2, D3, D9, D12, D30 with weights 6, 2, 4, 5, 2, 1."""
    c = Checker("IR-BT VA2-D-01 (spec table)")
    text = _vec.read_spec(os.path.join("redesign", "IR-BT.md"))
    head, rows = _vec.md_table_after(text, "**VA2-D-01**", header=True)
    c.eq("table header", head, ["P", "score", "grades", "D1", "D2", "D3", "D9", "D12", "D30"])
    astro.init()
    res, sky = chennai_day((1980, 3, 16))
    got = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"])["shadvarga"]
    c.eq("grahas", list(got), [r[0] for r in rows])
    for r in rows:
        P = r[0]
        _check_record(c, P, got[P], _range(r[1]), [g.strip() for g in r[2].split(",")],
                      [(K,) + tuple(int(x) for x in _range(cell)) for K, cell in zip(head[3:], r[3:])])
        c.eq(P + " weights", [(x["varga"], x["weight"]) for x in got[P]["contributions"]],
             [("D1", 6), ("D2", 2), ("D3", 4), ("D9", 5), ("D12", 2), ("D30", 1)])
    c.done()


def test_va2_d02_spec_text():
    """IR-BT §10.4 VA2-D-02 (1980-03-15, shadvarga): Saturn 5.75-12.0, someGood and mediocre, viśva D1 5-10, D2 5,
    D3 5-10, D9 7-20, D12 5-10, D30 10 (12.0 in Virgo, 5.75 in Leo); Jupiter 8.6-9.0 (its D30 lord Saturn's D1 sign
    moves: Mitra 15 in Virgo, Śatru 7 in Leo)."""
    c = Checker("IR-BT VA2-D-02 (spec text)")
    astro.init()
    res, sky = chennai_day((1980, 3, 15))
    got = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"])["shadvarga"]
    _check_record(c, "Sa", got["Sa"], (5.75, 12.0), ["someGood", "mediocre"],
                  [("D1", 5, 10), ("D2", 5, 5), ("D3", 5, 10), ("D9", 7, 20), ("D12", 5, 10), ("D30", 10, 10)])
    c.eq("Ju score", (got["Ju"]["score"]["lo"], got["Ju"]["score"]["hi"]), (8.6, 9.0))
    c.eq("Ju D30 vishwa (Śatru 7, Mitra 15)",
         [(x["vishwa"]["lo"], x["vishwa"]["hi"]) for x in got["Ju"]["contributions"] if x["varga"] == "D30"], [(7, 15)])
    c.done()


def test_va2_d03_spec_table():
    """IR-BT §10.4 VA2-D-03 (all four schemes, both days), read from the spec's table: score lo-hi and the grades
    (letters where more than one; otherwise the one band of [5, 10) someGood or [10, 15] mediocre)."""
    c = Checker("IR-BT VA2-D-03 (spec table)")
    text = _vec.read_spec(os.path.join("redesign", "IR-BT.md"))
    head, rows = _vec.md_table_after(text, "**VA2-D-03**", header=True)
    c.eq("table header", head,
         ["P", "03-15 shad", "sapta", "dasa", "shodasa", "03-16 shad", "sapta", "dasa", "shodasa"])
    astro.init()
    for day, cols in (((1980, 3, 15), range(1, 5)), ((1980, 3, 16), range(5, 9))):
        res, sky = chennai_day(day)
        got = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"])
        c.eq("%s schemes" % (day,), list(got), ut.VIMSHOPAKA_SCHEMES)
        for r in rows:
            P = r[0]
            for S_, col in zip(ut.VIMSHOPAKA_SCHEMES, cols):
                m = re.fullmatch(r"([\d.]+–[\d.]+)(?: ([smw](?:,[smw])*))?", r[col])
                lo, hi = _range(m.group(1))
                if m.group(2):
                    grades = [BANDS[x] for x in m.group(2).split(",")]
                else:
                    c.eq("%s %s %s one band" % (day, S_, P), _spec_band(lo), _spec_band(hi))
                    grades = [_spec_band(lo)]
                _check_record(c, "%s %s %s" % (day, S_, P), got[S_][P], (lo, hi), grades)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# test/fixtures/external/IR-BT.json: VA2-D-01 … D-03 field by field
# ---------------------------------------------------------------------------------------------------------------------


def _check_fixture_day(c, tag, inp, settings, expected):
    """One fixture day: score, grades and every contribution [varga, weight, lo, hi] equal; scoresTaken (every distinct
    score of the evaluations) equal to the distinct scores of the dual computation."""
    res, sky = chennai_day(_ymd(inp), ut.settings())
    vs = ut.vimshopaka_settings(settings)
    got = dump_shape(ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"], settings))
    grahas = sorted({P for by_graha in expected.values() for P in by_graha}, key=ut.PLANET_IDS.index)
    taken = dual(sky, res["U0"], res["U1"], grahas, vs)
    for S_, by_graha in expected.items():
        for P, rec in by_graha.items():
            for key, val in rec.items():
                if key == "scoresTaken":
                    c.eq("%s %s %s scoresTaken (dual)" % (tag, S_, P), sorted(n / 40 for n in taken[(S_, P)][0]), val)
                else:
                    c.eq("%s %s %s %s" % (tag, S_, P, key), got[S_][P][key], val)
    return res


def test_va2_fixture_vectors():
    """Every VA2 vector of test/fixtures/external/IR-BT.json, field by field, and VA2-D-01's listed and unlisted
    UT-7.2 keys."""
    c = Checker("IR-BT VA2 fixture")
    fx = _fixture()
    c.eq("the fixture's VA2 vectors", sorted(i for i in fx if i.startswith("VA2-")), VA2_IDS)
    astro.init()
    for vid in ("VA2-D-01", "VA2-D-02"):
        v = fx[vid]
        res = _check_fixture_day(c, vid, v["input"], v["settings"], v["expected"])
        m = re.match(r"\[(\d+)-(\d+)-(\d+) (\d+):(\d+)Z, (\d+)-(\d+)-(\d+) (\d+):(\d+)Z\)", v["window"])
        g = [int(x) for x in m.groups()]
        c.eq(vid + " window", (res["u0_ms"], res["u1_ms"]), (utc_ms(*g[:5]), utc_ms(*g[5:])))
        if "indeterminate" in v:
            keys = set(ut.analyse(res, CHENNAI)["indeterminate"])
            c.eq(vid + " listed", [k for k in v["indeterminate"]["listed"] if k not in keys], [])
            c.eq(vid + " not listed", [k for k in v["indeterminate"]["notListed"] if k in keys], [])
    for day in fx["VA2-D-03"]["days"]:
        _check_fixture_day(c, "VA2-D-03 %s" % (_ymd(day["input"]),), day["input"], {}, day["expected"])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §6.1 rules: the dual computation and the consequences
# ---------------------------------------------------------------------------------------------------------------------


# The record's order of each scheme's vargas (IR-BT §6.1 "Contributions"), from V §7.1: the table's rows; the
# santhanamTable Saptavarga in Santhanam's printed sequence, "Shadvarga order with D7 appended".
RECORD_ORDER = {
    ("shadvarga", "santhanamTable"): ["D1", "D2", "D3", "D9", "D12", "D30"],
    ("saptavarga", "santhanamTable"): ["D1", "D2", "D3", "D9", "D12", "D30", "D7"],
    ("saptavarga", "chapter6Order"): ["D1", "D2", "D3", "D7", "D9", "D12", "D30"],
    ("dasavarga", "santhanamTable"): ["D1", "D2", "D3", "D7", "D9", "D10", "D12", "D16", "D30", "D60"],
    ("shodasavarga", "santhanamTable"): ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27",
                                         "D30", "D40", "D45", "D60"],
}
RECORD_ORDER.update({(S_, "chapter6Order"): v for (S_, _w), v in list(RECORD_ORDER.items()) if S_ != "saptavarga"})


def _check_rules(c, tag, res, sky, overrides, keys=None):
    """IR-BT §6.1 on one window under `overrides`: schemes and grahas in order; the dual computation; the grades of the
    scores, lowest band first; viśvas integers 0-20 in the record's order; the working chart's score inside; the Σ
    bounds; and with `keys` (the UT-7.2 indeterminate list, default settings) lo < hi iff the key is listed and more
    than one grade iff its .grade is."""
    vs = ut.vimshopaka_settings(overrides)
    grahas = ut.PLANET_IDS if vs["vargas.vimshopaka.includeNodes"] else ut.SEVEN
    got = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"], overrides)
    c.eq(tag + " schemes", list(got), ut.VIMSHOPAKA_SCHEMES)
    duals = dual(sky, res["U0"], res["U1"], grahas, vs)
    bands = ut.GRADE_BANDS[vs["vargas.vimshopaka.grading"]]
    for S_ in ut.VIMSHOPAKA_SCHEMES:
        c.eq("%s %s grahas" % (tag, S_), list(got[S_]), grahas)
        weights = vg.scheme_weights(S_, vs["vargas.vimshopaka.saptavargaWeights"])
        for P in grahas:
            r, t = got[S_][P], "%s %s %s" % (tag, S_, P)
            ns, vis = duals[(S_, P)]
            c.eq(t + " score = dual extremes", (r["score"]["lo"], r["score"]["hi"]), (min(ns) / 40, max(ns) / 40))
            c.eq(t + " grades = the dual scores' grades",
                 r["grades"], sorted({vg.vimshopaka_grade(n / 40, vs["vargas.vimshopaka.grading"]) for n in ns},
                                     key=bands.index))
            c.eq(t + " contributions = the record's vargas and weights",
                 [(x["varga"], x["weight"]) for x in r["contributions"]],
                 [(K, weights[K]) for K in RECORD_ORDER[(S_, vs["vargas.vimshopaka.saptavargaWeights"])]])
            c.eq(t + " vishwa = dual extremes", {x["varga"]: (x["vishwa"]["lo"], x["vishwa"]["hi"])
                                                 for x in r["contributions"]},
                 {K: (min(v), max(v)) for K, v in vis.items()})
            c.eq(t + " vishwa integers 0-20", all(type(v) is int and 0 <= v <= 20 for x in r["contributions"]
                                                  for v in x["vishwa"].values()), True)
            c.eq(t + " scores are n / 40", all(40 * x == int(40 * x) for x in r["score"].values()), True)
            n_w = vimshopaka_at(sky, res["working"]["jd"], P, S_, vs)[0]
            c.eq(t + " the working chart's score inside", r["score"]["lo"] <= n_w / 40 <= r["score"]["hi"], True)
            c.eq(t + " Σ bounds", (sum(x["weight"] * x["vishwa"]["lo"] for x in r["contributions"]) / 20
                                   <= r["score"]["lo"],
                                   r["score"]["hi"]
                                   <= sum(x["weight"] * x["vishwa"]["hi"] for x in r["contributions"]) / 20),
                 (True, True))
            if keys is not None:
                key = "vargas.vimshopaka.%s.%s" % (S_, P)
                c.eq(t + " lo < hi iff listed", r["score"]["lo"] < r["score"]["hi"], key in keys)
                c.eq(t + " grades > 1 iff .grade listed", len(r["grades"]) > 1, key + ".grade" in keys)
    return got


def test_va2_rules_defaults():
    """IR-BT §6.1 under the defaults on both §10.4 days, with the UT-7.2 keys of the same chart."""
    c = Checker("IR-BT VA2 rules (defaults)")
    astro.init()
    for ymd in ((1980, 3, 15), (1980, 3, 16)):
        res, sky = chennai_day(ymd)
        keys = set(ut.analyse(res, CHENNAI)["indeterminate"])
        _check_rules(c, str(ymd), res, sky, None, keys)
    c.done()


VARIANT_SETTINGS = [  # IR-BT §11 item 4 and §9's VA2 leaves
    {"vargas.vimshopaka.includeNodes": True},
    {"vargas.vimshopaka.dignityMode": "exaltMtOwnFull"},
    {"vargas.vimshopaka.grading": "santhanam8"},
    {"vargas.vimshopaka.horaSpecial": True},
    {"vargas.vimshopaka.saptavargaWeights": "chapter6Order"},
]


def test_va2_rules_variants():
    """IR-BT §6.1 under includeNodes (Rāhu and Ketu ranged after Saturn), exaltMtOwnFull (viśva 0 in debilitation),
    santhanam8 (eight bands), horaSpecial and chapter6Order, on 1980-03-16."""
    c = Checker("IR-BT VA2 rules (variants)")
    astro.init()
    res, sky = chennai_day((1980, 3, 16))
    base = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"])
    for ov in VARIANT_SETTINGS:
        got = _check_rules(c, str(ov), res, sky, ov)
        key = next(iter(ov))
        if key == "vargas.vimshopaka.includeNodes":
            c.eq("includeNodes keeps the seven's records", {S_: {P: got[S_][P] for P in ut.SEVEN} for S_ in got}, base)
        if key == "vargas.vimshopaka.grading":
            c.eq("santhanam8 changes only the grades", {S_: {P: dict(r, grades=None) for P, r in g.items()}
                                                        for S_, g in got.items()},
                 {S_: {P: dict(r, grades=None) for P, r in g.items()} for S_, g in base.items()})
            c.eq("santhanam8 grades are its own", {x for g in got.values() for r in g.values() for x in r["grades"]}
                 <= set(ut.GRADE_BANDS["santhanam8"]), True)
        if key == "vargas.vimshopaka.saptavargaWeights":
            c.eq("chapter6Order changes only saptavarga", {S_: got[S_] for S_ in got if S_ != "saptavarga"},
                 {S_: base[S_] for S_ in base if S_ != "saptavarga"})
    with_debilitation = ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"],
                                                   {"vargas.vimshopaka.dignityMode": "exaltMtOwnFull"})
    zeros = [(S_, P) for S_, g in with_debilitation.items() for P, r in g.items()
             if any(x["vishwa"]["lo"] == 0 for x in r["contributions"])]
    c.eq("exaltMtOwnFull: some viśva 0 (debilitation) on 03-16", len(zeros) > 0, True)
    try:
        ut.vimshopaka_day_range_of(sky, res["U0"], res["U1"], {"vargas.vimshopaka.grading": "bphs5"})
        c.eq("an unknown grading refused", "accepted", "ValueError")
    except ValueError:
        c.eq("an unknown grading refused", True, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# IR-BT §9: the dump key
# ---------------------------------------------------------------------------------------------------------------------

CASE = {"id": "VA2-Chennai", "jd_ut": 2444314.75, "lat": CHENNAI["lat"], "lon": CHENNAI["lon"], "alt": 0.0,
        "tz_offset_hours": 5.5}  # 1980-03-16 06:00 UT, 11:30 at the case's offset


def test_va2_dump():
    """IR-BT §9: "vimshopaka_day_range" is VA2 over UT-12's window (U0 = JDN - 0.5 - o/24, U1 = U0 + 1) of the case's
    chart bodies, in the dump's shape (schemes in order, grahas in CANON order, contributions in the record's order),
    every score bound n / 40."""
    c = Checker("IR-BT VA2 dump")
    ext = {"sensitivity-window-ext": dump._resolve("sensitivity-window-ext")}
    delta_t = swe.deltat(CASE["jd_ut"])
    out = dump.dump_case(dict(CASE, delta_t=delta_t), ext, dump.core_variants())
    got = out["sensitivity-window-ext"]["vimshopaka_day_range"]
    ymd, U0, U1, _noon = ut.case_window(CASE)
    c.eq("UT-12 date", ymd, (1980, 3, 16))
    c.eq("U0 = JDN - 0.5 - o/24", U0, 2444315 - 0.5 - 5.5 / 24)
    c.eq("U1 = U0 + 1", U1, U0 + 1)
    with dump_settings.case_scope(CASE):
        swe.set_delta_t_userdef(delta_t)
        try:
            astro.init()
            s = ut.settings()
            ref = ut.vimshopaka_day_range_of(ut.ChartSky(s, CASE["lat"], CASE["lon"], 0.0), U0, U1)
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    c.eq("= vimshopaka_day_range_of in the dump's shape", got, dump_shape(ref))
    c.eq("schemes", list(got), ut.VIMSHOPAKA_SCHEMES)
    c.eq("grahas", [list(g) for g in got.values()], [ut.SEVEN] * 4)
    c.eq("Moon shadvarga (VA2-D-01's day, a UT-12 window)", got["shadvarga"]["Mo"]["score"], [9.2, 12.3])
    c.eq("serialises", json.loads(json.dumps(got, allow_nan=False)) == got, True)
    c.done()
