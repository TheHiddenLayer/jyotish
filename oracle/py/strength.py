"""Independent reference implementation (N-version oracle): Ashtakavarga and Shadbala.

Written only from docs/spec/strength.md (Parts A and B), with the minimal pieces of
docs/spec/vargas.md, docs/spec/jaimini-misc.md and docs/spec/astro-core.md that it needs.
It deliberately does not import any other oracle module, so that it stays independent.

Public entry points (I/O contract: docs/ARCHITECTURE.md "Cross-check canonical dump"):

    ashtakavarga(case, settings=None) -> {"bav": {Su..Sa: [12 ints]}, "sav": [12 ints]}
    shadbala(case, settings=None)     -> {Su..Sa: {sthana, dig, kala, cheshta, naisargika,
                                                    drik, total_rupas}}

`case` = {"id", "jd_ut", "lat", "lon", "alt", "tz_offset_hours"}; lon east-positive.
Every value is computed with DEFAULT settings unless `settings` overrides a key.
"""

import math
import os

import swisseph as swe

import sunwin

# ---------------------------------------------------------------------------
# Constants and conventions
# ---------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))

PLANETS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
SE_ID = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY,
         "Ju": swe.JUPITER, "Ve": swe.VENUS, "Sa": swe.SATURN}

# Sign lords, 0-based sign -> lord (strength.md B0.2; vargas.md 1.1; jaimini-misc.md 1).
SIGN_LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]

# Weekday 0 = Sunday (strength.md B3.4; astro-core 6.2).
WEEKDAY_LORD = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
# Chaldean hora order (strength.md B3.4).
CHALDEAN = ["Sa", "Ju", "Ma", "Su", "Ve", "Me", "Mo"]

# DEFAULT settings. Global keys come from astro-core.md section 10 / panchanga.md 2.3;
# strength keys from strength.md B11 (only the keys this oracle implements).
DEFAULT_SETTINGS = {
    # astro-core.md 2.3: Lahiri (SE id 1)
    "ayanamsa.mode": swe.SIDM_LAHIRI,
    # astro-core.md 3.2: mean node DEFAULT
    "nodes.type": "mean",
    # astro-core.md 6.1: hinduGeometric DEFAULT
    "sunrise.definition": "hinduGeometric",
    "sunrise.pressureHPa": 1013.25,
    "sunrise.temperatureC": 15.0,
    # strength.md B11
    "strength.ashtakavarga.bavVariant": "bphs",
    "strength.ashtakavarga.ekadhipatya.emptyGreaterRule": "makeEqual",
    "strength.ashtakavarga.ekadhipatya.equalOneOccupied": "emptyToZero",
    "strength.ashtakavarga.ekadhipatya.occupants": "planetsLagnaNodes",
    "strength.ashtakavarga.rasiMultiplier.virgo": 5,
    "strength.ashtakavarga.rasiMultiplier.capricorn": 5,
    "strength.ashtakavarga.grahaMultiplierSet": "table",
    "strength.ashtakavarga.trikona.twoZerosRule": "noChange",
    "strength.shadbala.saptavargaja.points": "bphs",
    "strength.shadbala.drekkanaOrder": "bphs",
    "strength.shadbala.sunMoonCheshta": "bphs",
    "strength.shadbala.drik.jupiterMercuryFull": True,
}


def _settings(overrides):
    s = dict(DEFAULT_SETTINGS)
    if overrides:
        for k in overrides:
            if k not in s:
                raise KeyError("unknown/unsupported setting: %s" % k)
        s.update(overrides)
    return s


# strength.md section 0 (norm360); astro-core.md 1.4 (norm)
def norm360(x):
    r = x - 360.0 * math.floor(x / 360.0)
    if r >= 360.0:
        r -= 360.0
    return r + 0.0


# Signed angle in (-180, 180] (strength.md B3.1 "H in (-180, 180]"; B4 norm180).
def norm180(x):
    r = norm360(x)
    return r - 360.0 if r > 180.0 else r


# strength.md section 0: fold(x)
def fold(x):
    x = norm360(x)
    return 360.0 - x if x > 180.0 else x


# vargas.md 1.2 splitLongitude
def split_longitude(lon):
    x = math.fmod(lon, 360.0)
    if x < 0:
        x += 360.0
    if x >= 360.0:
        x -= 360.0
    x += 0.0
    s = int(math.floor(x / 30.0))
    d = x - 30.0 * s
    if d < 0:
        s -= 1
        d += 30.0
    if d >= 30:
        s += 1
        d -= 30.0
    return s % 12, d


def sign_of(lon):
    return split_longitude(lon)[0]


# strength.md section 0: odd sign = Aries, Gemini, ... (0-based s even)
def is_odd_sign(s):
    return s % 2 == 0


# ---------------------------------------------------------------------------
# Minimal vargas (vargas.md sections 1.3, 2, 2.1, 9; strength.md B1.2 table)
# ---------------------------------------------------------------------------

# vargas.md 1.3 partIndex: multiply first, then divide; clamp.
def part_index(d, n):
    p = int(math.floor((d * n) / 30.0))
    return max(0, min(n - 1, p))


