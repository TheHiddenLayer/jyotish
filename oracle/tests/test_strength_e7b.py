"""Oracle tests for package E7b (docs/spec/strength.md §B0.3, §B3.0, §B3.2, §B3.4, §B3.6, §B8, §B9.4).

Every external vector of test/fixtures/external/E7b.json (28 vectors, strength §B12.5) is checked against
oracle/py/strength.py, plus the rule tables of the E7b spec delta (the §B3.2 shape table and DISPUTED shares, the
§B3.0 message, the §B3.4 index formulas, the §B3.6 amount, the §B9.4 birth-time class). The expected values come
from the fixture or the spec text, never from either implementation. The TypeScript sources of E7b were not read.

Run: python -I -m pytest oracle/tests/test_strength_e7b.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import os
import re

import _vec
from _vec import Checker

import strength as S
import strength_ext as X

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E7b.json")
with open(FIXTURE, encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
SPEC = _vec.read_spec("strength.md")
SEVEN = S.PLANETS
UPPER_LIMB = {"sunrise.definition": "upperLimbRefracted"}   # E7b-PO-* pin core.sunrise.definition
SECOND = 1.0 / 86400.0


def dm(s):
    """'311°17′' or '181°31′34″' -> degrees."""
    m = re.fullmatch(r"(\d+)°(\d+)′(?:(\d+(?:\.\d+)?)″)?(?: .*)?", s.strip())
    if not m:
        raise ValueError(s)
    d, mi, se = m.groups()
    return int(d) + int(mi) / 60.0 + float(se or 0) / 3600.0


# Raman's Standard Horoscope (Ex. 18 / E7b-YD-01 transcription) and its Sun (E7b-ME-01 transcription)
RAMAN_LON = {k: dm(v) for k, v in VEC["E7b-YD-01"]["input"]["longitudesTranscribed"].items()}
RAMAN_SUN = dm(VEC["E7b-ME-01"]["input"]["SuSid"].split(" ")[0])


def chart(sid):
    """A full longitude map for the pure B0.3/B3.2 functions: the given bodies, the others parked in signs that
    hold neither Mercury nor any given body (the fixture names every co-tenant of Mercury)."""
    out = dict(sid)
    taken = {S.sign_of(v) for v in out.values()}
    free = [30.0 * k + 15.0 for k in range(12) if k not in taken]
    for b in ("Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"):
        if b not in out:
            out[b] = free.pop(0)
    return out


def test_fixture_shape():
    c = Checker("E7b.json shape")
    c.eq("package", FIX["package"], "E7b")
    c.eq("vector count", len(FIX["vectors"]), 28)
    c.eq("ids unique", len(VEC), 28)
    for v in FIX["vectors"]:
        for k in ("id", "rule", "kind", "source", "input", "expected", "tolerance", "citation"):
            c.eq("%s has %s" % (v["id"], k), k in v, True)
    c.done()


# =============================================================================================
# §B3.2 Paksha bala and moonMode
# =============================================================================================


def test_PK_01_raman_example_18():
    """Raman Ex. 18: e = 130°23′ is benefic under every moonMode; Su/Ma/Me/Sa Papa, Mo/Ju/Ve Subha."""
    v = VEC["E7b-PK-01"]
    c = Checker(v["id"])
    i = v["input"]
    # Mercury's co-tenant is the Sun only (E7b-ME-01: Libra); the other bodies are where the transcription has them
    sid = chart(dict(RAMAN_LON, Su=dm(i["sunSid"]), Mo=dm(i["moonSid"])))
    c.close("e", S.norm360(sid["Mo"] - sid["Su"]), i["e_deg"], 1e-6)
    nat = S.natures(sid)
    for p, n in i["natures"].items():
        c.eq("nature %s" % p, "benefic" if nat[p] > 0 else "malefic", n)
    ex = v["expected"]["exactFromPrintedInputs"]
    for mode in v["settings"]["strength.shadbala.paksha.moonMode"]:
        got = {p: S.paksha_bala(p, sid, nat, mode) * (2 if p == "Mo" else 1) for p in SEVEN}  # raman bookkeeping
        for p, e in v["expected"]["paksha"].items():
            c.close("%s %s" % (mode, p), got[p], e, v["tolerance"]["abs"])
        c.close("%s x" % mode, got["Ju"], ex["x"], 1e-6)
        c.close("%s 60-x" % mode, got["Su"], ex["60-x"], 1e-6)
        c.close("%s Mo doubled" % mode, got["Mo"], ex["MoDoubled"], 1e-6)
        c.eq("%s Moon benefic" % mode, S.moon_paksha_benefic(i["e_deg"], mode), True)
    c.done()


def test_PK_02_aifas_waning_moon():
    """AIFAS-SB: the waning Moon (e = 197°26′) is benefic: refutes byNature (plan D1′ external vector)."""
    v = VEC["E7b-PK-02"]
    c = Checker(v["id"])
    i = v["input"]
    ex = v["expected"]
    tol = v["tolerance"]["abs"]
    # AIFAS Table I longitudes (E7b-YD-02, E7b-ME-02); Mercury shares Capricorn with the Sun and Ketu
    sid = chart({"Su": dm(i["sunSid"]), "Mo": dm(i["moonSid"]), "Ma": dm("320°21′"), "Me": dm("282°08′"),
                 "Ju": dm("2°58′"), "Ve": dm("243°15′"), "Sa": dm("16°32′"),
                 "Ke": VEC["E7b-ME-02"]["input"]["KeSid_swissEphemerisMeanNode"]})
    sid["Ra"] = S.norm360(sid["Ke"] + 180.0)
    e = S.norm360(sid["Mo"] - sid["Su"])
    c.close("e", e, i["e_deg"], 1e-4)
    c.eq("tithi at birth", int(e // 12) + 1, i["tithiAtBirth"])
    nat = S.natures(sid)
    for mode in v["settings"]["strength.shadbala.paksha.moonMode"]:
        pm = ex["perMode"][mode]
        single = S.paksha_bala("Mo", sid, nat, mode)
        c.close("%s Mo single" % mode, single, pm["MoSingle"], 1e-6)
        c.close("%s Mo doubled" % mode, 2 * single, pm["MoDoubled"], 1e-6)
        c.eq("%s benefic" % mode, S.moon_paksha_benefic(e, mode), mode != "byNature")
        # the print: Table XV 108.4 (the text's 108.5 is the book's rounding slip, fixture note)
        agrees = abs(2 * single - ex["printed"]["MoDoubled_TableXV"]) <= tol
        c.eq("%s agrees with Table XV" % mode, agrees, not pm.get("contradictsPrint", False))
    got = {p: S.paksha_bala(p, sid, nat) for p in SEVEN}   # DEFAULT moonMode = alwaysBenefic
    for p in ("Su", "Ma", "Me", "Ju", "Ve"):
        c.close("printed %s" % p, got[p], ex["printed"][p], tol)
    c.close("printed benefics", got["Ju"], ex["printed"]["benefics"], tol)
    c.close("printed malefics", got["Su"], ex["printed"]["malefics"], tol)
    c.close("printed Mo doubled (Table XV)", 2 * got["Mo"], ex["printed"]["MoDoubled_TableXV"], tol)
    c.close("exact x", got["Ju"], ex["exactFromPrintedInputs"]["x"], 1e-6)
    c.close("exact 60-x", got["Sa"], ex["exactFromPrintedInputs"]["60-x"], 1e-6)
    # Swiss Ephemeris check of the instant (fixture swissEphemerisCheck; pyswisseph, Lahiri)
    sw = i["swissEphemerisCheck"]
    ch = i["chart"]
    case = {"id": v["id"], "jd_ut": sw["jdUt"], "lat": ch["lat"], "lon": ch["lon"], "alt": 0.0,
            "tz_offset_hours": 5.5}
    inp = S.chart_inputs(case)
    c.close("SE Sun", inp["sid"]["Su"], sw["sunSid"], 1e-4)
    c.close("SE Moon", inp["sid"]["Mo"], sw["moonSid"], 1e-4)
    e_se = S.norm360(inp["sid"]["Mo"] - inp["sid"]["Su"])
    c.close("SE e", e_se, sw["e_deg"], 1e-4)
    c.eq("SE tithi", int(e_se // 12) + 1, sw["tithi"])
    res = S.strength(case)
    c.eq("SE chart: context moonPakshaMode (DEFAULT)", res["context"]["moonPakshaMode"], "alwaysBenefic")
    c.eq("SE chart: no warning under the DEFAULT moonMode", res["warnings"], [])
    c.eq("SE chart: context moonPakshaBenefic", res["context"]["moonPakshaBenefic"], True)
    c.close("SE chart: Moon paksha single = x", res["shadbala"]["Mo"]["paksha"], S.fold(e_se) / 3.0, 1e-12)
    c.eq("SE chart: Mercury malefic (p. 19)", res["derived"]["nature"]["Me"], -1)
    c.eq("SE chart: Moon malefic for aspects (B0.3 waxing test kept)", res["derived"]["nature"]["Mo"], -1)
    by_nature = S.strength(case, {"strength.shadbala.paksha.moonMode": "byNature"})
    c.close("SE chart: byNature Moon = 60 - x", by_nature["shadbala"]["Mo"]["paksha"], 60.0 - S.fold(e_se) / 3.0,
            1e-12)
    c.eq("SE chart: byNature context benefic", by_nature["context"]["moonPakshaBenefic"], False)
    c.done()


def test_PK_03_boundaries():
    """Raman §53/§55 boundaries: [84, 264) half-open; the -4 step at each Ashtami; all three modes."""
    v = VEC["E7b-PK-03"]
    c = Checker(v["id"])
    tol = v["tolerance"]["abs"]
    for mode, exp in v["expected"]["MoSingle"].items():
        for e, x in zip(v["input"]["e_deg"], exp):
            c.close("%s e=%r (pure)" % (mode, e), S.moon_paksha_single(e, mode), x, tol)
            sid = chart({"Su": 100.0, "Mo": S.norm360(100.0 + e)})
            c.close("%s e=%r (chart)" % (mode, e), S.paksha_bala("Mo", sid, S.natures(sid), mode), x, tol)
    c.done()


def test_PK_05_raman_summary():
    """Raman ch. XI Summary p. 106 (rule text): the Moon is always in the benefic group, i.e. alwaysBenefic; the
    ramanAshtami row is §53 of the same book, the contrast. The two rows differ exactly on [264, 360) and [0, 84)."""
    v = VEC["E7b-PK-05"]
    c = Checker(v["id"])
    tol = v["tolerance"]["abs"]
    c.eq("modes", v["settings"]["strength.shadbala.paksha.moonMode"], ["alwaysBenefic", "ramanAshtami"])
    es = v["input"]["e_deg"]
    rows = v["expected"]["MoSingle"]
    for mode in ("alwaysBenefic", "ramanAshtami"):
        c.eq("%s row length" % mode, len(rows[mode]), len(es))
        for e, x in zip(es, rows[mode]):
            c.close("%s e=%r (pure)" % (mode, e), S.moon_paksha_single(e, mode), x, tol)
            for su in (0.0, 100.0, 250.0):
                sid = chart({"Su": su, "Mo": S.norm360(su + e)})
                c.close("%s e=%r Su=%r (chart)" % (mode, e, su), S.paksha_bala("Mo", sid, S.natures(sid), mode), x, tol)
    for e, a, r in zip(es, rows["alwaysBenefic"], rows["ramanAshtami"]):
        c.eq("e=%r differs iff disputed" % e, abs(a - r) > tol, e < 84.0 or e >= 264.0)
    c.done()


def test_PK_04_vpj_structure():
    """VPJ via PYJ (corroborating): benefic 54.38, malefic 5.62, Moon doubled 108.76; Mercury benefic by the tie."""
    v = VEC["E7b-PK-04"]
    c = Checker(v["id"])
    i = v["input"]
    me = VEC["E7b-ME-03"]["input"]
    su = dm(i["transcribedLongitudes"]["Su"])
    x = i["printedBeneficValue"]
    # longitudes giving x exactly (only the structure is asserted, fixture note); Mercury's Virgo as in E7b-ME-03
    sid = chart({"Su": su, "Mo": S.norm360(su + 3.0 * x), "Me": dm(me["MeSid"]), "Ju": dm(me["coTenants"]["Ju"]),
                 "Sa": dm(me["coTenants"]["Sa"])})
    c.close("e from transcribed longitudes", S.norm360(dm(i["transcribedLongitudes"]["Mo"]) - su),
            i["e_deg_fromTranscribedLongitudes"], 1e-4)
    nat = S.natures(sid)
    for p, n in i["natures"].items():
        c.eq("nature %s" % p, "benefic" if nat[p] > 0 else "malefic", n.split(" ")[0])
    for mode in S.MOON_MODES:
        got = {p: S.paksha_bala(p, sid, nat, mode) * (2 if p == "Mo" else 1) for p in SEVEN}
        for p, e in v["expected"]["paksha"].items():
            c.close("%s %s" % (mode, p), got[p], e, v["tolerance"]["abs"])
    c.done()


def test_DR_01_aifas_drik_contrast():
    """AIFAS-SB Table XXXI: the waning Moon (e = 197°26′) counted benefic in Drik bala; strength §B0.3 keeps the
    waxing test (DISPUTED), so this is a contrast vector: the print sides with the benefic Moon."""
    v = VEC["E7b-DR-01"]
    c = Checker(v["id"])
    i, ex, tol = v["input"], v["expected"], v["tolerance"]
    c.eq("kind", v["kind"], "contrast")
    sid = {p: dm(s) for p, s in i["longitudesPrinted"].items()}
    c.close("e", S.norm360(sid["Mo"] - sid["Su"]), i["e_deg"], 1e-6)
    jmf = v["settings"]["strength.shadbala.drik.jupiterMercuryFull"]
    c.eq("settings: every aspect 1/4", jmf, False)
    printed_nat = {p: (1 if n == "benefic" else -1) for p, n in i["naturesPrinted"].items()}
    for label, moon in (("moonBenefic", 1), ("moonMalefic", -1)):
        nat = dict(printed_nat, Mo=moon)
        for p in SEVEN:
            c.close("rule %s %s" % (label, p), S.drik_bala(p, sid, nat, jmf), ex["ruleFromPrintedLongitudes"][label][p],
                    tol["ruleAbs"])
    for p in ex["discriminatingCells"]:
        pr = ex["printedTableXXXI"][p]
        ben = ex["ruleFromPrintedLongitudes"]["moonBenefic"][p]
        mal = ex["ruleFromPrintedLongitudes"]["moonMalefic"][p]
        c.close("print %s ~ Moon benefic" % p, pr, ben, tol["abs"])
        c.eq("print %s far from Moon malefic" % p, abs(pr - mal) > 10.0, True)
        c.close("print %s = rule with the printed angles" % p, pr, ex["ruleWithPrintedAnglesMoonBenefic"][p], 0.005)
    # the printed Table XXIX angles differ from the printed longitudes exactly where the fixture says
    for k, a in i["anglesFromPrintedLongitudes"].items():
        y, p = k.split("->")
        c.close("angle %s from longitudes" % k, S.norm360(sid[p] - sid[y]), dm(a), 1e-9)
    # the contrast: strength §B0.3 (the waxing test) makes this Moon malefic for aspects
    full = chart(dict(sid, Ke=VEC["E7b-ME-02"]["input"]["KeSid_swissEphemerisMeanNode"]))
    full["Ra"] = S.norm360(full["Ke"] + 180.0)
    nat = S.natures(full)
    c.eq("B0.3 Moon nature", "benefic" if nat["Mo"] > 0 else "malefic", ex["strengthB03MoonNature"])
    c.eq("B0.3 Mercury nature (p. 38: malefic)", nat["Me"], -1)
    for p in ex["discriminatingCells"]:
        c.close("B0.3 Drik %s = Moon-malefic row" % p, S.drik_bala(p, full, nat, jmf),
                ex["ruleFromPrintedLongitudes"]["moonMalefic"][p], tol["ruleAbs"])
    c.done()


def test_DK_01_raman_drik_quarter():
    """strength §B6 (DISPUTED): Raman §120 and Ex. 55 take a quarter of the Drishti Pinda for every aspect on a planet,
    Jupiter's included (jupiterMercuryFull = false); the verse reading (Jupiter and Mercury in full) misses by > 30."""
    v = VEC["E7b-DK-01"]
    c = Checker(v["id"])
    i, ex, tol = v["input"], v["expected"], v["tolerance"]
    jmf = v["settings"]["strength.shadbala.drik.jupiterMercuryFull"]
    c.eq("settings: every aspect 1/4", jmf, False)
    pinda, drik = i["drishtiPindaPrinted_Ex55"], ex["drikPrinted_Ex55"]
    for p in SEVEN:
        c.close("printed %s = pinda / 4" % p, pinda[p] / 4.0, drik[p], tol["abs"])
    c.eq("cells", ex["discriminatingCells"], ["Su", "Me"])
    for p in ex["discriminatingCells"]:
        a = i["aspectsOnPrinted_Ex54"][p]
        c.close("%s column sum = pinda" % p, sum(a.values()), pinda[p], tol["abs"])
        full = a["Ju"] + (sum(a.values()) - a["Ju"]) / 4.0
        c.close("%s Jupiter-in-full reading" % p, full, ex["jupiterMercuryFullReading"][p], 1e-9)
        c.eq("%s print far from that reading" % p, abs(full - drik[p]) > 30.0, True)
    # the oracle's B6 on the book's longitudes (Ma..Sa: E7b-YD-01; Su: E7b-ME-01; Mo: Ex. 18, E7b-PK-01)
    sid = dict(RAMAN_LON, Su=dm(VEC["E7b-ME-01"]["input"]["SuSid"]), Mo=dm(VEC["E7b-PK-01"]["input"]["moonSid"]))
    nat = {p: (1 if n.startswith("benefic") else -1) for p, n in i["naturesPrinted"].items()}
    for p in SEVEN:
        c.close("oracle quarter %s" % p, S.drik_bala(p, sid, nat, jmf), drik[p], tol["engineAbs"])
    for p in ex["discriminatingCells"]:
        c.eq("oracle full %s far from print" % p, abs(S.drik_bala(p, sid, nat, True) - drik[p]) > 30.0, True)
    # the printed natures are those strength §B0.3 gives this chart (waxing Moon; Mercury beside the Sun)
    c.eq("B0.3 natures", S.natures(chart(sid)), nat)
    c.done()


