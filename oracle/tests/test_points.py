"""Oracle tests for points.py: special points and argalā, docs/spec/points.md (P), package E9 (+O).

Expected values come only from test/fixtures/external/E9.json (published values, plus the fixture's labelled
'derivedFromRule' / 'contrast' hand applications) and from hand derivations of the spec text written out below, never
from the TypeScript engine (whose sources for this package were not read).

Run: python -I -m pytest oracle/tests/test_points.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import math
import os
import random
import re

import _vec
from _vec import Checker, SIGNS


import swisseph as swe

import astro
import dump
import dump_registry as reg
import dump_settings as ds
import jaimini
import points as P
import vargas as V

SPEC = _vec.read_spec("points.md")
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E9.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
# Each vector test owns a fixed list of fixture ids and checks that it read every one (order-independent: the coverage
# test only asserts that the lists partition E9.json).
OWNED = {
    "test_indu_vectors": ["E9-IL-%02d" % i for i in range(1, 9)],
    "test_bhrigu_vectors": ["E9-BB-%02d" % i for i in range(1, 7)],
    "test_yogi_vectors": ["E9-YG-%02d" % i for i in range(1, 5)],
    "test_sphuta_vectors": ["E9-SP-01", "E9-SP-02"],
    "test_khara_vectors": ["E9-KH-01", "E9-KH-02", "E9-KH-03"],
    "test_pushkara_vectors": ["E9-PU-%02d" % i for i in range(1, 15)],
    "test_argala_vectors": ["E9-AR-%02d" % i for i in range(1, 10)],
}

ARC_SEC = 1.0 / 3600.0

astro.init()


class _Owned:
    """Fetches the vectors a test owns (OWNED[test]) and records which were read."""

    def __init__(self, test):
        self.ids, self.used = OWNED[test], set()

    def __call__(self, vid):
        if vid not in self.ids:
            raise KeyError("%s is not owned by this test" % vid)
        self.used.add(vid)
        return VEC[vid]

    def check(self, c):
        c.eq("every owned vector read", [i for i in self.ids if i not in self.used], [])


def _deg(x):
    return x["deg"] if isinstance(x, dict) else x


def _jd(iso):
    """'1996-12-07T05:04:00Z' (UTC; UT1 − UTC < 0.9 s is far inside every chart tolerance) -> JD UT."""
    m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)Z", iso)
    y, mo, d, h, mi, se = (int(g) for g in m.groups())
    return swe.julday(y, mo, d, h + mi / 60.0 + se / 3600.0)


def _settings_from(patch):
    """A fixture settings patch {dotted path: value} -> points.settings() overrides (+ the sky overrides)."""
    patch = dict(patch or {})
    sky = {}
    if "core.ayanamsa.mode" in patch:
        sky["core.ayanamsa.mode"] = patch.pop("core.ayanamsa.mode")
    return P.settings(patch), sky


def _chart(vec):
    """(lons, asc, settings) of a fixture 'birth' under its settings."""
    b = vec["input"]["birth"]
    s, sky = _settings_from(vec["input"]["settings"])
    lons, asc = P.chart_positions(_jd(b["ut"]), b["place"]["lat"], b["place"]["lon"], 0.0, s, sky)
    astro.init()
    return lons, asc, s


def _synthetic_lons(signs):
    """Test scaffolding for signs-only vectors: every body at the middle (15°) of its sign. Only the natures read
    degrees (Moon's paksha, Mercury's tie rule); each such vector states which nature it needs, checked below."""
    return {p: 30.0 * s + 15.0 for p, s in signs.items()}


# ------------------------------------------------------------------ P §1 Indu Lagna


def test_indu_vectors():
    c = Checker("E9 Indu Lagna (IL-01..08)")
    _vec_ = _Owned("test_indu_vectors")
    for vid in ("E9-IL-01", "E9-IL-02"):
        v = _vec_(vid)
        r = P.indu(_deg(v["input"]["As"]), _deg(v["input"]["Mo"]))
        c.eq(vid + " sign", r["sign"], v["expected"]["sign"])
        c.close(vid + " lon", r["lon"], _deg(v["expected"]["lon"]), v["tolerance"]["lonDeg"], angle=True)
        c.eq(vid + " ruleId", (r["ruleId"], r["degreeRule"]), ("points.indu.kala", "points.indu.moonDegree"))
    v = _vec_("E9-IL-03")
    lons, asc, _s = _chart(v)
    r = P.indu(asc, lons["Mo"])
    c.eq("E9-IL-03 sign", r["sign"], v["expected"]["sign"])
    c.close("E9-IL-03 lon", r["lon"], _deg(v["expected"]["lon"]), v["tolerance"]["lonDeg"], angle=True)
    for vid in ("E9-IL-04", "E9-IL-05", "E9-IL-06", "E9-IL-07", "E9-IL-08"):
        v = _vec_(vid)
        inp, exp = v["input"], v["expected"]
        lagnas = inp.get("lagnaSignCandidates", [inp.get("lagnaSign")])
        for ls in lagnas:
            r = P.indu_from_signs(ls, inp["moonSign"])
            tag = "%s (Lagna %s)" % (vid, SIGNS[ls])
            c.eq(tag + " 9th-from-Lagna lord", r["ninthFromLagna"]["lord"], exp["ninthFromLagnaLord"])
            c.eq(tag + " 9th-from-Moon lord", r["ninthFromMoon"]["lord"], exp["ninthFromMoonLord"])
            c.eq(tag + " k", r["k"], exp["k"])
            c.eq(tag + " r", r["r"], exp["r"])
            c.eq(tag + " sign", r["sign"], exp["sign"])
    _vec_.check(c)
    c.done()


def test_indu_rules():
    """P §1.1 and §11.2, hand-derived. NB: §11.2 writes the Scorpio-9th case as 'Lagna or Moon in Cn'; the 9th sign from
    Cn is Pi (Cn Le Vi Li Sc Sg Cp Aq Pi), so the Scorpio-9th reference is Pi (reported as a spec slip)."""
    c = Checker("Indu Lagna rules (P §1.1, §11.2)")
    # kalā table parsed from the spec text
    rows = _vec.md_table_after(SPEC, "### 1.1 Rule", header=True)
    head, body = rows
    c.eq("kalā table", {g: int(k) for g, k in zip(head[1:], body[0][1:])}, P.KALA)
    # Aquarius 9th (from Ge) -> Saturn, kalā 1 (North Star ORC-L2)
    r = P.indu_from_signs(2, 2)  # Lagna Ge, Moon Ge: 9th Aq both -> Sa + Sa = 2 -> r 2 -> Cn
    c.eq("Aq 9th lord", (r["ninthFromLagna"]["sign"], r["ninthFromLagna"]["lord"], r["ninthFromLagna"]["kala"]),
         (10, "Sa", 1))
    c.eq("Ge/Ge: k, r, sign", (r["k"], r["r"], r["sign"]), (2, 2, 3))
    r = P.indu_from_signs(2, 0)  # Lagna Ge (Sa 1), Moon Ar (9th Sg, Ju 10): 11 -> 11th from Ar = Aq
    c.eq("Ge/Ar: lords, k, r, sign", (r["ninthFromLagna"]["lord"], r["ninthFromMoon"]["lord"], r["k"], r["r"],
                                      r["sign"]), ("Sa", "Ju", 11, 11, 10))
    # Scorpio 9th (from Pi) -> Mars, kalā 6
    r = P.indu_from_signs(11, 11)  # 6 + 6 = 12 -> r 12 -> the sign before the Moon: Aq
    c.eq("Sc 9th lord", (r["ninthFromMoon"]["sign"], r["ninthFromMoon"]["lord"], r["ninthFromMoon"]["kala"]),
         (7, "Ma", 6))
    c.eq("Pi/Pi: k, r, sign (remainder 0 -> 12)", (r["k"], r["r"], r["sign"]), (12, 12, 10))
    r = P.indu_from_signs(3, 3)  # Cn: 9th is Pi (Ju 10), not Sc
    c.eq("Cn 9th is Pi / Ju", (r["ninthFromLagna"]["sign"], r["ninthFromLagna"]["lord"]), (11, "Ju"))
    # Aq 9th lord is Sa and Sc 9th lord is Ma (single lordship, never Ra/Ke): over every pair
    bad = []
    for ls in range(12):
        for ms in range(12):
            r = P.indu_from_signs(ls, ms)
            if not (0 <= r["sign"] <= 11 and 1 <= r["r"] <= 12 and 2 <= r["k"] <= 60):
                bad.append((ls, ms, "range"))
            if r["ninthFromLagna"]["lord"] in ("Ra", "Ke") or r["ninthFromMoon"]["lord"] in ("Ra", "Ke"):
                bad.append((ls, ms, "node"))
            if (r["sign"] - ms) % 12 != (r["r"] - 1) % 12:
                bad.append((ls, ms, "inclusive count"))
    c.eq("all 144 (lagnaSign, moonSign) pairs", bad, [])
    # degree: the Moon's degree within its sign (§1.3); a Moon exactly at a sign start keeps d = 0
    r = P.indu(292.0, 180.0)  # Lagna Cp (9th Vi, Me 8), Moon Li 0° (9th Ge, Me 8): 16 -> 4 -> Cp
    c.eq("Moon Li 0° -> IL Cp 0°", (r["sign"], r["lon"]), (9, 270.0))
    # §1.3 guard (P §11.2): Moon at the float just below Ar 30°; Lagna Le (9th Ar, Ma 6), Moon Ar (9th Sg, Ju 10):
    # 16 -> r 4 -> Cn. The plain sum 90 + 29.999999999999996 rounds to 120.0 (Le 0°), so the guard sets 120 - 1e-12.
    mo = 30.0 - 2.0 ** -48
    c.eq("largest float below 30 is in Ar", P.split(mo), (0, mo))
    c.eq("unguarded sum leaves Cn", 90 + mo, 120.0)
    r = P.indu(4 * 30.0 + 10.0, mo)
    c.eq("guard: k, r, sign", (r["k"], r["r"], r["sign"]), (16, 4, 3))
    c.eq("guard: lon = 120 - 1e-12, inside Cn", (r["lon"], P.sign_of(r["lon"])), (120 - 1e-12, 3))
    # Indu in Pi with the Moon at the float just below its sign's end: where the plain sum 330 + dMo is exactly 360
    # (e.g. Lagna Ar, Moon Ta: 9th Sg Ju 10 + 9th Cp Sa 1 = 11 -> r 11 -> Pi), the guard keeps it at 360 - 1e-12.
    hits = []
    for ls in range(12):
        for ms in range(12):
            m = math.nextafter(30.0 * (ms + 1), 0.0)
            rr = P.indu(30.0 * ls + 15.0, m)
            if rr["sign"] == 11 and 330 + P.split(m)[1] == 360.0:
                hits.append((SIGNS[ls], SIGNS[ms], rr["lon"], P.sign_of(rr["lon"])))
    c.eq("IL in Pi with a plain sum of 360 occurs (Lagna Ar, Moon Ta among them)",
         len(hits) > 0 and ("Ar", "Ta") in {(h[0], h[1]) for h in hits}, True)
    c.eq("guard: every such IL is 360 - 1e-12, still Pi", sorted({(h[2], h[3]) for h in hits}), [(360 - 1e-12, 11)])
    c.done()


# ------------------------------------------------------------------ P §2 Bhṛgu Bindu


def test_bhrigu_vectors():
    c = Checker("E9 Bhrigu Bindu (BB-01..06)")
    _vec_ = _Owned("test_bhrigu_vectors")
    for vid in ("E9-BB-01", "E9-BB-02", "E9-BB-06"):
        v = _vec_(vid)
        r = P.bhrigu_bindu(_deg(v["input"]["Ra"]), _deg(v["input"]["Mo"]))
        c.eq(vid + " sign", r["sign"], v["expected"]["sign"])
        c.close(vid + " lon", r["lon"], _deg(v["expected"]["lon"]), v["tolerance"]["lonDeg"], angle=True)
    for vid in ("E9-BB-03", "E9-BB-04", "E9-BB-05"):
        v = _vec_(vid)
        lons, _asc, s = _chart(v)
        c.eq(vid + " node type", s["core.nodes.type"], v["input"]["settings"]["core.nodes.type"])
        r = P.bhrigu_bindu(lons["Ra"], lons["Mo"])
        c.eq(vid + " sign", r["sign"], v["expected"]["sign"])
        c.close(vid + " lon", r["lon"], _deg(v["expected"]["lon"]), v["tolerance"]["lonDeg"], angle=True)
        if vid == "E9-BB-05":  # the forward arc exceeds 180° (P §2: the nearer-midpoint reading is excluded)
            c.eq(vid + " arc > 180", r["arc"] > 180.0, True)
    _vec_.check(c)
    c.done()


def test_bhrigu_rules():
    c = Checker("Bhrigu Bindu rules (P §2, §11.2)")
    c.eq("Mo == Ra -> arc 0, BB = Ra", (P.bhrigu_bindu(100.0, 100.0)["arc"], P.bhrigu_bindu(100.0, 100.0)["lon"]),
         (0.0, 100.0))
    c.eq("arc 180 exactly -> Ra + 90", P.bhrigu_bindu(350.0, 170.0)["lon"], 80.0)
    c.eq("forward arc across 0° (Ra Pi 20°, Mo Ar 10°)", P.bhrigu_bindu(350.0, 10.0)["lon"], 0.0)
    c.eq("forward arc > 180 (Ra Ar 10°, Mo Pi 20°)", P.bhrigu_bindu(10.0, 350.0)["lon"], 180.0)
    rnd = random.Random(9)
    worst = 0.0
    for _ in range(20000):
        ra, mo = rnd.uniform(0, 360), rnd.uniform(0, 360)
        r = P.bhrigu_bindu(ra, mo)
        worst = max(worst, abs(P.norm(r["lon"] - ra) - r["arc"] / 2))
    c.eq("norm(BB − Ra) == arc/2 within 1e-12 (20000 random)", worst <= 1e-12, True)
    c.done()


# ------------------------------------------------------------------ P §3 Yogī / Avayogī


def test_yogi_vectors():
    c = Checker("E9 Yogi / Avayogi (YG-01..04)")
    _vec_ = _Owned("test_yogi_vectors")
    for vid in ("E9-YG-01", "E9-YG-02"):
        v = _vec_(vid)
        tol = v["tolerance"]["lonDeg"]
        y = P.yogi(_deg(v["input"]["Su"]), _deg(v["input"]["Mo"]))
        a = P.avayogi(y, v["input"]["settings"]["points.avayogi"])
        c.eq(vid + " yogi sign", y["sign"], v["expected"]["yogi"]["sign"])
        c.close(vid + " yogi lon", y["lon"], _deg(v["expected"]["yogi"]["lon"]), tol, angle=True)
        c.eq(vid + " avayogi sign", a["sign"], v["expected"]["avayogi"]["sign"])
        c.close(vid + " avayogi lon", a["lon"], _deg(v["expected"]["avayogi"]["lon"]), tol, angle=True)
    v = _vec_("E9-YG-03")
    exp = v["expected"]
    y = P.yogi(_deg(v["input"]["Su"]), _deg(v["input"]["Mo"]))
    c.eq("YG-03 yogi sign", y["sign"], exp["yogi"]["sign"])
    c.close("YG-03 yogi lon", y["lon"], _deg(exp["yogi"]["lon"]), v["tolerance"]["lonDeg"], angle=True)
    c.eq("YG-03 yogi nakshatra/planet/duplicate", (y["nakshatra"], y["yogiPlanet"], y["duplicateYogi"]),
         (exp["yogi"]["nakshatra"], exp["yogi"]["planet"], exp["yogi"]["duplicate"]))
    a6 = P.avayogi(y, "sixthNakshatra")
    e6 = exp["avayogi"]["sixthNakshatra"]
    c.eq("YG-03 sixthNakshatra", (a6["nakshatra"], a6["avayogiPlanet"], a6["lon"], a6["sign"]),
         (e6["nakshatra"], e6["planet"], e6["lon"], e6["sign"]))
    c.eq("YG-03 plus186d40 planet", P.avayogi(y, "plus186d40")["avayogiPlanet"], exp["avayogi"]["plus186d40"]["planet"])
    v = _vec_("E9-YG-04")
    exp, tol = v["expected"], v["tolerance"]["lonDeg"]
    y = P.yogi(_deg(v["input"]["Su"]), _deg(v["input"]["Mo"]))
    a = P.avayogi(y, v["input"]["settings"]["points.avayogi"])
    c.eq("YG-04 yogi sign/nak/planet", (y["sign"], y["nakshatra"], y["yogiPlanet"]),
         (exp["yogi"]["sign"], exp["yogi"]["nakshatra"], exp["yogi"]["planet"]))
    c.close("YG-04 yogi lon", y["lon"], _deg(exp["yogi"]["lon"]), tol, angle=True)
    c.eq("YG-04 avayogi sign/nak/planet", (a["sign"], a["nakshatra"], a["avayogiPlanet"]),
         (exp["avayogi"]["sign"], exp["avayogi"]["nakshatra"], exp["avayogi"]["planet"]))
    c.close("YG-04 avayogi lon", a["lon"], _deg(exp["avayogi"]["lon"]), tol, angle=True)
    _vec_.check(c)
    c.done()


def test_yogi_rules():
    c = Checker("Yogi / Avayogi rules (P §0.2, §3)")
    c.eq("280/3 float64", repr(P.YOGI_ADD), "93.33333333333333")
    c.eq("560/3 float64", repr(P.AVAYOGI_ADD), "186.66666666666666")
    # P §3.2 examples: Yogī point in Dhaniṣṭhā within Cp -> Ma / Sa; in Uttarāṣāḍhā within Cp -> Su / Sa;
    # Uttara Phalgunī in Le and Pūrva Bhādrapada in Pi give the same graha twice.
    for lon, exp in ((295.0, ("Ma", "Sa")), (272.0, ("Su", "Sa")), (148.0, ("Su", "Su")), (331.0, ("Ju", "Ju"))):
        y = P.yogi(lon - P.YOGI_ADD, 0.0)
        c.eq("Yogi at %.1f: planet / duplicate" % lon, (y["yogiPlanet"], y["duplicateYogi"]), exp)
    # P §3.3: 14 nakshatras ≡ 5 (mod 9): the Avayogī graha is the same under both rules (random, away from boundaries)
    rnd = random.Random(31)
    bad, n = [], 0
    while n < 20000:
        su, mo = rnd.uniform(0, 360), rnd.uniform(0, 360)
        y = P.yogi(su, mo)
        frac = (y["lon"] * 27 / 360) % 1.0
        if frac < 1e-9 or frac > 1 - 1e-9:
            continue
        n += 1
        a, b = P.avayogi(y, "plus186d40"), P.avayogi(y, "sixthNakshatra")
        if a["avayogiPlanet"] != b["avayogiPlanet"] or a["nakshatra"] != (y["nakshatra"] + 14) % 27:
            bad.append((su, mo))
    c.eq("Avayogi graha identical under both rules (20000 random)", bad, [])
    # the default reports the nakshatra that contains its own point
    y = P.yogi(10.0, 20.0)
    a = P.avayogi(y, "plus186d40")
    c.eq("avayogi nakshatra contains its point", a["nakshatra"], P.nak(a["lon"]))
    try:
        P.avayogi(y, "seventhNakshatra")
        c.eq("unknown avayogi rule raises", False, True)
    except ValueError:
        c.eq("unknown avayogi rule raises", True, True)
    c.done()


# ------------------------------------------------------------------ P §4 sphuṭas


def test_sphuta_vectors():
    c = Checker("E9 Beeja / Kshetra (SP-01..02)")
    _vec_ = _Owned("test_sphuta_vectors")
    for vid in ("E9-SP-01", "E9-SP-02"):
        v = _vec_(vid)
        lons = {p: _deg(x) for p, x in v["input"].items()}
        tol = v["tolerance"]["lonDeg"]
        for key, fn in (("beeja", P.beeja), ("kshetra", P.kshetra)):
            r = fn(lons)
            c.eq("%s %s sign" % (vid, key), r["sign"], v["expected"][key]["sign"])
            c.close("%s %s lon" % (vid, key), r["lon"], _deg(v["expected"][key]["lon"]), tol, angle=True)
    _vec_.check(c)
    c.done()


# ------------------------------------------------------------------ P §5 khara


def test_khara_vectors():
    c = Checker("E9 64th navamsa / 22nd drekkana (KH-01..03)")
    _vec_ = _Owned("test_khara_vectors")
    for vid in ("E9-KH-01", "E9-KH-02", "E9-KH-03"):
        v = _vec_(vid)
        r = P.khara(_deg(v["input"]["lon"]))
        for key in ("navamsa64", "drekkana22"):
            if key in v["expected"]:
                c.eq("%s %s" % (vid, key), r[key], v["expected"][key])
    _vec_.check(c)
    c.done()


def test_khara_rules():
    c = Checker("khara rules (P §5, §11.2)")
    # the spec's float examples: the +3 / +7 form keeps the displayed D9 / D3, the λ + 210° shortcut does not
    lam = 3.333333333333333
    c.eq("Ar 3°20′ (float) D9 = Ar", P.d9_sign(lam), 0)
    c.eq("Ar 3°20′ (float) 64th navamsa = Cn", P.khara(lam)["navamsa64"]["sign"], 3)
    c.eq("shortcut D9(norm(λ+210)) = Le (differs)", (P.norm(lam + 210), P.d9_sign(P.norm(lam + 210))),
         (213.33333333333334, 4))
    lam = 9.999999999999998
    c.eq("Ar 10° − ulp: D3P = Ar, 22nd drekkana = Sc", (P.d3p_sign(lam), P.khara(lam)["drekkana22"]["sign"]), (0, 7))
    c.eq("shortcut D3P(norm(λ+210)) = Pi (differs)", (P.norm(lam + 210), P.d3p_sign(P.norm(lam + 210))), (220.0, 11))
    # D9 and D3P agree with vargas.py (the displayed vargas), whatever the sign
    rnd = random.Random(5)
    bad = []
    for _ in range(5000):
        lam = rnd.uniform(0, 360)
        if P.d9_sign(lam) != V.varga_sign(lam, "D9") or P.d3p_sign(lam) != V.varga_sign(lam, "D3"):
            bad.append(lam)
    c.eq("D9 / D3P = vargas.py D9 / D3 (5000 random)", bad, [])
    # invariant away from part boundaries: the 64th navamsa / 22nd drekkana hold λ + 210°
    bad, n = [], 0
    while n < 20000:
        lam = rnd.uniform(0, 360)
        f9, f3 = (lam * 27 / 90) % 1.0, (lam / 10) % 1.0  # position inside the 3°20′ / 10° part
        if min(f9, 1 - f9) < 1e-9 or min(f3, 1 - f3) < 1e-9:
            continue
        n += 1
        k = P.khara(lam)
        if (k["navamsa64"]["sign"] != P.d9_sign(P.norm(lam + 210))
                or k["drekkana22"]["sign"] != P.d3p_sign(P.norm(lam + 210))):
            bad.append(lam)
    c.eq("navamsa64 = D9(λ+210), drekkana22 = D3P(λ+210) (20000 random)", bad, [])
    # BPHS 44.38-39 reading: the 22nd drekkana is the 8th sign (0-10°), its 5th (10-20°) or its 9th (20-30°)
    for d, add in ((5.0, 7), (15.0, 11), (25.0, 3)):
        for s in range(12):
            got = P.khara(30.0 * s + d)["drekkana22"]["sign"]
            c.eq("22nd drekkana of %s %g°" % (SIGNS[s], d), got, (s + add) % 12)
    # lords are single Parashari lords: Ar 1° -> 22nd drekkana Sc (Ma, never Ke); Aq -> Sa (never Ra)
    c.eq("lord of Sc / Aq", (P.khara(1.0)["drekkana22"]["lord"], P.sign_lord(10)), ("Ma", "Sa"))
    c.done()


# ------------------------------------------------------------------ P §6 Puṣkara


def test_pushkara_vectors():
    c = Checker("E9 Pushkara navamsa (PU-01..14)")
    _vec_ = _Owned("test_pushkara_vectors")
    for i in range(1, 15):
        vid = "E9-PU-%02d" % i
        v = _vec_(vid)
        c.eq("%s %s" % (vid, v["input"]["lon"]["printed"]), P.pushkara(_deg(v["input"]["lon"])),
             v["expected"]["pushkara"])
    _vec_.check(c)
    c.done()


def test_pushkara_rules():
    c = Checker("Pushkara rules (P §6, §11.2)")
    sec = ARC_SEC
    for label, lon, exp in (("Ar 20°00′00″", 20.0, True), ("Ar 19°59′59″", 20.0 - sec, False),
                            ("Cn 10°00′00″", 100.0, False), ("Cn 3°20′01″", 90.0 + 10.0 / 3 + sec, False),
                            ("Ar 26°40′01″", 80.0 / 3 + sec, True), ("Ar 29°59′59″", 30.0 - sec, True),
                            ("Cn 93.33333333333333 (float below 3°20′)", 93.33333333333333, True)):
        c.eq(label, P.pushkara(lon), exp)
    c.eq("Cn 93.33333333333333: d below 3°20′, D9 Cn", (V.split_longitude(93.33333333333333)[1] < 10.0 / 3,
                                                        P.d9_sign(93.33333333333333)), (True, 3))
    # the degree ranges stated in P §6, sampled at part midpoints, per element (half-open intervals)
    ranges = {0: [(20.0, 70.0 / 3), (80.0 / 3, 30.0)], 1: [(20.0 / 3, 10.0), (40.0 / 3, 50.0 / 3)],
              2: [(50.0 / 3, 20.0), (70.0 / 3, 80.0 / 3)], 3: [(0.0, 10.0 / 3), (20.0 / 3, 10.0)]}
    bad = []
    for s in range(12):
        for k in range(9):
            d = (k + 0.5) * 10.0 / 3
            exp = any(lo <= d < hi for lo, hi in ranges[s % 4])
            if P.pushkara(30.0 * s + d) != exp:
                bad.append((SIGNS[s], k))
    c.eq("degree ranges of P §6 (108 navamsa midpoints)", bad, [])
    # the Puṣkara navāṃśa signs of P §6: fire Li Sg, earth Pi Ta, air Pi Ta, water Cn Vi
    names = {0: {6, 8}, 1: {11, 1}, 2: {11, 1}, 3: {3, 5}}
    bad = [(SIGNS[s], k) for s in range(12) for k in P.PUSHKARA_SET[s % 4]
           if P.d9_sign(30.0 * s + (k + 0.5) * 10.0 / 3) not in names[s % 4]]
    c.eq("Puṣkara navāṃśa signs", bad, [])
    c.eq("12 signs x 2 = 24 Puṣkara navāṃśas of 108",
         sum(P.pushkara(30.0 * s + (k + 0.5) * 10.0 / 3) for s in range(12) for k in range(9)), 24)
    c.done()


# ------------------------------------------------------------------ P §7 argalā


def _entry(ref, houses):
    for e in ref["entries"]:
        if e["houses"] == houses:
            return e
    raise KeyError(houses)


def _check_entries(c, tag, ref, expected):
    for e in expected:
        got = _entry(ref, e["houses"])
        for k in ("signs", "givers", "obstructors", "outcome"):
            if k in e:
                c.eq("%s %s %s" % (tag, e["houses"], k), got[k], e[k])


def _argala_from_signs(signs, ref_sign, patch):
    s = P.settings(patch)
    lons = _synthetic_lons(signs)
    mal = P.malefics(lons, s)
    planets = {p: x for p, x in signs.items() if p != "As"}
    return P.argala_reference(ref_sign, planets, mal, s["points.argala.ketuReversal"],
                              s["points.argala.rahuReversal"]), mal


def test_argala_vectors():
    c = Checker("E9 argala (AR-01..09)")
    _vec_ = _Owned("test_argala_vectors")
    # AR-01 Santhanam's chart, reference = Lagna; every reversal state gives the same (no node in Aries)
    v = _vec_("E9-AR-01")
    signs = v["input"]["signs"]
    ref_sign = P.kth(signs["As"], v["input"]["reference"])
    for patch in ({}, {"points.argala.ketuReversal": True},
                  {"points.argala.ketuReversal": True, "points.argala.rahuReversal": True}):
        r, mal = _argala_from_signs(signs, ref_sign, patch)
        tag = "AR-01 %s" % (sorted(patch) or "default")
        c.eq(tag + " Moon waxing (as the vector states)", not mal["Mo"], v["input"]["moonWaxing"])
        c.eq(tag + " reversed", r["reversed"], v["expected"]["reversed"])
        _check_entries(c, tag, r, v["expected"]["entries"])
        outs = {str(e["houses"]).replace(" ", ""): e["outcome"] for e in r["entries"]}
        c.eq(tag + " outcomes (derivedFromRule)", outs, v["derivedFromRule"]["outcomes"])
    # whole-chart path: house 1 of argala() is the same record
    full = P.argala(signs["As"], 0, {p: x for p, x in signs.items() if p != "As"},
                    P.malefics(_synthetic_lons(signs), P.settings()))
    c.eq("AR-01 via argala() reference 1", full["byReference"][0]["entries"],
         _argala_from_signs(signs, ref_sign, {})[0]["entries"])
    # AR-02 Rahu reversal (both flags), and the hand-applied contrast
    v = _vec_("E9-AR-02")
    signs = v["input"]["signs"]
    ref_sign = P.kth(signs["As"], v["input"]["reference"])
    c.eq("AR-02 reference sign", ref_sign, v["input"]["referenceSign"])
    r, _ = _argala_from_signs(signs, ref_sign, v["input"]["settings"])
    c.eq("AR-02 reversed / by", (r["reversed"], r["reversedBy"]),
         (v["expected"]["reversed"], v["expected"]["reversedBy"]))
    _check_entries(c, "AR-02", r, v["expected"]["entries"])
    con = v["contrast"]["ketuReversal false, or ketuReversal true with rahuReversal false"]
    for patch in ({}, {"points.argala.ketuReversal": True}, {"points.argala.rahuReversal": True}):
        r, _ = _argala_from_signs(signs, ref_sign, patch)
        tag = "AR-02 contrast %s" % (sorted(patch) or "default")
        c.eq(tag + " reversed", r["reversed"], con["reversed"])
        _check_entries(c, tag, r, con["entries"])
    # AR-03 PVR example (completion = test scaffolding; only the asserted entries are read)
    v = _vec_("E9-AR-03")
    signs = dict(v["input"]["signsPublished"], **v["input"]["completion"])
    r, _ = _argala_from_signs(signs, v["input"]["referenceSign"], {})
    c.eq("AR-03 reversed", r["reversed"], v["expected"]["reversed"])
    _check_entries(c, "AR-03", r, v["expected"]["entries"])
    # AR-04 / AR-05: counted signs at a Ketu reference
    for vid in ("E9-AR-04", "E9-AR-05"):
        v = _vec_(vid)
        R, occ = v["input"]["referenceSign"], v["input"]["occupantsOfReference"]
        exp = v["expected"]
        obstr = exp.get("obstructionSigns") or v.get("derivedFromRule", {}).get("obstructionSigns")
        for patch in v["input"]["settings"]:
            s = P.settings(patch)
            rev, by = P.reversal(occ, s["points.argala.ketuReversal"], s["points.argala.rahuReversal"])
            tag = "%s %s" % (vid, sorted(patch))
            c.eq(tag + " reversed", rev, exp["reversed"])
            if "reversedBy" in exp:
                c.eq(tag + " reversedBy", by, exp["reversedBy"])
            c.eq(tag + " argala signs", {k: P.count(R, int(k), rev) for k in exp["argalaSigns"]}, exp["argalaSigns"])
            c.eq(tag + " obstruction signs", {k: P.count(R, int(k), rev) for k in obstr}, obstr)
            # and through argala_reference on a chart with only Ketu/Rahu placed
            planets = {"Ke": R, "Ra": (R + 6) % 12}
            rr = P.argala_reference(R, planets, {"Ke": True, "Ra": True}, s["points.argala.ketuReversal"],
                                    s["points.argala.rahuReversal"])
            got = {str(e["houses"][0]): e["signs"][0] for e in rr["entries"][:4]}
            c.eq(tag + " entry signs", {k: got[k] for k in exp["argalaSigns"]}, exp["argalaSigns"])
    # AR-06 vipareeta vs 1 graha in the 11th; AR-07 two malefics only; AR-08 vipareeta vs 3 grahas in the 11th (tie)
    for vid in ("E9-AR-06", "E9-AR-07", "E9-AR-08"):
        v = _vec_(vid)
        signs = v["input"]["signs"]
        r, _ = _argala_from_signs(signs, P.kth(signs["As"], v["input"]["reference"]), v["input"]["settings"])
        c.eq(vid + " reversed", r["reversed"], v["expected"]["reversed"])
        _check_entries(c, vid, r, v["expected"]["entries"])
    # AR-09 PVR Exercise 16: the published table on all 12 houses (Ketu reversal), and two hand-applied contrasts that
    # change one named house each (every other house still reads as published)
    v = _vec_("E9-AR-09")
    signs = v["input"]["signs"]
    planets = {p: x for p, x in signs.items() if p != "As"}
    mal = P.malefics(_synthetic_lons(signs), P.settings())
    rows = v["expected"]["houses"]
    c.eq("AR-09 houses 1..12", sorted(rows, key=int), [str(h) for h in range(1, 13)])

    def table(patch):
        s = P.settings(patch)
        res = P.argala(signs["As"], signs["As"], planets, mal, s["points.argala.ketuReversal"],
                       s["points.argala.rahuReversal"])
        return {str(r["reference"]): r for r in res["byReference"][:12]}

    def check_table(tag, got, want):
        for h, row in want.items():
            ref = got[h]
            c.eq("%s house %s sign / reversed / by" % (tag, h), (ref["sign"], ref["reversed"], ref["reversedBy"]),
                 (row["sign"], row["reversed"], row.get("reversedBy")))
            pairs = [e for e in ref["entries"] if e["rule"] != P.VIPAREETA_RULE]
            c.eq("%s house %s argala" % (tag, h), {str(e["houses"][0]): e["givers"] for e in pairs}, row["argala"])
            c.eq("%s house %s virodhargala" % (tag, h), {str(e["houses"][1]): e["obstructors"] for e in pairs},
                 row["virodhargala"])

    got = table(v["input"]["settings"])
    check_table("AR-09", got, rows)
    c.eq("AR-09 vipareeta givers at every house (derivedFromRule)",
         [_entry(got[h], [3, 11])["givers"] for h in sorted(got, key=int)],
         [v["derivedFromRule"]["vipareetaGivers"]] * 12)
    for name, con in v["contrast"].items():
        check_table("AR-09 contrast %s" % name, table(con["settings"]), dict(rows, **con["houses"]))
        c.eq("AR-09 contrast %s differs from the published rows" % name,
             [h for h in con["houses"] if con["houses"][h] == rows[h]], [])
    _vec_.check(c)
    c.done()


# Santhanam's chart (E9-AR-01 signs) as a fixture chart: hand-derived argalā of P §7 under the three reversal states.
SANTHANAM = {"Su": 1, "Me": 1, "Mo": 2, "Ra": 2, "Ma": 3, "Ke": 8, "Sa": 9, "Ju": 10, "Ve": 11}


def _hand(rows):
    """[(houses, signs, givers, obstructors, outcome)] x 5 -> comparable dicts."""
    return [{"houses": h, "signs": s, "givers": g, "obstructors": o, "outcome": out} for h, s, g, o, out in rows]


# reference Sg (house 9, holds Ketu)
SG_PLAIN = _hand([([2, 12], [9, 7], ["Sa"], [], "argala"), ([4, 10], [11, 5], ["Ve"], [], "argala"),
                  ([11, 3], [6, 10], [], ["Ju"], "none"), ([5, 9], [0, 4], [], [], "none"),
                  ([3, 11], [10, 6], [], [], "none")])
SG_REVERSED = _hand([([2, 12], [7, 9], [], ["Sa"], "none"), ([4, 10], [5, 11], [], ["Ve"], "none"),
                     ([11, 3], [10, 6], ["Ju"], [], "argala"), ([5, 9], [4, 0], [], [], "none"),
                     ([3, 11], [6, 10], [], ["Ju"], "none")])
# reference Ge (house 3, holds Rahu)
GE_PLAIN = _hand([([2, 12], [3, 1], ["Ma"], ["Su", "Me"], "obstructed"), ([4, 10], [5, 11], [], ["Ve"], "none"),
                  ([11, 3], [0, 4], [], [], "none"), ([5, 9], [6, 10], [], ["Ju"], "none"),
                  ([3, 11], [4, 0], [], [], "none")])
GE_REVERSED = _hand([([2, 12], [1, 3], ["Su", "Me"], ["Ma"], "argala"), ([4, 10], [11, 5], ["Ve"], [], "argala"),
                     ([11, 3], [4, 0], [], [], "none"), ([5, 9], [10, 6], ["Ju"], [], "argala"),
                     ([3, 11], [0, 4], [], [], "none")])


def _strip(entries):
    return [{k: e[k] for k in ("houses", "signs", "givers", "obstructors", "outcome")} for e in entries]


def test_argala_fixture_chart():
    c = Checker("argala fixture chart, three reversal states (P §7.4, §11.2)")
    lons = _synthetic_lons(SANTHANAM)
    mal = P.malefics(lons, P.settings())
    states = {"none": (False, False), "ketu": (True, False), "nodes": (True, True)}
    expect = {"none": (SG_PLAIN, GE_PLAIN, None, None), "ketu": (SG_REVERSED, GE_PLAIN, "Ke", None),
              "nodes": (SG_REVERSED, GE_REVERSED, "Ke", "Ra")}
    default = P.argala(0, 4, SANTHANAM, mal)
    for name, (ke, ra) in states.items():
        res = P.argala(0, 4, SANTHANAM, mal, ke, ra)
        c.eq(name + " mode", res["reversal"], name)
        refs = res["byReference"]
        c.eq(name + " references", [r["reference"] for r in refs], list(range(1, 13)) + ["AL"])
        c.eq(name + " reference signs", [r["sign"] for r in refs], list(range(12)) + [4])
        sg_exp, ge_exp, sg_by, ge_by = expect[name]
        c.eq(name + " Sg (house 9) entries", _strip(refs[8]["entries"]), sg_exp)
        c.eq(name + " Sg reversedBy", refs[8]["reversedBy"], sg_by)
        c.eq(name + " Ge (house 3) entries", _strip(refs[2]["entries"]), ge_exp)
        c.eq(name + " Ge reversedBy", refs[2]["reversedBy"], ge_by)
        c.eq(name + " only node signs reversed", [r["sign"] for r in refs[:12] if r["reversed"]],
             {"none": [], "ketu": [8], "nodes": [2, 8]}[name])
        c.eq(name + " rules / secondary", [(e["rule"], e["secondary"]) for e in refs[0]["entries"]],
             [("points.argala.primary", False)] * 3 + [("points.argala.secondary", True),
                                                      ("points.argala.vipareeta", False)])
        bad = [(r["reference"], e["houses"]) for r in refs for e in r["entries"]
               if e["counts"] != {"givers": len(e["givers"]), "obstructors": len(e["obstructors"])}]
        c.eq(name + " counts", bad, [])
    c.eq("rahuReversal alone = default", P.argala(0, 4, SANTHANAM, mal, False, True), default)
    c.done()


def test_argala_rules():
    c = Checker("argala rules (P §7.3, §7.5)")
    # vipareeta with a benefic in the 3rd: the benefic still obstructs the 11th (P §7.3 [IMPL])
    signs = {"Su": 1, "Me": 1, "Mo": 5, "Ma": 2, "Sa": 2, "Ra": 2, "Ve": 2, "Ke": 8, "Ju": 10}
    mal = P.malefics(_synthetic_lons(signs), P.settings())
    r = P.argala_reference(0, signs, mal)
    c.eq("3 malefics + Ve in 3rd: [11,3]", (_entry(r, [11, 3])["givers"], _entry(r, [11, 3])["obstructors"],
                                            _entry(r, [11, 3])["outcome"]), (["Ju"], ["Ve"], "tie"))
    c.eq("3 malefics + Ve in 3rd: vipareeta [3,11], Ju in the 11th obstructs",
         (_entry(r, [3, 11])["signs"], _entry(r, [3, 11])["givers"], _entry(r, [3, 11])["obstructors"],
          _entry(r, [3, 11])["outcome"]), ([2, 10], ["Ma", "Sa", "Ra"], ["Ju"], "argala"))
    # four malefics (Moon waning counts)
    signs = {"Su": 2, "Mo": 2, "Ma": 2, "Sa": 2, "Me": 4, "Ju": 7, "Ve": 5, "Ra": 9, "Ke": 3}
    lons = _synthetic_lons(signs)
    c.eq("Moon conjunct Sun (elongation 0) is waxing", P.malefics(lons, P.settings())["Mo"], False)
    lons["Mo"] = lons["Su"] - 1.0  # elongation 359° -> waning -> malefic
    mal = P.malefics(lons, P.settings())
    r = P.argala_reference(0, signs, mal)
    c.eq("waning Moon counts: vipareeta givers, 11th (Aq) empty",
         (_entry(r, [3, 11])["givers"], _entry(r, [3, 11])["obstructors"], _entry(r, [3, 11])["outcome"]),
         (["Su", "Mo", "Ma", "Sa"], [], "argala"))
    # P §7.3 / §10 D-18: every graha in the 11th obstructs the vipareeta argalā, whatever its nature (North Star
    # §2.11); the 3rd's malefics meanwhile give argalā to the reference instead of obstructing the 11th (PVR §10.6,
    # P §10 D-13). One-sided: [11,3] has no obstructor here while [3,11] has the 11th's grahas.
    signs = {"Su": 2, "Ma": 2, "Sa": 2, "Me": 1, "Ve": 3, "Mo": 10, "Ju": 10, "Ke": 10, "Ra": 4}
    mal = P.malefics(_synthetic_lons(signs), P.settings())  # Ju (benefic) and Ke (malefic) both obstruct
    r = P.argala_reference(0, signs, mal)
    c.eq("3 vs 3 in the 11th: [11,3] unobstructed, [3,11] tie",
         [(_entry(r, h)["givers"], _entry(r, h)["obstructors"], _entry(r, h)["outcome"]) for h in ([11, 3], [3, 11])],
         [(["Mo", "Ju", "Ke"], [], "argala"), (["Su", "Ma", "Sa"], ["Mo", "Ju", "Ke"], "tie")])
    signs["Ve"] = 10
    r = P.argala_reference(0, signs, mal)
    c.eq("3 vs 4 in the 11th: obstructed",
         (_entry(r, [3, 11])["obstructors"], _entry(r, [3, 11])["outcome"]), (["Mo", "Ju", "Ve", "Ke"], "obstructed"))
    # reversed reference (Ketu in Ar): the vipareeta 3rd is the zodiacal 11th, its obstruction 11th the zodiacal 3rd
    signs = {"Ke": 0, "Ra": 6, "Su": 10, "Ma": 10, "Sa": 10, "Ju": 10, "Ve": 2, "Mo": 3, "Me": 11}
    mal = P.malefics(_synthetic_lons(signs), P.settings())
    r = P.argala_reference(0, signs, mal, True, False)
    c.eq("reversed [3,11] at Ke in Ar", (r["reversed"], _entry(r, [3, 11])["signs"], _entry(r, [3, 11])["givers"],
                                         _entry(r, [3, 11])["obstructors"], _entry(r, [3, 11])["outcome"]),
         (True, [10, 2], ["Su", "Ma", "Sa"], ["Ve"], "argala"))
    # outcome table P §7.5
    c.eq("outcomes", [P.outcome(g, o) for g, o in ((0, 0), (0, 2), (1, 0), (2, 1), (1, 1), (1, 2))],
         ["none", "none", "argala", "argala", "tie", "obstructed"])
    # obstruction counted from the reference, never from the argalā house
    r = P.argala_reference(5, {"Ju": 8, "Sa": 4}, {"Ju": False, "Sa": True})
    c.eq("[4,10] from Vi: Sg gives, Ge obstructs", _entry(r, [4, 10])["signs"], [8, 2])
    c.eq("[2,12] from Vi: Li / Le", (_entry(r, [2, 12])["signs"], _entry(r, [2, 12])["obstructors"]), ([6, 4], ["Sa"]))
    c.done()


# P §10 D-13, one criterion for every source: a source that names the 3rd as the 11th's obstruction place and the
# 3rd's malefics as givers, with no vipareeta exception, reads literally as (b) "they give argalā and still obstruct".
# Each pair below is (an obstruction clause naming the 3rd, a malefics-in-the-3rd clause), as printed in the source:
# Santhanam pp. 311-312, Sharma ch. 31 vv. 2-9, Sastri 1977 (web reproduction), the sutramritam glosses of 1.1.6-1.1.7,
# and docs/NORTH-STAR.md §2.11.
_D13_NO_EXCEPTION = {
    "NorthStar": ("from the 12th, 10th, 3rd, 9th and 11th respectively", "Malefics in the 3rd give vipareeta argala"),
    "BPHS-S": ("obstructors of the Argala will be those in the 10th, 12th and 3rd",
               "3 or more malefics in the 3rd, they will cause Vipareeta Argala"),
    "BPHS-G": ("obstructors of the Argala will be those in the 10th, 12th and 3rd",
               "3, or more malefics in the 3rd they will cause Vipreet Argala"),
    "PSS": ("are counteracted by planets in the 10th, the 12th and the 3rd respectively",
            "Malefics in the 3rd also cause malefic Argala"),
    "JUS-SB": ("10th, 12th and 3rd respectively provide obstruction",
               "more than two malefic planets in 3rd house constitute Argala"),
}

# Santhanam's notes to BPHS 31.2-9 as printed (p. 312: the definition that opens the notes; p. 314: the gloss of
# vipareeta argalā in his Gochara-vedha analogy). P §7.1 counts the gloss for neither D-13 nor D-18: with argala an
# "obstruction", it says an obstruction is eliminated under vipareeta but names no house.
_SANTHANAM_P312 = "'Argala' in Sanskrit is figuratively used to denote an impediment or obstruction"
_SANTHANAM_P314 = ("just as there is Vipareetargala (or Argala itself eliminated), there is also Vipareeta Vedha",
                   "Vipareeta Vedha will prove auspicious eliminating the Vedha or obstruction")


def test_argala_d13_record():
    c = Checker("argala D-13 record: one classification criterion (P §7.3, §10 D-13, §12)")
    with open(os.path.join(_vec.ROOT, "docs", "NORTH-STAR.md"), encoding="utf-8") as f:
        north_star = f.read()
    c.eq("canon clauses verbatim in NORTH-STAR §2.11",
         [s for s in _D13_NO_EXCEPTION["NorthStar"] if s not in north_star], [])
    natural_malefic = {"Su", "Ma", "Sa", "Ra", "Ke"}
    for vid in ("E9-AR-06", "E9-AR-08"):
        v = VEC[vid]
        block = v["disputedByD13"]
        c.eq(vid + " counter-reading sources", sorted(k for k in block if k != "note"),
             sorted(list(_D13_NO_EXCEPTION) + ["Scribd notes (UNVERIFIED)"]))
        for key, clauses in _D13_NO_EXCEPTION.items():
            quote = block.get(key, "")
            c.eq("%s %s quotes both clauses" % (vid, key), [s for s in clauses if s not in quote], [])
            c.eq("%s %s labelled a literal reading, no 'instead of'" % (vid, key),
                 ("literal reading" in quote, "instead of" in quote), (True, False))
        # reading (b) applied by hand: the 11th's grahas give, every graha in the 3rd obstructs; more grahas win
        signs = v["input"]["signs"]
        ref = (signs["As"] + v["input"]["reference"] - 1) % 12
        grahas = ("Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke")
        in_house = {n: [p for p in grahas if signs.get(p) == (ref + n - 1) % 12] for n in (3, 11)}
        g, o = in_house[11], in_house[3]
        verdict = "argala" if len(g) > len(o) else "obstructed" if len(g) < len(o) else "tie"
        m = re.search(r": (\d+) vs (\d+), (argala|obstructed|tie)\.", block["note"])
        c.eq(vid + " note's count = reading (b) by hand", (int(m.group(1)), int(m.group(2)), m.group(3)),
             (len(g), len(o), verdict))
        c.eq(vid + " note: (a) stated outright only by PVR", ("stated outright only by PVR §10.6" in block["note"],
                                                             "PVR §10.6 alone" in block["note"]), (True, False))
        amb = v["ambiguous"]
        c.eq(vid + " ambiguous: Santhanam p. 312 definition and p. 314 gloss as printed",
             (amb.get("BPHS-S note p. 312 (definition)"), amb.get("BPHS-S note p. 314")),
             (_SANTHANAM_P312 + ".", ". ".join(_SANTHANAM_P314) + "."))
        c.eq(vid + " ambiguous: the p. 314 gloss fits D-13 (a) and D-18 (b)",
             bool(re.search(r"D-13 reading \(a\).*D-18 reading \(b\)", amb.get("why p. 314", ""))), True)
        # the oracle's [11,3] (reading (a)) = reading (b) without the 3rd's malefics; here the 3rd holds only natural
        # malefics, so (a) keeps the givers and has no obstructor
        r, _ = _argala_from_signs(signs, ref, v["input"]["settings"])
        e = _entry(r, [11, 3])
        c.eq(vid + " (a) vs (b)", (e["givers"], e["obstructors"], [p for p in o if p not in natural_malefic]),
             (g, [], []))
    rows = _vec.md_table_after(SPEC, "## 10. Readings where sources disagree")
    d13 = [row for row in rows if row[0] == "D-13"]
    c.eq("one D-13 row", len(d13), 1)
    m = re.fullmatch(r"\(a\) (.*); \(b\) (.*); \(c\) (.*); ambiguous, counted for neither: (.*)", d13[0][2])
    a, b, rest, amb = m.groups()
    c.eq("(a) is stated outright only by PVR", ("stated outright only by PVR §10.6" in a, "alone" in a,
                                                [s for s in ("BPHS", "PSS", "JUS-SB", "North Star") if s in a]),
         (True, False, []))
    c.eq("(b) names every no-exception source and the Scribd notes",
         [s for s in ("North Star §2.11", "BPHS verse in both translations", "PSS", "JUS-SB", "Scribd")
          if s not in b], [])
    c.eq("(b) counts BPHS-S by its verse only", "the BPHS verse in both translations (the verse only;" in b, True)
    c.eq("(c) is PYJ only", rest, "silent: PYJ (no vipareeta)")
    c.eq("ambiguous: Santhanam p. 314 gloss read with the p. 312 definition, for (a) or D-18 (b)",
         ("p. 314" in amb, _SANTHANAM_P314[0] in amb, _SANTHANAM_P312 in amb,
          bool(re.search(r"\(\(a\)\).*D-18 \(b\)", amb))), (True, True, True, True))
    c.eq("D-13 reason: stated outright only by PVR", ("stated outright only by PVR §10.6" in d13[0][4],
                                                     "PVR §10.6 alone" in d13[0][4]), (True, False))
    d18 = [row for row in rows if row[0] == "D-18"][0]
    c.eq("D-18 lists the p. 314 gloss as ambiguous",
         'his p. 314 gloss, "Vipareetargala (or Argala itself eliminated)"' in d18[2], True)
    flat = " ".join(SPEC.split())
    s71 = flat[flat.index("### 7.1 Sources"):flat.index("- **PVR §10.5–10.7")]
    c.eq("§7.1 BPHS bullet: the gloss is ambiguous, the D-13 classification is of the verse",
         ("Vipareetargala (or Argala itself eliminated)" in s71, _SANTHANAM_P312 in s71,
          "The gloss is **ambiguous** and is counted for neither." in s71,
          "this classifies the verse only, not Santhanam's notes" in s71), (True, True, True, True))
    reg12 = SPEC[SPEC.index("## 12. UNVERIFIED register"):SPEC.index("## 13. Not implemented")]
    line = reg12[reg12.index("- Whether the 3rd's malefics stop obstructing"):]
    line = line[:line.index("\n- ")]
    c.eq("§12 D-13 entry names every literal source and the ambiguous gloss",
         [s for s in ("only PVR §10.6 says outright", "North Star §2.11", "BPHS verse in both translations", "PSS",
                      "JUS-SB", "Santhanam's p. 314 gloss") if s not in " ".join(line.split())], [])
    c.done()


def test_b03_record():
    """P §0.4 and §7.3 describe strength §B0.3 as strength.md now states it: B0.3 takes functional §1.3 step 4's
    distance abs(λg − λMe) (strength change F4), so no normative section of P may say B0.3 is superseded."""
    c = Checker("strength §B0.3 as cited by P §0.4, §7.3")
    with open(os.path.join(_vec.ROOT, "docs", "spec", "strength.md"), encoding="utf-8") as f:
        strength = f.read()
    b03 = strength[strength.index("### B0.3"):strength.index("**DISPUTED: the Moon")]
    c.eq("B0.3 uses functional §1.3 step 4's distance, no signedDiff",
         ("with the distance of functional §1.3 step 4" in b03, "signedDiff" in b03), (True, False))
    c.eq("strength change F4 adopts abs(λg − λMe)",
         bool(re.search(r"\| F4 \| B0\.3 \| The `nearest` tie distance is functional §1\.3 step 4's "
                        r"d\(g\) = abs\(λg − λMe\)", strength)), True)
    flat = " ".join(SPEC.split())
    normative = flat[:flat.index("## 15. Reconciliation log")]
    c.eq("no normative section says B0.3 is superseded", "supersed" in normative, False)
    c.eq("§0.4 and §7.3 cite F4", ("strength §B0.3 has also used since its change F4" in normative,
                                   "which strength §B0.3 has also used since E7b fix round 1 (strength change F4;"
                                   in normative), (True, True))
    c.done()


def test_natures():
    """P §7.3 malefic(p), hand-derived from functional §1.3 (= strength §B0.3 with the exact distance abs(λg − λMe))."""
    c = Checker("argala natures (P §7.3, functional §1.3)")
    base = {"Su": 100.0, "Mo": 280.0, "Ma": 200.0, "Me": 10.0, "Ju": 15.0, "Ve": 20.0, "Sa": 250.0, "Ra": 50.0,
            "Ke": 230.0}
    m = P.malefics(base, P.settings())
    c.eq("fixed natures", [m[p] for p in ("Su", "Ma", "Sa", "Ra", "Ke", "Ju", "Ve")], [True] * 5 + [False] * 2)
    c.eq("Moon 180° from the Sun exactly: waning (malefic)", m["Mo"], True)
    c.eq("Moon 179.999° from the Sun: waxing", P.malefics(dict(base, Mo=279.999), P.settings())["Mo"], False)
    c.eq("Mercury with Ju and Ve only: benefic", m["Me"], False)
    # Me (Ar) with Su, Ju, Ve: majority 2 benefics : 1 malefic -> benefic; anyMalefic -> malefic
    lons = dict(base, Su=12.0)
    c.eq("majority: Me with Su, Ju, Ve -> benefic", P.malefics(lons, P.settings())["Me"], False)
    c.eq("anyMalefic: Me with Su, Ju, Ve -> malefic",
         P.malefics(lons, P.settings({"strength.common.mercuryRule": "anyMalefic"}))["Me"], True)
    # tie (Ju vs Su): nearest co-tenant decides (Su at 12°, Ju at 15°, Me at 10°)
    lons = dict(base, Su=12.0, Ve=40.0)
    c.eq("tie, nearest = Su -> malefic", P.malefics(lons, P.settings())["Me"], True)
    tie_benefic = P.settings({"strength.common.mercuryTieRule": "benefic"})
    c.eq("tie, mercuryTieRule benefic", P.malefics(lons, tie_benefic)["Me"], False)
    # nodes count for Mercury (DEFAULT true): Me with Rahu only -> malefic; not counted -> benefic
    lons = dict(base, Ju=45.0, Ve=70.0, Ra=5.0, Ke=185.0)
    c.eq("Me with Rahu only -> malefic", P.malefics(lons, P.settings())["Me"], True)
    c.eq("nodesCountForMercury false -> benefic",
         P.malefics(lons, P.settings({"strength.common.nodesCountForMercury": False}))["Me"], False)
    c.eq("key order", list(m), P.PLANET_IDS)
    # nearest tie-break on the exact distance abs(λg − λMe) (functional §1.3 step 4, normative; P §7.3), hand-derived:
    # Me Ge 15° (75.0) with Su, Mo (waxing), Ju, Ra: 2 malefics (Su, Ra) vs 2 benefics (Mo, Ju) -> tie -> nearest.
    # Su at the float just below 76 is 0.9999999999999858 away, Ju at 74 exactly 1.0: Su is nearer -> malefic.
    # (|signedDiff| = norm(d + 180) − 180 rounds Su's distance to 1.0: a false equidistant tie, benefic.)
    lons = {"Su": math.nextafter(76.0, 0.0), "Mo": 80.0, "Ma": 200.0, "Me": 75.0, "Ju": 74.0, "Ve": 130.0,
            "Sa": 300.0, "Ra": 85.0, "Ke": 265.0}
    c.eq("exact distances differ by one ulp", (lons["Su"] - lons["Me"] < abs(lons["Ju"] - lons["Me"])), True)
    mal = P.malefics(lons, P.settings())
    c.eq("Me tie, Su nearer by one ulp -> malefic; Moon waxing", (mal["Me"], mal["Mo"]), (True, False))
    # ... and that decides vipareeta at the Lagna Ar (3rd = Ge holds Su, Me, Ra: 3 malefics)
    signs = {p: P.sign_of(x) for p, x in lons.items()}
    r = P.argala_reference(0, signs, mal)
    c.eq("vipareeta from Ge: Su, Me, Ra; Sa in the 11th (Aq) obstructs, 3 vs 1",
         (_entry(r, [3, 11])["givers"], _entry(r, [3, 11])["obstructors"], _entry(r, [3, 11])["outcome"]),
         (["Su", "Me", "Ra"], ["Sa"], "argala"))
    c.eq("[11,3]: Sa gives, only the benefics Mo, Ju obstruct",
         (_entry(r, [11, 3])["givers"], _entry(r, [11, 3])["obstructors"], _entry(r, [11, 3])["outcome"]),
         (["Sa"], ["Mo", "Ju"], "obstructed"))
    c.done()


# ------------------------------------------------------------------ chart, dump section (P §8, §9)


def _case(**extra):
    case = {"id": "J2000-Ujjain", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0,
            "tz_offset_hours": 5.5, "delta_t": swe.deltat(2451545.0)}
    case.update(extra)
    return case


DUMP_KEYS = ["indu", "bhriguBindu", "yogi", "avayogi", "beeja", "kshetra", "khara", "pushkara", "argala"]


def test_points_ext_shape():
    c = Checker("points-ext shape (P §9)")
    out = P.points_ext(_case())
    astro.init()
    c.eq("keys", list(out), DUMP_KEYS)
    c.eq("indu keys", list(out["indu"]), ["sign", "lon", "k", "r", "ninthFromLagna", "ninthFromMoon"])
    c.eq("indu ninth keys", (list(out["indu"]["ninthFromLagna"]), list(out["indu"]["ninthFromMoon"])),
         (["sign", "lord", "kala"], ["sign", "lord", "kala"]))
    c.eq("bhriguBindu keys", list(out["bhriguBindu"]), ["sign", "lon", "arc"])
    c.eq("yogi keys", list(out["yogi"]), ["sign", "lon", "nakshatra", "planet", "duplicate"])
    c.eq("avayogi keys", list(out["avayogi"]), ["sign", "lon", "nakshatra", "planet"])
    c.eq("sphuta keys", (list(out["beeja"]), list(out["kshetra"])), (["sign", "lon"], ["sign", "lon"]))
    c.eq("khara keys", {x: {k: list(v) for k, v in out["khara"][x].items()} for x in out["khara"]},
         {x: {"navamsa64": ["sign", "lord"], "drekkana22": ["sign", "lord"]} for x in ("As", "Mo")})
    c.eq("pushkara keys", list(out["pushkara"]), ["As", "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"])
    c.eq("pushkara bools", all(isinstance(x, bool) for x in out["pushkara"].values()), True)
    arg = out["argala"]
    c.eq("13 references", [r["reference"] for r in arg], list(range(1, 13)) + ["AL"])
    c.eq("reference keys", {tuple(r) for r in arg}, {("reference", "sign", "reversed", "reversedBy", "entries")})
    c.eq("5 entries each", {len(r["entries"]) for r in arg}, {5})
    c.eq("entry keys", {tuple(e) for r in arg for e in r["entries"]},
         {("houses", "signs", "givers", "obstructors", "rule", "outcome")})
    c.eq("houses order", [e["houses"] for e in arg[0]["entries"]], [[2, 12], [4, 10], [11, 3], [5, 9], [3, 11]])
    # the same chart by hand: J2000 Ujjain, Lagna Ge (house signs from Ge), AL from jaimini.py
    lons, asc = P.chart_positions(2451545.0, 23.1765, 75.7885)
    astro.init()
    c.eq("Lagna Ge", P.sign_of(asc), 2)
    c.eq("house signs", [r["sign"] for r in arg[:12]], [(2 + n) % 12 for n in range(12)])
    c.eq("AL sign = jaimini A1", arg[12]["sign"], jaimini.arudhas(asc, lons)["A1"])
    c.eq("AL sign = jaimini varga_arudhas D1 pada 1",
         arg[12]["sign"], jaimini.varga_arudhas(asc, lons, ["D1"])["D1"]["padas"][0])
    # Indu by hand: Lagna Ge -> 9th Aq (Sa, 1); Moon Li -> 9th Ge (Me, 8); 9 -> 9th from Li = Ge
    c.eq("Moon in Li", P.sign_of(lons["Mo"]), 6)
    c.eq("Indu derivation", (out["indu"]["ninthFromLagna"], out["indu"]["ninthFromMoon"], out["indu"]["k"],
                             out["indu"]["r"], out["indu"]["sign"]),
         ({"sign": 10, "lord": "Sa", "kala": 1}, {"sign": 2, "lord": "Me", "kala": 8}, 9, 9, 2))
    c.eq("Indu lon = 60 + Moon's degree", out["indu"]["lon"], 60.0 + V.split_longitude(lons["Mo"])[1])
    c.eq("avayogi default has a point", out["avayogi"]["lon"] is not None and out["avayogi"]["sign"] is not None, True)
    c.done()


def test_points_ext_variants():
    c = Checker("points-ext variants (P §9)")
    # VARIANTS = the leaves of the spec's sweep patches, and the variant file = the spec's sweep
    block = SPEC[SPEC.index("Variant sweep `oracle/variants/points.json`"):]
    patches = json.loads(re.sub(r"\s+", " ", block[block.index("`{") + 1:block.index("}`") + 1]))["patches"]
    leaves = sorted({leaf for p in patches for leaf in ds.leaf_paths(p)})
    c.eq("VARIANTS = spec sweep leaves", sorted(P.VARIANTS["points-ext"]), leaves)
    with open(os.path.join(_vec.ORACLE, "variants", "points.json"), encoding="utf-8") as f:
        vf = json.load(f)
    c.eq("variants/points.json sections", vf["sections"], ["points-ext"])
    c.eq("variants/points.json patches = spec", vf["patches"], patches)
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    cv = dump.core_variants()
    base = dump.dump_case(_case(), externals, cv)["points-ext"]
    c.eq("default computed", base is not None, True)
    got = {}
    for i, p in enumerate(patches):
        got[i] = dump.dump_case(_case(dump_settings={"calc": p}), externals, cv)["points-ext"]
        c.eq("patch %d computed" % i, got[i] is not None, True)
    c.eq("sixthNakshatra: no point", (got[0]["avayogi"]["lon"], got[0]["avayogi"]["sign"]), (None, None))
    c.eq("sixthNakshatra: nakshatra = Yogi + 5", got[0]["avayogi"]["nakshatra"], (base["yogi"]["nakshatra"] + 5) % 27)
    c.eq("sixthNakshatra: same graha", got[0]["avayogi"]["planet"], base["avayogi"]["planet"])
    c.eq("rahuReversal alone = default", got[3], base)
    c.eq("ketuReversal reverses exactly the Ketu reference(s)",
         [r["reference"] for r in got[1]["argala"] if r["reversed"]],
         [r["reference"] for r in got[1]["argala"] if r["reversedBy"] == "Ke"])
    c.eq("ketuReversal: some reference reversed (every chart has Ketu in a house)",
         any(r["reversed"] for r in got[1]["argala"][:12]), True)
    c.eq("both flags: Rahu reference reversed too", sum(r["reversed"] for r in got[2]["argala"][:12]), 2)
    c.eq("true node moves Bhrigu Bindu", got[4]["bhriguBindu"]["lon"] != base["bhriguBindu"]["lon"], True)
    c.eq("true node leaves Yogi", got[4]["yogi"], base["yogi"])
    # an undeclared leaf nulls the section (never a silent default)
    out = dump.dump_case(_case(dump_settings={"calc": {"points": {"argala": {"tieBreak": "none"}}}}), externals, cv)
    c.eq("undeclared leaf -> null", out["points-ext"], None)
    out = dump.dump_case(_case(dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}}), externals, cv)
    c.eq("ayanamsa patch -> null", out["points-ext"], None)
    c.done()


def test_settings_and_registry():
    c = Checker("points settings / registry")
    c.eq("registered", reg.EXTERNAL["points-ext"], [("points", "points_ext")])
    c.eq("in EXT_KEYS", "points-ext" in reg.EXT_KEYS, True)
    c.eq("defaults", (P.settings()["points.avayogi"], P.settings()["points.argala.ketuReversal"],
                      P.settings()["points.argala.rahuReversal"], P.settings()["points.argala.tieBreak"]),
         ("plus186d40", False, False, "none"))
    for bad in ({"points.avayogi": "x"}, {"points.argala.ketuReversal": "yes"}, {"points.argala.tieBreak": "strength"},
                {"core.nodes.type": "osculating"}):
        try:
            P.settings(bad)
            c.eq("invalid %r raises" % (bad,), False, True)
        except ValueError:
            c.eq("invalid %r raises" % (bad,), True, True)
    try:
        P.settings({"points.pushkara.bhaga": True})
        c.eq("unknown key raises", False, True)
    except KeyError:
        c.eq("unknown key raises", True, True)
    with ds.case_scope(_case(dump_settings={"calc": {"points": {"avayogi": "sixthNakshatra"}}})):
        c.eq("reads the case patch", P.settings()["points.avayogi"], "sixthNakshatra")
    c.eq("Ketu = Rahu + 180 in the chart", (lambda l: P.norm(l[0]["Ra"] + 180) == l[0]["Ke"])(
        P.chart_positions(2451545.0, 23.1765, 75.7885)), True)
    astro.init()
    c.done()


def test_every_vector_checked():
    c = Checker("E9.json coverage")
    c.eq("fixture package", FIX["package"], "E9")
    owned = [i for ids in OWNED.values() for i in ids]
    c.eq("no vector owned twice", len(owned), len(set(owned)))
    c.eq("owned = every fixture vector", sorted(owned), sorted(VEC))
    c.eq("every owner is a test of this module", sorted(n for n in OWNED if not callable(globals().get(n))), [])
    c.eq("46 vectors", len(VEC), 46)
    c.done()
