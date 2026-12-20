"""Independent oracle: chara karakas, kārakāṃśa, arudhas (D1 and varga), special lagnas, upagrahas (JM §6-§9), their
core dump sub-objects and the `jaimini2-ext` cross-check section (JM §17), and the alternate kāraka schemes (JA3,
docs/spec/redesign/IR-JA.md §4.1, written from that spec delta only).

Written only from docs/spec/jaimini-misc.md (cited as JM §x), with sunrise, the Vedic day and the Lagna from
docs/spec/astro-core.md (AC §x) via astro.py (next_rise, next_set, lagna, body), varga signs from docs/spec/vargas.md
(V §x) via vargas.py, and sign lords, dignities and rasi drishti from dignity.py. Never written from, or checked
against, the TypeScript engine. Planet codes: Su Mo Ma Me Ju Ve Sa Ra Ke. Sign index 0 = Aries.

The Vedic day (AC §6.4, the single polar predicate JM §8.7 and §9.4 read) is implemented here from the spec's own
notation (w(t), A(n), R(n)) on astro.next_rise / astro.next_set (it was written while the E5 oracle's sunwin.py was
being changed). oracle/tests/test_jaimini.py checks it against E5.json's JPL vectors and requires it to be
bit-identical to astro.vedic_day_at, so in effect the oracle has one polar predicate.

Settings are dotted calc paths (JM §0.3, §17 with the `jaimini.` prefix of the jaimini unit); DEFAULTS holds the
values of a fresh install after defaults epoch 1 (JM §9.3.3: Māndi at the middle of Saturn's part). Functions that
take explicit options keep their historical defaults except `time_upagrahas`, whose Māndi default is now `middle`.
"""

import math

import swisseph as swe

import astro
import dump_settings
import vargas as V
from astro import norm, sign_index, deg_in_sign, is_odd_sign
from dignity import CO_LORDS, EXALT_SIGN, LORD, NINE, SEVEN, rasi_aspects

# ---------------------------------------------------------------------------------------------
# Settings (JM §0.3, §9.3.3, §17). Paths are CalcSettings dotted paths; values are validated.
# ---------------------------------------------------------------------------------------------
DEFAULTS = {
    "jaimini.karaka.scheme": "eight",                 # JM §6.1
    "jaimini.karaka.tiePrecision": "full",            # JM §6.1
    "jaimini.arudha.exceptions": "bphs",              # JM §7
    "jaimini.arudha.coLord": "pvrStrength",           # JM §7.3
    "jaimini.arudha.upapadaHouse": "twelfth",         # JM §7
    "jaimini.specialLagna.ghatiUnit": "civil24min",   # JM §8
    "jaimini.varnada.addSubBy": "signParity",         # JM §8.4
    "jaimini.varnada.finalCountBy": "lagnaParity",    # JM §8.4
    "jaimini.pranapada.sunAt": "birth",               # JM §8.6
    "jaimini.upagraha.portionLordless": "bphsEighth",  # JM §9.2
    "jaimini.upagraha.gulikaPoint": "start",          # JM §9.3.2
    "jaimini.upagraha.mandiPoint": "middle",          # JM §9.3.3 (fresh installs, defaults epoch 1)
    "jaimini.upagraha.kalaVelaPoint": "middle",       # JM §9.3.2
    "core.nodes.type": "mean",                        # JM §0.3 (consumed; AC §3.2)
    "core.sunrise.definition": "hinduGeometric",      # JM §0.3 (consumed through the Vedic day; AC §6.1)
    "core.sunrise.pressureHPa": astro.DEFAULT_PRESSURE,      # AC §6.1
    "core.sunrise.temperatureC": astro.DEFAULT_TEMPERATURE,  # AC §6.1
    "core.sunrise.useElevation": False,               # AC §6.1 Review log 11 (with the case alt)
}

CHOICES = {
    "jaimini.karaka.scheme": ("eight", "sevenNoPitri", "sevenMatruPutraSame"),
    "jaimini.karaka.tiePrecision": ("full", "arcsecond"),
    "jaimini.arudha.exceptions": ("bphs", "none"),
    "jaimini.arudha.coLord": ("pvrStrength", "parashariSingle"),
    "jaimini.arudha.upapadaHouse": ("twelfth", "byLagnaParity"),
    "jaimini.specialLagna.ghatiUnit": ("civil24min", "vedicDay"),
    "jaimini.varnada.addSubBy": ("signParity", "countParity"),
    "jaimini.varnada.finalCountBy": ("lagnaParity", "resultParity"),
    "jaimini.pranapada.sunAt": ("birth", "sunrise"),
    "jaimini.upagraha.portionLordless": ("bphsEighth", "afterSaturn"),
    "jaimini.upagraha.gulikaPoint": ("start", "middle", "end"),
    "jaimini.upagraha.mandiPoint": ("middle", "start", "end", "keralaGhatiTable"),
    "jaimini.upagraha.kalaVelaPoint": ("middle", "start", "end"),
    "core.nodes.type": ("mean", "true"),
    "core.sunrise.definition": tuple(astro.SUNRISE_DEFINITIONS),
}

# AC §6.4: every sunrise leaf moves the Vedic day the special lagnas and upagrahas read (useElevation with the place
# elevation, AC §6.1 Review log 11)
_SUNRISE_LEAVES = ["core.sunrise.definition", "core.sunrise.pressureHPa", "core.sunrise.temperatureC",
                   "core.sunrise.useElevation"]

