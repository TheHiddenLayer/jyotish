/** Display settings (display §3); never change computed values. Unit file: types/display (W1 owner U8a). */
import type { Place } from './place'
import type { VargaKey } from './vargas'

/** The home place (`display.home.place`): a gazetteer place without the search-only fields. */
export type HomePlace = Pick<Place, 'name' | 'lat' | 'lon' | 'elevation' | 'tz'>

/** display §3 — every `display.*` key. Persisted separately from CalcSettings. */
export interface DisplaySettings {
  schemaVersion: 1
  chartStyle: 'north' | 'south' | 'east'
  south: { variant: 'regular' | 'mirrored'; lagnaMarker: 'corner-slash' | 'full-diagonal' | 'text-only' }
  fixedSign: { showSignLabels: boolean }
  north: { signNumberPosition: 'inner' | 'outer' }
  east: { frame: boolean }
  labels: {
    script: 'en' | 'hi'
    hiJupiter: 'गु' | 'बृ'
    planetStyle: 'abbr' | 'full'
    chartDegrees: 'none' | 'deg' | 'dm' | 'dms'
    order: 'longitude' | 'canonical'
  }
  markers: {
    retrograde: boolean
    combust: boolean
    exaltDebil: boolean
    vargottama: boolean
    ownMt: boolean
    nodesDignity: boolean
    nodesRetro: boolean
  }
  format: {
    longitude: 'sign-dms' | 'jh' | 'absolute-dms' | 'decimal'
    angleRounding: 'truncate' | 'round-sec-keep-sign'
    secondsDecimals: 0 | 1 | 2
    clock: '24h' | '12h'
    pastMidnight: 'next-day-date' | 'extended-24h'
    date: 'iso' | 'dmy' | 'mdy'
    timeZone: 'chart' | 'system'
    numerals: 'latin' | 'devanagari'
    /** How slashed dates typed into date fields are read (`15/03/1980` vs `03/15/1980`); DEFAULT 'dmy' (plan PR §3.10). */
    dateOrder: 'dmy' | 'mdy'
    // display.format.durationYear has no own value: it is read from the dasha settings (DashaTree.yearDays), display §3.
  }
  theme: 'system' | 'parchment-light' | 'parchment-dark' | 'hc-light' | 'hc-dark'
  aspects: { mode: 'off' | 'hover' | 'always'; kind: 'graha' | 'rasi'; grades: 'full-only' | 'all' }
  sync: { selection: boolean; houseMapping: 'own-lagna' | 'same-sign' }
  transit: { overlay: boolean }
  wheel: {
    orientation: 'aries-top' | 'lagna-left'
    /**
     * DEFAULT 'auto' (ruling I2; docs/spec/redesign/IC.md §15.2): follow `chartStyle`, South Indian clockwise, North
     * and East Indian anticlockwise; an explicit direction wins. Read only through `resolveDirection`
     * (renderer instruments/kit/frames.ts).
     */
    direction: 'auto' | 'anticlockwise' | 'clockwise'
  }
  av: { pointGlyph: 'digit' | 'rekha-bindu'; savBands: boolean }
  a11y: { chartArrowMode: 'sequential' | 'spatial'; reducedMotion: 'system' | 'on' | 'off' }
  /** display §2.5: offered; labels are the engine's DeeptadiState names (jaimini-misc §11.3). */
  avastha: { kind: 'baladi' | 'jagradadi' | 'deeptadi' }
  nakshatra: { nameStyle: 'iast' | 'simple' | 'devanagari' | 'short' }
  table: { showKpSubLord: boolean }
  /** Shell state and preferences (plan PR U1, D29). */
  ui: {
    /** DEFAULT 'comfortable'. Density changes visibility only, never a number. */
    density: 'comfortable' | 'compact'
    /** DEFAULT true: the library sidebar is open. */
    libraryOpen: boolean
    /** DEFAULT false: the inspector panel is open. */
    inspectorOpen: boolean
    /**
     * DEFAULT 'D9': the second Overview chart (any varga, or 'moon' = Chandra lagna), or 'bhavesha', the Bhāveśa web
     * (INSTRUMENTS §1.13 A8; docs/spec/redesign/IC.md §15.1). The Overview shows D9 for a value it cannot draw.
     */
    overviewSlot2: VargaKey | 'moon' | 'bhavesha'
    /** DEFAULT true (D29): plain-letter and digit shortcuts; when false only modifier shortcuts work (WCAG 2.1.4). */
    singleKeyShortcuts: boolean
  }
  /** Orientation aids drawn on charts (plan PR U1). */
  chartAids: {
    /** DEFAULT true: underline the Lagna lord. */
    lagnaLordUnderline: boolean
    /** DEFAULT true: ring the Moon (Chandra). */
    moonRing: boolean
    /** DEFAULT true: caption under each chart. */
    caption: boolean
  }
  /** Home place for Home/Today (plan PR §3.4); null = unset (the birth place is used). */
  home: { place: HomePlace | null }
}
