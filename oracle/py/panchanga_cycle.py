"""The pañcāṅga cycle (PA2 + PA4) and the cross-check section "panchanga-cycle-ext" (N-version oracle, IR-PA).

Written ONLY from docs/spec/redesign/IR-PA.md (cited "IR-PA §x") and the sections of docs/spec/panchanga.md (cited
"PS §x") and docs/spec/astro-core.md (cited "AC §x") that it names. The TypeScript sources of IR-PA were not read
(INSTRUMENTS-PORT §5.3 "+O"). Builds on the oracle's own panchanga.py (PS §2.2 indices, the §9.1 root finder, the
calendar basis of PS §2.5.1, and PA5's `yoga_vriddhi`), panchanga_periods.py (the canonical sunrise R(n) and
vedicDayIndex of AC §6.4 under core.sunrise.*, through sunwin.SunDays; the PS §6 karaṇa names) and panchanga_ext.py
(the dump's civil date).

Entry points
- `cycle_records(jd_ut, s)`: the three cycle records of IR-PA §2.1 (place-independent).
- `place_cycle(records, sky, s)`: what the records give at one place: classification, element sunrises, kṣaya and
  vṛddhi, and the listed sunrises with their fields (IR-PA §2.3-§2.6).
- `panchanga_cycle(jd_ut, lat, lon, elevation, s, k)`: the whole PanchangaCycle (IR-PA §1-§3), with the date labels on
  one fixed date-line shift k (the dump's clock, IR-PA §8; every vector of IR-PA §6 keeps k = 0).
- `panchanga_cycle_ext(case)`: the cross-check section (IR-PA §8), with `VARIANTS` and `TOLERANCE`.

Readings of the spec where it leaves a choice:
- The index of a limb at a sunrise uses PS §2.2's exact expressions (floor(E/12), floor(λM·3/40), floor(Y·3/40)):
  IR-PA §2.4 writes it as idx(a, S, N) and defers to PS §2.2, whose expressions win (IR-PA, head of file).
- The near-boundary check takes IR-PA §2.4's allowed shortcut, which gives the same list as the two root searches;
  oracle/tests/test_panchanga_cycle.py checks that equality with the shortcut turned off.
- The day's sunrise for PA5 is sunriseOnCivilDate of the case's civil date on its fixed offset (shift k), and its next
  sunrise R(n + 1), n = w(sr0) (IR-PA §8 "Day").

Cross-check section "panchanga-cycle-ext" (IR-PA §8). Every instant is a JD UT float under a key ending in "_jd".
```
"panchanga-cycle-ext": {
  "jd_ut": number,
  "places": [ place(P0), place(P1) ],    // P0 = case lat, lon, alt; P1 = s·(64 + (|φ0| mod 8)), case lon, 1000 m
  "karana": { "fixed_order", "names": [60 × name], "vishti": [60 × bool], "fixed": [60 × bool] }
}
place = {
  "lat",
  "calendar_ayanamsa", "sunrise_definition", "polar_undefined",
  "new_moons": [ { "at_jd" }, { "at_jd" } ],
  "tithi" | "nakshatra" | "yoga": {
    "start_jd", "end_jd", "classified",
    "elements": [ { "index", "start_jd", "end_jd", "sunrises": [ { "at_jd" } ], "kshaya", "vriddhi" } ]
  },
  "sunrises": [ { "at_jd", "date", "elong", "moon_lon", "yoga_sum",
                  "udaya": { "tithi", "nakshatra", "yoga" }, "near_boundary": [ string ] } ],
  "day": { "date", "yoga_vriddhi" }
}
```
The section is null when the entry refuses the case's jd_ut (IR-PA §1).
"""

import dump_settings
import panchanga as p
import panchanga_ext as x
import panchanga_periods as pp

# ------------------------------------------------------------------------------------------------------ the entry

