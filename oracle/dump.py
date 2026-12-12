"""Oracle canonical dump (docs/ARCHITECTURE.md "Cross-check canonical dump").

Usage: python -I oracle/dump.py cases.json out.json

cases.json: JSON array of { id, jd_ut, lat, lon, alt, tz_offset_hours, delta_t [, dump_settings] } (jd_ut = UT1 JD; delta_t = ΔT in
            days from the app's SE build, written by gen_cases.py). For the whole case SE's ΔT is fixed to delta_t
            with swe.set_delta_t_userdef (the TypeScript runner does the same), so pyswisseph 2.10.03's ΔT table
            cannot cause diffs; SE's own model is restored after each case. A case without delta_t is an error.
            Optional dump_settings = { ashtottari_force: bool, calc: {...}, trial_offset_ms: int }: ashtottari_force
            (default false) only affects "dashas-ext" (ARCHITECTURE "Extension: dashas-ext"); calc is a CalcSettings
            patch (ARCHITECTURE "dump_settings.calc", py/dump_settings.py): a section whose module does not declare
            every patch leaf in its VARIANTS is null, never computed with the default rule. trial_offset_ms (BT6,
            docs/spec/redesign/IC.md §11) dumps the case at jd_ut + trial_offset_ms / 86400000 with every other field
            unchanged (trial_case); a value that is not an integer number of milliseconds of absolute value at most
            21 600 000 makes the case an error entry {"id", "error"}, as a bad calc patch does.
out.json:   JSON array of canonical dump objects (default settings), one per case, each with
            "id" plus the contract keys and the extension keys (py/dump_registry.py). Sections owned by other
            oracle modules (vimshottari, panchanga, panchanga-ext, ashtakavarga, shadbala, dashas-ext, strength-ext
            and every extension key) are imported defensively: if the module or function is missing, or it raises,
            the key is null and a note goes to stderr. The one exception (IC §13): a key of
            dump_registry.OMIT_UNTIL_LANDED whose function is missing is left out of every case, with one note per
            run, so that it is absent on both sides until its owning package lands it.
out.match.json (the match sidecar, compare.match_sidecar): the pair leg of docs/spec/compatibility.md §8.3, written
            when cases.json has at least two plain cases (objects with a string id and no dump_settings): the
            MatchResults [{"id", "match"} | {"id", "error"}] of every pair of oracle/variants/match-pairs.json, then
            one random pair per plain case (py/matching.py gate_pairs, run_pairs). Otherwise no sidecar is written and
            one left by an earlier run at that path is removed. A leg that gate_pairs refuses (a pair id that occurs
            twice) is written as the one entry {"id": "<match leg>", "error"}. compare.py compares the two sidecars.
"""

import importlib
import json
import os
import sys
import traceback

import swisseph as swe

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "py"))  # python -I does not add the script directory
sys.path.append(HERE)  # oracle/compare.py (match_sidecar), after py/
# found only after the inserts above, so imported through importlib (as compare.py does)
astro = importlib.import_module("astro")
compare = importlib.import_module("compare")
vargas = importlib.import_module("vargas")
jaimini = importlib.import_module("jaimini")
dump_registry = importlib.import_module("dump_registry")
dump_settings = importlib.import_module("dump_settings")

# key -> list of (module, function) candidates, tried in order (py/dump_registry.py)
EXTERNAL = dump_registry.EXTERNAL


def _warn(msg):
    sys.stderr.write("[oracle dump] " + msg + "\n")


def _variants(mod, key):
    """The calc-patch leaves module `mod` implements for dump key `key` (py/dump_settings.py VARIANTS)."""
    return tuple(getattr(mod, "VARIANTS", {}).get(key, ()))


