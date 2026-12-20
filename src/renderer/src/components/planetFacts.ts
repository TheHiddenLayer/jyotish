/**
 * The Overview's planet-table and inspector facts (U3; DESIGN §5 Planet table, Inspector): lookups over the engine's
 * chart result, DOM- and React-free so test/ui/planetTable.test.ts can test them. Nothing here computes astrology
 * (D24): every fact is an engine field, a classical table from @shared/constants (sign lords, own signs, Viṃśottarī
 * years) read by index, or a whole-sign count between two engine signs (the same count a chart draws). The table's
 * pure formatters (longitude, motion, bhāva system name) live here too.
 */
import { houseFrom } from '@shared/astro/houseFrom'
import { OWN_SIGNS, POINT_NAMES, SIGN_LORD, VIMSHOTTARI_YEARS } from '@shared/constants'
import { formatDashaDuration, formatLongitude, norm360, splitAbsolute, splitZodiacal, toNumerals, type AngleRounding, type Numerals } from '@shared/format'
import { PLANET_IDS, POINT_IDS } from '@shared/types'
import { hangsBelow, snapBase, snapStroke, type SizeClass } from '../model/chartScene'
import { mappedSign, selectionVisibleIn, type Selection } from '../model/interaction'
import { chartTokenSet, focusFlags, type ChartFrom, type FocusObject } from '../model/labels'
import { baselineRise, LL_W, MK_LEAD_BASE, MK_LEAD_SUP, MK_LS, ruleOffset, SUP_RISE } from '../model/layout'
import { baladiLabel, jagradadiLabel, nakshatraNameMode, pointEnglish, SAMVATSARA_NAMES, sanskritMode, signAbbr, signName, type LabelMode } from '../model/names'
import { FLAG_SENTENCES, instanceLabel, presenceVaries } from '../model/yogas'
import type { SectionId } from '../shell/viewRegistry'
import type {
  BaladiAvastha,
  BhavaSystem,
  ChartResult,
  FunctionalPlanet,
  GrahaArc,
  KujaResult,
  SensitivityFact,
  SensitivityResult,
  SensitivityStatus,
  YogaFlag,
  YogaResultItem,
  DashaPeriod,
  DeeptadiScheme,
  DeeptadiState,
  DignityKey,
  DisplaySettings,
  JagradadiAvastha,
  PlanetId,
  PointId,
  SevenPlanetId,
  ShashtiamsaInfo,
  StarPlanetId,
  VargaKey,
  YuddhaPair,
} from '@shared/types'

export const isNode = (p: PointId): p is 'Ra' | 'Ke' => p === 'Ra' || p === 'Ke'

/** The ten table rows in canonical order (Lagna, then the grahas; a divider before Rāhu). */
export const TABLE_POINTS: readonly PointId[] = POINT_IDS

/** A point's D1 longitude record (the Lagna or a graha). */
export function pointPos(chart: ChartResult, p: PointId): ChartResult['lagna'] | ChartResult['bodies'][PlanetId] {
  return p === 'As' ? chart.lagna : chart.bodies[p]
}

/** Sign lord (Parāśarī, never a node) of sign 0..11. */
export function signLord(sign: number): SevenPlanetId {
  return SIGN_LORD[((sign % 12) + 12) % 12]!
}

/**
 * The abbreviation written before a sign's name (`Cn` before `Karka`, `मी` before `मीन`), or null where the
 * abbreviation is the whole name (`कर्क`, `कन्या` in Devanagari): such a sign is written once, as its name in the name's
 * style. The one rule for every place that pairs a sign's abbreviation with its name (PlanetTable `SignCell`, the
 * inspector's D9 row and Bhāva hero; U3 q2: the inspector wrote `कन्या कन्या` beside the table's `कन्या`). `mode` writes
 * the name, `script` the abbreviation, as `SignCell` takes them.
 */
export function signAbBeforeName(sign: number, mode: LabelMode, script: 'en' | 'hi'): string | null {
  const ab = signAbbr(sign, script)
  return ab === signName(sign, mode) ? null : ab
}

/**
 * The bhāvas a graha owns (its own signs as whole-sign houses of this chart), ascending; none for the Lagna and the
 * nodes (they own no sign in the Parāśarī scheme).
 */
export function ownedHouses(chart: ChartResult, p: PointId): number[] {
  if (p === 'As' || isNode(p)) return []
  const cusps = chart.houses.wholeSign.cuspSigns
  return OWN_SIGNS[p as SevenPlanetId].map((s) => cusps.indexOf(s) + 1).sort((a, b) => a - b)
}

/** The signs a graha owns (0..11), in house order of `ownedHouses`. */
export function ownedSigns(chart: ChartResult, p: PointId): number[] {
  const cusps = chart.houses.wholeSign.cuspSigns
  return ownedHouses(chart, p).map((h) => cusps[h - 1]!)
}

/** Rāśi (whole-sign) house and, when it differs, the bhāva chalit house (`houses.chalit.bhavaOf`). */
export function bhavaOf(chart: ChartResult, p: PointId): { rasi: number; chalit: number | null } {
  const rasi = chart.houses.houseOf[p]
  const c = chart.houses.chalit.bhavaOf[p]
  return { rasi, chalit: c !== undefined && c !== rasi ? c : null }
}

// ---------------------------------------------------------------------------------------------------
// State tags (R, St, C, Yd won / lost, Vg)
// ---------------------------------------------------------------------------------------------------

export type StateTagKey = 'R' | 'St' | 'C' | 'Yd' | 'Vg'
export interface StateTag {
  key: StateTagKey
  /** `won` / `lost` after Yd. */
  sub?: 'won' | 'lost'
}

/**
 * Retrograde as the table and charts show it: the engine's flag, except that mean nodes (always retrograde) show it
 * only with `markers.nodesRetro` (display §6.1, the chart's own rule in model/labels).
 */
export function showsRetro(chart: ChartResult, p: PointId, d: Pick<DisplaySettings, 'markers'>): boolean {
  if (p === 'As') return false
  const b = chart.bodies[p]
  return b.retrograde && (!isNode(p) || chart.settings.core.nodes.type === 'true' || d.markers.nodesRetro)
}

/** The graha-yuddha pair a graha is in (E7a's single detector, `dignity.yuddha`), or null. */
export function yuddhaOf(chart: Pick<ChartResult, 'dignity'>, p: PointId): YuddhaPair | null {
  return chart.dignity.yuddha.find((y) => y.a === p || y.b === p) ?? null
}

/** Tags of the State column, in the design's order: R, (St), C, Yd, Vg. */
export function stateTags(chart: ChartResult, p: PointId, d: Pick<DisplaySettings, 'markers'>): StateTag[] {
  if (p === 'As') return []
  const out: StateTag[] = []
  const b = chart.bodies[p]
  if (showsRetro(chart, p, d)) out.push({ key: 'R' })
  if (b.stationary) out.push({ key: 'St' })
  if (chart.dignity.combustion[p]?.combust) out.push({ key: 'C' })
  const y = yuddhaOf(chart, p)
  if (y) out.push({ key: 'Yd', sub: y.winner === p ? 'won' : 'lost' })
  if (chart.vargas.vargottama.D9?.[p] === true) out.push({ key: 'Vg' })
  return out
}

// ---------------------------------------------------------------------------------------------------
// Legend (DESIGN §5 Legend): the keys of what the slot charts draw, and each sample set as they set it
// ---------------------------------------------------------------------------------------------------

/**
 * The slots' size class as the legend reads it (chartScene `sizeClass` of the figures' edge at their DPR): the marker's
 * size and placement, which text markers and whether the ↑ / ↓ arrows the class draws.
 */
export type LegendClass = Pick<SizeClass, 'k' | 'mk' | 'superscript' | 'marks' | 'arrows'> & { dpr: number }

/** The style's own lagna mark the seventh key draws (chartScene: North's Moon ring, South's slash, East's edge). */
export type LegendStyleMark = 'ring' | 'corner-slash' | 'full-diagonal' | 'edge'

/** Which keys the legend shows: exactly the marks the slot charts draw under these display settings. */
export interface LegendPlan {
  /** The lagna lord's rule (`chartAids.lagnaLordUnderline`). */
  lord: boolean
  /** The text markers keyed: R (`markers.retrograde`), C (`markers.combust`, and only where the class draws C). */
  R: boolean
  C: boolean
  /** ↑ / ↓ (`markers.exaltDebil`, size classes S and up): `up` / `down` each, `arrows` either. */
  arrows: boolean
  up: boolean
  down: boolean
  /** The focus bhāva's fill (drawn while something is focused). */
  focus: boolean
  /** The hatch's dṛṣṭi: full graha dṛṣṭi, every grade of it, or rāśi dṛṣṭi; null when `aspects.mode` is off. */
  hatch: 'full' | 'graha' | 'rasi' | null
  /**
   * North: the Moon's-sign ring (`chartAids.moonRing`). South: the lagna's corner slash or full diagonal
   * (`south.lagnaMarker`; `text-only` draws none). East: the lagna cell's inner edge (always drawn).
   */
  mark: LegendStyleMark | null
}

/**
 * What the slot charts draw right now, beyond what the settings allow (`legendDrawn`): a token's R, C, ↑ or ↓ in any
 * slot, the focus bhāva's fill and the dṛṣṭi hatch. Without it (`legendPlan`'s callers that key every mark the settings
 * allow, the Transit view) every one counts as drawn.
 */
export interface LegendDrawn {
  R: boolean
  C: boolean
  up: boolean
  down: boolean
  focus: boolean
  hatch: boolean
}
const ALL_DRAWN: LegendDrawn = { R: true, C: true, up: true, down: true, focus: true, hatch: true }

/**
 * The keys for the slot charts (DESIGN §5 Legend: "it explains only what the slots draw"), from the same settings
 * ChartView hands the scene (chartScene gates the rule on `lagnaLordUnderline`, the ring on `moonRing` and North, the
 * slash on `south.lagnaMarker`, the edge on East; labels' `chartTokenSet` the markers and arrows on `display.markers`;
 * the hatch on `aspects.mode`), and, where the caller says what the charts draw (`drawn`, `legendDrawn`), only the
 * marks they do draw: no `C combust` key on a chart with no combust graha, no ↓ when nothing is debilitated, no focus
 * swatch or hatch while nothing is focused. The Lagna is always drawn; the degrees key follows the figures' own
 * `data-deg`.
 */
export function legendPlan(d: Pick<DisplaySettings, 'chartStyle' | 'chartAids' | 'south' | 'markers' | 'aspects'>, z: Pick<LegendClass, 'marks' | 'arrows'>, drawn: LegendDrawn = ALL_DRAWN): LegendPlan {
  const mark: LegendStyleMark | null =
    d.chartStyle === 'north' ? (d.chartAids.moonRing ? 'ring' : null) : d.chartStyle === 'south' ? (d.south.lagnaMarker === 'text-only' ? null : d.south.lagnaMarker) : 'edge'
  const arrowsOn = d.markers.exaltDebil && z.arrows
  const up = arrowsOn && drawn.up
  const down = arrowsOn && drawn.down
  return {
    lord: d.chartAids.lagnaLordUnderline,
    R: d.markers.retrograde && drawn.R,
    C: d.markers.combust && z.marks === 'RC' && drawn.C,
    arrows: up || down,
    up,
    down,
    focus: drawn.focus,
    hatch: d.aspects.mode === 'off' || !drawn.hatch ? null : d.aspects.kind === 'rasi' ? 'rasi' : d.aspects.grades === 'all' ? 'graha' : 'full',
    mark,
  }
}

/** One slot chart of the Overview, as ChartView is given it: its varga, its reference and its chart id. */
export interface LegendSlot {
  varga: VargaKey
  from: ChartFrom
  chartId: string
}

/**
 * What the slot charts draw (DESIGN §5 Legend), from the very token sets and focus ChartView builds for them:
 * labels' `chartTokenSet` (a token's `retro`, `combust` and `arrow`, the markers the settings and the varga allow) and
 * `focusFlags` over the selection as each slot sees it (`selectionVisibleIn` under `sync.selection`, a house through
 * `mappedSign`): the focus fill where a slot has a focus sign, the hatch where a slot hatches a sign. The size class's
 * own gates (C and the arrows) are `legendPlan`'s. Hover previews are not counted: the legend keys the chart's state,
 * not the pointer's, so it never flickers under the mouse.
 */
export function legendDrawn(chart: ChartResult, slots: readonly LegendSlot[], d: DisplaySettings, selection: Selection): LegendDrawn {
  const out: LegendDrawn = { R: false, C: false, up: false, down: false, focus: false, hatch: false }
  const aspects = { kind: d.aspects.kind, grades: d.aspects.grades, on: d.aspects.mode !== 'off' }
  for (const slot of slots) {
    const set = chartTokenSet(chart, slot.varga, slot.from, d)
    if (!set) continue
    for (const t of set.tokens) {
      if (t.kind !== 'natal') continue
      out.R ||= t.retro
      out.C ||= t.combust
      out.up ||= t.arrow === 'up'
      out.down ||= t.arrow === 'down'
    }
    if (!selection || !selectionVisibleIn(selection, slot.chartId, d.sync.selection)) continue
    const sign = selection.kind === 'graha' ? null : mappedSign(selection, set.lagnaSign, d.sync.houseMapping)
    const focus: FocusObject = selection.kind === 'graha' ? { kind: 'graha', code: selection.code } : sign === null ? null : { kind: 'sign', sign, dimD1: true }
    const f = focusFlags(chart, set, focus, aspects)
    out.focus ||= f.focusSign !== null
    out.hatch ||= f.hatchSigns.length > 0
  }
  return out
}

/**
 * The graha the legend's marker key draws (DESIGN §5 Legend: `Ve`ᶜ) and the marker run its D1 chart token carries
 * (`markers`: the chart's own marker list for that graha): the first graha, in graha order, whose token carries the
 * combust marker (where the class draws C, `combust`), else the first carrying the retrograde one. The run is the
 * token's whole run, R before C as chartScene sets it (`MaRC` for a retrograde, combust Mars), so the sample is the
 * token the chart draws. Null when no D1 token carries either: the key then shows its words only, never a false sample.
 */