def test_PK_02_bhava_bala_follows_the_moon():
    """strength §B3.2 D21 rationale with §B9.2: on the AIFAS chart (waning Moon) the Moon's Shadbala total rises by
    4x - 120 when byNature gives way to alwaysBenefic, and so does the Bhava bala of each house whose madhya lies
    in Cancer (one house here); no other house changes."""
    v = VEC["E7b-PK-02"]
    c = Checker("E7b-PK-02 Bhava bala")
    pm = v["expected"]["perMode"]
    delta = pm["alwaysBenefic"]["MoDoubled"] - pm["byNature"]["MoDoubled"]
    c.close("printed-input delta = 4x - 120", delta, 4.0 * v["expected"]["exactFromPrintedInputs"]["x"] - 120.0, 1e-5)
    sw, ch = v["input"]["swissEphemerisCheck"], v["input"]["chart"]
    case = {"id": v["id"], "jd_ut": sw["jdUt"], "lat": ch["lat"], "lon": ch["lon"], "alt": 0.0, "tz_offset_hours": 5.5}
    now = X.strength_ext(case, {})
    before = X.strength_ext(case, {"strength.shadbala.paksha.moonMode": "byNature"})
    rows_now, rows_before = now["bhava_bala"]["houses"], before["bhava_bala"]["houses"]
    pr = v["expected"]["printedBhavaII"]
    t34, t36 = pr["TableXXXIV_p46"], pr["TableXXXVI_p50"]
    c.eq("Table XXXIV bhava II lord", t34["lord"], "Mo")
    cancer = [k + 1 for k, r in enumerate(rows_now) if r["sign"] == t34["madhyaSign"]]
    c.eq("houses with madhya in Cancer (Table XXXIV: II at 3 S 19 deg 03 min)", cancer, [t34["bhava"]])
    c.eq("Table XXXVI row is bhava II", t36["bhava"], t34["bhava"])
    c.eq("Table XXXVI adhipati = Table XXXII Moon total", t36["adhipati"], pr["TableXXXII_p42_MoTotal"])
    c.eq("Table XXXIV rupas = adhipati / 60", t34["rupas"], round(t36["adhipati"] / 60.0, 2))
    c.close("Table XXXVI row II sum is 0.30 over its printed total (print slip)",
            t36["adhipati"] + t36["dig"] + t36["drishti"] - t36["total"], 0.30, 1e-9)
    # B9.2: the oracle's bhava II adhipati is the oracle's own Moon total, under both modes
    for label, ext, patch in (("now", now, {}), ("before", before, {"strength.shadbala.paksha.moonMode": "byNature"})):
        mo_total = S.strength(case, patch)["shadbala"]["Mo"]["total"]
        c.close("%s: bhava II adhipati = Moon total" % label, ext["bhava_bala"]["houses"][t34["bhava"] - 1]["adhipati"],
                mo_total, 1e-9)
    change = rows_now[1]["adhipati"] - rows_before[1]["adhipati"]
    c.close("Moon's change vs printed inputs", change, delta, v["tolerance"]["abs"])
    for k, (a, b) in enumerate(zip(rows_now, rows_before)):
        if a["sign"] == 3:
            c.eq("bhava %d lord" % (k + 1), a["lord"], "Mo")
            c.close("bhava %d total moves by the Moon's change" % (k + 1), a["total"] - b["total"], change, 1e-9)
            for key in ("madhya", "dig", "drishti", "occupation", "day_night"):
                c.eq("bhava %d %s" % (k + 1, key), a[key], b[key])
        else:
            c.eq("bhava %d unchanged" % (k + 1), a, b)
    c.done()


