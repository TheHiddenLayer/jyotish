# Architecture

## Layers

```
src/engine/      pure TypeScript calculation engine (Node-only: uses sweph). No Electron, no DOM.
src/shared/      types shared by main, preload, renderer (types + pure helpers only, no sweph)
src/main/        Electron main process: owns engine, IPC handlers, chart file storage, place search
src/preload/     contextBridge exposing a typed `window.jyotish` API (invoke-only)
src/renderer/    React UI (no Node access). Imports only from @shared and its own files.
test/            vitest suites (engine unit/rule tests, integration)
oracle/          independent Python implementation (written from docs/spec only) + cross-check harness
docs/spec/       authoritative rule specs with citations
```

## Engine module ownership (one owner per file during parallel build)

| File | Contents | Depends on |
|---|---|---|
| `src/shared/types.ts` | `ChartInput`, `CalcSettings`, `ChartResult` and every sub-result type | — |
| `src/shared/constants.ts` | planets, signs, nakshatras (names IAST/Devanagari/English), lords, Vimshottari order | — |
| `src/engine/settings.ts` | `DEFAULT_SETTINGS`, settings validation | shared |
| `src/engine/time.ts` | local civil time -> UT (IANA via luxon, LMT, manual offset), ambiguity/gap detection, JD helpers | luxon |
| `src/engine/ephemeris.ts` | sweph init + wrapper: sidereal positions, ayanamsa, ascendant/houses, rise/set, root finding helpers | sweph |
| `src/engine/math.ts` | angle normalisation, sign/nakshatra indexing with exact boundary rules, root finding | — |
| `src/engine/vargas.ts` | all divisional charts | math |
| `src/engine/dignity.ts` | relationships, dignities, graha drishti, combustion, graha yuddha, avasthas | math, constants |
| `src/engine/jaimini.ts` | chara karakas, arudhas, rasi drishti, special lagnas, upagrahas | ephemeris, math |
| `src/engine/dasha/*.ts` | vimshottari, yogini, ashtottari, chara | math |
| `src/engine/panchanga.ts` | tithi, nakshatra, yoga, karana, vara, masa, samvatsara, kalams, hora, transitions | ephemeris |
| `src/engine/ashtakavarga.ts` | BAV, SAV, prastara, shodhana, pinda | math |
| `src/engine/shadbala.ts` | shadbala, bhava bala, ishta/kashta | vargas, dignity, ephemeris |
| `src/engine/chart.ts` | `computeChart(input, settings): ChartResult` composing all modules | all |
| `src/engine/dump.ts` | `canonicalDump(result)` -> cross-check JSON (format below) | chart |

## Cross-check canonical dump (shared contract between TS engine and Python oracle)

Input case (JSON): `{ "id": str, "jd_ut": float, "lat": float, "lon": float, "alt": float, "tz_offset_hours": float,
"delta_t": float }` (time zone already resolved — the oracle does not do tz lookup; tz is tested separately).

- `delta_t`: ΔT in **days** at `jd_ut` from the app's SE build (sweph 2.10.04), = `sweDeltaTSeconds(jd_ut)/86400`.
  `oracle/gen_cases.py` gets it by running `node scripts/deltat.mjs`. It locates the edge-case boundaries with
  the same ΔT, so the ±1 ms edge offsets stay on the intended side.
- Both runners fix SE's ΔT to `delta_t` for the whole case with `swe_set_delta_t_userdef`, and restore
  `SE_DELTAT_AUTOMATIC` afterwards. The TS side uses `withUserDeltaT` in `test/integration/dump-runner.ts`;
  `oracle/dump.py` does the same. This is a **cross-check-only** step and the app path never calls it.
  - Why: pyswisseph 2.10.03 and sweph 2.10.04 have different ΔT tables, which moves the Moon by up to 1.5e-4°.
    That is library-version noise, not rule logic. With the same ΔT, both SE builds return bit-identical
    `calc_ut`, `houses_ex`, `get_ayanamsa_ex_ut` and `rise_trans` results for identical arguments.
  - All quantities of a case, including sunrises and end times days away, use the case's constant ΔT. The physical
    error is the ΔT drift over that span, < 0.1 s over 30 days. Measured against the app's own ΔT model: birth-instant
    quantities are bit-identical; others differ by ≤ 2.2e-8° / 6e-8 d.
  - A case file without `delta_t` is rejected by both runners. `oracle/dump.py` writes `{id, error}` for that
    case, and `scripts/dump-ts.mjs` fails.
- Sunrise, sunset and next sunrise follow the canonical search of astro-core §6.2 Review log change 7, in both
  implementations (`src/engine/ephemeris.ts` and `oracle/py/sunwin.py`). Every SE sunrise search starts at
  `A(n) = (n − 0.75) − lon/360` (18:00 LMT before day n), so a sunrise does not depend on the query instant.
  With the same ΔT, the two sides get identical sunrise instants. This removes the ~0.01–0.17 s `rise_trans`
  start noise that otherwise moves Gulika/Mandi and the special lagnas by up to 1e-3°.

Pipeline: `python -I oracle/gen_cases.py N cases.json --seed S` → `node scripts/dump-ts.mjs cases.json ts.json` and
`python -I oracle/dump.py cases.json py.json` → `python -I oracle/compare.py py.json ts.json [--stats]`.