# py/dump_settings.py: the calc-patch leaves each section implements. The core keys "karakas" and "arudhas" are
# computed by dump.py from arguments it passes (mean-node longitudes; arudhas() is shared with strength_ext.py), so
# they declare no leaf.
VARIANTS = {
    "jaimini2-ext": sorted(DEFAULTS),
    "special_lagnas": ["jaimini.specialLagna.ghatiUnit"] + _SUNRISE_LEAVES,
    "upagrahas": ["jaimini.upagraha.gulikaPoint", "jaimini.upagraha.mandiPoint", "jaimini.upagraha.portionLordless",
                  "jaimini.upagraha.kalaVelaPoint"] + _SUNRISE_LEAVES,
}


def settings_with(patch=None):
    """DEFAULTS overlaid with `patch` ({dotted path: value}); raises ValueError on an unknown path or value."""
    s = dict(DEFAULTS)
    for k, v in (patch or {}).items():
        if k not in DEFAULTS:
            raise ValueError("unknown jaimini oracle setting %r" % k)
        s[k] = v
    for k, allowed in CHOICES.items():
        if s[k] not in allowed:
            raise ValueError("invalid value %r for %s" % (s[k], k))
    for k in ("core.sunrise.pressureHPa", "core.sunrise.temperatureC"):
        v = s[k]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            raise ValueError("invalid value %r for %s" % (v, k))
        s[k] = float(v)
    if not isinstance(s["core.sunrise.useElevation"], bool):
        raise ValueError("invalid value %r for core.sunrise.useElevation" % (s["core.sunrise.useElevation"],))
    return s


def case_settings():
    """The settings of the dump case in scope (py/dump_settings.py), validated."""
    return settings_with({k: dump_settings.value(k, d) for k, d in DEFAULTS.items()})


def sun_opts(s, elevation=0.0):
    """AC §6.1 sunrise options from the settings and the place elevation in metres (used only under
    core.sunrise.useElevation, with Review log 11's horizon dip for the refracted definitions; astro._rise_trans)."""
    return astro.SunOpts(s["core.sunrise.definition"], s["core.sunrise.pressureHPa"], s["core.sunrise.temperatureC"],
                         s["core.sunrise.useElevation"], elevation)


# ---------------------------------------------------------------------------------------------
# JM §6 chara karakas (DEFAULT scheme eight, tiePrecision full)
# ---------------------------------------------------------------------------------------------
KARAKA_NAMES = {
    "eight": ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"],
    "sevenNoPitri": ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"],
    "sevenMatruPutraSame": ["AK", "AmK", "BK", "MK/PK", "PiK", "GK", "DK"],
}
KARAKAMSHA_RULE_ID = "jaimini.karakamsha.rath-pvr"  # JM §6.2
ENGLISH = {"Su": "Sun", "Mo": "Moon", "Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus", "Sa": "Saturn",
           "Ra": "Rāhu", "Ke": "Ketu"}


def karaka_advancement(p, lon):
    """JM §6.1: degrees traversed in sign; Rahu measured from the end (30 - d)."""
    d = deg_in_sign(lon)
    return 30.0 - d if p == "Ra" else d


def karaka_groups(lons, scheme="eight", tie_precision="full"):
    """JM §6.1 groups of equal advancement in descending order: [{slot, planets, adv}], planets in SU..RA order.

    slot = index into KARAKA_NAMES[scheme] of the karaka the group holds; the next |G|-1 names are vacant.
    """
    participants = SEVEN + (["Ra"] if scheme == "eight" else [])
    adv = {p: karaka_advancement(p, lons[p]) for p in participants}
    if tie_precision == "arcsecond":
        key = {p: math.floor(adv[p] * 3600.0) for p in participants}
    else:
        key = adv
    # stable sort: descending advancement, ties kept in SU MO MA ME JU VE SA RA order
    order = sorted(participants, key=lambda p: -key[p])
    groups, slot, i = [], 0, 0
    while i < len(order):
        group = [order[i]]
        while i + len(group) < len(order) and key[order[i + len(group)]] == key[order[i]]:
            group.append(order[i + len(group)])
        groups.append({"slot": slot, "planets": group, "adv": adv[group[0]]})
        slot += len(group)
        i += len(group)
    return groups


def chara_karakas(lons, scheme="eight", tie_precision="full"):
    """JM §6.1. lons = {code: lon} (needs Su..Sa, and Ra for 'eight').

    Returns {karaka name: [planet codes]} ([] = vacant). Equal advancement shares one karaka
    and leaves the following |G|-1 names vacant.
    """
    names = KARAKA_NAMES[scheme]
    result = {n: [] for n in names}
    for g in karaka_groups(lons, scheme, tie_precision):
        if g["slot"] < len(names):
            result[names[g["slot"]]] = list(g["planets"])
    return result


def _join_names(items):
    """'A', 'A and B', 'A, B and C' (JM §6.1 message)."""
    items = list(items)
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " and " + items[-1]


