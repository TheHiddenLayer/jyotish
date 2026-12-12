"""Independent oracle (N-version): Dīptādi avasthās, jaimini-misc §11.3 (package E7c).

Written only from the spec text, never from the TypeScript engine:
- docs/spec/jaimini-misc.md §11.3 (cited JM §11.3.x): the two schemes, their inputs, the grade rule, the dump shape;
- JM §1 (sign lords), §2.1-§2.2 (exaltation and own signs), §3.1-§3.3 (natural, temporal and compound relations),
  through dignity.py;
- docs/spec/vargas.md §1.2 splitLongitude, §1.3 partIndex, §2 / §2.1 default varga signs (PD varga test), through
  vargas.py;
- docs/spec/astro-core.md §7.1 (retrogression) and §7.2 (combustion), with positions from astro.py (AC §2, §3, §7.1);
  §7.4 (graha yuddha, the single definition) through E7a's dignity.graha_yuddha, with the magnitudes of E7a's
  graha-ext section (dignity.app_build_magnitudes, V §1.5.5);
- docs/spec/functional.md §0-§1 = strength.md §B0.3 (natural natures), implemented here because JM §11.3.2 reads them
  under the profile's Mercury settings; the Moon's paksha uses astro-core §1.4 norm (astro.norm), which functional §0
  names as its norm360.

Planet codes: Su Mo Ma Me Ju Ve Sa Ra Ke. Signs 0 = Aries .. 11 = Pisces.

Dump entry point: avastha_ext(case) -> the "avastha-ext" object of JM §11.3.8 (both schemes, whatever the active
setting). Calc-settings variants it implements are listed in VARIANTS (ARCHITECTURE "dump_settings.calc"). TOLERANCE
makes every leaf exact (JM §11.3.8: "equality for every field").
"""

import astro
import dignity as dg
import dump_settings
import vargas

SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
NINE = SEVEN + ["Ra", "Ke"]
STAR = ["Ma", "Me", "Ju", "Ve", "Sa"]  # AC §7.4.2 participants, in this fixed order
SCHEMES = ("bphs45", "phaladeepika3")
BENEFIC, MALEFIC = "benefic", "malefic"

# ---------------------------------------------------------------------------------------------
# JM §11.3.4 / §11.3.5 state tables: (grade, key, IAST, Devanagari, ruleId, kind). Grade 1 = best.
# ---------------------------------------------------------------------------------------------
BPHS45 = [
    (1, "dipta", "Dīpta", "दीप्त", "BPHS45.8/svocca", "placement"),
    (2, "svastha", "Svastha", "स्वस्थ", "BPHS45.8/svarksha", "placement"),
    (3, "pramudita", "Pramudita", "प्रमुदित", "BPHS45.8/adhimitra", "placement"),
    (4, "shanta", "Śānta", "शान्त", "BPHS45.8/mitra", "placement"),
    (5, "dina", "Dīna", "दीन", "BPHS45.8/sama", "placement"),
    (6, "duhkhita", "Duḥkhita", "दुःखित", "BPHS45.9/shatru", "placement"),
    (7, "vikala", "Vikala", "विकल", "BPHS45.9/papa-samyuta", "lowering"),
    (8, "khala", "Khala", "खल", "BPHS45.9/khala-griha", "placement"),
    (9, "kopa", "Kopa", "कोप", "BPHS45.9/arka-samyuta", "lowering"),
]
PD3 = [
    (1, "pradipta", "Pradīpta", "प्रदीप्त", "PD3.18/svocca", "placement"),
    (2, "sukhita", "Sukhita", "सुखित", "PD3.18/trikona", "placement"),
    (3, "svastha", "Svastha", "स्वस्थ", "PD3.18/svagriha", "placement"),
    (4, "mudita", "Mudita", "मुदित", "PD3.18/suhrid", "placement"),
    (5, "shanta", "Śānta", "शान्त", "PD3.18/saumya-varga", "placement"),
    (6, "shakta", "Śakta", "शक्त", "PD3.18/sphuta-rashmi", "raising"),
    (7, "nipidita", "Nipīḍita", "निपीडित", "PD3.19/graha-abhibhuta", "lowering"),
    (8, "khala", "Khala", "खल", "PD3.19/papa-varga", "placement"),
    (9, "suduhkhita", "Suduḥkhita", "सुदुःखित", "PD3.19/shatru-griha", "placement"),
    (10, "atibhita", "Atibhīta", "अतिभीत", "PD3.19/nicha", "placement"),
    (11, "vikala", "Vikala", "विकल", "PD3.19/asta", "lowering"),
]
TABLES = {"bphs45": BPHS45, "phaladeepika3": PD3}
_BY_GRADE = {name: {row[0]: row for row in rows} for name, rows in TABLES.items()}

