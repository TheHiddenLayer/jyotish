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
| SS | *Sūrya Siddhānta*, ch. 7 (Grahayuti) | Not read directly. Known only through BS ch. 17 footnote 7. Every SS claim is UNVERIFIED. |
| JS | Jaimini *Upadesa Sutras* 1.1.x | Not read directly. Every JS sutra-number claim is UNVERIFIED. |
| JHora | Jagannatha Hora software defaults | **Not inspectable here.** The program was not run. If a claim says "JHora default", it is inferred from PVR and marked UNVERIFIED unless PVR states it. JHora *output* is available only as printouts published by others (PVR-JH, MS). Note: jagannathhora.com and jagannathahora.com are *not* PVR's site (his site is vedicastrologer.org). Treat them only as secondary web sources. |
| SCRIPT | Values computed by this spec's author | Reference scripts `jm_ref.py` (pure rules from this spec) and `jm_charts.py` (pyswisseph 2.10.03, SE data files `resources/ephe`, `SIDM_LAHIRI`, `FLG_SWIEPH|FLG_SIDEREAL`). Located under `$SCRATCH/research/`. These are throwaway files and must be re-derived. The E8 additions (§6.2, §7.4, §8.7, §9.3, §9.4) were recomputed with a separate throwaway script (`e8ref.py`, `charts_e8.py`, same pyswisseph and ephemeris files), never with this repository's code. |
| PVR-JH | Chart figures in PVR (Charts 2, 15, 28, 29, 46, 75, 76) | Each figure is a Jagannatha Hora printout: a table of D1 longitudes with the chara karaka of each graha, and a varga diagram labelled with AL, UL, HL and GL. They are therefore **JHora output**, read from the images in the PDF. Page numbers are the printed ones. |
| PD | Mantreswara, *Phaladeepika*, tr. V. Subrahmanya Sastri, 2nd ed. (1950) | Full text read: archive.org item `Phaladeepika2ndEd.1950ByVSubrahmanyaSastri`, djvu text. Adhyaya XXV, slokas 1–4, p. 278. |
| PM | *Prasna Marga* Part I, tr. with notes by B.V. Raman | archive.org item `PrasnaMargaBVR`, file `Prasna Marga 1_djvu.txt`. Chapter V, notes to stanzas 14–16 ("Position of Gulika", "Mandi", "Gulika"), pp. 77–78. |
| PYJH | PyJHora, a third-party Python port that aims to reproduce JHora | Source read, never executed. `src/jhora/panchanga/drik.py` (functions `gulika_longitude`, `maandi_longitude`) and `src/jhora/const.py` (`day_rulers`, `night_rulers`) from the mirror `hardikbansal07/PyJHora-hb`, commit `6efcfc6`. `src/jhora/horoscope/chart/arudhas.py`, `house.py` and `charts.py` from the mirror `alyssNitin/PyJHora`, commit `79acd2a`. Secondary: it shows what PyJHora does, not what JHora does. |
| IDV | IndiaDivine forum, "Mandi calculation in Jhora-correct?", 24–25 Aug 2009 | Thread read. Includes a reply by P.V.R. Narasimha Rao (the JHora author) on how JHora places Māndi. Secondary. |
| MS | U.S. Bhadoriya and B. Joshi, "Astrological study of Mandi, part 1", Saptarishis Astrology, Jan 2023 | PDF read. Contains Jagannatha Hora printouts of Gulika for three Ahmedabad times (JHora output; the place's coordinates are not printed). |
| JHC | jagannathahora.com "Mandi calculator" page (not PVR's site) | Page read. Gives a worked Gulika/Māndi example with sunrise, sunset and portion times. Secondary: the site does not say the values come from the JHora program. |
| BVB | A. Writer, "Calculation and interpretation of Gulika and Mandi", notes for students of Jyotisha Bharati, Bharatiya Vidya Bhavan, Mumbai (after K.S. Charak) | Slides read on slideshare. Worked Mumbai example, 11 May 2014. Secondary. |
| TAD | timeanddate.com sun tables for Tromsø, November and December 2026 | Pages read 2026-12-07. Upper limb with refraction; whole minutes. |
| JPL-HZ | NASA/JPL Horizons API (DE441) observer tables of the Sun: airless, topocentric, the Sun's centre crossing the horizon | Not queried for this spec: the Vorkuta instants are taken as recorded in astro-core's external vector E5-VD-13 (`test/fixtures/external/E5.json`, retrieved 2026-12-07; query parameters in its `how`). |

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
| `upagraha.gulikaPoint` | `start` \| `middle` \| `end` (DISPUTED: the sources differ, §9.3.2) | 9.3 |
| `upagraha.mandiPoint` | `middle` \| `start` \| `end` \| `keralaGhatiTable` (DISPUTED, §9.3.2; default `middle` for fresh installs; was `start` before defaults epoch 1, §9.3.3) | 9.3 |
| *(preset, not a key)* `jhora` \| `pvrBook` \| `bphsSynonym` | sets the pair (`gulikaPoint`, `mandiPoint`) only | 9.3.3 |
| `upagraha.kalaVelaPoint` | `middle` \| `start` \| `end` (`end` UNVERIFIED, §15 item 16) | 9.3 |
| `avastha.deeptadiScheme` (settings unit `avastha`; full key `jaimini.avastha.deeptadiScheme`) | `bphs45` \| `phaladeepika3` (readings DISPUTED or UNVERIFIED within each scheme, §11.3.9; §15 items 17–20) | 11.3 |
| ~~`yuddha.maxSeparationDeg`~~ **removed at defaults epoch 1**: now `core.grahaYuddha.maxSeparationDeg` (astro-core §7.4.1, §7.4.8; §12 here) | was `1.0` (number) | 12 |
| ~~`yuddha.winnerRule`~~ **removed at defaults epoch 1**: now `core.grahaYuddha.victorRule` and `core.grahaYuddha.venusAlwaysWins`, mapped by the upgrade's `migrate` step (astro-core §7.4.1, §7.4.8; §12 here) | was `northernLatitude` \| `brightness` \| `latitudeVenusAlwaysWins` | 12 |
| `core.nodes.type` (consumed, owned by astro-core) | `mean` \| `true` | 6, 7 |
| `core.sunrise.definition` (consumed through `vedicDayAt`, owned by astro-core) | `hinduGeometric` \| `discCentreRefracted` \| `upperLimbRefracted` | 8.7, 9.3, 9.4 |
| `core.sunrise.pressureHPa`, `core.sunrise.temperatureC`, `core.sunrise.useElevation` (consumed through `vedicDayAt`; `useElevation` with the place elevation and, for the refracted definitions, the horizon dip of astro-core §6.1 Review log 11) | `1013.25`, `15`, `false` | 8.7, 9.3, 9.4 |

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

### 4.2 Sputa (degree-based) drishti in virupas: pointer to strength §B0.4

**Superseded by E7a (plan D19).** The single definition is strength §B0.4. Its model
`strength.drishti.specialModel = "bphsVerse"` is the literal reading of BPHS 26.6–12 that this section used to give;
the default `"bphsAdditive"` (Santhanam's notes) and `"pvrOverride"` are defined there too. The engine has one
implementation, the strength unit's `drishtiValue(a, aspecting, model)`; the former copy `sputaDrishtiVirupas` in
`src/engine/dignity.ts` is deleted, and its tests move to `drishtiValue(…, 'bphsVerse')`.

Two conventions of the old text of this section change:

1. **Bands are half-open `[lo, hi)`** (strength §B0.4: "Each band is lower-inclusive and upper-exclusive"), not
   `(lo, hi]`. A value exactly at `30·n` belongs to the band that starts there. Source: BPHS-S1 ch. 26 counts whole
   signs and drops the degrees. v. 12 (Jupiter): "If the resultant sum is 3 Rasis &c or 7 Rasis &c, halve the
   degrees etc. (ignoring Rasis) and increase it by 45. If the sum is 4 Rasis &c or 8 Rasis &c, the degrees etc.
   (ignoring Rasis) be subtracted from 60 … The sum being in conformity with others than these be treated as stated
   earlier." "n Rasis &c" is n whole signs plus any degrees, i.e. `a ∈ [30n, 30n + 30)`. Hence `a = 150°` ("5 Rasis")
   and `a = 270°` ("9 Rasis") are outside Jupiter's special bands and take the general rule: BPHS-S1 Rule 5,
   `2(150 − 150) = 0`, and Rule 6, `(300 − 270)/2 = 15`.
2. **Jupiter's constant is +45, VERIFIED** in BPHS-S1 v. 12 ("increase it by 45"). The Sharma e-text's "+15" is a
   misprint (§14 erratum stands); the UNVERIFIED tag on +45 (old text, §15 item 2) is withdrawn.

Unchanged: the direction `a = norm360(λ_aspected − λ_aspecting)` for every graha (BPHS-S1 vv. 11–12 "Deduct the
longitude of Mars [Jupiter] from that of the planet aspected"; the reversed wording of vv. 6–8 is treated as a
translation slip, strength §B0.4), and the curves inside every band.

**Superseded test values** (T-SD, §13; E8 owns that table): Jupiter at δ = 150 is **0** (was 30) and at δ = 270 is
**15** (was 30). Every other T-SD cell is unchanged under `[lo, hi)`: the curves are continuous at all other band
edges in the table (checked cell by cell against strength §B12.1b). Unit vectors: strength §B12.1b; external vectors
SD-1 to SD-18 in `test/fixtures/external/E7a.json` (SD-1 to SD-10 from the verse wording of BPHS-S1 ch. 26 vv. 9–12;
SD-11 to SD-18 printed values of Santhanam's "Speculum of Aspectual Values", pp. 258–259).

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
- **Node type:** Rahu's longitude follows the global `core.nodes.type` (mean/true). Test C-C shows that this choice **changes the AK**.
- Variant "Rahu substitutes only on a tie" (BPHS 32.1-2, first view) is not implemented. It is documented here only, to avoid inventing its exact mechanics (UNVERIFIED).

**Tie warning (`KARAKA_TIE`).** For every group G of the algorithm above with |G| ≥ 2, emit exactly one warning, in
group order (the AK group first):

| Field | Value |
|---|---|
| `code` | `KARAKA_TIE` |
| `severity` | `warning` when the group's karaka is AK (slot 0: the kārakāṃśa is then ambiguous, §6.2); `info` otherwise |
| `source` | `jaimini-misc §6.1` |
| `data.karaka` | `names[slot]`, e.g. `'AK'`, `'MK/PK'` |
| `data.planets` | the ids of G in the fixed order SU MO MA ME JU VE SA RA, joined with `,` (TS ids, e.g. `'Su,Ve'`) |
| `data.vacant` | `names[slot+1 .. slot+|G|−1]` joined with `,` (never empty, because |G| ≥ 2 and the participants never outnumber the names) |
| `data.tiePrecision` | the `karaka.tiePrecision` value |
| `message` | `<names> have the same advancement (<adv>): <both|all> are <karaka>; <vacant> <has|have> no graha (use the sthira kāraka).` Example: `Sun and Venus have the same advancement (25°30′00″): both are AK; AmK has no graha (use the sthira kāraka).` |

In the message: `<names>` are the English names (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn), Rāhu in IAST as the
screens write it (strings pass, 2026-12-08: it was `Rahu`), in the order above, joined as "A and B" or "A, B and C";
`both` when |G| = 2, else `all`; `<vacant>` joined the same way, with `has` for one name and `have` for more; `<adv>`
is the group's advancement truncated to whole arcseconds and written `D°MM′SS″` (the value that decided the tie under
`arcsecond`; under `full` all members share it bit for bit). Because the participants always number exactly
`len(names)` (8 with `eight`, 7 otherwise), `slot < len(names)` holds for every group, and no karaka name is ever
dropped off the end.

### 6.2 Kārakāṃśa (`KarakasResult.karakamsha`)

**[VERIFIED PVR §7.3.6, p. 72]** The rasi that the Atmakaraka occupies in the navamsa chart is the Karakamsa.
**[VERIFIED BPHS 33.1, Sharma tr.]** gives the same definition in a parenthesis ("the Navamsa occupied by the Atma
Karak"). Some authors call the same sign Svāṃśa; others use that word for the navāṃśa lagna. The engine reports one
sign, labelled Kārakāṃśa; it never outputs a separate Svāṃśa.

```
G_AK      = the group that received slot 0 in §6.1 (one graha, or several on an AK tie)
candidates = [ { planet: p, d9Sign: vargaSign(λ_p, 'D9', settings) }  for p in G_AK, in the order SU MO MA ME JU VE SA RA ]
karakamsha = { candidates, ambiguous: len(candidates) > 1, ruleId: 'jaimini.karakamsha.rath-pvr' }
```

- `λ_p` is the graha's **actual** sidereal longitude, Rahu included. Rahu's `30 − d` (§6.1) is used only to rank the
  karakas, never to place him in a varga. **[PUB-PVR-JH Chart 29, p. 249]**: AK Rahu at 1 Pi 12 is drawn in **Cn** in the
  navamsa; `30 − d` (28°48′ of Pi) would have put him in Pi.
- `vargaSign(·, 'D9', ·)` is the vargas module's function (vargas §2, half-open parts, multiply-first `floor(d·9/30)`),
  so the kārakāṃśa always agrees with the D9 chart the app shows. The D9 sign does not depend on
  `vargas.parivrittiOverride`: the cyclic rule `(9·s + p) mod 12` equals the BPHS navamsa for every sign.
- Rahu's longitude follows `core.nodes.type`. C-C shows the effect: AK MO (mean node) gives Pi; AK RA (true node) gives Li.
- Slot 0 is always filled, so `candidates` is never empty and `karakamsha` is always present after E8.
- On an AK tie, `ambiguous = true`, every tied graha is listed with its own navamsa (they may differ), and the
  `KARAKA_TIE` warning of §6.1 has severity `warning`. No other warning is emitted for the kārakāṃśa.
- No setting. The rule id names the tradition the definition comes from (PVR, following Sanjay Rath).

Vectors: T-KK (§13), E8.json `E8-KK-*`.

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

Published JHora output that confirms two [IMPL] details above (both in vargas; see §7.4 and T-VA):
- **Rule 1 counts the nodes.** **[PUB-PVR-JH Chart 15, Shivam Gaur D-24, p. 176]**: lagna Sc; MA alone in Cn; KE in Sg
  with RA. The printout puts AL in **Cp**, which is the result for lord KE. KE wins rule 1 (one conjoined graha, RA,
  against none) only if RA counts. If the nodes were not counted, rule 1 would tie and rule 2 would pick MA (aspected
  by ME from Aq), giving AL Pi; `parashariSingle` also gives Pi.
- **Rule 2 counts items, not distinct grahas.** **[VERIFIED PVR Example 73, pp. 249–250, Chart 29 navamsa]**: Mars (in
  Vi) is aspected by Mercury and by his dispositor, "Mercury again", and scores 2 against Ketu's 1. So ME fills two
  of the three items and counts twice. This is the reading of rule 2 above (each item counts once, items may be
  the same graha).

### 7.4 Varga ārūḍhas (`ArudhasResult.byVarga`)

**[VERIFIED PVR §9.2, p. 86]**: the arudha padas of all twelve houses are defined "in all the divisional charts", with
the same counting. **[PUB-PVR-JH]** prints AL (and UL) inside varga charts (T-VA), and those values are reproduced only
when the counting uses the varga positions of the house lord.

```
for each key V of vargas.charts (every charted varga, D1 included; computed eagerly, no setting):
  chart = vargas.charts[V]
  if V == 'D1': byVarga.D1 = the top-level ArudhaSet (same object values; not recomputed)
  else:
    lagnaSign = chart.lagnaSign
    for p in SU..KE:  S[p] = chart.positions[p].sign
                      d[p] = chart.positions[p].vargaDeg        // [0, 30), vargas §1.4
    byVarga[V] = the §7.1 algorithm with houseSign(n) = (lagnaSign + n − 1) mod 12, sign(p) = S[p],
                 §7.3 co-lords evaluated on S (rules 0–4) and on d as "degrees in sign" (rule 5), same settings
```

- Every rule of §7.1 and §7.3 reads only signs, except rule 5, which reads the advancement `d` (RA and KE: `30 − d`).
  Rules 2 and 3 use the varga signs: the dispositor is `LORD[S[p]]`, rasi aspects (§5) are between varga signs, and
  "exalted" is the sign-level test of §2.3/§2.4 applied to `S[p]`.
- Each node has its own varga position, from its own longitude. RA and KE need not be 7 signs apart in a varga
  (in the D-24 of PVR Chart 15 both are in Sg); the algorithm never assumes they are.
- `d = vargaDeg` is the app convention of vargas §1.4 (`d·N − 30·p`; proportional inside the unequal D30 parts). It
  is used **only** by co-lord rule 5. That use is **[IMPL]**, UNVERIFIED: no published varga value found here depends
  on rule 5 (in VA-04 the D-10 Aquarius co-lord is decided by rule 5, but the printed D-10 AL does not depend on it).
  It is the only rule anywhere that reads `vargaDeg`, and so the one exception to vargas §1.4 ("Do not use
  `vargaDeg` in any rule"). Rule 5 decides often in the higher vargas, so this choice is visible in `byVarga`. PYJH uses the same in-varga degree `(d·N) mod 30` but compares nodes without the `30 − d` reversal (it
  does so in D1 too, against PVR §15.5.1). Where rule 5 decides, the two disagree: Delhi 2000 D10 (T-VA, lagna Sc): MA
  (11°06′03″ in Pi) against KE (21°52′27″ in Sg, advancement 8°07′33″), tied through rules 0–4, so MA by rule 5 and
  AL **Cn**; PYJH's comparison (11°06′ < 21°52′) would pick KE and AL Cp.
- `vargaDeg` must be present for SU..KE in every charted varga. If it is absent, that is an engine invariant violation
  (`INTERNAL`), never a silent fallback.
- `ulHouse` and `ul` come from each varga's own lagna parity (`arudha.upapadaHouse = byLagnaParity`: A2 when that
  varga's lagna is an even sign). The Upapada label shown with a set always follows that set's `ulHouse`.
- `exceptionApplied`, `lordUsed` and `coLords` are reported per set, as for D1.
- Experimental and secondary-source vargas (D150 when charted, the extras of vargas §4) get arudhas like any other
  charted varga. Their UNVERIFIED/EXPERIMENTAL flags stay on the chart (vargas module); no arudha-specific warning.
- Invariant: `byVarga.D1` deep-equals the top-level `{padas, al, ul, ulHouse, coLords}`.

Vectors: T-VA (§13), E8.json `E8-VA-*`.

### 7.5 Graha ārūḍhas

Not implemented in this pass (deferred; plan SCOPE). There is no setting and no output field. The exception anchor
(own sign or occupied sign) still needs a primary source.

---------------------------------------------------------------------------------------------------

## 8. Special lagnas

Common inputs:
- `t_birth` (UT JD).
- `t_sr` = the sunrise that starts the Vedic day of t_birth, read as `day.sunrise` of `day = vedicDayAt(t_birth, geo, settings)` (§8.7, astro-core §6.4.3). A birth before today's sunrise uses the **previous** day's sunrise. **[VERIFIED PVR Exercise 8]** uses the May 27 sunrise for a 03:11 a.m. May 28 birth. When the Vedic day has no usable sunrise, §8.7 decides which values are null.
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
V = 60·G                        // vighatis since sunrise, in the §8 ghaṭī unit (G as in §8):
                                //   civil24min (default): V = Δmin * 2.5 (1 vighati = 24 s)
                                //   vedicDay: V = 60·(t_birth − t_sr)/((t_nsr − t_sr)/60) (1 vighati = 1/3600 of the Vedic day)
adv = 2·V degrees               // V/15 signs = 2V degrees
S = λ_SU at birth (pranapada.sunAt = birth, default) or at sunrise (= sunrise)
PP = norm(S + adv + {movable:0, fixed:240, dual:120}[modality(sign(S))])
```

Default `birth`: the verse says "added to Surya" without qualification. The Sun at sunrise is used only where a text says "as at sunrise" (BPHS 5.x does; 3.71-74 does not). `sunrise` is an UNVERIFIED alternative.

### 8.7 Availability: the Vedic day and the polar case

Every sunrise-dependent value of §8 reads one record, `day = vedicDayAt(t_birth, geo, settings)` (astro-core §6.4.3,
the single polar predicate; every `core.sunrise.*` leaf applies, `useElevation` with the place elevation). This module derives no sunrise, sunset or weekday of its own.
`t_sr = day.sunrise`, `t_nsr = day.nextSunrise`. By construction of `vedicDayAt`, `t_sr ≤ t_birth` when `t_sr` exists.

```
ishta    = day.flags.ishta                        // t_sr exists and t_birth < (t_nsr ?? t_sr + 1 d)
unitOK   = ghatiUnit == civil24min || day.flags.night     // vedicDay needs t_nsr
sunriseJdUt    = ishta ? t_sr : null
elapsedMinutes = ishta ? (t_birth − t_sr)·1440 : null
ghatis, bhava, hora, ghati, varnadaSign, pranapada = (ishta && unitOK) ? §8 formulas : null
sree           = always (Moon and lagna only, §8.5)
```

- `pranapada.sunAt = sunrise` uses the Sun at `t_sr`; it is covered by `ishta`.
- When `ishta && unitOK` is false, emit exactly one warning for this module's special lagnas:
  - `code: 'SUNRISE_POLAR'`, `severity: 'warning'`, `source: 'jaimini-misc §8.7'`.
  - `data.scope: 'specialLagnas'`; `data.missing`: the entries of `day.missing` joined with `,` in the order sunrise,
    sunset, nextSunrise (the encoding of strength §B3.0); `data.ghatiUnit`: the setting value.
  - `message`: `Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no <list> at
    this place.` (strings pass, 2026-12-08: the message began `Bhava, Hora`; the lagna names are IAST, as the screens
    write them. Wave 2A close, 2026-12-09: `Lagnas`, capitalised as the screens write the name.) `<list>` renders the missing events as `sunrise`, `sunset` and `next sunrise`, joined with ` or `.
    If `day.missing` is empty (not reachable: a false `ishta` or `night` flag implies a missing event), `<list>` is
    `usable sunrise`.
- Before E8 the only test was `sunrise === null`. The change: a birth whose day has a sunrise but no next sunrise
  (the last day before a polar night) now gets its special lagnas under the default `civil24min`, and a birth more
  than a day after the last sunrise gets none.

Vectors: T-PO (§13), E8.json `E8-PO-*`.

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
Inputs: day = vedicDayAt(t_birth, geo, settings) (§9.4): t_sr = day.sunrise, t_ss = day.sunset, t_nsr = day.nextSunrise.
night = t_birth >= t_ss
w = day.vara.index — the vara of the Vedic day, (n + 1 + k) mod 7 for its window n (astro-core §6.4.3), Sun=0..Sat=6.
    It is the weekday of the date the Vedic day is named for. Near the polar circles that need not be the clock date
    of t_sr: a sunrise just before the clock midnight already starts the next weekday (astro-core §6.4.3 G6, PO-05).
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

Each upagraha's longitude is the **sidereal ascendant** (same ascendant function and place as the natal lagna) at one
instant `t_u`: `TimeUpagraha = { lon: norm(asc(t_u)), instantJdUt: t_u, portion, night }`.

#### 9.3.1 The instant

With `night`, `w`, `(start, end)`, `part` and `portions` from §9.2, and `k` = the 0-based index of the upagraha's
lord in `portions`, evaluate exactly in this order (float64 JD UT, no rounding anywhere):

```
ps = start + k * part
start             → t_u = ps
middle            → t_u = ps + part / 2
end               → t_u = ps + part            // exactly; not "just before" (it is also where the next portion starts)
keralaGhatiTable  → t_u = start + (T * (end - start)) / 30        (Māndi only; T below)
portion = k + 1                                  // for keralaGhatiTable: k of SA, the portion t_u falls in
```

Kerala ghaṭikā table (Māndi only). `T` is a whole number of ghaṭikās after sunrise (day) or after sunset (night),
given for a day or night of 30 ghaṭikās and scaled in proportion to the actual length:

| Vedic weekday `w` | Sun 0 | Mon 1 | Tue 2 | Wed 3 | Thu 4 | Fri 5 | Sat 6 |
|---|---|---|---|---|---|---|---|
| `T_DAY[w]` (after sunrise) | 26 | 22 | 18 | 14 | 10 | 6 | 2 |
| `T_NIGHT[w]` (after sunset) | 10 | 6 | 2 | 26 | 22 | 18 | 14 |

- **[VERIFIED PD XXV.2, p. 278]** gives both rows, the proportional scaling for a day longer or shorter than 30
  ghaṭikās, and the night rule: the night lords start from the 5th weekday, so `T_NIGHT[w] = T_DAY[(w + 4) mod 7]`
  (an identity the table satisfies; implement the table, assert the identity in a test).
- **[VERIFIED PM ch. V, notes to stanzas 14–16, pp. 77–78]** gives the same two rows and two scaled examples: a Sunday
  of 32 ghaṭīs puts Māndi at 27.73 ghaṭīs after sunrise (26·32/30 = 27.7333…), and a Saturday night of 34 ghaṭīs at
  15.86 ghaṭīs after sunset (14·34/30 = 15.8666…; the book truncates).
- The scaling unit is always the actual day (or night) divided by 30. It does not read `specialLagna.ghatiUnit` or
  `core.time.ishtakalaGhatiUnit`.
- **Where the table falls (proved; corrects an earlier draft of this spec).** Let `w′ = w` by day and `(w + 4) mod 7`
  by night. Saturn's 0-based index is `6 − w′` under **both** `portionLordless` schemes (§9.2), and `T = 26 − 4·w′`.
  So `t_u` lies at the fraction `f = (T − 3.75·(6 − w′)) / 3.75 = (3.5 − 0.25·w′) / 3.75` of Saturn's portion:
  0.9333, 0.8667, 0.8, 0.7333, 0.6667, 0.6, 0.5333 for `w′` = 0..6. It is always strictly inside Saturn's portion and
  never at its start (0), middle (0.5) or end (1). `portion` is therefore Saturn's portion number.

#### 9.3.2 Settings and sources

| Upagraha | Portion lord | Setting | Default | Values and their sources |
|---|---|---|---|---|
| Gulika | SA | `upagraha.gulikaPoint` | `start` | `start`: **[VERIFIED BPHS 3.70]** the degree ascending at the start of Gulika's portion. `middle`: **[VERIFIED PVR §4.3, p. 44]** Gulika rises at the middle of Saturn's part. `end`: **[VERIFIED PM pp. 77–78]** Raman's note puts Gulika at the ascendant at the end of Saturn's part (Friday, 30-ghaṭī day: 7½ ghaṭīs after sunrise). |
| Māndi | SA | `upagraha.mandiPoint` | `middle` (fresh installs; §9.3.3) | `middle`: the **Jagannātha Horā convention**. Secondary evidence only (§15): PYJH `maandi_longitude` uses the middle of Saturn's part and `gulika_longitude` its start, each with a comment that "the book" says the opposite; JHC's worked example has Gulika at the start (13:36:43) and Māndi at the middle (14:18:54) of the same part; in IDV, PVR writes that JHora divides day and night into 8 equal parts and that the open choice is whether Māndi rises at the beginning or the middle of Saturn's portion. `start`: **[VERIFIED PVR §4.3, p. 44]** Maandi rises at the beginning of Saturn's part. `end`: no source located (UNVERIFIED). `keralaGhatiTable`: **[VERIFIED PD XXV.2; PM pp. 77–78]** §9.3.1. |
| Kaala | SU | `upagraha.kalaVelaPoint` | `middle` | **[VERIFIED PVR §4.3]** "Kaala rises at the middle of Sun's part". `start`: PVR fn. 9 "Some scholars suggest that Kaala rises at the beginning of Sun's part. The same thing applies to others." `end`: no source located (UNVERIFIED, §15 item 16). |
| Mrityu | MA | same key | `middle` | PVR §4.3; `start` PVR fn. 9; `end` UNVERIFIED |
| Ardhaprahara | ME | same key | `middle` | PVR §4.3; `start` PVR fn. 9; `end` UNVERIFIED |
| Yamaghantaka | JU | same key | `middle` | PVR §4.3; `start` PVR fn. 9; `end` UNVERIFIED |

- `keralaGhatiTable` is a value of `mandiPoint` only. Gulika has no table value: PM defines Gulika by the portion
  (end) and Māndi by the table, and remarks that its author treats the two as one point; PD gives the table for Māndi.
- JHora output that fixes Gulika at the **start** under a disc-centre, unrefracted sunrise: **[PUB-MS]** prints three
  JHora Gulika longitudes for Ahmedabad (T-MD MD-07..09). Each is reproduced to within 33″ by `start` with
  `core.sunrise.definition = hinduGeometric` (the engine default); `middle` is 11° to 14° away, and the two refracted
  sunrise definitions are 8′ to 66′ away.

#### 9.3.3 Defaults, presets and the defaults epoch

**Default change (D2′, through D21).** The defaults epoch 1 entry of the `jaimini` unit:

```
{ key: 'jaimini.upagraha.mandiPoint', from: 'start', to: 'middle', epoch: 1,
  rationale: 'Māndi moves from the start to the middle of Saturn\'s part of the day or night (Jagannātha Horā convention, per secondary sources); Gulika does not move. With Gulika at the start of the part, the default, Māndi no longer repeats Gulika. With Gulika at the middle, as in PVR\'s textbook, keep the current value: adopting would put Māndi on Gulika.',
  source: 'jaimini-misc §9.3' }
```

- Fresh installs get `middle`. Existing settings keep `start` until the user adopts the change in the one-time notice.
  Saved-chart snapshots are never rewritten (settings epochs, D21).
- **Who is offered it.** Every settings object stored before epoch 1 whose `mandiPoint` is `start`, whatever its
  `gulikaPoint`: a defaults-registry entry has no condition on another key yet. The change is right only for a
  Gulika-`start` user (the old defaults, preset `bphsSynonym`: one point, one repeated row). For a Gulika-`middle` user
  (preset `pvrBook`) adopting it gives Gulika = Māndi = `middle`, the duplicate this section removes; a Gulika-`end`
  user gets two distinct points either way. The rationale is therefore written to be true for every recipient: it
  says only that Māndi moves, and tells a Gulika-`middle` user to keep the current value. **Intended rule** (once
  the registry can express it): offer the change only when `gulikaPoint = start`; the rationale may then say that
  Gulika stays at the start of the part (BPHS 3.70) and that until now the Māndi row repeated Gulika.
- Adding the value `keralaGhatiTable` needs no `UPGRADES` entry (no key is added or removed).
- `gulikaPoint`, `kalaVelaPoint` and `portionLordless` keep their defaults.

**Presets.** A preset names a value pair for (`gulikaPoint`, `mandiPoint`); it is not a stored key.

| Preset | `gulikaPoint` | `mandiPoint` | Label |
|---|---|---|---|
| `jhora` (default) | `start` | `middle` | Jagannātha Horā convention, per secondary sources (§15 item 1) |
| `pvrBook` | `middle` | `start` | PVR textbook (§4.3) |
| `bphsSynonym` | `start` | `start` | One point, as in BPHS 3.70 |

- `applyUpagrahaPreset(settings, name)` returns a copy with exactly those two keys set. `upagrahaPresetOf(settings)`
  returns the preset whose pair equals the current pair, else `null` (shown as "Custom"). A `keralaGhatiTable` or
  `end` Māndi is always "Custom".
- The presets do not touch `portionLordless` or `kalaVelaPoint`. PVR's book also places the lord-less part after
  Saturn (`afterSaturn`, §9.2), and so does PYJH, but that setting never moves Gulika or Māndi (Saturn's portion is the
  same under both schemes); it moves only Kaala, Mrityu, Ardhaprahara and Yamaghantaka, and stays a separate choice.
  (This deviates from plan-fixes E8, which bundled `afterSaturn` into `pvrBook`; see the E8 report.)

**One row or two (`UpagrahasResult.gulikaEqualsMandi`).**

```
gulikaEqualsMandi = (gulikaPoint == mandiPoint)          // always present after E8
```

- It is a settings-level fact. When it is true the two `TimeUpagraha` values are identical bit for bit (same lord,
  same formula), or both null. `keralaGhatiTable` is never equal to a Gulika point, so it gives `false`.
- Defaults: `false` (Gulika start, Māndi middle). Only `bphsSynonym` (or any equal pair) gives `true`.

**Warnings.**
- `UPAGRAHA_CONVENTION` (new code of the jaimini unit), `severity: 'info'`, `source: 'jaimini-misc §9.3'`. Emitted
  once by the upagraha computation when `gulikaPoint ≠ mandiPoint` **and** the time-based upagrahas are defined (§9.4).
  - `data`: `{ gulikaPoint, mandiPoint, preset: upagrahaPresetOf(settings) }` (`preset` is `null` for a custom pair).
  - `message`: `Gulika: <G>. Māndi: <M>.` with

    | Value | `<G>` (Gulika) | `<M>` (Māndi) |
    |---|---|---|
    | `start` | rising degree at the start of Saturn's part (BPHS 3.70) | rising degree at the start of Saturn's part (PVR §4.3) |
    | `middle` | rising degree at the middle of Saturn's part (PVR §4.3) | rising degree at the middle of Saturn's part (Jagannātha Horā convention, per secondary sources) |
    | `end` | rising degree at the end of Saturn's part (Praśna Mārga, Raman's notes) | rising degree at the end of Saturn's part (no source located) |
    | `keralaGhatiTable` | — | rising degree at the Kerala ghaṭikā-table time (Phaladīpikā 25.2; Praśna Mārga) |

    (strings pass, 2026-12-08: the text title was the hybrid `Prasna Mārga`; it is `Praśna Mārga` in the message and in
    the setting texts below, as the screens write it.)
- `UNVERIFIED_RULE` (`severity: 'info'`, settings-level, from `jaiminiSettingWarnings`), in this order:
  - for `mandiPoint = end`: `Māndi at the end of Saturn's part has no located source (UNVERIFIED).`, source
    `jaimini-misc §9.3, §15.8`;
  - for `kalaVelaPoint = end`: `Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka at the end of their lord's part have no
    located source (UNVERIFIED).`, source `jaimini-misc §9.3, §15.16`;
  - for `avastha.deeptadiScheme = phaladeepika3`: `Dīptādi Phaladīpikā ch. 3: the varga test of Śānta and Khala (a
    weighted ṣaḍvarga in a neutral’s sign) is held by no source (UNVERIFIED).`, source `jaimini-misc §11.3.9 Q6, §15
    item 19` (Wave 2A close, 2026-12-09: the scheme's one UNVERIFIED rule had no chart-level statement; the states it
    decides carry `restsOnVargaTest`, §11.3.1).

  Māndi `middle` and `keralaGhatiTable` are sourced and get no UNVERIFIED warning (before E8 every value other than
  `start` did). `gulikaPoint` values are all sourced; none gets a warning. `kalaVelaPoint` `middle` and `start` are
  sourced (§9.3.2).

**Setting texts (settingsMeta).** Quoted here with ASCII apostrophes; the catalogue shows typographic ones (’ “ ”).
- `mandiPoint` description: `Where Māndi rises within Saturn's part of the day or night. Sources differ: BPHS defines
  only Gulika (start of the part); PVR's textbook puts Māndi at the start and Gulika at the middle; Jagannātha Horā,
  per secondary sources, puts Gulika at the start and Māndi at the middle; Phaladīpikā and Praśna Mārga give a weekday
  table of ghaṭikās that falls inside Saturn's part.`
- Value labels, Māndi: `start` "Start of Saturn's part (PVR textbook)"; `middle` "Middle of Saturn's part (Jagannātha
  Horā convention, per secondary sources)"; `end` "End of Saturn's part (no source located)"; `keralaGhatiTable`
  "Kerala ghaṭikā table (Phaladīpikā, Praśna Mārga)".
- Māndi DISPUTED sources (one per position): "Middle: Jagannātha Horā convention, per secondary sources (PyJHora; the
  jagannathahora.com Māndi calculator; in a 2009 forum reply PVR leaves start or middle open)"; "Start: PVR's
  textbook §4.3"; "One point with Gulika, at the start of Saturn's part: BPHS 3.70, which defines Gulika only";
  "Kerala ghaṭikā table: Phaladīpikā 25.2; Praśna Mārga ch. 5, Raman's notes".
- Value labels, Gulika: `start` "Start of Saturn's part (BPHS 3.70)"; `middle` "Middle of Saturn's part (PVR
  textbook)"; `end` "End of Saturn's part (Praśna Mārga notes)".
- Gulika DISPUTED sources: "Start: BPHS 3.70; also Jagannātha Horā output printed in a 2023 Saptarishis Astrology
  study of Māndi"; "Middle: PVR's textbook §4.3"; "End: Praśna Mārga ch. 5, Raman's notes".

  (Wave 2A close, 2026-12-09: a classical text is cited in the setting texts in one form, chapter and verse in Arabic
  numerals, as "Phaladīpikā 25.2" beside it, so Raman's "Chapter V" is shown as "ch. 5"; test/ui/settings.test.ts pins
  the form for every shown item. The evidence tags in this spec keep the translation's own Roman numbering.)
- `kalaVelaPoint`: label "Kāla/Mṛtyu/Ardhaprahara/Yamaghaṇṭaka point"; description `Where Kāla, Mṛtyu, Ardhaprahara and
  Yamaghaṇṭaka rise within the parts of their lords (the Sun, Mars, Mercury and Jupiter) of the day or night. Gulika
  and Māndi have their own settings.`; value labels `middle` "Middle of the lord's part (PVR §4.3)", `start` "Start of
  the lord's part (PVR textbook, footnote 9)", `end` "End of the lord's part (no source located)".

**Corrections (E8).** An earlier draft of this section said that the Kerala table falls "near the end" of Saturn's
portion (it falls at 53–93 % of it, §9.3.1) and that the defaults made Gulika and Māndi coincide (they did, which is
the duplicate-row defect this change removes).

### 9.4 Availability: the Vedic day and the polar case

The time-based upagrahas read the same record as §8.7, `day = vedicDayAt(t_birth, geo, settings)`; nothing here
derives a sunrise, sunset or weekday. Periods are half-open: day `[t_sr, t_ss)`, night `[t_ss, t_nsr)`; a birth exactly
at sunset is a night birth. The predicate is the one strength §B3.0 uses:

```
dayBirth   = day.flags.dayParts && t_birth <  t_ss          // needs t_sr, t_ss and day.vara; t_nsr is not read
nightBirth = day.flags.dayParts && t_birth >= t_ss && day.flags.night
defined    = dayBirth || nightBirth
```

- When `defined`: Gulika, Māndi, Kaala, Mrityu, Ardhaprahara and Yamaghantaka per §9.2–§9.3. A day birth needs no
  next sunrise.
- When not `defined`: all six are `null`; the Sun-based five (§9.1) are always computed; `gulikaEqualsMandi` is still
  reported; `UPAGRAHA_CONVENTION` is not emitted. Exactly one warning:
  - `code: 'SUNRISE_POLAR'`, `severity: 'warning'`, `source: 'jaimini-misc §9.4'`.
  - `data.scope: 'upagrahas'`; `data.missing` as in §8.7; `data.period`: `'night'` when `day.flags.dayParts &&
    t_birth ≥ t_ss`, else `null`.
  - `message`: `Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has no
    <list> at this place.` (`<list>` as in §8.7.)
- Do not extrapolate. The Vedic weekday changes at sunrise, not at civil midnight: C-A is a civil Friday 00:00 birth
  that is a Thursday night, and PO-05 is a civil Tuesday 23:30 birth in Wednesday's Vedic day (its sunrise at 23:04 on
  the zone clock ends the midnight sun), so its day parts start from Mercury (astro-core §6.4.3 G6, `varaCivilShift` +1).
- Before E8 any missing event made all six null. The change: a day birth on the last day before a polar night now
  gets them.

Vectors: T-MD and T-PO (§13), E8.json `E8-MD-*`, `E8-PO-*`.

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

Lajjitādi (BPHS 45.11-18) and Śayanādi (BPHS 45.30-37) stay out of scope (North Star §2.21: deferred, parse-ambiguous).
Dīptādi is §11.3.

### 11.3 Dīptādi (mood) avasthās: `jaimini.avastha.deeptadiScheme` (plan E7 item 6, VER-014; package E7c)

Two schemes, chosen by one setting. Each gives every graha exactly one state and the clause that assigned it
(`ruleId`). The cross-check section (§11.3.8) also carries the grade and the list of every clause that held
(`conditions`); the chart output does not (§11.3.1). Nothing here is numeric except one exact multiple of ½ (§11.3.5);
all outputs are categorical, so the cross-check tolerance is equality.

#### 11.3.0 Sources for this section

| Key | Source | How consulted |
|---|---|---|
| BPHS-Skt 3 | BPHS ch. 3 v. 11 (natural benefics and malefics), Devanagari text with word glosses | https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-11, read 2026-12-07 |
| BPHS-Skt 45 | BPHS ch. 45 vv. 7–10, Devanagari text with word glosses | https://enjoylearningsanskrit.com/scriptures/parashara/chapter-45/verse-7 (also `/verse-8/`, `/verse-9`, `/verse-10`), read 2026-12-07 |
| BPHS-G 45 | BPHS e-text (Sharma rendering, see §0.1), ch. 45 vv. 7 and 8-10 | archive.org `ParasharaHoraSastra` djvu text, read in full for ch. 45 |
| BPHS-S 45 | R. Santhanam (tr.), BPHS vol. 1, ch. 45 vv. 7 and 8-10, printed p. 450, and the book's errata table entry for p. 450 l. 10 (read from the OCR of the errata table) | archive.org `BPHSEnglish`, file `BPHS - 1 RSanthanam_djvu.txt` (OCR), read 2026-12-07 |
| PVR §15.4.3 | PVR (see §0.1), §15.4.3 "State Related to Attitude and Mood", printed p. 164 | full text, read 2026-12-07 |
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri, 2nd ed. 1950: 1.6–1.7 (pp. 3–4), 2.21–2.23 (pp. 17–18), 3.2–3.4 (pp. 24–26), 3.18–3.20 (pp. 32–33), 4.2, 4.4, 4.5 (pp. 34–35), 4.10 (p. 37) | archive.org `Phaladeepika2ndEd.1950ByVSubrahmanyaSastri`, djvu text, read 2026-12-07; same translation on wisdomlib.org (`phaladeepika-by-mantreswara-text-and-translation`, ch. 3 page `doc1621575`) |
| PD-Skt | *Phaladīpikā* Devanagari text, 1.7, 2.23, 2.27, 3.18–3.20, 4.4 and 4.10 | https://sanskritdocuments.org/doc_z_misc_sociology_astrology/phaladIpika.html, read 2026-12-07 |
| JSD 26 | *Jātaka Sāra Dīpa* ch. 26 (Dīptādi-avasthā-adhyāya), Sanskrit with an English gloss, blog "theeyeofvedas" | https://theeyeofvedas.blogspot.com/2025/12/planetary-states-jsd.html (secondary; used only for the Śakta gloss) |
| RAMAN, AIFAS-SB | B. V. Raman, *Graha and Bhava Balas* §52–53 (pp. 37–38), §117–118 (p. 86); AIFAS, *A Text Book on Shadbala* pp. 18, 38: the Moon's natural nature (the Aṣṭamī reading, §11.3.9 Q11) | not re-read for this section: cited as strength §B0.3 records them (its source keys RAMAN, AIFAS-SB, both [V]) |
| SEC | Secondary write-ups, never used for a default: Yenbeeyes, *Avasthas of Planets* (2009, from Santhanam; archive.org `AvasthasOfPlanets`); vijayajyoti.com "States of Dignities of Planets" (Gochara/BAVA 2014, from Sharma); medium.com "Deeptadi Avasthas of the Grahas"; dekhopanchang.com learning module 18-4 | read 2026-12-07 |

The verses (Devanagari as printed by BPHS-Skt 3, BPHS-Skt 45 and PD-Skt; IAST transliteration added here):

- BPHS 3.11: *tatrārkaśanibhūputrāḥ kṣīṇendurāhuketavaḥ / krūrāḥ śeṣagrahā saumyāḥ krūraḥ krūrayuto budhaḥ* (the
  Sun, Saturn, Mars, the waning Moon, Rāhu and Ketu are malefic, the other grahas benefic; Mercury joined with a malefic
  is malefic).
- BPHS 45.7: *dīptaḥ svasthaḥ pramuditaḥ śānto dīno 'tha duḥkhitaḥ / vikalaś ca khalaḥ kopī ity avasthā navadhā 'parāḥ*.
- BPHS 45.8: *svoccasthaḥ khecaro dīptaḥ svarkṣe svastho 'dhimitrabhe / mudito mitrabhe śāntaḥ samabhe dīna ucyate*.
- BPHS 45.9: *śatrubhe duḥkhitaḥ prokto vikalaḥ pāpasaṃyutaḥ / khalaḥ khalagṛhe jñeyaḥ kopī syād arkasaṃyutaḥ*.
- PD 3.18: *svocce pradīptaḥ sukhitas trikoṇe svasthaḥ svagehe muditaḥ suhṛdbhe / śāntas tu saumyagrahavargayuktaḥ śakto mato 'sau sphuṭaraśmijālaḥ*.
- PD 3.19: *grahābhibhūtaḥ sa nipīḍitaḥ syāt khalas tu pāpagrahavargayātaḥ / suduḥkhitaḥ śatrugṛhe grahendro nīce 'tibhīto vikalo 'stayātaḥ*.
- PD 3.20: *pūrṇaṃ pradīptā vikalās tu śūnyaṃ madhye 'nupātāc ca śubhaṃ krameṇa / …* (Pradīpta gives full good, Vikala none, the states between in proportion, in order).
- PD 2.23, first half: *anyonyaṃ trisukhasvakhāntyabhavagās tatkālamitrāṇy amī / tan naisargikam apy avekṣya kathayet
  tasyātimitrāhitān* (grahas in the 3rd, 4th, 2nd, 10th, 12th and 11th from each other are temporal friends; taking the
  natural relation into account as well, declare great friends and enemies). Printed आन्योन्यं and टन्, read अन्योन्यं, तन्.
- PD 2.27, first pāda: *kṣīṇendvarkakujāhiketuravijāḥ pāpāḥ sapāpaś ca vit* (the waning Moon, Sun, Mars, Rāhu, Ketu and
  Saturn are malefics, and so is Mercury joined with a malefic).
- PD 4.4: *vakraṃ gato ruciraraśmisamūhapūrṇo nīcāribhāṃśasahito 'pi bhavet sa kheṭaḥ / vīryānvitas tuhinaraśmir
  ivoccamitrasvakṣetrago 'pi vibalo hatadīdhitiś cet* (a graha gone retrograde, full of a mass of bright rays, is strong
  even in a debilitation or enemy's sign or aṃśa; like the Moon, one in exaltation, a friend's or its own sign is weak if
  its rays are struck). Printed with OCR slips (रश्मिमसमह-, वीर्यानिवतस्), read रश्मिसमूह-, वीर्यान्वितस्.