def _dms_trunc(deg):
    """JM §6.1: advancement truncated to whole arcseconds, written D°MM′SS″."""
    s = int(math.floor(deg * 3600.0))
    return "%d°%02d′%02d″" % (s // 3600, (s % 3600) // 60, s % 60)


def karaka_ties(lons, scheme="eight", tie_precision="full"):
    """JM §6.1 KARAKA_TIE warnings, one per group with |G| >= 2, in group order (the AK group first)."""
    names = KARAKA_NAMES[scheme]
    out = []
    for g in karaka_groups(lons, scheme, tie_precision):
        ps = g["planets"]
        if len(ps) < 2:
            continue
        slot = g["slot"]
        karaka = names[slot]
        vacant = names[slot + 1:slot + len(ps)]
        msg = "%s have the same advancement (%s): %s are %s; %s %s no graha (use the sthira kāraka)." % (
            _join_names(ENGLISH[p] for p in ps), _dms_trunc(g["adv"]), "both" if len(ps) == 2 else "all", karaka,
            _join_names(vacant), "has" if len(vacant) == 1 else "have")
        out.append({"code": "KARAKA_TIE", "severity": "warning" if slot == 0 else "info",
                    "source": "jaimini-misc §6.1",
                    "data": {"karaka": karaka, "planets": ",".join(ps), "vacant": ",".join(vacant),
                             "tiePrecision": tie_precision},
                    "message": msg})
    return out


def karakamsha(lons, scheme="eight", tie_precision="full"):
    """JM §6.2: the D9 sign (V §2, the vargas module's rule) of every graha in the AK group, from its ACTUAL
    longitude (Rahu included; his 30 - d only ranks him)."""
    ak = karaka_groups(lons, scheme, tie_precision)[0]["planets"]
    return {"candidates": [[p, V.varga_sign(lons[p], "D9")] for p in ak], "ambiguous": len(ak) > 1,
            "ruleId": KARAKAMSHA_RULE_ID}


def karaka_assignments(lons, scheme="eight", tie_precision="full"):
    """JM §6.1 assignments, as IR-JA §4.1 lists them: one {karaka, planet, advancement} per participant in slot order
    (a tie group's members in SU..RA order, each with the group's name and its own advancement, Rahu 30 - d), each
    vacant name in its place as {karaka, planet: None, advancement: None}."""
    names = KARAKA_NAMES[scheme]
    out = []
    for g in karaka_groups(lons, scheme, tie_precision):
        slot, ps = g["slot"], g["planets"]
        out.extend({"karaka": names[slot], "planet": p, "advancement": karaka_advancement(p, lons[p])} for p in ps)
        out.extend({"karaka": v, "planet": None, "advancement": None} for v in names[slot + 1:slot + len(ps)])
    return out


def karaka_alternates(lons, scheme="eight", tie_precision="full"):
    """IR-JA §4.1 (JA3): [{scheme, assignments}] for each scheme other than `scheme`, in the settings enum's order,
    from the same longitudes and tie precision. No KARAKA_TIE and no kārakāṃśa: the configured scheme's are the
    chart's. lons needs Su..Sa and Ra (the 'eight' alternate ranks Rahu whatever the configured scheme)."""
    return [{"scheme": s, "assignments": karaka_assignments(lons, s, tie_precision)}
            for s in CHOICES["jaimini.karaka.scheme"] if s != scheme]


# ---------------------------------------------------------------------------------------------
# JM §7 arudha padas (DEFAULT exceptions bphs, coLord pvrStrength, upapadaHouse twelfth)
# ---------------------------------------------------------------------------------------------


def _conjoined_count(c, signs):
    """JM §7.3 rule 1: other grahas among Su..Ke in the same sign (nodes counted, [IMPL]; PVR-JH Chart 15)."""
    return sum(1 for q in NINE if q != c and q in signs and signs[q] == signs[c])


def _rule2_count(c, signs):
    """JM §7.3 rule 2: items [Ju, Me, dispositor] conjoined with or rasi-aspecting c; each item counts once, items
    may be the same graha (PVR Example 73)."""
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


def co_lord_choice(h, signs, degs):
    """JM §7.3 pvrStrength for Sc (h = 7: Ma/Ke) or Aq (h = 10: Sa/Ra) -> (lord, deciding rule).

    signs = {code: sign} and degs = {code: degrees in that sign, [0, 30)} of the chart being used (D1, or a varga with
    its vargaDeg, JM §7.4). rule is 0..5, or "fallback" (rule 5 tied: the Parashari single lord, [IMPL]).
    """
    a, b = CO_LORDS[h]  # a = Parashari single lord
    # rule 0: exactly one co-lord occupies the sign -> take the other; both -> go on ([IMPL])
    in_a, in_b = signs[a] == h, signs[b] == h
    if in_a and not in_b:
        return b, 0
    if in_b and not in_a:
        return a, 0
    # rule 1: conjoined with more planets
    ca, cb = _conjoined_count(a, signs), _conjoined_count(b, signs)
    if ca != cb:
        return (a if ca > cb else b), 1
    # rule 2: conjoined with / rasi-aspected by more of {Ju, Me, own dispositor}
    ra, rb = _rule2_count(a, signs), _rule2_count(b, signs)
    if ra != rb:
        return (a if ra > rb else b), 2
    # rule 3: exalted (sign level, dignity.nodeScheme bphs47)
    ea, eb = signs[a] == EXALT_SIGN[a], signs[b] == EXALT_SIGN[b]
    if ea != eb:
        return (a if ea else b), 3
    # rule 4: stronger sign by modality: dual > fixed > movable
    ma, mb = signs[a] % 3, signs[b] % 3
    if ma != mb:
        return (a if ma > mb else b), 4
    # rule 5: greater advancement, Rahu AND Ketu measured from the end of the sign (30 - d)
    def adv(p):
        return 30.0 - degs[p] if p in ("Ra", "Ke") else degs[p]
    da, db = adv(a), adv(b)
    if da != db:
        return (a if da > db else b), 5
    return a, "fallback"


def stronger_co_lord(h, signs, lons):
    """JM §7.3 pvrStrength on D1: the lord only (rule 5 on degrees in the D1 sign)."""
    return co_lord_choice(h, signs, {p: deg_in_sign(l) for p, l in lons.items()})[0]


def lord_for(h, signs, lons, co_lord="pvrStrength"):
    """JM §7.1 lordFor(H) with JM §7.3 co-lord handling."""
    if h in CO_LORDS and co_lord == "pvrStrength":
        return stronger_co_lord(h, signs, lons)
    return LORD[h]


def _pada(h, lsign, exceptions):
    """JM §7.1 core: count from H to the lord's sign, as many again from the lord; 29.4-5 exceptions."""
    c = (lsign - h) % 12
    a = (lsign + c) % 12
    if exceptions == "bphs" and (a == h or a == (h + 6) % 12):
        a = (a + 9) % 12
    return a


def arudha(n, asc_sign, signs, lons, exceptions="bphs", co_lord="pvrStrength"):
    """JM §7.1 arudha(n): pada of the n-th whole-sign house."""
    h = (asc_sign + n - 1) % 12
    return _pada(h, signs[lord_for(h, signs, lons, co_lord)], exceptions)


def arudhas(asc_lon, lons, **opts):
    """A1..A12 (A12 = UL under DEFAULT upapadaHouse twelfth)."""
    signs = {p: sign_index(l) for p, l in lons.items()}
    asc = sign_index(asc_lon)
    return {"A%d" % n: arudha(n, asc, signs, lons, **opts) for n in range(1, 13)}


def arudha_set(lagna, signs, degs, exceptions="bphs", co_lord="pvrStrength", upapada_house="twelfth"):
    """JM §7.1/§7.3 with §7.4 inputs: {lagna, padas[A1..A12], ul, ul_house, co_lords{scorpio, aquarius}}.

    signs/degs: sign and degrees-in-sign of Su..Ke in the chart used (D1, or a varga: varga sign and vargaDeg).
    co_lords: [lord, rule] with rule 0..5, "fallback" or "parashariSingle".
    """
    co, lords = {}, {}
    for h, name in ((7, "scorpio"), (10, "aquarius")):
        if co_lord == "parashariSingle":
            lord, rule = LORD[h], "parashariSingle"
        else:
            lord, rule = co_lord_choice(h, signs, degs)
        co[name] = [lord, rule]
        lords[h] = lord
    padas = []
    for n in range(1, 13):
        h = (lagna + n - 1) % 12
        padas.append(_pada(h, signs[lords.get(h, LORD[h])], exceptions))
    ul_house = 2 if (upapada_house == "byLagnaParity" and not is_odd_sign(lagna)) else 12
    return {"lagna": lagna, "padas": padas, "ul": padas[ul_house - 1], "ul_house": ul_house, "co_lords": co}


# V §2, §4: the charted vargas (SHODASHAVARGA order, then the extras; D150 only under vargas.experimental, which is
# not a declared leaf here).
CHARTED_VARGAS = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45",
                  "D60", "D5", "D6", "D8", "D11", "D81", "D108", "D144"]

