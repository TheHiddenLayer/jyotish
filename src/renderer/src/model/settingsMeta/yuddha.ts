/** Settings catalogue unit `yuddha`: `core.grahaYuddha` (astro-core §7.4.1) and `strength.shadbala.yuddha.method` (strength §B3.6). W1 owner E7a. */
import { bo, en, nm, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  nm(
    'core.grahaYuddha.maxSeparationDeg',
    'Graha yuddha separation (°)',
    'astro-core §7.4.1',
    'Two of Mars, Mercury, Jupiter, Venus and Saturn are at war when their longitudes differ by strictly less than this, across sign boundaries (B. V. Raman, Graha and Bhava Balas, section 76). At 0, graha yuddha is off.',
    0,
    30,
    0.1,
  ),
  en(
    'core.grahaYuddha.victorRule',
    'Graha yuddha victor',
    'astro-core §7.4.1, §7.4.4, §7.4.11',
    'The first rule that names the victor. When it cannot decide, the next rule of its chain does and the chart says so; a pair no rule can decide is a samāgama (meeting), not a war. Latitude and brightness name different victors in about half of all wars.',
    [
      ['northernLatitude', 'Northern latitude', 'C. G. Rajan (R. Santhanam’s notes to BPHS ch. 11); then brightness'],
      ['lesserLongitude', 'Lesser longitude', 'B. V. Raman, Graha and Bhava Balas, section 76; then latitude, then brightness'],
      ['higherLongitude', 'Higher longitude', 'Unverified: no primary source located; then latitude, then brightness'],
      ['brightness', 'Brightness', 'Bṛhat Saṃhitā 17.10, Sūrya Siddhānta 7.21; then latitude'],
    ],
    {
      disputed: {
        sources: [
          'Northern latitude first, brightness only on a tie: C. G. Rajan (R. Santhanam’s notes to BPHS ch. 11); jagannathhora.com and panchangbodh.com (secondary)',
          'Brightness first, even for the southern planet: Bṛhat Saṃhitā 17.10 (“though he might be the southern planet”); Sūrya Siddhānta 7.21 (“and even in the south if powerful”)',
          'Lesser longitude: B. V. Raman, Graha and Bhava Balas, section 76; R. Santhanam’s note to BPHS ch. 11 (“normally, we are taught”)',
        ],
      },
    },
  ),
  bo(
    'core.grahaYuddha.venusAlwaysWins',
    'Venus always wins',
    'astro-core §7.4.1, §7.4.11',
    'Venus wins every war it takes part in, before any other rule. Venus is always the brightest of the five, so under the Brightness rule it wins anyway.',
    {
      disputed: {
        sources: [
          'A rule before all others: jagannathhora.com (“several authorities”, none named) and panchangbodh.com’s calculator (secondary)',
          'Generally the victor because ever bright, no separate rule: Burgess’s note to Sūrya Siddhānta 7.23; Chidambaram Iyer’s note 7 to Bṛhat Saṃhitā 17',
        ],
      },
    },
  ),
  bo(
    'core.grahaYuddha.excludeCombust',
    'Combust planets do not fight',
    'astro-core §7.4.1, §7.4.3',
    'A pair inside the separation with a combust member is listed as excluded, not as a war. No primary source states this rule.',
    { unverified: true },
  ),
  en(
    'strength.shadbala.yuddha.method',
    'Yuddha bala amount',
    'strength §B3.6',
    'Who is at war and who wins follow the graha yuddha settings. This sets only how much strength passes from the loser to the winner.',
    [
      ['bphs', 'Difference of Ṣaḍbala totals', 'BPHS 27.20'],
      ['ramanDiameter', 'Raman: divided by disc diameters', 'B. V. Raman, Graha and Bhava Balas, sections 76–77'],
    ],
  ),
]
