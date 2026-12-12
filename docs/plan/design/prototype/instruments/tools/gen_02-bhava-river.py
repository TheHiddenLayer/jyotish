#!/usr/bin/env python3
"""T1-02 Bhāva River data for every gate state (?chart=): the reference chart, the second chart, the polar birthplace
and the reference chart with its birth time unknown.

Usage (from anywhere; needs the oracle's requirements and node, as tools/gen.py; run tools/gen.py first, whose state
files this script reads):
    <venv>/bin/python -I docs/plan/design/prototype/instruments/tools/gen_02-bhava-river.py

Writes instruments/data/02-bhava-river.js (window.INST.br, CHART1), -c2.js (INST.brC2, data.js CHART2), -polar.js
(INST.brPolar, the polar state's engine chart, data/state-polar.js) and -unknown.js (INST.brUnknown). The page reads
them through K.state.page('br') (another state's data is a named error). The engine requests the instrument waits for
(INSTRUMENTS.md §5) are answered here by the independent oracle (oracle/py, Swiss Ephemeris), in the shape the
request names, so the prototype draws real values; nothing is typed by hand:

  DA1 bhavaLinks(X, reference)      per lord: rules, occupies (with the node-with-lord rule, BPHS 34.16), aspects
                                    (whole-sign graha dṛṣṭi, dignity.graha_aspects), conjunctLx, aspectsLx,
                                    rulesDusthanaFromX, reasons and the indirect reasons (star lord, dispositor);
                                    the promise of X (sign, lord, occupants, full / partial dṛṣṭi, SAV) and the matter
                                    varga for the two bhāvas the spec names (7 → D9, 10 → D10)
  DA2 dashaBoundaryEnvelope(U)      every Viṃśottarī boundary to three levels re-computed at birth ∓ U
  DA4 dashaLordRelation(a, b)       n / m counts between two lords' natal signs (transits.house)
  GO1 transitSignSpans              Guru and Śani sign spans, birth → the end of the daśā tree, each retrograde exit and
                                    re-entry its own span (transits.ledger, every crossing re-solved with its own ΔT)
  GO2 gocaraAspectSpans             per target sign: spans of occupying and of aspecting (Ju 5/7/9, Sa 3/7/10)
  GO3 doubleTransitSpans            per target sign: where both relate (variant `X` only)
  stats                             the shares T1-02 quotes as measured (solid lords per level, all three levels
                                    solid, Guru and Śani passages that stutter), computed per chart by river_stats
  zone                              where the engine resolved the offset from the IANA database: the zone's UTC
                                    offset over the cycle (zone_spans, Python zoneinfo), so the page writes every
                                    instant at its own offset without an Intl formatter at load; the offset at birth is
                                    checked against the engine's, and the page checks every span against Intl

The bhāva kāraka of DA1 (BPHS 32.31–34) is NOT generated: neither the oracle nor the engine carries a kāraka table,
and this script never types an astrological value. The matter varga is generated only for X = 7 and X = 10, the two
pairs INSTRUMENTS.md states; for the other ten bhāvas the row is omitted (never a placeholder).

Per state, the chart's tolerance U is its intake record (APP.library.timeConfidence: c1 "±15m", c2 "exact") resolved by
the oracle's rule (sensitivity.resolve_uncertainty), else the app setting the engine used (the polar chart has no
record: 300 s, checked against ChartResult.sensitivity). A Lagna the engine could not test for stability
(SENSITIVITY_LAGNA_POLAR) forces the reference to Candra (T1-02 States), with the engine's own words.

Unknown birth time (T1-02 States, unknown-time S4): the engine's noon tree is never used. The candidate chooser draws,
per Viṃśottarī candidate of unknownTime.dashaCandidates (engine), every Mahādaśā boundary as the range it can take over
the candidate's birth window: the oracle computes the tree at both ends of the window (at a nakṣatra boundary, the
limit with the seed exactly at the boundary), the md1 bounds are checked against the engine's, and the boundary itself
against the oracle's own Moon (bisection, T-TIME 1 s).

Cross-checks against the engine JSON and the kit's generated data (data/natal.js, data/slow.js, data/state-*.js) run on
every generation; the script exits 1 if any fails, and each file's meta.ok carries its result (the page fails closed).
"""

import importlib
import json
import os
import subprocess
import sys
import time

import swisseph as swe

HERE = os.path.dirname(os.path.abspath(__file__))
INST = os.path.dirname(HERE)
PROTO = os.path.dirname(INST)
REPO = os.path.normpath(os.path.join(PROTO, "..", "..", "..", ".."))
OUT = os.path.join(INST, "data", "02-bhava-river%s.js")  # "" (ref), "-c2", "-polar", "-unknown"
VAR = {"ref": "br", "c2": "brC2", "polar": "brPolar", "unknown": "brUnknown"}
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "oracle", "py"))
sys.path.insert(0, os.path.join(REPO, "oracle"))

# the kit generator (tools/gen.py: engine_json, delta_t, set_dt, node_cmd; read-only reuse) and the oracle's modules are
# loaded from the paths above, so they are imported once those paths are in place
kit = importlib.import_module("gen")
astro = importlib.import_module("astro")
dashas = importlib.import_module("dashas")
dignity = importlib.import_module("dignity")
sensitivity = importlib.import_module("sensitivity")
strength = importlib.import_module("strength")
transits = importlib.import_module("transits")
vargas = importlib.import_module("vargas")

HEADER = "/* generated by tools/gen_02-bhava-river.py, do not edit */\n"
SEC = 1.0 / 86400.0
PLANETS = list(astro.PLANETS)  # Su Mo Ma Me Ju Ve Sa Ra Ke
NODES = ("Ra", "Ke")
U_PRESETS = [5, 15, 30, 60]  # sensitivity.TIME_ACCURACY_PRESETS without 0 (as tools/gen.py SENS_U)
DUSTHANA = (6, 8, 12)
RELATION_UP = (1, 4, 5, 7, 9, 10, 11)  # kendra (1 4 7 10), trikoṇa (1 5 9), 11th: BPHS 52–60, one condition of several
MATTER_VARGA = {7: "D9", 10: "D10"}  # INSTRUMENTS.md T1-02 "D9 for 7, D10 for 10; BPHS 7" (the only pairs it states)
TRANSIT_BODIES = ["Ju", "Sa"]

CHECKS = []


SKIPPED = []  # checks this chart cannot run (named in meta.skipped, never counted as passed)

