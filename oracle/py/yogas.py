"""Independent oracle (N-version): the yoga predicate DSL and the catalog `core@1`, docs/spec/yogas.md (cited Y §x),
package E10b.

Written only from the spec text (Y §0-§9) and the external vectors of test/fixtures/external/E10b.json; the TypeScript
sources and diff of package E10b were not read (plan-final §2 rule 2). Nabhasa yogas are deferred (SCOPE): no id here.

Upstream facts (Y §2) come from the existing oracle helpers, never re-implemented here:
- D1 signs: vargas.split_longitude (V §1.2, half-open: 30.0 is Taurus 0);
- dignity(X): dignity.dignity (JM §2.4) under jaimini.dignity.relationshipMode and jaimini.dignity.exaltationScope,
  mapped to the camelCase DignityKey by dignity.DIGNITY_KEY;
- combust(X): dignity.combustion (AC §7.2, defaults; Jupiter's orb is 11 deg direct and retrograde);
- nature(X): functional.chart_natures (FN §1 = strength §B0.3 restated, the `ChartResult.natures` record) under
  strength.common.*; Ra and Ke are malefic (Y §2);
- aspects(B, s): dignity.graha_aspects (JM §4.1 whole-sign graha drishti; every aspecting graha here is in SEVEN);
- d9Sign(X): vargas.varga_sign(lon, "D9") (V §2 default D9);
- positions of a dump case: astro.positions (Lahiri, mean node, Lagna from houses_ex).
No yoga rule reads a degree (Y §1.1): every rule below works on signs, labels, booleans and natures only.

Package IR-YO (docs/spec/redesign/IR-YO.md, cited YO §x) adds to every evaluated condition its `refs` (YO1), `label`
and `fact` (YO3), to every item its `figure.template` (YO2), and to every condition and cancellation of an undetermined
item the YO §4.4 fields `valueVaries`, `passVaries` and `appliesVaries`. That part was written only from the IR-YO spec
delta (its §2.4 test and label table and §3.1 template table are transcribed below, by family and condition id); the
TypeScript sources of IR-YO were not read.

Entry points:
    evaluate(lagna_lon, lons, s=None, time_known=True, retro=None, indeterminate=None, window=None)
                                                                    -> the Y §8 "yogas-ext" object (with YO §6's fields)
    window_presence(window, s, keys, rules=())                      -> Y §4.1 presenceVaries / participantsVary, and
                                                                       YO §4.4's fields of the items in `rules`
    yogas_ext(case)                                                 -> the same for a dump case (calc patch applied)
    parivartana_class(hA, hB)                                       -> "dainya" | "khala" | "maha" (Y §3.16)
    refs(f, fact_key, test, value, veto, ruled=None)                -> YO §2.2 refs of one condition
    fact_text(f, fact_key, test, value, bind)                       -> YO §4.2 fact of one condition
    label_text(scope, cid, bind)                                    -> YO §4.1 label of one condition
    fact_value(f, fact_key), holds(f, fact_key, test, value)        -> Y §2 value and YO §2.4 pass of one fact key
All values are integers, strings, booleans, null or lists of them: compare.py compares them exactly (Y §8: no
TOLERANCE hook).
"""

import copy
import re

import astro
import dignity as dg
import dump_settings
import functional
import vargas

CATALOG = "core@1"

# ---------------------------------------------------------------------------------------------
# Y §1.1 grahas, named sets, counting
# ---------------------------------------------------------------------------------------------
CANON = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = CANON[:7]
TARA = ["Ma", "Me", "Ju", "Ve", "Sa"]
SEVEN_NOT_MO = ["Su", "Ma", "Me", "Ju", "Ve", "Sa"]
ALL = list(CANON)
SETS = {"TARA": TARA, "SEVEN": SEVEN, "SEVEN_NOT_MO": SEVEN_NOT_MO, "ALL": ALL}
_RANK = {p: i for i, p in enumerate(CANON)}

KENDRA = (1, 4, 7, 10)
TRIKONA = (1, 5, 9)
DUSTHANA = (6, 8, 12)
ADHI_HOUSES = (6, 7, 8)        # Y §3.8
SAKATA_HOUSES = (6, 8, 12)     # Y §3.10
NOT_MAHA = (3, 6, 8, 12)       # Y §3.16

# ---------------------------------------------------------------------------------------------
# Y §1.2 lordship and dignity tables (single Parashari lords; nodes own no sign)
# ---------------------------------------------------------------------------------------------
LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]
OWN = {p: [s for s in range(12) if LORD[s] == p] for p in CANON}
EXALT = {"Su": 0, "Mo": 1, "Ma": 9, "Me": 5, "Ju": 3, "Ve": 11, "Sa": 6}
DEBIL = {p: (s + 6) % 12 for p, s in EXALT.items()}
NB_D = {p: LORD[DEBIL[p]] for p in SEVEN}                      # dispositor in the debilitation sign
NB_E = {p: LORD[EXALT[p]] for p in SEVEN}                      # lord of the exaltation sign
NB_X = {p: next((q for q in SEVEN if EXALT[q] == DEBIL[p]), None) for p in SEVEN}  # graha exalted in DEBIL[p]

MAHAPURUSHA = [("Ma", "ruchaka"), ("Me", "bhadra"), ("Ju", "hamsa"), ("Ve", "malavya"), ("Sa", "sasa")]
MP_DIGNITIES = ("exalted", "moolatrikona", "own")
VIPARITA = [(6, "harsha"), (8, "sarala"), (12, "vimala")]

# ---------------------------------------------------------------------------------------------
# Y §3.2 catalog: id -> (ruleVariant, minor, source.text, source.ref); gajakesari / kemadruma per active variant
# ---------------------------------------------------------------------------------------------
BPHS, BJ, PD, RAMAN = "BPHS", "Brihat Jataka", "Phaladeepika", "Three Hundred Important Combinations"
GAJAKESARI_VARIANTS = {"bphs-36.3": (BPHS, "36.3-4"), "moon-kendra": (RAMAN, "yoga 1")}
KEMADRUMA_VARIANTS = {"bphs-37.11": (BPHS, "37.11-13"), "bj-13.3": (BJ, "13.3")}
FIXED_RULES = {
    "mahapurusha": ("bphs-75.1", False, BPHS, "75.1-2"),
    "sunapha": ("bphs-37.7", False, BPHS, "37.7-10"),
    "anapha": ("bphs-37.7", False, BPHS, "37.7-10"),
    "durudhara": ("bphs-37.7", False, BPHS, "37.7-10"),
    "vesi": ("bphs-38.1", False, BPHS, "38.1-4"),
    "vasi": ("bphs-38.1", False, BPHS, "38.1-4"),
    "ubhayachari": ("bphs-38.1", False, BPHS, "38.1-4"),
    "adhi": ("adhi.all-benefics-in-6-7-8", False, BPHS, "37.5"),
    "amala": ("bphs-36.5", False, BPHS, "36.5-6"),
    "sakata": ("pd-6.14", False, PD, "6.14"),
    "chandraMangala": ("raman-6", False, RAMAN, "yoga 6"),
    "budhaditya": ("raman-24", True, RAMAN, "yoga 24"),
    "raja": ("kt-association", False, BPHS, "41.28"),                                 # Y §3.12, Q1 (any house)
    "dhana": ("dhana.2-11x1-5-9", False, "core@1 pair table", "cf. BPHS 41.16"),   # Y §3.13: a project table
    "viparita": ("pd-6.57", False, PD, "6.57 (first clause)"),                        # Y §3.14, Q18
    "neechabhanga": ("nb.a-f", False, PD, "7.26, 7.28-29"),                           # Y §3.15, Q19 (no PD 7.27)
    "parivartana": ("pd-6.32", False, PD, "6.32"),
}
# Y §4.1 Decision: the grahas whose combust flag the catalog reads (a condition combust(X) of some rule, under either
# variant): Jupiter alone, Gajakesari's notCombust under bphs-36.3 (Y §3.4). The window (unknown_time.yoga_window) cuts
# at the changes of these flags, under either Gajakesari variant, and of no other; test_yogas checks the list against
# the catalog's rules.
COMBUST_READ = ["Ju"]

# Y §5.4 flags (NS R34 `unverified:<component>`)
FLAG_DHANA = "unverified:yogas.dhana.pairTable"
FLAG_NB_F = "unverified:yogas.neechabhanga.f"

# Y §4: applicabilityReason when the birth time is unknown. Items whose conditions or cancellations read the Lagna
# (directly, or through house lordship) -> birth-time-unknown; the rest -> positions-vary-in-window.
TIME_UNKNOWN = "birth-time-unknown"
POSITIONS_VARY = "positions-vary-in-window"
_LAGNA_FAMILIES = {"mahapurusha", "kemadruma", "amala", "sakata", "raja", "dhana", "viparita", "neechabhanga",
                   "parivartana"}

# Y §4 table: the conditions whose test reads the nature of each member of the fact's graha list (the natureSet test
# "only benefics" of Y §3.9 Amala, the only one in core@1).
NATURE_OF_MEMBERS = {"tenthFromLagna", "tenthFromMoon"}
_FACT_KEY = re.compile(r"^(\w+)\((.*)\)$")


