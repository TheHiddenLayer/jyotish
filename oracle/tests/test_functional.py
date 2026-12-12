"""Oracle tests for functional.py: natural and functional natures, docs/spec/functional.md (FN), package E10a.

Expected values come only from the spec text (FN §1-§4, read from the markdown at test time so a transcription slip in
functional.py shows up) and from test/fixtures/external/E10a.json (external vectors), never from the TypeScript
engine. Hand cases (FN §4 "Unit tests") are the spec's own COMPUTED cases.

Run: python -I -m pytest oracle/tests/test_functional.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import itertools
import json
import math
import os
import random
import re
from fractions import Fraction

import _vec
from _vec import Checker, SIGNS


import swisseph as swe

import astro
import dump
import dump_registry
import dump_settings
import functional as fn
from variants import run as variants

SPEC = _vec.read_spec("functional.md")
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E10a.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn",
              "Aquarius", "Pisces"]
NINE = SEVEN + ["Ra", "Ke"]
VERDICT_SYMBOL = {"+": "auspicious", "+s": "slightlyAuspicious", "0": "neutral", "−": "malefic"}
MERCURY_SETTINGS = [dict(zip(("strength.common.mercuryRule", "strength.common.mercuryTieRule",
                              "strength.common.nodesCountForMercury"), combo))
                    for combo in itertools.product(("majority", "anyMalefic"), ("nearest", "benefic", "malefic"),
                                                   (True, False))]

astro.init()

_ABS = re.compile(r"\s*(\d+)°(?:\s*(\d+)′)?(?:\s*(\d+(?:\.\d+)?)″)?\s*$")


def _deg(text):
    """'180°53′55″' / '311°17′' (absolute) or 'Cp 7°52′' / 'Sc 21°10′23.65″' (in sign) -> degrees."""
    if text[:2] in SIGNS:
        return _vec.sign_dms(text)
    m = _ABS.fullmatch(text)
    if not m:
        raise ValueError("cannot parse longitude %r" % text)
    d, mi, se = m.groups()
    return int(d) + float(mi or 0) / 60.0 + float(se or 0) / 3600.0


def _lons(block):
    """{Su..Ke: λ} from a fixture 'sidereal' block (RaMean/KeMean accepted)."""
    out = {}
    for k, v in block.items():
        key = {"RaMean": "Ra", "KeMean": "Ke"}.get(k, k)
        if key in NINE:
            out[key] = _deg(v)
    assert sorted(out) == sorted(NINE), sorted(out)
    return out


def _s(patch=None):
    return fn.settings(patch or {})


def _abbr(lagna):
    return fn.SIGN_ABBR[lagna]


# ---------------------------------------------------------------------------------------------
# FN §1 natures: external vectors E10a-NAT-01..05
# ---------------------------------------------------------------------------------------------


def test_nat01_raman_orc_b1():
    """E10a-NAT-01: Raman Standard Horoscope; ORC-B1 (Mercury with only the Sun is malefic) under every setting."""
    c = Checker("E10a-NAT-01 Raman ORC-B1")
    v = VEC["E10a-NAT-01"]
    lons = _lons(v["input"]["sidereal"])
    for p, sg in v["input"]["signs"].items():
        c.eq("input sign %s" % p, SIGNS[fn.sign(lons[p])], sg)
    for i, patch in enumerate(v["settings"]):
        nat = fn.chart_natures(lons, _s(patch))
        for p in NINE:
            exp = v["expected"]["byPlanet"][p]
            got = nat[p]
            rid = exp["ruleId"][i] if isinstance(exp["ruleId"], list) else exp["ruleId"]
            c.eq("s%d %s nature" % (i, p), got["nature"], exp["nature"])
            c.eq("s%d %s ruleId" % (i, p), got["ruleId"], rid)
            c.eq("s%d %s coTenants" % (i, p), got["coTenants"], exp["coTenants"])
            c.eq("s%d %s tieBreakUsed" % (i, p), got["tieBreakUsed"], exp["tieBreakUsed"])
        c.eq("s%d warnings" % i, fn.nature_warnings(nat), v["expected"]["warnings"])
    # the printed Subha/Papa column (Ex. 18 p. 39) is the source of the expected natures above
    names = {"Ravi": "Su", "Chandra": "Mo", "Kuja": "Ma", "Budha": "Me", "Guru": "Ju", "Sukra": "Ve", "Sani": "Sa"}
    nat = fn.chart_natures(lons, _s())
    for name, word in v["published"]["Example 18 p. 39"].items():
        c.eq("Ex. 18 %s" % name, nat[names[name]]["nature"], {"Subha": "benefic", "Papa": "malefic"}[word])
    c.done()


def test_nat02_aifas_mercury():
    """E10a-NAT-02: AIFAS-SB chart, Mercury with Sun and Ketu; the Moon's published nature is DISPUTED (Q1)."""
    c = Checker("E10a-NAT-02 AIFAS Mercury")
    v = VEC["E10a-NAT-02"]
    lons = _lons(v["input"]["sidereal"])
    exp = v["expected"]["Me"]
    for i, patch in enumerate(v["settings"]):
        me = fn.chart_natures(lons, _s(patch))["Me"]
        c.eq("s%d Me nature" % i, me["nature"], exp["nature"])
        c.eq("s%d Me coTenants" % i, me["coTenants"], exp["coTenants"][i])
        c.eq("s%d Me ruleId" % i, me["ruleId"], exp["ruleId"][i])
        c.eq("s%d Me tieBreakUsed" % i, me["tieBreakUsed"], exp["tieBreakUsed"])
    # contrast block: the spec default (paksha split, FN §1.2) gives the waning Moon malefic, not AIFAS's benefic
    e = fn.norm360(lons["Mo"] - lons["Su"])
    c.eq("Moon elongation 197°26′", round(e * 60), 197 * 60 + 26)
    c.eq("Moon spec default (contrast.specDefault)", fn.chart_natures(lons, _s())["Mo"]["nature"],
         v["contrast"]["Mo"]["specDefault"].split()[0])
    c.done()


def test_nat03_vpj_tie():
    """E10a-NAT-03: V. P. Jain chart via PyJHora: 1-1 tie, the nearest co-tenant (Jupiter, 8′) decides; warning."""
    c = Checker("E10a-NAT-03 VPJ tie")
    v = VEC["E10a-NAT-03"]
    lons = _lons(v["input"]["sidereal"])
    c.eq("Mercury sign", SIGNS[fn.sign(lons["Me"])], v["input"]["mercurySign"])
    for p, txt in v["input"]["distancesFromMe"].items():
        c.eq("distance %s" % p, round(abs(lons[p] - lons["Me"]) * 60), round(_deg(txt) * 60))
    for i, patch in enumerate(v["settings"]):
        nat = fn.chart_natures(lons, _s(patch))
        exp = v["expected"]["Me"][i]
        for k in ("nature", "ruleId", "coTenants", "tieBreakUsed"):
            c.eq("s%d Me %s" % (i, k), nat["Me"][k], exp[k])
        c.eq("s%d warnings" % i, fn.nature_warnings(nat), v["expected"]["warnings"][i])
    c.done()


def test_nat04_polar_natures():
    """E10a-NAT-04: Drik positions for 2025-12-07 06:30 UT (Krishna Tritiya); natures exist in Tromsø's polar night."""
    c = Checker("E10a-NAT-04 polar natures")
    v = VEC["E10a-NAT-04"]
    lons = _lons(v["input"]["siderealLahiri"])
    exp = v["expected"]["byPlanet"]

    def check(label, nat):
        c.eq("%s 9 keys" % label, list(nat), NINE)
        for p in NINE:
            for k, val in exp[p].items():
                c.eq("%s %s %s" % (label, p, k), nat[p][k], val)

    check("Drik", fn.chart_natures(lons, _s()))
    # the same instant through the oracle's own ephemeris, at Tromsø (the dump path, FN §3)
    pl = v["input"]["place"]
    case = {"id": "NAT-04", "jd_ut": swe.julday(2025, 12, 7, 6.5), "lat": pl["lat"], "lon": pl["lon"], "alt": 0.0,
            "tz_offset_hours": 1.0}
    c.eq("Tromsø 2025-12-07 has no sunrise (polar night, TAD)", astro.hindu_day(case["jd_ut"], pl["lat"], pl["lon"]),
         None)
    out = fn.functional_ext(case)
    got = {p: dict(out["natures"][p]) for p in NINE}
    check("ephemeris", got)
    c.eq("functional 7 keys", list(out["functional"]["byPlanet"]), SEVEN)
    c.eq("no tie warning", out["natureWarnings"], [])
    c.done()


