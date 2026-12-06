# Spec: Dignities, Relationships, Drishti, Chara Karakas, Arudhas, Special Lagnas, Upagrahas, Nakshatra/Tara, Avasthas, Graha Yuddha

Status: research spec (authoritative for implementation). Topic owner: `jaimini-misc`.
All rules here are deterministic functions of (a) sidereal longitudes, (b) the sidereal ascendant, and (c) sunrise/sunset instants.
These inputs come from other specs (ephemeris/ayanamsa, ascendant, sunrise). This spec does **not** define sunrise. It consumes `sunrise(date, place)` from the panchanga spec.

---------------------------------------------------------------------------------------------------

## 0. Conventions, sources, notation

### 0.1 Source abbreviations (used in every citation)

| Key | Source | How it was consulted |
|---|---|---|
| BPHS | *Brihat Parashara Hora Shastra*, English tr. G.C. Sharma (Sagar), with "Additions from Santhanam" notes. Chapter numbering matches R. Santhanam's translation (Ranjan, 1984). | Full text read: archive.org item `ParasharaHoraSastra`, file `BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`. Verse numbers below follow that text. |
| BPHS-Skt | BPHS Sanskrit verse pages with word meanings | enjoylearningsanskrit.com/scriptures/parashara/chapter-N/verse-M (3.66, 3.67, 3.72, 5.13, 5.14 consulted) |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* (Sagar 2000; free PDF re-issued by the author 2010). The author also wrote Jagannatha Hora (JHora). | Full text read: https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf |
| BS | Varahamihira, *Brihat Samhita*, tr. N. Chidambaram Iyer (1884), ch. 17 "Graha Yuddha" | wisdomlib.org/hinduism/book/brihat-samhita/d/doc228918.html |
| SS | *Surya Siddhanta*, ch. 7 (Grahayuti) | Not read directly. Known only through BS ch. 17 footnote 7. Every SS claim is UNVERIFIED. |
| JS | Jaimini *Upadesa Sutras* 1.1.x | Not read directly. Every JS sutra-number claim is UNVERIFIED. |
| JHora | Jagannatha Hora software defaults | **Not inspectable here.** If a claim says "JHora default", it is inferred from PVR and marked UNVERIFIED unless PVR states it. Note: jagannathhora.com is *not* PVR's site (his site is vedicastrologer.org). Treat it only as a secondary web source. |
| SCRIPT | Values computed by this spec's author | Reference scripts `jm_ref.py` (pure rules from this spec) and `jm_charts.py` (pyswisseph 2.10.03, SE data files `resources/ephe`, `SIDM_LAHIRI`, `FLG_SWIEPH|FLG_SIDEREAL`). Located under `/private/tmp/claude-502/s/678853720157/scratchpad/research/`. These are throwaway files and must be re-derived. |

Labels: **[VERIFIED]** means the text was read in the source named. **UNVERIFIED** means it was not confirmed in a primary source. **[IMPL]** means an implementation convention chosen by this spec where sources are silent (for example boundary inclusivity).

### 0.2 Numeric conventions

- Longitudes are in degrees, `float64`. `norm(x) = x mod 360` lies in `[0, 360)`. If floating-point modulo returns 360.0, map it to 0.0. **[IMPL]**
- Sign index `s = floor(norm(λ) / 30)`, where 0 = Aries … 11 = Pisces. Degrees in sign: `d = norm(λ) − 30·s`, in `[0, 30)`.
- Sign **number** (1-based) is `s+1`. **Odd sign** means the sign number is odd: Ar, Ge, Le, Li, Sg, Aq (index 0,2,4,6,8,10). **Even sign** means Ta, Cn, Vi, Sc, Cp, Pi. **[VERIFIED BPHS 4.5½]** "Movable, Fixed and Dual … malefic and benefic … male and female, successively".
- Modality: `s mod 3`. 0 = movable (chara: Ar, Cn, Li, Cp), 1 = fixed (sthira: Ta, Le, Sc, Aq), 2 = dual (dvisvabhava: Ge, Vi, Sg, Pi). **[VERIFIED BPHS 4.5½]**
- "n-th from sign A" (inclusive counting) is `(A + n − 1) mod 12`. "Count from A to B" (inclusive) is `((B − A) mod 12) + 1`, which lies in 1..12.
- Every interval is half-open `[lo, hi)` unless stated. A value exactly at a boundary belongs to the **later** segment. **[IMPL]** The classical texts give portions such as "first 20°" without stating inclusivity. Half-open intervals give a single owner at every boundary.
- **Exactness rule [IMPL]:** compute segment indices in the canonical multiply-first form `floor(λ * 27 / 360)`, `floor(λ * 108 / 360)`, `floor(λ * 3 / 10)`, never as `floor(λ / (360/27))`. The two forms give different results for some float64 inputs, so the TS engine and the Python cross-check must both use the canonical form. Example (verified in Python 3.14 and Node, IEEE-754 binary64): λ = `93.33333333333333`, the float64 nearest to Cn 3°20′ (the start of Pushya). `93.33333333333333/(360/27)` = `6.999999999999999`, so the naive form gives nakshatra 7 (Punarvasu). `93.33333333333333*27/360` = `7.0`, so the canonical form gives nakshatra 8 (Pushya), which is the intended value. The same happens at `186.66666666666666` (Swati start) and `333.3333333333333` (Uttara Bhadrapada start). Test vectors N-12 and N-13 catch this. (An earlier draft said that `120/(360/27)` evaluates to `8.999999999999998`. That is false: it evaluates to exactly `9.0`. See the Review log.)
- Planet ids: `SU MO MA ME JU VE SA RA KE`. Weekday index: Sun = 0 … Sat = 6. Weekday lords in that order: SU MO MA ME JU VE SA.

### 0.3 Settings introduced by this spec (summary)

| Key | Values (default first) | Section |
|---|---|---|
| `dignity.exaltationScope` | `bphsSplit` \| `wholeSign` | 2.4 |
| `dignity.nodeScheme` | `bphs47` \| `bphs47AltOwn` \| `pvr` \| `none` | 2.3 |
| `dignity.relationshipMode` | `panchadha` \| `naisargika` | 2.5 |
| `drishti.nodes` | `seventhOnly` \| `none` \| `jupiterLike` | 4.1 |
| `karaka.scheme` | `eight` \| `sevenNoPitri` \| `sevenMatruPutraSame` | 6 |
| `karaka.tiePrecision` | `full` \| `arcsecond` | 6 |
| `arudha.exceptions` | `bphs` \| `none` | 7 |
| `arudha.coLord` | `pvrStrength` \| `parashariSingle` | 7.3 |
| `specialLagna.ghatiUnit` | `civil24min` \| `vedicDay` | 8 |
| `arudha.upapadaHouse` | `twelfth` \| `byLagnaParity` | 7 |
| `varnada.addSubBy` | `signParity` \| `countParity` | 8.4 |
| `varnada.finalCountBy` | `lagnaParity` \| `resultParity` (DISPUTED) | 8.4 |
| `pranapada.sunAt` | `birth` \| `sunrise` | 8.6 |
| `upagraha.portionLordless` | `bphsEighth` \| `afterSaturn` | 9.2 |
| `upagraha.gulikaPoint` | `start` \| `middle` \| `end` | 9.3 |
| `upagraha.mandiPoint` | `start` \| `middle` \| `end` | 9.3 |
| `upagraha.kalaVelaPoint` | `middle` \| `start` \| `end` | 9.3 |
| `yuddha.maxSeparationDeg` | `1.0` (number) | 12 |
| `yuddha.winnerRule` | `northernLatitude` \| `brightness` \| `latitudeVenusAlwaysWins` | 12 |
| `node.type` (consumed, owned by ephemeris spec) | `mean` \| `true` | 6, 7 |

---------------------------------------------------------------------------------------------------

## 1. Sign lords

Source for the seven Parashari lords: **[VERIFIED BPHS 4.6–4.24]** (each sign description names its ruler; e.g., 4.6-7 "Its ruler is Mangal" for Mesh), and the same list appears in **[VERIFIED PVR Table 6]**.

| s | Sign | Abbr | Lord (single, Parashari) | Co-lord (Jaimini/PVR) | Modality | Parity |
|---|---|---|---|---|---|---|
| 0 | Aries | Ar | MA | – | movable | odd |
| 1 | Taurus | Ta | VE | – | fixed | even |
| 2 | Gemini | Ge | ME | – | dual | odd |
| 3 | Cancer | Cn | MO | – | movable | even |
| 4 | Leo | Le | SU | – | fixed | odd |
| 5 | Virgo | Vi | ME | – | dual | even |
| 6 | Libra | Li | VE | – | movable | odd |
| 7 | Scorpio | Sc | MA | KE | fixed | even |
| 8 | Sagittarius | Sg | JU | – | dual | odd |
| 9 | Capricorn | Cp | SA | – | movable | even |
| 10 | Aquarius | Aq | SA | RA | fixed | odd |
| 11 | Pisces | Pi | JU | – | dual | even |

Co-lords: Ketu co-owns Scorpio and Rahu co-owns Aquarius. **[VERIFIED PVR §9.2 step 2, §15.5.1]** ("Scorpio and Aquarius are owned by … Mars and Ketu … Saturn and Rahu"). **[VERIFIED BPHS 47.34-39½]** (own Rasis of Rahu and Ketu are Kumbh and Vrischik). Co-lords are used **only** where a section says so (arudhas 7.3, node own-sign dignity 2.3). Every other use of "lord" means the single Parashari lord.

---------------------------------------------------------------------------------------------------

## 2. Dignities

### 2.1 Exaltation / debilitation (seven grahas)

**[VERIFIED BPHS 3.49-50]**: exaltation signs for Sun…Saturn are "Mesh, Vrishabh, Makar, Kanya, Kark, Meen and Tula", and the deepest exaltation degrees are "10, 3, 28, 15, 5, 27 and 20". "In the seventh Rasi from the said exaltation Rasi each Grah has its own debilitation. The same degrees … apply to deep fall." The same values appear in **[VERIFIED PVR Table 6]**.

| Planet | Exaltation sign (s) | Deep exaltation (sign°) | Deep exaltation (abs °) | Debilitation sign (s) | Deep debilitation (abs °) |
|---|---|---|---|---|---|
| SU | Ar (0) | 10 | 10 | Li (6) | 190 |
| MO | Ta (1) | 3 | 33 | Sc (7) | 213 |
| MA | Cp (9) | 28 | 298 | Cn (3) | 118 |
| ME | Vi (5) | 15 | 165 | Pi (11) | 345 |
| JU | Cn (3) | 5 | 95 | Cp (9) | 275 |
| VE | Pi (11) | 27 | 357 | Vi (5) | 177 |
| SA | Li (6) | 20 | 200 | Ar (0) | 20 |

Deep points are exact points. They are used by strength specs such as uchcha bala and are exported as constants here.

### 2.2 Moolatrikona (MT) and own signs (seven grahas)

**[VERIFIED BPHS 3.51-54]**:
- "In Simh the first 20 degrees are Surya's Mooltrikon, while the rest is his own Bhava."
- "After the first 3 degrees of exaltation portion in Vrishabh, for Candr, the rest is her Mooltrikon."
- "Mangal has the first 12 degrees in Mesh as Mooltrikon."
- "For Budh, in Kanya the first 15 degrees are exaltation zone, the next 5 degrees Mooltrikon and the last 10 degrees are own Bhava."
- "The first one third of Dhanu is the Mooltrikon of Guru."
- "Sukr divides Tula into two halves keeping the first as Mooltrikon."
- "Sani's arrangements are same in Kumbh as Surya has in Simh."

The same ranges appear in **[VERIFIED PVR §3.3]**. PVR's item (3) misprints Mars's MT sign as "Le". His Table 6 gives Ar, which is correct.

| Planet | Own signs | MT sign | MT range in sign `[lo, hi)` | Remainder of MT sign |
|---|---|---|---|---|
| SU | Le | Le | [0, 20) | [20, 30) own |
| MO | Cn | Ta | [3, 30) | [0, 3) exaltation (Ta is not an own sign of MO) |
| MA | Ar, Sc | Ar | [0, 12) | [12, 30) own |
| ME | Ge, Vi | Vi | [15, 20) | [0, 15) exaltation; [20, 30) own |
| JU | Sg, Pi | Sg | [0, 10) | [10, 30) own |
| VE | Ta, Li | Li | [0, 15) | [15, 30) own |
| SA | Cp, Aq | Aq | [0, 20) | [20, 30) own |

Variant MT degree ranges exist in other texts. They are not verified here, so no alternative table is provided (UNVERIFIED). The implementation should store this table as data so that it can be overridden by a future setting.

### 2.3 Rahu / Ketu dignities (`dignity.nodeScheme`)