- PD 4.10: *naisargikaṃ śatrusuhṛttvam eva bhavet pramāṇaṃ phalakāri samyak / tātkālikaṃ kāryavaśena vācyaṃ tac
  chatrumitratvam anityam eva* (natural enmity and friendship alone are the authority and give results fully; the
  temporal is to be stated as the matter requires, that enmity and friendship being impermanent). Printed नैसर्गिगं.

**[VERIFIED]** readings of the translations (paraphrased; each was read in the source named):
- BPHS-G 45.8-10 assigns: exaltation sign Dipt, own sign Swasth, great friend's sign Pramudit, friend's sign Shanta,
  neutral sign Din, "yuti with a malefic" Vikal, enemy's sign Duhkhit, **great enemy's** sign Khal, "eclipsed by
  Surya" Kop. No clause for debilitation.
- BPHS-S 45.7 lists eight names; its errata (p. 450 l. 10) inserts "Dukkhita" before "Vikala", giving the Sanskrit
  order. BPHS-S 45.8-10 then gives no Duḥkhita condition and assigns **enemy's** sign to Khala (a dropped clause).
- PVR §15.4.3 assigns: exaltation rasi Deepta, own rasi Swastha, good friend's rasi Mudita, friend's rasi Saanta,
  neutral's rasi Deena, enemy's rasi Dukhita, "joined by malefic planets" Vikala, **"a malefic planet's rasi"** Khala,
  "joined closely by Sun" Kopita.
