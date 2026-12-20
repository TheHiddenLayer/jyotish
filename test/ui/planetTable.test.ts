/**
 * U3 (plan-final §5 U3; DESIGN §5 Planet table, Inspector): the Overview's planet-table and inspector facts
 * (components/planetFacts.ts) and the table's pure formatters and Bhāva cell (components/PlanetTable.tsx), on real
 * engine charts. The design's reference chart (Ananya Rao, Chennai 1987-08-23 04:52 IST) is the one the reference
 * renders show, so its rows are checked against those renders' values.
 *
 * - The chalit arrow appears exactly when the rāśi house and the bhāva chalit house differ.
 * - The inspector's Avasthā row leads with `display.avastha.kind`.
 * - Sorting: the Lagna first, ascending / descending, nulls last, ties in graha order; the speed column sorts; the
 *   sort stated in words.
 * - State tags (codes in the label script's marker letters, words for screen readers), owned bhāvas, the
 *   derivation's equation checks (step 1 and the Viṃśottarī seed's step 3) and the seed itself.
 * - Display spellings keyed by the engine's value: the D60 names and the saṃvatsaras line up with the engine's ASCII
 *   tables, and each Devanagari spelling is the IAST one transliterated.
 * - Numerals, the legend (which keys it shows for the slot charts' style and display settings, its marker sample and
 *   that sample's placement, its lagna-lord rule), and the bhāva system named under a Porphyry fallback.
 * - The inspector's names and empty state: a nakṣatra's script tag follows the name style it is written in (one rule
 *   for the kv row, "Why … ?", the seed and the table), the hint with nothing focused is the showing view's (the Daśā
 *   view's names its tree, lanes and keys, never Overview's charts), and a focused period opens U4's period inspector.
 * - One word for each thing (lead review): a nakṣatra's quarter is `pāda`, an aṣṭakavarga count is in points (rekhā),
 *   never "bindus"; Devanagari runs are tagged `sa-Deva` (DESIGN I8), never the bare `sa`; SignCell is exported (U8a).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { houseFrom } from '@shared/astro/houseFrom'
import { DIGNITY_NAMES, POINT_NAMES, SIGN_NAMES } from '@shared/constants'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult, DisplaySettings, PlanetId, PointId, TransitSeries } from '@shared/types'
import { PLANET_IDS, POINT_IDS } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { formatDashaDuration, formatPercent } from '@shared/format'
import { computeChart, dayPanchanga, initEphemeris, mergeCalcSettings, transitSeries } from '@engine/index'
import { SHASHTIAMSA_NAMES } from '@engine/vargas'
import { sizeClass } from '../../src/renderer/src/model/chartScene'
import { displayZone } from '../../src/renderer/src/model/time'
import { CANDRA_NAME, markersFor } from '../../src/renderer/src/model/labels'
import { DEEPTADI_SCHEME_UNVERIFIED, deeptadiBasis } from '../../src/renderer/src/model/jaiminiView'
import { baladiLabel, jagradadiLabel, labelModeOf, nakshatraName, nakshatraNameMode, SAMVATSARA_NAMES, signAbbr } from '../../src/renderer/src/model/names'
import { ITEMS as AVASTHA_META } from '../../src/renderer/src/model/settingsMeta/avastha'
import { FLAG_SENTENCES, instanceGrahaText, instanceLabel, instanceOf, presenceVaries, yogaName, YOGA_NAMES } from '../../src/renderer/src/model/yogas'
import { referenceName, ruleCopy, UNDETERMINED_TITLE } from '../../src/renderer/src/model/compare'
import { UNDETERMINED_TITLE as UNDETERMINED_VALUE_TITLE } from '../../src/renderer/src/model/vargaView'
import { SECTION_DEFS } from '../../src/renderer/src/shell/viewRegistry'
import { INITIAL_WORKSPACE, workspaceReducer, type WorkspaceState } from '../../src/renderer/src/shell/workspaceModel'
import { ENGINE_CACHE, type EngineRequest } from '../../src/renderer/src/instruments/kit/cache'
import { absRange, angleRange } from '../../src/renderer/src/instruments/kit/series'
import { DIALLED, elongPatches } from '../../src/renderer/src/instruments/suryantara/model'
import { barDashaState } from '../../src/renderer/src/shell/timeline'
import {
  angleFmt,
  angleSpoken,
  angleText,
  angleUnits,
  arcShown,
  ASPECT_MAY_TITLE,
  aspectsMayText,
  aspectsOnVary,
  avasthaFacts,
  type AvasthaFact,
  AVASTHA_SCHEME,
  avasthaVaryKey,
  avasthaWord,
  avPointsWord,
  bhavaOf,
  bhavaSystemLabel,
  chalitSystemLabel,
  equationHolds,
  formatColumns,
  gradeText,
  fractionHolds,
  DEEPTADI_SCHEME_NAME,
  dignityArrow,
  ERA_SPELLED,
  eraName,
  grahaCellName,
  cellVaries,
  cellVaryKeys,
  factVaries,
  flagYogas,
  functionalChips,
  functionalRoles,
  KUJA_STATE_WORDS,
  kujaRows,
  kujaVaries,
  stripFacts,
  legendDrawn,
  shownBasisPoints,
  isSorted,
  legendMarkerAt,
  legendMarkerSample,
  legendPlan,
  legendRuleY,
  LG_BASE,
  SAMVATSARA_SPELLED,
  samvatsaraName,
  seedEquationHolds,
  SHASHTIAMSA_SPELLED,
  shashtiamsaName,
  shownElapsed,
  sortStatement,
  grahaRelated,
  houseFacts,
  houseFocusKind,
  hintText,
  LATITUDE_SIDE_WORDS,
  latitudeShown,
  latitudeVaries,
  nakshatraMode,
  noFocusHint,
  orbVaryKey,
  mahadashaOf,
  ownedHouses,
  ownedSigns,
  pointPos,
  polarEventText,
  PUSHKARA_MAY_TITLE,
  pushkaraKeyed,
  pushkaraVaries,
  pushkaraVaryKey,
  shownDignity,
  sortRows,
  stateTagMayCome,
  stateTags,
  stateTagVaries,
  stateTagVaryKeys,
  VARIES_SR,
  VARIES_TITLE,
  longitudeColumnTitle,
  motionText,
  padaBoundaryText,
  SAV_POINTS_TITLE,
  shortName,
  shownSign,
  signAbBeforeName,
  tableLongitude,
  TRUNCATED,
  vimshottariSeed,
  yogaCounted,
  yogaFlagsTitle,
  yogaListed,
  yogaPerInstance,
  yogasUndetermined,
} from '../../src/renderer/src/components/planetFacts'

/**
 * The Bhāva cell is rendered from the component itself. It lives in a .tsx module, which vitest transforms but the
 * node tsconfig (no JSX) does not compile, so it is loaded at run time by a computed path with its prop type here.
 */
type BhavaCellProps = { rasi: number; chalit: number | null; system: string; numerals?: 'latin' | 'devanagari' }
let BhavaCell: (p: BhavaCellProps) => ReturnType<typeof createElement>
type StateTagsProps = {
  chart: ChartResult
  p: PointId
  tags: ReturnType<typeof stateTags>
  script?: 'en' | 'hi'
  varies?: (key: ReturnType<typeof stateTags>[number]['key']) => boolean
  variesTitle?: string
}
let StateTags: (p: StateTagsProps) => ReturnType<typeof createElement>
/** Exported for the Vargas tables (U8a); it needs the app context (Nm), so only its export is checked here. */
let SignCell: unknown
const PLANET_TABLE = '../../src/renderer/src/components/PlanetTable' + '.tsx'
type FactsProps = { items: readonly (string | null | false)[]; lead?: boolean }
let Facts: (p: FactsProps) => ReturnType<typeof createElement> | null
type AsideProps = { children: string | ReturnType<typeof createElement>; nw?: boolean }
let Aside: (p: AsideProps) => ReturnType<typeof createElement>
const PANCHANGA_BLOCK = '../../src/renderer/src/components/PanchangaBlock' + '.tsx'
type ClockSegment = { fromUtcMs: number | null; kind: 'zone'; zone: string } | { fromUtcMs: number | null; kind: 'fixed'; offsetMinutes: number }
type Zone = { kind: 'iana'; zone: string; label: string } | { kind: 'fixed'; offsetMinutes: number; label: string } | { kind: 'clock'; segments: readonly ClockSegment[]; label: string }
interface PanchangaHelpers {
  birthTimeZone: (jd: number, zone: Zone, countryCode: string | null | undefined, time: { offsetMinutes: number | null; utcIso: string | null }) => { zone: Zone; name: string }
  birthDay: (jd: number, zone: Zone) => string
  birthDayTime: (jd: number, zone: Zone, day: string, d: Pick<DisplaySettings, 'format'>, zoneName: string) => { time: string; plus: string | null; title: string }
  chartInstantJd: (time: Pick<ChartResult['time'], 'jdUt' | 'utcIso'>) => number
  workingMomentJd: (chart: Pick<ChartResult, 'time' | 'unknownTime'>) => number | null
  birthDayOf: (chart: Pick<ChartResult, 'time' | 'panchanga'>, zone: Zone) => string
  birthTimeShown: (jd: number, at: { zone: Zone; day: string; countryCode: string | undefined; time: ChartResult['time'] }, d: Pick<DisplaySettings, 'format'>) => { time: string; plus: string | null; title: string }
  ayanaFrom: (system: 'sidereal' | 'tropical', ayana: 'uttarayana' | 'dakshinayana', mode: 'en' | 'iast' | 'hi') => { pre: string; term: string | null; lang: string | undefined }
  BIRTH_WORDS: Readonly<Record<string, string>>
  CALENDAR_NOTE: string
  SAMVATSARA_NORTH_RULE: Readonly<Record<string, string>>
  SAMVATSARA_SOUTH_RULE: string
}
let PB: PanchangaHelpers

initEphemeris(resolve('resources/ephe'))