| Scheme | Source | RA exalt | RA debil | RA MT | RA own | KE exalt | KE debil | KE MT | KE own |
|---|---|---|---|---|---|---|---|---|---|
| `bphs47` (**default**) | **[VERIFIED BPHS 47.34-39½]** "The exaltation Rasi of Rahu is Vrishabh. The exaltation Rasi of Ketu is Vrischik. The Multrikonas of Rahu and Ketu are Mithun and Dhanu. The own Rasis of Rahu and Ketu are Kumbh and Vrischik." | Ta | Sc | Ge | Aq | Sc | Ta | Sg | Sc |
| `bphs47AltOwn` | **[VERIFIED BPHS 47.34-39½]** "Some sages … Kanya is the own Rasi of Rahu and Meen is the own Rasi of Ketu" | Ta | Sc | Ge | Vi | Sc | Ta | Sg | Pi |
| `pvr` | **[VERIFIED PVR Table 6]** | Ge | Sg | Vi | Aq | Sg | Ge | Pi | Sc |
| `none` | – | – | – | – | – | – | – | – | – |

- Debilitation is the 7th sign from exaltation. BPHS 47 names only the exaltation signs; the debilitation entries use the 3.49-50 rule by analogy (**[IMPL]**). PVR Table 6 lists them explicitly.
- No deep-exaltation degree is defined for the nodes in either source. Node dignities are **whole-sign** only.
- The MT sign counts as MT over the whole sign for nodes (**[IMPL]**).
- Default rationale: BPHS states the scheme explicitly. PVR (JHora author) differs. The JHora software default is UNVERIFIED.
- Nodes have **no natural relationships** in BPHS 3.55 (the rule is defined only for the seven grahas). For nodes, the relationship-based dignity labels are `NONE`.

### 2.4 Dignity label algorithm

Output enum: `EXALTED, MOOLATRIKONA, OWN, GREAT_FRIEND, FRIEND, NEUTRAL, ENEMY, GREAT_ENEMY, DEBILITATED, NONE`.

```
function dignity(p, λ, chart):            // p in SU..SA (and RA/KE per nodeScheme)
  s = sign(λ); d = degInSign(λ)
  if inExaltation(p, s, d):        return EXALTED
  if s == MT_SIGN[p] and MT_LO[p] <= d < MT_HI[p]:  return MOOLATRIKONA
  if s in OWN[p]:                  return OWN
  if s == DEBIL_SIGN[p]:           return DEBILITATED
  if p in {RA, KE}:                return NONE
  L = LORD[s]                      // single Parashari lord
  rel = (dignity.relationshipMode == panchadha)
          ? panchadha(p, L, chart)              // 5 levels (§3.3)
          : naisargika(p, L)                    // FRIEND / NEUTRAL / ENEMY only
  return rel

function inExaltation(p, s, d):
  if s != EXALT_SIGN[p]: return false
  if dignity.exaltationScope == wholeSign: return true
  // bphsSplit (default) — BPHS 3.51-54
  if p == MO: return d < 3          // Ta [0,3)
  if p == ME: return d < 15         // Vi [0,15)
  return true                       // whole exaltation sign for others
```

- Precedence: EXALTED > MT > OWN > DEBILITATED > relationship. A debilitation sign is never an own sign of the same planet (checked for all seven), so the order of OWN and DEBILITATED does not matter. For Ketu under `bphs47`, Sc is both exaltation and own; EXALTED wins.
- `wholeSign` variant: Moon anywhere in Ta and Mercury anywhere in Vi are EXALTED, and their MT ranges are then unreachable. Some software uses this; source UNVERIFIED.
- `dignity.relationshipMode` default `panchadha`: **[VERIFIED PVR §3.4.3]** "Whenever we refer to a planet being in a friendly house or an inimical house in the rest of this book, we mean the compound relationships." Alternative `naisargika` uses BPHS 3.55 alone.
- BPHS 3.59-60 grades the effects in the order exaltation > MT > own > friend > neutral > enemy/debilitation **[VERIFIED]**. This supports the precedence order above.

---------------------------------------------------------------------------------------------------

## 3. Relationships

### 3.1 Naisargika (natural), BPHS 3.55

**[VERIFIED BPHS 3.55]**: "Note the Rasis which are the 2nd, 4th, 5th, 8th, 9th and 12th from the Mooltrikon of a Grah. The Grahas ruling such Rasis are its friends, apart from the Lord of its exaltation Rasi. Lords other than these are its enemies. If a Grah becomes its friend as well as its enemy … then it is neutral." The same rule appears in **[VERIFIED PVR §3.4.1]**.

```
for p in SU..SA:
  F = { LORD[(MT_SIGN[p] + k - 1) mod 12] : k in {2,4,5,8,9,12} } ∪ { LORD[EXALT_SIGN[p]] }
  E = { LORD[(MT_SIGN[p] + k - 1) mod 12] : k in {1,3,6,7,10,11} }
  for q != p in SU..SA:
     nat[p][q] = (q∈F and q∈E) ? NEUTRAL : q∈F ? FRIEND : q∈E ? ENEMY : NEUTRAL
```

The implementation must ship the **table** below as data. It may also unit-test that the algorithm reproduces it. SCRIPT confirmed that the algorithm reproduces it exactly, and it matches **[VERIFIED PVR Table 7]**.

| p \ q | SU | MO | MA | ME | JU | VE | SA |
|---|---|---|---|---|---|---|---|
| SU | – | F | F | N | F | E | E |
| MO | F | – | N | F | N | N | N |
| MA | F | F | – | E | F | N | N |
| ME | F | E | N | – | N | F | N |
| JU | F | F | F | E | – | E | N |
| VE | E | E | N | F | N | – | F |
| SA | E | E | E | F | N | F | – |

