"""Independent reference implementation (N-version oracle): Ashtakavarga and Shadbala.

Written only from docs/spec/strength.md (Parts A and B), with the minimal pieces of
docs/spec/vargas.md, docs/spec/jaimini-misc.md and docs/spec/astro-core.md that it needs.
Apart from sunwin.py (the canonical sunrise windows of astro-core §6.2 Review log 7) and dump_settings.py (the
per-case calc patch), Parts A and B import no other oracle module, so that they stay independent.

IR-AV (Wave 2A, "+O"): the next bindu entry AV1, the śodhana trace AV2, the BAV offsets AV3 and their flag
`bav_offsets_hold` (AV §4.1, ruling C92, Port-C wave 4), the kakṣyā citation AV4, the `bphsLiteralText` table of
strength §A2.2 and the `av-trace-ext` cross-check section, written only from docs/spec/redesign/IR-AV.md (cited
"AV §x"); the TypeScript sources of the package (src/engine/kakshyaNext.ts, ashtakavarga.ts, dumpExt/avTrace.ts) were
NOT read. As AV §8 allows, AV1 uses transits.py's T §3.2 sample set (`grid`),
T §3.5 reference bisection (`refine`), T §6.1 `kakshya_of` and `TransitError`, and astro.py's chart positions and
Lagna (AC §2.7, §5.1); the oracle's transits.py imports this module too, which is safe because neither module reads
the other's names while it is being imported.

E7b (plan-final §5): the Part B changes of the E7b spec delta (strength §B0.3, §B3.0, §B3.2, §B3.3, §B3.4, §B3.6,
§B7, §B8, §B9.4) were implemented from the spec text and the external vectors in test/fixtures/external/E7b.json
only; the TypeScript sources and diff of package E7b were not read (N-version discipline, plan-final §2 rule 2).
- §B3.0: one sunrise context, astro-core §6.4 `vedicDayAt` (re-implemented here on sunwin.py's window primitives);
  Shadbala, Bhava bala and the context exist iff dayParts and (t < sunset or night); else one SUNRISE_POLAR warning.
- §B3.2: `strength.shadbala.paksha.moonMode` ∈ {alwaysBenefic (DEFAULT, fix round 1), ramanAshtami, byNature};
  no mode emits a warning.
- §B0.3: the Mercury `nearest` tie distance is abs(λg − λMe) (functional §1.3 step 4; fix round 1).
- §B3.0: the SUNRISE_POLAR message names what needs the missing event under `hora.mode` (fix round 1).
- §B3.4: equal horas clamped to the 24th (k = min(23, ⌊24(t − sr)⌋)); the unequal index written out.
- §B3.6: war pairs, winners and rules are those of astro-core §7.4 (the single definition, `core.grahaYuddha`),
  computed by `graha_yuddha` below from the chart's longitudes, latitudes and magnitudes; this module only adds the
  amount (`bphs` or `ramanDiameter` with P including Abda, Masa and Vara).
- §B8: C(Sun) = fold(sāyana Sun + 90)/3 and C(Moon) = fold(Mo − Su)/3 under both Ishta/Kashta methods.

Public entry points (I/O contract: docs/ARCHITECTURE.md "Cross-check canonical dump"):

    ashtakavarga(case, settings=None) -> {"bav": {Su..Sa: [12 ints]}, "sav": [12 ints]}
    shadbala(case, settings=None)     -> {Su..Sa: {sthana, dig, kala, cheshta, naisargika,
                                                    drik, total_rupas}} | None (strength §B3.0 undefined)
    strength(case, settings=None)     -> {"shadbala", "context", "warnings", ...} (the full §B3.0 result)
    av_trace_ext(case)                -> the `av-trace-ext` dump object (AV §9)

`case` = {"id", "jd_ut", "lat", "lon", "alt", "tz_offset_hours"}; lon east-positive.
Every value is computed with DEFAULT settings unless `settings` overrides a key. Inside a dump case
(dump_settings.case_scope) `settings=None` reads the case's calc patch for the leaves listed in VARIANTS.
"""

import math
import os

import swisseph as swe

import astro
import dump_settings
import sunwin
import transits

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
    # strength.md B0.3 (Mercury) and B11
    "strength.common.mercuryRule": "majority",
    "strength.common.mercuryTieRule": "nearest",
    "strength.common.nodesCountForMercury": True,
    # strength.md B3.2 (E7b fix round 1, plan D1′): DEFAULT for new settings (D21 entry from byNature at epoch 1)
    "strength.shadbala.paksha.moonMode": "alwaysBenefic",
    # strength.md B3.4
    "strength.shadbala.hora.mode": "equal",
    # strength.md B3.6 (the amount only; who is at war comes from core.grahaYuddha)
    "strength.shadbala.yuddha.method": "bphs",
    # strength.md B7
    "strength.shadbala.required": "bphs",
    # strength.md B8
    "strength.ishtaKashta.method": "geometric",
    # strength.md B9.4
    "strength.bhavaBala.twilightMinutes": 24,
    # astro-core.md 7.4.1 core.grahaYuddha (consumed by B3.6)
    "core.grahaYuddha.maxSeparationDeg": 1.0,
    "core.grahaYuddha.victorRule": "northernLatitude",
    "core.grahaYuddha.venusAlwaysWins": False,
    "core.grahaYuddha.excludeCombust": False,
}

# Allowed values of the enumerated settings (strength.md B11; astro-core.md 6.1, 7.4.1)
_ENUMS = {
    "nodes.type": ("mean", "true"),
    "strength.ashtakavarga.bavVariant": ("bphs", "varahamihira", "bphsLiteralText"),
    "strength.ashtakavarga.ekadhipatya.emptyGreaterRule": ("makeEqual", "subtractOccupied"),
    "strength.ashtakavarga.ekadhipatya.equalOneOccupied": ("emptyToZero", "noChange"),
    "strength.ashtakavarga.ekadhipatya.occupants": ("planetsLagnaNodes", "planetsLagna", "planetsNodes",
                                                    "planetsOnly"),
    "strength.ashtakavarga.trikona.twoZerosRule": ("noChange", "zeroThird"),
    "sunrise.definition": ("hinduGeometric", "discCentreRefracted", "upperLimbRefracted"),
    "strength.shadbala.saptavargaja.points": ("bphs", "raman"),
    "strength.shadbala.drekkanaOrder": ("bphs", "raman"),
    "strength.shadbala.sunMoonCheshta": ("bphs", "raman"),
    "strength.common.mercuryRule": ("majority", "anyMalefic"),
    "strength.common.mercuryTieRule": ("nearest", "benefic", "malefic"),
    "strength.shadbala.paksha.moonMode": ("alwaysBenefic", "ramanAshtami", "byNature"),
    "strength.shadbala.hora.mode": ("equal", "unequal"),
    "strength.shadbala.yuddha.method": ("bphs", "ramanDiameter"),
    "strength.shadbala.required": ("bphs", "sun5"),
    "strength.ishtaKashta.method": ("geometric", "bphsRashmi"),
    "core.grahaYuddha.victorRule": ("northernLatitude", "lesserLongitude", "higherLongitude", "brightness"),
}
_BOOLS = ("strength.shadbala.drik.jupiterMercuryFull", "strength.common.nodesCountForMercury",
          "core.grahaYuddha.venusAlwaysWins", "core.grahaYuddha.excludeCombust")
# Numeric settings and their closed ranges (strength.md B11; astro-core.md 7.4.1)
_RANGES = {"strength.bhavaBala.twilightMinutes": (0.0, 120.0), "core.grahaYuddha.maxSeparationDeg": (0.0, 30.0)}


def _settings(overrides):
    s = dict(DEFAULT_SETTINGS)
    if overrides:
        for k in overrides:
            if k not in s:
                raise KeyError("unknown/unsupported setting: %s" % k)
        s.update(overrides)
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("setting %s: %r not in %r" % (k, s[k], allowed))
    for k in _BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("setting %s: %r is not a boolean" % (k, s[k]))
    for k, (lo, hi) in _RANGES.items():
        v = s[k]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not (lo <= v <= hi):
            raise ValueError("setting %s: %r outside [%g, %g]" % (k, v, lo, hi))
    return s