# The words under each bhāva's name (the promise card's and the X list's titles): a selection, in order, from the
# significations BPHS ch. 11 (Bhāvavivecana, R. Santhanam's translation) lists for each house. Labels, like the shipped
# BHAVA_NAME (components.js); no value is computed from them.
BHAVA_GLOSS = {"source": "BPHS 11 (Bhāvavivecana), R. Santhanam tr.: a selection of the significations listed",
               "bhava": [None, "physique, appearance, nature", "wealth, grains, family", "valour, servants, brothers",
                         "conveyances, mother, lands, house", "learning, knowledge, progeny",
                         "maternal uncle, enemies, ulcers", "wife, travel, trade", "longevity, battle, forts",
                         "fortune, religion, pilgrimage", "royalty, profession, honour, father",
                         "income, gains", "expenditure"]}


def check(name, n, max_err, tol, unit, ok=None):
    ok = (max_err <= tol) if ok is None else ok
    CHECKS.append({"name": name, "n": n, "maxErr": max_err, "tol": tol, "unit": unit, "ok": bool(ok)})
    sys.stderr.write("[gen02] %s %-52s n=%-5d max=%-12.4g tol=%g %s\n" % ("ok " if ok else "FAIL", name, n, max_err,
                                                                         tol, unit))


def engine_side():
    """The engine JSON (data.js), APP (shell), core.js SIGN_LORD (the prototype's catalog), and per state the kit's
    generated oracle tree (natal.vimshottari) and slow series (Ju, Sa sign events), plus the engine charts of the polar
    and unknown states (data/state-*.js, written by tools/gen.py from tools/engine.mjs)."""
    E = kit.engine_json()
    js = ("global.window={};const fs=require('fs');for(const f of process.argv.slice(1))eval(fs.readFileSync(f,'utf8'));"
          "const I=window.INST,S=I.states;const sl=(o)=>({events:o.events.filter(e=>e.body==='Ju'||e.body==='Sa'),"
          "range:[o.startJdUt,o.endJdUt]});"
          "process.stdout.write(JSON.stringify({fixtures:window.APP.library,signLord:window.J.SIGN_LORD,"
          "ref:{natal:I.natal.vimshottari,slow:sl(I.slow)},"
          "c2:{natal:S.c2.natal.vimshottari,slow:sl(S.c2.slow),stateOk:S.c2.ok},"
          "polar:{engine:S.polar.engine,natal:S.polar.natal.vimshottari,slow:sl(S.polar.slow),stateOk:S.polar.ok},"
          "unknown:{engine:S.unknown.engine,stateOk:S.unknown.ok}}))")
    cmd, env = kit.node_cmd()
    D = os.path.join(INST, "data")
    files = [os.path.join(PROTO, "data.js"), os.path.join(PROTO, "fixtures.js"), os.path.join(PROTO, "js", "core.js"),
             os.path.join(D, "natal.js"), os.path.join(D, "slow.js")]
    for k in ("c2", "polar", "unknown"):
        files += [os.path.join(D, "state-%s.js" % k), os.path.join(D, "state-%s-slow.js" % k)]
    out = subprocess.run(cmd + ["-e", js] + files, check=True, capture_output=True, env=env)
    return E, json.loads(out.stdout)


def house(ref_sign, sign):
    """The engine's inclusive count h(A, S) = ((S − A) mod 12) + 1 (oracle transits.house, T §0.1)."""
    return transits.house(ref_sign, sign)


def sign_at(ref_sign, k):
    """The sign that is the k-th counted inclusively from ref_sign (inverse of house; asserted below)."""
    s = (ref_sign + k - 1) % 12
    assert house(ref_sign, s) == k
    return s


def ordn(n):
    return "%d%s" % (n, "st" if n == 1 else "nd" if n == 2 else "rd" if n == 3 else "th")


# ------------------------------------------------------------------------------------------------ DA1


def bhava_links(C, signs, ref, ref_sign, X, sav, nak_of, var_signs):
    S = sign_at(ref_sign, X)
    LX = dignity.LORD[S]
    lx_sign = signs[LX]
    occ = [g for g in PLANETS if signs[g] == S]
    full = [g for g in PLANETS if dignity.graha_aspects(g, signs[g], S)]
    partial = [[a["from"], a["grade"]] for a in C["dignity"]["grahaAspects"] if a["toSign"] == S and a["grade"] < 1]
    lords = {}
    for g in PLANETS:
        rules = dignity.LORD[S] == g  # node co-lordship (dignity.CO_LORDS) applies only under its variant: not here
        # (its effect is reported per X in coLordVariant below, never drawn)
        occupies = signs[g] == S
        node_with_lord = g in NODES and g != LX and signs[g] == lx_sign and not occupies  # BPHS 34.16
        aspects = dignity.graha_aspects(g, signs[g], S)
        conj_lx = g != LX and signs[g] == lx_sign
        asp_lx = g != LX and dignity.graha_aspects(g, signs[g], lx_sign)
        rail = None
        for k in DUSTHANA:
            if dignity.LORD[sign_at(S, k)] == g:
                rail = k
        reasons = []
        if rules:
            reasons.append({"kind": "rules", "text": "%s rules %d (%s)" % (g, X, SIGN_ABBR[S]), "source": "whole sign"})
        if occupies:
            reasons.append({"kind": "occupies", "text": "%s occupies %d (%s)" % (g, X, SIGN_ABBR[S]),
                            "source": "whole sign"})
        if node_with_lord:
            reasons.append({"kind": "nodeWithLord", "text": "%s is with %s, the lord of %d, in %s: counts as occupying"
                            % (g, LX, X, SIGN_ABBR[lx_sign]), "source": "BPHS 34.16"})
        if aspects:
            reasons.append({"kind": "aspects", "text": "%s in %s casts full dṛṣṭi on %d (%s), its %s sign"
                            % (g, SIGN_ABBR[signs[g]], X, SIGN_ABBR[S], ordn(house(signs[g], S))),
                            "source": "BPHS 26.2–5"})
        if conj_lx and not node_with_lord:
            reasons.append({"kind": "conjunctLx", "text": "%s is with %s, the lord of %d, in %s"
                            % (g, LX, X, SIGN_ABBR[lx_sign]), "source": "whole sign"})
        if asp_lx:
            reasons.append({"kind": "aspectsLx", "text": "%s casts full dṛṣṭi on %s, the lord of %d, in %s"
                            % (g, LX, X, SIGN_ABBR[lx_sign]), "source": "BPHS 26.2–5"})
        if rail:
            reasons.append({"kind": "rail", "text": "%s rules %s, the %s from %d" % (
                g, " and ".join(SIGN_ABBR[s] for s in range(12) if dignity.LORD[s] == g and house(S, s) == rail),
                ordn(rail), X), "source": "dusthāna from X"})
        tier = "solid" if (rules or occupies or node_with_lord) else "tint" if (aspects or conj_lx or asp_lx) else "empty"
        why = ("rules" if rules else "occupies" if (occupies or node_with_lord) else "aspects" if aspects
               else "conjunctLx" if conj_lx else "aspectsLx" if asp_lx else None)
        # indirect reasons (never drawn; listed on hover): the star lord and the dispositor tied to X
        indirect = []
        sl = dashas.vim_lord_of_nak(nak_of[g])
        if sl != g and (sl == LX or signs[sl] == S):
            indirect.append({"kind": "starLord", "text": "star lord %s %s" % (sl, "rules %d" % X if sl == LX else
                                                                              "occupies %d" % X)})
        disp = dignity.LORD[signs[g]]
        if disp != g and (disp == LX or signs[disp] == S):
            indirect.append({"kind": "dispositor", "text": "dispositor %s %s" % (disp, "rules %d" % X if disp == LX
                                                                                 else "occupies %d" % X)})
        lords[g] = {"tier": tier, "why": why, "rules": rules, "occupies": occupies, "nodeWithLord": node_with_lord,
                    "aspects": aspects, "conjunctLx": conj_lx, "aspectsLx": asp_lx, "rail": rail, "reasons": reasons,
                    "indirect": indirect}
    # the node co-lordship variant (dignity.CO_LORDS: Sc Ma + Ke, Aq Sa + Ra), which this generator leaves OFF (spec
    # T1-02 SOLID: "node co-lordship only under its variant"): what it would change for X, so the page can name it
    co = []
    for g in NODES:
        own = [s for s, pair in dignity.CO_LORDS.items() if g in pair]
        co_rules = S in own
        co_rail = None
        for k in DUSTHANA:
            if sign_at(S, k) in own:
                co_rail = k
        if co_rules or co_rail:
            co.append({"g": g, "rules": co_rules, "rail": co_rail,
                       "signs": [SIGN_ABBR[s] for s in own]})
    mv = None
    if X in MATTER_VARGA:
        key = MATTER_VARGA[X]
        vref = var_signs[key]["As"] if ref == "lagna" else var_signs[key]["Mo"]
        vs = sign_at(vref, X)
        vl = dignity.LORD[vs]
        mv = {"varga": key, "refSign": vref, "xSign": vs, "lord": vl, "lordSign": var_signs[key][vl],
              "house": house(vref, var_signs[key][vl]), "source": "BPHS 7 (INSTRUMENTS.md T1-02)"}
    return {"x": X, "sign": S, "lord": LX, "lordSign": lx_sign, "lordHouse": house(ref_sign, lx_sign),
            "houseFromLagna": house(signs["As"], S), "occupants": occ, "fullDrishti": full, "partialDrishti": partial,
            "sav": sav[S], "matterVarga": mv, "lords": lords, "coLordVariant": co}


