/**
 * Settings unit `sky`: `core.{ayanamsa,nodes,positions,houses,kp,sunrise,motion,combustion,declination}`
 * (astro-core §2, §3, §5–§7). W1 owner E5.
 */
import type { AyanamsaMode, CalcSettings, SkySettingsUnit } from '../types'
import { AYANAMSA_MODES } from '../constants/tables'
import { JD_UT_MAX, JD_UT_MIN } from '../constants/time'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g, num } from './schema'

/**
 * Ayanamsa modes the settings accept and offer, for the chart (`core.ayanamsa.mode`) and the Pañcāṅga calendar
 * (`panchanga.calendarAyanamsa`): every mode of astro-core §2.4, FAGAN_BRADLEY and USHA_SHASHI (§2.4.2) included.
 */
export const SELECTABLE_AYANAMSA_MODES: readonly AyanamsaMode[] = [
  ...AYANAMSA_MODES.filter((m) => m !== 'USER'),
  'FAGAN_BRADLEY',
  'USHA_SHASHI',
  'USER',
]

/**
 * Default V of the USER ayanāṃśa (astro-core §2.4.1): SE's LAHIRI true ayanāṃśa at t0 = JD TT 2435553.5
 * (1956-03-21 0h TT) in sweph 2.10.04, 23°15′00.7963″ = 23°15′00.658″ (IAE 1989 p. 556) + 0.13036″ (SE-GEN 2.8.11
 * Lahiri correction) + 0.0080″ (Δψ at t0, IAU 2000B − Wahr 1980). With kind 'true' an unedited USER mode reproduces
 * LAHIRI (|Δ| ≤ 2.1e-10″). Frozen: test/core/ayanamsa.test.ts fails on purpose if an SE update moves Lahiri.
 */
export const USER_AYANAMSA_DEFAULT_DEG = 23.250221199425269

/** The USER default V before epoch 1: the IAE published Lahiri value 23°15′00.6580″ (DEFAULT_CHANGES `from`). */
const USER_AYANAMSA_EPOCH0_DEG = 23.250182778

const BHAVA_SYSTEMS = ['sripati', 'equalMadhya', 'placidus', 'porphyry'] as const

/** The USER-mode parameters (`core.ayanamsa.<key>`): read only where the USER ayanamsa is used (SE-PRG 11.1). */
export const USER_AYANAMSA_KEYS = ['userT0JdTt', 'userAyanT0Deg', 'userAyanT0Kind'] as const satisfies readonly (keyof CalcSettings['core']['ayanamsa'])[]

export const DEFAULTS: SkySettingsUnit = {
  core: {
    ayanamsa: {
      mode: 'LAHIRI', // astro-core §2.3
      display: 'true', // astro-core §2.2
      // USER ayanāṃśa (astro-core §2.4.1; SE-PRG 11.1), for the chart and for the calendar ayanāṃśa: t0 = 1956-03-21
      // 0h TT (the IAE/CRC Lahiri epoch) and V = SE's Lahiri true value at t0, read as true, so an unedited USER mode
      // gives the Lahiri chart. Existing settings keep the mean reading and the old V (UPGRADES[1], DEFAULT_CHANGES).
      userT0JdTt: 2435553.5,
      userAyanT0Deg: USER_AYANAMSA_DEFAULT_DEG,
      userAyanT0Kind: 'true',
    },
    nodes: { type: 'mean', alwaysRetrograde: true }, // astro-core §3.2
    positions: { topocentric: false }, // astro-core §2.1
    houses: { rasiChart: 'wholeSign', bhavaSystem: 'sripati', chalitSystem: 'sameAsBhavaSystem' }, // astro-core §5.2–5.3
    kp: { enabled: false }, // astro-core §5.3
    sunrise: {
      definition: 'hinduGeometric', // astro-core §6.1
      pressureHPa: 1013.25,
      temperatureC: 15,
      useElevation: false,
      polarFallback: 'none', // astro-core §6.2
    },
    motion: { stationaryFraction: 0.05 }, // astro-core §7.1
    combustion: {
      measure: 'longitude', // astro-core §7.2
      useRetrogradeOrbs: true,
      saturnOrb: 15,
      // astro-core §7.2 orb table (SS 9.6–9.9 / PD): Mo 12; Ma 17; Me 14 direct / 12 retro; Ju 11; Ve 10 / 8.
      orbs: {
        Mo: { direct: 12, retrograde: 12 },
        Ma: { direct: 17, retrograde: 17 },
        Me: { direct: 14, retrograde: 12 },
        Ju: { direct: 11, retrograde: 11 },
        Ve: { direct: 10, retrograde: 8 },
      },
    },
    declination: { mode: 'true' }, // astro-core §7.3
  },
}

