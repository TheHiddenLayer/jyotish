"""Independent oracle: special points and argalā (plan package E9, "+O"), and the `points-ext` cross-check section.

Written only from docs/spec/points.md (cited as P §x) and the external vectors of test/fixtures/external/E9.json, with
the helpers the spec names: astro-core norm (astro.norm, AC §1.4), splitLongitude / partIndex (vargas.py, V §1.2-§1.3),
the single Parāśarī sign lords (dignity.LORD, JM §1), Mercury's natural nature (functional.chart_natures, functional
§1.3 with the normative distance abs(λg − λMe), which strength §B0.3 also uses since its change F4; P §7.3), the D1
Ārūḍha Lagna (jaimini.arudhas, JM §7) and the chart positions and Lagna (astro.chart_bodies, astro.lagna). The
TypeScript sources of the package (src/engine/specialPoints.ts, argala.ts, dumpExt/points.ts) were NOT read
(N-version discipline, plan-fixes §0.2 rule 2); step 3 (reconciliation) compared outputs only, P §15.

Sign index s: 0 = Aries .. 11 = Pisces. Nakshatra index: 0 = Aśvinī .. 26 = Revatī. Planet codes Su Mo Ma Me Ju Ve
Sa Ra Ke (PLANET_IDS order); point codes add As (Lagna).

Every float formula is the exact float64 expression of the spec, evaluated left to right as written (P §0.2 "Float
determinism"): 280 / 3 and 560 / 3 are the constants, D9 / D3 come from partIndex, the 64th navāṃśa and 22nd drekkāṇa
use the +3 / +7 form, never the varga of λ + 210°.
"""

import math

import astro
import dump_settings
import functional
import jaimini
import vargas as V
from dignity import LORD

# ---------------------------------------------------------------------------------------------
# P §0.2 conventions
# ---------------------------------------------------------------------------------------------

PLANET_IDS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
POINT_IDS = ["As"] + PLANET_IDS  # P §6 / §8: the ten Puṣkara keys, Lagna first

VIMSHOTTARI_ORDER = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"]  # P §0.2 (Aśvinī -> Ke)

KALA = {"Su": 30, "Mo": 16, "Ma": 6, "Me": 8, "Ju": 10, "Ve": 12, "Sa": 1}  # P §1.1 [V UK p. 97]

YOGI_ADD = 280 / 3  # P §0.2: 93°20', float64 93.33333333333333
AVAYOGI_ADD = 560 / 3  # P §0.2: 186°40', float64 186.66666666666666

# P §6: 0-based navāṃśa indices of the Puṣkara navāṃśas by element (s mod 4)
PUSHKARA_SET = {
    0: (6, 8),  # fire Ar Le Sg: 7th and 9th navāṃśa
    1: (2, 4),  # earth Ta Vi Cp: 3rd and 5th
    2: (5, 7),  # air Ge Li Aq: 6th and 8th
    3: (0, 2),  # water Cn Sc Pi: 1st and 3rd
}

# P §7.2: entries per reference, in order: (argalā house n, obstruction house m, rule id, secondary); the vipareeta
# entry [3, 11] is appended separately from VIPAREETA_HOUSES (P §7.2 entry 5)
ARGALA_PAIRS = [
    (2, 12, "points.argala.primary", False),
    (4, 10, "points.argala.primary", False),
    (11, 3, "points.argala.primary", False),
    (5, 9, "points.argala.secondary", True),
]
VIPAREETA_RULE = "points.argala.vipareeta"
VIPAREETA_HOUSES = (3, 11)  # P §7.2 entry 5: the 3rd's malefics give; the 11th obstructs (North Star; P §10 D-18)
VIPAREETA_MIN = 3  # P §7.3: "3 or more" natural malefics in the 3rd

ALWAYS_MALEFIC = ("Su", "Ma", "Sa", "Ra", "Ke")  # P §7.3: the nodes always malefic
ALWAYS_BENEFIC = ("Ju", "Ve")

