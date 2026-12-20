"""Oracle tests for transits.py: transit ledger, Saturn cycle, gochara and kakṣyā, docs/spec/transits.md (T), package
E13a (+O).

Expected values come only from test/fixtures/external/E13a.json (published values: PAC-NL26, VAYA, Drik Panchang,
AstroSage, HinduPad, Wikipedia, Phaladīpikā, Sūrya Siddhānta, dekhopanchang, PVR Chart 6), from the rule-derived
boundary table of T §6.5 and from the COMPUTED vectors of T §4.6 (read from the spec text; the two twins agree within
1 ms), never from the TypeScript engine's code (whose sources for this package were not read). The invariant tests
(T §7) check properties of the oracle's own output; they assert no numbers.

Run: python -I -m pytest oracle/tests/test_transits.py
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
from _vec import Checker


import swisseph as swe

import astro
import compare
import dump
import dump_registry as reg
import transits as T
import unknown_time as ut

with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E13a.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}

# Each vector test owns a fixed list of fixture ids; test_fixture_coverage checks that the lists partition E13a.json and
# that every owned vector was read.
OWNED = {
    "test_pac_vectors": ["PAC-SU-2026", "PAC-MO-0110", "PAC-MO-0116", "PAC-MA-2026", "PAC-ME-2026", "PAC-VE-2026",
                         "PAC-JU-2026", "PAC-SA-2026", "PAC-ME-LOOP-90", "PAC-ME-LOOP-90-CUT", "PAC-VE-LOOP-180",
                         "PAC-VE-LOOP-180-CUT"],
    "test_vaya_vectors": ["VAYA-SA-SIGN", "VAYA-SA-STATION", "VAYA-SA-NAK-2025", "VAYA-JU-2025", "VAYA-RA-2025",
                          "VAYA-KE-2025"],
    "test_drik_vectors": ["DRIK-SA-SIGN-DATES", "DRIK-JU-SIGN-2025-DATES", "DRIK-SA-NAK-2025-DATES",
                          "DRIK-SA-STATION-2025"],
    "test_saturn_cycle_vectors": ["SADE-PI-VAYA", "SADE-PI-AS", "SADE-PI-HP", "DHAIYA-LE-8", "DHAIYA-PI-4",
                                  "KANTAKA-PD117", "SADE-DEG-WP"],
    "test_gochara_vectors": ["PD26-FAV", "PD26-VEDHA-SU", "PD26-VEDHA-MO", "PD26-VEDHA-MA-SA", "PD26-VEDHA-ME",
                             "PD26-VEDHA-JU", "PD26-VEDHA-VE", "PD26-CASE-1", "PD26-CASE-2"],
    "test_kakshya_vectors": ["KAK-ORDER", "KAK-DEKHO-RANGES", "KAK-PVR-C6"],
}
READ = set()

SEC = 1.0 / 86400.0
MINUTE = 60.0 * SEC
IST = 5.5 / 24.0
REPORT = []  # measured agreement, printed by test_fixture_coverage (the module's last test; visible with pytest -s)


def vec(vid):
    READ.add(vid)
    return VEC[vid]


def _reset_sky():
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)  # the engine ΔT (SE's own model), not a dump case's fixed value
    astro.init()


_reset_sky()

# ---------------------------------------------------------------------------------------------
# time helpers (UTC is taken as UT1: |UT1 − UTC| < 0.9 s, far inside every tolerance here)
# ---------------------------------------------------------------------------------------------

_ISO = re.compile(r"^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?Z?)?$")


def jd_utc(s):
    m = _ISO.match(s)
    if not m:
        raise ValueError("cannot parse %r" % s)
    y, mo, d, hh, mi, ss = m.groups()
    hour = int(hh or 0) + int(mi or 0) / 60.0 + float(ss or 0) / 3600.0
    return swe.julday(int(y), int(mo), int(d), hour, swe.GREG_CAL)


def tt_to_ut(jd_tt):
    u = jd_tt
    for _ in range(4):
        u = jd_tt - swe.deltat(u)
    return u


def civil_date(jd_ut, offset=IST):
    y, m, d, _h = swe.revjul(jd_ut + offset, swe.GREG_CAL)
    return "%04d-%02d-%02d" % (y, m, d)


def days_between(date_a, date_b):
    return round(jd_utc(date_a) - jd_utc(date_b))


def fmt_ut(jd):
    y, m, d, h = swe.revjul(jd, swe.GREG_CAL)
    sec = round(h * 3600.0)
    return "%04d-%02d-%02dT%02d:%02d:%02dZ" % (y, m, d, sec // 3600, sec // 60 % 60, sec % 60)


# ---------------------------------------------------------------------------------------------
# event matching (fixture "matching.events")
# ---------------------------------------------------------------------------------------------


def _same_kind(x, e):
    if e["body"] != x["body"] or e["kind"] != x["kind"]:
        return False
    if x["kind"] == "station":
        return e["station"] == x["station"]
    return (e["from"], e["to"], e["motion"], e["contrary"]) == (x["from"], x["to"], x["motion"], x["contrary"])


def _describe(x):
    if x["kind"] == "station":
        return "%s station %s" % (x["body"], x["station"])
    return "%s %s %d->%d %s%s" % (x["body"], x["kind"], x["from"], x["to"], x["motion"],
                                  " contrary" if x["contrary"] else "")


def match_events(c, vid, engine, expected, when, complete_kinds, bodies, lon_tol=None):
    """Each expected event matches exactly one engine event (same body, kind, from/to/motion/contrary or station) whose
    instant passes when(x, e) -> (ok, |diff| in seconds or None); with complete_kinds, no other engine event of those
    kinds for `bodies` may exist. Returns the worst |diff| in seconds per (body, kind class)."""
    used, worst = set(), {}
    for i, x in enumerate(expected):
        hits = []
        for j, e in enumerate(engine):
            if not _same_kind(x, e):
                continue
            ok, diff = when(x, e)
            if ok:
                hits.append((j, diff, e))
        label = "%s #%d %s" % (vid, i, _describe(x))
        c.eq(label + ": matches exactly one engine event", len(hits), 1)
        if len(hits) == 1:
            j, diff, e = hits[0]
            used.add(j)
            if diff is not None:
                key = "%s %s" % (x["body"], "station" if x["kind"] == "station" else "crossing")
                worst[key] = max(worst.get(key, 0.0), diff)
            if lon_tol is not None and x["kind"] == "station" and "lon" in x:
                c.close(label + ": station lon", e["lon"], x["lon"], lon_tol(x), angle=True)
    if complete_kinds:
        extra = [_describe(e) + " @ " + fmt_ut(e["jdUt"]) for j, e in enumerate(engine)
                 if j not in used and e["kind"] in complete_kinds and e["body"] in bodies]
        c.eq("%s: no engine event outside the expected list" % vid, extra, [])
    return worst


def _within_seconds(tol_s, expected_ut):
    def when(x, e):
        d = abs(e["jdUt"] - expected_ut(x)) / SEC
        return d <= tol_s(x), d
    return when


def _on_ist_date(x, e):
    return civil_date(e["jdUt"]) == x["dateIst"], None


def _window_around(jds, pad=15.0):
    return math.floor(min(jds)) - pad + 0.5, math.floor(max(jds)) + pad + 0.5


# ---------------------------------------------------------------------------------------------
# T §3 ledger: external vectors
# ---------------------------------------------------------------------------------------------


def test_pac_vectors():
    """PAC-NL26 (IMD Positional Astronomy Centre) 2026 tables: complete event lists, initial states, loops (INV-042
    fixtures). Expected instants are TT; converted with the engine ΔT (SE's own model)."""
    c = Checker("E13a PAC-NL26 ledger vectors")
    _reset_sky()
    for vid in OWNED["test_pac_vectors"]:
        v = vec(vid)
        inp, exp, tol = v["input"], v["expected"], v["tolerance"]
        s = T.settings(inp["settings"])
        t0, t1 = jd_utc(inp["startUtc"]), jd_utc(inp["endUtc"])
        led = T.ledger(t0, t1, s, inp["bodies"])
        rows = {r["body"]: r for r in led["initial"]}
        for x in exp["initial"]:
            r = rows[x["body"]]
            for k in ("sign", "nakshatra", "retrograde"):
                c.eq("%s initial %s %s" % (vid, x["body"], k), r[k], x[k])
            c.close("%s initial %s lon" % (vid, x["body"]), r["lon"], x["lon"], tol["initialLonDeg"], angle=True)

        def tol_s(x, tol=tol):
            t = tol["events"][x["body"]]
            return t["stationSeconds"] if x["kind"] == "station" else t["crossingSeconds"]

        def lon_tol(x, tol=tol):
            return tol["events"][x["body"]]["stationLonDeg"]

        worst = match_events(c, vid, led["events"], exp["events"],
                             _within_seconds(tol_s, lambda x: tt_to_ut(x["jdTt"])),
                             exp["completeKinds"], inp["bodies"], lon_tol)
        REPORT.append("%-20s %3d events  worst |engine - PAC| s: %s" % (
            vid, len(exp["events"]), ", ".join("%s %.1f" % kv for kv in sorted(worst.items()))))
    c.done()


def test_vaya_vectors():
    """VAYA transit archive: Saturn 2022-2034 sign crossings (three contrary re-entries), 13 sidereal-speed stations,
    Saturn nakṣatra 2025, Jupiter 2025, mean Rāhu and Ketu 2025 (UT ±3 min; an event's own `minutes` overrides it: the
    two plan-fixes E13 instants, Saturn into Pisces 2025-03-29T16:15Z and Jupiter into Gemini 2025-05-14T17:06Z, ±2 min)."""
    c = Checker("E13a VAYA ledger vectors")
    _reset_sky()
    for vid in OWNED["test_vaya_vectors"]:
        v = vec(vid)
        inp, exp = v["input"], v["expected"]
        s = T.settings(inp["settings"])
        jds = [jd_utc(x["utc"]) for x in exp["events"]]
        t0, t1 = _window_around(jds)
        led = T.ledger(t0, t1, s, inp["bodies"])
        tol_min = v["tolerance"]["minutes"]
        worst = match_events(c, vid, led["events"], exp["events"],
                             _within_seconds(lambda x, m=tol_min: x.get("minutes", m) * 60.0, lambda x: jd_utc(x["utc"])),
                             exp["completeKinds"], inp["bodies"])
        REPORT.append("%-20s %3d events  worst |engine - VAYA| s: %s" % (
            vid, len(exp["events"]), ", ".join("%s %.0f" % kv for kv in sorted(worst.items()))))
    # the two plan-fixes E13 instants carry their own ±2 min in the fixture
    pf = [(e["utc"], e.get("minutes")) for vid in ("VAYA-SA-SIGN", "VAYA-JU-2025") for e in VEC[vid]["expected"]["events"]
          if e.get("minutes") is not None]
    c.eq("plan-fixes E13 instants at ±2 min", sorted(pf), [("2025-03-29T16:15Z", 2), ("2025-05-14T17:06Z", 2)])
    c.done()


def test_drik_vectors():
    """Drik Panchang civil dates (IST) of Saturn and Jupiter crossings; DRIK-SA-STATION-2025 (asserted false) is only
    reported: Drik times stations by the tropical speed (T §11.3 open question 1)."""
    c = Checker("E13a Drik Panchang civil-date vectors")
    _reset_sky()
    for vid in OWNED["test_drik_vectors"]:
        v = vec(vid)
        if not v["asserted"]:
            s = T.settings()
            t0, t1 = jd_utc("2025-01-01"), jd_utc("2026-01-01")
            led = T.ledger(t0, t1, s, ["Sa"])
            st = [e for e in led["events"] if e["kind"] == "station"]
            for p in v["published"]:
                e = [x for x in st if x["station"] == p["station"]]
                drik = jd_utc(p["dateIst"] + "T" + p["timeIst"]) - IST
                if len(e) == 1:
                    REPORT.append("%-20s %s: engine %s, Drik %s IST (engine - Drik = %+.0f min; not asserted)" % (
                        vid, p["station"], fmt_ut(e[0]["jdUt"] + IST)[:-4] + " IST", p["dateIst"] + " " + p["timeIst"],
                        (e[0]["jdUt"] - drik) / MINUTE))
            continue
        inp, exp = v["input"], v["expected"]
        s = T.settings(inp["settings"])
        t0, t1 = _window_around([jd_utc(x["dateIst"]) for x in exp["events"]])
        led = T.ledger(t0, t1, s, inp["bodies"])
        match_events(c, vid, led["events"], exp["events"], _on_ist_date, exp["completeKinds"], inp["bodies"])
        margin = min(min(abs(e["jdUt"] + IST - jd_utc(civil_date(e["jdUt"]))),
                         abs(jd_utc(civil_date(e["jdUt"])) + 1.0 - (e["jdUt"] + IST)))
                     for e in led["events"] if any(_same_kind(x, e) and _on_ist_date(x, e)[0] for x in exp["events"]))
        REPORT.append("%-20s %3d events on their IST dates; smallest margin to an IST midnight %.1f h" % (
            vid, len(exp["events"]), margin * 24.0))
    c.done()


# ---------------------------------------------------------------------------------------------
# T §4 Saturn cycle: external vectors
# ---------------------------------------------------------------------------------------------


def _edge_ok(c, label, got, want, minutes):
    """An expected edge: a UTC instant string (within `minutes`) or {dateIst}."""
    if isinstance(want, dict):
        c.eq(label + " (IST date)", civil_date(got), want["dateIst"])
        return None
    d = abs(got - jd_utc(want)) / MINUTE
    c.eq(label + " within %g min of %s (engine %s)" % (minutes, want, fmt_ut(got)), d <= minutes, True)
    return d


def _check_zone(c, label, got, want, minutes):
    """Fixture 'matching.saturn': raw and merged lists in order with the same length; edges per _edge_ok; house, sign,
    phase and open flags exact."""
    worst = 0.0
    for key in ("raw", "merged"):
        if key not in want:
            continue
        g, w = got[key], want[key]
        c.eq("%s %s length" % (label, key), len(g), len(w))
        for i, (a, b) in enumerate(zip(g, w)):
            lab = "%s %s[%d]" % (label, key, i)
            for edge in ("start", "end"):
                d = _edge_ok(c, "%s %s" % (lab, edge), a[edge], b[edge], minutes)
                worst = max(worst, d or 0.0)
            for k in ("openStart", "openEnd", "sign", "house", "phase"):
                if k in b:
                    c.eq("%s %s" % (lab, k), a[k], b[k])
            if key == "merged":
                c.eq("%s phases length" % lab, len(a["phases"]), len(b["phases"]))
                for j, (pa, pb) in enumerate(zip(a["phases"], b["phases"])):
                    c.eq("%s phases[%d] phase" % (lab, j), pa["phase"], pb["phase"])
                    for edge in ("start", "end"):
                        d = _edge_ok(c, "%s phases[%d] %s" % (lab, j, edge), pa[edge], pb[edge], minutes)
                        worst = max(worst, d or 0.0)
    return worst


_PRINTED = re.compile(r"(\d{4}-\d\d-\d\d)\s*…\s*(\d{4}-\d\d-\d\d)")


def _check_printed(c, label, raws, printed, days):
    """Printed AstroSage rows 'YYYY-MM-DD … YYYY-MM-DD' against the IST civil dates of the engine raw intervals, in
    order, ±days (AS-SS states no date convention)."""
    spans = [_PRINTED.search(p).groups() for p in printed]
    c.eq(label + " printed row count", len(raws), len(spans))
    for i, (r, (a, b)) in enumerate(zip(raws, spans)):
        da = days_between(civil_date(r["start"]), a)
        db = days_between(civil_date(r["end"]), b)
        c.eq("%s printed[%d] start %s vs engine IST %s within %d day" % (label, i, a, civil_date(r["start"]), days),
             abs(da) <= days, True)
        c.eq("%s printed[%d] end %s vs engine IST %s within %d day" % (label, i, b, civil_date(r["end"]), days),
             abs(db) <= days, True)


def _cycle(v):
    inp = v["input"]
    s = T.settings(inp["settings"])
    return T.saturn_cycle(inp["natal"], jd_utc(inp["startUtc"]), jd_utc(inp["endUtc"]), s)


def test_saturn_cycle_vectors():
    c = Checker("E13a Saturn-cycle vectors")
    _reset_sky()

    v = vec("SADE-PI-VAYA")
    sat = _cycle(v)
    mins = v["tolerance"]["instantMinutes"]
    w = _check_zone(c, "SADE-PI-VAYA sadeSati", sat["sadeSati"], v["expected"]["sadeSati"], mins)
    c.eq("SADE-PI-VAYA sadeSati basis", sat["sadeSati"]["basis"], "sign")
    c.eq("SADE-PI-VAYA sadeSati reference sign", sat["sadeSati"]["referenceSign"], 11)
    for z in ("ashtama", "kantaka", "dhaiya"):
        _check_zone(c, "SADE-PI-VAYA " + z, sat[z], v["expected"][z], mins)
    c.eq("SADE-PI-VAYA search not clipped", (sat["search"]["clippedLo"], sat["search"]["clippedHi"]), (False, False))
    REPORT.append("%-20s 7 raw + 1 merged span; worst |engine - VAYA| edge %.1f min" % ("SADE-PI-VAYA", w))

    v = vec("SADE-PI-AS")
    sat = _cycle(v)
    raws, want = sat["sadeSati"]["raw"], v["expected"]["sadeSati"]["raw"]
    c.eq("SADE-PI-AS raw length", len(raws), len(want))
    days = v["tolerance"]["days"]
    worst = 0
    for i, (r, x) in enumerate(zip(raws, want)):
        c.eq("SADE-PI-AS raw[%d] sign" % i, r["sign"], x["sign"])
        c.eq("SADE-PI-AS raw[%d] phase" % i, r["phase"], x["phase"])
        for edge, key in (("start", "startDate"), ("end", "endDate")):
            d = days_between(civil_date(r[edge]), x[key])
            worst = max(worst, abs(d))
            c.eq("SADE-PI-AS raw[%d] %s %s vs engine IST %s within %d day" % (i, edge, x[key], civil_date(r[edge]),
                                                                              days), abs(d) <= days, True)
    REPORT.append("%-20s 7 raw intervals; worst |engine IST date - AstroSage| %d day" % ("SADE-PI-AS", worst))

    v = vec("SADE-PI-HP")
    sat = _cycle(v)
    raws = sat["sadeSati"]["raw"]
    for i, x in enumerate(v["expected"]["sadeSati"]["rawSubset"]):
        hits = [r for r in raws if r["phase"] == x["phase"] and civil_date(r["start"]) == x["startDate"]
                and civil_date(r["end"]) == x["endDate"]]
        c.eq("SADE-PI-HP rawSubset[%d] phase %d %s .. %s found once" % (i, x["phase"], x["startDate"], x["endDate"]),
             len(hits), 1)

    v = vec("DHAIYA-LE-8")
    sat = _cycle(v)
    exp = v["expected"]
    mins = v["tolerance"]["instantMinutes"]
    _check_zone(c, "DHAIYA-LE-8 ashtama", sat["ashtama"], exp["ashtama"], mins)
    c.eq("DHAIYA-LE-8 dhaiya raw (= ashtama)", sat["dhaiya"]["raw"], sat["ashtama"]["raw"])
    c.eq("DHAIYA-LE-8 dhaiya merged (= ashtama)", sat["dhaiya"]["merged"], sat["ashtama"]["merged"])
    for z in ("kantaka", "sadeSati"):
        _check_zone(c, "DHAIYA-LE-8 " + z, sat[z], exp[z], mins)
    _check_printed(c, "DHAIYA-LE-8 AS-SS", sat["ashtama"]["raw"], exp["printed"]["AS-SS leo.asp"],
                   v["tolerance"]["printedDays"])

    v = vec("DHAIYA-PI-4")
    sat = _cycle(v)
    exp = v["expected"]
    for z in ("dhaiya", "kantaka"):
        _check_zone(c, "DHAIYA-PI-4 " + z, sat[z], exp[z], v["tolerance"]["instantMinutes"])
    _check_printed(c, "DHAIYA-PI-4 AS-SS", sat["dhaiya"]["raw"], [exp["printed"]["AS-SS pisces.asp row 14"]],
                   v["tolerance"]["printedDays"])

    v = vec("KANTAKA-PD117")
    c.eq("KANTAKA-PD117 kantaka houses from the Moon", list(T.KANTAKA_HOUSES["moon"]), v["expected"]["kantakaHouses"])
    c.eq("KANTAKA-PD117 kantaka houses from the Lagna", list(T.KANTAKA_HOUSES["lagna"]),
         v["expected"]["kantakaHousesFromLagna"])
    # and the cycle uses exactly these zones: every kantaka raw house is one of them (DHAIYA-PI-4 above has house 4)
    c.eq("KANTAKA-PD117 houses used by saturn_cycle", sorted({r["house"] for r in sat["kantaka"]["raw"]} - {4, 7, 10}),
         [])
    # over a full Saturn cycle each reference lists exactly its houses (Moon in Gemini, Lagna in Scorpio)
    for ref, key in (("moon", "kantakaHouses"), ("lagna", "kantakaHousesFromLagna")):
        sk = T.settings({"transits.kantaka.reference": ref})
        full = T.saturn_cycle({"moonSign": 2, "moonLon": 75.0, "lagnaSign": 7}, jd_utc("1995-01-01"),
                              jd_utc("2026-01-01"), sk)
        rs = 2 if ref == "moon" else 7
        c.eq("KANTAKA-PD117 %s: houses over a Saturn cycle" % ref,
             sorted({r["house"] for r in full["kantaka"]["raw"]}), v["expected"][key])
        c.eq("KANTAKA-PD117 %s: sign = house from the reference" % ref,
             all(r["sign"] == (rs + r["house"] - 1) % 12 for r in full["kantaka"]["raw"]), True)

    v = vec("SADE-DEG-WP")
    lm = v["input"]["natalMoonLon"]
    s = T.settings(v["input"]["settings"])
    c.eq("SADE-DEG-WP basis setting", s["transits.sadeSati.basis"], "degreeWindow")
    b0 = astro.norm(lm - 45.0)
    c.eq("SADE-DEG-WP window start", b0, v["expected"]["windowStartLon"])
    c.eq("SADE-DEG-WP window end", astro.norm(b0 + 90.0), v["expected"]["windowEndLon"])
    for x in v["expected"]["inZone"]:
        c.eq("SADE-DEG-WP Saturn at %r in zone" % x["saturnLon"], T.c_arc(x["saturnLon"], b0) in (0, 1, 2), x["in"])
    c.done()


# ---------------------------------------------------------------------------------------------
# T §5 gochara: external vectors
# ---------------------------------------------------------------------------------------------

_EXEMPT_NAMES = {"Saturn": "Sa", "the Sun": "Su", "Mercury": "Me", "the Moon": "Mo"}


def test_gochara_vectors():
    c = Checker("E13a gochara vectors (Phaladeepika 26)")
    v = vec("PD26-FAV")
    s = T.settings(v["input"]["settings"])
    fav = v["expected"]["favourableHouses"]
    for p in T.GRAHAS:
        c.eq("PD26-FAV table %s" % p, list(T.FAVOURABLE[T.table_role(p, s)]), fav[p])
        # through gochara(): p in each house 1..12 from a Moon in Aries; every other graha in Libra
        got = []
        for h in range(1, 13):
            signs = {q: 6 for q in T.GRAHAS}
            signs[p] = h - 1
            row = [r for r in T.gochara({"moonSign": 0, "lagnaSign": 0}, signs, s) if r["body"] == p][0]
            if row["favourable"]:
                got.append(h)
        c.eq("PD26-FAV gochara() %s favourable houses" % p, got, fav[p])

    s = T.settings()
    for vid in ("PD26-VEDHA-SU", "PD26-VEDHA-MO", "PD26-VEDHA-MA-SA", "PD26-VEDHA-ME", "PD26-VEDHA-JU",
                "PD26-VEDHA-VE"):
        v = vec(vid)
        for p, pairs in v["expected"]["pairs"].items():
            want = {int(k): x for k, x in pairs.items()}
            c.eq("%s table %s" % (vid, p), T.VEDHA[p], want)
            text = v["expected"]["exemption"][p]
            exempt_by = None if text == "none" else _EXEMPT_NAMES[text.replace("not obstructed by ", "")]
            # through gochara(): p in favourable house h, q in the vedha house, every other graha in p's own house
            for h, vh in sorted(want.items()):
                for q in T.SEVEN:
                    if q == p:
                        continue
                    signs = {r: h - 1 for r in T.GRAHAS}
                    signs[q] = vh - 1
                    row = [r for r in T.gochara({"moonSign": 0, "lagnaSign": 0}, signs, s) if r["body"] == p][0]
                    c.eq("%s gochara() %s in %d: vedha house" % (vid, p, h), row["vedhaHouse"], vh)
                    c.eq("%s gochara() %s in %d, %s in %d: vedhaBy" % (vid, p, h, q, vh), row["vedhaBy"],
                         [] if q == exempt_by else [q])
                    c.eq("%s gochara() %s in %d, %s in %d: obstructed" % (vid, p, h, q, vh), row["obstructed"],
                         q != exempt_by)

    # The PD26-CASE vectors are hand applications of PD 26.2-26.8 with settings {}: the DEFAULT node rule is asSun (PD
    # 26.2, the nodes like the Sun; docs/plan/SCOPE.md ruling 1, 2026-12-08). Under the DISPUTED asSaturn the same rows
    # hold except the one cell PD 26.2 changes: Saturn's row has no 10th, so CASE-1's Rahu in the 10th is not favourable
    # (the nodes have no vedha by DEFAULT, PD 26.3-26.8, so nothing else moves).
    as_saturn_delta = {"PD26-CASE-1": {"Ra": {"favourable": False}}, "PD26-CASE-2": {}}
    for vid in ("PD26-CASE-1", "PD26-CASE-2"):
        v = vec(vid)
        inp = v["input"]
        c.eq("%s settings: the DEFAULT" % vid, inp["settings"], {})
        c.eq("%s DEFAULT node rule" % vid, T.settings(inp["settings"])["transits.gochara.nodes"], "asSun")
        for label, s, delta in (
                ("DEFAULT", T.settings(inp["settings"]), {}),
                ("asSaturn", T.settings(dict(inp["settings"], **{"transits.gochara.nodes": "asSaturn"})),
                 as_saturn_delta[vid])):
            rows = T.gochara(inp["natal"], inp["transitSigns"], s)
            c.eq("%s %s row count" % (vid, label), len(rows), len(v["expected"]["rows"]))
            for r, x in zip(rows, v["expected"]["rows"]):
                want_row = dict(x, **delta.get(x["body"], {}))
                c.eq("%s %s row keys" % (vid, label), sorted(r), sorted(want_row))
                for k, want in want_row.items():
                    c.eq("%s %s %s %s" % (vid, label, x["body"], k), r[k], want)
    c.done()


# ---------------------------------------------------------------------------------------------
# T §6 kakṣyā: external vectors and the rule-derived boundary table
# ---------------------------------------------------------------------------------------------


def test_kakshya_vectors():
    c = Checker("E13a kakshya vectors")
    v = vec("KAK-ORDER")
    for sign in range(12):
        for d, i, lord in zip(v["input"]["degInSign"], v["expected"]["index"], v["expected"]["lord"]):
            k = T.kakshya_of(30.0 * sign + d)
            c.eq("KAK-ORDER sign %d deg %g" % (sign, d), (k["sign"], k["index"], k["lord"]), (sign, i, lord))

    v = vec("KAK-DEKHO-RANGES")
    for i, rng in enumerate(v["expected"]["ranges"]):
        lo, hi = rng["fromDeg"], rng["toDeg"]
        for sign in (0, 5, 11):
            base = 30.0 * sign
            c.eq("KAK-DEKHO %s from %g (inclusive), sign %d" % (rng["lord"], lo, sign),
                 T.kakshya_of(base + lo)["lord"], rng["lord"])
            last = math.nextafter(base + hi, -math.inf)
            c.eq("KAK-DEKHO %s just below %g (exclusive end), sign %d" % (rng["lord"], hi, sign),
                 T.kakshya_of(last)["lord"], rng["lord"])
            c.eq("KAK-DEKHO index %d" % i, T.kakshya_of(base + lo)["index"], i)

    v = vec("KAK-PVR-C6")
    inp = v["input"]
    signs = dict(inp["contributorSigns"])
    av = T.ashtakavarga(signs)
    order = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"]
    for label, body, sign in (("Sun's prastara, Aries (contributor order Su Mo Ma Me Ju Ve Sa La)", "Su", 0),
                              ("Mercury's prastara, Gemini", "Me", 2)):
        c.eq("KAK-PVR-C6 printed column " + label, [av["prastara"][body][k][sign] for k in order],
             inp["printedColumns"][label])
    for case, x in zip(inp["cases"], v["expected"]["rows"]):
        r = T.kakshya_row(case["body"], case["lon"], av)
        for k, want in x.items():
            c.eq("KAK-PVR-C6 %s at %g %s" % (case["body"], case["lon"], k), r[k], want)
    c.done()


def test_kakshya_rules():
    """T §6.5 boundary table (rule-derived), INV-T6 (index = partIndex) and INV-T7 (Σ bindus over the 8 kakṣyā lords =
    BAV) on random placements."""
    c = Checker("E13a kakshya rules (T 6.5, INV-T6, INV-T7)")
    q = 3.75  # 3°45′
    table = [(0.0, 0, "Sa"), (q - 1e-9, 0, "Sa"), (q, 1, "Ju"), (26.25, 7, "As"),
             (29.0 + 59.0 / 60.0 + 59.0 / 3600.0, 7, "As")]
    for d, i, lord in table:
        k = T.kakshya_of(d)
        c.eq("T 6.5 deg %r" % d, (k["index"], k["lord"]), (i, lord))
    k = T.kakshya_of(359.99999999999994)
    c.eq("T 6.5 abs 359.99999999999994", (k["sign"], k["index"], k["lord"]), (11, 7, "As"))
    rnd = random.Random(1313)
    for _ in range(20000):
        lon = rnd.uniform(0.0, 360.0)
        k = T.kakshya_of(lon)
        sg, d = int(math.floor(lon / 30.0)), lon - 30.0 * math.floor(lon / 30.0)
        c.eq("INV-T6 lon %r" % lon, (k["sign"], k["index"]), (sg, min(7, int(math.floor(d / 3.75)))))
    for t in range(300):
        signs = {p: rnd.randrange(12) for p in ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "La"]}
        av = T.ashtakavarga(signs)
        for p in T.SEVEN:
            for sg in range(12):
                c.eq("INV-T7 #%d %s sign %d" % (t, p, sg), sum(av["prastara"][p][lord][sg] for lord in T.KAKSHYA_ORDER),
                     av["bav"][p][sg])
    # nodes: no Aṣṭakavarga of their own
    r = T.kakshya_row("Ra", 100.0, av)
    c.eq("Ra kakshya row bindu/bav null, sav present", (r["bindu"], r["bav"], r["sav"]), (None, None, av["sav"][3]))
    c.done()


