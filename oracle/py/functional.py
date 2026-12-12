"""Independent oracle (N-version): natural and functional natures, docs/spec/functional.md (cited FN §x), package E10a.

Written only from the spec text (FN §0-§3) and the external vectors of test/fixtures/external/E10a.json; the
TypeScript sources and diff of package E10a were not read when it was written (plan-final §2 rule 2). Positions come
from astro.py (`astro.positions`, the dump case's chart); every rule below is implemented here.

Later changes, not made by the oracle's own (+O) agent; each was made from amended spec text, and no value in this
module comes from the TypeScript engine:
- E10a reconcile (2026-12-07, FN §6 step 3): `norm360` changed from x - 360*floor(x/360) to astro-core §1.4 `norm`
  (FN §0 as amended), by the agent that also wrote and read the TypeScript side. The independent checks are the FN §4
  vector (Moon 100 - 2**-46 behind a Sun at 100 is waxing) and the test against `astro.norm` on edge inputs.
- E10a fix round 1 (2026-12-07, FN §6 step 4): the trace line `disputed Q6` (FN §2.7) added from the amended §2.7 text
  by the fix agent, who had also read and edited the TypeScript side. The independent check is the spec grid test
  (FN §2.8, read from the markdown at test time) and the §2.7 Result list.
- E10a fix round 2 (2026-12-07, FN §6 step 5): the cell kind `excluded` (FN §2.4.1, Q14: Ge Me, Ge Sa, Sg Mo, Sg Sa
  neutral by "eka eva", BPHS 34.25 / 34.37) and the dispute lines `disputed Q4` / `Q14` / `Q15` (FN §2.7) added from
  the amended spec text by the fix agent, who also edited the TypeScript side. The independent checks are the spec
  tables read from the markdown at test time (FN §2.4.2, §2.7 Result lists, §2.8 grid, §2.9 dispute texts) and the
  E10a.json FN-03 / FN-09 vectors (re-read from Santhanam and the Devanagari).
- E10a fix round 3 (2026-12-07, FN §6 step 6): the trace line `qualified 34.21 dependence` (FN §2.4.3, §2.7, Q16:
  BPHS 34.21's condition on the Aries Jupiter) added from the amended spec text by the fix agent, who also edited the
  TypeScript side. The independent checks are the FN §2.4.3 qualification table and the §2.8 grid read from the
  markdown at test time, and E10a.json FN-01..12 `qualifiedNamed` (re-read in the Devanagari, Santhanam and BPHS-G).

FN §1 (natural natures) is implemented in this module, not taken from strength.py: FN §3 allows reusing strength.py
only if it returns the §1.3 ruleIds, the co-tenant list and the equidistant fallback, and strength.py `natures` returns
only +1/-1. (Its tie distance is the FN §1.3 step 4 abs(λg − λMe), as strength §B0.3 now words it, E7b fix round 1;
tests/test_functional.py `test_strength_unit_aligned` checks that the two modules give the same natures.)

Planet codes: Su Mo Ma Me Ju Ve Sa Ra Ke (PLANET_IDS order, FN §0). Signs 0 = Aries .. 11 = Pisces.

Entry points:
    chart_natures(lons, s=None)       -> {Su..Ke: {nature, ruleId, coTenants, tieBreakUsed, decidedBy}}   (FN §1)
    nature_warnings(natures)          -> [] or [NATURE_TIE_BREAK warning]                                (FN §1.4)
    chart_functional(lagna, basis)    -> {lagnaSign, basis, byPlanet: {Su..Sa: {...}}}                    (FN §2)
    functional_ext(case)              -> the "functional-ext" dump object                                 (FN §3)
All values are discrete; compare.py compares them exactly (FN §3: no tolerance hook).
"""

import math

import astro
import dump_settings

# ---------------------------------------------------------------------------------------------
# FN §0 conventions
# ---------------------------------------------------------------------------------------------

PLANET_IDS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = PLANET_IDS[:7]  # FN §2.1: functional natures for Su..Sa only (BPHS 34.16)
SIGN_ABBR = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]
# FN §0 "Lords": one lord per sign (CAN-006); the nodes own no sign.
SIGN_LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]
# FN §1.4: English names for the warning message (display §2.1: the nodes' English name is their IAST, Rāhu).
ENGLISH = {"Su": "Sun", "Mo": "Moon", "Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus",
           "Sa": "Saturn", "Ra": "Rāhu", "Ke": "Ketu"}