# vargas.md 2.1 D30 table (strict "<" boundaries)
_D30_ODD = [(5.0, 0), (10.0, 10), (18.0, 8), (25.0, 2), (30.0, 6)]   # Ar Aq Sg Ge Li
_D30_EVEN = [(5.0, 1), (12.0, 5), (20.0, 11), (25.0, 9), (30.0, 7)]  # Ta Vi Pi Cp Sc


def varga_sign(lon, key):
    """Parashari default varga sign (vargas.md 2 and 9; must equal strength.md B1.2)."""
    s, d = split_longitude(lon)
    if key == "D1":
        return s
    if key == "D2":
        p = part_index(d, 2)
        return 4 if ((p == 0) == is_odd_sign(s)) else 3     # Sun's hora -> Leo, Moon's -> Cancer
    if key == "D3":
        return (s + 4 * part_index(d, 3)) % 12
    if key == "D7":
        start = s if is_odd_sign(s) else s + 6
        return (start + part_index(d, 7)) % 12
    if key == "D9":
        start = [s, s + 8, s + 4][s % 3]                     # movable / fixed / dual
        return (start + part_index(d, 9)) % 12
    if key == "D12":
        return (s + part_index(d, 12)) % 12
    if key == "D30":
        table = _D30_ODD if is_odd_sign(s) else _D30_EVEN
        for hi, sign in table:
            if d < hi:
                return sign
        return table[-1][1]
    raise ValueError(key)


SAPTAVARGAS = ["D1", "D2", "D3", "D7", "D9", "D12", "D30"]

# ---------------------------------------------------------------------------
# Dignity tables (strength.md B0.1, B0.2; jaimini-misc.md 2.1, 2.2, 3.1-3.3)
# ---------------------------------------------------------------------------

EXALTATION = {"Su": 10.0, "Mo": 33.0, "Ma": 298.0, "Me": 165.0, "Ju": 95.0, "Ve": 357.0, "Sa": 200.0}
DEBILITATION = {p: norm360(v + 180.0) for p, v in EXALTATION.items()}
# Moolatrikona: (sign, from-deg inclusive, to-deg exclusive), strength.md B0.1
MOOLATRIKONA = {"Su": (4, 0, 20), "Mo": (1, 3, 30), "Ma": (0, 0, 12), "Me": (5, 15, 20),
                "Ju": (8, 0, 10), "Ve": (6, 0, 15), "Sa": (10, 0, 20)}

# Natural relationships (strength.md B0.2 table): +1 friend, 0 neutral, -1 enemy.
_NAT_FRIENDS = {"Su": "Mo Ma Ju", "Mo": "Su Me", "Ma": "Su Mo Ju", "Me": "Su Ve",
                "Ju": "Su Mo Ma", "Ve": "Me Sa", "Sa": "Me Ve"}
_NAT_ENEMIES = {"Su": "Ve Sa", "Mo": "", "Ma": "Me", "Me": "Mo",
                "Ju": "Me Ve", "Ve": "Su Mo", "Sa": "Su Mo Ma"}


def natural_relation(a, b):
    """strength.md B0.2: a's natural view of b (+1/0/-1)."""
    if b in _NAT_FRIENDS[a].split():
        return 1
    if b in _NAT_ENEMIES[a].split():
        return -1
    return 0


def natural_relation_by_rule(a, b):
    """jaimini-misc.md 3.1 (BPHS 3.55) algorithm; used only to self-check the table."""
    mt = MOOLATRIKONA[a][0]
    ex = sign_of(EXALTATION[a])
    friends = {SIGN_LORD[(mt + k - 1) % 12] for k in (2, 4, 5, 8, 9, 12)} | {SIGN_LORD[ex]}
    enemies = {SIGN_LORD[(mt + k - 1) % 12] for k in (1, 3, 6, 7, 10, 11)}
    if b in friends and b in enemies:
        return 0
    if b in friends:
        return 1
    if b in enemies:
        return -1
    return 0


def temporary_relation(sign_a, sign_b):
    """strength.md B0.2: b is a temporary friend of a iff b is 2,3,4,10,11,12 from a."""
    n = (sign_b - sign_a) % 12 + 1
    return 1 if n in (2, 3, 4, 10, 11, 12) else -1


def compound_relation(a, b, sign_a, sign_b):
    """strength.md B0.2 compound (panchadha) score -2..+2."""
    return natural_relation(a, b) + temporary_relation(sign_a, sign_b)


def in_moolatrikona(p, lon):
    """strength.md B0.1, degree-based Moolatrikona."""
    s, d = split_longitude(lon)
    ms, lo, hi = MOOLATRIKONA[p]
    return s == ms and lo <= d < hi


# ---------------------------------------------------------------------------
# PART A: Ashtakavarga
# ---------------------------------------------------------------------------

CONTRIB = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "La"]