def _sign_key(r):
    """UT-7.2 key of a reference's D1 sign: `lagna` for the Lagna, `bodies.<P>.sign` for a graha."""
    return "lagna" if r == "La" else "bodies.%s.sign" % r


def fact_keys(fact_key, nature_of_members=False):
    """Y §4 table: the unknown-time keys (unknown-time UT-7.2) that decide the fact named by a Y §2 fact key."""
    m = _FACT_KEY.match(fact_key)
    if m is None:
        raise ValueError("yogas oracle: not a fact key %r" % fact_key)
    name, args = m.group(1), m.group(2).split(",")
    if name == "houseFrom":
        x, r = args
        return set() if x in ("none", r) else {_sign_key(x), _sign_key(r)}
    if name in ("grahasIn", "grahasInKendra"):
        r, set_name = (args[1], args[2]) if name == "grahasIn" else (args[0], args[1])
        members = [q for q in SETS[set_name] if q != r]
        out = {_sign_key(r)} | {_sign_key(q) for q in members}
        if nature_of_members:
            out |= {"natures.%s" % q for q in members}
        return out
    if name == "dignity":
        return {"vargas.D1.%s.dignity" % args[0]}
    if name == "combust":
        return {"dignity.combustion.%s" % args[0]}
    if name == "nature":
        return {"natures.%s" % args[0]}
    if name in ("beneficsConjunct", "beneficsFullAspect"):
        others = [b for b in SEVEN if b != args[0]]
        return {_sign_key(args[0])} | {_sign_key(b) for b in others} | {"natures.%s" % b for b in others}
    if name in ("sameSign", "fullAspect", "mutualFullAspect", "exchange", "rasiAspect"):
        return {_sign_key(args[0]), _sign_key(args[1])}
    if name == "d9Sign":
        return {"vargas.D9.%s.sign" % args[0]}  # the D9 sign alone (UT-7.2 vargas.<K>.<P>.sign)
    if name in ("lordOf", "housesRuled"):
        return {"lagna"}
    raise ValueError("yogas oracle: unknown fact %r" % name)


def item_keys(conditions, cancellations):
    """Y §4: the unknown-time keys an item reads, those of its conditions and of its cancellations' conditions."""
    out = set()
    for c in list(conditions) + [x for cn in cancellations for x in cn["conditions"]]:
        out |= fact_keys(c["factKey"], c["id"] in NATURE_OF_MEMBERS)
    return out


class UnknownTime:
    """Y §4 basis of an unknown birth time: `keys` = the chart's unknown-time keys (ChartResult.indeterminate,
    UT-7), or None where they are not known (then every item is undetermined)."""

    def __init__(self, indeterminate=None):
        self.keys = None if indeterminate is None else frozenset(indeterminate)

# ---------------------------------------------------------------------------------------------
# Settings (Y §6) and calc variants of the dump (Y §8)
# ---------------------------------------------------------------------------------------------
DEFAULTS = {
    "yogas.gajakesari": "bphs-36.3",
    "yogas.kemadruma": "bphs-37.11",
    "strength.common.mercuryRule": "majority",
    "strength.common.mercuryTieRule": "nearest",
    "strength.common.nodesCountForMercury": True,
    "jaimini.dignity.relationshipMode": "panchadha",
    "jaimini.dignity.exaltationScope": "bphsSplit",
}
_ENUMS = {
    "yogas.gajakesari": tuple(GAJAKESARI_VARIANTS),
    "yogas.kemadruma": tuple(KEMADRUMA_VARIANTS),
    "strength.common.mercuryRule": ("majority", "anyMalefic"),
    "strength.common.mercuryTieRule": ("nearest", "benefic", "malefic"),
    "jaimini.dignity.relationshipMode": ("panchadha", "naisargika"),
    "jaimini.dignity.exaltationScope": ("bphsSplit", "wholeSign"),
}
_BOOLS = ("strength.common.nodesCountForMercury",)

# Y §8: the calc-patch leaves `yogas-ext` implements (py/dump_settings.py); any other leaf nulls the section.
VARIANTS = {"yogas-ext": list(DEFAULTS)}