SIGN_ABBR = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]


# ------------------------------------------------------------------------------------------------ GO1-GO3


def transit_events(t0, t1):
    """Ju and Sa sign crossings on (t0, t1): a rough ledger per ≤ 60-year window, then each crossing re-solved with the
    ΔT of its own instant (as tools/gen.py does for slow.js). Returns (initial signs at t0, events)."""
    rough = []
    initial = None
    a = t0
    while a < t1:
        b = min(t1, a + 60 * 365.25)
        kit.set_dt(a)
        astro.init()
        L = transits.ledger(a, b, bodies=TRANSIT_BODIES)
        if initial is None:
            initial = {r["body"]: r for r in L["initial"]}
            basis = L["basis"]
        rough += [e for e in L["events"] if e["kind"] == "sign"]
        a = b
    kit.delta_t([e["jdUt"] for e in rough])
    events, lost, moved = [], 0, 0.0
    for e in rough:
        kit.set_dt(e["jdUt"])
        astro.init()
        lo, hi = max(t0, e["jdUt"] - 2.0), min(t1, e["jdUt"] + 2.0)
        cand = [x for x in transits.ledger(lo, hi, bodies=[e["body"]])["events"]
                if x["kind"] == "sign" and x.get("to") == e.get("to")]
        if not cand:
            lost += 1
            events.append(e)
            continue
        x = min(cand, key=lambda c: abs(c["jdUt"] - e["jdUt"]))
        moved = max(moved, abs(x["jdUt"] - e["jdUt"]))
        events.append(x)
    events.sort(key=lambda x: (x["jdUt"], TRANSIT_BODIES.index(x["body"])))
    check("transit sign crossings re-solved with own ΔT", len(events), lost, 0, "lost")
    sys.stderr.write("[gen02]     ΔT re-solve moved crossings by up to %.3f s\n" % (moved / SEC))
    return initial, events, basis


def sign_spans(body, initial, events, t0, t1):
    """GO1: half-open sign spans [start, end) of one body; the first starts at t0 (birth), the last ends at t1."""
    out = []
    cur = initial[body]["sign"]
    start, entry = t0, "birth"
    for e in events:
        if e["body"] != body:
            continue
        if e["from"] != cur:
            raise SystemExit("GO1: %s crossing at %r leaves %d, expected %d" % (body, e["jdUt"], e["from"], cur))
        out.append({"sign": cur, "start": start, "end": e["jdUt"], "entry": entry, "exit": e.get("motion")})
        cur, start, entry = e["to"], e["jdUt"], e.get("motion")
    out.append({"sign": cur, "start": start, "end": t1, "entry": entry, "exit": "end"})
    return out


def relate(body, sign, target):
    """GO2 relation of a transit sign to a target sign: occupy, or the whole-sign graha dṛṣṭi of dignity.graha_aspects
    (Ju 5/7/9, Sa 3/7/10), or None."""
    if sign == target:
        return "occupy"
    if dignity.graha_aspects(body, sign, target):
        return "aspect"
    return None


def intersect(a, b):
    out = []
    i = j = 0
    while i < len(a) and j < len(b):
        s, e = max(a[i][0], b[j][0]), min(a[i][1], b[j][1])
        if s < e:
            out.append([s, e])
        if a[i][1] < b[j][1]:
            i += 1
        else:
            j += 1
    return out


def merge(spans):
    out = []
    for s, e in sorted(spans):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out


# ------------------------------------------------------------------------------------------------ main


def flat_tree(nodes, depth=1):
    """[(path, start, end)] depth-first, from the oracle's legacy tree {lord, start_jd, end_jd, sub}."""
    out = []

    def walk(ns, path):
        for n in ns:
            p = path + [n["lord"]]
            out.append((p, n["start_jd"], n["end_jd"]))
            if n.get("sub"):
                walk(n["sub"], p)
    walk(nodes, [])
    return out


