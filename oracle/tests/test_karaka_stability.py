"""Oracle tests of package IR-JA: JA1 kāraka order stability, JA2 the advancement range, JA3 the alternate schemes and
JA4 the kāraka day (docs/spec/redesign/IR-JA.md, cited IR-JA §x), with every vector of its §9 as the spec prints them
(IR-JA §10 item 4): JA1-D-04, D-05 and D-06 under their stated ΔT with M recomputed at every ms (and D-06's key steps),
JA1-P-01's 14 page rows with both fits and the page's model (the 14 Moon and 4 Saturn rows), the station-bracket values
of JA2-D-03, JA2-D-04, JA4-D-04 and JA4-D-05 and JA2-D-05's lower ends (the chart's own advancement, k = 0) compared
with ==, and JA2-D-06's true-node reversal.

Written from the spec delta only (the TypeScript of the package was not read). Beyond the printed vectors, every
reported change is re-derived through the chart's own kāraka rule (jaimini.karaka_groups, the JM §6.1 group loop that
the core dump uses) on both sides of it, and the change lists are checked for completeness against independent scans
of the grid (IR-JA §9.0's method: samples, then halving until the sub-range's ends agree), under 'arcsecond' joined by
scans of each pair's two keys wherever the pair comes within 2″ (arcsecond_changes). JA2's intervals are recomputed by
IR-JA §10 item 1's rule (recomputed_intervals): near a station they read §1's station bracket, never a dense scan,
and k = 0 is a critical instant. Rāhu's stations are bracketed on his geocentric speed (IR-JA §1 Speeds).

Run: python -I -m pytest oracle/tests/test_karaka_stability.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import contextlib
import json
import math
import os
import random
import re
from datetime import datetime, timedelta

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump
import dump_registry
import dump_settings
import jaimini
import karaka_stability as K
import unknown_time
import vargas as V

IR_JA = os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-JA.md")
VARIANT_FILE = os.path.join(_vec.ORACLE, "variants", "karakaStability.json")
SIGN = {a: i for i, a in enumerate(_vec.SIGNS)}
CHENNAI = (13.0878, 80.2785, 0.0)  # IR-JA §9.0 (geocentric vectors: the place is not read)
TROMSO = (69.6496, 18.956, 0.0)  # IR-JA §2.4 polar birthplace
DT_1902 = 2.2296212859065617e-05  # IR-JA §9.0: the app's ΔT (days) for JD 2416075.28631
TOL = 1e-9  # IR-JA §9: advancements printed to 9 decimals (rounding <= 5e-10)
# 1″, plus the most a pair's h moves in 1 s: about 0.97″, at 23.2°/d. That is the Moon's topocentric rate, at most
# about 21.8°/d (IR-JA §2.4), plus Mercury's fastest retrograde rate, 1.387°/d (SWE, 1800-2400 at 0.25-d steps; the
# true node's fastest direct rate, which lowers Rāhu's advancement, is 0.281°/d).
NEAR = 2.0 / 3600


# ---------------------------------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------------------------------


def ist_jd(y, mo, d, h, mi, s=0):
    """IR-JA §9.0: UT1 JD of an IST civil time, swe.utc_to_jd(the time - 5:30, GREG)[1]."""
    u = datetime(y, mo, d, h, mi, s) - timedelta(hours=5, minutes=30)
    return swe.utc_to_jd(u.year, u.month, u.day, u.hour, u.minute, u.second, swe.GREG_CAL)[1]


def ist_label_ms(jd):
    """IR-JA §9 IST label of an instant as ms of the IST day: its UTC (swe.jdut1_to_utc) plus 5:30."""
    y, mo, d, h, mi, sec = swe.jdut1_to_utc(jd, swe.GREG_CAL)
    t = datetime(y, mo, d, h, mi) + timedelta(seconds=sec, hours=5, minutes=30)
    return ((t.hour * 60 + t.minute) * 60 + t.second) * 1000 + t.microsecond / 1000.0


def utc_label_ms(jd):
    """The UTC label of an instant as ms of the UTC day (swe.jdut1_to_utc)."""
    return (ist_label_ms(jd) - 19800000.0) % 86400000.0


@contextlib.contextmanager
def delta_t(dt):
    """SE's ΔT fixed to dt days inside the block, as for a vector with a stated ΔT (IR-JA §9.0); SE's own model
    after it."""
    swe.set_delta_t_userdef(dt)
    try:
        yield
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def label_ms(text):
    h, mi, s = text.split(":")
    return ((int(h) * 60 + int(mi)) * 60) * 1000 + float(s) * 1000


def s_with(**kw):
    """settings() with keyword shorthands: scheme, tie, node, topo, ayanamsa."""
    names = {"scheme": "jaimini.karaka.scheme", "tie": "jaimini.karaka.tiePrecision", "node": "core.nodes.type",
             "topo": "core.positions.topocentric", "ayanamsa": "core.ayanamsa.mode"}
    return K.settings({names[k]: v for k, v in kw.items()})


def apply_mode(s):
    astro.apply_sidereal_mode(astro.sky_settings({k: s[k] for k in ("core.nodes.type", "core.positions.topocentric",
                                                                    "core.ayanamsa.mode")}))


def body(jd, p, geo, s):
    """The chart's position of p at jd under s's frame and node (AC §2.1, read directly here, not through K._Grid),
    under the sidereal mode already applied."""
    topo = (geo[1], geo[0], geo[2]) if s["core.positions.topocentric"] else None
    return astro.body_position(jd, p, topo, s["core.nodes.type"])


def position(jd, p, geo, s):
    """The chart's longitude of p at jd (bodies.P.lon)."""
    return body(jd, p, geo, s)["lon"]


def positions(jd, geo, s):
    """position() of Su..Sa and Ra."""
    return {p: position(jd, p, geo, s) for p in K.CANON}


def lons_at(jd, geo, s):
    """positions() after applying s's sidereal mode."""
    apply_mode(s)
    return positions(jd, geo, s)


class Recompute:
    """The kāraka assignment recomputed from scratch at grid instants of one base (the dual computation of PORT §5.3):
    the chart's JM §6.1 group loop (jaimini.karaka_groups) on directly computed longitudes."""

    def __init__(self, base, geo, s):
        self.base, self.geo, self.s = base, geo, s
        self.scheme, self.tie = s["jaimini.karaka.scheme"], s["jaimini.karaka.tiePrecision"]
        self.cache, self.single = {}, {}
        apply_mode(s)  # every instance in a test shares its settings' sidereal mode

    def jd(self, k):
        return self.base + k / 86400000

    def lons(self, k):
        if k not in self.cache:
            self.cache[k] = positions(self.jd(k), self.geo, self.s)
        return self.cache[k]

    def lon(self, p, k):
        """One participant's longitude at k: from lons(k) when computed, else alone (the key searches)."""
        if k in self.cache:
            return self.cache[k][p]
        if (p, k) not in self.single:
            self.single[(p, k)] = position(self.jd(k), p, self.geo, self.s)
        return self.single[(p, k)]

    def adv(self, p, k):
        """p's advancement at k (JM §6.1: d, or 30 - d for Ra)."""
        return jaimini.karaka_advancement(p, self.lon(p, k))

    def speed(self, p, k):
        """p's speed at k as IR-JA §1 Speeds defines it, the speed whose sign §1's brackets read: the chart's call's
        longitude speed (bodies.P.speedLon), and for Rāhu that of the same call without FLG_TOPOCTR."""
        s = dict(self.s, **{"core.positions.topocentric": False}) if p == "Ra" else self.s
        return body(self.jd(k), p, self.geo, s)["speedLon"]

    def chart_speed(self, p, k):
        """bodies.P.speedLon under the chart's own call (Rāhu's FLG_TOPOCTR speed under topocentric positions)."""
        return body(self.jd(k), p, self.geo, self.s)["speedLon"]

    def key(self, p, k):
        """p's 'arcsecond' key at k: floor(advancement · 3600) (JM §6.1)."""
        return math.floor(self.adv(p, k) * 3600.0)

    def groups(self, k):
        return jaimini.karaka_groups(self.lons(k), self.scheme, self.tie)

    def slots(self, k):
        return {p: g["slot"] for g in self.groups(k) for p in g["planets"]}

    def order(self, k):
        return [p for g in self.groups(k) for p in g["planets"]]

    def ties(self, k):
        return [g["planets"] for g in self.groups(k) if len(g["planets"]) > 1]

    def assignment(self, k):
        return tuple((n, tuple(v)) for n, v in jaimini.chara_karakas(self.lons(k), self.scheme, self.tie).items())

    def karakamsha(self, k):
        km = jaimini.karakamsha(self.lons(k), self.scheme, self.tie)
        return tuple((p, None if km["ambiguous"] else d9) for p, d9 in km["candidates"])

    def day_state(self, k):
        return self.assignment(k), self.karakamsha(k)


def scan(sig, k0, k1, step):
    """IR-JA §9.0: sig at k0, k0 + step, ..., k1; each pair of consecutive samples that differ is halved, repeatedly,
    until the sub-range's ends agree. Returns every k found with sig(k - 1) != sig(k)."""
    pts = list(range(k0, k1, step)) + [k1]
    out = []

    def halve(a, b, va, vb):
        if va == vb:
            return
        if b - a == 1:
            out.append(b)
            return
        m = (a + b) // 2
        vm = sig(m)
        halve(a, m, va, vm)
        halve(m, b, vm, vb)

    vals = [sig(k) for k in pts]
    for i in range(len(pts) - 1):
        halve(pts[i], pts[i + 1], vals[i], vals[i + 1])
    return out


def arcsecond_changes(rc, sig, k0, k1):
    """Every k in (k0, k1] with sig(k - 1) != sig(k) under 'arcsecond' (sig: rc's assignment or its day state).

    A scan of sig alone is not complete here. While |h| < 1″ a pair's key relation can alternate (IR-JA §2.3 step 5),
    and a tie can last only until the slower key steps (76 ms in JA1-D-06). A tie that starts and
    ends between two samples leaves the samples' assignments equal, and the scan does not look inside.

    So the scan's changes at 1 s are joined by a search near each pair {P, Q}. On every 1-s sample step where |h| < 2″
    at an end, or h changes sign, every step of key_P and of key_Q is found by a halving scan of that key alone (a key
    is monotonic on the step away from a station). Each such step where the pair's key relation changes is kept where
    sig changes.

    This is complete because of three facts:
    - while |h| >= 1″ the keys keep their order (floor(x) > floor(y) when x >= y + 1);
    - the relation is a function of the two keys, so it changes only at a step of key_P or key_Q with |h| < 1″ on one
      side of it;
    - h moves at most about 0.97″ in 1 s (NEAR), so such a step lies in a 1-s step whose end on the same side of any
      wrap has |h| < 1.97″.
    The other changes of sig (a wrap; the navāṃśa boundary of the AK in the day state) are single steps that the scan
    finds."""
    pts = list(range(k0, k1, 1000)) + [k1]
    out = set(scan(sig, k0, k1, 1000))
    parts = list(rc.slots(k0))
    advs = [{p: jaimini.karaka_advancement(p, rc.lons(k)[p]) for p in parts} for k in pts]
    for i, p in enumerate(parts):
        for q in parts[i + 1:]:
            def rel(k, p=p, q=q):
                return (rc.key(p, k) > rc.key(q, k)) - (rc.key(p, k) < rc.key(q, k))

            h = [a[p] - a[q] for a in advs]
            for j in range(len(pts) - 1):
                if min(abs(h[j]), abs(h[j + 1])) < NEAR or (h[j] > 0) != (h[j + 1] > 0):
                    a, b = pts[j], pts[j + 1]
                    for x in (p, q):
                        steps = scan(lambda k, x=x: rc.key(x, k), a, b, b - a)
                        out.update(k for k in steps if rel(k - 1) != rel(k) and sig(k - 1) != sig(k))
    return sorted(out)


def changes_of(rc, sig, k0, k1, step):
    """sig's changes over (k0, k1], independently of the walk: a scan at `step` ms under 'full' (a relation changes
    once where h passes 0), arcsecond_changes under 'arcsecond'."""
    return scan(sig, k0, k1, step) if rc.tie == "full" else arcsecond_changes(rc, sig, k0, k1)


def station_brackets(speed, k0, k1):
    """IR-JA §1's station brackets of one participant over [k0, k1], written here from §1, not through K._Walk. For two
    consecutive samples a < b (k0 + j · 600 000 while below k1, then k1) where speed(a) > 0 and speed(b) > 0 differ:
    lo = a, hi = b; while hi - lo > 1, m = floor((lo + hi) / 2), lo = m if speed(m) > 0 equals speed(a) > 0, else
    hi = m. Returns each bracket's k_s = lo."""
    pts = list(range(k0, k1, 600000)) + [k1]
    out = []
    for a, b in zip(pts, pts[1:]):
        up = speed(a) > 0
        if (speed(b) > 0) == up:
            continue
        lo, hi = a, b
        while hi - lo > 1:
            m = (lo + hi) // 2
            if (speed(m) > 0) == up:
                lo = m
            else:
                hi = m
        out.append(lo)
    return out


def recomputed_intervals(rc, p, u):
    """IR-JA §10 item 1's recomputation of p's JA2 intervals over [-u, u], from positions(), not through the walk.

    The pieces are cut at the D1 sign changes that a 1-s scan finds. Each piece's extremes are taken over its first
    and last instants, its 1-s steps, k = 0 if it holds it (IR-JA §3.2, §11 Q24) and the instants of p's station
    brackets inside it (station_brackets on rc.speed: Rāhu's geocentric speed, IR-JA §1 Speeds). The 1-s steps within
    ±60 s of a bracket are left out: there SE's sawtooth can pass the bracket's value by up to about 1.2e-9° (IR-JA
    §3.3), so a dense scan does not give §1's value. The pieces' intervals are merged by IR-JA §3.2's rule
    (K.merge_intervals, whose rule test_ja2_by_recompute_and_edges checks).

    Returns (intervals, exact, cuts). exact is the set of the values at the bracket instants and at k = 0: an extreme
    with such a value is compared with ==, the others at 1e-9 (IR-JA §10 item 1)."""
    stations = station_brackets(lambda k: rc.speed(p, k), -u, u)
    critical = [k for ks in stations for k in (ks, ks + 1)] + [0]
    cuts = scan(lambda k: astro.sign_index(rc.lon(p, k)), -u, u, 1000)
    ivs = []
    for a, b in zip([-u] + cuts, [k - 1 for k in cuts] + [u]):
        pts = ([a, b] + [k for k in range(a, b, 1000) if all(abs(k - x) > 60000 for x in stations)]
               + [k for k in critical if a <= k <= b])
        vals = [rc.adv(p, k) for k in pts]
        ivs.append([min(vals), max(vals)])
    return K.merge_intervals(ivs), {rc.adv(p, k) for k in critical}, cuts


def compare_intervals(c, label, got, exp, exact):
    """IR-JA §10 item 1's comparison of a JA2 interval set with recomputed_intervals: the same count; an end whose
    recomputed value is in `exact` (a station bracket's or k = 0's) with ==, the others at 1e-9. Returns the ends
    compared with ==."""
    c.eq("%s: interval count" % label, len(got), len(exp))
    bit = []
    for x, y in zip(got, exp):
        for end, g_, e_ in (("lo", x[0], y[0]), ("hi", x[1], y[1])):
            if e_ in exact:
                bit.append(end)
                c.eq("%s %s (a critical instant's value, bit for bit)" % (label, end), g_, e_)
            else:
                c.close("%s %s" % (label, end), g_, e_, TOL)
    return bit