Output (JSON object, all longitudes sidereal degrees [0,360), default settings):
```
ayanamsa: float
bodies: { Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke: { lon, lat, speed, retro: bool } }, As: { lon }
vargas: { "D1"|"D2"|...: { Su..Ke, As: sign_index 0..11 } }
nakshatra: { Su..Ke, As: { index 0..26, pada 1..4 } }
vimshottari: [ { lord, start_jd, end_jd, sub: [ { lord, start_jd, end_jd } ] } ]   (2 levels in dump; 5 levels tested separately)
panchanga: { sunrise_jd, sunset_jd, next_sunrise_jd, vara 0..6, tithi 1..30, tithi_end_jd, nakshatra 0..26, nakshatra_end_jd, yoga 0..26, yoga_end_jd, karana 0..59, karana_end_jd }
ashtakavarga: { bav: { Su..Sa: [12 ints] }, sav: [12 ints] }
shadbala: { Su..Sa: { sthana, dig, kala, cheshta, naisargika, drik, total_rupas } }
karakas: { AK, AmK, BK, MK, PiK, GK, DK }   (planet codes)
arudhas: { A1..A12: sign_index }
special_lagnas: { hora, ghati, bhava: lon }
upagrahas: { gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu: lon }
```
Tolerances (contract, enforced by `oracle/compare.py`): longitudes, ayanamsa, body latitude and speed 1e-6°
(implementations sharing SE and ΔT); JD times 1e-5 day (~1 s); shadbala 0.01 virupa (`total_rupas` 0.01/60 rupa);
any other float 1e-9; integers, booleans, strings and nulls exact. With ΔT and sunrise searches aligned, every SE-derived quantity is
expected to agree far inside these bounds. The 500-case run (seed 7, 2026-12-06) had max |diff| 0 for bodies, sunrises,
end times and dashas, and ≤ 1.2e-13 elsewhere. So any diff above tolerance is a rule-logic difference. Do not
loosen a tolerance to absorb one.

## Extension: dashas-ext

Optional top-level key `"dashas-ext"` of each case object in the canonical dump (same case input, same ΔT
fixing). It cross-checks the dasha systems that the base dump omits. Rules: `docs/spec/dashas.md` (cited as DS §x).
Python side: `oracle/py/dashas_ext.py` (Yogini, Ashtottari and Vimshottari from `oracle/py/dashas.py`, Chara from
`oracle/py/chara.py`). `oracle/dump.py` writes `null` for the key if the section raises.

### Inputs and settings

- `λ_MO` = sidereal Moon longitude at `jd_ut` (bit-identical to `bodies.Mo.lon`). Lagna = `bodies.As.lon`. Rahu =
  `bodies.Ra.lon` (mean node), Ketu = `norm(Ra + 180)`. Signs are `floor(norm(λ)/30)`, so 0 = Aries … 11 = Pisces.
- Every setting is the DS §0.3 default: `yearLength = sidereal`, so `yd = 365.256363004`. Also
  `balanceMethod = longitude`, `maxAgeYears = 120`, `yogini.subdivision = proportional`,
  `ashtottari.nakshatraScheme = arc27`, `ashtottari.antardashaStart = dashaLord`,
  `ashtottari.applicability = rahuFromLagnaLord`, `chara.variant = knrao`, `chara.secondCycle = twelveMinusFirst`
  and `chara.ketuInSeedReverses = false`.
- Per-case dump setting (optional input field): `"dump_settings": { "ashtottari_force": bool }`. If it is absent,
  the value is `false`. A non-boolean value is an error for the section.
- Stop rule (DS §1.5, Review log C1): the MD list stops after the first MD whose end offset in years from
  birth reaches 120 (`end_y >= 120`). `end_y` is the running sum `start_y + years`, with
  `start_y = −(elapsed × years[first])` for the nakshatra dashas and `0` for Chara. The stop test is never made
  on the float JD running sum. In Chara, cycle 2 ends at exactly age 120 for most charts, and the JD sum
  there lands a few ulp below `jd_ut + 120 * yd`.

### Output shape

```
"dashas-ext": {
  "yogini":     [ { yogini, lord, start_jd, end_jd, sub: [ 8 × { yogini, lord, start_jd, end_jd } ] } ],
  "ashtottari": { applicable: bool, forced: bool,
                  periods: null | [ { lord, start_jd, end_jd, sub: [ 8 × { lord, start_jd, end_jd } ] } ] },
  "chara":      [ { sign, cycle, years, start_jd, end_jd, sub: [ 12 × { sign, start_jd, end_jd } ] } ],
  "vimshottari_chains": [ 3 × { offset_years, at_jd, chain: [ 5 × { lord, start_jd, end_jd } ] } ]
}
```
- Every `*_jd` is a JD in UT (float days). Planet codes are `Su Mo Ma Me Ju Ve Sa Ra Ke`. `sign`, `cycle` and
  `years` are JSON integers. Yogini names are exactly `Mangala Pingala Dhanya Bhramari Bhadrika Ulka Siddha Sankata`.
- Every list is in chronological order. For every node, `sub[0].start_jd == start_jd` and
  `sub[last].end_jd == end_jd` exactly, and each sibling's `start_jd` is the previous sibling's `end_jd`.
- All intervals are half-open `[start_jd, end_jd)`. `beforeBirth` and `zeroLength` flags are not emitted. Both can
  be derived from the fields above.

**Common MD list (Yogini, Ashtottari, Vimshottari):** DS §1.4-§1.5, §2.2.
- Compute `(nak, frac)` multiply-first (DS §0.2), then `elapsed`.
- The first MD starts at `t0 = jd_ut − ((elapsed × years[first]) × yd)`, evaluated left to right. It may lie
  before birth.
- `end = start + years[lord] * yd`. The next MD starts at the previous `end`, which is a running float sum.
- Stop after the first MD with `end_y >= 120` (stop rule above; `end_y = start_y + Σ years`).