def parse_record(conf):
    """An intake time-confidence record ("exact", "±15m") as minutes (the oracle's TIME_ACCURACY_PRESETS)."""
    if conf == "exact":
        return 0
    if conf.startswith("±") and conf.endswith("m"):
        return int(conf[1:-1])
    raise SystemExit("tolerance: unreadable intake record %r" % (conf,))


def tolerance_of(key, C, side):
    """The chart's U: its intake record (fixtures timeConfidence) resolved by the oracle's rule, else the app setting
    the engine used (checked against ChartResult.sensitivity.uncertaintySec)."""
    rec = side["fixtures"]["timeConfidence"].get({"ref": "c1", "c2": "c2"}.get(key, ""), None)
    u_min = parse_record(rec) if rec is not None else None
    u_sec, u_src = sensitivity.resolve_uncertainty(u_min, sensitivity.DEFAULT_UNCERTAINTY_SEC)
    es = C.get("sensitivity")
    if rec is None:
        check("tolerance: the app setting = engine sensitivity.uncertaintySec", 1,
              0 if es and es["uncertaintySec"] == u_sec and es["uncertaintySource"] == u_src else 1, 0, "mismatches")
        record = "app setting %d s (no intake record)" % u_sec
    else:
        check("tolerance parsed from the intake record", 1, 0 if u_sec == u_min * 60 and u_src == "chart" else 1, 0,
              "mismatches")
        record = "intake %s (APP.library.timeConfidence)" % rec
    if u_sec % 60:
        raise SystemExit("tolerance: %d s is not whole minutes" % u_sec)
    return {"uMin": u_sec // 60, "uncertaintySec": u_sec, "source": u_src, "record": record, "exact": u_sec == 0}


def da2(case, base, U):
    """DA2 at ∓U minutes: the shift of every boundary of the 3-level tree (one value, the deviation checked)."""
    jd = case["jd_ut"]
    sh = {}
    for sg in (-1, 1):
        c2 = dict(case)
        c2["jd_ut"] = jd + sg * U * 60.0 * SEC
        t2 = flat_tree(dashas.vimshottari_levels(c2, depth=3))
        if [x[0] for x in t2] != [x[0] for x in base]:
            raise SystemExit("DA2: the tree at %+d min has a different structure" % (sg * U))
        sh[sg] = [b[1] - a[1] for a, b in zip(base, t2)] + [t2[-1][2] - base[-1][2]]  # every start + the end
    dev = max(max(abs(x - sh[-1][0]) for x in sh[-1]), max(abs(x - sh[1][0]) for x in sh[1]))
    swe.set_delta_t_userdef(case["delta_t"])
    astro.init()
    return {"uMin": U, "minusDays": sh[-1][0], "plusDays": sh[1][0], "boundaries": len(sh[1]), "maxDevDays": dev}, dev


def gen_chart(key, C, side, cname):
    """INST.br (or brC2 / brPolar) for one chart with a known birth time."""
    S = side[key]
    pl = C["input"]["place"]
    jd = C["time"]["jdUt"]
    case = {"id": key, "jd_ut": jd, "lat": pl["lat"], "lon": pl["lon"], "alt": pl["elevation"],
            "tz_offset_hours": C["time"]["offsetMinutes"] / 60.0, "delta_t": kit.delta_t([jd])[0]}
    swe.set_delta_t_userdef(case["delta_t"])
    astro.init()
    if key != "ref":
        check("the kit's state file for %s passed its own cross-checks (gen.py)" % key, 1, 0 if S["stateOk"] else 1, 0,
              "failures")

    # natal signs (oracle) and the engine's
    pos = {g: astro.body_position(jd, g) for g in PLANETS}
    lons = {g: pos[g]["lon"] for g in PLANETS}
    signs = {g: astro.sign_index(lons[g]) for g in PLANETS}
    asc = astro.lagna(jd, case["lat"], case["lon"])
    signs["As"] = astro.sign_index(asc)
    nak_of = {g: astro.nakshatra_pada(lons[g])["index"] for g in PLANETS}
    e = max([abs(((lons[g] - C["bodies"][g]["lon"] + 180.0) % 360.0) - 180.0) for g in PLANETS]
            + [abs(((asc - C["lagna"]["lon"] + 180.0) % 360.0) - 180.0)])
    check("natal longitudes (9 grahas, Lagna) vs %s" % cname, 10, e, 1e-6, "deg")
    bad = sum(1 for g in PLANETS if signs[g] != C["bodies"][g]["sign"]) + (signs["As"] != C["lagna"]["sign"])
    bad += sum(1 for g in PLANETS if nak_of[g] != C["bodies"][g]["nakshatra"]["index"])
    check("natal signs, Lagna sign, nakṣatras vs %s" % cname, 19, bad, 0, "mismatches")
    bad = sum(1 for g in PLANETS if house(signs["As"], signs[g]) != C["houses"]["houseOf"][g])
    check("houses from Lagna (transits.house) vs %s.houses.houseOf" % cname, 9, bad, 0, "mismatches")
    bad = sum(1 for s_ in range(12) if dignity.LORD[s_] != side["signLord"][s_])
    check("sign lords: oracle dignity.LORD vs core.js SIGN_LORD", 12, bad, 0, "mismatches")
    eng_full = {(a_["from"], a_["toSign"]) for a_ in C["dignity"]["grahaAspects"] if a_["grade"] == 1}
    mine = {(g, s_) for g in PLANETS for s_ in range(12) if dignity.graha_aspects(g, signs[g], s_)}
    check("full graha dṛṣṭi (dignity.graha_aspects) vs %s grade 1" % cname, 108, len(eng_full ^ mine), 0, "mismatches")
    nodes_rule = C["settings"]["jaimini"]["drishti"]["nodes"]
    check("node dṛṣṭi rule is the oracle's (jaimini.drishti.nodes)", 1, 0 if nodes_rule == "seventhOnly" else 1, 0,
          "mismatches")
    av = strength.ashtakavarga_full({**{g: signs[g] for g in PLANETS}, "La": signs["As"]})
    sav = av["sav"]
    check("SAV per sign vs %s.ashtakavarga.sav" % cname, 12, sum(1 for a_, b_ in zip(sav, C["ashtakavarga"]["sav"])
                                                                if a_ != b_), 0, "mismatches")
    var_signs = {}
    bad = n = 0
    for vk in sorted(set(MATTER_VARGA.values())):
        var_signs[vk] = {g: vargas.varga_sign(lons[g], vk) for g in PLANETS}
        var_signs[vk]["As"] = vargas.varga_sign(asc, vk)
        for g, s_ in var_signs[vk].items():
            n += 1
            bad += s_ != C["vargas"]["charts"][vk]["positions"][g]["sign"]
    check("matter-varga signs (D9, D10) vs %s.vargas" % cname, n, bad, 0, "mismatches")

    tol = tolerance_of(key, C, side)
    # a Lagna the engine could not test for stability near the pole: the reference is Candra (T1-02 States)
    es = C.get("sensitivity")
    forced = None
    if es is not None and not es["lagnaComputed"]:
        w = [x for x in C["warnings"] if x["code"] == "SENSITIVITY_LAGNA_POLAR"]
        check("Lagna not computed: the engine says why (SENSITIVITY_LAGNA_POLAR)", 1, 0 if len(w) == 1 else 1, 0,
              "mismatches")
        forced = {"ref": "candra", "code": w[0]["code"], "message": w[0]["message"], "source": w[0]["source"]}

    # Viṃśottarī to three levels (the instrument's tree, the kit's natal.vimshottari) and DA2 at ∓U for every preset
    swe.set_delta_t_userdef(case["delta_t"])
    astro.init()
    base = flat_tree(dashas.vimshottari_levels(case, depth=3))
    nat = []

    def walk(ps):
        for p in ps:
            nat.append((p["path"], p["startJdUt"], p["endJdUt"]))
            walk(p.get("children", []))
    walk(S["natal"]["periods"])
    e = max(max(abs(a_[1] - b_[1]), abs(a_[2] - b_[2])) for a_, b_ in zip(base, nat))
    bad = (len(base) != len(nat)) + sum(1 for a_, b_ in zip(base, nat) if a_[0] != b_[0])
    check("Viṃśottarī 3 levels = the kit's natal tree (paths)", len(base), bad, 0, "mismatches")
    check("Viṃśottarī 3 levels = the kit's natal tree (times)", len(base), e / SEC, 1e-6, "s")

    # contiguity: children tile their parent; siblings meet (walked on the tree itself: a lord's path is not unique,
    # the second cycle repeats the first MD's lord)
    def tiles(ns):
        g = max([abs(ns[k]["end_jd"] - ns[k + 1]["start_jd"]) for k in range(len(ns) - 1)] or [0.0])
        for n_ in ns:
            if n_.get("sub"):
                g = max(g, abs(n_["sub"][0]["start_jd"] - n_["start_jd"]), abs(n_["sub"][-1]["end_jd"] - n_["end_jd"]),
                        tiles(n_["sub"]))
        return g
    gap = tiles(dashas.vimshottari_levels(case, depth=3))
    check("daśā boundaries contiguous (3 levels)", len(base), gap / SEC, 1e-3, "s")
    env = {}
    for U in sorted(set(U_PRESETS + ([tol["uMin"]] if tol["uMin"] else []))):
        env["U%d" % U], dev = da2(case, base, U)
        # every boundary shifts by the same amount (the seed fixes the whole sequence): stored once, the deviation
        # checked over all boundaries; a non-uniform envelope would fail this check and withhold the drawing
        check("DA2 ±%d min: one shift for every boundary" % U, env["U%d" % U]["boundaries"], dev / SEC, 1.0, "s")
    if not tol["uMin"]:
        env["U0"] = {"uMin": 0, "minusDays": 0.0, "plusDays": 0.0, "boundaries": len(base) + 1, "maxDevDays": 0.0}
    # the rate: DA2 at ±1 min (the header's "d per +1 min" when no envelope is drawn), against the engine's
    # seedSensitivity.daysPerMinute where the engine reports one
    r1, dev = da2(case, base, 1)
    rate = {"plusDays": r1["plusDays"], "minusDays": r1["minusDays"], "perMin": (r1["plusDays"] - r1["minusDays"]) / 2}
    ss = C["dashas"]["vimshottari"].get("seedSensitivity")
    if ss is not None:
        check("DA2 rate ±1 min vs engine seedSensitivity.daysPerMinute", 1, abs(rate["perMin"] - ss["daysPerMinute"]),
              0.01, "d/min")
    else:
        SKIPPED.append({"name": "DA2 rate ±1 min vs engine seedSensitivity.daysPerMinute",
                        "why": "the engine reports no seedSensitivity for this chart"})
        sys.stderr.write("[gen02] skip DA2 rate ±1 min vs engine seedSensitivity.daysPerMinute (none reported)\n")

    # DA1 for both references and every X
    ref_sign = {"lagna": signs["As"], "candra": signs["Mo"]}
    links = {r: {str(X): bhava_links(C, signs, r, ref_sign[r], X, sav, nak_of, var_signs) for X in range(1, 13)}
             for r in ref_sign}
    solid = sum(1 for r in links for X in links[r] for g in PLANETS if links[r][X]["lords"][g]["tier"] == "solid")
    sys.stderr.write("[gen02]     DA1: %d of %d (ref, X, lord) solid\n" % (solid, 2 * 12 * 9))
    bad = sum(1 for X in range(1, 13) for g in PLANETS
              if links["lagna"][str(X)]["lords"][g]["occupies"] != (C["houses"]["houseOf"][g] == X))
    check("DA1 occupies (from Lagna) vs %s.houses.houseOf" % cname, 108, bad, 0, "mismatches")

    # DA4 between every ordered pair of lords
    rel = {}
    for a_ in PLANETS:
        for b_ in PLANETS:
            n_, m_ = house(signs[a_], signs[b_]), house(signs[b_], signs[a_])
            glyph = None if a_ == b_ else "down" if n_ in DUSTHANA else "up" if n_ in RELATION_UP else None
            rel[a_ + b_] = {"n": n_, "m": m_, "glyph": glyph}

    # GO1-GO3 from birth to the end of the tree
    t_end = max(b_[2] for b_ in base)
    initial, events, basis = transit_events(jd, t_end)
    bad = sum(1 for b_ in TRANSIT_BODIES if initial[b_]["sign"] != C["bodies"][b_]["sign"])
    check("transit signs at birth vs %s natal signs" % cname, 2, bad, 0, "mismatches")
    lo, hi = S["slow"]["range"]
    kit_ev = [x for x in S["slow"]["events"] if x["kind"] == "sign" and x["jdUt"] < hi]
    mine_ev = [x for x in events if x["jdUt"] < hi]
    e = max([abs(a_["jdUt"] - b_["jdUt"]) for a_, b_ in zip(kit_ev, mine_ev)] or [0.0])
    bad = (len(kit_ev) != len(mine_ev)) + sum(1 for a_, b_ in zip(kit_ev, mine_ev) if (a_["body"], a_["to"]) !=
                                              (b_["body"], b_["to"]))
    check("Ju, Sa crossings vs the kit's slow series, first %d y" % round((hi - lo) / 365.25), len(mine_ev), bad, 0,
          "mismatches")
    check("Ju, Sa crossing times vs the kit's slow series", len(mine_ev), e / SEC, 1e-3, "s")
    spans = {b_: sign_spans(b_, initial, events, jd, t_end) for b_ in TRANSIT_BODIES}
    gap = max(abs(sp[k]["end"] - sp[k + 1]["start"]) for sp in spans.values() for k in range(len(sp) - 1))
    check("GO1 spans tile birth → end of the tree", sum(len(x) for x in spans.values()), gap, 0, "days")
    go2, go3 = {}, {}
    for Sg in range(12):
        go2[str(Sg)] = {}
        rel_spans = {}
        for b_ in TRANSIT_BODIES:
            rows = []
            for k, sp in enumerate(spans[b_]):
                r = relate(b_, sp["sign"], Sg)
                if r:
                    rows.append({"start": sp["start"], "end": sp["end"], "kind": r, "sign": sp["sign"],
                                 "nth": house(sp["sign"], Sg), "span": k, "entry": sp["entry"], "exit": sp["exit"]})
            go2[str(Sg)][b_] = rows
            rel_spans[b_] = merge([[x["start"], x["end"]] for x in rows])
        go3[str(Sg)] = intersect(rel_spans["Ju"], rel_spans["Sa"])
    stut = {}
    for b_ in TRANSIT_BODIES:  # passages that stutter: a sign entered more than once in a row of spans
        entries = [sp["sign"] for sp in spans[b_]]
        stut[b_] = sum(1 for k in range(2, len(entries)) if entries[k] == entries[k - 2])
    sys.stderr.write("[gen02]     GO1 spans Ju %d, Sa %d; re-entries Ju %d, Sa %d\n"
                     % (len(spans["Ju"]), len(spans["Sa"]), stut["Ju"], stut["Sa"]))
    stats = river_stats(base, links, spans, jd, t_end)
    # the stack (T1-02 3-second read): per reference and X, the dates where the running MD, AD and PD lords are all
    # SOLID for X (rules or occupies), from birth; contiguous PDs merge. Their pooled share equals river_stats'
    for r in links:
        for X in links[r]:
            links[r][X]["allThree"] = all_three(base, links[r][X], jd, t_end)
        tot = sum(b_ - a_ for X in links[r] for a_, b_ in links[r][X]["allThree"])
        check("the stack spans (%s) = river_stats allThreeSolid" % r, sum(len(links[r][X]["allThree"]) for X in links[r]),
              abs(round(100.0 * tot / (12 * (t_end - jd)), 2) - stats["allThreeSolid"][r]), 0.011, "%")
    sys.stderr.write("[gen02]     shares: solid by level %s; all three %s; stutter Ju %s, Sa %s\n" % (
        stats["solidByLevel"]["lagna"], stats["allThreeSolid"]["lagna"], stats["stutter"]["Ju"]["share"],
        stats["stutter"]["Sa"]["share"]))
    # the zone's offsets over the cycle (2 years either side: the birth view, a window clamped at either end)
    zone = None
    tz_ = C["time"].get("zone")
    if str(C["time"].get("offsetSource") or "").startswith("iana") and tz_:
        t_lo = min(b_[1] for b_ in base) - 2 * 365.25
        z_spans, z_from, z_to = zone_spans(tz_, t_lo, t_end + 2 * 365.25)
        ms_b = round((jd - 2440587.5) * 86400000.0)
        at_birth = [o for s_, o in z_spans if s_ <= ms_b][-1]
        check("zone offset at birth (%s, zoneinfo) vs %s.time.offsetMinutes" % (tz_, cname), 1,
              abs(at_birth - C["time"]["offsetMinutes"]), 0, "min")
        zone = {"name": tz_, "source": "Python zoneinfo, IANA tzdata %s (engine %s)" % (
            tzdata_version(), C["time"].get("tzdataVersion", "?")), "from": z_from, "to": z_to, "spans": z_spans}
        sys.stderr.write("[gen02]     zone %s: %d offsets over the cycle\n" % (tz_, len(z_spans)))
    return {
        "chart": cname,
        "jdBirthUt": jd,
        "zone": zone,
        "tEndJdUt": t_end,
        "tolerance": tol,
        "refForced": forced,
        "basis": {"houses": C["settings"]["core"]["houses"]["rasiChart"], "drishtiNodes": nodes_rule,
                  "nodesTag": nodes_tag(nodes_rule),
                  "coLords": {SIGN_ABBR[k]: list(v) for k, v in dignity.CO_LORDS.items()},
                  "bavVariant": C["settings"]["strength"]["ashtakavarga"]["bavVariant"],
                  "savIncludesLagna": C["settings"]["strength"]["ashtakavarga"]["savIncludesLagna"],
                  "transits": basis},
        "refSign": ref_sign,
        "links": links,
        "envelope": env,
        "rate": rate,
        "gloss": BHAVA_GLOSS,
        "relation": rel,
        "transit": {"spans": spans, "go2": go2, "go3": go3, "reentries": stut},
        "stats": stats,
    }


def tzdata_version():
    """The IANA tzdata release Python's zoneinfo reads (the tzdata package, else the system's +VERSION file)."""
    try:
        return importlib.import_module("tzdata").IANA_VERSION
    except ImportError:
        pass
    import zoneinfo
    for d in zoneinfo.TZPATH:
        try:
            with open(os.path.join(d, "+VERSION")) as f:
                return f.read().strip()
        except OSError:
            continue
    return "unknown"


def zone_spans(zone, jd0, jd1):
    """The UTC offset of an IANA zone over [jd0, jd1] as [[unix ms, offset minutes], ...]: each offset holds from its
    instant until the next entry's (the first from jd0). Scanned every 6 hours (no zone changes its offset twice in 6
    hours in this range: a pair would show as a mismatch in the page's check against Intl) and each change bisected to
    the second."""
    from datetime import datetime, timedelta, timezone
    from zoneinfo import ZoneInfo
    z = ZoneInfo(zone)
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)

    def off(t_s):
        m = (epoch + timedelta(seconds=t_s)).astimezone(z).utcoffset().total_seconds() / 60.0
        return int(m) if m == int(m) else m

    a = int(round((jd0 - 2440587.5) * 86400.0))
    b = int(round((jd1 - 2440587.5) * 86400.0))
    out = [[a * 1000, off(a)]]
    t, ot = a, off(a)
    while t < b:
        u = min(t + 6 * 3600, b)
        ou = off(u)
        if ou != ot:
            lo, hi = t, u
            while hi - lo > 1:
                m = (lo + hi) // 2
                if off(m) == ot:
                    lo = m
                else:
                    hi = m
            out.append([hi * 1000, off(hi)])
        t, ot = u, ou
    return out, a * 1000, b * 1000


