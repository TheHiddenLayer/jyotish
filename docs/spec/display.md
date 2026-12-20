# Spec: Traditional Display + UX

Status: research spec (authoritative for `src/shared/constants.ts` name tables, `src/shared/format.ts`, and all of `src/renderer/`).
Scope: how computed values are **presented**. This spec computes nothing astrological. Every astrological value it shows
(sign, house, nakshatra, pada, dignity, retrograde, combustion, aspects, karakas, dasha dates, panchanga, ashtakavarga)
comes from `ChartResult` produced by the engine under its own specs. The display MUST NOT re-derive any of them with
its own arithmetic, with one exception: the formatting of an angle into sign/degree/minute/second (Section 4), which is
specified here and has to match Swiss Ephemeris `swe_split_deg` exactly.

Normative words: MUST, SHOULD, MAY. "UNVERIFIED" marks claims I could not confirm from a primary or inspectable source.
Implement them as documented defaults behind a setting, and never present them as classical rules.

---

## 0. Sources and how each was checked

| Key | Source | What was used | How checked |
|---|---|---|---|
| BPHS | Brihat Parashara Hora Shastra, English ebook with "Addition Santhanam" notes, archive.org item `ParasharaHoraSastra` (`BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`) | Ch.3 v.49-54 (exaltation/debilitation/mulatrikona), Ch.4 v.3 (sign names), Ch.8 v.1-9 (rasi drishti + square/circle drishti diagram), Ch.26 v.2-5 (graha drishti, quarter grades, special aspects), Ch.32 v.1-17 (chara karakas), Ch.36 v.38-39 note (vargottama definition), Ch.45 v.3-10 (avasthas), Ch.46 v.12-15 (Vimshottari lords/years), Ch.66 v.13-15 (rekha/bindu), Ch.72 v.1-5 (SAV in a rasi kundali, thresholds) | Downloaded the full text and read each verse (grep plus manual reading). Chapter numbers are as printed in this edition. They match Santhanam's chapter titles for Ch.26 ("Evaluation of Drishtis of Grahas") and Ch.66 to Ch.72 (Ashtakavarga), but other chapters were not cross-checked against the Santhanam print, so cite as "BPHS (this edition) Ch.x v.y". |
| SE-PRG | Swiss Ephemeris Programmer's Documentation, https://www.astro.com/swisseph/swephprg.htm §17.6.6 `swe_split_deg()` | Flags `SE_SPLIT_DEG_ZODIACAL`, `ROUND_SEC`, `KEEP_SIGN`, and truncation by default | Downloaded and read the section text |
| SE-SRC | Swiss Ephemeris C source `swephlib.c`, `swe_split_deg` (github.com/aloistr/swisseph master) | The exact arithmetic that §4 ports | Downloaded and read. Python port compared to `pyswisseph.split_deg` on 300,055 values: 0 mismatches (§4.6) |
| SS | Sūrya Siddhānta, tr. E. Burgess (1860), Ch.1 (time units: 6 prana = 1 vinadi (pala), 60 vinadi = 1 nadi (ghati), 60 nadi = 1 day) | Ghati/pala formatting | Web reproduction (swaveda.com/texts/surya-siddhanta/1/). Verse number 1.11 could not be confirmed from the OCR, so the number is UNVERIFIED and the content is verified. |
| PYJH | PyJHora 5.0.6 (PyPI wheel `pyjhora-5.0.6-py3-none-any.whl`), a Python implementation following Jagannatha Hora / PVR Narasimha Rao: `jhora/ui/chart_styles.py`, `jhora/utils.py::_convert_1d_house_data_to_2d`, `jhora/const.py`, `jhora/lang/list_values_{en,hi}.txt` | East Indian cell map and diagonals, South Indian "regular"/"irregular" maps, North Indian house order, English/Hindi abbreviations, BAV tables (totals) | Downloaded the wheel and read the source. This is a secondary source: it reflects JH conventions as re-implemented, not JH itself. |
| WIKI-K | Wikipedia "Kundali (astrology)" (cites Tripathi 2008 pp.264-267, Behari 1991 pp.115-117, Narasimha Rao 2001 p.8) | South (Aries 2nd cell of top row, clockwise; lagna by diagonal line or the word "Lagna"), East (Aries top-centre, anticlockwise), North (house 1 top diamond, counter-clockwise) | Fetched 2026-12-06 |
| BANGLA | Banglapedia "Horoscope" (en.banglapedia.org) | Bengali chart: Aries always on top, lagna moves | Fetched 2026-12-06 |
| OJ | onlinejyotish.com "Kundali chart style guide" | East (Bengali) sign-fixed with Aries top-centre. Odia described as sign-fixed with Aries **bottom**-centre (conflicts with other sources, see §5.5) | Fetched 2026-12-06 |
| JHFAN | jagannathhora.com "Settings guide" (fan site, not the author's manual) | JH chart styles "South Indian Regular / South Indian Irregular / North Indian / East Indian"; South lagna "marked with a diagonal line" | Fetched 2026-12-06. Weak source. |
| DRIK | drikpanchang.com day panchang page (New Delhi, 2026-12-07) | Panchanga block order and "upto HH:MM AM, Mon DD" end-time convention, "Panchang day runs from sunrise to sunrise" | Fetched 2026-12-06 |
| WCAG | W3C WCAG 2.2, https://www.w3.org/TR/WCAG22/ | SC 1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.6, 1.4.11, 2.1.1, 2.4.7, 2.4.11, 2.5.8, 3.1.2, 2.3.3 | Thresholds stated from the standard. Contrast formula implemented and computed (§11.4). |
| APG | W3C WAI-ARIA Authoring Practices, keyboard interface / roving tabindex, https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/ | Composite-widget keyboard model | Not re-fetched in this session: UNVERIFIED wording, standard practice |
| FONTS | The bundled woff2 faces of DESIGN.md §2.2: Inter 4.001 (latin face patched for `tnum`), Source Serif 4 4.004, Noto Sans Devanagari 2.007; all SIL OFL 1.1 (`src/renderer/src/assets/fonts/OFL.txt`) | Glyph coverage | Parsed the woff2 `cmap` tables of the shipped files and shaped the app's Devanagari with HarfBuzz (§11.5; re-measured 2026-12-09, when this row still named the `@fontsource` Noto packages, which the app does not ship) |

Research scripts (throwaway, reproducible) live in `$SCRATCH/research/display/`:
`geom.py` (North polygons, areas, centroids), `layout.py` + `layout2.py` (label layout, §7), `east.py` (East geometry),
`fmt2.py` (split_deg port and cross-check), `chart.py` (example charts via pyswisseph), `contrast.py` (WCAG ratios),
`woffcmap.py` + `devcov.py` (font coverage), `nav.py` (rejected spatial-navigation experiment, see §9.7).
§13 says which test vectors each script produced.

---

## 1. Canonical identifiers and index conventions

These MUST be used everywhere: shared types, UI state, and test vectors.

| Concept | Range | Notes |
|---|---|---|
| Sign number `s` | 1..12, Aries = 1 ... Pisces = 12 | The engine may use 0..11 internally (`sign_index`). The display converts with `s = sign_index + 1`. |
| Odd / even sign | odd: s ∈ {1,3,5,7,9,11}, even: s ∈ {2,4,6,8,10,12} | Counted from Aries = 1 (BPHS Ch.45 v.3 uses odd/even for Baladi order. Display only labels it.) |
| House number `h` | 1..12, house 1 = lagna sign (whole-sign houses for chart placement) | Relation: `s = ((L − 1) + (h − 1)) mod 12 + 1`, `h = ((s − L) mod 12 + 12) mod 12 + 1`, where L = lagna sign of *that* chart (D1 lagna for D1, D9 lagna for D9, ...). |
| Nakshatra number `n` | 1..27, Aśvinī = 1 | Abhijit = 28 is shown only in muhurta contexts. It never appears in nakshatra-pada columns. |
| Pada | 1..4 | |
| Graha code | `Su Mo Ma Me Ju Ve Sa Ra Ke` | Canonical order for tables. Lagna code `As`. |
| Longitude | sidereal degrees in [0, 360) | Normalisation in §4.2 |

Chart placement is by **sign** in every chart style. Bhava-chalit (cusp-based) placement is out of scope for this spec.
If added later, it is a separate chart type with its own title, so that a whole-sign chart is never silently re-labelled.

---

## 2. Name tables (machine-readable; copy verbatim into `src/shared/constants.ts`)

All strings are Unicode NFC (checked by script: `unicodedata.normalize('NFC', s) == s` for every Devanagari and IAST
string in §2.1 to §2.3). Font coverage of every Devanagari codepoint used below is verified in §11.5.

### 2.1 Grahas and lagna

| code | English | IAST | Devanagari (full) | abbr `en` | abbr `hi` (default) | abbr `hi` alternative | Source of abbreviations |
|---|---|---|---|---|---|---|---|
| Su | Sun | Sūrya | सूर्य | Su | सू | — | PYJH `PLANET_SHORT_NAMES` (en, hi) |
| Mo | Moon | Candra | चन्द्र | Mo | चं | — | PYJH |
| Ma | Mars | Maṅgala | मङ्गल | Ma | मं | — | PYJH |
| Me | Mercury | Budha | बुध | Me | बु | — | PYJH |
| Ju | Jupiter | Guru (Bṛhaspati) | गुरु | Ju | गु | बृ (PYJH uses बृ) | Task brief / PYJH. Setting `display.labels.hiJupiter` |
| Ve | Venus | Śukra | शुक्र | Ve | शु | — | PYJH |
| Sa | Saturn | Śani | शनि | Sa | श | — | PYJH |
| Ra | Rāhu | Rāhu | राहु | Ra | रा | — | PYJH |
| Ke | Ketu | Ketu | केतु | Ke | के | — | PYJH |
| As | Ascendant | Lagna | लग्न | As | ल | — | Task brief. PYJH uses "L"/"Asc" in English. UNVERIFIED as a JH convention. |

Rāhu and Ketu have no English name: their English column is their IAST, so English mode writes `Rāhu` and `Ketu`
beside `Rāhu kāla` and the Daśā tree's `Rāhu`, never the ASCII `Rahu` (2026-12-09, QA cohesion; it read `Rahu`, the
IAST without its macron, a third spelling on screens that write the IAST).

