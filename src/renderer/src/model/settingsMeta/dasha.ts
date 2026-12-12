/** Settings catalogue unit `dasha`: `dasha.*` (dashas §0.3). W1 owner E14. */
import { bo, en, nm, type SettingMeta } from './meta'

/**
 * dashas §1.2 year lengths in the spec's order (`YEAR_LENGTHS`, default first; labels show the days per year where the
 * length is linear). `calendarYear` (§1.2.2) is offered: the three paths a calendar-year tree takes in the app work (a
 * level expanded on demand reaches the engine with the tree's calendar zone through the main-process validator, the
 * workspace's period restore sends it too, and the renderer's wall-time reader shows each anniversary at the entered
 * birth time). test/dasha/settings-meta.test.ts checks all three and fails if the option is offered while one breaks.
 */
const YEAR_LENGTH_OPTIONS: [string, string][] = [
  ['sidereal', 'Sidereal (365.256363 d)'],
  ['julian', 'Julian (365.25 d)'],
  ['gregorian', 'Gregorian (365.2425 d)'],
  ['tropical', 'Tropical (365.24219 d)'],
  ['savana', 'Sāvana (360 d)'],
  ['suryaSiddhanta', 'Sūrya Siddhānta (365.258756 d)'],
  ['calendarYear', 'Calendar years (birth anniversaries)'],
  ['trueSolarSidereal', 'True solar return'],
  ['custom', 'Custom'],
]

/**
 * DISPUTED readings of the daśā year, one line per position with who holds it (dashas §1.2 table and "Why sidereal is
 * the default"; BPHS defines no year for daśās, BPHS 46.12-16 and 51.1), in the options' order (QA q1: Sāvana stood
 * second and Julian fifth, and the true solar return had no line). Each line leads with its option's name and, where
 * the length is linear, its days. `custom` is the user's own length and has no source.
 */
const YEAR_LENGTH_SOURCES: readonly (readonly [option: string, source: string])[] = [
  ['sidereal', 'Sidereal, 365.256363 days, the mean of the Sun’s return to its birth position: Phaladīpikā 19.4, which also takes that return as the year of the Uḍudaśā (the nakṣatra daśā); PyJHora uses the mean sidereal year and labels it Jagannātha Horā’s value'],
  ['julian', 'Julian, 365.25 days: attributed to Phaladīpikā 19.4 by Wikipedia, which 19.4 as read contradicts; a web page attributes it to Parashara’s Light and to K. N. Rao’s and Sanjay Rath’s tables (unverified)'],
  ['gregorian', 'Gregorian, 365.2425 days: named “the normal solar year” in P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 16.2, “Controversy”'],
  ['tropical', 'Tropical, 365.24219 days: P. V. R. Narasimha Rao recommends true tropical solar years for Cara daśā (Unlocking the Power of Parasara’s Chara Dasa, 2014); PyJHora labels this length a Jagannātha Horā value'],
  ['savana', 'Sāvana, 360 days: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 16.2, for nakṣatra daśās (“this author prefers savana years … not meant to be a recommendation”); the AIFAS Jaimini course book takes 360 days for antardaśā arithmetic'],
  ['suryaSiddhanta', 'Sūrya Siddhānta, 365.258756 days: the civil days of a Mahāyuga divided by the Sun’s revolutions in it, Sūrya Siddhānta 1.37 and 1.29 in E. Burgess’s translation'],
  ['calendarYear', 'Calendar years, from one birth anniversary to the next: the AIFAS Jaimini course book (K. N. Rao’s school) starts every printed Cara mahādaśā on an anniversary of the birth date; no source found applies them to the nakṣatra daśās'],
  ['trueSolarSidereal', 'True solar return, the Sun’s own return to its birth longitude each year: Phaladīpikā 19.4 read literally'],
]