# JM §11.3.4 pseudo-code: relation grades of the bphs45 placement (Khala = great enemy's sign, Q1)
_BPHS_REL_GRADE = {"greatFriend": 3, "friend": 4, "neutral": 5, "enemy": 6, "greatEnemy": 8}
# JM §11.3.5: suhṛd = friend or great friend (4); śatru = enemy or great enemy (9); neutral -> B decides (5 / 8)
_PD_REL_GRADE = {"greatFriend": 4, "friend": 4, "enemy": 9, "greatEnemy": 9}
_BPHS_MALCO, _BPHS_COMBUST = 7, 9
_PD_SHAKTA, _PD_DEFEATED, _PD_COMBUST = 6, 7, 11
_PD_B_THRESHOLD = 1.75

# JM §11.3.5 portion table, half-open [lo, hi) degrees in sign; (sign, lo, hi). "whole" = (sign, 0, 30).
_W = (0.0, 30.0)
PD_PORTIONS = {
    "Su": {"exalt": [(0,) + _W], "mt": [(4, 0.0, 20.0)], "own": [(4, 20.0, 30.0)], "debil": [(6,) + _W]},
    "Mo": {"exalt": [(1, 0.0, 3.0)], "mt": [(1, 3.0, 30.0)], "own": [(3,) + _W], "debil": [(7,) + _W]},
    "Ma": {"exalt": [(9,) + _W], "mt": [(0, 0.0, 12.0)], "own": [(0, 12.0, 30.0), (7,) + _W], "debil": [(3,) + _W]},
    "Me": {"exalt": [(5, 0.0, 15.0)], "mt": [(5, 15.0, 20.0)], "own": [(5, 20.0, 30.0), (2,) + _W],
           "debil": [(11,) + _W]},
    "Ju": {"exalt": [(3,) + _W], "mt": [(8, 0.0, 10.0)], "own": [(8, 10.0, 30.0), (11,) + _W], "debil": [(9,) + _W]},
    "Ve": {"exalt": [(11,) + _W], "mt": [(6, 0.0, 5.0)], "own": [(6, 5.0, 30.0), (1,) + _W], "debil": [(5,) + _W]},
    "Sa": {"exalt": [(6,) + _W], "mt": [(10, 0.0, 20.0)], "own": [(10, 20.0, 30.0), (9,) + _W], "debil": [(0,) + _W]},
}
_PD_PLACEMENT_ORDER = [("exalt", 1), ("mt", 2), ("own", 3), ("debil", 10)]  # JM §11.3.5 "Placement order"

# JM §11.3.5 benefic-varga weight: PD 3.2 ṣaḍvarga, PD 3.3 weights (full in the Rāśi, half in the others)
SHADVARGA = [("D1", 1.0), ("D2", 0.5), ("D3", 0.5), ("D9", 0.5), ("D12", 0.5), ("D30", 0.5)]

_REL_NAME = {dg.GREAT_FRIEND: "greatFriend", dg.FRIEND: "friend", dg.NEUTRAL: "neutral", dg.ENEMY: "enemy",
             dg.GREAT_ENEMY: "greatEnemy"}

# ---------------------------------------------------------------------------------------------
# Settings (JM §11.3.1: the key itself plus the settings it reads, owned elsewhere). Dotted calc paths.
# ---------------------------------------------------------------------------------------------
_ORB_DEFAULTS = {"Mo": (12, 12), "Ma": (17, 17), "Me": (14, 12), "Ju": (11, 11), "Ve": (10, 8)}  # AC §7.2
DEFAULTS = {
    "jaimini.avastha.deeptadiScheme": "bphs45",  # JM §11.3.1
    "jaimini.dignity.relationshipMode": "panchadha",  # JM §2.4
    "core.combustion.useRetrogradeOrbs": True,  # AC §7.2
    "core.combustion.saturnOrb": 15,  # AC §7.2
    "core.grahaYuddha.maxSeparationDeg": 1.0,  # AC §7.4.1
    "core.grahaYuddha.victorRule": "northernLatitude",
    "core.grahaYuddha.venusAlwaysWins": False,
    "core.grahaYuddha.excludeCombust": False,
    "strength.common.mercuryRule": "majority",  # strength §B0.3 = functional §1.3
    "strength.common.mercuryTieRule": "nearest",
    "strength.common.nodesCountForMercury": True,
}
for _p, (_d, _r) in _ORB_DEFAULTS.items():
    DEFAULTS["core.combustion.orbs.%s.direct" % _p] = _d
    DEFAULTS["core.combustion.orbs.%s.retrograde" % _p] = _r