# ---------------------------------------------------------------------------
# Calc-settings variants of the cross-check dump (docs/ARCHITECTURE.md "dump_settings.calc", py/dump_settings.py).
# CalcSettings leaf path -> the key of DEFAULT_SETTINGS that holds it. The `shadbala` section honours every leaf
# below; strength_ext.py adds its own (VARIANTS there).
# ---------------------------------------------------------------------------

CALC_PATHS = {
    "core.sunrise.definition": "sunrise.definition",           # astro-core 6.1, via strength B3.0
    "core.sunrise.pressureHPa": "sunrise.pressureHPa",
    "core.sunrise.temperatureC": "sunrise.temperatureC",
    "core.grahaYuddha.maxSeparationDeg": "core.grahaYuddha.maxSeparationDeg",   # astro-core 7.4.1, via B3.6
    "core.grahaYuddha.victorRule": "core.grahaYuddha.victorRule",
    "core.grahaYuddha.venusAlwaysWins": "core.grahaYuddha.venusAlwaysWins",
    "core.grahaYuddha.excludeCombust": "core.grahaYuddha.excludeCombust",
    "strength.common.mercuryRule": "strength.common.mercuryRule",
    "strength.common.mercuryTieRule": "strength.common.mercuryTieRule",
    "strength.common.nodesCountForMercury": "strength.common.nodesCountForMercury",
    "strength.shadbala.paksha.moonMode": "strength.shadbala.paksha.moonMode",
    "strength.shadbala.hora.mode": "strength.shadbala.hora.mode",
    "strength.shadbala.yuddha.method": "strength.shadbala.yuddha.method",
    "strength.shadbala.sunMoonCheshta": "strength.shadbala.sunMoonCheshta",
    "strength.shadbala.saptavargaja.points": "strength.shadbala.saptavargaja.points",
    "strength.shadbala.drekkanaOrder": "strength.shadbala.drekkanaOrder",
    "strength.shadbala.drik.jupiterMercuryFull": "strength.shadbala.drik.jupiterMercuryFull",
    # read by B7 (ratio), B8 (Ishta/Kashta) and B9.4 (birth-time class): honoured, though no `shadbala` dump value
    # depends on them (the section is the same under every value, so a patch of them must not null it)
    "strength.shadbala.required": "strength.shadbala.required",
    "strength.ishtaKashta.method": "strength.ishtaKashta.method",
    "strength.bhavaBala.twilightMinutes": "strength.bhavaBala.twilightMinutes",
}
# AV §9: the leaves of the `av-trace-ext` section. The Aṣṭakavarga leaves are read here (AV_CALC_PATHS); the node type,
# topocentric positions and the ayanāṃśa mode through astro.sky_settings (the USER parameters are not declared).
AV_CALC_PATHS = {p: p for p in ("strength.ashtakavarga.bavVariant", "strength.ashtakavarga.trikona.twoZerosRule",
                                "strength.ashtakavarga.ekadhipatya.emptyGreaterRule",
                                "strength.ashtakavarga.ekadhipatya.equalOneOccupied",
                                "strength.ashtakavarga.ekadhipatya.occupants")}
VARIANTS = {"shadbala": sorted(CALC_PATHS),
            "av-trace-ext": list(AV_CALC_PATHS) + ["core.nodes.type", "core.positions.topocentric",
                                                   "core.ayanamsa.mode"]}


def settings_from_dump(paths=CALC_PATHS):
    """The current dump case's calc patch for `paths` as DEFAULT_SETTINGS overrides (dump_settings.value; outside a
    dump case every value is the default)."""
    return {key: dump_settings.value(path, DEFAULT_SETTINGS[key]) for path, key in paths.items()}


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
# strength.md A2.2 (AV §4): the BPHS-literal readings, applied on top of "bphs": Me←Su without 5, Me←Sa with 5 and
# Ju←Ju without 1 and 4
_LITERAL_DIFF = [("Me", "Su", [5], []), ("Me", "Sa", [], [5]), ("Ju", "Ju", [1, 4], [])]
_VARIANT_DIFF = {"bphs": [], "varahamihira": _VARAHAMIHIRA_DIFF, "bphsLiteralText": _LITERAL_DIFF}
# strength.md A3 and A2.2: the BAV totals of the table in force (bphsLiteralText: Ju 54, so the SAV totals 335)
VARIANT_TOTALS = {"bphs": BAV_TOTALS, "varahamihira": BAV_TOTALS, "bphsLiteralText": dict(BAV_TOTALS, Ju=54)}


def bav_houses(variant="bphs"):
    """strength.md A1/A2.1/A2.2: {target: {contributor: sorted list of houses 1..12}} of the table in force."""
    if variant not in _VARIANT_DIFF:
        raise ValueError("unknown bavVariant: %s" % variant)
    table = {t: {c: [i + 1 for i, ch in enumerate(bits) if ch == "1"] for c, bits in row.items()}
             for t, row in _BAV_BITS.items()}
    for t, c, rem, add in _VARIANT_DIFF[variant]:
        table[t][c] = sorted(set(table[t][c]) - set(rem) | set(add))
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
    # A3 invariants, with the totals of the variant (A2.2: Ju 54 and SAV 335 under bphsLiteralText; AV §8)
    totals = VARIANT_TOTALS[variant]
    for t in PLANETS:
        assert sum(bav[t]) == totals[t], (variant, t, sum(bav[t]))
        assert all(0 <= v <= 8 for v in bav[t])
    assert sum(sav) == sum(totals.values()), (variant, sum(sav))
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
# IR-AV: the śodhana trace AV2, the BAV offsets AV3 and their flag, and the kakṣyā citation AV4 (AV §3-§5)
# ---------------------------------------------------------------------------

# AV §3.4: the occupants setting without the nodes (the other two settings count no node)
NODE_FREE = {"planetsLagnaNodes": "planetsLagna", "planetsNodes": "planetsOnly"}
# AV §5: the classical sources of the kakṣyā division and its order (PD 23.16-19, SS 12.31), letter for letter
KAKSHYA_SOURCE = "Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31"


def trikona_group(v, two_zeros_rule="noChange"):
    """AV §3.2: (branch, after values) of one trine from its three raw values v (strength A4, BPHS 67)."""
    z = v.count(0)
    if z == 2:
        if two_zeros_rule == "zeroThird":
            return "twoZerosToZero", [0, 0, 0]
        return "twoZerosKept", list(v)
    if z:  # one zero or three
        return "zero", list(v)
    if v[0] == v[1] == v[2]:
        return "allEqual", [0, 0, 0]
    m = min(v)
    return "subtractSmallest", [x - m for x in v]


def ekadhipatya_pair(ra, rb, occ_a, occ_b, empty_greater_rule="makeEqual", equal_one_occupied="emptyToZero"):
    """AV §3.3: ((branch, after) of sign a, (branch, after) of sign b) for one pair (a, b) of EKADHIPATYA_PAIRS, from
    the values ra, rb after trikoṇa and the occupancy of the two signs (strength A5, BPHS 68). The checks run in the
    order of the AV §3.3 table."""
    if ra == 0 or rb == 0:
        return ("zero", ra), ("zero", rb)
    if occ_a and occ_b:
        return ("bothOccupied", ra), ("bothOccupied", rb)
    if not occ_a and not occ_b:
        if ra == rb:
            return ("bothEmptyEqual", 0), ("bothEmptyEqual", 0)
        m = min(ra, rb)
        return ("bothEmptyUnequal", m), ("bothEmptyUnequal", m)
    r_occ, r_emp = (ra, rb) if occ_a else (rb, ra)
    if r_emp < r_occ:
        empty = ("emptySmaller", 0)
    elif r_emp == r_occ:
        empty = ("emptyEqualToZero", 0) if equal_one_occupied == "emptyToZero" else ("emptyEqualKept", r_emp)
    elif empty_greater_rule == "makeEqual":
        empty = ("emptyGreaterMadeEqual", r_occ)
    else:
        empty = ("emptyGreaterReduced", r_emp - r_occ)
    occupied = ("occupiedKept", r_occ)
    return (occupied, empty) if occ_a else (empty, occupied)