export function legendMarkerSample(markers: (p: PlanetId) => readonly string[], combust = true): { p: PlanetId; run: ('retro' | 'combust')[] } | null {
  const grahas = TABLE_POINTS.filter((p): p is PlanetId => p !== 'As')
  const runOf = (p: PlanetId): ('retro' | 'combust')[] => {
    const m = markers(p)
    return [...(m.includes('retro') ? (['retro'] as const) : []), ...(combust && m.includes('combust') ? (['combust'] as const) : [])]
  }
  const p = (combust ? grahas.find((g) => markers(g).includes('combust')) : undefined) ?? grahas.find((g) => markers(g).includes('retro'))
  return p ? { p, run: runOf(p) } : null
}

/** The legend's abbreviation size and the swatches' baseline (DESIGN §5 Legend: `.lg-ab` 11 px on y 11 of 14). */
export const LG_AB = 11
export const LG_BASE = 11
/** The lagna lord's baseline: a pixel higher than the others', so its rule stays near the line. */
export const LG_LORD_BASE = 10

/**
 * Where the legend sets its marker run after an `LG_AB` abbreviation `wAb` wide, exactly as the slot charts set theirs
 * (chartScene, D26): the class's marker size and tracking; from M up a superscript after MK_LEAD_SUP, its baseline
 * SUP_RISE·ab up; in XS and S a suffix with no lead raised to the abbreviation's cap line (`baselineRise`); the
 * baseline snapped to the device pixel grid as the charts snap theirs.
 */
export function legendMarkerAt(wAb: number, z: Pick<LegendClass, 'mk' | 'superscript' | 'dpr'>): { x: number; y: number; size: number; ls: number } {
  const rise = z.superscript ? SUP_RISE * LG_AB : baselineRise(LG_AB, z.mk)
  return { x: wAb + (z.superscript ? MK_LEAD_SUP : MK_LEAD_BASE), y: snapBase(LG_BASE - rise, z.dpr), size: z.mk, ls: MK_LS }
}

/**
 * The legend's lagna-lord rule under its abbreviation, as the charts draw theirs (chartScene `ruleY`): LL_Y under the
 * baseline, or past the ink of an abbreviation that hangs below the line (a Devanagari ु / ू / ृ, a Latin descender),
 * snapped as a 1.5 px stroke.
 */
export function legendRuleY(lordAbbr: string, dpr: number): number {
  return snapStroke(LG_LORD_BASE + ruleOffset(hangsBelow(lordAbbr), LG_AB), LL_W, dpr)
}

/** The other graha of a war. */
export function yuddhaOther(y: YuddhaPair, p: PointId): StarPlanetId {
  return y.a === p ? y.b : y.a
}

// ---------------------------------------------------------------------------------------------------
// Dignity and avasthā
// ---------------------------------------------------------------------------------------------------

/** The D1 dignity the table shows: none for the Lagna, none for a node unless `markers.nodesDignity`. */
export function shownDignity(chart: ChartResult, p: PointId, d: Pick<DisplaySettings, 'markers'>): DignityKey | null {
  if (p === 'As') return null
  if (isNode(p) && !d.markers.nodesDignity) return null
  const k = chart.dignity.dignity[p]
  return k === 'none' ? null : k
}

/**
 * The dignity's arrow shape beside its word: ↑ exalted, ↓ debilitated, none otherwise. The shape and the word carry the
 * meaning in the row's own ink (DESIGN I4: dignity is an arrow shape; §2.1: `--positive` is for saved ticks and
 * `--negative` for errors; §5 Vargas Matrix: "colour is not used for dignity"), as the charts' arrows draw it.
 */
export function dignityArrow(k: DignityKey | null): 'up' | 'down' | null {
  return k === 'exalted' ? 'up' : k === 'debilitated' ? 'down' : null
}

export type AvasthaFact =
  | { kind: 'baladi'; key: BaladiAvastha }
  | { kind: 'jagradadi'; key: Exclude<JagradadiAvastha, 'UNDEFINED'> }
  | { kind: 'deeptadi'; state: DeeptadiState; scheme: DeeptadiScheme }

/**
 * The graha's avasthās the engine defines, the scheme of `display.avastha.kind` first, then the others in the order
 * Bālādi, Jāgradādi, Dīptādi. A state the engine leaves undefined (Jāgradādi `UNDEFINED`, Dīptādi null: the nodes) is
 * left out, never shown as a dash. Dīptādi appears when the engine ships it (`avasthas.deeptadi`, E7c); a stored
 * `deeptadi` kind on a result without it leads with Bālādi.
 */
export function avasthaFacts(chart: ChartResult, p: PointId, kind: DisplaySettings['avastha']['kind']): AvasthaFact[] {
  if (p === 'As') return []
  const out: AvasthaFact[] = [{ kind: 'baladi', key: chart.avasthas.baladi[p] }]
  const j = chart.avasthas.jagradadi[p]
  if (j !== 'UNDEFINED') out.push({ kind: 'jagradadi', key: j })
  const dp = chart.avasthas.deeptadi
  const d = dp?.byPlanet[p]
  if (dp && d) out.push({ kind: 'deeptadi', state: d, scheme: dp.scheme })
  const i = out.findIndex((a) => a.kind === kind)
  if (i > 0) out.unshift(...out.splice(i, 1))
  return out
}

/** Each avasthā scheme's name, for a state's `title`. */
export const AVASTHA_SCHEME: Readonly<Record<AvasthaFact['kind'], string>> = {
  baladi: 'Bālādi avasthā',
  jagradadi: 'Jāgradādi avasthā',
  deeptadi: 'Dīptādi avasthā',
}

/** The classical list a Dīptādi state comes from, as Settings names `jaimini.avastha.deeptadiScheme`'s options. */
export const DEEPTADI_SCHEME_NAME: Readonly<Record<DeeptadiScheme, string>> = {
  bphs45: 'BPHS ch. 45',
  phaladeepika3: 'Phaladīpikā ch. 3',
}

/**
 * One avasthā as the inspector's Avasthā row writes it: a Sanskrit term in the names module's Sanskrit mode
 * (`sanskritMode`: IAST in the English and IAST modes, Devanagari in the Devanagari mode), whatever the scheme, so the
 * row keeps one convention. The engine names the Dīptādi states in IAST and Devanagari only (each list has its own
 * states, and a key such as `vikala` means another thing in each, jaimini-misc §11.3.7), and no source the app cites
 * gives them English names; English mode wrote `Youth` and `Deep sleep` beside `Vikala`, a translation beside a
 * transliteration in one line. The English word of a Bālādi or Jāgradādi state (`model/names`) goes in the `title` after
 * its scheme (`Bālādi avasthā: youth`); a Dīptādi state's `title` names its list (`Dīptādi avasthā (BPHS ch. 45)`), since
 * its name is read with the list it comes from.
 */
export function avasthaWord(a: AvasthaFact, mode: LabelMode): { text: string; title: string; mode: 'iast' | 'hi' } {
  const sm = sanskritMode(mode)
  if (a.kind === 'deeptadi') return { text: sm === 'hi' ? a.state.devanagari : a.state.iast, title: `${AVASTHA_SCHEME.deeptadi} (${DEEPTADI_SCHEME_NAME[a.scheme]})`, mode: sm }
  const [text, en] = a.kind === 'baladi' ? [baladiLabel(a.key, sm), baladiLabel(a.key, 'en')] : [jagradadiLabel(a.key, sm), jagradadiLabel(a.key, 'en')]
  return { text, title: `${AVASTHA_SCHEME[a.kind]}: ${en.toLowerCase()}`, mode: sm }
}

// ---------------------------------------------------------------------------------------------------
// Sorting (header sort; the Lagna row stays first)
// ---------------------------------------------------------------------------------------------------

export type SortKey = 'canonical' | 'sign' | 'lon' | 'nak' | 'lord' | 'house' | 'dignity' | 'karaka' | 'd9' | 'speed'
export interface SortState {
  key: SortKey
  dir: 1 | -1
}
export const CANONICAL_SORT: SortState = { key: 'canonical', dir: 1 }

/** Whether the rows are in another order than the table's own (graha order, ascending). */
export function isSorted(sort: SortState): boolean {
  return sort.key !== 'canonical' || sort.dir !== 1
}

/** The order a sort key names, in words (`motion per day`). */
export const SORT_LABEL: Readonly<Record<SortKey, string>> = {
  canonical: 'graha order',
  sign: 'rāśi',
  lon: 'longitude',
  nak: 'nakṣatra and pāda',
  lord: 'nakṣatra lord',
  house: 'bhāva',
  dignity: 'dignity',
  karaka: 'kāraka',
  d9: 'D9 sign',
  speed: 'motion per day',
}

/** The sort stated in words: `Sorted by longitude, ascending`; `Graha order` when the rows are in the table's own. */
export function sortStatement(sort: SortState): string {
  if (!isSorted(sort)) return 'Graha order'
  return `Sorted by ${SORT_LABEL[sort.key]}, ${sort.dir === 1 ? 'ascending' : 'descending'}`
}

const DIGNITY_ORDER: readonly DignityKey[] = ['exalted', 'moolatrikona', 'own', 'greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy', 'debilitated', 'none']
const KARAKA_ORDER = ['AK', 'AmK', 'BK', 'MK', 'MK/PK', 'PiK', 'PK', 'GK', 'DK'] as const

/** Sort value of a row; null sorts last whatever the direction. */
function sortValue(chart: ChartResult, p: PointId, key: SortKey, d: Pick<DisplaySettings, 'markers'>): number | null {
  const pos = pointPos(chart, p)
  switch (key) {
    case 'canonical':
      return TABLE_POINTS.indexOf(p)
    case 'sign':
      return pos.sign
    case 'lon':
      return pos.lon
    case 'nak':
      return pos.nakshatra.padaIndex
    case 'lord':
      return TABLE_POINTS.indexOf(pos.nakshatra.lord)
    case 'house':
      return chart.houses.houseOf[p]
    case 'dignity': {
      const k = shownDignity(chart, p, d)
      return k ? DIGNITY_ORDER.indexOf(k) : null
    }
    case 'karaka': {
      const k = p === 'As' ? undefined : chart.karakas.byPlanet[p]
      return k ? KARAKA_ORDER.indexOf(k) : null
    }
    case 'd9': {
      const s = chart.vargas.charts.D9?.positions[p]?.sign
      return s === undefined ? null : s
    }
    case 'speed':
      return p === 'As' ? null : chart.bodies[p].speedLon
  }
}

/** Row order: the Lagna first, then the grahas by the sort key (stable on canonical order for ties). */
export function sortRows(chart: ChartResult, sort: SortState, d: Pick<DisplaySettings, 'markers'>): PointId[] {
  const rest = TABLE_POINTS.filter((p) => p !== 'As').map((p, i) => ({ p, i, v: sortValue(chart, p, sort.key, d) }))
  rest.sort((a, b) => {
    if (a.v === null || b.v === null) return a.v === b.v ? a.i - b.i : a.v === null ? 1 : -1
    return (a.v - b.v) * sort.dir || a.i - b.i
  })
  return ['As', ...rest.map((r) => r.p)]
}

// ---------------------------------------------------------------------------------------------------
// Related (inspector): aspects from `dignity.grahaAspects`, star lord, dispositor, owned bhāvas, MD span
// ---------------------------------------------------------------------------------------------------

export interface PartialAspect {
  from: PlanetId
  grade: 0.25 | 0.5 | 0.75
}

export interface GrahaRelated {
  /** Signs this graha casts a full dṛṣṭi on (engine grade 1), in the engine's order. */
  aspectsSigns: number[]
  /** Grahas casting a full dṛṣṭi on this graha's sign. */
  aspectedBy: PlanetId[]
  /** Partial dṛṣṭis on this graha's sign (listed, not drawn). */
  partialBy: PartialAspect[]
}

export function grahaRelated(chart: ChartResult, p: PointId): GrahaRelated {
  const sign = pointPos(chart, p).sign
  const all = chart.dignity.grahaAspects
  return {
    aspectsSigns: all.filter((a) => a.from === p && a.grade === 1).map((a) => a.toSign),
    aspectedBy: all.filter((a) => a.toSign === sign && a.grade === 1 && a.from !== p).map((a) => a.from),
    partialBy: all.filter((a) => a.toSign === sign && a.grade < 1 && a.from !== p).map((a) => ({ from: a.from, grade: a.grade as PartialAspect['grade'] })),
  }
}

/**
 * W14: which of the graha dṛṣṭis a sign receives, as the Graha focus's note states them, can read otherwise at another
 * birth time of the day, each caster on its own (the note marks each, never its list whole: w2r QA, Jupiter's `Mo, Me,
 * Ke` was dotted throughout though Me and Ke cast the 7th on Le at every hour). A caster's grade on the sign is read
 * from the engine's own dṛṣṭi records of that graha (`dignity.grahaAspects`, keyed by its whole-sign count
 * `houseFromPlanet`, jaimini-misc §4.1) at the count from each sign its day arc touches (unknown-time UT-8 `lo`..`hi`;
 * its working sign where the engine leaves its sign certain) to each sign the focus's own arc touches (`signVaries`: the
 * focus graha's sign key; else its working sign `sign`): a lookup in the engine's table by a whole-sign count (D24), no
 * aspect rule of the renderer's. Where both signs are open every pairing is read, so a grade is marked wherever the day
 * may give another (two signs that change on one day are never paired against the clock: the arcs carry no instants).
 *
 * - `full`: the grahas of the note's full list (grade 1 at the working moment) whose grade is not 1 at some pairing.
 * - `partial`: the grahas of its partial list whose grade differs at some pairing (gone, full, or another fraction).
 * - `fullMayCome` / `partialMayCome`: a graha the clause does not list at the working moment casts a full / a partial
 *   dṛṣṭi at some pairing, so the clause can gain a graha (or appear) at another hour; the note says so in one marked
 *   aside, as the Grahas table's State cell does for a tag it does not show (`stateTagMayCome`).
 *
 * `focus` never aspects its own sign. Without an arc for an open sign (the renderer mock) every grade that sign decides
 * varies and either clause may gain one. Chennai 16 March 1980 (only the Moon's sign open, Aq to Pi at 20:04), from the
 * engine's records at 00:00, 12:00 and 23:59: Jupiter's Le loses the Moon's full dṛṣṭi (the 7th from Aq; the 6th from Pi
 * casts none) while Me and Ke in Aq cast the 7th all day, so only `Mo` varies; the Moon's own sign (Aq, then Pi) keeps
 * Mars's (the 7th, then the 8th, both full), loses Rāhu's and takes Jupiter's and Saturn's from full to ¾ (`Ma, Ju, Sa,
 * Ra` with Ju, Sa and Ra marked, and a partial clause that may come); Venus's Ar loses the Moon's ¼ (the 3rd from Aq).
 */
