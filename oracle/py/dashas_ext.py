"""Cross-check dump section "dashas-ext" (docs/ARCHITECTURE.md "Extension: dashas-ext").

Yogini (2 levels), Ashtottari (applicability flag + 2 levels when applicable or forced), Chara (knrao, 2 levels)
and Vimshottari 5-level running chains at birth + {10, 33.3, 71.7} dasha years.  Default settings throughout
(docs/spec/dashas.md §0.3).  Built only on oracle/py/dashas.py and oracle/py/chara.py.
"""

import dashas as d
import chara as ch

# ARCHITECTURE "Extension: dashas-ext": sample offsets in years; instant = jd_ut + offset * 365.256363004
CHAIN_OFFSETS_YEARS = [10.0, 33.3, 71.7]
CHAIN_YEAR_DAYS = 365.256363004
CHAIN_DEPTH = 5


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
    lam = d.moon_longitude(jd)

    yog = d.yogini_tree(jd, lam, levels=2)

    applicable = d.ashtottari_applicable(case)
    forced = _ashtottari_forced(case)
    periods = d.ashtottari_tree(jd, lam, levels=2) if (applicable or forced) else None

    chara_periods = ch.chara_tree(jd, ch.placements(case), levels=2)

    chains = []
    for off in CHAIN_OFFSETS_YEARS:
        at = jd + off * CHAIN_YEAR_DAYS
        chains.append({"offset_years": off, "at_jd": at,
                       "chain": d.vimshottari_running_at(jd, lam, at, CHAIN_DEPTH)})

    return {
        "yogini": yog,
        "ashtottari": {"applicable": applicable, "forced": forced, "periods": periods},
        "chara": chara_periods,
        "vimshottari_chains": chains,
    }