**Proportional children (Yogini, Ashtottari, Vimshottari):** DS §1.1.
- Child `i` starts at `parentStart + D * cum_i / total`, where `D = parentEnd − parentStart`.
- `cum_i` is the integer sum of the years of children `0..i−1`, and `total` is 36, 108 or 120.
- The last child ends at exactly `parentEnd`.

**`yogini`:** DS §3.
- First yogini = `YOGINI[r−1]` with `r = (nak + 1 + 3) mod 8` (0 → 8).
- The MDs cycle in the order Mangala … Sankata, with years 1 … 8.
- `lord` is the yogini's planet: Mangala Mo, Pingala Su, Dhanya Ju, Bhramari Ma, Bhadrika Me, Ulka Sa, Siddha Ve,
  Sankata Ra.
- ADs are proportional with total 36 and start from the MD's own yogini.
- The list length varies with the chart (26-30 MDs were seen in a 60-case run). It is compared exactly.

**`ashtottari`:** DS §4.
- `applicable` uses the DS §4.4 `rahuFromLagnaLord` rule: `sign(Ra) ≠ sign(As)` AND
  `((sign(Ra) − sign(LL)) mod 12) + 1 ∈ {1,4,5,7,9,10}`. LL is the single Parashari lord of the Lagna sign
  (Sc → Ma, Aq → Sa).
- `forced` echoes `dump_settings.ashtottari_force`.
- `periods` is non-null iff `applicable || forced`.
- MD seed: `(L, k, c) = ASH_GROUP[nak]` (DS §4.2 table) and `elapsed = (k + frac) / c`. The order is
  `Su Mo Ma Me Sa Ju Ra Ve`, with years `6 15 8 17 10 19 12 21`.
- ADs are proportional with total 108 and start from the MD lord.

**`chara`** (`knrao`): DS §5.
- MD sequence:
  - It starts from `asc = sign(As)`.
  - It runs forward iff `(asc + 8) mod 12 ∈ {0,1,2,6,7,8}`. Otherwise it runs backward.
  - Cycle-1 MD `i` (i = 0..11) is sign `(asc ± i) mod 12`.
- `years`:
  - Cycle 1 uses the DS §5.3 `knrao` rule: count − 1, or 12 for own sign or both co-lords in the sign. There is
    no exaltation adjustment.
  - Co-lords: the number of other grahas Su..Ke in the lord's sign (excluding itself) decides, then the higher
    plain degree-in-sign, and on a final tie Ma or Sa wins.
  - Cycle 2 uses `max(0, 12 − years₁)`.
- Generation:
  - The first MD starts at exactly `jd_ut`. There is no balance.
  - Each MD ends at `end = start + years * yd`, and the next MD starts at that end (running sum).
  - All 12 cycle-1 MDs are always emitted.
  - Cycle-2 MDs (`cycle: 2`, same sign sequence) are emitted only if `Σ years₁ < 120` (integer). They stop
    after the first MD whose integer years-from-birth total is `>= 120`. Both tests are on years, never on JD.
  - A 0-year MD is emitted with `start_jd == end_jd` and still has 12 (zero-length) ADs.
- ADs:
  - The AD signs are `adOrder(P)` (DS §5.6): `(P ± i) mod 12` for i = 1..12. The direction is forward iff
    `(P + 8) mod 12` is odd-footed, so the MD sign itself is last.
  - Boundaries are `start + D * i / 12`, and the last AD ends at exactly `end`.

**`vimshottari_chains`:** DS §2.5.
- There are 3 entries, in this order: `offset_years` = `10`, `33.3`, `71.7`.
- `at_jd = jd_ut + offset_years * 365.256363004`. This is one float64 multiply, then one add.
- `chain[0..4]` are the MD, AD, PD, SD and PR periods (levels 1-5) with `start_jd <= at_jd < end_jd`.
- The chain is built from the same MD list as the top-level `vimshottari`, so `chain[0]` and `chain[1]` equal
  entries of that list. Each level's children use DS §1.1 with total 120, starting from the parent's own lord.

### Tolerances (`oracle/compare.py`, generic recursive comparison)

- Any key ending in `_jd`, including `at_jd`: 1e-5 day.
- `offset_years`: 1e-9 (generic float).
- Everything else is exact: `yogini`/`lord` strings, `sign`/`cycle`/`years` integers, `applicable`/`forced`
  booleans, `periods: null`, and every list length (number of MDs and children).
- Both sides perform the same float64 operations on the same `λ_MO` bits. So agreement is expected to be
  bit-exact. If the two sides' Moon differs by 1e-9°, boundaries move by up to about 5.5e-7 d (DS §1.3: 0.1522 d per
  arcsecond for a 20-year first lord).
- A mismatch in a list length, string or integer is a rule-logic difference.

## Extension: strength-ext

Optional top-level key `"strength-ext"` of each case object in the canonical dump (same case input, same ΔT fixing,
DEFAULT settings everywhere). It cross-checks the strength / varga / Jaimini quantities that the base dump omits.
Rules: `docs/spec/strength.md` (S §x), `docs/spec/vargas.md` (V §x), `docs/spec/jaimini-misc.md` (JM §x),
`docs/spec/astro-core.md` (AC §x). Python side: `oracle/py/strength_ext.py` (built on `strength.py`, `vargas.py`,
`dignity_jaimini.py`, `astro.py`); tests `oracle/tests/test_strength_ext.py`. `oracle/dump.py` writes `null` for the
whole key if the section raises.

### Inputs and conventions

