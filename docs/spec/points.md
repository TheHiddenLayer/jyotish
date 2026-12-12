# Spec: Special points and argalā (Indu Lagna, Bhṛgu Bindu, Yogī/Avayogī, sphuṭas, khara, Puṣkara navāṃśa, argalā)

Status: research spec (authoritative for implementation). Topic owner: `points` (plan package E9; oracle E9+O).
Engine modules: `src/engine/specialPoints.ts` (§1–§6), `src/engine/argala.ts` (§7). Contracts: `src/shared/types/points.ts`,
settings unit `src/shared/settings/points.ts`. Oracle: `oracle/py/points.py` (`points_ext`). External vectors:
`test/fixtures/external/E9.json` (cited below as `E9-X <id>`; the fixture id is `E9-<id>`).

Every rule here is a deterministic function of the chart's D1 sidereal longitudes (planets, nodes, Lagna), the
natural natures of the grahas, and the Ārūḍha Lagna. No rule here reads a time, a sunrise or a place directly.

Deferred (do **not** implement, do not add settings or stubs): Puṣkara bhāga, Mṛtyu bhāga (plan-final §10, PF §7 item
11); BPHS 31.10 quarter rule for argalā (§13); argalā in vargas and on individual grahas as separate references (§13).

---------------------------------------------------------------------------------------------------

## 0. Conventions, sources, notation

### 0.1 Sources (citation keys)