def shodhana_trace(signs, settings=None):
    """AV §3 (AV2): {T: 12 records in sign order} for T in Su..Sa, each {sign, trikona: {branch, before, after},
    ekadhipatya: {branch, before, after[, nodes]}}. The branches come per trine and per pair from trikona_group and
    ekadhipatya_pair, a code path apart from trikona_shodhana and ekadhipatya_shodhana (the tests compare the two).
    `nodes` (AV §3.4) is {counted, branch, after}: the nodes standing in the pair's signs and this sign's branch and
    value with the nodes not counted as occupants, on both signs of a pair where the occupants setting counts the
    nodes and either sign's branch or value differs without them. signs: {Su..Sa, Ra, Ke, La: 0..11}."""
    s = _settings(settings)
    bav = bav_from_signs(signs, s["strength.ashtakavarga.bavVariant"])["bav"]
    two_zeros = s["strength.ashtakavarga.trikona.twoZerosRule"]
    rules = (s["strength.ashtakavarga.ekadhipatya.emptyGreaterRule"],
             s["strength.ashtakavarga.ekadhipatya.equalOneOccupied"])
    occupants = s["strength.ashtakavarga.ekadhipatya.occupants"]
    occ = occupied_signs(signs, occupants)
    occ_free = occupied_signs(signs, NODE_FREE[occupants]) if occupants in NODE_FREE else occ
    out = {}
    for t in PLANETS:
        raw = bav[t]
        tri = [0] * 12
        recs = [{"sign": x} for x in range(12)]
        for g in range(4):
            idx = (g, g + 4, g + 8)
            branch, after = trikona_group([raw[i] for i in idx], two_zeros)
            for i, a in zip(idx, after):
                tri[i] = a
                recs[i]["trikona"] = {"branch": branch, "before": raw[i], "after": a}
        for x in (3, 4):  # Karka and Siṃha: one lord each, never changed (strength A5)
            recs[x]["ekadhipatya"] = {"branch": "oneLord", "before": tri[x], "after": tri[x]}
        for a, b in EKADHIPATYA_PAIRS:
            pair = ekadhipatya_pair(tri[a], tri[b], occ[a], occ[b], *rules)
            alt = ekadhipatya_pair(tri[a], tri[b], occ_free[a], occ_free[b], *rules)
            counted = [n for n in ("Ra", "Ke") if signs[n] in (a, b)]
            for x, (branch, after), (alt_branch, alt_after) in ((a, pair[0], alt[0]), (b, pair[1], alt[1])):
                rec = {"branch": branch, "before": tri[x], "after": after}
                if alt != pair:
                    rec["nodes"] = {"counted": counted, "branch": alt_branch, "after": alt_after}
                recs[x]["ekadhipatya"] = rec
        out[t] = recs
    return out


def bav_offsets(variant="bphs"):
    """AV §4 (AV3): {variant, table: {T: {C: houses}}}, the table in force with T in Su..Sa and C in CONTRIB order, the
    houses ascending; the Lagna contributor is keyed As (AV §1)."""
    table = bav_houses(variant)
    return {"variant": variant,
            "table": {t: {("As" if c == "La" else c): list(table[t][c]) for c in CONTRIB} for t in PLANETS}}


def _is_int(x):
    """An int that is not a bool (True == 1 in Python; AV §4.1 compares exactly)."""
    return isinstance(x, int) and not isinstance(x, bool)


def bav_offsets_hold(rows, table, signs):
    """AV §4.1 (AV3's flag, ruling C92): whether AV §4's identity holds on these fields. rows: {T: the prastāra of T,
    8 rows of 12 cells in CONTRIB order}; table: bav_offsets' {T: {C: houses}} (contributor As); signs: the D1 signs
    {Su..Sa, La: 0..11} that turned the rows (La read as As). True iff for every T in Su..Sa and C in CONTRIB the list
    is integers in 1..12, strictly ascending, and every cell s in 0..11 equals 1 if ((s − sign_C) mod 12) + 1 is
    listed, else 0, compared exactly. A missing list, row or cell, or a cell other than 0 or 1, makes it False.
    The count is GO6's houseFrom(s, sign_C) (IR-SKY §5.1), whose domain is a sign index 0..11: a contributor's sign
    outside it raises ValueError."""
    for c in CONTRIB:
        if not (_is_int(signs[c]) and 0 <= signs[c] <= 11):
            raise ValueError("refSign must be a sign index 0..11 (%s: %r)" % (c, signs[c]))
    for t in PLANETS:
        t_rows, t_table = rows.get(t), table.get(t)
        if not isinstance(t_rows, list) or len(t_rows) < len(CONTRIB) or not isinstance(t_table, dict):
            return False
        for c, row in zip(CONTRIB, t_rows):
            houses = t_table.get("As" if c == "La" else c)
            if not (isinstance(houses, list) and all(_is_int(h) and 1 <= h <= 12 for h in houses)
                    and all(a < b for a, b in zip(houses, houses[1:]))):
                return False
            if not isinstance(row, list) or len(row) < 12:
                return False
            for s in range(12):
                cell = row[s]
                if not (_is_int(cell) and cell == (1 if ((s - signs[c]) % 12) + 1 in houses else 0)):
                    return False
    return True


# ---------------------------------------------------------------------------
# Ephemeris layer (astro-core.md 1.1-1.3, 2, 3, 5.1, 6.4, 7.1-7.2; strength.md B12.2 inputs)
# ---------------------------------------------------------------------------

USABLE_JD = (2378496.548, 2597641.493)   # astro-core.md 1.3


def _init(settings):
    swe.set_ephe_path(EPHE_PATH)
    astro.set_sid_mode(settings["ayanamsa.mode"])


def _calc(jd, ipl, flags):
    """astro-core.md 1.3: never accept a silent Moshier fallback. Sidereal flags go through astro.calc_ut
    (astro-core 2.2.1 (4) under the star-anchored modes); the other flags are SE's own call."""
    if not (USABLE_JD[0] <= jd <= USABLE_JD[1]):
        raise ValueError("JD outside the usable SE file range: %r" % jd)
    xx, ret = astro.calc_ut(jd, ipl, flags)
    if ret < 0 or (ret & swe.FLG_SWIEPH) == 0:
        raise RuntimeError("Swiss Ephemeris file not used for body %d" % ipl)
    return xx


def _rise_set(jd_start, lat, lon, event, settings):
    """astro-core.md 6.2 nextRise / next set, through astro.next_rise / next_set (AC §6.2.1's accepted events, C27; the
    §6.2 observer range), the observer at altitude 0. Returns JD_UT or None (circumpolar)."""
    opts = astro.SunOpts(settings["sunrise.definition"], settings["sunrise.pressureHPa"],
                         settings["sunrise.temperatureC"])
    return (astro.next_rise if event == swe.CALC_RISE else astro.next_set)(jd_start, lat, lon, opts)


# astro-core.md 6.4.3: weekday 0 = Sunday ... (VARA_LORDS)
_SUNRISE_NAMES = {"sunrise": "sunrise", "sunset": "sunset", "nextSunrise": "next sunrise"}


