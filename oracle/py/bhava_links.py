"""Independent oracle (N-version): the bhāva link table, DA1 of the Wave 2A package IR-DA
(docs/spec/redesign/IR-DA.md, cited "DA §x").

Written only from that spec delta; the TypeScript sources of the package (src/engine/bhavaLinks.ts,
src/engine/dumpExt/bhavaLinks.ts) were not read (N-version discipline). oracle/tests/test_bhava_links.py checks it
against every DA §8.1-§8.2 vector, on the published positions the spec cites (test/fixtures/external/E10b.json) and on
the oracle's own positions for the states of test/fixtures/instrument-states.json.

The inputs come from the existing oracle helpers, never from the TypeScript side:
- the positions and the Lagna of a dump case: astro.positions (calc patch applied);
- the D9 and D10 signs: vargas.varga_sign (DA §2.5: D9 floor(lon x 9 / 30) mod 12; D10 BPHS 6.13-14);
- the SAV: strength.bav_from_signs on the D1 signs of the seven grahas and the Lagna (strength A3, bavVariant bphs).
The rest is here, with its own sign, inclusive count and dṛṣṭi offsets (DA §1): the twelve rows (DA §2.2), the link
flags (DA §2.3), the reasons (DA §2.4, §5), the matter varga (DA §2.5) and the dump section (DA §7.1).

Entry points:
    bhava_links_from(reference, lagna_lon, lons, nodes)  -> the DA §7.1 Record
    bhava_links(time_known, reference, lagna_lon, lons, nodes)  -> DA §2.1: the Record, or Refused(INVALID_INPUT)
    reasons(record, x, g, nodes)                          -> DA §2.4: the reason items of graha g on bhāva x
    bhava_links_ext(case)                                 -> the "bhava-links-ext" section of a dump case
Every value of a Record is an integer, a boolean, a string, None or a list or dict of these: compare.py compares them
exactly (DA §7.1, no TOLERANCE hook).
"""

import math

import astro
import dignity
import dump_settings
import strength
import vargas

# DA §1 conventions
CANON = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = CANON[:7]
NODES = ("Ra", "Ke")
_RANK = {p: i for i, p in enumerate(CANON)}
# The single Parāśarī lord of each sign, Aries = 0 (JM §1; the oracle's own table): DA §2.1 item 5, no co-lords
LORD = dignity.LORD
CO_LORD_VARIANT = "parashariSingle"
# DA §1 fullAspectOffsets: sign offsets (target - source) mod 12; every graha 6, the three special drishtis
SPECIAL_OFFSETS = {"Ma": (3, 6, 7), "Ju": (4, 6, 8), "Sa": (2, 6, 9)}
# DA §1: the nodes by jaimini.drishti.nodes (JM §4.1)
NODE_OFFSETS = {"seventhOnly": (6,), "none": (), "jupiterLike": (4, 6, 8)}
DEFAULT_NODES = "seventhOnly"
# DA §2.2 partialDrishti: the quarter grades of BPHS 26.2-5 (the 3rd and 10th, the 4th and 8th, the 5th and 9th from
# the graha, i.e. sign offsets 2, 9, 3, 7, 4, 8), for the seven only, where the offset is not a full aspect
PARTIAL_OFFSETS = (2, 3, 4, 7, 8, 9)
DUSTHANA = (6, 8, 12)
MATTER = {7: ("D9", "BPHS 7.1–8: spouse from the Navāṃśa"),
          10: ("D10", "BPHS 7.1–8: power and position from the Daśāṃśa")}

# DA §5: the record's source, and the reason texts and sources
_SOURCE_TAIL = ("lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, "
                "15.7, 15.20, with the graha in it PD 15.5; matter varga BPHS 7.1–8")
SOURCE = {"lagna": _SOURCE_TAIL, "moon": "BPHS 74.5–9 (from the Candra lagna); " + _SOURCE_TAIL}
# {G} and {L}: POINT_NAMES[·].english, ASCII but for Rāhu's ā (U+0101)
ENGLISH = {"Su": "Sun", "Mo": "Moon", "Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus", "Sa": "Saturn",
           "Ra": "Rāhu", "Ke": "Ketu"}
