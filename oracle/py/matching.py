"""Independent oracle (N-version): natal Kuja dosha and North-Indian Ashtakoota matching, docs/spec/compatibility.md
(cited CM §x), package E11.

Written only from the spec text (CM §0-§9) and the external vectors of test/fixtures/external/E11.json; the TypeScript
sources and diff of package E11 were not read (plan-final §2 rule 2). Positions come from astro.py (`astro.positions`,
the dump case's chart; `astro.mc` for the bhava chalit). Sign lords, the naisargika table (jaimini-misc §3.1) and
whole-sign graha drishti (jaimini-misc §4.1) are reused from dignity.py, as CM §0.2 and §4.4 point to those sections;
every compatibility rule below is implemented here.

Planet codes: Su Mo Ma Me Ju Ve Sa. Signs 0 = Aries .. 11 = Pisces. Nakshatras 0 = Ashvini .. 26 = Revati.

Entry points:
    moon_profile(lon)                          -> MoonProfile (CM §1)
    kootas(b, g, s)                            -> {varna .. nadi: KootaScore} (CM §2)
    natal_kuja(points, s, time_known, bhava, day_signs)  -> KujaResult (CM §4)
    kuja_assess(...)                           -> (KujaResult, has(P), cancelled(P)) (CM §3.4, §4.3, §4.5)
    compute_match(bride, groom, s)             -> MatchResult (CM §2, §3, §5, §5.2.1, §7)
    determinacy(bride, groom, s)               -> what the birth days change (CM §5.2.1): varies, totalVaries, …
    matching_ext(case)                         -> the "matching-ext" dump object (CM §8.1)
    match_ext(pair)                            -> MatchResult of one oracle/variants/match-pairs.json pair (CM §8.2)
    gate_pairs(cases)                          -> the CM §8.3 gate leg of a dump case file (the §8.2 pairs, then one
                                                  random pair per plain case); oracle/dump.py runs it with run_pairs

Command line: oracle/tools/match_pairs.py (pairs, compare, gen-pairs) reads the arguments and calls run_pairs,
compare_pair_results and pairs_document below.

Readings of the spec where it leaves a choice are marked [ORACLE] and listed in the package report.
"""

import importlib
import itertools
import json
import math
import os
import random
import sys

import swisseph as swe

import astro
import dignity
import dump_settings
import unknown_time  # E15 oracle: the window, working moment and day facts of an unknown birth time

_HERE = os.path.dirname(os.path.abspath(__file__))


def _oracle_module(name):
    """A module of oracle/ (compare.py, gen_cases.py), imported after that directory is put on sys.path (a script run
    under python -I has only oracle/py there)."""
    oracle = os.path.dirname(_HERE)
    if oracle not in sys.path:
        sys.path.insert(0, oracle)
    return importlib.import_module(name)


# ---------------------------------------------------------------------------------------------
# CM §0.2 conventions
# ---------------------------------------------------------------------------------------------

SIGNS = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]
SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
# CM §0.2 sign lords (single Parashari lords; Sc Ma, Aq Sa) = jaimini-misc §1 (dignity.LORD; test_matching checks it
# against the CM §1.1 table).
LORD = list(dignity.LORD)
_REL = {"friend": "F", "neutral": "N", "enemy": "E"}


def nat(p, q):
    """CM §0.2: naisargika relation of p toward q, 'F' / 'N' / 'E' (jaimini-misc §3.1 table, directional)."""
    return _REL[dignity.NAT[p][q]]


def lords_friendly(p, q):
    """CM §3 helper: same planet or mutual naisargika friends."""
    return p == q or (nat(p, q) == "F" and nat(q, p) == "F")


def norm(x):
    return astro.norm(x)


def sign_of(lon):
    """CM §0.2 signIndex (astro-core §1.4, boundary in the later sign)."""
    return astro.sign_index(lon)


# ---------------------------------------------------------------------------------------------
# CM §1 tables
# ---------------------------------------------------------------------------------------------

VARNAS = ["Brahmin", "Kshatriya", "Vaishya", "Shudra"]
VARNA_RANK = {"Brahmin": 4, "Kshatriya": 3, "Vaishya": 2, "Shudra": 1}  # CM §1.1
# CM §1.1 Varna per sign (MC 6.22): water Brahmin, fire Kshatriya, earth Vaishya, air Shudra
VARNA = ["Kshatriya", "Vaishya", "Shudra", "Brahmin", "Kshatriya", "Vaishya", "Shudra", "Brahmin", "Kshatriya",
         "Vaishya", "Shudra", "Brahmin"]

VASHYA_CLASSES = ["Chatushpada", "Manava", "Jalachara", "Vanachara", "Keeta"]
# CM §1.1 Vashya class per sign; Sg (8) and Cp (9) are split at 15 degrees (d < 15 first half, half-open)
_VASHYA_WHOLE = {0: "Chatushpada", 1: "Chatushpada", 2: "Manava", 3: "Jalachara", 4: "Vanachara", 5: "Manava",
                 6: "Manava", 7: "Keeta", 10: "Manava", 11: "Jalachara"}
_VASHYA_HALVES = {8: ("Manava", "Chatushpada"), 9: ("Chatushpada", "Jalachara")}


def vashya_class(s, d):
    """CM §1.1 last column: class of sign s at degree-in-sign d."""
    if s in _VASHYA_HALVES:
        first, second = _VASHYA_HALVES[s]
        return first if d < 15 else second
    return _VASHYA_WHOLE[s]


NAKSHATRAS = ["Ashvini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
              "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha",
              "Jyeshtha", "Mula", "Purvashadha", "Uttarashadha", "Shravana", "Dhanishtha", "Shatabhisha",
              "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"]
# CM §1.2 per nakshatra: (Yoni MC 6.25-26, Gana MC 6.29, Nadi MC 6.34)
_NAK_TABLE = [
    ("Horse", "Deva", "Adi"),             # 0 Ashvini
    ("Elephant", "Manushya", "Madhya"),   # 1 Bharani
    ("Sheep", "Rakshasa", "Antya"),       # 2 Krittika
    ("Serpent", "Manushya", "Antya"),     # 3 Rohini
    ("Serpent", "Deva", "Madhya"),        # 4 Mrigashira
    ("Dog", "Manushya", "Adi"),           # 5 Ardra
    ("Cat", "Deva", "Adi"),               # 6 Punarvasu
    ("Sheep", "Deva", "Madhya"),          # 7 Pushya
    ("Cat", "Rakshasa", "Antya"),         # 8 Ashlesha
    ("Rat", "Rakshasa", "Antya"),         # 9 Magha
    ("Rat", "Manushya", "Madhya"),        # 10 Purva Phalguni
    ("Cow", "Manushya", "Adi"),           # 11 Uttara Phalguni
    ("Buffalo", "Deva", "Adi"),           # 12 Hasta
    ("Tiger", "Rakshasa", "Madhya"),      # 13 Chitra
    ("Buffalo", "Deva", "Antya"),         # 14 Swati
    ("Tiger", "Rakshasa", "Antya"),       # 15 Vishakha
    ("Deer", "Deva", "Madhya"),           # 16 Anuradha
    ("Deer", "Rakshasa", "Adi"),          # 17 Jyeshtha
    ("Dog", "Rakshasa", "Adi"),           # 18 Mula
    ("Monkey", "Manushya", "Madhya"),     # 19 Purvashadha
    ("Mongoose", "Manushya", "Antya"),    # 20 Uttarashadha
    ("Monkey", "Deva", "Antya"),          # 21 Shravana
    ("Lion", "Rakshasa", "Madhya"),       # 22 Dhanishtha
    ("Horse", "Rakshasa", "Adi"),         # 23 Shatabhisha
    ("Lion", "Manushya", "Adi"),          # 24 Purva Bhadrapada
    ("Cow", "Manushya", "Madhya"),        # 25 Uttara Bhadrapada
    ("Elephant", "Deva", "Antya"),        # 26 Revati
]
YONI = [r[0] for r in _NAK_TABLE]
GANA = [r[1] for r in _NAK_TABLE]
NADI = [r[2] for r in _NAK_TABLE]


def moon_profile(lon):
    """CM §1 MoonProfile of a Moon at sidereal longitude `lon` (the chart's bodies.Mo.lon).

    s and d from signIndex/degInSign; nakshatra, pada and navamsa from q = floor(norm(lon)*108/360) (multiply first);
    the two may disagree within an ulp of a sign boundary (CM §1 float note), exactly as written there."""
    lam = norm(lon)
    s = sign_of(lam)
    d = astro.deg_in_sign(lam)
    q = int(math.floor(lam * 108 / 360))
    nak = q // 4
    nav = q % 12
    return {
        "lon": lon,
        "sign": s,
        "nakshatra": nak,
        "pada": q % 4 + 1,
        "navamsaSign": nav,
        "signLord": LORD[s],
        "navamsaLord": LORD[nav],
        "varna": VARNA[s],
        "vashya": vashya_class(s, d),
        "yoni": YONI[nak],
        "gana": GANA[nak],
        "nadi": NADI[nak],
    }


# ---------------------------------------------------------------------------------------------
# Settings (CM §0.4) and calc variants (CM §8.1)
# ---------------------------------------------------------------------------------------------

