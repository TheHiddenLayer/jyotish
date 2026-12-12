/** Settings catalogue unit `panchanga`: `panchanga.*` (panchanga §2.1). W1 owner E6a. */
import { SELECTABLE_AYANAMSA_MODES } from '@shared/settings'
import { ayanamsaName } from '../format'
import { bo, en, nm, type SettingMeta } from './meta'

/**
 * The label of a mode in the calendar list: its label in the chart-ayanāṃśa list (meta/sky; astro-core §2.4.2 labels
 * Fagan-Bradley "Western sidereal"), plus " (approximation)" for Sūrya Siddhānta in this role (panchanga §2.5.6).
 */
function calendarOptionLabel(m: (typeof SELECTABLE_AYANAMSA_MODES)[number]): string {
  const name = ayanamsaName(m)
  if (m === 'FAGAN_BRADLEY' && !name.includes('Western sidereal')) return `${name} (Western sidereal)`
  if (m === 'SURYASIDDHANTA') return `${name} (approximation)`
  return name
}

/**
 * Choices of `panchanga.calendarAyanamsa` (panchanga §2.5): Lahiri (the default) first, then 'chart', then every other
 * selectable mode by its display name (panchanga §2.5.5 table).
 */
const CALENDAR_AYANAMSA_OPTIONS: [string, string][] = [
  ['LAHIRI', ayanamsaName('LAHIRI')],
  ['chart', 'Same as the chart'],
  ...SELECTABLE_AYANAMSA_MODES.filter((m) => m !== 'LAHIRI').map((m): [string, string] => [m, calendarOptionLabel(m)]),
]

export const ITEMS: readonly SettingMeta[] = [
  en('panchanga.karana.fixedOrder', 'Fixed karaṇa order', 'panchanga §6', 'The order of the four fixed karaṇas.', [['shakuniChatushpadaNaga', 'Śakuni, Catuṣpada, Nāga'], ['suryaSiddhanta', 'Sūrya Siddhānta']]),
  en('panchanga.masa.display', 'Lunar month shown', 'panchanga §12', 'The month names shown: amānta (new moon to new moon) with pūrṇimānta (full moon to full moon) beside it, or either alone. They differ in the Kṛṣṇa pakṣa, which pūrṇimānta gives to the next month.', [['both', 'Amānta and pūrṇimānta'], ['amanta', 'Amānta'], ['purnimanta', 'Pūrṇimānta']]),
  bo('panchanga.year.startsAtAdhikaChaitra', 'Year starts at adhika Caitra', 'panchanga §13.1', 'On: in a year with an adhika (intercalary) Caitra, the new year, and with it the Śaka and Vikrama years, begins with that month, as Drik Panchang does. Off: it begins with the nija Caitra after it.'),
  en('panchanga.samvatsara.north', 'Northern saṃvatsara', 'panchanga §13.4', 'The Jovian year at Meṣa saṃkrānti, or a fixed offset.', [['jovianAtMeshaSankranti', 'Jovian at Meṣa saṃkrānti'], ['fixedOffset', 'Fixed offset']]),
  en('panchanga.ritu.system', 'Ṛtu system', 'panchanga §14.2', 'Lunar: two lunar months per ṛtu, Vasanta from Caitra (Drik Panchang’s “Vedic Ritu”). Solar: two signs of the Sun per ṛtu, Śiśira from Makara (Sūrya Siddhānta 14.10), with the sidereal Sun or the tropical Sun (Drik Panchang’s “Drik Ritu”).', [['lunar', 'Lunar'], ['solarSidereal', 'Solar sidereal'], ['solarTropical', 'Solar tropical']]),
  en('panchanga.ayana.system', 'Ayana system', 'panchanga §14.1', 'Sidereal: Uttarāyaṇa from Makara to Karka saṃkrānti, a calendrical convention (Drik Panchang’s “Vedic Ayana”). Tropical: from the winter to the summer solstice (Drik Panchang’s “Drik Ayana”).', [['sidereal', 'Sidereal'], ['tropical', 'Tropical']]),
  en('panchanga.hora.system', 'Horā system', 'panchanga §15.4', 'Unequal: the day and the night each in twelve parts, as Drik Panchang does. Equal: horās of 60 minutes.', [['unequal', 'Unequal'], ['equal60', 'Equal (60 min)', 'Unverified as a tradition']]),
  en('panchanga.abhijit.wednesday', 'Abhijit on Wednesday', 'panchanga §15.3', 'Almanacs print “None” on a Wednesday; a classical source for this is unverified.', [['none', 'None'], ['show', 'Show']]),
  bo('panchanga.choghadiya.enabled', 'Choghaḍiyā', 'panchanga §15.5', 'Show the choghaḍiyās of the day and the night: a regional practice with no classical source.'),
  nm('panchanga.nearBoundarySeconds', 'Near-sunrise boundary (s)', 'panchanga §9.4', 'Warn when an element changes within this many seconds of sunrise.', 0, 3600, 1, { integer: true }),
  en(
    'panchanga.calendarAyanamsa',
    'Calendar ayanāṃśa',
    'panchanga §1.5, §2.5',
    'Ayanāṃśa of the calendar: the lunar month and its adhika status, the year and saṃvatsara, the saṃkrāntis, ayana and ṛtu, every nakṣatra, yoga and sign span of the day view, and the birth yoga. The birth nakṣatra, pāda, Sun sign and Moon sign, and the Yogī and Avayogī, always use the chart ayanāṃśa. The Rāṣṭrīya Pañcāṅga and Drik Panchang use Lahiri.',
    CALENDAR_AYANAMSA_OPTIONS,
  ),
]