- PD 3.18-19 (Sastri) names **eleven** conditions (Pradīpta, Sukhita, Svastha, Mudita, Śānta, Śakta, Nipīḍita, Khala,
  Suduḥkhita, Atibhīta, Vikala), although his index calls them "ten avasthas". His Śakta is "capable when he shines
  bright with unclouded splendour" (3.18), with no mention of retrogression. PD 4.4: a retrograde or brightly
  shining planet is strong "though posited in a depression or inimical Rasi or Amsa", and a planet in exaltation,
  a friend's or its own sign "becomes weak, should his rays be overpowered or eclipsed".
- PD 1.7 (PD-Skt *nakhoḍvinaśarair digbhūtakṛtyaṃśakaiḥ*: 20, 27, 12, 5, 10, 5, 20) gives the moolatrikona portions
  Su Le first 20°, Mo Ta the 27° after the exaltation degree, Ma Ar first 12°, Me Vi the 5° after the exaltation
  degree, Ju Sg first 10°, **Ve Li first 5°** (BPHS 3.53 gives 15°), Sa Aq first 20°.
- PD 2.21-22 natural relationships equal the §3.1 table; PD 2.23 temporal relationships equal §3.2 and derive the
  compound grades as in §3.3. PD 3.2: ṣaḍvarga = Rāśi, Horā, Drekkāṇa, Navāṃśa, Dvādaśāṃśa, Triṃśāṃśa. PD 3.3: a
  varga's effect is full in the Rāśi and half in the other ṣaḍvarga divisions. PD 3.4 defines Horā, Drekkāṇa,
  Dvādaśāṃśa, Triṃśāṃśa and Navāṃśa exactly as vargas.md §2 defaults (vargas.md cites PD 3.4 for each).

#### 11.3.1 Setting and output

| Key | Values (default first) | Notes |
|---|---|---|
| `jaimini.avastha.deeptadiScheme` | `bphs45` \| `phaladeepika3` | Settings unit `avastha` (src/shared/settings/avastha.ts). Added at epoch 1 by C1 with this default; no upgrade step, no default change. |

Other settings read (owned elsewhere): `jaimini.dignity.relationshipMode` (§2.4), the combustion settings
(astro-core §7.2), the single graha-yuddha group (astro-core §7.4, E7a), the natural-nature settings
`strength.common.*` (strength §B0.3, E10a), and, through the positions, `core.nodes.type` (astro-core §3.2: it moves
Rahu and Ketu, hence `malCo` and Mercury's nature) and `core.positions.topocentric` (astro-core §2.1). `jaimini.dignity.exaltationScope` and
`jaimini.dignity.nodeScheme` are **not** read: each scheme fixes its own sign/degree tables below, and the nodes get
no state. Relations (§2.4) and natural natures (strength §B0.3) are read from the profile in both schemes, so they are
the values the chart shows for its dignities and natures; where a scheme's own text prefers another reading, or the
sources read the same words differently, the choice is **DISPUTED** and the profile setting that reproduces the other
reading is named (§11.3.9 Q9, Q10) or its absence is stated (Q3, Q5, Q11). The scheme-specific
tables (placements, portions, and the PD 3.4 varga rules of §11.3.5) are fixed to the scheme's text.

Output (`ChartResult.avasthas.deeptadi`, `DeeptadiResult`): `{ scheme, byPlanet }`, computed for the active scheme;
`byPlanet[p]` is `{ key, iast, devanagari, ruleId, restsOnVargaTest? }` for the seven grahas and `null` for Rahu and
Ketu. `restsOnVargaTest: true` (`phaladeepika3` only, otherwise absent) marks a state that rests on the UNVERIFIED
varga test of §11.3.9 Q6: the placement reached the neutral case (`B` was evaluated) and the resolved grade (§11.3.3)
would differ had the test given the other verdict (Khala for Śānta, Śānta for Khala), with the same raising and
lowering conditions. By the §11.3.3 rule the flag is false in exactly two neutral cases: combust (Vikala, 11, either
way) and retrograde and defeated (Śakta raises Khala to 6, defeat lowers both verdicts to Nipīḍita, 7). It is true
otherwise: no condition (Śānta 5 against Khala 8), retrograde only (Śānta 5 against Śakta 6), defeated only (Nipīḍita
7 against Khala 8). Vector (§11.3.10, worked by hand from pyswisseph positions): 1980-03-15 06:45 IST Chennai,
`phaladeepika3`: Su (Pi 1.035°, a neutral's sign, B = 2.5: Śānta; Khala under the other verdict), Ma (Le 5.467° R,
B = 1: Khala raised to Śakta; Śānta under the other verdict, which Śakta cannot raise) and Ju (Le 9.285° R, B = 0:
the same) are marked; Mo, Me, Ve and Sa (an enemy's or great enemy's sign: no varga test) are not.
- Changed 2026-12-09 (Wave 2A close, ruling W6/W8: an unverified rule is marked where its result is stated): the
  Dīptādi tile showed Śakta for Mars and Jupiter with nothing to say that the Khala beneath it is the unverified test's.
The dump
section (§11.3.8) carries both schemes plus `grade` and `conditions`; `conditions` (every clause that held, Q7) is a
cross-check and explanation artefact there, not part of `ChartResult`.

No warning codes are introduced. A state is `null` only for the nodes, or if an input below is undefined for that
graha (none is, for the seven grahas, under any current setting).

#### 11.3.2 Inputs per graha `p ∈ {Su, Mo, Ma, Me, Ju, Ve, Sa}`

All positions are D1 sidereal longitudes; sign `s` and degree `d ∈ [0,30)` come from `splitLongitude` (vargas.md
§1.2), so 0° of a sign belongs to that sign.

| Input | Definition |
|---|---|
| `L` | Lord of `s` (§1; Sc → Ma, Aq → Sa). |
| `rel` | p's relation to `L`, read exactly as §2.4 would read it if p were not in its own, exaltation or debilitation sign: `panchadha` mode (default) → the compound grade of §3.3 (greatFriend, friend, neutral, enemy, greatEnemy), using §3.1 and the D1 tatkalika of §3.2; `naisargika` mode → §3.1 only (friend, neutral, enemy). Only read when the scheme reaches a relation clause (so never when `L = p`). It is defined in the debilitation sign too (E7a's `vargaDignity` for D1 exposes it as `compound` / `naisargika`). |
| `malCo` | `{ q ∈ {Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke} : q ≠ p, sign(q) = s, nature(q) = malefic }`, where `nature` is the natural nature of strength §B0.3 under the profile settings (E10a `ChartResult.natures`; the Moon by the §B0.3 pakṣa split, Mercury by its co-tenants) and Rahu and Ketu are always malefic. Whole-sign co-tenancy, no orb **[IMPL]** (classical *saṃyuta* = in the same sign). The Sun counts. Mercury's nature here is **DISPUTED** (§11.3.9 Q10): BPHS 3.11 makes Mercury malefic whenever it is joined with a malefic, while the profile default counts the majority of its co-tenants. The Moon's nature is **DISPUTED** too (§11.3.9 Q11): BPHS 3.11 and PD 2.27 name only the waning Moon (*kṣīṇendu*), read here with the §B0.3 pakṣa split (malefic in Kṛṣṇa pakṣa, `e = norm360(λMo − λSu) ≥ 180`), which strength §B0.3 itself marks DISPUTED against the Aṣṭamī reading (Raman §53, AIFAS-SB p. 18: benefic from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī, `84 ≤ e < 264`, malefic otherwise); no setting offers the Aṣṭamī reading for natures. |
| `combust` | `chart.dignity.combustion[p].combust` (astro-core §7.2: profile orbs and measure, strict `<`; the Sun is never combust; the Moon uses its 12° orb). |
| `retro` | `chart.bodies[p].retrograde` (astro-core §7.1, speed < 0), and only for Ma, Me, Ju, Ve, Sa. Sun and Moon: false. |
| `defeated` | p is the `loser` of at least one war in `chart.dignity.yuddha` (the single definition, astro-core §7.4 / E7a: window, victor chain of `core.grahaYuddha.victorRule`, `venusAlwaysWins`). A qualifying pair that is not a war (`chart.dignity.yuddhaExcluded`: a combust member under `excludeCombust`, or samāgama) defeats nobody. |
| `B` | Phaladīpikā only, and only when its placement reaches the neutral case: §11.3.5. |

