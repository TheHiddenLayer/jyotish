/**
 * The Transit view's gocara table (plan-redesign §3.5; docs/spec/redesign/U5.md §4): a view model only (D24). The
 * classification is the shared `gochara` (src/shared/astro/gochara.ts) and the kakṣyā the shared `kakshyaRow`
 * (src/shared/astro/kakshya.ts), both E13a's single implementations; BAV and SAV are lookups in the natal
 * aṣṭakavarga. Nothing here computes a position or a rule of its own.
 */
import { gochara } from '@shared/astro/gochara'
import { kakshyaRow } from '@shared/astro/kakshya'
import { showsRetro } from '../components/planetFacts'
import type { ChartResult, DisplaySettings, GocharaRow, KakshyaRow, PlanetId, SignIndex, TransitSettings } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { CALC_SETTING_CATALOGUE } from './settingsMeta'

export interface GocharaViewRow extends GocharaRow {
  /** Transit sidereal longitude. */
  lon: number
  nakshatra: number
  pada: number
  kakshya: KakshyaRow
  /** R shown under the display rule (mean nodes only with `markers.nodesRetro`, display §6.1). */
  retro: boolean
  combust: boolean
}

/**
 * Whether the R marker shows for `p` of `chart` (display §6.1): the planet table's own rule (`showsRetro`, one
 * implementation for the table, the gocara table and the nakṣatra wheel).
 */
export function retroShown(chart: ChartResult, p: PlanetId, d: Pick<DisplaySettings, 'markers'>): boolean {
  return showsRetro(chart, p, d)
}

/** The nine rows, graha order: the transit of `transit` read against the natal chart `natal`. */
export function gocharaRows(natal: ChartResult, transit: ChartResult, d: Pick<DisplaySettings, 'markers'>): GocharaViewRow[] {
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) signs[p] = transit.bodies[p].sign
  const g = gochara({ moonSign: natal.bodies.Mo.sign, lagnaSign: natal.lagna.sign }, signs, natal.settings)
  return g.map((row) => {
    const b = transit.bodies[row.body]
    return {
      ...row,
      lon: b.lon,
      nakshatra: b.nakshatra.index,
      pada: b.nakshatra.pada,
      kakshya: kakshyaRow(row.body, b.lon, natal.ashtakavarga),
      retro: retroShown(transit, row.body, d),
      combust: transit.dignity.combustion[row.body]?.combust ?? false,
    }
  })
}

/** One Moon sign an unknown-time birth date holds (`unknownTime.moonSigns`), its span, and the gocara rows under it. */
export interface GocharaAlt {
  sign: SignIndex
  start: number
  end: number
  rows: GocharaRow[]
}

/**
 * The gocara classification under each Moon sign the birth date holds, where the unknown birth time leaves the Moon's
 * sign open (W14, R-K): the shared `gochara` again, the engine's single implementation, with that sign as the natal
 * Moon's and the transit's signs unchanged. Null where the Moon keeps one sign all day (the rows are then certain).
 */
export function gocharaAlts(natal: ChartResult, transit: ChartResult): GocharaAlt[] | null {
  const ms = natal.unknownTime?.moonSigns
  if (!ms || new Set(ms.map((m) => m.value)).size < 2) return null
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) signs[p] = transit.bodies[p].sign
  return ms.map((m) => ({ sign: m.value, start: m.start, end: m.end, rows: gochara({ moonSign: m.value, lagnaSign: natal.lagna.sign }, signs, natal.settings) }))
}

/** A gocara verdict as the table shows it: favourable, obstructed by named grahas (vedha), or not favourable. */
export const verdictKey = (r: Pick<GocharaRow, 'favourable' | 'obstructed' | 'vedhaBy'>): string => (!r.favourable ? 'not' : r.obstructed ? `vedha ${r.vedhaBy.join(' ')}` : 'favourable')

export interface SavCell {
  sign: SignIndex
  sav: number
  /** Transiting grahas in the sign, in the D1's order inside a house (`display.labels.order`). */
  bodies: PlanetId[]
}

/**
 * The natal SAV of each sign (a lookup) with the grahas transiting it, listed in the order the D1 beside it lists a
 * house's transits (U5 cf2 #20; display §6.3 `labels.order`): by degree in the sign, or Sun to Ketu.
 */
export function savStrip(natal: ChartResult, transit: ChartResult | null, order: DisplaySettings['labels']['order'] = 'longitude'): SavCell[] {
  return natal.ashtakavarga.sav.map((sav, s) => {
    const here = transit ? PLANET_IDS.filter((p) => transit.bodies[p].sign === s) : []
    return {
      sign: s as SignIndex,
      sav,
      bodies: transit && order === 'longitude' ? [...here].sort((a, b) => transit.bodies[a].lon - transit.bodies[b].lon || PLANET_IDS.indexOf(a) - PLANET_IDS.indexOf(b)) : here,
    }
  })
}

/**
 * Where a calculation setting is changed, in the Settings view's own words: its group's title, then its label, from the
 * settings catalogue (cohesion review: a hand-typed pointer said `Rāhu and Ketu in gochara`, a setting no screen names;
 * the label reads `Rāhu and Ketu in gocara`, SCOPE ruling 14), joined by "›", the app's one path separator (Yogas'
 * `settingsSentence`, Library, PrepBrief: `Settings › Daśā systems › Generate up to age`): a group title holds commas
 * of its own (`Dignity, aspects, Jaimini`), so a comma join read as a list (U5 f1 item 4). Empty for a key the catalogue
 * does not hold.
 */
export function settingPointer(key: string): string {
  for (const g of CALC_SETTING_CATALOGUE) {
    const item = g.items.find((i) => i.technical.key === key)
    if (item) return `${g.title} › ${item.label}`
  }
  return ''
}

/**
 * The Disputed tag's title on the Rāhu and Ketu rows (transits §5.2, SCOPE ruling 1): the node rule in force, the other
 * reading, and where it is set (`settingPointer` of `transits.gochara.nodes`).
 */
export function nodeRuleTitle(nodes: TransitSettings['gochara']['nodes']): string {
  const where = `Settings › ${settingPointer('transits.gochara.nodes')}.`
  return nodes === 'asSun'
    ? `Disputed: Rāhu and Ketu take the Sun’s favourable houses (3, 6, 10, 11; Phaladīpikā 26.2). The other reading gives them Saturn’s (3, 6, 11), with no verse located. ${where}`
    : `Disputed: Rāhu and Ketu take Saturn’s favourable houses (3, 6, 11), a reading with no verse located. Phaladīpikā 26.2 gives them the Sun’s (3, 6, 10, 11). ${where}`
}