def test_nat05_nodes_malefic():
    """E10a-NAT-05: Rahu and Ketu are natural malefics (BPHS 3.11) in every chart, under every Mercury setting."""
    c = Checker("E10a-NAT-05 nodes")
    v = VEC["E10a-NAT-05"]
    charts = [_lons(VEC[k]["input"][b]) for k, b in (("E10a-NAT-01", "sidereal"), ("E10a-NAT-02", "sidereal"),
                                                     ("E10a-NAT-03", "sidereal"), ("E10a-NAT-04", "siderealLahiri"))]
    rnd = random.Random(10)
    charts += [{p: rnd.uniform(0, 360) for p in NINE} for _ in range(50)]
    for j, lons in enumerate(charts):
        for st in MERCURY_SETTINGS:
            nat = fn.chart_natures(lons, _s(st))
            for p in ("Ra", "Ke"):
                c.eq("chart %d %s %r" % (j, p, st), nat[p], dict(v["expected"][p], decidedBy=None))
    c.done()


# ---------------------------------------------------------------------------------------------
# FN §1 natures: the spec's hand cases (FN §4 "Unit tests") and §1.4 warning text
# ---------------------------------------------------------------------------------------------

_FAR = {"Su": 100.0, "Mo": 130.0, "Ma": 160.0, "Me": 200.0, "Ju": 220.0, "Ve": 250.0, "Sa": 280.0, "Ra": 310.0,
        "Ke": 130.0}  # Ke = Ra + 180; Mercury's sign (Li) holds nobody else


def _chart(**kw):
    d = dict(_FAR)
    d.update(kw)
    return d


def test_unit_natures():
    c = Checker("FN §4 natures hand cases")
    # equidistant tie: Me Ar 15, Su Ar 10, Ve Ar 20, everyone else outside Aries (d = 5 exactly for both)
    lons = _chart(Me=15.0, Su=10.0, Ve=20.0)
    nat = fn.chart_natures(lons, _s())
    c.eq("equidistant coTenants", nat["Me"]["coTenants"], ["Su", "Ve"])
    c.eq("equidistant nature", nat["Me"]["nature"], "benefic")
    c.eq("equidistant ruleId", nat["Me"]["ruleId"], "mercury-tie-nearest-equidistant")
    c.eq("equidistant tieBreakUsed", nat["Me"]["tieBreakUsed"], True)
    c.eq("equidistant warning", fn.nature_warnings(nat),
         [{"code": "NATURE_TIE_BREAK", "severity": "info",
           "data": {"ruleId": "mercury-tie-nearest-equidistant", "decidedBy": None}}])
    # tie rules on the same chart: the setting decides, no warning (FN §1.4)
    for tie, exp in (("benefic", "benefic"), ("malefic", "malefic")):
        n2 = fn.chart_natures(lons, _s({"strength.common.mercuryTieRule": tie}))
        c.eq("tie %s" % tie, (n2["Me"]["nature"], n2["Me"]["ruleId"], n2["Me"]["tieBreakUsed"]),
             (exp, "mercury-tie-" + tie, True))
        c.eq("tie %s no warning" % tie, fn.nature_warnings(n2), [])
    # Moon at e = 180 exactly is waning (malefic); just below is waxing
    c.eq("Moon e=180", fn.chart_natures(_chart(Su=10.0, Mo=190.0), _s())["Mo"]["nature"], "malefic")
    c.eq("Moon e<180", fn.chart_natures(_chart(Su=10.0, Mo=189.999999), _s())["Mo"]["nature"], "benefic")
    c.eq("Moon e=0 (new moon) waxing", fn.chart_natures(_chart(Su=10.0, Mo=10.0), _s())["Mo"]["nature"], "benefic")
    # FN §4 "Moon within rounding behind the Sun" (FN §0 norm360 = astro-core §1.4 norm, always in [0, 360))
    mo_ulp = 100.0 - 2.0 ** -46
    c.eq("100 - 2^-46 is the next double below 100", mo_ulp, math.nextafter(100.0, 0.0))
    c.eq("norm360(-2^-46) = 0", fn.norm360(mo_ulp - 100.0), 0.0)
    c.eq("norm360(-1e-17) = 0", fn.norm360(-1e-17), 0.0)
    c.eq("norm360(360) = 0", fn.norm360(360.0), 0.0)
    c.eq("norm360(-0.0) is +0.0", math.copysign(1.0, fn.norm360(-0.0)), 1.0)
    c.eq("norm360 = astro.norm (edge inputs)",
         [fn.norm360(x) for x in (-2.0 ** -46, -1e-17, -360.0, 720.0, 359.99999999999994, -179.5)],
         [astro.norm(x) for x in (-2.0 ** -46, -1e-17, -360.0, 720.0, 359.99999999999994, -179.5)])
    c.eq("Moon one ulp behind the Sun: e = 0, benefic",
         fn.chart_natures(_chart(Su=100.0, Mo=mo_ulp), _s())["Mo"],
         {"nature": "benefic", "ruleId": "moon-paksha", "coTenants": [], "tieBreakUsed": False, "decidedBy": None})
    c.eq("Moon ruleId", fn.chart_natures(_chart(), _s())["Mo"]["ruleId"], "moon-paksha")
    # sign boundary: Mercury 29.999999 (Aries), Sun 30 (Taurus, half-open) -> no co-tenant
    nat = fn.chart_natures(_chart(Me=29.999999, Su=30.0), _s())
    c.eq("boundary", (nat["Me"]["coTenants"], nat["Me"]["ruleId"], nat["Me"]["nature"]),
         ([], "mercury-alone", "benefic"))
    # nodes off: Mercury with only Rahu
    lons = _chart(Me=315.0)  # Aquarius, Rahu at 310
    for st, exp in (({"strength.common.nodesCountForMercury": False}, ([], "mercury-alone", "benefic")),
                    ({}, (["Ra"], "mercury-majority", "malefic")),
                    ({"strength.common.mercuryRule": "anyMalefic"}, (["Ra"], "mercury-any-malefic", "malefic"))):
        nat = fn.chart_natures(lons, _s(st))
        c.eq("nodes %r" % st, (nat["Me"]["coTenants"], nat["Me"]["ruleId"], nat["Me"]["nature"]), exp)
    # alone under anyMalefic is still mercury-alone (FN §1.3 step 2 precedes step 3)
    nat = fn.chart_natures(_chart(), _s({"strength.common.mercuryRule": "anyMalefic"}))
    c.eq("alone anyMalefic", (nat["Me"]["ruleId"], nat["Me"]["nature"]), ("mercury-alone", "benefic"))
    # nearest with a waxing Moon as the deciding benefic; co-tenant order is PLANET_IDS order
    lons = _chart(Me=195.0, Sa=199.0, Mo=193.0, Su=160.0)  # Libra: Mo (d 2), Sa (d 4); Mo - Su = 33 (waxing)
    nat = fn.chart_natures(lons, _s())
    c.eq("nearest Moon", (nat["Me"]["coTenants"], nat["Me"]["ruleId"], nat["Me"]["nature"]),
         (["Mo", "Sa"], "mercury-tie-nearest", "benefic"))
    c.eq("nearest Moon decidedBy", fn.nature_warnings(nat)[0]["data"]["decidedBy"], "Mo")
    # nearest set with two members of the same nature: decidedBy is the first in PLANET_IDS order
    lons = _chart(Me=195.0, Ma=190.0, Sa=200.0, Ju=185.0, Ve=207.0)  # Libra: Ma, Sa (d 5); Ju (10), Ve (12)
    nat = fn.chart_natures(lons, _s())
    c.eq("same-nature nearest", (nat["Me"]["ruleId"], nat["Me"]["nature"], nat["Me"]["decidedBy"]),
         ("mercury-tie-nearest", "malefic", "Ma"))
    # every non-Mercury graha has an empty co-tenant list and no tie-break
    for p in NINE:
        if p != "Me":
            c.eq("%s basis" % p, (nat[p]["coTenants"], nat[p]["tieBreakUsed"]), ([], False))
    c.done()


