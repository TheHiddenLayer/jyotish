"""Independent oracle: divisional charts (vargas), default (Parashari) methods; the varga dignity record (V §1.5),
Varga Vishwa and Vimshopaka (V §7) and the good-varga / amsa-group test (V §8).

Written only from docs/spec/vargas.md (cited as V §x), with the dignity tables and relationships of
docs/spec/jaimini-misc.md (JM §x) from dignity.py. Sign index s: 0 = Aries .. 11 = Pisces. Never written from, or
checked against, the TypeScript engine.
"""

import math

import dignity as dg

# Vargas emitted in the cross-check dump (task list; V §2 Shodashavarga + V §4 D5, D6, D8, D11).
DUMP_VARGAS = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12",
               "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60"]

ABBR = "Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi".split()


# ---------------------------------------------------------------------------------------------
# V §1.2 input normalisation and V §1.3 part index (identical float64 expressions mandated)
# ---------------------------------------------------------------------------------------------


def split_longitude(lon):
    """V §1.2 splitLongitude: (s in 0..11, d in [0,30))."""
    x = math.fmod(lon, 360.0)
    if x < 0:
        x = x + 360.0
    if x >= 360.0:
        x = x - 360.0
    x = x + 0.0
    s = int(math.floor(x / 30.0))
    d = x - 30.0 * s
    if d < 0:  # defensive guard (V §1.2)
        s, d = s - 1, d + 30.0
    if d >= 30.0:
        s, d = s + 1, d - 30.0
    return s % 12, d


def part_index(d, n):
    """V §1.3 partIndex: floor((d*N)/30), clamped to 0..N-1. Boundary -> later part."""
    p = int(math.floor((d * n) / 30.0))
    if p > n - 1:
        p = n - 1
    if p < 0:
        p = 0
    return p


def _odd(s):
    """V §1.1: odd sign <=> s % 2 == 0."""
    return s % 2 == 0


def _modality(s):
    """V §1.1: 0 movable, 1 fixed, 2 dual."""
    return s % 3


# ---------------------------------------------------------------------------------------------
# V §2 per-varga start-sign rules ("part p goes to (start + p) mod 12")
# ---------------------------------------------------------------------------------------------


def _start_by_modality(s, movable, fixed, dual):
    return (movable, fixed, dual)[_modality(s)]


# V §2.1 D30 table: (upper bound exclusive, D30 sign, lord)
_D30_ODD = [(5.0, 0, "Ma"), (10.0, 10, "Sa"), (18.0, 8, "Ju"), (25.0, 2, "Me"), (30.0, 6, "Ve")]
_D30_EVEN = [(5.0, 1, "Ve"), (12.0, 5, "Me"), (20.0, 11, "Ju"), (25.0, 9, "Sa"), (30.0, 7, "Ma")]


def d30(s, d):
    """V §2.1: unequal Trimsamsa; strict '<' so a boundary goes to the next segment.

    Returns (sign, lord).
    """
    table = _D30_ODD if _odd(s) else _D30_EVEN
    for hi, sign, lord in table:
        if d < hi:
            return sign, lord
    return table[-1][1], table[-1][2]  # unreachable for d < 30


# V §4 D5 Panchamsa signs by part
_D5_ODD = [0, 10, 8, 2, 6]
_D5_EVEN = [1, 5, 11, 9, 7]


