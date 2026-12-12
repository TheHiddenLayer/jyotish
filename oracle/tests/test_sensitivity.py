"""Oracle tests for birth-time sensitivity (plan package E12): docs/spec/astro-core.md §1.4.1-§1.4.14 and
docs/spec/vargas.md §1.3, with every external vector of test/fixtures/external/E12.json.

Written from the spec text and the fixture only (the TypeScript sources of package E12 were not read). Every edge the
oracle reports is also checked against the classification itself (direct ephemeris evaluation, INV-059), and the window
lists against an independent scan.

Run: python -I -m pytest oracle/tests/test_sensitivity.py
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
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump_settings
import sensitivity as S
import timeinput as TI
import vargas as V

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E12.json")

DELHI = (28.635555556, 77.224444444)


# ---------------------------------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------------------------------


def offset_minutes(tz, wall):
    """UTC offset (minutes) of an unambiguous wall time in an IANA zone (system tzdata via zoneinfo)."""
    a = wall.replace(tzinfo=ZoneInfo(tz), fold=0).utcoffset()
    b = wall.replace(tzinfo=ZoneInfo(tz), fold=1).utcoffset()
    if a != b:
        raise ValueError("ambiguous or nonexistent wall time %s in %s" % (wall, tz))
    return int(a.total_seconds() // 60)


def chart_instant(dt, tz):
    """(jdUt1, birthWallMs, offsetMinutes) of a clock birth (AC §4.1 timeMode zone, jdConversion utcToJd; AC §1.4.7)."""
    wall = datetime(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])
    off = offset_minutes(tz, wall)
    wall_ms = S.birth_wall_ms_clock(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])
    return TI.clock_jd_ut(wall_ms - off * 60000), wall_ms, off


def run_chart(place, dt, settings=None, **kw):
    astro.init()
    jd, wall_ms, off = chart_instant(dt, place["tz"])
    res = S.compute(jd, place["lat"], place["lon"], float(place.get("elevation", 0.0)), off / 60.0, settings, **kw)
    return jd, wall_ms, off, res


def find_fact(res, fact, varga=None):
    for f in res["facts"]:
        if f["fact"] == fact and f["varga"] == varga:
            return f
    return None


def parse_wall(s):
    """'2024-06-01T04:25' or '2024-06-01T04:15:00' -> naive datetime."""
    return datetime.fromisoformat(s)


def zone_wall(tz, wall_ms, off, k):
    """AC §1.4.7 wall(k) of a timeMode-zone clock birth: clock(k) = F(u0 + k), u0 = wall - o*60000, F from zoneinfo."""
    clock = S.clock_fn("zone", off, u0=wall_ms - off * 60000, F=S.zone_offset_fn(tz))
    return S.clock_wall_ms(wall_ms, off, k, clock)


def label_minus(tz, wall_ms, off, k, published):
    return (S.label(zone_wall(tz, wall_ms, off, k)) - published).total_seconds()


def edge_of(f, name):
    return f["nextMs"] if name == "nextMs" else f["prevMs"]


def margin_ref(f, ref):
    """'nextMs' -> f.nextMs; '-prevMs' -> -f.prevMs."""
    if ref == "nextMs":
        return f["nextMs"]
    if ref == "-prevMs":
        return -f["prevMs"]
    raise ValueError(ref)


def has_warning(res, code, **match):
    for w in res["warnings"]:
        if w["code"] != code:
            continue
        if all(w["data"].get(k) == v for k, v in match.items()):
            return w
    return None


def excluded(res, desc):
    """A fixture 'warningsExclude' description -> True if a matching warning is present."""
    parts = desc.split(" ", 1)
    code = parts[0]
    for w in res["warnings"]:
        if w["code"] != code:
            continue
        if len(parts) == 1:
            return True
        rest = parts[1]
        if rest.startswith("with fact "):
            if w["data"].get("fact") == rest[len("with fact "):]:
                return True
        elif rest.startswith("whose vargas lists "):
            if rest[len("whose vargas lists "):] in (w["data"].get("vargas") or "").split(","):
                return True
        else:
            raise ValueError("unparsed exclusion %r" % desc)
    return False


def changes_expected(f, spec):
    return [{"atMs": edge_of(f, c["atMsEquals"]), "from": c["from"], "to": c["to"]} for c in spec]


def classifier(jd, lat, lon, alt=0.0, tz_hours=None, overrides=None):
    """Direct classifications c(k) for every fact (never the algorithm): {(fact, varga): k -> value}."""
    sens_o, sky_o = S.split_overrides(overrides)
    sens = S.sens_settings(sens_o)
    sky = astro.sky_settings(sky_o)
    astro.apply_sidereal_mode(sky)
    topo = (lon, lat, alt) if sky["core.positions.topocentric"] else None
    lam = {}
    moon = {}

    def la(k):
        if k not in lam:
            lam[k] = astro.lagna(S.jd_at(jd, k), lat, lon)
        return lam[k]

    def mo(k):
        if k not in moon:
            moon[k] = astro.body_position(S.jd_at(jd, k), "Mo", topo)["lon"]
        return moon[k]

    days = astro.sun_days(lat, lon, astro.sun_opts(sky, alt), astro.date_line_shift(tz_hours, lon))
    out = {}
    for key in S.charted_vargas(sens):
        out[("lagna", key)] = (lambda k, key=key: S.varga_sign(la(k), key, sens))
    out[("moonSign", None)] = lambda k: astro.sign_index(mo(k))
    out[("moonNakshatra", None)] = lambda k: astro.nakshatra_pada(mo(k))["index"]
    out[("moonPada", None)] = lambda k: (lambda np_: 4 * np_["index"] + np_["pada"] - 1)(astro.nakshatra_pada(mo(k)))
    out[("vara", None)] = lambda k: days.vedic_day_at(S.jd_at(jd, k))["vara"]
    return out


def first_change(c, a, b):
    """Integer bisection on c over (a, b] where c(a) != c(b) and c changes once: the k with c(k - 1) != c(k)."""
    va = c(a)
    while b - a > 1:
        m = (a + b) // 2
        if c(m) == va:
            a = m
        else:
            b = m
    return b


def scan_window(c, u_ms, step):
    """Independent W: sample c every `step` ms over [-U, U] (plus U itself), bisect every sampled change."""
    if u_ms == 0:
        return []
    ks = list(range(-u_ms, u_ms + 1, step))
    if ks[-1] != u_ms:
        ks.append(u_ms)
    out = []
    prev_k, prev_v = ks[0], c(ks[0])
    for k in ks[1:]:
        v = c(k)
        if v != prev_v:
            e = first_change(c, prev_k, k)
            if -u_ms < e <= u_ms:
                out.append({"atMs": e, "from": c(e - 1), "to": c(e)})
        prev_k, prev_v = k, v
    return out


def check_inv059(ck, label, f, c):
    """AC §1.4.12 INV-059 against c itself."""
    v0 = f["value"]
    ck.eq(label + " value = c(0)", c(0), v0)
    if f["nextMs"] is not None:
        ck.eq(label + " c(next-1) = v0", c(f["nextMs"] - 1), v0)
        ck.eq(label + " c(next) != v0", c(f["nextMs"]) != v0, True)
    if f["prevMs"] is not None:
        ck.eq(label + " c(prev) = v0", c(f["prevMs"]), v0)
        ck.eq(label + " c(prev-1) != v0", c(f["prevMs"] - 1) != v0, True)
    for ch in f["changes"] or []:
        ck.eq(label + " change from", c(ch["atMs"] - 1), ch["from"])
        ck.eq(label + " change to", c(ch["atMs"]), ch["to"])
        ck.eq(label + " change differs", ch["from"] != ch["to"], True)


def random_charts(n, seed, lat_max=60.0):
    rng = random.Random(seed)
    out = []
    for i in range(n):
        jd = rng.uniform(2415020.5, 2488069.5)  # 1900 .. 2100
        lat = rng.uniform(-lat_max, lat_max)
        lon = rng.uniform(-180.0, 180.0)
        out.append((jd, lat, lon, round(lon / 15.0)))
    return out


# ---------------------------------------------------------------------------------------------------------------------
# External vectors (test/fixtures/external/E12.json)
# ---------------------------------------------------------------------------------------------------------------------


def _probe_vector(ck, x, p):
    place = x["input"]["place"]
    jd, wall_ms, _off, res = run_chart(place, p["birth"], x.get("settings"), sensitivity=x["opts"]["sensitivity"])
    e = p["expected"]
    tag = "%s %s" % (x["id"], p["birthWall"])
    published = parse_wall(x["published"]["instantWall"])
    f = find_fact(res, e["fact"]["fact"], e["fact"]["varga"])
    ck.eq(tag + " fact present", f is not None, True)
    if f is None:
        return
    ck.eq(tag + " value", f["value"], e["value"])
    k = edge_of(f, e["edge"])
    lo, hi = e["edgeMsRange"]
    ck.eq(tag + " %s=%r in [%d, %d]" % (e["edge"], k, lo, hi), k is not None and lo <= k <= hi, True)
    if k is not None:
        d = label_minus(place["tz"], wall_ms, _off, k, published)
        lo, hi = e["labelMinusPublishedSec"]
        ck.eq(tag + " label-M=%gs in [%g, %g]" % (d, lo, hi), lo <= d <= hi, True)
    ck.eq(tag + " status", f["status"], e["status"])
    ck.eq(tag + " changes", f["changes"], changes_expected(f, e["changes"]))
    for w in e.get("warningsInclude", []):
        hit = has_warning(res, w["code"], fact=w["fact"], varga=w["varga"])
        ck.eq(tag + " warning %s present" % w["code"], hit is not None, True)
        if hit is not None:
            ck.eq(tag + " warning %s side" % w["code"], hit["data"]["side"], w["side"])
            ck.eq(tag + " warning %s margin" % w["code"], hit["data"]["marginMs"], margin_ref(f, w["marginMsEquals"]))
    for desc in e.get("warningsExclude", []):
        ck.eq(tag + " no '%s'" % desc, excluded(res, desc), False)
    for a in e.get("alsoFacts", []):
        g = find_fact(res, a["fact"]["fact"], a["fact"]["varga"])
        ck.eq(tag + " %s present" % a["fact"]["fact"], g is not None, True)
        if g is None:
            continue
        ck.eq(tag + " %s status" % a["fact"]["fact"], g["status"], a["status"])
        if "value" in a:
            ck.eq(tag + " %s value" % a["fact"]["fact"], g["value"], a["value"])
        if a.get("edgeEqualsPadaEdge"):
            ck.eq(tag + " %s edge = pada edge" % a["fact"]["fact"], edge_of(g, e["edge"]), k)
        if "changes" in a:
            ck.eq(tag + " %s changes" % a["fact"]["fact"], g["changes"], changes_expected(g, a["changes"]))
    # every reported edge of this chart is a boundary of its predicate
    cls = classifier(jd, place["lat"], place["lon"], float(place.get("elevation", 0.0)), _off / 60.0,
                     x.get("settings"))
    for g in res["facts"]:
        check_inv059(ck, tag + " INV-059 %s %s" % (g["fact"], g["varga"]), g, cls[(g["fact"], g["varga"])])


def _p01(ck, x):
    place, dt = x["input"]["place"], x["input"]["dateTime"]
    jd, wall_ms, off, res = run_chart(place, dt, x.get("settings"))
    e = x["expected"]
    ck.eq("P01 uncertaintySec", res["uncertaintySec"], e["uncertaintySec"])
    ck.eq("P01 uncertaintySource", res["uncertaintySource"], e["uncertaintySource"])
    day = datetime(dt["year"], dt["month"], dt["day"])
    for ef in e["facts"]:
        f = find_fact(res, ef["fact"]["fact"], ef["fact"]["varga"])
        tag = "P01 %s" % ef["fact"]["varga"]
        ck.eq(tag + " value", f["value"], ef["value"])
        ck.eq(tag + " status", f["status"], ef["status"])
        ck.eq(tag + " changes", f["changes"], ef["changes"])
        lo, hi = ef["labelMinusPublishedSec"]
        for key, edge in (("nextMsLabelWall", "nextMs"), ("prevMsLabelWall", "prevMs")):
            if key in ef:
                hh, mm, ss = (int(t) for t in ef[key].split(":"))
                pub = day + timedelta(hours=hh, minutes=mm, seconds=ss)
                d = label_minus(place["tz"], wall_ms, off, edge_of(f, edge), pub)
                ck.eq(tag + " %s label-M=%gs in [%g, %g]" % (edge, d, lo, hi), lo <= d <= hi, True)
    for desc in e["warningsExclude"]:
        ck.eq("P01 no '%s'" % desc, excluded(res, desc), False)


def _r01(ck, x):
    place, dt = x["input"]["place"], x["input"]["dateTime"]
    jd, wall_ms, off, res = run_chart(place, dt, x.get("settings"))
    cls = classifier(jd, place["lat"], place["lon"], 0.0, off / 60.0, x.get("settings"))
    e = x["expected"]
    facts = {}
    day = datetime(dt["year"], dt["month"], dt["day"])
    for ef in e["facts"]:
        v = ef["fact"]["varga"]
        f = find_fact(res, "lagna", v)
        facts[v] = f
        tag = "R01 %s" % v
        ck.eq(tag + " value", f["value"], ef["value"])
        ck.eq(tag + " value after next", cls[("lagna", v)](f["nextMs"]), ef["valueAfterNext"])
        if "status" in ef:
            ck.eq(tag + " status", f["status"], ef["status"])
        if "nextMsLabelWall" in ef:
            hh, mm, ss = (int(t) for t in ef["nextMsLabelWall"].split(":"))
            d = label_minus(place["tz"], wall_ms, off, f["nextMs"], day + timedelta(hours=hh, minutes=mm, seconds=ss))
            lo, hi = ef["labelMinusPublishedSec"]
            ck.eq(tag + " label-M=%gs in [%g, %g]" % (d, lo, hi), lo <= d <= hi, True)
    d1n = facts["D1"]["nextMs"]
    for ef in e["facts"]:
        if "nextMsMinusD1NextMsAtLeast" in ef:
            v = ef["fact"]["varga"]
            ck.eq("R01 %s next - D1 next >= %d" % (v, ef["nextMsMinusD1NextMsAtLeast"]),
                  facts[v]["nextMs"] - d1n >= ef["nextMsMinusD1NextMsAtLeast"], True)
    # relations
    ck.eq("R01 c_D10(D1.next-1)", cls[("lagna", "D10")](d1n - 1), 9)
    ck.eq("R01 c_D10(D1.next)", cls[("lagna", "D10")](d1n), 9)
    ck.eq("R01 c_D2(D1.next-1)", cls[("lagna", "D2")](d1n - 1), 3)
    ck.eq("R01 c_D2(D1.next)", cls[("lagna", "D2")](d1n), 3)
    d1 = facts["D1"]
    for v in ("D10", "D2"):
        f = facts[v]
        inside = (d1["prevMs"] is None or (f["prevMs"] is not None and f["prevMs"] >= d1["prevMs"])) and \
                 (d1["nextMs"] is None or (f["nextMs"] is not None and f["nextMs"] <= d1["nextMs"]))
        ck.eq("R01 %s interval not inside D1's" % v, inside, False)
    for w in e["warningsInclude"]:
        hit = has_warning(res, w["code"], fact=w["fact"], varga=w["varga"])
        ck.eq("R01 %s present" % w["code"], hit is not None, True)
        ck.eq("R01 %s side" % w["code"], hit["data"]["side"], w["side"])
        ck.eq("R01 %s margin" % w["code"], hit["data"]["marginMs"], d1n)


def _w(ck, x):
    place, dt = x["input"]["place"], x["input"]["dateTime"]
    jd, _wall, off, res = run_chart(place, dt, x.get("settings"))
    e = x["expected"]
    tag = x["id"]
    ck.eq(tag + " lagnaComputed", res["lagnaComputed"], e["lagnaComputed"])
    if "factsStartWith" in e:
        ck.eq(tag + " facts start", res["facts"][0]["fact"], e["factsStartWith"])
    if "noFactWith" in e:
        ck.eq(tag + " no lagna fact", [f for f in res["facts"] if f["fact"] == e["noFactWith"]["fact"]], [])
    for w in e.get("warningsInclude", []):
        hit = has_warning(res, w["code"])
        ck.eq(tag + " %s present" % w["code"], hit is not None, True)
        ck.eq(tag + " %s severity" % w["code"], hit and hit["severity"], w["severity"])
        ck.eq(tag + " %s data" % w["code"], hit and hit["data"], {})
    for desc in e.get("warningsExclude", []):
        ck.eq(tag + " no '%s'" % desc, excluded(res, desc), False)
    for fi in e.get("factsInclude", []):
        ck.eq(tag + " has %s %s" % (fi["fact"], fi["varga"]), find_fact(res, fi["fact"], fi["varga"]) is not None,
              True)
    if "alsoFacts" in e:
        names = [f["fact"] for f in res["facts"]]
        for name in ("moonSign", "moonNakshatra", "moonPada"):
            ck.eq(tag + " has " + name, name in names, True)
        day = astro.vedic_day_at(jd, place["lat"], place["lon"], None, astro.date_line_shift(off / 60.0, place["lon"]))
        ck.eq(tag + " vara present iff day.vara", "vara" in names, day["vara"] is not None)
        # the polar rule's quantity, printed for the record: |lat| + eps_true
        ck.eq(tag + " |lat| + eps_true >= 89.99", abs(place["lat"]) + S.true_obliquity(jd) >= S.POLAR_LIMIT_DEG, True)


def _c(ck, x):
    """C: AC §1.4.7 clock labels across the 2024 New York clock changes. The expected wall time of every reported edge
    is u + 60000*offset(u), offset from the statutes' step function (published.clock); the oracle's own chart and
    zoneinfo F give the labels."""
    place, dt = x["input"]["place"], x["input"]["dateTime"]
    o = x["input"]["offsetChoice"]["offsetMinutes"]
    tag = x["id"]
    astro.init()
    wall = S.birth_wall_ms_clock(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])
    u0 = wall - o * 60000  # AC §4.2: the chosen candidate's UTC instant
    birth_utc = int(datetime.fromisoformat(x["published"]["birthUtc"].replace("Z", "+00:00")).timestamp() * 1000)
    ck.eq(tag + " birth instant", u0, birth_utc)
    ck.eq(tag + " birthWallMs", S.label(wall), datetime.fromisoformat(x["expected"]["birthWallMs"]))
    steps = [(None if st["fromUtc"] is None else
              int(datetime.fromisoformat(st["fromUtc"].replace("Z", "+00:00")).timestamp() * 1000), st["offsetMinutes"])
             for st in x["published"]["clock"]]

    def statute(u):
        off = None
        for start, m in steps:
            if start is None or u >= start:
                off = m
        return off
    res = S.compute(TI.clock_jd_ut(u0), place["lat"], place["lon"], float(place.get("elevation", 0.0)), o / 60.0,
                    x.get("settings"), time_accuracy_min=x["input"]["timeAccuracyMin"])
    clock = S.clock_fn("zone", o, u0=u0, F=S.zone_offset_fn(place["tz"]))
    sides, n = set(), 0
    change = steps[1][0]
    for f in res["facts"]:
        ks = [f["prevMs"], f["nextMs"]] + [c["atMs"] for c in (f["changes"] or [])]
        for k in ks:
            if k is None:
                continue
            got = S.clock_wall_ms(wall, o, k, clock)
            want = u0 + k + 60000 * statute(u0 + k)
            if got != want:
                ck.eq("%s %s %s wall(%d)" % (tag, f["fact"], f["varga"], k), got, want)
            sides.add(u0 + k >= change)
            n += 1
    ck.eq(tag + " edges checked > 40", n > 40, True)
    ck.eq(tag + " edges on both sides of the change", len(sides) == 2, x["expected"]["edgesOnBothSidesOfTheChange"])
    ex = x["expected"].get("specExample")
    if ex is not None:
        f = find_fact(res, ex["fact"], ex["varga"])
        k = edge_of(f, ex["edge"])
        w = S.clock_wall_ms(wall, o, k, clock)
        ck.eq(tag + " spec example label", S.label(w), datetime.fromisoformat(ex["label"]))
        ck.eq(tag + " spec example change", w - wall - k, ex["changeMs"])
    for pr in x["expected"].get("probes", []):
        w = S.clock_wall_ms(wall, o, pr["edgeMs"], clock)
        ck.eq(tag + " probe %d" % pr["edgeMs"], S.label(w), datetime.fromisoformat(pr["label"]))


def test_external_vectors():
    with open(FIXTURE, encoding="utf-8") as fh:
        fx = json.load(fh)
    ck = Checker("E12 external vectors (%d)" % len(fx["vectors"]))
    seen = set()
    for x in fx["vectors"]:
        fam = x["family"]
        seen.add(x["id"])
        if fam in ("L", "M", "V"):
            for p in x["probes"]:
                _probe_vector(ck, x, p)
        elif fam == "P":
            _p01(ck, x)
        elif fam == "R":
            _r01(ck, x)
        elif fam == "W":
            _w(ck, x)
        elif fam == "C":
            _c(ck, x)
        else:
            ck.eq(x["id"] + " known family", fam, None)
    ck.eq("vector count", len(seen), 49)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# vargas §1.3: sign-change edges per varga and method
# ---------------------------------------------------------------------------------------------------------------------


def _sens(**kw):
    s = dict(S.SENS_DEFAULTS)
    s.update(kw)
    return s


def test_sign_change_edges_table():
    ck = Checker("vargas §1.3 sign-change edges")
    d = _sens()
    expected = {"D1": 12, "D2": 12, "D10": 114, "D24": 282}
    for key in ("D3", "D4", "D7", "D9", "D12", "D16", "D20", "D27", "D40", "D45", "D60", "D5", "D6", "D8", "D11",
                "D81", "D108", "D144", "D150"):
        expected[key] = 12 * int(key[1:])
    expected["D30"] = 60
    for key, n in expected.items():
        ck.eq("%s default" % key, len(S.varga_partition(key, d).sign_change_edges()), n)
    for m, n in (("parivritti", 24), ("pvrEvenReverse", 24), ("kashinatha", 21), ("suprajarama", 22)):
        ck.eq("D2 %s" % m, len(S.varga_partition("D2", _sens(**{"vargas.d2.method": m})).sign_change_edges()), n)
    for m, n in (("jagannatha", 36), ("parivritti", 36), ("somanatha", 34)):
        ck.eq("D3 %s" % m, len(S.varga_partition("D3", _sens(**{"vargas.d3.method": m})).sign_change_edges()), n)
    ck.eq("D60 aries", len(S.varga_partition("D60", _sens(**{"vargas.d60.countFrom": "aries"})).sign_change_edges()),
          720)

    def starts_without(key, sens):
        p = S.varga_partition(key, sens)
        return [round(p.starts[g], 9) for g in range(p.count) if p.values[g] == p.values[g - 1]]

    sign_starts = [30.0 * s for s in (1, 3, 5, 7, 9, 11)]  # Ta, Cn, Vi, Sc, Cp, Pi
    ck.eq("D10 no-change starts", starts_without("D10", d), sign_starts)
    ck.eq("D24 no-change starts", starts_without("D24", d), sign_starts)
    ck.eq("D2 parashara no-change starts", starts_without("D2", d), [30.0 * s for s in range(12)])
    ck.eq("D2 kashinatha no-change starts", starts_without("D2", _sens(**{"vargas.d2.method": "kashinatha"})),
          [105.0, 135.0, 300.0])  # Cn 15°, Le 15°, Aq 0°
    ck.eq("D2 suprajarama no-change starts", starts_without("D2", _sens(**{"vargas.d2.method": "suprajarama"})),
          [150.0, 330.0])  # Vi, Pi
    ck.eq("D3 somanatha no-change starts", starts_without("D3", _sens(**{"vargas.d3.method": "somanatha"})),
          [120.0, 240.0])  # Le, Sg
    # V §4 per-sign lookup columns for the D2/D3 variants
    tbl = {
        "parivritti": "Ar,Ta Ge,Cn Le,Vi Li,Sc Sg,Cp Aq,Pi Ar,Ta Ge,Cn Le,Vi Li,Sc Sg,Cp Aq,Pi",
        "kashinatha": "Sc,Ar Ta,Li Vi,Ge Cn,Cn Le,Le Ge,Vi Li,Ta Ar,Sc Pi,Sg Cp,Aq Aq,Cp Sg,Pi",
        "pvrEvenReverse": "Ar,Ta Cn,Ge Le,Vi Sc,Li Sg,Cp Pi,Aq Ar,Ta Cn,Ge Le,Vi Sc,Li Sg,Cp Pi,Aq",
        "suprajarama": "Sc,Cp Ta,Pi Vi,Ar Cn,Li Le,Ge Ge,Cn Li,Le Ar,Vi Pi,Ta Cp,Sc Aq,Sg Sg,Aq",
    }
    for m, row in tbl.items():
        got = " ".join(",".join(_vec.SIGNS[S.d2_sign(s, p, m)] for p in (0, 1)) for s in range(12))
        ck.eq("V §4 D2 %s" % m, got, row)
    tbl3 = {
        "jagannatha": "Ar,Le,Sg Cp,Ta,Vi Li,Aq,Ge Cn,Sc,Pi Ar,Le,Sg Cp,Ta,Vi Li,Aq,Ge Cn,Sc,Pi Ar,Le,Sg Cp,Ta,Vi "
                      "Li,Aq,Ge Cn,Sc,Pi",
        "parivritti": "Ar,Ta,Ge Cn,Le,Vi Li,Sc,Sg Cp,Aq,Pi Ar,Ta,Ge Cn,Le,Vi Li,Sc,Sg Cp,Aq,Pi Ar,Ta,Ge Cn,Le,Vi "
                      "Li,Sc,Sg Cp,Aq,Pi",
        "somanatha": "Ar,Ta,Ge Pi,Aq,Cp Cn,Le,Vi Sg,Sc,Li Li,Sc,Sg Vi,Le,Cn Cp,Aq,Pi Ge,Ta,Ar Ar,Ta,Ge Pi,Aq,Cp "
                     "Cn,Le,Vi Sg,Sc,Li",
    }
    for m, row in tbl3.items():
        got = " ".join(",".join(_vec.SIGNS[S.d3_sign(s, p, m)] for p in (0, 1, 2)) for s in range(12))
        ck.eq("V §4 D3 %s" % m, got, row)
    # the partition agrees with the classification inside every part (and the default rules come from vargas.py)
    for key in S.SHODASHAVARGA_KEYS + S.EXTRA_VARGA_KEYS:
        p = S.varga_partition(key, d)
        bad = [g for g in range(p.count) if p.of(p.starts[g] + 1e-7) != g
               or S.varga_sign(p.starts[g] + 1e-7, key, d) != p.values[g]]
        ck.eq("%s partition = classification" % key, bad, [])
        ck.eq("%s default = vargas.py" % key,
              [g for g in range(p.count) if V.varga_sign(p.starts[g] + 1e-7, key) != p.values[g]], [])
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# AC §1.4.12 properties
# ---------------------------------------------------------------------------------------------------------------------


def test_inv059_window_scan_and_values():
    ck = Checker("INV-059, independent window scan, values")
    charts = random_charts(6, 59)
    for i, (jd, lat, lon, tzh) in enumerate(charts):
        for u in (300, 3600):
            astro.init()
            res = S.compute(jd, lat, lon, 0.0, tzh, {"core.birthTimeUncertaintySec": u})
            cls = classifier(jd, lat, lon, 0.0, tzh)
            for f in res["facts"]:
                tag = "chart %d U=%d %s %s" % (i, u, f["fact"], f["varga"])
                c = cls[(f["fact"], f["varga"])]
                check_inv059(ck, tag, f, c)
                if f["changes"] is not None:
                    ck.eq(tag + " W = scan", f["changes"], scan_window(c, 1000 * u, 200))
                else:
                    ck.eq(tag + " W None means > 16", len(scan_window(c, 1000 * u, 200)) > 16, True)
        # values agree with the chart's own fields
        astro.init()
        res = S.compute(jd, lat, lon, 0.0, tzh)
        asc = astro.lagna(jd, lat, lon)
        mo = astro.body_position(jd, "Mo")["lon"]
        np_ = astro.nakshatra_pada(mo)
        for f in res["facts"]:
            tag = "chart %d value %s %s" % (i, f["fact"], f["varga"])
            if f["fact"] == "lagna":
                ck.eq(tag, f["value"], V.varga_sign(asc, f["varga"]))
        ck.eq("chart %d moonSign" % i, find_fact(res, "moonSign")["value"], astro.sign_index(mo))
        ck.eq("chart %d moonNakshatra" % i, find_fact(res, "moonNakshatra")["value"], np_["index"])
        ck.eq("chart %d moonPada" % i, find_fact(res, "moonPada")["value"], 4 * np_["index"] + np_["pada"] - 1)
        day = astro.vedic_day_at(jd, lat, lon, None, astro.date_line_shift(tzh, lon))
        ck.eq("chart %d vara" % i, find_fact(res, "vara")["value"], day["vara"])
        ck.eq("chart %d varga order" % i, [f["varga"] for f in res["facts"] if f["fact"] == "lagna"],
              S.SHODASHAVARGA_KEYS + S.EXTRA_VARGA_KEYS[:-1])
        ck.eq("chart %d fact order" % i, [f["fact"] for f in res["facts"] if f["fact"] != "lagna"],
              ["moonSign", "moonNakshatra", "moonPada", "vara"])
    ck.done()


def test_edges_are_first_changes():
    """nextMs / prevMs are the FIRST change on each side (scan c at 1 s steps inside, then bisect), not just any
    change."""
    ck = Checker("nextMs/prevMs minimality (1 s scan)")
    for i, (jd, lat, lon, tzh) in enumerate(random_charts(2, 77)):
        astro.init()
        res = S.compute(jd, lat, lon, 0.0, tzh)
        cls = classifier(jd, lat, lon, 0.0, tzh)
        for f in res["facts"]:
            if f["fact"] == "vara":
                continue
            c = cls[(f["fact"], f["varga"])]
            step = 1000 if f["fact"] == "lagna" else 20000
            h = f["horizonMs"]
            tag = "chart %d %s %s" % (i, f["fact"], f["varga"])
            for side, sign in (("nextMs", 1), ("prevMs", -1)):
                edge = f[side]
                stop = edge if edge is not None else sign * h
                k, first = 0, None
                while (k < stop) if sign > 0 else (k > stop):
                    k2 = k + sign * step
                    k2 = min(k2, stop) if sign > 0 else max(k2, stop)
                    if c(k2) != f["value"]:
                        first = first_change(c, k, k2) if sign > 0 else first_change(c, k2, k)
                        break
                    k = k2
                if edge is None:
                    ck.eq(tag + " %s None: no change within the horizon" % side, first, None)
                elif sign > 0:
                    ck.eq(tag + " nextMs is the first change", first, edge)
                else:
                    ck.eq(tag + " prevMs is the first change", first, edge if first is not None else None)
    ck.done()


def test_status_rule():
    ck = Checker("status rule (200 charts x U)")
    for i, (jd, lat, lon, tzh) in enumerate(random_charts(200, 4242)):
        for u in (0, 300, 3600):
            astro.init()
            res = S.compute(jd, lat, lon, 0.0, tzh, {"core.birthTimeUncertaintySec": u})
            um = 1000 * u
            for f in res["facts"]:
                prv, nxt, w = f["prevMs"], f["nextMs"], f["changes"]
                stable_eq = (prv is None or prv <= -um) and (nxt is None or nxt > um)
                if f["status"] == "stable":
                    ok = w == [] and stable_eq
                elif f["status"] == "belowResolution":
                    ok = w != [] and prv is not None and nxt is not None and nxt - prv < 2 * um and not stable_eq
                else:
                    ok = w != [] and not stable_eq and not (prv is not None and nxt is not None and nxt - prv < 2 * um)
                if not ok:
                    ck.eq("chart %d U=%d %s %s status %s" % (i, u, f["fact"], f["varga"], f["status"]), ok, True)
                if w:
                    ck.eq("ascending", [c["atMs"] for c in w] == sorted(c["atMs"] for c in w), True)
                    ck.eq("inside (-U, U]", all(-um < c["atMs"] <= um for c in w), True)
            if u == 0:
                ck.eq("chart %d U=0 all stable" % i, {f["status"] for f in res["facts"]}, {"stable"})
                ck.eq("chart %d U=0 no warning" % i, res["warnings"], [])
            # containment (vargas §1.3): D9 inside D1, None = unbounded
            d1, d9 = find_fact(res, "lagna", "D1"), find_fact(res, "lagna", "D9")
            lo_ok = d1["prevMs"] is None or (d9["prevMs"] is not None and d9["prevMs"] >= d1["prevMs"])
            hi_ok = d1["nextMs"] is None or (d9["nextMs"] is not None and d9["nextMs"] <= d1["nextMs"])
            if not (lo_ok and hi_ok):
                ck.eq("chart %d D9 inside D1" % i, (lo_ok, hi_ok), (True, True))
    ck.done()


def test_pf_acceptance():
    """AC §1.4.12: 200 random charts (|lat| <= 60), U = 300 s: BOUNDARY_SIGN D1 iff c_D1(-300000) != v0 or
    c_D1(300000) != v0."""
    ck = Checker("PF acceptance: D1 warning iff the endpoints differ")
    n_warn = 0
    for i, (jd, lat, lon, tzh) in enumerate(random_charts(200, 12)):
        astro.init()
        res = S.compute(jd, lat, lon, 0.0, tzh)
        v0 = V.varga_sign(astro.lagna(jd, lat, lon), "D1")
        ends = [V.varga_sign(astro.lagna(S.jd_at(jd, k), lat, lon), "D1") for k in (-300000, 300000)]
        expect = any(e != v0 for e in ends)
        got = has_warning(res, "BOUNDARY_SIGN", fact="lagna", varga="D1") is not None
        n_warn += got
        ck.eq("chart %d" % i, got, expect)
    ck.eq("some charts warn", n_warn > 0, True)
    ck.done()


def test_synthetic_edge_and_rotation():
    ck = Checker("synthetic edge, full rotation")
    lat, lon = DELHI
    jd0 = 2460462.5  # 2024-06-01 0h UT (05:30 IST)
    astro.init()

    def c1(jd):
        return V.varga_sign(astro.lagna(jd, lat, lon), "D1")

    # locate a D1 edge by bisection on c (grid instants from jd0)
    v = c1(jd0)
    k = 0
    while c1(S.jd_at(jd0, k)) == v:
        k += 60000
    edge = first_change(lambda kk: c1(S.jd_at(jd0, kk)), k - 60000, k)
    birth = S.jd_at(jd0, edge - 30000)
    # the edge seen from the birth grid: k' = edge - (edge - 30000) only if the grids coincide; they are both exact
    # integer offsets from jd0, so recompute the expected value on the birth's own grid
    exp = first_change(lambda kk: c1(S.jd_at(birth, kk)), 0, 60000)
    res = S.compute(birth, lat, lon, 0.0, 5.5)
    f = find_fact(res, "lagna", "D1")
    ck.eq("edge 30 000 ms after the birth (bisection on c)", abs(exp - 30000) <= 1, True)
    ck.eq("nextMs = the bisected edge", f["nextMs"], exp)
    # full rotation: chain forward searches over 86 164 s from a birth > 1 s from every edge
    sens = _sens()
    for key, edges in (("D1", 12), ("D2", 12), ("D9", 108), ("D10", 114), ("D24", 282), ("D60", 720)):
        start = jd0 + 0.3
        tr = S.Track(start, lambda jd: astro.lagna(jd, lat, lon), S.LAGNA_HORIZON_MS)
        mf = S.MonotoneFact(tr, S.varga_partition(key, sens), lambda x, key=key: S.varga_sign(x, key, sens))
        v0 = mf.c(0)
        ck.eq("%s birth > 1 s from an edge" % key, mf.forward(0, v0) > 1000 and mf.backward(0, v0) < -1000, True)
        total, count, jd, val = 0, 0, start, v0
        while True:
            tr = S.Track(jd, lambda t: astro.lagna(t, lat, lon), S.LAGNA_HORIZON_MS)
            mf = S.MonotoneFact(tr, S.varga_partition(key, sens), lambda x, key=key: S.varga_sign(x, key, sens))
            ck.eq("%s restart value" % key, mf.c(0), val)
            k = mf.forward(0, val)
            if total + k > 86164000:
                break
            total += k
            count += 1
            val = mf.c(k)
            jd = S.jd_at(jd, k)
        ck.eq("%s changes in one sidereal day" % key, count, edges)
    ck.done()


def test_gating_polar_cap_messages():
    ck = Checker("gating, polar, cap, messages, uncertainty")
    lat, lon = DELHI
    jd = 2460462.6778840744
    astro.init()
    ck.eq("opts.sensitivity false -> None", S.compute(jd, lat, lon, sensitivity=False), None)
    ck.eq("timeKnown false -> None", S.compute(jd, lat, lon, time_known=False), None)
    ck.eq("timeKnown None (absent) computes", S.compute(jd, lat, lon, time_known=None) is not None, True)
    r = S.compute(jd, lat, lon, 0.0, 5.5, time_accuracy_min=0)
    ck.eq("timeAccuracyMin 0: U 0 from the chart", (r["uncertaintySec"], r["uncertaintySource"]), (0, "chart"))
    ck.eq("timeAccuracyMin 0: all stable", {f["status"] for f in r["facts"]}, {"stable"})
    ck.eq("timeAccuracyMin 0: no warning", r["warnings"], [])
    r = S.compute(jd, lat, lon, 0.0, 5.5, {"core.birthTimeUncertaintySec": 60}, time_accuracy_min=15)
    ck.eq("timeAccuracyMin wins", (r["uncertaintySec"], r["uncertaintySource"]), (900, "chart"))
    r = S.compute(jd, lat, lon, 0.0, 5.5)
    ck.eq("default U", (r["uncertaintySec"], r["uncertaintySource"]), (300, "settings"))
    for bad in (-1, 21601, 1.5, True, "300"):
        try:
            S.compute(jd, lat, lon, overrides={"core.birthTimeUncertaintySec": bad})
            ck.eq("U %r rejected" % (bad,), False, True)
        except ValueError:
            ck.eq("U %r rejected" % (bad,), True, True)
    for bad in (7, "5", True, 5.5):
        try:
            S.resolve_uncertainty(bad, 300)
            ck.eq("timeAccuracyMin %r rejected" % (bad,), False, True)
        except ValueError:
            ck.eq("timeAccuracyMin %r rejected" % (bad,), True, True)
    # horizons, integer fields
    for f in r["facts"]:
        exp = {"lagna": 21600000, "vara": None}.get(f["fact"], 129600000)
        ck.eq("horizon %s" % f["fact"], f["horizonMs"], exp)
        for key in ("value", "prevMs", "nextMs"):
            ck.eq("int %s %s" % (f["fact"], key), f[key] is None or type(f[key]) is int, True)
    # polar: Tromsø and the exact rule around the limit
    tromso = S.compute(2460463.0, 69.6496, 18.956, 0.0, 2.0)
    ck.eq("Tromsø lagnaComputed", tromso["lagnaComputed"], False)
    ck.eq("Tromsø first warning", tromso["warnings"][0]["code"], "SENSITIVITY_LAGNA_POLAR")
    ck.eq("Tromsø message", tromso["warnings"][0]["message"],
          "Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump")
    ck.eq("Tromsø Moon facts", [f["fact"] for f in tromso["facts"]][:3], ["moonSign", "moonNakshatra", "moonPada"])
    eps = S.true_obliquity(2460463.0)
    ck.eq("eps_true sane", 23.43 < eps < 23.45, True)
    lim = 89.99 - eps  # the smallest double lat with lat + eps >= 89.99 (IEEE), found by stepping
    while lim + eps < S.POLAR_LIMIT_DEG:
        lim = math.nextafter(lim, 90.0)
    while math.nextafter(lim, 0.0) + eps >= S.POLAR_LIMIT_DEG:
        lim = math.nextafter(lim, 0.0)
    ck.eq("lat one ulp inside", S.lagna_computed_at(2460463.0, math.nextafter(lim, 0.0)), True)
    ck.eq("lat at the limit", S.lagna_computed_at(2460463.0, lim), False)
    ck.eq("southern limit", S.lagna_computed_at(2460463.0, -lim), False)
    ck.eq("Rovaniemi 66.50 computed", S.lagna_computed_at(2460463.0, 66.5), True)
    ck.eq("66.56 not computed", S.lagna_computed_at(2460463.0, 66.56), False)
    # cap: U = 3600 -> D60 changes None, D1 listed
    r = S.compute(jd, lat, lon, 0.0, 5.5, {"core.birthTimeUncertaintySec": 3600})
    ck.eq("U=3600 D60 changes None", find_fact(r, "lagna", "D60")["changes"], None)
    ck.eq("U=3600 D60 not stable", find_fact(r, "lagna", "D60")["status"] != "stable", True)
    ck.eq("U=3600 D1 listed", isinstance(find_fact(r, "lagna", "D1")["changes"], list), True)
    # messages (AC §1.4.8 examples; "\u00a0" is the no-break space between each figure and its unit)
    ck.eq("span 153200", S.span_text(153200), "2\u00a0min 33\u00a0s")
    ck.eq("span 999", S.span_text(999), "under 1\u00a0s")
    ck.eq("span 0", S.span_text(0), "under 1\u00a0s")
    ck.eq("span 3600000", S.span_text(3600000), "1\u00a0h")
    ck.eq("span 3661000", S.span_text(3661000), "1\u00a0h 1\u00a0min 1\u00a0s")
    ck.eq("span 21600000", S.span_text(21600000), "6\u00a0h")
    ck.eq("example 1", S.warning_message("BOUNDARY_SIGN", 300000,
                                         {"fact": "lagna", "varga": "D1", "marginMs": 153200, "side": "after"}),
          "Lagna sign changes within the ±5\u00a0min birth-time uncertainty: 2\u00a0min 33\u00a0s after the "
          "recorded time")
    ck.eq("example 2", S.warning_message("VARGA_LAGNA_UNSTABLE", 300000,
                                         {"items": [("D9", 153200, "after"), ("D10", 250900, "before")]}),
          "Varga Lagna changes within the ±5\u00a0min birth-time uncertainty: D9 2\u00a0min 33\u00a0s after, "
          "D10 4\u00a0min 10\u00a0s before")
    for code, fact, text in (("BOUNDARY_SIGN", "moonSign", "Moon sign"),
                             ("BOUNDARY_NAKSHATRA", "moonNakshatra", "Moon nakṣatra"),
                             ("BOUNDARY_PADA", "moonPada", "Moon pāda")):
        ck.eq(code + " message", S.warning_message(code, 900000, {"fact": fact, "marginMs": 61000, "side": "before"}),
              "%s changes within the ±15\u00a0min birth-time uncertainty: 1\u00a0min 1\u00a0s before the "
              "recorded time" % text)
    ck.eq("BOUNDARY_VARA message", S.warning_message("BOUNDARY_VARA", 900000,
                                                     {"fact": "vara", "marginMs": 500, "side": "after"}),
          "Vāra changes within the ±15\u00a0min birth-time uncertainty: under 1\u00a0s after the recorded time "
          "(the Vedic day starts at sunrise)")
    # AC §1.4.8 W and U (2026-12-09): "assumed" for a U from Settings; U in whole minutes as the chips say it
    ck.eq("example 3 (U from Settings)", S.warning_message("BOUNDARY_SIGN", 300000,
                                                         {"fact": "lagna", "varga": "D1", "marginMs": 153200,
                                                          "side": "after"}, "settings"),
          "Lagna sign changes within the assumed ±5\u00a0min birth-time uncertainty: 2\u00a0min 33\u00a0s after the "
          "recorded time")
    ck.eq("U 3600 s is 60 min, not 1 h", S.warning_message("BOUNDARY_VARA", 3600000,
                                                         {"fact": "vara", "marginMs": 3661000, "side": "after"}),
          "Vāra changes within the ±60\u00a0min birth-time uncertainty: 1\u00a0h 1\u00a0min 1\u00a0s after the "
          "recorded time (the Vedic day starts at sunrise)")
    ck.eq("U texts", [S.uncertainty_text(u) for u in (300, 3600, 21600, 90, 45, 400)],
          ["5\u00a0min", "60\u00a0min", "360\u00a0min", "1\u00a0min 30\u00a0s", "45\u00a0s", "6\u00a0min 40\u00a0s"])
    r = S.compute(2451545.0, 28.6139, 77.209, 0.0, 5.5, {"core.birthTimeUncertaintySec": 21600})
    ck.eq("compute: a Settings U says assumed in every banner",
          all("within the assumed ±360\u00a0min birth-time uncertainty" in w["message"]
              for w in r["warnings"] if w["severity"] == "warning") and len(r["warnings"]) > 0, True)
    r = S.compute(2451545.0, 28.6139, 77.209, 0.0, 5.5, time_accuracy_min=60)
    ck.eq("compute: a chart U does not",
          all("within the ±60\u00a0min birth-time uncertainty" in w["message"]
              for w in r["warnings"] if w["severity"] == "warning") and len(r["warnings"]) > 0, True)
    # warning source/severity and margin tie rule
    ck.eq("tie -> before", S.nearest_margin(-1000, 1000, 300000), (1000, "before"))
    ck.eq("out-of-window edge ignored", S.nearest_margin(-300000, 299999, 300000), (299999, "after"))
    ck.eq("edge at +U counts", S.nearest_margin(None, 300000, 300000), (300000, "after"))
    ck.eq("edge at -U does not", S.nearest_margin(-300000, None, 300000), None)
    ck.eq("prevMs 0 is in the window", S.nearest_margin(0, None, 300000), (0, "before"))
    # labels (AC §1.4.7): truncation, negative offsets, the clock modes, the ishtakala form
    w = S.birth_wall_ms_clock(2024, 6, 1, 4, 52, 0)
    fixed = S.clock_fn("fixedOffset", 330)
    ck.eq("label +1 ms", S.label(S.clock_wall_ms(w, 330, 1, fixed)), datetime(2024, 6, 1, 4, 52, 0))
    ck.eq("label -1 ms", S.label(S.clock_wall_ms(w, 330, -1, fixed)), datetime(2024, 6, 1, 4, 51, 59))
    ck.eq("label +999 ms", S.label(S.clock_wall_ms(w, 330, 999, fixed)), datetime(2024, 6, 1, 4, 52, 0))
    ck.eq("label +1000 ms", S.label(S.clock_wall_ms(w, 330, 1000, fixed)), datetime(2024, 6, 1, 4, 52, 1))
    ck.eq("wall without birthWallMs", S.clock_wall_ms(None, 330, 1, fixed), None)
    kolkata = S.clock_fn("zone", 330, u0=w - 330 * 60000, F=S.zone_offset_fn("Asia/Kolkata"))
    ck.eq("Asia/Kolkata: wall = birthWallMs + k", S.clock_wall_ms(w, 330, -86400000, kolkata), w - 86400000)
    # New York, EDT birth 2024-11-03 01:30 (05:30 UTC); USC-260A: clocks back at 06:00 UTC.
    ny_w = S.birth_wall_ms_clock(2024, 11, 3, 1, 30, 0)
    ny_f = S.zone_offset_fn("America/New_York")
    ny = S.clock_fn("zone", -240, u0=ny_w + 240 * 60000, F=ny_f)
    ck.eq("NY edge before 06:00Z", S.label(S.clock_wall_ms(ny_w, -240, 1799999, ny)), datetime(2024, 11, 3, 1, 59, 59))
    ck.eq("NY edge at 06:00Z", S.label(S.clock_wall_ms(ny_w, -240, 1800000, ny)), datetime(2024, 11, 3, 1, 0, 0))
    lmt_like = S.clock_fn("lmt", -240)
    ck.eq("lmt: one offset", S.clock_wall_ms(ny_w, -240, 1800000, lmt_like), ny_w + 1800000)
    pinned = S.clock_fn("zone", -250, u0=ny_w + 250 * 60000, F=ny_f, anchored=True)
    ck.eq("pinned drift before", S.clock_wall_ms(ny_w, -250, 1199999, pinned), ny_w + 1199999)
    ck.eq("pinned drift after", S.clock_wall_ms(ny_w, -250, 1200000, pinned), ny_w + 1200000 - 3600000)
    ck.eq("ishtakala wall ms (julday)", S.birth_wall_ms_ishtakala(2440587.5, 330, "julday"), 330 * 60000)
    ck.eq("ishtakala wall ms, no offset", S.birth_wall_ms_ishtakala(2440587.5, None), None)
    astro.init()
    for jd in (2442199.9, 2448043.7311, 2451696.479, 2453523.2, 2457906.35):
        bw = S.birth_wall_ms_ishtakala(jd, 330)
        y, mo, d, h, mi, sec = TI.echo(jd, 330)
        ck.eq("ishtakala second = IK-8 echo at jd %s" % jd, bw // 1000 * 1000,
              S.birth_wall_ms_clock(y, mo, d, h, mi, sec))
    ck.done()


def test_settings_migrate():
    ck = Checker("AC §1.4.9 settings upgrade")
    m = S.migrate_epoch1
    ck.eq("arc 2 dropped", m({"core": {"boundaryWarningArcmin": 2}}), {"core": {}})
    ck.eq("arc 0 -> U 0", m({"core": {"boundaryWarningArcmin": 0}}), {"core": {"birthTimeUncertaintySec": 0}})
    ck.eq("arc 0 with U kept", m({"core": {"boundaryWarningArcmin": 0, "birthTimeUncertaintySec": 120}}),
          {"core": {"birthTimeUncertaintySec": 120}})
    once = m({"core": {"boundaryWarningArcmin": 0, "x": 1}})
    ck.eq("idempotent", m(once), once)
    ck.eq("no key, no change", m({"core": {"x": 1}}), {"core": {"x": 1}})
    ck.eq("input untouched", m({"core": {"boundaryWarningArcmin": 0}}) is not None, True)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# The "sensitivity-ext" section (AC §1.4.10)
# ---------------------------------------------------------------------------------------------------------------------


def _case(**extra):
    jd = 2451545.0
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def _dump(case):
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            dump_settings.check(case, S.VARIANTS["sensitivity-ext"])
            return S.sensitivity_ext(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()


def _leaves(d):
    if isinstance(d, dict):
        for v in d.values():
            yield from _leaves(v)
    elif isinstance(d, list):
        for v in d:
            yield from _leaves(v)
    else:
        yield d


def _d3_jagannatha_at_case():
    astro.init()
    s, d = V.split_longitude(astro.lagna(2451545.0, 23.1765, 75.7885))
    return S.d3_sign(s, V.part_index(d, 3), "jagannatha")


def test_dump_section():
    ck = Checker("sensitivity-ext section")
    base = _dump(_case())
    ck.eq("keys", list(base), ["uncertainty_ms", "lagna_computed", "facts", "warnings"])
    ck.eq("uncertainty_ms", base["uncertainty_ms"], 300000)
    ck.eq("lagna_computed", base["lagna_computed"], True)
    ck.eq("fact keys", list(base["facts"][0]),
          ["fact", "varga", "value", "prev_ms", "next_ms", "horizon_ms", "status", "changes"])
    ck.eq("fact count (23 vargas + 3 Moon + vara)", len(base["facts"]), 27)
    ck.eq("leaves are int/bool/str/None", all(x is None or type(x) in (int, bool, str) for x in _leaves(base)), True)
    for w in base["warnings"]:
        ck.eq("warning keys", list(w), ["code", "fact", "varga", "vargas", "margin_ms", "side"])
    ck.eq("JSON round trip", json.loads(json.dumps(base)), base)
    patches = [
        ({"core": {"birthTimeUncertaintySec": 0}}, lambda d: d["uncertainty_ms"] == 0 and d["warnings"] == []
         and {f["status"] for f in d["facts"]} == {"stable"}),
        ({"core": {"birthTimeUncertaintySec": 21600}}, lambda d: d["uncertainty_ms"] == 21600000),
        ({"vargas": {"experimental": True}}, lambda d: [f["varga"] for f in d["facts"]][23] == "D150"
         and len(d["facts"]) == 28),
        ({"core": {"positions": {"topocentric": True}}},
         lambda d: [f["prev_ms"] for f in d["facts"] if f["fact"] == "moonPada"]
         != [f["prev_ms"] for f in base["facts"] if f["fact"] == "moonPada"]),
        ({"vargas": {"d2": {"method": "parivritti"}}}, lambda d: d["facts"][1] != base["facts"][1]),
        ({"vargas": {"d3": {"method": "jagannatha"}}},
         lambda d: d["facts"][2]["varga"] == "D3" and d["facts"][2]["value"] == _d3_jagannatha_at_case()),
        ({"vargas": {"d60": {"countFrom": "aries"}}}, lambda d: d["facts"][15]["varga"] == "D60"),
        ({"core": {"sunrise": {"definition": "upperLimbRefracted"}}},
         lambda d: d["facts"][-1]["prev_ms"] != base["facts"][-1]["prev_ms"]),
        ({"core": {"ayanamsa": {"mode": "RAMAN"}}}, lambda d: d["facts"][0]["prev_ms"] != base["facts"][0]["prev_ms"]),
    ]
    for patch, pred in patches:
        d = _dump(_case(dump_settings={"calc": patch}))
        ck.eq("patch %s" % json.dumps(patch), pred(d), True)
    # D60 count-from-Aries value at this instant equals p mod 12 of the Lagna
    astro.init()
    asc = astro.lagna(2451545.0, 23.1765, 75.7885)
    d = _dump(_case(dump_settings={"calc": {"vargas": {"d60": {"countFrom": "aries"}}}}))
    ck.eq("D60 aries value", d["facts"][15]["value"], V.part_index(V.split_longitude(asc)[1], 60) % 12)
    # an undeclared leaf nulls the section (dump_settings.check raises)
    try:
        _dump(_case(dump_settings={"calc": {"core": {"nodes": {"type": "true"}}}}))
        ck.eq("undeclared leaf raises", False, True)
    except dump_settings.UnsupportedVariant:
        ck.eq("undeclared leaf raises", True, True)
    ck.eq("declared leaves", S.VARIANTS["sensitivity-ext"],
          ["core.birthTimeUncertaintySec", "vargas.experimental", "core.positions.topocentric", "vargas.d2.method",
           "vargas.d3.method", "vargas.d60.countFrom", "core.sunrise.definition", "core.ayanamsa.mode"])
    # determinism: the same case twice gives the same dump
    ck.eq("deterministic", _dump(_case()), base)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# AC §1.4.5 "Vāra": the weekday of each Vedic day on the clock in force at its sunrise (E4b/E15 fix round 5)
# ---------------------------------------------------------------------------------------------------------------------

# Clocks F (UTC ms -> minutes east) built from zdump -v lines of the system tzdata, written out here (not read through
# zoneinfo) so that the oracle's k_n is checked against the transition instants themselves:
#   Pacific/Apia   Mon Jul  4 11:26:55 1892 UT = Mon Jul  4 23:59:59 1892 LMT gmtoff=45184
#                  Mon Jul  4 11:26:56 1892 UT = Mon Jul  4 00:00:00 1892 LMT gmtoff=-41216
#                  Fri Dec 30 09:59:59 2011 UT = Thu Dec 29 23:59:59 2011 -10
#                  Fri Dec 30 10:00:00 2011 UT = Sat Dec 31 00:00:00 2011 +14
#   Pacific/Kiritimati
#                  Sat Dec 31 09:59:59 1994 UT = Fri Dec 30 23:59:59 1994 -10
#                  Sat Dec 31 10:00:00 1994 UT = Sun Jan  1 00:00:00 1995 +14
#   Pacific/Kwajalein
#                  Tue Sep 30 12:59:59 1969 UT = Tue Sep 30 23:59:59 1969 +11
#                  Tue Sep 30 13:00:00 1969 UT = Tue Sep 30 01:00:00 1969 -12
# The 1892 Apia chart is entered on the birthplace's own mean time (offsetChoice 4λ, AC §4.4 LM-5): the clock before
# the 1892 switch is 4λ + 1440, after it 4λ, the switch at the zdump instant.


def _utc(y, mo, d, h=0, mi=0, s=0):
    return S.birth_wall_ms_clock(y, mo, d, h, mi, s)


def _step_clock(t_ms, before, after):
    return lambda u: before if u < t_ms else after


def _weekday(y, mo, d):
    """JS getUTCDay numbering (Sunday 0) of a Gregorian date, from Python's calendar."""
    return (datetime(y, mo, d).weekday() + 1) % 7