# ---------------------------------------------------------------------------------------------
# T §7 invariants on the oracle's own ledgers (no expected numbers)
# ---------------------------------------------------------------------------------------------


STRICT_STATION = [0, 0]  # [stations checked, stations where retro(s − 1 ms) already equals the new state]


def _pred_value(tr, e):
    if e["kind"] == "sign":
        return T.c_sign
    if e["kind"] == "nakshatra":
        return T.c_nakshatra
    raise ValueError(e["kind"])


def _check_ledger_invariants(c, label, led, s, t0, t1, place=None):
    ctx = T._Ctx(s, place)
    topo = None if place is None or not s["core.positions.topocentric"] else (place["lon"], place["lat"], place["alt"])
    tracks = {b: T._Track(ctx, b) for b in led["bodies"]}
    init = {r["body"]: r for r in led["initial"]}
    for b in led["bodies"]:
        tr = tracks[b]
        evs = [e for e in led["events"] if e["body"] == b]
        # INV-059 and INV-T5
        last = None
        for e in evs:
            if e["kind"] == "station":
                new = e["station"] == "retrograde"
                # T §3.3 / §3.5: retro(s) is the new state. The strict INV-059 form retro(s − 1 ms) = old is NOT
                # achievable: SE's speed is noise-dominated (|v| ~ 1e-8 °/d) within up to ±1.2 s of a Saturn station,
                # so the sign flips many times there (report finding F1). Checked instead: the state 5 s either side
                # (outside the measured noise zone, max width 2.3 s for Saturn 1990-2030); the strict form is counted.
                c.eq("%s station %s: retro(s) is the new state" % (label, b), tr.retro(e["jdUt"]), new)
                if b not in T.NODES:
                    # INV-059 gives a clearance for Ma-Sa: the T §2 predicate is the geocentric speed also under
                    # topocentric positions; true-node runs can be shorter than any fixed clearance
                    c.eq("%s station %s: old state 5 s before, new 5 s after" % (label, b),
                         (tr.retro(e["jdUt"] - 5 * SEC), tr.retro(e["jdUt"] + 5 * SEC)), (not new, new))
                if topo is None:
                    STRICT_STATION[0] += 1
                    if tr.retro(e["jdUt"] - T.MS) == new:
                        STRICT_STATION[1] += 1
                if last is not None:
                    c.eq("%s INV-T5 %s stations alternate" % (label, b), e["station"] != last, True)
                last = e["station"]
            else:
                cls = _pred_value(tr, e)
                c.eq("%s INV-059 %s %s at %r" % (label, b, e["kind"], e["jdUt"]),
                     (cls(tr.lon(e["jdUt"] - T.MS)), cls(tr.lon(e["jdUt"]))), (e["from"], e["to"]))
            c.eq("%s window membership" % label, t0 < e["jdUt"] < t1, True)
        for kind, cls in (("sign", T.c_sign), ("nakshatra", T.c_nakshatra)):
            n = T.N_CLASSES[kind]
            ks = [e for e in evs if e["kind"] == kind]
            # INV-042 (a) chain
            cur = init[b][kind]
            for e in ks:
                c.eq("%s INV-042a %s %s chain" % (label, b, kind), e["from"], cur)
                cur = e["to"]
                # (b) ±1 and motion
                c.eq("%s INV-042b %s %s step" % (label, b, kind), e["to"],
                     (e["from"] + (1 if e["motion"] == "direct" else -1)) % n)
                c.eq("%s INV-T contrary %s" % (label, b), e["contrary"],
                     (e["motion"] == "direct") if b in T.NODES else (e["motion"] == "retrograde"))
            if not ks or ks[-1]["jdUt"] < t1 - T.MS:
                c.eq("%s INV-042a %s %s last to = class at t1 - 1 ms" % (label, b, kind), cur, cls(tr.lon(t1 - T.MS)))
            # (c) parity
            u = sum(1 if e["motion"] == "direct" else -1 for e in ks)
            c0 = init[b][kind]
            path = [(c0 + i) % n for i in range(1, u + 1)] if u > 0 else [(c0 - i) % n for i in range(0, -u)]
            for k in range(n):
                crossed = sum(1 for e in ks if (e["to"] if e["motion"] == "direct" else e["from"]) == k)
                c.eq("%s INV-042c %s %s boundary %d parity" % (label, b, kind, k), crossed % 2, path.count(k) % 2)
        # INV-T4: initial = a chart computed at t0 (default node rule: astro reports Ra/Ke retrograde); the motion is
        # the chart rule on the T §2 predicate, i.e. the R flag of the same chart with geocentric positions
        if s["core.nodes.alwaysRetrograde"]:
            pos = astro.body_position(t0, b, topo, s["core.nodes.type"])
            mot = astro.body_position(t0, b, None, s["core.nodes.type"])
            c.eq("%s INV-T4 %s initial" % (label, b),
                 (init[b]["sign"], init[b]["nakshatra"], init[b]["retrograde"], init[b]["lon"]),
                 (T.c_sign(pos["lon"]), astro.nakshatra_pada(pos["lon"])["index"], mot["retro"], pos["lon"]))
        # INV-T5: the first emitted station turns away from the initial motion
        first = [e for e in evs if e["kind"] == "station"][:1]
        for e in first:
            c.eq("%s INV-T5 %s first station turns from the initial motion" % (label, b),
                 e["station"] == "retrograde", not init[b]["retrograde"])
    # T §3.6 ordering
    keys = [T.event_sort_key(e) for e in led["events"]]
    c.eq("%s events sorted" % label, keys == sorted(keys), True)
    # INV-T9: Ketu sign events = Rahu sign events within 1 ms, same motion and contrary
    if "Ra" in led["bodies"] and "Ke" in led["bodies"]:
        ra = [e for e in led["events"] if e["body"] == "Ra" and e["kind"] == "sign"]
        ke = [e for e in led["events"] if e["body"] == "Ke" and e["kind"] == "sign"]
        c.eq("%s INV-T9 count" % label, len(ra), len(ke))
        for a, k in zip(ra, ke):
            c.eq("%s INV-T9 instant" % label, abs(a["jdUt"] - k["jdUt"]) <= T.MS, True)
            c.eq("%s INV-T9 motion/contrary" % label, (a["motion"], a["contrary"]), (k["motion"], k["contrary"]))
            c.eq("%s INV-T9 Ke sign = Ra sign + 6" % label, (k["from"], k["to"]),
                 ((a["from"] + 6) % 12, (a["to"] + 6) % 12))