del _p, _d, _r

_ENUMS = {
    "jaimini.avastha.deeptadiScheme": SCHEMES,
    "jaimini.dignity.relationshipMode": ("panchadha", "naisargika"),
    "core.combustion.saturnOrb": (15, 16),
    "core.grahaYuddha.victorRule": ("northernLatitude", "lesserLongitude", "higherLongitude", "brightness"),
    "strength.common.mercuryRule": ("majority", "anyMalefic"),
    "strength.common.mercuryTieRule": ("nearest", "benefic", "malefic"),
}
_BOOLS = ("core.combustion.useRetrogradeOrbs", "core.grahaYuddha.venusAlwaysWins", "core.grahaYuddha.excludeCombust",
          "strength.common.nodesCountForMercury")

# Sky leaves read through astro.sky_settings (AC §2.1 topocentric positions; AC §3.2 node type, which moves Rahu and
# Ketu, hence malCo and Mercury's nature; JM §11.3.1).
_SKY_LEAVES = ["core.nodes.type", "core.positions.topocentric"]
# Implemented calc variants (py/dump_settings.py). Not implemented, hence absent (the section is null if a case patches
# them): core.combustion.measure (kalamsha), core.ayanamsa.*.
VARIANTS = {"avastha-ext": sorted(list(DEFAULTS) + _SKY_LEAVES)}