_D30_BOUNDS_ODD = [0.0, 5.0, 10.0, 18.0, 25.0, 30.0]   # V §2.1
_D30_BOUNDS_EVEN = [0.0, 5.0, 12.0, 20.0, 25.0, 30.0]


def varga_deg(lon, key):
    """V §1.4 vargaDeg: d*N - 30*p for an equal division; (d - segStart)/(segEnd - segStart)*30 for D30."""
    s, d = V.split_longitude(lon)
    if key == "D30":
        b = _D30_BOUNDS_ODD if s % 2 == 0 else _D30_BOUNDS_EVEN
        for i in range(5):
            if d < b[i + 1]:
                return (d - b[i]) / (b[i + 1] - b[i]) * 30.0
        return (d - b[4]) / (b[5] - b[4]) * 30.0  # unreachable for d < 30
    n = int(key[1:])
    p = V.part_index(d, n)
    return d * n - 30.0 * p


def varga_arudhas(asc_lon, lons, keys=CHARTED_VARGAS, exceptions="bphs", co_lord="pvrStrength",
                  upapada_house="twelfth"):
    """JM §7.4 byVarga: one arudha set per charted varga; D1 from D1 signs and degrees (the top-level set)."""
    out = {}
    for key in keys:
        if key == "D1":
            signs = {p: sign_index(lons[p]) for p in NINE}
            degs = {p: deg_in_sign(lons[p]) for p in NINE}
            lagna = sign_index(asc_lon)
        else:
            signs = {p: V.varga_sign(lons[p], key) for p in NINE}
            degs = {p: varga_deg(lons[p], key) for p in NINE}
            lagna = V.varga_sign(asc_lon, key)
        out[key] = arudha_set(lagna, signs, degs, exceptions, co_lord, upapada_house)
    return out


# ---------------------------------------------------------------------------------------------
# AC §6.4 the Vedic day (the single polar predicate consumed by JM §8.7 and §9.4)
# ---------------------------------------------------------------------------------------------
_DAY_CACHE = {}


def _window_of(t, lon):
    """AC §6.4 notation: w(t) = floor(t + 0.75 + λ/360)."""
    return int(math.floor(t + 0.75 + lon / 360.0))


