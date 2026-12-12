"""Independent reference implementation of Chara dasha (Jaimini rasi dasha), docs/spec/dashas.md §5.

Written ONLY from docs/spec/dashas.md (§0.2, §1.2, §1.5, §5) and astro-core (positions, mean node).
Ephemeris access reuses oracle/py/dashas.py (same spec-derived SE wrapper); no other oracle module.

Variants: `knrao` (DEFAULT) and `bphs`.  Options: chara.secondCycle (`twelveMinusFirst` DEFAULT |
`repeatSame`), chara.ketuInSeedReverses (False DEFAULT), chara.levels (1..3, DEFAULT 2), chara.yearLength (`inherit`
DEFAULT | any dasha.yearLength, §1.2.3) with the year models of dashas.py (§1.2, §1.2.1, §1.2.2).

A "placement" is a dict code -> absolute sidereal longitude for "As" and Su..Ke.
All instants are JD UT (dashas.md §0.2); the first MD starts exactly at jdBirthUt (§5.2, no balance).
"""

import math

import swisseph as swe

import dashas as d

SIGNS = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]
GRAHAS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]

# §0.2 odd-footed (vishamapada) signs
ODD_FOOTED = frozenset([0, 1, 2, 6, 7, 8])

# §5.3 lords; Sc and Aq have co-lords (Parashari lord first)
LORD = {0: "Ma", 1: "Ve", 2: "Me", 3: "Mo", 4: "Su", 5: "Me", 6: "Ve", 7: ("Ma", "Ke"), 8: "Ju",
        9: "Sa", 10: ("Sa", "Ra"), 11: "Ju"}

# §5.3 sign-level exaltation (SU..SA only); DEBIL = EXALT + 6
EXALT = {"Su": 0, "Mo": 1, "Ma": 9, "Me": 5, "Ju": 3, "Ve": 11, "Sa": 6}
DEBIL = {p: (s + 6) % 12 for p, s in EXALT.items()}

BOTH_IN = "BOTH_IN"


def sign_of(lon):
    return d.sign_index(lon)


def deg_in_sign(lon):
    x = d.norm(lon)
    return x - 30.0 * math.floor(x / 30.0)


# ---------------------------------------------------------------------------------------------
# §5.2 MD sequence, §5.6 AD order
# ---------------------------------------------------------------------------------------------

def forward_from(seed):
    """§5.2: forward iff the 9th sign from `seed` is odd-footed."""
    return ((seed + 8) % 12) in ODD_FOOTED


def md_sequence(asc, forward=None):
    if forward is None:
        forward = forward_from(asc)
    return [(asc + (i if forward else -i)) % 12 for i in range(12)]


def ad_order(p):
    """§5.6 adOrder(P): starts at the next sign in P's 9th-house direction; P itself is last."""
    fwd = forward_from(p)
    return [(p + (i if fwd else -i)) % 12 for i in range(1, 13)]


# ---------------------------------------------------------------------------------------------
# §5.3 years
# ---------------------------------------------------------------------------------------------

def _companions(planet, pl):
    """knrao §5.3 step 3: other grahas among Su..Ke in the planet's sign (itself and Lagna excluded)."""
    s = sign_of(pl[planet])
    return sum(1 for g in GRAHAS if g != planet and sign_of(pl[g]) == s)


def _occupants(sign, pl):
    """bphs §5.3 step 3: grahas Su..Ke in that sign (co-lord itself included)."""
    return sum(1 for g in GRAHAS if sign_of(pl[g]) == sign)


def _count(S, target_sign):
    """Inclusive count from S to the lord's sign: forward if S odd-footed, backward otherwise (§5.3)."""
    if S in ODD_FOOTED:
        return ((target_sign - S) % 12) + 1
    return ((S - target_sign) % 12) + 1


def _modality_rank(s):
    """jaimini-misc §0.2: s mod 3 -> 0 movable, 1 fixed, 2 dual; dual > fixed > movable (bphs step 4)."""
    return s % 3


