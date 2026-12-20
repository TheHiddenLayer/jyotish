"""Independent oracle: the "strength-ext" cross-check section (docs/ARCHITECTURE.md "Extension: strength-ext").

Written only from docs/spec/strength.md (cited S §x), docs/spec/vargas.md (V §x), docs/spec/jaimini-misc.md (JM §x)
and docs/spec/astro-core.md (AC §x), on top of the existing oracle modules (astro, vargas, dignity_jaimini,
strength). Default settings throughout unless a function takes an explicit option.

Public entry point:

    strength_ext(case) -> dict   (the "strength-ext" object of the canonical dump)

Sections (see ARCHITECTURE for the exact JSON contract):
    vimshopaka            V §7      4 schemes x Su..Sa
    bhava_bala            S §B9     12 bhavas with components (null when S §B3.0 does not hold)
    ishta_kashta          S §B8     Su..Sa (geometric, DEFAULT; C(Sun), C(Moon) of S §B8 as revised by E7b; null
                                    with Shadbala when S §B3.0 does not hold)
    ashtakavarga_reduced  S §A4-A6  trikona / ekadhipatya rows, rasi / graha / shodhya pindas
    vargas_all            V §2, §4  24 vargas x (Su..Ke, As), default methods
    avasthas              JM §11    baladi + jagradadi for Su..Ke
    tara                  JM §10.2  Su..Ke counted from the Moon's (janma) nakshatra
    drishti_virupas       S §B0.4   7 aspecting (Su..Sa) x 10 aspected (Su..Ke, As)
    rasi_drishti          JM §5     12x12 sign matrix + body matrix
    special_lagnas        JM §8.4-8.6  varnada (sign), sree, pranapada (longitudes)
    upapada               JM §7     UL sign (A12, DEFAULT upapadaHouse twelfth)
    karakas               JM §6     eight, sevenNoPitri, sevenMatruPutraSame
"""

import math

import astro
import dignity_jaimini as dj
import strength as S
import vargas as V

# Calc-settings variants (docs/ARCHITECTURE.md "dump_settings.calc"): the leaves of S CALC_PATHS. Bhava bala's
# adhipati is a Shadbala total and its drishti uses the B0.3 natures and B6 weights; ishta_kashta reads
# `strength.ishtaKashta.method`; the birth-time class reads `strength.bhavaBala.twilightMinutes`; `core.sunrise.*` also
# moves `special_lagnas`, which reads the same sunrise settings.
EXT_PATHS = dict(S.CALC_PATHS)
VARIANTS = {"strength-ext": sorted(EXT_PATHS)}

SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
NINE = SEVEN + ["Ra", "Ke"]
POINTS = NINE + ["As"]
LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]

# Every varga of V §2 (Shodashavarga) and V §4 (extra), default methods.
ALL_VARGAS = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D16", "D20", "D24",
              "D27", "D30", "D40", "D45", "D60", "D81", "D108", "D144", "D150"]


def norm360(x):
    """S §0 norm360 (x - 360*floor(x/360), 360 -> 0)."""
    return S.norm360(x)


def fold(x):
    """S §0 fold."""
    return S.fold(x)


# =============================================================================================
# V §7 Vimshopaka bala
# =============================================================================================