# IR-PA §1: the cycle needs this many days of ephemeris on each side of the instant (65.4 d rounded up).
REACH_DAYS = 70
REFUSAL_MESSAGE = "request.jdUt: the pañcāṅga cycle needs 70 days of ephemeris on each side of the instant"


class InvalidInput(ValueError):
    """IR-PA §1: the entry's INVALID_INPUT refusal (TimeError('INVALID_INPUT', REFUSAL_MESSAGE) in the engine)."""


def refuses(jd_ut):
    """IR-PA §1: jdUt − 70 < JD_UT_MIN or jdUt + 70 > JD_UT_MAX (AC §1.3 usable range)."""
    return jd_ut - REACH_DAYS < p.JD_MIN_USABLE or jd_ut + REACH_DAYS > p.JD_MAX_USABLE


# ------------------------------------------------------------------------------------------------------ PA2 records

LIMBS = ("tithi", "nakshatra", "yoga")

# IR-PA §2.1: limb -> (f_X, N_X, β(i))
CYCLE = {
    "tithi": (p.f_elong, 30, lambda i: 12 * i),
    "nakshatra": (p.f_moon, 27, lambda i: (40 * i) / 3),
    "yoga": (p.f_yoga, 27, lambda i: (40 * i) / 3),
}


def cycle(limb, t):
    """IR-PA §2.1 cycle(X, t) under the current basis: b[0] = transitionBefore(f_X, 0, t), then
    b[i] = transitionAfter(f_X, β(i), b[i − 1]) for i = 1 … N_X (β(N_X) = 360 ≡ 0)."""
    f, n, beta = CYCLE[limb]
    b = [p.transition_before(f, 0.0, t)]
    for i in range(1, n + 1):
        b.append(p.transition_after(f, beta(i), b[i - 1]))
    return {"start": b[0], "end": b[n],
            "elements": [{"index": i, "start": b[i], "end": b[i + 1]} for i in range(n)]}


def cycle_records(jd_ut, s):
    """The three records of IR-PA §2.1 at jd_ut, on the calendar basis C = calSettings(s) (IR-PA §0). They depend on
    neither the place nor core.sunrise.* (IR-PA §2.8 I7)."""
    with p.basis(p.cal_settings(s)):
        return {limb: cycle(limb, jd_ut) for limb in LIMBS}


# ------------------------------------------------------------------------------------------------------ sunrises

# IR-PA §2.4 nearBoundary: the element types in list order -> (f, S, angle of (λS, λM), index of the angle, ρ in °/d).
# S, f and the index are PS §2.2's (panchanga.py _ELEMENTS; Sun sign: λS, 30°, floor(λS/30)); ρ bounds the angle's
# daily motion (17°/d for E, λM and Y; 1.1°/d for λS).
_E = p._ELEMENTS
NEAR_ELEMENTS = (
    ("tithi", _E["tithi"][0], _E["tithi"][1], p.elong, p.tithi_index, 17.0),
    ("nakshatra", _E["nakshatra"][0], _E["nakshatra"][1], lambda ls, lm: lm, p.nakshatra_index, 17.0),
    ("yoga", _E["yoga"][0], _E["yoga"][1], p.yoga_angle, p.yoga_index, 17.0),
    ("karana", _E["karana"][0], _E["karana"][1], p.elong, p.karana_index, 17.0),
    ("moonRashi", _E["moonRashi"][0], _E["moonRashi"][1], lambda ls, lm: lm, p.sign_index, 17.0),
    ("sunRashi", p.f_sun, 30.0, lambda ls, lm: ls, p.sign_index, 1.1),
)