KUJA_REFERENCES = ["As", "Mo", "Ve"]  # CM §4.3 (output order)
# CM §4.4 catalog, in catalog order: setting value -> (rule ID, default on)
KUJA_CATALOG = [
    ("houseSign", "KUJA-X-HOUSE-SIGN", True),
    ("leoAquarius", "KUJA-X-LEO-AQ", True),
    ("ownExalt", "KUJA-X-OWN-EXALT", True),
    ("yutiJupiterMoon", "KUJA-X-YUTI-JU-MO", True),
    ("jupiterMercury", "KUJA-X-JU-ME", True),
    ("cancerLeo", "KUJA-X-CN-LE", False),
    ("parijata", "KUJA-X-PARIJATA", False),
    ("pisAqMc", "KUJA-X-7PI-8AQ", False),
]
# CM §4.4 source strings (emitted verbatim)
KUJA_SOURCE = {
    "houseSign": "B. V. Raman, Muhurtha (1948) pp. 99-100",
    "leoAquarius": "B. V. Raman, Muhurtha (1948) p. 100",
    "ownExalt": "Trivedi, An Insight into Kuja Dosha p. 103",
    "yutiJupiterMoon": "B. V. Raman, Muhurtha (1948) p. 100",
    "jupiterMercury": "Jataka Chandrika (Kalidasa) in Trivedi p. 104",
    "cancerLeo": "Trivedi, An Insight into Kuja Dosha p. 103",
    "parijata": "Muhurta Parijata in Trivedi p. 104",
    "pisAqMc": "Trivedi p. 104 (attributed to Muhurta Chintamani; not found there)",
}
# CM §3.1-§3.3 exception catalogs, in catalog order: setting value -> (rule ID, source string)
NADI_EXCEPTIONS = [
    ("rashiAikya", "NADI-X-RASHI-AIKYA", "Muhurta Chintamani 6.37"),
    ("nakshatraAikya", "NADI-X-NAKSHATRA-AIKYA", "Muhurta Chintamani 6.37"),
    ("padaBheda", "NADI-X-PADA-BHEDA", "Muhurta Chintamani 6.37"),
]
BHAKOOT_EXCEPTIONS = [
    ("ekadhipatya", "BHAKOOT-X-EKADHIPATYA", "Muhurta Chintamani 6.32"),
    ("rashishaMaitri", "BHAKOOT-X-RASHISHA-MAITRI", "Muhurta Chintamani 6.32"),
    ("amsheshaMaitri", "BHAKOOT-X-AMSHESHA-MAITRI",
     "Vasishtha (Jaganmohana) in Muhurta Chintamani 6.32 commentary"),
    ("amsheshaBalaMaitri", "BHAKOOT-X-AMSHESHA-BALA-MAITRI", "Muhurta Chintamani 6.32"),
    ("taraShuddhi", "BHAKOOT-X-TARA-SHUDDHI", "Muhurta Chintamani 6.32"),
    ("rashiVashya", "BHAKOOT-X-RASHI-VASHYA", "Muhurta Chintamani 6.32 (reading of Tiwari)"),
    ("mitraShadashtaka", "BHAKOOT-X-MITRA-SHADASHTAKA", "Jaganmohana in Muhurta Chintamani 6.32 commentary"),
    ("shubhaDvirdvadasha", "BHAKOOT-X-SHUBHA-DVIRDVADASHA",
     "Vasishtha and Kashyapa (Jaganmohana) in Muhurta Chintamani 6.32 commentary"),
]
GANA_EXCEPTIONS = [
    ("lordsMaitri", "GANA-X-LORDS-MAITRI", "Muhurta Chintamani 6.33"),
    ("garga", "GANA-X-GARGA", "Garga in Muhurta Chintamani 6.30 commentary"),
    ("rashiAikya", "GANA-X-RASHI-AIKYA", "Muhurta Chintamani 6.37"),
]
# CM §3.4 (always listed when DOSHA-KUJA is present; no setting)
KUJA_MATCH_EXCEPTIONS = [
    ("KUJA-X-SAMYA", "B. V. Raman, Muhurtha (1948) p. 99"),
    ("KUJA-X-NATAL-CANCELLED", "natal Kuja cancellations (compatibility §4.4)"),
]

DEFAULTS = {
    "matching.kuja.houseSet": "lagneVyaye",
    "matching.kuja.houseBasis": "wholeSign",
    "matching.kuja.references": ["As", "Mo", "Ve"],
    "matching.kuja.cancellations": [v for v, _r, on in KUJA_CATALOG if on],
    "matching.ashtakoota.varnaSame": "full",
    "matching.ashtakoota.taraDirection": "both",
    "matching.ashtakoota.ganaTable": "pitambara",
    "matching.doshas.nadiExceptions": [v for v, _r, _s in NADI_EXCEPTIONS],
    "matching.doshas.bhakootExceptions": [v for v, _r, _s in BHAKOOT_EXCEPTIONS],
    "matching.doshas.ganaExceptions": [v for v, _r, _s in GANA_EXCEPTIONS],
    # astro-core §5.3 / §10: the bhava chalit system read under houseBasis 'chalit' (CM §4.2)
    "core.houses.bhavaSystem": "sripati",
    "core.houses.chalitSystem": "sameAsBhavaSystem",
}
BHAVA_SYSTEMS = ("sripati", "equalMadhya", "placidus", "porphyry")
_ENUMS = {
    "matching.kuja.houseSet": ("lagneVyaye", "dhaneVyaye", "union"),
    "matching.kuja.houseBasis": ("wholeSign", "chalit"),
    "matching.ashtakoota.varnaSame": ("full", "half"),
    "matching.ashtakoota.taraDirection": ("both", "brideToGroom"),
    "matching.ashtakoota.ganaTable": ("pitambara", "daivajnaManohara", "transposed"),
    "core.houses.bhavaSystem": BHAVA_SYSTEMS,
    "core.houses.chalitSystem": BHAVA_SYSTEMS + ("sameAsBhavaSystem",),
}
# enumArray keys: allowed values in catalog order, minimum length (CM §0.4)
_ENUM_ARRAYS = {
    "matching.kuja.references": (KUJA_REFERENCES, 1),
    "matching.kuja.cancellations": ([v for v, _r, _d in KUJA_CATALOG], 0),
    "matching.doshas.nadiExceptions": ([v for v, _r, _s in NADI_EXCEPTIONS], 0),
    "matching.doshas.bhakootExceptions": ([v for v, _r, _s in BHAKOOT_EXCEPTIONS], 0),
    "matching.doshas.ganaExceptions": ([v for v, _r, _s in GANA_EXCEPTIONS], 0),
}

# CM §8.1: the calc-patch leaves the "matching-ext" section implements (py/dump_settings.py). The ashtakoota and doshas
# leaves do not change the section (Kuja + Moon profile) and are declared so a sweep over them compares it.
VARIANTS = {"matching-ext": sorted(DEFAULTS)}


def settings(overrides=None):
    """DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides` ({dotted path: value}).
    Validated; every enumArray is returned as a list in catalog order (CM §0.4: a set, order ignored; a duplicate entry
    is invalid input and raises ValueError, as the settings schema rejects it)."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("matching oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("matching oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k, (allowed, min_len) in _ENUM_ARRAYS.items():
        v = s[k]
        if not isinstance(v, list) or any(x not in allowed for x in v):
            raise ValueError("matching oracle: %s = %r is not a list of %r" % (k, v, allowed))
        if len(v) < min_len:
            raise ValueError("matching oracle: %s needs at least %d value(s)" % (k, min_len))
        if len(set(v)) != len(v):
            raise ValueError("matching oracle: %s = %r has duplicate entries" % (k, v))
        s[k] = [x for x in allowed if x in v]
    return s


def chalit_system(s):
    """astro-core §5.3: houses.chalitSystem, DEFAULT = houses.bhavaSystem."""
    c = s["core.houses.chalitSystem"]
    return s["core.houses.bhavaSystem"] if c == "sameAsBhavaSystem" else c


# ---------------------------------------------------------------------------------------------
# CM §2 the eight kootas
# ---------------------------------------------------------------------------------------------

KOOTAS = ["varna", "vashya", "tara", "yoni", "grahaMaitri", "gana", "bhakoot", "nadi"]
MAX = {"varna": 1, "vashya": 2, "tara": 3, "yoni": 4, "grahaMaitri": 5, "gana": 6, "bhakoot": 7, "nadi": 8}

# CM §2.2 rows = bride class, columns = groom class (order VASHYA_CLASSES)
VASHYA_TABLE = [
    [2, 1, 1, 0, 1],
    [1, 2, 0.5, 0, 1],
    [1, 0.5, 2, 1, 1],
    [0, 0, 1, 2, 0],
    [1, 0, 1, 0, 2],
]

# CM §2.4 symmetric 14 x 14 Yoni table (PyJHora YoniArray, VER-011)
YONIS = ["Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow", "Buffalo", "Tiger", "Deer", "Monkey",
         "Mongoose", "Lion"]
YONI_TABLE = [
    [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 1, 3, 2, 1],
    [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
    [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
    [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
    [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
    [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
    [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
    [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
    [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
    [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
    [1, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
    [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
    [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
    [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
]
# CM §2.4 the seven MC 6.26 great-enemy pairs
YONI_ENEMIES = [("Horse", "Buffalo"), ("Lion", "Elephant"), ("Sheep", "Monkey"), ("Mongoose", "Serpent"),
                ("Deer", "Dog"), ("Cat", "Rat"), ("Tiger", "Cow")]

# CM §2.5 DM grading on the unordered pair of directional relations
MAITRI_POINTS = {frozenset(["F"]): 5, frozenset(["F", "N"]): 4, frozenset(["N"]): 3, frozenset(["F", "E"]): 1,
                 frozenset(["N", "E"]): 0.5, frozenset(["E"]): 0}

GANAS = ["Deva", "Manushya", "Rakshasa"]
# CM §2.6 rows = bride gana, columns = groom gana (order GANAS)
GANA_TABLES = {
    "pitambara": [[6, 5, 1], [6, 6, 0], [0, 0, 6]],
    "daivajnaManohara": [[6, 4, 2], [5, 6, 1], [0, 0, 6]],
    "transposed": [[6, 6, 0], [5, 6, 0], [1, 0, 6]],
}
GANA_RULE = {"pitambara": "KOOTA-GANA-PITAMBARA", "daivajnaManohara": "KOOTA-GANA-DM",
             "transposed": "KOOTA-GANA-TRANSPOSED"}
BHAKOOT_BAD = (2, 12, 5, 9, 6, 8)  # CM §2.7


def varna_points(vb, vg, varna_same="full"):
    """CM §2.1: 1 if the groom's varna ranks higher, 0 if lower; equal: 1 (full) or 0.5 (half)."""
    rb, rg = VARNA_RANK[vb], VARNA_RANK[vg]
    if rg > rb:
        return 1
    if rg < rb:
        return 0
    return 1 if varna_same == "full" else 0.5


def vashya_points(cb, cg):
    """CM §2.2 (rows bride, columns groom)."""
    return VASHYA_TABLE[VASHYA_CLASSES.index(cb)][VASHYA_CLASSES.index(cg)]


def tara_remainders(nb, ng):
    """CM §2.3: (r_bg, r_gb), each in 1..9 (remainder 0 is 9)."""
    c_bg = (ng - nb) % 27 + 1
    c_gb = (nb - ng) % 27 + 1
    return (c_bg - 1) % 9 + 1, (c_gb - 1) % 9 + 1


def tara_points(r_bg, r_gb, direction="both"):
    """CM §2.3: both = 1.5 per good direction (3, 5, 7 bad); brideToGroom (Kashyapa) = 0 if r_bg in {1,3,5,7}, else 3."""
    if direction == "both":
        return (0 if r_bg in (3, 5, 7) else 1.5) + (0 if r_gb in (3, 5, 7) else 1.5)
    return 0 if r_bg in (1, 3, 5, 7) else 3


def yoni_points(yb, yg):
    """CM §2.4 (symmetric)."""
    return YONI_TABLE[YONIS.index(yb)][YONIS.index(yg)]


def maitri(lb, lg):
    """CM §2.5: (points, rel) between the bride's and the groom's Moon-sign lords, naisargika table only."""
    if lb == lg:
        return 5, "same"
    x, y = nat(lb, lg), nat(lg, lb)
    return MAITRI_POINTS[frozenset([x, y])], x + "/" + y


def gana_points(gb, gg, table="pitambara"):
    """CM §2.6 (rows bride, columns groom)."""
    return GANA_TABLES[table][GANAS.index(gb)][GANAS.index(gg)]