| Key | Source | How it was consulted |
|---|---|---|
| BPHS-S | *Brihat Parasara Hora Sastra*, tr. R. Santhanam, vol. 1 (Ranjan), ch. 31 "Argala or planetary intervention", vv. 1–18 with notes, pp. 311–316 | Full text of ch. 31 read (archive.org djvu text of `BPHS - 1 RSanthanam`). Includes a worked hypothetical chart (Aries Lagna) and a node-reversal example. |
| BPHS-G | *Brihat Parashara Hora Shastra*, tr. G.C. Sharma with "Additions from Santhanam", archive.org item `ParasharaHoraSastra` (`BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`) | Read ch. 31 vv. 2–10 (argalā), ch. 44 vv. 15–21 and 38–39 (22nd drekkāṇa). Searched the whole text: it has **no** Indu Lagna rule (the only "Indu" is a D60 name). |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* (2000; author's free PDF, 2010), §10.5 "Argala", §10.6 "Virodhargala", §10.7 "Use of Argala" (printed pp. 105–106); §10.8 answers to Exercises 14–16 on Chart 5 (printed pp. 109–111) | Text read. Has no Indu Lagna, Yogī or Bhṛgu Bindu section. The Exercise 16 answer is a full argalā table for all 12 houses of Chart 5 (E9-X AR-09). |
| UK | *Uttara Kalamrita* of Kalidasa, tr. P.S. Sastri (Ranjan), archive.org item `uttkalamrita-kalidas-ps-sastri`, ch. IV, p. 97, the kalā verse and Chart 81 | Djvu text read through a fetch tool; the verse number is not legible in the OCR (UNVERIFIED), the rule and the Chart 81 arithmetic are. |
| JUS-SB | Jaimini *Upadeśa Sūtras* 1.1.5–1.1.10, transliteration and gloss in the blog "sutramritam" (sutramritam.blogspot.com, 2011) | Secondary. The sūtra text itself was not read in a critical edition (UNVERIFIED). |
| PSS | Dr. P. S. Sastri, "Transit Influences", *The Astrological Magazine* (B. V. Raman), December 1977: the six sūtras JUS 1.1.5–10 in Devanāgarī, a paraphrase and an explanation. Reproduced at saptarishisastrology.com `?p=1170` | The web reproduction was read 2026-12-07; the printed issue was not seen (UNVERIFIED). The author is the translator of UK and of a complete English *Jaimini Sūtras* (Ranjan); that translation was not read. A Jaimini commentator, independent of JUS-SB as far as is known. |
| JHV | Jagannatha Hora (JHora) output values transcribed by the PyJHora author into PyJHora 5.0.6 `jhora/tests/pvr_tests.py` (`chart_element_longitude_tests`, `special_lagna_tests_2`, `sphuta_tests`) | Source file read; values copied, never recomputed. JHora itself was not run. |
| PYJ | PyJHora 5.0.6 source (github.com/naturalstupid/PyJHora): `const.pushkara_navamsa`, `charts.planets_in_pushkara_navamsa_bhaga`, `charts.get_64th_navamsa`, `charts.get_22nd_drekkana`, `drik.indu_lagna`, `drik.bhrigu_bindhu_lagna`, `info.get_ava_saha_yoga_info_for_chart`, `house.get_argala`, `const.argala_houses` | Source read (not executed). An independent third-party implementation, cited for conventions only. |
| WEB | Secondary web pages with worked examples, each named where used: panchangbodh.com (Indu), astrobix.com (Indu; chhidra/khara), vaya.so (Indu), jagannathhora.com `?p=31552` (Bhṛgu Bindu; not PVR's site), astrotalk.com (Yogī), tuningmymelody.blogspot.com (Yogī), dekhopanchang.com (Yogī, Bhṛgu Bindu), thevedichoroscope.com (64th navāṃśa), gkayapilla.blogspot.com (Puṣkara) | Pages fetched 2026-12-07. Each is a secondary source; a value is used only where its arithmetic checks. |

Labels: **[V]** read in the source named. **UNVERIFIED** not confirmed in a primary source. **[IMPL]** a convention of
this spec where the sources are silent.

### 0.2 Numeric conventions (normative; all inherited)

- `norm(x)`: astro-core §1.4 (`x % 360`, `+360` if negative, `−360` if ≥ 360, then `+0`). Result in `[0, 360)`.
- `splitLongitude(λ) → (s, d)`: vargas §1.2. `s ∈ 0..11` (0 = Aries), `d ∈ [0, 30)`. A longitude exactly at `30k`
  belongs to sign `k`.
- `partIndex(d, N) = floor((d * N) / 30)` with the clamps of vargas §1.3. Multiply first; never `floor(d / (30/N))`.
- Nakshatra index `nak(λ) = floor((norm(λ) * 27) / 360)`, 0 = Aśvinī … 26 = Revatī (jaimini-misc §0.2 canonical form;
  §10.1). Abhijit never appears.
- Nakshatra lord `nakLord(n) = VIMSHOTTARI_ORDER[n mod 9]` with `VIMSHOTTARI_ORDER = [Ke, Ve, Su, Mo, Ma, Ra, Ju, Sa, Me]`
  (Aśvinī → Ke).
- Sign lord `signLord(s)`: the **single Parāśarī lord** of jaimini-misc §1 (Sc → Ma, Aq → Sa). No co-lord (Ke, Ra) is
  ever used in this spec **[IMPL; = PYJ `const._house_owners_list`]**.
- Counting: "n-th sign from X" is inclusive, `kth(X, n) = (X + n − 1) mod 12`, zodiacal unless §7.4 reverses it
  (vargas §1.1). Reversed: `kthRev(X, n) = (X − (n − 1)) mod 12`, taken in `0..11`.
- Every interval is half-open `[lo, hi)`; a boundary belongs to the later segment.
- **Float determinism (N-version).** Every float formula below is written as the exact float64 expression, evaluated
  left to right as written. TS and Python must use these expressions literally; algebraically equal rewrites can
  differ in the last ulp and flip a sign or nakshatra at a boundary. The constants are `280 / 3` (93°20′, float64
  `93.33333333333333`) and `560 / 3` (186°40′, float64 `186.66666666666666`).
- Planet ids `Su Mo Ma Me Ju Ve Sa Ra Ke`; `PLANET_IDS` order is that list. Point ids add `As` (Lagna).
- Display: longitudes are formatted by display.md §4 (DEFAULT truncation). Every sign, nakshatra and part decision
  here is taken from the float, never from a formatted string.

### 0.3 Inputs

| Input | Definition |
|---|---|
| `λp` for p ∈ Su..Ke | The chart's D1 sidereal longitudes exactly as `ChartResult` reports them (chart ayanamsa, `core.positions` frame). Rahu follows `core.nodes.type` (DEFAULT `mean`; astro-core §3); `λKe = norm(λRa + 180)`. |
| `λAs` | The chart's sidereal Lagna (astro-core §5.1). |
| `lagnaSign`, `moonSign` | `splitLongitude(λAs).s`, `splitLongitude(λMo).s`. |
| `D9(λ)` | The Parāśarī navāṃśa sign of vargas §2 (D9): `(start9(s) + partIndex(d, 9)) mod 12`, `start9 = 9s mod 12`. |
| `D3P(λ)` | The **Parāśarī** drekkāṇa sign of vargas §2 (D3, `parashara`): `(s + 4 · partIndex(d, 3)) mod 12`, regardless of `vargas.d3.method`. |
| `occ(S)` | The grahas p ∈ Su..Ke with `splitLongitude(λp).s == S`, in `PLANET_IDS` order. Lagna, upagrahas and special lagnas never occupy a sign for this spec. |
| `malefic(p)` | Natural nature (§7.3): Su, Ma, Sa, Ra, Ke malefic; Ju, Ve benefic; Mo by strength §B0.3, Me by functional §1.3 (its normative exact distance; §7.3) under the current `strength.common` settings. |
| `alSign` | The D1 Ārūḍha Lagna sign (A1) of jaimini-misc §7 under the current `jaimini` arudha settings (`ChartResult` arudhas `al`). |

### 0.4 Settings (unit `points`)

| Key | Values (DEFAULT first) | Section |
|---|---|---|
| `points.avayogi` | `plus186d40` \| `sixthNakshatra` | §3.3 |
| `points.argala.ketuReversal` | `false` \| `true` | §7.4 |
| `points.argala.rahuReversal` | `false` \| `true` (takes effect only with `ketuReversal = true`) | §7.4 |
| `points.argala.tieBreak` | `none` (only value) | §7.5 |

Consumed (owned elsewhere): `core.nodes.type` (astro-core §3), the ayanamsa and position settings (astro-core §2),
`strength.common.{mercuryRule, mercuryTieRule, nodesCountForMercury}` (functional §1.3, whose normative `nearest`
distance `abs(λg − λMe)` strength §B0.3 has also used since its change F4, functional §1.2; §7.3), the `jaimini`
arudha keys (jaimini-misc §7).

**Change to the C1 contract (E9 owns it).** C1 declared `points.argala.ketuReversal` (boolean, DEFAULT false) and
`points.argala.tieBreak`. Both stay as declared (other packages' tests pin them). The sources give **three** readings
(no reversal; reversal at Ketu's sign; reversal at either node's sign; §10 D-14), so this spec adds one key inside
the `points` group, `points.argala.rahuReversal` (boolean, DEFAULT false). The group was added whole at
defaults-epoch 1 and nothing has shipped, so the new key needs no `UPGRADES`, `DEFAULT_CHANGES` or `REMOVED` entry.
`rahuReversal` is dependent: with `ketuReversal = false` it has no effect, so the three valid states are
off / Ketu (PVR, JUS) / both nodes (BPHS), and a source-less "Rahu only" state cannot arise. The settings catalogue
must say so in its help text.

### 0.5 Rule IDs

| Rule ID | Meaning | Section |
|---|---|---|
| `points.indu.kala` | Indu Lagna sign by the kalā rule | §1 |
| `points.indu.moonDegree` | the Indu Lagna's degree is the Moon's degree in its sign (JHora convention) | §1.3 |
| `points.bhriguBindu.forwardArc` | Ra + half the forward arc Ra → Mo | §2 |
| `points.yogi.plus93d20` | Yogī point = Su + Mo + 93°20′ | §3.1 |
| `points.yogi.duplicate.signLord` | Duplicate Yogī = single lord of the Yogī point's sign | §3.2 |
| `points.avayogi.plus186d40` / `points.avayogi.sixthNakshatra` | the two Avayogī rules | §3.3 |
| `points.sphuta.beeja` / `points.sphuta.kshetra` | Bīja / Kṣetra sphuṭa | §4 |
| `points.khara.parashari` | 64th navāṃśa and 22nd drekkāṇa on the Parāśarī D9/D3 | §5 |
| `points.pushkara.navamsa` | Puṣkara navāṃśa membership | §6 |
| `points.argala.primary` / `points.argala.secondary` / `points.argala.vipareeta` | the argalā pairs | §7.2–7.3 |
| `points.argala.reversal.ketu` / `points.argala.reversal.nodes` | reversed counting at a reference holding Ketu (`ketuReversal` only) / holding either node (`ketuReversal` and `rahuReversal`) | §7.4 |

---------------------------------------------------------------------------------------------------

## 1. Indu Lagna (IL)

### 1.1 Rule

Kalās (units of brilliance), in weekday order **[V UK p. 97]**:

| Graha | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| kalā | 30 | 16 | 6 | 8 | 10 | 12 | 1 |

```
L9 = signLord((lagnaSign + 8) mod 12)            // lord of the 9th sign from the Lagna (single lord; never a node)
M9 = signLord((moonSign  + 8) mod 12)            // lord of the 9th sign from the Moon
K  = kala(L9) + kala(M9)                          // 2 .. 60
r  = K mod 12;  if r == 0: r = 12                 // 1 .. 12
IL.sign = (moonSign + r − 1) mod 12               // r-th sign from the Moon's sign, the Moon's sign counted as 1st
```

- The kalās of the lord of the ninth from the Lagna and of the lord of the ninth from the Moon are added, twelves are
  expunged and the remainder is counted from the Moon's sign **[V UK p. 97, verse, note and Chart 81]**.
- **Inclusive count [V UK Chart 81; V JHV].** UK Chart 81: both ninth lords are Budha (8 kalās), total 16, "after
  expunging twelve we get four", and the fourth from the Moon is Meṣa (holding Guru). UK does not print the Moon's
  sign. The ninth lord from the Moon is Mercury only for a Moon in Li (9th Ge) or in Cp
  (9th Vi). Counting inclusively, the 4th from Cp is Ar (and from Li it would be Cp), so the chart's Moon is in Cp.
  An exclusive count ("4 signs past the Moon") reaches Ar only from a Moon in Sg, whose 9th lord is the Sun, which
  contradicts the text. JHora (E9-X IL-01, IL-02): Moon Li, Lagna Cp, K = 16, r = 4, IL = Cp (inclusive); the
  exclusive reading would give Aq.
- **Remainder 0 → 12**, i.e. the sign before the Moon's **[WEB panchangbodh.com, astrobix.com; PYJ `drik.indu_lagna`:
  `if il1==0: il1 = 12`]**. UK is silent on this case (UNVERIFIED in a primary text).
- Nodes never enter: L9 and M9 are single sign lords (North Star §2.5 "single lordship").

### 1.2 Source attribution

UK ch. IV p. 97 states the rule **[V]**; its verse number is not legible in the scan (UNVERIFIED). The rule is often
attributed to *Phaladīpikā*; that attribution was not found and stays UNVERIFIED. BPHS-G has no Indu Lagna (searched),
so the web claim "called Moon Yoga in BPHS" (astrobix.com) is not supported.

### 1.3 Degree (JHora convention)

The classical rule gives a **sign** only. The engine also reports a longitude, labelled `points.indu.moonDegree`:

```
(_, dMo) = splitLongitude(λMo)
IL.lon   = 30 * IL.sign + dMo                    // float64; 30*s is exact
if IL.lon >= 30 * (IL.sign + 1):                 // [IMPL] keep the point inside IL.sign (and inside [0, 360))
    IL.lon = 30 * (IL.sign + 1) - 1e-12
```

The guard matters only at the last ulp: `dMo` is exact (vargas §1.2), but the sum is rounded at the magnitude of
`30 · IL.sign`, which can be a higher binade than the Moon's own longitude. Example (float64, checked in Node): the
Moon at the float just below Ar 30° (`29.999999999999996`) with IL in Cn gives `90 + 29.999999999999996 = 120.0`, i.e.
Le 0°, while the rule's sign is Cn. Without the guard the reported longitude and `IL.sign` would disagree and, for IL
in Pi, `IL.lon` could equal 360. The 1e-12° shift is far below the 1e-9° cross-check tolerance, so an implementation
that omitted it would still compare equal; the guard only keeps the record self-consistent.

**[V JHV]**: JHora reports IL at the Moon's degree (1996-12-07 chart: Moon Li 6°57′34.30″, IL Cp 6°57′34.30″; the
TRUE_PUSHYA block: Moon Li 8°05′40.63″, IL Cp 8°05′40.63″). PYJ returns `(indu_rasi, moon_long)`. The UI must label the
degree "JHora convention (Moon's degree)"; no classical text gives one.

### 1.4 Derivation record (for the "Why" stack and the dump)

`{ ninthFromLagna: {sign, lord, kala}, ninthFromMoon: {sign, lord, kala}, k: K, r }` with `sign` the 9th sign (0..11).

---------------------------------------------------------------------------------------------------

## 2. Bhṛgu Bindu (BB)

```
arc    = norm(λMo − λRa)                          // forward (zodiacal) arc from Rahu to the Moon, [0, 360)
BB.lon = norm(λRa + arc / 2)
BB.sign = splitLongitude(BB.lon).s
```

- Rahu is the chart's Rahu (`core.nodes.type`, DEFAULT `mean`). The two node types differ by up to about 1.5°, so BB
  moves by up to about 0.75° (E9-X BB-03 mean vs BB-04 true, same birth: 34′27″ apart).
- **Always the forward arc** **[V JHV; PYJ `drik.bhrigu_bindhu_lagna`]**. JHora 2024-12-07 14:51:01 IST Chennai
  (E9-X BB-05): Moon − Rahu ≈ 327°, JHora gives Le 22°03′48″ = Rahu + 163°28′; the "nearer midpoint" reading
  (dekhopanchang.com; mentioned on jagannathhora.com) would give the opposite point near Aq 22°. Not offered (§10 D-5).
- `λMo == λRa` gives `arc = 0`, BB = Rahu. `arc = 180` exactly gives Rahu + 90°.
- Origin: the Bhṛgu-nāḍī tradition; it is not in BPHS or PVR. No primary text read (UNVERIFIED attribution).

---------------------------------------------------------------------------------------------------

## 3. Yogī, Duplicate Yogī (Sahayogī), Avayogī

### 3.1 Yogī point and Yogī graha

```
Y.lon       = norm(λSu + λMo + 280 / 3)          // evaluation order: ((λSu + λMo) + 93.33333333333333), then norm
Y.sign      = splitLongitude(Y.lon).s
Y.nakshatra = nak(Y.lon)
yogiPlanet  = nakLord(Y.nakshatra)
```

**[V JHV]** S13 "Yogi sphuta" equals Su + Mo + 93°20′ for both published ayanamsa blocks to 0.01″ (E9-X YG-01,
YG-02). Worked examples **[WEB astrotalk.com; tuningmymelody.blogspot.com]** (E9-X YG-03, YG-04). The Sun and Moon are
sidereal, so the Yogī point moves by twice any ayanamsa difference (JHV: Lahiri vs TRUE_PUSHYA, 2°16′13″).

### 3.2 Duplicate Yogī

`duplicateYogi = signLord(Y.sign)`: the single lord of the sign that holds the **Yogī point**
**[WEB astrotalk.com: "the sign having this point, its lord"; PYJ `info.get_ava_saha_yoga_info_for_chart`:
`sahayogi_planet = const._house_owners_list[yh]` with `yh` the Yogī point's sign]**. Readings not adopted: §10 D-8.
Examples: Yogī point in Dhaniṣṭhā within Cp → Yogī Ma, Duplicate Sa; in Uttarāṣāḍhā within Cp → Su / Sa. The two
are the same graha only where the nakshatra lord owns the sign: Uttara Phalgunī in Le (Le 26°40′–30°, Su / Su) and
Pūrva Bhādrapada in Pi (Pi 0°–3°20′, Ju / Ju). **[IMPL]** No special flag; both fields are reported as computed.

### 3.3 Avayogī (`points.avayogi`)

| Value | Point | Nakshatra | Avayogī graha | Source |
|---|---|---|---|---|
| `plus186d40` **DEFAULT** | `A.lon = norm(Y.lon + 560 / 3)`, `A.sign = splitLongitude(A.lon).s` | `nak(A.lon)` | `nakLord(nak(A.lon))` | **[V JHV]** S14 = S13 + 186°40′ in both blocks (E9-X YG-01, YG-02); **[WEB tuningmymelody]** "222°20′ + 186°40′ = 409° = 49°" (E9-X YG-04); North Star §2.14 |
| `sixthNakshatra` | none: `A.lon = null`, `A.sign = null` | `(Y.nakshatra + 5) mod 27` (the 6th counted inclusively from the Yogī nakshatra) | `nakLord` of that | **[WEB astrotalk.com]** Rohiṇī → Āśleṣā, Mercury (E9-X YG-03) |

- **Identity of the graha.** 186°40′ is exactly 14 nakshatras (14 × 13°20′), and `14 ≡ 5 (mod 9)`, so both rules give
  the **same Avayogī graha**; they differ only in the nakshatra reported (n+14 vs n+5) and in whether a point exists.
  The only exception is float rounding when `Y.lon` lies within ~1e-13° of a nakshatra boundary, where
  `nak(A.lon)` may be `n+13` or `n+15`; the default always reports the nakshatra that contains its own `A.lon`, so the
  displayed point and nakshatra never disagree. **[IMPL]** A test (`test/points`) asserts the identity over random
  longitudes away from boundaries.
- Under `sixthNakshatra` a sign is not defined (a nakshatra can span two signs), hence `sign = null`.

---------------------------------------------------------------------------------------------------

## 4. Bīja sphuṭa and Kṣetra sphuṭa

```
beeja.lon   = norm(λSu + λVe + λJu)               // ((λSu + λVe) + λJu), then norm
kshetra.lon = norm(λMo + λMa + λJu)               // ((λMo + λMa) + λJu), then norm
sign        = splitLongitude(lon).s
```

- **[V JHV]** S8 "Beeja" and S9 "Kshetra" equal these sums for both published blocks to 0.01″ (E9-X SP-01, SP-02).
- Classical source: the progeny chapter of *Phaladīpikā* (ch. 12) per secondary sources; verse not read (UNVERIFIED).
  The fertility reading (odd sign and odd navāṃśa for bīja; even and even for kṣetra) is interpretation and is **not**
  computed; the UI may show the sphuṭa's D1 sign and its D9 sign (vargas D9 of `lon`).
- Each sum moves by three times any ayanamsa difference.

---------------------------------------------------------------------------------------------------

## 5. 64th navāṃśa and 22nd drekkāṇa ("khara"), from the Lagna and from the Moon

Definition: counting the navāṃśa (drekkāṇa) that holds λ as the 1st, the 64th navāṃśa (22nd drekkāṇa) is the one 63
navāṃśas (21 drekkāṇas) later, i.e. the one that holds `λ + 210°` (63 × 3°20′ = 21 × 10° = 210°). That point is in the
**8th sign** from λ, in the same part of the sign. **[V BPHS-G 44.38–39]**: "a benefic's Dreshkan in Randhr Bhava
(22nd Dreshkan)"; BPHS-G 44.15–21 names the lord of the 22nd drekkāṇa among the killers. **[WEB astrobix.com]**: the 64th
navāṃśa lord is "the lord of the fourth house from where Moon is positioned in a Navansh Kundali"; the 22nd drekkāṇa is
the 8th sign itself (0°–10°), the 5th from the 8th (10°–20°) or the 9th from the 8th (20°–30°), and
equivalently the lord of the 8th house of the drekkāṇa chart.

**Normative formula (pinned to Parāśarī D9 and D3, rule `points.khara.parashari`):**

```
for X in {As, Mo}:
  navamsa64.sign  = (D9(λX)  + 3) mod 12           // 63 = 5·12 + 3 navamsa steps
  drekkana22.sign = (D3P(λX) + 7) mod 12           // 21 drekkana steps: +7 signs (same part, 8th sign; s+4p shifts by 7)
  lord = signLord(sign)                             // single lord
```

- Use the `+3` / `+7` form, **never** `D9(norm(λ + 210))` / `D3P(norm(λ + 210))`: the two are equal in exact
  arithmetic, but the float addition can move a value that sits on a part boundary into the neighbouring part.
  Checked in float64: λ = `3.333333333333333` (Ar 3°20′) has D9 part 0 (Ar), so the 64th navāṃśa is Cn, while
  `norm(λ + 210) = 213.33333333333334` has part 1 and D9 Le; λ = `9.999999999999998` has D3P Ar, so the 22nd
  drekkāṇa is Sc, while `norm(λ + 210) = 220.0` gives D3P Pi. The `+3` / `+7` form keeps the result consistent with
  the D9 and D3 signs the app displays.
  **[= PYJ `get_64th_navamsa` `(h+3)%12`, `get_22nd_drekkana` `(h+7)%12`]**.
- D3 is pinned to the Parāśarī method even when the profile's `vargas.d3.method` is `jagannatha`, `parivritti` or
  `somanatha`, because BPHS-G 44.38–39 and every worked statement above use the Parāśarī drekkāṇa of the 8th sign.
- Only the Lagna and the Moon are reference points (North Star §2.10). Nothing is computed for other grahas.

---------------------------------------------------------------------------------------------------

## 6. Puṣkara navāṃśa

For each point X ∈ {As, Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke}:

```
(s, d) = splitLongitude(λX)
p      = partIndex(d, 9)                          // 0..8, the 0-based navamsa within the sign
pushkara(X) = p ∈ SET[s mod 4]
SET = { 0 (fire Ar Le Sg):  {6, 8},              // 7th and 9th navamsa: Li, Sg navamsas
        1 (earth Ta Vi Cp): {2, 4},              // 3rd and 5th: Pi, Ta
        2 (air Ge Li Aq):   {5, 7},              // 6th and 8th: Pi, Ta
        3 (water Cn Sc Pi): {0, 2} }             // 1st and 3rd: Cn, Vi
```

Degree ranges (half-open): fire [20°00′, 23°20′) and [26°40′, 30°00′); earth [6°40′, 10°00′) and [13°20′, 16°40′);
air [16°40′, 20°00′) and [23°20′, 26°40′); water [0°00′, 3°20′) and [6°40′, 10°00′).

- **[V PYJ]** `const.pushkara_navamsa = [20, 6°40′, 16°40′, 0, …]` per sign, membership
  `start ≤ d < start + 30/9` or `start + 60/9 ≤ d < start + 10`: the same two intervals per element, half-open.
  **[WEB gkayapilla.blogspot.com]** gives the same table by navāṃśa sign (Libra and Sagittarius for fire, Pisces and
  Taurus for earth and air, Cancer and Virgo for water) and the worked case "Sun exalted at 21° Aries is in a Puṣkara
  navāṃśa" (E9-X PU-01); its "26° to 30°" for the second fire range is a typo for 26°40′ (§14). North Star §2.10.
- `pushkara(X)` is computed with the **same** `partIndex` as vargas D9, so it never contradicts the D9 sign the app
  shows. Consequence at the non-representable boundaries: the float64 nearest to Cn 3°20′ (`93.33333333333333`) gives
  `d = 3.3333333333333286`, 4.9e-15° below the boundary, is in Cancer's 1st navāṃśa (D9 = Cn) and is therefore
  **Puṣkara**; PF's test text "Cn 3°20′00″ is out" holds only for the exact rational and must be tested at
  Cn 3°20′01″ (out, E9-X PU-09) or with the representable boundary Cn 10°00′00″ (out, E9-X PU-07). Representable boundaries (e.g. Ar 20°00′00″ = `20.0`) behave exactly.
- Puṣkara **bhāga** (a single degree per sign) is deferred and is not part of this flag.

---------------------------------------------------------------------------------------------------

## 7. Argalā and virodhārgalā

### 7.1 Sources

- **BPHS 31.2–9 [V BPHS-S; V BPHS-G]**: grahas in the 4th, 2nd and 11th from a bhāva or a graha cause argalā; those in
  the 10th, 12th and 3rd obstruct it; the stronger side, **or the side with more grahas**, prevails; **3 or more
  malefics in the 3rd** cause vipareeta argalā ("harmless and very favourable"), and the verse, in neither
  translation, makes an exception to the 3rd's obstruction of the 11th for those malefics (read literally, they give
  argalā and obstruct at once; the verse does not address the case; §10 D-13; this classifies the verse only, not
  Santhanam's notes); the 5th is also an argalā place, countered by the 9th; "as the
  nodes have retrograde motions, the argalās and obstructions be also counted accordingly in a reverse manner";
  "Argalas should be counted from a sign or a planet". Santhanam's notes (p. 312) first name the three primary places
  ("The 4th, 2nd and 11th house occupants cause Argala"), then their obstruction: the 10th obstructs the 4th, the 12th
  the 2nd, "while the one in 11th will impede the Argala from the 3rd". A table follows at once pairing the argalā
  places 4, 2, 11, 5 with the obstruction places 10, 12, 3, 9 (the OCR garbles the 3 as "~1"); it has no 3 → 11
  column. The sentence on the 11th is **ambiguous** and is not counted as support for any reading (§10 D-18, §14): in
  an enumeration of the 4th, 2nd and 11th it reads as a transposition of the [11, 3] pair (his table and his chart
  have the 3rd obstruct the 11th), and it can also be read as the obstruction of vipareeta argalā. His notes never
  give an obstruction place for vipareeta argalā. Their one other mention of it (p. 314, an analogy with Gochara
  vedha: "just as there is Vipareetargala (or Argala itself eliminated), there is also Vipareeta Vedha", which "will
  prove auspicious eliminating the Vedha or obstruction") names no house. Read with the definition that opens his
  p. 312 notes ("'Argala' in Sanskrit is figuratively used to denote an impediment or obstruction"), it says that
  under vipareeta an obstruction is eliminated, but not which one: the 3rd's obstruction of the 11th (§10 D-13
  reading (a)) or an obstruction of the vipareeta argalā itself (§10 D-18 reading (b)). The gloss is **ambiguous**
  and is counted for neither. Obstruction places are counted from the
  original place, not from the argalā place; worked hypothetical chart (E9-X AR-01, AR-02), where the 3rd obstructs
  the 11th. v. 10 (quarter rule) is not implemented (§13).
- **PVR §10.5–10.7 [V]**: primary argalā from the 2nd, 4th and 11th; secondary from the 5th; virodhārgalā from the 12th,
  10th, 3rd and 9th "respectively"; "If a sign contains Ketu, argalas and virodhargalas on it are counted
  anti-zodiacally" with the Virgo example (E9-X AR-04); "If there are several malefics in the 3rd house … they cause
  argala instead of virodhargala" (the only source read that states outright whether they still obstruct the 11th;
  Santhanam's p. 314 gloss fits that reading but is ambiguous, §10 D-13); with both present, more grahas decide, equal
  numbers go to strength. Worked example Mercury Ge, Jupiter Pi, Venus Ar, Saturn Vi (E9-X AR-03). **Exercise 16
  answer** (printed pp. 110–111): the grahas giving argalā from the 2nd, 4th, 5th and 11th and virodhārgalā from the
  12th, 10th, 9th and 3rd, on all 12 houses of Chart 5. Chart 5 is a figure (an image, absent from the text); its
  placements are read off the answers to Exercises 14 (graha dṛṣṭi) and 15 (rāśi dṛṣṭi), which agree: Lagna Sc; Su Ta;
  Mo Ar; Ma, Sa Sc; Me Sg; Ju Vi; Ve Cp; Ra Le; Ke Aq (a teaching chart: Mercury and Venus are beyond their elongation
  limits). The table counts Ketu's sign in reverse ("Ketu is in Aq and the counting is in reverse"), counts Rāhu's sign
  (Le) forwards, and lists two malefics in the 3rd (Ma, Sa in Sc, for Vi) as virodhārgalā (E9-X AR-09; §10 D-12, D-14).
- **JUS 1.1.5–1.1.10 [JUS-SB, UNVERIFIED primary]**: 1.1.5 the 4th, 2nd, 11th; 1.1.6 *kāmasthā tu bhūyasā pāpānām*
  (malefics in the 3rd, "more than two"); 1.1.7 the 10th, 12th, 3rd obstruct ("respectively", the argalā of the 4th,
  2nd and 11th; the gloss makes no exception for the malefics of 1.1.6, §10 D-13); 1.1.8 *na nyūnāvibalāśca* (fewer or
  weaker obstructors fail); 1.1.9 *prāgvat trikoṇe* (the trines likewise); 1.1.10 *viparītam ketoḥ* (reversed for the
  sign of Ketu; a variant reading *rāhuketvoḥ* is reported). JUS-SB calls the 3rd-house argalā of more than two
  malefics "Visesha Argala" and says it "never be obstructed" (post "Argala – The Linchpin", 2011-01-13; §10 D-18).
- **JUS 1.1.5–10 [V PSS, web reproduction]** (Sastri's paraphrase and explanation): "When more than two malefics are
  in the 3rd from the aspecting planet, there is a malefic Argala" (§10 D-12); "Malefics in the 3rd also cause malefic
  Argala" (the "also" adds the 3rd to the argalā places listed a few lines before, the 4th, 2nd, 11th and 5th),
  followed at once by the 4th, 2nd and 11th "are counteracted by planets in the 10th, the 12th and the 3rd
  respectively", with no exception for those malefics; like the BPHS verse, read literally they give argalā and
  obstruct at once, and the explanation does not address the case (§10 D-13); "The 5th is counteracted by the 9th and
  vice versa" (§10 D-16); "Count these places in the reverse manner in the case of Ketu" (§7.4, §10 D-14); and "The
  Argala caused by a malefic in the 3rd has no counteracting agency" (§10 D-18). His paraphrase says the 10th, 12th
  and 3rd "from Argala" obstruct, without saying whether that is counted from the reference or from the argalā place;
  §7.3 counts from the reference (Santhanam). His first paraphrase prints "the 10th" for the 11th (§14).
- **North Star §2.11 (project canon)**: argalā from the 2nd, 4th and 11th, the 5th secondary, "Malefics in the 3rd
  give vipareeta argala"; "Obstruction (virodha) comes from the 12th, 10th, 3rd, 9th and 11th respectively", i.e. the
  five argalā places 2, 4, 11, 5, 3 in order against 12, 10, 3, 9, 11: the 11th obstructs the vipareeta argalā of the
  3rd. It is the only source read that names an obstructor for vipareeta argalā (§10 D-18). Like the BPHS verse, PSS
  and JUS-SB, it makes no exception for the 3rd's malefics under vipareeta: read literally, they still obstruct the
  11th; it does not address the case (§10 D-13). Ketu reversal is a variant flag.

### 7.2 References and pairs

References, in this order: **houses 1..12** of the D1 whole-sign chart (`R_n = (lagnaSign + n − 1) mod 12`; house 1 is
the Lagna), then **`AL`** (`R = alSign`). A graha's argalā is the entry of the sign it occupies (PVR: argalā "on Vi and on
the planets in Vi"); no separate graha references are produced (§13).

Entries per reference, in this order (n = argalā house, m = obstruction house, both counted from R):

| # | houses `[n, m]` | rule | secondary |
|---|---|---|---|
| 1 | `[2, 12]` | `points.argala.primary` | false |
| 2 | `[4, 10]` | `points.argala.primary` | false |
| 3 | `[11, 3]` | `points.argala.primary` | false |
| 4 | `[5, 9]` | `points.argala.secondary` | true |
| 5 | `[3, 11]` | `points.argala.vipareeta` | false |

### 7.3 Givers, obstructors, vipareeta

```
cnt(R, n)  = reversed(R) ? kthRev(R, n) : kth(R, n)          // §7.4
for entries 1..4:   S_n = cnt(R, n), S_m = cnt(R, m)
  givers      = occ(S_n)
  obstructors = occ(S_m)
S_3  = cnt(R, 3)
S_11 = cnt(R, 11)
mal3 = [p in occ(S_3) if malefic(p)]                          // PLANET_IDS order
vip  = len(mal3) >= 3                                        // BPHS 31.2–9 "3 or more"; JUS 1.1.6 "more than two"
entry 3 ([11, 3]): if vip: obstructors = [p in occ(S_3) if not malefic(p)]   // PVR "argala instead of virodhargala"; D-13
entry 5 ([3, 11]): signs = [S_3, S_11]; givers = vip ? mal3 : []; obstructors = occ(S_11)   // North Star §2.11 only; D-18
```

- Every graha Su..Ke counts as one; Rahu and Ketu count (Santhanam's chart counts Rahu with the Moon as obstructors in
  the 3rd, E9-X AR-01). The Lagna, upagrahas, special lagnas and the outer planets never count.
- `malefic(p)` **[IMPL, defined here for N-version independence]**: Su, Ma, Sa, Ra, Ke → true; Ju, Ve → false;
  Mo → true iff not waxing, waxing ⇔ `norm(λMo − λSu) < 180` (strength §B0.3, 180 exactly = waning); Me → the
  rule of **functional §1.3** (the canonical restatement of strength §B0.3) under `strength.common.mercuryRule` (DEFAULT
  `majority`), `mercuryTieRule` (DEFAULT `nearest`) and `nodesCountForMercury` (DEFAULT true), with its equidistant
  fallback (benefic). The `nearest` distance is functional §1.3 step 4's normative `d(g) = abs(λg − λMe)` (one
  subtraction, compared exactly), which strength §B0.3 has also used since E7b fix round 1 (strength change F4;
  functional §1.2), and **not** the `|signedDiff(λ, λMe)|` form of B0.3's earlier wording: `norm(d + 180) − 180`
  rounds at the magnitude of 180 and can merge two distances one ulp apart into a false equidistant tie, turning
  Mercury benefic and removing a vipareeta argalā (§15 R2). This equals `planetNatures()` of
  `natures.ts` plus "nodes malefic"; once E10a's `ChartResult.natures` ships it must report the same values (Request).
- Under vipareeta the 3rd's malefics give argalā **instead of** obstructing the 11th (entry 3) **[PVR §10.6: "they
  cause argala instead of virodhargala"; DISPUTED, §10 D-13]**. The choice is stated outright only by PVR §10.6.
  Santhanam's p. 314 gloss of vipareeta as an obstruction eliminated fits it, but fits §10 D-18 reading (b) equally
  and is not counted (§7.1). The choice departs from the literal reading of every other source read that names
  vipareeta argalā: North Star §2.11, the BPHS verse in both translations, PSS and JUS-SB each name the 3rd as the
  11th's obstruction place and the 3rd's malefics as givers, with no vipareeta exception, so read literally the
  malefics do both at once. None of them addresses the case.
- Non-malefic occupants of the 3rd keep obstructing the 11th under vipareeta **[IMPL, text-anchored: the sources say
  the malefics cause argalā; they are silent on benefics there]**.
- The vipareeta argalā from the 3rd is obstructed by **every graha in the 11th**, malefic or benefic, as every other
  obstruction place is **[North Star §2.11 alone: "the 12th, 10th, 3rd, 9th and 11th respectively"]**. The two rules
  are not a mutual pair: under vipareeta the 11th's grahas obstruct the 3rd's argalā (entry 5, D-18, North Star),
  while the 3rd's malefics no longer obstruct the 11th's (entry 3, D-13, PVR). No external source read states the
  11th's obstruction of vipareeta argalā unambiguously: Santhanam's sentence "the one in 11th will impede the Argala
  from the 3rd" is ambiguous (§7.1) and is not counted. Two Jaimini commentators say this argalā is not obstructed:
  JUS-SB ("never be obstructed") and PSS ("has no counteracting agency"). The choice is **DISPUTED** and is an owner question (§10 D-18).
  As in every entry, the 11th's grahas are listed even when there is no vipareeta (outcome `none`, §7.5).
- Obstruction houses are counted from R, never from the argalā house (BPHS-S note: "This is not logical").

### 7.4 Node reversal (`points.argala.ketuReversal`, `points.argala.rahuReversal`)

`reversed(R)` decides whether every count at reference R (argalā, obstruction, the vipareeta 3rd and its obstructing
11th) is anti-zodiacal:

```
reversed(R) = ketuReversal and ( Ke ∈ occ(R) or (rahuReversal and Ra ∈ occ(R)) )
reversedBy(R) = 'Ke' if reversed(R) and Ke ∈ occ(R); 'Ra' if reversed(R) and Ra ∈ occ(R); else null
```

(Rahu and Ketu are always 180° apart, so a sign never holds both.)

| `ketuReversal` / `rahuReversal` | `reversed(R)` | rule id | Source |
|---|---|---|---|
| `false` / any **DEFAULT** | false for every R | none | plan PF E9 item 7 and North Star §2.11 (Ketu reversal is a *variant* flag); PYJ `house.get_argala` applies no reversal |
| `true` / `false` | R contains Ketu | `points.argala.reversal.ketu` | **[V PVR §10.6 NOTE]**, JUS 1.1.10 *viparītam ketoḥ* as read by PVR, JUS-SB ("for the sign occupied by Ketu") and PSS ("in the case of Ketu"; his Devanāgarī has *ketoḥ*) |
| `true` / `true` | R contains Rahu or Ketu | `points.argala.reversal.nodes` | **[V BPHS-S 31.2–9]** "As the nodes have retrograde motions … counted … in a reverse manner"; **[V BPHS-G]** names them: "As Rahu and Ketu have retrograde motions"; Santhanam's example counts the argalā **on Rahu** in reverse (E9-X AR-02); JUS-SB reports the reading *rāhuketvoḥ* |

- Reversed count: `kthRev(R, n) = (R − (n − 1)) mod 12`, i.e. the reversed n-th sign is the zodiacal (14 − n)-th.
  At a reversed reference the argalā signs (reversed 2nd, 4th, 11th, 5th) are the zodiacal 12th, 10th, 3rd, 9th; the
  obstruction signs (reversed 12th, 10th, 3rd, 9th) are the zodiacal 2nd, 4th, 11th, 5th; the vipareeta 3rd and its
  obstructing 11th are the zodiacal 11th and 3rd (JUS-SB: "for the signs occupied by Ketu 10th, 12th and 3rd are the
  Argala signs").
- Applying the reversal to the whole sign (so a graha conjunct the node is also counted in reverse) is **[IMPL]**:
  PVR states it for the sign ("on Vi and on the planets in Vi"); Santhanam's note speaks only of Rahu itself.
- The output records `reversed` and `reversedBy` (`'Ke'`, `'Ra'` or null) per reference.
- Not implemented (§13): reversing a **giver** node's own house (a node in the 12th giving argalā).

### 7.5 Outcome

```
g = len(givers), o = len(obstructors)
outcome = 'none'        if g == 0
        = 'argala'      if g > 0 and (o == 0 or g > o)
        = 'tie'         if g > 0 and g == o
        = 'obstructed'  if g > 0 and o > g
counts = { givers: g, obstructors: o }
```

- More grahas prevail **[V BPHS 31.2–9; PVR §10.7; JUS 1.1.8]**. Equal numbers go to strength in every source; strength
  is not compared (`points.argala.tieBreak = 'none'`, the only value) and the tie is reported as `tie`. The UI must say
  "tie (strength not compared)".
- `none` is reported even when obstructors exist (nothing to obstruct).

---------------------------------------------------------------------------------------------------

## 8. Output contract

`ChartResult.points` (`PointsResult`) and `ChartResult.argala` (`ArgalaResult`), always computed (no sunrise, no
polar limitation). E9 revises `src/shared/types/points.ts` to this shape in step 2:

```
PointsResult {
  indu:        { sign, lon, ruleId: 'points.indu.kala', degreeRule: 'points.indu.moonDegree',
                 derivation: { ninthFromLagna: {sign, lord, kala}, ninthFromMoon: {sign, lord, kala}, k, r } }
  bhriguBindu: { sign, lon, ruleId: 'points.bhriguBindu.forwardArc', arc, nodeType: 'mean' | 'true' }
  yogi:        { sign, lon, nakshatra, yogiPlanet, duplicateYogi, ruleId: 'points.yogi.plus93d20' }
  avayogi:     { sign | null, lon | null, nakshatra, avayogiPlanet, ruleId: 'points.avayogi.<value>' }
  beeja:       { sign, lon, ruleId: 'points.sphuta.beeja' }
  kshetra:     { sign, lon, ruleId: 'points.sphuta.kshetra' }
  khara:       { ruleId: 'points.khara.parashari', As: { navamsa64: {sign, lord}, drekkana22: {sign, lord} }, Mo: { … } }
  pushkara:    Record<PointId, boolean>      // all ten keys As, Su..Ke (rule points.pushkara.navamsa)
}
ArgalaResult {
  reversal: 'none' | 'ketu' | 'nodes'          // effective mode from the two settings (§7.4)
  byReference: { reference: 1..12 | 'AL', sign, reversed, reversedBy: 'Ke' | 'Ra' | null,
                 entries: { houses: [n, m], signs: [S_n, S_m], givers, obstructors,
                            counts: {givers, obstructors}, rule, outcome, secondary }[] }[]   // 13 references × 5 entries
}
```

**Lagna dependence (for E15 unknown-time marking).** Depends on the Lagna: `indu` (via the 9th lord from the Lagna;
the sign result can still be the same for every candidate Lagna — E15 decides), `khara.As`, `pushkara.As`, every
`argala` house reference (the sign of house n) and the `AL` reference. Lagna-independent: `bhriguBindu`, `yogi`,
`avayogi`, `beeja`, `kshetra`, `khara.Mo`, `pushkara` of the nine grahas, and the argalā entries *as a function of the
reference sign*.
- Under an unknown birth time the puṣkara flags have keys of their own (unknown-time UT-7.2): `points.pushkara.As`
  is always flagged; `points.pushkara.<P>` of a graha is flagged only when a cell walk over the `partIndex(d, 9)`
  partition on P's arc meets both a Puṣkara and a non-Puṣkara navāṃśa. The record key `points` stays always flagged
  for the other points. Changed 2026-12-09 (Wave 2A close, ruling W8; U3 request): only `points` existed, so every
  graha's flag read as varying. Chennai 1980-03-16 flags the Moon only: the Sun (Pi 1°45′–2°45′, 1st navāṃśa) and
  Saturn (Le 29°51′–29°56′, 9th) are Puṣkara all day, and Venus (Ar 16°25′–17°31′) moves from the 5th navāṃśa to the
  6th, neither of them Puṣkara.

**Warnings.** None (`PointsWarningCode` stays `never`). Mercury's tie-break note is E10a's `NATURE_TIE_BREAK`.

---------------------------------------------------------------------------------------------------

## 9. Cross-check section `points-ext`

Emitted by `src/engine/dumpExt/points.ts` `pointsExtDump` and `oracle/py/points.py` `points_ext`, from the case's
chart under `dump_settings.calc`. Keys in this order; planet lists in `PLANET_IDS` order; signs and nakshatras 0-based.

```
"points-ext": {
  "indu":        {"sign", "lon", "k", "r", "ninthFromLagna": {"sign","lord","kala"}, "ninthFromMoon": {"sign","lord","kala"}},
  "bhriguBindu": {"sign", "lon", "arc"},
  "yogi":        {"sign", "lon", "nakshatra", "planet", "duplicate"},
  "avayogi":     {"sign"|null, "lon"|null, "nakshatra", "planet"},
  "beeja":       {"sign", "lon"},
  "kshetra":     {"sign", "lon"},
  "khara":       {"As": {"navamsa64": {"sign","lord"}, "drekkana22": {"sign","lord"}}, "Mo": {…}},
  "pushkara":    {"As": bool, "Su": bool, …, "Ke": bool},
  "argala":      [ {"reference": 1..12 | "AL", "sign", "reversed", "reversedBy": "Ke"|"Ra"|null, "entries":
                     [ {"houses": [n, m], "signs": [a, b], "givers": [...], "obstructors": [...],
                        "rule", "outcome"} ×5 ]} ×13 ]
}
```

- Tolerances: floats 1e-9° (the generic recursive comparison); every int, string, bool and list exactly.
- Variant sweep `oracle/variants/points.json`: `{"sections": ["points-ext"], "patches": [{"points": {"avayogi":
  "sixthNakshatra"}}, {"points": {"argala": {"ketuReversal": true}}}, {"points": {"argala": {"ketuReversal": true,
  "rahuReversal": true}}}, {"points": {"argala": {"rahuReversal": true}}}, {"core": {"nodes": {"type": "true"}}},
  {"strength": {"common": {"mercuryRule": "anyMalefic"}}}, {"strength": {"common": {"mercuryTieRule": "benefic"}}},
  {"strength": {"common": {"mercuryTieRule": "malefic"}}}, {"strength": {"common": {"nodesCountForMercury":
  false}}}]}` (the 4th patch checks that both sides ignore `rahuReversal` without `ketuReversal`; the last four cover
  every `strength.common` leaf `malefic(p)` reads, §0.4, §7.3), 0 mismatches over 100 cases × each patch.
  `oracle/py/points.py` declares exactly these leaves in `VARIANTS`.

---------------------------------------------------------------------------------------------------

## 10. Readings where sources disagree (choice made, and why)

| # | Topic | Readings | Choice | Why |
|---|---|---|---|---|
| D-1 | Indu Lagna source | UK ch. IV p. 97 (read); *Phaladīpikā* (often claimed, not found); "Moon Yoga in BPHS" (astrobix; not in BPHS-G) | cite UK; others UNVERIFIED | only UK was read |
| D-2 | Indu count | inclusive (UK Chart 81, JHV, PYJ, panchangbodh, astrobix) vs a literal "count forward r signs" (vaya.so step 5, contradicted by its own example) | inclusive | two independent primary-quality vectors discriminate (§1.1) |
| D-3 | Indu remainder 0 | 12 (panchangbodh, astrobix, PYJ) vs unstated (UK) | 12 | no source says otherwise; "remainder 0" cannot mean "the Moon's own sign" under an inclusive count of 0 |
| D-4 | Indu degree | none (classical) vs the Moon's degree (JHora) | report sign and, labelled, the Moon's degree | the sign is the rule; the degree lets JHora users compare and place IL in vargas |
| D-5 | Bhṛgu Bindu arc | forward arc Ra→Mo (JHora, PYJ) vs nearer midpoint (dekhopanchang; noted on jagannathhora.com) | forward arc, no setting | the JHora vector BB-05 discriminates; plan PF E9 item 2 |
| D-6 | Bhṛgu Bindu node | mean vs true | the chart's `core.nodes.type` | one node per chart; JHV has both (BB-03, BB-04) |
| D-7 | Avayogī | Yogī + 186°40′ (JHV, tuningmymelody, North Star) vs 6th nakshatra from the Yogī nakshatra (astrotalk; tuningmymelody's "6 planets from Saturn") | DEFAULT `plus186d40`, variant `sixthNakshatra` | the graha is provably the same (§3.3); the default also yields a point JHora shows |
| D-8 | Duplicate Yogī | lord of the Yogī **point's** sign (astrotalk, PYJ) vs lord of the sign the Yogī **graha** occupies (tuningmymelody post; a reader's comment there disagrees) vs "a Yogī graha that also holds another role" (dekhopanchang) | the point's sign lord | JHora/PYJ and the plan agree; the others are single secondary pages |
| D-9 | Sc/Aq lord | single (Ma/Sa) vs co-lords (Ke/Ra) | single | PYJ; North Star "single lordship" for Indu; no source asks for co-lords here |
| D-10 | 22nd drekkāṇa method | Parāśarī D3 of the 8th sign (BPHS-G 44.38–39, astrobix, PYJ) vs the profile's D3 method | Parāśarī, pinned | the rule is defined on the Parāśarī drekkāṇa; a profile D3 choice must not change a longevity marker silently |
| D-11 | Puṣkara table | identical in PYJ, gkayapilla (one typo), North Star | the table of §6 | no disagreement in substance |
| D-12 | Vipareeta threshold | "3 or more" (BPHS-S, BPHS-G), "more than two" (JUS-SB on *bhūyasā*; PSS "When more than two malefics are in the 3rd"), "several" (PVR §10.6; his Exercise 16 answer lists **two** malefics in the 3rd, Mars and Saturn in Sc for Vi, as virodhārgalā, E9-X AR-09); North Star §2.11 "Malefics in the 3rd give vipareeta argala" and plan PF E9 item 7 "vipareeta from malefics in the 3rd" state no number | 3 | the two BPHS translations state the number and both Jaimini commentators (JUS-SB, PSS) agree; PVR's own worked table treats two malefics as obstructors, so his "several" does not include two there; North Star and the plan name the rule without a threshold, so they do not contradict it. Reading their plural as "any malefic in the 3rd" (1 or more) is not taken: no source states that number, and it would make every lone malefic in the 3rd a giver |
| D-13 | Vipareeta and the 11th: do the 3rd's malefics still obstruct the 11th's argalā? | (a) no, they give argalā instead: stated outright only by PVR §10.6 ("they cause argala instead of virodhargala"); (b) yes, they give argalā and obstruct at once. Stated outright only by argalā notes hosted on Scribd that the round-2 review reported as SJC-tradition notes ("A malefic/malefics in the 3rd not only cause obstruction of the Argala of the 11th … but they themselves cause Argala simultaneously"; only a search-engine excerpt was seen, the document was not read, UNVERIFIED). It is also the literal reading of every other source read that names vipareeta argalā, each of which names the 3rd as the 11th's obstruction place and the 3rd's malefics as givers, with no vipareeta exception, and none of which addresses the case: North Star §2.11 ("Malefics in the 3rd give vipareeta argala"; "the 12th, 10th, 3rd, 9th and 11th respectively"); the BPHS verse in both translations (the verse only; Santhanam's notes are counted below as ambiguous; BPHS-S: "obstructors of the Argala will be those in the 10th, 12th and 3rd" … "If there are 3 or more malefics in the 3rd, they will cause Vipareeta Argala"; BPHS-G the same); PSS ("Malefics in the 3rd also cause malefic Argala", where "also" adds the 3rd to the argalā places listed a few lines before, then the 11th "counteracted by planets in … the 3rd"); JUS-SB (1.1.6 "more than two malefic planets in 3rd house constitute Argala"; 1.1.7 the 10th, 12th and 3rd "respectively provide obstruction"); (c) silent: PYJ (no vipareeta); ambiguous, counted for neither: Santhanam's gloss (BPHS-S notes p. 314) "just as there is Vipareetargala (or Argala itself eliminated), there is also Vipareeta Vedha", which, read with his definition at the head of the p. 312 notes ("'Argala' in Sanskrit is figuratively used to denote an impediment or obstruction"), says an obstruction is eliminated under vipareeta but names no house: the 3rd's obstruction of the 11th ((a)) or an obstruction of the vipareeta argalā itself (D-18 (b)) (§7.1) | (a), **DISPUTED**; benefics in the 3rd still obstruct (§7.3). **Open question** for the owner, asked with D-18 | (a) is **stated outright only by PVR §10.6**, and **departs from the literal reading of North Star §2.11**, of the BPHS verse (both translations), of PSS and of JUS-SB. None of those addresses the case; the canon's own name for the rule, vipareeta ("reversed"), fits (a) but does not state it, and Santhanam's p. 314 gloss fits (a) and D-18 (b) alike, so PVR, the one source read that states the case, decides until the owner answers. Under (b), entry 3's obstructors would be every graha in the 3rd: E9-X AR-06's [11, 3] would be 1 vs 3, `obstructed` (not `argala`), and AR-08's 3 vs 3, `tie` (not `argala`). The pairing with D-18 is one-sided: the 11th obstructs the vipareeta 3rd, but the 3rd's malefics do not obstruct the 11th. History: fix round 3 listed the BPHS verse and JUS-SB as silent although their wording has the same no-exception structure as the canon's and PSS's; fix round 4 applies one criterion to every source (§15 R8); fix round 5 adds Santhanam's p. 314 gloss as ambiguous, limits BPHS-S's (b) to the verse and restates (a) as stated outright only by PVR (§15 R9) |
| D-14 | Node reversal | none (PYJ table; plan "variant flag") / Ketu's sign (PVR, JUS 1.1.10 as read by PVR, JUS-SB and PSS) / both nodes' signs (BPHS 31.2–9 in both translations, Sharma naming "Rahu and Ketu"; Santhanam's Rahu example; JUS variant reading) | all three selectable through `ketuReversal` + dependent `rahuReversal`; DEFAULT off | the plan and North Star fix Ketu reversal as a variant flag and C1 declared the boolean; **open question** for the owner: every classical source read applies *some* reversal, so Ketu reversal (PVR, the JHora author, JUS 1.1.10 in JUS-SB and PSS) is the strongest candidate for the default. PVR applies Ketu reversal in a worked table: his Exercise 16 answer counts Ketu's sign (Aq) in reverse and Rāhu's sign (Le) forwards (E9-X AR-09; neither the default nor the both-nodes state reproduces it) |
| D-15 | Ties | strength decides (BPHS, PVR, JUS 1.1.8) | `tie` reported, strength not compared | no strength rule for argalā is specified by any source; plan PF E9 item 7 |
| D-16 | 5th / 9th | 5th gives, 9th obstructs (BPHS, PVR; North Star §2.11 and plan PF E9 item 7 "5/9 (secondary)") vs both trines give and obstruct each other (JUS-SB reading of 1.1.9; PSS "The 5th is counteracted by the 9th and vice versa") | 5th gives, 9th obstructs | BPHS (two translations) and PVR, with the plan and the canon naming the one pair 5/9, against the two Jaimini commentators |
| D-17 | Santhanam's wording | his note calls the 2-vs-1 case (Sun+Mercury vs Venus) "countered", and the reversed 2-vs-1 case on Rahu "obstructed" | outcome by count (`argala`) | the verse he translates says more argalā grahas prevail; the note shows which grahas obstruct, not a verdict |
| D-18 | Obstruction of the vipareeta argalā | (a) the grahas in the 11th: North Star §2.11 alone (the argalā places 2, 4, 11, 5 and the vipareeta 3rd against "the 12th, 10th, 3rd, 9th and 11th respectively"); (b) never obstructed: two Jaimini commentators, JUS-SB on 1.1.6 ("this Argala never be obstructed") and PSS ("The Argala caused by a malefic in the 3rd has no counteracting agency"); (c) silent: the BPHS verse in both translations, PVR, PYJ (no vipareeta at all); ambiguous, counted for neither: Santhanam's note "the one in 11th will impede the Argala from the 3rd" (p. 312), which closes his enumeration of the 4th, 2nd and 11th and is followed by a table with no 3 → 11 column, so it may be a transposition of the [11, 3] pair (§7.1, §14); and his p. 314 gloss, "Vipareetargala (or Argala itself eliminated)", which may say that the vipareeta argalā cannot be obstructed ((b)) or that the 3rd's obstruction of the 11th is eliminated (D-13 (a)) (§7.1) | (a) `[3, 11]`, **DISPUTED**. **Open question** for the owner: (1) keep the canon's 11th, or follow the two commentators, as the default or as a variant? Under (b) entry 5 has no obstructors and its outcome is `argala` whenever there is vipareeta. (2) D-13: keep PVR's "instead of" (the 3rd's malefics stop obstructing the 11th; stated outright only by PVR §10.6; Santhanam's p. 314 gloss is ambiguous), or follow the literal reading of the canon, the BPHS verse in both translations, PSS and JUS-SB, none of which addresses the case (they also obstruct)? (3) **Exception to the SCOPE external-vector rule:** no external vector exists for the [3, 11] obstruction of vipareeta argalā (E9-X AR-06 and AR-08 are constructed hand applications of NS-2.11); owner acknowledgement is needed (§12) | The plan is silent (PF E9 item 7 names four pairs and vipareeta, no obstruction place for it), so the North Star canon decides (SCOPE authority order). (a) rests on North Star §2.11 alone: no external source read states it unambiguously, while two Jaimini commentators (a translator of the sūtras in 1977, a blog in 2011) state (b). History: the first draft had (b), `[3, null]`, as **[IMPL]** and listed Santhanam's sentence as a slip; fix round 1 adopted (a) from the canon, counted the sentence as support and withdrew the slip entry (§15 R3); fix round 2 corrected that record: the sentence is ambiguous, PSS added for (b), no rule change (§15 R4) |

---------------------------------------------------------------------------------------------------

## 11. Reference vectors

### 11.1 External (`test/fixtures/external/E9.json`)

| Rule | Vectors | Source |
|---|---|---|
| §1 Indu Lagna | IL-01, IL-02 (pure, JHora inputs), IL-03 (chart), IL-04 (UK Chart 81), IL-05..IL-07 (web worked examples), IL-08 (r = 0, rule statement) | JHV, UK, WEB |
| §2 Bhṛgu Bindu | BB-01, BB-02 (pure), BB-03..BB-05 (charts; mean, true, forward arc > 180°), BB-06 (web) | JHV, WEB |
| §3 Yogī / Avayogī | YG-01, YG-02 (pure), YG-03 (both Avayogī rules), YG-04 | JHV, WEB |
| §4 sphuṭas | SP-01, SP-02 (pure) | JHV |
| §5 khara | KH-01 (Moon Ta 15°20′; 22nd drekkāṇa by the page's stated rule), KH-02 (Pi Lagna, Cp navāṃśa), KH-03 (rule statement, 1st drekkāṇa) | WEB, BPHS-G |
| §6 Puṣkara | PU-01 (Sun Ar 21°), PU-02..PU-14 (published table at representable or ±1″ boundaries; PU-09 replaces PF's "Cn 3°20′00″ out") | WEB, PYJ |
| §7 argalā | AR-01 (Santhanam chart, Lagna), AR-02 (Rahu reversal, both flags), AR-03 (PVR example), AR-04 (PVR Ketu in Vi, `ketuReversal`), AR-05 (JUS 1.1.10 gloss, `ketuReversal`), AR-06 (vipareeta, 3 malefics vs 1 graha in the 11th, constructed; the obstruction by the 11th is North Star canon, D-18), AR-07 (2 malefics, no vipareeta, constructed), AR-08 (vipareeta 3 vs 3 in the 11th: tie, while the 11th's own argalā is unobstructed; constructed), AR-09 (PVR Exercise 16: givers and obstructors on all 12 houses of Chart 5 under `ketuReversal`, Ketu's Aq counted in reverse, Rāhu's Le forwards, two malefics in the 3rd obstructing; contrasts: the DEFAULT changes only Aq, both nodes only Le) | BPHS-S, PVR, JUS-SB, PSS; BPHS-G only in the D-13 counter-reading (`disputedByD13`, not asserted); North Star §2.11 (INTERNAL, the only authority for the obstruction of vipareeta by the 11th in AR-06 and AR-08) |

### 11.2 Internal (`test/points/**`, hand-derived from this spec; not external)

- Indu: an Aquarius-9th case (Lagna or Moon in Ge → Saturn, kalā 1; North Star ORC-L2) and a Scorpio-9th case
  (Lagna or Moon in Pi → Mars, kalā 6; the 9th from Cn is Pi, so an earlier draft's "in Cn" was wrong); every
  (lagnaSign, moonSign) pair gives `IL.sign ∈ 0..11` and `r ∈ 1..12`; the §1.3 guard at the float just below Ar 30°
  (IL Cn → `120 − 1e-12`) and, for IL in Pi, at a Moon just below its sign's end whose plain sum is exactly 360
  (e.g. Lagna Ar, Moon Ta 29.999999999999993 → `360 − 1e-12`).
- Invariants for random λ away from part boundaries: `navamsa64.sign == D9(norm(λ + 210))`,
  `drekkana22.sign == D3P(norm(λ + 210))`; Avayogī graha identical under both rules; `BB` lies on the forward arc
  (`norm(BB − λRa) == arc / 2` within 1e-12).
- Puṣkara boundaries at representable values (Ar 20°00′00″ in, Ar 19°59′59″ out, Cn 10°00′00″ out, Cn 3°20′01″ out,
  Ar 26°40′01″ in, Ar 29°59′59″ in) plus the documented float case Cn `93.33333333333333` → in.
- Argalā on a fixture chart under the three reversal states, and `rahuReversal = true` alone giving the default output.
- Mercury's `nearest` tie on the exact distance (§7.3): Me Ge 15° (75.0) with Su at the float just below 76
  (distance `0.9999999999999858`), Mo 80 (waxing), Ju 74 (distance 1.0) and Ra 85: 2 malefics vs 2 benefics, the Sun
  is nearer by one ulp, Mercury is malefic, and at reference Ar the 3rd (Ge) holds Su, Me, Ra: vipareeta argalā (Sa in
  the 11th, Aq, obstructs it: 3 vs 1, argalā), and only Mo and Ju obstruct the 11th. With `mercuryTieRule = benefic`
  there is no vipareeta.

---------------------------------------------------------------------------------------------------

## 12. UNVERIFIED register (must stay visible in rule info)

- UK verse number for the Indu kalā rule; any *Phaladīpikā* attribution of Indu Lagna.
- Remainder 0 → 12 in a primary text.
- Bhṛgu Bindu's primary source (Bhṛgu-nāḍī tradition).
- Yogī / Avayogī / Duplicate Yogī in a primary text (all three rules here rest on JHora/PYJ and secondary pages).
- Bīja / Kṣetra sphuṭa verse (*Phaladīpikā* ch. 12 per secondary sources).
- JUS sūtra numbers 1.1.5–1.1.10 and readings (via JUS-SB and PSS only; no critical edition read).
- The whole-sign extension of the node reversal (§7.4) and the treatment of benefics in the 3rd under vipareeta (§7.3).
- The 11th as the obstruction place of vipareeta argalā (§7.3): North Star canon only; JUS-SB and PSS say it is not
  obstructed; Santhanam's note is ambiguous; no verse read states either (DISPUTED, owner question, §10 D-18).
- **No external vector** exists for the [3, 11] obstruction of vipareeta argalā: E9-X AR-06 and AR-08 are constructed
  hand applications of NS-2.11. Owner acknowledgement is needed as an exception to the SCOPE rule of one external
  vector per changed rule (the rule changed from `[3, null]` to `[3, 11]` in fix round 1, §15 R3; §10 D-18).
- Whether the 3rd's malefics stop obstructing the 11th under vipareeta (§7.3): only PVR §10.6 says outright that they
  act "instead of" obstructing (the reading taken); the literal reading of North Star §2.11, of the BPHS verse in both
  translations, of PSS's list and of JUS-SB's 1.1.6–1.1.7 has them also obstruct (none of these addresses the case),
  and Scribd-hosted notes seen only as a search excerpt say so outright. Santhanam's p. 314 gloss ("Vipareetargala (or
  Argala itself eliminated)", with argala defined on p. 312 as an obstruction) fits the reading taken and D-18 (b)
  alike and is counted for neither (DISPUTED, owner question, §10 D-13).
- PSS as printed: read only in a web reproduction of the December 1977 article, not in the magazine itself.
- The Indu Lagna degree (Moon's degree; JHora convention, §1.3).

---------------------------------------------------------------------------------------------------

## 13. Not implemented (named, so the UI never claims them)

- BPHS 31.10 "quarter" refinement [V BPHS-S, BPHS-G]: an argalā from the 1st quarter of a sign is countered only by an
  obstructor in the 4th quarter of the obstruction sign, the 2nd quarter only by the 3rd.
- Reversing a **giver** node's own house (a node in the 12th giving argalā).
- Argalā on individual grahas as references (the sign entry applies, §7.2), and argalā in vargas.
- Strength comparison for ties.
- Puṣkara bhāga and Mṛtyu bhāga (deferred, plan-final §10).

---------------------------------------------------------------------------------------------------

## 14. Errata found in sources (do not encode)

- gkayapilla.blogspot.com Puṣkara table: second fire range printed "26° to 30°"; the navāṃśa is 26°40′–30°.
- astrobix.com Indu example: "Moon in the 7th house" with a Libra Lagna and the Moon in Cancer (Cancer is the 10th);
  the arithmetic (8 + 10 = 18 → 6 → Sg) is right.
- PYJ `const.py` comment "virodhargala_houses = [12,10,9,3] # respectively to argala houses [2,4,11,5]": the lists pair
  2↔12, 4↔10, 5↔9, 11↔3.
- tuningmymelody.blogspot.com labels its Avayogī result (49°) "Yogi Degree".
- BPHS-S notes, p. 312 (**ambiguous**, not an established slip): "while the one in 11th will impede the Argala from
  the 3rd" closes his enumeration of the three primary places (4th, 2nd, 11th) and is followed at once by a table
  pairing 4, 2, 11, 5 with 10, 12, 3, 9, with no 3 → 11 column; his chart has the 3rd obstruct the 11th. It may be a
  transposition of the [11, 3] pair or a statement of the obstruction of vipareeta argalā; no rule is taken from it
  (§7.1, §10 D-18). Fix round 1 withdrew this entry as "not a slip"; fix round 2 restores it as ambiguous (§15 R4).
- PSS first paraphrase: "The places or planets in the 4th, the 2nd, the 10th from the aspecting body cause Argala";
  his own explanation a few lines later ("Planets in the 4th, the 2nd, the 11th and the 5th") and JUS-SB's 1.1.5
  give the 11th.

---------------------------------------------------------------------------------------------------

## 15. Reconciliation log (E9 step 3, 2026-12-07)

The 500-case cross-check (`gen_cases.py 500 --seed 4242`) and the §9 variant sweep (100 cases × 6 patches) had
0 `points-ext` mismatches before and after this step. A boundary-heavy differential run (38 000 synthetic charts: every
body on a navāṃśa, nakṣatra, drekkāṇa or sign boundary or its float neighbour, clustered signs, Yogī and sphuṭa sums on
boundaries, Moon at 180° from the Sun or on Rahu, Mercury ties one ulp apart, Moon just below a sign end; all reversal
and Mercury settings) compared the TS functions with the oracle's bit for bit and found two oracle-side departures
from this spec, both below the cross-check's reach:

- **R1. §1.3 guard missing in the oracle.** The guard was added to §1.3 during TS step 2; the oracle (written in
  parallel) reported `30·sign + dMo` unguarded, e.g. 300.0 for IL Cp (sign 9) and 360.0 for IL Pi: a longitude in the
  next sign, or outside `[0, 360)`. The difference is 1e-12°, so the 1e-9 tolerance hides it (as §1.3 says). Resolved:
  the oracle applies the guard; §11.2 now names both the Cn and the Pi cases, tested on both sides.
- **R2. Mercury's `nearest` distance.** §7.3 pointed to strength §B0.3, whose wording is `|signedDiff(λ, λMe)|`; the
  oracle used `strength.natures` (that wording), the engine `natures.ts` (functional §1.3 step 4, `abs(λg − λMe)`,
  which functional §1.2 makes normative and superseding). On distances one ulp apart the signedDiff form reports a
  false equidistant tie (benefic) where the exact one finds the nearer graha: 479 of the 38 000 charts disagreed on
  Mercury's nature, and on 4 000 constructed charts where that decides a vipareeta (Ra and a malefic sharing Mercury's
  sign) 149 disagreed in `points-ext` argalā entries. Resolved in favour of functional §1.3: §7.3 now states the
  distance; the oracle takes Mercury from `functional.chart_natures` (the functional §1.3 oracle); a hand-derived
  case is in §11.2 and in both test suites. After both fixes: 0 differences on all 42 000 synthetic charts.

### Fix round 1 (2026-12-07)

- **R3. Obstruction of vipareeta argalā.** Entry 5 was `[3, null]` (never obstructed), justified by "no source names an
  obstructor". That contradicted the canon: North Star §2.11 pairs the vipareeta 3rd with the 11th. (This round also
  cited Santhanam's note "the one in 11th will impede the Argala from the 3rd" as support; R4 corrects that: the
  sentence is ambiguous.) Entry 5 is now `[3, 11]` with obstructors `occ(cnt(R, 11))` on both
  sides (§7.2, §7.3, §7.4, §8, §9); D-18 records the three readings (JUS-SB: never obstructed) as DISPUTED with an owner
  question; D-12 adds the threshold-less "malefics in the 3rd" of North Star and the plan; the §14 "erratum" is
  withdrawn; new vector E9-X AR-08 (3 vs 3: tie); AR-06 and AR-07 updated. Effect on the 500-case set (seed 4242): of
  148 vipareeta entries, 50 (in 45 charts) now list 11th-house obstructors; no outcome changes there, which needs 3 or
  more grahas in the 11th. Re-run after the change: the 38 000 + 4 000 synthetic charts of R1/R2 (0 differences; 129
  vipareeta ties, 78 obstructed, 86 at reversed references), the 500-case cross-check (0 `points-ext` mismatches) and
  the §9 sweep, now 9 patches × 100 cases (0 mismatches).
- **Sweep coverage.** `strength.common.mercuryTieRule` (benefic, malefic) and `nodesCountForMercury` (false) joined the
  §9 sweep and `VARIANTS`, so every `strength.common` leaf that `malefic(p)` reads is cross-checked at dump level.
- **Citations.** §0.4 and the code comments cite functional §1.3 (normative distance `abs(λg − λMe)`) for Mercury, not
  strength §B0.3, whose wording functional §1.2 supersedes.

### Fix round 2 (2026-12-07)

- **R4. The record of D-18 corrected (no rule change).** Fix round 1 overstated reading (a) and understated (b). It
  cited Santhanam's sentence "the one in 11th will impede the Argala from the 3rd" as **[V]** support and said that
  (b) rested on a single blog. In fact the sentence closes his enumeration of the 4th, 2nd and 11th, and his table
  that follows has no 3 → 11 column, so it is ambiguous (§7.1, §14 entry restored). A second Jaimini commentator states
  (b): P. S. Sastri, December 1977, "The Argala caused by a malefic in the 3rd has no counteracting agency" (new key
  PSS, §0.1). (a) rests on North Star §2.11 alone, which decides under the SCOPE authority order, so entry 5 stays
  `[3, 11]`; the owner question of D-18 now states the balance (canon against two commentators). PSS is also cited
  where it speaks to D-12 ("more than two"), D-14 (Ketu) and D-16 ("vice versa"), and its "10th" slip is in §14.
  E9-X AR-06 and AR-08 name North Star §2.11 (key NS-2.11, INTERNAL) as the authority for the [3, 11] obstructors,
  record JUS-SB and PSS under `disputedBy` and Santhanam's sentence under `ambiguous` (neither block is asserted);
  AR-07 adds PSS's threshold. The comments in `argala.ts` and `points.py` say the same. Expected values are
  unchanged. Re-run: `test/points` (100 tests), the oracle's `test_points.py` (409 vectors), the 500-case cross-check
  (seed 4242; 29 numeric `points-ext` keys, 155 000 values, 0 mismatches; string leaves compared exactly) and the §9
  sweep (9 patches × 100 cases, 0 mismatches).

### Fix round 3 (2026-12-07)

- **R5. D-13 recorded as DISPUTED (no rule change).** The "instead of" choice (under vipareeta the 3rd's malefics stop
  obstructing the 11th) is PVR §10.6's and departs from a literal reading of North Star §2.11, which names the 3rd as
  the 11th's obstruction place with no exception. D-13 now names the counter-reading (they give argalā and still
  obstruct) with its sources: PSS ("Malefics in the 3rd also cause malefic Argala", next to the 3rd counteracting the
  11th) and Scribd-hosted notes seen only as a search excerpt (UNVERIFIED). It is in §12 and in the D-18 owner
  question. §7.3 no longer calls the [11, 3] / [3, 11] rules a mirror: under vipareeta the obstruction is one-sided.
  E9-X AR-06 and AR-08 record the D-13 counter-reading under `disputedByD13` (not asserted); the test comments in
  `argala.test.ts` and `test_points.py` say "one-sided", not "mutual".
- **R6. New external vector E9-X AR-09:** PVR's Exercise 16 answer (printed pp. 110–111), givers and obstructors on all
  12 houses of Chart 5 (placements from his Exercise 14 and 15 answers), asserted under `ketuReversal` on both
  sides, with two hand-applied contrasts: the DEFAULT changes only Aq (Ketu), both nodes only Le (Rāhu). It is
  published evidence for D-12 (two malefics in the 3rd obstruct; Vi) and D-14 (PVR reverses at Ketu, not at Rāhu).
  The extracted text's gap pattern was checked cell by cell against the transcription (12 rows, 8 cells each).
- **R7. Records.** The obstruction of vipareeta argalā by the 11th has no external vector; that exception to the SCOPE
  rule now stands in §12 and D-18 as an owner question. The settings catalogue marks `rahuReversal` DISPUTED (Ketu's
  sign only against either node's sign) and both reversal rows mark the JUS readings unverified. E9-X BB-03 and BB-04
  quote one independent check (Swiss Ephemeris files, geocentric apparent, Lahiri; BB Vi 23°45′23.55″ mean node,
  Vi 24°19′50.53″ true node); fix round 1's 23°45′23.65″ / 24°19′48.33″ came from the Moshier ephemeris. The oracle's
  pair-table comment no longer describes an optional obstruction house. Re-run: `test/points` (5 files, 107 tests),
  the oracle's `test_points.py` (521 vectors; AR-01..09: 216), the 500-case cross-check (seed 4242; 0 mismatches;
  130 000 argalā string leaves identical).

### Fix round 4 (2026-12-07)

- **R8. D-13 classified by one criterion (no rule change).** Fix round 3 put North Star §2.11 and PSS under D-13 (b)
  because each names the 3rd as the 11th's obstruction place with no vipareeta exception, but listed the BPHS verse
  (both translations) and JUS-SB as silent although their wording has the same structure: BPHS-S (pp. 311–312) and
  BPHS-G (ch. 31 vv. 2–9) have the 10th, 12th and 3rd obstruct and 3 or more malefics in the 3rd cause vipareeta
  argalā; JUS-SB glosses 1.1.6 (more than two malefics in the 3rd constitute argalā) and 1.1.7 (the 10th, 12th and 3rd
  obstruct, "respectively"). That understated (b), as D-18 was understated before R4. One criterion now applies to
  every source: (a) rests on PVR §10.6 alone, the only source read in full that addresses the case; (b) is stated
  outright only by the Scribd excerpt (UNVERIFIED) and is the literal reading of the canon, BPHS (both translations),
  PSS and JUS-SB, none of which addresses the case; (c) is PYJ alone (no vipareeta). PSS's "also" is read in context
  (it adds the 3rd to the argalā places listed before it), not as "also obstruct". Updated: §7.1 (the BPHS, PVR,
  JUS-SB, PSS and North Star bullets), §7.3, D-13, the D-18 owner question (2), §11.1 and §12. E9-X AR-06 and AR-08
  `disputedByD13` now quote BPHS-S, BPHS-G and JUS-SB beside the canon and PSS, each labelled a literal reading; their
  notes, citations and `howObtained` say "PVR §10.6 alone"; the fixture's BPHS-G source names ch. 31. Expected values
  and engine output are unchanged (the only code change is a comment in `argala.ts`). New checks on both sides, each
  failing on the round-3 record: `e9-external.test.ts` (the canon's clauses verbatim in docs/NORTH-STAR.md §2.11; per
  vector, every no-exception source quoted with both its clauses, and the note's count equal to reading (b) applied by
  hand to the vector's signs; the D-13 row's (a), (b) and (c)) and `test_points.py` `test_argala_d13_record` (34
  checks, also §12). Re-run: `test/points` (5 files, 111 tests), the oracle's `test_points.py` (555 vectors), and the
  500-case cross-check (seed 4242; 29 numeric `points-ext` keys, 0 mismatches; 108 949 argalā givers, obstructors,
  outcome and rule leaves identical, 148 vipareeta entries).

### Fix round 5 (2026-12-07)

- **R9. Santhanam's p. 314 gloss recorded for D-13 (no rule change).** R8 classified BPHS-S by its verse only and did
  not weigh Santhanam's own notes. His p. 312 notes open with "'Argala' in Sanskrit is figuratively used to denote an
  impediment or obstruction"; his p. 314 gloss says "just as there is Vipareetargala (or Argala itself eliminated),
  there is also Vipareeta Vedha", which "will prove auspicious eliminating the Vedha or obstruction" (both read in the
  archive.org djvu text of BPHS-S vol. 1). Read together, under vipareeta an obstruction is eliminated, but no house is
  named: it fits D-13 (a) (the 3rd's malefics stop obstructing the 11th) and D-18 (b) (the vipareeta argalā cannot be
  obstructed) alike, so it is counted for neither. §7.1 had cited it only as naming no obstructor (D-18). Updated:
  §7.1 (the BPHS bullet, whose D-13 classification is now stated to be of the verse only, and the PVR bullet), §7.3,
  D-13 (an "ambiguous, counted for neither" entry; (a) restated as "stated outright only by PVR §10.6", since the
  gloss may support it), the D-18 row (the gloss beside the p. 312 sentence) and its owner question (2), and §12.
  E9-X AR-06 and AR-08 quote the p. 312 definition and the p. 314 gloss in their `ambiguous` blocks, and their notes,
  citations and `howObtained` say "stated outright only by PVR §10.6". Expected values and engine output are
  unchanged; the code changes are comments (`argala.ts`, `points.py`, `src/shared/types/points.ts`, whose
  `ArgalaEntry.obstructors` comment now cites D-13 for the [11, 3] rule and D-18 for the [3, 11] rule).
- **R10. Strength §B0.3 cited as it stands (no rule change).** §0.4 and §7.3 said that the normative distance
  `abs(λg − λMe)` "supersedes" B0.3's `|signedDiff|` wording. Since E7b fix round 1 (strength change F4) B0.3 itself
  uses functional §1.3 step 4's distance, so the two specs agree and nothing is superseded; §0.4, §7.3 and the
  comments of `argala.ts` and `points.py` now say so (E10a fix-round report, Request to E9). R2 above keeps its
  historical wording.
- New checks on both sides, each failing on the round-4 record: `e9-external.test.ts` (the D-13 row's (a), (b), (c)
  and ambiguous entry, with Santhanam's sentences transcribed from BPHS-S; the gloss in §7.1, §7.3, D-18, §12 and the
  two fixture blocks; §0.4 and §7.3 against strength.md's B0.3 and F4) and `test_points.py` (`test_argala_d13_record`,
  now 43 checks, and the new `test_b03_record`, 4 checks).