- `λ_X` for X ∈ `Su Mo Ma Me Ju Ve Sa Ra Ke` and `λ_As` are bit-identical to `bodies.*.lon` / `bodies.As.lon`
  (sidereal Lahiri, mean node, Ketu = `norm(Ra + 180)`). Sign `s = floor(norm(λ)/30)`, 0 = Aries … 11 = Pisces;
  `(s, d)` = V §1.2 `splitLongitude`. Odd sign ⇔ `s % 2 == 0`. All angles in degrees, strengths in virupas.
- `norm360(x) = x − 360·floor(x/360)`, then 360 → 0 (S §0); `fold(x)`: `x = norm360(x)`, `x > 180 ? 360 − x : x`.
- Shadbala inputs and every shadbala component are exactly those of the base `shadbala` key (S §B12 defaults:
  Porphyry `swe_houses_ex(jd_ut, lat, lon, 'O', SEFLG_SIDEREAL)` for Asc = `ascmc[0]`, MC = `ascmc[1]`; nature of
  S §B0.3 with Mercury majority rule, nodes counted, tie → nearest co-tenant).
- Sunrise / sunset / next sunrise: the canonical AC §6.2 search (Review log 7), `hinduGeometric`, exactly as for the
  base `shadbala` (Tribhaga) and `special_lagnas`. "No sunrise" (polar) = `sunriseBefore` NONE, or no sunset /
  next sunrise after it.
- Object key order is not significant (compare.py matches keys); list order is. Codes `Su..Ke`, `As` as everywhere.

### Output shape

```
"strength-ext": {
  "vimshopaka":  { "shadvarga"|"saptavarga"|"dasavarga"|"shodasavarga": { Su..Sa: float } },
  "bhava_bala":  null | { "birth_period": "day"|"night"|"twilight",
                          "houses": [ 12 × { madhya: lon, sign: 0..11, lord: code, dig_class: str,
                                             adhipati, dig, drishti, occupation, day_night, total: float } ] },
  "ishta_kashta": { Su..Sa: { ishta: float, kashta: float } },
  "ashtakavarga_reduced": { "trikona":     { Su..Sa: [12 ints] },
                            "ekadhipatya": { Su..Sa: [12 ints] },
                            "pinda":       { Su..Sa: { rasi: int, graha: int, shodhya: int } } },
  "vargas_all":  { D1 D2 D3 D4 D5 D6 D7 D8 D9 D10 D11 D12 D16 D20 D24 D27 D30 D40 D45 D60 D81 D108 D144 D150:
                   { Su..Ke, As: sign 0..11 } },
  "avasthas":    { "baladi":    { Su..Ke: "BALA"|"KUMARA"|"YUVA"|"VRIDDHA"|"MRITA" },
                   "jagradadi": { Su..Ke: "JAGRAT"|"SWAPNA"|"SUSHUPTI"|null } },
  "tara":        { Su..Ke: 1..9 },
  "drishti_virupas": { Su..Sa (aspecting): { Su Mo Ma Me Ju Ve Sa Ra Ke As (aspected): float } },
  "rasi_drishti": { "signs": [12 × [12 × bool]],  "bodies": { Su..Ke, As: { Su..Ke, As: bool } } },
  "special_lagnas": { varnada: 0..11 | null, sree: lon, pranapada: lon | null },
  "upapada": 0..11,
  "karakas": { "eight":               { AK, AmK, BK, MK, PiK, PK, GK, DK },
               "sevenNoPitri":        { AK, AmK, BK, MK, PK, GK, DK },
               "sevenMatruPutraSame": { AK, AmK, BK, "MK/PK", PiK, GK, DK } }
}
```
Index conventions: every sign is a 0-based index (0 = Aries). `bhava_bala.houses[i]` is bhava `i + 1` (house 1 =
index 0). Array rows of `trikona` / `ekadhipatya` are indexed by sign (0 = Aries). `rasi_drishti.signs[a][b]` is
"sign a aspects sign b". `tara` is the 1-based tara number (1 = Janma … 9 = Parama Mitra).

**`vimshopaka`** (V §7, `saptavargaWeights = santhanamTable`, `dignityMode = ownOrRelationship`,
`includeNodes = false`, no hora special rule).
- Weights (V §7.1): shadvarga D1 6, D2 2, D3 4, D9 5, D12 2, D30 1; saptavarga D1 5, D2 2, D3 3, D7 1, D9 2.5,
  D12 4.5, D30 2; dasavarga D1 3, D60 5, and D2 D3 D7 D9 D10 D12 D16 D30 1.5 each; shodasavarga D1 3.5, D2 1,
  D3 1, D9 3, D16 2, D30 1, D60 4, and D4 D7 D10 D12 D20 D24 D27 D40 D45 0.5 each.
- For planet P and varga v: `vs` = the `vargas_all[v][P]` sign, `L` = single Parashari lord of `vs` (Sc → Ma,
  Aq → Sa). vishwa = 20 if `L == P`; else by the JM §3.3 panchadha relation P → L, with the temporary part from the
  **D1** signs of P and L (the same for every varga): great friend 18, friend 15, neutral 10, enemy 7, great enemy 5.
- `value = Σ_v weight[v] · vishwa / 20`. Range [5, 20].

**`bhava_bala`** (S §B9; `bhavaSystem = sripati`, `twilightSigns = dual`, `twilightMinutes = 24`). `null` iff no
sunrise (polar), the same condition under which the base `shadbala` is `null`.
- `madhya` of bhava h (1..12) = `norm360(cusps[h])` of `swe_houses_ex(jd_ut, lat, lon, 'O', SEFLG_SIDEREAL)`.
- Bhava span: `start_h = norm360(m_{h−1} + norm360(m_h − m_{h−1}) / 2)` (h−1 of bhava 1 is bhava 12). Bhava h is
  the forward arc `[start_h, start_{h+1})`: λ is inside iff `norm360(λ − start_h) < norm360(start_{h+1} − start_h)`.
