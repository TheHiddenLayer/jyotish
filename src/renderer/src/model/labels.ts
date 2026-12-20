/**
 * Chart labels and chart facts (display §6, DESIGN.md §4.1 "Tokens", §5 Chart card, §6 a11y).
 *
 * Two layers:
 * - the display-spec body list (`buildChartBodies` …: name, degree, marker kinds, accessible names), used by the
 *   fixture tests and the tables;
 * - the DESIGN chart layer (`chartTokenSet`, `focusFlags`, `relatedToGraha`, `relatedToHouse`, `houseLabel`,
 *   `chartCaption`, `VARGA_IAST`): the ten tokens of one chart (As + nine grahas, all ten always) and what the focus
 *   object lights, dims and hatches.
 *
 * Every astrological value is read from the engine's ChartResult (D24): signs, in-sign and varga degrees, retrogression,
 * combustion, dignity (D1 `dignity.dignity`, vargas `VargaPosition.dignity`), nakṣatra lords and graha / rāśi dṛṣṭi.
 * The only arithmetic here is house counting and the sign-lord table lookup (`SIGN_LORD`).
 */
import { SIGN_LORD } from '@shared/constants'
import { formatLongitude, norm360, splitZodiacal, toNumerals, type Numerals } from '@shared/format'
import type { CalcSettings, ChartResult, DisplaySettings, PlanetId, PointId, SpecialPointCode, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { degMin, degMinSec, spokenDeg } from './format'
import { houseOfSign, signOfHouse } from './geometry'
import { pointAbbr, pointEnglish, pointName, signAbbr, signEnglish, signName } from './names'

export type MarkerKind = 'retro' | 'combust' | 'exalt' | 'debil' | 'vargottama' | 'own' | 'mt'

export type BodyGroup = 'lagna' | 'graha' | 'specialLagna' | 'arudha' | 'upagraha' | 'transit'

export interface ChartBody {
  /** Unique key within one chart (e.g. "Su", "AL", "t:Sa"). */
  key: string
  group: BodyGroup
  /** Graha/lagna id when the body is one (used for selection and aspects). */
  point: PointId | null
  /** Sign 1..12 in this chart. */
  sign: number
  /** Within-cell sort key (display §6.3). */
  sortKey: number
  /** Name part of the label (abbreviation in the active script, "t" prefix for transits). */
  name: string
  /** Degree part, including the leading space, or ''. */
  deg: string
  markers: MarkerKind[]
  /** Spoken name, every marker spelled out (display §6.1, §12). */
  accessibleName: string
}

export interface OptionalGroups {
  specialLagnas: boolean
  arudhas: boolean
  upagrahas: boolean
}

export const NO_OPTIONAL_GROUPS: OptionalGroups = { specialLagnas: false, arudhas: false, upagrahas: false }

const CANONICAL: readonly PointId[] = ['As', ...PLANET_IDS]
const GROUP_ORDER: readonly BodyGroup[] = ['lagna', 'graha', 'specialLagna', 'arudha', 'upagraha', 'transit']

const MARKER_WORD: Record<MarkerKind, string> = {
  retro: 'retrograde',
  combust: 'combust',
  exalt: 'exalted',
  debil: 'debilitated',
  vargottama: 'vargottama',
  own: 'own sign',
  mt: 'moolatrikona',
}

/** Text of a text marker (display §6.1); vector markers return null. */
export function markerText(m: MarkerKind, script: 'en' | 'hi'): string | null {
  switch (m) {
    case 'retro':
      return script === 'hi' ? 'व' : 'R'
    case 'combust':
      return script === 'hi' ? 'अ' : 'C'
    case 'own':
      return 'o'
    case 'mt':
      return 'mt'
    default:
      return null
  }
}

export function isVectorMarker(m: MarkerKind): boolean {
  return m === 'exalt' || m === 'debil' || m === 'vargottama'
}

export function markerWord(m: MarkerKind): string {
  return MARKER_WORD[m]
}

/** Degree text for chart cells (display §6.1 `deg`), sign omitted, numerals per settings. */
export function chartDegreeText(lon: number, d: DisplaySettings): string {
  const style = d.labels.chartDegrees
  if (style === 'none') return ''
  const s = style === 'deg' ? 'sign-deg' : style === 'dm' ? 'sign-dm' : 'sign-dms'
  return ` ${formatLongitude(lon, { style: s, omitSign: true, numerals: d.format.numerals, rounding: d.format.angleRounding })}`
}

function isNode(p: PointId): boolean {
  return p === 'Ra' || p === 'Ke'
}

/** Markers for a graha/lagna in chart `varga` (display §6.1 rules). */
export function markersFor(chart: ChartResult, p: PointId, varga: VargaKey, d: DisplaySettings): MarkerKind[] {
  const out: MarkerKind[] = []
  const showVargottama = d.markers.vargottama && (varga === 'D1' || varga === 'D9')
  const vg = chart.vargas.vargottama.D9?.[p] === true
  if (p === 'As') {
    if (showVargottama && vg) out.push('vargottama')
    return out
  }
  const b = chart.bodies[p]
  const nodeType = chart.settings.core.nodes.type
  // Retrograde: hidden for mean nodes unless nodesRetro (they are always retrograde, display §6.1).
  if (d.markers.retrograde && b.retrograde && (!isNode(p) || nodeType === 'true' || d.markers.nodesRetro)) out.push('retro')
  // Combustion and dignity are D1 facts in the engine result; varga dignity is not computed, so not shown there.
  const isRasi = varga === 'D1'
  if (isRasi && d.markers.combust && chart.dignity.combustion[p]?.combust) out.push('combust')
  const dig = chart.dignity.dignity[p]
  const dignityAllowed = !isNode(p) || d.markers.nodesDignity
  if (isRasi && dignityAllowed && d.markers.exaltDebil) {
    if (dig === 'exalted') out.push('exalt')
    if (dig === 'debilitated') out.push('debil')
  }
  if (showVargottama && vg) out.push('vargottama')
  if (isRasi && dignityAllowed && d.markers.ownMt) {
    if (dig === 'own') out.push('own')
    if (dig === 'moolatrikona') out.push('mt')
  }
  return out
}

function accessible(nameWords: string, lon: number | null, sign: number, markers: MarkerKind[], numerals: 'latin' | 'devanagari', extra = ''): string {
  const pos = lon === null ? signEnglish(sign - 1) : `${formatLongitude(lon, { style: 'sign-dm', omitSign: true, numerals })} ${signEnglish(sign - 1)}`
  const parts = [`${extra}${nameWords}`, pos, ...markers.map(markerWord)]
  return parts.join(', ')
}

function signFromVarga(chart: ChartResult, varga: VargaKey, code: PointId | SpecialPointCode): number | null {
  const pos = chart.vargas.charts[varga]?.positions[code]
  return pos ? pos.sign + 1 : null
}

/** Lagna sign 1..12 of a varga chart (engine value), or null if the varga was not computed. */
export function vargaLagnaSign(chart: ChartResult, varga: VargaKey): number | null {
  if (varga === 'D1') return chart.lagna.sign + 1
  const c = chart.vargas.charts[varga]
  return c ? c.lagnaSign + 1 : null
}

/** Sign 1..12 of a graha or lagna in a varga (engine value). */
export function pointSign(chart: ChartResult, varga: VargaKey, p: PointId): number | null {
  if (varga === 'D1') return p === 'As' ? chart.lagna.sign + 1 : chart.bodies[p].sign + 1
  return signFromVarga(chart, varga, p)
}

function pointLon(chart: ChartResult, p: PointId): number {
  return p === 'As' ? chart.lagna.lon : chart.bodies[p].lon
}

const SPECIAL_LAGNAS: readonly { code: SpecialPointCode; get: (c: ChartResult) => number | null }[] = [
  { code: 'HL', get: (c) => c.specialLagnas.hora },
  { code: 'GL', get: (c) => c.specialLagnas.ghati },
  { code: 'BL', get: (c) => c.specialLagnas.bhava },
]

const UPAGRAHAS: readonly { code: SpecialPointCode; name: string; get: (c: ChartResult) => number | null }[] = [
  // names as display §2.4 spells them (IAST; the codes are this app's convention)
  { code: 'Md', name: 'Māndi', get: (c) => c.upagrahas.mandi?.lon ?? null },
  { code: 'Gk', name: 'Gulika', get: (c) => c.upagrahas.gulika?.lon ?? null },
  { code: 'Dh', name: 'Dhūma', get: (c) => c.upagrahas.dhuma },
  { code: 'Vy', name: 'Vyatīpāta', get: (c) => c.upagrahas.vyatipata },
  { code: 'Pv', name: 'Pariveṣa', get: (c) => c.upagrahas.parivesha },
  { code: 'IC', name: 'Indracāpa', get: (c) => c.upagrahas.indrachapa },
  { code: 'UK', name: 'Upaketu', get: (c) => c.upagrahas.upaketu },
]

// title case as display §2 (and the Lagna itself) writes them: Horā Lagna, Ārūḍha Lagna, Candra Lagna (Cohesion #23)
const SPECIAL_LAGNA_NAMES: Record<string, string> = { HL: 'Horā Lagna', GL: 'Ghaṭī Lagna', BL: 'Bhāva Lagna' }

/**
 * Chart code of the pada of house 1..12 (display §2.5): AL for A1, UL for the pada the engine reports as the Upapada
 * (`arudhas.ulHouse`: A12, or A2 under `jaimini.arudha.upapadaHouse = byLagnaParity` with an even lagna), else A<n>.
 */
export function arudhaCode(house: number, ulHouse: number): string {
  if (house === 1) return 'AL'
  if (house === ulHouse) return 'UL'
  return `A${house}`
}

/**
 * Row label of the pada of house 1..12 in the Jaimini pada table (display §2.5): `A<n>`, with the chart code in
 * parentheses for the two named padas, so the table marks the same padas the chart draws as AL and UL: `A1 (AL)`, the
 * Upapada `A12 (UL)` (or `A2 (UL)` under `byLagnaParity` with an even lagna), every other pada plain `A<n>`.
 */
export function arudhaRowLabel(house: number, ulHouse: number): string {
  const code = arudhaCode(house, ulHouse)
  return code === `A${house}` ? code : `A${house} (${code})`
}

/** Spoken name of a pada label (display §12): the two named padas say what they are, every pada says its house. */
function arudhaSpokenName(house: number, code: string): string {
  if (code === 'AL') return `Ārūḍha Lagna, ārūḍha of house ${house} (AL)`
  if (code === 'UL') return `Upapada, ārūḍha of house ${house} (UL)`
  return `Ārūḍha of house ${house} (${code})`
}

/**
 * Bodies of one chart in display order (display §6.2, §6.3): As, the nine grahas, then the optional groups.
 * The engine longitude orders D1; in vargas the engine's `vargaDeg` (fallback: D1 longitude). Ties: canonical order.
 */
export function buildChartBodies(chart: ChartResult, varga: VargaKey, d: DisplaySettings, groups: OptionalGroups = NO_OPTIONAL_GROUPS): ChartBody[] {
  const out: ChartBody[] = []
  const isRasi = varga === 'D1'
  for (const p of CANONICAL) {
    const sign = pointSign(chart, varga, p)
    if (sign === null) continue
    const lon = pointLon(chart, p)
    const vargaDeg = isRasi ? undefined : chart.vargas.charts[varga]?.positions[p]?.vargaDeg
    const markers = markersFor(chart, p, varga, d)
    out.push({
      key: p,
      group: p === 'As' ? 'lagna' : 'graha',
      point: p,
      sign,
      sortKey: isRasi ? lon : (vargaDeg ?? lon),
      name: pointAbbr(p, d),
      deg: isRasi ? chartDegreeText(lon, d) : '',
      markers,
      accessibleName: accessible(pointEnglish(p), isRasi ? lon : null, sign, markers, d.format.numerals),
    })
  }
  if (groups.specialLagnas) {
    for (const sl of SPECIAL_LAGNAS) {
      const lon = sl.get(chart)
      // Sign from the engine's varga mapping (vargas §1.4 maps special points too); never floor(lon/30) here.
      const sign = signFromVarga(chart, varga, sl.code)
      if (sign === null || lon === null) continue
      out.push({
        key: sl.code, group: 'specialLagna', point: null, sign, sortKey: 0, name: sl.code, deg: '', markers: [],
        accessibleName: accessible(SPECIAL_LAGNA_NAMES[sl.code] ?? sl.code, null, sign, [], d.format.numerals),
      })
    }
  }
  if (groups.arudhas && isRasi) {
    for (const pada of chart.arudhas.padas) {
      if (pada.house < 1 || pada.house > 12) continue
      const code = arudhaCode(pada.house, chart.arudhas.ulHouse)
      out.push({
        key: code, group: 'arudha', point: null, sign: pada.sign + 1, sortKey: pada.house, name: code, deg: '', markers: [],
        accessibleName: accessible(arudhaSpokenName(pada.house, code), null, pada.sign + 1, [], d.format.numerals),
      })
    }
  }
  if (groups.upagrahas) {
    for (const u of UPAGRAHAS) {
      const lon = u.get(chart)
      const sign = signFromVarga(chart, varga, u.code)
      if (sign === null || lon === null) continue
      out.push({
        key: u.code, group: 'upagraha', point: null, sign, sortKey: 0, name: u.code, deg: '', markers: [],
        accessibleName: accessible(u.name, null, sign, [], d.format.numerals),
      })
    }
  }
  return out
}

/**
 * Transit bodies from a second ChartResult (display §9.4): prefixed "t", D1 signs, no dignity markers. R and C are the
 * transit chart's own flags under the natal tokens' display rules (`markersFor`): its `bodies.<P>.retrograde` and its
 * `dignity.combustion` (the gocara table's C, issue U2-w2r-1: a combust transit Moon was drawn without its C).
 */
export function buildTransitBodies(transit: ChartResult, d: DisplaySettings): ChartBody[] {
  return PLANET_IDS.map((p) => {
    const b = transit.bodies[p]
    const markers: MarkerKind[] = []
    if (d.markers.retrograde && b.retrograde && (!isNode(p) || transit.settings.core.nodes.type === 'true' || d.markers.nodesRetro)) markers.push('retro')
    if (transitCombust(transit, p, d)) markers.push('combust')
    return {
      key: `t:${p}`,
      group: 'transit' as const,
      point: p,
      sign: b.sign + 1,
      sortKey: b.lon,
      name: `t${pointAbbr(p, d)}`,
      deg: chartDegreeText(b.lon, d),
      markers,
      accessibleName: accessible(pointEnglish(p), b.lon, b.sign + 1, markers, d.format.numerals, 'transit '),
    }
  })
}

/** C on a transit token: the transit chart's own combustion (an engine fact), shown under `markers.combust`. */
function transitCombust(transit: ChartResult, p: PlanetId, d: DisplaySettings): boolean {
  return d.markers.combust && transit.dignity.combustion[p]?.combust === true
}

function canonicalIndex(b: ChartBody): number {
  const i = b.point ? CANONICAL.indexOf(b.point) : -1
  return i < 0 ? 100 : i
}

/** Order the bodies of ONE cell (display §6.3). */
export function orderCellBodies(bodies: readonly ChartBody[], order: 'longitude' | 'canonical'): ChartBody[] {
  return [...bodies].sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(a.group)
    const gb = GROUP_ORDER.indexOf(b.group)
    if (ga !== gb) return ga - gb
    if (a.group === 'graha' || a.group === 'transit') {
      if (order === 'longitude' && a.sortKey !== b.sortKey) return a.sortKey - b.sortKey
      return canonicalIndex(a) - canonicalIndex(b)
    }
    if (a.group === 'arudha') return a.sortKey - b.sortKey
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  })
}

