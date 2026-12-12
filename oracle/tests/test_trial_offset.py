"""Oracle twin of BT6, the trial offset in the cross-check dump: docs/spec/redesign/IC.md §11 and §12 "Oracle (+O)".

Written from IC.md alone; the TypeScript implementation of BT6 (engine, validator and dump runner) was not read. The
flips of test/fixtures/bt6-flips.json (IC's, written by the TypeScript side) are checked against the oracle's own
sensitivity search (py/sensitivity.py) under the IC §12 selection rule, and then each is dumped at ±1 ms by
oracle/dump.py, whose trial_offset_ms and trial_case implement IC §11.

Run: python -I -m pytest oracle/tests/test_trial_offset.py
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
from fractions import Fraction

import _vec
from _vec import Checker

import swisseph as swe
import astro
import dump
import gen_cases
import sensitivity

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "bt6-flips.json")

# IC §12: the cases of `gen_cases.py 500 --seed 4242`, U = 3600 s, and the quota of flips per kind, in this order
CASES_N, CASES_SEED = 500, 4242
U_SEC = 3600
QUOTAS = [(("lagna", "D1"), 4), (("lagna", "D9"), 4), (("moonSign", None), 3), (("moonNakshatra", None), 3),
          (("moonPada", None), 3), (("vara", None), 3)]
CASE_KEYS = ["id", "jd_ut", "lat", "lon", "alt", "tz_offset_hours", "delta_t"]

_CACHE = {}


def _flips():
    if "flips" not in _CACHE:
        with open(FIXTURE, encoding="utf-8") as f:
            _CACHE["flips"] = json.load(f)["flips"]
    return _CACHE["flips"]


def _externals():
    if "externals" not in _CACHE:
        _CACHE["externals"] = ({k: dump._resolve(k) for k in dump.EXTERNAL}, dump.core_variants())
    return _CACHE["externals"]


def _dump(case):
    externals, core = _externals()
    return dump.dump_case(case, externals, core)


def trial_cases(flip):
    """IC §12 "Trial cases": the three cases of a flip, for d = -1, 0, +1."""
    c = flip["case"]
    return [dict(c, id="%s@%d" % (c["id"], flip["atMs"] + d), dump_settings={"trial_offset_ms": flip["atMs"] + d})
            for d in (-1, 0, 1)]


def _trial_dumps():
    """The dump of every trial case of the fixture, in fixture order (60 entries), computed once."""
    if "trial" not in _CACHE:
        _CACHE["trial"] = [_dump(t) for f in _flips() for t in trial_cases(f)]
    return _CACHE["trial"]


def read_fact(entry, fact, varga):
    """IC §12 "Reading a fact from a dump entry"."""
    if fact == "lagna":
        return entry["vargas"][varga]["As"]
    if fact == "moonSign":
        return entry["vargas"]["D1"]["Mo"]
    if fact == "moonNakshatra":
        return entry["nakshatra"]["Mo"]["index"]
    if fact == "moonPada":
        n = entry["nakshatra"]["Mo"]
        return 4 * n["index"] + n["pada"] - 1
    if fact == "vara":
        return entry["panchanga"]["vara"]
    raise ValueError("no reader for fact %r" % (fact,))


def case_sensitivity(case):
    """The case's sensitivity facts at U = U_SEC on the dump path: the oracle's own search (py/sensitivity.py) at the
    case's instant and place, with SE's ΔT fixed to the case's delta_t (as dump.py fixes it), default settings."""
    astro.init()
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        res = sensitivity.compute(case["jd_ut"], case["lat"], case["lon"], case["alt"], case["tz_offset_hours"],
                                  overrides={"core.birthTimeUncertaintySec": U_SEC})
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()
    return res["facts"]