def settings(overrides=None):
    """DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides` ({dotted path:
    value}; an unknown path raises KeyError). Validated: an invalid value raises ValueError (the TypeScript merge
    rejects it too)."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("yogas oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("yogas oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in _BOOLS:
        if not isinstance(s[k], bool):
            raise ValueError("yogas oracle: %s = %r is not a boolean" % (k, s[k]))
    return s


# ---------------------------------------------------------------------------------------------
# Y §2 chart facts
# ---------------------------------------------------------------------------------------------


def sign_of(lon):
    """Y §1.1: the D1 sign by V §1.2 splitLongitude."""
    return vargas.split_longitude(lon)[0]


def canon(grahas):
    """A graha list in CANON order without duplicates (Y §1.1)."""
    return sorted(set(grahas), key=_RANK.__getitem__)


class Facts:
    """The facts of Y §2 for one chart: D1 signs of the Lagna and the nine grahas, D1 dignity labels, Jupiter's
    combustion, natural natures, D9 signs, lordship."""

    def __init__(self, lagna_lon, lons, s, retro=None):
        self.lons = {p: lons[p] for p in CANON}
        self.sign = {p: sign_of(lons[p]) for p in CANON}
        self.sign["La"] = sign_of(lagna_lon)
        seven_signs = {p: self.sign[p] for p in SEVEN}
        self.dignity = {p: dg.DIGNITY_KEY[dg.dignity(p, lons[p], seven_signs,
                                                     relationship_mode=s["jaimini.dignity.relationshipMode"],
                                                     exaltation_scope=s["jaimini.dignity.exaltationScope"])]
                        for p in SEVEN}
        comb = dg.combustion(self.lons, dict(retro or {}))
        self.combust = {p: comb[p]["combust"] for p in SEVEN}
        nat = functional.chart_natures(self.lons, {k: s[k] for k in (
            "strength.common.mercuryRule", "strength.common.mercuryTieRule", "strength.common.nodesCountForMercury")})
        self.nature = {p: nat[p]["nature"] for p in SEVEN}
        self.nature["Ra"] = self.nature["Ke"] = "malefic"  # Y §2: the constant for the nodes
        # Y §4.1: Mercury's nature came from the nearest-tie rule (FN §1.3 step 4)
        self.mercury_tie = nat["Me"]["ruleId"] in ("mercury-tie-nearest", "mercury-tie-nearest-equidistant")
        self.d9 = {p: vargas.varga_sign(lons[p], "D9") for p in SEVEN}

    # --- counting (Y §1.1)
    def house_from(self, x, r):
        """houseFrom(X, R) = ((sign(X) - sign(R)) mod 12) + 1."""
        return (self.sign[x] - self.sign[r]) % 12 + 1

    def grahas_in(self, n, r, set_name):
        """grahasIn(n, R, SET): members of SET (CANON order) in the n-th sign from sign(R)."""
        target = (self.sign[r] + n - 1) % 12
        return [p for p in SETS[set_name] if self.sign[p] == target]

    def grahas_in_kendra(self, r, set_name):
        """grahasInKendra(R, SET): members of SET with houseFrom(., R) in KENDRA."""
        return [p for p in SETS[set_name] if self.house_from(p, r) in KENDRA]

    # --- lordship (Y §1.2)
    def lord_of(self, h):
        return LORD[(self.sign["La"] + h - 1) % 12]

    def houses_ruled(self, p):
        return [h for h in range(1, 13) if self.lord_of(h) == p]

    # --- relations (Y §2)
    def aspects(self, b, target_sign):
        """JM §4.1 full whole-sign graha drishti of graha B on a sign (never on its own sign)."""
        return dg.graha_aspects(b, self.sign[b], target_sign)

    def full_aspect(self, a, b):
        return self.aspects(a, self.sign[b])

    def mutual_full_aspect(self, a, b):
        return self.full_aspect(a, b) and self.full_aspect(b, a)

    def same_sign(self, a, b):
        return self.sign[a] == self.sign[b]

    def exchange(self, a, b):
        """Parivartana: A != B, both in SEVEN, sign(A) in OWN[B] and sign(B) in OWN[A]."""
        return (a != b and a in SEVEN and b in SEVEN
                and self.sign[a] in OWN[b] and self.sign[b] in OWN[a])

    def benefics_conjunct(self, x):
        return [b for b in SEVEN if b != x and self.nature[b] == "benefic" and self.sign[b] == self.sign[x]]

    def benefics_full_aspect(self, x):
        return [b for b in SEVEN if b != x and self.nature[b] == "benefic" and self.aspects(b, self.sign[x])]


# ---------------------------------------------------------------------------------------------
# Y §3.0 normal form
# ---------------------------------------------------------------------------------------------


def cond(cid, group, fact_key, value, passed):
    """One condition {id, group, factKey, value, pass} (Y §3.0)."""
    return {"id": cid, "group": group, "factKey": fact_key, "value": value, "pass": bool(passed)}


def cnf(conditions):
    """Y §3.0: conditions of one group are OR-ed, groups are AND-ed (every condition already evaluated)."""
    groups = {}
    for c in conditions:
        groups[c["group"]] = groups.get(c["group"], False) or c["pass"]
    return all(groups.values())


def rule_check(rule_id, conditions):
    """A cancellation (or modifier) {ruleId, applies, conditions} with the same CNF semantics (Y §3.0)."""
    return {"ruleId": rule_id, "applies": cnf(conditions), "conditions": conditions}


def _nonempty(v):
    return len(v) > 0


def _empty(v):
    return len(v) == 0


def _make_item(key, yid, family, rule, conditions, cancellations, participants_fn, time_known, rule_variant=None,
               source=None, flags=()):
    """One YogaResultItem in the Y §8 dump shape. `participants_fn` is called only when the item is present;
    `flags` is the Y §5.4 list for this item."""
    variant, minor, text, ref = rule
    if rule_variant is not None:
        variant = rule_variant
    if source is not None:
        text, ref = source
    present = cnf(conditions)
    if time_known is True or (time_known.keys is not None and not (item_keys(conditions, cancellations)
                                                                   & time_known.keys)):
        applicable, reason = True, None  # Y §4: a known time, or nothing the item reads varies over the window
    else:
        applicable = "undetermined"
        lagna_read = family in _LAGNA_FAMILIES or (family == "gajakesari" and variant == "bphs-36.3")
        reason = TIME_UNKNOWN if lagna_read else POSITIONS_VARY
    return {
        "key": key,
        "id": yid,
        "catalog": CATALOG,
        "ruleVariant": variant,
        "present": present,
        "applicable": applicable,
        "applicabilityReason": reason,
        "minor": minor,
        "participants": canon(participants_fn()) if present else [],
        "conditions": conditions,
        "cancellations": cancellations,
        "modifiers": [],
        "source": {"text": text, "ref": ref},
        "flags": list(flags),
    }


# ---------------------------------------------------------------------------------------------
# Y §3.3-§3.16 the catalog
# ---------------------------------------------------------------------------------------------


def mahapurusha_items(f, tk):
    """Y §3.3: X in own/MT/exaltation (the D1 label) and in a kendra from the Lagna."""
    out = []
    for x, name in MAHAPURUSHA:
        dig = f.dignity[x]
        h = f.house_from(x, "La")
        conds = [cond("dignity", "dignity", "dignity(%s)" % x, dig, dig in MP_DIGNITIES),
                 cond("kendraFromLagna", "kendra", "houseFrom(%s,La)" % x, h, h in KENDRA)]
        yid = "mahapurusha." + name
        out.append(_make_item(yid, yid, "mahapurusha", FIXED_RULES["mahapurusha"], conds, [],
                              lambda x=x: [x], tk))
    return out


def gajakesari_item(f, tk, variant):
    """Y §3.4: bphs-36.3 (default) or moon-kendra."""
    h_mo = f.house_from("Ju", "Mo")
    if variant == "moon-kendra":
        conds = [cond("kendraFromMoon", "kendra", "houseFrom(Ju,Mo)", h_mo, h_mo in KENDRA)]

        def participants():
            return ["Mo", "Ju"]
    else:
        h_la = f.house_from("Ju", "La")
        conj = f.benefics_conjunct("Ju")
        asp = f.benefics_full_aspect("Ju")
        dig = f.dignity["Ju"]
        comb = f.combust["Ju"]
        conds = [cond("kendraFromLagna", "kendra", "houseFrom(Ju,La)", h_la, h_la in KENDRA),
                 cond("kendraFromMoon", "kendra", "houseFrom(Ju,Mo)", h_mo, h_mo in KENDRA),
                 cond("beneficConjunct", "benefic", "beneficsConjunct(Ju)", conj, _nonempty(conj)),
                 cond("beneficAspect", "benefic", "beneficsFullAspect(Ju)", asp, _nonempty(asp)),
                 cond("notDebilitated", "notDebilitated", "dignity(Ju)", dig, dig != "debilitated"),
                 cond("notCombust", "notCombust", "combust(Ju)", comb, comb is False),
                 cond("notEnemySign", "notEnemySign", "dignity(Ju)", dig, dig not in ("enemy", "greatEnemy"))]

        def participants():
            return ["Ju"] + (["Mo"] if h_mo in KENDRA else []) + conj + asp
    return _make_item("gajakesari", "gajakesari", "gajakesari", (variant, False, None, None), conds, [],
                      participants, tk, source=GAJAKESARI_VARIANTS[variant])


def _two_sided(f, tk, ref, family_ids):
    """Y §3.5 / §3.7: the three mutually exclusive yogas of the 2nd / 12th / both from `ref`, counting TARA."""
    k2 = "grahasIn(2,%s,TARA)" % ref
    k12 = "grahasIn(12,%s,TARA)" % ref
    second = f.grahas_in(2, ref, "TARA")
    twelfth = f.grahas_in(12, ref, "TARA")
    first, last, both = family_ids
    items = [
        (first, [cond("second", "second", k2, second, _nonempty(second)),
                 cond("twelfthEmpty", "twelfth", k12, twelfth, _empty(twelfth))],
         lambda: [ref] + second),
        (last, [cond("twelfth", "twelfth", k12, twelfth, _nonempty(twelfth)),
                cond("secondEmpty", "second", k2, second, _empty(second))],
         lambda: [ref] + twelfth),
        (both, [cond("second", "second", k2, second, _nonempty(second)),
                cond("twelfth", "twelfth", k12, twelfth, _nonempty(twelfth))],
         lambda: [ref] + second + twelfth),
    ]
    return [_make_item(yid, yid, yid, FIXED_RULES[yid], conds, [], pf, tk) for yid, conds, pf in items]


def kemadruma_item(f, tk, variant):
    """Y §3.6: bphs-37.11 (default) or bj-13.3, with the three cancellations listed in both."""
    in1 = f.grahas_in(1, "Mo", "TARA")
    in2 = f.grahas_in(2, "Mo", "TARA")
    in12 = f.grahas_in(12, "Mo", "TARA")
    c_second = cond("secondEmpty", "second", "grahasIn(2,Mo,TARA)", in2, _empty(in2))
    c_twelfth = cond("twelfthEmpty", "twelfth", "grahasIn(12,Mo,TARA)", in12, _empty(in12))
    if variant == "bj-13.3":
        conds = [c_second, c_twelfth]
    else:
        kl = f.grahas_in_kendra("La", "SEVEN_NOT_MO")
        conds = [cond("moonSignEmpty", "moonSign", "grahasIn(1,Mo,TARA)", in1, _empty(in1)),
                 c_second, c_twelfth,
                 cond("kendraFromLagnaEmpty", "kendraLagna", "grahasInKendra(La,SEVEN_NOT_MO)", kl, _empty(kl))]
    kl_tara = f.grahas_in_kendra("La", "TARA")
    km_tara = f.grahas_in_kendra("Mo", "TARA")
    cancels = [
        rule_check("kemadruma.cancel.moonConjunct",
                   [cond("moonConjunct", "moonConjunct", "grahasIn(1,Mo,TARA)", in1, _nonempty(in1))]),
        rule_check("kemadruma.cancel.kendraFromLagna",
                   [cond("kendraFromLagna", "kendraFromLagna", "grahasInKendra(La,TARA)", kl_tara,
                         _nonempty(kl_tara))]),
        rule_check("kemadruma.cancel.kendraFromMoon",
                   [cond("kendraFromMoon", "kendraFromMoon", "grahasInKendra(Mo,TARA)", km_tara,
                         _nonempty(km_tara))]),
    ]
    return _make_item("kemadruma", "kemadruma", "kemadruma", (variant, False, None, None), conds, cancels,
                      lambda: ["Mo"], tk, source=KEMADRUMA_VARIANTS[variant])


def adhi_item(f, tk):
    """Y §3.8 adhi.all-benefics-in-6-7-8: Ju and Ve in the 6th-8th from the Moon; Me too unless malefic."""
    hj, hv, hm = f.house_from("Ju", "Mo"), f.house_from("Ve", "Mo"), f.house_from("Me", "Mo")
    me_nat = f.nature["Me"]
    conds = [cond("jupiter", "Ju", "houseFrom(Ju,Mo)", hj, hj in ADHI_HOUSES),
             cond("venus", "Ve", "houseFrom(Ve,Mo)", hv, hv in ADHI_HOUSES),
             cond("mercuryMalefic", "Me", "nature(Me)", me_nat, me_nat == "malefic"),
             cond("mercury", "Me", "houseFrom(Me,Mo)", hm, hm in ADHI_HOUSES)]
    return _make_item("adhi", "adhi", "adhi", FIXED_RULES["adhi"], conds, [],
                      lambda: ["Mo", "Ju", "Ve"] + (["Me"] if me_nat == "benefic" else []), tk)


def amala_item(f, tk):
    """Y §3.9: the 10th from the Lagna or from the Moon occupied, and only by benefics (nodes are malefic)."""
    conds = []
    for cid, ref in (("tenthFromLagna", "La"), ("tenthFromMoon", "Mo")):
        occ = f.grahas_in(10, ref, "ALL")
        ok = _nonempty(occ) and all(f.nature[p] == "benefic" for p in occ)
        conds.append(cond(cid, "tenth", "grahasIn(10,%s,ALL)" % ref, occ, ok))

    def participants():
        return [p for c in conds if c["pass"] for p in c["value"]]
    return _make_item("amala", "amala", "amala", FIXED_RULES["amala"], conds, [], participants, tk)


def sakata_item(f, tk):
    """Y §3.10 pd-6.14: the Moon in the 6th, 8th or 12th from Jupiter; cancelled by the Moon in a kendra from the
    Lagna."""
    h = f.house_from("Mo", "Ju")
    hl = f.house_from("Mo", "La")
    conds = [cond("moonFromJupiter", "moonFromJupiter", "houseFrom(Mo,Ju)", h, h in SAKATA_HOUSES)]
    cancels = [rule_check("sakata.cancel.moonKendraFromLagna",
                          [cond("moonKendraFromLagna", "moonKendraFromLagna", "houseFrom(Mo,La)", hl, hl in KENDRA)])]
    return _make_item("sakata", "sakata", "sakata", FIXED_RULES["sakata"], conds, cancels, lambda: ["Mo", "Ju"], tk)


def conjunction_item(f, tk, yid, a, b):
    """Y §3.11 chandraMangala (Mo, Ma) and budhaditya (Su, Me): same sign, no orb."""
    v = f.same_sign(a, b)
    conds = [cond("conjunct", "conjunct", "sameSign(%s,%s)" % (a, b), v, v)]
    return _make_item(yid, yid, yid, FIXED_RULES[yid], conds, [], lambda: [a, b], tk)


def _pair_items(f, tk, family, set_a, set_b):
    """Y §3.12 / §3.13: one item per unordered candidate pair {A, B} of distinct grahas in SEVEN (A before B in CANON)
    with one in set_a and the other in set_b; association = conjunction, mutual full aspect or exchange, in any house.
    Neither family lists a cancellation (Y §3.12, §3.13, Q1); Dhana items carry the pair-table flag (Y §5.4)."""
    out = []
    for i, a in enumerate(SEVEN):
        for b in SEVEN[i + 1:]:
            if not ((a in set_a and b in set_b) or (a in set_b and b in set_a)):
                continue
            conj, mut, exc = f.same_sign(a, b), f.mutual_full_aspect(a, b), f.exchange(a, b)
            conds = [cond("lordshipA", "lordshipA", "housesRuled(%s)" % a, f.houses_ruled(a), True),
                     cond("lordshipB", "lordshipB", "housesRuled(%s)" % b, f.houses_ruled(b), True),
                     cond("conjunct", "association", "sameSign(%s,%s)" % (a, b), conj, conj),
                     cond("mutualAspect", "association", "mutualFullAspect(%s,%s)" % (a, b), mut, mut),
                     cond("exchange", "association", "exchange(%s,%s)" % (a, b), exc, exc)]
            key = "%s:%s-%s" % (family, a, b)
            flags = [FLAG_DHANA] if family == "dhana" else []
            out.append(_make_item(key, family, family, FIXED_RULES[family], conds, [],
                                  lambda a=a, b=b: [a, b], tk, flags=flags))
    return out


def raja_items(f, tk):
    """Y §3.12 kt-association: kendra lord x trikona lord candidate pairs."""
    kl = {f.lord_of(h) for h in KENDRA}
    tl = {f.lord_of(h) for h in TRIKONA}
    return _pair_items(f, tk, "raja", kl, tl)


def dhana_items(f, tk):
    """Y §3.13 dhana.2-11x1-5-9: lords of 2 and 11 x lords of 1, 5 and 9."""
    wl = {f.lord_of(2), f.lord_of(11)}
    pl = {f.lord_of(1), f.lord_of(5), f.lord_of(9)}
    return _pair_items(f, tk, "dhana", wl, pl)


def viparita_items(f, tk):
    """Y §3.14 pd-6.57: the lord of the 6th / 8th / 12th in any of the 6th, 8th, 12th from the Lagna."""
    out = []
    for h, name in VIPARITA:
        lord = f.lord_of(h)
        hl = f.house_from(lord, "La")
        conds = [cond("lord", "lord", "lordOf(%d)" % h, lord, True),
                 cond("lordInDusthana", "dusthana", "houseFrom(%s,La)" % lord, hl, hl in DUSTHANA)]
        yid = "viparita." + name
        out.append(_make_item(yid, yid, "viparita", FIXED_RULES["viparita"], conds, [],
                              lambda lord=lord: [lord], tk))
    return out


def _kendra_cond(f, cid, graha, ref):
    """A neecha-bhanga `<x>.lagna` / `<x>.moon` condition: houseFrom(graha, ref) in KENDRA. Y §3.15 [IMPL]: an
    undefined graha (`none`) or a body counted from itself (the Moon from the Moon) gives value null, pass false."""
    name = graha if graha is not None else "none"
    key = "houseFrom(%s,%s)" % (name, ref)
    if graha is None or graha == ref:
        return cond(cid, "bhanga", key, None, False)
    h = f.house_from(graha, ref)
    return cond(cid, "bhanga", key, h, h in KENDRA)


def neechabhanga_items(f, tk):
    """Y §3.15 nb.a-f: one item per debilitated graha of SEVEN, in CANON order."""
    out = []
    for p in SEVEN:
        if f.dignity[p] != "debilitated":
            continue
        d, e, x = NB_D[p], NB_E[p], NB_X[p]
        asp = f.full_aspect(d, p)
        d9 = f.d9[p]
        exc = f.exchange(p, d)
        conds = [cond("debilitated", "debilitated", "dignity(%s)" % p, f.dignity[p], True),
                 _kendra_cond(f, "a.lagna", d, "La"),
                 _kendra_cond(f, "a.moon", d, "Mo"),
                 _kendra_cond(f, "b.lagna", e, "La"),
                 _kendra_cond(f, "b.moon", e, "Mo"),
                 _kendra_cond(f, "c.lagna", x, "La"),
                 _kendra_cond(f, "c.moon", x, "Mo"),
                 cond("d", "bhanga", "fullAspect(%s,%s)" % (d, p), asp, asp),
                 cond("e", "bhanga", "d9Sign(%s)" % p, d9, d9 == EXALT[p]),
                 cond("f", "bhanga", "exchange(%s,%s)" % (p, d), exc, exc)]

        def participants(p=p, d=d, e=e, x=x, conds=conds):
            passing = {c["id"] for c in conds if c["pass"]}
            out_p = [p]
            if passing & {"a.lagna", "a.moon", "d", "f"}:
                out_p.append(d)
            if passing & {"b.lagna", "b.moon"}:
                out_p.append(e)
            if passing & {"c.lagna", "c.moon"}:
                out_p.append(x)
            return out_p
        out.append(_make_item("neechabhanga:" + p, "neechabhanga", "neechabhanga", FIXED_RULES["neechabhanga"],
                              conds, [], participants, tk, flags=[FLAG_NB_F] if exc else []))
    return out


def parivartana_class(ha, hb):
    """Y §3.16: dainya if either house is a duḥsthāna, else khala if either is the 3rd, else maha."""
    if ha in DUSTHANA or hb in DUSTHANA:
        return "dainya"
    if ha == 3 or hb == 3:
        return "khala"
    return "maha"


def parivartana_items(f, tk):
    """Y §3.16 pd-6.32: one item per exchange {A, B} of SEVEN (A before B in CANON); always present."""
    out = []
    for i, a in enumerate(SEVEN):
        for b in SEVEN[i + 1:]:
            if not f.exchange(a, b):
                continue
            ha, hb = f.house_from(a, "La"), f.house_from(b, "La")
            ka, kb = "houseFrom(%s,La)" % a, "houseFrom(%s,La)" % b
            klass = parivartana_class(ha, hb)
            conds = [cond("exchange", "exchange", "exchange(%s,%s)" % (a, b), True, True)]
            if klass == "dainya":
                conds += [cond("dusthanaA", "dusthana", ka, ha, ha in DUSTHANA),
                          cond("dusthanaB", "dusthana", kb, hb, hb in DUSTHANA)]
            elif klass == "khala":
                conds += [cond("noDusthanaA", "noDusthanaA", ka, ha, ha not in DUSTHANA),
                          cond("noDusthanaB", "noDusthanaB", kb, hb, hb not in DUSTHANA),
                          cond("thirdA", "third", ka, ha, ha == 3),
                          cond("thirdB", "third", kb, hb, hb == 3)]
            else:
                conds += [cond("mahaA", "mahaA", ka, ha, ha not in NOT_MAHA),
                          cond("mahaB", "mahaB", kb, hb, hb not in NOT_MAHA)]
            out.append(_make_item("parivartana:%s-%s" % (a, b), "parivartana." + klass, "parivartana",
                                  FIXED_RULES["parivartana"], conds, [], lambda a=a, b=b: [a, b], tk))
    return out


# ---------------------------------------------------------------------------------------------
# IR-YO: condition refs (YO1), figure template (YO2), label and fact (YO3)
# ---------------------------------------------------------------------------------------------

# YO §1 sign tables (JM §2.1-§2.2): the mūlatrikoṇa sign of each of the seven (EXALT, DEBIL and OWN are above)
MT_SIGN = {"Su": 4, "Mo": 1, "Ma": 0, "Me": 5, "Ju": 8, "Ve": 6, "Sa": 10}

# YO §1 English names (labels.ts english, with the article where YO §1 gives one), sign names and ordinals
NAME = {"Su": "the Sun", "Mo": "the Moon", "Ma": "Mars", "Me": "Mercury", "Ju": "Jupiter", "Ve": "Venus",
        "Sa": "Saturn", "Ra": "Rāhu", "Ke": "Ketu", "La": "the Lagna"}
SIGN_NAME = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn",
             "Aquarius", "Pisces"]
ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"]

# YO §3.1: the figure template of each catalog id (it depends on the id alone, never on the variant or on presence)
_MP_IDS = tuple("mahapurusha." + n for _p, n in MAHAPURUSHA)
_FLANK_IDS = ("sunapha", "anapha", "durudhara", "vesi", "vasi", "ubhayachari")
_VIPARITA_IDS = tuple("viparita." + n for _h, n in VIPARITA)
_PARIVARTANA_IDS = ("parivartana.maha", "parivartana.khala", "parivartana.dainya")
TEMPLATE = {yid: template for ids, template in (
    (_MP_IDS, "mahapurusha"), (("gajakesari",), "gajakesari"), (_FLANK_IDS, "flank"), (("kemadruma",), "kemadruma"),
    (("adhi",), "adhi"), (("amala",), "amala"), (("sakata",), "sakata"),
    (("chandraMangala", "budhaditya"), "conjunction"), (("raja", "dhana"), "lordPair"), (_VIPARITA_IDS, "viparita"),
    (("neechabhanga",), "neechabhanga"), (_PARIVARTANA_IDS, "parivartana")) for yid in ids}

# YO §2.4: (test, label template) of every condition of core@1, row by row. A row's scope is a catalog id (the item's
# own conditions) or a cancellation ruleId. The test is written in YO §2.1's notation and read by _test(); a label
# template's placeholders are filled by label_text().
_KENDRA_TEST = "∈ KENDRA"
_DUSTHANA_TEST = "∈ {6,8,12}"
_EXCHANGE_ROW = {"exchange": ("= true", "{A} and {B} exchange signs")}
_TABLE = (
    (_MP_IDS, {"dignity": ("∈ {exalted, moolatrikona, own}", "{X} in own, mūlatrikoṇa or exaltation sign"),
               "kendraFromLagna": (_KENDRA_TEST, "{X} in a kendra from the Lagna")}),
    (("gajakesari",), {"kendraFromLagna": (_KENDRA_TEST, "{Ju} in a kendra from the Lagna"),
                       "kendraFromMoon": (_KENDRA_TEST, "{Ju} in a kendra from {Mo}"),
                       "beneficConjunct": ("≥ 1", "A benefic with {Ju}"),
                       "beneficAspect": ("≥ 1", "A benefic aspecting {Ju}"),
                       "notDebilitated": ("∉ {debilitated}", "{Ju} not debilitated"),
                       "notCombust": ("≠ true", "{Ju} not combust"),
                       "notEnemySign": ("∉ {enemy, greatEnemy}", "{Ju} not in an inimical sign")}),
    (_FLANK_IDS, {"second": ("≥ 1", "A tārāgraha in the 2nd from {R}"),
                  "twelfth": ("≥ 1", "A tārāgraha in the 12th from {R}"),
                  "secondEmpty": ("= 0", "No tārāgraha in the 2nd from {R}"),
                  "twelfthEmpty": ("= 0", "No tārāgraha in the 12th from {R}")}),
    (("kemadruma",), {"moonSignEmpty": ("= 0", "No tārāgraha with {Mo}"),
                      "secondEmpty": ("= 0", "No tārāgraha in the 2nd from {Mo}"),
                      "twelfthEmpty": ("= 0", "No tārāgraha in the 12th from {Mo}"),
                      "kendraFromLagnaEmpty": ("= 0", "None of the seven grahas but {Mo} in a kendra from the Lagna")}),
    (("kemadruma.cancel.moonConjunct",), {"moonConjunct": ("≥ 1", "A tārāgraha with {Mo}")}),
    (("kemadruma.cancel.kendraFromLagna",), {"kendraFromLagna": ("≥ 1", "A tārāgraha in a kendra from the Lagna")}),
    (("kemadruma.cancel.kendraFromMoon",), {"kendraFromMoon": ("≥ 1", "A tārāgraha in a kendra from {Mo}")}),
    (("adhi",), {"jupiter": ("∈ {6,7,8}", "{Ju} in the 6th, 7th or 8th from {Mo}"),
                 "venus": ("∈ {6,7,8}", "{Ve} in the 6th, 7th or 8th from {Mo}"),
                 "mercuryMalefic": ("= malefic", "{Me} a malefic, so not required"),
                 "mercury": ("∈ {6,7,8}", "{Me} in the 6th, 7th or 8th from {Mo}")}),
    (("amala",), {"tenthFromLagna": ("only benefics", "The 10th from the Lagna occupied, by benefics only"),
                  "tenthFromMoon": ("only benefics", "The 10th from {Mo} occupied, by benefics only")}),
    (("sakata",), {"moonFromJupiter": (_DUSTHANA_TEST, "{Mo} in the 6th, 8th or 12th from {Ju}")}),
    (("sakata.cancel.moonKendraFromLagna",),
     {"moonKendraFromLagna": (_KENDRA_TEST, "{Mo} in a kendra from the Lagna")}),
    (("chandraMangala",), {"conjunct": ("= true", "{Mo} and {Ma} in one sign")}),
    (("budhaditya",), {"conjunct": ("= true", "{Su} and {Me} in one sign")}),
    (("raja", "dhana"), {"lordshipA": ("always", "Houses {A} rules"),
                         "lordshipB": ("always", "Houses {B} rules"),
                         "conjunct": ("= true", "{A} and {B} in one sign"),
                         "mutualAspect": ("= true", "{A} and {B} in mutual full aspect"),
                         "exchange": ("= true", "{A} and {B} in exchange")}),
    (_VIPARITA_IDS, {"lord": ("always", "Lord of the {ord(h)}"),
                     "lordInDusthana": (_DUSTHANA_TEST, "{L} in the 6th, 8th or 12th")}),
    (("neechabhanga",), {
        "debilitated": ("∈ {debilitated}", "{P} debilitated"),
        "a.lagna": (_KENDRA_TEST, "Dispositor {D} in a kendra from the Lagna"),
        "a.moon": (_KENDRA_TEST, "Dispositor {D} in a kendra from {Mo}"),
        "b.lagna": (_KENDRA_TEST, "{E}, lord of {P}’s exaltation sign, in a kendra from the Lagna"),
        "b.moon": (_KENDRA_TEST, "{E}, lord of {P}’s exaltation sign, in a kendra from {Mo}"),
        "c.lagna": (_KENDRA_TEST, "{Xc}, exalted in {P}’s debilitation sign, in a kendra from the Lagna"),
        "c.moon": (_KENDRA_TEST, "{Xc}, exalted in {P}’s debilitation sign, in a kendra from {Mo}"),
        "d": ("= true", "Dispositor {D} aspecting {P}"),
        "e": ("= EXALT[P]", "{P} in its exaltation sign in the navāṃśa"),
        "f": ("= true", "{P} and its dispositor {D} in exchange")}),
    (("parivartana.dainya",), dict(_EXCHANGE_ROW,
                                   dusthanaA=(_DUSTHANA_TEST, "{A} in the 6th, 8th or 12th"),
                                   dusthanaB=(_DUSTHANA_TEST, "{B} in the 6th, 8th or 12th"))),
    (("parivartana.khala",), dict(_EXCHANGE_ROW,
                                  noDusthanaA=("∉ {6,8,12}", "{A} not in the 6th, 8th or 12th"),
                                  noDusthanaB=("∉ {6,8,12}", "{B} not in the 6th, 8th or 12th"),
                                  thirdA=("∈ {3}", "{A} in the 3rd"),
                                  thirdB=("∈ {3}", "{B} in the 3rd"))),
    (("parivartana.maha",), dict(_EXCHANGE_ROW,
                                 mahaA=("∉ {3,6,8,12}", "{A} not in the 3rd, 6th, 8th or 12th"),
                                 mahaB=("∉ {3,6,8,12}", "{B} not in the 3rd, 6th, 8th or 12th"))),
)
CONDITION_RULES = {(scope, cid): rule for scopes, rows in _TABLE for scope in scopes for cid, rule in rows.items()}
# YO §2.4: the indefinite label of Neecha-bhanga's c.* when no graha of the seven is exalted in P's debilitation sign
# (P = Mo)
LABEL_NONE = {"c.lagna": "A graha exalted in {P}’s debilitation sign, in a kendra from the Lagna",
              "c.moon": "A graha exalted in {P}’s debilitation sign, in a kendra from {Mo}"}

# YO §2.3: the (P, Q) family sets of a Rāja or Dhana pair
PAIR_SETS = {"raja": (KENDRA, TRIKONA), "dhana": ((2, 11), (1, 5, 9))}

# YO §4.2 term E(SET), the empty set in words
EMPTY = {"TARA": "no tārāgraha", "ALL": "no graha", "SEVEN": "none of the seven grahas",
         "SEVEN_NOT_MO": "none of the Sun, Mars, Mercury, Jupiter, Venus and Saturn"}
# YO §4.2 dignity(X) facts, by the DignityKey, with display §2.5's English names lower-cased (YO §9 D18, W2; the value
# `none` does not occur in core@1)
DIGNITY_FACT = {"exalted": "%s exalted", "moolatrikona": "%s in its moolatrikona sign", "own": "%s in its own sign",
                "greatFriend": "%s in a great friend’s sign", "friend": "%s in a friend’s sign",
                "neutral": "%s in a neutral sign", "enemy": "%s in an enemy’s sign",
                "greatEnemy": "%s in a great enemy’s sign", "debilitated": "%s debilitated"}
# YO §4.2 facts of the two-graha relations: (true, false) templates over N(A), N(B)
RELATION_FACT = {"sameSign": ("%s and %s in one sign", "%s and %s in different signs"),
                 "fullAspect": ("%s aspecting %s", "%s not aspecting %s"),
                 "mutualFullAspect": ("%s and %s in mutual full aspect", "%s and %s not in mutual full aspect"),
                 "exchange": ("%s and %s in exchange", "%s and %s not in exchange")}
_PLACEHOLDER = re.compile(r"\{(ord\(h\)|[A-Za-z]+)\}")


def _test(test):
    """YO §2.1 test notation -> (operator, operand): ("∈" | "∉", tuple of houses or DignityKeys), ("=" | "≠", the
    literal), or (test, None) for "≥ 1", "= 0", "only benefics" and "always"."""
    if test in ("≥ 1", "= 0", "only benefics", "always"):
        return test, None
    op, arg = test.split(" ", 1)
    if op in ("∈", "∉"):
        if arg == "KENDRA":
            return op, KENDRA
        members = [m.strip() for m in arg[1:-1].split(",")]
        return op, tuple(int(m) if m.isdigit() else m for m in members)
    if op in ("=", "≠"):
        return op, arg
    raise ValueError("yogas oracle: not a YO §2.1 test %r" % test)


def _ref(r):
    """YO §1 R*: 'As' for the Lagna (IC's spelling of the Lagna point), the graha itself otherwise."""
    return "As" if r == "La" else r


def _bh(f, s):
    """YO §1 bh(s) = houseFrom(s, λ) = ((s - λ) mod 12) + 1."""
    return (s - f.sign["La"]) % 12 + 1


def _nth(f, n, r):
    """YO §1 nth(n, R) = (sign(R) + n - 1) mod 12."""
    return (f.sign[r] + n - 1) % 12


def _bset(f, r, hs):
    """YO §1 B(R, H) = sorted {bh(nth(n, R)) : n in H}."""
    return sorted({_bh(f, _nth(f, n, r)) for n in hs})


def dignity_key_signs(x, key):
    """YO §2.2 S(X, {k}): the signs where X's D1 dignity label can be k; the relational keys have none."""
    fixed = {"exalted": [EXALT[x]], "moolatrikona": [MT_SIGN[x]], "own": OWN[x], "debilitated": [DEBIL[x]]}
    if key in fixed:
        return fixed[key]
    if key in ("greatFriend", "friend", "neutral", "enemy", "greatEnemy"):
        return []
    raise ValueError("yogas oracle: not a DignityKey %r" % key)


def ruled_houses(f, family, a, b):
    """YO §2.3: the lordships that qualify the pair {family}:{a}-{b}, as (houses of lordshipA, houses of lordshipB)."""
    p, q = (set(x) for x in PAIR_SETS[family])
    ra, rb = set(f.houses_ruled(a)), set(f.houses_ruled(b))
    o1 = bool(ra & p) and bool(rb & q)  # A on the P side
    o2 = bool(ra & q) and bool(rb & p)  # A on the Q side
    qa = (ra & p if o1 else set()) | (ra & q if o2 else set())
    qb = (rb & q if o1 else set()) | (rb & p if o2 else set())
    return sorted(qa), sorted(qb)


def refs(f, fact_key, test, value, veto, ruled=None):
    """YO §2.1-§2.2: the refs of one evaluated condition, from its fact key, its YO §2.4 test and its value.
    `ruled` = the qualifying lordships of a housesRuled condition (ruled_houses). A fact with no refs rule (rasiAspect,
    which core@1 never reads) raises, as a malformed fact does."""
    m = _FACT_KEY.match(fact_key)
    if m is None:
        raise ValueError("yogas oracle: not a fact key %r" % fact_key)
    name, args = m.group(1), m.group(2).split(",")
    op, operand = _test(test)
    grahas, houses, signs, frm, count, role = [], [], [], None, None, None
    if name == "houseFrom":
        x, r = args
        grahas, frm = ([] if x == "none" else [x]), _ref(r)
        if value is not None:
            count = value
            if op == "∈":
                houses = _bset(f, r, operand)
            elif op != "∉":
                raise ValueError("yogas oracle: houseFrom has no test %r" % test)
    elif name == "grahasIn":
        n, r = int(args[0]), args[1]
        grahas, houses, frm, count = list(value), [_bh(f, _nth(f, n, r))], _ref(r), n
        role = {"≥ 1": None, "= 0": "none", "only benefics": "onlyBenefic"}[test]
    elif name == "grahasInKendra":
        r = args[0]
        grahas, houses, frm = list(value), _bset(f, r, KENDRA), _ref(r)
        role = {"≥ 1": "occupied", "= 0": "none"}[test]
    elif name == "dignity":
        x = args[0]
        grahas, role = [x], "dignity"
        if op == "∈":
            signs = [s for k in operand for s in dignity_key_signs(x, k)]
        elif op != "∉":
            raise ValueError("yogas oracle: dignity has no test %r" % test)
    elif name in ("combust", "nature"):
        grahas, role = [args[0]], name
    elif name in ("beneficsConjunct", "beneficsFullAspect"):
        x = args[0]
        grahas, houses = [x] + list(value), [_bh(f, f.sign[x])]
        role = "conjunct" if name == "beneficsConjunct" else "aspect"
    elif name in ("sameSign", "fullAspect", "mutualFullAspect", "exchange"):
        a, b = args
        grahas = [a, b]
        if name == "fullAspect":
            houses = [_bh(f, f.sign[b])]  # the aspected bhāva
        elif name == "sameSign" and value is True:
            houses = [_bh(f, f.sign[a])]
        else:
            houses = [_bh(f, f.sign[a]), _bh(f, f.sign[b])]
        role = {"sameSign": "conjunct", "fullAspect": "aspect", "mutualFullAspect": "aspect",
                "exchange": "exchange"}[name]
    elif name == "d9Sign":
        x = args[0]
        grahas, signs, role = [x], [EXALT[x]], "navamsha"
    elif name == "lordOf":
        grahas, houses, role = [value], [int(args[0])], "lord"
    elif name == "housesRuled":
        grahas, houses, role = [args[0]], list(ruled), "lord"
    else:
        raise ValueError("yogas oracle: no YO §2.2 refs rule for %r" % name)
    return {"grahas": canon(grahas), "houses": sorted(set(houses)), "signs": sorted(set(signs)), "from": frm,
            "count": count, "role": role, "veto": veto}


def _cap(t):
    """YO §1 Cap: the first character uppercased, the rest as written."""
    return t[:1].upper() + t[1:]


def _and(words):
    """YO §1 L(...): "a", "a and b", "a, b and c" (no Oxford comma)."""
    return words[0] if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1]