Full names in BPHS (this edition) Ch.3 use Surya, Candr, Mangal, Budh, Guru, Sukr, Sani, Rahu, Ketu. The IAST above is
the standard Sanskrit form. The Devanagari abbreviations follow the rule under §2.2 (the shortest akṣara run that no
other graha's name begins with, a nasal before a stop written as the anusvāra), which reproduces PYJH's letters.

### 2.2 Signs (rāśi). Order per BPHS Ch.4 v.3 ("Mesh, Vrishabh, Mithun, Kark, Simh, Kanya, Tula, Vrischik, Dhanu, Makar, Kumbh and Meen")

| s | IAST | Devanagari | English | abbr `en` | abbr `hi` | odd/even | Unicode symbol (optional, not default) |
|---|---|---|---|---|---|---|---|
| 1 | Meṣa | मेष | Aries | Ar | मे | odd | U+2648 |
| 2 | Vṛṣabha | वृषभ | Taurus | Ta | वृष | even | U+2649 |
| 3 | Mithuna | मिथुन | Gemini | Ge | मि | odd | U+264A |
| 4 | Karka (Karkaṭa) | कर्क | Cancer | Cn | कर्क | even | U+264B |
| 5 | Siṃha | सिंह | Leo | Le | सिं | odd | U+264C |
| 6 | Kanyā | कन्या | Virgo | Vi | कन्या | even | U+264D |
| 7 | Tulā | तुला | Libra | Li | तु | odd | U+264E |
| 8 | Vṛścika | वृश्चिक | Scorpio | Sc | वृश्चि | even | U+264F |
| 9 | Dhanus (Dhanu) | धनु | Sagittarius | Sg | ध | odd | U+2650 |
| 10 | Makara | मकर | Capricorn | Cp | मक | even | U+2651 |
| 11 | Kumbha | कुम्भ | Aquarius | Aq | कुं | odd | U+2652 |
| 12 | Mīna | मीन | Pisces | Pi | मी | even | U+2653 |

The English abbreviations match PYJH `RAASI_SHORT_LIST`.

**Devanagari abbreviation rule** (signs here, grahas in §2.1). The abbreviation is the shortest run of whole akṣaras
from the start of the name that begins no other name of its table. A nasal joined to the stop after it (`म्भ`, `न्द्र`,
`ङ्ग`) is written as the anusvāra on the akṣara before it, as the kuṇḍalī's graha letters have always written it
(`चं` for चन्द्र, `मं` for मङ्गल). A sign's abbreviation is also never a graha letter of §2.1 with or without its
anusvāra: the kuṇḍalī and the graha tables print sign and graha letters side by side (a Rāśi cell beside a Lord cell),
where the anusvāra's dot alone would tell `म` from `मं`. The graha letters are the older, fixed set, so the sign
lengthens. So: मे (मे|ष), वृष and वृश्चि (both begin वृ), मि, कर्क and कन्या (both begin क), सिं (the anusvāra is the
name's own), तु, ध, मक (म is मं, Maṅgala, without its dot), कुं (कु|म्भ), मी: all twelve are PYJH's. The same rule
applied to the graha names of §2.1 gives exactly the traditional letters सू चं मं बु गु शु श रा के ल, and बृ from
बृहस्पति. A name of two akṣaras can be its own abbreviation (कर्क, कन्या).
- Changed 2026-12-09 (QA: the set mixed forms, कुं beside वृश्चि and सिं, with no stated rule): Makara is `म`, which
  the rule gives; it was PYJH's `मक`, the only one of the twelve longer than the rule needs. The other eleven are
  PYJH's and the rule's alike. `test/core/display-names-spec.test.ts` derives every abbreviation from its name.
- Changed 2026-12-09, second QA (Wave 2A close): Makara is `मक` again. `म` sat one dot from Mars `मं` in the same
  row of the planet table (Rāśi `म मकर` beside Lord `मं`); the rule gains the graha-letter clause above, which gives
  PYJH's `मक` and changes no other sign and no graha letter.
The zodiac symbols U+2648..2653 are **not** in the bundled fonts (§11.5), so they MUST NOT be used unless a
symbol font is added and passes the coverage test.

### 2.3 Nakshatras

Span columns are sidereal longitude, start inclusive and end exclusive (boundary semantics are owned by the engine spec;
the display only shows the engine's `nakshatra.index`/`pada`). Each span is exactly 13°20′. Lords follow BPHS Ch.46
v.12-14 (the sequence from Kṛttikā is Su, Mo, Ma, Ra, Ju, Sa, Me, Ke, Ve, so Aśvinī = Ke). The lord sequence was checked by
script (`fmt.py`: `lord == order[(n−1) mod 9]` for all 27).

| n | IAST | Devanagari | Simple English | lord | start | end | PYJH hi spelling (variant) |
|---|---|---|---|---|---|---|---|
| 1 | Aśvinī | अश्विनी | Ashwini | Ke | 0°00′ | 13°20′ | अश्विनि |
| 2 | Bharaṇī | भरणी | Bharani | Ve | 13°20′ | 26°40′ | = |
| 3 | Kṛttikā | कृत्तिका | Krittika | Su | 26°40′ | 40°00′ | = |
| 4 | Rohiṇī | रोहिणी | Rohini | Mo | 40°00′ | 53°20′ | = |
| 5 | Mṛgaśirā | मृगशिरा | Mrigashira | Ma | 53°20′ | 66°40′ | मृगशीर्षा |
| 6 | Ārdrā | आर्द्रा | Ardra | Ra | 66°40′ | 80°00′ | = |
| 7 | Punarvasu | पुनर्वसु | Punarvasu | Ju | 80°00′ | 93°20′ | = |
| 8 | Puṣya | पुष्य | Pushya | Sa | 93°20′ | 106°40′ | = |
| 9 | Āśleṣā | आश्लेषा | Ashlesha | Me | 106°40′ | 120°00′ | = |
| 10 | Maghā | मघा | Magha | Ke | 120°00′ | 133°20′ | = |
| 11 | Pūrvaphalgunī | पूर्वफल्गुनी | Purva Phalguni | Ve | 133°20′ | 146°40′ | पूर्व फल्गुनी |
| 12 | Uttaraphalgunī | उत्तरफल्गुनी | Uttara Phalguni | Su | 146°40′ | 160°00′ | उत्तर फल्गुनी |
| 13 | Hasta | हस्त | Hasta | Mo | 160°00′ | 173°20′ | = |
| 14 | Citrā | चित्रा | Chitra | Ma | 173°20′ | 186°40′ | = |
| 15 | Svātī | स्वाती | Swati | Ra | 186°40′ | 200°00′ | स्वाति |
| 16 | Viśākhā | विशाखा | Vishakha | Ju | 200°00′ | 213°20′ | = |
| 17 | Anurādhā | अनुराधा | Anuradha | Sa | 213°20′ | 226°40′ | = |
| 18 | Jyeṣṭhā | ज्येष्ठा | Jyeshtha | Me | 226°40′ | 240°00′ | = |
| 19 | Mūla | मूल | Mula | Ke | 240°00′ | 253°20′ | = |
| 20 | Pūrvāṣāḍhā | पूर्वाषाढा | Purva Ashadha | Ve | 253°20′ | 266°40′ | पूर्वाषाढ़ा |
| 21 | Uttarāṣāḍhā | उत्तराषाढा | Uttara Ashadha | Su | 266°40′ | 280°00′ | उत्तराषाढ़ा |
| 22 | Śravaṇa | श्रवण | Shravana | Mo | 280°00′ | 293°20′ | = |
| 23 | Dhaniṣṭhā | धनिष्ठा | Dhanishtha | Ma | 293°20′ | 306°40′ | = |
| 24 | Śatabhiṣaj | शतभिषज् | Shatabhisha | Ra | 306°40′ | 320°00′ | शतभिषा |
| 25 | Pūrvabhādrapadā | पूर्वभाद्रपदा | Purva Bhadrapada | Ju | 320°00′ | 333°20′ | पूर्वभाद्र |
| 26 | Uttarabhādrapadā | उत्तरभाद्रपदा | Uttara Bhadrapada | Sa | 333°20′ | 346°40′ | उत्तरभाद्र |
| 27 | Revatī | रेवती | Revati | Me | 346°40′ | 360°00′ | = |
| 28 | Abhijit | अभिजित् | Abhijit | — | (muhurta only; span owned by the panchanga spec) | | अभिजित |

Short English labels for cramped cells (PYJH `NAKSHATRA_SHORT_LIST`): `Asw Bha Kri Roh Mrig Ardr Puna Push Asre Magh PPha UPha Hast Chit Swat Visa Anu Jye Mool PSha USha Srav Dhan Sat PBha UBha Rev Abhi`.
Short Hindi labels (PYJH hi): `अश्वि भर कृत्त रोहि मृग आर्द्र पुनर्व पुष्य आश्ले मघा पू.फ उ.फ हस्त चित्रा स्वा विशा अनु ज्ये मूल पू.षा उ.षा श्रव धनि शत पू.भा उ.भा रेव अभि`.

Setting `display.nakshatra.nameStyle`: `iast` (default) | `devanagari` | `short`. Default is IAST, because it is
unambiguous and round-trips to Devanagari. The "Simple English" column is a search alias only: no label mode shows it.
A nakṣatra is a Sanskrit proper name, so the English label mode writes it in IAST too (names.ts `sanskritMode`); that
mode is stored as `nameStyle = 'simple'`, a settings id kept for stored settings, which writes IAST exactly as `iast`.
- Changed 2026-12-09: this listed `simple` as a fourth style showing the "Simple English" spellings (`Dhanishtha`), a
  third spelling beside IAST and Devanagari that the app never shows (QA cohesion ruling: one transliteration of a
  Sanskrit word in the whole app).

### 2.4 Panchanga names (display strings only; the index semantics belong to the panchanga spec)

Devanagari was cross-checked against PYJH `list_values_hi.txt`. Where the two differ, this table writes the spelling that
agrees letter for letter with its IAST (a nasal as the IAST writes it, a long vowel, a doubled consonant or a final
virāma in both or neither). `src/shared/constants/labels.ts` copies this table (`test/core/display-names-spec.test.ts`).
PYJH's five differing forms: मंगलवार (Maṃgalavāra), अमावस्या (Amāvasyā), आयुष्मान, ब्रह्म (Brahma), कार्तिक (Kārtika).
- Changed 2026-12-09: those five spellings were still written here after `labels.ts` had moved to the IAST-faithful
  forms, which this table now writes: मङ्गलवार, अमावास्या, आयुष्मान्, ब्रह्मा, कार्त्तिक.

**Vāra** (index 0 = Sunday): Ravivāra रविवार, Somavāra सोमवार, Maṅgalavāra मङ्गलवार, Budhavāra बुधवार, Guruvāra गुरुवार, Śukravāra शुक्रवार, Śanivāra शनिवार.

**Pakṣa**: Śukla शुक्ल (tithi 1-15), Kṛṣṇa कृष्ण (tithi 16-30).

**Tithi** (t = 1..30; name of t and t+15 is the same for t = 1..14):

| t (Śukla) | t (Kṛṣṇa) | IAST | Devanagari |
|---|---|---|---|
| 1 | 16 | Pratipadā | प्रतिपदा |
| 2 | 17 | Dvitīyā | द्वितीया |
| 3 | 18 | Tṛtīyā | तृतीया |
| 4 | 19 | Caturthī | चतुर्थी |
| 5 | 20 | Pañcamī | पञ्चमी |
| 6 | 21 | Ṣaṣṭhī | षष्ठी |
| 7 | 22 | Saptamī | सप्तमी |
| 8 | 23 | Aṣṭamī | अष्टमी |
| 9 | 24 | Navamī | नवमी |
| 10 | 25 | Daśamī | दशमी |
| 11 | 26 | Ekādaśī | एकादशी |
| 12 | 27 | Dvādaśī | द्वादशी |
| 13 | 28 | Trayodaśī | त्रयोदशी |
| 14 | 29 | Caturdaśī | चतुर्दशी |
| 15 | — | Pūrṇimā | पूर्णिमा |
| — | 30 | Amāvāsyā | अमावास्या (PYJH spells it अमावस्या, which reads Amāvasyā) |

**Yoga** (y = 1..27): 1 Viṣkambha विष्कम्भ, 2 Prīti प्रीति, 3 Āyuṣmān आयुष्मान्, 4 Saubhāgya सौभाग्य, 5 Śobhana शोभन,
6 Atigaṇḍa अतिगण्ड, 7 Sukarmā सुकर्मा, 8 Dhṛti धृति, 9 Śūla शूल, 10 Gaṇḍa गण्ड, 11 Vṛddhi वृद्धि, 12 Dhruva ध्रुव,
13 Vyāghāta व्याघात, 14 Harṣaṇa हर्षण, 15 Vajra वज्र, 16 Siddhi सिद्धि, 17 Vyatīpāta व्यतीपात, 18 Varīyān वरीयान्,
19 Parigha परिघ, 20 Śiva शिव, 21 Siddha सिद्ध, 22 Sādhya साध्य, 23 Śubha शुभ, 24 Śukla शुक्ल, 25 Brahmā ब्रह्मा,
26 Indra इन्द्र, 27 Vaidhṛti वैधृति.

**Karaṇa** (k = 1..60 half-tithi slots; display name from slot):

| slot k | name IAST | Devanagari |
|---|---|---|
| 1 | Kiṃstughna | किंस्तुघ्न |
| 2..57, (k−2) mod 7 = 0 | Bava | बव |
| (k−2) mod 7 = 1 | Bālava | बालव |
| (k−2) mod 7 = 2 | Kaulava | कौलव |
| (k−2) mod 7 = 3 | Taitila | तैतिल |
| (k−2) mod 7 = 4 | Gara | गर |
| (k−2) mod 7 = 5 | Vaṇija | वणिज |
| (k−2) mod 7 = 6 | Viṣṭi (Bhadrā) | विष्टि (भद्रा) |
| 58 | Śakuni | शकुनि |
| 59 | Catuṣpada | चतुष्पद |
| 60 | Nāga | नाग |

(The slot table reproduces PYJH `KARANA_LIST`, which has 60 entries. Which slot is current is decided by the panchanga spec.)

**Lunar month** (1..12): Caitra चैत्र, Vaiśākha वैशाख, Jyeṣṭha ज्येष्ठ, Āṣāḍha आषाढ, Śrāvaṇa श्रावण, Bhādrapada भाद्रपद,
Āśvina आश्विन, Kārttika कार्त्तिक, Mārgaśīrṣa मार्गशीर्ष, Pauṣa पौष, Māgha माघ, Phālguna फाल्गुन. An adhika (intercalary) month is
prefixed with "Adhika अधिक", and the amānta/pūrṇimānta label comes from the panchanga setting.

### 2.5 Dignity, avastha, karaka, special-point labels

**Dignity** (value set comes from the engine dignity spec. Classical names from BPHS Ch.3 v.49-54 and Ch.45 v.8-10):

| key | English | IAST | Devanagari | table abbr | chart marker (§6) |
|---|---|---|---|---|---|
| exalted | Exalted | Ucca | उच्च | Ex | ▲ shape (vector) |
| moolatrikona | Moolatrikona | Mūlatrikoṇa | मूलत्रिकोण | MT | none (setting) |
| own | Own sign | Svakṣetra | स्वक्षेत्र | Own | none (setting) |
| greatFriend | Great friend | Adhimitra | अधिमित्र | GF | none |
| friend | Friend | Mitra | मित्र | Fr | none |
| neutral | Neutral | Sama | सम | Nt | none |
| enemy | Enemy | Śatru | शत्रु | En | none |
| greatEnemy | Great enemy | Adhiśatru | अधिशत्रु | GE | none |
| debilitated | Debilitated | Nīca | नीच | Db | ▼ shape (vector) |

**Avasthas** (setting `display.avastha.kind`, default `baladi`):

| kind | source | ordered values (IAST / Devanagari) |
|---|---|---|
| baladi | BPHS Ch.45 v.3 | Bāla बाल, Kumāra कुमार, Yuvā युवा, Vṛddha वृद्ध, Mṛta मृत |
| jagradadi | BPHS Ch.45 v.5 | Jāgrat जाग्रत्, Svapna स्वप्न, Suṣupti सुषुप्ति |
| deeptadi | BPHS Ch.45 v.7-10 | Dīpta दीप्त, Svastha स्वस्थ, Pramudita प्रमुदित, Śānta शान्त, Dīna दीन, Vikala विकल, Duḥkhita दुःखित, Khala खल, Kopa कोप |

Labels MUST be looked up by the engine's value key (e.g. `vikala`), never by list index: translations differ in order (this
edition lists Dipt, Swasth, Pramudit, Shanta, Din, Vikal, Duhkhit, Khal, Kop). The Dīptādi states are now defined by
jaimini-misc.md §11.3 (package E7c, setting `jaimini.avastha.deeptadiScheme`), and `computeChart` always sets
`ChartResult.avasthas.deeptadi`, so the `deeptadi` choice of `display.avastha.kind` is offered. The scheme decides the state
set (`bphs45`: the nine BPHS ch. 45 names above; `phaladeepika3`: the eleven of PD 3.18–20, jaimini-misc §11.3.5), so a
Dīptādi label is the engine's `DeeptadiState.iast` / `.devanagari`, never a lookup in this table. A graha the engine leaves
without a state (the nodes: `null`) shows none, and a result without `avasthas.deeptadi` (one built without the Dīptādi
seam) leads with Bālādi.

**Chara kārakas** (BPHS Ch.32 v.13-17; whether the scheme has 7 or 8 karakas is set by the Jaimini spec, BPHS Ch.32 v.1-2 notes both views):

| code | IAST | Devanagari |
|---|---|---|
| AK | Ātmakāraka | आत्मकारक |
| AmK | Amātyakāraka | अमात्यकारक |
| BK | Bhrātṛkāraka | भ्रातृकारक |
| MK | Mātṛkāraka | मातृकारक |
| PiK | Pitṛkāraka | पितृकारक |
| PK | Putrakāraka | पुत्रकारक |
| GK | Jñātikāraka | ज्ञातिकारक |
| DK | Dārakāraka | दारकारक |
| MK/PK | Mātṛ-Putrakāraka (one karaka for both, scheme `sevenMatruPutraSame` of jaimini-misc.md; BPHS Ch.32 v.13-17 "Some consider Matru Karak and Putr Karak, as identical") | मातृ-पुत्रकारक |

**Special points** (chart labels are drawn when the user enables them; codes are this app's convention):

| code | name | shown in chart by default | note |
|---|---|---|---|
| AL | Ārūḍha Lagna (A1) | no | `AL` and `UL` are PVR Narasimha Rao's usage: UNVERIFIED (page not checked) |
| UL | Upapada (A12, or A2 per `jaimini.arudha.upapadaHouse`) | no | The engine reports which pada is the Upapada (`arudhas.ulHouse`): A12 under `twelfth` (default), A2 under `byLagnaParity` with an even lagna. That pada is drawn as UL. |
| A2..A12 | Bhāva padas | no | Every pada except A1 (AL) and the Upapada (UL) keeps its own code, so A12 is drawn as A12 when the Upapada is A2. |
| HL | Horā Lagna | no | |
| GL | Ghaṭī Lagna | no | |
| BL | Bhāva Lagna | no | |
| Md | Māndi | no | Our abbreviation: UNVERIFIED as JH usage |
| Gk | Gulika | no | Our abbreviation: UNVERIFIED as JH usage |
| Dh, Vy, Pv, IC, UK | Dhūma, Vyatīpāta, Pariveṣa, Indracāpa, Upaketu | no | Our abbreviations |

Hindi chart abbreviations for special points are not standardised in any source I could find (UNVERIFIED). Use the
two-letter Latin code inside Devanagari charts as well, and never invent a Devanagari abbreviation that collides
with a graha (for example, गु would be ambiguous between Guru and Gulika).

---

## 3. Settings keys owned by this spec

Every key lives under `display.*` in `CalcSettings`-adjacent `DisplaySettings` (persisted separately from calculation
settings, because display settings never change computed values).

| key | values | default | why the default |
|---|---|---|---|
| `display.chartStyle` | `north` \| `south` \| `east` | `south` | PYJH `default_chart_type = SOUTH_INDIAN_REGULAR`. Sign-fixed charts also keep each sign's cell fixed across D1/D9/transit, which makes synchronised comparison easier. A first-run dialog MUST ask the user to choose. |
| `display.south.variant` | `regular` \| `mirrored` | `regular` | §5.3 |
| `display.south.lagnaMarker` | `corner-slash` \| `full-diagonal` \| `text-only` | `corner-slash` | WIKI-K, JHFAN ("diagonal line"). Corner slash keeps text unobstructed. |
| `display.fixedSign.showSignLabels` | bool | `false` | Traditional South/East charts do not write sign names (WIKI-K figures, PYJH draws optional symbols). Learners enable it. |
| `display.north.signNumberPosition` | `inner` \| `outer` | `inner` | Common printed practice: UNVERIFIED (PYJH draws its zodiac label near the outer apex, see §5.2). |
| `display.east.frame` | bool | `true` | PYJH `EAST_INDIAN_WITH_FRAME` / `NO_FRAME` |
| `display.labels.script` | `en` \| `hi` | `en` | `hi` is the stored id of the Devanagari label mode; its text is Sanskrit and is tagged `sa-Deva` (§11.2), never `hi`. |
| `display.labels.hiJupiter` | `गु` \| `बृ` | `गु` | Task brief. PYJH uses बृ. |
| `display.labels.planetStyle` | `abbr` \| `full` | `abbr` | |
| `display.labels.chartDegrees` | `none` \| `deg` \| `dm` \| `dms` | `none` | Traditional charts list grahas without degrees (degrees go in the table). §7 vectors show `deg` and `dms` still fit. |
| `display.labels.order` | `longitude` \| `canonical` | `longitude` | Lagna always first, then by within-sign longitude. Ties are broken by canonical order. |
| `display.markers.retrograde` | bool | `true` | |
| `display.markers.combust` | bool | `true` | |
| `display.markers.exaltDebil` | bool | `true` | |
| `display.markers.vargottama` | bool | `true` | |
| `display.markers.ownMt` | bool | `false` | Less common in charts |
| `display.markers.nodesDignity` | bool | `false` | Rahu/Ketu dignity is disputed. The engine spec owns that variant. |
| `display.markers.nodesRetro` | bool | `false` | Mean nodes are always retrograde, so the marker carries no information (§6.1). With true nodes, the engine flag is shown whatever this setting says. |
| `display.format.longitude` | `sign-dms` \| `jh` \| `absolute-dms` \| `decimal` | `sign-dms` | §4 |
| `display.format.angleRounding` | `truncate` \| `round-sec-keep-sign` | `truncate` | SE default (no rounding). Never shows a value in the wrong sign (§4.1). |
| `display.format.secondsDecimals` | 0 \| 1 \| 2 | 0 | |
| `display.format.clock` | `24h` \| `12h` | `24h` | |
| `display.format.pastMidnight` | `next-day-date` \| `extended-24h` | `next-day-date` | DRIK shows "upto 04:12 AM, Dec 08". `extended-24h` (28:12) is a traditional panchanga convention: UNVERIFIED. |
| `display.format.date` | `iso` \| `dmy` \| `mdy` | `iso` | Unambiguous |
| `display.format.timeZone` | `chart` \| `system` | `chart` | Birth-place local time is what panchangas print |
| `display.format.numerals` | `latin` \| `devanagari` | `latin` | |
| `display.format.durationYear` | (read from dasha settings) | — | §8.2 |
| `display.theme` | `system` \| `parchment-light` \| `parchment-dark` \| `hc-light` \| `hc-dark` | `system` (maps to the parchment-light or parchment-dark palette) | §11 |
| `display.aspects.mode` | `off` \| `hover` \| `always` | `hover` | |
| `display.aspects.kind` | `graha` \| `rasi` | `graha` | BPHS Ch.26 (graha) vs Ch.8 (rasi) |
| `display.aspects.grades` | `full-only` \| `all` | `full-only` | BPHS Ch.26 v.2-5: full aspects are the 7th for all grahas plus the special aspects |
| `display.sync.selection` | bool | `true` | |
| `display.sync.houseMapping` | `own-lagna` \| `same-sign` | `own-lagna` | §9.3 |
| `display.transit.overlay` | bool | `false` | |
| `display.wheel.orientation` | `aries-top` \| `lagna-left` | `aries-top` | |
| `display.wheel.direction` | `anticlockwise` \| `clockwise` | `anticlockwise` | Zodiacal order runs anticlockwise in North and East charts (WIKI-K) |
| `display.av.pointGlyph` | `digit` \| `rekha-bindu` | `digit` | |
| `display.av.savBands` | bool | `false` | BPHS Ch.72 v.3-5 bands. Off by default because they are interpretive. |
| `display.a11y.chartArrowMode` | `sequential` \| `spatial` | `sequential` | §9.7 |
| `display.a11y.reducedMotion` | `system` \| `on` \| `off` | `system` | WCAG 2.3.3 |
| `display.avastha.kind` | `baladi` \| `jagradadi` \| `deeptadi` | `baladi` | |
| `display.nakshatra.nameStyle` | `iast` \| `devanagari` \| `short` (and the stored `simple`, §2.3) | `iast` | `simple` is the English label mode's id; it writes IAST (§2.3). |
| `display.table.showKpSubLord` | bool | `false` | Optional column. The sub-lord is computed by the dasha spec. |

---

## 4. Angle formatting (correctness-critical)

### 4.1 Rules

1. A displayed sign MUST equal the engine's sign for the same body. Nakshatra and pada are taken from the engine and
   never re-derived from the formatted string.
2. The default is **truncation**, never rounding: a body at 29°59′59.9″ Aries is shown as `29°59′59″ Ar`, never as
   `00°00′00″ Ta`. This is the Swiss Ephemeris default: `swe_split_deg` rounds only when a `ROUND_*` flag is passed
   (SE-PRG §17.6.6, "by default there is no rounding").
3. Optional rounding (`round-sec-keep-sign`) MUST use `SE_SPLIT_DEG_ROUND_SEC | SE_SPLIT_DEG_KEEP_SIGN` semantics:
   "don't round to next zodiac sign … e.g. 29.9999998 will be rounded to 29°59'59"" (SE-PRG §17.6.6). KEEP_SIGN does
   not protect nakshatra boundaries, and **neither does truncation**: no seconds-precision string can be guaranteed to
   agree with the engine's nakshatra/pada within 1″ of a boundary. Example: the double `93.33333333333333` (just below
   280/3 exactly) formats as `03°19′59″ Cn` (truncate) or `03°20′00″ Cn` (round), while the engine's multiply-first
   nakshatra formula `floor(λ·27/360)` (jaimini-misc.md §0 exactness rule) gives index 8 **Puṣya pada 1** for that
   double (`93.33333333333333·27` evaluates to exactly `2520.0`). This is why rule 1 takes nakshatra/pada from the
   engine and never from the string. Truncation is the default because it is the SE default, it never shows the next
   sign, and astro-core.md §1.4 mandates it ("Display formatting MUST truncate (floor) … never round"). The
   `round-sec-keep-sign` option is a non-default user preference only; all tables, tests and exports use truncation.
4. Prime characters: degree `°` U+00B0, minute `′` U+2032 PRIME, second `″` U+2033 DOUBLE PRIME. The ASCII `'` and `"`
   are used only in CSV/clipboard export. All three glyphs are in the Inter and Source Serif 4 latin faces (§11.5).
5. Minutes and seconds are always two digits. Degrees within sign are two digits in `sign-dms` and unpadded in `jh` style.

### 4.2 Normalisation

```
norm360(x):
  y = x mod 360            // IEEE fmod (JS: x % 360)
  if y < 0: y = y + 360
  if y >= 360 or y == 0: y = 0      // also maps −0 to +0
  return y
```

### 4.3 split (exact port of SE `swe_split_deg` for ddeg ≥ 0 with `SE_SPLIT_DEG_ZODIACAL`) — SE-SRC

```
splitZodiacal(ddeg, roundSec: bool):        // ddeg = norm360(lon)
  dadd = 0
  if roundSec:
     dadd = 0.5 / 3600.0
     if fmod(ddeg, 30) + dadd >= 30: dadd = 0          // KEEP_SIGN
  ddeg = ddeg + dadd
  sgn = trunc(ddeg / 30); if sgn == 12: sgn = 0        // sign index 0..11
  ddeg = fmod(ddeg, 30)
  deg = trunc(ddeg);           ddeg = ddeg − deg
  min = trunc(ddeg * 60);      ddeg = ddeg − min / 60.0
  sec = trunc(ddeg * 3600)
  frac = roundSec ? 0 : ddeg * 3600 − sec               // fraction of a second in [0,1)
  return {sgn, deg, min, sec, frac}
```

`trunc` is truncation toward zero, which is the same as floor here because every operand is ≥ 0. Use IEEE-754 doubles
throughout (JS `number`). Do not reorder the operations: the order above is what makes the result bit-identical to SE.

### 4.4 Output styles

| style | template | example (lon = 256.515696) |
|---|---|---|
| `sign-dms` | `DD°MM′SS″ Sa` | `16°30′56″ Sg` |
| `sign-dms` + 2 decimals | `DD°MM′SS.ss″ Sa` (ss = trunc(frac·100), 2 digits) | `16°30′56.50″ Sg` |
| `sign-dm` (chart cells) | `DD°MM′` | `16°30′` |
| `sign-deg` (chart cells) | `DD°` | `16°` |
| `jh` | `D Sa MM′ SS″` | `16 Sg 30′ 56″`. Resembles the JH table style: UNVERIFIED. |
| `absolute-dms` | `DDD°MM′SS″` from split without ZODIACAL (deg = trunc(ddeg), same steps) | `256°30′56″` |
| `decimal` | 6 decimals, truncated: `n = floor(lon·1e6); if n/1e6 > lon: n = n − 1`; print `floor(n/1e6)` "." (`n mod 1e6` zero-padded to 6 digits) | `256.515696` |

`Sa` is the sign abbreviation (§2.2) in the active script. With `labels.script = hi` the sign abbreviation is Devanagari, and
the numerals follow `display.format.numerals` (Devanagari digits U+0966..U+096F map one-to-one to 0..9).

**Citations and identifiers keep their Latin digits** (SCOPE C23). A citation names an edition's verse or a spec's
section and is copied and searched as printed, so under Devanagari numerals it stays as written (`BPHS 34.2–7`, not
`BPHS ३४.२–७`); every other figure of the same text takes the setting. One helper does this for every view, title,
spoken text and Copy as text: `citedNumerals(text, numerals)` in `src/shared/format.ts`. It keeps:
- a citation: a text's name (BPHS, BPHS-S, PD, Bṛhat Parāśara Horā Śāstra, Phaladīpikā, Sūrya Siddhānta, SS, Siddhānta
  Śiromaṇi, Sārāvalī, Bṛhat Jātaka, Bṛhat Saṃhitā, Jātaka Pārijāta, Praśna Mārga, Uttara Kālāmṛta, Laghu Parāśarī,
  Jaimini Upadeśa Sūtras, Muhūrta Cintāmaṇi, Muhurta Chintamani, Muhurtha), optionally its named parts after commas
  (`Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6`) and an edition's year (`Muhurtha (1948)
  p. 100`), then optionally a place word (ch., chapter, verse, sūtra, śloka, section, note, exercise, p., pp.), then
  its numbers; or a place word or `§` alone, then its numbers (`verse 46.23`, `vargas section 7.3`, `§15.12`,
  `note 7 to Bṛhat Saṃhitā 17`, `his Exercise 16 answer`). `note` and `exercise` may start with a capital, as a book
  prints its exercises (SCOPE C99). B. V. Raman's numbered yogas cite with `yoga` after his name, with or without his
  initials and the book's title (`Raman, yoga 252`, `B. V. Raman, yoga 1`, `B. V. Raman, Three Hundred Important
  Combinations, yoga 1`); `yoga` alone is no place word, since a pañcāṅga yoga is counted with it (`yoga 14 of 27`).
  The numbers are dotted to any depth, ranged with an en dash or a hyphen, listed with `, ` (`BPHS 26.2–5, 52–60`),
  and may be read against a verse (`PD 15.1 against 15.5`, `PD 15.1 against PD 15.5`). The words are joined by a
  space or a no-break space;
- a bare verse after a citation in the same sentence (SCOPE C99): a chapter and a verse, dotted, without a leading
  zero, ranged or not (`Muhūrta Cintāmaṇi 6.25–26: the enemy pairs of 6.26`). A sentence ends at a full stop, a
  question mark or an exclamation mark followed by a space or the end of the text, and at a ` · ` between two fields
  (`BPHS 7.18–19 · weight 2.5`: the weight takes the setting's digits). Known limit: a decimal written
  the same way after a citation in the same sentence (`BPHS 3.5 gives 1.5`) reads as a verse and keeps its Latin
  digits; a text that states a quantity after a citation puts it in its own sentence;
- an identifier: a varga's key (`D9`, `D108`) and any figure joined to a letter before it, a dotted version
  (`2.10.04`) and a tzdata release (`2025b`).

### 4.5 Reference vectors: formatting (computed by `fmt2.py`. Each row was also checked against `pyswisseph.split_deg` with the matching flags)

| input lon | norm360 | `sign-dms` (truncate) | `sign-dms` 2 dec | `sign-dm` | `round-sec-keep-sign` |
|---|---|---|---|---|---|
| 0.0 | 0.0 | 00°00′00″ Ar | 00°00′00.00″ Ar | 00°00′ Ar | 00°00′00″ Ar |
| 29.999999 | 29.999999 | 29°59′59″ Ar | 29°59′59.99″ Ar | 29°59′ Ar | 29°59′59″ Ar |
| 29.9999998 | 29.9999998 | 29°59′59″ Ar | 29°59′59.99″ Ar | 29°59′ Ar | 29°59′59″ Ar (SE doc example) |
| 30.0 | 30.0 | 00°00′00″ Ta | 00°00′00.00″ Ta | 00°00′ Ta | 00°00′00″ Ta |
| 359.9999999 | 359.9999999 | 29°59′59″ Pi | 29°59′59.99″ Pi | 29°59′ Pi | 29°59′59″ Pi |
| 360.0 | 0.0 | 00°00′00″ Ar | 00°00′00.00″ Ar | 00°00′ Ar | 00°00′00″ Ar |
| −0.5 | 359.5 | 29°30′00″ Pi | 29°30′00.00″ Pi | 29°30′ Pi | 29°30′00″ Pi |
| −360.0 | 0.0 | 00°00′00″ Ar | 00°00′00.00″ Ar | 00°00′ Ar | 00°00′00″ Ar |
| 720.25 | 0.25 | 00°15′00″ Ar | 00°15′00.00″ Ar | 00°15′ Ar | 00°15′00″ Ar |
| 123.456789 | 123.456789 | 03°27′24″ Le | 03°27′24.44″ Le | 03°27′ Le | 03°27′24″ Le |
| 15.0 | 15.0 | 15°00′00″ Ar | 15°00′00.00″ Ar | 15°00′ Ar | 15°00′00″ Ar |
| 14.999999999999998 | same | 14°59′59″ Ar | 14°59′59.99″ Ar | 14°59′ Ar | 15°00′00″ Ar |
| 93.33333333333333 (double nearest 280/3) | same | 03°19′59″ Cn | 03°19′59.99″ Cn | 03°19′ Cn | 03°20′00″ Cn |
| 13.333333333333334 (double nearest 40/3) | same | 13°20′00″ Ar | 13°20′00.00″ Ar | 13°20′ Ar | 13°20′00″ Ar |
| 0.0002777777777777778 | same | 00°00′01″ Ar | 00°00′01.00″ Ar | 00°00′ Ar | 00°00′01″ Ar |
| 0.000277 | same | 00°00′00″ Ar | 00°00′00.99″ Ar | 00°00′ Ar | 00°00′01″ Ar |
| 266.6666666667 | same | 26°40′00″ Sg | 26°40′00.00″ Sg | 26°40′ Sg | 26°40′00″ Sg |
| 256.515696 | same | 16°30′56″ Sg | 16°30′56.50″ Sg | 16°30′ Sg | 16°30′57″ Sg |
| 76.338091 | same | 16°20′17″ Ge | 16°20′17.12″ Ge | 16°20′ Ge | 16°20′17″ Ge |

`jh` style for the same inputs is the same digits rearranged. For example, 256.515696 gives `16 Sg 30′ 56″` and 0.0 gives `0 Ar 00′ 00″`.

`decimal` style vectors [comp: reviewer script `rev_display`, Python float64]. The guard `if n/1e6 > lon: n −= 1` exists because
`lon·1e6` can round **up** across an integer: without it, `29.999999999999996` (the double just below 30) gives
`trunc(29999999.999999996 → 30000000.0)` and prints `30.000000` for a body the engine places in Aries. With the guard the shown
value never exceeds `lon`. It is deliberately not the exact-rational floor (that would print `17.756071` for the double nearest
17.756072).

| lon (double) | `decimal` |
|---|---|
| 256.515696 | 256.515696 |
| 29.999999999999996 | 29.999999 (unguarded formula gives the wrong 30.000000) |
| 1.005 (double is 1.00499999999999989…) | 1.004999 |
| 304.11008 | 304.110080 |
| 0.0 | 0.000000 |

### 4.6 Required property test

In `test/` (Node, where `sweph` is available): for 100,000 seeded-random `lon ∈ [0,360)` plus every value in §4.5 plus
`k·30`, `k·30 − 1e−7`, and `k·40/3` for k = 0..12, with `x = norm360(lon)` passed to **both** sides (SE's `swe_split_deg`
handles a negative input by negating it and returning sign −1, so `k·30 − 1e−7` for k = 0 must be normalised first),
`splitZodiacal(x,false)` MUST equal `sweph.split_deg(x, SE_SPLIT_DEG_ZODIACAL)` in `sign, degree, minute, second` exactly,
with `|fraction difference| ≤ 1e−9`.
The same applies to `splitZodiacal(x,true)` against flags `ZODIACAL|ROUND_SEC|KEEP_SIGN` in the integer fields only. (The C
source sets `dsecfr = 0` when a ROUND flag is given, but pyswisseph 2.10 was observed to return the integer seconds in that
slot, e.g. `57.0` for 256.515696; bindings differ, so never compare the fraction in rounding mode.)
(Research run: Python port vs pyswisseph over 300,055 values gave 0 mismatches in both modes.)

The formatter lives in `src/shared/format.ts`, pure and with no sweph import, so that the renderer can use it. The
cross-check test imports sweph only in the test file.

---

## 5. Chart geometry (SVG, `viewBox="0 0 400 400"`, y axis down)

Common frame for all styles: the outer square is (10,10)–(390,390), side 380. The 10-unit margin keeps strokes and focus rings
inside the viewBox. All lines use `vector-effect: non-scaling-stroke`. Stroke widths are in §11.3.

### 5.1 North Indian (bhāva-fixed diamond)

Facts (WIKI-K, PYJH `NorthIndianChart._north_label_positions`): house 1 is the top-centre diamond and houses proceed
**counter-clockwise**: house 2 is the top-left triangle, 3 the left-upper triangle, 4 the left diamond, ... 7 the bottom
diamond, 10 the right diamond, 12 the top-right triangle. The number written in each house is the **sign number** in that house
(Aries = 1), so the lagna sign's number is in house 1.

Lines to draw: the frame, both diagonals (10,10)–(390,390) and (10,390)–(390,10), and the inner diamond
(200,10)–(390,200)–(200,390)–(10,200)–close. The diagonals cross the diamond at (105,105), (295,105), (295,295), (105,295).

| h | polygon (vertices) | area | centroid (aspect-line anchor) | sign-number anchor (`inner`) | label region (house polygon ∩ half-plane) |
|---|---|---|---|---|---|
| 1 | (200,10) (295,105) (200,200) (105,105) | 18050 | (200, 105) | (200, 185.333) | y ≤ 178 → (295,105) (222,178) (178,178) (105,105) (200,10) |
| 2 | (10,10) (200,10) (105,105) | 9025 | (105, 41.667) | (105, 92.333) | y ≤ 86 → (200,10) (124,86) (86,86) (10,10) |
| 3 | (10,10) (105,105) (10,200) | 9025 | (41.667, 105) | (92.333, 105) | x ≤ 86 → (86,86) (86,124) (10,200) (10,10) |
| 4 | (10,200) (105,105) (200,200) (105,295) | 18050 | (105, 200) | (185.333, 200) | x ≤ 178 → (105,105) (178,178) (178,222) (105,295) (10,200) |
| 5 | (10,200) (105,295) (10,390) | 9025 | (41.667, 295) | (92.333, 295) | x ≤ 86 → (86,276) (86,314) (10,390) (10,200) |
| 6 | (10,390) (105,295) (200,390) | 9025 | (105, 358.333) | (105, 307.667) | y ≥ 314 → (86,314) (124,314) (200,390) (10,390) |
| 7 | (200,390) (105,295) (200,200) (295,295) | 18050 | (200, 295) | (200, 214.667) | y ≥ 222 → (105,295) (178,222) (222,222) (295,295) (200,390) |
| 8 | (200,390) (295,295) (390,390) | 9025 | (295, 358.333) | (295, 307.667) | y ≥ 314 → (276,314) (314,314) (390,390) (200,390) |
| 9 | (390,390) (295,295) (390,200) | 9025 | (358.333, 295) | (307.667, 295) | x ≥ 314 → (314,314) (314,276) (390,200) (390,390) |
| 10 | (390,200) (295,295) (200,200) (295,105) | 18050 | (295, 200) | (214.667, 200) | x ≥ 222 → (295,295) (222,222) (222,178) (295,105) (390,200) |
| 11 | (390,200) (295,105) (390,10) | 9025 | (358.333, 105) | (307.667, 105) | x ≥ 314 → (314,124) (314,86) (390,10) (390,200) |
| 12 | (390,10) (295,105) (200,10) | 9025 | (295, 41.667) | (295, 92.333) | y ≤ 86 → (314,86) (276,86) (200,10) (390,10) |

Checks (by `geom.py`): the 12 areas sum to 144400 = 380², and every centroid lies inside exactly its own polygon.

Sign-number anchor: the centroid of the small "tip" triangle cut off by the label-region half-plane at the house's inner vertex
(for example, for house 1 the triangle (178,178),(222,178),(200,200)). Text: `text-anchor="middle"`, `dominant-baseline="central"`,
font size 11, token `color.signNum`. Content: the sign number s (1..12) in `display.format.numerals`.

`outer` variant (setting): the sign number sits 14 units inside the outer extreme of the house (diamonds: (200,24), (24,200),
(200,376), (376,200); triangles: outer-edge midpoint moved 12 inward, e.g. house 2 → (105,22), house 3 → (22,105)). The label
region is then the house polygon cut by the half-plane at distance 24 from that outer extreme. Only `inner` has tested vectors.
PYJH places its zodiac label near the outer apex of house 1 (`_north_zodiac_label_positions[0] = (0.475, 0.025)` of chart
size). Which position is "traditional" is UNVERIFIED, so the setting exists.

Lagna marking: house 1 *is* the lagna. The `As` label is drawn first in house 1 (it carries the degree when
`chartDegrees ≠ none`). No extra mark is drawn.

Centre: the North chart has no centre cell. A chart title (for example "D1 Rāśi") goes **outside** the square, below it (§10).

### 5.2 North Indian sign numbering vectors

`signOfHouse(h, L) = ((L−1)+(h−1)) mod 12 + 1`

| L (lagna sign) | signs in houses 1..12 |
|---|---|
| 1 | 1 2 3 4 5 6 7 8 9 10 11 12 |
| 3 | 3 4 5 6 7 8 9 10 11 12 1 2 |
| 5 | 5 6 7 8 9 10 11 12 1 2 3 4 |
| 12 | 12 1 2 3 4 5 6 7 8 9 10 11 |

`houseOfSign(s, L)`: (s=1,L=3)→11; (s=3,L=3)→1; (s=2,L=3)→12; (s=12,L=1)→12; (s=1,L=12)→2; (s=7,L=7)→1.

### 5.3 South Indian (rāśi-fixed 4×4 perimeter grid)

Facts: Aries is the 2nd cell of the top row, signs run **clockwise**, and Pisces is top-left (WIKI-K; PYJH map
`[[11,0,1,2],[10,_,_,3],[9,_,_,4],[8,7,6,5]]` with 0 = Aries). The four centre cells form one 190×190 area for the
chart title. Cell side = 95.

| s | sign | row, col | cell rect (x, y, w, h) | centre (aspect anchor) |
|---|---|---|---|---|
| 12 | Pi | 0,0 | (10, 10, 95, 95) | (57.5, 57.5) |
| 1 | Ar | 0,1 | (105, 10, 95, 95) | (152.5, 57.5) |
| 2 | Ta | 0,2 | (200, 10, 95, 95) | (247.5, 57.5) |
| 3 | Ge | 0,3 | (295, 10, 95, 95) | (342.5, 57.5) |
| 4 | Cn | 1,3 | (295, 105, 95, 95) | (342.5, 152.5) |
| 5 | Le | 2,3 | (295, 200, 95, 95) | (342.5, 247.5) |
| 6 | Vi | 3,3 | (295, 295, 95, 95) | (342.5, 342.5) |
| 7 | Li | 3,2 | (200, 295, 95, 95) | (247.5, 342.5) |
| 8 | Sc | 3,1 | (105, 295, 95, 95) | (152.5, 342.5) |
| 9 | Sg | 3,0 | (10, 295, 95, 95) | (57.5, 342.5) |
| 10 | Cp | 2,0 | (10, 200, 95, 95) | (57.5, 247.5) |
| 11 | Aq | 1,0 | (10, 105, 95, 95) | (57.5, 152.5) |
| centre | title | rows 1-2, cols 1-2 | (105, 105, 190, 190) | (200, 200) |

Lines: the frame, x = 105, 200, 295 from y=10 to 105 and from y=295 to 390; x = 105 and 295 from y=105 to 295;
y = 105, 200, 295 from x=10 to 105 and from x=295 to 390; y = 105 and 295 from x=105 to 295. (Equivalently: draw every
cell rect border, but not the internal lines of the centre block.)

`mirrored` variant (`display.south.variant`): PYJH "South Indian Irregular" map `[[2,1,0,11],[3,_,_,10],[4,_,_,9],[5,6,7,8]]`
(Aries 3rd cell of top row, Pisces top-right, signs anticlockwise). JHFAN lists "South Indian Irregular" as a JH style.
Which regions use it is UNVERIFIED.

Lagna marker (default `corner-slash`): in the lagna sign's cell (x,y), draw the line (x, y+22)–(x+22, y), stroke token
`color.accent`, width 1.5. In `full-diagonal` the line is (x, y+95)–(x+95, y) and the label layout region is unchanged
(text is drawn over it with a halo, §11.3). WIKI-K: "a diagonal line in the ascendant's box or by writing 'Lagna'". In every
variant, the `As` label is also drawn first in the cell, so the marker is never only graphical (WCAG 1.4.1).

Sign labels (when `display.fixedSign.showSignLabels`): the sign abbreviation at (x+90, y+12), `text-anchor="end"`, size 9,
`color.signNum`. The label region then becomes (x, y+14, 95, 81).

### 5.4 East Indian (Bengal; rāśi-fixed 3×3 with split corners)

Facts: Aries is the **top-centre** cell and signs proceed **anticlockwise** (WIKI-K; BANGLA "Aries always on top"; PYJH
docstring "East Indian chart is 3x3 goes anti-clockwise from top-middle"). PYJH map (0 = Aries):
`[['2/1','0','11/10'], ['3','','9'], ['4/5','6','7/8']]`. Each corner cell is split by the diagonal from the **outer frame corner**
to the **inner grid corner** (PYJH `drawLine(x, y, x+cell_w, y+cell_h)` for the top-left cell, and likewise for the others).
With a = 10 + 380/3 = 136.667 and b = 10 + 760/3 = 263.333:

| s | sign | cell | polygon | centroid (aspect anchor) | area |
|---|---|---|---|---|---|
| 1 | Ar | top-middle (whole) | (a,10) (b,10) (b,a) (a,a) | (200, 73.333) | 16044.444 |
| 2 | Ta | top-left, upper-right triangle (touches the top edge and Aries) | (10,10) (a,10) (a,a) | (94.444, 52.222) | 8022.222 |
| 3 | Ge | top-left, lower-left triangle (touches the left edge and Cancer) | (10,10) (a,a) (10,a) | (52.222, 94.444) | 8022.222 |
| 4 | Cn | middle-left (whole) | (10,a) (a,a) (a,b) (10,b) | (73.333, 200) | 16044.444 |
| 5 | Le | bottom-left, upper-left triangle | (10,b) (a,b) (10,390) | (52.222, 305.556) | 8022.222 |
| 6 | Vi | bottom-left, lower-right triangle | (a,b) (a,390) (10,390) | (94.444, 347.778) | 8022.222 |
| 7 | Li | bottom-middle (whole) | (a,b) (b,b) (b,390) (a,390) | (200, 326.667) | 16044.444 |
| 8 | Sc | bottom-right, lower-left triangle | (b,b) (b,390) (390,390) | (305.556, 347.778) | 8022.222 |
| 9 | Sg | bottom-right, upper-right triangle | (b,b) (390,b) (390,390) | (347.778, 305.556) | 8022.222 |
| 10 | Cp | middle-right (whole) | (b,a) (390,a) (390,b) (b,b) | (326.667, 200) | 16044.444 |
| 11 | Aq | top-right, lower-right triangle | (b,a) (390,a) (390,10) | (347.778, 94.444) | 8022.222 |
| 12 | Pi | top-right, upper-left triangle (touches the top edge and Aries) | (b,10) (390,10) (b,a) | (305.556, 52.222) | 8022.222 |
| — | centre | middle cell | (a,a) (b,a) (b,b) (a,b) | (200,200) | title area |

Lines: the frame (omitted if `display.east.frame = false`, following PYJH `EAST_INDIAN_NO_FRAME`), x = a and x = b (full height),
y = a and y = b (full width), and the four corner diagonals (10,10)–(a,a), (390,10)–(b,a), (10,390)–(a,b), (390,390)–(b,b).

Lagna marking: no source states it (WIKI-K and PYJH are silent, and OJ's sample shows a "Lagna" text label). Default: draw the `As`
label first in the lagna sign's region and tint that region with `color.lagnaFill`. There is no line marker. UNVERIFIED as a
traditional convention.

### 5.5 Not implemented (documented so they are not added silently)

- **Odia/Oriya**: OJ says it is sign-fixed with Aries **bottom-centre**. WIKI-K groups Odisha with the Bengal format (Aries top-centre).
  The sources conflict, so it is NOT implemented. UNVERIFIED.
- **Sri Lankan**: OJ describes a house-fixed 3×3 with divided corners. Not implemented. UNVERIFIED.
- **Kerala**: uses the South Indian grid as far as I could find. No separate style. UNVERIFIED.
- **BPHS Ch.8 v.6-9 drishti diagram** (square or circle with Mesha+Vrishabha East, Mithuna NE, Karka+Simha North, Kanya NW,
  Tula+Vrischika West, Dhanu SW, Makara+Kumbha South, Meena SE). This is a diagram for **rasi drishti**, not a birth chart. It
  MAY be offered later as a "Rāśi-dṛṣṭi diagram" view and MUST NOT replace any chart style.

### 5.6 Chart-style placement vectors (sign → cell): see §13.3 for two full example charts.

---

## 6. Body labels and markers

### 6.1 Label grammar (one label per body per chart)

```
label := name [deg] [markers]
name  := abbr(code, script)           // §2.1 (or full name if planetStyle = full, tables only)
deg   := " " + angle(lon, chartDegrees)  // none | "16°" | "16°30′" | "16°30′56″" (within sign, §4)
markers (in this order, each only if enabled and true):
   retrograde  → text "R" (en)  | "व" (hi, vakrī)          [UNVERIFIED Hindi convention]
   combust     → text "C" (en)  | "अ" (hi, asta)           [UNVERIFIED Hindi convention]
   exalted     → vector ▲ (path below), never a font glyph
   debilitated → vector ▼
   vargottama  → vector □ (outlined square)
   own / MT    → text "o" / "mt" (only if display.markers.ownMt)
```

Rules:
- Marker text is rendered as a `<tspan>` with a font size of 0.75× and `baseline-shift="super"`, colour token by marker type
  (`color.retro`, `color.combust`). The letter is the information and the colour is only reinforcement (WCAG 1.4.1).
- Vector markers are 0.7×fontSize squares placed after the text (x advance = 0.15·f gap), with paths in a 10×10 box scaled
  by 0.07·f:
  - exalted: `M5 1 L9 9 L1 9 Z`, fill `color.exalt`
  - debilitated: `M1 1 L9 1 L5 9 Z`, fill `color.debil`
  - vargottama: `M1.5 1.5 H8.5 V8.5 H1.5 Z`, stroke `color.ink`, width 1.2 (unscaled), no fill
  Shapes are used because ▲ ▼ □ are **not** in the bundled fonts (§11.5), and system-font fallback would break
  offline/deterministic rendering. ↑ and ↓ are in the Latin faces, but the marks stay shapes by rule (plan-final D26).
- Rahu and Ketu are shown with **no** retrograde marker by default when `markers.retrograde` is on and the node type is
  mean, because mean nodes are always retrograde and the marker carries no information. Setting
  `display.markers.nodesRetro` (default `false`) shows it. With true nodes, the engine's `retro` flag is shown as for
  any graha. (Deliberate UX default. A JH-related article notes Rahu and Ketu "always carry the retrograde mark" in mean-node
  calculation: jagannathhora.com/retrograde-and-combust-planets-birth-chart, fan site.)
- Lagna `As` never carries markers, except `vargottama` (D1 lagna sign = D9 lagna sign), which is shown when enabled.
- Vargottama definition used for the marker: D1 sign = D9 sign (BPHS this edition Ch.36 v.38-39 translator's note:
  "Vargottama indicates a Grah, occupying the same Rasi and the same Navahs"). The flag comes from the engine and is shown
  only on D1 and D9 charts.
- Accessible name per label (§12): "Jupiter, 1°23′ Aries, vargottama". Every marker is spelled out in words.

### 6.2 Which bodies go in a chart

Default: `As Su Mo Ma Me Ju Ve Sa Ra Ke` (up to 10 labels per cell, if all are in one sign). Optional groups (each a toggle,
all off by default): special lagnas (HL GL BL), arudhas (AL, UL and the other ten padas: A2..A11 by default, A3..A12 when the
Upapada is A2, §2.5), upagrahas (Md Gk Dh Vy Pv IC UK), and outer planets
(**never**: Vedic only, GOALS.md). Optional groups are appended after the 9 grahas in the order listed. They are the first to
go into the overflow (§7.4).

### 6.3 Order inside a cell

`display.labels.order = longitude` (default): `As` first (if present), then grahas by ascending engine longitude
(within-sign longitude is the same ordering inside one sign), ties broken by canonical order `Su Mo Ma Me Ju Ve Sa Ra Ke`.
Optional groups follow, ordered by group and then by code. `canonical`: `As` first, then canonical order.
In a varga chart (D2..D60) the sort key is the engine's `vargaDeg` (vargas.md §1.4: "an app convention for display and for
sorting within a varga sign", UNVERIFIED classically). The display MUST NOT compute it. If `vargaDeg` is absent, the fallback
is the D1 longitude. Ties go to canonical order. Vectors [derived; vargaDeg = d·9 − 30·p with d = degrees within the D1 sign,
Chart A §13.3]: D9 cell Ar holds Ju (d 1.399865 → vargaDeg 12.598785) and Ke (d 11.187424 → p 3 → 10.686816), so the order is
**[Ke, Ju]**. The D1-longitude fallback would give [Ju, Ke], which is why the key matters. D9 cell Le holds Su (vargaDeg
28.641264) and Sa (28.881969), so the order is [Su, Sa].

Unknown birth time (SCOPE C80, C100; redesign U2 §2): every chart card lists its natal grahas in canonical order
whatever `labels.order` says, the Vargas grid's horā figure included, each titled `graha order: birth time unknown`, as
the birth day can reverse their degree order. A transit band keeps `labels.order`: its places are the transit instant's.
The setting's description in Settings says so.

---

## 7. Crowded-cell layout algorithm (deterministic; up to 10+ labels)

### 7.1 Inputs

- `R`: the convex label region polygon (North: §5.1 label region; South: the cell rect (minus the sign-label strip if shown);
  East: the §5.4 polygon).
- `labels`: the ordered strings (§6.3), each with an advance width from `measure(text, f)`.
- Options (defaults): `fontMax = 13`, `fontMin = 9`, `pad = 3`, `maxPerRow = 3`, line height `lh(f) = floor(1.25·f + 0.5)`
  (round half up: 9→11, 10→13, 11→14, 12→15, 13→16), `gap(f) = 0.4·f`.
- `measure`: production uses the bundled font's advance widths (canvas `measureText` with the loaded FontFace, or a
  precomputed advance table) plus the marker widths of §6.1. **Tests inject** `measure(text, f) = 0.6 · f · (number of Unicode
  code points in text)` so that the vectors below are reproducible.

### 7.2 Geometry helpers

```
chord(R, y):      // horizontal extent of convex polygon R at height y, or null
  xs = []
  for each edge (x1,y1)-(x2,y2):
     if y1 == y2: if y == y1: xs += [x1, x2]; continue
     if min(y1,y2) <= y <= max(y1,y2): xs += [x1 + (y−y1)(x2−x1)/(y2−y1)]
  return xs empty ? null : [min(xs), max(xs)]

band(R, y0, y1, pad):   // usable x-interval for a text row occupying [y0, y1]
  a = chord(R, y0); b = chord(R, y1)
  if a == null or b == null: return null
  lo = max(a.lo, b.lo) + pad; hi = min(a.hi, b.hi) − pad
  return hi > lo ? [lo, hi] : null
```
Correctness: for a convex R, every point (x, y) with x in the intersection of the chords at y0 and y1 and y in [y0, y1] lies in R
(convex combination), so a row placed in `band` never crosses the region boundary.

### 7.3 Packing

```
pack(R, labels, f, y0, ymax):
  rows = []; i = 0; y = y0
  while i < len(labels):
     if y + lh(f) > ymax − pad + 1e−9: return null
     av = band(R, y, y + lh(f), pad); row = []; used = 0
     if av:
        for j = i .. len−1:
           if len(row) == maxPerRow: break
           w = measure(labels[j], f); need = (row empty) ? w : used + gap(f) + w
           if need <= av.hi − av.lo + 1e−9: row += [j]; used = need else break
     if row nonempty:
        x = (av.lo + av.hi)/2 − used/2          // centre the row
        for j in row: place labels[j] at (x, y) with width w_j; x += w_j + gap(f)
        rows += [row]; i += len(row)
     y += lh(f)                                  // rows that cannot take the next label are skipped
  return rows

layout(R, labels):
  ymin, ymax = min/max vertex y of R;  cy = centroid(R).y   (area-weighted polygon centroid)
  for f = fontMax down to fontMin:
     best = null
     for y0 = ceil(ymin + pad) step 1 while y0 <= ymax − pad:
        rows = pack(R, labels, f, y0, ymax)
        if rows: top = y of first row; bottom = y of last row + lh(f)
                 score = |(top+bottom)/2 − cy|
                 if best == null or score < best.score − 1e−9: best = {score, y0, rows}   // ties keep the smaller y0
     if best: return {font: f, rows: best.rows, overflow: 0}
  return overflowLayout(R, labels)
```

Placement output: each label box has top-left (x, y), width w, and height lh(f). Draw `<text x=x y=y+lh/2 dominant-baseline="central"
font-size=f>`.

### 7.4 Overflow

```
overflowLayout(R, labels):    // only fontMin is tried
  n = len(labels)
  for k = n−1 down to 0:
     r = layout at fontMin only of labels[0..k) + ["+" + (n−k)]
     if r fits: return {font: fontMin, rows: r.rows, overflow: n−k}
  return {font: null, rows: [], overflow: n}
```
The `+N` badge is a focusable button (role `button`, name "N more bodies in house h") that opens a popover listing **all**
labels of that cell in the same order. Hidden labels stay in the accessible table and the planetary table (§8.1), so
nothing is lost. Because optional groups come last in the order, the grahas are hidden last.

### 7.5 Reference vectors (computed by `layout2.py` / `east.py` with the injected `measure`. Label sets:
`abbr10 = [As Su Mo Ma Me Ju Ve Sa Ra Ke]`, `abbr1 = [Su]`, `deg10 = [As 12°, Su 12°, …, Ke 12°]` (6 code points each),
`dms10 = [As 12°34′, …]` (9 code points each))

Summary, as (font, rows, overflow) per North house 1..12:

| set | h1 | h2 | h3 | h4 | h5 | h6 | h7 | h8 | h9 | h10 | h11 | h12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| abbr1 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 | 13,1,0 |
| abbr10 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 | 13,4,0 |
| deg10 | 13,5,0 | 10,5,0 | 9,8,0 | 13,6,0 | 9,8,0 | 10,5,0 | 13,5,0 | 10,5,0 | 9,8,0 | 13,6,0 | 9,8,0 | 10,5,0 |
| dms10 | 12,7,0 | 9,5,1 | 9,8,3 | 12,7,0 | 9,8,3 | 9,5,2 | 12,7,0 | 9,5,2 | 9,8,3 | 12,7,0 | 9,8,3 | 9,5,1 |

Full placements (label, x, y), with x to 2 decimals (test tolerance 0.01) and y an integer:

1. North h1, abbr10 → font 13: row y=71: As 171.4, Su 192.2, Mo 213.0 | y=87: Ma 171.4, Me 192.2, Ju 213.0 | y=103: Ve 171.4, Sa 192.2, Ra 213.0 | y=119: Ke 192.2.
2. North h2, abbr10 → font 13: y=13: As 76.4, Su 97.2, Mo 118.0 | y=29: Ma 76.4, Me 97.2, Ju 118.0 | y=45: Ve 76.4, Sa 97.2, Ra 118.0 | y=61: Ke 97.2.
3. North h3, abbr10 → font 13: y=73: As 23.3, Su 44.1 | y=89: Mo 19.4, Ma 40.2, Me 61.0 | y=105: Ju 19.4, Ve 40.2, Sa 61.0 | y=121: Ra 23.3, Ke 44.1.
4. North h1, abbr1 → font 13: y=95: Su 192.2.
5. North h2, dms10 → font 9, overflow 1: y=13: As 12°34′ 28.5, Su 12°34′ 80.7, Mo 12°34′ 132.9 | y=24: Ma 54.6, Me 106.8 | y=35: Ju 54.6, Ve 106.8 | y=46: Sa 80.7 | y=57: Ra 12°34′ 73.5, "+1" 125.7.
6. South Pisces cell (10,10,95,95) with the sign-label strip shown (region (10,22,95,83)), abbr10 → font 13: y=31: As 28.9, Su 49.7, Mo 70.5 | y=47: Ma, Me, Ju (same x) | y=63: Ve, Sa, Ra | y=79: Ke 49.7.
7. Same region, abbr1 → font 13: y=55: Su 49.7.
8. Same region, deg10 → font 11, 5 rows of 2: x = 15.7 and 59.7, y = 28, 42, 56, 70, 84 (As/Su, Mo/Ma, Me/Ju, Ve/Sa, Ra/Ke).
9. Same region, dms10 → font 9, overflow 3: one label per row at x 33.2, y = 25, 36, 47, 58, 69, 80, then y=91: Ve 12°34′ 26.0, "+3" 78.2.
10. South Aries cell (105,10,95,95) without the strip, abbr10 → font 13: y=25: As 123.9, Su 144.7, Mo 165.5 | y=41 | y=57 | y=73: Ke 144.7.
11. Same cell, abbr3 = [As Su Mo] → font 13: y=49: As 123.9, Su 144.7, Mo 165.5.
12. Same cell, deg10 → font 11: x = 110.7 and 154.7, y = 22, 36, 50, 64, 78.
13. East s=2 (Taurus triangle), abbr3 → font 13: y=44: As 69.73, Su 90.53, Mo 111.33.
14. East s=1, 2, 3 with abbr10 → (13,4,0) each. With deg10 → s1 (13,5,0), s2 (9,6,0), s3 (9,7,0).

Invariant tests (any measure function): every placed box lies inside R (convexity argument of §7.2); its top is ≥ ymin + pad and
its bottom ≤ ymax − pad; at its top and bottom edges it keeps ≥ pad **horizontal** clearance from R's chords. (It is NOT inside
the Euclidean erosion of R by `pad`: on a 45° edge a horizontal inset of 3 is only 3/√2 ≈ 2.12 perpendicular, so a
full-width row in a North triangle or East corner may come within 2.12 of the slanted edge. Write the test with the chord rule,
not with a polygon offset.) no two boxes overlap; label order is
preserved row-major; overflow = 0 implies all labels are placed.

---

## 8. Tables

All tables use `font-variant-numeric: tabular-nums`. Angles use §4. Every table is a real `<table>` with `<th scope>` (WCAG 1.3.1).

### 8.1 Planetary positions ("Graha" table)

| # | column | content | source of value | notes |
|---|---|---|---|---|
| 1 | Graha | abbr + full name in the active script, e.g. "Ju Guru" | constants | `As` row first, then the canonical order |
| 2 | Rāśi | sign abbr + full name | engine `sign` | |
| 3 | Longitude | `display.format.longitude` (default `16°30′56″ Sg`) | engine `lon` | Tooltip shows the absolute longitude and the 6-decimal value |
| 4 | Nakṣatra-pada | "Pūrvāṣāḍhā 1" | engine `nakshatra.index`, `pada` | Never derived from column 3 |
| 5 | Nakṣatra lord | graha abbr | §2.3 lord of engine index | |
| 6 | Sub-lord (optional, hidden by default) | graha abbr | dasha spec | `display.table.showKpSubLord` |
| 7 | Dignity | table abbr + full word (§2.5) | engine dignity | "—" for nodes when node dignity is off |
| 8 | Kāraka | AK … DK | engine Jaimini | Empty for As, and for Ke (and Ra unless the 8-karaka scheme is on) |
| 9 | Avasthā | per `display.avastha.kind` | engine | |
| 10 | Flags | R / C / Vg as text chips with full-word tooltips | engine | Gives the markers a textual twin |
| 11 | Speed (optional) | °/day, 4 decimals, signed | engine | hidden by default |

Sorting: clicking a header sorts the rows. The default order is restored with "Reset sort". The `As` row stays pinned on top.

### 8.2 Vimshottari table

- Hierarchical tree grid (`role="treegrid"`): Mahādaśā → Antardaśā → Pratyantardaśā → Sūkṣma → Prāṇa (5 levels, per GOALS.md).
  Collapsed beyond level 2 by default. The current path is expanded.
- Columns: Lord (abbr + full) | Start | End | Duration.
- Lord order and years come from the engine (BPHS Ch.46 v.12-15: order from Kṛttikā Su, Mo, Ma, Ra, Ju, Sa, Me, Ke, Ve, with years
  6, 10, 7, 18, 16, 19, 17, 7, 20, total 120). The display MUST NOT compute dates.
- Start/End: date in `display.format.date` plus time `HH:MM` in `display.format.timeZone`. Seconds are shown in the tooltip.
  End = the exact instant the next period starts. The UI never shows "end = next start − 1 day" (some software does this: UNVERIFIED).
  It always shows the same instant, so adjacent rows share the boundary visibly.
- Truncation: times are truncated to the displayed unit (as in §4). A boundary at 10:14:59.7 shows as 10:14 (or 10:14:59).
- "Current" period: `start ≤ now < end` (half-open). Marked with bold text, a left bar in `color.accent`, the text chip "now", and
  `aria-current="true"`. `now` comes from an injectable clock (tests pass a fixed JD).
- Balance at birth: the first Mahādaśā row shows "balance y m d" using §9.6 duration formatting.
- Duration column: §9.6.

### 8.3 Panchanga block (order follows DRIK, reduced to what the engine computes)

Two-column definition list (`<dl>`), each entry `name — value [upto end-time] [, then next value]` (the word "then" or an SVG chevron icon, never U+2192 `→`, which is not in the bundled fonts, §11.5):

| order | label (IAST) | value format | end-time |
|---|---|---|---|
| 1 | Vāra | vāra name (§2.4). If the civil weekday differs (birth before sunrise), add "(civil: <weekday>)" | — |
| 2 | Tithi | "<Pakṣa> <Tithi>" e.g. "Śukla Daśamī" | "upto HH:MM[, Mon DD]" |
| 3 | Nakṣatra | "<name> <pada>" | upto … |
| 4 | Yoga | name | upto … |
| 5 | Karaṇa | name | upto … |
| 6 | Sunrise / Sunset | HH:MM:SS | — |
| 7 | Moonrise / Moonset | HH:MM (if the engine provides them) | — |
| 8 | Chandra rāśi / Sūrya rāśi | sign names | — |
| 9 | Lunar month | "<month> (amānta)" or "(pūrṇimānta)" | — |
| 10 | Samvat | Vikrama / Śaka years, samvatsara name (if provided) | — |
| 11 | Ayanāṃśa | name + `DD°MM′SS″` (absolute-dms) | — |
| 12 | Iṣṭa kāla (optional) | `G gh P pa` (§9.6) | — |

End-time rule (DRIK: "Panchang day runs from sunrise to sunrise", "upto 04:12 AM, Dec 08"): if the end instant's local date differs
from the panchanga day's civil date, append `, <Mon DD>` (format `next-day-date`), or show hours ≥ 24 (`extended-24h`: 04:12 on
the next date → `28:12`). Inauspicious and auspicious periods (Rāhu kālam etc.) use `HH:MM–HH:MM` with the same rule.

### 8.4 Ashtakavarga

Terminology: BPHS (this edition) Ch.66 v.13-15 says inauspicious places (karaṇa) are "marked by dots (Bindus)" and
auspicious places (sthāna) "by small vertical lines (Rekhas)". Many modern programs call the auspicious count "bindus"
(UNVERIFIED survey). The UI labels counts as **"points (rekhā)"** and states the convention in a help tooltip, to avoid inverting
meaning.

(a) **BAV summary grid** — rows: Su Mo Ma Me Ju Ve Sa, then a **SAV** row. Columns: the 12 signs in order Ar..Pi, then "Total".
Cells: integers 0..8 (BAV) and 0..56 (SAV). Invariants the display MUST assert (and show an error banner if violated, never
silently): BAV row totals Su 48, Mo 49, Ma 39, Me 54, Ju 56, Ve 52, Sa 39, and SAV total 337. (Provenance: computed by summing the
benefic-place lists in PYJH `const.ashtaka_varga_dict`. The classical tables are owned by the ashtakavarga spec, which should cite
BPHS Ch.66 directly.) Column order is by **sign** (not house). A secondary toggle "by house from lagna" re-orders the columns to
houses 1..12 and labels them with house numbers and sign abbreviations.

(b) **Prastāra grid** for one selected graha: rows are the 8 contributors Su Mo Ma Me Ju Ve Sa As, columns the 12 signs, cell "1" or
empty (`digit`), or a vertical stroke for a point and "•" for no point (`rekha-bindu`, following Ch.66 v.13-15). The stroke is ASCII "|" (U+007C) or an SVG line, never U+2502 "│", which is not in any bundled font (checked by reviewer, §11.5). The bottom row is the column
sums, which MUST equal that graha's BAV row.

(c) **Chart form** (BPHS Ch.72 v.1-2: "Write down a Rasi Kundali with 12 Bhavas, including Lagn. Then insert the total of
the Rekhas"): the active chart style (§5) is drawn with one centred number per sign region (font 16, `color.ink`) and no planet
labels. Selector: SAV | Su | Mo | Ma | Me | Ju | Ve | Sa. When `display.av.savBands` is on, SAV regions are tinted per BPHS Ch.72
v.3-5, "more than 30 Rekhas … favourable; between 25 and 30 … medium; less than 25 … adverse": **≥ 31** band A, **25..30** band B,
**≤ 24** band C. The tint is paired with a text legend and a pattern (A: no pattern, B: 45° hatch, C: dots) so that colour is
not the only cue. Legend text spells the bands as "31 or more", "25 to 30", "24 or fewer" (U+2265/U+2264 are not in the bundled fonts). Boundary vectors: 31 → A, 30 → B, 25 → B, 24 → C.

---

## 9. Enhancements that respect tradition

### 9.1 Selection model (shared by all views)

```
Selection = { kind: 'graha', code } | { kind: 'sign', s } | { kind: 'house', h, chartId } | null
```
- Click or Enter on a label selects the graha. Click or Enter on an empty part of a cell selects the house (North) or the sign
  (South/East). Esc clears. Hover produces a transient "preview" selection with the same rendering at 50% emphasis.
- Highlight rendering: the selected cell's region gets fill `color.hl`. The selected label gets a 2-px outline `color.select`.
  The table rows of the same graha get the `color.hl` background and `aria-selected="true"`.

### 9.2 Aspect (drishti) highlights

Graha drishti (`display.aspects.kind = graha`), BPHS (this edition) Ch.26 v.2-5: "3rd and 10th, 5th and 9th, 4th and 8th
and lastly 7th. On these places the Drishtis increase gradually in slabs of quarters … All Grahas give a Drishti to the 7th
fully. Sani, Guru and Mangal have special Drishtis, respectively, on the 3rd and the 10th, the 5th and the 9th and the 4th and
the 8th." The **engine** returns the list `{from: code, toSign: s, grade: 0.25|0.5|0.75|1}`. The display only draws it.
Node aspects are whatever the engine's setting yields.

Drawing, for the selected or hovered graha g in sign s_g:
- For each aspect with `grade = 1` (or every grade if `display.aspects.grades = all`): a line from anchor(s_g) to anchor(toSign),
  where anchor is the house centroid (North, after converting the sign to a house with §1) or the cell centre/centroid (South/East,
  §5.3/§5.4). Each end is shortened by 18 units. An arrowhead marker (8×8, `color.select`) sits at the target end.
- Stroke by grade: 1 → solid 2.0, 0.75 → solid 1.25, 0.5 → dash `6 4` 1.25, 0.25 → dot `1.5 3` 1.25. The legend lists the
  grade fractions in words.
- Target regions get fill `color.hl` at 60% opacity. An `aria-live="polite"` region announces the targets as house numbers counted
  from the chart's lagna, with signs. Vector [derived]: lagna Leo (5), Saturn in Leo (house 1), full aspects 3rd/7th/10th from
  Saturn → "Saturn aspects houses 3, 7, 10 (Libra, Aquarius, Taurus)". Second vector: lagna Gemini (3), Saturn in Aries
  (house 11) → signs Gemini, Libra, Capricorn → "Saturn aspects houses 1, 5, 8 (Gemini, Libra, Capricorn)".
- Lines are drawn **beneath** the labels. Labels get a halo (`paint-order: stroke`, stroke = background colour, width 3).

Rāśi drishti (`kind = rasi`), BPHS Ch.8 v.1-5: "Every Movable Rasi drishties the 3 Fixed Rasis, leaving the Fixed Rasi adjacent
to it … a Common Rasi gives a Drishti to the other three Common Rasis". The engine returns the target signs. They are drawn
as above with dash `2 2` and no grades.

### 9.3 Synchronised D1/D9 (any two or more vargas)

- With `display.sync.selection = true`, a `graha` selection highlights that graha in every visible chart.
- A `house` selection maps to the other charts by `display.sync.houseMapping`:
  - `own-lagna` (default): the same house number h, counted from **each chart's own lagna** (§1).
  - `same-sign`: the same sign s = signOfHouse(h, L_source) in each chart.
- A `sign` selection maps to the same sign in every chart.
- Vectors (Chart A, §13.3; D9 lagna from the engine = Aq (11) in the research run): select D1 house 10 (sign Pi): `own-lagna` →
  D9 house 10 = sign `((11−1)+9) mod 12 + 1 = 8` (Sc). `same-sign` → D9 cell of Pi (12) = D9 house `houseOfSign(12, 11) = 2`.
  Select graha Ju → D1 cell Ar, D9 cell Ar (vargottama, so the same cell in sign-fixed styles).

### 9.4 Transit overlay

- With `display.transit.overlay`, the transit positions (engine, same ayanamsa, for an instant chosen with a time scrubber; default
  "now" from the injectable clock) are drawn **inside the same cells** as a second label group below a 0.75-px separator line
  across the region. They are prefixed "t" (e.g. "tSa"), use `color.transit` and italic, and are placed by the same §7 algorithm
  in the lower 45% of the region (the natal labels use the upper 55%). If either group overflows, the cell shows `+N` and a
  popover. The accessible name says "transit".
- In the nakṣatra wheel (§9.5), transits form the innermost ring.

### 9.5 Nakṣatra wheel (optional view; `viewBox 0 0 400 400`, centre C = (200,200))

Rings (radii): sign ring 190→165 (12 sectors, sign abbr at r=177.5), nakshatra ring 165→135 (27 sectors of 13°20′, IAST short
name at r=150, rotated tangentially), pada ticks at 13°20′/4 = 3°20′ from r=135 to r=141, natal ring at r=118 (labels), and transit
ring at r=88. The lagna is a radial line from r=60 to r=190 in `color.accent`.

Angle mapping (SVG degrees, positive clockwise on screen):
- `aries-top` + `anticlockwise` (default): θ(lon) = −90 − lon
- `aries-top` + `clockwise`: θ(lon) = −90 + lon
- `lagna-left` + `anticlockwise`: θ(lon) = 180 − (lon − asc)
- `lagna-left` + `clockwise`: θ(lon) = 180 + (lon − asc)
- point(lon, r) = (200 + r·cos θ, 200 + r·sin θ)

Vectors (computed; r = 190):

| orientation | lon | asc | point |
|---|---|---|---|
| aries-top, anticlockwise | 0 | — | (200, 10) |
| aries-top, anticlockwise | 90 | — | (10, 200) |
| aries-top, anticlockwise | 180 | — | (200, 390) |
| aries-top, anticlockwise | 270 | — | (390, 200) |
| aries-top, anticlockwise | 45 | — | (65.650, 65.650) |
| aries-top, clockwise | 90 | — | (390, 200) |
| lagna-left, anticlockwise | 76.338091 | 76.338091 | (10, 200) |
| lagna-left, anticlockwise | 166.338091 | 76.338091 | (200, 390) |

Overlapping labels on a ring: sort by θ and push apart greedily, keeping at least 9° between label centres along the ring (if
needed, step outward by 12 units, at most 2 steps). The true-position tick always stays at the exact angle.

### 9.6 Dasha timeline (horizontal)

- Track per level (Mahā, Antar, Pratyantar shown, deeper levels on zoom). Bars span the engine start/end JDs.
- x(jd) = x0 + W·(jd − jd0)/(jd1 − jd0) for the visible window [jd0, jd1]. Vector: x0 = 0, W = 1000, jd0 = 2451545.0,
  jd1 = 2451545.0 + 43830 (= 120 × 365.25), now = 2461000.5 → x = 215.731 (to 3 dp).
- The "now" marker is a vertical line plus a text chip "now <date>" in `color.accent`. When now is outside the window, a chevron at
  the nearest edge says "now" with an SVG chevron path (U+2192 `→` is not in the bundled fonts, §11.5).
- Bar label: lord abbr (and full name if the width is ≥ 60 px). The tooltip gives start/end/duration.
- Zoom and pan: mouse wheel or pinch, and keyboard `+`/`−`/`←`/`→`. Zoom snaps to the levels. `Home` jumps to "now".
- **Durations, calendar differences, countdowns, time left, elapsed share** (dasha durations in y m d, `3m 9d` on the
  calendar, `in 99 d`, `in 2h 36m`): §9.6.0 – §9.6.5 below. One implementation of each, in `src/shared/format.ts`;
  every view (timeline, Daśā tree, inspector, time bar, Home) calls it, so one period never reads two ways.
- **Ghaṭī/pala** (SS Ch.1, Burgess: 60 vinadi (pala) = 1 nadi (ghaṭī), 60 nadi = 1 day, so 1 ghaṭī = 24 min and 1 pala = 24 s of
  a 24-h day): from integer seconds S = floor(elapsed seconds): `gh = floor(S/1440)`, `pa = floor((S mod 1440)/24)`, and
  `vipala = floor((S mod 24)/0.4)` (optional). Vector: elapsed 3 h 10 m 0 s (S = 11400) → `7 gh 55 pa`. (The Sūrya Siddhānta's
  units are sidereal-day based, while panchanga practice applies them to civil time from sunrise. The ghaṭī value shown is the
  civil 24-min convention: UNVERIFIED that every panchanga does this.)

Time formatting vectors (`clock = 24h` unless stated; truncation):

| instant (local) | panchanga day | setting | output |
|---|---|---|---|
| 10:14:59.7 | same day | HH:MM:SS | 10:14:59 |
| 10:14:59.7 | same day | HH:MM | 10:14 |
| 2026-12-08 04:12:30 | 2026-12-07 | next-day-date | 04:12, Dec 08 |
| 2026-12-08 04:12:30 | 2026-12-07 | extended-24h | 28:12 |
| 00:05:00 | same day | 12h | 12:05 AM |
| 12:00:00 | same day | 12h | 12:00 PM |
| 23:59:59.999 | same day | HH:MM:SS | 23:59:59 |

Plan E14 (2026-12-07) replaced the H2 duration bullets of this section with §9.6.0 – §9.6.4. The H2 behaviour is kept
(whole years print `Ny 0m 0d`; periods under a day print in clock units), with one epsilon instead of three, durations from
the nominal length in years, the compact form of DESIGN §2, and the calendar/countdown rules the design added. External
vectors: `test/fixtures/external/E14.json`. Notation: ε = 10⁻⁶ d (0.0864 s); `floor` is toward −∞; float64 throughout,
evaluated in the order written; every output string goes through `toNumerals` (digits only, unit letters stay Latin).
Sources used only in §9.6 (read 2026-12-07): **JT** = Java SE 21 API documentation, `java.time.LocalDate` (`until`,
`plusMonths`, `plusYears`) and `java.time.ZonedDateTime` (`plusYears`), docs.oracle.com, plus the OpenJDK `LocalDate.java`
source of `until`; **HTDIJ** = howtodoinjava.com "Java Period" (`/java/date-time/java8-period`), worked `Period.between`
examples (secondary; each agrees with JT's algorithm). PVR, BPHS-S and AIFAS are as in dashas §0.1.

#### 9.6.0 Wall time of an instant

```
ms    = floor((jdUt − 2440587.5) × 86400000 + 0.5)            // nearest millisecond
offMs = round(60000 × zoneOffsetMinutes(zone, ms))            // IANA zone, via src/shared/tz
        round(60000 × offsetMinutes)                          // fixed offset (LMT, user offset)
        offMs of clockSegmentAt(segments, ms)                 // birthplace clock: its segment at ms, read as above
wall  = ms + offMs  →  year, month, day, hour, minute, second, millisecond (proleptic Gregorian, UTC-encoded)
```
Each field is then truncated to the displayed unit (display §8.2 truncation rule; the time formatting table of §9.6).
Every date, time, civil-day count and calendar difference in this section uses these wall parts, in the zone the view
displays (the Daśā views: `dasha.displayTimeZone`, dashas §1.6).

Implementation (`src/shared/format.ts`): `wallPartsAt(jdUt, zone)` (zone `{kind: 'iana', zone} | {kind: 'fixed',
offsetMinutes} | {kind: 'clock', segments}`), `wallDateAt`, `civilDays(jdA, jdB, zone)`, `instantMs`, and
`chartWallZone(input, time)`, the chart's own wall zone (the rule of dashas §1.2.2 `Z`, so that the engine's calendar
zone and a view's chart zone cannot differ; the renderer's model/time.ts `chartZone` still has its own copy, dashas
§1.2.2 "Renderer under drift"). Both read an iṣṭakāla whose offset came from the zone's rules (`iana`, `iana-choice`,
`iana-zoneLmt`) as a zone chart, its sunrise and later dates on the zone, never on the birth's one offset (SCOPE ruling
13, 2026-12-08; dashas §1.2.2 `Z`).

A birthplace clock (SCOPE rulings 9 and 11, 2026-12-08; astro-core §4.4 LM-10 "Display of other dates") is the
`TimeResolution.birthplaceClock` the engine sets on a chart entered in zone mode (a clock time in an IANA zone, an
iṣṭakāla, an unknown time) whose clock over time is not simply its IANA zone: an LMT-era birth, a birthplace in a
territory of LM-10 (every Irish birthplace, Alsace-Moselle), or a birth whose shown instants, from the look-back bound
of SCOPE ruling 13 on, reach the LMT era: an unknown time's window, an iṣṭakāla's sunrise, a daśā period begun before
the birth (LM-10 "Which charts"; the bound, the longest period any offered daśā can have begun before the birth, is
dashas §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS`). Its segments are in time order, the first from the
beginning (`fromUtcMs` null); each is the zone (`{kind: 'zone', zone}`) or a fixed offset (`{kind: 'fixed',
offsetMinutes}`: a mean time, a legal time, or the birth's own offset). An instant reads the last segment whose start
is null or at or before its `ms` (`clockSegmentAt`, src/shared/types/time.ts). `chartWallZone` returns `{kind: 'clock',
segments}` when the time carries one and the birth is resolved (`offsetMinutes` not null) and the chart is not on a
fixed offset or in LMT mode (those keep one clock: the user chose it); then the drift and IANA rules as before. A
pinned saved birth keeps its pinned offset at the birth itself: the engine's clock has a fixed segment at that offset
over the second on either side of the birth, so the birth reads its entered wall time (`BIRTH_SEGMENT_MS` = 1000,
src/shared/format.ts, the engine's `birthplaceClockOf`). That segment is the engine's device for "the birth keeps its
pinned offset", no clock the birthplace kept (SCOPE ruling 13, last bullet): `keptClockSegments(segments, birthUtcMs)`
drops a `fixed` segment from `birthUtcMs − 1000` followed by one from `birthUtcMs + 1000` (`birthUtcMs` =
`Date.parse(utcIso)`) and merges its neighbours when they read the same clock, for naming a chart's clocks and for
deciding whether a span crosses a change of clock; an instant is still read on the full clock. The renderer's `chartZone`
follows the same rule (`ZoneSpec` `{kind: 'clock', segments, label}`, the label the birth's offset); it reads an
instant with `zoneAt(z, ms)`, the segment as a plain zone, and a span (a daśā tree and today) with `spanZone`, a plain
zone when one segment of the kept clock holds both ends (given the birth's ms, a pinned birth's own second inside the
span is no change). The Daśā "Times" title names the kept clocks (`clockNames`, `birthplaceClockTitle`): pinned Belfast
1900-06-01 12:00 at +0:00 reads `Each date is shown on the clock the birthplace kept at that date: UTC−00:23:42,
UTC−00:25:21, UTC+00:34:39, then Europe/London`, as the unpinned chart, not `…, UTC−00:25:21, UTC+00:00, UTC−00:25:21,
…` (test/regression/chart-zone-lmt.test.ts). Every reader of a clock (`wallParts`, `spanZone` at both ends, `zoneAbbr`, the
time bar's zone) passes the `ms` above (`instantMs`), never the raw `(jdUt − 2440587.5) × 86400000`: a JD converts
back up to one ulp (about 40 µs) below its instant, so at a segment start the raw value picked the previous segment
while the date was shown on the next (Strasbourg 1900's clock at 1916-04-30T22:00Z, zdump -v Europe/Berlin `CEST
gmtoff=7200`: the instant read 1916-05-01 00:00 on +2 while `spanZone` of a span ending there gave `UTC+01:00`; fixed
2026-12-08, test/regression/chart-zone-lmt.test.ts).
`jdUtToWallPartsFixed(jdUt, offsetMinutes)` is `wallPartsAt(jdUt, {kind: 'fixed', offsetMinutes})` since E14 fix
round 3. `jdUtToWallParts(jdUt, zone)`, the pre-E14 floor rule for IANA zones, was removed on 2026-12-09, after the
renderer's `wallParts` (model/time.ts) moved to `wallPartsAt` (2026-12-08). Every wall-time reader now uses this rule.
`test/core/tz-seam.test.ts` (C2) pins `wallPartsAt` and the renderer's `wallParts` on IANA zones to luxon read at the
nearest millisecond, bit for bit. [Changed 2026-12-09: the floor-rule reader was kept, deprecated, only for that test.]

`jdUt` is read as UTC: the engine's JD UT is UT1 (astro-core §4.1, `swe_utc_to_jd`), and converting it is not part of
this rule. |UT1 − UTC| is 0 before 1972 and under 0.9 s while Swiss Ephemeris has measured values (at most 0.81 s,
sampled twice a month 1972–2025). After the last of them SE extrapolates ΔT, so the difference grows until it reaches
about 1 s and then drops to 0 (SE reads UTC as UT1 from there on): with the bundled SE 2.10.04, −0.98 s in July 2030 and
at most 1.0007 s on 2030-08-07, 0 from 2030-08-08; with pyswisseph 2.10.03 (the oracle), at most 1.000 s on 2033-09-16
(dashas §8 item 20).

The instants that are defined as wall times, the `calendarYear` anniversaries (dashas §1.2.2), are anchored by the
engine to the birth's UTC millisecond, so this rule reads them as exactly the birth wall time (vector E14-CY-10). The
floor rule does not: it often reads 1 ms early, so a whole minute reads as the previous minute and a midnight as the
previous date. Measured in E14 fix round 3: through `jdUtToWallParts` (the floor rule, since removed), 1948 of 4000 such anniversaries (random
whole-minute births 1972–2021 at Delhi, Asia/Kolkata, n = 1 … 60), and 40 of 287 birth instants at local midnight
1900–1971 (Asia/Kolkata, four dates a year) on the previous date; through the renderer's fixed-offset reader (LMT, user
offsets) before fix round 3, 927 of 1800 anniversaries of births before 1970 and 618 of 1200 after (200 LMT longitudes;
births 1900-03-01 00:00, 1955-06-15 15:00, 1965-01-01 00:00, 1985-03-01 00:00, 2005-06-15 15:00; n = 1, 5, 30), with
927 of the 1800 anniversaries of the three midnight births on the previous date. Through `wallPartsAt`, 0 in each.

Why the nearest millisecond: a JD near 2.4·10⁶ resolves about 40 µs (one ulp = 4.66·10⁻¹⁰ d), so an instant entered at a
whole second converts back up to that much below itself. The previous rule floored at the millisecond, which showed the
previous second for 48.9% of whole-second instants (200,000 random instants, 1800–2400) and the previous date for every
local midnight at +05:45 (all 15,000 days from 1990-01-01 tested).
Rounding recovers the entered instant (the noise is under 0.05 ms) and moves no instant by more than 0.5 ms. astro-core's
wall-time echo uses the same rounding (`floor(utcMs + offset + 0.5)`).

Vectors (E14-WALL-01) [DERIVED: the expected value is the entered time itself]:

| entered | jdUt (float64 of `ms/86400000 + 2440587.5`) | wall (this rule) | old floor rule |
|---|---|---|---|
| 2026-12-07 10:30:47 UTC | 2461381.9380439813 | 2026-12-07 10:30:47 | 10:30:46 |
| 2000-01-01 00:00:01 UTC | 2451544.500011574 | 2000-01-01 00:00:01 | 00:00:00 |
| 1990-01-01 00:00:00 Asia/Kathmandu (+05:45) | 2447892.2604166665 | 1990-01-01 00:00:00 | 1989-12-31 23:59:59 |

#### 9.6.1 Period durations (daśā years)

Inputs: `L` = the nominal length in years: `endYearsFromBirth − startYearsFromBirth` for a period, `balanceYears` for the
balance at birth (never a JD difference; dashas §1.7). `Y` = `DashaTree.yearDays` (the engine reports it; `calendarYear`
365.2425, `trueSolarSidereal` 365.256363004). `E` = actual elapsed days `endJdUt − startJdUt` (periods only).

```
ymdFromYears(L, Y):
  Lp = L + ε / Y
  y  = floor(Lp)
  r  = (Lp − y) × 12
  m  = floor(r)
  f  = (r − m) × (Y / 12)
  d  = floor(f)
  → { years: y, months: m, days: d, dayFraction: f − d }
ymdFromDays(D, Y) = ymdFromYears(D / Y, Y)                    // days input, e.g. the legacy durationYmd(days, Y)
```
`Lp − y` and `r − m` are exact in float64 (Sterbenz) and below 1, so 0 ≤ m ≤ 11 and 0 ≤ d < Y/12 hold without clamps.
The single ε absorbs both float error sources: a year-offset difference (≲ 10⁻¹³ y) and a JD difference (≲ 10⁻⁹ d). It is
far below one displayed day, so a genuinely shorter period is never rounded up. It replaces H2's two 10⁻⁹ quotient
epsilons and clamps. DESIGN §2's prototype used a ½-minute epsilon with a carry; that would print a period 29 s short of a
month as the whole month, so the float-noise-sized ε is kept (§9.6.5 item 1).

Forms:
- **compact** (DEFAULT wherever a duration is shown; DESIGN §2): leading zero units are omitted, inner zeros kept:
  `y > 0` → `{y}y {m}m {d}d`; else `m > 0` → `{m}m {d}d`; else `{d}d`. Examples: `20y 0m 0d`, `3y 0m 4d`, `10m 0d`,
  `4m 16d`, `27d`.
- **full**: always `{y}y {m}m {d}d` (`0y 10m 0d`), for aligned columns and exports (`formatDurationYmd`).
- **Under one day** (`y = m = d = 0`): clock units from the actual elapsed time `E` (for a bare length without instants,
  such as a balance, `E = L × Y`): `S = floor((E + ε) × 86400)`, `H = floor(S / 3600)`, `M = floor((S mod 3600) / 60)`,
  `s = S mod 60`; `S ≥ 3600` → `{H}h {MM}m`; `S ≥ 60` → `{M}m {SS}s`; else `{s}s`. `MM` and `SS` are zero-padded to two
  digits and the leading unit is not (the prototype's `fHM`). Never `0d` or `0y 0m 0d`. Under the two non-linear year
  lengths a nominally sub-day period can last slightly more than a day and then reads, for example, `24h 14m`.
- Optional ghaṭī/pala split of `dayFraction` under `savana`: dashas §1.7.
- Implementation (`src/shared/format.ts`): `ymdFromYears(L, Y)` / `ymdFromDays(D, Y)` (RangeError unless L ≥ 0 and Y > 0
  are finite), `formatYmd(v, {form})`, `formatClockDuration(E)`, and `formatDashaDuration(L, Y, {form, elapsedDays})`,
  the one call for a balance (`formatDashaDuration(tree.balanceYears, tree.yearDays)`), and
  `formatDashaPeriodDuration(p, Y, {form, numerals})`, the one call for a period: it reads `L = p.endYearsFromBirth −
  p.startYearsFromBirth` and `elapsedDays = p.endJdUt − p.startJdUt` from the period itself, so a view cannot pass a JD
  difference as the length. The days-input helpers `durationYmd(D, Y)`, `formatDurationYmd(D, Y)` (full form) and
  `formatPeriodDuration(D, Y)` (compact) are deprecated for daśā periods: a JD difference is not a whole number of daśā
  years under `calendarYear` or `trueSolarSidereal`, where they print a 20-year MD as `19y 11m 30d` (E14 fix round 1:
  every caller in the renderer still used `formatPeriodDuration`; measured on a New York chart, `calendarYear`: Ve
  `19y 11m 30d`, Ke `6y 11m 29d`; `trueSolarSidereal`: Ra `17y 11m 30d`).

Whole numbers snap: every MD of every system prints `Ny 0m 0d`, and Mo/Mo `10m 0d`, Ra/Ve `3y 0m 0d`, Ra/Mo and Mo/Ra
`1y 6m 0d`, Su/Mo `6m 0d`, under all nine year lengths (the H2 property, now also for `calendarYear`,
`trueSolarSidereal` and `suryaSiddhanta`, because L is nominal).

Vectors:

| ID | L (years) | Y | Output | Source |
|---|---|---|---|---|
| E14-DUR-01 | Ve MD ADs: 20·20/120, 20·6/120, 20·10/120, 20·7/120 | each of sidereal, julian, gregorian, tropical, savana, suryaSiddhanta | `3y 4m 0d`, `1y 0m 0d`, `1y 8m 0d`, `1y 2m 0d` | PUBLISHED [PVR §16.3: "3 years 4 months", "1 year", "1 year 8 months", "1 year 2 months"] |
| E14-DUR-02 | Aṣṭottarī Su MD ADs: 6·15/108, 6·8/108, 6·17/108 | each of the six above | `10m 0d`, `5m 10d`, `11m 10d` | PUBLISHED [PVR §17.2.2: "10 months", "5 months 10 days", "11 months 10 days"] |
| E14-DUR-03 | balance 2.24875 | 360 | `2y 2m 29d`; dayFraction 0.550001 → 33 gh 0 pa | PUBLISHED [PVR §16.2 Ex. 50: "2 years 2 months 29 days 33 ghatis"] |
| E14-DUR-04 | balance 0.14897787734528142; expired 6.851022122654719 | 360 | `1m 23d` (full `0y 1m 23d`), 37 gh 55 pa; `6y 10m 6d`, 22 gh 4 pa | PUBLISHED [BPHS-S 46.16: "0/1/23/37/55"; "6/10/6/22/5", whose last unit is rounded: 4.67 pa] |
| E14-DUR-05 | Chara AD of an 11-y MD: 11/12; its PD: 11/144 | 360 | `11m 0d`; `27d` with dayFraction 0.5 | PUBLISHED [AIFAS ch. 8: "11 Month"; "27.5d=27d-12hr"] |
| E14-DUR-06 | Su⁴ 6·(6/120)³ = 7.5·10⁻⁴; Su⁵ 3.75·10⁻⁵; Ke⁵ 7⁵/120⁴ | 365.256363004 | `6h 34m`; `19m 43s`; `42m 37s` | DERIVED (H2 vectors kept) |
| E14-DUR-07 | days input D = 4000.5 | 365.25; 360 | `10y 11m 13d`; `11y 1m 10d` | DERIVED (H2 vectors kept) |

#### 9.6.2 Calendar differences (time left, age)

On wall dates (§9.6.0), proleptic Gregorian. This is java.time `LocalDate.until` / `Period.between` [JT; OpenJDK
`LocalDate.java`], for a ≤ b:
```
calDiff(a, b):
  totalMonths = (b.y × 12 + b.m − 1) − (a.y × 12 + a.m − 1)
  days        = b.d − a.d
  if totalMonths > 0 and days < 0:
      totalMonths = totalMonths − 1
      days        = dayIndex(b) − dayIndex(plusMonths(a, totalMonths))
  → { years: floor(totalMonths / 12), months: totalMonths mod 12, days }
plusMonths(a, k): t = a.y × 12 + a.m − 1 + k;  y = floor(t / 12);  m = (t mod 12) + 1;  d = min(a.d, daysInMonth(y, m))
civilDays(a, b) = dayIndex(date of b) − dayIndex(date of a)             // exact integer, may be negative
```
Callers never pass a > b (past instants are handled before); `calDiff` throws a RangeError if they do. Output uses the
compact or full form of §9.6.1: `1y 10m 19d`, `3m 9d`, `9d`.

`calendarAge(birthDate, date)` = `calDiff(birthDate, date)`, except: birth on 29 Feb and `date` = 28 Feb of a common year →
`{years: date.y − birth.y, months: 0, days: 0}`. This agrees with the `calendarYear` anniversary (dashas §1.2.2: an MD
starting at a leapling's anniversary is at age `Ny 0m 0d`) and keeps age monotone. A period that starts at the birth
instant must take `date` from the birth wall time, not from its JD (§9.6.5 item 6).

Vectors:
- E14-CAL-01 [PUBLISHED, JT `LocalDate.until`]: 2010-01-15 → 2011-03-18 = `1y 2m 3d` ("1 year, 2 months and 3 days").
- E14-CAL-02 [PUBLISHED, HTDIJ]: 1990-05-14 → 2026-10-10 = `36y 4m 26d` (P36Y4M26D); 2020-03-12 → 2020-07-20 = `4m 8d`
  (P4M8D); 2026-01-31 → 2026-03-01 = `1m 1d` (P1M1D; the prototype's `calDiff` gave 1m −1d); 2023-11-20 → 2026-03-14 =
  `2y 3m 22d` (P2Y3M22D); 2024-02-29 → 2025-02-28 = `11m 30d` (P11M30D).
- E14-CAL-03 [PUBLISHED, JT]: plusMonths(2007-03-31, 1) = 2007-04-30; plusYears(2008-02-29, 1) = 2009-02-28.
- E14-AGE-01 [DERIVED]: birth 2024-02-29: on 2025-02-27 `11m 29d`; 2025-02-28 `1y 0m 0d` (java.time: 11m 30d);
  2025-03-01 `1y 0m 1d`; 2028-02-28 `3y 11m 30d` (leap year, no exception); 2028-02-29 `4y 0m 0d`.

#### 9.6.3 Countdowns and time left

`Δ = target − now` (days); `S = floor((|Δ| + ε) × 86400)`; `c = civilDays(now, target)` in the view's zone;
`clock` = `{H}h {MM}m` if S ≥ 3600, `{M}m` if 60 ≤ S < 3600, `<1m` if S < 60 (truncated; H, M as in §9.6.1).

`formatCountdown(now, target, zone, {yearsMonths = false})` → `{ text, exact }`:

| Case | text |
|---|---|
| Δ > 0, S ≥ 86400, c ≥ 1 | `in {c} d` |
| Δ > 0, S ≥ 86400, c ≥ 1, `yearsMonths`, `calDiff(now date, target date).years ≥ 1` | `in {y}y {m}m` (days dropped) |
| Δ > 0, S < 86400 or c ≤ 0 | `in {clock}` |
| Δ ≤ 0, S ≥ 86400, c ≤ −1 | `{−c} d ago` |
| Δ ≤ 0, S ≥ 86400, c ≤ −1, `yearsMonths`, `calDiff(target date, now date).years ≥ 1` | `{y}y {m}m ago` |
| Δ ≤ 0, S < 86400 or c ≥ 0 | `{clock} ago` |

`exact` = `{D}d {H}h {MM}m {SS}s from now` (Δ > 0) or `… ago` (Δ ≤ 0), with D = floor(S / 86400), H = floor((S mod 86400)
/ 3600) and MM, SS zero-padded. The renderer prefixes the target's date, time and zone in the `title` (DESIGN §2).

Elapsed time decides between the two forms, civil days count the long one (SCOPE ruling 12, 2026-12-08; §9.6.5 item
8). DESIGN §2: "At one civil day or more, show `in 99 d` (civil days in the chart zone). Under one day, show `in 2h 36m`
(truncated)." The ruling reads "under one day" as elapsed time: under 24 h (S < 86400) the clock form, across a
midnight too (at 10:48, 00:30 tomorrow reads `in 13h 42m` and 23:59 yesterday `10h 49m ago`; `in 1 d` for an event
31 minutes away misinforms); from 24 h on, the civil days in the view's zone (47 h ahead can read `in 2 d`). The
prototype (`docs/plan/design/prototype/js/components.js` `countdown`: `days >= 1 ? in ${days} d : in ${fHM(mins)}`,
`days` = civil days in the zone) lets the civil date decide alone; E14 fix round 3 had followed it, ruling 12 returns
to fix round 1's rule. [IMPL] When `c` has the other sign than Δ (a clock set back across midnight, so a later instant
shows an earlier date), the clock form is used whatever S is (`in 25h 00m`); the prototype would print `−1 d ago` there.
`yearsMonths` (Home "Coming up", Daśā tree status column) switches at one calendar year (`years ≥ 1`); the prototype
switched at 365 civil days, which across a 29 February printed `in 0y 11m`.
The civil days are those of the chart's clock, a birthplace clock included (SCOPE rulings 11 and 12): from
1916-09-30T23:10Z to 1916-10-01T23:20Z (24 h 10 min) Belfast's clock reads 23:44:39 on 30 Sep (Irish summer time,
+0:34:39) and 23:20 on 1 Oct (Europe/London, GMT), `in 1 d`, time left `1d`; its IANA zone Europe/London reads 00:10 on
1 Oct (BST) and 23:20 on 1 Oct, `in 24h 10m`, time left `24h 10m` [DERIVED by hand from zdump -v Europe/Dublin and
Europe/London; test/dasha/e14-external.test.ts, oracle/tests/test_dasha_format.py].

`formatLeft(now, end, zone)` (time left of a running period, "on the calendar"; the prototype's `leftCal =
fCal(calDiff(wall(NOW), wall(end)))`): `null` if end ≤ now; if S ≥ 86400 and the end's date is after now's date,
compact `calDiff(now date, end date)` (`3m 9d`, `1y 10m 19d`, `1d`); otherwise `clock` (`2h 36m`, `49m`, `<1m`, and
`13h 42m` for an end 13 h 42 m ahead after midnight, as its countdown `in 13h 42m`, SCOPE ruling 12), where the
prototype prints `0d` on the same date (§9.6.5 item 9) and `1d` across midnight.

Vectors (E14-CD-01) [DERIVED from the rules above and DESIGN §2's copy; re-derived by hand for SCOPE ruling 12 on
2026-12-08 (rows 6 to 8 changed); the text and formatLeft columns were checked against the prototype's own `countdown`
and `leftCal`, run unchanged in a Node VM on 2026-12-07; the last column lists where the prototype prints otherwise],
now = 2026-12-07 10:48:00 Asia/Kolkata:

| target (IST) | text | exact | formatLeft | prototype |
|---|---|---|---|---|
| 2027-03-16 00:00 | `in 99 d` | `98d 13h 12m 00s from now` | `3m 9d` | same |
| 2026-12-07 13:24 | `in 2h 36m` | `0d 2h 36m 00s from now` | `2h 36m` | left `0d` (item 9) |
| 2026-12-07 11:37:30 | `in 49m` | `0d 0h 49m 30s from now` | `49m` | left `0d` |
| 2026-12-07 10:48:30 | `in <1m` | `0d 0h 00m 30s from now` | `<1m` | `in 0m`, left `0d` (item 4); exact `…29s` (item 10) |
| 2026-12-07 08:42 | `2h 06m ago` | `0d 2h 06m 00s ago` | null | `2h 05m ago`, exact `…05m 59s` (item 10) |
| 2026-12-06 23:59 | `10h 49m ago` | `0d 10h 49m 00s ago` | null | `1 d ago` (civil date, item 8); exact `…48m 59s` (item 10) |
| 2026-12-08 00:30 | `in 13h 42m` | `0d 13h 42m 00s from now` | `13h 42m` | `in 1 d`, left `1d` (item 8); exact `…41m 59s` (item 10) |
| 2026-12-08 10:47:59 | `in 23h 59m` | `0d 23h 59m 59s from now` | `23h 59m` | `in 1 d`, left `1d` (item 8) |
| 2026-12-08 10:48 | `in 1 d` | `1d 0h 00m 00s from now` | `1d` | same |
| 2026-12-06 10:48 | `1 d ago` | `1d 0h 00m 00s ago` | null | same |
| 2027-12-06 10:48 (`yearsMonths`) | `in 364 d` | | | |
| 2027-12-07 10:48 (`yearsMonths`) | `in 1y 0m` | | | |
| 2028-02-20 09:00 (`yearsMonths`) | `in 1y 2m` | | | |
| now 2023-03-01, target 2024-02-29 (`yearsMonths`) | `in 365 d` (11m 28d) | | | |

#### 9.6.4 Elapsed share and decimal days

- `elapsedFraction(now, start, end)` = clamp((now − start) / (end − start), 0, 1); `null` for a zero-length period.
  Percent text with k decimals, truncated: `floor(100 × f × 10^k + 10⁻⁹) / 10^k`, printed with exactly k decimals and `%`.
  k = 0 for a period's "% elapsed"; k = 2 for the seed's elapsed share (`DashaTree.elapsedAtBirth`, DESIGN "Seed Āśleṣā
  16.60% elapsed"). Vectors [DERIVED]: f = 0.29, k = 0 → `29%` and k = 2 → `29.00%` (without the 10⁻⁹ the float product
  28.999999999999996 prints `28%` / `28.99%`); f = 0.57, k = 0 → `57%`; f = 0.166, k = 2 → `16.60%`.
- Domains [IMPL]: `formatPercent(f, k)` needs 0 ≤ f ≤ 1 (what `elapsedFraction` returns), `formatDays(D, k)` a finite
  D ≥ 0, and k an integer 0 … 9; anything else is a RangeError, never a clamped string.
- `formatDays(D, k = 2)` = `floor((D + ε) × 10^k) / 10^k`, printed with k decimals and ` d`. Vectors [DERIVED, DESIGN
  period-inspector derivation]: Me AD in a Ve MD, sidereal: 20·17/120 × 365.256363004 = 1034.89302… d → `1034.89 d`; the
  Ju PD in it, × 16/120 = 137.98573… d → `137.98 d` (rounding would print 137.99).

#### 9.6.5 Open items (E14)

1. **Duration epsilon.** ε = 10⁻⁶ d (H2's value) rather than the prototype's ½ minute: ε only has to absorb float noise
   (≤ 10⁻⁹ d); a ½-minute epsilon would print a period up to 30 s short of a unit as the whole unit, against the
   truncation rule (display §4.1, §8.2).
2. **Compact form.** H2 printed the full form everywhere (`0y 10m 0d`); DESIGN §2 prints `10m 0d`. The compact form is the
   display default and the full form stays available (`formatDurationYmd`, aligned columns, exports).
3. **Nominal vs elapsed.** Durations come from the nominal length in years. Under `calendarYear` and `trueSolarSidereal`
   the actual span in days differs (e.g. a 20-year MD is 7304 or 7305 civil days); the start and end instants show it.
   The sub-day clock form uses the actual elapsed time, which is what a user can check against the start/end times.
4. **`<1m`.** The prototype's `fHM` printed `in 0m` for under a minute; `in <1m` is used so that a future instant never
   reads as zero.
5. **Leapling age.** `calendarAge` deviates from java.time on 28 Feb of a common year only (`1y 0m 0d` against P11M30D),
   to agree with the 28 February anniversary (dashas §1.2.2, §8 item 17).
6. **UT1 read as UTC.** §9.6.0 reads the engine's JD UT (UT1) as UTC. For the `calendarYear` anniversaries n ≠ 0 this is
   exact: they are anchored to the birth's UTC millisecond (dashas §1.2.2 `B`, E14 fix round 1). Before that fix the
   effect was not "up to 0.9 s at midnight" but the displayed minute: 30 of 54 post-1972 births at 15:00 showed their
   anniversaries at 14:59, and a midnight birth showed every one on the previous date. Other UT1 instants
   (linear-mode boundaries) read up to |UT1 − UTC| off (§9.6.0), which no displayed unit above a second shows except by
   crossing a minute.
   **Periods that start at the birth** are not handled by the renderer (E14 fix round 3 corrects fix round 1, which said
   model/time.ts already does: it does so for the birth itself only, `birthWallParts`). The first Chara MD starts at
   `A(0) = jdBirthUt` under every year length, and so do its first AD and (`chara.levels = 3`) that AD's first PD;
   their start is the birth's UT1, which reads 1981-02-28 23:59:59.673 for a birth entered as 1981-03-01 00:00 IST. The Daśā tree computes
   a row's age as `calendarAge(birth wall date, start wall date)`, and for those rows that is `calDiff(1981-03-01,
   1981-02-28)`, a RangeError (measured on that chart, Chara MD 1 and AD 1, under `sidereal` and `calendarYear`).
   Every Chara tree of a birth entered at local midnight after 1971 on a date with UT1 − UTC < 0 is affected, under
   every year length, the default (`sidereal`) included, and the whole Chara tree then falls to the error boundary.
   E14 fix round 4 re-measured it on three more births with default settings (vector E14-BIRTH-01): 2005-01-01 00:00
   America/New_York (UT1 − UTC −504 ms, MD 1 reads 2004-12-31 23:59:59.496), 1998-07-01 00:00 Asia/Tokyo (−52 ms,
   1998-06-30 23:59:59.948) and 2012-03-01 00:00 LMT at 72.8777° E (−465 ms, 2012-02-29 23:59:59.535). The
   engine sets these starts to `jdBirthUt` itself, so `startJdUt === tree.jdBirthUt` (exact) identifies them, and no
   other period of the tree starts there (E14-BIRTH-01 checks both); no engine marker is added.
   Request S4/U4 (components/Dasha.tsx): show such a start with the birth wall time (`birthWallParts`) and take its age
   from it. A view-level ΔUT1 correction was not added: it would move the UTC-anchored anniversaries off the birth wall
   time. `calendarAge` is not made lenient either: §9.6.2 defines it for date ≥ birth, and returning `0y 0m 0d` (or
   anything) for an earlier date would hide this very defect instead of fixing the row.
7. **`yearsMonths` threshold.** One calendar year, not 365 civil days (DESIGN's table says "≥ 365 d"); they differ only
   across a 29 February, where the prototype printed `in 0y 11m`.
8. **Countdown across midnight (ruled: SCOPE ruling 12, 2026-12-08).** DESIGN §2 has two clauses, "At one civil day or
   more, show `in 99 d` (civil days in the chart zone)" and "Under one day, show `in 2h 36m`". E14 fix round 1 read
   "under one day" as elapsed time (S < 86400 → clock), so 13 h 42 m across midnight read `in 13h 42m`. Fix round 3
   (review R2 #12) restored the prototype's reading, where the civil date decides (`in 1 d`). Ruling 12 returns to fix
   round 1's rule: under 24 h of elapsed time the clock form, at 24 h or more the civil days in the chart's clock
   ("`in 1 d` for an event 31 minutes away misinforms"). Landed 2026-12-08: in `formatCountdown` the clock-form
   condition is `S < 86_400 || c === 0 || c > 0 !== future`; in `formatLeft` the calendar form also needs
   `S >= 86_400`; the same two changes are in `oracle/py/dasha_format.py` (`format_countdown`, `format_left`); the
   CD-01 rows 2026-12-06 23:59, 2026-12-08 00:30 and 2026-12-08 10:47:59 read `10h 49m ago`, `in 13h 42m` / `13h 42m`
   and `in 23h 59m` / `23h 59m` (§9.6.3).
9. **Time left on the same date.** The prototype's `leftCal` prints `0d` for a period that ends later today;
   `formatLeft` prints the clock (`2h 36m`), so a running period never shows zero time left (as item 4).
10. **Whole minutes.** The prototype counts `(jd − NOW) × 1440` minutes and truncates, so float noise prints 08:42 as
    `2h 05m ago` and its `title` as `2h 05m 59s`; ε (§9.6.1) recovers the entered whole minute (`2h 06m ago`).

### 9.7 Keyboard navigation (WCAG 2.1.1, 2.4.7; APG roving tabindex)

- Each chart is one Tab stop (`role="grid"`-like composite, implemented as `role="group"` with `aria-roledescription="chart"`).
  Inside it, one cell is focusable at a time (roving `tabindex`).
- `sequential` mode (default): `→` or `↓` moves to the next cell in zodiacal order (North: house h+1; South/East: sign s+1),
  and `←` or `↑` to the previous. Wrap 12 → 1. `Home` goes to the lagna cell and `End` to the 7th from lagna. `1`..`9`, `0`, `-`, `=`
  jump to house/sign 1..12. `Enter` selects the cell, `Space` toggles the aspect display for its first graha, `Tab` steps into
  the cell's labels (each a button), and `Esc` returns to the cell and then clears the selection.
  Vectors: North focus h=12, `→` → h=1. South focus Pi (12), `→` → Ar (1). East focus Ar, `←` → Pi.
- `spatial` mode (South only): the arrow keys move on the 4×4 grid. If the target cell is in the centre block, continue in the same
  direction to the next perimeter cell. If off-grid, stay. Vectors: Ar (0,1) `↓` → Sc (3,1). Pi (0,0) `↑` → Pi. Cn (1,3) `←` → Aq (1,0).
  Ge (0,3) `→` → Ge. For North and East, `spatial` falls back to `sequential`, because nearest-neighbour rules on the diamond
  produced unintuitive jumps in the research experiment (`nav.py`).
- Global: `Ctrl/Cmd+1..4` switch the main tabs (Chart, Dasha, Panchanga, Ashtakavarga). `Ctrl/Cmd+K` opens the command palette
  (chart style, varga, script). `?` shows the shortcut sheet.

---

## 10. Component list and layout

React components (renderer). Each has a pure "model" function (props → render model) that is unit-tested without the DOM.

| component | responsibility | key props | model test |
|---|---|---|---|
| `AppShell` | title bar, left nav (Charts list, New chart), main tabs, status bar (ayanamsa, node type, settings summary) | — | — |
| `ChartInputForm` | name, date, time (with seconds), place search, tz override, LMT option | — | — |
| `ChartView` | chooses `NorthChart` / `SouthChart` / `EastChart` from `display.chartStyle` | `chart`, `varga`, `selection`, `overlay` | — |
| `NorthChart` | §5.1 geometry, §6 labels, §7 layout | `lagnaSign`, `bodies[]` | house/sign mapping, layout |
| `SouthChart` | §5.3 | same | cell mapping |
| `EastChart` | §5.4 | same | cell mapping |
| `ChartLabel` | §6.1 grammar + vector markers | `body`, `flags`, `script` | label string + marker list |
| `AspectLayer` | §9.2 lines | `aspects[]`, `anchors` | endpoints after shortening |
| `TransitLayer` | §9.4 | `transitBodies[]` | — |
| `VargaPair` | two `ChartView`s (default D1 + D9) with sync (§9.3), plus a varga picker for each side | `left`, `right` | sync mapping |
| `NakshatraWheel` | §9.5 | | angle mapping |
| `PlanetTable` | §8.1 | | column formatting |
| `DashaTable` | §8.2 treegrid | | current-period flags |
| `DashaTimeline` | §9.6 | `periods`, `now` | x mapping, durations |
| `PanchangaBlock` | §8.3 | | end-time formatting |
| `AshtakavargaGrid` | §8.4 (a)(b) | | invariants |
| `AshtakavargaChart` | §8.4 (c) using the chart components | | bands |
| `KarakaTable` | code, graha, within-sign longitude used | | — |
| `ChartTitle` | text block: chart name, varga name (e.g. "D9 Navāṃśa"), native, date/time/tz, place, lat/long, ayanamsa | | — |
| `Legend` | marker legend, line styles, palette chips | | — |
| `SettingsDialog` | all `display.*` keys with previews | | — |
| `HiddenDataTable` | visually hidden table equivalent of each chart (§12) | | — |

Main "Chart" tab layout (≥ 1280 px wide):
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Title bar / main tabs                                                    │
├───────────────┬──────────────────────────────┬───────────────────────────┤
│ Charts list   │ VargaPair: [D1 chart][D9]    │ PanchangaBlock (birth)    │
│ (saved files) │ (each 400 css px, square)    │ KarakaTable               │
│               ├──────────────────────────────┴───────────────────────────┤
│               │ PlanetTable (full width)                                 │
│               ├──────────────────────────────────────────────────────────┤
│               │ DashaTimeline (collapsed strip, "now" marker)            │
└───────────────┴──────────────────────────────────────────────────────────┘
```
Below 1280 px the right column moves under the charts. Below 900 px, `VargaPair` stacks vertically. Charts never render
smaller than 280 css px (labels at fontMin 9 viewBox units then remain ≥ 6.3 px. The zoom button and the hidden table are
the accessible alternatives). Chart titles render **outside** the 400×400 square for North, and inside the centre area for
South/East (the centre is otherwise empty there, matching common practice).

---

## 11. Visual tokens

### 11.1 Colour palettes (hex; contrast ratios computed by `contrast.py` with the WCAG 2.x relative-luminance formula)

| token | parchment-light | parchment-dark | hc-light | hc-dark |
|---|---|---|---|---|
| bg | #F6EFDF | #17130E | #FFFFFF | #000000 |
| surface | #FFFAF0 | #221C15 | #FFFFFF | #000000 |
| ink | #2A1F14 | #F2E8D5 | #000000 | #FFFFFF |
| inkMuted | #5A4632 | #CDBB9C | #1A1A1A | #E6E6E6 |
| line (chart strokes) | #6E5638 | #B39C78 | #000000 | #FFFFFF |
| accent (lagna marker, now marker) | #8C2F0E | #F3A15F | #7A0000 | #FFB070 |
| signNum | #7A4A12 | #E7B970 | #000000 | #FFFFFF |
| exalt | #1A5F28 | #7FD08F | #004D00 | #8CFF9E |
| debil | #A3201B | #FF8A80 | #8B0000 | #FF9C94 |
| retro | #6A2C91 | #D3A6F5 | #3D0066 | #E2C2FF |
| combust | #754B00 | #F2C14E | #4D3300 | #FFD966 |
| select | #1B4F9C | #8DB8FF | #0033A0 | #A8CCFF |
| transit | #0F6A73 | #6FD3DC | #00494F | #8CF2FA |
| hl (highlight fill) | #F5E4C0 | #3A2E1C | #FFE9A8 | #3D3000 |
| lagnaFill | = hl at 50% | = hl at 50% | #FFF4CC | #262000 |

### 11.2 Typography

The bundled faces are DESIGN.md §2.2's: woff2 files in `src/renderer/src/assets/fonts/` (SIL OFL 1.1, `OFL.txt`),
declared with `@font-face` in `src/renderer/src/styles/base.css` and split by `unicode-range` into latin and latin-ext
faces (Inter, Source Serif 4) or one Devanagari subset per weight (Noto Sans Devanagari).

| role | family stack (CSS token) | faces and weights | notes |
|---|---|---|---|
| UI, data and chart labels (Latin, IAST, figures) | `--font-ui`: Inter, Noto Sans Devanagari, `system-ui`, `sans-serif` | Inter variable (`opsz` 14–32, `wght` 100–900; 400 / 500 / 600 used): `inter-latin-opsz-normal-tnumfix.woff2`, `inter-latin-ext-opsz-normal.woff2` | The latin face is patched so that tabular figures leave the hyphen proportional (DESIGN.md §2.2, `tools/patch-inter.py`). The IAST letters other than ñ are in the latin-ext face (§11.5). |
| Display (names, dates, titles) | `--font-display`: Source Serif 4, Inter, Noto Sans Devanagari, `serif` | Source Serif 4 variable (`opsz` 8–60, `wght` 200–900; 400 / 500 used): `source-serif-4-latin-opsz-normal.woff2`, `source-serif-4-latin-ext-opsz-normal.woff2` | `font-optical-sizing: auto` (`.display`) |
| Devanagari | `--font-deva`: Noto Sans Devanagari, Inter, `sans-serif` | `noto-sans-devanagari-devanagari-{400,500,600}-normal.woff2` (static faces) | `[lang='sa-Deva']` sets it at 1.1em on a 1.5 line (matras need vertical room); inside SVG the size is inherited. |
| Numerals | tabular (`font-variant-numeric: tabular-nums` on `body`, inherited by SVG text) | | |

Sizes follow DESIGN.md §2.2 (data text never under 10 px, SCOPE I4); the chart label sizes of §7 are in viewBox units.
`font-kerning: normal`; no synthetic bold (`font-synthesis-weight: none`: every weight in use has a face); synthetic
oblique stays on (`font-synthesis-style: auto`: no italic face is bundled, and italic is a deliberate cue, §9.4).

The faces load from the app with no network (GOALS: offline; CSP `font-src 'self'`; `font-display: block`, so text waits
for its face and is laid out once). Every Devanagari label is a Sanskrit term, so Devanagari spans carry
`lang="sa-Deva"` and IAST spans carry `lang="sa-Latn"` (WCAG 3.1.2; DESIGN I8). English text is untagged (the document's
language). Changed 2026-12-09: this said `lang="hi"` (or `lang="sa"`), which the app no longer writes (`names.ts`
`langOf`).
- Changed 2026-12-09 (Wave 2A engine QA): this section named Noto Sans and Noto Serif (`@fontsource` packages) as the UI,
  heading and chart fonts. The app ships Inter, Source Serif 4 and Noto Sans Devanagari (DESIGN.md §2.2) and no Noto
  Sans or Noto Serif face.

### 11.3 Strokes, spacing, z-order

| element | stroke width (px, non-scaling) | colour |
|---|---|---|
| chart frame | 2.0 | line |
| inner chart lines / diagonals | 1.25 | line |
| South lagna slash | 1.5 | accent |
| selection outline | 2.0 | select |
| focus ring (keyboard) | 3.0, offset 2, plus a 1-px inner ring in bg (two-colour ring visible on any background) | select |
| aspect lines | §9.2 | select |
| label halo | 3.0 (`paint-order: stroke`) | bg |

Z-order (bottom → top): background, region fills (hl/lagnaFill/AV bands), aspect lines, chart lines, sign numbers, natal
labels, transit labels, markers, focus/selection outlines, popovers.

Spacing scale (css px): 4, 8, 12, 16, 24, 32. Panels have padding 16 and a gap of 16 between panels. Table row height ≥ 28
(target size, §12).

### 11.4 Contrast verification (vectors; ratio vs bg / vs surface / vs hl; all text tokens ≥ 4.5:1, WCAG 1.4.3 AA)

| palette | token | vs bg | vs surface | vs hl |
|---|---|---|---|---|
| parchment-light | ink | 14.05 | 15.47 | 12.83 |
| parchment-light | inkMuted | 7.78 | 8.56 | 7.10 |
| parchment-light | line | 6.01 | 6.62 | 5.49 |
| parchment-light | accent | 7.25 | 7.98 | 6.62 |
| parchment-light | signNum | 6.51 | 7.17 | 5.95 |
| parchment-light | exalt | 6.76 | 7.44 | 6.17 |
| parchment-light | debil | 6.59 | 7.26 | 6.02 |
| parchment-light | retro | 7.70 | 8.47 | 7.03 |
| parchment-light | combust | 6.63 | 7.31 | 6.06 |
| parchment-light | select | 6.93 | 7.63 | 6.33 |
| parchment-light | transit | 5.51 | 6.06 | 5.03 |
| parchment-dark | ink | 15.21 | 13.88 | 10.88 |
| parchment-dark | inkMuted | 9.85 | 8.98 | 7.05 |
| parchment-dark | line | 6.99 | 6.38 | 5.00 |
| parchment-dark | accent | 8.87 | 8.09 | 6.35 |
| parchment-dark | signNum | 10.19 | 9.29 | 7.29 |
| parchment-dark | exalt | 9.97 | 9.09 | 7.13 |
| parchment-dark | debil | 8.10 | 7.39 | 5.79 |
| parchment-dark | retro | 9.28 | 8.47 | 6.64 |
| parchment-dark | combust | 11.02 | 10.05 | 7.88 |
| parchment-dark | select | 9.18 | 8.38 | 6.57 |
| parchment-dark | transit | 10.59 | 9.66 | 7.58 |
| hc-light | ink | 21.00 | 21.00 | 17.47 |
| hc-light | accent | 11.49 | 11.49 | 9.56 |
| hc-light | exalt | 10.19 | 10.19 | 8.48 |
| hc-light | debil | 10.01 | 10.01 | 8.33 |
| hc-light | retro | 15.10 | 15.10 | 12.57 |
| hc-light | combust | 11.74 | 11.74 | 9.77 |
| hc-light | select | 10.60 | 10.60 | 8.82 |
| hc-light | transit | 10.16 | 10.16 | 8.46 |
| hc-dark | ink | 21.00 | 21.00 | 12.95 |
| hc-dark | accent | 11.70 | 11.70 | 7.21 |
| hc-dark | exalt | 16.91 | 16.91 | 10.43 |
| hc-dark | debil | 10.44 | 10.44 | 6.44 |
| hc-dark | retro | 13.39 | 13.39 | 8.26 |
| hc-dark | combust | 15.37 | 15.37 | 9.48 |
| hc-dark | select | 12.75 | 12.75 | 7.86 |
| hc-dark | transit | 16.20 | 16.20 | 9.99 |

The high-contrast palettes meet AAA 7:1 (WCAG 1.4.6) for every text token against bg/surface. Non-text graphics (chart lines,
focus ring, markers) are ≥ 3:1 (WCAG 1.4.11) in all palettes. A unit test MUST recompute these ratios from the token file and fail
on any text token below 4.5 against bg, surface, hl or lagnaFill (all palettes), or below 7.0 against bg and surface (hc palettes).
The 7:1 rule is NOT applied against `hl`: hc-dark `debil` on `hl` is 6.44 (and `accent` 7.21), so a test that also checked hl
at 7.0 would fail on the palette as specified. Text over `lagnaFill` (reviewer recomputation, hl blended 50% over bg for the
parchment palettes): minimum 5.29 (parchment-light transit), so AA holds there too.

Formula (WCAG 2.x): channel c' = c/255, lin = c' ≤ 0.04045 ? c'/12.92 : ((c'+0.055)/1.055)^2.4, L = 0.2126R + 0.7152G + 0.0722B,
ratio = (L_hi + 0.05)/(L_lo + 0.05).

### 11.5 Glyph coverage (vectors from the shipped woff2 cmaps)

Measured 2026-12-09 on the files in `src/renderer/src/assets/fonts/` (fontTools 4.69.1 `getBestCmap`; conjuncts shaped
with HarfBuzz 13.2.1 `hb-shape`). At run time the e2e reads the same cmaps straight from the woff2 files
(`test/e2e/lib/fonts.mjs` `woff2Cmap`).

| font file (code points in its cmap) | contains | does NOT contain |
|---|---|---|
| `inter-latin-opsz-normal-tnumfix.woff2` (230) | ASCII; ° ′ ″ · • – — − × ± ¼ ½ ¾ … ‘ ’ “ ” › ↑ ↓; ñ Ñ | the other IAST letters (latin-ext face); → ← ≥ ≤ ≠ ⇧ Δ │ ℞ ◆ ★ □ ○ ● △ ▲ ▼ ᴿ ⁺ ⁻; the zodiac symbols U+2648–2653; Devanagari |
| `inter-latin-ext-opsz-normal.woff2` (733) | ā ī ū ṛ ṝ ḷ ḹ ṅ ṭ ḍ ṇ ś ṣ ṃ ḥ and their capitals; ʳ | ñ and the punctuation and figures of the latin face; the symbols listed there |
| `source-serif-4-latin-opsz-normal.woff2` (231) | as the Inter latin face | as the Inter latin face |
| `source-serif-4-latin-ext-opsz-normal.woff2` (276) | as the Inter latin-ext face | as the Inter latin-ext face |
| `noto-sans-devanagari-devanagari-{400,500,600}-normal.woff2` (229 each, 128 of them in U+0900–097F) | all 61 Devanagari code points of the app's strings (अ … ह, the vowel signs, ं ः ़ ्, ० – ९), and । ॥ ऽ ॐ, U+200C, U+200D, U+25CC | Latin letters and figures (its only ASCII code point is the space), IAST, every symbol above |

Conjuncts: each of the 519 distinct Devanagari runs in the app's strings (string literals and JSX text of
`src/renderer/src`, `src/shared` and `src/engine`) shapes in all three weights with no `.notdef` and no dotted circle.
ङ्ग (मङ्गल, पिङ्गल), त्त (कृत्तिका, उत्तर, विंशोत्तरी), क्र (संक्रान्ति), ब्र and ह्म (ब्राह्म) are single conjunct glyphs
(`uni0919094D0917`, `uni0924094D0924`, `uni0915094D0930`, `uni092C094D0930`, `uni0939094D092E`); न्त (संक्रान्ति) is the half
form of न before त, and र्त (मुहूर्त) a reph. One run sets a visible virama inside the word: षड्बल, as ड् + ब, because the
face has no half form of ड and no ड्ब ligature; that is the usual printed form.

Consequences (normative):
- Markers ▲ ▼ □ are SVG paths (§6.1). ↑ and ↓ are in the Latin faces, but the dignity marks are still drawn as SVG
  symbols (plan-final D26), by rule rather than for want of a glyph. ℞ is in no bundled face; retrograde is the letter
  "R".
- → ← ≥ ≤ ≠ ⇧ Δ and the zodiac symbols are in no bundled face, so drawn text never uses them: it uses words or an SVG
  icon (the key caps' `arrowl` and `arrowr`). A character outside the cmaps would be drawn by a system face, which
  breaks offline, deterministic rendering. `NOT_IN_CMAP` in `test/e2e/lib/fonts.mjs` lists the ones that must never be
  drawn.
- Test: every code point of every rendered text is in the cmap of the bundled face the browser picks for it, walking
  the element's font-family stack and the faces' `unicode-range`s as the browser does (`verifyFonts`, run on every
  view, panel and dialog the e2e renders); the IAST set renders from the bundled UI and display faces (`verifyIast`).
  That covers what the e2e renders, not every string the UI can render.
- Strings that hold a code point of no bundled face, measured 2026-12-09 (string literals as above): engine and format
  invariant messages (`≥`, `≤`, `≠`, `Δ`, `←`: `src/shared/format.ts`, `src/shared/astro/kakshya.ts`,
  `src/engine/{ephemeris,ashtakavarga,jaimini}.ts`, `src/engine/dasha/expand.ts`), which report a programming error
  and are not view text; key-cap labels (`⇧ a week`, read as `aria-label` and tooltip); and three drawn strings,
  each a request to its owner: the unknown-time arcs `Cn 16°28′ → Cn 28°23′` (`BirthForm.tsx`, `planetFacts.ts`
  `arcText`) and a settings source note (`settingsMeta/points.ts`, `Rohiṇī → Āśleṣā`).
- Changed 2026-12-09 (Wave 2A engine QA): this section verified `noto-sans-*`, `noto-serif-devanagari-*` and
  `noto-serif-math-*` `.woff` files, which the app does not ship, and claimed ᴿ in the latin-ext face (no bundled face
  has it).

---

## 12. Accessibility (WCAG 2.2 AA baseline)

| requirement | implementation | SC |
|---|---|---|
| Text alternative for charts | Each chart `<svg role="group" aria-labelledby=title aria-describedby=summary>`. A `HiddenDataTable` (visually hidden, not `display:none`) lists every cell: "House 1 (Gemini): Lagna 16°20′" etc. A "Show as table" toggle makes it visible. | 1.1.1, 1.3.1 |
| Not colour-only | Markers are letters or shapes. AV bands have patterns plus a legend. The current dasha has a "now" chip. Selection has an outline plus fill. | 1.4.1 |
| Contrast | §11.4 | 1.4.3, 1.4.6 (hc), 1.4.11 |
| Keyboard | §9.7. Every pointer action has a keyboard equivalent. No keyboard trap in popovers (Esc closes and returns focus). | 2.1.1, 2.1.2 |
| Focus visible / not obscured | Two-colour focus ring (§11.3). Popovers never cover the focused element. | 2.4.7, 2.4.11 |
| Target size | Interactive chart targets are the whole region (≥ 47×47 viewBox units at 400 px). Label buttons get an invisible hit-rect of at least 24×24 css px. Table controls ≥ 24×24. | 2.5.8 |
| Language of parts | `lang` on Devanagari/IAST spans (§11.2) | 3.1.2 |
| Motion | No animation when `prefers-reduced-motion` or `display.a11y.reducedMotion = on`. Otherwise transitions ≤ 150 ms, opacity/outline only. | 2.3.3 |
| Live announcements | Aspect and selection changes go to one `aria-live="polite"` region, debounced 250 ms | 4.1.3 |
| Zoom | All charts are SVG. At 200% text zoom tables reflow and charts keep their aspect ratio. | 1.4.4, 1.4.10 |

---

## 13. Reference test vectors (consolidated)

Provenance labels: **[pub]** published or primary source. **[comp: script]** computed by me with the named research script.
**[derived]** follows directly from a rule in this spec (hand-checkable).

### 13.1 Formatting — §4.5 (19 rows) [comp: fmt2.py, cross-checked with pyswisseph.split_deg]. §9.6 time table (7 rows), durations (2; E14-DUR-07, §9.6.1), sub-day durations (2; E14-DUR-06, §9.6.1), ghaṭī (1) [derived]; the E14 vectors of §9.6.0 – §9.6.4 (E14-WALL, -DUR, -CAL, -AGE, -CD, -DAYS; `test/fixtures/external/E14.json`); the duration tolerance set (every MD of four systems and five AD cases under five year lengths) is checked on engine output.

### 13.2 Geometry and mapping

- North polygons, areas, centroids, sign anchors, label regions: §5.1 (12 rows) [comp: geom.py, layout.py]
- North sign-in-house and house-of-sign: §5.2 (4 + 6) [derived]
- South cell map (12) [pub: WIKI-K, PYJH map], East polygons and map (12) [pub: PYJH map + diagonals; comp: east.py for coordinates]
- Wheel points (8) [derived; checked numerically]
- Keyboard navigation (7) [derived]
- Sync mapping (3) [derived]
- Timeline x (1) [derived]

### 13.3 Example charts (placement in all three styles) [comp: chart.py — pyswisseph 2.10 with the project's SE data files,
`SIDM_LAHIRI`, flags `SWIEPH|SIDEREAL|SPEED`, ascendant from `houses_ex(..., b'W', FLG_SIDEREAL)`, **mean node**, Ketu = Rahu + 180°,
D9 sign = floor(lon·9/30) mod 12 + 1]

These test the **display pipeline** given engine output. In the TS tests, feed these longitudes and flags as a stub
`ChartResult`. The engine's own correctness is tested elsewhere.

**Chart A**: 2000-01-01 12:00:00 UT (JD 2451545.0), lat 28.6139 N, lon 77.2090 E. Ayanamsa 23.857092°. Lagna sign Ge (3).

| body | lon | display (sign-dms) | s | North h | South cell (row,col) | East region | nakshatra-pada | D9 | vargottama | retro |
|---|---|---|---|---|---|---|---|---|---|---|
| As | 76.338091 | 16°20′17″ Ge | 3 | 1 | (0,3) | Ge: top-left lower-left triangle | Ārdrā 3 | Aq | N | — |
| Su | 256.515696 | 16°30′56″ Sg | 9 | 7 | (3,0) | Sg: bottom-right upper-right triangle | Pūrvāṣāḍhā 1 | Le | N | N |
| Mo | 199.470529 | 19°28′13″ Li | 7 | 5 | (3,2) | Li: bottom-middle | Svātī 4 | Pi | N | N |
| Ma | 304.110080 | 04°06′36″ Aq | 11 | 9 | (1,0) | Aq: top-right lower-right triangle | Dhaniṣṭhā 4 | Sc | N | N |
| Me | 248.036054 | 08°02′09″ Sg | 9 | 7 | (3,0) | Sg | Mūla 3 | Ge | N | N |
| Ju | 1.399865 | 01°23′59″ Ar | 1 | 11 | (0,1) | Ar: top-middle | Aśvinī 1 | Ar | **Y** | N |
| Ve | 217.712566 | 07°42′45″ Sc | 8 | 6 | (3,1) | Sc: bottom-right lower-left triangle | Anurādhā 2 | Vi | N | N |
| Sa | 16.542441 | 16°32′32″ Ar | 1 | 11 | (0,1) | Ar | Bharaṇī 1 | Le | N | **Y** |
| Ra | 101.187424 | 11°11′14″ Cn | 4 | 2 | (1,3) | Cn: middle-left | Puṣya 3 | Li | N | Y (mean) |
| Ke | 281.187424 | 11°11′14″ Cp | 10 | 8 | (2,0) | Cp: middle-right | Śravaṇa 1 | Ar | N | Y (mean) |

Expected North rendering: sign numbers h1..h12 = 3 4 5 6 7 8 9 10 11 12 1 2. Cell contents (order §6.3): h1 [As], h2 [Ra],
h5 [Mo], h6 [Ve], h7 [Me, Su] (Me 248.04 < Su 256.52), h8 [Ke], h9 [Ma], h11 [Ju▢, Sa R ▼]. That is: Ju with the vargottama
square; Sa with R, and ▼ because Saturn is debilitated in Aries (BPHS Ch.3 v.49-50: Saturn exalted in Tula, debilitated in the
7th from it). The Ra/Ke R markers are hidden by default (§6.1). Expected South: lagna slash in cell (0,3). Expected East: lagna tint
on the Ge triangle. Mercury's combustion flag is engine-dependent (orbs from the dignity spec), so this vector does not assert it.

**Chart B**: 1990-06-15 03:30:00 UT (JD 2448057.6458333), lat 13.0827 N, lon 80.2707 E. Ayanamsa 23.723722°. Lagna sign Cn (4).

| body | lon | display | s | North h | South cell | East region | nakshatra-pada | D9 | vargottama | retro |
|---|---|---|---|---|---|---|---|---|---|---|
| As | 104.195536 | 14°11′43″ Cn | 4 | 1 | (1,3) | Cn middle-left | Puṣya 4 | Sc | N | — |
| Su | 60.063995 | 00°03′50″ Ge | 3 | 12 | (0,3) | Ge triangle | Mṛgaśirā 3 | Li | N | N |
| Mo | 316.920533 | 16°55′13″ Aq | 11 | 8 | (1,0) | Aq triangle | Śatabhiṣaj 4 | Pi | N | N |
| Ma | 347.059324 | 17°03′33″ Pi | 12 | 9 | (0,0) | Pi triangle (top-right upper-left) | Revatī 1 | Sg | N | N |
| Me | 41.358560 | 11°21′30″ Ta | 2 | 11 | (0,2) | Ta triangle (top-left upper-right) | Rohiṇī 1 | Ar | N | N |
| Ju | 82.085505 | 22°05′07″ Ge | 3 | 12 | (0,3) | Ge triangle | Punarvasu 1 | Ar | N | N |
| Ve | 24.633871 | 24°38′01″ Ar | 1 | 10 | (0,1) | Ar top-middle | Bharaṇī 4 | Sc | N | N |
| Sa | 270.325349 | 00°19′31″ Cp | 10 | 7 | (2,0) | Cp middle-right | Uttarāṣāḍhā 2 | Cp | **Y** | **Y** |
| Ra | 285.989354 | 15°59′21″ Cp | 10 | 7 | (2,0) | Cp | Śravaṇa 2 | Ta | N | Y (mean) |
| Ke | 105.989354 | 15°59′21″ Cn | 4 | 1 | (1,3) | Cn | Puṣya 4 | Sc | N | Y (mean) |

Expected North: sign numbers h1..h12 = 4 5 6 7 8 9 10 11 12 1 2 3. Contents: h1 [As, Ke], h7 [Sa R ▢, Ra], h8 [Mo], h9 [Ma],
h10 [Ve], h11 [Me], h12 [Su, Ju]. (Saturn is in its own sign, Capricorn. The own-sign marker is off by default.)

### 13.4 Layout — §7.5 (14 numbered vectors + a 4×12 summary table) [comp: layout2.py, east.py]

### 13.5 Tables

- AV invariants: BAV totals 48/49/39/54/56/52/39, SAV 337 (8 values) [comp: sum of PYJH tables]. Band boundaries 31/30/25/24 →
  A/B/B/C (4) [derived from BPHS Ch.72 v.3-5].
- Vimshottari "current": with periods [JD 100, 200) and [200, 300): now = 200 → second period. now = 199.999999 → first.
  now = 300 → none in this list (2+1) [derived].
- Karana slot names: k=1 Kiṃstughna, k=2 Bava, k=8 Viṣṭi, k=9 Bava, k=57 Viṣṭi, k=58 Śakuni, k=59 Catuṣpada, k=60 Nāga (8) [derived
  from §2.4, matches PYJH list order].
- Tithi names: t=15 Pūrṇimā, t=16 Pratipadā (Kṛṣṇa), t=30 Amāvāsyā, t=1 Pratipadā (Śukla) (4) [derived].

### 13.6 Contrast — §11.4 (38 rows) [comp: contrast.py]. Glyph coverage — §11.5 (5 rows) [comp: woffcmap.py, devcov.py]

---

## 14. Open items / UNVERIFIED (must stay settings or be confirmed before being called "traditional")

1. East Indian lagna marking convention (§5.4). Odia, Sri Lankan, and Kerala layouts (§5.5).
2. North Indian sign-number position, inner vs outer (§5.1).
3. South "mirrored" (PYJH "irregular") regional usage (§5.3).
4. Hindi marker letters व (vakrī) and अ (asta) (§6.1). Hindi abbreviations for special points (§2.5).
5. JH's exact table/longitude text format (`jh` style) and special-point abbreviations Md/Gk (§2.5, §4.4).
6. "End = next start − 1 day" practice in other software (§8.2). `extended-24h` panchanga time convention (§3).
7. Sūrya Siddhānta verse number for the time units (content verified, number not).
8. BPHS chapter numbers are from the archive.org English edition. Santhanam's print numbering was checked only for Ch.26 and Ch.66-72 titles.
9. Duration y-m-d decomposition (§9.6.1) is a display convention.
10. Software-layout norms (Jagannatha Hora, Parashara's Light, Kala): no first-party documentation could be fetched. Conventions
    are taken from PYJH (a JH-following implementation) and a JH fan site. Parashara's Light and Kala marker conventions could not be
    verified at all, so no feature here depends on them.

---

## Review log

Adversarial review, 2026-12-06. Reviewer scripts are in `$SCRATCH/research/rev_display/`:
`charts.py`, `fmt.py`, `edge.py`, `lay.py`, `con.py`, `cov2.py`.

**Re-verified with no change needed**
- Chart A and Chart B: every longitude, the ayanamsa, the lagna and the retro flags. Recomputed with pyswisseph 2.10 and the
  project's SE files (`charts.py`), with an exact match to 6 dp. All nakshatra-pada, D9, North-house and South-cell entries were
  re-derived by hand.
- All 19 rows of §4.5, in both modes. Checked against `swe.split_deg` (`fmt.py`) and against `swephlib.c` `swe_split_deg`,
  which was read line by line.
- No double within 200 ulps below any k·30 gives `trunc(x/30)` ≠ k−1 (`edge.py`).
- §7.5: an independent re-implementation of §7.2–7.4 (`lay.py`) reproduced the 4×12 summary and all 14 numbered vectors exactly.
- §11.4: all 38 contrast ratios reproduced (`con.py`).
- §5.1 and §5.4: geometry, areas and centroids re-derived by hand.
- East corner sign assignment re-checked in the PyJHora 5.0.6 `chart_styles.py` corner-cell code. For example `'2/1'`: Gemini is
  bottom-left and Taurus top-right. The diagonal runs from the frame corner to the inner corner.
- PyJHora `south_indian_irregular_chart_2d_map` and `default_chart_type` re-checked in the source.
- Wikipedia "Kundali (astrology)" re-fetched: South, East and North facts confirmed.
- BPHS (archive.org edition) re-read: Ch.8 v.1-9, Ch.26 v.2-5, Ch.32 v.1-2 and v.13-17, Ch.36 v.38-39 note, Ch.45 v.3-7,
  Ch.46 v.12-15, Ch.66 v.13-15, Ch.72 v.1-5. The quotes match.
- Wheel, timeline, duration, ghaṭī, sync and keyboard vectors recomputed by hand.

**Changes**
1. §4.1 rule 3: the claim that the engine gives Punarvasu for `93.33333333333333` was wrong. The engine formula
   `floor(λ·27/360)` in jaimini-misc.md (exactness rule) evaluates `93.33333333333333·27` to exactly 2520.0, which gives
   **Puṣya 1**. Under truncation the string reads `03°19′59″ Cn`, so truncation does not keep strings and nakshatras consistent
   either. The rationale is rewritten: truncation is the default because of the SE default, sign safety, and the astro-core.md
   §1.4 MUST. Rounding stays a non-default preference.
2. §4.4 `decimal`: `trunc(lon·1e6)/1e6` printed `30.000000` for the double just below 30°, because the product rounds up. A guard
   `if n/1e6 > lon: n −= 1` is added, with 5 vectors (validated on 600,000 random values: the shown value never exceeds lon).
3. §4.6: the property test used `k·30 − 1e−7` with k = 0, which is negative. SE `swe_split_deg` returns sign −1 for negative
   input, so the comparison would mismatch. Both sides now receive `norm360(lon)`. Also noted: pyswisseph returns the integer
   seconds in the fraction slot in ROUND mode, while the C source returns 0, so the fraction is compared only in truncate mode.
4. §9.2: the live-region example "Saturn aspects houses 3, 7, 10 (Leo, Aquarius, Taurus)" did not fit any Saturn position or
   lagna: the 3rd from Leo is Libra. It is replaced by two derived vectors.
5. Glyph coverage: three UI strings used code points missing from every bundled font (checked by parsing the WOFF cmaps), so the
   spec's own §11.5 build test would have failed. They are U+2192 `→` (panchanga "→ next value" and timeline "now →"), U+2502
   `│` (prastāra rekhā) and U+2265/2264 `≥ ≤` (band legend). They are replaced with ASCII, words or SVG, and the §11.5 table
   is updated.
6. §11.4: the hc unit test was ambiguous. Checking 7:1 against `hl` fails (hc-dark debil on hl = 6.44). The test now states
   which backgrounds it checks. Text on lagnaFill was also checked (minimum 5.29).
7. §2.5: added the `MK/PK` karaka label, which the engine's `sevenMatruPutraSame` scheme (jaimini-misc.md) emits but the table
   lacked.
8. §2.5 avasthas: jaimini-misc.md §11 puts Deeptadi out of scope, so the `deeptadi` option had no engine value. It MUST now be
   hidden until an engine spec defines it. Labels are keyed by value, not by index, because translations order the nine names
   differently.
9. §7.5 invariant: "inside R shrunk by pad" is false for slanted edges, where the horizontal inset of 3 is about 2.12
   perpendicular, so a test written with polygon offsetting would fail. The invariant is restated with the chord rule.
10. §6.3: the within-cell order for varga charts was undefined. It now uses the engine's `vargaDeg` (vargas.md §1.4), with
    vectors. Ke and Ju in D9 Aries order differently under `vargaDeg` and under D1 longitude.

**Still open (not settled by this review)**
- Deeptadi name order differs between translations. The archive.org edition order is kept and the labels are keyed by value
  (Santhanam's print was not checked).
- Inner vs outer North sign-number position, East lagna marking, and the Odia layout remain UNVERIFIED settings, as §14 says.

**Implementation review (2026-12-06)**
11. §4.1 truncation also covers decimal numbers outside the angle formatter. The combustion distance, the Jaimini
    in-sign advancement, the dasha balance and the elapsed % used `toFixed`, which rounds: 29.99996° became
    "30.0000" and 9.996° became "10.00". They now use `formatTruncated` (`src/shared/format.ts`).
12. Chart time zone. Instants of a chart are shown in the IANA zone only when the resolved offset came from that
    zone's rules (`offsetSource` `iana`, `iana-choice` or `iana-zoneLmt`). For `birthplaceLmt` (the default for
    pre-standard-time births, astro-core §4.4) and `fixedOffset`, they are shown at the resolved fixed offset,
    labelled with the offset ("LMT +05:08:50" for LMT). Before this change, Delhi 1850-03-10 06:00 was displayed as 06:44:32. The
    day panchanga uses `DayPanchanga.civilOffset` in the same way (panchanga Review log R1).
    For `territoryLegal` see astro-core §4.4 LM-10 "Display of other dates" (orchestrator ruling R9, 2026-12-08): a
    chart's later dates are shown on the clock the birthplace kept then, which the engine gives as
    `TimeResolution.birthplaceClock`; the renderer only formats it. Landed 2026-12-08 (item 21), and widened by
    ruling 11 to every zone-mode chart whose clock over time is not simply its IANA zone (LMT-era births included).
13. Reopening a saved chart. The input is recomputed with the current settings. If the settings differ from the
    saved snapshot, `SAVED_SETTINGS_DIFFER` lists the differing leaf paths. If the time resolution differs from
    `SavedChartFile.resolved` (instant, offset or offset source), `SAVED_RESOLUTION_DIFFERS` is shown. Neither
    difference is replaced silently.
14. Render errors. Each view renders inside an error boundary. A throw shows an error banner with "Try again" in
    place of that view, and switching tab or chart resets it. A second boundary around the app keeps a failure
    from blanking the window. Day navigation uses validated civil-date arithmetic (`shiftCivilDate`) and refuses a
    malformed or impossible date.

**Hotfix review (2026-12-07)**
15. Duration tolerance (§9.6). The exact floors printed engine durations one unit short: a 7-year Ketu MD showed
    `6y 11m 30d`, because D is a difference of two JDs and comes out as 6.999999999999624 years under the sidereal year.
    Under the sidereal, Gregorian and tropical years this hit many rows (4 of the 10 Vimśottarī MD rows of the Delhi 2000
    test chart under the sidereal year); the Julian and sāvana years happened to be exact. D now gets ε = 10⁻⁶ d and each
    quotient 10⁻⁹, with the remainders clamped, and periods under one day print in clock units instead of `0y 0m 0d`.
16. Upapada label (§2.5, §6.2). The overlay always labelled A12 as UL. Under `jaimini.arudha.upapadaHouse = byLagnaParity`
    with an even lagna the engine's Upapada is A2, so the chart marked the wrong pada as UL and disagreed with the Jaimini
    view. The UL code now follows the engine's `arudhas.ulHouse`, and the other pada keeps its own code (A12 is in the
    label set); the Jaimini pada table marks the Upapada row "(UL)".

**Integration leftovers (2026-12-08)**
17. §2.5 avasthas: item 8's condition is met. jaimini-misc.md §11.3 (E7c) defines the Dīptādi states and the engine always
    computes `ChartResult.avasthas.deeptadi`, so the text no longer says the `deeptadi` choice MUST be hidden; it is offered,
    and its labels are the engine's `DeeptadiState` names, because `jaimini.avastha.deeptadiScheme` decides the state set.
18. Dasha citations: `display §9.6.0` / `§9.6.1` in src/engine/dasha/calendarYear.ts, src/engine/dasha/common.ts and
    src/shared/types/dashas.ts now name this file's §9.6 (Dasha timeline) and say that the numbered subsections are plan
    E14's delta for it, kept in docs/spec/redesign/E14.md until it is merged here (as src/shared/format.ts already did).
19. §2.5 avasthas, the code side of item 17 (recorded so that the gap is visible): the settings catalogue
    (`src/renderer/src/model/settingsMeta/display.ts`, `avastha.kind`) offered only `baladi` and `jagradadi`, and
    the comment on `avastha` in `src/shared/types/display.ts` said that `deeptadi` MUST be hidden. Both were requested
    from their owners: the catalogue gains the option `deeptadi`, label "Dīptādi", after `jagradadi`; the comment
    becomes "display §2.5: offered; labels are the engine's DeeptadiState names (jaimini-misc §11.3)". Both halves
    landed 2026-12-08: the settings catalogue offers `deeptadi`, "Dīptādi", after `jagradadi`, and the comment on
    `avastha` in `src/shared/types/display.ts` was reworded as above.

**Integration leftovers, round 3 (2026-12-08, orchestrator)**
20. §9.6: plan E14's delta (`docs/spec/redesign/E14.md`, "Delta for display.md §9.6") is merged as its "Merge
    instructions" say. The three H2 duration bullets of §9.6 ("Duration formatting", "Tolerance", "Periods shorter
    than one day"; item 15) are replaced by the single "Durations, calendar differences, countdowns, time left, elapsed
    share" bullet, and §9.6.0 – §9.6.5 follow the time formatting vectors, with their numbers, verbatim. The H2 vectors
    are kept as E14-DUR-07 (days input D = 4000.5) and E14-DUR-06 (sub-day periods), which §13.1 now names; the H2
    epsilon rule is superseded by §9.6.1's single ε (§9.6.5 item 1). So every `display §9.6.x` citation in `src/`,
    `test/`, `oracle/` and the specs now resolves in this file; E14.md keeps a pointer and its "Not for merge"
    requests. §14 item 9 now points at §9.6.1. Open: §9.6.5 item 8 (countdown across midnight) still asks for an
    orchestrator ruling; the code comments that still say "kept in docs/spec/redesign/E14.md until INT merges it"
    remain true as a pointer (E14.md says where the text went) and are left to their owners.

**Orchestrator rulings 9, 11 and 12 (2026-12-08)**
21. §9.6.0, §9.6.3, §9.6.5 item 8 (SCOPE rulings 9, 11 and 12):
    - A birthplace clock is a third wall zone, `{kind: 'clock', segments}` (`TimeResolution.birthplaceClock`, set by
      the engine on a zone-mode chart whose clock over time is not simply its IANA zone). `chartWallZone` and the
      renderer's `chartZone` take it first, before the drift and IANA rules. An instant reads its segment
      (`clockSegmentAt`). fixedOffset and LMT-mode charts keep one clock. The renderer's model/time.ts gains `zoneAt`
      (the segment at an instant as a plain zone) and `spanZone` (a plain zone when one segment holds a whole span).
      `wallParts`, `birthWallParts` and `zoneAbbr` read the segment. The TimeBar shows the zone of the segment at the
      instant. The Daśā "Times" fact names that zone when the tree and today lie in one segment; otherwise it reads
      "Times on the birthplace clock" and lists the clocks in its title.
    - The daśā calendar zone follows the same clock (dashas §1.2.2, vector E14-CY-12).
    - Countdowns: under 24 h of elapsed time the clock form, from 24 h the civil days. E14-CD-01 rows 6 to 8 were
      re-derived (§9.6.3), and item 8 is ruled.
    - The code comments that said "kept in docs/spec/redesign/E14.md until INT merges it" now cite this file's §9.6.x.
      They are in src/shared/format.ts, src/shared/types/dashas.ts, src/engine/dasha/common.ts,
      src/engine/dasha/calendarYear.ts, oracle/py/dasha_format.py, oracle/tests/test_dasha_format.py,
      test/dasha/e14-external.test.ts and the E14.json `$comment`. Item 18's wording is superseded.
    - Review of 2026-12-08: `spanZone`, `zoneAbbr` and the time bar's zone took a clock's segment at the raw millisecond,
      `wallParts` at the nearest one, so within one ulp of a segment start they could disagree. All read it at the
      nearest millisecond now (§9.6.0); E14-CD-01's derivation note now gives row 6 as S = 38 940 s (10 h 49 min).

**Orchestrator rulings 12 and 13 (2026-12-08)**
22. §9.6.0, §9.6.3 (SCOPE rulings 12 and 13):
    - An iṣṭakāla whose offset came from the zone's rules is a zone chart: `chartWallZone` and the renderer's
      `chartZone` give it the IANA zone, so its sunrise and later dates follow the clock the place kept, as the IK-8 note
      reads them. Before, the views read the sunrise on the birth's offset: Omaha 1883-11-18 + 20 ghaṭī (`zoneLmt`)
      07:20:21 for the note's 07:29:45, Niort 1911-03-10 + 59 ghaṭī 06:31:33 for 06:40:54 (regression cases).
    - The birthplace-clock passage names the third case of LM-10 "Which charts" with ruling 13's look-back: a birth
      whose shown instants, from the look-back bound on, reach the LMT era (dashas §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS`).
    - A pinned birth's own second (`BIRTH_SEGMENT_MS`) is no clock the birthplace kept: `keptClockSegments` leaves it
      out for the Daśā "Times" title (`clockNames`, `birthplaceClockTitle` in model/time.ts) and for `spanZone`'s
      one-segment test. The pinned Belfast clock's title is pinned in test/regression/chart-zone-lmt.test.ts.
    - §9.6.3: the civil days of a countdown are the chart clock's; a committed pair (Belfast's clock against
      Europe/London across the end of Irish summer time 1916) in TS and the oracle.