def test_BB_01_high_latitude_cancer_bhavas():
    """strength §B3.2 D21 rationale with §B9.1-§B9.2 at high latitudes: a short Porphyry quadrant puts three
    (Oslo) or four (66.3 N) Sripati madhyas in Cancer, and adopting alwaysBenefic moves each of those houses, and
    no other, by the waning Moon's change 4x - 120 (pyswisseph values in the fixture)."""
    v = VEC["E7b-BB-01"]
    c = Checker(v["id"])
    charts, want = v["input"]["charts"], v["expected"]["charts"]
    c.eq("two charts", (len(charts), len(want)), (2, 2))
    tol = v["tolerance"]["abs"]
    by_nature = {"strength.shadbala.paksha.moonMode": "byNature"}
    for ch, w in zip(charts, want):
        p = ch["place"]
        # the fixture's own arithmetic (§B3.2): waning, so x under alwaysBenefic and 60 - x under byNature, twice
        c.eq("%s: waning" % p, w["elongation"] >= 180.0, True)
        c.close("%s: x = (360 - e)/3" % p, w["x"], (360.0 - w["elongation"]) / 3.0, 1e-5)
        c.close("%s: change = 4x - 120" % p, w["moonTotalChange"], 4.0 * w["x"] - 120.0, 1e-5)
        c.eq("%s: cancerBhavas from madhyaSigns" % p, w["cancerBhavas"],
             [h + 1 for h, s in enumerate(w["madhyaSigns"]) if s == 3])
        case = {"id": v["id"], "jd_ut": ch["jdUt"], "lat": ch["lat"], "lon": ch["lon"], "alt": 0.0,
                "tz_offset_hours": 1.0 if ch["lon"] < 15.0 else 2.0}
        now, before = X.strength_ext(case, {}), X.strength_ext(case, by_nature)
        sb_now, sb_before = S.strength(case, {})["shadbala"], S.strength(case, by_nature)["shadbala"]
        change = sb_now["Mo"]["total"] - sb_before["Mo"]["total"]
        c.close("%s: Moon total change" % p, change, w["moonTotalChange"], tol)
        for pl in SEVEN:
            if pl != "Mo":
                c.eq("%s: %s total unchanged" % (p, pl), sb_now[pl]["total"], sb_before[pl]["total"])
        rows_now, rows_before = now["bhava_bala"]["houses"], before["bhava_bala"]["houses"]
        c.eq("%s: madhya signs" % p, [r["sign"] for r in rows_now], w["madhyaSigns"])
        for k, (a, b) in enumerate(zip(rows_now, rows_before)):
            if k + 1 in w["cancerBhavas"]:
                c.eq("%s bhava %d lord" % (p, k + 1), a["lord"], "Mo")
                c.close("%s bhava %d adhipati = Moon total" % (p, k + 1), a["adhipati"], sb_now["Mo"]["total"], 1e-9)
                c.close("%s bhava %d total moves by the Moon's change" % (p, k + 1), a["total"] - b["total"], change, 1e-9)
                for key in ("madhya", "dig", "drishti", "occupation", "day_night"):
                    c.eq("%s bhava %d %s" % (p, k + 1, key), a[key], b[key])
            else:
                c.eq("%s bhava %d unchanged" % (p, k + 1), a, b)
    c.done()