def _search_start(n, lon):
    """AC §6.4 notation: A(n) = (n − 0.75) − λ/360 (same operation order as the spec)."""
    return (n - 0.75) - lon / 360.0


def vedic_day_at(t, lat, lon, opts=None, shift=0):
    """AC §6.4.2/§6.4.3 vedicDayAt, written from the spec's notation on astro.next_rise / astro.next_set only.

    Returns {sunrise, sunset, next_sunrise (JD UT or None), vara (0 = Sunday, or None), flags {dayParts, ishta,
    night}, day_night ('day' | 'night' | None), missing [...]}. Same keys as astro.hindu_day for the first four, so
    portion_instant() reads it.
    """
    opts = opts or astro.SunOpts()
    ck = (t, lat, lon, opts.definition, opts.pressure, opts.temperature, opts.use_elevation, opts.elevation, shift,
          swe.deltat(t))
    if ck in _DAY_CACHE:
        return _DAY_CACHE[ck]
    memo = {}

    def R(n):  # AC §6.4 notation: R(n) = nextRise(A(n)) if not NONE and < A(n) + 1, else NONE
        if n not in memo:
            a = _search_start(n, lon)
            r = astro.next_rise(a, lat, lon, opts)
            memo[n] = r if (r is not None and r < a + 1.0) else None
        return memo[n]

    w = _window_of(t, lon)
    if R(w) is not None and R(w) <= t:
        n = w
    elif R(w - 1) is None:
        n = None
    elif R(w) is not None:
        n = w - 1  # t is before this window's sunrise
    elif t < R(w - 1) + 1.0:
        n = w - 1  # window w has no sunrise: day w - 1 lasts at most 1 d
    else:
        n = None
    if n is None:
        day = {"sunrise": None, "sunset": None, "next_sunrise": None, "vara": None,
               "flags": {"dayParts": False, "ishta": False, "night": False}, "day_night": None,
               "missing": ["sunrise"]}
    else:
        sr = R(n)
        nsr = R(n + 1)
        end = nsr if nsr is not None else sr + 1.0
        s = astro.next_set(sr, lat, lon, opts)  # searched from the canonical sunrise itself
        ss = s if (s is not None and sr < s < end) else None
        day_parts = ss is not None
        night = ss is not None and nsr is not None
        if day_parts and t < ss:
            dn = "day"
        elif night and t >= ss:
            dn = "night"
        else:
            dn = None
        day = {"sunrise": sr, "sunset": ss, "next_sunrise": nsr, "vara": (n + 1 + shift) % 7,
               "flags": {"dayParts": day_parts, "ishta": True, "night": night}, "day_night": dn,
               "missing": [m for m, v in (("sunset", ss), ("nextSunrise", nsr)) if v is None]}
    if len(_DAY_CACHE) > 64:
        _DAY_CACHE.clear()
    _DAY_CACHE[ck] = day
    return day


_EVENT_TEXT = {"sunrise": "sunrise", "sunset": "sunset", "nextSunrise": "next sunrise"}


def _missing_list(day):
    """JM §8.7 `<list>`: the missing events joined with ' or '; 'usable sunrise' when none is missing."""
    if not day["missing"]:
        return "usable sunrise"
    return " or ".join(_EVENT_TEXT[m] for m in day["missing"])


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
    return _pranapada_v(sun_lon, dmin * 2.5)


def _pranapada_v(sun_lon, v):
    """JM §8.6 with the vighati count V given (adv = 2V degrees)."""
    extra = (0.0, 240.0, 120.0)[sign_index(sun_lon) % 3]
    return norm(sun_lon + 2.0 * v + extra)


def special_lagnas_full(t_birth, day, sun_birth, moon_lon, asc_lon, s=None):
    """JM §8, §8.4-§8.7 for one birth, reading the Vedic day `day` (vedic_day_at).

    Returns (values, warnings). values: sunrise_jd, elapsed_minutes, ghatis, bhava, hora, ghati, varnada (sign),
    pranapada, sree. Under §8.7 everything but sree is null unless the day is ishta (and, for the ghati-based values,
    the ghati unit is usable); then one SUNRISE_POLAR (scope specialLagnas).
    """
    s = s or DEFAULTS
    unit = s["jaimini.specialLagna.ghatiUnit"]
    ishta = day["flags"]["ishta"]
    unit_ok = unit == "civil24min" or day["flags"]["night"]
    out = {"sunrise_jd": None, "elapsed_minutes": None, "ghatis": None, "bhava": None, "hora": None, "ghati": None,
           "varnada": None, "pranapada": None, "sree": sree_lagna(moon_lon, asc_lon)}
    warnings = []
    if ishta:
        t_sr = day["sunrise"]
        dmin = (t_birth - t_sr) * 1440.0
        out["sunrise_jd"] = t_sr
        out["elapsed_minutes"] = dmin
    if ishta and unit_ok:
        if unit == "civil24min":
            g = dmin / 24.0
            v = dmin * 2.5  # JM §8.6: vighatis since sunrise, 1 vighati = 24 s
        else:  # vedicDay: 1 ghati = (next sunrise - sunrise)/60
            g = (t_birth - t_sr) / ((day["next_sunrise"] - t_sr) / 60.0)
            v = g * 60.0  # JM §8.6: V = 60 G, in the same ghati unit
        s0 = astro.body(t_sr, "Su")["lon"]
        out["ghatis"] = g
        out["bhava"] = norm(s0 + 6.0 * g)
        out["hora"] = norm(s0 + 12.0 * g)
        out["ghati"] = norm(s0 + 30.0 * g)
        out["varnada"] = varnada_sign(sign_index(asc_lon), sign_index(out["hora"]),
                                      s["jaimini.varnada.addSubBy"], s["jaimini.varnada.finalCountBy"])
        sun = sun_birth if s["jaimini.pranapada.sunAt"] == "birth" else s0
        out["pranapada"] = _pranapada_v(sun, v)
    else:
        warnings.append({
            "code": "SUNRISE_POLAR", "severity": "warning", "source": "jaimini-misc §8.7",
            "data": {"scope": "specialLagnas", "missing": ",".join(day["missing"]), "ghatiUnit": unit},
            "message": "Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no %s"
                       " at this place." % _missing_list(day)})
    return out, warnings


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
# JM §9.2-9.4 time-based upagrahas
# ---------------------------------------------------------------------------------------------
WEEK = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]

