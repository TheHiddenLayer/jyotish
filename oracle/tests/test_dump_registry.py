"""Oracle tests for the cross-check plumbing of plan C2: the dignity_jaimini re-export shim, the extension registry
(py/dump_registry.py, dump.py), per-case calc variants (py/dump_settings.py), compare.py's TOLERANCE hook and the
variant-sweep helpers (variants/run.py).

Run: python -I -m pytest oracle/tests/test_dump_registry.py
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
import sys
import types

import _vec
from _vec import Checker


import swisseph as swe
import compare
import dignity
import dignity_jaimini as dj
import dump
import dump_registry as reg
import dump_settings as ds
import jaimini
from variants import run as variants

CONTRACT_KEYS = ["id", "ayanamsa", "bodies", "vargas", "nakshatra", "vimshottari", "panchanga", "panchanga-ext",
                 "ashtakavarga", "shadbala", "strength-ext", "karakas", "arudhas", "special_lagnas", "upagrahas",
                 "dashas-ext"]


def _case(**extra):
    jd = 2451545.0
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def test_shim_reexports_both_modules():
    c = Checker("dignity_jaimini shim")
    # The one name both modules bind to different objects is VARIANTS: dump.py reads it per module (graha-ext from
    # dignity, jaimini2-ext from jaimini; test_graha_e7a.test_shim_names). The shim binds dignity's names, then
    # jaimini's, so there the jaimini value is the one re-exported; every other name is the module's own object.
    clash = sorted(n for n, v in vars(dignity).items() if not (n.startswith("__") and n.endswith("__"))
                   and n in vars(jaimini) and vars(jaimini)[n] is not v)
    c.eq("names bound differently in dignity and jaimini", clash, ["VARIANTS"])
    c.eq("dj.VARIANTS is jaimini.VARIANTS (bound last)", dj.VARIANTS is jaimini.VARIANTS, True)
    for mod in (dignity, jaimini):
        for name, val in vars(mod).items():
            if (name.startswith("__") and name.endswith("__")) or name in clash:
                continue
            c.eq("dj.%s is %s.%s" % (name, mod.__name__, name), getattr(dj, name, None) is val, True)
    c.eq("dignity has no JM §6+ names", hasattr(dignity, "chara_karakas"), False)
    c.eq("jaimini lords come from dignity", jaimini.LORD is dignity.LORD, True)
    c.done()


def test_registry_matches_typescript():
    c = Checker("extension registry = dumpExt/index.ts")
    path = os.path.join(_vec.ROOT, "src", "engine", "dumpExt", "index.ts")
    with open(path, encoding="utf-8") as f:
        src = f.read()
    block = src[src.index("export const DUMP_EXT"):]
    block = block[:block.index("\n}\n")]
    ts_keys = re.findall(r"^  '([a-z0-9-]+)': ", block, flags=re.M)
    c.eq("EXT_KEYS order", reg.EXT_KEYS, ts_keys)
    c.eq("every extension key is registered", [k for k in reg.EXT_KEYS if k not in reg.EXTERNAL], [])
    c.eq("KEY_ORDER", reg.KEY_ORDER, CONTRACT_KEYS + reg.EXT_KEYS)
    c.eq("dump.EXTERNAL is the registry", dump.EXTERNAL is reg.EXTERNAL, True)
    c.eq("deferred keys are not registered", [k for k in ("solar-ext", "events-ext") if k in reg.EXTERNAL], [])
    c.done()


INSTRUMENT_KEYS = ["series-ext", "panchanga-cycle-ext", "calendar-year-ext", "transit-spans-ext", "synodic-ext",
                   "bhavesha-ext", "bhava-links-ext", "dasha-window-ext", "sensitivity-window-ext",
                   "karaka-stability-ext", "av-trace-ext"]  # IC §13, in its order


def _not_landed(externals):
    """The keys of OMIT_UNTIL_LANDED that have no function yet: dump.py leaves them out (IC §13)."""
    return [k for k in reg.OMIT_UNTIL_LANDED if externals[k][0] is None]


def test_omit_until_landed():
    """IC §13: the eleven instrument keys are registered after panchanga-birth-ext, in the spec's order, and are the
    keys left out of the dump (not null) while their function is missing."""
    c = Checker("IC §13 instrument keys")
    c.eq("OMIT_UNTIL_LANDED = the eleven keys", list(reg.OMIT_UNTIL_LANDED), INSTRUMENT_KEYS)
    c.eq("appended after panchanga-birth-ext", reg.EXT_KEYS[reg.EXT_KEYS.index("panchanga-birth-ext") + 1:],
         INSTRUMENT_KEYS)
    c.eq("oracle functions", [reg.EXTERNAL[k] for k in INSTRUMENT_KEYS], [
        [("series", "series_ext")], [("panchanga_cycle", "panchanga_cycle_ext")],
        [("calendar_year", "calendar_year_ext")], [("transit_spans", "transit_spans_ext")],
        [("synodic", "synodic_ext")], [("bhavesha", "bhavesha_ext")], [("bhava_links", "bhava_links_ext")],
        [("dasha_window", "dasha_window_ext")], [("sensitivity", "sensitivity_window_ext")],
        [("karaka_stability", "karaka_stability_ext")], [("strength", "av_trace_ext")]])
    # a key without a function: omitted when listed, null when not (a shipped key keeps today's rule)
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    externals["series-ext"] = (None, ())
    externals["time-ext"] = (None, ())
    out = dump.dump_case(_case(), externals, dump.core_variants())
    c.eq("listed key without a function is absent", "series-ext" in out, False)
    c.eq("shipped key without a function is null", out["time-ext"], None)
    patched = _case(dump_settings={"calc": {"core": {"declination": {"mode": "eclipticPoint"}}}})
    c.eq("all or nothing: absent in a patched case too", "series-ext" in dump.dump_case(patched, externals), False)
    # a landed function that raises gives null, as for every key
    def boom(_case):
        raise RuntimeError("boom")
    externals["series-ext"] = (boom, ())
    out = dump.dump_case(_case(), externals, dump.core_variants())
    c.eq("landed function that raises is null", out["series-ext"], None)
    c.eq("all or nothing: present in a patched case too",
         dump.dump_case(patched, externals).get("series-ext", "absent"), None)
    c.eq("key order with the landed key", list(out), [k for k in reg.KEY_ORDER if k not in _not_landed(externals)])
    c.done()


def test_omit_note_once_per_run(capsys):
    """IC §13: one note per run for a key omitted until landed, '<key>' not landed -> omitted."""
    c = Checker("IC §13 omit note")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    err = capsys.readouterr().err
    for k in _not_landed(externals):
        c.eq("note for %s" % k, err.count("[oracle dump] '%s' not landed -> omitted\n" % k), 1)
        c.eq("no null note for %s" % k, "no implementation for '%s'" % k in err, False)
    dump.dump_case(_case(), externals, dump.core_variants())
    err = capsys.readouterr().err
    c.eq("dump_case adds no note", [k for k in _not_landed(externals) if k in err], [])
    c.done()


def test_dump_case_extension_keys_computed():
    """Every shipped extension section has landed (C2 froze them as null until their packages did): for a plain case
    each is a non-empty JSON object, and the whole entry serialises. Each instrument key of IC §13 is absent while its
    function is missing and, once landed, computed like the others. Their contents are cross-checked against the
    TypeScript dump by compare.py (gate stage xcheck)."""
    c = Checker("dump.py extension keys")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    out = dump.dump_case(_case(), externals, dump.core_variants())
    absent = _not_landed(externals)
    c.eq("no error", out.get("error"), None)
    c.eq("key order", list(out), [k for k in reg.KEY_ORDER if k not in absent])
    for k in reg.EXT_KEYS:
        if k in absent:
            c.eq("%s absent (not landed)" % k, k in out, False)
        else:
            c.eq("%s computed (a non-empty object)" % k, isinstance(out[k], dict) and len(out[k]) > 0, True)
    for k in CONTRACT_KEYS[1:]:
        c.eq("%s computed" % k, out[k] is not None, True)
    c.eq("entry serialises as JSON", json.loads(json.dumps(out, allow_nan=False))["id"], "J2000-Ujjain")
    c.done()


def test_dump_settings_helpers():
    c = Checker("dump_settings helpers")
    patch = {"core": {"ayanamsa": {"mode": "KRISHNAMURTI"}, "houses": {"bhavaSystem": "P"}}, "vargas": {"x": [1, 2]}}
    case = {"dump_settings": {"calc": patch, "ashtottari_force": True}}
    c.eq("leaf paths", ds.leaf_paths(patch), ["core.ayanamsa.mode", "core.houses.bhavaSystem", "vargas.x"])
    c.eq("calc_patch", ds.calc_patch(case), patch)
    c.eq("no dump_settings", ds.calc_patch({}), {})
    c.eq("non-object dump_settings ignored", ds.calc_patch({"dump_settings": "x"}), {})
    c.eq("no calc", ds.calc_patch({"dump_settings": {"ashtottari_force": True}}), {})
    for bad in ([1], None, "x"):
        try:
            ds.calc_patch({"dump_settings": {"calc": bad}})
            c.eq("calc %r raises" % (bad,), False, True)
        except ValueError:
            c.eq("calc %r raises" % (bad,), True, True)
    try:
        ds.check(case, ("core.ayanamsa.mode", "vargas.x"))
        c.eq("unsupported leaf raises", False, True)
    except ds.UnsupportedVariant as e:
        c.eq("unsupported leaf raises, naming it", str(e), "calc variant not implemented: core.houses.bhavaSystem")
    ds.check(case, ("core.ayanamsa.mode", "core.houses.bhavaSystem", "vargas.x"))
    ds.check({}, ())
    c.eq("value outside a case", ds.value("core.ayanamsa.mode", "LAHIRI"), "LAHIRI")
    with ds.case_scope(case):
        c.eq("patched value", ds.value("core.ayanamsa.mode", "LAHIRI"), "KRISHNAMURTI")
        c.eq("unpatched value", ds.value("core.ayanamsa.true", False), False)
        c.eq("list leaf", ds.value("vargas.x", None), [1, 2])
    c.eq("scope restored", ds.value("core.ayanamsa.mode", "LAHIRI"), "LAHIRI")
    c.done()


def test_dump_case_calc_variants():
    c = Checker("dump.py calc variants")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    # A real CalcSettings leaf with a valid non-default value (src/shared/settings/sky.ts: declination.mode is
    # 'true' | 'eclipticPoint') that no oracle section implements: no module declares it, none reads it. (Until the
    # extension sections landed this test used core.ayanamsa.mode, which sensitivity-ext now declares; see below.)
    leaf = "core.declination.mode"
    patch = {"core": {"declination": {"mode": "eclipticPoint"}}}
    c.eq("%s is declared by no section" % leaf,
         [k for k, v in list(dump.core_variants().items()) + [(k, externals[k][1]) for k in reg.EXT_KEYS] if leaf in v],
         [])
    out = dump.dump_case(_case(dump_settings={"calc": patch}), externals, dump.core_variants())
    absent = _not_landed(externals)
    for k in CONTRACT_KEYS[1:] + reg.EXT_KEYS:
        if k in absent:
            c.eq("%s absent (not landed), not null" % k, k in out, False)
        else:
            c.eq("unimplemented variant nulls %s" % k, out[k], None)
    # a core key whose module declares the leaf keeps its value
    supported = dict(dump.core_variants(), ayanamsa=(leaf,))
    out = dump.dump_case(_case(dump_settings={"calc": patch}), externals, supported)
    c.eq("declared variant keeps ayanamsa", out["ayanamsa"] is not None, True)
    c.eq("undeclared core key still null", out["bodies"], None)
    # an extension section that declares the leaf computes under it while the undeclared ones are null:
    # sensitivity-ext declares core.ayanamsa.mode (py/sensitivity.py VARIANTS), bodies does not (astro.PENDING_LEAVES)
    out = dump.dump_case(_case(dump_settings={"calc": {"core": {"ayanamsa": {"mode": "KRISHNAMURTI"}}}}), externals,
                         dump.core_variants())
    c.eq("declared extension leaf: sensitivity-ext computed", isinstance(out["sensitivity-ext"], dict), True)
    c.eq("declared extension leaf: bodies null", out["bodies"], None)
    bad = dump.dump_case(_case(dump_settings={"calc": [1]}), externals, dump.core_variants())
    c.eq("non-object calc is a case error", sorted(bad), ["error", "id"])
    plain = dump.dump_case(_case(dump_settings={"ashtottari_force": True}), externals, dump.core_variants())
    c.eq("dump_settings without calc computes every contract key",
         [k for k in CONTRACT_KEYS[1:] if plain[k] is None], [])
    c.done()


def test_compare_tolerance_hook():
    c = Checker("compare.py TOLERANCE hook")
    mod_name = reg.EXTERNAL["time-ext"][0][0]
    fake = types.ModuleType(mod_name)
    fake.TOLERANCE = lambda path: (0.5, True) if path[-1] == "lon" else 1e-3
    contract_owner = reg.EXTERNAL["panchanga-ext"][0][0]
    saved = {n: sys.modules.get(n) for n in (mod_name, contract_owner)}
    try:
        sys.modules[mod_name] = fake
        compare._HOOKS.clear()
        c.eq("hooked circular", compare.tolerance(["time-ext", "x", "lon"]), (0.5, True))
        c.eq("hooked plain", compare.tolerance(["time-ext", "y"]), (1e-3, False))
        fake.TOLERANCE = lambda path: -1.0
        compare._HOOKS.clear()
        try:
            compare.tolerance(["time-ext", "y"])
            c.eq("invalid hook value raises", False, True)
        except ValueError:
            c.eq("invalid hook value raises", True, True)
        # a contract key never consults a hook, even if its module defines one
        loose = types.ModuleType(contract_owner)
        loose.TOLERANCE = lambda path: 1.0
        sys.modules[contract_owner] = loose
        compare._HOOKS.clear()
        c.eq("contract _jd unchanged", compare.tolerance(["panchanga-ext", "sunrise_jd"]), (compare.JD_TOL, False))
        c.eq("contract float unchanged", compare.tolerance(["panchanga-ext", "x"]), (compare.FLOAT_TOL, False))
        c.eq("bodies unchanged", compare.tolerance(["bodies", "Su", "lon"]), (compare.LON_TOL, True))
    finally:
        for n, m in saved.items():
            if m is None:
                sys.modules.pop(n, None)
            else:
                sys.modules[n] = m
        compare._HOOKS.clear()
    c.eq("no hook: _jd default", compare.tolerance(["sky-ext", "sunrise_jd"]), (compare.JD_TOL, False))
    c.eq("no hook: float default", compare.tolerance(["sky-ext", "x"]), (compare.FLOAT_TOL, False))
    c.done()


def test_variant_sweep_helpers():
    c = Checker("variants/run.py helpers")
    cases = [{"id": "A", "jd_ut": 1.0}, {"id": "B", "jd_ut": 2.0, "dump_settings": {"ashtottari_force": True}}]
    patches = [{"core": {"x": 1}}, {"core": {"x": 2}}]
    batch = variants.build_batch(cases, patches)
    c.eq("ids", [d["id"] for d in batch], ["A#p0", "B#p0", "A#p1", "B#p1"])
    c.eq("patch set", batch[3]["dump_settings"], {"ashtottari_force": True, "calc": {"core": {"x": 2}}})
    c.eq("input untouched", cases[1]["dump_settings"], {"ashtottari_force": True})
    dumps = [{"id": "A#p0", "bodies": 1, "graha-ext": 2}, {"id": "B#p0", "error": "e", "graha-ext": None}]
    c.eq("restrict", variants.restrict(dumps, ["graha-ext"]),
         [{"id": "A#p0", "graha-ext": 2}, {"id": "B#p0", "error": "e", "graha-ext": None}])
    c.eq("restrict all", variants.restrict(dumps, None), dumps)
    rep = compare.compare_dumps([{"id": "A#p1", "k": 1}, {"id": "B#p0", "k": 1}],
                                [{"id": "A#p1", "k": 2}, {"id": "B#p0", "k": 1}])
    c.eq("per patch", variants.per_patch(rep, 2), [0, 1])
    tmp = os.path.join(os.environ.get("TMPDIR", "/tmp"), "jyotish-variant-test-%d.json" % os.getpid())
    bads = (
        {"patches": []},
        {"patches": [{}]},
        {"patches": [{"a": 1}], "sections": "x"},
        [],
        {"patches": [{"a": 1}], "sections": []},  # names nothing: would compare nothing
        {"patches": [{"a": 1}], "sections": ["graha-extt"]},  # a typo would compare nothing
        {"patches": [{"a": 1}], "sections": ["graha-ext", "Graha-ext"]},
        {"patches": [{"a": 1}], "sections": ["id"]},
        {"patches": [{"a": 1}], "sections": ["error"]},
        {"patches": [{"a": 1}], "sections": ["graha-ext", "graha-ext"]},
    )
    for bad in bads:
        with open(tmp, "w") as f:
            json.dump(bad, f)
        try:
            variants.load_variant(tmp)
            c.eq("rejects %s" % json.dumps(bad), False, True)
        except ValueError:
            c.eq("rejects %s" % json.dumps(bad), True, True)
    with open(tmp, "w") as f:
        json.dump({"sections": ["graha-ext"], "patches": [{"a": 1}]}, f)
    c.eq("loads", variants.load_variant(tmp), {"sections": ["graha-ext"], "patches": [{"a": 1}]})
    with open(tmp, "w") as f:
        json.dump({"sections": ["bodies", "unknown-ext"], "patches": [{"a": 1}]}, f)
    c.eq("loads contract and extension keys", variants.load_variant(tmp)["sections"], ["bodies", "unknown-ext"])
    os.remove(tmp)
    c.eq("section keys = KEY_ORDER without id", variants.SECTION_KEYS, reg.KEY_ORDER[1:])
    c.eq("contract keys", variants.CONTRACT_KEYS, CONTRACT_KEYS[1:])
    c.done()


def test_variant_sweep_never_silent():
    c = Checker("variants/run.py uncomputed sections")
    full = {k: 1 for k in CONTRACT_KEYS[1:]}
    ok = [dict(full, id="A#p0", **{"graha-ext": {"x": 1}}), dict(full, id="B#p0", **{"graha-ext": {"x": 2}})]
    c.eq("computed section", variants.uncomputed(ok, ["graha-ext"]), [])
    # a TS stub (null in every case) compared against a null oracle section is not a pass
    stub = [dict(d, **{"graha-ext": None}) for d in ok]
    c.eq("null in every case", variants.uncomputed(stub, ["graha-ext"]),
         ["graha-ext is null in 2 of 2 TypeScript cases (e.g. A#p0, B#p0)"])
    # a section that threw in one case (dumpExtSections turns it into null) is not a pass either
    threw = [ok[0], dict(ok[1], **{"graha-ext": None})]
    c.eq("null in one case", variants.uncomputed(threw, ["graha-ext"]),
         ["graha-ext is null in 1 of 2 TypeScript cases (e.g. B#p0)"])
    missing = [ok[0], {k: v for k, v in ok[1].items() if k != "graha-ext"}]
    c.eq("missing key", variants.uncomputed(missing, ["graha-ext"]),
         ["graha-ext is null in 1 of 2 TypeScript cases (e.g. B#p0)"])
    # a case that failed as a whole (an "error" case) is reported by compare.py, not here
    errored = [ok[0], {"id": "B#p0", "error": "SettingsError: x"}]
    c.eq("error case skipped", variants.uncomputed(errored, ["graha-ext"]), [])
    c.eq("every case an error", variants.uncomputed([{"id": "A#p0", "error": "e"}], ["graha-ext"]),
         ["every TypeScript case is an error: nothing was compared"])
    # without "sections", every contract key must be computed (extension keys may be null)
    c.eq("all keys, contract computed", variants.uncomputed([dict(full, id="A#p0", **{"time-ext": None})], None), [])
    c.eq("all keys, contract key null", variants.uncomputed([dict(full, id="A#p0", shadbala=None)], None),
         ["shadbala is null in 1 of 1 TypeScript cases (e.g. A#p0)"])
    c.done()