- `sign` = sign of `madhya`; `lord` = its single Parashari lord; `adhipati` = the S §B7 total (virupas) of `lord`,
  i.e. the base dump's `shadbala[lord].total_rupas × 60` before any rounding.
- `dig_class` and reference point (S §B9.3), from `(s, d)` of `madhya`: `"nara"` for Ge, Vi, Li, Aq and Sg d < 15 →
  ref Asc + 180; `"chatushpada"` for Ar, Ta, Le, Cp d < 15, Sg d ≥ 15 → ref MC + 180; `"keeta"` for Cn, Sc → ref
  Asc; `"jalachara"` for Cp d ≥ 15, Pi → ref MC. `dig = fold(madhya − ref) / 3`. Asc/MC are `ascmc[0]`/`ascmc[1]`
  of the same Porphyry call.
- `drishti = Σ_{Y ∈ Su..Sa} nature(Y) · w(Y) · D(norm360(madhya − λ_Y), Y)`, `w = 1` for Ju and Me, `0.25`
  otherwise, `nature` = ±1 of S §B0.3, `D` = the `drishti_virupas` function below.
- `occupation` = +60 for each of Ju, Me inside the bhava span, −60 for each of Sa, Ma, Su inside it (Mo, Ve, Ra,
  Ke ignored). Emitted as a float.
- `birth_period`: with `sr` = sunrise before birth, `ss` = the first sunset after `sr`, `nsr` = the next sunrise
  after `sr`, `m = min(|jd−sr|, |jd−ss|, |nsr−jd|) · 1440`: `"twilight"` iff `m ≤ 24`; else `"day"` iff
  `sr ≤ jd < ss`; else `"night"`.
- `day_night` = 15 if (day and sign ∈ {Ge, Le, Vi, Li, Sc, Aq}) or (night and sign ∈ {Ar, Ta, Cn, Sg, Cp}) or
  (twilight and sign ∈ {Ge, Vi, Sg, Pi}); else 0. Twilight replaces the day/night test (S §B12.2 V2).
- `total = adhipati + dig + drishti + occupation + day_night`.

**`ishta_kashta`** (S §B8, `method = geometric`). Always present (needs no sunrise). `U` = Uchcha bala (S §B1.1).
`C` = Cheshta bala (S §B4, cheshta kendra / 3) for Ma..Sa; for Su the single Ayana bala (S §B3.5 `ramanTable24`);
for Mo the single Paksha bala by nature (S §B3.2, `60 − x` when the Moon is waning). `ishta = sqrt(max(0, U·C))`,
`kashta = sqrt(max(0, (60 − U)·(60 − C)))`.

**`ashtakavarga_reduced`** (S §A4–A6, defaults). Always present. Input = the S §A3 BAV rows of the D1 signs of
Su..Sa and the Lagna (equal to the base `ashtakavarga.bav` whenever that is non-null).
- `trikona`: S §A4 (`twoZerosRule = noChange`).
- `ekadhipatya`: S §A5 applied to the trikona row; occupied signs = signs of Su..Sa, Ra, Ke and the Lagna
  (`planetsLagnaNodes`); `emptyGreaterRule = makeEqual`, `equalOneOccupied = emptyToZero`; Cn and Le untouched.
- `pinda`: `rasi = Σ_s ekadhipatya[s] · [7,10,8,4,10,5,7,8,9,5,11,12][s]`; `graha = Σ_{P∈Su..Sa}
  ekadhipatya[sign(P)] · {Su 5, Mo 5, Ma 8, Me 5, Ju 10, Ve 7, Sa 5}[P]`; `shodhya = rasi + graha`.

**`vargas_all`**: V §9 default methods (D2 parashara Le/Cn, D3 parashara, D60 `countFrom = sign`, D108
`d9ThenD12`, D144 `d12ThenD12`, D150 `ownSignForward`), `p = floor((d·N)/30)` clamped (V §1.3). The 20 keys shared
with the base `vargas` must equal it.

**`avasthas`** (JM §11).
- `baladi`: `k = min(4, floor(d/6))`; odd sign → `[BALA, KUMARA, YUVA, VRIDDHA, MRITA][k]`, even sign → index
  `4 − k`. All nine grahas (nodes: JM [IMPL]).
- `jagradadi`: label = JM §2.4 dignity (`exaltationScope = bphsSplit`, `nodeScheme = bphs47`,
  `relationshipMode = panchadha` with the D1 signs of all nine grahas). `"JAGRAT"` if EXALTED, MOOLATRIKONA or OWN,
  or the sign is the planet's exaltation sign (sign level); `"SWAPNA"` if GREAT_FRIEND, FRIEND, NEUTRAL;
  `"SUSHUPTI"` if ENEMY, GREAT_ENEMY, DEBILITATED; `null` if NONE (only nodes outside their dignity signs).

**`tara`** (JM §10.2): `j` = Moon's nakshatra index, `t` = the body's, both `floor(norm(λ)·108/360) div 4`
(multiply first, JM §0.2). `c = ((t − j) mod 27) + 1`, `tara = ((c − 1) mod 9) + 1`. `tara.Mo` is always 1.

**`drishti_virupas`** (S §B0.4, `specialModel = bphsAdditive`): `a = norm360(λ_X − λ_Y)` (X aspected, Y aspecting),
bands lower-inclusive / upper-exclusive: [0,30) 0; [30,60) (a−30)/2; [60,90) (a−60)+15; [90,120) (120−a)/2+30;
[120,150) 150−a; [150,180) 2(a−150); [180,300) (300−a)/2; [300,360) 0. Then Ma +15 on [90,120) ∪ [210,240),
Ju +30 on [120,150) ∪ [240,270), Sa +45 on [60,90) ∪ [270,300). Diagonal (X = Y) is 0. Ra/Ke never aspect.

