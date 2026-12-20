"""Independent oracle (N-version): the bhāva link table, DA1 of the Wave 2A package IR-DA
(docs/spec/redesign/IR-DA.md, cited "DA §x").

Written only from that spec delta; the TypeScript sources of the package (src/engine/bhavaLinks.ts,
src/engine/dumpExt/bhavaLinks.ts) were not read (N-version discipline). oracle/tests/test_bhava_links.py checks it
against every DA §8.1-§8.2 vector, on the published positions the spec cites (test/fixtures/external/E10b.json) and on
the oracle's own positions for the states of test/fixtures/instrument-states.json.

The inputs come from the existing oracle helpers, never from the TypeScript side:
- the positions and the Lagna of a dump case: astro.positions (calc patch applied);
- the D9 and D10 signs: vargas.varga_sign (DA §2.5: D9 floor(lon x 9 / 30) mod 12; D10 BPHS 6.13-14);
- the SAV: strength.bav_from_signs on the D1 signs of the seven grahas and the Lagna (strength A3), under the case's
  strength.ashtakavarga.bavVariant (DA §2.2, §7.1: bphs, varahamihira or bphsLiteralText).
The rest is here, with its own sign, inclusive count and dṛṣṭi offsets (DA §1): the twelve rows (DA §2.2), the link
flags (DA §2.3), the reasons (DA §2.4, §5), the matter varga (DA §2.5) and the dump section (DA §7.1).

Entry points:
    bhava_links_from(reference, lagna_lon, lons, nodes, bav_variant)  -> the DA §7.1 Record
    bhava_links(time_known, reference, lagna_lon, lons, nodes, bav_variant)
                                                          -> DA §2.1: the Record, or Refused(INVALID_INPUT)
    reasons(record, x, g, nodes)                          -> DA §2.4: the reason items of graha g on bhāva x
    dusthana_step(g, k, xs, occupies)                     -> DA §5: the step that sets a dusthana reason's source
                                                             and so its qualifier (ruling C5)
    dusthana_source(g, k, xs, occupies)                   -> DA §5, §7.1: the number (1..7) of the string that source
                                                             is, the eighth value of a lords entry
    source_text(n, rules)                                 -> DA §5: string n's text; string 7's form by rules (C54)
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
# DA §2.2: the SAV of the chart's own strength.ashtakavarga.bavVariant table (strength A2.2, A3)
DEFAULT_BAV_VARIANT = "bphs"
# DA §2.2 partialDrishti: the quarter grades of BPHS 26.2-5 (the 3rd and 10th, the 4th and 8th, the 5th and 9th from
# the graha, i.e. sign offsets 2, 9, 3, 7, 4, 8), for the seven only, where the offset is not a full aspect
PARTIAL_OFFSETS = (2, 3, 4, 7, 8, 9)
DUSTHANA = (6, 8, 12)
MATTER = {7: ("D9", "BPHS 7.1–8: spouse from the Navāṃśa"),
          10: ("D10", "BPHS 7.1–8: power and position from the Daśāṃśa")}

# DA §5: the record's source, and the reason texts and sources
_SOURCE_TAIL = ("lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, "
                "15.7, 15.20, with the graha in it PD 15.5, the 6th and 8th lords and the 8th lord's exceptions BPHS "
                "34.2–7; matter varga BPHS 7.1–8")
SOURCE = {"lagna": _SOURCE_TAIL, "moon": "BPHS 74.5–9 (from the Candra lagna); " + _SOURCE_TAIL}
# {G} and {L}: POINT_NAMES[·].english, ASCII but for Rāhu's ā (U+0101)
ENGLISH = {"Su": "Sun", "Mo": "Moon", "Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus", "Sa": "Saturn",
           "Ra": "Rāhu", "Ke": "Ketu"}
REF_NAME = {"lagna": "the Lagna", "moon": "the Moon"}
ORDINAL = {6: "6th", 8: "8th", 12: "12th"}
REASON_KINDS = ("rules", "occupies", "nodeWithLord", "aspects", "conjunctLx", "aspectsLx", "dusthana")
_SEVEN_DRISHTI_SOURCE = "BPHS 26.2–5"
# DA §5, §10 Q3: the dusthana reason's seven sources, numbered as in the table's cell, and the string each of the eight
# steps of dusthana_step cites (STEP_SOURCE[step] is the string's number; steps 5 and 8 both cite lordship alone).
# String 7 has two forms, keyed by the entry's `rules` (ruling C54): True, the bhāva's own lord (PD 15.1); False, the
# lord of the bhāva's 5th or 9th (BPHS 34.2–7). dusthana_source is 7 for both; source_text picks the form.
_COUNTED = "; counted from the bhāva PD 15.4, 15.7, 15.20"
DUSTHANA_SOURCE = {
    1: "BPHS 34.2–7: the exception for the Sun or the Moon as 8th lord" + _COUNTED,
    2: "BPHS 34.2–7: the exception for an 8th lord that also rules the 1st, 5th or 9th from the bhāva" + _COUNTED,
    3: "PD 15.5: with the graha in the bhāva" + _COUNTED,
    4: "BPHS 34.2–7: the lord of the 6th" + _COUNTED,
    5: "BPHS 34.2–7: an 8th lord that also rules the 3rd, 7th or 11th from the bhāva" + _COUNTED,
    6: "lordship alone (IR-DA §10 Q3)" + _COUNTED,
    7: {True: "PD 15.1 against PD 15.5: the bhāva's own lord in the bhāva (IR-DA §10 Q3)" + _COUNTED,
        False: "BPHS 34.2–7 against PD 15.5: a lord of the 5th or 9th from the bhāva in the bhāva (IR-DA §10 Q3)"
        + _COUNTED},
}
TWO_FORMS = 7  # the string whose text DUSTHANA_SOURCE keys by `rules`
STEP_SOURCE = {1: 1, 2: 2, 3: 7, 4: 3, 5: 6, 6: 4, 7: 5, 8: 6}
# DA §5 (ruling C5): the dusthana reason's qualifier, set by its string: 'excepted' for BPHS 34.2–7's two 8th-lord
# exceptions (steps 1, 2), 'disputed' where the sources disagree (PD 15.1 (own lord) or BPHS 34.2–7 (lord of the 5th
# or 9th) against PD 15.5, step 3; lordship alone, steps 5 and 8), None (the spec's null) where a source states the
# harm (steps 4, 6, 7)
QUALIFIER = {1: "excepted", 2: "excepted", 3: None, 4: None, 5: None, 6: "disputed", 7: "disputed"}
LUMINARIES = ("Su", "Mo")
KONA = (1, 5, 9)

# The calc-patch leaves "bhava-links-ext" implements (py/dump_settings.py): those of its inputs, astro.positions (the
# leaves of `bodies`, and core.ayanamsa.mode, which it applies but does not declare for `bodies`: astro.PENDING_LEAVES),
# the nodes' dṛṣṭi (DA §1) and the SAV's table (DA §2.2).
VARIANTS = {"bhava-links-ext": astro.VARIANTS["bodies"] + astro.PENDING_LEAVES
            + ["jaimini.drishti.nodes", "strength.ashtakavarga.bavVariant"]}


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


def bhava_links_from(reference, lagna_lon, lons, nodes=DEFAULT_NODES, bav_variant=DEFAULT_BAV_VARIANT):
    """The DA §7.1 Record of a chart: reference 'lagna' or 'moon' (DA §2.1 item 3); lagna_lon the sidereal Lagna;
    lons = {P: sidereal longitude} of the nine grahas; nodes = jaimini.drishti.nodes; bav_variant =
    strength.ashtakavarga.bavVariant, the table of the SAV (DA §2.2)."""
    if reference not in REF_NAME:
        raise ValueError("bhava_links oracle: reference %r is not 'lagna' or 'moon'" % (reference,))
    signs = {p: sign_of(lons[p]) for p in CANON}
    lagna_sign = sign_of(lagna_lon)
    ref_sign = lagna_sign if reference == "lagna" else signs["Mo"]
    sav_signs = {p: signs[p] for p in SEVEN}
    sav_signs["La"] = lagna_sign
    sav = strength.bav_from_signs(sav_signs, bav_variant)["sav"]  # the chart's ashtakavarga (DA §2.2)
    ref_lon = lagna_lon if reference == "lagna" else lons["Mo"]
    houses = []
    for x in range(1, 13):
        xs = (ref_sign + x - 1) % 12
        lord = LORD[xs]
        lords = {}
        for g in CANON:
            flags, dusthana = _flags(g, xs, lord, signs, nodes)
            if any(flags) or dusthana is not None:  # DA §2.3: only the grahas with a link
                lords[g] = flags + [dusthana, dusthana_source(g, dusthana, xs, flags[1])]  # DA §7.1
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


def bhava_links(time_known, reference, lagna_lon, lons, nodes=DEFAULT_NODES, bav_variant=DEFAULT_BAV_VARIANT):
    """DA §2.1: the request on a chart. An unknown birth time (time_known False) is INVALID_INPUT; a polar chart is
    computed (its Lagna is SE's, DA §2.6)."""
    if time_known is False:
        raise Refused("INVALID_INPUT", "bhavaLinks: the birth time is unknown")
    return bhava_links_from(reference, lagna_lon, lons, nodes, bav_variant)


def _rules_kona(g, xs):
    """DA §5: g is the lord of the 1st, 5th or 9th sign from xs (j = 1 is `rules`)."""
    return any(LORD[(xs + j - 1) % 12] == g for j in KONA)


def dusthana_step(g, k, xs, occupies):
    """DA §5: the step (1..8) that sets the source of graha g's dusthana reason on the bhāva of sign xs, where g rules
    the k-th from it (k = 6, 8 or 12) and occupies says whether g is in the bhāva; the first that applies:
    1. k = 8 and g the Sun or the Moon (BPHS 34.2–7's exception);
    2. k = 8 and g also the lord of the 1st, 5th or 9th from the bhāva (the koṇa exception);
    3. k = 6 or 12, g occupies the bhāva and also rules the 1st, 5th or 9th from it (PD 15.1 (own lord) or BPHS
       34.2–7 (lord of the 5th or 9th) against PD 15.5; DISPUTED, DA §10 Q3);
    4. g occupies the bhāva (PD 15.5);
    5. k = 6 and g also the lord of the 1st, 5th or 9th from the bhāva (lordship alone; DISPUTED, DA §10 Q3);
    6. k = 6 (BPHS 34.2–7's 6th lord);
    7. k = 8 (BPHS 34.2–7's 8th lord that also rules the 3rd, 7th or 11th from the bhāva);
    8. k = 12 (lordship alone)."""
    if k == 8:
        if g in LUMINARIES:
            return 1
        if _rules_kona(g, xs):
            return 2
    if occupies:  # an 8th lord that rules a koṇa has returned 2, so here a koṇa lord is a 6th or 12th lord
        return 3 if _rules_kona(g, xs) else 4
    if k == 6:
        return 5 if _rules_kona(g, xs) else 6
    return 7 if k == 8 else 8


def dusthana_source(g, k, xs, occupies):
    """DA §5, §7.1: the number (1..7) of DA §5's string that graha g's dusthana reason cites (dusthana_step's), or None
    when g rules none of the 6th, 8th and 12th from the bhāva (k None)."""
    return None if k is None else STEP_SOURCE[dusthana_step(g, k, xs, occupies)]


def source_text(n, rules):
    """DA §5: the text of string n (1..7) as a dusthana reason cites it; string 7 in its form by the entry's rules, its
    first element (ruling C54, DA §7.1)."""
    return DUSTHANA_SOURCE[n][rules] if n == TWO_FORMS else DUSTHANA_SOURCE[n]


def _drishti_source(g, nodes):
    return "drishti.nodes: %s (jaimini-misc §4.1)" % nodes if g in NODES else _SEVEN_DRISHTI_SOURCE


def reasons(record, x, g, nodes=DEFAULT_NODES):
    """DA §2.4, §5: the reason items {kind, text, source} of graha g on bhāva x of a Record, in the order rules,
    occupies, nodeWithLord, aspects, conjunctLx, aspectsLx, dusthana ([] when g has no link); the dusthana item alone
    has a fourth key, qualifier (ruling C5), its string's QUALIFIER, and its source is that string in the form the
    entry's rules picks (source_text)."""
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
    if entry[6] is not None:  # the entry's eighth value is the number of the string the reason cites (DA §7.1)
        out.append({"kind": "dusthana", "text": "%s rules the %s from house %d" % (G, ORDINAL[entry[6]], x),
                    "source": source_text(entry[7], entry[0]), "qualifier": QUALIFIER[entry[7]]})
    return out


def bhava_links_ext(case):
    """ARCHITECTURE "Extension: bhava-links-ext" (DA §7.1) for one dump case, calc patch applied: the records counted
    from the case chart's Lagna and from its Moon (a dump case has a known time, so neither is refused), the nodes'
    dṛṣṭi and the SAV's table the case's own."""
    astro.init()
    _aya, b = astro.positions(case)
    lons = {p: b[p]["lon"] for p in CANON}
    nodes = dump_settings.value("jaimini.drishti.nodes", DEFAULT_NODES)
    bav_variant = dump_settings.value("strength.ashtakavarga.bavVariant", DEFAULT_BAV_VARIANT)
    return {name: bhava_links(True, name, b["As"]["lon"], lons, nodes, bav_variant) for name in ("lagna", "moon")}
