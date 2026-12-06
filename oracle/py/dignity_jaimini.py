"""Independent oracle: dignities, relationships, drishti, chara karakas, arudhas, special lagnas,
upagrahas.

Written only from docs/spec/jaimini-misc.md (cited as JM §x), with sunrise/Lagna from
docs/spec/astro-core.md (AC §x) via astro.py. Planet codes: Su Mo Ma Me Ju Ve Sa Ra Ke.
Default settings (JM §0.3) unless a function takes an explicit option.
"""

import math

import astro
from astro import norm, sign_index, deg_in_sign, is_odd_sign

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


# ---------------------------------------------------------------------------------------------
# JM §2.4 dignity label (defaults: exaltationScope bphsSplit, relationshipMode panchadha)
# ---------------------------------------------------------------------------------------------


def in_exaltation(p, s, d):
    """JM §2.4 inExaltation with bphsSplit (Mo Ta [0,3), Me Vi [0,15))."""
    if s != EXALT_SIGN[p]:
        return False
    if p == "Mo":
        return d < 3.0
    if p == "Me":
        return d < 15.0
    return True


def dignity(p, lon, signs, relationship_mode="panchadha"):
    """JM §2.4 dignity label of planet p at longitude lon; signs = chart sign map for panchadha.

    relationship_mode: DEFAULT "panchadha" (compound); "naisargika" = BPHS 3.55 only.
    """
    s, d = sign_index(lon), deg_in_sign(lon)
    if in_exaltation(p, s, d):
        return EXALTED
    mt_sign, lo, hi = MT[p]
    if s == mt_sign and lo <= d < hi:
        return MOOLATRIKONA
    if s in OWN[p]:
        return OWN_SIGN
    if s == DEBIL_SIGN[p]:
        return DEBILITATED
    if p in ("Ra", "Ke"):
        return NONE
    lord = LORD[s]
    if relationship_mode == "naisargika":
        return naisargika(p, lord)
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
# JM §6 chara karakas (DEFAULT scheme eight, tiePrecision full)
# ---------------------------------------------------------------------------------------------
KARAKA_NAMES = {
    "eight": ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"],
    "sevenNoPitri": ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"],
    "sevenMatruPutraSame": ["AK", "AmK", "BK", "MK/PK", "PiK", "GK", "DK"],
}


def karaka_advancement(p, lon):
    """JM §6.1: degrees traversed in sign; Rahu measured from the end (30 - d)."""
    d = deg_in_sign(lon)
    return 30.0 - d if p == "Ra" else d


def chara_karakas(lons, scheme="eight", tie_precision="full"):
    """JM §6.1. lons = {code: lon} (needs Su..Sa, and Ra for 'eight').

    Returns {karaka name: [planet codes]} ([] = vacant). Equal advancement shares one karaka
    and leaves the following |G|-1 names vacant.
    """
    names = KARAKA_NAMES[scheme]
    participants = SEVEN + (["Ra"] if scheme == "eight" else [])
    adv = {p: karaka_advancement(p, lons[p]) for p in participants}
    if tie_precision == "arcsecond":
        key = {p: math.floor(adv[p] * 3600.0) for p in participants}
    else:
        key = adv
    # stable order: descending advancement, ties kept in SEVEN+Ra order
    order = sorted(participants, key=lambda p: -key[p])
    result = {n: [] for n in names}
    slot = 0
    i = 0
    while i < len(order):
        group = [order[i]]
        while i + len(group) < len(order) and key[order[i + len(group)]] == key[order[i]]:
            group.append(order[i + len(group)])
        if slot < len(names):
            result[names[slot]] = list(group)
        slot += len(group)
        i += len(group)
    return result


# ---------------------------------------------------------------------------------------------
# JM §7 arudha padas (DEFAULT exceptions bphs, coLord pvrStrength, upapadaHouse twelfth)
# ---------------------------------------------------------------------------------------------


def _conjoined_count(c, signs):
    """JM §7.3 rule 1: other grahas among Su..Ke in the same sign (nodes counted, [IMPL])."""
    return sum(1 for q in NINE if q != c and q in signs and signs[q] == signs[c])


def _rule2_count(c, signs):
    """JM §7.3 rule 2: items [Ju, Me, dispositor] conjoined with or rasi-aspecting c."""
    sc = signs[c]
    disp = LORD[sc]
    count = 0
    for item in ("Ju", "Me", disp):
        if item == c:  # candidate is its own dispositor -> satisfied ([IMPL])
            count += 1
            continue
        si = signs[item]
        if si == sc or sc in rasi_aspects(si):
            count += 1
    return count