#### 11.3.3 Resolution rule (both schemes) **[IMPL, text-anchored]**

The source's own enumeration order is a severity **grade** (1 = best). PD 3.20 states this explicitly for the
Phaladīpikā list (full good at Pradīpta, none at Vikala, proportional in between, in order). For BPHS 45 the order of
v. 7 and the order of the clauses in vv. 8–9 coincide and are adopted as the grade by analogy (BPHS states no
precedence).

1. **Placement**: exactly one placement clause holds (the tables below partition every sign for every graha). Its grade
   is `g0`.
2. **Raising condition** (Phaladīpikā Śakta only): `g ← min(g, 6)`. It can only improve a worse placement (PD 4.4:
   strong "though posited in a depression or inimical Rasi or Amsa").
3. **Lowering conditions**, applied after the raising one: each condition that holds applies `g ← max(g, grade of the
   condition)`. It can only worsen (PD 4.4: "becomes weak, should his rays be overpowered or eclipsed"). Combustion
   has the last grade of both lists, so it always decides (the plan's "combust/Kopa overrides").
4. The state is the one with grade `g`; `ruleId` is that clause's id. `conditions` = the ids of the placement clause and
   of every condition clause that held, sorted by grade ascending (grades are unique within a scheme, so the order is
   total).

The placement clause is evaluated once; condition clauses never replace each other except through rule 3.

#### 11.3.4 Scheme `bphs45` (BPHS 45.7–9; nine states)

| Grade | key | IAST | Devanagari | Clause (BPHS-Skt) | Holds when | Kind | ruleId |
|---|---|---|---|---|---|---|---|
| 1 | `dipta` | Dīpta | दीप्त | *svoccasthaḥ … dīptaḥ* | `s = EXALT_SIGN[p]` (sign-level, §2.1) | placement | `BPHS45.8/svocca` |
| 2 | `svastha` | Svastha | स्वस्थ | *svarkṣe svasthaḥ* | `s ∈ OWN[p]` and not grade 1 | placement | `BPHS45.8/svarksha` |
| 3 | `pramudita` | Pramudita | प्रमुदित | *adhimitrabhe muditaḥ* | `rel = greatFriend` | placement | `BPHS45.8/adhimitra` |
| 4 | `shanta` | Śānta | शान्त | *mitrabhe śāntaḥ* | `rel = friend` | placement | `BPHS45.8/mitra` |
| 5 | `dina` | Dīna | दीन | *samabhe dīnaḥ* | `rel = neutral` | placement | `BPHS45.8/sama` |
| 6 | `duhkhita` | Duḥkhita | दुःखित | *śatrubhe duḥkhitaḥ* | `rel = enemy` | placement | `BPHS45.9/shatru` |
| 7 | `vikala` | Vikala | विकल | *vikalaḥ pāpasaṃyutaḥ* | `malCo ≠ ∅` (Mercury's and the Moon's natures **DISPUTED**, Q10, Q11) | lowering | `BPHS45.9/papa-samyuta` |
| 8 | `khala` | Khala | खल | *khalaḥ khalagṛhe* | `rel = greatEnemy` (**DISPUTED**, Q1) | placement | `BPHS45.9/khala-griha` |
| 9 | `kopa` | Kopa | कोप | *kopī syād arkasaṃyutaḥ* | `combust` (**DISPUTED**, Q3) | lowering | `BPHS45.9/arka-samyuta` |

```
bphs45(p):
  if s == EXALT_SIGN[p]:  g0 = 1          // whole sign: Mo anywhere in Ta, Me anywhere in Vi
  elif s in OWN[p]:       g0 = 2
  else: g0 = {greatFriend:3, friend:4, neutral:5, enemy:6, greatEnemy:8}[rel]   // also in the debilitation sign
  g = g0
  if malCo != ∅: g = max(g, 7)
  if combust:    g = 9
```

- **Exaltation is sign-level** (BPHS-G and PVR both say "exaltation Rasi/rasi"; same reading as §11.2). Moon at Ta 15°
  and Mercury at Vi 25° are Dīpta. The moolatrikona has no state of its own here: every MT sign is an exaltation or own
  sign, so it is covered by grades 1–2.
- **Khala = great enemy's sign: DISPUTED.** The printed readings of *khalagṛha* differ: great enemy's sign
  (BPHS-G, Sharma; chosen), enemy's sign (BPHS-S, Santhanam, whose 45.8-10 drops Duḥkhita's clause), a malefic
  planet's sign (PVR §15.4.3). Reasons and consequences in §11.3.9 Q1.
- **Debilitation has no clause** in any reading (BPHS-Skt, -G, -S, PVR). A debilitated graha takes the state of its
  relation to the lord of the debilitation sign (§11.3.9 Q2). Example: Mars in Cancer with the Moon its temporal friend
  is Pramudita, even though §2.4 labels it DEBILITATED.
- **Vikala reads Mercury's nature: DISPUTED.** Mercury makes a graha in its sign Vikala only if Mercury counts as a
  malefic. BPHS's own definition (3.11, *krūraḥ krūrayuto budhaḥ*) makes Mercury malefic whenever it is joined
  with a malefic, Rāhu and Ketu included; the profile default judges it by the majority of its co-tenants (PVR). The
  chosen reading and the probe figure are in §11.3.9 Q10; the chart 1916-04-08 of §11.3.10 shows the Sun Dīna under the
  default and Vikala under BPHS 3.11.
- **Vikala reads the Moon's nature: DISPUTED.** The Moon makes a graha in its sign Vikala only while it counts as a
  malefic: in Kṛṣṇa pakṣa under the §B0.3 split (the default), from Kṛṣṇa Aṣṭamī to Śukla Aṣṭamī under the Aṣṭamī
  reading (Raman §53, AIFAS-SB p. 18). No setting offers the Aṣṭamī reading; the probe figure and the chart are in
  §11.3.9 Q11 (1916-04-08: Saturn Pramudita under the default, Vikala under the Aṣṭamī reading).
