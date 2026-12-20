"""E15 oracle tests of the per-item keys of the Wave 2A residue close-out (docs/spec/unknown-time.md UT-7.2, ruling W14:
"varies" is decided per shown fact). Each vector is hand-worked from pyswisseph positions (Lahiri) and named in its
spec row; each is also checked against the oracle's own known-time facts swept over the day, so a key is listed where
its fact moves and only there.

Run with pytest:
    python -I -m pytest oracle/tests/test_unknown_time_items.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import math

import swisseph as swe

import _vec
import astro
import dignity as dg
import jaimini as jm
import points as pts
import strength as st
import test_unknown_time as T
import unknown_time as ut
import vargas as vg


def _totals(place, tz_hours, ts, P):
    """The Saptavargaja totals and the seven scores of P at each known time ts (the oracle's own Ṣaḍbala)."""
    totals, scores = set(), set()
    for t in ts:
        cp = st.strength({"jd_ut": t, "lat": place["lat"], "lon": place["lon"], "tz_offset_hours": tz_hours}, {})["shadbala"][P]
        totals.add(cp["saptavargaja"])
        scores.add(tuple(cp["saptavarga_scores"]))
    return totals, scores


def test_saptavargaja_total_key():
    """UT-7.2 `strength.shadbala.saptavargaja.<P>` (ruling W14): the total decided per cell as the sum of the seven
    scores. Chennai 1980-03-15: Mercury reaches Aq 15 deg at about 01:12 IST, D2 2 -> 20 and D12 20 -> 2, 84 all day: the
    two varga keys, not the total. Sydney 2062-04-08: Venus reaches Aq 10 deg at about 22:11 AEST, D3 10 -> 20, D9 4 ->
    10, D12 30 -> 20, D30 10 -> 4, 89 all day: the four varga keys, not the total. Every graha's total key equals the
    totals a 1441-point sweep of the oracle's own Shadbala sees move."""
    c = _vec.Checker("E15 UT-7.2 saptavargaja total")
    for place, date, tz, P, vargas, total, seen in (
            (T.CHENNAI, "1980-03-15", 5.5, "Me", ("D2", "D12"), 84.0,
             {(4.0, 2.0, 30.0, 20.0, 4.0, 20.0, 4.0), (4.0, 20.0, 30.0, 20.0, 4.0, 2.0, 4.0)}),
            (T.SYDNEY, "2062-04-08", 10.0, "Ve", ("D3", "D9", "D12", "D30"), 89.0,
             {(10.0, 10.0, 10.0, 15.0, 4.0, 30.0, 10.0), (10.0, 10.0, 20.0, 15.0, 10.0, 20.0, 4.0)})):
        res, a, _s = T.run(place, date, {}, full=True)
        keys = set(a["indeterminate"])
        c.eq("%s %s varga keys" % (date, P), [("strength.shadbala.saptavargaja.%s.%s" % (V, P)) in keys for V in vargas],
             [True] * len(vargas))
        c.eq("%s %s total key" % (date, P), ("strength.shadbala.saptavargaja." + P) in keys, False)
        ts = T._day(res, 1440)
        totals, scores = _totals(place, tz, ts, P)
        c.eq("%s %s totals over the day" % (date, P), totals, {total})
        c.eq("%s %s scores over the day" % (date, P), scores, seen)
        moved = sorted("strength.shadbala.saptavargaja." + Q for Q in ut.SEVEN if len(_totals(place, tz, ts[::5], Q)[0]) > 1)
        c.eq("%s total keys = moved totals" % date,
             sorted(k for k in keys if k.count(".") == 3 and k.startswith("strength.shadbala.saptavargaja.")
                    and k.rsplit(".", 1)[1] in ut.SEVEN), moved)
        c.eq("%s row key with a total" % date, "strength.shadbala.saptavargaja" in keys, bool(moved))
    c.done()


def test_shashtiamsa_nature_key():
    """UT-7.2 `vargas.shashtiamsa.<P>.nature` (ruling W14): listed only when the D60 nature takes two values. Chennai
    1980-03-15, Santhanam (vargas §5.1 table; p = floor(2d), odd sign #p+1, even sign #60-p): Mars Le 5.55 -> 5.27 deg
    #12 -> #11, Mercury Aq 15.02 -> 14.58 #31 -> #30, Venus Ar 15.32 -> 16.42 #31 #32 #33, all malefic: the number keys
    only. The Sun Pi 0.76 -> 1.75 #59 (M) #58 #57 (B), the Moon Aq 2.28 -> 17.28 #5 (B) ... #35 (M): both keys.
    Jupiter #19, Saturn Vi 0.02 (#60) -> Le 29.94 (#60), Rahu and Ketu #9: neither. The Lagna's nature key always."""
    c = _vec.Checker("E15 UT-7.2 shashtiamsa nature")
    res, a, s = T.run(T.CHENNAI, "1980-03-15", {}, full=True)
    keys = set(a["indeterminate"])
    hand = {"Su": ([59, 58, 57], True), "Mo": (None, True), "Ma": ([12, 11], False), "Me": ([31, 30], False),
            "Ju": ([19], False), "Ve": ([31, 32, 33], False), "Sa": ([60], False), "Ra": ([9], False),
            "Ke": ([9], False)}
    sky = ut.ChartSky(s, T.CHENNAI["lat"], T.CHENNAI["lon"], T.CHENNAI["elevation"])
    ts = T._day(res, 1440)
    for P, (numbers, both) in hand.items():
        seen = {ut.shashtiamsa_number(sky.body(t, P)["lon"]) for t in ts}
        if numbers is not None:
            c.eq("%s numbers" % P, sorted(seen), sorted(numbers))
        natures = {n in ut.SHASHTIAMSA_MALEFIC for n in seen}
        c.eq("%s natures" % P, len(natures) > 1, both)
        c.eq("%s keys" % P, ("vargas.shashtiamsa." + P in keys, "vargas.shashtiamsa.%s.nature" % P in keys),
             (len(seen) > 1, both))
    c.eq("As nature key", "vargas.shashtiamsa.As.nature" in keys, True)
    c.done()


GREENWICH = {"lat": 51.4769, "lon": 0.0, "elevation": 46.0, "tz": "Europe/London"}


def test_strength_context_keys():
    """UT-7.2 strength keys, The context: `strength.ahargana` iff the local mean date (strength §B3.4) turns inside the
    window; `strength.moonPakshaBenefic` iff e = norm360(Mo - Su) reaches a turn of the mode. Chennai (80.2785 E): the
    date turns at 00:08:53 IST, A 714,404,152,474 -> 475 on 1980-03-15 and 475 -> 476 on the 16th (listed). Greenwich
    meridian 2020-01-15 GMT: under julday the date turns at the window's two ends (not listed); under utcToJd 0.179 s
    after its start (UT1 - UTC = -0.179 s; listed). ramanAshtami: e reaches 264 at 17:06:14 IST on 1980-03-09 and 84 at 06:05:20 on 03-23
    (listed); 1980-03-15 (e 331.5 -> 345.5) under no mode; never under alwaysBenefic."""
    c = _vec.Checker("E15 UT-7.2 strength context")
    for date, A in (("1980-03-15", [714404152474, 714404152475]), ("1980-03-16", [714404152475, 714404152476])):
        res, a, _s = T.run(T.CHENNAI, date, {}, full=True)
        c.eq("%s ahargana key" % date, "strength.ahargana" in a["indeterminate"], True)
        c.eq("%s counts" % date, sorted({st.ahargana(t, T.CHENNAI["lon"]) for t in T._day(res, 96)}), A)
        t = res["U0"] + (8 * 60 + 53) / 1440.0 + 2.5 / 1440.0  # 00:08:53 IST + 2.5 min > the turn
        c.eq("%s turn" % date, (st.ahargana(res["U0"] + 8.5 / 1440.0, T.CHENNAI["lon"]),
                                st.ahargana(res["U0"] + 9.5 / 1440.0, T.CHENNAI["lon"])), tuple(A))
        c.eq("%s abda masa" % date, any(k.startswith(("strength.shadbala.abda", "strength.shadbala.masa"))
                                        for k in a["indeterminate"]), False)
        c.eq("%s lords" % date, st.abda_masa_lords(t, T.CHENNAI["lon"]), ("Sa", "Mo"))
    res, a, _s = T.run(GREENWICH, "2020-01-15", {"core.time.jdConversion": "julday"}, full=True)
    c.eq("Greenwich julday window", (res["U0"], res["U1"]), (2458863.5, 2458864.5))
    c.eq("Greenwich julday key", "strength.ahargana" in a["indeterminate"], False)
    res, a, _s = T.run(GREENWICH, "2020-01-15", {}, full=True)
    c.close("Greenwich utcToJd turn - start (s)", (2458863.5 - res["U0"]) * 86400, 0.179, 0.0005)
    c.eq("Greenwich utcToJd key", "strength.ahargana" in a["indeterminate"], True)
    for date, mode, listed in (("1980-03-09", "ramanAshtami", True), ("1980-03-23", "ramanAshtami", True),
                               ("1980-03-09", "alwaysBenefic", False), ("1980-03-09", "byNature", False),
                               ("1980-03-15", "ramanAshtami", False), ("1980-03-15", "byNature", False)):
        res, a, s = T.run(T.CHENNAI, date, {"strength.shadbala.paksha.moonMode": mode}, full=True)
        c.eq("%s %s key" % (date, mode), "strength.moonPakshaBenefic" in a["indeterminate"], listed)
        sky = ut.ChartSky(s, T.CHENNAI["lat"], T.CHENNAI["lon"], T.CHENNAI["elevation"])
        seen = {st.moon_paksha_benefic((sky.body(t, "Mo")["lon"] - sky.body(t, "Su")["lon"]) % 360, mode)
                for t in T._day(res, 96)}
        c.eq("%s %s sweep" % (date, mode), len(seen) > 1, listed)
    c.done()


def _known(res, s, n, place=T.CHENNAI):
    """The nine D1 longitudes and the Lagna at the known times _day(res, n) (the oracle's own chart sky)."""
    sky = ut.ChartSky(s, place["lat"], place["lon"], place["elevation"])
    out = []
    for t in T._day(res, n):
        lons = {P: sky.body(t, P)["lon"] for P in ut.PLANET_IDS}
        astro.set_sid_mode(*sky._sid)
        out.append((lons, astro.lagna(t, place["lat"], place["lon"])))
    return out


def _moved(day, facts):
    seen = {}
    for lons, asc in day:
        for k, v in facts(lons, asc).items():
            seen.setdefault(k, set()).add(repr(v))
    return sorted(k for k, v in seen.items() if len(v) > 1)


def _listed(a, prefix):
    return sorted(k for k in a["indeterminate"] if k.startswith(prefix))


def test_karaka_state_keys():
    """UT-7.2 `karakas.<role>`, `karakas.karakamsha` (state walk, UT-7.1(d); ruling W14). Chennai 1980-03-15: Saturn
    (Vi 0.02, retrograde) enters Le at 05:07:39 IST, its advancement 0.02 -> 29.99 passes Rahu's 25.59: AK Ra -> Sa, the
    kārakāṃśa Ta (Rahu: Le fixed, from Ar, part 2) -> Sg (Saturn: part 9). 2010-04-05, 1990-06-10, 1995-01-20: the Moon
    passes other kārakas while the AK and the kārakāṃśa hold. Each role key = a role that moves in a 289-point sweep of
    jaimini.chara_karakas on the oracle's sky."""
    c = _vec.Checker("E15 UT-7.2 karakas state walk")

    def facts(lons, _asc):
        roles = jm.chara_karakas(lons)
        out = {"karakas." + n: roles[n] for n in roles}
        out["karakas.karakamsha"] = jm.karakamsha(lons)["candidates"]
        return out
    for date, ak in (("1980-03-15", True), ("2010-04-05", False), ("1990-06-10", False), ("1995-01-20", False)):
        res, a, s = T.run(T.CHENNAI, date, {}, full=True)
        keys = set(a["indeterminate"])
        c.eq("%s karakas, AK, karakamsha" % date, ["karakas" in keys, "karakas.AK" in keys, "karakas.karakamsha" in keys],
             [True, ak, ak])
        day = _known(res, s, 288)
        c.eq("%s roles = moved" % date, [k for k in _listed(a, "karakas.") if not k.endswith(".advancement")],
             _moved(day, facts))
        if date == "1980-03-15":
            c.eq("AK over the day", sorted({tuple(jm.chara_karakas(lons)["AK"]) for lons, _ in day}), [("Ra",), ("Sa",)])
            c.eq("karakamsha over the day", sorted({jm.karakamsha(lons)["candidates"][0][1] for lons, _ in day}), [1, 8])
            c.eq("advancement keys", [k for k in _listed(a, "karakas.") if k.endswith(".advancement")],
                 sorted("karakas.%s.advancement" % P for P in ut.SEVEN + ["Ra"]))
    c.done()


def test_arudha_argala_state_keys():
    """UT-7.2 `arudhas.<K>.*` and `argala.*` (state walk). Chennai 1980-03-15: Scorpio's co-lords Mars (Le) and Ketu (Aq)
    tie on rules 0-4 (rule 5: Ketu) until Saturn joins Mars in Leo at 05:07:39 IST (rule 1: Mars); the D1 and D9 keys
    equal the facts that move in a 289-point sweep of jaimini.arudha_set; every argalā reference and pair moves (the
    Lagna passes every sign)."""
    c = _vec.Checker("E15 UT-7.2 arudhas argala state walk")
    res, a, s = T.run(T.CHENNAI, "1980-03-15", {}, full=True)
    day = _known(res, s, 288)
    c.eq("scorpio over the day", sorted({tuple(jm.arudha_set(0, {P: ut.sign_idx(l) for P, l in lons.items()},
                                                         {P: l % 30 for P, l in lons.items()})["co_lords"]["scorpio"])
                                         for lons, _ in day}, key=repr), [("Ke", 5), ("Ma", 1)])
    for K in ("D1", "D9"):
        def facts(lons, asc, K=K):
            if K == "D1":
                sg, dg_, L = {P: ut.sign_idx(l) for P, l in lons.items()}, {P: l % 30 for P, l in lons.items()}, ut.sign_idx(asc)
            else:
                sg = {P: vg.varga_sign(l, K) for P, l in lons.items()}
                dg_, L = {P: jm.varga_deg(l, K) for P, l in lons.items()}, vg.varga_sign(asc, K)
            x = jm.arudha_set(L, sg, dg_)
            lords = {7: x["co_lords"]["scorpio"][0], 10: x["co_lords"]["aquarius"][0]}
            out = {"arudhas.%s.UL" % K: (x["ul"], x["ul_house"]),
                   "arudhas.%s.colord.scorpio" % K: tuple(x["co_lords"]["scorpio"]),
                   "arudhas.%s.colord.aquarius" % K: tuple(x["co_lords"]["aquarius"])}
            for n in range(1, 13):
                h = (L + n - 1) % 12
                lord = lords.get(h, dg.LORD[h])
                out["arudhas.%s.A%d" % (K, n)] = (x["padas"][n - 1], ((sg[lord] - h) % 12 + sg[lord]) % 12 in (h, (h + 6) % 12))
                out["arudhas.%s.A%d.lord" % (K, n)] = lord
            return out
        c.eq("%s keys = moved" % K, _listed(a, "arudhas.%s." % K), _moved(day, facts))
    c.eq("arudhas record", "arudhas" in a["indeterminate"], True)

    def argala_facts(lons, asc):
        r = pts.compute(lons, asc)["argala"]
        out = {}
        for at in r["byReference"]:
            out["argala.%s" % at["reference"]] = at
            for e in at["entries"]:
                out["argala.%s.%d/%d" % (at["reference"], e["houses"][0], e["houses"][1])] = e
        return out
    moved = _moved(day, argala_facts)
    c.eq("argala moved count", len(moved), 13 * 6)
    c.eq("argala keys = moved", _listed(a, "argala."), moved)
    c.eq("argala record", "argala" in a["indeterminate"], True)
    c.done()


def test_ashtakavarga_state_keys():
    """UT-7.2 `ashtakavarga.*` (state walk; never a raw BAV total). Chennai 1980-03-15 (Saturn Vi -> Le): of the
    prastāra rows only As and Sa; 1980-03-16 (the Moon Aq -> Pi at 20:04:48 IST): only Mo and As. Every key = a value
    that moves in a 289-point sweep of strength.ashtakavarga_full; the seven BAV totals never move."""
    c = _vec.Checker("E15 UT-7.2 ashtakavarga state walk")

    def facts(lons, asc):
        sg = dict({P: ut.sign_idx(l) for P, l in lons.items()}, La=ut.sign_idx(asc))
        av_ = st.ashtakavarga_full(sg)
        out = {}
        for T_ in ut.SEVEN:
            for x in range(12):
                out["ashtakavarga.bav.%s.%d" % (T_, x)] = av_["bav"][T_][x]
                out["ashtakavarga.trikona.%s.%d" % (T_, x)] = av_["trikona"][T_][x]
                out["ashtakavarga.ekadhipatya.%s.%d" % (T_, x)] = av_["ekadhipatya"][T_][x]
            out["ashtakavarga.trikona.%s.total" % T_] = sum(av_["trikona"][T_])
            out["ashtakavarga.ekadhipatya.%s.total" % T_] = sum(av_["ekadhipatya"][T_])
            for name, v in zip(("rasi", "graha", "shodhya"), av_["pindas"][T_]):
                out["ashtakavarga.pinda.%s.%s" % (T_, name)] = v
        for x in range(12):
            out["ashtakavarga.sav.%d" % x] = av_["sav"][x]
        for ci, C in enumerate(st.CONTRIB):
            out["ashtakavarga.prastara.%s" % ("As" if C == "La" else C)] = [st.prastara(T_, sg)[ci] for T_ in ut.SEVEN]
            Cn = "As" if C == "La" else C
            for T_ in ut.SEVEN:
                for x in range(12):
                    out["ashtakavarga.prastara.%s.%s.%d" % (T_, Cn, x)] = st.prastara(T_, sg)[ci][x]
        out["bavTotals"] = [sum(av_["bav"][T_]) for T_ in ut.SEVEN]
        return out
    for date, rows in (("1980-03-15", ["As", "Sa"]), ("1980-03-16", ["As", "Mo"])):
        res, a, s = T.run(T.CHENNAI, date, {}, full=True)
        c.eq("%s prastara keys" % date, [k for k in _listed(a, "ashtakavarga.prastara.") if len(k.split(".")) == 3],
             ["ashtakavarga.prastara." + C for C in rows])
        moved = _moved(_known(res, s, 288), facts)
        c.eq("%s BAV totals fixed" % date, "bavTotals" in moved, False)
        c.eq("%s keys = moved" % date, _listed(a, "ashtakavarga."), moved)
        c.eq("%s record" % date, "ashtakavarga" in a["indeterminate"], True)
    c.done()


TROMSO_W14 = {"lat": 69.6492, "lon": 18.9553, "elevation": 10.0, "tz": "Europe/Oslo"}


def _av_facts(lons, asc):
    """The ashtakavarga.* values of the UT-7.2 keys at one instant (strength.ashtakavarga_full on the D1 signs)."""
    sg = dict({P: ut.sign_idx(l) for P, l in lons.items()}, La=ut.sign_idx(asc))
    av_ = st.ashtakavarga_full(sg)
    out = {}
    for T_ in ut.SEVEN:
        for x in range(12):
            out["ashtakavarga.bav.%s.%d" % (T_, x)] = av_["bav"][T_][x]
            out["ashtakavarga.trikona.%s.%d" % (T_, x)] = av_["trikona"][T_][x]
            out["ashtakavarga.ekadhipatya.%s.%d" % (T_, x)] = av_["ekadhipatya"][T_][x]
        out["ashtakavarga.trikona.%s.total" % T_] = sum(av_["trikona"][T_])
        out["ashtakavarga.ekadhipatya.%s.total" % T_] = sum(av_["ekadhipatya"][T_])
        for name, v in zip(("rasi", "graha", "shodhya"), av_["pindas"][T_]):
            out["ashtakavarga.pinda.%s.%s" % (T_, name)] = v
    for x in range(12):
        out["ashtakavarga.sav.%d" % x] = av_["sav"][x]
    for ci, C in enumerate(st.CONTRIB):
        out["ashtakavarga.prastara.%s" % ("As" if C == "La" else C)] = [st.prastara(T_, sg)[ci] for T_ in ut.SEVEN]
        Cn = "As" if C == "La" else C
        for T_ in ut.SEVEN:
            for x in range(12):
                out["ashtakavarga.prastara.%s.%s.%d" % (T_, Cn, x)] = st.prastara(T_, sg)[ci][x]
    return out


def test_polar_lagna_walk():
    """UT-7.1(d) Lagna walk (ruling W14). Tromsø (69.6492 N 18.9553 E, CEST) 2026-07-21, time unknown: eps 23.43799,
    sin(theta) = -cos(eps) cos(phi) / (sin(phi) sin(eps)) = -0.85559, theta = 238.82 and 301.18; the flips fall at
    00:53:56.52 CEST (Cp 4.80 -> Cn 4.80) and 20:41:17.33 CEST (Sc 6.73 -> Ta 6.73), where the MC has declination
    -(90 - phi) = -20.351 (on the horizon at the south point). Sidereal Gemini (tropical 84.23 ... 114.23) and
    Sagittarius have |delta| >= 21.27 > 20.35: they never rise, so the D1 Lambda of the whole window is the other ten
    signs, and the twelve Aṣṭakavarga keys that read the Lagna in them alone are not listed; every ashtakavarga.*,
    arudhas.D1.* and argala.* key equals a value that moves in a 1441-point sweep."""
    c = _vec.Checker("E15 UT-7.1(d) polar Lagna walk")
    res, a, s = T.run(TROMSO_W14, "2026-07-21", {}, full=True)
    U0, U1 = res["U0"], res["U1"]
    sw = ut.StateWalk(a["ctx"], a["arcs"])
    flips, dirs = sw.flips()
    eps = swe.calc_ut((U0 + U1) / 2, swe.ECL_NUT, 0)[0][0]
    c.close("eps", eps, 23.43799, 1e-5)
    # whole hundredths of a second after 00:00 CEST
    c.eq("flips (cs after 00:00 CEST)", [int(round((t - U0) * 8640000)) for t in flips],
         [(53 * 60 + 56) * 100 + 52, ((20 * 60 + 41) * 60 + 17) * 100 + 33])
    c.eq("directions", dirs, [-1, 1, -1])
    for t, before, after in zip(flips, (274.80, 216.73), (94.80, 36.73)):
        astro.set_sid_mode(*a["sky"]._sid)
        l0, l1 = astro.lagna(t - 1e-7, TROMSO_W14["lat"], TROMSO_W14["lon"]), astro.lagna(t + 1e-7, TROMSO_W14["lat"], TROMSO_W14["lon"])
        c.close("Lagna before the flip", l0, before, 0.005)
        c.close("Lagna after the flip", l1, after, 0.005)
        mc_trop = (sw.houses(t)[1] + swe.get_ayanamsa_ut(t)) % 360
        dec = math.degrees(math.asin(math.sin(math.radians(eps)) * math.sin(math.radians(mc_trop))))
        c.close("MC declination at the flip", dec, -(90 - TROMSO_W14["lat"]), 0.001)
    c.eq("Lambda of the window", sw.lagna_signs("D1", U0, U1), [0, 1, 3, 4, 5, 6, 7, 9, 10, 11])
    day = _known(res, s, 1440, TROMSO_W14)
    c.eq("Lagna signs of the sweep", sorted({ut.sign_idx(asc) for _l, asc in day}), [0, 1, 3, 4, 5, 6, 7, 9, 10, 11])
    keys = set(a["indeterminate"])
    absent = ["ashtakavarga.ekadhipatya.%s" % k for k in ("Ju.6", "Ma.10", "Me.5", "Me.8", "Mo.8", "Su.2", "Su.8", "Ve.3")]
    absent += ["ashtakavarga.trikona.%s" % k for k in ("Ma.10", "Me.5", "Su.2", "Ve.3")]
    c.eq("the twelve keys", [k for k in absent if k in keys], [])
    c.eq("ashtakavarga keys = moved", _listed(a, "ashtakavarga."), _moved(day, _av_facts))

    def arudha_facts(lons, asc):
        sg, dg_, L = {P: ut.sign_idx(l) for P, l in lons.items()}, {P: l % 30 for P, l in lons.items()}, ut.sign_idx(asc)
        x = jm.arudha_set(L, sg, dg_)
        lords = {7: x["co_lords"]["scorpio"][0], 10: x["co_lords"]["aquarius"][0]}
        out = {"arudhas.D1.UL": (x["ul"], x["ul_house"]), "arudhas.D1.colord.scorpio": tuple(x["co_lords"]["scorpio"]),
               "arudhas.D1.colord.aquarius": tuple(x["co_lords"]["aquarius"])}
        for n in range(1, 13):
            h = (L + n - 1) % 12
            lord = lords.get(h, dg.LORD[h])
            out["arudhas.D1.A%d" % n] = (x["padas"][n - 1], ((sg[lord] - h) % 12 + sg[lord]) % 12 in (h, (h + 6) % 12))
            out["arudhas.D1.A%d.lord" % n] = lord
        return out
    c.eq("arudhas.D1 keys = moved", _listed(a, "arudhas.D1."), _moved(day, arudha_facts))

    def argala_facts(lons, asc):
        r = pts.compute(lons, asc)["argala"]
        out = {}
        for at in r["byReference"]:
            out["argala.%s" % at["reference"]] = at
            for e in at["entries"]:
                out["argala.%s.%d/%d" % (at["reference"], e["houses"][0], e["houses"][1])] = e
        return out
    c.eq("argala keys = moved", _listed(a, "argala."), _moved(day, argala_facts))
    c.done()


def test_aspect_occupancy_state_keys():
    """UT-7.2 `dignity.aspects.<X>.full` / `.partial` and `vargas.<K>.occupants.<s>` (state walk). Chennai 1980-03-16,
    the Moon Aq -> Pi at 20:04:48 IST: Jupiter's Le loses her full drishti (7th from Aq; from Pi the 6th), Venus's Ar her
    quarter (3rd from Aq), the Sun's Pi receives none from her either way. D1 occupants of Aq (10) and Pi (11) only.
    Quarter grades by house from the graha (display §9.2, BPHS 26.2-5): 3rd/10th 1/4, 5th/9th 1/2, 4th/8th 3/4; the
    7th and the special aspects of Ma, Ju, Sa full; the nodes the 7th only (drishti.nodes default)."""
    c = _vec.Checker("E15 UT-7.2 aspects occupants state walk")
    res, a, s = T.run(T.CHENNAI, "1980-03-16", {}, full=True)
    keys = set(a["indeterminate"])
    c.eq("Ju.full Ve.partial Su.full Su.partial", [("dignity.aspects." + x) in keys for x in
                                                     ("Ju.full", "Ve.partial", "Su.full", "Su.partial")],
         [True, True, False, False])
    special = {"Ma": (4, 8), "Ju": (5, 9), "Sa": (3, 10)}
    grade = {3: 0.25, 10: 0.25, 5: 0.5, 9: 0.5, 4: 0.75, 8: 0.75, 7: 1}

    def facts(lons, asc):
        sg = {P: ut.sign_idx(l) for P, l in lons.items()}
        out = {}
        for X, to in list(sg.items()) + [("As", ut.sign_idx(asc))]:
            full, part = [], []
            for P in ut.PLANET_IDS:
                h = (to - sg[P]) % 12 + 1
                if P == X or h not in grade or (P in ("Ra", "Ke") and h != 7):
                    continue
                g = 1 if h in special.get(P, ()) else grade[h]
                (full if g == 1 else part).append(P if g == 1 else (P, g))
            out["dignity.aspects.%s.full" % X] = full
            out["dignity.aspects.%s.partial" % X] = sorted(part)
        return out
    day = _known(res, s, 288)
    c.eq("aspect keys = moved", _listed(a, "dignity.aspects."), _moved(day, facts))
    c.eq("D1 occupants", _listed(a, "vargas.D1.occupants."), ["vargas.D1.occupants.10", "vargas.D1.occupants.11"])
    for K in ("D1", "D9"):
        def occ(lons, _asc, K=K):
            sg = {P: ut.varga_sign_of(l, K) for P, l in lons.items()}
            return {"vargas.%s.occupants.%d" % (K, x): [P for P in ut.PLANET_IDS if sg[P] == x] for x in range(12)}
        c.eq("%s occupants = moved" % K, _listed(a, "vargas.%s.occupants." % K), _moved(day, occ))
    c.done()


NEW_DELHI = {"lat": 28.6139, "lon": 77.2090, "elevation": 216.0, "tz": "Asia/Kolkata"}


def test_candidate_facts():
    """UT-6.4: a candidate's `indeterminate` and `arcs` over its utWindow. New Delhi 2025-10-08 (pyswisseph, Lahiri;
    seconds after U0 = 00:00 IST): the Moon is in Pi 29°04′52″ at 00:00 and enters Ar at 01:28:12.94; her D9 sign is
    Mīna until then (Pisces watery, from Cancer, part 8), Meṣa to 06:47:53.48, Vṛṣabha to 12:07:08.43, Mithuna to
    17:26:07.55, Karka to 22:45:00.58. Budha's span [00:00, 01:28:12.94): neither `vargas.vargottama.D9.Mo` nor
    `bodies.Mo.sign` (both in the chart's keys); Ketu at Le 22°27′ at both ends. Each candidate's Moon keys equal what
    a sweep of its span sees move."""
    c = _vec.Checker("E15 UT-6.4 candidate facts")
    res, a, s = T.run(NEW_DELHI, "2025-10-08", {}, full=True)
    U0 = res["U0"]
    sky = a["sky"]

    def ist(t):  # whole seconds after 00:00 IST
        return int((t - U0) * 86400)
    vim = [x for x in a["dashaCandidates"] if x["system"] == "vimshottari"]
    c.eq("vimshottari seeds", [x["seedLord"] for x in vim], ["Me", "Ke", "Ve"])
    c.eq("Budha span (s)", (ist(vim[0]["utWindow"]["start"]), ist(vim[0]["utWindow"]["end"])),
         (0, 1 * 3600 + 28 * 60 + 12))
    facts = ut.candidate_facts(a)
    for k in ("vargas.vargottama.D9.Mo", "bodies.Mo.sign"):
        c.eq("chart lists %s" % k, k in a["indeterminate"], True)
        c.eq("Budha lists %s" % k, k in facts[0]["keys"], False)
        c.eq("Ketu lists %s" % k, k in facts[1]["keys"], k == "vargas.vargottama.D9.Mo")
    ke = facts[0]["arcs"]["Ke"]

    def dm(x):
        x %= 30
        return int(x), int(round(x * 60, 9)) % 60
    c.eq("Budha Ke lo hi", (ut.sign_idx(ke["lo"]), dm(ke["lo"]), ut.sign_idx(ke["hi"]), dm(ke["hi"])), (4, (22, 27), 4, (22, 27)))
    for i, x in enumerate(a["dashaCandidates"]):
        a_, b_ = x["utWindow"]["start"], x["utWindow"]["end"]
        # the last point 86 ms before the end: the span's ends are roots within UT-5's 10 ms tolerance
        ts = [a_ + j * (b_ - a_) / 240 for j in range(240)] + [b_ - 1e-6]
        lons = [sky.body(t, "Mo")["lon"] for t in ts]
        moved = {"bodies.Mo.sign": len({ut.sign_idx(l) for l in lons}) > 1,
                 "vargas.vargottama.D9.Mo": len({ut.sign_idx(l) == vg.varga_sign(l, "D9") for l in lons}) > 1,
                 "vargas.D9.Mo.sign": len({vg.varga_sign(l, "D9") for l in lons}) > 1}
        c.eq("%s %s Moon keys = moved" % (x["system"], x["seedLord"]), {k: k in facts[i]["keys"] for k in moved}, moved)
    c.done()


def test_varga_deg_arcs():
    """UT-8 `vargaDegArcs[K][P]` (vargas §1.4 vargaDeg: equal parts d*N - 30p, D30 proportional). Chennai 1980-03-16
    (pyswisseph, Lahiri), hand-worked from the arcs: Saturn Le 29.938 -> 29.859 R, D9 part 8 (9d - 240) 28.73 ... 29.44;
    Jupiter Le 9.203 -> 9.091 R, D30 Saturn's 5-10 of an odd sign ((d - 5)/5 * 30) 24.54 ... 25.22; Mars Le 5.267 ->
    4.999 R, D30 across 5 deg: 29.99 ... 31.60; the Sun Pi 1.752 -> 2.748, D9 part 0 (9d) 15.76 ... 24.73; the Moon D9
    {0, 30}. Every vargaDeg of a 97-point sweep lies in its range (unwrapped by 30 where it wraps)."""
    c = _vec.Checker("E15 UT-8 vargaDegArcs")
    res, a, s = T.run(T.CHENNAI, "1980-03-16", {}, full=False)
    arcs = a["arcs"]

    def r2(x):
        return round(x["lo"], 2), round(x["hi"], 2)
    for K, P, want in (("D9", "Sa", (28.73, 29.44)), ("D30", "Ju", (24.54, 25.22)), ("D30", "Ma", (29.99, 31.60)),
                       ("D9", "Su", (15.76, 24.73)), ("D9", "Mo", (0.0, 30.0))):
        c.eq("%s %s" % (K, P), r2(ut.varga_deg_arc(arcs[P], K)), want)
    c.eq("hand Saturn D9", (round(9 * (arcs["Sa"]["a"] - 120) - 240, 2), round(9 * (arcs["Sa"]["b"] - 120) - 240, 2)),
         (28.73, 29.44))
    sky = a["sky"]
    ts = T._day(res, 96)
    for K in vg.DUMP_VARGAS:
        for P in ut.PLANET_IDS:
            x = ut.varga_deg_arc(arcs[P], K)
            bad = [v for v in (jm.varga_deg(sky.body(t, P)["lon"], K) for t in ts)
                   if not (x["lo"] - 1e-9 <= v <= x["hi"] + 1e-9 or v + 30 <= x["hi"] + 1e-9)]
            c.eq("%s %s sweep in range" % (K, P), bad, [])
    c.done()