def _at(n, r):
    """YO §4.2 W(n, R): `with N(R)` for n = 1 from a graha (YO §9 D14), else `in house n from N(R)`."""
    return "with %s" % NAME[r] if n == 1 and r != "La" else "in house %d from %s" % (n, NAME[r])


def label_text(scope, cid, bind):
    """YO §4.1: the label of condition `cid` of `scope` (a catalog id, or a cancellation ruleId), its YO §2.4 template
    filled from `bind` (the item's X, R, A, B, P, D, E, Xc, h, L) and capitalised."""
    template = CONDITION_RULES[(scope, cid)][1]
    if scope == "neechabhanga" and cid in LABEL_NONE and bind["Xc"] is None:
        template = LABEL_NONE[cid]

    def fill(m):
        k = m.group(1)
        if k == "ord(h)":
            return ORDINAL[bind["h"] - 1]
        return NAME[k] if k in NAME else NAME[bind[k]]
    return _cap(_PLACEHOLDER.sub(fill, template))


def fact_text(f, fact_key, test, value, bind):
    """YO §4.2: the fact of one evaluated condition in words, capitalised. `bind` gives P for the `none` of
    Neecha-bhanga's c.* (P = Mo)."""
    m = _FACT_KEY.match(fact_key)
    if m is None:
        raise ValueError("yogas oracle: not a fact key %r" % fact_key)
    name, args = m.group(1), m.group(2).split(",")
    if name == "houseFrom":
        x, r = args
        if value is not None:
            t = "%s %s" % (NAME[x], _at(value, r))
        elif x == "none":
            t = "no graha of the seven exalted in %s’s debilitation sign" % NAME[bind["P"]]
        elif x == r:
            t = "%s not counted from itself" % NAME[x]
        else:
            raise ValueError("yogas oracle: %s has no value" % fact_key)
    elif name == "grahasIn":
        n, r, set_name = int(args[0]), args[1], args[2]
        where = _at(n, r)
        if value:
            note = test == "only benefics"
            t = "%s %s" % (_and([NAME[p] + (" (%s)" % f.nature[p] if note else "") for p in value]), where)
        else:
            t = "%s %s" % (EMPTY[set_name], where)
    elif name == "grahasInKendra":
        r, set_name = args
        if value:
            # YO §4.2 G: a group in R's own sign reads `with N(R)` (as W); "; " separates the groups (YO §9 D12), and
            # ` from N(R)` follows the last when any reads `in house n`
            groups, counted = [], False
            for n in KENDRA:
                members = [p for p in value if f.house_from(p, r) == n]
                if members:
                    with_r = n == 1 and r != "La"
                    counted = counted or not with_r
                    groups.append("%s %s" % (_and([NAME[p] for p in members]),
                                             "with %s" % NAME[r] if with_r else "in house %d" % n))
            t = "%s from %s" % ("; ".join(groups), NAME[r]) if counted else "; ".join(groups)
        else:
            t = "%s in a kendra from %s" % (EMPTY[set_name], NAME[r])
    elif name == "dignity":
        t = DIGNITY_FACT[value] % NAME[args[0]]
    elif name == "combust":
        t = {True: "%s combust", False: "%s not combust"}[value] % NAME[args[0]]
    elif name == "nature":
        t = {"benefic": "%s a natural benefic", "malefic": "%s a natural malefic"}[value] % NAME[args[0]]
    elif name in ("beneficsConjunct", "beneficsFullAspect"):
        verb = "with" if name == "beneficsConjunct" else "aspecting"
        who = _and([NAME[p] for p in value]) if value else "no benefic"
        t = "%s %s %s" % (who, verb, NAME[args[0]])
    elif name in RELATION_FACT:
        t = RELATION_FACT[name][0 if value else 1] % (NAME[args[0]], NAME[args[1]])
    elif name == "d9Sign":
        t = "%s in %s in the navāṃśa" % (NAME[args[0]], SIGN_NAME[value])
    elif name == "lordOf":
        t = "%s rules house %s" % (NAME[value], args[0])
    elif name == "housesRuled":
        x = NAME[args[0]]
        if not value:
            t = "%s rules no house" % x
        elif len(value) == 1:
            t = "%s rules house %d" % (x, value[0])
        else:
            t = "%s rules houses %s" % (x, _and([str(h) for h in value]))
    else:
        raise ValueError("yogas oracle: no YO §4.2 fact for %r" % name)
    return _cap(t)