export interface AspectsVary {
  full: PlanetId[]
  partial: PlanetId[]
  fullMayCome: boolean
  partialMayCome: boolean
}

export function aspectsOnVary(
  chart: Pick<ChartResult, 'indeterminate' | 'unknownTime' | 'dignity' | 'bodies'>,
  sign: number,
  focus: PointId,
  signVaries: boolean,
): AspectsVary {
  const out: AspectsVary = { full: [], partial: [], fullMayCome: false, partialMayCome: false }
  if (!chart.unknownTime) return out
  const daySigns = (q: PointId): number[] | null => arcSigns(chart, q)
  const onSigns = signVaries ? daySigns(focus) : [sign]
  for (const q of PLANET_IDS) {
    if (q === focus) continue
    const recs = chart.dignity.grahaAspects.filter((a) => a.from === q)
    const g0 = recs.find((a) => a.toSign === sign)?.grade ?? 0
    const fromSigns = factVaries(chart, `bodies.${q}.sign`) ? daySigns(q) : [chart.bodies[q].sign]
    const byCount = new Map(recs.map((a) => [a.houseFromPlanet, a.grade]))
    // every grade the day can give: unknown (an open sign without its arc) reads as any
    const grades = onSigns && fromSigns ? new Set(fromSigns.flatMap((f) => onSigns.map((t) => byCount.get(houseFrom(t, f)) ?? 0))) : null
    const isPartial = (g: number): boolean => g > 0 && g < 1
    if (g0 === 1 && (!grades || [...grades].some((g) => g !== 1))) out.full.push(q)
    if (isPartial(g0) && (!grades || [...grades].some((g) => g !== g0))) out.partial.push(q)
    if (g0 !== 1 && (!grades || grades.has(1))) out.fullMayCome = true
    if (!isPartial(g0) && (!grades || [...grades].some(isPartial))) out.partialMayCome = true
  }
  return out
}

/** The signs (0..11, in the arc's order) a graha's day arc touches on an unknown birth time (UT-8); null without one. */
export function arcSigns(chart: Pick<ChartResult, 'unknownTime'>, q: PointId): number[] | null {
  const arc = q === 'As' ? undefined : chart.unknownTime?.arcs[q]
  if (!arc) return null
  const s: number[] = []
  for (let k = Math.floor(arc.lo / 30); k <= Math.floor(arc.hi / 30); k++) s.push(((k % 12) + 12) % 12)
  return s
}

/**
 * The grahas an unknown birth time may bring into sign `sign` (0..11) of varga `v` that the working moment does not
 * place there (the Rāśi focus's Occupants, U3 §3.1): in D1 a graha whose sign the engine leaves open
 * (`bodies.<P>.sign`) and whose day arc touches the sign (or that has no arc); in a varga a graha whose sign there the
 * engine leaves open (`vargas.<v>.<P>`; the engine gives no varga arc). Canonical order; empty on a known time.
 */
export function occupantsMayCome(chart: ChartResult, v: VargaKey, sign: number): PlanetId[] {
  if (!chart.unknownTime) return []
  const here = vargaOccupants(chart, v, sign)
  const open = (p: PlanetId): boolean => (v === 'D1' ? factVaries(chart, `bodies.${p}.sign`) && (arcSigns(chart, p)?.includes(sign) ?? true) : factVaries(chart, `vargas.${v}.${p}`))
  return TABLE_POINTS.filter((p): p is PlanetId => p !== 'As').filter((p) => !here.includes(p) && open(p))
}

/** The title of the Rāśi focus's aside naming the grahas another birth time may bring into the sign (`occupantsMayCome`). */
export const OCCUPANT_MAY_TITLE = 'The birth time is unknown: at another birth time each graha named here is in this sign, which it is not at the working moment.'

/** The title of the Graha focus note's aside for a dṛṣṭi another birth time may bring (`aspectsMayText`). */
export const ASPECT_MAY_TITLE = 'The birth time is unknown: at another birth time a graha casts a dṛṣṭi on this sign that it does not cast at the working moment.'

/**
 * The Graha focus note's one aside for the dṛṣṭis another birth time may bring (`aspectsOnVary`'s `fullMayCome` and
 * `partialMayCome`), or null: `Partial dṛṣṭi at other birth times` where the note lists no partial dṛṣṭi, `Other full
 * dṛṣṭi …`, `Other partial dṛṣṭi …` or `Other full and partial dṛṣṭi …` where it lists that kind. `shown`: whether the
 * note lists a full and a partial clause. A full dṛṣṭi that may come where the note lists none is no aside: the note's
 * `No full dṛṣṭi falls` is itself marked (Inspector). Chennai 16 March 1980, time unknown, the Moon: `Full dṛṣṭi from Ma,
 * Ju, Sa, Ra. Partial dṛṣṭi at other birth times.` (Jupiter's and Saturn's ¾ on Pi after 20:04).
 */
export function aspectsMayText(v: Pick<AspectsVary, 'fullMayCome' | 'partialMayCome'>, shown: { full: boolean; partial: boolean }): string | null {
  const full = v.fullMayCome && shown.full
  if (!full && !v.partialMayCome) return null
  const kinds = full ? (v.partialMayCome ? 'full and partial' : 'full') : 'partial'
  return full || shown.partial ? `Other ${kinds} dṛṣṭi at other birth times` : `Partial dṛṣṭi at other birth times`
}

export interface HouseFacts {
  sign: number
  lord: SevenPlanetId
  /** Grahas in the house's sign, canonical order. */
  occupants: PlanetId[]
  full: PlanetId[]
  partial: PartialAspect[]
  /** Grahas whose bhāva chalit house is h. */
  chalit: PlanetId[]
}

export function houseFacts(chart: ChartResult, h: number): HouseFacts {
  const sign = chart.houses.wholeSign.cuspSigns[h - 1]!
  const grahas = TABLE_POINTS.filter((p): p is PlanetId => p !== 'As')
  const all = chart.dignity.grahaAspects.filter((a) => a.toSign === sign)
  return {
    sign,
    lord: signLord(sign),
    occupants: grahas.filter((p) => chart.bodies[p].sign === sign),
    full: all.filter((a) => a.grade === 1).map((a) => a.from),
    partial: all.filter((a) => a.grade < 1).map((a) => ({ from: a.from, grade: a.grade as PartialAspect['grade'] })),
    chalit: grahas.filter((p) => chart.houses.chalit.bhavaOf[p] === h),
  }
}

/**
 * The varga a chart instance draws, read from its id's `D<n>` suffix (`ov-D9`, `vg-big-D10`); null when the id names
 * none (`jm-drishti`, a Moon-reference chart) or a varga this chart lacks. A selection carries the id it was made in.
 */
export function chartIdVarga(chart: ChartResult, chartId: string | undefined): VargaKey | null {
  const m = chartId ? /(?:^|-)(D\d+)$/.exec(chartId) : null
  if (!m) return null
  const v = m[1] as VargaKey
  return v === 'D1' || chart.vargas.charts[v] ? v : null
}

/** Whether a chart instance counts its houses from the Moon (the Candra lagna chart, `ov-moon`): its id ends `moon`. */
export function chartIdFromMoon(chartId: string | undefined): boolean {
  return !!chartId && /(?:^|-)moon$/.test(chartId)
}

/**
 * What a house chosen in a chart shows in the inspector: the D1 bhāva (`'bhava'`) when the chart is the rāśi chart
 * counted from the natal lagna (a D1 id, or one the inspector cannot name) and the house's sign is that bhāva's
 * whole-sign cusp; otherwise the sign it falls in (`'rasi'`: a varga, the Candra lagna chart, or a lagna sign that
 * differs). The focus header's kind and the body both read it, so the header never names the other one. `lagnaSign` is
 * the selection's 1-based lagna sign (`signOfHouse`'s); returns the house's sign 0..11 with the kind.
 */
export function houseFocusKind(chart: ChartResult, h: number, lagnaSign: number, chartId: string | undefined): { kind: 'bhava' | 'rasi'; sign: number; fromMoon: boolean; varga: VargaKey | null } {
  const sign = (((lagnaSign - 1 + h - 1) % 12) + 12) % 12
  const fromMoon = chartIdFromMoon(chartId)
  const varga = fromMoon ? 'D1' : chartIdVarga(chart, chartId)
  const bhava = !fromMoon && (varga === 'D1' || varga === null) && sign === chart.houses.wholeSign.cuspSigns[h - 1]
  return { kind: bhava ? 'bhava' : 'rasi', sign, fromMoon, varga }
}

/**
 * The D1 chart's cell a house focus chosen in another chart lights (display §9.3, synchronised selection): under
 * `own-lagna` the same house number counted from D1's own lagna, under `same-sign` the focus's own sign; its sign 0..11
 * and its bhāva from D1's lagna. The Rāśi focus names it, so the D1 wash never lights a cell the inspector is silent on.
 */
export function linkedD1Cell(chart: Pick<ChartResult, 'lagna'>, sign: number, h: number, mapping: 'own-lagna' | 'same-sign'): { sign: number; bhava: number } {
  return linkedCell(chart.lagna.sign, sign, h, mapping)
}

/**
 * The cell a house focus chosen in another chart lights in a chart whose house 1 is `lagnaSign` (0..11; display §9.3,
 * synchronised selection, as `mappedSign` lights it): under `own-lagna` house `h` counted from that lagna, under
 * `same-sign` the focus's own sign; its sign and its house counted from that lagna. The D1 (`linkedD1Cell`), the Candra
 * lagna (the Moon's sign) and the Overview's varga slot (its lagna there) each light one.
 */
export function linkedCell(lagnaSign: number, sign: number, h: number, mapping: 'own-lagna' | 'same-sign'): { sign: number; bhava: number } {
  const s = mapping === 'own-lagna' ? (lagnaSign + h - 1) % 12 : sign
  return { sign: s, bhava: houseFrom(s, lagnaSign) }
}

/** Occupants of sign `sign` (0..11) in varga `v` (D1: the rāśi chart), canonical order, the Lagna excluded. */
export function vargaOccupants(chart: ChartResult, v: VargaKey, sign: number): PlanetId[] {
  const grahas = TABLE_POINTS.filter((p): p is PlanetId => p !== 'As')
  if (v === 'D1') return grahas.filter((p) => chart.bodies[p].sign === sign)
  const pos = chart.vargas.charts[v]?.positions
  return pos ? grahas.filter((p) => pos[p]?.sign === sign) : []
}

/** The Lagna's sign (0..11) in varga `v`, or null when the engine gives none. */
export function vargaLagna(chart: ChartResult, v: VargaKey): number | null {
  if (v === 'D1') return chart.lagna.sign
  return chart.vargas.charts[v]?.positions.As?.sign ?? null
}

/** The graha's Viṃśottarī mahādaśā that ends after birth (the first of its MDs in this life), or null. */
export function mahadashaOf(chart: ChartResult, p: PointId): DashaPeriod | null {
  if (p === 'As') return null
  const v = chart.dashas.vimshottari
  return v.periods.find((x) => x.level === 1 && x.key === p && !x.beforeBirth && !x.zeroLength) ?? null
}

/** Unicode vulgar fraction of a partial dṛṣṭi grade. */
export function gradeText(g: number): string {
  return g === 0.25 ? '¼' : g === 0.5 ? '½' : g === 0.75 ? '¾' : String(g)
}

/**
 * The unit of an aṣṭakavarga count as the Aṣṭakavarga view names it ("Counts are points (rekhā)"): `points`, `point`
 * for one. BPHS 66.13–15 marks a favourable place with a line (rekhā) and an unfavourable one with a dot (bindu), so
 * the count is never called "bindus" here.
 */
export function avPointsWord(count: number): 'point' | 'points' {
  return count === 1 ? 'point' : 'points'
}

/** The title on a Sarvāṣṭaka count: what is counted, in the Aṣṭakavarga view's words. */
export const SAV_POINTS_TITLE = 'Sarvāṣṭakavarga points (rekhā) in this sign'

// ---------------------------------------------------------------------------------------------------
// "Why <nakṣatra> <pāda>?" (the inspector's derivation; engine numbers, formatted)
// ---------------------------------------------------------------------------------------------------

/** One nakṣatra spans 13°20′; each pāda is 3°20′ (the fixed 27-fold division). */
export const NAK_SPAN = 40 / 3

/**
 * A pāda boundary (pāda `k` from 0° Aries, 0..108: nakṣatra `i` spans `4i` to `4i + 4`) as `106°40′`, written from
 * whole arc-minutes (200′ a pāda). The fixed grid never goes through a floating-point split: Punarvasu's end as
 * `6 × 40/3 + 40/3` is 93.33333333333333, which a truncating split writes `93°19′` (display §4.1 rule 3's own example;
 * Śravaṇa and Pūrva Bhādrapadā alike).
 */
export function padaBoundaryText(k: number, numerals: Numerals = 'latin'): string {
  const m = k * 200
  return toNumerals(`${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`, numerals)
}