# strength.md A1 matrix, DEFAULT bavVariant = "bphs". Each string is H1..H12 (1 = bindu).
_BAV_BITS = {
    "Su": {"Su": "110100111110", "Mo": "001001000110", "Ma": "110100111110", "Me": "001011001111",
           "Ju": "000011001010", "Ve": "000001100001", "Sa": "110100111110", "La": "001101000111"},
    "Mo": {"Su": "001001110110", "Mo": "101001101110", "Ma": "011011000110", "Me": "101110110110",
           "Ju": "110100110110", "Ve": "001110101110", "Sa": "001011000010", "La": "001001000110"},
    "Ma": {"Su": "001011000110", "Mo": "001001000010", "Ma": "110100110110", "Me": "001011000010",
           "Ju": "000001000111", "Ve": "000001010011", "Sa": "100100111110", "La": "101001000110"},
    "Me": {"Su": "000011001011", "Mo": "010101010110", "Ma": "110100111110", "Me": "101011001111",
           "Ju": "000001010011", "Ve": "111110011010", "Sa": "110100111110", "La": "110101010110"},
    "Ju": {"Su": "111100111110", "Mo": "010010101010", "Ma": "110100110110", "Me": "110111001110",
           "Ju": "111100110110", "Ve": "010011001110", "Sa": "001011000001", "La": "110111101110"},
    "Ve": {"Su": "000000010011", "Mo": "111110011011", "Ma": "001101001011", "Me": "001011001010",
           "Ju": "000010011110", "Ve": "111110011110", "Sa": "001110011110", "La": "111110011010"},
    "Sa": {"Su": "110100110110", "Mo": "001001000010", "Ma": "001011000111", "Me": "000001011111",
           "Ju": "000011000011", "Ve": "000001000011", "Sa": "001011000010", "La": "101101000110"},
}
BAV_TOTALS = {"Su": 48, "Mo": 49, "Ma": 39, "Me": 54, "Ju": 56, "Ve": 52, "Sa": 39}

# strength.md A2.1: the four Brihat Jataka cells (target, contributor, houses-to-remove, houses-to-add)
_VARAHAMIHIRA_DIFF = [("Mo", "Mo", [9], []), ("Mo", "Ma", [], [9]),
                      ("Mo", "Ju", [2], [12]), ("Ve", "Ma", [4], [5])]


def bav_houses(variant="bphs"):
    """strength.md A1/A2.1: {target: {contributor: sorted list of houses 1..12}}."""
    table = {t: {c: [i + 1 for i, ch in enumerate(bits) if ch == "1"] for c, bits in row.items()}
             for t, row in _BAV_BITS.items()}
    if variant == "varahamihira":
        for t, c, rem, add in _VARAHAMIHIRA_DIFF:
            hs = set(table[t][c]) - set(rem) | set(add)
            table[t][c] = sorted(hs)
    elif variant != "bphs":
        raise ValueError("bavVariant not implemented: %s" % variant)
    return table


def prastara(target, signs, variant="bphs"):
    """strength.md A3: 8x12 matrix, rows in CONTRIB order. signs: {Su..Sa, La: 0..11}."""
    table = bav_houses(variant)
    rows = []
    for c in CONTRIB:
        row = [0] * 12
        for n in table[target][c]:
            row[(signs[c] + n - 1) % 12] = 1
        rows.append(row)
    return rows


def bav_from_signs(signs, variant="bphs"):
    """strength.md A3: bav(T) = column sums of prastara(T); sav = sum of the 7 BAVs (A2.3)."""
    bav = {}
    for t in PLANETS:
        p = prastara(t, signs, variant)
        bav[t] = [sum(p[r][s] for r in range(8)) for s in range(12)]
    sav = [sum(bav[t][s] for t in PLANETS) for s in range(12)]
    # A3 invariants
    for t in PLANETS:
        assert sum(bav[t]) == BAV_TOTALS[t], (t, sum(bav[t]))
        assert all(0 <= v <= 8 for v in bav[t])
    assert sum(sav) == 337
    return {"bav": bav, "sav": sav}


def trikona_shodhana(row, two_zeros_rule="noChange"):
    """strength.md A4 (BPHS ch. 67 vv. 1-5)."""
    r = list(row)
    for g in range(4):
        idx = [g, g + 4, g + 8]
        v = [r[i] for i in idx]
        if two_zeros_rule == "zeroThird" and v.count(0) == 2:
            for i in idx:
                r[i] = 0
            continue
        if min(v) == 0:
            continue
        if v[0] == v[1] == v[2]:
            for i in idx:
                r[i] = 0
            continue
        m = min(v)
        for i in idx:
            r[i] -= m
    return r


EKADHIPATYA_PAIRS = [(0, 7), (1, 6), (2, 5), (8, 11), (9, 10)]   # Ma, Ve, Me, Ju, Sa


def ekadhipatya_shodhana(row, occupied, empty_greater_rule="makeEqual",
                         equal_one_occupied="emptyToZero"):
    """strength.md A5 (BPHS ch. 68). Cancer and Leo are never touched."""
    r = list(row)
    for a, b in EKADHIPATYA_PAIRS:
        if r[a] == 0 or r[b] == 0:
            continue
        if occupied[a] and occupied[b]:
            continue
        if not occupied[a] and not occupied[b]:
            if r[a] == r[b]:
                r[a] = r[b] = 0
            else:
                r[a] = r[b] = min(r[a], r[b])
            continue
        occ, emp = (a, b) if occupied[a] else (b, a)
        if r[emp] < r[occ]:
            r[emp] = 0
        elif r[emp] == r[occ]:
            r[emp] = 0 if equal_one_occupied == "emptyToZero" else r[emp]
        else:
            r[emp] = r[occ] if empty_greater_rule == "makeEqual" else r[emp] - r[occ]
    return r