def vedic_day_at(t, lat, lon, settings, shift=0):
    """astro-core.md 6.4.2-6.4.3 `vedicDayAt(t, geo, settings)` for the Sun under the sunrise settings in force.

    Windows (Review log 7, sunwin.py): w(t) = floor(t + 0.75 + lon/360), A(n) = (n - 0.75) - lon/360,
    R(n) = nextRise(A(n)) if not NONE and < A(n) + 1. Returns {index, sunrise, sunset, nextSunrise, vara,
    flags: {dayParts, ishta, night}, dayNight, missing} with JD_UT floats or None; vara = {index, lord}."""
    cache = {}

    def R(n):
        if n not in cache:
            cache[n] = sunwin.canonical_sunrise(n, lon, lambda a: _rise_set(a, lat, lon, swe.CALC_RISE, settings))
        return cache[n]

    # 6.4.2 vedicDayIndex(t): no w - 2 look-back; PF margin 0
    w = sunwin.window_of(t, lon)
    rw = R(w)
    if rw is not None and rw <= t:
        n = w
    elif R(w - 1) is None:
        n = None
    elif rw is not None:
        n = w - 1                      # t is before this window's sunrise
    elif t < R(w - 1) + 1.0:
        n = w - 1                      # window w has no sunrise: day w - 1 lasts at most 1 d
    else:
        n = None
    if n is None:
        return {"index": None, "sunrise": None, "sunset": None, "nextSunrise": None, "vara": None,
                "flags": {"dayParts": False, "ishta": False, "night": False}, "dayNight": None,
                "missing": ["sunrise"]}
    # 6.4.2 events of day n
    sunrise = R(n)
    next_sunrise = R(n + 1)            # no further look-ahead
    end = next_sunrise if next_sunrise is not None else sunrise + 1.0
    s = _rise_set(sunrise, lat, lon, swe.CALC_SET, settings)   # searched from the canonical sunrise itself
    sunset = s if (s is not None and sunrise < s < end) else None
    # 6.4.3 contract
    vara_index = int((n + 1 + shift) % 7)
    day_parts = sunset is not None
    night = sunset is not None and next_sunrise is not None
    if day_parts and t < sunset:
        day_night = "day"
    elif night and t >= sunset:
        day_night = "night"
    else:
        day_night = None
    missing = [name for name, v in (("sunset", sunset), ("nextSunrise", next_sunrise)) if v is None]
    return {"index": n, "sunrise": sunrise, "sunset": sunset, "nextSunrise": next_sunrise,
            "vara": {"index": vara_index, "lord": WEEKDAY_LORD[vara_index]},
            "flags": {"dayParts": day_parts, "ishta": True, "night": night}, "dayNight": day_night,
            "missing": missing}


def sunrise_context(t, day):
    """strength.md B3.0: (defined, period) for chart instant t and vedicDayAt record `day`.

    dayBirth = dayParts and t < ss; nightBirth = dayParts and t >= ss and night; defined = either."""
    if not day["flags"]["dayParts"]:
        return False, None
    if t < day["sunset"]:
        return True, "day"
    return (True, "night") if day["flags"]["night"] else (False, "night")


def polar_needs(missing, hora_mode):
    """strength.md B3.0 `<needs>` table: what needs the missing event (first matching row)."""
    if not missing or "sunrise" in missing:
        return "Tribhāga, Vāra and Horā bala need it"
    if "sunset" in missing:
        return "Tribhāga bala needs it" if hora_mode == "equal" else "Tribhāga and Horā bala need it"
    if hora_mode == "equal":
        return "the night thirds of Tribhāga bala need it"
    return "the night thirds of Tribhāga bala and the night horās need it"


def polar_warning(t, day, hora_mode="equal"):
    """strength.md B3.0: the single SUNRISE_POLAR warning when Ṣaḍbala and Bhāva bala are not defined."""
    names = [_SUNRISE_NAMES[m] for m in day["missing"]]
    if not names:
        listed = "usable sunrise and sunset"   # not reachable under astro-core 6.4
    elif len(names) == 1:
        listed = names[0]
    else:
        listed = ", ".join(names[:-1]) + " or " + names[-1]
    period = "night" if (day["flags"]["dayParts"] and t >= day["sunset"]) else None
    return {"code": "SUNRISE_POLAR", "severity": "warning", "source": "strength §B3.0",
            "data": {"missing": ",".join(day["missing"]), "period": period},
            "message": "Ṣaḍbala and Bhāva bala are not computed: this Vedic day has no %s at this place (%s)."
                       % (listed, polar_needs(day["missing"], hora_mode))}


def chart_inputs(case, settings=None):
    """Positions and time quantities needed by Part B (astro-core defaults). Never raises for the polar case: the
    sunrise context is `day` (vedicDayAt, strength B3.0) with `defined` / `period`; sunrise, sunset and next_sunrise
    are copies of the day's events (None when missing)."""
    s = _settings(settings)
    _init(s)
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    fl_sid = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL
    fl_trop = swe.FLG_SWIEPH | swe.FLG_SPEED
    sid, trop, lat_b, speed, mag = {}, {}, {}, {}, {}
    for p in PLANETS:
        x = _calc(jd, SE_ID[p], fl_sid)
        sid[p], lat_b[p], speed[p] = norm360(x[0]), x[1], x[3]
        trop[p] = norm360(_calc(jd, SE_ID[p], fl_trop)[0])
    for p in STAR:
        # astro-core 7.4.4 B: apparent visual magnitude, swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH) attribute 4
        mag[p] = swe.pheno_ut(jd, SE_ID[p], swe.FLG_SWIEPH)[4]
    node_id = swe.MEAN_NODE if s["nodes.type"] == "mean" else swe.TRUE_NODE
    rahu = norm360(_calc(jd, node_id, fl_sid)[0])
    sid["Ra"], sid["Ke"] = rahu, norm360(rahu + 180.0)
    _cusps, asc, mc, _armc = astro.houses(jd, lat, lon, b"O")  # astro-core 5.1, 2.2.1 (5)
    asc, mc = norm360(asc), norm360(mc)
    # strength.md B3.1: H = 15*GAST + lon - RA_sun (apparent, true equator of date)
    ra_sun = _calc(jd, swe.SUN, swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_EQUATORIAL)[0]
    hour_angle = norm180(swe.sidtime(jd) * 15.0 + lon - ra_sun)
    shift = date_line_shift(case.get("tz_offset_hours"), lon)
    # strength.md B3.0: the Vedic day (astro-core 6.4) is the only sunrise context
    day = vedic_day_at(jd, lat, lon, s, shift)
    defined, period = sunrise_context(jd, day)
    return {"jd_ut": jd, "jd_tt": jd + swe.deltat(jd), "lat": lat, "lon": lon,
            "sid": sid, "trop": trop, "latb": lat_b, "speed": speed, "mag": mag,
            "asc": asc, "mc": mc, "hour_angle": hour_angle,
            "day": day, "defined": defined, "period": period,
            "sunrise": day["sunrise"], "sunset": day["sunset"], "next_sunrise": day["nextSunrise"],
            "shift": shift}


# ---------------------------------------------------------------------------
# PART B: Shadbala formula layer (no ephemeris below this line except via `inp`)
# ---------------------------------------------------------------------------

# astro-core.md 1.4 norm (fmod form) and signedDiff(a, b) = norm(a - b + 180) - 180, in [-180, 180)
def ac_norm(x):
    r = math.fmod(x, 360.0)
    if r < 0:
        r += 360.0
    if r >= 360.0:
        r -= 360.0
    return r


def signed_diff(a, b):
    return ac_norm(a - b + 180.0) - 180.0


# strength.md B0.3: Moon waxing iff 0 <= norm360(Mo - Su) < 180
def moon_waxing(sid):
    return norm360(sid["Mo"] - sid["Su"]) < 180.0