/**
 * Whether step 1's `tropical − ayanāṃśa = sidereal` holds in what it shows (`angleUnits`: the display's rounding and
 * seconds decimals, the two longitudes kept in their signs), modulo 360°. Each figure is shown cut to its last unit,
 * so the shown equation can be a unit off from the exact one; the derivation then writes ≈ instead of =.
 */
export function equationHolds(tropical: number, ayanamsa: number, sidereal: number, f: AngleFmt = TRUNCATED): boolean {
  const full = 360 * 3600 * 10 ** f.decimals
  const d = angleUnits(tropical, f, 'lon') - angleUnits(ayanamsa, f, 'arc') - angleUnits(sidereal, f, 'lon')
  return ((d % full) + full) % full === 0
}

/**
 * The nakṣatra fraction as step 2 shows it, in hundredths of a percent, truncated (`98.51%`; never rounded up to the
 * next pāda): `formatPercent(fraction, 2)`'s own cut, the precision the Daśā view's seed line gives the same quantity
 * (`Seed Dhaniṣṭhā 98.51% elapsed`), so one fraction reads one way on every screen.
 */
export function shownBasisPoints(fraction: number): number {
  return Math.floor(100 * fraction * 100 + 1e-9)
}

/**
 * Whether step 2's `elapsed ÷ 13°20′ = p %` holds in what it shows: the shown elapsed arc, divided by 13°20′ and cut to
 * 0.01 % like the engine's fraction, gives the shown percentage. Otherwise the step writes ≈.
 */
export function fractionHolds(elapsed: number, fraction: number, f: AngleFmt = TRUNCATED): boolean {
  // 13°20′ is 48 000″; a hundredth of a percent of it is 4.8″, so in the shown unit (10^decimals per second) the
  // basis points are ⌊units × 10 ÷ (48 × 10^decimals)⌋, in integers.
  return Math.floor((angleUnits(elapsed, f, 'arc') * 10) / (48 * 10 ** f.decimals)) === shownBasisPoints(fraction)
}

export interface VimshottariSeed {
  lord: PlanetId
  years: number
  elapsed: number
  balanceYears: number
  yearDays: number
  firstMd: DashaPeriod
}

/**
 * The Moon's seed of the Viṃśottarī tree (step 3 of the Moon's derivation): shown only when the engine's tree is the
 * classical Moon seed whose first MD is the Moon's nakṣatra lord and whose balance is (1 − elapsed) × the lord's years,
 * as the engine reports them; otherwise null and the step is omitted (never re-derived).
 */
export function vimshottariSeed(chart: ChartResult): VimshottariSeed | null {
  const v = chart.dashas.vimshottari
  const nak = chart.bodies.Mo.nakshatra
  const first = v.periods[0]
  if (!first || chart.settings.dasha.vimshottari.seed !== 'moon' || v.seedNakshatra !== nak.index || first.key !== nak.lord) return null
  const years = VIMSHOTTARI_YEARS[nak.lord]
  if (Math.abs((1 - v.elapsedAtBirth) * years - v.balanceYears) > 1e-6) return null
  return { lord: nak.lord, years, elapsed: v.elapsedAtBirth, balanceYears: v.balanceYears, yearDays: v.yearDays, firstMd: first }
}

/** The elapsed fraction as step 3 shows it: truncated to 4 decimals. */
export function shownElapsed(seed: VimshottariSeed): number {
  return Math.floor(seed.elapsed * 1e4 + 1e-9) / 1e4
}

/**
 * Whether step 3's `(1 − shown elapsed) × years = balance` holds in what it shows: the balance as the engine gives it
 * and as the shown (truncated) fraction gives it, both in `formatDashaDuration`'s y-m-d. Otherwise the step writes ≈.
 */
export function seedEquationHolds(seed: VimshottariSeed): boolean {
  return formatDashaDuration((1 - shownElapsed(seed)) * seed.years, seed.yearDays) === formatDashaDuration(seed.balanceYears, seed.yearDays)
}

// ---------------------------------------------------------------------------------------------------
// Formatters (the table's and the inspector's)
// ---------------------------------------------------------------------------------------------------

/**
 * The Longitude cell: the in-sign position (the Rāśi column names the sign) per the display format's rounding,
 * seconds decimals and numerals, degrees unpadded (right-aligned tabular figures line up without padding). The
 * absolute styles (`absolute-dms`, `decimal`) show the absolute longitude instead.
 */
export function tableLongitude(lon: number, d: Pick<DisplaySettings, 'format'>): string {
  const f = d.format
  if (f.longitude === 'decimal' || f.longitude === 'absolute-dms') {
    return formatLongitude(lon, { style: f.longitude, rounding: f.angleRounding, secondsDecimals: f.secondsDecimals, numerals: f.numerals })
  }
  const s = formatLongitude(lon, { style: 'sign-dms', omitSign: true, rounding: f.angleRounding, secondsDecimals: f.secondsDecimals, numerals: f.numerals })
  return s.replace(/^[0०](?=[0-9०-९]°)/, '')
}

/**
 * The Longitude column's `title`: what the cells show, under the display's longitude style and angle rule
 * (`Sidereal longitude in the sign, truncated to the second`).
 */
export function longitudeColumnTitle(d: Pick<DisplaySettings, 'format'>): string {
  const style = d.format.longitude
  // display §4.4: the decimal style is always six truncated decimals (its own rule, not the seconds').
  if (style === 'decimal') return 'Sidereal longitude in degrees, truncated to six decimals'
  return `Sidereal longitude${style === 'absolute-dms' ? '' : ' in the sign'}, ${angleRuleWords(angleFmt(d))}`
}

/**
 * The widest figure each angle column can write, as content width in px: measured in the bundled Inter at --fs-sm
 * (12 px, weight 400) with tabular figures, each figure 7.78 and the decimal point 3.2 (Devanagari figures are
 * narrower: `२९°५९′५९.९९″` 66.6). Indexed by the seconds' decimals (0, 1, 2; display §4.4). In the sign:
 * `29°59′59″`, `29°59′59.9″`, `29°59′59.99″`; absolute: `359°59′59″` …; decimal: `359.999999` (its own six decimals).
 * Motion: the Moon's `+15°59′59″` … (two figures of degrees; every other body moves less than 10° a day).
 */
const LON_FIGURE: Readonly<Record<'sign' | 'absolute' | 'decimal', readonly [number, number, number]>> = {
  sign: [60.2, 71.2, 79.0],
  absolute: [68.0, 79.0, 86.8],
  decimal: [73.3, 73.3, 73.3],
}
const MOTION_FIGURE: readonly [number, number, number] = [68.0, 79.0, 86.8]

/**
 * The format-dependent column widths of the Grahas table (U3.md §2 Widths), in px, as [1440, compact]. DESIGN's
 * Longitude (90 / 80) holds the default figures; a wider format (decimals on the seconds, the absolute or decimal
 * style) widens it to its widest figure plus the cell's padding (6: the right-aligned cell has none on its left, after
 * Rāśi's own 6) and a pixel, and Motion / day (the last cell, padding 6 + 8; it takes what the others leave) needs its
 * own widest figure. The room is counted beside two classic scrollbars (11 px each): the rows' (they scroll under a
 * warning banner or in a short window) and the workspace's (a window shorter than the canvas's minimum, 1280 × 720
 * included). At 1440 the table is 1082 px, 1060 beside both, so Motion has 76 beside the 984 of the others; in the
 * compact tier (no Motion) 922 at 1280, 900 beside both, 1 beside its 899. What a format needs beyond that comes out
 * of the columns below, in order, each down to the least that holds its widest value.
 */
const GIVE_1440: readonly (readonly [FormatColumn, number])[] = [
  ['dig', 88], // `Moolatrikona` 73.7 px (`↓ Debilitated` 71.6)
  ['graha', 101], // round 1's widest label, `As Ascendant` (22 + 3.1 + 60.7 + 14 of padding); every label now fits it
  ['nak', 132], // `Uttara Bhadrapada 4`, 117.6 (every row, the selected one too, at weight 400)
]
const GIVE_COMPACT: readonly (readonly [FormatColumn, number])[] = [
  ['dig', 87], // `Moolatrikona` 73.7 in 75
  ['rasi', 92], // `Sg Sagittarius` 78.6
  ['d9', 92],
]

export type FormatColumn = 'graha' | 'rasi' | 'lon' | 'nak' | 'dig' | 'd9'

export interface FormatColumns {
  /** [1440, compact] for each column a format can change. */
  cols: Readonly<Record<FormatColumn, readonly [number, number]>>
  /** The width Motion / day needs at 1440. */
  motion: number
  /** What the compact tier would still lack beside both scrollbars: 0 for every format (unit-tested). */
  short: number
}

/** Takes `need` px from the columns in order, each down to its floor; returns what is still missing. */
function giveRoom(w: Record<FormatColumn, number>, need: number, from: readonly (readonly [FormatColumn, number])[]): number {
  let left = Math.max(0, need)
  for (const [key, floor] of from) {
    const take = Math.min(left, Math.max(0, w[key] - floor))
    w[key] -= take
    left -= take
  }
  return left
}

export function formatColumns(d: Pick<DisplaySettings, 'format'>): FormatColumns {
  const dec = angleFmt(d).decimals
  const style = d.format.longitude === 'absolute-dms' ? 'absolute' : d.format.longitude === 'decimal' ? 'decimal' : 'sign'
  const lonNeed = Math.ceil(LON_FIGURE[style][dec] + 6 + 1)
  const motion = Math.ceil(MOTION_FIGURE[dec] + 14 + 1)
  const w: Record<FormatColumn, number> = { graha: 120, rasi: 100, lon: Math.max(90, lonNeed), nak: 146, dig: 112, d9: 100 }
  const wc: Record<FormatColumn, number> = { graha: 101, rasi: 96, lon: Math.max(80, lonNeed), nak: 132, dig: 92, d9: 96 }
  giveRoom(w, w.lon - 90 + Math.max(0, motion - 76), GIVE_1440)
  const short = giveRoom(wc, wc.lon - 80 - 1, GIVE_COMPACT)
  const pair = (k: FormatColumn): readonly [number, number] => [w[k], wc[k]]
  return { cols: { graha: pair('graha'), rasi: pair('rasi'), lon: pair('lon'), nak: pair('nak'), dig: pair('dig'), d9: pair('d9') }, motion, short }
}

/** Signed daily motion: `+0°57′49″`, `−0°00′37″` (U+2212 minus), under the display's angle rule and numerals. */
export function motionText(speed: number, f: AngleFmt = TRUNCATED): string {
  return angleText(speed, f, { signed: true })
}

// ---------------------------------------------------------------------------------------------------
// Angles as the view writes them (display §4.1, §4.4)
// ---------------------------------------------------------------------------------------------------

/**
 * The display's rule for every angle the Overview and its inspector show (`display.format.angleRounding`,
 * `secondsDecimals`, `numerals`), so one longitude never reads two ways on one screen: the table's Longitude and
 * Motion columns, the hero, the kv rows, the birth rows, the bhāva cusps and the derivation all split an angle the same
 * way. Truncated is the default (display §4.1); rounding is to the second, never into the next sign for a longitude
 * (KEEP_SIGN); decimals apply to truncated seconds only (display §4.4, as `formatLongitude`).
 */
export interface AngleFmt {
  rounding: AngleRounding
  /** Places after the seconds: the setting's when truncating, 0 when rounding. */
  decimals: 0 | 1 | 2
  numerals: Numerals
}

/** The angle rule of the display settings. */
export function angleFmt(d: Pick<DisplaySettings, 'format'>): AngleFmt {
  const f = d.format
  return { rounding: f.angleRounding, decimals: f.angleRounding === 'truncate' ? f.secondsDecimals : 0, numerals: f.numerals }
}

/** The default rule (truncated whole seconds, Latin digits): what every formatter here assumes when given none. */
export const TRUNCATED: AngleFmt = { rounding: 'truncate', decimals: 0, numerals: 'latin' }

/**
 * What an angle is, for the split: `arc`, a plain arc (motion, latitude, a distance, the ayanāṃśa, the arc into a
 * nakṣatra); `lon`, an ecliptic longitude written whole (0–360°; rounding never carries it into the next sign); `inSign`,
 * a longitude written within its sign (`6°28′07″`, the table's Longitude cell: the same split, so the same digits).
 */
export type AngleKind = 'arc' | 'lon' | 'inSign'

interface ShownAngle {
  neg: boolean
  /** Sign 0..11 of a `lon` / `inSign` split (KEEP_SIGN: the engine's sign); 0 for an arc. */
  sign: number
  deg: number
  min: number
  sec: number
  /** The shown decimals of the second, as an integer (`77` for `07.77″`). */
  sub: number
}

function shownAngle(x: number, f: AngleFmt, kind: AngleKind): ShownAngle {
  const round = f.rounding === 'round-sec-keep-sign'
  const scale = 10 ** f.decimals
  const sp = kind === 'arc' ? splitAbsolute(Math.abs(x), round) : splitZodiacal(norm360(x), round)
  // display §4.4: the decimals are cut (trunc(frac · 10^d)), as `formatLongitude` writes them.
  const sub = f.decimals ? Math.min(scale - 1, Math.trunc(sp.frac * scale)) : 0
  return { neg: kind === 'arc' && x < 0, sign: sp.sign, deg: kind === 'lon' ? sp.sign * 30 + sp.deg : sp.deg, min: sp.min, sec: sp.sec, sub }
}

const pad2 = (v: number): string => String(v).padStart(2, '0')

export interface AngleOpts {
  /** `dm` drops the seconds (`16°20′`) of the same split; default `dms`. */
  unit?: 'dm' | 'dms'
  kind?: AngleKind
  /** A leading `+` on a positive value (motion, latitude); a negative one always carries U+2212. */
  signed?: boolean
}

