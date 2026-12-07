"""Oracle canonical dump (docs/ARCHITECTURE.md "Cross-check canonical dump").

Usage: python -I oracle/dump.py cases.json out.json

cases.json: JSON array of { id, jd_ut, lat, lon, alt, tz_offset_hours, delta_t [, dump_settings] } (jd_ut = UT1 JD; delta_t = ΔT in
            days from the app's SE build, written by gen_cases.py). For the whole case SE's ΔT is fixed to delta_t
            with swe.set_delta_t_userdef (the TypeScript runner does the same), so pyswisseph 2.10.03's ΔT table
            cannot cause diffs; SE's own model is restored after each case. A case without delta_t is an error.
            Optional dump_settings = { ashtottari_force: bool } (default false) only affects "dashas-ext"
            (ARCHITECTURE "Extension: dashas-ext").
out.json:   JSON array of canonical dump objects (default settings), one per case, each with
            "id" plus the contract keys. Sections owned by other oracle modules (vimshottari,
            panchanga, panchanga-ext, ashtakavarga, shadbala, dashas-ext, strength-ext) are imported defensively: if the module or
            function is missing, or it raises, the key is null and a note goes to stderr.
"""

import importlib
import json
import os
import sys
import traceback

import swisseph as swe

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "py"))

import astro  # noqa: E402
import vargas  # noqa: E402
import dignity_jaimini as dj  # noqa: E402

# key -> list of (module, function) candidates, tried in order
EXTERNAL = {
    "vimshottari": [("dashas", "vimshottari"), ("dasha", "vimshottari")],
    "panchanga": [("panchanga", "panchanga")],
    "panchanga-ext": [("panchanga_ext", "panchanga_ext")],  # ARCHITECTURE "Extension: panchanga-ext"
    "ashtakavarga": [("strength", "ashtakavarga"), ("ashtakavarga", "ashtakavarga")],
    "shadbala": [("strength", "shadbala"), ("shadbala", "shadbala")],
    "dashas-ext": [("dashas_ext", "dashas_ext")],  # ARCHITECTURE "Extension: dashas-ext"
    "strength-ext": [("strength_ext", "strength_ext")],  # ARCHITECTURE "Extension: strength-ext"
}


def _warn(msg):
    sys.stderr.write("[oracle dump] " + msg + "\n")


def _resolve(key):
    """Find a callable for an externally owned dump key; None if unavailable."""
    for mod_name, fn_name in EXTERNAL[key]:
        try:
            mod = importlib.import_module(mod_name)
        except Exception as e:  # missing or broken module
            if not isinstance(e, ModuleNotFoundError):
                _warn("import %s failed: %r" % (mod_name, e))
            continue
        fn = getattr(mod, fn_name, None)
        if callable(fn):
            return fn
    _warn("no implementation for '%s' -> null" % key)
    return None


def core_dump(case):
    """Keys owned by astro.py / vargas.py / dignity_jaimini.py."""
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
        "karakas": dj.karakas_dump(lons),
        "arudhas": dj.arudhas(points["As"], lons),
        "special_lagnas": dj.special_lagnas_dump(case, day),
        "upagrahas": dj.upagrahas_dump(case, day, lons["Su"]),
    }


def dump_case(case, externals):
    """Dump one case with SE's ΔT fixed to case["delta_t"] (ARCHITECTURE contract), restored afterwards."""
    dt = case.get("delta_t")
    if not isinstance(dt, float) or not abs(dt) < 1.0:
        return {"id": case.get("id"), "error": "case has no valid delta_t (days): %r" % (dt,)}
    swe.set_delta_t_userdef(dt)
    try:
        return _dump_case(case, externals)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _dump_case(case, externals):
    out = {"id": case.get("id")}
    try:
        out.update(core_dump(case))
    except Exception as e:
        _warn("core failed for case %r: %r" % (case.get("id"), e))
        traceback.print_exc(file=sys.stderr)
        out["error"] = repr(e)
    for key in ("vimshottari", "panchanga", "panchanga-ext", "ashtakavarga", "shadbala", "dashas-ext", "strength-ext"):
        fn = externals.get(key)
        val = None
        if fn is not None:
            try:
                val = fn(case)
            except Exception as e:
                _warn("%s failed for case %r: %r" % (key, case.get("id"), e))
                val = None
            finally:
                astro.init()  # restore global SE state for the next section
        out[key] = val
    # canonical key order
    order = ["id", "ayanamsa", "bodies", "vargas", "nakshatra", "vimshottari", "panchanga", "panchanga-ext",
             "ashtakavarga", "shadbala", "strength-ext", "karakas", "arudhas", "special_lagnas", "upagrahas",
             "dashas-ext", "error"]
    return {k: out[k] for k in order if k in out}


def main(argv):
    if len(argv) != 3:
        sys.stderr.write("usage: dump.py cases.json out.json\n")
        return 2
    with open(argv[1]) as f:
        cases = json.load(f)
    externals = {k: _resolve(k) for k in EXTERNAL}
    result = [dump_case(c, externals) for c in cases]
    with open(argv[2], "w") as f:
        json.dump(result, f, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