def test_warning_text():
    """FN §1.4: the warning record (code, severity, source, data, message) as the spec's table gives it."""
    c = Checker("FN §1.4 NATURE_TIE_BREAK text")
    rows = {r[0]: r[1].strip("`") for r in _vec.md_table_after(SPEC, "### 1.4 Warning `NATURE_TIE_BREAK`")}
    msg_nearest = rows["`message` (`mercury-tie-nearest`)"]
    msg_equi = rows["`message` (equidistant)"]
    c.eq("code", rows["`code`"], "NATURE_TIE_BREAK")
    c.eq("source", rows["`source`"], "functional §1.4")
    c.eq("severity", rows["`severity`"], "info")
    lons = _chart(Me=195.0, Sa=199.0, Mo=193.0, Su=160.0)
    w = fn.nature_warnings(fn.chart_natures(lons, _s()), with_message=True)[0]
    c.eq("message nearest", w["message"], msg_nearest.replace("<Graha>", "Moon"))
    c.eq("source nearest", w["source"], "functional §1.4")
    w = fn.nature_warnings(fn.chart_natures(_chart(Me=15.0, Su=10.0, Ve=20.0), _s()), with_message=True)[0]
    c.eq("message equidistant", w["message"], msg_equi)
    c.eq("no Mercury in names", sorted(fn.ENGLISH), sorted(NINE))
    # hand-worked (FN §1.4, display §2.1): Me Li 15°, Rāhu Li 13° (counted, d 2), Jupiter Li 25° (d 10): Rāhu decides,
    # named by its English name, which is its IAST
    lons = _chart(Me=195.0, Ra=193.0, Ke=13.0, Ju=205.0)
    w = fn.nature_warnings(fn.chart_natures(lons, _s()), with_message=True)[0]
    c.eq("decidedBy Rāhu", w["data"]["decidedBy"], "Ra")
    c.eq("message nearest Rāhu", w["message"], msg_nearest.replace("<Graha>", "Rāhu"))
    c.eq("<Graha> list of the spec names Rāhu", "Rāhu, Ketu" in SPEC and "Saturn, Rahu," not in SPEC, True)
    c.done()


def test_natures_properties():
    """Random charts under all 12 Mercury settings: never throws; FN §1.3 / §1.4 invariants hold; the generator
    reaches every Mercury ruleId except the equidistant one (a hand case above)."""
    c = Checker("FN §1 natures properties")
    rnd = random.Random(20261207)
    seen = set()
    for j in range(3000):
        lons = {p: rnd.uniform(0, 360) for p in NINE}
        if j % 3 == 0:  # crowd Mercury's sign to force ties and majorities
            base = 30.0 * rnd.randrange(12)
            for p in rnd.sample(["Su", "Mo", "Ma", "Ju", "Ve", "Sa", "Ra"], rnd.randint(1, 5)) + ["Me"]:
                lons[p] = base + rnd.uniform(0, 30)
        lons["Ke"] = fn.norm360(lons["Ra"] + 180.0)
        me_by = {}
        for st in MERCURY_SETTINGS:
            nat = fn.chart_natures(lons, _s(st))
            me = nat["Me"]
            me_by[tuple(st.values())] = me
            seen.add(me["ruleId"])
            lab = "chart %d %r" % (j, tuple(st.values()))
            c.eq(lab + " keys", list(nat), NINE)
            c.eq(lab + " co-tenants share Mercury's sign",
                 [g for g in NINE if g != "Me" and fn.sign(lons[g]) == fn.sign(lons["Me"])
                  and (st["strength.common.nodesCountForMercury"] or g not in ("Ra", "Ke"))], me["coTenants"])
            c.eq(lab + " tieBreakUsed", me["tieBreakUsed"], me["ruleId"].startswith("mercury-tie-"))
            c.eq(lab + " warning iff nearest tie", bool(fn.nature_warnings(nat)),
                 me["ruleId"] in ("mercury-tie-nearest", "mercury-tie-nearest-equidistant"))
            mal = sum(1 for g in me["coTenants"] if nat[g]["nature"] == "malefic")
            ben = len(me["coTenants"]) - mal
            if not me["coTenants"]:
                c.eq(lab + " alone", (me["ruleId"], me["nature"]), ("mercury-alone", "benefic"))
            elif st["strength.common.mercuryRule"] == "anyMalefic":
                c.eq(lab + " anyMalefic", (me["ruleId"], me["nature"]),
                     ("mercury-any-malefic", "malefic" if mal else "benefic"))
            elif mal != ben:
                c.eq(lab + " majority", (me["ruleId"], me["nature"]),
                     ("mercury-majority", "malefic" if mal > ben else "benefic"))
            else:
                c.eq(lab + " tie rule", me["ruleId"].startswith("mercury-tie-"), True)
        for nodes in (True, False):  # a majority-malefic Mercury is malefic under anyMalefic too
            if me_by[("majority", "nearest", nodes)]["nature"] == "malefic":
                c.eq("chart %d nodes %s majority => anyMalefic" % (j, nodes),
                     me_by[("anyMalefic", "nearest", nodes)]["nature"], "malefic")
    c.eq("ruleIds reached", sorted(seen), sorted(["mercury-alone", "mercury-majority", "mercury-any-malefic",
                                                  "mercury-tie-nearest", "mercury-tie-benefic",
                                                  "mercury-tie-malefic"]))
    c.done()


def _section(text, start, end):
    """The text from the line holding `start` up to (not including) the line holding `end`; fails if either is absent."""
    i = text.index(start)
    return text[i:text.index(end, i)]


def test_strength_unit_aligned():
    """FN §1.2 and §4 "Strength unit": strength §B0.3 and oracle strength.py natures() use the FN §1.3 step 4 distance
    abs(λg − λMe), so the two units give one nature. The expected order of the two distances comes from exact rational
    arithmetic (fractions.Fraction of the doubles), not from either implementation."""
    import strength  # oracle strength.py (strength.md §B0.3); read only, owned by E7b

    c = Checker("FN §1.2 strength unit")
    # the two spec texts state one rule
    b03 = _section(_vec.read_spec("strength.md"), "### B0.3 ", "### B0.4 ")
    c.eq("strength §B0.3 names d(g) = abs(λg − λMe)", "d(g) = abs(λg − λMe)" in b03, True)
    c.eq("strength §B0.3 cites functional §1.3 step 4", "functional §1.3 step 4" in b03, True)
    fn12 = " ".join(_section(SPEC, "### 1.2 Rules", "### 1.3 Mercury").split())
    c.eq("FN §1.2 says the two are identical", "§1.2–1.3 and strength §B0.3 are identical" in fn12, True)
    c.eq("FN §1.2 names no open blocker", "blocker" in fn12, False)
    # the §6 step 2 case: Mercury between the Sun and Venus in Aries, the Sun nearer by 2^-50
    me, ve, su = 6.448725733350855, 3.822439794252385, 9.075011672449325
    lons = _chart(Me=me, Ve=ve, Su=su)
    d_su, d_ve = Fraction(su) - Fraction(me), Fraction(me) - Fraction(ve)
    c.eq("abs(λSu − λMe) is exact (Sterbenz)", Fraction(abs(su - me)), d_su)
    c.eq("abs(λVe − λMe) is exact (Sterbenz)", Fraction(abs(ve - me)), d_ve)
    c.eq("d(Ve) − d(Su) = 2^-50 exactly", d_ve - d_su, Fraction(1, 2 ** 50))
    c.eq("the |signedDiff| form calls them equidistant",
         abs(strength.signed_diff(su, me)) == abs(strength.signed_diff(ve, me)), True)
    nat = fn.chart_natures(lons, _s())
    c.eq("functional.py: Mercury malefic, decided by the Sun",
         (nat["Me"]["coTenants"], nat["Me"]["nature"], nat["Me"]["ruleId"], nat["Me"]["decidedBy"]),
         (["Su", "Ve"], "malefic", "mercury-tie-nearest", "Su"))
    c.eq("strength.py natures(): Mercury -1", strength.natures(lons)["Me"], -1)
    # seeded adversarial sets: Mercury between two co-tenants at (nearly) equal distance, under all 12 settings
    rnd = random.Random(20261208)
    others = [p for p in NINE if p != "Me"]
    told_apart = 0  # sets in which abs and |signedDiff| order the two distances differently
    for j in range(3000):
        lons = {p: rnd.uniform(0, 360) for p in NINE}
        s = rnd.randrange(12)
        if j % 3 == 0:  # dyadic offsets: an exactly representable tie, then perturbed by one ulp or not
            m = 30.0 * s + rnd.choice([7.5, 10.0, 12.25, 15.0, 20.0])
            d = rnd.choice([0.125, 0.5, 1.0, 2.0, 3.0, 4.75])
        else:  # random reals, where the two forms can differ in the last bit
            m = 30.0 * s + rnd.uniform(5.0, 25.0)
            d = rnd.uniform(0.1, 4.9)
        a, b = rnd.sample(others, 2)
        lons["Me"], lons[a], lons[b] = m, m - d, m + d
        if j % 4 == 1:
            lons[a] = math.nextafter(lons[a], -1.0)
        elif j % 4 == 2:
            lons[b] = math.nextafter(lons[b], 360.0)
        for g in others:
            if g not in (a, b) and fn.sign(lons[g]) == s:
                lons[g] = fn.norm360(lons[g] + 30.0 * rnd.randint(1, 11))
        da, db = abs(lons[a] - m), abs(lons[b] - m)
        sa, sb = abs(strength.signed_diff(lons[a], m)), abs(strength.signed_diff(lons[b], m))
        told_apart += (da < db, da == db) != (sa < sb, sa == sb)
        for st in MERCURY_SETTINGS:
            got = fn.chart_natures(lons, _s(st))
            ref = strength.natures(lons, st["strength.common.mercuryTieRule"],
                                   st["strength.common.nodesCountForMercury"], st["strength.common.mercuryRule"])
            c.eq("set %d %r" % (j, tuple(st.values())),
                 {p: 1 if got[p]["nature"] == "benefic" else -1 for p in SEVEN}, {p: ref[p] for p in SEVEN})
    c.eq("the sets include cases the |signedDiff| form orders otherwise", told_apart > 0, True)
    c.done()