def natures(sid, tie_rule="nearest", nodes_count=True, mercury_rule="majority"):
    """strength.md B0.3: +1 benefic / -1 malefic for Su..Sa.

    Moon: waxing test (its nature for aspects and as Mercury's co-tenant; its own Paksha bala is moon_paksha_benefic).
    Mercury: co-tenants = the bodies in Mercury's D1 sign among Su, Mo, Ma, Ju, Ve, Sa (+ Ra, Ke when nodes count,
    both malefic). majority: more malefics -> malefic; more benefics or none -> benefic; a tie with both counts > 0
    -> tie_rule ('nearest' = nature of the co-tenant nearest by d = abs(λg − λMe), one subtraction of the chart's
    longitudes, functional §1.3 step 4; if the nearest ones are exactly equidistant with opposite natures, benefic).
    anyMalefic: malefic iff any malefic co-tenant."""
    nat = {"Ju": 1, "Ve": 1, "Su": -1, "Ma": -1, "Sa": -1}
    nat["Mo"] = 1 if moon_waxing(sid) else -1
    me_sign = sign_of(sid["Me"])
    cotenants = ["Su", "Mo", "Ma", "Ju", "Ve", "Sa"] + (["Ra", "Ke"] if nodes_count else [])
    cotenants = [b for b in cotenants if sign_of(sid[b]) == me_sign]
    body_nature = dict(nat)
    body_nature["Ra"] = body_nature["Ke"] = -1
    ben = sum(1 for b in cotenants if body_nature[b] > 0)
    mal = sum(1 for b in cotenants if body_nature[b] < 0)
    if mercury_rule == "anyMalefic":
        nat["Me"] = -1 if mal > 0 else 1
    elif mal > ben:
        nat["Me"] = -1
    elif ben > mal or (ben == 0 and mal == 0):
        nat["Me"] = 1
    else:   # tie with both counts > 0
        if tie_rule == "benefic":
            nat["Me"] = 1
        elif tie_rule == "malefic":
            nat["Me"] = -1
        else:
            dist = {b: abs(sid[b] - sid["Me"]) for b in cotenants}   # strength §B0.3 / functional §1.3 step 4
            dmin = min(dist.values())
            nearest = {body_nature[b] for b in cotenants if dist[b] == dmin}
            nat["Me"] = nearest.pop() if len(nearest) == 1 else 1   # equidistant, opposite natures -> benefic
    return nat


def natures_for(sid, s):
    """natures() under the settings dict s (strength.common.*)."""
    return natures(sid, s["strength.common.mercuryTieRule"], s["strength.common.nodesCountForMercury"],
                   s["strength.common.mercuryRule"])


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


# B3.2 Paksha bala
MOON_MODES = ("alwaysBenefic", "ramanAshtami", "byNature")
ASHTAMI_START = 84.0      # Sukla Ashtami: tithi 8 begins at e = 12 * (8 - 1)
ASHTAMI_END = 264.0       # Krishna Ashtami: tithi 23 begins at e = 12 * (23 - 1)


def moon_paksha_benefic(e, moon_mode):
    """strength.md B3.2 table: does the Moon take x (benefic) for its own Paksha bala? e = norm360(Mo - Su)."""
    if moon_mode == "ramanAshtami":
        return ASHTAMI_START <= e < ASHTAMI_END        # half-open [84, 264): tithi at the birth instant
    if moon_mode == "byNature":
        return e < 180.0                                # the B0.3 waxing test
    if moon_mode == "alwaysBenefic":
        return True
    raise ValueError("moonMode %r" % (moon_mode,))


def paksha_bala(p, sid, nature, moon_mode="alwaysBenefic"):
    """strength.md B3.2: single Paksha bala. x = fold(Mo - Su)/3; benefic x, malefic 60 - x; the Moon's own value
    follows moon_mode, every other planet its B0.3 nature."""
    e = norm360(sid["Mo"] - sid["Su"])
    x = fold(e) / 3.0
    benefic = moon_paksha_benefic(e, moon_mode) if p == "Mo" else nature[p] > 0
    return x if benefic else 60.0 - x


def moon_paksha_single(e, moon_mode):
    """strength.md B3.2 shape table: the Moon's single Paksha bala as a function of e = norm360(Mo - Su) alone."""
    x = fold(e) / 3.0
    return x if moon_paksha_benefic(norm360(e), moon_mode) else 60.0 - x


# B3.3 Tribhaga bala: returns (period, part index, lord)
def tribhaga_part(t, sr, ss, nsr):
    """strength.md B3.3: day birth (t < ss) part = min(2, floor(3(t - sr)/(ss - sr))); night birth part =
    min(2, floor(3(t - ss)/(nsr - ss))). A day birth needs no nsr."""
    if t < ss:
        k = min(2, int(math.floor(3.0 * (t - sr) / (ss - sr))))
        return "day", k, ["Me", "Su", "Sa"][k]
    k = min(2, int(math.floor(3.0 * (t - ss) / (nsr - ss))))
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


# Weekday of a canonical sunrise (astro-core 6.2 Review log 10: the window of the sunrise, plus the date-line shift).
# The Shadbala pipeline takes the vara from vedic_day_at (strength B3.0, B3.4); this helper is kept for unit tests.
def vara_lord(sunrise_jd, lon, shift=0):
    return WEEKDAY_LORD[(int(math.floor(sunrise_jd + 0.75 + lon / 360.0)) + 1 + shift) % 7]


# B3.4 Hora
def hora_index(t, sr, ss, nsr, mode="equal"):
    """strength.md B3.4 hora index k (0 = the first hora after sunrise).

    equal (DEFAULT): k = min(23, floor((t - sr) * 24)) -- the 24th hora runs to the next sunrise (E7b clamp).
    unequal: day birth k = min(11, floor(12(t - sr)/(ss - sr))); night birth k = 12 + min(11, floor(12(t - ss)/
    (nsr - ss)))."""
    if mode == "equal":
        return min(23, int(math.floor((t - sr) * 24.0)))
    if mode == "unequal":
        if t < ss:
            return min(11, int(math.floor(12.0 * (t - sr) / (ss - sr))))
        return 12 + min(11, int(math.floor(12.0 * (t - ss) / (nsr - ss))))
    raise ValueError("hora.mode %r" % (mode,))


def hora_lord_of(vara, k):
    """strength.md B3.4: CHALDEAN[(indexOf(CHALDEAN, varaLord) + k) mod 7]."""
    return CHALDEAN[(CHALDEAN.index(vara) + k) % 7]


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


# ---------------------------------------------------------------------------
# B3.6 Yuddha bala. Who is at war and who wins: astro-core 7.4 (the single definition, core.grahaYuddha);
# Shadbala adds only the amount.
# ---------------------------------------------------------------------------

STAR = ["Ma", "Me", "Ju", "Ve", "Sa"]                 # astro-core 7.4.2, fixed order
YUDDHA_TIE = 1e-9                                      # astro-core 7.4.4: tie threshold in each step's unit
# astro-core 7.2 DEFAULT orbs (direct, retrograde); `combustion.useRetrogradeOrbs` true, measure longitude
COMBUSTION_ORBS = {"Mo": (12.0, 12.0), "Ma": (17.0, 17.0), "Me": (14.0, 12.0), "Ju": (11.0, 11.0),
                   "Ve": (10.0, 8.0), "Sa": (15.0, 15.0)}
# strength.md B3.6 / Raman §77: Bimba parimana (disc diameters, arc-seconds)
DISC_DIAMETER = {"Ma": 9.4, "Me": 6.6, "Ju": 190.4, "Ve": 16.6, "Sa": 158.0}


def combust(p, sid, speed):
    """astro-core 7.2: |signedDiff(lambda_p, lambda_Sun)| < orb, the retrograde orb when speed < 0."""
    d = abs(signed_diff(sid[p], sid["Su"]))
    orb = COMBUSTION_ORBS[p][1 if speed[p] < 0 else 0]
    return d < orb


def _victor_step(rule, a, b, sid, latb, mag):
    """astro-core 7.4.4 one step: the winner, or None (undecided)."""
    if rule == "northernLatitude":
        if abs(latb[a] - latb[b]) < YUDDHA_TIE:
            return None
        return a if latb[a] > latb[b] else b
    if rule in ("lesserLongitude", "higherLongitude"):
        d = signed_diff(sid[a], sid[b])
        if abs(d) < YUDDHA_TIE:
            return None
        if rule == "lesserLongitude":
            return a if d < 0 else b
        return a if d > 0 else b
    if rule == "brightness":
        ma, mb = (mag or {}).get(a), (mag or {}).get(b)
        if ma is None or mb is None or abs(ma - mb) < YUDDHA_TIE:
            return None
        return a if ma < mb else b
    raise ValueError(rule)


