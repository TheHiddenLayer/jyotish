"""Independent oracle: sign lords, dignities, relationships and drishti (JM §1-§5); combustion (AC §7.2) and the
single graha yuddha (AC §7.4); the `graha-ext` cross-check section (V §1.5.5).

Written only from docs/spec/jaimini-misc.md (cited as JM §x), docs/spec/astro-core.md (AC §x) and docs/spec/vargas.md
(V §x), with longitudes, latitudes and magnitudes from Swiss Ephemeris via astro.py (the `graha-ext` section takes
its magnitudes from the app's SE build instead: `app_build_magnitudes`, V §1.5.5). Planet codes: Su Mo Ma Me Ju Ve
Sa Ra Ke. Default settings (JM §0.3, AC §7.4.1) unless a function takes an explicit option. Split unchanged out of
dignity_jaimini.py (plan C2); jaimini.py holds JM §6-§9 and dignity_jaimini.py re-exports both.

E7a additions (never written from, or checked against, the TypeScript engine): node schemes, exaltationScope and
camelCase dignity keys for JM §2.4; the BPHS 3.55 table as data; the 7 x 7 relationship matrices (JM §3, V §1.5.4);
AC §7.2 combustion; AC §7.4 graha yuddha with its warnings and the §7.4.8 settings merge; `graha_ext` (V §1.5.5). The
varga dignity record itself (V §1.5.1-§1.5.2) is in vargas.py, which imports this module (never the reverse at import
time: `graha_ext` imports vargas inside the function).

IR-SU additions (SU3, written only from docs/spec/redesign/IR-SU.md §3 and §8.2, cited as SU §x; the TypeScript
`combustionOrbs` was not read): the per-graha orb leaves core.combustion.orbs.<P>.direct / .retrograde in
GRAHA_DEFAULTS, `combustion_orbs` (the orbs of each motion, which `combustion` applies) and the `combustionOrbs` key of
`graha_ext`.
"""

import json
import math
import os
import shutil
import subprocess

import swisseph as swe

import astro
import dump_settings
from astro import sign_index, deg_in_sign, signed_diff

SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
NINE = SEVEN + ["Ra", "Ke"]

# ---------------------------------------------------------------------------------------------
# JM §1 sign lords (single Parashari lord) and co-lords
# ---------------------------------------------------------------------------------------------
LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]
CO_LORDS = {7: ("Ma", "Ke"), 10: ("Sa", "Ra")}  # Sc, Aq (JM §1, §7.3)

# ---------------------------------------------------------------------------------------------
# JM §2.1-2.3 dignity data (nodes: DEFAULT dignity.nodeScheme = bphs47)
# ---------------------------------------------------------------------------------------------
EXALT_SIGN = {"Su": 0, "Mo": 1, "Ma": 9, "Me": 5, "Ju": 3, "Ve": 11, "Sa": 6, "Ra": 1, "Ke": 7}
DEBIL_SIGN = {p: (s + 6) % 12 for p, s in EXALT_SIGN.items()}
DEEP_EXALT = {"Su": 10.0, "Mo": 33.0, "Ma": 298.0, "Me": 165.0, "Ju": 95.0, "Ve": 357.0,
              "Sa": 200.0}
MT = {  # planet -> (sign, lo, hi) half-open [lo, hi)
    "Su": (4, 0.0, 20.0), "Mo": (1, 3.0, 30.0), "Ma": (0, 0.0, 12.0), "Me": (5, 15.0, 20.0),
    "Ju": (8, 0.0, 10.0), "Ve": (6, 0.0, 15.0), "Sa": (10, 0.0, 20.0),
    "Ra": (2, 0.0, 30.0), "Ke": (8, 0.0, 30.0),  # nodes: whole MT sign (JM §2.3 [IMPL])
}
OWN = {"Su": [4], "Mo": [3], "Ma": [0, 7], "Me": [2, 5], "Ju": [8, 11], "Ve": [1, 6],
       "Sa": [9, 10], "Ra": [10], "Ke": [7]}

EXALTED, MOOLATRIKONA, OWN_SIGN = "EXALTED", "MOOLATRIKONA", "OWN"
GREAT_FRIEND, FRIEND, NEUTRAL = "GREAT_FRIEND", "FRIEND", "NEUTRAL"
ENEMY, GREAT_ENEMY, DEBILITATED, NONE = "ENEMY", "GREAT_ENEMY", "DEBILITATED", "NONE"

# The engine's literal DignityKey / relation values (V §1.5.1-§1.5.2; display.md §2.5 keys)
DIGNITY_KEY = {EXALTED: "exalted", MOOLATRIKONA: "moolatrikona", OWN_SIGN: "own", GREAT_FRIEND: "greatFriend",
               FRIEND: "friend", NEUTRAL: "neutral", ENEMY: "enemy", GREAT_ENEMY: "greatEnemy",
               DEBILITATED: "debilitated", NONE: "none"}