def select_flips(cases):
    """IC §12 "Fixture", with the oracle's search: cases in file order, at most one flip from each; the flip taken is
    the first change (facts in output order, changes in ascending order) whose kind still has quota left and whose
    fact does not change again at atMs + 1."""
    left = dict(QUOTAS)
    out = []
    for case in cases:
        if not any(left.values()):
            break
        taken = None
        for f in case_sensitivity(case):
            kind = (f["fact"], f["varga"])
            if not left.get(kind) or f["changes"] is None:
                continue
            at = {x["atMs"] for x in f["changes"]}
            for x in f["changes"]:
                if x["atMs"] + 1 not in at:
                    taken = {"case": {k: case[k] for k in CASE_KEYS}, "fact": f["fact"], "varga": f["varga"],
                             "atMs": x["atMs"], "from": x["from"], "to": x["to"]}
                    break
            if taken is not None:
                left[kind] -= 1
                break
        if taken is not None:
            out.append(taken)
    return out


def test_fixture_is_the_oracle_selection():
    """The 20 flips of the fixture are the ones the IC §12 rule takes from the oracle's own sensitivity search, with the
    same cases, facts, atMs, from and to: each is a change of its case at U = 3600 s on this side too."""
    c = Checker("bt6-flips.json = the oracle's selection")
    flips = _flips()
    c.eq("20 flips", len(flips), 20)
    c.eq("quota per kind", [sum(1 for f in flips if (f["fact"], f["varga"]) == k) for k, _n in QUOTAS],
         [n for _k, n in QUOTAS])
    c.eq("case fields", [list(f["case"]) for f in flips if sorted(f["case"]) != sorted(CASE_KEYS)], [])
    mine = select_flips(gen_cases.generate(CASES_N, CASES_SEED))
    c.eq("flip count (oracle)", len(mine), 20)
    for i, (got, exp) in enumerate(zip(flips, mine)):
        c.eq("flip %d (%s)" % (i, exp["case"]["id"]), got, exp)
    c.done()


def test_trial_cases_read_from_to_to():
    """IC §12 oracle item 1, the cross-check at ±1 ms of INSTRUMENTS-PORT §5.1: dump.py on the 60 trial cases, and the
    readers give `from` at d = -1 and `to` at d = 0 and d = +1."""
    c = Checker("BT6 ±1 ms around 20 flips")
    dumps = _trial_dumps()
    c.eq("60 entries", len(dumps), 60)
    for i, f in enumerate(_flips()):
        trio = dumps[3 * i:3 * i + 3]
        for case, entry, exp in zip(trial_cases(f), trio, (f["from"], f["to"], f["to"])):
            c.eq("%s id" % case["id"], entry.get("id"), case["id"])
            c.eq("%s no error" % case["id"], entry.get("error"), None)
            if "error" not in entry:
                c.eq("%s %s %s" % (case["id"], f["fact"], f["varga"] or ""), read_fact(entry, f["fact"], f["varga"]),
                     exp)
    c.done()


def test_trial_case_is_the_shifted_plain_case():
    """IC §12 oracle item 2: each trial case's dump equals dump.py of the plain case with jd_ut shifted as in IC §11
    (jd_ut + v / 86400000, the quotient first; no dump_settings), field for field."""
    c = Checker("BT6 trial = shifted plain case")
    dumps = _trial_dumps()
    k = 0
    for f in _flips():
        for case in trial_cases(f):
            v = case["dump_settings"]["trial_offset_ms"]
            plain = {key: case[key] for key in CASE_KEYS}
            plain["jd_ut"] = case["jd_ut"] + v / 86400000
            want = _dump(plain)
            got = dumps[k]
            k += 1
            c.eq("%s differing keys" % case["id"],
                 sorted(key for key in set(got) | set(want) if got.get(key) != want.get(key)), [])
    c.eq("cases compared", k, 60)
    c.done()