def near_boundary(r, lam_s, lam_m, thr, shortcut=True):
    """IR-PA §2.4: the `<X>:sunrise` entries of a sunrise r whose next sunrise exists, under the current basis.
    For each X with index i at r: s = elementStart(X, i, r) = transitionBefore(f, i·S, r) and
    e = elementEnd(X, i, r) = transitionAfter(f, (i + 1)·S, r); the entry is present iff |s − r|·86400 < thr or
    |e − r|·86400 < thr. With `shortcut` both searches are skipped when the angle at r lies at least ρ·(thr + 1)/86400
    from the nearer boundary of element i (IR-PA §2.4 "Allowed shortcut": the same result)."""
    out = []
    for name, f, S, angle, index, rho in NEAR_ELEMENTS:
        a = angle(lam_s, lam_m)
        i = index(a)
        lo, hi = i * S, (i + 1) * S
        if shortcut and min(a - lo, hi - a) >= rho * (thr + 1) / 86400:
            continue
        start = p.transition_before(f, lo, r)
        end = p.transition_after(f, hi, r)
        if abs(start - r) * 86400 < thr or abs(end - r) * 86400 < thr:
            out.append(name + ":sunrise")
    return out


def classified(sky, record):
    """IR-PA §2.6: every Vedic day that meets [start, end) has a sunrise and a next sunrise."""
    n = sky.vedic_day_index(record["start"])
    if n is None:
        return False
    while True:
        n += 1
        r = sky.R(n)
        if r is None:
            return False
        if r >= record["end"]:
            return True


def place_cycle(records, sky, s):
    """IR-PA §2.3-§2.6 at the place of `sky` (a panchanga_periods.SunSky under s's core.sunrise.* settings, whose k
    labels the dates): {"records": {limb: record with classified and per-element sunrises, kshaya, vriddhi},
    "sunrises": [listed sunrise], "polarUndefined"}."""
    thr = s["panchanga.nearBoundarySeconds"]
    t0 = min(records[limb]["start"] for limb in LIMBS)
    t1 = max(records[limb]["end"] for limb in LIMBS)
    with p.basis(p.cal_settings(s)):
        # §2.3 candidates (n, R(n)), w(T0) − 1 ≤ n ≤ w(T1) + 1, with the §2.4 angles and udaya indices at R(n)
        cand = []
        for n in range(sky.w(t0) - 1, sky.w(t1) + 2):
            r = sky.R(n)
            if r is None:
                continue
            lam_s, lam_m = p.sun_moon(r)
            e, y = p.elong(lam_s, lam_m), p.yoga_angle(lam_s, lam_m)
            cand.append({"n": n, "jdUt": r, "lamS": lam_s, "lamM": lam_m, "elong": e, "moonLon": lam_m, "yogaSum": y,
                         "udaya": {"tithi": p.tithi_index(e), "nakshatra": p.nakshatra_index(lam_m),
                                   "yoga": p.yoga_index(y)}})
        # §2.5 element sunrises (counted by udaya index), §2.6 classification
        counted = set()
        out = {}
        for limb in LIMBS:
            rec = records[limb]
            ok = classified(sky, rec)
            elements = []
            for el in rec["elements"]:
                lo, hi = sky.w(el["start"]) - 1, sky.w(el["end"]) + 1
                hits = [c for c in cand if lo <= c["n"] <= hi and c["udaya"][limb] == el["index"]]
                counted.update(c["n"] for c in hits)
                elements.append({"index": el["index"], "start": el["start"], "end": el["end"],
                                 "sunrises": [c["jdUt"] for c in hits],
                                 "kshaya": ok and len(hits) == 0, "vriddhi": ok and len(hits) >= 2})
            out[limb] = {"start": rec["start"], "end": rec["end"], "classified": ok, "elements": elements}
        # §2.3 the list, §2.4 its fields
        sunrises = []
        for c in cand:
            if not (t0 <= c["jdUt"] < t1 or c["n"] in counted):
                continue
            near = [] if sky.R(c["n"] + 1) is None else near_boundary(c["jdUt"], c["lamS"], c["lamM"], thr)
            sunrises.append({"jdUt": c["jdUt"], "date": pp.gregorian(c["n"] + sky.k), "elong": c["elong"],
                             "moonLon": c["moonLon"], "yogaSum": c["yogaSum"], "udaya": dict(c["udaya"]),
                             "nearBoundary": near})
    return {"records": out, "sunrises": sunrises,
            "polarUndefined": not all(out[limb]["classified"] for limb in LIMBS)}