/** Group bodies by sign 1..12, each cell ordered (display §6.3). */
export function bodiesBySign(bodies: readonly ChartBody[], order: 'longitude' | 'canonical'): Map<number, ChartBody[]> {
  const m = new Map<number, ChartBody[]>()
  for (let s = 1; s <= 12; s++) m.set(s, [])
  for (const b of bodies) m.get(b.sign)?.push(b)
  for (const [s, list] of m) m.set(s, orderCellBodies(list, order))
  return m
}

/** Plain label string (name + degree + text markers), used as the layout key and in the hidden data table. */
export function labelPlainText(b: ChartBody, script: 'en' | 'hi'): string {
  const marks = b.markers.map((m) => markerText(m, script)).filter((x): x is string => x !== null)
  return `${b.name}${b.deg}${marks.length ? ` ${marks.join('')}` : ''}`
}

export function isPlanetId(p: PointId | null): p is PlanetId {
  return p !== null && p !== 'As'
}

// ===================================================================================================
// DESIGN chart layer (DESIGN.md §4.1 Tokens, §5 Chart card, §6 a11y)
// ===================================================================================================

/**
 * IAST and Devanagari name of a varga, and its Parāśara scheme note (DESIGN §5 Vargas; anusvāra always ṃ). The note is
 * the one wording of the rule wherever a chart is headed: the ChartView heading, the Overview slot, the Vargas tile
 * (DESIGN 08: `cara · sthira · dvi`, IAST c for च; D1 `whole sign`, `RASI_CHART_NOTE`); test/ui/labels pins it equal to vargaNames'
 * Parāśara captions.
 */
export interface VargaName {
  iast: string
  deva: string
  /** Scheme note of the Parāśara mapping, shown on the right of a header (`cara · sthira · dvi`). */
  note: string
}

