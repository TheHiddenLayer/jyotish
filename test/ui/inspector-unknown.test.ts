/**
 * The inspector under an unknown birth time states no noon value (R-K, R-U; docs/spec/redesign/U3.md §3.1 "No noon
 * value"): with nothing focused, with every graha and the Lagna focused, and with every D1 bhāva, a D9 sign and a
 * Candra lagna house focused, its text, titles and accessible names hold no single working-moment longitude or motion of
 * a graha that moves 1′ or more over the day (kit/format.ts `noonFindings`, the e2e's T-STATE scan of `aside.inspector`).
 * The special points' positions read `undetermined` in the shared Varies mark (W16), the Lagna its sign alone with the
 * varies mark (one treatment on every surface), the Moon and a focused graha their day ranges, Motion `undetermined`, the
 * distance from the Sun the day's range of |e| (IR-SKY §3.9) or `undetermined` under kālāṃśa; the Rāśi focus marks each
 * part by its key. The instruments' sections render below the body (kit/inspector.ts, INSTRUMENTS-PORT §8's request to
 * S1), in the Inspector's own sheet.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult, DashaPeriod, PointId, TransitSeries } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings, transitSeries } from '@engine/index'
import { noonFindings } from '../../src/renderer/src/instruments/kit/format'
import { ENGINE_CACHE, type EngineRequest } from '../../src/renderer/src/instruments/kit/cache'
import { absRange } from '../../src/renderer/src/instruments/kit/series'
import { DIALLED, dayEnds, dayRange, elongPatches } from '../../src/renderer/src/instruments/suryantara/model'
import { UNDETERMINED_TITLE } from '../../src/renderer/src/model/vargaView'
import { angleFmt, angleText, arcText, OCCUPANT_MAY_TITLE, occupantsMayCome, VARIES_SR, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'
import { INITIAL_WORKSPACE, workspaceReducer, type WorkspaceState } from '../../src/renderer/src/shell/workspaceModel'
import { setOpen, setView, tabBus } from '../../src/renderer/src/instruments/kit/bus'
import { YOGA_ID, YOGA_SURFACE } from '../../src/renderer/src/instruments/yoga/model'
import { installDom } from './instruments/kit/fixtures/fakeDom'
import { actNow, renderInto } from './instruments/kit/fixtures/render'

type El = ReactElement
type Sel = { kind: 'graha'; code: PointId; chartId?: string } | { kind: 'sign'; s: number; chartId?: string } | { kind: 'house'; h: number; chartId: string; lagnaSign: number } | null
interface InspectorProps {
  chart: ChartResult
  selection: Sel
  period: DashaPeriod | null
  onClear: () => void
}
interface SectionProps {
  chart: ChartResult
  tabId: string
  section: string
  selection: Sel
  period: DashaPeriod | null
}

const STATE = '../../src/renderer/src/state' + '.tsx'
const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
const INSPECTOR = '../../src/renderer/src/components/Inspector' + '.tsx'
const PLANET_TABLE = '../../src/renderer/src/components/PlanetTable' + '.tsx'
const REGISTRY = '../../src/renderer/src/instruments/kit/inspector' + '.ts'
// the Inspector's request for the From Sun series (it imports views/Transits.tsx, outside the node typecheck's JSX)
const REQUESTS = '../../src/renderer/src/instruments/suryantara/requests' + '.ts'
type SeriesRequest = (api: JyotishApi, tabId: string, chart: ChartResult, w: { start: number; end: number }, label: string) => EngineRequest<TransitSeries>

initEphemeris(resolve('resources/ephe'))

const STATES = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
const GRAHAS: readonly PointId[] = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

let unknown: ChartResult
let known: ChartResult
let Inspector: (p: InspectorProps) => El
let InstrumentSections: (p: SectionProps) => El | null
let registerInspectorSection: (s: { id: string; title: string; order: number; applies: (p: SectionProps) => boolean; Body: (p: SectionProps) => El }) => void
/** An element in the app's providers (the settings and the workspace), as the shell mounts the Inspector. */
let providers: (el: El, initial?: WorkspaceState, display?: typeof DEFAULT_DISPLAY_SETTINGS) => El
let html: (el: El, initial?: WorkspaceState, display?: typeof DEFAULT_DISPLAY_SETTINGS) => string
let seriesRequest: SeriesRequest

// The hook transforms the state, workspace and Inspector .tsx module graphs and computes two charts; under vitest's 10 s
// hook default it timed out on a loaded shared machine with no assertion failing. Its budget is stated, as
// library-row.test.ts states its own; what the tests check is unchanged.
beforeAll(async () => {
  const settings = mergeCalcSettings({})
  unknown = computeChart(STATES.unknownTime!.input, settings)
  known = computeChart(STATES.reference!.input, settings)
  const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
  const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El; initial?: WorkspaceState }) => El }
  ;({ Inspector, InstrumentSections } = (await import(/* @vite-ignore */ INSPECTOR)) as { Inspector: typeof Inspector; InstrumentSections: typeof InstrumentSections })
  ;({ registerInspectorSection } = (await import(/* @vite-ignore */ REGISTRY)) as { registerInspectorSection: typeof registerInspectorSection })
  ;({ seriesRequest } = (await import(/* @vite-ignore */ REQUESTS)) as { seriesRequest: SeriesRequest })
  providers = (el, initial, display = DEFAULT_DISPLAY_SETTINGS) => createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: createElement(WorkspaceProvider, { children: el, ...(initial ? { initial } : {}) }) })
  html = (el, initial, display) => renderToStaticMarkup(providers(el, initial, display))
}, 60_000)

