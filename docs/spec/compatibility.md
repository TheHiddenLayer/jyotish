# Spec: Compatibility — natal Kuja dosha and North-Indian Aṣṭakūṭa matching

Status: research spec (authoritative for implementation). Topic owner: `compatibility` (plan E11; files
`src/engine/kuja.ts`, `src/engine/matching.ts`, `src/engine/dumpExt/matching.ts`, `src/shared/settings/matching.ts`,
`src/shared/types/matching.ts`; independent oracle `oracle/py/matching.py`).

Scope:
- (K) **Kuja dosha**, a natal single-chart fact: Mars's house from the Lagna, the Moon and Venus, tested against a house
  set, with every named cancellation listed as a sourced rule. There is deliberately **no** single yes/no "Manglik"
  field (plan PF E11 item 1).
- (A) **Aṣṭakūṭa** (the eight kūṭas of Muhūrta Cintāmaṇi 6.21, total 36) between a bride and a groom, from the two
  Moons only.
- (D) **Doṣas and their exceptions** (nāḍī, bhakūṭa, gaṇa, kuja), each listed separately with sourced rule IDs. They
  are **never** folded into the total.

Not in scope: the South-Indian 10/12-porutham system (Raman's *Muhurtha* uses it; deferred by North Star §2.25),
rajju and vedha, varga-kūṭa (MC 6.36), name-nakṣatra matching (Vasiṣṭha, MC 6.37 commentary), interpretation.

Every rule here is a deterministic function of: the sidereal longitudes of the Moon, Mars, Venus, Jupiter, Mercury
and (through the navāṃśa-lord strength test) the seven grahas; the sidereal Lagna; the bhāva-chalit placement
(astro-core §5.3); and the settings in §0.4. All of these come from the chart computed by `computeChart`.

---------------------------------------------------------------------------------------------------

## 0. Conventions, sources, notation

### 0.1 Source abbreviations (used in every citation)

| Key | Source | How it was consulted |
|---|---|---|
| MC | Rāma Daivajña, *Muhūrta Cintāmaṇi* (1600 CE), Vivāha-prakaraṇa (ch. 6). Verse numbers follow MC-KDJ. | Through the three editions below. A verse is cited as "MC 6.n". |
| MC-KDJ | *Muhūrta Cintāmaṇi* with the Sanskrit commentary *Pīyūṣadhārā* of Govinda Daivajña and the Hindi commentary *Pītāmbarā* of Kedāradatta Jośī, Motilal Banarsidass, Delhi, 1979. Page numbers are the printed ones. | Full djvu text read: archive.org item `muhurta-chintamani-kedar-datt-joshi`, file `Muhurta Chintamani - Kedar Datt Joshi_djvu.txt` (pp. 306, 320–358). The *Pīyūṣadhārā* quotes *Daivajña-manohara* (DM) for the point division of every kūṭa, and Nārada, Vasiṣṭha, Kaśyapa, Garga, Atri, Śārṅgadhara and the *Jaganmohana*. Those are cited as "DM in MC-KDJ p. n". |
| MC-MAH | *Muhūrta Cintāmaṇi* with the Bhāṣāṭīkā of Mahīdhara Śarmā, Lakṣmī Veṅkaṭeśvara Press, Kalyan, 1905. | djvu text read: archive.org item `wopb-muhurta-chintamani-bhashatika-commentary-by-mahidh`. Used to corroborate the MC 6.22 and 6.27–28 point divisions. |
| MC-SHU | *Muhūrta Cintāmaṇi* with the Bhāṣā-ṭīkā of Kālindīkānta Śukla, Hanumāndās Gayāprasād, Gorakhpur, 1933. | djvu text read: archive.org item `NAYo_muhurta-chintamani-with-bhasha-tika-by-pt.-kalindikanta-shukla-1933-hanumandasa-`. Searched for the Kuja verses (not found). |
| RAMAN-M | B. V. Raman, *Muhurtha or Electional Astrology*, 1st edition, Bangalore, 1948 (printed at the Mir Power Printing Press). | djvu text read: archive.org item `in.ernet.dli.2015.128092` (Digital Library of India). Pages 82–100 (kūṭas; Kuja dosha pp. 98–100). Pages 78–81 are missing from the text layer. |
| TIWARI | Prof. Basistha Tiwari, *Analysis of Marriage through Astrology*, Sagar Publications, New Delhi (year not printed in the scan), ch. 14 "Marriage Match-Making", pp. 146–167. | djvu text read: archive.org item `1050-jyotish-books-with-siderial-zodiac`, file `Analysis of marriage through astrology_Basistha Tiwari_djvu.txt`. Contains printed ready-reckoner tables (Varna, Vashya, Graha Maitri, Gana, Bhakoot) and two case studies with birth data and printed totals. Some tables are unreadable in the OCR (Tara, Yoni). |
| TRIVEDI | Mridula Trivedi, T. P. Trivedi and R. Asthana, *An Insight into Kuja Dosha: Marital Maladies and Remedies* (publisher not legible in the scan). | djvu text read: same archive.org item, file `Kuja dosha_Trivedi_djvu.txt`. Preface; pp. 23–24, 36–37, 103–107. It quotes the Kuja verses in Devanāgarī with translations. The authors argue against most cancellations. |
| BPHS | *Bṛhat Parāśara Horā Śāstra*, tr. G. C. Sharma (Sagar) | archive.org item `ParasharaHoraSastra` (same text as jaimini-misc §0.1). Ch. 3 v. 55 (naisargika relations), ch. 4 vv. 6–24 (signs; vv. 17–20 the Sagittarius and Capricorn halves). |
| MAITREYA | Saravali / Maitreya astrology software documentation, "Asta Koota" pages (CC BY-SA 4.0, last modified 2017-10-30) | Pages read 2026-12-07: `saravali.github.io/astrology/koota_*.html` (varna, vashya, dina, yoni, gana, rasi, nadi). Third-party software documentation: corroborating only. |
| PYJHORA | PyJHora (Python port aiming at Jagannatha Hora), AGPL | Source read, never executed: `src/jhora/horoscope/match/compatibility.py` from the mirror `alyssNitin/PyJHora`, commit `79acd2a` (`YoniArray`, `yoni_mappings`, `gana_array`, `VarnaArray`, the vasya functions). Third-party software: corroborating only. |
| OJ | onlinejyotish.com, "Marriage matching" articles (vashya-kootam, yoni-kootam, kuja-dosha-nivarana) | Pages read 2026-12-07. Secondary web source: corroborating only. |
| SWE | Swiss Ephemeris via pyswisseph 2.10.03 (`swe.calc_ut`, `FLG_SWIEPH|FLG_SIDEREAL`, `SIDM_LAHIRI`), files `resources/ephe` | Used only to turn printed birth data (TIWARI case studies) into Moon longitudes, in a throwaway script outside this repository. Never this repository's code. |

Labels: **[VERIFIED]** means the statement was read in the source named. **UNVERIFIED** means it was not confirmed in
a primary source. **[IMPL]** means an implementation convention chosen here where the sources are silent (for example
boundary inclusivity). **VERIFY** (plan PF E11) marks a rule shown to the user as "variant (source: …)": every Kuja
cancellation and every doṣa exception carries it until VER-010 / VER-011 pass.

### 0.2 Numeric conventions

All numeric conventions of jaimini-misc §0.2 and astro-core §1.4 apply. In particular:

- `norm`, `signIndex(λ) = floor(norm(λ)/30)`, `degInSign(λ) = norm(λ) − 30·signIndex(λ)` (astro-core §1.4). A
  longitude exactly on a boundary belongs to the **later** segment (half-open intervals `[lo, hi)`).
- Pada index `q = floor(norm(λ) * 108 / 360)` (multiply first), nakṣatra `nak = floor(q / 4)` (0 = Aśvinī …
  26 = Revatī; Abhijit never occurs), pada `q mod 4 + 1`, navāṃśa sign `q mod 12` (jaimini-misc §10.1).
- Inclusive counting: "count from A to B" in a cycle of N is `((B − A) mod N) + 1`, in 1..N.
- Sign ids `Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi` = indices 0..11. "Even sign" means an even sign **number**
  (Ta, Cn, Vi, Sc, Cp, Pi = indices 1, 3, 5, 7, 9, 11), as in jaimini-misc §0.2.
- Planet ids `Su Mo Ma Me Ju Ve Sa`. Sign lords (single Parāśarī lords, jaimini-misc §1): Ar Ma, Ta Ve, Ge Me,
  Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju. Scorpio and Aquarius use Mars and Saturn (no
  co-lords) **[IMPL]**: MC names a single lord per sign throughout (MC 6.32 examples Ar–Sc and Cp–Aq as
  "ekādhipatya").
- Naisargika relation `nat[p][q] ∈ {F, N, E}`: the table of jaimini-misc §3.1 (BPHS 3.55). It is directional.
  "Mutual friends" means `nat[p][q] = F` **and** `nat[q][p] = F`.
- Kūṭa points are multiples of 0.5 and are exactly representable in binary64. Totals are exact sums; there is no
  rounding anywhere in this spec.
- Roles: **bride** (kanyā, strī) and **groom** (vara, puruṣa) are explicit inputs (UX-031). Every directional table
  below is written **rows = bride, columns = groom**.

### 0.3 Rule-ID conventions

- Kūṭa rule IDs: `KOOTA-<NAME>-<VARIANT>` (§2).
- Doṣa IDs: `DOSHA-NADI`, `DOSHA-BHAKOOT`, `DOSHA-GANA`, `DOSHA-KUJA` (§3).
- Exception IDs: `<DOSHA>-X-<NAME>` (§3). Kuja cancellation IDs: `KUJA-X-<NAME>` (§4.4).
- Each rule has one canonical **source string** (given in its table). The engine emits it verbatim; the UI shows
  "variant (source: <source string>)".

### 0.4 Settings introduced by this spec

All keys live in the `calc` settings unit `matching` (`src/shared/settings/matching.ts`). The `matching` group was
added whole at defaults epoch 1 (C1), so every key below is covered by `UPGRADES[1].added = [{key: 'matching'}]` and
needs no further `UPGRADES`, `DEFAULT_CHANGES` or `REMOVED` entry (src/shared/settings/schema.ts header; D21, D37). No
behaviour existed before (the seams returned `undefined` / threw), so the defaults are also the behaviour-preserving
values.

| Key | Values (default first) | Schema | Section |
|---|---|---|---|
| `matching.kuja.houseSet` | `lagneVyaye` \| `dhaneVyaye` \| `union` | enum (exists) | 4.1 |
| `matching.kuja.houseBasis` | `wholeSign` \| `chalit` | enum (exists) | 4.2 |
| `matching.kuja.references` | subset of `As`, `Mo`, `Ve`; default `['As','Mo','Ve']` | enumArray, min 1 (exists) | 4.3 |
| `matching.kuja.cancellations` | subset of the §4.4 catalog values; default `['houseSign','leoAquarius','ownExalt','yutiJupiterMoon','jupiterMercury']` | enumArray, min 0 (new) | 4.4 |
| `matching.ashtakoota.varnaSame` | `full` \| `half` | enum (new) | 2.1 |
| `matching.ashtakoota.taraDirection` | `both` \| `brideToGroom` | enum (new) | 2.3 |
| `matching.ashtakoota.ganaTable` | `pitambara` \| `daivajnaManohara` \| `transposed` | enum (new) | 2.6 |
| `matching.doshas.nadiExceptions` | subset of `rashiAikya`, `nakshatraAikya`, `padaBheda`; default all three | enumArray, min 0 (new) | 3.1 |
| `matching.doshas.bhakootExceptions` | subset of the eight §3.2 values; default all eight | enumArray, min 0 (new) | 3.2 |
| `matching.doshas.ganaExceptions` | subset of `lordsMaitri`, `garga`, `rashiAikya`; default all three | enumArray, min 0 (new) | 3.3 |

Enum-array semantics **[IMPL]**: a set. The order of the stored array is ignored; every output lists rules in
**catalog order** (the row order of the section's table). A duplicate entry is invalid input: the settings schema
(`enumArray`, checked by the engine's settings validation) rejects it ("duplicate entries"), and the oracle's
`settings()` raises for the same input, so neither implementation computes with it.

No setting is offered for the Vashya class split, the Vashya table, the Yoni table or the Varna sign scheme; see
§10 items 2–5 for why (no second sourced reading that fits the shipped tables, or a reading the North Star rules out).

Settings catalogue (`src/renderer/src/model/settingsMeta/matching.ts`): `matching.kuja.cancellations` and the three
`matching.doshas.*` lists are flagged unverified (the VERIFY label of §0.1, gates VER-010 and VER-011, §11). The keys
whose readings §10 records as disputed list each position with its source: `houseSet`, `houseBasis`, `references`
(§10 items 12–14), `varnaSame`, `taraDirection`, `ganaTable` (items 1, 5, 6), `bhakootExceptions` (nāḍī-śuddhi for
every exception, the verse's two friendship clauses, or alone; mutual or plain friendship of the sign lords; strong
and friendly or friendly navāṃśa lords: items 8–10, 22) and `ganaExceptions` ("and" or "or": item 11). Each help
text states the adopted reading as a reading, with its source.

---------------------------------------------------------------------------------------------------

## 1. The Moon profile of a partner

Every kūṭa reads only the partner's **Moon** (plan PF E11 item 2). From the chart's sidereal Moon longitude
`λ = chart.bodies.Mo.lon`:

```
s     = signIndex(λ)                        // 0..11   (equals bodies.Mo.sign)
d     = degInSign(λ)                        // [0, 30) (equals bodies.Mo.degInSign)
q     = floor(norm(λ) * 108 / 360)          // 0..107
nak   = floor(q / 4)                        // 0..26   (equals bodies.Mo.nakshatra index)
pada  = q mod 4 + 1                         // 1..4
nav   = q mod 12                            // navāṃśa sign of the Moon (equals the D9 sign of Mo)
lord  = LORD[s]                             // Moon-sign lord (rāśīśa)
navLord = LORD[nav]                         // navāṃśa lord (aṃśeśa)
```

`varna(s)`, `vashya(s, d)`, `yoni(nak)`, `gana(nak)`, `nadi(nak)` come from the tables below. The profile is part of
the output (§7) so that the UI can show each kūṭa's basis without recomputing anything (D24).

Float note **[IMPL]**: `s` comes from `signIndex(λ)` and `nak`, `pada`, `nav` from `q`. For a longitude within one
ulp of a sign boundary the two may disagree. Both implementations use exactly these formulas, so they agree with
each other, and `MATCH_NEAR_BOUNDARY` (§5.1) fires for any such Moon.

### 1.1 Per sign: lord, Varna, Vashya class

| s | Sign | Lord | Varna (MC 6.22) | Vashya class (§2.2) |
|---|---|---|---|---|
| 0 | Ar | Ma | Kshatriya | Chatushpada |
| 1 | Ta | Ve | Vaishya | Chatushpada |
| 2 | Ge | Me | Shudra | Manava |
| 3 | Cn | Mo | Brahmin | Jalachara |
| 4 | Le | Su | Kshatriya | Vanachara |
| 5 | Vi | Me | Vaishya | Manava |
| 6 | Li | Ve | Shudra | Manava |
| 7 | Sc | Ma | Brahmin | Keeta |
| 8 | Sg | Ju | Kshatriya | `d < 15`: Manava; `d ≥ 15`: Chatushpada |
| 9 | Cp | Sa | Vaishya | `d < 15`: Chatushpada; `d ≥ 15`: Jalachara |
| 10 | Aq | Sa | Shudra | Manava |
| 11 | Pi | Ju | Brahmin | Jalachara |

Varna: **[VERIFIED MC 6.22]** "dvijā jhaṣālikarkaṭāḥ tato nṛpā viśo 'ṅghrijāḥ": Pi, Sc, Cn Brahmin; then (Ar, Le, Sg)
Kshatriya; (Ta, Vi, Cp) Vaishya; (Ge, Li, Aq) Shudra; Piyushadhara gloss, MC-KDJ p. 330. Same list
**[VERIFIED TIWARI p. 147]**. Rank: Brahmin 4 > Kshatriya 3 > Vaishya 2 > Shudra 1. (Water / fire / earth / air =
B / K / V / S, North Star §2.25.)

### 1.2 Per nakṣatra: Yoni, Gaṇa, Nāḍī

| nak | Nakṣatra | Yoni (MC 6.25–26) | Gaṇa (MC 6.29) | Nāḍī (MC 6.34) |
|---|---|---|---|---|
| 0 | Ashvini | Horse | Deva | Adi |
| 1 | Bharani | Elephant | Manushya | Madhya |
| 2 | Krittika | Sheep | Rakshasa | Antya |
| 3 | Rohini | Serpent | Manushya | Antya |
| 4 | Mrigashira | Serpent | Deva | Madhya |
| 5 | Ardra | Dog | Manushya | Adi |
| 6 | Punarvasu | Cat | Deva | Adi |
| 7 | Pushya | Sheep | Deva | Madhya |
| 8 | Ashlesha | Cat | Rakshasa | Antya |
| 9 | Magha | Rat | Rakshasa | Antya |
| 10 | Purva Phalguni | Rat | Manushya | Madhya |
| 11 | Uttara Phalguni | Cow | Manushya | Adi |
| 12 | Hasta | Buffalo | Deva | Adi |
| 13 | Chitra | Tiger | Rakshasa | Madhya |
| 14 | Swati | Buffalo | Deva | Antya |
| 15 | Vishakha | Tiger | Rakshasa | Antya |
| 16 | Anuradha | Deer | Deva | Madhya |
| 17 | Jyeshtha | Deer | Rakshasa | Adi |
| 18 | Mula | Dog | Rakshasa | Adi |
| 19 | Purvashadha | Monkey | Manushya | Madhya |
| 20 | Uttarashadha | Mongoose | Manushya | Antya |
| 21 | Shravana | Monkey | Deva | Antya |
| 22 | Dhanishtha | Lion | Rakshasa | Madhya |
| 23 | Shatabhisha | Horse | Rakshasa | Adi |
| 24 | Purva Bhadrapada | Lion | Manushya | Adi |
| 25 | Uttara Bhadrapada | Cow | Manushya | Madhya |
| 26 | Revati | Elephant | Deva | Antya |

- Yoni **[VERIFIED MC 6.25–26, MC-KDJ pp. 333–334]**: aśva (Aśvinī, Śatabhiṣā), mahiṣa (Svātī, Hasta), siṃha
  (Dhaniṣṭhā, P.Bhādrapadā), gaja (Bharaṇī, Revatī), meṣa (Puṣya, Kṛttikā), vānara (Śravaṇa, P.Āṣāḍhā), nakula
  (U.Āṣāḍhā; Abhijit is the other, never used here), sarpa (Rohiṇī, Mṛgaśirā), mṛga (Jyeṣṭhā, Anurādhā), śvan (Mūla,
  Ārdrā), mārjāra (Punarvasu, Āśleṣā), mūṣaka (Maghā, P.Phalgunī), vyāghra (Viśākhā, Citrā), go (U.Phalgunī,
  U.Bhādrapadā). Same mapping **[VERIFIED TIWARI p. 150; PYJHORA `yoni_mappings`; RAMAN-M p. 83]**.
- Gaṇa **[VERIFIED MC 6.29, MC-KDJ p. 337]**: Rākṣasa = Maghā, Āśleṣā, Dhaniṣṭhā, Jyeṣṭhā, Mūla, Śatabhiṣā, Kṛttikā,
  Citrā, Viśākhā; Manuṣya = the three Pūrvas, the three Uttaras, Rohiṇī, Bharaṇī, Ārdrā; Deva = the other nine. Same
  lists **[VERIFIED TIWARI p. 153; PYJHORA `_find_gana`]**.
- Nāḍī **[VERIFIED MC 6.34, MC-KDJ p. 349]**: Ādi = Jyeṣṭhā, Mūla, U.Phalgunī, Hasta, Ārdrā, Punarvasu, Śatabhiṣā,
  P.Bhādrapadā, Aśvinī; Madhya = Puṣya, Mṛgaśirā, Citrā, Anurādhā, Bharaṇī, Dhaniṣṭhā, P.Āṣāḍhā, P.Phalgunī,
  U.Bhādrapadā; Antya = Svātī, Viśākhā, Kṛttikā, Rohiṇī, Āśleṣā, Maghā, U.Āṣāḍhā, Śravaṇa, Revatī. Same lists
  **[VERIFIED TIWARI p. 158; RAMAN-M pp. 91–92 (Vāta / Pitta / Śleṣma)]**.

---------------------------------------------------------------------------------------------------

## 2. Aṣṭakūṭa

**[VERIFIED MC 6.21]** "varṇo vaśyaṃ tathā tārā yoniś ca grahamaitrakam / gaṇamaitraṃ bhakūṭaṃ ca nāḍī caite
guṇādhikāḥ": the eight kūṭas carry 1, 2, …, 8 guṇas in that order (DM in MC-KDJ p. 329: "nāḍībhede guṇā aṣṭau …
varṇa ekaḥ prakīrtitaḥ"). Maxima: varna 1, vashya 2, tara 3, yoni 4, grahaMaitri 5, gana 6, bhakoot 7, nadi 8;
sum 36.

`ashtakoota(bride, groom, settings)` returns, for each kūṭa in that order, `{max, points, basis, ruleId}`. `basis`
is a plain-ASCII string in the format given per kūṭa, always **bride first**. The renderer may map the ASCII names to
display names; it never recomputes (D24).

Notation: `b` = bride's profile, `g` = groom's profile (§1).

### 2.1 Varna (max 1)

**[VERIFIED MC 6.22]** "varasya varṇato 'dhikā vadhūr na śasyate budhaiḥ": a bride of higher varṇa than the groom is
not commended. DM (MC-KDJ p. 330): "eko guṇaḥ sadṛg-varṇe tathā varṇottame vare / hīnavarṇe vare śūnyaṃ, ke 'py
āhuḥ sadṛśe dalam" — 1 guṇa when the varṇas are equal or the groom's is higher; 0 when the groom's is lower; some give
half for equal varṇas. Same rule and the printed 4×4 table **[VERIFIED TIWARI p. 148]**; **[VERIFIED MC-MAH]**.

```
rb = rank(varna(b.s)), rg = rank(varna(g.s))
points = rg > rb ? 1 : rg < rb ? 0 : (varnaSame == 'full' ? 1 : 0.5)
```

| bride \ groom | Brahmin | Kshatriya | Vaishya | Shudra |
|---|---|---|---|---|
| Brahmin | 1 / ½ | 0 | 0 | 0 |
| Kshatriya | 1 | 1 / ½ | 0 | 0 |
| Vaishya | 1 | 1 | 1 / ½ | 0 |
| Shudra | 1 | 1 | 1 | 1 / ½ |

(diagonal: `full` / `half`). Rule IDs: `KOOTA-VARNA-MC` (`full`), `KOOTA-VARNA-MC-HALF` (`half`).
Basis: `"<varna(b)>/<varna(g)>"`, e.g. `"Shudra/Brahmin"`.

### 2.2 Vashya (max 2)

Classes **[VERIFIED BPHS 4.17–18½]** "Dhanu … is biped in first half. Its second half is quadruped" and
**[VERIFIED BPHS 4.19–20]** "Makar … Its first half is quadruped and its second half footless, moving in water"; the
five-class list with exactly these halves **[VERIFIED TIWARI p. 148]** (Chatushpada: Ar, Ta, Sg 2nd half, Cp 1st half;
Dwipada/Manava: Ge, Vi, Li, Sg 1st half, Aq; Jalachara: Cn, Cp 2nd half, Pi; Vanachara: Le; Keeta: Sc);
**[VERIFIED OJ vashya-kootam]** the same. Half boundary: `d < 15` is the first half, `d ≥ 15` the second
**[IMPL, half-open]**. `vashya(s, d)` is the last column of §1.1.

Points, rows = bride class, columns = groom class **[VERIFIED TIWARI p. 148]** (printed as "for a <class> male, a
<class> female gets n", all 25 cells), identical to **[OJ vashya-kootam]**:

| bride \ groom | Chatushpada | Manava | Jalachara | Vanachara | Keeta |
|---|---|---|---|---|---|
| Chatushpada | 2 | 1 | 1 | 0 | 1 |
| Manava | 1 | 2 | 0.5 | 0 | 1 |
| Jalachara | 1 | 0.5 | 2 | 1 | 1 |
| Vanachara | 0 | 0 | 1 | 2 | 0 |
| Keeta | 1 | 0 | 1 | 0 | 2 |

Reading TIWARI's sentences into the table: "For Dwipada male … Keet female gets 0" is the cell bride Keeta / groom
Manava = 0; "For Keet male … Dwipada female 1" is bride Manava / groom Keeta = 1. The table is symmetric except this
Manava–Keeta pair, so Vashya is directional (INV-040). Rule ID `KOOTA-VASHYA-5CLASS`. Basis:
`"<class(b)>/<class(g)>"`, e.g. `"Manava/Keeta"`.

MC 6.23 itself uses a relational scheme (DM, MC-KDJ p. 331: mutual sakhya 2; vaśya with vaira 1; vaśya with bhakṣya ½;
vaira or bhakṣya 0) that does not define a 5×5 class table; it is recorded in §10 and not implemented. Its commentaries
class the signs whole, with no half-sign split (human: Ge, Vi, Li; water: Cn, Cp, Aq, Pi); that reading is not a split
of the classes above (§10 item 4). The table above is VERIFY-gated under VER-011.

### 2.3 Tara (max 3)

**[VERIFIED MC 6.24, MC-KDJ pp. 332–333]** "kanyarkṣād varabhaṃ yāvat kanyābhaṃ varabhād api / gaṇayen
navahṛc-cheṣe trīṣv-adri-bham asat smṛtam": count from the bride's nakṣatra to the groom's, and from the groom's to
the bride's; divide by 9; a remainder of 3, 5 or 7 is bad. DM (MC-KDJ p. 333): one direction good and the other bad →
1½ guṇa; both good → 3; neither good → 0. The MC author deliberately does not count the janma tārā (remainder 1) as
bad, although Nārada does (Piyushadhara p. 333). Same rule **[VERIFIED TIWARI p. 149]**.

```
c_bg = ((g.nak − b.nak) mod 27) + 1          // 1..27
c_gb = ((b.nak − g.nak) mod 27) + 1
r_bg = ((c_bg − 1) mod 9) + 1                // 1..9; "remainder 0" is 9 (Parama-mitra)
r_gb = ((c_gb − 1) mod 9) + 1
both:          points = (r_bg ∈ {3,5,7} ? 0 : 1.5) + (r_gb ∈ {3,5,7} ? 0 : 1.5)
brideToGroom:  points = r_bg ∈ {1,3,5,7} ? 0 : 3
```

`taraDirection = 'brideToGroom'` is Kaśyapa's rule quoted in the Piyushadhara (MC-KDJ p. 332): "gaṇayet
kanyakādhiṣṇyād āvṛttyā varajanmabham / janma-tri-pañca-saptarkṣaṃ hitvānyarkṣaṃ śubhapradam" — count only from the
bride's star to the groom's; janma, 3rd, 5th and 7th are excluded.

**Score 0 is unreachable under `both`** (proof): let `a = (g.nak − b.nak) mod 27`. Then `r_bg − 1 = a mod 9` and,
because 27 ≡ 0 (mod 9), `r_gb − 1 = (−a) mod 9`. Hence `r_gb ≡ 2 − r_bg (mod 9)` with values in 1..9:

| r_bg | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| r_gb | 1 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 |
| points | 3 | 3 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 |

The bad set {3, 5, 7} maps into {8, 6, 4}, so at most one direction is bad and `points ∈ {1.5, 3}` (INV-040 allows
{0, 1.5, 3}). Under `brideToGroom`, `points ∈ {0, 3}`. Rule IDs `KOOTA-TARA-BOTH`, `KOOTA-TARA-BRIDE-TO-GROOM`.
Basis (both settings): `"<r_bg>/<r_gb>"`, e.g. `"3/8"`.

### 2.4 Yoni (max 4)

**[VERIFIED MC 6.26, MC-KDJ p. 334]** the seven great-enemy pairs (one per pāda of the verse): Horse–Buffalo,
Lion–Elephant, Sheep–Monkey, Mongoose–Serpent, Deer–Dog, Cat–Rat, Tiger–Cow. DM (MC-KDJ p. 335) grades the relation:
same yoni 4, friendly 3, neutral (svabhāva) 2, inimical 1, great enemy 0.

The 14×14 cell values come from **[PYJHORA `YoniArray`]**, which equals the **[MAITREYA koota_yoni]** table in every
cell except two (§10 item 2). No printed classical 14×14 table was read (the TIWARI p. 151 table is unreadable in the
OCR); the table is VERIFY-gated under VER-011. Order: Horse, Elephant, Sheep, Serpent, Dog, Cat, Rat, Cow, Buffalo,
Tiger, Deer, Monkey, Mongoose, Lion. The table is **symmetric** (INV-040), so rows/columns need no role:

| | Hor | Ele | She | Ser | Dog | Cat | Rat | Cow | Buf | Tig | Dee | Mon | Mgs | Lio |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Horse | 4 | 2 | 2 | 3 | 2 | 2 | 2 | 1 | 0 | 1 | 1 | 3 | 2 | 1 |
| Elephant | 2 | 4 | 3 | 3 | 2 | 2 | 2 | 2 | 3 | 1 | 2 | 3 | 2 | 0 |
| Sheep | 2 | 3 | 4 | 2 | 1 | 2 | 1 | 3 | 3 | 1 | 2 | 0 | 3 | 1 |
| Serpent | 3 | 3 | 2 | 4 | 2 | 1 | 1 | 1 | 1 | 2 | 2 | 2 | 0 | 2 |
| Dog | 2 | 2 | 1 | 2 | 4 | 2 | 1 | 2 | 2 | 1 | 0 | 2 | 1 | 1 |
| Cat | 2 | 2 | 2 | 1 | 2 | 4 | 0 | 2 | 2 | 1 | 3 | 3 | 2 | 1 |
| Rat | 2 | 2 | 1 | 1 | 1 | 0 | 4 | 2 | 2 | 2 | 2 | 2 | 1 | 2 |
| Cow | 1 | 2 | 3 | 1 | 2 | 2 | 2 | 4 | 3 | 0 | 3 | 2 | 2 | 1 |
| Buffalo | 0 | 3 | 3 | 1 | 2 | 2 | 2 | 3 | 4 | 1 | 2 | 2 | 2 | 1 |
| Tiger | 1 | 1 | 1 | 2 | 1 | 1 | 2 | 0 | 1 | 4 | 1 | 1 | 2 | 1 |
| Deer | 1 | 2 | 2 | 2 | 0 | 3 | 2 | 3 | 2 | 1 | 4 | 2 | 2 | 1 |
| Monkey | 3 | 3 | 0 | 2 | 2 | 3 | 2 | 2 | 2 | 1 | 2 | 4 | 3 | 2 |
| Mongoose | 2 | 2 | 3 | 0 | 1 | 2 | 1 | 2 | 2 | 2 | 2 | 3 | 4 | 2 |
| Lion | 1 | 0 | 1 | 2 | 1 | 1 | 2 | 1 | 1 | 1 | 1 | 2 | 2 | 4 |

Checks (unit-tested): symmetric; diagonal 4; a cell is 0 **iff** the pair is one of the seven MC 6.26 enemy pairs.
Rule ID `KOOTA-YONI-14`. Basis: `"<yoni(b)>/<yoni(g)>"`, e.g. `"Cat/Deer"`.

### 2.5 Graha Maitri (max 5)

Uses **only** the naisargika table (INV-060; North Star §2.25), between `b.lord` and `g.lord`.
**[VERIFIED MC 6.27–28]** with the DM division (MC-KDJ p. 336; **[VERIFIED MC-MAH]**): same lord or mutual friends 5;
friend + neutral 4; both neutral 3; friend + enemy 1; neutral + enemy ½; both enemies 0.

```
if b.lord == g.lord: points = 5, rel = "same"
else: x = nat[b.lord][g.lord], y = nat[g.lord][b.lord]          // each F, N or E
      points = {FF:5, FN:4, NN:3, FE:1, NE:0.5, EE:0}[unordered pair {x, y}]
      rel = x + "/" + y
```

Resulting table (symmetric; equal to the printed ready-reckoner **[VERIFIED TIWARI p. 152]** in all 49 cells that the
OCR preserves — the Mercury row lost one "5"):

| bride lord \ groom lord | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| Su | 5 | 5 | 5 | 4 | 5 | 0 | 0 |
| Mo | 5 | 5 | 4 | 1 | 4 | 0.5 | 0.5 |
| Ma | 5 | 4 | 5 | 0.5 | 5 | 3 | 0.5 |
| Me | 4 | 1 | 0.5 | 5 | 0.5 | 5 | 4 |
| Ju | 5 | 4 | 5 | 0.5 | 5 | 0.5 | 3 |
| Ve | 0 | 0.5 | 3 | 5 | 0.5 | 5 | 5 |
| Sa | 0 | 0.5 | 0.5 | 4 | 3 | 5 | 5 |

Rule ID `KOOTA-MAITRI-NAISARGIKA`. Basis: `"<b.lord>/<g.lord> <rel>"`, e.g. `"Me/Ma N/E"`, `"Ve/Ve same"`.

### 2.6 Gana (max 6)

**[VERIFIED MC 6.30, MC-KDJ pp. 338–340]** "nija-nija-gaṇa-madhye prītir atyuttamā syād amara-manujayoḥ sā
madhyamā … asura-manujayoś cen mṛtyur eva … danuja-vibudhayoḥ syād vairam": same gaṇa best; Deva–Manuṣya middling;
Rākṣasa–Manuṣya death; Rākṣasa–Deva enmity. Kaśyapa (quoted p. 338): a Rākṣasa groom with a Manuṣya or Deva bride
gives enmity, the reverse gives death — so the tables are directional and a Rākṣasa **groom** is the lesser evil.

`ganaTable` (rows = bride gaṇa, columns = groom gaṇa):

`pitambara` (DEFAULT) — the *Pītāmbarā* cakra, MC-KDJ p. 340 ("puruṣa deva, strī manuṣya: 6; puruṣa manuṣya, strī
deva: 5; puruṣa rākṣasa, strī deva: 1; same gaṇa 6; otherwise 0"), identical to the printed ready-reckoner
**[VERIFIED TIWARI p. 154]** and confirmed by TIWARI case study 24 (§12, vector E11-TOTAL-02):

| bride \ groom | Deva | Manushya | Rakshasa |
|---|---|---|---|
| Deva | 6 | 5 | 1 |
| Manushya | 6 | 6 | 0 |
| Rakshasa | 0 | 0 | 6 |

`daivajnaManohara` — DM as quoted in MC-KDJ p. 338: "ṣaḍ guṇā guṇasādṛśye, pañca syuḥ sura-mānuṣe [groom Deva,
bride Manuṣya], nāryāṃ devo naraḥ puṃsaś catvāro vā guṇās trayaḥ [bride Deva, groom Manuṣya: 4 or 3],
deva-rākṣasayoḥ śūnyaṃ tathaiva nara-rakṣasoḥ, puṃso rakṣogaṇo yatra nāryāṃ devo 'tha naraḥ guṇau dvau kramataś
caiko [groom Rākṣasa: bride Deva 2, bride Manuṣya 1]". The "4 or 3" is resolved to **4** as printed in
**[VERIFIED TIWARI p. 153]** (Tiwari's prose follows DM exactly, with 4):

| bride \ groom | Deva | Manushya | Rakshasa |
|---|---|---|---|
| Deva | 6 | 4 | 2 |
| Manushya | 5 | 6 | 1 |
| Rakshasa | 0 | 0 | 6 |

`transposed` — the `pitambara` table with the roles swapped, as in **[PYJHORA `gana_array`]** ("Transposed in
V3.1.1") and **[MAITREYA koota_gana]**:

| bride \ groom | Deva | Manushya | Rakshasa |
|---|---|---|---|
| Deva | 6 | 6 | 0 |
| Manushya | 5 | 6 | 0 |
| Rakshasa | 1 | 0 | 6 |

Rule IDs `KOOTA-GANA-PITAMBARA`, `KOOTA-GANA-DM`, `KOOTA-GANA-TRANSPOSED`. Basis: `"<gana(b)>/<gana(g)>"`, e.g.
`"Deva/Rakshasa"`.

### 2.7 Bhakoot (max 7)

**[VERIFIED MC 6.31, MC-KDJ p. 340]** "mṛtyuḥ ṣaṣṭhāṣṭake jñeyo 'patyahānir navātmaje / dvirdvādaśe nirdhanatvaṃ
dvayor anyatra saukhyakṛt": 6/8 death, 9/5 loss of progeny, 2/12 poverty; otherwise happiness. DM: 7 guṇas for a
good rāśi-kūṭa ("sapta sad-rāśikūṭake", p. 329). The Pītāmbarā 12×12 cakra (p. 341) and the printed ready-reckoner
**[VERIFIED TIWARI p. 158]** give 7 for 1/1, 3/11, 4/10, 7/7 and 0 for 2/12, 5/9, 6/8 (Tiwari's Leo–Taurus cell is
an outlier, §10 item 15).

```
c_bg = ((g.s − b.s) mod 12) + 1, c_gb = ((b.s − g.s) mod 12) + 1
points = c_bg ∈ {2, 12, 5, 9, 6, 8} ? 0 : 7
```

Symmetric. Rule ID `KOOTA-BHAKOOT-MC`. Basis: `"<c_bg>/<c_gb>"`, e.g. `"6/8"`, `"1/1"`.

### 2.8 Nadi (max 8)

**[VERIFIED MC 6.34]** "dampatyor ekanāḍyāṃ pariṇayanam asan, madhyanāḍyāṃ hi mṛtyuḥ": the same nāḍī for both is
bad (and the middle one fatal). DM: 8 guṇas for different nāḍīs ("nāḍībhede guṇā aṣṭau").

```
points = b.nadi == g.nadi ? 0 : 8
```

Rule ID `KOOTA-NADI-MC`. Basis: `"<nadi(b)>/<nadi(g)>"`, e.g. `"Adi/Adi"`. The exceptions of MC 6.37 never change
these points; they are listed under the nāḍī doṣa (§3.1).

### 2.9 Total, partial flag, threshold

- `total = Σ points` over the eight kūṭas, in kūṭa order (exact). `max = 36`.
- `partial = true` in this pass. The Vashya, Yoni and Gana tables and the Nāḍī and Bhakūṭa exception lists have not
  passed VER-011, so the total renders as partial (North Star §2.25, CAN-061). `partial` is a constant of the engine,
  not a setting; VER-011 flips it in a later change.
- Threshold: `threshold = {value: 18, meets: total >= 18, meetsVaries}` (`meetsVaries`, and `totalVaries` beside
  `total`, §5.2.1), labelled a **convention**. Sources: Pītāmbarā on MC 6.38
  (MC-KDJ p. 358: 18–20 guṇas fit for marriage, 20–30 excellent); **[VERIFIED TIWARI p. 147]** "if match-making
  scores up to 17 marks it should be rejected. Marks from 18 to 25 are termed as average". 18 itself meets the
  threshold (closed bound; both sources include 18).
- Doṣas never change `total` or `meets` (plan PF E11 item 2).

---------------------------------------------------------------------------------------------------

## 3. Doṣas and their exceptions

`doshas` is always the four entries below, in this order: `DOSHA-NADI`, `DOSHA-BHAKOOT`, `DOSHA-GANA`, `DOSHA-KUJA`.
Each is `{ruleId, present, basis, exceptions}`. `present` is `true` or `false`, except that `DOSHA-KUJA` has `null`
(**undetermined**) when the unknown birth time of a partner could change the answer (§3.4). When `present` is false, `exceptions` is
`[]`. Otherwise (true, or null), `exceptions` lists **every enabled exception** of that doṣa in catalog order as
`{ruleId, source, applies}`, whether it applies or not, so the user sees what was checked. `applies` is `true` or
`false`, except that the two `DOSHA-KUJA` rows have `null` (undetermined) under the condition of §3.4. An exception
never changes `present`, and nothing here changes a kūṭa score. There is no combined verdict.

Helpers:

```
lordsFriendly(p, q) = (p == q) or (nat[p][q] == F and nat[q][p] == F)      // same planet or mutual friends
nadiShuddhi        = b.nadi != g.nadi
```

### 3.1 Nāḍī doṣa (`DOSHA-NADI`)

`present = b.nadi == g.nadi`. Basis = the nadi kūṭa basis (`"Adi/Adi"`).

**[VERIFIED MC 6.37, MC-KDJ pp. 354–355]** "rāśy-aikye ced bhinnam ṛkṣaṃ dvayoḥ syān nakṣatraikye rāśi-yugmaṃ
tathaiva / nāḍīdoṣo no gaṇānāṃ ca doṣo, nakṣatraikye pādabhede śubhaṃ syāt".

| Setting value | Rule ID | applies when | Source string |
|---|---|---|---|
| `rashiAikya` | `NADI-X-RASHI-AIKYA` | `b.s == g.s and b.nak != g.nak` | `Muhurta Chintamani 6.37` |
| `nakshatraAikya` | `NADI-X-NAKSHATRA-AIKYA` | `b.nak == g.nak and b.s != g.s` | `Muhurta Chintamani 6.37` |
| `padaBheda` | `NADI-X-PADA-BHEDA` | `b.nak == g.nak and b.s == g.s and b.pada != g.pada` | `Muhurta Chintamani 6.37` |

Piyushadhara examples (p. 355): Śatabhiṣā with P.Bhādrapadā pādas 1–3 (both Aquarius) for the first; P.Bhādrapadā
pādas 1–3 (Aquarius) with pāda 4 (Pisces) for the second; Bharaṇī pāda 1 (groom) with pāda 2 (bride) for the third
(the gloss reads "rāśyaikye nakṣatraikye ca yadi caraṇabhedaḥ", hence the same-sign condition). Keśavārka's
Kṛttikā–Rohiṇī (both Taurus) illustrates the first.

### 3.2 Bhakūṭa doṣa (`DOSHA-BHAKOOT`)

`present = bhakoot.points == 0` (c_bg ∈ {2, 12, 5, 9, 6, 8}). Basis = the bhakoot kūṭa basis.

**[VERIFIED MC 6.32, MC-KDJ pp. 341–346]** "prokte duṣṭabhakūṭake pariṇayas tv ekādhipatye śubho, 'tho
rāśīśvara-sauhṛde 'pi gadito nāḍy-ṛkṣa-śuddhir yadi, anyarkṣe 'ṃśapayor balitva-sakhite nāḍy-ṛkṣa-śuddhau tathā,
tārā-śuddhi-vaśena rāśi-vaśatā-bhāve nirukto budhaiḥ". **Every** bhakūṭa exception also requires nāḍī-śuddhi
(different nāḍīs): Piyushadhara p. 343 "tathāsaty api nāḍīdoṣaḥ sarvathā tyājya eva", quoting the Saptarṣi-mata
"sadā nāśayaty ekanāḍīsamājo bhakūṭādikān sapta bhedān praśastān"; the worked example Aśvinī–Hasta (both Ādi) is
rejected "even with all guṇas" (p. 345). So every row below is `nadiShuddhi and <condition>`. TIWARI p. 157 item 2
makes nāḍī-śuddhi alone a rectification of the bhakūṭa doṣa; that reading is not adopted (§10 item 22).

| Setting value | Rule ID | condition (in addition to `nadiShuddhi`) | Source string |
|---|---|---|---|
| `ekadhipatya` | `BHAKOOT-X-EKADHIPATYA` | `b.lord == g.lord` | `Muhurta Chintamani 6.32` |
| `rashishaMaitri` | `BHAKOOT-X-RASHISHA-MAITRI` | `b.lord != g.lord` and mutual friends | `Muhurta Chintamani 6.32` |
| `amsheshaMaitri` | `BHAKOOT-X-AMSHESHA-MAITRI` | `lordsFriendly(b.navLord, g.navLord)` | `Vasishtha (Jaganmohana) in Muhurta Chintamani 6.32 commentary` |
| `amsheshaBalaMaitri` | `BHAKOOT-X-AMSHESHA-BALA-MAITRI` | `lordsFriendly(b.navLord, g.navLord)` and `strong(b.navLord, bride chart)` and `strong(g.navLord, groom chart)` | `Muhurta Chintamani 6.32` |
| `taraShuddhi` | `BHAKOOT-X-TARA-SHUDDHI` | `r_bg ∈ {2,4,6,8,9}` and `r_gb ∈ {2,4,6,8,9}` (§2.3) | `Muhurta Chintamani 6.32` |
| `rashiVashya` | `BHAKOOT-X-RASHI-VASHYA` | `vashya.points == 2` | `Muhurta Chintamani 6.32 (reading of Tiwari)` |
| `mitraShadashtaka` | `BHAKOOT-X-MITRA-SHADASHTAKA` | 6/8 and the pair is one of {Sc–Ar, Ta–Li, Cn–Sg, Pi–Le, Cp–Ge, Vi–Aq} | `Jaganmohana in Muhurta Chintamani 6.32 commentary` |
| `shubhaDvirdvadasha` | `BHAKOOT-X-SHUBHA-DVIRDVADASHA` | 2/12 and the pair is one of {Pi–Ar, Ta–Ge, Cn–Le, Vi–Li, Sc–Sg, Cp–Aq} | `Vasishtha and Kashyapa (Jaganmohana) in Muhurta Chintamani 6.32 commentary` |

Readings:

- `ekadhipatya`: Piyushadhara p. 342: "ṣaṣṭhāṣṭake meṣa-vṛścikayos tulā-vṛṣayor vā, dvirdvādaśe makara-kumbhayoḥ,
  navapañcame tv ekādhipatyābhāvaḥ" (Ar–Sc and Ta–Li in 6/8, Cp–Aq in 2/12; never in 5/9). Raman: "When the Rasis
  are owned by one planet or if the lords of the two Rasis happen to be friends, the evil … gets cancelled"
  **[VERIFIED RAMAN-M p. 85]**.
- `rashishaMaitri`: Piyushadhara p. 342 examples Pi–Le (6/8), Ar–Sg (5/9), Pi–Ar (2/12) — in each the lords are
  **mutual** naisargika friends (Ju–Su, Ma–Ju, Ju–Ma). "Sauhṛda" is read as mutual friendship **[IMPL]**; one-sided
  friendships are covered only through `mitraShadashtaka` (§10 item 9). **[VERIFIED TIWARI p. 157 item 1]**.
- `amsheshaMaitri` / `amsheshaBalaMaitri`: the verse's third pāda requires the navāṃśa lords to be strong *and*
  friendly ("balitvaṃ ca … uccādisthitatvena, sakhitā parasparamaitrī, te ubhe ced bhavataḥ; sakhitāyām
  upalakṣaṇatvād ekādhipatyam api", p. 344). Vasiṣṭha in the *Jaganmohana*, quoted on the same page, requires only
  the friendship ("rāśināthe viruddhe 'pi maitratve cāṃśanāthayoḥ vivāhaṃ kārayed dhīmān"); so does
  **[VERIFIED TIWARI p. 157 item 3]** and **[VERIFIED RAMAN-M pp. 87–88]** (for Graha Maitri). Both readings are
  listed as separate rules. `strong(L, chart)` **[IMPL, reading "uccādi"]**: the D1 sign of planet `L` in that
  partner's chart is L's exaltation sign or one of L's own signs (Su Le; Mo Cn; Ma Ar, Sc; Me Ge, Vi; Ju Sg, Pi; Ve Ta,
  Li; Sa Cp, Aq; exaltation Su Ar, Mo Ta, Ma Cp, Me Vi, Ju Cn, Ve Pi, Sa Li; every mūlatrikoṇa sign is one of these).
  The worked example (p. 345): Bharaṇī pāda 1 (Ar, navāṃśa Le → Sun) and Hasta pāda 1 (Vi, navāṃśa Ar → Mars), 6/8
  with the sign lords Ma–Me not friends; the navāṃśa lords Sun and Mars are friends, the nāḍīs (Madhya, Ādi) differ:
  "vivāhaḥ śubhaphalado nigaditaḥ".
- `taraShuddhi`: Piyushadhara p. 345 glosses tārā-śuddhi as the mutual tārās being among "dvitīya, caturtha, ṣaṣṭha,
  aṣṭama, navama" (2, 4, 6, 8, 9), in both directions ("anyonya-tārā-viśuddhau", Ratnamālā, p. 343). By the §2.3 table
  this holds exactly when {r_bg, r_gb} = {2, 9}. **[VERIFIED TIWARI pp. 157–158 item 4]** (the item is printed at
  the top of p. 158).
- `rashiVashya`: MC's "rāśi-vaśatā" is not defined further in MC-KDJ. **[VERIFIED TIWARI pp. 156, 158]** reads it as
  "good Vashya Koota … proper and perfect matching"; taken here as the full 2 points of §2.2 **[IMPL]**.
- `mitraShadashtaka`: Nārada (p. 342) lists the vaira ṣaḍaṣṭakas Ar–Vi, Li–Pi, Sg–Ta, Ge–Sc, Aq–Cn, Le–Cp; the
  *Jaganmohana* lists the mitra ṣaḍaṣṭakas Sc–Ar, Ta–Li, Cn–Sg, Pi–Le, Cp–Ge, Vi–Aq. Equivalently: the sign from which
  the other is the 6th is an even sign. Same two lists **[VERIFIED TIWARI p. 156]**.
- `shubhaDvirdvadasha`: Vasiṣṭha and Kaśyapa in the *Jaganmohana* (p. 343): "dvirdvādaśaṃ śubhaṃ proktaṃ mīnādau
  yugmarāśiṣu, meṣādau yugmarāśau tu nirdhanatvaṃ na saṃśayaḥ" — the pairs starting from Pisces (Pi–Ar, Ta–Ge,
  Cn–Le, Vi–Li, Sc–Sg, Cp–Aq) are auspicious, those starting from Aries are not. Equivalently: the sign from which the
  other is the 2nd is an even sign. Same list **[VERIFIED TIWARI p. 155]**.

The data ships as explicit pair lists (unordered); the parity characterisations are unit-test checks.

Not implemented: Śārṅgadhara's bad navapañcamas (Cn–Sc, Cn–Pi, Ge–Aq, Vi–Cp, p. 342; TIWARI p. 156) and Tiwari's
directional refinements (§10 item 16).

### 3.3 Gaṇa doṣa (`DOSHA-GANA`)

`present` = exactly one of `b.gana`, `g.gana` is Rakshasa (MC 6.30: Rākṣasa–Manuṣya death, Rākṣasa–Deva enmity;
Deva–Manuṣya is only "middling" and is not a doṣa). Independent of `ganaTable`. Basis = the gana kūṭa basis.

| Setting value | Rule ID | applies when | Source string |
|---|---|---|---|
| `lordsMaitri` | `GANA-X-LORDS-MAITRI` | `lordsFriendly(b.lord, g.lord) and lordsFriendly(b.navLord, g.navLord)` | `Muhurta Chintamani 6.33` |
| `garga` | `GANA-X-GARGA` | `lordsFriendly(b.lord, g.lord) and bhakoot.points == 7` | `Garga in Muhurta Chintamani 6.30 commentary` |
| `rashiAikya` | `GANA-X-RASHI-AIKYA` | `b.s == g.s and b.nak != g.nak` | `Muhurta Chintamani 6.37` |

- `lordsMaitri`: *Pītāmbarā* on MC 6.33 (p. 349): "strī puruṣa kī rāśiyoṃ ke adhipatiyoṃ kī maitrī tathā rāśiyoṃ ke
  navāṃśoṃ ke adhipatiyoṃ meṃ bhī maitrī hone par duṣṭa gaṇa … kā doṣa nahīṃ hotā"; the same with "and" in the
  *Pītāmbarā* on 6.30 (p. 340). Atri (p. 338) reads "rāśīśayoḥ suhṛdbhāvo mitratve vāṃśanāthayoḥ" (§10 item 11).
- `garga`: Garga (p. 338) "grahamaitrī ca rāśiś ca [śuddhau] niyataṃ yadi, na gaṇābhāvajanitaṃ dūṣaṇam";
  **[VERIFIED TIWARI p. 153]** "When there is planetary friendship and Rasi friendship, there will not be any problem
  even if Gana friendship does not exist". "Rāśi" = a good bhakūṭa (7 points) **[IMPL]**.
- `rashiAikya`: MC 6.37 (as §3.1). Same nakṣatra with different signs never meets `present` (same nakṣatra ⇒ same
  gaṇa), so that row is omitted.

### 3.4 Kuja doṣa at the match level (`DOSHA-KUJA`)

Each partner's natal Kuja (§4) is reused; cancellations are ignored for `present`. With a known birth time the natal
facts are definite and everything below is two-valued. With the birth time unknown, §4.3 evaluates the partner's
Kuja over every **possibility** σ of the birth day (each planet in each sign it occupies that day; any house from a
reference that needs the time), and a value that differs between possibilities is never read as "not in the set" or
"not cancelled". Per partner P **[IMPL]** (§10 item 23), over P's possibilities (one for a known time):

```
has(P)       = true   if in every σ Mars is in the set from some configured reference     // Kuja present
             = false  if in no σ                                                            // Kuja absent
             = null   otherwise                                                             // not assessed
cancelled(P) = true   if in every σ every configured reference with Mars in the set has an enabled cancellation
                      that holds (vacuously true in a σ where Mars is in the set from no reference)
             = false  if in every σ some reference with Mars in the set has none
             = null   otherwise
```

§4.6 computes both. `null` is "unknown" in Kleene's three-valued logic: `x ∨ y` is true if either is true, false if
both are false, else null; `x ∧ y` is false if either is false, true if both are true, else null. The partners are
independent (two charts), so combining them this way loses nothing.

```
present = has(bride) ∨ has(groom)            // true, false, or null (undetermined)
basis   = "<part(bride)>/<part(groom)>"
part(P) = the configured references with inSet true (§4.5), and those with inSet null each followed by "?",
          comma-joined in one As, Mo, Ve order; "-" when there are neither.
          E.g. "As,Ve/-", "As?/Mo,Ve", "As?,Mo?/As,Mo,Ve", "As?,Mo?,Ve?/-"
```

So "R" in a part means Mars is in the set from R in every possibility, "R?" that it is in some possibilities and not
in others (for an unavailable reference, §4.3: not assessed), and "-" that Mars is certainly in the set from no
configured reference. When `present` is false, `exceptions` is `[]`; otherwise both rows below are listed, in this
order, with the three-valued `applies` given:

| Rule ID | applies | Source string |
|---|---|---|
| `KUJA-X-SAMYA` | `has(bride) ∧ has(groom)` | `B. V. Raman, Muhurtha (1948) p. 99` |
| `KUJA-X-NATAL-CANCELLED` | `cancelled(bride) ∧ cancelled(groom)` | `natal Kuja cancellations (compatibility §4.4)` |

`KUJA-X-SAMYA`: **[VERIFIED RAMAN-M p. 99]** "If Kuja Dosham obtains in the horoscopes of both the bride and
bridegroom the dosham gets cancelled." There is no setting for either row. `KUJA-X-NATAL-CANCELLED` reads "for every
partner that has the doṣa, every in-set reference has a cancellation": `cancelled(P)` is vacuously true where P has
no in-set reference, so the row equals `(¬has(bride) ∨ cancelled(bride)) ∧ (¬has(groom) ∨ cancelled(groom))`.

`has(P)` is true whenever some reference has `inSet` true, and false exactly when every reference has `inSet` false.
It can also be true with no reference certainly in the set: when Mars changes sign during the day, the houses from
the Moon and from Venus move together, and one of them may be in the set in every possibility although neither is
in all of them (the basis then shows both with "?").

With both birth times known nothing is null: `present` is "Mars in the set from some reference of either partner",
sāmya is "both have it", and natal-cancelled is "for every partner that has it, every in-set reference has a
cancellation". Examples with the bride's birth time unknown (defaults unless stated):
- Her Lagna not assessed, Mars in the set from no other reference of hers all day, the groom in the set from Mo and
  Ve → `present` true, basis `"As?/Mo,Ve"`, sāmya **null** (not false: she may have it from the Lagna).
- References `['As']`, or `chalit`, a groom with Kuja absent → `present` **null**, basis `"As?/-"` or
  `"As?,Mo?,Ve?/-"`, sāmya false (the groom does not have it); natal-cancelled null unless the enabled cancellations
  cover Mars in every in-set house and possibility (e.g. Mars in Leo or Aquarius all day: `KUJA-X-LEO-AQ`, true).
- Her Moon passes from Capricorn into Aquarius with Mars in Sagittarius: Mars is 12th from the Moon (in the set) in
  the morning and 11th (not) in the evening, so her Moon reference has `inSet` null and her part is `"As?,Mo?"`
  (E11-KUJA-DAY-01).
§5.2 tells the user which references were not assessed or may change during the day.

---------------------------------------------------------------------------------------------------

## 4. Kuja doṣa (natal)

### 4.1 House set (`matching.kuja.houseSet`, D12)

| Value | Houses | Verse | Sources |
|---|---|---|---|
| `lagneVyaye` (DEFAULT) | {1, 4, 7, 8, 12} | "lagne vyaye ca pātāle jāmitre cāṣṭame kuje / kanyā bhartṛvināśāya bhartā kanyāvināśakaḥ" | **[VERIFIED MC-KDJ p. 306]** (Piyushadhara on MC 6.7: "anyam api ślokaṃ paṭhanti"); **[VERIFIED MC-KDJ p. 358]** (Pītāmbarā: lagna, 4th, 7th, 8th, 12th; Mars there makes the man maṅgala / the girl maṅgalī); **[VERIFIED TRIVEDI p. 36]** (attributed to the Kerala *Bhāva Dīpikā*: UNVERIFIED) |
| `dhaneVyaye` | {2, 4, 7, 8, 12} | "dhane vyaye ca pātāle jāmitre cāṣṭame kuje / strīṇāṃ bhartṛvināśaṃ ca bhartṝṇāṃ strīvināśanam" | **[VERIFIED RAMAN-M p. 98]** ("only in the Kerala sastra … mention is made of Kuja Dosha") |
| `union` | {1, 2, 4, 7, 8, 12} | "dhane vyaye ca lagne turye ca pātāle jāmitre cāṣṭame kuje" | **[VERIFIED TRIVEDI p. 36]** (attributed to the *Agastya Saṃhitā*: UNVERIFIED); TRIVEDI p. 37 adopts it from the Lagna; North Star §2.25a "South" |

BPHS gives none of these (plan PF E11 "Not BPHS"). `inSet = house ∈ set`.

### 4.2 Counting basis (`matching.kuja.houseBasis`)

- `wholeSign` (DEFAULT): `house(R) = ((signIndex(Ma) − signIndex(R)) mod 12) + 1`, where `signIndex(As)` is the Lagna
  sign. For R = As this equals `houses.houseOf.Ma` (astro-core §5.2).
- `chalit`: `house(R) = ((bhava(Ma) − bhava(R)) mod 12) + 1` with `bhava(P) = houses.chalit.bhavaOf[P]` under
  `houses.chalitSystem` (astro-core §5.3), and `bhava(As) = 1` **[IMPL]** (the Lagna is the madhya of bhāva 1 under
  `sripati` and `equalMadhya`, and the start of bhāva 1 under `placidus` and `porphyry`, so the constant avoids a
  float lookup). Source for counting in the bhāva chart: **[VERIFIED TRIVEDI p. 37]** "Mangali dosha should never be
  taken into account by Rashi chart. It should be judged from Bhava chart only. If Mars occupies the 9th house in Rashi
  chart and has shifted in the 8th house in the Bhava chart, the native should be considered a strong Mangli."
- Every **sign** condition in §4.4 tests Mars's D1 sign `signIndex(Ma)`, under both bases **[IMPL]**: Raman's "the
  house falls in a sign" is read as "Mars is in that sign"; under `chalit` the bhāva can span two signs.

### 4.3 References (`matching.kuja.references`), availability and the birth day

Reference points As (Lagna), Mo, Ve. **[VERIFIED RAMAN-M pp. 98–99]** "The Lagna represents body, the Moon mind and
Venus sexual relations. Therefore the houses have to be reckoned with reference to all the three … The Dosha is
considered weak when it exists from Lagna, a little stronger from Moon and still more powerful from Venus." The
Pītāmbarā (MC-KDJ p. 358) also counts from the Moon, Venus and the 7th lord (not offered, §10 item 13). TRIVEDI p. 37
counts from the Lagna only (choose `['As']`).

**Possibilities [IMPL]** (§10 item 23). With a known birth time there is one possibility: the chart's D1 signs and
the houses of §4.2. When the chart's `input.timeKnown === false` (plan E15), the birth may have been at any instant of
the civil day of birth, and Kuja is evaluated over every **possibility** σ. A possibility gives each of Mo, Ma, Ve,
Ju, Me one sign σ.P ∈ S_P and each configured reference R one house h_R(σ); every combination is a possibility (the
Cartesian product):

```
S_Mo  = the values of unknownTime.moonSigns                                   (unknown-time UT-5)
S_P   = for P in Ma, Ve, Ju, Me: the signs met by the arc [lo, hi] of unknownTime.arcs[P]   (unknown-time UT-8):
        { k mod 12 : k an integer, floor(lo/30) ≤ k ≤ floor(hi/30) }
h_R   = any of 1..12                                  when R is unavailable (below)
      = ((σ.Ma − σ.R) mod 12) + 1                      R = Mo or Ve, wholeSign (§4.2 with σ's signs)
```

The product contains every state the day passes through and possibly some it does not (it ignores that the planets
and the Lagna move together in time). So a value that is the same in every possibility is certain, and a value that
differs is reported as undetermined (`null`); the product can make a value undetermined that the day itself would
fix, but it never makes one wrong. A Moon sign change during the day (about every other day) and, more rarely, a sign
change of Mars, Venus, Jupiter or Mercury are all covered.

**Availability [IMPL]**: the Lagna and the bhāvas need the birth time. With the time unknown, `As` is unavailable
under `wholeSign`, and every reference is unavailable under `chalit` (the bhāvas of Mars, the Moon and Venus are all
unknown; the house from each reference is taken as any of 1..12, independently of the others). Without an
`unknownTime` record (a chart not computed by `computeChart`, e.g. a hand-built test chart) every S_P is all twelve
signs and every configured reference is unavailable. An unavailable reference is listed in `unavailable` and still
has its `byReference` entry (§4.5), whose `houses` are all twelve: it is never counted as in the set, nor as out of
it, but a cancellation that holds whatever the house still shows (e.g. Mars in Leo all day: `KUJA-X-LEO-AQ`).

### 4.4 Cancellation catalog (`matching.kuja.cancellations`)

Evaluated in every possibility σ (§4.3) for every configured reference R with h_R(σ) in the set: `h` = h_R(σ),
`s` = σ.Ma (Mars's D1 sign), and the signs of Jupiter, the Moon and Mercury are σ.Ju, σ.Mo, σ.Me. "Same sign"
conjunction is whole-sign **[IMPL]**; aspects are whole-sign graha drishti of jaimini-misc §4.1 (`aspects(Ju, s)` for
offsets +4, +6, +8 from Jupiter's sign; `aspects(Me, s)` for +6). All rules are VERIFY (VER-010) and shown as
"variant (source: …)".

| Value | Rule ID | Default | predicate for one in-set reference | Source string |
|---|---|---|---|---|
| `houseSign` | `KUJA-X-HOUSE-SIGN` | on | `(h=2 and s∈{Ge,Vi}) or (h=4 and s∈{Ar,Sc}) or (h=7 and s∈{Cn,Cp}) or (h=8 and s∈{Sg,Pi}) or (h=12 and s∈{Ta,Li})` | `B. V. Raman, Muhurtha (1948) pp. 99-100` |
| `leoAquarius` | `KUJA-X-LEO-AQ` | on | `s ∈ {Le, Aq}` | `B. V. Raman, Muhurtha (1948) p. 100` |
| `ownExalt` | `KUJA-X-OWN-EXALT` | on | `s ∈ {Ar, Sc, Cp}` | `Trivedi, An Insight into Kuja Dosha p. 103` |
| `yutiJupiterMoon` | `KUJA-X-YUTI-JU-MO` | on | `signIndex(Ju) == s or signIndex(Mo) == s` | `B. V. Raman, Muhurtha (1948) p. 100` |
| `jupiterMercury` | `KUJA-X-JU-ME` | on | `signIndex(Ju) == s or signIndex(Me) == s or aspects(Ju, s) or aspects(Me, s)` | `Jataka Chandrika (Kalidasa) in Trivedi p. 104` |
| `cancerLeo` | `KUJA-X-CN-LE` | off | `s ∈ {Cn, Le}` | `Trivedi, An Insight into Kuja Dosha p. 103` |
| `parijata` | `KUJA-X-PARIJATA` | off | `(h=1 and s=Ar) or (h=4 and s=Sc) or (h=7 and s=Cp) or (h=8 and s=Cn) or (h=12 and s=Sg)` | `Muhurta Parijata in Trivedi p. 104` |
| `pisAqMc` | `KUJA-X-7PI-8AQ` | off | `(h=7 and s=Pi) or (h=8 and s=Aq)` | `Trivedi p. 104 (attributed to Muhurta Chintamani; not found there)` |

Sources:

- `houseSign`, `leoAquarius`: **[VERIFIED RAMAN-M pp. 99–100]** "Mars in the 2nd is bad provided such second house is
  any other than Gemini and Virgo; in the 12th … other than Taurus and Libra; in the 4th … other than Aries and
  Scorpio; … the 7th is other than Capricorn and Cancer …; … the 8th is any other than Sagittarius and Pisces. In
  Aquarius and Leo, Mars produces no dosha whatsoever." The same as a verse ("dvitīye bhaumadoṣas tu yugma-kanyakayor
  vinā …, kumbhe siṃhe na doṣaḥ syāt") **[VERIFIED TRIVEDI p. 105]**. Raman's set has no 1st house, so `h = 1` has
  no sign exemption here.
- `ownExalt`: **[VERIFIED TRIVEDI p. 103]** verse "svakṣetre ucca-rāśi-sthite … aṅgārake na doṣaḥ syāt", translated
  "Mars does not confer dosha if it occupies (in those houses) its own sign, exaltation sign" (own Ar, Sc; exaltation
  Cp). The translation's "or remains in its own or exaltation navamsa" is not implemented (the OCR of that word is
  illegible). Trivedi attributes the neighbouring verse to MC; it was not found in MC-KDJ, MC-MAH or MC-SHU
  (attribution UNVERIFIED). Preface of TRIVEDI: "If in a girl's birth chart Mars occupies the 7th house in Scorpio,
  Aries or Capricorn it is presumed that Mars dosha does not exist."
- `yutiJupiterMoon`: **[VERIFIED RAMAN-M p. 100]** "The dosha is counteracted by the conjunction of Mars and Jupiter
  or Mars and the Moon"; verse "guru-maṅgala-saṃyoge … candra-maṅgala-saṃyoge bhaumadoṣo na vidyate"
  **[VERIFIED TRIVEDI p. 106]** (Trivedi disputes its efficacy).
- `jupiterMercury`: Kālidāsa, *Jātaka Candrikā*, quoted **[VERIFIED TRIVEDI p. 104]**: "if Mars is associated with or
  aspected by Jupiter or Mercury, the dosha is cancelled" (verse "… budhena saha saṃsthityā dṛṣṭe vā naiva vidyate").
  The original text was not read (UNVERIFIED beyond Trivedi).
- `cancerLeo` (off): the second half of the TRIVEDI p. 103 verse, translated "It is harmless in Cancer or Leo". Off by
  default because TRIVEDI's preface says "Cancer or Aquarius" for the same claim (§10 item 18).
- `parijata` (off): *Muhūrta Pārijāta* quoted **[VERIFIED TRIVEDI p. 104]** "aje lagne vyaye cāpe pātāle vṛścike kuje
  / dyūne mṛge karkiṇi cāṣṭau bhaumadoṣo na vidyate" (Lagna Aries, 12th Sagittarius, 4th Scorpio, 7th Capricorn, 8th
  Cancer). Off by default because TRIVEDI p. 107 translates the same verse with "Leo in lagna" (§10 item 17).
- `pisAqMc` (off): "dyūne mīne ghaṭe cāṣṭau bhaumadoṣo na vidyate", attributed by TRIVEDI p. 104 to MC; not found in
  the three MC editions read.

Every enabled rule is listed once in `cancellations`, in catalog order, even when no reference is in the set; which
references it cancels is part of §4.5.

### 4.5 Output (`KujaResult`, chart field `kuja`)

```
{
  houseSet, houseBasis,                         // echo of the settings
  houses: number[],                             // the set, ascending, e.g. [1, 4, 7, 8, 12]
  references: KujaReference[],                  // configured, in As, Mo, Ve order
  unavailable: KujaReference[],                 // configured, needing the birth time (§4.3), As, Mo, Ve order
  byReference: { [R]: { houses: number[], inSet: boolean | null, cancelledBy: string[], cancelled: boolean | null } },
                                                // every configured reference
  cancellations: { ruleId, source, applies, references: KujaReference[], holds }[]   // one per enabled rule
}
```

Per configured reference R, over the pairs (σ, h_R(σ)) of its possibilities (§4.3; one pair for a known time):

- `houses`: the distinct h_R(σ), ascending. One house for a known birth time; all twelve for an unavailable
  reference; with the time unknown, the Moon reference has two or more when the Moon or Mars changes sign during the
  day, and the Venus reference when Venus or Mars does.
- `inSet`: `true` if every house of `houses` is in the set, `false` if none is, `null` otherwise.
- `cancelledBy`: the enabled rules (catalog order) whose predicate holds in every σ with h_R(σ) in the set; `[]` when
  there is no such σ (`inSet` false).
- `cancelled`: over the σ with h_R(σ) in the set: `true` if some enabled rule holds in each, `false` if none holds in
  any of them (and `false` when there is no such σ), `null` otherwise. A non-empty `cancelledBy` implies `true`; two
  rules can also share the possibilities between them (e.g. `houseSign` for the 7th and `parijata` for the 8th).

Per enabled rule: `references` = the configured references (As, Mo, Ve order) whose `cancelledBy` contains it;
`applies = references.length > 0`. With a known birth time this is "the rule holds for some in-set reference". With
the time unknown, a rule listed for R holds whenever Mars is in the set from R, whatever the house and whichever of
its day's signs each planet is in: for an unavailable reference this is "it cancels Kuja from R whatever the house".

`holds` (Wave 2A close, 2026-12-09; ruling W8, the Compare surface's request) says how much of the day the rule holds,
over the in-set pairs (σ, h_R(σ)) of every configured reference R:
- `'always'` when `applies` (for some R it holds in every in-set pair of R);
- `'never'` when it holds in no in-set pair of any reference (also when no reference is ever in the set);
- `'sometimes'` otherwise: it holds in some in-set pair but cancels from no reference in all of them.

A known birth time gives `'always'` or `'never'` (one possibility, one house per reference: a rule that holds for an
in-set reference is in its `cancelledBy`). With the time unknown `'never'` is a certain "does not apply", which
`applies: false` alone cannot say. Example (E11-KUJA-DAY-01, the bride: Mars in Sagittarius all day, the Lagna not
assessed): `KUJA-X-JU-ME` `'always'`; `KUJA-X-HOUSE-SIGN` `'sometimes'` (Mars in Sagittarius exempts the 8th, a house
the Lagna may give); `KUJA-X-LEO-AQ`, `KUJA-X-OWN-EXALT` and `KUJA-X-YUTI-JU-MO` `'never'` (Mars is in neither Leo nor
Aquarius, nor in its own or exaltation sign, and Jupiter (Leo) and the Moon (Capricorn, Aquarius) never share its
sign). Without an `unknownTime` record every rule is `'sometimes'` (§4.6 closed form).

A known birth time therefore gives, per reference, `houses = [h]`, `inSet = h ∈ set`, `cancelledBy` = the holding
rules when in the set (else `[]`), and `cancelled = cancelledBy.length > 0`.

`chartKuja(ctx, chart)` always returns a `KujaResult` (never `undefined` after E11). There is no single "Manglik"
boolean. Display (S-package): per reference "Mars in the 7th from Lagna — in set {1,4,7,8,12}", followed by each rule
of `cancelledBy` as "variant (source: …)". A reference of `unavailable`: "not assessed (birth time unknown)", never
"not in set", followed by each rule of its `cancelledBy` as cancelling it "whatever the house". A reference with
several houses: "Mars in the 11th or 12th from the Moon (it changes during the day)", with `inSet` null shown as
"undetermined", never as "no"; a `null` `cancelled` as "cancellation undetermined".

### 4.6 Computation [IMPL]

Given the planets' signs π = (σ.Mo, σ.Ma, σ.Ve, σ.Ju, σ.Me), each reference R has a fixed house set H_R(π): the one
house of §4.2/§4.3, or 1..12 for an unavailable reference; and the references choose their houses independently.
Enumerate π over S_Mo × S_Ma × S_Ve × S_Ju × S_Me (at most 3·2·2·2·2 = 48 combinations: the Moon meets at most three
signs in a window of up to about 48 h, unknown-time UT-5, and the others at most two; usually one or two). With
`in(h) = h ∈ set` and `cov(h, π)` = some enabled rule holds at (h, π):

```
canHas(π)    = some R has some h ∈ H_R(π) with in(h)
mustHas(π)   = some R has in(h) for every h ∈ H_R(π)
canFail(π)   = some R has some h ∈ H_R(π) with in(h) and not cov(h, π)
mustFail(π)  = some R has, for every h ∈ H_R(π), in(h) and not cov(h, π)
has(P)       = true if mustHas(π) for every π; false if canHas(π) for no π; null otherwise
cancelled(P) = false if mustFail(π) for every π; true if canFail(π) for no π; null otherwise
```

Proof: for fixed π the houses are chosen independently, so "every choice puts some R in the set" holds exactly when
some R is in the set for every house it can take (`mustHas`); the other three lines likewise. The fields of §4.5 are
read off the same pairs (π, h ∈ H_R(π)).

Without `unknownTime` (every S_P all twelve signs, every reference unavailable) this is 12⁵ combinations. Its result,
used as a closed form by both implementations: every reference has `houses` 1..12, `inSet` null, `cancelledBy` `[]`,
`cancelled` null if any cancellation is enabled and false otherwise; every rule `applies` false with `references`
`[]` and `holds` `'sometimes'`; `has(P)` = `cancelled(P)` = null. Reason: every rule reads Mars's sign and fails for some sign (with Mars in
Taurus in the 4th and Jupiter, the Moon and Mercury in Gemini none holds), every rule holds for some in-set house and
signs (every house set contains 4, 7, 8 and 12), and no reference is forced into or out of the set.

The chart's `unknownTime` seam runs before every other extension seam (unknown-time UT-10.6), so `chartKuja(ctx,
chart)` reads S_Mo and S_P from `chart.unknownTime`: it is `kujaOfChart(chart, settings)`, the same function
`computeMatch` uses (§6). The birth day is computed once per chart, and `chart.kuja` is exactly the `KujaResult` that
`computeMatch` derives from that chart under the same settings.

---------------------------------------------------------------------------------------------------

## 5. Warnings (unit `matching`)

### 5.1 `MATCH_NEAR_BOUNDARY` (severity `warning`)

For each partner (bride first) whose birth time is known (`input.timeKnown !== false`), with `λ = norm(Moon lon)`:

```
B = {30·k : k = 0..11} ∪ {40·k/3 : k = 0..26} ∪ {255, 285}     // sign starts, nakṣatra starts, Vashya half points
dist(λ, b) = min(|λ − b|, 360 − |λ − b|)                     // degrees
b*  = the element of B with the smallest dist (unique, see below)
fires when dist(λ, b*) * 60 < 10                              // strict: exactly 10′ does not fire
```

- `40·k/3` is evaluated multiply-first (`40*k/3`) **[IMPL]**. 0 and 360 are the same boundary (k = 0).
- Uniqueness: distinct boundary points are at least 100′ apart (closest pair: 253°20′ and 255°; sign and nakṣatra
  starts differ by a multiple of 3°20′ when distinct), so at most one boundary lies within 10′.
- Pada boundaries (every 3°20′) are **not** included **[IMPL]**: they change only the navāṃśa used by exceptions, not
  any kūṭa score. (The 10′ orb is the plan's app convention, PF E11 item 2; there is no classical source.)
- `data`: `{partner: 'bride'|'groom', moonLon: λ, boundaryLon: b*, kind, arcmin: dist·60}` where `kind` is `'sign'`
  (b* a multiple of 30 that is not a nakṣatra start), `'nakshatra'` (a nakṣatra start that is not a multiple of 30),
  `'sign+nakshatra'` (0°, 120°, 240°) or `'vashyaHalf'` (255°, 285°).
- `message` (English, not compared by the cross-check):
  `"The <partner>'s Moon is <A> <side> the <kind> at <B>; a birth time <T> <dir> would put it on the other side,
  which could change <S>."`
  - `<A>`: `arcmin` truncated to 0.1′, printed with one decimal and "′" (e.g. "1.8′"); "less than 0.1′" when
    `arcmin < 0.1` (a truncated "0.0′" would read as "on the boundary").
  - `<side>`, `<dir>`: "before" and "later" when `0 < norm(b* − λ) < 180` (the boundary lies ahead of the Moon, which
    always moves forward); otherwise "past" and "earlier" (a Moon exactly on b* is past it: it belongs to the later
    segment, §0.2).
  - `<kind>`: "sign boundary", "nakṣatra boundary", "sign and nakṣatra boundary" or "vaśya half-sign boundary".
  - `<B>`: the boundary as the English sign abbreviation and `DD°MM′`, degrees within the sign and minutes both two
    digits as display §4.4 `sign-dm`, e.g. "Ge 06°40′".
  - `<T>`: the time the Moon takes over that arc, `t = arcmin · 24 / v` minutes, with `v` the partner's Moon speed
    (sidereal longitude speed in °/day from the same chart, `bodies.Mo.speedLon`; always positive, about 11.76–15.40:
    SWE, Lahiri, sampled every 6 h over 1800–2399 and refined, gives 11.760 and 15.401, and 15.396 over 1900–2100):
    "less than a minute" when `t < 1`, otherwise "about N minute" for `N = 1` and "about N minutes" for `N ≥ 2`,
    where `N = floor(t + 0.5)`. At the 10′ orb, `t` is about 15.6–20.4 minutes.
  - `<S>`: "the vaśya score" for kind `vashyaHalf` (only the vaśya class changes there, §1.1), otherwise "the kūṭa
    scores".
  - E.g. TIWARI case 23 (groom Moon 1.875′ before 200°, `v` = 12.729 °/day from SWE, `t` = 3.54): "The groom's Moon
    is 1.8′ before the nakṣatra boundary at Li 20°00′; a birth time about 4 minutes later would put it on the other
    side, which could change the kūṭa scores."
- `source`: `"compatibility §5.1"`.
- **Unknown birth time [IMPL]**: a partner whose `input.timeKnown === false` never gets this warning, whatever its
  Moon. Its Moon is the Moon at the working moment (plan E15), a time taken as an assumption, so "a birth time about N
  minutes later" would read as a statement about a birth time that was never given. `MATCH_TIME_UNKNOWN` (§5.2) speaks
  for that partner instead: it counts the nakṣatras and signs the Moon passes through during the whole civil day, so
  a boundary near the working moment is already covered (it is either crossed during the day, and counted, or not
  reached by any birth time on that day). E.g. E11-NEAR-02: a bride born on 1990-01-02 in Delhi, time unknown, whose
  noon Moon is 0.6′ before Pūrva Bhādrapadā (Aq 20°00′), gets only "…the Moon passes through 2 nakṣatras during that
  day…".

### 5.2 `MATCH_TIME_UNKNOWN` (severity `warning`)

For each partner (bride first) whose `input.timeKnown === false`: the Moon (and so every kūṭa) was taken at the
unknown-time working moment (plan E15). `data`: `{partner, moonSigns: n, moonNakshatras: m}` where `n`, `m` are the
lengths of `unknownTime.moonSigns` and `unknownTime.moonNakshatras` (number of distinct values over the civil day),
or `null` when `unknownTime` is absent. `source`: `"compatibility §5.2"`. Message (English, not compared by the
cross-check): `"The <partner>'s birth time is unknown; " + detail`, followed by `" " + kuja` when the partner's Kuja
sentence (second table) is not empty. `detail`, by the first matching row:

| Counts | `detail` |
|---|---|
| `null` | `the kūṭas use the Moon at the time taken as a working assumption for that day, so the kūṭa scores may differ.` |
| `m > 1` or `n > 1` | `the Moon passes through <parts> during that day, so the kūṭa scores may differ.` where `<parts>` joins with `" and "`, in this order, `"<m> nakṣatras"` if `m > 1` and `"<n> signs"` if `n > 1` (e.g. "2 nakṣatras", "2 nakṣatras and 2 signs", or "2 signs" when the Moon crosses a sign boundary inside one nakṣatra) |
| `m = n = 1`, the Moon's nakṣatra contains a vaśya half point (255° in Pūrvāṣāḍhā, 285° in Śravaṇa) | `the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas and almost certainly across its vaśya half point, so the vaśya score and the doṣa exceptions may differ.` |
| `m = n = 1`, any other nakṣatra | `the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas, so the doṣa exceptions may differ.` |

Why these words: the Moon moves at least about 11.2° in a civil day of 23 hours or more (its speed is at least about
11.7 °/day), so a Moon that stays all day inside one 13°20′ nakṣatra starts in its first pāda and ends in its fourth.
Inside Śravaṇa it then always crosses the half point (5° into the nakṣatra); inside Pūrvāṣāḍhā (half point 1°40′ in)
it fails to only on a short (daylight-saving) day with a slow Moon, hence "almost certainly".

`kuja` (the Kuja sentence), from the partner's natal `KujaResult` k (evaluated over the birth day, §4.3), by the first
matching row. `changing` = the references R of `k.references`, not in `k.unavailable`, in Mo, Ve order, whose Kuja is
not the same all day: `k.byReference[R].inSet` is null, or it is true and `cancelled` is null. `<names>` names them:
"the Moon", "Venus", or "the Moon and Venus".

| Condition | `kuja` |
|---|---|
| `k.houseBasis` is `chalit` (every configured reference is then unavailable, §4.3) | `Kuja doṣa is not assessed: the bhāva calita needs the birth time.` |
| the counts are `null` (no `unknownTime`: every configured reference is unavailable, §4.3) | `Kuja doṣa is not assessed: the planets' signs during that day are not known.` |
| `As` in `k.unavailable` and `changing` is not empty | `Kuja doṣa from the Lagna is not assessed, and from <names> it may change during that day.` |
| `As` in `k.unavailable` | `Kuja doṣa from the Lagna is not assessed.` |
| `changing` is not empty | `Kuja doṣa from <names> may change during that day.` |
| otherwise | none (the message ends after `detail`) |

(Strings pass, 2026-12-08: the first row read `the bhāva chalit`, Hindi ASCII beside IAST; the sentence writes
`calita`, the IAST of चलित, as the screens do. The id `chalit` stays.)

"May change" because the possibilities of §4.3 are a superset of the day's states. The sentence follows the
structured result exactly: a Moon that changes sign while Mars stays in the set from it, and cancelled, on both
sides of the change gives no sentence about the Moon.

Examples: "The groom's birth time is unknown; the Moon passes through 2 nakṣatras during that day, so the kūṭa scores
may differ. Kuja doṣa from the Lagna is not assessed." (default settings); "The bride's birth time is unknown; the
Moon passes through 2 nakṣatras and 2 signs during that day, so the kūṭa scores may differ. Kuja doṣa from the Lagna
is not assessed, and from the Moon it may change during that day." (E11-KUJA-DAY-01).

Order in `warnings`: the bride's, then the groom's. Each partner has at most one of the two: `MATCH_TIME_UNKNOWN` when
the birth time is unknown, otherwise `MATCH_NEAR_BOUNDARY` when it fires (§5.1). The two sub-charts' own warnings are
not copied: the UI shows each chart's warnings with that chart.

#### 5.2.1 What the birth day changes: `varies`, `totalVaries`, `meetsVaries`, `open` [IMPL]

Added in the Wave 2A close (2026-12-09; orchestrator ruling W8: a fact that varies over the birth day is marked
wherever it is stated, and a fact that cannot vary is never marked). The `MATCH_TIME_UNKNOWN` message says only that
the scores *may* differ; these fields say which do. They are computed from the same chart facts as the rest of the
match (§6: never recomputed) and are exact over the possibilities below.

**Moon cells.** The circle is cut at every point a Moon-profile field (§1) or a kūṭa (§2) can change: the pāda starts
`10·k/3`, `k = 0..107` (multiply first; they contain every nakṣatra start `40·j/3` and every sign start `30·i`), and the
vaśya half points 255° and 285° (§1.1, §2.2: Sagittarius and Capricorn change class at 15°). That gives 110 cells
`[β_c, β_{c+1})`, the last ending at 360°. On a cell every field of the profile is constant: sign, nakṣatra, pāda,
navāṃśa sign, both lords, varṇa, vaśya, yoni, gaṇa, nāḍī. A cell's profile is `moonProfile(m)` at its midpoint `m =
norm360((β_c + β_{c+1})/2)`, so a float boundary never decides it (unknown-time UT-7.1(b)).

**Possibilities of a partner.** Each is a Moon profile `p` with the strength `st` of its navāṃśa lord (`strong` of
§3.2, the one other chart fact a Moon-read doṣa reads):
- Known birth time: one, the chart's: `(moonProfile(λ_Mo), strong(p.navamsaLord, chart))`.
- Unknown birth time (`input.timeKnown === false`): one per Moon cell touched by the Moon's arc over the birth day and
  per value of `st`:
  - The cells: with `[lo, hi)` from `unknownTime.arcs.Mo` (UT-7.1(a): the Moon is always direct, so `lo = λ(U0)` and
    `hi` is `λ(U1)` unwrapped, `lo ≤ hi < lo + 360`), the cells `[β_c + 360·n, β_{c+1} + 360·n)` (`n` an integer)
    with `β_c + 360·n < hi` and `β_{c+1} + 360·n > lo` (UT-7.1(b), direct arc). Every point of the arc is the Moon at
    some instant of the window `[U0, U1)`, so every touched cell's profile is a profile of the day, and only those.
    Without an `unknownTime` record (a hand-built chart, §4.3) every cell.
  - `st` for a cell's profile `p`, with `L = p.navamsaLord`: `strong(L)` with L in the cell's own sign `p.sign` when
    `L = Mo`; otherwise `strong(L)` with L in each sign of `S_L`, the signs met by the arc of `unknownTime.arcs[L]`
    (§4.3's formula for S_P, here for any of Su, Ma, Me, Ju, Ve, Sa), or in all twelve without a record. As §4.3, this
    takes the Moon and L independently (a superset of the day's states when L changes sign that day).

**Pairs.** The match's possibilities are every pair (bride possibility, groom possibility): one for two known times,
the product of the two days when both are unknown. Each pair gives the kūṭas, the total, `meets` and the three
Moon-read doṣas exactly as §2–§3.3 give them for one pair of profiles (with the pair's `st` for `strong`). The working
moment's own pair is one of them (its Moon lies in a touched cell, its navāṃśa lord in a sign of `S_L`), so a field
that is constant over the pairs is the value shown.

**Fields.**

| Field | True iff over the pairs |
|---|---|
| `KootaScore.varies` | the kūṭa's `points` take more than one value (a `basis` that changes while the points stay, e.g. tārā "2/9" and "9/2", is not counted; the cells that state the basis read `open`) |
| `MatchResult.totalVaries` | `total` takes more than one value |
| `MatchResult.threshold.meetsVaries` | `meets` takes more than one value (the total can vary while every value meets 18) |
| `MatchDosha.varies` (`DOSHA-NADI`, `DOSHA-BHAKOOT`, `DOSHA-GANA`) | `present` takes more than one value |
| `MatchException.varies` (the rows of those three doṣas) | over the pairs in which the doṣa is present, `applies` takes more than one value (a row is listed only where the doṣa is present, §3) |

All are false for two known birth times. `DOSHA-KUJA` and its two rows carry no `varies`: their three-valued `present`
and `applies` (§3.4) already say "undetermined" where the day leaves them open, over the possibilities of §4.3.

`MoonProfile.open`, present exactly when that partner's birth time is unknown: `{sign, nakshatra, pada, navamsaSign,
signLord, navamsaLord, varna, vashya, yoni, gana, nadi}`, each true iff that field of the profile takes more than one
value over the partner's touched cells. It is the partner's own day (the other partner does not enter). Notes:
- `vashya` reads the 15° division: a Moon that stays in Capricorn and in Śravaṇa all day but passes 285° (Cp 15°) has
  `sign` and `nakshatra` false and `vashya` true (Chatushpada → Jalachara).
- `signLord` is false when the day's signs share a lord (Capricorn → Aquarius: Saturn), though `sign` is true.
- `pada` is true on every ordinary day (the Moon moves at least about 11.2° in a civil day, more than three pādas),
  and so is `navamsaSign` and `navamsaLord` (three consecutive navāṃśa signs never share a lord).

Vector (E11-VARIES-01, §12): E11-KUJA-DAY-01's bride day (1992-01-08 Delhi, time unknown; SWE: the Moon 293.219° at
00:00 IST to 305.0757° at 24:00, Dhaniṣṭhā from 00:14, Aquarius from 13:45) with its groom (1990-03-15 14:30 IST
Delhi, Moon 194.534075°: Libra, Svātī, navāṃśa Aquarius). Touched cells: [293.219, 293.333) Capricorn Śravaṇa 4,
then Dhaniṣṭhā 1 and 2 in Capricorn (to 300°), then Dhaniṣṭhā 3 and 4 in Aquarius. By §2 (groom Śūdra, Manava,
Buffalo, Deva, Antya, lord Venus):

| Bride cell | Varṇa | Vaśya | Tārā | Yoni | Maitrī | Gaṇa | Bhakūṭa | Nāḍī | Total |
|---|---|---|---|---|---|---|---|---|---|
| Cp Śravaṇa 4 (Vaiśya, Jalacara, Monkey, Deva, Antya) | 0 | 0.5 | 1.5 (3/8) | 2 | 5 | 6 | 7 (10/4) | 0 | 22 |
| Cp Dhaniṣṭhā 1–2 (Vaiśya, Jalacara, Lion, Rākṣasa, Madhya) | 0 | 0.5 | 3 (2/9) | 1 | 5 | 0 | 7 | 8 | 24.5 |
| Aq Dhaniṣṭhā 3–4 (Śūdra, Manava, Lion, Rākṣasa, Madhya) | 1 | 2 | 3 | 1 | 5 | 0 | 0 (9/5) | 8 | 20 |

So `varies` is false for Grahamaitrī (Saturn rules both signs) and true for the other seven; `totalVaries` true;
`meetsVaries` false (22, 24.5 and 20 all meet 18). Doṣas: nāḍī (present only in Śravaṇa), bhakūṭa (only in Aquarius)
and gaṇa (absent only in Śravaṇa) all vary. Over the gaṇa doṣa's four pairs (Dhaniṣṭhā 1–4, navāṃśa lords Sun,
Mercury, Venus, Mars; the groom's navāṃśa lord Saturn; the sign lords Saturn and Venus are mutual friends):
`GANA-X-LORDS-MAITRI` varies (only Venus is Saturn's mutual friend), `GANA-X-GARGA` varies (bhakūṭa 7 only in
Capricorn), `GANA-X-RASHI-AIKYA` does not (never the same sign). The bride's `open`: every field true except
`signLord`.

---------------------------------------------------------------------------------------------------

## 6. `computeMatch` contract (IPC, host A)

- Request `ComputeMatchRequest {bride: ChartInput, groom: ChartInput, settings: CalcSettings}` (src/shared/api.ts,
  wired by C2). The engine host computes both charts with `computeChart(input, settings, {sensitivity: false})` (D36)
  under the **same** current settings, then calls `computeMatch(brideChart, groomChart, settings)`.
- Both sub-charts share one settings object, so the North Star "profile slice" mismatch (`kuta.profileMismatch`) cannot
  arise inside one match.
- `SAVED_SETTINGS_DIFFER` is decided by the renderer from a saved chart's snapshot (src/renderer/src/model/saved.ts);
  the engine never sees snapshots. The compatibility surface must show it for a partner opened from the library whose
  snapshot differs from the current settings (Request to S3, the Compare surface, plan-final §5).
- The surface shows a `null` `present` or `applies` (§3.4), and a `null` `inSet` or `cancelled` of a reference
  (§4.5), as "undetermined", with the partner's references from the basis or `MatchResult.kuja`, never as "absent"
  or "no" (Request to S3).
- Natal Kuja: `MatchResult.kuja.<P>` and the partner's has(P) and cancelled(P) (§3.4) come from one §4.6 assessment of
  the partner's chart facts (D1 signs, bhāvas, `unknownTime`) under `settings.matching.kuja`, so the basis, the natal
  display and the three-valued verdicts always share one Kuja configuration **[IMPL]**.
- What comes from where **[IMPL]**: `computeMatch` never recomputes a chart. Every chart fact it reads (the sidereal
  longitudes and speeds, the Lagna, `houses.chalit.bhavaOf`, `unknownTime`) is the one stored in the `ChartResult`,
  computed under that chart's own settings (`chart.settings`, e.g. its ayanāṃśa and chalit system). Only
  `settings.matching` comes from the `settings` argument. Through IPC the two are the same settings (both sub-charts
  are computed under the request's settings), so `MatchResult.kuja.bride` equals `brideChart.kuja`, and likewise for
  the groom. A direct caller gets `MatchResult.kuja.<P>` = `kujaOfChart(chart, settings)`, which equals `chart.kuja`
  whenever `chart.settings.matching.kuja` equals `settings.matching.kuja`, whatever the other settings. Charts computed
  under another ayanāṃśa or chalit system are matched on their own longitudes and bhāvas, not on those `settings`
  would give; the match neither detects nor rejects such charts (§9).
- `computeMatch` is pure and deterministic; it reads only the two `ChartResult`s and `settings.matching`.

---------------------------------------------------------------------------------------------------

## 7. Output shapes (`src/shared/types/matching.ts`, E11-owned)

```ts
type KujaCancellationValue = 'houseSign' | 'leoAquarius' | 'ownExalt' | 'yutiJupiterMoon' | 'jupiterMercury'
  | 'cancerLeo' | 'parijata' | 'pisAqMc'
type NadiExceptionValue = 'rashiAikya' | 'nakshatraAikya' | 'padaBheda'
type BhakootExceptionValue = 'ekadhipatya' | 'rashishaMaitri' | 'amsheshaMaitri' | 'amsheshaBalaMaitri'
  | 'taraShuddhi' | 'rashiVashya' | 'mitraShadashtaka' | 'shubhaDvirdvadasha'
type GanaExceptionValue = 'lordsMaitri' | 'garga' | 'rashiAikya'

interface MatchingSettings {
  kuja: { houseSet; houseBasis; references: KujaReference[]; cancellations: KujaCancellationValue[] }
  ashtakoota: { varnaSame: 'full' | 'half'; taraDirection: 'both' | 'brideToGroom';
                ganaTable: 'pitambara' | 'daivajnaManohara' | 'transposed' }
  doshas: { nadiExceptions: NadiExceptionValue[]; bhakootExceptions: BhakootExceptionValue[];
            ganaExceptions: GanaExceptionValue[] }
}

type MatchingWarningCode = 'MATCH_NEAR_BOUNDARY' | 'MATCH_TIME_UNKNOWN'

interface KujaCancellation { ruleId: string; source: string; applies: boolean; references: KujaReference[]
  holds: 'always' | 'sometimes' | 'never' }    // §4.5 (Wave 2A close)
interface KujaReferenceResult {                 // over the birth day's possibilities (§4.3, §4.5)
  houses: number[]; inSet: boolean | null; cancelledBy: string[]; cancelled: boolean | null
}
interface KujaResult {
  houseSet; houseBasis; houses: number[]; references: KujaReference[]; unavailable: KujaReference[]
  byReference: Partial<Record<KujaReference, KujaReferenceResult>>   // every configured reference
  cancellations: KujaCancellation[]
}

type Varna = 'Brahmin' | 'Kshatriya' | 'Vaishya' | 'Shudra'
type VashyaClass = 'Chatushpada' | 'Manava' | 'Jalachara' | 'Vanachara' | 'Keeta'
type Yoni = 'Horse' | 'Elephant' | 'Sheep' | 'Serpent' | 'Dog' | 'Cat' | 'Rat' | 'Cow' | 'Buffalo' | 'Tiger'
  | 'Deer' | 'Monkey' | 'Mongoose' | 'Lion'
type Gana = 'Deva' | 'Manushya' | 'Rakshasa'
type Nadi = 'Adi' | 'Madhya' | 'Antya'
interface MoonProfile {
  lon: number; sign: SignIndex; nakshatra: NakshatraIndex; pada: number; navamsaSign: SignIndex
  signLord: SevenPlanetId; navamsaLord: SevenPlanetId
  varna: Varna; vashya: VashyaClass; yoni: Yoni; gana: Gana; nadi: Nadi
  open?: MoonProfileOpen                          // §5.2.1: present iff the partner's birth time is unknown
}
type MoonProfileOpen = Record<'sign' | 'nakshatra' | 'pada' | 'navamsaSign' | 'signLord' | 'navamsaLord' | 'varna'
  | 'vashya' | 'yoni' | 'gana' | 'nadi', boolean>

interface KootaScore { max: number; points: number; basis: string; ruleId: string; varies: boolean }    // §5.2.1
type KootaPoints = Omit<KootaScore, 'varies'>    // one pair of Moons: what ashtakoota (§2) returns

interface MoonDoshaException { ruleId: string; source: string; applies: boolean; varies: boolean }    // §3.1-§3.3, §5.2.1
interface KujaException { ruleId: 'KUJA-X-SAMYA' | 'KUJA-X-NATAL-CANCELLED'; source: string
  applies: boolean | null; varies?: undefined }   // §3.4: the null says what the day leaves open; never a varies
type MatchException = MoonDoshaException | KujaException

interface MoonDosha { ruleId: 'DOSHA-NADI' | 'DOSHA-BHAKOOT' | 'DOSHA-GANA'; present: boolean; basis: string
  exceptions: MoonDoshaException[]; varies: boolean }                                 // §3.1-§3.3, §5.2.1
interface KujaDosha { ruleId: 'DOSHA-KUJA'; present: boolean | null; basis: string    // null: §3.4
  exceptions: KujaException[]; varies?: undefined }
type MatchDosha = MoonDosha | KujaDosha           // discriminated by ruleId
// one pair of Moons: what nadiDosha, bhakootDosha, ganaDosha (§3.1-§3.3) return
type MoonDoshaAtMoons = Omit<MoonDosha, 'varies' | 'exceptions'> & { exceptions: Omit<MoonDoshaException, 'varies'>[] }

interface MatchResult {
  profiles: { bride: MoonProfile; groom: MoonProfile }
  kootas: Record<KootaName, KootaScore>          // key order = KootaName order
  total: number
  totalVaries: boolean                            // §5.2.1
  max: 36
  partial: boolean                                // true until VER-011
  threshold: { value: 18; meets: boolean; meetsVaries: boolean }   // a convention; meetsVaries §5.2.1
  doshas: MatchDosha[]                            // nadi, bhakoot, gana, kuja
  kuja: { bride: KujaResult; groom: KujaResult }
  warnings: ChartWarning[]
}
```

`ChartResult.kuja` stays optional in the frozen hub type, but E11 always fills it.

The fields added in the Wave 2A close are required where the shapes above say (amended 2026-12-09, Wave 2A close, QA
finding; they were declared optional so that the renderer's mock engine, written before them, still compiled, and a
producer that omitted them compiled silently): `holds`, every `KootaScore.varies`, `totalVaries`, `meetsVaries`, and
`varies` on the Moon-read doṣas and their exceptions. The doṣas are a discriminated type: `varies` exists only on
`DOSHA-NADI`, `DOSHA-BHAKOOT` and `DOSHA-GANA` and their exception rows, never on `DOSHA-KUJA` and its `KUJA-X-*` rows,
whose `null` says what the day leaves open. A result for one pair of Moons (`ashtakoota`, `nadiDosha`, `bhakootDosha`,
`ganaDosha`, `thresholdOf`) has no `varies`: the birth day is a property of the match (`KootaPoints`,
`MoonDoshaAtMoons`). `open` stays optional by its definition (present exactly for an unknown birth time). The engine,
the oracle and the renderer's mock engine set every required field; the compiler rejects a producer that does not.

---------------------------------------------------------------------------------------------------

## 8. Cross-check

### 8.1 `matching-ext` (single-chart dump section)

Registered by C2 (docs/ARCHITECTURE.md "Extension registry"; TS `dumpExt/matching.ts` `matchingExtDump`, Python
`oracle/py/matching.py` `matching_ext`). For each case, under the case's settings:

```
{ "kuja": KujaResult, "moon": MoonProfile }
```

Compared exactly (strings, integers, booleans, arrays in order), except `moon.lon` at the contract longitude tolerance
(1e-9°). This covers natal Kuja and the per-partner classification on the 500-case cross-check.

### 8.2 Pair cases (`oracle/variants/match-pairs.json`, owned by +O)

```
{ "$comment": "...", "schemaVersion": 1, "seed": <int>,
  "pairs": [ { "id": "MP-001", "bride": <case>, "groom": <case>, "calc": <CalcSettings patch or {}> }, ... ] }
```

`<case>` is a case object of `oracle/gen_cases.py` (the shape `scripts/dump-ts.mjs` consumes), with one optional key
`"timeKnown": false` (absent = a known birth time; any other value is an error on both sides). 224 pairs:
- **MP-001 … MP-200**, every partner with a known birth time:
  - at least 100 with `calc = {}` (defaults);
  - every non-default value of every §0.4 key at least 5 times (including `houseBasis: 'chalit'`, the three
    default-off cancellations, `references: ['As']`, empty exception lists);
  - chosen (deterministically, from the seeded case pool) so that the set contains at least: 10 same-nāḍī pairs, 10
    bhakūṭa-doṣa pairs of each kind (2/12, 5/9, 6/8), 10 gaṇa-doṣa pairs, 5 same-sign-different-nakṣatra pairs, 5
    same-nakṣatra pairs, 5 Moons in Sagittarius and 5 in Capricorn on each side of 15°, and 3 Moons within 10′ of a
    boundary.
- **MP-201 … MP-224**, unknown birth times: in each pair one or both partners carry `"timeKnown": false`. A fixed plan
  of 24 (bride, groom, calc) rows, filled deterministically (seed 2222) from the same pool by the day facts of an
  unknown-time partner under the defaults, contains at least: the two days of E11-KUJA-DAY-01/-02 (1992-01-08 and
  1992-01-01 at Delhi, 28.61 N 77.21 E, +5:30; the case instant is 12:00 IST), 6 more partners whose Moon changes sign
  during the day, 2 whose Mars changes sign, 3 with Mars in Leo or Aquarius all day, 5 pairs with both birth times
  unknown, and at least 3 pairs each under `houseBasis: 'chalit'`, `references: ['As']` and `references: ['Mo','Ve']`.
- Selecting pairs by property is allowed; computing expected values from this repository's code is not.

Runner `match-ext` (`test/matching/match-pairs.test.ts`, `match-pairs-runner.ts`): computes `MatchResult` for each pair
on both sides and compares every field exactly, except `moonLon`, `boundaryLon`, `arcmin` in warning `data` and
`profiles.*.lon` at 1e-9, and `message`, which is not compared. Acceptance: 0 diffs (plan E11).
- A partner with a known birth time is a dump case (`jd_ut`, not a civil time), so both sides compute it as the
  canonical dump does: TS `computeChartForInstant` under the pair's `calc` patch (the engine's validating merge) with
  SE's ΔT fixed to the case's `delta_t`; the oracle `matching.chart_from_case`.
- A partner with `"timeKnown": false` takes the app's path for an unknown birth time (unknown-time UT-1 … UT-8), each
  side computing the unknown-time record itself. Its civil date D is the case's UT-12 date (the proleptic-Gregorian
  date of `floor(jd_ut + 0.5 + o/24)`, o = `tz_offset_hours`); `jd_ut` is read for nothing else. TS: `computeChart`
  of `{dateTime: D 12:00:00, place: (lat, lon, alt), timeMode: 'fixedOffset', fixedOffsetMinutes: 60·o, timeKnown:
  false}` with SE's ΔT fixed to `delta_t`; the oracle: the window and working moment from `unknown_time.resolve_unknown`
  for the same input, the chart at the working moment (`astro.positions`), and the day's Moon signs and nakṣatras and
  the arcs of the Moon, the Sun, Mars, Venus, Jupiter, Mercury and Saturn from `unknown_time` (UT-5, UT-7.1(a); the
  Moon's, the Sun's and Saturn's for §5.2.1 since the Wave 2A close). So the pairs compare the three-valued DOSHA-KUJA
  and its "?" basis, `MatchResult.kuja` over the day (each cancellation's `holds` included), the §5.2.1 fields
  (`varies`, `totalVaries`, `meetsVaries`, `open`), and `MATCH_TIME_UNKNOWN` (its `data`; `message` is not compared,
  as for every warning).
- Then `computeMatch` on both partners; the oracle `matching.match_ext`. Neither side reads the other's output.
- Files: TS `[{id, match} | {id, error}]` in pair order (env `JYOTISH_MATCH_PAIRS`, `JYOTISH_MATCH_OUT`); oracle
  `python -I oracle/tools/match_pairs.py pairs PAIRS.json OUT.json` in the same shape; `match_pairs.py compare PY.json
  TS.json` applies the tolerances above (`compare.compare_match_pairs`, the one implementation of this rule). The
  vitest file runs all three steps itself with the Python of `JYOTISH_ORACLE_PYTHON`, or else of the oracle venv at
  `oracle/.venv` when it exists. Whatever the environment, the gate runs the same comparison through §8.3. Changed
  2026-12-10 (Wave 2A residue, ruling W20): the command line moved from `oracle/py/matching.py` to
  `oracle/tools/match_pairs.py`, so that the rule module imports at its top.

### 8.3 Gate leg: the pair results in the cross-check pipeline

The cross-check pipeline (`oracle/gen_cases.py` → `scripts/dump-ts.mjs` → `oracle/dump.py` → `oracle/compare.py`)
also compares `MatchResult`s, so that every gate run checks the kūṭa points and their basis, the doṣas with their
exceptions, `kuja`, the profiles and the match warnings of the §8.2 pairs and of fresh random pairs, with no
environment variable. (The `matching-ext` section of §8.1 covers one chart's Kuja and Moon profile only.)

- **Plain cases.** P = the cases of the run's case file, in file order, that are JSON objects with a string `id` and
  no `dump_settings` key. A case with a calc patch belongs to another settings profile, and a match reads one settings
  object for both partners (§6).
- **The leg.** Empty when |P| < 2 (for instance a variant batch of `oracle/variants/run.py`, whose every case carries
  a patch). Otherwise, in this order:
  1. every pair of `oracle/variants/match-pairs.json` (MP-001 … MP-224), computed as §8.2 says;
  2. for k = 0 … |P| − 1, n = |P|: `{ "id": "XP:" + P[k].id + "+" + P[(k + 1) mod n].id, "bride": P[k], "groom":
     P[(k + 1) mod n], "calc": {} }`. Each plain case is a bride once and a groom once, a partner with a known birth
     time (§8.2), under the defaults. The cases are random (`gen_cases.py`), so these pairs are too; choosing them
     reads no computed value.
- **Unique ids.** The comparison matches pairs by `id`, so a pair id occurs once in a leg. A case id may contain `+`,
  so two different pairs can build the same id: for P = `a+b`, `c`, `a`, `b+c` the ids are `XP:a+b+c`, `XP:c+a`,
  `XP:a+b+c`, `XP:b+c+a+b`. A leg whose ids repeat is refused, naming the first repeated id: TS `gatePairs` throws,
  so `scripts/dump-ts.mjs` exits 1 and leaves no sidecar; the oracle's `gate_pairs` raises, and `oracle/dump.py`
  writes the one entry `{"id": "<match leg>", "error"}`; `oracle/compare.py` also counts an id that occurs more than
  once in either sidecar as a mismatch. With unique case ids, two random pairs share an id only when one case id
  begins with another case id followed by `+`. No `gen_cases.py` id does (`R0001`; `E0160-moon-nak+0s`, whose one `+`
  is followed by the offset and a final `s`), so the gate's case files never trip this; it guards other case files.
- **Files.** Each dump runner writes the leg's results, `[{id, match} | {id, error}]` in leg order (the §8.2 shape),
  to the *match sidecar* of its dump: the output path with a final `.json` replaced by `.match.json` (else
  `.match.json` appended), so `ts.json` → `ts.match.json` and `py.json` → `py.match.json`. An empty leg writes no
  sidecar and removes one that an earlier run left at that path. A pair whose computation fails, or whose partner is
  not a dump case with `delta_t`, is an `{id, error}` entry, as a case is in the dump. TS: `scripts/dump-ts.mjs` calls
  `runGateLeg` of `test/matching/match-pairs-runner.ts`; oracle: `oracle/dump.py` calls `matching.gate_pairs` and
  `matching.run_pairs`. Neither side reads the other's output.
- **Comparison.** `oracle/compare.py A.json B.json` compares the two sidecars after the dumps, pair by pair (matched
  by `id`), with the §8.2 rule, and prints `match pairs: N pairs, M mismatches`. An `error` entry, a missing pair, a
  pair id that occurs more than once in a sidecar, an entry with neither an `error` nor a computed result (a `match`
  object with a numeric `total`, §7; key `<entry>`), or a sidecar present on one side only (even an empty one) is a
  mismatch; a sidecar entry that is not a JSON object, or whose `id` is not a string, or whose `match.warnings` is not
  a list of objects, is an input error (exit 2). With no sidecar on either side, or two
  sidecars without a pair, the leg is empty: it says so and the dumps decide, except under `--require-match-pairs`,
  which the gate passes, where an empty leg is a mismatch (key `<leg>`), and so are two dumps without a case (key
  `<cases>`) and a dump case that holds no key but `id` and `error` (key `<case>`, once per case and side: two such
  cases compare equal, so dumps of them would compare nothing), and a top-level section that is null in the same
  case on both sides (key `<section>`, once per section, case and side: a runner writes null for a section that
  raises, so two runners that raised on the same case, in one case or in all, would compare null against null there
  and compare nothing; a section null on one side only is a "null vs value" mismatch, flag or not). A case id that
  occurs more than once in either dump is
  a mismatch too, and a dump entry that is not a JSON object, or whose `id` is not a string or an integer, is an input
  error. The exit status is 1 if either the dumps or the pairs have a mismatch. A malformed command line (an unknown or
  repeated option, `--examples` without a non-negative integer, `--json` without a value, not two dump paths) is a
  usage error: compare.py prints the reason and its usage line and exits 2, without comparing. Acceptance: 0
  mismatches.

---------------------------------------------------------------------------------------------------

## 9. Invariants (tests in `test/matching/`)

- **INV-040.** Maxima are 1, 2, 3, 4, 5, 6, 7, 8 and sum to 36. Every `points ∈ [0, max]` and is a multiple of 0.5.
  Swapping bride and groom leaves Tara (under `both`), Yoni, Graha Maitri, Bhakoot and Nadi unchanged and may change
  only Varna, Vashya and Gana; every doṣa's `present`, `basis` (with the two halves swapped) and exception `applies`
  flags are unchanged under the swap. Tara ∈ {1.5, 3} under `both` (§2.3 proof) and ∈ {0, 3} under `brideToGroom`.
- **INV-060.** Graha Maitri reads only `nat` (jaimini-misc §3.1); (A, B) and (B, A) give the same score; Su–Mo = 5.
- `total` equals the sum of the eight `points`; `meets ⇔ total ≥ 18`; `partial === true`.
- Yoni table: symmetric, diagonal 4, zero exactly on the seven MC 6.26 pairs.
- Vashya halves: `vashya(8, 14.999…) = Manava`, `vashya(8, 15) = Chatushpada`, `vashya(9, 15) = Jalachara`.
- Kuja: every configured reference has a `byReference` entry; its `houses` are ascending, distinct, non-empty,
  within 1..12, and all twelve for a reference of `unavailable`; `inSet` is true iff `houses` ⊆ set, false iff
  they are disjoint, null otherwise; `cancelledBy` ⊆ enabled rules, in catalog order, and empty when `inSet` is false;
  `cancelled` is false when `inSet` is false and true when `cancelledBy` is not empty; a rule's `references` are
  exactly the references whose `cancelledBy` contains it, and `applies ⇔ references.length > 0`. With a known birth
  time: `unavailable` empty, one house per reference, `inSet` boolean, `cancelled = cancelledBy.length > 0`.
- Kuja soundness (unknown time, real charts): for charts computed at known times spread over the civil day, each
  known value equals the unknown-time chart's value wherever the latter is not null (per reference: the house is one
  of `houses`; `inSet`, `cancelled`, and `cancelledBy` ⊆ the known list when in the set; per partner: has, cancelled).
- Chart facts come from the charts (§6): with both charts computed under one settings object and the match under
  another that differs in `core` (ayanāṃśa, chalit system) but not in `matching.kuja`, `MatchResult.kuja` equals each
  chart's `kuja`, each Moon profile carries its chart's stored Moon longitude, and a `chalit` Kuja counts the charts'
  own bhāvas. Test case: 1960-01-20 16:00 CET (15:00 UT) Oslo, 59.91 N 10.75 E, whose Śrīpati and Placidus bhāvas of
  the Moon and Venus differ (pyswisseph `calc_ut` and `houses` 'S' and 'P' in a throwaway script, no repository code):
  Śrīpati Mo 5, Ve 6, Ma 6, so with `chalit` Mars is 6th, 2nd and 1st from As, Mo and Ve (Ve in `lagneVyaye`);
  Placidus Mo 4, Ve 5, Ma 6, so 6th, 3rd and 2nd (none in the set). Charts under Śrīpati matched under Placidus give
  the Śrīpati houses.
- Exceptions appear only when `present` is not false; their order is catalog order filtered by the settings.
- `present` and every `applies` are booleans for `DOSHA-NADI`, `DOSHA-BHAKOOT` and `DOSHA-GANA`, and for `DOSHA-KUJA`
  whenever both birth times are known (then §3.4 is the two-valued rule). `DOSHA-KUJA` `present` is null exactly
  when neither partner's has(P) is true and at least one's is null; its basis lists, per partner, the references with
  `inSet` true and those with `inSet` null marked "?" (§3.4).
- `MATCH_NEAR_BOUNDARY` never appears for a partner whose birth time is unknown (§5.1); each partner has at most one
  match warning, and the bride's come first.
- Determinacy (§5.2.1). With both birth times known every `varies`, `totalVaries` and `meetsVaries` is false and no
  profile has `open`; with a time unknown, that partner's profile has `open` and the other's has not. `varies` is
  present on the three Moon-read doṣas and their rows and absent on `DOSHA-KUJA` and its rows. Soundness against
  real charts: for charts of an unknown-time partner computed at known times spread over its civil day, a kūṭa's
  points, the total, `meets`, each Moon-read doṣa's `present` (and, where present, each row's `applies`) and each
  profile field equal the unknown-time match's wherever its `varies` or `open` is false. For the kūṭas, the total,
  `meets`, the doṣas' `present` and `open` the touched cells are exactly the day's Moon profiles, so a true value is
  met: a known time in each touched cell gives each of its values. (A row that reads `strong` can be true where only
  the §4.3 superset differs.) A Kuja cancellation's `holds` is `'always'` iff `applies`, and a known birth time never
  gives `'sometimes'`.
- `MATCH_NEAR_BOUNDARY` fires at 9.99′ and not at 10.01′, on both sides of every boundary kind. The test is on the
  computed `arcmin = dist·60` (strict `< 10`): the doubles adjacent to the computed 10′ arc fire on one side only,
  whatever decimal longitude "b + 10′" rounds to.
- Every rule in E11.json (§12) reproduces its expected value.

---------------------------------------------------------------------------------------------------

## 10. Readings where sources disagree (choice made, and why)

1. **Gaṇa table orientation.** The *Pītāmbarā* cakra (groom Deva / bride Manuṣya 6, groom Manuṣya / bride Deva 5,
   groom Rākṣasa / bride Deva 1) = TIWARI's printed table; DM's verse (5 / 4-or-3 / 2 and 1); Maitreya and PyJHora use
   the exact transpose. **Default `pitambara`**: it is a printed classical-commentary table, Kaśyapa and Śārṅgadhara
   (MC-KDJ p. 338) agree that a Rākṣasa *groom* is the lesser evil, which the transpose contradicts, and TIWARI case
   study 24 (printed total 8) is reproduced only by this table (DM gives 9, the transpose 7). DM is offered with "4 or
   3" resolved to 4 as printed by TIWARI p. 153; the transpose is offered because two software packages use it.
2. **Yoni: two asymmetric cells.** Maitreya has Horse→Deer 3 / Deer→Horse 1 and Buffalo→Lion 1 / Lion→Buffalo 2;
   PyJHora has 1 in all four. **Default: the symmetric PyJHora table** (INV-040 requires a symmetric Yoni; the lower
   value matches the reverse cell in Maitreya in both cases). No printed 14×14 table could be read; VER-011.
3. **Vashya table.** TIWARI p. 148 (printed) = OJ. MAITREYA has a different 5×5 matrix and leaves Sagittarius out of
   its class list; PyJHora has two further tables. MC 6.23 uses a relational scheme, not a class table. **Default (and
   only) table: TIWARI/OJ**, the only printed one. No setting: the plan lists no Vashya-table setting, and a setting
   whose only alternative is an incomplete web table would not be sourced. VER-011.
4. **Vashya halves.** The plan (PF E11 item 2) lists "Vashya splits for the Sagittarius and Capricorn halves" among the
   disputed tables that become settings. **No setting is offered.** E11 fix round 5 was told to add the setting (the
   plan ranks above this spec) unless the sources show the request to be wrong; they show that no second split exists,
   and that the one reading that differs comes with another point scheme:
   - Every source that divides these signs divides them at the half, 15°: BPHS 4.17–18½ (Sharma: Dhanu "is biped in
     first half. Its second half is quadruped") and 4.19–20 (Makar: "Its first half is quadruped and its second half
     footless, moving in water"); TIWARI p. 148 (the five classes with these halves); OJ; MAITREYA for Capricorn (it
     leaves Sagittarius out). PyJHora assigns the halves by pada numbers, but its own docstring calls that an
     approximation and states the rule as "check if less than 15 or greater than 15"; it is not a second reading.
   - The only printed reading that differs is not another split: MC 6.23's commentaries class the signs whole. The
     Piyūṣadhārā (MC-KDJ p. 331) names the human signs "mithuna-kanyā-tulāḥ" and the water signs
     "karka-makara-kumbha-mīnāḥ"; the Pītāmbarā (p. 332) gives the same two lists, and its vaśya cakra on that page is
     indexed by whole signs of the groom and the bride (its cells are unreadable in the OCR); Mahīdhara (MC-MAH p. 101)
     gives the human signs as "3, 6, 7"; Śukla's anvaya (MC-SHU) puts Makara, Kumbha and Karka among the water signs,
     and after it Śukla prints a table of vaśya points by class (the manuṣya, jalacara and vanacara rows are legible;
     the other rows and most cells are unreadable in the OCR), with no half-sign in it. Under that reading Capricorn is
     a water sign whole, Aquarius is a water sign too (BPHS 4.21 "a man holding a pot", TIWARI: human), and Sagittarius
     is in no named class (it falls with Aries and Taurus among the signs the verse leaves unnamed). TIWARI p. 149
     reads MC otherwise ("Gemini, Virgo, Libra and Ist half of Sagittarius are human"), which none of the four
     commentaries says.
   - That reading belongs to MC's relational point scheme (DM, MC-KDJ p. 331: sakhya, vaira, bhakṣya), recorded as not
     implemented in item 21, whose verse leaves the rest to the practice of men (MC 6.23d "jñeyaṃ narāṇāṃ vyavahārato
     'nyat"; the Piyūṣadhārā: the relations among the quadruped and water signs). As a split setting beside TIWARI's 5×5
     table it would pair one scheme's class lists, with a class chosen for Sagittarius and Aquarius moved or not, with
     the other scheme's points. The one class-point table printed beside these whole-sign lists (Śukla's) cannot be
     read, and none of the commentaries puts Sagittarius, Aries or Taurus in a class, so that value could be neither
     completed from a source nor tested by an external vector.
   - So the sources disagree about which point scheme applies (TIWARI/OJ's class table or MC's relational vaśya; items
     3, 21), not about where Sagittarius and Capricorn split, and a split setting would have one sourced value. The
     engine keeps the single 15° split. This remains a deviation from PF E11 item 2, and the orchestrator has ruled
     it so: docs/plan/SCOPE.md, "Orchestrator rulings after the Wave 1 engine integration" (2026-12-08), ruling 2
     ("Vaśya split (PF E11 item 2): not added"), which overrides the plan item. The evidence above is E11 fix rounds
     3–5's.
5. **Varṇa sign scheme.** MC 6.22 (water B, fire K, earth V, air Ś) = TIWARI = North Star. MAITREYA and PyJHora swap
   Vaiśya and Śūdra (air V, earth Ś); RAMAN-M p. 90 uses the South-Indian porutham grouping (Le, Sg, Li K; Ar, Ge, Aq V;
   Ta, Vi, Cp Ś). **MC only** (North Star fixes it). Equal varṇas: DM gives 1 and reports "some give ½" — offered as
   `varnaSame`.
6. **Tārā direction.** MC 6.24 counts both ways (bad 3, 5, 7); Kaśyapa only bride → groom (bad janma, 3, 5, 7);
   Nārada counts janma as bad. **Default `both`** (MC's own text and DM's division); Kaśyapa offered. PyJHora's North
   tara table awards 1.5 where the remainder **is** 3, 5 or 7 — the inverse of MC — and was not used.
7. **Tārā 0 is unreachable** under `both` (§2.3); North Star's {0, 1.5, 3} is a superset, not a contradiction.
8. **Nāḍī-śuddhi in bhakūṭa exceptions.** The verse attaches "nāḍy-ṛkṣa-śuddhi" to the 2nd and 3rd pādas; the
   Piyushadhara extends it to all ("sarvathā tyājya eva"). **Applied to every bhakūṭa exception.**
9. **"Sauhṛda" of the sign lords.** Mutual friendship (all of the Piyushadhara's examples) vs any friendship. **Mutual**;
   the *Jaganmohana*'s mitra ṣaḍaṣṭakas Cn–Sg (Mo N→Ju) and Cp–Ge (Me N→Sa) are covered by `mitraShadashtaka`.
10. **"Aṃśapayor balitva-sakhite".** MC requires strong *and* friendly navāṃśa lords; Vasiṣṭha, Tiwari and Raman ask
    only for friendship; the commentary's worked example says the lords are strong "sva-navāṃśa-sthitatvāt" without
    giving their positions. **Both offered as separate rules**; strength = own or exaltation D1 sign [IMPL].
11. **Gaṇa exception "and" vs "or".** Atri's "rāśīśayoḥ suhṛdbhāvo mitratve vāṃśanāthayoḥ" can be read as "or";
    the *Pītāmbarā* on 6.30 and 6.33 says "and". **"And"** (the stricter, printed reading).
12. **Kuja house set.** {1,4,7,8,12} (MC-KDJ commentary verse and Pītāmbarā; North Star "North"), {2,4,7,8,12}
    (Raman, Kerala), {1,2,4,7,8,12} (Trivedi, *Agastya Saṃhitā*). **Default `lagneVyaye`** (D12, North Star ★).
13. **Kuja references.** Raman: Lagna, Moon, Venus; Pītāmbarā adds the 7th lord; Trivedi: Lagna only. **As, Mo, Ve
    configurable**; the 7th lord is not offered (it is a planet, not a point Mars's house is counted from in Raman's
    rule, and PF E11 names only La, Mo, Ve).
14. **Kuja basis.** Whole-sign (Raman's house-in-sign wording) vs bhāva chart only (Trivedi p. 37). **Default
    `wholeSign`** (D12); `chalit` offered.
15. **TIWARI's bhakoot table** has 0 for Leo (row) / Taurus (column) although the pair is 4/10 and his own Taurus row
    gives 7 for Leo. **The rule (7) is used**; the cell is treated as a misprint or OCR fault and not used as a vector.
16. **TIWARI's directional bhakūṭa refinements** (2/12 bad only when the bride is 2nd from the groom, 4/10 bad for six
    pairs whose lords are enemies, four bad 1/7 pairs, p. 154–156) contradict his own table and MC's cakra. **Not
    implemented.**
17. **Muhūrta Pārijāta translation.** TRIVEDI p. 104 renders "aje lagne" as Aries in the Lagna, p. 107 as "Leo in
    lagna". **Aries** (the Sanskrit "aja" = Aries); the rule is **off by default** because of the conflict.
18. **"Cancer or Leo" vs "Cancer or Aquarius".** TRIVEDI p. 103 (verse translation) vs TRIVEDI preface. `cancerLeo`
    follows the verse translation and is **off by default**.
19. **TIWARI's gaṇa prose vs his table.** The prose (p. 153) follows DM; the table (p. 154) follows the Pītāmbarā; his
    case study 24 matches the table. Both are offered (`daivajnaManohara`, `pitambara`).
20. **Ayanāṃśa of TIWARI's case studies.** Not printed. Case 23's groom Moon is 1.875′ before Viśākhā under Lahiri
    (the §5.1 message truncates it to "1.8′"); under Krishnamurti or Raman the groom is in Viśākhā and the total would
    be 20, not the printed 28. The printed totals are consistent with Lahiri (the default) only.
21. **Not implemented, recorded:** MC 6.23's relational vaśya points; Raman's pada-nāḍī (South Indian, p. 92); the
    Godāvarī/caste nāḍī exceptions and the *Vidhiratna* list of nakṣatras auspicious even when shared (MC-KDJ pp.
    350, 355); Raman's navāṃśa-lord friendship as a Graha Maitri exception (p. 87; the navāṃśa lords are shown in the
    profiles and used by `amsheshaMaitri` and `lordsMaitri`); Trivedi's Saturn-in-the-other-chart, malefic-in-the-same-
    house, Jupiter-in-kendra and "maṅgalī paśyati" verses (pp. 106–107), whose house references are ambiguous; the
    combust / debilitated / enemy-sign Mars exemption of TIWARI p. 157.
22. **TIWARI's bhakūṭa rectifications (pp. 157–158).** He lists four conditions under which the bhakūṭa doṣa "may be
    rectified": (1) the Moon-sign lords are friends; (2) there is no nāḍī doṣa; (3) the navāṃśa lords are friends; (4)
    both have a benefic tārā **[VERIFIED TIWARI pp. 157–158]** (item 4 at the top of p. 158). Items 1, 3 and 4 support
    `rashishaMaitri`, `amsheshaMaitri` and `taraShuddhi`. **Item 2, nāḍī-śuddhi on its own, is not adopted**: MC 6.32
    attaches "nāḍy-ṛkṣa-śuddhi" to the exceptions and the Piyushadhara makes it a condition of every one (item 8, p.
    343), never an exception by itself; read as an exception, it would cancel the bhakūṭa doṣa of every pair whose nāḍīs
    differ. A pair in 6/8 with different nāḍīs and none of the other conditions therefore shows the doṣa with no
    applying exception. No default-off setting is offered: the only source is a modern book whose other three items are
    each conditioned on nāḍī-śuddhi by the classical text. Item 3's wording names the navāṃśa lords of the two
    birth-sign lords, which could be read as the navāṃśa dispositors of those lords; it is read here, with MC 6.32
    "aṃśapayoḥ" and the Piyushadhara's worked example (p. 345), as the lords of the two Moons' navāṃśas.
23. **Kuja with an unknown birth time [IMPL].** The sources assume every reference is known. With the time unknown
    the Lagna (in the bhāva chalit, every bhāva) is not known, and the Moon (about every other day) and, more rarely,
    Mars, Venus, Jupiter or Mercury change sign during the day. Reading an unknown reference as "Mars not in the
    set", or the working moment's Moon as the Moon, would give a definite answer that the unknown time could change
    (round-2 review: a bride whose Moon passes from Capricorn into Aquarius was given sāmya true; one whose Mars and
    Moon both change sign was given Kuja absent). §4.3 instead evaluates Kuja over every combination of the day's
    signs and of any house for a reference that needs the time, and §3.4 combines the two partners in three-valued
    logic. The match therefore shows "undetermined" exactly where some combination would change the answer, and a
    definite value wherever none would: one reference certainly in the set is enough for "present"; a partner who
    certainly lacks the doṣa makes sāmya false; and cancellations that cover every in-set house and combination
    cancel Kuja from an unassessed reference too (Mars in Leo all day: Raman's "In Aquarius and Leo, Mars produces
    no dosha whatsoever", p. 100, makes natal-cancelled true without the Lagna). The combinations ignore that the
    planets and the Lagna move together in time, so a combination the day never reaches can leave a value
    undetermined; it can never make one wrong.

---------------------------------------------------------------------------------------------------

## 11. UNVERIFIED register

| Item | Status | Gate |
|---|---|---|
| Vashya 5×5 table | One printed modern source (TIWARI) + one web source (OJ); not MC's own scheme | VER-011 |
| Yoni 14×14 off-enemy cells | Software tables only (PYJHORA, MAITREYA); no printed table read | VER-011 |
| Gaṇa table | Printed (MC-KDJ Pītāmbarā, TIWARI) and reproduced by a printed total; variants offered | VER-011 |
| Bhakūṭa / nāḍī / gaṇa exception lists | Classical verses and commentary read; three readings are [IMPL] (§10 items 9–11, `rashiVashya`, `strong`) | VER-011 |
| Kuja house-set attributions to *Bhāva Dīpikā*, *Agastya Saṃhitā*, "Kerala śāstra" | Known only through TRIVEDI / RAMAN-M | VER-010 |
| Every Kuja cancellation | Read in RAMAN-M or TRIVEDI; Kālidāsa and *Muhūrta Pārijāta* only as quoted by TRIVEDI; the MC attribution of two verses not found in MC | VER-010 |
| Kuja with an unknown birth time (the possibilities of §4.3; three-valued references, `present`, sāmya, natal-cancelled) | [IMPL]: the sources assume a known birth time (§10 item 23) | VER-010 |
| `MATCH_NEAR_BOUNDARY` 10′ | App convention (plan PF E11); for a known birth time only (§5.1 [IMPL]) | — |
| Threshold 18 | Convention (MC-KDJ Pītāmbarā, TIWARI) | — |

---------------------------------------------------------------------------------------------------

## 12. Reference vectors

External vectors with full citations: `test/fixtures/external/E11.json` (package E11). Every expected value there is a
printed value or the arithmetic of a printed rule on printed inputs; the two TIWARI case studies use Moon longitudes
computed from the printed birth data with SWE in a throwaway script, and E11-KUJA-DAY-01/-02 the signs of the Lagna
and the Kuja grahas at a birth instant and over a civil day, the same way (never this repository's code). Vectors
of kind `convention` check the arithmetic of a rule this spec adopts without an external source on hand-typed or
SWE-computed inputs; their source says so, and is always `PLAN` (the 10′ orb, §5.1) or `SPEC` (this spec's [IMPL]
rules, e.g. the three-valued Kuja of §3.4, §4.3 and §10 item 23). The locator names the printed rules the convention
extends and, where the inputs are computed, SWE; neither is the source of the convention's outcome. The test
`E11.json coverage` enforces this for every `convention` kind. Highlights:

| Vector | Input | Expected | Source |
|---|---|---|---|
| E11-TOTAL-01 | TIWARI case 23: groom 1974-06-29 23:17 IST Kolkata (Moon 199.968744°, Svātī 4), bride 1978-08-11 06:17 IST Darjeeling (194.437281°, Svātī 3) | total 28 (1+2+3+4+5+6+7+0; Tara 3 confirms that the janma tārā is not bad, §2.3); groom `MATCH_NEAR_BOUNDARY` at 1.875′; nāḍī doṣa with `NADI-X-PADA-BHEDA` applying | TIWARI pp. 164–165 |
| E11-TOTAL-02 | TIWARI case 24: groom 1952-12-17 03:36 IST Chaibasa (239.550431°, Jyeṣṭhā 4), bride 1957-10-16 04:38 IST Bhagalpur (81.348578°, Punarvasu 1) | total 8 (1+1+1.5+3+0.5+1+0+0) under `pitambara` | TIWARI pp. 165–167 |
| E11-MAITRI-02 | lords Su, Mo | 5 | TIWARI p. 152; plan test |
| E11-BHAKX-03 | Bharaṇī 1 / Hasta 1 | bhakūṭa 6/8 present; `amsheshaMaitri` applies | MC-KDJ p. 345 |
| E11-KUJA-SAMYA-02 | bride: Lagna not assessed, no other reference in the set; groom in the set from Mo, Ve | `present` true, basis `"As?/Mo,Ve"`, sāmya null | convention: SPEC §3.4 [IMPL], §10 item 23 (base rule RAMAN-M p. 99; the null has no external source) |
| E11-KUJA-SAMYA-03 | `chalit`; bride: every reference not assessed; groom: Kuja absent | `present` null, basis `"As?,Mo?,Ve?/-"`, sāmya false | convention: SPEC §3.4 [IMPL], §10 item 23 (base rule RAMAN-M p. 99; the null has no external source) |
| E11-KUJA-DAY-01 | bride 1992-01-08 Delhi, time unknown (SWE: Moon Cp → Aq, Mars and Mercury Sg, Venus Sc, Jupiter Le all day); groom 1990-03-15 14:30 IST Delhi (Lagna Cn; Mars Cp 7th from the Lagna, 4th from the Moon in Li, 1st from Venus in Cp) | bride: Mo houses [11, 12], `inSet` null; As not assessed; `KUJA-X-JU-ME` (Mercury with Mars) cancels both whatever the house; match `present` true, basis `"As?,Mo?/As,Mo,Ve"`, sāmya **null**, natal-cancelled **true** | convention: SPEC §3.4 [IMPL], §4.3, §10 item 23 (inputs SWE; base rules RAMAN-M pp. 99–100, TRIVEDI pp. 103–104; the sāmya null has no external source) |
| E11-KUJA-DAY-02 | references `['Mo','Ve']`; bride 1992-01-01 Delhi, time unknown (SWE: Moon Li → Sc and Mars Sc → Sg that day, Venus and Mercury Sc); groom 1990-01-04 12:00 IST Delhi (Mars Sc 9th from the Moon in Pi, 11th from Venus in Cp) | bride Mo houses [1, 2, 3], Ve [1, 2], both `inSet` null; `present` **null** (not false), basis `"Mo?,Ve?/-"`, sāmya false, natal-cancelled true | convention: SPEC §3.4 [IMPL], §4.3, §10 item 23 (inputs SWE; base rules RAMAN-M pp. 99–100, TRIVEDI pp. 103–104; the `present` null has no external source) |
| E11-KUJA-DAY-03 | time unknown, Mars in Le all day (Moon Ta, Venus Le, Jupiter and Mercury Cp); groom without Kuja; also `chalit` with Mars in Aq | As not assessed, cancelled by `KUJA-X-LEO-AQ` whatever the house; natal-cancelled **true**; `chalit`: `present` null, natal-cancelled true | convention: SPEC §3.4 [IMPL], §4.3, §10 item 23 (base rule RAMAN-M p. 100; the `chalit` `present` null has no external source) |
| E11-KUJA-DAY-04 | time unknown, `cancellations ['houseSign']`, Mars in Cn, Moon and Venus Cp; groom without Kuja | As: `cancelledBy` `[]`, `cancelled` null (only the 7th is exempt); natal-cancelled stays **null** | convention: SPEC §3.4 [IMPL], §4.3, §10 item 23 (base rule RAMAN-M pp. 99–100; the two nulls have no external source) |
| E11-NEAR-02 | bride 1990-01-02 Delhi, time unknown (SWE: Moon in Aq all day, Śatabhiṣā → Pūrva Bhādrapadā; at the local-noon working moment 319.989764°, 0.614′ before the 320° boundary, 13.625333 °/day); groom 1986-11-03 06:15 IST Delhi (Moon 207.325421°, 160.47′ from 210°) | warnings exactly `[MATCH_TIME_UNKNOWN bride]` (1 sign, 2 nakṣatras), no `MATCH_NEAR_BOUNDARY` for either; the same with the roles swapped | convention: PLAN (10′ orb) and §5.1 [IMPL] |
| E11-VARIES-01 | E11-KUJA-DAY-01's pair: the bride's day (SWE: Moon 293.219° to 305.0757°, Śravaṇa → Dhaniṣṭhā at 00:14, Capricorn → Aquarius at 13:45 IST); the groom's Moon 194.534075° (Li, Svātī) | kūṭa `varies` false for Grahamaitrī only; `totalVaries` true (22, 24.5, 20), `meetsVaries` false; the three Moon-read doṣas vary; gaṇa rows: lords-maitrī and Garga vary, rāśi-aikya not; the bride's `open` true but for `signLord`; the bride's Kuja `holds`: JU-ME `always`, HOUSE-SIGN `sometimes`, LEO-AQ, OWN-EXALT, YUTI `never` | convention: SPEC §5.2.1 [IMPL], §4.5 (inputs SWE; base rules MC 6.22–6.34 and §2's tables; the determinacy has no external source) |
| E11-KUJA-CHALIT-01 | Mars 9th in the rāśi chart, 8th in the bhāva chart | `wholeSign` house 9 not in set; `chalit` house 8 in set | TRIVEDI p. 37 |

The two TIWARI case inputs also carry `sweInstant` (per partner `{jdUt, deltaTDays}`): the throwaway script's instant
(pyswisseph 2.10.03 `julday` of the IST clock time minus 5.5 h, read as UT) and its ΔT (`deltat_ex`, SWIEPH). The test
computes each chart at that instant with ΔT fixed (`withUserDeltaT`, as the cross-check harness fixes a case's
`delta_t`) and compares the Moon at 1e-5° and the warning's `arcmin` at 0.001′. The app path (`computeChart` from the
printed civil time in the `Asia/Kolkata` zone) is also run: its Moon differs by about 3e-5°, because the engine
converts civil UTC to UT1 (about 0.2 s in 1974) and uses SE 2.10.04's ΔT table; that path is checked on the printed
facts only (profiles, eight kūṭa points, total, doṣa, warning kind and boundary), all of which agree.

---------------------------------------------------------------------------------------------------

## 13. Review log

- 2026-12-07 (E11 step 1, spec delta). New file. Sources read: MC-KDJ pp. 306, 320–358; MC-MAH and MC-SHU searched;
  RAMAN-M pp. 82–100; TIWARI pp. 146–167; TRIVEDI preface, pp. 23–24, 36–37, 103–107; BPHS 3.55, 4.6–24; MAITREYA,
  PYJHORA, OJ as secondary. Throwaway scripts (outside the repository): a rule reference typed from the printed tables,
  used to cross-check the Graha Maitri table against TIWARI p. 152 (all legible cells equal), the Yoni table against
  MAITREYA (two cells differ, §10 item 2) and the enemy-pair zeros, the parity characterisations of §3.2, and the two
  TIWARI totals (28 and 8 reproduced; 8 only under `pitambara`).
- Request recorded for jaimini-misc §10.2: the tārā rule's verse is MC 6.24 (MC-KDJ pp. 332–333); that section still
  says the verse was not located.
- 2026-12-07 (E11 step 2, implementation). TS `src/engine/kuja.ts`, `matching.ts`, `dumpExt/matching.ts`; tests in
  `test/matching/`. All 58 vectors of E11.json pass; the §8.2 pair run (200 pairs, +O's file and oracle) gives 0
  mismatches. Spec text clarified, no rule changed: §5.1 message format (degrees two digits, display §4.4 `sign-dm`,
  and the four kind phrases; the oracle's unpadded "Ge 6°40′" differs only in the uncompared `message`); §5.2 the
  message variants, the vaśya-half variant restricted to the two nakṣatras that contain a half point; §8.2 the
  runner's chart path (dump cases, ΔT fixed) and files; §9 the strict orb is tested on the computed arc; §12 the
  `sweInstant` inputs added to E11-TOTAL-01/-02 and why the app path's Moon differs by about 3e-5°.
- 2026-12-07 (E11 step 3, reconciliation). `matching-ext` 0 mismatches on the 500-case cross-check (seed 4242) and on
  the variant sweep (40 cases × the 11 patches of `match-pairs.json`); the 200 §8.2 pairs 0 mismatches over 33,664
  compared leaves, every float bit-identical. The only differences were in the uncompared `message`, all on the oracle
  side (it predated the step-2 text): in 49 pair warnings, §5.1 unpadded degrees ("Ge 6°40′") and "Vaśya" capitalised
  mid-sentence; and, by reading (no pair has an unknown time), §5.2 one generic sentence instead of the variants. §5.2
  now gives each `detail` verbatim in a table (no rule changed); both sides' tests read that table, and the 200 pairs
  now agree on every `message` too.
- 2026-12-07 (E11 fix round 1, review findings). Rule change (§3.4, [IMPL], §10 item 23): a Kuja reference that
  could not be computed (unknown birth time) is no longer read as "not in the set". Per partner `has` is three-valued
  (present / absent / not assessed), the basis marks unassessed references with "?", and `present`, `KUJA-X-SAMYA`
  and `KUJA-X-NATAL-CANCELLED` are Kleene three-valued (`null` = undetermined; §3, §7 types). §5.2 gains the Kuja
  sentence (Lagna or every chalit reference not assessed; Kuja from the Moon may change with its sign). Message text
  (§5.1, §5.2): "passes through", "the time taken as a working assumption", the consequence of a vaśya-half change, the
  pādas and the half point stated as near-certain for a whole day inside one nakṣatra, "less than 0.1′", and the orb
  stated as the Moon's time (`t = arcmin·24/v` from the chart's Moon speed) with its direction (before / later, past
  / earlier). §0.4: duplicate enum-array entries are invalid input on both sides (the oracle now raises, as the
  schema does). §10 item 22: TIWARI pp. 157–158 item 2 (nāḍī-śuddhi alone) recorded and not adopted; item 4's page
  corrected to pp. 157–158 (read in the djvu text). Vectors E11-KUJA-SAMYA-02/-03 added and E11-TOTAL-01 given the
  §5.1 message with the SWE script's Moon speed (12.728824 °/day, 3.54 min). Both implementations: tests read the new
  §5.2 Kuja table; the 200 §8.2 pairs give 0 mismatches and all 65 warning messages equal; a 4000-pair random
  differential with unknown times (about half the partners), random settings and Moon speeds gives 0 differences in
  any field, messages included; `matching-ext` 0 mismatches on the 500-case cross-check (seed 4242).
- 2026-12-07 (E11 fix round 2, review findings). Rule changes ([IMPL], §10 item 23 rewritten): (1) an unavailable
  reference keeps its `byReference` entry (`houses` all twelve), and a cancellation that covers Mars in every in-set
  house decides it: `KUJA-X-NATAL-CANCELLED` is `cancelled(bride) ∧ cancelled(groom)` with `cancelled(P)` defined over
  the possibilities (§3.4), so Mars in Leo with the time unknown gives true, not null. (2) With the time unknown, Kuja
  is evaluated over the possibilities of the birth day (§4.3: the Moon's signs from `unknownTime.moonSigns`, Mars,
  Venus, Jupiter and Mercury from `unknownTime.arcs`), not at the working moment; without an `unknownTime` record
  every reference is unavailable (the §4.6 closed form). `KujaResult.byReference` entries are now `{houses, inSet,
  cancelledBy, cancelled}` with `inSet` and `cancelled` three-valued (§4.5, §7); §4.6 states the computation (the
  engine's factorisation; the oracle and the TS test helper enumerate every possibility literally); the §5.2 Kuja
  sentence has six rows (references that "may change during that day"; "the planets' signs during that day are not
  known"); §9 gains the soundness invariant. `chartKuja` takes the day from the E15 window computation because it runs
  before the `unknownTime` seam (§4.6). Vectors E11-KUJA-DAY-01 … -04 added (64 vectors): 1992-01-08 Delhi gives sāmya
  null (was true at the noon working moment), 1992-01-01 Delhi gives `present` null (was false). Results: all 64
  vectors pass on both sides; a 4000-pair random differential with unknown times and day signs crossing sign
  boundaries, seeds 4242 and 9001, gives 0 differences (716,754 and 713,258 leaves, 6,413 and 6,433 messages
  included); the 200 §8.2 pairs 0 mismatches and all 65 messages equal; `matching-ext` 0 mismatches on the 500-case
  cross-check (seed 4242, 24,470 leaves); for nine real days (Delhi, Reykjavik) every definite value of the
  unknown-time chart equals the value at each of 49 known times over the day, under four settings variants.
- 2026-12-07 (E11 fix round 3, review findings). Rule change (§5.1 [IMPL], §9): `MATCH_NEAR_BOUNDARY` is for a partner
  whose birth time is known; an unknown birth time gets `MATCH_TIME_UNKNOWN` only (the working moment's Moon is not a
  birth Moon a few minutes off, and §5.2 already covers the whole day), so each partner has at most one of the two.
  Vector E11-NEAR-02 added (65 vectors): 1990-01-02 Delhi, time unknown, whose noon Moon is 0.614′ from 320° (SWE in a
  throwaway script). E11-KUJA-SAMYA-02/-03 relabelled as conventions (source SPEC: §3.4 [IMPL], §10 item 23; base rule
  RAMAN-M p. 99), since Raman does not give their null outcomes; §12 states the convention kinds. §8.2: 24 unknown-time
  pairs MP-201 … MP-224 (a fixed plan, seed 2222: the two E11-KUJA-DAY days, Moon and Mars changing sign, Mars in Leo or
  Aquarius, both partners unknown, `chalit`, `['As']`, `['Mo','Ve']`), each side taking its own unknown-time path;
  MP-001 … MP-200 are unchanged. §5.1 `<T>`: the Moon's speed range 11.76–15.40 °/day (SWE, Lahiri, 1800–2399, sampled
  every 6 h and refined: 11.760, 15.401). §10 item 20: 1.875′ (it said 1.9′, where the message and E11-TOTAL-01 truncate
  the same 1.87536′ to 1.8′). §6 and §4.6: one Kuja assessment under the match's settings feeds both DOSHA-KUJA and
  `MatchResult.kuja` (it was the chart's own `kuja`, computed under the chart's settings, so the two could disagree when
  the settings differ); `chartKuja` reads the chart's `unknownTime`, which the seams set first. §0.4: the settings
  catalogue flags (unverified, disputed with sources). §10 item 4 (no vaśya-split setting) submitted for the owner's
  sign-off. Results: all 65 vectors pass on both sides; the 224 §8.2 pairs give 0 mismatches (43,078 leaves, 4,968 in
  the unknown-time pairs) and all 95 warning messages equal (29 `MATCH_TIME_UNKNOWN`).
- 2026-12-07 (E11 fix round 4, verifier findings). No rule change. §6: the "never a mixture" sentence was false for a
  direct caller (a `chalit` match over charts computed under another chalit system counted the charts' bhāvas), so §6
  now says what comes from where: every chart fact is the chart's own, computed under `chart.settings`; only
  `settings.matching` is the match's; `MatchResult.kuja` = `kujaOfChart(chart, settings)`, equal to `chart.kuja`
  whenever the two `matching.kuja` agree (always through IPC). The match neither recomputes nor rejects such charts.
  New §9 invariant with its test case (1960-01-20 16:00 CET Oslo: Śrīpati Mo 5, Ve 6, Ma 6; Placidus Mo 4, Ve 5, Ma 6;
  pyswisseph in a throwaway script), checked on both sides. §12: E11-KUJA-DAY-01 … -04 now name `SPEC` as their source
  (SWE inputs and the printed base rules in the locator), the table rows say so, and a test holds every `convention`
  vector to `PLAN` or `SPEC`. §10 item 4: the owner's sign-off is still pending. Results: all 65 vectors pass on both
  sides; the 224 §8.2 pairs give 0 mismatches (43,078 leaves, 95 warning messages); the 500-case cross-check (seed
  4242) gives no mismatches (`matching-ext` 28,008 leaves per side).
- 2026-12-07 (E11 fix round 5, the Vaśya-split leftover). No rule change. §10 item 4 rewritten: the orchestrator asked
  for PF E11 item 2's split setting unless the sources show the request wrong. Every source that splits Sagittarius and
  Capricorn splits them at 15° (BPHS 4.17–20, TIWARI p. 148, OJ, MAITREYA; PyJHora's pada mapping is its own declared
  approximation of the 15° rule). The one differing reading, found this round in MC 6.23's four commentaries
  (Piyūṣadhārā and Pītāmbarā MC-KDJ pp. 331–332, Mahīdhara MC-MAH p. 101, Śukla), classes the signs whole (human Ge, Vi,
  Li; water Cn, Cp, Aq, Pi; Sagittarius unnamed) inside MC's relational point scheme (item 21), so it is not a split of
  §1.1's classes, and the one class-point table printed with it (Śukla's, after 6.23) is unreadable in the OCR and
  places no half-sign; no setting is added. §2.2 says so, and §0.4 points to items 2–5. Citations: MC-KDJ pages read off
  the printed headers of the djvu text (329, 331 and 333 are printed; the OCR reads 331 as "३२१"): MC 6.21 and DM's guṇa
  list are on p. 329 (were cited as p. 320), MC 6.22 with the Piyūṣadhārā and DM's varṇa division on p. 330 (were p. 320
  and p. 321), MC 6.23 with DM's vaśya division on p. 331 (was p. 321); §2.1, §2.2, §3.2 and the E11.json locators of
  E11-VARNA vectors and E11-TOTAL's DM line are corrected (text only). New test `test/matching/vashya-split.test.ts`:
  the §10 item 4 record against the source sentences, transcribed from BPHS, MC-KDJ, MC-MAH, TIWARI and PyJHora, and no
  Vaśya-split key in the matching settings.
- 2026-12-07 (E11 fix round 6). No rule change. Tests only: `test/matching/compute-match.test.ts` no longer gates its
  four unknown-time blocks on E15 (the `E15_LANDED` probe and its skips are gone; E15 has landed, so a regression of
  `resolveUnknownTime` now fails the suite instead of skipping it), and `test/matching/match-pairs.test.ts` requires the
  §8.2 pair file instead of skipping when it is missing. §10 item 4 is unchanged: the SCOPE.md record of the Vaśya-split
  decision is requested from the orchestrator.
- 2026-12-08 (integration leftovers). No rule change. §10 item 4 now cites the orchestrator's ruling 2
  (docs/plan/SCOPE.md, "Orchestrator rulings after the Wave 1 engine integration" (2026-12-08): "Vaśya split (PF E11
  item 2): not added"); `test/matching/vashya-split.test.ts` checks the pointer and that SCOPE.md's ruling 2 says it.
  New §8.3: the §8.2 comparison was gated on `JYOTISH_ORACLE_PYTHON`, which the gate never set, so no gate stage
  compared kūṭa points, doṣas or match warnings (§8.1 covers one chart's Kuja and Moon only). Both dump runners now
  write the pair leg (the 224 §8.2 pairs, then one random pair per plain case) beside their dumps, and
  `oracle/compare.py` compares the two; the vitest file also finds the venv at `oracle/.venv`. Results: on 200 cases
  (`gen_cases.py 200 --seed 7171`) the leg has 424 pairs (224 + 200 random) and gives 0 mismatches over 73,548
  compared leaves (the 135 warning messages, not compared, are equal too; 0 errors on either side), beside 0 dump
  mismatches; a changed gaṇa basis and Tārā
  points in the TypeScript sidecar give 2 mismatches and exit 1, and a missing sidecar gives exit 1.
- 2026-12-08 (integration leftovers, round 2). No rule change. §8.3 gains "Unique ids": the comparison matches pairs
  by id, and a case id may contain `+`, so two different random pairs could build the same id (`a+b` with `c`, and `a`
  with `b+c`, both `XP:a+b+c`) and one of them would never be compared, with no error. Both runners now refuse a leg
  whose ids repeat (TS `gatePairs` throws and `scripts/dump-ts.mjs` exits 1 with no sidecar; the oracle's `gate_pairs`
  raises and `oracle/dump.py` writes one `<match leg>` error entry), and `oracle/compare.py` counts an id repeated in
  either sidecar as a mismatch. Vectors (ids written out from the §8.3 rule): TS in
  `test/matching/match-pairs.test.ts` (the colliding leg, a repeated id inside the pair file, `runGateLeg` leaving no
  sidecar); oracle in the same file, run with the oracle's Python when one is found (`gate_pairs`, `compare_match_pairs`
  and compare.py's exit status on a sidecar with a repeated id, which the comparison by id alone reports as 0
  mismatches). Pipeline, end to end: the four cases `a+b`, `c`, `a`, `b+c` make dump-ts.mjs exit 1, dump.py write the
  error entry and compare.py exit 1. The gate leg itself, re-run on 200 fresh cases (`gen_cases.py 200 --seed 8808`):
  424 pairs (224 + 200 random) on each side, 424 distinct ids, 0 errors, 143 warnings on each side; 0 pair mismatches
  and 0 dump mismatches, compare.py exit 0.
- 2026-12-08 (orchestrator). No rule change. §8.3 "Comparison" names `--require-match-pairs`, repeated case and pair
  ids, a one-sided empty sidecar and an entry without a result (`<entry>`), as `oracle/compare.py` does
  (`oracle/tests/test_compare.py`). The same pass makes compare.py refuse, with exit 2, a dump entry that is not an
  object or has no string or integer `id` and a sidecar entry without a string `id`. Before, a non-object dump entry
  ended in a traceback with exit 1, and id-less sidecar entries were matched to each other under no id and passed.
  Under `--require-match-pairs`, two dumps without a case are now a mismatch (`<cases>`). `test_compare.py` gains
  vectors for the §8.2 warnings rule, written from that rule: a warning whose `code` differs, or one present on one
  side only, is a mismatch; a different `message` alone is not. Before, a comparison that dropped every warning passed
  every oracle test.
- 2026-12-08 (fix round, oracle). No rule change for computed pairs. §8.3 "Comparison" now defines a computed result
  as a `match` object with a numeric `total` (MatchResult.total, §7): before, any non-empty `match` object counted, so
  two entries `{id, match: {warnings: []}}` passed under `--require-match-pairs` ("1 pairs, 0 mismatches", exit 0);
  now each is an `<entry>` mismatch. A sidecar entry whose `match.warnings` is not a list of objects (`["x"]`,
  `{"a": 1}`, `5`, `[null]`, `null`) is an input error (exit 2) naming the entry; before, compare.py ended in a
  traceback with exit 1, or (for `null`) read it as an empty list. A `match` object without a `warnings` key is no
  longer given an empty list before the comparison, so the key missing on one side is a mismatch. Input-error messages
  quote the offending value as JSON with its type (a dump id `1.0` read "id 1"). Vectors in
  `oracle/tests/test_compare.py`, written from these rules (201, 0 failed; against the previous compare.py 44 fail and
  the malformed-warnings test stops on its AttributeError); `oracle/tests/test_matching.py` "CM §8.3 gate leg" now
  judges sidecars beside two equal one-case dumps, since two empty dumps are a `<cases>` mismatch of their own under
  the flag (it had failed "required: equal sidecars pass" since that rule). Gate leg re-run on 200 fresh cases
  (`gen_cases.py 200 --seed 9417`): 424 pairs on each side, every one with a numeric `total` and a list of warning
  objects (137 warnings), 0 errors; "OK: no mismatches", "match pairs: 424 pairs, 0 mismatches", exit 0.
- 2026-12-08 (host + oracle + docs, after orchestrator rulings 13–15). No rule change for computed pairs. §8.3
  "Comparison": under `--require-match-pairs` a dump case that holds no key but `id` and `error` is now a mismatch (key
  `<case>`, "case in A holds no section", once per case and side). Before, two dumps `[{"id": "R0001"}]` with equal
  sidecars passed ("OK: no mismatches", exit 0), because two such cases compare equal and nothing is compared; the
  `<cases>` rule caught only dumps with no case at all. Without the flag the rule does not apply. A malformed command
  line is now a usage error (exit 2: the reason, then the usage line), as compare.py's docstring always said: before,
  `--examples x`, `--examples` or `--json` with no value ended in a traceback with exit 1, and `--json
  --require-match-pairs` wrote a report file named after the flag, dropped the gate's flag and exited 0. Vectors in
  `oracle/tests/test_compare.py` (269, 0 failed; against the previous parsing and without the new rule, 38 of them
  fail). Gate cross-check re-run with the new `panchanga-birth-ext` section registered: `gen_cases.py 500 --seed 4242`
  gives "OK: no mismatches" and "match pairs: 724 pairs, 0 mismatches", and `gen_cases.py 200 --seed 9491` gives "OK:
  no mismatches" and "match pairs: 424 pairs, 0 mismatches", exit 0 both; 0 errors on either side.
- 2026-12-08 (fix round, host + oracle + docs). No rule change for computed pairs. §8.3 "Comparison": under
  `--require-match-pairs` a section that is null in every case that holds it on a side is now a mismatch (key
  `<section>`, "section in A is null in every case that holds it", once per section and side; the example names the
  section and the number of cases that hold it). Before, two dumps `[{"id": "R1", "ayanamsa": null, "bodies": null}]`
  with equal sidecars passed ("OK: no mismatches", "match pairs: 1 pairs, 0 mismatches", exit 0): a null section is
  still a section, so the `<case>` rule does not see it, and null against null compares nothing. A dump runner writes
  null for an extension section that raises, so an extension that raised in every case on both sides left only stderr
  lines. A section null in some cases only is compared case by case as before; without the flag the rule does not
  apply. In the gate's 500 cases (seed 4242) no section is null in any case on either side, so the rule changes
  nothing there; with `panchanga-birth-ext` set to null in all 500 cases on both sides, compare.py now gives two
  `<section>` mismatches and exit 1, where the previous compare.py gave "OK: no mismatches" and exit 0. Vectors in
  `oracle/tests/test_compare.py` (287, 0 failed; 18 new, 9 of which fail without the rule);
  `oracle/tests/test_matching.py` "CM §8.3 gate leg" unchanged (33, 0 failed). Gate cross-check re-run
  (`gen_cases.py 500 --seed 4242`, `compare.py --stats --require-match-pairs`): "[dump-ts] 500 cases, 0 errors", 0
  oracle stderr lines, "OK: no mismatches", "match pairs: 724 pairs, 0 mismatches", exit 0.
- 2026-12-08 (fix round 2, host + oracle + docs). No rule change for computed pairs. §8.3 "Comparison": the
  `<section>` rule of the previous entry now looks at each case. Under `--require-match-pairs` a top-level section
  that is null in the same case on both sides is a mismatch, once per section, case and side ("section in A is null,
  as in B"; the example names the case and the section). Before, a section counted only when it was null in every case
  that held it, so two runners that raised on the same cases and not on others (a shared limitation at some places, say)
  compared null against null there and passed: three cases with `x-ext` null in the second on both sides gave "OK: no
  mismatches", exit 0; they now give two `<section>` mismatches for that case and exit 1. A section null on one side
  only stays a "null vs value" mismatch with or without the flag, so the rule adds nothing there; cases are matched by
  id, as the dumps are. No section of the gate's cases is null by its contract: the cases lie at latitudes −60° to 66°,
  and `shadbala`, the one top-level section a contract can null (strength §B3.0, a Vedic day without a usable sunrise),
  was non-null in 480 oracle probes at 66° N and 60° S around both solstices, 1900–2100. Without the flag the rule does
  not apply. Vectors in `oracle/tests/test_compare.py` (312, 0 failed; the null-section test has 43, of which 20 fail
  against the previous compare.py, the null-in-1-of-3-cases vectors among them); `oracle/tests/test_matching.py`
  "CM §8.3 gate leg" unchanged (33, 0 failed). Gate cross-check re-run (`gen_cases.py 500 --seed 4242`, `compare.py
  --stats --require-match-pairs`): "[dump-ts] 500 cases, 0 errors", "match pairs: 724 pairs (224 from the §8.2 pair
  file, 500 random), 0 errors", 0 stderr lines on either side, no section null in any case, "OK: no mismatches",
  "match pairs: 724 pairs, 0 mismatches", exit 0. With `panchanga-birth-ext` set to null in case R0002 on both sides
  of those dumps, compare.py gives two `<section>` mismatches and exit 1; the previous compare.py gave "OK: no
  mismatches", exit 0.
- 2026-12-09 (Wave 2A close, engine + oracle; orchestrator ruling W8: a fact that varies over the birth day is marked
  wherever it is stated, a fact that cannot vary never is). New §5.2.1: `KootaScore.varies`, `MatchResult.totalVaries`,
  `threshold.meetsVaries`, `MatchDosha.varies` and `MatchException.varies` (the three Moon-read doṣas and their rows;
  none on `DOSHA-KUJA`) and `MoonProfile.open`, computed over every pair of possibilities: the Moon cells (pāda starts
  and the vaśya half points 255° and 285°) its `unknownTime.arcs.Mo` arc touches, each with the values `strong` of
  its navāṃśa lord takes over the day. §4.5: `KujaCancellation.holds` (`always` iff `applies`; `never` where the rule
  holds in no in-set possibility of any reference; else `sometimes`; the §4.6 closed form `sometimes`). §7 shapes,
  §8.2 (the oracle's unknown-time record now carries the arcs of all seven grahas), §9 determinacy invariant, §12
  vector E11-VARIES-01 (66 vectors). Before, the Compare surface could say only that the scores "may differ" (§5.2),
  so it marked every kūṭa of an unknown birth day, Grahamaitrī included where it cannot change (E11-VARIES-01:
  Saturn rules both of the day's signs). Results: E11-VARIES-01 passes on both sides (TS: the hand table at 8 Moons
  per row, every field, the swapped roles, and the bride at 00:05, 06:00, 13:40, 13:50 and 23:55 IST, whose known-time
  matches equal the unknown-time one on every kūṭa it does not mark; oracle 58 checks); test/matching/determinacy.test.ts
  (10 tests: cells, the vaśya half, strength alone, the Moon as navāṃśa lord, no record, 40 random days against a
  brute force that samples the Moon's arc instead of using cells, `holds` over 2000 known charts); dropping the vaśya
  half points from the cells fails three of them. oracle/tests/test_matching.py 4,208,449 checks, 0 failed. The 224
  §8.2 pairs (24 with an unknown birth time) give 0 mismatches with every new field compared (a flipped `open.vashya`
  and a changed `holds` are 2 mismatches). Stale checks updated to the new requirement: two `threshold` equalities and
  the result and profile key lists gain the new fields, `bruteKuja` (test/matching/helpers.ts) computes `holds` from
  its definition, and the TS and oracle convention counts are 9 and 66. TS declares the new fields optional (§7 note).
  Gate cross-check (`gen_cases.py 500 --seed 4242`, `compare.py --stats --require-match-pairs`): "[dump-ts] 500
  cases, 0 errors", "OK: no mismatches", "match pairs: 724 pairs, 0 mismatches"; every Kuja cancellation of
  `matching-ext` (2,500) and every pair carries the new fields on both sides.
- 2026-12-09 (Wave 2A close, QA finding). No rule change. The bride's Moon at 24:00 IST was misquoted: 305.0708° for
  1992-01-08 (E11-KUJA-DAY-01, copied into E11-VARIES-01 here in §5.2.1 and §12) and 221.846° for 1992-01-01
  (E11-KUJA-DAY-02). pyswisseph 2.10.03 with the bundled ephemeris files (`FLG_SWIEPH | FLG_SIDEREAL`, `SIDM_LAHIRI`,
  `swe.calc_ut` at 18:30 UT) gives 305.075715° and 221.851124°; the engine's `unknownTime.arcs.Mo.hi` gives 305.07570°
  and 221.85111°. E11.json carries 305.0757 and 221.8511 (and the last E11-VARIES-01 cell's arc end), with a dated note
  in each vector's `how`; no sign, nakṣatra, cell, kūṭa or expected result changes. The 00:00 values (293.219°,
  209.5784°) and the ingress times (00:14, 13:45; 00:49, 04:13, 07:18 IST) re-check to the minute. The arc-end checks
  of E11-NEAR-02 and E11-VARIES-01 in `test/matching/e11-external.test.ts` are held to 1e-3° (they were 0.01°, credited
  to the app's UT1 and ΔT, an effect of about 1e-5°, §12), as the groom's Moon already is, and E11-KUJA-DAY-01/-02 now
  check their quoted 00:00 and 24:00 Moons to the same 1e-3°.
- 2026-12-09 (Wave 2A close, QA finding on ruling W8). No rule change. §7: the Wave 2A close fields are required in
  `src/shared/types/matching.ts` (`holds`, `KootaScore.varies`, `totalVaries`, `meetsVaries`, and `varies` of the
  Moon-read doṣas and their exceptions), so a producer that omits one no longer compiles and a consumer never reads a
  varying fact as plain. `MatchDosha` and `MatchException` are discriminated by `ruleId` (`MoonDosha` / `KujaDosha`,
  `MoonDoshaException` / `KujaException`): `varies` cannot be set on `DOSHA-KUJA` or a `KUJA-X-*` row. The one-pair
  builders return `KootaPoints` and `MoonDoshaAtMoons`. The §7 note that said the fields were optional is amended.