# ---------------------------------------------------------------------------------------------
# FN §2 functional natures: external vectors E10a-FN-01..12, FD-01..04, BD-01, MK-01
# ---------------------------------------------------------------------------------------------


def test_fn_table_vectors():
    """E10a-FN-01..12: every BPHS 34.19-44 cell, its kind and verse; named rajayoga-karakas and killers; flags."""
    c = Checker("E10a-FN-01..12 BPHS 34 table")
    for n in range(1, 13):
        v = VEC["E10a-FN-%02d" % n]
        lagna = v["input"]["lagnaSign"]
        c.eq("FN-%02d lagna" % n, (lagna, SIGN_NAMES[lagna]), (n - 1, v["input"]["lagnaName"]))
        for patch in v["settings"]:
            s = _s(patch)
            res = fn.chart_functional(lagna, s["yogas.functional.basis"])
            e = v["expected"]
            for p, cell in e["tableCells"].items():
                got = res["byPlanet"][p]
                tc = fn.table_cell(lagna, p)
                lab = "FN-%02d %s" % (n, p)
                c.eq(lab + " housesRuled", got["housesRuled"], cell["housesRuled"])
                c.eq(lab + " kind", fn.SILENT if tc is None else tc[1], cell["kind"])
                if cell["kind"] == "silent":
                    c.eq(lab + " silent cell", (tc, cell["verdict"], cell["ref"]), (None, None, None))
                    rid, dv = fn.derive(p, got["housesRuled"])
                    c.eq(lab + " silent -> derived", (got["verdict"], got["ref"]), (dv, "derived:" + rid))
                else:
                    c.eq(lab + " table verdict", tc[0], cell["verdict"])
                    c.eq(lab + " verdict", got["verdict"], cell["verdict"])
                    c.eq(lab + " ref", got["ref"], cell["ref"])
            named = [{"planet": p, "ref": "BPHS 34.%d" % vs} for p, vs in fn.RAJAYOGA_NAMED[_abbr(lagna)].items()]

            def order(d):
                return SEVEN.index(d["planet"])

            c.eq("FN-%02d rajayogaKarakaNamed" % n, sorted(named, key=order),
                 sorted(e["rajayogaKarakaNamed"], key=order))
            c.eq("FN-%02d rajayogaKaraka flags" % n,
                 [p for p in SEVEN if res["byPlanet"][p]["flags"]["rajayogaKaraka"]],
                 sorted((d["planet"] for d in e["rajayogaKarakaNamed"]), key=SEVEN.index))
            killers = sorted((p, "BPHS 34.%d" % vs, q) for p, (vs, q) in fn.KILLERS_NAMED[_abbr(lagna)].items())
            c.eq("FN-%02d marakaNamed" % n, killers,
                 sorted((d["planet"], d["ref"], d["qualifier"]) for d in e["marakaNamed"]))
            # FN §2.4.3 / Q16: graded planets whose grade the verse qualifies by a condition; the verse in full
            for p in SEVEN:
                want = ["qualified %s %s" % (d["ref"].replace("BPHS ", ""), d["condition"])
                        for d in e["qualifiedNamed"] if d["planet"] == p]
                got_q = [ln for ln in res["byPlanet"][p]["trace"] if ln.startswith("qualified ")]
                c.eq("FN-%02d %s qualified" % (n, p), got_q, want)
                for d in e["qualifiedNamed"]:
                    if d["planet"] != p:
                        continue
                    verse = d["ref"].replace("BPHS 34.", "")
                    c.eq("FN-%02d %s verse %s in full" % (n, p, verse),
                         (verse + " " in v["sanskrit"], verse + " …" in v["sanskrit"]), (True, False))
                    c.eq("FN-%02d %s verdict unchanged" % (n, p), res["byPlanet"][p]["verdict"],
                         e["tableCells"][p]["verdict"])
            c.eq("FN-%02d flags.maraka" % n, [p for p in SEVEN if res["byPlanet"][p]["flags"]["maraka"]],
                 e["flags.maraka"])
            c.eq("FN-%02d flags.kendradhipati" % n,
                 [p for p in SEVEN if res["byPlanet"][p]["flags"]["kendradhipati"]], e["flags.kendradhipati"])
            # FN §2.7: a default no nature word of the verse gives (yoga-named, excluded, silent) that a contrast
            # table grades otherwise carries a dispute line; a planet missing from a table (PVR's movable-Lagna Moon)
            # is graded by paksha there and always differs. Contrast tables are never expected values.
            bucket = {"benefic": fn.AUS, "neutral": fn.NEU, "malefic": fn.MAL}
            for p in SEVEN:
                tc = fn.table_cell(lagna, p)
                if tc is not None and tc[1] in (fn.GRADED, fn.ASSOC):
                    continue
                readings = []
                for src in ("PVR-Table30-via-PYJ", "Raman-via-PYJ"):
                    t = v["contrast"][src]
                    readings.append(next((bucket[k] for k in bucket if p in t[k]), "paksha"))
                got = res["byPlanet"][p]
                if any(x != got["verdict"] for x in readings):
                    c.eq("FN-%02d %s %s vs contrast %s: dispute line" % (n, p, got["verdict"], "/".join(readings)),
                         any(ln.startswith("disputed ") for ln in got["trace"]), True)
    c.done()


def test_fd01_yogakaraka():
    c = Checker("E10a-FD-01 yogakaraka")
    v = VEC["E10a-FD-01"]
    for ab, exp in v["expected"]["yogakaraka"].items():
        for basis in ("bphs34-table", "derived"):
            res = fn.chart_functional(fn.SIGN_ABBR.index(ab), basis)["byPlanet"]
            yk = [p for p in SEVEN if res[p]["flags"]["yogakaraka"]]
            c.eq("%s %s yogakaraka" % (ab, basis), yk, exp)
            for p in yk:
                c.eq("%s %s %s derived" % (ab, basis, p), fn.derive(p, res[p]["housesRuled"]),
                     (v["expected"]["ruleId"], v["expected"]["derivedVerdictOfYogakaraka"]))
    c.done()


def _cases(c, vid, extra=None):
    v = VEC[vid]
    for patch in v.get("settings", [{}]):
        s = _s(patch)
        for i, case in enumerate(v["input"]["cases"]):
            lagna = fn.SIGN_ABBR.index(case["lagna"])
            got = fn.chart_functional(lagna, s["yogas.functional.basis"])["byPlanet"][case["planet"]]
            lab = "%s %s %s" % (vid, case["lagna"], case["planet"])
            c.eq(lab + " housesRuled", got["housesRuled"], case["housesRuled"])
            if extra:
                extra(c, lab, got, v["expected"], i)