/** What the e2e's scan reads of a scope: its text, and every title and accessible name in it. */
function scanned(markup: string): string {
  const un = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  const attrs = [...markup.matchAll(/\s(?:title|aria-label)="([^"]*)"/g)].map((m) => un(m[1]!))
  return `${un(markup.replace(/<[^>]*>/g, ''))}\n${attrs.join('\n')}`
}

const inspector = (chart: ChartResult, selection: Sel): string => html(createElement(Inspector, { chart, selection, period: null, onClear: () => undefined }))

/** A workspace with the chart open in a tab on `section` (the Inspector reads the active tab: its id keys its requests). */
const opened = (chart: ChartResult, section: 'overview' | 'vargas' | 'yogas' = 'overview'): WorkspaceState =>
  workspaceReducer({ ...INITIAL_WORKSPACE, booting: false }, { t: 'open', chart: { chart, savedId: null, calc: chart.settings, saved: null }, section })

/** The inspector with the chart open in a tab, and the From Sun series of its birth day landed in the kit's cache. */
async function inspectorLanded(chart: ChartResult, selection: Sel): Promise<string> {
  const ws = opened(chart)
  const w = chart.unknownTime!.window
  const reply = transitSeries({ input: chart.input, settings: chart.settings, bodies: [...DIALLED], startJdUt: w.start, endJdUt: w.end, elongation: true })
  await ENGINE_CACHE.request({ ...seriesRequest({} as JyotishApi, ws.active, chart, { start: w.start, end: w.end }, 'From Sun'), run: () => Promise.resolve(reply) })
  return html(createElement(Inspector, { chart, selection, period: null, onClear: () => undefined }), ws)
}

const UND = `<span class="vy" title="${UNDETERMINED_TITLE}">undetermined`
/** A kv row's value markup by its key's markup. */
const ddOf = (h: string, dt: string): string => new RegExp(`<dt>${dt}</dt><dd[^>]*>([^]*?)</dd>`).exec(h)?.[1] ?? ''

/** Every focus the inspector draws for the chart: nothing, each graha and the Lagna, each D1 bhāva, a D9 sign, a Candra lagna house. */
function foci(c: ChartResult): { name: string; sel: Sel }[] {
  return [
    { name: 'nothing', sel: null },
    ...GRAHAS.map((code) => ({ name: code, sel: { kind: 'graha' as const, code } })),
    ...Array.from({ length: 12 }, (_, i) => ({ name: `D1 bhāva ${i + 1}`, sel: { kind: 'house' as const, h: i + 1, chartId: 'ov-D1', lagnaSign: c.lagna.sign + 1 } })),
    { name: 'D9 sign', sel: { kind: 'sign', s: 1, chartId: 'ov-D9' } },
    { name: 'Candra lagna house 1', sel: { kind: 'house', h: 1, chartId: 'ov-moon', lagnaSign: c.bodies.Mo.sign + 1 } },
  ]
}

