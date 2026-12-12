/** Settings catalogue unit `avastha`: `jaimini.avastha.*` (Dīptādi, jaimini-misc §11.3). W1 owner E7c. */
import { en, type SettingMeta } from './meta'

/** The options a Dīptādi DISPUTED source concerns (`disputed.options`). */
const BPHS = ['bphs45'] as const
const PD = ['phaladeepika3'] as const
const BOTH = ['bphs45', 'phaladeepika3'] as const

export const ITEMS: readonly SettingMeta[] = [
  en(
    'jaimini.avastha.deeptadiScheme',
    'Dīptādi avasthā scheme',
    'jaimini-misc §11.3, §11.3.9',
    'Which classical list gives each graha its Dīptādi (mood) state. Rāhu and Ketu have none. Both lists take the relation to the sign lord from the Relationship setting, and the natural natures the chart shows: the Moon by pakṣa (a waning Moon is a malefic), Mercury by “Mercury: benefic or malefic”, “Mercury: equal count” and “Rāhu and Ketu count for Mercury”. BPHS uses these natures for a malefic in the same sign, Phaladīpikā for the varga test.',
    [
      [
        'bphs45',
        'BPHS ch. 45',
        'Nine states: exaltation sign, own sign, the relation to the sign lord (great friend to great enemy), a malefic in the same sign, combustion. Debilitation has no state of its own: a debilitated graha takes the state of its relation to the sign lord.',
      ],
      [
        'phaladeepika3',
        'Phaladīpikā ch. 3',
        'Eleven states: exaltation, mūlatrikoṇa (the portions of Phaladīpikā 1.7), own sign, friend’s or enemy’s sign, benefic or malefic vargas in a neutral’s sign, debilitation, retrogression, read as Śakta (Phaladīpikā 3.18 defines Śakta by bright rays), defeat in graha yuddha (Nipīḍita), combustion. No state for a malefic in the same sign. Śakta as retrogression is disputed. The varga test (weighted ṣaḍvarga, only in a neutral’s sign) is this app’s construction, which no source states: it is unverified.',
      ],
    ],
    {
      disputed: {
        sources: [
          'BPHS Khala in a great enemy’s sign: the translation attributed to G. C. Sharma (the default)',
          'BPHS Khala in an enemy’s sign: R. Santhanam’s translation, which drops the Duḥkhita clause',
          'BPHS Khala in a malefic planet’s sign: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 15.4.3',
          'BPHS Kopa when combust: the translation attributed to G. C. Sharma, “eclipsed by Surya”; R. Santhanam’s, “eclipsed by the Sun”; P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 15.4.3, “joined closely by Sun” (the default)',
          'BPHS Kopa when in the Sun’s sign: BPHS 45.9 “arkasaṃyutaḥ” (joined with the Sun), read like “pāpasaṃyutaḥ” in the same verse. Not offered: a graha in the Sun’s sign but outside its orb is Vikala (or Khala, in a great enemy’s sign) instead',
          'Mercury’s nature in BPHS Vikala and the Phaladīpikā varga test, by the majority of its co-tenants: P. V. R. Narasimha Rao (Mercury: Majority of co-tenants, the default)',
          'Mercury’s nature in BPHS Vikala and the Phaladīpikā varga test, malefic whenever joined with a malefic: each scheme’s own text, BPHS 3.11 “krūraḥ krūrayuto budhaḥ” and Phaladīpikā 2.27 (Mercury: Any malefic co-tenant)',
          'The Moon’s nature in BPHS Vikala and the Phaladīpikā varga test, malefic while waning (Kṛṣṇa pakṣa): R. Santhanam’s note to BPHS 27.10–11, the rule the whole chart uses (the default)',
          'The Moon’s nature in BPHS Vikala and the Phaladīpikā varga test, benefic only from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī: B. V. Raman, Graha and Bhava Balas, section 53; the AIFAS Text Book on Shadbala, p. 18. Not offered for natures: “Pakṣa bala: Moon” applies it to her own Pakṣa bala only',
          'Phaladīpikā Śakta when retrograde: Jātaka Sāra Dīpa ch. 26 gloss and secondary write-ups (the default)',
          'Phaladīpikā Śakta when its rays are bright and unclouded: Phaladīpikā 3.18 as printed in V. Subrahmanya Sastri’s translation (“shines bright with unclouded splendour”); Phaladīpikā 4.4 names retrogression and bright rays as two separate sources of strength. Not offered: no source gives a brightness threshold',
          'Phaladīpikā relations compound: Phaladīpikā 2.23 builds them (Relationship: Pañcadhā (compound), the default)',
          'Phaladīpikā relations natural only: Phaladīpikā 4.10, natural friendship alone is the authority (Relationship: Naisargika (natural))',
        ],
        // the scheme each source concerns, source by source (meta.ts `disputed.options`): Khala and Kopa are BPHS
        // states, the Mercury and Moon natures feed both schemes (BPHS Vikala, the Phaladīpikā varga test), Śakta and
        // the relations are Phaladīpikā's
        options: [
          BPHS, BPHS, BPHS, // Khala: great enemy, enemy, malefic planet
          BPHS, BPHS, // Kopa: combust, in the Sun's sign
          BOTH, BOTH, // Mercury's nature: majority, any malefic
          BOTH, BOTH, // the Moon's nature: waning, Aṣṭamī to Aṣṭamī
          PD, PD, // Śakta: retrograde, bright rays
          PD, PD, // relations: compound, natural
        ],
      },
      unverified: true,
    },
  ),
]