def _resolve(key):
    """(callable, implemented calc variants) for an externally owned dump key; (None, ()) if unavailable."""
    for mod_name, fn_name in EXTERNAL[key]:
        try:
            mod = importlib.import_module(mod_name)
        except Exception as e:  # missing or broken module
            if not isinstance(e, ModuleNotFoundError):
                _warn("import %s failed: %r" % (mod_name, e))
            continue
        fn = getattr(mod, fn_name, None)
        if callable(fn):
            return fn, _variants(mod, key)
    if key in dump_registry.OMIT_UNTIL_LANDED:
        _warn("'%s' not landed -> omitted" % key)
    else:
        _warn("no implementation for '%s' -> null" % key)
    return None, ()


def core_variants():
    """Implemented calc variants of the core keys, from their owning modules (py/dump_registry.py CORE_OWNERS)."""
    return {key: _variants(importlib.import_module(mod), key) for key, mod in dump_registry.CORE_OWNERS.items()}


def core_dump(case):
    """Keys owned by astro.py / vargas.py / jaimini.py."""
    astro.init()
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    aya, bodies = astro.positions(case)
    lons = {p: bodies[p]["lon"] for p in astro.PLANETS}
    points = dict(lons)
    points["As"] = bodies["As"]["lon"]

    shift = astro.date_line_shift(case.get("tz_offset_hours"), lon)  # AC §6.2 Review log 10
    day = astro.hindu_day(jd, lat, lon, shift=shift)  # AC §6.2 default hinduGeometric sunrise

    return {
        "ayanamsa": aya,
        "bodies": bodies,
        "vargas": vargas.vargas_for(points),
        "nakshatra": {c: astro.nakshatra_pada(l) for c, l in points.items()},
        "karakas": jaimini.karakas_dump(lons),
        "arudhas": jaimini.arudhas(points["As"], lons),
        "special_lagnas": jaimini.special_lagnas_dump(case, day),
        "upagrahas": jaimini.upagrahas_dump(case, day, lons["Su"]),
    }


TRIAL_OFFSET_MAX_MS = 21600000  # IC §10.1 TRIAL_OFFSET_MAX_MS: 6 h, the largest birth-time uncertainty U
MS_PER_DAY = 86400000


def trial_offset_ms(case):
    """IC §11: the case's dump_settings.trial_offset_ms as an int, or None when the case does not carry it (no
    dump_settings object, or no such key). The value must be an integer-valued JSON number (an int that is not a bool,
    or a float with is_integer() true) of absolute value at most TRIAL_OFFSET_MAX_MS; -0 reads as 0. Anything else,
    null included, raises ValueError, which makes the case an error entry."""
    ds = case.get("dump_settings")
    if not isinstance(ds, dict) or "trial_offset_ms" not in ds:
        return None
    v = ds["trial_offset_ms"]
    integral = (isinstance(v, int) and not isinstance(v, bool)) or (isinstance(v, float) and v.is_integer())
    if not integral or abs(v) > TRIAL_OFFSET_MAX_MS:
        raise ValueError("dump_settings.trial_offset_ms must be an integer number of milliseconds of absolute value "
                         "at most %d, not %s" % (TRIAL_OFFSET_MAX_MS, json.dumps(v)))
    return int(v)


def trial_case(case, v):
    """IC §11: the case that a trial offset of v ms dumps. jd_ut becomes jd_ut + v / 86400000 in IEEE-754 double
    arithmetic, the quotient first; both operations are correctly rounded, so the TypeScript runner's jdAtMs gives the
    same double. Every other field is the case's own: id, lat, lon, alt, tz_offset_hours (so the civil date and the
    date-line shift are those of the shifted instant at that fixed offset), delta_t (ΔT stays the case's) and
    dump_settings without trial_offset_ms (calc and ashtottari_force still apply)."""
    jd = case.get("jd_ut")
    if isinstance(jd, bool) or not isinstance(jd, (int, float)):
        raise ValueError("a trial offset needs a numeric jd_ut, not %s" % json.dumps(jd))
    out = dict(case, jd_ut=jd + v / MS_PER_DAY)
    rest = {k: x for k, x in case["dump_settings"].items() if k != "trial_offset_ms"}
    if rest:
        out["dump_settings"] = rest
    else:
        del out["dump_settings"]
    return out