def varga_sign(lon, key):
    """Varga sign index of a sidereal longitude under the DEFAULT method (V §2 table, V §4).

    D2 parashara (Le/Cn), D3 parashara, D60 countFrom = sign (V §3.6 default),
    D108 d9ThenD12, D144 d12ThenD12, D150 ownSignForward (V §4 defaults).
    """
    s, d = split_longitude(lon)
    if key == "D1":  # V §2: the sign itself
        return s
    if key == "D30":  # V §2.1
        return d30(s, d)[0]
    n = int(key[1:])
    p = part_index(d, n)
    if key == "D2":  # V §2: Sun's hora (odd 1st half / even 2nd half) -> Le, else Cn
        sun_hora = (p == 0) == _odd(s)
        return 4 if sun_hora else 3
    if key == "D3":  # V §2: 1st, 5th, 9th from the sign
        return (s + 4 * p) % 12
    if key == "D4":  # V §2: 1st, 4th, 7th, 10th from the sign
        return (s + 3 * p) % 12
    if key == "D5":  # V §4
        return (_D5_ODD if _odd(s) else _D5_EVEN)[p]
    if key == "D6":  # V §4: odd from Ar, even from Li
        start = 0 if _odd(s) else 6
    elif key == "D7":  # V §2: odd from the sign, even from the 7th
        start = s if _odd(s) else s + 6
    elif key == "D8":  # V §4: movable Ar, fixed Sg, dual Le
        start = _start_by_modality(s, 0, 8, 4)
    elif key == "D9":  # V §2: movable from sign, fixed from 9th, dual from 5th
        start = _start_by_modality(s, s, s + 8, s + 4)
    elif key == "D10":  # V §2: odd from the sign, even from the 9th
        start = s if _odd(s) else s + 8
    elif key == "D11":  # V §4: start = (12 - s) mod 12
        start = (12 - s) % 12
    elif key == "D12":  # V §2: from the sign itself
        start = s
    elif key == "D16":  # V §2: movable Ar, fixed Le, dual Sg
        start = _start_by_modality(s, 0, 4, 8)
    elif key == "D20":  # V §2: movable Ar, fixed Sg, dual Le
        start = _start_by_modality(s, 0, 8, 4)
    elif key == "D24":  # V §2: odd from Le, even from Cn
        start = 4 if _odd(s) else 3
    elif key == "D27":  # V §2: fire Ar, earth Cn, air Li, water Cp
        start = (0, 3, 6, 9)[s % 4]
    elif key == "D40":  # V §2: odd from Ar, even from Li
        start = 0 if _odd(s) else 6
    elif key == "D45":  # V §2: movable Ar, fixed Le, dual Sg
        start = _start_by_modality(s, 0, 4, 8)
    elif key == "D60":  # V §2 / §3.6 default: count from the sign itself
        start = s
    elif key == "D81":  # V §4: (9s + p) mod 12
        start = 9 * s
    elif key == "D108":  # V §4 default d9ThenD12
        return (9 * s + p // 12 + p % 12) % 12
    elif key == "D144":  # V §4 default d12ThenD12
        return (s + p // 12 + p % 12) % 12
    elif key == "D150":  # V §4 default ownSignForward
        start = s
    else:
        raise ValueError("unknown varga " + key)
    return (start + p) % 12


def d30_lord(lon):
    """V §2.1: lord of the D30 segment."""
    s, d = split_longitude(lon)
    return d30(s, d)[1]


def is_vargottama(lon):
    """V §6: D9 sign == D1 sign."""
    return varga_sign(lon, "D9") == varga_sign(lon, "D1")


def vargas_for(points, keys=DUMP_VARGAS):
    """Dump sub-object: { "D1": {code: sign_index, ...}, ... } for a {code: lon} mapping."""
    return {k: {c: varga_sign(lon, k) for c, lon in points.items()} for k in keys}


# ---------------------------------------------------------------------------------------------
# V §1.5 varga dignity (`VargaPosition.dignity`)
# ---------------------------------------------------------------------------------------------
# V §1.5.5: the 16 Shodashavarga keys, in dump order
SHODASHAVARGA = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45",
                 "D60"]
NODES = ("Ra", "Ke")


def d1_partition(p, natal_lon, exaltation_scope="bphsSplit"):
    """V §1.5.1 `partition` (D1, seven grahas): the JM §2.4 label at the natal longitude if it is exalted, moolatrikona
    or own ('exalted' | 'moolatrikona' | 'own'), else None. JM §2.4 checks these three first, so no relationship or
    other graha's sign is needed."""
    s, d = split_longitude(natal_lon)
    if dg.in_exaltation(p, s, d, exaltation_scope):
        return "exalted"
    mt_sign, lo, hi = dg.MT[p]
    if s == mt_sign and lo <= d < hi:
        return "moolatrikona"
    if s in dg.OWN[p]:
        return "own"
    return None


def sign_flags(p, s, node_scheme="bphs47"):
    """V §1.5.1 sign-level booleans (inExaltSign, inDebilSign, inMtSign, inOwnSign) of p in sign s; all false for a
    node under nodeScheme 'none'."""
    signs = dg.dignity_signs(p, node_scheme)
    if signs is None:
        return False, False, False, False
    ex, db, mt, own = signs
    return s == ex, s == db, s == mt, s in own


def varga_dignity(p, s, d1, settings=None, natal_lon=None):
    """V §1.5.1-§1.5.2 vargaDignity(p, s, d1, settings, natalLon?).

    p: a graha (Su..Ke); s: its sign in this varga (0..11); d1: {graha: D1 sign} (only d1[p] and d1[lord] are read,
    and only for the seven grahas with lord != p); settings: dignity.graha_settings overrides (nodeScheme,
    relationshipMode, exaltationScope); natal_lon: pass it ONLY when the varga is D1 (it is read for `partition` and
    must lie in sign s). Returns the record in V §1.5.5 field order.
    """
    st = dg.graha_settings(settings)
    in_ex, in_db, in_mt, in_own = sign_flags(p, s, st["jaimini.dignity.nodeScheme"])
    lord = dg.LORD[s]  # single Parashari lord (Sc -> Ma, Aq -> Sa); never a node
    if p in NODES or lord == p:
        nat = tat = cmp_ = None
    else:
        nat = dg.NAT[p][lord]
        tat = dg.tatkalika_key(d1[p], d1[lord])  # always the D1 signs (V §1.5.3)
        cmp_ = dg.COMPOUND[(nat, tat)]
    partition = None
    if natal_lon is not None and p not in NODES:
        if split_longitude(natal_lon)[0] != s:
            raise ValueError("natal_lon %r is not in sign %d (natal_lon is for D1 only)" % (natal_lon, s))
        partition = d1_partition(p, natal_lon, st["jaimini.dignity.exaltationScope"])
    # V §1.5.2 display
    if partition is not None:
        display = partition
    elif in_db:
        display = "debilitated"
    elif in_ex:
        display = "exalted"
    elif in_mt:
        display = "moolatrikona"
    elif in_own:
        display = "own"
    elif p in NODES:
        display = "none"
    elif st["jaimini.dignity.relationshipMode"] == "naisargika":
        display = nat
    else:
        display = cmp_
    return {"sign": s, "lord": lord, "inExaltSign": in_ex, "inDebilSign": in_db, "inMtSign": in_mt,
            "inOwnSign": in_own, "naisargika": nat, "tatkalika": tat, "compound": cmp_, "partition": partition,
            "display": display}


def varga_dignity_table(lons, settings=None, keys=SHODASHAVARGA):
    """V §1.5.5 `vargaDignity`: {graha Su..Ke: {varga: record}} for natal sidereal longitudes `lons` (all nine)."""
    d1 = {p: split_longitude(lons[p])[0] for p in dg.SEVEN}
    out = {}
    for p in dg.NINE:
        out[p] = {}
        for v in keys:
            sv = varga_sign(lons[p], v)
            out[p][v] = varga_dignity(p, sv, d1, settings, lons[p] if v == "D1" else None)
    return out


# ---------------------------------------------------------------------------------------------
# V §7 Vimshopaka (weights §7.1, Varga Vishwa §7.2 restated on the record, formula §7.3)
# ---------------------------------------------------------------------------------------------
VIMSHOPAKA_WEIGHTS = {
    "shadvarga": {"D1": 6, "D2": 2, "D3": 4, "D9": 5, "D12": 2, "D30": 1},
    "saptavarga": {  # vargas.vimshopaka.saptavargaWeights (DEFAULT santhanamTable)
        "santhanamTable": {"D1": 5, "D2": 2, "D3": 3, "D7": 1, "D9": 2.5, "D12": 4.5, "D30": 2},
        "chapter6Order": {"D1": 5, "D2": 2, "D3": 3, "D7": 2.5, "D9": 4.5, "D12": 2, "D30": 1},
    },
    "dasavarga": {"D1": 3, "D2": 1.5, "D3": 1.5, "D7": 1.5, "D9": 1.5, "D10": 1.5, "D12": 1.5, "D16": 1.5,
                  "D30": 1.5, "D60": 5},
    "shodasavarga": {"D1": 3.5, "D2": 1, "D3": 1, "D4": 0.5, "D7": 0.5, "D9": 3, "D10": 0.5, "D12": 0.5,
                     "D16": 2, "D20": 0.5, "D24": 0.5, "D27": 0.5, "D30": 1, "D40": 0.5, "D45": 0.5, "D60": 4},
}
VISHWA = {"greatFriend": 18, "friend": 15, "neutral": 10, "enemy": 7, "greatEnemy": 5}  # V §7.2, BPHS 7.21-25
HORA_EFFECTIVE = {"Su": ("Su",), "Ma": ("Su",), "Ju": ("Su",), "Mo": ("Mo",), "Ve": ("Mo",), "Sa": ("Mo",),
                  "Me": ("Su", "Mo")}  # BPHS 7.13-16 (V §7.2 horaSpecial, UNVERIFIED option)


def scheme_weights(scheme, saptavarga_weights="santhanamTable"):
    """V §7.1 {varga: weight} of a scheme (shadvarga | saptavarga | dasavarga | shodasavarga)."""
    w = VIMSHOPAKA_WEIGHTS[scheme]
    return w[saptavarga_weights] if scheme == "saptavarga" else w


def hora_lord(lon):
    """V §7.2: 'Su' for part 0 of an odd sign or part 1 of an even sign, else 'Mo'."""
    s, d = split_longitude(lon)
    return "Su" if (part_index(d, 2) == 0) == _odd(s) else "Mo"


def vishwa(p, rec, varga, lon=None, dignity_mode="ownOrRelationship", hora_special=False):
    """V §7.2 vishwa(p, v) from the varga record `rec` (varga_dignity). dignity_mode: ownOrRelationship (DEFAULT) |
    exaltMtOwnFull; hora_special (DEFAULT false) needs the natal `lon`. Always uses `compound`, whatever
    relationshipMode (that setting changes only the displayed label)."""
    if p in dg.SEVEN and hora_special and varga == "D2" and hora_lord(lon) in HORA_EFFECTIVE[p]:
        return 20
    if dignity_mode == "exaltMtOwnFull":
        if rec["inExaltSign"] or rec["inMtSign"] or rec["inOwnSign"]:
            return 20
        if rec["inDebilSign"]:
            return 0
    elif dignity_mode != "ownOrRelationship":
        raise ValueError("unknown dignityMode %r" % (dignity_mode,))
    if rec["inOwnSign"]:
        return 20
    if p in NODES:  # includeNodes only (V §7.2 [IMPL])
        return 10
    return VISHWA[rec["compound"]]


def vimshopaka_from_vishwa(vishwas, scheme, saptavarga_weights="santhanamTable"):
    """V §7.3: sum over the scheme's vargas of weight * vishwa / 20; vishwas = {varga: vishwa}."""
    w = scheme_weights(scheme, saptavarga_weights)
    return sum(w[v] * vishwas[v] / 20.0 for v in w)


def vimshopaka(p, lons, scheme, settings=None, saptavarga_weights="santhanamTable",
               dignity_mode="ownOrRelationship", hora_special=False):
    """V §7.3 Vimshopaka of graha p from natal longitudes `lons` (the seven grahas, plus p): (total, {varga: part})."""
    d1 = {q: split_longitude(lons[q])[0] for q in dg.SEVEN if q in lons}
    parts = {}
    for v, w in scheme_weights(scheme, saptavarga_weights).items():
        rec = varga_dignity(p, varga_sign(lons[p], v), d1, settings, lons[p] if v == "D1" else None)
        parts[v] = w * vishwa(p, rec, v, lons[p], dignity_mode, hora_special) / 20.0
    return sum(parts.values()), parts


def vimshopaka_grade(score, grading="bphs4"):
    """V §7.3 grading (display only), on the score rounded to 1e-9 (the §7.3 tolerance). bphs4 (BPHS 7.26-27, the app
    convention <5, [5,10), [10,15], >15); santhanam8 (BPHS 7.30-32 names, Santhanam's bands, half-open, 20 -> Atipoorna)."""
    x = round(score * 1e9) / 1e9
    if grading == "bphs4":
        return "notAuspicious" if x < 5 else "someGood" if x < 10 else "mediocre" if x <= 15 else "whollyFavourable"
    if grading != "santhanam8":
        raise ValueError("unknown grading %r" % (grading,))
    for lo, name in ((17.5, "Atipoorna"), (15, "Poorna"), (12.5, "Atimadhya"), (10, "Madhya"), (7.5, "Swalpa"),
                     (5, "Atiswalpa"), (2.5, "Heena")):
        if x >= lo:
            return name
    return "Atiheena"


# ---------------------------------------------------------------------------------------------
# V §8 good vargas and amsa groups (vargas.amsa.goodVarga DEFAULT ownExaltMt; seven grahas only)
# ---------------------------------------------------------------------------------------------


def is_good_varga(rec):
    """V §8 ownExaltMt through the record: good <=> inOwnSign or inExaltSign or inMtSign (sign level, every varga)."""
    return rec["inOwnSign"] or rec["inExaltSign"] or rec["inMtSign"]


def good_vargas(p, varga_signs, scheme):
    """V §8: the scheme's vargas (membership of V §7.1, in SHODASHAVARGA order) in which p's sign is good;
    varga_signs = {varga: sign}. Only the sign-level booleans are read (no relation, no D1 map)."""
    if p not in dg.SEVEN:
        raise ValueError("amsa groups are not computed for the nodes (V §8)")
    members = [v for v in SHODASHAVARGA if v in scheme_weights(scheme)]
    out = []
    for v in members:
        ex, _db, mt, own = sign_flags(p, varga_signs[v])
        if is_good_varga({"inExaltSign": ex, "inMtSign": mt, "inOwnSign": own}):
            out.append(v)
    return out