def check_events_by_recompute(c, label, ev, rc):
    """PORT §5.3 JA1's dual computation: every event's fields rebuilt from the chart's rule at k - 1 and k."""
    for e in ev["events"]:
        k = e["atMs"]
        s0, s1 = rc.slots(k - 1), rc.slots(k)
        c.eq("%s %d: a change of the assignment" % (label, k), rc.assignment(k - 1) != rc.assignment(k), True)
        c.eq("%s %d: before" % (label, k), e["before"], rc.order(k - 1))
        c.eq("%s %d: after" % (label, k), e["after"], rc.order(k))
        c.eq("%s %d: moves" % (label, k), [(m["graha"], m["fromRank"], m["toRank"]) for m in e["moves"]],
             [(p, s0[p], s1[p]) for p in rc.order(k) if s0[p] != s1[p]])
        c.eq("%s %d: ties started" % (label, k), e["tiesStarted"], [t for t in rc.ties(k) if t not in rc.ties(k - 1)])
        c.eq("%s %d: ties ended" % (label, k), e["tiesEnded"], [t for t in rc.ties(k - 1) if t not in rc.ties(k)])
        l0, l1 = rc.lons(k - 1), rc.lons(k)
        wrapped = [p for p in K.participants(rc.scheme) if astro.sign_index(l0[p]) != astro.sign_index(l1[p])]
        c.eq("%s %d: kind" % (label, k), e["kind"], "wrap" if wrapped else "cross")
        c.eq("%s %d: jdUt" % (label, k), e["jdUt"], rc.jd(k))
        if not wrapped:
            moved = {p for p in K.participants(rc.scheme) if s0[p] != s1[p]}
            c.eq("%s %d: grahas cover the moves" % (label, k), moved <= set(e["grahas"]), True)


def events_tuple(ev):
    return [(e["atMs"], e["kind"], e["grahas"], [(m["graha"], m["fromRank"], m["toRank"]) for m in e["moves"]],
             e["tiesStarted"], e["tiesEnded"]) for e in ev["events"]]


# ---------------------------------------------------------------------------------------------------------------------
# JA1 vectors (IR-JA §9.1)
# ---------------------------------------------------------------------------------------------------------------------

BENCH_T0 = 2444313.552088737  # Chennai 1980-03-15 06:45:00 IST
P01_T0 = 2444315.1041720277  # Chennai 1980-03-16 20:00:00 IST
REF_T0 = 2447030.473605839  # Chennai 1987-08-23 04:52 IST (test/fixtures/instrument-states.json)
GOLDEN_T0 = 2416075.28631  # PORT §6.3 S11, T1-07

SA_WRAP = (-5840710, "wrap", ["Sa"], [("Sa", 7, 0), ("Ra", 0, 1), ("Ve", 1, 2), ("Me", 2, 3), ("Ju", 3, 4),
                                      ("Ma", 4, 5), ("Mo", 5, 6), ("Su", 6, 7)], [], [])


def test_ja1_d01_bench_chart():
    """JA1-D-01: the bench natal chart, its order at t0, the Saturn wrap and the Moon-Mars crossing, both precisions,
    and the bench window of 3600 s (no events)."""
    c = Checker("IR-JA JA1-D-01")
    c.eq("t0", ist_jd(1980, 3, 15, 6, 45), BENCH_T0)
    s = s_with()
    g = K._Grid(BENCH_T0, CHENNAI, s)
    table = [("Sa", 29.994643), ("Ra", 25.603532), ("Ve", 15.630033), ("Me", 14.887994), ("Ju", 9.284669),
             ("Mo", 6.468828), ("Ma", 5.467192), ("Su", 1.035347)]
    c.eq("order at t0", K.order_of(g.parts, g.slots(0)), [p for p, _ in table])
    for p, adv in table:
        c.close("%s advancement at t0" % p, g.adv(p, 0), adv, 5e-7)
    c.eq("Saturn in Le, retrograde", (g.sign("Sa", 0), g.pos("Sa", 0)[1] < 0), (SIGN["Le"], True))
    full = K.order_stability(BENCH_T0, CHENNAI, s, 7200000)
    c.eq("full: header", (full["windowSec"], full["scheme"], full["epsMs"]), (7200, "eight", 1))
    c.eq("full: events", events_tuple(full), [
        SA_WRAP, (-5685830, "cross", ["Mo", "Ma"], [("Mo", 6, 5), ("Ma", 5, 6)], [], [])])
    c.eq("full: wrap before/after", (full["events"][0]["before"], full["events"][0]["after"]),
         (["Ra", "Ve", "Me", "Ju", "Ma", "Mo", "Su", "Sa"], ["Sa", "Ra", "Ve", "Me", "Ju", "Ma", "Mo", "Su"]))
    c.eq("full: cross before/after", (full["events"][1]["before"], full["events"][1]["after"]),
         (["Sa", "Ra", "Ve", "Me", "Ju", "Ma", "Mo", "Su"], ["Sa", "Ra", "Ve", "Me", "Ju", "Mo", "Ma", "Su"]))
    c.eq("Saturn's advancement and λ across the wrap (bit for bit)",
         (g.adv("Sa", -5840711), g.lon("Sa", -5840711), g.adv("Sa", -5840710)),
         (6.633911198150599e-10, 150.0000000006634, 29.999999999740936))
    c.eq("bench window 3600 s: no events", K.order_stability(BENCH_T0, CHENNAI, s, 3600000)["events"], [])
    for k, text in ((-5840710, "05:07:39.290"), (-5685830, "05:10:14.170"), (-5687280, "05:10:12.720"),
                    (-5685672, "05:10:14.328")):
        c.close("IST label %s" % text, ist_label_ms(g.jd(k)), label_ms(text), 1.0)
    arc = K.order_stability(BENCH_T0, CHENNAI, s_with(tie="arcsecond"), 7200000)
    c.eq("arcsecond: events", events_tuple(arc), [
        SA_WRAP, (-5687280, "cross", ["Mo", "Ma"], [("Mo", 6, 5)], [["Mo", "Ma"]], []),
        (-5685672, "cross", ["Mo", "Ma"], [("Ma", 5, 6)], [], [["Mo", "Ma"]])])
    ga = K._Grid(BENCH_T0, CHENNAI, s_with(tie="arcsecond"))
    c.eq("arcsecond: Mo and Ma keys at the tie start", (ga.key("Mo", -5687280), ga.key("Ma", -5687280)), (19748, 19748))
    slots = ga.slots(-5687280)
    c.eq("arcsecond: GK vacant during the tie, Su at 7", (6 in slots.values(), slots["Su"], slots["Ma"]), (False, 7, 5))
    c.eq("arcsecond: after the tie start", arc["events"][1]["after"], ["Sa", "Ra", "Ve", "Me", "Ju", "Mo", "Ma", "Su"])
    for ev, sx in ((full, s), (arc, s_with(tie="arcsecond"))):
        check_events_by_recompute(c, "D-01 " + sx["jaimini.karaka.tiePrecision"], ev, Recompute(BENCH_T0, CHENNAI, sx))
    c.done()


def test_ja1_d02_golden_instant():
    """JA1-D-02: JD 2416075.28631 (the app's ΔT): a near-tie at t0 (66″, no KARAKA_TIE), the AK change at +115 841 ms
    under 'full' and the 1.7 s AK tie under 'arcsecond', then the Moon's wrap."""
    c = Checker("IR-JA JA1-D-02")
    swe.set_delta_t_userdef(DT_1902)
    try:
        s, sa = s_with(), s_with(tie="arcsecond")
        g = K._Grid(GOLDEN_T0, CHENNAI, sa)
        table = [("Ra", "Li", 29.199416577), ("Mo", "Cn", 29.180909699), ("Me", None, 24.462009358),
                 ("Ma", None, 23.526048866), ("Ju", None, 18.548205475), ("Su", None, 6.035474067),
                 ("Ve", None, 4.237596074), ("Sa", None, 1.182336592)]
        c.eq("order at t0", K.order_of(g.parts, g.slots(0)), [p for p, _, _ in table])
        for p, sign, adv in table:
            c.close("%s advancement" % p, g.adv(p, 0), adv, TOL)
            if sign:
                c.eq("%s sign" % p, g.sign(p, 0), SIGN[sign])
        c.eq("keys (arcseconds): Ra 105117, Mo 105051, margin 66", (g.key("Ra", 0), g.key("Mo", 0)), (105117, 105051))
        lons = {p: g.lon(p, 0) for p in K.CANON}
        for tie in ("full", "arcsecond"):
            c.eq("no KARAKA_TIE at t0 (%s)" % tie, jaimini.karaka_ties(lons, "eight", tie), [])
        full = K.order_stability(GOLDEN_T0, CHENNAI, s, 7200000)
        moon_wrap = (5111443, "wrap", ["Mo"], [("Ra", 1, 0), ("Me", 2, 1), ("Ma", 3, 2), ("Ju", 4, 3), ("Su", 5, 4),
                                               ("Ve", 6, 5), ("Sa", 7, 6), ("Mo", 0, 7)], [], [])
        c.eq("full: events", events_tuple(full), [
            (115841, "cross", ["Mo", "Ra"], [("Mo", 1, 0), ("Ra", 0, 1)], [], []), moon_wrap])
        c.eq("full: after the wrap", full["events"][1]["after"], ["Ra", "Me", "Ma", "Ju", "Su", "Ve", "Sa", "Mo"])
        arc = K.order_stability(GOLDEN_T0, CHENNAI, sa, 7200000)
        c.eq("arcsecond: events", events_tuple(arc), [
            (115572, "cross", ["Mo", "Ra"], [("Mo", 1, 0)], [["Mo", "Ra"]], []),
            (117304, "cross", ["Mo", "Ra"], [("Ra", 0, 1)], [], [["Mo", "Ra"]]), moon_wrap])
        c.eq("arcsecond: AmK vacant during the tie", 1 in g.slots(115572).values(), False)
        tied = {p: g.lon(p, 115572) for p in K.CANON}
        warn = jaimini.karaka_ties(tied, "eight", "arcsecond")
        c.eq("a chart in the tie: KARAKA_TIE warning on AK", [(w["data"]["karaka"], w["severity"]) for w in warn],
             [("AK", "warning")])
        c.eq("a chart in the tie: ambiguous kārakāṃśa", jaimini.karakamsha(tied, "eight", "arcsecond")["ambiguous"], True)
        for ev, sx in ((full, s), (arc, sa)):
            check_events_by_recompute(c, "D-02 " + sx["jaimini.karaka.tiePrecision"], ev,
                                      Recompute(GOLDEN_T0, CHENNAI, sx))
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    c.done()


def test_ja1_p01_published_wrap():
    """JA1-P-01: the Moon passes Saturn for AK, then enters Pisces at +288 617 ms, within a minute of AM-MOON's
    published "16 Mar 1980, 20:05" (IST, Lahiri) [P]; under 'arcsecond' the Moon-Saturn crossing is an AK tie."""
    c = Checker("IR-JA JA1-P-01")
    c.eq("t0", ist_jd(1980, 3, 16, 20, 0), P01_T0)
    s = s_with()
    g = K._Grid(P01_T0, CHENNAI, s)
    table = [("Mo", 29.949063038), ("Sa", 29.87173434), ("Ra", 25.685779677), ("Ve", 17.331280075),
             ("Me", 14.282665336), ("Ju", 9.10911315), ("Ma", 5.04245459), ("Su", 2.581545174)]
    c.eq("order at t0", K.order_of(g.parts, g.slots(0)), [p for p, _ in table])
    for p, adv in table:
        c.close("%s advancement at t0" % p, g.adv(p, 0), adv, TOL)
    full = K.order_stability(P01_T0, CHENNAI, s, 600000)
    c.eq("full: events", events_tuple(full), [
        (-435902, "cross", ["Mo", "Sa"], [("Mo", 1, 0), ("Sa", 0, 1)], [], []),
        (288617, "wrap", ["Mo"], [("Sa", 1, 0), ("Ra", 2, 1), ("Ve", 3, 2), ("Me", 4, 3), ("Ju", 5, 4), ("Ma", 6, 5),
                                  ("Su", 7, 6), ("Mo", 0, 7)], [], [])])
    c.eq("full: after the wrap", full["events"][1]["after"], ["Sa", "Ra", "Ve", "Me", "Ju", "Ma", "Su", "Mo"])
    c.eq("the Moon passes Saturn (bit for bit)", (g.adv("Mo", -435903), g.adv("Mo", -435902), g.adv("Sa", -435903)),
         (29.87213339234927, 29.8721335698541, 29.87213353579287))
    c.eq("Moon behind Saturn at k - 1, ahead at k",
         (g.adv("Mo", -435903) < g.adv("Sa", -435903), g.adv("Mo", -435902) > g.adv("Sa", -435902)), (True, True))
    c.eq("the Moon's advancement across the wrap (bit for bit)", (g.adv("Mo", 288616), g.adv("Mo", 288617)),
         (29.99999997409418, 1.4451143215410411e-07))
    c.eq("the Moon enters Pi", (g.sign("Mo", 288616), g.sign("Mo", 288617)), (SIGN["Aq"], SIGN["Pi"]))
    published = ist_jd(1980, 3, 16, 20, 5)
    c.close("[P] AM-MOON 20:05 IST: the wrap within 60 s (seconds)", (g.jd(288617) - published) * 86400.0, 0.0, 60.0)
    for k, text in ((-435902, "19:52:44.098"), (288617, "20:04:48.617"), (-436973, "19:52:43.027"),
                    (-435399, "19:52:44.601")):
        c.close("IST label %s" % text, ist_label_ms(g.jd(k)), label_ms(text), 1.0)
    sa = s_with(tie="arcsecond")
    arc = K.order_stability(P01_T0, CHENNAI, sa, 600000)
    c.eq("arcsecond: events", events_tuple(arc), [
        (-436973, "cross", ["Mo", "Sa"], [("Mo", 1, 0)], [["Mo", "Sa"]], []),
        (-435399, "cross", ["Mo", "Sa"], [("Sa", 0, 1)], [], [["Mo", "Sa"]]), events_tuple(full)[1]])
    c.eq("arcsecond: AmK vacant during the AK tie", 1 in K._Grid(P01_T0, CHENNAI, sa).slots(-436973).values(), False)
    for ev, sx in ((full, s), (arc, sa)):
        check_events_by_recompute(c, "P-01 " + sx["jaimini.karaka.tiePrecision"], ev, Recompute(P01_T0, CHENNAI, sx))
    c.done()


# IR-JA §9.1 JA1-P-01, "The page against SWE": the sign entered, AM-MOON's IST minute [P], SWE's first ms in the sign
# (IST), AM-MOON - SWE (s) and the Moon's speed there (°/d)
AM_MOON_ROWS = [
    ("Le", (1980, 2, 29, 14, 28), "14:28:30.327", -30.327, 11.965),
    ("Vi", (1980, 3, 3, 3, 7), "03:07:03.416", -3.416, 11.816),
    ("Li", (1980, 3, 5, 15, 57), "15:56:55.443", 4.557, 11.899),
    ("Sc", (1980, 3, 8, 3, 39), "03:39:01.061", -1.061, 12.279),
    ("Sg", (1980, 3, 10, 12, 45), "12:45:18.906", -18.906, 12.997),
    ("Cp", (1980, 3, 12, 18, 16), "18:16:27.313", -27.313, 13.937),
    ("Aq", (1980, 3, 14, 20, 19), "20:18:54.745", 5.255, 14.805),
    ("Pi", (1980, 3, 16, 20, 5), "20:04:48.617", 11.383, 15.249),
    ("Ar", (1980, 3, 18, 19, 26), "19:25:56.790", 3.210, 15.051),
    ("Ta", (1980, 3, 20, 20, 25), "20:24:48.566", 11.434, 14.280),
    ("Ge", (1980, 3, 23, 0, 42), "00:42:28.475", -28.475, 13.263),
    ("Cn", (1980, 3, 25, 8, 58), "08:58:02.288", -2.288, 12.395),
    ("Le", (1980, 3, 27, 20, 23), "20:23:38.247", -38.247, 11.910),
    ("Vi", (1980, 3, 30, 9, 15), "09:15:34.749", -34.749, 11.802),
]