def _derived_check(c, lab, got, exp, i):
    e = exp["derived"][i]
    c.eq(lab + " verdict", got["verdict"], e["verdict"])
    c.eq(lab + " ref", got["ref"], "derived:" + e["ruleId"])
    if "kendradhipati" in e:
        c.eq(lab + " kendradhipati", got["flags"]["kendradhipati"], e["kendradhipati"])


def test_fd02_to_fd04_derivation():
    c = Checker("E10a-FD-02..04 derivation")
    for vid in ("E10a-FD-02", "E10a-FD-03", "E10a-FD-04"):
        _cases(c, vid, _derived_check)
    c.done()


def test_bd01_badhaka():
    c = Checker("E10a-BD-01 badhaka")
    v = VEC["E10a-BD-01"]
    for ab, h in v["expected"]["badhakaHouse"].items():
        lagna = fn.SIGN_ABBR.index(ab)
        c.eq("%s house" % ab, fn.BADHAKA_HOUSE[lagna % 3], h)
        res = fn.chart_functional(lagna)["byPlanet"]
        c.eq("%s badhaka" % ab, [p for p in SEVEN if res[p]["flags"]["badhaka"]], [v["expected"]["badhaka"][ab]])
        c.eq("%s badhaka trace" % ab, [ln for p in SEVEN for ln in res[p]["trace"] if ln.startswith("badhaka")],
             ["badhaka %d" % h])
    c.done()


def test_mk01_maraka():
    c = Checker("E10a-MK-01 maraka")

    def check(c, lab, got, exp, i):
        c.eq(lab + " maraka", got["flags"]["maraka"], exp["maraka"][i])
        c.eq(lab + " trace", [ln for ln in got["trace"] if ln.startswith("maraka")], exp["traceMarakaLines"][i])

    _cases(c, "E10a-MK-01", check)
    c.done()


# ---------------------------------------------------------------------------------------------
# FN §2: the spec's own tables (read from functional.md) — transcription guard and the 12-Lagna snapshot
# ---------------------------------------------------------------------------------------------


def _spec_table_cell(text):
    """'+ 20' / '+s 19' / '− 20' / '0 26 association' / '+ 33 yoga-named' / '0 25 excluded' / '·'
    -> (verdict, kind, verse) | None."""
    if text == "·":
        return None
    parts = text.split()
    kind = parts[2] if len(parts) > 2 else "graded"
    return (VERDICT_SYMBOL[parts[0]], kind, int(parts[1]))


def test_spec_table_transcription():
    """FN §2.4.2 table (markdown) == functional.py TABLE_ROWS; 79 non-silent and 5 silent cells; the 4 excluded cells
    (FN §2.4.1 "eka eva", Q14) of Gemini (34.25) and Sagittarius (34.37)."""
    c = Checker("FN §2.4.2 table transcription")
    header, rows = _vec.md_table_after(SPEC, "#### 2.4.2 Table", header=True)
    c.eq("header", header[1:], SEVEN)
    silent, excluded = [], []
    for r in rows:
        ab = r[0].split()[0]
        lagna = fn.SIGN_ABBR.index(ab)
        lo, hi = r[0].split("(")[1].rstrip(")").split("–")
        c.eq("%s verse range" % ab, fn.VERSE_RANGE[ab], "%s-%s" % (lo, hi))
        for p, cell in zip(SEVEN, r[1:]):
            exp = _spec_table_cell(cell)
            c.eq("%s %s" % (ab, p), fn.table_cell(lagna, p), exp)
            if exp is None:
                silent.append("%s %s" % (ab, p))
            elif exp[1] == fn.EXCL:
                excluded.append("%s %s" % (ab, p))
    c.eq("12 rows", len(rows), 12)
    c.eq("5 silent", silent, ["Ar Mo", "Ta Ma", "Vi Sa", "Cp Sa", "Aq Su"])
    flat = " ".join(SPEC.split())
    listed = re.search(r"79 cells are graded, association, yoga-named or excluded; 5 are silent \(([^)]*)\)", flat)
    c.eq("silent list in prose", [x.strip() for x in listed.group(1).split(",")], silent)
    c.eq("4 excluded", excluded, ["Ge Me", "Ge Sa", "Sg Mo", "Sg Sa"])
    m = re.search(r"Result: Ge Me, Ge Sa \(34\.25: not auspicious\); Sg Mo, Sg Sa \(34\.37: not malefic\)\.", flat)
    c.eq("excluded list in prose (FN §2.4.1)", m is not None, True)
    for x in excluded:
        ab, p = x.split()
        c.eq(x + " cell", fn.table_cell(fn.SIGN_ABBR.index(ab), p), (fn.NEU, fn.EXCL, 25 if ab == "Ge" else 37))
    # the lists the two verses close: Venus alone auspicious for Gemini, alone malefic for Sagittarius
    ge = fn.chart_functional(2)["byPlanet"]
    sg = fn.chart_functional(8)["byPlanet"]
    c.eq("Ge auspicious", [p for p in SEVEN if ge[p]["verdict"] == fn.AUS], ["Ve"])
    c.eq("Sg malefic", [p for p in SEVEN if sg[p]["verdict"] == fn.MAL], ["Ve"])
    c.eq("Sg Sa still a named killer", (sg["Sa"]["flags"]["maraka"], "maraka named 34.37 stated" in sg["Sa"]["trace"]),
         (True, True))
    c.done()


def test_spec_named_tables():
    """FN §2.4.3 rajayoga-karaka and killer tables (markdown) == functional.py."""
    c = Checker("FN §2.4.3 named planets")
    rows = _vec.md_table_after(SPEC, "Rājayoga-/yoga-kāraka named")
    got = {}
    for r in rows:
        named = {}
        if not r[1].startswith("none"):
            m = re.match(r"([A-Z][a-z](?:, [A-Z][a-z])*) \(34\.(\d+)", r[1])
            for p in m.group(1).split(", "):
                named[p] = int(m.group(2))
        for ab in [x.strip() for x in r[0].split(",")]:
            got[ab] = named
    c.eq("rajayoga named", got, fn.RAJAYOGA_NAMED)
    rows = _vec.md_table_after(SPEC, "Killers named, with the verse's qualifier")
    killers = {}
    for r in rows:
        d = {}
        for col, q in zip(r[1:], ("stated", "conditional", "notIndependent")):
            if col == "—":
                continue
            for part in col.split(";"):
                m = re.match(r"\s*([A-Z][a-z](?:, [A-Z][a-z])*) 34\.(\d+)", part)
                for p in m.group(1).split(", "):
                    d[p] = (int(m.group(2)), q)
        killers[r[0]] = d
    c.eq("killers named", killers, fn.KILLERS_NAMED)
    c.done()


def _grid_rows():
    header, rows = _vec.md_table_after(SPEC, "### 2.8 Full grid", header=True)
    assert header[0] == "Lagna" and len(header) == 9, header
    return rows


def test_spec_grid_snapshot():
    """FN §2.8: the 84-row grid (houses, derived, table, default verdict/ref, conflict, optional trace lines) under
    both bases, and trace lines 1, 3 and 4 rebuilt from the grid's columns."""
    c = Checker("FN §2.8 12-Lagna snapshot")
    rows = _grid_rows()
    c.eq("84 rows", len(rows), 84)
    seen = set()
    for r in rows:
        ab, p, houses, derived, table, dverdict, dref, conflict, extra = r
        lagna = fn.SIGN_ABBR.index(ab)
        seen.add((ab, p))
        rid, dv = derived.split(": ")
        hs = [int(x) for x in houses.split(",")]
        for basis in ("bphs34-table", "derived"):
            got = fn.chart_functional(lagna, basis)["byPlanet"][p]
            lab = "%s %s %s" % (ab, p, basis)
            c.eq(lab + " housesRuled", got["housesRuled"], hs)
            if basis == "bphs34-table":
                c.eq(lab + " verdict", got["verdict"], dverdict)
                c.eq(lab + " ref", got["ref"], dref.strip("`"))
            else:
                c.eq(lab + " verdict", got["verdict"], dv)
                c.eq(lab + " ref", got["ref"], "derived:" + rid)
            c.eq(lab + " conflict", got["conflict"], conflict == "yes")
            tr = got["trace"]
            c.eq(lab + " line 1", tr[0], "houses " + houses)
            c.eq(lab + " lines 2", [ln.split()[0] for ln in tr[1:1 + len(hs)]], ["H%d" % h for h in hs])
            c.eq(lab + " line 3", tr[1 + len(hs)], "derived %s %s" % (rid, dv))
            if table.startswith("silent"):
                exp4 = "table %s silent" % table.split("(")[1].rstrip(")")
            else:
                vk, tv = table.split(": ")
                exp4 = "table %s %s" % (vk, tv)
            c.eq(lab + " line 4", tr[2 + len(hs)], exp4)
            c.eq(lab + " lines 5", tr[3 + len(hs):], [x.strip() for x in extra.split(";")] if extra else [])
    c.eq("every Lagna x graha", len(seen), 84)
    c.done()