def all_three(base, lx, t0, t1):
    """[[start, end]] where the running MD, AD and PD lords are all SOLID for X (lx = links[ref][X]), clipped to the life
    (birth → the end of the tree); PDs that meet merge."""
    out = []
    for p, a, b in base:
        if len(p) != 3 or not all(lx["lords"][g]["tier"] == "solid" for g in p):
            continue
        a_, b_ = max(a, t0), min(b, t1)
        if b_ <= a_:
            continue
        if out and abs(out[-1][1] - a_) * 86400.0 < 1e-3:
            out[-1][1] = b_
        else:
            out.append([a_, b_])
    return out


# the rule line's nodes tag, in the words of the setting (jaimini.drishti.nodes) and the co-lord variant (off here):
# full, short and shortest forms for the rule line's ladder
NODES_WORDS = {"seventhOnly": ("7th only", "7th")}


def nodes_tag(rule):
    full, short = NODES_WORDS.get(rule, (rule, rule))
    return {"t": "nodes: %s · no co-lord" % full, "s": "nodes: %s · no co-lord" % short, "xs": "nodes %s" % short,
            "rule": rule, "coLords": "off"}


def river_stats(base, links, spans, t0, t1):
    """The shares INSTRUMENTS.md T1-02 quotes as measured ("about 19 % of lords are solid at a level", "about 0.8 % of
    dates are solid at all three levels", "passages stutter for about 26 % of Guru and 54 % of Śani passages"), computed
    for this chart so the figures have a script. Definitions (the life is birth → the end of the three-level tree; every
    share is of time, X = 1..12 pooled, one share per reference):
      solidByLevel   per level (MD, AD, PD), the share of the life whose running period's lord is SOLID for X
      allThreeSolid  the share of the life where the running MD, AD and PD lords are all SOLID for X
      stutter        per body, of the sign passages entered direct after birth, the share whose entry stutters: the
                     body enters the sign, leaves it backwards (retrograde) and enters it again (GO1 spans)"""
    life = t1 - t0

    def clip(a, b):
        return max(0.0, min(b, t1) - max(a, t0))

    by_level = {r: [] for r in links}
    all3 = {}
    pds = [(p, a, b) for p, a, b in base if len(p) == 3]
    for r in links:
        for lvl in range(3):
            num = sum(clip(a, b) for X in links[r] for p, a, b in base
                      if len(p) == lvl + 1 and links[r][X]["lords"][p[-1]]["tier"] == "solid")
            by_level[r].append(round(100.0 * num / (12 * life), 2))
        num = sum(clip(a, b) for X in links[r] for p, a, b in pds
                  if all(links[r][X]["lords"][g]["tier"] == "solid" for g in p))
        all3[r] = round(100.0 * num / (12 * life), 2)
    stutter = {}
    for b_ in TRANSIT_BODIES:
        sp = spans[b_]
        entered = [k for k in range(len(sp)) if sp[k]["entry"] == "direct"
                   and not (k >= 2 and sp[k - 2]["sign"] == sp[k]["sign"] and sp[k - 1]["entry"] == "retrograde")]
        stut = [k for k in entered if k + 2 < len(sp) and sp[k]["exit"] == "retrograde"
                and sp[k + 2]["sign"] == sp[k]["sign"]]
        stutter[b_] = {"passages": len(entered), "stutter": len(stut),
                       "share": round(100.0 * len(stut) / len(entered), 1) if entered else None}
    gap = abs(sum(clip(a, b) for p, a, b in pds) - life)
    check("statistics: the three-level tree covers the life once (PD time = life)", len(pds), gap / SEC, 1e-3, "s")
    return {"solidByLevel": by_level, "allThreeSolid": all3, "stutter": stutter,
            "lifeYears": round(life / 365.25, 2), "source": "tools/gen_02-bhava-river.py river_stats"}