# V §7.1 weights. Saptavarga DEFAULT `santhanamTable`; alternative `chapter6Order`.
VIMSHOPAKA_WEIGHTS = {
    "shadvarga": {"D1": 6, "D2": 2, "D3": 4, "D9": 5, "D12": 2, "D30": 1},
    "saptavarga": {"D1": 5, "D2": 2, "D3": 3, "D7": 1, "D9": 2.5, "D12": 4.5, "D30": 2},
    "dasavarga": {"D1": 3, "D2": 1.5, "D3": 1.5, "D7": 1.5, "D9": 1.5, "D10": 1.5, "D12": 1.5, "D16": 1.5,
                  "D30": 1.5, "D60": 5},
    "shodasavarga": {"D1": 3.5, "D2": 1, "D3": 1, "D4": 0.5, "D7": 0.5, "D9": 3, "D10": 0.5, "D12": 0.5,
                     "D16": 2, "D20": 0.5, "D24": 0.5, "D27": 0.5, "D30": 1, "D40": 0.5, "D45": 0.5, "D60": 4},
}
SAPTAVARGA_CHAPTER6 = {"D1": 5, "D2": 2, "D3": 3, "D7": 2.5, "D9": 4.5, "D12": 2, "D30": 1}
SCHEMES = ["shadvarga", "saptavarga", "dasavarga", "shodasavarga"]

# V §7.2 varga vishwa by relation of the planet to the varga sign's lord.
OWN = "OWN"
VISHWA = {OWN: 20.0, dj.GREAT_FRIEND: 18.0, dj.FRIEND: 15.0, dj.NEUTRAL: 10.0, dj.ENEMY: 7.0,
          dj.GREAT_ENEMY: 5.0}


def scheme_weights(scheme, saptavarga_weights="santhanamTable"):
    if scheme == "saptavarga" and saptavarga_weights == "chapter6Order":
        return SAPTAVARGA_CHAPTER6
    return VIMSHOPAKA_WEIGHTS[scheme]


def vimshopaka_from_relations(scheme, relations, saptavarga_weights="santhanamTable"):
    """V §7.3 with the relation per varga given: relations = {varga: OWN | panchadha label}.

    Sum in the weight-table order (V §7.1 row order) of weight * vishwa / 20.
    """
    w = scheme_weights(scheme, saptavarga_weights)
    total = 0.0
    for v in ALL_VARGAS:
        if v in w:
            total += w[v] * VISHWA[relations[v]] / 20.0
    return total


def varga_relation(p, varga_sign, d1_signs):
    """V §7.2: OWN if the varga sign's lord is p, else the natal compound (panchadha) relation p -> lord
    (natural + temporary from D1 signs, JM §3.3), the same for every varga."""
    lord = LORD[varga_sign]
    if lord == p:
        return OWN
    return dj.panchadha(p, lord, d1_signs)


def vimshopaka(lons, saptavarga_weights="santhanamTable"):
    """{scheme: {Su..Sa: points}} from sidereal longitudes (DEFAULT dignityMode ownOrRelationship,
    includeNodes false, horaSpecial off)."""
    d1 = {p: V.varga_sign(lons[p], "D1") for p in SEVEN}
    out = {}
    for scheme in SCHEMES:
        w = scheme_weights(scheme, saptavarga_weights)
        out[scheme] = {}
        for p in SEVEN:
            rel = {v: varga_relation(p, V.varga_sign(lons[p], v), d1) for v in w}
            out[scheme][p] = vimshopaka_from_relations(scheme, rel, saptavarga_weights)
    return out


# =============================================================================================
# S §B0.4 drishti value (with the `bphsVerse` model and the JM §4.2 interval convention for tests)
# =============================================================================================


