"""Cross-check dump section "dashas-ext" (docs/ARCHITECTURE.md "Extension: dashas-ext").

Yogini (2 levels), Ashtottari (applicability flag + 2 levels when applicable or forced), Chara (2 levels) and
Vimshottari running chains (5 levels, clamped to vimshottari.levels, §2.5) at birth + {10, 33.3, 71.7} dasha years.
Default settings (docs/spec/dashas.md §0.3) except the leaves of a dump_settings.calc patch listed in VARIANTS
(plan E14 "dashas-ext variant"; ARCHITECTURE "dump_settings.calc").  Built only on oracle/py/dashas.py and
oracle/py/chara.py.

Calc-patch leaves implemented = dashas.DUMP_LEAVES (dashas.md §1.2-§1.3, §1.5, §2.6, §3, §4.2-§4.3, §5.1, §5.5, §5.9):
  dasha.dasha.yearLength        every year length of §0.3 (calendarYear needs the case's calendar zone, see
                                dashas.case_calendar_zone; trueSolarSidereal is outside the zero-mismatch gate, §1.2.1)
  dasha.dasha.customYearDays    the `custom` year length
  dasha.dasha.balanceMethod, dasha.dasha.maxAgeYears, dasha.vimshottari.seed, dasha.vimshottari.startStar,
  dasha.yogini.subdivision, dasha.ashtottari.nakshatraScheme, dasha.ashtottari.antardashaStart,
  dasha.chara.variant, dasha.chara.secondCycle, dasha.chara.ketuInSeedReverses,
  dasha.chara.yearLength        `inherit` (DEFAULT) or any year length, Chara only (§1.2.3)
"""

import dashas as d
import chara as ch

# ARCHITECTURE "Extension: dashas-ext": sample offsets in years; instant = jd_ut + offset * 365.256363004
CHAIN_OFFSETS_YEARS = [10.0, 33.3, 71.7]
CHAIN_YEAR_DAYS = 365.256363004
CHAIN_DEPTH = 5

VARIANTS = {"dashas-ext": list(d.DUMP_LEAVES)}


def _ashtottari_forced(case):
    ds = case.get("dump_settings")
    if isinstance(ds, dict):
        v = ds.get("ashtottari_force", False)
        if not isinstance(v, bool):
            raise ValueError("dump_settings.ashtottari_force must be a boolean")
        return v
    return False


def dashas_ext(case):
    jd = case["jd_ut"]
    lat, lon = case.get("lat"), case.get("lon")
    st = d.dump_dasha_settings(case)

    yt = d.nakshatra_dasha("yogini", jd, st, lat, lon, levels=2).expand(2)
    yog = [d._yogini_legacy(p) for p in yt.periods]

    applicable = d.ashtottari_applicable(case)
    forced = _ashtottari_forced(case)
    periods = None
    if applicable or forced:
        at = d.nakshatra_dasha("ashtottari", jd, st, lat, lon, levels=2).expand(2)
        periods = [d._legacy(p) for p in at.periods]

    chara_periods = ch.chara_nodes(ch.chara_dasha(jd, ch.placements(case), st, levels=2).expand(2))

    vt = d.nakshatra_dasha("vimshottari", jd, st, lat, lon)  # levels = vimshottari.levels (chain depth clamp, §2.5)
    chains = []
    for off in CHAIN_OFFSETS_YEARS:
        at_jd = jd + off * CHAIN_YEAR_DAYS
        chain = d.dasha_at(vt, at_jd, CHAIN_DEPTH, "right")["chain"]
        chains.append({"offset_years": off, "at_jd": at_jd,
                       "chain": [{"lord": p["key"], "start_jd": p["start_jd"], "end_jd": p["end_jd"]} for p in chain]})

    return {
        "yogini": yog,
        "ashtottari": {"applicable": applicable, "forced": forced, "periods": periods},
        "chara": chara_periods,
        "vimshottari_chains": chains,
    }