# ------------------------------------------------------------------------------------------------ unknown birth time


def nak_start(n):
    """The sidereal longitude where nakṣatra n starts, the oracle's own grid (n × 360 / 27), checked exact-first."""
    lam = n * 360.0 / 27.0
    k, frac = dashas.nakshatra_frac(lam)
    if k != n or frac > 1e-12:
        raise SystemExit("nak_start: λ %r reads as nakṣatra %d + %r" % (lam, k, frac))
    return lam


def moon_entry(a, b, n):
    """The instant in (a, b) at which the oracle's Moon enters nakṣatra n (bisection to the JD's resolution)."""
    na = dashas.nakshatra_frac(dashas.moon_longitude(a))[0]
    nb = dashas.nakshatra_frac(dashas.moon_longitude(b))[0]
    if na == n or nb != n:
        raise SystemExit("moon_entry: nakṣatra %d is not entered in (%r, %r): %d → %d" % (n, a, b, na, nb))
    while True:
        m = (a + b) / 2.0
        if m <= a or m >= b:
            return b
        if dashas.nakshatra_frac(dashas.moon_longitude(m))[0] == n:
            b = m
        else:
            a = m


def moon_at(jd):
    """The oracle's sidereal Moon at jd with the ΔT of jd itself (1 ms of ΔT moves an md1 end by about 4 s)."""
    kit.set_dt(jd)
    astro.init()
    return dashas.moon_longitude(jd)