# ---------------------------------------------------------------------------------------------
# Settings (P §0.4; consumed: core.nodes.type AC §3, strength.common.* functional §1.3 (P §7.3), jaimini arudha keys
# JM §7)
# ---------------------------------------------------------------------------------------------

DEFAULTS = {
    "points.avayogi": "plus186d40",
    "points.argala.ketuReversal": False,
    "points.argala.rahuReversal": False,
    "points.argala.tieBreak": "none",
    "core.nodes.type": "mean",
    "strength.common.mercuryRule": "majority",
    "strength.common.mercuryTieRule": "nearest",
    "strength.common.nodesCountForMercury": True,
    "jaimini.arudha.exceptions": "bphs",
    "jaimini.arudha.coLord": "pvrStrength",
}

CHOICES = {
    "points.avayogi": ("plus186d40", "sixthNakshatra"),
    "points.argala.tieBreak": ("none",),
    "core.nodes.type": ("mean", "true"),
    "strength.common.mercuryRule": ("majority", "anyMalefic"),
    "strength.common.mercuryTieRule": ("nearest", "benefic", "malefic"),
    "jaimini.arudha.exceptions": ("bphs", "none"),
    "jaimini.arudha.coLord": ("pvrStrength", "parashariSingle"),
}
BOOLS = ("points.argala.ketuReversal", "points.argala.rahuReversal", "strength.common.nodesCountForMercury")

# py/dump_settings.py: the calc-patch leaves the `points-ext` section implements, exactly the leaves of the P §9
# variant sweep (oracle/variants/points.json). Any other leaf nulls the section (never a silent default).
VARIANTS = {"points-ext": [
    "core.nodes.type",
    "points.argala.ketuReversal",
    "points.argala.rahuReversal",
    "points.avayogi",
    "strength.common.mercuryRule",
    "strength.common.mercuryTieRule",
    "strength.common.nodesCountForMercury",
]}