_CHAINS = {"northernLatitude": ("northernLatitude", "brightness"),
           "brightness": ("brightness", "northernLatitude"),
           "lesserLongitude": ("lesserLongitude", "northernLatitude", "brightness"),
           "higherLongitude": ("higherLongitude", "northernLatitude", "brightness")}


def graha_yuddha(sid, latb, mag, speed, s):
    """astro-core 7.4.3-7.4.5 under s["core.grahaYuddha.*"]: (wars, exclusions), each ordered by STAR index of (a, b).

    wars: {a, b, separationDeg, latA, latB, magA, magB, winner, loser, rule}; exclusions: {a, b, separationDeg,
    reason ('combust' | 'samagama'), combustA, combustB}."""
    max_sep = s["core.grahaYuddha.maxSeparationDeg"]
    chain = _CHAINS[s["core.grahaYuddha.victorRule"]]
    wars, excluded = [], []
    for i in range(len(STAR)):
        for j in range(i + 1, len(STAR)):
            a, b = STAR[i], STAR[j]
            sep = abs(signed_diff(sid[a], sid[b]))
            if not sep < max_sep:               # strict; no epsilon; equality is not a war
                continue
            ca, cb = combust(a, sid, speed), combust(b, sid, speed)
            if s["core.grahaYuddha.excludeCombust"] and (ca or cb):
                excluded.append({"a": a, "b": b, "separationDeg": sep, "reason": "combust",
                                 "combustA": ca, "combustB": cb})
                continue
            winner = rule = None
            if s["core.grahaYuddha.venusAlwaysWins"] and "Ve" in (a, b):
                winner, rule = "Ve", "venusAlwaysWins"
            else:
                for step in chain:
                    w = _victor_step(step, a, b, sid, latb, mag)
                    if w is not None:
                        winner, rule = w, step
                        break
            if winner is None:
                excluded.append({"a": a, "b": b, "separationDeg": sep, "reason": "samagama",
                                 "combustA": ca, "combustB": cb})
                continue
            wars.append({"a": a, "b": b, "separationDeg": sep, "latA": latb[a], "latB": latb[b],
                         "magA": (mag or {}).get(a), "magB": (mag or {}).get(b), "winner": winner,
                         "loser": b if winner == a else a, "rule": rule})
    return wars, excluded


def yuddha_amount(method, a, b, pre_t, pre_p):
    """strength.md B3.6: bphs |T_a - T_b|; ramanDiameter |P_a - P_b| / |D_a - D_b| (diameters, Raman §77)."""
    if method == "bphs":
        return abs(pre_t[a] - pre_t[b])
    if method == "ramanDiameter":
        return abs(pre_p[a] - pre_p[b]) / abs(DISC_DIAMETER[a] - DISC_DIAMETER[b])
    raise ValueError("yuddha.method %r" % (method,))


def raman_p(c):
    """strength.md B3.6 P = Sthana + Dig + Natonnata + Paksha + Tribhaga + Abda + Masa + Vara + Hora (Raman §76:
    Kala bala "up to Horabala", i.e. without Ayana and Yuddha)."""
    return (c["sthana"] + c["dig"] + c["natonnata"] + c["paksha"] + c["tribhaga"] + c["abda"] + c["masa"]
            + c["vara"] + c["hora"])


def yuddha_bala(wars, comps, method):
    """strength.md B3.6: per war +amount to the winner, -amount to the loser, every pair from the pre-yuddha values
    (T or P), summed per planet in war order. Returns ({planet: yuddha bala}, context list)."""
    pre_t = {p: c["sthana"] + c["dig"] + c["kala_wo_yuddha"] + c["cheshta"] + c["naisargika"] + c["drik"]
             for p, c in comps.items()}
    pre_p = {p: raman_p(c) for p, c in comps.items()}
    yud = {p: 0.0 for p in PLANETS}
    ctx = []
    for war in wars:
        amount = yuddha_amount(method, war["a"], war["b"], pre_t, pre_p)
        yud[war["winner"]] += amount
        yud[war["loser"]] -= amount
        ctx.append({"victor": war["winner"], "loser": war["loser"], "amount": amount, "rule": war["rule"]})
    return yud, ctx


# ---------------------------------------------------------------------------
# B7 required strength; B8 Ishta / Kashta; B9.4 birth-time class
# ---------------------------------------------------------------------------

REQUIRED = {"bphs": {"Su": 390.0, "Mo": 360.0, "Ma": 300.0, "Me": 420.0, "Ju": 390.0, "Ve": 330.0, "Sa": 300.0}}
REQUIRED["sun5"] = dict(REQUIRED["bphs"], Su=300.0)      # Raman §122, Ex. 57


def ik_c_sun(trop_sun):
    """strength.md B8: C(Sun) = fold(sayana Sun + 90)/3 (BPHS 28.3-4; Raman §136, Ex. 60)."""
    return fold(trop_sun + 90.0) / 3.0


def ik_c_moon(sid):
    """strength.md B8: C(Moon) = fold(Mo - Su)/3, whatever moonMode says (BPHS 28.3-4; Raman §137, Ex. 61)."""
    return fold(sid["Mo"] - sid["Su"]) / 3.0


def ishta_kashta(u, c, method="geometric"):
    """strength.md B8. geometric: Ishta = sqrt(U*C), Kashta = sqrt((60 - U)(60 - C)) (U, C in [0, 60]; no clamp).
    bphsRashmi: Ishta = (U + C)/2, Kashta = 60 - Ishta."""
    if method == "geometric":
        return math.sqrt(u * c), math.sqrt((60.0 - u) * (60.0 - c))
    if method == "bphsRashmi":
        i = (u + c) / 2.0
        return i, 60.0 - i
    raise ValueError("ishtaKashta.method %r" % (method,))


def ik_c(p, sid, trop, jd_tt):
    """strength.md B8 C for each planet: Su, Mo as above; Ma..Sa the Cheshta bala CK/3 (B4)."""
    if p == "Su":
        return ik_c_sun(trop["Su"])
    if p == "Mo":
        return ik_c_moon(sid)
    return cheshta_kendra(p, jd_tt, trop[p]) / 3.0


def birth_time_class(t, sr, ss, nsr, twilight_minutes=24):
    """strength.md B9.4 (E7b): w = twilightMinutes/1440 d; twilight iff |t - sr| < w or |t - ss| < w or
    (nsr != None and |t - nsr| < w) (strict, checked first); else day iff t < ss; else night."""
    w = twilight_minutes / 1440.0
    if abs(t - sr) < w or abs(t - ss) < w or (nsr is not None and abs(t - nsr) < w):
        return "twilight"
    return "day" if t < ss else "night"


# ---------------------------------------------------------------------------
# B1-B8 assembled
# ---------------------------------------------------------------------------