def bindings(item):
    """The placeholders of an item's YO §2.4 labels: X (Mahāpuruṣa), R (the flank's reference), A and B (the key's
    pair), P, D, E and Xc (Neecha-bhanga, Y §1.2; Xc None for P = Mo), h and L (Viparīta: the house and the value of
    its `lord` condition)."""
    yid, key = item["id"], item["key"]
    if yid in _MP_IDS:
        return {"X": MAHAPURUSHA[_MP_IDS.index(yid)][0]}
    if yid in _FLANK_IDS:
        return {"R": "Mo" if _FLANK_IDS.index(yid) < 3 else "Su"}
    if yid in ("raja", "dhana") or yid in _PARIVARTANA_IDS:
        a, b = key.split(":")[1].split("-")
        return {"A": a, "B": b}
    if yid in _VIPARITA_IDS:
        lord = next(c["value"] for c in item["conditions"] if c["id"] == "lord")
        return {"h": VIPARITA[_VIPARITA_IDS.index(yid)][0], "L": lord}
    if yid == "neechabhanga":
        p = key.split(":")[1]
        return {"P": p, "D": NB_D[p], "E": NB_E[p], "Xc": NB_X[p]}
    return {}


def describe(items, f):
    """YO §2-§4 on the items of one evaluation, in place: refs, label and fact on every condition of an item's own rule
    (veto false) and of its cancellations and modifiers (veto true), and figure on every item, present or not."""
    for it in items:
        bind = bindings(it)
        ruled = {}
        if it["id"] in PAIR_SETS:
            ruled["lordshipA"], ruled["lordshipB"] = ruled_houses(f, it["id"], bind["A"], bind["B"])
        own = [(it["id"], c, False) for c in it["conditions"]]
        vetoes = [(rc["ruleId"], c, True) for rc in it["cancellations"] + it["modifiers"] for c in rc["conditions"]]
        for scope, c, veto in own + vetoes:
            test = CONDITION_RULES[(scope, c["id"])][0]
            c["refs"] = refs(f, c["factKey"], test, c["value"], veto, ruled.get(c["id"]))
            c["label"] = label_text(scope, c["id"], bind)
            c["fact"] = fact_text(f, c["factKey"], test, c["value"], bind)
        it["figure"] = {"template": TEMPLATE[it["id"]]}