# JM §2.3 node schemes, whole-sign: node -> (exaltation, debilitation, MT sign, [own signs]).
# bphs47 / bphs47AltOwn: BPHS 47.34-39½; pvr: PVR Table 6; none: no node dignity at all.
NODE_SCHEMES = ("bphs47", "bphs47AltOwn", "pvr", "none")
NODE_DIGNITY = {
    "bphs47": {"Ra": (1, 7, 2, [10]), "Ke": (7, 1, 8, [7])},
    "bphs47AltOwn": {"Ra": (1, 7, 2, [5]), "Ke": (7, 1, 8, [11])},
    "pvr": {"Ra": (2, 8, 5, [10]), "Ke": (8, 2, 11, [7])},
    "none": None,
}


def dignity_signs(p, node_scheme="bphs47"):
    """(exaltation sign, debilitation sign, MT sign, own signs) of p (V §1.5.1 table; JM §2.1-§2.3); None for a node
    under nodeScheme 'none'."""
    if p in SEVEN:
        return EXALT_SIGN[p], DEBIL_SIGN[p], MT[p][0], OWN[p]
    if node_scheme not in NODE_DIGNITY:
        raise ValueError("unknown nodeScheme %r" % (node_scheme,))
    table = NODE_DIGNITY[node_scheme]
    return None if table is None else table[p]


# JM §3.1 naisargika table shipped as DATA ("The implementation must ship the table below as data"); row p's view of
# column q. test_dignity checks that the BPHS 3.55 algorithm (`naisargika`) reproduces it.
_F, _N, _E = "friend", "neutral", "enemy"
NAT = {
    "Su": {"Mo": _F, "Ma": _F, "Me": _N, "Ju": _F, "Ve": _E, "Sa": _E},
    "Mo": {"Su": _F, "Ma": _N, "Me": _F, "Ju": _N, "Ve": _N, "Sa": _N},
    "Ma": {"Su": _F, "Mo": _F, "Me": _E, "Ju": _F, "Ve": _N, "Sa": _N},
    "Me": {"Su": _F, "Mo": _E, "Ma": _N, "Ju": _N, "Ve": _F, "Sa": _N},
    "Ju": {"Su": _F, "Mo": _F, "Ma": _F, "Me": _E, "Ve": _E, "Sa": _N},
    "Ve": {"Su": _E, "Mo": _E, "Ma": _N, "Me": _F, "Ju": _N, "Sa": _F},
    "Sa": {"Su": _E, "Mo": _E, "Ma": _E, "Me": _F, "Ju": _N, "Ve": _F},
}
del _F, _N, _E

# JM §3.3 panchadha table on the literal values: (naisargika, tatkalika) -> compound
COMPOUND = {("friend", "friend"): "greatFriend", ("friend", "enemy"): "neutral",
            ("neutral", "friend"): "friend", ("neutral", "enemy"): "enemy",
            ("enemy", "friend"): "neutral", ("enemy", "enemy"): "greatEnemy"}
TATKALIKA_FRIEND_COUNTS = (2, 3, 4, 10, 11, 12)  # JM §3.2 / BPHS 3.56


def tatkalika_key(sign_p, sign_q):
    """JM §3.2 on the literal values: 'friend' iff ((sign_q - sign_p) mod 12) + 1 in {2,3,4,10,11,12}."""
    return "friend" if ((sign_q - sign_p) % 12) + 1 in TATKALIKA_FRIEND_COUNTS else "enemy"


# ---------------------------------------------------------------------------------------------
# JM §3 relationships
# ---------------------------------------------------------------------------------------------


def naisargika(p, q):
    """JM §3.1 (BPHS 3.55): natural relationship computed from the MT-sign rule."""
    mt = MT[p][0]
    friends = {LORD[(mt + k - 1) % 12] for k in (2, 4, 5, 8, 9, 12)} | {LORD[EXALT_SIGN[p]]}
    enemies = {LORD[(mt + k - 1) % 12] for k in (1, 3, 6, 7, 10, 11)}
    if q in friends and q in enemies:
        return NEUTRAL
    if q in friends:
        return FRIEND
    if q in enemies:
        return ENEMY
    return NEUTRAL


def tatkalika(sign_p, sign_q):
    """JM §3.2: FRIEND if q is in the 2,3,4,10,11,12th from p, else ENEMY."""
    count = ((sign_q - sign_p) % 12) + 1
    return FRIEND if count in (2, 3, 4, 10, 11, 12) else ENEMY


_PANCHADHA = {
    (FRIEND, FRIEND): GREAT_FRIEND, (FRIEND, ENEMY): NEUTRAL,
    (NEUTRAL, FRIEND): FRIEND, (NEUTRAL, ENEMY): ENEMY,
    (ENEMY, FRIEND): NEUTRAL, (ENEMY, ENEMY): GREAT_ENEMY,
}


