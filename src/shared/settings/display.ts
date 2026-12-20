/**
 * Settings unit `display` (scope 'display'): every `display.*` key (display §3; `ui`, `chartAids`, `home`,
 * `format.dateOrder` plan PR U1 and D29). Display settings never change computed values. W1 owner U8a.
 */
import type { DisplaySettings, HomePlace, Place } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g, lit, nullableRecord, num, numOrNull, str } from './schema'
import { ALL_VARGA_KEYS } from './vargas'

/** IANA zone ids are ASCII "Area/Location[/Sub]" or "UTC" (same rule as the IPC place validator). */
const TZ_ID = /^[A-Za-z0-9_+\-/]{1,64}$/
/** At least one non-space character. */
const NOT_BLANK = /\S/

/** display §3 defaults (first value of each row). */
export const DEFAULTS: DisplaySettings = {
  schemaVersion: 1,
  chartStyle: 'south',
  south: { variant: 'regular', lagnaMarker: 'corner-slash' },
  fixedSign: { showSignLabels: false },
  north: { signNumberPosition: 'inner' },
  east: { frame: true },
  labels: { script: 'en', hiJupiter: 'गु', planetStyle: 'abbr', chartDegrees: 'none', order: 'longitude' },
  markers: {
    retrograde: true,
    combust: true,
    exaltDebil: true,
    vargottama: true,
    ownMt: false,
    nodesDignity: false,
    nodesRetro: false,
  },
  format: {
    longitude: 'sign-dms',
    angleRounding: 'truncate',
    secondsDecimals: 0,
    clock: '24h',
    pastMidnight: 'next-day-date',
    date: 'iso',
    timeZone: 'chart',
    numerals: 'latin',
    dateOrder: 'dmy', // plan PR §3.10
  },
  theme: 'system',
  aspects: { mode: 'hover', kind: 'graha', grades: 'full-only' },
  sync: { selection: true, houseMapping: 'own-lagna' },
  transit: { overlay: false },
  wheel: { orientation: 'aries-top', direction: 'auto' }, // 'auto': IC §15.2 (ruling I2)
  av: { pointGlyph: 'digit', savBands: false },
  a11y: { chartArrowMode: 'sequential', reducedMotion: 'system' },
  avastha: { kind: 'baladi' },
  nakshatra: { nameStyle: 'iast' },
  table: { showKpSubLord: false },
  // plan PR U1 (shell state and preferences); singleKeyShortcuts D29
  ui: { density: 'comfortable', libraryOpen: true, inspectorOpen: false, overviewSlot2: 'D9', singleKeyShortcuts: true },
  chartAids: { lagnaLordUnderline: true, moonRing: true, caption: true }, // plan PR U1
  home: { place: null }, // plan PR §3.4
}

export const SCHEMA = g({
  schemaVersion: lit(1),
  chartStyle: e('north', 'south', 'east'),
  south: g({ variant: e('regular', 'mirrored'), lagnaMarker: e('corner-slash', 'full-diagonal', 'text-only') }),
  fixedSign: g({ showSignLabels: bool }),
  north: g({ signNumberPosition: e('inner', 'outer') }),
  east: g({ frame: bool }),
  labels: g({
    script: e('en', 'hi'),
    hiJupiter: e('गु', 'बृ'),
    planetStyle: e('abbr', 'full'),
    chartDegrees: e('none', 'deg', 'dm', 'dms'),
    order: e('longitude', 'canonical'),
  }),
  markers: g({
    retrograde: bool,
    combust: bool,
    exaltDebil: bool,
    vargottama: bool,
    ownMt: bool,
    nodesDignity: bool,
    nodesRetro: bool,
  }),
  format: g({
    longitude: e('sign-dms', 'jh', 'absolute-dms', 'decimal'),
    angleRounding: e('truncate', 'round-sec-keep-sign'),
    secondsDecimals: e(0, 1, 2),
    clock: e('24h', '12h'),
    pastMidnight: e('next-day-date', 'extended-24h'),
    date: e('iso', 'dmy', 'mdy'),
    timeZone: e('chart', 'system'),
    numerals: e('latin', 'devanagari'),
    dateOrder: e('dmy', 'mdy'),
  }),
  theme: e('system', 'parchment-light', 'parchment-dark', 'hc-light', 'hc-dark'),
  aspects: g({ mode: e('off', 'hover', 'always'), kind: e('graha', 'rasi'), grades: e('full-only', 'all') }),
  sync: g({ selection: bool, houseMapping: e('own-lagna', 'same-sign') }),
  transit: g({ overlay: bool }),
  wheel: g({ orientation: e('aries-top', 'lagna-left'), direction: e('auto', 'anticlockwise', 'clockwise') }),
  av: g({ pointGlyph: e('digit', 'rekha-bindu'), savBands: bool }),
  a11y: g({ chartArrowMode: e('sequential', 'spatial'), reducedMotion: e('system', 'on', 'off') }),
  avastha: g({ kind: e('baladi', 'jagradadi', 'deeptadi') }),
  nakshatra: g({ nameStyle: e('iast', 'simple', 'devanagari', 'short') }),
  table: g({ showKpSubLord: bool }),
  ui: g({
    density: e('comfortable', 'compact'),
    libraryOpen: bool,
    inspectorOpen: bool,
    overviewSlot2: e(...ALL_VARGA_KEYS, 'moon', 'bhavesha'), // 'bhavesha': IC §15.1 (a new value; the default stays D9)
    singleKeyShortcuts: bool,
  }),
  chartAids: g({ lagnaLordUnderline: bool, moonRing: bool, caption: bool }),
  home: g({
    // Same bounds as the IPC place validator (src/main/validate/places.ts `place`).
    place: nullableRecord({
      name: str(1, 300, NOT_BLANK),
      lat: num(-90, 90),
      lon: num(-180, 180),
      // null: not known (a gazetteer place with none; the engine reads it as 0 m, astro-core §4.1 PL-3); the floor is
      // the engine's, −500 m (SCOPE C49).
      elevation: numOrNull(-500, 9000),
      tz: str(1, 64, TZ_ID),
    }),
  }),
})

/** Epoch 1 (C1): the U1 keys added; display-only, so existing settings take the defaults. */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'format.dateOrder' }, { key: 'ui' }, { key: 'chartAids' }, { key: 'home' }] },
}

/**
 * IC §15.2 (ruling I2): the nakṣatra wheel follows the chart style by default. Declared at epoch 1, which has not
 * shipped (schema.ts); a stored 'anticlockwise' is offered the change once, a stored 'clockwise' is not. The source is
 * the printed figure that draws the three chart styles (South Indian clockwise, North and East Indian anticlockwise).
 */
export const DEFAULT_CHANGES: readonly DefaultChange[] = [
  {
    key: 'wheel.direction',
    from: 'anticlockwise',
    to: 'auto',
    epoch: 1,
    rationale:
      'The nakṣatra wheel now turns the way your chart style reads: clockwise beside South Indian charts, anticlockwise beside North and East Indian charts. Your wheel stays anticlockwise until you adopt this.',
    source:
      'display §3 (wheel.direction); P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 1.3.4, Figure 1 "Indian Chart Styles"',
  },
]

export const REMOVED: readonly RemovedKey[] = []

/**
 * The home place to store for a gazetteer place (`display.home.place`): its five stored fields only. The schema's
 * record rejects any other key (`admin1`, `countryCode`, `population`, …), so a whole `Place` would fail validation.
 */
export function toHomePlace(p: Pick<Place, 'name' | 'lat' | 'lon' | 'elevation' | 'tz'>): HomePlace {
  return { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz }
}