def settings(overrides=None):
    """DEFAULTS, then the current case's calc patch (dump_settings.value), then `overrides` ({path: value})."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("avastha oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("avastha oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in _BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("avastha oracle: %s must be a boolean" % k)
    for k in [k for k in DEFAULTS if k.startswith("core.combustion.orbs.")] + ["core.grahaYuddha.maxSeparationDeg"]:
        v = s[k]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not (0 <= v <= 30):
            raise ValueError("avastha oracle: %s = %r is not a number in [0, 30]" % (k, v))
    return s


# ---------------------------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------------------------


def sign_of(lon):
    """vargas.md §1.2 splitLongitude sign (JM §11.3.2)."""
    return vargas.split_longitude(lon)[0]


def _in(segments, s, d):
    return any(s == sg and lo <= d < hi for sg, lo, hi in segments)


# ---------------------------------------------------------------------------------------------
# Natural natures: functional.md §1.2-§1.3 (= strength §B0.3) under strength.common.*; Ra/Ke always malefic
# ---------------------------------------------------------------------------------------------


def natures(lons, mercury_rule="majority", tie_rule="nearest", nodes_count=True):
    """{code: 'benefic'|'malefic'} for the nine grahas. lons: {code: sidereal longitude in [0, 360)}.

    The Moon by the pakṣa split only (JM §11.3.2; DISPUTED, JM §11.3.9 Q11: the Aṣṭamī reading, benefic for
    84 <= e < 264, has no setting); Mercury by strength.common.* (DISPUTED, JM §11.3.9 Q10)."""
    nat = {"Ju": BENEFIC, "Ve": BENEFIC, "Su": MALEFIC, "Ma": MALEFIC, "Sa": MALEFIC, "Ra": MALEFIC, "Ke": MALEFIC}
    # functional §1.2: e = norm360(λMo − λSu), norm360 = astro-core §1.4 norm (functional §0): a Moon so little behind
    # the Sun that the sum rounds to 360 has e = 0 (waxing), never 360.0; e = 180 exactly: waning
    nat["Mo"] = BENEFIC if astro.norm(lons["Mo"] - lons["Su"]) < 180.0 else MALEFIC
    s_me = sign_of(lons["Me"])
    co = [g for g in NINE if g != "Me" and sign_of(lons[g]) == s_me and (nodes_count or g not in ("Ra", "Ke"))]
    if not co:
        nat["Me"] = BENEFIC  # mercury-alone
    elif mercury_rule == "anyMalefic":
        nat["Me"] = MALEFIC if any(nat[g] == MALEFIC for g in co) else BENEFIC
    else:
        b = sum(1 for g in co if nat[g] == BENEFIC)
        m = len(co) - b
        if m > b:
            nat["Me"] = MALEFIC
        elif b > m:
            nat["Me"] = BENEFIC
        elif tie_rule in (BENEFIC, MALEFIC):
            nat["Me"] = tie_rule
        else:  # nearest: d(g) = abs(λg - λMe), exact; equidistant with both natures -> benefic
            d = {g: abs(lons[g] - lons["Me"]) for g in co}
            dmin = min(d.values())
            near = {nat[g] for g in co if d[g] == dmin}
            nat["Me"] = near.pop() if len(near) == 1 else BENEFIC
    return nat


# ---------------------------------------------------------------------------------------------
# Combustion: AC §7.2 (measure = longitude; strict <; Sun, Ra, Ke never combust)
# ---------------------------------------------------------------------------------------------


def combust_orb(p, retro, s=None):
    s = s or settings()
    if p == "Sa":
        return s["core.combustion.saturnOrb"]
    col = "retrograde" if (retro and s["core.combustion.useRetrogradeOrbs"]) else "direct"
    return s["core.combustion.orbs.%s.%s" % (p, col)]


def combustion(lons, retro, s=None):
    """{p: bool} for the seven grahas. retro: {p: bool} (AC §7.1)."""
    s = s or settings()
    out = {"Su": False}
    for p in SEVEN[1:]:
        dist = abs(astro.signed_diff(lons[p], lons["Su"]))
        out[p] = dist < combust_orb(p, retro.get(p, False), s)
    return out


# ---------------------------------------------------------------------------------------------
# Graha yuddha: AC §7.4, the single definition, from E7a's oracle (dignity.graha_yuddha); only `loser` is consumed
# (JM §11.3.2 defeated). The combustion flags it reads are this module's (above), which also honour the per-graha
# core.combustion.orbs leaves that dignity.combustion does not implement.
# ---------------------------------------------------------------------------------------------


def _graha_settings(s):
    """The E7a settings dict (dignity.graha_settings) for the leaves both modules read, taken from `s`."""
    return dg.graha_settings({k: s[k] for k in dg.GRAHA_DEFAULTS if k in s})


def yuddha(lons, lats, combust, mag=None, s=None):
    """AC §7.4.3-§7.4.5 through dignity.graha_yuddha: (yuddha, yuddhaExcluded) in the AC §7.4.5 shapes.

    mag: callable code -> apparent magnitude (or None). AC §7.4.4 B reads magnitudes only for qualifying pairs, so mag
    is called only for the planets of a pair within core.grahaYuddha.maxSeparationDeg (a dump case then runs the app's
    SE build once, dignity.app_build_magnitudes). Without mag, B is undecided.
    """
    s = s or settings()
    gs = _graha_settings(s)
    max_sep = gs["core.grahaYuddha.maxSeparationDeg"]
    paired = {q for i, a in enumerate(STAR) for b in STAR[i + 1:]
              if abs(astro.signed_diff(lons[a], lons[b])) < max_sep for q in (a, b)}
    body = {p: {"lon": lons[p], "lat": lats[p], "mag": mag(p) if (mag is not None and p in paired) else None,
                "combust": bool(combust[p])} for p in STAR}
    return dg.graha_yuddha(body, gs)


# ---------------------------------------------------------------------------------------------
# JM §11.3.2 inputs
# ---------------------------------------------------------------------------------------------


def relation(p, s_p, s_lord, lord, mode="panchadha"):
    """JM §11.3.2 rel: p's relation to the lord of its sign (JM §3.1-§3.3); None when the lord is p itself."""
    if lord == p:
        return None
    if mode == "naisargika":
        return _REL_NAME[dg.naisargika(p, lord)]
    return _REL_NAME[dg.panchadha(p, lord, {p: s_p, lord: s_lord})]


def mal_co(p, lons, nature):
    """JM §11.3.2 malCo: natural-malefic co-tenants of p's D1 sign, in the order Su Mo Ma Me Ju Ve Sa Ra Ke."""
    s = sign_of(lons[p])
    return [q for q in NINE if q != p and q in lons and sign_of(lons[q]) == s
            and (q in ("Ra", "Ke") or nature[q] == MALEFIC)]