/**
 * The Rāśi chart's note: the house rule of the D1 (astro-core §5.2 `houses.rasiChart`), in the reference renders'
 * words (DESIGN slot 1: `whole sign`). One wording wherever a D1 is headed: the Overview card, the Jaimini card and the
 * Vargas tile (issue U2-w2r-3: the bare `sign` read as a leaked key).
 */
export const RASI_CHART_NOTE: Readonly<Record<CalcSettings['core']['houses']['rasiChart'], string>> = { wholeSign: 'whole sign' }

/** The D1 note of a chart: its own `houses.rasiChart`. */
export function rasiChartNote(chart: Pick<ChartResult, 'settings'>): string {
  return RASI_CHART_NOTE[chart.settings.core.houses.rasiChart]
}

export const VARGA_IAST: Readonly<Record<VargaKey, VargaName>> = {
  D1: { iast: 'Rāśi', deva: 'राशि', note: RASI_CHART_NOTE.wholeSign },
  D2: { iast: 'Horā', deva: 'होरा', note: 'Su/Mo halves' },
  D3: { iast: 'Drekkāṇa', deva: 'द्रेक्काण', note: '1·5·9' },
  D4: { iast: 'Caturthāṃśa', deva: 'चतुर्थांश', note: 'kendras' },
  D5: { iast: 'Pañcāṃśa', deva: 'पञ्चांश', note: '' },
  D6: { iast: 'Ṣaṣṭhāṃśa', deva: 'षष्ठांश', note: '' },
  D7: { iast: 'Saptāṃśa', deva: 'सप्तांश', note: 'odd self · even 7th' },
  D8: { iast: 'Aṣṭāṃśa', deva: 'अष्टांश', note: '' },
  D9: { iast: 'Navāṃśa', deva: 'नवांश', note: 'cara · sthira · dvi' },
  D10: { iast: 'Daśāṃśa', deva: 'दशांश', note: 'odd self · even 9th' },
  D11: { iast: 'Rudrāṃśa', deva: 'रुद्रांश', note: '' },
  D12: { iast: 'Dvādaśāṃśa', deva: 'द्वादशांश', note: 'from sign' },
  D16: { iast: 'Ṣoḍaśāṃśa', deva: 'षोडशांश', note: 'Ar · Le · Sg' },
  D20: { iast: 'Viṃśāṃśa', deva: 'विंशांश', note: 'Ar · Sg · Le' },
  D24: { iast: 'Caturviṃśāṃśa', deva: 'चतुर्विंशांश', note: 'Le · Cn' },
  D27: { iast: 'Bhāṃśa', deva: 'भांश', note: 'Ar · Cn · Li · Cp' },
  D30: { iast: 'Triṃśāṃśa', deva: 'त्रिंशांश', note: 'unequal' },
  D40: { iast: 'Khavedāṃśa', deva: 'खवेदांश', note: 'Ar · Li' },
  D45: { iast: 'Akṣavedāṃśa', deva: 'अक्षवेदांश', note: 'Ar · Le · Sg' },
  D60: { iast: 'Ṣaṣṭyaṃśa', deva: 'षष्ट्यंश', note: 'from sign' },
  D81: { iast: 'Nava-navāṃśa', deva: 'नवनवांश', note: '' },
  D108: { iast: 'Aṣṭottarāṃśa', deva: 'अष्टोत्तरांश', note: '' },
  D144: { iast: 'Dvādaśa-dvādaśāṃśa', deva: 'द्वादशद्वादशांश', note: '' },
  D150: { iast: 'Nāḍyaṃśa', deva: 'नाड्यंश', note: '' },
}

/** The Moon chart's name (DESIGN slot 2: `Mo Candra Lagna चन्द्र लग्न`, method `from Moon`; title case as display §2's Horā Lagna). */
export const CANDRA_NAME: VargaName = { iast: 'Candra Lagna', deva: 'चन्द्र लग्न', note: 'from Moon' }

/**
 * The key a chart's card heading and its South / East centre write before the chart's name (DESIGN §5 Chart card r1):
 * a varga's code (`D1`, `D9`), Latin in every script as the varga pickers write it, or for the Candra lagna chart the
 * Moon's graha code in the label script (`Mo`, `चं`), as the chart's own Moon token, its legend and the Grahas table
 * write it (issue cohesion-terms: the Devanagari card read `Mo Candra lagna` over a चं token).
 */
export function chartKey(varga: VargaKey, from: ChartFrom, d: Pick<DisplaySettings, 'labels'>): string {
  return from === 'moon' ? pointAbbr('Mo', d) : varga
}

/**
 * Display name of a varga method id (VargaChart.method): the same words as vargaNames' `METHOD_NAMES` (test/ui/labels
 * pins the two tables equal), and "Other method" for an id neither knows, never the engine's id. The table is a copy
 * because vargaNames imports `VARGA_IAST` from here at module evaluation: importing it back would be a cycle.
 */
const METHOD_IAST: Readonly<Record<string, string>> = {
  parashara: 'Parāśara',
  parivritti: 'Parivṛtti',
  pvrEvenReverse: 'Narasimha Rao even-reverse',
  kashinatha: 'Kāśīnātha',
  suprajarama: 'Suprajarama',
  jagannatha: 'Jagannātha',
  somanatha: 'Somanātha',
  fromAries: 'From Aries',
  pvr: 'Narasimha Rao',
  navaNavamsa: 'Nava-navāṃśa',
  d9ThenD12: 'D12 of D9',
  d12ThenD9: 'D9 of D12',
  d12ThenD12: 'D12 of D12',
  ownSignForward: 'From the sign',
}

export function methodName(method: string): string {
  return METHOD_IAST[method] ?? 'Other method'
}

/** The method ids `methodName` knows (the equality test with vargaNames walks them). */
export const METHOD_IDS: readonly string[] = Object.keys(METHOD_IAST)

/** Which lagna a chart counts houses from: the chart's own (D1 or the varga's) or the Moon's sign (Candra lagna). */
export type ChartFrom = 'lagna' | 'moon'

/** A method's name and its short scheme note, as the Vargas view words them (vargaNames `methodInfo`). */
export type MethodWords = (varga: VargaKey, method: string) => { name: string; caption: string }

/**
 * The header note of a chart (DESIGN §5 Chart card r1 right). `pre` is the method prefix a heading too narrow for the
 * whole note drops (`Parāśara · `); `text` the rest; `full` both, for `title`. One wording per rule wherever the chart
 * is headed (issue U2-qa2-6): D1 its `houses.rasiChart` (`whole sign`, `rasiChartNote`) and the Parāśara notes from `VARGA_IAST` (equal to the Vargas tiles'
 * captions); another method in the Vargas view's own words when the caller passes them (`words`: vargaNames
 * `methodInfo`, which this module cannot import, since vargaNames reads `VARGA_IAST` from here), else its name.
 */
export function chartNote(chart: ChartResult, varga: VargaKey, from: ChartFrom, words?: MethodWords): { pre: string; text: string; full: string } {
  if (from === 'moon') return { pre: '', text: CANDRA_NAME.note, full: CANDRA_NAME.note }
  if (varga === 'D1') {
    const n = rasiChartNote(chart)
    return { pre: '', text: n, full: n }
  }
  const method = chart.vargas.charts[varga]?.method ?? ''
  const note = VARGA_IAST[varga].note
  if (method === 'parashara' && note) return { pre: `${methodName(method)} · `, text: note, full: `${methodName(method)} · ${note}` }
  const w = words?.(varga, method)
  if (w && w.caption && w.caption !== w.name) return { pre: `${w.name} · `, text: w.caption, full: `${w.name} · ${w.caption}` }
  const m = w?.name ?? methodName(method)
  return { pre: '', text: m, full: m }
}

