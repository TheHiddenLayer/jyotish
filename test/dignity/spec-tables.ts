/**
 * Tables copied VERBATIM from docs/spec/jaimini-misc.md by a copy script (one string per markdown row).
 * Do not edit by hand; the tests parse every row so that each cell of the spec vectors is checked.
 */


export const SIGN_LORDS: readonly string[] = [
  "| s | Sign | Abbr | Lord (single, Parashari) | Co-lord (Jaimini/PVR) | Modality | Parity |",
  "|---|---|---|---|---|---|---|",
  "| 0 | Aries | Ar | MA | – | movable | odd |",
  "| 1 | Taurus | Ta | VE | – | fixed | even |",
  "| 2 | Gemini | Ge | ME | – | dual | odd |",
  "| 3 | Cancer | Cn | MO | – | movable | even |",
  "| 4 | Leo | Le | SU | – | fixed | odd |",
  "| 5 | Virgo | Vi | ME | – | dual | even |",
  "| 6 | Libra | Li | VE | – | movable | odd |",
  "| 7 | Scorpio | Sc | MA | KE | fixed | even |",
  "| 8 | Sagittarius | Sg | JU | – | dual | odd |",
  "| 9 | Capricorn | Cp | SA | – | movable | even |",
  "| 10 | Aquarius | Aq | SA | RA | fixed | odd |",
  "| 11 | Pisces | Pi | JU | – | dual | even |",
]

export const EXALT: readonly string[] = [
  "| Planet | Exaltation sign (s) | Deep exaltation (sign°) | Deep exaltation (abs °) | Debilitation sign (s) | Deep debilitation (abs °) |",
  "|---|---|---|---|---|---|",
  "| SU | Ar (0) | 10 | 10 | Li (6) | 190 |",
  "| MO | Ta (1) | 3 | 33 | Sc (7) | 213 |",
  "| MA | Cp (9) | 28 | 298 | Cn (3) | 118 |",
  "| ME | Vi (5) | 15 | 165 | Pi (11) | 345 |",
  "| JU | Cn (3) | 5 | 95 | Cp (9) | 275 |",
  "| VE | Pi (11) | 27 | 357 | Vi (5) | 177 |",
  "| SA | Li (6) | 20 | 200 | Ar (0) | 20 |",
]

export const MT: readonly string[] = [
  "| Planet | Own signs | MT sign | MT range in sign `[lo, hi)` | Remainder of MT sign |",
  "|---|---|---|---|---|",
  "| SU | Le | Le | [0, 20) | [20, 30) own |",
  "| MO | Cn | Ta | [3, 30) | [0, 3) exaltation (Ta is not an own sign of MO) |",
  "| MA | Ar, Sc | Ar | [0, 12) | [12, 30) own |",
  "| ME | Ge, Vi | Vi | [15, 20) | [0, 15) exaltation; [20, 30) own |",
  "| JU | Sg, Pi | Sg | [0, 10) | [10, 30) own |",
  "| VE | Ta, Li | Li | [0, 15) | [15, 30) own |",
  "| SA | Cp, Aq | Aq | [0, 20) | [20, 30) own |",
]

export const NODES: readonly string[] = [
  "| Scheme | Source | RA exalt | RA debil | RA MT | RA own | KE exalt | KE debil | KE MT | KE own |",
  "|---|---|---|---|---|---|---|---|---|---|",
  "| `bphs47` (**default**) | **[VERIFIED BPHS 47.34-39½]** \"The exaltation Rasi of Rahu is Vrishabh. The exaltation Rasi of Ketu is Vrischik. The Multrikonas of Rahu and Ketu are Mithun and Dhanu. The own Rasis of Rahu and Ketu are Kumbh and Vrischik.\" | Ta | Sc | Ge | Aq | Sc | Ta | Sg | Sc |",
  "| `bphs47AltOwn` | **[VERIFIED BPHS 47.34-39½]** \"Some sages … Kanya is the own Rasi of Rahu and Meen is the own Rasi of Ketu\" | Ta | Sc | Ge | Vi | Sc | Ta | Sg | Pi |",
  "| `pvr` | **[VERIFIED PVR Table 6]** | Ge | Sg | Vi | Aq | Sg | Ge | Pi | Sc |",
  "| `none` | – | – | – | – | – | – | – | – | – |",
]

export const NATURAL: readonly string[] = [
  "| p \\ q | SU | MO | MA | ME | JU | VE | SA |",
  "|---|---|---|---|---|---|---|---|",
  "| SU | – | F | F | N | F | E | E |",
  "| MO | F | – | N | F | N | N | N |",
  "| MA | F | F | – | E | F | N | N |",
  "| ME | F | E | N | – | N | F | N |",
  "| JU | F | F | F | E | – | E | N |",
  "| VE | E | E | N | F | N | – | F |",
  "| SA | E | E | E | F | N | F | – |",
]

