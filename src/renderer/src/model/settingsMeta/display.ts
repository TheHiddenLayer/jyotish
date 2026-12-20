/**
 * Settings catalogue unit `display`: display §3 keys (paths relative to DisplaySettings), grouped as the Settings view's
 * app sections show them (plan-redesign §3.9: Appearance holds theme, density, chart style, label language and the
 * orientation aids; Display the charts and tables; then names and formats, and the keyboard). Display settings never
 * change computed values. W1 owner U8a.
 *
 * Copy rules (redesign U8 §2): the label and help are what a reader sees, in words; a key, a stored value or a source
 * key never appears there. The `cite` is shown only in a row's collapsed Technical details.
 *
 * A key no view reads yet is `pending` (hidden): a control that changes nothing is never shown. `table.showKpSubLord`
 * has no item at all: KP sub-lords are deferred (SCOPE "Deferred"; plan-final S8 "the KP sub-lord column option hidden").
 */
import { ALL_VARGA_KEYS } from '@shared/settings'
import { vargaTitle } from '../vargaNames'
import { bo, en, pending, SPEC_PENDING, type SettingGroup } from './meta'

/**
 * The Overview's third chart (`ui.overviewSlot2`, redesign U3 §1): any varga but D1, D9 first (the default), then the
 * Bhāveśa Web (`'bhavesha'`, docs/spec/redesign/IC.md §15.1; the Overview draws it there, T1-08). The Rāśi and the
 * Candra lagna have slots of their own, so neither is offered; the schema keeps `'moon'` and `'D1'` as valid stored
 * values, which the Overview reads as D9 (Overview.tsx `slotVarga`). D150 is charted only while experimental vargas are
 * on; chosen while they are off, the Overview shows D9.
 */
const OVERVIEW_SLOT_OPTIONS: readonly ([string, string] | [string, string, string])[] = [
  ['D9', vargaTitle('D9')],
  ...ALL_VARGA_KEYS.filter((v) => v !== 'D1' && v !== 'D9').map((v): [string, string] | [string, string, string] =>
    v === 'D150' ? [v, vargaTitle(v), 'Shown only while experimental vargas are on'] : [v, vargaTitle(v)],
  ),
  ['bhavesha', 'Bhāveśa Web'],
]