def drishti_value(a, aspecting, model="bphsAdditive", closed="lower"):
    """Aspect value in virupas. a = norm360(lambda_aspected - lambda_aspecting).

    model: "bphsAdditive" (S §B0.4 DEFAULT) | "bphsVerse" (S §B0.4 alternative = JM §4.2).
    closed: "lower" = bands [lo, hi) (S §B0.4); "upper" = bands (lo, hi] (JM §4.2 table).
    """
    if model == "bphsAdditive" and closed == "lower":
        return S.drishti_value(a, aspecting)
    a = norm360(a)

    def inb(lo, hi):
        return (lo <= a < hi) if closed == "lower" else (lo < a <= hi)

    if inb(30, 60):
        v = (a - 30.0) / 2.0
    elif inb(60, 90):
        v = (a - 60.0) + 15.0
    elif inb(90, 120):
        v = (120.0 - a) / 2.0 + 30.0
    elif inb(120, 150):
        v = 150.0 - a
    elif inb(150, 180):
        v = 2.0 * (a - 150.0)
    elif inb(180, 300):
        v = (300.0 - a) / 2.0
    else:
        v = 0.0
    if model == "bphsAdditive":
        if aspecting == "Ma" and (inb(90, 120) or inb(210, 240)):
            v += 15.0
        elif aspecting == "Ju" and (inb(120, 150) or inb(240, 270)):
            v += 30.0
        elif aspecting == "Sa" and (inb(60, 90) or inb(270, 300)):
            v += 45.0
        return v
    if model != "bphsVerse":
        raise ValueError(model)
    if aspecting == "Sa":
        if inb(30, 60):
            v = 2.0 * (a - 30.0)
        elif inb(60, 90):
            v = 60.0 - (a - 60.0) / 2.0
        elif inb(240, 270):
            v = (a - 240.0) + 30.0
        elif inb(270, 300):
            v = 2.0 * (300.0 - a)
    elif aspecting == "Ma":
        if inb(60, 90):
            v = 1.5 * (a - 60.0) + 15.0
        elif inb(90, 120):
            v = 60.0 - (a - 90.0)
        elif inb(180, 210):
            v = 60.0
        elif inb(210, 240):
            v = 60.0 - (a - 210.0)
    elif aspecting == "Ju":
        if inb(90, 120):
            v = (a - 90.0) / 2.0 + 45.0
        elif inb(210, 240):
            v = (a - 210.0) / 2.0 + 45.0
        elif inb(120, 150):
            v = 60.0 - (a - 120.0)
        elif inb(240, 270):
            v = 60.0 - (a - 240.0)
    return v


def drishti_matrix(lons):
    """{aspecting Su..Sa: {aspected Su..Ke, As: D(norm360(aspected - aspecting), aspecting)}} (S §B0.4 DEFAULT)."""
    return {y: {x: S.drishti_value(norm360(lons[x] - lons[y]), y) for x in POINTS} for y in SEVEN}


# =============================================================================================
# S §B9 Bhava bala
# =============================================================================================

SIRSHODAYA = {2, 4, 5, 6, 7, 10}   # Ge Le Vi Li Sc Aq (S §B9.4)
PRISHTODAYA = {0, 1, 3, 8, 9}      # Ar Ta Cn Sg Cp
DUAL = {2, 5, 8, 11}               # twilightSigns DEFAULT "dual"
TWILIGHT_MINUTES = 24.0            # S §B9.4 bhavaBala.twilightMinutes


def dig_class(m):
    """S §B9.3 class of a madhya longitude."""
    s, d = S.split_longitude(m)
    if s in (2, 5, 6, 10) or (s == 8 and d < 15.0):
        return "nara"
    if s in (0, 1, 4) or (s == 9 and d < 15.0) or (s == 8 and d >= 15.0):
        return "chatushpada"
    if s in (3, 7):
        return "keeta"
    return "jalachara"   # Cp [15, 30), Pi


def bhava_dig(m, asc, mc):
    """S §B9.3: fold(m - ref)/3 with ref Desc / Nadir / Asc / MC by class."""
    ref = {"nara": asc + 180.0, "chatushpada": mc + 180.0, "keeta": asc, "jalachara": mc}[dig_class(m)]
    return fold(m - ref) / 3.0


def bhava_drishti(m, sid, nature, jup_mer_full=True):
    """S §B9.2 drik_on_point(m), weights as S §B6."""
    total = 0.0
    for y in SEVEN:
        w = 1.0 if (jup_mer_full and y in ("Ju", "Me")) else 0.25
        total += nature[y] * w * S.drishti_value(norm360(m - sid[y]), y)
    return total