def shadbala_from_inputs(inp, settings=None):
    """strength.md B1-B8 component breakdown for Su..Sa (virupas), for an instant where B3.0 holds.

    Returns (components, derived). derived carries the B0.3 natures, the sunrise-context echoes (tribhaga, vara,
    hora, abda, masa), the astro-core 7.4 wars and exclusions, and `context` (StrengthResult.context)."""
    s = _settings(settings)
    if not inp.get("defined", True):
        raise ValueError("strength B3.0: Ṣaḍbala is not defined for this instant (use strength())")
    sid, trop = inp["sid"], inp["trop"]
    t = inp["jd_ut"]
    nature = natures_for(sid, s)
    moon_mode = s["strength.shadbala.paksha.moonMode"]
    raman_sm = s["strength.shadbala.sunMoonCheshta"] == "raman"
    sr, ss, nsr = inp["sunrise"], inp["sunset"], inp["next_sunrise"]
    tri_period, tri_k, tri_lord = tribhaga_part(t, sr, ss, nsr)
    shift = inp.get("shift", 0)
    abda, masa = abda_masa_lords(t, inp["lon"], shift)
    day = inp.get("day")
    vara = day["vara"]["lord"] if day is not None else vara_lord(sr, inp["lon"], shift)
    hora_k = hora_index(t, sr, ss, nsr, s["strength.shadbala.hora.mode"])
    hora = hora_lord_of(vara, hora_k)
    e = norm360(sid["Mo"] - sid["Su"])
    moon_benefic = moon_paksha_benefic(e, moon_mode)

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
        c["paksha"] = paksha_bala(p, sid, nature, moon_mode)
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

    # B3.6 Yuddha: pairs and winners from astro-core 7.4; amounts from the pre-yuddha values
    wars, excluded = graha_yuddha(sid, inp["latb"], inp.get("mag"), inp["speed"], s)
    yud, yctx = yuddha_bala(wars, out, s["strength.shadbala.yuddha.method"])

    required = REQUIRED[s["strength.shadbala.required"]]
    ik_method = s["strength.ishtaKashta.method"]
    for p in PLANETS:
        c = out[p]
        c["yuddha"] = yud[p]
        c["kala"] = c["kala_wo_yuddha"] + yud[p]
        c["total"] = c["sthana"] + c["dig"] + c["kala"] + c["cheshta"] + c["naisargika"] + c["drik"]
        c["rupas"] = c["total"] / 60.0
        c["required"] = required[p]
        c["ratio"] = c["total"] / required[p]
        # B8 Ishta/Kashta: U = Uchcha; C(Sun), C(Moon) of ch. 28, C(Ma..Sa) = Cheshta bala
        c["ik_c"] = ik_c(p, sid, trop, inp["jd_tt"])
        c["ishta"], c["kashta"] = ishta_kashta(c["uchcha"], c["ik_c"], ik_method)
    birth_class = birth_time_class(t, sr, ss, nsr, s["strength.bhavaBala.twilightMinutes"])
    context = {"moonPakshaMode": moon_mode, "moonPakshaBenefic": moon_benefic,
               "tribhaga": {"period": tri_period, "part": tri_k},
               "abdaLord": abda, "masaLord": masa, "varaLord": vara, "horaIndex": hora_k, "horaLord": hora,
               "birthTimeClass": birth_class, "yuddha": yctx}
    derived = {"nature": nature, "tribhaga": (tri_period, tri_k), "abda": abda, "masa": masa,
               "vara": vara, "hora": hora, "hora_index": hora_k,
               "yuddha": [(w["winner"], w["loser"]) for w in wars], "wars": wars, "yuddha_excluded": excluded,
               "context": context}
    return out, derived


def strength_warnings(s):
    """strength.md B3.2 (fix round 1): no moonMode emits a warning (the DISPUTED chip shows the dispute)."""
    return []


def strength_from_inputs(inp, settings=None):
    """strength.md B3.0 result for prepared inputs: {shadbala, derived, context, warnings, day}; shadbala, derived
    and context are None (with exactly one SUNRISE_POLAR warning) when B3.0 does not hold."""
    s = _settings(settings)
    if not inp["defined"]:
        return {"shadbala": None, "derived": None, "context": None,
                "warnings": [polar_warning(inp["jd_ut"], inp["day"], s["strength.shadbala.hora.mode"])],
                "day": inp["day"]}
    comps, derived = shadbala_from_inputs(inp, s)
    return {"shadbala": comps, "derived": derived, "context": derived["context"],
            "warnings": strength_warnings(s), "day": inp["day"]}


# ---------------------------------------------------------------------------
# Public API (docs/ARCHITECTURE.md canonical dump)
# ---------------------------------------------------------------------------

def _resolved(settings):
    """Explicit overrides, or (settings None) the dump case's calc patch for the declared VARIANTS leaves."""
    return settings if settings is not None else settings_from_dump()


def ashtakavarga(case, settings=None):
    """{bav: {Su..Sa: [12]}, sav: [12]} from D1 signs of Su..Sa and the Lagna (strength.md A3)."""
    inp = chart_inputs(case, settings)
    signs = {p: sign_of(inp["sid"][p]) for p in PLANETS}
    signs["La"] = sign_of(inp["asc"])
    s = _settings(settings)
    res = bav_from_signs(signs, s["strength.ashtakavarga.bavVariant"])
    return {"bav": res["bav"], "sav": res["sav"]}


def strength(case, settings=None):
    """The strength.md B3.0 result for one case (see strength_from_inputs)."""
    s = _resolved(settings)
    return strength_from_inputs(chart_inputs(case, s), s)


def shadbala(case, settings=None):
    """{Su..Sa: {sthana, dig, kala, cheshta, naisargika, drik, total_rupas}} (virupas; total in rupas), or None
    when strength.md B3.0 does not hold (no usable sunrise context)."""
    res = strength(case, settings)
    if res["shadbala"] is None:
        return None
    return {p: {"sthana": c["sthana"], "dig": c["dig"], "kala": c["kala"], "cheshta": c["cheshta"],
                "naisargika": c["naisargika"], "drik": c["drik"], "total_rupas": c["rupas"]}
            for p, c in res["shadbala"].items()}


def dump(case, settings=None):
    """The two strength-owned keys of the canonical dump."""
    return {"ashtakavarga": ashtakavarga(case, settings), "shadbala": shadbala(case, settings)}


# ---------------------------------------------------------------------------
# IR-AV: the next bindu entry AV1 (AV §2) and the `av-trace-ext` section (AV §9)
# ---------------------------------------------------------------------------

# AV §2.3 H_B (days): above each body's longest time to gain a net +360° of sidereal longitude, 1800-2399
NEXT_BINDU_HORIZON_DAYS = {"Su": 400.0, "Mo": 30.0, "Me": 450.0, "Ve": 450.0, "Ma": 800.0, "Ju": 4500.0,
                           "Sa": 11200.0}
# AV §2.4 h_B (days): a monotonic sub-interval holds at most one 3°45′ boundary
KAKSHYA_GRID_DAYS = {"Su": 1.0, "Mo": 0.125, "Ma": 1.0, "Me": 1.0, "Ju": 1.0, "Ve": 1.0, "Sa": 1.0}
KAKSHYA_CLASSES = 96  # AV §1: 12 signs x 8 slots
STATION_GRAHAS = ("Ma", "Me", "Ju", "Ve", "Sa")  # AV §2.4: the bodies whose stations split the grid intervals
# AV §2.4, §2.4.1 V_B (°/d): the parallax-rate bound, 1.25 times the largest |dp/dt| measured, rounded up. A grid
# interval with a station, or with |v_geo| below V_B at an end, is a wobble interval under topocentric positions.
PARALLAX_RATE_BOUND = {"Ma": 0.05, "Me": 0.035, "Ve": 0.075, "Ju": 0.005, "Sa": 0.0025}
WOBBLE_SUBGRID_DAYS = 1.0 / 64.0  # AV §2.4 δ (22.5 min): the sub-grid step inside a wobble interval
WOBBLE_SUBGRID_POINTS = 63  # AV §2.4: the sub-grid points a + j·δ, j = 1 .. 63, that lie before b


def kakshya_class(lon):
    """AV §1 kc(λ) = 8·sign + index, {sign, index} = kakshyaOf(λ) (T §6.1)."""
    k = transits.kakshya_of(lon)
    return 8 * k["sign"] + k["index"]