/** `23°51′11″`, `6°28′07.77″`, `−0°00′37″`, `16°20′`: an angle under the rule, degrees unpadded, in its numerals. */
export function angleText(x: number, f: AngleFmt = TRUNCATED, o: AngleOpts = {}): string {
  const a = shownAngle(x, f, o.kind ?? 'arc')
  const sgn = a.neg ? '−' : o.signed ? '+' : ''
  const sec = (o.unit ?? 'dms') === 'dm' ? '' : `${pad2(a.sec)}${f.decimals ? `.${String(a.sub).padStart(f.decimals, '0')}` : ''}″`
  return toNumerals(`${sgn}${a.deg}°${pad2(a.min)}′${sec}`, f.numerals)
}

/**
 * The spoken form of `angleText` (DESIGN §6: spoken degrees never use °′″): `23 degrees 51 minutes 11 seconds`,
 * `6 degrees 28 minutes 7.77 seconds`, `minus 0 degrees 0 minutes 37 seconds`. The same split, so the two never
 * disagree; a unit is singular for exactly 1. Its digits are the rule's numerals, as `angleText`'s (display §4.4,
 * INSTRUMENTS §1.10; SCOPE C173(a): it wrote Latin digits under every setting): `६ degrees २८ minutes`.
 */
export function angleSpoken(x: number, f: AngleFmt = TRUNCATED, o: AngleOpts = {}): string {
  const a = shownAngle(x, f, o.kind ?? 'arc')
  const said = (v: number | string, w: string): string => `${v} ${w}${v === 1 ? '' : 's'}`
  const parts = [said(a.deg, 'degree'), said(a.min, 'minute')]
  if ((o.unit ?? 'dms') === 'dms') parts.push(said(f.decimals ? `${a.sec}.${String(a.sub).padStart(f.decimals, '0')}` : a.sec, 'second'))
  return toNumerals(`${a.neg ? 'minus ' : o.signed ? 'plus ' : ''}${parts.join(' ')}`, f.numerals)
}

/** The sign a longitude is written in under the rule (KEEP_SIGN: the engine's sign; for a cusp, the one its degrees show in). */
export function shownSign(lon: number, f: AngleFmt = TRUNCATED): number {
  return shownAngle(lon, f, 'inSign').sign
}

/** An angle as the integer count of the smallest unit the view shows of it (a second, or a tenth / hundredth of one). */
export function angleUnits(x: number, f: AngleFmt = TRUNCATED, kind: AngleKind = 'arc'): number {
  const a = shownAngle(x, f, kind)
  const u = ((a.deg * 60 + a.min) * 60 + a.sec) * 10 ** f.decimals + a.sub
  return a.neg ? -u : u
}

/**
 * A latitude as written (the inspector's Latitude row): its sign and its side of the ecliptic follow the figure as shown
 * under the rule, not the raw value, so one that shows as `0°00′00″` (the Sun's few ten-thousandths of a second, the
 * mean nodes' exact 0) is unsigned and `on` the ecliptic, never `+0°00′00″` north of it.
 */
export function latitudeShown(lat: number, f: AngleFmt = TRUNCATED): { text: string; side: 'north' | 'south' | 'on' } {
  const u = angleUnits(lat, f)
  if (u === 0) return { text: angleText(0, f), side: 'on' }
  return { text: angleText(lat, f, { signed: true }), side: u > 0 ? 'north' : 'south' }
}

/**
 * The words after a latitude's figure, the prototype's (`components.js` inspector: `north of ecliptic`, `south of
 * ecliptic`); a figure of zeros is `on the ecliptic`. The port had added "the" to the sides, and at two decimals on the
 * seconds the row no longer fit its line: `−0°04′48.88″` (78.2 px), its 5 px lead and `south of the ecliptic` (111.7 px)
 * made 194.9 px in the 190 px value column, so every side dropped to a line of its own (cohesion QA).
 */
export const LATITUDE_SIDE_WORDS: Readonly<Record<'north' | 'south' | 'on', string>> = {
  north: 'north of ecliptic',
  south: 'south of ecliptic',
  on: 'on the ecliptic',
}

/**
 * W14: which parts of a graha's Latitude row as written (`latitudeShown` at the display's angle rule) can read otherwise
 * at another birth time of the day: the `figure` where the least and the greatest latitude over the window (the
 * engine's unknown-time arc, UT-8 `latLo`, `latHi`) written at the same rule differ, the `side` words (`north of
 * ecliptic`, `on the ecliptic`, `south of ecliptic`) where their sides differ. The rule only truncates or rounds, so it
 * never decreases with the value: two ends that read alike hold every latitude between them alike, a latitude that
 * turns inside the window included (the engine's range takes in the turn). On Chennai 16 March 1980 the Sun's −0.1872″
 * … −0.0518″ reads `0°00′00″ on the ecliptic` at the second (certain) and `−0°00′00.18″` … `−0°00′00.05″ south of
 * ecliptic` at two decimals (the figure varies, the side does not); Jupiter's +1°19′01.1″ … +1°19′03.4″ varies in its
 * figure at the second, north all day. Presentation only (D24): the engine gives the range, the comparison is of two
 * formatted figures. Without a range (the renderer mock, `mock/engineLite.ts`) the row is the working moment's: both.
 */
export function latitudeVaries(arc: Pick<GrahaArc, 'latLo' | 'latHi'> | undefined, f: AngleFmt = TRUNCATED): { figure: boolean; side: boolean } {
  if (arc?.latLo === undefined || arc.latHi === undefined) return { figure: true, side: true }
  const lo = latitudeShown(arc.latLo, f)
  const hi = latitudeShown(arc.latHi, f)
  return { figure: lo.text !== hi.text, side: lo.side !== hi.side }
}

/** The rule in words, for a column's `title`: `truncated to the second`, `truncated to 0.01″`, `rounded to the second`. */
export function angleRuleWords(f: AngleFmt): string {
  if (f.rounding === 'round-sec-keep-sign') return 'rounded to the second'
  return f.decimals ? `truncated to ${f.decimals === 1 ? '0.1' : '0.01'}″` : 'truncated to the second'
}

/** A graha's name without its parenthesised alias (`Guru (Bṛhaspati)` → `Guru`); the title keeps the full name. */
export function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)$/, '')
}

/**
 * The Grahas table's name for a row: a graha's in the label mode, short (`Jupiter`, `Guru`, `गुरु`); the Lagna's is
 * the term itself in every mode (`Lagna`, Devanagari `लग्न`), as the legend (`As Lagna`), the chart header and the
 * inspector write it, so one point never carries two names on one screen (English mode's `Ascendant` goes in the row's
 * title). English mode writes `Rāhu` (never the unmarked `Rahu`) and `Ketu` in IAST, as the inspector's hero and the
 * Dashas view do. Returned with the mode it is written in, for its script tag.
 */
export function grahaCellName(p: PointId, mode: LabelMode): { text: string; mode: LabelMode } {
  if (p === 'As') return mode === 'hi' ? { text: POINT_NAMES.As.devanagari, mode: 'hi' } : { text: POINT_NAMES.As.iast, mode: 'iast' }
  const n = POINT_NAMES[p]
  if (mode !== 'en') return { text: shortName(mode === 'hi' ? n.devanagari : n.iast), mode }
  // English names a graha in English where it has an English name; where the English is only the IAST without its
  // marks (Rāhu, Ketu) the row writes the IAST (model/names `pointEnglish`), tagged as IAST
  const en = pointEnglish(p)
  return { text: shortName(en), mode: en === n.iast ? 'iast' : 'en' }
}

/**
 * The script of a nakṣatra name as `model/names` `nakshatraName` writes it under the display's name style (display
 * §2.3), for its `lang` tag and face: the names module's own rule (`nakshatraNameMode`), so the tag can never drift
 * from the spelling. Every nakṣatra the Overview and its inspector name goes through it, so a name never wears another
 * script's tag (the Settings view sets the name style apart from the label script: `devanagari` names beside Latin
 * labels).
 */
export function nakshatraMode(d: Pick<DisplaySettings, 'nakshatra' | 'labels'>): LabelMode {
  return nakshatraNameMode(d)
}

// ---------------------------------------------------------------------------------------------------
// The inspector's hint with nothing focused, by view
// ---------------------------------------------------------------------------------------------------

/** One run of a hint: plain chrome, or a Sanskrit word (`sa`, rendered with `lang="sa-Latn"`). */
export type HintRun = string | { readonly sa: string }

/**
 * How to focus something in the view that shows (the shell's active section), for the inspector's empty state: only
 * what that view offers. Overview: grahas and bhāvas in its charts and the Grahas table. Vargas: the varga charts
 * (a house of a varga is its rāśi). Daśā: the period tree (the lanes follow the focus; they take no clicks), `Now` and
 * the view bar's Sibling and Level keys, which start from the running period when nothing is focused. Transit: the
 * natal grahas in the chart and on the nakṣatra wheel. Strength (and its Aṣṭakavarga tab): the graha cells of its
 * tables. Jaimini: its graha and rāśi buttons and its two charts. Pañcāṅga: the Orrery's cells, selected on its dial or
 * in its limb list and named in the inspector's `Selected cell` section (SCOPE C70; it said nothing there takes the
 * focus beside the section naming the cell just selected). Each is a sentence without its full stop; `noFocusHint`
 * ends it.
 */
const NO_FOCUS_OWN: Readonly<Record<SectionId, readonly HintRun[]>> = {
  overview: ['Select a ', { sa: 'graha' }, ' or a ', { sa: 'bhāva' }, ' in a chart or the table'],
  vargas: ['Select a ', { sa: 'graha' }, ' or a ', { sa: 'rāśi' }, ' in a varga chart'],
  dashas: ['Select a period in the tree, or start from Now and step with the Sibling and Level keys. The lanes follow the period in focus'],
  transits: ['Select a natal ', { sa: 'graha' }, ' in the chart or on the ', { sa: 'nakṣatra' }, ' wheel'],
  strength: ['Select a ', { sa: 'graha' }, ' in a table'],
  yogas: ['Select a ', { sa: 'graha' }, ' in a yoga’s Grahas row or in the functional natures'],
  jaimini: ['Select a ', { sa: 'graha' }, ' or a ', { sa: 'rāśi' }, ' in a table or a chart'],
  panchanga: ['Select a cell on the dial or a row of the limb list: Selected cell names it'],
}

/**
 * The Yogas view with the Yoga Figures card shown in column 2 (its `Yoga detail` segment on the figure, the card
 * expanded): the figure's chart takes a graha, and no yoga's Grahas row is on the screen (W9, U3.md Nothing focused).
 */
const YOGA_FIGURE_OWN: readonly HintRun[] = ['Select a ', { sa: 'graha' }, ' in the figure’s chart or in the functional natures']

/** The time bar's ← → (shell TimeBar), which focus the previous or next daśā change, after "step through". */
const TIME_BAR_ARROWS: readonly HintRun[] = [{ sa: 'daśā' }, ' changes with the time bar’s arrows.']

/**
 * The inspector's empty-state hint over `section` (W9: it never points at a control that is disabled or absent).
 * `steps`: the time bar's arrows step to a daśā change, the predicate the bar itself uses for them (shell/timeline
 * `barDashaState(chart).kind === 'known'`; with the birth time unknown both arrows are aria-disabled). Every view but
 * the Daśā view, whose own keys step through its periods, then adds them: `, or step through daśā changes with the time
 * bar's arrows.` (the Pañcāṅga view, whose cell selection is the Orrery's and not a focus, as a sentence of its own);
 * without them the view's own advice stands alone. `yogaFigure`: the Yogas view shows its Yoga Figures card
 * (`YOGA_FIGURE_OWN`).
 */
export function noFocusHint(section: SectionId, steps: boolean, yogaFigure = false): readonly HintRun[] {
  const own = section === 'yogas' && yogaFigure ? YOGA_FIGURE_OWN : NO_FOCUS_OWN[section]
  if (!steps || section === 'dashas') return [...own, '.']
  return [...own, section === 'panchanga' ? '. Step through ' : ', or step through ', ...TIME_BAR_ARROWS]
}

/** A hint's words as one string (tests; an accessible name). */
export function hintText(runs: readonly HintRun[]): string {
  return runs.map((r) => (typeof r === 'string' ? r : r.sa)).join('')
}

/** The human name of a bhāva system (the chalit's), for titles and the inspector. */
export function chalitSystemName(system: string): string {
  switch (system) {
    case 'sripati':
      return 'Śrīpati'
    case 'equalMadhya':
      return 'equal houses from the madhya'
    case 'placidus':
      return 'Placidus'
    case 'porphyry':
      return 'Porphyry'
    default:
      return 'bhāva system'
  }
}

/**
 * The system whose cusps a bhāva record actually holds: Swiss Ephemeris falls back to Porphyry where the requested
 * system is undefined (Placidus inside the polar circles, astro-core §5.4), and the record keeps the requested
 * `system` with `fallbackToPorphyry` set. Naming the requested system there would label Porphyry cusps "Placidus".
 * In the engine's words (its HOUSES_POLAR_FALLBACK note: "Placidus cusps are not computed beyond the polar circle —
 * Porphyry shown"), never "undefined" in what a reader sees (W4): `Porphyry (Placidus not computed beyond the polar
 * circle)`.
 */
export function bhavaSystemLabel(system: BhavaSystem, fallbackToPorphyry: boolean): string {
  return fallbackToPorphyry ? `Porphyry (${chalitSystemName(system)} not computed beyond the polar circle)` : chalitSystemName(system)
}

/**
 * The chalit's system name. The chalit record carries no fallback flag of its own; when it uses the same system as the
 * bhāva cusps (`houses.bhava`), that record's flag applies to it too.
 */
export function chalitSystemLabel(chart: ChartResult): string {
  const c = chart.houses.chalit
  const b = chart.houses.bhava
  return bhavaSystemLabel(c.system, c.system === b.system && b.fallbackToPorphyry)
}

// ---------------------------------------------------------------------------------------------------
// Display spellings keyed by the engine's value (the engine's names are ASCII; plan-final D24: a lookup)
// ---------------------------------------------------------------------------------------------------

interface Spelled {
  iast: string
  deva: string
}