def panchadha(p, q, signs):
    """JM §3.3 compound relationship of p toward q; signs = {code: sign index}."""
    return _PANCHADHA[(naisargika(p, q), tatkalika(signs[p], signs[q]))]


def relationships(d1):
    """JM §3 for every ordered pair p != q of the seven grahas, from the D1 signs d1 = {graha: sign index} (V §1.5.4:
    `DignityResult.relationships`, 7 x 7). Returns {"natural", "temporal", "compound"}: {p: {q: literal}}; the
    diagonal is absent. natural = NAT[p][q] (row p's view; asymmetric), temporal = tatkalika (symmetric), compound =
    panchadha(natural, temporal)."""
    nat, tmp, cmp_ = {}, {}, {}
    for p in SEVEN:
        nat[p], tmp[p], cmp_[p] = {}, {}, {}
        for q in SEVEN:
            if q == p:
                continue
            n, t = NAT[p][q], tatkalika_key(d1[p], d1[q])
            nat[p][q], tmp[p][q], cmp_[p][q] = n, t, COMPOUND[(n, t)]
    return {"natural": nat, "temporal": tmp, "compound": cmp_}


# ---------------------------------------------------------------------------------------------
# JM §2.4 dignity label (defaults: exaltationScope bphsSplit, relationshipMode panchadha)
# ---------------------------------------------------------------------------------------------


def in_exaltation(p, s, d, exaltation_scope="bphsSplit", node_scheme="bphs47"):
    """JM §2.4 inExaltation. bphsSplit (DEFAULT): Mo Ta [0,3), Me Vi [0,15), every other body its whole exaltation sign
    (nodes: JM §2.3 whole-sign); wholeSign: the whole exaltation sign for all."""
    signs = dignity_signs(p, node_scheme)
    if signs is None or s != signs[0]:
        return False
    if exaltation_scope == "wholeSign":
        return True
    if exaltation_scope != "bphsSplit":
        raise ValueError("unknown exaltationScope %r" % (exaltation_scope,))
    if p == "Mo":
        return d < 3.0
    if p == "Me":
        return d < 15.0
    return True


def dignity(p, lon, signs, relationship_mode="panchadha", exaltation_scope="bphsSplit", node_scheme="bphs47"):
    """JM §2.4 dignity label of planet p at longitude lon; signs = chart sign map for panchadha.

    relationship_mode: DEFAULT "panchadha" (compound); "naisargika" = BPHS 3.55 only.
    exaltation_scope: DEFAULT "bphsSplit"; "wholeSign". node_scheme: JM §2.3 (DEFAULT "bphs47"; "none": every node
    label is NONE). The defaults reproduce the pre-E7a function exactly.
    """
    s, d = sign_index(lon), deg_in_sign(lon)
    if in_exaltation(p, s, d, exaltation_scope, node_scheme):
        return EXALTED
    ds = dignity_signs(p, node_scheme)
    if ds is None:  # node under nodeScheme none
        return NONE
    _ex, debil, mt_sign, own = ds
    lo, hi = (MT[p][1], MT[p][2]) if p in SEVEN else (0.0, 30.0)  # nodes: whole MT sign (JM §2.3 [IMPL])
    if s == mt_sign and lo <= d < hi:
        return MOOLATRIKONA
    if s in own:
        return OWN_SIGN
    if s == debil:
        return DEBILITATED
    if p in ("Ra", "Ke"):
        return NONE
    lord = LORD[s]
    if relationship_mode == "naisargika":
        return naisargika(p, lord)
    if relationship_mode != "panchadha":
        raise ValueError("unknown relationshipMode %r" % (relationship_mode,))
    sg = dict(signs)
    sg[p] = s
    return panchadha(p, lord, sg)


# ---------------------------------------------------------------------------------------------
# JM §4.1 whole-sign graha drishti (DEFAULT drishti.nodes = seventhOnly); JM §5 rasi drishti
# ---------------------------------------------------------------------------------------------
_GRAHA_OFFSETS = {"Ma": (3, 6, 7), "Ju": (4, 6, 8), "Sa": (2, 6, 9)}


def graha_aspects(p, planet_sign, target_sign):
    """JM §4.1: ((target - sign(p)) mod 12) in offsets[p]."""
    return ((target_sign - planet_sign) % 12) in _GRAHA_OFFSETS.get(p, (6,))


def rasi_aspects(s):
    """JM §5: set of signs aspected by sign s (Jaimini rasi drishti)."""
    m = s % 3
    if m == 0:
        return {t for t in range(12) if t % 3 == 1 and t != (s + 1) % 12}
    if m == 1:
        return {t for t in range(12) if t % 3 == 0 and t != (s - 1) % 12}
    return {t for t in range(12) if t % 3 == 2 and t != s}