/** One drawn token of a chart (DESIGN §4.1): flags that do not depend on the focus object. */
export interface ChartToken {
  /** 'As', a graha id, a secondary code ('AL', 'HL', 'Md' …) or 't:Su' for a transit. */
  id: string
  point: PointId | null
  kind: 'natal' | 'transit' | 'secondary'
  /** Abbreviation in the active script (transits prefixed "t", display §9.4). */
  abbr: string
  /** Sign 1..12 in this chart. */
  sign: number
  /** In-sign degree in this chart (D1: degInSign; vargas: the engine's vargaDeg), or null when there is none. */
  deg: number | null
  retro: boolean
  /** Combustion is a D1 fact: D1 and Candra charts only; a transit token's is the transit chart's own. */
  combust: boolean
  /** Dignity arrow: D1 from `dignity.dignity`; vargas from `VargaPosition.dignity` (none while that is null). */
  arrow: 'up' | 'down' | null
  as: boolean
  /** Lagna lord of this chart (its house-1 sign's lord). */
  ll: boolean
  /** Spoken name with markers and degrees (never °′″). */
  spoken: string
  /** Visible name (IAST: `Sūrya`, `Lagna`, `Horā Lagna`, `Ārūḍha of house 3`), for the chip popover and tables. */
  name: string
  /**
   * Unknown birth time (unknown-time UT-7): the engine lists this token's sign in this chart as indeterminate
   * (`lagna` for As in D1, `bodies.<P>.sign` / `vargas.D1.<P>` in D1 and Candra, in a varga the sign-only
   * `vargas.<K>.<P>.sign` where the engine sign-keys P (the Lagna in every varga), else `vargas.<K>.<P>`:
   * `indeterminateOf`). Drawn grey with a
   * dotted underline and spoken "sign varies with birth time". False on a known-time chart.
   */
  varies: boolean
  /**
   * The dignity arrow is open (D1 and the Candra chart only; a varga's arrow is its sign's, open with `varies`): with an
   * open sign, or on a held sign an up arrow by the engine's exaltation key `dignity.<P>.exalted` (SCOPE C98, C127;
   * IR-BT §6.3), a down arrow never there (debilitation is the whole sign, open only with it).
   */
  arrowVaries: boolean
  /**
   * The third arrow case (SCOPE C127, as the Matrix and the strata draw it): no arrow at the working moment, while the
   * engine says the graha is exalted for part of the birth day (`dignity.<P>.exalted`, its sign held). `arrow` is then
   * the exaltation's, `up`, drawn open (`arrowVaries`) and said in `EXALT_OPEN_WORDS`, never as `exalted`.
   */
  exaltOpen: boolean
  /** The retrograde mark is open (`bodies.<P>.motion`: a station inside the window). */
  retroVaries: boolean
  /**
   * The combustion mark is open: a drawn C whose combustion the engine leaves open (`Indeterminate.combust`; ruling W8:
   * a fact that varies over the birth day is marked wherever it is stated, as the Grahas table's State C is).
   */
  combustVaries: boolean
  /**
   * Unknown birth time (W8, W14): whether the token's degree, written at each unit (the drawing's `labels.chartDegrees`
   * ladder; "Show as table" and the chip's list write `dm`), can read otherwise at another birth time on the date
   * (`degreeVaries`). All false on a known-time chart and for a token without a degree (a secondary point, a transit).
   */
  degVaries: DegreeVaries
}

/** A degree's units as the charts write it: `2°`, `2°14′`, `2°14′05″` (truncated, `degreeText`). */
export type DegreeUnit = 'deg' | 'dm' | 'dms'

/** Per unit, whether a token's degree text can change over the birth day (`ChartToken.degVaries`). */
export type DegreeVaries = Readonly<Record<DegreeUnit, boolean>>

const DEG_FIXED: DegreeVaries = { deg: false, dm: false, dms: false }
const DEG_OPEN: DegreeVaries = { deg: true, dm: true, dms: true }

/** A longitude as a chart writes it at a unit, keyed by its sign's index (`11 2°14′`): one key in every script. */
function degreeKey(lon: number, unit: DegreeUnit): string {
  const x = ((lon % 360) + 360) % 360
  const sign = Math.floor(x / 30)
  return `${sign} ${degreeText(x - sign * 30, unit, 'latin')}`
}

/**
 * Whether a D1 position's degree text, at each unit, can read otherwise at another birth time on the date (W14: a fact
 * is marked only where its shown text can change over the birth day). The engine gives the range of the graha's
 * longitude over the day (`unknownTime.arcs`, UT-8: `lo` ≤ λ ≤ `hi` over the window, stations included; `hi` past 360
 * where the range crosses 0° Aries); its two ends are written at the unit and compared (presentation only, D24, as the
 * palette's `positionVaries` does). Truncation keeps the order, so two ends that read alike hold every longitude between
 * them to the same text. On Chennai 16 Mar 1980 Saturn reads 29° all day (29°51′ to 29°56′), so it is plain at `deg` and
 * open at `dm`; the Sun (1°45′ to 2°44′), Mars (4°59′ to 5°16′) and Venus (16°25′ to 17°30′) are open at both.
 * Open at every unit where the engine gives no range (nothing then says the text holds).
 *
 * A varga's degree (`vargaDeg`) has no range from the engine (U2.md §5 deviation 23): it is open at every unit on an
 * unknown-time chart until the engine gives one. It moves N times as fast as the D1 degree, and on the e2e dates (3, 15
 * and 16 Mar 1980, Chennai) every varga degree on a fixed varga sign changes its `dm` text over the day.
 */
function degreeVaries(chart: ChartResult, vk: VargaKey, p: PointId, signOpen: boolean): DegreeVaries {
  if (!chart.unknownTime) return DEG_FIXED
  if (signOpen || p === 'As' || vk !== 'D1') return DEG_OPEN
  const arc = chart.unknownTime.arcs[p]
  if (!arc) return DEG_OPEN
  return { deg: degreeKey(arc.lo, 'deg') !== degreeKey(arc.hi, 'deg'), dm: degreeKey(arc.lo, 'dm') !== degreeKey(arc.hi, 'dm'), dms: degreeKey(arc.lo, 'dms') !== degreeKey(arc.hi, 'dms') }
}

export interface ChartTokenSet {
  varga: VargaKey
  from: ChartFrom
  /** Sign 1..12 of house 1 (the varga lagna, or the Moon's sign for Candra lagna). */
  lagnaSign: number
  lagnaLord: PlanetId
  /** The chart's own Ascendant sign and degree (the caption's `Lagna Cn 19°24′`). */
  ascSign: number
  ascDeg: number | null
  moonSign: number
  /**
   * Unknown birth time: the sign of house 1 is indeterminate (`lagna` in D1, the sign-only `vargas.<K>.As.sign` in a
   * varga, `vargas.<K>.As` on an engine without sign-only keys, `bodies.Mo.sign` for Candra lagna), so the house
   * numbering, the lagna mark and the lagna lord are the working chart's.
   */
  lagnaVaries: boolean
  /** Natal tokens (As + nine grahas, then the optional secondary points), each cell's order kept by `sortInCell`. */
  tokens: ChartToken[]
  transit: ChartToken[]
  /**
   * The order a cell lists its transit band in: the setting's (`display.labels.order`) under any birth time. The band's
   * places are the transit instant's, a time the user gave, so the reason for graha order (`inGrahaOrder`) does not
   * reach them, and the Transit view's SAV strip (`savStrip`) lists the same transits in the same order (U2 §2).
   */
  transitOrder: 'longitude' | 'canonical'
}

/** What the spoken text says of a fact the birth time decides (U8 uses the same words). */
export const VARIES = 'varies with birth time'

/**
 * The language tag of a chart run (DESIGN I8: no Devanagari outside `sa-Deva`): `sa-Deva` for a run that holds a
 * Devanagari letter, sign or digit (an abbreviation `गु`, a marker `व`, a numeral `४`), else none, so the run keeps the
 * document's own language. Per run, not per group: a Latin chip `+3` under the Devanagari script is not Sanskrit.
 */
export function devaLang(text: string): 'sa-Deva' | undefined {
  return /[ऀ-ॿ]/.test(text) ? 'sa-Deva' : undefined
}

/**
 * The indeterminate-fact lookups of one chart (unknown-time UT-7.2 keys). Every answer is false on a known-time chart,
 * where `chart.indeterminate` is absent.
 */
export interface Indeterminate {
  /** The sign of point `p` (As, a graha, or a secondary code) in chart `vk`. */
  sign: (vk: VargaKey, p: string) => boolean
  /** The D1 dignity label of graha `p` (`vargas.D1.<P>.dignity`, or its sign): which strong dignity it states. */
  d1Dignity: (p: PlanetId) => boolean
  /**
   * Whether graha `p` is exalted for part of the birth day and not for the rest (`dignity.<P>.exalted`, IR-BT §6.3;
   * SCOPE C98, C127): the D1 exaltation arrow's own key. `vargas.D1.<P>.dignity` also moves between two labels short of
   * exaltation (Chennai 16 Sep 1987: Mercury in Virgo, mūlatrikoṇa then its own sign, never exalted).
   */
  exalted: (p: PlanetId) => boolean
  /** Retrograde / stationary of graha `p`. */
  motion: (p: PlanetId) => boolean
  /**
   * The combustion of graha `p` (its C): the engine's per-graha key `dignity.combustion.<P>` (unknown-time UT-7.2 test
   * (c): P's `combust` differs between two of P's combustion points, the samples, a conjunction or greatest elongation
   * inside a step and P's stations read with both orbs; or the kalāṃśa measure),
   * as the Grahas table's State C reads it (planetFacts `stateTagVaryKeys`), so the chart and the table mark the same
   * drawn C. The orb alone keeps its own key (`dignity.combustion.<P>.orb`). It replaced the coarse `dignity` record
   * (U2.md §5 deviation 7, retired at the Wave 2A close, ruling W8), which another graha's sign or dignity raised: on
   * Chennai 3 Mar 1980 Mercury, combust all day (6.62° → 4.84° from the Sun against its 12° orb), was drawn open; on 16
   * Mar the Moon, combust at the working noon and not at the day's start, is open by its own key. The chart reads it
   * only for a C it draws (`chartTokenSet`), as it reads the motion key only for a drawn R.
   */
  combust: (p: PlanetId) => boolean
}