def test_spec_trace_examples():
    """FN §2.7 the four example traces, verbatim; §2.2 class tokens."""
    c = Checker("FN §2.7 trace examples")
    block = SPEC.split("Verdict tokens are the `FunctionalVerdict` strings. Examples:")[1].split("```")[1]
    exs = [ln for ln in block.strip().splitlines() if ln.strip()]
    c.eq("4 examples", len(exs), 4)
    for ln in exs:
        head, body = ln.split(": ", 1)
        ab, p = head.split()
        got = fn.chart_functional(fn.SIGN_ABBR.index(ab))["byPlanet"][p]["trace"]
        c.eq(head, got, body.split(" | "))
    # §2.2 class table, every house for a benefic and a malefic lord
    exp = {1: "kona", 5: "kona", 9: "kona", 3: "trishadaya", 6: "trishadaya", 11: "trishadaya", 2: "sahacarya",
           12: "sahacarya", 8: "randhra"}
    for h in range(1, 13):
        for p in SEVEN:
            want = exp.get(h) or ("kendra-benefic" if p in ("Mo", "Me", "Ju", "Ve") else "kendra-malefic")
            c.eq("class H%d %s" % (h, p), fn.house_class(p, h), want)
    c.done()


def _result_list(text, label):
    """'Result: Ta Sa, Cn Ma, ...' of a §2.6 flags row -> {Lagna: [planets]}."""
    row = [r for r in _vec.md_table_after(SPEC, "### 2.6 Flags") if r[0] == label][0]
    items = row[1].split("Result: ")[1].rstrip(".").split(", ")
    out = {}
    for it in items:
        ab, p = it.split()
        out.setdefault(ab, []).append(p)
    return out


def test_spec_flag_results():
    """FN §2.6 'Result' lists (yogakaraka, badhaka, kendradhipati), the maraka per Lagna line, FN §2.5 conflicts."""
    c = Checker("FN §2.5-§2.6 result lists")
    for flag, label in (("yogakaraka", "`yogakaraka`"), ("badhaka", "`badhaka`"),
                        ("kendradhipati", "`kendradhipati`")):
        exp = _result_list(SPEC, label)
        for lagna, ab in enumerate(fn.SIGN_ABBR):
            res = fn.chart_functional(lagna)["byPlanet"]
            c.eq("%s %s" % (flag, ab), [p for p in SEVEN if res[p]["flags"][flag]], exp.get(ab, []))
    line = re.search(r"`maraka` per Lagna: ([^\n]+(?:\n[^\n]+)?)", SPEC).group(1)
    groups = [g.strip().rstrip(".") for g in " ".join(line.split()).split(";")]
    c.eq("12 maraka groups", len(groups), 12)
    for g in groups:
        ab, *planets = g.split()
        res = fn.chart_functional(fn.SIGN_ABBR.index(ab))["byPlanet"]
        c.eq("maraka %s" % ab, [p for p in SEVEN if res[p]["flags"]["maraka"]], planets)
    m = re.search(r"There are \*\*16 conflicts\*\*: ([^.]+)\.", " ".join(SPEC.split()))
    exp = [x.strip() for x in m.group(1).split(",")]
    for basis in ("bphs34-table", "derived"):
        got = ["%s %s" % (ab, p) for lagna, ab in enumerate(fn.SIGN_ABBR)
               for p, r in fn.chart_functional(lagna, basis)["byPlanet"].items() if r["conflict"]]
        c.eq("conflicts %s" % basis, got, exp)
    c.done()


DISPUTES = ("Q4", "Q6", "Q14", "Q15")


def _dispute_result(q):
    """FN §2.7 'Result:' list of the rule that starts "- `disputed <q>` applies iff"."""
    flat = " ".join(SPEC.split())
    m = re.search(r"- `disputed %s` applies iff .*? Result: ([^.]+)\." % q, flat)
    return [x.strip() for x in m.group(1).split(",")]


def test_spec_dispute_line():
    """FN §2.7 dispute lines: each of Q4, Q6, Q14, Q15 on exactly its Result list, under both bases; the dispute lines
    are the last trace lines, in Q order; Q6 only with a kendra-benefic class line; every silent record carries Q6 or
    Q15; a graded / association cell carries at most Q6; FN §2.9 has a text for every (line, record) emitted."""
    c = Checker("FN §2.7 dispute lines")
    exp = {q: _dispute_result(q) for q in DISPUTES}
    c.eq("Result Q4", exp["Q4"], ["Li Mo", "Sc Su", "Sg Me", "Pi Ju"])
    c.eq("Result Q6", exp["Q6"], ["Ar Mo", "Li Mo", "Cp Mo"])
    c.eq("Result Q14", exp["Q14"], ["Ge Sa", "Sg Sa"])
    c.eq("Result Q15", exp["Q15"], ["Ta Ma", "Vi Sa", "Cp Sa", "Aq Su"])
    # FN §2.9 dispute texts: Q6 keyed by the ref the shown verdict rests on, the others by the record
    rows = _vec.md_table_after(SPEC, "Dispute lines (§2.7), each shown with its record")
    texts = {}
    for line, record, text in rows:
        c.eq("%s %s quoted" % (line, record), text.startswith('"') and text.endswith('"'), True)
        texts[(line.strip("`"), record)] = text
    used = set()
    for basis in ("bphs34-table", "derived"):
        got = {q: [] for q in DISPUTES}
        for lagna, ab in enumerate(fn.SIGN_ABBR):
            for p, r in fn.chart_functional(lagna, basis)["byPlanet"].items():
                tr = r["trace"]
                lab = "%s %s %s" % (ab, p, basis)
                lines = [ln for ln in tr if ln.startswith("disputed ")]
                for ln in lines:
                    got[ln.split()[1]].append("%s %s" % (ab, p))
                c.eq(lab + " last, in Q order", tr[len(tr) - len(lines):],
                     ["disputed " + q for q in DISPUTES if "%s %s" % (ab, p) in exp[q]])
                cell = fn.table_cell(lagna, p)
                kind = fn.SILENT if cell is None else cell[1]
                if kind in (fn.GRADED, fn.ASSOC):
                    c.eq(lab + " graded: at most Q6", [ln for ln in lines if ln != "disputed Q6"], [])
                if kind == fn.SILENT:
                    c.eq(lab + " silent: one line", len(lines), 1)
                if "disputed Q6" in lines:
                    c.eq(lab + " kendra-benefic class line",
                         any(re.fullmatch(r"H(4|7|10) kendra-benefic", ln) for ln in tr), True)
                for ln in lines:
                    if ln == "disputed Q6" and kind != fn.SILENT:
                        # FN §2.9: Q6 on a verse-graded Moon (Li Mo, Cp Mo) is keyed by the ref of the shown verdict
                        key = (ln, "ref `derived:34.10-kendradhipatya` (Li Mo, Cp Mo under `derived`)") \
                            if r["ref"].startswith("derived:") else \
                            (ln, "ref `BPHS 34.<v>` (Li Mo, Cp Mo under `bphs34-table`)")
                    else:
                        # every other line, and Q6 on the silent Ar Mo (one text under both bases), by the record
                        key = (ln, "%s %s" % (ab, p))
                    if ln == "disputed Q6" and r["ref"].startswith("derived:"):
                        c.eq(lab + " Q6 derived ref", r["ref"], "derived:34.10-kendradhipatya")
                    c.eq(lab + " " + ln + " has a §2.9 text", key in texts, True)
                    used.add(key)
        for q in DISPUTES:
            c.eq("records %s %s" % (q, basis), got[q], exp[q])
    c.eq("every §2.9 dispute text is used", sorted(used), sorted(texts))
    q6 = {k[1]: t for k, t in texts.items() if k[0] == "disputed Q6"}
    c.eq("3 Q6 texts", sorted(q6), sorted(["Ar Mo", "ref `derived:34.10-kendradhipatya` (Li Mo, Cp Mo under `derived`)",
                                           "ref `BPHS 34.<v>` (Li Mo, Cp Mo under `bphs34-table`)"]))
    for rec_, t in q6.items():
        if rec_ == "Ar Mo":
            # round-2 issue 5: the Aries readings differ from her "malefic" whatever her phase, so the text names them
            c.eq("Q6 text (Ar Mo)", t.startswith('"BPHS 34.19–22 does not grade the Moon for Aries Lagna, so this '
                                                  'verdict is the derivation, which follows BPHS 34.10'), True)
            c.eq("Q6 Ar Mo: Santhanam's mixed results", "she gives mixed results according to association" in t, True)
            c.eq("Q6 Ar Mo: Raman neutral", "B. V. Raman's table (as transcribed in PyJHora) lists her neutral" in t,
                 True)
        elif "derived:" in rec_:
            c.eq("Q6 text (derived ref)", t.startswith('"This verdict follows BPHS 34.10'), True)
        else:
            c.eq("Q6 text (verse ref)", t.startswith('"The verdict shown comes from BPHS 34.<v>. Only the derivation and '
                                                      'the Kendrādhipatya doṣa flag rest on BPHS 34.10'), True)
    ar_mo = fn.chart_functional(0)["byPlanet"]["Mo"]
    c.eq("Ar Mo default", (ar_mo["verdict"], ar_mo["ref"], ar_mo["conflict"]),
         ("malefic", "derived:34.10-kendradhipatya", False))
    c.eq("Ar Mo same record under both bases", fn.chart_functional(0, "derived")["byPlanet"]["Mo"], ar_mo)
    # the readings the Ar Mo text names are the fixture's (Raman via PYJ neutral; Santhanam p. 348 in the notes)
    fn01 = VEC["E10a-FN-01"]
    c.eq("FN-01 Raman lists Ar Mo neutral", "Mo" in fn01["contrast"]["Raman-via-PYJ"]["neutral"], True)
    c.eq("FN-01 notes: Santhanam's mixed results", "mixed results by association" in fn01["notes"], True)
    li_mo = fn.chart_functional(6)["byPlanet"]["Mo"]
    c.eq("Li Mo default", (li_mo["verdict"], li_mo["ref"], li_mo["conflict"], li_mo["flags"]["rajayogaKaraka"]),
         ("auspicious", "BPHS 34.33", True, True))
    c.done()