def _clock_weekday_at(u_ms, clock):
    """The weekday the clock shows at UTC ms u: the date of u + F(u), counted from 1970-01-01 (a Thursday, 4)."""
    local = u_ms + clock(u_ms) * 60000
    return int((math.floor(local / 86400000.0) + 4) % 7)


def _vara_case(lat, lon, wall, off_min, clock, u_sec=21600):
    """S.compute for a clock birth `wall` = (y, mo, d, h, mi, s) on offset off_min (minutes east), with the clock F."""
    astro.init()
    u0 = _utc(*wall) - off_min * 60000
    jd = TI.clock_jd_ut(u0)
    res = S.compute(jd, lat, lon, 0.0, off_min / 60.0, {"core.birthTimeUncertaintySec": u_sec}, clock=clock)
    return jd, u0, find_fact(res, "vara")


def _direct_vara(jd, lat, lon, off_min, clock):
    """INV-059 for the vāra, independent of mod(n + 1 + k_n, 7): c(k) = the weekday the clock shows at the sunrise that
    began the Vedic day containing jd(k) (None outside every day)."""
    days = astro.sun_days(lat, lon, astro.sun_opts(astro.sky_settings({}), 0.0), astro.date_line_shift(off_min / 60.0, lon))

    def c(k):
        n = days.vedic_day_index(S.jd_at(jd, k))
        if n is None:
            return None
        return _clock_weekday_at(TI.utc_ms_of(days.R(n)), clock)
    return c