def test_ledger_invariants():
    c = Checker("E13a ledger invariants (INV-042, INV-059, INV-T4/T5/T9)")
    _reset_sky()
    cases = [
        ("default 2026-2028", {}, "2026-01-01", "2028-01-01"),
        ("true nodes, not always R, 2024-2026", {"core.nodes.type": "true", "core.nodes.alwaysRetrograde": False},
         "2024-03-07T05:00:00Z", "2026-03-07T17:00:00Z"),
        ("true nodes, always R, 1903", {"core.nodes.type": "true"}, "1903-05-01", "1904-02-01"),
        ("mean nodes, not always R, 2091", {"core.nodes.alwaysRetrograde": False}, "2091-02-02", "2092-06-30"),
    ]
    for label, patch, a, b in cases:
        s = T.settings(patch)
        t0, t1 = jd_utc(a), jd_utc(b)
        led = T.ledger(t0, t1, s)
        _check_ledger_invariants(c, label, led, s, t0, t1)
        st = [e for e in led["events"] if e["kind"] == "station" and e["body"] in T.NODES]
        if s["core.nodes.type"] == "true" and not s["core.nodes.alwaysRetrograde"]:
            c.eq("%s true-node stations emitted" % label, len(st) > 20, True)
            ra_st = [e["jdUt"] for e in st if e["body"] == "Ra"]
            ke_st = [e["jdUt"] for e in st if e["body"] == "Ke"]
            c.eq("%s Ke stations = Ra stations" % label, ke_st, ra_st)
        else:
            c.eq("%s no node stations" % label, st, [])
        if s["core.nodes.type"] == "mean":
            c.eq("%s mean nodes always contrary false, retrograde" % label,
                 {(e["motion"], e["contrary"]) for e in led["events"] if e["body"] in T.NODES},
                 {("retrograde", False)})
    REPORT.append("strict INV-059 for stations (retro(s - 1 ms) = old): fails at %d of %d stations (finding F1)"
                  % (STRICT_STATION[1], STRICT_STATION[0]))
    c.done()