def bhakoot_counts(sb, sg):
    """CM §2.7: (c_bg, c_gb), inclusive counts between the two Moon signs."""
    return (sg - sb) % 12 + 1, (sb - sg) % 12 + 1


def bhakoot_points(c_bg):
    return 0 if c_bg in BHAKOOT_BAD else 7


def nadi_points(nb, ng):
    """CM §2.8."""
    return 0 if nb == ng else 8


def _score(name, points, basis, rule_id):
    return {"max": MAX[name], "points": points, "basis": basis, "ruleId": rule_id}


def kootas(b, g, s):
    """CM §2: the eight KootaScores in kuta order; b, g = MoonProfiles (§1), s = settings()."""
    out = {}
    vs = s["matching.ashtakoota.varnaSame"]
    out["varna"] = _score("varna", varna_points(b["varna"], g["varna"], vs), "%s/%s" % (b["varna"], g["varna"]),
                          "KOOTA-VARNA-MC" if vs == "full" else "KOOTA-VARNA-MC-HALF")
    out["vashya"] = _score("vashya", vashya_points(b["vashya"], g["vashya"]), "%s/%s" % (b["vashya"], g["vashya"]),
                           "KOOTA-VASHYA-5CLASS")
    td = s["matching.ashtakoota.taraDirection"]
    r_bg, r_gb = tara_remainders(b["nakshatra"], g["nakshatra"])
    out["tara"] = _score("tara", tara_points(r_bg, r_gb, td), "%d/%d" % (r_bg, r_gb),
                         "KOOTA-TARA-BOTH" if td == "both" else "KOOTA-TARA-BRIDE-TO-GROOM")
    out["yoni"] = _score("yoni", yoni_points(b["yoni"], g["yoni"]), "%s/%s" % (b["yoni"], g["yoni"]), "KOOTA-YONI-14")
    pts, rel = maitri(b["signLord"], g["signLord"])
    out["grahaMaitri"] = _score("grahaMaitri", pts, "%s/%s %s" % (b["signLord"], g["signLord"], rel),
                                "KOOTA-MAITRI-NAISARGIKA")
    gt = s["matching.ashtakoota.ganaTable"]
    out["gana"] = _score("gana", gana_points(b["gana"], g["gana"], gt), "%s/%s" % (b["gana"], g["gana"]), GANA_RULE[gt])
    c_bg, c_gb = bhakoot_counts(b["sign"], g["sign"])
    out["bhakoot"] = _score("bhakoot", bhakoot_points(c_bg), "%d/%d" % (c_bg, c_gb), "KOOTA-BHAKOOT-MC")
    out["nadi"] = _score("nadi", nadi_points(b["nadi"], g["nadi"]), "%s/%s" % (b["nadi"], g["nadi"]), "KOOTA-NADI-MC")
    return out


def total_of(scores):
    """CM §2.9: exact sum in kuta order."""
    t = 0
    for k in KOOTAS:
        t += scores[k]["points"]
    return t


def threshold(total):
    """CM §2.9: the 18/36 convention, closed bound."""
    return {"value": 18, "meets": total >= 18}


# ---------------------------------------------------------------------------------------------
# CM §3 doshas and their exceptions
# ---------------------------------------------------------------------------------------------

def _pairs(lst):
    return [frozenset((SIGNS.index(a), SIGNS.index(b))) for a, b in lst]


# CM §3.2 explicit (unordered) pair lists
MITRA_SHADASHTAKA = _pairs([("Sc", "Ar"), ("Ta", "Li"), ("Cn", "Sg"), ("Pi", "Le"), ("Cp", "Ge"), ("Vi", "Aq")])
SHUBHA_DVIRDVADASHA = _pairs([("Pi", "Ar"), ("Ta", "Ge"), ("Cn", "Le"), ("Vi", "Li"), ("Sc", "Sg"), ("Cp", "Aq")])

# CM §3.2 strong(L, chart) [IMPL]: L's D1 sign is its exaltation sign or one of its own signs
STRONG_SIGNS = {"Su": {4, 0}, "Mo": {3, 1}, "Ma": {0, 7, 9}, "Me": {2, 5}, "Ju": {8, 11, 3}, "Ve": {1, 6, 11},
                "Sa": {9, 10, 6}}


def strong(planet, d1_signs):
    """CM §3.2: `planet` stands in its own or exaltation sign in that partner's D1 (d1_signs = {code: sign})."""
    return d1_signs[planet] in STRONG_SIGNS[planet]


def _listed(catalog, enabled, applies):
    """Every enabled exception in catalog order with its outcome (CM §3)."""
    return [{"ruleId": rid, "source": src, "applies": bool(applies[v])} for v, rid, src in catalog if v in enabled]


def nadi_dosha(b, g, sc, s):
    """CM §3.1."""
    present = b["nadi"] == g["nadi"]
    exc = []
    if present:
        applies = {
            "rashiAikya": b["sign"] == g["sign"] and b["nakshatra"] != g["nakshatra"],
            "nakshatraAikya": b["nakshatra"] == g["nakshatra"] and b["sign"] != g["sign"],
            "padaBheda": b["nakshatra"] == g["nakshatra"] and b["sign"] == g["sign"] and b["pada"] != g["pada"],
        }
        exc = _listed(NADI_EXCEPTIONS, s["matching.doshas.nadiExceptions"], applies)
    return {"ruleId": "DOSHA-NADI", "present": present, "basis": sc["nadi"]["basis"], "exceptions": exc}


def bhakoot_dosha(b, g, sc, s, b_signs, g_signs, strengths=None):
    """CM §3.2. b_signs / g_signs: the partners' D1 signs of Su..Sa (for strong()); strengths: (bride's, groom's)
    strong() of the navamsa lord given directly (one CM §5.2.1 possibility), which then replaces b_signs / g_signs."""
    c_bg, _c_gb = bhakoot_counts(b["sign"], g["sign"])
    present = sc["bhakoot"]["points"] == 0
    exc = []
    if present:
        shuddhi = b["nadi"] != g["nadi"]
        bl, gl, bn, gn = b["signLord"], g["signLord"], b["navamsaLord"], g["navamsaLord"]
        r_bg, r_gb = tara_remainders(b["nakshatra"], g["nakshatra"])
        good_tara = (2, 4, 6, 8, 9)
        pair = frozenset((b["sign"], g["sign"]))
        cond = {
            "ekadhipatya": bl == gl,
            "rashishaMaitri": bl != gl and nat(bl, gl) == "F" and nat(gl, bl) == "F",
            "amsheshaMaitri": lords_friendly(bn, gn),
            "amsheshaBalaMaitri": lords_friendly(bn, gn) and (
                strengths[0] and strengths[1] if strengths is not None else strong(bn, b_signs) and strong(gn, g_signs)),
            "taraShuddhi": r_bg in good_tara and r_gb in good_tara,
            "rashiVashya": sc["vashya"]["points"] == 2,
            "mitraShadashtaka": c_bg in (6, 8) and pair in MITRA_SHADASHTAKA,
            "shubhaDvirdvadasha": c_bg in (2, 12) and pair in SHUBHA_DVIRDVADASHA,
        }
        applies = {k: shuddhi and v for k, v in cond.items()}
        exc = _listed(BHAKOOT_EXCEPTIONS, s["matching.doshas.bhakootExceptions"], applies)
    return {"ruleId": "DOSHA-BHAKOOT", "present": present, "basis": sc["bhakoot"]["basis"], "exceptions": exc}


def gana_dosha(b, g, sc, s):
    """CM §3.3: present iff exactly one partner is Rakshasa (independent of ganaTable)."""
    present = (b["gana"] == "Rakshasa") != (g["gana"] == "Rakshasa")
    exc = []
    if present:
        lf = lords_friendly(b["signLord"], g["signLord"])
        applies = {
            "lordsMaitri": lf and lords_friendly(b["navamsaLord"], g["navamsaLord"]),
            "garga": lf and sc["bhakoot"]["points"] == 7,
            "rashiAikya": b["sign"] == g["sign"] and b["nakshatra"] != g["nakshatra"],
        }
        exc = _listed(GANA_EXCEPTIONS, s["matching.doshas.ganaExceptions"], applies)
    return {"ruleId": "DOSHA-GANA", "present": present, "basis": sc["gana"]["basis"], "exceptions": exc}


# CM §3.4 three-valued (Kleene) logic: True, False, or None for "unknown"
def k_or(x, y):
    if x is True or y is True:
        return True
    if x is False and y is False:
        return False
    return None


def k_and(x, y):
    if x is False or y is False:
        return False
    if x is True and y is True:
        return True
    return None


def kuja_part(k):
    """CM §3.4 part(P): the configured references with inSet True, and those with inSet None followed by "?", in one
    As, Mo, Ve order, comma-joined; "-" when there are neither."""
    out = []
    for r in KUJA_REFERENCES:
        e = k["byReference"].get(r)
        if e is None or e["inSet"] is False:
            continue
        out.append(r if e["inSet"] is True else r + "?")
    return ",".join(out) or "-"


def kuja_dosha(pb, pg):
    """CM §3.4 match-level Kuja. pb, pg = (KujaResult, has(P), cancelled(P)) of the bride and the groom, as
    kuja_assess returns them; cancellations are ignored for `present`, which, like the two rows' `applies`, is
    three-valued (None = undetermined)."""
    (kb, hb, cb), (kg, hg, cg) = pb, pg
    present = k_or(hb, hg)
    basis = "%s/%s" % (kuja_part(kb), kuja_part(kg))
    exc = []
    if present is not False:
        applies = {"KUJA-X-SAMYA": k_and(hb, hg), "KUJA-X-NATAL-CANCELLED": k_and(cb, cg)}
        exc = [{"ruleId": rid, "source": src, "applies": applies[rid]} for rid, src in KUJA_MATCH_EXCEPTIONS]
    return {"ruleId": "DOSHA-KUJA", "present": present, "basis": basis, "exceptions": exc}


# ---------------------------------------------------------------------------------------------
# CM §4 natal Kuja dosha
# ---------------------------------------------------------------------------------------------

HOUSE_SETS = {"lagneVyaye": [1, 4, 7, 8, 12], "dhaneVyaye": [2, 4, 7, 8, 12], "union": [1, 2, 4, 7, 8, 12]}

_S = {n: i for i, n in enumerate(SIGNS)}
# CM §4.4 predicates on (h, s): h = the reference's house, s = Mars's D1 sign
_HOUSE_SIGN = {2: {_S["Ge"], _S["Vi"]}, 4: {_S["Ar"], _S["Sc"]}, 7: {_S["Cn"], _S["Cp"]}, 8: {_S["Sg"], _S["Pi"]},
               12: {_S["Ta"], _S["Li"]}}