# JM §9.3.1 Kerala ghaṭikā table (PD XXV.2; PM ch. V): ghaṭikās after sunrise / sunset for a 30-ghaṭikā day / night
T_DAY = [26, 22, 18, 14, 10, 6, 2]
T_NIGHT = [10, 6, 2, 26, 22, 18, 14]

POINTS = ("start", "middle", "end")
TIME_UPAGRAHAS = [("gulika", "Sa"), ("mandi", "Sa"), ("kaala", "Su"), ("mrityu", "Ma"), ("ardhaprahara", "Me"),
                  ("yamaghantaka", "Ju")]


def portion_lords(weekday, night, lordless="bphsEighth"):
    """JM §9.2: 8 portion lords (None = lord-less)."""
    first = (weekday + (4 if night else 0)) % 7
    seq = [WEEK[(first + i) % 7] for i in range(7)]
    if lordless == "bphsEighth":
        return seq + [None]
    k = seq.index("Sa")
    return seq[:k + 1] + [None] + seq[k + 1:]


def upagraha_instant(start, end, weekday, night, lord, point, lordless="bphsEighth"):
    """JM §9.3.1: (t_u, portion) for `lord`'s part of [start, end), evaluated exactly in the spec's order.

    point: start | middle | end | keralaGhatiTable (Māndi only: lord must be Sa; portion is then Saturn's).
    """
    part = (end - start) / 8.0
    k = portion_lords(weekday, night, lordless).index(lord)
    ps = start + k * part
    if point == "start":
        t = ps
    elif point == "middle":
        t = ps + part / 2.0
    elif point == "end":
        t = ps + part
    elif point == "keralaGhatiTable":
        if lord != "Sa":
            raise ValueError("keralaGhatiTable is a Māndi (Saturn) point only")
        tt = (T_NIGHT if night else T_DAY)[weekday]
        t = start + (tt * (end - start)) / 30.0
    else:
        raise ValueError("unknown upagraha point %r" % (point,))
    return t, k + 1


def portion_instant(t_birth, day, lord, point, lordless="bphsEighth"):
    """JM §9.2/9.3: instant at `point` of `lord`'s portion.

    day = astro.hindu_day(...) or vedic_day_at(...) dict (sunrise, sunset, next_sunrise, vara).
    """
    night = t_birth >= day["sunset"]
    start, end = (day["sunset"], day["next_sunrise"]) if night else (day["sunrise"], day["sunset"])
    return upagraha_instant(start, end, day["vara"], night, lord, point, lordless)[0]


def time_upagrahas(t_birth, lat, lon, day, gulika_point="start", mandi_point="middle",
                   kala_vela_point="middle", lordless="bphsEighth"):
    """JM §9.3: sidereal ascendant at the given instant inside the lord's portion (no availability test; see
    time_upagrahas_full for §9.4). Māndi default `middle` (JM §9.3.3)."""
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


UPAGRAHA_PRESETS = {  # JM §9.3.3: (gulikaPoint, mandiPoint)
    "jhora": ("start", "middle"),
    "pvrBook": ("middle", "start"),
    "bphsSynonym": ("start", "start"),
}


def apply_upagraha_preset(s, name):
    """JM §9.3.3 applyUpagrahaPreset: a copy with exactly gulikaPoint and mandiPoint set."""
    g, m = UPAGRAHA_PRESETS[name]
    out = dict(s)
    out["jaimini.upagraha.gulikaPoint"] = g
    out["jaimini.upagraha.mandiPoint"] = m
    return out


def upagraha_preset_of(s):
    """JM §9.3.3 upagrahaPresetOf: the preset whose pair equals the settings' pair, else None ("Custom")."""
    pair = (s["jaimini.upagraha.gulikaPoint"], s["jaimini.upagraha.mandiPoint"])
    for name, p in UPAGRAHA_PRESETS.items():
        if p == pair:
            return name
    return None


_GULIKA_TEXT = {
    "start": "rising degree at the start of Saturn's part (BPHS 3.70)",
    "middle": "rising degree at the middle of Saturn's part (PVR §4.3)",
    "end": "rising degree at the end of Saturn's part (Praśna Mārga, Raman's notes)",
}
_MANDI_TEXT = {
    "start": "rising degree at the start of Saturn's part (PVR §4.3)",
    "middle": "rising degree at the middle of Saturn's part (Jagannātha Horā convention, per secondary sources)",
    "end": "rising degree at the end of Saturn's part (no source located)",
    "keralaGhatiTable": "rising degree at the Kerala ghaṭikā-table time (Phaladīpikā 25.2; Praśna Mārga)",
}