def test_spec_qualified_line():
    """FN §2.4.3 qualification table == functional.QUALIFIED; FN §2.7: the line `qualified 34.<v> <condition>` on
    exactly those records, under both bases, as the first optional line, on a graded cell, never with a dispute line;
    FN §2.9: exactly one text per emitted (line, record); the verdict is unchanged (Q16)."""
    c = Checker("FN §2.4.3 / §2.7 qualified line")
    rows = _vec.md_table_after(SPEC, "Graded planets whose grade the verse itself qualifies")
    listed = {}
    for r in rows:
        m = re.fullmatch(r"34\.(\d+)", r[2])
        listed[(r[0], r[1])] = (int(m.group(1)), r[3].strip("`"))
    c.eq("§2.4.3 qualification rows", listed, {("Ar", "Ju"): (21, "dependence")})
    c.eq("functional.QUALIFIED", fn.QUALIFIED, listed)
    emitted = set()
    for basis in ("bphs34-table", "derived"):
        for lagna, ab in enumerate(fn.SIGN_ABBR):
            for p, r in fn.chart_functional(lagna, basis)["byPlanet"].items():
                tr = r["trace"]
                lab = "%s %s %s" % (ab, p, basis)
                got = [ln for ln in tr if ln.startswith("qualified ")]
                want = ["qualified 34.%d %s" % listed[(ab, p)]] if (ab, p) in listed else []
                c.eq(lab + " qualified lines", got, want)
                if not got:
                    continue
                i = [k for k, ln in enumerate(tr) if ln.startswith("table ")][0]
                c.eq(lab + " first optional line", tr[i + 1], got[0])
                c.eq(lab + " graded cell", fn.table_cell(lagna, p)[1], fn.GRADED)
                c.eq(lab + " no dispute line", [ln for ln in tr if ln.startswith("disputed ")], [])
                emitted.add((got[0], "%s %s" % (ab, p)))
    texts = {}
    for line, record, text in _vec.md_table_after(SPEC, "Qualification lines (§2.7, §2.4.3)"):
        c.eq(record + " quoted", text.startswith('"') and text.endswith('"'), True)
        texts[(line.strip("`"), record)] = text
    c.eq("§2.9 qualification texts == emitted", sorted(texts), sorted(emitted))
    t = texts.get(("qualified 34.21 dependence", "Ar Ju"), "")
    c.eq("Ar Ju text", (t.startswith('"BPHS 34.21 adds that Jupiter gives evil results when he depends on a malefic'),
                        "the verdict shown does not apply it" in t), (True, True))
    ju = fn.chart_functional(0)["byPlanet"]["Ju"]
    c.eq("Ar Ju verdict unchanged (34.20)", (ju["verdict"], ju["ref"], ju["conflict"]), ("auspicious", "BPHS 34.20", False))
    c.eq("FN-01 34.21 in full", "21 पारतन्त्र्येण जीवस्य पापकर्मापि निश्चितम् । शुक्रः साक्षान्निहन्ता" in VEC["E10a-FN-01"]["sanskrit"],
         True)
    c.done()


def test_spec_q7_readings():
    """FN §5 Q7: what the literal reading of 34.28 / 34.30 would change holds for the records as computed (Le Mo a
    maraka by the naming alone; Cn Sa silent -> R4 malefic; 78 / 6 cells, 15 conflicts); 34.32 is read split; PVR and
    Raman (contrast, E10a.json FN-04 / FN-05) list Cn Sa, Cn Su and Le Mo neutral."""
    c = Checker("FN §5 Q7 readings")
    q7 = [r for r in _vec.md_table_after(SPEC, "## 5. Disagreements and choices") if r[0] == "Q7"][0][3]
    for s in ("**Cn Sa** (7, 8)", "**Cn Su** (2)", "**Le Mo** (12 only)", "**Le Sa** (6, 7)",
              "78 non-silent and 6 silent cells, and the conflicts 15", "34.32", "Santhanam splits it"):
        c.eq("Q7 mentions " + s, s in q7, True)

    def rec_(lagna, p):
        return fn.chart_functional(lagna)["byPlanet"][p]

    def mk(r):
        return [ln for ln in r["trace"] if ln.startswith("maraka ")]

    le_mo = rec_(4, "Mo")
    c.eq("Le Mo houses / maraka lines", (le_mo["housesRuled"], le_mo["flags"]["maraka"], mk(le_mo)),
         ([12], True, ["maraka named 34.30 conditional"]))
    cn_sa = rec_(3, "Sa")
    c.eq("Cn Sa now", (cn_sa["verdict"], cn_sa["ref"], cn_sa["conflict"]), ("neutral", "BPHS 34.28", True))
    c.eq("Cn Sa literal default (R4)", fn.derive("Sa", cn_sa["housesRuled"]), ("34.6-randhra-trimadaya", "malefic"))
    c.eq("Cn Su maraka lines", mk(rec_(3, "Su")), ["maraka lord 2", "maraka named 34.28 conditional"])
    c.eq("Le Sa maraka lines", mk(rec_(4, "Sa")), ["maraka lord 7", "maraka named 34.30 conditional"])
    silent = conflicts = 0
    for lagna, ab in enumerate(fn.SIGN_ABBR):
        for p, r in fn.chart_functional(lagna)["byPlanet"].items():
            if fn.table_cell(lagna, p) is None or (ab, p) == ("Cn", "Sa"):
                silent += 1
            elif r["conflict"]:
                conflicts += 1
    c.eq("literal-reading counts", (84 - silent, silent, conflicts), (78, 6, 15))
    c.eq("34.32 split: killers named for Virgo", fn.KILLERS_NAMED["Vi"], {"Ve": (32, "stated")})
    c.eq("Vi Su association, no maraka", (fn.table_cell(5, "Su"), rec_(5, "Su")["flags"]["maraka"]),
         ((fn.NEU, fn.ASSOC, 32), False))
    for vid, planets in (("E10a-FN-04", ("Su", "Sa")), ("E10a-FN-05", ("Mo",))):
        for src in ("PVR-Table30-via-PYJ", "Raman-via-PYJ"):
            for p in planets:
                c.eq("%s %s lists %s neutral" % (vid, src, p), p in VEC[vid]["contrast"][src]["neutral"], True)
    c.eq("FN-06 killers named (Santhanam's split of 34.32)",
         [(d["planet"], d["qualifier"]) for d in VEC["E10a-FN-06"]["expected"]["marakaNamed"]], [("Ve", "stated")])
    c.done()