def rasi_multipliers(virgo=5, capricorn=5):
    """strength.md A6 rasimana (DEFAULT Vi 5, Cp 5)."""
    return [7, 10, 8, 4, 10, virgo, 7, 8, 9, capricorn, 11, 12]


def graha_multipliers(which="table"):
    """strength.md A6 grahamana."""
    if which == "table":
        return {"Su": 5, "Mo": 5, "Ma": 8, "Me": 5, "Ju": 10, "Ve": 7, "Sa": 5}
    return {"Su": 6, "Mo": 6, "Ma": 8, "Me": 6, "Ju": 10, "Ve": 7, "Sa": 6}


def pindas(reduced, planet_signs, virgo=5, capricorn=5, graha_set="table"):
    """strength.md A6: (rasi pinda, graha pinda, shodhya pinda) of one reduced row."""
    rm = rasi_multipliers(virgo, capricorn)
    gm = graha_multipliers(graha_set)
    rasi = sum(reduced[s] * rm[s] for s in range(12))
    graha = sum(reduced[planet_signs[p]] * gm[p] for p in PLANETS)
    return rasi, graha, rasi + graha


def occupied_signs(signs, rule="planetsLagnaNodes"):
    """strength.md A5 occupants setting. signs may include Ra, Ke, La."""
    bodies = list(PLANETS)
    if rule in ("planetsLagnaNodes", "planetsLagna"):
        bodies.append("La")
    if rule in ("planetsLagnaNodes", "planetsNodes"):
        bodies += ["Ra", "Ke"]
    occ = [False] * 12
    for b in bodies:
        occ[signs[b]] = True
    return occ


def ashtakavarga_full(signs, settings=None):
    """BAV, SAV, shodhana rows and pindas from sign placements (strength.md A3-A6)."""
    s = _settings(settings)
    res = bav_from_signs(signs, s["strength.ashtakavarga.bavVariant"])
    occ = occupied_signs(signs, s["strength.ashtakavarga.ekadhipatya.occupants"])
    res["trikona"], res["ekadhipatya"], res["pindas"] = {}, {}, {}
    for t in PLANETS:
        tri = trikona_shodhana(res["bav"][t], s["strength.ashtakavarga.trikona.twoZerosRule"])
        eka = ekadhipatya_shodhana(tri, occ,
                                   s["strength.ashtakavarga.ekadhipatya.emptyGreaterRule"],
                                   s["strength.ashtakavarga.ekadhipatya.equalOneOccupied"])
        res["trikona"][t] = tri
        res["ekadhipatya"][t] = eka
        res["pindas"][t] = pindas(eka, signs,
                                  s["strength.ashtakavarga.rasiMultiplier.virgo"],
                                  s["strength.ashtakavarga.rasiMultiplier.capricorn"],
                                  s["strength.ashtakavarga.grahaMultiplierSet"])
    return res


# ---------------------------------------------------------------------------
# Ephemeris layer (astro-core.md 1.1-1.3, 2, 3, 5.1, 6.2; strength.md B12.2 inputs)
# ---------------------------------------------------------------------------

USABLE_JD = (2378496.548, 2597641.493)   # astro-core.md 1.3


def _init(settings):
    swe.set_ephe_path(EPHE_PATH)
    swe.set_sid_mode(settings["ayanamsa.mode"], 0, 0)


def _calc(jd, ipl, flags):
    """astro-core.md 1.3: never accept a silent Moshier fallback."""
    if not (USABLE_JD[0] <= jd <= USABLE_JD[1]):
        raise ValueError("JD outside the usable SE file range: %r" % jd)
    xx, ret = swe.calc_ut(jd, ipl, flags)
    if ret < 0 or (ret & swe.FLG_SWIEPH) == 0:
        raise RuntimeError("Swiss Ephemeris file not used for body %d" % ipl)
    return xx


def _rise_set(jd_start, lat, lon, event, settings):
    """astro-core.md 6.2 nextRise / next set. Returns JD_UT or None (circumpolar)."""
    definition = settings["sunrise.definition"]
    bits = {"hinduGeometric": swe.BIT_HINDU_RISING,
            "discCentreRefracted": swe.BIT_DISC_CENTER,
            "upperLimbRefracted": 0}[definition]
    res, tret = swe.rise_trans(jd_start, swe.SUN, event | bits, (lon, lat, 0.0),
                               settings["sunrise.pressureHPa"], settings["sunrise.temperatureC"],
                               swe.FLG_SWIEPH)
    if res == -2:
        return None
    if res < 0:
        raise RuntimeError("rise_trans failed")
    return tret[0]


def sunrise_before(jd, lat, lon, settings):
    """astro-core.md 6.2 sunriseBefore: the sunrise that starts the Hindu day containing jd
    (canonical search, astro-core 6.2 Review log 7 -> sunwin.py)."""
    return sunwin.sunrise_before(jd, lon, lambda t: _rise_set(t, lat, lon, swe.CALC_RISE, settings))