def stronger_co_lord(h, signs, lons):
    """JM §7.3 pvrStrength: choose the lord of Sc (Ma/Ke) or Aq (Sa/Ra)."""
    a, b = CO_LORDS[h]  # a = Parashari single lord
    # rule 0: exactly one co-lord occupies the sign -> take the other
    in_a, in_b = signs[a] == h, signs[b] == h
    if in_a and not in_b:
        return b
    if in_b and not in_a:
        return a
    # rule 1: conjoined with more planets
    ca, cb = _conjoined_count(a, signs), _conjoined_count(b, signs)
    if ca != cb:
        return a if ca > cb else b
    # rule 2: conjoined with / rasi-aspected by more of {Ju, Me, own dispositor}
    ra, rb = _rule2_count(a, signs), _rule2_count(b, signs)
    if ra != rb:
        return a if ra > rb else b
    # rule 3: exalted (sign level, nodeScheme bphs47)
    ea, eb = signs[a] == EXALT_SIGN[a], signs[b] == EXALT_SIGN[b]
    if ea != eb:
        return a if ea else b
    # rule 4: stronger sign by modality: dual > fixed > movable
    ma, mb = signs[a] % 3, signs[b] % 3
    if ma != mb:
        return a if ma > mb else b
    # rule 5: greater advancement, Rahu AND Ketu measured from the end of the sign (30 - d);
    # final tie -> Parashari single lord ([IMPL])
    def adv(p):
        d = deg_in_sign(lons[p])
        return 30.0 - d if p in ("Ra", "Ke") else d
    da, db = adv(a), adv(b)
    if da != db:
        return a if da > db else b
    return a


def lord_for(h, signs, lons, co_lord="pvrStrength"):
    """JM §7.1 lordFor(H) with JM §7.3 co-lord handling."""
    if h in CO_LORDS and co_lord == "pvrStrength":
        return stronger_co_lord(h, signs, lons)
    return LORD[h]


def arudha(n, asc_sign, signs, lons, exceptions="bphs", co_lord="pvrStrength"):
    """JM §7.1 arudha(n): pada of the n-th whole-sign house."""
    h = (asc_sign + n - 1) % 12
    lsign = signs[lord_for(h, signs, lons, co_lord)]
    c = (lsign - h) % 12
    a = (lsign + c) % 12
    if exceptions == "bphs" and (a == h or a == (h + 6) % 12):
        a = (a + 9) % 12
    return a


def arudhas(asc_lon, lons, **opts):
    """A1..A12 (A12 = UL under DEFAULT upapadaHouse twelfth)."""
    signs = {p: sign_index(l) for p, l in lons.items()}
    asc = sign_index(asc_lon)
    return {"A%d" % n: arudha(n, asc, signs, lons, **opts) for n in range(1, 13)}


# ---------------------------------------------------------------------------------------------
# JM §8 special lagnas (DEFAULT ghatiUnit civil24min)
# ---------------------------------------------------------------------------------------------


def bhava_lagna(s0, dmin):
    """JM §8: BL = norm(S0 + 6*G), G = dmin/24 (1 sign per 120 min)."""
    return norm(s0 + 6.0 * (dmin / 24.0))


def hora_lagna(s0, dmin):
    """JM §8: HL = norm(S0 + 12*G) (1 sign per 60 min)."""
    return norm(s0 + 12.0 * (dmin / 24.0))


def ghati_lagna(s0, dmin):
    """JM §8: GL = norm(S0 + 30*G) (1 sign per ghati = 24 min)."""
    return norm(s0 + 30.0 * (dmin / 24.0))


def sree_lagna(moon_lon, asc_lon):
    """JM §8.5: SL = norm(Asc + 360*f), f = fraction of the Moon's nakshatra elapsed."""
    x = norm(moon_lon) * 27.0 / 360.0
    f = x - math.floor(x)
    return norm(asc_lon + 360.0 * f)


def varnada_sign(asc_sign, hl_sign, add_sub_by="signParity", final_count_by="lagnaParity"):
    """JM §8.4 Varnada lagna sign (DEFAULT signParity + lagnaParity)."""
    def cnt(s):
        return s + 1 if is_odd_sign(s) else 12 - s
    a, b = cnt(asc_sign), cnt(hl_sign)
    if add_sub_by == "signParity":
        same = is_odd_sign(asc_sign) == is_odd_sign(hl_sign)
    else:
        same = (a % 2) == (b % 2)
    r = a + b if same else abs(a - b)
    r = r % 12
    if r == 0:
        r = 12
    odd_dir = (r % 2 == 1) if final_count_by == "resultParity" else is_odd_sign(asc_sign)
    return (r - 1) if odd_dir else (12 - r) % 12