def test_invariants():
    """FN §4 invariants over all 12 Lagnas and both bases."""
    c = Checker("FN §4 invariants")
    rules = set()
    for lagna in range(12):
        for basis in ("bphs34-table", "derived"):
            res = fn.chart_functional(lagna, basis)
            c.eq("keys %d" % lagna, list(res), ["lagnaSign", "basis", "byPlanet"])
            c.eq("lagnaSign %d" % lagna, (res["lagnaSign"], res["basis"]), (lagna, basis))
            c.eq("byPlanet Su..Sa %d" % lagna, list(res["byPlanet"]), SEVEN)
            for p, r in res["byPlanet"].items():
                lab = "%s %s %s" % (_abbr(lagna), p, basis)
                c.eq(lab + " key order", list(r), ["verdict", "ref", "housesRuled", "flags", "trace", "conflict"])
                c.eq(lab + " flag order", list(r["flags"]),
                     ["yogakaraka", "rajayogaKaraka", "maraka", "badhaka", "kendradhipati"])
                rid, dv = fn.derive(p, r["housesRuled"])
                rules.add(rid)
                if r["flags"]["yogakaraka"]:
                    c.eq(lab + " yogakaraka => R2", rid, "34.13-kendra-kona")
                if fn.table_cell(lagna, p) is None:
                    c.eq(lab + " silent => no conflict", r["conflict"], False)
                c.eq(lab + " derived never slightlyAuspicious", dv != "slightlyAuspicious", True)
                c.eq(lab + " ASCII trace", all(ln.isascii() and ln == " ".join(ln.split()) for ln in r["trace"]), True)
                c.eq(lab + " one or two houses", len(r["housesRuled"]), 1 if p in ("Su", "Mo") else 2)
            # housesRuled, flags, trace and conflict do not depend on the basis
            other = fn.chart_functional(lagna, "derived" if basis == "bphs34-table" else "bphs34-table")["byPlanet"]
            for p in SEVEN:
                for k in ("housesRuled", "flags", "trace", "conflict"):
                    c.eq("%s %s %s basis-free" % (_abbr(lagna), p, k), res["byPlanet"][p][k], other[p][k])
    c.eq("all nine rules reached", sorted(rules), sorted(["34.7-luminary-randhra", "34.13-kendra-kona",
                                                          "34.6-randhra-kona", "34.6-randhra-trimadaya", "34.2-kona",
                                                          "34.4-trishadaya", "34.10-kendradhipatya",
                                                          "34.2-kendra-krura", "34.5-sahacarya"]))
    # the derivation is total over every house pair a planet can hold (FN §2.3 "Completeness")
    for p in SEVEN:
        for lagna in range(12):
            fn.derive(p, fn.houses_ruled(p, lagna))
    c.done()


# ---------------------------------------------------------------------------------------------
# FN §3: the dump section, its calc variants and the variant file
# ---------------------------------------------------------------------------------------------

VARIANT_PATCHES = [
    {"yogas": {"functional": {"basis": "derived"}}},
    {"strength": {"common": {"mercuryRule": "anyMalefic"}}},
    {"strength": {"common": {"mercuryTieRule": "benefic"}}},
    {"strength": {"common": {"mercuryTieRule": "malefic"}}},
    {"strength": {"common": {"nodesCountForMercury": False}}},
]


def _flat(patch):
    return {p: dump_settings.value(p, None) for p in dump_settings.leaf_paths(patch)}


def test_dump_section():
    """functional_ext through dump.py: registered key, key order, default and every FN §3 patch, unsupported leaf."""
    c = Checker("FN §3 functional-ext dump")
    c.eq("registered", dump_registry.EXTERNAL["functional-ext"], [("functional", "functional_ext")])
    c.eq("VARIANTS", fn.VARIANTS, {"functional-ext": ["strength.common.mercuryRule", "strength.common.mercuryTieRule",
                                                      "strength.common.nodesCountForMercury",
                                                      "yogas.functional.basis"]})
    fnc, supported = dump._resolve("functional-ext")
    c.eq("resolves to functional_ext", fnc, fn.functional_ext)
    externals = {"functional-ext": (fnc, supported)}
    base = {"id": "fx", "jd_ut": 2451545.25, "lat": 28.6, "lon": 77.2, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": 0.000739}
    out = dump.dump_case(dict(base), externals, dump.core_variants())
    sec = out["functional-ext"]
    c.eq("no error", out.get("error"), None)
    c.eq("section keys", list(sec), ["natures", "natureWarnings", "functional"])
    c.eq("natures keys", list(sec["natures"]), NINE)
    c.eq("nature record keys", [list(v) for v in sec["natures"].values()],
         [["nature", "ruleId", "coTenants", "tieBreakUsed"]] * 9)
    c.eq("functional keys", list(sec["functional"]), ["lagnaSign", "basis", "byPlanet"])
    lons = {p: out["bodies"][p]["lon"] for p in NINE}
    c.eq("default = recomputed from dumped bodies", sec,
         fn.ext_from_longitudes(lons, out["bodies"]["As"]["lon"], _s()))
    c.eq("lagnaSign = sign of As", sec["functional"]["lagnaSign"], fn.sign(out["bodies"]["As"]["lon"]))
    c.eq("json round trip", json.loads(json.dumps(sec)), sec)
    for i, patch in enumerate(VARIANT_PATCHES):
        case = dict(base, id="fx#p%d" % i, dump_settings={"calc": patch})
        got = dump.dump_case(case, externals, dump.core_variants())["functional-ext"]
        with dump_settings.case_scope(case):
            flat = _flat(patch)
        exp = fn.ext_from_longitudes(lons, out["bodies"]["As"]["lon"], _s(flat))
        c.eq("patch %d computed" % i, got is not None, True)
        c.eq("patch %d value" % i, got, exp)
    c.eq("patch 0 basis", dump.dump_case(dict(base, dump_settings={"calc": VARIANT_PATCHES[0]}), externals,
                                         dump.core_variants())["functional-ext"]["functional"]["basis"], "derived")
    # a leaf this section does not implement nulls it (never the default rule)
    bad = dict(base, dump_settings={"calc": {"core": {"nodes": {"type": "true"}}}})
    c.eq("unsupported leaf -> null", dump.dump_case(bad, externals, dump.core_variants())["functional-ext"], None)
    # an invalid value raises inside the section -> null
    inv = dict(base, dump_settings={"calc": {"yogas": {"functional": {"basis": "pvr"}}}})
    c.eq("invalid value -> null", dump.dump_case(inv, externals, dump.core_variants())["functional-ext"], None)
    c.done()


def test_variant_file():
    """oracle/variants/functional.json is the FN §3 variant file: sections ["functional-ext"], the five patches."""
    c = Checker("FN §3 variant file")
    v = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "functional.json"))
    c.eq("sections", v["sections"], ["functional-ext"])
    c.eq("patches", v["patches"], VARIANT_PATCHES)
    for i, patch in enumerate(v["patches"]):
        c.eq("patch %d leaves implemented" % i, all(p in fn.VARIANTS["functional-ext"]
                                                    for p in dump_settings.leaf_paths(patch)), True)
    c.done()


def test_dump_random_cases():
    """functional_ext on generated charts (incl. polar latitudes): complete, consistent with the dumped longitudes."""
    c = Checker("FN §3 random charts")
    rnd = random.Random(4242)
    lagnas = set()
    for j in range(60):
        lat = rnd.choice([rnd.uniform(-60, 66), rnd.uniform(66.6, 78.0), rnd.uniform(-78.0, -66.6)])
        case = {"id": "r%d" % j, "jd_ut": rnd.uniform(2415020.5, 2488069.5), "lat": lat, "lon": rnd.uniform(-180, 180),
                "alt": 0.0, "tz_offset_hours": 0.0}
        out = fn.functional_ext(case)
        _aya, b = astro.positions(case)
        lagnas.add(out["functional"]["lagnaSign"])
        c.eq("r%d" % j, out, fn.ext_from_longitudes({p: b[p]["lon"] for p in NINE}, b["As"]["lon"], _s()))
    c.eq("several Lagnas seen", len(lagnas) >= 8, True)
    c.done()