(F = friend, N = neutral, E = enemy. Read the row planet's view of the column planet. The relation is not symmetric: for example MO→ME is F but ME→MO is E.)

### 3.2 Tatkalika (temporal), BPHS 3.56

**[VERIFIED BPHS 3.56]**: "The Grah posited in the 2nd, 3rd, 4th, 10th, 11th, or the 12th from another becomes a mutual friend. There is enmity otherwise." The same rule appears in **[VERIFIED PVR §3.4.2]**.

```
tatkalika(p, q) = ( ((sign(q) - sign(p)) mod 12) + 1  in {2,3,4,10,11,12} ) ? FRIEND : ENEMY
```

The relation is symmetric. Two planets in the same sign (count 1) are temporal **enemies**. Planets in the 5th–9th from each other are enemies. Use whole-sign positions in the chart being evaluated (D1 by default; a varga module passes its own varga signs).

### 3.3 Panchadha (compound, 5-fold), BPHS 3.57-58

**[VERIFIED BPHS 3.57-58]** and **[VERIFIED PVR Table 8]**:

| Naisargika \ Tatkalika | FRIEND | ENEMY |
|---|---|---|
| FRIEND | GREAT_FRIEND (adhimitra) | NEUTRAL (sama) |
| NEUTRAL | FRIEND (mitra) | ENEMY (shatru) |
| ENEMY | NEUTRAL (sama) | GREAT_ENEMY (adhishatru) |

---------------------------------------------------------------------------------------------------

## 4. Graha drishti (planetary aspects)

### 4.1 Whole-sign graha drishti (default for "does X aspect Y")

**[VERIFIED BPHS 26.2-5]**: "All Grahas give a Drishti to the 7th fully. Sani, Guru and Mangal have special Drishtis, respectively, on the 3rd and the 10th, the 5th and the 9th and the 4th and the 8th."

| Planet | Aspected houses (counted inclusively from the planet's sign) | Sign offsets `+k` |
|---|---|---|
| SU, MO, ME, VE | 7 | +6 |
| MA | 4, 7, 8 | +3, +6, +7 |
| JU | 5, 7, 9 | +4, +6, +8 |
| SA | 3, 7, 10 | +2, +6, +9 |
| RA, KE (`drishti.nodes`) | `seventhOnly` (**default**): 7. `none`: no aspects. `jupiterLike`: 5, 7, 9 | +6 / – / +4, +6, +8 |

`aspects(p, targetSign) = ((targetSign − sign(p)) mod 12) ∈ offsets[p]`. A planet does not aspect its own sign (that relation is conjunction).

Node default rationale: BPHS ch. 26 lists special aspects only for Mars, Jupiter and Saturn, and says "all Grahas" aspect the 7th. The `jupiterLike` node aspect is widespread in modern practice. Its classical source is UNVERIFIED (it is not found in BPHS ch. 26 of the edition read). The JHora default for nodes is UNVERIFIED.

### 4.2 Sputa (degree-based) drishti in virupas (0–60). Cross-reference for the shadbala spec

This is owned by the shadbala/drik-bala spec. It is recorded here because BPHS ch. 26 is the source. Let `δ = norm(λ_aspected − λ_aspecting)`.

Direction of δ: the Sharma text of 26.6-8 literally says "Deduct the longitude of the Grah … that receives a Drishti, from that of the Grah, which gives the Drishti", which would give aspecting − aspected. But 26.11 and 26.12 in the same translation say "Deduct the longitude of Mangal [Guru] from that of the Grah, that receives the Drishti", which gives aspected − aspecting. The special rules only make sense with the second form (for example Saturn at its 3rd = 60° and 10th = 270°). So δ = aspected − aspecting is used for **all** planets **[VERIFIED BPHS 26.11-12; 26.6-8 wording treated as a translation slip]**. Do not mirror δ for the general rule.

General rule **[VERIFIED BPHS 26.6-8]** (Sharma's wording is reconstructed into ranges below):

| δ range | value |
|---|---|
| [0, 30] | 0 |
| (30, 60] | (δ − 30)/2 |
| (60, 90] | (δ − 60) + 15 |
| (90, 120] | (120 − δ)/2 + 30 |
| (120, 150] | 150 − δ |
| (150, 180] | 2(δ − 150) |
| (180, 300] | (300 − δ)/2 |
| (300, 360) | 0 |

Special rules. Inside these ranges they replace the general rule:
- **Saturn [VERIFIED BPHS 26.9-10]:**
  - (30, 60]: 2(δ − 30)
  - (60, 90]: 60 − (δ − 60)/2
  - (240, 270]: (δ − 240) + 30
  - (270, 300]: 2(300 − δ)
- **Mars [VERIFIED BPHS 26.11]:**
  - (60, 90]: 1.5(δ − 60) + 15
  - (90, 120]: 60 − (δ − 90)
  - (180, 210]: 60
  - (210, 240]: 60 − (δ − 210)
- **Jupiter [BPHS 26.12, partly UNVERIFIED]:**
  - (90, 120] and (210, 240]: (δ − base)/2 + **45**, where base = 90 or 210. Sharma's text reads "+15". That value breaks continuity with the general rule (at δ = 210 the general rule gives 45) and denies Jupiter a full 9th aspect. **45** is therefore adopted as the evident intent. UNVERIFIED against Santhanam and the Sanskrit.
  - (120, 150] and (240, 270]: 60 − (δ − base), where base = 120 or 240. This is literal and produces discontinuities at 150 (30 → 0) and at 270 (30 → 15). UNVERIFIED whether intended.

The shadbala spec must either adopt this table verbatim or document its own source. Test vectors are in T-SD.

---------------------------------------------------------------------------------------------------

## 5. Jaimini rasi drishti (sign aspects)

**[VERIFIED BPHS 8.1-3]**: "Every Movable Rasi drishties the 3 Fixed Rasis, leaving the Fixed Rasi adjacent to it. Every Fixed Rasi gives Drishti to the 3 Movable Rasis, barring the adjacent Movable Rasi. And a Common Rasi gives a Drishti to the other three Common Rasis. The Grah in a Rasi gives the same Drishti as the Rasi does." **[VERIFIED BPHS 8.4-5]** says a graha in an aspected rasi is also aspected. Jaimini Upadesa Sutras 1.1.2-4 state the same rule ("abhipashyanti rikshani …"). The sutra numbering and wording are UNVERIFIED.

```
rasiAspects(s):
  m = s mod 3
  m==0 (movable): { t : t mod 3 == 1 and t != (s+1) mod 12 }     // skip the next (adjacent) fixed sign
  m==1 (fixed):   { t : t mod 3 == 0 and t != (s-1) mod 12 }     // skip the previous (adjacent) movable sign
  m==2 (dual):    { t : t mod 3 == 2 and t != s }
```

For movable sign s, the adjacent fixed sign is s+1. For fixed sign s, the adjacent movable sign is s−1. The relation is symmetric (SCRIPT checked all 144 pairs).

Complete table (SCRIPT-generated from the rule; it is also the expected output for test T-RD):

| Sign | Aspects |
|---|---|
| Ar | Le, Sc, Aq |
| Ta | Cn, Li, Cp |
| Ge | Vi, Sg, Pi |
| Cn | Ta, Sc, Aq |
| Le | Ar, Li, Cp |
| Vi | Ge, Sg, Pi |
| Li | Ta, Le, Aq |
| Sc | Ar, Cn, Cp |
| Sg | Ge, Vi, Pi |
| Cp | Ta, Le, Sc |
| Aq | Ar, Cn, Li |
| Pi | Ge, Vi, Sg |

`grahaRasiAspects(p, t) = t ∈ rasiAspects(sign(p))`. A sign never aspects itself.

---------------------------------------------------------------------------------------------------

## 6. Chara karakas

**[VERIFIED BPHS 32.1-2]**: karakas are taken "from among the 7 Grahas, viz. Surya to Sani. Some say Rahu will become a Karak when there is a state of similarity in terms of longitude… Yet some say that the 8 Grahas, including Rahu, will have to be considered irrespective of such a state."

**[VERIFIED BPHS 32.3-8]**: "whichever has traversed maximum number of degrees in a particular Rasi is called Atma Karak. If the degrees are identical, then the one with more minutes… seconds… In the case of Rahu deduct his longitude in that particular Rasi from 30."

**[VERIFIED BPHS 32.13-17]**: order Atma, Amatya, Bhratru, Matru, Pitru, Putr, Gnati, Stri (Dara). "Some consider Matru Karak and Putr Karak as identical. If two Grahas have the same longitude, both become the same Karak, in which case there will be a deficit of one Karak. In that circumstance consider constant significator."

**[VERIFIED PVR §8.2]** uses the 8 planets Sun–Saturn plus Rahu, measures Rahu from the end of his rasi, and orders the karakas AK AmK BK MK PiK PK GK DK. On ties he says: "they will hold a karakatwa together and the next karakatwa will have no ruler. We should use the corresponding sthira karaka in that case."

### 6.1 Algorithm

```
adv[p] = degInSign(λ_p)              for p in SU..SA
adv[RA] = 30 − degInSign(λ_RA)       if scheme == eight        // RA at exactly 0° of a sign → 30 (maximum)
                                     (Ketu never participates)
names = eight:               [AK, AmK, BK, MK, PiK, PK, GK, DK]
        sevenNoPitri:        [AK, AmK, BK, MK, PK, GK, DK]
        sevenMatruPutraSame: [AK, AmK, BK, MK/PK, PiK, GK, DK]   // label "MK/PK" means one karaka for both
sort participants by adv descending  (if tiePrecision == arcsecond: compare floor(adv*3600))
slot = 0
for each group G of equal adv (in order):
   for p in G: karaka[p] = names[slot] (or null if slot >= len(names))
   slot += |G|          // the next |G|-1 karaka names are left vacant (no ruler)
vacant karakas → UI shows "vacant — use sthira karaka"
```

- **Default `eight`.** PVR (the JHora author) uses 8 [VERIFIED PVR §8.2], and BPHS 32.13-17 lists 8 names. The JHora software default is UNVERIFIED.
- `sevenNoPitri`: AK AmK BK MK PK GK DK, without Pitri karaka. This is attributed to B.V. Raman, *Studies in Jaimini Astrology* pp. 6-9, via secondary sources only (UNVERIFIED).
- `sevenMatruPutraSame` follows BPHS 32.13-17 "some consider MK and PK identical" (**[VERIFIED]** that the sentence exists). Its use as a 7-karaka scheme is an interpretation (UNVERIFIED).
- **Tie precision:** default `full`, which compares float64 values. A tie then means bitwise-equal advancement, which is practically never. `arcsecond` truncates to whole arcseconds, the literal deg/min/sec comparison of BPHS 32.3-8 and PVR.
- **Node type:** Rahu's longitude follows the global `node.type` (mean/true). Test C-C shows that this choice **changes the AK**.
- Variant "Rahu substitutes only on a tie" (BPHS 32.1-2, first view) is not implemented. It is documented here only, to avoid inventing its exact mechanics (UNVERIFIED).

---------------------------------------------------------------------------------------------------

## 7. Arudha padas (A1..A12; A1 = AL, A12 = UL by default)

**[VERIFIED BPHS 29.1-3]**: "The Pad of Lagn will correspond to the Rasi arrived at by counting so many Rasis from Lagn's Lord as he is away from Tanu Bhava. Similarly Padas for other Bhavas…"

**[VERIFIED BPHS 29.4-5]**: "The same Bhava or the 7th from it does not become its Pad. When the Pad falls in the same Bhava, the 10th therefrom be treated as its Pad. Similarly, when the 7th becomes the Pad of a Bhava, the 4th from the original Bhava in question be treated as its Pad. If the ruler of a Bhava be in the 4th from the Bhava, then the very Bhava occupied be noted as the Pad."

The "4th from the original bhava" is identical to the "10th from the pada (= 7th)". So both exceptions reduce to "take the 10th from the computed pada". **[VERIFIED PVR §9.2 step 5]**: "If the sign found … is in the 1st or 7th from the original sign …, then we take the 10th sign from the sign found."

**[VERIFIED BPHS 30.1-6]**: Upapada is the pada of the bhava "following" the lagna ("anuchara"). The translator's note says this "normally is Vyaya Bhava" and that more than two views exist. PVR §9.2 sets UL = A12 **[VERIFIED]**.

Setting `arudha.upapadaHouse`:
- `twelfth` (**default**): UL = arudha(12). Sources: BPHS 30 note ("normally … Vyaya Bhava") and PVR.
- `byLagnaParity`: UL = arudha(12) when the lagna is an odd sign, and arudha(2) when it is an even sign. **[VERIFIED that the BPHS 30.1-6 translator's note reports this view]**: "it is Vyaya Bhava in the case of an odd Rasi ascending and it is Dhan Bhava in the case of an even Rasi ascending", from Jaimini commentaries (Chaukhambha Hindi edition). The primary commentary itself was not read (UNVERIFIED).

The 29.4-5 exceptions apply to UL under both values (BPHS 30 note: "the rules mentioned in verses 4 and 5 of the previous chapter be kept in mind").

### 7.1 Algorithm

```
houseSign(n) = (sign(Asc) + n − 1) mod 12          // whole-sign houses of the chart being used (D1 or any varga)
arudha(n):
  H = houseSign(n)
  Lsign = sign of lordFor(H)                       // §7.3 for Sc/Aq
  c = (Lsign − H) mod 12                           // = count − 1
  A = (Lsign + c) mod 12
  if arudha.exceptions == bphs and (A == H or A == (H + 6) mod 12):
      A = (A + 9) mod 12                           // 10th from A
  return A
UL = (arudha.upapadaHouse == byLagnaParity and not isOdd(sign(Asc))) ? arudha(2) : arudha(12)
```

Counting is always zodiacal: **[VERIFIED PVR §9.2 step 3]** "Counting is in the zodiacal direction always." The variant `arudha.exceptions = none` (pure counting, used by some Jaimini authors) is UNVERIFIED as to which authors use it.

### 7.2 Names

A1 Arudha Lagna (AL, pada); A2 Dhana; A3 Bhratri/Vikrama; A4 Matri/Sukha; A5 Mantra/Putra; A6 Roga/Satru; A7 Dara; A8 Mrityu/Randhra; A9 Pitri/Bhagya; A10 Karma/Rajya; A11 Labha; A12 Upapada (UL)/Vyaya. Source: **[VERIFIED BPHS 29.1-3; PVR Table 18]**.

### 7.3 Lord for Scorpio / Aquarius (`arudha.coLord`)

- `parashariSingle`: Sc → MA, Aq → SA.
- `pvrStrength` (**default**). Support comes from **[VERIFIED BPHS 29.6-7]** ("if a Rasi is owned by two Grahas, consider the stronger"), with the procedure from **[VERIFIED PVR §15.5.1]**. Candidates are (MA, KE) for Sc and (SA, RA) for Aq. Apply the rules in order and stop at the first decisive one:
  0. *Basic rule*: if exactly one co-lord occupies the sign in question (Sc or Aq), take the **other** co-lord. If both occupy it, go on to rule 1 (**[IMPL]**; PVR is silent).
  1. The co-lord conjoined with **more planets** is stronger. Count the other grahas among SU..KE in the same sign, excluding itself. Whether nodes count as "planets" is **[IMPL]** (counted), UNVERIFIED.
  2. The co-lord that is conjoined with or **rasi-aspected** (§5) by more of {JU, ME, its own dispositor} is stronger. Each item counts once. The dispositor is LORD[sign(candidate)], the single Parashari lord (**[IMPL]**). If the candidate is its own dispositor, that item counts as satisfied (**[IMPL]**, UNVERIFIED).
  3. An exalted co-lord beats a non-exalted one. Exaltation is per §2.3/2.4 sign-level, using `dignity.nodeScheme`.
  4. The one in the stronger sign by modality is stronger: dual > fixed > movable.
  5. For arudhas: the one with greater advancement in its sign is stronger. Measure Rahu/Ketu from the **end** of the sign (30 − d). If still equal: **[IMPL]** take the Parashari single lord (MA/SA).
  (PVR's rule 5(a), for dasha length, is out of scope here.)

---------------------------------------------------------------------------------------------------

## 8. Special lagnas

Common inputs:
- `t_birth` (UT JD).
- `t_sr` = the most recent sunrise ≤ t_birth (from the panchanga spec). A birth before today's sunrise uses the **previous** day's sunrise. **[VERIFIED PVR Exercise 8]** uses the May 27 sunrise for a 03:11 a.m. May 28 birth.
- `S0` = sidereal longitude of the Sun at `t_sr`.
- `Δmin = (t_birth − t_sr)·1440` (elapsed minutes).
- Ghati unit (`specialLagna.ghatiUnit`):
  - `civil24min` (**default**): 1 ghati = 24 min and 1 vighati = 24 s. This is PVR's usage: he converts clock minutes directly. **[VERIFIED PVR §5.2–5.4]**
  - `vedicDay`: 1 ghati = (next sunrise − t_sr)/60. UNVERIFIED as any software's option.

  Below, `G = Δmin / 24` under the default. Under `vedicDay`, `G = (t_birth − t_sr)/((t_nextSr − t_sr)/60)`.

| Lagna | Rate | Formula | Source |
|---|---|---|---|
| Bhava lagna (BL) | 1 sign per 5 ghatis (120 min) | `BL = norm(S0 + 6·G)` = `S0 + Δmin/4` | **[VERIFIED BPHS 5.2-3]** "every 5 Ghatis … constitute one Bhava Lagn … add the quotient to Surya's longitude as at sunrise". **[VERIFIED PVR §5.2]** "one rasi per 2 hours" |
| Hora lagna (HL) | 1 sign per 2.5 ghatis (60 min) | `HL = norm(S0 + 12·G)` = `S0 + Δmin/2` | **[VERIFIED BPHS 5.4-5; PVR §5.3]** |
| Ghati lagna (GL) | 1 sign per ghati (24 min) | `GL = norm(S0 + 30·G)` = `S0 + 1.25·Δmin` | **[VERIFIED BPHS 5.6-8]** "number of Ghatis past as number of Rasis … Vighatis divided by 2 to arrive at degrees". **[VERIFIED PVR §5.4]** |

**PVR erratum (do not use as a test vector):** PVR Example 7 (BL) adds 766° for 766 minutes and gets "10°17' Pisces". This contradicts both his own stated rate ("one rasi per 2 hours", "15° per hour") and BPHS 5.2-3. Correct BL for that data is **Le 05°47'** (T-SL-03).

### 8.4 Varnada lagna (VL)

**[VERIFIED BPHS 5.10-13½]** (Sharma tr., full sentence): "If the natal Lagn is an odd Rasi, count directly from Mesh to natal Lagn. If the natal Lagn is an even Rasi, count from Meen to the natal Lagn in the reverse order. Similarly, if the Hora Lagn is an odd one, count from Mesh to Hora Lagn in direct order. If the Hora Lagn is an even one, count from Meen to Hora Lagn in the reverse order. If both the products are odd **Rasis**, or even **Rasis**, then add both the figures. If one is odd and the other is even, then know the difference between the two products. If the latest product in this process is an odd one, count so many Rasis from Mesh in a direct manner; if an even one, count so many Rasis from Meen in reverse order."

**[VERIFIED BPHS-Skt 5.13]**: "ojatvena samatvena sajātīye ubhe yadi … saṅkhye yojayīta, vaijātye tu viyojayet". The two counts are added if "both" are of the same kind (odd or even), and subtracted otherwise. The enjoylearningsanskrit.com gloss applies "same kind" to the **signs** from which the counts are taken (lagna and HL). Grammatically, *ubhe* can qualify either the two lagnas or the two counts (*saṅkhye*). BPHS-Skt 5.14 ("meṣamīnāditaḥ paścād yo rāśiḥ sa tu varṇadaḥ") does **not** say what decides the final direction.

**Arithmetic fact (proved, SCRIPT-checked for all 12 signs):** `cnt(s)` is **always odd**. An odd-numbered sign n counted from Aries gives n. An even-numbered sign n counted backward from Pisces gives 13 − n. Two consequences:
1. If add/subtract is decided by the parity of the **counts** (`countParity`), the counts always match, so the text's "difference" branch can never be taken.
2. Every sum or difference of two odd counts is even, and stays even after reduction mod 12. So if the final direction is decided by the **result's** parity (`resultParity`), the text's "odd → count from Mesh" branch can never be taken. VL is then always counted backward from Pisces and always lands on an odd-numbered sign (Ar, Ge, Le, Li, Sg, Aq).

Both literal readings therefore make one branch of the verse dead. That is evidence against them.

```
cnt(s) = isOdd(s) ? s + 1 : 12 − s           // Ar→1..; Pi→1, Aq→2, …, Ta→11 (reverse from Pisces); always odd
a = cnt(sign(Asc)); b = cnt(sign(HL))
same = (varnada.addSubBy == signParity) ? (isOdd(sign(Asc)) == isOdd(sign(HL)))
                                        : (a mod 2 == b mod 2)          // countParity: always true
r = same ? a + b : |a − b|
r = r mod 12; if r == 0: r = 12                   // [IMPL] reduction (BPHS silent). Covers a+b ≥ 12 and a zero difference,
                                                  // e.g. Ar/Pi, Ge/Cp, Le/Sc, Vi/Li, Sg/Cn, Aq/Ta under signParity
oddDir = (varnada.finalCountBy == resultParity) ? (r odd) : isOdd(sign(Asc))
VL sign = oddDir ? (r − 1) : (12 − r) mod 12
```

- **`varnada.addSubBy`**. Default `signParity`: add when the lagna and HL signs are both odd or both even, otherwise subtract. Support: the Sharma wording "odd Rasis … even Rasis", the Sanskrit gloss above, and the fact that it is the only reading under which subtraction can ever happen. Alternative `countParity` (the reading in an earlier draft of this spec, and PyJHora's "Sharma/Santhanam" method) always adds.
- **`varnada.finalCountBy` — DISPUTED.**
  - Default `lagnaParity`: count r from Aries if the lagna is odd, otherwise backward from Pisces. This reading keeps both branches reachable. Secondary sources attribute it to B.V. Raman and Sanjay Rath: saptarishisshop.com article "A look at the calculation of Varnada Lagna" (Abhishekha), and PyJHora `charts.py`, whose default method `BV_RAMAN` uses signParity + lagnaParity. Neither primary text was read (UNVERIFIED).
  - Alternative `resultParity`: the literal Sharma/Santhanam translation. As shown above, it always yields an odd-numbered sign. The cited article rejects it for this reason.
  - The JHora software choice is UNVERIFIED.
- Presets: `bphsLiteral` = {countParity, resultParity}; `raman/rath` = {signParity, lagnaParity} (default).
- Not implemented: a variant that computes VL from degree longitudes (Sitaram Jha / R. Pandey, as reported by the same article). It is UNVERIFIED and documented here only.
- VL is sign-only (no degrees), by default. Varnada for other houses (BPHS 5.21-24, "Varnada of each Bhava") is optional: apply the same function to (n-th sign from Asc, n-th sign from HL), using those signs' parities. That extension is **[IMPL]**, UNVERIFIED.

### 8.5 Sree lagna (SL)

**[VERIFIED PVR §5.7]**: (1) find the Moon's nakshatra; (2) find the fraction of the nakshatra traversed by the Moon; (3) take the same fraction of 360°; (4) add it to the lagna.

```
f = ((λ_MO * 27 / 360) − floor(λ_MO * 27 / 360))     // fraction of nakshatra elapsed, exact-first form
SL = norm(λ_Asc + 360·f)
```

Provenance: PVR is the source (Jaimini/Sanjay Rath tradition). No BPHS verse defines SL (BPHS 5.1 names only Bhava, Hora and Ghati lagnas). This is UNVERIFIED against classical texts and is an optional display item.

### 8.6 Pranapada (PP)

**[VERIFIED BPHS 3.71-74]**: "Convert the given time into Vighatis and divide the same by 15. The resultant Rasi, degrees etc. be added to Surya, if he is in a Movable Rasi … If Surya is in a Fixed Rasi, add 240 degrees additionally and if in a Dual Rasi, add 120 degrees."

**[VERIFIED BPHS-Skt 3.72]**: "sveṣṭakālaṃ palīkṛtya tithyāptaṃ" means ishta-kala converted to palas (= vighatis) and divided by "tithi" (= 15). The result is added to the Sun, or to the 9th or 5th from it, for a Sun in a movable, fixed or dual sign.

```
V = Δmin * 2.5                  // vighatis since sunrise (1 vighati = 24 s) — default ghatiUnit civil24min
adv = 2·V degrees               // V/15 signs = 2V degrees
S = λ_SU at birth (pranapada.sunAt = birth, default) or at sunrise (= sunrise)
PP = norm(S + adv + {movable:0, fixed:240, dual:120}[modality(sign(S))])
```

Default `birth`: the verse says "added to Surya" without qualification. The Sun at sunrise is used only where a text says "as at sunrise" (BPHS 5.x does; 3.71-74 does not). `sunrise` is an UNVERIFIED alternative.

---------------------------------------------------------------------------------------------------

## 9. Upagrahas

### 9.1 Sun-based (aprakasha grahas)

**[VERIFIED BPHS 3.61-64]**: "Add 4 Rasis 13 degrees and 20 minutes … to Surya's longitude … Dhoom. Reduce Dhoom from 12 Rasis to arrive at Vyatipat. Add six Rasis to Vyatipat … Parivesh. Deduct Parivesh from 12 Rasis … Chap (Indra Dhanus). Add 16 degrees 40 minutes to Chap … Ketu (UpaKetu). By adding a Rasi to UpaKetu you get the original longitude of Surya." **[VERIFIED PVR Table 9]** gives the same.

```
Dhuma      = norm(λ_SU + 133°20')            (133 + 1/3)
Vyatipata  = norm(360 − Dhuma)
Parivesha  = norm(Vyatipata + 180)
Indrachapa = norm(360 − Parivesha)
Upaketu    = norm(Indrachapa + 16°40')        (= norm(λ_SU − 30) identically; assert |diff| < 1e-9°)
```

Compute the chain as written (it is the cited definition). The identity is a self-check. Dhuma and Indrachapa are 180° apart, and so are Vyatipata and Parivesha.

### 9.2 Time-based: day/night portions and their lords

**[VERIFIED BPHS 3.66-69]**: "Divide the day duration … into eight equal parts. The eighth portion is Lord-less. The seven portions are distributed to the seven Grahas commencing from the Lord of the week day. Whichever portion is ruled by Sani will be the portion of Gulik. Similarly make the night duration into eight equal parts and distribute these commencing from the Lord of the 5th (by) week[day]. Here again the eighth portion is Lord-less … Surya's portion is Kaal, Mangal's Mrityu, Guru's Yamaghantak and Budh's Ardhaprahar."

**[VERIFIED PVR §4.3, Table 10]** has the same start lords, but puts the lord-less part **immediately after Saturn's part**.

```
Inputs: t_sr (sunrise starting the Vedic day containing t_birth), t_ss (sunset of that day), t_nsr (next sunrise).
night = t_birth >= t_ss
w = weekday of the Vedic day (weekday of the civil date of t_sr, local) — Sun=0..Sat=6
(start,end) = night ? (t_ss, t_nsr) : (t_sr, t_ss);  part = (end − start)/8
firstLord = WEEK[(w + (night ? 4 : 0)) mod 7]        // night: 5th weekday-lord counted from the day's lord
seq = 7 lords in weekday order starting at firstLord
upagraha.portionLordless:
   bphsEighth   (default): portions = seq + [none]
   afterSaturn  (PVR):     portions = seq[0..idx(SA)] + [none] + seq[idx(SA)+1..]
k(p) = index of p in portions; portion p spans [start + k·part, start + (k+1)·part)
```

Default rationale: BPHS states "the eighth portion is Lord-less" twice. The two schemes **always give the same Saturn portion**, so Gulika/Mandi are unaffected. Kaala, Mrityu, Ardhaprahara and Yamaghantaka differ when their lord comes after Saturn in `seq`.

Complete portion-lord tables (`-` = lord-less). These were SCRIPT-generated and checked against PVR Table 10 for `afterSaturn`.

`bphsEighth` (default), **day**:

| Weekday | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sun | SU | MO | MA | ME | JU | VE | SA | - |
| Mon | MO | MA | ME | JU | VE | SA | SU | - |
| Tue | MA | ME | JU | VE | SA | SU | MO | - |
| Wed | ME | JU | VE | SA | SU | MO | MA | - |
| Thu | JU | VE | SA | SU | MO | MA | ME | - |
| Fri | VE | SA | SU | MO | MA | ME | JU | - |
| Sat | SA | SU | MO | MA | ME | JU | VE | - |

`bphsEighth`, **night**:

| Weekday | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sun | JU | VE | SA | SU | MO | MA | ME | - |
| Mon | VE | SA | SU | MO | MA | ME | JU | - |
| Tue | SA | SU | MO | MA | ME | JU | VE | - |
| Wed | SU | MO | MA | ME | JU | VE | SA | - |
| Thu | MO | MA | ME | JU | VE | SA | SU | - |
| Fri | MA | ME | JU | VE | SA | SU | MO | - |
| Sat | ME | JU | VE | SA | SU | MO | MA | - |

`afterSaturn` (PVR Table 10), **day**:

| Weekday | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sun | SU | MO | MA | ME | JU | VE | SA | - |
| Mon | MO | MA | ME | JU | VE | SA | - | SU |
| Tue | MA | ME | JU | VE | SA | - | SU | MO |
| Wed | ME | JU | VE | SA | - | SU | MO | MA |
| Thu | JU | VE | SA | - | SU | MO | MA | ME |
| Fri | VE | SA | - | SU | MO | MA | ME | JU |
| Sat | SA | - | SU | MO | MA | ME | JU | VE |

`afterSaturn`, **night**:

| Weekday | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sun | JU | VE | SA | - | SU | MO | MA | ME |
| Mon | VE | SA | - | SU | MO | MA | ME | JU |
| Tue | SA | - | SU | MO | MA | ME | JU | VE |
| Wed | SU | MO | MA | ME | JU | VE | SA | - |
| Thu | MO | MA | ME | JU | VE | SA | - | SU |
| Fri | MA | ME | JU | VE | SA | - | SU | MO |
| Sat | ME | JU | VE | SA | - | SU | MO | MA |

### 9.3 Longitudes: Gulika, Mandi, Kaala, Mrityu, Ardhaprahara, Yamaghantaka

Each upagraha's longitude is the **sidereal ascendant** (same ascendant function and place as the natal lagna) at an instant inside its lord's portion:
`start` = portion start, `middle` = start + part/2, `end` = start + part. For `end`, use `start + part` exactly, not "just before".

| Upagraha | Portion lord | Setting | Default | Source for default | Alternatives |
|---|---|---|---|---|---|
| Gulika | SA | `upagraha.gulikaPoint` | `start` | **[VERIFIED BPHS 3.70]** "The degree ascending at the time of start of Gulik's portion will be the longitude of Gulik" | `middle`: **[VERIFIED PVR §4.3]** "Gulika rises at the middle of Saturn's part" |
| Mandi | SA | `upagraha.mandiPoint` | `start` | **[VERIFIED PVR §4.3]** "Maandi rises at the beginning of Saturn's part" | `middle`: jagannathhora.com (unofficial) claims Mandi = middle is the JHora default; UNVERIFIED. `end`: Kerala/Prasna Marga ghatika tables (Sun-day 26, Mon 22, Tue 18, Wed 14, Thu 10, Fri 6, Sat 2 ghatis for a 30-ghati day) fall near the end of Saturn's portion; UNVERIFIED primary text |
| Kaala | SU | `upagraha.kalaVelaPoint` | `middle` | **[VERIFIED PVR §4.3]** "Kaala rises at the middle of Sun's part" | `start`: PVR fn. 9 "Some scholars suggest that Kaala rises at the beginning of Sun's part. The same thing applies to others." |
| Mrityu | MA | same key | `middle` | PVR §4.3 | `start` |
| Ardhaprahara | ME | same key | `middle` | PVR §4.3 | `start` |
| Yamaghantaka | JU | same key | `middle` | PVR §4.3 | `start` |

Note on the defaults: BPHS defines only Gulika's point (start). PVR gives Gulika = middle and Mandi = start. With these defaults, **Gulika and Mandi coincide**, which is consistent with BPHS treating a single point. A preset `pvrBook` = {gulikaPoint: middle, mandiPoint: start, kalaVelaPoint: middle, portionLordless: afterSaturn} should be offered. The JHora software defaults are UNVERIFIED.

Edge handling:
- Polar day/night (no sunrise or sunset) → return `UNDEFINED` with a reason. Do not extrapolate. **[IMPL]**
- The Vedic weekday changes at sunrise, not at civil midnight. Test C-A has a civil Friday 00:00 birth that is a Thursday night.

---------------------------------------------------------------------------------------------------

## 10. Nakshatra, pada, navamsa, Tara bala

### 10.1 Nakshatra & pada

The 27 nakshatras start from Ashvini at 0° sidereal. **[VERIFIED BPHS 3.4-6 + Santhanam addition]** lists the names and says "The said zodiac comprises of 27 Nakshatras commencing from Ashvini". Each nakshatra spans 13°20' = 40/3°. Each pada spans 3°20' = 10/3°.

```
q   = floor(norm(λ) * 108 / 360)    // pada index 0..107   (multiply first! see §0.2)
nak = floor(q / 4)                   // 0..26
pada = (q mod 4) + 1                 // 1..4
navamsaSign = q mod 12               // sign index of the navamsa of that pada
```

The equality "navamsa of pada `q` = sign `q mod 12`" holds because 108 padas = 108 navamsas = 9 navamsas per sign, and Ashvini pada 1 = Aries navamsa. **[IMPL]** (follows arithmetically from the standard navamsa rule; the varga spec is authoritative for D9). The result must equal `D9(λ)` from the varga spec for all λ (cross-test).

| # | Nakshatra | Start (abs °) | Start (sign °′) | Pada 1–4 navamsa signs |
|---|---|---|---|---|
| 1 | Ashvini | 0°00′ | Ar 0°00′ | Ar Ta Ge Cn |
| 2 | Bharani | 13°20′ | Ar 13°20′ | Le Vi Li Sc |
| 3 | Krittika | 26°40′ | Ar 26°40′ | Sg Cp Aq Pi |
| 4 | Rohini | 40°00′ | Ta 10°00′ | Ar Ta Ge Cn |
| 5 | Mrigashira | 53°20′ | Ta 23°20′ | Le Vi Li Sc |
| 6 | Ardra | 66°40′ | Ge 6°40′ | Sg Cp Aq Pi |
| 7 | Punarvasu | 80°00′ | Ge 20°00′ | Ar Ta Ge Cn |
| 8 | Pushya | 93°20′ | Cn 3°20′ | Le Vi Li Sc |
| 9 | Ashlesha | 106°40′ | Cn 16°40′ | Sg Cp Aq Pi |
| 10 | Magha | 120°00′ | Le 0°00′ | Ar Ta Ge Cn |
| 11 | Purva Phalguni | 133°20′ | Le 13°20′ | Le Vi Li Sc |
| 12 | Uttara Phalguni | 146°40′ | Le 26°40′ | Sg Cp Aq Pi |
| 13 | Hasta | 160°00′ | Vi 10°00′ | Ar Ta Ge Cn |
| 14 | Chitra | 173°20′ | Vi 23°20′ | Le Vi Li Sc |
| 15 | Swati | 186°40′ | Li 6°40′ | Sg Cp Aq Pi |
| 16 | Vishakha | 200°00′ | Li 20°00′ | Ar Ta Ge Cn |
| 17 | Anuradha | 213°20′ | Sc 3°20′ | Le Vi Li Sc |
| 18 | Jyeshtha | 226°40′ | Sc 16°40′ | Sg Cp Aq Pi |
| 19 | Mula | 240°00′ | Sg 0°00′ | Ar Ta Ge Cn |
| 20 | Purvashadha | 253°20′ | Sg 13°20′ | Le Vi Li Sc |
| 21 | Uttarashadha | 266°40′ | Sg 26°40′ | Sg Cp Aq Pi |
| 22 | Shravana | 280°00′ | Cp 10°00′ | Ar Ta Ge Cn |
| 23 | Dhanishtha | 293°20′ | Cp 23°20′ | Le Vi Li Sc |
| 24 | Shatabhisha | 306°40′ | Aq 6°40′ | Sg Cp Aq Pi |
| 25 | Purva Bhadrapada | 320°00′ | Aq 20°00′ | Ar Ta Ge Cn |
| 26 | Uttara Bhadrapada | 333°20′ | Pi 3°20′ | Le Vi Li Sc |
| 27 | Revati | 346°40′ | Pi 16°40′ | Sg Cp Aq Pi |

Abhijit (28th) is excluded from all computations here.

### 10.2 Tara bala (9 taras)

Rule: count inclusively from the janma nakshatra (the Moon's nakshatra at birth) to the target nakshatra (the transit Moon's, or any planet's), then reduce mod 9. Source: muhurta tradition. The exact verse (e.g., Muhurta Chintamani) was **not located**, so the citation is UNVERIFIED. The 9 names and order are consistent across the secondary sources consulted.

```
c = ((nak_target − nak_janma) mod 27) + 1         // 1..27
r = ((c − 1) mod 9) + 1                            // 1..9
```

| r | Tara | Alt. names | Classification (informational) |
|---|---|---|---|
| 1 | Janma | – | mixed |
| 2 | Sampat | – | favourable |
| 3 | Vipat | – | unfavourable |
| 4 | Kshema | – | favourable |
| 5 | Pratyari | Pratyak | unfavourable |
| 6 | Sadhana | Sadhaka | favourable |
| 7 | Naidhana | Vadha | unfavourable |
| 8 | Mitra | – | favourable |
| 9 | Parama Mitra | Ati-mitra | favourable |

---------------------------------------------------------------------------------------------------

## 11. Avasthas

### 11.1 Baladi (age) avasthas

**[VERIFIED BPHS 45.3]**: "Infant, youthful, adolescent, old and dead are the states of the Grahas, placed in the ascending order at the rate of six degrees in odd Rasis. In the case of even Rasis this arrangement is in reverse order." **[VERIFIED PVR Table 35]** gives the explicit degree table, with "Saisava" as the name for Bala.

| d in sign | Odd sign | Even sign | Result fraction (BPHS 45.4) |
|---|---|---|---|
| [0, 6) | Bala | Mrita | Bala ¼ |
| [6, 12) | Kumara | Vriddha | Kumara ½ |
| [12, 18) | Yuva | Yuva | Yuva full |
| [18, 24) | Vriddha | Kumara | Vriddha "negligible" |
| [24, 30) | Mrita | Bala | Mrita nil |

```
k = floor(d / 6)  (0..4);  name = isOdd(sign) ? BALADI[k] : BALADI[4 − k]
```

This applies to all 9 grahas (PVR Table 35 does not exclude the nodes). Using it for nodes is **[IMPL]**. BPHS's "Grahas" here is ambiguous.

### 11.2 Jagradadi (alertness) avasthas

**[VERIFIED BPHS 45.5]**: "If a Grah is in its own Rasi, or in exaltation, it is said to be in a state of awakening. In the Rasi of a friend or of a neutral it is in dreaming state, while in an enemy's Rasi or in debilitation it is in a state of sleeping." This matches **[VERIFIED PVR §15.4.2]**.

```
lab = dignity(p, λ)           // §2.4, using dignity.relationshipMode
JAGRAT   if lab in {EXALTED, MOOLATRIKONA, OWN} or sign == EXALT_SIGN[p]
SWAPNA   if lab in {GREAT_FRIEND, FRIEND, NEUTRAL}
SUSHUPTI if lab in {ENEMY, GREAT_ENEMY, DEBILITATED}
UNDEFINED if lab == NONE (nodes outside their dignity signs)   [IMPL]
```

- "Exaltation" here is **sign-level** (BPHS says "in exaltation [Rasi]"). The Moon anywhere in Ta and Mercury anywhere in Vi are JAGRAT even when §2.4 labels them MT or OWN.
- Friend/neutral follow `dignity.relationshipMode`. The default is compound, per PVR §3.4.3 as cited in §2.4.

Deeptadi and the other avasthas (BPHS 45.7-18) are out of scope for this spec.

---------------------------------------------------------------------------------------------------

## 12. Graha yuddha (planetary war)

Sources: **[VERIFIED BPHS 27.20]** says only that the shadbala difference is transferred to the victor (shadbala spec). BPHS names no victor rule. **[VERIFIED BS 17.1-12]**: kinds of conjunction (bheda, ullekha, amshumardana, apasavya); a planet that is "southern … of unsteady light … dim" is defeated (17.9); a planet with a "large, bright, shining disc" wins "even if it is the southern one" (17.10); equal brightness means samagama, not war (17.11). Footnote 7 adds that Venus is generally victorious, north or south, "per the Surya and Paulisa Siddhantas" (SS itself UNVERIFIED).

```
participants: {MA, ME, JU, VE, SA} only (Sun, Moon, Rahu, Ketu never)          // BS 17 context; modern consensus (secondary)
war(a,b) iff  angularSeparation(λ_a, λ_b) < yuddha.maxSeparationDeg  (default 1.0°, strict)
            where angularSeparation = |((λ_a − λ_b + 180) mod 360) − 180|  (ayanamsa-independent)
winner by yuddha.winnerRule:
  northernLatitude (default): larger geocentric ecliptic latitude β (true of date, SE calc_ut lat) wins;
                              if |β_a − β_b| < 1e-9° fall back to brightness [IMPL]
  brightness:                 smaller apparent visual magnitude (SE pheno_ut attr[4]) wins
  latitudeVenusAlwaysWins:    if VE participates VE wins, else northernLatitude
```

- Default rationale: "northern wins" is the base rule in BS 17.9 and is the commonly cited Varahamihira/SS rule. The brightness override (BS 17.10) is offered as a setting. The 1° threshold has no verified classical source here (UNVERIFIED; modern consensus per secondary sources).
- Three or more planets mutually within 1° are evaluated pairwise. Every pair is reported.
- Output per pair: `{a, b, separationDeg, latA, latB, magA, magB, winner, rule}`.

---------------------------------------------------------------------------------------------------

## 13. Reference test vectors

Provenance tags: **[PUB-x]** = published value (source given). **[SCRIPT]** = computed by this spec's reference scripts (see §0.1) from the rules above. Angle tolerance for pure-function vectors with given inputs: ±1″ (exact arithmetic expected). End-to-end vectors (C-A, C-B, C-C) depend on sunrise and ascendant, so the tolerances are stated there.

### T-DG: Dignity labels (default settings unless stated)

T-DG-01..16 [SCRIPT]. Placement context for the relationship lookup: SU Le, MO Ta, MA Ar, ME Vi, JU Sg, VE Li, SA Aq, with the tested planet moved to λ. None of these reach the relationship branch except where noted.

| # | Planet | λ (abs °) | Expected | Edge being tested |
|---|---|---|---|---|
| 01 | MO | 33.0 | MOOLATRIKONA | MO Ta 3° boundary goes to MT |
| 02 | MO | 32.9999 | EXALTED | below 3° |
| 03 | ME | 165.0 | MOOLATRIKONA | ME Vi 15° boundary |
| 04 | ME | 164.9999 | EXALTED | |
| 05 | ME | 170.0 | OWN | Vi 20° boundary goes to own |
| 06 | SU | 140.0 | OWN | Le 20° boundary |
| 07 | SU | 139.9999 | MOOLATRIKONA | |
| 08 | SA | 0.0 | DEBILITATED | 0° Aries |
| 09 | JU | 95.0 | EXALTED | deep exaltation point |
| 10 | VE | 150.0 | DEBILITATED | Vi 0° |
| 11 | MA | 12.0 | OWN | Ar 12° boundary |
| 12 | MA | 11.9999 | MOOLATRIKONA | |
| 13 | JU | 250.0 | OWN | Sg 10° |
| 14 | VE | 195.0 | OWN | Li 15° |
| 15 | SA | 320.0 | OWN | Aq 20° |
| 16 | SA | 300.0 | MOOLATRIKONA | Aq 0° |
| 17 | MO | 45.0, `exaltationScope=wholeSign` | EXALTED | variant |
| 18 | KE | 220.0 (Sc), `nodeScheme=bphs47` | EXALTED | exalt beats own |
| 19 | RA | 70.0 (Ge), `nodeScheme=pvr` | EXALTED | |
| 20 | RA | 70.0 (Ge), `nodeScheme=bphs47` | MOOLATRIKONA | |

T-DG-21..27, Lord Rama chart [PUB-PVR §3.4, Examples 4–5, Exercises 5–6, for the compound relations]. Sign placements: SU Ar, MO Cn, MA Cp, ME Ta, JU Cn, VE Pi, SA Li. These placements are the classical Rama chart and are consistent with every temporal-friend list PVR derives. Expected dignities (default) [SCRIPT]: SU EXALTED, MO OWN, MA EXALTED, ME GREAT_FRIEND (in Ta: VE is a natural F of ME and VE is 11th from ME), JU EXALTED, VE EXALTED, SA EXALTED.

### T-RL: Relationships, Rama chart (panchadha) [PUB-PVR for rows SU, MO, VE and JU; SCRIPT for all]

| p | SU | MO | MA | ME | JU | VE | SA |
|---|---|---|---|---|---|---|---|
| SU | – | GF | GF | F | GF | N | GE |
| MO | GF | – | E | GF | E | E | F |
| MA | GF | N | – | GE | N | F | F |
| ME | GF | N | E | – | F | GF | E |
| JU | GF | N | N | N | – | **GE** | F |
| VE | N | GE | F | GF | E | – | N |
| SA | GE | N | N | N | F | N | – |

**PVR erratum:** PVR's answer to Exercise 6 says Venus is a "neutral planet in natural relationship" to Jupiter and becomes "enemy". His own Table 7, and BPHS 3.55 applied to Jupiter (MT Sg; Li is the 11th → enemy; Ta is the 6th → enemy), make Venus a natural **enemy** of Jupiter. So JU→VE = **GREAT_ENEMY** is correct. Do not encode PVR's "enemy".

Tatkalika spot checks [SCRIPT]: (sign p, sign q) → (Ar, Ar) E; (Ar, Ta) F; (Ar, Cn) F; (Ar, Le) E; (Ar, Li) E; (Ar, Sg) E; (Ar, Cp) F; (Ar, Pi) F; (Pi, Ar) F; (Pi, Vi) E.

### T-GD: Whole-sign graha drishti [SCRIPT]

| Planet in | Target sign | Expected |
|---|---|---|
| MA Ar | Cn (4th) | true |
| MA Ar | Sc (8th) | true |
| MA Ar | Le (5th) | false |
| JU Pi | Cn (5th) | true |
| JU Pi | Sc (9th) | true |
| SA Cp | Pi (3rd) | true |
| SA Cp | Li (10th) | true |
| SA Cp | Ta (5th) | false |
| SU Aq | Le | true |
| VE Le | Sc | false |
| RA Ta, default | Sc | true |
| RA Ta, default | Vi | false |
| RA Ta, `jupiterLike` | Vi | true |
| any | own sign | false |

### T-SD: Sputa drishti, virupas [SCRIPT; Jupiter rows depend on the UNVERIFIED +45 reading]

| δ | General (SU/MO/ME/VE) | MA | JU | SA |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |
| 30 | 0 | 0 | 0 | 0 |
| 45 | 7.5 | 7.5 | 7.5 | 30 |
| 60 | 15 | 15 | 15 | 60 |
| 75 | 30 | 37.5 | 30 | 52.5 |
| 90 | 45 | 60 | 45 | 45 |
| 105 | 37.5 | 45 | 52.5 | 37.5 |
| 120 | 30 | 30 | 60 | 30 |
| 135 | 15 | 15 | 45 | 15 |
| 150 | 0 | 0 | 30 | 0 |
| 150.5 | 1 | 1 | 1 | 1 |
| 165 | 30 | 30 | 30 | 30 |
| 180 | 60 | 60 | 60 | 60 |
| 195 | 52.5 | 60 | 52.5 | 52.5 |
| 210 | 45 | 60 | 45 | 45 |
| 225 | 37.5 | 45 | 52.5 | 37.5 |
| 240 | 30 | 30 | 60 | 30 |
| 255 | 22.5 | 22.5 | 45 | 45 |
| 270 | 15 | 15 | 30 | 60 |
| 285 | 7.5 | 7.5 | 7.5 | 30 |
| 300 | 0 | 0 | 0 | 0 |
| 330 | 0 | 0 | 0 | 0 |

### T-RD: Rasi drishti

The full 12-row table in §5 is the expected output [SCRIPT from the BPHS 8.1-3 rule]. Additional checks: Ar→Ta false (adjacent fixed); Ta→Ar false (adjacent movable is Ar, since Ta−1 = Ar); Ta→Ge false (a fixed sign does not aspect a dual sign); Le→Cn false; Le→Ar true; Ge→Ge false; Pi→Ge true.

### T-CK: Chara karakas

| # | Input | Expected | Prov. |
|---|---|---|---|
| CK-01 | SU 9Sg36, MO 15Le29, MA 13Ar40, ME 21Sc00, JU 2Aq06, VE 17Sg42, SA 9Sc41, RA 14Ge30; scheme eight | ME AK, VE AmK, RA BK (adv 15°30′), MO MK, MA PiK, SA PK, SU GK, JU DK | [PUB-PVR §8.5, answer to Ex. 11]; SCRIPT agrees |
| CK-02 | same, `sevenNoPitri` | ME AK, VE AmK, MO BK, MA MK, SA PK, SU GK, JU DK | [SCRIPT] |
| CK-03 | advancements only: RA in-sign 1°43′ (adv 28°17′), ME 25°18′, MO 20°28′, VE 17°21′, MA 13°51′, SU 12°47′, JU 5°40′, SA 2°28′ | RA AK, ME AmK, MO BK, VE MK, MA PiK, SU PK, JU GK, SA DK | [PUB-PVR Table 14]. PVR's table prints "Venus" twice; the 2°28′ row must be Saturn, the only remaining planet. |
| CK-04 | SU 10.5, MO 40.5, MA 75.0, ME 100.0, JU 130.25, VE 200.1, SA 250.0, RA 330.0 | RA AK (adv 30), VE AmK, MA BK, SU+MO **MK (shared)**, PiK **vacant**, JU PK, ME+SA **GK (shared)**, DK **vacant** | [SCRIPT] tie + Rahu at 0° of sign |
| CK-05 | Chart C-A (below) mean node | SU AK, JU AmK, RA BK, VE MK, SA PiK, ME PK, MA GK, MO DK | [SCRIPT] |
| CK-06 | Chart C-B, mean node | VE AK, JU AmK, MO BK, MA MK, RA PiK, ME PK, SA GK, SU DK | [SCRIPT] |
| CK-07 | Chart C-C, mean node | MO AK, RA AmK, SA BK, SU MK, ME PiK, VE PK, MA GK, JU DK | [SCRIPT] |
| CK-08 | Chart C-C, **true** node | **RA AK**, MO AmK, SA BK, SU MK, ME PiK, VE PK, MA GK, JU DK | [SCRIPT] node type flips AK |
| CK-09 | Chart C-C, `sevenNoPitri` | MO AK, SA AmK, SU BK, ME MK, VE PK, MA GK, JU DK | [SCRIPT] |
| CK-10 | Chart C-A, `sevenNoPitri` | SU AK, JU AmK, VE BK, SA MK, ME PK, MA GK, MO DK | [SCRIPT] |

### T-AR: Arudha padas

| # | Input | Expected A1..A12 | Prov. |
|---|---|---|---|
| AR-01 | Lagna Vi; ME Pi, VE Pi, SU Pi, MA Ar, JU Ar, SA Ar, MO Ge; co-lords resolved MA (Sc), SA (Aq) | Ge, Le, Vi, Le, Ar, Ge, Ta, Cp, Cp, Vi, Ta, Li | [PUB-PVR §9.2 Example 29, Chart 1]; SCRIPT agrees |
| AR-02 | Chart C-A, `parashariSingle` | Vi, Le, Ar, Ge, Ta, Cp, Cp, Le, Li, Sg, Ta, Le | [SCRIPT] |
| AR-03 | Chart C-A, `exceptions=none` | Vi, Le, Cn, Ge, Ta, Ar, Cp, Le, Cp, Sg, Ta, Le | [SCRIPT] |
| AR-04 | Chart C-B, `parashariSingle` | Vi, Ar, Cp, Cn, Cn, Vi, Li, Sg, Ge, Aq, Pi, Ar | [SCRIPT] |
| AR-05 | Chart C-C, `parashariSingle` | Sg, Aq, Pi, Li, Ar, Sg, Sg, Aq, Le, Ar, Ge, Ta | [SCRIPT] |

Upapada (`arudha.upapadaHouse`) [SCRIPT]:
- AR-01 chart (Vi lagna, even): `twelfth` gives UL = Li; `byLagnaParity` gives UL = A2 = Le.
- C-C (Ar lagna, odd): both settings give UL = Ta.
- C-A (Ta lagna, even, `parashariSingle`): `twelfth` gives Le; `byLagnaParity` gives A2 = Le. They coincide here.

Single-pada vectors (house sign H, lord's sign L → expected, and the `none` result) [SCRIPT]:

| H | L | bphs | none | Edge being tested |
|---|---|---|---|---|
| Ar | Ar | Cp | Ar | lord in 1st → pada = 1st → 10th |
| Ar | Li | Cp | Ar | lord in 7th → pada 1st → 10th |
| Ar | Cn | Cn | Li | lord in 4th → pada 7th → 4th (= lord's sign; BPHS 29.4-5 last clause) |
| Ar | Cp | Cn | Li | lord in 10th → pada 7th → 4th |
| Ar | Ta | Ge | Ge | normal |
| Ar | Pi | Aq | Aq | normal (wrap) |
| Vi | Vi | Ge | Vi | |
| Vi | Pi | Ge | Vi | |
| Vi | Sg | Sg | Pi | |
| Vi | Ge | Sg | Pi | |
| Cn | Le | Vi | Vi | |
| Aq | Sc | Ta | Le | lord in 10th from H → raw pada Le = 7th from Aq → 10th from Le = Ta (= 4th from H) |

Co-lord selection (`pvrStrength`) [PUB-PVR §15.5.1 worked examples]:

| # | Situation | Expected lord |
|---|---|---|
| CL-01 | SA in Pi with MA and SU; RA in Ar with JU (Aq) | SA (rule 1: 2 vs 1) |
| CL-02 | SA in Ge with ME; RA in Ar; MA in Le; JU in Ta (Aq) | SA (rule 2: ME + dispositor ME = 2 vs RA: dispositor MA aspects Ar from Le = 1) |
| CL-03 | SA in Li, RA in Cn, tie after rules 1–2 (Aq) | SA (rule 3: exalted) |
| CL-04 | MA in Ge, KE in Aq, tie after 1–3 (Sc) | MA (rule 4: dual > fixed) |
| CL-05 | MA 23Li17, KE 5Cn54, tie after 1–4 (Sc) | KE (rule 5: 24°06′ > 23°17′) |
| CL-06 | SA in Aq, RA elsewhere (Aq) | RA (rule 0) |
| CL-07 | MA with 2 other planets, KE with 1 (Sc); SA alone, RA with 1 other (Aq) | Sc → MA, Aq → RA [PUB-PVR Exercise 12 hint] |

### T-SL: Special lagnas (time inputs given directly; ghatiUnit civil24min)

| # | Input | Expected | Prov. |
|---|---|---|---|
| SL-01 | Sunrise 6:37, birth 19:23 (Δ = 766 min), S0 = 294°17′ | HL = Aq 17°17′ | [PUB-PVR Example 8] |
| SL-02 | same | GL = Vi 21°47′ | [PUB-PVR Example 9] |
| SL-03 | same | BL = Le 05°47′ | [SCRIPT]. PVR Example 7's "Pi 10°17′" is an erratum (§8) |
| SL-04 | Sunrise 1961-05-27 06:19:18, birth 1961-05-28 03:11:48 (Δ = 1252.5 min), S0 = Ta 12°11′ | HL = Aq 08°26′ | [PUB-PVR Exercise 8 answer] |
| SL-05 | same | GL = Vi 17°48.5′ (Vi 17°48′30″) | [PUB-PVR Exercise 8 answer] |
| SL-06 | Moon 13Li06, Asc 25Vi05 | SL = Pi 18°47′ | [PUB-PVR Example 10] |
| SL-07 | Moon 15Le29, Asc 14Sc19 | SL = Cp 12°22′ | [PUB-PVR Exercise 10 answer]; SCRIPT agrees |
| SL-08 | S0 = 359.5°, Δ = 1 min | HL = Ar 00°00′00″ (wrap) | [SCRIPT] |
| SL-09 | S0 = 359.5°, Δ = 24 min | GL = Ar 29°30′ (exactly +30°) | [SCRIPT] |
| SL-10 | S0 = 10°, Δ = 1440 min | BL = Ar 10°00′ (12 signs = full circle) | [SCRIPT] |
| SL-11 | Moon 120.0 (Magha start), Asc 100.0 | SL = 100.0 (Cn 10°00′) | [SCRIPT] boundary f = 0 |
| SL-12 | Moon 126.6666666667 (mid-Magha), Asc 100 | SL = Cp 10°00′ | [SCRIPT] |

Varnada (sign-only) [SCRIPT, reviewer script `rev/vl.py`]. Lagna sign and HL sign, with `addSubBy` + `finalCountBy`:

| Lagna | HL | signParity + lagnaParity (**default**) | signParity + resultParity | countParity + lagnaParity | countParity + resultParity (`bphsLiteral`) |
|---|---|---|---|---|---|
| Ar | Ar | Ta | Aq | Ta | Aq |
| Ar | Le | Vi | Li | Vi | Li |
| Ar | Ta | Cp | Ge | Pi | Ar |
| Ta | Ta | Ge | Ge | Ge | Ge |
| Ta | Cn | Le | Le | Le | Le |
| Ge | Sc | Ta | Aq | Sc | Le |
| Cn | Aq | Aq | Aq | Le | Le |
| Vi | Li | Ar | Ar | Aq | Aq |
| Li | Li | Ta | Aq | Ta | Aq |
| Sc | Ar | Sg | Sg | Li | Li |
| Cp | Pi | Sg | Sg | Sg | Sg |
| Aq | Vi | Cn | Sg | Vi | Li |
| Pi | Pi | Aq | Aq | Aq | Aq |
| Le | Sg | Ta | Aq | Ta | Aq |
| Ar | Pi | Pi | Ar | Ta | Aq |
| Ta | Aq | Ar | Ar | Ge | Ge |
| Cn | Li | Aq | Aq | Sg | Sg |
| Sg | Cn | Pi | Ar | Vi | Li |
| Pi | Ge | Aq | Aq | Sg | Sg |

The rows Ar/Pi, Ta/Aq and Sg/Cn exercise the zero-difference → 12 rule ([IMPL], UNVERIFIED) under signParity. Hand check of Ge/Sc in the default column: Ge (odd) count 3, Sc (even) count 5. The parities differ, so r = 2. Lagna Ge is odd, so count 2 from Ar, giving Ta.

Pranapada [SCRIPT]. Sun at birth, Δ in minutes:

| Sun | Δ | Expected PP |
|---|---|---|
| 10.0 (Ar, movable) | 0 | Ar 10°00′ |
| 40.0 (Ta, fixed) | 0 | Cp 10°00′ (+240) |
| 70.0 (Ge, dual) | 0 | Li 10°00′ (+120) |
| 10.0 | 6.0 (15 vighatis) | Ta 10°00′ (+30) |
| 10.0 | 3.0 | Ar 25°00′ |
| 355.0 (Pi, dual) | 7.5 | Vi 02°30′ |

### T-UP: Sun-based upagrahas

| # | Sun | Dhuma | Vyatipata | Parivesha | Indrachapa | Upaketu | Prov. |
|---|---|---|---|---|---|---|---|
| UP-01 | 9Sg36 | Ar 22°56′ | Pi 07°04′ | Vi 07°04′ | Li 22°56′ | Sc 09°36′ | [PUB-PVR Example 6] (Dhuma, Vyatipata, Parivesha, Indrachapa); Upaketu [SCRIPT] |
| UP-02 | 13Ta19 | Vi 26°39′ | Li 03°21′ | Ar 03°21′ | Pi 26°39′ | Ar 13°19′ | [PUB-PVR Exercise 7 answer] for the first four. **PVR's printed Upaketu "19°1′ Sc" is an erratum**; the rule gives Sun − 30° = Ar 13°19′ [SCRIPT] |
| UP-03 | C-A Sun Cn 27°59′20″ | Sg 11°19′20″ | Cn 18°40′40″ | Cp 18°40′40″ | Ge 11°19′20″ | Ge 27°59′20″ | [SCRIPT] |
| UP-04 | C-B Sun Ge 00°07′25″ | Li 13°27′25″ | Vi 16°32′35″ | Pi 16°32′35″ | Ar 13°27′25″ | Ta 00°07′25″ | [SCRIPT] |
| UP-05 | C-C Sun Sg 16°30′57″ | Ar 29°50′57″ | Pi 00°09′03″ | Vi 00°09′03″ | Li 29°50′57″ | Sc 16°30′57″ | [SCRIPT] |

Portion lords: T-PL-01..28 are the four 7×8 tables in §9.2 [SCRIPT]. The `afterSaturn` tables were checked cell by cell against [PUB-PVR Table 10]. PVR's worked example: Thursday night, night from 18:00 to 06:00 → Jupiter's part is the 4th part, 22:30–24:00, and Yamaghantaka rises at the middle, 23:15 [PUB-PVR §4.3].

### T-NK: Nakshatra / pada / navamsa [SCRIPT]

| # | λ | nak (1-based) | pada | navamsa |
|---|---|---|---|---|
| 01 | 0 | 1 Ashvini | 1 | Ar |
| 02 | 3.3333333 | 1 | 1 | Ar |
| 03 | 3.33333333334 | 1 | 2 | Ta |
| 04 | 13.3333333333 | 1 | 4 | Cn |
| 05 | 13.333333333334 | 2 Bharani | 1 | Le |
| 06 | 119.9999 | 9 Ashlesha | 4 | Pi |
| 07 | **120.0** | **10 Magha** | **1** | **Ar** (exact boundary goes to the later segment. Both the naive and the canonical forms give 10 here) |
| 08 | 359.9999 | 27 Revati | 4 | Pi |
| 09 | 93.983569 (C-A Moon) | 8 Pushya | 1 | Le |
| 10 | 317.748576 (C-B Moon) | 24 Shatabhisha | 4 | Pi |
| 11 | 199.470529 (C-C Moon) | 15 Swati | 4 | Pi |
| 12 | 93.33333333333333 (float64 of Cn 3°20′) | **8 Pushya** | 1 | Le (the naive `floor(λ/(360/27))` gives 7/Punarvasu; the canonical multiply-first form is required) |
| 13 | 186.66666666666666 (float64 of Li 6°40′) | **15 Swati** | 1 | Sg (the naive form gives 14/Chitra) |

Tara [SCRIPT]: janma = Ashvini (1). Target nakshatra n = 1..27 → c = n. Taras: 1 Janma, 2 Sampat, 3 Vipat, 4 Kshema, 5 Pratyari, 6 Sadhana, 7 Naidhana, 8 Mitra, 9 Parama Mitra, 10 Janma, 11 Sampat, … , 18 Parama Mitra, 19 Janma, … , 27 Parama Mitra. Wrap cases: janma 24 (Shatabhisha) → target 4 (Rohini): c = 8, Mitra. Janma 8 → target 6: c = 26, Mitra. Janma 15 → target 1: c = 14, Pratyari.

### T-AV: Avasthas [SCRIPT unless noted]

Baladi:

| λ | Expected | Note |
|---|---|---|
| 0 | Bala | odd |
| 5.9999 | Bala | |
| 6 | Kumara | boundary |
| 12 | Yuva | |
| 18 | Vriddha | |
| 24 | Mrita | |
| 29.9999 | Mrita | |
| 30 | Mrita | even sign, 0° |
| 35.99 | Mrita | |
| 36 | Vriddha | |
| 59.9999 | Bala | |
| Cn 23° (113) | Kumara | [PUB-PVR §15.4.1] |
| Li 19° (199) | Vriddha | [PUB-PVR] |
| Sg 14° (254) | Yuva | [PUB-PVR] |
| Pi 27° (357) | Bala (Saisava) | [PUB-PVR] |

Jagradadi (default panchadha):
- C-A: MO (own Cn) JAGRAT. SU (in Cn, compound NEUTRAL) SWAPNA. ME, VE, SA (Cn, GREAT_ENEMY) SUSHUPTI.
- C-C: SA (Ar, debilitated) SUSHUPTI.
- T-DG-03 ME at Vi 15° (MT, exaltation sign) JAGRAT.
- MO at Ta 20° (MT) JAGRAT.

### T-GY: Graha yuddha [SCRIPT, pyswisseph, geocentric, Lahiri sidereal λ; latitudes and magnitudes from SE]

| # | UT instant | Pair | Sep (°) | β_a | β_b | mag_a | mag_b | northernLatitude | brightness |
|---|---|---|---|---|---|---|---|---|---|
| GY-01 | 2020-12-21 18:00 | JU, SA | 0.001603 | −0.480279 | −0.378506 | −1.98 | +0.68 | **SA** | **JU** |
| GY-02 | 2017-10-05 12:00 | MA, VE | 0.122392 | +1.170225 | +1.371747 | +1.82 | −3.91 | VE | VE |
| GY-03 | 2016-08-27 22:00 | VE, JU | 0.020225 | +1.167496 | +1.100297 | −3.88 | −1.68 | VE | VE |
| GY-04 | 2023-03-02 12:00 | VE, JU | 0.265865 | −0.605917 | −1.107113 | −3.94 | −2.09 | VE | VE |
| GY-05 | 2024-08-14 12:00 | MA, JU | 0.069546 | −0.389589 | −0.693972 | +0.81 | −2.17 | **MA** | **JU** |

Negative checks: the C-A, C-B and C-C natal charts have **no** yuddha pairs (no two of MA..SA within 1°). A SU–ME pair within 1° is never yuddha.

### End-to-end charts (C-A, C-B, C-C) [SCRIPT]

Settings: pyswisseph 2.10.03, `SIDM_LAHIRI`, `FLG_SWIEPH|FLG_SIDEREAL`, mean node unless stated. Ascendant = `houses_ex(..., FLG_SIDEREAL).ascmc[0]`. Sunrise and sunset come from `rise_trans(CALC_RISE / CALC_SET)` with SE defaults (upper limb, with refraction), pressure 1013.25 hPa, temperature 10 °C, altitude 0.

Tolerances: planet and ascendant values ±1″ (same engine). Values that depend on sunrise (BL, HL, GL, PP and all time-based upagrahas) must match to ±2″ when the implementation uses the **same** sunrise instants. When the panchanga spec's sunrise convention differs, compare using the sunrise times printed here.

**C-A**: 1947-08-15 00:00:00 IST (UTC+5:30), New Delhi 28.6139 N 77.2090 E. JD_UT 2432412.270833.
- Sunrise 1947-08-14 05:49:03, sunset 19:02:21, next sunrise 08-15 05:49:36 (local).
- Vedic weekday **Thursday**, **night** birth.
- SU Cn 27°59′20″, MO Cn 03°59′01″, MA Ge 07°27′22″, ME Cn 13°40′27″, JU Li 25°52′40″, VE Cn 22°33′40″, SA Cn 20°28′23″, RA (mean) Ta 05°04′11″ (true Ta 05°44′45″), KE Sc 05°04′11″. ASC Ta 07°43′56″.
- Dignity (panchadha): SU NEUTRAL, MO OWN, MA NEUTRAL, ME GREAT_ENEMY, JU NEUTRAL, VE GREAT_ENEMY, SA GREAT_ENEMY. Naisargika mode: SU FRIEND, MO OWN, MA ENEMY, ME ENEMY, JU ENEMY, VE ENEMY, SA ENEMY.
- Karakas: CK-05. Arudhas: AR-02.
- Δ = 1090.9356 min. S0 = Cn 27°15′40″ (117.261157°). BL Ar 29°59′42″, HL Aq 02°43′44″, GL Ta 10°55′50″, SL Ta 25°17′19″, PP (Sun at birth) Vi 22°40′01″, PP (`sunAt=sunrise`) Vi 21°56′21″. Varnada (Ta lagna, Aq HL): default signParity+lagnaParity **Ar** (zero difference → 12, counted backward from Pi); signParity+resultParity Ar; countParity (either final rule) Ge.
- Night lords (Thu, `bphsEighth`): MO MA ME JU VE SA SU –. Saturn part = 6th: 01:46:53–03:07:48.
  - Gulika (start, default) = Mandi (start, default) = **Ge 04°35′45″**.
  - Gulika `middle` (02:27:20) = Ge 13°48′26″. `end` = Ge 22°43′07″.
  - Kaala (middle): `bphsEighth` 7th part 03:48:15 → Cn 01°26′49″; `afterSaturn` 8th part 05:09:09 → Cn 18°42′36″.
  - Mrityu (middle) 21:03:43 → Pi 10°56′56″. Ardhaprahara (middle) 22:24:37 → Ar 08°58′02″. Yamaghantaka (middle) 23:45:32 → Ta 03°42′10″. These three are the same in both schemes.
- Moon nakshatra Pushya pada 1, navamsa Le. Baladi: SU Bala, MO Mrita, MA Kumara, ME Yuva, JU Mrita, VE Kumara, SA Kumara.
- Rasi aspects of lagna sign Ta: Cn, Li, Cp.

**C-B**: 1990-06-15 10:30:00 IST, Mumbai 19.0760 N 72.8777 E. JD_UT 2448057.708333.
- Sunrise 06:00:37, sunset 19:17:04, next sunrise 06-16 06:00:45.
- Vedic weekday **Friday**, day birth.
- SU Ge 00°07′25″, MO Aq 17°44′55″, MA Pi 17°06′15″, ME Ta 11°27′54″, JU Ge 22°05′57″, VE Ar 24°42′26″, SA Cp 00°19′18″, RA (mean) Cp 15°59′10″ (true Cp 14°23′24″). ASC Cn 29°52′08″.
- Dignity (panchadha): SU FRIEND, MO FRIEND, MA GREAT_FRIEND, ME GREAT_FRIEND, JU NEUTRAL (natural E + temporal F), VE FRIEND, SA OWN.
- Karakas CK-06. Arudhas AR-04.
- Δ = 269.3833 min. S0 = Ta 29°56′42″. BL Le 07°17′27″, HL Li 14°38′12″, GL Ta 06°40′27″, SL Ta 29°04′50″, PP (birth) Ge 27°02′25″, PP (sunrise) Li 26°51′42″. Varnada (Cn lagna, Li HL): default **Aq** (signParity, either final rule); countParity (either final rule) Sg.
- Day lords (Fri, `bphsEighth`): VE SA SU MO MA ME JU –. Saturn part = 2nd: 07:40:10–09:19:43.
  - Gulika/Mandi (start) **Ge 21°44′22″**. Middle Cn 02°49′24″. End Cn 13°56′12″.
  - Kaala (middle): `bphsEighth` 10:09:30 → Cn 25°11′05″; `afterSaturn` 11:49:03 → Le 18°15′03″.
  - Yamaghantaka (middle): `bphsEighth` 16:47:44 → Li 27°57′51″; `afterSaturn` 18:27:17 → Sc 20°09′54″.
- Moon Shatabhisha pada 4, navamsa Pi.

**C-C**: 2000-01-01 12:00:00 UTC, London 51.5074 N 0.1278 W. JD_UT 2451545.0.
- Sunrise 08:06:09, sunset 16:01:36, next sunrise 01-02 08:06:04.
- Vedic weekday **Saturday**, day birth.
- SU Sg 16°30′57″, MO Li 19°28′14″, MA Aq 04°06′36″, ME Sg 08°02′10″, JU Ar 01°24′00″, VE Sc 07°42′45″, SA Ar 16°32′33″, RA (mean) Cn 11°11′15″ (true Cn 10°06′03″). ASC Ar 00°09′41″.
- Dignity (panchadha): SU NEUTRAL, MO FRIEND, MA FRIEND, ME ENEMY, JU GREAT_FRIEND, VE FRIEND, SA DEBILITATED.
- Karakas CK-07/08/09. Arudhas AR-05.
- Δ = 233.8376 min. S0 = Sg 16°21′01″. BL Aq 14°48′34″, HL Ar 13°16′08″, GL Li 08°38′50″, SL Pi 15°51′56″, PP (birth) Cn 15°42′14″, PP (sunrise) Cn 15°32′18″.
- Varnada (Ar lagna, Ar HL): **Ta** (default, `lagnaParity`) vs **Aq** (`resultParity`), under either `addSubBy`. This vector discriminates the `finalCountBy` settings. C-A and C-B discriminate the `addSubBy` settings.
- Day lords (Sat): SA first. Saturn part = 1st: 08:06:09–09:05:35. Gulika/Mandi (start) **Sg 14°33′02″** (the lagna at sunrise, which is not the Sun's longitude). Middle Sg 22°39′53″. End Cp 01°55′51″.
- Kaala (middle): `bphsEighth` 09:35:18 → Cp 12°44′41″; `afterSaturn` 10:34:44 → Aq 10°34′30″.
- Moon Swati pada 4, navamsa Pi.

Vector count summary: dignity 27, relationships 42 + 10, graha drishti 14, sputa 88, rasi drishti 12 + 7, karakas 10, arudha 5 charts (60 padas) + 12 single + 7 co-lord, special lagnas 12 + varnada 19 × 4 settings + pranapada 6, upagrahas 5 Sun-based + 56 portion cells + 3 charts × time-based, nakshatra 13 + tara 30, baladi 15, jagradadi 4, yuddha 5 + negatives.

---------------------------------------------------------------------------------------------------

## 14. Errata found in published sources (do not encode)

| Source | Location | Printed | Correct | Reason |
|---|---|---|---|---|
| PVR | §5.2 Example 7 (BL) | Pi 10°17′ | Le 05°47′ | Uses 1°/min, which contradicts his own "1 rasi / 2 h" and BPHS 5.2-3 |
| PVR | §4.4 Exercise 7 answer, Upaketu | Sc 19°1′ | Ar 13°19′ | Upaketu = Sun − 30° (BPHS 3.61-64, PVR Table 9) |
| PVR | §3.5 Exercise 6 answer (JU vs VE) | VE natural neutral → "enemy" | natural enemy → GREAT_ENEMY | PVR Table 7 and BPHS 3.55 |
| PVR | Table 14 | "Venus" listed twice | 2nd entry (2°28′) = Saturn | Only Saturn is unassigned |
| PVR | §3.3 item (3) | Mars MT "Le" | Ar | PVR Table 6, BPHS 3.51-54 |
| Sharma BPHS | 26.12 (Jupiter sputa drishti) | "+15" | +45 (adopted, UNVERIFIED) | Continuity and Jupiter's full 9th aspect (§4.2) |

## 15. UNVERIFIED items (must stay visible in UI "rule info" and in code comments)

1. JHora software defaults for: node dignities, node aspects, karaka count, Gulika/Mandi points, portion lord-less placement, Varnada final direction, ghati unit, co-lord counting details.
2. The Jupiter sputa drishti constants (+45 instead of the printed +15), and the 120–150 / 240–270 discontinuities.
3. The `jupiterLike` node aspects: classical source not located.
4. `sevenNoPitri` attribution to B.V. Raman.
5. Varnada (DISPUTED): `finalCountBy` (`lagnaParity` default vs the literal `resultParity`) and `addSubBy` attributions (B.V. Raman / Sanjay Rath via secondary sources only); the mod-12 reduction and the zero-difference → 12 rule.
6. Sree lagna classical source (PVR only).
7. Pranapada `sunAt=sunrise` variant.
8. Mandi `middle` / `end` variants (Kerala ghatika table, unofficial JHora claim).
9. Tara bala classical verse; graha yuddha 1° threshold; Surya Siddhanta victor rules (seen only via BS footnote).
10. PVR co-lord rules: whether nodes count as "planets" in rule 1, the self-dispositor in rule 2, and the final fallback.
11. Jaimini Upadesa Sutra numbering (1.1.2-4) for rasi drishti.
12. Upapada `byLagnaParity` variant (known only through the BPHS 30 translator's note).
13. The Jupiter sputa-drishti constant and the δ direction in BPHS 26.6-8 (Sharma wording reversed; see §4.2).

## 16. Source URLs

- BPHS (Sharma tr., djvu text): https://archive.org/download/ParasharaHoraSastra/BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt
- BPHS Santhanam vol. 1 (scan, not text-searchable here): https://archive.org/download/BPHSEnglish/BPHS%20-%201%20RSanthanam.pdf
- BPHS Sanskrit verse pages: https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-72 ; …/chapter-5/verse-13 ; …/chapter-5/verse-14
- PVR textbook (free PDF by author): https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf
- Brihat Samhita ch. 17 (Chidambaram Iyer): https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc228918.html
- Secondary only (not relied on for defaults): https://jagannathhora.com/?p=31549 (Gulika/Mandi), https://jagannathhora.com/graha-yuddha-planetary-war/ , https://www.barbarapijan.com/bpa/Amsha/lagna_vishesika_hora_bhava_ghati.htm (BPHS ch. 5 restatement)

## Review log

Adversarial review, 2026-12-06. The reviewer re-derived the tables and formulas from the BPHS Sharma text (archive.org djvu txt), the PVR textbook PDF, enjoylearningsanskrit.com (BPHS 5.12-5.14), wisdomlib Brihat Samhita ch. 17, and PyJHora source (secondary). Vectors were recomputed with independent throwaway scripts under `/private/tmp/claude-502/s/678853720157/scratchpad/research/rev/`: `chk.py` (charts), `rules.py` (dignity/karaka/arudha), `gy.py` (yuddha), `vl.py` (varnada), `fl.py` and `fl2.py` (float boundaries).

### Changes

1. **§0.2 exactness rule: false claim corrected.** The spec said `120/(360/27)` evaluates to `8.999999999999998`. In IEEE-754 binary64 it evaluates to exactly `9.0`, in both Python 3.14 and Node. The multiply-first rule is kept, but with a correct justification and correct examples. Example: `93.33333333333333` gives Punarvasu under the naive form and Pushya under the canonical form. The T-NK-07 note was corrected; T-NK-12 and T-NK-13 were added.
2. **§8.4 Varnada: add/subtract test was degenerate and its citation misread.** The spec's quote of BPHS 5.10-13 elided the word "Rasis" in "If both the products are odd Rasis, or even Rasis". The spec claimed that BPHS-Skt 5.13 decides add/subtract by the parity of the counts, but the cited page glosses it as the parity of the signs. Each count `cnt(s)` is always odd, so the spec's rule always added, and the "difference" branch could never run.
   - Added setting `varnada.addSubBy` = `signParity` (default) | `countParity`.
3. **§8.4 Varnada final direction: default changed from `resultParity` to `lagnaParity`, marked DISPUTED.** Under any whole-sign reading, r is always even, so `resultParity` makes the verse's "odd → from Mesh" branch unreachable and always yields an odd-numbered sign. `lagnaParity` matches the method that secondary sources attribute to B.V. Raman and Sanjay Rath (saptarishisshop.com article; PyJHora default `BV_RAMAN`). The literal reading stays available as the `bphsLiteral` preset.
   - The Varnada vector table was recomputed for all four setting combinations (19 rows).
   - The C-A, C-B and C-C Varnada values were updated: C-A Ge → **Ar**; C-B Sg → **Aq**; C-C Ta (default).
4. **§7: new setting `arudha.upapadaHouse`** (`twelfth` default | `byLagnaParity`). The BPHS 30 note reports a view in which UL is the 12th for an odd lagna and the 2nd for an even lagna. Before this change that alternative was mentioned but not exposed. Vectors were added.
5. **§4.2: δ direction note.** The Sharma wording of 26.6-8 reverses the subtraction. 26.11-12 fix it as aspected − aspecting, and the note now says so.
6. §0.3 settings table, §15 UNVERIFIED list and the §13 vector-count summary were updated to match.

### Checked and confirmed (no change)

- **Dignity data:**
  - Exaltation and debilitation degrees, and moolatrikona ranges (BPHS 3.49-54 text).
  - Node schemes: BPHS 47.34-39½ text; PVR Table 6 (Rahu Aq/Ge/Sg/Vi, Ketu Sc/Sg/Ge/Pi).
- **Relationships:**
  - Naisargika table: re-derived by hand from BPHS 3.55 for all 7 planets.
  - Tatkalika and panchadha: BPHS 3.56-58.
  - The Rama-chart T-RL matrix.
- **Aspects:**
  - Graha drishti offsets: BPHS 26.2-5.
  - The general, Saturn and Mars sputa rules against the Sharma 26.6-11 text, and every T-SD row.
  - Rasi drishti table: BPHS 8.1-5.
- **Chara karakas:** CK-01..10, recomputed.
- **Arudhas:**
  - AR-01..05 and all 12 single-pada rows, recomputed.
  - PVR §15.5.1 co-lord rules, read in the PVR text.
- **Special lagnas:**
  - BL, HL and GL rates: BPHS 5.2-8.
  - The PVR BL erratum: PVR's own steps (2) and (3) also say "minutes = degrees", contradicting his "1° per 4 minutes".
  - SL-01..12, recomputed.
  - Pranapada rule (BPHS 3.71-74) and its vectors.
- **Upagrahas:**
  - Sun-based chain and UP-01..05.
  - Day/night portion tables against PVR Table 10 and BPHS 3.66-70.
  - Gulika at start (BPHS 3.70); PVR's "Gulika middle, Maandi beginning".
- **Nakshatra, tara and avasthas:** T-NK, tara wrap cases, Baladi/Jagradadi rules and vectors (BPHS 45.3-5).
- **Graha yuddha:** GY-01..05, recomputed with pyswisseph (separations, latitudes and magnitudes match to the printed digits); BS 17.9-11 and footnote 7 content.
- **End-to-end charts C-A, C-B, C-C:** every printed value was recomputed and matches:
  - Planets, ascendant, sunrise and sunset.
  - BL, HL, GL, SL and PP.
  - Gulika/Mandi and Kaala/Mrityu/Ardhaprahara/Yamaghantaka at start, middle and end under both schemes.
  - Dignities in both modes, karakas and arudhas.

### Still open

- The Jupiter sputa constant (+45 vs the printed +15) could not be checked against Santhanam or the Sanskrit. PyJHora's BPHS-26 implementation also uses +45 (secondary).