# ---------------------------------------------------------------------------------------------
# IR-YO §4.4: which working-moment values of an undetermined item can differ within the window
# ---------------------------------------------------------------------------------------------


def fact_value(f, fact_key):
    """Y §2: the value of the fact named by `fact_key` on the facts `f`, as the catalog (Y §3.3-§3.16) computes it;
    null for houseFrom(none,·) and houseFrom(X,X) (Y §3.15 [IMPL]). rasiAspect, which core@1 never reads, raises."""
    m = _FACT_KEY.match(fact_key)
    if m is None:
        raise ValueError("yogas oracle: not a fact key %r" % fact_key)
    name, args = m.group(1), m.group(2).split(",")
    if name == "houseFrom":
        return None if args[0] in ("none", args[1]) else f.house_from(*args)
    if name == "grahasIn":
        return f.grahas_in(int(args[0]), args[1], args[2])
    if name == "lordOf":
        return f.lord_of(int(args[0]))
    by_graha = {"dignity": f.dignity, "combust": f.combust, "nature": f.nature, "d9Sign": f.d9}
    if name in by_graha:
        return by_graha[name][args[0]]
    relations = {"grahasInKendra": f.grahas_in_kendra, "housesRuled": f.houses_ruled,
                 "beneficsConjunct": f.benefics_conjunct, "beneficsFullAspect": f.benefics_full_aspect,
                 "sameSign": f.same_sign, "fullAspect": f.full_aspect, "mutualFullAspect": f.mutual_full_aspect,
                 "exchange": f.exchange}
    if name in relations:
        return relations[name](*args)
    raise ValueError("yogas oracle: no Y §2 fact %r in core@1" % name)