DELHI = {"lon": 77.209, "lat": 28.6139, "alt": 216.0}


def _bisect(pred, a, b):
    """T §3.5 reference bisection, restated for the tests (pred: instant -> class or motion)."""
    pa = pred(a)
    while (b - a) > T.MS:
        m = (a + b) / 2.0
        if pred(m) == pa:
            a = m
        else:
            b = m
    return b


def _sub_interval(t, led, body, t0, t1, h):
    """The monotonic sub-interval (T §3.3) that holds instant t: its grid interval (a, b] of the window grid, split at
    an emitted station inside it."""
    k = math.floor((t - t0) / h)
    while t0 + k * h >= t:
        k -= 1
    while t0 + (k + 1) * h < t:
        k += 1
    a, b = max(t0 + k * h, t0), min(t0 + (k + 1) * h, t1)
    st = [e["jdUt"] for e in led["events"] if e["body"] == body and e["kind"] == "station" and a < e["jdUt"] <= b]
    if not st:
        return a, b
    return (a, st[0]) if t <= st[0] else (st[0], b)


def test_topocentric():
    """T §3.1 / §3.5 under core.positions.topocentric: the ledger invariants that hold for any settings, every Ma-Sa
    crossing equal to the reference bisection on its monotonic sub-interval, and the reconcile probe (an arc boundary
    inside topocentric Saturn's wobble, crossed 3 times in one sub-interval)."""
    c = Checker("E13a topocentric (T 3.1, 3.5)")
    _reset_sky()
    s = T.settings({"core.positions.topocentric": True})
    t0, t1 = jd_utc("2031-01-01"), jd_utc("2032-01-01")
    led = T.ledger(t0, t1, s, place=DELHI)
    _check_ledger_invariants(c, "topocentric 2031", led, s, t0, t1, DELHI)
    ctx = T._Ctx(s, DELHI)
    n = 0
    for e in led["events"]:
        if e["kind"] == "station" or e["body"] not in ("Ma", "Me", "Ve", "Ju", "Sa"):
            continue
        a, b = _sub_interval(e["jdUt"], led, e["body"], t0, t1, 1.0)
        cls = T.c_sign if e["kind"] == "sign" else T.c_nakshatra
        want = _bisect(lambda t, cls=cls, body=e["body"]: cls(ctx.position(body, t)[0]), a, b)
        c.eq("topocentric %s %s crossing = bisection on its sub-interval" % (e["body"], e["kind"]), e["jdUt"], want)
        n += 1
    c.eq("topocentric Ma-Sa crossings checked", n >= 40, True)
    # the probe: natal Moon 152.96369100729248° puts b0 = λMo − 45° inside Saturn's wobble before 2036-04-12
    sd = T.settings({"core.positions.topocentric": True, "transits.sadeSati.basis": "degreeWindow"})
    moon = 152.96369100729248
    w0 = 2464695.5
    cyc = T.saturn_cycle({"moonSign": 5, "moonLon": moon, "lagnaSign": 0}, w0, w0 + 200.0, sd, DELHI)
    ctx = T._Ctx(sd, DELHI)
    a, b = w0 + 100.0, w0 + 101.0
    c.eq("probe: a station in the grid interval", (ctx.motion_speed("Sa", a) < 0) != (ctx.motion_speed("Sa", b) < 0),
         True)
    st = _bisect(lambda t: ctx.motion_speed("Sa", t) < 0, a, b)  # T §2: the geocentric motion
    b0 = astro.norm(moon - 45.0)

    def arc(t):
        return T.c_arc(ctx.position("Sa", t)[0], b0)

    m = int(round((st - a) * 288))
    xs = [arc(a + (st - a) * i / m) for i in range(m + 1)]
    c.eq("probe: the arc class changes 3 times in the sub-interval (5-min samples)",
         sum(1 for x, y in zip(xs, xs[1:]) if x != y), 3)
    edges = sorted({x for r in cyc["sadeSati"]["raw"] for x in (r["start"], r["end"]) if a < x <= st})
    c.eq("probe: the raw edge is the bisection on [grid point, station]", edges, [_bisect(arc, a, st)])
    _reset_sky()
    c.done()


# astro-core §7.1 station vectors (pyswisseph, Lahiri, geocentric sidereal speed): body, motion after, JD UT
AC71_STATIONS = [("Me", "retrograde", 2460402.42618), ("Me", "direct", 2460426.03811),
                 ("Ve", "retrograde", 2460736.52509), ("Ve", "direct", 2460778.54353),
                 ("Ma", "retrograde", 2460651.47796), ("Ma", "direct", 2460730.58839),
                 ("Ju", "retrograde", 2460592.77631), ("Ju", "direct", 2460710.91242)]
EQUATOR = {"lon": 0.0, "lat": 0.0, "alt": 0.0}


def test_topocentric_stations():
    """T §2 / §3.1: under core.positions.topocentric the stations are the geocentric vakra, independent of the window
    start (the parallax swing of the topocentric speed is not a station); the station longitude is topocentric; the
    true node's stations equal the geocentric ledger's although SE's topocentric node speed differs."""
    c = Checker("E13a topocentric stations (T 2, 3.1)")
    _reset_sky()
    s = T.settings({"core.positions.topocentric": True})
    tol = 2.0 * SEC  # vectors to 0.1 s; geocentric speed-noise band <= 1.5 s (T §3.5)
    for body, motion, jd in AC71_STATIONS:
        for place in (DELHI, EQUATOR):
            for off in (0.0, 0.25, 0.5, 0.75):
                t0 = math.floor(jd) - 20.5 + off
                led = T.ledger(t0, t0 + 40.0, s, [body], place)
                st = [e for e in led["events"] if e["kind"] == "station"]
                lab = "%s %s %r +%r" % (body, motion, place["lat"], off)
                c.eq("%s: one station" % lab, [e["station"] for e in st], [motion])
                if st:
                    c.eq("%s: within 2 s of astro-core §7.1" % lab, abs(st[0]["jdUt"] - jd) <= tol, True)
                    ctx = T._Ctx(s, place)
                    c.eq("%s: station lon is topocentric" % lab, st[0]["lon"], ctx.position(body, st[0]["jdUt"])[0])
    # Mars 2018 at 0 N 0 E: the topocentric speed reverses several times within 2 days of the station
    ctx = T._Ctx(s, EQUATOR)
    s0 = _bisect(lambda t: ctx.motion_speed("Ma", t) < 0, jd_utc("2018-06-20"), jd_utc("2018-07-01"))
    xs = [ctx.position("Ma", s0 - 2.0 + i / 96.0)[1] < 0 for i in range(4 * 96 + 1)]
    c.eq("Mars 2018: topocentric speed reverses more than once near the station",
         sum(1 for x, y in zip(xs, xs[1:]) if x != y) > 1, True)
    base = jd_utc("2018-06-01")
    case = dict(EQUATOR, jd_ut=base)
    for off in (0.0, 0.25, 0.5, 0.75, 0.3, 0.6):
        led = T.transit_ledger(case, base + off, base + 60.0, s, ["Ma"])
        st = [e for e in led["events"] if e["kind"] == "station"]
        c.eq("Mars 2018 +%r: one retrograde station" % off, [e["station"] for e in st], ["retrograde"])
        c.eq("Mars 2018 +%r: at the geocentric station" % off, bool(st) and abs(st[0]["jdUt"] - s0) <= tol, True)
        # and nothing else: the DEFAULT node rule asSun (PD 26.2) raises no note (T §1.5)
        c.eq("Mars 2018 +%r: warning" % off, [w["code"] for w in led["warnings"]],
             ["TRANSIT_TOPOCENTRIC_STATIONS"])
    c.eq("Mars 2018 station minute (UT)", fmt_ut(s0)[:16], "2018-06-26T20:57")
    # a window starting inside the swing, where the topocentric speed is already negative and the geocentric not
    t0 = None
    for i in range(1, 2 * 288 + 1):
        t = s0 - i / 288.0
        if ctx.position("Ma", t)[1] < 0 and not ctx.motion_speed("Ma", t) < 0:
            t0 = t
            break
    c.eq("swing instant found", t0 is not None, True)
    if t0 is not None:
        led = T.ledger(t0, t0 + 10.0, s, ["Ma"], EQUATOR)
        c.eq("swing start: initial motion is the geocentric one (direct)", led["initial"][0]["retrograde"], False)
        c.eq("swing start: the first station is retrograde", [e["station"] for e in led["events"]
                                                              if e["kind"] == "station"], ["retrograde"])
    # true nodes: the same events and initial state as geocentric (the node longitude is not topocentric)
    st_ = T.settings({"core.positions.topocentric": True, "core.nodes.type": "true",
                      "core.nodes.alwaysRetrograde": False})
    sg = T.settings({"core.nodes.type": "true", "core.nodes.alwaysRetrograde": False})
    t0 = jd_utc("2025-01-01")
    lt = T.ledger(t0, t0 + 365.25, st_, ["Ra", "Ke"], DELHI)
    lg = T.ledger(t0, t0 + 365.25, sg, ["Ra", "Ke"])
    c.eq("true nodes: topocentric events = geocentric events", lt["events"], lg["events"])
    c.eq("true nodes: topocentric initial = geocentric initial", lt["initial"], lg["initial"])
    ctx_t = T._Ctx(st_, DELHI)
    ctx_g = T._Ctx(sg)
    diff = max(abs(ctx_t.position("Ra", t0 + i * 0.91)[1] - ctx_g.position("Ra", t0 + i * 0.91)[1]) for i in range(400))
    c.eq("true nodes: SE's topocentric node speed differs from the geocentric one", diff > 1e-4, True)
    c.eq("true nodes: the node longitude does not", all(ctx_t.position("Ra", t0 + i * 0.91)[0] ==
                                                      ctx_g.position("Ra", t0 + i * 0.91)[0] for i in range(400)), True)
    # T §1.5 (fix round 3): a ledger that follows only the true nodes (not always retrograde) carries the note, since its
    # R flag is the geocentric one. Vector (COMPUTED with bare pyswisseph 2.10.03 calc_ut, Lahiri, TRUE_NODE, New Delhi
    # 216 m, fix-round-3 tools/indep.py; not this module): at JD 2462871.7083 (2031-01-05 05:00 UT) the geocentric node
    # speed is +0.001706 deg/d and the topocentric one -0.000829 deg/d.
    jd = 2462871.7083
    c.eq("2031-01-05 vector: geocentric node speed > 0", ctx_g.position("Ra", jd)[1] > 0, True)
    c.eq("2031-01-05 vector: topocentric node speed < 0", ctx_t.position("Ra", jd)[1] < 0, True)
    case = dict(DELHI, jd_ut=jd)
    led = T.transit_ledger(case, jd, jd + 2.0, st_, ["Ra", "Ke"])
    c.eq("true nodes only: initial Ra/Ke follow the geocentric speed (direct)",
         [r["retrograde"] for r in led["initial"]], [False, False])
    # (no UNVERIFIED_RULE in these lists: the DEFAULT node rule asSun has a verse, T §1.5)
    c.eq("true nodes only: TRANSIT_TOPOCENTRIC_STATIONS", [w["code"] for w in led["warnings"]],
         ["TRANSIT_TRUE_NODE_GRID", "TRANSIT_TOPOCENTRIC_STATIONS"])
    sa = T.settings({"core.positions.topocentric": True, "core.nodes.type": "true", "core.nodes.alwaysRetrograde": True})
    c.eq("true nodes always retrograde: no topocentric note (the R flag never turns)",
         [w["code"] for w in T.transit_ledger(case, jd, jd + 2.0, sa, ["Ra", "Ke"])["warnings"]],
         ["TRANSIT_TRUE_NODE_GRID"])
    sm = T.settings({"core.positions.topocentric": True, "core.nodes.alwaysRetrograde": False})
    c.eq("mean nodes not always retrograde: no topocentric note (the mean node's speed stays negative)",
         [w["code"] for w in T.transit_ledger(case, jd, jd + 2.0, sm, ["Ra", "Ke"])["warnings"]], [])
    _reset_sky()
    c.done()


