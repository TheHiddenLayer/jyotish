"""Independent oracle: divisional charts (vargas), default (Parashari) methods.

Written only from docs/spec/vargas.md (cited as V §x). Sign index s: 0 = Aries .. 11 = Pisces.
"""

import math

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