/** display §3: every `display.*` key shown in Settings. Display settings never change computed values. */
export const GROUPS: readonly SettingGroup[] = [
  {
    id: 'appearance',
    title: 'Appearance',
    spec: 'display.md',
    items: [
      en('theme', 'Theme', 'display §11', 'Light or dark paper, high-contrast versions of each, or whatever the system uses.', [
        ['system', 'Follow system'],
        ['parchment-light', 'Light'],
        ['parchment-dark', 'Dark'],
        ['hc-light', 'High contrast light'],
        ['hc-dark', 'High contrast dark'],
      ]),
      en(
        'ui.density',
        'Density',
        SPEC_PENDING,
        'Comfortable or compact spacing. Changes what fits on screen, never a number.',
        [
          ['comfortable', 'Comfortable'],
          ['compact', 'Compact'],
        ],
        pending('U1b', 'U8a', 'plan-redesign §1.4'),
      ),
      en('chartStyle', 'Chart style', 'display §5', 'North Indian keeps the houses in place; South and East Indian keep the signs in place.', [
        ['south', 'South Indian'],
        ['north', 'North Indian'],
        ['east', 'East Indian'],
      ]),
      en('labels.script', 'Script for chart labels', 'display §2', 'Graha and sign abbreviations in Latin letters or in Devanagari.', [
        ['en', 'Latin'],
        ['hi', 'Devanagari'],
      ]),
      en('a11y.reducedMotion', 'Reduced motion', 'display §12', 'Turns off animated transitions: with it, the Bhāveśa Web’s Follow steps from bhāva to bhāva at once, with no dot running the thread, and its focus and hover marks appear without fading. Follow system uses the system’s own setting.', [
        ['system', 'Follow system'],
        ['on', 'On'],
        ['off', 'Off'],
      ]),
      // Read by every chart (ChartView → chartScene `lagnaLordUnderline`, `moonRing`) and the Overview's chart cards
      // (ChartView `caption`), and keyed in the Overview legend while on (redesign U3 §1).
      bo('chartAids.lagnaLordUnderline', 'Underline the Lagna lord', 'redesign U2 §2', 'A line in the Lagna’s colour under the graha that rules each chart’s Lagna sign.'),
      bo('chartAids.moonRing', 'Ring the Moon’s sign', 'redesign U2 §2', 'In North Indian charts, a ring around the number of the sign the Moon is in. The Candra Lagna chart has none: its first house is that sign.'),
      bo('chartAids.caption', 'Chart captions', 'redesign U2 §1', 'A line over each Overview chart naming its Lagna, the house the Lagna lord is in, and the Moon’s house (the Sun’s in the Candra Lagna chart).'),
    ],
  },
  {
    id: 'display',
    title: 'Display',
    spec: 'display.md',
    items: [
      en('labels.chartDegrees', 'Degrees in charts', 'display §6.1', 'Show degrees next to each graha. Traditional charts list grahas without them.', [
        ['none', 'None'],
        ['deg', 'Degrees'],
        ['dm', 'Degrees and minutes'],
        ['dms', 'Degrees, minutes and seconds'],
      ]),
      en('labels.order', 'Order inside a house', 'display §6.3', 'The Lagna first, then the grahas by their degree in the sign, or in the fixed order Sun to Ketu. An unknown-time chart always lists its own grahas Sun to Ketu: the birth day can reverse their degree order (graha order: birth time unknown).', [
        ['longitude', 'By degree'],
        ['canonical', 'Sun to Ketu'],
      ]),
      // No table reads it yet (the graha table's name column is U3's): hidden until it does (display §2.1).
      en(
        'labels.planetStyle',
        'Graha names in tables',
        SPEC_PENDING,
        'Two-letter abbreviations or full names.',
        [
          ['abbr', 'Abbreviation'],
          ['full', 'Full name'],
        ],
        pending('U3', 'S8', 'display §2.1; U8a fix round 1: no consumer since the U3 table rewrite'),
      ),
      bo('markers.retrograde', 'Retrograde marker', 'display §6.1', 'A small R after a retrograde graha.'),
      bo('markers.combust', 'Combust marker', 'display §6.1', 'A small C after a combust graha.'),
      bo('markers.exaltDebil', 'Exalted and debilitated arrows', 'display §6.1', 'An up arrow for an exalted graha, a down arrow for a debilitated one.'),
      bo('markers.vargottama', 'Vargottama marker', 'display §6.1', 'Marks a graha in the same sign in D1 and D9, in those two charts.'),
      bo('markers.ownMt', 'Own sign and mūlatrikoṇa markers', 'display §6.1', 'Marks a graha in its own sign or its mūlatrikoṇa.'),
      bo('markers.nodesDignity', 'Dignity markers for Rāhu and Ketu', 'display §6.1', 'The dignity of the nodes is disputed, so it is off unless you choose it.'),
      bo('markers.nodesRetro', 'Retrograde marker for the nodes', 'display §6.1', 'The mean nodes are always retrograde, so the marker says nothing new.'),
      en('south.variant', 'South Indian layout', 'display §5.3', 'Regular puts Aries in the second cell of the top row. Mirrored is a regional form whose use is not confirmed.', [
        ['regular', 'Regular'],
        ['mirrored', 'Mirrored', 'regional use not confirmed'],
      ]),
      en('south.lagnaMarker', 'South Indian Lagna marker', 'display §5.3', 'A diagonal line in the Lagna’s cell, or the letters As only.', [
        ['corner-slash', 'Corner slash'],
        ['full-diagonal', 'Full diagonal'],
        ['text-only', 'Letters only'],
      ]),
      bo('fixedSign.showSignLabels', 'Sign names in South and East charts', 'display §5.3', 'Traditional charts do not write the sign names; they help while learning.'),
      // No chart reads it yet (the North chart's number placement is U2's): hidden until it does (display §5.1).
      en(
        'north.signNumberPosition',
        'Sign numbers in North charts',
        SPEC_PENDING,
        'Near the centre or near the edge of each house. Which is traditional is not confirmed.',
        [
          ['inner', 'Near the centre'],
          ['outer', 'Near the edge'],
        ],
        { unverified: true, ...pending('U2', 'S8', 'display §5.1; U8a fix round 1: no consumer since the U2 chart rewrite') },
      ),
      bo('east.frame', 'Frame around East charts', 'display §5.4', 'An outer border around the East Indian chart.'),
      en('aspects.mode', 'Aspect lines', 'display §9.2', 'When to draw the aspects of the selected graha.', [
        ['hover', 'On hover or selection'],
        ['always', 'Always, for the selected graha'],
        ['off', 'Off'],
      ]),
      en('aspects.kind', 'Aspects drawn', 'display §9.2', 'Graha dṛṣṭi (BPHS 26) or rāśi dṛṣṭi (BPHS 8).', [
        ['graha', 'Graha dṛṣṭi'],
        ['rasi', 'Rāśi dṛṣṭi'],
      ]),
      en('aspects.grades', 'Aspect strength', 'display §9.2', 'Full aspects only, or every quarter strength as well.', [
        ['full-only', 'Full only'],
        ['all', 'Every strength'],
      ]),
      bo('sync.selection', 'Select in every chart', 'display §9.3', 'A selection lights the same graha or house in every chart on screen.'),
      en('sync.houseMapping', 'Same house means', 'display §9.3', 'Counted from each chart’s own Lagna, or the same sign in every chart.', [
        ['own-lagna', 'From each chart’s Lagna'],
        ['same-sign', 'The same sign'],
      ]),
      bo('transit.overlay', 'Transits inside the birth chart', 'display §9.4', 'Draw the transiting grahas inside the houses of the birth chart.'),
      en('wheel.orientation', 'Nakṣatra wheel orientation', 'display §9.5', 'Aries at the top, or the Lagna on the left.', [
        ['aries-top', 'Aries at the top'],
        ['lagna-left', 'Lagna on the left'],
      ]),
      en('wheel.direction', 'Nakṣatra wheel direction', 'display §9.5', 'The direction the signs run around the wheel. Following the chart style, it turns clockwise beside South Indian charts and anticlockwise beside North and East Indian charts.', [
        ['auto', 'Follow the chart style'],
        ['anticlockwise', 'Anticlockwise'],
        ['clockwise', 'Clockwise'],
      ]),
      en('av.pointGlyph', 'Prastāra marks', 'display §8.4', 'How a point is marked in the prastāra aṣṭakavarga.', [
        ['digit', 'The digit 1'],
        ['rekha-bindu', 'Rekhā line and bindu dot'],
      ]),
      bo('av.savBands', 'Sarvāṣṭakavarga bands', 'display §8.4', 'Shade signs by their total (BPHS 72.3–5). Interpretive, so off unless you choose it.'),
      en('avastha.kind', 'Avasthā shown', 'display §2.5', 'Which set of graha states is shown first.', [
        ['baladi', 'Bālādi'],
        ['jagradadi', 'Jāgradādi'],
        ['deeptadi', 'Dīptādi'],
      ]),
      en(
        'ui.overviewSlot2',
        'Overview varga',
        'redesign U3 §1',
        'The varga the Overview draws third, after the Rāśi and the Candra Lagna, or the Bhāveśa Web of the bhāvas’ lords. The Overview’s own varga chips and menu change it too.',
        OVERVIEW_SLOT_OPTIONS,
      ),
    ],
  },
  {
    id: 'names',
    title: 'Names and formats',
    spec: 'display.md',
    items: [
      en('nakshatra.nameStyle', 'Nakṣatra names', 'display §2.3', 'How nakṣatra names are written. With English labels the grahas and signs are named in English, but a nakṣatra keeps its IAST name, as every Sanskrit proper name does.', [
        ['iast', 'IAST'],
        ['simple', 'IAST, with English labels'],
        ['devanagari', 'Devanagari'],
        ['short', 'Short'],
      ]),
      en('labels.hiJupiter', 'Jupiter in Devanagari', 'display §2.1', 'The abbreviation for Jupiter when chart labels are in Devanagari.', [
        ['गु', 'गु'],
        ['बृ', 'बृ'],
      ]),
      en('format.longitude', 'Longitude', 'display §4.4', 'How a graha’s position is written.', [
        ['sign-dms', '16°30′56″ Sg'],
        ['jh', '16 Sg 30′ 56″', 'style not confirmed'],
        ['absolute-dms', '256°30′56″'],
        ['decimal', '256.515696'],
      ]),
      en('format.angleRounding', 'Angles are', 'display §4.1', 'Cut off, as the Swiss Ephemeris does, so a value never shows the next sign; or rounded to the second within the sign.', [
        ['truncate', 'Cut off'],
        ['round-sec-keep-sign', 'Rounded to the second'],
      ]),
      en('format.secondsDecimals', 'Decimals on seconds', 'display §4.4', 'Places after the seconds of arc.', [
        [0, 'None'],
        [1, 'One'],
        [2, 'Two'],
      ]),
      en('format.clock', 'Clock', 'display §9.6', 'Times on a 24-hour or a 12-hour clock.', [
        ['24h', '24-hour'],
        ['12h', '12-hour'],
      ]),
      en('format.pastMidnight', 'Times past midnight', 'display §8.3', 'A time after midnight with the next day’s date, or counted on past 24:00 as some almanacs do.', [
        ['next-day-date', 'Next day’s date'],
        ['extended-24h', 'Past 24:00', 'almanac use not confirmed'],
      ]),
      en('format.date', 'Dates', 'display §3', 'How dates are written.', [
        ['iso', 'Year-month-day'],
        ['dmy', 'Day-month-year'],
        ['mdy', 'Month-day-year'],
      ]),
      // Read by the birth details form's date field (model/parseInput `parseDateText`, through birthInput `buildInput`).
      en(
        'format.dateOrder',
        'Typed dates',
        'redesign U8 §2',
        'How a date typed as numbers with the year last (05/03/1980) is read when both orders are real dates. When only one order is a date (15/03/1980), it is read that way.',
        [
          ['dmy', 'Day first', '05/03/1980 is 5 March'],
          ['mdy', 'Month first', '05/03/1980 is 3 May'],
        ],
      ),
      en('format.timeZone', 'Times shown in', 'display §3', 'The chart place’s time, as almanacs print it, or this computer’s time.', [
        ['chart', 'The chart place’s time'],
        ['system', 'This computer’s time'],
      ]),
      en('format.numerals', 'Numerals', 'display §4.4', 'Latin or Devanagari digits for the numbers in charts and tables. Names keep Latin digits: a varga key such as D9, a method caption such as 1·5·9.', [
        ['latin', 'Latin 0–9'],
        ['devanagari', 'Devanagari ०–९'],
      ]),
    ],
  },
  {
    id: 'keyboard',
    title: 'Keyboard',
    spec: 'display.md',
    items: [
      bo(
        'ui.singleKeyShortcuts',
        'Single-key shortcuts',
        'display §9.7; WCAG 2.1.4',
        'Letter and digit shortcuts without a modifier key. When off, only shortcuts with Command or another modifier work.',
      ),
      en('a11y.chartArrowMode', 'Arrow keys in a chart', 'display §9.7', 'Step through the signs in order, or move on the grid of a South Indian chart.', [
        ['sequential', 'In sign order'],
        ['spatial', 'On the South Indian grid'],
      ]),
    ],
  },
]