export function indeterminateOf(chart: ChartResult): Indeterminate {
  const k = new Set(chart.indeterminate ?? [])
  if (!k.size) return { sign: () => false, d1Dignity: () => false, exalted: () => false, motion: () => false, combust: () => false }
  // A varga chart states the point's sign, not its part: the engine's sign-only key `vargas.<K>.<P>.sign` (unknown-time
  // UT-7.2) where the engine sign-keys that point, as vargaView `signVaries` reads it, so the chart, the horā tile and
  // the Matrix agree (on Chennai 15 Mar 1980 Saturn keeps Cancer, the Moon's horā, all day while its D2 part changes).
  // The engine lists that key for the Lagna and the Lagna-borne points (special lagnas, Gulika, Māndi) in every varga
  // but D1 all day, beside their part key (UT-7.2 always-flagged row, since the Wave 2A close), so the Lagna's varga
  // sign is open by its own key. A point the engine lists no sign-only key for in any varga keeps the sign-and-part key
  // `vargas.<K>.<P>`, open whenever its sign is (never a missed "varies"): an engine that predates UT-7.2 lists none at
  // all. Measured on the current engine (300 unknown-time births, 1950–2029, Chennai, London, New York): every varga
  // but D1 lists `vargas.<K>.As.sign`, no point with a part key lacks a sign-only key, and this per-point reading agrees
  // with reading the sign-only family for every point (vargaView's `signKeyed`) on every point of every varga.
  const signKeyed = new Set<string>()
  for (const x of k) {
    const p = /^vargas\.D\d+\.([A-Za-z0-9]+)\.sign$/.exec(x)?.[1]
    if (p !== undefined) signKeyed.add(p)
  }
  return {
    sign: (vk, p) => {
      if (vk === 'D1') {
        if (p === 'As') return k.has('lagna') || k.has('vargas.D1.As')
        if (/^(AL|UL|A\d+)$/.test(p)) return k.has('arudhas')
        return k.has(`bodies.${p}.sign`) || k.has(`vargas.D1.${p}`)
      }
      return k.has(`vargas.${vk}.${p}${signKeyed.has(p) ? '.sign' : ''}`)
    },
    d1Dignity: (p) => k.has(`vargas.D1.${p}.dignity`) || k.has(`bodies.${p}.sign`),
    exalted: (p) => k.has(`dignity.${p}.exalted`),
    motion: (p) => k.has(`bodies.${p}.motion`),
    combust: (p) => k.has(`dignity.combustion.${p}`),
  }
}

interface Placed {
  sign: number
  deg: number | null
}

function placeOf(chart: ChartResult, varga: VargaKey, p: PointId): Placed | null {
  if (varga === 'D1') {
    const b = p === 'As' ? chart.lagna : chart.bodies[p]
    return { sign: b.sign + 1, deg: b.degInSign }
  }
  const pos = chart.vargas.charts[varga]?.positions[p]
  if (!pos) return null
  return { sign: pos.sign + 1, deg: typeof pos.vargaDeg === 'number' ? pos.vargaDeg : null }
}

function isRetroShown(chart: ChartResult, p: PlanetId, d: DisplaySettings): boolean {
  const b = chart.bodies[p]
  return d.markers.retrograde && b.retrograde && (!isNode(p) || chart.settings.core.nodes.type === 'true' || d.markers.nodesRetro)
}

/** Whether the charts draw graha `p`'s exalted / debilitated arrow at all (the markers' settings). */
function arrowShown(p: PlanetId, d: DisplaySettings): boolean {
  return d.markers.exaltDebil && (!isNode(p) || d.markers.nodesDignity)
}

function arrowOf(chart: ChartResult, varga: VargaKey, p: PlanetId, d: DisplaySettings): 'up' | 'down' | null {
  if (!arrowShown(p, d)) return null
  if (varga === 'D1') {
    const dig = chart.dignity.dignity[p]
    return dig === 'exalted' ? 'up' : dig === 'debilitated' ? 'down' : null
  }
  const vd = chart.vargas.charts[varga]?.positions[p]?.dignity
  if (!vd) return null
  return vd.inExaltSign ? 'up' : vd.inDebilSign ? 'down' : null
}

/** What of a token the birth time leaves open (all false on a known-time chart). */
interface Open {
  sign: boolean
  arrow: boolean
  /** The drawn arrow is the exaltation the day decides, none at the working moment (`ChartToken.exaltOpen`). */
  exaltOpen: boolean
  retro: boolean
  /**
   * Its drawn C (a D1-like chart with the C marker on, the graha combust at the working moment) under the engine's
   * per-graha combustion key (`Indeterminate.combust`). Only a drawn C: the chart states no combustion for a graha drawn
   * without one, as it states no motion for a graha drawn without an R (Wave 2A U2-f3 item 1).
   */
  combust: boolean
  /** Its degree as the spoken text says it (`dm`, `spokenDeg`) can change over the birth day (`ChartToken.degVaries.dm`). */
  deg: boolean
}

const SHUT: Open = { sign: false, arrow: false, exaltOpen: false, retro: false, combust: false, deg: false }

/**
 * The third arrow case's words (IN-strata §3; SCOPE C98, C127): no arrow at the working moment while the day decides
 * one, said so wherever the open exaltation arrow is drawn (the chart, the Matrix, the strata).
 */
export const EXALT_OPEN_WORDS = 'whether it is exalted varies with birth time'

/**
 * The words of a drawn arrow, one source for the spoken token and "Show as table" (SCOPE C140): `exalted` or
 * `debilitated`; with the varies words where it is drawn open, by its own key or by its sign (SCOPE C133, C107's
 * wording); `EXALT_OPEN_WORDS` where the working moment has none and the day decides one (SCOPE C127).
 */
export function arrowWords(arrow: 'up' | 'down', open: { exaltOpen: boolean; arrow: boolean; sign: boolean }): string {
  if (open.exaltOpen) return EXALT_OPEN_WORDS
  return `${arrow === 'up' ? 'exalted' : 'debilitated'}${open.arrow || open.sign ? ` (${VARIES})` : ''}`
}

/**
 * Spoken words of a token (spokenDeg: never °′″, DESIGN §6). An open fact says so where it is named: `Mercury retrograde
 * (varies with birth time) 3 degrees 10 minutes`, `Moon combust (varies with birth time)`, an open degree on a fixed sign
 * after it (`Sun 2 degrees 14 minutes (degree varies with birth time)`, W8: as the table's and the chip list's degree
 * says it), and an open sign at the end: `… (sign varies with birth time)` (its degree with it, never said twice). A retrograde mark that is open but not drawn is spoken too (`motion varies with
 * birth time`: the graha's own motion key, `bodies.<P>.motion`, flagged where its motion can change that day). A
 * combustion not drawn is never spoken open (Wave 2A U2-f3 item 1, ruling W8: a fact that cannot vary is never
 * marked): the engine's only combustion key is the whole dignity record's, flagged by any graha's sign or combustion,
 * so "(combustion varies with birth time)" was false for every graha it was said of on Chennai 16 Mar 1980. The open
 * exaltation arrow drawn where the working moment has none (`Open.exaltOpen`, SCOPE C127) is said in EXALT_OPEN_WORDS:
 * `Moon whether it is exalted varies with birth time 7 degrees 52 minutes`. Any other arrow drawn open, by its own key
 * or by its sign, says its word with the varies words (SCOPE C133, C107's wording; R-K: another birth time gives another
 * sign, and with it another dignity or none), its open sign still said at the end: `Mercury exalted (varies with birth
 * time) from Siṃha 29 degrees 16 minutes to Kanyā 0 degrees 43 minutes over the birth day (sign varies with birth time)`.
 * `path`: the graha's day path under an unknown time (`dayPathSpoken`), said in place of its degree (U2 §2).
 */
function spokenToken(name: string, retro: boolean, combust: boolean, arrow: 'up' | 'down' | null, deg: number | null, open: Open = SHUT, path: string | null = null): string {
  const parts = [name]
  if (retro) parts.push(open.retro ? `retrograde (${VARIES})` : 'retrograde')
  if (combust) parts.push(open.combust ? `combust (${VARIES})` : 'combust')
  if (arrow) parts.push(arrowWords(arrow, open))
  // the day's path in place of the degree (R-K: never the working moment's one value), which says itself how it varies
  if (path !== null) parts.push(path)
  else if (deg !== null) parts.push(spokenDeg(deg))
  if (path === null && deg !== null && open.deg && !open.sign) parts.push(`(degree ${VARIES})`)
  if (open.retro && !retro) parts.push(`(motion ${VARIES})`)
  if (open.sign) parts.push(`(sign ${VARIES})`)
  return parts.join(' ')
}