def test_saturn_cycle_invariants():
    """INV-T1 (ledger Saturn crossings = cycle crossings bit for bit), INV-T2, INV-T3, the passage merge and the open
    flags near the ephemeris limits (TRANSIT_SEARCH_CLIPPED)."""
    c = Checker("E13a Saturn-cycle invariants (INV-T1/T2/T3)")
    _reset_sky()
    rnd = random.Random(4242)
    windows = [(jd_utc("2026-01-01"), jd_utc("2027-01-01"))]
    for _ in range(6):
        a = rnd.uniform(jd_utc("1905-01-01"), jd_utc("2090-01-01"))
        windows.append((a, a + rnd.uniform(30.0, 3000.0)))
    for w, (t0, t1) in enumerate(windows):
        for moon in range(12):
            for basis in ("sign", "degreeWindow"):
                s = T.settings({"transits.sadeSati.basis": basis})
                natal = {"moonSign": moon, "moonLon": 30.0 * moon + rnd.uniform(0.0, 30.0),
                         "lagnaSign": (moon + 5) % 12}
                scan = {}
                sat = T.saturn_cycle(natal, t0, t1, s, _scan_out=scan)
                lab = "w%d moon %d %s" % (w, moon, basis)
                if moon == 0 and basis == "sign":
                    led = T.ledger(t0, t1, s, ["Sa"])
                    lsign = [e["jdUt"] for e in led["events"] if e["kind"] == "sign"]
                    csign = [e["jdUt"] for e in scan["crossings"]["sign"] if t0 < e["jdUt"] < t1]
                    c.eq("%s INV-T1 ledger sign crossings = cycle crossings (bit for bit)" % lab, lsign, csign)
                    lst = [e["jdUt"] for e in led["events"] if e["kind"] == "station"]
                    c.eq("%s INV-T1 stations" % lab, lst, [t for t, _k in scan["stations"] if t0 < t < t1])
                all_cross = {e["jdUt"] for e in scan["crossings"]["sign"]} | {
                    e["jdUt"] for e in scan["crossings"].get("arc", [])}
                for zname in ("sadeSati", "ashtama", "kantaka", "dhaiya"):
                    z = sat[zname]
                    raws, merged = z["raw"], z["merged"]
                    for r1, r2 in zip(raws, raws[1:]):
                        c.eq("%s %s INV-T2 raw sorted/disjoint" % (lab, zname), r1["end"] <= r2["start"], True)
                    for r in raws:
                        c.eq("%s %s raw non-empty" % (lab, zname), r["start"] < r["end"], True)
                        inside = [m for m in merged if m["start"] <= r["start"] and r["end"] <= m["end"]]
                        c.eq("%s %s INV-T2 raw inside one merged span" % (lab, zname), len(inside), 1)
                        for edge in ("start", "end"):
                            on_lohi = r[edge] in (sat["search"]["lo"], sat["search"]["hi"])
                            c.eq("%s %s raw edge is a crossing (INV-059 edge)" % (lab, zname),
                                 on_lohi or r[edge] in all_cross, True)
                    for m in merged:
                        c.eq("%s %s merged meets window" % (lab, zname), m["start"] < t1 and m["end"] > t0, True)
                        mine = [r for r in raws if m["start"] <= r["start"] and r["end"] <= m["end"]]
                        c.eq("%s %s merged span = first/last raw" % (lab, zname),
                             (mine[0]["start"], mine[-1]["end"]), (m["start"], m["end"]))
                        if zname == "sadeSati":
                            ph = m["phases"]
                            c.eq("%s INV-T2 phases cover span" % lab,
                                 (ph[0]["start"], ph[-1]["end"]), (m["start"], m["end"]))
                            for p1, p2 in zip(ph, ph[1:]):
                                c.eq("%s INV-T2 phases contiguous" % lab, p1["end"], p2["start"])
                            for p in ph:
                                first = min(r["start"] for r in mine if r["phase"] == p["phase"])
                                c.eq("%s phase %d starts at its first raw" % (lab, p["phase"]), p["start"], first)
                        else:
                            c.eq("%s %s no phases" % (lab, zname), m["phases"], [])
                        c.eq("%s %s open flags false (unclipped)" % (lab, zname),
                             (m["openStart"], m["openEnd"]), (False, False))
                    # passages are separated by a full cycle (different edges): consecutive merged spans far apart
                    for m1, m2 in zip(merged, merged[1:]):
                        if zname == "sadeSati" or zname == "ashtama":
                            c.eq("%s %s passages a cycle apart" % (lab, zname), m2["start"] - m1["end"] > 7000.0,
                                 True)
                if basis == "sign":
                    for r in sat["sadeSati"]["raw"]:
                        want = {(moon - 1) % 12: (12, 1), moon: (1, 2), (moon + 1) % 12: (2, 3)}
                        c.eq("%s INV-T3" % lab, (r["house"], r["phase"]), want.get(r["sign"]))
                else:
                    for r in sat["sadeSati"]["raw"]:
                        c.eq("%s degree window raw sign/house null" % lab, (r["sign"], r["house"]), (None, None))
                        b0 = astro.norm(natal["moonLon"] - 45.0)
                        mid = (r["start"] + r["end"]) / 2.0
                        arc = T.c_arc(astro.body_position(mid, "Sa")["lon"], b0)
                        c.eq("%s degree window raw phase = arc + 1" % lab, r["phase"], arc + 1)
                c.eq("%s kantaka reference" % lab, (sat["kantaka"]["reference"], sat["kantaka"]["referenceSign"]),
                     ("moon", moon))
    # kantaka from the Lagna
    s = T.settings({"transits.kantaka.reference": "lagna"})
    natal = {"moonSign": 11, "moonLon": 345.0, "lagnaSign": 8}  # 4th/7th/10th from Sagittarius: Pi, Ge, Vi
    sat = T.saturn_cycle(natal, jd_utc("2026-01-01"), jd_utc("2027-01-01"), s)
    c.eq("kantaka lagna reference", (sat["kantaka"]["reference"], sat["kantaka"]["referenceSign"]), ("lagna", 8))
    c.eq("kantaka lagna: Saturn in Pisces = 4th from Sagittarius", [(r["sign"], r["house"]) for r in
                                                                     sat["kantaka"]["raw"]],
         [(11, 4), (11, 4)])
    c.eq("kantaka lagna: ashtama/dhaiya still from the Moon", sat["ashtama"]["referenceSign"], 11)
    # the 1st from the Lagna is a kantaka zone (T §4.4): Saturn in Sagittarius 2017-2020 (sidereal)
    sat = T.saturn_cycle(natal, jd_utc("2018-01-01"), jd_utc("2019-01-01"), s)
    c.eq("kantaka lagna: Saturn in Sagittarius = 1st from the Lagna", sorted({(r["sign"], r["house"]) for r in
                                                                         sat["kantaka"]["raw"]}), [(8, 1)])
    # with Lagna sign = Moon sign, the 1st-house raws are exactly the Sāṛhe Sātī peak raws
    same = T.saturn_cycle({"moonSign": 4, "moonLon": 130.0, "lagnaSign": 4}, jd_utc("1990-01-01"),
                          jd_utc("2050-01-01"), s)
    c.eq("kantaka lagna: 1st-house raws = Sāṛhe Sātī phase 2 raws",
         [(r["start"], r["end"]) for r in same["kantaka"]["raw"] if r["house"] == 1],
         [(r["start"], r["end"]) for r in same["sadeSati"]["raw"] if r["phase"] == 2])
    # clipping near the ephemeris limits
    for t0, t1, side in ((astro.JD_MIN + 200.0, astro.JD_MIN + 400.0, "lo"),
                         (astro.JD_MAX - 400.0, astro.JD_MAX - 200.0, "hi")):
        s = T.settings()
        for moon in range(12):
            sat = T.saturn_cycle({"moonSign": moon, "moonLon": 30.0 * moon + 1.0, "lagnaSign": 0}, t0, t1, s)
            srch = sat["search"]
            c.eq("clip %s flags" % side, (srch["clippedLo"], srch["clippedHi"]), (side == "lo", side == "hi"))
            c.eq("clip %s bound" % side, srch["lo"] if side == "lo" else srch["hi"],
                 astro.JD_MIN if side == "lo" else astro.JD_MAX)
            for zname in ("sadeSati", "ashtama", "kantaka", "dhaiya"):
                for m in sat[zname]["merged"]:
                    if side == "lo":
                        c.eq("clip lo openStart rule", m["openStart"], m["start"] - srch["lo"] < 400.0)
                        c.eq("clip lo openEnd false", m["openEnd"], False)
                    else:
                        c.eq("clip hi openEnd rule", m["openEnd"], srch["hi"] - m["end"] < 400.0)
                        c.eq("clip hi openStart false", m["openStart"], False)
    case = {"jd_ut": astro.JD_MIN + 300.0, "lat": 51.5, "lon": 0.0, "alt": 0.0}
    res = T.transit_ledger(case, case["jd_ut"], case["jd_ut"] + 10.0, T.settings(), ["Sa"])
    # and nothing else: the DEFAULT node rule asSun (PD 26.2) raises no note (T §1.5)
    c.eq("TRANSIT_SEARCH_CLIPPED warning", [w["code"] for w in res["warnings"]],
         ["TRANSIT_SEARCH_CLIPPED"])
    c.done()