def chart_inputs(case, settings=None):
    """Positions and time quantities needed by Part B (astro-core defaults)."""
    s = _settings(settings)
    _init(s)
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    fl_sid = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL
    fl_trop = swe.FLG_SWIEPH | swe.FLG_SPEED
    sid, trop, lat_b, speed = {}, {}, {}, {}
    for p in PLANETS:
        x = _calc(jd, SE_ID[p], fl_sid)
        sid[p], lat_b[p], speed[p] = norm360(x[0]), x[1], x[3]
        trop[p] = norm360(_calc(jd, SE_ID[p], fl_trop)[0])
    node_id = swe.MEAN_NODE if s["nodes.type"] == "mean" else swe.TRUE_NODE
    rahu = norm360(_calc(jd, node_id, fl_sid)[0])
    sid["Ra"], sid["Ke"] = rahu, norm360(rahu + 180.0)
    cusps, ascmc = swe.houses_ex(jd, lat, lon, b"O", swe.FLG_SIDEREAL)
    asc, mc = norm360(ascmc[0]), norm360(ascmc[1])
    # strength.md B3.1: H = 15*GAST + lon - RA_sun (apparent, true equator of date)
    ra_sun = _calc(jd, swe.SUN, swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_EQUATORIAL)[0]
    hour_angle = norm180(swe.sidtime(jd) * 15.0 + lon - ra_sun)
    # Sunrise / sunset (strength.md B3.3 -> astro-core.md 6.2)
    sr = sunrise_before(jd, lat, lon, s)
    if sr is None:
        raise RuntimeError("no sunrise (polar); vara/hora/tribhaga undefined (astro-core 6.2)")
    ss = _rise_set(sr, lat, lon, swe.CALC_SET, s)
    nsr = sunwin.next_sunrise_after(sr, lon, lambda t: _rise_set(t, lat, lon, swe.CALC_RISE, s))
    return {"jd_ut": jd, "jd_tt": jd + swe.deltat(jd), "lat": lat, "lon": lon,
            "sid": sid, "trop": trop, "latb": lat_b, "speed": speed,
            "asc": asc, "mc": mc, "hour_angle": hour_angle,
            "sunrise": sr, "sunset": ss, "next_sunrise": nsr,
            "shift": date_line_shift(case.get("tz_offset_hours"), lon)}


# ---------------------------------------------------------------------------
# PART B: Shadbala formula layer (no ephemeris below this line except via `inp`)
# ---------------------------------------------------------------------------

# strength.md B0.3: Moon waxing iff 0 <= norm360(Mo - Su) < 180
def moon_waxing(sid):
    return norm360(sid["Mo"] - sid["Su"]) < 180.0


def natures(sid, tie_rule="nearest", nodes_count=True):
    """strength.md B0.3: +1 benefic / -1 malefic for Su..Sa (Mercury: majority rule)."""
    nat = {"Ju": 1, "Ve": 1, "Su": -1, "Ma": -1, "Sa": -1}
    nat["Mo"] = 1 if moon_waxing(sid) else -1
    me_sign = sign_of(sid["Me"])
    cotenants = ["Su", "Mo", "Ma", "Ju", "Ve", "Sa"] + (["Ra", "Ke"] if nodes_count else [])
    cotenants = [b for b in cotenants if sign_of(sid[b]) == me_sign]
    body_nature = dict(nat)
    body_nature["Ra"] = body_nature["Ke"] = -1
    ben = sum(1 for b in cotenants if body_nature[b] > 0)
    mal = sum(1 for b in cotenants if body_nature[b] < 0)
    if mal > ben:
        nat["Me"] = -1
    elif ben > mal or (ben == 0 and mal == 0):
        nat["Me"] = 1
    else:   # tie with both counts > 0
        if tie_rule == "benefic":
            nat["Me"] = 1
        elif tie_rule == "malefic":
            nat["Me"] = -1
        else:
            nearest = min(cotenants, key=lambda b: abs(norm180(sid[b] - sid["Me"])))
            nat["Me"] = body_nature[nearest]
    return nat


def drishti_value(a, aspecting):
    """strength.md B0.4, DEFAULT specialModel = bphsAdditive. a = norm360(aspected - aspecting)."""
    a = norm360(a)
    if a < 30:
        v = 0.0
    elif a < 60:
        v = (a - 30.0) / 2.0
    elif a < 90:
        v = (a - 60.0) + 15.0
    elif a < 120:
        v = (120.0 - a) / 2.0 + 30.0
    elif a < 150:
        v = 150.0 - a
    elif a < 180:
        v = 2.0 * (a - 150.0)
    elif a < 300:
        v = (300.0 - a) / 2.0
    else:
        v = 0.0
    if aspecting == "Ma" and (90 <= a < 120 or 210 <= a < 240):
        v += 15.0
    elif aspecting == "Ju" and (120 <= a < 150 or 240 <= a < 270):
        v += 30.0
    elif aspecting == "Sa" and (60 <= a < 90 or 270 <= a < 300):
        v += 45.0
    return v


# B1.1 Uchcha bala
def uchcha_bala(p, lon):
    return fold(lon - DEBILITATION[p]) / 3.0


