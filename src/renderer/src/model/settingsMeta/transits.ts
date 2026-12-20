/** Settings catalogue unit `transits`: `transits.*` (Saturn cycle and gocara, docs/spec/transits.md §9). W1 owner E13a. */
import { en, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  en(
    'transits.sadeSati.basis',
    'Sāṛhe Sātī',
    'transits §4.3',
    'When Saturn’s seven and a half years are counted: by sign, or by an arc of degrees around the natal Moon.',
    [
      ['sign', 'By sign', 'Saturn in the 12th, 1st or 2nd sign from the natal Moon sign; the three signs are the rising, peak and setting phases.'],
      [
        'degreeWindow',
        'Degree window',
        'Saturn within 45° either side of the natal Moon, split into three 30° phases. Unverified: a modern variant without a classical source.',
      ],
    ],
  ),
  en(
    'transits.kantaka.reference',
    'Kaṇṭaka Śani from',
    'transits §4.4',
    'Saturn in a kendra (Phaladīpikā 1.17), counted from the natal Moon sign or from the Lagna sign.',
    [
      [
        'moon',
        'Moon',
        'The 4th, 7th and 10th from the natal Moon sign, the frame of all transits (Phaladīpikā 26.1); the 1st is shown as the peak of Sāṛhe Sātī.',
      ],
      ['lagna', 'Lagna', 'The 1st, 4th, 7th and 10th from the Lagna sign. Unverified: found only in modern secondary sources.'],
    ],
  ),
  en(
    'transits.gochara.nodes',
    'Rāhu and Ketu in gocara',
    'transits §5.2',
    'Which favourable houses from the natal Moon the nodes take.',
    [
      ['asSun', 'As the Sun', 'The 3rd, 6th, 10th and 11th: Phaladīpikā 26.2 says the two serpents act like the Sun.'],
      [
        'asSaturn',
        'As Saturn',
        'The 3rd, 6th and 11th: both nodes take Saturn’s houses (and, with node vedha, Saturn’s vedha pairs and its exemption from the Sun). Unverified: no verse for it located in Phaladīpikā 26.',
      ],
    ],
    {
      disputed: {
        sources: [
          'As the Sun: Phaladīpikā 26.2, tigmāṃśuvad bhoginau (V. Subrahmanya Sastri’s translation, printed p. 286, p. 321 in wisdomlib’s numbering)',
          'As Saturn: both nodes take Saturn’s houses (3, 6, 11); no classical verse located',
        ],
      },
    },
  ),
  en(
    'transits.vedha.nodes',
    'Vedha for Rāhu and Ketu',
    'transits §5.4',
    'Whether the nodes take part in vedha (obstruction of a favourable transit).',
    [
      ['excluded', 'Excluded', 'Phaladīpikā 26.3–26.8 give vedha for the seven grahas only: the nodes neither obstruct nor are obstructed.'],
      [
        'included',
        'Included',
        'The nodes obstruct and are obstructed like the graha they follow in gocara (the Sun or Saturn), but never each other. Unverified: a convention without a classical source.',
      ],
    ],
  ),
]