# ------------------------------------------------------------------------------------------------------ PA4

FIXED_KARANAS = (0, 57, 58, 59)


def karana_table(fixed_order):
    """IR-PA §3: names[k] = karanaName(k, fixedOrder) (PS §6); vishti[k] = 1 ≤ k ≤ 56 ∧ (k − 1) mod 7 = 6;
    fixed[k] = k ∈ {0, 57, 58, 59}."""
    ks = range(60)
    return {"fixedOrder": fixed_order,
            "names": [pp.karana_name(k, fixed_order) for k in ks],
            "vishti": [1 <= k <= 56 and (k - 1) % 7 == 6 for k in ks],
            "fixed": [k in FIXED_KARANAS for k in ks]}


# ------------------------------------------------------------------------------------------------------ the entry


def panchanga_cycle(jd_ut, lat, lon, elevation=0.0, s=None, k=0):
    """IR-PA §1-§3: the PanchangaCycle of (place, settings, jd_ut). `s` is a panchanga_periods.settings() dict (None
    for the defaults); `elevation` is read only under core.sunrise.useElevation (an unknown one is 0 m); `k` is the
    date-line shift of the clock that labels every sunrise. Raises InvalidInput when IR-PA §1 refuses jd_ut."""
    s = pp.settings() if s is None else s
    if refuses(jd_ut):
        raise InvalidInput(REFUSAL_MESSAGE)
    records = cycle_records(jd_ut, s)
    sky = pp.SunSky(lat, lon, 0.0 if elevation is None else elevation, k, s)
    pc = place_cycle(records, sky, s)
    tithi = pc["records"]["tithi"]
    return {
        "jdUt": jd_ut,
        "calendarAyanamsa": p.cal_a(s),
        "sunriseDefinition": s["core.sunrise.definition"],
        "polarUndefined": pc["polarUndefined"],
        "tithi": tithi, "nakshatra": pc["records"]["nakshatra"], "yoga": pc["records"]["yoga"],
        "sunrises": pc["sunrises"],
        "newMoons": [tithi["start"], tithi["end"]],
        "karana": karana_table(s["panchanga.karana.fixedOrder"]),
    }


def day_yoga_vriddhi(sky, year, month, day, s):
    """IR-PA §4 / §8 "Day": PA5 on the civil date (Y, M, D) at the place of `sky`: sr0 = sunriseOnCivilDate (shift
    sky.k), sr1 = R(w(sr0) + 1), and panchanga.py yoga_vriddhi(sr0, sr1) on the calendar basis (PS §2.5.3)."""
    sr0 = sky.sunrise_on_civil_date(year, month, day)
    sr1 = None if sr0 is None else sky.R(sky.w(sr0) + 1)
    with p.basis(p.cal_settings(s)):
        return p.yoga_vriddhi(sr0, sr1)


# ------------------------------------------------------------------------------------------------------ dump section

# The calc leaves the section reads (IR-PA §1 "Settings read"), as flat dotted paths: the calendar basis (p.BASIS_PATHS:
# calendarAyanamsa, the USER parameters, and topocentric, which must change nothing), core.sunrise.*, the karaṇa order
# and the near-boundary threshold. core.ayanamsa.mode is not declared (panchanga.py BASIS_PATHS explains why).
DUMP_PATHS = list(p.BASIS_PATHS) + [
    "core.sunrise.definition", "core.sunrise.pressureHPa", "core.sunrise.temperatureC", "core.sunrise.useElevation",
    "panchanga.karana.fixedOrder", "panchanga.nearBoundarySeconds",
]
VARIANTS = {"panchanga-cycle-ext": DUMP_PATHS}

