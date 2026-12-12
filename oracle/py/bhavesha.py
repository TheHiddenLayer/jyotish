"""Independent oracle (N-version): the bhāveśa table and its lordship cycles, OV1 + OV2 of the Wave 2A package IR-OV
(docs/spec/redesign/IR-OV.md, cited "OV §x").

Written only from that spec delta; the TypeScript sources of the package (src/engine/bhavesha.ts,
src/engine/dumpExt/bhavesha.ts) were not read (N-version discipline). oracle/tests/test_bhavesha.py checks it against
every OV §8 vector, on the published inputs the spec cites (test/fixtures/external/E10b.json) and on the oracle's own
positions for the states of test/fixtures/instrument-states.json.

The inputs come from the existing oracle helpers, never from the TypeScript side:
- the positions and the Lagna of a dump case: astro.positions (calc patch applied);
- the keys of the chart's yoga items, which OV §3.4's yogaKey names: yogas.evaluate.
The rest is here, with its own sign and inclusive count (OV §1) and the oracle's lord table (dignity.LORD, JM §1): the
twelve rows (OV §2), the walks, terminals, basins and exchanges of the lordship map (OV §3), the choice of reference
(OV §4.1) and the dump section (OV §7).

Entry points:
    bhavesha_from(reference, lagna_lon, lons, yoga_keys)            -> the OV §7 Record
    chart_bhavesha(time_known, varying, lagna_lon, lons, yoga_keys)  -> OV §4.1: the Record, or None (no field)
    bhavesha_ext(case)                                               -> the "bhavesha-ext" section of a dump case
Every value is an integer, a boolean, a string, None or a list of these: compare.py compares them exactly (OV §7, no
TOLERANCE hook).
"""

import math

import astro
import dignity
import yogas

# OV §1 conventions
CANON = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
_RANK = {p: i for i, p in enumerate(CANON)}
# The single Parāśarī lord of each sign, Aries = 0: the oracle's JM §1 table (Y §1.2: the nodes own no sign, co-lords
# are not used)
LORD = dignity.LORD
DUSTHANA = (6, 8, 12)
KINDS = {1: "own", 2: "exchange"}  # three or more members: "cycle" (OV §3.3)

# OV §5: the fixed source string of each reference
SOURCE = {
    "lagna": "BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.7, 15.20; 6/8/12 PD 15.5; exchange PD 6.32",
    "moon": "BPHS 74.5–9 (from the Candra lagna); BPHS 24; lords BPHS 4.6–4.24; count from the bhāva "
            "PD 15.7, 15.20; 6/8/12 PD 15.5; exchange PD 6.32",
}

# The calc-patch leaves "bhavesha-ext" implements (py/dump_settings.py). OV §4.3: no setting of its own; a setting
# that moves a sign moves the map with it. Implemented are exactly the leaves the section's inputs honour:
# astro.positions (the leaves of `bodies`, and core.ayanamsa.mode, which it applies but does not declare for `bodies`:
# astro.PENDING_LEAVES) and yogas.evaluate (its settings change no parivartana key, Y §3.16). core.nodes.type is not
# among them: astro.positions computes the mean node only.
VARIANTS = {"bhavesha-ext": astro.VARIANTS["bodies"] + astro.PENDING_LEAVES + list(yogas.DEFAULTS)}


def sign_of(lon):
    """OV §7: sign(P) = floor(lon / 30) of a longitude in [0, 360); 30k is in sign k (half-open signs, AC)."""
    if not 0.0 <= lon < 360.0:
        raise ValueError("bhavesha oracle: longitude %r is outside [0, 360)" % (lon,))
    return int(math.floor(lon / 30.0))


def count(s, r):
    """OV §1, Y §1.1: the inclusive count of sign s from sign r, 1..12 (a sign counted from itself is 1)."""
    return (s - r) % 12 + 1


def rows(ref_sign, signs, lons):
    """OV §2.2: the twelve rows counted from the reference sign R = ref_sign."""
    out = []
    for h in range(1, 13):
        sign = (ref_sign + h - 1) % 12
        lord = LORD[sign]
        from_house = count(signs[lord], sign)
        occupants = sorted((p for p in CANON if signs[p] == sign), key=lambda p: (lons[p], _RANK[p]))  # OV §2.4
        out.append({
            "h": h,
            "sign": sign,
            "lord": lord,
            "lord_house": count(signs[lord], ref_sign),
            "count_from_house": from_house,
            "own_house": from_house == 1,
            "dusthana_from": from_house if from_house in DUSTHANA else None,
            "occupants": occupants,
        })
    return out


