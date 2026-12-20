"""Oracle tests for dasha_window.py: the daśā boundary envelope and the daśā window, DA2 and DA3 of the Wave 2A
package IR-DA (docs/spec/redesign/IR-DA.md, cited "DA §x").

Expected values come only from the spec text (DA §8.3-§8.4, transcribed below), from the published and textbook
inputs it cites (the fixture states of test/fixtures/instrument-states.json; PVR Ex. 50 and the Amitabh chart of
docs/spec/dashas.md V-13, V-17; PVR §16.3 and §32.2.2; New York's offsets for DA2-D-11 and D-12 from the system tz
database through zoneinfo, as the spec's working took them), and from the DA §3.7 checks, which recompute every trial
tree from the oracle's own dashas.py / chara.py; never from the TypeScript engine. DA §9 item 3: every DA2 and DA3
vector with its pieces (DA §3.4); DA §9 item 2's two real Chara knrao charts, born when Saturn's speed equals the mean
node's and 28.9 minutes after Mars passes Ketu in degree (DA §3.5's knrao split; E_struct against a 1-minute scan),
and its two synthetic skies (the oracle's split points and chara_edges against a scan of every ms); and the section
keys of DA §7.2 (the oracle twin row of ruling 16).
Five extra checks are derived here (provenance 'derived', the working in each docstring or comment): DA2-O-DST, DS
§1.2.2's oStar rule on a synthetic DST gap; the two knrao comparison edges of DA §3.5 on charts found by search; a
station of the true node within U (DA §3.5's station split under core.nodes.type true) on a chart found by search; DA
§3.5's sign-change finder on a synthetic speed with two changes 30 minutes apart; and the edges of DA §3.1 item 2's
polar rule and of DA §4's meet rule at a zero-length period.

SE's ΔT is held as the dump holds it (swe.set_delta_t_userdef(ΔT(jdUt)), DA §1 trial charts); each birth JD is
computed first with SE's own ΔT (swe.utc_to_jd), as the spec's working did.

Run: python -I -m pytest oracle/tests/test_dasha_window.py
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
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker

import numpy as np
import pytest
import swisseph as swe

import chara as ch
import compare
import dasha_window as dw
import dashas as d
import dump
import dump_registry
import timeinput as ti

with open(os.path.join(_vec.ROOT, "test", "fixtures", "instrument-states.json"), encoding="utf-8") as _f:
    STATES = json.load(_f)

MS = 86400000
SEC = 1.0 / 86400
U300 = 300000
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
CHENNAI = (13.0878, 80.2785)
NEW_YORK = (40.7128, -74.006)
SIGN = {s: i for i, s in enumerate(_vec.SIGNS)}
DEFAULTS = d.settings_with({})
ENV_KEYS = ["start_jd", "end_jd", "depth", "edges_ms", "boundaries", "max_dev_days"]
BOUNDARY_KEYS = ["path", "level", "jd", "shift_minus_days", "shift_plus_days", "pieces"]
WIN_KEYS = ["path", "start_jd", "end_jd", "before_birth", "zero_length"]


@pytest.fixture(autouse=True)
def _restore_delta_t():
    yield
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def _hold(jd):
    """Hold SE's ΔT at ΔT(jdUt), as dump.py holds the case's (DA §1: trial charts keep ΔT)."""
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    swe.set_delta_t_userdef(swe.deltat(jd))


def _birth(y, m, dd, h, mi, s, offset_min):
    """(jdUt, birth UTC ms) of a wall time at a fixed offset: swe.utc_to_jd with SE's own ΔT, then ΔT held."""
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    ms = d.day_index(y, m, dd) * MS + ((h * 60 + mi) * 60 + s) * 1000 - round(offset_min * 60000)
    jd = ti.clock_jd_ut(ms)
    _hold(jd)
    return jd, ms


def _state(name):
    """(jdUt, lat, lon, timeKnown) of a fixture state: its IANA offset from the system tz database, the oracle's own
    clock path, then ΔT held."""
    i = STATES[name]["input"]
    t = i["dateTime"]
    local = datetime(t["year"], t["month"], t["day"], t["hour"], t["minute"], t["second"],
                     tzinfo=ZoneInfo(i["place"]["tz"]))
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    jd = ti.clock_jd_ut((local - EPOCH).total_seconds() * 1000)
    _hold(jd)
    return jd, i["place"]["lat"], i["place"]["lon"], i.get("timeKnown", True)


def _first_md(tree):
    p = tree.periods[0]
    return p["start_jd"], p["end_jd"]


def _env(system, jd, lat, lon, st, U_sec, depth, window, tree=None, nodes="mean"):
    return dw.boundary_envelope(system, jd, lat, lon, st, U_sec, depth, window[0], window[1], tree=tree, nodes=nodes)


def _ctx_and_boundaries(system, jd, lat, lon, st, U_sec, depth, window, nodes="mean"):
    ctx = dw.envelope_context(system, jd, lat, lon, st, U_sec, nodes=nodes)
    return ctx, dw.boundaries(ctx.tree, window[0], window[1], depth)