/**
 * The 60 Ṣaṣṭyaṃśa names of vargas §5.1 (BPHS 6.33–41, Santhanam's list, the engine's `SHASHTIAMSA_NAMES`) in IAST and
 * Devanagari, by the engine's `number` (1..60, the name's index in the odd-sign list; the engine has already applied
 * the even-sign reversal and `natureSource`). The anusvāra is ṃ (SCOPE: IAST spelling).
 */
export const SHASHTIAMSA_SPELLED: readonly Spelled[] = [
  { iast: 'Ghora', deva: 'घोर' },
  { iast: 'Rākṣasa', deva: 'राक्षस' },
  { iast: 'Deva', deva: 'देव' },
  { iast: 'Kubera', deva: 'कुबेर' },
  { iast: 'Yakṣa', deva: 'यक्ष' },
  { iast: 'Kinnara', deva: 'किन्नर' },
  { iast: 'Bhraṣṭa', deva: 'भ्रष्ट' },
  { iast: 'Kulaghna', deva: 'कुलघ्न' },
  { iast: 'Garala', deva: 'गरल' },
  { iast: 'Vahni', deva: 'वह्नि' },
  { iast: 'Māyā', deva: 'माया' },
  { iast: 'Purīṣaka', deva: 'पुरीषक' },
  { iast: 'Apāṃpati', deva: 'अपांपति' },
  { iast: 'Marutvān', deva: 'मरुत्वान्' },
  { iast: 'Kāla', deva: 'काल' },
  { iast: 'Sarpa', deva: 'सर्प' },
  { iast: 'Amṛta', deva: 'अमृत' },
  { iast: 'Indu', deva: 'इन्दु' },
  { iast: 'Mṛdu', deva: 'मृदु' },
  { iast: 'Komala', deva: 'कोमल' },
  { iast: 'Heramba', deva: 'हेरम्ब' },
  { iast: 'Brahmā', deva: 'ब्रह्मा' },
  { iast: 'Viṣṇu', deva: 'विष्णु' },
  { iast: 'Maheśvara', deva: 'महेश्वर' },
  { iast: 'Deva', deva: 'देव' },
  { iast: 'Ārdra', deva: 'आर्द्र' },
  { iast: 'Kalināśa', deva: 'कलिनाश' },
  { iast: 'Kṣitīśa', deva: 'क्षितीश' },
  { iast: 'Kamalākara', deva: 'कमलाकर' },
  { iast: 'Gulika', deva: 'गुलिक' },
  { iast: 'Mṛtyu', deva: 'मृत्यु' },
  { iast: 'Kāla', deva: 'काल' },
  { iast: 'Dāvāgni', deva: 'दावाग्नि' },
  { iast: 'Ghora', deva: 'घोर' },
  { iast: 'Yama', deva: 'यम' },
  { iast: 'Kaṇṭaka', deva: 'कण्टक' },
  { iast: 'Sudhā', deva: 'सुधा' },
  { iast: 'Amṛta', deva: 'अमृत' },
  { iast: 'Pūrṇacandra', deva: 'पूर्णचन्द्र' },
  { iast: 'Viṣadagdha', deva: 'विषदग्ध' },
  { iast: 'Kulanāśa', deva: 'कुलनाश' },
  { iast: 'Vaṃśakṣaya', deva: 'वंशक्षय' },
  { iast: 'Utpāta', deva: 'उत्पात' },
  { iast: 'Kāla', deva: 'काल' },
  { iast: 'Saumya', deva: 'सौम्य' },
  { iast: 'Komala', deva: 'कोमल' },
  { iast: 'Śītala', deva: 'शीतल' },
  { iast: 'Karāladaṃṣṭra', deva: 'करालदंष्ट्र' },
  { iast: 'Candramukhī', deva: 'चन्द्रमुखी' },
  { iast: 'Pravīṇa', deva: 'प्रवीण' },
  { iast: 'Kālapāvaka', deva: 'कालपावक' },
  { iast: 'Daṇḍāyudha', deva: 'दण्डायुध' },
  { iast: 'Nirmala', deva: 'निर्मल' },
  { iast: 'Saumya', deva: 'सौम्य' },
  { iast: 'Krūra', deva: 'क्रूर' },
  { iast: 'Atiśītala', deva: 'अतिशीतल' },
  { iast: 'Amṛta', deva: 'अमृत' },
  { iast: 'Payodhi', deva: 'पयोधि' },
  { iast: 'Bhramaṇa', deva: 'भ्रमण' },
  { iast: 'Candrarekhā (Indurekhā)', deva: 'चन्द्ररेखा (इन्दुरेखा)' },
]

/** A D60 name in the label mode: English mode keeps the engine's own spelling (`Apampathi`), as it does for nakṣatras. */
export function shashtiamsaName(d60: ShashtiamsaInfo, mode: LabelMode): string {
  const s = SHASHTIAMSA_SPELLED[d60.number - 1]
  if (!s || mode === 'en') return d60.name
  return mode === 'hi' ? s.deva : s.iast
}

/** The 60 saṃvatsara names of panchanga §13.2 (`SAMVATSARA_NAMES`, index 0 = Prabhava) in IAST and Devanagari. */
export const SAMVATSARA_SPELLED: readonly Spelled[] = [
  { iast: 'Prabhava', deva: 'प्रभव' },
  { iast: 'Vibhava', deva: 'विभव' },
  { iast: 'Śukla', deva: 'शुक्ल' },
  { iast: 'Pramoda', deva: 'प्रमोद' },
  { iast: 'Prajāpati', deva: 'प्रजापति' },
  { iast: 'Āṅgirasa', deva: 'आङ्गिरस' },
  { iast: 'Śrīmukha', deva: 'श्रीमुख' },
  { iast: 'Bhāva', deva: 'भाव' },
  { iast: 'Yuva', deva: 'युव' },
  { iast: 'Dhātṛ', deva: 'धातृ' },
  { iast: 'Īśvara', deva: 'ईश्वर' },
  { iast: 'Bahudhānya', deva: 'बहुधान्य' },
  { iast: 'Pramāthī', deva: 'प्रमाथी' },
  { iast: 'Vikrama', deva: 'विक्रम' },
  { iast: 'Vṛṣa', deva: 'वृष' },
  { iast: 'Citrabhānu', deva: 'चित्रभानु' },
  { iast: 'Svabhānu', deva: 'स्वभानु' },
  { iast: 'Tāraṇa', deva: 'तारण' },
  { iast: 'Pārthiva', deva: 'पार्थिव' },
  { iast: 'Vyaya', deva: 'व्यय' },
  { iast: 'Sarvajit', deva: 'सर्वजित्' },
  { iast: 'Sarvadhārī', deva: 'सर्वधारी' },
  { iast: 'Virodhī', deva: 'विरोधी' },
  { iast: 'Vikṛti', deva: 'विकृति' },
  { iast: 'Khara', deva: 'खर' },
  { iast: 'Nandana', deva: 'नन्दन' },
  { iast: 'Vijaya', deva: 'विजय' },
  { iast: 'Jaya', deva: 'जय' },
  { iast: 'Manmatha', deva: 'मन्मथ' },
  { iast: 'Durmukhī', deva: 'दुर्मुखी' },
  { iast: 'Hevilambī', deva: 'हेविलम्बी' },
  { iast: 'Vilambī', deva: 'विलम्बी' },
  { iast: 'Vikārī', deva: 'विकारी' },
  { iast: 'Śārvarī', deva: 'शार्वरी' },
  { iast: 'Plava', deva: 'प्लव' },
  { iast: 'Śubhakṛt', deva: 'शुभकृत्' },
  { iast: 'Śobhakṛt', deva: 'शोभकृत्' },
  { iast: 'Krodhī', deva: 'क्रोधी' },
  { iast: 'Viśvāvasu', deva: 'विश्वावसु' },
  { iast: 'Parābhava', deva: 'पराभव' },
  { iast: 'Plavaṅga', deva: 'प्लवङ्ग' },
  { iast: 'Kīlaka', deva: 'कीलक' },
  { iast: 'Saumya', deva: 'सौम्य' },
  { iast: 'Sādhāraṇa', deva: 'साधारण' },
  { iast: 'Virodhikṛt', deva: 'विरोधिकृत्' },
  { iast: 'Paridhāvī', deva: 'परिधावी' },
  { iast: 'Pramādīca', deva: 'प्रमादीच' },
  { iast: 'Ānanda', deva: 'आनन्द' },
  { iast: 'Rākṣasa', deva: 'राक्षस' },
  { iast: 'Nala', deva: 'नल' },
  { iast: 'Piṅgala', deva: 'पिङ्गल' },
  { iast: 'Kālayukta', deva: 'कालयुक्त' },
  { iast: 'Siddhārthī', deva: 'सिद्धार्थी' },
  { iast: 'Raudra', deva: 'रौद्र' },
  { iast: 'Durmati', deva: 'दुर्मति' },
  { iast: 'Dundubhi', deva: 'दुन्दुभि' },
  { iast: 'Rudhirodgārī', deva: 'रुधिरोद्गारी' },
  { iast: 'Raktākṣī', deva: 'रक्ताक्षी' },
  { iast: 'Krodhana', deva: 'क्रोधन' },
  { iast: 'Akṣaya', deva: 'अक्षय' },
]

export type Era = 'shaka' | 'vikrama' | 'kali'

/**
 * The eras a year is counted in (panchanga §13.1: Śaka, Vikrama saṃvat, Kali), Sanskrit proper names. In a value they
 * are written in the names module's Sanskrit mode like the reckoning beside them (`विक्रम 2036 चैत्रादि`, never
 * `Vikrama 2036 चैत्रादि`); a kv key (the Pañcāṅga view's `Śaka` row) stays the UI's IAST vocabulary in every mode.
 */
export const ERA_SPELLED: Readonly<Record<Era, Spelled>> = {
  shaka: { iast: 'Śaka', deva: 'शक' },
  vikrama: { iast: 'Vikrama', deva: 'विक्रम' },
  kali: { iast: 'Kali', deva: 'कलि' },
}

/** An era's name in a value: Devanagari in the Devanagari mode, IAST in the English and IAST modes (`sanskritMode`). */
export function eraName(era: Era, mode: LabelMode): string {
  const s = ERA_SPELLED[era]
  return sanskritMode(mode) === 'hi' ? s.deva : s.iast
}

/** A saṃvatsara name (engine index 0..59) in the label mode; English mode keeps the spec's own spelling. */
export function samvatsaraName(index: number, mode: LabelMode): string {
  const s = SAMVATSARA_SPELLED[index]
  if (!s || mode === 'en') return SAMVATSARA_NAMES[index] ?? String(index + 1)
  return mode === 'hi' ? s.deva : s.iast
}

// ---------------------------------------------------------------------------------------------------
// S1: the unknown birth time, the flags, the special points and the birth-time sensitivity (formatting and lookups of
// the engine's results only, D24; plan-final §6 S1)
// ---------------------------------------------------------------------------------------------------

/** What a screen reader hears after a fact the unknown birth time decides (the Vargas view's words). */
export const VARIES_SR = ', varies with birth time'

/** The title of a value the unknown birth time decides (the Jaimini view's VariesTag words). */
export const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'

/** The Vedic-day events a `SUNRISE_POLAR` note lists in `data.missing` (astro-core §6.4.3), as its message words them. */
const POLAR_EVENT_WORDS: Readonly<Record<'sunrise' | 'sunset', string>> = { sunrise: 'sunrise', sunset: 'sunset' }

/**
 * Why the birth pañcāṅga has no sunrise or no sunset (its Vāra, Sunrise and Sunset rows), in the engine's words (W4: no
 * fixed renderer copy of the polar text): the first `SUNRISE_POLAR` note of the birth's Vedic day that lists the event
 * in `data.missing` and words it in its message, the birth pañcāṅga's own note first (panchanga §7, `this Vedic day
 * has no sunrise at this place`), then the other modules' notes of the same day (a day with its sunrise and no sunset
 * is named only there: jaimini-misc §9.4, strength §B3.0, `no sunset or next sunrise at this place`). `text` is the
 * clause for the row's own event (`no sunrise at this place`, `no sunset at this place`), `title` the note's whole
 * sentence. Null when no note lists the event: a day without its sunrise has no sunset of its own, and no row states it.
 */
export function polarEventText(chart: Pick<ChartResult, 'warnings'>, event: 'sunrise' | 'sunset'): { text: string; title: string } | null {
  const notes = chart.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
  const own = notes.filter((w) => w.source.startsWith('panchanga §7'))
  const word = POLAR_EVENT_WORDS[event]
  for (const w of [...own, ...notes.filter((x) => !own.includes(x))]) {
    if (!String(w.data?.missing ?? '').split(',').includes(event)) continue
    // the message's clause names the event among the missing ones (`no sunset or next sunrise at this place`)
    const clause = /\bno ([^:.()]+?) at this place\b/.exec(w.message)?.[1]
    if (clause === undefined || !clause.split(/, | or /).includes(word)) continue
    return { text: `no ${word} at this place`, title: w.message }
  }
  return null
}

/** Whether the engine marks `key` as decided by the unknown birth time (unknown-time UT-7, `chart.indeterminate`). */
export function factVaries(chart: Pick<ChartResult, 'indeterminate'>, key: string): boolean {
  return chart.indeterminate?.includes(key) === true
}

/** The Grahas table's columns (PlanetTable `COLS` keys). */
export type TableColumn = 'graha' | 'rasi' | 'lon' | 'nak' | 'lord' | 'bhava' | 'dig' | 'state' | 'karaka' | 'owns' | 'd9' | 'mot'