const REF: ChartInput = {
  name: 'Ananya Rao',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
const DELHI: ChartInput = {
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
/** The e2e chart (test/e2e new-chart.mjs: E2E Chennai 1980). */
const CHENNAI: ChartInput = {
  name: 'E2E Chennai 1980',
  dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
  place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' },
  timeMode: 'zone',
}
const D: DisplaySettings = DEFAULT_DISPLAY_SETTINGS
/** The display settings with another angle rule (display.format: angleRounding, secondsDecimals, numerals, longitude). */
const withFormat = (f: Partial<DisplaySettings['format']>): DisplaySettings => ({ ...D, format: { ...D.format, ...f } })
const ROUND = withFormat({ angleRounding: 'round-sec-keep-sign' })
const DEC2 = withFormat({ secondsDecimals: 2 })
const DEC1 = withFormat({ secondsDecimals: 1 })
const withMarkers = (m: Partial<DisplaySettings['markers']>): DisplaySettings => ({ ...D, markers: { ...D.markers, ...m } })

let ref: ChartResult
let delhi: ChartResult
let chennai: ChartResult
beforeAll(async () => {
  const mod = (await import(/* @vite-ignore */ PLANET_TABLE)) as { BhavaCell: typeof BhavaCell; StateTags: typeof StateTags; SignCell: unknown }
  BhavaCell = mod.BhavaCell
  StateTags = mod.StateTags
  SignCell = mod.SignCell
  const pb = (await import(/* @vite-ignore */ PANCHANGA_BLOCK)) as { Facts: typeof Facts; Aside: typeof Aside } & PanchangaHelpers
  Facts = pb.Facts
  Aside = pb.Aside
  PB = pb
  const settings = mergeCalcSettings({})
  ref = computeChart(REF, settings)
  delhi = computeChart(DELHI, settings)
  chennai = computeChart(CHENNAI, settings)
})

/** A copy of `c` whose bhāva chalit places `p` in house `h`. */
function chalitAt(c: ChartResult, p: PointId, h: number): ChartResult {
  return { ...c, houses: { ...c.houses, chalit: { ...c.houses.chalit, bhavaOf: { ...c.houses.chalit.bhavaOf, [p]: h } } } }
}

describe('Bhāva: the chalit arrow appears exactly when the houses differ', () => {
  const cell = (rasi: number, chalit: number | null): string => renderToStaticMarkup(createElement(BhavaCell, { rasi, chalit, system: 'Śrīpati' }))

  it('bhavaOf gives a chalit house only when it differs from the rāśi house', () => {
    for (const c of [ref, delhi]) {
      for (const p of POINT_IDS) {
        const b = bhavaOf(c, p)
        expect(b.rasi).toBe(c.houses.houseOf[p])
        const ch = c.houses.chalit.bhavaOf[p]
        expect(b.chalit).toBe(ch !== c.houses.houseOf[p] ? ch : null)
      }
    }
  })

  it('a copy with Ju one house on shows the arrow; the same house shows none', () => {
    const r = ref.houses.houseOf.Ju
    const moved = bhavaOf(chalitAt(ref, 'Ju', (r % 12) + 1), 'Ju')
    expect(moved).toEqual({ rasi: r, chalit: (r % 12) + 1 })
    expect(bhavaOf(chalitAt(ref, 'Ju', r), 'Ju')).toEqual({ rasi: r, chalit: null })
  })

  it('the cell draws the arrow (and the spoken "calita", the IAST of चलित) only for a differing house', () => {
    const same = cell(10, null)
    expect(same).toBe('10')
    expect(same).not.toMatch(/chalit|<svg/)
    const diff = cell(10, 11)
    expect(diff).toMatch(/class="chalit"/)
    expect(diff).toMatch(/<svg[^>]*class="ico chalit-arw"/)
    expect(diff.replace(/<[^>]+>/g, '')).toBe('10 calita 11')
    // only the arrow and the chalit house are muted (overview.css): the chalit house has its own span, the rāśi house
    // is the cell's own text
    expect(diff).toMatch(/^<span class="chalit"[^>]*>10<svg/)
    expect(diff).toMatch(/<span class="ch">11<\/span><\/span>$/)
    expect(diff).toMatch(/title="Rāśi house 10; bhāva calita 11 \(Śrīpati\)"/)
  })

  it('the cell writes its houses in the display numerals', () => {
    expect(renderToStaticMarkup(createElement(BhavaCell, { rasi: 12, chalit: null, system: 'Śrīpati', numerals: 'devanagari' }))).toBe('१२')
    const diff = renderToStaticMarkup(createElement(BhavaCell, { rasi: 6, chalit: 7, system: 'Śrīpati', numerals: 'devanagari' }))
    expect(diff.replace(/<[^>]+>/g, '')).toBe('६ calita ७')
  })

  it('every row of the engine charts draws the arrow exactly when its houses differ', () => {
    for (const c of [ref, delhi]) {
      for (const p of POINT_IDS) {
        const b = bhavaOf(c, p)
        const html = cell(b.rasi, b.chalit)
        expect(html.includes('chalit-arw'), `${p}`).toBe(c.houses.chalit.bhavaOf[p] !== c.houses.houseOf[p])
      }
    }
  })
})

describe('the reference chart’s rows (the reference renders’ values)', () => {
  it('longitude in the sign, truncated, without a leading zero', () => {
    expect(tableLongitude(ref.bodies.Mo.lon, D)).toBe('18°52′51″')
    expect(tableLongitude(ref.lagna.lon, D)).toBe('19°24′11″')
    expect(tableLongitude(ref.bodies.Su.lon, D)).toBe('5°38′27″')
    expect(tableLongitude(ref.bodies.Ju.lon, D)).toBe('6°01′49″')
  })

  it('motion per day: signed with U+2212, truncated, in the display numerals', () => {
    expect(motionText(ref.bodies.Mo.speedLon, angleFmt(withFormat({ numerals: 'devanagari' })))).toBe('+११°५३′४४″')
    expect(motionText(ref.bodies.Mo.speedLon)).toBe('+11°53′44″')
    expect(motionText(ref.bodies.Ju.speedLon)).toBe('−0°00′37″')
    expect(motionText(-0.5)).toBe('−0°30′00″')
    expect(motionText(0.99999999)).toBe('+0°59′59″')
  })

  it('motion per day follows the display’s angle rule (rounded, seconds decimals)', () => {
    expect(motionText(0.99999999, angleFmt(ROUND))).toBe('+1°00′00″')
    expect(motionText(-(37.6 / 3600), angleFmt(ROUND))).toBe('−0°00′38″')
    expect(motionText(-(37.6 / 3600), angleFmt(DEC1))).toBe('−0°00′37.6″')
    expect(motionText(ref.bodies.Mo.speedLon, angleFmt(DEC2))).toMatch(/^\+11°53′44\.\d\d″$/)
  })

  it('state tags: R, C, Yd won / lost; mean nodes show no R unless asked', () => {
    const tags = (p: PointId, d = D): string[] => stateTags(ref, p, d).map((t) => (t.sub ? `${t.key} ${t.sub}` : t.key))
    expect(tags('As')).toEqual([])
    expect(tags('Ma')).toEqual(['C', 'Yd lost'])
    expect(tags('Ve')).toEqual(['C', 'Yd won'])
    expect(tags('Me')).toEqual(['C'])
    expect(tags('Ju')).toEqual(['R'])
    expect(ref.settings.core.nodes.type).toBe('mean')
    expect(ref.bodies.Ra.retrograde).toBe(true)
    expect(tags('Ra')).toEqual([])
    expect(tags('Ra', withMarkers({ nodesRetro: true }))).toEqual(['R'])
  })

  it('State tags draw R and C in the label script’s marker letters and name every tag in words', () => {
    const html = (p: PointId, script: 'en' | 'hi'): string => renderToStaticMarkup(createElement(StateTags, { chart: ref, p, tags: stateTags(ref, p, D), script }))
    const shown = (h: string): string => h.replace(/<span class="visually-hidden">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')
    const spoken = (h: string): string[] => [...h.matchAll(/<span class="visually-hidden">([^<]*)<\/span>/g)].map((m) => m[1]!)
    expect(shown(html('Ma', 'en'))).toBe('CYd lost')
    expect(spoken(html('Ma', 'en'))).toEqual(['combust', 'graha yuddha lost'])
    expect(shown(html('Ju', 'hi'))).toBe('व')
    // DESIGN I8: Devanagari is tagged sa-Deva (model/names langOf; round 3 tagged it hi)
    expect(html('Ju', 'hi')).toMatch(/<span aria-hidden="true" lang="sa-Deva">व<\/span>/)
    expect(spoken(html('Ju', 'hi'))).toEqual(['retrograde'])
    expect(shown(html('Ve', 'hi'))).toBe('अYd won')
    expect(spoken(html('Ve', 'hi'))).toEqual(['combust', 'graha yuddha won'])
  })

  it('Vg is वर्गो in the Devanagari label script (lang="sa-Deva", DESIGN I8), Vg otherwise; its words and title stay', () => {
    const vg: ChartResult = { ...ref, vargas: { ...ref.vargas, vargottama: { ...ref.vargas.vargottama, D9: { ...ref.vargas.vargottama.D9, Mo: true } } } }
    const html = (script: 'en' | 'hi'): string => renderToStaticMarkup(createElement(StateTags, { chart: vg, p: 'Mo', tags: stateTags(vg, 'Mo', D), script }))
    expect(stateTags(vg, 'Mo', D).map((t) => t.key)).toContain('Vg')
    expect(html('hi')).toMatch(/<span aria-hidden="true" lang="sa-Deva">वर्गो<\/span><span class="visually-hidden">vargottama<\/span>/)
    expect(html('hi')).toMatch(/title="Vargottama \(same sign in D1 and D9\)"/)
    expect(html('en')).toMatch(/<span aria-hidden="true">Vg<\/span>/)
  })

  it('owned bhāvas: Mo 1, Ma 5 and 10, Me 3 and 12; none for the Lagna and the nodes', () => {
    expect(ownedHouses(ref, 'Mo')).toEqual([1])
    expect(ownedHouses(ref, 'Ma')).toEqual([5, 10])
    expect(ownedHouses(ref, 'Me')).toEqual([3, 12])
    expect(ownedHouses(ref, 'Ve')).toEqual([4, 11])
    expect(ownedHouses(ref, 'As')).toEqual([])
    expect(ownedHouses(ref, 'Ra')).toEqual([])
    expect(ownedSigns(ref, 'Ma').map((s) => houseFrom(s, ref.lagna.sign))).toEqual([5, 10])
  })

  it('the Graha cell names the Lagna “Lagna” (लग्न in Devanagari), as the inspector and the charts do; never “As” or “Ascendant”', () => {
    expect(grahaCellName('As', 'en')).toEqual({ text: 'Lagna', mode: 'iast' })
    expect(grahaCellName('As', 'iast')).toEqual({ text: 'Lagna', mode: 'iast' })
    expect(grahaCellName('As', 'hi')).toEqual({ text: 'लग्न', mode: 'hi' })
    // the grahas keep their short names in the label mode
    expect(grahaCellName('Su', 'en').mode).toBe('en')
    expect(grahaCellName('Su', 'hi').mode).toBe('hi')
    const src = readFileSync(resolve('src/renderer/src/components/PlanetTable.tsx'), 'utf8')
    expect(src).toMatch(/grahaCellName\(p, nameMode\)/)
  })

  it('English mode names the nodes as the IAST writes them (U3-f item 10: `Rāhu`, never the unmarked `Rahu`), tagged IAST; every other graha in English', () => {
    expect(grahaCellName('Ra', 'en')).toEqual({ text: 'Rāhu', mode: 'iast' })
    expect(grahaCellName('Ke', 'en')).toEqual({ text: 'Ketu', mode: 'iast' })
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect(grahaCellName(p, 'en'), p).toEqual({ text: shortName(POINT_NAMES[p].english), mode: 'en' })
    // no row in any mode writes a name without the marks its IAST carries
    for (const p of POINT_IDS) for (const m of ['en', 'iast', 'hi'] as const) expect(grahaCellName(p, m).text, `${p} ${m}`).not.toBe('Rahu')
    expect(grahaCellName('Ra', 'iast')).toEqual({ text: 'Rāhu', mode: 'iast' })
  })

  it('dignity is an arrow and words, never a colour (DESIGN I4, §5 Matrix: --positive / --negative are not dignity)', () => {
    expect(dignityArrow('exalted')).toBe('up')
    expect(dignityArrow('debilitated')).toBe('down')
    expect(dignityArrow('own')).toBeNull()
    expect(dignityArrow(null)).toBeNull()
    const table = readFileSync(resolve('src/renderer/src/components/PlanetTable.tsx'), 'utf8')
    expect(table).not.toMatch(/dignityTone|className=\{`dig \$/)
    const css = readFileSync(resolve('src/renderer/src/styles/views/overview.css'), 'utf8')
    expect(css).not.toMatch(/\.dig\.(ex|db)\b/)
    expect(css).not.toMatch(/\.dig[^{]*\{[^}]*color:\s*var\(--(positive|negative)\)/)
  })

  it('dignity: none for the Lagna; nodes only with markers.nodesDignity', () => {
    expect(shownDignity(ref, 'As', D)).toBeNull()
    expect(shownDignity(ref, 'Su', D)).toBe(ref.dignity.dignity.Su)
    expect(shownDignity(ref, 'Ra', D)).toBeNull()
    const nd = shownDignity(ref, 'Ra', withMarkers({ nodesDignity: true }))
    expect(nd).toBe(ref.dignity.dignity.Ra === 'none' ? null : ref.dignity.dignity.Ra)
  })
})

describe('the inspector’s Avasthā row follows display.avastha.kind', () => {
  it('the chosen scheme leads; the others follow in the order Bālādi, Jāgradādi, Dīptādi', () => {
    expect(D.avastha.kind).toBe('baladi')
    const withDeeptadi = ref.avasthas.deeptadi !== undefined
    const all = withDeeptadi ? ['baladi', 'jagradadi', 'deeptadi'] : ['baladi', 'jagradadi']
    const def = avasthaFacts(ref, 'Mo', D.avastha.kind)
    expect(def.map((a) => a.kind)).toEqual(all)
    expect(def[0]).toEqual({ kind: 'baladi', key: ref.avasthas.baladi.Mo })
    const jag = avasthaFacts(ref, 'Mo', 'jagradadi')
    expect(jag.map((a) => a.kind)).toEqual(['jagradadi', ...all.filter((k) => k !== 'jagradadi')])
    expect(jag[0]).toEqual({ kind: 'jagradadi', key: ref.avasthas.jagradadi.Mo })
  })

  it('Dīptādi (E7c) shows its engine names and leads when chosen; without it the row leads with Bālādi', () => {
    const dp = ref.avasthas.deeptadi
    expect(dp, 'the engine ships avasthas.deeptadi').toBeDefined()
    const d = avasthaFacts(ref, 'Mo', 'deeptadi')
    expect(d[0]).toEqual({ kind: 'deeptadi', state: dp!.byPlanet.Mo, scheme: dp!.scheme })
    expect(d.map((a) => a.kind)).toEqual(['deeptadi', 'baladi', 'jagradadi'])
    const without = { ...ref, avasthas: { baladi: ref.avasthas.baladi, jagradadi: ref.avasthas.jagradadi } }
    expect(avasthaFacts(without, 'Mo', 'deeptadi').map((a) => a.kind)).toEqual(['baladi', 'jagradadi'])
  })

  it('states the engine leaves undefined are left out, never a dash (the nodes)', () => {
    for (const p of ['Ra', 'Ke'] as const) {
      expect(ref.avasthas.jagradadi[p]).toBe('UNDEFINED')
      const kinds = avasthaFacts(ref, p, 'jagradadi').map((a) => a.kind)
      expect(kinds).not.toContain('jagradadi')
      if (ref.avasthas.deeptadi?.byPlanet[p] === null) expect(kinds).not.toContain('deeptadi')
      expect(kinds[0]).toBe('baladi')
    }
  })

  it('the Lagna has none', () => {
    expect(avasthaFacts(ref, 'As', 'baladi')).toEqual([])
  })

  // Cohesion QA: English mode wrote `Youth Deep sleep · Vikala`, a translation beside a transliteration in one row. The
  // engine names the Dīptādi states in IAST and Devanagari only, so every state is a Sanskrit term in the names module's
  // Sanskrit mode, the English word of a Bālādi or Jāgradādi state in the title.
  it('every state of the row is written in one convention: IAST in the English and IAST modes, Devanagari in Devanagari', () => {
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      const facts = avasthaFacts(ref, p, 'baladi')
      for (const a of facts) {
        const en = avasthaWord(a, 'en')
        expect(en, `${p} ${a.kind}`).toEqual(avasthaWord(a, 'iast'))
        expect(en.mode).toBe('iast')
        expect(avasthaWord(a, 'hi').mode).toBe('hi')
        expect(avasthaWord(a, 'hi').text, `${p} ${a.kind}`).toMatch(/^[\u0900-\u097f ]+$/)
        if (a.kind === 'deeptadi') {
          expect(en.text).toBe(a.state.iast)
          expect(avasthaWord(a, 'hi').text).toBe(a.state.devanagari)
          expect(en.title).toBe(`Dīptādi avasthā (${DEEPTADI_SCHEME_NAME[a.scheme]})`)
        } else {
          const label = a.kind === 'baladi' ? baladiLabel : jagradadiLabel
          expect(en.text).toBe(label(a.key as never, 'iast'))
          expect(avasthaWord(a, 'hi').text).toBe(label(a.key as never, 'hi'))
          // the English word is the title's, after the scheme
          expect(en.title).toBe(`${AVASTHA_SCHEME[a.kind]}: ${label(a.key as never, 'en').toLowerCase()}`)
          expect(en.text).not.toBe(label(a.key as never, 'en'))
        }
      }
    }
    const mo = avasthaFacts(ref, 'Mo', 'baladi').map((a) => avasthaWord(a, 'en'))
    expect(mo.map((w) => w.title)).toEqual([
      `Bālādi avasthā: ${baladiLabel(ref.avasthas.baladi.Mo, 'en').toLowerCase()}`,
      `Jāgradādi avasthā: ${jagradadiLabel(ref.avasthas.jagradadi.Mo, 'en').toLowerCase()}`,
      `Dīptādi avasthā (${DEEPTADI_SCHEME_NAME[ref.avasthas.deeptadi!.scheme]})`,
    ])
  })

  it('a Dīptādi list is named as Settings names it (jaimini.avastha.deeptadiScheme)', () => {
    const meta = AVASTHA_META.find((m) => m.technical.key === 'jaimini.avastha.deeptadiScheme')
    expect(meta).toBeDefined()
    const options = Object.fromEntries((meta!.options ?? []).map((o) => [o.value, o.label]))
    expect(options).toEqual(DEEPTADI_SCHEME_NAME)
  })
})

describe('sorting', () => {
  it('canonical order is the table order', () => {
    expect(sortRows(ref, { key: 'canonical', dir: 1 }, D)).toEqual([...POINT_IDS])
  })

  it('the sort is stated in words; graha order descending counts as sorted', () => {
    expect(isSorted({ key: 'canonical', dir: 1 })).toBe(false)
    expect(isSorted({ key: 'canonical', dir: -1 })).toBe(true)
    expect(sortStatement({ key: 'canonical', dir: 1 })).toBe('Graha order')
    expect(sortStatement({ key: 'lon', dir: 1 })).toBe('Sorted by longitude, ascending')
    expect(sortStatement({ key: 'speed', dir: -1 })).toBe('Sorted by motion per day, descending')
    expect(sortStatement({ key: 'canonical', dir: -1 })).toBe('Sorted by graha order, descending')
  })

  it('the Lagna stays first; longitude ascending and descending', () => {
    const asc = sortRows(ref, { key: 'lon', dir: 1 }, D)
    const desc = sortRows(ref, { key: 'lon', dir: -1 }, D)
    expect(asc[0]).toBe('As')
    expect(desc[0]).toBe('As')
    const lons = (ids: PointId[]): number[] => ids.slice(1).map((p) => (p === 'As' ? ref.lagna.lon : ref.bodies[p].lon))
    expect(lons(asc)).toEqual([...lons(asc)].sort((a, b) => a - b))
    expect(lons(desc)).toEqual([...lons(desc)].sort((a, b) => b - a))
  })

  it('the speed column sorts by the engine’s daily motion (retrograde first ascending)', () => {
    const asc = sortRows(ref, { key: 'speed', dir: 1 }, D)
    const speeds = asc.slice(1).map((p) => (p === 'As' ? 0 : ref.bodies[p].speedLon))
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b))
    expect(asc[asc.length - 1]).toBe('Mo')
  })

  it('rows without a value (nodes’ dignity) sort last in both directions; ties keep graha order', () => {
    for (const dir of [1, -1] as const) {
      const rows = sortRows(ref, { key: 'dignity', dir }, D)
      expect(rows.slice(-2)).toEqual(['Ra', 'Ke'])
    }
    // Rāśi: Su, Ma, Me, Ve share Simha; they keep graha order.
    const bySign = sortRows(ref, { key: 'sign', dir: 1 }, D).filter((p) => p !== 'As' && ref.bodies[p].sign === ref.bodies.Su.sign)
    expect(bySign).toEqual(['Su', 'Ma', 'Me', 'Ve'])
  })
})

describe('related facts and the derivation', () => {
  it('full and partial dṛṣṭis come from dignity.grahaAspects', () => {
    const r = grahaRelated(ref, 'Mo')
    for (const s of r.aspectsSigns) expect(ref.dignity.grahaAspects.some((a) => a.from === 'Mo' && a.toSign === s && a.grade === 1)).toBe(true)
    for (const p of r.aspectedBy) expect(ref.dignity.grahaAspects.some((a) => a.from === p && a.toSign === ref.bodies.Mo.sign && a.grade === 1)).toBe(true)
    const h = houseFacts(ref, 1)
    expect(h.sign).toBe(ref.lagna.sign)
    expect(h.lord).toBe('Mo')
    expect(h.occupants).toEqual(['Mo'])
  })

  it('the Moon’s MD is the first of its periods after birth', () => {
    const md = mahadashaOf(ref, 'Mo')
    expect(md?.key).toBe('Mo')
    expect(md?.beforeBirth).toBeFalsy()
    expect(mahadashaOf(ref, 'As')).toBeNull()
  })

  it('equationHolds: in the figures as shown (truncated whole seconds by default), modulo 360°', () => {
    const v = (d: number, m: number, sec: number): number => d + m / 60 + sec / 3600
    // 132°33′55″ − 23°41′04″ = 108°52′51″ as shown, whatever fractions the cut drops
    expect(equationHolds(v(132, 33, 55.4), v(23, 41, 4.2), v(108, 52, 51.9))).toBe(true)
    expect(equationHolds(v(132, 33, 55.9), v(23, 41, 4.9), v(108, 52, 51.5))).toBe(true)
    // a second off as shown: ≈
    expect(equationHolds(v(132, 33, 55.5), v(23, 41, 5.5), v(108, 52, 51.5))).toBe(false)
    expect(equationHolds(10, 20, 350)).toBe(true)
    const b = ref.bodies.Mo
    expect(typeof equationHolds(b.tropicalLon, ref.ayanamsa.trueDeg, b.lon)).toBe('boolean')
  })

  it('equationHolds follows the display’s angle rule: the same figures can close truncated and not rounded', () => {
    const v = (d: number, m: number, sec: number): number => d + m / 60 + sec / 3600
    const [a, b, c] = [v(132, 33, 55.6), v(23, 41, 4.2), v(108, 52, 51.4)]
    expect(equationHolds(a, b, c, angleFmt(D))).toBe(true) // 55 − 04 = 51
    expect(equationHolds(a, b, c, angleFmt(ROUND))).toBe(false) // 56 − 04 ≠ 51
    // two decimals: 55.40 − 04.21 is 51.19, not the 51.20 shown
    const [a2, b2, c2] = [v(132, 33, 55.405), v(23, 41, 4.215), v(108, 52, 51.205)]
    expect(equationHolds(a2, b2, c2, angleFmt(D))).toBe(true)
    expect(equationHolds(a2, b2, c2, angleFmt(DEC2))).toBe(false)
    expect(equationHolds(v(132, 33, 55.405), v(23, 41, 4.205), v(108, 52, 51.205), angleFmt(DEC2))).toBe(true)
  })

  it('fractionHolds: the shown arc into the nakṣatra gives the shown percentage (cut to 0.01 %, the Daśā seed line’s)', () => {
    // 23 327.6″ is 48.5991… % of 13°20′ (48 000″): 48.59 % as shown, and 23 327″ (truncated) gives it too (48.5979 %)
    const elapsed = 23327.6 / 3600
    const fraction = 23327.6 / 48000
    expect(formatPercent(fraction, 2)).toBe('48.59%')
    expect(shownBasisPoints(fraction)).toBe(4859)
    expect(fractionHolds(elapsed, fraction)).toBe(true)
    // 23 332.9″ is 48.6102 %: the truncated arc, 23 332″, gives 48.6083 % (48.60 %), so the step writes ≈; rounded,
    // the arc shows 23 333″, 48.6104 %, which gives the shown 48.61 %
    const e2 = 23332.9 / 3600
    const f2 = 23332.9 / 48000
    expect(fractionHolds(e2, f2)).toBe(false)
    expect(fractionHolds(e2, f2, angleFmt(ROUND))).toBe(true)
    // the engine's Moon of the e2e chart (Chennai 1980): the Daśā view's seed line and step 2 print one figure
    expect(formatPercent(chennai.bodies.Mo.nakshatra.fraction, 2)).toBe(formatPercent(chennai.dashas.vimshottari.elapsedAtBirth, 2))
    // On engine charts `=` is written exactly when the shown (truncated) arc, as a share of 13°20′, prints the same
    // two-decimal percentage as the engine's fraction; a hundredth of a percent is 4.8″, so a whole-second arc can
    // fall one short, and the step then says ≈ rather than claim an equality it does not show.
    let held = 0
    for (const c of [ref, delhi, chennai]) {
      for (const p of POINT_IDS) {
        const pos = p === 'As' ? c.lagna : c.bodies[p]
        const arc = pos.lon - pos.nakshatra.index * (40 / 3)
        const fromShown = formatPercent(angleUnits(arc, TRUNCATED, 'arc') / 48000, 2)
        expect(fractionHolds(arc, pos.nakshatra.fraction), `${p}`).toBe(fromShown === formatPercent(pos.nakshatra.fraction, 2))
        if (fractionHolds(arc, pos.nakshatra.fraction)) held++
      }
    }
    expect(held).toBeGreaterThan(15)
  })

  it('nakṣatra and pada boundaries are written from whole arc-minutes, never from a floating-point sum', () => {
    expect(padaBoundaryText(28)).toBe('93°20′')
    expect(padaBoundaryText(32)).toBe('106°40′')
    expect(padaBoundaryText(0)).toBe('0°00′')
    expect(padaBoundaryText(108)).toBe('360°00′')
    expect(padaBoundaryText(28, 'devanagari')).toBe('९३°२०′')
    // Punarvasu (6), Śravaṇa (21) and Pūrva Bhādrapadā (24) end at a start + 40/3 that floating point puts just below
    // the boundary (93.33333333333333), which a truncating split writes 93°19′: the spans the derivation used to state.
    for (const [k, text] of [[6, '93°20′'], [21, '293°20′'], [24, '333°20′']] as const) {
      expect(angleText(k * (40 / 3) + 40 / 3, TRUNCATED, { unit: 'dm' })).toBe(text.replace('20′', '19′'))
      expect(padaBoundaryText(k * 4 + 4)).toBe(text)
    }
    for (let k = 0; k <= 108; k++) expect(padaBoundaryText(k)).toBe(`${Math.floor((k * 200) / 60)}°${String((k * 200) % 60).padStart(2, '0')}′`)
  })

  it('the Viṃśottarī seed: Āśleṣā gives Me, 17 years, and the engine’s balance', () => {
    const s = vimshottariSeed(ref)
    expect(s).not.toBeNull()
    expect(s!.lord).toBe('Me')
    expect(s!.years).toBe(17)
    expect(Math.abs((1 - s!.elapsed) * 17 - s!.balanceYears)).toBeLessThan(1e-6)
    expect(s!.firstMd.key).toBe('Me')
    // A tree the engine seeded otherwise is not explained (never re-derived).
    const other = { ...ref, dashas: { ...ref.dashas, vimshottari: { ...ref.dashas.vimshottari, seedNakshatra: (ref.bodies.Mo.nakshatra.index + 1) % 27 } } }
    expect(vimshottariSeed(other)).toBeNull()
  })

  it('step 3 writes = only when the shown fraction gives the shown balance; otherwise ≈', () => {
    // The reference chart: (1 − 0.1660) × 17 y gives 14y 2m 4d, the engine's balance is 14y 2m 3d.
    const s = vimshottariSeed(ref)!
    expect(shownElapsed(s).toFixed(4)).toBe('0.1660')
    expect(formatDashaDuration(s.balanceYears, s.yearDays)).toBe('14y 2m 3d')
    expect(formatDashaDuration((1 - shownElapsed(s)) * s.years, s.yearDays)).toBe('14y 2m 4d')
    expect(seedEquationHolds(s)).toBe(false)
    // Delhi 2000: (1 − 0.9602) × 18 y gives 8m 18d against the engine's 8m 17d.
    const d = vimshottariSeed(delhi)!
    expect(shownElapsed(d).toFixed(4)).toBe('0.9602')
    expect(seedEquationHolds(d)).toBe(false)
    // A fraction the four decimals hold exactly closes the equation.
    const exact = { ...s, elapsed: 0.25, balanceYears: 0.75 * s.years }
    expect(seedEquationHolds(exact)).toBe(true)
  })
})

/**
 * The hero's position line split into its sign and the rest (its degrees): the line's first child, the sign's `.sg`
 * whole or, on an unknown time where the sign varies, its mark around the `.sg` (the line's marks are its own children,
 * W18: one depth per line), its said words with it.
 */
function heroPos(html: string): { all: string; sign: string; rest: string } | null {
  const m = /<div class="pos">(.*?)<\/div>/s.exec(html)
  if (!m) return null
  const kids: string[] = []
  let depth = 0
  let cur = ''
  for (const t of m[1]!.matchAll(/<(\/?)[a-zA-Z][^>]*?(\/?)>|[^<]+/g)) {
    cur += t[0]
    if (t[0].startsWith('<')) depth += t[1] ? -1 : t[2] ? 0 : 1
    if (depth === 0) {
      kids.push(cur)
      cur = ''
    }
  }
  if (!kids[0]?.includes('<span class="sg">')) return null
  return { all: m[0], sign: kids[0], rest: kids.slice(1).join('') }
}

/** Folds a spelling to its consonant skeleton (diacritics, h, vowels and Hunterian digraphs dropped). */
function skeleton(x: string): string {
  return x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/th/g, 't')
    .replace(/w/g, 'v')
    .replace(/[^a-z]/g, '')
    .replace(/[aeiouh]/g, '')
}

/** IAST → Devanagari (enough for these names: vowels, aspirates, conjuncts with virāma, anusvāra, a final halant). */
function toDeva(iast: string): string {
  const V: Record<string, [string, string]> = { a: ['अ', ''], ā: ['आ', 'ा'], i: ['इ', 'ि'], ī: ['ई', 'ी'], u: ['उ', 'ु'], ū: ['ऊ', 'ू'], ṛ: ['ऋ', 'ृ'], e: ['ए', 'े'], ai: ['ऐ', 'ै'], o: ['ओ', 'ो'], au: ['औ', 'ौ'] }
  const C: Record<string, string> = {
    kh: 'ख', gh: 'घ', ch: 'छ', jh: 'झ', ṭh: 'ठ', ḍh: 'ढ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ',
    k: 'क', g: 'ग', ṅ: 'ङ', c: 'च', j: 'ज', ñ: 'ञ', ṭ: 'ट', ḍ: 'ड', ṇ: 'ण', t: 'त', d: 'द', n: 'न', p: 'प', b: 'ब', m: 'म',
    y: 'य', r: 'र', l: 'ल', v: 'व', ś: 'श', ṣ: 'ष', s: 'स', h: 'ह',
  }
  const s = iast.normalize('NFC').toLowerCase()
  let out = ''
  let afterC = false
  for (let i = 0; i < s.length; ) {
    const two = s.slice(i, i + 2)
    const one = s[i]!
    const ck = C[two] ? two : C[one] ? one : null
    if (ck) {
      out += (afterC ? '्' : '') + C[ck]
      afterC = true
      i += ck.length
      continue
    }
    const vk = V[two] ? two : V[one] ? one : null
    if (vk) {
      out += afterC ? V[vk]![1] : V[vk]![0]
      afterC = false
      i += vk.length
      continue
    }
    out += (afterC ? '्' : '') + (one === 'ṃ' ? 'ं' : one)
    afterC = false
    i += 1
  }
  return out + (afterC ? '्' : '')
}

describe('display spellings keyed by the engine’s value', () => {
  it('the 60 D60 names line up with the engine’s table, number by number', () => {
    expect(SHASHTIAMSA_SPELLED).toHaveLength(60)
    expect(SHASHTIAMSA_NAMES).toHaveLength(60)
    SHASHTIAMSA_SPELLED.forEach((x, i) => expect(skeleton(x.iast), `#${i + 1} ${SHASHTIAMSA_NAMES[i]}`).toBe(skeleton(SHASHTIAMSA_NAMES[i]!)))
    SHASHTIAMSA_SPELLED.forEach((x, i) => expect(x.deva, `#${i + 1} ${x.iast}`).toBe(toDeva(x.iast)))
    expect(SHASHTIAMSA_SPELLED[12]!.iast).toBe('Apāṃpati')
  })

  it('the 60 saṃvatsaras line up with the spec’s table, index by index', () => {
    expect(SAMVATSARA_SPELLED).toHaveLength(60)
    SAMVATSARA_SPELLED.forEach((x, i) => expect(skeleton(x.iast), `${i} ${SAMVATSARA_NAMES[i]}`).toBe(skeleton(SAMVATSARA_NAMES[i]!)))
    SAMVATSARA_SPELLED.forEach((x, i) => expect(x.deva, `${i} ${x.iast}`).toBe(toDeva(x.iast)))
  })

  it('a D60 name follows the label mode; English keeps the engine’s spelling', () => {
    for (const c of [ref, delhi]) {
      for (const p of POINT_IDS) {
        const d60 = c.vargas.shashtiamsa[p]
        if (!d60) continue
        expect(d60.name).toBe(SHASHTIAMSA_NAMES[d60.number - 1])
        expect(shashtiamsaName(d60, 'en')).toBe(d60.name)
        expect(shashtiamsaName(d60, 'iast')).toBe(SHASHTIAMSA_SPELLED[d60.number - 1]!.iast)
        expect(shashtiamsaName(d60, 'hi')).toBe(SHASHTIAMSA_SPELLED[d60.number - 1]!.deva)
      }
    }
    expect(shashtiamsaName({ number: 13, name: 'Apampathi', nature: 'benefic' }, 'iast')).toBe('Apāṃpati')
  })

  it('an era is a Sanskrit name in a value: IAST in the English and IAST modes, Devanagari in Devanagari', () => {
    expect(Object.keys(ERA_SPELLED)).toEqual(['shaka', 'vikrama', 'kali'])
    for (const x of Object.values(ERA_SPELLED)) expect(x.deva, x.iast).toBe(toDeva(x.iast))
    expect(['shaka', 'vikrama', 'kali'].map((e) => eraName(e as 'shaka', 'en'))).toEqual(['Śaka', 'Vikrama', 'Kali'])
    expect(['shaka', 'vikrama', 'kali'].map((e) => eraName(e as 'shaka', 'iast'))).toEqual(['Śaka', 'Vikrama', 'Kali'])
    expect(['shaka', 'vikrama', 'kali'].map((e) => eraName(e as 'shaka', 'hi'))).toEqual(['शक', 'विक्रम', 'कलि'])
    // the birth pañcāṅga's Saṃvat row writes its eras in the script of the reckoning beside them (cohesion QA:
    // `Śaka 1943 · Vikrama 2078 चैत्रादि` mixed two scripts in one value)
    const src = readFileSync(resolve('src/renderer/src/components/PanchangaBlock.tsx'), 'utf8')
    expect(src).toMatch(/<Nm mode=\{sm\}>\{eraName\('shaka', sm\)\}<\/Nm>/)
    expect(src).toMatch(/<Nm mode=\{sm\}>\{eraName\('vikrama', sm\)\}<\/Nm>/)
    expect(src).not.toMatch(/>Śaka<|>Vikrama</)
  })

  it('a saṃvatsara name follows the label mode', () => {
    const north = ref.panchanga.year.samvatsaraNorth
    expect(samvatsaraName(north, 'en')).toBe(SAMVATSARA_NAMES[north])
    expect(samvatsaraName(5, 'iast')).toBe('Āṅgirasa')
    expect(samvatsaraName(52, 'iast')).toBe('Siddhārthī')
    expect(samvatsaraName(52, 'hi')).toBe('सिद्धार्थी')
  })
})

describe('one angle rule for the table and the inspector (display.format.angleRounding, secondsDecimals)', () => {
  const RULES: [string, DisplaySettings][] = [
    ['truncated', D],
    ['rounded', ROUND],
    ['one decimal', DEC1],
    ['two decimals', DEC2],
    ['Devanagari numerals, rounded', withFormat({ angleRounding: 'round-sec-keep-sign', numerals: 'devanagari' })],
  ]

  it('the inspector’s in-sign angle is the table’s Longitude cell, digit for digit, under every rule', () => {
    for (const [name, d] of RULES) {
      const f = angleFmt(d)
      for (const c of [ref, delhi]) {
        for (const p of POINT_IDS) {
          const pos = p === 'As' ? c.lagna : c.bodies[p]
          expect(angleText(pos.lon, f, { kind: 'inSign' }), `${name} ${p}`).toBe(tableLongitude(pos.lon, d))
          // KEEP_SIGN: the sign written beside it is the engine's
          expect(shownSign(pos.lon, f), `${name} ${p}`).toBe(pos.sign)
        }
      }
    }
  })

  it('the e2e chart (Chennai 1980-03-15 06:45): the Moon reads 6°28′08″ rounded and 6°28′07.77″ to two decimals, everywhere', () => {
    const e2e = computeChart(
      {
        name: 'E2E',
        dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
        place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
      },
      mergeCalcSettings({}),
    )
    const Mo = e2e.bodies.Mo
    expect(tableLongitude(Mo.lon, ROUND)).toBe('6°28′08″')
    expect(angleText(Mo.lon, angleFmt(ROUND), { kind: 'inSign' })).toBe('6°28′08″')
    expect(angleText(Mo.lon, angleFmt(ROUND), { kind: 'lon' })).toBe('306°28′08″')
    expect(tableLongitude(Mo.lon, DEC2)).toBe('6°28′07.77″')
    expect(angleText(Mo.lon, angleFmt(DEC2), { kind: 'inSign' })).toBe('6°28′07.77″')
    expect(angleText(e2e.bodies.Me.lon, angleFmt(ROUND), { kind: 'inSign' })).toBe(tableLongitude(e2e.bodies.Me.lon, ROUND))
    expect(motionText(Mo.speedLon, angleFmt(DEC2))).toMatch(/^\+14°56′51\.\d\d″$/)
  })

  it('rounding keeps a longitude in its sign; decimals are cut, never rounded (display §4.1, §4.4)', () => {
    const lon = 59 + 59 / 60 + 59.85 / 3600 // 29°59′59.85″ Taurus
    expect(angleText(lon, angleFmt(ROUND), { kind: 'inSign' })).toBe('29°59′59″')
    expect(angleText(lon, angleFmt(ROUND), { kind: 'lon' })).toBe('59°59′59″')
    expect(shownSign(lon, angleFmt(ROUND))).toBe(1)
    expect(angleText(lon, angleFmt(DEC1), { kind: 'inSign' })).toBe('29°59′59.8″')
    // a plain arc does round over: 0°59′59.6″ of motion is 1°00′00″
    expect(angleText(59 / 60 + 59.6 / 3600, angleFmt(ROUND))).toBe('1°00′00″')
    expect(angleText(20 + 15 / 60 + 29.6 / 3600, angleFmt(ROUND))).toBe('20°15′30″')
    expect(angleText(20 + 15 / 60 + 29.6 / 3600, angleFmt(ROUND), { unit: 'dm' })).toBe('20°15′')
    expect(angleText(20 + 15 / 60 + 59.6 / 3600, angleFmt(ROUND), { unit: 'dm' })).toBe('20°16′')
    expect(angleText(-(3 / 60 + 10.5 / 3600), angleFmt(D), { signed: true })).toBe('−0°03′10″')
    expect(angleText(3 + 59 / 60, angleFmt(D), { signed: true })).toBe('+3°59′00″')
  })

  it('the spoken form says what the text shows', () => {
    const x = 6 + 28 / 60 + 7.775 / 3600
    expect(angleSpoken(x, angleFmt(D))).toBe('6 degrees 28 minutes 7 seconds')
    expect(angleSpoken(x, angleFmt(ROUND))).toBe('6 degrees 28 minutes 8 seconds')
    expect(angleSpoken(x, angleFmt(DEC2))).toBe('6 degrees 28 minutes 7.77 seconds')
    expect(angleSpoken(1 + 1 / 60 + 1.5 / 3600, angleFmt(D), { unit: 'dm' })).toBe('1 degree 1 minute')
    expect(angleSpoken(-(37.5 / 3600), angleFmt(D), { signed: true })).toBe('minus 0 degrees 0 minutes 37 seconds')
    expect(angleUnits(x, angleFmt(DEC2))).toBe(((6 * 60 + 28) * 60 + 7) * 100 + 77)
  })

  it('the spoken form sets its digits in the display’s numerals, as the text does; a unit is singular for exactly 1 in either (SCOPE C173(a), display §4.4, INSTRUMENTS §1.10: it wrote Latin digits under every setting)', () => {
    const DEVA_DEC2 = withFormat({ numerals: 'devanagari', secondsDecimals: 2 })
    const x = 6 + 28 / 60 + 7.775 / 3600
    expect(angleText(x, angleFmt(DEVA_DEC2))).toBe('६°२८′०७.७७″')
    expect(angleSpoken(x, angleFmt(DEVA_DEC2))).toBe('६ degrees २८ minutes ७.७७ seconds')
    expect(angleSpoken(x, angleFmt(withFormat({ numerals: 'devanagari' })), { unit: 'dm' })).toBe('६ degrees २८ minutes')
    expect(angleSpoken(1 + 1 / 60 + 1.5 / 3600, angleFmt(withFormat({ numerals: 'devanagari' })))).toBe('१ degree १ minute १ second')
    expect(angleSpoken(-(37.5 / 3600), angleFmt(withFormat({ numerals: 'devanagari' })), { signed: true })).toBe('minus ० degrees ० minutes ३७ seconds')
    expect(angleSpoken(310.25, angleFmt(withFormat({ numerals: 'devanagari' })), { unit: 'dm', kind: 'lon' })).toBe('३१० degrees १५ minutes')
    // the Latin setting is unchanged
    expect(angleSpoken(x, angleFmt(DEC2))).toBe('6 degrees 28 minutes 7.77 seconds')
  })

  it('the Longitude and Motion columns’ titles state the rule in force', () => {
    expect(longitudeColumnTitle(D)).toBe('Sidereal longitude in the sign, truncated to the second')
    expect(longitudeColumnTitle(ROUND)).toBe('Sidereal longitude in the sign, rounded to the second')
    expect(longitudeColumnTitle(DEC2)).toBe('Sidereal longitude in the sign, truncated to 0.01″')
    expect(longitudeColumnTitle(withFormat({ longitude: 'absolute-dms' }))).toBe('Sidereal longitude, truncated to the second')
    expect(longitudeColumnTitle(withFormat({ longitude: 'decimal' }))).toBe('Sidereal longitude in degrees, truncated to six decimals')
    // rounding sets the decimals aside (display §4.4), and the title says so
    expect(longitudeColumnTitle(withFormat({ angleRounding: 'round-sec-keep-sign', secondsDecimals: 2 }))).toBe('Sidereal longitude in the sign, rounded to the second')
  })

  it('the angle columns hold the widest figure of every format, within both tiers, beside both scrollbars', () => {
    const cols = (graha: number[], rasi: number[], lon: number[], nak: number[], dig: number[], d9: number[]) => ({ graha, rasi, lon, nak, dig, d9 })
    // The default format: DESIGN's widths (U3.md §2) but Dignity 105 at 1440, so Motion has its 83 beside both scrollbars.
    expect(formatColumns(D)).toEqual({ cols: cols([120, 101], [100, 96], [90, 80], [146, 132], [105, 92], [100, 96]), motion: 83, short: 0 })
    // Two decimals in the sign: `29°59′59.99″` (79.0 px) and the Moon's `+15°59′59.99″` (86.8 px).
    expect(formatColumns(DEC2)).toEqual({ cols: cols([118, 101], [100, 96], [90, 86], [146, 132], [88, 87], [100, 96]), motion: 102, short: 0 })
    // Absolute with two decimals, the widest.
    expect(formatColumns(withFormat({ longitude: 'absolute-dms', secondsDecimals: 2 }))).toEqual({ cols: cols([114, 101], [100, 92], [94, 94], [146, 132], [88, 87], [100, 92]), motion: 102, short: 0 })
    // Rounding sets the decimals aside (display §4.4): the default widths.
    expect(formatColumns(withFormat({ angleRounding: 'round-sec-keep-sign', secondsDecimals: 2 }))).toEqual(formatColumns(D))
    const lonFigure = { 'sign-dms': [60.2, 71.2, 79.0], jh: [60.2, 71.2, 79.0], 'absolute-dms': [68.0, 79.0, 86.8], decimal: [73.3, 73.3, 73.3] } as const
    const motionFigure = [68.0, 79.0, 86.8] as const
    // the columns a format never changes: Lord, Bhāva, State, Kāraka, Owns
    const rest1440 = 44 + 60 + 100 + 56 + 56
    const restCompact = 44 + 60 + 92 + 56 + 50
    for (const longitude of ['sign-dms', 'jh', 'absolute-dms', 'decimal'] as const)
      for (const secondsDecimals of [0, 1, 2] as const) {
        const { cols: c, motion, short } = formatColumns(withFormat({ longitude, secondsDecimals }))
        const tag = `${longitude} ${secondsDecimals}`
        // each angle column's content box (Longitude's padding 6, none on its left; Motion, the last cell, 14) holds
        // its widest figure
        for (const w of c.lon) expect(w - 6, tag).toBeGreaterThanOrEqual(lonFigure[longitude][secondsDecimals])
        expect(motion - 14, tag).toBeGreaterThanOrEqual(motionFigure[secondsDecimals])
        // a column that gives room keeps its widest value: Dignity `Moolatrikona` 73.7, Graha `As Ascendant` (22 + 3.1
        // + 60.7, first cell padding 14), Nakṣatra `Uttara Bhadrapada 4` 117.6, Rāśi and D9 `Sg Sagittarius` 78.6
        for (const w of c.dig) expect(w - 12, tag).toBeGreaterThanOrEqual(73.7)
        for (const w of c.graha) expect(w - 14, tag).toBeGreaterThanOrEqual(85.8)
        for (const w of c.nak) expect(w - 12, tag).toBeGreaterThanOrEqual(117.6)
        for (const w of [...c.rasi, ...c.d9]) expect(w - 12, tag).toBeGreaterThanOrEqual(78.6)
        // 1440 × 900: the 1082 px table less both scrollbars (22) holds every column and Motion's need.
        const sum = (i: 0 | 1) => c.graha[i] + c.rasi[i] + c.lon[i] + c.nak[i] + c.dig[i] + c.d9[i]
        expect(rest1440 + sum(0) + motion, tag).toBeLessThanOrEqual(1082 - 22)
        // 1280: the 922 px table less both scrollbars (the workspace scrolls at 1280 × 720, the smallest window).
        expect(restCompact + sum(1), tag).toBeLessThanOrEqual(922 - 22)
        expect(short, tag).toBe(0)
      }
  })
})

describe('the inspector’s focus kind, latitude and list grammar', () => {
  it('a house chosen in the D1 chart from the lagna is the Bhāva; in a varga or the Candra lagna chart it is the Rāśi', () => {
    const L = ref.lagna.sign + 1
    const d1 = houseFocusKind(ref, 4, L, 'ov-D1')
    expect(d1).toEqual({ kind: 'bhava', sign: ref.houses.wholeSign.cuspSigns[3], fromMoon: false, varga: 'D1' })
    // a chart the inspector cannot name, counted from the natal lagna: still the bhāva
    expect(houseFocusKind(ref, 4, L, 'jm-drishti').kind).toBe('bhava')
    const d9L = ref.vargas.charts.D9!.positions.As!.sign + 1
    const d9 = houseFocusKind(ref, 1, d9L, 'ov-D9')
    expect(d9).toEqual({ kind: 'rasi', sign: d9L - 1, fromMoon: false, varga: 'D9' })
    const moon = houseFocusKind(ref, 1, ref.bodies.Mo.sign + 1, 'ov-moon')
    expect(moon).toEqual({ kind: 'rasi', sign: ref.bodies.Mo.sign, fromMoon: true, varga: 'D1' })
    // a D1 chart drawn from another lagna sign (its house 4 is not the natal 4th's sign): the sign
    expect(houseFocusKind(ref, 4, (L % 12) + 1, 'ov-D1').kind).toBe('rasi')
  })

  it('the latitude’s sign and side follow the figure as shown: 0°00′00″ is unsigned and on the ecliptic', () => {
    expect(latitudeShown(0.0000001)).toEqual({ text: '0°00′00″', side: 'on' })
    expect(latitudeShown(-0.0000001)).toEqual({ text: '0°00′00″', side: 'on' })
    expect(latitudeShown(0)).toEqual({ text: '0°00′00″', side: 'on' })
    expect(latitudeShown(1.5)).toEqual({ text: '+1°30′00″', side: 'north' })
    expect(latitudeShown(-1.5)).toEqual({ text: '−1°30′00″', side: 'south' })
    // one shown hundredth of a second is enough for a side
    expect(latitudeShown(0.01 / 3600 + 1e-12, angleFmt(DEC2))).toEqual({ text: '+0°00′00.01″', side: 'north' })
    expect(latitudeShown(0.004 / 3600, angleFmt(DEC2))).toEqual({ text: '0°00′00.00″', side: 'on' })
    // the engine's Sun: its latitude is a few ten-thousandths of a second, so it is written on the ecliptic
    expect(Math.abs(ref.bodies.Su.lat) * 3600).toBeLessThan(1)
    expect(latitudeShown(ref.bodies.Su.lat).side).toBe('on')
  })

  it('the latitude’s side is the prototype’s words (`south of ecliptic`); a figure of zeros is on the ecliptic', () => {
    expect(LATITUDE_SIDE_WORDS).toEqual({ north: 'north of ecliptic', south: 'south of ecliptic', on: 'on the ecliptic' })
    const proto = readFileSync(resolve('docs/plan/design/prototype/js/components.js'), 'utf8')
    expect(proto).toContain("${b.lat >= 0 ? 'north' : 'south'} of ecliptic")
    const src = readFileSync(resolve('src/renderer/src/components/Inspector.tsx'), 'utf8')
    expect(src).toContain('{LATITUDE_SIDE_WORDS[l.side]}')
    expect(src).not.toMatch(/of the ecliptic`/)
  })

  // Every aside opens with a no-break word space, so a selection, a copy and the accessible text keep a value and its
  // aside apart (`+14°56′51″ per day`). Round 4's QA copied `Śatruenemy`, `+14°56′51″per day`: the plain aside had only
  // its 5 px CSS margin, and this test expected that markup (`<span class="t3"><span>…`), now stale. The margin is cut
  // to 1.78 px (overview.css), so the drawn gap is the 5 px it was (the e2e measures it).
  it('a lead aside opens with ` · ` one no-break word space from its value (no aside margin); a plain aside opens with a no-break word space', () => {
    const lead = renderToStaticMarkup(createElement(Facts, { items: ['lord Sa', null, 'civil Saturday'], lead: true }))
    // the lead `·` and the list's own are each one no-break space from what precedes them
    expect(lead).toBe('<span class="t3 lead">\u00a0· <span><span class="nw">lord Sa\u00a0·</span></span><span> <span class="nw">civil Saturday</span></span></span>')
    const plain = renderToStaticMarkup(createElement(Facts, { items: ['until 07:04'] }))
    expect(plain).toBe('<span class="t3">\u00a0<span><span class="nw">until 07:04</span></span></span>')
    expect(renderToStaticMarkup(createElement(Facts, { items: [null, false], lead: true }))).toBe('')
    expect(renderToStaticMarkup(createElement(Facts, { items: [null, false] }))).toBe('')
    // the one aside primitive: a string is chrome text (its IAST words tagged), `nw` one unbroken unit
    expect(renderToStaticMarkup(createElement(Aside, { children: 'vargottama' }))).toBe('<span class="t3">\u00a0vargottama</span>')
    expect(renderToStaticMarkup(createElement(Aside, { children: 'same as rāśi' }))).toBe('<span class="t3">\u00a0same as <span lang="sa-Latn">rāśi</span></span>')
    // (the Bhāva focus's partial-aspect note, W17: one wording on both focuses)
    expect(renderToStaticMarkup(createElement(Aside, { children: '(listed, not drawn)', nw: true }))).toBe('<span class="t3 nw">\u00a0(listed, not drawn)</span>')
    expect(renderToStaticMarkup(createElement(Aside, { children: createElement('b', null, 'x') }))).toBe('<span class="t3">\u00a0<b>x</b></span>')
  })

  it('no inspector aside is set off by a margin alone: every muted aside is an `Aside`, the Latitude side follows a word space', () => {
    const ins = readFileSync(resolve('src/renderer/src/components/Inspector.tsx'), 'utf8')
    const pb = readFileSync(resolve('src/renderer/src/components/PanchangaBlock.tsx'), 'utf8')
    // a `t3` span in a kv row is an Aside, a Facts list, or a `solo` word after a written space (`Siddhārthī south`)
    for (const src of [ins, pb]) for (const m of src.matchAll(/<(?:span|Deg)[^>]*className="([^"]*\bt3\b[^"]*)"/g)) expect(m[1]).toMatch(/\b(solo|lead)\b|^t3$/)
    // the one bare `t3` span left is the Why section's seed line (`balance; Ma MD ends`), outside the kv rows, a written
    // space after it; the pañcāṅga block has none
    expect([...ins.matchAll(/<span className="t3">/g)].length).toBe(1)
    expect([...pb.matchAll(/<span className="t3">/g)].length).toBe(0)
    expect(ins).toContain('<span className="t3">\n                  balance;')
    // (the word space sits between the two spans, written `{' '}`, never a margin alone; updated, S17-A5: under an
    // unknown time the day's range is its own component, `LatitudeDay`, its side after the same written space)
    expect(ins).toMatch(/<span className="num pre-aside">\{l\.text\}<\/span>\{' '\}\s*<span className="t3 solo nw">\{LATITUDE_SIDE_WORDS\[l\.side\]\}/)
    expect(ins).toMatch(/<\/Part>\s*<\/span>\s*\{!v\.side && \(\s*<>\s*\{' '\}\s*<span className="t3 solo nw">\{LATITUDE_SIDE_WORDS\[lo\.side\]\}/)
    expect(ins).not.toMatch(/pre-aside[^\n]*\n\s*<wbr \/>/)
    // the empty token is the shared one (ui.tsx `None`, W15: its word for a screen reader only, left out of a selection
    // so a copy reads `—`; shell.test.ts holds its markup and the Calita test below the inspector's), never a local copy
    // (this read the inspector's own copy's markup, one of five)
    expect(ins).toMatch(/import \{[^}]*\bNone\b[^}]*\} from '\.\/ui'/)
    expect(ins).not.toMatch(/function None\b/)
    expect(ins).not.toContain('<SrText>none</SrText>')
    // and the Grahas table's empty cells the same shared token (its local `t3 none` copy is gone)
    const pt = readFileSync(resolve('src/renderer/src/components/PlanetTable.tsx'), 'utf8')
    expect(pt).toMatch(/import \{[^}]*\bNone\b[^}]*\} from '\.\/ui'/)
    expect(pt).not.toContain('<SrText>none</SrText>')
    const css = readFileSync(resolve('src/renderer/src/styles/views/overview.css'), 'utf8')
    const rule = (sel: string): string => css.slice(css.indexOf(`${sel} {`)).split('}')[0] ?? ''
    // a :has() inside a :has() is invalid CSS and drops its whole rule with every selector beside it (a key's rule
    // `dt:has(+ dd:is(.vy, :has(.vy)))` listed with the marked values' did: their 18 px lines were lost, W18)
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const hasArgs = [...bare.matchAll(/:has\(/g)].map((m) => {
      let depth = 1
      let i = m.index + 5
      for (; i < bare.length && depth > 0; i++) depth += bare[i] === '(' ? 1 : bare[i] === ')' ? -1 : 0
      return bare.slice(m.index + 5, i - 1)
    })
    expect(hasArgs.length).toBeGreaterThan(0)
    expect(hasArgs.filter((a) => a.includes(':has('))).toEqual([])
    // 1.78 px + Inter's 12 px word space (550/2048 em = 3.22 px) = the 5 px the asides drew; the gloss's 0.96 px + the
    // same space = base.css's 0.38em at 11 px (4.18 px)
    expect(rule('.view-overview .kv dd .t3')).toContain('margin-left: 1.78px;')
    expect(rule('.view-overview .kv dd .pre-aside')).toContain('margin-right: 1.78px;')
    expect(rule('.view-overview .kv dd .deva-gloss')).toContain('margin-left: 0.96px;')
    expect(Math.abs(1.78 + (550 / 2048) * 12 - 5)).toBeLessThan(0.005)
    expect(Math.abs(0.96 + (550 / 2048) * 12 - 0.38 * 11)).toBeLessThan(0.005)
  })
})

describe('the legend’s keys, its marker sample and the bhāva system’s name', () => {
  it('the marker key draws a graha whose D1 token carries the marker, combust first, with the token’s whole run', () => {
    expect(legendMarkerSample((p) => markersFor(ref, p, 'D1', D))).toEqual({ p: 'Ma', run: ['combust'] })
    expect(legendMarkerSample((p) => (p === 'Ju' ? ['retro'] : []))).toEqual({ p: 'Ju', run: ['retro'] })
    // chartScene writes a retrograde, combust token's run R then C (`MeRC`): the sample is that token, not half of it
    expect(legendMarkerSample((p) => (p === 'Me' ? ['retro', 'combust', 'exalt'] : []))).toEqual({ p: 'Me', run: ['retro', 'combust'] })
    // where the class draws no C (XS), no combust run is sampled: a retrograde graha is, without its C
    expect(legendMarkerSample((p) => (p === 'Me' ? ['retro', 'combust'] : []), false)).toEqual({ p: 'Me', run: ['retro'] })
    expect(legendMarkerSample((p) => (p === 'Ve' ? ['combust'] : p === 'Sa' ? ['retro'] : []), false)).toEqual({ p: 'Sa', run: ['retro'] })
    expect(legendMarkerSample((p) => (p === 'Ve' ? ['combust'] : []), false)).toBeNull()
    // the display's markers reach the sample through the chart's own marker list
    expect(legendMarkerSample((p) => markersFor(ref, p, 'D1', withMarkers({ combust: false, retrograde: false })))).toBeNull()
    expect(legendMarkerSample(() => [])).toBeNull()
  })

  it('keys exactly what the slot charts draw: the style’s own mark, the rule, the markers, the arrows, the hatch', () => {
    const M = sizeClass(324, 2)
    const XS = sizeClass(200, 2)
    const with_ = (o: Partial<DisplaySettings>): DisplaySettings => ({ ...D, ...o })
    // the defaults (South, corner slash): every key, the South slash for the style's mark, never the Moon's ring
    expect(legendPlan(D, M)).toEqual({ lord: true, R: true, C: true, arrows: true, up: true, down: true, focus: true, hatch: 'full', mark: 'corner-slash' })
    expect(legendPlan(with_({ chartStyle: 'south', south: { ...D.south, lagnaMarker: 'full-diagonal' } }), M).mark).toBe('full-diagonal')
    expect(legendPlan(with_({ chartStyle: 'south', south: { ...D.south, lagnaMarker: 'text-only' } }), M).mark).toBeNull()
    // North keys the ring only while the charts draw it; East always draws its lagna edge
    expect(legendPlan(with_({ chartStyle: 'north' }), M).mark).toBe('ring')
    expect(legendPlan(with_({ chartStyle: 'north', chartAids: { ...D.chartAids, moonRing: false } }), M).mark).toBeNull()
    expect(legendPlan(with_({ chartStyle: 'east', chartAids: { ...D.chartAids, moonRing: true } }), M).mark).toBe('edge')
    // chartAids.lagnaLordUnderline off: the charts draw no rule, so no lagna-lord key
    expect(legendPlan(with_({ chartAids: { ...D.chartAids, lagnaLordUnderline: false } }), M).lord).toBe(false)
    // display.markers and the size class: XS draws R only and no arrows (D26)
    expect(legendPlan(withMarkers({ combust: false }), M)).toMatchObject({ R: true, C: false })
    expect(legendPlan(withMarkers({ retrograde: false, exaltDebil: false }), M)).toMatchObject({ R: false, C: true, arrows: false })
    expect(legendPlan(D, XS)).toMatchObject({ R: true, C: false, arrows: false })
    // the hatch, named for the dṛṣṭi the charts hatch; none while aspects are off
    expect(legendPlan(with_({ aspects: { ...D.aspects, mode: 'off' } }), M).hatch).toBeNull()
    expect(legendPlan(with_({ aspects: { ...D.aspects, kind: 'rasi' } }), M).hatch).toBe('rasi')
    expect(legendPlan(with_({ aspects: { ...D.aspects, grades: 'all' } }), M).hatch).toBe('graha')
    // what the charts draw narrows the keys: no C without a combust token, one arrow when one is drawn, no focus or
    // hatch while nothing is focused
    const none = { R: false, C: false, up: false, down: false, focus: false, hatch: false }
    expect(legendPlan(D, M, none)).toMatchObject({ R: false, C: false, arrows: false, up: false, down: false, focus: false, hatch: null })
    expect(legendPlan(D, M, { ...none, R: true, down: true })).toMatchObject({ R: true, C: false, arrows: true, up: false, down: true })
    expect(legendPlan(D, XS, { ...none, C: true, up: true })).toMatchObject({ C: false, arrows: false, up: false })
    expect(legendPlan(D, M, { ...none, focus: true, hatch: true })).toMatchObject({ focus: true, hatch: 'full' })
    expect(legendPlan(with_({ aspects: { ...D.aspects, mode: 'off' } }), M, { ...none, focus: true, hatch: true }).hatch).toBeNull()
  })

  it('legendDrawn reads the slot charts’ own tokens and focus: markers carried, the fill and the hatch while focused', () => {
    const slots = [
      { varga: 'D1', from: 'lagna', chartId: 'ov-D1' },
      { varga: 'D1', from: 'moon', chartId: 'ov-moon' },
      { varga: 'D9', from: 'lagna', chartId: 'ov-D9' },
    ] as const
    // the e2e chart (Chennai 1980): Ma, Ju and Sa retrograde, no combust graha (engine), so R is drawn and C is not
    const grahas = POINT_IDS.filter((p) => p !== 'As')
    // arrows: the nodes' only under markers.nodesDignity (off by default), as labels' `arrowOf`
    const dignified = grahas.filter((p) => D.markers.nodesDignity || (p !== 'Ra' && p !== 'Ke'))
    expect(grahas.some((p) => chennai.dignity.combustion[p as Exclude<PointId, 'As'>]?.combust)).toBe(false)
    const idle = legendDrawn(chennai, slots, D, null)
    expect(idle).toMatchObject({ R: true, C: false, focus: false, hatch: false })
    // the arrows are the tokens': D1 from `dignity.dignity`, the varga from its own positions
    const d1 = dignified.map((p) => chennai.dignity.dignity[p as Exclude<PointId, 'As'>])
    const d9 = dignified.map((p) => chennai.vargas.charts.D9!.positions[p]!.dignity)
    // this chart's Moon is debilitated in D9 (Vṛścika navāṃśa), and no graha is exalted in either: ↓ only
    expect(chennai.vargas.charts.D9!.positions.Mo!.dignity?.inDebilSign).toBe(true)
    expect(idle.up).toBe(d1.includes('exalted') || d9.some((x) => x?.inExaltSign === true))
    expect(idle.down).toBe(d1.includes('debilitated') || d9.some((x) => x?.inDebilSign === true))
    expect(idle).toMatchObject({ up: false, down: true })
    // the reference chart's Mars is combust: C is drawn
    expect(legendDrawn(ref, slots, D, null).C).toBe(true)
    // a graha focused (from the table: every slot): its sign's fill and its dṛṣṭi hatched in D1 and Candra
    expect(legendDrawn(chennai, slots, D, { kind: 'graha', code: 'Mo' })).toMatchObject({ focus: true, hatch: true })
    // a house focused: the fill, no hatch
    expect(legendDrawn(chennai, slots, D, { kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign: chennai.lagna.sign + 1 })).toMatchObject({ focus: true, hatch: false })
    // aspects off: the charts hatch nothing
    expect(legendDrawn(chennai, slots, { ...D, aspects: { ...D.aspects, mode: 'off' } }, { kind: 'graha', code: 'Mo' }).hatch).toBe(false)
    // unsynchronised selection: a house chosen in the D9 slot lights the D9 slot only, still a fill
    expect(legendDrawn(chennai, slots, { ...D, sync: { ...D.sync, selection: false } }, { kind: 'house', h: 1, chartId: 'ov-D9', lagnaSign: 1 }).focus).toBe(true)
    // markers off: nothing carried
    expect(legendDrawn(chennai, slots, withMarkers({ retrograde: false, combust: false, exaltDebil: false }), null)).toMatchObject({ R: false, C: false, up: false, down: false })
  })

  it('sets the marker sample as the slot charts set theirs (D26; U2 layout), by size class', () => {
    const at = (s: number, dpr: number): ReturnType<typeof legendMarkerAt> => legendMarkerAt(20, { ...sizeClass(s, dpr), dpr })
    // The marker is the charts' own size (`sizeClass().mk`): 10 px at every DPR since U2 raised the chart's sheet to
    // MIN_CHART_FONT (SCOPE I4; it was 9 at 2x when these values were first written, so the 2x cases moved with it).
    for (const [s, dpr] of [[324, 2], [270, 2], [270, 1], [324, 1]] as const) expect(at(s, dpr).size, `${s} @${dpr}x`).toBe(sizeClass(s, dpr).mk)
    // M (1440 × 900, s = 324) at 2x: a 10 px superscript after a 1 px lead, its baseline 0.42·0.68·1.35·11 = 4.24 px
    // up, on the half-pixel grid: y 7 under the 11 px abbreviation's baseline 11
    expect(at(324, 2)).toEqual({ x: 21, y: 7, size: 10, ls: 0.6 })
    // S (1280 × 900, s = 270) at 2x: a suffix with no lead, raised until its cap meets the abbreviation's,
    // max(1, 0.727·(11 − 10)) = 1 px: y 10 (an S chart's 11 px token raises its marker as far)
    expect(at(270, 2)).toEqual({ x: 20, y: 10, size: 10, ls: 0.6 })
    expect(LG_BASE - at(270, 2).y).toBe(1)
    // at 1x likewise: raised 1 px; the M superscript rounds to y 7
    expect(at(270, 1)).toEqual({ x: 20, y: 10, size: 10, ls: 0.6 })
    expect(at(324, 1)).toEqual({ x: 21, y: 7, size: 10, ls: 0.6 })
  })

  it('draws the lagna lord’s rule where the charts draw theirs: under the baseline, or past a hanging vowel sign', () => {
    // a Latin abbreviation: 2.5 px under the lord's baseline 10, as a 1.5 px stroke on the 2x grid (3 device px: odd)
    expect(legendRuleY('Ju', 2)).toBe(12.75)
    // गु hangs (its ु): past 0.28·11 px of ink, 1.25 px clear, half the rule: 10 + 5.08 → 15.25 on the grid
    expect(legendRuleY('गु', 2)).toBe(15.25)
    expect(legendRuleY('बृ', 2)).toBe(15.25)
    // च (Mo) does not hang: the Latin offset
    expect(legendRuleY('च', 2)).toBe(12.75)
    // at 1x the 1.5 px stroke is 2 device px (even): on the whole pixel
    expect(legendRuleY('Ju', 1)).toBe(13)
  })

  it('a Porphyry fallback is named as Porphyry, for the bhāva cusps and a chalit on the same system', () => {
    expect(bhavaSystemLabel('placidus', false)).toBe('Placidus')
    // In the engine's words, never "undefined" in what a reader sees (W4; the requirement updated from `Porphyry
    // (Placidus undefined at this latitude)`): the engine's HOUSES_POLAR_FALLBACK note says the cusps are "not computed
    // beyond the polar circle", and the label says the same of a real polar Placidus chart (Tromsø, 69.65° N).
    expect(bhavaSystemLabel('placidus', true)).toBe('Porphyry (Placidus not computed beyond the polar circle)')
    const tromso = computeChart(
      { name: 'Tromsø Placidus', dateTime: { year: 1990, month: 12, day: 15, hour: 12, minute: 0, second: 0 }, place: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }, timeMode: 'zone' },
      mergeCalcSettings({ core: { houses: { bhavaSystem: 'placidus' } } }),
      { sensitivity: false },
    )
    expect(tromso.houses.bhava.fallbackToPorphyry).toBe(true)
    const note = tromso.warnings.find((w) => w.code === 'HOUSES_POLAR_FALLBACK')?.message ?? ''
    expect(note).toContain('Placidus cusps are not computed beyond the polar circle')
    expect(bhavaSystemLabel(tromso.houses.bhava.system, true)).toBe('Porphyry (Placidus not computed beyond the polar circle)')
    for (const h of [tromso, ref]) expect(bhavaSystemLabel(h.houses.bhava.system, h.houses.bhava.fallbackToPorphyry)).not.toMatch(/undefined/)
    const polar = { ...ref, houses: { ...ref.houses, bhava: { ...ref.houses.bhava, system: 'placidus' as const, fallbackToPorphyry: true }, chalit: { ...ref.houses.chalit, system: 'placidus' as const } } }
    expect(chalitSystemLabel(polar)).toBe('Porphyry (Placidus not computed beyond the polar circle)')
    const other = { ...polar, houses: { ...polar.houses, chalit: { ...polar.houses.chalit, system: 'sripati' as const } } }
    expect(chalitSystemLabel(other)).toBe('Śrīpati')
    expect(chalitSystemLabel(ref)).toBe('Śrīpati')
  })
})

describe('the birth pañcāṅga’s words and times (one policy: the label mode scripts the Sanskrit, never an English word)', () => {
  const IST: Zone = { kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' }
  // 1980-03-16 05:52:30 IST = 1980-03-16 00:22:30 UT
  const JD_NEXT = 2444314.5 + (22 * 60 + 30) / 86400
  const JD_SAME = 2444313.5 + (12 * 3600) / 86400 // 1980-03-15 12:00 UT = 17:30 IST

  it('an end time is the clock and a day offset (“05:52 +1d”), never a month name; its title is the full date, seconds and zone', () => {
    expect(PB.birthDay(JD_SAME, IST)).toBe('1980-03-15')
    const next = PB.birthDayTime(JD_NEXT, IST, '1980-03-15', D, 'IST')
    expect([next.time, next.plus]).toEqual(['05:52', '+1d'])
    expect(next.title).toBe('1980-03-16 05:52:30 IST')
    const same = PB.birthDayTime(JD_SAME, IST, '1980-03-15', D, 'IST')
    expect([same.time, same.plus]).toEqual(['17:30', null])
    // the extended-24h form writes the same instant as 29:52, as the Pañcāṅga view does (model/panchangaDay dayClock)
    const ext = PB.birthDayTime(JD_NEXT, IST, '1980-03-15', withFormat({ pastMidnight: 'extended-24h' }), 'IST')
    expect([ext.time, ext.plus]).toEqual(['29:52', null])
    for (const t of [next, same]) expect(`${t.time} ${t.plus ?? ''} ${t.title}`).not.toMatch(/[A-Z][a-z]{2}\b|upto/)
  })

  it('a time on a birthplace clock is named by the segment in force at it (U3-f item 8: spanZone, as the Dashas view), never by the birth’s offset after the clock changed', () => {
    // a Calcutta-style clock: local mean time, then a fixed 05:30 legal time from 1980-03-15 18:00 UT, then the zone
    const SWITCH = Date.UTC(1980, 2, 15, 18, 0, 0)
    const ZONE_FROM = Date.UTC(1980, 2, 16, 3, 0, 0)
    const lmt = 353 + 28 / 60
    const clock: Zone = {
      kind: 'clock',
      segments: [
        { fromUtcMs: null, kind: 'fixed', offsetMinutes: lmt },
        { fromUtcMs: SWITCH, kind: 'fixed', offsetMinutes: 330 },
        { fromUtcMs: ZONE_FROM, kind: 'zone', zone: 'Asia/Kolkata' },
      ],
      label: 'LMT UTC+05:53:28',
    }
    const birth = { offsetMinutes: lmt, utcIso: '1980-03-15T06:00:00Z' }
    const jdOf = (ms: number): number => ms / 86400000 + 2440587.5
    // the birth's own segment keeps the birth's label
    const before = PB.birthTimeZone(jdOf(Date.UTC(1980, 2, 15, 12, 0, 0)), clock, 'IN', birth)
    expect(before.name).toBe('LMT UTC+05:53:28')
    expect(before.zone).toMatchObject({ kind: 'fixed', offsetMinutes: lmt })
    // an end time after the switch: the 05:30 segment, named by its offset (the bug wrote the birth's LMT label)
    const after = PB.birthTimeZone(jdOf(Date.UTC(1980, 2, 15, 20, 0, 0)), clock, 'IN', birth)
    expect(after.name).not.toBe('LMT UTC+05:53:28')
    expect(after.zone).toMatchObject({ kind: 'fixed', offsetMinutes: 330 })
    expect(after.name).toMatch(/^UTC\+05:30/)
    // and its wall time is that segment's: 20:00 UT is 01:30 the next day on 05:30
    expect(PB.birthDayTime(jdOf(Date.UTC(1980, 2, 15, 20, 0, 0)), after.zone, '1980-03-15', D, after.name).title).toBe(`1980-03-16 01:30:00 ${after.name}`)
    // once the zone is in force, the zone's own name
    const zoned = PB.birthTimeZone(jdOf(Date.UTC(1980, 2, 16, 6, 0, 0)), clock, 'IN', birth)
    expect(zoned.zone).toMatchObject({ kind: 'iana', zone: 'Asia/Kolkata' })
    expect(zoned.name).not.toBe('LMT UTC+05:53:28')
    // an IANA or fixed zone is unchanged
    expect(PB.birthTimeZone(JD_SAME, IST, 'IN', { offsetMinutes: 330, utcIso: null }).zone).toBe(IST)
    // the block reads every time through it: `BirthTime` draws `birthTimeShown`'s reading, which names the zone of the
    // instant it reads (the chart's own instant from its UTC echo, cohesion U3-q1 item 2; so the call moved there)
    const src = readFileSync(resolve('src/renderer/src/components/PanchangaBlock.tsx'), 'utf8')
    expect(src).toMatch(/const z = birthTimeZone\(j, at\.zone, at\.countryCode, at\.time\)/)
    expect(src).toMatch(/const c = birthTimeShown\(jd, \{ zone, day, countryCode, time \}, display\)/)
    expect(src).not.toMatch(/zoneAbbr\(jd, zone, countryCode, null\) \?\? zone\.label/)
  })

  it('the asides’ connectives are English in every label mode; no Hindi connective is written', () => {
    expect(Object.values(PB.BIRTH_WORDS).join(' ')).toMatch(/^[\x20-\x7E—]+$/)
    expect(PB.BIRTH_WORDS.until).toBe('until')
    expect(PB.BIRTH_WORDS.lord).toBe('lord')
    const src = readFileSync(resolve('src/renderer/src/components/PanchangaBlock.tsx'), 'utf8')
    expect(src).not.toMatch(/स्वामी|'तक'|'से'|लौकिक|उत्तरी|दक्षिणी|स्पष्ट|मध्यम|upto/)
  })

  it('the ayana’s saṃkrānti is the one Sanskrit term, in the mode’s script with its own tag; the anusvāra is ṃ', () => {
    expect(PB.ayanaFrom('sidereal', 'uttarayana', 'iast')).toEqual({ pre: 'from', term: 'Makara saṃkrānti', lang: 'sa-Latn' })
    expect(PB.ayanaFrom('sidereal', 'dakshinayana', 'iast')).toEqual({ pre: 'from', term: 'Karka saṃkrānti', lang: 'sa-Latn' })
    expect(PB.ayanaFrom('sidereal', 'uttarayana', 'hi')).toEqual({ pre: 'from', term: 'मकर संक्रान्ति', lang: 'sa-Deva' })
    // English mode writes the Sanskrit term in IAST (model/names sanskritMode), never `Makara Sankranti`
    expect(PB.ayanaFrom('sidereal', 'uttarayana', 'en')).toEqual({ pre: 'from', term: 'Makara saṃkrānti', lang: 'sa-Latn' })
    expect(PB.ayanaFrom('tropical', 'uttarayana', 'hi').term).toBeNull()
    expect(PB.ayanaFrom('tropical', 'uttarayana', 'hi').pre).toMatch(/^[\x20-\x7E]+$/)
    const all = [PB.CALENDAR_NOTE, PB.SAMVATSARA_SOUTH_RULE, ...Object.values(PB.SAMVATSARA_NORTH_RULE)].join(' ')
    expect(all).not.toMatch(/ṅkr|Saka\b|Vikram\b|Vikrama saṃvat|VS\b/)
    const src = readFileSync(resolve('src/renderer/src/components/PanchangaBlock.tsx'), 'utf8')
    // every Sanskrit name and term is written in the names module's Sanskrit mode (IAST in English mode too)
    for (const call of ['samvatsaraName', 'ayanaName', 'rituName']) expect(src, call).toMatch(new RegExp(`${call}\\([^)]*, sm\\)`))
    expect(src).not.toMatch(/tri\([^)]*, mode\)/)
    // (the engine's setting key jovianAtMeshaSankranti is an identifier, not text)
    expect(src).not.toMatch(/saṅkr|\bSankranti/)
  })
})

describe('the inspector’s names and its empty state', () => {
  const STYLES = ['iast', 'simple', 'devanagari', 'short'] as const
  const SCRIPTS = ['en', 'hi'] as const
  // names of two words and short forms keep their space or point (`Purva Phalguni`, `पूर्व फाल्गुनी`, `पू.फ`)
  const DEVA = /^[\u0900-\u097F][\u0900-\u097F .]*$/u
  const ASCII = /^[A-Za-z][A-Za-z .-]*$/
  const LATIN = /^\p{Script=Latin}[\p{Script=Latin} .-]*$/u

  it('a nakṣatra’s tag is the script its name style writes: Devanagari hi, plain ASCII English, IAST sa-Latn', () => {
    for (const nameStyle of STYLES) {
      for (const script of SCRIPTS) {
        const d = { ...D, labels: { ...D.labels, script }, nakshatra: { nameStyle } }
        const m = nakshatraMode(d)
        for (let i = 0; i < 27; i++) {
          const name = nakshatraName(i, d)
          if (m === 'hi') expect(name, `${nameStyle}/${script} ${i}`).toMatch(DEVA)
          else if (m === 'en') expect(name, `${nameStyle}/${script} ${i}`).toMatch(ASCII)
          else expect(name, `${nameStyle}/${script} ${i}`).toMatch(LATIN)
        }
      }
    }
    // the names module's own rule, for every style and script (one rule: the tag cannot drift from the spelling)
    for (const nameStyle of STYLES) for (const script of SCRIPTS) expect(nakshatraMode({ labels: { ...D.labels, script }, nakshatra: { nameStyle } })).toBe(nakshatraNameMode({ labels: { ...D.labels, script }, nakshatra: { nameStyle } }))
    // the three label modes' own pairs (model/names labelModePatch)
    expect(nakshatraMode({ labels: { ...D.labels, script: 'en' }, nakshatra: { nameStyle: 'iast' } })).toBe('iast')
    expect(nakshatraMode({ labels: { ...D.labels, script: 'hi' }, nakshatra: { nameStyle: 'devanagari' } })).toBe('hi')
    // a name style set apart from the label script (Settings): the name's own script, not the label mode's
    expect(nakshatraMode({ labels: { ...D.labels, script: 'en' }, nakshatra: { nameStyle: 'devanagari' } })).toBe('hi')
    expect(nakshatraMode({ labels: { ...D.labels, script: 'hi' }, nakshatra: { nameStyle: 'iast' } })).toBe('iast')
  })

  it('the inspector names every nakṣatra through one component (kv row, Why heading, the seed, the birth facts)', () => {
    const src = readFileSync(resolve('src/renderer/src/components/Inspector.tsx'), 'utf8')
    // one call of nakshatraName, inside NakName; no visible IAST spelling read straight from the table
    expect(src.match(/nakshatraName\(/g)).toHaveLength(1)
    expect(src).toMatch(/function NakName\([^)]*\)[^{]*\{\s*const \{ display \} = useApp\(\)\s*return <Nm mode=\{nakshatraMode\(display\)\}>\{nakshatraName\(index, display\)\}<\/Nm>/)
    expect(src).toMatch(/Why <NakName index=\{nak\.index\} \/>/)
    expect(src).toMatch(/Seeds <span lang="sa-Latn">Viṃśottarī<\/span>: <NakName index=\{nak\.index\} \/>/)
    expect(src).not.toMatch(/>\{N\.iast\}</)
    // the table's cell follows the same rule
    expect(readFileSync(resolve('src/renderer/src/components/PlanetTable.tsx'), 'utf8')).toMatch(/<Nm mode=\{nakshatraMode\(display\)\}>\s*\{nakshatraName\(nak\.index, display\)\}/)
  })

  it('a focused period opens U4’s period inspector, not a stub', () => {
    const src = readFileSync(resolve('src/renderer/src/components/Inspector.tsx'), 'utf8')
    expect(src).toMatch(/\{period \? \(\s*<PeriodInspector chart=\{chart\} p=\{period\} \/>/)
    expect(src).not.toMatch(/function PeriodFocus/)
  })

  it('every view has a hint with nothing focused, naming only what that view offers', () => {
    const text = Object.fromEntries(SECTION_DEFS.map((s) => [s.id, hintText(noFocusHint(s.id, true))]))
    for (const steps of [true, false]) {
      for (const s of SECTION_DEFS) {
        const t = hintText(noFocusHint(s.id, steps))
        expect(t, s.id).toMatch(/^[A-Z][^]*[^.]\.$/)
        expect(t, s.id).not.toMatch(/\s[,.]|\.\s*\.|,,|\s{2}/)
        // every IAST word is a tagged run (lang="sa-Latn"), never loose in the chrome; the anusvāra is ṃ
        for (const r of noFocusHint(s.id, steps)) if (typeof r === 'string') expect(r, `${s.id}: “${r}”`).not.toMatch(/[āīūṛṝḷṅñṭḍṇśṣṃḥĀĪŪṚṜḶṄÑṬḌṆŚṢṂḤ]/)
        expect(t, s.id).not.toMatch(/\b\w*m(?=[śsh])/u)
      }
    }
    // the Daśā view: its tree, its lanes, Now and the Sibling / Level keys; no chart, table, graha or bhāva
    expect(text.dashas).toMatch(/\btree\b/)
    expect(text.dashas).toMatch(/\blanes?\b/)
    expect(text.dashas).toMatch(/\bNow\b/)
    expect(text.dashas).toMatch(/\bSibling\b.*\bLevel\b/)
    expect(text.dashas).not.toMatch(/\b(chart|table|graha|bhāva)\b/u)
    // Overview keeps its grahas and bhāvas in a chart or the table
    expect(text.overview).toBe('Select a graha or a bhāva in a chart or the table, or step through daśā changes with the time bar’s arrows.')
    // the Pañcāṅga view has no chart and no graha to select: the Orrery's cells, which its Selected cell section names
    // (SCOPE C70; it said nothing there takes the focus beside the section naming the cell just selected)
    expect(text.panchanga).not.toMatch(/\b(chart|table|graha|focus)\b/u)
    expect(text.panchanga).toBe('Select a cell on the dial or a row of the limb list: Selected cell names it. Step through daśā changes with the time bar’s arrows.')
    // the Daśā view's own keys step through its periods: the time bar's arrows are not its advice
    expect(hintText(noFocusHint('dashas', true))).toBe(hintText(noFocusHint('dashas', false)))
    expect(text.dashas).not.toMatch(/time bar/)
    // a view without charts never points at one; a view without tables never at a table
    expect(text.strength).not.toMatch(/\bchart\b/)
    expect(text.vargas).not.toMatch(/\btable\b/)
    expect(text.transits).not.toMatch(/\btable\b/)
  })

  it('with the birth time unknown no hint sends the reader to the time bar’s arrows, which step nowhere then (W9)', () => {
    // The predicate the inspector passes is the one the time bar uses for the arrows' aria-disabled (shell/timeline
    // `barDashaState`): a known time steps, an unknown one does not.
    const ut = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}), { sensitivity: false })
    expect(barDashaState(chennai).kind).toBe('known')
    expect(barDashaState(ut).kind).toBe('unknownTime')
    for (const s of SECTION_DEFS) {
      const t = hintText(noFocusHint(s.id, barDashaState(ut).kind === 'known'))
      expect(t, s.id).not.toMatch(/time bar|arrows|step through/i)
      // and the view's own advice stays, unchanged
      expect(hintText(noFocusHint(s.id, barDashaState(chennai).kind === 'known')).startsWith(t.slice(0, -1)), s.id).toBe(true)
    }
    expect(hintText(noFocusHint('panchanga', false))).toBe('Select a cell on the dial or a row of the limb list: Selected cell names it.')
    expect(hintText(noFocusHint('overview', false))).toBe('Select a graha or a bhāva in a chart or the table.')
    // the inspector passes exactly that predicate
    // (updated: and the Yogas view's column 2, inspector-unknown.test.ts)
    expect(readFileSync(resolve('src/renderer/src/components/Inspector.tsx'), 'utf8')).toMatch(/noFocusHint\(section, barDashaState\(chart\)\.kind === 'known', yogaFigure\)/)
  })
})

describe('one word for each thing, one tag for each script (lead review; DESIGN I8)', () => {
  const U3_SOURCES = ['views/Overview.tsx', 'components/PlanetTable.tsx', 'components/Inspector.tsx', 'components/PanchangaBlock.tsx', 'components/planetFacts.ts'] as const
  /** A source with its comments removed: what is left can reach the screen (strings, JSX text, titles, labels). */
  const code = (f: string): string =>
    readFileSync(resolve('src/renderer/src', f), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

  it('a nakṣatra’s quarter is pāda, as the Pañcāṅga writes it (the ārūḍha pada is Jaimini’s word)', () => {
    expect(sortStatement({ key: 'nak', dir: 1 })).toBe('Sorted by nakṣatra and pāda, ascending')
    for (const f of U3_SOURCES) {
      // `pada` outside an identifier (`nak.pada`, `padaBoundaryText`) or the ruler's class (`pada-ruler`)
      expect(code(f).match(/(?<![.\w-])padas?(?![\w-])/g), f).toBeNull()
    }
    expect(code('components/PlanetTable.tsx')).toContain("label: 'Nakṣatra · pāda'")
  })

  it('an aṣṭakavarga count is in points (rekhā), as the Aṣṭakavarga view says, never “bindus”', () => {
    expect(avPointsWord(0)).toBe('points')
    expect(avPointsWord(1)).toBe('point')
    expect(avPointsWord(28)).toBe('points')
    expect(SAV_POINTS_TITLE).toBe('Sarvāṣṭakavarga points (rekhā) in this sign')
    // the special point Bhṛgu Bindu (points §2, the inspector's Special points) is a proper name, not a count: the rule
    // is about the aṣṭakavarga's word, so the point's name (and its engine field) is left out of the scan (S1)
    for (const f of U3_SOURCES) expect(code(f).replace(/Bhṛgu Bindu|bhriguBindu|Bhṛgu-nāḍī/g, ''), f).not.toMatch(/bindu/i)
    // the Bhāva and the Rāśi body both write the count through one component
    expect(code('components/Inspector.tsx').match(/<SavPoints count=\{/g)).toHaveLength(2)
  })

  it('every Devanagari run of these views is tagged sa-Deva, every IAST one sa-Latn; never the bare language `sa` or `hi`', () => {
    for (const f of U3_SOURCES) expect(code(f), f).not.toMatch(/lang="(sa|hi)"/)
    // the slot headings' glosses (Overview's own r1 for D1 and the varga slot)
    expect(code('views/Overview.tsx').match(/<span className="deva" lang="sa-Deva">/g)).toHaveLength(2)
  })

  it('the Grahas table exports SignCell, so every sign cell of the app reads alike (U8a)', () => {
    expect(typeof SignCell).toBe('function')
    expect(code('components/PlanetTable.tsx')).toMatch(/export function SignCell\(/)
  })
})

describe('a sign is written once where its Devanagari abbreviation is the whole name (कर्क, कन्या)', () => {
  it('signAbBeforeName: null exactly for कर्क and कन्या in Devanagari; every other sign, and every sign in Latin, keeps its abbreviation', () => {
    expect(signAbBeforeName(3, 'hi', 'hi')).toBeNull()
    expect(signAbBeforeName(5, 'hi', 'hi')).toBeNull()
    expect(signAbBeforeName(11, 'hi', 'hi')).toBe('मी')
    // a prefix of the name is still an abbreviation (`वृष वृषभ`, as the Grahas table writes it)
    expect(signAbBeforeName(1, 'hi', 'hi')).toBe('वृष')
    const whole = SIGN_NAMES.flatMap((_, s) => (signAbBeforeName(s, 'hi', 'hi') === null ? [SIGN_NAMES[s]!.devanagari] : []))
    expect(whole).toEqual(['कर्क', 'कन्या'])
    for (const mode of ['en', 'iast'] as const) for (let s = 0; s < 12; s++) expect(signAbBeforeName(s, mode, 'en'), `${mode} ${s}`).toBe(SIGN_NAMES[s]!.abbrEn)
  })

  /**
   * The inspector rendered from its module (as the Bhāva cell above) in Devanagari on the e2e chart, E2E Chennai 1980
   * (lagna मीन): U3 q2 found its D9 row reading `कन्या कन्या` for the Lagna and `कर्क कर्क` for the Sun, and the Bhāva
   * hero `कर्क कर्क` for the 5th and `कन्या कन्या` for the 7th, beside the table's `कन्या` and `कर्क`.
   */
  const INSPECTOR = '../../src/renderer/src/components/Inspector' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  type El = ReturnType<typeof createElement>
  type Sel = { kind: 'graha'; code: PointId } | { kind: 'house'; h: number; chartId: string; lagnaSign: number }
  const render = async (selection: Sel): Promise<string> => {
    const { Inspector } = (await import(/* @vite-ignore */ INSPECTOR)) as { Inspector: (p: { chart: ChartResult; selection: Sel; period: null; onClear: () => void }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const display: DisplaySettings = { ...D, labels: { ...D.labels, script: 'hi' } }
    const inspector = createElement(Inspector, { chart: chennai, selection, period: null, onClear: () => undefined })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: createElement(WorkspaceProvider, { children: inspector }) }))
  }
  /** The words a reader gets of the element opened by `open` (its first match): tags dropped, white space single. */
  const words = (html: string, open: RegExp, close = '</dd>'): string => {
    const m = open.exec(html)
    if (!m) return ''
    const rest = html.slice(m.index + m[0].length)
    return rest
      .slice(0, rest.indexOf(close))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
  const D9 = /<dt>D9<\/dt><dd>/
  const POS = /<div class="pos">/
  const deva = (s: number): string => SIGN_NAMES[s]!.devanagari

  it('the D9 row is the Grahas table’s sign cell: the Sun’s कर्क and the Lagna’s कन्या once, the others abbreviation and name', async () => {
    const seen: string[] = []
    for (const code of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      // the engine's D9 sign, as the row reads it (the Lagna's too: positions carries `As`)
      const d9 = chennai.vargas.charts.D9!.positions[code]!.sign
      const row = words(await render({ kind: 'graha', code }), D9)
      const ab = signAbBeforeName(d9, 'hi', 'hi')
      // the row opens with the sign (a vargottama aside may follow)
      expect(row.startsWith(ab === null ? deva(d9) : `${ab} ${deva(d9)}`), `${code}: “${row}”`).toBe(true)
      expect(row.split(' ').filter((w) => w === deva(d9)), `${code}: “${row}”`).toHaveLength(1)
      seen.push(`${code} ${row}`)
    }
    // the chart has both whole-name cases (U3 q2's probe: As कन्या, Su कर्क); the Lagna's row may go on with its puṣkara
    // navāṃśa, a fact of this D9 sign (U3-f2 item 5 folded the separate Puṣkara row into the D9 row)
    expect(seen.some((r) => r === 'As कन्या' || r.startsWith('As कन्या · '))).toBe(true)
    expect(seen.some((r) => r.startsWith('Su कर्क'))).toBe(true)
  })

  it('the Bhāva hero writes its sign once where the abbreviation is the name (5th कर्क, 7th कन्या), and `मी मीन` for the 1st', async () => {
    const lagnaSign = chennai.lagna.sign + 1
    expect(deva(chennai.lagna.sign)).toBe('मीन')
    for (let h = 1; h <= 12; h++) {
      const sign = (chennai.lagna.sign + h - 1) % 12
      const html = await render({ kind: 'house', h, chartId: 'ov-D1', lagnaSign })
      const pos = words(html, POS, '</div>')
      const ab = signAbBeforeName(sign, 'hi', 'hi')
      expect(pos, `Bhāva ${h}`).toBe(ab === null ? deva(sign) : `${ab} ${deva(sign)}`)
      // no hero line holds the sign word twice, and the whole-name sign carries no `.sg` abbreviation span
      expect(html.includes('<span class="sg">'), `Bhāva ${h}`).toBe(ab !== null)
    }
    expect(words(await render({ kind: 'house', h: 5, chartId: 'ov-D1', lagnaSign }), POS, '</div>')).toBe('कर्क')
    expect(words(await render({ kind: 'house', h: 7, chartId: 'ov-D1', lagnaSign }), POS, '</div>')).toBe('कन्या')
    expect(words(await render({ kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign }), POS, '</div>')).toBe('मी मीन')
  })
})

// The generated skies the property tests below share: a seeded generator, ten places over both hemispheres and
// every longitude band, 150 years, a quarter of the births with the time unknown.
/** mulberry32 (the cases are the same on every run). */
const rng = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const PLACES = [
  { name: 'Chennai', lat: 13.08, lon: 80.28, tz: 'Asia/Kolkata' },
  { name: 'New York', lat: 40.71, lon: -74.01, tz: 'America/New_York' },
  { name: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London' },
  { name: 'Reykjavík', lat: 64.15, lon: -21.94, tz: 'Atlantic/Reykjavik' },
  { name: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' },
  { name: 'Sydney', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' },
  { name: 'São Paulo', lat: -23.55, lon: -46.63, tz: 'America/Sao_Paulo' },
  { name: 'Cape Town', lat: -33.92, lon: 18.42, tz: 'Africa/Johannesburg' },
  { name: 'Honolulu', lat: 21.31, lon: -157.86, tz: 'Pacific/Honolulu' },
  { name: 'Kathmandu', lat: 27.72, lon: 85.32, tz: 'Asia/Kathmandu' },
] as const
const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T
const genInput = (r: () => number, i: number): ChartInput => {
  const p = pick(r, PLACES)
  const known = r() >= 0.25
  return {
    name: `gen ${i}`,
    dateTime: { year: 1900 + Math.floor(r() * 150), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: known ? Math.floor(r() * 24) : 12, minute: known ? Math.floor(r() * 60) : 0, second: 0 },
    ...(known ? {} : { timeKnown: false }),
    place: { name: p.name, lat: p.lat + (r() - 0.5) * 2, lon: p.lon + (r() - 0.5) * 2, elevation: 0, tz: p.tz },
    timeMode: 'zone',
  }
}

/**
 * The Overview legend over generated charts (HARD-PROBLEM PROTOCOL: the rule over many seeded inputs, not pinned
 * instants). U3-f issue 6: the Overview drew a legend of its own beside U2's ChartLegend (the Transit view's), and the two
 * drifted: the degrees key in the markup when no slot drew degrees (hidden only by CSS), no "(time unknown)" on an
 * unknown-time Lagna, Devanagari runs in the svg samples without `lang="sa-Deva"` (DESIGN I8). The rules, for every
 * generated chart (a quarter with the birth time unknown) under generated display settings and slot size classes:
 * 1. one grammar: the Overview's legend is U2's chart legend for the Overview's slots (`chartLegendKeys`), key for key;
 * 2. a degrees key only when a slot chart draws degrees;
 * 3. the Lagna key says "(time unknown)" exactly when the birth time is unknown;
 * 4. every Devanagari run of the legend sits in an element tagged `lang="sa-Deva"` (with any selection, too).
 */
describe('the Overview legend over 240 generated charts (seeded: every style, script, marker and size class; a quarter time-unknown)', () => {
  const N = 240
  const OVERVIEW = '../../src/renderer/src/views/Overview' + '.tsx'
  const SYMBOLS = '../../src/renderer/src/components/chartSymbols' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  type El = ReturnType<typeof createElement>
  type Slot = { varga: string; from: 'lagna' | 'moon'; chartId: string }
  type Z = { k: string; mk: number; superscript: boolean; marks: boolean; arrows: boolean; dpr: number }
  type Sel = null | { kind: 'graha'; code: PointId; chartId?: string } | { kind: 'sign'; s: number; chartId?: string } | { kind: 'house'; h: number; chartId: string; lagnaSign: number }
  type Key = { key: string; text: string }
  const genDisplay = (r: () => number): DisplaySettings => ({
    ...D,
    chartStyle: pick(r, ['north', 'south', 'east'] as const),
    south: { ...D.south, lagnaMarker: pick(r, ['corner-slash', 'full-diagonal', 'text-only'] as const) },
    labels: { ...D.labels, script: pick(r, ['en', 'hi'] as const), planetStyle: pick(r, ['abbr', 'full'] as const) },
    markers: { ...D.markers, retrograde: r() < 0.7, combust: r() < 0.7, exaltDebil: r() < 0.7 },
    format: { ...D.format, numerals: pick(r, ['latin', 'devanagari'] as const) },
    aspects: { mode: pick(r, ['off', 'hover', 'always'] as const), kind: pick(r, ['graha', 'rasi'] as const), grades: pick(r, ['full-only', 'all'] as const) },
    chartAids: { ...D.chartAids, lagnaLordUnderline: r() < 0.7, moonRing: r() < 0.7 },
  })
  const genSelection = (r: () => number, chart: ChartResult, slots: readonly Slot[]): Sel => {
    const u = r()
    const chartId = pick(r, slots).chartId
    if (u < 0.3) return null
    if (u < 0.55) return { kind: 'graha', code: pick(r, ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const), chartId }
    if (u < 0.75) return { kind: 'sign', s: Math.floor(r() * 12), chartId }
    return { kind: 'house', h: 1 + Math.floor(r() * 12), chartId, lagnaSign: chart.lagna.sign + 1 }
  }
  /** The Devanagari text runs of `html` not inside an element tagged `lang="sa-Deva"` (a tag stack over the markup). */
  const untaggedDeva = (html: string): string[] => {
    const out: string[] = []
    const stack: boolean[] = []
    const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g
    for (let m = re.exec(html); m; m = re.exec(html)) {
      if (m[5] !== undefined) {
        if (/[ऀ-ॿ]/.test(m[5]) && !stack.some(Boolean)) out.push(m[5])
      } else if (m[1]) stack.pop()
      else if (!m[4]) stack.push(/\blang="sa-Deva"/.test(m[3] ?? ''))
    }
    return out
  }
  const dataKeys = (html: string): string[] => [...html.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1] as string)

  /** The run's findings: rules 1–3 (the legend's keys) and rule 4 (its script tags), with the generator's reach. */
  const found = { grammar: [] as string[], tagged: [] as string[], unknown: 0, deva: 0 }
  beforeAll(async () => {
    const { OverviewLegend, overviewSlots } = (await import(/* @vite-ignore */ OVERVIEW)) as {
      OverviewLegend: (p: { chart: ChartResult; marks: { deg: boolean; z: Z }; slots: readonly Slot[] }) => El
      overviewSlots: (v: string) => readonly Slot[]
    }
    const { chartLegendKeys, ChartLegendView, legendClassAt } = (await import(/* @vite-ignore */ SYMBOLS)) as {
      chartLegendKeys: (o: { chart: ChartResult; slots: readonly Slot[]; z: Z; deg: boolean; display: DisplaySettings; selection: Sel }) => Key[]
      ChartLegendView: (p: { keys: readonly Key[]; style?: string; sizeClass?: string }) => El
      legendClassAt: (s: number, dpr: number) => Z
    }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const r = rng(0x0e6e2d)
    const settings = mergeCalcSettings({})
    for (let i = 0; i < N; i++) {
      const chart = computeChart(genInput(r, i), settings)
      const display = genDisplay(r)
      const slots = overviewSlots(pick(r, ['D9', 'D10', 'D7', 'D60', 'D3', 'D12'] as const))
      const z = legendClassAt(150 + Math.floor(r() * 420), pick(r, [1, 2] as const))
      const deg = r() < 0.5
      const timeUnknown = chart.unknownTime != null
      if (timeUnknown) found.unknown++
      if (display.labels.script === 'hi' || display.format.numerals === 'devanagari') found.deva++
      // the legend as the Overview draws it (the app's toast live region, rendered after the children, cut off)
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
          children: createElement(WorkspaceProvider, { children: createElement(OverviewLegend, { chart, marks: { deg, z }, slots }) }),
        }),
      ).replace(/<div class="visually-hidden" aria-live="polite" role="status"><\/div>$/, '')
      const keys = chartLegendKeys({ chart, slots, z, deg, display, selection: null })
      const tag = `#${i} ${chart.input.dateTime.year}-${chart.input.dateTime.month}-${chart.input.dateTime.day} ${display.chartStyle}/${display.labels.script}/${display.format.numerals}/${z.k}${deg ? '/deg' : ''}${timeUnknown ? '/unknown' : ''}`
      // 1. one grammar
      const shared = renderToStaticMarkup(createElement(ChartLegendView, { keys, style: display.chartStyle, sizeClass: z.k }))
      if (html !== shared) found.grammar.push(`${tag}: the Overview legend [${dataKeys(html).join(' ')}] is not the chart legend [${keys.map((k) => k.key).join(' ')}]`)
      // 2. degrees keyed only where a slot draws them
      if (/data-key="deg"|class="lk deg"/.test(html) && !deg) found.grammar.push(`${tag}: a degrees key with no slot drawing degrees`)
      // 3. the unknown time stated on the Lagna key, and only then
      const said = /\(time unknown\)/.test(html)
      if (said !== timeUnknown) found.grammar.push(`${tag}: "(time unknown)" ${said ? 'on a known' : 'missing on an unknown'} time`)
      // 4. Devanagari tagged, with nothing selected and with a generated selection
      const bare = untaggedDeva(html)
      if (bare.length) found.tagged.push(`${tag}: Devanagari outside sa-Deva: ${bare.join(' | ')}`)
      const sel = genSelection(r, chart, slots)
      const withSel = renderToStaticMarkup(createElement(ChartLegendView, { keys: chartLegendKeys({ chart, slots, z, deg, display, selection: sel }), style: display.chartStyle, sizeClass: z.k }))
      const bareSel = untaggedDeva(withSel)
      if (bareSel.length) found.tagged.push(`${tag} ${JSON.stringify(sel)}: Devanagari outside sa-Deva: ${bareSel.join(' | ')}`)
    }
  }, 180_000)

  it('the generator reaches both kinds of birth time and both scripts', () => {
    expect(found.unknown).toBeGreaterThan(N / 8)
    expect(found.deva).toBeGreaterThan(N / 4)
  })
  it(`rules 1–3 on ${N} charts: the Overview's legend is the chart legend for its slots; degrees keyed only where drawn; "(time unknown)" exactly on an unknown time`, () => {
    expect(found.grammar.slice(0, 12), `${found.grammar.length} findings over ${N} charts`).toEqual([])
  })
  it(`rule 4 on ${N} charts: every Devanagari run of the legend (letters and numerals) is tagged sa-Deva (DESIGN I8)`, () => {
    expect(found.tagged.slice(0, 12), `${found.tagged.length} findings over ${N} charts`).toEqual([])
  })
})

/**
 * S1 (plan-final §6; U3-f items 1–5, 9): on an unknown birth time the table and the inspector never state a fact the
 * birth time decides as certain (each such cell or row greyed, dotted, and said "varies with birth time"; the Lagna row
 * greyed whole; the inspector's Birth block says the time is unknown and gives the Moon's range and alternatives); the
 * flags, the special points and the birth-time strip read the engine's results; the topocentric dual is labelled.
 */
describe('S1: the unknown birth time, the flags, the special points, the sensitivity strip and the topocentric dual', () => {
  const INSPECTOR = '../../src/renderer/src/components/Inspector' + '.tsx'
  const REQUESTS = '../../src/renderer/src/instruments/suryantara/requests' + '.ts'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  type El = ReturnType<typeof createElement>
  type Sel = null | { kind: 'graha'; code: PointId } | { kind: 'house'; h: number; chartId: string; lagnaSign: number }
  let ut: ChartResult
  const COLS = ['graha', 'rasi', 'lon', 'nak', 'lord', 'bhava', 'dig', 'state', 'karaka', 'owns', 'd9', 'mot'] as const
  beforeAll(() => {
    ut = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}))
  })
  const wrap = async (child: El, display: DisplaySettings = D, initial?: WorkspaceState): Promise<string> => {
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El; initial?: WorkspaceState }) => El }
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: createElement(WorkspaceProvider, { children: child, ...(initial ? { initial } : {}) }) }))
  }
  /**
   * The inspector; `landed`: with the chart open in a tab and the From Sun series of its birth day landed in the kit's
   * cache (the Inspector asks it with the tab's id, the key the Sūryāntara Dial's prefetch asks when the chart opens).
   */
  const inspector = async (chart: ChartResult, selection: Sel, display: DisplaySettings = D, landed = false): Promise<string> => {
    const { Inspector } = (await import(/* @vite-ignore */ INSPECTOR)) as { Inspector: (p: { chart: ChartResult; selection: Sel; period: null; onClear: () => void }) => El }
    let ws: WorkspaceState | undefined
    if (landed && chart.unknownTime) {
      ws = workspaceReducer({ ...INITIAL_WORKSPACE, booting: false }, { t: 'open', chart: { chart, savedId: null, calc: chart.settings, saved: null } })
      const w = chart.unknownTime.window
      const reply = transitSeries({ input: chart.input, settings: chart.settings, bodies: [...DIALLED], startJdUt: w.start, endJdUt: w.end, elongation: true })
      // the Inspector's request (imported at run time: it imports views/Transits.tsx, outside the node typecheck's JSX)
      const { seriesRequest } = (await import(/* @vite-ignore */ REQUESTS)) as { seriesRequest: (api: JyotishApi, tabId: string, chart: ChartResult, w: { start: number; end: number }, label: string) => EngineRequest<TransitSeries> }
      await ENGINE_CACHE.request({ ...seriesRequest({} as JyotishApi, ws.active, chart, { start: w.start, end: w.end }, 'From Sun'), run: () => Promise.resolve(reply) })
    }
    const html = await wrap(createElement(Inspector, { chart, selection, period: null, onClear: () => undefined }), display, ws)
    // a reader's words: no spec section in any text or title (the e2e's developer-strings audit found `points §12`)
    expect(html.match(/[^<>"]*§[^<>"]*/g) ?? [], `${chart.input.name} ${JSON.stringify(selection)}`).toEqual([])
    return html
  }
  const table = async (chart: ChartResult): Promise<string> => {
    const { PlanetTable } = (await import(/* @vite-ignore */ PLANET_TABLE)) as { PlanetTable: (p: { chart: ChartResult; sort: { key: string; dir: 1 | -1 }; onSort: () => void }) => El }
    return wrap(createElement(PlanetTable, { chart, sort: { key: 'canonical', dir: 1 }, onSort: () => undefined }))
  }
  const plain = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  /** The words as read and copied: the markup out without a space for each tag, entities read, spaces collapsed. */
  const bare = (h: string): string =>
    h
      .replace(/<[^>]+>/g, '')
      .replaceAll('&quot;', '"')
      .replaceAll('&#x27;', "'")
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&')
      .replace(/\s+/g, ' ')
      .trim()
  /** The display in a label mode (model/names labelModeOf's two settings). */
  const inMode = (m: 'en' | 'iast' | 'hi', d: DisplaySettings = D): DisplaySettings => ({ ...d, labels: { ...d.labels, script: m === 'hi' ? 'hi' : 'en' }, nakshatra: { ...d.nakshatra, nameStyle: m === 'en' ? 'simple' : m === 'iast' ? 'iast' : 'devanagari' } })
  /** The Grahas table's row of `p`: its whole markup and its cells' classes, in COLS order less the Graha header. */
  const tableRow = (html: string, p: PointId): { tr: string; td: Record<Exclude<(typeof COLS)[number], 'graha'>, string> } => {
    const tr = html.split('<tr').find((x) => x.includes(`data-graha="${p}"`))!
    const cls = [...tr.matchAll(/<td(?: class="([^"]*)")?/g)].map((m) => m[1] ?? '')
    return { tr, td: Object.fromEntries(COLS.slice(1).map((c, i) => [c, cls[i] ?? ''])) as Record<Exclude<(typeof COLS)[number], 'graha'>, string> }
  }
  /** The markup of the first kv value under a key whose words are exactly `dt`. */
  const ddHtml = (html: string, dt: string): string => {
    const at = html.search(new RegExp(`<dt[^>]*>${dt}</dt><dd[^>]*>`))
    const rest = html.slice(at)
    const open = rest.indexOf('>', rest.indexOf('<dd')) + 1
    return rest.slice(open, rest.indexOf('</dd>'))
  }
  /** The first kv row whose key's words match `dt` (the whole key): its `<dd …>` opening tag, its words and its markup. */
  const row = (html: string, dt: RegExp): { open: string; words: string; html: string } | null => {
    for (const m of html.matchAll(/<dt[^>]*>(.*?)<\/dt>(<dd[^>]*>)/gs)) {
      if (!new RegExp(`^(?:${dt.source})$`).test(plain(m[1]!))) continue
      const rest = html.slice(m.index! + m[0].length)
      const inner = rest.slice(0, rest.indexOf('</dd>'))
      return { open: m[2]!, words: plain(inner), html: inner }
    }
    return null
  }
  /**
   * A kv value as a reader meets it: its words as seen (the screen reader's hidden words left out, spaces collapsed) and
   * the runs of them greyed and dotted as varying with the birth time (inside a `span.vy`), each trimmed, in order.
   */
  const varyRuns = (h: string): { words: string; marked: string[] } => {
    const segs: { text: string; vy: boolean }[] = []
    const stack: { vy: boolean; hidden: boolean }[] = []
    for (const m of h.replace(/<!-- -->/g, '').matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
      if (m[5] !== undefined) {
        if (stack.some((x) => x.hidden)) continue
        const vy = stack.some((x) => x.vy)
        const last = segs[segs.length - 1]
        if (last && last.vy === vy) last.text += m[5]
        else segs.push({ text: m[5], vy })
      } else if (m[1]) stack.pop()
      else if (!m[4]) stack.push({ vy: /\bclass="vy"/.test(m[3]!), hidden: /\bvisually-hidden\b/.test(m[3]!) })
    }
    const norm = (x: string): string => bare(x).replace(/\s+/g, ' ').trim()
    return { words: norm(segs.map((x) => x.text).join('')), marked: segs.filter((x) => x.vy).map((x) => norm(x.text)) }
  }

  it('the chart is a working-noon chart whose Lagna, houses and some grahas’ facts are indeterminate (the engine’s UT-7 list)', () => {
    expect(ut.unknownTime?.anchorUsed).toBe('localNoon')
    for (const k of ['lagna', 'houses', 'functional', 'yogas', 'kuja', 'points']) expect(factVaries(ut, k), k).toBe(true)
    expect(ut.sensitivity ?? null).toBeNull()
    expect(factVaries(chennai, 'lagna')).toBe(false)
  })

  it('a table cell varies exactly when the fact it shows is indeterminate (longitude and motion always, the day’s range; a lone `—` never): over every row and column', () => {
    // U3-f2 items 1, 3 and 7: the keys are those of the fact the cell shows (cellVaryKeys: the Dignity cell the D1
    // dignity, not the whole `dignity` record; the D9 cell the D9 sign, not its dignity); a cell that shows `—` at every
    // birth time states nothing (a node's Owns, the Kāraka of a graha outside the scheme and, with the display, a node's
    // Dignity without markers.nodesDignity); a State cell's C and Yd vary by the graha's own keys (W8: the engine keys
    // combustion and yuddha per graha since the Wave 2A close, `dignity.combustion.<P>`, `dignity.yuddha.<P>`; this asked
    // for the whole `dignity` record, which any graha's sign change raises, for every graha with an orb).
    // (This asked `cellVaryKeys` alone: the structural `—` cells, Ra's Owns and Ke's Kāraka, were greyed.)
    const node = (p: PointId): boolean => p === 'Ra' || p === 'Ke'
    const none = (p: PointId, c: (typeof COLS)[number], d?: DisplaySettings): boolean =>
      (c === 'owns' && node(p)) || (c === 'karaka' && p !== 'As' && ut.karakas.byPlanet[p] === undefined) || (!!d && c === 'dig' && node(p) && !d.markers.nodesDignity)
    for (const d of [undefined, D, withMarkers({ nodesDignity: true })]) {
      for (const p of POINT_IDS) {
        for (const c of COLS) {
          const keyed = cellVaryKeys(p, c).some((k) => ut.indeterminate!.includes(k))
          // the daily motion varies for every graha but the mean nodes, whose motion holds all day (SCOPE C15)
          const meanNode = node(p) && ut.settings.core.nodes.type === 'mean'
          const want = c === 'lon' || (c === 'mot' && p !== 'As' && !meanNode) || (!none(p, c, d) && keyed)
          expect(cellVaries(ut, p, c, d), `${p} ${c}${d ? ` nodesDignity ${d.markers.nodesDignity}` : ''}`).toBe(want)
          // a known-time chart states every cell
          expect(cellVaries(chennai, p, c, d), `known ${p} ${c}`).toBe(false)
        }
      }
    }
    // the structural `—` cells are on this chart, and stay plain
    expect(cellVaries(ut, 'Ra', 'owns')).toBe(false)
    expect(COLS.some((c) => c === 'karaka') && (['Ra', 'Ke'] as const).some((p) => ut.karakas.byPlanet[p] === undefined && !cellVaries(ut, p, 'karaka'))).toBe(true)
    // every graha whose sign the day decides has its Rāśi cell greyed (the engine's own keys, not a list kept here)
    for (const k of ut.indeterminate!) {
      const m = /^bodies\.(\w\w)\.sign$/.exec(k)
      if (m) expect(cellVaries(ut, m[1] as PointId, 'rasi'), k).toBe(true)
    }
    // the Lagna's sign, nakṣatra, longitude and D9 vary; its bhāva (always 1) does not
    for (const c of ['rasi', 'lon', 'nak', 'lord', 'd9'] as const) expect(cellVaries(ut, 'As', c), c).toBe(true)
    expect(cellVaries(ut, 'As', 'bhava')).toBe(false)
    // SCOPE C15: the mean nodes' daily motion holds all day (the default nodes are mean), a true node's varies, and a
    // span's facts, which carry no settings, are answered for true nodes
    expect(ut.settings.core.nodes.type).toBe('mean')
    expect([cellVaries(ut, 'Ra', 'mot'), cellVaries(ut, 'Ke', 'mot'), cellVaries(ut, 'Mo', 'mot')]).toEqual([false, false, true])
    const trueNodes = { ...ut, settings: { ...ut.settings, core: { ...ut.settings.core, nodes: { ...ut.settings.core.nodes, type: 'true' as const } } } }
    expect([cellVaries(trueNodes, 'Ra', 'mot'), cellVaries(trueNodes, 'Ke', 'mot')]).toEqual([true, true])
    const facts = { indeterminate: ut.indeterminate, unknownTime: ut.unknownTime, karakas: ut.karakas }
    expect(cellVaries(facts, 'Ra', 'mot')).toBe(true)
  })

  it('the Grahas table greys the Lagna row whole and every indeterminate cell, each said “varies with birth time”; a known chart has none', async () => {
    const html = await table(ut)
    expect(html).toMatch(/<tr class="lagna vy-row"/)
    const cells = [...html.matchAll(/<td class="[^"]*\bvy\b[^"]*"/g)].length
    // (`, varies with birth time`, or the State cell's `, a state not shown varies with birth time`)
    const said = [...html.matchAll(/varies with birth time/g)].length
    const want = POINT_IDS.reduce((a, p) => a + COLS.filter((c) => cellVaries(ut, p, c, D)).length, 0)
    expect(cells).toBe(want)
    // said once per greyed cell, by the cell; the State cell by each varying tag it shows (U3-f2 item 7) and by itself
    // where a tag it does not show may come
    const saidWant = POINT_IDS.reduce((a, p) => {
      const tags = stateTags(ut, p, D)
      return a + COLS.filter((c) => c !== 'state' && cellVaries(ut, p, c, D)).length + tags.filter((t) => stateTagVaries(ut, p, t.key)).length + (stateTagMayCome(ut, p, tags.map((t) => t.key)) ? 1 : 0)
    }, 0)
    expect(said).toBe(saidWant)
    for (const p of POINT_IDS) {
      const tags = stateTags(ut, p, D)
      // a greyed State cell says why: a varying tag, or a tag that may come
      expect(cellVaries(ut, p, 'state', D), `${p} state`).toBe(tags.some((t) => stateTagVaries(ut, p, t.key)) || stateTagMayCome(ut, p, tags.map((t) => t.key)))
    }
    expect(want).toBeGreaterThan(30)
    // SCOPE C15: the mean nodes' Motion / day prints its figure, plain (their motion holds all day), a graha's reads
    // `undetermined` in the Varies mark; the table's own override of the rule is gone, so the count above holds
    for (const p of ['Ra', 'Ke'] as const) {
      const mot = tableRow(html, p).tr.split('<td').slice(1)[COLS.indexOf('mot') - 1]!
      expect(mot, `${p} Motion`).toContain(motionText(ut.bodies[p].speedLon, angleFmt(D)))
      expect(mot, `${p} Motion`).not.toMatch(/\bvy\b|undetermined/)
    }
    expect(tableRow(html, 'Mo').td.mot, 'Mo Motion').toMatch(/\bvy\b/)
    // the longitude's title gives the day's range (UT-8), which the cell prints (R-K: never the working moment's degree)
    expect(html).toMatch(/title="Sidereal longitude over the birth day [A-Z][a-z] \d+°\d\d′ → [A-Z][a-z] \d+°\d\d′/)
    expect(html).not.toMatch(/at the working moment; over the birth day/)
    const known = await table(chennai)
    expect(known).not.toMatch(/\bvy\b|varies with birth time/)
  })

  it('nothing focused, time unknown: the Birth block says so (noon anchor), greys the Lagna, gives the Moon’s range and its signs and nakṣatras over the day', async () => {
    const html = await inspector(ut, null)
    const time = row(html, /Time/)
    expect(time?.words).toMatch(/^unknown computed for local noon 12:00/)
    // the Lagna: its sign alone with the varies mark (R-K; one treatment with the Lagna focus's hero, its lord below, the
    // Bhāva 1 hero and the special points' Lagna parts, U3 §3.1), never its degrees (they were `Ge 4°11′ Mṛgaśirā 4`,
    // dotted) and never `undetermined` beside a lord that names it
    const lagna = row(html, /Lagna/)
    expect(lagna?.open).toBe('<dd data-unknown="lagna">')
    expect(varyRuns(lagna!.html)).toEqual({ words: signAbbr(ut.lagna.sign, 'en'), marked: [signAbbr(ut.lagna.sign, 'en')] })
    // the lord: the working moment's, marked by the Lagna, standing over its day range (`LordIn`, the Bhāva focus's form)
    const lord = row(html, /Lagna lord/)!
    expect(varyRuns(lord.html).words).toMatch(/^[A-Z][a-z] in \d+ [A-Z][a-z] \d+°\d\d′(?: |–)[A-Z][a-z] \d+°\d\d′/)
    expect(lord.html.startsWith(`<span class="vy" title="${VARIES_TITLE}"><b>`)).toBe(true)
    // the Moon: the day's range, never one degree; plain, as the graha hero's identical `over the birth day …` line (W8,
    // U3-f2 QA: it was greyed, dotted and titled as the working chart's value, a fact that cannot vary with the birth
    // time), its phrase after it as the Time row's (`.pre-aside`)
    const moon = row(html, /Moon/)
    expect(moon?.open).toBe('<dd data-unknown="moon-arc">')
    expect(moon?.html).not.toMatch(/\bvy\b|varies with birth time/)
    expect(moon?.html).not.toContain(VARIES_TITLE)
    // its two ends with the shared SVG arrow between them, read aloud and copied as "to" (cohesion review: the text
    // arrow U+2192, which no bundled face has, fell back to a system face; this asked for the text arrow)
    expect(moon?.words).toMatch(/^[A-Z][a-z] \d+°\d\d′ to [A-Z][a-z] \d+°\d\d′ over the birth day$/)
    expect(moon?.html).toMatch(/^<span class="pre-aside"><span class="num nw">.*<\/span><\/span> <span class="t3 solo nw">over the birth day<\/span>$/s)
    const arc = ddHtml(html, 'Moon')
    // the word spaces on either side of the arrow belong to the arrow's own box (overview.css `.rng-arw`, an atomic
    // inline the row's dotted rule does not reach), so the rule ends at the ends' glyphs (cohesion U3-q1 item 4: the
    // spaces were the dotted row's text, a stub of rule each side of the plain arrow); a copy still reads " to "
    expect(arc).toMatch(/[^\s>]<span class="rng-arw"> <svg class="ico"[^>]*>.*<\/svg><span class="visually-hidden">to<\/span> <\/span>[^\s<]/)
    expect(arc).not.toContain('\u2192')
    // the alternatives: in time order, each but the last `until`, the last `from` (or `all day`)
    const signs = row(html, /Moon sign/)!.words
    const naks = row(html, /Nakṣatra/)!.words
    const say = (n: number): RegExp => (n === 1 ? /all day/ : new RegExp(`(until \\d\\d:\\d\\d.*){${n - 1}}from \\d\\d:\\d\\d`))
    expect(signs).toMatch(say(ut.unknownTime!.moonSigns.length))
    expect(naks).toMatch(say(ut.unknownTime!.moonNakshatras.length))
    expect(ut.unknownTime!.moonNakshatras.length).toBeGreaterThan(1)
    for (const a of ut.unknownTime!.moonNakshatras) expect(naks).toContain(nakshatraName(a.value, D))
    // no birth-time strip (no sensitivity on an unknown time); the flags and the points are greyed
    expect(html).not.toContain('data-sec="sensitivity"')
    // the yogas the engine decides over the whole day, plain (Ubhayacarī), then one `undetermined` for those the birth
    // time decides, in the shared varies mark, and its plain reason (W17, superseding U3-f2 QA's dotted list of the
    // working moment's yogas: `Rāja Me–Ju, Me–Sa, Ju–Sa` dotted named the Lagna's yogas as if they were the chart's).
    // The row's own flags test covers 16 March.
    expect(row(html, /Yogas/)?.open).toBe('<dd data-flags="yogas">')
    const yr = varyRuns(row(html, /Yogas/)!.html)
    expect(yr).toEqual({ words: 'Ubhayacarī · undetermined · the birth time is unknown', marked: ['undetermined'] })
    // Kuja: each reading's state greyed exactly where the engine's over-the-day value is open (the Lagna's here), the
    // Moon's and Venus's certain readings plain (this asked for the whole row greyed: the `kuja` key stands for the
    // Lagna's reference, unknown-time UT-7, and greying the Moon's all-day reading stated a certain fact as uncertain);
    // only the state, never the reference (U3-f2 QA: `from Lagna:` was dotted with it, while the Yogas row above greys
    // its value alone)
    expect(row(html, /Kuja/)?.open).not.toContain('vy')
    for (const k of kujaRows(ut.kuja)) {
      const at = html.indexOf(`<span data-kuja="${k.ref}" data-state="${k.state}"`)
      expect(at, k.ref).toBeGreaterThan(-1)
      const reading = html.slice(at, html.indexOf('</span></span>', html.indexOf('data-kuja-state', at)))
      const runs = varyRuns(`${reading}</span></span>`)
      expect(runs.marked, k.ref).toEqual(kujaVaries(k.state) ? [KUJA_STATE_WORDS[k.state]] : [])
      expect(runs.words.startsWith('from '), k.ref).toBe(true)
      // an open state's title is Compare's for the same reading (W16, model/compare `UNDETERMINED_TITLE`), never
      // VARIES_TITLE's "the working chart's value" (cohesion U3-q2 item 2)
      if (kujaVaries(k.state)) expect(reading, k.ref).toContain(`<span class="vy" title="${UNDETERMINED_TITLE}">${KUJA_STATE_WORDS[k.state]}<`)
      expect(reading, k.ref).not.toContain(VARIES_TITLE)
    }
    expect(kujaRows(ut.kuja).some((k) => kujaVaries(k.state))).toBe(true)
    expect(kujaRows(ut.kuja).some((k) => !kujaVaries(k.state))).toBe(true)
    // a reading in the set whose cancellation holds for part of the day (the engine's `cancelled: null`) is the other
    // undetermined state: `present; cancelled at some birth times`, its words alone marked, the same title
    const mo = ut.kuja!.byReference.Mo!
    const cv: ChartResult = { ...ut, kuja: { ...ut.kuja!, byReference: { ...ut.kuja!.byReference, Mo: { ...mo, inSet: true, cancelled: null } } } }
    expect(kujaRows(cv.kuja).find((k) => k.ref === 'Mo')?.state).toBe('cancelVaries')
    const cvHtml = await inspector(cv, null)
    const cvAt = cvHtml.indexOf('<span data-kuja="Mo" data-state="cancelVaries"')
    expect(cvAt).toBeGreaterThan(-1)
    const cvReading = cvHtml.slice(cvAt, cvHtml.indexOf('</span></span>', cvHtml.indexOf('data-kuja-state', cvAt)))
    expect(varyRuns(`${cvReading}</span></span>`).marked).toEqual(['present; cancelled at some birth times'])
    expect(cvReading).toContain(`<span class="vy" title="${UNDETERMINED_TITLE}">present; cancelled at some birth times<`)
    // a special point's position: `undetermined` (R-K, R-U), never the working moment's figure greyed
    expect(row(html, /Indu Lagna/)?.open).toBe('<dd>')
    expect(row(html, /Indu Lagna/)?.html.startsWith(`<span class="vy" title="${UNDETERMINED_VALUE_TITLE}">undetermined</span>`)).toBe(true)
    // the pañcāṅga's limbs the day decides
    for (const [dt, limb] of [[/Tithi/, 'tithi'], [/Yoga/, 'yoga'], [/Karaṇa/, 'karana']] as const) {
      if (factVaries(ut, `panchanga.${limb}`)) expect(row(html.slice(html.indexOf('panchanga-dl')), dt)?.open, limb).toContain('vy')
    }
  })

  /**
   * Cohesion blocker: the working moment is a clock reading (local noon, or sunrise), and the inspector writes it on the
   * clock the header and the engine's TIME_UNKNOWN banner read (the chart record's UTC echo, unknown-time UT-4.2). The
   * engine's `workingJdUt` is UT1, up to about 0.9 s off UTC (astro-core §4.1): read as UTC and cut to the minute it
   * wrote `computed for local noon 11:59` under the banner's 12:00:00 on the days UT1 ran behind UTC (Chennai
   * 1987-08-23: 11:59:59.544; 1992-01-08: 11:59:59.859) and 12:00 on the days it ran ahead (1980-03-16: 12:00:00.464).
   */
  it('time unknown: the working moment reads the banner’s clock, local noon 12:00, whatever UT1 − UTC was that day (Chennai 1987-08-23, 1992-01-08, 1980-03-16)', async () => {
    for (const [year, month, day, behind] of [
      [1987, 8, 23, true],
      [1992, 1, 8, true],
      [1980, 3, 16, false],
    ] as const) {
      const c = computeChart({ ...CHENNAI, name: `UT ${year}`, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}), { sensitivity: false })
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const zone = displayZone(c.input, c.time, D)
      // the trap is on these days: UT1 read as UTC is in the minute before noon exactly where UT1 ran behind
      expect(PB.birthDayTime(c.unknownTime!.workingJdUt, zone, date, D, 'IST').time, date).toBe(behind ? '11:59' : '12:00')
      expect(c.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.message, date).toContain('local noon, 12:00:00 (UTC+05:30)')
      const html = await inspector(c, null)
      expect(row(html, /Time/)?.words, date).toBe('unknown computed for local noon 12:00')
      expect(html, date).toContain(`title="Working moment ${date} 12:00:00 IST"`)
    }
  })

  it('time unknown, 200 seeded days (1972–2035, ten zones, both anchors): the working moment shown is the banner’s clock reading, to the minute, and to the second in its title', () => {
    const r = rng(0x5e1f0001)
    const bad: string[] = []
    let trapped = 0
    const anchors = { localNoon: 0, sunrise: 0 }
    for (let i = 0; i < 200; i++) {
      const p = pick(r, PLACES)
      const unknownAnchor = r() < 0.5 ? 'localNoon' : 'sunrise'
      const input: ChartInput = {
        name: `ut ${i}`,
        dateTime: { year: 1972 + Math.floor(r() * 64), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: 12, minute: 0, second: 0 },
        timeKnown: false,
        place: { name: p.name, lat: p.lat + (r() - 0.5) * 2, lon: p.lon + (r() - 0.5) * 2, elevation: 0, tz: p.tz },
        timeMode: 'zone',
      }
      const c = computeChart(input, mergeCalcSettings({ core: { time: { unknownAnchor } } } as Parameters<typeof mergeCalcSettings>[0]), { sensitivity: false })
      anchors[c.unknownTime!.anchorUsed] += 1
      // the engine's wall reading of the working moment, as its banner writes it (`local noon, 12:00:00 (UTC+5:30)`)
      const T = /, (\d\d:\d\d:\d\d) \(UTC/.exec(c.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.message ?? '')?.[1]
      const zone = displayZone(c.input, c.time, D)
      const jd = PB.workingMomentJd(c)!
      const z = PB.birthTimeZone(jd, zone, null, c.time)
      const day = PB.birthDay(c.panchanga.sun.sunrise ?? PB.chartInstantJd(c.time), zone)
      const shown = PB.birthDayTime(jd, z.zone, day, D, z.name)
      const tag = `#${i} ${p.name} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${c.unknownTime!.anchorUsed}`
      if (T === undefined || shown.time !== T.slice(0, 5) || shown.plus !== null || !shown.title.includes(` ${T} `)) bad.push(`${tag}: banner ${T}, shown ${shown.time}${shown.plus ?? ''} (${shown.title})`)
      if (T !== undefined && PB.birthDayTime(c.unknownTime!.workingJdUt, z.zone, day, D, z.name).title.indexOf(` ${T} `) < 0) trapped += 1
    }
    expect(bad).toEqual([])
    // the generated days hold the trap (the UT1 instant read as UTC is another second than the banner's), both anchors
    expect(trapped).toBeGreaterThan(20)
    expect(anchors.localNoon).toBeGreaterThan(50)
    expect(anchors.sunrise).toBeGreaterThan(50)
    // 200 engine charts take about 47 s alone and ran past vitest's 60 s default beside the other UI suites (92 s): the
    // budget of the file's other seeded sweeps, so load cannot fail it; every check is unchanged
  }, 180_000)

  /**
   * Cohesion U3-q1 item 2: one instant, one reading. Under the sunrise anchor the working moment IS the birth day's
   * sunrise, and the inspector writes it twice: the Birth block's `computed for sunrise` and the birth pañcāṅga's Sunrise
   * row. The first read the chart's UTC echo, the second the engine's UT1 sunrise as UTC, so a sunrise within UT1 − UTC of
   * a minute boundary read two minutes in one panel (Chennai 2002-11-17: 06:12 above `Sunrise 06:11`). Every time the
   * block writes (`birthTimeShown`, the one reader of `BirthTime`) reads the chart's own instant from its UTC echo.
   */
  it('time unknown, sunrise anchor, 200 seeded days (1972–2035, ten zones): the Sunrise row and the working moment read one instant alike, to the second, on the banner’s clock', () => {
    const r = rng(0x5e1f0002)
    const bad: string[] = []
    let sunrise = 0
    let trapped = 0
    for (let i = 0; i < 200; i++) {
      const p = pick(r, PLACES)
      const input: ChartInput = {
        name: `sr ${i}`,
        dateTime: { year: 1972 + Math.floor(r() * 64), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: 12, minute: 0, second: 0 },
        timeKnown: false,
        place: { name: p.name, lat: p.lat + (r() - 0.5) * 2, lon: p.lon + (r() - 0.5) * 2, elevation: 0, tz: p.tz },
        timeMode: 'zone',
      }
      const c = computeChart(input, mergeCalcSettings({ core: { time: { unknownAnchor: 'sunrise' } } } as Parameters<typeof mergeCalcSettings>[0]), { sensitivity: false })
      const ut = c.unknownTime!
      const tag = `#${i} ${p.name} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${ut.anchorUsed}`
      if (ut.anchorUsed !== 'sunrise' || c.panchanga.sun.sunrise === null) continue
      sunrise += 1
      // the working moment is the day's sunrise: one engine instant
      if (c.panchanga.sun.sunrise !== ut.workingJdUt) bad.push(`${tag}: sunrise ${c.panchanga.sun.sunrise} ≠ working ${ut.workingJdUt}`)
      const T = /, (\d\d:\d\d:\d\d) \(UTC/.exec(c.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.message ?? '')?.[1]
      const zone = displayZone(c.input, c.time, D)
      const at = { zone, day: PB.birthDayOf(c, zone), countryCode: undefined, time: c.time }
      const row = PB.birthTimeShown(c.panchanga.sun.sunrise, at, D)
      const wm = PB.birthTimeShown(PB.workingMomentJd(c)!, at, D)
      if (row.time !== wm.time || row.plus !== wm.plus || row.title !== wm.title) bad.push(`${tag}: Sunrise row ${row.time} (${row.title}) vs working moment ${wm.time} (${wm.title})`)
      if (T === undefined || row.time !== T.slice(0, 5) || !row.title.includes(` ${T} `)) bad.push(`${tag}: Sunrise row ${row.time} (${row.title}) vs banner ${T}`)
      // the trap: the engine's UT1 sunrise read as UTC is another second than the banner's
      const z = PB.birthTimeZone(c.panchanga.sun.sunrise, zone, null, c.time)
      if (T !== undefined && !PB.birthDayTime(c.panchanga.sun.sunrise, z.zone, at.day, D, z.name).title.includes(` ${T} `)) trapped += 1
    }
    expect(bad).toEqual([])
    expect(sunrise).toBeGreaterThan(150)
    expect(trapped).toBeGreaterThan(20)
    // 200 unknown-time engine charts take about 31 s alone and ran past vitest's 60 s default under the gate's parallel
    // load (gateall-91860: "Test timed out in 60000ms"): the budget of its sibling sweep above and the file's other
    // seeded sweeps, so load cannot fail it; every check is unchanged
  }, 180_000)

  it('time unknown, sunrise anchor: the inspector’s Time and Sunrise rows read one minute and one second where UT1 read as UTC crossed a minute (Chennai 2002-11-17; Tokyo 1983-06-03, 1997-05-03, 2006-04-03)', async () => {
    const settings = mergeCalcSettings({ core: { time: { unknownAnchor: 'sunrise' } } } as Parameters<typeof mergeCalcSettings>[0])
    for (const [place, year, month, day] of [
      [{ name: 'Chennai', lat: 13.08784, lon: 80.27847, tz: 'Asia/Kolkata', countryCode: 'IN' }, 2002, 11, 17],
      [{ name: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', countryCode: 'JP' }, 1983, 6, 3],
      [{ name: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', countryCode: 'JP' }, 1997, 5, 3],
      [{ name: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', countryCode: 'JP' }, 2006, 4, 3],
    ] as const) {
      const c = computeChart({ name: `${place.name} ${year}`, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...place, elevation: 0 }, timeMode: 'zone' }, settings, { sensitivity: false })
      const tag = `${place.name} ${year}-${month}-${day}`
      expect(c.unknownTime?.anchorUsed, tag).toBe('sunrise')
      // the trap holds on this day: the UT1 sunrise read as UTC is in another minute than the working moment's reading
      const zone = displayZone(c.input, c.time, D)
      const z = PB.birthTimeZone(c.panchanga.sun.sunrise!, zone, place.countryCode, c.time)
      const raw = PB.birthDayTime(c.panchanga.sun.sunrise!, z.zone, PB.birthDayOf(c, zone), D, z.name).time
      const html = await inspector(c, null)
      const time = /^unknown computed for sunrise (\d\d:\d\d)$/.exec(row(html, /Time/)?.words ?? '')?.[1]
      const sunrise = /^(\d\d:\d\d) /.exec(row(html.slice(html.indexOf('panchanga-dl')), /Sunrise/)?.words ?? '')?.[1]
      expect(time, tag).toBeDefined()
      expect(raw, tag).not.toBe(time)
      expect(sunrise, tag).toBe(time)
      const wmTitle = /title="Working moment ([^"]+)"/.exec(html)?.[1]
      const srTitle = /title="Sunrise ([^"]+)"/.exec(html)?.[1]
      expect(srTitle, tag).toBe(wmTitle)
    }
  })

  it('a graha focused, time unknown: every row the engine marks indeterminate is greyed; the hero gives the day’s range; no Viṃśottarī seed', async () => {
    for (const code of ['Mo', 'Sa', 'Me', 'Ju'] as const) {
      const html = await inspector(ut, { kind: 'graha', code })
      const nk = row(html, /Nakṣatra/)!
      const nakVaries = factVaries(ut, `bodies.${code}.nakshatra`) || factVaries(ut, `bodies.${code}.pada`)
      expect(nk.open.includes('vy'), `${code} Nakṣatra`).toBe(nakVaries)
      // the Bhāva and Motion rows grey each part by its own key (W8, U3-f2 QA: the stale requirement greyed each row
      // whole, so a certain sign, lord or `retrograde` read as varying): the bhāva by `houses`, open on every unknown
      // time; the daily motion, continuous with no day range from the engine, `undetermined` (R-U), never a figure
      expect(row(html, /Bhāva/)!.open, `${code} Bhāva`).toBe('<dd>')
      expect(row(html, /Bhāva/)!.html.startsWith('<span class="vy"'), `${code} Bhāva figure`).toBe(true)
      expect(row(html, /Motion/)!.open, `${code} Motion`).toBe('<dd>')
      expect(row(html, /Motion/)!.html.startsWith(`<span class="vy" title="${UNDETERMINED_VALUE_TITLE}">undetermined</span>`), `${code} Motion figure`).toBe(true)
      expect(row(html, /Motion/)!.words, `${code} Motion`).not.toMatch(/\d|per day/)
      // the D9 row greys each part by its own key (U3-f2 item 1: the whole row was greyed when the D9 dignity alone
      // varied, so Me's certain D9 sign read as uncertain): the sign, the D9 dignity, vargottama
      const d9 = ddHtml(html, 'D9')
      expect(row(html, /D9/)!.open, `${code} D9`).toBe('<dd>')
      expect(d9.startsWith('<span class="vy"'), `${code} D9 sign`).toBe(factVaries(ut, `vargas.D9.${code}`))
      if (d9.includes('data-varga-dignity="D9"')) expect(/<span class="vy"[^>]*><span data-varga-dignity="D9"/.test(d9), `${code} D9 dignity`).toBe(factVaries(ut, `vargas.D9.${code}.dignity`))
      // the hero's position: its sign alone, by the point's sign key, titled and said on its own (W8, U3-f2 QA: the
      // whole `.pos` was greyed by `unknown`, so a sign certain all day read as varying, beside the Bhāva row's plain
      // sign); no degrees, the working moment's figure (R-K): the day's range under it
      const pos = heroPos(html)
      expect(pos, `${code} hero`).not.toBeNull()
      const sg = varyRuns(pos!.sign)
      expect(sg.words, `${code} hero sign`).toMatch(/^[A-Z][a-z]$/)
      expect(sg.marked, `${code} hero sign`).toEqual(factVaries(ut, `bodies.${code}.sign`) ? [sg.words] : [])
      expect(pos!.rest, `${code} hero degrees`).toBe('')
      expect(pos!.all, `${code} hero degrees`).not.toContain('°')
      expect([...pos!.all.matchAll(/varies with birth time/g)].length, `${code} hero said`).toBe(sg.marked.length)
      expect(html, code).toMatch(/data-unknown="arc">over the birth day/)
      // no derivation of one moment (R-K): no Why section, no tropical longitude
      expect(html, code).not.toMatch(/>Why |Sidereal = tropical/)
    }
    // the Moon keeps its one line that states no value, in a section of its own: the seed varies, the Daśā view lists the
    // day's candidates (W10)
    const mo = await inspector(ut, { kind: 'graha', code: 'Mo' })
    expect(mo).toContain('<div class="sec-h"><h2><span lang="sa-Latn">Viṃśottarī</span> seed</h2><span class="h-note">time unknown</span></div><ol class="why"><li class="why-step" data-unknown="seed">')
    expect(mo).not.toMatch(/Seeds <span lang="sa-Latn">Viṃśottarī/)
    expect(mo).not.toContain('<span class="h-note">at the working moment</span>')
  })

  /**
   * U3 QA blocker: the hero's range is "from … to", so it runs in the order the day runs (the engine's `startLon` at the
   * window's start, `endLon` at its end), never low to high: a retrograde graha and the mean nodes read backwards. The
   * stale form wrote Jupiter R (−0°06′44″/day on 16 March 1980) as `Le 9°05′ → Le 9°12′`. A graha that stations on the
   * day has no one direction: its span low to high with an en dash, and the station's time. The expected ends are
   * computed here from the engine's arc (truncated, as the display's default angle rule), not by the renderer's helper.
   */
  it('the hero’s range runs in the order of the day: a retrograde graha and the nodes backwards; a station as a span and its time (U3 QA blocker)', async () => {
    const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const end = (lon: number): string => {
      const x = ((lon % 360) + 360) % 360
      const s = Math.floor(x / 30)
      const am = Math.floor((x - s * 30) * 60 + 1e-9)
      return `${AB[s]} ${Math.floor(am / 60)}°${String(am % 60).padStart(2, '0')}′`
    }
    const hero = (html: string): string => plain(/<div class="pos-sub" data-unknown="arc">(.*?)<\/div>/s.exec(html)?.[1] ?? '')
    const ut16 = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, day: 16, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}), { sensitivity: false })
    let backwards = 0
    for (const c of [ut, ut16]) {
      for (const code of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
        const arc = c.unknownTime!.arcs[code]
        expect(arc.stations, `${c.input.dateTime.day} ${code}`).toEqual([])
        // the ends in time order, read and copied "to"
        expect(hero(await inspector(c, { kind: 'graha', code })), `${c.input.dateTime.day} ${code}`).toBe(`over the birth day ${end(arc.startLon)} to ${end(arc.endLon)}`)
        if (c.bodies[code].retrograde) {
          backwards += 1
          const back = (arc.startLon - arc.endLon + 360) % 360
          expect(back > 0 && back < 180, `${code} R moves back`).toBe(true)
        }
      }
    }
    // Ma, Me, Ju, Sa, Ra and Ke are retrograde on both days
    expect(backwards).toBe(12)
    // the cases of the finding: Jupiter R and Rāhu (a mean node, retrograde at every date) on 16 March 1980
    expect(hero(await inspector(ut16, { kind: 'graha', code: 'Ju' }))).toBe('over the birth day Le 9°12′ to Le 9°05′')
    expect(hero(await inspector(ut16, { kind: 'graha', code: 'Ra' }))).toBe('over the birth day Le 4°21′ to Le 4°18′')
    // the Moon is always direct: the low-to-high form it had
    expect(arcShown(ut16.unknownTime!.arcs.Mo, angleFmt(D), 'en')).toEqual({ kind: 'path', from: end(ut16.unknownTime!.arcs.Mo.lo), to: end(ut16.unknownTime!.arcs.Mo.hi) })
    // the Grahas table's longitude title says the same, in the same order
    const tbl = await table(ut16)
    expect(tableRow(tbl, 'Ju').tr).toContain('over the birth day Le 9°12′ → Le 9°05′')
    // Mercury stations retrograde on 17 February 2020 (00:53 UT, 06:23 IST): the span it covers, low to high with an en
    // dash, never an arrow, and the station on the birth day's clock
    const st = computeChart({ ...CHENNAI, dateTime: { year: 2020, month: 2, day: 17, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}), { sensitivity: false })
    const me = st.unknownTime!.arcs.Me
    expect(me.stations.length).toBe(1)
    const meHtml = await inspector(st, { kind: 'graha', code: 'Me' })
    expect(hero(meHtml)).toMatch(new RegExp(`^over the birth day ${end(me.lo)}–${end(me.hi)} · station at 06:2[23]$`))
    expect(/<div class="pos-sub" data-unknown="arc">(.*?)<\/div>/s.exec(meHtml)?.[1]).not.toMatch(/rng-arw|→/)
    expect(meHtml).toMatch(/title="Station \d{4}-\d\d-\d\d 06:2\d:\d\d IST"/)
    expect(tableRow(await table(st), 'Me').tr).toMatch(new RegExp(`over the birth day ${end(me.lo)}–${end(me.hi)}, station at 06:2[23]`))
  })

  /**
   * W10: once a seed is picked the Daśā view draws its tree, not the candidates, so the Moon's Why step names the seed it
   * draws (as the time bar's chain and the period inspector do), never "lists the day's candidates". Before a pick, and
   * again after the pick is cleared, the invitation stands.
   */
  it('the Moon’s Why step names the picked Viṃśottarī seed (W10)', async () => {
    const step = async (d: DisplaySettings = D): Promise<string> => bare(/<li class="why-step" data-unknown="seed"[^>]*>.*?<div class="q t3">(.*?)<\/div>/s.exec(await inspector(ut, { kind: 'graha', code: 'Mo' }, d))?.[1] ?? '')
    const { dashaCandidateState, pickSeed, seedLordName } = await import('../../src/renderer/src/model/dashaCandidates')
    const st = dashaCandidateState(ut, 'vimshottari')
    if (st.kind !== 'choose') throw new Error('the unknown-time chart offers Viṃśottarī seeds')
    expect(st.rows.length).toBe(2)
    expect(await step()).toMatch(/lists the day’s candidates\.$/)
    const row = st.rows.find((r) => !r.working)!
    const lord = String(row.c.seedLord) as PointId
    try {
      pickSeed(ut, 'vimshottari', row.id)
      // the seed as the time bar's chain names it (`Seed Ra picked`; its title `seed Rāhu, one of 2 Viṃśottarī seeds`)
      for (const m of ['iast', 'en'] as const) {
        const said = await step(inMode(m))
        expect(said, m).toBe(`The Viṃśottarī seed varies with the birth time; the Daśā view draws seed ${lord} (${seedLordName(row, m)}), one of 2 for the day.`)
        expect(said, m).not.toMatch(/candidates/)
      }
      // in Devanagari the seed's name alone (its short form is the name)
      const hi = await step(inMode('hi'))
      const deva = POINT_NAMES[lord].devanagari.replace(/\s*\(.*\)$/, '')
      expect(hi).toContain(`draws seed ${deva}, one of 2 for the day.`)
      expect(hi).not.toContain(`(${deva})`)
      expect(await inspector(ut, { kind: 'graha', code: 'Mo' })).toContain(`data-seed="${lord}"`)
    } finally {
      pickSeed(ut, 'vimshottari', null)
    }
    expect(await step()).toMatch(/lists the day’s candidates\.$/)
  })

  /**
   * W1: one label-mode rule for a graha's name in the whole Flags block. The yoga instances write their grahas by
   * `GrahaShort` (the abbreviation in the Latin label modes, the name in Devanagari), so the Kuja readings' `(Ma in 7)`
   * and the Roles chips do too: in Devanagari `(मङ्गल in 7)` and `राजयोगकारक मङ्गल, गुरु`, as the Yogas view's
   * Functional natures write the roles, never the charts' `(मं in 7)` and `मं, गु` (the requirement updated: the block
   * mixed the two forms for one fact).
   */
  it('the Kuja readings and the Roles chips write their grahas as the yoga instances do, in every label mode (W1)', async () => {
    const DEVA: Record<string, string> = { Su: 'सूर्य', Mo: 'चन्द्र', Ma: 'मङ्गल', Me: 'बुध', Ju: 'गुरु', Ve: 'शुक्र', Sa: 'शनि', Ra: 'राहु', Ke: 'केतु' }
    const chips = functionalChips(chennai)
    expect(chips.length).toBeGreaterThan(0)
    const kujaIn = kujaRows(chennai.kuja).filter((k) => k.state !== 'undetermined' && k.houses.length === 1)
    expect(kujaIn.length).toBeGreaterThan(0)
    for (const m of ['en', 'iast', 'hi'] as const) {
      const html = await inspector(chennai, null, inMode(m))
      const kuja = bare(ddHtml(html, '(?:<span[^>]*>)?Kuja(?:</span>)?'))
      for (const k of kujaIn) expect(kuja, `${m} ${k.ref}`).toContain(`(${m === 'hi' ? DEVA.Ma : 'Ma'} in ${k.houses[0]})`)
      for (const c of chips) {
        const at = html.indexOf(`data-role="${c.flag.key}"`)
        const chip = bare(html.slice(html.indexOf('>', at) + 1, html.indexOf('</span></span>', at)))
        expect(chip, `${m} ${c.flag.key}`).toMatch(new RegExp(`${c.grahas.map((p) => (m === 'hi' ? DEVA[p] : p)).join(', ')}$`))
      }
      if (m === 'hi') {
        // the charts' short forms never stand for a graha in the block
        const flags = bare(html.slice(html.indexOf('data-sec="flags"'), html.indexOf('data-sec="points"')))
        expect(flags).not.toMatch(/(^|[\s(,])(सू|चं|मं|बु|गु|शु|श|रा|के)(?=[\s,)]|$)/)
        // every Devanagari graha name tagged sa-Deva
        expect(html.slice(html.indexOf('data-sec="flags"'))).toContain(`<span lang="sa-Deva" class="deva">${DEVA.Ma}</span> in`)
      }
    }
  })

  /**
   * W4: the birth pañcāṅga's polar rows read the engine's SUNRISE_POLAR notes, in their words (`no sunrise at this place`;
   * the stale fixed copy said `at this latitude`, a second wording of one fact): the Vāra and Sunrise rows by the birth
   * pañcāṅga's own note, a day with its sunrise and no sunset by the notes that name the missing sunset; the note's
   * sentence in the title. The same clause opens the Pañcāṅga view's day record for that date (`No sunrise at this place
   * for 1990-12-15: …`). A day without its sunrise has no Sunset row (no note names a sunset of a day that never began).
   */
  it('the birth pañcāṅga’s polar rows say what the engine’s notes say, in their words (W4)', async () => {
    const TROMSO = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }
    const at = (month: number, day: number, hour: number): ChartResult =>
      computeChart({ name: 'Tromsø polar', dateTime: { year: 1990, month, day, hour, minute: 0, second: 0 }, place: TROMSO, timeMode: 'zone' }, mergeCalcSettings({}), { sensitivity: false })
    const polarRow = (html: string, dt: string): { text: string; title: string } | null => {
      const m = new RegExp(`<dt>(?:<span[^>]*>)?${dt}(?:</span>)?</dt><dd[^>]*><span class="t3 solo" title="([^"]*)" data-polar="">([^<]*)</span>`).exec(html)
      return m ? { text: m[2]!, title: m[1]! } : null
    }
    // polar night: no sunrise
    const night = at(12, 15, 12)
    expect(night.panchanga.sun.sunrise).toBeNull()
    const own = night.warnings.find((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('panchanga §7'))!
    expect(own.message).toMatch(/: this Vedic day has no sunrise at this place\.$/)
    const h1 = await inspector(night, null)
    // the clause in words, never opened by `—` (W15: a value never starts with `—` followed by words)
    for (const dt of ['Vāra', 'Sunrise']) expect(polarRow(h1, dt), dt).toEqual({ text: 'no sunrise at this place', title: own.message })
    expect(h1).not.toMatch(/<dt>Sunset<\/dt>/)
    expect(h1).not.toMatch(/at this latitude/)
    expect(polarEventText(night, 'sunset')).toBeNull()
    // the Pañcāṅga view's day record for the date opens with the same clause
    const day = dayPanchanga('1990-12-15', TROMSO, mergeCalcSettings({}))
    const dayNote = day.warnings.find((w) => w.code === 'SUNRISE_POLAR')?.message ?? ''
    expect(dayNote.toLowerCase()).toContain('no sunrise at this place')
    // the midnight sun begins: a sunrise, no sunset (the notes of the upagrahas and Ṣaḍbala name it)
    const sun = at(5, 22, 23)
    expect(sun.panchanga.sun.sunrise).not.toBeNull()
    expect(sun.panchanga.sun.sunset).toBeNull()
    const h2 = await inspector(sun, null)
    const ss = polarRow(h2, 'Sunset')
    expect(ss?.text).toBe('no sunset at this place')
    expect(sun.warnings.some((w) => w.code === 'SUNRISE_POLAR' && w.message === ss?.title && /no sunset or next sunrise at this place/.test(w.message))).toBe(true)
    expect(polarRow(h2, 'Sunrise')).toBeNull()
    expect(polarRow(h2, 'Vāra')).toBeNull()
  })

  /**
   * W8: puṣkara-navāṃśa membership is marked point by point, never by the whole special-points record's `points`, so the
   * Sun (Pi 1°45′–2°45′ on 16 March 1980, one navāṃśa all day) and Saturn (Le 29°51′–29°56′) state their puṣkara
   * navāṃśas plain beside their plain D9 signs while the Moon's is dotted. By the engine's per-point keys
   * (`points.pushkara.<P>`, requested of ENGINE) where it has them; until then by each graha's D9 key (`vargas.D9.<P>`,
   * the navāṃśa the membership is computed from, points §6), which the reopened review found still dotted as a whole
   * (shot 151: `Su, Mo, Sa` greyed whole). The keyed reading is checked on the engine's chart with its keys as the
   * requested spec delta has them (the points whose membership changes: the Moon and the Lagna on this day).
   */
  it('the puṣkara navāṃśa is marked per point, by its own key or else its D9 key (W8)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, day: 16, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}))
    expect(ut16.points?.pushkara).toMatchObject({ Su: true, Mo: true, Sa: true, As: false })
    // the navāṃśa (3°20′ apiece) each graha holds over the day, from the engine's arcs: the Sun's and Saturn's one, the Moon's several
    const navs = (p: 'Su' | 'Mo' | 'Sa'): number => {
      const a = ut16.unknownTime!.arcs[p]
      return Math.floor(a.hi / (10 / 3)) - Math.floor(a.lo / (10 / 3)) + 1
    }
    expect([navs('Su'), navs('Sa')]).toEqual([1, 1])
    expect(navs('Mo')).toBeGreaterThan(1)
    const d9Pu = (html: string): string => /(<span class="vy"[^>]*>)?<span data-d9-term="pushkara"/.exec(ddHtml(html, 'D9'))?.[0] ?? ''
    if (pushkaraKeyed(ut16)) {
      // the engine's own keys: exactly the points whose navāṃśa changes
      expect(['Su', 'Sa'].filter((p) => factVaries(ut16, pushkaraVaryKey(p as PointId)))).toEqual([])
      expect(factVaries(ut16, pushkaraVaryKey('Mo'))).toBe(true)
    } else {
      // the D9 keys the fallback reads: the Moon's and Venus's navāṃśas change, the Sun's and Saturn's do not
      expect(PLANET_IDS.filter((p) => factVaries(ut16, `vargas.D9.${p}`))).toEqual(['Mo', 'Ve'])
    }
    // the contract read on this chart: the per-point keys in place of the record's `points` for the puṣkara facts
    const keyed: ChartResult = { ...ut16, indeterminate: [...(ut16.indeterminate ?? []).filter((k) => !k.startsWith('points.pushkara.')), pushkaraVaryKey('Mo'), pushkaraVaryKey('As')] }
    const unkeyed: ChartResult = { ...ut16, indeterminate: (ut16.indeterminate ?? []).filter((k) => !k.startsWith('points.pushkara.')) }
    expect(pushkaraKeyed(keyed)).toBe(true)
    expect(pushkaraKeyed(unkeyed)).toBe(false)
    for (const [c, keyedChart] of [
      [unkeyed, false],
      [keyed, true],
    ] as const) {
      for (const p of ['Su', 'Mo', 'Sa'] as const) {
        const want = p === 'Mo'
        expect(pushkaraVaries(c, p), `${keyedChart} ${p}`).toBe(want)
        expect(d9Pu(await inspector(c, { kind: 'graha', code: p })).startsWith('<span class="vy"'), `${keyedChart} ${p} D9`).toBe(want)
      }
      const pts = await inspector(c, null)
      const pu = ddHtml(pts, '(?:<span[^>]*>)?Puṣkara(?:</span>)?')
      // each point by its membership, the row never greyed whole; after the list, the Lagna, which crosses a puṣkara
      // navāṃśa at other hours, by the per-point keys; without them Venus's navāṃśa changes too (Ar 5th to 6th, both
      // outside), so no joiner is named and the list is said to be the working moment's
      expect(row(pts, /Puṣkara/)!.open).toBe('<dd data-pushkara="">')
      expect(bare(pu)).toBe(keyedChart ? 'Su, Mo, varies with birth time, Sa · As at other birth times' : 'Su, Mo, varies with birth time, Sa · at local noon')
      expect(pu).toMatch(/<span class="vy" title="[^"]+"><span[^>]*>Mo<\/span><span class="visually-hidden sr-text">, varies with birth time<\/span><\/span>/)
      // the joiners' aside is a "may come at another hour" aside, marked as the Related note's `Partial dṛṣṭi at other
      // birth times` is (one rule, U3.md §3.1; cohesion U3-q2 item 3: it was plain aside ink), titled with what it says
      // and not said again (its words say it); the working moment's `at local noon` is certain and stays plain
      expect(varyRuns(pu).marked).toEqual(keyedChart ? ['Mo', 'As at other birth times'] : ['Mo'])
      if (keyedChart) expect(pu).toContain(`<span class="nw" data-pushkara-may=""><span class="vy" title="${PUSHKARA_MAY_TITLE}">`)
      else expect(pu).toContain('<span class="nw" data-pushkara-at="">at local noon</span>')
      expect((pu.match(/class="vy"/g) ?? []).length).toBe(keyedChart ? 2 : 1)
    }
    expect(PUSHKARA_MAY_TITLE.split(':')[0]).toBe(ASPECT_MAY_TITLE.split(':')[0])
    // a known time states the row plain, with no aside
    const known = ddHtml(await inspector(chennai, null), '(?:<span[^>]*>)?Puṣkara(?:</span>)?')
    expect(known).not.toMatch(/class="vy"|data-pushkara-(?:may|at)/)
  })

  /**
   * W8 over a year of unknown-time charts: the fallback reading of puṣkara membership (`pushkaraVaries` without the
   * engine's per-point keys, by each graha's D9 key) is sound, marking every graha whose membership the birth day changes,
   * and exact for a graha in a puṣkara navāṃśa now (marked iff its membership changes; no two adjacent navāṃśas are both
   * puṣkara). Membership over the day is worked out here from the engine's arcs with the points §6 table.
   */
  it('the fallback puṣkara reading is sound, and exact for the points in a puṣkara navāṃśa (W8)', () => {
    const SET: readonly (readonly number[])[] = [
      [6, 8],
      [2, 4],
      [5, 7],
      [0, 2],
    ]
    const NAV = 10 / 3
    let exactMarked = 0
    let soundMarked = 0
    for (let month = 1; month <= 12; month++) {
      for (const day of [1, 16]) {
        const c0 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
        const c: ChartResult = { ...c0, indeterminate: (c0.indeterminate ?? []).filter((k) => !k.startsWith('points.pushkara.')) }
        for (const p of PLANET_IDS) {
          const a = c.unknownTime!.arcs[p]
          const hi = a.hi < a.lo ? a.hi + 360 : a.hi
          const seen = new Set<boolean>()
          for (let n = Math.floor(a.lo / NAV); n <= Math.floor(hi / NAV); n++) {
            const m = ((n % 108) + 108) % 108
            seen.add(SET[Math.floor(m / 9) % 4]!.includes(m % 9))
          }
          const changes = seen.size > 1
          const tag = `1980-${month}-${day} ${p}`
          if (changes) expect(pushkaraVaries(c, p), `${tag} changes membership`).toBe(true)
          if (c.points!.pushkara[p]) {
            expect(pushkaraVaries(c, p), `${tag} in a puṣkara navāṃśa`).toBe(changes)
            if (changes) exactMarked++
          }
          if (changes) soundMarked++
        }
      }
    }
    // the year holds both cases (a member that leaves, a non-member that joins), so neither assertion is vacuous
    expect(exactMarked).toBeGreaterThan(0)
    expect(soundMarked).toBeGreaterThan(exactMarked)
  })

  /**
   * W6 and the rulings (a DISPUTED reading is never hidden): the Graha focus's Functional row says what the Yogas view's
   * Functional natures say of the record, after the verdict: the shared Disputed badge where the record rests on a
   * disputed reading (Jupiter for a Mīna Lagna, BPHS 34.43; its dispute's words in the title, as the derivation card
   * writes them), and the `differs` tag where the BPHS table and the derivation differ (Saturn on the reference chart).
   */
  it('the Functional row marks a disputed record and a table–derivation conflict as the Yogas view does (W6)', async () => {
    const { derivation, recordNotes, CONFLICT_TEXT } = await import('../../src/renderer/src/model/yogas')
    let disputed = 0
    let differs = 0
    for (const c of [chennai, ref]) {
      for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
        const rec = c.functional!.byPlanet[p]!
        const notes = recordNotes(rec)
        const dd = ddHtml(await inspector(c, { kind: 'graha', code: p }), 'Functional')
        const badge = /<span class="mk" title="([^"]*)" data-note="disputed"> <span class="badge badge-disputed">Disputed<\/span><\/span>/.exec(dd)
        expect(!!badge, `${c.input.name} ${p} disputed`).toBe(notes.disputed)
        if (badge) {
          disputed += 1
          const text = derivation(rec, c.functional!.lagnaSign, p, 'latin').notes.filter((n) => n.kind === 'disputed').map((n) => n.text)
          expect(text.length).toBeGreaterThan(0)
          expect(bare(badge[1]!)).toBe(['Disputed:', ...text].join(' '))
        }
        const tag = dd.includes(`<span class="mk" title="${CONFLICT_TEXT}" data-note="differs"> <span class="tag"><span aria-hidden="true">differs</span><span class="visually-hidden">${CONFLICT_TEXT}</span></span></span>`)
        expect(tag, `${c.input.name} ${p} differs`).toBe(notes.differs)
        if (tag) differs += 1
        // right after the verdict, before the roles
        if (badge || tag) expect(dd).toMatch(/^<span title="[^"]*">[A-Z][a-z]+<\/span><span class="mk"/)
      }
    }
    // the cases of the finding: Jupiter for Chennai's Mīna Lagna; and the reference chart's Saturn
    expect(recordNotes(chennai.functional!.byPlanet.Ju!).disputed).toBe(true)
    expect(bare(ddHtml(await inspector(chennai, { kind: 'graha', code: 'Ju' }), 'Functional'))).toMatch(/^Auspicious Disputed\b/)
    expect(disputed).toBeGreaterThan(0)
    expect(differs).toBeGreaterThan(0)
  })

  /**
   * Cohesion U3-q1 item 1, as R-K and R-U settle it (U3 §3.1 "One distance from the Sun"): the hero's subline never
   * states a figure of one moment on an unknown time. The Moon's waxing word is greyed by its own key
   * (`bodies.Mo.phase`) and its lit fraction reads `illumination undetermined` (the engine gives no day range of it), with
   * no porthole (a disc lit at one moment is the noon figure). A combustion dial's distance is the day's range of |e|, the
   * From Sun row's own (inspector-unknown.test.ts lands the series): with no tab open nothing has asked it, so both read
   * `computing` and the dial draws no graha. Its orb by the engine's per-graha orb key (`dignity.combustion.<P>.orb`, W8;
   * the stale requirement read the whole combustion record, `dignity`, and dotted Jupiter's 11°, which the engine computes
   * as 11 at every hour of the day: the orb is a rule constant except through a Mercury or Venus station under the
   * retrograde orbs). A known time keeps `at birth`, its figures and its dot, and greys nothing.
   */
  it('a graha focused, time unknown: the hero’s subline states no figure of one moment, the orb by its own key; never “at birth”', async () => {
    const sub = (html: string, k: 'phase' | 'sun'): string | null => new RegExp(`<div class="pos-sub" data-sub="${k}">(.*?)</div>`).exec(html)?.[1] ?? null
    const vy = (x: string): string => `<span class="vy" title="${VARIES_TITLE}">${x}</span>`
    const und = `<span class="vy" title="${UNDETERMINED_VALUE_TITLE}">undetermined</span>`
    const sr = `<span class="visually-hidden sr-text">${VARIES_SR}</span>`
    const phaseOf = (c: ChartResult): { wax: string; pct: string } => {
      const ph = c.bodies.Mo.phase!
      return { wax: ph.waxing ? 'Waxing' : 'Waning', pct: `${(Math.floor(ph.illuminatedFraction * 1000 + 1e-9) / 10).toFixed(1)}%` }
    }
    const f = angleFmt(D)
    // unknown time (local noon)
    expect(ut.unknownTime?.anchorUsed).toBe('localNoon')
    const p = phaseOf(ut)
    const mo = await inspector(ut, { kind: 'graha', code: 'Mo' })
    const wax = factVaries(ut, 'bodies.Mo.phase') ? `${vy(p.wax)}${sr}` : p.wax
    expect(sub(mo, 'phase')).toBe(`${wax} · illumination ${und}`)
    expect(mo).not.toMatch(/at birth|moon-hero/)
    let dials = 0
    for (const code of ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
      const cb = ut.dignity.combustion[code]
      if (!cb || cb.orbDeg === null) continue
      dials += 1
      const html = await inspector(ut, { kind: 'graha', code })
      const orb = factVaries(ut, orbVaryKey(code)) ? `${vy(`${cb.orbDeg}°`)}${sr}` : `${cb.orbDeg}°`
      expect(sub(html, 'sun'), code).toBe(`<span data-day="computing">From Sun: computing</span> · orb\u00a0${orb}`)
      expect(html, code).not.toContain(angleText(cb.distanceDeg, f, { unit: 'dm' }))
      expect(html, code).toMatch(/<svg class="orb"[^>]* aria-label="[^"]*: the distance from the Sun is computing; combustion orb /)
      expect(html, code).not.toMatch(/class="dial-graha"/)
      // the orb's own key decides, both ways: a copy of the chart whose engine lists it greys the orb; one whose engine
      // lists only the whole record (`dignity`) states it plain
      const open = { ...ut, indeterminate: [...(ut.indeterminate ?? []).filter((x) => x !== orbVaryKey(code)), orbVaryKey(code)] }
      expect(sub(await inspector(open, { kind: 'graha', code }), 'sun'), `${code} orb open`).toContain(` · orb\u00a0${vy(`${cb.orbDeg}°`)}${sr}`)
      const shut = { ...ut, indeterminate: [...(ut.indeterminate ?? []).filter((x) => x !== orbVaryKey(code)), 'dignity'] }
      expect(sub(await inspector(shut, { kind: 'graha', code }), 'sun'), `${code} orb certain`).toMatch(new RegExp(` · orb\u00a0${cb.orbDeg}°$`))
    }
    expect(dials).toBeGreaterThan(2)
    // the chart's combustion record varies over the day (some graha's dignity changes), but no orb is the engine's open
    // fact on this date (no Mercury or Venus station): every orb plain, as Jupiter's constant 11°
    expect(factVaries(ut, 'dignity')).toBe(true)
    expect((['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const).some((c) => factVaries(ut, orbVaryKey(c)))).toBe(false)
    expect(ut.dignity.combustion.Ju?.orbDeg).toBe(11)
    // known time: `at birth`, nothing greyed
    const k = phaseOf(chennai)
    const kmo = await inspector(chennai, { kind: 'graha', code: 'Mo' })
    expect(sub(kmo, 'phase')).toBe(`${k.wax} · ${k.pct} lit at birth`)
    expect(kmo).toMatch(/aria-label="Moon at birth: (waxing|waning), \d+\.\d percent lit"/)
    for (const code of ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
      const cb = chennai.dignity.combustion[code]
      if (!cb || cb.orbDeg === null) continue
      const html = await inspector(chennai, { kind: 'graha', code })
      expect(sub(html, 'sun'), code).toBe(`${angleText(cb.distanceDeg, f, { unit: 'dm' })} from the Sun · orb\u00a0${cb.orbDeg}°`)
      expect(html, code).toMatch(/<circle class="dial-graha"/)
      expect(html, code).not.toMatch(/working moment|varies with birth time/)
    }
  })

  it('a known time: the strip gives the D1, D9 and D10 Lagna’s edges (−, +) and status; the flags name the yogas present, Kuja per reference, the role chips; the points carry their unverified marks', async () => {
    const html = await inspector(chennai, null)
    const rows = stripFacts(chennai)
    expect(rows.map((r) => r.varga)).toEqual(['D1', 'D9', 'D10'])
    for (const r of rows) {
      const m = new RegExp(`<dd data-varga="${r.varga}" data-status="${r.status}">`).exec(html)
      expect(m, String(r.varga)).not.toBeNull()
      const words = html.slice(m!.index, html.indexOf('</dd>', m!.index)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
      expect(words, String(r.varga)).toMatch(/[−] ?\d.*\+ ?\d/)
      // the two edges set apart by the list grammar's ` · ` (final nits: `मी −28 min 27 s +1 h 11 min 10 s` ran them
      // together), each an unbroken unit, the separator glued to the first
      const dd = html.slice(m!.index, html.indexOf('</dd>', m!.index))
      expect(dd, String(r.varga)).toMatch(/<span class="nw"><b>.*?<\/b> <span class="num nw"[^>]*>−[^<]*<\/span>\u00a0·<\/span><\/span><span> <span class="nw"><span class="num nw"[^>]*>\+[^<]*<\/span><\/span><\/span>/)
    }
    // the yogas present by name, no score
    const ys = flagYogas(chennai)!
    expect(ys.length).toBeGreaterThan(0)
    const yw = row(html, /Yogas/)!.words
    for (const y of ys) expect(yw).toContain(yogaName(y.id).iast)
    expect(yw).not.toMatch(/\d+ ?%|score|strength/i)
    // Kuja: one reading per reference the engine checked
    for (const k of kujaRows(chennai.kuja)) expect(html).toContain(`data-kuja="${k.ref}" data-state="${k.state}"`)
    // the role chips: each flag with its grahas
    for (const c of functionalChips(chennai)) expect(html).toContain(`data-role="${c.flag.key}"`)
    // the special points: an unverified rule is marked in the row (points §12) by the shared Unverified tag, as the
    // Yogas, Compare and Pañcāṅga views mark one (cohesion review: a plain muted `unverified`, its ink alone), its reason
    // in the title; the others are not
    const pts = html.slice(html.indexOf('data-sec="points"'))
    // the word space before the tag is the tag's own (overview.css `.uv`, an atomic inline), so on a greyed row the
    // value's dotted rule ends at its last glyph (cohesion U3-q1 item 4: the space was the row's text, a stub of rule
    // before the plain tag); a copy still reads `Aq 24°52′ Unverified`
    const tags = [...pts.matchAll(/<span class="uv" title="(Unverified: [^"]+)"> <span class="badge badge-unverified">Unverified<\/span><\/span>/g)]
    expect(pts).not.toMatch(/\s<span class="uv"/)
    // Indu Lagna, Bhṛgu Bindu, Yogī, Avayogī, Bīja and Kṣetra sphuṭa
    expect(tags.length).toBe(6)
    expect(row(html, /Indu Lagna/)!.words).toMatch(/ Unverified$/)
    expect(row(html, /Bhṛgu Bindu/)!.words).toMatch(/ Unverified$/)
    expect(row(html, /64th navāṃśa/)!.words).not.toMatch(/unverified/i)
    expect(html).not.toMatch(/>unverified</)
    expect(html).not.toMatch(/varies with birth time/)
  })

  /**
   * S1 (Wave 2A final acceptance: the Yuddha and varga dignity rows were exercised by no fixture). On the Jupiter–Saturn
   * conjunction of 21 December 2020 the engine records a yuddha (E7a); each of the pair's Yuddha row states the outcome
   * with the other graha as one value, `won against Sa` or `lost to Ju` (`with Sa won` read as if Sa had won), then the
   * separation and the rule; and a graha whose D9 dignity differs from its D1 dignity shows the engine's D9 dignity in
   * its D9 row and the D1 one in its Dignity row.
   */
  it('a graha yuddha and a varga dignity: the inspector reads the engine’s records', async () => {
    const c = computeChart({ ...CHENNAI, name: 'Yuddha 2020', dateTime: { year: 2020, month: 12, day: 21, hour: 18, minute: 0, second: 0 } }, mergeCalcSettings({}), { sensitivity: false })
    expect(c.dignity.yuddha.length).toBeGreaterThan(0)
    const f = angleFmt(D)
    const y = c.dignity.yuddha[0]!
    for (const code of [y.a, y.b]) {
      const html = await inspector(c, { kind: 'graha', code })
      const other = code === y.a ? y.b : y.a
      const rule = { northernLatitude: 'northern latitude', lesserLongitude: 'lesser longitude', higherLongitude: 'higher longitude', brightness: 'brightness', venusAlwaysWins: 'Venus always wins' }[y.rule]
      expect(row(html, /Yuddha/)?.words, code).toBe(`${y.winner === code ? 'won against' : 'lost to'} ${other} ${angleText(y.separationDeg, f, { unit: 'dm' })} apart · ${rule}`)
    }
    // exactly one winner, from the engine
    expect([y.a, y.b]).toContain(y.winner)
    const seven = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
    const vd = seven.find((p) => {
      const d9 = c.vargas.charts.D9?.positions[p]?.dignity?.display
      return d9 !== undefined && d9 !== 'none' && d9 !== c.dignity.dignity[p]
    })
    expect(vd).toBeDefined()
    const html = await inspector(c, { kind: 'graha', code: vd! }, inMode('iast'))
    const d9 = c.vargas.charts.D9!.positions[vd!]!.dignity!.display
    expect(/data-varga-dignity="D9"[^>]*><span lang="sa-Latn">([^<]+)</.exec(html)?.[1], vd).toBe(DIGNITY_NAMES[d9 as Exclude<typeof d9, 'none'>].iast)
    const d1 = c.dignity.dignity[vd!]
    expect(row(html, /Dignity/)?.words.startsWith(d1 === 'none' ? '—' : DIGNITY_NAMES[d1].iast), vd).toBe(true)
  })

  it('the strip’s head names the window as the banner does: `assumed ±5 min` from Settings, `recorded ±15 min` from the chart, `exact time` (W9)', async () => {
    const head = (html: string): string => plain(/<section class="ins-sec" data-sec="sensitivity">(.*?)<dl/s.exec(html)?.[1] ?? '')
    const status = (html: string): string[] => [...html.matchAll(/data-status-words="">([^<]*)<\/span>/g)].map((m) => plain(m[1]!))
    // the e2e chart records no accuracy: the window is the Settings default, and the banner says "the assumed ±5 min"
    expect(CHENNAI.timeAccuracyMin).toBeUndefined()
    expect(chennai.sensitivity?.uncertaintySource).toBe('settings')
    const assumed = await inspector(chennai, null)
    expect(head(assumed)).toBe('Birth time assumed ±5 min')
    expect(assumed).not.toMatch(/recorded ±/)
    // the same birth recording ±15 min
    const rec = computeChart({ ...CHENNAI, timeAccuracyMin: 15 }, mergeCalcSettings({}))
    expect(rec.sensitivity?.uncertaintySource).toBe('chart')
    const recorded = await inspector(rec, null)
    expect(head(recorded)).toBe('Birth time recorded ±15 min')
    expect(recorded).not.toMatch(/assumed ±/)
    // each status in words, by the engine's status; a sign shorter than the window `lasts under` it (final nits:
    // `shorter than the ±5 min window` read as if the window were short)
    const words = { stable: 'holds over ±5 min', unstable: 'changes within ±5 min', belowResolution: 'lasts under the ±5 min window' }
    expect(status(assumed)).toEqual(stripFacts(chennai).map((r) => words[r.status]))
    expect(stripFacts(chennai).some((r) => r.status === 'belowResolution')).toBe(true)
    expect(assumed).not.toMatch(/shorter than/)
    // an exact time: the head says so, and no row claims to hold over a window of none
    const exact = computeChart({ ...CHENNAI, timeAccuracyMin: 0 }, mergeCalcSettings({}))
    const ex = await inspector(exact, null)
    expect(stripFacts(exact).map((r) => r.varga)).toEqual(['D1', 'D9', 'D10'])
    expect(head(ex)).toBe('Birth time exact time')
    expect(status(ex)).toEqual([])
    expect(ex).not.toMatch(/±0/)
  })

  /**
   * Cohesion review: one screen named the same yogas two ways. The Yogas list names a row by its family and the engine
   * key's instance (`Nīcabhaṅga Ma`: the debilitated graha); the flags named an instance by the rule's participants,
   * which for a nīcabhaṅga include the grahas that cancel the debilitation (`Nīcabhaṅga Mo–Ma–Ve, Mo–Ma–Ju–Sa`).
   * The rule, over seeded charts: the flags' instances are the list's rows, one for one; a nīcabhaṅga's is one graha.
   * W17: in the list's order too, the engine's: a minor yoga (Budhāditya) keeps its place (the flags moved every minor
   * one to the end, shot 637: Budhāditya fifth in the list, last in the inspector).
   */
  it('the flags name each yoga instance as the Yogas list names its row (Nīcabhaṅga by its debilitated graha, never the rule’s participants), in its order: 200 seeded charts', async () => {
    const r = rng(0x9cb0a2)
    const bad: string[] = []
    let charts = 0
    let nb = 0
    let minorBefore = 0
    let differs: ChartResult | null = null
    for (let i = 0; i < 200; i++) {
      const input = genInput(r, i)
      if (input.timeKnown === false) continue
      const c = computeChart(input, mergeCalcSettings({}), { sensitivity: false })
      charts += 1
      const counted = c.yogas!.yogas.filter(yogaCounted)
      // the list's rows (views/Yogas: `yogaName(id)` and `instanceOf(key)`) and the flags' instances, as labels
      // (a family named once, as Gajakesarī, is one label however many items it has)
      const rows = [...new Set(counted.map((it) => `${yogaName(it.id).iast}${yogaPerInstance(it.id) ? ` ${instanceOf(it.key).join('–')}` : ''}`))].sort()
      const flags = flagYogas(c)!.flatMap((y) => (yogaPerInstance(y.id) ? y.instances.map((g) => `${yogaName(y.id).iast} ${g.join('–')}`) : [yogaName(y.id).iast]))
      if (JSON.stringify([...new Set(flags)].sort()) !== JSON.stringify(rows) || new Set(flags).size !== flags.length) bad.push(`#${i}: flags ${flags.join(', ')} / list ${rows.join(', ')}`)
      // the families in the list's (the engine's) order: each at its first counted item
      const order = [...new Set(counted.map((it) => it.id))]
      const fams = flagYogas(c).map((y) => y.id)
      if (fams.join() !== order.join()) bad.push(`#${i}: flags order ${fams.join(', ')} / list ${order.join(', ')}`)
      if (fams.some((id, k) => flagYogas(c)[k]!.minor && fams.slice(k + 1).some((x) => !flagYogas(c).find((y) => y.id === x)!.minor))) minorBefore += 1
      for (const it of counted.filter((x) => x.id === 'neechabhanga')) {
        nb += 1
        const g = instanceOf(it.key)
        if (g.length !== 1 || !it.participants.includes(g[0]!)) bad.push(`#${i}: ${it.key} instance ${g.join('–')} of ${it.participants.join('–')}`)
        if (it.participants.length > 1) differs ??= c
      }
    }
    expect(bad).toEqual([])
    expect(charts).toBeGreaterThan(120)
    // the order is tested where it matters: charts whose minor yoga stands before a counted one in the list
    expect(minorBefore).toBeGreaterThan(5)
    // the generated charts hold nīcabhaṅgas whose participants are more than the debilitated graha (the trap)
    expect(nb).toBeGreaterThan(5)
    expect(differs).not.toBeNull()
    // rendered: the inspector's Yogas row writes each nīcabhaṅga as its one graha, as the list does
    const html = await inspector(differs!, null)
    const yw = row(html, /Yogas/)!.words
    const nbs = differs!.yogas!.yogas.filter((it) => yogaCounted(it) && it.id === 'neechabhanga').map((it) => instanceOf(it.key)[0]!)
    expect(yw).toContain(`Nīcabhaṅga ${nbs.join(', ')}`)
  })

  /**
   * W1: one name per yoga instance. The flags format each instance through the Yogas list's formatter (model/yogas
   * `instanceLabel`) and write its grahas as the list does (`GrahaShort`: the abbreviation in the Latin label modes, the
   * name in Devanagari), so the Devanagari flags read `राज चन्द्र–बुध` as the list does, never `राज चं–बु` (shot 42).
   * W6: what the engine flags unverified carries the shared Unverified tag, its reason in the title, beside what it
   * qualifies: the family's name when every instance carries it (Dhana: every dhana item, yogas §5.4), else the instance
   * (Delhi's `neechabhanga:Sa`, cancelled by rule f alone).
   */
  it('the flags write each instance through the Yogas list’s formatter in every label mode (W1) and tag what the engine flags unverified (W6)', async () => {
    /** The element opened at `at` (a `<span`), whole: its tags balanced. */
    const spanAt = (html: string, at: number): string => {
      let depth = 0
      const re = /<(\/?)span\b[^>]*>/g
      re.lastIndex = at
      for (let m = re.exec(html); m; m = re.exec(html)) {
        depth += m[1] ? -1 : 1
        if (depth === 0) return html.slice(at, m.index + m[0].length)
      }
      return html.slice(at)
    }
    const text = (h: string): string => h.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').replace(/\u00a0/g, ' ')
    const BADGE = '<span class="badge badge-unverified">Unverified</span>'
    let familyTags = 0
    let instanceTags = 0
    for (const c of [chennai, delhi]) {
      for (const m of ['en', 'iast', 'hi'] as const) {
        const d = inMode(m)
        const html = await inspector(c, null, d)
        const fams = flagYogas(c)!
        expect(fams.length, `${c.input.name} ${m}`).toBeGreaterThan(0)
        for (const f of fams) {
          const at = html.indexOf(`<span data-yoga="${f.id}">`)
          expect(at, `${f.id} ${m}`).toBeGreaterThan(-1)
          const el = spanAt(html, at)
          const labels = f.items.map((it) => instanceLabel(it, m))
          // the words: the family's name, its tag where it qualifies every instance, each instance's grahas with its own
          // tag, the minor aside; nothing else
          const inst = labels.map((l, i) => `${l.grahas.map((p) => instanceGrahaText(p, m, d)).join(l.sep)}${f.instanceFlags[i]!.length ? ' Unverified' : ''}`)
          const want = `${labels[0]!.name.text}${f.familyFlags.length ? ' Unverified' : ''}${yogaPerInstance(f.id) ? ` ${inst.join(', ')}` : ''}${f.minor ? ' minor' : ''}`
          expect(text(el), `${c.input.name} ${f.id} ${m}`).toBe(want)
          // the name's run in its script; each graha by GrahaShort (a Devanagari name tagged sa-Deva)
          expect(el, `${f.id} ${m}`).toMatch(new RegExp(`lang="${m === 'hi' ? 'sa-Deva" class="deva' : 'sa-Latn'}">${labels[0]!.name.text}</span>`))
          // a tag wherever the engine flags an instance, and only there; its reason in the title
          const flagged = f.items.filter((it) => it.flags.some((x) => x.startsWith('unverified:')))
          const tags = [...el.matchAll(/<span class="uv" title="([^"]*)"> <span class="badge badge-unverified">Unverified<\/span><\/span>/g)]
          expect(el.split(BADGE).length - 1, `${f.id} ${m}`).toBe(tags.length)
          if (flagged.length === 0) expect(tags.length, `${f.id} ${m}`).toBe(0)
          else if (f.familyFlags.length) {
            // every instance flagged alike: one tag, right after the family's name, never after the last instance
            expect(flagged.length, f.id).toBe(f.items.length)
            expect(tags.length, f.id).toBe(1)
            expect(el, f.id).toMatch(new RegExp(`^<span data-yoga="${f.id}"><span class="nw"><span lang="[^"]+"[^>]*>[^<]+</span><span class="uv"`))
            expect(tags[0]![1]).toBe(yogaFlagsTitle(f.familyFlags))
            familyTags += 1
          } else {
            expect(tags.length, f.id).toBe(flagged.length)
            f.items.forEach((it, i) => {
              const one = spanAt(el, el.indexOf(`<span class="nw" data-instance="${it.key}">`))
              expect(one.includes(BADGE), it.key).toBe(f.instanceFlags[i]!.length > 0)
              expect(f.instanceFlags[i], it.key).toEqual(it.flags.filter((x) => x.startsWith('unverified:')))
            })
            instanceTags += flagged.length
          }
        }
        // the cohesion case: Chennai's Rāja Mo–Me in Devanagari, as the Yogas list writes it
        if (c === chennai && m === 'hi') {
          expect(text(spanAt(html, html.indexOf('<span data-yoga="raja">')))).toContain('चन्द्र–बुध')
          expect(html).not.toMatch(/चं–बु/)
        }
      }
    }
    // both placements occur on these charts: Chennai's and Delhi's Dhana (every dhana item flagged) after the name, Delhi's
    // nīcabhaṅga of Saturn (rule f) after its instance; each title the engine flag's sentence
    expect(familyTags).toBe(2 * 3)
    expect(instanceTags).toBe(3)
    expect(yogaFlagsTitle(['unverified:yogas.dhana.pairTable'])).toBe(`Unverified: ${FLAG_SENTENCES['unverified:yogas.dhana.pairTable']}`)
    const nb = flagYogas(delhi)!.find((f) => f.id === 'neechabhanga')!
    expect(nb.items.map((it) => it.key)).toEqual(['neechabhanga:Sa'])
    expect(nb.instanceFlags).toEqual([['unverified:yogas.neechabhanga.f']])
    expect(flagYogas(chennai)!.find((f) => f.id === 'dhana')!.familyFlags).toEqual(['unverified:yogas.dhana.pairTable'])
  })

  it('the yoga names are S2’s table (S2.md §6.1): every catalogue id the engine returns is named; none falls back to “Unnamed yoga”', () => {
    // one table: the flags read S2's (model/yogas `YOGA_NAMES`); the copy planetFacts kept until S2 landed is gone
    for (const y of chennai.yogas!.yogas) expect(YOGA_NAMES[y.id], y.id).toBeDefined()
    expect(yogaName('raja')).toMatchObject({ iast: 'Rāja', deva: 'राज', known: true })
    expect(yogaName('nope')).toMatchObject({ iast: 'Unnamed yoga', known: false })
    expect(readFileSync(resolve('src/renderer/src/components/planetFacts.ts'), 'utf8')).not.toMatch(/YOGA_NAME\b/)
  })

  it('functional roles: the flags §2.9 names, only for the grahas that carry them; none for the Lagna or a node', () => {
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
      const f = chennai.functional!.byPlanet[p]!
      expect(functionalRoles(chennai, p).map((r) => r.key)).toEqual((['yogakaraka', 'rajayogaKaraka', 'maraka', 'badhaka', 'kendradhipati'] as const).filter((k) => f.flags[k]))
    }
    expect(functionalRoles(chennai, 'As')).toEqual([])
    expect(functionalRoles(chennai, 'Ra')).toEqual([])
  })

  it('the topocentric dual (panchanga §8.2, S5 E6a) is named beside the geocentric limb, labelled, wherever it differs; nothing without a dual', async () => {
    const pb = (await import(/* @vite-ignore */ PANCHANGA_BLOCK)) as { topocentricDiffers: (p: ChartResult['panchanga']) => Record<string, unknown> }
    const topoSettings = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    // the first birth (hourly from a seeded start, Chennai) whose topocentric nakṣatra differs from the geocentric one:
    // the Moon's parallax (up to about 1°) moves it across a boundary near the limb's end
    let found: ChartResult | null = null
    for (let h = 0; h < 24 * 40 && !found; h++) {
      const c = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 1 + Math.floor(h / 24), hour: h % 24, minute: 0, second: 0 } }, topoSettings)
      if (c.panchanga.topocentric && c.panchanga.topocentric.nakshatra !== c.panchanga.nakshatra.index) found = c
    }
    expect(found).not.toBeNull()
    const d = pb.topocentricDiffers(found!.panchanga)
    expect(d.nakshatra).toEqual({ index: found!.panchanga.topocentric!.nakshatra, quarter: found!.panchanga.topocentric!.pada })
    const html = await inspector(found!, null)
    const nk = row(html.slice(html.indexOf('panchanga-dl')), /Nakṣatra/)!
    expect(nk.words).toContain(`topocentric ${nakshatraName(found!.panchanga.topocentric!.nakshatra, D)} ${found!.panchanga.topocentric!.pada}`)
    expect(html).toMatch(/data-topo="nakshatra" title="Topocentric dual: this limb from the chart’s topocentric Sun and Moon/)
    // a reader's words: no spec section in any text or title (the e2e's developer-strings audit)
    expect(html.match(/[^<>"]*§[^<>"]*/g) ?? []).toEqual([])
    // each differing limb is named, and only those
    for (const k of ['tithi', 'yoga', 'moonSign', 'karana'] as const) expect(html.includes(`data-topo="${k}"`), k).toBe(d[k] !== null)
    // geocentric positions: no dual, nothing named
    expect(pb.topocentricDiffers(chennai.panchanga)).toEqual({ tithi: null, nakshatra: null, yoga: null, moonSign: null, karana: null })
    expect(await inspector(chennai, null)).not.toContain('data-topo=')
  })

  it('the shown fact’s own key (U3-f2 item 1): on the e2e day, time unknown, Su’s Dignity and Me’s D9 sign are certain and plain, though the dignity record varies; a D9 dignity the engine lists greys alone', async () => {
    // the engine's own keys: the whole `dignity` record is open (a graha changes sign over the day), Su's D1 dignity is
    // not; Me's D9 sign is not. Me's D9 dignity is no longer listed either (the engine's unknownTime.ts of 9 Dec 21:09
    // decides it over the day: it held this test's case, a dignity varying beside a certain sign, until then), so that
    // case is read from a copy whose engine lists the D9 dignity alone
    expect(ut.input.dateTime).toMatchObject({ year: 1980, month: 3, day: 15 })
    expect(factVaries(ut, 'dignity')).toBe(true)
    expect(factVaries(ut, 'vargas.D1.Su.dignity')).toBe(false)
    expect(factVaries(ut, 'vargas.D9.Me')).toBe(false)
    expect(factVaries(ut, 'vargas.D9.Me.dignity')).toBe(false)
    const html = await table(ut)
    expect(tableRow(html, 'Su').td.dig).not.toMatch(/\bvy\b/)
    expect(tableRow(html, 'Me').td.d9).not.toMatch(/\bvy\b/)
    // the inspector's D9 row for Me: plain where the engine decides its sign and dignity over the day
    expect(ddHtml(await inspector(ut, { kind: 'graha', code: 'Me' }), 'D9')).not.toMatch(/\bvy\b/)
    // where it lists the D9 dignity alone: the sign plain, the D9 dignity greyed beside it
    const utDig: ChartResult = { ...ut, indeterminate: [...(ut.indeterminate ?? []), 'vargas.D9.Me.dignity'] }
    const d9 = ddHtml(await inspector(utDig, { kind: 'graha', code: 'Me' }), 'D9')
    expect(d9.startsWith('<span class="vy"')).toBe(false)
    expect(d9).toMatch(/<span class="vy"[^>]*><span data-varga-dignity="D9"/)
    expect(tableRow(await table(utDig), 'Me').td.d9).not.toMatch(/\bvy\b/)
    // and Su's Dignity row there is plain too
    expect(row(await inspector(ut, { kind: 'graha', code: 'Su' }), /Dignity/)!.open).not.toContain('vy')
  })

  /**
   * W8 (U3-f2 QA items 1–4): the graha inspector's From Sun, Bhāva, Avasthā, Motion and Latitude rows grey each part by
   * the key of the fact it states, never the row whole (they were dotted whole by `unknown`, `houses` or the avasthā
   * records). The e2e's unknown-time day, Chennai 16 March 1980: the Moon enters combustion (its `combust` dotted, its
   * `orb 12°`, the rule's constant, plain), Jupiter's `clear of 11° orb` plain; the Sun's `Mīna · lord Ju` (Pi 1°45′–
   * 2°45′ all day) plain beside its dotted `10`, its Bālādi Mṛta and Jāgradādi Svapna plain beside its dotted Dīptādi
   * (Dīna, Vikala once the Moon joins it) and Tārā, each by its own graha's key; Jupiter's `retrograde` (all day) plain
   * beside its dotted speed; the nodes' latitude (the literal 0) plain. 3 March: Mercury, combust all day, its `combust ·
   * orb 12°` plain beside its dotted distance. Each case also from the keys both ways (a copy whose engine lists the
   * part's key greys it).
   */
  /**
   * W8 (U3-f2 QA items 1, 2, 4): the hero's position, the Flags line's yogas and the Birth block's Moon mark each part
   * by the fact it states, never by `unknown` alone. Chennai 16 March 1980, time unknown (the e2e's day): Jupiter keeps
   * Le (Le 9°12′–9°05′) and the Sun Pi (1°45′–2°45′) all day, so their hero signs are plain beside their dotted degrees,
   * as the Bhāva row and the table's Rāśi cell state them; the Moon's Aq (Pi from 20:04) is dotted. Ubhayacarī holds all
   * day (Venus in Ar and Mercury in Aq flank the Sun in Pi; the engine's `applicable: true`) and is stated plain; the
   * Rāja, Dhana and parivartana instances, read from the Lagna (`presenceVaries`), are not listed but left to one
   * `undetermined` (W17: the line read them dotted, the working moment's yogas named as if they were the chart's), so
   * the line reads `Ubhayacarī · undetermined · the birth time is unknown`.
   */
  it('W8: the hero’s sign, the Flags line’s yogas and the Birth block’s Moon range are marked by their own facts (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const hero = async (code: PointId): Promise<{ sg: { words: string; marked: string[] }; deg: { words: string; marked: string[] }; said: number }> => {
      const m = heroPos(await inspector(ut16, { kind: 'graha', code }))
      expect(m, code).not.toBeNull()
      return { sg: varyRuns(m!.sign), deg: varyRuns(m!.rest), said: [...m!.all.matchAll(/, varies with birth time/g)].length }
    }
    // the engine's facts of the day: Jupiter's and the Sun's signs certain, the Moon's open
    expect([factVaries(ut16, 'bodies.Ju.sign'), factVaries(ut16, 'bodies.Su.sign'), factVaries(ut16, 'bodies.Mo.sign')]).toEqual([false, false, true])
    expect([ut16.bodies.Ju.sign, ut16.bodies.Su.sign, ut16.bodies.Mo.sign]).toEqual([4, 11, 10])
    // the hero's line is its sign alone (R-K: no working-moment degrees; the day's range is its subline)
    for (const [code, ab] of [['Ju', 'Le'], ['Su', 'Pi']] as const) {
      const h = await hero(code)
      expect(h.sg, code).toEqual({ words: ab, marked: [] })
      expect(h.deg, code).toEqual({ words: '', marked: [] })
      expect(h.said, code).toBe(0)
      // the Bhāva row's sign and the table's Rāśi cell say the same
      expect((await inspector(ut16, { kind: 'graha', code })).includes(`<span class="vy" title="${VARIES_TITLE}"><span lang="sa-Latn">${SIGN_NAMES[ut16.bodies[code].sign]!.iast}`), code).toBe(false)
      expect(tableRow(await table(ut16), code).td.rasi, code).not.toMatch(/\bvy\b/)
    }
    const mo = await hero('Mo')
    expect(mo.sg).toEqual({ words: 'Aq', marked: ['Aq'] })
    // W18: the sign's mark is the line's own child, so it draws its rule at the line's depth (base.css `.vy`: 0.42em
    // under the Devanagari `कुं`; the mark inside `.sg` kept 3 px off it)
    expect(heroPos(await inspector(ut16, { kind: 'graha', code: 'Mo' }))!.sign.startsWith(`<span class="vy" title="${VARIES_TITLE}"><span class="sg">`)).toBe(true)
    expect(mo.deg).toEqual({ words: '', marked: [] })
    expect(mo.said).toBe(1)

    // The Flags line's yogas (W17, superseding the U3-f2 QA dotted list): the present items the engine decides over the
    // whole day, plain, in the Yogas list's order; then one `undetermined` for the items the birth time decides
    const items = ut16.yogas!.yogas
    expect(ut16.yogas!.presentCount).toBeNull()
    const ub = items.find((y) => y.key === 'ubhayachari')!
    expect([ub.present, ub.applicable, ub.presenceVaries ?? null]).toEqual([true, true, null])
    // the exchange's class is the working moment's (the Lagna Ge at noon: Pi the 10th, Le the 3rd, so Khala)
    const pv = items.find((y) => y.key === 'parivartana:Su-Ju')!
    expect([pv.id, pv.present, pv.presenceVaries]).toEqual(['parivartana.khala', true, true])
    // Rāja, Dhana and the parivartana are present at the working moment and read the Lagna: not listed
    for (const k of ['raja:Me-Ju', 'raja:Me-Sa', 'raja:Ju-Sa']) expect([k, items.find((y) => y.key === k)?.present, presenceVaries(items.find((y) => y.key === k)!)]).toEqual([k, true, true])
    expect(flagYogas(ut16).map((f) => [f.id, f.items.map((it) => it.key)])).toEqual([['ubhayachari', ['ubhayachari']]])
    // each item listed exactly when it is present and decided over the day (model/yogas `presenceVaries`)
    for (const it of items) expect(flagYogas(ut16).some((f) => f.items.includes(it)), it.key).toBe(yogaListed(it) && !presenceVaries(it))
    expect(yogasUndetermined(ut16)).toBe(true)
    const html = await inspector(ut16, null)
    const yogasRow = row(html, /Yogas/)!
    expect(yogasRow.open).toBe('<dd data-flags="yogas">')
    expect(varyRuns(yogasRow.html)).toEqual({ words: 'Ubhayacarī · undetermined · the birth time is unknown', marked: ['undetermined'] })
    // `undetermined` in the shared varies mark (W16: the dotted rule's class and the unknown-time title), its reason a
    // plain aside that says in words what the mark says, so no ", varies with birth time" is added; no `not counted`.
    // Its title is the one every `undetermined` takes (Compare's, the Kuja readings' below: model/compare
    // `UNDETERMINED_TITLE`), never VARIES_TITLE's "the working chart's value": an undetermined fact is no value of the
    // working chart (cohesion U3-q2 item 2: the Flags and Compare titled one reading two ways)
    expect(yogasRow.html).toContain(`<span data-yogas-undetermined=""><span class="vy" title="${UNDETERMINED_TITLE}">undetermined</span><span class="t3 lead">\u00a0· `)
    expect(yogasRow.html).not.toContain(VARIES_TITLE)
    expect(yogasRow.html).not.toContain(VARIES_SR)
    expect(yogasRow.html).not.toContain('data-yogas-count')
    // a copy whose engine leaves Ubhayacarī to the birth time leaves it to `undetermined` too
    const vary = (y: (typeof items)[number]): (typeof items)[number] => (y.key === 'ubhayachari' ? { ...y, applicable: 'undetermined', presenceVaries: true, participantsVary: false } : y)
    const utVary = { ...ut16, yogas: { ...ut16.yogas!, yogas: items.map(vary) } }
    expect(varyRuns(row(await inspector(utVary, null), /Yogas/)!.html)).toEqual({ words: 'undetermined · the birth time is unknown', marked: ['undetermined'] })
    // a copy whose engine decides every item over the day (`presenceVaries: false`): the line is complete, each present
    // item plain in the engine's order, and no count clause (the line states a count on no chart; a bare `not counted`
    // after the last yoga read as if that yoga were not counted): the line's title says the list is complete
    const allDecided = { ...ut16, yogas: { ...ut16.yogas!, yogas: items.map((y) => (y.applicable === 'undetermined' ? { ...y, presenceVaries: false } : y)) } }
    expect(yogasUndetermined(allDecided)).toBe(false)
    const adRow = row(await inspector(allDecided, null), /Yogas/)!
    expect(varyRuns(adRow.html)).toEqual({ words: 'Ubhayacarī · Rāja Me–Ju, Me–Sa, Ju–Sa · Dhana Unverified Mo–Me, Mo–Sa, Ma–Me, Ma–Sa · Khala parivartana Su–Ju', marked: [] })
    expect(adRow.open).toBe('<dd data-flags="yogas" title="The birth time is unknown: these yogas are present at every birth time of the day, and no other is.">')
    expect(adRow.html).not.toContain('not counted')
    expect(adRow.html).not.toMatch(/dotted/)
    // no yoga present at the working moment: `undetermined` where some item's presence varies, the plain `—` where the
    // engine decides every item over the day (W8: an empty list that holds at every birth time is never marked)
    const none = { ...ut16, yogas: { ...ut16.yogas!, yogas: items.map((y) => ({ ...y, present: false })) } }
    expect(row(await inspector(none, null), /Yogas/)?.words).toBe('undetermined · the birth time is unknown')
    const decided = { ...ut16, yogas: { ...ut16.yogas!, yogas: items.map((y) => ({ ...y, present: false, applicable: true as const, presenceVaries: undefined, participantsVary: undefined })) } }
    const dRow = row(await inspector(decided, null), /Yogas/)!
    expect([dRow.open, dRow.words]).toEqual(['<dd>', '— none'])

    // The Birth block's Moon: the day's range, plain, as the Moon hero's `over the birth day` line
    const moon = row(html, /Moon/)!
    expect(moon.open).toBe('<dd data-unknown="moon-arc">')
    // (the words as seen: the drawn arrow's spoken `to` is visually hidden)
    expect(varyRuns(moon.html)).toEqual({ words: 'Aq 17°16′ Pi 2°29′ over the birth day', marked: [] })
    expect(moon.words).toBe('Aq 17°16′ to Pi 2°29′ over the birth day')
    const moHero = /<div class="pos-sub" data-unknown="arc">(.*?)<\/div>/s.exec(await inspector(ut16, { kind: 'graha', code: 'Mo' }))![1]!
    expect(varyRuns(moHero)).toEqual({ words: 'over the birth day Aq 17°16′ Pi 2°29′', marked: [] })
  })

  /**
   * W8 / W14 (w2r #23): the Bhāva focus of an unknown-time chart marks each fact by the engine's key of what it states.
   * It marked nothing, though its sign, lord, occupants, cusps, dṛṣṭis and Sarvāṣṭaka all follow the Lagna. The house's
   * sign (hero, Bhāva chip, the note), the lord and the dṛṣṭis on the sign by `lagna`; the cusp, the Span, the lord's
   * bhāva, the occupants and the calita (and their chips) by `houses`; the Sarvāṣṭaka count by `ashtakavarga`. The lord's
   * sign, degrees and combust flag follow the Lagna too (residue item 3, W14: another hour gives another lord, standing
   * elsewhere; this asked for the lord's own keys, so Jupiter's `Le` read as holding all day for the 10th, whose lord is
   * Jupiter only while the Lagna is Ge), one mark under `Le 9°12′` as under the Birth block's Lagna lord. The partial
   * grades are one mark and `(listed, not drawn)` keeps its ink (residue item 5: the row was dotted whole, the note
   * included). Nothing else: the house's number and name, the bhāva system, the word `in` and the Sarvāṣṭaka mean keep
   * their ink. Chennai 16 March 1980 (the e2e's day): the Lagna Ge at noon, so the 10th is Pi, its lord Ju in Le.
   */
  it('W14: the Bhāva focus marks each fact by its own key: the sign by the Lagna, the cusps and occupants by the houses, the Sarvāṣṭaka by its own (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    expect(['lagna', 'houses', 'ashtakavarga'].map((k) => factVaries(ut16, k))).toEqual([true, true, true])
    expect([ut16.lagna.sign, factVaries(ut16, 'bodies.Ju.sign'), ut16.bodies.Ju.sign]).toEqual([2, false, 4])
    const vyOpen = `<span class="vy" title="${VARIES_TITLE}">`
    const und = `<span class="vy" title="${UNDETERMINED_VALUE_TITLE}">undetermined</span>`
    const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    /** The Related chips' words and their marked runs, one per chip. */
    const chips = (html: string): { words: string; marked: string[] }[] => {
      const rel = html.slice(html.indexOf('<div class="related">'), html.indexOf('<p class="rel-note vy-line">'))
      return [...rel.matchAll(/<span class="rchip vy-line">(.*?)(?=<span class="rchip vy-line">|<\/div>$)/gs)].map((m) => varyRuns(m[1]!))
    }
    for (let h = 1; h <= 12; h++) {
      const f = houseFacts(ut16, h)
      const html = await inspector(ut16, { kind: 'house', h, chartId: 'ov-D1', lagnaSign: ut16.lagna.sign + 1 })
      const at = `house ${h}`
      // the hero: the sign's abbreviation, its name and its gloss each dotted and titled (each a flex item), said once
      const pos = /<div class="pos">(.*?)<\/div>/s.exec(html)![1]!
      expect(pos.split(vyOpen).length - 1, at).toBe(3)
      // W18: the three marks are the line's own children (siblings), so the gloss's Devanagari sets one rule depth for
      // the line: `Ge` 3 px beside `Mithuna मिथुन` at 0.42em was two heights on one line
      expect([heroPos(html)!.sign.startsWith(`${vyOpen}<span class="sg">`), heroPos(html)!.rest.startsWith(vyOpen)], at).toEqual([true, true])
      expect(pos.split(VARIES_SR).length - 1, at).toBe(1)
      expect(varyRuns(pos).marked.join(' '), at).toBe(varyRuns(pos).words)
      // the subline: the cusp (the madhya, the Lagna's own degree in bhāva 1) `undetermined` (R-K, R-U: the engine gives
      // the Lagna no day range), `madhya` and the system plain
      const subHtml = /<div class="pos-sub">(.*?)<\/div>/s.exec(html)![1]!
      const sub = varyRuns(subHtml)
      expect(sub.words, at).toMatch(/^(madhya|sandhi) undetermined · \S/)
      expect(sub.marked, at).toEqual(['undetermined'])
      expect(subHtml, at).toContain(und)
      // the Lord: its name and its position (the day's range of the lord, one mark) and combust flag by the Lagna, its
      // bhāva by the houses; `in` plain; never the working moment's degree (R-K)
      const lord = varyRuns(row(html, /Lord/)!.html)
      const lordHouse = String(ut16.houses.houseOf[f.lord])
      const lordPos = new RegExp(`^${f.lord} in ${lordHouse} ([A-Z][a-z] \\d+°\\d\\d′(?: |–)[A-Z][a-z] \\d+°\\d\\d′(?: · station at \\d\\d:\\d\\d)?)( · combust)?$`).exec(lord.words)
      expect(lordPos, `${at}: ${lord.words}`).not.toBeNull()
      expect(lord.marked, at).toEqual([f.lord, lordHouse, lordPos![1], ...(lordPos![2] ? ['combust'] : [])])
      // whole rows: by the houses (Occupants, Calita) and by the Lagna (the full dṛṣṭis); the Sarvāṣṭaka count alone; the
      // Span `undetermined`, as the cusp
      for (const [dt, key] of [[/Occupants/, 'houses'], [/Full dṛṣṭi/, 'lagna'], [/Calita/, 'houses']] as const)
        expect([String(dt), key, row(html, dt)!.open], at).toEqual([String(dt), key, factVaries(ut16, key) ? `<dd class="vy" title="${VARIES_TITLE}">` : '<dd>'])
      expect([row(html, /Span/)!.open, row(html, /Span/)!.html], at).toEqual(['<dd>', und])
      // the partial grades one mark (the list grammar's units, separators with them), the note plain; `—` marked alone
      const pr = row(html, /Partial/)!
      expect(pr.open, at).toBe('<dd>')
      const grades = f.partial.map((pa) => `${pa.from} ${gradeText(pa.grade)}`).join(' · ')
      expect(varyRuns(pr.html), at).toEqual(f.partial.length ? { words: `${grades} (listed, not drawn)`, marked: [grades] } : { words: '—', marked: ['—'] })
      expect(varyRuns(row(html, /Sarvāṣṭaka/)!.html), at).toEqual({ words: `${ut16.ashtakavarga.sav[f.sign]} points mean 28.0`, marked: [`${ut16.ashtakavarga.sav[f.sign]} points`] })
      // the chips (each part a flex item, so their words run together here): the Bhāva chip's sign alone, the lord and
      // its bhāva, each occupant
      const cs = chips(html)
      expect(cs.map((c) => c.marked), at).toEqual([[AB[f.sign]], [f.lord, String(ut16.houses.houseOf[f.lord])], ...f.occupants.map((p) => [p])])
      expect(cs[0]!.words, at).toBe(`Bhāva${h}${AB[f.sign]}`)
      // the note: where no full dṛṣṭi falls, the Graha focus's sentence (W17, one wording: it read `No graha casts a full
      // dṛṣṭi on Ge; partial aspects are listed, not drawn.`), marked where one may fall at another hour (the house's sign
      // is open with the Lagna) and its sign by the Lagna; beside a full list, no clause after the sync sentence (the
      // Partial row already says `(listed, not drawn)`), and never the English `aspects`
      const note = varyRuns(html.slice(html.indexOf('<p class="rel-note vy-line">'), html.indexOf('</p>', html.indexOf('<p class="rel-note vy-line">'))))
      expect(note.marked, at).toEqual(f.full.length ? [] : ['No full dṛṣṭi falls', AB[f.sign]])
      expect(note.words, at).toMatch(f.full.length ? /own Lagna\.$/ : new RegExp(`own Lagna\\. No full dṛṣṭi falls on ${AB[f.sign]}\\.$`))
      expect(note.words, at).not.toMatch(/aspects|listed|graha casts/)
      // and nothing else: the number and the name keep their ink
      expect(/<div class="hnum"[^>]*>(.*?)<\/div>/s.exec(html)![1], at).not.toContain('vy')
      expect(/<div class="nm">(.*?)<\/div>/s.exec(html)![1], at).not.toContain('vy')
    }
    // the 10th (Pi): Jupiter its lord while the Lagna is Ge, in Le all day, yet its day's range (retrograde, `Le 9°12′ →
    // Le 9°05′`, never its noon degree) is marked with the lord (another Lagna, another lord: the 10th from Ta is Aq,
    // Saturn's), the word `in` plain
    const ten = varyRuns(row(await inspector(ut16, { kind: 'house', h: 10, chartId: 'ov-D1', lagnaSign: ut16.lagna.sign + 1 }), /Lord/)!.html)
    expect(ten.words).toBe('Ju in 3 Le 9°12′ Le 9°05′')
    expect(ten.marked).toEqual(['Ju', '3', ten.words.split(' ').slice(3).join(' ')])
    // a known time: nothing marked
    const known = await inspector(chennai, { kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign: chennai.lagna.sign + 1 })
    expect(known).not.toMatch(/\bvy\b(?!-)|varies with birth time/)
  })

  /**
   * W17: one wording for the partial-aspect note on both focuses (w2r #43, shots 85 and 213): the Graha focus read
   * `Partial: Ve ¼ — listed, not drawn.` and the Bhāva focus `Partial Ju ¾ · Sa ¾ not drawn`. Both now read `Partial:
   * Ju ¾ · Sa ¾ (listed, not drawn)`, in a sentence on the Graha focus and under the `Partial` key on the Bhāva focus;
   * the parenthesis is glued to the last grade (a no-break space, one unbroken unit), so it never opens a line.
   */
  it('W17: the partial-aspect note reads the same on the Graha and the Bhāva focus', async () => {
    const g = PLANET_IDS.find((p) => grahaRelated(chennai, p).partialBy.length > 1)!
    expect(g).toBeDefined()
    const gGrades = grahaRelated(chennai, g).partialBy.map((pa) => `${pa.from} ${gradeText(pa.grade)}`)
    const gHtml = await inspector(chennai, { kind: 'graha', code: g })
    const note = gHtml.slice(gHtml.indexOf('<p class="rel-note vy-line">'), gHtml.indexOf('</p>', gHtml.indexOf('<p class="rel-note vy-line">')))
    expect(varyRuns(note).words).toContain(`Partial: ${gGrades.join(' · ')} (listed, not drawn).`)
    // the parenthesis and its period one unbroken unit glued to the last grade by a no-break space, so it never opens a
    // line; outside the grades' units (residue item 5, W14: a varying list's mark stops before the words that never vary;
    // it was inside the last grade's unit, so the mark would have run under it)
    expect(note).toMatch(/<span class="nw"><b><span>[^<]+<\/span> [¼½¾]<\/b><\/span><\/span>\u00a0<span class="nw">\(listed, not drawn\)\.<\/span>$/)
    expect(note).not.toMatch(/—|listed, not\u00a0drawn|\bnot drawn\b(?! *\))/)
    // `Partial:` holds its first grade by a no-break space, so the label never ends a line alone (QA shot 203: line 1
    // ended `Full dṛṣṭi from Mo, Me, Ke. Partial:`)
    expect(note).toMatch(/Partial:(?:<!-- -->)?\u00a0<span><span class="nw">/)
    const h = Array.from({ length: 12 }, (_, i) => i + 1).find((x) => houseFacts(chennai, x).partial.length > 1)!
    expect(h).toBeDefined()
    const hGrades = houseFacts(chennai, h).partial.map((pa) => `${pa.from} ${gradeText(pa.grade)}`)
    const hHtml = await inspector(chennai, { kind: 'house', h, chartId: 'ov-D1', lagnaSign: chennai.lagna.sign + 1 })
    const pr = row(hHtml, /Partial/)!
    expect(varyRuns(pr.html).words).toBe(`${hGrades.join(' · ')} (listed, not drawn)`)
    // the note an unbroken aside after the grades (`Aside nw`), one no-break word space from them
    expect(pr.html).toMatch(/<span class="t3 nw">\u00a0\(listed, not drawn\)<\/span>$/)
  })

  /**
   * Residue item 2 (W8, W14): the Graha focus's Related chips and note mark each part by the key of the row it repeats,
   * never the chip whole or a label: the Bhāva and Owns numbers by `houses`, an Aspects number by the Lagna or the
   * graha's sign, an aspected sign and the Dispositor by `bodies.<P>.sign`, the Star lord by `bodies.<P>.nakshatra`, the
   * MD's years by `dashas.vimshottari`; the note's full and partial clauses where they can read otherwise over the day
   * (planetFacts `aspectsOnVary`). They marked nothing but the MD chip (whole), though the rows above dotted the same
   * facts. Chennai 16 March 1980, time unknown (only the Moon's sign open: Aq, Pi from 20:04): the Moon's every part but
   * its owned Cn; Jupiter's Aspects numbers and Owns numbers but not its signs, Star lord (Ke) or Dispositor (Su), and
   * the `Mo` of its `Full dṛṣṭi from Mo, Me, Ke` (the Moon's 7th from Aq; from Pi it casts nothing on Le; Me and Ke cast
   * the 7th from Aq all day) but not its `Ve ½`; the Moon's `Ju`, `Sa` and `Ra` of `Ma, Ju, Sa, Ra` (Mars's 7th on Aq is
   * its 8th on Pi, full both; Jupiter's and Saturn's fall to ¾ on Pi, Rāhu's to none) and one marked aside for the partial
   * clause Pi brings; the Sun's note plain (the Moon casts nothing on Pi from Aq or Pi); Venus's `Mo ¼` (the 3rd from Aq;
   * none from Pi, the 2nd) but not its other grades or its full dṛṣṭi (W14: each graha on its own, never the list
   * whole). Worked by hand from the engine's dṛṣṭi records (BPHS 26.2–5) at 00:00, 12:00 and 23:59.
   */
  it('residue item 2: the Graha focus’s Related chips and note mark each part by its own key (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const S = (p: PlanetId): number => ut16.bodies[p].sign
    expect([ut16.lagna.sign, S('Su'), S('Mo'), S('Ju'), S('Ve')]).toEqual([2, 11, 10, 4, 0])
    expect(PLANET_IDS.filter((p) => factVaries(ut16, `bodies.${p}.sign`))).toEqual(['Mo'])
    expect([factVaries(ut16, 'bodies.Mo.nakshatra'), factVaries(ut16, 'bodies.Ju.nakshatra'), factVaries(ut16, 'dashas.vimshottari')]).toEqual([true, false, true])
    // the note's grahas, each on its own (planetFacts `aspectsOnVary`, W14), from the engine's records: Jupiter's Le
    // loses the Moon's 7th from Aq (Me and Ke cast theirs all day); the Moon's own sign keeps Mars's full dṛṣṭi (the 7th
    // on Aq, the 8th on Pi) and takes Jupiter's and Saturn's to ¾ and Rāhu's away, so a partial clause may come
    const none = { full: [], partial: [], fullMayCome: false, partialMayCome: false }
    expect(aspectsOnVary(ut16, S('Ju'), 'Ju', false)).toEqual({ ...none, full: ['Mo'] })
    expect(aspectsOnVary(ut16, S('Su'), 'Su', false)).toEqual(none)
    expect(aspectsOnVary(ut16, S('Ve'), 'Ve', false)).toEqual({ ...none, partial: ['Mo'] })
    expect(aspectsOnVary(ut16, S('Mo'), 'Mo', true)).toEqual({ ...none, full: ['Ju', 'Sa', 'Ra'], partialMayCome: true })
    expect(aspectsOnVary(chennai, chennai.bodies.Ju.sign, 'Ju', false)).toEqual(none)
    // without an arc for the open graha (the renderer mock) whatever it decides may read otherwise: it casts nothing on
    // the Sun's Pi at the working moment, so either clause may gain it
    const noArc = { ...ut16, unknownTime: { ...ut16.unknownTime!, arcs: { ...ut16.unknownTime!.arcs, Mo: undefined } } } as unknown as ChartResult
    expect(aspectsOnVary(noArc, S('Su'), 'Su', false)).toEqual({ ...none, fullMayCome: true, partialMayCome: true })
    // the Moon's full dṛṣṭi on Jupiter's Le may go, and a partial one may come in its place (it is full already)
    expect(aspectsOnVary(noArc, S('Ju'), 'Ju', false)).toEqual({ ...none, full: ['Mo'], partialMayCome: true })
    const chips = (html: string): { words: string; marked: string[] }[] => {
      const rel = html.slice(html.indexOf('<div class="related">'), html.indexOf('</div>', html.indexOf('<div class="related">')) + 6)
      return [...rel.matchAll(/<span class="rchip vy-line">(.*?)(?=<span class="rchip vy-line">|<\/div>$)/gs)].map((m) => varyRuns(m[1]!))
    }
    const note = (html: string): { words: string; marked: string[] } => varyRuns(html.slice(html.indexOf('<p class="rel-note vy-line">'), html.indexOf('</p>', html.indexOf('<p class="rel-note vy-line">'))))
    const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const mdYears = (html: string): string => /MD(\d{4}–\d{4})/.exec(chips(html).map((c) => c.words).join(' '))![1]!
    // the Moon: its bhāva 9, the Le it aspects (the 3rd from Ge), Star lord Ju, Dispositor Sa, its MD years, each marked;
    // its owned Cn (the 2nd) marked by its number alone
    const mo = await inspector(ut16, { kind: 'graha', code: 'Mo' })
    const moYears = mdYears(mo)
    expect(chips(mo)).toEqual([
      { words: 'Bhāva9', marked: ['9'] },
      // the number and the sign: two marks, side by side as flex items, so their words run together here
      { words: 'Aspects3Le', marked: ['3Le'] },
      { words: 'Star lordJu', marked: ['Ju'] },
      { words: 'DispositorSa', marked: ['Sa'] },
      { words: 'Owns2Cn', marked: ['2'] },
      { words: `MD${moYears}`, marked: [moYears] },
    ])
    expect(mo.slice(mo.indexOf('Aspects'), mo.indexOf('Star lord')).split(`<span class="vy" title="${VARIES_TITLE}">`).length - 1).toBe(2)
    // each graha on its own: Mars's full dṛṣṭi holds all day; one marked aside says a partial clause may come
    expect(note(mo)).toEqual({ words: 'Full dṛṣṭi from Ma, Ju, Sa, Ra. Partial dṛṣṭi at other birth times.', marked: ['Ju', 'Sa', 'Ra', 'Partial dṛṣṭi at other birth times'] })
    expect(mo).toContain(`<span class="vy" title="${ASPECT_MAY_TITLE}" data-aspect-may="">Partial <span lang="sa-Latn">dṛṣṭi</span> at other birth times</span>.</p>`)
    // Jupiter: in Le all day, nakṣatra Maghā all day
    const ju = await inspector(ut16, { kind: 'graha', code: 'Ju' })
    const juYears = mdYears(ju)
    expect(chips(ju)).toEqual([
      { words: 'Bhāva3', marked: ['3'] },
      ...[8, 10, 0].map((sg) => ({ words: `Aspects${houseFrom(sg, 2)}${AB[sg]}`, marked: [String(houseFrom(sg, 2))] })),
      { words: 'Star lordKe', marked: [] },
      { words: 'DispositorSu', marked: [] },
      { words: 'Owns7Sg', marked: ['7'] },
      { words: 'Owns10Pi', marked: ['10'] },
      { words: `MD${juYears}`, marked: [juYears] },
    ])
    expect(note(ju)).toEqual({ words: 'Full dṛṣṭi from Mo, Me, Ke. Partial: Ve ½ (listed, not drawn).', marked: ['Mo'] })
    // the Sun's note holds all day; Venus's partial grades vary, its full dṛṣṭi does not
    expect(note(await inspector(ut16, { kind: 'graha', code: 'Su' }))).toEqual({ words: 'Full dṛṣṭi from Ma. Partial: Ju ¾ · Sa ¾ (listed, not drawn).', marked: [] })
    expect(note(await inspector(ut16, { kind: 'graha', code: 'Ve' }))).toEqual({ words: 'Full dṛṣṭi from Ju. Partial: Mo ¼ · Ma ½ · Me ¼ · Sa ½ (listed, not drawn).', marked: ['Mo ¼'] })
    // every mark is the shared one: titled, said, never a chip whole
    expect(mo).not.toMatch(/class="rchip[^"]*\bvy\b(?!-)/)
    const rel = mo.slice(mo.indexOf('<div class="related">'), mo.indexOf('</p>', mo.indexOf('<p class="rel-note vy-line">')))
    expect(rel.split(`<span class="vy" title="${VARIES_TITLE}">`).length - 1).toBe(10)
    expect(rel.split(VARIES_SR).length - 1).toBe(10)
    // a known time: nothing marked
    for (const p of ['Mo', 'Ju'] as const) {
      const k = await inspector(chennai, { kind: 'graha', code: p })
      expect(k.slice(k.indexOf('<div class="related">'), k.indexOf('</p>', k.indexOf('<p class="rel-note vy-line">'))), p).not.toMatch(/\bvy\b(?!-)|varies with birth time/)
    }
  })

  /**
   * U3 residue (W14): the Graha focus note decides each graha of each clause on its own, against the engine itself at
   * every hour of the day (an oracle independent of the arcs the renderer reads: the chart computed at a known time at
   * 00:00 … 23:00 and 23:59, its dṛṣṭi records on the focus graha's sign at that hour). A graha of the working moment's
   * full list is marked where its grade is not 1 at some hour, one of its partial list where its grade differs at some
   * hour; a clause may gain a graha (`fullMayCome`, `partialMayCome`) where a graha it does not list at the working
   * moment casts that kind at some hour. Chennai 16 March 1980 (only the Moon's sign open: Aq, Pi from 20:04). The note
   * as rendered marks exactly those grahas, and one marked aside where a clause may gain one.
   */
  it('W14: the Graha focus note marks each graha of each clause on its own, as the engine reads it at every hour (Chennai 16 March 1980, time unknown)', async () => {
    const at = (hour: number, minute: number): ChartResult => computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour, minute, second: 0 } }, mergeCalcSettings({}))
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const hours = [...Array.from({ length: 24 }, (_, h) => at(h, 0)), at(23, 59)]
    const noon = hours[12]!
    const on = (c: ChartResult, p: PlanetId): Map<PlanetId, number> => new Map(c.dignity.grahaAspects.filter((a) => a.toSign === c.bodies[p].sign && a.from !== p && a.grade > 0).map((a) => [a.from, a.grade]))
    const isPartial = (g: number): boolean => g > 0 && g < 1
    let marked = 0
    for (const p of PLANET_IDS) {
      const g0 = on(noon, p)
      const days = hours.map((c) => on(c, p))
      const want = {
        full: [...g0].filter(([, g]) => g === 1).filter(([q]) => days.some((d) => d.get(q) !== 1)).map(([q]) => q),
        partial: [...g0].filter(([, g]) => isPartial(g)).filter(([q, g]) => days.some((d) => d.get(q) !== g)).map(([q]) => q),
        fullMayCome: days.some((d) => [...d].some(([q, g]) => g === 1 && g0.get(q) !== 1)),
        partialMayCome: days.some((d) => [...d].some(([q, g]) => isPartial(g) && !isPartial(g0.get(q) ?? 0))),
      }
      const order = (xs: PlanetId[]): PlanetId[] => PLANET_IDS.filter((q) => xs.includes(q))
      const got = aspectsOnVary(ut16, ut16.bodies[p].sign, p, factVaries(ut16, `bodies.${p}.sign`))
      expect({ ...got, full: order(got.full), partial: order(got.partial) }, p).toEqual({ ...want, full: order(want.full), partial: order(want.partial) })
      marked += want.full.length + want.partial.length
      // the note as drawn: each graha its own mark, the aside after it where a clause may gain one
      const html = await inspector(ut16, { kind: 'graha', code: p })
      const note = varyRuns(html.slice(html.indexOf('<p class="rel-note vy-line">'), html.indexOf('</p>', html.indexOf('<p class="rel-note vy-line">'))))
      const rel = grahaRelated(ut16, p)
      const aside = aspectsMayText(want, { full: rel.aspectedBy.length > 0, partial: rel.partialBy.length > 0 })
      const noFull = rel.aspectedBy.length === 0 && want.fullMayCome ? ['No full dṛṣṭi falls'] : []
      const partialMarks = rel.partialBy.filter((pa) => want.partial.includes(pa.from)).map((pa) => `${pa.from} ${gradeText(pa.grade)}`)
      expect(note.marked, p).toEqual([...noFull, ...rel.aspectedBy.filter((q) => want.full.includes(q)), ...partialMarks, ...(aside ? [aside] : [])])
      expect(note.words, p).toMatch(aside ? new RegExp(`${aside}\\.$`) : /\.$/)
    }
    // the day moves the Moon's own dṛṣṭis and those on the Moon's sign: 1 (Ju's Mo) + 3 (Mo's Ju, Sa, Ra) + Ma, Ra and Sa's
    // Mo (all in Le) + Ve's Mo ¼
    expect(marked).toBe(8)
  })

  it('W14: the aside words a clause the working moment does not hold and another hour may give (planetFacts `aspectsMayText`)', () => {
    const v = (full: boolean, partial: boolean): { fullMayCome: boolean; partialMayCome: boolean } => ({ fullMayCome: full, partialMayCome: partial })
    expect(aspectsMayText(v(false, false), { full: true, partial: true })).toBeNull()
    expect(aspectsMayText(v(false, true), { full: true, partial: false })).toBe('Partial dṛṣṭi at other birth times')
    expect(aspectsMayText(v(false, true), { full: true, partial: true })).toBe('Other partial dṛṣṭi at other birth times')
    expect(aspectsMayText(v(true, false), { full: true, partial: false })).toBe('Other full dṛṣṭi at other birth times')
    expect(aspectsMayText(v(true, true), { full: true, partial: false })).toBe('Other full and partial dṛṣṭi at other birth times')
    // a full dṛṣṭi that may come where none is listed: the note's `No full dṛṣṭi falls` is marked itself, no aside
    expect(aspectsMayText(v(true, false), { full: false, partial: true })).toBeNull()
    expect(aspectsMayText(v(true, true), { full: false, partial: false })).toBe('Partial dṛṣṭi at other birth times')
  })

  /**
   * U3 residue (W14): the Graha focus's Bhāva row marks `calita N`, whose number the cusps decide, and leaves the house
   * system's name in its own ink (`(Śrīpati)` was inside the mark, as if it varied; the Bhāva focus's hero writes
   * `madhya … · Śrīpati` plain).
   */
  it('W14: the Bhāva row marks `calita N` and never the house system’s name (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const withCalita = PLANET_IDS.filter((p) => bhavaOf(ut16, p).chalit !== null)
    expect(withCalita.length).toBeGreaterThan(0)
    expect(factVaries(ut16, 'houses')).toBe(true)
    for (const p of withCalita) {
      const r = varyRuns(row(await inspector(ut16, { kind: 'graha', code: p }), /Bhāva/)!.html)
      const c = bhavaOf(ut16, p).chalit
      expect(r.words, p).toMatch(new RegExp(`· calita ${c} \\(${chalitSystemLabel(ut16)}\\)$`))
      expect(r.marked.at(-1), p).toBe(`calita ${c}`)
      expect(r.marked.join(' | '), p).not.toContain(chalitSystemLabel(ut16))
    }
  })

  /**
   * U3 residue (W14): the birth pañcāṅga's Sunrise row marks the time (the birth's Vedic day's sunrise: a birth before
   * 06:19 reads the 15th's) and leaves the convention's name in its own ink (`Hindu geometric` is the setting, never the
   * birth time's).
   */
  it('W14: the birth pañcāṅga’s Sunrise row marks the time alone (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    expect(factVaries(ut16, 'panchanga.sun')).toBe(true)
    const r = row(await inspector(ut16, null), /Sunrise/)!
    expect(r.open).toBe('<dd>')
    const v = varyRuns(r.html)
    expect(v.words).toMatch(/^\d\d:\d\d Hindu geometric$/)
    expect(v.marked).toEqual([v.words.slice(0, 5)])
    // a known time: plain
    expect(row(await inspector(chennai, null), /Sunrise/)!.html).not.toMatch(/\bvy\b|varies with birth time/)
  })

  /**
   * U3 residue (W15): every Grahas-table cell with nothing to show is the one empty token, `—` with a visually hidden
   * "none" (the shared ui.tsx `None`, as the inspector draws it), never a bare dash a screen reader hears as "em dash" or
   * nothing: the Lagna's Dignity, Kāraka, Owns and Motion and the nodes' Dignity and Owns, on a known and an unknown
   * time. The table drew a local copy of it (`t3 none`, the `none` class styled nowhere); it now draws the shared one,
   * so the token is the shared markup (changed with the copy's removal, not to make a check pass).
   */
  it('W15: an empty Grahas-table cell is `—` with a spoken "none"', async () => {
    const TOKEN = '<span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>'
    for (const c of [chennai, ut]) {
      const html = await table(c)
      const body = html.slice(html.indexOf('<tbody'))
      const tokens = body.split(TOKEN).length - 1
      // every dash in the body is a token's
      expect(body.split('—').length - 1, c.input.name).toBe(tokens)
      const as = tableRow(html, 'As').tr
      for (const col of ['dig', 'karaka', 'owns', 'mot'] as const) {
        const td = as.split('<td').slice(1)[COLS.indexOf(col) - 1]!
        expect(td, `${c.input.name} As ${col}`).toContain(TOKEN)
      }
      for (const p of ['Ra', 'Ke'] as const) expect(tableRow(html, p).tr.split('<td').slice(1)[COLS.indexOf('owns') - 1], `${c.input.name} ${p} owns`).toContain(TOKEN)
      expect(tokens, c.input.name).toBeGreaterThanOrEqual(6)
    }
  })

  /**
   * Residue item 3 (W14): the Lagna lord and its position are marked one way on both surfaces (`LordIn`): the Birth
   * block dotted `Me in 9` and `Aq 14°23′` whole (the word `in` with them), the Bhāva focus's Lord row left `Aq` plain.
   * Both now: the lord, its sign and degrees (one mark) by the Lagna, its bhāva by the houses, `in` plain. Chennai 16
   * March 1980 at noon: the Lagna Ge, its lord Me in Aq, the 9th.
   */
  it('residue item 3: the Birth block’s Lagna lord and the Bhāva focus’s Lord row mark the same parts (Chennai 16 March 1980, time unknown)', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const birth = row(await inspector(ut16, null), /Lagna lord/)!
    const bhava = row(await inspector(ut16, { kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign: ut16.lagna.sign + 1 }), /Lord/)!
    // the lord's position is its range over the birth day (R-K: never its noon degree), one mark with the lord
    const arc = ut16.unknownTime!.arcs.Me!
    expect([Math.floor(arc.startLon / 30), Math.floor(arc.endLon / 30)]).toEqual([10, 10])
    for (const r of [birth, bhava]) {
      expect(r.open).toBe('<dd>')
      const v = varyRuns(r.html)
      expect(v.words).toMatch(/^Me in 9 Aq \d+°\d\d′ Aq \d+°\d\d′$/)
      expect(v.marked).toEqual(['Me', '9', v.words.split(' ').slice(3).join(' ')])
      expect(r.html).toContain('<span class="visually-hidden">to</span>')
    }
    // one form: the same markup on both surfaces
    expect(birth.html).toBe(bhava.html)
    // a known time: plain
    expect(row(await inspector(chennai, null), /Lagna lord/)!.html).not.toMatch(/\bvy\b|varies with birth time/)
  })

  /**
   * Residue item 4 (W15): the Bhāva focus's Calita row never opens with `—` and goes on in words (it read `— same as
   * rāśi` on every empty house). No calita and no rāśi occupant: the empty token alone. Rāśi occupants and no calita one:
   * each graha with the bhāva it moves to. Calita occupants: listed, then `same as rāśi` or `differs from rāśi`.
   */
  it('residue item 4: the Calita row says an empty house once and names where the occupants move', async () => {
    const calita = async (c: ChartResult, h: number): Promise<{ words: string; html: string }> => {
      const r = row(await inspector(c, { kind: 'house', h, chartId: 'ov-D1', lagnaSign: c.lagna.sign + 1 }), /Calita/)!
      return { words: varyRuns(r.html).words, html: r.html }
    }
    let empty = 0
    for (let h = 1; h <= 12; h++) {
      const f = houseFacts(chennai, h)
      const r = await calita(chennai, h)
      expect(r.words, `house ${h}`).not.toMatch(/^— ./)
      if (!f.chalit.length && !f.occupants.length) {
        empty += 1
        // the shared token (ui.tsx `None`, W15) in the inspector's `.none` box (Inspector `Empty`), never a local copy
        expect(r.html, `house ${h}`).toBe('<span class="none"><span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span></span>')
      } else if (f.chalit.length) expect(r.words, `house ${h}`).toBe(`${f.chalit.join(', ')} ${f.chalit.join() === f.occupants.join() ? 'same as' : 'differs from'} rāśi`)
    }
    expect(empty).toBeGreaterThan(0)
    // a house whose one rāśi occupant falls in the next bhāva under the calita, and no other graha in its calita
    const h = Array.from({ length: 12 }, (_, i) => i + 1).find((x) => houseFacts(chennai, x).occupants.length === 1 && houseFacts(chennai, x).chalit.join() === houseFacts(chennai, x).occupants.join())!
    expect(h).toBeDefined()
    const p = houseFacts(chennai, h).occupants[0]!
    const to = (h % 12) + 1
    const moved = chalitAt(chennai, p, to)
    expect(houseFacts(moved, h).chalit).toEqual([])
    expect((await calita(moved, h)).words).toBe(`${p} moves to ${to}`)
  })

  it('W8: the From Sun, Bhāva, Avasthā, Motion and Latitude rows grey each part by its own key (Chennai 16 and 3 March 1980, time unknown)', async () => {
    const at = (day: number): ChartResult =>
      computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const ut16 = at(16)
    const ut3 = at(3)
    const f = angleFmt(D)
    const rowOf = async (c: ChartResult, code: PointId, dt: RegExp): Promise<{ open: string; words: string; marked: string[] }> => {
      const r = row(await inspector(c, { kind: 'graha', code }), dt)
      expect(r, `${code} ${dt.source}`).not.toBeNull()
      return { open: r!.open, ...varyRuns(r!.html) }
    }
    const withKeys = (c: ChartResult, keys: string[]): ChartResult => ({ ...c, indeterminate: [...(c.indeterminate ?? []), ...keys] })
    const dist = (c: ChartResult, p: PointId): string => angleText(c.dignity.combustion[p as Exclude<PointId, 'As'>]!.distanceDeg, f)

    // From Sun (U3 §3.1 "One distance from the Sun"). The distance is the day's range of |e| (IR-SKY §3.9, the kit's
    // `angleRange` and `absRange` on the SU2 series), the same at every birth time and so plain, never the working
    // moment's figure; the verdict and orb by their own keys. The engine's keys on 16 March: the Moon's combust flag
    // open, no orb key (no Mercury or Venus station)
    const sunRange = (c: ChartResult, p: (typeof DIALLED)[number]): string => {
      const w = c.unknownTime!.window
      const el = elongPatches(transitSeries({ input: c.input, settings: c.settings, bodies: [...DIALLED], startJdUt: w.start, endJdUt: w.end, elongation: true }), p)!
      const r = absRange(angleRange(el.patches, el.maxErrorDeg, w.start, w.end)!)
      return `${angleText(r.lo, f, { unit: 'dm' })}–${angleText(r.hi, f, { unit: 'dm' })}`
    }
    const sunRow = async (c: ChartResult, code: PointId): Promise<{ open: string; words: string; marked: string[] }> => {
      const r = row(await inspector(c, { kind: 'graha', code }, D, true), /From Sun/)
      expect(r, `${code} From Sun`).not.toBeNull()
      return { open: r!.open, ...varyRuns(r!.html) }
    }
    expect(factVaries(ut16, 'dignity.combustion.Mo')).toBe(true)
    expect(['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].filter((p) => factVaries(ut16, orbVaryKey(p as PointId)))).toEqual([])
    expect([ut16.dignity.combustion.Mo.combust, ut16.dignity.combustion.Mo.orbDeg]).toEqual([true, 12])
    expect(await sunRow(ut16, 'Mo')).toEqual({ open: '<dd>', words: `${sunRange(ut16, 'Mo')} · combust · orb 12°`, marked: ['combust'] })
    expect([factVaries(ut16, 'dignity.combustion.Ju'), ut16.dignity.combustion.Ju.combust, ut16.dignity.combustion.Ju.orbDeg]).toEqual([false, false, 11])
    expect(await sunRow(ut16, 'Ju')).toEqual({ open: '<dd>', words: `${sunRange(ut16, 'Ju')} · clear of 11° orb`, marked: [] })
    // a copy whose engine lists Jupiter's combust flag and orb greys `clear of` and `11°`, never the word `orb`
    expect((await sunRow(withKeys(ut16, ['dignity.combustion.Ju', orbVaryKey('Ju')]), 'Ju')).marked).toEqual(['clear of', '11°'])
    // and the Moon's orb by its own key: listed, its `12°` greyed (the word `orb` keeps its ink)
    expect((await sunRow(withKeys(ut16, [orbVaryKey('Mo')]), 'Mo')).marked).toEqual(['combust', '12°'])
    // 3 March: Mercury combust all day, its keys certain: nothing marked
    expect([ut3.dignity.combustion.Me.combust, factVaries(ut3, 'dignity.combustion.Me'), factVaries(ut3, orbVaryKey('Me'))]).toEqual([true, false, false])
    expect(await sunRow(ut3, 'Me')).toEqual({ open: '<dd>', words: `${sunRange(ut3, 'Me')} · combust · orb 12°`, marked: [] })
    // before the series lands (no tab has asked it): `computing`, never the moment's figure
    expect(await rowOf(ut16, 'Ju', /From Sun/)).toEqual({ open: '<dd>', words: 'computing · clear of 11° orb', marked: [] })
    // a node: the series dials none, `undetermined` (R-U); never combust, its record constant (no key)
    expect(await sunRow(ut16, 'Ra')).toEqual({ open: '<dd>', words: 'undetermined · never combust', marked: ['undetermined'] })
    // a known time: the distance itself
    expect(await rowOf(chennai, 'Ju', /From Sun/)).toEqual({ open: '<dd>', words: expect.stringMatching(new RegExp(`^${dist(chennai, 'Ju')} `)), marked: [] })

    // Bhāva: the Sun's bhāva by `houses` (open), its sign and lord by `bodies.Su.sign` (certain), as the table's cells
    expect([factVaries(ut16, 'houses'), factVaries(ut16, 'bodies.Su.sign'), ut16.bodies.Su.sign]).toEqual([true, false, 11])
    const suBh = await rowOf(ut16, 'Su', /Bhāva/)
    expect(suBh.open).toBe('<dd>')
    expect(suBh.marked).toEqual(bhavaOf(ut16, 'Su').chalit === null ? [String(ut16.houses.houseOf.Su)] : [String(ut16.houses.houseOf.Su), expect.stringMatching(/^calita /)])
    expect(suBh.words.startsWith(`${ut16.houses.houseOf.Su} Mīna · lord Ju`)).toBe(true)
    // the table agrees: its Rāśi cell plain, its Bhāva cell greyed
    expect(tableRow(await table(ut16), 'Su').td.rasi).not.toMatch(/\bvy\b/)
    expect(tableRow(await table(ut16), 'Su').td.bhava).toMatch(/\bvy\b/)
    // the Moon changes sign on 16 March: its sign and lord greyed with its bhāva
    expect(factVaries(ut16, 'bodies.Mo.sign')).toBe(true)
    expect((await rowOf(ut16, 'Mo', /Bhāva/)).marked.slice(0, 3)).toEqual([String(ut16.houses.houseOf.Mo), SIGN_NAMES[ut16.bodies.Mo.sign]!.iast, expect.stringMatching(/^lord /)])
    // the Lagna: its bhāva is 1 at every birth time, plain; its sign and lord follow the Lagna (`lagna`), greyed (the
    // row stated them plain)
    const asBh = await rowOf(ut16, 'As', /Bhāva/)
    expect(asBh.words.startsWith('1 ')).toBe(true)
    expect(asBh.marked).toEqual([SIGN_NAMES[pointPos(ut16, 'As').sign]!.iast, expect.stringMatching(/^lord /)])

    // Avasthā: each state by its own graha's key of its scheme (planetFacts `avasthaVaryKey`, unknown-time UT-7.2
    // `avasthas.<scheme>.<P>`), the Tārā by `tara.Su`. It read the Jāgradādi and Dīptādi records while the engine raised
    // them for every graha at once; the engine now keys both schemes per graha and raises a record exactly when one of
    // its grahas' keys is listed, so the record says nothing of the Sun's own state
    expect([avasthaVaryKey('Su', 'baladi'), avasthaVaryKey('Su', 'jagradadi'), avasthaVaryKey('Su', 'deeptadi')]).toEqual(['avasthas.baladi.Su', 'avasthas.jagradadi.Su', 'avasthas.deeptadi.Su'])
    const keysOf = (c: ChartResult, prefix: string): string[] => (c.indeterminate ?? []).filter((k) => k.startsWith(prefix))
    for (const kind of ['jagradadi', 'deeptadi'] as const) expect(factVaries(ut16, `avasthas.${kind}`), kind).toBe(keysOf(ut16, `avasthas.${kind}.`).length > 0)
    // the engine's keys on 16 March (`bphs45`): the Sun's Bālādi certain (Mṛta), no Jāgradādi key for any graha, the
    // Sun's and the Moon's Dīptādi open, the Sun's Tārā open
    expect(ut16.avasthas.deeptadi?.scheme).toBe('bphs45')
    expect([factVaries(ut16, 'avasthas.baladi.Su'), factVaries(ut16, 'tara.Su'), ut16.avasthas.baladi.Su, ut16.tara.Su?.name]).toEqual([false, true, 'MRITA', 'Janma'])
    expect(keysOf(ut16, 'avasthas.jagradadi')).toEqual([])
    expect(keysOf(ut16, 'avasthas.deeptadi.').sort()).toEqual(['avasthas.deeptadi.Mo', 'avasthas.deeptadi.Su'])
    // and the Sun's key is true: Dīna (its lord Jupiter a natural friend, 6th from Pi: compound neutral) until the waning
    // Moon joins it in Pi late that evening, then Vikala (with a malefic), each at a known time of that day
    const suDeeptadiAt = (hour: number): string | undefined => {
      const c = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour, minute: 0, second: 0 } }, mergeCalcSettings({}))
      return `${c.avasthas.deeptadi?.byPlanet.Su?.iast} Mo ${SIGN_NAMES[c.bodies.Mo.sign]!.iast}`
    }
    expect([suDeeptadiAt(12), suDeeptadiAt(23)]).toEqual(['Dīna Mo Kumbha', 'Vikala Mo Mīna'])
    const suAv = await rowOf(ut16, 'Su', /Avasthā/)
    expect(suAv.open).toBe('<dd>')
    const states = avasthaFacts(ut16, 'Su', D.avastha.kind)
    const word = (s: readonly AvasthaFact[], kind: AvasthaFact['kind']): string => avasthaWord(s.find((a) => a.kind === kind)!, labelModeOf(D)).text
    expect(states.map((a) => a.kind)).toEqual(['baladi', 'jagradadi', 'deeptadi'])
    // only the Sun's Dīptādi and Tārā greyed; its Bālādi Mṛta and Jāgradādi Svapna keep their ink, stated in the row
    expect(suAv.marked).toEqual([word(states, 'deeptadi'), 'Tārā Janma'])
    expect(word(states, 'deeptadi')).toBe('Dīna')
    expect(suAv.marked).toEqual([...states.filter((a) => factVaries(ut16, avasthaVaryKey('Su', a.kind))).map((a) => avasthaWord(a, labelModeOf(D)).text), 'Tārā Janma'])
    for (const k of ['baladi', 'jagradadi'] as const) expect(suAv.words, k).toContain(word(states, k))
    expect([word(states, 'baladi'), word(states, 'jagradadi')]).toEqual([baladiLabel('MRITA', 'iast'), jagradadiLabel('SWAPNA', 'iast')])
    // the Moon's own Tārā is Janma at every hour (never keyed); its Bālādi (it changes degree band) and its Dīptādi
    // (`avasthas.deeptadi.Mo`) open by its own keys
    const moStates = avasthaFacts(ut16, 'Mo', D.avastha.kind)
    const moAv = await rowOf(ut16, 'Mo', /Avasthā/)
    expect(moAv.marked).toContain(baladiLabel(ut16.avasthas.baladi.Mo, 'iast'))
    expect(moAv.marked).toContain(word(moStates, 'deeptadi'))
    expect(moAv.marked).not.toContain('Tārā Janma')
    // another graha's key never greys the Sun's state, its own always does (the keys both ways): a copy whose engine
    // lists the Moon's Jāgradādi key with its record, and not the Sun's Dīptādi key, greys the Sun's Tārā alone; a copy
    // listing the Sun's Jāgradādi key greys its Svapna too
    const moOnly = { ...ut16, indeterminate: [...(ut16.indeterminate ?? []).filter((k) => k !== 'avasthas.deeptadi.Su'), 'avasthas.jagradadi', 'avasthas.jagradadi.Mo'] }
    expect((await rowOf(moOnly, 'Su', /Avasthā/)).marked).toEqual(['Tārā Janma'])
    expect((await rowOf(moOnly, 'Mo', /Avasthā/)).marked).toContain(word(moStates, 'jagradadi'))
    const suJag = withKeys(ut16, ['avasthas.jagradadi', 'avasthas.jagradadi.Su'])
    expect((await rowOf(suJag, 'Su', /Avasthā/)).marked).toEqual([word(states, 'jagradadi'), word(states, 'deeptadi'), 'Tārā Janma'])

    // Motion: the speed `undetermined` (continuous, no day range from the engine: R-U), `retrograde` by
    // `bodies.Ju.motion` (certain: Jupiter is retrograde all day)
    expect([ut16.bodies.Ju.retrograde, factVaries(ut16, 'bodies.Ju.motion')]).toEqual([true, false])
    expect(await rowOf(ut16, 'Ju', /Motion/)).toEqual({ open: '<dd>', words: 'undetermined · retrograde', marked: ['undetermined'] })
    expect((await rowOf(withKeys(ut16, ['bodies.Ju.motion']), 'Ju', /Motion/)).marked).toEqual(['undetermined', 'retrograde'])
    // a known time: the speed and `per day`
    expect((await rowOf(chennai, 'Ju', /Motion/)).words).toMatch(new RegExp(`^${motionText(chennai.bodies.Ju.speedLon, f).replace(/[+]/g, '\\+')} per day`))

    // Latitude (residue item 1, W14; updated, S17-A5, U3 Unknown time): the engine's latitude range (unknown-time §8
    // `latLo`, `latHi`) at the display's angle rule, never the working moment's figure: where the two ends read
    // differently, `lo to hi` in the Varies mark and the side plain where both ends share it; where they read alike, the
    // one value, plain. A node's is the literal 0 at every instant: `a node: on the ecliptic` in every state. The Sun's,
    // −0.1872″ … −0.0518″ on this day (the spec's vector), reads `0°00′00″ on the ecliptic` all day at the second, plain
    // (it was dotted: the arcs had no latitude); at two decimals its two ends read `−0°00′00.18″` and `−0°00′00.05″`:
    // that range dotted, `south of ecliptic` plain. The Moon's and Jupiter's ends differ at the second; their sides hold.
    for (const p of ['Ra', 'Ke'] as const) {
      expect(ut16.bodies[p].lat).toBe(0)
      const lat = await rowOf(ut16, p, /Latitude/)
      expect(lat, p).toEqual({ open: '<dd>', words: 'a node: on the ecliptic', marked: [] })
    }
    const arcs = ut16.unknownTime!.arcs
    expect([arcs.Su.latLo! * 3600, arcs.Su.latHi! * 3600].map((x) => Math.round(x * 1e4) / 1e4)).toEqual([-0.1872, -0.0518])
    expect([arcs.Mo.latLo! * 3600, arcs.Mo.latHi! * 3600].map((x) => Math.round(x * 10) / 10)).toEqual([-8555.6, -3835.9])
    expect(await rowOf(ut16, 'Su', /Latitude/)).toEqual({ open: '<dd>', words: '0°00′00″ on the ecliptic', marked: [] })
    const f2 = angleFmt(DEC2)
    expect([latitudeShown(arcs.Su.latLo!, f2).text, latitudeShown(arcs.Su.latHi!, f2).text]).toEqual(['−0°00′00.18″', '−0°00′00.05″'])
    const suDec2 = row(await inspector(ut16, { kind: 'graha', code: 'Su' }, DEC2), /Latitude/)!
    expect([suDec2.open, varyRuns(suDec2.html)]).toEqual(['<dd>', { words: '−0°00′00.18″ to −0°00′00.05″ south of ecliptic', marked: ['−0°00′00.18″ to −0°00′00.05″'] }])
    for (const p of ['Mo', 'Ju'] as const) {
      const [lo, hi] = [latitudeShown(arcs[p].latLo!, f).text, latitudeShown(arcs[p].latHi!, f).text]
      expect(lo === hi, p).toBe(false)
      const r = await rowOf(ut16, p, /Latitude/)
      expect(r, p).toEqual({ open: '<dd>', words: `${lo} to ${hi} ${p === 'Mo' ? 'south' : 'north'} of ecliptic`, marked: [`${lo} to ${hi}`] })
      // T-FAIL: never the working moment's figure (R-K)
      const noon = latitudeShown(ut16.bodies[p].lat, f).text
      if (noon !== lo && noon !== hi) expect(r.words, p).not.toContain(noon)
    }
    // the rule itself: two ends that read alike hold the figure (a range across the ecliptic that truncates to zero at
    // both ends included); a range that crosses it moves the side too; the renderer mock's range-less arc varies whole
    expect(latitudeVaries({ latLo: arcs.Su.latLo, latHi: arcs.Su.latHi }, f)).toEqual({ figure: false, side: false })
    expect(latitudeVaries({ latLo: arcs.Su.latLo, latHi: arcs.Su.latHi }, f2)).toEqual({ figure: true, side: false })
    expect(latitudeVaries({ latLo: -0.9 / 3600, latHi: 0.9 / 3600 }, f)).toEqual({ figure: false, side: false })
    expect(latitudeVaries({ latLo: -0.9 / 3600, latHi: 1.1 / 3600 }, f)).toEqual({ figure: true, side: true })
    expect(latitudeVaries({ latLo: -1.1 / 3600, latHi: -2.1 / 3600 }, f)).toEqual({ figure: true, side: false })
    expect(latitudeVaries({ latLo: 0, latHi: 0 }, f2)).toEqual({ figure: false, side: false })
    expect(latitudeVaries({}, f)).toEqual({ figure: true, side: true })
    expect(latitudeVaries(undefined, f)).toEqual({ figure: true, side: true })
    // a known time: nothing greyed in any of these rows
    for (const [p, dt] of [['Mo', /From Sun/], ['Su', /Bhāva/], ['Su', /Avasthā/], ['Ju', /Motion/], ['Su', /Latitude/]] as const) {
      const r = row(await inspector(chennai, { kind: 'graha', code: p }), dt)!
      expect(r.html.includes('class="vy"') || r.open !== '<dd>', `${p} ${dt.source} known`).toBe(false)
    }
  }, 120_000)

  it('W14: the Moon’s D1 dignity, Śatru at every hour of 16 March 1980 (time unknown), is plain in the table’s Dignity cell and the inspector’s Dignity row', async () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
    // Hand-worked (BPHS 3.55–3.57, the pañcadhā relations; unknown-time UT-7.2's vector): the Moon's natural neutrals
    // include Jupiter and Saturn; she is in Aq (Saturn's sign) until 20:04:48 IST, then in Pi (Jupiter's); both lords
    // stand in Le all day, the 7th from Aq and the 6th from Pi, temporal enemies from either sign (friends only in the
    // 2nd–4th and 10th–12th). Neutral and enemy: compound Śatru, the label shown at every hour. The engine at known
    // times agrees, hourly and at 23:59.
    const hours: Array<[number, number]> = [...Array.from({ length: 24 }, (_, h): [number, number] => [h, 0]), [23, 59]]
    const read = hours.map(([hour, minute]) => {
      const c = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 16, hour, minute, second: 0 } }, mergeCalcSettings({}))
      return { mo: c.bodies.Mo.sign, sa: c.bodies.Sa.sign, ju: c.bodies.Ju.sign, dig: c.vargas.charts.D1!.positions.Mo!.dignity!.display }
    })
    expect([...new Set(read.map((x) => x.mo))]).toEqual([10, 11])
    expect([...new Set(read.flatMap((x) => [x.sa, x.ju]))]).toEqual([4])
    expect([...new Set(read.map((x) => x.dig))]).toEqual(['enemy'])
    const mo = ut16.vargas.charts.D1!.positions.Mo!.dignity!
    expect([mo.lord, mo.naisargika, mo.tatkalika, mo.compound, mo.display]).toEqual(['Sa', 'neutral', 'enemy', 'enemy', 'enemy'])
    // so the engine leaves it decided (it raised the key whenever the Moon changed sign), and both surfaces are plain
    expect(factVaries(ut16, 'vargas.D1.Mo.dignity')).toBe(false)
    expect(cellVaries(ut16, 'Mo', 'dig', D)).toBe(false)
    // the row's Dignity cell, by its column (the Graha column is the row's header cell)
    const cell = (html: string): string => `<td${tableRow(html, 'Mo').tr.split('<td').slice(1)[COLS.slice(1).indexOf('dig')]!}`
    const html = await table(ut16)
    expect(tableRow(html, 'Mo').td.dig).not.toMatch(/\bvy\b/)
    expect(cell(html)).not.toContain(VARIES_SR)
    expect(bare(cell(html))).toBe('Śatru')
    const r = row(await inspector(ut16, { kind: 'graha', code: 'Mo' }), /Dignity/)!
    expect({ open: r.open, ...varyRuns(r.html) }).toEqual({ open: '<dd>', words: 'Śatru enemy', marked: [] })
    // the key itself decides both: a copy whose engine lists it greys the cell and the row whole, and says so
    const open = { ...ut16, indeterminate: [...(ut16.indeterminate ?? []), 'vargas.D1.Mo.dignity'] }
    expect(tableRow(await table(open), 'Mo').td.dig).toMatch(/\bvy\b/)
    const ro = row(await inspector(open, { kind: 'graha', code: 'Mo' }), /Dignity/)!
    expect([ro.open, ro.html.includes(VARIES_SR)]).toEqual([`<dd class="vy" title="${VARIES_TITLE}">`, true])
  }, 120_000)

  it('the State cell greys each tag by its own key (U3-f2 item 7, W8): R by the motion, Vg by the vargottama, C by the combust flag, Yd by the yuddha entries; a tag certain all day keeps its ink', async () => {
    const html = await table(ut)
    const seen = { plain: 0, vy: 0 }
    for (const p of POINT_IDS) {
      const { tr } = tableRow(html, p)
      for (const t of stateTags(ut, p, D)) {
        const m = new RegExp(`<span class="(tag(?: vy)?)" data-tag="${t.key}" title="([^"]*)">`).exec(tr)
        expect(m, `${p} ${t.key}`).not.toBeNull()
        const v = stateTagVaries(ut, p, t.key)
        expect(m![1] === 'tag vy', `${p} ${t.key}`).toBe(v)
        expect(m![2]!.endsWith(VARIES_TITLE), `${p} ${t.key} title`).toBe(v)
        seen[v ? 'vy' : 'plain'] += 1
      }
    }
    expect(seen.plain).toBeGreaterThan(0)
    // Ma's R is certain all day (its motion is not open), so it keeps its ink while the day's sign changes grey others
    expect(stateTags(ut, 'Ma', D).some((t) => t.key === 'R')).toBe(true)
    expect(factVaries(ut, 'bodies.Ma.motion')).toBe(false)
    expect(tableRow(html, 'Ma').tr).toMatch(/<span class="tag" data-tag="R"/)
    // the dignity record is open (a graha changes sign), but no C or Yd can come to Ma (its own keys are certain: it
    // stays 150°+ from the Sun, no yuddha in reach): its cell keeps its ink and says nothing may come (W8; it said `a
    // state not shown varies` by the whole record, a fact that cannot vary)
    expect(factVaries(ut, 'dignity')).toBe(true)
    expect(factVaries(ut, 'dignity.combustion.Ma') || factVaries(ut, 'dignity.yuddha.Ma')).toBe(false)
    expect(tableRow(html, 'Ma').tr).not.toContain('a state not shown varies with birth time')
    expect(tableRow(html, 'Ma').td.state).not.toMatch(/\bvy\b/)
    expect(tableRow(html, 'Ma').tr).not.toMatch(/retrograde, varies with birth time/)
    expect(ut.dignity.combustion.Su.orbDeg).toBeNull()
    expect(cellVaries(ut, 'Su', 'state', D)).toBe(factVaries(ut, 'bodies.Su.motion') || factVaries(ut, 'vargas.vargottama.D9.Su'))
    // the Moon shows no tag at the working moment, but its vargottama is open: the cell is greyed and says so itself
    expect(factVaries(ut, 'vargas.vargottama.D9.Mo')).toBe(true)
    expect(tableRow(html, 'Mo').td.state).toMatch(/\bvy\b/)
    // the next day (the e2e's unknown-time chart, the day before amāvasyā): the Moon is combust at the working noon and
    // not at the day's start, so its C is greyed and said to vary, the certain R tags beside it keep their ink
    const ut16 = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, day: 16, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const mo16 = tableRow(await table(ut16), 'Mo').tr
    expect(stateTags(ut16, 'Mo', D).map((t) => t.key)).toContain('C')
    // (R-K, IN-bhavesha §9.1: no noon distance from the Sun in the title under an unknown time; the Moon's orb is fixed)
    expect(mo16).toMatch(new RegExp(`<span class="tag vy" data-tag="C" title="Combust \\(asta\\), orb 12°\\. ${VARIES_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}">`))
    expect(mo16).toMatch(/<span class="visually-hidden">combust, varies with birth time<\/span>/)
    expect(tableRow(await table(ut16), 'Ma').tr).toMatch(/<span class="tag" data-tag="R"/)
  })

  it('W10/W16: a marked tag read from another moment (the Daśā inspector under a picked seed) closes its title with the caller’s words; an unmarked tag and a caller without them are unchanged', () => {
    const ut16 = computeChart({ ...CHENNAI, dateTime: { ...CHENNAI.dateTime, day: 16, hour: 12, minute: 0 }, timeKnown: false }, mergeCalcSettings({}))
    const tags = stateTags(ut16, 'Mo', D)
    expect(tags.map((t) => t.key)).toContain('C')
    const seedTitle = 'The birth time is unknown: this is the value at the seed’s birth (Budha seed).'
    const titles = (props: Partial<StateTagsProps>): string[] =>
      [...renderToStaticMarkup(createElement(StateTags, { chart: ut16, p: 'Mo', tags, ...props })).matchAll(/<span class="tag(?: vy)?" data-tag="[^"]+" title="([^"]*)">/g)].map((m) => m[1]!)
    const all = (): boolean => true
    // the seed's words replace VARIES_TITLE on every marked tag, and only there
    for (const t of titles({ varies: all, variesTitle: seedTitle })) expect(t.endsWith(`. ${seedTitle}`), t).toBe(true)
    for (const t of titles({ varies: all, variesTitle: seedTitle })) expect(t, t).not.toContain(VARIES_TITLE)
    // existing callers (no variesTitle) keep the working chart's words
    for (const t of titles({ varies: all })) expect(t.endsWith(`. ${VARIES_TITLE}`), t).toBe(true)
    // a tag that is not marked never carries either
    for (const t of titles({ varies: () => false, variesTitle: seedTitle })) expect(t.includes(seedTitle) || t.includes(VARIES_TITLE), t).toBe(false)
  })

  /**
   * W8 (U2 requests): a C is marked as varying, shown or may come, exactly where the graha's combust flag changes over the
   * birth day. The oracle is independent of the key: known-time charts every 30 minutes of the day (and 23:59), each
   * graha's combust flag read from the engine's record at each. Chennai 16 March 1980 (the e2e's unknown-time day): only
   * the Moon (14.47° from the Sun at 00:00, combust by noon) varies; Ma, Me, Ju, Ve and Sa, which the whole `dignity`
   * record marked `a state not shown varies with birth time`, keep certain cells. 3 March 1980: Mercury is combust all day,
   * its C certain (it read `combust, varies with birth time`), while the Moon changes sign.
   */
  it('W8: a C varies exactly where the combust flag changes over the day (Chennai 16 and 3 March 1980, sampled every 30 minutes)', async () => {
    const S = mergeCalcSettings({})
    for (const day of [16, 3]) {
      const at = (hour: number, minute: number, timeKnown: boolean): ChartResult =>
        computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day, hour, minute, second: 0 }, ...(timeKnown ? {} : { timeKnown: false }) }, S)
      const u = at(12, 0, false)
      const samples = [...Array.from({ length: 48 }, (_, i) => at(Math.floor(i / 2), (i % 2) * 30, true)), at(23, 59, true)]
      const html = await table(u)
      const changes: string[] = []
      for (const p of PLANET_IDS) {
        const changed = new Set(samples.map((c) => c.dignity.combustion[p].combust)).size > 1
        if (changed) changes.push(p)
        const shownC = stateTags(u, p, D).some((t) => t.key === 'C')
        const said = `${day} Mar ${p}`
        // the key the table reads for C is open exactly where the flag changes
        expect(stateTagVaryKeys(p, 'C').some((k) => factVaries(u, k)), said).toBe(changed)
        const { tr } = tableRow(html, p)
        if (shownC) {
          expect(new RegExp(`<span class="tag( vy)?" data-tag="C"`).exec(tr)?.[1] === ' vy', `${said}: its C ${changed ? 'greyed' : 'in ink'}`).toBe(changed)
          expect(tr.includes('combust, varies with birth time'), said).toBe(changed)
        }
        // a cell may say a state not shown may come only by a not-shown tag's own key; never by C where the flag holds
        const others = (['R', 'St', 'Vg', 'Yd'] as const).filter((k) => !stateTags(u, p, D).some((t) => t.key === k)).some((k) => stateTagVaries(u, p, k))
        if (!shownC && !others) expect(tr.includes('a state not shown varies with birth time'), said).toBe(changed)
      }
      expect(changes, `${day} Mar`).toEqual(day === 16 ? ['Mo'] : [])
      expect(factVaries(u, 'dignity'), `${day} Mar: the whole record is open (the Moon changes sign or combustion)`).toBe(true)
      if (day === 3) {
        expect(u.dignity.combustion.Me.combust && u.bodies.Me.retrograde).toBe(true)
        expect(stateTags(u, 'Me', D).map((t) => t.key)).toEqual(expect.arrayContaining(['R', 'C']))
        expect(tableRow(html, 'Me').tr).toMatch(/<span class="tag" data-tag="C"/)
      } else {
        for (const p of ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect(tableRow(html, p).tr, `16 Mar ${p}`).not.toContain('a state not shown varies with birth time')
      }
    }
  }, 120_000)

  it('a node’s varga dignity follows markers.nodesDignity, as its D1 Dignity cell does (U3-f2 item 3): none by default', async () => {
    expect(D.markers.nodesDignity).toBe(false)
    for (const code of ['Ra', 'Ke'] as const) {
      expect(await inspector(chennai, { kind: 'graha', code }), code).not.toContain('data-varga-dignity')
      expect(await inspector(ut, { kind: 'graha', code }), `${code} unknown`).not.toContain('data-varga-dignity')
    }
    // with the marker on, the node's D9 dignity is written (Rāhu in Vṛṣabha in the D9: exalted under the node rule)
    const on = await inspector(chennai, { kind: 'graha', code: 'Ra' }, withMarkers({ nodesDignity: true }))
    expect(on).toContain('data-varga-dignity="D9"')
  })

  it('a cancelled Kuja reading is titled by each rule’s words and source, never its ID; the references are compare’s names in each mode (U3-f2 items 2, 4)', async () => {
    const rows = kujaRows(chennai.kuja)
    const cancelled = rows.filter((k) => k.cancelledBy.length > 0)
    expect(cancelled.length).toBeGreaterThan(0)
    for (const m of ['en', 'iast', 'hi'] as const) {
      const html = await inspector(chennai, null, inMode(m))
      const titles = [...html.matchAll(/title="([^"]*)"/g)].map((x) => x[1]!)
      expect(titles.filter((t) => /\b[A-Z]+(-[A-Z0-9]+){2,}\b/.test(t)), m).toEqual([])
      for (const k of cancelled) {
        const t = new RegExp(`data-kuja="${k.ref}" data-state="${k.state}" title="([^"]*)"`).exec(html)?.[1]
        expect(t, `${m} ${k.ref}`).toBe(`Cancelled: ${k.cancelledBy.map((id) => `${ruleCopy(id).label} (${ruleCopy(id).source})`).join('; ')}`)
      }
      for (const k of rows) {
        const r = referenceName(k.ref, m)
        const at = html.indexOf(`data-kuja="${k.ref}"`)
        expect(html.slice(at, html.indexOf('</span>:', at)), `${m} ${k.ref}`).toContain(`<span${r.lang ? ` lang="${r.lang}"` : ''} class="${r.lang === 'sa-Deva' ? 'kref deva' : 'kref'}" title="${r.other}">${r.text}`)
      }
    }
    // the words: English names the Moon and Venus as grahas, IAST and Devanagari their Sanskrit names; the Lagna by its own
    const said = async (m: 'en' | 'iast' | 'hi'): Promise<string> => row(await inspector(chennai, null, inMode(m)), /Kuja/)!.words
    expect(await said('en')).toMatch(/^from Lagna ?: .* from Moon ?: .* from Venus ?: /)
    expect(await said('iast')).toMatch(/^from Lagna ?: .* from Candra ?: .* from Śukra ?: /)
    expect(await said('hi')).toMatch(/^from लग्न ?: .* from चन्द्र ?: .* from शुक्र ?: /)
  })

  it('the functional roles are one vocabulary in every label mode, Devanagari in Devanagari (U3-f2 item 4)', async () => {
    const chips = functionalChips(chennai)
    expect(chips.length).toBeGreaterThan(0)
    const DEVA: Record<string, string> = { yogakaraka: 'योगकारक', rajayogaKaraka: 'राजयोगकारक', maraka: 'मारक', badhaka: 'बाधक', kendradhipati: 'केन्द्राधिपत्य दोष' }
    const IAST: Record<string, RegExp> = { yogakaraka: /Yogakāraka/, rajayogaKaraka: /Rājayoga-kāraka/, maraka: /Māraka/, badhaka: /Bādhaka/, kendradhipati: /Kendrādhipatya doṣa/i }
    const hi = row(await inspector(chennai, null, inMode('hi')), /Roles/)!.words
    const ia = row(await inspector(chennai, null, inMode('iast')), /Roles/)!.words
    for (const c of chips) {
      expect(hi, c.flag.key).toContain(DEVA[c.flag.key])
      expect(ia, c.flag.key).toMatch(IAST[c.flag.key]!)
    }
    expect(hi).not.toMatch(/[A-Za-zā-ṣ]{4,}kāraka|Māraka|Bādhaka/)
    // a Graha focus's Functional row says the same words
    const ju = await inspector(chennai, { kind: 'graha', code: 'Ju' }, inMode('hi'))
    for (const r of functionalRoles(chennai, 'Ju')) expect(row(ju, /Functional/)?.words ?? '', r.key).toContain(DEVA[r.key])
  })

  it('the puṣkara navāṃśa is a fact of the D9 row, said once (U3-f2 item 5: a separate row repeated it, “Puṣkara · a puṣkara navāṃśa”)', async () => {
    let inP = 0
    for (const code of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      const html = await inspector(chennai, { kind: 'graha', code })
      expect(html, code).not.toMatch(/<dt[^>]*>Puṣkara/)
      const d9 = plain(ddHtml(html, 'D9'))
      const p = chennai.points?.pushkara[code] === true
      if (p) inP += 1
      expect(d9.endsWith('puṣkara navāṃśa'), `${code}: “${d9}”`).toBe(p)
      expect((plain(html).match(/puṣkara/g) ?? []).length, code).toBe(p ? 1 : 0)
    }
    expect(inP).toBeGreaterThan(0)
  })

  it('the D9 row writes vargottama and the puṣkara navāṃśa in the label mode’s script (U3-f3: Devanagari read `कर्क · अधिमित्र · puṣkara navāṃśa`)', async () => {
    // The label mode changes the script of names and Sanskrit terms (as the D60 row's षष्ट्यंश, the Avasthā row's तारा
    // and the Grahas table's वर्गो): Devanagari in Devanagari mode, IAST (lang sa-Latn) in English and IAST modes. The
    // row says each term exactly where the engine has the fact, so a Devanagari D9 row holds no Latin letter at all.
    const TERM = { vargottama: { iast: 'vargottama', hi: 'वर्गोत्तम' }, pushkara: { iast: 'puṣkara navāṃśa', hi: 'पुष्कर नवांश' } } as const
    const latin = /[A-Za-zÀ-ɏḀ-ỿ]/
    const deva = /[ऀ-ॿ]/
    const met = { vargottama: 0, pushkara: 0 }
    for (const m of ['en', 'iast', 'hi'] as const) {
      const sa = m === 'hi' ? 'sa-Deva' : 'sa-Latn'
      for (const code of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
        const d9 = ddHtml(await inspector(chennai, { kind: 'graha', code }, inMode(m)), 'D9')
        const words = plain(d9)
        const has = { vargottama: chennai.vargas.vargottama.D9?.[code] === true, pushkara: chennai.points?.pushkara[code] === true }
        for (const k of ['vargottama', 'pushkara'] as const) {
          const t = TERM[k][m === 'hi' ? 'hi' : 'iast']
          const tagged = `<span lang="${sa}"${m === 'hi' ? ' class="deva"' : ''}>${t}</span>`
          expect(d9.includes(tagged), `${m} ${code} ${k}: “${words}”`).toBe(has[k])
          // the other script's spelling never appears
          expect(words.includes(TERM[k][m === 'hi' ? 'iast' : 'hi']), `${m} ${code} ${k}: “${words}”`).toBe(false)
          if (has[k] && m === 'hi') met[k] += 1
        }
        if (m === 'hi') expect(latin.test(words), `hi ${code}: “${words}”`).toBe(false)
        else expect(deva.test(words), `${m} ${code}: “${words}”`).toBe(false)
      }
    }
    expect(met.vargottama).toBeGreaterThan(0)
    expect(met.pushkara).toBeGreaterThan(0)
    // the e2e chart's rows, as the shots show them: Me vargottama in Kumbha, the Sun and the Lagna in a puṣkara navāṃśa
    const hi = async (code: PointId): Promise<string> => plain(ddHtml(await inspector(chennai, { kind: 'graha', code }, inMode('hi')), 'D9'))
    expect(await hi('Me')).toMatch(/^कुं कुम्भ · \S+ · वर्गोत्तम$/)
    expect(await hi('Su')).toBe('कर्क · अधिमित्र · पुष्कर नवांश')
    expect(await hi('As')).toBe('कन्या · पुष्कर नवांश')
  })

  it('the topocentric karaṇa is named (U3-f2 item 10): the e2e chart under topocentric positions reads “topocentric Viṣṭi (Bhadrā)”; any dual 0..57 by the shared table, never “the next karaṇa”', async () => {
    const topoSettings = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    const e2e = computeChart(CHENNAI, topoSettings)
    const rowOf = async (c: ChartResult, m: 'en' | 'iast' | 'hi' = 'iast'): Promise<string> => {
      const html = await inspector(c, null, inMode(m))
      return row(html.slice(html.indexOf('panchanga-dl')), /Karaṇa/)!.words
    }
    expect(e2e.panchanga.topocentric?.karana).toBe((e2e.panchanga.karana.index + 1) % 60)
    expect(await rowOf(e2e)).toMatch(/· topocentric Viṣṭi \(Bhadrā\)$/)
    expect(await rowOf(e2e, 'en')).toMatch(/· topocentric Viṣṭi \(Bhadrā\)$/)
    expect(await rowOf(e2e, 'hi')).toMatch(/· topocentric विष्टि \(भद्रा\)$/)
    // over ten days hourly: every dual that differs is named by the shared table (0..57) or by its place (58, 59)
    let named = 0
    for (let h = 0; h < 24 * 10; h++) {
      const c = computeChart({ ...CHENNAI, dateTime: { year: 1980, month: 3, day: 5 + Math.floor(h / 24), hour: h % 24, minute: 30, second: 0 } }, topoSettings)
      const t = c.panchanga.topocentric?.karana
      if (t === undefined || t === c.panchanga.karana.index) continue
      const words = await rowOf(c)
      expect(words, `h${h}`).not.toMatch(/topocentric the (next|previous) karaṇa/)
      if (t <= 57) {
        expect(words, `h${h}`).toContain(`topocentric ${(t === 0 ? 'Kiṃstughna' : t === 57 ? 'Śakuni' : ['Bava', 'Bālava', 'Kaulava', 'Taitila', 'Gara', 'Vaṇija', 'Viṣṭi (Bhadrā)'][(t - 1) % 7])}`)
        named += 1
      } else expect(words, `h${h}`).toMatch(/topocentric (the karaṇa (after|before) |another karaṇa)/)
    }
    expect(named).toBeGreaterThan(3)
  })

  it('a limb’s `until` aside may open the next line, every other aside keeps its no-break space (U3-f2: `Pūrvabhādrapadā 2 until 01:19 +1d` ran 14 px past the column)', async () => {
    const pq = (await inspector(chennai, null)).split('panchanga-dl')[1]!
    const opens = (dt: string): string | undefined => /<span class="t3">(.)/.exec(ddHtml(pq, `(?:<span[^>]*>)?${dt}(?:</span>)?`))?.[1]
    for (const dt of ['Tithi', 'Nakṣatra', 'Yoga', 'Karaṇa']) expect(opens(dt), dt).toBe(' ')
    // the Sunrise's system and the Ayanāṃśa's `true` stay on their value's line
    for (const dt of ['Sunrise', 'Ayanāṃśa']) expect(opens(dt), dt).toBe('\u00a0')
  })

  it('the Kuja and Yogas lists are one item per line with a copy-only separator (U3-f2 item 9): no item ends in a drawn ·', async () => {
    const html = await inspector(chennai, null)
    for (const dt of ['Kuja', 'Yogas']) {
      const dd = ddHtml(html, dt)
      const items = dd.split('<span class="ln">').slice(1)
      expect(items.length, dt).toBeGreaterThan(1)
      // every item but the last carries its separator in a copy-only span, and draws none of its own
      items.forEach((it, i) => {
        const shown = plain(it.replace(/<span class="copy-sep" aria-hidden="true">[^<]*<\/span>/g, '').replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, ''))
        expect(shown.endsWith('·'), `${dt} ${i}: “${shown}”`).toBe(false)
        expect(it.includes('<span class="copy-sep" aria-hidden="true">\u00a0·</span>'), `${dt} ${i}`).toBe(i < items.length - 1)
      })
    }
  })

  it('a D9 Rāśi focus names every Overview chart’s lit cell, the Candra lagna’s too (U3-f2 item 11)', async () => {
    const d9Lagna = chennai.vargas.charts.D9!.positions.As!.sign
    const html = await inspector(chennai, { kind: 'house', h: 1, chartId: 'ov-D9', lagnaSign: d9Lagna + 1 } as unknown as Sel)
    const also = row(html, /Also lit/)!
    const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    // one line per chart; the separator copy-only (a copy reads `A · B`). The Candra chart is named as its slot heading
    // names it (model/labels CANDRA_NAME, one source), and Lagna is the term's own capital (cohesion #23: `own lagna`).
    expect(also.words).toBe(`D1 bhāva 1 ${AB[chennai.lagna.sign]} · ${CANDRA_NAME.iast} bhāva 1 ${AB[chennai.bodies.Mo.sign]} counted from each chart’s own Lagna`)
    expect(html).toContain(`data-linked="moon" data-sign="${chennai.bodies.Mo.sign}" data-bhava="1"`)
    // the Vargas grid's house names the D1 only: the Candra lagna and the slot are the Overview's charts
    const vg = await inspector(chennai, { kind: 'house', h: 1, chartId: 'vg-D9', lagnaSign: d9Lagna + 1 } as unknown as Sel)
    expect(vg).toContain('data-linked="D1"')
    expect(vg).not.toContain('data-linked="moon"')
  })

  it('the house foci write Lagna as the term it is, and the Candra chart by its slot heading’s name (cohesion #23)', async () => {
    // A D1 Bhāva focus: how the other charts count this house (display §9.3, own-lagna by default); it read
    // `In the Candra lagna and the vargas the 1st is counted from each chart’s own lagna`.
    const bh = await inspector(chennai, { kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign: chennai.lagna.sign + 1 } as unknown as Sel)
    const note = plain(/<p class="rel-note vy-line">(.*?)<\/p>/s.exec(bh)?.[1] ?? '')
    // the note ends there, or with the Graha focus's `No full dṛṣṭi falls on <sign>.` (W17: it went on `Partial aspects
    // are listed, not drawn.`, which the Partial row already says)
    expect(note).toMatch(new RegExp(`^In the ${CANDRA_NAME.iast} and the vargas the 1st is counted from each chart’s own Lagna\\.(?: No full dṛṣṭi falls on [A-Z][a-z] ?\\.)?$`))
    expect(bh).toContain(`<span lang="sa-Latn">${CANDRA_NAME.iast}</span>`)
    // A D1 house whose sign is not the bhāva's cusp (a selection kept from another lagna sign): the Rāśi focus counts
    // it `from the Lagna` (it read `from the lagna`).
    const other = ((chennai.lagna.sign + 1) % 12) + 1
    const rs = await inspector(chennai, { kind: 'house', h: 1, chartId: 'ov-D1', lagnaSign: other } as unknown as Sel)
    expect(plain(/<div class="pos-sub">(.*?)<\/div>/s.exec(rs)?.[1] ?? '')).toBe('Bhāva 1 from the Lagna')
    // no user-visible lowercase `lagna` in either focus (the markup's words, titles included; class names and data
    // attributes are not words)
    for (const html of [bh, rs]) {
      const words = [...html.matchAll(/>([^<]*)</g)].map((m) => m[1]!).join(' ') + ' ' + [...html.matchAll(/ (?:title|aria-label)="([^"]*)"/g)].map((m) => m[1]!).join(' ')
      expect(words).not.toMatch(/\blagna\b/)
    }
  })

  it('W6: a Dīptādi state the engine holds unverified carries the shared Unverified tag in the inspector’s Avasthā row, its reason in the title; a verified one never', async () => {
    // U6 request: under Phaladīpikā ch. 3 the inspector wrote Chennai's Su `Śānta` (PD 3.18, decided by the varga test
    // jaimini-misc §11.3.9 Q6 holds unverified) as a plain fact, while the Strength view's Avasthā card tags its clause.
    // One table for both surfaces (model/jaiminiView `deeptadiBasis`); every graha of two charts, every label mode.
    // ENGINE item 7 (jaimini-misc §11.3.1): a state another clause decides but the test's other verdict would change
    // (`restsOnVargaTest`: Chennai's Ma and Ju, Śakta in a neutral's sign) is tagged too, with the scheme's reason.
    const pd = mergeCalcSettings({ jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } } as never)
    // the Avasthā row's value markup (its key is IAST chrome, `<dt><span lang="sa-Latn">Avasthā</span></dt>`)
    const avDd = (html: string): string => {
      const m = /<dt><span lang="sa-Latn">Avasthā<\/span><\/dt><dd[^>]*>/.exec(html)
      expect(m, 'the Avasthā row').not.toBeNull()
      const rest = html.slice(m!.index + m![0].length)
      return rest.slice(0, rest.indexOf('</dd>'))
    }
    const seen = { tagged: [] as string[], plain: 0, rests: [] as string[] }
    for (const [name, input] of [
      ['Chennai 1980', CHENNAI],
      ['Ananya Rao', REF],
    ] as const) {
      const c = computeChart(input, pd)
      expect(c.avasthas.deeptadi?.scheme).toBe('phaladeepika3')
      for (const p of PLANET_IDS) {
        const st = c.avasthas.deeptadi!.byPlanet[p]
        if (!st) continue
        const why = deeptadiBasis(st.ruleId)?.unverified ?? (st.restsOnVargaTest ? DEEPTADI_SCHEME_UNVERIFIED.phaladeepika3! : undefined)
        if (st.restsOnVargaTest) seen.rests.push(`${name} ${p}`)
        for (const m of ['en', 'iast', 'hi'] as const) {
          const dd = avDd(await inspector(c, { kind: 'graha', code: p }, inMode(m)))
          const tags = [...dd.matchAll(/<span class="uv" title="([^"]*)"> <span class="badge badge-unverified"[^>]*>Unverified<\/span><\/span>/g)].map((x) => x[1]!.replaceAll('&#x27;', "'"))
          const said = `${name} ${p} ${st.iast} (${st.ruleId}) ${m}`
          if (why) {
            // the tag follows the state's name, in one unbroken unit with it
            expect(tags, said).toEqual([why])
            const shown = m === 'hi' ? st.devanagari : st.iast
            expect(dd, said).toMatch(new RegExp(`<span class="nw"><span title="[^"]*"><span lang="sa-(Latn|Deva)"[^>]*>${shown}</span></span><span class="uv"`))
            if (m === 'en') seen.tagged.push(`${name} ${p} ${st.iast}`)
          } else {
            expect(tags, said).toEqual([])
            expect(dd, said).not.toContain('badge-unverified')
            if (m === 'en') seen.plain += 1
          }
        }
      }
    }
    // the cases the request names, and verified states beside them; Chennai's marked set is the spec's vector
    // (jaimini-misc §11.3.1: Su, Ma and Ju; not Mo, Me, Ve or Sa)
    expect(seen.rests.filter((t) => t.startsWith('Chennai'))).toEqual(['Chennai 1980 Su', 'Chennai 1980 Ma', 'Chennai 1980 Ju'])
    expect(seen.tagged.filter((t) => t.startsWith('Chennai'))).toEqual(['Chennai 1980 Su Śānta', 'Chennai 1980 Ma Śakta', 'Chennai 1980 Ju Śakta'])
    expect(seen.tagged).toContain('Ananya Rao Sa Khala')
    expect(seen.plain).toBeGreaterThan(8)
    // the default scheme (BPHS ch. 45) holds no clause unverified: no tag in any graha's row
    for (const p of PLANET_IDS) expect(avDd(await inspector(chennai, { kind: 'graha', code: p })), p).not.toContain('badge-unverified')
  })

  it('Kuja: in set and not cancelled = present; cancelled; not in set; undetermined where the reference needs the time (the Lagna, unknown time)', () => {
    const k = kujaRows(ut.kuja)
    expect(k.find((r) => r.ref === 'As')?.state).toBe('undetermined')
    for (const r of kujaRows(chennai.kuja)) {
      const b = chennai.kuja!.byReference[r.ref]!
      expect(r.state).toBe(!b.inSet ? 'absent' : b.cancelled ? 'cancelled' : 'present')
    }
  })
})

