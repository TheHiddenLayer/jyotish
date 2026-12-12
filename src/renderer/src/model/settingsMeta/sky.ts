/** Settings catalogue unit `sky`: `core.{ayanamsa,nodes,positions,houses,kp,sunrise,motion,combustion,declination}` (astro-core §2, §3, §5–§7). W1 owner E5. */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { SELECTABLE_AYANAMSA_MODES } from '@shared/settings'
import type { AyanamsaMode } from '@shared/types'
import { ayanamsaName } from '../format'
import { bo, en, fx, nm, type SettingMeta } from './meta'

/**
 * The chart ayanāṃśa choices. Fagan-Bradley is labelled "Fagan-Bradley (Western sidereal)" (astro-core §2.4.2); the
 * suffix is added here only while the shared display name lacks it.
 */
const ayanamsaOption = (m: AyanamsaMode): [string, string] => {
  const name = ayanamsaName(m)
  return [m, m === 'FAGAN_BRADLEY' && !name.includes('Western sidereal') ? `${name} (Western sidereal)` : name]
}
const AYANAMSA_OPTIONS: [string, string][] = SELECTABLE_AYANAMSA_MODES.map(ayanamsaOption)

/** Every User-defined help text ends with where the parameters act (astro-core §2.4.1: chart and calendar ayanāṃśa). */
const USER_CITE = 'astro-core §2.4.1; SE-PRG 11.1'

