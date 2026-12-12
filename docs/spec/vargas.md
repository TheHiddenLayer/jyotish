# Spec: Divisional Charts (Vargas), Vargottama, Vimshopaka Bala

Status: research spec, authoritative input for `engine/vargas`. Priority is correctness.
Scope: the mapping (sidereal longitude) → (varga sign) for D1–D60 (BPHS Shodashavarga) and the optional extras D5, D6, D8, D11, D81, D108, D144, D150. Also variant methods, deity/amsa-name tables, Vargottama, Vimshopaka weights and score, and amsa-group names. No interpretation.
Input: sidereal longitudes (Lahiri by default) from the ephemeris module. Their computation is out of scope here; see the positions/ayanamsa spec.

Labels used throughout:
- **[VERIFIED]**: I read the cited text myself in this research session. The page, verse, or section is given.
- **UNVERIFIED**: I could not read a primary source. The rule rests on a secondary source or on an implementation, or it is an interpretation. Do not present it as classical fact in the UI. Show it as "variant (source: …)".
- **COMPUTED**: a test vector produced by the reference script in Appendix A, which was written from the rules in this spec.
- **PUBLISHED**: a test vector taken from a published worked example. Each one was also recomputed by the script (§11.1).

---

## 0. Sources (citation keys)

| Key | Source | How accessed / exact location |
|---|---|---|
| BPHS-S | R. Santhanam (tr.), *Brihat Parasara Hora Sastra*, Vol. 1, Ranjan Publications (1984). | Scan at https://archive.org/download/BPHSEnglish/BPHS%20-%201%20RSanthanam.pdf. Text extracted with PDFKit, and pages rendered to images where the OCR was ambiguous. Ch. 6 "Sixteen divisions" is on printed pp. 68–89. (Printed page = PDF page + 1; checked on rendered pp. 95 and 97.) Ch. 7 vv. 17–27 with the Vimsopaka notes and table are on printed pp. 95–99. |
| BPHS-E | *Brihat Parasara Hora Sastra*, English e-text (Santhanam-derived), archive.org "ParasharaHoraSastra". | https://archive.org/stream/ParasharaHoraSastra/BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt (ch. 3 vv. 49–54, ch. 4, ch. 6, ch. 7). The verse numbering matches BPHS-S. |
| PVR-VA | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*. Free PDF hosted by the author. | https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf, ch. 6 §§6.2.1–6.2.20 (book pp. 52–60), §6.6 (pp. 63–65), Examples 11–27. |
| PVR-D3 | P.V.R. Narasimha Rao, "Interpreting Parasara's Dreshkana" (blog, 2005-03-07). | https://jyotish-blog.blogspot.com/2005/03/interpreting-parasaras-dreshkana.html |
| PVR-D2 | "Parasara's Hora Chart Decoded", credited "Courtesy: Modern Astrology (P.V.R. Narasimha Rao)". | https://blog.indianastrologysoftware.com/?p=4225 |
| RS-D2 | Raman Suprajarama, hora post on jyotish-blog (Aug 2005). | https://jyotish-blog.blogspot.com/2005/08/ |
| KH | "Hora Chart: Personal Finances…" handout on Kashinatha hora (Scribd 358506468). | https://www.scribd.com/document/358506468/hora1. Only search-engine excerpts were readable, so this source is **UNVERIFIED**. |
| PD | Mantreswara, *Phaladeepika*, ch. 3, tr. V. Subrahmanya Sastri (1950), wisdomlib OCR (not proofread). | https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621575.html |
| NP | *Narada Purana*, Purva-bhaga ch. 55, tr. G.V. Tagare, wisdomlib. | https://www.wisdomlib.org/hinduism/book/narada-purana-english/d/doc1547566.html |
| PyJHora | PyJHora (Python astrology library modelled on Jagannatha Hora): `jhora/horoscope/chart/charts.py`, `jhora/const.py`, `jhora/utils.py`. | Read as text only; never executed. Used **only** to define variants for which no primary text was found. Every rule taken from it is marked UNVERIFIED. |
| RAMAN-GBB | B.V. Raman, *Graha and Bhava Balas*, 13th ed. (UBS, preface 1992), the same copy as strength spec source RAMAN. | archive.org item `1050-jyotish-books-with-siderial-zodiac`, file "Bhava and Graha Balas_B.V.Raman 1996.pdf", OCR text layer (read 2026-12-07 for §1.5). Used: Art. 27–30 and Examples 6, 7 and 9 (printed pp. 18–23; Example 6, the relations of the Standard Horoscope's grahas to the Saptavarga lords, is on p. 19, the page Example 9 refers to), and the Standard Horoscope's nirayana longitudes (Ayanabala table "Conversion of Nirayana into Sayana Longitudes", printed p. 57). |
| NS | `docs/NORTH-STAR.md` §2.9 (dignity shape CAN-028, tatkalika "always computed from D1 placements"). | Repository document; a design authority below the plan, not a classical source. |

The Jagannatha Hora (JH) program and its help file could not be consulted directly. Statements about "what JH does" are therefore taken only from PVR-VA, PVR-D2 and PVR-D3 (all by the JH author), and are attributed to them.

---

## 1. Conventions (normative)

### 1.1 Sign indexing and classes
- `s ∈ {0..11}`: 0 = Aries, 1 = Taurus, … 11 = Pisces. The traditional 1-based number is `s+1`.
- **Odd sign** means the 1-based number is odd (Aries, Gemini, Leo, Libra, Sagittarius, Aquarius), i.e. `s % 2 == 0`. **Even sign** means `s % 2 == 1`. [BPHS-E ch. 4 vv. 5–5½: signs are "male and female" in alternation, starting with Aries.]
- **Modality** [BPHS-E ch. 4 vv. 5–5½: "Movable, Fixed and Dual are the names given to the 12 Rasis in order"]:
  - movable when `s % 3 == 0` (Ar, Cn, Li, Cp)
  - fixed when `s % 3 == 1` (Ta, Le, Sc, Aq)
  - dual when `s % 3 == 2` (Ge, Vi, Sg, Pi)
- **Element**:
  - fire when `s % 4 == 0` (Ar, Le, Sg)
  - earth when `s % 4 == 1` (Ta, Vi, Cp)
  - air when `s % 4 == 2` (Ge, Li, Aq)
  - water when `s % 4 == 3` (Cn, Sc, Pi)

  [BPHS-E ch. 4 vv. 6–24 gives each sign's element.]
- **"k-th sign from X"** is counted inclusively, so the 1st from X is X: `kth(X, k) = (X + k − 1) mod 12`. "Starting from sign S, the part with 0-based index p goes to" `(S + p) mod 12`. Counting is always zodiacal unless stated otherwise.
- Sign lords: Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju (BPHS-E ch. 4 vv. 6–24).

### 1.2 Input normalization (0/360 wrap)
```
function splitLongitude(lon: float64) -> (s: int 0..11, d: float64 in [0,30)):
    x = lon % 360            // JS: lon % 360 ; Python: math.fmod(lon, 360.0)  (sign of dividend)
    if x < 0:    x = x + 360
    if x >= 360: x = x - 360 // e.g. lon = -1e-15 -> x = 360.0 after rounding
    x = x + 0.0              // turn -0.0 into +0.0
    s = floor(x / 30)
    d = x - 30 * s
    if d < 0:   s = s - 1; d = d + 30     // defensive guard; never triggered in tests (§11.4)
    if d >= 30: s = s + 1; d = d - 30     // defensive guard
    return (s mod 12, d)
```
Notes:
- For `s ≥ 1`, `x − 30·s` is exact in IEEE-754 by the Sterbenz lemma, because `30s ≤ x < 2·30s`. For `s = 0`, `d = x` exactly. So `d` carries no rounding error beyond the error already in `x`.
- Exactly 0°00'00" of a sign belongs to that sign (half-open intervals `[30s, 30s+30)`).

### 1.3 Part (amsa) index for an equal division D-N
```
function partIndex(d, N) -> int 0..N-1:
    p = floor((d * N) / 30)      // evaluate exactly in this order: multiply, then divide
    if p > N-1: p = N-1          // clamp (only reachable if d rounds to 30)
    if p < 0:   p = 0
    return p
```
- Every part is half-open, `[k·30/N, (k+1)·30/N)`. A body exactly on a division boundary belongs to the **later** part. The task brief's rule `part = floor(deg_in_sign*N/30)` with a clamp at 30−ε is this rule.
- Classical support: BPHS-S ch. 6 defines parts only by fractions (e.g. "first half", "one third"). Every worked example in PVR-VA §6.2 uses `floor` with half-open ranges, e.g. "planets in 0°–7.5° … 7.5°–15°". BPHS does not explicitly say whether an exact boundary is inclusive. The later-part rule is the standard mathematical convention. It is consistent with the D30 ranges of PVR-VA §6.2.17 ("0°–5°, 5°–10° …"), but those ranges do not themselves say which side owns the shared endpoint. **UNVERIFIED** as an explicit classical statement.
- **Determinism requirement (N-version):** the TypeScript engine and the Python oracle MUST use the identical float64 expression `floor((d*N)/30)` and the `splitLongitude` above. Algebraically equal rewrites such as `floor(d/(30/N))` differ in the last ulp at some boundaries (§11.4). Such a difference is physically meaningless (about 1e-14°) but would produce false mismatches.
- **Cross-check protocol:** when comparing TS vs. Python vargas, feed both implementations the **same** input longitudes. That isolates varga logic from ephemeris differences. Ephemeris-level comparisons are separate. If a longitude is within 1e-6° of any varga boundary, also report it as "boundary-sensitive" and do not count it as a varga-logic failure unless the inputs were identical.
- **Numerical flag and birth-time warning are different things (E12).**
  - The 1e-6° "boundary-sensitive" flag above (`BOUNDARY_VARGA`, info) is a cross-check aid. 1e-6° is about 0.24 ms of
    Lagna motion at its mean speed and 6–7 ms of Moon motion: far below any birth-time uncertainty.
  - Whether a varga Lagna changes within the birth-time uncertainty is answered **in time** by astro-core
    §1.4.1–§1.4.8: the per-varga `status` and the `VARGA_LAGNA_UNSTABLE` and `BOUNDARY_SIGN` warnings.
  - The two are independent; neither implies the other.
- **Sign-change edges (E12).**
  - Within one part the varga sign is constant. So a varga's sign, and with it the varga Lagna, can change only at a part
    start (§1.3 above, or a D30 segment start under §2.1), and only where that part's sign differs from the preceding
    part's. The part before Ar 0° is the last part of Pi.
  - These part starts are the varga's **sign-change edges**: the only longitudes at which astro-core §1.4.3 can report a
    `lagna` change.
  - COMPUTED from the §2–§4 rules as written in this spec (a script written from the spec text, E12 research; no
    repository code):

  | Varga and method | Parts in 360° | Sign-change edges | Part starts with no sign change |
  |---|---|---|---|
  | D1 | 12 | 12 | — |
  | D2 `parashara` (default) | 24 | 12 | every sign start: the D2 sign changes only at 15° |
  | D10 | 120 | 114 | the starts of Ta, Cn, Vi, Sc, Cp and Pi |
  | D24 | 288 | 282 | the starts of Ta, Cn, Vi, Sc, Cp and Pi |
  | every other varga under its default method: D3, D4, D7, D9, D12, D16, D20, D27, D30 (60 segments), D40, D45, D60, D5, D6, D8, D11, D81, D108, D144, and D150 (experimental) | 12·N (D30: 60) | equal to the parts | — |
  | D2 `parivritti`, D2 `pvrEvenReverse` | 24 | 24 | — |
  | D2 `kashinatha` | 24 | 21 | Cn 15°, Le 15° and the start of Aq |
  | D2 `suprajarama` | 24 | 22 | the starts of Vi and Pi |
  | D3 `jagannatha`, D3 `parivritti` | 36 | 36 | — |
  | D3 `somanatha` | 36 | 34 | the starts of Le and Sg |
  | D60 `countFrom = aries`; D108 `d12ThenD9` and `parivritti`; D144 `parivritti` | 720; 1296; 1728 | equal to the parts | — |
  | any varga in `vargas.parivrittiOverride` (§3.3: `(N·s + p) mod 12`) | 12·N | equal to the parts: consecutive parts always differ by one sign | — |

- **Consequences** (used by astro-core §1.4.12):
  - **Containment.** Every sign start is a sign-change edge of D9. So the D9 Lagna's interval `[prevMs, nextMs)` lies
    inside the D1 Lagna's. The same holds for every varga in the table whose list of starts without a change names no
    sign start.
  - **No containment** for D2 `parashara`, D10, D24, D2 `kashinatha`, D2 `suprajarama` and D3 `somanatha`. Their
    segments can span a D1 sign change.
    - Example: under BPHS ch. 6 vv. 13–14 the last dasāṃśa of Ar (27°–30°) and the first of Ta (0°–3°) are both Cp. So
      the D10 Lagna stays Cp for 6° of Lagna motion across the Ar→Ta change (external vector E12-X-R01).
    - Such merged segments are why a D10 Lagna can last up to about 28 min at Delhi, where the JHB tutorial
      (astro-core §1.4.13) gives 9–15 min for one dasāṃśa (astro-core §1.4.14 item 4).
  - **Count per rotation.** In one sidereal day at a non-polar place the sidereal Lagna crosses each edge exactly once,
    less about 0.0004° (≈ 0.1 s). So, from a birth more than 1 s from every edge, a varga's Lagna changes exactly as
    many times in 86 164 s as it has sign-change edges.

### 1.4 Output record (per body, per varga)
```
VargaPosition { varga: "D9", method: "parashara", sign: 0..11, part: p (0-based), partCount: N,
                deity?: string, lord?: planet, vargaDeg?: float }
```
- `vargaDeg` is an **app convention** for display and for sorting within a varga sign. For equal divisions it is `d*N − 30*p` (in [0,30)). For D30 it is `(d − segStart)/(segEnd − segStart) * 30`. **UNVERIFIED**: no classical source defines a longitude inside a varga. PyJHora computes `(d*N) % 30` for every varga, D30 included, which is meaningless for unequal D30 segments. Do not use `vargaDeg` in any rule.
- The same mapping applies to every point with a longitude: Lagna, planets, nodes, upagrahas, special lagnas (PVR-VA §6.1: "planets, upagrahas, lagna or special lagnas").
- `dignity?: VargaDignity | null` (added by E7a): the graha's dignity read in this varga sign, §1.5. It is set for the nine grahas Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke in every varga the engine computes (D1 included, and every §4 extra varga when computed). It is `null` for every other point (Lagna, upagrahas, special lagnas).

### 1.5 Varga dignity (`VargaPosition.dignity`)

Added by E7a (plan-fixes E7 item 1; plan-final §5 E7a). One pure function gives a graha's dignity in any varga sign:

```
vargaDignity(p, s, d1, settings, natalLon?) -> VargaDignity
  p         graha: Su Mo Ma Me Ju Ve Sa Ra Ke
  s         the graha's sign in this varga, 0..11 (§2–§4, with the configured method)
  d1[q]     the D1 sign (jaimini-misc §0.2 signIndex of the natal sidereal longitude) of each of the seven grahas
  settings  jaimini.dignity.nodeScheme, jaimini.dignity.relationshipMode, jaimini.dignity.exaltationScope
  natalLon  the graha's natal sidereal longitude; read only when the varga is D1 (for `partition`)
```

No other input is read. In particular the position inside the varga sign is never used: `vargaDeg` is an app
convention that no rule may use (§1.4), so every reading below is **sign level**, except `partition`, which exists
in D1 only.

#### 1.5.1 The record

| Field | Type | Definition |
|---|---|---|
| `inExaltSign` | boolean | `s == EXALT_SIGN[p]` |
| `inDebilSign` | boolean | `s == DEBIL_SIGN[p]`, where `DEBIL_SIGN[p] = (EXALT_SIGN[p] + 6) mod 12` |
| `inMtSign` | boolean | `s == MT_SIGN[p]` (the whole sign; the MT degree range is not applied outside D1) |
| `inOwnSign` | boolean | `s ∈ OWN[p]` |
| `lord` | one of the seven grahas | `LORD[s]`, the single Parashari lord of §1.1 (Sc → Ma, Aq → Sa). Never a node. |
| `naisargika` | `'friend' \| 'neutral' \| 'enemy' \| null` | `NAT[p][lord]`, the BPHS 3.55 table of jaimini-misc §3.1 (read the row of `p`). `null` when `p` is a node or `lord == p`. |
| `tatkalika` | `'friend' \| 'enemy' \| null` | `'friend'` iff `((d1[lord] − d1[p]) mod 12) + 1 ∈ {2, 3, 4, 10, 11, 12}`, else `'enemy'` (BPHS 3.56; jaimini-misc §3.2). Always from the **D1** signs, in every varga (§1.5.3). `null` when `p` is a node or `lord == p`. |
| `compound` | `'greatFriend' \| 'friend' \| 'neutral' \| 'enemy' \| 'greatEnemy' \| null` | The panchadha table of jaimini-misc §3.3 applied to (`naisargika`, `tatkalika`). `null` when either is `null`. Computed in every `relationshipMode`. |
| `partition` | `'exalted' \| 'moolatrikona' \| 'own' \| null` | D1 and the seven grahas only. Let `L` be the jaimini-misc §2.4 label of `p` at `natalLon` under the chart's settings (degree ranges of BPHS 3.51–54, `exaltationScope` honoured). `partition = L` if `L ∈ {exalted, moolatrikona, own}`, else `null`. Always `null` for nodes (their dignities are whole-sign only, jaimini-misc §2.3) and in every varga other than D1. |
| `display` | `DignityKey` | §1.5.2 |

Sign tables (seven grahas; jaimini-misc §2.1–2.2, VERIFIED there from BPHS 3.49–54):

| p | EXALT_SIGN | DEBIL_SIGN | MT_SIGN | OWN |
|---|---|---|---|---|
| Su | Ar | Li | Le | Le |
| Mo | Ta | Sc | Ta | Cn |
| Ma | Cp | Cn | Ar | Ar, Sc |
| Me | Vi | Pi | Vi | Ge, Vi |
| Ju | Cn | Cp | Sg | Sg, Pi |
| Ve | Pi | Vi | Li | Ta, Li |
| Sa | Li | Ar | Aq | Cp, Aq |

Nodes: the four signs come from jaimini-misc §2.3 for the chart's `jaimini.dignity.nodeScheme`
(`bphs47` default, `bphs47AltOwn`, `pvr`). Under `none` all four booleans are `false`.

Properties (checked for the seven grahas and all three node schemes):
- For the seven grahas `inOwnSign ⇔ lord == p`. For a node `lord ≠ p` always.
- Several booleans can hold together: Mercury in Vi has `inExaltSign`, `inMtSign` and `inOwnSign`; the Moon in Ta has
  `inExaltSign` and `inMtSign`; the Sun in Le, Mars in Ar, Jupiter in Sg, Venus in Li and Saturn in Aq have `inMtSign`
  and `inOwnSign`; Ketu in Sc under `bphs47` has `inExaltSign` and `inOwnSign`.
- `inDebilSign` is never true together with another boolean (no debilitation sign is an exaltation, MT or own sign of
  the same body in any scheme), so the position of `debilitated` in the precedence below never changes a result.

#### 1.5.2 Display label

```
display(p, rec):
  if rec.partition != null:  return rec.partition        // D1, seven grahas
  if rec.inDebilSign:        return 'debilitated'
  if rec.inExaltSign:        return 'exalted'
  if rec.inMtSign:           return 'moolatrikona'
  if rec.inOwnSign:          return 'own'
  if p in {Ra, Ke}:          return 'none'
  if jaimini.dignity.relationshipMode == 'naisargika':  return rec.naisargika    // 'friend' | 'neutral' | 'enemy'
  return rec.compound                                                              // 'panchadha' (default)
```

- Precedence (debilitated, exalted, moolatrikona, own, then the relation) is the plan's (plan-fixes E7 item 1) and NS
  CAN-028; it follows the effect grading of BPHS 3.59–60 (jaimini-misc §2.4).
- **D1 invariant:** in D1, `display` equals `DignityResult.dignity[p]` (jaimini-misc §2.4) for every graha under every
  setting. Reason: `partition` is non-null exactly when §2.4 returns exalted, MT or own; otherwise the planet is in none
  of those signs, and §2.4 then returns debilitated, the relation, or (nodes) the whole-sign node label, which are the
  remaining branches above. A test must assert this for random charts and every `exaltationScope`, `nodeScheme` and
  `relationshipMode`.
- Outside D1 the reading is sign level. Examples: the Moon in Ta in D9 → `exalted` (NS CAN-028 fixture); Mercury in Vi
  in D9 → `exalted`; Jupiter in Sg in D9 → `moolatrikona`; the Sun in Le in D2 → `moolatrikona` (**DISPUTED**, §12
  item 11: outside D1 this label names the MT *sign*; no MT strength follows from it). In D1 the Moon at Ta 15° → `partition = moolatrikona`, Mercury at Vi 25° → `partition = own` (NS fixtures).
- Combustion and planetary war are not part of the varga record: they exist in D1 only (`DignityResult.combustion`,
  `DignityResult.yuddha`, astro-core §7.2 and §7.4).

#### 1.5.3 Why the temporal relation always comes from D1

`tatkalika` (and therefore `compound`) is taken from the natal D1 placements in **every** varga. The alternative, the
temporal relation from the placements inside the same varga, is **not** provided for varga dignity, because both
published worked examples found contradict it (below). jaimini-misc §3.2 still ends with "Use whole-sign positions in
the chart being evaluated (D1 by default; a varga module passes its own varga signs)". For varga dignity this section
overrides that sentence; an amendment of jaimini-misc §3.2 is requested from its owner (E7a fix round 1). The one
module that does pass varga signs is Shadbala's Saptavargaja bala, and only under its non-default
`strength.shadbala.saptavargaja.temporalBasis = eachVarga` (strength §B1.2).

1. **BPHS-S p. 98–99 (Santhanam's note to ch. 7 vv. 21–25).** "In this context, Panchadha Sambandha or compound
   relationship is to be considered, as learnt by us from slokas 57-58 of ch. 3". His Venus table (birth 17-2-1984,
   22:35 IST, New Delhi; Venus 9s 4°32′30″) prints the relation to the lord of each Shadvarga sign: Adhimitra (D1 Cp,
   Saturn), Adhisatru (D2 Cn, Moon), Adhimitra (D3 Cp), Adhimitra (D9 Aq), Adhimitra (D12 Aq), Own (D30 Ta), total
   16.8. The D1 basis reproduces all six and the total; the varga basis gives Sama in D2, D3 and D12 and a total of
   14.9 (vector VD-1).
2. **RAMAN-GBB Example 6** (relations between planets and vargas in the Standard Horoscope, Saptavarga only; printed
   p. 19). From Raman's nirayana longitudes (Su 180°54′, Mo 311°17′, Ma 229°31′, Me 181°32′, Ju 84°01′, Ve 171°10′,
   Sa 124°23′; Moon note in §11.6), the D1 basis reproduces **49 of 49** printed relations; the varga basis reproduces 33 of 49
   (vector VD-2). Example 9 then uses the same relations (the Sun: 7.5 + 30 + 7.5 + 7.5 + 7.5 + 7.5 + 22.5 = 90).

NS §2.9 states the same rule ("always computed from D1 placements, even when dignity is evaluated in a varga").
A future `temporalBasis: 'varga'` setting would need its own source; it is not part of this pass (no stub, no key).

#### 1.5.4 Consumers

- Vimshopaka vishwa (§7.2) and the good-varga test (§8) read the record; their results are unchanged by this
  restatement (vectors W1–W9 and §11.2 still hold).
- The relations of every graha pair are already exposed, from D1, in `DignityResult.relationships`
  (`natural`, `temporal`, `compound`, 7 × 7, jaimini-misc §3); E7a adds no second matrix. For the seven grahas with
  `lord ≠ p`, the record's relations equal those entries: `naisargika = relationships.natural[p][lord]`,
  `tatkalika = relationships.temporal[p][lord]`, `compound = relationships.compound[p][lord]`, in every varga. A test
  asserts this identity on random charts.
- The renderer shows `display` (U2 owns `labels.ts`); it never recomputes a dignity (D24).
- Shadbala's Saptavargaja bala (strength §B1.2) keeps its own rules: moolatrikona counts in D1 only by default, as
  RAMAN-GBB Art. 30 says ("45 Shashtiamsas have to be allotted for a planet only when it is in its Moolatrikona Rasi,
  and not when it occupies any other of the 6 vargas"), and its temporal relation has its own `temporalBasis` setting
  (`d1` default, `eachVarga` variant). It may read the booleans, but `display` is not its input (§12 item 11).
- No setting is added and no warning is emitted by varga dignity. The D1 warnings of `computeDignity` (e.g.
  `exaltationScope = wholeSign`) already cover the settings it reads.

#### 1.5.5 Cross-check section `graha-ext` (docs/ARCHITECTURE.md extension registry; owner E7a)

TypeScript `src/engine/dumpExt/graha.ts` `grahaExtDump`, oracle `oracle/py/dignity.py` `graha_ext`. Both emit, for
the case's chart (default settings plus the case's `dump_settings.calc` patch):

```
"graha-ext": {
  "vargaDignity": {                       // every graha Su Mo Ma Me Ju Ve Sa Ra Ke (in this order)
    "<graha>": {                          // the 16 Shodashavarga keys D1 D2 D3 D4 D7 D9 D10 D12 D16 D20 D24 D27 D30 D40 D45 D60 (in this order)
      "<varga>": { "sign": int, "lord": str, "inExaltSign": bool, "inDebilSign": bool, "inMtSign": bool,
                   "inOwnSign": bool, "naisargika": str|null, "tatkalika": str|null, "compound": str|null,
                   "partition": str|null, "display": str }
    }
  },
  "yuddha":         [ { "a", "b", "separationDeg", "latA", "latB", "magA", "magB", "winner", "loser", "rule" } ],
  "yuddhaExcluded": [ { "a", "b", "separationDeg", "reason", "combustA", "combustB" } ],
  "combustionOrbs": { "<graha>": { "direct", "retrograde" } | null }   // Su … Ke in order; null for Su, Ra and Ke
}
```

- `combustionOrbs` (field owner IR-SU, docs/spec/redesign/IR-SU.md §3 and §8.2; the section's owner stays E7a): each
  graha's combustion orbs in the configured measure, `null` for a graha that has none (the Sun and the nodes).
  Compared exactly (the numbers are settings).

- Strings are the engine's literal values (`'greatFriend'`, `'Sa'`, `'northernLatitude'`, …). Lists are in the order
  of astro-core §7.4.5.
- Tolerances: the default rules of the canonical dump (integers, booleans, strings and nulls exact; every float 1e-9,
  `separationDeg`, `latA`/`latB` and the magnitudes included: the 1e-6 rule of `bodies.*.lat` applies to the `bodies`
  key only, and both sides read the same SE latitudes). No `TOLERANCE` hook.
- Magnitudes: `swe_pheno_ut(jd_ut, ipl, SEFLG_SWIEPH)` attribute 4 (astro-core §7.4.4 B) from the **app's SE build**
  on both sides, at the case's `jd_ut` with SE's ΔT fixed to the case's `delta_t`. The engine calls its own build
  (`sweph`, SE 2.10.04). The oracle's `graha_ext` gets the same call from that build through `node`
  (`dignity.app_build_magnitudes`; `JYOTISH_NODE` or `node` on PATH, as `gen_cases.py` needs for `delta_t`), and
  uses those values both in the dump and in its own victor decisions. The reason is the same as for `delta_t`
  (docs/ARCHITECTURE.md "Cross-check canonical dump"): pyswisseph 2.10.03's `swe_pheno` differs from 2.10.04's
  (§12 item 15). That is library-version noise, removed at the input and never absorbed by a tolerance. The oracle's
  rule logic stays independent; only this SE output is shared, as λ and β already are. Outside the dump (its tests
  and external vectors), the oracle uses pyswisseph's `pheno_ut`.
- Oracle `VARIANTS['graha-ext']` (`oracle/py/dignity.py`) is `sorted(GRAHA_DEFAULTS)`, 19 leaves: these nine,
  `core.grahaYuddha.{maxSeparationDeg, victorRule, venusAlwaysWins, excludeCombust}`,
  `jaimini.dignity.{nodeScheme, relationshipMode, exaltationScope}` and `core.combustion.{useRetrogradeOrbs, saturnOrb}`
  (the two combustion keys feed the `combust` exclusion, astro-core §7.2), plus the ten
  `core.combustion.orbs.<P>.direct` and `.retrograde` for P of Mo, Ma, Me, Ju and Ve (the orbs also give
  `combustionOrbs`, IR-SU §8.2). No varga method key is in the set: the
  oracle's `vargas` module implements the default methods only, so a case whose calc patch sets a varga method (or
  `core.combustion.measure`, or a sky leaf such as the ayanamsa) gets `graha-ext = null` on the oracle side, and
  varga-method patches are not cross-checked for `graha-ext`. Sweep files: `oracle/variants/yuddha.json`, every `victorRule` × `maxSeparationDeg`
  ∈ {0.5, 1, 1.5} × `excludeCombust` × `venusAlwaysWins` (plan-fixes E7 tests, 48 patches); `oracle/variants/vargas.json`,
  every `jaimini.dignity.nodeScheme` × `relationshipMode` × `exaltationScope` (16 patches), both on `graha-ext` only;
  `oracle/variants/synodic.json` (IR-SU §8.3), on `synodic-ext` and `graha-ext`.

#### 1.5.6 External vectors

VD-1 to VD-4 in `test/fixtures/external/E7a.json`, summarised in §11.6.

---

## 2. Shodashavarga: default (Parashari) rules

BPHS ch. 6 vv. 2–4 names the 16 vargas: Rasi, Hora, Drekkana, Chaturthamsa, Saptamsa, Navamsa, Dasamsa, Dvadasamsa, Shodasamsa, Vimsamsa, Chaturvimsamsa (Siddhamsa), Saptavimsamsa (Bhamsa/Nakshatramsa), Trimsamsa, Khavedamsa (Chatvarimsamsa), Akshavedamsa, Shashtiamsa [VERIFIED BPHS-S p. 68; BPHS-E ch. 6 vv. 2–4].

In the table below, `p = partIndex(d, N)`. "Start" means the D-sign of part 0, and part p goes to `(start + p) mod 12`.

| Key | N | Name | Rule (default) | Formula `sign =` | Citation |
|---|---:|---|---|---|---|
| D1 | 1 | Rasi (Kshetra) | the sign itself | `s` | BPHS ch. 6 v. 5 [VERIFIED BPHS-S p. 68]; PVR-VA §6.2.1 |
| D2 | 2 | Hora | Odd sign: first half (0–15°) is the Sun's hora, second half the Moon's. Even sign: reversed. Sun's hora is drawn in **Leo**, Moon's hora in **Cancer**. | `sunHora = (p==0) == isOdd(s)`; `sign = sunHora ? 4 : 3` | Lords: BPHS ch. 6 vv. 5–6 [VERIFIED BPHS-S pp. 68–69, with the speculum table]; PVR-VA §6.2.2; NP 55.3; PD 3.4. Leo/Cancer as chart signs: PVR-D2 ("View 1 … planets occupy only Cancer or Leo"). |
| D3 | 3 | Drekkana | 1st, 5th and 9th signs from the sign | `(s + 4p) mod 12` | BPHS ch. 6 vv. 7–8 [VERIFIED BPHS-S p. 69 and speculum p. 70]; PVR-VA §6.2.3 Ex. 11; PD 3.4 |
| D4 | 4 | Chaturthamsa (Turyamsa) | 1st, 4th, 7th, 10th from the sign ("lords of the 4 kendras from a Rasi") | `(s + 3p) mod 12` | BPHS ch. 6 v. 9 [VERIFIED BPHS-S pp. 70–71 with speculum]; PVR-VA §6.2.4 Ex. 12 |
| D7 | 7 | Saptamsa | Odd sign: from the sign itself. Even sign: from the 7th from it. Forward. | `((isOdd(s) ? s : s+6) + p) mod 12` | BPHS ch. 6 vv. 10–11 [VERIFIED BPHS-S p. 71: "for Taurus … Scorpio, Sagittarius, Capricorn etc."]; PVR-VA §6.2.7 Ex. 14; PD 3.6 |
| D9 | 9 | Navamsa | Movable: from the sign. Fixed: from the 9th. Dual: from the 5th. (Equivalently: fire from Ar, earth from Cp, air from Li, water from Cn.) | `(start9 + p) mod 12`, where `start9 = s` (movable), `s+8` (fixed), `s+4` (dual). Identity: `start9 = 9s mod 12`. | BPHS ch. 6 v. 12 [VERIFIED BPHS-S p. 72 "Navamsas of Aries … from Aries; from Capricorn for Taurus and from Libra for Gemini"]; PVR-VA §6.2.9 Ex. 16; NP 55.5; PD 3.4 |
| D10 | 10 | Dasamsa | Odd: from the sign. Even: from the 9th from it. Forward. | `((isOdd(s) ? s : s+8) + p) mod 12` | BPHS ch. 6 vv. 13–14 [VERIFIED BPHS-S p. 73]; PVR-VA §6.2.10 Ex. 17; PD 3.6 |
| D12 | 12 | Dvadasamsa | from the sign itself | `(s + p) mod 12` | BPHS ch. 6 v. 15 [VERIFIED BPHS-S pp. 73–74]; PVR-VA §6.2.12 Ex. 19; PD 3.4 |
| D16 | 16 | Shodasamsa (Kalamsa) | Movable: from Ar. Fixed: from Le. Dual: from Sg. | `(start16 + p) mod 12`, where `start16 ∈ {0, 4, 8}` by modality | BPHS ch. 6 v. 16 [VERIFIED BPHS-S pp. 74–75 speculum]; PVR-VA §6.2.13 Ex. 20 |
| D20 | 20 | Vimsamsa | Movable: from Ar. Fixed: from **Sg**. Dual: from **Le**. | `start20 ∈ {0, 8, 4}` by modality | BPHS ch. 6 vv. 17–21 [VERIFIED BPHS-S p. 76]; PVR-VA §6.2.14 Ex. 21 |
| D24 | 24 | Chaturvimsamsa (Siddhamsa) | Odd: from Le. Even: from Cn. Forward. | `((isOdd(s) ? 4 : 3) + p) mod 12` | BPHS ch. 6 vv. 22–23 [VERIFIED BPHS-S pp. 77–78 speculum]; PVR-VA §6.2.15 Ex. 22 |
| D27 | 27 | Saptavimsamsa (Bhamsa, Nakshatramsa) | Fire: from Ar. Earth: from Cn. Air: from Li. Water: from Cp. | `start27 = [0, 3, 6, 9][s % 4]`. Identity: `start27 = 27s mod 12`. | BPHS ch. 6 vv. 24–26 [VERIFIED BPHS-S pp. 78–79 notes and speculum]; PVR-VA §6.2.16 Ex. 23 |
| D30 | 30* | Trimsamsa (**unequal**) | See §2.1 | see §2.1 | BPHS ch. 6 vv. 27–28 [VERIFIED BPHS-S p. 80 speculum]; PVR-VA §6.2.17; PD 3.4; NP 55.4 |
| D40 | 40 | Khavedamsa (Chatvarimsamsa) | Odd: from Ar. Even: from Li. | `((isOdd(s) ? 0 : 6) + p) mod 12` | BPHS ch. 6 vv. 29–30 [VERIFIED BPHS-S pp. 80–81]; PVR-VA §6.2.18 Ex. 24 |
| D45 | 45 | Akshavedamsa | Movable: from Ar. Fixed: from Le. Dual: from Sg. | `start45 ∈ {0, 4, 8}` by modality | BPHS ch. 6 vv. 31–32 [VERIFIED BPHS-S pp. 81–82]; PVR-VA §6.2.19 Ex. 25 |
| D60 | 60 | Shashtiamsa | Count from the sign itself (default, see §3.6) | `(s + p) mod 12` | BPHS ch. 6 vv. 33–41 with Santhanam's note "Count 3 signs from Capricorn … Pisces" [VERIFIED BPHS-S p. 83]; PVR-VA §6.2.20 Ex. 26 |

Note on D4 wording: BPHS-S translates v. 9 as "commencing from Aries". Santhanam's own note and speculum (pp. 70–71) make clear that the four parts go to the same sign and the 4th, 7th and 10th from it: "The four Chaturthamsas of Aries are … Aries, Cancer, Libra and Capricorn".

### 2.1 D30 Trimsamsa (unequal), exact table
BPHS ch. 6 vv. 27–28 [VERIFIED]: "The Trimsamsa lords for an odd sign are Mars, Saturn, Jupiter, Mercury and Venus. Each of them in order rules 5, 5, 8, 7 and 5 degrees … In the case of an even sign, the quantum of Trimsamsa, planetary lordship and deities get reversed."

Each lord's segment is mapped to the sign of that lord with the same parity as the natal sign (odd → odd sign of the lord, even → even sign of the lord). Sources: BPHS-S p. 80 speculum, which lists odd "Aries, Aquarius, Sagittarius, Gemini, Libra" and even "Taurus, Virgo, Pisces, Capricorn, Scorpio" [VERIFIED]; PVR-VA §6.2.17 [VERIFIED].

| Sign parity | seg | d range (half-open) | lord | D30 sign | deity |
|---|---:|---|---|---|---|
| odd | 0 | [0, 5) | Mars | Aries | Agni |
| odd | 1 | [5, 10) | Saturn | Aquarius | Vayu |
| odd | 2 | [10, 18) | Jupiter | Sagittarius | Indra |
| odd | 3 | [18, 25) | Mercury | Gemini | Kubera |
| odd | 4 | [25, 30) | Venus | Libra | Varuna |
| even | 0 | [0, 5) | Venus | Taurus | Varuna |
| even | 1 | [5, 12) | Mercury | Virgo | Kubera |
| even | 2 | [12, 20) | Jupiter | Pisces | Indra |
| even | 3 | [20, 25) | Saturn | Capricorn | Vayu |
| even | 4 | [25, 30) | Mars | Scorpio | Agni |

```
D30(s, d):
   T = isOdd(s) ? [(5,Ar,Ma),(10,Aq,Sa),(18,Sg,Ju),(25,Ge,Me),(30,Li,Ve)]
                : [(5,Ta,Ve),(12,Vi,Me),(20,Pi,Ju),(25,Cp,Sa),(30,Sc,Ma)]
   for (hi, sign, lord) in T: if d < hi: return (sign, lord)     // strict "<" => boundary goes to next segment
   return last entry                                             // unreachable for d < 30
```
- The deity of an even-sign segment follows its lord ("deities get reversed"). That deity mapping is my reading of v. 28 and is **UNVERIFIED** as a table in print.
- Implementation hazard seen in PyJHora: it tests `l_min <= d <= l_max` and takes the first match, which wrongly puts d = 5.0 in an odd sign into Aries. Use strict `<`.

### 2.2 Complete per-sign lookup (defaults), COMPUTED from the rules above
"pN" lists are the D-signs of parts 0..N−1. "start" is the D-sign of part 0; later parts continue zodiacally (mod 12).

| # | sign | odd/even | modality | element | lord | D2 p0,p1 | D3 p0..p2 | D4 p0..p3 | D7 start | D9 start | D10 start | D12 start | D16 start | D20 start | D24 start | D27 start | D40 start | D45 start | D60 start |
|---:|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Aries | odd | movable | fire | Ma | Le,Cn | Ar,Le,Sg | Ar,Cn,Li,Cp | Ar | Ar | Ar | Ar | Ar | Ar | Le | Ar | Ar | Ar | Ar |
| 2 | Taurus | even | fixed | earth | Ve | Cn,Le | Ta,Vi,Cp | Ta,Le,Sc,Aq | Sc | Cp | Cp | Ta | Le | Sg | Cn | Cn | Li | Le | Ta |
| 3 | Gemini | odd | dual | air | Me | Le,Cn | Ge,Li,Aq | Ge,Vi,Sg,Pi | Ge | Li | Ge | Ge | Sg | Le | Le | Li | Ar | Sg | Ge |
| 4 | Cancer | even | movable | water | Mo | Cn,Le | Cn,Sc,Pi | Cn,Li,Cp,Ar | Cp | Cn | Pi | Cn | Ar | Ar | Cn | Cp | Li | Ar | Cn |
| 5 | Leo | odd | fixed | fire | Su | Le,Cn | Le,Sg,Ar | Le,Sc,Aq,Ta | Le | Ar | Le | Le | Le | Sg | Le | Ar | Ar | Le | Le |
| 6 | Virgo | even | dual | earth | Me | Cn,Le | Vi,Cp,Ta | Vi,Sg,Pi,Ge | Pi | Cp | Ta | Vi | Sg | Le | Cn | Cn | Li | Sg | Vi |
| 7 | Libra | odd | movable | air | Ve | Le,Cn | Li,Aq,Ge | Li,Cp,Ar,Cn | Li | Li | Li | Li | Ar | Ar | Le | Li | Ar | Ar | Li |
| 8 | Scorpio | even | fixed | water | Ma | Cn,Le | Sc,Pi,Cn | Sc,Aq,Ta,Le | Ta | Cn | Cn | Sc | Le | Sg | Cn | Cp | Li | Le | Sc |
| 9 | Sagittarius | odd | dual | fire | Ju | Le,Cn | Sg,Ar,Le | Sg,Pi,Ge,Vi | Sg | Ar | Sg | Sg | Sg | Le | Le | Ar | Ar | Sg | Sg |
| 10 | Capricorn | even | movable | earth | Sa | Cn,Le | Cp,Ta,Vi | Cp,Ar,Cn,Li | Cn | Cp | Vi | Cp | Ar | Ar | Cn | Cn | Li | Ar | Cp |
| 11 | Aquarius | odd | fixed | air | Sa | Le,Cn | Aq,Ge,Li | Aq,Ta,Le,Sc | Aq | Li | Aq | Aq | Le | Sg | Le | Li | Ar | Le | Aq |
| 12 | Pisces | even | dual | water | Ju | Cn,Le | Pi,Cn,Sc | Pi,Ge,Vi,Sg | Vi | Cn | Sc | Pi | Sg | Le | Cn | Cp | Li | Sg | Pi |

---

## 3. Variant methods (settings)

Rule from GOALS: implement the default and expose each alternative as a setting. Never pick a variant silently. Every chart header must show the method in use.

### 3.1 D2 Hora: `vargas.d2.method`
| value | Definition | Source | Status |
|---|---|---|---|
| `parashara` **(default)** | §2 table: Sun's hora → Le, Moon's hora → Cn | BPHS ch. 6 vv. 5–6 [VERIFIED]; PVR-D2 "View 1" | Default. This is the plain BPHS text, and the D-2 definition given in PVR-VA §6.2.2. |
| `parivritti` (Parivritti-dvaya, "bi-cyclical") | The 24 horas map to two cycles of signs from Aries: `(2s + p) mod 12`. Ar → Ar,Ta; Ta → Ge,Cn; Ge → Le,Vi; … | BPHS v. 6 phrase "mesadi tasam horanam parivritti-dvayam" (quoted in PVR-D2); mapping stated in PVR-D2 "View 4" [VERIFIED] | variant |
| `pvrEvenReverse` | As `parivritti`, but in even signs the two halves are taken in reverse order: odd `(2s+p) mod 12`, even `(2s + 1 − p) mod 12`. Ar → Ar,Ta; Ta → Cn,Ge; Ge → Le,Vi; Cn → Sc,Li; … | PVR-D2, the author's proposed reading [VERIFIED for Ar–Cn; Le–Pi follow the stated rule, which is "and so on" in the source] | variant. PyJHora calls this "Parasara (Uma-Shambhu)" and makes it its default. That choice is not followed here. |
| `kashinatha` | Sun's hora (odd first half, even second half) → the **day-strong** sign owned by the natal sign's lord. Moon's hora → the **night-strong** sign of that lord. Sun → Le and Moon → Cn in both cases. Table below. | PVR-D2 "View 2" examples (Ar → Sc,Ar; Ta → Ta,Li) [VERIFIED]; KH (Mars 18°53' Sg → Sg; Jupiter in the Sun's hora of Ta → Li) [UNVERIFIED, search excerpt only] | variant. The Pisces/Jupiter day-sign assignment is UNVERIFIED; see note. |
| `suprajarama` | Fixed 12×2 table from RS-D2. Odd sign: 1st half → the lord's day sign, 2nd half → ruled by the lord of the 11th from the sign. Even sign: analogous, as tabled. | RS-D2 table [VERIFIED, table reproduced below] | variant (minor; one author) |

Kashinatha day/night sign per lord (used by `kashinatha`):

| lord | day-strong sign (Sun's hora) | night-strong sign (Moon's hora) |
|---|---|---|
| Sun | Leo | Leo |
| Moon | Cancer | Cancer |
| Mars | Scorpio | Aries |
| Mercury | Virgo | Gemini |
| Jupiter | Pisces | Sagittarius |
| Venus | Libra | Taurus |
| Saturn | Aquarius | Capricorn |

Note on day/night strength. BPHS-E ch. 4 vv. 6–24 [VERIFIED] gives day-strong as Le, Vi, Li, Sc, Aq and night-strong as Ar, Ta, Ge, Cn, Sg, Cp, **and Pisces ("strong at night")**. That leaves Jupiter without a day-strong sign under BPHS. The Kashinatha scheme (KH and PyJHora `planet_hora_dict_for_odd_even_signs`) treats Pisces as Jupiter's day sign. A search excerpt of KH attributes a list with Pisces as a day sign to *Saravali*. **UNVERIFIED**: I did not read the Saravali verse.

The phrase "Jagannatha hora" in the task brief: no D-2 variant of that name was found in any source. The PVR-authored D-2 proposal is `pvrEvenReverse`.

RS-D2 table (`suprajarama`), half 0 / half 1. The reviewer re-fetched the table from the blog and it matches. The post's title calls it the "BV Raman Hora Chart". The post says it differs from the Jagannatha Hora software hora and that it is used with Raman ayanamsa. The app applies it to whatever ayanamsa is selected.

| sign | p0 | p1 |
|---|---|---|
| Ar | Sc | Cp |
| Ta | Ta | Pi |
| Ge | Vi | Ar |
| Cn | Cn | Li |
| Le | Le | Ge |
| Vi | Ge | Cn |
| Li | Li | Le |
| Sc | Ar | Vi |
| Sg | Pi | Ta |
| Cp | Cp | Sc |
| Aq | Aq | Sg |
| Pi | Sg | Aq |

### 3.2 D3 Drekkana: `vargas.d3.method`
| value | Definition | Source | Status |
|---|---|---|---|
| `parashara` **(default)** | `(s + 4p) mod 12` (1st/5th/9th from the sign) | BPHS ch. 6 vv. 7–8 [VERIFIED]; PVR-D3: "Most software programs find drekkana (D-3) chart this way" | default |
| `jagannatha` | Start from the **movable sign of the same element** M = Ar (fire), Cp (earth), Li (air), Cn (water); `(M + 4p) mod 12`. Equivalent to: movable sign 1st,5th,9th; fixed 9th,1st,5th; dual 5th,9th,1st from the sign. | PVR-D3 [VERIFIED: "for fixed signs as '9th, 1st and 5th' and for dual signs as '5th, 9th and 1st'"; examples Ta → Cp,Ta,Vi; Ge → Li,Aq,Ge; Cn → Cn,Sc,Pi] | variant |
| `parivritti` (Parivritti-traya) | `(3s + p) mod 12`: Ar → Ar,Ta,Ge; Ta → Cn,Le,Vi; … | PVR-D3 [VERIFIED] | variant |
| `somanatha` | odd sign `s = 2k`: `(3k + p) mod 12`; even sign `s = 2k+1`: `(11 − 3k − p) mod 12`. (Odd signs count forward from Ar, even signs backward from Pi, in alternation.) | Definition taken from PyJHora `utils.parivritti_alternate` (no primary text found). Wikipedia "Drekkana" attributes a Somanatha scheme to *Kalpalatha* via S. Krishna Iyengar, *Astrological Magazine* 87.1, but gives no computable rule. PVR-D3: Somanatha drekkana "does not seem to have a basis in Parasara's teachings." | **UNVERIFIED**: implement behind an "experimental" flag or omit |

### 3.3 Generic Parivritti (cyclic) method: `vargas.dN.method = "parivritti"` (optional, any N)
`sign = (N·s + p) mod 12`: the N·12 parts of the zodiac are laid on the signs cyclically from Aries. Source: the D-2 and D-3 cases above (PVR-D2, PVR-D3). Applying it to other N is a generalisation. **UNVERIFIED** as a named classical method for other N.

Useful identities (proved, and checked on 2,000,000 random longitudes in §11.4, zero mismatches):
- D9 Parashara ≡ parivritti(9), because 9s mod 12 gives starts Ar/Cp/Li/Cn.
- D27 Parashara ≡ parivritti(27).
- D81 (§4) ≡ parivritti(81).
- D60 "from Aries" ≡ parivritti(60), because 60s ≡ 0 mod 12.

### 3.4 D7, D10, D24 even-sign direction
Default is **forward** counting from the start sign. This follows BPHS ch. 6 vv. 10–11, 13–14 and 22–23 as translated ("counting commences … from the seventh sign" / "from the 9th" / "commences from … Cancer … for an even sign"), and Santhanam's speculum tables (p. 71 D7 for Taurus: Scorpio, Sagittarius, Capricorn …; p. 78 D24 even: Cancer, Leo, Virgo …) [VERIFIED]. It is confirmed by PVR-VA Ex. 14, 17 and 22.

PyJHora also offers "backward" variants for D7, D10, D12, D16, D20, D24 and D27 even signs. No primary source was found for them, so they are **UNVERIFIED** and NOT specified here.

### 3.5 Phaladeepika D16 note (not implemented)
PD 3.6 (OCR, not proofread) reads: "The lords of the Shodasamsas … in the case of an odd sign are those of the 12 signs reckoned from that sign onward … In the case of an even sign, this is reversed." This conflicts with BPHS ch. 6 v. 16. The text is ambiguous and the OCR unproofread. **UNVERIFIED**: record only. Do not implement.

### 3.6 D60 starting point: `vargas.d60.countFrom`
- BPHS ch. 6 v. 33, as translated [VERIFIED BPHS-S p. 83]: "ignore the sign … take the degrees … Multiply that figure by 2 and divide the degrees by 12. Add 1 to the remainder which will indicate the sign in which the Shashtiamsa falls."
- `sign` **(default)**: count the (remainder+1)-th sign **from the natal sign**: `(s + p) mod 12`. Source: Santhanam's own note on the same verse [VERIFIED BPHS-S p. 83]: "Venus … Capricorn 13°25' … 26 … remainder is 2 … increased by 1 … 3. Count 3 signs from Capricorn. The resulting Shashtiamsa position is Pisces". Also PVR-VA §6.2.20 Ex. 26 ("count the 26th rasi from Sc").
- `aries`: count from Aries, which is the literal surface reading of the verse: `p mod 12`. Identical to parivritti(60). Status: variant.
- Note: `(p mod 12)` equals `floor(2·d) mod 12` because `p = floor(2d)`. "Ignore minutes" in the verse means taking the floor.

### 3.7 Higher vargas: `vargas.d108.method`, `vargas.d144.method`, `vargas.d150.method`
See §4.

---

## 4. Extra vargas (optional; not in BPHS ch. 6)

PVR-VA §6.1 [VERIFIED]: "Jaimini and Tajaka writers mentioned 4 more divisions" (D5, D6, D8, D11). It also says: "Higher divisional charts like D-108 and D-150 and variations in charts like D-2, D-3, D-8 and D-11 will not be covered in this book."

| Key | N | Name | Default rule | Formula | Source / status |
|---|---:|---|---|---|---|
| D5 | 5 | Panchamsa | Odd sign: the 5 parts go to Ar, Aq, Sg, Ge, Li. Even sign: Ta, Vi, Pi, Cp, Sc. (Same signs as D30, in equal 6° parts.) | odd `[0,10,8,2,6][p]`, even `[1,5,11,9,7][p]` | PVR-VA §6.2.5 [VERIFIED]. Classical origin is attributed to Jaimini/Tajaka by PVR; I did not read a primary text, so the primary attribution is **UNVERIFIED**. |
| D6 | 6 | Shashthamsa | Odd: from Ar. Even: from Li. | `((isOdd(s)?0:6) + p) mod 12` | PVR-VA §6.2.6 Ex. 13 [VERIFIED]; primary text **UNVERIFIED** |
| D8 | 8 | Ashtamsa | Movable: from Ar. Fixed: from **Sg**. Dual: from **Le**. | `start ∈ {0, 8, 4}` by modality | PVR-VA §6.2.8 Ex. 15 [VERIFIED]; primary text **UNVERIFIED**. PVR notes that D-8 variations exist but does not give them. |
| D11 | 11 | Rudramsa (Ekadasamsa) | Count from Ar to the sign zodiacally, then the same count anti-zodiacally from Ar. That is the start. Count forward from it. | `start = (12 − s) mod 12`; `(start + p) mod 12` | PVR-VA §6.2.11 Ex. 18 [VERIFIED]; primary text **UNVERIFIED**. PVR-VA §6.7 says "For D-8 and D-11, there are different versions" but does not give them. PyJHora also offers a "BV Raman (Ekadasamsa – anti-zodiacal)" D11, computed as `(11 − r) mod 12` with r the default result. No primary source was found for it, so it is **UNVERIFIED** and not specified. |
| D81 | 81 | Nava-navamsa | Navamsa of the navamsa, equivalent to 81 × longitude | `(9s + p) mod 12` (= parivritti(81) = D9 applied to the D9 position) | **UNVERIFIED** classical source. A Wikipedia summary cites *Prasna Marga* for "multiplying the actual longitude … by 81" (secondary; not read). Equivalence to D9∘D9 checked numerically (§11.4). |
| D108 | 108 | Ashtottaramsa | `d9ThenD12` **(default)**: D12 applied to the D9 position. With `p = partIndex(d,108)`: `(9s + floor(p/12) + (p mod 12)) mod 12` | see left | **UNVERIFIED**. The default follows PyJHora's "traditional" D108 (`mixed_chart(D9, D12)`). Variants: `d12ThenD9` = `(9·(s + floor(p/9)) + (p mod 9)) mod 12`; `parivritti` = `p mod 12`. |
| D144 | 144 | Dvadasa-dvadasamsa | `d12ThenD12` **(default)**: D12 of the D12 position. With `p = partIndex(d,144)`: `(s + floor(p/12) + (p mod 12)) mod 12` | see left | **UNVERIFIED**. The default follows the name ("dvadasamsa of dvadasamsa") and PyJHora. Variant: `parivritti` = `p mod 12`. |
| D150 | 150 | Nadiamsa | `ownSignForward` **(default)**: `(s + p) mod 12` with 150 equal parts of 0°12' | see left | **UNVERIFIED**. Santhanam (BPHS-S p. 87) only notes that "Nadi Amsa or 150th part" exists and refers to his Nadi books. The default follows PyJHora's "PVR/JHora matching method". The classical Chandra Kala Nadi ordering (unequal parts, and modality-dependent direction) is not specified. Show D150 only behind an "experimental" flag. |

Composite formulas: compute from the single integer `p` as above. Do **not** re-split a float varga longitude, because float composition can drift at boundaries. Correctness of the integer forms: `floor(9d/30) = floor(p/12)` and `floor(12·((9d) mod 30)/30) = p mod 12` for `p = floor(108d/30)`. The same reasoning applies to D144. Both were checked against float composition on 2,000,000 random points with zero mismatches (§11.4).

Per-sign lookup for D5, D6, D8, D11, D81 and the D2/D3 variants (COMPUTED):

| # | sign | D5 p0..p4 | D6 start | D8 start | D11 start | D81 start | D2 parivritti | D2 kashinatha | D2 pvrEvenReverse | D2 suprajarama | D3 jagannatha | D3 parivritti | D3 somanatha |
|---:|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Aries | Ar,Aq,Sg,Ge,Li | Ar | Ar | Ar | Ar | Ar,Ta | Sc,Ar | Ar,Ta | Sc,Cp | Ar,Le,Sg | Ar,Ta,Ge | Ar,Ta,Ge |
| 2 | Taurus | Ta,Vi,Pi,Cp,Sc | Li | Sg | Pi | Cp | Ge,Cn | Ta,Li | Cn,Ge | Ta,Pi | Cp,Ta,Vi | Cn,Le,Vi | Pi,Aq,Cp |
| 3 | Gemini | Ar,Aq,Sg,Ge,Li | Ar | Le | Aq | Li | Le,Vi | Vi,Ge | Le,Vi | Vi,Ar | Li,Aq,Ge | Li,Sc,Sg | Cn,Le,Vi |
| 4 | Cancer | Ta,Vi,Pi,Cp,Sc | Li | Ar | Cp | Cn | Li,Sc | Cn,Cn | Sc,Li | Cn,Li | Cn,Sc,Pi | Cp,Aq,Pi | Sg,Sc,Li |
| 5 | Leo | Ar,Aq,Sg,Ge,Li | Ar | Sg | Sg | Ar | Sg,Cp | Le,Le | Sg,Cp | Le,Ge | Ar,Le,Sg | Ar,Ta,Ge | Li,Sc,Sg |
| 6 | Virgo | Ta,Vi,Pi,Cp,Sc | Li | Le | Sc | Cp | Aq,Pi | Ge,Vi | Pi,Aq | Ge,Cn | Cp,Ta,Vi | Cn,Le,Vi | Vi,Le,Cn |
| 7 | Libra | Ar,Aq,Sg,Ge,Li | Ar | Ar | Li | Li | Ar,Ta | Li,Ta | Ar,Ta | Li,Le | Li,Aq,Ge | Li,Sc,Sg | Cp,Aq,Pi |
| 8 | Scorpio | Ta,Vi,Pi,Cp,Sc | Li | Sg | Vi | Cn | Ge,Cn | Ar,Sc | Cn,Ge | Ar,Vi | Cn,Sc,Pi | Cp,Aq,Pi | Ge,Ta,Ar |
| 9 | Sagittarius | Ar,Aq,Sg,Ge,Li | Ar | Le | Le | Ar | Le,Vi | Pi,Sg | Le,Vi | Pi,Ta | Ar,Le,Sg | Ar,Ta,Ge | Ar,Ta,Ge |
| 10 | Capricorn | Ta,Vi,Pi,Cp,Sc | Li | Ar | Cn | Cp | Li,Sc | Cp,Aq | Sc,Li | Cp,Sc | Cp,Ta,Vi | Cn,Le,Vi | Pi,Aq,Cp |
| 11 | Aquarius | Ar,Aq,Sg,Ge,Li | Ar | Sg | Ge | Li | Sg,Cp | Aq,Cp | Sg,Cp | Aq,Sg | Li,Aq,Ge | Li,Sc,Sg | Cn,Le,Vi |
| 12 | Pisces | Ta,Vi,Pi,Cp,Sc | Li | Le | Ta | Cn | Aq,Pi | Sg,Pi | Pi,Aq | Sg,Aq | Cn,Sc,Pi | Cp,Aq,Pi | Sg,Sc,Li |

---

## 5. Deity / amsa-name tables (BPHS ch. 6)

All lists below are [VERIFIED] from BPHS-S ch. 6 (spellings as Santhanam), unless marked otherwise. Here `p` = 0-based part index (0..N−1, N = varga number) and `n` = count of names in the list. Odd signs use `name = list[p mod n]`. "Reversed in even signs" means `name = list[(N−1−p) mod n]`. That is the full N-part sequence read backwards. For D16 (n = 4) and D24 (n = 12) this equals `list[n−1−(p mod n)]`, because n divides N. For D7, D10, D27 and D60, n = N, so it is `list[n−1−p]`.

| Varga | Names (in order for odd signs, or for all signs where stated) | Even-sign rule | Verse |
|---|---|---|---|
| D2 | lords: Sun (odd 1st half / even 2nd half), Moon (other half) | (in rule) | vv. 5–6 |
| D3 | Narada, Agastya, Durvasa (1st, 2nd, 3rd drekkana; all signs) | same | vv. 7–8 |
| D4 | Sanaka, Sananda, Kumara, Sanatana (all signs) | same | v. 9 |
| D7 | Kshara, Ksheera, Dadhi, Ghrita, Ikshurasa, Madya, Shuddhajala | reversed | vv. 10–11 |
| D9 | movable: Deva, Manushya, Rakshasa (repeating, `p mod 3`); fixed: Manushya, Rakshasa, Deva; dual: Rakshasa, Manushya, Deva | by modality | v. 12 |
| D10 | Indra, Agni, Yama, Rakshasa, Varuna, Vayu, Kubera, Isana, Brahma, Anantha | reversed | vv. 13–14 |
| D12 | Ganesa, Aswini Kumara, Yama, Sarpa (repeat 3×, `p mod 4`; all signs) | same | v. 15 |
| D16 | Brahma, Vishnu, Siva, Surya (repeat 4×, `p mod 4`) | reversed (Surya, Siva, Vishnu, Brahma) | v. 16 |
| D20 odd | Kali, Gauri, Jaya, Lakshmi, Vijaya, Vimala, Sati, Tara, Jvalamukhi, Sveta, Lalita, Bagalamukhi, Pratyangira, Sachi, Raudri, Bhavani, Varada, Jaya, Tripura, Sumukhi | separate list ↓ | vv. 17–21 |
| D20 even | Daya, Megha, Chinnasi, Pisachini, Dhoomavathi, Matangi, Bala, Bhadra, Aruna, Anala, Pingala, Chuchchuka, Ghora, Vaarahi, Vaishnavi, Sita, Bhuvanesvari, Bhairavi, Mangala, Aparajita | (direct, index p) | vv. 17–21 |
| D24 | Skanda, Parsudhara, Anala, Viswakarma, Bhaga, Mitra, Maya, Antaka, Vrishadhwaja, Govinda, Madana, Bhima (repeat 2×, `p mod 12`) | reversed: "from Bhima (to Skanda) twice" → `list[11 − (p mod 12)]` | vv. 22–23 |
| D27 | Dastra, Yama, Agni, Brahma, Chandra, Isa, Aditi, Jiva, Ahi, Pitara, Bhaga, Aryama, Surya, Tvashta, Marut, Sakragni, Mitra, Vasava, Rakshasa, Varuna, Visvadeva, Govinda, Vasu, Varuna, Ajapa, Ahirbudhanya, Pusha | reversed | vv. 24–26 |
| D30 | Agni, Vayu, Indra, Kubera, Varuna (per segment, §2.1) | reversed with segments | vv. 27–28 |
| D40 | Vishnu, Chandra, Marichi, Tvashta, Dhata, Siva, Ravi, Yama, Yaksha, Gandharva, Kala, Varuna (`p mod 12`) | "same order for all signs" | vv. 29–30 |
| D45 | movable: Brahma, Siva, Vishnu; fixed: Siva, Vishnu, Brahma; dual: Vishnu, Brahma, Siva (`p mod 3`) | by modality | vv. 31–32 |
| D60 | §5.1 | reversed | vv. 33–41 |

### 5.1 Shashtiamsa (D60) names, full table
BPHS ch. 6 vv. 33–41 [VERIFIED BPHS-S p. 83]: names 1–60 for odd signs; "The reverse is the order for even signs". The B/M (benefic/malefic) column is from **Santhanam's notes** [VERIFIED BPHS-S pp. 84–86], not from the verse. The verse says only that benefic and malefic Shashtiamsas exist.

Algorithm:
```
p = partIndex(d, 60)                 // = floor(2d), 0..59
k = isOdd(s) ? p : 59 - p            // 0-based name index
shashtiamsaNumber = k + 1            // 1..60 (number in the odd-sign list)
name = SHASHTIAMSA[k]; nature = NATURE[k]
```

| # | name | B/M | odd-sign range | even-sign range |
|---:|---|---|---|---|
| 1 | Ghora | M | 0°00'–0°30' | 29°30'–30°00' |
| 2 | Rakshasa | M | 0°30'–1°00' | 29°00'–29°30' |
| 3 | Deva | B | 1°00'–1°30' | 28°30'–29°00' |
| 4 | Kubera | B | 1°30'–2°00' | 28°00'–28°30' |
| 5 | Yaksha | B | 2°00'–2°30' | 27°30'–28°00' |
| 6 | Kinnara | B | 2°30'–3°00' | 27°00'–27°30' |
| 7 | Bhrashta | M | 3°00'–3°30' | 26°30'–27°00' |
| 8 | Kulaghna | M | 3°30'–4°00' | 26°00'–26°30' |
| 9 | Garala | M | 4°00'–4°30' | 25°30'–26°00' |
| 10 | Vahni | M | 4°30'–5°00' | 25°00'–25°30' |
| 11 | Maya | M | 5°00'–5°30' | 24°30'–25°00' |
| 12 | Purishaka | M | 5°30'–6°00' | 24°00'–24°30' |
| 13 | Apampathi | B | 6°00'–6°30' | 23°30'–24°00' |
| 14 | Marutwan | B | 6°30'–7°00' | 23°00'–23°30' |
| 15 | Kala | M | 7°00'–7°30' | 22°30'–23°00' |
| 16 | Sarpa | M | 7°30'–8°00' | 22°00'–22°30' |
| 17 | Amrita | B | 8°00'–8°30' | 21°30'–22°00' |
| 18 | Indu | B | 8°30'–9°00' | 21°00'–21°30' |
| 19 | Mridu | B | 9°00'–9°30' | 20°30'–21°00' |
| 20 | Komala | B | 9°30'–10°00' | 20°00'–20°30' |
| 21 | Heramba | B | 10°00'–10°30' | 19°30'–20°00' |
| 22 | Brahma | B | 10°30'–11°00' | 19°00'–19°30' |
| 23 | Vishnu | B | 11°00'–11°30' | 18°30'–19°00' |
| 24 | Maheswara | B | 11°30'–12°00' | 18°00'–18°30' |
| 25 | Deva | B | 12°00'–12°30' | 17°30'–18°00' |
| 26 | Ardra | B | 12°30'–13°00' | 17°00'–17°30' |
| 27 | Kalinasa | B | 13°00'–13°30' | 16°30'–17°00' |
| 28 | Kshiteesa | B | 13°30'–14°00' | 16°00'–16°30' |
| 29 | Kamalakara | B | 14°00'–14°30' | 15°30'–16°00' |
| 30 | Gulika | M | 14°30'–15°00' | 15°00'–15°30' |
| 31 | Mrityu | M | 15°00'–15°30' | 14°30'–15°00' |
| 32 | Kaala | M | 15°30'–16°00' | 14°00'–14°30' |
| 33 | Davagni | M | 16°00'–16°30' | 13°30'–14°00' |
| 34 | Ghora | M | 16°30'–17°00' | 13°00'–13°30' |
| 35 | Yama | M | 17°00'–17°30' | 12°30'–13°00' |
| 36 | Kantaka | M | 17°30'–18°00' | 12°00'–12°30' |
| 37 | Sudha | B | 18°00'–18°30' | 11°30'–12°00' |
| 38 | Amrita | B | 18°30'–19°00' | 11°00'–11°30' |
| 39 | Poornachandra | B | 19°00'–19°30' | 10°30'–11°00' |
| 40 | Vishadagdha | M | 19°30'–20°00' | 10°00'–10°30' |
| 41 | Kulanasa | M | 20°00'–20°30' | 9°30'–10°00' |
| 42 | Vamsakshaya | M | 20°30'–21°00' | 9°00'–9°30' |
| 43 | Utpata | M | 21°00'–21°30' | 8°30'–9°00' |
| 44 | Kaala | M | 21°30'–22°00' | 8°00'–8°30' |
| 45 | Saumya | B | 22°00'–22°30' | 7°30'–8°00' |
| 46 | Komala | B | 22°30'–23°00' | 7°00'–7°30' |
| 47 | Seetala | B | 23°00'–23°30' | 6°30'–7°00' |
| 48 | Karaladamshtra | M | 23°30'–24°00' | 6°00'–6°30' |
| 49 | Chandramukhi | B | 24°00'–24°30' | 5°30'–6°00' |
| 50 | Praveena | B | 24°30'–25°00' | 5°00'–5°30' |
| 51 | Kalapavaka | M | 25°00'–25°30' | 4°30'–5°00' |
| 52 | Dandayudha | M | 25°30'–26°00' | 4°00'–4°30' |
| 53 | Nirmala | B | 26°00'–26°30' | 3°30'–4°00' |
| 54 | Saumya | B | 26°30'–27°00' | 3°00'–3°30' |
| 55 | Kroora | M | 27°00'–27°30' | 2°30'–3°00' |
| 56 | Atiseetala | B | 27°30'–28°00' | 2°00'–2°30' |
| 57 | Amrita | B | 28°00'–28°30' | 1°30'–2°00' |
| 58 | Payodhi | B | 28°30'–29°00' | 1°00'–1°30' |
| 59 | Bhramana | M | 29°00'–29°30' | 0°30'–1°00' |
| 60 | Chandrarekha (Indurekha) | B | 29°30'–30°00' | 0°00'–0°30' |

Ranges are half-open at the upper end in degree order, i.e. `[lo, hi)`. Santhanam notes that #27 Kalinasa is "according to some … a malefic Shashtiamsa" (p. 85) [VERIFIED]. The default keeps it as B.

Alternative nature list, `vargas.shashtiamsa.natureSource = "phaladeepika"`. PD 3.5 (OCR, not proofread):
- Malefic (krura) in odd signs: 1, 2, 8, 9, 10, 11, 12, 15, 16, 30, 31, 32, 33, 34, 35, 39, 40, 42, 43, 44, 48, 51, 52, 59.
- In even signs the natures are **swapped** (krura ↔ saumya) rather than the names reversed.

This list differs from Santhanam's at #7, #36, #39, #41 and #55. **UNVERIFIED** (OCR digits unproofread). Optional, and not the default.

---

## 6. Vargottama

- Definition (default): a body is **Vargottama** when its D9 sign equals its D1 sign.
  - PD 3.1 [VERIFIED, wisdomlib]: "(Vargottama) is the name given to that particular Navamsa in a Rasi which bears the same name as that of the Rasi itself."
  - NP 55.9 [VERIFIED]: "The Vargottama Navamsas of the three Signs Movable, Fixed and Dual … are in order the first, [the middle (5th) and the last]."
- Equivalent closed form (proved and checked in §11.4): with `p = partIndex(d, 9)`, vargottama ⇔ (movable and p = 0) or (fixed and p = 4) or (dual and p = 8). The ranges are:
  - movable: [0°, 3°20')
  - fixed: [13°20', 16°40')
  - dual: [26°40', 30°)
- Setting `vargas.vargottama.charts` (default `["D9"]`). Optionally also flag "vargottama in D-n" when the D-n sign equals the D1 sign. The extension to other vargas is a modern usage and is **UNVERIFIED** as classical. It is off by default.
- Use the D9 method chosen in settings. Only `parashara` D9 is specified here.

---

## 7. Vimshopaka Bala (20-point strength)

### 7.1 Scheme membership and weights ("Swaviswa")
Sources: BPHS ch. 7 vv. 17–25 [VERIFIED BPHS-S pp. 95–97 incl. Sanskrit] and Santhanam's notes table (BPHS-S p. 97) [VERIFIED from rendered page image].

| Varga | Shadvarga | Saptavarga (default `santhanamTable`) | Saptavarga (alt `chapter6Order`) | Dasavarga | Shodasavarga |
|---|---:|---:|---:|---:|---:|
| D1 | 6 | 5 | 5 | 3 | 3.5 |
| D2 | 2 | 2 | 2 | 1.5 | 1 |
| D3 | 4 | 3 | 3 | 1.5 | 1 |
| D4 | – | – | – | – | 0.5 |
| D7 | – | 1 | 2.5 | 1.5 | 0.5 |
| D9 | 5 | 2.5 | 4.5 | 1.5 | 3 |
| D10 | – | – | – | 1.5 | 0.5 |
| D12 | 2 | 4.5 | 2 | 1.5 | 0.5 |
| D16 | – | – | – | 1.5 | 2 |
| D20 | – | – | – | – | 0.5 |
| D24 | – | – | – | – | 0.5 |
| D27 | – | – | – | – | 0.5 |
| D30 | 1 | 2 | 1 | 1.5 | 1 |
| D40 | – | – | – | – | 0.5 |
| D45 | – | – | – | – | 0.5 |
| D60 | – | – | – | 5 | 4 |
| **Total** | 20 | 20 | 20 | 20 | 20 |

- Shadvarga v. 17 [VERIFIED]: Sanskrit "lagna-horā-dṛkkāṇa-aṅkabhāga(9)-sūrya-aṃśa(12) … triṃśāṃśa", weights "rasa(6) netra(2) abdhi(4) pañca(5) aśvi(2) bhū(1)" = 6, 2, 4, 5, 2, 1.
- Dasavarga v. 20 [VERIFIED]: "3 for Rasi, 5 for Shashtiamsa and for the other 8 divisions 1½ each".
- Shodasavarga vv. 21–25 [VERIFIED]: "Hora 1, Trimsamsa 1, decanate 1, Shodasamsa 2, Navamsa 3, Rasi 3½, Shashtiamsa 4, and the rest of the nine divisions each a half." The nine are D4, D7, D10, D12, D20, D24, D27, D40, D45.
- **Saptavarga dispute (`vargas.vimshopaka.saptavargaWeights`). DISPUTED: the text cannot settle the order.** The reviewer read the Sanskrit of vv. 18–19 on the rendered BPHS-S p. 95. It is "sasaptamāṃśake tatra viśvakāḥ pañca locanam / trayaḥ sārdhaṃ dvayaṃ sārdhavedā dvau rātrināyakaḥ", i.e. 5, 2, 3, 2½, 4½, 2, 1 "with the Saptamsa". The verse names no varga for each number. The order of the seven vargas must therefore be supplied by the reader. Both positions are listed below. Neither can be proved from the verse.
  - `santhanamTable` **(default)**: Santhanam's printed table (p. 97) assigns the sequence in Shadvarga order with D7 appended: D1 5, D2 2, D3 3, D9 2.5, D12 4.5, D30 2, D7 1 [VERIFIED from page image]. PyJHora (`sapthavarga_amsa_vimsopaka`) and saravali.github.io/astrology/vargas.html use the same values.
  - `chapter6Order`: assign the sequence in the ch. 6 canonical order (D1, D2, D3, D7, D9, D12, D30): D7 2.5, D9 4.5, D12 2, D30 1. This reading keeps D9 > D12 and D30 = 1, consistent with every other scheme. No printed translation giving it was found, by the researcher or by the reviewer. The one web source that lists it, https://www.tempora.ltd/findings/vimshopaka-bala-table, attributes it to "Santhanam vol. 1 pp. 95–101". That attribution is wrong: Santhanam's printed table on p. 97 gives the other order (re-checked by the reviewer from the page image). So this reading is **UNVERIFIED** and shown as an alternative only.
  - Why the default: it is the only tabulation actually printed in the cited translation. An adversarial critic should try to find a second translation (e.g. G.C. Sharma) before the build.
- PyJHora and saravali.github.io errata (do not copy): saravali.github.io lists Shodasavarga D30 = 0.5, which makes its column total 19.5. BPHS gives D30 = 1.

### 7.2 Varga Vishwa (dignity points)
BPHS ch. 7 vv. 21–25 [VERIFIED]: 20 when "in own house Vargas", "18 in extreme friend's Vargas, 15 in friendly Vargas, 10 in equal's divisions, 7 in enemy's Vargas and 5 in sworn enemy's Vargas".

| relation of the planet to the lord of the varga sign | vishwa |
|---|---:|
| own sign (lord == planet) | 20 |
| adhimitra (great friend) | 18 |
| mitra (friend) | 15 |
| sama (neutral) | 10 |
| shatru (enemy) | 7 |
| adhishatru (great enemy) | 5 |

- The relationship is the **compound (panchadha) relationship** of the natal chart, i.e. natural plus temporary from D1 positions. Source: Santhanam's note "Panchadha Sambandha or compound relationship is to be considered, as learnt by us from slokas 57-58 of ch. 3" [VERIFIED BPHS-S p. 98]. Compute it in the dignities spec and use it unchanged for every varga. It is `VargaDignity.compound` (§1.5), which also confirms the D1 basis against two published examples (§1.5.3). Vishwa always uses `compound`, also when `jaimini.dignity.relationshipMode = naisargika` (that setting changes only the displayed label).
- Restated through the varga record (E7a; no change of any value). With `rec = vargaDignity(p, s_v, d1, settings)` for the planet's sign `s_v` in varga `v`:
  ```
  vishwa(p, v):
    if p is one of the seven and vimshopaka.horaSpecial and v == D2 and HORA_EFFECTIVE[p] contains horaLord(p):
        return 20                                    // UNVERIFIED option below; horaLord = Su for part 0 of an odd sign or part 1 of an even sign, else Mo
    if vimshopaka.dignityMode == exaltMtOwnFull:
        if rec.inExaltSign or rec.inMtSign or rec.inOwnSign: return 20
        if rec.inDebilSign:                                   return 0
    if rec.inOwnSign:  return 20
    if p in {Ra, Ke}:  return 10                     // includeNodes only: no BPHS relationship for nodes (jaimini-misc §2.3) [IMPL]
    return VISHWA[rec.compound]                      // 18 / 15 / 10 / 7 / 5
  ```
  `HORA_EFFECTIVE`: Su, Ma, Ju → {Su}; Mo, Ve, Sa → {Mo}; Me → {Su, Mo} (BPHS 7.13–16). Nodes use the signs of `jaimini.dignity.nodeScheme`; under `none` a node always scores 10.
- `vargas.vimshopaka.dignityMode`:
  - `ownOrRelationship` **(default)**: as in the table.
  - `exaltMtOwnFull`: exaltation, moolatrikona and own sign score 20, debilitation scores 0, the rest by relationship. Source: saravali.github.io citing "Parasara 7/21-25". This is **UNVERIFIED**: vv. 21–25 mention only "own".
    - Partial textual basis, added in review: BPHS ch. 7 vv. 9–12 (BPHS-E) say "The Grahas from Surya on get full strength, when in exaltation, or in own Rasi and are bereft of strength, when in the 7th (from exaltation). In between the strength be known by the rule of three process."
    - That passage introduces the Vimshopaka section. Whether it modifies the Varga Vishwa table of vv. 21–25 is an interpretation and is not stated in the text.
    - The "debilitation = 0" and "moolatrikona = 20" parts are not in either passage.
  - Note: vv. 18–19 call these weights "gross (sthula) strengths, while subtle ones should be understood by exact positions" (BPHS-S p. 95). No rule for the subtle (sukshma) Vimshopaka is given in the verses read, so it is not specified here.
- Nodes: `vargas.vimshopaka.includeNodes` (default `false`). BPHS gives no rulership-based rule for them here.
- Hora special rule (BPHS ch. 7 vv. 13–16: the Sun, Mars and Jupiter are effective in the Sun's hora, the Moon, Venus and Saturn in the Moon's hora, Mercury in both): **not** applied to Vimshopaka by default. It is an optional setting `vargas.vimshopaka.horaSpecial` and is **UNVERIFIED** as part of Vimshopaka.

### 7.3 Formula
BPHS ch. 7 vv. 26–27 [VERIFIED]: "Multiply the figure due to full strength for the division by the Varga Viswa and divide by 20."
```
vimshopaka(planet, scheme) = Σ_{v ∈ scheme} weight[scheme][v] * vishwa(planet, signOf(planet, v)) / 20
```
The range is [5, 20]. Compare with a tolerance of 1e-9.

Grading [VERIFIED BPHS ch. 7 vv. 26–27]: "below 5 … not capable of giving auspicious results; above 5 but below 10 … some good effects; … up to 15 … mediocre; above 15 … wholly favourable." The handling of exact equality at 5, 10 and 15 is **UNVERIFIED**. App convention: `<5`, `[5,10)`, `[10,15]`, `>15`. Display only. Note that the minimum possible value is 5, so "<5" never occurs with this vishwa table.

Optional 8-grade label (`vargas.vimshopaka.grading = "bphs4" (default) | "santhanam8"`), display only:
- Source for the names: BPHS ch. 7 vv. 30–32 [VERIFIED by the reviewer from the rendered BPHS-S p. 101]. The verse lists the eight grade names without numbers: Poorna, Atipoorna, Madhya, Atimadhya, Heena, Atiheena, Swalpa, Atiswalpa.
- Source for the numeric bands: Santhanam's own table on the same page. He says of them: "The percentages given by me are numerical assignments". The bands are therefore **not** from the verse.
- Boundary handling is **UNVERIFIED**. The app convention is half-open `[lo, hi)`, except that 20.0 goes to Atipoorna.

| grade | points (Santhanam) |
|---|---|
| Atipoorna | 17.5 – 20.0 |
| Poorna | 15.0 – 17.5 |
| Atimadhya | 12.5 – 15.0 |
| Madhya | 10.0 – 12.5 |
| Swalpa | 7.5 – 10.0 |
| Atiswalpa | 5.0 – 7.5 |
| Heena | 2.5 – 5.0 |
| Atiheena | 0 – 2.5 |

---

## 8. Amsa-group names (count of "good" vargas)

BPHS ch. 6 vv. 42–53 [VERIFIED BPHS-S pp. 87–88]; PVR-VA §6.6 [VERIFIED].

| good-varga count | Shadvarga | Saptavarga | Dasavarga | Shodasavarga (BPHS-S name / PVR-VA name) |
|---:|---|---|---|---|
| 2 | Kimsuka | Kimsuka | Parijata | Bhedaka |
| 3 | Vyanjana | Vyanjana | Uttama | Kusuma |
| 4 | Chamara | Chamara | Gopura | Nagapushpa / Nagapurusha |
| 5 | Chatra | Chatra | Simhasana | Kanduka |
| 6 | Kundala | Kundala | Paravata | Kerala |
| 7 | – | Mukuta | Devaloka | Kalpavriksha |
| 8 | – | – | Brahmaloka | Chandanavana |
| 9 | – | – | Sakravahana / Airavata | Poornachandra |
| 10 | – | – | Sridhama | Uchchaisrava |
| 11 | – | – | – | Dhanvantari |
| 12 | – | – | – | Suryakanta |
| 13 | – | – | – | Vidruma |
| 14 | – | – | – | Sakrasimhasana / Indrasana |
| 15 | – | – | – | Goloka |
| 16 | – | – | – | Sri Vallabha |

A count of 0 or 1 has no name. The vargas in each scheme are those of §7.1.

"Good varga" setting `vargas.amsa.goodVarga`:
- `ownExaltMt` **(default)**: the varga sign is the planet's own sign, its exaltation sign, or its moolatrikona sign, each tested at **sign level** in every varga. Source: PVR-VA §6.6 [VERIFIED]. Through the varga record (§1.5): `good ⇔ rec.inOwnSign or rec.inExaltSign or rec.inMtSign`, for the seven grahas only (amsa groups are not computed for the nodes). PVR-VA states the sign-level reading in Example 27: "Jupiter owns Sg and Pi. His moolatrikona is Sg. He is exalted in Cn. So we have to count the charts in which he is in Cn, Sg or Pi."
- `bphsWithArudha`: additionally count "the signs owned by the lord of an angle from the Arudha ascendant" (BPHS ch. 6 vv. 42–53 [VERIFIED]). Needs the arudha module. Exact semantics (which kendras, whether D1 AL or varga AL) are **UNVERIFIED**.
- BPHS also says to disregard combust, defeated, weak or "Sayana"-avastha planets. That is not applied by default. It is an optional flag, **UNVERIFIED** in operational detail.

Sign-level dignity table for the good-varga test [BPHS-E ch. 3 vv. 49–54, VERIFIED for exaltation signs and MT signs]:

| planet | own sign(s) | exaltation sign | moolatrikona sign |
|---|---|---|---|
| Sun | Le | Ar | Le |
| Moon | Cn | Ta | Ta |
| Mars | Ar, Sc | Cp | Ar |
| Mercury | Ge, Vi | Vi | Vi |
| Jupiter | Sg, Pi | Cn | Sg |
| Venus | Ta, Li | Pi | Li |
| Saturn | Cp, Aq | Li | Aq |

---

## 9. Algorithms: consolidated pseudo-code

```
const AB = [Ar,Ta,Ge,Cn,Le,Vi,Li,Sc,Sg,Cp,Aq,Pi]
isOdd(s)  = s % 2 == 0
modality(s) = s % 3        // 0 movable, 1 fixed, 2 dual
element(s)  = s % 4        // 0 fire, 1 earth, 2 air, 3 water
pick(s, a, b, c) = [a, b, c][s % 3]

varga(lon, key, settings):
  (s, d) = splitLongitude(lon)
  switch key:
    D1:  return s
    D2:  p = partIndex(d,2)
         switch settings.d2:
           parashara:      return ((p==0) == isOdd(s)) ? 4 : 3
           parivritti:     return (2s + p) % 12
           pvrEvenReverse: return (2s + (isOdd(s) ? p : 1-p)) % 12
           kashinatha:     L = lord(s); return ((p==0)==isOdd(s)) ? DAY[L] : NIGHT[L]
           suprajarama:    return RS_TABLE[s][p]
    D3:  p = partIndex(d,3)
         parashara: (s + 4p) % 12 ; jagannatha: ([0,9,6,3][s%4] + 4p) % 12
         parivritti: (3s + p) % 12 ; somanatha: isOdd(s) ? (3*(s>>1) + p) % 12 : mod(11 - 3*(s>>1) - p, 12)
    D4:  (s + 3p) % 12
    D5:  isOdd(s) ? [0,10,8,2,6][p] : [1,5,11,9,7][p]
    D6:  ((isOdd(s)?0:6) + p) % 12
    D7:  ((isOdd(s)?s:s+6) + p) % 12
    D8:  (pick(s,0,8,4) + p) % 12
    D9:  (pick(s,s,s+8,s+4) + p) % 12
    D10: ((isOdd(s)?s:s+8) + p) % 12
    D11: ((12-s)%12 + p) % 12
    D12: (s + p) % 12
    D16: (pick(s,0,4,8) + p) % 12
    D20: (pick(s,0,8,4) + p) % 12
    D24: ((isOdd(s)?4:3) + p) % 12
    D27: ([0,3,6,9][s%4] + p) % 12
    D30: §2.1
    D40: ((isOdd(s)?0:6) + p) % 12
    D45: (pick(s,0,4,8) + p) % 12
    D60: countFrom==sign ? (s + p) % 12 : p % 12
    D81: (9s + p) % 12
    D108: d9ThenD12: (9s + (p div 12) + (p mod 12)) % 12 ; d12ThenD9: (9*(s + p div 9) + p mod 9) % 12 ; parivritti: p % 12
    D144: d12ThenD12: (s + (p div 12) + (p mod 12)) % 12 ; parivritti: p % 12
    D150: (s + p) % 12
  // in every case p = partIndex(d, N) with N = the varga number (D30 excepted)
  // mod(a,12) must return 0..11 for negative a (JS: ((a % 12) + 12) % 12)
```

---

## 10. Display/labelling requirements tied to correctness
- Each varga chart must show its key and method, e.g. "D2 · Parashara (Leo/Cancer)". The default D2 shows only two occupied signs. That is expected, not a bug, and the UI must not "fix" it.
- Show the D30 lord (and optionally the deity) and the D60 Shashtiamsa name and nature (§5.1) next to positions.

---

## 11. Reference test vectors

### 11.1 PUBLISHED worked examples (hand-verified, then recomputed by the script)
Each row was recomputed by `check_published.py` (Appendix A) using the default rules. "Status" compares the published result with the result computed from the rules.

| # | Source | Input (sidereal) | Varga | Published result | Rule result | Status |
|---:|---|---|---|---|---|---|
| P1 | PVR-VA Ex. 11 | Ge 3° (63°) | D3 | Ge | Ge | match |
| P2 | PVR-VA Ex. 11 | Ge 19° (79°) | D3 | Li | Li | match |
| P3 | PVR-VA Ex. 11 | Ge 21° (81°) | D3 | Aq | Aq | match |
| P4 | PVR-VA Ex. 12 | Ta 3° (33°) | D4 | Ta | Ta | match |
| P5 | PVR-VA Ex. 12 | Ta 14° (44°) | D4 | Le | Le | match |
| P6 | PVR-VA Ex. 12 | Ta 23° (53°) | D4 | Aq | Aq | match |
| P7 | PVR-VA Ex. 13 | Ge 11° (71°) | D6 | Ge | Ge | match |
| P8 | PVR-VA Ex. 13 | Sc 19° (229°) | D6 | Cp | Cp | match |
| P9 | PVR-VA Ex. 14 | Ge 10° (70°) | D7 | Le | Le | match |
| P10 | PVR-VA Ex. 14 | Vi 19° (169°) | D7 | Cn | Cn | match |
| P11 | PVR-VA Ex. 15 | Ge 10° (70°) | D8 | Li in the derivation ("the 3rd part in Ge goes into Li"); the book's final sentence says "Le" | Li | match with the derivation. **Erratum in source**: the final sentence contradicts its own derivation. |
| P12 | PVR-VA Ex. 15 | Sc 19° (229°) | D8 | Ta | Ta | match |
| P13 | PVR-VA Ex. 16 | Ge 11° (71°) | D9 | Cp | Cp | match |
| P14 | PVR-VA Ex. 16 | Sc 19° (229°) | D9 | Sg | Sg | match |
| P15 | PVR-VA Ex. 17 | Ge 10° (70°) | D10 | Vi | Vi | match |
| P16 | PVR-VA Ex. 17 | Sc 19° (229°) | D10 | Cp | Cp | match |
| P17 | PVR-VA Ex. 18 | Ge 11° (71°) | D11 | Ge | Ge | match |
| P18 | PVR-VA Ex. 18 | Sc 19° (229°) | D11 | Pi | Pi | match |
| P19 | PVR-VA Ex. 19 | Ge 11° (71°) | D12 | Li | Li | match |
| P20 | PVR-VA Ex. 19 | Sc 19° (229°) | D12 | Ge | Ge | match |
| P21 | PVR-VA Ex. 20 | Ge 11° (71°) | D16 | Ta | Ta | match |
| P22 | PVR-VA Ex. 20 | Sc 19° (229°) | D16 | Ge | Ge | match |
| P23 | PVR-VA Ex. 21 | Ge 11° (71°) | D20 | Pi | Pi | match |
| P24 | PVR-VA Ex. 21 | Sc 19° (229°) | D20 | Sg | Sg | match |
| P25 | PVR-VA Ex. 22 | Ge 11° (71°) | D24 | Ar | Ar | match |
| P26 | PVR-VA Ex. 22 | Sc 19° (229°) | D24 | Li | Li | match |
| P27 | PVR-VA Ex. 23 | Ge 11° (71°) | D27 | Le | **Cn** | **Erratum in source**: the book says "11° is in the 10th part … counting starts from Li. The 10th from Li is Le". The 10th sign from Libra counted inclusively is Cancer, so the rule gives Cn. The test expects **Cn**. |
| P28 | PVR-VA Ex. 23 | Sc 19° (229°) | D27 | Ge | Ge | match |
| P29 | PVR-VA Ex. 24 | Ge 11° (71°) | D40 | Ge | Ge | match |
| P30 | PVR-VA Ex. 24 | Sc 19° (229°) | D40 | Sc | Sc | match |
| P31 | PVR-VA Ex. 25 | Ge 11° (71°) | D45 | Ar | Ar | match |
| P32 | PVR-VA Ex. 25 | Sc 19° (229°) | D45 | Sg | Sg | match |
| P33 | PVR-VA Ex. 26 | Sc 12°58' (222.966667°) | D60 | Sg (26th part) | Sg (p = 25) | match. Shashtiamsa: even sign, so k = 59 − 25 = 34 → **#35 Yama (M)**. COMPUTED. |
| P34 | BPHS-S p. 83 note | Cp 13°25' (283.416667°) | D60 | Pi | Pi | match. Shashtiamsa: even sign, p = 26 → **#34 Ghora (M)**. COMPUTED from the §5.1 table, which itself lists Cp 13°–13°30' even = Ghora. |
| P35 | BPHS-S p. 98 example (Venus 9s 4°32'30") | Cp 4°32'30" (274.541667°) | D1 / D2 / D3 / D9 / D12 / D30 | Cp / Cn / Cp / Aq / Aq / Ta | identical | match. **Corrected (E7a):** the example's birth data were mis-transcribed here as "11-2-1984 23:35 IST". The book prints "17-2-1984 at 2235 hrs. IST at New Delhi" (BPHS-S p. 98, re-read in the archive.org OCR text). For that instant pyswisseph (Lahiri) gives Venus Cp 4°31′54.5″, 35.5″ from the printed 4°32′30″, and every other graha in the printed chart's sign (Su Aq, Mo Le, Ma Li, Me Cp, Ju Sg, Sa Li, Ra Ta, Ke Sc). The earlier "Sg 27°12′" came from the wrong date; the Review log's sentence "SE confirms that the stated birth data put Venus at Sg 27°12'" predates this correction and is superseded by it. Tests use the printed longitude; the D1 signs of the other grahas (needed for the relations, §1.5.3) are the printed chart's. |
| P36 | PVR-D3 | Ta 5° / Ge 15° / Cn 25° | D3 `jagannatha` | Cp / Aq / Pi | identical | match |
| P37 | PVR-D3 | Ta 5° | D3 `parivritti` | Cn | Cn | match |
| P38 | PVR-D2 | Ta 20° / Cn 5° | D2 `pvrEvenReverse` | Ge / Sc | identical | match |
| P39 | PVR-D2 | Ge 20° | D2 `parivritti` | Vi | Vi | match |
| P40 | PVR-D2 | Ar 5° / Ta 20° | D2 `kashinatha` | Sc / Li | identical | match |
| P41 | KH (UNVERIFIED excerpt) | Sg 18°53' | D2 `kashinatha` | Sg | Sg | match |
| P42 | RS-D2 | Ar 5° / Pi 20° | D2 `suprajarama` | Sc / Aq | identical | match |

### 11.2 PUBLISHED full-pipeline vector: PVR-VA Example 27 (Bill Cosby, Jupiter)
Birth data as printed in PVR-VA: 12 July 1937, 00:30, zone 5h west (UT 05:30), 75W10, 39N57.

The longitude was computed by me with pyswisseph 2.10.03, `FLG_SWIEPH|FLG_SIDEREAL`, `SIDM_LAHIRI`, JD(UT) = `swe.julday(1937,7,12,5.5)`. It gives Jupiter = **269.823707° = Sg 29°49'25.3"**, which matches PVR-VA's "29°49' in Sg". COMPUTED+PUBLISHED.

| varga | D1 | D2 | D3 | D4 | D7 | D9 | D10 | D12 | D16 | D20 | D24 | D27 | D30 | D40 | D45 | D60 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| PVR-VA printed | Sg | Cn | Li | Vi | Ge | Sg | Vi | Sc | Pi | Pi | Cn | Ge | Li | Cn | Le | Sc |
| rule result (both inputs) | Sg | Cn | **Le** | Vi | Ge | Sg | Vi | Sc | Pi | Pi | Cn | Ge | Li | Cn | Le | Sc |

The D3 entry is an **erratum in the source**: 29°49' Sg is the 3rd drekkana, i.e. the 9th from Sg, which is Leo. None of the D3 variants yields Li either: `jagannatha` gives Sg, `parivritti` gives Ge, `somanatha` gives Ge. The test expects **Le**. The other 15 entries match exactly.

Amsa-group counts from the same example (PVR-VA §6.6, Jupiter good signs {Cn, Sg, Pi}): Shadvarga 3 → Vyanjana; Saptavarga 3 → Vyanjana; Dasavarga 4 → Gopura; Shodasavarga 7 → Kalpavriksha. These counts are unchanged by the D3 erratum. With the rule results above, the `ownExaltMt` count must reproduce them. With `saptavargaWeights` either reading, membership is the same.

### 11.3 Vimshopaka vectors
Relationships are given as **inputs**, so these vectors test only §7.

| # | Scheme / settings | Inputs (varga → relation) | Expected | Provenance |
|---:|---|---|---:|---|
| W1 | Shadvarga | D1 adhimitra, D2 adhishatru, D3 adhimitra, D9 adhimitra, D12 adhimitra, D30 own | 16.8 (5.4 + 0.5 + 3.6 + 4.5 + 1.8 + 1.0) | PUBLISHED BPHS-S pp. 98–99 (Venus example) |
| W2 | each scheme | all own | 20.0 | COMPUTED |
| W3 | each scheme | all adhishatru | 5.0 | COMPUTED |
| W4 | Saptavarga `santhanamTable` | D7 own, all others sama | 10.5 | COMPUTED |
| W5 | Saptavarga `chapter6Order` | D7 own, all others sama | 11.25 | COMPUTED |
| W6 | Saptavarga `santhanamTable` | D9 own, all others shatru | 8.625 | COMPUTED |
| W7 | Saptavarga `chapter6Order` | D9 own, all others shatru | 9.925 | COMPUTED |
| W8 | Dasavarga | D60 own, all others mitra | 16.25 | COMPUTED |
| W9 | Shodasavarga | D1 own, D9 adhimitra, D60 adhishatru, all others sama | 11.95 | COMPUTED |

Weight totals were checked to be 20 for all five columns of §7.1 (COMPUTED).

### 11.4 Numerical robustness checks (COMPUTED, `invariants.py`)
- 2,000,000 uniform random longitudes (seed 12345) gave **0 mismatches** for each of these:
  - D9 = parivritti(9)
  - D27 = parivritti(27)
  - D60 `aries` = parivritti(60)
  - D81 = parivritti(81)
  - D81 = D9∘D9 by float composition
  - D108 integer formula = D12∘D9 by float composition
  - D144 integer formula = D12∘D12 by float composition
  - vargottama closed form (§6) = (D9 == D1)
- `splitLongitude` at the largest double below each multiple of 30° (k = 1..12) always returned sign k−1 with d < 30. The defensive guards never fired.
- `partIndex` at float64 boundaries `b = 30k/N` (k = 1..N−1). These are the counts of k where the result is not the mathematically exact one:

  | N | b itself returns p ≠ k | prev-double(b) returns p ≠ k−1 |
  |---:|---:|---:|
  | 3, 7, 9, 12, 24, 40, 60 | 0 | 0 |
  | 27 | 0 | 1 |
  | 45 | 0 | 7 |
  | 81 | 4 | 12 |
  | 108 | 3 | 8 |
  | 144 | 0 | 9 |
  | 150 | 0 | 15 |

  These deviations are ≤ 1 ulp (about 4e-15°). That is why §1.3 mandates the identical expression in TS and Python rather than "exact" arithmetic. Test vectors in §11.5 avoid sub-ulp positions, except the explicit wrap vectors in Table V5.

### 11.5 COMPUTED bulk tables
Generated by `gen_tables.py` (Appendix A) from the rules in §§1–5 with default settings unless the column names a variant.
- Test degrees within every sign: 0.0, 2.5, 14.999, 15.0, 29.9999, so 60 longitudes per table.
- 2.5 is an exact boundary for D12, D24, D60, D108 and D144 (2.5·N/30 is an integer). 15.0 is an exact boundary for every even N (D2, D4, D6, D8, D10, D12, D16, D20, D24, D40, D60, …) and for none of the D30 segments.
- Sign abbreviations: Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi.
- An implementation passes if every cell matches exactly.

Hand spot-checks of the bulk tables against the rules (done by me, line by line):
- Ar 2.5°: D12 p = 1 → Ta; D24 odd from Le, p = 2 → Li; D27 fire from Ar, p = 2 → Ge; D40 p = 3 → Cn; D45 p = 3 → Cn; D60 p = 5 → Vi. All match Table V1.
- Ta 0°: D2 even 1st half (Moon) → Cn; D7 from Sc; D10 from Cp; D16 fixed from Le; D20 fixed from Sg; D24 even from Cn; D27 earth from Cn; D40 even from Li; D45 fixed from Le; D30 Ta. All match Table V1.
- D20 Le 1.4999999 → Sg (fixed, p = 0); Vi 1.5 → Vi (dual from Le, p = 1); Sc 28.5 → Cn (fixed from Sg, p = 19 → 8+19 = 27 ≡ 3). All match Table V6.

#### Table V1 — Shodashavarga (defaults)

| λ (sidereal °) | sign | deg | D1 | D2 | D3 | D4 | D7 | D9 | D10 | D12 | D16 | D20 | D24 | D27 | D30 | D40 | D45 | D60 |
|---:|---|---:|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.0000 | Ar | 0 | Ar | Le | Ar | Ar | Ar | Ar | Ar | Ar | Ar | Ar | Le | Ar | Ar | Ar | Ar | Ar |
| 2.5000 | Ar | 2.5 | Ar | Le | Ar | Ar | Ar | Ar | Ar | Ta | Ta | Ta | Li | Ge | Ar | Cn | Cn | Vi |
| 14.9990 | Ar | 14.999 | Ar | Le | Le | Cn | Cn | Le | Le | Vi | Sc | Cp | Cn | Ta | Sg | Sc | Aq | Vi |
| 15.0000 | Ar | 15 | Ar | Cn | Le | Li | Cn | Le | Vi | Li | Sg | Aq | Le | Ta | Sg | Sg | Aq | Li |
| 29.9999 | Ar | 29.9999 | Ar | Cn | Sg | Cp | Li | Sg | Cp | Pi | Cn | Sc | Cn | Ge | Li | Cn | Sg | Pi |
| 30.0000 | Ta | 0 | Ta | Cn | Ta | Ta | Sc | Cp | Cp | Ta | Le | Sg | Cn | Cn | Ta | Li | Le | Ta |
| 32.5000 | Ta | 2.5 | Ta | Cn | Ta | Ta | Sc | Cp | Cp | Ge | Vi | Cp | Vi | Vi | Ta | Cp | Sc | Li |
| 44.9990 | Ta | 14.999 | Ta | Cn | Vi | Le | Aq | Ta | Ta | Li | Pi | Vi | Ge | Le | Pi | Ta | Ge | Li |
| 45.0000 | Ta | 15 | Ta | Le | Vi | Sc | Aq | Ta | Ge | Sc | Ar | Li | Cn | Le | Pi | Ge | Ge | Sc |
| 59.9999 | Ta | 29.9999 | Ta | Le | Cp | Aq | Ta | Vi | Li | Ar | Sc | Cn | Ge | Vi | Sc | Cp | Ar | Ar |
| 60.0000 | Ge | 0 | Ge | Le | Ge | Ge | Ge | Li | Ge | Ge | Sg | Le | Le | Li | Ar | Ar | Sg | Ge |
| 62.5000 | Ge | 2.5 | Ge | Le | Ge | Ge | Ge | Li | Ge | Cn | Cp | Vi | Li | Sg | Ar | Cn | Pi | Sc |
| 74.9990 | Ge | 14.999 | Ge | Le | Li | Vi | Vi | Aq | Li | Sc | Cn | Ta | Cn | Sc | Sg | Sc | Li | Sc |
| 75.0000 | Ge | 15 | Ge | Cn | Li | Sg | Vi | Aq | Sc | Sg | Le | Ge | Le | Sc | Sg | Sg | Li | Sg |
| 89.9999 | Ge | 29.9999 | Ge | Cn | Aq | Pi | Sg | Ge | Pi | Ta | Pi | Pi | Cn | Sg | Li | Cn | Le | Ta |
| 90.0000 | Cn | 0 | Cn | Cn | Cn | Cn | Cp | Cn | Pi | Cn | Ar | Ar | Cn | Cp | Ta | Li | Ar | Cn |
| 92.5000 | Cn | 2.5 | Cn | Cn | Cn | Cn | Cp | Cn | Pi | Le | Ta | Ta | Vi | Pi | Ta | Cp | Cn | Sg |
| 104.9990 | Cn | 14.999 | Cn | Cn | Sc | Li | Ar | Sc | Cn | Sg | Sc | Cp | Ge | Aq | Pi | Ta | Aq | Sg |
| 105.0000 | Cn | 15 | Cn | Le | Sc | Cp | Ar | Sc | Le | Cp | Sg | Aq | Cn | Aq | Pi | Ge | Aq | Cp |
| 119.9999 | Cn | 29.9999 | Cn | Le | Pi | Ar | Cn | Pi | Sg | Ge | Cn | Sc | Ge | Pi | Sc | Cp | Sg | Ge |
| 120.0000 | Le | 0 | Le | Le | Le | Le | Le | Ar | Le | Le | Le | Sg | Le | Ar | Ar | Ar | Le | Le |
| 122.5000 | Le | 2.5 | Le | Le | Le | Le | Le | Ar | Le | Vi | Vi | Cp | Li | Ge | Ar | Cn | Sc | Cp |
| 134.9990 | Le | 14.999 | Le | Le | Sg | Sc | Sc | Le | Sg | Cp | Pi | Vi | Cn | Ta | Sg | Sc | Ge | Cp |
| 135.0000 | Le | 15 | Le | Cn | Sg | Aq | Sc | Le | Cp | Aq | Ar | Li | Le | Ta | Sg | Sg | Ge | Aq |
| 149.9999 | Le | 29.9999 | Le | Cn | Ar | Ta | Aq | Sg | Ta | Cn | Sc | Cn | Cn | Ge | Li | Cn | Ar | Cn |
| 150.0000 | Vi | 0 | Vi | Cn | Vi | Vi | Pi | Cp | Ta | Vi | Sg | Le | Cn | Cn | Ta | Li | Sg | Vi |
| 152.5000 | Vi | 2.5 | Vi | Cn | Vi | Vi | Pi | Cp | Ta | Li | Cp | Vi | Vi | Vi | Ta | Cp | Pi | Aq |
| 164.9990 | Vi | 14.999 | Vi | Cn | Cp | Sg | Ge | Ta | Vi | Aq | Cn | Ta | Ge | Le | Pi | Ta | Li | Aq |
| 165.0000 | Vi | 15 | Vi | Le | Cp | Pi | Ge | Ta | Li | Pi | Le | Ge | Cn | Le | Pi | Ge | Li | Pi |
| 179.9999 | Vi | 29.9999 | Vi | Le | Ta | Ge | Vi | Vi | Aq | Le | Pi | Pi | Ge | Vi | Sc | Cp | Le | Le |
| 180.0000 | Li | 0 | Li | Le | Li | Li | Li | Li | Li | Li | Ar | Ar | Le | Li | Ar | Ar | Ar | Li |
| 182.5000 | Li | 2.5 | Li | Le | Li | Li | Li | Li | Li | Sc | Ta | Ta | Li | Sg | Ar | Cn | Cn | Pi |
| 194.9990 | Li | 14.999 | Li | Le | Aq | Cp | Cp | Aq | Aq | Pi | Sc | Cp | Cn | Sc | Sg | Sc | Aq | Pi |
| 195.0000 | Li | 15 | Li | Cn | Aq | Ar | Cp | Aq | Pi | Ar | Sg | Aq | Le | Sc | Sg | Sg | Aq | Ar |
| 209.9999 | Li | 29.9999 | Li | Cn | Ge | Cn | Ar | Ge | Cn | Vi | Cn | Sc | Cn | Sg | Li | Cn | Sg | Vi |
| 210.0000 | Sc | 0 | Sc | Cn | Sc | Sc | Ta | Cn | Cn | Sc | Le | Sg | Cn | Cp | Ta | Li | Le | Sc |
| 212.5000 | Sc | 2.5 | Sc | Cn | Sc | Sc | Ta | Cn | Cn | Sg | Vi | Cp | Vi | Pi | Ta | Cp | Sc | Ar |
| 224.9990 | Sc | 14.999 | Sc | Cn | Pi | Aq | Le | Sc | Sc | Ar | Pi | Vi | Ge | Aq | Pi | Ta | Ge | Ar |
| 225.0000 | Sc | 15 | Sc | Le | Pi | Ta | Le | Sc | Sg | Ta | Ar | Li | Cn | Aq | Pi | Ge | Ge | Ta |
| 239.9999 | Sc | 29.9999 | Sc | Le | Cn | Le | Sc | Pi | Ar | Li | Sc | Cn | Ge | Pi | Sc | Cp | Ar | Li |
| 240.0000 | Sg | 0 | Sg | Le | Sg | Sg | Sg | Ar | Sg | Sg | Sg | Le | Le | Ar | Ar | Ar | Sg | Sg |
| 242.5000 | Sg | 2.5 | Sg | Le | Sg | Sg | Sg | Ar | Sg | Cp | Cp | Vi | Li | Ge | Ar | Cn | Pi | Ta |
| 254.9990 | Sg | 14.999 | Sg | Le | Ar | Pi | Pi | Le | Ar | Ta | Cn | Ta | Cn | Ta | Sg | Sc | Li | Ta |
| 255.0000 | Sg | 15 | Sg | Cn | Ar | Ge | Pi | Le | Ta | Ge | Le | Ge | Le | Ta | Sg | Sg | Li | Ge |
| 269.9999 | Sg | 29.9999 | Sg | Cn | Le | Vi | Ge | Sg | Vi | Sc | Pi | Pi | Cn | Ge | Li | Cn | Le | Sc |
| 270.0000 | Cp | 0 | Cp | Cn | Cp | Cp | Cn | Cp | Vi | Cp | Ar | Ar | Cn | Cn | Ta | Li | Ar | Cp |
| 272.5000 | Cp | 2.5 | Cp | Cn | Cp | Cp | Cn | Cp | Vi | Aq | Ta | Ta | Vi | Vi | Ta | Cp | Cn | Ge |
| 284.9990 | Cp | 14.999 | Cp | Cn | Ta | Ar | Li | Ta | Cp | Ge | Sc | Cp | Ge | Le | Pi | Ta | Aq | Ge |
| 285.0000 | Cp | 15 | Cp | Le | Ta | Cn | Li | Ta | Aq | Cn | Sg | Aq | Cn | Le | Pi | Ge | Aq | Cn |
| 299.9999 | Cp | 29.9999 | Cp | Le | Vi | Li | Cp | Vi | Ge | Sg | Cn | Sc | Ge | Vi | Sc | Cp | Sg | Sg |
| 300.0000 | Aq | 0 | Aq | Le | Aq | Aq | Aq | Li | Aq | Aq | Le | Sg | Le | Li | Ar | Ar | Le | Aq |
| 302.5000 | Aq | 2.5 | Aq | Le | Aq | Aq | Aq | Li | Aq | Pi | Vi | Cp | Li | Sg | Ar | Cn | Sc | Cn |
| 314.9990 | Aq | 14.999 | Aq | Le | Ge | Ta | Ta | Aq | Ge | Cn | Pi | Vi | Cn | Sc | Sg | Sc | Ge | Cn |
| 315.0000 | Aq | 15 | Aq | Cn | Ge | Le | Ta | Aq | Cn | Le | Ar | Li | Le | Sc | Sg | Sg | Ge | Le |
| 329.9999 | Aq | 29.9999 | Aq | Cn | Li | Sc | Le | Ge | Sc | Cp | Sc | Cn | Cn | Sg | Li | Cn | Ar | Cp |
| 330.0000 | Pi | 0 | Pi | Cn | Pi | Pi | Vi | Cn | Sc | Pi | Sg | Le | Cn | Cp | Ta | Li | Sg | Pi |
| 332.5000 | Pi | 2.5 | Pi | Cn | Pi | Pi | Vi | Cn | Sc | Ar | Cp | Vi | Vi | Pi | Ta | Cp | Pi | Le |
| 344.9990 | Pi | 14.999 | Pi | Cn | Cn | Ge | Sg | Sc | Pi | Le | Cn | Ta | Ge | Aq | Pi | Ta | Li | Le |
| 345.0000 | Pi | 15 | Pi | Le | Cn | Vi | Sg | Sc | Ar | Vi | Le | Ge | Cn | Aq | Pi | Ge | Li | Vi |
| 359.9999 | Pi | 29.9999 | Pi | Le | Sc | Sg | Pi | Pi | Le | Aq | Pi | Pi | Ge | Pi | Sc | Cp | Le | Aq |

#### Table V2 — Extra vargas (defaults)

| λ (sidereal °) | sign | deg | D5 | D6 | D8 | D11 | D81 | D108 | D144 | D150 |
|---:|---|---:|---|---|---|---|---|---|---|---|
| 0.0000 | Ar | 0 | Ar | Ar | Ar | Ar | Ar | Ar | Ar | Ar |
| 2.5000 | Ar | 2.5 | Ar | Ar | Ar | Ar | Li | Cp | Ta | Ar |
| 14.9990 | Ar | 14.999 | Sg | Ge | Cn | Vi | Le | Cp | Le | Ge |
| 15.0000 | Ar | 15 | Sg | Cn | Le | Vi | Le | Aq | Li | Cn |
| 29.9999 | Ar | 29.9999 | Li | Vi | Sc | Aq | Sg | Sc | Aq | Vi |
| 30.0000 | Ta | 0 | Ta | Li | Sg | Pi | Cp | Cp | Ta | Ta |
| 32.5000 | Ta | 2.5 | Ta | Li | Sg | Pi | Cn | Li | Ge | Ta |
| 44.9990 | Ta | 14.999 | Pi | Sg | Pi | Le | Ta | Li | Vi | Cn |
| 45.0000 | Ta | 15 | Pi | Cp | Ar | Le | Ta | Sc | Sc | Le |
| 59.9999 | Ta | 29.9999 | Sc | Pi | Cn | Cp | Vi | Le | Pi | Li |
| 60.0000 | Ge | 0 | Ar | Ar | Le | Aq | Li | Li | Ge | Ge |
| 62.5000 | Ge | 2.5 | Ar | Ar | Le | Aq | Ar | Cn | Cn | Ge |
| 74.9990 | Ge | 14.999 | Sg | Ge | Sc | Cn | Aq | Cn | Li | Le |
| 75.0000 | Ge | 15 | Sg | Cn | Sg | Cn | Aq | Le | Sg | Vi |
| 89.9999 | Ge | 29.9999 | Li | Vi | Pi | Sg | Ge | Ta | Ar | Sc |
| 90.0000 | Cn | 0 | Ta | Li | Ar | Cp | Cn | Cn | Cn | Cn |
| 92.5000 | Cn | 2.5 | Ta | Li | Ar | Cp | Cp | Ar | Le | Cn |
| 104.9990 | Cn | 14.999 | Pi | Sg | Cn | Ge | Sc | Ar | Sc | Vi |
| 105.0000 | Cn | 15 | Pi | Cp | Le | Ge | Sc | Ta | Cp | Li |
| 119.9999 | Cn | 29.9999 | Sc | Pi | Sc | Sc | Pi | Aq | Ta | Sg |
| 120.0000 | Le | 0 | Ar | Ar | Sg | Sg | Ar | Ar | Le | Le |
| 122.5000 | Le | 2.5 | Ar | Ar | Sg | Sg | Li | Cp | Vi | Le |
| 134.9990 | Le | 14.999 | Sg | Ge | Pi | Ta | Le | Cp | Sg | Li |
| 135.0000 | Le | 15 | Sg | Cn | Ar | Ta | Le | Aq | Aq | Sc |
| 149.9999 | Le | 29.9999 | Li | Vi | Cn | Li | Sg | Sc | Ge | Cp |
| 150.0000 | Vi | 0 | Ta | Li | Le | Sc | Cp | Cp | Vi | Vi |
| 152.5000 | Vi | 2.5 | Ta | Li | Le | Sc | Cn | Li | Li | Vi |
| 164.9990 | Vi | 14.999 | Pi | Sg | Sc | Ar | Ta | Li | Cp | Sc |
| 165.0000 | Vi | 15 | Pi | Cp | Sg | Ar | Ta | Sc | Pi | Sg |
| 179.9999 | Vi | 29.9999 | Sc | Pi | Pi | Vi | Vi | Le | Cn | Aq |
| 180.0000 | Li | 0 | Ar | Ar | Ar | Li | Li | Li | Li | Li |
| 182.5000 | Li | 2.5 | Ar | Ar | Ar | Li | Ar | Cn | Sc | Li |
| 194.9990 | Li | 14.999 | Sg | Ge | Cn | Pi | Aq | Cn | Aq | Sg |
| 195.0000 | Li | 15 | Sg | Cn | Le | Pi | Aq | Le | Ar | Cp |
| 209.9999 | Li | 29.9999 | Li | Vi | Sc | Le | Ge | Ta | Le | Pi |
| 210.0000 | Sc | 0 | Ta | Li | Sg | Vi | Cn | Cn | Sc | Sc |
| 212.5000 | Sc | 2.5 | Ta | Li | Sg | Vi | Cp | Ar | Sg | Sc |
| 224.9990 | Sc | 14.999 | Pi | Sg | Pi | Aq | Sc | Ar | Pi | Cp |
| 225.0000 | Sc | 15 | Pi | Cp | Ar | Aq | Sc | Ta | Ta | Aq |
| 239.9999 | Sc | 29.9999 | Sc | Pi | Cn | Cn | Pi | Aq | Vi | Ar |
| 240.0000 | Sg | 0 | Ar | Ar | Le | Le | Ar | Ar | Sg | Sg |
| 242.5000 | Sg | 2.5 | Ar | Ar | Le | Le | Li | Cp | Cp | Sg |
| 254.9990 | Sg | 14.999 | Sg | Ge | Sc | Cp | Le | Cp | Ar | Aq |
| 255.0000 | Sg | 15 | Sg | Cn | Sg | Cp | Le | Aq | Ge | Pi |
| 269.9999 | Sg | 29.9999 | Li | Vi | Pi | Ge | Sg | Sc | Li | Ta |
| 270.0000 | Cp | 0 | Ta | Li | Ar | Cn | Cp | Cp | Cp | Cp |
| 272.5000 | Cp | 2.5 | Ta | Li | Ar | Cn | Cn | Li | Aq | Cp |
| 284.9990 | Cp | 14.999 | Pi | Sg | Cn | Sg | Ta | Li | Ta | Pi |
| 285.0000 | Cp | 15 | Pi | Cp | Le | Sg | Ta | Sc | Cn | Ar |
| 299.9999 | Cp | 29.9999 | Sc | Pi | Sc | Ta | Vi | Le | Sc | Ge |
| 300.0000 | Aq | 0 | Ar | Ar | Sg | Ge | Li | Li | Aq | Aq |
| 302.5000 | Aq | 2.5 | Ar | Ar | Sg | Ge | Ar | Cn | Pi | Aq |
| 314.9990 | Aq | 14.999 | Sg | Ge | Pi | Sc | Aq | Cn | Ge | Ar |
| 315.0000 | Aq | 15 | Sg | Cn | Ar | Sc | Aq | Le | Le | Ta |
| 329.9999 | Aq | 29.9999 | Li | Vi | Cn | Ar | Ge | Ta | Sg | Cn |
| 330.0000 | Pi | 0 | Ta | Li | Le | Ta | Cn | Cn | Pi | Pi |
| 332.5000 | Pi | 2.5 | Ta | Li | Le | Ta | Cp | Ar | Ar | Pi |
| 344.9990 | Pi | 14.999 | Pi | Sg | Sc | Li | Sc | Ar | Cn | Ta |
| 345.0000 | Pi | 15 | Pi | Cp | Sg | Li | Sc | Ta | Vi | Ge |
| 359.9999 | Pi | 29.9999 | Sc | Pi | Pi | Pi | Pi | Aq | Cp | Le |

#### Table V3 — Variant methods

| λ (sidereal °) | sign | deg | D2 parivritti | D2 kashinatha | D2 pvrEvenReverse | D2 suprajarama | D3 jagannatha | D3 parivritti | D3 somanatha | D60 fromAries | D108 parivritti | D144 parivritti |
|---:|---|---:|---|---|---|---|---|---|---|---|---|---|
| 0.0000 | Ar | 0 | Ar | Sc | Ar | Sc | Ar | Ar | Ar | Ar | Ar | Ar |
| 2.5000 | Ar | 2.5 | Ar | Sc | Ar | Sc | Ar | Ar | Ar | Vi | Cp | Ar |
| 14.9990 | Ar | 14.999 | Ar | Sc | Ar | Sc | Le | Ta | Ta | Vi | Vi | Pi |
| 15.0000 | Ar | 15 | Ta | Ar | Ta | Cp | Le | Ta | Ta | Li | Li | Ar |
| 29.9999 | Ar | 29.9999 | Ta | Ar | Ta | Cp | Sg | Ge | Ge | Pi | Pi | Pi |
| 30.0000 | Ta | 0 | Ge | Ta | Cn | Ta | Cp | Cn | Pi | Ar | Ar | Ar |
| 32.5000 | Ta | 2.5 | Ge | Ta | Cn | Ta | Cp | Cn | Pi | Vi | Cp | Ar |
| 44.9990 | Ta | 14.999 | Ge | Ta | Cn | Ta | Ta | Le | Aq | Vi | Vi | Pi |
| 45.0000 | Ta | 15 | Cn | Li | Ge | Pi | Ta | Le | Aq | Li | Li | Ar |
| 59.9999 | Ta | 29.9999 | Cn | Li | Ge | Pi | Vi | Vi | Cp | Pi | Pi | Pi |
| 60.0000 | Ge | 0 | Le | Vi | Le | Vi | Li | Li | Cn | Ar | Ar | Ar |
| 62.5000 | Ge | 2.5 | Le | Vi | Le | Vi | Li | Li | Cn | Vi | Cp | Ar |
| 74.9990 | Ge | 14.999 | Le | Vi | Le | Vi | Aq | Sc | Le | Vi | Vi | Pi |
| 75.0000 | Ge | 15 | Vi | Ge | Vi | Ar | Aq | Sc | Le | Li | Li | Ar |
| 89.9999 | Ge | 29.9999 | Vi | Ge | Vi | Ar | Ge | Sg | Vi | Pi | Pi | Pi |
| 90.0000 | Cn | 0 | Li | Cn | Sc | Cn | Cn | Cp | Sg | Ar | Ar | Ar |
| 92.5000 | Cn | 2.5 | Li | Cn | Sc | Cn | Cn | Cp | Sg | Vi | Cp | Ar |
| 104.9990 | Cn | 14.999 | Li | Cn | Sc | Cn | Sc | Aq | Sc | Vi | Vi | Pi |
| 105.0000 | Cn | 15 | Sc | Cn | Li | Li | Sc | Aq | Sc | Li | Li | Ar |
| 119.9999 | Cn | 29.9999 | Sc | Cn | Li | Li | Pi | Pi | Li | Pi | Pi | Pi |
| 120.0000 | Le | 0 | Sg | Le | Sg | Le | Ar | Ar | Li | Ar | Ar | Ar |
| 122.5000 | Le | 2.5 | Sg | Le | Sg | Le | Ar | Ar | Li | Vi | Cp | Ar |
| 134.9990 | Le | 14.999 | Sg | Le | Sg | Le | Le | Ta | Sc | Vi | Vi | Pi |
| 135.0000 | Le | 15 | Cp | Le | Cp | Ge | Le | Ta | Sc | Li | Li | Ar |
| 149.9999 | Le | 29.9999 | Cp | Le | Cp | Ge | Sg | Ge | Sg | Pi | Pi | Pi |
| 150.0000 | Vi | 0 | Aq | Ge | Pi | Ge | Cp | Cn | Vi | Ar | Ar | Ar |
| 152.5000 | Vi | 2.5 | Aq | Ge | Pi | Ge | Cp | Cn | Vi | Vi | Cp | Ar |
| 164.9990 | Vi | 14.999 | Aq | Ge | Pi | Ge | Ta | Le | Le | Vi | Vi | Pi |
| 165.0000 | Vi | 15 | Pi | Vi | Aq | Cn | Ta | Le | Le | Li | Li | Ar |
| 179.9999 | Vi | 29.9999 | Pi | Vi | Aq | Cn | Vi | Vi | Cn | Pi | Pi | Pi |
| 180.0000 | Li | 0 | Ar | Li | Ar | Li | Li | Li | Cp | Ar | Ar | Ar |
| 182.5000 | Li | 2.5 | Ar | Li | Ar | Li | Li | Li | Cp | Vi | Cp | Ar |
| 194.9990 | Li | 14.999 | Ar | Li | Ar | Li | Aq | Sc | Aq | Vi | Vi | Pi |
| 195.0000 | Li | 15 | Ta | Ta | Ta | Le | Aq | Sc | Aq | Li | Li | Ar |
| 209.9999 | Li | 29.9999 | Ta | Ta | Ta | Le | Ge | Sg | Pi | Pi | Pi | Pi |
| 210.0000 | Sc | 0 | Ge | Ar | Cn | Ar | Cn | Cp | Ge | Ar | Ar | Ar |
| 212.5000 | Sc | 2.5 | Ge | Ar | Cn | Ar | Cn | Cp | Ge | Vi | Cp | Ar |
| 224.9990 | Sc | 14.999 | Ge | Ar | Cn | Ar | Sc | Aq | Ta | Vi | Vi | Pi |
| 225.0000 | Sc | 15 | Cn | Sc | Ge | Vi | Sc | Aq | Ta | Li | Li | Ar |
| 239.9999 | Sc | 29.9999 | Cn | Sc | Ge | Vi | Pi | Pi | Ar | Pi | Pi | Pi |
| 240.0000 | Sg | 0 | Le | Pi | Le | Pi | Ar | Ar | Ar | Ar | Ar | Ar |
| 242.5000 | Sg | 2.5 | Le | Pi | Le | Pi | Ar | Ar | Ar | Vi | Cp | Ar |
| 254.9990 | Sg | 14.999 | Le | Pi | Le | Pi | Le | Ta | Ta | Vi | Vi | Pi |
| 255.0000 | Sg | 15 | Vi | Sg | Vi | Ta | Le | Ta | Ta | Li | Li | Ar |
| 269.9999 | Sg | 29.9999 | Vi | Sg | Vi | Ta | Sg | Ge | Ge | Pi | Pi | Pi |
| 270.0000 | Cp | 0 | Li | Cp | Sc | Cp | Cp | Cn | Pi | Ar | Ar | Ar |
| 272.5000 | Cp | 2.5 | Li | Cp | Sc | Cp | Cp | Cn | Pi | Vi | Cp | Ar |
| 284.9990 | Cp | 14.999 | Li | Cp | Sc | Cp | Ta | Le | Aq | Vi | Vi | Pi |
| 285.0000 | Cp | 15 | Sc | Aq | Li | Sc | Ta | Le | Aq | Li | Li | Ar |
| 299.9999 | Cp | 29.9999 | Sc | Aq | Li | Sc | Vi | Vi | Cp | Pi | Pi | Pi |
| 300.0000 | Aq | 0 | Sg | Aq | Sg | Aq | Li | Li | Cn | Ar | Ar | Ar |
| 302.5000 | Aq | 2.5 | Sg | Aq | Sg | Aq | Li | Li | Cn | Vi | Cp | Ar |
| 314.9990 | Aq | 14.999 | Sg | Aq | Sg | Aq | Aq | Sc | Le | Vi | Vi | Pi |
| 315.0000 | Aq | 15 | Cp | Cp | Cp | Sg | Aq | Sc | Le | Li | Li | Ar |
| 329.9999 | Aq | 29.9999 | Cp | Cp | Cp | Sg | Ge | Sg | Vi | Pi | Pi | Pi |
| 330.0000 | Pi | 0 | Aq | Sg | Pi | Sg | Cn | Cp | Sg | Ar | Ar | Ar |
| 332.5000 | Pi | 2.5 | Aq | Sg | Pi | Sg | Cn | Cp | Sg | Vi | Cp | Ar |
| 344.9990 | Pi | 14.999 | Aq | Sg | Pi | Sg | Sc | Aq | Sc | Vi | Vi | Pi |
| 345.0000 | Pi | 15 | Pi | Pi | Aq | Aq | Sc | Aq | Sc | Li | Li | Ar |
| 359.9999 | Pi | 29.9999 | Pi | Pi | Aq | Aq | Pi | Pi | Li | Pi | Pi | Pi |

#### Table V4 — D30 segment / lord and D60 amsa number / deity / nature (defaults)

| λ (sidereal °) | sign | deg | D30 lord | D30 sign | D60 part p (0-based) | D60 sign | Shashtiamsa # | deity | B/M |
|---:|---|---:|---|---|---:|---|---:|---|---|
| 0.0000 | Ar | 0 | Ma | Ar | 0 | Ar | 1 | Ghora | M |
| 2.5000 | Ar | 2.5 | Ma | Ar | 5 | Vi | 6 | Kinnara | B |
| 14.9990 | Ar | 14.999 | Ju | Sg | 29 | Vi | 30 | Gulika | M |
| 15.0000 | Ar | 15 | Ju | Sg | 30 | Li | 31 | Mrityu | M |
| 29.9999 | Ar | 29.9999 | Ve | Li | 59 | Pi | 60 | Chandrarekha | B |
| 30.0000 | Ta | 0 | Ve | Ta | 0 | Ta | 60 | Chandrarekha | B |
| 32.5000 | Ta | 2.5 | Ve | Ta | 5 | Li | 55 | Kroora | M |
| 44.9990 | Ta | 14.999 | Ju | Pi | 29 | Li | 31 | Mrityu | M |
| 45.0000 | Ta | 15 | Ju | Pi | 30 | Sc | 30 | Gulika | M |
| 59.9999 | Ta | 29.9999 | Ma | Sc | 59 | Ar | 1 | Ghora | M |
| 60.0000 | Ge | 0 | Ma | Ar | 0 | Ge | 1 | Ghora | M |
| 62.5000 | Ge | 2.5 | Ma | Ar | 5 | Sc | 6 | Kinnara | B |
| 74.9990 | Ge | 14.999 | Ju | Sg | 29 | Sc | 30 | Gulika | M |
| 75.0000 | Ge | 15 | Ju | Sg | 30 | Sg | 31 | Mrityu | M |
| 89.9999 | Ge | 29.9999 | Ve | Li | 59 | Ta | 60 | Chandrarekha | B |
| 90.0000 | Cn | 0 | Ve | Ta | 0 | Cn | 60 | Chandrarekha | B |
| 92.5000 | Cn | 2.5 | Ve | Ta | 5 | Sg | 55 | Kroora | M |
| 104.9990 | Cn | 14.999 | Ju | Pi | 29 | Sg | 31 | Mrityu | M |
| 105.0000 | Cn | 15 | Ju | Pi | 30 | Cp | 30 | Gulika | M |
| 119.9999 | Cn | 29.9999 | Ma | Sc | 59 | Ge | 1 | Ghora | M |
| 120.0000 | Le | 0 | Ma | Ar | 0 | Le | 1 | Ghora | M |
| 122.5000 | Le | 2.5 | Ma | Ar | 5 | Cp | 6 | Kinnara | B |
| 134.9990 | Le | 14.999 | Ju | Sg | 29 | Cp | 30 | Gulika | M |
| 135.0000 | Le | 15 | Ju | Sg | 30 | Aq | 31 | Mrityu | M |
| 149.9999 | Le | 29.9999 | Ve | Li | 59 | Cn | 60 | Chandrarekha | B |
| 150.0000 | Vi | 0 | Ve | Ta | 0 | Vi | 60 | Chandrarekha | B |
| 152.5000 | Vi | 2.5 | Ve | Ta | 5 | Aq | 55 | Kroora | M |
| 164.9990 | Vi | 14.999 | Ju | Pi | 29 | Aq | 31 | Mrityu | M |
| 165.0000 | Vi | 15 | Ju | Pi | 30 | Pi | 30 | Gulika | M |
| 179.9999 | Vi | 29.9999 | Ma | Sc | 59 | Le | 1 | Ghora | M |
| 180.0000 | Li | 0 | Ma | Ar | 0 | Li | 1 | Ghora | M |
| 182.5000 | Li | 2.5 | Ma | Ar | 5 | Pi | 6 | Kinnara | B |
| 194.9990 | Li | 14.999 | Ju | Sg | 29 | Pi | 30 | Gulika | M |
| 195.0000 | Li | 15 | Ju | Sg | 30 | Ar | 31 | Mrityu | M |
| 209.9999 | Li | 29.9999 | Ve | Li | 59 | Vi | 60 | Chandrarekha | B |
| 210.0000 | Sc | 0 | Ve | Ta | 0 | Sc | 60 | Chandrarekha | B |
| 212.5000 | Sc | 2.5 | Ve | Ta | 5 | Ar | 55 | Kroora | M |
| 224.9990 | Sc | 14.999 | Ju | Pi | 29 | Ar | 31 | Mrityu | M |
| 225.0000 | Sc | 15 | Ju | Pi | 30 | Ta | 30 | Gulika | M |
| 239.9999 | Sc | 29.9999 | Ma | Sc | 59 | Li | 1 | Ghora | M |
| 240.0000 | Sg | 0 | Ma | Ar | 0 | Sg | 1 | Ghora | M |
| 242.5000 | Sg | 2.5 | Ma | Ar | 5 | Ta | 6 | Kinnara | B |
| 254.9990 | Sg | 14.999 | Ju | Sg | 29 | Ta | 30 | Gulika | M |
| 255.0000 | Sg | 15 | Ju | Sg | 30 | Ge | 31 | Mrityu | M |
| 269.9999 | Sg | 29.9999 | Ve | Li | 59 | Sc | 60 | Chandrarekha | B |
| 270.0000 | Cp | 0 | Ve | Ta | 0 | Cp | 60 | Chandrarekha | B |
| 272.5000 | Cp | 2.5 | Ve | Ta | 5 | Ge | 55 | Kroora | M |
| 284.9990 | Cp | 14.999 | Ju | Pi | 29 | Ge | 31 | Mrityu | M |
| 285.0000 | Cp | 15 | Ju | Pi | 30 | Cn | 30 | Gulika | M |
| 299.9999 | Cp | 29.9999 | Ma | Sc | 59 | Sg | 1 | Ghora | M |
| 300.0000 | Aq | 0 | Ma | Ar | 0 | Aq | 1 | Ghora | M |
| 302.5000 | Aq | 2.5 | Ma | Ar | 5 | Cn | 6 | Kinnara | B |
| 314.9990 | Aq | 14.999 | Ju | Sg | 29 | Cn | 30 | Gulika | M |
| 315.0000 | Aq | 15 | Ju | Sg | 30 | Le | 31 | Mrityu | M |
| 329.9999 | Aq | 29.9999 | Ve | Li | 59 | Cp | 60 | Chandrarekha | B |
| 330.0000 | Pi | 0 | Ve | Ta | 0 | Pi | 60 | Chandrarekha | B |
| 332.5000 | Pi | 2.5 | Ve | Ta | 5 | Le | 55 | Kroora | M |
| 344.9990 | Pi | 14.999 | Ju | Pi | 29 | Le | 31 | Mrityu | M |
| 345.0000 | Pi | 15 | Ju | Pi | 30 | Vi | 30 | Gulika | M |
| 359.9999 | Pi | 29.9999 | Ma | Sc | 59 | Aq | 1 | Ghora | M |

#### Table V5 — Normalization / wrap vectors (input → sign index, deg-in-sign, D9)

| input λ | normalized λ | sign | deg-in-sign | D9 |
|---:|---:|---|---:|---|
| 360.0 | 0.0 | Ar | 0.0 | Ar |
| 720.5 | 0.5 | Ar | 0.5 | Ar |
| -0.0001 | 359.9999 | Pi | 29.999900000000025 | Pi |
| -30.0 | 330.0 | Pi | 0.0 | Cn |
| -360.0 | 0.0 | Ar | 0.0 | Ar |
| 359.9999999 | 359.9999999 | Pi | 29.999999899999978 | Pi |
| -1e-15 | 0.0 | Ar | 0.0 | Ar |
| 1e-15 | 1e-15 | Ar | 1e-15 | Ar |
| 389.99 | 29.99000000000001 | Ar | 29.99000000000001 | Sg |
| 30.0 | 30.0 | Ta | 0.0 | Cp |
| 29.999999999999996 | 29.999999999999996 | Ar | 29.999999999999996 | Sg |

#### Table V6 — Boundary edge vectors (exact boundaries and 1e-7° below)

| varga | λ | sign | deg | part p | result |
|---|---:|---|---:|---:|---|
| D2 | 14.9999999 | Ar | 14.9999999 | 0 | Le |
| D2 | 45.0000000 | Ta | 15.0000000 | 1 | Le |
| D3 | 69.9999999 | Ge | 9.9999999 | 0 | Ge |
| D3 | 100.0000000 | Cn | 10.0000000 | 1 | Sc |
| D3 | 139.9999999 | Le | 19.9999999 | 1 | Sg |
| D3 | 170.0000000 | Vi | 20.0000000 | 2 | Ta |
| D4 | 187.4999999 | Li | 7.4999999 | 0 | Li |
| D4 | 217.5000000 | Sc | 7.5000000 | 1 | Aq |
| D4 | 254.9999999 | Sg | 14.9999999 | 1 | Pi |
| D4 | 285.0000000 | Cp | 15.0000000 | 2 | Cn |
| D4 | 322.4999999 | Aq | 22.4999999 | 2 | Le |
| D4 | 352.5000000 | Pi | 22.5000000 | 3 | Sg |
| D8 | 3.7499999 | Ar | 3.7499999 | 0 | Ar |
| D8 | 33.7500000 | Ta | 3.7500000 | 1 | Cp |
| D8 | 86.2499999 | Ge | 26.2499999 | 6 | Aq |
| D8 | 116.2500000 | Cn | 26.2500000 | 7 | Sc |
| D10 | 122.9999999 | Le | 2.9999999 | 0 | Le |
| D10 | 153.0000000 | Vi | 3.0000000 | 1 | Ge |
| D10 | 206.9999999 | Li | 26.9999999 | 8 | Ge |
| D10 | 237.0000000 | Sc | 27.0000000 | 9 | Ar |
| D12 | 242.4999999 | Sg | 2.4999999 | 0 | Sg |
| D12 | 272.5000000 | Cp | 2.5000000 | 1 | Aq |
| D12 | 327.4999999 | Aq | 27.4999999 | 10 | Sg |
| D12 | 357.5000000 | Pi | 27.5000000 | 11 | Aq |
| D16 | 1.8749999 | Ar | 1.8749999 | 0 | Ar |
| D16 | 31.8750000 | Ta | 1.8750000 | 1 | Vi |
| D16 | 88.1249999 | Ge | 28.1249999 | 14 | Aq |
| D16 | 118.1250000 | Cn | 28.1250000 | 15 | Cn |
| D20 | 121.4999999 | Le | 1.4999999 | 0 | Sg |
| D20 | 151.5000000 | Vi | 1.5000000 | 1 | Vi |
| D20 | 208.4999999 | Li | 28.4999999 | 18 | Li |
| D20 | 238.5000000 | Sc | 28.5000000 | 19 | Cn |
| D24 | 241.2499999 | Sg | 1.2499999 | 0 | Le |
| D24 | 271.2500000 | Cp | 1.2500000 | 1 | Le |
| D24 | 328.7499999 | Aq | 28.7499999 | 22 | Ge |
| D24 | 358.7500000 | Pi | 28.7500000 | 23 | Ge |
| D40 | 0.7499999 | Ar | 0.7499999 | 0 | Ar |
| D40 | 30.7500000 | Ta | 0.7500000 | 1 | Sc |
| D40 | 89.2499999 | Ge | 29.2499999 | 38 | Ge |
| D40 | 119.2500000 | Cn | 29.2500000 | 39 | Cp |
| D60 | 120.4999999 | Le | 0.4999999 | 0 | Le |
| D60 | 150.5000000 | Vi | 0.5000000 | 1 | Li |
| D60 | 209.4999999 | Li | 29.4999999 | 58 | Le |
| D60 | 239.5000000 | Sc | 29.5000000 | 59 | Li |
| D30 | 4.9999999 | Ar | 4.9999999 | seg 0 | Ar |
| D30 | 5.0000000 | Ar | 5.0000000 | seg 1 | Aq |
| D30 | 9.9999999 | Ar | 9.9999999 | seg 1 | Aq |
| D30 | 10.0000000 | Ar | 10.0000000 | seg 2 | Sg |
| D30 | 17.9999999 | Ar | 17.9999999 | seg 2 | Sg |
| D30 | 18.0000000 | Ar | 18.0000000 | seg 3 | Ge |
| D30 | 24.9999999 | Ar | 24.9999999 | seg 3 | Ge |
| D30 | 25.0000000 | Ar | 25.0000000 | seg 4 | Li |
| D30 | 34.9999999 | Ta | 4.9999999 | seg 0 | Ta |
| D30 | 35.0000000 | Ta | 5.0000000 | seg 1 | Vi |
| D30 | 41.9999999 | Ta | 11.9999999 | seg 1 | Vi |
| D30 | 42.0000000 | Ta | 12.0000000 | seg 2 | Pi |
| D30 | 49.9999999 | Ta | 19.9999999 | seg 2 | Pi |
| D30 | 50.0000000 | Ta | 20.0000000 | seg 3 | Cp |
| D30 | 54.9999999 | Ta | 24.9999999 | seg 3 | Cp |
| D30 | 55.0000000 | Ta | 25.0000000 | seg 4 | Sc |
| D30 | 149.9999999 | Le | 29.9999999 | seg 4 | Li |
| D30 | 359.9999999 | Pi | 29.9999999 | seg 4 | Sc |
| D30 | 120.0000000 | Le | 0.0000000 | seg 0 | Ar |
| D30 | 330.0000000 | Pi | 0.0000000 | seg 0 | Ta |

#### Table V7 — Vargottama (D1 sign == D9 sign) vectors

| λ | sign | deg | D9 | vargottama |
|---:|---|---:|---|---|
| 0.0000 | Ar | 0 | Ar | yes |
| 3.3333 | Ar | 3.3333 | Ar | yes |
| 3.3334 | Ar | 3.3334 | Ta | no |
| 43.3333 | Ta | 13.3333 | Ar | no |
| 43.3334 | Ta | 13.3334 | Ta | yes |
| 46.6666 | Ta | 16.6666 | Ta | yes |
| 46.6667 | Ta | 16.6667 | Ge | no |
| 86.6666 | Ge | 26.6666 | Ta | no |
| 86.6667 | Ge | 26.6667 | Ge | yes |
| 89.9999 | Ge | 29.9999 | Ge | yes |
| 91.0000 | Cn | 1 | Cn | yes |
| 135.0000 | Le | 15 | Le | yes |
| 178.0000 | Vi | 28 | Vi | yes |
| 272.0000 | Cp | 2 | Cp | yes |
| 314.0000 | Aq | 14 | Aq | yes |
| 357.0000 | Pi | 27 | Pi | yes |
| 220.0000 | Sc | 10 | Li | no |

### 11.6 Varga dignity vectors (E7a; full records in `test/fixtures/external/E7a.json`)

All four are PUBLISHED. The expected relations are the printed ones; the booleans follow from the printed signs and
the §1.5.1 tables. The independent check script (written from this spec, no repository code) reproduces every
printed value with the D1 basis.

| # | Source | Input | Expected |
|---|---|---|---|
| VD-1 | BPHS-S pp. 98–99 (Venus example) | Venus 274.541667° (9s 4°32′30″); D1 signs Su Aq, Mo Le, Ma Li, Me Cp, Ju Sg, Ve Cp, Sa Li (only Ve, Mo and Sa are read: Saturn 202°45′38″ and Moon "734°17′00″", OCR for 134°17′00″, are printed for the same chart on BPHS-S p. 53; the other signs are pyswisseph Lahiri for 17-2-1984 22:35 IST New Delhi) | D1 Cp/Sa/`greatFriend`; D2 Cn/Mo/`greatEnemy`; D3 Cp/Sa/`greatFriend`; D9 Aq/Sa/`greatFriend`; D12 Aq/Sa/`greatFriend`; D30 Ta/Ve/`inOwnSign`, relations null, `display = own`. Shadvarga Vimshopaka 16.8 (W1). The varga-basis alternative would give `neutral` in D2, D3 and D12 (total 14.9). |
| VD-2 | RAMAN-GBB Ex. 6, p. 19 | Standard Horoscope nirayana longitudes (RAMAN-GBB p. 57) Su 180°54′, Mo 311°17′, Ma 229°31′, Me 181°32′, Ju 84°01′, Ve 171°10′, Sa 124°23′. Moon: p. 57 prints 312°17′ in the nirayana column but 332°33′ = 311°17′ + 21°16′ in the sayana column, and Ex. 61 (p. 102) uses 311°17′; 312°17′ gives the same seven varga signs and the same 49 relations. | The 49 relations of the table below (Swa ⇔ `inOwnSign`; otherwise `compound`). |
| VD-3 | PVR-VA Ex. 27 (Bill Cosby, Jupiter 269.823707°) | Jupiter's 16 varga signs of §11.2 (rule results) | `inExaltSign`: D2, D24, D40 (Cn). `inMtSign` and `inOwnSign`: D1, D9 (Sg). `inOwnSign`: D16, D20 (Pi). All other booleans false. Good-varga counts 3 / 3 / 4 / 7 (published). `display`: D1 `own` (`partition`, Sg 29°49′ is in [10°, 30°)), D2/D24/D40 `exalted`, D9 `moolatrikona`, D16/D20 `own`. |
| VD-4 | RAMAN-GBB Ex. 7, p. 21 | as VD-2 | Saptavarga own-sign count (`inOwnSign`): Venus 2 (D3 Ta, D12 Ta), printed "Sukra two … Parijatamsa"; no other graha has 2 or more (Su 1: D2; Ma 1: D1; Ju 1: D12; Mo, Me, Sa 0). |

VD-2 table (RAMAN-GBB Ex. 6 as printed; the OCR text layer interleaves the columns, and the layout was reconstructed
row by row: Su, Mo and Ma complete; then D1 and D2 for Me to Sa; then D3–D12 row by row; then the D30 column. All 49
cells agree with the rules, which confirms the reconstruction). A. = Adhi.

| Graha | D1 | D2 | D3 | D7 | D9 | D12 | D30 |
|---|---|---|---|---|---|---|---|
| Su | Sama | Swa | Sama | Sama | Sama | Sama | A. Mitra |
| Mo | Satru | Sama | Sama | Mitra | Satru | Sama | Satru |
| Ma | Swa | A. Mitra | Sama | Sama | Sama | Sama | Sama |
| Me | A. Mitra | Sama | A. Mitra | A. Mitra | A. Mitra | A. Mitra | Mitra |
| Ju | A. Satru | Sama | Mitra | Sama | Sama | Swa | A. Satru |
| Ve | A. Mitra | Sama | Swa | A. Satru | A. Satru | Swa | A. Mitra |
| Sa | Sama | Sama | Sama | A. Mitra | A. Mitra | A. Mitra | Sama |

Varga signs (§2 rules): Su Li Le Li Li Li Li Ar; Mo Aq Le Ge Ar Cp Ge Sg; Ma Sc Le Pi Vi Sg Ge Pi; Me Li Le Li Li Li
Li Ar; Ju Ge Cn Aq Sc Ta Pi Ge; Ve Vi Le Ta Cn Cn Ta Cp; Sa Le Le Le Vi Ta Vi Ar (D1 D2 D3 D7 D9 D12 D30). The Sun in
D2 (Le) is printed "Swa": `inOwnSign` is true; its `display` is `moolatrikona` (**DISPUTED**, §12 item 11).

---

## 12. Open issues / UNVERIFIED register (for the adversarial critic)
1. **DISPUTED**: Saptavarga Vimshopaka weight order (§7.1). Default `santhanamTable`. The Sanskrit verse assigns no varga to each number. The reviewer also found no G.C. Sharma or other printed translation online. Settling it needs a second translation or observing JH directly.
2. Kashinatha hora day sign for Jupiter (Pisces) conflicts with BPHS ch. 4 (Pisces strong at night). The *Saravali* verse was not read.
3. Somanatha D3 definition comes from PyJHora only.
4. D108, D144 and D150 definitions have no primary source. D81 has only a secondary citation (Prasna Marga via Wikipedia).
5. D5, D6, D8 and D11 are verified only from PVR-VA. The Jaimini/Tajaka primary texts were not read.
6. The boundary inclusivity convention (later part) is mathematical convention. No explicit classical statement was found.
7. The Phaladeepika Shashtiamsa malefic list (OCR) and its even-sign "nature swap" are recorded as an alternative only.
8. Exaltation/moolatrikona = 20 in Vimshopaka (`exaltMtOwnFull`) rests on a secondary source only.
9. The "good varga" Arudha clause of BPHS 6.42–53 is not operationalised.
10. The JH program defaults were not observed directly. Claims about JH are limited to PVR's own writings.
11. **DISPUTED: moolatrikona outside D1 (varga dignity, §1.5.2).**
    - MT sign counts in every varga: PVR-VA §6.6 counts the MT *sign* as good in every varga (VD-3: Jupiter in Sg in
      D9 is one of the "charts in which he is in Cn, Sg or Pi").
    - MT only in D1: RAMAN-GBB Art. 30 gives MT strength "only when it is in its Moolatrikona Rasi, and not when it
      occupies any other of the 6 vargas", and Ex. 6 prints the Sun in its Leo hora as "Swa", own (VD-2).
    - Choice: the record states sign membership only (`inMtSign` and `inOwnSign` are both true for the Sun in Le in
      D2). `display` follows the plan and NS CAN-028 (MT before own), so that label reads `moolatrikona`, while Raman
      prints "Swa". Saptavargaja bala keeps its own MT rule (strength §B1.2, `strength.shadbala.saptavargaja.moolatrikonaScope`:
      D1 only by default, `allVargasSign` as the variant), so by default the same placement scores as own there.
    - Consequence for the UI: a varga `moolatrikona` label names the MT *sign*, not MT strength. The surface that
      shows it (U2 owns `labels.ts`) must say so, e.g. "MT sign", or a note that MT strength applies in D1 only.
      Requested from U2 in E7a fix round 1; until then the Vargas grid and the Strength view can disagree in wording
      for the same placement (Jupiter in Sg in D9: MT in the grid, own in Saptavargaja bala).
12. **Mercury in Virgo at sign level.** PyJHora's `house_strengths_of_planets` codes Mercury in Vi as own ("Ruler"),
    not exalted, in every chart it is used for. This spec reports all three facts (`inExaltSign`, `inMtSign`,
    `inOwnSign`) and displays `exalted` by the BPHS 3.59–60 order (jaimini-misc §2.4) and NS CAN-028. In D1 the BPHS
    degree ranges decide (`partition`).
13. **Node relationships.** BPHS 3.55 defines natural relationships for the seven grahas only, so the record's
    relations are `null` for Rahu and Ketu, and their `display` falls back to `none`. NS §2.9 proposes "Rahu as Saturn,
    Ketu as Mars" pending VER-001; PyJHora uses yet another table. Not adopted without a primary source.
14. **Temporal relation inside a varga** (`temporalBasis: 'varga'`): rejected by both published examples (§1.5.3);
    not offered.
15. **Magnitudes differ between the two Swiss Ephemeris builds (resolved in §1.5.5 by using one build).** E7a measured
    this on 2026-12-07. pyswisseph 2.10.03 (the oracle's own SE) and the `sweph` 2.10.04 package (the app's SE)
    return different `pheno_ut` magnitudes for the same arguments and ΔT:
    - up to 7.5e-6 mag over the 500-case gate run (seed 4242; 69 `magA`/`magB` leaves in 36 wars);
    - up to 1.5e-5 mag at the YD instants under all 48 yuddha patches;
    - up to 2.9e-5 mag (Mercury) over all five planets at 133 instants with a pair within 1.6° (the YD and §7.4.9
      table instants plus 120 random ones, 1900–2100).

    In the gate case R0038 (JD 2435080.966), the phase angle and phase also differ, while elongation, diameter and
    the geocentric `calc_ut` positions are bit-identical. The difference is inside `swe_pheno` (SE `swecl.c`). That
    function reads the *heliocentric* planet at t − light-time, and the heliocentric `calc_ut` of the two builds
    differs: Venus's heliocentric (tropical) longitude is 83.2303478° in 2.10.03 and 83.2303285° in 2.10.04. The 2.10.04 change log has one related
    `swe_calc` item ("including the light-time corrected ones, come from the same file"). It was not established
    that this item is the cause.

    The difference is far below any published precision (magnitudes are printed to 0.1 mag). It is still not rule
    logic, so the cross-check removes it at the input (§1.5.5) instead of loosening the 1e-9 comparison. With both
    sides on the app's build, `magA`/`magB` are bit-identical (max |diff| 0).

---

## Appendix A: reference script (Python, written from this spec)
Files: `vargas.py` (rules), `check_published.py` (§11.1–11.2), `invariants.py` (§11.4), `gen_tables.py` (§11.5), `vim.py` (§11.3).
They were run with `$PY -I` (Python 3.14, pyswisseph 2.10.03 for §11.2 only). The scratchpad may be cleared, so the core rules file is reproduced here (condensed; semantically identical to the file that generated the tables):

```python
import math
AB = "Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi".split()
LORD = ["Ma","Ve","Me","Mo","Su","Me","Ve","Ma","Ju","Sa","Sa","Ju"]
def split(lon):
    x = math.fmod(lon, 360.0)
    if x < 0: x += 360.0
    if x >= 360.0: x -= 360.0
    x = x + 0.0  # normalize -0.0
    s = math.floor(x / 30.0); d = x - 30.0 * s
    if d < 0: s -= 1; d += 30.0
    if d >= 30.0: s += 1; d -= 30.0
    return s % 12, d
def part(d, n):
    p = math.floor((d * n) / 30.0)
    return min(max(p, 0), n - 1)
odd = lambda s: s % 2 == 0
def by_mod(s, a, b, c): return a if s % 3 == 0 else (b if s % 3 == 1 else c)
def D2(s,d):  p = part(d,2); return 4 if (p == 0) == odd(s) else 3
def D2_parivritti(s,d): return (2*s + part(d,2)) % 12
def D2_pvr_even_reverse(s,d): p = part(d,2); return (2*s + (p if odd(s) else 1-p)) % 12
DAY  = {"Su":4,"Mo":3,"Ma":7,"Me":5,"Ju":11,"Ve":6,"Sa":10}
NIGHT= {"Su":4,"Mo":3,"Ma":0,"Me":2,"Ju":8,"Ve":1,"Sa":9}
def D2_kashinatha(s,d): p = part(d,2); L = LORD[s]; return DAY[L] if (p == 0) == odd(s) else NIGHT[L]
SUPRA = [(7,9),(1,11),(5,0),(3,6),(4,2),(2,3),(6,4),(0,5),(11,1),(9,7),(10,8),(8,10)]
def D2_suprajarama(s,d): return SUPRA[s][part(d,2)]
def D3(s,d): return (s + 4*part(d,3)) % 12
def D3_jagannatha(s,d): return ((0,9,6,3)[s % 4] + 4*part(d,3)) % 12
def D3_parivritti(s,d): return (3*s + part(d,3)) % 12
def D3_somanatha(s,d):
    p = part(d,3); k = s // 2
    return (3*k + p) % 12 if odd(s) else (11 - 3*k - p) % 12
def D4(s,d):  return (s + 3*part(d,4)) % 12
def D5(s,d):  return ((0,10,8,2,6) if odd(s) else (1,5,11,9,7))[part(d,5)]
def D6(s,d):  return ((0 if odd(s) else 6) + part(d,6)) % 12
def D7(s,d):  return ((s if odd(s) else s+6) + part(d,7)) % 12
def D8(s,d):  return (by_mod(s,0,8,4) + part(d,8)) % 12
def D9(s,d):  return (by_mod(s,s,s+8,s+4) + part(d,9)) % 12
def D10(s,d): return ((s if odd(s) else s+8) + part(d,10)) % 12
def D11(s,d): return ((12 - s) % 12 + part(d,11)) % 12
def D12(s,d): return (s + part(d,12)) % 12
def D16(s,d): return (by_mod(s,0,4,8) + part(d,16)) % 12
def D20(s,d): return (by_mod(s,0,8,4) + part(d,20)) % 12
def D24(s,d): return ((4 if odd(s) else 3) + part(d,24)) % 12
def D27(s,d): return ((0,3,6,9)[s % 4] + part(d,27)) % 12
D30_ODD  = [(5,0,"Ma"),(10,10,"Sa"),(18,8,"Ju"),(25,2,"Me"),(30,6,"Ve")]
D30_EVEN = [(5,1,"Ve"),(12,5,"Me"),(20,11,"Ju"),(25,9,"Sa"),(30,7,"Ma")]
def D30(s,d):
    for hi, sg, _ in (D30_ODD if odd(s) else D30_EVEN):
        if d < hi: return sg
    return (D30_ODD if odd(s) else D30_EVEN)[-1][1]
def D40(s,d): return ((0 if odd(s) else 6) + part(d,40)) % 12
def D45(s,d): return (by_mod(s,0,4,8) + part(d,45)) % 12
def D60(s,d): return (s + part(d,60)) % 12
def D60_from_aries(s,d): return part(d,60) % 12
def D81(s,d): return (9*s + part(d,81)) % 12
def D108(s,d): p = part(d,108); return (9*s + p//12 + p%12) % 12
def D144(s,d): p = part(d,144); return (s + p//12 + p%12) % 12
def D150(s,d): return (s + part(d,150)) % 12
```

---

## Review log

The adversarial review was done on 2026-12-06. Everything below was re-derived independently. I did not reuse the researcher's `vargas.py`.

### What was checked

**Independent re-implementation**
- I wrote `$SCRATCH/research/rev/mine.py` directly from the classical wording, using "k-th sign" counting:
  - D9 as "from the 9th / 5th" by modality
  - D11 as the "same count anti-zodiacally from Ar" rule
  - D81, D108 and D144 by composing D9/D12 on the sign, not by the spec's closed forms
- I parsed every row of Tables V1–V7 out of this file and compared each cell. Result: **2,192 cells, 0 mismatches**.
- The per-sign lookup tables in §2.2 and §4, every column, also gave **0 mismatches** (`look.py`).

**Published vectors**
- P1–P42 were recomputed (`pub.py`). All rule results match the "Rule result" column.
- I re-read PVR-VA Examples 11–27 in the PVR PDF text. The three source errata are confirmed:
  - Ex. 15 final sentence says "Le" while the derivation gives Li.
  - Ex. 23 says "10th from Li is Le"; the 10th sign from Li is Cn.
  - Ex. 27 gives D3 = Li; the rule gives Le, and no variant gives Li.

**Bill Cosby full-pipeline check**
- pyswisseph with Lahiri gives Jupiter = 269.8237067°. All 16 vargas reproduce §11.2.
- The amsa counts 3/3/4/7 reproduce PVR-VA Ex. 27.

**BPHS-S Vimshopaka example (P35/W1)**
- SE confirms that the stated birth data put Venus at Sg 27°12'. Use the printed longitude only, as the spec says.

**Boundary / ulp table (§11.4)**
- Recomputed (`ulp.py`). Identical counts.

**Primary-text checks**
- BPHS-E ch. 6 vv. 5–53 and ch. 7 vv. 9–27 were read in full. Confirmed: every start sign, the D30 table, all deity lists, the D9 deity order (dual: Rakshasa, Manushya, Deva) and the amsa-group names.
- Santhanam's Shashtiamsa B/M notes (pp. 84–86) were confirmed line by line.
- The Vimshopaka table (p. 97) and the Sanskrit of vv. 17–19 (p. 95) were confirmed from page images.
- BPHS-E ch. 4 confirms Pisces as "strong at night".

**Secondary-source checks**
- PVR-D2, PVR-D3 and RS-D2 were re-fetched. The mappings match.
- PyJHora source matches the spec in these places:
  - Somanatha `parivritti_alternate`
  - the D30 `<=` hazard
  - the vimsopaka weight dicts
  - the D108/D150 defaults

### Changes made

1. **§1.3 (overclaim softened).** The spec said the later-part boundary rule "agrees with" PVR's D30 ranges. Those ranges ("0–5, 5–10") do not decide which side owns the shared endpoint. Reworded to "consistent with, but not decided by". Source: PVR-VA §6.2.17 text.
2. **§5 (formula clarified).** "Reversed" was written `list[n−1−p]`. That is out of range for D16 (n = 4, p up to 15) and D24 (n = 12, p up to 23). Replaced with `list[(N−1−p) mod n]` and showed that it equals BPHS "from Bhima twice" for D24 and the reversed repeat for D16. Source: BPHS-E ch. 6 vv. 16 and 22–23.
3. **§7.1 Saptavarga (marked DISPUTED).**
   - Added the Sanskrit of vv. 18–19, read from the BPHS-S p. 95 image. It gives the numbers only, with no varga names.
   - Corrected "no printed source": one web source (tempora.ltd) lists the chapter-6-order reading, but it mis-cites Santhanam, whose p. 97 table says the opposite.
   - The default is unchanged (Santhanam's table, also used by PyJHora). Both positions are recorded, and §12 item 1 is marked DISPUTED.
4. **§7.2 (citations added).**
   - BPHS ch. 7 vv. 9–12 is now cited as a partial basis for `exaltMtOwnFull` (full strength in exaltation or own sign, by the rule of three toward the 7th from exaltation). It is still marked UNVERIFIED as a modification of Varga Vishwa.
   - Added the note from vv. 18–19 that these are "gross" strengths; the "subtle" form is unspecified.
5. **§7.3 (gap filled).** Added BPHS ch. 7 vv. 30–32, the eight Vimshopaka grade names, with Santhanam's numeric bands from the p. 101 image, as the optional display setting `vargas.vimshopaka.grading`. The bands are labelled as Santhanam's own assignment.
6. **§4 D11 (alternative noted).** Added PVR-VA §6.7, which says D-8 and D-11 variants exist, and PyJHora's "BV Raman anti-zodiacal" D11, marked UNVERIFIED and not specified.
7. **§3.1 RS-D2 (context added).** The table was re-verified. Added the source's own labels: "BV Raman Hora Chart", designed with Raman ayanamsa.

### No errors found in
- the default varga rules D1–D60 or the extra rules D5–D150
- any test-vector table
- the D30 segments
- the Shashtiamsa names and natures
- the weight totals (all 20)
- the amsa-group names
- the Vargottama closed form
- the W1–W9 arithmetic, which was recomputed by hand

### Still open
- Saptavarga order (DISPUTED).
- Kashinatha Jupiter day sign. BPHS ch. 4 confirms Pisces is night-strong. The conflicting source was not found online; Brihat Jataka ch. 1 was not available.
- Higher vargas (D81–D150): no primary text was found.