BENEFIC, MALEFIC = "benefic", "malefic"
AUS, SLI, NEU, MAL = "auspicious", "slightlyAuspicious", "neutral", "malefic"  # FunctionalVerdict (FN §2.4.1)
GRADED, ASSOC, YOGA, EXCL, SILENT = "graded", "association", "yoga-named", "excluded", "silent"  # kinds (FN §2.4.1)


def norm360(x):
    """FN §0: norm360 is astro-core §1.4 norm, always in [0, 360): r = fmod(x, 360) (sign of x), r += 360 if r < 0,
    then r -= 360 if r >= 360. A value that rounds to 360 is 0 (x = -2**-46: x + 360 rounds to 360 -> 0); the bare
    x - 360*floor(x/360) would return 360.0 there and give a Moon one ulp behind the Sun e = 360 (FN §1.2, §4)."""
    r = math.fmod(x, 360.0)
    if r < 0:
        r += 360.0
    if r >= 360.0:
        r -= 360.0
    return r + 0.0  # -0.0 -> +0.0


def sign(lon):
    """FN §0: sign(λ) = floor(norm360(λ)/30), half-open (30.000000° is Taurus); norm360 < 360, so 0..11."""
    return int(math.floor(norm360(lon) / 30.0))


def house(s, lagna):
    """FN §0: h(s) = ((s − L) mod 12) + 1 (mathematical mod; the Lagna sign is house 1)."""
    return (s - lagna) % 12 + 1


# ---------------------------------------------------------------------------------------------
# Settings (FN §1.3, §2.1) and calc variants (FN §3)
# ---------------------------------------------------------------------------------------------

DEFAULTS = {
    "strength.common.mercuryRule": "majority",
    "strength.common.mercuryTieRule": "nearest",
    "strength.common.nodesCountForMercury": True,
    "yogas.functional.basis": "bphs34-table",
}
_ENUMS = {
    "strength.common.mercuryRule": ("majority", "anyMalefic"),
    "strength.common.mercuryTieRule": ("nearest", "benefic", "malefic"),
    "yogas.functional.basis": ("bphs34-table", "derived"),
}
_BOOLS = ("strength.common.nodesCountForMercury",)

# FN §3: the calc-patch leaves this section implements (py/dump_settings.py); any other leaf nulls the section.
VARIANTS = {"functional-ext": ["strength.common.mercuryRule", "strength.common.mercuryTieRule",
                               "strength.common.nodesCountForMercury", "yogas.functional.basis"]}


