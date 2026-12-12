/** Settings catalogue unit `matching`: `matching.*` (kuja doṣa, aṣṭakūṭa and doṣa exceptions; compatibility §0.4). W1 owner E11. */
import { ea, en, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  en(
    'matching.kuja.houseSet',
    'Kuja doṣa houses',
    'compatibility §4.1',
    'Houses where Mars gives kuja doṣa, counted from each reference point.',
    [
      ['lagneVyaye', '1, 4, 7, 8, 12', 'the “lagne vyaye…” verse'],
      ['dhaneVyaye', '2, 4, 7, 8, 12', 'the “dhane vyaye…” verse'],
      ['union', '1, 2, 4, 7, 8, 12', 'both lists'],
    ],
    {
      disputed: {
        sources: [
          '1, 4, 7, 8, 12: the “lagne vyaye…” verse quoted in the Pīyūṣadhārā and Pītāmbarā on Muhūrta Cintāmaṇi',
          '2, 4, 7, 8, 12: the “dhane vyaye…” verse, B. V. Raman, Muhurtha or Electional Astrology, p. 98 (Kerala usage)',
          '1, 2, 4, 7, 8, 12: Mridula Trivedi, T. P. Trivedi and R. Asthana, An Insight into Kuja Dosha, p. 36 (attributed to the Agastya Saṃhitā)',
        ],
      },
    },
  ),
  en(
    'matching.kuja.houseBasis',
    'Kuja doṣa house basis',
    'compatibility §4.2',
    'Count Mars’s house in whole signs, or in the bhāva calita. Sign exemptions always use the sign Mars occupies.',
    [
      ['wholeSign', 'Whole sign'],
      ['chalit', 'Bhāva calita'],
    ],
    {
      disputed: {
        sources: ['Whole sign: B. V. Raman, Muhurtha or Electional Astrology, pp. 99–100 (house in a sign)', 'Bhāva chart only: Mridula Trivedi, T. P. Trivedi and R. Asthana, An Insight into Kuja Dosha, p. 37'],
      },
    },
  ),
  ea(
    'matching.kuja.references',
    'Kuja doṣa counted from',
    'compatibility §4.3',
    'At least one reference point. B. V. Raman counts from all three; An Insight into Kuja Dosha counts from the Lagna only. Without a birth time the Lagna (and, in the bhāva calita, every reference) is not assessed, and the Moon, Mars, Venus, Jupiter and Mercury are taken in every sign they occupy during the birth day; the match shows Kuja as undetermined where some combination of those positions would change it.',
    [
      ['As', 'Lagna'],
      ['Mo', 'Moon'],
      ['Ve', 'Venus'],
    ],
    {
      disputed: {
        sources: [
          'Lagna, Moon and Venus: B. V. Raman, Muhurtha or Electional Astrology, pp. 98–99',
          'Lagna only: Mridula Trivedi, T. P. Trivedi and R. Asthana, An Insight into Kuja Dosha, p. 37',
          'Also the 7th lord: the Pītāmbarā on Muhūrta Cintāmaṇi (the 7th lord is not offered)',
        ],
      },
    },
  ),
  ea(
    'matching.kuja.cancellations',
    'Kuja doṣa cancellations',
    'compatibility §4.4',
    'Named cancellations checked for each reference point where Mars is in the set. Each is listed with its source and never hides the doṣa. Off by default: readings whose sources conflict or could not be found.',
    [
      ['houseSign', 'House-and-sign exemptions', 'B. V. Raman, Muhurtha or Electional Astrology, pp. 99–100: 2nd in Gemini or Virgo, 4th in Aries or Scorpio, 7th in Cancer or Capricorn, 8th in Sagittarius or Pisces, 12th in Taurus or Libra'],
      ['leoAquarius', 'Mars in Leo or Aquarius', 'B. V. Raman, Muhurtha or Electional Astrology, p. 100'],
      ['ownExalt', 'Mars in its own or exaltation sign', 'Mridula Trivedi, T. P. Trivedi and R. Asthana, An Insight into Kuja Dosha, p. 103: Aries, Scorpio, Capricorn'],
      ['yutiJupiterMoon', 'Mars with Jupiter or the Moon', 'B. V. Raman, Muhurtha or Electional Astrology, p. 100'],
      ['jupiterMercury', 'Mars with, or aspected by, Jupiter or Mercury', 'Jātaka Candrikā, quoted in An Insight into Kuja Dosha, p. 104'],
      ['cancerLeo', 'Mars in Cancer or Leo', 'An Insight into Kuja Dosha, p. 103; its preface says Cancer or Aquarius'],
      ['parijata', 'Muhūrta Pārijāta exemptions', 'An Insight into Kuja Dosha, p. 104: Lagna in Aries, 4th in Scorpio, 7th in Capricorn, 8th in Cancer, 12th in Sagittarius'],
      ['pisAqMc', 'Mars 7th in Pisces or 8th in Aquarius', 'An Insight into Kuja Dosha, p. 104; attributed to Muhūrta Cintāmaṇi but not found there'],
    ],
    { unverified: true },
  ),
  en(
    'matching.ashtakoota.varnaSame',
    'Varṇa: equal varṇas',
    'compatibility §2.1',
    'Points when bride and groom have the same varṇa. Daivajña-manohara gives 1 and notes that some give ½.',
    [
      ['full', '1 point'],
      ['half', '½ point'],
    ],
    {
      disputed: {
        sources: [
          '1 point: Daivajña-manohara, quoted in the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.22; also Basistha Tiwari, Analysis of Marriage through Astrology, p. 148',
          '½ point: “ke ’py āhuḥ sadṛśe dalam” (some say half), in the same Daivajña-manohara verse',
        ],
      },
    },
  ),
  en(
    'matching.ashtakoota.taraDirection',
    'Tārā counting',
    'compatibility §2.3',
    'Count the nakṣatras both ways (1½ points per good direction), or from the bride’s to the groom’s only (3 or 0).',
    [
      ['both', 'Both ways', 'Muhūrta Cintāmaṇi 6.24'],
      ['brideToGroom', 'Bride to groom only', 'Kaśyapa'],
    ],
    {
      disputed: {
        sources: [
          'Both ways, the 3rd, 5th and 7th tārā bad: Muhūrta Cintāmaṇi 6.24 with Daivajña-manohara',
          'Bride to groom only, the janma, 3rd, 5th and 7th tārā bad: Kaśyapa, quoted in the Pīyūṣadhārā (Muhūrta Cintāmaṇi 6.24)',
        ],
      },
    },
  ),
  en(
    'matching.ashtakoota.ganaTable',
    'Gaṇa table',
    'compatibility §2.6',
    'Points for the bride’s and the groom’s gaṇa. The tables differ only for unlike gaṇas.',
    [
      // A note names the cell that sets the table apart, its points said as points (Wave 2A close: “… with Deva bride 1”
      // read as “bride 1”, and “as in some software” alone began in lower case). Compatibility §2.6, rows bride, columns
      // groom: Pītāmbarā Deva/Rākṣasa 1; Daivajña-manohara Deva/Rākṣasa 2, Manuṣya/Rākṣasa 1; transposed Rākṣasa/Deva
      // 1. No colon: Compare's Gaṇa chip shows the note in parentheses after “Gaṇa: <option>”, one colon (S3).
      ['pitambara', 'Pītāmbarā cakra', '1 point for a Rākṣasa groom with a Deva bride'],
      ['daivajnaManohara', 'Daivajña-manohara', '2 points for a Rākṣasa groom with a Deva bride, 1 with a Manuṣya bride'],
      ['transposed', 'Pītāmbarā, roles swapped', '1 point for a Deva groom with a Rākṣasa bride, as in some software'],
    ],
    {
      disputed: {
        sources: [
          'Pītāmbarā cakra on Muhūrta Cintāmaṇi 6.30 (Kedāradatta Jośī), also Basistha Tiwari, Analysis of Marriage through Astrology, p. 154; reproduces Tiwari’s printed case total',
          'Daivajña-manohara verse quoted in the Pīyūṣadhārā (Muhūrta Cintāmaṇi 6.30); Deva bride with Manuṣya groom 4 as printed by Tiwari p. 153',
          'The Pītāmbarā cakra with bride and groom swapped: Maitreya and PyJHora (software)',
        ],
      },
    },
  ),
  ea(
    'matching.doshas.nadiExceptions',
    'Nāḍī doṣa exceptions',
    'compatibility §3.1',
    'Exceptions listed when both nāḍīs are the same. They never change the nāḍī points.',
    [
      ['rashiAikya', 'Same sign, different nakṣatra', 'Muhūrta Cintāmaṇi 6.37'],
      ['nakshatraAikya', 'Same nakṣatra, different sign', 'Muhūrta Cintāmaṇi 6.37'],
      ['padaBheda', 'Same nakṣatra and sign, different pāda', 'Muhūrta Cintāmaṇi 6.37'],
    ],
    { unverified: true },
  ),
  ea(
    'matching.doshas.bhakootExceptions',
    'Bhakūṭa doṣa exceptions',
    'compatibility §3.2',
    'Exceptions listed when the signs are 2/12, 5/9 or 6/8 from each other. Each counts only when the nāḍīs differ, as the Pīyūṣadhārā reads Muhūrta Cintāmaṇi 6.32. They never change the bhakūṭa points.',
    [
      ['ekadhipatya', 'Same sign lord', 'Muhūrta Cintāmaṇi 6.32'],
      ['rashishaMaitri', 'Sign lords mutual friends', 'Muhūrta Cintāmaṇi 6.32'],
      ['amsheshaMaitri', 'Navāṃśa lords the same or mutual friends', 'Vasiṣṭha in the Jaganmohana'],
      ['amsheshaBalaMaitri', 'Navāṃśa lords the same or mutual friends, both strong', 'Muhūrta Cintāmaṇi 6.32'],
      ['taraShuddhi', 'Good tārā both ways', 'Muhūrta Cintāmaṇi 6.32'],
      ['rashiVashya', 'Full vaśya points', 'Muhūrta Cintāmaṇi 6.32, as read by Basistha Tiwari, Analysis of Marriage through Astrology, pp. 156, 158'],
      ['mitraShadashtaka', 'Friendly 6/8 pairs', 'Jaganmohana'],
      ['shubhaDvirdvadasha', 'Auspicious 2/12 pairs', 'Vasiṣṭha and Kaśyapa in the Jaganmohana'],
    ],
    {
      unverified: true,
      disputed: {
        sources: [
          'Different nāḍīs required for every exception: the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32 (p. 343); the verse itself names them with the friendship clauses only',
          'Different nāḍīs alone remove the doṣa: Basistha Tiwari, Analysis of Marriage through Astrology, pp. 157–158 (not offered)',
          'Sign lords mutual friends: the Pīyūṣadhārā’s examples on Muhūrta Cintāmaṇi 6.32; B. V. Raman (Muhurtha or Electional Astrology, p. 85) and Tiwari (p. 157) say only “friends”',
          'Navāṃśa lords strong and friendly: Muhūrta Cintāmaṇi 6.32 with the Pīyūṣadhārā; friendly only: Vasiṣṭha in the Jaganmohana, Tiwari p. 157 (both offered)',
        ],
      },
    },
  ),
  ea(
    'matching.doshas.ganaExceptions',
    'Gaṇa doṣa exceptions',
    'compatibility §3.3',
    'Exceptions listed when exactly one partner is Rākṣasa gaṇa. The lords’ exception needs the sign lords and the navāṃśa lords friendly, as the Pītāmbarā reads it. They never change the gaṇa points.',
    [
      ['lordsMaitri', 'Sign lords and navāṃśa lords the same or mutual friends', 'Muhūrta Cintāmaṇi 6.33'],
      ['garga', 'Sign lords the same or mutual friends, and a good bhakūṭa', 'Garga'],
      ['rashiAikya', 'Same sign, different nakṣatra', 'Muhūrta Cintāmaṇi 6.37'],
    ],
    {
      unverified: true,
      disputed: {
        sources: [
          'Sign lords and navāṃśa lords friendly: the Pītāmbarā on Muhūrta Cintāmaṇi 6.30 and 6.33',
          'Sign lords or navāṃśa lords friendly: Atri, quoted in the Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.30, read as “or”',
        ],
      },
    },
  ),
]