# IR-PA §8: the angles of a sunrise, compared on the circle
ANGLE_KEYS = ("elong", "moon_lon", "yoga_sum")


def TOLERANCE(path):
    """IR-PA §8 / compare.py hook: elong, moon_lon and yoga_sum 1e-6° circular; keys ending in `_jd` 1e-5 d; any other
    float 1e-9. Ints, bools, strings, nulls and list lengths are compared exactly (compare.py never asks for those)."""
    last = path[-1] if path else ""
    if last in ANGLE_KEYS:
        return 1e-6, True
    if isinstance(last, str) and last.endswith("_jd"):
        return 1e-5, False
    return 1e-9, False


def dump_settings_flat():
    """The current dump case's settings: panchanga_periods.settings() overlaid with the declared calc leaves."""
    patch = {}
    for path in DUMP_PATHS:
        default = pp.DEFAULTS[path] if path in pp.DEFAULTS else p.DEFAULTS[path]
        patch[path] = dump_settings.value(path, default)
    return pp.settings(patch)


def _record_json(rec):
    return {"start_jd": rec["start"], "end_jd": rec["end"], "classified": rec["classified"],
            "elements": [{"index": e["index"], "start_jd": e["start"], "end_jd": e["end"],
                          "sunrises": [{"at_jd": r} for r in e["sunrises"]],
                          "kshaya": e["kshaya"], "vriddhi": e["vriddhi"]} for e in rec["elements"]]}


def _place_json(lat, pc, s, day):
    recs = pc["records"]
    return {
        "lat": lat,
        "calendar_ayanamsa": p.cal_a(s),
        "sunrise_definition": s["core.sunrise.definition"],
        "polar_undefined": pc["polarUndefined"],
        "new_moons": [{"at_jd": recs["tithi"]["start"]}, {"at_jd": recs["tithi"]["end"]}],
        "tithi": _record_json(recs["tithi"]),
        "nakshatra": _record_json(recs["nakshatra"]),
        "yoga": _record_json(recs["yoga"]),
        "sunrises": [{"at_jd": r["jdUt"], "date": r["date"], "elong": r["elong"], "moon_lon": r["moonLon"],
                      "yoga_sum": r["yogaSum"], "udaya": r["udaya"], "near_boundary": r["nearBoundary"]}
                     for r in pc["sunrises"]],
        "day": day,
    }


def panchanga_cycle_ext(case):
    """ARCHITECTURE extension registry entry point (key "panchanga-cycle-ext", IR-PA §8), under the case's calc
    settings and ΔT (dump.py fixes it). Null when IR-PA §1 refuses the case's jd_ut."""
    s = dump_settings_flat()
    jd, lat0, lon = case["jd_ut"], case["lat"], case["lon"]
    if refuses(jd):
        return None
    tz = case.get("tz_offset_hours", 0.0)
    alt = case.get("alt", 0.0) or 0.0
    k = p.date_line_shift(tz, lon)  # IR-PA §8 "Clock": the case's fixed offset for every sunrise
    y, m, d = x.civil_date(jd, tz)  # IR-PA §8 "Day": N = floor(jd_ut + tz_offset_hours/24 + 0.5)
    date = "%04d-%02d-%02d" % (y, m, d)
    records = cycle_records(jd, s)  # the same at both places (IR-PA §2.1)
    places = []
    for lat, elevation in ((lat0, alt), (pp.high_latitude(lat0), pp.P1_ELEVATION_M)):
        sky = pp.SunSky(lat, lon, elevation, k, s)
        day = {"date": date, "yoga_vriddhi": day_yoga_vriddhi(sky, y, m, d, s)}
        places.append(_place_json(lat, place_cycle(records, sky, s), s, day))
    table = karana_table(s["panchanga.karana.fixedOrder"])
    return {
        "jd_ut": jd,
        "places": places,
        "karana": {"fixed_order": table["fixedOrder"], "names": table["names"], "vishti": table["vishti"],
                   "fixed": table["fixed"]},
    }