/**
 * A Rāśi focus chosen in another chart lights a cell of the D1 chart too (display §9.3 sync, `own-lagna` by default:
 * the same house number counted from D1's own lagna; `same-sign`: the same sign). U3-f item 11: a D9 house focus lit
 * D1's bhāva 1 (another sign than the inspector named) and nothing said so; U3-f2 item 11: it lit the Candra lagna's
 * bhāva 1 too, named nowhere. The rule, over generated charts (HARD-PROBLEM PROTOCOL: seeded, a quarter time-unknown),
 * houses, source charts (an Overview varga slot, the Candra lagna chart, a Vargas grid tile) and both mappings,
 * synchronised or not: the inspector's Also lit names every cell the Overview's charts light (`mappedSign`, the
 * function the charts themselves call, with each chart's own lagna: the D1's, the Moon's sign, the D9 slot's), each
 * with its bhāva from that lagna, greyed where the birth time decides that lagna; the chart chosen in left out; a
 * Vargas grid house names the D1 cell only (the Candra lagna and the slot are the Overview's); none when nothing is lit
 * (selection not synchronised) or the focus is D1's own bhāva. (The stale form read one `dd[data-linked="D1"]`.)
 */
describe('a Rāśi focus in another chart names the cells the Overview charts light (200 generated charts, both mappings)', () => {
  const N = 200
  const INSPECTOR = '../../src/renderer/src/components/Inspector' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  const INTERACTION = '../../src/renderer/src/model/interaction' + '.ts'
  type El = ReturnType<typeof createElement>
  type Sel = { kind: 'house'; h: number; chartId: string; lagnaSign: number }
  const findings: string[] = []
  const reached = { linked: 0, unlinked: 0, greyed: 0, moon: 0, slot: 0 }
  beforeAll(async () => {
    const { Inspector } = (await import(/* @vite-ignore */ INSPECTOR)) as { Inspector: (p: { chart: ChartResult; selection: Sel; period: null; onClear: () => void }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const { mappedSign } = (await import(/* @vite-ignore */ INTERACTION)) as { mappedSign: (sel: Sel, targetLagnaSign: number, mapping: 'own-lagna' | 'same-sign') => number | null }
    const settings = mergeCalcSettings({})
    for (let i = 0; i < N; i++) {
      const r = rng(0x5eed1100 + i)
      const chart = computeChart(genInput(r, i), settings)
      const src = pick(r, ['ov-D9', 'ov-D10', 'ov-moon', 'vg-D3', 'vg-D60', 'ov-D1'] as const)
      const varga = src === 'ov-moon' ? null : (/D\d+$/.exec(src)![0] as 'D1' | 'D3' | 'D9' | 'D10' | 'D60')
      const srcLagna = varga === null ? chart.bodies.Mo.sign : varga === 'D1' ? chart.lagna.sign : chart.vargas.charts[varga]!.positions.As!.sign
      const h = 1 + Math.floor(r() * 12)
      const mapping = pick(r, ['own-lagna', 'same-sign'] as const)
      const sync = r() < 0.8
      const sel: Sel = { kind: 'house', h, chartId: src, lagnaSign: srcLagna + 1 }
      const display: DisplaySettings = { ...D, sync: { selection: sync, houseMapping: mapping } }
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
          children: createElement(WorkspaceProvider, { children: createElement(Inspector, { chart, selection: sel, period: null, onClear: () => undefined }) }),
        }),
      )
      const tag = `#${i} ${src} h${h} ${mapping}${sync ? '' : ' unsynced'}${chart.unknownTime ? ' unknown' : ''}`
      // the D1 chart lights a cell when the selection reaches it (synchronised) and the focus is not D1's own bhāva
      // (that focus is the Bhāva body); the Candra lagna and the D9 slot (the default Overview) when the house was
      // chosen on the Overview, in another chart than theirs
      const d1Bhava = src === 'ov-D1' && (srcLagna + h - 1) % 12 === chart.houses.wholeSign.cuspSigns[h - 1]
      const overview = src.startsWith('ov-') && !d1Bhava
      const targets = [
        { id: 'D1', lagna: chart.lagna.sign, key: 'lagna', on: !d1Bhava },
        { id: 'moon', lagna: chart.bodies.Mo.sign, key: 'bodies.Mo.sign', on: overview && src !== 'ov-moon' },
        { id: 'D9', lagna: chart.vargas.charts.D9!.positions.As!.sign, key: 'vargas.D9.As', on: overview && src !== 'ov-D9' },
      ]
      const named = [...html.matchAll(/<span data-linked="(\w+)" data-sign="(\d+)" data-bhava="(\d+)">(<span class="vy")?/g)].map((m) => ({ id: m[1]!, sign: Number(m[2]), bhava: Number(m[3]), greyed: m[4] !== undefined }))
      let any = false
      for (const t of targets) {
        const lit = sync && t.on ? mappedSign(sel, t.lagna + 1, mapping) : null
        const n = named.find((x) => x.id === t.id)
        if (lit === null) {
          if (n) findings.push(`${tag}: names a ${t.id} cell, but ${t.id} lights none`)
          continue
        }
        any = true
        if (t.id === 'moon') reached.moon += 1
        if (t.id === 'D9') reached.slot += 1
        if (!n) {
          findings.push(`${tag}: ${t.id} lights ${SIGN_NAMES[lit - 1]!.iast}, the inspector does not say so`)
          continue
        }
        const wantBhava = ((lit - 1 - t.lagna + 12) % 12) + 1
        if (n.sign !== lit - 1 || n.bhava !== wantBhava) findings.push(`${tag}: names ${t.id} sign ${n.sign} bhāva ${n.bhava}, ${t.id} lights sign ${lit - 1} (bhāva ${wantBhava})`)
        if (n.greyed) reached.greyed += 1
        if (n.greyed !== factVaries(chart, t.key)) findings.push(`${tag}: ${t.id} ${n.greyed ? 'greyed' : 'plain'}, its lagna ${factVaries(chart, t.key) ? 'varies' : 'is fixed'}`)
      }
      if (named.some((x) => !targets.some((t) => t.id === x.id))) findings.push(`${tag}: names ${named.map((x) => x.id).join(', ')}`)
      reached[any ? 'linked' : 'unlinked'] += 1
    }
  }, 180_000)

  it('the generator reaches linked and unlinked foci, and unknown-time charts among the linked', () => {
    expect(reached.linked).toBeGreaterThan(N / 2)
    expect(reached.unlinked).toBeGreaterThan(N / 10)
    expect(reached.greyed).toBeGreaterThan(N / 20)
    expect(reached.moon).toBeGreaterThan(N / 10)
    expect(reached.slot).toBeGreaterThan(N / 10)
  })
  it(`on ${N} charts the inspector names exactly the cells the Overview charts light, greyed where the birth time decides each`, () => {
    expect(findings.slice(0, 12), `${findings.length} findings over ${N} charts`).toEqual([])
  })
})

