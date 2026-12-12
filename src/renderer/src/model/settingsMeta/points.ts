/** Settings catalogue unit `points`: `points.*` (special points and argalā, spec points §0.4). W1 owner E9. */
import { bo, en, fx, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  en(
    'points.avayogi',
    'Avayogī',
    'points §3.3',
    'How the Avayogī is found. Both rules always give the same graha; only the first defines a point with a sign and a degree.',
    [
      ['plus186d40', 'Yogī point + 186°40′', 'The Avayogī point is 186°40′ (14 nakṣatras) after the Yogī point; its nakṣatra lord is the Avayogī, as in Jagannātha Horā.'],
      ['sixthNakshatra', '6th nakṣatra from the Yogī', 'The 6th nakṣatra from the Yogī point’s nakṣatra, that one counted as the 1st; its lord is the Avayogī. Gives no point, so no sign or degree.'],
    ],
    {
      unverified: true,
      disputed: {
        sources: [
          'Yogī point + 186°40′: Jagannātha Horā output (as transcribed in PyJHora’s tests); the worked example of the tuningmymelody blog',
          '6th nakṣatra from the Yogī: the worked example of AstroTalk (Rohiṇī → Āśleṣā, Mercury); the tuningmymelody blog’s “6 planets from Saturn”',
        ],
      },
    },
  ),
  bo(
    'points.argala.ketuReversal',
    'Argalā: count backwards at Ketu',
    'points §7.4',
    'On: at a sign holding Ketu, every argalā and obstruction house is counted backwards, so the zodiacal 12th, 10th, 3rd and 9th give argalā. Off: every sign is counted forwards.',
    {
      disputed: {
        sources: [
          'Off: no reversal (the argalā table of PyJHora)',
          'At Ketu’s sign: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 10.6, and his Exercise 16 answer; Jaimini Upadeśa Sūtras 1.1.10 (viparītaṃ ketoḥ; reading unverified)',
          'At either node’s sign (with “Argalā: count backwards at Rāhu too” on): BPHS ch. 31 in R. Santhanam’s translation and in the one attributed to G. C. Sharma; the variant reading rāhuketvoḥ of Jaimini Upadeśa Sūtras 1.1.10 (unverified)',
        ],
      },
    },
  ),
  bo(
    'points.argala.rahuReversal',
    'Argalā: count backwards at Rāhu too',
    'points §7.4',
    'Works only together with “Argalā: count backwards at Ketu”: a sign holding Rāhu is then counted backwards as well (BPHS ch. 31). While that setting is off, this one changes nothing.',
    {
      disputed: {
        sources: [
          'Ketu’s sign only (off): P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 10.6, whose Exercise 16 answer counts Rāhu’s sign forwards; Jaimini Upadeśa Sūtras 1.1.10 (viparītaṃ ketoḥ; reading unverified)',
          'Either node’s sign (on): BPHS ch. 31 in R. Santhanam’s translation and in the one attributed to G. C. Sharma; the variant reading rāhuketvoḥ of Jaimini Upadeśa Sūtras 1.1.10 (unverified)',
        ],
      },
    },
  ),
  fx(
    'points.argala.tieBreak',
    'Argalā: equal counts',
    'points §7.5',
    'The side with more grahas prevails. Equal counts are shown as a tie; strength is not compared.',
  ),
]