const CANONICAL_POINTS: readonly PointId[] = ['As', ...PLANET_IDS]

/**
 * The least day range the spoken path is said for (1′, as the instruments' `RANGE_MIN_DEG`, kit/ring): a graha that
 * moves less keeps its degree, which then reads alike all day or carries `(degree varies with birth time)`. The
 * instrument kit's `lonSpoken` says the same words (`… over the birth day`) but gates on its printed ends instead: a
 * path wherever the two ends are said differently, never by PATH_MIN_DEG. IK.md §9 records the difference (W17): the
 * chart's spoken form follows the chart's drawing.
 */
const PATH_MIN_DEG = 1 / 60

/** A day path's end spoken: `Karka 16 degrees 28 minutes`, the sign's IAST name and the degree in it, truncated. */
function endSpoken(lon: number): string {
  const a = splitZodiacal(norm360(lon), false)
  const said = (v: number, w: string): string => `${v} ${w}${v === 1 ? '' : 's'}`
  return `${signName(a.sign, 'iast')} ${said(a.deg, 'degree')} ${said(a.min, 'minute')}`
}

/**
 * A graha's D1 longitude over the birth day of an unknown time, spoken (R-K, U2 §2 Unknown birth time): `from Karka 16
 * degrees 28 minutes to Karka 28 degrees 23 minutes over the birth day`, or `between … and … over the birth day` where
 * it stations that day (the engine's `unknownTime.arcs`: its ends, or its least and greatest longitude). The ends are
 * those the instruments' `lonSpoken` says, so the noon scan finds a path there, never a value. Null on a known-time
 * chart and for a graha that moves less than PATH_MIN_DEG over the day.
 */
function dayPathSpoken(chart: ChartResult, p: PlanetId): string | null {
  const arc = chart.unknownTime?.arcs[p]
  if (!arc || arc.hi - arc.lo < PATH_MIN_DEG) return null
  return arc.stations.length === 0
    ? `from ${endSpoken(arc.startLon)} to ${endSpoken(arc.endLon)} over the birth day`
    : `between ${endSpoken(arc.lo)} and ${endSpoken(arc.hi)} over the birth day`
}

/** Order inside one cell (DESIGN §4.1): As first, then ascending degree (or canonical), then secondary points. */
export function sortInCell(list: readonly ChartToken[], order: 'longitude' | 'canonical'): ChartToken[] {
  const rank = (t: ChartToken): number => (t.as ? 0 : t.kind === 'secondary' ? 2 : 1)
  const canon = (t: ChartToken): number => {
    const i = t.point ? CANONICAL_POINTS.indexOf(t.point) : -1
    return i < 0 ? 100 : i
  }
  return [...list].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    if (rank(a) === 1 && order === 'longitude' && a.deg !== null && b.deg !== null && a.deg !== b.deg) return a.deg - b.deg
    return canon(a) - canon(b)
  })
}

/** The tokens of `list` in the cell of `sign`, in the cell's order (`sortInCell`): what chartScene packs, in turn. */
export function inCell(list: readonly ChartToken[], sign: number, order: 'longitude' | 'canonical'): ChartToken[] {
  return sortInCell(
    list.filter((t) => t.sign === sign),
    order,
  )
}

/**
 * A house's bodies in the order its cell draws them (chartScene `bySign`): the natal tokens in the cell's order
 * (`order`, ChartView's `cellOrder`), then the transit ones under the band's separator in the band's (`transitOrder`, the
 * setting's). "Show as table", the chip popover and the spoken house read them so (issue U2-q1: they listed the
 * canonical Su … Ke order while the cell read As first, then by degree).
 */
export function cellTokens(set: Pick<ChartTokenSet, 'tokens' | 'transit' | 'transitOrder'>, sign: number, order: 'longitude' | 'canonical'): ChartToken[] {
  return [...inCell(set.tokens, sign, order), ...inCell(set.transit, sign, set.transitOrder)]
}

/** The basis each graha of a cell states in its title where the cell lists its grahas in graha order (SCOPE C80). */
export const GRAHA_ORDER_TITLE = 'graha order: birth time unknown'

/** The chart's spoken list says the same basis once, in the Bhāveśa web's words (IN-bhavesha §2). */
export const GRAHA_ORDER_SPOKEN = 'Occupants are listed in graha order, as the birth time is unknown.'

/**
 * The basis a chart's house list and its table's caption state once where its cells list their natal grahas in graha
 * order (U2 §2 Unknown birth time): `GRAHA_ORDER_SPOKEN`, or, where the set holds a transit band, which keeps the
 * setting's order (`transitOrder`), the natal grahas' basis and then the band's order in the setting's words (`By
 * degree`, `Sun to Ketu`). Port-C wave 4 review 2: the Transit view's D1 said every occupant was in graha order while
 * its band listed `transit Mercury, transit Sun` by degree.
 */
export function grahaOrderSpoken(set: Pick<ChartTokenSet, 'transit' | 'transitOrder'>): string {
  if (set.transit.length === 0) return GRAHA_ORDER_SPOKEN
  return `The natal grahas are listed in graha order, as the birth time is unknown; the transits ${set.transitOrder === 'longitude' ? 'by degree' : 'Sun to Ketu'}.`
}

/**
 * Whether a chart's cells list their natal grahas in graha order (Su Mo Ma Me Ju Ve Sa Ra Ke) whatever
 * `display.labels.order` says (SCOPE C80, C100; U2 §2 Unknown birth time): every chart card of an unknown birth time,
 * the D1, the Candra lagna chart and each varga. Their grahas' degrees are the working moment's, and the birth day can
 * reverse their order in a sign (the Sun passes Venus on 23 Aug 1987), so a degree order there is not a birth fact.
 * Their grahas are then titled `GRAHA_ORDER_TITLE`. Under a known time the order is the setting's. A transit band keeps
 * the setting's order under any birth time (`ChartTokenSet.transitOrder`).
 */
export function inGrahaOrder(chart: Pick<ChartResult, 'unknownTime'>): boolean {
  return chart.unknownTime !== undefined
}

/** The order a chart's cells list their natal bodies in: `canonical` where `inGrahaOrder`, else `order` (the setting's). */
export function cellOrder(chart: Pick<ChartResult, 'unknownTime'>, order: 'longitude' | 'canonical'): 'longitude' | 'canonical' {
  return inGrahaOrder(chart) ? 'canonical' : order
}

/**
 * The tokens of one chart (DESIGN §4.1 `chartTokens`): As and the nine grahas always, the optional secondary groups
 * when on, and the transit overlay's grahas when `transit` is given. Null when the engine did not compute the varga.
 */