def md_tree(jd, lam):
    return [{"key": p["lord"], "s": p["start_jd"], "e": p["end_jd"]} for p in dashas.vimshottari_tree(jd, lam, 1)]


def gen_unknown(C, side):
    """INST.brUnknown: the Viṃśottarī candidates of the unknown-time chart, each MD boundary as its range."""
    S = side["unknown"]
    check("the kit's state file for unknown passed its own cross-checks (gen.py)", 1, 0 if S["stateOk"] else 1, 0,
          "failures")
    u = C["unknownTime"]
    win = u["window"]
    check("unknown time: the chart says so (input.timeKnown false, TIME_UNKNOWN)", 1,
          0 if C["input"].get("timeKnown") is False and any(w["code"] == "TIME_UNKNOWN" for w in C["warnings"]) else 1,
          0, "mismatches")
    kit.set_dt(C["time"]["jdUt"])  # ΔT of the birth date for the nakṣatra and sign checks (1 ms over the day)
    astro.init()
    # the Moon's nakṣatras over the day (engine) against the oracle's Moon, and each change instant (T-TIME 1 s)
    segs = u["moonNakshatras"]
    bad, e = 0, 0.0
    for k, sg in enumerate(segs):
        for t in (sg["start"] + 1 * SEC, sg["end"] - 1 * SEC):
            bad += dashas.nakshatra_frac(dashas.moon_longitude(t))[0] != sg["value"]
        if k:
            b_ = moon_entry(sg["start"] - 600 * SEC, sg["start"] + 600 * SEC, sg["value"])
            e = max(e, abs(b_ - sg["start"]))
    check("unknown: the Moon's nakṣatras over the birth day vs engine moonNakshatras", 2 * len(segs), bad, 0,
          "mismatches")
    check("unknown: nakṣatra change instants vs engine (oracle Moon, bisection)", max(0, len(segs) - 1), e / SEC, 1.0, "s")
    signs = u["moonSigns"]
    bad = sum(1 for sg in signs for t in (sg["start"] + SEC, sg["end"] - SEC)
              if astro.sign_index(dashas.moon_longitude(t)) != sg["value"])
    check("unknown: the Moon's signs over the birth day vs engine moonSigns", 2 * len(signs), bad, 0, "mismatches")

    cands = []
    edge_e = 0.0
    for d in u["dashaCandidates"]:
        if d["system"] != "vimshottari":
            continue
        g = d["seedLord"]
        bad = int(d["years"] != dashas.VIM_YEARS[g]) + sum(1 for n_ in d["nakshatras"] if dashas.vim_lord_of_nak(n_) != g)
        check("unknown: candidate %s (%d y, nakṣatra %s) is the oracle's seed rule" % (g, d["years"], d["nakshatras"]),
              1 + len(d["nakshatras"]), bad, 0, "mismatches")
        ws, we = d["utWindow"]["start"], d["utWindow"]["end"]
        first, last = d["nakshatras"][0], d["nakshatras"][-1]
        # the earliest birth in the window gives the latest md1 end (a later birth has less of the seed's balance left);
        # at a nakṣatra boundary the tree is the limit with the seed exactly at the boundary
        if ws == win["start"]:
            late = md_tree(ws, moon_at(ws))
        else:
            late = md_tree(ws, nak_start(first))
        if we == win["end"]:
            early = md_tree(we, moon_at(we))
        else:
            nxt = (last + 1) % 27
            rest = md_tree(we, nak_start(nxt))
            if rest[0]["s"] != we:
                raise SystemExit("unknown: the limit tree at %r starts at %r" % (we, rest[0]["s"]))
            early = [{"key": g, "s": we - d["years"] * (rest[0]["e"] - rest[0]["s"]) / dashas.VIM_YEARS[rest[0]["key"]],
                      "e": we}] + rest
        n = min(len(late), len(early))
        bad = sum(1 for k in range(n) if late[k]["key"] != early[k]["key"]) + int(late[0]["key"] != g)
        check("unknown: candidate %s, both ends of the window give one MD sequence" % g, n, bad, 0, "mismatches")
        e1 = max(abs(early[0]["e"] - d["md1EndEarliest"]), abs(late[0]["e"] - d["md1EndLatest"]))
        edge_e = max(edge_e, e1)
        check("unknown: candidate %s md1 end bounds vs engine (T-TIME)" % g, 2, e1 / SEC, 1.0, "s")
        mds = [{"key": late[k]["key"], "s": [early[k]["s"], late[k]["s"]], "e": [early[k]["e"], late[k]["e"]]}
               for k in range(n)]
        cands.append({"seedLord": g, "years": d["years"], "nakshatras": d["nakshatras"], "window": [ws, we],
                      "md1End": [d["md1EndEarliest"], d["md1EndLatest"]], "mds": mds})
    check("unknown: Viṃśottarī candidates found (engine dashaCandidates)", 1, 0 if cands else 1, 0, "missing")
    yd = dashas.year_days()
    t_end = win["start"] + dashas.DEFAULT_MAX_AGE_YEARS * yd
    return {
        "chart": "engine (unknown)",
        "window": win,
        "civilDate": u["civilDate"],
        "moonSigns": signs,
        "candidates": cands,
        "others": [{"system": d["system"], "seedLord": d["seedLord"]} for d in u["dashaCandidates"]
                   if d["system"] != "vimshottari"],
        "unavailable": u.get("unavailable", []),
        "yearDays": yd,
        "tEndJdUt": t_end,
        "maxAgeYears": dashas.DEFAULT_MAX_AGE_YEARS,
    }


