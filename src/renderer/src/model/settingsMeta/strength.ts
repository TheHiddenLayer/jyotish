/** Settings catalogue unit `strength`: `strength.*` except `shadbala.yuddha` (strength §B11). W1 owner E7b. */
import { bo, en, fx, nm, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  en('strength.ashtakavarga.bavVariant', 'Bhinnāṣṭakavarga tables', 'strength §A2', 'Whose tables of benefic places give the bindus: BPHS ch. 66, Varāhamihira (Bṛhat Jātaka 9.1–9.7), or BPHS read literally, errata included.', [['bphs', 'BPHS'], ['varahamihira', 'Varāhamihira'], ['bphsLiteralText', 'BPHS literal text']]),
  bo('strength.ashtakavarga.savIncludesLagna', 'Sarvāṣṭakavarga includes the Lagna', 'strength §A2.3', 'Off: the Sarvāṣṭakavarga adds the seven grahas’ bindus only. Adding the Lagna’s is not specified, so it stays off.', { readOnly: true }),
  en('strength.ashtakavarga.ekadhipatya.emptyGreaterRule', 'Ekādhipatya: empty sign greater', 'strength §A5', 'In ekādhipatya śodhana, when the empty sign of a pair with one lord has more bindus than the occupied one: make it equal to the occupied sign (P. V. R. Narasimha Rao’s rule), or take the occupied sign’s bindus from it (R. Santhanam’s reading of BPHS ch. 68).', [['makeEqual', 'Make equal'], ['subtractOccupied', 'Subtract occupied']]),
  en('strength.ashtakavarga.ekadhipatya.equalOneOccupied', 'Ekādhipatya: equal, one occupied', 'strength §A5', 'When the two signs of a pair hold equal bindus and only one is occupied, a case the rules of BPHS ch. 68 do not state: the empty sign becomes 0, which P. V. R. Narasimha Rao’s printed answer to his Exercise 22 needs, or both stay.', [['emptyToZero', 'Empty to 0'], ['noChange', 'No change']]),
  en('strength.ashtakavarga.ekadhipatya.occupants', 'Ekādhipatya occupants', 'strength §A5', 'Which bodies make a sign occupied.', [['planetsLagnaNodes', 'Planets, Lagna, nodes'], ['planetsLagna', 'Planets, Lagna'], ['planetsNodes', 'Planets, nodes'], ['planetsOnly', 'Planets only']]),
  en('strength.ashtakavarga.rasiMultiplier.virgo', 'Rāśi multiplier: Virgo', 'strength §A6', 'Virgo’s multiplier in the rāśi piṇḍa: 5, which reproduces P. V. R. Narasimha Rao’s printed answer to his Exercise 22, or 6, as the BPHS text and his own Table 28 give it.', [[5, '5'], [6, '6']]),
  en('strength.ashtakavarga.rasiMultiplier.capricorn', 'Rāśi multiplier: Capricorn', 'strength §A6', 'Capricorn’s multiplier in the rāśi piṇḍa: 5, as the BPHS chart and worked example use, or 6, as its verse reads.', [[5, '5'], [6, '6']]),
  en('strength.ashtakavarga.grahaMultiplierSet', 'Graha multipliers', 'strength §A6', 'The multipliers of the graha piṇḍa: those of the BPHS tables and worked examples (Sun, Moon, Mercury and Saturn 5), or those of its verse (the same four 6). Mars 8, Jupiter 10 and Venus 7 in both.', [['table', 'Table'], ['verseText', 'Verse text']]),
  en('strength.ashtakavarga.trikona.twoZerosRule', 'Trikoṇa: two zeros', 'strength §A4', 'In trikoṇa śodhana a trine with a sign of 0 bindus is left as it is (BPHS 67.5). Some authors make the third sign 0 as well when exactly two hold 0 (noted by P. V. R. Narasimha Rao, who follows BPHS).', [['noChange', 'No change'], ['zeroThird', 'Zero the third']]),
  fx('strength.common.moolatrikonaRanges', 'Mūlatrikoṇa ranges', 'strength §B0.1', 'The mūlatrikoṇa degrees of each graha, from BPHS ch. 3.'),
  en(
    'strength.common.mercuryRule',
    'Mercury: benefic or malefic',
    'strength §B0.3',
    'How Mercury’s natural nature is judged from the planets in its sign. It is used wherever that nature matters: Pakṣa, Dṛk and Bhāva bala, yogas, argalā, the Dīptādi avasthās and the chart’s list of natures.',
    [
      ['majority', 'Majority of co-tenants', 'P. V. R. Narasimha Rao'],
      ['anyMalefic', 'Any malefic co-tenant', 'BPHS 3.11; R. Santhanam’s note to BPHS 27.10–11'],
    ],
    {
      disputed: {
        sources: [
          'Majority: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach (as quoted in PyJHora)',
          'Any malefic: BPHS 3.11, krūraḥ krūrayuto budhaḥ (Mercury joined with a malefic is malefic); R. Santhanam’s note to BPHS 27.10–11; Bṛhat Jātaka ch. 2 (verse not located)',
        ],
      },
    },
  ),
  en(
    'strength.common.mercuryTieRule',
    'Mercury: equal count',
    'strength §B0.3',
    'When Mercury’s sign holds as many benefics as malefics. “Nearest” gives Mercury the nature of the co-tenant closest in longitude; if the two closest are exactly as far, Mercury is benefic.',
    [['nearest', 'Nearest co-tenant', 'V. P. Jain, as cited in PyJHora; not confirmed in the book'], ['benefic', 'Benefic'], ['malefic', 'Malefic']],
    { unverified: true },
  ),
  bo('strength.common.nodesCountForMercury', 'Rāhu and Ketu count for Mercury', 'strength §B0.3', 'When on, Rāhu and Ketu in Mercury’s sign count as malefics.'),
  en('strength.drishti.specialModel', 'Special aspect value', 'strength §B0.4', 'How strong the special aspects of Mars, Jupiter and Saturn are in Dṛk bala: added to the general aspect value, as R. Santhanam’s notes read it; as the verse gives them; or a smooth peak coded in PyJHora.', [['bphsAdditive', 'BPHS additive'], ['bphsVerse', 'BPHS verse'], ['pvrOverride', 'Smooth peak (PyJHora)']], { disputed: { sources: ['BPHS additive: R. Santhanam’s notes to BPHS ch. 26 (B. V. Raman; the PyJHora default)', 'BPHS verse: BPHS 26.9–12 in R. Santhanam’s translation and in the one attributed to G. C. Sharma', 'Smooth peak: a model coded in PyJHora and attributed to P. V. R. Narasimha Rao; not the verse model'] } }),
  en('strength.shadbala.saptavargaja.points', 'Saptavargaja points', 'strength §B1.2', 'The points for each relation of a graha to the lord of its sign in the seven vargas, from great friend to great enemy: 20, 15, 10, 4 and 2 (BPHS 27.2–4), or 22.5, 15, 7.5, 3.75 and 1.875 (B. V. Raman). Mūlatrikoṇa gives 45 and the own sign 30 in both.', [['bphs', 'BPHS'], ['raman', 'Raman', 'B. V. Raman’s values as PyJHora codes them; not checked against his book']]),
  en('strength.shadbala.saptavargaja.moolatrikonaScope', 'Saptavargaja mūlatrikoṇa', 'strength §B1.2', 'Where a graha scores as in its mūlatrikoṇa (45 points): within its mūlatrikoṇa degrees in D1; anywhere in that sign in D1, as PyJHora does; or in that sign in every varga.', [['d1Degrees', 'D1 degrees'], ['d1Sign', 'D1 sign'], ['allVargasSign', 'Every varga (sign)']]),
  en('strength.shadbala.saptavargaja.temporalBasis', 'Saptavargaja temporary relation', 'strength §B1.2', 'The temporary half of the compound relation: from the grahas’ D1 signs in every varga (as PyJHora), or from their signs in that varga. Secondary sources note both opinions.', [['d1', 'From D1'], ['eachVarga', 'From each varga']]),
  en('strength.shadbala.kendradi.houseBasis', 'Kendrādi house basis', 'strength §B1.4', 'The house Kendrādi bala counts a graha in: by whole signs from the Lagna sign, or by its Śrīpati bhāva, whatever the Bhāva bala houses are.', [['rasi', 'Rāśi'], ['bhava', 'Bhāva']]),
  en('strength.shadbala.drekkanaOrder', 'Drekkāṇa bala order', 'strength §B1.5', 'Which drekkāṇa of its sign gives a graha 15 points: BPHS gives the 1st to the male grahas (Sun, Mars, Jupiter), the 2nd to the female (Moon, Venus) and the 3rd to the neuter (Mercury, Saturn); B. V. Raman (Graha and Bhava Balas, sections 36–39) gives the 2nd to the neuter and the 3rd to the female.', [['bphs', 'BPHS'], ['raman', 'B. V. Raman']]),
  en('strength.shadbala.dig.reference', 'Dig bala reference', 'strength §B2', 'The points Dig bala is measured from: the Ascendant and the Midheaven with the points opposite them, or the Ascendant with points 90°, 180° and 270° from it.', [['cusps', 'Cusps'], ['equalHouse', 'Equal house']]),
  en('strength.shadbala.natonnata.timeBasis', 'Natonnata time', 'strength §B3.1', 'The time Natonnata bala measures from midnight: apparent solar time, as BPHS 27.8–9 says, or local mean time.', [['apparent', 'Apparent'], ['localMean', 'Local mean']]),
  en(
    'strength.shadbala.sunMoonCheshta',
    'Sun/Moon ceṣṭā',
    'strength §B3.2',
    'Where the second copy of the Sun’s Ayana bala and of the Moon’s Pakṣa bala is shown; the totals are the same either way.',
    [
      ['bphs', 'BPHS', 'As their Ceṣṭā bala (BPHS 27.18)'],
      ['raman', 'Raman', 'Doubled inside Kāla bala; Ceṣṭā bala 0'],
    ],
  ),
  en(
    'strength.shadbala.paksha.moonMode',
    'Pakṣa bala: Moon',
    'strength §B3.2',
    'Whether the Moon’s own Pakṣa bala takes the benefic value, (Moon − Sun, folded to 180°) ÷ 3, or the malefic value, 60 minus that. Her value counts twice in the total: as Pakṣa bala and as Ceṣṭā bala (both inside Pakṣa bala when “Sun/Moon ceṣṭā” follows B. V. Raman). Her nature for aspects and for Mercury does not change: a waning Moon stays a malefic there.',
    [
      ['alwaysBenefic', 'Always benefic', 'Follows the phase: highest at Full Moon, lowest at New Moon'],
      ['ramanAshtami', 'Aṣṭamī to Aṣṭamī', 'Benefic from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī'],
      ['byNature', 'Waxing only', 'Benefic in Śukla pakṣa'],
    ],
    {
      disputed: {
        sources: [
          'Always benefic: B. V. Raman, Graha and Bhava Balas, ch. XI Summary (p. 106), lists the Moon with the benefics for Pakṣa bala (his section 53 gives the Aṣṭamī rule instead). It is also inferred from BPHS 27.18 (the Moon’s ceṣṭā bala is her Pakṣa bala) with 28.3–4 (her ceṣṭā kendra is Moon − Sun), and it gives the value the AIFAS Text Book on Shadbala prints for a waning Moon',
          'Aṣṭamī to Aṣṭamī: B. V. Raman, Graha and Bhava Balas, sections 53 and 55; the AIFAS Text Book on Shadbala applies it to a waning Moon, in Pakṣa and in Dṛk bala',
          'Waxing only: R. Santhanam’s note to BPHS 27.10–11; also PyJHora',
        ],
      },
    },
  ),
  en('strength.shadbala.abdaMasa.aharganaCount', 'Abda and Māsa ahargaṇa count', 'strength §B3.4', 'The count of days that finds the year and month lords: the days elapsed, or one more.', [['elapsed', 'Elapsed'], ['inclusive', 'Inclusive']], { disputed: { sources: ['Elapsed: days elapsed at the start of the civil day, consistent with the year lord as lord of the first day (the note to BPHS 27.13 in the translation attributed to G. C. Sharma)', 'Inclusive: one day more, as Burgess’s ahargaṇa quoted in the same note, and B. V. Raman’s Table I as PyJHora encodes it'] } }),
  en(
    'strength.shadbala.hora.mode',
    'Horā bala horās',
    'strength §B3.4',
    'Equal: one-hour horās from sunrise, the 24th lasting until the next sunrise (a convention; the horās are equal only in a 24-hour day). Unequal: the day and the night are each divided into 12.',
    [['equal', 'Equal (one hour)', 'B. V. Raman, Graha and Bhava Balas, sections 69–70'], ['unequal', 'Unequal (day ÷ 12, night ÷ 12)']],
  ),
  en('strength.shadbala.ayana.method', 'Ayana bala', 'strength §B3.5', 'How the declination in Ayana bala is found: from B. V. Raman’s table (obliquity 24°), from the BPHS khaṇḍas (45, 33 and 12) on the sāyana longitude, or as the true declination, latitude included, after R. Santhanam’s note.', [['ramanTable24', 'Raman’s table (24°)'], ['bphsKhanda', 'BPHS khaṇḍa'], ['trueDeclination', 'True declination']]),
  // QA f3: each key's other value is reserved and the engine refuses it (strength §B4: Ṣaḍbala and Bhāva bala are then
  // not computed), so neither is offered; the row says what is computed. SCOPE: nothing unbuilt is offered.
  fx(
    'strength.shadbala.cheshta.meanModel',
    'Ceṣṭā mean model',
    'strength §B4',
    'The mean planets the ceṣṭā kendra of Mars, Mercury, Jupiter, Venus and Saturn is measured from: modern mean elements (Jean Meeus, Astronomical Algorithms, Table 31.A), the only model computed. B. V. Raman’s worked examples use Sūrya Siddhānta mean planets, and his Mercury and Venus values differ from these by several virūpas.',
  ),
  fx(
    'strength.shadbala.cheshta.method',
    'Ceṣṭā method',
    'strength §B4',
    'From the ceṣṭā kendra (BPHS 27.24–25), the only method computed. BPHS 27.21–23 also scores eight states of motion (vakra, anuvakra and the others) but does not say how to tell them apart, so they are not used.',
  ),
  bo(
    'strength.shadbala.drik.jupiterMercuryFull',
    'Dṛk bala: Jupiter and Mercury in full',
    'strength §B6',
    'When on, Jupiter’s and Mercury’s aspects count in full and every other aspect at a quarter; when off, every aspect counts at a quarter. The same weights apply to the aspects on each house in Bhāva bala.',
    {
      disputed: {
        sources: [
          'Jupiter and Mercury in full: BPHS 27.19 (for houses, BPHS ch. 27 on Bhāva bala and B. V. Raman, Graha and Bhava Balas, section 132 say the same)',
          'Every aspect at a quarter: B. V. Raman, Graha and Bhava Balas, section 120 and Ex. 55 (for planets; for houses he takes Jupiter and Mercury in full); the AIFAS Text Book on Shadbala, p. 41 and Table XXXI; also PyJHora',
        ],
      },
    },
  ),
  en('strength.shadbala.required', 'Required Ṣaḍbala', 'strength §B7', 'The total Ṣaḍbala a graha needs, in rūpas, which its strength is measured against: BPHS 27.32–33 gives the Sun 6.5, the Moon 6, Mars 5, Mercury 7, Jupiter 6.5, Venus 5.5 and Saturn 5; B. V. Raman gives the Sun 5 and the others the same.', [
    ['bphs', 'BPHS (Sun 6.5 rūpas)', 'BPHS 27.32–33'],
    ['sun5', 'Raman (Sun 5 rūpas)', 'B. V. Raman, Graha and Bhava Balas, section 122'],
  ]),
  en(
    'strength.ishtaKashta.method',
    'Iṣṭa and kaṣṭa',
    'strength §B8',
    'The Sun’s ceṣṭā here is its sāyana longitude plus 90°, and the Moon’s is Moon − Sun, each folded to 180° and divided by 3 (BPHS ch. 28).',
    [
      ['geometric', 'Geometric mean', 'B. V. Raman, Graha and Bhava Balas, sections 138–139'],
      ['bphsRashmi', 'BPHS raśmi average', 'An interpretation of BPHS 28.2–6'],
    ],
  ),
  en('strength.bhavaBala.bhavaSystem', 'Bhāva bala houses', 'strength §B9.1', 'The houses Bhāva bala is computed for: Śrīpati bhāvas (each quadrant from the Lagna to the Midheaven divided in three), equal houses from the Lagna, or whole signs. Kendrādi bala, when counted by bhāva, keeps the Śrīpati bhāvas.', [['sripati', 'Śrīpati'], ['equalFromLagna', 'Equal from the Lagna'], ['wholeSign', 'Whole sign']]),
  en('strength.bhavaBala.twilightSigns', 'Twilight signs', 'strength §B9.4', 'For a birth in twilight, a bhāva gains 15 in Bhāva bala when its madhya is in one of these signs: the dual signs (Gemini, Virgo, Sagittarius, Pisces), as the translation reads, or Pisces alone, the one ubhayodaya sign.', [['dual', 'Dual'], ['ubhayodaya', 'Ubhayodaya']]),
  nm('strength.bhavaBala.twilightMinutes', 'Twilight (min)', 'strength §B9.4', 'How long the twilights at sunrise and sunset last, in minutes.', 0, 120, 1),
]