def test_B3_2_shape_table():
    """strength §B3.2 shape table (all three modes) and the range of each mode."""
    c = Checker("S B3.2 shape table")
    rows = _vec.md_table_after(SPEC, "Shape of the Moon's single value.")
    col = {"ramanAshtami": 1, "byNature": 2, "alwaysBenefic": 3}
    checked = 0
    for r in rows:
        key = r[0]
        if key.startswith("0 (New Moon)"):
            for m, j in col.items():
                c.close("e=0 %s" % m, S.moon_paksha_single(0.0, m), float(r[j].split()[0]), 1e-12)
            checked += 1
        elif key.split()[0] in ("84", "90", "270"):
            e = float(key.split()[0])
            for m, j in col.items():
                c.close("e=%g %s" % (e, m), S.moon_paksha_single(e, m),
                        float(r[j].replace("*", "").split()[0]), 1e-12)
            checked += 1
        elif key.startswith("180"):
            for m, j in col.items():
                below, at = [float(x.replace("*", "")) for x in re.findall(r"\**\d+\**", r[j])[:2]]
                c.close("e=180- %s" % m, S.moon_paksha_single(180.0 - 1e-9, m), below, 1e-6)
                c.close("e=180 %s" % m, S.moon_paksha_single(180.0, m), at, 1e-12)
            checked += 1
        elif key.startswith("264"):
            for m, j in col.items():
                below, at = [float(x.replace("*", "")) for x in re.findall(r"\**\d+\**", r[j])[:2]]
                c.close("e=264- %s" % m, S.moon_paksha_single(264.0 - 1e-9, m), below, 1e-6)
                c.close("e=264 %s" % m, S.moon_paksha_single(264.0, m), at, 1e-12)
            checked += 1
    c.eq("rows checked", checked, 6)
    # "0 < e < 84": ramanAshtami 60 - e/3 falling to 32; the others e/3
    for e in (1.0, 30.0, 83.5):
        c.close("ramanAshtami e=%g" % e, S.moon_paksha_single(e, "ramanAshtami"), 60.0 - e / 3.0, 1e-12)
        c.close("byNature e=%g" % e, S.moon_paksha_single(e, "byNature"), e / 3.0, 1e-12)
    c.close("360- ramanAshtami -> 60", S.moon_paksha_single(360.0 - 1e-9, "ramanAshtami"), 60.0, 1e-6)
    c.close("360- byNature -> 60", S.moon_paksha_single(360.0 - 1e-9, "byNature"), 60.0, 1e-6)
    c.close("360- alwaysBenefic -> 0", S.moon_paksha_single(360.0 - 1e-9, "alwaysBenefic"), 0.0, 1e-6)
    # Range: ramanAshtami [28, 60]; byNature and alwaysBenefic [0, 60]
    grid = [k / 100.0 for k in range(36000)]
    for m, lo in (("ramanAshtami", 28.0), ("byNature", 0.0), ("alwaysBenefic", 0.0)):
        vals = [S.moon_paksha_single(e, m) for e in grid]
        c.close("%s min" % m, min(vals), lo, 1e-9)
        c.close("%s max" % m, max(vals), 60.0, 1e-2)
    c.done()


def test_B3_2_disputed_shares():
    """strength §B3.2 DISPUTED: where the modes give different Moon values (apart from e = 90 and 270)."""
    c = Checker("S B3.2 DISPUTED shares")
    n = 360 * 200
    grid = [(k + 0.5) / 200.0 for k in range(n)]        # cell centres: never exactly 90 or 270
    vals = {m: [S.moon_paksha_single(e, m) for e in grid] for m in S.MOON_MODES}

    def share(a, b):
        return sum(1 for x, y in zip(vals[a], vals[b]) if abs(x - y) > 1e-9) / float(n)

    c.close("byNature vs ramanAshtami (46.7%)", share("byNature", "ramanAshtami"), (84 + 84) / 360.0, 1e-9)
    c.close("ramanAshtami vs alwaysBenefic (50%)", share("ramanAshtami", "alwaysBenefic"), 0.5, 1e-9)
    c.close("byNature vs alwaysBenefic (50%)", share("byNature", "alwaysBenefic"), 0.5, 1e-9)
    c.eq("spec states 46.7%", "i.e. 46.7%" in SPEC, True)
    c.done()


# =============================================================================================
# §B8 Ishta / Kashta
# =============================================================================================


def test_IK_01_02_cheshta_of_sun_and_moon():
    c = Checker("E7b-IK-01/02")
    v1, v2 = VEC["E7b-IK-01"], VEC["E7b-IK-02"]
    c_sun = S.ik_c_sun(dm(v1["input"]["sunSayana"]))
    c.close("C(Sun)", c_sun, v1["expected"]["C_Sun"], v1["tolerance"]["abs"])
    c.eq("C(Sun) is not Raman's single Ayana bala 19.06",
         abs(c_sun - v1["expected"]["notTheAyanaBala"]["RamanAyanaSingle_Ex33"]) > 3.0, True)
    c.close("C(Sun) vs print 22.66 (slip 0.049)", c_sun, v1["expected"]["printed"], 0.05)
    sid = {"Mo": dm(v2["input"]["moonSid"]), "Su": dm(v2["input"]["sunSid"])}
    c.close("C(Moon)", S.ik_c_moon(sid), v2["expected"]["C_Moon"], 1e-6)
    c.close("C(Moon) print", S.ik_c_moon(sid), v2["expected"]["printed"], v2["tolerance"]["abs"])
    # C(Moon) ignores moonMode and has no fold-back to 60 - x for a waning Moon (fixture note; B8)
    waning = {"Su": 0.0, "Mo": 300.0}
    c.close("C(Moon) waning = fold(Mo - Su)/3", S.ik_c_moon(waning), 20.0, 1e-12)
    # ik_c dispatches Su and Mo to these (the same C under both methods, B8)
    c.eq("ik_c Su", S.ik_c("Su", sid, {"Su": dm(v1["input"]["sunSayana"])}, 2451545.0), c_sun)
    c.eq("ik_c Mo", S.ik_c("Mo", sid, {}, 2451545.0), S.ik_c_moon(sid))
    c.done()


def test_IK_03_04_geometric_ishta_kashta():
    c = Checker("E7b-IK-03/04")
    for vid, key, idx in (("E7b-IK-03", "ishta", 0), ("E7b-IK-04", "kashta", 1)):
        v = VEC[vid]
        U, C = v["input"]["U"], v["input"]["C"]
        for p in U:
            got = S.ishta_kashta(U[p], C[p], "geometric")[idx]
            c.close("%s %s exact" % (vid, p), got, v["expected"]["exactFromPrintedInputs"][p], 1e-4)
            c.close("%s %s printed" % (vid, p), got, v["expected"][key][p], v["tolerance"]["abs"][p])
    # bphsRashmi: Ishta = (U + C)/2, Kashta = 60 - Ishta (B8 table)
    c.eq("rashmi", S.ishta_kashta(30.0, 20.0, "bphsRashmi"), (25.0, 35.0))
    c.done()


# =============================================================================================
# §B3.4 Hora
# =============================================================================================


def test_HR_01_02_printed_sequence():
    c = Checker("E7b-HR-01/02")
    v = VEC["E7b-HR-01"]
    sr = 2450000.0
    t = sr + (8 + 6 / 60.0) / 24.0          # 20 gh 16 vig = 8 h 06 m after sunrise
    k = S.hora_index(t, sr, sr + 0.5, sr + 1.0, "equal")
    c.eq("HR-01 k", k, v["expected"]["k"])
    c.eq("HR-01 hora number", k + 1, v["expected"]["horaNumber"])
    c.eq("HR-01 lord", S.hora_lord_of(v["input"]["varaLord"], k), v["expected"]["horaLord"])
    v = VEC["E7b-HR-02"]
    sr = 2451565.5 + (7 + 17 / 60.0 - 5.5) / 24.0    # 22 Jan 2000 07:17 IST
    t = 2451565.5 + (16 + 40 / 60.0 - 5.5) / 24.0    # 16:40 IST
    k = S.hora_index(t, sr, sr + 0.45, sr + 1.0, "equal")
    c.eq("HR-02 k", k, v["expected"]["k"])
    c.eq("HR-02 hora number", k + 1, v["expected"]["horaNumber"])
    c.eq("HR-02 lord", S.hora_lord_of(v["input"]["varaLord"], k), v["expected"]["horaLord"])
    # Raman's table (pp. 51-52): row 1 = the vara lord; row 25 = the next day's lord (Sunday -> Monday)
    for i, lord in enumerate(S.WEEKDAY_LORD):
        c.eq("row 1 %s" % lord, S.hora_lord_of(lord, 0), lord)
        c.eq("row 25 %s" % lord, S.hora_lord_of(lord, 24), S.WEEKDAY_LORD[(i + 1) % 7])
    c.eq("Sunday sequence (Raman §69)", [S.hora_lord_of("Su", k) for k in range(8)],
         ["Su", "Ve", "Me", "Mo", "Sa", "Ju", "Ma", "Su"])
    c.eq("Sunday 24th = Budha", S.hora_lord_of("Su", 23), "Me")
    c.done()