def test_ja1_p01_page_against_swe():
    """JA1-P-01's table (IR-JA §9.1): AM-MOON's 14 Moon ingresses [P] against SWE. On the grid of each printed minute
    (base = the minute, W = 600 s), order_stability's Moon wrap is the table's first ms in the new sign, and the Moon's
    speed there matches at 5e-4°/d. Every row is truncate_to_minute(SWE + δ) for δ from 11.434 s to 21.753 s, and
    round_to_minute(SWE + δ′) for δ′ from -18.566 s to -8.247 s. Rounding SWE's instant to the nearest minute gives the
    page's minute in 11 rows and one minute more in three (29 Feb Le, 27 Mar Le, 30 Mar Vi). The page's own model is
    test_ja1_p01_page_model's."""
    c = Checker("IR-JA JA1-P-01 the page against SWE")
    s = s_with()
    deltas, rounded = [], []
    for sign, minute, label, diff, rate in AM_MOON_ROWS:
        row = "%s %02d-%02d %02d:%02d" % ((sign,) + minute[1:])
        base = ist_jd(*minute)
        ev = K.order_stability(base, CHENNAI, s, 600000)
        wraps = [e["atMs"] for e in ev["events"] if e["kind"] == "wrap" and "Mo" in e["grahas"]]
        k = -round(diff * 1000)
        c.eq("%s: the Moon's wrap is the first ms in the sign" % row, wraps, [k])
        rc = Recompute(base, CHENNAI, s)
        c.eq("%s: the sign entered" % row, (astro.sign_index(rc.lon("Mo", k - 1)), astro.sign_index(rc.lon("Mo", k))),
             ((SIGN[sign] - 1) % 12, SIGN[sign]))
        c.close("%s: SWE's IST label" % row, ist_label_ms(rc.jd(k)), label_ms(label), 1.0)
        c.close("%s: the Moon's speed (°/d)" % row, rc.speed("Mo", k), rate, 5e-4)
        deltas.append(diff)
        rounded.append((row, (k >= 30000) - (k < -30000)))  # SWE's instant to the nearest minute, less the page's
    c.close("δ from (s)", max(deltas), 11.434, 5e-4)
    c.close("δ below (s)", min(d + 60.0 for d in deltas), 21.753, 5e-4)
    c.close("rounding fit: δ′ from (s)", max(d - 30.0 for d in deltas), -18.566, 5e-4)
    c.close("rounding fit: δ′ below (s)", min(d + 30.0 for d in deltas), -8.247, 5e-4)
    c.eq("rounding: one minute more in three rows, the page's minute in the other 11", [x for x in rounded if x[1]],
         [("Le 02-29 14:28", 1), ("Le 03-27 20:23", 1), ("Vi 03-30 09:15", 1)])
    c.done()


# IR-JA §9.1 JA1-P-01, "The page's model": the model's first ms in the new sign after the printed minute, for each of
# AM_MOON_ROWS in table order
AM_MOON_MODEL_MS = [46198, 20049, 12656, 18180, 35124, 42305, 8897, 2699, 11514, 4354, 45448, 20362, 57268, 54549]

# IR-JA §9.1 JA1-P-01, AM-SAT's Saturn rows [P]: the sign entered, the IST minute, SWE's first ms in the sign and the
# model's (both after the printed minute), λ_SWE − the boundary at k = 0 and k = 60 000 (″), −Δψ at the minute (″)
# and Saturn's speed (°/d)
AM_SAT_ROWS = [
    ("Vi", (1979, 11, 4, 1, 52), -2158766, 53936, (8.833, 9.078), 9.053, 0.0982),
    ("Le", (1980, 3, 15, 4, 23), 2679290, 28069, (8.846, 8.648), 8.753, -0.0792),
    ("Vi", (1980, 7, 27, 10, 10), -2437736, 44775, (9.629, 9.866), 9.806, 0.0948),
    ("Li", (1982, 10, 6, 7, 30), -3582462, 30921, (17.926, 18.227), 18.081, 0.1201),
]


def nutation_in_longitude(jd):
    """IR-JA §9.1 the page's model: Δψ, the true less the mean ayanāṃśa under the sidereal mode already applied
    (degrees)."""
    return (swe.get_ayanamsa_ex_ut(jd, swe.FLG_SWIEPH)[1]
            - swe.get_ayanamsa_ex_ut(jd, swe.FLG_SWIEPH | swe.FLG_NONUT)[1])


def first_ms_in_sign(sign_at, new, lo, hi):
    """IR-JA §9.1: the first grid instant in sign `new` by integer bisection, from lo (not in it) and hi (in it)."""
    assert sign_at(lo) != new and sign_at(hi) == new, (lo, hi, new)
    while hi - lo > 1:
        m = (lo + hi) // 2
        if sign_at(m) == new:
            hi = m
        else:
            lo = m
    return hi