def resolve_lord(S, pl, variant="knrao"):
    lords = LORD[S]
    if isinstance(lords, str):
        return lords
    A, B = lords
    a_in = sign_of(pl[A]) == S
    b_in = sign_of(pl[B]) == S
    if a_in and b_in:
        return BOTH_IN
    if a_in:
        return B
    if b_in:
        return A
    if variant == "knrao":
        ca, cb = _companions(A, pl), _companions(B, pl)
        if ca != cb:
            return A if ca > cb else B
        da, db = deg_in_sign(pl[A]), deg_in_sign(pl[B])
        if da != db:
            return A if da > db else B
        return A  # final tie -> Parashari lord [IMPL]
    if variant == "bphs":
        sa, sb = sign_of(pl[A]), sign_of(pl[B])
        # step 6 (applied first): exactly one lord's sign holds an exalted graha (SU..SA, sign level)
        ea = any(sign_of(pl[g]) == sa and EXALT[g] == sa for g in EXALT)
        eb = any(sign_of(pl[g]) == sb and EXALT[g] == sb for g in EXALT)
        if ea != eb:
            return A if ea else B
        oa, ob = _occupants(sa, pl), _occupants(sb, pl)
        if oa != ob:
            return A if oa > ob else B
        ma, mb = _modality_rank(sa), _modality_rank(sb)
        if ma != mb:
            return A if ma > mb else B
        na, nb = _count(S, sa), _count(S, sb)
        if na != nb:
            return A if na > nb else B
        return A  # final tie -> Parashari lord [IMPL by analogy with knrao]
    raise ValueError("unsupported chara variant %r" % variant)


def md_years(S, pl, variant="knrao"):
    """§5.3 years(S): knrao 1..12, bphs 0..12."""
    L = resolve_lord(S, pl, variant)
    if L == BOTH_IN:
        return 12
    ls = sign_of(pl[L])
    if ls == S:
        return 12
    y = _count(S, ls) - 1
    if variant == "bphs" and L in EXALT:
        if ls == EXALT[L]:
            y += 1
        if ls == DEBIL[L]:
            y -= 1
    return y


# ---------------------------------------------------------------------------------------------
# Timeline (§5.2, §5.5, §5.6, §1.5; year lengths §1.2, §1.2.3, §5.8)
# ---------------------------------------------------------------------------------------------

def _equal_children(start, end, signs):
    D = end - start
    n = len(signs)
    out = []
    for i, s in enumerate(signs):
        a = start + D * i / n
        b = end if i == n - 1 else start + D * (i + 1) / n
        out.append((s, a, b))
    return out


def _node(sign, start, end, depth):
    node = {"sign": sign, "start_jd": start, "end_jd": end}
    if depth > 1:
        node["sub"] = [_node(s, a, b, depth - 1) for (s, a, b) in _equal_children(start, end, ad_order(sign))]
    return node


def _chara_rule(sign):
    """§5.6: 12 equal children in adOrder(sign) (Year offsets: cum = i, total = 12)."""
    return ad_order(sign), [1] * 12, 12


def effective_year_length(year_length=d.DEFAULT_YEAR_LENGTH, chara_year_length="inherit"):
    """§1.2.3: `inherit` (DEFAULT) uses dasha.yearLength; any other value replaces it for Chara only."""
    if chara_year_length == "inherit":
        return year_length
    if chara_year_length not in d.YEAR_LENGTHS:
        raise ValueError("unsupported chara.yearLength %r" % chara_year_length)
    return chara_year_length


def chara_md_periods(jd_birth, pl, variant="knrao", second_cycle="twelveMinusFirst", ketu_in_seed_reverses=False,
                     year_length=d.DEFAULT_YEAR_LENGTH, max_age_years=d.DEFAULT_MAX_AGE_YEARS,
                     custom_year_days=d.DEFAULT_CUSTOM_YEAR_DAYS, chara_year_length="inherit", calendar_zone=None,
                     model=None):
    """MD periods (dashas.py `period` dicts with sign key, cycle, years, start_y / end_y) and the year model.

    Cycle 1: all 12 MDs from jdBirthUt (always complete).  Cycle 2: same sign sequence with years2 per §5.5, generated
    only if the cycle-1 total sum(years1) < maxAge; stops after the period whose integer years-from-birth total
    reaches maxAge (§1.5, Review log C1: on years, never on the float JD sum).  Cycles 3, 4, ... (§5.5, only when
    maxAgeYears exceeds the first two cycles): odd cycles years1, even cycles years2, gated the same way.
    Linear year lengths: end = start + years * yd, next start = previous end (running float sum, unchanged).
    Non-linear (§1.2 "Year offsets"): start_y = 0 for the first MD, end_y = start_y + years; JD = instant(Y)
    (instant(0) = jdBirthUt).  R1 (trueSolarSidereal): an MD with an undefined boundary is omitted and counted.
    Returns (mds, model, omitted).
    """
    if variant not in ("knrao", "bphs"):
        raise ValueError("unsupported chara variant %r" % variant)
    if second_cycle not in ("twelveMinusFirst", "repeatSame"):
        raise ValueError("unsupported chara.secondCycle %r" % second_cycle)
    if model is None:
        model = d.year_model(effective_year_length(year_length, chara_year_length), jd_birth, custom_year_days,
                             calendar_zone)
    asc = sign_of(pl["As"])
    fwd = forward_from(asc)
    if ketu_in_seed_reverses and sign_of(pl["Ke"]) == asc:
        fwd = not fwd
    seq = md_sequence(asc, fwd)
    y1 = {S: md_years(S, pl, variant) for S in seq}
    out = []
    omitted = {"before": 0, "after": 0}
    state = {"t": jd_birth if model.linear else model.instant(0), "ty": 0}

    def emit(S, cyc, yrs):
        t, ty = state["t"], state["ty"]
        y_end = ty + yrs  # integer years from birth (exact)
        e = t + yrs * model.yd if model.linear else model.instant(y_end)
        if t is None or e is None:
            omitted[d._r1_side(model, ty if t is None else y_end)] += 1
        else:
            out.append(d.period(S, 1, ty, y_end, t, e, cycle=cyc, years=yrs))
        state["t"], state["ty"] = e, y_end

    y2 = {S: (max(0, 12 - y1[S]) if second_cycle == "twelveMinusFirst" else y1[S]) for S in seq}
    for S in seq:
        emit(S, 1, y1[S])
    # §5.5: cycle 2 iff cycle 1 ended before maxAge; cycles 3, 4, ... (maxAgeYears up to 250) repeat the two-cycle
    # pattern (odd cycles years1, even cycles years2) while the previous cycle ended before maxAge; §1.5 stops each.
    cyc = 1
    while state["ty"] < max_age_years:
        cyc += 1
        table = y1 if cyc % 2 == 1 else y2
        for S in seq:
            emit(S, cyc, table[S])
            if state["ty"] >= max_age_years:
                break
    return out, model, omitted