/**
 * The engine's indeterminate keys (UT-7) behind a Grahas-table cell, each the key of the fact the cell SHOWS (never a
 * wider record's): the Lagna's sign, nakṣatra and longitude are the `lagna`, its D9 `vargas.D9.As`; a graha's sign,
 * nakṣatra and pāda its `bodies.<P>.*`, its bhāva and owned bhāvas the `houses`, its kāraka the `karakas`. The Dignity
 * cell shows the D1 dignity (`dignity.dignity[P]`, which is `vargas.D1.<P>.dignity.display`: the same value), so its key
 * is `vargas.D1.<P>.dignity`, not the whole `dignity` record (flagged whenever any graha changes sign: Sa crossing Vi → Le
 * greyed every graha's certain Sama). The D9 cell shows the D9 sign only, so `vargas.D9.<P>` (not the D9 dignity, which
 * the inspector's D9 row writes and greys by its own key). The State cell's keys are its tags' (`stateTagVaryKeys`),
 * each the graha's own (its motion, vargottama, combust flag and yuddha entries). The Lagna's bhāva is 1 at every birth
 * time. The longitude and the daily motion are continuous: `cellVaries`.
 */
export function cellVaryKeys(p: PointId, col: TableColumn): readonly string[] {
  if (p === 'As') return col === 'rasi' || col === 'lon' || col === 'nak' || col === 'lord' ? ['lagna'] : col === 'd9' ? ['vargas.D9.As'] : []
  switch (col) {
    case 'rasi':
      return [`bodies.${p}.sign`]
    case 'nak':
      return [`bodies.${p}.nakshatra`, `bodies.${p}.pada`]
    case 'lord':
      return [`bodies.${p}.nakshatra`]
    case 'bhava':
    case 'owns':
      return ['houses']
    case 'dig':
      return [`vargas.D1.${p}.dignity`]
    case 'state':
      // the tags a graha can gain or lose, each by its own key (R / St, Vg, C, Yd)
      return [...stateTagVaryKeys(p, 'R'), ...stateTagVaryKeys(p, 'Vg'), ...stateTagVaryKeys(p, 'C'), ...stateTagVaryKeys(p, 'Yd')]
    case 'karaka':
      return ['karakas']
    case 'd9':
      return [`vargas.D9.${p}`]
    default:
      return []
  }
}

/**
 * The engine's indeterminate keys (UT-7.2) behind one State tag, each the graha's own: R and St its motion pair
 * (`bodies.<P>.motion`), Vg its D9 vargottama (`vargas.vargottama.D9.<P>`), C its combust flag
 * (`dignity.combustion.<P>`: listed where the flag changes over the birth day, or under the kālāṃśa measure), Yd its
 * yuddha entries (`dignity.yuddha.<P>`: listed where a pair holding it comes within the orb in the day). Never the whole
 * `dignity` record, which any graha's sign change raises (W8: on Chennai 16 March 1980 it marked a C that may come for
 * Ma, Me, Ju, Ve and Sa, none of which can be combust that day; on 3 March Me's C, combust all day). The chart reads
 * the same key for its C (model/labels `indeterminateOf`), so the table and the chart agree.
 */
export function stateTagVaryKeys(p: PointId, key: StateTagKey): readonly string[] {
  if (key === 'R' || key === 'St') return [`bodies.${p}.motion`]
  if (key === 'Vg') return [`vargas.vargottama.D9.${p}`]
  if (key === 'C') return [`dignity.combustion.${p}`]
  return [`dignity.yuddha.${p}`]
}

/** Whether a State tag the cell shows is one the unknown birth time decides (it may be gone at another birth time). */
export function stateTagVaries(chart: Pick<ChartResult, 'indeterminate' | 'unknownTime'>, p: PointId, key: StateTagKey): boolean {
  return !!chart.unknownTime && stateTagVaryKeys(p, key).some((k) => factVaries(chart, k))
}

/**
 * Whether another birth time may give a graha a State tag it does not show now, each by its own key
 * (`stateTagVaryKeys`): R or St where its motion is open, Vg where its vargottama is, C where its combust flag is, Yd
 * where its yuddha entries are. The engine lists a C or Yd key only for a graha whose flag or war can change (never the
 * Sun or the nodes), so no graha is said to gain one it cannot. The State cell then says so itself (PlanetTable), its
 * shown tags each saying their own.
 */
export function stateTagMayCome(chart: Pick<ChartResult, 'indeterminate' | 'unknownTime'>, p: PointId, shown: readonly StateTagKey[]): boolean {
  if (p === 'As' || !chart.unknownTime) return false
  return (['R', 'St', 'C', 'Yd', 'Vg'] as const).some((k) => !shown.includes(k) && stateTagVaries(chart, p, k))
}

/**
 * Whether a Grahas-table cell states a fact the unknown birth time decides: one of its keys is indeterminate, or it
 * is a longitude or a daily motion (continuous over the day: the working moment's value, the day's range in
 * `unknownTime.arcs`). False on a known-time chart. A cell that shows `—` whatever the birth time states nothing: a
 * node's Owns (the nodes own no sign here, `ownedSigns`), the Kāraka of a graha outside the scheme (every graha the
 * scheme ranks holds a kāraka at every birth time, so one without a kāraka never has one), and with `d` a node's
 * Dignity without `markers.nodesDignity`. The State cell varies when a tag it shows varies or one may come
 * (`stateTagMayCome`): by its graha's own keys for R / St, Vg, C and Yd (the Sun's and the nodes' cells stay certain
 * when another graha changes sign, and so does a graha combust all day).
 *
 * The daily motion (SCOPE C15, the one rule the Grahas table, the inspector and the Gati table read): it varies for
 * every graha but the mean nodes, whose motion holds all day (`core.nodes.type = 'mean'`, a calculation setting, never
 * decided here) and prints as with the time known (INSTRUMENTS T1-08 States). The mean node's speed moves by a few
 * 1e-8° over a day (Swiss Ephemeris through the oracle, Chennai 23 Aug 1987 IST: −0.0529920330° at 00:00, −0.0529920082°
 * at 04:52, −0.0529920413° at 12:00 and 23:59), far below the 1″ (2.8e-4°) it is printed to. A caller that passes no
 * `settings` (a span's facts) is answered for true nodes: varying.
 */
export function cellVaries(
  chart: Pick<ChartResult, 'indeterminate' | 'unknownTime' | 'karakas'> & Partial<Pick<ChartResult, 'settings'>>,
  p: PointId,
  col: TableColumn,
  d?: Pick<DisplaySettings, 'markers'>,
): boolean {
  if (!chart.unknownTime) return false
  if (col === 'lon') return true
  if (col === 'mot') return p !== 'As' && !(isNode(p) && chart.settings?.core.nodes.type === 'mean')
  if (col === 'dig' && d && isNode(p) && !d.markers.nodesDignity) return false
  if (col === 'owns' && isNode(p)) return false
  if (col === 'karaka' && p !== 'As' && chart.karakas.byPlanet[p] === undefined) return false
  return cellVaryKeys(p, col).some((k) => factVaries(chart, k))
}

/**
 * A graha's longitude over the day of an unknown birth time (UT-8: `Cn 16°28′ → Cn 28°23′`, the intake sheet's form),
 * each end the sign's abbreviation and the in-sign degrees under the display's angle rule.
 *
 * - `path`: the graha moves one way all day (no station, `arc.stations` empty): its ends in the order the day runs,
 *   from its longitude at the window's start (`startLon`, U0) to its longitude at its end (`endLon`, U1). The arrow
 *   between them means "from … to", so a retrograde graha reads backwards (Jupiter R `Le 9°12′ → Le 9°05′`) and so do
 *   the mean nodes at every date; the range's low-to-high form wrote their motion the wrong way (U3 QA blocker). For a
 *   direct graha it is the low-to-high form, so the Moon's and the intake's read as before.
 * - `range`: the graha stations on the day (`arc.stations`, the instants its speed changes sign, UT-7.1(a)), so the arc
 *   is not monotone and no one direction is true: the span it covers, low to high (`lo`–`hi`, written with an en dash,
 *   never an arrow), and the station instants, which the page writes on the birth day's clock.
 *
 * On the page the shared SVG arrow goes between a path's ends (Inspector `ArcRange`, as the intake's Live preview draws
 * it): no bundled face has U+2192, and the text arrow fell back to a system face of another weight and baseline
 * (cohesion review).
 */
export type ArcShown = { kind: 'path'; from: string; to: string } | { kind: 'range'; lo: string; hi: string; stations: readonly number[] }

export function arcShown(arc: Pick<GrahaArc, 'startLon' | 'endLon' | 'lo' | 'hi' | 'stations'>, f: AngleFmt, script: 'en' | 'hi'): ArcShown {
  const end = (lon: number): string => {
    const x = ((lon % 360) + 360) % 360
    return `${signAbbr(shownSign(x, f), script)} ${angleText(x, f, { unit: 'dm', kind: 'inSign' })}`
  }
  if (arc.stations.length === 0) return { kind: 'path', from: end(arc.startLon), to: end(arc.endLon) }
  return { kind: 'range', lo: end(arc.lo), hi: end(arc.hi), stations: arc.stations }
}

/**
 * `arcShown` for a `title` only (the system's tooltip face draws U+2192, never the page's fonts): a path joined by the
 * arrow, a range by the en dash with its station instants (`stationAt` writes one on the birth day's clock). Where the
 * two ends print the same, path or range, the one value and `all day` (U3 §3.1 "No noon value"; never `Vi 6°51′–Vi
 * 6°51′`: Jupiter's station day, Chennai 28 May 1981), as the inspector's ArcRange and the table's cell print it.
 */
export function arcText(arc: Pick<GrahaArc, 'startLon' | 'endLon' | 'lo' | 'hi' | 'stations'>, f: AngleFmt, script: 'en' | 'hi', stationAt: (jd: number) => string): string {
  const a = arcShown(arc, f, script)
  if (a.kind === 'path') return a.from === a.to ? `${a.from} all day` : `${a.from} → ${a.to}`
  const span = a.lo === a.hi ? `${a.lo} all day` : `${a.lo}–${a.hi}`
  return `${span}, ${stationWord(a.stations.length)} at ${a.stations.map(stationAt).join(', ')}`
}

/** `station`, or `stations` for more than one (a range's aside: `station at 14:20`). */
export function stationWord(count: number): string {
  return count === 1 ? 'station' : 'stations'
}

/**
 * The engine's indeterminate key for a graha's combustion orb (unknown-time UT-7 `dignity.combustion.<P>.orb`, W8): listed
 * only where the orb itself can change over the birth day (a Mercury or Venus station under
 * `core.combustion.useRetrogradeOrbs`); otherwise the orb is the rule's constant at every hour and is stated plain, even
 * where the combustion record as a whole (`dignity`) varies.
 */
export function orbVaryKey(p: PointId): string {
  return `dignity.combustion.${p}.orb`
}

/**
 * The engine's indeterminate key (UT-7.2) behind one avasthā of the inspector's Avasthā row: each state by its own
 * graha's key of its own scheme, never the row by all of them (W8): `avasthas.baladi.<P>` (P's degree in its sign),
 * `avasthas.jagradadi.<P>`, `avasthas.deeptadi.<P>`. The schemes' record keys (`avasthas.jagradadi`,
 * `avasthas.deeptadi`) say only that SOME graha's state varies: unknown-time UT-7.2 raises one exactly when a graha's
 * own key of that scheme is listed (changed 2026-12-09, Wave 2A close: the Dīptādi record was listed on every
 * unknown-time chart and the Jāgradādi record with the dignity record), so a record never greys a graha whose own state
 * is certain. Chennai 16 March 1980, time unknown, under `bphs45`: the engine lists `avasthas.deeptadi.Su` (the waning
 * Moon may join the Sun in Pi: Dīna or Vikala) and `avasthas.deeptadi.Mo`, no Jāgradādi key, so the Sun's Dīptādi is
 * greyed beside its Bālādi Mṛta (Pi 1°45′–2°45′ all day) and Jāgradādi Svapna, both plain. The Tārā beside them reads
 * `tara.<P>` (the Moon's nakṣatra and P's).
 */
export function avasthaVaryKey(p: PointId, kind: AvasthaFact['kind']): string {
  return `avasthas.${kind}.${p}`
}

/**
 * The engine's indeterminate key for a point's puṣkara-navāṃśa membership (points §6; unknown-time UT-7.2
 * `points.pushkara.<P>`, W8): listed only where P's membership changes over the birth day, so a graha that keeps its
 * navāṃśa all day (the Sun at Pi 1°45′–2°45′) states its puṣkara navāṃśa plain while the Moon's is marked.
 */
export function pushkaraVaryKey(p: PointId): string {
  return `points.pushkara.${p}`
}

/**
 * Whether the engine keys puṣkara membership per point (`points.pushkara.<P>`, `pushkaraVaryKey`). An engine that
 * predates those keys has only the whole special-points record's `points` and the grahas' D9 keys (`pushkaraVaries`
 * reads them); it cannot say which points outside a puṣkara navāṃśa now enter one at other hours. The Lagna's
 * membership changes over every birth day (it crosses a puṣkara navāṃśa within hours), so an engine with the keys lists
 * at least the Lagna's wherever the Lagna is computed.
 */
export function pushkaraKeyed(chart: Pick<ChartResult, 'indeterminate'>): boolean {
  return (chart.indeterminate ?? []).some((k) => k.startsWith('points.pushkara.'))
}

/**
 * Whether the unknown birth time decides P's puṣkara-navāṃśa membership (W8: a fact that cannot vary is never marked).
 * By P's own key where the engine keys membership per point (`pushkaraKeyed`). Otherwise membership is read where the
 * engine records the navāṃśa: points §6 computes it with the same `partIndex` as the D9 chart, and unknown-time UT-7.2
 * keys a graha's D9 sign and part over its arc (`vargas.D9.<P>`), so a graha whose D9 key is not listed keeps one
 * navāṃśa, hence its membership, all day (the Sun at Pi 1°45′–2°45′ and Saturn at Le 29°51′–29°56′ on 16 March 1980,
 * stated plain where the whole special-points record's `points` dotted them). The Lagna, and a graha without a D9
 * position, fall back to `points`. For a graha in a puṣkara navāṃśa the D9 reading is exact, since no two adjacent
 * navāṃśas are both puṣkara (leaving the navāṃśa leaves puṣkara); for one outside, a navāṃśa change can keep it outside
 * (Venus at Ar 16°25′–17°31′ that day), so the Special points row names no joiner from it (Inspector `PointsSection`).
 */