REF_NAME = {"lagna": "the Lagna", "moon": "the Moon"}
ORDINAL = {6: "6th", 8: "8th", 12: "12th"}
REASON_KINDS = ("rules", "occupies", "nodeWithLord", "aspects", "conjunctLx", "aspectsLx", "dusthana")
_SEVEN_DRISHTI_SOURCE = "BPHS 26.2–5"
# DA §5, §10 Q3: the dusthana reason's source, by whether the graha also occupies the bhāva (PD 15.5's second clause
# states harm only then); lordship alone is the rail's own design rule
_DUSTHANA_SOURCE = {False: "lordship alone (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20",
                    True: "PD 15.5: with the graha in the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20"}

# The calc-patch leaves "bhava-links-ext" implements (py/dump_settings.py): those of its inputs, astro.positions (the
# leaves of `bodies`, and core.ayanamsa.mode, which it applies but does not declare for `bodies`: astro.PENDING_LEAVES),
# and the nodes' dṛṣṭi (DA §1). strength.ashtakavarga.bavVariant is not among them: the oracle has no
# bphsLiteralText table, so a patch of it nulls the section instead of being read as the default.
VARIANTS = {"bhava-links-ext": astro.VARIANTS["bodies"] + astro.PENDING_LEAVES + ["jaimini.drishti.nodes"]}


class Refused(Exception):
    """DA §2.1 item 1: the request refused with an engine error code (INVALID_INPUT)."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def sign_of(lon):
    """DA §1: sign(P) = floor(lon / 30) of a longitude in [0, 360); 30k is in sign k."""
    if not 0.0 <= lon < 360.0:
        raise ValueError("bhava_links oracle: longitude %r is outside [0, 360)" % (lon,))
    return int(math.floor(lon / 30.0))


def house_from(sign, ref_sign):
    """DA §1, SKY §5: houseFrom(sign, refSign) = ((sign - refSign) mod 12) + 1."""
    return (sign - ref_sign) % 12 + 1


def full_offsets(g, nodes=DEFAULT_NODES):
    """DA §1 fullAspectOffsets(g)."""
    if g in NODES:
        if nodes not in NODE_OFFSETS:
            raise ValueError("bhava_links oracle: jaimini.drishti.nodes %r" % (nodes,))
        return NODE_OFFSETS[nodes]
    return SPECIAL_OFFSETS.get(g, (6,))


def partial_offsets(g):
    """DA §2.2: the offsets of a graha's quarter-grade (grade < 1) drishti; none for the nodes."""
    if g in NODES:
        return ()
    full = full_offsets(g)
    return tuple(o for o in PARTIAL_OFFSETS if o not in full)


def _flags(g, xs, lord, signs, nodes):
    """DA §2.3: [rules, occupies, nodeWithLord, aspects, conjunctLx, aspectsLx] and rulesDusthanaFromX."""
    sg, sl = signs[g], signs[lord]
    offs = full_offsets(g, nodes)
    flags = [
        lord == g,
        sg == xs,
        g in NODES and sg == sl,
        (xs - sg) % 12 in offs,
        g in SEVEN and g != lord and sg == sl,
        g != lord and (sl - sg) % 12 in offs,
    ]
    dusthana = next((k for k in DUSTHANA if LORD[(xs + k - 1) % 12] == g), None)
    return flags, dusthana


def _matter_varga(x, ref_lon, lons):
    """DA §2.5: the matter varga of bhāva x (7 and 10 only), counted within the varga from its own reference."""
    if x not in MATTER:
        return None
    varga, source = MATTER[x]
    ref = vargas.varga_sign(ref_lon, varga)
    xs = (ref + x - 1) % 12
    lord = LORD[xs]
    ls = vargas.varga_sign(lons[lord], varga)
    return {"varga": varga, "ref_sign": ref, "x_sign": xs, "lord": lord, "lord_sign": ls,
            "house": house_from(ls, ref), "source": source}