const orb = g({ direct: num(0, 30), retrograde: num(0, 30) })

export const SCHEMA = g({
  core: g({
    ayanamsa: g({
      mode: e(...SELECTABLE_AYANAMSA_MODES),
      display: e('true', 'mean'),
      userT0JdTt: num(JD_UT_MIN, JD_UT_MAX), // the ephemeris range of the bundled files (astro-core §1.3.1, §10)
      userAyanT0Deg: num(-360, 360),
      userAyanT0Kind: e('true', 'mean'),
    }),
    nodes: g({ type: e('mean', 'true'), alwaysRetrograde: bool }),
    positions: g({ topocentric: bool }),
    houses: g({
      rasiChart: e('wholeSign'),
      bhavaSystem: e(...BHAVA_SYSTEMS),
      chalitSystem: e(...BHAVA_SYSTEMS, 'sameAsBhavaSystem'),
    }),
    kp: g({ enabled: bool }),
    sunrise: g({
      definition: e('hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'),
      pressureHPa: num(0, 1100),
      temperatureC: num(-100, 100),
      useElevation: bool,
      polarFallback: e('none'),
    }),
    motion: g({ stationaryFraction: num(0, 1) }),
    combustion: g({
      measure: e('longitude', 'kalamsha'),
      useRetrogradeOrbs: bool,
      saturnOrb: e(15, 16),
      orbs: g({ Mo: orb, Ma: orb, Me: orb, Ju: orb, Ve: orb }),
    }),
    declination: g({ mode: e('true', 'eclipticPoint') }),
  }),
})

/**
 * Epoch 1: `userAyanT0Kind` added (D17, astro-core §2.4.1). Before it, USER mode read `userAyanT0Deg` as a mean
 * ayanamsa, so every existing settings object (and chart snapshot) gets 'mean' (D21: the behaviour-preserving value),
 * whatever its current mode: a user on another mode who switches to USER later still gets the USER charts of the
 * earlier releases until the change (DEFAULT_CHANGES) is adopted. Fresh installs get 'true'.
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'core.ayanamsa.userAyanT0Kind', legacy: 'mean' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = [
  {
    key: 'core.ayanamsa.userAyanT0Kind',
    from: 'mean',
    to: 'true',
    epoch: 1,
    rationale:
      'The ayanāṃśa value you give for the USER mode at its epoch is now read as a true value (with nutation), the way the built-in ayanāṃśas are shown; your settings keep the mean reading until you adopt this. It changes only what is computed with the USER ayanāṃśa: nothing while neither the chart nor the calendar ayanāṃśa is USER.',
    source: 'astro-core §2.4.1 (USER mode); SE-PRG 11.1',
  },
  {
    // astro-core §2.4.1: V re-defaulted from the IAE value to SE's Lahiri true value at t0. A stored V that differs
    // from the old default is the user's own choice and is not offered the change (D21).
    key: 'core.ayanamsa.userAyanT0Deg',
    from: USER_AYANAMSA_EPOCH0_DEG,
    to: USER_AYANAMSA_DEFAULT_DEG,
    epoch: 1,
    rationale:
      'The USER ayanāṃśa now starts from the Swiss Ephemeris Lahiri value at its epoch (23°15′00.7963″ on 21 March 1956, nutation included), so an unedited USER mode gives exactly the Lahiri chart. Your settings keep 23°15′00.6580″ until you adopt this. It changes only what is computed with the USER ayanāṃśa: nothing while neither the chart nor the calendar ayanāṃśa is USER.',
    source: 'astro-core §2.4.1 (USER mode); SE-GEN 2.8.11',
  },
]

export const REMOVED: readonly RemovedKey[] = []

/**
 * KP preset (astro-core §5.3): ayanamsa KRISHNAMURTI + Placidus bhavas, each overridable afterwards. Applied by the
 * settings store when the user turns `kp.enabled` on; never re-applied at compute time.
 */
export function applyKpPreset(s: CalcSettings): CalcSettings {
  const out = structuredClone(s)
  out.core.kp.enabled = true
  out.core.ayanamsa.mode = 'KRISHNAMURTI'
  out.core.houses.bhavaSystem = 'placidus'
  return out
}

/** Effective chalit system (astro-core §5.3: DEFAULT = houses.bhavaSystem). */
export function effectiveChalitSystem(s: CalcSettings): CalcSettings['core']['houses']['bhavaSystem'] {
  const c = s.core.houses.chalitSystem
  return c === 'sameAsBhavaSystem' ? s.core.houses.bhavaSystem : c
}