def settings(overrides=None):
    """DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides` ({path: value})."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("functional oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("functional oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in _BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("functional oracle: %s = %r is not a boolean" % (k, s[k]))
    return s


# ---------------------------------------------------------------------------------------------
# FN §1 natural natures
# ---------------------------------------------------------------------------------------------

_FIXED = {"Ju": (BENEFIC, "fixed-benefic"), "Ve": (BENEFIC, "fixed-benefic"),
          "Su": (MALEFIC, "fixed-malefic"), "Ma": (MALEFIC, "fixed-malefic"), "Sa": (MALEFIC, "fixed-malefic"),
          "Ra": (MALEFIC, "node-malefic"), "Ke": (MALEFIC, "node-malefic")}


def moon_nature(lons):
    """FN §1.2 moon-paksha: benefic iff e = norm360(λMo − λSu) < 180 (e = 180 exactly is waning, malefic)."""
    return BENEFIC if norm360(lons["Mo"] - lons["Su"]) < 180.0 else MALEFIC


def _record(nature, rule_id, co_tenants=(), decided_by=None):
    """FN §1.3 step 5: basis.coTenants (Mercury only) and tieBreakUsed iff the ruleId starts with "mercury-tie-"."""
    return {"nature": nature, "ruleId": rule_id, "coTenants": list(co_tenants),
            "tieBreakUsed": rule_id.startswith("mercury-tie-"), "decidedBy": decided_by}


def mercury_nature(lons, nature_of, s):
    """FN §1.3 steps 1-4. `nature_of[g]` = the §1.2 nature of every graha other than Mercury."""
    me_sign = sign(lons["Me"])
    nodes = s["strength.common.nodesCountForMercury"]
    # step 1: co-tenants in PLANET_IDS order; Ra/Ke left out when nodesCountForMercury = false
    co = [g for g in PLANET_IDS
          if g != "Me" and (nodes or g not in ("Ra", "Ke")) and sign(lons[g]) == me_sign]
    if not co:  # step 2 (before the rule choice: alone, Mercury is benefic)
        return _record(BENEFIC, "mercury-alone", co)
    malefics = [g for g in co if nature_of[g] == MALEFIC]
    benefics = [g for g in co if nature_of[g] == BENEFIC]
    if s["strength.common.mercuryRule"] == "anyMalefic":  # step 3
        return _record(MALEFIC if malefics else BENEFIC, "mercury-any-malefic", co)
    b, m = len(benefics), len(malefics)  # step 4 (majority)
    if m > b:
        return _record(MALEFIC, "mercury-majority", co)
    if b > m:
        return _record(BENEFIC, "mercury-majority", co)
    tie = s["strength.common.mercuryTieRule"]  # b = m > 0
    if tie == "benefic":
        return _record(BENEFIC, "mercury-tie-benefic", co)
    if tie == "malefic":
        return _record(MALEFIC, "mercury-tie-malefic", co)
    # nearest: d(g) = abs(λg − λMe), one subtraction and an absolute value (normative expression), compared exactly
    d = {g: abs(lons[g] - lons["Me"]) for g in co}
    dmin = min(d.values())
    nearest = [g for g in co if d[g] == dmin]  # N, in PLANET_IDS order
    kinds = {nature_of[g] for g in nearest}
    if len(kinds) == 1:
        return _record(kinds.pop(), "mercury-tie-nearest", co, nearest[0])
    return _record(BENEFIC, "mercury-tie-nearest-equidistant", co, None)


def chart_natures(lons, s=None):
    """FN §1: the nine natures from the D1 longitudes {Su..Ke: λ} (no Lagna, no sunrise needed: polar charts too)."""
    s = settings() if s is None else s
    out = {}
    nature_of = {}
    for g in PLANET_IDS:
        if g == "Me":
            continue
        if g == "Mo":
            out[g] = _record(moon_nature(lons), "moon-paksha")
        else:
            out[g] = _record(*_FIXED[g])
        nature_of[g] = out[g]["nature"]
    out["Me"] = mercury_nature(lons, nature_of, s)
    return {g: out[g] for g in PLANET_IDS}


def nature_warnings(natures, with_message=False):
    """FN §1.4 NATURE_TIE_BREAK: one info warning iff Mercury's ruleId is mercury-tie-nearest[-equidistant]."""
    me = natures["Me"]
    if me["ruleId"] not in ("mercury-tie-nearest", "mercury-tie-nearest-equidistant"):
        return []
    w = {"code": "NATURE_TIE_BREAK", "severity": "info",
         "data": {"ruleId": me["ruleId"], "decidedBy": me["decidedBy"]}}
    if with_message:
        w["source"] = "functional §1.4"
        if me["ruleId"] == "mercury-tie-nearest":
            w["message"] = ("Mercury's natural nature was decided by its nearest co-tenant, %s, because its benefic "
                            "and malefic co-tenants were equal in number. This tie-break (V. P. Jain) has not been "
                            "checked against its primary source." % ENGLISH[me["decidedBy"]])
        else:
            w["message"] = ("Mercury's benefic and malefic co-tenants were equal in number and the nearest of them "
                            "were equally far, so Mercury is taken as benefic (this program's rule).")
    return [w]


# ---------------------------------------------------------------------------------------------
# FN §2 functional natures
# ---------------------------------------------------------------------------------------------

KONA = {1, 5, 9}
KENDRA = {4, 7, 10}           # house 1 is in the trikona set only (FN §0 "House sets")
KONA_NO_LAGNA = {5, 9}        # R2 and the yogakaraka flag (FN §2.3, §2.6)
TRISHADAYA = {3, 6, 11}
TRIMADAYA = {3, 7, 11}        # R4 (34.6)
SAHACARYA = {2, 12}
NATURAL_BENEFIC_STATIC = {"Mo", "Me", "Ju", "Ve"}  # FN §2.2 (BPHS 34.10; static, Q6)
LUMINARIES = {"Su", "Mo"}


def houses_ruled(p, lagna):
    """FN §2.2: h(s) of every sign p rules, ascending (one house for Su/Mo, two for the others)."""
    return sorted(house(s, lagna) for s in range(12) if SIGN_LORD[s] == p)