export function chartTokenSet(
  chart: ChartResult,
  varga: VargaKey,
  from: ChartFrom,
  d: DisplaySettings,
  groups: OptionalGroups = NO_OPTIONAL_GROUPS,
  transit: ChartResult | null = null,
): ChartTokenSet | null {
  const vk: VargaKey = from === 'moon' ? 'D1' : varga
  const asc = placeOf(chart, vk, 'As')
  const moon = placeOf(chart, vk, 'Mo')
  if (!asc || !moon) return null
  const lagnaSign = from === 'moon' ? moon.sign : asc.sign
  const lagnaLord = SIGN_LORD[lagnaSign - 1] as PlanetId
  const d1Like = vk === 'D1'
  // unknown birth time (UT-7): which placements, arrows and marks of this chart the engine leaves open
  const ind = indeterminateOf(chart)
  const lagnaVaries = ind.sign(vk, from === 'moon' ? 'Mo' : 'As')
  const tokens: ChartToken[] = []
  for (const p of CANONICAL_POINTS) {
    const at = placeOf(chart, vk, p)
    if (!at) continue
    if (p === 'As') {
      // under an unknown time the Candra lagna chart has no As: its sign is any of the twelve over the day (U2 §2)
      if (from === 'moon' && chart.unknownTime) continue
      const sign = ind.sign(vk, 'As')
      const degVaries = at.deg === null ? DEG_FIXED : degreeVaries(chart, vk, 'As', sign)
      const open = { ...SHUT, sign, deg: degVaries.dm }
      // the Lagna crosses the zodiac in a day: under an unknown time its degree is never spoken (R-K)
      const said = chart.unknownTime ? null : at.deg
      tokens.push({ id: 'As', point: 'As', kind: 'natal', abbr: pointAbbr('As', d), sign: at.sign, deg: at.deg, retro: false, combust: false, arrow: null, as: true, ll: false, spoken: spokenToken(pointEnglish('As'), false, false, null, said, open), name: pointName('As', 'iast'), varies: open.sign, arrowVaries: false, exaltOpen: false, retroVaries: false, combustVaries: false, degVaries })
      continue
    }
    const retro = isRetroShown(chart, p, d)
    const cb = chart.dignity.combustion[p]
    const combust = d1Like && d.markers.combust && cb?.combust === true
    // a varga's arrow is a function of its sign alone (vargas §1.5 `inExaltSign`); D1's reads the degree too. Combustion
    // is a D1 fact, marked open only on a drawn C (`Open.combust`, by the graha's own `dignity.combustion.<P>`)
    const sign = ind.sign(vk, p)
    // D1 and Candra (SCOPE C98, C127): the up arrow is open by the exaltation's own key, the down arrow only with its
    // sign; with no arrow at the working moment, a held sign whose graha the engine says is exalted for part of the day
    // draws the exaltation's arrow open (the third case), never a plain "not exalted"
    const now = arrowOf(chart, vk, p, d)
    const exaltOpen = d1Like && now === null && !sign && arrowShown(p, d) && ind.exalted(p)
    const arrow = exaltOpen ? 'up' : now
    // its degree at each unit a chart writes it (D1 and Candra: the engine's day arc, compared at the unit)
    const degVaries = at.deg === null ? DEG_FIXED : degreeVaries(chart, vk, p, sign)
    const open: Open = { sign, arrow: d1Like && arrow !== null && (sign || (arrow === 'up' && ind.exalted(p))), exaltOpen, retro: d.markers.retrograde && ind.motion(p), combust: combust && ind.combust(p), deg: degVaries.dm }
    // a D1 position (D1 and Candra) that moves over the birth day is spoken as its day path (R-K)
    const path = d1Like ? dayPathSpoken(chart, p) : null
    tokens.push({ id: p, point: p, kind: 'natal', abbr: pointAbbr(p, d), sign: at.sign, deg: at.deg, retro, combust, arrow, as: false, ll: p === lagnaLord, spoken: spokenToken(pointEnglish(p), retro, combust, arrow, at.deg, open, path), name: pointName(p, 'iast'), varies: open.sign, arrowVaries: open.arrow, exaltOpen, retroVaries: open.retro && retro, combustVaries: open.combust && combust, degVaries })
  }
  if (groups.specialLagnas || groups.arudhas || groups.upagrahas) {
    for (const b of buildChartBodies(chart, vk, d, groups)) {
      if (b.group === 'lagna' || b.group === 'graha') continue
      const nm = b.accessibleName.split(',')[0] ?? b.key
      const v = ind.sign(vk, b.key)
      tokens.push({ id: b.key, point: null, kind: 'secondary', abbr: b.name, sign: b.sign, deg: null, retro: false, combust: false, arrow: null, as: false, ll: false, spoken: v ? `${nm} (sign ${VARIES})` : nm, name: nm, varies: v, arrowVaries: false, exaltOpen: false, retroVaries: false, combustVaries: false, degVaries: DEG_FIXED })
    }
  }
  const tr: ChartToken[] = []
  if (transit && vk === 'D1' && from === 'lagna') {
    for (const p of PLANET_IDS) {
      const b = transit.bodies[p]
      const retro = isRetroShown(transit, p, d)
      // the transit chart's own R and C (its combustion is a fact of that chart, as the gocara table shows it)
      const combust = transitCombust(transit, p, d)
      tr.push({ id: `t:${p}`, point: p, kind: 'transit', abbr: `t${pointAbbr(p, d)}`, sign: b.sign + 1, deg: b.degInSign, retro, combust, arrow: null, as: false, ll: false, spoken: spokenToken(`transit ${pointEnglish(p)}`, retro, combust, null, b.degInSign), name: `${pointName(p, 'iast')}, transit`, varies: false, arrowVaries: false, exaltOpen: false, retroVaries: false, combustVaries: false, degVaries: DEG_FIXED })
    }
  }
  return { varga: vk, from, lagnaSign, lagnaLord, ascSign: asc.sign, ascDeg: asc.deg, moonSign: moon.sign, lagnaVaries, tokens, transit: tr, transitOrder: d.labels.order }
}

/** Degree text of a token at a detail level (truncated; DESIGN §4.3 `degText`), in the active numerals. */
export function degreeText(deg: number | null, detail: 'dms' | 'dm' | 'deg' | 'none', numerals: 'latin' | 'devanagari'): string {
  if (deg === null || detail === 'none') return ''
  const t = detail === 'dms' ? degMinSec(deg) : detail === 'dm' ? degMin(deg) : `${Math.trunc(deg)}°`
  return toNumerals(t, numerals)
}

/**
 * The graha's related set (NORTH-STAR §5.5, DESIGN §4.1): star lord, dispositor, the grahas in its own sign (yuti, issue
 * U2-cf1: a conjunct graha is never dimmed beside the one focused; a parivartana partner is its dispositor already) and
 * its dṛṣṭi partners, in the chart's aspect system. D1 facts.
 * - `graha` (default): the grahas in the signs it casts a full graha dṛṣṭi on, and those casting one on its sign
 *   (`dignity.grahaAspects`, grade 1).
 * - `rasi` (Jaimini rāśi dṛṣṭi): the grahas in the signs its sign aspects, and those in the signs that aspect its sign
 *   (`dignity.rasiAspects`, read both ways), so a chart that hatches by rāśi dṛṣṭi never dims a graha it hatches.
 */
export interface RelatedGraha {
  set: ReadonlySet<PointId>
  /** Signs 1..12 the graha aspects (full grade, or every grade with `grades = all`; rāśi dṛṣṭi: its sign's targets). */
  aspectsSigns: number[]
  /** Grahas aspecting the graha's sign (a full graha dṛṣṭi, or rāśi dṛṣṭi from their signs). */
  aspectedBy: PlanetId[]
}

/** Signs 0..11 that sign 0..11 aspects by rāśi dṛṣṭi (engine table). */
function rasiFrom(chart: ChartResult, sign0: number): readonly number[] {
  return chart.dignity.rasiAspects[sign0] ?? []
}

export function relatedToGraha(chart: ChartResult, code: PointId, grades: 'full-only' | 'all' = 'full-only', kind: 'graha' | 'rasi' = 'graha'): RelatedGraha {
  const own = code === 'As' ? chart.lagna : chart.bodies[code]
  const set = new Set<PointId>([code, own.nakshatra.lord, SIGN_LORD[own.sign] as PlanetId])
  // yuti: the grahas sharing its sign, in either aspect system (a sign casts no dṛṣṭi on itself)
  for (const p of PLANET_IDS) if (chart.bodies[p].sign === own.sign) set.add(p)
  if (kind === 'rasi') {
    // As casts no dṛṣṭi here (aspectTargets), as under graha dṛṣṭi
    const to = code === 'As' ? [] : rasiFrom(chart, own.sign)
    for (const p of PLANET_IDS) if (to.includes(chart.bodies[p].sign)) set.add(p)
    const aspectedBy = code === 'As' ? [] : PLANET_IDS.filter((p) => p !== code && rasiFrom(chart, chart.bodies[p].sign).includes(own.sign))
    for (const p of aspectedBy) set.add(p)
    return { set, aspectsSigns: to.map((s) => s + 1), aspectedBy }
  }
  const full = chart.dignity.grahaAspects.filter((a) => a.grade === 1)
  const shown = grades === 'all' ? chart.dignity.grahaAspects : full
  const aspectsSigns = code === 'As' ? [] : [...new Set(shown.filter((a) => a.from === code).map((a) => a.toSign + 1))]
  const fullFrom = code === 'As' ? [] : full.filter((a) => a.from === code).map((a) => a.toSign)
  for (const p of PLANET_IDS) if (fullFrom.includes(chart.bodies[p].sign)) set.add(p)
  const aspectedBy = [...new Set(full.filter((a) => a.toSign === own.sign && a.from !== code).map((a) => a.from))]
  for (const p of aspectedBy) set.add(p)
  return { set, aspectsSigns, aspectedBy }
}

/**
 * related(bhāva) (DESIGN §4.1, D1 only): the sign's lord, its occupants and the grahas aspecting it: a full graha
 * dṛṣṭi (`graha`, default), or rāśi dṛṣṭi from their signs (`rasi`, the Jaimini chart).
 */
export function relatedToHouse(chart: ChartResult, sign: number, kind: 'graha' | 'rasi' = 'graha'): { lord: PlanetId; occupants: PlanetId[]; full: PlanetId[]; set: ReadonlySet<PointId> } {
  const lord = SIGN_LORD[sign - 1] as PlanetId
  const occupants = PLANET_IDS.filter((p) => chart.bodies[p].sign + 1 === sign)
  const full =
    kind === 'rasi'
      ? PLANET_IDS.filter((p) => rasiFrom(chart, chart.bodies[p].sign).includes(sign - 1))
      : [...new Set(chart.dignity.grahaAspects.filter((a) => a.toSign + 1 === sign && a.grade === 1).map((a) => a.from))]
  return { lord, occupants, full, set: new Set<PointId>([lord, ...occupants, ...full]) }
}