def holds(f, fact_key, test, value):
    """YO §2.1 / §2.4: whether `value`, the value of `fact_key` on the facts `f`, meets the condition's test (YO §2.1
    notation). `always` passes; any other test fails on a null value (Y §3.15 [IMPL]); `only benefics` reads the
    natures of `f`; `= EXALT[P]` reads P from the fact key d9Sign(P)."""
    op, operand = _test(test)
    if op == "always":
        return True
    if value is None:
        return False
    if op == "≥ 1":
        return len(value) >= 1
    if op == "= 0":
        return len(value) == 0
    if op == "only benefics":
        return len(value) >= 1 and all(f.nature[p] == "benefic" for p in value)
    if op in ("∈", "∉"):
        return (value in operand) == (op == "∈")
    if operand == "EXALT[P]":
        literal = EXALT[_FACT_KEY.match(fact_key).group(2)]
    else:
        literal = {"true": True, "malefic": "malefic"}[operand]
    return (value == literal) == (op == "=")


def _rule_conditions(it):
    """YO §4.4 "Where they are set": the conditions of an item's own rule (scope its catalog id), then those of each of
    its cancellations (scope the ruleId), each as (scope, condition), in output order."""
    return [(it["id"], c) for c in it["conditions"]] + [(rc["ruleId"], c) for rc in it["cancellations"]
                                                       for c in rc["conditions"]]


def _rules_at(f, it, bind):
    """YO §4.4 "The rules evaluated": the item's own rule and each cancellation rule as built at the working moment
    (`it`, with its fact keys), evaluated by Y §3 on the facts `f`, whether or not the catalog emits the item there.
    Returns ([(fact, pass)] in _rule_conditions order, [applies] per cancellation); the fact is YO §4.2's, built from
    the working moment's fact key on `f` (with `bind`, the item's bindings)."""
    def one(scope, c):
        test = CONDITION_RULES[(scope, c["id"])][0]
        v = fact_value(f, c["factKey"])
        return fact_text(f, c["factKey"], test, v, bind), holds(f, c["factKey"], test, v)
    told = [one(scope, c) for scope, c in _rule_conditions(it)]
    applies, i = [], len(it["conditions"])
    for rc in it["cancellations"]:
        n = len(rc["conditions"])
        applies.append(cnf([{"group": c["group"], "pass": ok} for c, (_t, ok) in zip(rc["conditions"], told[i:i + n])]))
        i += n
    return told, applies