def house_class(p, h):
    """FN §2.2 class token of house h for planet p."""
    if h in KONA:
        return "kona"
    if h in KENDRA:
        return "kendra-benefic" if p in NATURAL_BENEFIC_STATIC else "kendra-malefic"
    if h in TRISHADAYA:
        return "trishadaya"
    if h in SAHACARYA:
        return "sahacarya"
    if h == 8:
        return "randhra"
    raise AssertionError("house out of range: %r" % (h,))


def derive(p, hs):
    """FN §2.3: (derivedRuleId, derivedVerdict) of the first rule R1..R9 that matches H = set(hs)."""
    H = set(hs)
    if p in LUMINARIES and H == {8}:
        return "34.7-luminary-randhra", NEU                     # R1
    if H & KENDRA and H & KONA_NO_LAGNA:
        return "34.13-kendra-kona", AUS                         # R2
    if 8 in H and H & KONA:
        return "34.6-randhra-kona", AUS                         # R3
    if 8 in H and H & TRIMADAYA:
        return "34.6-randhra-trimadaya", MAL                    # R4
    if H & KONA:
        return "34.2-kona", AUS                                 # R5
    if H & TRISHADAYA:
        return "34.4-trishadaya", MAL                           # R6
    if H & KENDRA and p in NATURAL_BENEFIC_STATIC:
        return "34.10-kendradhipatya", MAL                      # R7
    if H & KENDRA:
        return "34.2-kendra-krura", NEU                         # R8 (p in Su, Ma, Sa)
    if H <= SAHACARYA:
        return "34.5-sahacarya", NEU                            # R9
    raise AssertionError("FN §2.3: no derivation rule matched %s with houses %r" % (p, hs))  # internal error


# FN §2.4.2 table, one row per Lagna, columns Su..Sa: (verdict, verse[, kind]) with kind "graded" when omitted;
# None = silent (the verse grades nothing; the derivation decides).
TABLE_ROWS = {
    #     Su                Mo                Ma          Me                Ju                Ve          Sa
    "Ar": [(AUS, 20),       None,             (SLI, 19),  (MAL, 20),        (AUS, 20),        (MAL, 20),  (MAL, 20)],
    "Ta": [(AUS, 23),       (MAL, 23),        None,       (SLI, 23),        (MAL, 23),        (MAL, 23),  (AUS, 23)],
    "Ge": [(MAL, 25),       (NEU, 26, ASSOC), (MAL, 25),  (NEU, 25, EXCL),  (MAL, 25),        (AUS, 25),
           (NEU, 25, EXCL)],
    "Cn": [(NEU, 28, ASSOC), (AUS, 27),       (AUS, 27),  (MAL, 27),        (AUS, 27),        (MAL, 27),
           (NEU, 28, ASSOC)],
    "Le": [(AUS, 29),       (NEU, 30, ASSOC), (AUS, 29),  (MAL, 29),        (AUS, 29),        (MAL, 29),  (MAL, 29)],
    "Vi": [(NEU, 32, ASSOC), (MAL, 31),       (MAL, 31),  (AUS, 31),        (MAL, 31),        (AUS, 31),  None],
    "Li": [(MAL, 33),       (AUS, 33, YOGA),  (MAL, 33),  (AUS, 33),        (MAL, 33),        (NEU, 34),  (AUS, 33)],
    "Sc": [(AUS, 35, YOGA), (AUS, 35),        (NEU, 36),  (MAL, 35),        (AUS, 35),        (MAL, 35),  (MAL, 35)],
    "Sg": [(AUS, 37),       (NEU, 37, EXCL),  (AUS, 37),  (AUS, 37, YOGA),  (NEU, 38),        (MAL, 37),
           (NEU, 37, EXCL)],
    "Cp": [(NEU, 40),       (MAL, 39),        (MAL, 39),  (AUS, 39),        (MAL, 39),        (AUS, 39),  None],
    "Aq": [None,            (MAL, 41),        (MAL, 41),  (NEU, 42),        (MAL, 41),        (AUS, 41),  (AUS, 41)],
    "Pi": [(MAL, 43),       (AUS, 43),        (AUS, 43),  (MAL, 43),        (AUS, 43, YOGA),  (MAL, 43),  (MAL, 43)],
}
# FN §2.7 line 4: the Lagna's verse range, used for a silent cell
VERSE_RANGE = {"Ar": "19-22", "Ta": "23-24", "Ge": "25-26", "Cn": "27-28", "Le": "29-30", "Vi": "31-32",
               "Li": "33-34", "Sc": "35-36", "Sg": "37-38", "Cp": "39-40", "Aq": "41-42", "Pi": "43-44"}