SAPTAVARGA_POINTS = {
    "bphs": {2: 20.0, 1: 15.0, 0: 10.0, -1: 4.0, -2: 2.0},
    "raman": {2: 22.5, 1: 15.0, 0: 7.5, -1: 3.75, -2: 1.875},
}


# B1.2 Saptavargaja bala (DEFAULT: MT by D1 degrees only; temporary relation from D1 signs)
def saptavargaja_scores(p, sid, points="bphs"):
    pts = SAPTAVARGA_POINTS[points]
    d1 = {q: sign_of(sid[q]) for q in PLANETS}
    scores = []
    for v in SAPTAVARGAS:
        vs = varga_sign(sid[p], v)
        lord = SIGN_LORD[vs]
        if v == "D1" and in_moolatrikona(p, sid[p]):
            scores.append(45.0)
        elif lord == p:
            scores.append(30.0)
        else:
            scores.append(pts[compound_relation(p, lord, d1[p], d1[lord])])
    return scores


# B1.3 Ojayugmarasyamsa bala (D1 and D9 signs)
def ojayugma_bala(p, lon):
    total = 0.0
    for sgn in (varga_sign(lon, "D1"), varga_sign(lon, "D9")):
        if p in ("Mo", "Ve"):
            total += 15.0 if not is_odd_sign(sgn) else 0.0
        else:
            total += 15.0 if is_odd_sign(sgn) else 0.0
    return total


# B1.4 Kendradi bala (DEFAULT houseBasis = rasi, whole signs from the Lagna sign)
def kendradi_bala(lon, asc):
    h = (sign_of(lon) - sign_of(asc)) % 12 + 1
    if h in (1, 4, 7, 10):
        return 60.0
    if h in (2, 5, 8, 11):
        return 30.0
    return 15.0


# B1.5 Drekkana bala, k = floor(d/10)
_DREKKANA_K = {"bphs": {"Su": 0, "Ma": 0, "Ju": 0, "Mo": 1, "Ve": 1, "Me": 2, "Sa": 2},
               "raman": {"Su": 0, "Ma": 0, "Ju": 0, "Mo": 2, "Ve": 2, "Me": 1, "Sa": 1}}


def drekkana_bala(p, lon, order="bphs"):
    k = min(2, int(math.floor(split_longitude(lon)[1] / 10.0)))
    return 15.0 if k == _DREKKANA_K[order][p] else 0.0


# B2 Dig bala (DEFAULT reference = cusps: Asc/MC from SE; Desc = Asc+180, IC = MC+180)
def dig_bala(p, lon, asc, mc):
    zero = {"Su": mc + 180.0, "Ma": mc + 180.0, "Ju": asc + 180.0, "Me": asc + 180.0,
            "Mo": mc, "Ve": mc, "Sa": asc}[p]
    return fold(lon - zero) / 3.0


# B3.1 Natonnata (apparent time)
def natonnata_bala(p, hour_angle):
    h = abs(hour_angle)
    if p == "Me":
        return 60.0
    if p in ("Mo", "Ma", "Sa"):
        return h / 3.0
    return 60.0 - h / 3.0


# B3.2 Paksha bala (DEFAULT moonMode = byNature)
def paksha_bala(p, sid, nature):
    x = fold(sid["Mo"] - sid["Su"]) / 3.0
    return x if nature[p] > 0 else 60.0 - x


# B3.3 Tribhaga bala: returns (period, part index, lord)
def tribhaga_part(jd, sunrise, sunset, next_sunrise):
    if jd < sunset:
        length = sunset - sunrise
        k = min(2, int(math.floor((jd - sunrise) / (length / 3.0))))
        return "day", k, ["Me", "Su", "Sa"][k]
    length = next_sunrise - sunset
    k = min(2, int(math.floor((jd - sunset) / (length / 3.0))))
    return "night", k, ["Mo", "Ve", "Ma"][k]


# B3.4 Abda/Masa (SS 1.51-52 creation ahargana, DEFAULT "elapsed" count)
N_KALI = 714402296627
JDN_KALI = 588466


def date_line_shift(tz_offset_hours, lon):
    """astro-core §6.2 Review log 10: days the civil calendar is ahead of local mean time, round((off - 4 lon)/1440)."""
    if tz_offset_hours is None:
        return 0
    return int(math.floor((tz_offset_hours * 60.0 - 4.0 * lon) / 1440.0 + 0.5))


def ahargana(jd_ut, lon, shift=0):
    # civil date at the place = LMT date + date-line shift (strength B3.4, astro-core §6.2 Review log 10)
    jdn_local = int(math.floor(jd_ut + 0.5 + lon / 360.0)) + shift
    return N_KALI + (jdn_local - JDN_KALI)


def abda_masa_lords(jd_ut, lon, shift=0):
    a = ahargana(jd_ut, lon, shift)
    abda = WEEKDAY_LORD[((a - a % 360) % 7)]
    masa = WEEKDAY_LORD[((a - a % 30) % 7)]
    return abda, masa


# B3.4 Vara (weekday of the sunrise starting the Vedic day; astro-core 6.2 weekday formula, Review log 10:
# weekday of the canonical sunrise window, date-line shift 0 for every generated case)
def vara_lord(sunrise_jd, lon, shift=0):
    return WEEKDAY_LORD[(int(math.floor(sunrise_jd + 0.75 + lon / 360.0)) + 1 + shift) % 7]