def chara_mds(jd_birth, pl, **settings):
    """List of (sign, cycle, years, start, end) (§5.2, §5.5, §1.5)."""
    mds, _m, _om = chara_md_periods(jd_birth, pl, **settings)
    return [(p["key"], p["cycle"], p["years"], p["start_jd"], p["end_jd"]) for p in mds]


def chara_tree_obj(jd_birth, pl, levels=2, **settings):
    """dashas.py Tree of Chara dasha (max 3 levels; seed sensitivity is null for Chara, §1.8)."""
    if not 1 <= levels <= 3:
        raise ValueError("chara.levels must be 1..3")
    mds, model, omitted = chara_md_periods(jd_birth, pl, **settings)
    return d.Tree("chara", model, mds, _chara_rule, 3, levels, omitted=omitted, jd_birth=jd_birth,
                  seed_sensitivity=None)


def _legacy(node):
    out = {"sign": node["key"], "start_jd": node["start_jd"], "end_jd": node["end_jd"]}
    if "sub" in node:
        out["sub"] = [_legacy(c) for c in node["sub"]]
    return out


def chara_tree(jd_birth, pl, levels=2, **settings):
    return chara_nodes(chara_tree_obj(jd_birth, pl, levels, **settings).expand(levels))


def chara_nodes(t):
    """Nested dump nodes of an expanded Chara Tree: MD {sign, cycle, years, start_jd, end_jd, sub: [{sign, ...}]}."""
    res = []
    for p in t.periods:
        node = {"sign": p["key"], "cycle": p["cycle"], "years": p["years"], "start_jd": p["start_jd"],
                "end_jd": p["end_jd"]}
        if "sub" in p:
            node["sub"] = [_legacy(c) for c in p["sub"]]
        res.append(node)
    return res


def chara_dasha(jd_birth, pl, settings=None, levels=None):
    """E14 tree API with the spec's setting names (dashas.md §0.3; dashas.py settings_with)."""
    st = d.settings_with(settings)
    return chara_tree_obj(jd_birth, pl, st["chara.levels"] if levels is None else levels,
                          variant=st["chara.variant"], second_cycle=st["chara.secondCycle"],
                          ketu_in_seed_reverses=st["chara.ketuInSeedReverses"], year_length=st["dasha.yearLength"],
                          max_age_years=st["dasha.maxAgeYears"], custom_year_days=st["dasha.customYearDays"],
                          chara_year_length=st["chara.yearLength"], calendar_zone=st.get("calendarZone"))


# ---------------------------------------------------------------------------------------------
# Chart placements (§5.7): D1 longitudes of Lagna and the nine grahas (Lahiri, mean node)
# ---------------------------------------------------------------------------------------------

_SE = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER,
       "Ve": swe.VENUS, "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}


def placements(case):
    jd = case["jd_ut"]
    pl = {g: d.sidereal_body(jd, _SE[g])[0] for g in _SE}
    pl["Ke"] = d.norm(pl["Ra"] + 180.0)
    pl["As"] = d.ascendant_longitude(jd, case["lat"], case["lon"])
    return pl


def chara(case, levels=2, **settings):
    return chara_tree(case["jd_ut"], placements(case), levels, **settings)