def settings(overrides=None):
    """DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides` ({path: value});
    validated."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("points oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in CHOICES.items():
        if s[k] not in allowed:
            raise ValueError("points oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("points oracle: %s must be a boolean, got %r" % (k, s[k]))
    return s


# ---------------------------------------------------------------------------------------------
# P §0.2 helpers
# ---------------------------------------------------------------------------------------------

norm = astro.norm  # AC §1.4


def split(lon):
    """V §1.2 splitLongitude: (s 0..11, d in [0, 30))."""
    return V.split_longitude(lon)


def sign_of(lon):
    return split(lon)[0]


def nak(lon):
    """P §0.2: floor((norm(λ) * 27) / 360), 0 = Aśvinī .. 26 = Revatī."""
    return int(math.floor((norm(lon) * 27) / 360))


def nak_lord(n):
    """P §0.2: VIMSHOTTARI_ORDER[n mod 9]."""
    return VIMSHOTTARI_ORDER[n % 9]


def sign_lord(s):
    """P §0.2: the single Parāśarī lord (Sc -> Ma, Aq -> Sa; never a node)."""
    return LORD[s % 12]


def kth(x, n):
    """P §0.2: the n-th sign from x, inclusive, zodiacal."""
    return (x + n - 1) % 12


def kth_rev(x, n):
    """P §0.2: the n-th sign from x, inclusive, anti-zodiacal, in 0..11."""
    return (x - (n - 1)) % 12


def d9_sign(lon):
    """P §0.3 D9(λ): (start9(s) + partIndex(d, 9)) mod 12 with start9 = 9s mod 12 (vargas §2)."""
    s, d = split(lon)
    return ((9 * s) % 12 + V.part_index(d, 9)) % 12


def d3p_sign(lon):
    """P §0.3 D3P(λ): the Parāśarī drekkāṇa (s + 4 * partIndex(d, 3)) mod 12, whatever vargas.d3.method is."""
    s, d = split(lon)
    return (s + 4 * V.part_index(d, 3)) % 12


# ---------------------------------------------------------------------------------------------
# P §1 Indu Lagna
# ---------------------------------------------------------------------------------------------


def indu_from_signs(lagna_sign, moon_sign):
    """P §1.1 and §1.4: {sign, k, r, ninthFromLagna: {sign, lord, kala}, ninthFromMoon: {...}}."""
    s9l = (lagna_sign + 8) % 12
    s9m = (moon_sign + 8) % 12
    l9, m9 = sign_lord(s9l), sign_lord(s9m)
    k = KALA[l9] + KALA[m9]
    r = k % 12
    if r == 0:
        r = 12
    return {
        "sign": (moon_sign + r - 1) % 12,
        "k": k,
        "r": r,
        "ninthFromLagna": {"sign": s9l, "lord": l9, "kala": KALA[l9]},
        "ninthFromMoon": {"sign": s9m, "lord": m9, "kala": KALA[m9]},
    }


def indu(lagna_lon, moon_lon):
    """P §1: the sign (§1.1) and, labelled points.indu.moonDegree, the longitude 30 * sign + dMo (§1.3), kept inside
    the Indu sign by the §1.3 [IMPL] guard (the float sum can round up to 30 * (sign + 1) when dMo is within an ulp of
    30 and the Indu sign is in a higher binade than the Moon's, e.g. Moon 29.999999999999996 (Ar), IL Cn -> 120.0)."""
    moon_sign, d_mo = split(moon_lon)
    out = indu_from_signs(sign_of(lagna_lon), moon_sign)
    lon = 30 * out["sign"] + d_mo
    if lon >= 30 * (out["sign"] + 1):  # P §1.3 guard
        lon = 30 * (out["sign"] + 1) - 1e-12
    out["lon"] = lon
    out["ruleId"] = "points.indu.kala"
    out["degreeRule"] = "points.indu.moonDegree"
    return out


# ---------------------------------------------------------------------------------------------
# P §2 Bhṛgu Bindu
# ---------------------------------------------------------------------------------------------


def bhrigu_bindu(rahu_lon, moon_lon):
    """P §2: arc = norm(λMo − λRa) (forward arc), lon = norm(λRa + arc / 2)."""
    arc = norm(moon_lon - rahu_lon)
    lon = norm(rahu_lon + arc / 2)
    return {"sign": sign_of(lon), "lon": lon, "arc": arc, "ruleId": "points.bhriguBindu.forwardArc"}


# ---------------------------------------------------------------------------------------------
# P §3 Yogī, Duplicate Yogī, Avayogī
# ---------------------------------------------------------------------------------------------


def yogi(sun_lon, moon_lon):
    """P §3.1-§3.2: Yogī point Su + Mo + 280/3 (in that order), its nakshatra lord and the lord of its sign."""
    lon = norm(sun_lon + moon_lon + YOGI_ADD)
    s = sign_of(lon)
    n = nak(lon)
    return {"sign": s, "lon": lon, "nakshatra": n, "yogiPlanet": nak_lord(n), "duplicateYogi": sign_lord(s),
            "ruleId": "points.yogi.plus93d20"}


def avayogi(yogi_rec, rule="plus186d40"):
    """P §3.3: plus186d40 -> the point Yogī + 560/3; sixthNakshatra -> no point, the 6th nakshatra (inclusive)."""
    if rule == "plus186d40":
        lon = norm(yogi_rec["lon"] + AVAYOGI_ADD)
        n = nak(lon)
        return {"sign": sign_of(lon), "lon": lon, "nakshatra": n, "avayogiPlanet": nak_lord(n),
                "ruleId": "points.avayogi.plus186d40"}
    if rule == "sixthNakshatra":
        n = (yogi_rec["nakshatra"] + 5) % 27
        return {"sign": None, "lon": None, "nakshatra": n, "avayogiPlanet": nak_lord(n),
                "ruleId": "points.avayogi.sixthNakshatra"}
    raise ValueError("points oracle: unknown points.avayogi %r" % (rule,))


# ---------------------------------------------------------------------------------------------
# P §4 Bīja and Kṣetra sphuṭa
# ---------------------------------------------------------------------------------------------


def beeja(lons):
    """P §4: norm((λSu + λVe) + λJu)."""
    lon = norm(lons["Su"] + lons["Ve"] + lons["Ju"])
    return {"sign": sign_of(lon), "lon": lon, "ruleId": "points.sphuta.beeja"}


def kshetra(lons):
    """P §4: norm((λMo + λMa) + λJu)."""
    lon = norm(lons["Mo"] + lons["Ma"] + lons["Ju"])
    return {"sign": sign_of(lon), "lon": lon, "ruleId": "points.sphuta.kshetra"}


# ---------------------------------------------------------------------------------------------
# P §5 64th navāṃśa and 22nd drekkāṇa (points.khara.parashari)
# ---------------------------------------------------------------------------------------------


def khara(lon):
    """P §5: navamsa64 = (D9(λ) + 3) mod 12, drekkana22 = (D3P(λ) + 7) mod 12, each with its single lord."""
    n64 = (d9_sign(lon) + 3) % 12
    d22 = (d3p_sign(lon) + 7) % 12
    return {"navamsa64": {"sign": n64, "lord": sign_lord(n64)}, "drekkana22": {"sign": d22, "lord": sign_lord(d22)}}


# ---------------------------------------------------------------------------------------------
# P §6 Puṣkara navāṃśa
# ---------------------------------------------------------------------------------------------


def pushkara(lon):
    """P §6: partIndex(d, 9) in the element's set (the same partIndex as the displayed D9)."""
    s, d = split(lon)
    return V.part_index(d, 9) in PUSHKARA_SET[s % 4]


# ---------------------------------------------------------------------------------------------
# P §7 Argalā
# ---------------------------------------------------------------------------------------------


MERCURY_KEYS = ("strength.common.mercuryRule", "strength.common.mercuryTieRule",
                "strength.common.nodesCountForMercury")


def malefics(lons, s=None):
    """P §7.3 malefic(p) for Su..Ke: Su Ma Sa Ra Ke malefic; Ju Ve benefic; Mo malefic iff not waxing, waxing iff
    norm(λMo − λSu) < 180 (180 exactly = waning); Me by functional §1.3 under strength.common.* (functional.py, the
    oracle of the canonical restatement of strength §B0.3: its `nearest` tie-break uses the normative distance
    d(g) = abs(λg − λMe), compared exactly, as strength §B0.3 since its change F4, functional §1.2; the |signedDiff|
    form of B0.3's earlier wording can merge two distances one ulp apart into a false equidistant tie)."""
    s = s or settings()
    out = {p: True for p in ALWAYS_MALEFIC}
    out.update({p: False for p in ALWAYS_BENEFIC})
    out["Mo"] = not (norm(lons["Mo"] - lons["Su"]) < 180)
    nat = functional.chart_natures({p: lons[p] for p in PLANET_IDS}, {k: s[k] for k in MERCURY_KEYS})
    out["Me"] = nat["Me"]["nature"] == functional.MALEFIC
    return {p: out[p] for p in PLANET_IDS}


def occupants(signs, sign):
    """P §0.3 occ(S): the grahas Su..Ke in sign S, in PLANET_IDS order (Lagna and other points never occupy)."""
    return [p for p in PLANET_IDS if p in signs and signs[p] == sign]


def reversal_mode(ketu_rev, rahu_rev):
    """P §8 ArgalaResult.reversal: 'none' | 'ketu' | 'nodes' (rahuReversal has no effect without ketuReversal)."""
    if not ketu_rev:
        return "none"
    return "nodes" if rahu_rev else "ketu"


def reversal(ref_occ, ketu_rev, rahu_rev):
    """P §7.4: (reversed, reversedBy) for a reference whose sign holds `ref_occ`."""
    has_ke, has_ra = "Ke" in ref_occ, "Ra" in ref_occ
    rev = bool(ketu_rev and (has_ke or (rahu_rev and has_ra)))
    by = None
    if rev and has_ke:
        by = "Ke"
    elif rev and has_ra:
        by = "Ra"
    return rev, by


def count(ref_sign, n, rev):
    """P §7.3 cnt(R, n)."""
    return kth_rev(ref_sign, n) if rev else kth(ref_sign, n)


def outcome(g, o):
    """P §7.5 (tieBreak 'none': a tie is reported, strength is not compared)."""
    if g == 0:
        return "none"
    if o == 0 or g > o:
        return "argala"
    if g == o:
        return "tie"
    return "obstructed"


def argala_reference(ref_sign, signs, malefic, ketu_rev=False, rahu_rev=False):
    """P §7.2-§7.5 for one reference sign R. signs = {planet: D1 sign} of Su..Ke; malefic = {planet: bool}.

    Returns {sign, reversed, reversedBy, entries[5]}, each entry {houses, signs, givers, obstructors, counts, rule,
    outcome, secondary}."""
    rev, by = reversal(occupants(signs, ref_sign), ketu_rev, rahu_rev)
    s3 = count(ref_sign, 3, rev)
    occ3 = occupants(signs, s3)
    mal3 = [p for p in occ3 if malefic[p]]
    vip = len(mal3) >= VIPAREETA_MIN
    entries = []
    for n, m, rule, secondary in ARGALA_PAIRS:
        sn, sm = count(ref_sign, n, rev), count(ref_sign, m, rev)
        givers = occupants(signs, sn)
        obstructors = occupants(signs, sm)
        if n == 11 and vip:
            # PVR: the malefics give argalā "instead of virodhargala" (stated outright only by PVR; P §10 D-13,
            # DISPUTED; Santhanam's p. 314 gloss is ambiguous, P §7.1); benefics still obstruct
            obstructors = [p for p in occ3 if not malefic[p]]
        entries.append(_entry([n, m], [sn, sm], givers, obstructors, rule, secondary))
    # P §7.3 entry 5: vipareeta from the 3rd (3+ malefics), obstructed by every graha in the 11th. Authority: North
    # Star §2.11 alone; JUS-SB and P. S. Sastri (PSS) say it has no obstruction, Santhanam's note is ambiguous
    # (P §7.1). P §10 D-18, DISPUTED.
    n, m = VIPAREETA_HOUSES
    s11 = count(ref_sign, m, rev)
    entries.append(_entry([n, m], [s3, s11], mal3 if vip else [], occupants(signs, s11), VIPAREETA_RULE, False))
    return {"sign": ref_sign, "reversed": rev, "reversedBy": by, "entries": entries}


def _entry(houses, signs, givers, obstructors, rule, secondary):
    g, o = len(givers), len(obstructors)
    return {"houses": houses, "signs": signs, "givers": list(givers), "obstructors": list(obstructors),
            "counts": {"givers": g, "obstructors": o}, "rule": rule, "outcome": outcome(g, o), "secondary": secondary}


def argala(lagna_sign, al_sign, signs, malefic, ketu_rev=False, rahu_rev=False):
    """P §7.2 / §8 ArgalaResult: references houses 1..12 (R_n = (lagnaSign + n − 1) mod 12), then 'AL'."""
    refs = [(n, kth(lagna_sign, n)) for n in range(1, 13)] + [("AL", al_sign)]
    by_ref = []
    for label, r in refs:
        rec = argala_reference(r, signs, malefic, ketu_rev, rahu_rev)
        by_ref.append(dict({"reference": label}, **rec))
    return {"reversal": reversal_mode(ketu_rev, rahu_rev), "byReference": by_ref}


# ---------------------------------------------------------------------------------------------
# Whole chart (P §8) and the dump section (P §9)
# ---------------------------------------------------------------------------------------------


def chart_positions(jd_ut, lat, lon, alt=0.0, s=None, sky_overrides=None):
    """(lons {Su..Ke}, ascendant) of the chart under the sky settings (AC §2-§5): sidereal mode from the case, Rahu by
    core.nodes.type (P §0.3), Ketu = norm(Ra + 180)."""
    s = s or settings()
    ov = {"core.nodes.type": s["core.nodes.type"]}
    ov.update(sky_overrides or {})
    sky = astro.sky_settings(ov)
    b = astro.chart_bodies(jd_ut, lat, lon, alt, sky)
    return {p: b[p]["lon"] for p in PLANET_IDS}, astro.lagna(jd_ut, lat, lon)


def al_sign_of(asc_lon, lons, s=None):
    """P §0.3 alSign: the D1 Ārūḍha Lagna (A1) under the jaimini arudha settings (JM §7)."""
    s = s or settings()
    return jaimini.arudhas(asc_lon, lons, exceptions=s["jaimini.arudha.exceptions"],
                           co_lord=s["jaimini.arudha.coLord"])["A1"]


def compute(lons, asc_lon, s=None, al_sign=None):
    """P §8: {points: PointsResult, argala: ArgalaResult} from the D1 longitudes of Su..Ke and the Lagna."""
    s = s or settings()
    if al_sign is None:
        al_sign = al_sign_of(asc_lon, lons, s)
    y = yogi(lons["Su"], lons["Mo"])
    bb = bhrigu_bindu(lons["Ra"], lons["Mo"])
    bb["nodeType"] = s["core.nodes.type"]
    all_lons = dict(lons, As=asc_lon)
    points = {
        "indu": indu(asc_lon, lons["Mo"]),
        "bhriguBindu": bb,
        "yogi": y,
        "avayogi": avayogi(y, s["points.avayogi"]),
        "beeja": beeja(lons),
        "kshetra": kshetra(lons),
        "khara": {"As": khara(asc_lon), "Mo": khara(lons["Mo"])},
        "pushkara": {p: pushkara(all_lons[p]) for p in POINT_IDS},
    }
    signs = {p: sign_of(lons[p]) for p in PLANET_IDS}
    arg = argala(sign_of(asc_lon), al_sign, signs, malefics(lons, s),
                 s["points.argala.ketuReversal"], s["points.argala.rahuReversal"])
    return {"points": points, "argala": arg}


def ext_section(res):
    """P §9 `points-ext` shape from a compute() result (keys in the spec's order)."""
    p = res["points"]
    i, bb, y, a = p["indu"], p["bhriguBindu"], p["yogi"], p["avayogi"]
    return {
        "indu": {"sign": i["sign"], "lon": i["lon"], "k": i["k"], "r": i["r"],
                 "ninthFromLagna": dict(i["ninthFromLagna"]), "ninthFromMoon": dict(i["ninthFromMoon"])},
        "bhriguBindu": {"sign": bb["sign"], "lon": bb["lon"], "arc": bb["arc"]},
        "yogi": {"sign": y["sign"], "lon": y["lon"], "nakshatra": y["nakshatra"], "planet": y["yogiPlanet"],
                 "duplicate": y["duplicateYogi"]},
        "avayogi": {"sign": a["sign"], "lon": a["lon"], "nakshatra": a["nakshatra"], "planet": a["avayogiPlanet"]},
        "beeja": {"sign": p["beeja"]["sign"], "lon": p["beeja"]["lon"]},
        "kshetra": {"sign": p["kshetra"]["sign"], "lon": p["kshetra"]["lon"]},
        "khara": {x: {"navamsa64": dict(p["khara"][x]["navamsa64"]), "drekkana22": dict(p["khara"][x]["drekkana22"])}
                  for x in ("As", "Mo")},
        "pushkara": {x: p["pushkara"][x] for x in POINT_IDS},
        "argala": [
            {"reference": r["reference"], "sign": r["sign"], "reversed": r["reversed"], "reversedBy": r["reversedBy"],
             "entries": [{"houses": list(e["houses"]), "signs": list(e["signs"]), "givers": list(e["givers"]),
                          "obstructors": list(e["obstructors"]), "rule": e["rule"], "outcome": e["outcome"]}
                         for e in r["entries"]]}
            for r in res["argala"]["byReference"]
        ],
    }


def points_ext(case):
    """ARCHITECTURE "Extension registry" entry for "points-ext" (P §9): the case's chart under dump_settings.calc
    (read inside dump_settings.case_scope; dump.py has already rejected any leaf outside VARIANTS)."""
    s = settings()
    astro.init()
    alt = float(case.get("alt", 0.0) or 0.0)
    lons, asc = chart_positions(case["jd_ut"], case["lat"], case["lon"], alt, s)
    return ext_section(compute(lons, asc, s))