def sandhis(madhyas):
    """S §B9.1: sandhi(h-1, h) = midpoint of madhyas h-1 and h, going forward on the circle.

    Returns list start[h] for h = 0..11 (0-based bhava index): start of bhava h."""
    out = []
    for h in range(12):
        prev = madhyas[(h - 1) % 12]
        out.append(norm360(prev + norm360(madhyas[h] - prev) / 2.0))
    return out


def in_span(x, start, end):
    """Half-open arc [start, end) going forward (S §B9.1)."""
    return norm360(x - start) < norm360(end - start)


def birth_period(jd, sunrise, sunset, next_sunrise, twilight_minutes=TWILIGHT_MINUTES):
    """S §B9.4 birth-time class (revised by E7b): w = twilightMinutes/1440 d; 'twilight' iff |t - sr| < w or
    |t - ss| < w or (nsr exists and |t - nsr| < w), strict and checked first; else 'day' iff t < ss; else 'night'.
    The nsr term is skipped when there is no next sunrise (a day birth before a polar night, S §B3.0)."""
    return S.birth_time_class(jd, sunrise, sunset, next_sunrise, twilight_minutes)


def day_night_points(period, sign):
    """S §B9.2 day/night row (+15)."""
    if period == "day":
        return 15.0 if sign in SIRSHODAYA else 0.0
    if period == "night":
        return 15.0 if sign in PRISHTODAYA else 0.0
    return 15.0 if sign in DUAL else 0.0


def bhava_bala_from(madhyas, sid, asc, mc, totals, nature, period, jup_mer_full=True):
    """S §B9: list of 12 bhava records. madhyas[h] = Sripati madhya of bhava h+1 (Porphyry cusps);
    totals = {Su..Sa: shadbala total in virupas}; jup_mer_full = S §B6 `drik.jupiterMercuryFull` (same weights)."""
    starts = sandhis(madhyas)
    out = []
    for h in range(12):
        m = madhyas[h]
        sg = S.sign_of(m)
        lord = LORD[sg]
        start, end = starts[h], starts[(h + 1) % 12]
        occ = 0.0
        for p in ("Ju", "Me"):
            if in_span(sid[p], start, end):
                occ += 60.0
        for p in ("Sa", "Ma", "Su"):
            if in_span(sid[p], start, end):
                occ -= 60.0
        rec = {"madhya": m, "sign": sg, "lord": lord, "dig_class": dig_class(m),
               "adhipati": totals[lord], "dig": bhava_dig(m, asc, mc),
               "drishti": bhava_drishti(m, sid, nature, jup_mer_full), "occupation": occ,
               "day_night": day_night_points(period, sg)}
        rec["total"] = rec["adhipati"] + rec["dig"] + rec["drishti"] + rec["occupation"] + rec["day_night"]
        out.append(rec)
    return out


def porphyry_madhyas(jd, lat, lon):
    """S §B9.1 DEFAULT sripati: swe_houses_ex(jd, lat, lon, 'O', SEFLG_SIDEREAL) cusps 1..12 (astro.houses: astro-core
    §2.2.1 (5) under the star-anchored modes)."""
    cusps = astro.houses(jd, lat, lon, b"O")[0]
    return [norm360(c) for c in cusps[:12]]


# =============================================================================================
# S §B8 Ishta / Kashta (DEFAULT geometric)
# =============================================================================================


def ishta_kashta(uchcha, c, method="geometric"):
    """S §B8 (S.ishta_kashta). geometric (DEFAULT): Ishta = sqrt(U*C), Kashta = sqrt((60-U)(60-C)), no clamp
    (U, C in [0, 60]). bphsRashmi: Ishta = (U + C)/2, Kashta = 60 - Ishta."""
    return S.ishta_kashta(uchcha, c, method)