def upagraha_convention(s):
    """JM §9.3.3 UPAGRAHA_CONVENTION (info) for a pair with gulikaPoint != mandiPoint, else None."""
    g, m = s["jaimini.upagraha.gulikaPoint"], s["jaimini.upagraha.mandiPoint"]
    if g == m:
        return None
    return {"code": "UPAGRAHA_CONVENTION", "severity": "info", "source": "jaimini-misc §9.3",
            "data": {"gulikaPoint": g, "mandiPoint": m, "preset": upagraha_preset_of(s)},
            "message": "Gulika: %s. Māndi: %s." % (_GULIKA_TEXT[g], _MANDI_TEXT[m])}


def upagraha_setting_warnings(s):
    """JM §9.3.3: the settings-level UNVERIFIED_RULE of the upagraha keys, in this order: Māndi `end` (§15 item 8),
    then kalaVelaPoint `end` (§15 item 16). gulikaPoint values, Māndi start/middle/keralaGhatiTable and kalaVelaPoint
    middle/start are sourced (§9.3.2) and give none."""
    out = []
    if s["jaimini.upagraha.mandiPoint"] == "end":
        out.append({"code": "UNVERIFIED_RULE", "severity": "info", "source": "jaimini-misc §9.3, §15.8",
                    "message": "Māndi at the end of Saturn's part has no located source (UNVERIFIED)."})
    if s["jaimini.upagraha.kalaVelaPoint"] == "end":
        out.append({"code": "UNVERIFIED_RULE", "severity": "info", "source": "jaimini-misc §9.3, §15.16",
                    "message": "Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka at the end of their lord's part have no "
                               "located source (UNVERIFIED)."})
    return out


def time_upagrahas_full(t_birth, lat, lon, day, s=None):
    """JM §9.2-§9.4 for one birth, reading the Vedic day `day` (vedic_day_at).

    Returns (values, warnings): values {name: {lon, instant_jd, portion, night} | None} for the six time-based
    upagrahas. All six are None unless the birth is a defined day or night birth (§9.4); then one SUNRISE_POLAR
    (scope upagrahas). When defined and gulikaPoint != mandiPoint, one UPAGRAHA_CONVENTION.
    """
    s = s or DEFAULTS
    flags, ss = day["flags"], day["sunset"]
    day_birth = flags["dayParts"] and t_birth < ss
    night_birth = flags["dayParts"] and t_birth >= ss and flags["night"]
    if not (day_birth or night_birth):
        period = "night" if (flags["dayParts"] and t_birth >= ss) else None
        return {name: None for name, _ in TIME_UPAGRAHAS}, [{
            "code": "SUNRISE_POLAR", "severity": "warning", "source": "jaimini-misc §9.4",
            "data": {"scope": "upagrahas", "missing": ",".join(day["missing"]), "period": period},
            "message": "Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day"
                       " has no %s at this place." % _missing_list(day)}]
    night = t_birth >= ss
    start, end = (ss, day["next_sunrise"]) if night else (day["sunrise"], ss)
    lordless = s["jaimini.upagraha.portionLordless"]
    points = {"gulika": s["jaimini.upagraha.gulikaPoint"], "mandi": s["jaimini.upagraha.mandiPoint"]}
    out = {}
    for name, lord in TIME_UPAGRAHAS:
        point = points.get(name, s["jaimini.upagraha.kalaVelaPoint"])
        t_u, portion = upagraha_instant(start, end, day["vara"], night, lord, point, lordless)
        out[name] = {"lon": astro.lagna(t_u, lat, lon), "instant_jd": t_u, "portion": portion, "night": night}
    conv = upagraha_convention(s)
    return out, ([conv] if conv else [])


# ---------------------------------------------------------------------------------------------
# One chart (positions from the case; settings explicit)
# ---------------------------------------------------------------------------------------------


def chart_longitudes(jd, node_type="mean"):
    """Sidereal Su..Ke at jd (AC §2-§3); Rahu mean or true (core.nodes.type), Ketu = Rahu + 180."""
    lons = {p: astro.body(jd, p)["lon"] for p in SEVEN}
    if node_type == "true":
        astro.check_range(jd)
        xx, flag = astro.calc_ut(jd, swe.TRUE_NODE, astro.FLAGS_SID)  # AC §2.2.1 (4) under the star-anchored modes
        if flag < 0 or (flag & swe.FLG_SWIEPH) == 0:
            raise astro.EphemerisError("true node: Swiss Ephemeris file not used (flag %d)" % flag)
        ra = norm(xx[0])
    else:
        ra = astro.body(jd, "Ra")["lon"]
    lons["Ra"] = ra
    lons["Ke"] = norm(ra + 180.0)
    return lons


