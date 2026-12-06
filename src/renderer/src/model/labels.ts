/**
 * Chart body labels (display §6): which bodies go in a chart, their order inside a cell, the label grammar
 * (name [deg] [markers]) and accessible names. Every astrological value is read from the engine's ChartResult;
 * nothing here re-derives sign, dignity, retrogression or vargottama.
 */
import { formatLongitude } from '@shared/format'
import type { ChartResult, DisplaySettings, PlanetId, PointId, SpecialPointCode, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { pointAbbr, pointEnglish, signEnglish } from './names'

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
  { code: 'Md', name: 'Mandi', get: (c) => c.upagrahas.mandi?.lon ?? null },
  { code: 'Gk', name: 'Gulika', get: (c) => c.upagrahas.gulika?.lon ?? null },
  { code: 'Dh', name: 'Dhuma', get: (c) => c.upagrahas.dhuma },
  { code: 'Vy', name: 'Vyatipata', get: (c) => c.upagrahas.vyatipata },
  { code: 'Pv', name: 'Parivesha', get: (c) => c.upagrahas.parivesha },
  { code: 'IC', name: 'Indrachapa', get: (c) => c.upagrahas.indrachapa },
  { code: 'UK', name: 'Upaketu', get: (c) => c.upagrahas.upaketu },
]

const SPECIAL_LAGNA_NAMES: Record<string, string> = { HL: 'Hora lagna', GL: 'Ghati lagna', BL: 'Bhava lagna' }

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
      const code = pada.house === 1 ? 'AL' : pada.house === 12 ? 'UL' : `A${pada.house}`
      out.push({
        key: code, group: 'arudha', point: null, sign: pada.sign + 1, sortKey: pada.house, name: code, deg: '', markers: [],
        accessibleName: accessible(`Arudha of house ${pada.house} (${code})`, null, pada.sign + 1, [], d.format.numerals),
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

/** Transit bodies from a second ChartResult (display §9.4): prefixed "t", D1 signs, no dignity markers. */
export function buildTransitBodies(transit: ChartResult, d: DisplaySettings): ChartBody[] {
  return PLANET_IDS.map((p) => {
    const b = transit.bodies[p]
    const markers: MarkerKind[] = []
    if (d.markers.retrograde && b.retrograde && (!isNode(p) || transit.settings.core.nodes.type === 'true' || d.markers.nodesRetro)) markers.push('retro')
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

/**
 * Advance width of a label at font size f (display §6.1/§7.1): text advance + text markers at 0.75× + vector markers
 * of 0.7·f each with a 0.15·f gap.
 */
export function labelWidth(b: ChartBody, f: number, measureText: (t: string, f: number) => number, script: 'en' | 'hi'): number {
  let w = measureText(`${b.name}${b.deg}`, f)
  for (const m of b.markers) {
    const t = markerText(m, script)
    if (t !== null) w += measureText(t, f * 0.75)
    else w += 0.15 * f + 0.7 * f
  }
  return w
}

export function isPlanetId(p: PointId | null): p is PlanetId {
  return p !== null && p !== 'As'
}