def _no_window(it):
    """Y §4.1 and YO §4.4 "A chart with no window": every field true, but those the fact key decides whatever the
    window (§4.4 Consequences): a condition whose value is null has both fields false, and a test `always` has
    passVaries false."""
    conds = _rule_conditions(it)
    return {"presenceVaries": True, "participantsVary": True,
            "valueVaries": [c["value"] is not None for _s, c in conds],
            "passVaries": [c["value"] is not None and CONDITION_RULES[(s, c["id"])][0] != "always" for s, c in conds],
            "appliesVaries": [True] * len(it["cancellations"])}


def _set_varies(it, d):
    """Y §4.1's two item fields and YO §4.4's fields (`d`, from window_presence or _no_window) on an undetermined
    item, in place."""
    it["presenceVaries"], it["participantsVary"] = d["presenceVaries"], d["participantsVary"]
    for (_s, c), vv, pv in zip(_rule_conditions(it), d["valueVaries"], d["passVaries"]):
        c["valueVaries"], c["passVaries"] = vv, pv
    for rc, av in zip(it["cancellations"], d["appliesVaries"]):
        rc["appliesVaries"] = av


# ---------------------------------------------------------------------------------------------
# Y §5 output assembly and Y §8 dump
# ---------------------------------------------------------------------------------------------


def present_count(items, time_known=True):
    """Y §5.3: present, applicable = true, not minor, and no cancellation applies; None when the birth time is
    unknown (time_known an UnknownTime, or False)."""
    if time_known is not True:
        return None
    return sum(1 for it in items
               if it["present"] and it["applicable"] is True and not it["minor"]
               and not any(c["applies"] for c in it["cancellations"]))


def evaluate(lagna_lon, lons, s=None, time_known=True, retro=None, indeterminate=None, window=None):
    """The Y §8 object for a chart given by its sidereal Lagna longitude and the nine sidereal longitudes {Su..Ke}.
    `s` = settings() (or a dict with every DEFAULTS key); `time_known` = ChartInput.timeKnown !== false (Y §4);
    `retro` = retrograde flags (only combustion orbs read them; Jupiter's orb does not depend on them);
    `indeterminate` = for an unknown time, the chart's unknown-time keys (UT-7; e.g. unknown_time.analyse(...)
    ["indeterminate"]): an item none of whose keys is listed is applicable (Y §4). Without it every item of an
    unknown-time chart is undetermined. `window` = the Y §4.1 segments (window_presence) that decide each undetermined
    item's presenceVaries and participantsVary, and YO §4.4's valueVaries and passVaries of its conditions and
    appliesVaries of its cancellations; without it YO §4.4's no-window rule (_no_window) decides them."""
    s = settings() if s is None else s
    tk = True if time_known is not False else UnknownTime(indeterminate)
    f = Facts(lagna_lon, lons, s, retro)
    items = catalog_items(f, tk, s)
    describe(items, f)  # YO1-YO3 from the working-moment facts only (YO §5, §9 D13)
    if tk is not True:
        # Y §4.1 and YO §4.4: what of each undetermined item can differ within the window (IC §4: these fields are
        # present exactly when the item is undetermined)
        open_items = [it for it in items if it["applicable"] is not True]
        if window is not None and open_items:
            decided = window_presence(window, s, [it["key"] for it in open_items], open_items)
        else:
            decided = {it["key"]: _no_window(it) for it in open_items}
        for it in open_items:
            _set_varies(it, decided[it["key"]])
    gk, km = s["yogas.gajakesari"], s["yogas.kemadruma"]
    return {"catalog": CATALOG,
            "ruleVariants": {"gajakesari": gk, "kemadruma": km},
            "presentCount": present_count(items, tk),
            "items": items}


def catalog_items(f, tk, s):
    """Y §3, §5.1: every item of core@1 for the facts `f` (a Facts), in output order."""
    gk, km = s["yogas.gajakesari"], s["yogas.kemadruma"]
    items = []
    items += mahapurusha_items(f, tk)                                            # (1)
    items.append(gajakesari_item(f, tk, gk))                                     # (2)
    items += _two_sided(f, tk, "Mo", ("sunapha", "anapha", "durudhara"))         # (3)
    items.append(kemadruma_item(f, tk, km))                                      # (4)
    items += _two_sided(f, tk, "Su", ("vesi", "vasi", "ubhayachari"))            # (5)
    items.append(adhi_item(f, tk))                                               # (6)
    items.append(amala_item(f, tk))                                              # (7)
    items.append(sakata_item(f, tk))                                             # (8)
    items.append(conjunction_item(f, tk, "chandraMangala", "Mo", "Ma"))          # (9)
    items.append(conjunction_item(f, tk, "budhaditya", "Su", "Me"))              # (10)
    items += raja_items(f, tk)                                                   # (11)
    items += dhana_items(f, tk)                                                  # (12)
    items += viparita_items(f, tk)                                               # (13)
    items += neechabhanga_items(f, tk)                                           # (14)
    items += parivartana_items(f, tk)                                            # (15)
    return items


def _alternatives(window, s):
    """Y §4.1's alternatives over a window: the facts at each segment's midpoint, each with its conservative
    alternatives: both natures of Mercury where its nature came from the nearest-tie rule, and every Lagna sign when
    the Lagna is not stable. Y §4.1 has no combust alternative: under measure = 'kalamsha' it cuts the window at each
    change of a combust flag the catalog reads (COMBUST_READ; yogas §4.1 'The kālāṃśa combust flags', steps 1–4).
    The oracle reads combustion under the default measure only (Facts; yogas-ext's calc variants do not include it),
    so those cuts do not arise here."""
    for lagna_lon, lons, retro in window["points"]:
        base = Facts(lagna_lon, lons, s, retro)
        alts = [base]
        if base.mercury_tie:
            other = copy.copy(base)
            other.nature = dict(base.nature, Me="malefic" if base.nature["Me"] == "benefic" else "benefic")
            alts.append(other)
        if window["lagnaFree"]:
            free = []
            for f in alts:
                for L in range(12):
                    g = copy.copy(f)
                    g.sign = dict(f.sign, La=L)
                    free.append(g)
            alts = free
        yield from alts


def window_presence(window, s, keys, rules=()):
    """Y §4.1: {key: {presenceVaries, participantsVary}} for the item keys `keys` over an unknown-time window.
    `window` = {"points": [(lagna_lon, lons, retro)] at the midpoints of the segments between consecutive cuts
    (unknown_time.yoga_window), "lagnaFree": the Lagna is not stable (every Lagna sign is taken in every segment)}.
    The outcome at a segment is "absent" when the catalog on its facts does not emit the key or emits it with
    present = false, else ("present", id, some cancellation applies); participants are () where absent. The facts are
    taken over Y §4.1's alternatives (_alternatives).
    `rules` = working-moment items (evaluate's, with their keys among `keys`) whose YO §4.4 fields are decided on the
    same alternatives: each one's own and cancellation rules as built at the working moment are evaluated on every
    alternative, whether the catalog emits the item there or not (_rules_at). Its entry then also holds valueVaries
    and passVaries (one per condition, in _rule_conditions order: the YO §4.2 fact, resp. the pass, differs between
    two alternatives) and appliesVaries (one per cancellation: its `applies` differs)."""
    seen = {k: (set(), set()) for k in keys}
    told = {}
    for it in rules:
        n = len(_rule_conditions(it))
        told[it["key"]] = (it, bindings(it), [set() for _ in range(n)], [set() for _ in range(n)],
                           [set() for _ in it["cancellations"]])
    for f in _alternatives(window, s):
        emitted = {it["key"]: it for it in catalog_items(f, True, s)}
        for k in keys:
            it = emitted.get(k)
            outcomes, parts = seen[k]
            if it is None or not it["present"]:
                outcomes.add("absent")
                parts.add(())
            else:
                outcomes.add(("present", it["id"], any(c["applies"] for c in it["cancellations"])))
                parts.add(tuple(it["participants"]))
        for it, bind, facts, passes, applies in told.values():
            fp, ap = _rules_at(f, it, bind)
            for (t, ok), ts, oks in zip(fp, facts, passes):
                ts.add(t)
                oks.add(ok)
            for a, seen_a in zip(ap, applies):
                seen_a.add(a)
    out = {k: {"presenceVaries": len(o) > 1, "participantsVary": len(p) > 1} for k, (o, p) in seen.items()}
    for k, (_it, _bind, facts, passes, applies) in told.items():
        out[k].update(valueVaries=[len(x) > 1 for x in facts], passVaries=[len(x) > 1 for x in passes],
                      appliesVaries=[len(x) > 1 for x in applies])
    return out


def yogas_ext(case):
    """ARCHITECTURE "Extension registry" entry for "yogas-ext" (Y §8): the case's chart, calc patch applied. A dump
    case carries no ChartInput.timeKnown, so every item is applicable (Y §4)."""
    s = settings()
    astro.init()
    _aya, b = astro.positions(case)
    lons = {p: b[p]["lon"] for p in CANON}
    retro = {p: b[p]["retro"] for p in CANON}
    return evaluate(b["As"]["lon"], lons, s, True, retro)