def bhava_links_from(reference, lagna_lon, lons, nodes=DEFAULT_NODES):
    """The DA §7.1 Record of a chart: reference 'lagna' or 'moon' (DA §2.1 item 3); lagna_lon the sidereal Lagna;
    lons = {P: sidereal longitude} of the nine grahas; nodes = jaimini.drishti.nodes."""
    if reference not in REF_NAME:
        raise ValueError("bhava_links oracle: reference %r is not 'lagna' or 'moon'" % (reference,))
    signs = {p: sign_of(lons[p]) for p in CANON}
    lagna_sign = sign_of(lagna_lon)
    ref_sign = lagna_sign if reference == "lagna" else signs["Mo"]
    sav_signs = {p: signs[p] for p in SEVEN}
    sav_signs["La"] = lagna_sign
    sav = strength.bav_from_signs(sav_signs)["sav"]  # the chart's ashtakavarga, bavVariant bphs (DA §2.2)
    ref_lon = lagna_lon if reference == "lagna" else lons["Mo"]
    houses = []
    for x in range(1, 13):
        xs = (ref_sign + x - 1) % 12
        lord = LORD[xs]
        lords = {}
        for g in CANON:
            flags, dusthana = _flags(g, xs, lord, signs, nodes)
            if any(flags) or dusthana is not None:  # DA §2.3: only the grahas with a link
                lords[g] = flags + [dusthana]
        houses.append({
            "x": x,
            "sign": xs,
            "lord": lord,
            "lord_sign": signs[lord],
            "lord_house": house_from(signs[lord], ref_sign),
            "house_from_lagna": house_from(xs, lagna_sign),
            # DA §2.2 (OV §2.4): ascending longitude, ties in CANON order
            "occupants": sorted((p for p in CANON if signs[p] == xs), key=lambda p: (lons[p], _RANK[p])),
            "full_drishti": [g for g in CANON if (xs - signs[g]) % 12 in full_offsets(g, nodes)],
            "partial_drishti": [g for g in SEVEN if (xs - signs[g]) % 12 in partial_offsets(g)],
            "sav": sav[xs],
            "matter_varga": _matter_varga(x, ref_lon, lons),
            "lords": lords,
        })
    return {"reference": reference, "co_lord_variant": CO_LORD_VARIANT, "source": SOURCE[reference],
            "houses": houses}


def bhava_links(time_known, reference, lagna_lon, lons, nodes=DEFAULT_NODES):
    """DA §2.1: the request on a chart. An unknown birth time (time_known False) is INVALID_INPUT; a polar chart is
    computed (its Lagna is SE's, DA §2.6)."""
    if time_known is False:
        raise Refused("INVALID_INPUT", "bhavaLinks: the birth time is unknown")
    return bhava_links_from(reference, lagna_lon, lons, nodes)


def _drishti_source(g, nodes):
    return "drishti.nodes: %s (jaimini-misc §4.1)" % nodes if g in NODES else _SEVEN_DRISHTI_SOURCE


def reasons(record, x, g, nodes=DEFAULT_NODES):
    """DA §2.4, §5: the reason items {kind, text, source} of graha g on bhāva x of a Record, in the order rules,
    occupies, nodeWithLord, aspects, conjunctLx, aspectsLx, dusthana ([] when g has no link)."""
    row = record["houses"][x - 1]
    entry = row["lords"].get(g)
    if entry is None:
        return []
    G, L, R = ENGLISH[g], ENGLISH[row["lord"]], REF_NAME[record["reference"]]
    texts = {
        "rules": ("%s rules house %d from %s" % (G, x, R), "BPHS 4.6–4.24"),
        "occupies": ("%s occupies house %d from %s" % (G, x, R), "whole sign (astro-core §5.2)"),
        "nodeWithLord": ("%s is with %s, lord of house %d from %s" % (G, L, x, R), "BPHS 34.16"),
        "aspects": ("%s aspects house %d from %s" % (G, x, R), _drishti_source(g, nodes)),
        "conjunctLx": ("%s is with %s, lord of house %d from %s" % (G, L, x, R),
                       "conjunct, same sign (astro-core §5.2)"),
        "aspectsLx": ("%s aspects %s, lord of house %d from %s" % (G, L, x, R), _drishti_source(g, nodes)),
    }
    out = [{"kind": kind, "text": texts[kind][0], "source": texts[kind][1]}
           for kind, on in zip(REASON_KINDS[:6], entry[:6]) if on]
    if entry[6] is not None:
        out.append({"kind": "dusthana", "text": "%s rules the %s from house %d" % (G, ORDINAL[entry[6]], x),
                    "source": _DUSTHANA_SOURCE[entry[1]]})
    return out


def bhava_links_ext(case):
    """ARCHITECTURE "Extension: bhava-links-ext" (DA §7.1) for one dump case, calc patch applied: the records counted
    from the case chart's Lagna and from its Moon (a dump case has a known time, so neither is refused)."""
    astro.init()
    _aya, b = astro.positions(case)
    lons = {p: b[p]["lon"] for p in CANON}
    nodes = dump_settings.value("jaimini.drishti.nodes", DEFAULT_NODES)
    return {name: bhava_links(True, name, b["As"]["lon"], lons, nodes) for name in ("lagna", "moon")}