def pranapada(sun_lon, dmin):
    """JM §8.6: PP = norm(S + 2V + {movable 0, fixed 240, dual 120}), V = dmin*2.5."""
    v = dmin * 2.5
    extra = (0.0, 240.0, 120.0)[sign_index(sun_lon) % 3]
    return norm(sun_lon + 2.0 * v + extra)


# ---------------------------------------------------------------------------------------------
# JM §9.1 Sun-based upagrahas
# ---------------------------------------------------------------------------------------------


def sun_upagrahas(sun_lon):
    """JM §9.1 chain (BPHS 3.61-64), computed as written."""
    dhuma = norm(sun_lon + 133.0 + 1.0 / 3.0)
    vyatipata = norm(360.0 - dhuma)
    parivesha = norm(vyatipata + 180.0)
    indrachapa = norm(360.0 - parivesha)
    upaketu = norm(indrachapa + 16.0 + 40.0 / 60.0)
    return {"dhuma": dhuma, "vyatipata": vyatipata, "parivesha": parivesha,
            "indrachapa": indrachapa, "upaketu": upaketu}


# ---------------------------------------------------------------------------------------------
# JM §9.2-9.3 time-based upagrahas
# ---------------------------------------------------------------------------------------------
WEEK = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]


def portion_lords(weekday, night, lordless="bphsEighth"):
    """JM §9.2: 8 portion lords (None = lord-less)."""
    first = (weekday + (4 if night else 0)) % 7
    seq = [WEEK[(first + i) % 7] for i in range(7)]
    if lordless == "bphsEighth":
        return seq + [None]
    k = seq.index("Sa")
    return seq[:k + 1] + [None] + seq[k + 1:]


def portion_instant(t_birth, day, lord, point, lordless="bphsEighth"):
    """JM §9.2/9.3: instant at `point` (start/middle/end) of `lord`'s portion.

    day = astro.hindu_day(...) dict (sunrise, sunset, next_sunrise, vara).
    """
    night = t_birth >= day["sunset"]
    start, end = (day["sunset"], day["next_sunrise"]) if night else (day["sunrise"], day["sunset"])
    part = (end - start) / 8.0
    k = portion_lords(day["vara"], night, lordless).index(lord)
    t0 = start + k * part
    return {"start": t0, "middle": t0 + part / 2.0, "end": t0 + part}[point]


def time_upagrahas(t_birth, lat, lon, day, gulika_point="start", mandi_point="start",
                   kala_vela_point="middle", lordless="bphsEighth"):
    """JM §9.3: sidereal ascendant at the given instant inside the lord's portion."""
    def asc_at(lord, point):
        return astro.lagna(portion_instant(t_birth, day, lord, point, lordless), lat, lon)
    return {
        "gulika": asc_at("Sa", gulika_point),
        "mandi": asc_at("Sa", mandi_point),
        "kaala": asc_at("Su", kala_vela_point),
        "mrityu": asc_at("Ma", kala_vela_point),
        "ardhaprahara": asc_at("Me", kala_vela_point),
        "yamaghantaka": asc_at("Ju", kala_vela_point),
    }


# ---------------------------------------------------------------------------------------------
# Dump sub-objects (ARCHITECTURE "Cross-check canonical dump")
# ---------------------------------------------------------------------------------------------


def karakas_dump(lons):
    """{AK, AmK, BK, MK, PiK, PK, GK, DK: code}; vacant -> None; shared -> 'Xx/Yy'."""
    res = chara_karakas(lons)
    return {k: ("/".join(v) if v else None) for k, v in res.items()}


def special_lagnas_dump(case, day):
    """{hora, ghati, bhava} longitudes (JM §8); None if sunrise undefined (polar, AC §6.2).

    S0 = sidereal Sun at t_sr, the most recent sunrise <= birth (JM §8 common inputs).
    """
    if day is None:
        return {"hora": None, "ghati": None, "bhava": None}
    s0 = astro.body(day["sunrise"], "Su")["lon"]
    dmin = (case["jd_ut"] - day["sunrise"]) * 1440.0
    return {"hora": hora_lagna(s0, dmin), "ghati": ghati_lagna(s0, dmin),
            "bhava": bhava_lagna(s0, dmin)}


def upagrahas_dump(case, day, sun_lon):
    """{gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu}."""
    out = {}
    if day is None:
        out["gulika"] = out["mandi"] = None
    else:
        t = time_upagrahas(case["jd_ut"], case["lat"], case["lon"], day)
        out["gulika"], out["mandi"] = t["gulika"], t["mandi"]
    out.update(sun_upagrahas(sun_lon))
    return out