export function pushkaraVaries(chart: Pick<ChartResult, 'indeterminate' | 'unknownTime' | 'vargas'>, p: PointId): boolean {
  if (!chart.unknownTime) return false
  if (pushkaraKeyed(chart)) return factVaries(chart, pushkaraVaryKey(p))
  if (!factVaries(chart, 'points')) return false
  return p !== 'As' && chart.vargas.charts.D9?.positions[p] !== undefined ? factVaries(chart, `vargas.D9.${p}`) : true
}

/**
 * The title of the Special points' Puṣkara aside for the points another birth time brings into a puṣkara navāṃśa
 * (Inspector `PointsSection`, `· As at other birth times`), in ASPECT_MAY_TITLE's form: one rule for every "may come at
 * another hour" aside (U3.md §3.1), marked as the State cell marks a tag it does not show.
 */
export const PUSHKARA_MAY_TITLE = 'The birth time is unknown: at another birth time each point named here is in a puṣkara navāṃśa, which it is not at the working moment.'

/** A yoga the engine counts: present, applicable, and no cancellation applies (the engine's own count, yogas §5.3). */
export function yogaCounted(y: Pick<YogaResultItem, 'present' | 'applicable' | 'cancellations'>): boolean {
  return y.present && y.applicable === true && !y.cancellations.some((c) => c.applies)
}

/**
 * A yoga the flags line names: present and no cancellation applies, at the working moment where the birth time is
 * unknown (yogas §5.3: the count is not stated, "the items are still listed with `present` evaluated at the working
 * moment"). Under a known time every item is applicable, so these are the counted ones (`yogaCounted`).
 */
export function yogaListed(y: Pick<YogaResultItem, 'present' | 'applicable' | 'cancellations'>): boolean {
  return y.present && y.applicable !== false && !y.cancellations.some((c) => c.applies)
}

/** One family of the flags line's yogas (`flagYogas`). */
export interface FlagYoga {
  id: string
  minor: boolean
  /** The family's listed items in the engine's order, each one instance (the Yogas list's row). */
  items: YogaResultItem[]
  /** Each item's grahas, as model/yogas `instanceLabel` names its instance (W1). */
  instances: PlanetId[][]
  /**
   * The engine's unverified flags that qualify the whole family, so its one Unverified tag follows the family's name:
   * every one of two or more instances carries the same flags (a Dhana: the spec flags every dhana item with its pair
   * table, yogas §5.4), or the family is named once without its instances. Empty otherwise.
   */
  familyFlags: YogaFlag[]
  /** Per item, the unverified flags its own tag states, after that instance (`neechabhanga:Ma` cancelled by rule f alone). */
  instanceFlags: YogaFlag[][]
}

const unverifiedFlags = (it: Pick<YogaResultItem, 'flags'>): YogaFlag[] => it.flags.filter((f) => f.startsWith('unverified:'))

/**
 * The flags line's yogas (S1): the present ones, each family once with its instances (`Rāja Mo–Me, Ma–Ju`), in the
 * engine's order, the Yogas list's (W17: one order on both surfaces; a minor one, Budhāditya, keeps its place and is
 * marked `minor`, never moved to the end); [] when none is listed. No scores (core@1 grades nothing, yogas §11 Q14).
 * Where the birth time is unknown the engine states no count (`presentCount` null) and lists each item with `present`
 * at the working moment (yogas §5.3); the line names only the items it decides over the whole birth day: present
 * (`yogaListed`) and not open (`!presenceVaries`, yogas §4.1), so each is stated in plain ink, a fact of every birth
 * time (W17). The others are no fact of the chart: the line ends in one `undetermined` for them (`yogasUndetermined`),
 * never a dotted list of the working moment's yogas, which named a Rāja the Lagna decides as if it were the chart's.
 * On 16 March 1980 Ubhayacarī (Venus in Ar and Mercury in Aq flank the Sun in Pi all day) is the one listed; the Rāja,
 * Dhana and parivartana instances the Lagna decides are left to `undetermined`. An instance is named as the Yogas
 * list names its row, through the one formatter (model/yogas `instanceLabel`, W1: `raja:Ma-Ve` ⇒ Ma–Ve,
 * `neechabhanga:Ma` ⇒ Ma, the debilitated graha), never by the rule's participants: those of a nīcabhaṅga include the
 * grahas that cancel it, and the flags read `Nīcabhaṅga Mo–Ma–Ve, Mo–Ma–Ju–Sa` beside the list's `Nīcabhaṅga Mo` and
 * `Nīcabhaṅga Ma` (cohesion review). An instance the engine flags unverified carries the shared Unverified tag, as its
 * list row does (W6), beside what it qualifies: the family's name when every instance shares it (`familyFlags`), else
 * the instance (`instanceFlags`), so a tag never sits where it could be read as the last instance's alone.
 */
export function flagYogas(chart: Pick<ChartResult, 'yogas'>): FlagYoga[] {
  const y = chart.yogas
  if (!y) return []
  const out: FlagYoga[] = []
  for (const it of y.yogas) {
    if (!yogaListed(it) || presenceVaries(it)) continue
    const inst = instanceLabel(it, 'iast').grahas
    const at = out.find((o) => o.id === it.id)
    if (at) {
      at.items.push(it)
      at.instances.push(inst)
    } else out.push({ id: it.id, minor: it.minor, items: [it], instances: [inst], familyFlags: [], instanceFlags: [] })
  }
  for (const f of out) {
    const each = f.items.map(unverifiedFlags)
    const same = each.every((x) => x.join() === each[0]!.join())
    const whole = !yogaPerInstance(f.id) ? [...new Set(each.flat())] : f.items.length > 1 && same ? each[0]! : []
    f.familyFlags = whole
    f.instanceFlags = whole.length > 0 || !yogaPerInstance(f.id) ? each.map(() => []) : each
  }
  return out
}

/**
 * Whether the flags line ends in `undetermined` (W17): the engine says some item's outcome changes over the birth day
 * (model/yogas `presenceVaries`: an item present at the working moment that may be absent at another birth time, or
 * one absent there that may be present), so the yogas the line does not list are a fact the birth time decides. Never
 * on a known time (every item applicable). Where the engine decides every item over the whole day the line is complete:
 * the listed items, or the plain `—` where none is present (W8: a fact that cannot vary is never marked).
 */
export function yogasUndetermined(chart: Pick<ChartResult, 'yogas'>): boolean {
  return chart.yogas?.yogas.some(presenceVaries) === true
}

/** The title of an Unverified tag for yoga flags: `Unverified: ` and each flag's sentence (model/yogas `FLAG_SENTENCES`). */
export function yogaFlagsTitle(flags: readonly YogaFlag[]): string {
  return `Unverified: ${flags.map((f) => FLAG_SENTENCES[f]).join(' ')}`
}

/** Whether a yoga family is named per instance (Rāja Ma–Ve, Nīcabhaṅga Su; S2 §6.1): it has more than one form. */
export function yogaPerInstance(id: string): boolean {
  return id === 'raja' || id === 'dhana' || id === 'neechabhanga' || id.startsWith('parivartana.')
}

/** Kuja doṣa from one reference point, in words (S1 flags line; no score, no grade). */
export type KujaState = 'present' | 'cancelled' | 'cancelVaries' | 'absent' | 'undetermined'

/** The Kuja reading from each reference point the engine checked (Lagna, Moon, Venus), as the engine states it. */
export function kujaRows(k: KujaResult | undefined): { ref: KujaResult['references'][number]; state: KujaState; houses: number[]; cancelledBy: string[] }[] {
  if (!k) return []
  return k.references.map((ref) => {
    const r = k.byReference[ref]
    const state: KujaState = !r || k.unavailable.includes(ref) || r.inSet === null ? 'undetermined' : !r.inSet ? 'absent' : r.cancelled === null ? 'cancelVaries' : r.cancelled ? 'cancelled' : 'present'
    return { ref, state, houses: r?.houses ?? [], cancelledBy: r?.cancelledBy ?? [] }
  })
}

/** Whether a Kuja reading is one the birth time decides (the engine's three-valued `inSet` or `cancelled` is open). */
export function kujaVaries(state: KujaState): boolean {
  return state === 'undetermined' || state === 'cancelVaries'
}

export const KUJA_STATE_WORDS: Readonly<Record<KujaState, string>> = {
  present: 'present',
  cancelled: 'present, cancelled',
  cancelVaries: 'present; cancelled at some birth times',
  absent: 'not present',
  undetermined: 'undetermined',
}

/**
 * The functional flags in functional §2.9's order and words (S2's natures table writes the same), each a Sanskrit term
 * written in the label mode's Sanskrit script (`roleWord`: IAST in the English and IAST modes, Devanagari in the
 * Devanagari mode, beside the Devanagari yoga names and graha abbreviations of the same block); the title is English.
 */
export const FUNCTIONAL_FLAGS: readonly { key: keyof FunctionalPlanet['flags']; word: string; deva: string; title: string }[] = [
  { key: 'yogakaraka', word: 'Yogakāraka', deva: 'योगकारक', title: 'Lord of a kendra and a trikoṇa (BPHS 34.13)' },
  { key: 'rajayogaKaraka', word: 'Rājayoga-kāraka', deva: 'राजयोगकारक', title: 'Named a yoga-giver for this Lagna (BPHS 34)' },
  { key: 'maraka', word: 'Māraka', deva: 'मारक', title: 'Lord of the 2nd or the 7th, or named a killer (BPHS 34)' },
  { key: 'badhaka', word: 'Bādhaka', deva: 'बाधक', title: 'Lord of the bādhaka house: the 11th for a movable Lagna, the 9th for a fixed, the 7th for a dual' },
  { key: 'kendradhipati', word: 'Kendrādhipatya doṣa', deva: 'केन्द्राधिपत्य दोष', title: 'A natural benefic owning a kendra (BPHS 34.10)' },
]

/** A functional flag's word in the label mode's Sanskrit script (`sanskritMode`): `Māraka`, `मारक`. */
export function roleWord(f: Pick<(typeof FUNCTIONAL_FLAGS)[number], 'word' | 'deva'>, mode: LabelMode): string {
  return sanskritMode(mode) === 'hi' ? f.deva : f.word
}

/** functional §2.9 verdict words. */
export const VERDICT_WORDS: Readonly<Record<FunctionalPlanet['verdict'], string>> = {
  auspicious: 'Auspicious',
  slightlyAuspicious: 'Slightly auspicious',
  neutral: 'Neutral',
  malefic: 'Malefic',
}

/** A graha's functional role flags (functional §2.9 words), in order; [] for the Lagna, the nodes and an unknown time. */
export function functionalRoles(chart: Pick<ChartResult, 'functional'>, p: PointId): (typeof FUNCTIONAL_FLAGS)[number][] {
  const r = p === 'As' ? undefined : chart.functional?.byPlanet[p as PlanetId]
  if (!r) return []
  return FUNCTIONAL_FLAGS.filter((f) => r.flags[f.key])
}

/** The flags line's role chips: each flag with the grahas that carry it, in graha order (S1: the chart's role-holders). */
export function functionalChips(chart: Pick<ChartResult, 'functional'>): { flag: (typeof FUNCTIONAL_FLAGS)[number]; grahas: PlanetId[] }[] {
  const fn = chart.functional
  if (!fn) return []
  return FUNCTIONAL_FLAGS.map((flag) => ({ flag, grahas: (POINT_IDS.filter((p) => p !== 'As') as PlanetId[]).filter((p) => fn.byPlanet[p]?.flags[flag.key] === true) })).filter((c) => c.grahas.length > 0)
}

/** The sensitivity strip's rows (S1, astro-core §1.4): the D1, D9 and D10 Lagna facts the engine reported, in that order. */
export const STRIP_VARGAS: readonly VargaKey[] = ['D1', 'D9', 'D10']

export function stripFacts(chart: Pick<ChartResult, 'sensitivity'>): SensitivityFact[] {
  const s = chart.sensitivity
  if (!s || !s.lagnaComputed) return []
  return STRIP_VARGAS.flatMap((v) => s.facts.filter((f) => f.fact === 'lagna' && f.varga === v))
}

/**
 * The strip's head note: the window and where it comes from, in the chart banner's word (W9; DESIGN.md "one word for
 * one thing"): `assumed ±5 min` where the chart records no accuracy and the window is the Settings default
 * (`uncertaintySource` `settings`, the banner's "the assumed ±5 min birth-time uncertainty"), `recorded ±15 min` where the
 * chart records its own, `exact time` for a window of none (the intake head's words). `u` is the window as
 * model/intakeView `uncertaintyText` writes it.
 */
export function stripHead(s: Pick<SensitivityResult, 'uncertaintySec' | 'uncertaintySource'>, u: string): string {
  if (s.uncertaintySec === 0) return 'exact time'
  return `${s.uncertaintySource === 'settings' ? 'assumed' : 'recorded'} ${u}`
}

/**
 * A strip row's status in words (the engine's §1.4.3 status): `holds over ±5 min` (no change inside the window),
 * `changes within ±5 min` (a change inside it), `lasts under the ±5 min window` (`belowResolution`: the sign's whole
 * stretch, from its start to the next change, is shorter than the window, so the sign cannot hold over it: the D10
 * Lagna of a fast-rising sign; the final review read the former `shorter than the ±5 min window` as if the window were
 * short). The head names the window as assumed or recorded, so the status does not repeat it: `lasts under the
 * assumed ±5 min window` is wider than the inspector's 192 px value column at 1440 and 1280 and would break mid-phrase.
 * Null for an exact time: a window of none has nothing to hold over (the edges say how far the
 * changes are).
 */
export function stripStatus(status: SensitivityStatus, s: Pick<SensitivityResult, 'uncertaintySec'>, u: string): string | null {
  if (s.uncertaintySec === 0) return null
  return status === 'stable' ? `holds over ${u}` : status === 'unstable' ? `changes within ${u}` : `lasts under the ${u} window`
}