/**
 * The Grahas table's greying is sound (U3-f2 items 1 and 7; HARD-PROBLEM PROTOCOL: 200 seeded unknown-time births over
 * ten places and 150 years). The cells now key on the fact they show (the D1 dignity, the D9 sign, the State tags' own
 * keys) rather than a wider record, so a cell left plain must state a fact that is the same at every birth time of the
 * day. Sampled: the same birth computed at nine clock times over the day (00:30 … 23:30); wherever a cell's shown value
 * differs between two of them the unknown-time chart greys it, a State tag shown at the working moment and gone at a
 * sample is greyed itself, and a tag some sample shows and the working moment does not is said to be able to come.
 * The inspector's D9 row parts likewise (its sign, its dignity). The Dignity cell's value is the D1 varga dignity whose
 * key it reads (vargas §1.5.2: in D1 `display` equals `DignityResult.dignity`).
 */
describe('the Grahas table greys every cell whose shown fact changes over the day (200 seeded unknown-time births, sampled)', () => {
  const N = 200
  const HOURS = [[0, 30], [3, 30], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [21, 0], [23, 30]] as const
  const COLS = ['rasi', 'nak', 'lord', 'bhava', 'dig', 'state', 'karaka', 'owns', 'd9'] as const
  const findings: string[] = []
  const reached = { charts: 0, changed: 0, tagGone: 0, tagCame: 0, d9dig: 0, plain: 0 }
  const shown = (c: ChartResult, p: PointId, col: (typeof COLS)[number]): string => {
    const pos = pointPos(c, p)
    switch (col) {
      case 'rasi':
        return String(pos.sign)
      case 'nak':
        return `${pos.nakshatra.index}.${pos.nakshatra.pada}`
      case 'lord':
        return pos.nakshatra.lord
      case 'bhava':
        return JSON.stringify(bhavaOf(c, p))
      case 'dig':
        return shownDignity(c, p, D) ?? '—'
      case 'state':
        return stateTags(c, p, D).map((t) => `${t.key}${t.sub ?? ''}`).join(' ')
      case 'karaka':
        return p === 'As' ? '—' : (c.karakas.byPlanet[p] ?? '—')
      case 'owns':
        return ownedHouses(c, p).join(',')
      case 'd9':
        return String(c.vargas.charts.D9?.positions[p]?.sign)
    }
  }
  beforeAll(() => {
    const settings = mergeCalcSettings({})
    for (let i = 0; i < N; i++) {
      const r = rng(0x5eed2200 + i)
      const base = genInput(r, i)
      const ut = computeChart({ ...base, dateTime: { ...base.dateTime, hour: 12, minute: 0 }, timeKnown: false }, settings)
      const tag = `#${i} ${base.place.name} ${base.dateTime.year}-${base.dateTime.month}-${base.dateTime.day}`
      for (const p of POINT_IDS) {
        if (p === 'As') continue
        const d = ut.vargas.charts.D1?.positions[p]?.dignity
        if (d && d.display !== ut.dignity.dignity[p]) findings.push(`${tag} ${p}: the Dignity cell's ${ut.dignity.dignity[p]} is not the D1 dignity ${d.display}`)
      }
      const samples: ChartResult[] = []
      for (const [h, m] of HOURS) {
        try {
          samples.push(computeChart({ ...base, dateTime: { ...base.dateTime, hour: h, minute: m }, timeKnown: true }, settings))
        } catch {
          // a clock time the zone skipped that day (a DST gap): no sample
        }
      }
      if (samples.length < 7) continue
      reached.charts += 1
      for (const p of POINT_IDS) {
        for (const col of COLS) {
          const values = new Set(samples.map((c) => shown(c, p, col)))
          const greyed = cellVaries(ut, p, col, D)
          if (values.size > 1) {
            reached.changed += 1
            if (!greyed) findings.push(`${tag} ${p} ${col}: plain, but reads ${[...values].join(' / ')} over the day`)
          } else if (!greyed) reached.plain += 1
        }
        if (p === 'As') continue
        // each State tag by its own key
        const now = stateTags(ut, p, D)
        const nowKeys = now.map((t) => t.key)
        for (const t of now) {
          if (samples.some((c) => !stateTags(c, p, D).some((x) => x.key === t.key && x.sub === t.sub))) {
            reached.tagGone += 1
            if (!stateTagVaries(ut, p, t.key)) findings.push(`${tag} ${p} tag ${t.key}: plain, but gone at another time of the day`)
          }
        }
        if (samples.some((c) => stateTags(c, p, D).some((x) => !nowKeys.includes(x.key)))) {
          reached.tagCame += 1
          if (!stateTagMayCome(ut, p, nowKeys)) findings.push(`${tag} ${p}: a State tag comes at another time of the day, and the cell does not say so`)
        }
        // the inspector's D9 row: its sign and its dignity, each by its own key
        if (new Set(samples.map((c) => c.vargas.charts.D9?.positions[p]?.dignity?.display)).size > 1) {
          reached.d9dig += 1
          if (!factVaries(ut, `vargas.D9.${p}.dignity`)) findings.push(`${tag} ${p} D9 dignity: plain, but changes over the day`)
        }
      }
    }
  }, 300_000)

  it('the generator reaches cells that change, tags that go and come, and cells left plain', () => {
    expect(reached.charts).toBeGreaterThan(N * 0.9)
    expect(reached.changed).toBeGreaterThan(N * 5)
    expect(reached.tagGone).toBeGreaterThan(N / 20)
    expect(reached.tagCame).toBeGreaterThan(N / 20)
    expect(reached.d9dig).toBeGreaterThan(N / 2)
    expect(reached.plain).toBeGreaterThan(N * 10)
  })
  it(`on ${N} births every cell, State tag and D9 part whose shown fact changes over the day is greyed (and the Dignity cell is the D1 dignity)`, () => {
    expect(findings.slice(0, 12), `${findings.length} findings over ${N} births`).toEqual([])
  })
})