class _BinduTrack:
    """λ_B, the chart's own sidereal longitude of one body (topocentric iff core.positions.topocentric, from the natal
    place), and retro_B, T §2's geocentric motion predicate, each instant evaluated once (AV §1)."""

    def __init__(self, body, sky, place):
        self.body, self.node_type = body, sky["core.nodes.type"]
        self.topo = None
        if sky["core.positions.topocentric"]:
            if place is None:
                raise transits.TransitError("INVALID_INPUT", "topocentric positions need the natal place")
            self.topo = (place["lon"], place["lat"], float(place.get("alt", 0.0) or 0.0))
        self._lon, self._speed = {}, {}

    def _eval(self, t, topo):
        b = astro.body_position(t, self.body, topo, self.node_type)
        if topo is self.topo:
            self._lon[t] = b["lon"]
        if topo is None:
            self._speed[t] = b["speedLon"]

    def lon(self, t):
        if t not in self._lon:
            self._eval(t, self.topo)
        return self._lon[t]

    def geo_speed(self, t):
        """v_geo,B(t), the geocentric sidereal speed (°/d), whatever core.positions.topocentric says."""
        if t not in self._speed:
            self._eval(t, None)
        return self._speed[t]

    def retro(self, t):
        """T §2: the geocentric sidereal speed is below 0 (the topocentric speed is never read)."""
        return self.geo_speed(t) < 0

    def wobble(self, a, b):
        """AV §2.4.1: [a, b] is a wobble interval under topocentric positions (Ma-Sa only): it holds a station
        (retro_B differs at its ends) or |v_geo,B| < V_B at either end. Never one under geocentric positions."""
        if self.topo is None or self.body not in PARALLAX_RATE_BOUND:
            return False
        vb = PARALLAX_RATE_BOUND[self.body]
        return self.retro(a) != self.retro(b) or abs(self.geo_speed(a)) < vb or abs(self.geo_speed(b)) < vb


def next_kakshya_bindu(body, rows, jd_ut, settings, place=None):
    """AV §2 (AV1): the earliest entry after jd_ut of `body` into a kakṣyā slot whose lord gave it a bindu.

    rows: the body's prastāra, 8 rows of 12 in CONTRIB order (the Lagna's row last); settings: the flat sky settings
    (astro.sky_settings: ayanāṃśa, node type, core.positions.topocentric); place: {lat, lon, alt}, the observer under
    topocentric positions. Returns {body, jdUt, searchEnd, next}, next = None or {jdUt, sign, slot, lord, motion}.
    The search is AV §2.4 on the full grid with the reference bisection for every bracket: each grid interval is split
    at its station and, when it is a wobble interval (AV §2.4.1), at the sub-grid a + j·δ, the points merged in time
    order without repeats. It stops at the first qualifying crossing, which is the earliest listed. Raises
    transits.TransitError with the AV §2.1 codes and messages."""
    if body not in PLANETS:
        raise transits.TransitError("INVALID_INPUT", "nextKakshyaBindu: %s has no aṣṭakavarga of its own" % body)
    if isinstance(jd_ut, bool) or not isinstance(jd_ut, (int, float)) or not math.isfinite(jd_ut):
        raise transits.TransitError("INVALID_INPUT", "nextKakshyaBindu: jdUt must be a finite number")
    if not astro.JD_MIN <= jd_ut <= astro.JD_MAX:
        raise transits.TransitError("DATE_OUT_OF_RANGE", "nextKakshyaBindu: jdUt is outside the ephemeris range")
    search_end = min(jd_ut + NEXT_BINDU_HORIZON_DAYS[body], astro.JD_MAX)
    result = {"body": body, "jdUt": jd_ut, "searchEnd": search_end, "next": None}
    if search_end <= jd_ut:  # jd_ut = jdUtMax: no crossing can lie after it, and no ephemeris call is made
        return result
    bindu = {("As" if c == "La" else c): rows[i] for i, c in enumerate(CONTRIB)}
    astro.apply_sidereal_mode(settings)
    tr = _BinduTrack(body, settings, place)

    def kc(t):
        return kakshya_class(tr.lon(t))

    grid = transits.grid(jd_ut, search_end, jd_ut, search_end, KAKSHYA_GRID_DAYS[body])
    for a, b in zip(grid, grid[1:]):
        inner = set()
        if body in STATION_GRAHAS and tr.retro(a) != tr.retro(b):
            st = transits.refine(tr.retro, a, b)  # T §3.3: splits the interval, never emitted
            if st < b:
                inner.add(st)
        if tr.wobble(a, b):  # AV §2.4.1: pieces of at most δ, the float64 expression a + j*δ
            inner.update(t for t in (a + j * WOBBLE_SUBGRID_DAYS for j in range(1, WOBBLE_SUBGRID_POINTS + 1))
                         if t < b)
        pts = [a] + sorted(inner) + [b]
        for x, y in zip(pts, pts[1:]):  # the pieces, ascending
            frm, to = kc(x), kc(y)
            if frm == to:
                continue
            if to == (frm + 1) % KAKSHYA_CLASSES:
                motion = "direct"
            elif to == (frm - 1) % KAKSHYA_CLASSES:
                motion = "retrograde"
            else:
                raise transits.TransitError(
                    "INTERNAL", "nextKakshyaBindu: %s kakṣyā %d → %d between %r and %r: the step bounds of IR-AV §2.4 "
                                "were violated" % (body, frm, to, x, y))
            e = transits.refine(kc, x, y)
            sign, slot = divmod(to, 8)
            lord = transits.KAKSHYA_ORDER[slot]
            if jd_ut < e < search_end and bindu[lord][sign] == 1:
                result["next"] = {"jdUt": e, "sign": sign, "slot": slot, "lord": lord, "motion": motion}
                return result
    return result


def av_natal_signs(case, sky):
    """The D1 signs {Su..Sa, Ra, Ke, La} of a case's chart under the sky settings: the chart's own positions
    (astro.chart_bodies, topocentric per the settings, nodes per core.nodes.type) and the Lagna (AC §5.1)."""
    jd, lat, lon = case["jd_ut"], case["lat"], case["lon"]
    b = astro.chart_bodies(jd, lat, lon, float(case.get("alt", 0.0) or 0.0), sky)
    signs = {p: sign_of(b[p]["lon"]) for p in astro.PLANETS}
    signs["La"] = sign_of(astro.lagna(jd, lat, lon))
    return signs


def _trace_row(rec):
    """AV §9: one record of AV §3.1 as the dump's list [sign, tri_branch, tri_before, tri_after, eka_branch,
    eka_before, eka_after, null | [counted, node_free_branch, node_free_after]]."""
    tri, eka = rec["trikona"], rec["ekadhipatya"]
    nodes = eka.get("nodes")
    return [rec["sign"], tri["branch"], tri["before"], tri["after"], eka["branch"], eka["before"], eka["after"],
            None if nodes is None else [list(nodes["counted"]), nodes["branch"], nodes["after"]]]


def av_trace_ext(case):
    """ARCHITECTURE "Extension registry" entry for `av-trace-ext` (AV §9): AV1 for the seven grahas from the case's
    chart instant, AV2's trace, AV3's offsets and their flag (AV §4.1, from the case's own prastāra rows, offsets and
    signs) and AV4's citation, under the case's calc patch (dump.py has already nulled the section for any leaf outside
    VARIANTS["av-trace-ext"]) and its fixed ΔT."""
    sky = astro.sky_settings()
    s = _settings(settings_from_dump(AV_CALC_PATHS))
    variant = s["strength.ashtakavarga.bavVariant"]
    place = {"lat": case["lat"], "lon": case["lon"], "alt": float(case.get("alt", 0.0) or 0.0)}
    try:
        signs = av_natal_signs(case, sky)
        rows = {p: prastara(p, signs, variant) for p in PLANETS}
        next_bindu = {}
        for p in PLANETS:
            r = next_kakshya_bindu(p, rows[p], case["jd_ut"], sky, place)
            n = r["next"]
            next_bindu[p] = {"search_end_jd": r["searchEnd"],
                             "next": None if n is None else {"t_jd": n["jdUt"], "sign": n["sign"], "slot": n["slot"],
                                                             "lord": n["lord"], "motion": n["motion"]}}
        trace = {t: [_trace_row(rec) for rec in recs] for t, recs in shodhana_trace(signs, s).items()}
        offsets = bav_offsets(variant)
        return {"next_bindu": next_bindu, "trace": trace, "bav_offsets": offsets,
                "bav_offsets_hold": bav_offsets_hold(rows, offsets["table"], signs),
                "kakshya_source": KAKSHYA_SOURCE}
    finally:
        astro.init()


if __name__ == "__main__":
    import json
    import sys
    c = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {
        "id": "V2", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}
    print(json.dumps(dump(c), indent=1))