# ---------------------------------------------------------------------------------------------
# Settings read by the E7a functions (dotted CalcSettings paths; defaults for NEW settings).
# AC §7.4.1 core.grahaYuddha; JM §0.3 / V §1.5 jaimini.dignity; AC §7.2 / §10 core.combustion.
# ---------------------------------------------------------------------------------------------
VICTOR_RULES = ("northernLatitude", "lesserLongitude", "higherLongitude", "brightness")
GRAHA_DEFAULTS = {
    "core.grahaYuddha.maxSeparationDeg": 1.0,
    "core.grahaYuddha.victorRule": "northernLatitude",
    "core.grahaYuddha.venusAlwaysWins": False,
    "core.grahaYuddha.excludeCombust": False,
    "jaimini.dignity.nodeScheme": "bphs47",
    "jaimini.dignity.relationshipMode": "panchadha",
    "jaimini.dignity.exaltationScope": "bphsSplit",
    "core.combustion.useRetrogradeOrbs": True,
    "core.combustion.saturnOrb": 15,
}
# SU §8.2: AC §7.2's orb table as the settings' defaults (src/shared/settings/sky.ts), each a number in [0, 30]
ORB_GRAHAS = ("Mo", "Ma", "Me", "Ju", "Ve")
_ORB_DEFAULTS = {"Mo": (12, 12), "Ma": (17, 17), "Me": (14, 12), "Ju": (11, 11), "Ve": (10, 8)}  # (direct, retrograde)
for _p in ORB_GRAHAS:
    GRAHA_DEFAULTS["core.combustion.orbs.%s.direct" % _p] = _ORB_DEFAULTS[_p][0]
    GRAHA_DEFAULTS["core.combustion.orbs.%s.retrograde" % _p] = _ORB_DEFAULTS[_p][1]
del _p
_GRAHA_ENUMS = {
    "core.grahaYuddha.victorRule": VICTOR_RULES,
    "jaimini.dignity.nodeScheme": NODE_SCHEMES,
    "jaimini.dignity.relationshipMode": ("panchadha", "naisargika"),
    "jaimini.dignity.exaltationScope": ("bphsSplit", "wholeSign"),
}
_GRAHA_BOOLS = ("core.grahaYuddha.venusAlwaysWins", "core.grahaYuddha.excludeCombust",
                "core.combustion.useRetrogradeOrbs")