describe('the inspector under an unknown birth time (R-K, R-U)', () => {
  it('states no noon longitude or motion of a moving graha, whatever the focus', () => {
    const found = foci(unknown).flatMap(({ name, sel }) => noonFindings(scanned(inspector(unknown, sel)), unknown).map((f) => `${name}: ${f.graha} ${f.format} ${f.found}`))
    expect(found).toEqual([])
  })

  it('the Birth block: the Lagna’s sign with the varies mark, its lord over the lord’s day range, the Moon its day range', () => {
    const h = inspector(unknown, null)
    const birth = /<section class="ins-sec" data-sec="birth">([^]*?)<\/section>/.exec(h)?.[1] ?? ''
    const dd = (dt: string): string => ddOf(birth, dt)
    // the Lagna: its sign alone, marked by `lagna` (one treatment with the Lagna focus's hero, its lord, the Bhāva 1
    // hero and the special points' Lagna parts, U3 §3.1), never `undetermined` beside a lord that names it
    const lagna = dd('<span lang="sa-Latn">Lagna</span>')
    expect(lagna.startsWith(`<span class="vy" title="${VARIES_TITLE}">`)).toBe(true)
    expect(lagna).not.toMatch(/undetermined|°/)
    // the lord: the working moment's, marked by the Lagna, standing over its own day range (one form with the Bhāva
    // focus's Lord row), never its noon degree
    const lord = dd('<span lang="sa-Latn">Lagna</span> lord')
    expect(lord.startsWith(`<span class="vy" title="${VARIES_TITLE}"><b>`)).toBe(true)
    expect(lord).toMatch(/<span class="visually-hidden">to<\/span>|\d′–[A-Z]/)
    expect(birth).toContain('data-unknown="moon-arc"')
    // the known chart keeps its figures
    const kh = inspector(known, null)
    expect(kh).not.toContain('undetermined')
  })

  it('the Birth block names a birth time on the birth clock under `display.format.timeZone` system too (SCOPE C130): the Moon’s sign change at 03:14:27 IST on Chennai 24 Aug 1987, not 17:44 in New York', () => {
    // IN-strands §9: on 1987-08-24, time unknown, the Moon leaves Karka for Siṃha at 03:14:27 IST (zone mode), which the
    // Strands lane names on the birth clock. The machine's zone is stubbed to New York (EDT, UTC−4), where that instant
    // reads 17:44:27 on 23 Aug; the Birth block read it so under `system` until wave 6
    const c = computeChart({ ...STATES.unknownTime!.input, dateTime: { year: 1987, month: 8, day: 24, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
    expect(c.unknownTime!.moonSigns.map((m) => m.value)).toEqual([3, 4])
    const real = Intl.DateTimeFormat.prototype.resolvedOptions
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...real.call(this), timeZone: 'America/New_York' }
    })
    try {
      const shown = (timeZone: 'chart' | 'system'): string =>
        html(createElement(Inspector, { chart: c, selection: null, period: null, onClear: () => undefined }), undefined, { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, timeZone } })
      const [onChart, onSystem] = [shown('chart'), shown('system')]
      const dd = (h: string, what: string): string => new RegExp(`<dd data-unknown="${what}">([^]*?)</dd>`).exec(h)?.[1] ?? ''
      expect(dd(onChart, 'moon-signs')).toMatch(/until <span class="num" title="[^"]*03:14:27[^"]*">03:14<\/span>/)
      for (const what of ['moon-signs', 'moon-nakshatras', 'time']) expect(dd(onSystem, what), what).toBe(dd(onChart, what))
      expect(scanned(dd(onSystem, 'moon-signs'))).not.toMatch(/17:44/)
      // the birth pañcāṅga keeps the display zone: the stub reaches the Inspector
      const panchanga = (h: string): string => /<section class="ins-sec" data-sec="panchanga">([^]*?)<\/section>/.exec(h)?.[1] ?? ''
      expect(panchanga(onSystem)).not.toBe(panchanga(onChart))
    } finally {
      spy.mockRestore()
    }
  })

  it('a station time is on the birth clock under `display.format.timeZone` system too, in the Inspector and the Grahas table (SCOPE C137): Jupiter’s station at 00:06:28 IST on Chennai 28 May 1981, not 14:36 in New York', async () => {
    // U3 §3.1: Jupiter stations at 18:36:28 UTC on 27 May 1981, 00:06:28 IST on the birth day. The machine's zone is
    // stubbed to New York (EDT, UTC−4), whose clock reads that instant 14:36:28 on 27 May. A station on the birth day
    // answers "if born before …" as a Moon-sign change does (C130); the Inspector's StationsAt and the table's Longitude
    // title read it on the display zone under `system` until the land pass
    const c = computeChart({ ...STATES.unknownTime!.input, dateTime: { year: 1981, month: 5, day: 28, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
    expect(c.unknownTime!.arcs.Ju.stations).toHaveLength(1)
    const { PlanetTable } = (await import(/* @vite-ignore */ PLANET_TABLE)) as { PlanetTable: (p: { chart: ChartResult; sort: { key: string; dir: 1 | -1 }; onSort: () => void }) => El }
    const real = Intl.DateTimeFormat.prototype.resolvedOptions
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...real.call(this), timeZone: 'America/New_York' }
    })
    try {
      const shown = (chart: ChartResult, timeZone: 'chart' | 'system'): { hero: string; motion: string; title: string; panchanga: string } => {
        const display = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, timeZone } }
        const ju = html(createElement(Inspector, { chart, selection: { kind: 'graha', code: 'Ju' }, period: null, onClear: () => undefined }), undefined, display)
        const none = html(createElement(Inspector, { chart, selection: null, period: null, onClear: () => undefined }), undefined, display)
        const table = html(createElement(PlanetTable, { chart, sort: { key: 'canonical', dir: 1 }, onSort: () => undefined }), undefined, display)
        const row = table.split('<tr').find((x) => x.includes('data-graha="Ju"')) ?? ''
        return {
          hero: /<div class="pos-sub" data-unknown="arc">([^]*?)<\/div>/.exec(ju)?.[1] ?? '',
          motion: /<dt>Motion<\/dt><dd>([^]*?)<\/dd>/.exec(ju)?.[1] ?? '',
          title: /<span class="lon" title="([^"]*)"/.exec(row)?.[1] ?? '',
          panchanga: /<section class="ins-sec" data-sec="panchanga">([^]*?)<\/section>/.exec(none)?.[1] ?? '',
        }
      }
      const [onChart, onSystem] = [shown(c, 'chart'), shown(c, 'system')]
      for (const what of ['hero', 'motion'] as const) {
        expect(onChart[what].replace(/<[^>]*>/g, ''), what).toMatch(/station at 00:06$/)
        expect(onChart[what], what).toContain('title="Station 1981-05-28 00:06:28 IST"')
        expect(onSystem[what], what).toBe(onChart[what])
        expect(scanned(onSystem[what]), what).not.toMatch(/14:36/)
      }
      expect(onChart.title).toMatch(/^Sidereal longitude over the birth day Vi 6°51′ all day, station at 00:06$/)
      expect(onSystem.title).toBe(onChart.title)
      // the stub reaches these surfaces: the birth pañcāṅga keeps the display zone
      expect(onSystem.panchanga).not.toBe(onChart.panchanga)
      // a known-time chart has no station time to read, under either zone
      for (const timeZone of ['chart', 'system'] as const) expect(Object.values(shown(known, timeZone)).join('\n'), timeZone).not.toMatch(/station at/)
    } finally {
      spy.mockRestore()
    }
  })

  it('the special points: each position `undetermined`, the facts beside it marked as the working moment’s', () => {
    const h = inspector(unknown, null)
    const pts = /<section class="ins-sec" data-sec="points">([^]*?)<\/section>/.exec(h)?.[1] ?? ''
    expect(pts.split(`<span class="vy" title="${UNDETERMINED_TITLE}">undetermined`).length - 1).toBe(unknown.points!.avayogi.lon === null ? 5 : 6)
    expect(pts).toContain(`title="${VARIES_TITLE}"`)
  })

  it('a graha focus: the hero’s sign without its noon degrees, the day range beside it, Motion `undetermined`, no derivation of one moment', () => {
    const h = inspector(unknown, { kind: 'graha', code: 'Ju' })
    const pos = /<div class="pos">([^]*?)<\/div>/.exec(h)?.[1] ?? ''
    expect(pos).not.toMatch(/°/)
    expect(h).toContain('data-unknown="arc"')
    const motion = /<dt>Motion<\/dt><dd>([^]*?)<\/dd>/.exec(h)?.[1] ?? ''
    expect(motion.startsWith(`<span class="vy" title="${UNDETERMINED_TITLE}">undetermined`)).toBe(true)
    expect(h).not.toMatch(/Sidereal = tropical/)
    // the Moon keeps its seed line (the Daśā view lists the day's candidates)
    expect(inspector(unknown, { kind: 'graha', code: 'Mo' })).toContain('data-unknown="seed"')
  })

  it('one distance from the Sun: the day’s range of |e| in the hero and the From Sun row both, the dial a capsule; `computing` before the series lands; `undetermined` under kālāṃśa and for a node', async () => {
    const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
    const w = unknown.unknownTime!.window
    const reply = transitSeries({ input: unknown.input, settings: unknown.settings, bodies: [...DIALLED], startJdUt: w.start, endJdUt: w.end, elongation: true })
    const sub = (h: string): string => /<div class="pos-sub" data-sub="sun">([^]*?)<\/div>/.exec(h)?.[1] ?? ''
    const fromSun = (h: string): string => ddOf(h, 'From Sun')
    let dials = 0
    for (const code of DIALLED) {
      const el = elongPatches(reply, code)!
      const r = absRange(dayRange(el, w.start, w.end, dayEnds(unknown.unknownTime!.arcs, code))!)
      const range = `<span class="num nw">${angleText(r.lo, f, { unit: 'dm' })}–${angleText(r.hi, f, { unit: 'dm' })}</span>`
      // values e takes (SCOPE C162): Śani's day ends +105°24′ and +104°27′, never the widened 104°26′–105°25′
      if (code === 'Sa') expect(range).toContain('104°27′–105°24′')
      expect(r.hi - r.lo, code).toBeGreaterThan(0)
      const h = await inspectorLanded(unknown, { kind: 'graha', code })
      // the row: the range, then the verdict and orb by their own keys; still no noon figure anywhere (the T-STATE scan)
      expect(fromSun(h).startsWith(range), code).toBe(true)
      expect(noonFindings(scanned(h), unknown), code).toEqual([])
      if (code === 'Mo') continue
      // the hero: the same range, plain (the same at every birth time), and a capsule, no working-moment dot
      if (unknown.dignity.combustion[code].orbDeg === null) continue
      dials += 1
      expect(sub(h).startsWith(`${range} from the Sun`), code).toBe(true)
      expect(sub(h), code).not.toContain(VARIES_SR)
      expect(h, code).toMatch(/<rect class="dial-graha" [^>]*rx="3"/)
      expect(h, code).not.toMatch(/<circle class="dial-graha"/)
      expect(h, code).toMatch(/aria-label="[^"]* to [^"]* from the Sun over the birth day; combustion orb /)
    }
    expect(dials).toBeGreaterThan(3)
    // no tab has asked the series yet: `computing`, and the dial draws no graha
    const pending = inspector(unknown, { kind: 'graha', code: 'Ju' })
    expect(fromSun(pending)).toMatch(/^<span class="t3" data-day="computing">computing<\/span>/)
    expect(sub(pending)).toContain('From Sun: computing')
    expect(pending).not.toMatch(/class="dial-graha"/)
    // kālāṃśa: no series gives that measure
    const kal = computeChart(STATES.unknownTime!.input, mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } }))
    expect(kal.dignity.combustion.Ju.measure).toBe('kalamsha')
    const kh = await inspectorLanded(kal, { kind: 'graha', code: 'Ju' })
    expect(fromSun(kh).startsWith(UND)).toBe(true)
    expect(sub(kh).startsWith(`${UND}</span> from the Sun`)).toBe(true)
    expect(kh).not.toMatch(/class="dial-graha"/)
    // kālāṃśa at a polar place (Tromsø on 21 June, the time unknown): where kālāṃśa is undefined at the working moment
    // the engine's per-graha record fell back to longitude (`measure` 'longitude'), but the day's verdict is still
    // kālāṃśa's wherever it is defined, so the row and the hero read `undetermined` by the setting, as the dial does
    // (suryantara/view `kalamshaOf`); they read the longitude range of |e| while they went by the working moment's measure
    const polar = computeChart({ ...STATES.polar!.input, timeKnown: false }, mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } }))
    const fell = DIALLED.filter((p) => polar.dignity.combustion[p].fellBackToLongitude && polar.dignity.combustion[p].orbDeg !== null)
    expect(fell.length).toBeGreaterThan(0)
    for (const p of fell) {
      expect(polar.dignity.combustion[p].measure, p).toBe('longitude')
      const ph = await inspectorLanded(polar, { kind: 'graha', code: p })
      expect(fromSun(ph).startsWith(UND), p).toBe(true)
      expect(ph, p).not.toMatch(/class="dial-graha"/)
      // the Moon's hero line is its phase, not a distance from the Sun
      if (p !== 'Mo') expect(sub(ph).startsWith(`${UND}</span> from the Sun`), p).toBe(true)
    }
    // a node: the series dials none
    expect(fromSun(await inspectorLanded(unknown, { kind: 'graha', code: 'Ra' })).startsWith(UND)).toBe(true)
    // a known time keeps the moment's figure and dot
    const known1 = inspector(known, { kind: 'graha', code: 'Ju' })
    expect(known1).toMatch(/<circle class="dial-graha"/)
    expect(fromSun(known1)).not.toMatch(/undetermined|computing/)
  })

  it('under Devanagari numerals the combustion dial says every figure in the display’s digits, its orb too, in its three forms (SCOPE C173(a); display §4.4)', async () => {
    // detail-QA r3 (IQF4 K3): the distances came through angleSpoken in Devanagari, the orb raw in Latin digits
    // (`Mars ० degrees ४६ minutes from the Sun; combustion orb 17 degrees`)
    const DEVA = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' as const } }
    const label = (h: string): string | null => /<svg class="orb"[^>]* aria-label="([^"]*)"/.exec(h)?.[1] ?? null
    const at = (chart: ChartResult, code: PointId, ws?: WorkspaceState): string | null =>
      label(html(createElement(Inspector, { chart, selection: { kind: 'graha', code }, period: null, onClear: () => undefined }), ws, DEVA))
    const said: string[] = []
    for (const code of DIALLED) {
      if (code === 'Mo' || known.dignity.combustion[code].orbDeg === null) continue
      // a known time: the graha's distance, a point
      const k = at(known, code)
      expect(k, code).toMatch(/ from the Sun; combustion orb [\u0966-\u096F]+ degrees$/)
      expect(k, code).not.toMatch(/[0-9]/)
      said.push(k!)
    }
    const ws = opened(unknown)
    const w = unknown.unknownTime!.window
    const reply = transitSeries({ input: unknown.input, settings: unknown.settings, bodies: [...DIALLED], startJdUt: w.start, endJdUt: w.end, elongation: true })
    for (const code of DIALLED) {
      if (code === 'Mo' || unknown.dignity.combustion[code].orbDeg === null) continue
      // an unknown time, no tab has asked the series: computing
      const c = at(unknown, code)
      expect(c, code).toMatch(/: the distance from the Sun is computing; combustion orb [\u0966-\u096F]+ degrees$/)
      expect(c, code).not.toMatch(/[0-9]/)
      // the day's series landed: the range over the birth day
      await ENGINE_CACHE.request({ ...seriesRequest({} as JyotishApi, ws.active, unknown, { start: w.start, end: w.end }, 'From Sun'), run: () => Promise.resolve(reply) })
      const r = at(unknown, code, ws)
      expect(r, code).toMatch(/ from the Sun over the birth day; combustion orb [\u0966-\u096F]+ degrees$/)
      expect(r, code).not.toMatch(/[0-9]/)
      said.push(c!, r!)
    }
    expect(said.length).toBeGreaterThan(6)
  })

  it('the Moon’s hero: its waxing word by its key, `illumination undetermined`, and no porthole lit at one moment', () => {
    const h = inspector(unknown, { kind: 'graha', code: 'Mo' })
    const sub = /<div class="pos-sub" data-sub="phase">([^]*?)<\/div>/.exec(h)?.[1] ?? ''
    expect(sub).toMatch(new RegExp(`· illumination ${UND}</span>$`))
    expect(sub).not.toMatch(/%|lit at/)
    expect(h).not.toContain('moon-hero')
    expect(inspector(known, { kind: 'graha', code: 'Mo' })).toMatch(/<svg class="orb moon-hero"[^>]* aria-label="Moon at birth: /)
  })

  it('a path whose ends print the same is its one value `all day`, in the hero and the title alike', () => {
    const arc = unknown.unknownTime!.arcs.Ju
    const still = { ...unknown, unknownTime: { ...unknown.unknownTime!, arcs: { ...unknown.unknownTime!.arcs, Ju: { ...arc, startLon: arc.lo, endLon: arc.lo + 1e-4, hi: arc.lo + 1e-4, stations: [] } } } }
    const h = inspector(still, { kind: 'graha', code: 'Ju' })
    const line = /<div class="pos-sub" data-unknown="arc">([^]*?)<\/div>/.exec(h)?.[1] ?? ''
    expect(line).not.toMatch(/over the birth day|visually-hidden">to</)
    expect(line).toMatch(/<span class="num nw">[^<]+<\/span><span class="t3">.<span lang="en">all day<\/span><\/span>$|all day<\/span>$/)
    expect(arcText(still.unknownTime.arcs.Ju, angleFmt(DEFAULT_DISPLAY_SETTINGS), 'en', () => '')).toMatch(/^\S+ \S+ all day$/)
  })

  it('a station day whose span prints as one value reads `all day` with its station, in the hero and the title alike, never a span from a value to itself (Jupiter, Chennai 28 May 1981)', () => {
    const c = computeChart({ ...STATES.unknownTime!.input, dateTime: { year: 1981, month: 5, day: 28, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
    const ju = c.unknownTime!.arcs.Ju
    const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
    expect(ju.stations).toHaveLength(1)
    // the day's span prints alike at both ends, so a span would read `Vi 6°51′–Vi 6°51′`
    expect(angleText(ju.lo, f, { unit: 'dm' })).toBe(angleText(ju.hi, f, { unit: 'dm' }))
    const line = /<div class="pos-sub" data-unknown="arc">([^]*?)<\/div>/.exec(inspector(c, { kind: 'graha', code: 'Ju' }))?.[1] ?? ''
    const text = line.replace(/<[^>]*>/g, '')
    expect(text).toMatch(/^Vi 6°51′\u00a0all day\u00a0· station at \d\d:\d\d$/)
    expect(text).not.toMatch(/over the birth day|–/)
    expect(arcText(ju, f, 'en', () => '00:06')).toBe('Vi 6°51′ all day, station at 00:06')
  })

  it('the Yuddha row keeps the outcome and the rule and states no separation of one moment: `undetermined apart` (Chennai 23 Aug 1987, Mars and Venus); with the time known it keeps its own', () => {
    const y = unknown.dignity.yuddha.find((x) => x.a === 'Ma' || x.b === 'Ma')!
    expect([y.a, y.b].sort()).toEqual(['Ma', 'Ve'])
    // the day moves the separation (the two arcs' differences at the day's ends) by far more than a printed minute
    const arcs = unknown.unknownTime!.arcs
    expect(Math.abs(arcs.Ma.startLon - arcs.Ve.startLon - (arcs.Ma.endLon - arcs.Ve.endLon))).toBeGreaterThan(0.6)
    const deva = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' as const } }
    for (const display of [DEFAULT_DISPLAY_SETTINGS, deva])
      for (const p of ['Ma', 'Ve'] as const) {
        const h = html(createElement(Inspector, { chart: unknown, selection: { kind: 'graha', code: p }, period: null, onClear: () => undefined }), undefined, display)
        const dd = ddOf(h, 'Yuddha')
        const at = `${p} ${display.format.numerals}`
        expect(dd, at).toContain(`${UND}</span> apart`)
        expect(dd.replace(/<[^>]*>/g, ''), at).toMatch(new RegExp(`^${p === 'Ma' ? 'lost to' : 'won against'} \\S+\u00a0undetermined apart\u00a0· northern latitude$`))
        const fd = angleFmt(display)
        for (const x of [angleText(y.separationDeg, fd), angleText(y.separationDeg, fd, { unit: 'dm' })]) expect(scanned(h), `${at}: T-FAIL, the noon separation ${x}`).not.toContain(x)
      }
    const ky = known.dignity.yuddha.find((x) => x.a === 'Ma' || x.b === 'Ma')!
    const kdd = ddOf(inspector(known, { kind: 'graha', code: 'Ma' }), 'Yuddha')
    expect(kdd).toContain(`${angleText(ky.separationDeg, angleFmt(DEFAULT_DISPLAY_SETTINGS), { unit: 'dm' })} apart`)
    expect(kdd).not.toContain('undetermined')
  })

  it('the Rāśi focus marks each part by its key: a D1 sign’s house, its lord’s house, its dṛṣṭis and Sarvāṣṭaka; a D9 house’s sign, lord and occupants', () => {
    expect(unknown.indeterminate).toContain('lagna')
    expect(unknown.indeterminate).toContain('vargas.D9.As')
    const vy = `<span class="vy" title="${VARIES_TITLE}">`
    // a D1 sign: the house number follows the Lagna, in the numeral and the line both
    const d1 = inspector(unknown, { kind: 'sign', s: 1, chartId: 'ov-D1' })
    expect(d1).toMatch(new RegExp(`<div class="hnum" aria-hidden="true">${vy}\\d+</span></div>`))
    expect(d1).toMatch(new RegExp(`<div class="pos-sub"><span lang="sa-Latn">Bhāva</span> ${vy}\\d+</span> `))
    const lord = ddOf(d1, 'Lord')
    expect(lord).toMatch(new RegExp(`^<b>.*</b> in ${vy}<span class="num">\\d+</span>`))
    expect(ddOf(d1, '<span lang="sa-Latn">Sarvāṣṭaka</span>').startsWith(unknown.indeterminate!.includes('ashtakavarga') ? vy : '<span class="nw"')).toBe(true)
    // the sign itself is the one clicked: its name keeps its ink
    expect(/<div class="nm">([^]*?)<\/div>/.exec(d1)?.[1]).not.toContain('class="vy"')
    // a D9 house: its sign, its lord and every occupant follow the D9 Lagna
    const d9As = unknown.vargas.charts.D9!.positions.As!.sign
    const d9 = inspector(unknown, { kind: 'house', h: 1, chartId: 'ov-D9', lagnaSign: d9As + 1 })
    expect(/<div class="nm">([^]*?)<\/div>/.exec(d9)?.[1]).toContain(vy)
    expect(/<div class="nm">([^]*?)<\/div>/.exec(d9)?.[1]).toContain(VARIES_SR)
    expect(ddOf(d9, 'Lord').startsWith(`${vy}<b>`)).toBe(true)
    const occ = ddOf(d9, 'Occupants')
    expect(occ.startsWith(vy) || occ.startsWith(`<span>${vy}`)).toBe(true)
    expect(occ).not.toMatch(/<span>(?!<span class="vy")/)
    // a D9 sign: a graha the D9 day may bring in is named in the marked aside after the list; an empty list it may fill
    // is itself marked (W15: a value never opens with `—` and goes on in words)
    let asides = 0
    for (let s = 0; s < 12; s++) {
      const may = occupantsMayCome(unknown, 'D9', s)
      const o = ddOf(inspector(unknown, { kind: 'sign', s: s + 1, chartId: 'ov-D9' }), 'Occupants')
      const aside = new RegExp(`<span class="vy" title="${OCCUPANT_MAY_TITLE}">(.*?) at other birth times</span>`).exec(o)?.[1]
      if (o.includes('class="none"')) {
        expect(o.startsWith(vy), `D9 sign ${s} empty`).toBe(may.length > 0)
        expect(aside, `D9 sign ${s} empty`).toBeUndefined()
      } else if (may.length) {
        asides += 1
        expect(aside?.replace(/<[^>]*>/g, ''), `D9 sign ${s}`).toBe(may.join(', '))
      } else expect(aside, `D9 sign ${s}`).toBeUndefined()
    }
    expect(asides).toBeGreaterThan(0)
  })
})

describe('the empty-state hint over the Yogas view (W9, U3.md Nothing focused)', () => {
  it('names the figure’s chart while column 2 shows Yoga Figures, else a yoga’s Grahas row', async () => {
    const { COLLAPSED_KEY } = (await import(/* @vite-ignore */ '../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { COLLAPSED_KEY: string }
    const ws = opened(known, 'yogas')
    const hint = (): string => scanned(html(createElement(Inspector, { chart: known, selection: null, period: null, onClear: () => undefined }), ws))
    const FIGURE = 'Select a graha in the figure’s chart or in the functional natures'
    const ROW = 'Select a graha in a yoga’s Grahas row or in the functional natures'
    // Conditions (the segment's default)
    expect(hint()).toContain(ROW)
    expect(hint()).not.toContain(FIGURE)
    // the segment on Yoga Figures (the tab's bus `yoga` view), the card expanded: no Grahas row is on the screen
    setView(ws.active, YOGA_ID, { segment: 'figure' })
    try {
      expect(hint()).toContain(FIGURE)
      expect(hint()).not.toContain(ROW)
      // the figure card collapsed (the kit's store): its title row over the conditions card, whose Grahas rows show
      vi.stubGlobal('localStorage', { getItem: (k: string) => (k === COLLAPSED_KEY ? JSON.stringify({ [`${YOGA_SURFACE}/${YOGA_ID}`]: true }) : null) })
      expect(hint()).toContain(ROW)
      expect(hint()).not.toContain(FIGURE)
    } finally {
      vi.unstubAllGlobals()
      setView(ws.active, YOGA_ID, { segment: undefined })
    }
  })

  it('follows the figure card’s Collapse and Expand while mounted, a state storage refused included', async () => {
    // review 1 of the shell's Port-C lane: the hint read the store once per render and subscribed to nothing, so a
    // collapse left it naming the figure's chart over the conditions card; nor did it read a state storage refused
    const { COLLAPSED_KEY, writeCollapsed } = (await import(/* @vite-ignore */ '../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { COLLAPSED_KEY: string; writeCollapsed: (key: string, collapsed: boolean) => void }
    const FIGURE = 'Select a graha in the figure’s chart or in the functional natures'
    const ROW = 'Select a graha in a yoga’s Grahas row or in the functional natures'
    const KEY = `${YOGA_SURFACE}/${YOGA_ID}`
    const ws = opened(known, 'yogas')
    setView(ws.active, YOGA_ID, { segment: 'figure' })
    const dom = installDom()
    const r = renderInto(dom)
    try {
      r.render(providers(createElement(Inspector, { chart: known, selection: null, period: null, onClear: () => undefined }), ws))
      const text = (): string => dom.container.textContent
      expect(text()).toContain(FIGURE)
      // storage refuses the write (full): the store keeps the state for the session (its `unstored` map)
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError')
        },
      })
      actNow(() => writeCollapsed(KEY, true))
      expect(text()).toContain(ROW)
      expect(text()).not.toContain(FIGURE)
      actNow(() => writeCollapsed(KEY, false))
      expect(text()).toContain(FIGURE)
      // a stored state, as the card's Collapse writes it where storage keeps it
      const stored = new Map<string, string>()
      vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) })
      actNow(() => writeCollapsed(KEY, true))
      expect(stored.get(COLLAPSED_KEY)).toBe(JSON.stringify({ [KEY]: true }))
      expect(text()).toContain(ROW)
      actNow(() => writeCollapsed(KEY, false))
      expect(text()).toContain(FIGURE)
    } finally {
      r.unmount()
      dom.uninstall()
      vi.unstubAllGlobals()
      setView(ws.active, YOGA_ID, { segment: undefined })
    }
  })
})

describe('the cells a house lights in the other Overview charts (U3.md Also lit)', () => {
  it('name the varga slot’s cell while the slot draws a varga, and none while it draws the Bhāveśa Web', () => {
    const ws = opened(unknown)
    const sel: Sel = { kind: 'house', h: 1, chartId: 'ov-moon', lagnaSign: unknown.bodies.Mo.sign + 1 }
    const named = (slot: typeof DEFAULT_DISPLAY_SETTINGS.ui.overviewSlot2): string[] => {
      const display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, overviewSlot2: slot } }
      const h = html(createElement(Inspector, { chart: unknown, selection: sel, period: null, onClear: () => undefined }), ws, display)
      return [...h.matchAll(/data-linked="([^"]+)"/g)].map((m) => m[1]!)
    }
    expect(named('D9')).toEqual(['D1', 'D9'])
    expect(named('D10')).toEqual(['D1', 'D10'])
    // IN-bhavesha §10: no varga chart is drawn in the slot, so no D9 (or other slot) cell is named
    expect(named('bhavesha')).toEqual(['D1'])
  })
})