def walk(f, h):
    """OV §3.2: h, f(h), f(f(h)), ... up to and including the first house that repeats."""
    path = [h]
    while True:
        x = f[path[-1] - 1]
        repeated = x in path
        path.append(x)
        if repeated:
            return path


def cycles(f):
    """OV §3.2-§3.3 for the map f (f[h - 1] = lordHouse of h): (terminals, terminal_of, paths)."""
    paths = [walk(f, h) for h in range(1, 13)]
    by_first, first_of = {}, []
    for path in paths:
        loop = path[path.index(path[-1]):-1]  # the cycle the walk closes
        m = [min(loop)]
        while f[m[-1] - 1] != m[0]:
            m.append(f[m[-1] - 1])
        by_first[m[0]] = m
        first_of.append(m[0])
    order = sorted(by_first)
    terminals = [{"members": by_first[m0],
                  "kind": KINDS.get(len(by_first[m0]), "cycle"),
                  "basin": [h for h in range(1, 13) if first_of[h - 1] == m0]} for m0 in order]
    return terminals, [order.index(m0) for m0 in first_of], paths


def exchanges(terminals, houses, yoga_keys):
    """OV §3.4: one record per exchange terminal, in terminal order; yoga_key is the chart's parivartana item key."""
    out = []
    for t in terminals:
        if t["kind"] != "exchange":
            continue
        a, b = t["members"]
        x, y = sorted((houses[a - 1]["lord"], houses[b - 1]["lord"]), key=_RANK.__getitem__)
        key = "parivartana:%s-%s" % (x, y)
        out.append({"a": a, "b": b, "yoga_key": key if key in yoga_keys else None})
    return out


def bhavesha_from(reference, lagna_lon, lons, yoga_keys):
    """The OV §7 Record. reference 'lagna' counts from the Lagna's sign, 'moon' from the Moon's (OV §2.1); lagna_lon is
    read only for 'lagna'. lons = {P: sidereal longitude} of the nine grahas; yoga_keys = the keys of the chart's yoga
    items (empty when the chart has none)."""
    signs = {p: sign_of(lons[p]) for p in CANON}
    if reference == "lagna":
        ref_sign = sign_of(lagna_lon)
    elif reference == "moon":
        ref_sign = signs["Mo"]
    else:
        raise ValueError("bhavesha oracle: reference %r is not 'lagna' or 'moon'" % (reference,))
    houses = rows(ref_sign, signs, lons)
    terminals, terminal_of, paths = cycles([r["lord_house"] for r in houses])
    return {
        "reference": reference,
        "houses": houses,
        "terminals": terminals,
        "terminal_of": terminal_of,
        "paths": paths,
        "exchanges": exchanges(terminals, houses, yoga_keys),
        "source": SOURCE[reference],
    }


def chart_bhavesha(time_known, varying, lagna_lon, lons, yoga_keys):
    """OV §4.1: the chart's record, or None when the chart has no `bhavesha` field. time_known = ChartInput.timeKnown
    (None when absent); varying = the chart's unknown-time keys (UT §7.2), required under an unknown time."""
    if time_known is not False:
        return bhavesha_from("lagna", lagna_lon, lons, yoga_keys)
    if varying is None:
        raise ValueError("bhavesha oracle: an unknown-time chart needs its unknown-time keys (OV §4.1)")
    if any("bodies.%s.sign" % p in varying for p in CANON):
        return None
    return bhavesha_from("moon", None, lons, yoga_keys)


def bhavesha_ext(case):
    """ARCHITECTURE "Extension: bhavesha-ext" (OV §7) for one dump case, calc patch applied: the case chart's record
    (a dump case has a known time, so its reference is the Lagna) and, from the same chart, the record counted from its
    Moon's sign."""
    astro.init()
    _aya, b = astro.positions(case)
    lons = {p: b[p]["lon"] for p in CANON}
    items = yogas.evaluate(b["As"]["lon"], lons, yogas.settings(), True, {p: b[p]["retro"] for p in CANON})["items"]
    keys = {it["key"] for it in items}
    return {
        "lagna": chart_bhavesha(None, None, b["As"]["lon"], lons, keys),
        "moon": bhavesha_from("moon", None, lons, keys),
    }