def write(key, data, t_start):
    global CHECKS, SKIPPED
    ok = all(c_["ok"] for c_ in CHECKS)
    data = {"meta": {"generator": "tools/gen_02-bhava-river.py", "state": key, "oracle": "oracle/py (pyswisseph %s), "
                     "ephemeris resources/ephe; ΔT per instant from scripts/deltat.mjs" % swe.version, "checks": CHECKS,
                     "ok": ok, "skipped": SKIPPED, "requests": ["DA1", "DA2", "DA4", "GO1", "GO2", "GO3"] if key != "unknown" else [],
                     "omitted": {
                         "karaka": "DA1 bhāva kāraka (BPHS 32.31–34): no kāraka table in the oracle or the engine",
                         "matterVarga": "DA1 matter varga only for X = 7 (D9) and X = 10 (D10), the pairs the spec "
                                        "states",
                         "coLords": "node co-lordship (dignity.CO_LORDS) is off; its effect per X is in "
                                    "links[ref][X].coLordVariant"} if key != "unknown" else {
                         "tree": "no daśā tree is drawn: it needs the birth time (unknown-time S4); the engine's "
                                 "noon tree is never read"},
                     "seconds": round(time.time() - t_start, 2)}, **data}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path = OUT % ("" if key == "ref" else "-" + key)
    with open(path, "w") as f:
        f.write(HEADER)
        f.write("window.INST = window.INST || {};\n")
        f.write("window.INST.%s = %s;\n" % (VAR[key], body))
    sys.stderr.write("[gen02] %s %s: %d checks, %d bytes, %.1f s\n" % (key, "OK" if ok else "FAILED", len(CHECKS),
                                                                       os.path.getsize(path), time.time() - t_start))
    CHECKS = []
    SKIPPED = []
    return ok


def main():
    E, side = engine_side()
    ok = True
    for key, C, cname in (("ref", E["CHART1"], "CHART1"), ("c2", E["CHART2"], "CHART2"),
                          ("polar", side["polar"]["engine"], "engine (polar)")):
        t0 = time.time()
        sys.stderr.write("[gen02] ---- %s (%s)\n" % (key, cname))
        ok = write(key, gen_chart(key, C, side, cname), t0) and ok
    t0 = time.time()
    sys.stderr.write("[gen02] ---- unknown\n")
    ok = write("unknown", gen_unknown(side["unknown"]["engine"], side), t0) and ok
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