def dump_case(case, externals, core_supported=None):
    """Dump one case with SE's ΔT fixed to case["delta_t"] (ARCHITECTURE contract), restored afterwards. A case with
    dump_settings.trial_offset_ms is dumped as its trial_case."""
    dt = case.get("delta_t")
    if not isinstance(dt, float) or not abs(dt) < 1.0:
        return {"id": case.get("id"), "error": "case has no valid delta_t (days): %r" % (dt,)}
    try:
        dump_settings.calc_patch(case)
        v = trial_offset_ms(case)
        if v is not None:
            case = trial_case(case, v)
    except ValueError as e:
        return {"id": case.get("id"), "error": repr(e)}
    swe.set_delta_t_userdef(dt)
    try:
        with dump_settings.case_scope(case):
            return _dump_case(case, externals, core_supported or {})
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _dump_case(case, externals, core_supported):
    out = {"id": case.get("id")}
    try:
        out.update(core_dump(case))
    except Exception as e:
        _warn("core failed for case %r: %r" % (case.get("id"), e))
        traceback.print_exc(file=sys.stderr)
        out["error"] = repr(e)
    for key in dump_registry.CORE_OWNERS:  # a calc variant the core key does not implement nulls it
        if key in out:
            try:
                dump_settings.check(case, core_supported.get(key, ()))
            except dump_settings.UnsupportedVariant as e:
                _warn("%s for case %r: %s -> null" % (key, case.get("id"), e))
                out[key] = None
    for key in EXTERNAL:
        fn, supported = externals.get(key, (None, ()))
        if fn is None and key in dump_registry.OMIT_UNTIL_LANDED:
            continue  # IC §13: absent, not null, until the owning package lands it
        val = None
        if fn is not None:
            try:
                dump_settings.check(case, supported)
                val = fn(case)
            except dump_settings.UnsupportedVariant as e:
                _warn("%s for case %r: %s -> null" % (key, case.get("id"), e))
                val = None
            except Exception as e:
                _warn("%s failed for case %r: %r" % (key, case.get("id"), e))
                val = None
            finally:
                astro.init()  # restore global SE state for the next section
        out[key] = val
    # canonical key order
    return {k: out[k] for k in dump_registry.KEY_ORDER + ["error"] if k in out}


def match_leg(cases, out_path):
    """compatibility §8.3: write the pair leg of `cases` to the match sidecar of `out_path` (compare.match_sidecar), or,
    when the leg is empty, remove a sidecar left there by an earlier run. A pair that raises is an {"id", "error"}
    entry (as a case is here); a matching.py that cannot be imported, or a leg that gate_pairs refuses (a repeated pair
    id), gives one error entry, which compare.py reports.
    Returns the number of pairs written (0 for an empty leg)."""
    path = compare.match_sidecar(out_path)
    try:
        matching = importlib.import_module("matching")
        pairs = matching.gate_pairs(cases)
    except Exception as e:
        _warn("match leg unavailable: %r" % (e,))
        result = [{"id": "<match leg>", "error": repr(e)}]
    else:
        if not pairs:
            if os.path.exists(path):
                os.remove(path)
            return 0
        result = matching.run_pairs({"pairs": pairs})
        astro.init()
        for r in result:
            if "error" in r:
                _warn("match pair %s: %s" % (r["id"], r["error"]))
    with open(path, "w") as f:
        json.dump(result, f, indent=1)
    return len(result)


def main(argv):
    if len(argv) != 3:
        sys.stderr.write("usage: dump.py cases.json out.json\n")
        return 2
    with open(argv[1]) as f:
        cases = json.load(f)
    externals = {k: _resolve(k) for k in EXTERNAL}
    core_supported = core_variants()
    result = [dump_case(c, externals, core_supported) for c in cases]
    with open(argv[2], "w") as f:
        json.dump(result, f, indent=1)
    match_leg(cases if isinstance(cases, list) else [], argv[2])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