**`rasi_drishti`** (JM §5): `signs[a][b]` = `b ∈ rasiAspects(a)` (movable → fixed except a+1; fixed → movable except
a−1; dual → other duals). `bodies[A][B] = signs[sign(A)][sign(B)]` (so a body never aspects its own sign).

**`special_lagnas`** (JM §8.4–8.6, `ghatiUnit = civil24min`, `varnada.addSubBy = signParity`,
`varnada.finalCountBy = lagnaParity`, `pranapada.sunAt = birth`).
- `sree = norm(λ_As + 360·f)`, `x = λ_Mo·27/360`, `f = x − floor(x)`. Always present.
- With `sr` = sunrise before birth: `S0` = sidereal Sun at `sr`, `Δmin = (jd_ut − sr)·1440`,
  `HL = norm(S0 + 12·(Δmin/24))` (same HL as base `special_lagnas.hora`).
- `varnada`: `cnt(s) = isOdd(s) ? s+1 : 12−s`; `a = cnt(sign(As))`, `b = cnt(sign(HL))`; `r = a + b` if sign(As)
  and sign(HL) have the same parity, else `|a − b|`; `r = r mod 12`, 0 → 12; result `r − 1` if sign(As) is odd,
  else `(12 − r) mod 12`.
- `pranapada = norm(λ_Su + 2·(Δmin·2.5) + {movable 0, fixed 240, dual 120}[sign(λ_Su) mod 3])` with `λ_Su` at birth.
- `varnada` and `pranapada` are `null` iff no sunrise (the same condition that makes base `special_lagnas.hora`
  null).

**`upapada`**: JM §7 `upapadaHouse = twelfth` with `exceptions = bphs`, `coLord = pvrStrength` = base
`arudhas.A12`.

**`karakas`** (JM §6.1, `tiePrecision = full`, Rahu advancement `30 − d`, Ketu never participates; Rahu takes part
only in `eight`). Value = the planet code; a tie group is its codes joined by `/` in the order
`Su Mo Ma Me Ju Ve Sa Ra` (e.g. `"Su/Mo"`), and the following `|G| − 1` names are `null` (vacant).

### Tolerances (`oracle/compare.py`, `_strength_ext_tolerance`)

| Leaves | Tolerance |
|---|---|
| `bhava_bala.houses[*].madhya`, `special_lagnas.sree`, `special_lagnas.pranapada` | 1e-6°, circular |
| other `bhava_bala` floats (`adhipati dig drishti occupation day_night total`), `ishta_kashta.*` | 0.01 virupa (as base `shadbala`) |
| `drishti_virupas.*.*` | 1e-6 virupa |
| `vimshopaka.*.*` | 1e-9 (generic float; values are sums of multiples of 0.025) |
| every integer, string, boolean, `null`, list length | exact |

- All discrete outputs (signs, classes, labels, tara, karakas, `birth_period`, occupation and day/night points,
  BAV reductions) are functions of bit-identical SE inputs (positions, Porphyry cusps, sunrises) through the
  expressions above, so any mismatch is a rule-logic difference. Implement the expressions in the stated order
  (`norm360`, multiply-first nakshatra, `floor((d·N)/30)`), otherwise last-ulp differences at band edges become
  false mismatches.
- `adhipati` inherits the base shadbala tolerance (it *is* a shadbala total); `pranapada` moves 7200°/day, so it
  relies on the identical sunrise instant (AC §6.2 Review log 7), like `special_lagnas.ghati`.

## Extension: panchanga-ext

Optional top-level key `"panchanga-ext"` of each case object in the canonical dump (same case input, same ΔT
fixing). It cross-checks the **day panchanga of the civil date of birth at the place**: masa, years and samvatsaras,
ayana, ritu, paksha, the solar month and its sankranti, Rahu kalam / Yamaganda / Gulika kalam, Abhijit, the 24
horas and the choghadiya. Rules: `docs/spec/panchanga.md` (cited as PS §x) and `docs/spec/astro-core.md` (AC §x).
Python side: `oracle/py/panchanga_ext.py` (root finder, element functions and canonical sunrises from
`oracle/py/panchanga.py` and `oracle/py/sunwin.py`). Vectors: `oracle/tests/test_panchanga_ext.py`.
`oracle/dump.py` writes `null` for the key if the section raises.

### Day, sunrise and settings

- **Civil date.** `jdn = floor(jd_ut + tz_offset_hours / 24 + 0.5)`. Evaluate `tz_offset_hours / 24` first, add it
  to `jd_ut`, then add `0.5`. `(Y, M, D)` is the proleptic Gregorian date of `jdn`. A birth between local midnight
  and sunrise still uses its own civil date. This differs from the base `panchanga` key, which uses the Hindu day
  that contains `jd_ut`.
- **Day boundaries** (PS §7, AC §6.2 Review log 7, the same canonical searches as the base dump):
  `sr0 = sunriseOnCivilDate(Y, M, D)`, `ss0 = nextSet(sr0)`, `sr1 = nextSunriseAfter(sr0)`. All use
  `hinduGeometric`, P = 1013.25 hPa, T = 15 °C and altitude 0.
- **Evaluation instant.** Every day-level value (paksha, masa, years, ayana, ritu, solar month) is evaluated at the
  instant `sr0` (PS §12.4, §13.1, §14.2).