def benefic_varga_weight(lon, nature):
    """JM §11.3.5 B (PD 3.2-3.4): (B, {varga: lord}), by the default varga rules whatever the profile
    (vargas.md §2, §2.1)."""
    lords, b = {}, 0.0
    for v, w in SHADVARGA:
        lord = dg.LORD[vargas.varga_sign(lon, v)]
        lords[v] = lord
        if nature[lord] == BENEFIC:
            b += w
    return b, lords


# ---------------------------------------------------------------------------------------------
# JM §11.3.3-§11.3.5 states
# ---------------------------------------------------------------------------------------------


def _result(scheme, grades, g):
    row = _BY_GRADE[scheme][g]
    return {"key": row[1], "grade": g, "ruleId": row[4],
            "conditions": [_BY_GRADE[scheme][x][4] for x in sorted(set(grades))]}


def bphs45_state(p, lon, rel, malco, combust):
    """JM §11.3.4. rel: JM §11.3.2 relation (read only outside the exaltation and own signs)."""
    s = sign_of(lon)
    if s == dg.EXALT_SIGN[p]:  # sign-level exaltation
        g0 = 1
    elif s in dg.OWN[p]:
        g0 = 2
    else:  # also in the debilitation sign (JM §11.3.9 Q2)
        g0 = _BPHS_REL_GRADE[rel]
    g, held = g0, [g0]
    if malco:
        g = max(g, _BPHS_MALCO)
        held.append(_BPHS_MALCO)
    if combust:
        g = max(g, _BPHS_COMBUST)
        held.append(_BPHS_COMBUST)
    return _result("bphs45", held, g)


def pd3_placement(p, lon, rel, nature):
    """JM §11.3.5 placement: (g0, B or None)."""
    s, d = vargas.split_longitude(lon)
    portions = PD_PORTIONS[p]
    for kind, grade in _PD_PLACEMENT_ORDER:
        if _in(portions[kind], s, d):
            return grade, None
    if rel == "neutral":
        b, _lords = benefic_varga_weight(lon, nature)
        if b == _PD_B_THRESHOLD:  # impossible: B is a multiple of 1/2 (JM §11.3.5)
            raise AssertionError("B = 1.75")
        return (5 if b > _PD_B_THRESHOLD else 8), b
    return _PD_REL_GRADE[rel], None


def pd3_state(p, lon, rel, retro, defeated, combust, nature):
    """JM §11.3.5 with the JM §11.3.3 grade rule; adds "B" (None unless the neutral case was reached)."""
    g0, b = pd3_placement(p, lon, rel, nature)
    g, held = g0, [g0]
    if retro:
        g = min(g, _PD_SHAKTA)  # raising only
        held.append(_PD_SHAKTA)
    if defeated:
        g = max(g, _PD_DEFEATED)  # lowering only, after the raising one
        held.append(_PD_DEFEATED)
    if combust:
        g = max(g, _PD_COMBUST)
        held.append(_PD_COMBUST)
    out = _result("phaladeepika3", held, g)
    out["B"] = b
    # JM §11.3.1 restsOnVargaTest: the neutral case was reached and the other verdict of the UNVERIFIED varga test
    # (JM §11.3.9 Q6: Khala for Santa and back) resolves, with the same conditions, to another grade
    out["restsOnVargaTest"] = b is not None and _pd3_grade(8 if g0 == 5 else 5, retro, defeated, combust) != g
    return out


def _pd3_grade(g0, retro, defeated, combust):
    """JM §11.3.3 grade rule for a Phaladipika placement grade g0 (rule 2 raising, then rule 3 lowering)."""
    g = min(g0, _PD_SHAKTA) if retro else g0
    if defeated:
        g = max(g, _PD_DEFEATED)
    if combust:
        g = max(g, _PD_COMBUST)
    return g