export const PANCHADHA: readonly string[] = [
  "| Naisargika \\ Tatkalika | FRIEND | ENEMY |",
  "|---|---|---|",
  "| FRIEND | GREAT_FRIEND (adhimitra) | NEUTRAL (sama) |",
  "| NEUTRAL | FRIEND (mitra) | ENEMY (shatru) |",
  "| ENEMY | NEUTRAL (sama) | GREAT_ENEMY (adhishatru) |",
]

export const DRISHTI_OFFSETS: readonly string[] = [
  "| Planet | Aspected houses (counted inclusively from the planet's sign) | Sign offsets `+k` |",
  "|---|---|---|",
  "| SU, MO, ME, VE | 7 | +6 |",
  "| MA | 4, 7, 8 | +3, +6, +7 |",
  "| JU | 5, 7, 9 | +4, +6, +8 |",
  "| SA | 3, 7, 10 | +2, +6, +9 |",
  "| RA, KE (`drishti.nodes`) | `seventhOnly` (**default**): 7. `none`: no aspects. `jupiterLike`: 5, 7, 9 | +6 / – / +4, +6, +8 |",
]

export const SPUTA_GENERAL: readonly string[] = [
  "| δ range | value |",
  "|---|---|",
  "| [0, 30] | 0 |",
  "| (30, 60] | (δ − 30)/2 |",
  "| (60, 90] | (δ − 60) + 15 |",
  "| (90, 120] | (120 − δ)/2 + 30 |",
  "| (120, 150] | 150 − δ |",
  "| (150, 180] | 2(δ − 150) |",
  "| (180, 300] | (300 − δ)/2 |",
  "| (300, 360) | 0 |",
]

export const RASI: readonly string[] = [
  "| Sign | Aspects |",
  "|---|---|",
  "| Ar | Le, Sc, Aq |",
  "| Ta | Cn, Li, Cp |",
  "| Ge | Vi, Sg, Pi |",
  "| Cn | Ta, Sc, Aq |",
  "| Le | Ar, Li, Cp |",
  "| Vi | Ge, Sg, Pi |",
  "| Li | Ta, Le, Aq |",
  "| Sc | Ar, Cn, Cp |",
  "| Sg | Ge, Vi, Pi |",
  "| Cp | Ta, Le, Sc |",
  "| Aq | Ar, Cn, Li |",
  "| Pi | Ge, Vi, Sg |",
]

export const BALADI_TABLE: readonly string[] = [
  "| d in sign | Odd sign | Even sign | Result fraction (BPHS 45.4) |",
  "|---|---|---|---|",
  "| [0, 6) | Bala | Mrita | Bala ¼ |",
  "| [6, 12) | Kumara | Vriddha | Kumara ½ |",
  "| [12, 18) | Yuva | Yuva | Yuva full |",
  "| [18, 24) | Vriddha | Kumara | Vriddha \"negligible\" |",
  "| [24, 30) | Mrita | Bala | Mrita nil |",
]

export const T_DG: readonly string[] = [
  "| # | Planet | λ (abs °) | Expected | Edge being tested |",
  "|---|---|---|---|---|",
  "| 01 | MO | 33.0 | MOOLATRIKONA | MO Ta 3° boundary goes to MT |",
  "| 02 | MO | 32.9999 | EXALTED | below 3° |",
  "| 03 | ME | 165.0 | MOOLATRIKONA | ME Vi 15° boundary |",
  "| 04 | ME | 164.9999 | EXALTED | |",
  "| 05 | ME | 170.0 | OWN | Vi 20° boundary goes to own |",
  "| 06 | SU | 140.0 | OWN | Le 20° boundary |",
  "| 07 | SU | 139.9999 | MOOLATRIKONA | |",
  "| 08 | SA | 0.0 | DEBILITATED | 0° Aries |",
  "| 09 | JU | 95.0 | EXALTED | deep exaltation point |",
  "| 10 | VE | 150.0 | DEBILITATED | Vi 0° |",
  "| 11 | MA | 12.0 | OWN | Ar 12° boundary |",
  "| 12 | MA | 11.9999 | MOOLATRIKONA | |",
  "| 13 | JU | 250.0 | OWN | Sg 10° |",
  "| 14 | VE | 195.0 | OWN | Li 15° |",
  "| 15 | SA | 320.0 | OWN | Aq 20° |",
  "| 16 | SA | 300.0 | MOOLATRIKONA | Aq 0° |",
  "| 17 | MO | 45.0, `exaltationScope=wholeSign` | EXALTED | variant |",
  "| 18 | KE | 220.0 (Sc), `nodeScheme=bphs47` | EXALTED | exalt beats own |",
  "| 19 | RA | 70.0 (Ge), `nodeScheme=pvr` | EXALTED | |",
  "| 20 | RA | 70.0 (Ge), `nodeScheme=bphs47` | MOOLATRIKONA | |",
]