def compute(jd, lat, lon, settings=None, shift=0, lons=None, asc=None, alt=0.0):
    """Everything JM §6-§9 gives for one birth under `settings` (settings_with() output; DEFAULTS when None).

    lons/asc override the computed positions (book vectors); `alt` is the place elevation in metres (read only under
    core.sunrise.useElevation). Returns a dict with karakas, karakamsha, karaka_ties,
    arudhas (D1 set), by_varga, day, special_lagnas, time_upagrahas, sun_upagrahas, gulika_equals_mandi, warnings
    (KARAKA_TIE, SUNRISE_POLAR ×2, UPAGRAHA_CONVENTION, in that order) and setting_warnings.
    """
    s = settings or DEFAULTS
    astro.init()
    if lons is None:
        lons = chart_longitudes(jd, s["core.nodes.type"])
    if asc is None:
        asc = astro.lagna(jd, lat, lon)
    scheme, tie = s["jaimini.karaka.scheme"], s["jaimini.karaka.tiePrecision"]
    aru = dict(exceptions=s["jaimini.arudha.exceptions"], co_lord=s["jaimini.arudha.coLord"],
               upapada_house=s["jaimini.arudha.upapadaHouse"])
    by_varga = varga_arudhas(asc, lons, CHARTED_VARGAS, **aru)
    day = vedic_day_at(jd, lat, lon, sun_opts(s, alt), shift)
    sl, sl_w = special_lagnas_full(jd, day, lons["Su"], lons["Mo"], asc, s)
    tu, tu_w = time_upagrahas_full(jd, lat, lon, day, s)
    ties = karaka_ties(lons, scheme, tie)
    return {
        "karakas": chara_karakas(lons, scheme, tie),
        "karakamsha": karakamsha(lons, scheme, tie),
        "karaka_ties": ties,
        "arudhas": by_varga["D1"],
        "by_varga": by_varga,
        "day": day,
        "special_lagnas": sl,
        "time_upagrahas": tu,
        "sun_upagrahas": sun_upagrahas(lons["Su"]),
        "gulika_equals_mandi": s["jaimini.upagraha.gulikaPoint"] == s["jaimini.upagraha.mandiPoint"],
        "warnings": ties + sl_w + tu_w,
        "setting_warnings": upagraha_setting_warnings(s),
    }


# ---------------------------------------------------------------------------------------------
# Dump sub-objects (ARCHITECTURE "Cross-check canonical dump") and the jaimini2-ext section (JM §17)
# ---------------------------------------------------------------------------------------------


def _case_day(case, s):
    shift = astro.date_line_shift(case.get("tz_offset_hours"), case["lon"])  # AC §6.2 Review log 10
    return vedic_day_at(case["jd_ut"], case["lat"], case["lon"], sun_opts(s, case["alt"]), shift)


def karakas_dump(lons):
    """{AK, AmK, BK, MK, PiK, PK, GK, DK: code}; vacant -> None; shared -> 'Xx/Yy'."""
    res = chara_karakas(lons)
    return {k: ("/".join(v) if v else None) for k, v in res.items()}


def special_lagnas_dump(case, day=None):
    """{hora, ghati, bhava} longitudes (JM §8); each None when §8.7 nulls it (polar / unusable ghati unit).

    Reads the Vedic day itself (vedic_day_at, AC §6.4) under the case's settings; the `day` argument dump.py passes
    (astro.hindu_day) is not used, because it is None whenever any of the three events is missing.
    """
    s = case_settings()
    d = _case_day(case, s)
    astro.init()
    jd = case["jd_ut"]
    sl, _w = special_lagnas_full(jd, d, astro.body(jd, "Su")["lon"], astro.body(jd, "Mo")["lon"],
                                 astro.lagna(jd, case["lat"], case["lon"]), s)
    return {"hora": sl["hora"], "ghati": sl["ghati"], "bhava": sl["bhava"]}


def upagrahas_dump(case, day, sun_lon):
    """{gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu}; gulika/mandi None when §9.4 nulls them.

    Reads the Vedic day itself (vedic_day_at) under the case's settings; the `day` argument is not used (see
    special_lagnas_dump).
    """
    s = case_settings()
    tu, _w = time_upagrahas_full(case["jd_ut"], case["lat"], case["lon"], _case_day(case, s), s)
    out = {"gulika": tu["gulika"]["lon"] if tu["gulika"] else None,
           "mandi": tu["mandi"]["lon"] if tu["mandi"] else None}
    out.update(sun_upagrahas(sun_lon))
    return out


def jaimini2_ext(case):
    """JM §17 `jaimini2-ext` for one dump case, under its dump_settings.calc patch (read inside case_scope)."""
    s = case_settings()
    shift = astro.date_line_shift(case.get("tz_offset_hours"), case["lon"])
    r = compute(case["jd_ut"], case["lat"], case["lon"], s, shift, alt=case["alt"])
    sl = r["special_lagnas"]
    polar = {w["data"]["scope"] for w in r["warnings"] if w["code"] == "SUNRISE_POLAR"}
    conv = [w for w in r["warnings"] if w["code"] == "UPAGRAHA_CONVENTION"]
    return {
        "karakamsha": {"candidates": r["karakamsha"]["candidates"], "ambiguous": r["karakamsha"]["ambiguous"],
                       "rule_id": r["karakamsha"]["ruleId"]},
        "karaka_ties": [{"karaka": w["data"]["karaka"], "planets": w["data"]["planets"].split(","),
                         "vacant": w["data"]["vacant"].split(","), "severity": w["severity"]}
                        for w in r["karaka_ties"]],
        "special_lagnas": {k: sl[k] for k in ("sunrise_jd", "elapsed_minutes", "ghatis", "varnada", "sree",
                                              "pranapada")},
        "time_upagrahas": r["time_upagrahas"],
        "gulika_equals_mandi": r["gulika_equals_mandi"],
        "polar": {"special_lagnas": "specialLagnas" in polar, "upagrahas": "upagrahas" in polar},
        "convention": ({"gulika": conv[0]["data"]["gulikaPoint"], "mandi": conv[0]["data"]["mandiPoint"],
                        "preset": conv[0]["data"]["preset"]} if conv else None),
        "by_varga": r["by_varga"],
    }