/** Signs 1..12 each graha casts a hatch-worthy aspect on (graha dṛṣṭi per `grades`, or rāśi dṛṣṭi from its sign). */
export function aspectTargets(chart: ChartResult, code: PointId, kind: 'graha' | 'rasi', grades: 'full-only' | 'all'): number[] {
  if (code === 'As') return []
  return relatedToGraha(chart, code, grades, kind).aspectsSigns
}

/** Focus-dependent flags of one chart (DESIGN §4.1): the lit bhāva, the hatch, the focused and the dimmed tokens. */
export interface FocusFlags {
  focusSign: number | null
  hatchSigns: number[]
  sel: string | null
  dim: ReadonlySet<string>
}

export type FocusObject = { kind: 'graha'; code: PointId } | { kind: 'sign'; sign: number; dimD1: boolean } | null

export function focusFlags(chart: ChartResult, set: ChartTokenSet, focus: FocusObject, aspects: { kind: 'graha' | 'rasi'; grades: 'full-only' | 'all'; on: boolean }): FocusFlags {
  if (!focus) return { focusSign: null, hatchSigns: [], sel: null, dim: new Set() }
  if (focus.kind === 'graha') {
    // the dimming follows the same dṛṣṭi as the hatch: a rāśi-dṛṣṭi chart never greys a graha in a sign it hatches
    const rel = relatedToGraha(chart, focus.code, aspects.grades, aspects.kind)
    const tok = set.tokens.find((t) => t.point === focus.code && t.kind === 'natal')
    const dim = new Set(set.tokens.filter((t) => t.kind === 'natal' && !t.as && t.point !== null && !rel.set.has(t.point)).map((t) => t.id))
    // dṛṣṭi hatch only in D1 and Candra (aspects are D1 facts); vargas show the focus bhāva only
    const hatchSigns = aspects.on && set.varga === 'D1' ? aspectTargets(chart, focus.code, aspects.kind, aspects.grades) : []
    return { focusSign: tok?.sign ?? null, hatchSigns, sel: tok?.id ?? null, dim }
  }
  // bhāva focus: its related set dims only in D1 (dimD1), counted from each chart's own lagna by the caller
  const dim = new Set<string>()
  if (focus.dimD1 && set.varga === 'D1' && set.from === 'lagna') {
    const rel = relatedToHouse(chart, focus.sign, aspects.kind)
    for (const t of set.tokens) if (t.kind === 'natal' && !t.as && t.point !== null && !rel.set.has(t.point)) dim.add(t.id)
  }
  return { focusSign: focus.sign, hatchSigns: [], sel: null, dim }
}

/**
 * Accessible description of one house (DESIGN §6: "House 10, Meṣa (Aries), lord Mars in house 2; Jupiter …"), its
 * bodies in the order the cell draws them, its natal ones under `order` (`cellTokens`; the canonical order where none is
 * given).
 */
export function houseLabel(set: ChartTokenSet, h: number, order: 'longitude' | 'canonical' = 'canonical'): string {
  const sign = signOfHouse(h, set.lagnaSign)
  const lord = SIGN_LORD[sign - 1] as PlanetId
  const lordTok = set.tokens.find((t) => t.point === lord && t.kind === 'natal')
  const lordAt = lordTok ? ` in house ${houseOfSign(lordTok.sign, set.lagnaSign)}` : ''
  const all = cellTokens(set, sign, order).map((t) => t.spoken)
  // unknown birth time: the sign in this house is the working chart's
  const open = set.lagnaVaries ? ` (${VARIES})` : ''
  return `House ${h}${open}, ${signName(sign - 1, 'iast')} (${signEnglish(sign - 1)}), lord ${pointEnglish(lord)}${lordAt}${all.length ? `; ${all.join(', ')}` : '; empty'}`
}

/** The spoken reading of every house in order (DESIGN §6 sr-only list; the same text as "Copy chart as text"). */
export function chartText(set: ChartTokenSet, order: 'longitude' | 'canonical' = 'canonical'): string[] {
  return Array.from({ length: 12 }, (_, i) => houseLabel(set, i + 1, order))
}

/** What a Candra lagna chart writes after "Lagna", before the Moon's sign (DESIGN §5 Chart card r2, the South / East centre). */
export const CANDRA_LAGNA_PRE = '= Moon'

/**
 * The Candra lagna chart's lagna, `= Moon Aq` (after "Lagna": `Lagna = Moon Aq`, the reference's r2 caption): the one
 * wording of the heading caption and the South / East centre (issue U2-qa1-14). No `·` inside it: the caption's items
 * are parted by `·`, and `Lagna = Moon · Aq · lord Sa in 7` read as four facts with `Aq` stranded (issue U2-qa2-5).
 */
export function candraLagnaText(signAbbr: string): string {
  return `${CANDRA_LAGNA_PRE} ${signAbbr}`
}

/**
 * The Lagna's degree as a chart's r2 caption and its South / East centre write it, or null where they name its sign
 * alone: where the chart has no degree for it (`ascDeg` null), and where the degree varies over the birth day (the As
 * token's `degVaries.dm`): under an unknown time the Lagna crosses the zodiac in a day and the engine gives it no day
 * range, so no working degree is printed or spoken (R-U, U2 §2). The caption, the centre, the Grahas table's As row
 * (`undetermined`) and the Inspector's Birth block (`Lagna Ge`) then give the one fact one treatment (U3 §3).
 */
export function lagnaDegShown(set: Pick<ChartTokenSet, 'ascDeg' | 'tokens'>): number | null {
  return set.tokens.some((t) => t.as && t.degVaries.dm) ? null : set.ascDeg
}

/**
 * The South / East centre's lagna line (DESIGN §5 Chart card, §4.2): `Lagna Cn 19°24′`, the heading caption's own
 * wording, in both styles. East's had been the chart's As token and the sign, `As Cn 19°24′`, which under Devanagari
 * read `ल मी 8°38′` (two one-letter abbreviations as if a word, the review's item 4); its square is narrower, so it also
 * has the short `Lagna Cn` without the degree (`fitCentreLagna`). For Candra lagna `Lagna = Moon Aq` in both, with the
 * short `Lagna Aq`. Under an unknown time it is `Lagna Cn` alone (`lagnaDegShown`).
 */
export function centreLagna(set: Pick<ChartTokenSet, 'ascSign' | 'ascDeg' | 'lagnaSign' | 'tokens'>, style: 'south' | 'east', from: ChartFrom, script: 'en' | 'hi', numerals: Numerals): { lagna: string; lagnaShort?: string } {
  if (from === 'moon') {
    const moonSign = signAbbr(set.lagnaSign - 1, script)
    return { lagna: `Lagna ${candraLagnaText(moonSign)}`, lagnaShort: `Lagna ${moonSign}` }
  }
  const sign = signAbbr(set.ascSign - 1, script)
  const deg = lagnaDegShown(set)
  const lagna = `Lagna ${sign}${deg === null ? '' : ` ${toNumerals(degMin(deg), numerals)}`}`
  return style === 'south' || lagna === `Lagna ${sign}` ? { lagna } : { lagna, lagnaShort: `Lagna ${sign}` }
}

/** The r2 caption facts (DESIGN §5 Chart card): `Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`. */
export interface ChartCaption {
  /** `Cn 19°24′` (`Cn` where no degree is shown, `lagnaDegShown`), or `= Moon Cn` for Candra lagna (`candraLagnaText`). */
  lagna: string
  /** The sign the lagna fact names: the ascendant's, or the Moon's for Candra lagna (`Cn`). */
  sign: string
  /** The Lagna's degree as written after its sign (`19°24′`), or null where none is shown (Candra lagna, `lagnaDegShown`). */
  deg: string | null
  lord: string
  lordHouse: number
  /** `Moon` (or `Sun` in the Moon chart) and its house. */
  other: string
  otherHouse: number
}

export function chartCaption(chart: ChartResult, set: ChartTokenSet, d: DisplaySettings): ChartCaption {
  const script = d.labels.script
  const houseOf = (p: PointId): number => {
    const t = set.tokens.find((x) => x.point === p && x.kind === 'natal')
    return t ? houseOfSign(t.sign, set.lagnaSign) : 0
  }
  const lord = pointAbbr(set.lagnaLord, d)
  if (set.from === 'moon') {
    const moon = signAbbr(set.lagnaSign - 1, script)
    return { lagna: candraLagnaText(moon), sign: moon, deg: null, lord, lordHouse: houseOf(set.lagnaLord), other: 'Sun', otherHouse: houseOf('Su') }
  }
  const shown = lagnaDegShown(set)
  const deg = shown === null ? null : toNumerals(degMin(shown), d.format.numerals)
  const asc = signAbbr(set.ascSign - 1, script)
  return { lagna: deg === null ? asc : `${asc} ${deg}`, sign: asc, deg, lord, lordHouse: houseOf(set.lagnaLord), other: 'Moon', otherHouse: houseOf('Mo') }
}