# Calc-patch leaves `graha_ext` implements (py/dump_settings.py; V §1.5.5 "Oracle VARIANTS for graha-ext", plus the
# AC §7.2 combustion keys the yuddha exclusion reads, the per-graha orbs among them, which also give `combustionOrbs`,
# SU §8.2). Not implemented, so a case patching them nulls the section:
# core.combustion.measure (kalamsha), every varga method key (vargas.py implements the default methods only), and the
# sky leaves (ayanamsa, nodes.type, positions.topocentric), which this module does not re-declare.
VARIANTS = {"graha-ext": sorted(GRAHA_DEFAULTS)}


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def graha_settings(overrides=None):
    """GRAHA_DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides` ({dotted path:
    value}; unknown paths raise KeyError). Validated: an invalid value raises ValueError (the TypeScript merge rejects
    it too)."""
    s = {k: dump_settings.value(k, v) for k, v in GRAHA_DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in GRAHA_DEFAULTS:
            raise KeyError("dignity oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _GRAHA_ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("invalid %s %r" % (k, s[k]))
    for k in _GRAHA_BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("invalid %s %r" % (k, s[k]))
    sep = s["core.grahaYuddha.maxSeparationDeg"]
    if not (_is_num(sep) and 0 <= sep <= 30):  # AC §7.4.1: number in [0, 30]
        raise ValueError("invalid core.grahaYuddha.maxSeparationDeg %r" % (sep,))
    if isinstance(s["core.combustion.saturnOrb"], bool) or s["core.combustion.saturnOrb"] not in (15, 16):
        raise ValueError("invalid core.combustion.saturnOrb %r" % (s["core.combustion.saturnOrb"],))
    for p in ORB_GRAHAS:
        for m in ("direct", "retrograde"):
            k = "core.combustion.orbs.%s.%s" % (p, m)
            if not (_is_num(s[k]) and 0 <= s[k] <= 30):  # SU §8.2: a number in [0, 30], as the schema's num(0, 30)
                raise ValueError("invalid %s %r" % (k, s[k]))
    return s


# ---------------------------------------------------------------------------------------------
# AC §7.2 combustion (DEFAULT measure "longitude"): sep = |signedDiff(λp, λSu)|, combust = sep < orb (strict)
# ---------------------------------------------------------------------------------------------


def combustion_orbs(p, s=None):
    """SU §3 (SU3 `CombustionInfo.orbs`): {"direct", "retrograde"}, the orb of each motion, or None for the Sun, Rahu
    and Ketu (never combust). Ma, Me, Ju, Ve: the settings' orbs, the retrograde one only under useRetrogradeOrbs (else
    the direct one); the Moon: its direct orb for both (it is never retrograde, AC §7.1); Saturn: saturnOrb for both.
    The numbers are the settings' numbers (in the unit of core.combustion.measure)."""
    s = graha_settings(s)
    if p == "Sa":
        return {"direct": s["core.combustion.saturnOrb"], "retrograde": s["core.combustion.saturnOrb"]}
    if p not in ORB_GRAHAS:
        return None
    direct = s["core.combustion.orbs.%s.direct" % p]
    if p == "Mo" or not s["core.combustion.useRetrogradeOrbs"]:
        return {"direct": direct, "retrograde": direct}
    return {"direct": direct, "retrograde": s["core.combustion.orbs.%s.retrograde" % p]}


def combustion(lons, retro, s=None):
    """AC §7.2 for every graha: {p: {"combust", "sepDeg", "orbDeg"}}. The Sun, Rahu and Ketu are never combust (sepDeg
    and orbDeg None). orbDeg is combustion_orbs' retrograde orb when the planet's retrograde flag is set and its direct
    orb otherwise (SU §3 invariant), so the R orb applies iff combustion.useRetrogradeOrbs and the R flag (the Moon is
    never retrograde)."""
    s = graha_settings(s)
    out = {}
    for p in NINE:
        orbs = combustion_orbs(p, s)
        if orbs is None:
            out[p] = {"combust": False, "sepDeg": None, "orbDeg": None}
            continue
        orb = orbs["retrograde"] if bool(retro.get(p, False)) else orbs["direct"]
        sep = abs(signed_diff(lons[p], lons["Su"]))
        out[p] = {"combust": sep < orb, "sepDeg": sep, "orbDeg": orb}
    return out


# ---------------------------------------------------------------------------------------------
# AC §7.4 graha yuddha: the single definition (participants, window, victor chain, samāgama, excludeCombust)
# ---------------------------------------------------------------------------------------------
STAR = ["Ma", "Me", "Ju", "Ve", "Sa"]  # AC §7.4.2, fixed order
STAR_NAME_EN = {"Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus", "Sa": "Saturn"}  # AC §7.4.6
STAR_SE_ID = {"Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS, "Sa": swe.SATURN}
YUDDHA_TIE = 1e-9  # AC §7.4.4: in each step's unit (degrees for λ and β, magnitudes for m)
VICTOR_CHAINS = {  # AC §7.4.4 "Chains"
    "northernLatitude": ("northernLatitude", "brightness"),
    "brightness": ("brightness", "northernLatitude"),
    "lesserLongitude": ("lesserLongitude", "northernLatitude", "brightness"),
    "higherLongitude": ("higherLongitude", "northernLatitude", "brightness"),
}


def magnitude(jd_ut, p):
    """AC §7.4.4 B: apparent visual magnitude, swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH) attribute 4 (geocentric).
    pyswisseph's own SE build (2.10.03); the cross-check section uses `app_build_magnitudes` instead (V §1.5.5)."""
    return swe.pheno_ut(jd_ut, STAR_SE_ID[p], swe.FLG_SWIEPH)[4]


# V §1.5.5 / AC §7.4.5: the same swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH) attribute 4 as `magnitude`, but from the
# app's SE build (the `sweph` package, SE 2.10.04) with the case's ΔT fixed, as gen_cases.py takes the case's ΔT from
# that build (scripts/deltat.mjs). pyswisseph 2.10.03's swe_pheno differs from 2.10.04's: its heliocentric planet at
# t - light-time differs by ~2e-5°, so phase angle and magnitude differ by up to ~1e-5 mag, while the geocentric
# calc_ut is bit-identical (V §12 item 15). That is library-version noise, removed at the input like ΔT and never
# absorbed by a tolerance.
# Written from the spec text only (SE call and flags of AC §7.4.4 B); it does not use any TypeScript engine code.
_APP_PHENO_JS = r"""
const path = require('path')
const [root, ephe, jdArg, dtArg] = process.argv.slice(1)
const sweph = require(path.join(root, 'node_modules', 'sweph'))
const C = sweph.constants
sweph.set_ephe_path(ephe)
sweph.set_delta_t_userdef(Number(dtArg))
const jd = Number(jdArg)
const ids = { Ma: C.SE_MARS, Me: C.SE_MERCURY, Ju: C.SE_JUPITER, Ve: C.SE_VENUS, Sa: C.SE_SATURN }
const mag = {}
for (const p of Object.keys(ids)) {
  const r = sweph.pheno_ut(jd, ids[p], C.SEFLG_SWIEPH)
  if (r.flag < 0 || (r.flag & C.SEFLG_SWIEPH) === 0) throw new Error('pheno_ut(' + p + '): flag ' + r.flag + ' ' + r.error)
  mag[p] = r.data[4]
}
process.stdout.write(JSON.stringify({ version: sweph.version(), mag }))
"""
_APP_MAG_CACHE = {}


def app_build_magnitudes(jd_ut, delta_t):
    """{Ma, Me, Ju, Ve, Sa: m} from the app's SE build at jd_ut with ΔT fixed to delta_t (days); see above. Needs node
    (JYOTISH_NODE or PATH), as gen_cases.py does; raises when it is missing or fails (the section is then null)."""
    key = (float(jd_ut), float(delta_t))
    if key not in _APP_MAG_CACHE:
        node = os.environ.get("JYOTISH_NODE") or shutil.which("node")
        if not node:
            raise RuntimeError("node not found (needed for the app's SE build magnitudes); set JYOTISH_NODE")
        root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
        r = subprocess.run([node, "-e", _APP_PHENO_JS, root, astro.EPHE_PATH, repr(key[0]), repr(key[1])],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if r.returncode != 0:
            raise RuntimeError("app SE build pheno_ut failed: %s" % r.stderr.strip()[-500:])
        out = json.loads(r.stdout)
        mag = out["mag"]
        if sorted(mag) != sorted(STAR) or not all(isinstance(mag[p], float) and math.isfinite(mag[p]) for p in STAR):
            raise RuntimeError("app SE build pheno_ut returned %r" % (out,))
        _APP_MAG_CACHE[key] = {p: mag[p] for p in STAR}
    return dict(_APP_MAG_CACHE[key])


def victor_step(step, a, b, body):
    """One AC §7.4.4 step: the winner (a or b) or None (undecided). body[x] = {"lon", "lat", "mag"}."""
    if step == "northernLatitude":  # N: the larger (algebraic) latitude wins
        ba, bb = body[a]["lat"], body[b]["lat"]
        if abs(ba - bb) < YUDDHA_TIE:
            return None
        return a if ba > bb else b
    if step in ("lesserLongitude", "higherLongitude"):  # L / H: zodiacal, d = signedDiff(λa, λb)
        d = signed_diff(body[a]["lon"], body[b]["lon"])
        if abs(d) < YUDDHA_TIE:
            return None
        if step == "lesserLongitude":
            return a if d < 0 else b
        return a if d > 0 else b
    if step == "brightness":  # B: smaller magnitude (brighter) wins; a missing magnitude is undecided
        ma, mb = body[a].get("mag"), body[b].get("mag")
        if ma is None or mb is None or abs(ma - mb) < YUDDHA_TIE:
            return None
        return a if ma < mb else b
    raise ValueError("unknown victor step %r" % (step,))


def yuddha_victor(a, b, body, s=None):
    """AC §7.4.4 victor(a, b): (winner, rule) or None (samāgama)."""
    s = graha_settings(s)
    if s["core.grahaYuddha.venusAlwaysWins"] and "Ve" in (a, b):
        return "Ve", "venusAlwaysWins"
    for step in VICTOR_CHAINS[s["core.grahaYuddha.victorRule"]]:
        w = victor_step(step, a, b, body)
        if w is not None:
            return w, step
    return None


def graha_yuddha(body, s=None):
    """AC §7.4.3-§7.4.5. body = {graha: {"lon", "lat", "mag" (None allowed), "combust" (default False)}}; only the
    STAR planets present take part, each unordered pair once with a before b in STAR order. Latitudes and magnitudes
    are read only for qualifying pairs. Returns (yuddha, yuddhaExcluded), both in (index a, index b) order."""
    s = graha_settings(s)
    maxsep = s["core.grahaYuddha.maxSeparationDeg"]
    present = [p for p in STAR if p in body]
    wars, excluded = [], []
    for i, a in enumerate(present):
        for b in present[i + 1:]:
            sep = abs(signed_diff(body[a]["lon"], body[b]["lon"]))
            if not sep < maxsep:  # strict; equality is not a war
                continue
            ca, cb = bool(body[a].get("combust", False)), bool(body[b].get("combust", False))
            if s["core.grahaYuddha.excludeCombust"] and (ca or cb):
                excluded.append({"a": a, "b": b, "separationDeg": sep, "reason": "combust",
                                 "combustA": ca, "combustB": cb})
                continue
            v = yuddha_victor(a, b, body, s)
            if v is None:
                excluded.append({"a": a, "b": b, "separationDeg": sep, "reason": "samagama",
                                 "combustA": ca, "combustB": cb})
                continue
            winner, rule = v
            wars.append({"a": a, "b": b, "separationDeg": sep, "latA": body[a]["lat"], "latB": body[b]["lat"],
                         "magA": body[a].get("mag"), "magB": body[b].get("mag"), "winner": winner,
                         "loser": b if winner == a else a, "rule": rule})
    return wars, excluded


def yuddha_warnings(wars, excluded, s=None):
    """AC §7.4.6 warnings, in the table's row order: UNVERIFIED_RULE (higherLongitude), UNVERIFIED_RULE
    (excludeCombust), one YUDDHA_FALLBACK per war (list order), one YUDDHA_SAMAGAMA per samāgama exclusion."""
    s = graha_settings(s)
    vr = s["core.grahaYuddha.victorRule"]
    src = "astro-core §7.4"
    out = []
    if vr == "higherLongitude":
        out.append({"code": "UNVERIFIED_RULE", "severity": "info", "source": src,
                    "message": "Graha yuddha victor by higher longitude: no primary source located"})
    if s["core.grahaYuddha.excludeCombust"]:
        out.append({"code": "UNVERIFIED_RULE", "severity": "info", "source": src,
                    "message": "Combust planets excluded from graha yuddha: no primary source located"})
    for w in wars:
        if w["rule"] not in (vr, "venusAlwaysWins"):
            out.append({"code": "YUDDHA_FALLBACK", "severity": "info", "source": src,
                        "message": "%s and %s: graha yuddha decided by %s (%s could not decide)"
                                   % (STAR_NAME_EN[w["a"]], STAR_NAME_EN[w["b"]], w["rule"], vr),
                        "data": {"a": w["a"], "b": w["b"], "rule": w["rule"], "victorRule": vr}})
    for x in excluded:
        if x["reason"] == "samagama":
            out.append({"code": "YUDDHA_SAMAGAMA", "severity": "info", "source": src,
                        "message": "%s and %s are within the graha yuddha orb but no victor can be decided: "
                                   "samāgama, not a war" % (STAR_NAME_EN[x["a"]], STAR_NAME_EN[x["b"]]),
                        "data": {"a": x["a"], "b": x["b"], "separationDeg": x["separationDeg"]}})
    return out


# ---------------------------------------------------------------------------------------------
# AC §7.4.8 settings upgrade: the `migrate` step of UPGRADES[1] (merge of the three epoch-0 yuddha groups)
# ---------------------------------------------------------------------------------------------
_MERGE_DEFAULTS = (("maxSeparationDeg", 1.0), ("victorRule", "northernLatitude"), ("venusAlwaysWins", False))
_J_WINNER_RULES = ("northernLatitude", "brightness", "latitudeVenusAlwaysWins")
_S_VICTORS = ("northernLatitude", "higherLongitude")


def _js_number(x):
    """JavaScript String(x) for the finite numbers these notes print (integers without '.0')."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if float(x).is_integer() and abs(x) < 1e21:
        return str(int(x))
    return repr(float(x))


def _js_string(v):
    """JavaScript String(v) for a number, boolean or string."""
    return v if isinstance(v, str) else _js_number(v)


def _js_json(v):
    """JSON.stringify(v) for a stored raw number, boolean or string."""
    if isinstance(v, str):
        return '"%s"' % v.replace("\\", "\\\\").replace('"', '\\"')
    return _js_number(v)


def _group(raw, *path):
    node = raw
    for k in path:
        if not isinstance(node, dict) or k not in node:
            return None
        node = node[k]
    return node


def _valid_sep(v):
    return _is_num(v) and 0 <= v <= 30


def migrate_yuddha(raw):
    """AC §7.4.8 UPGRADES[1].migrate on an epoch-0 settings object. Returns (merged copy, notes). Old keys are left in
    place (REMOVED drops them afterwards); only core.grahaYuddha is written, and only when it is an object."""
    import copy
    out = copy.deepcopy(raw)
    notes = []
    C = _group(out, "core", "grahaYuddha")
    if not isinstance(C, dict):  # "If C is absent or not an object, migrate writes nothing and notes nothing"
        return out, notes
    J = _group(out, "jaimini", "yuddha")
    S = _group(out, "strength", "shadbala", "yuddha")
    J = J if isinstance(J, dict) else {}
    S = S if isinstance(S, dict) else {}
    c0 = dict(C)  # C before any write (the epoch-0 core group)
    jr = J.get("winnerRule") if J.get("winnerRule") in _J_WINNER_RULES else None

    cands = {"maxSeparationDeg": [], "victorRule": [], "venusAlwaysWins": []}  # (key, value, stored), precedence order
    if _valid_sep(C.get("maxSeparationDeg")):
        cands["maxSeparationDeg"].append(("core.grahaYuddha.maxSeparationDeg", C["maxSeparationDeg"],
                                          C["maxSeparationDeg"]))
    if _valid_sep(J.get("maxSeparationDeg")):
        cands["maxSeparationDeg"].append(("jaimini.yuddha.maxSeparationDeg", J["maxSeparationDeg"],
                                          J["maxSeparationDeg"]))
    if C.get("victorRule") in VICTOR_RULES:
        cands["victorRule"].append(("core.grahaYuddha.victorRule", C["victorRule"], C["victorRule"]))
    if jr is not None:
        cands["victorRule"].append(("jaimini.yuddha.winnerRule",
                                    "brightness" if jr == "brightness" else "northernLatitude", jr))
    if S.get("victor") in _S_VICTORS:
        cands["victorRule"].append(("strength.shadbala.yuddha.victor", S["victor"], S["victor"]))
    if isinstance(C.get("venusAlwaysWins"), bool):
        cands["venusAlwaysWins"].append(("core.grahaYuddha.venusAlwaysWins", C["venusAlwaysWins"],
                                         C["venusAlwaysWins"]))
    if jr is not None:
        cands["venusAlwaysWins"].append(("jaimini.yuddha.winnerRule", jr == "latitudeVenusAlwaysWins", jr))
    if isinstance(S.get("venusAlwaysWins"), bool):
        cands["venusAlwaysWins"].append(("strength.shadbala.yuddha.venusAlwaysWins", S["venusAlwaysWins"],
                                         S["venusAlwaysWins"]))

    for field, default in _MERGE_DEFAULTS:
        customised = [c for c in cands[field] if c[1] != default]
        if not customised:
            continue
        chosen = customised[0]
        if not chosen[0].startswith("core."):
            C[field] = chosen[1]
        conflicting = [c for c in customised[1:] if c[1] != chosen[1]]
        if conflicting:
            notes.append("core.grahaYuddha.%s: kept %s = %s; dropped %s (graha yuddha settings merged; astro-core §7.4)"
                         % (field, chosen[0], _js_json(chosen[2]),
                            ", ".join("%s = %s" % (k, _js_json(st)) for k, _v, st in conflicting)))

    def valid_or(group, field, default):
        v = group.get(field)
        ok = {"maxSeparationDeg": _valid_sep, "victorRule": lambda x: x in VICTOR_RULES,
              "venusAlwaysWins": lambda x: isinstance(x, bool)}[field](v)
        return v if ok else default

    merged = tuple(valid_or(C, f, d) for f, d in _MERGE_DEFAULTS)
    j_sep = J["maxSeparationDeg"] if _valid_sep(J.get("maxSeparationDeg")) else 1.0
    j_differs = j_sep != 1.0 or (jr is not None and jr != "northernLatitude")
    if j_differs:
        dig0 = (j_sep, "brightness" if jr == "brightness" else "northernLatitude", jr == "latitudeVenusAlwaysWins")
    else:
        dig0 = tuple(valid_or(c0, f, d) for f, d in _MERGE_DEFAULTS)
    sb0 = (1.0, S["victor"] if S.get("victor") in _S_VICTORS else "northernLatitude",
           S["venusAlwaysWins"] if isinstance(S.get("venusAlwaysWins"), bool) else False)

    def now(t):
        return "separation < %s°, victor %s, Venus always wins %s" % (_js_number(t[0]), t[1], _js_string(t[2]))

    if merged != dig0:
        notes.append("Graha yuddha now uses %s (was < %s°, %s, %s) (astro-core §7.4)"
                     % (now(merged), _js_number(dig0[0]), dig0[1], _js_string(dig0[2])))
    if merged != sb0:
        notes.append("Yuddha bala now uses %s (was < 1°, %s, %s) (astro-core §7.4; strength §B3.6)"
                     % (now(merged), sb0[1], _js_string(sb0[2])))
    return out, notes


# ---------------------------------------------------------------------------------------------
# V §1.5.5 cross-check section "graha-ext" (docs/ARCHITECTURE.md extension registry; owner E7a)
# ---------------------------------------------------------------------------------------------


def chart_yuddha(case_bodies, jd_ut, s=None, mags=None):
    """AC §7.4 on a chart: case_bodies = {graha: {"lon", "lat", "retro"}} (astro.positions shape, all nine grahas).
    Combustion from AC §7.2 under s; magnitudes `mags` ({Ma .. Sa: m}) or, when None, pyswisseph's SE (`magnitude`).
    Returns (yuddha, yuddhaExcluded, combustion)."""
    s = graha_settings(s)
    lons = {p: case_bodies[p]["lon"] for p in NINE}
    retro = {p: case_bodies[p]["retro"] for p in NINE}
    comb = combustion(lons, retro, s)
    body = {p: {"lon": lons[p], "lat": case_bodies[p]["lat"],
                "mag": magnitude(jd_ut, p) if mags is None else mags[p],
                "combust": comb[p]["combust"]} for p in STAR}
    wars, excluded = graha_yuddha(body, s)
    return wars, excluded, comb


def graha_ext(case):
    """V §1.5.5 dump section for one case (default settings plus the case's calc patch, VARIANTS)."""
    import vargas  # vargas imports this module at import time; the reverse import is deferred to call time
    s = graha_settings()
    astro.init()
    _aya, b = astro.positions(case)
    # V §1.5.5: m from the app's SE build at the case's instant and ΔT (dump.py has validated case["delta_t"])
    mags = app_build_magnitudes(case["jd_ut"], case["delta_t"])
    wars, excluded, _comb = chart_yuddha(b, case["jd_ut"], s, mags)
    lons = {p: b[p]["lon"] for p in NINE}
    return {"vargaDignity": vargas.varga_dignity_table(lons, s), "yuddha": wars, "yuddhaExcluded": excluded,
            "combustionOrbs": {p: combustion_orbs(p, s) for p in NINE}}  # SU §8.2