export const ITEMS: readonly SettingMeta[] = [
  en('dasha.dasha.yearLength', 'Daśā year length', 'dashas §1.2', 'The length of one daśā year. Calendar years run from one birth anniversary to the next, at the birth time. Under calendar years and the true solar return only whole years after birth are sourced; a boundary at a fraction of a year (every nakṣatra-daśā boundary, Cara antardaśās) is unverified.', YEAR_LENGTH_OPTIONS, {
    disputed: { sources: YEAR_LENGTH_SOURCES.map(([, src]) => src), options: YEAR_LENGTH_SOURCES.map(([v]) => [v]) },
  }),
  nm('dasha.dasha.customYearDays', 'Custom year (days)', 'dashas §1.2', 'The length of a daśā year in days, used only when the year length is “Custom”.', 300, 400, 0.000001),
  en('dasha.dasha.balanceMethod', 'Balance at birth', 'dashas §1.3', 'How much of the first daśā has passed at birth: the part of its nakṣatra the Moon has crossed by longitude, or by time (bhayāta over bhabhoga).', [['longitude', 'Longitude'], ['time', 'Time']], {
    disputed: {
      sources: [
        'Moon’s longitude: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 16.2 (“the part of the constellation that is yet to be traversed by Moon”); R. Santhanam’s note to BPHS 46.16 says modern researchers use it; PyJHora',
        'Time, bhayāta over bhabhoga: BPHS 46.16 (“the period of the stay of Candr in Janm Nakshatr, that has expired”, divided by the whole stay)',
      ],
    },
  }),
  // The same clock as Names and formats' "Times shown in" (display.ts `format.timeZone`; both read model/time `chartZone`),
  // so its options carry the same names there and here (QA f2: "Birth place" read as another choice).
  en('dasha.dasha.displayTimeZone', 'Daśā time zone', 'dashas §1.6', 'The time daśā dates are shown in: the chart place’s time, as almanacs print it, this computer’s time, or UTC.', [['birthPlace', 'The chart place’s time'], ['system', 'This computer’s time'], ['utc', 'UTC']]),
  nm('dasha.dasha.maxAgeYears', 'Generate up to age', 'dashas §1.5', 'How many years after birth the periods are listed for.', 1, 250, 1, { integer: true }),
  nm('dasha.vimshottari.levels', 'Viṃśottarī levels', 'dashas §2.4', 'How many levels of periods to list, from 1 (mahādaśās only) to 6 (Deha); 5 is Prāṇa.', 1, 6, 1, { integer: true }),
  en('dasha.vimshottari.seed', 'Viṃśottarī seed', 'dashas §2.6', 'What the Viṃśottarī counts from: the Moon’s nakṣatra or the Lagna’s.', [['moon', 'Moon'], ['lagna', 'Lagna']]),
  en('dasha.vimshottari.startStar', 'Start star', 'dashas §2.6', 'The nakṣatra the first daśā is taken from, counted from the Moon’s: the 1st (janma), or the 4th, 5th or 8th.', [[1, '1 (janma)'], [4, '4 (kṣema)'], [5, '5 (utpanna)'], [8, '8 (ādhāna)']]),
  nm('dasha.yogini.levels', 'Yoginī levels', 'dashas §3', 'How many levels of periods to list, from 1 (mahādaśās only) to 5 (Prāṇa); 3 is the pratyantardaśā.', 1, 5, 1, { integer: true }),
  en('dasha.yogini.subdivision', 'Yoginī subdivision', 'dashas §3', 'How a yoginī’s period is divided: in proportion to each yoginī’s years (BPHS 51.1), or into equal parts (PyJHora).', [['proportional', 'Proportional'], ['equal', 'Equal']], {
    disputed: {
      sources: [
        'Proportional to the yoginīs’ years: BPHS 51.1, the antardaśā rule it gives for Viṃśottarī and the other daśās, applied with the 36-year total (BPHS 46.195–199 gives the mahādaśās only)',
        'Equal parts at every level: PyJHora (“equal split among bhukthis”); Jagannātha Horā’s own behaviour is unverified',
      ],
    },
  }),
  en('dasha.ashtottari.applicability', 'Aṣṭottarī applicability', 'dashas §4.4', 'When the Aṣṭottarī applies. The chart is only marked; the daśā is always shown. The pakṣa and day-or-night rule is read as Aṣṭottarī in one translation of BPHS and as Ṣoḍaśottarī in another.', [['rahuFromLagnaLord', 'Rāhu in a kendra or trikoṇa from the Lagna lord'], ['pakshaDayNight', 'Pakṣa and day or night'], ['always', 'Always']], {
    disputed: {
      sources: [
        'Aṣṭottarī: BPHS 46.23 in R. Santhanam’s translation (“advisable to adopt the Astottari Dasa if the birth be in the day in Krishna Paksha … or at night in Shukla Paksha”); P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 17.2.3, view (3)',
        'Ṣoḍaśottarī: BPHS 46.23 in the translation attributed to G. C. Sharma, which attaches the same verse to the Ṣoḍaśottarī daśā',
      ],
    },
  }),
  en('dasha.ashtottari.nakshatraScheme', 'Aṣṭottarī nakṣatra scheme', 'dashas §4.2', 'How the nakṣatras are shared among the daśā lords: 27 equal nakṣatras (P. V. R. Narasimha Rao), or the 28 of BPHS with Abhijit.', [['arc27', '27 arcs'], ['bphs28Abhijit', 'BPHS 28 (Abhijit)']], {
    disputed: {
      sources: [
        '27 equal nakṣatras, each lord an arc of 3 or 4: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 17.2.1, Table 39; PyJHora',
        '28 with Abhijit (the 4th pāda of Uttarāṣāḍhā and the first fifteenth of Śravaṇa): BPHS 46.21–22 in the translation attributed to G. C. Sharma; R. Santhanam prints the Abhijit clause as a “Special Note”',
      ],
    },
  }),
  en('dasha.ashtottari.antardashaStart', 'Aṣṭottarī antardaśā start', 'dashas §4.3', 'Which lord’s antardaśā comes first: the daśā lord’s own (BPHS 51.2), or the next lord’s, with the daśā lord last (P. V. R. Narasimha Rao, section 17.2.2).', [['dashaLord', 'Daśā lord'], ['nextLord', 'Next lord']], {
    disputed: {
      sources: [
        'The daśā lord first: BPHS 51.2 (“In every Dasha the first Antar Dasha belongs to the Lord of the Dasha”); PyJHora, whose comment says Jagannātha Horā does the same',
        'The next lord first, the daśā lord last: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 17.2.2 (“antardasas in Jupiter dasa go as: Rahu, Venus, Sun, Moon, Mars, Mercury, Saturn and Jupiter”)',
      ],
    },
  }),
  nm('dasha.ashtottari.levels', 'Aṣṭottarī levels', 'dashas §4', 'How many levels of periods to list, from 1 (mahādaśās only) to 5 (Prāṇa); 3 is the pratyantardaśā.', 1, 5, 1, { integer: true }),
  en('dasha.chara.variant', 'Cara daśā variant', 'dashas §5.1', 'Whose rules the Cara daśā follows: K. N. Rao’s or those of BPHS.', [['knrao', 'K. N. Rao'], ['bphs', 'BPHS']]),
  en('dasha.chara.secondCycle', 'Cara second cycle', 'dashas §5.5', 'The years of each sign in the second cycle: 12 minus its first-cycle years (P. V. R. Narasimha Rao’s rule for the Nārāyaṇa daśā; PyJHora applies it to the Cara) or the same years again (no source found). Neither is stated for the Cara daśā in a classical or AIFAS text.', [['twelveMinusFirst', '12 minus the first'], ['repeatSame', 'The same again']], { unverified: true }),
  bo('dasha.chara.ketuInSeedReverses', 'Ketu in the first sign reverses', 'dashas §5.9', 'When Ketu is in the sign the Cara daśā starts from, run the mahādaśās the other way. No source states this rule; it would explain the order an AIFAS example prints, which its own text contradicts.', { unverified: true }),
  nm('dasha.chara.levels', 'Cara levels', 'dashas §5.6', 'How many levels of periods to list, from 1 to 3: 2 adds the antardaśās and 3 the pratyantardaśās, each a twelfth of its parent.', 1, 3, 1, { integer: true }),
  en('dasha.chara.yearLength', 'Cara daśā year length', 'dashas §1.2.3', 'The year of the Cara daśā only. “Same as the daśā year” uses the daśā year length above.', [['inherit', 'Same as the daśā year'], ...YEAR_LENGTH_OPTIONS], {
    // in the options' order, default first, as the Daśā year length's lines above (Wave 2A close: the default stood last)
    disputed: {
      sources: [
        'Same as the daśā year (sidereal by default), the nakṣatra daśās’ year: no Cara source; Phaladīpikā 19.4 defines the year for the nakṣatra daśās only',
        'Tropical: P. V. R. Narasimha Rao, Unlocking the Power of Parasara’s Chara Dasa (2014): “True tropical solar years are recommended in dasa calculations”',
        'Birth anniversaries (calendar years): the AIFAS Jaimini course book (K. N. Rao’s school) starts every printed Cara mahādaśā on an anniversary of the birth date (Examples 1 and 3, Lata Mangeshkar); sidereal years miss 19 of its 34 printed dates, Julian years 4',
      ],
      options: [['inherit'], ['tropical'], ['calendarYear']],
    },
  }),
]