# FN §2.4.3 rajayoga-/yoga-karakas named in the verses: Lagna -> {planet: verse}
RAJAYOGA_NAMED = {
    "Ar": {}, "Ta": {"Sa": 23}, "Ge": {}, "Cn": {"Ma": 27}, "Le": {}, "Vi": {"Me": 31, "Ve": 31},
    "Li": {"Mo": 33, "Me": 33}, "Sc": {"Su": 35, "Mo": 35}, "Sg": {"Su": 37, "Me": 37}, "Cp": {"Ve": 40},
    "Aq": {"Ve": 41}, "Pi": {"Ma": 43, "Ju": 43},
}
# FN §2.4.3 killers named in the verses: Lagna -> {planet: (verse, qualifier)}
KILLERS_NAMED = {
    "Ar": {"Ve": (21, "stated"), "Me": (22, "conditional"), "Sa": (22, "conditional")},
    "Ta": {"Mo": (24, "stated"), "Ma": (24, "stated"), "Ju": (24, "stated"), "Ve": (24, "stated")},
    "Ge": {"Mo": (26, "conditional")},
    "Cn": {"Su": (28, "conditional"), "Sa": (28, "conditional")},
    "Le": {"Mo": (30, "conditional"), "Sa": (30, "conditional")},
    "Vi": {"Ve": (32, "stated")},
    "Li": {"Su": (34, "stated"), "Ma": (34, "stated"), "Ju": (34, "stated")},
    "Sc": {"Me": (36, "stated"), "Ve": (36, "stated"), "Sa": (36, "stated")},
    "Sg": {"Sa": (37, "stated"), "Ve": (38, "stated")},
    "Cp": {"Mo": (39, "stated"), "Ma": (39, "stated"), "Ju": (39, "stated"), "Sa": (39, "notIndependent")},
    "Aq": {"Su": (42, "stated"), "Ma": (42, "stated"), "Ju": (42, "stated")},
    "Pi": {"Me": (44, "stated"), "Sa": (44, "stated"), "Ma": (44, "notIndependent")},
}
# FN §2.4.3 graded planets whose grade the verse qualifies by a condition (Q16): (Lagna, planet) -> (verse, condition).
# Aries Jupiter, 34.21 "paratantryena jivasya papakarmapi niscitam": the verdict (34.20) stays; the trace says so.
QUALIFIED = {("Ar", "Ju"): (21, "dependence")}
BADHAKA_HOUSE = {0: 11, 1: 9, 2: 7}  # FN §2.6: by L mod 3 (movable, fixed, dual)
# FN §2.7 `disputed Q14`: the excluded cells a reading recorded in FN §5 Q14 (other than the derivation) grades otherwise
Q14_DISPUTED = {("Ge", "Sa"), ("Sg", "Sa")}


def table_cell(lagna, p):
    """FN §2.4.2 cell (tableVerdict, kind, verse) of planet p for Lagna sign `lagna`, or None when silent."""
    c = TABLE_ROWS[SIGN_ABBR[lagna]][SEVEN.index(p)]
    if c is None:
        return None
    return (c[0], c[2] if len(c) > 2 else GRADED, c[1])


def flags(p, lagna, hs):
    """FN §2.6 flags (independent of the basis)."""
    H = set(hs)
    ab = SIGN_ABBR[lagna]
    return {
        "yogakaraka": bool(H & KENDRA and H & KONA_NO_LAGNA),
        "rajayogaKaraka": p in RAJAYOGA_NAMED[ab],
        "maraka": p in KILLERS_NAMED[ab] or 2 in H or 7 in H,
        "badhaka": BADHAKA_HOUSE[lagna % 3] in H,
        "kendradhipati": bool(p in NATURAL_BENEFIC_STATIC and H & KENDRA and not H & KONA),
    }