export const T_RL: readonly string[] = [
  "| p | SU | MO | MA | ME | JU | VE | SA |",
  "|---|---|---|---|---|---|---|---|",
  "| SU | – | GF | GF | F | GF | N | GE |",
  "| MO | GF | – | E | GF | E | E | F |",
  "| MA | GF | N | – | GE | N | F | F |",
  "| ME | GF | N | E | – | F | GF | E |",
  "| JU | GF | N | N | N | – | **GE** | F |",
  "| VE | N | GE | F | GF | E | – | N |",
  "| SA | GE | N | N | N | F | N | – |",
]

export const T_GD: readonly string[] = [
  "| Planet in | Target sign | Expected |",
  "|---|---|---|",
  "| MA Ar | Cn (4th) | true |",
  "| MA Ar | Sc (8th) | true |",
  "| MA Ar | Le (5th) | false |",
  "| JU Pi | Cn (5th) | true |",
  "| JU Pi | Sc (9th) | true |",
  "| SA Cp | Pi (3rd) | true |",
  "| SA Cp | Li (10th) | true |",
  "| SA Cp | Ta (5th) | false |",
  "| SU Aq | Le | true |",
  "| VE Le | Sc | false |",
  "| RA Ta, default | Sc | true |",
  "| RA Ta, default | Vi | false |",
  "| RA Ta, `jupiterLike` | Vi | true |",
  "| any | own sign | false |",
]

export const T_SD: readonly string[] = [
  "| δ | General (SU/MO/ME/VE) | MA | JU | SA |",
  "|---|---|---|---|---|",
  "| 0 | 0 | 0 | 0 | 0 |",
  "| 30 | 0 | 0 | 0 | 0 |",
  "| 45 | 7.5 | 7.5 | 7.5 | 30 |",
  "| 60 | 15 | 15 | 15 | 60 |",
  "| 75 | 30 | 37.5 | 30 | 52.5 |",
  "| 90 | 45 | 60 | 45 | 45 |",
  "| 105 | 37.5 | 45 | 52.5 | 37.5 |",
  "| 120 | 30 | 30 | 60 | 30 |",
  "| 135 | 15 | 15 | 45 | 15 |",
  "| 150 | 0 | 0 | 30 | 0 |",
  "| 150.5 | 1 | 1 | 1 | 1 |",
  "| 165 | 30 | 30 | 30 | 30 |",
  "| 180 | 60 | 60 | 60 | 60 |",
  "| 195 | 52.5 | 60 | 52.5 | 52.5 |",
  "| 210 | 45 | 60 | 45 | 45 |",
  "| 225 | 37.5 | 45 | 52.5 | 37.5 |",
  "| 240 | 30 | 30 | 60 | 30 |",
  "| 255 | 22.5 | 22.5 | 45 | 45 |",
  "| 270 | 15 | 15 | 30 | 60 |",
  "| 285 | 7.5 | 7.5 | 7.5 | 30 |",
  "| 300 | 0 | 0 | 0 | 0 |",
  "| 330 | 0 | 0 | 0 | 0 |",
]

export const T_AV_BALADI: readonly string[] = [
  "| λ | Expected | Note |",
  "|---|---|---|",
  "| 0 | Bala | odd |",
  "| 5.9999 | Bala | |",
  "| 6 | Kumara | boundary |",
  "| 12 | Yuva | |",
  "| 18 | Vriddha | |",
  "| 24 | Mrita | |",
  "| 29.9999 | Mrita | |",
  "| 30 | Mrita | even sign, 0° |",
  "| 35.99 | Mrita | |",
  "| 36 | Vriddha | |",
  "| 59.9999 | Bala | |",
  "| Cn 23° (113) | Kumara | [PUB-PVR §15.4.1] |",
  "| Li 19° (199) | Vriddha | [PUB-PVR] |",
  "| Sg 14° (254) | Yuva | [PUB-PVR] |",
  "| Pi 27° (357) | Bala (Saisava) | [PUB-PVR] |",
]

export const T_GY: readonly string[] = [
  "| # | UT instant | Pair | Sep (°) | β_a | β_b | mag_a | mag_b | northernLatitude | brightness |",
  "|---|---|---|---|---|---|---|---|---|---|",
  "| GY-01 | 2020-12-21 18:00 | JU, SA | 0.001603 | −0.480279 | −0.378506 | −1.98 | +0.68 | **SA** | **JU** |",
  "| GY-02 | 2017-10-05 12:00 | MA, VE | 0.122392 | +1.170225 | +1.371747 | +1.82 | −3.91 | VE | VE |",
  "| GY-03 | 2016-08-27 22:00 | VE, JU | 0.020225 | +1.167496 | +1.100297 | −3.88 | −1.68 | VE | VE |",
  "| GY-04 | 2023-03-02 12:00 | VE, JU | 0.265865 | −0.605917 | −1.107113 | −3.94 | −2.09 | VE | VE |",
  "| GY-05 | 2024-08-14 12:00 | MA, JU | 0.069546 | −0.389589 | −0.693972 | +0.81 | −2.17 | **MA** | **JU** |",
]