/** The grahas with a combustion orb setting, as the labels name them (Saturn's orb is its own setting). */
const ORB_GRAHAS = { Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus' } as const
const ORB_SOURCE = 'The defaults are the Sūrya Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to BPHS 7.28–29.'
/** What a retrograde orb does for each graha (astro-core §7.2: only Mercury’s and Venus’s can ever apply). */
const RETRO_HELP: Readonly<Record<keyof typeof ORB_GRAHAS, string>> = {
  Mo: 'The Moon is never retrograde, so this value is never used.',
  Ma: 'Mars is retrograde only near opposition, far outside any orb, so this value never applies.',
  Me: 'Degrees from the Sun inside which Mercury is combust while retrograde, when “Use retrograde orbs” is on.',
  Ju: 'Jupiter is retrograde only near opposition, far outside any orb, so this value never applies.',
  Ve: 'Degrees from the Sun inside which Venus is combust while retrograde, when “Use retrograde orbs” is on.',
}

const ORB_ITEMS: SettingMeta[] = (Object.keys(ORB_GRAHAS) as (keyof typeof ORB_GRAHAS)[]).flatMap((p) => {
  const name = ORB_GRAHAS[p]
  const the = p === 'Mo' ? 'the Moon' : name
  return [
    nm(`core.combustion.orbs.${p}.direct`, `Combustion orb: ${name} direct (°)`, 'astro-core §7.2', `Degrees from the Sun inside which ${the} is combust when direct (strictly less). ${ORB_SOURCE}`, 0, 30, 0.5),
    nm(`core.combustion.orbs.${p}.retrograde`, `Combustion orb: ${name} retrograde (°)`, 'astro-core §7.2', RETRO_HELP[p], 0, 30, 0.5),
  ]
})

export const ITEMS: readonly SettingMeta[] = [
  en('core.ayanamsa.mode', 'Ayanāṃśa', 'astro-core §2.3–2.4', 'Where the sidereal zodiac starts, as the Swiss Ephemeris defines each ayanāṃśa. Lahiri is India’s official value, the one the Rāṣṭrīya Pañcāṅga uses.', AYANAMSA_OPTIONS),
  en('core.ayanamsa.display', 'Ayanāṃśa shown', 'astro-core §2.2', 'Which value of the ayanāṃśa is shown: true (with nutation) or mean. It never changes a position.', [['true', 'True (with nutation)'], ['mean', 'Mean']]),
  nm('core.ayanamsa.userT0JdTt', 'User-defined ayanāṃśa: epoch (Julian day, TT)', USER_CITE, 'The reference epoch, as a Julian day in Terrestrial Time. Used only when the chart ayanāṃśa or the Pañcāṅga calendar ayanāṃśa is User-defined.', JD_UT_MIN, JD_UT_MAX, 0.5),
  nm('core.ayanamsa.userAyanT0Deg', 'User-defined ayanāṃśa: value at the epoch (°)', USER_CITE, 'The ayanāṃśa at the epoch, in degrees. The default is the Swiss Ephemeris Lahiri value on 1956-03-21 (23°15′00.7963″, true), so an unedited User-defined ayanāṃśa gives the Lahiri chart. Used only when the chart or the calendar ayanāṃśa is User-defined.', -360, 360, 0.000001),
  en('core.ayanamsa.userAyanT0Kind', 'User-defined ayanāṃśa: value kind', USER_CITE, 'Whether the value at the epoch is true (with nutation), as the built-in ayanāṃśas are shown, or mean, as the Swiss Ephemeris reads a user-defined ayanāṃśa. Settings saved before this choice existed keep Mean, so their charts do not move. Used only when the chart or the calendar ayanāṃśa is User-defined.', [['true', 'True (with nutation)'], ['mean', 'Mean (the Swiss Ephemeris convention)']]),
  en('core.nodes.type', 'Lunar nodes', 'astro-core §3.2', 'Mean or true (osculating) Rāhu and Ketu.', [['mean', 'Mean'], ['true', 'True']]),
  bo('core.nodes.alwaysRetrograde', 'Nodes always retrograde', 'astro-core §3.2', 'Rāhu and Ketu are always reported retrograde, whatever the direction of their motion.'),
  bo('core.positions.topocentric', 'Topocentric positions', 'astro-core §2.1', 'Positions as seen from the birthplace instead of the Earth’s centre (the default). A topocentric chart says so.'),
  fx('core.houses.rasiChart', 'Rāśi chart houses', 'astro-core §5.2', 'The charts place the grahas in whole-sign houses.'),
  en('core.houses.bhavaSystem', 'Bhāva system', 'astro-core §5.3', 'The cusps of the bhāva madhya and sandhi tables.', [['sripati', 'Śrīpati'], ['equalMadhya', 'Equal from madhya'], ['placidus', 'Placidus'], ['porphyry', 'Porphyry']]),
  en('core.houses.chalitSystem', 'Bhāva calita system', 'astro-core §5.3', 'The houses of the bhāva calita chart; by default those of the bhāva system.', [['sameAsBhavaSystem', 'Same as bhāva system'], ['sripati', 'Śrīpati'], ['equalMadhya', 'Equal from madhya'], ['placidus', 'Placidus'], ['porphyry', 'Porphyry']]),
  bo('core.kp.enabled', 'Krishnamurti ayanāṃśa and Placidus cusps (no sub-lords)', 'astro-core §5.3', 'A preset, not full KP. Turning it on sets the ayanāṃśa to Krishnamurti and the bhāva system to Placidus. Both stay individually changeable afterwards. KP sub-lords are not computed.'),
  en('core.sunrise.definition', 'Sunrise definition', 'astro-core §6.1, §6.5', 'Used by the Pañcāṅga, the vāra, the upagrahas, the special lagnas and Ṣaḍbala. It also sets the moonrise and moonset times: with the Hindu option they are for the centre of the Moon’s disc, without refraction, seen from the place. That is this app’s convention: no classical or almanac definition was found.', [['hinduGeometric', 'Hindu (disc centre, no refraction)', 'Moon: app convention'], ['discCentreRefracted', 'Disc centre, refracted'], ['upperLimbRefracted', 'Upper limb, refracted']]),
  nm('core.sunrise.pressureHPa', 'Air pressure (hPa)', 'astro-core §6.1, §6.5', 'Refracted definitions only (sunrise, sunset, moonrise and moonset).', 0, 1100, 0.25),
  nm('core.sunrise.temperatureC', 'Temperature (°C)', 'astro-core §6.1, §6.5', 'Refracted definitions only (sunrise, sunset, moonrise and moonset).', -100, 100, 1),
  bo('core.sunrise.useElevation', 'Use place elevation', 'astro-core §6.1, §6.5', 'Refracted definitions only, Sun and Moon: the horizon is lowered by the dip for the place’s elevation (earlier rise, later set). With the Hindu option the sunrise is geocentric and does not move; the moonrise moves by about 0.1 s at 2500 m.'),
  fx('core.sunrise.polarFallback', 'Polar day/night', 'astro-core §6.2, §6.4', 'Where the Sun does not rise or set, values that depend on sunrise are left out, never extrapolated.'),
  nm('core.motion.stationaryFraction', 'Stationary threshold', 'astro-core §7.1', 'A graha is stationary while its speed is less than this fraction of its mean speed (this app’s convention).', 0, 1, 0.01),
  en('core.combustion.measure', 'Combustion measure', 'astro-core §7.2', 'The distance from the Sun in longitude, or in kālāṃśa (oblique ascension, as the Sūrya Siddhānta measures it).', [['longitude', 'Longitude'], ['kalamsha', 'Kālāṃśa']]),
  bo('core.combustion.useRetrogradeOrbs', 'Use retrograde orbs', 'astro-core §7.2', 'Mercury and Venus take their retrograde orbs while retrograde.'),
  en('core.combustion.saturnOrb', 'Combustion orb: Saturn', 'astro-core §7.2', '15° in Sūrya Siddhānta 9.6; 16° is a possible reading of R. Santhanam’s notes to BPHS 7.28–29.', [[15, '15°'], [16, '16°', 'Unverified reading']]),
  ...ORB_ITEMS,
  en('core.declination.mode', 'Declination', 'astro-core §7.3', 'The graha’s true declination (with its ecliptic latitude), or that of its point on the ecliptic.', [['true', 'True'], ['eclipticPoint', 'Ecliptic point']]),
]