- **Settings.** Every setting is the PS §2.1 default: `masa.display = both`, `year.startsAtAdhikaChaitra = true`,
  `samvatsara.north = jovianAtMeshaSankranti`, `ritu.system = lunar`, `ayana.system = sidereal`,
  `hora.system = unequal`, `abhijit.wednesday = none`, `choghadiya.enabled = true`, ayanamsa `LAHIRI`.
- **Longitudes.** `λS` and `λM` are sidereal (PS Conventions). `E = norm(λM − λS)`.
- **Root finder.** This is PS §9.1 `transitionAfter` / `transitionBefore`, with STEP 0.25 d for `E` and 2 d for
  `λS`. Refinement continues to an interval of ≤ 0.01 s, and the solver returns `b`.
- **Polar.** `polar = true` iff `sr0`, `ss0` or `sr1` is NONE, or `sr0 < ss0 < sr1` does not hold. In that case
  `date`, `polar`, `sunrise_jd`, `sunset_jd` and `next_sunrise_jd` are emitted (each `*_jd` is a value or `null`),
  and every other key is `null`. This includes masa and years, because their day-level instant `sr0` is undefined.

### Output shape (keys emitted in this order)

```
"panchanga-ext": {
  "date": "YYYY-MM-DD", "polar": bool,
  "sunrise_jd", "sunset_jd", "next_sunrise_jd",
  "vara": 0..6,
  "paksha": 0 | 1,
  "masa": { "amanta": 0..11, "amanta_adhika": bool, "kshaya_follows": bool,
            "purnimanta": 0..11, "purnimanta_adhika": bool, "amanta_start_jd", "amanta_end_jd" },
  "year": { "year_start_jd", "shaka", "vikram", "vikram_kartikadi", "kali",
            "samvatsara_south": 0..59, "samvatsara_north": 0..59, "samvatsara_kartikadi": 0..59,
            "jovian_running": 0..59 },
  "ayana": 0 | 1,
  "ritu": 0..5,
  "solar_month": { "sun_sign": 0..11, "sankranti_jd", "next_sankranti_jd", "sankranti_today_jd": float | null },
  "rahu_kalam": { "start_jd", "end_jd" }, "yamaganda": { ... }, "gulika_kalam": { ... },
  "abhijit": { "start_jd", "end_jd" } | null,
  "horas": [ 24 × { "lord", "start_jd", "end_jd" } ],
  "choghadiya": { "day": [ 8 × { "lord", "start_jd", "end_jd" } ], "night": [ 8 × { "lord", "start_jd", "end_jd" } ] }
}
```

**Units and index conventions**
- Every `*_jd` is a JD in UT, as float days. Every interval is half-open `[start_jd, end_jd)`.
- All indices are 0-based JSON integers:
  - `vara`: 0 = Sunday … 6 = Saturday.
  - `paksha`: 0 = Shukla, 1 = Krishna.
  - `masa` (PS §12.1): 0 = Chaitra … 11 = Phalguna.
  - Samvatsara (PS §13.2): 0 = Prabhava … 26 = Vijaya … 59 = Akshaya.
  - `ayana`: 0 = Uttarayana, 1 = Dakshinayana.
  - `ritu`: 0 = Vasanta, 1 = Grishma, 2 = Varsha, 3 = Sharad, 4 = Hemanta, 5 = Shishira.
  - `sun_sign`: 0 = Mesha … 11 = Meena.
- `lord` is a planet code: `Su Mo Ma Me Ju Ve Sa`. Choghadiya names are not emitted, because the name is a function
  of the lord (PS §15.5): Su Udveg, Mo Amrit, Ma Rog, Me Labh, Ju Shubh, Ve Chal, Sa Kaal.
- Years (`shaka`, `vikram`, `vikram_kartikadi`, `kali`) are JSON integers.

**Field rules**
- `vara = weekday(sr0, lon)` (AC §6.2). `paksha = 0` iff `E(sr0) < 180`.
- **`masa`.** `A = amantaMonth(sr0)` (PS §12.2).
  - The new moons are `nm1 = transitionBefore(E, 0, sr0)` and `nm2 = transitionAfter(E, 0, sr0)`.
  - The rashis at the new moons are `r1 = min(floor(λS(nm1)/30), 11)` and `r2 = min(floor(λS(nm2)/30), 11)`.
  - `amanta = (r1 + 1) mod 12`, `amanta_adhika = ((r2 − r1) mod 12 == 0)` and
    `kshaya_follows = ((r2 − r1) mod 12 == 2)`.
  - `amanta_start_jd = nm1` and `amanta_end_jd = nm2`.
  - `purnimanta` and `purnimanta_adhika` follow PS §12.3. If A is adhika, the result is (A.name, true). If
    `E(sr0) < 180`, it is (A.name, false). Otherwise it is (`amantaMonth(nm2 + 1e-6).name`, false).
- **`year`.** Let `G = Y`, the civil year of `date`.
  - `year_start_jd` (PS §13.1, Adhika Chaitra starts the year):
    - Start with `M = amantaMonth(julday(G, 2, 15, 0h UT))`.
    - Repeat at most 4 times: if `M.name == 0`, return `M.nm1`; otherwise set `M = amantaMonth(M.nm2 + 1e-6)`.
    - If no Chaitra is found, the section raises (kshaya Chaitra does not occur 1900–2100).
  - `shaka = G − 78` if `sr0 >= year_start_jd`, else `G − 79`.
  - `vikram = shaka + 135` and `kali = shaka + 3179`.
  - `vikram_kartikadi = shaka + 135` if `masa.amanta >= 7` (Kartika … Phalguna, with an adhika Kartika counted as
    Kartika), else `shaka + 134`.
  - `samvatsara_south = (shaka + 11) mod 60` and `samvatsara_kartikadi = (vikram_kartikadi + 8) mod 60` (PS §13.3).
  - `samvatsara_north = jovianIdx(MS)` (PS §13.4), where `MS = transitionAfter(λS, 0, julday(shaka + 78, 3, 1, 0h UT))`
    is the Mesha Sankranti of the Gregorian year in which the VS year begins.
    - `jovianIdx(t) = (floor((t − K) * 364212 * 12 / 1577917828) + 26) mod 60`, evaluated left to right.
    - `K = 588465.5 − 75.7683 / 360`.
  - `jovian_running = jovianIdx(sr0)`.