- **Kopa = combust: DISPUTED** (§11.3.9 Q3). The three translations read *arkasaṃyuta* as combustion (BPHS-G "eclipsed
  by Surya", BPHS-S "eclipsed by the Sun", PVR "joined closely by Sun"); the Sanskrit says "joined with the Sun",
  the word *saṃyuta* that the same verse uses for *pāpasaṃyuta*, read here as "in the same sign". The literal reading
  is still partly honoured outside the orb: the Sun is a natural malefic, so a same-sign, not-combust graha is at least
  Vikala (Khala in a great enemy's sign; fixture `E7c-B22`). Combustion across a sign boundary gives Kopa without the
  Sun's Vikala (other malefic co-tenants still meet the Vikala clause; fixture `E7c-B23`). No setting offers the
  literal reading (same sign as the Sun = Kopa); 9.2% of the `bphs45` graha-states of random skies depend on the
  choice (Q3).
- `relationshipMode = naisargika`: grades 3 and 8 are unreachable (natural friend → Śānta, natural enemy → Duḥkhita).
- The Sun is never combust, so it is never Kopa; it can be Vikala.

#### 11.3.5 Scheme `phaladeepika3` (PD 3.18–20; eleven states)

| Grade | key | IAST | Devanagari | Clause (PD-Skt) | Holds when | Kind | ruleId |
|---|---|---|---|---|---|---|---|
| 1 | `pradipta` | Pradīpta | प्रदीप्त | *svocce pradīptaḥ* | exaltation portion (table below) | placement | `PD3.18/svocca` |
| 2 | `sukhita` | Sukhita | सुखित | *sukhitas trikoṇe* | moolatrikona portion (PD 1.7) | placement | `PD3.18/trikona` |
| 3 | `svastha` | Svastha | स्वस्थ | *svasthaḥ svagehe* | own-sign portion | placement | `PD3.18/svagriha` |
| 4 | `mudita` | Mudita | मुदित | *muditaḥ suhṛdbhe* | `rel ∈ {greatFriend, friend}` | placement | `PD3.18/suhrid` |
| 5 | `shanta` | Śānta | शान्त | *śāntas tu saumyagrahavargayuktaḥ* | `rel = neutral` and `B > 1.75` | placement | `PD3.18/saumya-varga` |
| 6 | `shakta` | Śakta | शक्त | *śakto … sphuṭaraśmijālaḥ* | `retro` (**DISPUTED**, Q5) | raising | `PD3.18/sphuta-rashmi` |
| 7 | `nipidita` | Nipīḍita | निपीडित | *grahābhibhūtaḥ sa nipīḍitaḥ* | `defeated` | lowering | `PD3.19/graha-abhibhuta` |
| 8 | `khala` | Khala | खल | *khalas tu pāpagrahavargayātaḥ* | `rel = neutral` and `B < 1.75` | placement | `PD3.19/papa-varga` |
| 9 | `suduhkhita` | Suduḥkhita | सुदुःखित | *suduḥkhitaḥ śatrugṛhe* | `rel ∈ {enemy, greatEnemy}` | placement | `PD3.19/shatru-griha` |
| 10 | `atibhita` | Atibhīta | अतिभीत | *nīce 'tibhītaḥ* | `s = DEBIL_SIGN[p]` (whole sign) | placement | `PD3.19/nicha` |
| 11 | `vikala` | Vikala | विकल | *vikalo 'stayātaḥ* | `combust` | lowering | `PD3.19/asta` |

Placement order: exaltation portion → MT portion → own portion → debilitation sign → relation. Portions (half-open
`[lo, hi)` degrees; "whole" = the whole sign):

| Graha | Exaltation (Pradīpta) | MT (Sukhita), PD 1.7 | Own (Svastha) | Debilitation (Atibhīta) |
|---|---|---|---|---|
| Su | Ar whole | Le [0, 20) | Le [20, 30) | Li whole |
| Mo | Ta [0, 3) | Ta [3, 30) | Cn whole | Sc whole |
| Ma | Cp whole | Ar [0, 12) | Ar [12, 30), Sc whole | Cn whole |
| Me | Vi [0, 15) | Vi [15, 20) | Vi [20, 30) **[IMPL]**, Ge whole | Pi whole |
| Ju | Cn whole | Sg [0, 10) | Sg [10, 30), Pi whole | Cp whole |
| Ve | Pi whole | Li [0, 5) | Li [5, 30), Ta whole | Vi whole |
| Sa | Li whole | Aq [0, 20) | Aq [20, 30), Cp whole | Ar whole |

- PD 1.7 dates the Moon's and Mercury's MT from the exaltation degree (3°, 15°), which fixes their exaltation portions
  as [0, 3) and [0, 15). PD is silent on Mercury's Vi [20, 30); it is "own" as in BPHS 3.53 (§2.2) **[IMPL]**.
- Venus's MT is Li [0, 5) here (PD 1.7), not the [0, 15) of §2.2: Venus at Li 10° is Svastha under this scheme.
- `rel` is read with `jaimini.dignity.relationshipMode`, compound by default: **DISPUTED** (§11.3.9 Q9). PD 2.23
  builds the compound grades (temporal friends, then "taking the natural relation into account as well", great friends
  and enemies), but PD 4.10 says the natural relation alone is the authority and gives results fully, the temporal one
  being impermanent and stated "as the matter requires". Mode `naisargika` follows PD 4.10 (it changes about 40% of
  the Phaladīpikā graha-states of random skies, Q9). *Suhṛd* = friend or great friend; *śatru* = enemy or great enemy. PD
  names no state for a neutral's sign; there the varga clause decides between Śānta and Khala (the list is symmetric:
  friend's sign 4 > benefic varga 5 … malefic varga 8 > enemy's sign 9).

**Benefic-varga weight `B`** (evaluated only when `rel = neutral`) **[IMPL, from PD 3.2–3.4]**:

```
V = [D1, D2, D3, D9, D12, D30]        // PD 3.2 ṣaḍvarga
w = [1,  ½,  ½,  ½,  ½,   ½]          // PD 3.3: full in the Rāśi, half in the other vargas
sign_v = the D-v sign of p by the vargas.md §2 default rules (partIndex §1.3, D30 table §2.1), whatever the
         profile's vargas.*.method settings say (PD 3.4 defines exactly these)
lord_v = lord of sign_v (D2 → Su for Leo, Mo for Cancer; D30 → the §2.1 segment lord, which is the lord of the D30 sign)
B = Σ w_v · [nature(lord_v) = benefic]          // nature as in §11.3.2 malCo (profile Mercury rule, DISPUTED, Q10;
                                                // the Moon by pakṣa, DISPUTED, Q11);
                                                // p's own lordship counts by p's nature
Śānta if B > 1.75, Khala if B < 1.75            // B is a multiple of ½, never 1.75; exact in float64
```

`B` uses exactly the float64 forms of vargas.md, so a graha's D-v sign here is the one the vargas section shows under
the default methods: `(s, d) = splitLongitude(λ)` (§1.2), `p = partIndex(d, N) = floor((d*N)/30)` (§1.3), D9 sign
`(pick(s, s, s+8, s+4) + p) mod 12` (§9), D30 by the strict-`<` segment table (§2.1). The D9 sign is **not** computed
as `floor(λ*108/360) mod 12`: that equal-in-exact-arithmetic form can differ by one part in the last ulp at a
boundary (vargas §1.3 "Determinism requirement").

```
pd3(p):
  g0 = placement(p)                       // tables above; B only in the neutral case
  g = g0
  if retro:    g = min(g, 6)              // Śakta raises a placement worse than 6
  if defeated: g = max(g, 7)              // Nipīḍita lowers a placement better than 7
  if combust:  g = 11                     // Vikala
```

- **Śakta = retrograde** (Ma, Me, Ju, Ve, Sa) **[IMPL]**, **DISPUTED**: the scheme's own text defines Śakta by bright,
  unclouded rays, not by retrogression (PD 3.18 *śakto mato 'sau sphuṭaraśmijālaḥ*; Sastri "capable when he shines
  bright with unclouded splendour"), and PD 4.4 names retrogression and bright rays as two separate sources of strength
  (Sastri: retrograde **or** bright). Retrogression is the reading of secondary sources (JSD 26 glosses Śakta as "often
  retrograde"; medium.com, for Ma, Ju and Sa). For Ma, Ju, Sa and Ve retrogression coincides with high brightness; for
  Mercury it does not (it retrogrades near inferior conjunction, close to its faintest): a retrograde Mercury of
  magnitude +3.0 is Śakta here (2024-04-20, §11.3.10). Sun and Moon are never Śakta. Positions, evidence and
  alternatives in §11.3.9 Q5.
- **Nipīḍita = defeated in graha yuddha**: *grahābhibhūta* (overpowered by a planet); PD 4.2 places the planetary war
  in the same chapter as the strength consequences. A winner gets no state change. Who is defeated is E7a's output
  under `core.grahaYuddha.victorRule`, whose default (latitude before brightness) is **DISPUTED** (astro-core §7.4.11
  items 7–8): N and B name different victors in about half of real wars (astro-core §7.4.4), and Nipīḍita moves with
  them. A chart where the victor rule moves Nipīḍita: 2023-03-02 of §11.3.10 (Nipīḍita moves from Jupiter to Venus
  under `higherLongitude`, where Jupiter wins).
- **Vikala = combust**: *astayāta* (set). PD 4.4 makes eclipsed rays override exaltation, friendly and own signs.

#### 11.3.6 Nodes

Rahu and Ketu are `null` in both schemes. Both lists are built on the §3 relations, which BPHS 3.55 defines only for the
seven grahas (§2.3), the nodes are never combust (astro-core §7.2) and never take part in a war (astro-core §7.4).
They still act as malefic co-tenants (`malCo`).

#### 11.3.7 Display names

The engine sends `key`, `iast` and `devanagari` from the tables above; the renderer looks labels up by value, never by
position (display §2.5). Four keys occur in both schemes, and three of them mean different things there (`vikala`:
malefic company in BPHS, combustion in PD; `khala`: great enemy's sign in BPHS, malefic vargas in a neutral's sign in
PD; `shanta`: friend's sign in BPHS, benefic vargas in a neutral's sign in PD). The fourth, `svastha`, is the own sign
in both, but covers different degrees: BPHS gives it the whole own sign (exaltation sign aside), PD only the own-sign
portion outside the exaltation and mūlatrikoṇa portions (Sun at Le 10°: BPHS Svastha, PD Sukhita). A label is
therefore always read together with `scheme`.

#### 11.3.8 Cross-check section `avastha-ext`

TypeScript `src/engine/dumpExt/avastha.ts` `avasthaExtDump`; oracle `oracle/py/avastha.py` `avastha_ext`. Both schemes
are emitted whatever the active setting, so one dump sweeps the scheme.

```
"avastha-ext": {
  "scheme": "<active jaimini.avastha.deeptadiScheme>",
  "inputs": { "<G>": { "sign": 0..11, "rel": "<relation or null when L = p>", "malCo": ["<id>", …],
                       "combust": bool, "retro": bool, "defeated": bool } },          // G = Su … Sa
  "bphs45":        { "<G>": { "key", "grade", "ruleId", "conditions": ["<ruleId>", …] }, "Ra": null, "Ke": null },
  "phaladeepika3": { "<G>": { "key", "grade", "ruleId", "conditions": [ … ], "B": number | null,
                               "restsOnVargaTest": bool }, "Ra": null, "Ke": null }
}
```

`malCo` lists ids in the order Su Mo Ma Me Ju Ve Sa Ra Ke. `B` is null unless the placement reached the neutral case.
`restsOnVargaTest` is §11.3.1's flag (false where `ChartResult` omits it).
Tolerance: equality for every field. The section depends on the settings named in §11.3.1; the oracle's `VARIANTS`
for this key must list each one it implements (ARCHITECTURE "dump_settings.calc").

#### 11.3.9 Readings where sources disagree (choice made, and why)

- **Q1 Khala in BPHS 45.9 (*khalaḥ khalagṛhe*): DISPUTED.** The verse says only "in a *khala*'s house". Positions:
  great enemy's sign (BPHS-G, Sharma; Yenbeeyes's table, secondary); enemy's sign (BPHS-S, Santhanam, whose 45.8-10
  drops Duḥkhita's clause, the errata restoring only the name); a malefic planet's sign (PVR §15.4.3). **Chosen: great
  enemy's sign.** The verse walks the five-fold relation in order (adhimitra, mitra, sama, śatru) and Khala is the
  fifth slot; the five §3.3 grades then map one-to-one onto five states. Santhanam's reading gives Duḥkhita no condition
  and the great enemy's sign no state. Under PVR's reading every sign of Su, Ma or Sa would make
  Khala compete with the relation states, and BPHS gives no precedence to settle it. PVR's reading is a candidate
  variant (not offered this pass).
- **Q2 Debilitation in BPHS 45.** No reading names it. **Chosen: literal**, i.e. the relation to the debilitation sign's
  lord. Rejected: mapping it to Duḥkhita by analogy with 45.5 (Jagradādi groups debilitation with the enemy's sign), or
  to Khala as the worst sign state; both invent a clause.
- **Q3 Kopa (*kopī syād arkasaṃyutaḥ*): DISPUTED.** The Sanskrit and the translations read *arkasaṃyuta*
  differently. Positions:
  - *Combust* (inside the astro-core §7.2 orb, across a sign boundary too): BPHS-G "eclipsed by Surya", BPHS-S
    "eclipsed by the Sun", PVR §15.4.3 "joined closely by Sun". **This is the default** (the only reading implemented).
  - *In the Sun's sign*: BPHS-Skt *arkasaṃyuta*, "joined with the Sun", read the way the same verse's *pāpasaṃyuta*
    is read (§11.3.2 `malCo`: *saṃyuta* = in the same sign).

  **Chosen: combustion**, which all three translations give, PVR's included. Same-sign Sun company still meets the
  Vikala clause through `malCo` (the Sun is a natural malefic), so the literal reading is not lost entirely: such a
  graha is at least Vikala, and Khala (grade 8 > 7) in a great enemy's sign. **No setting offers the literal
  reading.** The choice matters: in the Q9 probe, 201 of the 6000 Moon-to-Saturn graha-states (3.35%) are combust in a
  sign other than the Sun's (Kopa here, not Kopa under the literal reading; 89 of them still meet the Vikala clause
  through another malefic co-tenant), and 445 (7.42%) share the Sun's sign without being combust (405 Vikala and 40
  Khala here, all Kopa under the literal reading). Every one of these 646 `bphs45` states (10.8% of the Moon-to-Saturn
  states, 9.2% of all 7000; the Sun is never Kopa) differs between the readings. Both kinds in one real sky,
  2023-04-16 00:00 UT (fixture `E7c-B20`, `E7c-B21`): Jupiter at Pi 28.5583, 3.0139° from the Sun at Ar 1.5722,
  combust in its own sign and alone there, is Kopa here and Svastha under the literal reading; Mercury at Ar 19.9837,
  direct, 18.4115° from the Sun (orb 14), shares Aries with the Sun and Rāhu and is Vikala here, Kopa under the literal
  reading. Two more real skies: at 2029-04-15 00:00 UT (fixture `E7c-B22`) Saturn at Ar 17.7267, 16.6817° from the Sun
  at Ar 1.0451 (orb 15), shares Aries with the Sun and a malefic Mercury, and Mars, Aries' lord, is in Virgo, 6th from
  Aries (natural and temporal enemy: great enemy), so Saturn, debilitated there (Q2), is Khala here and Kopa under the
  literal reading; at 2023-10-10 00:00 UT (fixture `E7c-B23`) Mars at Li 4.3491, 12.1066° from the Sun at Vi 22.2425 (orb 17),
  shares Libra with Ketu: Kopa here with the Vikala clause met, Vikala under the literal reading.
- **Q4 Phaladīpikā count.** The plan said "ten states"; Sastri's index says ten; PD 3.18–19 name eleven. **Chosen:
  eleven, as printed**; dropping one would need a reason the text does not give.
- **Q5 Śakta: DISPUTED.** The primary text and the secondary readings disagree. Positions:
  - *Retrograde*: JSD 26 (Śakta glossed "often retrograde"); medium.com (retrograde Ma, Ju and Sa, bright at
    opposition). **This is the default** (the only reading implemented).
  - *Bright, unclouded rays*: PD 3.18 as printed, *śakto mato 'sau sphuṭaraśmijālaḥ* (PD-Skt), "He is capable when he
    shines bright with unclouded splendour" (Sastri), with no mention of retrogression. PD 4.4 sets *vakraṃ gataḥ*
    (gone retrograde) beside *ruciraraśmisamūhapūrṇaḥ* (full of bright rays) as what makes a graha strong even in
    debilitation, and Sastri renders them as two alternatives ("retrograde or … rays full and brilliant"): the text
    pairs them as sources of strength but does not make them one condition, and no text equates Śakta with
    retrogression.

  **Chosen: retrograde, for all five star-planets.** The reasons: the secondary readings above; PD 4.2, 4.5 and 4.4
  make a retrograde graha strong (*vīryānvita*, the sense of *śakta*); and the text's own condition, bright rays, has
  no threshold in any source, so it cannot be computed without inventing one. The default therefore does **not**
  reproduce PD 3.18, and no profile setting does. Astronomically retrogression coincides with brightness for Ma, Ju,
  Sa (it is centred on opposition) and for Ve, but not for Me, which retrogrades near inferior conjunction. A
  pyswisseph scan, 2000–2029, one sample a day, counting days retrograde and outside the astro-core §7.2 retrograde
  combustion orb, gives these median magnitudes (and the share of all days that are fainter): Ma −1.36 (94%), Ju
  −2.55 (84%), Ve −4.46 (80%), Sa +0.28 (69%), Me +1.54 (17%; range +0.29 to +3.39). A retrograde Mercury is therefore
  Śakta here by its strength (PD 4.4) while its rays are near their faintest, which is exactly what PD 3.18 does not
  call Śakta. Mercury is Śakta in 28 of the 1000 skies of the Q9 probe (2.8%). A real case, the §11.3.10 chart
  2024-04-20 00:00 UT: Mercury retrograde in Pisces at 23.05°, 13.16° from the Sun (just outside its 12° retrograde
  orb), magnitude +3.0; Phaladīpikā state Śakta, conditions [`PD3.18/sphuta-rashmi`, `PD3.19/nicha`], raised from
  Atibhīta. Other retrograde-Mercury Śakta dates at 00:00 UT: 2024-08-27 (magnitude +2.01), 2024-11-27 (+0.49).
  Alternatives, not offered this pass: retrograde Ma, Ju, Sa only (medium.com, brightness at opposition), which also
  removes the Mercury case; "bright" as a magnitude or distance from the Sun (no source gives a threshold); "neutral
  sign or retrograde" (sanatanveda).
- **Q6 Varga of a benefic/malefic (PD Śānta, Khala): UNVERIFIED; no source holds the chosen reading.** PD 3.18 says
  only *saumyagrahavargayuktaḥ* (Sastri: "has reached the Varga of a benefic planet") and PD 3.19 *pāpagrahavargayātaḥ*,
  without naming the vargas, a weighting or the signs where the test applies. **Chosen [IMPL]:** the PD 3.3-weighted
  ṣaḍvarga of PD 3.2–3.4 (§11.3.5 `B`), tested only in a neutral's sign. This is this spec's construction: PD 3.2–3.4
  supply the vargas and the weights, and the symmetry of the list (§11.3.5) supplies the neutral-sign restriction; no
  text or commentary found states the procedure. Readings found or possible: the navāṃśa lord alone (medium.com
  "Navamsa especially", the only secondary reading found); the rāśi lord alone; the varga test in every sign, as the
  verse's wording would allow (it would then compete with the sign states, and PD gives no precedence). A state the
  test decides carries `restsOnVargaTest` (§11.3.1), and the chart states the reading once under `phaladeepika3`
  (`jaiminiSettingWarnings`, §9.3.3, UNVERIFIED).
- **Q7 Precedence.** No source ranks overlapping states. The grade rule (§11.3.3) is anchored in PD 3.20 and PD 4.4
  and extended to BPHS by analogy. Practitioners often list every state that applies (vijayajyoti gives Rahu
  "Dukhita, Vikala and Kopa" together), which is why the resolution also records `conditions`, every clause that held.
  It is emitted in the cross-check section (§11.3.8), for the cross-check and for explanations; `ChartResult` carries
  only the resolved state (§11.3.1), and, where the Q6 varga test decides that state, `restsOnVargaTest`. **[IMPL]**
- **Q8 Nodes.** vijayajyoti assigns states to Rahu; PVR and the plan do not. **Chosen: null** (§11.3.6).
- **Q9 Relationship basis: DISPUTED.** BPHS 45.8 names *adhimitra*, which exists only in the compound scheme (§3.3).
  PD 2.23 builds the same compound grades, but PD 4.10 says the natural relation alone is the authority and gives
  results fully, the temporal one being impermanent and stated "as the matter requires" (Sastri: natural relations are
  more fully effective than, and preferable to, temporal ones). Positions: compound, in both schemes (BPHS 45.8; PD
  2.23); natural, for the Phaladīpikā list (PD 4.10). A secondary worked example (vijayajyoti, Moon in Pisces with
  Jupiter in Capricorn called Deena, fixture E7c-B18) matches only the natural relation, in a BPHS reading.
  **Chosen:** follow `jaimini.dignity.relationshipMode` (compound by default) in both schemes, so the relation behind a
  Dīptādi state is the one §2.4 shows for the same chart and one switch governs §2.4, §11.2 and §11.3; `naisargika`
  reproduces PD 4.10 (and B18). This is not a textual preference for compound in PD. The choice matters: in a 1000-sky
  probe (oracle `avastha.py`, instants uniform in 1900–2100, seed 20261207) switching to `naisargika` changes 40.0% of
  the Phaladīpikā graha-states and 43.1% of the BPHS ones. A scheme-scoped basis (natural for `phaladeepika3` only,
  whatever the switch) is a candidate variant, not offered this pass.
- **Q10 Mercury's nature, in both schemes: DISPUTED.** Each scheme reads Mercury's natural nature, and each scheme's
  own text defines it the same way, differently from the profile default:
  - `bphs45`, through `malCo` (Vikala, *vikalaḥ pāpasaṃyutaḥ*): Mercury makes a graha in its sign Vikala only if
    Mercury counts as a malefic. BPHS 3.11 (*krūraḥ krūrayuto budhaḥ*, BPHS-Skt 3) makes Mercury malefic whenever it is
    joined with a malefic, and the same verse lists Rāhu and Ketu among the malefics.
  - `phaladeepika3`, through the varga weight `B` (§11.3.5): PD 2.27 (*sapāpaś ca vit*) makes Mercury malefic when
    joined with any malefic, Rāhu and Ketu included (the same verse lists them).

  Positions: Mercury malefic only when the malefics among its co-tenants outnumber the benefics, a tie going to the
  nearest (PVR's refinement, strength §B0.3; `strength.common.mercuryRule = majority` with `mercuryTieRule = nearest`,
  UNVERIFIED there, and `nodesCountForMercury = true`, the profile defaults); Mercury
  malefic whenever a malefic shares its sign (BPHS 3.11, PD 2.27; Santhanam's note to BPHS 27.10–11, strength §B0.3;
  `mercuryRule = anyMalefic` with `nodesCountForMercury = true`). **Chosen:** the profile's natures (§11.3.1), the ones
  `ChartResult.natures` shows, in both schemes; `anyMalefic` reproduces both texts. `anyMalefic` can only turn Mercury
  from benefic to malefic, so under it a `bphs45` state can only become Vikala and `B` can only fall. In the Q9 probe,
  `anyMalefic` changes 1.1% of the `bphs45` graha-states (77 of 7000, one in each of 77 charts: the Sun 62, Mars 9,
  Saturn 5, the Moon 1; every change is to Vikala), `B` for 1.7% of the graha-states and the Phaladīpikā state for 0.8%.
  A chart where it matters, 1916-04-08 12:00 UT (§11.3.10): the Sun in Pisces with Mercury and Jupiter. Mercury has one
  malefic (Su) and one benefic (Ju) co-tenant; under the default the tie goes to the nearer, Jupiter (1.67° against
  6.80°), so Mercury is benefic, the Sun's `malCo` is empty and the Sun is Dīna; under BPHS 3.11 Mercury, joined with the
  Sun, is malefic, `malCo` is [Me] and the Sun is Vikala (as under the tie rule `malefic`: all three Mercury settings,
  `mercuryRule`, `mercuryTieRule` and `nodesCountForMercury`, decide Mercury's nature, and in this chart changing the
  tie rule alone is enough to move it). In both readings the waning Moon (*kṣīṇendu*) that votes in Mercury's test
  is the §B0.3 pakṣa split, which is itself DISPUTED (Q11).
- **Q11 The Moon's nature (*kṣīṇendu*), in both schemes: DISPUTED.** BPHS 3.11 and PD 2.27 count the waning Moon
  (*kṣīṇendu*) among the malefics without saying where waning begins. The Moon's nature feeds `malCo` (`bphs45`
  Vikala: a malefic Moon in a graha's sign), `B` (`phaladeepika3`: the Moon as lord of a varga sign in Cancer,
  §11.3.5) and Mercury's nature (the Moon votes as a co-tenant, Q10). Positions (strength §B0.3, which marks the
  Moon's nature DISPUTED):
  - *Pakṣa split*: malefic in Kṛṣṇa pakṣa, `e = norm360(λMo − λSu) ≥ 180` (Santhanam's note to BPHS 27.10–11; Raman
    §52 read with §117–118; strength §B0.3 and functional §1.2, one rule for the whole chart). **This is the default**
    (the only reading implemented).
  - *Aṣṭamī rule*: benefic from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī, `84 ≤ e < 264`, malefic otherwise (Raman §53, whose
    "i.e." defines the decreasing Moon this way; AIFAS-SB p. 18, which also applies it to Dṛk bala, p. 38).

  **Chosen: the pakṣa split**, the chart's one rule for natural natures (functional §5 Q1). **No Moon-nature setting
  exists**: strength §B0.3 uses the Aṣṭamī rule only for the Moon's own Pakṣa bala
  (`strength.shadbala.paksha.moonMode = ramanAshtami`), and a Moon-nature setting for natures is deferred by the
  orchestrator (docs/plan/SCOPE.md, "Orchestrator rulings after the Wave 1 engine integration" (2026-12-08), ruling 6;
  strength C.7a lists what would change together); functional §5 Q1 records that such a setting would be a
  strength-unit change. So neither the default nor any profile setting
  reproduces the Aṣṭamī reading here. The choice matters: in the Q9 probe, re-running the natures with the Aṣṭamī Moon
  (Mercury's test included) changes the Moon's nature in 474 of the 1000 charts and Mercury's in 33; it changes 126 of
  the 7000 `bphs45` graha-states (1.80%, in 111 charts, each change to or from Vikala), 136 of the Phaladīpikā ones
  (1.94%, all through `B`: Śānta, Khala, Śakta, Nipīḍita) and `B` itself for 489 (6.99%). That is more than Mercury's
  dispute (Q10: 1.1% of the `bphs45` states). The change runs both ways: a Moon with `e < 84` turns malefic, one with
  `180 ≤ e < 264` turns benefic. Charts:
  - 1916-04-08 12:00 UT (§11.3.10, fixture `E7c-H4.byMoonNature`, worked by hand): the Moon at Ge 2.7724, 67.14° ahead
    of the Sun, is waxing but before Śukla Aṣṭamī, so benefic by pakṣa and malefic by the Aṣṭamī rule. Saturn, its only
    co-tenant, goes from Pramudita to Vikala (`malCo` [Mo]). Nothing else changes: the Moon is not among Mercury's
    co-tenants, and the Sun, the only graha whose placement reaches a neutral's sign, has no varga lord that is the
    Moon.
  - Probe output (oracle, not worked by hand): 2057-08-30 18:22:19 UT, `e` = 7.21°, the Sun in Leo with the Moon goes
    from Svastha to Vikala, and Mercury and Venus in Cancer from Śānta to Khala (`B` 2 → 1 and 2.5 → 1); 2031-04-10
    06:49:33 UT, `e` = 213.51°, Mars goes from Vikala to Duḥkhita.

#### 11.3.10 Reference vectors

External and text-derived vectors, with full citations and how each was obtained, are in
`test/fixtures/external/E7c.json` (one per state per scheme, plus precedence, boundary and node cases; the real-sky
vectors `E7c-B20` to `E7c-B23` show both readings of Q3, `E7c-B22` and `E7c-B23` the Vikala clause beside it, and `E7c-P10` is a graha set in the Sun's rays by every
measure: inside its orb in longitude, in kālāṃśa at any latitude up to 66° and on the sky). Five end-to-end charts are
worked by hand below (positions: pyswisseph 2.10.03, Lahiri, geocentric, mean node, SE files `resources/ephe`; natures
under the strength §B0.3 defaults; combustion under astro-core §7.2 defaults; yuddha under the default
northern-latitude rule). These five are **[HAND]**: expected states were applied by hand from the
clauses above, then re-checked with a throwaway script written from this section only (not from the engine). The last
two show the DISPUTED readings at work: 1916-04-08 Mercury's nature in BPHS Vikala (Q10, fixture `E7c-H4`,
`byMercuryRule`) and the Moon's (Q11, `E7c-H4.byMoonNature`), 2024-04-20 Śakta for a faint retrograde Mercury (Q5,
`E7c-H5`). A position cell gives the sign and degree to four decimals, `R` when retrograde, `comb` when combust and the
war a graha lost; the first word of a state cell is the key.