def test_HR_03_05_clamp():
    c = Checker("E7b-HR-03..07 clamp")
    for vid, tz in (("E7b-HR-03", 1.0), ("E7b-HR-04", 2.0), ("E7b-HR-05", 5.5), ("E7b-HR-06", 3.0),
                    ("E7b-HR-07", 2.0)):
        v = VEC[vid]
        i = v["input"]
        ex = v["expected"]
        # pure: the clamp at the fixture's sunrise instants
        k = S.hora_index(i["tJdUt"], i["sunriseJdUt"], i["sunriseJdUt"] + 0.5, i["nextSunriseJdUt"], "equal")
        c.eq("%s k (pure)" % vid, k, ex["horaIndex"])
        c.eq("%s lord (pure)" % vid, S.hora_lord_of(i["varaLord"], k), ex["horaLord"])
        unclamped = int((i["tJdUt"] - i["sunriseJdUt"]) * 24.0 // 1)
        c.eq("%s unclamped k" % vid, unclamped, ex["unclampedWouldGive"]["k"])
        c.eq("%s unclamped lord" % vid, S.hora_lord_of(i["varaLord"], unclamped), ex["unclampedWouldGive"]["horaLord"])
        c.eq("%s inside [sr + 24 h, nsr)" % vid, i["sunriseJdUt"] + 1.0 <= i["tJdUt"] < i["nextSunriseJdUt"], True)
        # full oracle at the place (DEFAULT hinduGeometric): its own Vedic day and Hora bala
        case = {"id": vid, "jd_ut": i["tJdUt"], "lat": i["lat"], "lon": i["lon"], "alt": 0.0, "tz_offset_hours": tz}
        res = S.strength(case)
        day = res["day"]
        c.close("%s sunrise" % vid, day["sunrise"], i["sunriseJdUt"], 0.5 * SECOND)
        c.close("%s next sunrise" % vid, day["nextSunrise"], i["nextSunriseJdUt"], 0.5 * SECOND)
        c.eq("%s vara" % vid, day["vara"]["lord"], i["varaLord"])
        ctx = res["context"]
        c.eq("%s context horaIndex" % vid, ctx["horaIndex"], ex["horaIndex"])
        c.eq("%s context horaLord" % vid, ctx["horaLord"], ex["horaLord"])
        for p in SEVEN:
            c.eq("%s hora bala %s" % (vid, p), res["shadbala"][p]["hora"], float(ex["horaBala"].get(p, 0)))
    c.done()


def test_HR_06_polar_day_length():
    """strength §B3.4 / C.14: the first Vedic day after the 2025 midnight sun at Murmansk (68.97 N, 33.08 E) lasts
    24 h 28.6 min, so the clamped 24th hora lasts 1 h 28.6 min; 0.01° further south the day is over 4 min shorter
    (the day length is ill-conditioned in latitude near the polar circle)."""
    v = VEC["E7b-HR-06"]
    c = Checker(v["id"])
    i, ex = v["input"], v["expected"]
    s = S._settings({})
    c.eq("DEFAULT sunrise", s["sunrise.definition"], v["settings"]["core.sunrise.definition"])
    excess_fix = (i["nextSunriseJdUt"] - i["sunriseJdUt"] - 1.0) * 1440.0
    c.close("fixture L - 24 h (min)", excess_fix, ex["dayLengthMinusDayMinutes"], 0.01)
    c.close("fixture 24th hora (min)", 60.0 + excess_fix, ex["twentyFourthHoraMinutes"], 0.01)
    day = S.vedic_day_at(i["tJdUt"], i["lat"], i["lon"], s)
    excess = (day["nextSunrise"] - day["sunrise"] - 1.0) * 1440.0
    c.close("oracle L - 24 h (min)", excess, ex["dayLengthMinusDayMinutes"], 0.01)
    c.eq("24th hora rounds to 1 h 29 min", round(60.0 + excess), 89)
    near = i["latitudeSensitivity"]
    d2 = S.vedic_day_at(i["tJdUt"], near["lat"], near["lon"], s)
    c.close("68.96 N sunrise", d2["sunrise"], near["sunriseJdUt"], 0.5 * SECOND)
    c.close("68.96 N next sunrise", d2["nextSunrise"], near["nextSunriseJdUt"], 0.5 * SECOND)
    shorter = excess - (d2["nextSunrise"] - d2["sunrise"] - 1.0) * 1440.0
    c.eq("0.01 deg south: over 4 min shorter", shorter > 4.0, True)
    c.done()


def test_HR_07_longyearbyen_example_not_bound():
    """strength §B3.4 / C.14 (E7b fix round 4): the polar figures are examples, not a bound. At Longyearbyen
    (78.22 N, 15.65 E) the first Vedic day after the 2025 midnight sun lasts 24 h 48.9 min, so ahoratra/24 would
    move the boundary before the 24th hora by 23/24 of that excess, 46.9 min: more than Murmansk's 27.4 min
    (E7b-HR-06) and more than the 27 min C.14 used to give as the limit."""
    v = VEC["E7b-HR-07"]
    c = Checker(v["id"])
    i, ex = v["input"], v["expected"]
    s = S._settings({})
    c.eq("DEFAULT sunrise", s["sunrise.definition"], v["settings"]["core.sunrise.definition"])
    c.eq("DEFAULT hora mode", s["strength.shadbala.hora.mode"], v["settings"]["strength.shadbala.hora.mode"])
    # the fixture's own numbers hang together
    excess_fix = (i["nextSunriseJdUt"] - i["sunriseJdUt"] - 1.0) * 1440.0
    c.close("fixture L - 24 h (min)", excess_fix, ex["dayLengthMinusDayMinutes"], 0.01)
    c.close("fixture 24th hora (min)", 60.0 + excess_fix, ex["twentyFourthHoraMinutes"], 0.01)
    c.close("fixture move = 23/24 of the excess", excess_fix * 23.0 / 24.0, ex["ahoratraBoundaryMoveMinutes"], 0.01)
    murmansk = VEC["E7b-HR-06"]["expected"]["dayLengthMinusDayMinutes"] * 23.0 / 24.0
    c.close("Murmansk move from E7b-HR-06", murmansk, ex["exceedsMinutes"]["murmanskMoveE7bHR06"], 1e-4)
    # the oracle's own Vedic day at the place
    day = S.vedic_day_at(i["tJdUt"], i["lat"], i["lon"], s)
    c.close("oracle sunrise", day["sunrise"], i["sunriseJdUt"], 0.5 * SECOND)
    c.close("oracle next sunrise", day["nextSunrise"], i["nextSunriseJdUt"], 0.5 * SECOND)
    excess = (day["nextSunrise"] - day["sunrise"] - 1.0) * 1440.0
    c.close("oracle L - 24 h (min)", excess, ex["dayLengthMinusDayMinutes"], 0.01)
    c.eq("24th hora rounds to 1 h 49 min", round(60.0 + excess), 109)
    move = excess * 23.0 / 24.0
    c.close("oracle move (min)", move, ex["ahoratraBoundaryMoveMinutes"], 0.01)
    c.eq("move > Murmansk's", move > murmansk, True)
    c.eq("move > the former 27-min cap", move > ex["exceedsMinutes"]["formerCap"], True)
    near = i["latitudeSensitivity"]
    d2 = S.vedic_day_at(i["tJdUt"], near["lat"], near["lon"], s)
    c.close("78.21 N sunrise", d2["sunrise"], near["sunriseJdUt"], 0.5 * SECOND)
    c.close("78.21 N next sunrise", d2["nextSunrise"], near["nextSunriseJdUt"], 0.5 * SECOND)
    shorter = excess - (d2["nextSunrise"] - d2["sunrise"] - 1.0) * 1440.0
    c.eq("0.01 deg south: over 4 min shorter", shorter > 4.0, True)
    c.done()


def test_B3_4_unequal_index():
    """strength §B3.4 'unequal': day k = min(11, floor(12(t - sr)/(ss - sr))); night 12 + min(11, ...)."""
    c = Checker("S B3.4 unequal horas")
    sr, ss, nsr = 100.0, 100.5, 101.25           # 12 h day, 18 h night
    for t, k in ((100.0, 0), (100.04, 0), (100.0417, 1), (100.4999, 11), (100.5, 12), (100.5624, 12),
                 (100.5626, 13), (101.2499, 23)):
        c.eq("unequal t=%r" % t, S.hora_index(t, sr, ss, nsr, "unequal"), k)
    for t, k in ((100.0, 0), (100.5, 12), (101.0, 23), (101.2499, 23)):   # equal: clamp at 23
        c.eq("equal t=%r" % t, S.hora_index(t, sr, ss, nsr, "equal"), k)
    c.done()


# =============================================================================================
# §B3.0 polar context
# =============================================================================================


def _tromso(vid):
    i = VEC[vid]["input"]
    return {"id": vid, "jd_ut": i["tJdUt"], "lat": i["lat"], "lon": i["lon"], "alt": 0.0, "tz_offset_hours": 1.0}


def test_PO_01_day_birth_without_next_sunrise():
    v = VEC["E7b-PO-01"]
    c = Checker(v["id"])
    i, ex = v["input"], v["expected"]
    res = S.strength(_tromso(v["id"]), UPPER_LIMB)
    day = res["day"]
    c.close("sunrise", day["sunrise"], i["sunriseJdUt"], 0.5 * SECOND)
    c.close("sunset", day["sunset"], i["sunsetJdUt"], 0.5 * SECOND)
    c.eq("next sunrise", day["nextSunrise"], i["nextSunriseJdUt"])
    c.close("t - sr (min)", (i["tJdUt"] - day["sunrise"]) * 1440, i["minutes"]["t-sr"], 0.01)
    c.close("ss - t (min)", (day["sunset"] - i["tJdUt"]) * 1440, i["minutes"]["ss-t"], 0.01)
    c.eq("shadbala defined", res["shadbala"] is not None, ex["shadbalaDefined"])
    c.eq("no SUNRISE_POLAR", [w["code"] for w in res["warnings"] if w["code"] == "SUNRISE_POLAR"], [])
    for k, e in ex["context"].items():
        c.eq("context %s" % k, res["context"][k], e)
    for p in SEVEN:
        c.eq("tribhaga %s" % p, res["shadbala"][p]["tribhaga"], float(ex["tribhagaBala"].get(p, 0)))
        c.eq("vara %s" % p, res["shadbala"][p]["vara"], float(ex["varaBala"].get(p, 0)))
        c.eq("hora %s" % p, res["shadbala"][p]["hora"], float(ex["horaBala"].get(p, 0)))
    c.eq("dump shadbala non-null", S.shadbala(_tromso(v["id"]), UPPER_LIMB) is not None, True)
    ext = X.strength_ext(_tromso(v["id"]), UPPER_LIMB)
    c.eq("bhava bala computed", ext["bhava_bala"] is not None, True)
    c.eq("bhava bala birth period = context class", ext["bhava_bala"]["birth_period"], ex["context"]["birthTimeClass"])
    c.eq("ishta/kashta computed", sorted(ext["ishta_kashta"]), sorted(SEVEN))
    # fixture note: under the DEFAULT hinduGeometric the Sun does not rise that day, so the instant is undefined
    d = S.strength(_tromso(v["id"]))
    c.eq("hinduGeometric: undefined", d["shadbala"], None)
    polar = [w for w in d["warnings"] if w["code"] == "SUNRISE_POLAR"]
    c.eq("hinduGeometric: one SUNRISE_POLAR", len(polar), 1)
    c.eq("hinduGeometric: missing", polar[0]["data"]["missing"], "sunrise")
    c.eq("hinduGeometric: period", polar[0]["data"]["period"], None)
    c.done()


def test_PO_02_03_undefined():
    c = Checker("E7b-PO-02/03")
    for vid in ("E7b-PO-02", "E7b-PO-03"):
        v = VEC[vid]
        res = S.strength(_tromso(vid), UPPER_LIMB)
        ex = v["expected"]
        c.eq("%s shadbala" % vid, res["shadbala"], ex["shadbala"])
        c.eq("%s context" % vid, res["context"], ex["context"])
        c.eq("%s dump shadbala null" % vid, S.shadbala(_tromso(vid), UPPER_LIMB), None)
        ext = X.strength_ext(_tromso(vid), UPPER_LIMB)
        c.eq("%s bhavaBala" % vid, ext["bhava_bala"], ex["bhavaBala"])
        c.eq("%s ishta/kashta null with shadbala" % vid, ext["ishta_kashta"], None)
        c.eq("%s exactly one warning" % vid, len(res["warnings"]), 1)
        w, e = res["warnings"][0], ex["warnings"][0]
        for k in ("code", "severity", "source"):
            c.eq("%s %s" % (vid, k), w[k], e[k])
        c.eq("%s data.period" % vid, w["data"]["period"], e["data"]["period"])
        if vid == "E7b-PO-02":
            c.eq("%s data.missing" % vid, w["data"]["missing"], e["data"]["missing"])
            c.eq("%s message" % vid, w["message"], e["message"])
        else:   # "equals day.missing joined with ',' (first entry 'sunrise')"
            c.eq("%s data.missing" % vid, w["data"]["missing"], ",".join(res["day"]["missing"]))
            c.eq("%s first missing" % vid, res["day"]["missing"][0], "sunrise")
    c.done()


def test_B3_0_message_lists():
    """strength §B3.0 message: one event alone, two as 'a or b', three as 'a, b or c'; empty -> fallback text."""
    c = Checker("S B3.0 message")

    def day(missing, day_parts=False, sunset=None):
        return {"missing": missing, "flags": {"dayParts": day_parts}, "sunset": sunset}

    pre = "Ṣaḍbala and Bhāva bala are not computed: this Vedic day has no "
    # strength §B3.0 <needs> table, by row and hora.mode
    all3 = "Tribhāga, Vāra and Horā bala need it"
    needs = {"sunrise": (all3, all3),
             "sunset": ("Tribhāga bala needs it", "Tribhāga and Horā bala need it"),
             "next": ("the night thirds of Tribhāga bala need it",
                      "the night thirds of Tribhāga bala and the night horās need it")}
    for missing, listed, row in ((["sunrise"], "sunrise", "sunrise"), (["sunset"], "sunset", "sunset"),
                                 (["nextSunrise"], "next sunrise", "next"),
                                 (["sunset", "nextSunrise"], "sunset or next sunrise", "sunset"),
                                 (["sunrise", "sunset", "nextSunrise"], "sunrise, sunset or next sunrise", "sunrise"),
                                 ([], "usable sunrise and sunset", "sunrise")):
        for k, mode in enumerate(("equal", "unequal")):
            w = S.polar_warning(10.0, day(missing), mode)
            c.eq("message %r %s" % (missing, mode), w["message"], pre + listed + " at this place (%s)." % needs[row][k])
        w = S.polar_warning(10.0, day(missing))
        c.eq("default hora mode equal %r" % missing, w["message"], pre + listed + " at this place (%s)." % needs[row][0])
        c.eq("data.missing %r" % missing, w["data"]["missing"], ",".join(missing))
        c.eq("period %r" % missing, w["data"]["period"], None)
    c.eq("spec example", "e.g. `no sunrise, sunset or next sunrise`" in SPEC, True)
    for row in needs.values():
        for text in row:
            c.eq("spec <needs> %r" % text, ("`%s`" % text) in SPEC, True)
    # through strength(): PO-02's night birth under hora.mode unequal
    res = S.strength(_tromso("E7b-PO-02"), dict(UPPER_LIMB, **{"strength.shadbala.hora.mode": "unequal"}))
    c.eq("PO-02 unequal message", res["warnings"][0]["message"],
         pre + "next sunrise at this place (%s)." % needs["next"][1])
    w = S.polar_warning(10.0, day(["nextSunrise"], True, 9.5))
    c.eq("night period", w["data"]["period"], "night")
    w = S.polar_warning(9.0, day(["nextSunrise"], True, 9.5))
    c.eq("before sunset: period null", w["data"]["period"], None)
    # the predicate
    for flags, ss, t, exp in (({"dayParts": False, "night": False}, None, 5.0, (False, None)),
                              ({"dayParts": True, "night": False}, 6.0, 5.0, (True, "day")),
                              ({"dayParts": True, "night": False}, 6.0, 6.0, (False, "night")),
                              ({"dayParts": True, "night": True}, 6.0, 6.0, (True, "night"))):
        c.eq("defined %r t=%r" % (flags, t), S.sunrise_context(t, {"flags": flags, "sunset": ss}), exp)
    c.done()


# =============================================================================================
# §B3.6 Yuddha
# =============================================================================================


def test_YD_01_02_no_war():
    c = Checker("E7b-YD-01/02")
    for vid, key, extra in (("E7b-YD-01", "longitudesTranscribed", {"Su": dm("180°53′55″"), "Mo": dm("311°17′19″")}),
                            ("E7b-YD-02", "longitudesPrinted_TableI", {"Su": dm("277°52′"), "Mo": dm("115°18′")})):
        v = VEC[vid]
        sid = {k: dm(x) for k, x in v["input"][key].items()}
        sid.update(extra)
        s = S._settings({"core.grahaYuddha.maxSeparationDeg": v["settings"]["core.grahaYuddha.maxSeparationDeg"]})
        lat = {p: 0.1 * k for k, p in enumerate(SEVEN)}
        speed = {p: 1.0 for p in SEVEN}
        wars, excl = S.graha_yuddha(sid, lat, None, speed, s)
        c.eq("%s wars" % vid, wars, v["expected"]["contextYuddha"])
        c.eq("%s exclusions" % vid, excl, [])
        yud, ctx = S.yuddha_bala(wars, {p: _flat_comps(10.0) for p in SEVEN}, "bphs")
        for p in SEVEN:
            c.eq("%s yuddha %s" % (vid, p), yud[p], float(v["expected"]["yuddhaBala"][p]))
        c.eq("%s context" % vid, ctx, [])
    me_ve = abs(S.signed_diff(RAMAN_LON["Me"], RAMAN_LON["Ve"]))
    c.close("YD-01 smallest separation Me-Ve 10°21′38″", me_ve, 10 + 21 / 60.0 + 38 / 3600.0, 1.0 / 3600.0)
    seps = [abs(S.signed_diff(RAMAN_LON[a], RAMAN_LON[b])) for i, a in enumerate(S.STAR) for b in S.STAR[i + 1:]]
    c.close("YD-01 Me-Ve is the smallest", min(seps), me_ve, 0.0)
    c.done()


def _flat_comps(v):
    return {k: v for k in ("sthana", "dig", "natonnata", "paksha", "tribhaga", "abda", "masa", "vara", "hora",
                           "kala_wo_yuddha", "cheshta", "naisargika", "drik")}


def test_YD_03_raman_diameter():
    v = VEC["E7b-YD-03"]
    c = Checker(v["id"])
    tol = v["tolerance"]["abs"]
    for p, d in v["input"]["diameters"].items():
        c.eq("diameter %s" % p, S.DISC_DIAMETER[p], d)
    c.eq("diameters all differ", len(set(S.DISC_DIAMETER.values())), 5)
    case1, case2 = v["input"]["cases"]
    # case 1: P_a - P_b = 100 (Ma, Sa)
    a, b = case1["pair"]
    pre_p = {a: 100.0 + case1["P_a_minus_P_b"], b: 100.0}
    c.close("Ma/Sa amount", S.yuddha_amount("ramanDiameter", a, b, {}, pre_p), v["expected"]["amounts"][0], tol)
    # case 2: components identical except Vara (Me 45, Ju 0): P includes Vara (and Abda, Masa)
    a, b = case2["pair"]
    comps = {p: _flat_comps(10.0) for p in SEVEN}
    comps[a] = dict(comps[a], vara=45.0)
    comps[b] = dict(comps[b], vara=0.0)
    c.close("Me/Ju P difference", S.raman_p(comps[a]) - S.raman_p(comps[b]), case2["P_a_minus_P_b"], 0.0)
    war = {"a": a, "b": b, "winner": a, "loser": b, "rule": "lesserLongitude"}
    yud, ctx = S.yuddha_bala([war], comps, "ramanDiameter")
    c.close("Me/Ju amount", ctx[0]["amount"], v["expected"]["amounts"][1], tol)
    c.close("winner +amount", yud[a], v["expected"]["amounts"][1], tol)
    c.close("loser -amount", yud[b], -v["expected"]["amounts"][1], tol)
    c.eq("context entry", sorted(ctx[0]), ["amount", "loser", "rule", "victor"])
    c.eq("context rule echoes the pair", ctx[0]["rule"], "lesserLongitude")
    # PYJ's P (no Abda, Masa, Vara) would give 0 (fixture pyjhoraWouldGiveForSecondCase)
    pyj = abs((S.raman_p(comps[a]) - comps[a]["vara"]) - (S.raman_p(comps[b]) - comps[b]["vara"])) / 183.8
    c.close("PYJ P gives", pyj, v["expected"]["pyjhoraWouldGiveForSecondCase"], 0.0)
    # Abda and Masa are in P as well; Ayana and Yuddha are not (Raman §76 "up to Horabala")
    c.eq("P with abda", S.raman_p(dict(comps[b], abda=comps[b]["abda"] + 15.0)) - S.raman_p(comps[b]), 15.0)
    c.eq("P with masa", S.raman_p(dict(comps[b], masa=comps[b]["masa"] + 30.0)) - S.raman_p(comps[b]), 30.0)
    c.eq("P ignores yuddha", S.raman_p(dict(comps[b], yuddha=9.0)), S.raman_p(comps[b]))
    c.eq("P ignores cheshta, naisargika, drik",
         S.raman_p(dict(comps[b], cheshta=1.0, naisargika=2.0, drik=3.0)), S.raman_p(comps[b]))
    c.eq("P ignores ayana", S.raman_p(dict(comps[b], ayana=50.0)), S.raman_p(comps[b]))
    c.done()


def test_B3_6_consumption_of_astro_core_7_4():
    """strength §B3.6: wars come from astro-core §7.4 (victor chain, Venus rule, combust exclusion, samagama), the
    Sun and the Moon never fight, several wars sum per planet from the pre-yuddha values."""
    c = Checker("S B3.6 consumption")
    base = {"Su": 200.0, "Mo": 300.0, "Ma": 10.0, "Me": 100.0, "Ju": 10.5, "Ve": 150.0, "Sa": 10.8}
    lat = {"Su": 0.0, "Mo": 1.0, "Ma": -1.0, "Me": 0.0, "Ju": 0.5, "Ve": 0.0, "Sa": 0.2}
    mag = {"Ma": 1.0, "Me": 0.0, "Ju": -2.0, "Ve": -4.0, "Sa": 0.5}
    speed = {p: 1.0 for p in SEVEN}
    s = S._settings(None)
    wars, excl = S.graha_yuddha(base, lat, mag, speed, s)
    c.eq("pairs in STAR order", [(w["a"], w["b"]) for w in wars], [("Ma", "Ju"), ("Ma", "Sa"), ("Ju", "Sa")])
    c.eq("northernLatitude winners", [w["winner"] for w in wars], ["Ju", "Sa", "Ju"])
    c.eq("rules", {w["rule"] for w in wars}, {"northernLatitude"})
    comps = {p: _flat_comps(0.0) for p in SEVEN}
    for p, t in (("Ma", 300.0), ("Ju", 350.0), ("Sa", 280.0)):
        comps[p] = dict(comps[p], sthana=t)
    yud, ctx = S.yuddha_bala(wars, comps, "bphs")
    c.eq("Ju wins twice", yud["Ju"], 50.0 + 70.0)
    c.eq("Ma loses twice", yud["Ma"], -50.0 - 20.0)
    c.eq("Sa wins one, loses one", yud["Sa"], 20.0 - 70.0)
    c.eq("Sun and Moon never", (yud["Su"], yud["Mo"]), (0.0, 0.0))
    c.eq("context order", [(x["victor"], x["loser"], x["amount"]) for x in ctx],
         [("Ju", "Ma", 50.0), ("Sa", "Ma", 20.0), ("Ju", "Sa", 70.0)])
    # lesserLongitude (Raman §76): the smaller zodiacal longitude wins, also across 0° Aries
    s2 = S._settings({"core.grahaYuddha.victorRule": "lesserLongitude"})
    w2, _ = S.graha_yuddha(base, lat, mag, speed, s2)
    c.eq("lesserLongitude winners", [w["winner"] for w in w2], ["Ma", "Ma", "Ju"])
    wrap = dict(base, Ma=359.8, Ju=0.3, Sa=200.0)
    w3, _ = S.graha_yuddha(wrap, lat, mag, speed, s2)
    c.eq("lesserLongitude across 0°", [(w["a"], w["b"], w["winner"]) for w in w3], [("Ma", "Ju", "Ma")])
    # latitude tie -> brightness fallback; total tie -> samagama exclusion (never a war, never an exception)
    tie = dict(lat, Ma=0.5)
    w4, x4 = S.graha_yuddha(dict(base, Sa=200.0), tie, mag, speed, s)
    c.eq("brightness fallback", [(w["winner"], w["rule"]) for w in w4], [("Ju", "brightness")])
    w5, x5 = S.graha_yuddha(dict(base, Sa=200.0), tie, dict(mag, Ma=-2.0), speed, s)
    c.eq("samagama", (w5, [(x["a"], x["b"], x["reason"]) for x in x5]), ([], [("Ma", "Ju", "samagama")]))
    # venusAlwaysWins and the strict orb
    vv = dict(base, Ve=10.2, Sa=200.0)
    w6, _ = S.graha_yuddha(vv, dict(lat, Ve=-5.0), mag, speed, S._settings({"core.grahaYuddha.venusAlwaysWins": True}))
    c.eq("Venus always wins", [(w["a"], w["b"], w["winner"], w["rule"]) for w in w6 if "Ve" in (w["a"], w["b"])],
         [("Ma", "Ve", "Ve", "venusAlwaysWins"), ("Ju", "Ve", "Ve", "venusAlwaysWins")])
    edge = dict(base, Ju=11.0, Sa=200.0)            # Ma-Ju exactly 1.0 apart: not a war (strict)
    w7, _ = S.graha_yuddha(edge, lat, mag, speed, s)
    c.eq("separation == orb is no war", w7, [])
    # excludeCombust (astro-core 7.2 orbs; Mercury retrograde 12)
    sunny = dict(base, Su=12.0, Me=10.6, Sa=200.0)
    w8, x8 = S.graha_yuddha(sunny, lat, mag, speed, S._settings({"core.grahaYuddha.excludeCombust": True}))
    c.eq("combust exclusions", [(x["a"], x["b"], x["reason"]) for x in x8],
         [("Ma", "Me", "combust"), ("Ma", "Ju", "combust"), ("Me", "Ju", "combust")])
    c.eq("combust: no wars", w8, [])
    c.done()


# =============================================================================================
# §B0.3 Mercury
# =============================================================================================


def test_ME_01_02_03_mercury():
    c = Checker("E7b-ME-01..03")
    v = VEC["E7b-ME-01"]
    sid = chart({"Me": dm(v["input"]["MeSid"].split(" ")[0]), "Su": dm(v["input"]["SuSid"].split(" ")[0]),
                 "Mo": dm("311°17′19″")})
    for rule in v["settings"]["strength.common.mercuryRule"]:
        nat = S.natures(sid, mercury_rule=rule)
        c.eq("ME-01 %s" % rule, nat["Me"], -1)
        c.close("ME-01 %s paksha" % rule, S.paksha_bala("Me", sid, nat), v["expected"]["pakshaMe"],
                v["tolerance"]["abs"])
    v = VEC["E7b-ME-02"]
    i = v["input"]
    sid = chart({"Me": dm(i["MeSid"]), "Su": dm(i["SuSid"]), "Ke": i["KeSid_swissEphemerisMeanNode"],
                 "Mo": dm("115°18′")})
    sid["Ra"] = S.norm360(sid["Ke"] + 180.0)
    c.eq("ME-02 co-tenants", sorted(b for b in ("Su", "Mo", "Ma", "Ju", "Ve", "Sa", "Ra", "Ke")
                                    if S.sign_of(sid[b]) == S.sign_of(sid["Me"])), sorted(i["coTenants"]))
    for rule in v["settings"]["strength.common.mercuryRule"]:
        for nodes in v["settings"]["strength.common.nodesCountForMercury"]:
            nat = S.natures(sid, nodes_count=nodes, mercury_rule=rule)
            c.eq("ME-02 %s nodes=%s" % (rule, nodes), nat["Me"], -1)
            c.close("ME-02 %s nodes=%s paksha" % (rule, nodes), S.paksha_bala("Me", sid, nat),
                    v["expected"]["pakshaMe"], v["tolerance"]["abs"])
    v = VEC["E7b-ME-03"]
    i = v["input"]
    sid = chart({"Me": dm(i["MeSid"]), "Ju": dm(i["coTenants"]["Ju"]), "Sa": dm(i["coTenants"]["Sa"]),
                 "Su": dm("146°37′19″"), "Mo": dm("309°50′")})
    # strength §B0.3 / functional §1.3 step 4: d(g) = abs(λg − λMe)
    c.close("ME-03 distance Ju", abs(sid["Ju"] - sid["Me"]), dm(i["distances"]["Ju"]), 1e-9)
    c.close("ME-03 distance Sa", abs(sid["Sa"] - sid["Me"]), dm(i["distances"]["Sa"]), 1e-9)
    for tie in v["settings"]["strength.common.mercuryTieRule"]:
        nat = S.natures(sid, tie_rule=tie, mercury_rule="majority")
        c.eq("ME-03 tie %s" % tie, "benefic" if nat["Me"] > 0 else "malefic", v["expected"][tie])
    nat = S.natures(sid, mercury_rule="anyMalefic")
    c.eq("ME-03 anyMalefic", "benefic" if nat["Me"] > 0 else "malefic", v["expected"]["anyMalefic"])
    # pakshaMe_nearest 54.38 = the printed benefic value (structure; E7b-PK-04)
    c.eq("ME-03 nearest takes x", S.natures(sid)["Me"], 1)
    c.done()


def test_B0_3_mercury_rules():
    """strength §B0.3 table: majority / anyMalefic, the counts, nodes, and the equidistant tie -> benefic."""
    c = Checker("S B0.3 Mercury rules")
    base = {"Su": 200.0, "Mo": 300.0, "Ma": 250.0, "Me": 15.0, "Ju": 100.0, "Ve": 50.0, "Sa": 150.0,
            "Ra": 330.0, "Ke": 150.0}
    c.eq("alone -> benefic", S.natures(base)["Me"], 1)
    c.eq("alone anyMalefic -> benefic", S.natures(base, mercury_rule="anyMalefic")["Me"], 1)
    two_b = dict(base, Ju=10.0, Ve=20.0, Sa=29.0)
    c.eq("2 benefics vs 1 malefic -> benefic", S.natures(two_b)["Me"], 1)
    c.eq("... anyMalefic -> malefic", S.natures(two_b, mercury_rule="anyMalefic")["Me"], -1)
    two_m = dict(base, Sa=10.0, Ma=20.0, Ju=29.0)
    c.eq("1 benefic vs 2 malefics -> malefic", S.natures(two_m)["Me"], -1)
    node = dict(base, Ju=12.0, Ra=20.0, Ke=200.0)
    c.eq("tie with Rahu; Rahu farther -> nearest Jupiter benefic", S.natures(node)["Me"], 1)
    c.eq("nodes off: Jupiter alone -> benefic", S.natures(node, nodes_count=False)["Me"], 1)
    node2 = dict(base, Ju=5.0, Ra=20.0, Ke=200.0)
    c.eq("tie with Rahu nearer -> malefic", S.natures(node2)["Me"], -1)
    c.eq("tie rule benefic", S.natures(node2, tie_rule="benefic")["Me"], 1)
    eq = dict(base, Ju=10.0, Sa=20.0)               # Ju and Sa exactly 5° either side of Mercury
    c.eq("equidistant opposite natures -> benefic", S.natures(eq)["Me"], 1)
    c.eq("equidistant, tie rule malefic", S.natures(eq, tie_rule="malefic")["Me"], -1)
    # the Moon as co-tenant follows the waxing test (B0.3 scope note), not moonMode
    wan = dict(base, Su=0.0, Mo=10.0 + 0.0, Sa=25.0)   # Moon at e = 10 (waxing) in Aries with Saturn
    c.eq("waxing Moon co-tenant is benefic", S.natures(wan)["Mo"], 1)
    wan2 = dict(base, Su=170.0, Mo=10.0)               # e = 200: waning, yet benefic under ramanAshtami
    c.eq("e=200 is benefic for the Moon's own Paksha bala", S.moon_paksha_benefic(200.0, "ramanAshtami"), True)
    c.eq("e=200 waning Moon co-tenant is malefic", S.natures(wan2)["Mo"], -1)
    c.eq("e=200 waning Moon alone with Mercury -> malefic Mercury", S.natures(wan2)["Me"], -1)
    # the nearest distance is abs(λg − λMe), one subtraction (functional §1.3 step 4), not |signedDiff|: here the
    # Sun is nearer by one ulp, while the signedDiff form calls the two equidistant (functional.md, E10a step 2)
    ulp = dict(base, Me=6.448725733350855, Ve=3.822439794252385, Su=9.075011672449325, Mo=150.0)
    c.eq("ulp case: abs distances differ", abs(ulp["Su"] - ulp["Me"]) < abs(ulp["Ve"] - ulp["Me"]), True)
    c.eq("ulp case: signedDiff distances are equal",
         abs(S.signed_diff(ulp["Su"], ulp["Me"])) == abs(S.signed_diff(ulp["Ve"], ulp["Me"])), True)
    c.eq("ulp case: Sun nearer -> Mercury malefic", S.natures(ulp)["Me"], -1)
    c.done()


# =============================================================================================
# §B9.4 birth-time class
# =============================================================================================


def test_B9_4_birth_time_class():
    c = Checker("S B9.4 birth-time class")
    w = 24 / 1440.0
    sr, ss, nsr = 0.0, 0.5, 1.0
    # exact strict boundary at sr = 0 (|t - 0| = t exactly); clear 0.1 % margins elsewhere
    for t, e in ((0.0, "twilight"), (w, "day"), (0.999 * w, "twilight"), (0.5 - 1.001 * w, "day"),
                 (0.5 - 0.999 * w, "twilight"), (0.5, "twilight"), (0.5 + 0.999 * w, "twilight"),
                 (0.5 + 1.001 * w, "night"), (1.0 - 1.001 * w, "night"), (1.0 - 0.999 * w, "twilight"),
                 (0.25, "day"), (0.75, "night")):
        c.eq("t=%r" % t, S.birth_time_class(t, sr, ss, nsr, 24), e)
    c.eq("no next sunrise: day birth", S.birth_time_class(0.25, sr, ss, None, 24), "day")
    c.eq("no next sunrise: near sunset", S.birth_time_class(0.5 - w * 0.5, sr, ss, None, 24), "twilight")
    c.eq("no next sunrise: test skipped", S.birth_time_class(1.0 - 0.999 * w, sr, ss, None, 24), "night")
    c.eq("twilightMinutes 0: never twilight", S.birth_time_class(0.0, sr, ss, nsr, 0), "day")
    c.eq("twilightMinutes 120", S.birth_time_class(0.08, sr, ss, nsr, 120), "twilight")
    c.done()