def test_ja1_p01_page_model():
    """JA1-P-01's page model (IR-JA §9.1, §11 Q17): the longitude of AM-MOON and AM-SAT [P] is λ_SWE + Δψ, with
    Δψ = get_ayanamsa_ex_ut(t, FLG_SWIEPH) − get_ayanamsa_ex_ut(t, FLG_SWIEPH | FLG_NONUT), its sign
    floor(norm(·) / 30), and each printed time the model's first ms in the new sign, truncated to the minute.

    On the grid of each printed minute, integer bisection over ±600 000 ms gives the model's first ms in the new sign:
    - the 14 Moon rows: AM_MOON_MODEL_MS, all in [0, 60 000), so truncation gives every printed minute and rounding 8
      (those below 30 000). Δψ runs from −7.91″ (29 Feb) to −9.74″ (30 Mar); the Pisces ingress falls at
      20:05:02.699 IST.
    - AM-SAT's 4 Saturn rows: SWE's own first ms (bisection over ±4 h) is 36 to 60 min away, and in each printed minute
      λ_SWE − the boundary passes −Δψ (to 5e-4″, the table's three decimals). The model's ms are all in [0, 60 000);
      rounding gives the printed minute in 1 row. The Le (R) row's SWE instant is JA1-D-01's wrap at −5 840 710 on the
      bench grid. The rows need offsets 8.648″ to 8.846″ (Le R) and 9.629″ to 9.866″ (27 Jul), so no constant offset
      fits. Saturn's speed is read at SWE's first ms."""
    c = Checker("IR-JA JA1-P-01 the page's model")
    s = s_with()

    def model_first_ms(rc, p, new):
        return first_ms_in_sign(lambda k: astro.sign_index(rc.lon(p, k) + nutation_in_longitude(rc.jd(k))), new,
                                -600000, 600000)

    moon, dpsi = [], []
    for sign, minute, _, _, _ in AM_MOON_ROWS:
        rc = Recompute(ist_jd(*minute), CHENNAI, s)
        moon.append(model_first_ms(rc, "Mo", SIGN[sign]))
        dpsi.append(nutation_in_longitude(rc.jd(0)) * 3600.0)
        if sign == "Pi":
            c.close("Pi: the model's ingress at 20:05:02.699 IST", ist_label_ms(rc.jd(moon[-1])), label_ms("20:05:02.699"),
                    1.0)
    c.eq("the Moon rows: the model's first ms in the new sign", moon, AM_MOON_MODEL_MS)
    c.eq("the Moon rows: all in [0, 60 000), truncation gives every printed minute", all(0 <= k < 60000 for k in moon),
         True)
    c.eq("the Moon rows: rounding gives the printed minute in 8", sum(k < 30000 for k in moon), 8)
    c.close("Δψ on 29 Feb (″)", dpsi[0], -7.91, 5e-3)
    c.close("Δψ on 30 Mar (″)", dpsi[-1], -9.74, 5e-3)

    model, offsets = [], []
    for sign, minute, swe_exp, model_exp, (at0, at60), minus_dpsi, rate in AM_SAT_ROWS:
        row = "Sa %s %04d-%02d-%02d %02d:%02d" % ((sign,) + minute)
        rc = Recompute(ist_jd(*minute), CHENNAI, s)
        new = SIGN[sign]
        k = first_ms_in_sign(lambda k: astro.sign_index(rc.lon("Sa", k)), new, -14400000, 14400000)
        c.eq("%s: SWE's first ms in the sign" % row, k, swe_exp)
        c.close("%s: Saturn's speed (°/d)" % row, rc.speed("Sa", k), rate, 5e-5)
        model.append(model_first_ms(rc, "Sa", new))
        c.eq("%s: the model's first ms in the sign" % row, model[-1], model_exp)
        old = astro.sign_index(rc.lon("Sa", k - 1))
        c.eq("%s: the sign left is the next one, either way" % row, (new - old) % 12 in (1, 11), True)
        boundary = 30.0 * (new if (new - old) % 12 == 1 else old)  # the new sign's start, or its end (R)
        ends = [(rc.lon("Sa", x) - boundary) * 3600.0 for x in (0, 60000)]
        c.close("%s: λ_SWE − the boundary at the minute's start (″)" % row, ends[0], at0, 5e-4)
        c.close("%s: λ_SWE − the boundary at the minute's end (″)" % row, ends[1], at60, 5e-4)
        x = -nutation_in_longitude(rc.jd(0)) * 3600.0
        c.close("%s: −Δψ at the minute (″)" % row, x, minus_dpsi, 5e-4)
        c.eq("%s: −Δψ between the minute's two ends" % row, min(ends) < x < max(ends), True)
        offsets.append(sorted(ends))
        if sign == "Le":
            c.eq("%s: SWE's instant is JA1-D-01's wrap on the bench grid" % row,
                 round((rc.jd(0) - BENCH_T0) * 86400000.0) + k, -5840710)
    c.eq("the Saturn rows: all in [0, 60 000), truncation gives every printed minute", all(0 <= k < 60000 for k in model),
         True)
    c.eq("the Saturn rows: rounding gives the printed minute in 1", sum(k < 30000 for k in model), 1)
    c.eq("no constant offset fits the Saturn rows", max(lo for lo, _ in offsets) > min(hi for _, hi in offsets), True)
    gaps = [abs(m - r[2]) // 60000 for m, r in zip(model, AM_SAT_ROWS)]
    c.eq("the model is 36 to 60 min from SWE (whole minutes)", (min(gaps), max(gaps)), (36, 60))
    c.done()


def test_ja1_d03_reference_chart():
    """JA1-D-03: the reference chart, one event in ±2 h: the Moon passes Rāhu for AmK at +5 090 154 ms."""
    c = Checker("IR-JA JA1-D-03")
    c.eq("t0", ist_jd(1987, 8, 23, 4, 52), REF_T0)
    ev = K.order_stability(REF_T0, CHENNAI, s_with(), 7200000)
    c.eq("events", events_tuple(ev), [(5090154, "cross", ["Mo", "Ra"], [("Mo", 2, 1), ("Ra", 1, 2)], [], [])])
    c.close("IST label", ist_label_ms(ev["events"][0]["jdUt"]), label_ms("06:16:50.154"), 1.0)
    check_events_by_recompute(c, "D-03", ev, Recompute(REF_T0, CHENNAI, s_with()))
    c.done()


# IR-JA §9.1: (t0, geo, ΔT in days), computed on the seam with t0
JA1_D04 = (2509958.2172581367, (7.681086303441944, 58.075590913920365, 0.0), 0.0014899769251695374)
JA1_D05 = (2408052.061445854, (23.340446593025874, -20.376016252105416, 0.0), -4.0604364629588235e-05)
JA1_D05_APP_DT = -4.0408398322000116e-05  # IR-JA §9.0: the app's own ΔT at JA1-D-05's t0
JA1_D06 = (2481318.723652882, (52.477809074967794, 41.94721434816529, 0.0), 0.0009927964549781526)  # R0033


def check_every_ms_vector(c, label, t0, geo, s, k0, k1, working, tied, vacant, scans=()):
    """JA1-D-04, D-05 and D-06 (IR-JA §9.1, §9.0) at W = 7200 s, under the ΔT the caller pins. working lists each
    event as (k, the Moon's and Venus's keys at k - 1, at k, moves, ties started, ties ended).
    - The walk's events in [k0, k1] are the stated ones, field by field.
    - M recomputed through the chart's rule at every ms of [k0, k1] changes exactly there (IR-JA §9.0).
    - The keys at k - 1 and k are the stated arcseconds; at each tie start the rank `tied` is shared and `vacant` is
      vacant.
    - Every event of the window is rebuilt from the chart's rule, and the window's events are arcsecond_changes'.
    - scans: (step, changes): a scan at that step from k0 finds exactly those changes.
    Returns the recomputation and the window's event instants."""
    ev = K.order_stability(t0, geo, s, 7200000)
    rc = Recompute(t0, geo, s)
    c.eq("%s events in [%d, %d]" % (label, k0, k1), events_tuple({"events": [
        e for e in ev["events"] if k0 <= e["atMs"] <= k1]}),
         [(k, "cross", ["Mo", "Ve"], moves, started, ended) for k, _, _, moves, started, ended in working])
    slots = [rc.slots(k) for k in range(k0, k1 + 1)]
    c.eq("%s: M at every ms changes exactly at the events" % label,
         [k0 + i for i in range(1, len(slots)) if slots[i] != slots[i - 1]], [w[0] for w in working])
    for k, before, after, _, started, _ in working:
        c.eq("%s keys of Mo, Ve at %d and %d" % (label, k - 1, k),
             [(rc.key("Mo", x), rc.key("Ve", x)) for x in (k - 1, k)], [before, after])
        if started:
            ranks = sorted(rc.slots(k).values())
            c.eq("%s %d: rank %d shared, rank %d vacant" % (label, k, tied, vacant),
                 (ranks.count(tied), vacant in ranks), (2, False))
    check_events_by_recompute(c, label, ev, rc)
    c.eq("%s: the window's events = arcsecond_changes" % label, [e["atMs"] for e in ev["events"]],
         arcsecond_changes(rc, rc.assignment, -7200000, 7200000))
    for step, found in scans:
        c.eq("%s: a scan at %d ms finds" % (label, step), scan(rc.assignment, k0, k1, step), found)
    return rc, [e["atMs"] for e in ev["events"]]


def test_ja1_d04_a_tie_of_292_ms():
    """JA1-D-04 (derived): 'eight', 'arcsecond', mean node, geocentric. As the Moon passes Venus, M at every ms of
    [+4 290 000, +4 310 000] changes four times: the Moon's key reaches Venus's (51512″; MK shared, PiK vacant); 292 ms
    later Venus's key steps to 51513″ and the tie ends; the Moon's key reaches 51513″; the Moon's key steps to 51514″. A
    1-s scan sees the first tie at no sample, so it finds neither of the first two events."""
    c = Checker("IR-JA JA1-D-04")
    working = [(4297371, (51511, 51512), (51512, 51512), [("Mo", 4, 3)], [["Mo", "Ve"]], []),
               (4297663, (51512, 51512), (51512, 51513), [("Mo", 3, 4)], [], [["Mo", "Ve"]]),
               (4299280, (51512, 51513), (51513, 51513), [("Mo", 4, 3)], [["Mo", "Ve"]], []),
               (4301188, (51513, 51513), (51514, 51513), [("Ve", 3, 4)], [], [["Mo", "Ve"]])]
    c.eq("the tie lasts 292 ms", working[1][0] - working[0][0], 292)
    t0, geo, dt = JA1_D04
    with delta_t(dt):
        check_every_ms_vector(c, "D-04", t0, geo, s_with(tie="arcsecond"), 4290000, 4310000, working, 3, 4,
                              scans=[(1000, [4299280, 4301188])])
    c.done()


def test_ja1_d05_a_re_tie_22_ms_after_the_end():
    """JA1-D-05 (derived): 'eight', 'arcsecond', the true node, topocentric. M at every ms of [-6 935 000, -6 915 000]
    changes four times: the Moon's key reaches Venus's (86796″; AmK shared, BK vacant); Venus's key steps to 86797″ and
    the tie ends; 22 ms later the Moon's key reaches 86797″; the Moon's key steps to 86798″.

    The vector holds only with its pinned ΔT, pyswisseph's model value. The app's own ΔT at t0 is 17 ms larger, and
    under it the four events fall at -6 928 493, -6 926 166, -6 926 152 and -6 923 811 (IR-JA §9.0, §9.1)."""
    c = Checker("IR-JA JA1-D-05")
    working = [(-6928467, (86795, 86796), (86796, 86796), [("Mo", 2, 1)], [["Mo", "Ve"]], []),
               (-6926149, (86796, 86796), (86796, 86797), [("Mo", 1, 2)], [], [["Mo", "Ve"]]),
               (-6926127, (86796, 86797), (86797, 86797), [("Mo", 2, 1)], [["Mo", "Ve"]], []),
               (-6923786, (86797, 86797), (86798, 86797), [("Ve", 1, 2)], [], [["Mo", "Ve"]])]
    c.eq("the re-tie 22 ms after the end", working[2][0] - working[1][0], 22)
    t0, geo, dt = JA1_D05
    s = s_with(tie="arcsecond", node="true", topo=True)
    c.eq("the pinned ΔT is pyswisseph's model value", swe.deltat(t0), dt)
    with delta_t(dt):
        check_every_ms_vector(c, "D-05", t0, geo, s, -6935000, -6915000, working, 1, 2)
    c.close("the app's own ΔT is 17 ms larger (ms)", (JA1_D05_APP_DT - dt) * 86400000.0, 17.0, 0.5)
    with delta_t(JA1_D05_APP_DT):
        ev = K.order_stability(t0, geo, s, 7200000)
    c.eq("under the app's own ΔT: the four events at other ms",
         [e["atMs"] for e in ev["events"] if -6935000 <= e["atMs"] <= -6915000],
         [-6928493, -6926166, -6926152, -6923811])
    c.done()


def test_ja1_d06_a_tie_of_76_ms():
    """JA1-D-06 (derived): cross-check case R0033 of `python -I oracle/gen_cases.py 500 cases.json --seed 4242`, t0
    2081-07-08 05:22:03.609 UTC, with its pinned ΔT; 'eight', 'arcsecond', mean node, topocentric. At -4 150 000 the
    order is Su, Ve, Mo, Me, Ra, Ma, Ju, Sa (slots 0 to 7). The Moon (14.94°/d) closes on Venus (1.14°/d) at 12°08′46″
    of their signs (43726″). Venus's key steps (bisected to the ms) to 43725″ at -4 185 990, then at -4 164 902,
    -4 143 813, -4 122 724, -4 101 635 and -4 080 546 (to 43730″), 21 088 or 21 089 ms apart: 1″ at 1.1380°/d takes
    21.09 s. The Moon's key steps twelve times between -4 150 000 and -4 130 000, from -4 148 708 (to 43723″) to
    -4 131 034 (to 43734″), 1 606 or 1 607 ms apart. M at every ms of [-4 150 000, -4 130 000] changes four times (the
    keys in arcseconds):

      -4143889  04:12:59.720 UTC  Mo 43725 -> 43726, Ve 43726: a tie (Mo 2 -> 1; AmK shared, BK vacant)
      -4143813  04:12:59.796 UTC  Ve 43726 -> 43727, 76 ms later: the tie ends (Mo 1 -> 2)
      -4142282  04:13:01.327 UTC  Mo 43726 -> 43727: a tie again (Mo 2 -> 1)
      -4140675  04:13:02.934 UTC  Mo 43727 -> 43728: the Moon passes, the tie ends (Ve 1 -> 2)

    The first tie starts and ends between two samples of a 0.5-s or 1-s scan, whose maps are equal there, so such a
    scan finds only the last two changes. These four are the window's only events."""
    c = Checker("IR-JA JA1-D-06")
    working = [(-4143889, (43725, 43726), (43726, 43726), [("Mo", 2, 1)], [["Mo", "Ve"]], []),
               (-4143813, (43726, 43726), (43726, 43727), [("Mo", 1, 2)], [], [["Mo", "Ve"]]),
               (-4142282, (43726, 43727), (43727, 43727), [("Mo", 2, 1)], [["Mo", "Ve"]], []),
               (-4140675, (43727, 43727), (43728, 43727), [("Ve", 1, 2)], [], [["Mo", "Ve"]])]
    c.eq("the tie lasts 76 ms; 12°08′46″ is 43726″", (working[1][0] - working[0][0], (12 * 60 + 8) * 60 + 46),
         (76, 43726))
    t0, geo, dt = JA1_D06
    s = s_with(topo=True, tie="arcsecond")
    last_two = [-4142282, -4140675]
    with delta_t(dt):
        rc, events = check_every_ms_vector(c, "D-06", t0, geo, s, -4150000, -4130000, working, 1, 2,
                                           scans=[(500, last_two), (1000, last_two)])
        c.eq("the window's only events", events, [w[0] for w in working])
        slots = rc.slots(-4150000)
        c.eq("the order at -4 150 000, slots 0 to 7", (rc.order(-4150000), sorted(slots.values())),
             (["Su", "Ve", "Mo", "Me", "Ra", "Ma", "Ju", "Sa"], list(range(8))))
        c.close("the Moon's speed (°/d)", rc.speed("Mo", working[0][0]), 14.94, 5e-3)
        c.close("Venus's speed (°/d)", rc.speed("Ve", working[0][0]), 1.14, 5e-3)
        venus = scan(lambda k: rc.key("Ve", k), -4200000, -4070000, 1000)
        c.eq("Venus's key steps", venus, [-4185990, -4164902, -4143813, -4122724, -4101635, -4080546])
        c.eq("Venus's keys either side of each step", [(rc.key("Ve", k - 1), rc.key("Ve", k)) for k in venus],
             [(43724 + i, 43725 + i) for i in range(6)])
        c.eq("Venus's steps 21 088 or 21 089 ms apart", {b - a for a, b in zip(venus, venus[1:])}, {21088, 21089})
        c.close("Venus's speed (°/d)", rc.speed("Ve", venus[2]), 1.1380, 5e-5)
        c.close("1″ at Venus's speed (s)", 24.0 / rc.speed("Ve", venus[2]), 21.09, 5e-3)
        moon = scan(lambda k: rc.key("Mo", k), -4150000, -4130000, 1000)
        c.eq("the Moon's twelve key steps, first and last", (len(moon), moon[0], moon[-1]), (12, -4148708, -4131034))
        c.eq("the Moon's keys either side of each step", [(rc.key("Mo", k - 1), rc.key("Mo", k)) for k in moon],
             [(43722 + i, 43723 + i) for i in range(12)])
        c.eq("the Moon's steps 1 606 or 1 607 ms apart", {b - a for a, b in zip(moon, moon[1:])}, {1606, 1607})
        labels = [(0, "05:22:03.609"), (-4143889, "04:12:59.720"), (-4143813, "04:12:59.796"),
                  (-4142282, "04:13:01.327"), (-4140675, "04:13:02.934")]
        for k, text in labels:
            c.close("UTC label %s" % text, utc_label_ms(rc.jd(k)), label_ms(text), 1.0)
    c.eq("t0's UTC date", swe.jdut1_to_utc(t0, swe.GREG_CAL)[:3], (2081, 7, 8))
    c.done()


def test_ja1_completeness_on_the_vector_charts():
    """IR-JA §10 item 1 completeness, on the vector charts: the walk's events are exactly the changes of the chart's
    assignment that changes_of finds (a 1-s scan, under 'arcsecond' with the pair searches of arcsecond_changes)."""
    c = Checker("IR-JA JA1 completeness")
    cases = [(BENCH_T0, 7200000), (P01_T0, 7200000), (REF_T0, 7200000)]
    for t0, w in cases:
        for tie in ("full", "arcsecond"):
            s = s_with(tie=tie)
            rc = Recompute(t0, CHENNAI, s)
            got = [e["atMs"] for e in K.order_stability(t0, CHENNAI, s, w)["events"]]
            c.eq("%.6f %s" % (t0, tie), got, changes_of(rc, rc.assignment, -w, w, 1000))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# JA2 vectors (IR-JA §9.2)
# ---------------------------------------------------------------------------------------------------------------------


def close_intervals(c, label, got, exp, tol=TOL):
    c.eq("%s: interval count" % label, len(got), len(exp))
    for i, (g_, e_) in enumerate(zip(got, exp)):
        c.close("%s[%d] lo" % (label, i), g_[0], e_[0], tol)
        c.close("%s[%d] hi" % (label, i), g_[1], e_[1], tol)


def test_ja2_p01():
    """JA2-P-01: JA1-P-01's chart at U = 600 s: the Moon's range cut by its wrap (the published ingress lies inside
    the window [P]); retrograde Saturn's ends decrease."""
    c = Checker("IR-JA JA2-P-01")
    r = K.advancement_range(P01_T0, CHENNAI, s_with(), 600000)
    by = r["byPlanet"]
    c.eq("uncertaintySec", r["uncertaintySec"], 600)
    c.eq("participants, CANON order", list(by), K.CANON)
    c.eq("Moon (bit for bit)", by["Mo"], {
        "intervals": [[1.4451143215410411e-07, 0.05495602887833684], [29.843173653443216, 29.99999997409418]],
        "ends": [29.843173653443216, 0.05495602887833684], "wraps": True})
    c.eq("Saturn (bit for bit)", by["Sa"], {"intervals": [[29.87118487144346, 29.872283814777262]],
                                            "ends": [29.872283814777262, 29.87118487144346], "wraps": False})
    for p in ("Su", "Ma", "Me", "Ju", "Ve", "Ra"):
        c.eq("%s one interval, no wrap" % p, (len(by[p]["intervals"]), by[p]["wraps"]), (1, False))
    published = ist_jd(1980, 3, 16, 20, 5)
    c.eq("[P] AM-MOON 20:05 inside ±10 min", abs(published - P01_T0) * 86400.0 < 600.0, True)
    c.done()


def test_ja2_d01_bench_chart():
    """JA2-D-01: the bench chart at U = 300 s (bench line 23) and U = 21 600 s (Saturn's wrap at -5 840 710)."""
    c = Checker("IR-JA JA2-D-01")
    s = s_with()
    by = K.advancement_range(BENCH_T0, CHENNAI, s, 300000)["byPlanet"]
    for p in K.CANON:
        c.eq("300 s: %s one interval, no wrap" % p, (len(by[p]["intervals"]), by[p]["wraps"]), (1, False))
    close_intervals(c, "300 s Mo", by["Mo"]["intervals"], [[6.41692769, 6.520731301]])
    close_intervals(c, "300 s Sa", by["Sa"]["intervals"], [[29.994368329, 29.994918584]])
    close_intervals(c, "300 s Sa ends (decreasing)", [by["Sa"]["ends"]], [[29.994918584, 29.994368329]])
    by = K.advancement_range(BENCH_T0, CHENNAI, s, 21600000)["byPlanet"]
    c.eq("21600 s: Saturn (bit for bit)", by["Sa"], {
        "intervals": [[6.633911198150599e-10, 0.014453632126816274], [29.97483553660274, 29.999999999740936]],
        "ends": [0.014453632126816274, 29.97483553660274], "wraps": True})
    g = K._Grid(BENCH_T0, CHENNAI, s)
    c.eq("21600 s: Saturn's cut is JA1-D-01's wrap", (g.adv("Sa", -5840711), g.adv("Sa", -5840710)),
         (by["Sa"]["intervals"][0][0], by["Sa"]["intervals"][1][1]))
    close_intervals(c, "21600 s Mo", by["Mo"]["intervals"], [[2.74166435, 10.214903911]])
    close_intervals(c, "21600 s Ra", by["Ra"]["intervals"], [[25.590283622, 25.616779638]])
    c.done()


def test_ja2_d02_reference_chart():
    """JA2-D-02: the reference chart at U = 300 s: one interval each, no wrap (Jupiter retrograde)."""
    c = Checker("IR-JA JA2-D-02")
    by = K.advancement_range(REF_T0, CHENNAI, s_with(), 300000)["byPlanet"]
    table = {"Su": [5.637540147, 5.644232994], "Mo": [18.839602844, 18.922212362], "Ma": [6.406433217, 6.410851124],
             "Me": [8.415283378, 8.428833717], "Ju": [6.03032529, 6.030397647], "Ve": [5.556026432, 5.564625624],
             "Sa": [20.859745891, 20.859786208], "Ra": [19.578527897, 19.578895897]}
    for p, iv in table.items():
        close_intervals(c, p, by[p]["intervals"], [iv])
        c.eq("%s no wrap" % p, by[p]["wraps"], False)
    c.eq("Jupiter retrograde: ends decrease", by["Ju"]["ends"][0] > by["Ju"]["ends"][1], True)
    c.done()


# Cross-check case R0163 of `python -I oracle/gen_cases.py 500 cases.json --seed 4242` (IR-JA §9.2 JA2-D-03): the
# defaults, UTC offset 0, its pinned ΔT (days); Mercury stations inside JA2's ±6 h and inside the dump's JA4 day
R0163 = {"id": "R0163", "jd_ut": 2465649.8735357085, "lat": 56.52435802991505, "lon": -0.7709408978145973, "alt": 0.0,
         "tz_offset_hours": 0.0, "delta_t": 0.000837406315828946}
R0163_GEO = (R0163["lat"], R0163["lon"], 0.0)


def test_ja2_d03_mercury_station():
    """JA2-D-03 (derived): R0163 at U = 21 600 s, on the seam with t0. §1's samples put Mercury's speed <= 0 at
    -600 000 and > 0 at 0, and §1's integer bisection gives k_s = -495 215. Mercury (in Cn all window) has the interval
    [adv(k_s + 1), 12.660781734588]: its lower end is the bracket's value, compared with == (IR-JA §10 item 4).

    Only == enforces §1's bracket here. A dense 1-ms scan over k_s ± 30 s reaches 12.65695024244448, on another tooth
    of SE's sawtooth (IR-JA §3.3): 4.1e-10° lower, inside the cross-check's 1e-9 tolerance."""
    c = Checker("IR-JA JA2-D-03")
    t0, u, ks = R0163["jd_ut"], 21600000, -495215
    with delta_t(R0163["delta_t"]):
        s = s_with()
        rc = Recompute(t0, R0163_GEO, s)
        c.eq("§1's samples: Mercury's speed <= 0 at -600 000, > 0 at 0",
             (rc.speed("Me", -600000) <= 0, rc.speed("Me", 0) > 0), (True, True))
        c.eq("k_s by §1's bisection", station_brackets(lambda k: rc.speed("Me", k), -u, u), [ks])
        c.eq("adv(k_s), adv(k_s + 1) (bit for bit)", (rc.adv("Me", ks), rc.adv("Me", ks + 1)),
             (12.656950242858287, 12.656950242856553))
        c.close("speed at k_s (°/d)", rc.speed("Me", ks), -7.5e-9, 5e-11)
        c.close("speed at k_s + 1 (°/d)", rc.speed("Me", ks + 1), 1.4e-8, 5e-10)
        me = K.advancement_range(t0, R0163_GEO, s, u)["byPlanet"]["Me"]
        c.eq("Mercury (bit for bit)", me, {"intervals": [[12.656950242856553, 12.660781734588]],
                                           "ends": [12.660426997389948, 12.660781734588], "wraps": False})
        c.eq("Mercury in Cn", astro.sign_index(rc.lon("Me", 0)), SIGN["Cn"])
        c.eq("the walk's station bracket", K._Walk(K._Grid(t0, R0163_GEO, s), -u, u).stations["Me"], [ks])
        ivs, _, _ = recomputed_intervals(rc, "Me", u)
        c.eq("IR-JA §10 item 1's recomputation (bit for bit)", me["intervals"], ivs)
        c.eq("its lower end is the bracket's adv(k_s + 1)", ivs[0][0], rc.adv("Me", ks + 1))
        dense = min(rc.adv("Me", k) for k in range(ks - 30000, ks + 30001))
        c.eq("for comparison: the dense 1-ms scan's minimum (bit for bit)", dense, 12.65695024244448)
        c.close("for comparison: 4.1e-10° below the bracket", me["intervals"][0][0] - dense, 4.1e-10, 5e-12)
        c.eq("inside the cross-check's 1e-9: only == tells the two apart", me["intervals"][0][0] - dense < TOL, True)
    c.done()


CHENNAI_6M = (13.0878, 80.2785, 6.0)  # IR-JA §9.2 JA2-D-04, §9.4 JA4-D-05: Chennai at an elevation of 6 m


def test_ja2_d04_true_node_station_topocentric():
    """JA2-D-04 (derived): Chennai at 6 m, t0 = 2451606.32 (2000-03-02 19:40:47.694 UTC), the true node, topocentric,
    the other defaults; pyswisseph's ΔT is the app's here. U = 21 600 s. On §1's samples Rāhu's geocentric speed is
    > 0 at -600 000 and <= 0 at 0, and §1's bisection gives k_s = -39 267. Rāhu's interval's lower end is the bracket's
    adv(k_s + 1), compared with ==, and the interval matches a 1-s scan of the window at 1e-9 (its minimum
    20.610634105617805 at -39 000, its maximum at +U).

    The rule it tests (IR-JA §1 Speeds, §11 Q23): with Rāhu's FLG_TOPOCTR speed the samples bracket a sign change at
    (-8 576 597, -8 576 596), 2.4 h before the turn, where his advancement is 20.61075803451915, 0.446″ above the scan's
    minimum. With k = 0 a critical instant (IR-JA §3.2, §11 Q24) that reading's lower end is adv(0), 2.65e-9° above the
    scan's minimum: still beyond 1e-9. His longitude is the same under both calls."""
    c = Checker("IR-JA JA2-D-04")
    t0, u, ks = 2451606.32, 21600000, -39267
    c.eq("pyswisseph's ΔT is the app's", swe.deltat(t0), 0.0007393339365166457)
    c.close("t0's UTC label", utc_label_ms(t0), label_ms("19:40:47.694"), 1.0)
    s = s_with(node="true", topo=True)
    rc = Recompute(t0, CHENNAI_6M, s)
    c.eq("§1's samples: Rāhu's geocentric speed > 0 at -600 000, <= 0 at 0",
         (rc.speed("Ra", -600000) > 0, rc.speed("Ra", 0) <= 0), (True, True))
    c.eq("k_s by §1's bisection", station_brackets(lambda k: rc.speed("Ra", k), -u, u), [ks])
    c.eq("adv(k_s), adv(k_s + 1) (bit for bit)", (rc.adv("Ra", ks), rc.adv("Ra", ks + 1)),
         (20.61063410561779, 20.610634105617734))
    c.close("geocentric speed at k_s (°/d)", rc.speed("Ra", ks), 2.6e-10, 5e-12)
    c.close("geocentric speed at k_s + 1 (°/d)", rc.speed("Ra", ks + 1), -3.6e-10, 5e-12)
    geocentric = dict(s, **{"core.positions.topocentric": False})
    c.eq("Rāhu's longitude: the FLG_TOPOCTR call's is the geocentric call's",
         [rc.lon("Ra", k) for k in (-u, ks, 0, u)], [position(rc.jd(k), "Ra", CHENNAI_6M, geocentric)
                                                    for k in (-u, ks, 0, u)])
    ra = K.advancement_range(t0, CHENNAI_6M, s, u)["byPlanet"]["Ra"]
    c.eq("Rāhu (bit for bit)", ra, {"intervals": [[20.610634105617734, 20.611462224560725]],
                                    "ends": [20.61141012285752, 20.611462224560725], "wraps": False})
    c.eq("adv(0) (bit for bit)", rc.adv("Ra", 0), 20.610634108270105)
    c.eq("the walk's station bracket", K._Walk(K._Grid(t0, CHENNAI_6M, s), -u, u).stations["Ra"], [ks])
    scan1 = [(rc.adv("Ra", k), k) for k in range(-u, u + 1, 1000)]
    c.eq("the 1-s scan: its minimum (bit for bit) and where, and where its maximum is",
         (min(scan1), max(scan1)[1]), ((20.610634105617805, -39000), u))
    close_intervals(c, "the interval against the 1-s scan", ra["intervals"], [[min(scan1)[0], max(scan1)[0]]])
    ivs, exact, _ = recomputed_intervals(rc, "Ra", u)
    compare_intervals(c, "IR-JA §10 item 1's recomputation", ra["intervals"], ivs, exact)
    topo = station_brackets(lambda k: rc.chart_speed("Ra", k), -u, u)
    c.eq("with the FLG_TOPOCTR speed: the bracket", topo, [-8576597])
    c.close("... 2.4 h before the turn (h)", (ks - topo[0]) / 3600000.0, 2.4, 0.05)
    wrong = min(rc.adv("Ra", topo[0]), rc.adv("Ra", topo[0] + 1))
    c.eq("... its value (bit for bit)", wrong, 20.61075803451915)
    c.close("... 0.446″ above the scan's minimum (″)", (wrong - min(scan1)[0]) * 3600.0, 0.446, 5e-4)
    lower = min(wrong, rc.adv("Ra", 0), ra["ends"][0], ra["ends"][1])
    c.eq("... with k = 0 a critical instant, that reading's lower end is adv(0)", lower, rc.adv("Ra", 0))
    c.close("... 2.65e-9° above the scan's minimum, beyond 1e-9", lower - min(scan1)[0], 2.65e-9, 5e-12)
    c.done()


def test_ja2_d05_the_chart_instant_on_another_tooth():
    """JA2-D-05 (derived): R0163's place and pinned ΔT, with the chart's instant t1 = jd(-495 329) on R0163's grid
    (2038-08-14 08:49:38.156 UTC); the defaults. The chart's Mercury advancement adv(0) = 12.65695024244448 (speed
    -1.5e-7°/d) is JA2-D-03's dense minimum. The station bracket on t1's grid is (114, 115) for every U below but 10 s,
    where it is (110, 111). For each U Mercury's interval's lower end is adv(0), compared with == (IR-JA §3.2's
    critical instant k = 0, §11 Q24). Without k = 0 the lower end would be the table's value: the chart's own
    advancement would lie 1.4e-10° to 4.2e-10° below every interval."""
    c = Checker("IR-JA JA2-D-05")
    t1 = 2465649.867802734
    table = [(1, 114, 12.656950242930094, 12.656950242580976), (10, 110, 12.65695024376042, 12.656950242863246),
             (60, 114, 12.656950271057283, 12.656950242856553), (600, 114, 12.656953060773347, 12.656950242856553),
             (3600, 114, 12.657051721941073, 12.656950242856553)]
    c.eq("t1 is jd(-495 329) on R0163's grid", R0163["jd_ut"] + -495329 / 86400000, t1)
    with delta_t(R0163["delta_t"]):
        c.close("t1's UTC label", utc_label_ms(t1), label_ms("08:49:38.156"), 1.0)
        s = s_with()
        rc = Recompute(t1, R0163_GEO, s)
        a0 = rc.adv("Me", 0)
        c.eq("adv(0) is JA2-D-03's dense minimum (bit for bit)", a0, 12.65695024244448)
        c.close("the speed at 0 (°/d)", rc.speed("Me", 0), -1.5e-7, 5e-9)
        gaps = []
        for sec, ks, hi, without in table:
            u = 1000 * sec
            c.eq("U = %d s: the station bracket" % sec, station_brackets(lambda k: rc.speed("Me", k), -u, u), [ks])
            me = K.advancement_range(t1, R0163_GEO, s, u)["byPlanet"]["Me"]
            c.eq("U = %d s: Mercury (bit for bit), lo = adv(0)" % sec, (me["intervals"], me["wraps"]),
                 ([[a0, hi]], False))
            c.eq("U = %d s: without k = 0 the lower end would be (bit for bit)" % sec,
                 min(rc.adv("Me", k) for k in (-u, u, ks, ks + 1)), without)
            gaps.append(without - a0)
        c.close("without k = 0, adv(0) lies at least 1.4e-10° below", min(gaps), 1.4e-10, 5e-12)
        c.close("... and at most 4.2e-10° below", max(gaps), 4.2e-10, 5e-12)
    c.done()


def test_ja2_d06_true_node_reversal():
    """JA2-D-06 (derived): t0 = 2451562.218 (2000-01-18 17:13:54.859 UTC), the true node, geocentric, the other
    defaults; pyswisseph's ΔT is the app's here. U = 620 s: the samples are -620 000, -20 000, 580 000 and 620 000, and
    Rāhu's speed is negative at each (about -0.011°/d). It is positive only from 599 666 to 616 945, inside the step
    (580 000, 620 000), so §1 finds no bracket (IR-JA §2.3's bounded exception). At 608 306 his advancement drops by
    2.0582190600748618e-05°: SE's true node jumps against its motion. Rāhu's interval is the window's ends, and the
    grid's maximum, 20.155030750672594 at 608 305, lies 1.91e-5° above hi: the accepted exception of IR-JA §3.4.

    Working: the speed at every ms of [580 000, 620 000] and at 1-s steps elsewhere; the advancement at every ms of
    [580 000, 620 000], where the maximum lies, since outside it the speed is negative and the advancement rises."""
    c = Checker("IR-JA JA2-D-06")
    t0, u = 2451562.218, 620000
    c.eq("pyswisseph's ΔT is the app's", swe.deltat(t0), 0.0007389246822813975)
    c.close("t0's UTC label", utc_label_ms(t0), label_ms("17:13:54.859"), 1.0)
    s = s_with(node="true")
    rc = Recompute(t0, CHENNAI, s)
    samples = list(range(-u, u, 600000)) + [u]
    c.eq("§1's samples", samples, [-620000, -20000, 580000, 620000])
    for k in samples:
        c.close("Rāhu's speed at %d (°/d)" % k, rc.speed("Ra", k), -0.011, 5e-4)
    dense = range(580000, 620001)
    c.eq("positive only from 599 666 to 616 945",
         ([k for k in dense if rc.speed("Ra", k) > 0], [k for k in range(-u, 580000, 1000) if rc.speed("Ra", k) > 0]),
         (list(range(599666, 616946)), []))
    c.eq("no station bracket", station_brackets(lambda k: rc.speed("Ra", k), -u, u), [])
    c.eq("the drop at 608 306 (bit for bit)", rc.adv("Ra", 608305) - rc.adv("Ra", 608306), 2.0582190600748618e-05)
    ra = K.advancement_range(t0, CHENNAI, s, u)["byPlanet"]["Ra"]
    c.eq("Rāhu (bit for bit): the window's ends", (ra["intervals"], ra["ends"], ra["wraps"]),
         ([[20.15487364855251, 20.15501163636391]], [20.15487364855251, 20.15501163636391], False))
    top = max((rc.adv("Ra", k), k) for k in dense)
    c.eq("the grid's maximum (bit for bit) and where", top, (20.155030750672594, 608305))
    c.close("... 1.91e-5° above hi", top[0] - ra["intervals"][0][1], 1.91e-5, 5e-8)
    c.done()


def test_ja2_by_recompute_and_edges():
    """PORT §5.3 JA2: the ends equal recomputations at ±U; each interval set equals the extremes of recomputations at
    1-s steps and at every cut ± 1 ms, merged by IR-JA §3.2's rule (recomputed_intervals; these windows hold no
    station, so every extreme is compared exactly); U = 0 gives [[a, a]]; the seven-graha schemes have no Rāhu entry."""
    c = Checker("IR-JA JA2 recompute")
    for t0, u in ((P01_T0, 600000), (BENCH_T0, 21600000), (REF_T0, 300000)):
        s = s_with()
        rc = Recompute(t0, CHENNAI, s)
        by = K.advancement_range(t0, CHENNAI, s, u)["byPlanet"]
        for p, v in by.items():
            ivs, _, cuts = recomputed_intervals(rc, p, u)
            c.eq("%.6f %s ends" % (t0, p), v["ends"], [rc.adv(p, -u), rc.adv(p, u)])
            c.eq("%.6f %s: no station in the window (so every extreme is exact)" % (t0, p),
                 station_brackets(lambda k, p=p: rc.speed(p, k), -u, u), [])
            c.eq("%.6f %s intervals" % (t0, p), v["intervals"], ivs)
            c.eq("%.6f %s wraps" % (t0, p), v["wraps"], len(cuts) > 0)
    g = K._Grid(BENCH_T0, CHENNAI, s_with())
    zero = K.advancement_range(BENCH_T0, CHENNAI, s_with(), 0)
    c.eq("U = 0", zero, {"uncertaintySec": 0, "byPlanet": {
        p: {"intervals": [[g.adv(p, 0), g.adv(p, 0)]], "ends": [g.adv(p, 0), g.adv(p, 0)], "wraps": False}
        for p in K.CANON}})
    for scheme in ("sevenNoPitri", "sevenMatruPutraSame"):
        c.eq("%s: no Ra entry" % scheme,
             list(K.advancement_range(BENCH_T0, CHENNAI, s_with(scheme=scheme), 300000)["byPlanet"]), astro.SEVEN)
    c.eq("merge rule", K.merge_intervals([[29.0, 30.0], [0.0, 1.0], [0.5, 2.0], [2.0, 3.0]]), [[0.0, 3.0], [29.0, 30.0]])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# JA3 vectors (IR-JA §9.3)
# ---------------------------------------------------------------------------------------------------------------------


def dms_lon(text):
    """'9Sg36' -> 249.6 (degrees, sign abbreviation, minutes)."""
    m = re.fullmatch(r"(\d+)([A-Z][a-z])(\d+)", text)
    return SIGN[m.group(2)] * 30 + int(m.group(1)) + int(m.group(3)) / 60.0


def flat(assignments):
    return [(a["karaka"], a["planet"]) for a in assignments]


P01_LONS = {p: dms_lon(x) for p, x in (("Su", "9Sg36"), ("Mo", "15Le29"), ("Ma", "13Ar40"), ("Me", "21Sc00"),
                                       ("Ju", "2Aq06"), ("Ve", "17Sg42"), ("Sa", "9Sc41"), ("Ra", "14Ge30"))}
P01_ASSIGN = {
    "eight": [("AK", "Me"), ("AmK", "Ve"), ("BK", "Ra"), ("MK", "Mo"), ("PiK", "Ma"), ("PK", "Sa"), ("GK", "Su"),
              ("DK", "Ju")],
    "sevenNoPitri": [("AK", "Me"), ("AmK", "Ve"), ("BK", "Mo"), ("MK", "Ma"), ("PK", "Sa"), ("GK", "Su"), ("DK", "Ju")],
    "sevenMatruPutraSame": [("AK", "Me"), ("AmK", "Ve"), ("BK", "Mo"), ("MK/PK", "Ma"), ("PiK", "Sa"), ("GK", "Su"),
                            ("DK", "Ju")],
}
# CK-03 gives advancements only: each graha is placed at that advancement in Aries (Rāhu at 30 - adv)
P02_ADV = {"Ra": (28, 17), "Me": (25, 18), "Mo": (20, 28), "Ve": (17, 21), "Ma": (13, 51), "Su": (12, 47),
           "Ju": (5, 40), "Sa": (2, 28)}
P02_LONS = {p: (30.0 - (d + m / 60.0) if p == "Ra" else d + m / 60.0) for p, (d, m) in P02_ADV.items()}
P02_ASSIGN = {
    "eight": [("AK", "Ra"), ("AmK", "Me"), ("BK", "Mo"), ("MK", "Ve"), ("PiK", "Ma"), ("PK", "Su"), ("GK", "Ju"),
              ("DK", "Sa")],
    "sevenNoPitri": [("AK", "Me"), ("AmK", "Mo"), ("BK", "Ve"), ("MK", "Ma"), ("PK", "Su"), ("GK", "Ju"), ("DK", "Sa")],
    "sevenMatruPutraSame": [("AK", "Me"), ("AmK", "Mo"), ("BK", "Ve"), ("MK/PK", "Ma"), ("PiK", "Su"), ("GK", "Ju"),
                            ("DK", "Sa")],
}
D01_LONS = {"Su": 25.5, "Mo": 200.0, "Ma": 10.0, "Me": 52.0, "Ju": 130.25, "Ve": 115.5, "Sa": 245.0, "Ra": 345.0}
D01_ASSIGN = {
    "eight": [("AK", "Su"), ("AK", "Ve"), ("AmK", None), ("BK", "Me"), ("MK", "Mo"), ("PiK", "Ra"), ("PK", "Ju"),
              ("GK", "Ma"), ("DK", "Sa")],
    "sevenNoPitri": [("AK", "Su"), ("AK", "Ve"), ("AmK", None), ("BK", "Me"), ("MK", "Mo"), ("PK", "Ju"), ("GK", "Ma"),
                     ("DK", "Sa")],
    "sevenMatruPutraSame": [("AK", "Su"), ("AK", "Ve"), ("AmK", None), ("BK", "Me"), ("MK/PK", "Mo"), ("PiK", "Ju"),
                            ("GK", "Ma"), ("DK", "Sa")],
}
D02_LONS = {"Su": 10.5, "Mo": 40.5, "Ma": 75.0, "Me": 100.0, "Ju": 130.25, "Ve": 200.1, "Sa": 250.0, "Ra": 330.0}
D02_ASSIGN = {
    "eight": [("AK", "Ra"), ("AmK", "Ve"), ("BK", "Ma"), ("MK", "Su"), ("MK", "Mo"), ("PiK", None), ("PK", "Ju"),
              ("GK", "Me"), ("GK", "Sa"), ("DK", None)],
    "sevenNoPitri": [("AK", "Ve"), ("AmK", "Ma"), ("BK", "Su"), ("BK", "Mo"), ("MK", None), ("PK", "Ju"), ("GK", "Me"),
                     ("GK", "Sa"), ("DK", None)],
    "sevenMatruPutraSame": [("AK", "Ve"), ("AmK", "Ma"), ("BK", "Su"), ("BK", "Mo"), ("MK/PK", None), ("PiK", "Ju"),
                            ("GK", "Me"), ("GK", "Sa"), ("DK", None)],
}


def test_ja3_vectors():
    """JA3-P-01 (PVR §8.5 Ex. 11, CK-01) [P], JA3-P-02 (PVR Table 14, CK-03) [P], JA3-D-01 (KK-06's tie) and JA3-D-02
    (CK-04: two ties, Rāhu at 0°), under every configured scheme: the other two schemes in enum order."""
    c = Checker("IR-JA JA3 vectors")
    for vid, lons, exp in (("P-01", P01_LONS, P01_ASSIGN), ("P-02", P02_LONS, P02_ASSIGN),
                           ("D-01", D01_LONS, D01_ASSIGN), ("D-02", D02_LONS, D02_ASSIGN)):
        for configured in K.SCHEMES:
            alts = jaimini.karaka_alternates(lons, configured, "full")
            c.eq("%s %s: schemes" % (vid, configured), [a["scheme"] for a in alts],
                 [x for x in K.SCHEMES if x != configured])
            for a in alts:
                c.eq("%s %s: %s" % (vid, configured, a["scheme"]), flat(a["assignments"]), exp[a["scheme"]])
                for e in a["assignments"]:
                    if e["planet"] is None:
                        c.eq("%s vacant advancement" % vid, e["advancement"], None)
                    else:
                        c.eq("%s %s advancement" % (vid, e["planet"]), e["advancement"],
                             jaimini.karaka_advancement(e["planet"], lons[e["planet"]]))
    d01 = {a["scheme"]: a["assignments"] for a in jaimini.karaka_alternates(D01_LONS, "sevenNoPitri", "full")}
    c.eq("D-01 eight advancements", [e["advancement"] for e in d01["eight"]],
         [25.5, 25.5, None, 22.0, 20.0, 15.0, 10.25, 10.0, 5.0])
    d02 = {a["scheme"]: a["assignments"] for a in jaimini.karaka_alternates(D02_LONS, "sevenNoPitri", "full")}
    c.eq("D-02 eight: Rāhu at 0° advances 30", d02["eight"][0], {"karaka": "AK", "planet": "Ra", "advancement": 30.0})
    c.eq("P-01 configured sevenNoPitri: [eight, sevenMatruPutraSame]",
         [a["scheme"] for a in jaimini.karaka_alternates(P01_LONS, "sevenNoPitri")], ["eight", "sevenMatruPutraSame"])
    c.eq("P-02 configured sevenMatruPutraSame: [eight, sevenNoPitri]",
         [a["scheme"] for a in jaimini.karaka_alternates(P02_LONS, "sevenMatruPutraSame")], ["eight", "sevenNoPitri"])
    c.eq("D-01: the chart keeps KK-06's single warning",
         [w["data"]["karaka"] for w in jaimini.karaka_ties(D01_LONS, "eight", "full")], ["AK"])
    c.done()


def test_ja3_equals_a_full_recompute():
    """PORT §5.3 JA3: on seeded charts, both tie precisions and both node types, each alternate equals the chart's
    assignment with the scheme replaced (jaimini.chara_karakas), entry for entry, and the configured scheme's own
    assignment is the same rule."""
    c = Checker("IR-JA JA3 recompute")
    rnd = random.Random(20261211)
    for i in range(50):
        jd = rnd.uniform(2378500.0, 2597600.0)
        tie, node = rnd.choice(K.TIE_PRECISIONS), rnd.choice(("mean", "true"))
        configured = rnd.choice(K.SCHEMES)
        s = s_with(scheme=configured, tie=tie, node=node)
        lons = lons_at(jd, CHENNAI, s)
        alts = jaimini.karaka_alternates(lons, configured, tie)
        c.eq("chart %d: two alternates" % i, len(alts), 2)
        for a in alts + [{"scheme": configured, "assignments": jaimini.karaka_assignments(lons, configured, tie)}]:
            names = jaimini.KARAKA_NAMES[a["scheme"]]
            grouped = {n: [e["planet"] for e in a["assignments"] if e["karaka"] == n and e["planet"]] for n in names}
            c.eq("chart %d %s = chara_karakas" % (i, a["scheme"]), grouped,
                 jaimini.chara_karakas(lons, a["scheme"], tie))
            c.eq("chart %d %s: names in scheme order" % (i, a["scheme"]),
                 [n for n in names if any(e["karaka"] == n for e in a["assignments"])], names)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# JA4 vectors (IR-JA §9.4)
# ---------------------------------------------------------------------------------------------------------------------


def day_window(y, mo, d):
    """IR-JA §9.0: UT-3's window for Chennai on date D: D 00:00 IST and D+1 00:00 IST, as UT1 JDs."""
    return ist_jd(y, mo, d, 0, 0), ist_jd(*((datetime(y, mo, d) + timedelta(days=1)).timetuple()[:3]), 0, 0)


def parse_stretches(text):
    """'Ra [0, 18459290) 25.588627622–25.599949326; Sa [...] ...' -> [(planet, a, b, lo, hi)]."""
    out = []
    for part in text.split(";"):
        m = re.fullmatch(r"\s*(\w\w) \[(\d+), (\d+)\) `?([0-9.e-]+)`?–`?([0-9.e-]+)`?\s*", part)
        out.append((m.group(1), int(m.group(2)), int(m.group(3)), float(m.group(4)), float(m.group(5))))
    return out


def spec_stretch_table(heading):
    """The (indented) 'Stretches' table that follows `heading` in IR-JA §9.4: {rank: [(planet, a, b, lo, hi)]}."""
    with open(IR_JA, encoding="utf-8") as f:
        text = f.read()
    text = text[text.index(heading):]
    rows = []
    for ln in text[text.index("- Stretches:"):].splitlines()[1:]:
        ln = ln.strip()
        if ln.startswith("|"):
            rows.append([x.strip() for x in ln.strip("|").split("|")])
        elif rows:
            break
    return {rank: parse_stretches(cell) for rank, cell in rows[2:]}  # after the header and the rule


def check_day(c, label, day, table, karakamsha, digits_exact=()):
    """A JA4 record against a stretch table and kārakāṃśa runs; advancements at TOL unless printed in full."""
    for r in day["ranks"]:
        exp = table.get(r["karaka"])
        if exp is None:
            continue
        got = [(x["planet"], x["startMs"], x["endMs"]) for x in r["stretches"]]
        c.eq("%s %s stretches" % (label, r["karaka"]), got, [(p, a, b) for p, a, b, _, _ in exp])
        for x, (p, a, b, lo, hi) in zip(r["stretches"], exp):
            if x["advancement"] is None:
                continue
            for name, v, e in (("lo", x["advancement"]["lo"], lo), ("hi", x["advancement"]["hi"], hi)):
                if e in digits_exact:
                    c.eq("%s %s %s %s (bit for bit)" % (label, r["karaka"], p, name), v, e)
                else:
                    c.close("%s %s %s [%d, %d) %s" % (label, r["karaka"], p, a, b, name), v, e, TOL)
    c.eq("%s kārakāṃśa" % label, [(x["atmakaraka"], x["d9Sign"], x["startMs"], x["endMs"]) for x in day["karakamsha"]],
         karakamsha)


def change_instants(day):
    out = {x["startMs"] for r in day["ranks"] for x in r["stretches"]} | {x["startMs"] for x in day["karakamsha"]}
    return sorted(out - {0})


def check_day_by_recompute(c, label, day, U0, geo, s, step):
    """PORT §5.3 JA4's dual computation over [U0, U1): the holders and the kārakāṃśa of every stretch recomputed at its
    first and last grid instants and on both sides of each change; each range equals the extremes of recomputations at
    `step` ms and at the stretch's ends (no station on the tested days); the stretches tile the window; the changes are
    those changes_of finds (a scan at `step` ms; under 'arcsecond' at 1 s, with the pair searches)."""
    rc = Recompute(U0, geo, s)
    n = day["n"]
    names = jaimini.KARAKA_NAMES[s["jaimini.karaka.scheme"]]
    for r in day["ranks"]:
        ivs = sorted({(x["startMs"], x["endMs"]) for x in r["stretches"]})
        c.eq("%s %s tiles [0, n)" % (label, r["karaka"]),
             (ivs[0][0], ivs[-1][1], all(b == a2 for (_, b), (a2, _) in zip(ivs, ivs[1:]))), (0, n, True))
        slot = names.index(r["karaka"])
        for a, b in ivs:
            held = [x["planet"] for x in r["stretches"] if (x["startMs"], x["endMs"]) == (a, b)]
            for k in (a, b - 1):
                exp = [p for p in K.participants(s["jaimini.karaka.scheme"]) if rc.slots(k).get(p) == slot]
                c.eq("%s %s holders at %d" % (label, r["karaka"], k), [p for p in held if p], exp)
        for x in r["stretches"]:
            if x["planet"] is None:
                continue
            p, a, b = x["planet"], x["startMs"], x["endMs"]
            vals = [jaimini.karaka_advancement(p, rc.lons(k)[p]) for k in list(range(a, b - 1, step)) + [b - 1]]
            c.eq("%s %s %s [%d, %d) range" % (label, r["karaka"], p, a, b),
                 (x["advancement"]["lo"], x["advancement"]["hi"]), (min(vals), max(vals)))
    for x in day["karakamsha"]:
        for k in (x["startMs"], x["endMs"] - 1):
            c.eq("%s kārakāṃśa at %d" % (label, k), (x["atmakaraka"], x["d9Sign"]) in rc.karakamsha(k), True)
    c.eq("%s changes = changes_of" % label, change_instants(day), changes_of(rc, rc.day_state, 0, n - 1, step))
    c.eq("%s window and grid" % label, (day["window"]["start"] + n / 86400000 >= day["window"]["end"],
                                         day["window"]["start"] + (n - 1) / 86400000 < day["window"]["end"]),
         (True, True))


def no_station(c, label, U0, U1, geo, s):
    """IR-JA §9.0 completeness check: at 60-s samples no participant's speed and no pair's rate difference changes
    sign over the window."""
    rc_speeds = []
    k, n = 0, K.grid_length(U0, U1)
    astro.apply_sidereal_mode(astro.sky_settings({"core.ayanamsa.mode": s["core.ayanamsa.mode"]}))
    parts = K.participants(s["jaimini.karaka.scheme"])
    while k < n:
        jd = U0 + k / 86400000
        sp = {p: astro.body_position(jd, p, None, s["core.nodes.type"])["speedLon"] for p in parts}
        rc_speeds.append({p: (-v if p == "Ra" else v) for p, v in sp.items()})
        k += 60000
    for p in parts:
        c.eq("%s: no station of %s" % (label, p), len({r[p] > 0 for r in rc_speeds}), 1)
    for i, p in enumerate(parts):
        for q in parts[i + 1:]:
            c.eq("%s: no equal rate of %s, %s" % (label, p, q), len({r[p] - r[q] > 0 for r in rc_speeds}), 1)


def test_ja4_d01():
    """JA4-D-01: Chennai 1980-03-15 with an unknown time: Saturn's wrap moves every rank; under 'arcsecond' each Moon
    crossing is a 1.6-s tie with the next rank vacant."""
    c = Checker("IR-JA JA4-D-01")
    U0, U1 = day_window(1980, 3, 15)
    c.eq("window", (U0, U1), (2444313.270838745, 2444314.2708387175))
    no_station(c, "D-01", U0, U1, CHENNAI, s_with())
    day = K.karaka_day(U0, U1, CHENNAI, s_with())
    c.eq("header", (day["scheme"], day["window"], day["n"], day["epsMs"], day["source"]),
         ("eight", {"start": U0, "end": U1}, 86399998, 1, "jaimini-misc §6.1, §6.2; IR-JA §5"))
    c.eq("changes", change_instants(day), [18459290, 18614169, 40422954, 71329111, 81080120])
    for k, text in ((18459290, "05:07:39.291"), (18614169, "05:10:14.170"), (40422954, "11:13:42.955"),
                    (71329111, "19:48:49.113"), (81080120, "22:31:20.122")):
        c.close("IST label %s" % text, ist_label_ms(U0 + k / 86400000), label_ms(text), 1.0)
    check_day(c, "D-01", day, spec_stretch_table("**JA4-D-01"),
              [("Ra", SIGN["Ta"], 0, 18459290), ("Sa", SIGN["Sg"], 18459290, 86399998)],
              digits_exact=(29.99999999911367, 3.61524143954739e-11))
    check_day_by_recompute(c, "D-01 full", day, U0, CHENNAI, s_with(), 10000)
    arc = K.karaka_day(U0, U1, CHENNAI, s_with(tie="arcsecond"))
    ties = [("PK", ["Mo", "Ma"], 18612719, 18614327, "GK"), ("PiK", ["Mo", "Ju"], 40422930, 40424529, "PK"),
            ("MK", ["Mo", "Me"], 71327681, 71329271, "PiK"), ("BK", ["Mo", "Ve"], 81079296, 81080884, "MK")]
    c.eq("arcsecond: changes", change_instants(arc), sorted([18459290] + [k for t in ties for k in t[2:4]]))
    ranks = {r["karaka"]: r["stretches"] for r in arc["ranks"]}
    for rank, pair, a, b, vacant in ties:
        c.eq("arcsecond: %s tied holders over [%d, %d)" % (rank, a, b),
             [x["planet"] for x in ranks[rank] if (x["startMs"], x["endMs"]) == (a, b)], pair)
        c.eq("arcsecond: %s vacant over [%d, %d)" % (vacant, a, b),
             [(x["planet"], x["advancement"]) for x in ranks[vacant] if (x["startMs"], x["endMs"]) == (a, b)],
             [(None, None)])
    pk = {x["planet"]: x["advancement"] for x in ranks["PK"] if (x["startMs"], x["endMs"]) == (18612719, 18614327)}
    for p, lo, hi in (("Mo", 5.485555614, 5.485833259), ("Ma", 5.485805594, 5.485810862)):
        c.close("arcsecond: PK %s lo" % p, pk[p]["lo"], lo, TOL)
        c.close("arcsecond: PK %s hi" % p, pk[p]["hi"], hi, TOL)
    c.eq("arcsecond: the kārakāṃśa as under 'full'", arc["karakamsha"], day["karakamsha"])
    check_day_by_recompute(c, "D-01 arcsecond", arc, U0, CHENNAI, s_with(tie="arcsecond"), 1000)
    c.done()


def test_ja4_d02_golden_day():
    """JA4-D-02: Chennai 1980-03-16 (PORT §5.3 JA4's golden day): every rank changes hands, and the kārakāṃśa goes
    from Saturn's Sg to the Moon's Ge and back at the Moon's wrap (AM-MOON's 20:05 [P])."""
    c = Checker("IR-JA JA4-D-02")
    U0, U1 = day_window(1980, 3, 16)
    c.eq("window", (U0, U1), (2444314.2708387175, 2444315.27083869))
    no_station(c, "D-02", U0, U1, CHENNAI, s_with())
    day = K.karaka_day(U0, U1, CHENNAI, s_with())
    c.eq("n", day["n"], 86399998)
    c.eq("changes", change_instants(day), [47739730, 71564096, 72288615])
    c.close("[P] AM-MOON 20:05 IST: the wrap within 60 s (seconds)",
            (U0 + 72288615 / 86400000 - ist_jd(1980, 3, 16, 20, 5)) * 86400.0, 0.0, 60.0)
    for k, text in ((47739730, "13:15:39.731"), (71564096, "19:52:44.098"), (72288615, "20:04:48.617")):
        c.close("IST label %s" % text, ist_label_ms(U0 + k / 86400000), label_ms(text), 1.0)
    check_day(c, "D-02", day, spec_stretch_table("**JA4-D-02"),
              [("Sa", 8, 0, 71564096), ("Mo", SIGN["Ge"], 71564096, 72288615), ("Sa", 8, 72288615, 86399998)],
              digits_exact=(29.99999997409418, 1.4451143215410411e-07))
    c.eq("every rank changes hands", [len({(x["startMs"], x["endMs"]) for x in r["stretches"]}) > 1
                                      for r in day["ranks"]], [True] * 8)
    check_day_by_recompute(c, "D-02", day, U0, CHENNAI, s_with(), 10000)
    c.done()


def test_ja4_d03_reference_day():
    """JA4-D-03: Chennai 1987-08-23 with an unknown time: MK and PiK hold all day; the AK's navāṃśa changes twice
    (Cn 23°20′ and 26°40′) without a change of AK."""
    c = Checker("IR-JA JA4-D-03")
    U0, U1 = day_window(1987, 8, 23)
    c.eq("window", (U0, U1), (2447030.2708280645, 2447031.2708280482))
    no_station(c, "D-03", U0, U1, CHENNAI, s_with())
    day = K.karaka_day(U0, U1, CHENNAI, s_with())
    c.eq("n", day["n"], 86399999)
    c.eq("changes", change_instants(day), [22610153, 31893835, 42877365, 49827173, 50024811, 52035509, 73969161])
    for k, text in ((22610153, "06:16:50.153"), (31893835, "08:51:33.836"), (42877365, "11:54:37.366"),
                    (49827173, "13:50:27.174"), (50024811, "13:53:44.812"), (52035509, "14:27:15.510"),
                    (73969161, "20:32:49.162")):
        c.close("IST label %s" % text, ist_label_ms(U0 + k / 86400000), label_ms(text), 1.0)
    table = spec_stretch_table("**JA4-D-03")
    table["MK"] = [("Me", 0, 86399999, 8.025991612, 9.97139978)]
    table["PiK"] = [("Ma", 0, 86399999, 6.279640307, 6.915833265)]
    check_day(c, "D-03", day, table, [("Sa", SIGN["Cp"], 0, 31893835), ("Mo", SIGN["Cp"], 31893835, 49827173),
                                      ("Mo", SIGN["Aq"], 49827173, 73969161), ("Mo", SIGN["Pi"], 73969161, 86399999)])
    g = K._Grid(U0, CHENNAI, s_with())
    c.eq("the Moon in Cn enters its 8th and 9th navāṃśa (23°20′, 26°40′)",
         [(g.sign("Mo", k), V.part_index(V.split_longitude(g.lon("Mo", k))[1], 9))
          for k in (49827172, 49827173, 73969160, 73969161)], [(3, 6), (3, 7), (3, 7), (3, 8)])
    c.eq("JA1-D-03's event is the day's first change, 1 ms apart on the two grids",
         (REF_T0 + 5090154 / 86400000 - (U0 + 22610153 / 86400000)) * 86400000.0 < 1.0, True)
    check_day_by_recompute(c, "D-03", day, U0, CHENNAI, s_with(), 10000)
    c.done()


def test_ja4_d04_mercury_station():
    """JA4-D-04 (derived): R0163 on the dump's window (IR-JA §8, UT-12; UTC offset 0): U0 = 2465649.5, U1 = 2465650.5,
    n = 86 400 000. §1's samples of [0, n - 1] put Mercury's speed <= 0 at 31 200 000 and > 0 at 31 800 000, and §1's
    integer bisection gives k_s = 31 778 265 (IR-JA §3.3's bracket). Mercury is in Cn all day, and the lo of its
    stretch that contains k_s is the bracket's adv(k_s + 1), compared with == (IR-JA §10 item 4).

    For comparison only: a dense 1-ms scan over k_s ± 30 s reaches 12.65695024244485, 4.2e-10° lower. The bracket on
    t0's grid (JA2-D-03) lies on another tooth, about 5 ms later in time, and its value differs by 8.7e-12°."""
    c = Checker("IR-JA JA4-D-04")
    U0, U1 = K.case_window(R0163)
    n, ks = K.grid_length(U0, U1), 31778265
    c.eq("window and n", (U0, U1, n), (2465649.5, 2465650.5, 86400000))
    with delta_t(R0163["delta_t"]):
        s = s_with()
        rc = Recompute(U0, R0163_GEO, s)
        c.eq("§1's samples: Mercury's speed <= 0 at 31 200 000, > 0 at 31 800 000",
             (rc.speed("Me", 31200000) <= 0, rc.speed("Me", 31800000) > 0), (True, True))
        c.eq("k_s by §1's bisection", station_brackets(lambda k: rc.speed("Me", k), 0, n - 1), [ks])
        c.eq("adv(k_s), adv(k_s + 1) (bit for bit)", (rc.adv("Me", ks), rc.adv("Me", ks + 1)),
             (12.65695024286697, 12.656950242865264))
        c.close("speed at k_s (°/d)", rc.speed("Me", ks), -3.0e-10, 5e-12)
        c.close("speed at k_s + 1 (°/d)", rc.speed("Me", ks + 1), 7.3e-9, 5e-11)
        walk = K._Walk(K._Grid(U0, R0163_GEO, s), 0, n - 1)
        c.eq("the walk's station bracket; Mercury in Cn all day", (walk.stations["Me"], walk.wraps["Me"],
                                                                    astro.sign_index(rc.lon("Me", 0))),
             ([ks], [], SIGN["Cn"]))
        day = K.karaka_day(U0, U1, R0163_GEO, s)
        held = [x["advancement"]["lo"] for r in day["ranks"] for x in r["stretches"]
                if x["planet"] == "Me" and x["startMs"] <= ks < x["endMs"]]
        c.eq("the lo of Mercury's stretch that contains k_s (bit for bit)", held, [12.656950242865264])
        dense = min(rc.adv("Me", k) for k in range(ks - 30000, ks + 30001))
        c.eq("for comparison: the dense 1-ms scan's minimum (bit for bit)", dense, 12.65695024244485)
        c.close("for comparison: 4.2e-10° below the bracket", held[0] - dense, 4.2e-10, 5e-12)
        t0_bracket = R0163["jd_ut"] + (-495215 + 1) / 86400000
        c.close("t0's bracket (JA2-D-03) lies about 5 ms later (ms)",
                (t0_bracket - (U0 + (ks + 1) / 86400000)) * 86400000.0, 5.0, 0.5)
        c.close("and its value differs by 8.7e-12°", held[0] - 12.656950242856553, 8.7e-12, 5e-14)
    c.done()


def test_ja4_d05_true_node_station_topocentric():
    """JA4-D-05 (derived): JA2-D-04's station on the τ grid of an unknown-time day: Chennai at 6 m, 2000-03-03, zone;
    'eight', 'full', the true node, topocentric. §1's samples of [0, n - 1] put Rāhu's geocentric speed > 0 at
    4 200 000 and <= 0 at 4 800 000, and §1's bisection gives k_s = 4 208 427 (IR-JA §1 Speeds). Rāhu is BK until
    82 691 171 and MK after it. The lo of his BK stretch is the bracket's adv(k_s + 1), compared with == (IR-JA §10
    item 4), and the BK range matches a 1-s scan of the stretch at 1e-9. With his FLG_TOPOCTR speed the samples
    bracket no station that day, and the lower end would be the stretch's start, adv(0), 0.109″ above the scan's
    minimum."""
    c = Checker("IR-JA JA4-D-05")
    U0, U1 = day_window(2000, 3, 3)
    n, ks, cut = K.grid_length(U0, U1), 4208427, 82691171
    c.eq("window and n", (U0, U1, n), (2451606.27083687, 2451607.2708368613, 86400000))
    s = s_with(node="true", topo=True)
    rc = Recompute(U0, CHENNAI_6M, s)
    c.eq("§1's samples: Rāhu's geocentric speed > 0 at 4 200 000, <= 0 at 4 800 000",
         (rc.speed("Ra", 4200000) > 0, rc.speed("Ra", 4800000) <= 0), (True, True))
    c.eq("k_s by §1's bisection", station_brackets(lambda k: rc.speed("Ra", k), 0, n - 1), [ks])
    c.eq("adv(k_s), adv(k_s + 1) (bit for bit)", (rc.adv("Ra", ks), rc.adv("Ra", ks + 1)),
         (20.610634105617734, 20.610634105617635))
    c.close("geocentric speed at k_s (°/d)", rc.speed("Ra", ks), 8.1e-10, 5e-12)
    c.close("geocentric speed at k_s + 1 (°/d)", rc.speed("Ra", ks + 1), -3.3e-11, 5e-13)
    names = jaimini.KARAKA_NAMES["eight"]
    c.eq("Rāhu's slot: BK to 82 691 171, MK from it",
         [names[rc.slots(k)["Ra"]] for k in (0, cut - 1, cut, n - 1)], ["BK", "BK", "MK", "MK"])
    day = K.karaka_day(U0, U1, CHENNAI_6M, s)
    ra = [(r["karaka"], x["startMs"], x["endMs"], x["advancement"]) for r in day["ranks"] for x in r["stretches"]
          if x["planet"] == "Ra"]
    c.eq("Rāhu's stretches (bit for bit)", ra,
         [("BK", 0, cut, {"lo": 20.610634105617635, "hi": 20.622225946210634}),
          ("MK", cut, n, {"lo": 20.622225946518853, "hi": 20.623392400389307})])
    scan1 = [rc.adv("Ra", k) for k in list(range(0, cut, 1000)) + [cut - 1]]
    c.eq("the 1-s scan of the BK stretch (bit for bit)", (min(scan1), max(scan1)),
         (20.61063410561802, 20.622225946210634))
    close_intervals(c, "the BK range against the 1-s scan", [[ra[0][3]["lo"], ra[0][3]["hi"]]],
                    [[min(scan1), max(scan1)]])
    c.eq("with the FLG_TOPOCTR speed: no bracket", station_brackets(lambda k: rc.chart_speed("Ra", k), 0, n - 1), [])
    wrong = min(rc.adv("Ra", 0), rc.adv("Ra", cut - 1))
    c.eq("... so the lower end would be adv(0) (bit for bit)", (wrong, rc.adv("Ra", 0)), (20.610664398414087,) * 2)
    c.close("... 0.109″ above the scan's minimum (″)", (wrong - min(scan1)) * 3600.0, 0.109, 5e-4)
    c.done()


def test_ja4_consistency_with_the_unknown_time_keys():
    """IR-JA §5.2: under 'full' a rank has more than one distinct interval iff UT-7.2 lists `karakas.<role>`, and the
    kārakāṃśa has more than one run iff it lists `karakas.karakamsha` (the oracle's own unknown_time walk on the dump
    case's window); under 'arcsecond' more than one interval implies listed. On the vector days and seeded days."""
    c = Checker("IR-JA JA4 vs UT-7.2")
    rnd = random.Random(7202)
    cases = [(BENCH_T0, CHENNAI, 5.5, "full"), (P01_T0, CHENNAI, 5.5, "full"), (REF_T0, CHENNAI, 5.5, "full"),
             (REF_T0, CHENNAI, 5.5, "arcsecond")]
    for _ in range(8):
        lat, lon = rnd.uniform(-60.0, 66.0), rnd.uniform(-180.0, 180.0)
        cases.append((rnd.uniform(2415020.5, 2488434.5), (lat, lon, 0.0), round(lon / 7.5) / 2.0,
                      rnd.choice(K.TIE_PRECISIONS)))
    for jd, geo, o, tie in cases:
        case = {"id": "ut", "jd_ut": jd, "lat": geo[0], "lon": geo[1], "alt": 0.0, "tz_offset_hours": o,
                "dump_settings": {"calc": {"jaimini": {"karaka": {"tiePrecision": tie}}}}}
        swe.set_delta_t_userdef(swe.deltat(jd))
        try:
            with dump_settings.case_scope(case):
                astro.init()
                listed = set(unknown_time.unknown_ext(case)["indeterminate_conditional"])
                U0, U1 = K.case_window(case)
                day = K.karaka_day(U0, U1, geo, K.settings())
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        label = "%.5f %s" % (jd, tie)
        for r in day["ranks"]:
            varies = len({(x["startMs"], x["endMs"]) for x in r["stretches"]}) > 1
            key = "karakas." + r["karaka"]
            if tie == "full":
                c.eq("%s %s varies iff listed" % (label, key), varies, key in listed)
            elif varies:
                c.eq("%s %s varies => listed" % (label, key), key in listed, True)
        varies = len({x["startMs"] for x in day["karakamsha"]}) > 1
        if tie == "full":
            c.eq("%s karakamsha varies iff listed" % label, varies, "karakas.karakamsha" in listed)
        elif varies:
            c.eq("%s karakamsha varies => listed" % label, "karakas.karakamsha" in listed, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# Completeness and the dual computation on seeded charts (IR-JA §10 items 1 and 3)
# ---------------------------------------------------------------------------------------------------------------------


VENUS_2007 = 2454352.1772827534 - 17.3 / 1440  # 17.3 min before Venus's station of 2007-09-08 (IR-JA §3.3's table)


def test_seeded_charts_events_and_days():
    """Seeded charts (|lat| <= 66°, both node types, topocentric on some, every scheme and precision, RAMAN on some):
    JA1 at W = 1800 s equals changes_of on the chart's assignment (a 1-s scan, under 'arcsecond' with the pair
    searches) with every event rebuilt from the chart's rule; JA2 at U = 1800 s ends and intervals by
    recomputed_intervals, an extreme at a station bracket or at k = 0 compared with == and the others at 1e-9
    (compare_intervals, IR-JA §10 item 1);
    and on two of them the whole JA4 day against changes_of on the assignment and the kārakāṃśa. Polar Tromsø
    included.

    One chart holds a Venus station (VENUS_2007, Lahiri, mean node, geocentric, provenance 'derived'). Working: 50
    continuous halvings of Venus's speed sign over JD 2454352.0 .. 2454353.0 put the 2007-09-08 station at
    JD 2454352.1772827534, 17.3 min after t0. Venus's lo is §1's bracket value there. The 1-s steps near the station
    fall 1.0e-9° lower, on another tooth of SE's sawtooth (IR-JA §3.3), so a recomputation that kept them would fail a
    correct record at 1e-9."""
    c = Checker("IR-JA seeded charts")
    rnd = random.Random(4242)
    charts = []
    for i in range(16):
        lat, lon = rnd.uniform(-66.0, 66.0), rnd.uniform(-180.0, 180.0)
        charts.append((rnd.uniform(2378600.0, 2597500.0), (lat, lon, rnd.choice((0.0, 350.0))),
                       dict(scheme=rnd.choice(K.SCHEMES), tie=rnd.choice(K.TIE_PRECISIONS),
                            node=("true" if i % 2 else "mean"), topo=(i % 4 == 1),
                            ayanamsa=("RAMAN" if i % 5 == 3 else "LAHIRI"))))
    charts.append((2461016.5, TROMSO, dict()))  # 2025-12-15, polar night: no sunrise is read
    charts.append((VENUS_2007, (0.0, 0.0, 0.0), dict()))
    for i, (jd, geo, kw) in enumerate(charts):
        s = s_with(**kw)
        rc = Recompute(jd, geo, s)
        ev = K.order_stability(jd, geo, s, 1800000)
        c.eq("chart %d events = changes_of" % i, [e["atMs"] for e in ev["events"]],
             changes_of(rc, rc.assignment, -1800000, 1800000, 1000))
        check_events_by_recompute(c, "chart %d" % i, ev, rc)
        by = K.advancement_range(jd, geo, s, 1800000)["byPlanet"]
        for p, v in by.items():
            ivs, exact, _ = recomputed_intervals(rc, p, 1800000)
            c.eq("chart %d %s ends" % (i, p), v["ends"], [rc.adv(p, -1800000), rc.adv(p, 1800000)])
            compare_intervals(c, "chart %d %s" % (i, p), v["intervals"], ivs, exact)
        if i in (0, 5):  # arcsecond: sevenNoPitri, mean node, geocentric; eight, true node, topocentric at 350 m
            U0 = jd - 0.3
            day = K.karaka_day(U0, U0 + 1, geo, s)
            rd = Recompute(U0, geo, s)
            c.eq("chart %d day changes = changes_of" % i, change_instants(day),
                 changes_of(rd, rd.day_state, 0, day["n"] - 1, 1000))
    venus = Recompute(VENUS_2007, (0.0, 0.0, 0.0), s_with())
    lo = K.advancement_range(VENUS_2007, (0.0, 0.0, 0.0), s_with(), 1800000)["byPlanet"]["Ve"]["intervals"][0][0]
    c.eq("the Venus station chart: Venus's lo is its one station bracket's value",
         [min(venus.adv("Ve", k), venus.adv("Ve", k + 1))
          for k in station_brackets(lambda k: venus.speed("Ve", k), -1800000, 1800000)], [lo])
    dense = min(venus.adv("Ve", k) for k in range(-1800000, 1800001, 1000))
    c.eq("the Venus station chart: the 1-s steps pass the bracket's value by more than 1e-9", lo - dense > TOL, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# Refusals (IR-JA §2.1, §3.1, §6)
# ---------------------------------------------------------------------------------------------------------------------


def test_bounds():
    """IR-JA §6: the oracle refuses a window outside the validators' bounds with the engine's messages."""
    c = Checker("IR-JA bounds")
    s = s_with()
    for w in (0, 7201000, 1500, -1000, 2.0):
        try:
            K.order_stability(BENCH_T0, CHENNAI, s, w)
            c.eq("windowSec %r refused" % (w,), False, True)
        except ValueError as e:
            c.eq("windowSec %r message" % (w,), str(e), "karakaOrderStability: windowSec must be an integer from 1 to "
                                                         "7200")
    for u in (-1000, 21601000, 500, True):
        try:
            K.advancement_range(BENCH_T0, CHENNAI, s, u)
            c.eq("uncertaintySec %r refused" % (u,), False, True)
        except ValueError as e:
            c.eq("uncertaintySec %r message" % (u,), str(e), "advancementRange: uncertaintySec must be an integer from "
                                                            "0 to 21600")
    c.eq("windowSec 1 accepted", K.order_stability(BENCH_T0, CHENNAI, s, 1000)["windowSec"], 1)
    try:
        K.settings({"jaimini.karaka.scheme": "nine"})
        c.eq("an unknown scheme refused", False, True)
    except ValueError:
        c.eq("an unknown scheme refused", True, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# The dump section (IR-JA §8)
# ---------------------------------------------------------------------------------------------------------------------

SECTION_KEYS = ["alternates", "order_stability", "advancement_range", "karaka_day"]  # IR-JA §8 (ORACLE_EXT_SECTION_KEYS)
CASE = {"id": "bench-Chennai", "jd_ut": BENCH_T0, "lat": CHENNAI[0], "lon": CHENNAI[1], "alt": 0.0,
        "tz_offset_hours": 5.5}


def _dumped(case):
    ext = {"karaka-stability-ext": dump._resolve("karaka-stability-ext")}
    return dump.dump_case(dict(case, delta_t=swe.deltat(case["jd_ut"])), ext, dump.core_variants())


def _section_text():
    with open(IR_JA, encoding="utf-8") as f:
        text = f.read()
    return text[text.index("## 8. Cross-check section"):text.index("## 9. External vectors")]


def test_dump_section():
    """IR-JA §8: registered for dump.py; the keys in the spec's order; each part equals its function under the case's
    settings (JA1 at W = 7200 s and JA2 at U = 21 600 s on the case's instant, JA4 on unknown-ext's window, JA3 from the
    case's longitudes); the bench case's values; JSON-serialisable."""
    c = Checker("IR-JA karaka-stability-ext")
    c.eq("registered", dump_registry.EXTERNAL["karaka-stability-ext"], [("karaka_stability", "karaka_stability_ext")])
    out = _dumped(CASE)["karaka-stability-ext"]
    c.eq("section keys", list(out), SECTION_KEYS)
    text = _section_text()
    c.eq("the spec's top-level keys", re.findall(r'^  "([a-z_]+)": ', text, flags=re.M), SECTION_KEYS)
    c.eq("the spec's section-key row", str(SECTION_KEYS) in re.sub(r"\s+", " ", text), True)
    c.eq("order_stability keys", list(out["order_stability"]), ["window_sec", "eps_ms", "events"])
    c.eq("advancement_range keys", list(out["advancement_range"]), ["uncertainty_sec", "by_planet"])
    c.eq("karaka_day keys", list(out["karaka_day"]), ["window_start_jd", "window_end_jd", "window_ms", "eps_ms",
                                                      "source", "ranks", "karakamsha"])
    swe.set_delta_t_userdef(swe.deltat(CASE["jd_ut"]))
    try:
        s = s_with()
        ja1 = K.order_stability(CASE["jd_ut"], CHENNAI, s, 7200000)
        ja2 = K.advancement_range(CASE["jd_ut"], CHENNAI, s, 21600000)
        U0, U1 = K.case_window(CASE)
        ja4 = K.karaka_day(U0, U1, CHENNAI, s)
        alts = jaimini.karaka_alternates(lons_at(CASE["jd_ut"], CHENNAI, s), "eight", "full")
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()
    c.eq("JA1 window and events", (out["order_stability"]["window_sec"], out["order_stability"]["eps_ms"],
                                   [[e[0], e[1], e[2], [list(m) for m in e[3]], e[4], e[5]]
                                    for e in out["order_stability"]["events"]]),
         (7200, 1, [[x[0], x[1], x[2], [list(m) for m in x[3]], x[4], x[5]] for x in events_tuple(ja1)]))
    c.eq("JA1 before/after", [e[6:] for e in out["order_stability"]["events"]],
         [[e["before"], e["after"]] for e in ja1["events"]])
    c.eq("JA1: the bench chart's events (JA1-D-01)", [e[0] for e in out["order_stability"]["events"]],
         [-5840710, -5685830])
    c.eq("JA2", out["advancement_range"], {"uncertainty_sec": 21600, "by_planet": [
        [p, v["intervals"], v["ends"], v["wraps"]] for p, v in ja2["byPlanet"].items()]})
    sat = out["advancement_range"]["by_planet"][6]
    c.eq("JA2: Saturn wraps (JA2-D-01)", (sat[0], sat[3]), ("Sa", True))
    kd = out["karaka_day"]
    c.eq("JA4 header", (kd["window_start_jd"], kd["window_end_jd"], kd["window_ms"], kd["eps_ms"], kd["source"]),
         (U0, U1, ja4["n"], 1, K.SOURCE))
    c.eq("JA4 window = unknown-ext's", (kd["window_start_jd"], kd["window_end_jd"]),
         unknown_time.case_window(CASE)[1:3])
    c.eq("JA4 ranks", kd["ranks"], [[r["karaka"], [[x["planet"], x["startMs"], x["endMs"],
                                                     x["advancement"]["lo"] if x["advancement"] else None,
                                                     x["advancement"]["hi"] if x["advancement"] else None]
                                                    for x in r["stretches"]]] for r in ja4["ranks"]])
    c.eq("JA4 karakamsha", kd["karakamsha"], [[x["startMs"], x["endMs"], x["atmakaraka"], x["d9Sign"]]
                                              for x in ja4["karakamsha"]])
    vec_U0 = day_window(1980, 3, 15)[0]
    c.close("JA4: Saturn's wrap starts AK's second stretch, as in JA4-D-01 (ms)",
            (U0 + kd["ranks"][0][1][1][1] / 86400000 - (vec_U0 + 18459290 / 86400000)) * 86400000.0, 0.0, 1.0)
    c.eq("JA3", out["alternates"], [[a["scheme"], [[e["karaka"], e["planet"], e["advancement"]]
                                                   for e in a["assignments"]]] for a in alts])
    c.eq("JA3 schemes", [a[0] for a in out["alternates"]], ["sevenNoPitri", "sevenMatruPutraSame"])
    c.eq("serialises", json.loads(json.dumps(out, allow_nan=False)) == out, True)
    c.done()


def test_dump_section_station_brackets():
    """IR-JA §8, §9.2 JA2-D-03, §9.4 JA4-D-04: the section of cross-check case R0163 carries §1's station-bracket values
    bit for bit. compare.py's 1e-9 would pass a value from another tooth of SE's sawtooth, 4.1e-10° away. These ==
    checks, with their TypeScript twins (IR-JA §10 items 1, 3 and 5), hold both dumps to §1's bracket."""
    c = Checker("IR-JA karaka-stability-ext R0163")
    out = dump.dump_case(R0163, {"karaka-stability-ext": dump._resolve("karaka-stability-ext")},
                         dump.core_variants())["karaka-stability-ext"]
    c.eq("JA2: Mercury (JA2-D-03, bit for bit)",
         [x for x in out["advancement_range"]["by_planet"] if x[0] == "Me"],
         [["Me", [[12.656950242856553, 12.660781734588]], [12.660426997389948, 12.660781734588], False]])
    c.eq("JA4: the lo of Mercury's stretch that contains k_s = 31 778 265 (JA4-D-04, bit for bit)",
         [x[3] for _, stretches in out["karaka_day"]["ranks"] for x in stretches
          if x[0] == "Me" and x[1] <= 31778265 < x[2]], [12.656950242865264])
    c.done()


def test_dump_variants():
    """IR-JA §8: VARIANTS declares exactly the leaves of oracle/variants/karakaStability.json, whose patches are the
    spec's list; every patch computes the section and reads its settings; a leaf it does not declare nulls it."""
    c = Checker("IR-JA variants")
    with open(VARIANT_FILE) as f:
        var = json.load(f)
    c.eq("sections", var["sections"], ["karaka-stability-ext"])
    c.eq("patches (IR-JA §8)", var["patches"], [
        {"jaimini": {"karaka": {"scheme": "sevenNoPitri"}}},
        {"jaimini": {"karaka": {"scheme": "sevenMatruPutraSame", "tiePrecision": "arcsecond"}}},
        {"jaimini": {"karaka": {"tiePrecision": "arcsecond"}}},
        {"jaimini": {"karaka": {"tiePrecision": "arcsecond"}}, "core": {"positions": {"topocentric": True}}},
        {"core": {"nodes": {"type": "true"}}},
        {"core": {"positions": {"topocentric": True}}},
        {"core": {"nodes": {"type": "true"}, "positions": {"topocentric": True}}},
        {"core": {"ayanamsa": {"mode": "RAMAN"}}}])
    leaves = [leaf for p in var["patches"] for leaf in dump_settings.leaf_paths(p)]
    c.eq("VARIANTS = the variant file's leaves", K.VARIANTS["karaka-stability-ext"], sorted(set(leaves)))
    c.eq("the five leaves of IR-JA §8", K.VARIANTS["karaka-stability-ext"], [
        "core.ayanamsa.mode", "core.nodes.type", "core.positions.topocentric", "jaimini.karaka.scheme",
        "jaimini.karaka.tiePrecision"])
    plain = _dumped(CASE)["karaka-stability-ext"]
    for i, p in enumerate(var["patches"]):
        out = _dumped(dict(CASE, dump_settings={"calc": p}))["karaka-stability-ext"]
        c.eq("patch %d computes" % i, list(out or {}), SECTION_KEYS)
        c.eq("patch %d changes the section" % i, out != plain, True)
    seven = _dumped(dict(CASE, dump_settings={"calc": var["patches"][0]}))["karaka-stability-ext"]
    c.eq("sevenNoPitri: no Ra entry, seven ranks, alternates [eight, sevenMatruPutraSame]",
         ([x[0] for x in seven["advancement_range"]["by_planet"]], [r[0] for r in seven["karaka_day"]["ranks"]],
          [a[0] for a in seven["alternates"]]),
         (astro.SEVEN, jaimini.KARAKA_NAMES["sevenNoPitri"], ["eight", "sevenMatruPutraSame"]))
    out = _dumped(dict(CASE, dump_settings={"calc": {"core": {"sunrise": {"definition": "upperLimbRefracted"}}}}))
    c.eq("an undeclared leaf nulls the section", out["karaka-stability-ext"], None)
    c.done()