def test_zero_offset_is_the_plain_case():
    """IC §12 oracle item 3: trial_offset_ms 0 gives the plain case's dump (and -0 reads as 0, IC §11)."""
    c = Checker("BT6 zero offset")
    case = {k: _flips()[0]["case"][k] for k in CASE_KEYS}
    plain = _dump(case)
    for zero in (0, 0.0, -0.0):
        got = _dump(dict(case, dump_settings={"trial_offset_ms": zero}))
        c.eq("trial_offset_ms %r gives the plain dump" % zero, got == plain, True)
    c.done()


def test_bad_offsets_are_error_entries():
    """IC §12 oracle item 4 (true, 1.5, "1", 21600001) and the rest of IC §11's rule: anything but an integer-valued
    number of absolute value at most 21 600 000 makes the case an error entry {"id", "error"}."""
    c = Checker("BT6 bad offsets")
    case = {k: _flips()[0]["case"][k] for k in CASE_KEYS}
    for bad in (True, False, 1.5, "1", 21600001, -21600001, 21600000.5, None, float("nan"), float("inf"), [1], {}):
        got = _dump(dict(case, id="bad", dump_settings={"trial_offset_ms": bad}))
        c.eq("%r gives an error entry" % (bad,), sorted(got), ["error", "id"])
        c.eq("%r error names the option" % (bad,), "trial_offset_ms" in got.get("error", ""), True)
    c.done()


def test_option_reading():
    """IC §11: the value read (an int; -0 reads as 0; the bound 21 600 000 is inside), its absence, and a dump_settings
    that is not an object (no option, as for calc)."""
    c = Checker("trial_offset_ms reading")
    for raw, exp in ((0, 0), (-0.0, 0), (3.0, 3), (-1, -1), (21600000, 21600000), (-21600000.0, -21600000),
                     (1e3, 1000)):
        got = dump.trial_offset_ms({"dump_settings": {"trial_offset_ms": raw}})
        c.eq("%r reads %r" % (raw, exp), (got, type(got)), (exp, int))
    for case in ({}, {"dump_settings": {}}, {"dump_settings": {"calc": {}}}, {"dump_settings": "x"}):
        c.eq("no option in %r" % (case,), dump.trial_offset_ms(case), None)
    c.done()


def test_trial_case_fields():
    """IC §11 "Meaning": only jd_ut changes, by the double quotient v / 86400000 (correctly rounded, as the TypeScript
    jdAtMs), and the trial case keeps calc and ashtottari_force, so the option combines freely with both."""
    c = Checker("trial_case fields")
    base = {"id": "X", "jd_ut": 2451545.123456789, "lat": 23.18, "lon": 75.79, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": 0.00073}
    patch = {"core": {"declination": {"mode": "eclipticPoint"}}}
    for v in (1, -1, 999, -3600000, 21600000, -21600000):
        case = dict(base, dump_settings={"trial_offset_ms": v, "calc": patch, "ashtottari_force": True})
        got = dump.trial_case(case, v)
        q = float(Fraction(v, 86400000))  # the correctly rounded quotient
        c.eq("%d: jd_ut = jd_ut + q" % v, got["jd_ut"], base["jd_ut"] + q)
        c.eq("%d: other fields" % v, {k: x for k, x in got.items() if k not in ("jd_ut", "dump_settings")},
             {k: x for k, x in base.items() if k != "jd_ut"})
        c.eq("%d: dump_settings" % v, got["dump_settings"], {"calc": patch, "ashtottari_force": True})
    case = dict(base, dump_settings={"trial_offset_ms": 5})
    c.eq("only the option: no dump_settings left", "dump_settings" in dump.trial_case(case, 5), False)
    c.eq("the case itself is unchanged", case, dict(base, dump_settings={"trial_offset_ms": 5}))
    # a calc patch still applies to the shifted case: a leaf no section implements nulls every section, as without BT6
    case = {k: _flips()[0]["case"][k] for k in CASE_KEYS}
    got = _dump(dict(case, dump_settings={"trial_offset_ms": 1, "calc": patch}))
    c.eq("calc applies: sections null", [k for k, x in got.items() if k != "id" and x is not None], [])
    c.done()