describe('instrument sections (kit/inspector.ts)', () => {
  it('render below the body, in order, each an `ins-sec` with its IAST title tagged, only where they apply', () => {
    registerInspectorSection({ id: 'test.b', title: 'Second', order: 20, applies: (p) => p.section === 'vargas', Body: () => createElement('p', null, 'two') })
    registerInspectorSection({ id: 'test.a', title: 'Viṃśopaka', order: 10, applies: (p) => p.section === 'vargas', Body: (p) => createElement('p', null, `one ${p.tabId}`) })
    // the provider's own live region follows whatever is rendered; the sections are what comes before it
    const LIVE = '<div class="visually-hidden" aria-live="polite" role="status"></div>'
    const body = (h: string): string => {
      expect(h.endsWith(LIVE)).toBe(true)
      return h.slice(0, -LIVE.length)
    }
    const on = body(html(createElement(InstrumentSections, { chart: known, tabId: 't1', section: 'vargas', selection: null, period: null }) as El))
    expect(on).toMatch(/^<section class="ins-sec" data-sec="test\.a">.*<h2><span lang="sa-Latn">Viṃśopaka<\/span><\/h2>.*<p>one t1<\/p><\/section><section class="ins-sec" data-sec="test\.b">.*<p>two<\/p><\/section>$/)
    expect(body(html(createElement(InstrumentSections, { chart: known, tabId: 't1', section: 'overview', selection: null, period: null }) as El))).toBe('')
  })

  it('the Inspector sets them after the focus body’s last section, in its sheet; after a period’s inspector, in a sheet of their own', () => {
    // registered by the test above (the registry is the module's): `test.a` then `test.b` on the Vargas view
    const ws = opened(known, 'vargas')
    const render = (selection: Sel, period: DashaPeriod | null): string => html(createElement(Inspector, { chart: known, selection, period, onClear: () => undefined }), ws)
    const SECS = `<section class="ins-sec" data-sec="test.a">`
    for (const [name, sel] of [
      ['nothing', null],
      ['a graha', { kind: 'graha', code: 'Ju' }],
    ] as const) {
      const h = render(sel, null)
      const sheet = /<div class="ins-body"><div class="view-overview ins-view">([^]*)<\/div><\/div><\/aside>/.exec(h)?.[1] ?? ''
      // in the body's own sheet, after its last section, and once
      expect(sheet, name).toMatch(new RegExp(`</section>${SECS}.*<p>one ${ws.active}</p></section><section class="ins-sec" data-sec="test\\.b">.*<p>two</p></section>$`))
      expect(h.split(SECS).length - 1, name).toBe(1)
    }
    const period = known.dashas.vimshottari.periods[0]!
    const h = render(null, period)
    const body = /<div class="ins-body">([^]*)<\/div><\/aside>/.exec(h)?.[1] ?? ''
    // the period's inspector, then a sheet of the sections' own
    expect(body).toMatch(new RegExp(`^<div class="view-dashas dx-ins">.*</div><div class="view-overview ins-view">${SECS}.*<p>two</p></section></div>$`))
    expect(h.split(SECS).length - 1).toBe(1)
    // the Overview applies none: nothing is added, and a period's inspector is followed by no empty sheet
    const ov = opened(known, 'overview')
    expect(html(createElement(Inspector, { chart: known, selection: null, period: null, onClear: () => undefined }), ov)).not.toContain('data-sec="test.')
    const ovPeriod = html(createElement(Inspector, { chart: known, selection: null, period, onClear: () => undefined }), ov)
    expect(ovPeriod).not.toContain('data-sec="test.')
    expect(ovPeriod).not.toContain('<div class="view-overview ins-view"></div>')
  })

  it('follow the instruments’ bus while mounted: a section whose `applies` reads it comes and goes with it, whatever else renders', () => {
    // S12's request (IN-sandhi §10): the Inspector read `inspectorSections` in its render alone, so the Sandhi state's
    // section appeared only when something else re-rendered the Inspector
    const KEY = 'test.open'
    registerInspectorSection({ id: 'test.bus', title: 'Bus', order: 30, applies: (p) => p.section === 'overview' && tabBusOpen(p.tabId), Body: () => createElement('p', null, 'on the bus') })
    const ws = opened(known, 'overview')
    const dom = installDom()
    const r = renderInto(dom)
    try {
      r.render(providers(createElement(Inspector, { chart: known, selection: null, period: null, onClear: () => undefined }), ws))
      const shown = (): boolean => dom.container.querySelector('[data-sec="test.bus"]') !== null
      expect(shown()).toBe(false)
      actNow(() => setOpen(ws.active, KEY, true))
      expect(shown()).toBe(true)
      expect(dom.container.textContent).toContain('on the bus')
      actNow(() => setOpen(ws.active, KEY, false))
      expect(shown()).toBe(false)
    } finally {
      r.unmount()
      dom.uninstall()
      setOpen(ws.active, KEY, false)
    }
    function tabBusOpen(tabId: string): boolean {
      return tabBus(tabId).open[KEY] === true
    }
  })
})