# B3.4 Hora (DEFAULT mode = equal 1-hour horas from sunrise)
def hora_lord(jd, sunrise_jd, vara):
    k = int(math.floor((jd - sunrise_jd) * 24.0))
    return CHALDEAN[(CHALDEAN.index(vara) + k) % 7], k


# B3.5 Ayana bala (DEFAULT ramanTable24: delta = asin(sin 24 deg * sin lambda_tropical))
def ayana_bala(p, trop_lon):
    delta = math.degrees(math.asin(math.sin(math.radians(24.0)) * math.sin(math.radians(trop_lon))))
    if p in ("Su", "Ma", "Ju", "Ve"):
        return (24.0 + delta) * 60.0 / 48.0
    if p in ("Mo", "Sa"):
        return (24.0 - delta) * 60.0 / 48.0
    return (24.0 + abs(delta)) * 60.0 / 48.0


# B4 Cheshta bala for Ma..Sa (Meeus Table 31.A mean longitudes, tropical, equinox of date)
_MEAN_LON = {
    "Me": (252.250906, 149474.0722491, 0.00030397, 0.000000018),
    "Ve": (181.979801, 58519.2130302, 0.00031060, 0.000000015),
    "Ea": (100.466449, 36000.7698231, 0.00030368, 0.000000021),
    "Ma": (355.433275, 19141.6964746, 0.00031097, 0.000000015),
    "Ju": (34.351484, 3036.3027889, 0.00022374, 0.000000025),
    "Sa": (50.077471, 1223.5110141, 0.00051952, -0.000000003),
}


def mean_longitude(body, jd_tt):
    t = (jd_tt - 2451545.0) / 36525.0
    a, b, c, d = _MEAN_LON[body]
    return norm360(a + b * t + c * t * t + d * t * t * t)


def cheshta_kendra(p, jd_tt, sphuta_trop):
    mean_sun = norm360(mean_longitude("Ea", jd_tt) + 180.0)
    mean_pl = mean_longitude(p, jd_tt)
    if p in ("Ma", "Ju", "Sa"):
        madhya, seeghrocha = mean_pl, mean_sun
    elif p in ("Me", "Ve"):
        madhya, seeghrocha = mean_sun, mean_pl
    else:
        raise ValueError(p)
    avg = norm360(madhya + norm180(sphuta_trop - madhya) / 2.0)
    return fold(seeghrocha - avg)


# B5 Naisargika bala
NAISARGIKA = {p: 60.0 * k / 7.0 for p, k in
              {"Sa": 1, "Ma": 2, "Me": 3, "Ju": 4, "Ve": 5, "Mo": 6, "Su": 7}.items()}


# B6 Drik bala (DEFAULT jupiterMercuryFull = true)
def drik_bala(p, sid, nature, jup_mer_full=True):
    total = 0.0
    for y in PLANETS:
        if y == p:
            continue
        w = 1.0 if (jup_mer_full and y in ("Ju", "Me")) else 0.25
        total += nature[y] * w * drishti_value(norm360(sid[p] - sid[y]), y)
    return total


# B3.6 Yuddha: pairs among Ma..Sa with |norm180(diff)| < 1 deg; victor = larger latitude
def yuddha_pairs(sid, latb):
    war = ["Ma", "Me", "Ju", "Ve", "Sa"]
    pairs = []
    for i in range(len(war)):
        for j in range(i + 1, len(war)):
            a, b = war[i], war[j]
            if abs(norm180(sid[a] - sid[b])) < 1.0:
                winner, loser = (a, b) if latb[a] > latb[b] else (b, a)
                pairs.append((winner, loser))
    return pairs