_PARIJATA = {1: _S["Ar"], 4: _S["Sc"], 7: _S["Cp"], 8: _S["Cn"], 12: _S["Sg"]}
_PIS_AQ = {7: _S["Pi"], 8: _S["Aq"]}


def kuja_predicate(value, h, s, signs):
    """CM §4.4 predicate of cancellation `value` for one in-set reference; signs = D1 signs of Mo, Me, Ju."""
    if value == "houseSign":
        return s in _HOUSE_SIGN.get(h, ())
    if value == "leoAquarius":
        return s in (_S["Le"], _S["Aq"])
    if value == "ownExalt":
        return s in (_S["Ar"], _S["Sc"], _S["Cp"])
    if value == "yutiJupiterMoon":
        return signs["Ju"] == s or signs["Mo"] == s
    if value == "jupiterMercury":
        return (signs["Ju"] == s or signs["Me"] == s or dignity.graha_aspects("Ju", signs["Ju"], s)
                or dignity.graha_aspects("Me", signs["Me"], s))
    if value == "cancerLeo":
        return s in (_S["Cn"], _S["Le"])
    if value == "parijata":
        return _PARIJATA.get(h) == s
    if value == "pisAqMc":
        return _PIS_AQ.get(h) == s
    raise ValueError("unknown Kuja cancellation %r" % (value,))


def signs_of_arc(lo, hi):
    """CM §4.3 S_P of an arc [lo, hi] (unknown-time UT-8): k mod 12 for every integer k, floor(lo/30) <= k <=
    floor(hi/30); ascending."""
    return sorted({k % 12 for k in range(math.floor(lo / 30), math.floor(hi / 30) + 1)})


def day_signs_of(unknown_time):
    """CM §4.3: {Mo, Ma, Ve, Ju, Me: [signs over the birth day]} from a chart's unknownTime record (the Moon from
    moonSigns, the others from arcs); None when the record is absent."""
    if not unknown_time:
        return None
    out = {"Mo": sorted({a["value"] for a in unknown_time["moonSigns"]})}
    for p in ("Ma", "Ve", "Ju", "Me"):
        a = unknown_time["arcs"][p]
        out[p] = signs_of_arc(a["lo"], a["hi"])
    return out


def _agree(values):
    """True if every value is True, False if every one is False, None otherwise (CM §3.4, §4.5)."""
    values = list(values)
    if all(v is True for v in values):
        return True
    if all(v is False for v in values):
        return False
    return None


def kuja_assess(points, s, time_known=True, bhava=None, day_signs=None):
    """CM §4.5 KujaResult with the CM §3.4 has(P) and cancelled(P): (result, has, cancelled).

    points:    sidereal longitudes {"As", "Mo", "Ma", "Me", "Ju", "Ve"} ("As" may be None when the time is unknown);
    bhava:     chalit bhava numbers {"Mo", "Ma", "Ve": 1..12} (read only for basis chalit with a known time);
    day_signs: with the time unknown, {Mo, Ma, Ve, Ju, Me: [signs over the birth day]} (CM §4.3), None when the
               chart has no unknownTime record;
    s:         settings().

    Written from the definitions of CM §3.4, §4.3 and §4.5: every possibility sigma (one sign per planet from its
    day signs, one house per configured reference) is enumerated literally, with no use of the CM §4.6
    factorisation; only the no-unknownTime case uses the closed form CM §4.6 states."""
    house_set = s["matching.kuja.houseSet"]
    basis = s["matching.kuja.houseBasis"]
    houses = HOUSE_SETS[house_set]
    configured = [r for r in KUJA_REFERENCES if r in s["matching.kuja.references"]]
    enabled = [(v, rid) for v, rid, _d in KUJA_CATALOG if v in s["matching.kuja.cancellations"]]
    if time_known is False:
        if day_signs is None or basis == "chalit":
            unavailable = list(configured)
        else:
            unavailable = [r for r in configured if r == "As"]
    else:
        unavailable = []

    def result(by_ref, held=None):
        """held: the rules (values) that hold in some in-set pair (sigma, h) of some reference (CM §4.5 holds);
        None for the CM §4.6 closed form, where every rule is 'sometimes'."""
        cancellations = []
        for v, rid in enabled:
            refs = [r for r in configured if rid in by_ref[r]["cancelledBy"]]
            if held is None:
                extent = "sometimes"
            else:
                extent = "always" if refs else ("sometimes" if v in held else "never")
            cancellations.append({"ruleId": rid, "source": KUJA_SOURCE[v], "applies": len(refs) > 0,
                                  "references": refs, "holds": extent})
        return {"houseSet": house_set, "houseBasis": basis, "houses": list(houses), "references": configured,
                "unavailable": unavailable, "byReference": by_ref, "cancellations": cancellations}

    if time_known is False and day_signs is None:
        # CM §4.6 closed form (every sign possible, every reference unavailable)
        by_ref = {r: {"houses": list(range(1, 13)), "inSet": None, "cancelledBy": [],
                      "cancelled": None if enabled else False} for r in configured}
        return result(by_ref), None, None

    if time_known is False:
        sets = {p: list(day_signs[p]) for p in ("Mo", "Ma", "Ve", "Ju", "Me")}
    else:
        sets = {p: [sign_of(points[p])] for p in ("Mo", "Ma", "Ve", "Ju", "Me")}
    lagna = sign_of(points["As"]) if time_known is not False else None

    def house_options(r, sig):
        if r in unavailable:
            return range(1, 13)
        if basis == "chalit":  # a known time (with the time unknown every reference is unavailable)
            return [(bhava["Ma"] - (1 if r == "As" else bhava[r])) % 12 + 1]
        ref_sign = lagna if r == "As" else sig[r]
        return [(sig["Ma"] - ref_sign) % 12 + 1]

    pairs = {r: [] for r in configured}  # (sigma signs, h) for every possibility
    has_s, canc_s = [], []
    for mo, ma, ve, ju, me in itertools.product(sets["Mo"], sets["Ma"], sets["Ve"], sets["Ju"], sets["Me"]):
        sig = {"Mo": mo, "Ma": ma, "Ve": ve, "Ju": ju, "Me": me}
        options = [list(house_options(r, sig)) for r in configured]
        for hs in itertools.product(*options):
            h_of = dict(zip(configured, hs))
            for r in configured:
                pairs[r].append((sig, h_of[r]))
            in_set = [r for r in configured if h_of[r] in houses]
            has_s.append(len(in_set) > 0)
            canc_s.append(all(any(kuja_predicate(v, h_of[r], ma, sig) for v, _rid in enabled) for r in in_set))
    by_ref = {}
    for r in configured:
        hs = sorted({h for _sig, h in pairs[r]})
        in_pairs = [(sig, h) for sig, h in pairs[r] if h in houses]
        by_ref[r] = {
            "houses": hs,
            "inSet": _agree(h in houses for h in hs),
            "cancelledBy": [rid for v, rid in enabled
                            if in_pairs and all(kuja_predicate(v, h, sig["Ma"], sig) for sig, h in in_pairs)],
            "cancelled": (_agree(any(kuja_predicate(v, h, sig["Ma"], sig) for v, _rid in enabled)
                                 for sig, h in in_pairs) if in_pairs else False),
        }
    held = {v for v, _rid in enabled
            if any(kuja_predicate(v, h, sig["Ma"], sig) for r in configured for sig, h in pairs[r] if h in houses)}
    return result(by_ref, held), _agree(has_s), _agree(canc_s)


def natal_kuja(points, s, time_known=True, bhava=None, day_signs=None):
    """CM §4.5 KujaResult (see kuja_assess)."""
    return kuja_assess(points, s, time_known, bhava, day_signs)[0]


# ---------------------------------------------------------------------------------------------
# astro-core §5.3 bhava chalit placement (CM §4.2 basis 'chalit')
# ---------------------------------------------------------------------------------------------

def _arc(a, b):
    """astro-core §5.3 arc(a -> b): forward arc from a to b, in [0, 360)."""
    return norm(b - a)


def sripati_madhyas(asc, mc):
    """astro-core §5.3 Sripati madhyas, index 1..12 (index 0 unused)."""
    A, M = asc, mc
    I, D = norm(M + 180), norm(A + 180)
    m = [None] * 13
    d1 = _arc(M, A)
    m[10], m[11], m[12] = M, norm(M + d1 / 3), norm(M + 2 * d1 / 3)
    d2 = _arc(A, I)
    m[1], m[2], m[3] = A, norm(A + d2 / 3), norm(A + 2 * d2 / 3)
    m[4], m[5], m[6] = I, norm(m[11] + 180), norm(m[12] + 180)
    m[7], m[8], m[9] = D, norm(m[2] + 180), norm(m[3] + 180)
    return m


def sripati_sandhis(asc, mc):
    """astro-core §5.3: sandhi[k] = midpoint of madhya[k-1] -> madhya[k] (k-1 cyclic), index 1..12."""
    m = sripati_madhyas(asc, mc)
    out = [None] * 13
    for k in range(1, 13):
        prev = m[12] if k == 1 else m[k - 1]
        out[k] = norm(prev + _arc(prev, m[k]) / 2)
    return out


def bhava_starts(system, jd_ut, lat, lon, asc):
    """Start (sandhi) of bhava k, index 1..12, under `system` (astro-core §5.3); the sidereal mode must be set."""
    if system == "sripati":
        return sripati_sandhis(asc, astro.mc(jd_ut, lat, lon))
    if system == "equalMadhya":
        return [None] + [norm(norm(asc + 30 * (k - 1)) - 15) for k in range(1, 13)]
    hsys = {"placidus": b"P", "porphyry": b"O"}[system]
    astro.check_range(jd_ut)
    cusps, _ascmc = swe.houses_ex(jd_ut, lat, lon, hsys, swe.FLG_SIDEREAL)
    return [None] + [norm(c) for c in cusps[:12]]


def bhava_of(lon, starts):
    """astro-core §5.3 bhavaOf: k with arc(sandhi[k] -> lon) < arc(sandhi[k] -> sandhi[k+1]) (start inclusive)."""
    for k in range(1, 13):
        nxt = starts[1] if k == 12 else starts[k + 1]
        if _arc(starts[k], lon) < _arc(starts[k], nxt):
            return k
    raise ArithmeticError("bhavaOf: %r is in no bhava" % (lon,))


# ---------------------------------------------------------------------------------------------
# CM §5 warnings
# ---------------------------------------------------------------------------------------------

NEAR_ORB_ARCMIN = 10  # CM §5.1 (plan PF E11 app convention; strict)


def _boundaries():
    out = []
    for k in range(12):
        out.append((30.0 * k, "sign+nakshatra" if k % 4 == 0 else "sign"))
    for k in range(27):
        if k % 9:
            out.append((40 * k / 3, "nakshatra"))
    out.append((255.0, "vashyaHalf"))
    out.append((285.0, "vashyaHalf"))
    return out


BOUNDARIES = _boundaries()  # CM §5.1 set B with the kind of each element