def ishta_kashta_all(inp, method="geometric"):
    """Su..Sa {ishta, kashta}; needs no sunrise. U = uchcha; C (S §B8, revised by E7b, the same under both methods):
    C(Sun) = fold(sayana Sun + 90)/3, C(Moon) = fold(Mo - Su)/3 (whatever moonMode), C(Ma..Sa) = Cheshta bala."""
    sid, trop = inp["sid"], inp["trop"]
    out = {}
    for p in SEVEN:
        u = S.uchcha_bala(p, sid[p])
        c = S.ik_c(p, sid, trop, inp["jd_tt"])
        i, k = ishta_kashta(u, c, method)
        out[p] = {"ishta": i, "kashta": k}
    return out


# =============================================================================================
# JM §11 avasthas, JM §10.2 tara
# =============================================================================================

BALADI = ["BALA", "KUMARA", "YUVA", "VRIDDHA", "MRITA"]


def baladi(lon):
    """JM §11.1: k = floor(d/6); odd sign BALADI[k], even sign BALADI[4-k]."""
    s, d = S.split_longitude(lon)
    k = min(4, int(math.floor(d / 6.0)))
    return BALADI[k] if s % 2 == 0 else BALADI[4 - k]


def jagradadi(p, lon, signs):
    """JM §11.2 (relationshipMode panchadha, nodeScheme bphs47). None = UNDEFINED (node label NONE)."""
    lab = dj.dignity(p, lon, signs)
    if lab in (dj.EXALTED, dj.MOOLATRIKONA, dj.OWN_SIGN) or astro.sign_index(lon) == dj.EXALT_SIGN[p]:
        return "JAGRAT"
    if lab in (dj.GREAT_FRIEND, dj.FRIEND, dj.NEUTRAL):
        return "SWAPNA"
    if lab in (dj.ENEMY, dj.GREAT_ENEMY, dj.DEBILITATED):
        return "SUSHUPTI"
    return None


def tara(nak_janma, nak_target):
    """JM §10.2: c = ((t - j) mod 27) + 1; r = ((c - 1) mod 9) + 1 (0-based nakshatra indices in)."""
    c = ((nak_target - nak_janma) % 27) + 1
    return ((c - 1) % 9) + 1


# =============================================================================================
# Section builders
# =============================================================================================


def special_lagnas(jd, lons, asc, day):
    """JM §8.4-8.6: {varnada: sign, sree: lon, pranapada: lon}. day = the vedicDayAt record of strength.py
    (S.vedic_day_at). JM §8.7 with ghatiUnit = civil24min: varnada and pranapada need only `day.flags.ishta` (a sunrise
    t_sr <= jd with jd < (t_nsr ?? t_sr + 1 d)); otherwise they are null. Sree needs no sunrise.
    S0 = Sun at the sunrise, dmin = (jd - sunrise)*1440."""
    sree = dj.sree_lagna(lons["Mo"], asc)
    if not day["flags"]["ishta"]:
        return {"varnada": None, "sree": sree, "pranapada": None}
    s0 = astro.body(day["sunrise"], "Su")["lon"]
    dmin = (jd - day["sunrise"]) * 1440.0
    hl = dj.hora_lagna(s0, dmin)
    return {"varnada": dj.varnada_sign(astro.sign_index(asc), astro.sign_index(hl)), "sree": sree,
            "pranapada": dj.pranapada(lons["Su"], dmin)}


def _karakas(lons, scheme):
    res = dj.chara_karakas(lons, scheme)
    return {k: ("/".join(v) if v else None) for k, v in res.items()}


def ext_settings(settings=None):
    """The strength.py settings dict for this section: explicit overrides, or the dump case's calc patch for the
    EXT_PATHS leaves (validated by S._settings)."""
    return S._settings(settings if settings is not None else S.settings_from_dump(EXT_PATHS))