- `ayana = 1` iff `90 <= λS(sr0) < 270`, else `0` (sidereal, PS §14.1).
- `ritu = floor(masa.amanta / 2)` (lunar, PS §14.2). An adhika month takes the ritu of its name.
- **`solar_month`** (PS §10).
  - `sun_sign = r = min(floor(λS(sr0) / 30), 11)`.
  - `sankranti_jd = transitionBefore(λS, 30r, sr0)` and `next_sankranti_jd = transitionAfter(λS, 30(r+1), sr0)`.
    A target of 360 is the same as 0.
  - `sankranti_today_jd = next_sankranti_jd` if `next_sankranti_jd < sr1`, else `null`. This is the sankranti
    inside the Hindu day `[sr0, sr1)`.
- **Periods.** Compute `D = ss0 − sr0` and `N = sr1 − ss0` once. Then evaluate each boundary as `base + (k * L) / n`
  with integer `k`, which is `base + k * L / n` left to right.
  - `rahu_kalam`, `yamaganda` and `gulika_kalam` (PS §15.1): the part `p` comes from the vara table, and the
    interval is `[sr0 + (p−1)*D/8, sr0 + p*D/8)`. The parts (Rahu, Yama, Gulika) by vara 0..6 are (8,5,7), (2,4,6),
    (7,3,5), (5,2,4), (6,1,3), (4,7,2), (3,6,1).
  - `abhijit` (PS §15.3): `null` if `vara == 3`; otherwise `[sr0 + 7*D/15, sr0 + 8*D/15)`.
  - `horas` (PS §15.4, `unequal`):
    - `CHALDEAN = [Sa, Ju, Ma, Su, Ve, Me, Mo]` and `k0` = index of the vara lord.
    - `lord_i = CHALDEAN[(k0 + i) mod 7]`.
    - For `i < 12`, the interval is `[sr0 + i*D/12, sr0 + (i+1)*D/12)`.
    - For `i >= 12`, it is `[ss0 + (i−12)*N/12, ss0 + (i−11)*N/12)`.
  - `choghadiya` (PS §15.5): `WL = [Su, Mo, Ma, Me, Ju, Ve, Sa]`.
    - Day part `j`: `lord = WL[(vara + 5j) mod 7]`, interval `[sr0 + j*D/8, sr0 + (j+1)*D/8)`.
    - Night part `j`: `lord = WL[(vara + 4 + 4j) mod 7]`, interval `[ss0 + j*N/8, ss0 + (j+1)*N/8)`.

### Tolerances (`oracle/compare.py`, generic recursive comparison)

- Any key ending in `_jd`: 1e-5 day. This uses the generic suffix rule, so `compare.py` needs no section-specific
  code.
- Everything else is exact: `date` string, `polar` and adhika/kshaya booleans, all integers, `lord` strings, `null`
  (`abhijit` on Wednesday, `sankranti_today_jd`, polar), and the list lengths (24 horas, 8 + 8 choghadiya).
- Expected agreement:
  - Sunrise and sunset are bit-identical (base contract), so the periods (kalams, Abhijit, horas, choghadiya) agree
    to ≤ 1e-9 d.
  - New moons, sankrantis and `year_start_jd` depend only on the solver, which may be bisection or Illinois
    (PS §9.1). Each side is within 0.01 s of the root, so they agree to < 2.5e-7 d.
  - An integer could flip only if a sankranti fell within 0.01 s of a new moon (the closest in 1900–2100 is 33 min,
    PS §17.6) or of `sr0`. So any integer or boolean mismatch is a rule-logic difference.

### Spec gaps resolved by this contract (record; not spec changes)

1. "Civil date" uses the case zone (`tz_offset_hours`), but `sunriseOnCivilDate` (AC §6.2) uses *local mean*
   midnight. For a zone far from LMT, the sunrise found can fall on another zone date. The contract follows the spec
   (LMT window) and does not correct it.
2. The Gregorian year `G` of the Shaka rule (PS §13.1, "from the year start in Gregorian year G") is the civil year
   of `date`. The year-start search starts at 15 Feb 0h UT. Every year start falls in 14 Mar – 13 Apr
   for 1900–2100 (checked: 1945-03-14 earliest, 1983-04-13 latest; every Mesha Sankranti falls in April).
3. PS §13.1 states Kartikadi VS as "from the start of amanta Kartika". This contract takes it as the month-name test
   `amanta >= 7`. With an adhika Kartika (none in 2000–2100), the adhika month already counts.
4. The Mesha Sankranti search start (1 Mar of `shaka + 78`) is not in the spec.
5. Polar days null the masa and year fields too, although PS §17.4 says masa is "still defined at an instant".
6. `sankranti_today_jd` is how the contract encodes PS §16 `sankrantiInstantIfToday`. The festival-day assignment
   is out of scope (PS §10).
7. The PS §17.7 model Jovian year-change times are **truncated** to the minute, although the PS §17 intro says they
   are rounded. The model minus the listed value lies in [−0.5, +56.3] s for all 25 instants. The tests accept
   [−1, +61) s.