def test_passage_merge_rules():
    """T §4.2 passage rule on synthetic timelines (both same-edge joins, the far-then-near split, adjacency)."""
    c = Checker("E13a passage merge rule (T 4.2)")

    def cr(t, frm, to, motion):
        return {"jdUt": t, "from": frm, "to": to, "motion": motion}

    zone = {5: (5, 1, None)}  # one-sign zone: sign 5
    # in 5 at 10, retro out through the near edge at 20, direct back at 30, direct out far at 40,
    # retro back through the far edge at 50, out far at 60, and a new direct entry (near) at 400
    segs = T._segments(3, [cr(5, 3, 4, "direct"), cr(10, 4, 5, "direct"), cr(20, 5, 4, "retrograde"),
                           cr(30, 4, 5, "direct"), cr(40, 5, 6, "direct"), cr(50, 6, 5, "retrograde"),
                           cr(60, 5, 6, "direct"), cr(390, 6, 7, "direct"), cr(395, 7, 8, "direct"),
                           cr(396, 8, 9, "direct"), cr(397, 9, 10, "direct"), cr(398, 10, 11, "direct"),
                           cr(399, 11, 0, "direct"), cr(399.1, 0, 1, "direct"), cr(399.2, 1, 2, "direct"),
                           cr(399.3, 2, 3, "direct"), cr(399.4, 3, 4, "direct"), cr(400, 4, 5, "direct")], 0, 500)
    ps = T._zone_passages(segs, zone, 0, 500)
    c.eq("passage count", [[(r["start"], r["end"]) for r in p] for p in ps],
         [[(10, 20), (30, 40), (50, 60)], [(400, 500)]])
    c.eq("open end of the last raw", (ps[1][0]["openStart"], ps[1][0]["openEnd"]), (False, True))
    sade = {4: (4, 12, 1), 5: (5, 1, 2), 6: (6, 2, 3)}
    ps = T._zone_passages(segs, sade, 0, 500)
    c.eq("Sāṛhe Sātī: adjacent raws in one passage", [[(r["start"], r["end"], r["phase"]) for r in p] for p in ps],
         [[(5, 10, 1), (10, 20, 2), (20, 30, 1), (30, 40, 2), (40, 50, 3), (50, 60, 2), (60, 390, 3)],
          [(399.4, 400, 1), (400, 500, 2)]])
    m = T._merged(ps[0], 0, 500, False, False, True)
    c.eq("phases by first entry", [(p["phase"], p["start"], p["end"]) for p in m["phases"]],
         [(1, 5, 10), (2, 10, 40), (3, 40, 390)])
    m = T._merged(ps[1], 0, 500, False, True, True)
    c.eq("open end needs clippedHi", (m["openStart"], m["openEnd"]), (False, True))
    m = T._merged(ps[1], 0, 500, False, False, True)
    c.eq("open end false when not clipped", m["openEnd"], False)
    c.done()


# ---------------------------------------------------------------------------------------------
# T §1 errors, cancellation, warnings
# ---------------------------------------------------------------------------------------------


def _code(fn):
    try:
        fn()
    except T.TransitError as e:
        return e.code
    return None


class _CountingSignal:
    """aborted turns true at the n-th read; counts reads."""

    def __init__(self, n):
        self.n, self.reads = n, 0

    @property
    def aborted(self):
        self.reads += 1
        return self.reads >= self.n


