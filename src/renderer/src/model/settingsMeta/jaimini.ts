/** Settings catalogue unit `jaimini`: `jaimini.*` except `yuddha` and `avastha` (jaimini-misc §0.3). W1 owner E8. */
import { en, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  en('jaimini.dignity.exaltationScope', 'Exaltation scope', 'jaimini-misc §2.4', 'For the Moon in Taurus and Mercury in Virgo, each both exaltation and mūlatrikoṇa: exalted only up to 3° and 15°, then mūlatrikoṇa, as BPHS 3.51–54 splits them; or exalted in the whole sign.', [['bphsSplit', 'BPHS split'], ['wholeSign', 'Whole sign']]),
  en('jaimini.dignity.nodeScheme', 'Node dignity scheme', 'jaimini-misc §2.3', 'The exaltation, mūlatrikoṇa and own signs of Rāhu and Ketu: those of BPHS 47.34–39, the same with the other own signs it reports, P. V. R. Narasimha Rao’s, or none.', [['bphs47', 'BPHS 47'], ['bphs47AltOwn', 'BPHS 47, other own signs'], ['pvr', 'Narasimha Rao'], ['none', 'None']]),
  en('jaimini.dignity.relationshipMode', 'Relationship', 'jaimini-misc §2.4', 'The compound relation (pañcadhā, BPHS 3.57–58), or the natural one only.', [['panchadha', 'Pañcadhā (compound)'], ['naisargika', 'Naisargika (natural)']]),
  en('jaimini.drishti.nodes', 'Node aspects', 'jaimini-misc §4.1', 'The graha dṛṣṭi of Rāhu and Ketu.', [['seventhOnly', '7th only'], ['none', 'None'], ['jupiterLike', 'Like Jupiter (5, 7, 9)']]),
  en('jaimini.karaka.scheme', 'Cara kāraka scheme', 'jaimini-misc §6.1', 'Eight kārakas, Rāhu included, or seven; BPHS 32.1–2 notes both.', [['eight', 'Eight kārakas'], ['sevenNoPitri', 'Seven, no Pitṛkāraka'], ['sevenMatruPutraSame', 'Seven, Mātṛ and Putra one kāraka']]),
  en('jaimini.karaka.tiePrecision', 'Kāraka tie precision', 'jaimini-misc §6.1', 'Two grahas tie when their degrees are equal in full precision, or to the whole second of arc.', [['full', 'Full precision'], ['arcsecond', 'Whole seconds of arc']]),
  en('jaimini.arudha.exceptions', 'Ārūḍha exceptions', 'jaimini-misc §7.1', 'The exception of BPHS 29.4–5: when a pada falls in its own house or the 7th from it, the 10th from there is taken.', [['bphs', 'BPHS'], ['none', 'None']]),
  en('jaimini.arudha.coLord', 'Scorpio/Aquarius co-lord', 'jaimini-misc §7.3', 'Which lord the ārūḍha of Scorpio or Aquarius is counted from.', [['pvrStrength', 'The stronger (Narasimha Rao)'], ['parashariSingle', 'Parāśarī single lord']]),
  en('jaimini.arudha.upapadaHouse', 'Upapada', 'jaimini-misc §7', 'The ārūḍha of the 12th; or of the 12th for an odd Lagna and of the 2nd for an even one.', [['twelfth', '12th house'], ['byLagnaParity', 'By the Lagna’s parity']]),
  en('jaimini.specialLagna.ghatiUnit', 'Ghaṭī unit', 'jaimini-misc §8', 'The ghaṭī the special lagnas count in: 24 minutes, or a sixtieth of the Vedic day from sunrise to sunrise.', [['civil24min', '24 minutes'], ['vedicDay', 'A sixtieth of the Vedic day']]),
  en(
    'jaimini.varnada.addSubBy',
    'Varṇada add/subtract by',
    'BPHS 5.13; jaimini-misc §8.4',
    'Whether the counts to the Lagna and to the Horā Lagna are added or subtracted. Sign parity adds them when both signs are odd or both even, and subtracts otherwise. The counts themselves are always odd, so count parity always adds.',
    [['signParity', 'Sign parity'], ['countParity', 'Count parity (always adds)']],
  ),
  en(
    'jaimini.varnada.finalCountBy',
    'Varṇada final count by',
    'jaimini-misc §8.4',
    'Which parity sets the direction of the last count: the Lagna’s (from Aries for an odd Lagna, back from Pisces for an even one) or the result’s. Read literally, result parity always gives an odd sign.',
    [['lagnaParity', 'Lagna parity'], ['resultParity', 'Result parity']],
    { disputed: { sources: ['Lagna parity: B. V. Raman and Sanjay Rath, per secondary sources (also PyJHora’s Raman option)', 'Result parity: BPHS read literally, in R. Santhanam’s translation and in the one attributed to G. C. Sharma'] } },
  ),
  en('jaimini.pranapada.sunAt', 'Prāṇapada Sun', 'jaimini-misc §8.6', 'The Sun’s longitude at birth or at sunrise (BPHS 3.71–74).', [['birth', 'At birth'], ['sunrise', 'At sunrise']]),
  en('jaimini.upagraha.portionLordless', 'Lordless 8th portion', 'jaimini-misc §9.2', 'How the lordless eighth part of the day or the night is placed.', [['bphsEighth', 'BPHS (the 8th)'], ['afterSaturn', 'After Saturn’s']]),
  en(
    'jaimini.upagraha.gulikaPoint',
    'Gulika point',
    'BPHS 3.70; jaimini-misc §9.3',
    'Where Gulika rises within Saturn’s part of the day or night.',
    [
      ['start', 'Start of Saturn’s part (BPHS 3.70)'],
      ['middle', 'Middle of Saturn’s part (Narasimha Rao)'],
      ['end', 'End of Saturn’s part (Praśna Mārga, Raman’s notes)'],
    ],
    {
      disputed: {
        sources: [
          'Start: BPHS 3.70; also Jagannātha Horā output printed in a 2023 Saptarishis Astrology study of Māndi',
          'Middle: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 4.3',
          'End: Praśna Mārga ch. 5, B. V. Raman’s notes',
        ],
      },
    },
  ),
  en(
    'jaimini.upagraha.mandiPoint',
    'Māndi point',
    'jaimini-misc §9.3',
    'Where Māndi rises within Saturn’s part of the day or night. Sources differ: BPHS defines only Gulika (start of the part); P. V. R. Narasimha Rao’s textbook puts Māndi at the start and Gulika at the middle; Jagannātha Horā, per secondary sources, puts Gulika at the start and Māndi at the middle; Phaladīpikā and Praśna Mārga give a weekday table of ghaṭikās that falls inside Saturn’s part.',
    [
      ['middle', 'Middle of Saturn’s part (Jagannātha Horā convention, per secondary sources)'],
      ['start', 'Start of Saturn’s part (Narasimha Rao)'],
      ['end', 'End of Saturn’s part (no source located)'],
      ['keralaGhatiTable', 'Kerala ghaṭikā table (Phaladīpikā, Praśna Mārga)'],
    ],
    {
      disputed: {
        sources: [
          'Middle: Jagannātha Horā convention, per secondary sources (PyJHora; the jagannathahora.com Māndi calculator; in a 2009 forum reply P. V. R. Narasimha Rao leaves start or middle open)',
          'Start: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 4.3',
          'One point with Gulika, at the start of Saturn’s part: BPHS 3.70, which defines Gulika only',
          'Kerala ghaṭikā table: Phaladīpikā 25.2; Praśna Mārga ch. 5, B. V. Raman’s notes',
        ],
      },
    },
  ),
  en(
    'jaimini.upagraha.kalaVelaPoint',
    'Kāla/Mṛtyu/Ardhaprahara/Yamaghaṇṭaka point',
    'PVR §4.3; jaimini-misc §9.3',
    'Where Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka rise within the parts of their lords (the Sun, Mars, Mercury and Jupiter) of the day or night. Gulika and Māndi have their own settings.',
    [
      ['middle', 'Middle of the lord’s part (Narasimha Rao, section 4.3)'],
      ['start', 'Start of the lord’s part (Narasimha Rao, footnote 9)'],
      ['end', 'End of the lord’s part (no source located)'],
    ],
  ),
]