def _zone_history(zone, y_from, y_to):
    """A zone's offset history between two years in DS §1.2.2's "iana" form ({kind, zone, initialOffsetMs,
    transitions}): the offsets from the system tz database (zoneinfo), each change bisected to the ms from a 3-hour
    scan."""
    z = ZoneInfo(zone)

    def off(u):
        return int((EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset() / timedelta(milliseconds=1))

    u = int((datetime(y_from, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    end = int((datetime(y_to, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    o_init = cur = off(u)
    trans = []
    while u < end:
        nxt = u + 3 * 3600000
        if off(nxt) != cur:
            lo, hi = u, nxt
            while hi - lo > 1:
                mid = (lo + hi) // 2
                lo, hi = (mid, hi) if off(mid) == cur else (lo, mid)
            cur = off(hi)
            trans.append([hi, cur])
        u = nxt
    return {"kind": "iana", "zone": zone, "initialOffsetMs": o_init, "transitions": trans}


def _new_york(y, m, dd, h, mi, s):
    """(jdUt, birth UTC ms) of a New York wall time (zoneinfo): swe.utc_to_jd's path with SE's own ΔT, then ΔT held."""
    ms = int((datetime(y, m, dd, h, mi, s, tzinfo=ZoneInfo("America/New_York")) - EPOCH) / timedelta(milliseconds=1))
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    jd = ti.clock_jd_ut(ms)
    _hold(jd)
    return jd, ms


def _utc_jd(y, m, dd, h, mi):
    """JD of a UTC reading (the calendar model's instants, DS §1.2.2)."""
    return d.JD_UNIX_EPOCH + (d.day_index(y, m, dd) * MS + (h * 60 + mi) * 60000) / MS


def _piece_invariants(c, label, b):
    """DA §3.4, §9 item 2: the boundary's pieces are ascending and disjoint, the first min is shiftMinusDays and the
    greatest max shiftPlusDays, exactly one piece holds 0, and no value is -0."""
    ps = b["pieces"]
    c.eq("%s pieces ascending and disjoint" % label,
         all(lo <= hi for lo, hi in ps) and all(p[1] < q[0] for p, q in zip(ps, ps[1:])), True)
    c.eq("%s pieces: first min = shiftMinusDays, greatest max = shiftPlusDays" % label,
         (ps[0][0], max(hi for _lo, hi in ps)), (b["shift_minus_days"], b["shift_plus_days"]))
    c.eq("%s pieces: one holds 0" % label, sum(lo <= 0 <= hi for lo, hi in ps), 1)
    c.eq("%s pieces: no -0" % label, [v for p in ps for v in p if v == 0 and math.copysign(1.0, v) < 0], [])


def _check_pieces(c, label, b, expected=None, tol=1e-9):
    """_piece_invariants, and the pieces are the vector's (within tol), else the one piece equal to the pair."""
    _piece_invariants(c, label, b)
    ps = b["pieces"]
    if expected is None:
        c.eq("%s one piece, the pair" % label, ps, [[b["shift_minus_days"], b["shift_plus_days"]]])
        return
    c.eq("%s number of pieces" % label, len(ps), len(expected))
    for i, (p, q) in enumerate(zip(ps, expected)):
        c.close("%s piece %d min" % (label, i), p[0], q[0], tol)
        c.close("%s piece %d max" % (label, i), p[1], q[1], tol)


def _in_piece(s, pieces, tol=0.0):
    return any(lo - tol <= s <= hi + tol for lo, hi in pieces)


def _refused(fn):
    try:
        fn()
    except dw.Refused as r:
        return r.code
    return "computed"


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.7 checks that do not use DA §3.5
# ---------------------------------------------------------------------------------------------------------------------


def _md_cycle(system, tree, j):
    """The engine's MD cycle number of tree.periods[j] (DA §3.3): Chara's recorded cycle (DS §5.5); for a nakṣatra
    system 1 + floor(j / m), m the lords in the order table."""
    if system == "chara":
        return tree.periods[j]["cycle"]
    return 1 + j // dw.LORDS[system]


def _counterpart(ctx, tk, b):
    """DA §3.7: (period, key path, days) of the boundary's counterpart in the trial tree tk, read off tk by DA §3.3's
    definition, without Θ, g or s_b: the MD with P_b's key and MD cycle number, then P_b's key at each level below it.
    When tk stops before that cycle, under a linear model it is the same key path one cycle earlier moved by
    days = C x yd (the tree continued by its cycle), and otherwise (None, None, None)."""
    md, (_p, path_keys) = b["md"], _node_at(ctx.tree, b["path"])
    cycle = _md_cycle(ctx.system, ctx.tree, b["path"][0])

    def find(cy):
        return next((p for j, p in enumerate(tk.periods)
                     if p["key"] == md["key"] and _md_cycle(ctx.system, tk, j) == cy), None)

    node, days = find(cycle), 0.0
    if node is None and ctx.system != "chara" and tk.model.linear and cycle > 1:
        node, days = find(cycle - 1), dw.CYCLE[ctx.system] * tk.model.yd
    if node is None:
        return None, None, None
    keys = [node["key"]]
    for key in path_keys[1:]:
        node = next(c for c in tk.children(node) if c["key"] == key)
        keys.append(node["key"])
    return node, keys, days


def _node_at(tree, path):
    """(period, key path) of T0 at a 0-based index path."""
    node, keys, nodes = None, [], tree.periods
    for i in path:
        node = nodes[i]
        keys.append(node["key"])
        nodes = tree.children(node)
    return node, keys


def _recomputed(c, label, ctx, trees, b, e, k):
    """The recomputed shift of boundary b at k (DA §3.7): T(k) is the trial chart's own tree (its calendar zone the
    trial zone, Rāhu by the context's node type); its counterpart's start (_counterpart) - P_b.start, checked to have
    P_b's key path, to equal shift_b(k) by the defining formula within 1 s and to lie in one of the boundary's pieces
    within 1 s. None when T(k) does not hold the counterpart."""
    if k not in trees:
        trees[k] = dw.tree_of(ctx.system, dw.jd_at(ctx.jd, k), ctx.lat, ctx.lon, dw.trial_settings(ctx.st, k),
                              ctx.sky.nodes)
    node, keys, days = _counterpart(ctx, trees[k], b)
    if node is None:
        return None
    s = node["start_jd"] + days - b["jd"]
    at = "%s path %s k %d" % (label, b["path"], k)
    c.eq(at + " key path", keys, _node_at(ctx.tree, b["path"])[1])
    c.close(at + " recomputed start", s, dw.shift_at(ctx, b, k), SEC)
    c.eq(at + " recomputed start in a piece", _in_piece(s, e["pieces"], SEC), True)
    return s


def _check_recomputed(c, label, ctx, bs, env, trees=None):
    """DA §3.7 "Recomputed trees" at every k of K_b (_recomputed). For a boundary whose counterpart is in the tree at
    every k of K_b, the least and greatest of these shifts also equal the hull, and each piece's least and greatest
    are reached, within 1 s. Returns (comparisons made, boundaries so checked in full)."""
    trees = {} if trees is None else trees
    n, full = 0, 0
    for b, e in zip(bs, env["boundaries"]):
        kb = ctx.candidates(b)
        got = {k: s for k in kb for s in [_recomputed(c, label, ctx, trees, b, e, k)] if s is not None}
        n += len(got)
        if len(got) == len(kb):
            full += 1
            at = "%s path %s" % (label, b["path"])
            c.close(at + " least recomputed shift = shiftMinusDays", min(got.values()), e["shift_minus_days"], SEC)
            c.close(at + " greatest recomputed shift = shiftPlusDays", max(got.values()), e["shift_plus_days"], SEC)
            c.eq(at + " each piece's least and greatest reached",
                 [v for p in e["pieces"] for v in p if not any(abs(s - v) <= SEC for s in got.values())], [])
    return n, full


def _check_random(c, label, ctx, bs, env, seed, trees=None, count=50):
    """DA §3.7 "Random offsets": at 50 seeded integers k in [-U, U], the recomputed tree's shift of every boundary
    lies within one of its pieces (_recomputed). Returns the comparisons made."""
    trees = {} if trees is None else trees
    rng = random.Random(seed)
    ks = [rng.randint(-ctx.U, ctx.U) for _ in range(count)]
    return sum(_recomputed(c, "%s random" % label, ctx, trees, b, e, k) is not None
               for b, e in zip(bs, env["boundaries"]) for k in ks)


# ---------------------------------------------------------------------------------------------------------------------
# DA2 vectors (DA §8.3)
# ---------------------------------------------------------------------------------------------------------------------


def test_da2_d01_reference():
    """DA2-D-01: the reference chart, Viṃśottarī defaults, U = 300, the first MD (Mercury); depth 1 then depth 3 (91
    boundaries in pre-order, each with the same pair and one piece equal to it, DA §3.4: no jump); the request of IC
    §14 line 17 answers."""
    c = Checker("DA2-D-01")
    jd, lat, lon, _known = _state("reference")
    ctx, _bs = _ctx_and_boundaries("vimshottari", jd, lat, lon, DEFAULTS, 300, 1, (0.0, 1.0))
    moon = [ctx.sky.lon_of("Mo", k) for k in (-U300, 0, U300)]
    for got, exp in zip(moon, [108.83960284428007, 108.88090717866561, 108.92221236150140]):
        c.close("Moon", got, exp, 1e-9)
    for got, exp in zip(moon, [0.16297021332, 0.16606803840, 0.16916592711]):
        c.close("elapsed", d.nakshatra_frac(got)[1], exp, 6e-12)
    c.eq("Āśleṣā, lord Me", (d.nakshatra_frac(moon[1])[0], ctx.tree.periods[0]["key"]), (8, "Me"))
    c.eq("Moon speed 11.90°/day", round(ctx.sky.pos("Mo", 0)[1], 2), 11.90)
    th, g = ctx.walk(ctx.k_base)
    c.close("Θ(−U)", th[-U300], -0.05266302634156261, 1e-12)
    c.close("Θ(+U)", th[U300], 0.05266410811562139, 1e-12)
    c.eq("no edge; g = 0 throughout", (sorted(ctx.edges), set(g.values())), ([], {0}))
    md = _first_md(ctx.tree)
    c.close("MD start (SWE, informative)", md[0], 2445999.297674647, 1e-8)
    c.close("MD end (SWE, informative)", md[1], 2452208.655845715, 1e-8)
    e1 = _env("vimshottari", jd, lat, lon, DEFAULTS, 300, 1, md)
    c.eq("depth 1: one boundary [0]", [(b["path"], b["level"], b["jd"]) for b in e1["boundaries"]], [([0], 1, md[0])])
    c.close("depth 1 shiftMinusDays", e1["boundaries"][0]["shift_minus_days"], -19.232428368939086, 1e-9)
    c.close("depth 1 shiftPlusDays", e1["boundaries"][0]["shift_plus_days"], 19.232033244080785, 1e-9)
    c.close("depth 1 maxDevDays", e1["max_dev_days"], 19.232428368939086, 1e-9)
    _check_pieces(c, "depth 1 [0]", e1["boundaries"][0])
    e3 = _env("vimshottari", jd, lat, lon, DEFAULTS, 300, 3, md)
    paths = [[0]]
    for i in range(9):
        paths.append([0, i])
        paths += [[0, i, j] for j in range(9)]
    c.eq("depth 3: 91 boundaries (1 MD, 9 ADs, 81 PDs) in pre-order", [b["path"] for b in e3["boundaries"]], paths)
    c.eq("depth 3: level = len(path)", [b["level"] for b in e3["boundaries"]], [len(p) for p in paths])
    order = [(b["jd"], b["level"]) for b in e3["boundaries"]]
    c.eq("depth 3: ascending jdUt, ties by ascending level", order, sorted(order))
    c.eq("depth 3: the same pair for every boundary",
         {(b["shift_minus_days"], b["shift_plus_days"]) for b in e3["boundaries"]},
         {(e1["boundaries"][0]["shift_minus_days"], e1["boundaries"][0]["shift_plus_days"])})
    for b in e3["boundaries"]:
        _check_pieces(c, "depth 3 %s" % b["path"], b)
    c.eq("depth 3: each jdUt is T0's period start exactly", [b["jd"] for b in e3["boundaries"]],
         [_node_at(ctx.tree, p)[0]["start_jd"] for p in paths])
    c.eq("IC §14 line 17 (U 300 s, depth 3, the MD containing t0) answers",
         d.dasha_at(ctx.tree, jd, 1)["chain"][0]["start_jd"] == md[0] and len(e3["boundaries"]) == 91, True)
    c.done()


def test_da2_t01_time_method():
    """DA2-T-01 (text: PVR §32.2.2 with the true nakṣatra length): the reference chart under balanceMethod = 'time',
    savana and sidereal years, U = 300. Āśleṣā's ingress and egress (TT) and bhabhog are the spec's to 1e-9 d; with
    ΔT held, the envelope is ∓18.995464584026404 (savana) and ∓19.27286821887001 (sidereal) to 1e-9 d (DA §9 item 2:
    one ingress and egress per E_struct run, elapsed time counted in exact ms, DA §3.5). Under SE's own ΔT the spec's
    UT roots, bhabhog and the shifts ∓18.995464884603116 and ∓19.27286852383545; in both, the pair equals
    ∓(n·yd·(U/86400000)/bhabhog − U/86400000) with the oracle's own bhabhog to 1e-10 d."""
    c = Checker("DA2-T-01")
    jd, lat, lon, _known = _state("reference")
    _frac, ingress, egress = d.time_elapsed(jd, 8)
    dt = swe.deltat(jd)
    c.close("ingress (TT)", ingress + dt, 2447030.2880321303, 1e-9)
    c.close("egress (TT)", egress + dt, 2447031.4065157706, 1e-9)
    c.close("bhabhog", egress - ingress, 1.1184836402535439, 1e-9)
    c.close("PVR's rule: 21.25 / bhabhog - 5 / 1440", 21.25 / 1.1184836402535439 - 5 / 1440, 18.995464584026404, 1e-9)
    held = {"savana": 18.995464584026404, "sidereal": 19.27286821887001}
    own = {"savana": 18.995464884603116, "sidereal": 19.27286852383545}
    for label, expected in (("ΔT held", held), ("SE's own ΔT", own)):
        if label == "SE's own ΔT":
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
            _frac, ingress, egress = d.time_elapsed(jd, 8)
            c.close("UT ingress", ingress, 2447030.287388157, 1e-9)
            c.close("UT egress", egress, 2447031.4058717797, 1e-9)
            c.close("bhabhog", egress - ingress, 1.118483622558415, 1e-9)
        bh = egress - ingress
        for yl, exp in expected.items():
            st = d.settings_with({"dasha.balanceMethod": "time", "dasha.yearLength": yl})
            tree = dw.tree_of("vimshottari", jd, lat, lon, st)
            b = _env("vimshottari", jd, lat, lon, st, 300, 1, _first_md(tree), tree)["boundaries"][0]
            c.close("%s %s shiftMinusDays" % (label, yl), b["shift_minus_days"], -exp, 1e-9)
            c.close("%s %s shiftPlusDays" % (label, yl), b["shift_plus_days"], exp, 1e-9)
            form = 17 * d.year_days(yl) * (U300 / MS) / bh - U300 / MS
            c.close("%s %s shiftMinusDays = the formula" % (label, yl), b["shift_minus_days"], -form, 1e-10)
            c.close("%s %s shiftPlusDays = the formula" % (label, yl), b["shift_plus_days"], form, 1e-10)
            _check_pieces(c, "%s %s" % (label, yl), b)
    c.done()


def test_da2_d03_yogini_jump():
    """DA2-D-03: Yoginī across the Revatī/Aśvinī jump (Chennai 1987-09-10 17:19:40 IST), U = 300, the window
    [jdUt - 7 x 365.25, jdUt + 7 x 365.25), depth 1: φ, Θ and the shift at -U, 0, e - 1, e, +U; both boundaries share
    the envelope, whose extremes lie at the edge (the spec's fixture tolerance 1e-4 d; the edge exactly), and the two
    pieces, an 11-day one and a 3-day one 15 years apart (J_b = {e}, the Revatī to Aśvinī edge; g steps by -2 there,
    Ulkā back to Bhrāmarī, and s_b stays 0 for r_b 0 and 1, DA §3.3)."""
    c = Checker("DA2-D-03")
    jd, _ms = _birth(1987, 9, 10, 17, 19, 40, 330)
    c.close("jdBirthUt (UT1)", jd, 2447048.992818507, 1e-9)
    lat, lon = CHENNAI
    window = (jd - 7 * 365.25, jd + 7 * 365.25)
    ctx, bs = _ctx_and_boundaries("yogini", jd, lat, lon, DEFAULTS, 300, 1, window)
    seed = ctx.tree.info["seed"]
    c.eq("Revatī -> Ulkā", (seed["nak"], seed["first"]), (26, "Ulka"))
    c.close("elapsed", seed["elapsed"], 0.9985526403070977, 1e-12)
    c.close("balance years", seed["balanceYears"], 0.008684158157413968, 1e-12)
    c.eq("boundaries: Ulkā, Siddhā", [(b["path"], b["md"]["key"]) for b in bs], [([0], "Ulka"), ([1], "Siddha")])
    c.close("Ulkā start", bs[0]["jd"], 2444860.626584507, 1e-8)
    c.close("Siddhā start", bs[1]["jd"], 2447052.1647625314, 1e-8)
    e = 121125
    c.eq("E_struct = {121125}", sorted(ctx.edges), [e])
    c.eq("the Moon reaches 360° at e", (ctx.sky.lon_of("Mo", e - 1) > 359.9, ctx.sky.lon_of("Mo", e) < 0.1),
         (True, True))
    ks = [-U300, 0, e - 1, e, U300]
    for k, exp in zip(ks, [20.969805492321065, 20.991315841842585, 20.999999978532134, 6.000000033762465,
                           6.008549309523305]):
        c.close("φ(%d)" % k, ctx.phi(k), exp, 1e-12)
    th, g = ctx.walk(ctx.k_base)
    for k, exp in zip(ks, [-0.02151034952152031, 0, 0.008684136689549149, -14.99131580808012, -14.98276653231928]):
        c.close("Θ(%d)" % k, th[k], exp, 1e-12)
    c.eq("g at -U, 0, e - 1, e, +U", [g[k] for k in ks], [0, 0, 0, -2, -2])
    c.eq("r_b: Ulkā 0, Siddhā 1", [ctx.r_b(b) for b in bs], [0, 1])
    for k, exp in zip(ks, [7.853319810953118, 0, -3.17053428490617, 5475.674890613438, 5472.554283555216]):
        for b in bs:
            c.close("shift %s (%d)" % (b["md"]["key"], k), dw.shift_at(ctx, b, k), exp, 1e-4)
    env = _env("yogini", jd, lat, lon, DEFAULTS, 300, 1, window, ctx.tree)
    c.eq("J_b = {e} for both boundaries", [ctx.jumps(b) for b in bs], [[e], [e]])
    for b in env["boundaries"]:
        c.close("%s shiftMinusDays" % b["path"], b["shift_minus_days"], -3.17053428490617, 1e-4)
        c.close("%s shiftPlusDays" % b["path"], b["shift_plus_days"], 5475.674890613438, 1e-4)
        _check_pieces(c, str(b["path"]), b, [[-3.17053428490617, 7.853319810953118],
                                             [5472.554283555216, 5475.674890613438]], 1e-4)
    ends = [dw.shift_at(ctx, bs[0], k) for k in (-U300, 0, U300)]
    c.eq("the samples at ±U and 0 alone give [0, 5472.55...]", (min(ends), round(max(ends), 6)), (0.0, 5472.554284))
    c.done()


def test_da2_d04_chara_lagna_edge():
    """DA2-D-04: Chara knrao across the Lagna's Cn/Le edge (Chennai 1987-08-23 05:34:56 IST), U = 300, the window
    [jdUt, jdUt + 40 x 365.25), depth 1: the signs, the Lagna at the edge, E_struct, the years, the two MD sequences
    and the eight boundaries' envelopes and two pieces each (every counterpart moves at e, so J_b = {e}): the stretch
    [-U, e - 1] gives [-U / 86400000, (e - 1) / 86400000], the stretch [e, U] the step of y_b(e) - y_b years."""
    c = Checker("DA2-D-04")
    jd, _ms = _birth(1987, 8, 23, 5, 34, 56, 330)
    c.close("jdBirthUt", jd, 2447030.5034206533, 1e-9)
    lat, lon = CHENNAI
    window = (jd, jd + 40 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, DEFAULTS, 300, 1, window)
    exp_signs = dict(zip(ch.GRAHAS, [SIGN[s] for s in "Le Cn Le Le Ar Le Sc Pi Vi".split()]))
    for k in (-U300, 0, U300):
        pl = ctx.sky.placements(k)
        c.eq("signs at %d" % k, {g: ch.sign_of(pl[g]) for g in ch.GRAHAS}, exp_signs)
    e = 121448
    c.eq("Lagna at 0, e - 1, e (as printed, rounded)",
         [round(ctx.sky.lon_of("As", 0), 4), round(ctx.sky.lon_of("As", e - 1), 8), round(ctx.sky.lon_of("As", e), 8)],
         [119.5182, 119.99999723, 120.00000106])
    pl = ctx.sky.placements(0)
    c.eq("Sc's lord Ma (three companions) over Ke; Aq's lord Sa by degree",
         (ch.resolve_lord(7, pl), ch.resolve_lord(10, pl)), ("Ma", "Sa"))
    c.eq("Sa 20.86°, Ra 10.42° in sign (rounded)",
         (round(ch.deg_in_sign(pl["Sa"]), 2), round(ch.deg_in_sign(pl["Ra"]), 2)), (20.86, 10.42))
    c.eq("E_struct = {121448}", sorted(ctx.edges), [e])
    years = dict(zip("Cn Ge Ta Ar Pi Aq Cp Sg Sc Li Vi Le".split(), [12, 2, 3, 4, 11, 3, 2, 4, 9, 10, 1, 12]))
    for k in (0, e):
        _seq, y1, _y2 = dw._chara_layout(ctx.sky.placements(k), ctx.st)
        c.eq("years at %d" % k, {_vec.SIGNS[s]: y for s, y in y1.items()}, years)
    c.eq("T0: Cn Ge Ta Ar Pi Aq Cp Sg at 0 .. 37", [(_vec.SIGNS[p["key"]], p["start_y"]) for p in ctx.tree.periods[:8]],
         list(zip("Cn Ge Ta Ar Pi Aq Cp Sg".split(), [0, 12, 14, 17, 21, 32, 35, 37])))
    seq, y1, _y2 = dw._chara_layout(ctx.sky.placements(e), ctx.st)
    starts = [dw._chara_start_year((seq, y1, _y2), 1, s, []) for s in seq]
    c.eq("T(e): Le 0, Vi 12, ..., Cn 61", list(zip([_vec.SIGNS[s] for s in seq], starts)),
         list(zip("Le Vi Li Sc Sg Cp Aq Pi Ar Ta Ge Cn".split(), [0, 12, 13, 23, 32, 36, 38, 41, 52, 56, 59, 61])))
    table = [("Cn", 0, 61, -0.003472222222222222, 22280.641615466222, 22280.639548892148),
             ("Ge", 12, 59, -0.003472222222222222, 17167.05253341022, 17167.050466836146),
             ("Ta", 14, 56, -0.003472222222222222, 15340.770718390222, 15340.768651816148),
             ("Ar", 17, 52, -0.003472222222222222, 12783.976177362221, 12783.974110788147),
             ("Pi", 21, 41, -0.003472222222222222, 7305.130732302222, 7305.128665728147),
             ("Aq", 32, 38, -0.003472222222222222, 2191.541650246222, 2191.539583672148),
             ("Cp", 35, 36, -0.003472222222222222, 365.2598352262222, 365.2577686521481),
             ("Sg", 37, 32, -1826.2804093718516, 0.0014056365740740741, -1826.2804093718516)]
    before = [-0.003472222222222222, 0.0014056365740740741]  # the stretch [-U, e - 1]: shift = k / 86400000
    after_hi = {"Sg": -1826.2783427977777}  # the stretch [e, U]: [e, U] / 86400000 + Δ x yd; its max where not hi
    env = _env("chara", jd, lat, lon, DEFAULTS, 300, 1, window, ctx.tree)
    c.eq("eight boundaries", [_vec.SIGNS[b["md"]["key"]] for b in bs], [t[0] for t in table])
    for b, eb, (name, y0, ye, lo, hi, after_lo) in zip(bs, env["boundaries"], table):
        c.eq("%s y_b -> y_b(e)" % name, (b["y"], ctx.chara_year(b, e)), (y0, ye))
        c.close("%s shiftMinusDays" % name, eb["shift_minus_days"], lo, 1e-9)
        c.close("%s shiftPlusDays" % name, eb["shift_plus_days"], hi, 1e-9)
        c.eq("%s J_b = {e}" % name, ctx.jumps(b), [e])
        after = [after_lo, after_hi.get(name, hi)]
        _check_pieces(c, name, eb, sorted([before, after]), 1e-9)
    sg = bs[7]
    c.close("Sg: the minimum at e", dw.shift_at(ctx, sg, e), -1826.2804093718516, 1e-9)
    c.close("Sg: the maximum at e - 1", dw.shift_at(ctx, sg, e - 1), 0.0014056365740740741, 1e-9)
    c.done()


KNRAO_BODY = {"Ma": swe.MARS, "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}


def _deg_in_sign(jk, g):
    """degInSign of Ma, Sa, Ra or Ke (DS §5.7: Ke = Ra + 180°, the mean node) from the sidereal SE position."""
    if g == "Ke":
        return d.norm(_deg_in_sign(jk, "Ra") + 180.0) % 30.0
    return d.sidereal_body(jk, KNRAO_BODY[g])[0] % 30.0


def test_da2_knrao_boolean_edges():
    """DA §3.5 E_struct, Chara knrao (derived): each of the two comparisons degInSign(Ma) > degInSign(Ke) and
    degInSign(Sa) > degInSign(Ra) is an edge of its own. Working, per pair (A, B): from J2000 (ΔT held there) step
    whole days to the first day where f = degInSign(A) - degInSign(B) changes sign with |f| < 3° at both ends (a
    crossing, not a sign wrap), bisect the day to 1e-9 d, and put the birth 1 hour after it (Chennai). With U = 21600 s
    the crossing is at k ≈ -3600000 ms; scanning the boolean hourly over [-U, U] (positions from dashas.sidereal_body,
    not through the module's edge search) must show one flip, bisected to the integer ms e with b(e - 1) != b(e).
    Then E_struct(knrao) - E_struct(bphs) = {e}: the bphs variant has the same sign edges and no comparison edge."""
    c = Checker("DA §3.5 knrao comparisons")
    lat, lon = CHENNAI
    U = 21600 * 1000
    bphs = d.settings_with({"chara.variant": "bphs"})
    _hold(2451545.0)
    for A, B in (("Ma", "Ke"), ("Sa", "Ra")):

        def f(t, A=A, B=B):
            return _deg_in_sign(t, A) - _deg_in_sign(t, B)

        t = 2451545.0
        while not (f(t) * f(t + 1) < 0 and abs(f(t)) < 3 and abs(f(t + 1)) < 3):
            t += 1
        lo, hi = t, t + 1.0
        while hi - lo > 1e-9:
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if f(mid) * f(lo) > 0 else (lo, mid)
        jd = lo + 1 / 24

        def b(k, jd=jd, A=A, B=B):
            jk = jd + k / MS
            return _deg_in_sign(jk, A) > _deg_in_sign(jk, B)

        grid = list(range(-U, U, 3600000)) + [U]
        flips = [(p, q) for p, q in zip(grid, grid[1:]) if b(p) != b(q)]
        c.eq("%s/%s: one flip in [-U, U]" % (A, B), len(flips), 1)
        p, q = flips[0]
        while q - p > 1:
            m = (p + q) // 2
            p, q = (m, q) if b(m) == b(p) else (p, m)
        c.eq("%s/%s: the flip about 1 hour before the birth" % (A, B), abs(q + 3600000) < 60000, True)
        knrao = dw.envelope_context("chara", jd, lat, lon, DEFAULTS, 21600)
        plain = dw.envelope_context("chara", jd, lat, lon, bphs, 21600)
        c.eq("%s/%s: E_struct(bphs) within E_struct(knrao)" % (A, B), plain.edges <= knrao.edges, True)
        c.eq("%s/%s: E_struct(knrao) - E_struct(bphs)" % (A, B), sorted(knrao.edges - plain.edges), [q])
    c.done()


def _kolkata(ms):
    """Asia/Kolkata's offset history after 1945 (+05:30, no DST) with the birth's UTC ms (DS §1.2.2)."""
    return {"kind": "iana", "zone": "Asia/Kolkata", "initialOffsetMs": 330 * 60000, "transitions": [],
            "birthUtcMs": ms}


def test_da2_d05_calendar_midnight():
    """DA2-D-05: Chara under calendarYear across a wall midnight into 29 February (Chennai 2000-02-28 23:58:00 IST),
    U = 300, the window [jdUt, jdUt + 3 x 365.25), depth 1: no structure edge; the E_cal edge at 120000; Sc and Li
    (spec tolerance 1e-6 d; SWE's JD arithmetic values at 1e-9)."""
    c = Checker("DA2-D-05")
    jd, ms = _birth(2000, 2, 28, 23, 58, 0, 330)
    c.close("jdBirthUt", jd, 2451603.2694480084, 1e-9)
    c.eq("the zone has no transition near 2000 (system tz database)",
         {ZoneInfo("Asia/Kolkata").utcoffset(datetime(y, 2, 28)).total_seconds() for y in range(1999, 2004)}, {19800.0})
    lat, lon = CHENNAI
    st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": _kolkata(ms)})
    window = (jd, jd + 3 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
    c.eq("Lagna Sc 218.3816 (217.2413 at -U, 219.5204 at +U), rounded",
         [round(ctx.sky.lon_of("As", k), 4) for k in (0, -U300, U300)], [218.3816, 217.2413, 219.5204])
    pl = ctx.sky.placements(0)
    c.eq("signs", [ch.sign_of(pl[g]) for g in ch.GRAHAS], [SIGN[s] for s in "Aq Sg Pi Aq Ar Cp Ar Cn Cp".split()])
    c.eq("Sc's lord Ke (with Venus) over Ma", ch.resolve_lord(7, pl), "Ke")
    c.eq("MDs backward from Sc: Sc 2, Li 3, Vi 7", [(_vec.SIGNS[p["key"]], p["years"]) for p in ctx.tree.periods[:3]],
         [("Sc", 2), ("Li", 3), ("Vi", 7)])
    c.eq("no structure edge", sorted(ctx.edges), [])
    c.eq("boundaries Sc (y 0), Li (y 2)", [(_vec.SIGNS[b["md"]["key"]], b["y"]) for b in bs], [("Sc", 0), ("Li", 2)])
    c.eq("E_cal: the wall midnight at e = 120000 (Li)", {119999, 120000} <= set(ctx.candidates(bs[1])), True)
    env = _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree)
    sc, li = env["boundaries"]
    c.close("Sc shiftMinusDays", sc["shift_minus_days"], -0.003472222222222222, 1e-6)
    c.close("Sc shiftPlusDays", sc["shift_plus_days"], 0.003472222222222222, 1e-6)
    c.close("Li shiftMinusDays (e)", li["shift_minus_days"], -0.9986111111111111, 1e-6)
    c.close("Li shiftPlusDays (e - 1)", li["shift_plus_days"], 0.0013888773148148148, 1e-6)
    c.close("Li shiftMinusDays, SWE's JD arithmetic", li["shift_minus_days"], -0.998611110728234, 1e-9)
    c.close("Li shiftPlusDays, SWE's JD arithmetic", li["shift_plus_days"], 0.0013888776302337646, 1e-9)
    c.eq("no jump: J_b empty", [ctx.jumps(b) for b in bs], [[], []])
    _check_pieces(c, "Sc", sc)
    _check_pieces(c, "Li (the day's step at e inside the one piece)", li)
    ends = [dw.shift_at(ctx, bs[1], k) for k in (-U300, 0, U300)]
    c.close("the samples at ±U and 0 alone: min", min(ends), -0.9965277777777778, 1e-6)
    c.eq("the samples at ±U and 0 alone: max", max(ends), 0.0)
    c.done()


def test_da2_d06_lagna_seed():
    """DA2-D-06: the reference chart under vimshottari.seed = 'lagna', U = 300, the first MD, depth 1."""
    c = Checker("DA2-D-06")
    jd, lat, lon, _known = _state("reference")
    st = d.settings_with({"vimshottari.seed": "lagna"})
    ctx, _bs = _ctx_and_boundaries("vimshottari", jd, lat, lon, st, 300, 1, (0.0, 1.0))
    for k, exp in zip((-U300, 0, U300), (108.23770967030711, 109.40313598126671, 110.57109640628785)):
        c.close("Lagna(%d)" % k, ctx.sky.lon_of("As", k), exp, 1e-9)
    c.eq("Āśleṣā, Me; 336°/day", (d.nakshatra_frac(ctx.sky.lon_of("As", 0))[0], ctx.tree.periods[0]["key"],
                                  round(d.lagna_speed(jd, lat, lon))), (8, "Me", 336))
    th, _g = ctx.walk(ctx.k_base)
    c.close("Θ(−U)", th[-U300], -1.485918546473485, 1e-12)
    c.close("Θ(+U)", th[U300], 1.489149541901952, 1e-12)
    c.eq("no edge", sorted(ctx.edges), [])
    e = _env("vimshottari", jd, lat, lon, st, 300, 1, _first_md(ctx.tree), ctx.tree)
    c.close("shiftMinusDays", e["boundaries"][0]["shift_minus_days"], -543.9178734219576, 1e-9)
    c.close("shiftPlusDays", e["boundaries"][0]["shift_plus_days"], 542.7377317828731, 1e-9)
    _check_pieces(c, "[0]", e["boundaries"][0])
    c.done()


def test_da2_d07_polar():
    """DA2-D-07: the fixture's polar state. The Moon seed is computed; the Lagna seed and Chara are INVALID_INPUT
    (|lat| + ε_true = 69.6489 + 23.44 = 93.09 >= 89.99)."""
    c = Checker("DA2-D-07")
    jd, lat, lon, _known = _state("polar")
    ctx, _bs = _ctx_and_boundaries("vimshottari", jd, lat, lon, DEFAULTS, 300, 1, (0.0, 1.0))
    for k, exp in zip((-U300, 0, U300), (348.77000476939486, 348.8131790036759, 348.8563495087903)):
        c.close("Moon(%d)" % k, ctx.sky.lon_of("Mo", k), exp, 1e-9)
    c.eq("Revatī, Me", (d.nakshatra_frac(ctx.sky.lon_of("Mo", 0))[0], ctx.tree.periods[0]["key"]), (26, "Me"))
    md = _first_md(ctx.tree)
    e = _env("vimshottari", jd, lat, lon, DEFAULTS, 300, 1, md, ctx.tree)
    c.close("shiftMinusDays", e["boundaries"][0]["shift_minus_days"], -20.1011124288698, 1e-9)
    c.close("shiftPlusDays", e["boundaries"][0]["shift_plus_days"], 20.102849108715976, 1e-9)
    _check_pieces(c, "[0]", e["boundaries"][0])
    c.eq("|lat| + ε_true", round(abs(lat) + dw.true_obliquity(jd), 2), 93.09)
    lagna_seed = d.settings_with({"vimshottari.seed": "lagna"})
    c.eq("Lagna seed refused", _refused(lambda: _env("vimshottari", jd, lat, lon, lagna_seed, 300, 1, md)),
         "INVALID_INPUT")
    c.eq("Chara refused", _refused(lambda: _env("chara", jd, lat, lon, DEFAULTS, 300, 1, md)), "INVALID_INPUT")
    # DA §3.1 item 2 at its edge (derived): |lat| = 89.99 - ε_true ± 1e-6 refuses above (>=) and computes below, in
    # either hemisphere, for the Lagna seed and for Chara
    eps = dw.true_obliquity(jd)
    for margin, want in ((1e-6, "INVALID_INPUT"), (-1e-6, "computed")):
        for la in (89.99 - eps + margin, -(89.99 - eps + margin)):
            c.eq("Lagna seed at |lat| + ε_true = 89.99 %+g" % margin,
                 _refused(lambda la=la: _env("vimshottari", jd, la, lon, lagna_seed, 300, 1, md)), want)
            c.eq("Chara at |lat| + ε_true = 89.99 %+g" % margin,
                 _refused(lambda la=la: _env("chara", jd, la, lon, DEFAULTS, 300, 1, md)), want)
    c.eq("Yoginī and Aṣṭottarī (Moon seed) computed",
         [_refused(lambda s=s: _env(s, jd, lat, lon, DEFAULTS, 300, 1, md)) for s in ("yogini", "ashtottari")],
         ["computed", "computed"])
    c.done()


def test_da2_d08_d09():
    """DA2-D-08: the reference chart with U = 0: every boundary {+0, +0} and the one piece [+0, +0], maxDevDays +0
    (DA §3.4: never -0). DA2-D-09: the unknownTime state is INVALID_INPUT for every system."""
    c = Checker("DA2-D-08, D-09")
    jd, lat, lon, _known = _state("reference")
    for s in dw.SYSTEMS:
        tree = dw.tree_of(s, jd, lat, lon, DEFAULTS)
        e = _env(s, jd, lat, lon, DEFAULTS, 0, 3, _first_md(tree), tree)
        vals = [v for b in e["boundaries"] for v in (b["shift_minus_days"], b["shift_plus_days"])] + [e["max_dev_days"]]
        c.eq("%s U = 0: all +0" % s, [math.copysign(1.0, v) if v == 0 else v for v in vals], [1.0] * len(vals))
        c.eq("%s U = 0: no edge" % s, e["edges_ms"], [])
        c.eq("%s U = 0: the one piece [+0, +0]" % s,
             [[math.copysign(1.0, v) if v == 0 else v for v in p] for b in e["boundaries"] for p in b["pieces"]],
             [[1.0, 1.0]] * len(e["boundaries"]))
    jd, lat, lon, known = _state("unknownTime")
    c.eq("fixture timeKnown", known, False)
    for s in dw.SYSTEMS:
        c.eq("%s unknown time" % s, _refused(lambda s=s: dw.boundary_envelope(
            s, jd, lat, lon, DEFAULTS, 300, 1, jd - 1, jd + 1, time_known=known)), "INVALID_INPUT")
    c.done()


def test_da2_d10_time_anchor_egress():
    """DA2-D-10 (DA §3.5, §8.3): the cross-check case R0022 (gen_cases.py, seed 4242) under balanceMethod = 'time',
    ΔT held at the case's delta_t, Viṃśottarī, U = 21600, depth 1, [jdUt - 21 x 365.25, jdUt + 99 x 365.25). Below the
    edge e = -20525360 the egress root of Dhaniṣṭhā equals jd(e - 1), the same double, so elapsed is exactly 1 at that
    anchor: a value of φ, never a refusal. φ, Θ and the shifts at -U, e - 1, e, 0, +U and the envelope are DA §8.3's;
    tolerance 1e-5 d (DA §7.2)."""
    c = Checker("DA2-D-10")
    jd, lat, lon = 2474968.284995602, 39.950042810769546, -89.1033168659466
    swe.set_delta_t_userdef(0.0009218955301240456)
    st = d.settings_with({"dasha.balanceMethod": "time"})
    U = 21600 * 1000
    e = -20525360
    tree = dw.tree_of("vimshottari", jd, lat, lon, st)
    ctx = dw.EnvelopeContext("vimshottari", jd, lat, lon, st, tree, U)
    c.eq("E_struct", sorted(ctx.edges), [e])
    c.close("Moon at e - 1", ctx.seed_lon(e - 1), 306.6666666662927, 1e-9)
    c.close("Moon at e", ctx.seed_lon(e), 306.66666680484116, 1e-9)
    ja = dw.jd_at(jd, e - 1)
    c.eq("jd(e - 1)", ja, 2474968.0474335533)
    elapsed, ingress, egress = d.time_elapsed(ja, 22)
    c.close("Dhaniṣṭhā ingress", ingress, 2474966.9321844615, 1e-9)
    c.eq("the egress root is jd(e - 1) itself", egress, ja)
    c.eq("elapsed at the anchor e - 1", elapsed, 1.0)
    ks = [-U, e - 1, e, 0, U]
    th, g = ctx.walk(ks)
    phi = [49.92193164705037, 50.0, 50.000000186979726, 53.803812298562384, 57.80677943824643]
    theta = [-3.881880651512013, -3.8038122985623843, -3.8038121115826584, 0.0, 4.002967139684046]
    shift = [1417.6316083868758, 1389.1290836741707, 1389.12901539021, 0.0, -1461.8592186655192]
    for k, p, t, s in zip(ks, phi, theta, shift):
        c.close("φ(%d)" % k, ctx.phi(k), p, 1e-9)
        c.close("Θ(%d)" % k, th[k], t, 1e-9)
        c.close("shift(%d)" % k, k / MS - th[k] * tree.model.yd, s, 1e-5)
    env = _env("vimshottari", jd, lat, lon, st, 21600, 1, (jd - 21 * 365.25, jd + 99 * 365.25), tree)
    c.eq("edges_ms", env["edges_ms"], [e])
    c.eq("paths", [b["path"] for b in env["boundaries"]], [[i] for i in range(7)])
    for b in env["boundaries"]:
        c.close("%s shiftMinusDays" % b["path"], b["shift_minus_days"], -1461.8592186655192, 1e-5)
        c.close("%s shiftPlusDays" % b["path"], b["shift_plus_days"], 1417.6316083868758, 1e-5)
    c.close("maxDevDays", env["max_dev_days"], 1461.8592186655192, 1e-5)
    c.eq("g: -1 below the edge (Mars), 0 from it (Rāhu)", [g[k] for k in ks], [-1, -1, 0, 0, 0])
    bs = dw.boundaries(tree, jd - 21 * 365.25, jd + 99 * 365.25, 1)
    c.eq("r_b 0..6 (Rāhu first), so s_b = 0 throughout: J_b empty",
         ([ctx.r_b(b) for b in bs], [ctx.jumps(b) for b in bs]), (list(range(7)), [[]] * 7))
    for b in env["boundaries"]:
        _check_pieces(c, str(b["path"]), b)
    c.done()


def test_da2_o_dst_gap():
    """DA2-O-DST (provenance 'derived'; DS §1.2.2's oStar rule, worked here): Chara under calendarYear, Chennai's
    place, birth 2001-03-10 01:58:00 wall time in a synthetic zone at offset 0 whose clock springs forward at 01:00 UTC
    on 2011-03-10 (to +1 h) and back 200 days later; U = 300; the window [jdUt, jdUt + 11 x 365.25), depth 1.

    Working: the first MD (Pi) has 10 years, so the second boundary (Ar) is the 10th anniversary, 2011-03-10 at the
    wall time 01:58 + k. For k < 120000 that wall time lies in the gap [02:00 - 1 h, 02:00) = [01:00, 02:00) of the
    zone's clock (off(L) = +1 h but L - 1 h reads +0, so V is empty): oStar = off(L - max(O)) = 0 = o0, the instant is
    the UTC reading 01:58 + k, and shift = k / 86400000. From k = 120000 (wall 02:00) off(L - 1 h) = +1 h, so
    V = {+1 h} and oStar = +1 h: A(10) = B + (D10 - D0) + (0 - 1 h) / 86400000 d, one hour earlier, and
    shift = k / 86400000 - 1/24. So the minimum is at e = 120000, 120000 / 86400000 - 1/24 = -0.040277777..., and the
    maximum at e - 1, 119999 / 86400000 = 0.0013888773148148148; the samples at -U, 0, +U alone give
    [300000 / 86400000 - 1/24, 0] = [-0.0381944, 0] and miss both. Only E_cal's oStar candidates
    (L_n(k) + j x 3600000 = τ, here j = -1) put e in K_b: no structure edge, and D0 and o0 do not change. The first
    boundary (A(0) = jd(k)) has [-U, +U] / 86400000."""
    c = Checker("DA2-O-DST")
    lat, lon = CHENNAI
    jd, ms = _birth(2001, 3, 10, 1, 58, 0, 0)
    tau = d.day_index(2011, 3, 10) * MS + 3600000
    zone = {"kind": "iana", "initialOffsetMs": 0, "transitions": [[tau, 3600000], [tau + 200 * MS, 0]],
            "birthUtcMs": ms}
    st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": zone})
    window = (jd, jd + 11 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
    c.eq("MDs: Pi 10 years, then Ar", [(_vec.SIGNS[p["key"]], p["years"]) for p in ctx.tree.periods[:2]],
         [("Pi", 10), ("Ar", 7)])
    c.eq("no structure edge", sorted(ctx.edges), [])
    c.eq("E_cal puts e - 1, e in K_b of the 10th anniversary only",
         ([k for k in ctx.candidates(bs[0]) if k not in (-U300, 0, U300)],
          [k for k in ctx.candidates(bs[1]) if k not in (-U300, 0, U300)]), ([], [119999, 120000]))
    env = _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree)
    first, ar = env["boundaries"]
    c.close("first boundary shiftMinusDays", first["shift_minus_days"], -U300 / MS, 1e-6)
    c.close("first boundary shiftPlusDays", first["shift_plus_days"], U300 / MS, 1e-6)
    c.close("Ar shiftMinusDays (e)", ar["shift_minus_days"], 120000 / MS - 1 / 24, 1e-6)
    c.close("Ar shiftPlusDays (e - 1)", ar["shift_plus_days"], 119999 / MS, 1e-6)
    c.close("T0's Ar start: wall 01:58 read at +0 (gap)", ctx.tree.periods[1]["start_jd"],
            d.JD_UNIX_EPOCH + (d.day_index(2011, 3, 10) * MS + 118 * 60000) / MS, 1e-8)
    ends = [dw.shift_at(ctx, bs[1], k) for k in (-U300, 0, U300)]
    c.close("the samples at ±U and 0 alone: min (+U)", min(ends), U300 / MS - 1 / 24, 1e-6)
    c.eq("the samples at ±U and 0 alone: max (0)", max(ends), 0.0)
    _check_pieces(c, "first boundary", first)
    _check_pieces(c, "Ar", ar)
    c.eq("recomputed trees: both boundaries in full", _check_recomputed(c, "DA2-O-DST", ctx, bs, env)[1], 2)
    c.done()


def _signs_at(ctx, k):
    pl = ctx.sky.placements(k)
    return {g: ch.sign_of(pl[g]) for g in ch.GRAHAS}


def _knrao(ctx, k):
    """DS §5.3 step 4's comparisons at k: (degInSign(Ma) > degInSign(Ke), degInSign(Sa) > degInSign(Ra))."""
    pl = ctx.sky.placements(k)
    return tuple(ch.deg_in_sign(pl[a]) > ch.deg_in_sign(pl[b]) for a, b in dw.KNRAO_PAIRS)


def test_da2_d11_dst_gap_new_york():
    """DA2-D-11: a DST gap at an anniversary, New York. Chara knrao under calendarYear, America/New_York (its offsets
    from the system tz database), birth 2005-03-13 02:58:00 EST (07:58:00 UTC), U = 300, the window
    [jdUt, jdUt + 12 x 365.25), depth 1. Li, the 11th anniversary, falls on 2016-03-13, when New York springs forward
    at 07:00 UTC: for k < 120000 the wall time 02:58 + k is in the gap, oStar = EST = o0 and A(11) = 07:58:00 UTC + k;
    from k = 120000 (wall 03:00) oStar = EDT, an hour earlier. Li's minimum is at e, its maximum at e - 1, one piece;
    Sg (A(0) = jd(k)) and Sc (2014-03-13, EDT at every k) move with the birth. Tolerance 1e-6 d."""
    c = Checker("DA2-D-11")
    jd, ms = _new_york(2005, 3, 13, 2, 58, 0)
    c.eq("birthUtcMs", ms, 1110700680000)
    c.close("jdUt (UT1)", jd, 2453442.8319383455, 1e-9)
    lat, lon = NEW_YORK
    zone = dict(_zone_history("America/New_York", 2004, 2019), birthUtcMs=ms)
    tau = d.day_index(2016, 3, 13) * MS + 7 * 3600000
    c.eq("2016-03-13 07:00 UTC: EST to EDT (zoneinfo)", [t for t in zone["transitions"] if t[0] == tau],
         [[tau, -4 * 3600000]])
    st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": zone})
    window = (jd, jd + 12 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
    signs = dict(zip(ch.GRAHAS, [SIGN[x] for x in "Aq Ar Cp Pi Vi Aq Ge Ar Li".split()]))
    for k, lagna in zip((-U300, 0, U300), (259.0239, 260.3178, 261.6280)):
        c.eq("signs at %d" % k, _signs_at(ctx, k), signs)
        c.eq("Lagna Sg at %d (rounded)" % k, (ch.sign_of(ctx.sky.lon_of("As", k)), round(ctx.sky.lon_of("As", k), 4)),
             (SIGN["Sg"], lagna))
        c.eq("knrao comparisons at %d" % k, _knrao(ctx, k), (True, True))
    c.eq("E_struct = {}", sorted(ctx.edges), [])
    c.eq("MDs backward from Sg: Sg 9, Sc 2, Li 4, Vi 6, Le 6, Cn 3",
         [(_vec.SIGNS[p["key"]], p["years"]) for p in ctx.tree.periods[:6]],
         list(zip("Sg Sc Li Vi Le Cn".split(), [9, 2, 4, 6, 6, 3])))
    c.eq("boundaries [0] Sg (y 0), [1] Sc (y 9), [2] Li (y 11)",
         [(b["path"], _vec.SIGNS[b["md"]["key"]], b["y"]) for b in bs],
         [([0], "Sg", 0), ([1], "Sc", 9), ([2], "Li", 11)])
    c.close("T0's Li start: 07:58:00 UTC on 2016-03-13", bs[2]["jd"], 2457460.831944444, 1e-8)
    c.close("T0's Li start, the UTC reading", bs[2]["jd"], _utc_jd(2016, 3, 13, 7, 58), 1e-8)
    c.eq("E_cal puts e - 1, e in K_b of Li", {119999, 120000} <= set(ctx.candidates(bs[2])), True)
    env = _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree)
    for b, (name, lo, hi) in zip(env["boundaries"], (("Sg", -0.003472222222222222, 0.003472222222222222),
                                                      ("Sc", -0.003472222222222222, 0.003472222222222222),
                                                      ("Li", -0.04027777777777778, 0.0013888773148148148))):
        c.close("%s shiftMinusDays" % name, b["shift_minus_days"], lo, 1e-6)
        c.close("%s shiftPlusDays" % name, b["shift_plus_days"], hi, 1e-6)
        _check_pieces(c, name, b)
    c.close("Li: the minimum at e = 120000", dw.shift_at(ctx, bs[2], 120000), 120000 / MS - 1 / 24, 1e-6)
    c.close("Li: the maximum at e - 1", dw.shift_at(ctx, bs[2], 119999), 119999 / MS, 1e-6)
    ends = [dw.shift_at(ctx, bs[2], k) for k in (-U300, 0, U300)]
    c.close("the samples at ±U and 0 alone: min", min(ends), -0.03819444444444445, 1e-6)
    c.eq("the samples at ±U and 0 alone: max", max(ends), 0.0)
    c.done()


def test_da2_d12_dst_overlap_new_york():
    """DA2-D-12: a DST overlap at an anniversary, New York. Chara knrao under calendarYear, birth 2010-11-01 01:58:00
    EDT (05:58:00 UTC), U = 300, the window [jdUt, jdUt + 11 x 365.25), depth 1. Vi, the 10th anniversary, falls on
    2020-11-01, when New York falls back at 06:00 UTC: for k < 120000 the wall time 01:58 + k occurs twice, V = {EDT,
    EST} holds the birth's offset, so oStar = EDT and A(10) = 05:58:00 UTC + k (the first occurrence); from k = 120000
    (wall 02:00, EST only) A(10) = 07:00:00 UTC + (k - 120000), an hour later. Vi's maximum is at +U, one piece. Under
    the other reading (the later occurrence) T0's Vi would start at 06:58 UTC and every shift be k / 86400000: the
    vector tells the two apart. Tolerance 1e-6 d."""
    c = Checker("DA2-D-12")
    jd, ms = _new_york(2010, 11, 1, 1, 58, 0)
    c.eq("birthUtcMs", ms, 1288591080000)
    c.close("jdUt (UT1)", jd, 2455501.748609971, 1e-9)
    lat, lon = NEW_YORK
    zone = dict(_zone_history("America/New_York", 2009, 2023), birthUtcMs=ms)
    tau = d.day_index(2020, 11, 1) * MS + 6 * 3600000
    c.eq("2020-11-01 06:00 UTC: EDT to EST (zoneinfo)", [t for t in zone["transitions"] if t[0] == tau],
         [[tau, -5 * 3600000]])
    st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": zone})
    window = (jd, jd + 11 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
    signs = dict(zip(ch.GRAHAS, [SIGN[x] for x in "Li Le Sc Li Pi Li Vi Sg Ge".split()]))
    for k, lagna in zip((-U300, 0, U300), (128.0521, 129.0364, 130.0213)):
        c.eq("signs at %d" % k, _signs_at(ctx, k), signs)
        c.eq("Lagna Le at %d (rounded)" % k, (ch.sign_of(ctx.sky.lon_of("As", k)), round(ctx.sky.lon_of("As", k), 4)),
             (SIGN["Le"], lagna))
        c.eq("knrao comparisons at %d" % k, _knrao(ctx, k), (False, True))
    c.eq("E_struct = {}", sorted(ctx.edges), [])
    c.eq("MDs forward from Le: Le 10, Vi 11", [(_vec.SIGNS[p["key"]], p["years"]) for p in ctx.tree.periods[:2]],
         [("Le", 10), ("Vi", 11)])
    c.eq("boundaries [0] Le (y 0), [1] Vi (y 10)", [(b["path"], _vec.SIGNS[b["md"]["key"]], b["y"]) for b in bs],
         [([0], "Le", 0), ([1], "Vi", 10)])
    c.close("T0's Vi start: 05:58:00 UTC on 2020-11-01 (the first occurrence)", bs[1]["jd"], 2459154.748611111, 1e-8)
    c.close("T0's Vi start, the UTC reading", bs[1]["jd"], _utc_jd(2020, 11, 1, 5, 58), 1e-8)
    c.eq("not the later occurrence (06:58 UTC)", abs(bs[1]["jd"] - _utc_jd(2020, 11, 1, 6, 58)) > 0.04, True)
    c.eq("E_cal puts e - 1, e in K_b of Vi", {119999, 120000} <= set(ctx.candidates(bs[1])), True)
    env = _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree)
    for b, (name, lo, hi) in zip(env["boundaries"], (("Le", -0.003472222222222222, 0.003472222222222222),
                                                      ("Vi", -0.003472222222222222, 0.04513888888888889))):
        c.close("%s shiftMinusDays" % name, b["shift_minus_days"], lo, 1e-6)
        c.close("%s shiftPlusDays" % name, b["shift_plus_days"], hi, 1e-6)
        _check_pieces(c, name, b)
    c.close("Vi: an hour later from e = 120000", dw.shift_at(ctx, bs[1], 120000), 120000 / MS + 1 / 24, 1e-6)
    c.close("Vi: the first occurrence at e - 1", dw.shift_at(ctx, bs[1], 119999), 119999 / MS, 1e-6)
    c.done()


def test_da2_d13_lagna_seed_hours():
    """DA2-D-13 (DA §3.3 the counterpart by cycle and key path, the Lagna seed at U of hours): the reference chart,
    Viṃśottarī with vimshottari.seed = 'lagna', the first MD (Mercury, y_b = -3.488998376115055, r_b = 0), depth 1,
    sidereal year. U = 14400: the Lagna from 54.33674264277366° to 167.85250087440625°; eight E_struct edges, Θ
    continuous across each and g stepping by +1 at each (-4 at -U, 0 on [-705425, 2697447], 1 from 2697448, 4 at +U),
    so s_b = ceil(g / 9) is 1 from 2697448, where the trial tree's first MD passes Mercury: J_b = {2697448}. Θ and the
    shift at -U, e - 1, e, 0, +U, each a start of the Mercury MD of cycle 1 in that trial tree; the hull and two
    pieces. U = 21600: five more E_struct edges, g from -7 to 6, J_b the same, the shifts at ±U, and the two stretch
    pieces merged into the hull. The rules this replaces (DA §10 Q9): Θ lifted only, [-19139.404558550203,
    22997.18061260045], and fix round 1's nearest recurrence, whose pieces hold none of the starts at -U, e and +U.
    Tolerance 1e-9 d (Θ 1e-12 years); the recomputed trees at every k of K_b at both U, and 50 random offsets on every
    boundary (DA §3.7)."""
    c = Checker("DA2-D-13")
    jd, lat, lon, _known = _state("reference")
    st = d.settings_with({"vimshottari.seed": "lagna"})
    tree = dw.tree_of("vimshottari", jd, lat, lon, st)
    md = _first_md(tree)
    c.eq("the first MD: Mercury", tree.periods[0]["key"], "Me")
    c.close("y_b", tree.periods[0]["start_y"], -3.488998376115055, 1e-12)
    e = 2697448
    struct = [-11227516, -7715207, -4187679, -705425, e, 6016598, 9271724, 12497507]
    hull = (-4934.946878365498, 38895.81520200023)
    cases = (
        (14400, [], struct, [], (54.33674264277366, 167.85250087440625), (-62.96220848865888, 52.400377279689636),
         (-4, 4), (22997.18061260045, 24691.359001929795),
         [[-4934.946878365498, 22997.18061260045], [24691.359001929795, 38895.81520200023]]),
        (21600, [-21035356, -17932910, -14653324], struct, [15734663, 19021628], None,
         (-83.25895736060528, 77.3470027345719), (-7, 6), (30410.6139530398, 15579.528652389827), [list(hull)]))
    for U_sec, below, mid, above, lagna, th_ends, g_ends, sh_ends, pieces in cases:
        U = U_sec * 1000
        ctx, bs = _ctx_and_boundaries("vimshottari", jd, lat, lon, st, U_sec, 1, md)
        at = "U %d" % U_sec
        c.eq(at + " E_struct", sorted(ctx.edges), below + mid + above)
        th, g = ctx.walk(ctx.k_base)
        if lagna is not None:
            c.close(at + " Lagna(-U)", ctx.sky.lon_of("As", -U), lagna[0], 1e-9)
            c.close(at + " Lagna(+U)", ctx.sky.lon_of("As", U), lagna[1], 1e-9)
            c.eq(at + " Θ at the E_struct edges, rounded",
                 [round(th[x], 3) for x in mid], [-56.489, -38.489, -22.489, -3.489, 13.511, 20.511, 40.511, 46.511])
            c.eq(at + " g: 0 on [-705425, 2697447], 1 from 2697448",
                 (g[-705426], g[-705425], g[e - 1], g[e]), (-1, 0, 0, 1))
        c.eq(at + " Θ continuous across each E_struct edge", [x for x in ctx.edges if abs(th[x] - th[x - 1]) > 1e-5],
             [])
        c.eq(at + " g steps by +1 at each E_struct edge", [g[x] - g[x - 1] for x in sorted(ctx.edges)],
             [1] * len(ctx.edges))
        c.close(at + " Θ(-U)", th[-U], th_ends[0], 1e-12)
        c.close(at + " Θ(+U)", th[U], th_ends[1], 1e-12)
        c.eq(at + " g(-U), g(+U)", (g[-U], g[U]), g_ends)
        c.eq(at + " r_b; J_b = {2697448}", (ctx.r_b(bs[0]), ctx.jumps(bs[0])), (0, [e]))
        for k, exp in ((-U, sh_ends[0]), (U, sh_ends[1])):
            c.close(at + " shift(%d)" % k, dw.shift_at(ctx, bs[0], k), exp, 1e-9)
        if U_sec == 14400:
            c.close(at + " Θ(e - 1)", th[e - 1], 13.510998297825253, 1e-12)
            c.close(at + " Θ(e)", th[e], 13.511002350118375, 1e-12)
            for k, exp in ((e - 1, -4934.946878365498), (e, 38895.81520200023), (0, 0.0)):
                c.close(at + " shift(%d)" % k, dw.shift_at(ctx, bs[0], k), exp, 1e-9)
            yd = tree.model.yd
            c.close(at + " Θ lifted only (y_b - Θ): shift(+U)", U / MS - th[U] * yd, -19139.404558550203, 1e-9)
            c.close(at + " Θ lifted only (y_b - Θ): shift(-U)", -U / MS - th[-U] * yd, 22997.18061260045, 1e-9)
        env = _env("vimshottari", jd, lat, lon, st, U_sec, 1, md, tree)
        b = env["boundaries"][0]
        c.eq(at + " one boundary [0]", [x["path"] for x in env["boundaries"]], [[0]])
        c.close(at + " shiftMinusDays", b["shift_minus_days"], hull[0], 1e-9)
        c.close(at + " shiftPlusDays", b["shift_plus_days"], hull[1], 1e-9)
        c.close(at + " maxDevDays", env["max_dev_days"], hull[1], 1e-9)
        c.eq(at + " edges_ms = E_struct", env["edges_ms"], below + mid + above)
        _check_pieces(c, at, b, pieces, 1e-9)
        n, full = _checks(c, at, ctx, bs, env, 13)
        c.eq(at + " recomputed at every k of K_b and 50 random k, the boundary in full",
             (n, full), (len(ctx.candidates(bs[0])) + 50, 1))
    c.done()


def test_da2_d14_moon_seed_passes_md_lord():
    """DA2-D-14 (DA §3.3, the Moon seed passing P_b's MD lord): DA2-D-03's chart and instant under Viṃśottarī defaults
    (longitude balance, sidereal year), U = 300, the window [jdUt - 1095.75, jdUt + 365.25), depth 2. The Moon leaves
    Revatī (Mercury) for Aśvinī (Ketu) at e = 121125: φ, Θ (continuous at e) and g (0, then 1) at -U, 0, e - 1, e, +U.
    Boundaries Mercury-Saturn (r_b 0) and Ketu, Ketu-Ketu, Ketu-Venus (r_b 1): s_b = ceil((g - r_b) / 9) is 1 from e
    for Mercury-Saturn only (J_b = {e}: from e the trial tree begins with Ketu at its birth, and its Mercury-Saturn lies
    in its own Mercury MD 103 years on), 0 for the Ketu boundaries (one piece). Tolerance 1e-9 d; the recomputed trees
    at every k of K_b and 50 random offsets on every boundary (DA §3.7)."""
    c = Checker("DA2-D-14")
    jd, _ms = _birth(1987, 9, 10, 17, 19, 40, 330)
    lat, lon = CHENNAI
    window = (jd - 1095.75, jd + 365.25)
    ctx, bs = _ctx_and_boundaries("vimshottari", jd, lat, lon, DEFAULTS, 300, 2, window)
    e = 121125
    ks = [-U300, 0, e - 1, e, U300]
    c.eq("E_struct = {121125}", sorted(ctx.edges), [e])
    for k, exp in zip(ks, [359.9329010940468, 359.9807018707613, 359.99999995229365, 1.1254154504118004e-07,
                           0.028497698411016376]):
        c.close("Moon(%d)" % k, ctx.seed_lon(k), exp, 1e-9)
    for k, exp in zip(ks, [0.9949675820535105, 0.9985526403070977, 0.9999999964220222, 8.440615878088503e-09,
                           0.0021373273808262283]):
        c.close("elapsed(%d)" % k, d.nakshatra_frac(ctx.seed_lon(k))[1], exp, 1e-12)
    for k, exp in zip(ks, [119.91444889490968, 119.97539488522065, 119.99999993917437, 5.9084311146619515e-08,
                           0.014961291665783598]):
        c.close("φ(%d)" % k, ctx.phi(k), exp, 1e-12)
    th, g = ctx.walk(ctx.k_base)
    for k, exp in zip(ks, [-0.06094599031096948, 0, 0.024605053953720812, 0.024605173863662344,
                           0.039566406445134795]):
        c.close("Θ(%d)" % k, th[k], exp, 1e-12)
    c.eq("g: Mercury (index 8) to Ketu (index 0) at e", ([g[k] for k in ks], [ctx.lord_index(k) for k in ks]),
         ([0, 0, 0, 1, 1], [8, 8, 8, 0, 0]))
    c.close("T0: the Mercury MD from", ctx.tree.periods[0]["start_y"], -16.97539488522066, 1e-12)
    c.close("T0: the Ketu MD from", ctx.tree.periods[1]["start_y"], 0.02460511477934091, 1e-12)
    names = [(b["path"], "-".join(_node_at(ctx.tree, b["path"])[1])) for b in bs]
    c.eq("boundaries in pre-order", names, [([0, 8], "Me-Sa"), ([1], "Ke"), ([1, 0], "Ke-Ke"), ([1, 1], "Ke-Ve")])
    for b, y in zip(bs, [-2.6670615518873255, 0.02460511477934091, 0.02460511477934091, 0.43293844811267423]):
        c.close("y_b %s" % b["path"], b["y"], y, 1e-12)
    c.eq("r_b", [ctx.r_b(b) for b in bs], [0, 1, 1, 1])
    c.eq("J_b: {e} for Mercury-Saturn, empty for the Ketu boundaries", [ctx.jumps(b) for b in bs], [[e], [], [], []])
    ketu = [22.257438538439512, 0.0, -8.985750620505106, -8.985794406800164, -14.448409493065737]
    mesa = ketu[:3] + [43821.777766073195, 43816.31515098693]
    for b, exp in zip(bs, [mesa, ketu, ketu, ketu]):
        for k, x in zip(ks, exp):
            c.close("shift %s (%d)" % (b["path"], k), dw.shift_at(ctx, b, k), x, 1e-9)
    env = _env("vimshottari", jd, lat, lon, DEFAULTS, 300, 2, window, ctx.tree)
    c.eq("paths", [x["path"] for x in env["boundaries"]], [b["path"] for b in bs])
    eb = env["boundaries"]
    c.close("Mercury-Saturn shiftMinusDays", eb[0]["shift_minus_days"], -8.985750620505106, 1e-9)
    c.close("Mercury-Saturn shiftPlusDays", eb[0]["shift_plus_days"], 43821.777766073195, 1e-9)
    _check_pieces(c, "Mercury-Saturn", eb[0], [[-8.985750620505106, 22.257438538439512],
                                               [43816.31515098693, 43821.777766073195]], 1e-9)
    for x in eb[1:]:
        c.close("%s shiftMinusDays" % x["path"], x["shift_minus_days"], -14.448409493065737, 1e-9)
        c.close("%s shiftPlusDays" % x["path"], x["shift_plus_days"], 22.257438538439512, 1e-9)
        _check_pieces(c, str(x["path"]), x)
    c.close("maxDevDays", env["max_dev_days"], 43821.777766073195, 1e-9)
    n, full = _checks(c, "D-14", ctx, bs, env, 14)
    c.eq("recomputed at every k of K_b and 50 random k, every boundary in full",
         (n, full), (sum(len(ctx.candidates(b)) for b in bs) + 50 * len(bs), len(bs)))
    c.done()


def test_da2_chara_variants():
    """DA §7.2's Chara variants on DA2-D-04's chart (Chennai 1987-08-23 05:34:56 IST, the Lagna's Cn/Le edge at
    k = 121448), U = 300, depth 1, as DA §9 item 2 lists them: core.nodes.type true (Rāhu at SE's true node in T0 and
    every trial tree), chara.yearLength savana and custom (360.25 days), chara.secondCycle repeatSame (maxAgeYears 150,
    the window [jdUt + 70 x 365.25, jdUt + 145 x 365.25): the second cycle, 73 to 146 years, whose counterparts every
    trial tree holds; a third-cycle MD's counterpart can lie past a trial tree's stop, DA §3.3, where the recomputed
    tree cannot show it) and chara.ketuInSeedReverses on the same day at 07:38:00 IST, where the Lagna enters Ketu's
    sign Virgo within U, the Le/Vi edge at k = 119369 (its MD order then reverses). Each: the pieces' invariants and
    one piece per stretch (a Chara jump is at least 1/144 year, far wider than a stretch's 2U / 86400000 d under these
    linear years, so no two merge), the recomputed trees at every k of K_b and at 50 random offsets on every boundary
    (DA §3.7)."""
    c = Checker("DA §7.2 Chara variants")
    lat, lon = CHENNAI
    jd, _ms = _birth(1987, 8, 23, 5, 34, 56, 330)
    forty = (jd, jd + 40 * 365.25)
    true_ra = dw.placements(jd, lat, lon, "true")["Ra"]
    c.close("nodes true: Rāhu is SE's true node", true_ra, d.sidereal_body(jd, swe.TRUE_NODE)[0], 0.0)
    c.eq("nodes true: not the mean node", abs(true_ra - dw.placements(jd, lat, lon)["Ra"]) > 1e-3, True)
    runs = [("nodes true", jd, DEFAULTS, "true", forty),
            ("chara.yearLength savana", jd, d.settings_with({"chara.yearLength": "savana"}), "mean", forty),
            ("chara.yearLength custom 360.25",
             jd, d.settings_with({"chara.yearLength": "custom", "dasha.customYearDays": 360.25}), "mean", forty),
            ("chara.secondCycle repeatSame",
             jd, d.settings_with({"chara.secondCycle": "repeatSame", "dasha.maxAgeYears": 150}), "mean",
             (jd + 70 * 365.25, jd + 145 * 365.25))]
    jd2, _ms = _birth(1987, 8, 23, 7, 38, 0, 330)
    runs.append(("chara.ketuInSeedReverses", jd2, d.settings_with({"chara.ketuInSeedReverses": True}), "mean",
                 (jd2, jd2 + 40 * 365.25)))
    for i, (label, t, st, nodes, window) in enumerate(runs):
        ctx, bs = _ctx_and_boundaries("chara", t, lat, lon, st, 300, 1, window, nodes)
        env = _env("chara", t, lat, lon, st, 300, 1, window, ctx.tree, nodes)
        c.eq(label + ": boundaries", len(env["boundaries"]) > 0, True)
        for b, e in zip(bs, env["boundaries"]):
            _piece_invariants(c, "%s %s" % (label, e["path"]), e)
            c.eq("%s %s one piece per stretch" % (label, e["path"]), len(e["pieces"]), len(ctx.jumps(b)) + 1)
        n, full = _checks(c, label, ctx, bs, env, 40 + i)
        c.eq(label + ": recomputed, every boundary in full", (n > 0, full), (True, len(bs)))
        if label == "chara.secondCycle repeatSame":
            c.eq(label + ": the window holds second-cycle boundaries", any(b["md"]["cycle"] == 2 for b in bs), True)
        if label == "chara.ketuInSeedReverses":
            ke = ch.sign_of(ctx.sky.lon_of("Ke", 0))
            entry = [e for e in ctx.edges if ch.sign_of(ctx.sky.lon_of("As", e)) == ke
                     and ch.sign_of(ctx.sky.lon_of("As", e - 1)) == (ke - 1) % 12]
            c.eq(label + ": Ketu in Virgo; the Lagna enters it within U, at k = 119369",
                 (_vec.SIGNS[ke], entry), ("Vi", [119369]))
            e = entry[0]
            step = {(on, k): (lambda q: (q[1] - q[0]) % 12)(dw._chara_layout(ctx.sky.placements(k), s)[0])
                    for on, s in ((True, st), (False, DEFAULTS)) for k in (e - 1, e)}
            c.eq(label + ": the MD order reverses at e only with the setting on (the same at e - 1)",
                 (step[(True, e - 1)] == step[(False, e - 1)], step[(True, e)] == 12 - step[(False, e)]),
                 (True, True))
    c.done()


def test_da2_true_node_station():
    """DA §3.5 under core.nodes.type true (derived): Rāhu then has stations, and the Chara edge search splits [-U, U] at
    them. Working: from J2000 (ΔT held there) step whole days to the first day on which the speed of SE's true node
    changes sign, bisect the day to 1e-9 d (2000-01-08, JD 2451551.757), and put the birth 1 hour after it (Chennai).
    With U = 21600 s the station is at k ≈ -3600000 ms: the module's station search for Rāhu under 'true' finds one
    station there, the least ms e with the later sign (the speed's sign differs at e - 1 and e, from
    dashas.sidereal_body with SE's true node, not through the module), and none under 'mean' (the mean node never
    turns). Then the pieces' invariants, the recomputed trees at every k of K_b and 50 random offsets under 'true'."""
    c = Checker("DA §3.5 true node station")
    lat, lon = CHENNAI
    _hold(2451545.0)

    def speed(t):
        return d.sidereal_body(t, swe.TRUE_NODE)[2]

    t = 2451545.0
    while not speed(t) * speed(t + 1) < 0:
        t += 1
    lo, hi = t, t + 1.0
    while hi - lo > 1e-9:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if speed(m) * speed(lo) > 0 else (lo, m)
    c.close("the station (JD UT)", lo, 2451551.757, 1e-3)
    jd = lo + 1 / 24
    U_sec = 21600
    true = dw.envelope_context("chara", jd, lat, lon, DEFAULTS, U_sec, nodes="true")
    mean = dw.envelope_context("chara", jd, lat, lon, DEFAULTS, U_sec)
    c.eq("the nodes' step: 10 minutes under 'true', 1 hour under 'mean'",
         (dw.speed_step(true.sky, "Ra"), dw.speed_step(true.sky, "Ke"), dw.speed_step(mean.sky, "Ra")),
         (600000, 600000, 3600000))
    found = dw.stations(true.sky, "Ra", U_sec * 1000)
    c.eq("true: one station", len(found), 1)
    e = found[0]
    c.eq("true: the station about 1 hour before the birth", abs(e + 3600000) < 60000, True)
    c.eq("true: the speed's sign differs at e - 1 and e (SE's true node)",
         (speed(dw.jd_at(jd, e - 1)) > 0) != (speed(dw.jd_at(jd, e)) > 0), True)
    c.eq("Ketu's stations are Rāhu's", dw.stations(true.sky, "Ke", U_sec * 1000), found)
    c.eq("mean: no station", dw.stations(mean.sky, "Ra", U_sec * 1000), [])
    window = (jd, jd + 40 * 365.25)
    bs = dw.boundaries(true.tree, *window, 1)
    env = _env("chara", jd, lat, lon, DEFAULTS, U_sec, 1, window, true.tree, "true")
    for b, eb in zip(bs, env["boundaries"]):
        _piece_invariants(c, "true %s" % eb["path"], eb)
        c.eq("true %s one piece per stretch" % eb["path"], len(eb["pieces"]), len(true.jumps(b)) + 1)
    n, full = _checks(c, "true", true, bs, env, 21)
    c.eq("true: recomputed, every boundary in full", (n > 0, full), (True, len(bs)))
    c.done()


def test_da2_sign_change_finder():
    """DA §3.5's sign-change finder (derived), on a synthetic speed over [-6 h, +6 h] that is negative on [a, a + 30
    min) only, a = -U + 2 h + 700000 ms (off the sample grid): at the 10-minute step (CHUNK_MS) both changes are found,
    each the least ms with the later sign; at the 1-hour step both lie between the same two samples and are not split,
    the limit DA §3.5 states for two true-node stations between the same two samples (so less than the step apart)."""
    c = Checker("DA §3.5 sign-change finder")
    U = 21600 * 1000
    a = -U + 2 * 3600000 + 700000

    def positive(k):
        return not a <= k < a + 1800000

    c.eq("10-minute step: both changes", dw.sign_changes(positive, U, dw.CHUNK_MS), [a, a + 1800000])
    c.eq("CHUNK_MS is 10 minutes", dw.CHUNK_MS, 600000)
    c.eq("1-hour step: the pair between two samples is not split", dw.sign_changes(positive, U, 3600000), [])
    c.done()


def _chara_classify(jd, lat, lon):
    """DA §3.5 Chara knrao E_struct's classification at k, from dashas.sidereal_body and dashas.ascendant_longitude
    (Lahiri, the mean node, Ketu Rāhu + 180°), not through the module: (the Lagna's sign, the nine grahas' signs in
    chara.GRAHAS order, degInSign(Ma) > degInSign(Ke), degInSign(Sa) > degInSign(Ra))."""
    bodies = dict(zip(ch.GRAHAS[:7], [swe.SUN, swe.MOON, swe.MARS, swe.MERCURY, swe.JUPITER, swe.VENUS, swe.SATURN]))

    def classify(k):
        jk = dw.jd_at(jd, k)
        lam = {g: d.sidereal_body(jk, body)[0] for g, body in bodies.items()}
        lam["Ra"] = d.sidereal_body(jk, swe.MEAN_NODE)[0]
        lam["Ke"] = d.norm(lam["Ra"] + 180.0)
        signs = tuple(int(lam[g] // 30) for g in ch.GRAHAS)
        return ((int(d.ascendant_longitude(jk, lat, lon) // 30),) + signs
                + (lam["Ma"] % 30 > lam["Ke"] % 30, lam["Sa"] % 30 > lam["Ra"] % 30))

    return classify


# _chara_classify's components: 0 the Lagna's sign, 1..9 the grahas' signs, then the two knrao comparisons
MA_KE, SA_RA = 10, 11


def _minute_scan(c, label, classify, edges, U):
    """DA §9 item 2: every edge of E_struct lies in a minute of a 1-minute scan of the classification whose ends
    differ, every such minute holds exactly one edge, and each such minute's change bisected to the least ms is that
    edge. Returns {edge: the components that change there}."""
    grid = list(range(-U, U, 60000)) + [U]
    changed = [(p, q) for p, q in zip(grid, grid[1:]) if classify(p) != classify(q)]
    c.eq(label + ": edges found", len(edges) > 0, True)
    c.eq(label + ": every edge lies in a changed minute", [x for x in edges if not any(p < x <= q for p, q in changed)],
         [])
    c.eq(label + ": every changed minute holds exactly one edge", [sum(p < x <= q for x in edges) for p, q in changed],
         [1] * len(changed))
    least = []
    for p, q in changed:
        before = classify(p)
        while q - p > 1:
            mid = (p + q) // 2
            p, q = (mid, q) if classify(mid) == before else (p, mid)
        least.append(q)
    c.eq(label + ": each changed minute bisected to the least ms is its edge", least, edges)
    return {e: [i for i, (x, y) in enumerate(zip(classify(e - 1), classify(e))) if x != y] for e in edges}


def test_da2_saturn_mean_node_crossing():
    """DA §3.5's knrao split, DA §9 item 2's chart: Chara knrao, Chennai, born 1997-09-04 04:30:47 IST, when Saturn's
    speed equals the mean node's (SWE: JD 2450695.4588737497; about -0.053°/day), U = 6 h, mean nodes. There
    degInSign(Sa) - degInSign(Ra) stops being monotonic, so the crossing of the two speeds is a split point: the
    module's speed crossings of (Sa, Ra) hold one, within a second of that JD (the spec's JD and the birth's ΔT-held
    JD agree to 1e-5 d), where the sign of the speed difference (from dashas.sidereal_body, not through the module)
    differs between e - 1 and e. Against a 1-minute scan of the classification (_minute_scan, not through the module):
    every edge a change of the scan, and no comparison flips: every edge is a sign change, both comparisons the same
    on either side (the chart claims only its sign edges)."""
    c = Checker("DA §3.5 Saturn and mean node speeds")
    lat, lon = CHENNAI
    jd, _ms = _birth(1997, 9, 4, 4, 30, 47, 330)
    crossing = 2450695.4588737497
    c.close("the birth at the crossing (JD UT)", jd, crossing, 1e-5)

    def diff(t):
        return d.sidereal_body(t, swe.SATURN)[2] - d.sidereal_body(t, swe.MEAN_NODE)[2]

    c.close("Saturn's speed, the mean node's (°/day)", d.sidereal_body(jd, swe.SATURN)[2], -0.053, 1e-3)
    U = 21600 * 1000
    ctx = dw.envelope_context("chara", jd, lat, lon, DEFAULTS, 21600)
    found = dw.speed_crossings(ctx.sky, "Sa", "Ra", U)
    c.eq("one crossing of the two speeds within ±U", len(found), 1)
    e = found[0]
    c.close("the crossing (JD UT)", dw.jd_at(jd, e), crossing, 1e-5)
    c.eq("the speed difference's sign differs at e - 1 and e (SE)",
         (diff(dw.jd_at(jd, e - 1)) > 0) != (diff(dw.jd_at(jd, e)) > 0), True)
    changes = _minute_scan(c, "Saturn chart", _chara_classify(jd, lat, lon), sorted(ctx.edges), U)
    c.eq("no comparison flips: every edge changes a sign and neither comparison",
         {x: (bool(set(v) - {MA_KE, SA_RA}), bool(set(v) & {MA_KE, SA_RA})) for x, v in changes.items()},
         {x: (True, False) for x in changes})
    c.done()


def test_da2_mars_ketu_comparison_edge():
    """DA §9 item 2's real comparison edge (derived; the spec's working, SWE with Lahiri and the mean node):
    degInSign(Ma) = degInSign(Ke) = 10.734745° at JD 2451553.5424004770 (Mars 310.734745°, Ketu 280.734745°), Mars
    gaining 0.828°/day on Ketu, and the birth 28.9 minutes later (Chennai 2000-01-10 07:00 IST), Chara knrao, U = 6 h,
    mean nodes. Neither sign changes within ±U. The module's E_struct against a 1-minute scan of the classification
    (_minute_scan, not through the module), and exactly one edge flips degInSign(Ma) > degInSign(Ke), from false to
    true with every sign unchanged, within 1 s of SWE's instant (here the oracle's SE positions under ΔT held at the
    birth's, which moves the instant by well under 1 ms)."""
    c = Checker("DA §3.5 Mars and Ketu in degree")
    lat, lon = CHENNAI
    jd, _ms = _birth(2000, 1, 10, 7, 0, 0, 330)
    crossing = 2451553.5424004770
    ma, ra = d.sidereal_body(crossing, swe.MARS), d.sidereal_body(crossing, swe.MEAN_NODE)
    ke = d.norm(ra[0] + 180.0)
    c.close("Mars at the crossing (°)", ma[0], 310.734745, 1e-6)
    c.close("Ketu at the crossing (°)", ke, 280.734745, 1e-6)
    c.close("Mars gains on Ketu (°/day)", ma[2] - ra[2], 0.828, 1e-3)
    c.close("the birth 28.9 minutes after the crossing", (jd - crossing) * 1440, 28.9, 0.05)
    U = 21600 * 1000
    ctx = dw.envelope_context("chara", jd, lat, lon, DEFAULTS, 21600)
    classify = _chara_classify(jd, lat, lon)
    ends = (classify(-U), classify(U))
    c.eq("neither Mars's sign nor Ketu's changes within ±U (Aq, Cp)",
         [(x[1 + ch.GRAHAS.index("Ma")], x[1 + ch.GRAHAS.index("Ke")]) for x in ends], [(10, 9)] * 2)
    changes = _minute_scan(c, "Mars chart", classify, sorted(ctx.edges), U)
    flips = [x for x, v in changes.items() if MA_KE in v]
    c.eq("exactly one edge flips degInSign(Ma) > degInSign(Ke), nothing else changing there",
         [changes[x] for x in flips], [[MA_KE]])
    for e in flips:
        c.eq("from false to true", (classify(e - 1)[MA_KE], classify(e)[MA_KE]), (False, True))
        c.close("within 1 s of SWE's instant (JD UT)", dw.jd_at(jd, e), crossing, SEC)
    c.done()


# DA §9 item 2's synthetic skies: each body a longitude and a speed (°/day) of t, the trial offset in ms as a float
# (exact: |t| < 2^53), written so that a Python float and a numpy float64 array give the same bits; the bodies not
# named sit mid-sign and move linearly
SYN_U = 21600 * 1000
SYN_A, SYN_W = 1e-22, 900000.0
SYN_C = (2 / 3) * SYN_A * SYN_W ** 3 - SYN_A * SYN_W * 1e10


def _linear(lon0, speed):
    return (lambda t: lon0 + speed * t / MS), (lambda t: speed + 0.0 * t)


def _synthetic_bodies(sky):
    """(a): Rāhu 145.5 - 0.053 t / MS, speed -0.053; Saturn 355.5 - 0.053 t / MS + 2.5e-18 (t - 1500000)^2 - 1e-7,
    speed -0.053 + 5e-18 (t - 1500000) MS: degInSign(Sa) - degInSign(Ra) = 2.5e-18 (t - 1500000)^2 - 1e-7, below 0
    for |t - 1500000| < 200000, and the two speeds equal at t = 1500000. (b): Rāhu 150 + A (w^2 tau - tau^3 / 3) + C,
    tau = t - 1800000, w = 900000, A = 1e-22, C = (2/3) A w^3 - A w 1e10, speed A (w^2 - tau^2) MS: stations at
    tau = -w (Rāhu 150 - A w 1e10 = 150 - 9e-7°, in Leo) and tau = w (Virgo), and Mars's speed 0.003°/day equal to
    the node's twice between them."""
    bodies = {"As": _linear(15.0, 0.0), "Su": _linear(45.0, 1.0), "Mo": _linear(75.0, 13.0),
              "Ma": _linear(100.0, 0.003), "Me": _linear(195.0, 1.2), "Ju": _linear(225.0, 0.1),
              "Ve": _linear(255.0, 1.1)}
    if sky == "a":
        bodies["Sa"] = (lambda t: 355.5 - 0.053 * t / MS + 2.5e-18 * ((t - 1500000.0) * (t - 1500000.0)) - 1e-7,
                        lambda t: -0.053 + 5e-18 * (t - 1500000.0) * MS)
        bodies["Ra"] = _linear(145.5, -0.053)
    else:
        bodies["Sa"] = _linear(285.0, 0.05)

        def node(t):
            tau = t - 1800000.0
            return 150.0 + SYN_A * (SYN_W * SYN_W * tau - tau * tau * tau / 3.0) + SYN_C

        bodies["Ra"] = (node, lambda t: SYN_A * (SYN_W * SYN_W - (t - 1800000.0) * (t - 1800000.0)) * MS)
    return bodies


class _SyntheticSky:
    """A sky for dasha_window.chara_edges (DA §6's SkyAt): pos(g, k) -> (longitude, speed) of the formulas at t =
    float(k), Ketu Rāhu + 180° with Rāhu's speed (DS §5.7; astro-core §3.1), and `nodes` (core.nodes.type), which sets
    the nodes' sampling step."""

    def __init__(self, bodies, nodes):
        self.bodies, self.nodes = bodies, nodes

    def pos(self, g, k):
        if g == "Ke":
            ra, speed = self.pos("Ra", k)
            return d.norm(ra + 180.0), speed
        lon, speed = self.bodies[g]
        return d.norm(lon(float(k))), speed(float(k))

    def lon_of(self, g, k):
        return self.pos(g, k)[0]


def _vnorm(x):
    """dashas.norm on a numpy array, the same operations."""
    r = np.fmod(x, 360.0)
    r = np.where(r < 0, r + 360.0, r)
    return np.where(r >= 360.0, r - 360.0, r)


def _ms_scan(bodies, knrao, U, chunk=1 << 22):
    """A scan of every integer ms of [-U, U] (numpy, the formulas evaluated as _SyntheticSky evaluates them, not
    through the module): {"edges": the k with c(k) != c(k - 1), c the Chara classification (the ten signs, and under
    knrao the two comparisons), "station <g>": the changes of speed < 0 of Ma, Me, Ju, Ve, Sa, Ra, "cross <A><B>":
    the changes of speed(A) - speed(B) < 0 of the knrao pairs}, each the least ms with the later value."""
    out = {}
    for lo in range(-U, U + 1, chunk):
        k = np.arange(max(lo - 1, -U), min(lo + chunk, U + 1), dtype=np.int64)
        t = k.astype(np.float64)
        lon = {g: _vnorm(f(t)) for g, (f, _s) in bodies.items()}
        lon["Ke"] = _vnorm(lon["Ra"] + 180.0)
        speed = {g: s(t) for g, (_f, s) in bodies.items()}
        speed["Ke"] = speed["Ra"]
        cols = {"sign %s" % g: np.floor(lon[g] / 30.0) for g in dw.CHARA_POINTS}
        if knrao:
            deg = {g: lon[g] - 30.0 * np.floor(lon[g] / 30.0) for g in ("Ma", "Ke", "Sa", "Ra")}
            cols["Ma>Ke"], cols["Sa>Ra"] = deg["Ma"] > deg["Ke"], deg["Sa"] > deg["Ra"]
        flags = {"station %s" % g: speed[g] < 0 for g in ("Ma", "Me", "Ju", "Ve", "Sa", "Ra")}
        flags.update({"cross %s%s" % (A, B): speed[A] - speed[B] < 0 for A, B in dw.KNRAO_PAIRS})
        moved = np.zeros(len(k) - 1, dtype=bool)
        for col in cols.values():
            moved |= col[1:] != col[:-1]
        out.setdefault("edges", []).extend(k[1:][moved].tolist())
        for name, col in flags.items():
            out.setdefault(name, []).extend(k[1:][col[1:] != col[:-1]].tolist())
    return out


def test_da2_synthetic_sky_a():
    """DA §9 item 2, synthetic sky (a) (derived, _synthetic_bodies), Chara knrao, mean nodes, U = 6 h: Saturn's degree
    dips below Rāhu's for 400000 ms inside the 10-minute cell [1200000, 1800000], the two speeds equal at its middle
    and no station. The module's split points are the stations (none) and the knrao speed crossings: (Sa, Ra)
    [1500000], (Ma, Ke) none; its E_struct (chara_edges) is the two flips of degInSign(Sa) > degInSign(Ra), near
    1300001 and 1700001, every sign unchanged; each equals a scan of every ms (_ms_scan). The classification is the
    same at the cell's ends, so a sampling of the comparison alone, at 10 minutes, sees neither flip."""
    c = Checker("DA §9 item 2 synthetic sky (a)")
    bodies = _synthetic_bodies("a")
    sky = _SyntheticSky(bodies, "mean")
    scan = _ms_scan(bodies, True, SYN_U)
    c.eq("stations: none (module), none (scan)",
         ({g: dw.stations(sky, g, SYN_U) for g in dw.CHARA_POINTS if dw.stations(sky, g, SYN_U)},
          {n: v for n, v in scan.items() if n.startswith("station") and v}), ({}, {}))
    c.eq("the split: Sa/Ra speeds equal at 1500000 (module = scan)",
         (dw.speed_crossings(sky, "Sa", "Ra", SYN_U), scan["cross SaRa"]), ([1500000], [1500000]))
    c.eq("Ma/Ke speeds never equal (module = scan)", (dw.speed_crossings(sky, "Ma", "Ke", SYN_U), scan["cross MaKe"]),
         ([], []))
    edges = sorted(dw.chara_edges(sky, SYN_U, "knrao"))
    c.eq("E_struct = the scan's edges", edges, scan["edges"])
    c.eq("two edges, within 1 ms of 1300001 and 1700001, both in the cell (1200000, 1800000]",
         (len(edges), [abs(e - x) <= 1 for e, x in zip(edges, (1300001, 1700001))],
          all(1200000 < e <= 1800000 for e in edges)), (2, [True, True], True))

    def flag(k):
        return ch.deg_in_sign(sky.lon_of("Sa", k)) > ch.deg_in_sign(sky.lon_of("Ra", k))

    c.eq("Sa > Ra: true, false, true across the edges (a dip of 400000 ms)",
         [x for e in edges for x in (flag(e - 1), flag(e))] + [max(edges, default=0) - min(edges, default=0)],
         [True, False, False, True, 400000])
    c.eq("every sign unchanged on [-U, U]",
         [ch.sign_of(sky.lon_of(g, -SYN_U)) == ch.sign_of(sky.lon_of(g, SYN_U)) for g in dw.CHARA_POINTS],
         [True] * len(dw.CHARA_POINTS))
    c.eq("the cell's ends agree", flag(1200000) == flag(1800000), True)
    c.done()


def test_da2_synthetic_sky_b():
    """DA §9 item 2, synthetic sky (b) (derived, _synthetic_bodies), Chara bphs, U = 6 h: a node with stations at
    900000 and 2700001 ms (the least ms of each change of the class speed < 0: for Rāhu the sign of its speed, not its
    reported retrograde, AC §3.2), both in the clock hour [0, 3600000], and Mars's speed equal to the node's twice
    between them. Under core.nodes.type 'true' (the nodes sampled every 10 minutes) the module's stations of Rāhu, and
    Ketu's (Rāhu's), are those two and its (Ma, Ke) speed crossings the other two of the four splits; under 'mean'
    (hourly) none. Its E_struct under 'true' equals a scan of every ms: three Le/Vi edges of Rāhu (with Ketu's Aq/Pi at
    the same ms), two of them, the node's dip below the cusp around its first station, inside the 10-minute cell
    (600000, 1200000]; under 'mean' neither of those two is found."""
    c = Checker("DA §9 item 2 synthetic sky (b)")
    bodies = _synthetic_bodies("b")
    true, mean = _SyntheticSky(bodies, "true"), _SyntheticSky(bodies, "mean")
    scan = _ms_scan(bodies, False, SYN_U)
    c.eq("the scan's stations: Rāhu at 900000 and 2700001, no other", {n: v for n, v in scan.items()
                                                                       if n.startswith("station") and v},
         {"station Ra": [900000, 2700001]})
    c.eq("true: the stations (module) = the scan's, Ketu's Rāhu's, no other",
         {g: dw.stations(true, g, SYN_U) for g in dw.CHARA_POINTS if dw.stations(true, g, SYN_U)},
         {"Ra": scan["station Ra"], "Ke": scan["station Ra"]})
    crossings = dw.speed_crossings(true, "Ma", "Ke", SYN_U)
    c.eq("true: the Ma/Ke speed crossings (module) = the scan's, two between the stations",
         (crossings, len(crossings), all(900000 < x < 2700001 for x in crossings)), (scan["cross MaKe"], 2, True))
    c.eq("mean (hourly): no station and no crossing",
         ([g for g in dw.CHARA_POINTS if dw.stations(mean, g, SYN_U)], dw.speed_crossings(mean, "Ma", "Ke", SYN_U)),
         ([], []))
    edges = sorted(dw.chara_edges(true, SYN_U, "bphs"))
    c.eq("true: E_struct = the scan's edges", edges, scan["edges"])
    leo, virgo = SIGN["Le"], SIGN["Vi"]
    c.eq("true: three edges, each Rāhu's Le/Vi (Vi, Le, Vi, Le) and Ketu's Aq/Pi at the same ms",
         [(ch.sign_of(true.lon_of("Ra", e - 1)), ch.sign_of(true.lon_of("Ra", e)),
           ch.sign_of(true.lon_of("Ke", e - 1)), ch.sign_of(true.lon_of("Ke", e))) for e in edges],
         [(virgo, leo, SIGN["Pi"], SIGN["Aq"]), (leo, virgo, SIGN["Aq"], SIGN["Pi"]),
          (virgo, leo, SIGN["Pi"], SIGN["Aq"])])
    c.eq("true: two edges inside (600000, 1200000]", [e for e in edges if 600000 < e <= 1200000], edges[:2])
    c.eq("mean: neither of those two", [e for e in dw.chara_edges(mean, SYN_U, "bphs") if 600000 < e <= 1200000], [])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.7 checks on the reference chart and on DA2-D-03, D-04, D-05, D-11, D-12
# ---------------------------------------------------------------------------------------------------------------------


def _checks(c, label, ctx, bs, env, seed):
    """DA §3.7 on one request: the recomputed trees at every k of K_b and at 50 seeded random offsets, each on every
    boundary. Returns (comparisons made, boundaries checked in full at K_b)."""
    trees = {}
    n, full = _check_recomputed(c, label, ctx, bs, env, trees)
    return n + _check_random(c, label, ctx, bs, env, seed, trees), full


def test_da2_checks_reference():
    """DA §3.7 on the reference chart, U = 300, depth 2, the MD that contains jdUt: every system under the defaults, and
    Viṃśottarī and Aṣṭottarī under the time method and trueSolarSidereal: the recomputed trees at every k of K_b (every
    boundary in full) and at 10 seeded k; 50 seeded random offsets inside a piece; the seed sensitivity (linear years,
    nakṣatra systems, no edge, U <= 3600 s: 300 and 3600) within 2 %."""
    c = Checker("DA §3.7 reference")
    jd, lat, lon, _known = _state("reference")
    made = 0
    runs = [(s, DEFAULTS) for s in dw.SYSTEMS]
    runs += [(s, d.settings_with(patch)) for s in ("vimshottari", "ashtottari")
             for patch in ({"dasha.balanceMethod": "time"}, {"dasha.yearLength": "trueSolarSidereal"})]
    for s, st in runs:
        tree = dw.tree_of(s, jd, lat, lon, st)
        md = d.dasha_at(tree, jd, 1)["chain"][0]
        window = (md["start_jd"], md["end_jd"])
        ctx, bs = _ctx_and_boundaries(s, jd, lat, lon, st, 300, 2, window)
        env = _env(s, jd, lat, lon, st, 300, 2, window, ctx.tree)
        label = "%s %s %s" % (s, st["dasha.balanceMethod"], st["dasha.yearLength"])
        n, full = _checks(c, label, ctx, bs, env, 300 + len(s))
        made += n
        c.eq("%s: every boundary recomputed in full" % label, full, len(bs))
        if s == "chara" or st is not DEFAULTS:
            continue
        for U_sec in (300, 3600):
            cx = dw.envelope_context(s, jd, lat, lon, DEFAULTS, U_sec, tree=tree)
            if cx.edges:
                continue
            e = _env(s, jd, lat, lon, DEFAULTS, U_sec, 1, window, tree)
            ref = U_sec / 60 * abs(tree.info["seed_sensitivity"]["daysPerMinute"])
            for b in e["boundaries"]:
                c.close("%s U %d seed sensitivity: shiftPlusDays" % (s, U_sec), b["shift_plus_days"], ref, 0.02 * ref)
                c.close("%s U %d seed sensitivity: -shiftMinusDays" % (s, U_sec), -b["shift_minus_days"], ref,
                        0.02 * ref)
    c.eq("recomputed comparisons made", made > 100, True)
    c.done()


def test_da2_checks_vectors():
    """DA §3.7 on DA2-D-03 (its window widened to 26 years after the birth, DA §9 item 2: both sides of the Yoginī
    jump; Bhrāmarī and Bhadrikā, r_b 6 and 7, take s_b = -1 after it, their counterparts the trial tree's first MDs
    about 21 and 25 years earlier), DA2-D-04 (both sides of the Lagna edge), DA2-D-05 (both sides of the wall
    midnight), DA2-D-11 and D-12 (both sides of the anniversary's DST edge in New York): recomputed trees at every k of
    K_b (every boundary in full) and at 50 seeded random k, each on every boundary. DA2-D-13 and D-14 have their own."""
    c = Checker("DA §3.7 DA2-D-03, D-04, D-05, D-11, D-12")
    lat, lon = CHENNAI
    jd, _ms = _birth(1987, 9, 10, 17, 19, 40, 330)
    window = (jd - 7 * 365.25, jd + 26 * 365.25)
    ctx, bs = _ctx_and_boundaries("yogini", jd, lat, lon, DEFAULTS, 300, 1, window)
    env = _env("yogini", jd, lat, lon, DEFAULTS, 300, 1, window, ctx.tree)
    e = 121125
    c.eq("D-03 widened: Ulkā .. Bhadrikā, r_b 0..7", [(b["md"]["key"], ctx.r_b(b)) for b in bs],
         list(zip(["Ulka", "Siddha", "Sankata", "Mangala", "Pingala", "Dhanya", "Bhramari", "Bhadrika"], range(8))))
    c.eq("D-03 widened: J_b = {e} for every boundary", [ctx.jumps(b) for b in bs], [[e]] * 8)
    c.eq("D-03 widened: y_b(e) - y_b(e - 1), whole years (s_b = -1 for r_b 6 and 7)",
         [round(dw.counterpart_year(ctx, b, e) - dw.counterpart_year(ctx, b, e - 1)) for b in bs], [15] * 6 + [-21] * 2)
    n, full = _checks(c, "D-03", ctx, bs, env, 3)
    c.eq("D-03 both sides of the edge recomputed, every boundary in full", (n >= 10, full), (True, 8))
    # the same edge under balanceMethod = 'time' (DA §3.5: one ingress and egress per run, at its anchor), from the
    # D-03 birth (the edge at k = +121125, anchor e) and from it 4 minutes later (the edge at k = -118875, anchor e - 1)
    time = d.settings_with({"dasha.balanceMethod": "time"})
    for t in (jd, jd + 240000 / MS):
        for s in ("vimshottari", "yogini", "ashtottari"):
            label = "D-03 time %s %+d ms" % (s, round((t - jd) * MS))
            ctx, bs = _ctx_and_boundaries(s, t, lat, lon, time, 300, 1, window)
            c.eq("%s: one edge, %s 0" % (label, "after" if t == jd else "before"),
                 [e > 0 for e in ctx.edges], [t == jd])
            n, full = _checks(c, label, ctx, bs, _env(s, t, lat, lon, time, 300, 1, window, ctx.tree), 6)
            c.eq("%s both sides of the edge recomputed, every boundary in full" % label, (n >= 10, full),
                 (True, len(bs)))
    jd, _ms = _birth(1987, 8, 23, 5, 34, 56, 330)
    window = (jd, jd + 40 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, DEFAULTS, 300, 1, window)
    n, full = _checks(c, "D-04", ctx, bs, _env("chara", jd, lat, lon, DEFAULTS, 300, 1, window, ctx.tree), 4)
    c.eq("D-04 both sides of the edge recomputed, every boundary in full", (n >= 40, full), (True, 8))
    jd, ms = _birth(2000, 2, 28, 23, 58, 0, 330)
    st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": _kolkata(ms)})
    window = (jd, jd + 3 * 365.25)
    ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
    n, full = _checks(c, "D-05", ctx, bs, _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree), 5)
    c.eq("D-05 both sides of the midnight recomputed, both boundaries in full", (n >= 10, full), (True, 2))
    lat, lon = NEW_YORK
    for label, birth, years, zone_years, seed in (("D-11", (2005, 3, 13, 2, 58, 0), 12, (2004, 2019), 11),
                                                   ("D-12", (2010, 11, 1, 1, 58, 0), 11, (2009, 2023), 12)):
        jd, ms = _new_york(*birth)
        zone = dict(_zone_history("America/New_York", *zone_years), birthUtcMs=ms)
        st = d.settings_with({"dasha.yearLength": "calendarYear", "calendarZone": zone})
        window = (jd, jd + years * 365.25)
        ctx, bs = _ctx_and_boundaries("chara", jd, lat, lon, st, 300, 1, window)
        n, full = _checks(c, label, ctx, bs, _env("chara", jd, lat, lon, st, 300, 1, window, ctx.tree), seed)
        c.eq("%s both sides of the DST edge recomputed, every boundary in full" % label, (n >= 10, full),
             (True, len(bs)))
    c.done()


def test_da2_refusals_and_validation():
    """DA §3.1: INVALID_INPUT for an unknown time and a polar Lagna seed; DATE_OUT_OF_RANGE for a trial instant
    outside the ephemeris; IC §6's request ranges (uncertaintySec 0..21600, depth 1..3, the window) are rejected."""
    c = Checker("DA §3.1 refusals")
    jd, lat, lon, _known = _state("reference")
    md = _first_md(dw.tree_of("vimshottari", jd, lat, lon, DEFAULTS))
    for bad in ({"U": 21601}, {"U": -1}, {"U": 1.5}, {"depth": 4}, {"depth": 0}, {"w": (md[1], md[0])},
                {"w": (jd, jd + 120 * 365.25 + 1)}):
        try:
            dw.boundary_envelope("vimshottari", jd, lat, lon, DEFAULTS, bad.get("U", 300), bad.get("depth", 1),
                                 *bad.get("w", md))
            c.eq("rejected %r" % bad, "accepted", "ValueError")
        except ValueError:
            c.eq("rejected %r" % bad, "ValueError", "ValueError")
    near_end = d.JD_MAX_USABLE - 0.001
    c.eq("a trial instant past the ephemeris", _refused(lambda: dw.boundary_envelope(
        "vimshottari", near_end, lat, lon, DEFAULTS, 300, 1, near_end - 1, near_end)), "DATE_OUT_OF_RANGE")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA3 vectors (DA §8.4)
# ---------------------------------------------------------------------------------------------------------------------


def _date_jd(s):
    """'YYYY-MM-DD hh:mm:ss.ss' UT -> JD UT."""
    date, time = s.split()
    y, m, dd = (int(x) for x in date.split("-"))
    hh, mm, ss = time.split(":")
    return swe.julday(y, m, dd, int(hh) + int(mm) / 60 + float(ss) / 3600, swe.GREG_CAL)


def test_da3_t01_text():
    """DA3-T-01 (text: PVR §16.3's antardaśā lengths, DS V-12): the Moon at Bharaṇī's start (Venus MD, elapsed 0),
    savana; the window [J + 1150, J + 1600), depth 2: VE with VE [J, J + 1200), SU [J + 1200, J + 1560),
    MO [J + 1560, J + 2160)."""
    c = Checker("DA3-T-01")
    J = 2451545.0
    tree = d._vimshottari_tree_obj(J, 13.333333333333334, 5, year_length="savana")
    got = dw.window_of(tree, J + 1150, J + 1600, 2)
    c.eq("one MD, VE [J, J + 7200)", [(p["key"], p["start_jd"], p["end_jd"]) for p in got], [("Ve", J, J + 7200)])
    kids = got[0]["children"]
    c.eq("children keys", [p["key"] for p in kids], ["Ve", "Su", "Mo"])
    for p, (a, b) in zip(kids, [(0, 1200), (1200, 1560), (1560, 2160)]):
        c.close(p["key"] + " start", p["start_jd"], J + a, 1e-9)
        c.close(p["key"] + " end", p["end_jd"], J + b, 1e-9)
    c.eq("level-2 periods carry no children", ["children" in p for p in kids], [False] * 3)
    c.done()


def test_da3_d01_ex50():
    """DA3-D-01 (from DS V-13/V-14, PVR Ex. 50): the window [2000-01-01, 2000-07-01) UT, depth 2: MA with MA-ME, MA-KE
    and MA-VE (dates to 0.01 s, as DS §6 prints them)."""
    c = Checker("DA3-D-01")
    jd = 2451662.909722222
    tree = d._vimshottari_tree_obj(jd, 302.38761203488144, 5)
    got = dw.window_of(tree, 2451544.5, 2451726.5, 2)
    c.eq("one MD, MA", [p["key"] for p in got], ["Ma"])
    tol = 0.02 * SEC
    c.close("MA start", got[0]["start_jd"], _date_jd("1995-07-28 03:57:31.29"), tol)
    c.close("MA end", got[0]["end_jd"], _date_jd("2002-07-27 23:01:39.63"), tol)
    kids = got[0]["children"]
    c.eq("children MA-ME, MA-KE, MA-VE", [p["key"] for p in kids], ["Me", "Ke", "Ve"])
    for p, (a, b) in zip(kids, [("1999-01-26 13:29:35.46", "2000-01-23 18:35:40.64"),
                                ("2000-01-23 18:35:40.64", "2000-06-20 22:06:25.13"),
                                ("2000-06-20 22:06:25.13", "2001-08-21 01:17:06.52")]):
        c.close("MA-%s start" % p["key"], p["start_jd"], _date_jd(a), tol)
        c.close("MA-%s end" % p["key"], p["end_jd"], _date_jd(b), tol)
    flat = dw.flatten(got, jd)
    c.eq("flattened: keys and beforeBirth", [(f["path"], f["before_birth"]) for f in flat],
         [(["Ma"], False), (["Ma", "Me"], True), (["Ma", "Ke"], False), (["Ma", "Ve"], False)])
    c.done()


def test_da3_t02_zero_length():
    """DA3-T-02 (text: DS V-17, C-01, C-03 on the Amitabh chart): Chara knrao, maxAgeYears 150; the window
    [inst(131.5), inst(132.5)), depth 1: Le [131, 132), Vi zero-length at 132, Li [132, 133); Cn ends at 131."""
    c = Checker("DA3-T-02")
    jd = swe.julday(1942, 10, 11, 9.5, swe.GREG_CAL)
    c.eq("jdBirthUt", jd, 2430643.8958333335)
    _hold(jd)
    st = d.settings_with({"dasha.maxAgeYears": 150})
    tree = dw.tree_of("chara", jd, 25.45, 81.85, st)
    cyc1 = [p for p in tree.periods if p["cycle"] == 1]
    c.eq("first cycle: 97 years", sum(p["years"] for p in cyc1), 97)
    cyc2 = {_vec.SIGNS[p["key"]]: p["years"] for p in tree.periods if p["cycle"] == 2}
    c.eq("second cycle (C-03)", cyc2, dict(zip("Aq Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp".split(),
                                                [3, 4, 7, 8, 9, 3, 1, 0, 1, 2, 5, 4])))
    yd = tree.model.yd
    got = dw.flatten(dw.window_of(tree, jd + 131.5 * yd, jd + 132.5 * yd, 1), jd)
    c.eq("Le, Vi (zero-length), Li", [([_vec.SIGNS[k] for k in f["path"]], f["zero_length"]) for f in got],
         [(["Le"], False), (["Vi"], True), (["Li"], False)])
    by_key = {p["key"]: p for p in tree.periods if p["cycle"] == 2}
    c.eq("years from birth", [(by_key[SIGN[s]]["start_y"], by_key[SIGN[s]]["end_y"]) for s in ("Cn", "Le", "Vi", "Li")],
         [(128, 131), (131, 132), (132, 132), (132, 133)])
    c.eq("Cn ends before the window", by_key[SIGN["Cn"]]["end_jd"] < jd + 131.5 * yd, True)
    # DA §4's rule at the zero-length instant v (derived): [v, v + yd/2) holds Vi (start = end = v >= a) and Li, not
    # Le (its end v is not > a); [v - yd/2, v) holds Le only (Vi and Li start at v, not < b).
    v = by_key[SIGN["Vi"]]["start_jd"]
    for (a, b), want in (((v, v + yd / 2), ["Vi", "Li"]), ((v - yd / 2, v), ["Le"])):
        got = dw.flatten(dw.window_of(tree, a, b, 1), jd)
        c.eq("window at the zero-length instant %s" % want, [_vec.SIGNS[f["path"][0]] for f in got], want)
    c.done()


def test_da3_d02_d03_d04():
    """DA3-D-02: a window before the first MD returns []. DA3-D-03: Chara (chara.levels 2) at depth 5 returns MDs and
    ADs only. DA3-D-04: the unknownTime state is INVALID_INPUT. And IC §6's depth range 1..5."""
    c = Checker("DA3-D-02, D-03, D-04")
    jd, lat, lon, _known = _state("reference")
    for s in dw.SYSTEMS:
        tree = dw.tree_of(s, jd, lat, lon, DEFAULTS)
        first = tree.periods[0]["start_jd"]
        c.eq("%s before the first MD" % s, dw.window_of(tree, first - 1000, first, 3), [])
        c.eq("%s via the request" % s, dw.expand_dasha_window(s, jd, lat, lon, DEFAULTS, first - 1000, first, 3), [])
    got = dw.expand_dasha_window("chara", jd, lat, lon, DEFAULTS, jd, jd + 1095.75, 5)
    c.eq("Chara depth 5: MDs with children", all(p["children"] for p in got), True)
    c.eq("Chara depth 5: ADs carry no children", [("children" in a) for p in got for a in p["children"]],
         [False] * sum(len(p["children"]) for p in got))
    ujd, ulat, ulon, known = _state("unknownTime")
    for s in dw.SYSTEMS:
        c.eq("%s unknown time" % s, _refused(lambda s=s: dw.expand_dasha_window(
            s, ujd, ulat, ulon, DEFAULTS, ujd, ujd + 10, 3, time_known=known)), "INVALID_INPUT")
    for bad in (0, 6, 2.5, True):
        try:
            dw.expand_dasha_window("vimshottari", jd, lat, lon, DEFAULTS, jd, jd + 10, bad)
            c.eq("depth %r rejected" % (bad,), "accepted", "ValueError")
        except ValueError:
            c.eq("depth %r rejected" % (bad,), "ValueError", "ValueError")
    c.done()


def _brute_window(tree, a, b, dd):
    """DA §4 from the eager tree (DS §2.4: bit-identical to the lazy expansion): the periods that meet [a, b)."""
    tree.expand(dd)

    def rec(p):
        out = {k: v for k, v in p.items() if k != "sub"}
        if p["level"] < dd:
            out["children"] = [rec(q) for q in p["sub"] if dw.meets(q, a, b)]
        return out

    return [rec(p) for p in tree.periods if dw.meets(p, a, b)]


def test_da3_union_of_expansions():
    """DA §9 item 2 (oracle twin): on the reference chart, for each system and depth 1..d, the window equals the
    eagerly expanded tree filtered by DA §4's rule, bit-identical; every returned period meets the window and a
    period of level < d has a non-empty children list. Windows: [jdUt, jdUt + 1095.75) and IC §14 line 19's
    [jdUt, jdUt + 120 x 365.25)."""
    c = Checker("DA §4 windows")
    jd, lat, lon, _known = _state("reference")
    for s in dw.SYSTEMS:
        levels = dw.tree_of(s, jd, lat, lon, DEFAULTS).levels
        for a, b in ((jd, jd + 1095.75), (jd, jd + 120 * 365.25)):
            for depth in range(1, min(levels, 3) + 1):
                got = dw.window_of(dw.tree_of(s, jd, lat, lon, DEFAULTS), a, b, depth)
                c.eq("%s [%r, %r) depth %d = eager" % (s, a, b, depth), got,
                     _brute_window(dw.tree_of(s, jd, lat, lon, DEFAULTS), a, b, min(depth, levels)))
                flat = []

                def walk(ps):
                    for p in ps:
                        flat.append(p)
                        walk(p.get("children", []))

                walk(got)
                c.eq("%s depth %d all meet" % (s, depth), all(dw.meets(p, a, b) for p in flat), True)
                c.eq("%s depth %d children non-empty below d" % (s, depth),
                     all(p["children"] for p in flat if p["level"] < depth), True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §7.2 the dump section
# ---------------------------------------------------------------------------------------------------------------------


def _case(**extra):
    jd = 2451545.0
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def _externals():
    return {k: dump._resolve(k) for k in dump.EXTERNAL}


def test_dump_section():
    """DA §7.2 (DA §9 item 3, the oracle twin row): "dasha-window-ext" is landed and computed in its place; its section
    keys are ['envelope_300', 'envelope_21600', 'window'] (the oracle twin of test/integration/dump.test.ts's row),
    each with the four systems; Env and Win keys in the spec's order; each envelope equals the request on the case's
    own trees with the spec's window, U and depth."""
    c = Checker("DA §7.2 dasha-window-ext")
    externals = _externals()
    c.eq("registered and landed", externals["dasha-window-ext"][0], dw.dasha_window_ext)
    c.eq("declared variants", externals["dasha-window-ext"][1], tuple(dw.VARIANTS["dasha-window-ext"]))
    case = _case()
    out = dump.dump_case(case, externals, dump.core_variants())
    sec = out["dasha-window-ext"]
    c.eq("present, in KEY_ORDER", ("dasha-window-ext" in out, list(out)),
         (True, [k for k in dump_registry.KEY_ORDER if k in out]))
    c.eq("section keys (oracle twin row)", list(sec), ["envelope_300", "envelope_21600", "window"])
    jd = case["jd_ut"]
    _hold(jd)
    for name, U_sec, depth in (("envelope_300", 300, 2), ("envelope_21600", 21600, 1)):
        c.eq(name + " systems", list(sec[name]), list(dw.SYSTEMS))
        for s in dw.SYSTEMS:
            env = sec[name][s]
            c.eq("%s %s keys" % (name, s), list(env), ENV_KEYS)
            c.eq("%s %s boundary keys" % (name, s), [list(b) for b in env["boundaries"]],
                 [BOUNDARY_KEYS] * len(env["boundaries"]))
            tree = dw.tree_of(s, jd, case["lat"], case["lon"], DEFAULTS)
            if name == "envelope_300":
                md = d.dasha_at(tree, jd, 1)["chain"][0]
                window = (md["start_jd"], md["end_jd"])
            else:
                window = (jd - 21 * 365.25, jd + 99 * 365.25)
            c.eq("%s %s window, depth" % (name, s), (env["start_jd"], env["end_jd"], env["depth"]),
                 window + (depth,))
            direct = _env(s, jd, case["lat"], case["lon"], DEFAULTS, U_sec, depth, window, tree)
            c.eq("%s %s = the request" % (name, s),
                 (env["edges_ms"], env["boundaries"], env["max_dev_days"]),
                 (direct["edges_ms"], direct["boundaries"], direct["max_dev_days"]))
            c.eq("%s %s edges ascending ints" % (name, s),
                 env["edges_ms"] == sorted(env["edges_ms"]) and all(type(k) is int for k in env["edges_ms"]), True)
    c.eq("window systems", list(sec["window"]), list(dw.SYSTEMS))
    for s in dw.SYSTEMS:
        win = sec["window"][s]
        c.eq("window %s keys" % s, [list(w) for w in win], [WIN_KEYS] * len(win))
        tree = dw.tree_of(s, jd, case["lat"], case["lon"], DEFAULTS)
        c.eq("window %s = the request, flattened" % s, win,
             dw.flatten(dw.window_of(tree, jd, jd + 1095.75, 3), jd))
        c.eq("window %s Chara keys are sign ints, others strings" % s,
             {type(k) for w in win for k in w["path"]}, {int} if s == "chara" else {str})
    c.eq("JSON round trip", json.loads(json.dumps(sec)), sec)
    c.done()


def test_dump_tolerance_and_variants():
    """DA §7.2: the TOLERANCE hook by the last string key name (compare.py resolves it; pieces 1e-5 d like the shifts);
    the dasha leaves and core.nodes.type are implemented (a savana patch, and a true-node patch, compute and equal the
    request under them), a leaf the section does not implement (core.ayanamsa.mode) nulls it."""
    c = Checker("DA §7.2 TOLERANCE, variants")
    head = ["dasha-window-ext", "envelope_300", "vimshottari"]
    for key in ("start_jd", "end_jd", "max_dev_days"):
        c.eq("TOLERANCE %s" % key, compare.tolerance(head + [key]), (1e-5, False))
    for key in ("jd", "shift_minus_days", "shift_plus_days"):
        c.eq("TOLERANCE boundaries %s" % key, compare.tolerance(head + ["boundaries", 3, key]), (1e-5, False))
        c.eq("TOLERANCE boundaries %s (digit string)" % key, dw.TOLERANCE(head + ["boundaries", "3", key]),
             (1e-5, False))
    c.eq("TOLERANCE boundaries pieces", compare.tolerance(head + ["boundaries", 3, "pieces", 1, 0]), (1e-5, False))
    c.eq("TOLERANCE boundaries pieces (digit strings)", dw.TOLERANCE(head + ["boundaries", "3", "pieces", "1", "0"]),
         (1e-5, False))
    c.eq("TOLERANCE window start_jd", compare.tolerance(["dasha-window-ext", "window", "chara", 0, "start_jd"]),
         (1e-5, False))
    c.eq("TOLERANCE any other float", dw.TOLERANCE(head + ["other"]), (1e-9, False))
    externals = _externals()
    case = _case()
    window = (case["jd_ut"] - 21 * 365.25, case["jd_ut"] + 99 * 365.25)
    savana = dump.dump_case(_case(dump_settings={"calc": {"dasha": {"dasha": {"yearLength": "savana"}}}}), externals,
                            dump.core_variants())["dasha-window-ext"]
    _hold(case["jd_ut"])
    st = d.settings_with({"dasha.yearLength": "savana"})
    tree = dw.tree_of("vimshottari", case["jd_ut"], case["lat"], case["lon"], st)
    direct = _env("vimshottari", case["jd_ut"], case["lat"], case["lon"], st, 21600, 1, window, tree)
    c.eq("savana patch: computed, = the request", savana["envelope_21600"]["vimshottari"]["boundaries"],
         direct["boundaries"])
    true = dump.dump_case(_case(dump_settings={"calc": {"core": {"nodes": {"type": "true"}}}}), externals,
                          dump.core_variants())["dasha-window-ext"]
    _hold(case["jd_ut"])
    tree = dw.tree_of("chara", case["jd_ut"], case["lat"], case["lon"], DEFAULTS, "true")
    direct = _env("chara", case["jd_ut"], case["lat"], case["lon"], DEFAULTS, 21600, 1, window, tree, "true")
    c.eq("core.nodes.type true: computed, = the request with the true node",
         (true["envelope_21600"]["chara"]["edges_ms"], true["envelope_21600"]["chara"]["boundaries"]),
         (direct["edges_ms"], direct["boundaries"]))
    c.eq("core.nodes.type true: Rāhu is the true node in the trees (the patch is read)",
         dw.placements(case["jd_ut"], case["lat"], case["lon"], "true")["Ra"],
         d.sidereal_body(case["jd_ut"], swe.TRUE_NODE)[0])
    nulled = dump.dump_case(_case(dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}}), externals,
                            dump.core_variants())
    c.eq("an unimplemented leaf nulls the section", nulled["dasha-window-ext"], None)
    c.done()


def _leaves(patch, prefix=""):
    return [x for k, v in patch.items()
            for x in (_leaves(v, prefix + k + ".") if isinstance(v, dict) else [(prefix + k, v)])]


def test_variant_file():
    """DA §7.2 "Variant sweeps": oracle/variants/dashaWindow.json sweeps the section ["dasha-window-ext"] with exactly
    the patches §7.2 lists (transcribed here: dasha.yearLength savana, calendarYear, trueSolarSidereal; balanceMethod
    time; vimshottari.seed lagna; vimshottari.startStar 4; ashtottari.nakshatraScheme bphs28Abhijit; chara.variant
    bphs; chara.secondCycle repeatSame; chara.ketuInSeedReverses true; chara.yearLength savana, and custom with
    customYearDays 360.25; yogini.subdivision equal; core.nodes.type true); every patch leaf is declared in VARIANTS,
    and no patch nulls the section."""
    c = Checker("DA §7.2 variant file")
    with open(os.path.join(_vec.ROOT, "oracle", "variants", "dashaWindow.json"), encoding="utf-8") as f:
        vf = json.load(f)
    c.eq("sections", vf["sections"], ["dasha-window-ext"])
    want = [[("dasha.dasha.yearLength", "savana")], [("dasha.dasha.yearLength", "calendarYear")],
            [("dasha.dasha.yearLength", "trueSolarSidereal")], [("dasha.dasha.balanceMethod", "time")],
            [("dasha.vimshottari.seed", "lagna")], [("dasha.vimshottari.startStar", 4)],
            [("dasha.ashtottari.nakshatraScheme", "bphs28Abhijit")], [("dasha.chara.variant", "bphs")],
            [("dasha.chara.secondCycle", "repeatSame")], [("dasha.chara.ketuInSeedReverses", True)],
            [("dasha.chara.yearLength", "savana")],
            [("dasha.chara.yearLength", "custom"), ("dasha.dasha.customYearDays", 360.25)],
            [("dasha.yogini.subdivision", "equal")], [("core.nodes.type", "true")]]
    got = [sorted(_leaves(p)) for p in vf["patches"]]
    c.eq("the patches of DA §7.2", sorted(got), sorted(sorted(w) for w in want))
    externals = _externals()
    for p in vf["patches"]:
        declared = dw.VARIANTS["dasha-window-ext"]
        c.eq("%s declared" % _leaves(p), [leaf for leaf, _v in _leaves(p) if leaf not in declared], [])
        out = dump.dump_case(_case(dump_settings={"calc": p}), externals, dump.core_variants())
        c.eq("%s computed (not null)" % _leaves(p), out["dasha-window-ext"] is not None, True)
    c.done()