def strength_ext(case, settings=None):
    """The "strength-ext" object for one dump case (docs/ARCHITECTURE.md "Extension: strength-ext")."""
    s = ext_settings(settings)
    astro.init()
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    _aya, bodies = astro.positions(case)
    lons = {p: bodies[p]["lon"] for p in NINE}
    pts = dict(lons)
    pts["As"] = bodies["As"]["lon"]
    signs = {p: astro.sign_index(l) for p, l in lons.items()}
    out = {}

    out["vimshopaka"] = vimshopaka(lons)

    # --- shadbala-derived sections (strength.py pipeline) ---
    inp = S.chart_inputs(case, s)
    if inp["defined"]:   # S §B3.0: Bhava bala exists exactly when Shadbala does
        comps, _derived = S.shadbala_from_inputs(inp, s)
        totals = {p: comps[p]["total"] for p in SEVEN}
        nature = S.natures_for(inp["sid"], s)
        madhyas = porphyry_madhyas(jd, lat, lon)
        period = birth_period(jd, inp["sunrise"], inp["sunset"], inp["next_sunrise"],
                              s["strength.bhavaBala.twilightMinutes"])
        out["bhava_bala"] = {"birth_period": period,
                             "houses": bhava_bala_from(madhyas, inp["sid"], inp["asc"], inp["mc"], totals,
                                                       nature, period,
                                                       s["strength.shadbala.drik.jupiterMercuryFull"])}
    else:
        out["bhava_bala"] = None
    # S §B3.0: Ishta/Kashta are part of the Shadbala record, null with it (U and C themselves need no sunrise)
    out["ishta_kashta"] = ishta_kashta_all(inp, s["strength.ishtaKashta.method"]) if inp["defined"] else None

    # --- ashtakavarga reductions (S §A4-A6) ---
    av_signs = {p: S.sign_of(inp["sid"][p]) for p in NINE}
    av_signs["La"] = S.sign_of(inp["asc"])
    av = S.ashtakavarga_full(av_signs)
    out["ashtakavarga_reduced"] = {
        "trikona": {p: av["trikona"][p] for p in SEVEN},
        "ekadhipatya": {p: av["ekadhipatya"][p] for p in SEVEN},
        "pinda": {p: {"rasi": av["pindas"][p][0], "graha": av["pindas"][p][1], "shodhya": av["pindas"][p][2]}
                  for p in SEVEN},
    }

    out["vargas_all"] = V.vargas_for(pts, ALL_VARGAS)

    out["avasthas"] = {"baladi": {p: baladi(lons[p]) for p in NINE},
                       "jagradadi": {p: jagradadi(p, lons[p], signs) for p in NINE}}

    janma = astro.nakshatra_pada(lons["Mo"])["index"]
    out["tara"] = {p: tara(janma, astro.nakshatra_pada(lons[p])["index"]) for p in NINE}

    out["drishti_virupas"] = drishti_matrix(pts)

    psigns = {p: astro.sign_index(l) for p, l in pts.items()}
    out["rasi_drishti"] = {
        "signs": [[t in dj.rasi_aspects(s) for t in range(12)] for s in range(12)],
        "bodies": {a: {b: psigns[b] in dj.rasi_aspects(psigns[a]) for b in POINTS} for a in POINTS},
    }

    astro.init()
    # JM §8.7: the same vedicDayAt record as Shadbala (core.sunrise.* of this section's settings)
    out["special_lagnas"] = special_lagnas(jd, lons, pts["As"], inp["day"])

    out["upapada"] = dj.arudhas(pts["As"], lons)["A12"]
    out["karakas"] = {sc: _karakas(lons, sc) for sc in ("eight", "sevenNoPitri", "sevenMatruPutraSame")}
    order = ["vimshopaka", "bhava_bala", "ishta_kashta", "ashtakavarga_reduced", "vargas_all", "avasthas", "tara",
             "drishti_virupas", "rasi_drishti", "special_lagnas", "upapada", "karakas"]
    return {k: out[k] for k in order}


if __name__ == "__main__":
    import json
    import sys
    c = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {
        "id": "V2", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}
    print(json.dumps(strength_ext(c), indent=1))