| Instant (UT) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| 2025-03-23 00:00 — positions | Pi 8.3956 | Sg 14.4449 | Ge 26.7130 | Pi 11.7616 R, comb | Ta 20.4576 | Pi 8.4716 R, comb | Aq 29.1874 comb |
| bphs45 | vikala (adhimitra; malCo Me, Ra) | duhkhita | dina | kopa | dina | kopa | kopa |
| phaladeepika3 | mudita | suduhkhita | khala (B = 0.5) | vikala | khala (B = 1) | vikala | vikala |
| 2023-03-02 05:00:00 — positions | Aq 17.1627 | Ge 18.8996 | Ta 25.4161 | Aq 4.5597 comb, lost war to Sa | Pi 17.9621, lost war to Ve | Pi 17.9372 | Aq 5.1870 comb |
| bphs45 | khala (greatEnemy; malCo Me, Sa: Khala 8 > Vikala 7) | dina | shanta | kopa | svastha | dipta | kopa |
| phaladeepika3 | suduhkhita | khala (B = 1.5) | mudita | vikala | nipidita | pradipta | vikala |
| 1998-10-01 00:00 — Mo, Ju, Sa only | — | Cp 8.9875 | — | — | Aq 27.2916 R, malCo Ke | — | Ar 8.0579 R |
| bphs45 | | shanta (mitra: Saturn 4th from Capricorn) | | | vikala (mitra 4, lowered to 7 by malCo Ke) | | khala (greatEnemy) |
| phaladeepika3 | | mudita (friend's sign) | | | mudita (Śakta does not lower 4) | | shakta (atibhita 10 raised to 6) |
| 1916-04-08 12:00 — positions | Pi 25.6292 | Ge 2.7724 | Cn 19.4294 | Pi 18.8307 comb | Pi 20.5010 comb | Ta 10.4602 | Ge 17.5652 |
| bphs45 | dina (sama; malCo none, Mercury benefic by the tie rule) | vikala (adhimitra; malCo Sa) | vikala (adhimitra; malCo Ke) | kopa | kopa | svastha | pramudita |
| bphs45, Mercury by BPHS 3.11 (`anyMalefic`) | vikala (sama; malCo Me) | vikala | vikala | kopa | kopa | svastha | pramudita |
| bphs45, Moon by the Aṣṭamī rule (Q11; no setting) | dina | vikala | vikala | kopa | kopa | svastha | vikala (adhimitra; malCo Mo) |
| phaladeepika3 (either Mercury rule) | khala (B = 1) | mudita | atibhita | vikala | vikala | svastha | mudita |
| 2024-04-20 00:00 — Me only | — | — | — | Pi 23.0524 R, mag +3.00, malCo Ra | — | — | — |
| bphs45 | | | | vikala (mitra 4, lowered to 7 by malCo Ra) | | | |
| phaladeepika3 | | | | shakta (atibhita 10 raised to 6) | | | |

Inputs behind the table: 2025-03-23: Moon waning (malefic); Mercury malefic (co-tenants Su, Ra malefic vs Ve benefic);
combustion distances Me 3.366 (R orb 12), Ve 0.076 (R orb 8), Sa 9.208 (orb 15); no pair within 1°.
2023-03-02: Moon waxing (benefic); Mercury malefic (Su, Sa); combustion distances Me 12.603 (orb 14), Sa 11.976
(orb 15). Two wars under the default `northernLatitude`: Ju–Ve, 0.0249° apart (Jupiter ahead), won by Venus (latitude
−0.6191 against −1.1076); Me–Sa, 0.627° apart, won by Saturn (−1.2758 against −2.1462). The instant is 36 min before
the Ju–Ve conjunction (05:35:54 UT, where the two are 3e-6° apart and a ΔT change of 0.3 s would reverse their order),
so the longitude order that `lesserLongitude` and `higherLongitude` read is about 36 min of relative motion (0.997°/day)
away from a tie and does not depend on the ΔT model. The other victor rules
(astro-core §7.4.4): `lesserLongitude` and `brightness` give Ju–Ve to Venus (lesser longitude; −3.94 against
−2.09 mag) and Me–Sa to Mercury (lesser longitude; −0.66 against 0.89 mag); `higherLongitude` gives Ju–Ve to Jupiter
and Me–Sa to Saturn. Only the Ju–Ve result changes a state: under `higherLongitude` the Phaladīpikā states are Jupiter
Svastha and Venus Nipīḍita (Mercury and Saturn are combust, hence Vikala, whoever wins; bphs45 reads no war). The
per-rule wars and states are the fixture's `E7c-H2.byVictorRule`.
1998-10-01: Saturn 155.7° from the Sun; Ketu in Aquarius with Jupiter. The Moon in Capricorn, alone there: relation
to Saturn (in Aries, 4th from Capricorn) natural neutral, temporal friend → friend; 115.21° from the Sun, so not
combust, and benefic under either reading of Q11. The B values: 2025-03-23 Mars lords (D1…D30) Me, Mo, Sa, Me, Ma, Ve
→ only D30 benefic → 0.5; Jupiter Ve, Su, Sa, Mo, Sa, Sa → only D1 benefic → 1. 2023-03-02
Moon: Me, Mo, Ve, Ju, Sa, Me → D2 + D3 + D9 → 1.5.
1916-04-08: Moon waxing (benefic; 67.14° ahead of the Sun), before Śukla Aṣṭamī (`e < 84`), so malefic under the
Aṣṭamī rule (Q11): Saturn, the Moon's only co-tenant in Gemini, is then Vikala; nothing else changes (the record is
`E7c-H4.byMoonNature`). Mercury's co-tenants in Pisces are the Sun (malefic) and Jupiter (benefic), a tie under
`majority`; the default tie rule `nearest` (UNVERIFIED, strength §B0.3) takes Jupiter, 1.6703° away against the Sun's
6.7984°, so Mercury is benefic; `mercuryTieRule = malefic` or `mercuryRule = anyMalefic`
makes it malefic (`nodesCountForMercury` changes nothing: no node is in Pisces). Relations (§3.3): Sun to Jupiter
natural friend, temporal enemy (same sign) → neutral; Moon to Mercury and Saturn to Mercury natural friend, Pisces 10th
from Gemini → great friend; Mars to the Moon natural friend, Gemini 12th from Cancer → great friend (Mars is
debilitated, §11.3.9 Q2); Mercury to Jupiter natural neutral, same sign → enemy. Combustion distances Me 6.798 (orb 14),
Ju 5.128 (orb 11); no pair within 1° (Me–Ju 1.670). Sun's B: lords Ju, Su, Ma, Sa, Sa, Ma → only D1 benefic → 1 (no
lord is Mercury, so B is the same under every Mercury rule). Under `anyMalefic` only the Sun's state changes (Jupiter
gains Me in `malCo` but is Kopa either way); the per-rule records are the fixture's `E7c-H4.byMercuryRule`.
2024-04-20: Mercury in Pisces (its debilitation) with Venus (benefic) and Rāhu; relation to Jupiter (in Aries, 2nd
from Pisces) natural neutral, temporal friend → friend; combustion distance 13.159 (retrograde orb 12); Mercury–Venus
1.066° apart, so no war; magnitude +3.00 (swe_pheno_ut, as astro-core §7.4.4 reads it).

---------------------------------------------------------------------------------------------------

## 12. Graha yuddha (planetary war): pointer to astro-core §7.4

**Superseded by E7a (plan D20).** The single definition of graha yuddha (participants, separation window, victor
chain, samāgama, the `excludeCombust` flag, output, warnings and the settings upgrade) is astro-core §7.4, settings
group `core.grahaYuddha`. `computeDignity` is the only detector; this section defines nothing of its own.

Sources (kept from the old text, now cited in astro-core §7.4.9): **[VERIFIED BPHS 27.20]** says only that the
shadbala difference is transferred to the victor (strength §B3.6) and names no victor rule. **[VERIFIED BS 17.1-12]**:
the southern, dim planet is defeated (17.9); a large, bright planet wins even if southern (17.10); equal brightness is
samāgama, not war (17.11); footnote 7 on Venus. The Sūrya Siddhānta itself has now been read (Burgess 1860, SS 7.1,
7.18–7.23, swaveda.com); its 1° interval (7.19) is not measured in ecliptic longitude, so the 1° longitude window
rests on Raman, *Graha and Bhava Balas* §76 and NORTH-STAR §2.10 (astro-core §7.4.9). SS 7.21 ("and even in the
south if powerful") and BS 17.10 put brightness above latitude, while the default `northernLatitude` (C.G. Rajan;
NORTH-STAR §2.10) puts latitude first: **DISPUTED**, astro-core §7.4.11 items 7–8 (also `venusAlwaysWins`).