def test_errors_cancel_warnings():
    c = Checker("E13a errors, cancellation, warnings (T 1.3-1.5)")
    _reset_sky()
    s = T.settings()
    t0 = jd_utc("2026-01-01")
    c.eq("reversed window", _code(lambda: T.ledger(t0 + 1, t0, s)), "INVALID_INPUT")
    c.eq("empty window", _code(lambda: T.ledger(t0, t0, s)), "INVALID_INPUT")
    c.eq("NaN", _code(lambda: T.ledger(float("nan"), t0, s)), "INVALID_INPUT")
    c.eq("infinite", _code(lambda: T.ledger(t0, float("inf"), s)), "INVALID_INPUT")
    c.eq("120 years ok", _code(lambda: T.check_window(t0 - 120 * 365.25, t0)), None)
    c.eq("> 120 years", _code(lambda: T.check_window(t0 - 120 * 365.25 - 0.001, t0)), "DATE_OUT_OF_RANGE")
    c.eq("before jdUtMin", _code(lambda: T.ledger(astro.JD_MIN - 0.001, astro.JD_MIN + 1, s)), "DATE_OUT_OF_RANGE")
    c.eq("after jdUtMax", _code(lambda: T.ledger(astro.JD_MAX - 1, astro.JD_MAX + 0.001, s)), "DATE_OUT_OF_RANGE")
    c.eq("unknown body", _code(lambda: T.ledger(t0, t0 + 1, s, ["Pl"])), "INVALID_INPUT")
    c.eq("saturn cycle window check", _code(lambda: T.saturn_cycle({"moonSign": 0, "moonLon": 1.0, "lagnaSign": 0},
                                                                    t0, t0, s)), "INVALID_INPUT")
    # cancellation: before the first body, and within 1 000 evaluations during a long scan
    c.eq("aborted before start", _code(lambda: T.ledger(t0, t0 + 700, s, signal=T.Signal(True))), "CANCELLED")
    sig = _CountingSignal(3)
    c.eq("aborted mid-scan", _code(lambda: T.ledger(t0, t0 + 700, s, ["Mo"], signal=sig)), "CANCELLED")
    ctx = T._Ctx(s, signal=_CountingSignal(10 ** 9))
    T.ledger(t0, t0 + 300, s, ["Mo", "Sa"], ctx=ctx)
    c.eq("signal read at least once per 1 000 evaluations", ctx.signal.reads >= ctx.evals // 1000 + 2, True)
    c.eq("no signal: completes", len(T.ledger(t0, t0 + 30, s, ["Mo"])["events"]) > 0, True)
    # warnings
    case = {"jd_ut": t0, "lat": 28.6, "lon": 77.2, "alt": 0.0}
    # T §1.5 / §11.4 (docs/plan/SCOPE.md ruling 1, 2026-12-08): the DEFAULT node rule "asSun" has a verse (PD 26.2) and
    # raises nothing; the DISPUTED "asSaturn" has no verse located and raises its note when chosen, and only then
    nodes_note = [("UNVERIFIED_RULE", "info", "transits.gochara.nodes")]

    def codes(w):
        return [(x["code"], x["severity"], x.get("setting")) for x in w]

    c.eq("DEFAULT node rule asSun", s["transits.gochara.nodes"], "asSun")
    c.eq("default: no warnings", T.transit_ledger(case, t0, t0 + 2, s)["warnings"], [])
    sun = {"transits.gochara.nodes": "asSun"}
    c.eq("asSun explicit: no warnings", T.transit_ledger(case, t0, t0 + 2, T.settings(sun))["warnings"], [])
    saturn = {"transits.gochara.nodes": "asSaturn"}
    c.eq("asSaturn chosen: the note", codes(T.transit_ledger(case, t0, t0 + 2, T.settings(saturn))["warnings"]),
         nodes_note)
    c.eq("the note does not depend on the bodies followed",
         codes(T.transit_ledger(case, t0, t0 + 2, T.settings(saturn), ["Su"])["warnings"]), nodes_note)
    # one UNVERIFIED_RULE per active value without a verified source, in the T §1.5 order
    sv = T.settings({"transits.sadeSati.basis": "degreeWindow", "transits.kantaka.reference": "lagna",
                     "transits.gochara.nodes": "asSun", "transits.vedha.nodes": "included",
                     "core.nodes.type": "true"})
    w = T.transit_ledger(case, t0, t0 + 2, sv)["warnings"]
    c.eq("variants with asSun: codes", [x["code"] for x in w], ["TRANSIT_TRUE_NODE_GRID"] + ["UNVERIFIED_RULE"] * 3)
    c.eq("true-node grid message (T §1.5)", "begins and ends between two samples is not listed" in w[0]["message"],
         True)
    c.eq("variants with asSun: settings named", [x.get("setting") for x in w[1:]],
         ["transits.sadeSati.basis", "transits.kantaka.reference", "transits.vedha.nodes"])
    sv4 = T.settings({"transits.sadeSati.basis": "degreeWindow", "transits.kantaka.reference": "lagna",
                      "transits.gochara.nodes": "asSaturn", "transits.vedha.nodes": "included",
                      "core.nodes.type": "true", "core.positions.topocentric": True})
    c.eq("all four rules: T §1.5 order", [(x["code"], x.get("setting")) for x in
                                         T.transit_ledger(case, t0, t0 + 2, sv4)["warnings"]],
         [("TRANSIT_TRUE_NODE_GRID", None), ("TRANSIT_TOPOCENTRIC_STATIONS", None),
          ("UNVERIFIED_RULE", "transits.sadeSati.basis"), ("UNVERIFIED_RULE", "transits.kantaka.reference"),
          ("UNVERIFIED_RULE", "transits.gochara.nodes"), ("UNVERIFIED_RULE", "transits.vedha.nodes")])
    st = T.settings(dict(sun, **{"core.positions.topocentric": True}))
    c.eq("topocentric: TRANSIT_TOPOCENTRIC_STATIONS", [x["code"] for x in T.transit_ledger(case, t0, t0 + 2, st)
                                                       ["warnings"]], ["TRANSIT_TOPOCENTRIC_STATIONS"])
    # the full text of T §1.5: IAST nakṣatra and the spec's ASCII apostrophe in "body's" (strings pass, 2026-12-08)
    c.eq("topocentric note: the T §1.5 message, verbatim",
         T.transit_ledger(case, t0, t0 + 2, st)["warnings"][0]["message"],
         "Topocentric positions: stations (vakra) and the retrograde state follow each body's geocentric motion, not "
         "its topocentric speed, which can change sign near a station; sign and nakṣatra changes use the topocentric "
         "longitude.")
    # the full text T §1.5 fixes for the DISPUTED node rule: IAST Gocara (गोचर, SCOPE ruling 14), the spec's quote
    as_saturn = ("Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; "
                 "Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th).")
    c.eq("asSaturn note: the T §1.5 message, verbatim",
         [x["message"] for x in T.transit_ledger(case, t0, t0 + 2, T.settings(saturn))["warnings"]], [as_saturn])
    c.eq("asSaturn note: the T §1.5 quote is this text",
         re.findall(r'For `asSaturn`: "([^"]+)"', _vec.read_spec("transits.md")), [as_saturn])
    c.eq("topocentric under the DEFAULT: no node-rule note",
         [x["code"] for x in T.transit_ledger(case, t0, t0 + 2, T.settings({"core.positions.topocentric": True}))
          ["warnings"]], ["TRANSIT_TOPOCENTRIC_STATIONS"])
    c.eq("topocentric with asSaturn chosen: then the node-rule note",
         [x["code"] for x in T.transit_ledger(case, t0, t0 + 2, T.settings(dict(saturn, **{
             "core.positions.topocentric": True})))["warnings"]], ["TRANSIT_TOPOCENTRIC_STATIONS", "UNVERIFIED_RULE"])
    c.eq("topocentric, no planet with stations followed: no warning",
         [x["code"] for x in T.transit_ledger(case, t0, t0 + 2, st, ["Su", "Mo", "Ra", "Ke"])["warnings"]], [])
    c.eq("true nodes without Ra/Ke followed: no grid warning",
         [x["code"] for x in T.transit_ledger(case, t0, t0 + 2, T.settings(dict(sun, **{"core.nodes.type": "true"})),
                                              ["Sa"])["warnings"]], [])
    c.eq("bodies filter: initial order", [r["body"] for r in T.ledger(t0, t0 + 2, s, ["Sa", "Su"])["initial"]],
         ["Su", "Sa"])
    led = T.transit_ledger(case, t0, t0 + 2, s)
    c.eq("basis echo", led["basis"], {"ayanamsa": "LAHIRI", "nodes": "mean", "nodesAlwaysRetrograde": True,
                                      "topocentric": False})
    for bad in ({"transits.sadeSati.basis": "x"}, {"core.nodes.alwaysRetrograde": "yes"}):
        try:
            T.settings(bad)
            c.eq("invalid setting %r rejected" % bad, False, True)
        except ValueError:
            c.eq("invalid setting %r rejected" % bad, True, True)
    try:
        T.settings({"transits.unknown": 1})
        c.eq("unknown setting rejected", False, True)
    except KeyError:
        c.eq("unknown setting rejected", True, True)
    c.done()


def test_gochara_node_variants():
    """T §5.4 node roles in both directions under the variants (rule-derived; no external source exists for them)."""
    c = Checker("E13a gochara node variants (T 5.4)")
    natal = {"moonSign": 0, "lagnaSign": 0}

    def row(rows, p):
        return [r for r in rows if r["body"] == p][0]

    # DEFAULT asSun: PD 26.2 (tigmamsuvad bhoginau), docs/plan/SCOPE.md ruling 1 (2026-12-08). "asSaturn" (plan-fixes E13
    # item 3, NORTH-STAR §2.23) is the DISPUTED variant.
    c.eq("DEFAULT node rule", T.settings()["transits.gochara.nodes"], "asSun")
    # T §9 "Values (DEFAULT first)": the allowed values list the DEFAULT asSun first, then the DISPUTED asSaturn
    c.eq("TRANSIT_ENUMS order", T.TRANSIT_ENUMS["transits.gochara.nodes"], ("asSun", "asSaturn"))
    # Ra in the 10th: favourable as the Sun only
    signs = {p: 1 for p in T.GRAHAS}
    signs["Ra"], signs["Ke"] = 9, 3
    c.eq("asSun: Ra 10th favourable",
         row(T.gochara(natal, signs, T.settings({"transits.gochara.nodes": "asSun"})), "Ra")["favourable"], True)
    c.eq("asSaturn: Ra 10th not favourable",
         row(T.gochara(natal, signs, T.settings({"transits.gochara.nodes": "asSaturn"})), "Ra")["favourable"], False)
    c.eq("DEFAULT: Ra 10th favourable", row(T.gochara(natal, signs, T.settings()), "Ra")["favourable"], True)
    # vedha included, nodes as the Sun: Ra in 3rd, vedha house 9; Sa in 9 is exempt (Su-Sa), Ma in 9 obstructs
    s = T.settings({"transits.vedha.nodes": "included", "transits.gochara.nodes": "asSun"})
    signs = {p: 0 for p in T.GRAHAS}
    signs["Ra"], signs["Ke"], signs["Sa"], signs["Ma"] = 2, 8, 8, 8
    r = row(T.gochara(natal, signs, s), "Ra")
    c.eq("included asSun: Ra 3rd vedha 9 by Ma only (Sa exempt, Ke never)", (r["vedhaHouse"], r["vedhaBy"]),
         (9, ["Ma"]))
    # the node obstructs a graha: Su in the 3rd, Ra in the 9th -> as the Sun, Ra obstructs Su? exempt only Su-Sa / Mo-Me
    signs = {p: 0 for p in T.GRAHAS}
    signs["Su"], signs["Ra"], signs["Ke"] = 2, 8, 2
    r = row(T.gochara(natal, signs, s), "Su")
    c.eq("included asSun: Ra in 9th obstructs Su in 3rd", r["vedhaBy"], ["Ra"])
    s2 = T.settings({"transits.vedha.nodes": "included", "transits.gochara.nodes": "asSaturn"})
    r = row(T.gochara(natal, signs, s2), "Su")
    c.eq("included asSaturn: Ra (as Sa) exempt for Su", r["vedhaBy"], [])
    r = row(T.gochara(natal, signs, T.settings()), "Su")
    c.eq("excluded: nodes never obstruct", r["vedhaBy"], [])
    # excluded: a favourable node has no vedha house
    signs = {p: 0 for p in T.GRAHAS}
    signs["Ra"], signs["Ke"] = 2, 8
    r = row(T.gochara(natal, signs, T.settings()), "Ra")
    c.eq("excluded: favourable node, vedhaHouse null", (r["favourable"], r["vedhaHouse"], r["vedhaBy"]),
         (True, None, []))
    # Ra and Ke never obstruct each other: Ra (as Sa) in 11th -> vedha 5; Ke is always 7 signs on = 5th
    s3 = T.settings({"transits.vedha.nodes": "included", "transits.gochara.nodes": "asSaturn"})
    signs = {p: 0 for p in T.GRAHAS}
    signs["Ra"], signs["Ke"] = 10, 4
    r = row(T.gochara(natal, signs, s3), "Ra")
    c.eq("Ke never obstructs Ra", (r["vedhaHouse"], r["vedhaBy"]), (5, []))
    # T §5.2 (fix round 3): 'asSaturn' gives BOTH nodes Saturn's row, so Ketu keeps Saturn's exemption from the Sun
    # (PD 26.3: the Sun is not obstructed by Saturn; 26.5: Saturn is not obstructed by the Sun), unlike Mars (no
    # exemption, PD 26.5). Hand-derived: natal Moon Virgo (5); 11th = Cancer (3); 5th = Sagittarius (9); others in Aries.
    nv = {"moonSign": 5, "lagnaSign": 5}
    base = {p: 0 for p in T.GRAHAS}
    sig = dict(base, Su=3, Ra=3, Ke=9)
    r = row(T.gochara(nv, sig, s3), "Su")
    c.eq("asSaturn included: Su 11th, Ke (as Sa) in the 5th does not obstruct",
         (r["houseFromMoon"], r["favourable"], r["vedhaHouse"], r["vedhaBy"], r["obstructed"]), (11, True, 5, [], False))
    r = row(T.gochara(nv, dict(sig, Ma=9), s3), "Su")
    c.eq("asSaturn included: Ma in the 5th obstructs Su (control)", (r["vedhaBy"], r["obstructed"]), (["Ma"], True))
    sig = dict(base, Su=9, Ra=9, Ke=3)
    r = row(T.gochara(nv, sig, s3), "Ke")
    c.eq("asSaturn included: Ke 11th (Saturn's row), Su in the 5th exempt, Ra never",
         (r["houseFromMoon"], r["favourable"], r["vedhaHouse"], r["vedhaBy"], r["obstructed"]), (11, True, 5, [], False))
    r = row(T.gochara(nv, dict(sig, Ma=9), s3), "Ke")
    c.eq("asSaturn included: Ma in the 5th obstructs Ke (control)", (r["vedhaBy"], r["obstructed"]), (["Ma"], True))
    # T §5.5 node-vedha row (T §5.4 [CONVENTION]: under node vedha a node is T(node) in both roles): each node takes the
    # vedha pairs of its gochara row, the Sun's under the DEFAULT asSun (ruling 1) and Saturn's only under asSaturn.
    # Typed from the translation, not from T §5.3 or the oracle's tables: PD 26.3 (Sastri tr., Adh. XXVI sl. 3, printed
    # p. 287): the Sun in the 11th, 3rd, 10th, 6th has its vedha places in the 5th, 9th, 4th, 12th; PD 26.5 (sl. 5,
    # printed pp. 287-288): Mars, and Saturn likewise, in the 3rd, 11th, 6th has them in the 12th, 5th, 9th.
    sun_26_3 = {11: 5, 3: 9, 10: 4, 6: 12}
    saturn_26_5 = {3: 12, 11: 5, 6: 9}
    for nodes, table in (("asSun", sun_26_3), ("asSaturn", saturn_26_5)):
        sv = T.settings({"transits.vedha.nodes": "included", "transits.gochara.nodes": nodes})
        for node, other_node in (("Ra", "Ke"), ("Ke", "Ra")):
            got = {}
            for sgn in range(12):
                sig = {p: 0 for p in T.GRAHAS}
                sig[node], sig[other_node] = sgn, (sgn + 6) % 12  # the nodes are always 7 signs apart
                r = row(T.gochara(natal, sig, sv), node)
                if r["favourable"]:
                    got[r["houseFromMoon"]] = r["vedhaHouse"]
                else:
                    c.eq("%s %s house %d: not favourable, no vedha house" % (nodes, node, r["houseFromMoon"]),
                         r["vedhaHouse"], None)
            c.eq("T 5.5 node-vedha row: %s %s takes the pairs of its gochara row" % (nodes, node), got, table)
    # DEFAULT node rule with node vedha: Ra (the Sun's row) in the 11th, vedha house 5. Su and Ma there both obstruct
    # (PD 26.3 exempts only Saturn); Sa there does not; Ke (always the 5th from Ra's 11th) never does. Under asSaturn the
    # same placements: Su exempt, Ma and Sa obstruct.
    s_sun = T.settings({"transits.vedha.nodes": "included"})
    c.eq("DEFAULT with node vedha is asSun", s_sun["transits.gochara.nodes"], "asSun")
    base = dict({p: 0 for p in T.GRAHAS}, Ra=10, Ke=4)
    for label, sv, place, want in (
        ("asSun: Su and Ma in the 5th obstruct Ra", s_sun, dict(Su=4, Ma=4), ["Su", "Ma"]),
        ("asSun: Sa in the 5th does not obstruct Ra", s_sun, dict(Sa=4), []),
        ("asSaturn: of Su and Ma in the 5th only Ma obstructs Ra", s3, dict(Su=4, Ma=4), ["Ma"]),
        ("asSaturn: Sa in the 5th obstructs Ra", s3, dict(Sa=4), ["Sa"]),
    ):
        r = row(T.gochara(natal, dict(base, **place), sv), "Ra")
        c.eq("node vedha, Ra 11th, %s" % label, (r["houseFromMoon"], r["vedhaHouse"], r["vedhaBy"]), (11, 5, want))
    c.done()


# ---------------------------------------------------------------------------------------------
# T §8 the `transits-ext` dump section
# ---------------------------------------------------------------------------------------------


def _dump_case(jd, **extra):
    c = {"id": "T-%r" % jd, "jd_ut": jd, "lat": 28.6139, "lon": 77.209, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def test_dump_section():
    c = Checker("E13a transits-ext dump section (T 8)")
    _reset_sky()
    c.eq("registered", reg.EXTERNAL["transits-ext"], [("transits", "transits_ext")])
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    fn, supported = externals["transits-ext"]
    c.eq("resolved", fn is T.transits_ext, True)
    c.eq("VARIANTS", list(supported), T.VARIANTS["transits-ext"])
    case = _dump_case(2451545.0)
    out = dump.dump_case(case, externals, dump.core_variants())
    x = out["transits-ext"]
    c.eq("computed", x is not None, True)
    c.eq("top keys", list(x), ["window", "natal", "initial", "events", "saturn", "gochara", "kakshya"])
    c.eq("window", (x["window"]["start_jd"], x["window"]["end_jd"]), (2451545.0, 2451545.0 + 730.5))
    c.eq("natal keys", list(x["natal"]), ["moon_sign", "lagna_sign", "moon_lon"])
    c.eq("natal = core dump", (x["natal"]["moon_lon"], x["natal"]["moon_sign"]),
         (out["bodies"]["Mo"]["lon"], int(out["bodies"]["Mo"]["lon"] // 30)))
    c.eq("natal lagna sign = core dump", x["natal"]["lagna_sign"], int(out["bodies"]["As"]["lon"] // 30))
    c.eq("initial rows", [r["body"] for r in x["initial"]], T.GRAHAS)
    c.eq("initial keys", list(x["initial"][0]), ["body", "sign", "nakshatra", "retrograde", "lon"])
    c.eq("initial lon = core bodies", [r["lon"] for r in x["initial"]], [out["bodies"][p]["lon"] for p in T.GRAHAS])
    c.eq("events bodies", list(x["events"]), T.GRAHAS)
    for b in T.GRAHAS:
        c.eq("events %s kinds" % b, list(x["events"][b]), ["station", "sign", "nakshatra"])
        for k, lst in x["events"][b].items():
            ts = [e["t_jd"] for e in lst]
            c.eq("events %s %s sorted, inside window" % (b, k), ts == sorted(ts) and all(
                x["window"]["start_jd"] < t < x["window"]["end_jd"] for t in ts), True)
    c.eq("Moon nakshatra crossings in 2 years", 700 < len(x["events"]["Mo"]["nakshatra"]) < 760, True)
    c.eq("station keys", list(x["events"]["Me"]["station"][0]), ["t_jd", "station", "lon"])
    c.eq("crossing keys", list(x["events"]["Su"]["sign"][0]), ["t_jd", "from", "to", "motion", "contrary"])
    sat = x["saturn"]
    c.eq("saturn keys", list(sat), ["search", "sade_sati", "ashtama", "kantaka", "dhaiya"])
    c.eq("search", sat["search"], {"lo_jd": 2451545.0 - 3653.0, "hi_jd": 2451545.0 + 730.5 + 3653.0,
                                   "clipped_lo": False, "clipped_hi": False})
    c.eq("sade_sati keys", list(sat["sade_sati"]), ["basis", "reference", "reference_sign", "raw", "merged"])
    c.eq("ashtama keys", list(sat["ashtama"]), ["reference", "reference_sign", "raw", "merged"])
    c.eq("instants", [g["t_jd"] for g in x["gochara"]], [2451545.0 + (i + 0.5) * 730.5 / 8 for i in range(8)])
    c.eq("kakshya instants", [g["t_jd"] for g in x["kakshya"]], [g["t_jd"] for g in x["gochara"]])
    c.eq("gochara row keys", list(x["gochara"][0]["rows"][0]),
         ["body", "sign", "house_moon", "house_lagna", "favourable", "vedha_house", "vedha_by"])
    c.eq("kakshya row keys", list(x["kakshya"][0]["rows"][0]), ["body", "index", "lord", "bindu", "bav", "sav"])
    ra = [r for r in x["kakshya"][0]["rows"] if r["body"] == "Ra"][0]
    c.eq("kakshya Ra bindu/bav null", (ra["bindu"], ra["bav"]), (None, None))
    c.eq("JSON round trip", json.loads(json.dumps(x)) == x, True)
    # INV-T3 on whatever Sāṛhe Sātī raw intervals this chart has (the rule, not a number)
    rm = x["natal"]["moon_sign"]
    for r in sat["sade_sati"]["raw"]:
        c.eq("dump INV-T3", (r["sign"] - rm) % 12 in (11, 0, 1), True)
    # compare.py hook
    c.eq("TOLERANCE _jd", compare.tolerance(["transits-ext", "events", "Su", "sign", 0, "t_jd"]), (1e-5, False))
    c.eq("TOLERANCE lon", compare.tolerance(["transits-ext", "initial", 0, "lon"]), (1e-6, True))
    c.eq("TOLERANCE moon_lon", compare.tolerance(["transits-ext", "natal", "moon_lon"]), (1e-6, True))
    c.eq("TOLERANCE start_jd", compare.tolerance(["transits-ext", "saturn", "sade_sati", "merged", 0, "phases", 0,
                                                  "start_jd"]), (1e-5, False))
    c.eq("self compare", compare.compare_dumps([out], [out]).total, 0)
    # supported variants compute (gochara.nodes "asSaturn": the non-default value); an unsupported leaf nulls the section
    for patch in ({"transits": {"gochara": {"nodes": "asSaturn"}, "vedha": {"nodes": "included"}}},
                  {"transits": {"sadeSati": {"basis": "degreeWindow"}, "kantaka": {"reference": "lagna"}}},
                  {"core": {"nodes": {"type": "true", "alwaysRetrograde": False}}}):
        o = dump.dump_case(_dump_case(2460676.5, dump_settings={"calc": patch}), externals, dump.core_variants())
        c.eq("variant %r computed" % patch, o["transits-ext"] is not None, True)
    o = dump.dump_case(_dump_case(2460676.5, dump_settings={"calc": {"core": {"nodes": {"type": "true",
                                                                                         "alwaysRetrograde": False}}}}),
                       externals, dump.core_variants())
    c.eq("true nodes: Ra stations in the dump", len(o["transits-ext"]["events"]["Ra"]["station"]) > 20, True)
    o = dump.dump_case(_dump_case(2460676.5, dump_settings={"calc": {"core": {"positions": {"topocentric": True}}}}),
                       externals, dump.core_variants())
    c.eq("topocentric variant computed", o["transits-ext"] is not None, True)
    o = dump.dump_case(_dump_case(2460676.5, dump_settings={"calc": {"vargas": {"d60": {"countFrom": "aries"}}}}),
                       externals, dump.core_variants())
    c.eq("undeclared leaf nulls the section", o["transits-ext"], None)
    o = dump.dump_case(_dump_case(astro.JD_MAX - 100.0), externals, dump.core_variants())
    c.eq("window past jdUtMax: null", o["transits-ext"], None)
    _reset_sky()
    c.done()


def test_fixture_coverage():
    c = Checker("E13a fixture coverage")
    owned = [v for ids in OWNED.values() for v in ids]
    c.eq("owned ids are unique", len(owned), len(set(owned)))
    c.eq("owned ids = fixture ids", sorted(owned), sorted(VEC))
    c.eq("41 vectors, 40 asserted", (len(VEC), sum(1 for v in VEC.values() if v["asserted"])), (41, 40))
    missing = [v for v in owned if v not in READ]
    c.eq("every owned vector was read (run the whole module)", missing if len(READ) else [], [])
    print("\nmeasured agreement (informational):")
    for line in REPORT:
        print("  " + line)
    c.done()


# ---------------------------------------------------------------------------------------------
# T §4.6 saturnByMoonSign (INV-T10)
# ---------------------------------------------------------------------------------------------

SPEC = _vec.read_spec("transits.md")
BY_MOON_PLACE = {"lat": 13.0878, "lon": 80.2785, "elevation": 6.0}  # T §4.6: Chennai, elevation 6 m
BY_MOON_DT = 8e-4  # T §4.6: the ledger under a fixed ΔT of 8e-4 d (swe_set_delta_t_userdef)


def _ut_jd(text):
    """'YYYY-MM-DD hh:mm:ss.mmm' (UT) -> JD."""
    date, clock = text.split()
    y, m, d = (int(v) for v in date.split("-"))
    hh, mi, ss = clock.split(":")
    return swe.julday(y, m, d, int(hh) + int(mi) / 60.0 + float(ss) / 3600.0, swe.GREG_CAL)


def _spans(cell):
    """A T §4.6 cell: 'none', or 'start → end' passages joined by ';'."""
    if cell == "none":
        return []
    return [tuple(_ut_jd(x.strip()) for x in p.split("→")) for p in cell.split(";")]


def _by_moon_date(day):
    """The Moon signs of Chennai's 1987-08-<day> as an unknown birth time (UT-5; Asia/Kolkata, +5:30 all of 1987)."""
    s = ut.settings()
    res = ut.resolve_unknown({"date": (1987, 8, day), "place": BY_MOON_PLACE, "timeMode": "zone", "timeKnown": False},
                             s, lambda u: 330.0)
    sky = ut.ChartSky(s, BY_MOON_PLACE["lat"], BY_MOON_PLACE["lon"], BY_MOON_PLACE["elevation"])
    case = {"jd_ut": res["working"]["jd"], "lat": BY_MOON_PLACE["lat"], "lon": BY_MOON_PLACE["lon"],
            "alt": BY_MOON_PLACE["elevation"]}
    return ut.moon_signs(sky, res["U0"], res["U1"]), case


def _ledger_fixed_dt(case, t0, t1, s, moon_signs):
    swe.set_delta_t_userdef(BY_MOON_DT)
    try:
        return T.transit_ledger(case, t0, t1, s, ["Sa"], moon_signs=moon_signs)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def test_saturn_by_moon_sign():
    """T §4.6 vectors (Chennai 1987-08-24, time unknown: Karka, then Siṃha), read from the spec's two tables, each end
    within 5 ms; INV-T10: each entry equals saturn_cycle counted from its sign; [] at a known time and under one Moon
    sign (1987-08-23); sadeSati None under the degree window, kantaka None under Kaṇṭaka from the Lagna."""
    c = Checker("T 4.6 saturnByMoonSign")
    signs, case = _by_moon_date(24)
    c.eq("Moon signs of 1987-08-24", [g["value"] for g in signs], [3, 4])
    c.eq("Moon sign change at 21:44:27.323 UT (within 1 ms)",
         abs(signs[0]["end"] - _ut_jd("1987-08-23 21:44:27.323")) * 86400 < 0.001, True)
    values = [g["value"] for g in signs]
    s = T.settings()
    for anchor, (t0, t1), zones in (
            ("Window [2025-01-01, 2030-01-01) UT", (2460676.5, 2462502.5), ("sadeSati", "ashtama", "kantaka", "dhaiya")),
            ("Window [2002-01-01, 2040-01-01) UT", (2452275.5, 2466154.5), ("sadeSati",))):
        rows = _vec.md_table_after(SPEC, anchor)
        led = _ledger_fixed_dt(case, t0, t1, s, values)
        by = led["saturnByMoonSign"]
        c.eq(anchor + " entries", [e["moonSign"] for e in by], [int(r[0].split()[0]) for r in rows])
        for r, e in zip(rows, by):
            for col, z in enumerate(zones, 1):
                want = _spans(r[col])
                got = [(m["start"], m["end"]) for m in e[z]["merged"]]
                lab = "%s %s %s" % (anchor, r[0], z)
                c.eq(lab + " passages", len(got), len(want))
                for (ga, gb), (wa, wb) in zip(got, want):
                    c.eq(lab + " ends within 5 ms", (abs(ga - wa) * 86400 < 0.005, abs(gb - wb) * 86400 < 0.005),
                         (True, True))
        swe.set_delta_t_userdef(BY_MOON_DT)
        try:
            for e in by:
                cyc = T.saturn_cycle({"moonSign": e["moonSign"], "moonLon": e["moonSign"] * 30 + 7.5, "lagnaSign": 0},
                                     t0, t1, s, case)
                sade = {k: v for k, v in cyc["sadeSati"].items() if k != "basis"}
                c.eq("INV-T10 %s %d" % (anchor, e["moonSign"]),
                     (e["sadeSati"], e["ashtama"], e["kantaka"], e["dhaiya"]),
                     (sade, cyc["ashtama"], cyc["kantaka"], cyc["dhaiya"]))
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    t0, t1 = 2460676.5, 2462502.5
    c.eq("known time: []", T.transit_ledger(case, t0, t1, s, ["Sa"])["saturnByMoonSign"], [])
    one, case23 = _by_moon_date(23)
    c.eq("1987-08-23 holds one Moon sign", [g["value"] for g in one], [3])
    c.eq("one Moon sign: []", T.transit_ledger(case23, t0, t1, s, ["Sa"], moon_signs=[3])["saturnByMoonSign"], [])
    base = T.transit_ledger(case, t0, t1, s, ["Sa"], moon_signs=values)["saturnByMoonSign"]
    dw = T.transit_ledger(case, t0, t1, T.settings({"transits.sadeSati.basis": "degreeWindow"}), ["Sa"],
                          moon_signs=values)["saturnByMoonSign"]
    c.eq("degree window: sadeSati None", [(e["moonSign"], e["sadeSati"]) for e in dw], [(3, None), (4, None)])
    c.eq("degree window: the rest stand", [(e["ashtama"], e["kantaka"], e["dhaiya"]) for e in dw],
         [(e["ashtama"], e["kantaka"], e["dhaiya"]) for e in base])
    lg = T.transit_ledger(case, t0, t1, T.settings({"transits.kantaka.reference": "lagna"}), ["Sa"],
                          moon_signs=values)["saturnByMoonSign"]
    c.eq("Kaṇṭaka from the Lagna: kantaka None", [(e["moonSign"], e["kantaka"]) for e in lg], [(3, None), (4, None)])
    c.eq("Kaṇṭaka from the Lagna: the rest stand", [(e["sadeSati"], e["ashtama"], e["dhaiya"]) for e in lg],
         [(e["sadeSati"], e["ashtama"], e["dhaiya"]) for e in base])
    c.done()