/**
 * The sign columns' name track (U3-f item 12): in Devanagari a sign whose abbreviation is its name (`कर्क`, `कन्या`) is
 * written once, and that cell's name started where the other cells' abbreviations start, out of line with the column's
 * names. The rule, over generated charts (seeded, a quarter time-unknown) in every label mode and script: every Rāśi
 * and D9 cell opens with the column's abbreviation box (the measured `--sab-<column>` width, PlanetTable), holding the
 * abbreviation and its no-break space, or empty (hidden from a screen reader) where the name is written once; the name
 * follows it, so every name of a column starts at the box's edge; a cell reads `abbreviation name` or the name alone.
 * The drawn alignment is measured in the e2e (Overview detail: each column's names at one x, inside their cells).
 */
describe('the Grahas table’s sign columns put every name on one track (200 generated charts, every mode and script)', () => {
  const N = 200
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  type El = ReturnType<typeof createElement>
  const findings: string[] = []
  const reach = { once: 0, both: 0 }
  beforeAll(async () => {
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const { PlanetTable } = (await import(/* @vite-ignore */ PLANET_TABLE)) as { PlanetTable: (p: { chart: ChartResult; sort: { key: string; dir: 1 | -1 }; onSort: () => void }) => El }
    const settings = mergeCalcSettings({})
    for (let i = 0; i < N; i++) {
      const r = rng(0x7a11c0de + i)
      const chart = computeChart(genInput(r, i), settings)
      // the label mode as the app sets it (model/names `labelModePatch`): English, IAST, Devanagari; and the script
      // alone switched (IAST names, Devanagari abbreviations), which the settings allow
      const pair = pick(r, [
        ['en', 'en', 'simple'],
        ['iast', 'en', 'iast'],
        ['hi', 'hi', 'devanagari'],
        ['hi', 'hi', 'iast'],
      ] as const)
      const display: DisplaySettings = { ...D, labels: { ...D.labels, script: pair[1] }, nakshatra: { ...D.nakshatra, nameStyle: pair[2] } }
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
          children: createElement(WorkspaceProvider, { children: createElement(PlanetTable, { chart, sort: { key: 'canonical', dir: 1 }, onSort: () => undefined }) }),
        }),
      )
      const tag = `#${i} ${pair.join('/')}`
      if (labelModeOf(display) !== pair[0]) findings.push(`${tag}: the settings give mode ${labelModeOf(display)}`)
      const cells = [...html.matchAll(/<td[^>]*data-col="(rasi|d9)"[^>]*>(.*?)<\/td>/gs)]
      if (cells.length !== 2 * POINT_IDS.length - (chart.vargas.charts.D9 ? 0 : POINT_IDS.length)) findings.push(`${tag}: ${cells.length} sign cells`)
      for (const [, col, inner] of cells) {
        const body = inner!.replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, '')
        if (body.includes('—')) continue
        const m = /^<span class="sab trk( deva)?"(?: lang="([^"]+)")? style="min-width:var\(--sab-(rasi|d9), 0px\)"( aria-hidden="true")?>([^<]*)<\/span><span[^>]*>([^<]+)<\/span>$/.exec(body)
        if (!m) {
          findings.push(`${tag} ${col}: not box + name: ${body.slice(0, 160)}`)
          continue
        }
        const [, deva, lang, track, hidden, boxText, name] = m
        const sign = SIGN_NAMES.findIndex((s) => [s.iast, s.devanagari, s.english].includes(name!) || s.iast.startsWith(`${name} (`) || name === s.iast.replace(/ \(.*\)$/, ''))
        if (track !== col) findings.push(`${tag} ${col}: the ${track} track`)
        if (boxText === '') {
          reach.once += 1
          if (!hidden) findings.push(`${tag} ${col} ${name}: an empty box a screen reader would meet`)
        } else {
          reach.both += 1
          if (hidden || !boxText!.endsWith(' ') || boxText!.trim() === name) findings.push(`${tag} ${col} ${name}: box “${boxText}”${hidden ? ' hidden' : ''}`)
          if ((pair[1] === 'hi') !== (deva !== undefined && lang === 'sa-Deva')) findings.push(`${tag} ${col}: abbreviation tagged ${lang ?? 'none'}`)
        }
        if (sign < 0 && pair[0] !== 'en') findings.push(`${tag} ${col}: “${name}” is no sign's name`)
      }
    }
  }, 180_000)

  it('the generator reaches cells written once and cells with both parts', () => {
    expect(reach.once).toBeGreaterThan(N / 4)
    expect(reach.both).toBeGreaterThan(N * 10)
  })
  it(`on ${N} charts every Rāśi and D9 cell is the column's abbreviation box, then the name`, () => {
    expect(findings.slice(0, 12), `${findings.length} findings over ${N} charts`).toEqual([])
  })
})