def nearest_boundary(lon):
    """CM §5.1: (lam, b*, kind, arcmin) with lam = norm(lon) and arcmin = dist(lam, b*) * 60."""
    lam = norm(lon)
    best = None
    for b, kind in BOUNDARIES:
        a = abs(lam - b)
        dist = min(a, 360 - a)
        if best is None or dist < best[0]:
            best = (dist, b, kind)
    return lam, best[1], best[2], best[0] * 60


_KIND_TEXT = {"sign": "sign boundary", "nakshatra": "nakṣatra boundary",
              "sign+nakshatra": "sign and nakṣatra boundary", "vashyaHalf": "vaśya half-sign boundary"}


def _fmt_boundary(b):
    """CM §5.1: English sign abbreviation, then DD°MM′ (degrees within the sign and minutes both two digits)."""
    minutes = int(round(b * 60))
    s, rest = divmod(minutes, 1800)
    return "%s %02d°%02d′" % (SIGNS[s % 12], rest // 60, rest % 60)


def _arc_text(arcmin):
    """CM §5.1 <A>: arcmin truncated to 0.1′ with one decimal, or "less than 0.1′" below 0.1′."""
    if arcmin < 0.1:
        return "less than 0.1′"
    return "%.1f′" % (math.floor(arcmin * 10) / 10)


def _time_text(arcmin, speed):
    """CM §5.1 <T>: t = arcmin * 24 / v minutes (v = the Moon's speed, deg/day)."""
    if not speed > 0:
        raise ValueError("Moon speed %r is not positive" % (speed,))
    t = arcmin * 24 / speed
    if t < 1:
        return "less than a minute"
    n = int(math.floor(t + 0.5))
    return "about %d minute%s" % (n, "" if n == 1 else "s")


def near_boundary_warning(partner, lon, speed):
    """CM §5.1 MATCH_NEAR_BOUNDARY for one partner (Moon longitude and speed in deg/day), or None."""
    lam, b, kind, arcmin = nearest_boundary(lon)
    if not arcmin < NEAR_ORB_ARCMIN:
        return None
    ahead = norm(b - lam)
    before = 0 < ahead < 180  # the boundary lies ahead of the (direct) Moon; on b* itself the Moon is past it
    msg = ("The %s's Moon is %s %s the %s at %s; a birth time %s %s would put it on the other side, which could change "
           "%s." % (partner, _arc_text(arcmin), "before" if before else "past", _KIND_TEXT[kind], _fmt_boundary(b),
                    _time_text(arcmin, speed), "later" if before else "earlier",
                    "the vaśya score" if kind == "vashyaHalf" else "the kūṭa scores"))
    return {"code": "MATCH_NEAR_BOUNDARY", "severity": "warning", "message": msg, "source": "compatibility §5.1",
            "data": {"partner": partner, "moonLon": lam, "boundaryLon": b, "kind": kind, "arcmin": arcmin}}


def _nakshatra_holds_vashya_half(nak):
    """CM §5.2: does nakṣatra `nak` (span [40·nak/3, 40·(nak+1)/3)) contain a vaśya half point of B (255°, 285°)?
    True for Purvashadha (19, holds 255°) and Shravana (21, holds 285°) only."""
    return any(kind == "vashyaHalf" and 40 * nak / 3 < b < 40 * (nak + 1) / 3 for b, kind in BOUNDARIES)


_KUJA_NAMES = {"Mo": "the Moon", "Ve": "Venus"}


def _kuja_sentence(kuja, n):
    """CM §5.2 second table: the Kuja sentence for natal KujaResult `kuja` (evaluated over the birth day, CM §4.3);
    n = number of Moon signs that day (None when unknownTime is absent). '' for the "otherwise" row."""
    if kuja["houseBasis"] == "chalit":
        return "Kuja doṣa is not assessed: the bhāva calita needs the birth time."
    if n is None:
        return "Kuja doṣa is not assessed: the planets' signs during that day are not known."
    changing = []
    for r in ("Mo", "Ve"):
        e = kuja["byReference"].get(r)
        if r in kuja["references"] and r not in kuja["unavailable"] and e is not None and (
                e["inSet"] is None or (e["inSet"] is True and e["cancelled"] is None)):
            changing.append(r)
    names = " and ".join(_KUJA_NAMES[r] for r in changing)
    if "As" in kuja["unavailable"]:
        if changing:
            return "Kuja doṣa from the Lagna is not assessed, and from %s it may change during that day." % names
        return "Kuja doṣa from the Lagna is not assessed."
    if changing:
        return "Kuja doṣa from %s may change during that day." % names
    return ""


def time_unknown_warning(partner, unknown_time, moon_lon, kuja):
    """CM §5.2 MATCH_TIME_UNKNOWN for a partner whose birth time is unknown; unknown_time = the chart's unknownTime
    ({"moonSigns": [...], "moonNakshatras": [...]}) or None; moon_lon = the Moon at the working moment (read only for
    the message when both counts are 1); kuja = the partner's natal KujaResult (the Kuja sentence)."""
    n = len(unknown_time["moonSigns"]) if unknown_time else None
    m = len(unknown_time["moonNakshatras"]) if unknown_time else None
    if m is None:
        detail = ("the kūṭas use the Moon at the time taken as a working assumption for that day, so the kūṭa scores "
                  "may differ.")
    elif m > 1 or n > 1:
        parts = (["%d nakṣatras" % m] if m > 1 else []) + (["%d signs" % n] if n > 1 else [])
        detail = "the Moon passes through %s during that day, so the kūṭa scores may differ." % " and ".join(parts)
    elif _nakshatra_holds_vashya_half(moon_profile(moon_lon)["nakshatra"]):
        detail = ("the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas and almost "
                  "certainly across its vaśya half point, so the vaśya score and the doṣa exceptions may differ.")
    else:
        detail = ("the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas, so the "
                  "doṣa exceptions may differ.")
    sentence = _kuja_sentence(kuja, n)
    msg = "The %s's birth time is unknown; %s%s" % (partner, detail, " " + sentence if sentence else "")
    return {"code": "MATCH_TIME_UNKNOWN", "severity": "warning", "message": msg, "source": "compatibility §5.2",
            "data": {"partner": partner, "moonSigns": n, "moonNakshatras": m}}


# ---------------------------------------------------------------------------------------------
# CM §7 MatchResult
# ---------------------------------------------------------------------------------------------

def partner_chart(lons, asc=None, bhava=None, time_known=True, unknown_time=None, moon_speed=None):
    """A partner as compute_match reads it: lons = sidereal longitudes of Su..Sa (Mo included), asc = Lagna (None when
    unknown), bhava = chalit bhava numbers {Mo, Ma, Ve} or None, unknown_time = the chart's unknownTime ({"moonSigns":
    [{"value", ...}], "moonNakshatras": [...], "arcs": {P: {"lo", "hi", ...}}}) or None,
    moon_speed = the Moon's sidereal longitude speed in deg/day (CM §5.1; read only when MATCH_NEAR_BOUNDARY fires, which
    is never for an unknown birth time)."""
    return {"lons": dict(lons), "asc": asc, "bhava": bhava, "timeKnown": time_known, "unknownTime": unknown_time,
            "moonSpeed": moon_speed}


def chart_kuja_assess(chart, s):
    """CM §4.5 natal Kuja of a partner_chart with has(P) and cancelled(P) (CM §3.4): (KujaResult, has, cancelled).
    With the time unknown, the day signs come from the chart's unknownTime record (CM §4.3)."""
    pts = {p: chart["lons"][p] for p in ("Mo", "Ma", "Me", "Ju", "Ve")}
    pts["As"] = chart["asc"]
    day = day_signs_of(chart["unknownTime"]) if chart["timeKnown"] is False else None
    return kuja_assess(pts, s, chart["timeKnown"], chart["bhava"], day)


def chart_kuja(chart, s):
    """CM §4 natal Kuja of a partner_chart."""
    return chart_kuja_assess(chart, s)[0]


def compute_match(bride, groom, s=None):
    """CM §7 MatchResult of two partner_charts under settings s (default: settings()). CM §6: the partner_charts'
    facts (longitudes, Lagna, chalit bhavas, unknownTime) are used as given, never recomputed; only the matching.*
    keys of s are read here."""
    s = settings() if s is None else s
    b, g = moon_profile(bride["lons"]["Mo"]), moon_profile(groom["lons"]["Mo"])
    sc = kootas(b, g, s)
    total = total_of(sc)
    ab, ag = chart_kuja_assess(bride, s), chart_kuja_assess(groom, s)
    kb, kg = ab[0], ag[0]
    b_signs = {p: sign_of(bride["lons"][p]) for p in SEVEN}
    g_signs = {p: sign_of(groom["lons"][p]) for p in SEVEN}
    doshas = [nadi_dosha(b, g, sc, s), bhakoot_dosha(b, g, sc, s, b_signs, g_signs), gana_dosha(b, g, sc, s),
              kuja_dosha(ab, ag)]
    det = determinacy(bride, groom, s)
    for k in KOOTAS:
        sc[k]["varies"] = det["kootas"][k]
    for d in doshas[:3]:
        d["varies"] = det["doshas"][d["ruleId"]]
        for x in d["exceptions"]:
            x["varies"] = det["exceptions"].get(x["ruleId"], False)
    profiles = {}
    for partner, chart, prof in (("bride", bride, b), ("groom", groom, g)):
        profiles[partner] = prof if chart["timeKnown"] is not False else dict(prof, open=profile_open(chart))
    warnings = []
    for partner, chart in (("bride", bride), ("groom", groom)):
        if chart["timeKnown"] is False:
            # CM §5.2; and CM §5.1 is for a partner whose birth time is known only (the Moon here is the working
            # moment's, not a birth time that could be minutes later or earlier)
            warnings.append(time_unknown_warning(partner, chart["unknownTime"], chart["lons"]["Mo"],
                                                 kb if partner == "bride" else kg))
            continue
        w = near_boundary_warning(partner, chart["lons"]["Mo"], chart["moonSpeed"])
        if w is not None:
            warnings.append(w)
    return {
        "profiles": profiles,
        "kootas": sc,
        "total": total,
        "totalVaries": det["total"],
        "max": 36,
        "partial": True,  # CM §2.9: constant until VER-011
        "threshold": dict(threshold(total), meetsVaries=det["meets"]),
        "doshas": doshas,
        "kuja": {"bride": kb, "groom": kg},
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------------------------
# CM §5.2.1 what the birth day changes
# ---------------------------------------------------------------------------------------------

def _moon_cell_edges():
    """CM §5.2.1: the pada starts 10*k/3 (multiply first), k = 0..107, and the vashya half points 255 and 285,
    ascending, then 360: the cells [edge_c, edge_c+1)."""
    return sorted([10 * k / 3 for k in range(108)] + [255.0, 285.0]) + [360.0]


MOON_CELL_EDGES = _moon_cell_edges()
# CM §5.2.1: a cell's profile is moon_profile at its midpoint
MOON_CELLS = [moon_profile(norm((MOON_CELL_EDGES[c] + MOON_CELL_EDGES[c + 1]) / 2))
              for c in range(len(MOON_CELL_EDGES) - 1)]
_OPEN_KEYS = ("sign", "nakshatra", "pada", "navamsaSign", "signLord", "navamsaLord", "varna", "vashya", "yoni", "gana",
              "nadi")


def moon_cells_of_arc(lo, hi):
    """CM §5.2.1 (unknown-time UT-7.1(b), a direct arc): the cells c with edge_c + 360n < hi and edge_c+1 + 360n > lo
    for some integer n, ascending."""
    out = set()
    for n in range(math.floor(lo / 360) - 1, math.floor(hi / 360) + 1):
        for c in range(len(MOON_CELLS)):
            if MOON_CELL_EDGES[c] + 360 * n < hi and MOON_CELL_EDGES[c + 1] + 360 * n > lo:
                out.add(c)
    return sorted(out)


def _day_cells(chart):
    """The Moon cells of an unknown-time partner_chart: those its unknownTime Moon arc touches, every cell without
    a record."""
    u = chart["unknownTime"]
    if not u:
        return list(range(len(MOON_CELLS)))
    return moon_cells_of_arc(u["arcs"]["Mo"]["lo"], u["arcs"]["Mo"]["hi"])


def possibilities(chart):
    """CM §5.2.1 possibilities of a partner_chart: [(MoonProfile, strong(navamsa lord))]. Known time: the chart's own.
    Unknown: per touched cell, per value strong() takes with L in the cell's own sign (L = Mo) or in each sign its
    unknownTime arc meets (signs_of_arc; all twelve without a record)."""
    if chart["timeKnown"] is not False:
        p = moon_profile(chart["lons"]["Mo"])
        d1 = {q: sign_of(chart["lons"][q]) for q in SEVEN}
        return [(p, strong(p["navamsaLord"], d1))]
    u = chart["unknownTime"]
    out = []
    for c in _day_cells(chart):
        p = MOON_CELLS[c]
        lord = p["navamsaLord"]
        if lord == "Mo":
            signs = [p["sign"]]
        elif u:
            signs = signs_of_arc(u["arcs"][lord]["lo"], u["arcs"][lord]["hi"])
        else:
            signs = range(12)
        for st in sorted({sg in STRONG_SIGNS[lord] for sg in signs}):
            out.append((p, st))
    return out


def determinacy(bride, groom, s):
    """CM §5.2.1 over every pair (bride possibility, groom possibility): {"kootas": {k: varies}, "total", "meets",
    "doshas": {DOSHA-NADI/-BHAKOOT/-GANA: varies of present}, "exceptions": {ruleId: varies of applies over the
    pairs with its dosha present}}. A value varies when it takes more than one value."""
    seen = {}

    def see(key, value):
        seen.setdefault(key, set()).add(value)
    for pb, sb in possibilities(bride):
        for pg, sg in possibilities(groom):
            sc = kootas(pb, pg, s)
            for k in KOOTAS:
                see(("k", k), sc[k]["points"])
            t = total_of(sc)
            see("total", t)
            see("meets", threshold(t)["meets"])
            for d in (nadi_dosha(pb, pg, sc, s), bhakoot_dosha(pb, pg, sc, s, None, None, (sb, sg)),
                      gana_dosha(pb, pg, sc, s)):
                see(("d", d["ruleId"]), d["present"])
                for x in d["exceptions"]:  # listed only where the dosha is present (CM §3)
                    see(("x", x["ruleId"]), x["applies"])
    many = {key: len(v) > 1 for key, v in seen.items()}
    return {
        "kootas": {k: many[("k", k)] for k in KOOTAS},
        "total": many["total"],
        "meets": many["meets"],
        "doshas": {key[1]: v for key, v in many.items() if key[0] == "d"},
        "exceptions": {key[1]: v for key, v in many.items() if key[0] == "x"},
    }


def profile_open(chart):
    """CM §5.2.1 MoonProfile.open of an unknown-time partner_chart: each field true iff it takes more than one value
    over the partner's own touched cells."""
    cells = [MOON_CELLS[c] for c in _day_cells(chart)]
    return {k: len({p[k] for p in cells}) > 1 for k in _OPEN_KEYS}


# ---------------------------------------------------------------------------------------------
# CM §8 cross-check entry points
# ---------------------------------------------------------------------------------------------

def chart_from_case(case, s):
    """The partner_chart of a dump case under the current case's calc patch (positions via astro.positions; the chalit
    bhavas only under houseBasis 'chalit'). Dump cases always have a known birth time."""
    astro.init()
    _aya, bodies = astro.positions(case)  # sets (and leaves set) the case's sidereal mode
    lons = {p: bodies[p]["lon"] for p in SEVEN}
    asc = bodies["As"]["lon"]
    bhava = None
    if s["matching.kuja.houseBasis"] == "chalit":
        starts = bhava_starts(chalit_system(s), case["jd_ut"], case["lat"], case["lon"], asc)
        bhava = {p: bhava_of(lons[p], starts) for p in ("Mo", "Ma", "Ve")}
    return partner_chart(lons, asc, bhava, moon_speed=bodies["Mo"]["speed"])


def unknown_input_of_case(case):
    """CM §8.2: the unknown-time input of a pair partner with "timeKnown": false. D is the case's UT-12 civil date
    (unknown_time.case_window: the date of floor(jd_ut + 0.5 + o/24)); the place is (lat, lon, alt) on the case's fixed
    offset o. jd_ut is read for nothing else."""
    ymd, _u0, _u1, _noon = unknown_time.case_window(case)
    place = {"lat": case["lat"], "lon": case["lon"], "elevation": float(case.get("alt", 0.0) or 0.0)}
    return {"date": ymd, "place": place, "timeMode": "fixedOffset",
            "fixedOffsetMinutes": float(case["tz_offset_hours"]) * 60, "timeKnown": False}


def unknown_day_of_case(case):
    """CM §8.2 (unknown-time UT-3 … UT-7.1(a)) for a pair partner with "timeKnown": false, under the current case scope:
    (resolve_unknown result, the unknownTime facts compute_match reads: the Moon's signs and nakshatras over the window
    and the arcs of Ma, Ve, Ju, Me (CM §4.3) and of Mo, Su, Sa (CM §5.2.1))."""
    inp = unknown_input_of_case(case)
    su = unknown_time.settings()
    res = unknown_time.resolve_unknown(inp, su)
    U0, U1 = res["U0"], res["U1"]
    pl = inp["place"]
    sky = unknown_time.ChartSky(su, pl["lat"], pl["lon"], pl["elevation"])
    record = {"moonSigns": unknown_time.moon_signs(sky, U0, U1),
              "moonNakshatras": unknown_time.moon_nakshatras(sky, U0, U1),
              "arcs": {p: unknown_time.graha_arc(sky.lon_of(p), sky.speed_of(p), U0, U1) for p in SEVEN}}
    return res, record


def chart_from_unknown_case(case):
    """CM §8.2 partner_chart of a pair partner whose birth time is unknown: the chart at the working moment of
    unknown_input_of_case(case) (astro.positions at that JD UT) with the day's unknownTime facts. The Lagna and the
    bhavas are not read (CM §4.3: unavailable)."""
    res, record = unknown_day_of_case(case)
    astro.init()
    _aya, bodies = astro.positions(dict(case, jd_ut=res["working"]["jd"]))
    lons = {p: bodies[p]["lon"] for p in SEVEN}
    return partner_chart(lons, None, None, False, record, moon_speed=bodies["Mo"]["speed"])


def case_time_known(case):
    """CM §8.2: a pair partner's birth time is known unless the case carries "timeKnown": false (any other value of
    the key is an error)."""
    if "timeKnown" not in case:
        return True
    if case["timeKnown"] is False:
        return False
    raise ValueError("pair case %s: timeKnown must be false or absent (got %r)" % (case.get("id"), case["timeKnown"]))


def matching_ext(case):
    """ARCHITECTURE "Extension registry" entry for "matching-ext" (CM §8.1): {kuja: KujaResult, moon: MoonProfile}."""
    s = settings()
    chart = chart_from_case(case, s)
    return {"kuja": chart_kuja(chart, s), "moon": moon_profile(chart["lons"]["Mo"])}


def _with_patch(case, calc):
    c = dict(case)
    ds = dict(c.get("dump_settings") or {})
    ds["calc"] = calc
    c["dump_settings"] = ds
    return c


def match_ext(pair):
    """CM §8.2: the MatchResult of one pair {id, bride: case, groom: case, calc: CalcSettings patch}. Each partner is
    computed under the pair's calc patch with SE's ΔT fixed to the case's delta_t (restored afterwards): a known birth
    time as dump.py computes a case, "timeKnown": false through the unknown-time path (chart_from_unknown_case). A
    patch leaf this module does not implement raises dump_settings.UnsupportedVariant."""
    calc = pair.get("calc") or {}
    if not isinstance(calc, dict):
        raise ValueError("pair calc must be an object")
    charts = {}
    s = None
    for role in ("bride", "groom"):
        case = _with_patch(pair[role], calc)
        dump_settings.check(case, VARIANTS["matching-ext"])
        dt = case.get("delta_t")
        if not isinstance(dt, float) or not abs(dt) < 1.0:
            raise ValueError("%s case has no valid delta_t (days): %r" % (role, dt))
        swe.set_delta_t_userdef(dt)
        try:
            with dump_settings.case_scope(case):
                s = settings()
                charts[role] = chart_from_case(case, s) if case_time_known(case) else chart_from_unknown_case(case)
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
            astro.init()
    return compute_match(charts["bride"], charts["groom"], s)


def run_pairs(pairs_doc):
    """[{"id", "match"} | {"id", "error"}] for every pair of a match-pairs document."""
    out = []
    for p in pairs_doc["pairs"]:
        try:
            out.append({"id": p["id"], "match": match_ext(p)})
        except Exception as e:  # reported per pair, as dump.py does per case
            out.append({"id": p.get("id"), "error": repr(e)})
    return out


def compare_pair_results(a, b):
    """CM §8.2 comparison: every field exactly, floats (moonLon, boundaryLon, arcmin, profiles.*.lon) at 1e-9, warning
    `message` not compared. Returns oracle/compare.py's Report (compare.compare_match_pairs, the one implementation of
    this rule, which the CM §8.3 gate leg uses too)."""
    compare = _oracle_module("compare")  # oracle/compare.py; float default 1e-9, strings/ints/bools exact
    return compare.compare_match_pairs(a, b)


# ---------------------------------------------------------------------------------------------
# CM §8.3 gate leg: the pair results in the cross-check pipeline (dump.py writes them, compare.py compares them)
# ---------------------------------------------------------------------------------------------

PAIRS_FILE = os.path.join(os.path.dirname(os.path.dirname(_HERE)), "oracle", "variants", "match-pairs.json")


def plain_cases(cases):
    """CM §8.3: the cases of a dump case file, in file order, that are JSON objects with a string id and no
    dump_settings key (a case with a calc patch belongs to another settings profile; a match reads one settings object
    for both partners, CM §6)."""
    return [c for c in cases if isinstance(c, dict) and isinstance(c.get("id"), str) and "dump_settings" not in c]


def random_pairs(cases):
    """CM §8.3 random pairs: with P = plain_cases(cases) and n = |P| >= 2, pair k (k = 0 .. n-1) is
    {id: "XP:" + P[k].id + "+" + P[(k+1) mod n].id, bride: P[k], groom: P[(k+1) mod n], calc: {}}, so every plain case is
    a bride once and a groom once, each a known-time partner (CM §8.2) under the defaults. [] when n < 2."""
    p = plain_cases(cases)
    n = len(p)
    if n < 2:
        return []
    return [{"id": "XP:%s+%s" % (p[k]["id"], p[(k + 1) % n]["id"]), "bride": p[k], "groom": p[(k + 1) % n],
             "calc": {}} for k in range(n)]


def gate_pairs(cases, pairs_file=PAIRS_FILE):
    """CM §8.3: the gate leg of a dump case file: every pair of the CM §8.2 pair file, then random_pairs(cases); empty
    when random_pairs(cases) is (fewer than two plain cases, e.g. a variant batch whose every case carries a patch).
    Pair ids are unique in a leg, because the comparison matches pairs by id: a case id may contain "+", so two
    different pairs can build the same id ("a+b" with "c", and "a" with "b+c", both give "XP:a+b+c"). A leg whose ids
    repeat raises ValueError naming the first repeated id."""
    rnd = random_pairs(cases)
    if not rnd:
        return []
    with open(pairs_file, encoding="utf-8") as f:
        doc = json.load(f)
    leg = list(doc["pairs"]) + rnd
    seen = set()
    for p in leg:
        if p.get("id") in seen:
            raise ValueError("compatibility §8.3: pair id %s occurs more than once in the gate leg" % p.get("id"))
        seen.add(p.get("id"))
    return leg


# ---------------------------------------------------------------------------------------------
# CM §8.2 pair file generator (inputs only; no expected values)
# ---------------------------------------------------------------------------------------------

PAIR_SEED = 1111
POOL_SIZE = 600
# CM §8.2: 100 pairs carry one of these patches (each 5 times); every non-default value of every CM §0.4 key appears
# in at least 5 pairs. Arrays are written out of catalog order in places, so catalog-order output is exercised.
_ALL_CANC = [v for v, _r, _d in KUJA_CATALOG]
_DEF_CANC = [v for v, _r, on in KUJA_CATALOG if on]
PAIR_PATCHES = [
    {"matching": {"kuja": {"houseSet": "dhaneVyaye"}, "ashtakoota": {"varnaSame": "half"}}},
    {"matching": {"kuja": {"houseSet": "union"}, "ashtakoota": {"taraDirection": "brideToGroom"}}},
    {"matching": {"kuja": {"houseBasis": "chalit"}, "ashtakoota": {"ganaTable": "daivajnaManohara"}}},
    {"matching": {"kuja": {"houseBasis": "chalit", "houseSet": "union"}, "ashtakoota": {"ganaTable": "transposed"}}},
    {"matching": {"kuja": {"references": ["As"]}, "doshas": {"nadiExceptions": []}}},
    {"matching": {"kuja": {"references": ["Mo"]}, "doshas": {"bhakootExceptions": []}}},
    {"matching": {"kuja": {"references": ["Ve"]}, "doshas": {"ganaExceptions": []}}},
    {"matching": {"kuja": {"references": ["Mo", "As"], "cancellations": []}}},
    {"matching": {"kuja": {"references": ["Mo", "Ve"], "cancellations": list(reversed(_ALL_CANC))}}},
    {"matching": {"kuja": {"references": ["Ve", "As"], "cancellations": ["cancerLeo"] + _DEF_CANC}}},
    {"matching": {"kuja": {"cancellations": _DEF_CANC + ["parijata"]}}},
    {"matching": {"kuja": {"cancellations": _DEF_CANC + ["pisAqMc"]}}},
    {"matching": {"kuja": {"cancellations": ["pisAqMc", "cancerLeo", "parijata"]}}},
    {"matching": {"doshas": {"nadiExceptions": ["padaBheda"], "bhakootExceptions": ["rashiVashya", "amsheshaBalaMaitri"],
                             "ganaExceptions": ["garga"]}}},
    {"matching": {"doshas": {"nadiExceptions": ["nakshatraAikya", "rashiAikya"],
                             "bhakootExceptions": ["taraShuddhi", "ekadhipatya", "rashishaMaitri", "amsheshaMaitri"],
                             "ganaExceptions": ["rashiAikya", "lordsMaitri"]}}},
    {"matching": {"ashtakoota": {"varnaSame": "half", "taraDirection": "brideToGroom", "ganaTable": "transposed"},
                  "doshas": {"bhakootExceptions": ["shubhaDvirdvadasha", "mitraShadashtaka"]}}},
    {"core": {"houses": {"chalitSystem": "equalMadhya"}}, "matching": {"kuja": {"houseBasis": "chalit"}}},
    {"core": {"houses": {"bhavaSystem": "porphyry"}}, "matching": {"kuja": {"houseBasis": "chalit"}}},
    {"core": {"houses": {"chalitSystem": "placidus"}},
     "matching": {"kuja": {"houseBasis": "chalit", "houseSet": "dhaneVyaye"}}},
    {"matching": {"kuja": {"references": ["As"], "houseSet": "dhaneVyaye", "houseBasis": "chalit",
                           "cancellations": list(_ALL_CANC)}}},
]
PAIR_REPEAT = 5
# oracle/variants/run.py sweep of "matching-ext" (the same file serves run.py: "sections" + "patches")
SWEEP_PATCHES = [
    {"matching": {"kuja": {"houseSet": "dhaneVyaye"}}},
    {"matching": {"kuja": {"houseSet": "union"}}},
    {"matching": {"kuja": {"houseBasis": "chalit"}}},
    {"matching": {"kuja": {"houseBasis": "chalit", "houseSet": "union"}}},
    {"matching": {"kuja": {"references": ["As"]}}},
    {"matching": {"kuja": {"references": ["Ve", "Mo"], "cancellations": []}}},
    {"matching": {"kuja": {"cancellations": list(reversed(_ALL_CANC))}}},
    {"core": {"houses": {"chalitSystem": "equalMadhya"}}, "matching": {"kuja": {"houseBasis": "chalit"}}},
    {"core": {"houses": {"bhavaSystem": "porphyry"}}, "matching": {"kuja": {"houseBasis": "chalit"}}},
    {"core": {"houses": {"chalitSystem": "placidus"}}, "matching": {"kuja": {"houseBasis": "chalit"}}},
    {"matching": {"ashtakoota": {"varnaSame": "half", "taraDirection": "brideToGroom", "ganaTable": "transposed"},
                  "doshas": {"nadiExceptions": [], "bhakootExceptions": [], "ganaExceptions": []}}},
]

# CM §8.2 property quotas (the minimum, and the number drawn for that property)
PAIR_PROPERTIES = [("sameNadi", 10), ("bhakoot2/12", 10), ("bhakoot5/9", 10), ("bhakoot6/8", 10), ("ganaDosha", 10),
                   ("sameSignOtherNakshatra", 5), ("sameNakshatra", 5)]
MOON_PROPERTIES = [("SgBefore15", 5), ("SgFrom15", 5), ("CpBefore15", 5), ("CpFrom15", 5), ("nearBoundary", 3)]
_DRAW_MARGIN = 2
# Dosha exceptions that random pairs rarely meet: (rule ID, cheap pair_property prefilter), each drawn RARE_QUOTA (+
# margin) times from the pairs on which it applies under the defaults (selection only; no expected value is stored)
RARE_EXCEPTIONS = [("NADI-X-NAKSHATRA-AIKYA", "sameNakshatra"), ("NADI-X-PADA-BHEDA", "sameNakshatra"),
                   ("BHAKOOT-X-EKADHIPATYA", "bhakootDosha"), ("BHAKOOT-X-AMSHESHA-BALA-MAITRI", "bhakootDosha"),
                   ("GANA-X-RASHI-AIKYA", "sameSignOtherNakshatra")]
RARE_QUOTA = 3


def pair_property(name, b, g):
    """Does the (bride, groom) pair of MoonProfiles have CM §8.2 property `name`?"""
    c_bg, _ = bhakoot_counts(b["sign"], g["sign"])
    if name == "sameNadi":
        return b["nadi"] == g["nadi"]
    if name == "bhakoot2/12":
        return c_bg in (2, 12)
    if name == "bhakoot5/9":
        return c_bg in (5, 9)
    if name == "bhakoot6/8":
        return c_bg in (6, 8)
    if name == "ganaDosha":
        return (b["gana"] == "Rakshasa") != (g["gana"] == "Rakshasa")
    if name == "sameSignOtherNakshatra":
        return b["sign"] == g["sign"] and b["nakshatra"] != g["nakshatra"]
    if name == "sameNakshatra":
        return b["nakshatra"] == g["nakshatra"]
    if name == "bhakootDosha":
        return c_bg in BHAKOOT_BAD
    raise ValueError(name)


def moon_property(name, p):
    """CM §8.2 per-Moon properties (Sg / Cp on each side of 15 degrees; within 10' of a CM §5.1 boundary)."""
    d = astro.deg_in_sign(norm(p["lon"]))
    if name == "SgBefore15":
        return p["sign"] == 8 and d < 15
    if name == "SgFrom15":
        return p["sign"] == 8 and d >= 15
    if name == "CpBefore15":
        return p["sign"] == 9 and d < 15
    if name == "CpFrom15":
        return p["sign"] == 9 and d >= 15
    if name == "nearBoundary":
        return nearest_boundary(p["lon"])[3] < NEAR_ORB_ARCMIN
    raise ValueError(name)


def pool_profiles(pool):
    """Default-settings (MoonProfile, D1 signs of Su..Sa) of every pool case (selection only; ΔT fixed as in
    dump.py)."""
    out = []
    for c in pool:
        swe.set_delta_t_userdef(c["delta_t"])
        try:
            astro.init()
            _aya, bodies = astro.positions(c)
            out.append((moon_profile(bodies["Mo"]["lon"]), {p: sign_of(bodies[p]["lon"]) for p in SEVEN}))
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
            astro.init()
    return out


def exception_applies(rule_id, b, g, b_signs, g_signs, s):
    """Does dosha exception `rule_id` (CM §3.1-§3.3) apply to the pair under settings s? (selection only)"""
    sc = kootas(b, g, s)
    for d in (nadi_dosha(b, g, sc, s), bhakoot_dosha(b, g, sc, s, b_signs, g_signs), gana_dosha(b, g, sc, s)):
        for e in d["exceptions"]:
            if e["ruleId"] == rule_id:
                return e["applies"]
    return False


def select_pairs(pool, charts, seed=PAIR_SEED):
    """Deterministic CM §8.2 selection over pool_profiles() `charts`: draw each property quota (plus a margin) from the
    qualifying ordered pairs, then pairs on which each rarely met dosha exception applies under the defaults (so the
    pair cross-check exercises every exception), then Moons of each per-Moon class paired with random partners, then
    random pairs up to 200; shuffle; the first 100 get {} and the rest the PAIR_PATCHES (each PAIR_REPEAT times).
    Returns the "pairs" list."""
    rng = random.Random(seed)
    n = len(pool)
    profiles = [c[0] for c in charts]
    chosen, seen = [], set()

    def add(i, j):
        if i == j or frozenset((i, j)) in seen:
            return False
        seen.add(frozenset((i, j)))
        chosen.append((i, j))
        return True

    def draw(pred, quota):
        cand = [(i, j) for i in range(n) for j in range(n) if i != j and pred(i, j)]
        rng.shuffle(cand)
        got = sum(1 for i, j in chosen if pred(i, j))
        for i, j in cand:
            if got >= quota + _DRAW_MARGIN:
                break
            if add(i, j):
                got += 1

    for name, quota in PAIR_PROPERTIES:
        draw(lambda i, j, name=name: pair_property(name, profiles[i], profiles[j]), quota)
    s0 = settings()
    for rule_id, prefilter in RARE_EXCEPTIONS:
        draw(lambda i, j, rule_id=rule_id, prefilter=prefilter: pair_property(prefilter, profiles[i], profiles[j])
             and exception_applies(rule_id, profiles[i], profiles[j], charts[i][1], charts[j][1], s0), RARE_QUOTA)
    for name, quota in MOON_PROPERTIES:
        idx = [i for i in range(n) if moon_property(name, profiles[i])]
        rng.shuffle(idx)
        got = sum((moon_property(name, profiles[i]) + moon_property(name, profiles[j])) for i, j in chosen)
        for i in idx:
            if got >= quota + _DRAW_MARGIN:
                break
            j = rng.randrange(n)
            if add(i, j) if rng.random() < 0.5 else add(j, i):
                got += 1
    n_pairs = 100 + len(PAIR_PATCHES) * PAIR_REPEAT
    if len(chosen) > n_pairs:
        raise ValueError("the property quotas need %d pairs (> %d)" % (len(chosen), n_pairs))
    while len(chosen) < n_pairs:
        add(rng.randrange(n), rng.randrange(n))
    rng.shuffle(chosen)
    patches = [{}] * 100 + [p for p in PAIR_PATCHES for _ in range(PAIR_REPEAT)]
    pairs = []
    for k, ((i, j), calc) in enumerate(zip(chosen, patches)):
        pairs.append({"id": "MP-%03d" % (k + 1), "bride": pool[i], "groom": pool[j], "calc": json.loads(json.dumps(calc))})
    return pairs


# CM §8.2 MP-201 … MP-224: unknown birth times. A fixed plan of (bride, groom, calc) rows; a side is "k" (a known-time
# pool case), "u:<class>" (a pool case with "timeKnown": false whose day, under the defaults, is of that
# unknown_day_class) or "u:@<name>" (a NAMED_DAYS case with "timeKnown": false).
UNKNOWN_PAIR_SEED = 2222
DELHI = {"lat": 28.61, "lon": 77.21, "alt": 0.0, "tz_offset_hours": 5.5}
NAMED_DAYS = {"D1992-01-08-Delhi": (1992, 1, 8), "D1992-01-01-Delhi": (1992, 1, 1)}  # E11-KUJA-DAY-01, -02 (CM §12)
_MO_VE = {"matching": {"kuja": {"references": ["Mo", "Ve"]}}}
_AS_ONLY = {"matching": {"kuja": {"references": ["As"]}}}
_CHALIT = {"matching": {"kuja": {"houseBasis": "chalit"}}}
UNKNOWN_PAIR_PLAN = [
    ("u:@D1992-01-08-Delhi", "k", {}),
    ("u:@D1992-01-01-Delhi", "k", _MO_VE),
    ("k", "u:@D1992-01-01-Delhi", {}),
    ("u:@D1992-01-08-Delhi", "u:moonChange", _MO_VE),
    ("u:moonChange", "k", {}),
    ("k", "u:moonChange", {}),
    ("u:moonChange", "k", _MO_VE),
    ("u:moonChange", "u:any", {"matching": {"kuja": {"references": ["Mo"]}}}),
    ("u:moonChange", "k", {"matching": {"kuja": {"cancellations": []}}}),
    ("u:marsChange", "k", {}),
    ("k", "u:marsChange", _MO_VE),
    ("u:marsLeAq", "k", {}),
    ("k", "u:marsLeAq", _CHALIT),
    ("u:marsLeAq", "u:any", _AS_ONLY),
    ("u:any", "k", _CHALIT),
    ("k", "u:any", {"matching": {"kuja": {"houseBasis": "chalit", "houseSet": "union"}}}),
    ("u:any", "u:any", _CHALIT),
    ("u:any", "k", _AS_ONLY),
    ("k", "u:any", _AS_ONLY),
    ("u:any", "k", {"matching": {"kuja": {"houseSet": "dhaneVyaye", "cancellations": list(_ALL_CANC)}}}),
    ("u:moonChange", "u:marsLeAq",
     {"matching": {"kuja": {"references": ["Mo", "Ve"], "cancellations": ["houseSign", "parijata", "pisAqMc"]}}}),
    ("u:any", "k", {"core": {"houses": {"chalitSystem": "equalMadhya"}}, "matching": {"kuja": {"houseBasis": "chalit"}}}),
    ("k", "u:moonChange", {"matching": {"doshas": {"bhakootExceptions": []}}}),
    ("u:any", "k", {}),
]
UNKNOWN_DAY_CLASSES = ("moonChange", "marsChange", "marsLeAq", "any")


def unknown_day_class(record, name):
    """CM §8.2 day classes of an unknown-time partner (selection only): the Moon or Mars changes sign during the day,
    or Mars stays in Leo or Aquarius all day; "any" holds always."""
    mars = signs_of_arc(record["arcs"]["Ma"]["lo"], record["arcs"]["Ma"]["hi"])
    if name == "moonChange":
        return len(record["moonSigns"]) > 1
    if name == "marsChange":
        return len(mars) > 1
    if name == "marsLeAq":
        return set(mars) <= {4, 10}
    if name == "any":
        return True
    raise ValueError(name)


def named_day_cases(delta_t_of):
    """The NAMED_DAYS cases (CM §8.2): Delhi on a fixed +5:30 clock, the case instant 12:00 IST (only its civil date is
    read), ΔT from delta_t_of (the app's SE ΔT, as gen_cases gives the pool)."""
    out = {}
    names = list(NAMED_DAYS)
    jds = [swe.julday(y, m_, d, 12.0 - DELHI["tz_offset_hours"], swe.GREG_CAL) for y, m_, d in NAMED_DAYS.values()]
    for name, jd, dt in zip(names, jds, delta_t_of(jds)):
        out[name] = dict({"id": name, "jd_ut": jd}, **DELHI, delta_t=dt)
    return out


def pool_day_records(pool):
    """The unknownTime facts of every pool case as an unknown-time partner under the defaults (selection only; ΔT fixed
    as in dump.py)."""
    out = []
    for c in pool:
        swe.set_delta_t_userdef(c["delta_t"])
        try:
            with dump_settings.case_scope(c):
                out.append(unknown_day_of_case(c)[1])
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
            astro.init()
    return out


def select_unknown_pairs(pool, records, named, first_id):
    """Deterministic CM §8.2 MP-201 …: UNKNOWN_PAIR_PLAN filled from the pool (each pool case used once), ids from
    first_id. An unknown-time side gets "timeKnown": false."""
    rng = random.Random(UNKNOWN_PAIR_SEED)
    order = list(range(len(pool)))
    rng.shuffle(order)
    used = set()

    def take(side):
        if side.startswith("u:@"):
            return dict(named[side[3:]], timeKnown=False)
        cls = side[2:] if side.startswith("u:") else None
        for i in order:
            if i not in used and (cls is None or unknown_day_class(records[i], cls)):
                used.add(i)
                c = dict(pool[i])
                if cls is not None:
                    c["timeKnown"] = False
                return c
        raise ValueError("no pool case left for %s" % side)

    pairs = []
    for k, (b, g, calc) in enumerate(UNKNOWN_PAIR_PLAN):
        pairs.append({"id": "MP-%03d" % (first_id + k), "bride": take(b), "groom": take(g),
                      "calc": json.loads(json.dumps(calc))})
    return pairs


PAIRS_COMMENT = (
    "CM §8.2 pair cases for package E11 (docs/spec/compatibility.md). Inputs only: no expected values. Pool: "
    "oracle/gen_cases.py generate(%d, seed=%d) (random and boundary edge cases, sweph ΔT); MP-001 … MP-200 chosen "
    "deterministically by `python -I oracle/tools/match_pairs.py gen-pairs` (seed below) from Moon properties computed by the "
    "oracle (selection by property is allowed by CM §8.2; nothing here was computed by the TypeScript engine). 'calc' "
    "is a CalcSettings patch applied to both partners and the match ({} = defaults; 100 of the first 200 pairs). "
    "MP-201 … MP-%03d have one or both partners with \"timeKnown\": false (an unknown birth time on the case's civil "
    "date): a fixed plan (matching.UNKNOWN_PAIR_PLAN, seed %d) filled from the same pool by the oracle's day facts "
    "under the defaults (the Moon or Mars changing sign, Mars in Leo or Aquarius), plus the Delhi days of "
    "E11-KUJA-DAY-01/-02. The same file is an oracle/variants/run.py variant file: 'sections' + 'patches' sweep the "
    "matching-ext dump section.")


def pairs_document(pool, seed=PAIR_SEED, delta_t_of=None):
    """The CM §8.2 pair file. delta_t_of(jds) -> ΔT days (gen_cases.sweph_delta_t) is needed for the NAMED_DAYS."""
    charts = pool_profiles(pool)
    pairs = select_pairs(pool, charts, seed)
    named = named_day_cases(delta_t_of)
    pairs += select_unknown_pairs(pool, pool_day_records(pool), named, len(pairs) + 1)
    return {
        "$comment": PAIRS_COMMENT % (len(pool), seed, len(pairs), UNKNOWN_PAIR_SEED),
        "schemaVersion": 1,
        "seed": seed,
        "sections": ["matching-ext"],
        "patches": SWEEP_PATCHES,
        "pairs": pairs,
    }