def trace(p, lagna, hs, derived, cell, fl):
    """FN §2.7 trace lines (ASCII, single spaces, no trailing space)."""
    ab = SIGN_ABBR[lagna]
    lines = ["houses " + ",".join(str(h) for h in hs)]
    lines += ["H%d %s" % (h, house_class(p, h)) for h in hs]
    lines.append("derived %s %s" % derived)
    if cell is None:
        lines.append("table 34.%s silent" % VERSE_RANGE[ab])
    else:
        lines.append("table 34.%d %s %s" % (cell[2], cell[1], cell[0]))
    # FN §2.7 item 5: the first optional line is the verse's own condition on the grade (FN §2.4.3), not a dispute
    if (ab, p) in QUALIFIED:
        lines.append("qualified 34.%d %s" % QUALIFIED[(ab, p)])
    if fl["yogakaraka"]:
        lines.append("yogakaraka " + ",".join(str(h) for h in hs))
    if fl["kendradhipati"]:
        lines.append("kendradhipati " + ",".join(str(h) for h in hs if h in KENDRA))
    if fl["rajayogaKaraka"]:
        lines.append("rajayoga 34.%d" % RAJAYOGA_NAMED[ab][p])
    if 2 in hs:
        lines.append("maraka lord 2")
    if 7 in hs:
        lines.append("maraka lord 7")
    if p in KILLERS_NAMED[ab]:
        lines.append("maraka named 34.%d %s" % KILLERS_NAMED[ab][p])
    if fl["badhaka"]:
        lines.append("badhaka %d" % BADHAKA_HOUSE[lagna % 3])
    # FN §2.7 dispute lines, last, in the order Q4, Q6, Q14, Q15
    kind = SILENT if cell is None else cell[1]
    q6 = p == "Mo" and bool(set(hs) & KENDRA)  # the Moon ruling a kendra rests on the static 34.10 Moon (§5 Q6)
    if kind == YOGA:
        lines.append("disputed Q4")
    if q6:
        lines.append("disputed Q6")
    if kind == EXCL and (ab, p) in Q14_DISPUTED:
        lines.append("disputed Q14")
    if kind == SILENT and not q6:
        lines.append("disputed Q15")
    return lines


def planet_functional(p, lagna, basis):
    """FN §2.2-§2.7 for one planet: {verdict, ref, housesRuled, flags, trace, conflict} (dump key order)."""
    hs = houses_ruled(p, lagna)
    rule_id, d_verdict = derive(p, hs)
    cell = table_cell(lagna, p)
    if basis == "bphs34-table" and cell is not None:
        verdict, ref = cell[0], "BPHS 34.%d" % cell[2]
    elif basis in ("bphs34-table", "derived"):
        verdict, ref = d_verdict, "derived:" + rule_id
    else:
        raise ValueError("unknown yogas.functional.basis %r" % (basis,))
    fl = flags(p, lagna, hs)
    return {"verdict": verdict, "ref": ref, "housesRuled": hs, "flags": fl,
            "trace": trace(p, lagna, hs, (rule_id, d_verdict), cell, fl),
            "conflict": cell is not None and cell[0] != d_verdict}


def chart_functional(lagna, basis="bphs34-table"):
    """FN §2.1: {lagnaSign, basis, byPlanet: {Su..Sa}} for the D1 Lagna sign (depends on L and basis only)."""
    return {"lagnaSign": lagna, "basis": basis,
            "byPlanet": {p: planet_functional(p, lagna, basis) for p in SEVEN}}


# ---------------------------------------------------------------------------------------------
# FN §3 cross-check section "functional-ext"
# ---------------------------------------------------------------------------------------------


def ext_from_longitudes(lons, asc, s=None):
    """FN §3 object from the nine D1 longitudes and the ascendant longitude under settings `s`."""
    s = settings() if s is None else s
    nat = chart_natures(lons, s)
    return {
        "natures": {g: {"nature": r["nature"], "ruleId": r["ruleId"], "coTenants": list(r["coTenants"]),
                        "tieBreakUsed": r["tieBreakUsed"]} for g, r in nat.items()},
        "natureWarnings": nature_warnings(nat),
        "functional": chart_functional(sign(asc), s["yogas.functional.basis"]),
    }


def functional_ext(case):
    """ARCHITECTURE "Extension registry" entry for "functional-ext" (FN §3): the case's chart, calc patch applied."""
    s = settings()
    _aya, b = astro.positions(case)
    lons = {g: b[g]["lon"] for g in PLANET_IDS}
    return ext_from_longitudes(lons, b["As"]["lon"], s)