def shadbala_from_inputs(inp, settings=None):
    """strength.md B1-B7 component breakdown for Su..Sa (virupas)."""
    s = _settings(settings)
    sid, trop = inp["sid"], inp["trop"]
    nature = natures(sid)
    raman_sm = s["strength.shadbala.sunMoonCheshta"] == "raman"
    tri_period, tri_k, tri_lord = tribhaga_part(inp["jd_ut"], inp["sunrise"], inp["sunset"],
                                                inp["next_sunrise"])
    shift = inp.get("shift", 0)
    abda, masa = abda_masa_lords(inp["jd_ut"], inp["lon"], shift)
    vara = vara_lord(inp["sunrise"], inp["lon"], shift)
    hora, hora_k = hora_lord(inp["jd_ut"], inp["sunrise"], vara)

    out = {}
    for p in PLANETS:
        c = {}
        lon = sid[p]
        c["uchcha"] = uchcha_bala(p, lon)
        c["saptavarga_scores"] = saptavargaja_scores(p, sid, s["strength.shadbala.saptavargaja.points"])
        c["saptavargaja"] = sum(c["saptavarga_scores"])
        c["ojayugma"] = ojayugma_bala(p, lon)
        c["kendradi"] = kendradi_bala(lon, inp["asc"])
        c["drekkana"] = drekkana_bala(p, lon, s["strength.shadbala.drekkanaOrder"])
        c["sthana"] = c["uchcha"] + c["saptavargaja"] + c["ojayugma"] + c["kendradi"] + c["drekkana"]
        c["dig"] = dig_bala(p, lon, inp["asc"], inp["mc"])
        c["natonnata"] = natonnata_bala(p, inp["hour_angle"])
        c["paksha"] = paksha_bala(p, sid, nature)
        c["tribhaga"] = 60.0 if (p == "Ju" or p == tri_lord) else 0.0
        c["abda"] = 15.0 if p == abda else 0.0
        c["masa"] = 30.0 if p == masa else 0.0
        c["vara"] = 45.0 if p == vara else 0.0
        c["hora"] = 60.0 if p == hora else 0.0
        c["ayana"] = ayana_bala(p, trop[p])
        # B3.2 / B4 Sun & Moon bookkeeping (sunMoonCheshta)
        paksha_k, ayana_k = c["paksha"], c["ayana"]
        if raman_sm and p == "Mo":
            paksha_k = 2.0 * c["paksha"]
        if raman_sm and p == "Su":
            ayana_k = 2.0 * c["ayana"]
        c["paksha_in_kala"], c["ayana_in_kala"] = paksha_k, ayana_k
        c["kala_wo_yuddha"] = (c["natonnata"] + paksha_k + c["tribhaga"] + c["abda"] + c["masa"]
                               + c["vara"] + c["hora"] + ayana_k)
        if p == "Su":
            c["cheshta_kendra"] = None
            c["cheshta"] = 0.0 if raman_sm else c["ayana"]
        elif p == "Mo":
            c["cheshta_kendra"] = None
            c["cheshta"] = 0.0 if raman_sm else c["paksha"]
        else:
            c["cheshta_kendra"] = cheshta_kendra(p, inp["jd_tt"], trop[p])
            c["cheshta"] = c["cheshta_kendra"] / 3.0
        c["naisargika"] = NAISARGIKA[p]
        c["drik"] = drik_bala(p, sid, nature, s["strength.shadbala.drik.jupiterMercuryFull"])
        out[p] = c

    # B3.6 Yuddha, from pre-yuddha totals; each pair independent; sum per planet
    pre = {p: out[p]["sthana"] + out[p]["dig"] + out[p]["kala_wo_yuddha"] + out[p]["cheshta"]
           + out[p]["naisargika"] + out[p]["drik"] for p in PLANETS}
    yud = {p: 0.0 for p in PLANETS}
    pairs = yuddha_pairs(sid, inp["latb"])
    for w, l in pairs:
        delta = abs(pre[w] - pre[l])
        yud[w] += delta
        yud[l] -= delta

    for p in PLANETS:
        c = out[p]
        c["yuddha"] = yud[p]
        c["kala"] = c["kala_wo_yuddha"] + yud[p]
        c["total"] = c["sthana"] + c["dig"] + c["kala"] + c["cheshta"] + c["naisargika"] + c["drik"]
        c["rupas"] = c["total"] / 60.0
        # B8 Ishta/Kashta, DEFAULT geometric; C(Sun) = single Ayana, C(Moon) = single Paksha
        cc = c["ayana"] if p == "Su" else c["paksha"] if p == "Mo" else c["cheshta"]
        u = c["uchcha"]
        c["ishta"] = math.sqrt(max(0.0, u * cc))
        c["kashta"] = math.sqrt(max(0.0, (60.0 - u) * (60.0 - cc)))
    derived = {"nature": nature, "tribhaga": (tri_period, tri_k), "abda": abda, "masa": masa,
               "vara": vara, "hora": hora, "hora_index": hora_k, "yuddha": pairs}
    return out, derived


# ---------------------------------------------------------------------------
# Public API (docs/ARCHITECTURE.md canonical dump)
# ---------------------------------------------------------------------------

def ashtakavarga(case, settings=None):
    """{bav: {Su..Sa: [12]}, sav: [12]} from D1 signs of Su..Sa and the Lagna (strength.md A3)."""
    inp = chart_inputs(case, settings)
    signs = {p: sign_of(inp["sid"][p]) for p in PLANETS}
    signs["La"] = sign_of(inp["asc"])
    s = _settings(settings)
    res = bav_from_signs(signs, s["strength.ashtakavarga.bavVariant"])
    return {"bav": res["bav"], "sav": res["sav"]}


def shadbala(case, settings=None):
    """{Su..Sa: {sthana, dig, kala, cheshta, naisargika, drik, total_rupas}} (virupas; total in rupas)."""
    inp = chart_inputs(case, settings)
    comps, _ = shadbala_from_inputs(inp, settings)
    return {p: {"sthana": c["sthana"], "dig": c["dig"], "kala": c["kala"], "cheshta": c["cheshta"],
                "naisargika": c["naisargika"], "drik": c["drik"], "total_rupas": c["rupas"]}
            for p, c in comps.items()}


def dump(case, settings=None):
    """The two strength-owned keys of the canonical dump."""
    return {"ashtakavarga": ashtakavarga(case, settings), "shadbala": shadbala(case, settings)}


if __name__ == "__main__":
    import json
    import sys
    c = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {
        "id": "V2", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}
    print(json.dumps(dump(c), indent=1))
