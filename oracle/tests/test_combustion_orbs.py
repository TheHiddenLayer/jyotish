"""Oracle tests for SU3 `CombustionInfo.orbs` (dignity.combustion_orbs) and its `graha-ext` key `combustionOrbs`,
package IR-SU (+O) (docs/spec/redesign/IR-SU.md, cited "SU §x").

Expected values come only from the spec delta: the §3 rule table applied by hand to each variant patch of §8.3 (listed
below with the reading of each row), and the default orbs. Of these, the vector SU3-AM-ORBS (SU §7.4) asserts the seven
numbers Astromitra prints (AM-COMB, read from the spec's table at test time: Me 14 (12 retrograde), Ve 10 (8
retrograde), and the direct orbs Ma 17, Ju 11, Sa 15). The rest of the default table is astro-core §7.2's (SU §3
"Classical basis"): the Moon's 12 (Sūrya Siddhānta 10.1) and the retrograde orbs of Mars (17) and Jupiter (11); the
Moon's and Saturn's retrograde orbs follow from the SU §3 rule (the Moon's direct orb; saturnOrb either way). Never
from the TypeScript engine (whose sources for this package were not read). The §3 invariant is checked on the oracle's
own charts.

Run: python -I -m pytest oracle/tests/test_combustion_orbs.py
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

import _vec
from _vec import Checker

import swisseph as swe

import astro
import dignity as dg
import dump
import dump_settings
import synodic as SY

NINE = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]


def _orbs(d, r):
    return {"direct": d, "retrograde": r}


# The default table: astro-core §7.2's (SU §3 "Classical basis"; AM-COMB prints seven of its numbers, SU3-AM-ORBS), with
# the SU §3 rule for the Moon's and Saturn's retrograde orbs (the Moon's direct orb; saturnOrb) and Su, Ra, Ke none
DEFAULT = {"Su": None, "Mo": _orbs(12, 12), "Ma": _orbs(17, 17), "Me": _orbs(14, 12), "Ju": _orbs(11, 11),
           "Ve": _orbs(10, 8), "Sa": _orbs(15, 15), "Ra": None, "Ke": None}


def _with(**rows):
    out = dict(DEFAULT)
    out.update(rows)
    return out


# The SU §8.3 synodic.json patches, each with the §3 table applied by hand:
PATCHES = [
    # 1. useRetrogradeOrbs off: Ma, Me, Ju, Ve report their direct orb as the retrograde one
    ({"core": {"combustion": {"useRetrogradeOrbs": False}}},
     _with(Me=_orbs(14, 14), Ve=_orbs(10, 10))),
    # 2. saturnOrb 16: Saturn's both orbs
    ({"core": {"combustion": {"saturnOrb": 16}}},
     _with(Sa=_orbs(16, 16))),
    # 3. Mercury {15, 12}, Venus {29, 8}, the R orbs on
    ({"core": {"combustion": {"orbs": {"Me": {"direct": 15, "retrograde": 12}, "Ve": {"direct": 29, "retrograde": 8}}}}},
     _with(Me=_orbs(15, 12), Ve=_orbs(29, 8))),
    # 4. the Moon {0, 0}; Mars {30, 0}; Mercury and Venus {30, 30}; Jupiter {0, 30}: the settings' numbers as they are
    ({"core": {"combustion": {"orbs": {"Mo": {"direct": 0, "retrograde": 0}, "Ma": {"direct": 30, "retrograde": 0},
                                       "Me": {"direct": 30, "retrograde": 30}, "Ju": {"direct": 0, "retrograde": 30},
                                       "Ve": {"direct": 30, "retrograde": 30}}}}},
     _with(Mo=_orbs(0, 0), Ma=_orbs(30, 0), Me=_orbs(30, 30), Ju=_orbs(0, 30), Ve=_orbs(30, 30))),
    # 5. R orbs off with Mercury {20, 5}: Mercury {20, 20} (orbs.retrograde is the direct orb), Venus {10, 10}
    ({"core": {"combustion": {"useRetrogradeOrbs": False, "orbs": {"Me": {"direct": 20, "retrograde": 5}}}}},
     _with(Me=_orbs(20, 20), Ve=_orbs(10, 10))),
]


def _scoped(patch, fn):
    with dump_settings.case_scope({"dump_settings": {"calc": patch}}):
        return fn()


def test_default_orbs():
    """SU3-AM-ORBS (SU §7.4): the seven orbs AM-COMB prints, read from the Orb column of its table (an "(R)" orb is the
    retrograde one), against combustion_orbs under the default settings. Then SU §3 with the default settings: the
    whole default table (astro-core §7.2), None for Su, Ra, Ke."""
    c = Checker("SU3 default orbs")
    spec = _vec.read_spec(os.path.join("redesign", "IR-SU.md"))
    rows = _vec.md_table_after(spec, "### 7.4 Combustion entry and exit")
    printed = {}  # (graha, motion) -> the numbers its rows print
    for row in rows:
        graha, orb = row[1], row[6]
        printed.setdefault((graha, "retrograde" if orb.endswith("(R)") else "direct"), set()).add(int(orb.split()[0]))
    c.eq("SU3-AM-ORBS: seven printed orbs", sorted(printed), sorted(
        [("Me", "direct"), ("Me", "retrograde"), ("Ve", "direct"), ("Ve", "retrograde"), ("Ma", "direct"),
         ("Ju", "direct"), ("Sa", "direct")]))
    for (graha, motion), orbs in sorted(printed.items()):
        c.eq("SU3-AM-ORBS %s %s" % (graha, motion), [dg.combustion_orbs(graha)[motion]], sorted(orbs))
    c.eq("defaults", {p: dg.combustion_orbs(p) for p in NINE}, DEFAULT)
    c.eq("ten orb leaves in GRAHA_DEFAULTS", sorted(k for k in dg.GRAHA_DEFAULTS if k.startswith("core.combustion.orbs.")),
         sorted("core.combustion.orbs.%s.%s" % (p, m) for p in ("Mo", "Ma", "Me", "Ju", "Ve")
                for m in ("direct", "retrograde")))
    c.done()


def test_variant_patches():
    """SU §3 over the SU §8.3 patches (the synodic.json file carries exactly these), and the Moon's retrograde orb never
    applied."""
    c = Checker("SU3 variant patches")
    with open(os.path.join(_vec.ORACLE, "variants", "synodic.json"), encoding="utf-8") as f:
        c.eq("synodic.json patches", json.load(f)["patches"], [p for p, _w in PATCHES])
    for i, (patch, want) in enumerate(PATCHES):
        c.eq("patch %d" % (i + 1), _scoped(patch, lambda: {p: dg.combustion_orbs(p) for p in NINE}), want)
    moon = {"core.combustion.orbs.Mo.direct": 12, "core.combustion.orbs.Mo.retrograde": 5}
    c.eq("the Moon's retrograde setting is never applied", dg.combustion_orbs("Mo", moon), _orbs(12, 12))
    c.eq("Saturn ignores useRetrogradeOrbs", dg.combustion_orbs("Sa", {"core.combustion.useRetrogradeOrbs": False,
                                                                       "core.combustion.saturnOrb": 16}), _orbs(16, 16))
    c.eq("fractional orbs kept as given", dg.combustion_orbs("Ju", {"core.combustion.orbs.Ju.direct": 10.5,
                                                                    "core.combustion.orbs.Ju.retrograde": 9.25}),
         _orbs(10.5, 9.25))
    c.done()


def test_validation():
    """SU §8.2: each orb leaf a number in [0, 30], as the TypeScript schema's num(0, 30); anything else is refused (and
    is INVALID_SETTINGS at the SU1 entry)."""
    c = Checker("SU3 validation")
    for v in (0, 30, 0.0, 29.999, 12.5):
        c.eq("orb %r accepted" % (v,), dg.combustion_orbs("Me", {"core.combustion.orbs.Me.direct": v})["direct"], v)
    for v in (-0.001, 30.0001, True, False, "12", None, math.nan, math.inf, [12]):
        try:
            dg.combustion_orbs("Me", {"core.combustion.orbs.Me.retrograde": v})
            c.eq("orb %r refused" % (v,), False, True)
        except ValueError:
            c.eq("orb %r refused" % (v,), True, True)
        try:
            SY.settings({"core.combustion.orbs.Ve.direct": v})
            c.eq("SU1 orb %r refused" % (v,), False, True)
        except SY.SynodicError as e:
            c.eq("SU1 orb %r INVALID_SETTINGS" % (v,), e.code, "INVALID_SETTINGS")
    c.done()


def test_invariant_on_charts():
    """SU §3 invariant: for every graha with orbs, orbDeg = (retrograde ? orbs.retrograde : orbs.direct), and combust =
    sepDeg < orbDeg; Su, Ra, Ke have no orbs and no orbDeg. 500 charts (1900-2100) under the defaults and each patch."""
    c = Checker("SU3 invariant")
    rnd = random.Random(4242)
    astro.init()
    charts = []
    for _ in range(500):
        b = astro.bodies(rnd.uniform(2415020.5, 2488069.5))
        charts.append(({p: b[p]["lon"] for p in NINE}, {p: b[p]["retro"] for p in NINE}))
    seen_r = set()
    for patch in [{}] + [p for p, _w in PATCHES]:
        bad = []
        for lons, retro in charts:
            def run(lons=lons, retro=retro):
                return dg.combustion(lons, retro), {p: dg.combustion_orbs(p) for p in NINE}
            comb, orbs = _scoped(patch, run)
            for p in NINE:
                o = orbs[p]
                if o is None:
                    ok = comb[p]["orbDeg"] is None and comb[p]["combust"] is False
                else:
                    ok = (comb[p]["orbDeg"] == (o["retrograde"] if retro[p] else o["direct"])
                          and comb[p]["combust"] == (comb[p]["sepDeg"] < comb[p]["orbDeg"]))
                    if retro[p]:
                        seen_r.add(p)
                if not ok:
                    bad.append((p, comb[p], o))
        c.eq("patch %r: invariant on 500 charts" % (patch,), bad[:3], [])
    c.eq("the sample has retrograde Ma, Me, Ju, Ve, Sa", sorted(seen_r), ["Ju", "Ma", "Me", "Sa", "Ve"])
    c.done()


def test_measure_and_unknown_time():
    """SU §3: the same numbers under kālāṃśa (the orbs depend on the settings only), and no `orbs` key among the
    unknown-time keys (the oracle's UT-7.2 list on a day with a Mercury station and unequal Mercury orbs keeps
    dignity.combustion.Me.orb, which is about orbDeg)."""
    c = Checker("SU3 measure, unknown time")
    for patch, want in [({}, DEFAULT)] + PATCHES:
        for measure in SY.MEASURES:
            s = _scoped(patch, lambda m=measure: SY.settings({SY.MEASURE_KEY: m}))
            c.eq("%s %r" % (measure, patch), {p: dg.combustion_orbs(p, {k: s[k] for k in dg.GRAHA_DEFAULTS})
                                              for p in NINE}, want)
    import unknown_time  # the UT-7.2 key list (E15's oracle); imported here only
    jd = swe.julday(2026, 2, 26, 6.0)  # 11:30 IST on the day of Mercury's station (SU §7.8)
    case = {"id": "ut-station", "jd_ut": jd, "lat": 13.08, "lon": 80.27, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": swe.deltat(jd), "dump_settings": {"calc": {"core": {"combustion": {"orbs": {
                "Me": {"direct": 15, "retrograde": 12}}}}}}}
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            ut = unknown_time.unknown_ext(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()
    keys = ut["indeterminate_conditional"]
    c.eq("dignity.combustion.Me.orb listed (the R flag turns at the station)", "dignity.combustion.Me.orb" in keys, True)
    c.eq("no orbs key", [k for k in keys if k.endswith(".orbs")], [])
    c.done()


def test_graha_ext_combustion_orbs():
    """SU §8.2: graha-ext gains combustionOrbs after yuddhaExcluded (the nine grahas Su … Ke in order, each {direct,
    retrograde} or null), compared exactly; VARIANTS['graha-ext'] = sorted(GRAHA_DEFAULTS) gains the ten orb leaves; an
    orb patch is honoured; kālāṃśa still nulls the section."""
    c = Checker("SU3 graha-ext")
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    jd = swe.julday(2026, 2, 28, 12.0)
    case = {"id": "graha", "jd_ut": jd, "lat": 13.08, "lon": 80.27, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": swe.deltat(jd)}
    c.eq("VARIANTS", dg.VARIANTS["graha-ext"], sorted(dg.GRAHA_DEFAULTS))
    c.eq("orb leaves declared", [k for k in SY.ORB_LEAVES if k not in dg.VARIANTS["graha-ext"]], [])
    fn, supported = externals["graha-ext"]
    for patch, want in [({}, DEFAULT)] + PATCHES:
        pc = dict(case, dump_settings={"calc": patch}) if patch else case
        dump_settings.check(pc, supported)
        swe.set_delta_t_userdef(pc["delta_t"])
        try:
            with dump_settings.case_scope(pc):
                g = fn(pc)
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
            astro.init()
        c.eq("keys %r" % (patch,), list(g), ["vargaDignity", "yuddha", "yuddhaExcluded", "combustionOrbs"])
        c.eq("graha order %r" % (patch,), list(g["combustionOrbs"]), NINE)
        c.eq("combustionOrbs %r" % (patch,), g["combustionOrbs"], want)
        c.eq("JSON round trip %r" % (patch,), json.loads(json.dumps(g["combustionOrbs"])), want)
    out = dump.dump_case(dict(case, dump_settings={"calc": {"core": {"combustion": {"measure": "kalamsha"}}}}),
                         externals, dump.core_variants())
    c.eq("kālāṃśa nulls graha-ext", out["graha-ext"], None)
    c.done()