def deeptadi_setting_warnings(s):
    """JM §9.3.3 list, last entry: the settings-level UNVERIFIED_RULE of `jaimini.avastha.deeptadiScheme` (JM §11.3.9
    Q6, §15 item 19). `bphs45` gives none."""
    if s["jaimini.avastha.deeptadiScheme"] != "phaladeepika3":
        return []
    return [{"code": "UNVERIFIED_RULE", "severity": "info", "source": "jaimini-misc §11.3.9 Q6, §15 item 19",
             "message": "D\u012bpt\u0101di Phalad\u012bpik\u0101 ch. 3: the varga test of \u015a\u0101nta and Khala (a "
                        "weighted \u1e63a\u1e0dvarga in a neutral\u2019s sign) is held by no source (UNVERIFIED)."}]


# ---------------------------------------------------------------------------------------------
# Whole chart
# ---------------------------------------------------------------------------------------------


def chart_inputs(lons, lats, retro, mag=None, s=None):
    """JM §11.3.2 inputs for Su..Sa from the nine longitudes, the latitudes of Ma..Sa and the retrograde flags.

    Returns (inputs, nature, wars). inputs[p] = {sign, rel, malCo, combust, retro, defeated}.
    """
    s = s or settings()
    nature = natures(lons, s["strength.common.mercuryRule"], s["strength.common.mercuryTieRule"],
                     s["strength.common.nodesCountForMercury"])
    rflag = {p: (bool(retro.get(p, False)) if p in STAR else False) for p in SEVEN}  # AC §7.1: Su, Mo never
    comb = combustion(lons, rflag, s)
    wars, _excl = yuddha(lons, lats, comb, mag, s)
    losers = {w["loser"] for w in wars}
    mode = s["jaimini.dignity.relationshipMode"]
    inputs = {}
    for p in SEVEN:
        sp = sign_of(lons[p])
        lord = dg.LORD[sp]
        inputs[p] = {"sign": sp, "rel": relation(p, sp, sign_of(lons[lord]), lord, mode),
                     "malCo": mal_co(p, lons, nature), "combust": comb[p], "retro": rflag[p],
                     "defeated": p in losers}
    return inputs, nature, wars


def deeptadi(lons, lats, retro, mag=None, s=None):
    """Both schemes for the chart: {"inputs", "bphs45", "phaladeepika3"} (JM §11.3.8 shapes, without "scheme")."""
    s = s or settings()
    inputs, nature, _wars = chart_inputs(lons, lats, retro, mag, s)
    bp, pd = {}, {}
    for p in SEVEN:
        x = inputs[p]
        bp[p] = bphs45_state(p, lons[p], x["rel"], x["malCo"], x["combust"])
        pd[p] = pd3_state(p, lons[p], x["rel"], x["retro"], x["defeated"], x["combust"], nature)
    for n in ("Ra", "Ke"):  # JM §11.3.6
        bp[n] = pd[n] = None
    return {"inputs": inputs, "bphs45": bp, "phaladeepika3": pd}


def avastha_ext(case):
    """ARCHITECTURE "Extension registry" entry for "avastha-ext" (JM §11.3.8)."""
    s = settings()
    sky = astro.sky_settings()  # the case's core.nodes.type and core.positions.topocentric (AC §2.1, §3.2)
    astro.init()
    jd = case["jd_ut"]
    topo = ((case["lon"], case["lat"], float(case.get("alt", 0.0) or 0.0))
            if sky["core.positions.topocentric"] else None)
    b = {p: astro.body_position(jd, p, topo, sky["core.nodes.type"]) for p in NINE}
    lons = {p: b[p]["lon"] for p in NINE}
    lats = {p: b[p]["lat"] for p in NINE}
    retro = {p: b[p]["retro"] for p in SEVEN}
    mags = {}

    def mag(p):
        # AC §7.4.4 B: swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH) attribute 4 (geocentric), from the app's SE build at the
        # case's ΔT exactly as E7a's graha-ext section reads it (V §1.5.5: pyswisseph 2.10.03's swe_pheno differs by up
        # to ~1e-5 mag); fetched once, and only when a pair qualifies
        if not mags:
            mags.update(dg.app_build_magnitudes(jd, case["delta_t"]))
        return mags[p]

    res = deeptadi(lons, lats, retro, mag, s)
    return {"scheme": s["jaimini.avastha.deeptadiScheme"], "inputs": res["inputs"],
            "bphs45": res["bphs45"], "phaladeepika3": res["phaladeepika3"]}


def TOLERANCE(_path):
    """compare.py hook: JM §11.3.8 "Tolerance: equality for every field" (B is an exact multiple of 1/2)."""
    return 0.0