def _check_vara(ck, label, f, c):
    check_inv059(ck, label, f, c)
    for ch in f["changes"] or []:
        ck.eq(label + " change %d" % ch["atMs"], [c(ch["atMs"] - 1), c(ch["atMs"])], [ch["from"], ch["to"]])


def test_vara_per_sunrise_clock():
    ck = Checker("AC §1.4.5 vāra on the clock at each sunrise")
    H = 3600000
    apia = (-13.833333333333334, -171.76666666666668)
    lam4 = 4 * apia[1]

    # Apia 1892-07-04 03:00 on the second clock: Monday on both sides of the sunrise ~3.5 h later (not an edge)
    clock = _step_clock(_utc(1892, 7, 4, 11, 26, 56), lam4 + 1440, lam4)
    jd, u0, f = _vara_case(apia[0], apia[1], (1892, 7, 4, 3, 0, 0), lam4, clock)
    ck.eq("Apia 1892 birth instant 14:27:04Z", abs(u0 - _utc(1892, 7, 4, 14, 27, 4)) < 1e-3, True)  # 03:00 + 11:27:04
    ck.eq("Apia 1892 value", f["value"], _weekday(1892, 7, 4))
    ck.eq("Apia 1892 status", f["status"], "stable")
    ck.eq("Apia 1892 changes", f["changes"], [])
    ck.eq("Apia 1892 next a day on", 26 * H < f["nextMs"] < 29 * H, True)
    ck.eq("Apia 1892 prev beyond U", f["prevMs"] < -6 * H, True)
    _check_vara(ck, "Apia 1892", f, _direct_vara(jd, apia[0], apia[1], lam4, clock))
    # the same instant with one offset all along (4λ, clock None; fixedOffset or lmt): the sunrise before the birth
    # reads 07-03 about 06:20 on −11:27:04, so the birth's day is Sunday and the sunrise ~3.5 h on (07-04) is an edge
    astro.init()
    res = S.compute(jd, apia[0], apia[1], 0.0, lam4 / 60.0, {"core.birthTimeUncertaintySec": 21600})
    g = find_fact(res, "vara")
    ck.eq("Apia 1892 one k: change Sunday -> Monday", [[c["from"], c["to"]] for c in g["changes"]],
          [[_weekday(1892, 7, 3), _weekday(1892, 7, 4)]])
    _check_vara(ck, "Apia 1892 one k", g, _direct_vara(jd, apia[0], apia[1], lam4, lambda u: lam4))

    # Apia 2011-12-31 08:00 (+14:00): the change at the 2011-12-30 ~17:00Z sunrise is Thursday -> Saturday
    clock = _step_clock(_utc(2011, 12, 30, 10), -600, 840)
    jd, u0, f = _vara_case(apia[0], apia[1], (2011, 12, 31, 8, 0, 0), 840, clock)
    ck.eq("Apia 2011 birth instant", u0, _utc(2011, 12, 30, 18))
    ck.eq("Apia 2011 value", f["value"], _weekday(2011, 12, 31))
    ck.eq("Apia 2011 changes", [[c["from"], c["to"]] for c in f["changes"]],
          [[_weekday(2011, 12, 29), _weekday(2011, 12, 31)]])
    at = f["changes"][0]["atMs"]
    ck.eq("Apia 2011 change = prevMs", at, f["prevMs"])
    ck.eq("Apia 2011 sunrise 16:45Z-17:15Z", -75 * 60000 < at < -45 * 60000, True)
    _check_vara(ck, "Apia 2011", f, _direct_vara(jd, apia[0], apia[1], 840, clock))

    # the same instant on a fixed +14:00 (clock None): the day before reads Friday
    astro.init()
    res = S.compute(jd, apia[0], apia[1], 0.0, 14.0, {"core.birthTimeUncertaintySec": 21600})
    g = find_fact(res, "vara")
    ck.eq("Apia +14 fixed changes", [[c["from"], c["to"]] for c in g["changes"]],
          [[_weekday(2011, 12, 30), _weekday(2011, 12, 31)]])
    _check_vara(ck, "Apia +14 fixed", g, _direct_vara(jd, apia[0], apia[1], 840, lambda u: 840))

    # Kiritimati 1995-01-01 03:00 (+14:00): the 1994-12-31 sunrise ends Friday 12-30 and begins Sunday 1995-01-01
    kiri = (1.8666666666666667, -157.33333333333334)  # zone1970.tab +0152-15720
    clock = _step_clock(_utc(1994, 12, 31, 10), -600, 840)
    jd, u0, f = _vara_case(kiri[0], kiri[1], (1995, 1, 1, 3, 0, 0), 840, clock)
    ck.eq("Kiritimati birth instant", u0, _utc(1994, 12, 31, 13))
    ck.eq("Kiritimati value", f["value"], _weekday(1994, 12, 30))
    ck.eq("Kiritimati changes", [[c["from"], c["to"]] for c in f["changes"]],
          [[_weekday(1994, 12, 30), _weekday(1995, 1, 1)]])
    _check_vara(ck, "Kiritimati", f, _direct_vara(jd, kiri[0], kiri[1], 840, clock))

    # Kwajalein 1969-09-30 05:00 on the second clock (−12:00): Tuesday began on +11:00 and the next sunrise, on −12:00,
    # is Tuesday again: no edge within ±6 h
    kwaj = (9.083333333333334, 167.33333333333334)  # zone1970.tab +0905+16720
    clock = _step_clock(_utc(1969, 9, 30, 13), 660, -720)
    jd, u0, f = _vara_case(kwaj[0], kwaj[1], (1969, 9, 30, 5, 0, 0), -720, clock)
    ck.eq("Kwajalein birth instant", u0, _utc(1969, 9, 30, 17))
    ck.eq("Kwajalein value", f["value"], _weekday(1969, 9, 30))
    ck.eq("Kwajalein changes", f["changes"], [])
    ck.eq("Kwajalein next a day on", f["nextMs"] > 18 * H, True)
    _check_vara(ck, "Kwajalein", f, _direct_vara(jd, kwaj[0], kwaj[1], -720, clock))

    # birth_vara: an iṣṭakāla chart's own day keeps IK-3's vara even where k_n would read otherwise
    clock = _step_clock(_utc(2011, 12, 30, 10), -600, 840)
    jd, u0, _f = _vara_case(apia[0], apia[1], (2011, 12, 31, 8, 0, 0), 840, clock)
    astro.init()
    res = S.compute(jd, apia[0], apia[1], 0.0, 14.0, {"core.birthTimeUncertaintySec": 21600}, clock=clock,
                    birth_vara=_weekday(2011, 12, 30))
    g = find_fact(res, "vara")
    ck.eq("birth_vara value", g["value"], _weekday(2011, 12, 30))
    ck.eq("birth_vara change at the sunrise", [[c["from"], c["to"]] for c in g["changes"]],
          [[_weekday(2011, 12, 29), _weekday(2011, 12, 30)]])
    ck.done()