Changes from the old text of this section:
- The `jaimini.yuddha` group is **removed** at defaults epoch 1 (D21, D37; astro-core §7.4.8):
  - `jaimini.yuddha.maxSeparationDeg` maps to `core.grahaYuddha.maxSeparationDeg`;
  - `jaimini.yuddha.winnerRule` is mapped by the upgrade's `migrate` step: `northernLatitude` to `victorRule =
    northernLatitude`; `brightness` to `victorRule = brightness`; `latitudeVenusAlwaysWins` to `victorRule =
    northernLatitude` plus `venusAlwaysWins = true`. A conflicting customised value of `core.grahaYuddha` wins and is
    reported in an upgrade note.
- The old `angularSeparation(λa, λb) = |((λa − λb + 180) mod 360) − 180|` was in fact a difference in longitude, not
  an angular distance on the sky; astro-core §7.4.3 now names it `sep = |signedDiff(λa, λb)|`. Values are unchanged.
- `northernLatitude` with a latitude tie now falls back to brightness and then ends in samāgama (no longer to lesser
  longitude); `brightness` without magnitudes falls back to latitude instead of failing.
- Output per war adds `loser` and a typed `rule` (the step that decided); qualifying pairs that are not wars are
  listed in `yuddhaExcluded` with reason `combust` or `samagama` (astro-core §7.4.5).

The T-GY vectors (§13) stay valid under astro-core §7.4: every pair has distinct latitudes and magnitudes, so
`northernLatitude` and `brightness` decide on their first step and the winners are unchanged. External vectors:
YD-1 to YD-9 in astro-core §7.4.10 and `test/fixtures/external/E7a.json`.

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

### T-SD: Sputa drishti, virupas [SCRIPT; strength §B0.4 `bphsVerse`; Jupiter's +45 VERIFIED, §4.2]

**Two superseded cells.** The JU cells at δ = 150 and δ = 270 still print 30, the value under the withdrawn `(lo, hi]`
bands. Under the `[lo, hi)` bands of §4.2 (strength §B0.4) they are **0** at δ = 150 and **15** at δ = 270; every
other cell is unchanged. The printed cells change together with the two tests that still read them as printed
(E7a's verbatim copy `test/dignity/spec-tables.ts` and E7b's `oracle/tests/test_strength_ext.py`, which evaluates
this table under `(lo, hi]`); until then use 0 and 15.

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

### T-KK: Kārakāṃśa (§6.2)

Book rows: the input is the chart's printed D1 longitudes (E8.json holds them); the D9 sign comes from vargas §2.

| # | Input | Expected | Prov. |
|---|---|---|---|
| KK-01 | PVR Chart 28 ("A lady", 1971-09-12) | AK MO (29 Ta 39) → **Vi** | [PUB-PVR-JH Chart 28, p. 248; EXT E8-KK-01] |
| KK-02 | PVR Chart 29 ("A lady", 1969-07-08) | AK RA (1 Pi 12, advancement 28°48′) → **Cn** (actual longitude; `30 − d` would give Pi) | [PUB-PVR-JH Chart 29, p. 249; E8-KK-02] |
| KK-03 | PVR Chart 46 ("A male", 1971-05-09) | AK VE (25 Pi 13) → **Aq** | [PUB-PVR-JH Chart 46, p. 300; text p. 299; E8-KK-03] |
| KK-04 | PVR Chart 75 (Rectification Example 1, 1966-11-30) | AK SA (29 Aq 32) → **Ge** | [PUB-PVR-JH Chart 75, p. 429; E8-KK-04] |
| KK-05 | C-A; C-B; C-C mean node; C-C true node | Pi (SU); Sc (VE); Pi (MO); Li (RA) | [SCRIPT] |
| KK-06 | SU 25.5, MO 200.0, MA 10.0, ME 52.0, JU 130.25, VE 115.5, SA 245.0, RA 345.0; `eight`, `full` | SU+VE **AK (shared**, both exactly 25°30′), AmK vacant, ME BK, MO MK, RA PiK, JU PK, MA GK, SA DK. Kārakāṃśa candidates [SU Sc, VE Aq], `ambiguous: true`. One `KARAKA_TIE`, severity `warning`, data {karaka 'AK', planets 'Su,Ve', vacant 'AmK', tiePrecision 'full'} | [SCRIPT; tie rule PUB-PVR §8.2 and BPHS 32.13-17; input constructed; E8-KK-06] |
| KK-07 | KK-06 with SU = 25.5 + 0.5/3600 | `full`: SU AK alone, VE AmK, candidates [SU Sc], `ambiguous: false`, no `KARAKA_TIE`. `arcsecond`: as KK-06 (both floor to 91800″), with tiePrecision 'arcsecond' | [SCRIPT] |
| KK-08 | CK-04 input | Candidates [RA Cn] (RA at 0° Pi, D9 from the actual longitude), `ambiguous: false`. Two `KARAKA_TIE`, both `info`: {MK, 'Su,Mo', 'PiK'} then {GK, 'Me,Sa', 'DK'} | [SCRIPT] |

### T-VA: Varga ārūḍhas (§7.4)

Book rows: input = the printed D1 longitudes and ascendant (JHora printouts, E8.json); varga signs by vargas §2 (BPHS
rules, the defaults); arudhas by §7.1/§7.3 with default settings. Every asserted value was checked to be unchanged when
any one printed longitude moves by −0.5′, +0.5′ or +0.99′ (rounding or truncation of the printout), except where noted.

| # | Input | Expected | Prov. |
|---|---|---|---|
| VA-01 | PVR Chart 2, "Arudha exercise" (D-16) | D16 lagna Sg. A1..A12 = Aq, Ar, Sg, Sc, Sg, Aq, Pi, Vi, Ta, Sg, Sg, Aq (UL = A12 = Aq). Sc → MA (rule 1, 2 vs 1), Aq → RA (rule 1, 1 vs 0) = CL-07 | [PUB-PVR Exercise 12, p. 89, answer p. 99; PUB-PVR-JH Chart 2; E8-VA-01] |
| VA-02 | PVR Chart 15, Satyam Gaur (D-24) | lagna Li, AL **Aq** | [PUB-PVR-JH Chart 15, p. 176; E8-VA-02] |
| VA-03 | PVR Chart 15, Shivam Gaur (D-24) | lagna Sc, AL **Cp** (Sc → KE by rule 1, counting RA; §7.3). `parashariSingle`: AL Pi | [same; E8-VA-03] |
| VA-04 | PVR Charts 75–76 (Rectification Example 1) | D-4: lagna Ar, AL **Aq**. D-9: lagna Ar, AL **Sg**. D-10: lagna Cp, AL **Vi**. D-24: lagna Ta, AL **Pi** | [PUB-PVR-JH Charts 75–76, pp. 429–430; the text, p. 430, also says the D-10 AL is in Virgo; E8-VA-04] |
| VA-05 | PVR Chart 28 (D-9) | lagna Li, AL **Aq** | [PUB-PVR-JH p. 248; E8-VA-05] |
| VA-06 | PVR Chart 29 (D-9) | lagna Aq, AL **Sg**, UL (A12) **Pi**. Sc → MA by rule 2 (2 vs 1), Aq → RA by rule 1. `parashariSingle`: AL Sc | [PUB-PVR-JH p. 249; Example 73 text, pp. 249–250, gives the UL sign and the rule-2 counts; E8-VA-06]. The printed ME 6 Ge 40 lies exactly on a navamsa boundary (the printout shows ME in Sg, which is what the half-open rule gives). A5, A8 and A10 depend on ME's navamsa and are **not** asserted. AL, UL, the Aquarius co-lord and the kārakāṃśa do not depend on it. The Scorpio co-lord does: rule 2 counts ME's aspect on MA (Example 73's own reason), and ME in Sc (printed − 0.5′) no longer aspects MA in Vi. It is asserted with ME as printed only. |
| VA-07 | PVR Chart 46 (D-9) | lagna Pi, AL **Sg** (raw pada Pi is the house itself, so the 10th from it) | [PUB-PVR-JH p. 300; E8-VA-07] |
| VA-S1 | C-A, D9 | lagna Pi. Cn, Le, Vi, Ar, Vi, Li, Cp, Cp, Aq, Li, Li, Sg (UL Sg). Sc → KE (rule 1), Aq → SA (rule 0) | [SCRIPT] |
| VA-S2 | C-A, D10 | lagna Pi. Ge, Sg, Pi, Le, Li, Ar, Ta, Cn, Aq, Vi, Ta, Ar (UL Ar). Sc → MA (rule 5; MA and KE are both in Le, so no pada depends on it), Aq → SA (rule 0) | [SCRIPT] |
| VA-S3 | Delhi 2000 (display §13.3 Chart A: 2000-01-01 17:30 IST, 28.6139 N 77.209 E), D9 | lagna Aq. Sc, Ta, Ge, Cp, Pi, Sc, Ta, Sg, Le, Vi, Le, Pi (UL Pi). Sc → KE (rule 0), Aq → SA (rule 1) | [SCRIPT] |
| VA-S4 | Delhi 2000, D10 | lagna Sc. Cn, Le, Ta, Ar, Ta, Aq, Cp, Li, Li, Sc, Cn, Le (UL Le). Sc → MA by **rule 5** (§7.4 [IMPL]), Aq → SA (rule 1). Lord KE would give AL Cp | [SCRIPT] |
| VA-S5 | any chart | `byVarga.D1` deep-equals the top-level set; one entry per key of `vargas.charts` | [rule] |

### T-MD: Gulika and Māndi conventions (§9.3)

| # | Input | Expected | Prov. |
|---|---|---|---|
| MD-01 | The table | `T_DAY` = 26, 22, 18, 14, 10, 6, 2 and `T_NIGHT` = 10, 6, 2, 26, 22, 18, 14 (Sun..Sat); `T_NIGHT[w] = T_DAY[(w+4) mod 7]` | [PUB-PD XXV.2, p. 278; PUB-PM p. 77; E8-MD-01] |
| MD-02 | Sunday, day of 32 ghaṭīs: sunrise 05:40, sunset 18:28 | `keralaGhatiTable`: 27.7333… ghaṭīs after sunrise (book: 27.73) = 11 h 05 m 36 s → 16:45:36 | [PUB-PM p. 77; E8-MD-02] |
| MD-03 | Saturday, night of 34 ghaṭīs | `keralaGhatiTable`: 15.8666… ghaṭīs after sunset (book: 15.86, truncated) = 6 h 20 m 48 s after sunset | [PUB-PM p. 78; E8-MD-03] |
| MD-04 | Friday, day of 30 ghaṭīs: sunrise 06:00, sunset 18:00 | Saturn is the 2nd part, 07:30–09:00. `keralaGhatiTable` 6 ghaṭīs → 08:24:00 (0.6 of the part). Gulika `end` 7½ ghaṭīs → 09:00:00. `start` 07:30:00; `middle` 08:15:00 | [PUB-PM p. 78 (6 and 7½); start and middle by §9.3.1 arithmetic; E8-MD-04] |
| MD-05 | Mumbai, Sunday 2014-05-11, day birth; sunrise 06:20, sunset 19:16 (local clock, as given) | `keralaGhatiTable` 17:32:32 (06:20 + 26/30 × 12 h 56 m = 06:20 + 11:12:32). Gulika `start` 16:02:00 (7th part; part = 1 h 37 m) | [PUB-BVB; E8-MD-05] |
| MD-06 | Chennai 13.0827 N 80.2707 E, Monday 1990-01-01 12:00 IST, default settings | Sunrise 06:34:55, sunset 17:49:48. Saturn part = 6th, 13:36:43–15:01:05. Gulika (`start`) Ar 14°43′; Māndi (`middle`, 14:18:54) Ar 26°13′ (the page truncates to the arcminute) | [PUB-JHC; E8-MD-06]. SCRIPT (SE, `hinduGeometric`): sunrise 06:34:55.57, sunset 17:49:47.65, Gulika Ar 14°43′43″, Māndi Ar 26°13′49″ |
| MD-07 | Ahmedabad (23°01′ N 72°37′ E, inferred, §9.3.2), Thursday 2023-01-26 14:00 IST, day | JHora Gulika **Pi 02°28′59.81″** (`start`, 3rd part); printed birth lagna Ta 12°46′22.86″ | [PUB-MS; E8-MD-07]. SCRIPT Pi 02°28′27″, lagna Ta 12°46′03″ |
| MD-08 | same day, 20:00 IST, night | JHora Gulika **Sc 02°59′34.61″** (`start`, 6th night part); printed birth lagna Le 04°33′52.15″ | [PUB-MS; E8-MD-08]. SCRIPT Sc 02°59′42″, lagna Le 04°33′48″ |
| MD-09 | Saturday 2023-01-28 15:00 IST, day | JHora Gulika **Cp 13°41′23.86″** (`start` = the lagna at sunrise); printed birth lagna Ta 29°26′23.68″ | [PUB-MS; E8-MD-09]. SCRIPT Cp 13°41′12″, lagna Ta 29°26′04″ |
| MD-10 | C-A, C-B, C-C | the `start`, `middle`, `end` and `keralaGhatiTable` values printed with each chart below | [SCRIPT] |
| MD-11 | Defaults; `bphsSynonym`; `pvrBook`; `mandiPoint = keralaGhatiTable`; `mandiPoint = end` (any non-polar chart) | `gulikaEqualsMandi` false / true / false / false / false. `UPAGRAHA_CONVENTION` data {start, middle, 'jhora'} / none / {middle, start, 'pvrBook'} / {start, keralaGhatiTable, null} / {start, end, null}. `UNVERIFIED_RULE` for Māndi only in the last case | [rule] |

Informational only (not asserted; the date is inferred): IDV, Vishnu's Delhi example (a Wednesday; sunrise 05:59:26,
sunset 18:46:38). The hand table gives 11:57:26 and Li 26°56′; the JHora values he reports are Li 11°45′ (start),
Li 22°07′ (middle) and Sc 2°19′ (end). They could not be reproduced to better than a few arcminutes for any date tried.

### T-PO: Polar availability (§8.7, §9.4)

Tromsø 69.6489 N 18.95508 E, `Europe/Oslo` (UTC+1). Settings: defaults plus `core.sunrise.definition =
upperLimbRefracted` (the TAD definition). TAD: 26 Nov 2026 sunrise 10:56, sunset 12:05; 27 Nov sunrise 11:20, sunset
11:42; 28 Nov to 31 Dec "Down, doesn't rise". (Under the default `hinduGeometric` there is no sunrise on 26 or 27 Nov
either.)

| # | Birth (local) | Expected | Prov. |
|---|---|---|---|
| PO-01 | 2026-12-07 12:00 (also under default settings) | Special lagnas: `sunriseJdUt`, `elapsedMinutes`, `ghatis`, `bhava`, `hora`, `ghati`, `varnadaSign`, `pranapada` null; `sree` a number. Upagrahas: the five Sun-based are numbers; the six time-based are null; `gulikaEqualsMandi` false. Warnings: `SUNRISE_POLAR` scope `specialLagnas` (`data.missing` `'sunrise'`, `ghatiUnit` `'civil24min'`) and scope `upagrahas` (`data.missing` `'sunrise'`, `period` null); no `UPAGRAHA_CONVENTION`. (`vedicDayAt` returns `missing: ['sunrise']` only, astro-core §6.4.3.) | [PUB-TAD; E8-PO-01] |
| PO-02 | 2026-11-27 11:30 (Friday; between sunrise and sunset; no next sunrise) | Everything defined. Gulika and Māndi numbers, `night: false`, Saturn = 2nd day part. `UPAGRAHA_CONVENTION` present; no `SUNRISE_POLAR` from §8.7/§9.4 | [PUB-TAD; E8-PO-02] |
| PO-03 | 2026-11-27 12:00 (after sunset; no next sunrise) | Special lagnas defined (`civil24min`). The six time-based upagrahas null. One `SUNRISE_POLAR` scope `upagrahas`, `data.missing` `'nextSunrise'`, `data.period` `'night'` | [PUB-TAD; E8-PO-03] |
| PO-04 | PO-03 with `specialLagna.ghatiUnit = vedicDay` | `sunriseJdUt` and `elapsedMinutes` defined; `ghatis`, `bhava`, `hora`, `ghati`, `varnadaSign`, `pranapada` null; `sree` defined. `SUNRISE_POLAR` scope `specialLagnas` (`missing` `'nextSunrise'`, `ghatiUnit` `'vedicDay'`) and scope `upagrahas` | [PUB-TAD; E8-PO-04] |

Vorkuta 67.4974 N 64.0611 E, `Europe/Moscow` (UTC+3, 76 min behind local mean time; k = 0). Defaults
(`hinduGeometric`, the airless centre crossing). JPL-HZ (astro-core E5-VD-13): the Sun rises at 2020-07-07
20:04:01.3 UT (Tuesday 23:04 MSK, Wednesday 00:20 local mean time), ending the midnight sun; it sets at 2020-07-08
19:20:20.2 UT and rises again at 20:18:03.2 UT. SE `hinduGeometric` is geocentric (26.7 s earlier at the sunrise,
13.4 s later at the sunset), hence 60 s on the instants.

| # | Birth (local) | Expected | Prov. |
|---|---|---|---|
| PO-05 | 2020-07-07 23:30 (Tuesday on the clock) | Vedic weekday Wednesday (astro-core §6.4.3 G6: civil weekday + 1); day birth; everything defined, no `SUNRISE_POLAR`, `UPAGRAHA_CONVENTION` {start, middle, 'jhora'}. Day parts from Mercury (part = (sunset − sunrise)/8 = 174.54 min): Gulika (start) part 4, 2020-07-08 04:47:38 UT; Māndi (middle) part 4, 06:14:55 UT; Kāla part 5, 09:09:27 UT; Mṛtyu part 7, 14:58:32 UT; Ardhaprahara part 1, 2020-07-07 21:31:18 UT; Yamaghaṇṭaka part 2, 2020-07-08 00:25:50 UT (each ±60 s). `elapsedMinutes` 25.98 ± 1. With Tuesday's lords Saturn would be the 5th part and Gulika 2 h 54.5 min later | [PUB-JPL-HZ via E5-VD-13; E8-PO-05] |
| PO-06 | 2020-07-07 23:00 | No Vedic day (window w's sunrise is after t, window w − 1 has none): as PO-01 under the defaults, `vedicDayAt` `missing: ['sunrise']` | [PUB-JPL-HZ via E5-VD-13; E8-PO-06] |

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
- Karakas: CK-05. Arudhas: AR-02. Kārakāṃśa (AK SU): **Pi** (either node type). Varga ārūḍhas: VA-S1, VA-S2.
- Δ = 1090.9356 min. S0 = Cn 27°15′40″ (117.261157°). BL Ar 29°59′42″, HL Aq 02°43′44″, GL Ta 10°55′50″, SL Ta 25°17′19″, PP (Sun at birth) Vi 22°40′01″, PP (`sunAt=sunrise`) Vi 21°56′21″. Varnada (Ta lagna, Aq HL): default signParity+lagnaParity **Ar** (zero difference → 12, counted backward from Pi); signParity+resultParity Ar; countParity (either final rule) Ge.
- Night lords (Thu, `bphsEighth`): MO MA ME JU VE SA SU –. Saturn part = 6th: 01:46:53–03:07:48.
  - Gulika (start, default) **Ge 04°35′45″**. Māndi (middle, default since E8; 02:27:20) **Ge 13°48′26″**. `end` (03:07:48) = Ge 22°43′07″. Before E8 the Māndi default was `start`, the same Ge 04°35′45″ as Gulika.
  - Māndi `keralaGhatiTable`: Thursday night, `T_NIGHT[4]` = 22 → 02:57:00 → **Ge 20°21′53″**, portion 6 (0.8667 of Saturn's part).
  - Kaala (middle): `bphsEighth` 7th part 03:48:15 → Cn 01°26′49″; `afterSaturn` 8th part 05:09:09 → Cn 18°42′36″.
  - Mrityu (middle) 21:03:43 → Pi 10°56′56″. Ardhaprahara (middle) 22:24:37 → Ar 08°58′02″. Yamaghantaka (middle) 23:45:32 → Ta 03°42′10″. These three are the same in both schemes.
- Moon nakshatra Pushya pada 1, navamsa Le. Baladi: SU Bala, MO Mrita, MA Kumara, ME Yuva, JU Mrita, VE Kumara, SA Kumara.
- Rasi aspects of lagna sign Ta: Cn, Li, Cp.

**C-B**: 1990-06-15 10:30:00 IST, Mumbai 19.0760 N 72.8777 E. JD_UT 2448057.708333.
- Sunrise 06:00:37, sunset 19:17:04, next sunrise 06-16 06:00:45.
- Vedic weekday **Friday**, day birth.
- SU Ge 00°07′25″, MO Aq 17°44′55″, MA Pi 17°06′15″, ME Ta 11°27′54″, JU Ge 22°05′57″, VE Ar 24°42′26″, SA Cp 00°19′18″, RA (mean) Cp 15°59′10″ (true Cp 14°23′24″). ASC Cn 29°52′08″.
- Dignity (panchadha): SU FRIEND, MO FRIEND, MA GREAT_FRIEND, ME GREAT_FRIEND, JU NEUTRAL (natural E + temporal F), VE FRIEND, SA OWN.
- Karakas CK-06. Arudhas AR-04. Kārakāṃśa (AK VE): **Sc**.
- Δ = 269.3833 min. S0 = Ta 29°56′42″. BL Le 07°17′27″, HL Li 14°38′12″, GL Ta 06°40′27″, SL Ta 29°04′50″, PP (birth) Ge 27°02′25″, PP (sunrise) Li 26°51′42″. Varnada (Cn lagna, Li HL): default **Aq** (signParity, either final rule); countParity (either final rule) Sg.
- Day lords (Fri, `bphsEighth`): VE SA SU MO MA ME JU –. Saturn part = 2nd: 07:40:10–09:19:43.
  - Gulika (start) **Ge 21°44′22″**. Māndi (middle, default) **Cn 02°49′24″**. End Cn 13°56′12″.
  - Māndi `keralaGhatiTable`: Friday day, `T_DAY[5]` = 6 → 08:39:54 → **Cn 05°02′23″**, portion 2 (0.6 of Saturn's part).
  - Kaala (middle): `bphsEighth` 10:09:30 → Cn 25°11′05″; `afterSaturn` 11:49:03 → Le 18°15′03″.
  - Yamaghantaka (middle): `bphsEighth` 16:47:44 → Li 27°57′51″; `afterSaturn` 18:27:17 → Sc 20°09′54″.
- Moon Shatabhisha pada 4, navamsa Pi.

**C-C**: 2000-01-01 12:00:00 UTC, London 51.5074 N 0.1278 W. JD_UT 2451545.0.
- Sunrise 08:06:09, sunset 16:01:36, next sunrise 01-02 08:06:04.
- Vedic weekday **Saturday**, day birth.
- SU Sg 16°30′57″, MO Li 19°28′14″, MA Aq 04°06′36″, ME Sg 08°02′10″, JU Ar 01°24′00″, VE Sc 07°42′45″, SA Ar 16°32′33″, RA (mean) Cn 11°11′15″ (true Cn 10°06′03″). ASC Ar 00°09′41″.
- Dignity (panchadha): SU NEUTRAL, MO FRIEND, MA FRIEND, ME ENEMY, JU GREAT_FRIEND, VE FRIEND, SA DEBILITATED.
- Karakas CK-07/08/09. Arudhas AR-05. Kārakāṃśa: mean node AK MO → **Pi**; true node AK RA (true Cn 10°06′03″) → **Li**.
- Δ = 233.8376 min. S0 = Sg 16°21′01″. BL Aq 14°48′34″, HL Ar 13°16′08″, GL Li 08°38′50″, SL Pi 15°51′56″, PP (birth) Cn 15°42′14″, PP (sunrise) Cn 15°32′18″.
- Varnada (Ar lagna, Ar HL): **Ta** (default, `lagnaParity`) vs **Aq** (`resultParity`), under either `addSubBy`. This vector discriminates the `finalCountBy` settings. C-A and C-B discriminate the `addSubBy` settings.
- Day lords (Sat): SA first. Saturn part = 1st: 08:06:09–09:05:35. Gulika (start) **Sg 14°33′02″** (the lagna at sunrise, which is not the Sun's longitude). Māndi (middle, default) **Sg 22°39′53″**. End Cp 01°55′51″.
- Māndi `keralaGhatiTable`: Saturday day, `T_DAY[6]` = 2 → 08:37:51 → **Sg 23°14′34″**, portion 1 (0.5333 of Saturn's part).
- Kaala (middle): `bphsEighth` 09:35:18 → Cp 12°44′41″; `afterSaturn` 10:34:44 → Aq 10°34′30″.
- Moon Swati pada 4, navamsa Pi.

Vector count summary: dignity 27, relationships 42 + 10, graha drishti 14, sputa 88, rasi drishti 12 + 7, karakas 10, arudha 5 charts (60 padas) + 12 single + 7 co-lord, special lagnas 12 + varnada 19 × 4 settings + pranapada 6, upagrahas 5 Sun-based + 56 portion cells + 3 charts × time-based, nakshatra 13 + tara 30, baladi 15, jagradadi 4, yuddha 5 + negatives. E8: kārakāṃśa 8 (4 published), varga ārūḍhas 7 published + 5 SCRIPT, Gulika/Māndi conventions 11 (9 published), polar availability 6 (4 TAD, 2 JPL-HZ via E5-VD-13); external vectors with full citations in `test/fixtures/external/E8.json`.

---------------------------------------------------------------------------------------------------

## 14. Errata found in published sources (do not encode)

| Source | Location | Printed | Correct | Reason |
|---|---|---|---|---|
| PVR | §5.2 Example 7 (BL) | Pi 10°17′ | Le 05°47′ | Uses 1°/min, which contradicts his own "1 rasi / 2 h" and BPHS 5.2-3 |
| PVR | §4.4 Exercise 7 answer, Upaketu | Sc 19°1′ | Ar 13°19′ | Upaketu = Sun − 30° (BPHS 3.61-64, PVR Table 9) |
| PVR | §3.5 Exercise 6 answer (JU vs VE) | VE natural neutral → "enemy" | natural enemy → GREAT_ENEMY | PVR Table 7 and BPHS 3.55 |
| PVR | Table 14 | "Venus" listed twice | 2nd entry (2°28′) = Saturn | Only Saturn is unassigned |
| PVR | §3.3 item (3) | Mars MT "Le" | Ar | PVR Table 6, BPHS 3.51-54 |
| Sharma BPHS | 26.12 (Jupiter sputa drishti) | "+15" | +45 (VERIFIED, §4.2) | Santhanam's translation of v. 12 reads "increase it by 45" (BPHS-S1, strength.md §0); +45 also gives continuity and Jupiter's full 9th aspect (§4.2) |

## 15. UNVERIFIED items (must stay visible in UI "rule info" and in code comments)

1. JHora software defaults for: node dignities, node aspects, karaka count, portion lord-less placement, Varnada final direction, ghati unit, co-lord counting details. (Gulika at the start of Saturn's part is now supported by published JHora output, MS; co-lord rule 1 counting the nodes by PVR-JH Chart 15.) The Māndi default `middle` rests on secondary evidence only: PYJH source, the JHC page and PVR's 2009 forum reply (IDV), which leaves start or middle open. No JHora printout of Māndi was found. Every user-visible text says so ("Jagannātha Horā convention, per secondary sources": setting label and DISPUTED sources, `UPAGRAHA_CONVENTION`, the defaults notice; §9.3.3).
2. *Withdrawn (E7a, §4.2).* The Jupiter sputa-drishti constant +45 is VERIFIED in Santhanam's translation of BPHS 26.12 ("increase it by 45"), and the drops at δ = 150 and δ = 270 follow from that verse's whole-sign bands (`[lo, hi)`, §4.2; T-SD). The entry keeps its number so that the item numbers cited elsewhere stay valid.
3. The `jupiterLike` node aspects: classical source not located.
4. `sevenNoPitri` attribution to B.V. Raman.
5. Varnada (DISPUTED): `finalCountBy` (`lagnaParity` default vs the literal `resultParity`) and `addSubBy` attributions (B.V. Raman / Sanjay Rath via secondary sources only); the mod-12 reduction and the zero-difference → 12 rule.
6. Sree lagna classical source (PVR only).
7. Pranapada `sunAt=sunrise` variant.
8. Māndi `end` (no source located). The `keralaGhatiTable` and `middle` values are sourced (§9.3.2); the attribution of `middle` to JHora is secondary (item 1).
9. Tara bala classical verse; graha yuddha 1° threshold; Sūrya Siddhānta victor rules (seen only via BS footnote).
10. PVR co-lord rules: whether nodes count as "planets" in rule 1, the self-dispositor in rule 2, and the final fallback.
11. Jaimini Upadesa Sutra numbering (1.1.2-4) for rasi drishti.
12. Upapada `byLagnaParity` variant (known only through the BPHS 30 translator's note).
13. The δ direction in BPHS 26.6-8: the Sharma wording is reversed against vv. 11–12 and is read as a translation slip (§4.2, strength §B0.4). (The Jupiter-constant half of this item is withdrawn with item 2.)
14. Varga ārūḍhas: co-lord rule 5 on the in-varga degree (`vargaDeg`, an app convention) and the `30 − d` node reversal inside vargas (§7.4). No published varga value depends on it; PYJH does not reverse the nodes.
15. The availability predicate of §8.7/§9.4 for a birth on the last day before a polar night is an app rule (the texts assume an ordinary day).
16. `upagraha.kalaVelaPoint = end` (Kaala, Mrityu, Ardhaprahara and Yamaghantaka at the end of their lord's part): no source located. `middle` is PVR §4.3 and `start` PVR's footnote 9 (§9.3.2).
17. Dīptādi Kopa (DISPUTED, §11.3.9 Q3): *arkasaṃyuta* is read as combustion (BPHS-G, BPHS-S, PVR §15.4.3); the
    literal same-sign reading of BPHS-Skt is not offered by any setting.
18. Dīptādi Śakta (DISPUTED, §11.3.9 Q5): retrograde (JSD 26 and secondary readings; PD 4.2, 4.4, 4.5) is used for
    all five star-planets; PD 3.18's own condition, bright unclouded rays, has no threshold in any source and is not
    offered by any setting.
19. Dīptādi varga of a benefic or malefic, `phaladeepika3` Śānta and Khala (UNVERIFIED, §11.3.9 Q6): the PD
    3.3-weighted ṣaḍvarga of PD 3.2–3.4, tested only in a neutral's sign, is this spec's construction; no source states
    the procedure.
20. The Moon's nature in both Dīptādi schemes (DISPUTED, §11.3.9 Q11): the pakṣa split of strength §B0.3 is used;
    the Aṣṭamī rule (Raman §53, AIFAS-SB p. 18) is not offered for natures by any setting (functional §5 Q1); such a
    setting is deferred (docs/plan/SCOPE.md, rulings of 2026-12-08, ruling 6).

## 16. Source URLs

- BPHS (Sharma tr., djvu text): https://archive.org/download/ParasharaHoraSastra/BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt
- BPHS Santhanam vol. 1 (scan, not text-searchable here): https://archive.org/download/BPHSEnglish/BPHS%20-%201%20RSanthanam.pdf
- BPHS Sanskrit verse pages: https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-72 ; …/chapter-5/verse-13 ; …/chapter-5/verse-14
- PVR textbook (free PDF by author): https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf
- Brihat Samhita ch. 17 (Chidambaram Iyer): https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc228918.html
- Secondary only (never relied on alone for a default): https://jagannathhora.com/?p=31549 (Gulika/Mandi), https://jagannathhora.com/graha-yuddha-planetary-war/ , https://www.barbarapijan.com/bpa/Amsha/lagna_vishesika_hora_bhava_ghati.htm (BPHS ch. 5 restatement)
- E8 sources (read 2026-12-07):
  - Phaladeepika, Sastri tr. (djvu text): https://archive.org/download/Phaladeepika2ndEd.1950ByVSubrahmanyaSastri/Phaladeepika%202nd%20Ed.%201950%20by%20V%20Subrahmanya%20Sastri_djvu.txt
  - Prasna Marga Part I, Raman tr. (djvu text): https://archive.org/download/PrasnaMargaBVR/Prasna%20Marga%201_djvu.txt
  - PyJHora mirrors: https://github.com/hardikbansal07/PyJHora-hb/blob/6efcfc65eefe88d8863362c76dd4fade53bc7d3e/src/jhora/panchanga/drik.py ; https://github.com/alyssNitin/PyJHora/blob/79acd2a747207c291523fdaac09f4db5eeee8e1e/src/jhora/horoscope/chart/house.py
  - IndiaDivine threads: https://www.indiadivine.org/content/topic/1516171-mandi-calculation-in-jhora-correct/ ; https://www.indiadivine.org/content/topic/1423520-fw-mandi-calculation-in-jhora-correct/
  - Mandi study (Saptarishis Astrology): https://saptarishisastrology.com/wp-content/uploads/2023/01/astrological-study-of-mandi-part-1-by-upendra-singh-bhadoriya-and-bhavika-joshi.pdf
  - jagannathahora.com Mandi calculator (secondary): https://jagannathahora.com/mandi-calculator
  - Bhavan notes (secondary): https://www.slideshare.net/ProfAnthonyWriter/calculation-and-interpretation-of-gulika-and-mandi
  - timeanddate.com Tromsø: https://www.timeanddate.com/sun/norway/tromso?month=11&year=2026 ; https://www.timeanddate.com/sun/norway/tromso?month=12&year=2026

## 17. Cross-check extension `jaimini2-ext` (E8)

Both sides emit this section for every dump case (TS `dumpExt/jaimini.ts` `jaimini2ExtDump`, oracle
`jaimini.jaimini2_ext`), computed from the case's chart under its `dump_settings.calc` patch. `null` only when the
section throws (as for every extension). Numbers compare at the dump tolerance (1e-9); everything else by equality.
Sign indices 0..11 (Ar = 0); planet ids `Su Mo Ma Me Ju Ve Sa Ra Ke`.

```
{
  "karakamsha":   { "candidates": [[planet, d9Sign], ...],      // §6.2 order
                    "ambiguous": bool, "rule_id": "jaimini.karakamsha.rath-pvr" },
  "karaka_ties":  [ { "karaka": code, "planets": [planet, ...], "vacant": [code, ...],
                      "severity": "warning" | "info" }, ... ],  // §6.1 group order; [] when none
  "special_lagnas": { "sunrise_jd": num|null, "elapsed_minutes": num|null, "ghatis": num|null,
                      "varnada": sign|null, "sree": num, "pranapada": num|null },   // §8, §8.7
  "time_upagrahas": { "<name>": { "lon": num, "instant_jd": num, "portion": int, "night": bool } | null, ... },
                    // names: gulika, mandi, kaala, mrityu, ardhaprahara, yamaghantaka (§9.3, §9.4)
  "gulika_equals_mandi": bool,
  "polar": { "special_lagnas": bool, "upagrahas": bool },   // true when §8.7 / §9.4 emitted SUNRISE_POLAR
  "convention": { "gulika": str, "mandi": str, "preset": str|null } | null,   // the UPAGRAHA_CONVENTION data, or null if not emitted
  "by_varga": { "<V>": { "lagna": sign, "padas": [sign × 12 (A1..A12)], "ul": sign, "ul_house": 12|2,
                         "co_lords": { "scorpio": [planet, rule], "aquarius": [planet, rule] } }, ... }
                    // one entry per key of vargas.charts, D1 included (§7.4); rule = 0..5, "fallback" or "parashariSingle"
}
```

Variant sweep (the "Māndi sweep"), each a `dump_settings.calc` patch applied to the standard case set:
- `jaimini.upagraha.mandiPoint` ∈ {`start`, `middle`, `end`, `keralaGhatiTable`} × `gulikaPoint` ∈ {`start`,
  `middle`, `end`};
- `jaimini.upagraha.portionLordless = afterSaturn` (Māndi and Gulika must not change; the kalavelas may);
- `jaimini.karaka.tiePrecision = arcsecond`; `jaimini.arudha.coLord = parashariSingle`;
  `jaimini.arudha.upapadaHouse = byLagnaParity`; `jaimini.specialLagna.ghatiUnit = vedicDay`;
- `core.nodes.type = true` (moves Rahu, hence possibly the AK and the kārakāṃśa);
- `core.sunrise.definition = upperLimbRefracted` (§8.7/§9.4 through astro-core §6.4);
- `core.sunrise.useElevation = true` with `upperLimbRefracted`, with `discCentreRefracted` and with the default
  `hinduGeometric` (the place elevation through astro-core §6.1 Review log 11). The generated cases stand at `alt` 0,
  where these patches change nothing, so the same patches are also cross-checked on the standard cases raised to
  500–4000 m (a separate case file; the sweep runner takes the generated set only);
- the other `jaimini2-ext` leaves: `upagraha.kalaVelaPoint` ∈ {`start`, `end`}; `pvrBook` with `afterSaturn`;
  `keralaGhatiTable` with `afterSaturn`; `karaka.scheme` ∈ {`sevenNoPitri`, `sevenMatruPutraSame` + `arcsecond`};
  `arudha.exceptions = none`; `varnada` {`countParity`, `resultParity`}; `pranapada.sunAt = sunrise` with
  `ghatiUnit = vedicDay`; `core.nodes.type = true` with `arcsecond`, `parashariSingle` and `byLagnaParity`.
The variant file is `oracle/variants/jaimini.json` (section `jaimini2-ext`). The polar cases of T-PO need their own
places and dates, which the case generator does not produce (latitudes −60° to 66°): Tromsø (PO-01..04, TAD, with
`core.sunrise.definition = upperLimbRefracted`, PO-01 also under the defaults) and Vorkuta (PO-05, PO-06, JPL-HZ via
E5-VD-13, under the default `hinduGeometric`: the sunrise that ends the midnight sun falls at 23:04 on the zone clock,
so PO-05, a civil-Tuesday 23:30 birth, is in Wednesday's Vedic day, and PO-06 at 23:00 is in none). They are
asserted per vector in both test suites (E8.json `E8-PO-01..06`), and the E8 reconciliation cross-checked a dense
instant scan over all four polar transitions (Tromsø polar-night onset and end, midnight-sun onset and end; a 69° S
site) with 0 diffs.
Acceptance: 0 diffs in every variant.


## Review log

Adversarial review, 2026-12-06. The reviewer re-derived the tables and formulas from the BPHS Sharma text (archive.org djvu txt), the PVR textbook PDF, enjoylearningsanskrit.com (BPHS 5.12-5.14), wisdomlib Brihat Samhita ch. 17, and PyJHora source (secondary). Vectors were recomputed with independent throwaway scripts under `$SCRATCH/research/rev/`: `chk.py` (charts), `rules.py` (dignity/karaka/arudha), `gy.py` (yuddha), `vl.py` (varnada), `fl.py` and `fl2.py` (float boundaries).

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


### E8 reconciliation (2026-12-07)

The TS engine and the independent oracle were cross-checked on `jaimini2-ext` and the core keys `karakas`, `arudhas`,
`special_lagnas` and `upagrahas`: 500 standard cases, the §17 sweep (29 patches × 100 cases), 30 constructed karaka-tie
instants (each under `arcsecond`, `arcsecond` + `sevenMatruPutraSame`, and `full`) and 1632 polar instants × 3
settings. No rule difference was found. One spec gap was closed:

- **§8.6, Prāṇapada under `ghatiUnit = vedicDay`.** The text gave V only in its `civil24min` form (`Δmin · 2.5`). Both
  implementations already used `V = 60·G` in the §8 ghaṭī unit; §8.6 now says so.

### E8 integration with E5 (2026-12-07)

The special lagnas and upagrahas read E5's final `vedicDayAt` (astro-core §6.4.3, after E5 fix round 1); chart.ts
passes it as `ChartContext.day`. Changes:

- **§9.2 `w`.** The text called the weekday "the civil date of t_sr at the place". After E5's two-frames analysis
  (astro-core §6.4.1, §6.4.3 G6) that is wrong at the polar edges: a sunrise just before the clock midnight starts the
  next date's Vedic day. `w` is now defined as the Vedic day's vara; new vector PO-05 (Vorkuta, JPL via E5-VD-13)
  pins it (Saturn the 4th part of a Wednesday, not the 5th of the civil Tuesday), and PO-06 the instant before that
  sunrise (no Vedic day). Both implementations already read `day.vara`; neither needed a change.
- **`core.sunrise.useElevation`.** It moves the Vedic day, so it moves these sections, but the oracle did not declare
  it (a `useElevation` patch nulled the oracle side). The oracle now passes it with the case's `alt` (§0.3 table,
  §17 sweep). The citations of the Vedic-day contract now point to astro-core §6.4.3 instead of §6.2.

### E8 fix round 1 (2026-12-07)

- **Sources and vector bookkeeping.** §0.1 gains the `JPL-HZ` key (the Vorkuta instants of PO-05 and PO-06, taken
  from astro-core's E5-VD-13); T-PO cites it as `[PUB-JPL-HZ via E5-VD-13]`. The §13 vector count says polar
  availability 6 (4 TAD, 2 JPL-HZ) and §17 describes both places and `E8-PO-01..06`.
- **§14 / §15 follow §4.2 (E7a).** The +45 Jupiter constant is VERIFIED (§4.2), so the §14 erratum no longer says
  UNVERIFIED, §15 item 2 is withdrawn (kept as a numbered entry so cited item numbers stay valid) and item 13 keeps
  only the δ-direction reading. Items 14 and 15 now follow item 13; new item 16 (`kalaVelaPoint = end`, no source).
  T-SD's header no longer calls +45 UNVERIFIED and flags the two Jupiter cells §4.2 supersedes (δ 150 → 0, δ 270 →
  15); the printed cells change together with the two tests of other packages that still read them as printed.
- **§9.3.3 default change.** The epoch-1 rationale claimed that Gulika stays at the start and that the two points
  were equal. Both are false for a stored Gulika-`middle` or Gulika-`end` user, who is offered the change too (the
  registry has no per-entry condition). The rationale now says only what is true for every recipient, and tells a
  Gulika-`middle` user that adopting would put Māndi on Gulika. The intended condition (`gulikaPoint = start`) is
  recorded under "Who is offered it".
- **JHora attribution.** Every user-visible text of the Māndi `middle` value now says "per secondary sources" (§15
  item 1): setting label and help, the `UPAGRAHA_CONVENTION` text, the preset label, the defaults notice. `mandiPoint`
  and `gulikaPoint` are DISPUTED (§0.3) with one source line per position (§9.3.3 "Setting texts").
- **`kalaVelaPoint`.** Its setting texts are specified (§9.3.3), and `end`, which has no located source, gets an
  `UNVERIFIED_RULE` like Māndi `end` (§9.3.3 Warnings, §15 item 16).

### E8 requests from E7c (2026-12-07)

- **§0.3** gains the row for `jaimini.avastha.deeptadiScheme` (`bphs45` | `phaladeepika3`, §11.3; settings unit
  `avastha`), requested by the E7c fix report.
- **§15** gains items 17–20 for §11.3.9 Q3 (Kopa, DISPUTED), Q5 (Śakta, DISPUTED), Q6 (varga of a benefic or malefic,
  UNVERIFIED) and Q11 (the Moon's nature, DISPUTED), each pointing to §11.3.9. No rule, default or vector changes.

### Integration leftovers (2026-12-08)

- **§11.3.9 Q11 and §15 item 20** record the orchestrator's ruling 6 (docs/plan/SCOPE.md, "Orchestrator rulings after
  the Wave 1 engine integration" (2026-12-08)): a Moon-nature (Aṣṭamī) setting for natures is deferred. No rule,
  default or vector changes.
- **Checked, unchanged:** the §0.3 row for `jaimini.avastha.deeptadiScheme` and §15 items 17–20 (Q3, Q5, Q6, Q11) are
  present and point to §11.3.9 (`test/jaimini/spec-registers.test.ts`).

### Integration leftovers, round 3 (2026-12-08, orchestrator)

- **§0.3:** the rows `yuddha.maxSeparationDeg` and `yuddha.winnerRule` still read as settings this spec introduces,
  although §12 removes the `jaimini.yuddha` group at defaults epoch 1. Both rows are now struck through and marked
  removed, each pointing to its `core.grahaYuddha.*` successor (astro-core §7.4.1, the upgrade table of §7.4.8, and §12
  here): `maxSeparationDeg` maps to `core.grahaYuddha.maxSeparationDeg`; `winnerRule` is mapped by the `migrate` step to
  `victorRule` (plus `venusAlwaysWins = true` for `latitudeVenusAlwaysWins`). Checked against
  `src/shared/settings/yuddha.ts` `REMOVED`, which holds both keys. No rule, default or vector changes.
