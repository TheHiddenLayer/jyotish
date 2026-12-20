/**
 * The Bhāva River under an unknown time's working-moment seed, and a failed request (SCOPE C165, C172; docs/spec/
 * redesign/IN-river.md §4, §11.1). E15-V02, New Delhi 2025-10-08, time unknown: the Viṃśottarī seeds Budha, Ketu
 * (holding the working moment, 12:00 IST) and Śukra. Under seed Ketu the River's chart is the tab's own, whose input has
 * the unknown time, which DA1, DA3 and GO3 refuse; it asks the seed's birth with its time known (`riverAsk`), but for
 * the PD row, which reads the tree's own loader (C172(a)). A failed series has one name on every surface (C172(b)).
 *
 * Vectors (provenance: derived, pyswisseph 2.10 with Lahiri, scratchpad iq/r2/dashas-verify/ju.py): the Moon is in Meṣa
 * from 0.019° at 01:28 IST to 13.333° at 22:45 IST, over the whole of Ketu's span, so bhāva 10 from Candra is Makara
 * (Meṣa + 9 = sign 9). Jupiter enters Karka 2025-10-18 14.30 UT (19:48 IST), leaves it 2025-12-05 11.93 UT (17:26 IST),
 * enters it again 2026-06-01 20.33 UT (2026-06-02 01:50 IST) and leaves it 2026-10-31 06.54 UT (12:02 IST); from Karka
 * Makara is the 7th sign, which Jupiter's 7th aspect reaches, so the Guru lane draws those spans as aspects of 10.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { bhavaLinks, computeChart, doubleTransitSpans, expandDasha, expandDashaWindow, gocaraAspectSpans, initEphemeris, mergeCalcSettings, transitSignSpans } from '@engine/index'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult, DashaPeriod, DashaTree } from '@shared/types'
import { ENGINE_CACHE, type EngineRequest } from '../../../src/renderer/src/instruments/kit/cache'
import { setView } from '../../../src/renderer/src/instruments/kit/bus'
import { standInText } from '../../../src/renderer/src/instruments/orrery/model'
import { defaultWindow, LABEL, lifeSpan, RIVER_ID, riverAsk, transitWindow, treeLevels, type RiverAsk, type RiverRef } from '../../../src/renderer/src/instruments/river/model'
import { cardLines, failedNote, rowName } from '../../../src/renderer/src/instruments/river/spoken'
import { expandRequest, flattenTree, periodId } from '../../../src/renderer/src/model/dasha'
import { candidateInput, dashaCandidateState, type DashaCandidateRow } from '../../../src/renderer/src/model/dashaCandidates'

type El = ReturnType<typeof createElement>
const SRC = '../../../src/renderer/src/'
/** 2026-12-11 00:00 UT: in seed Ketu's first mahādaśā, so the default window is that MD. */
const NOW = 2440587.5 + Date.UTC(2026, 11, 11) / 86400000
const X = 10
const REF: RiverRef = 'moon'
const SEC = 1 / 86400

/** The River's request builders (data.ts imports the Daśā components, so it is loaded at run time, as they are). */
interface Data {
  linksRequest: (api: JyotishApi, tabId: string, chart: RiverAsk, ref: RiverRef) => EngineRequest
  signSpansRequest: (api: JyotishApi, tabId: string, chart: RiverAsk, w: { start: number; end: number }) => EngineRequest
  aspectSpansRequest: (api: JyotishApi, tabId: string, chart: RiverAsk, body: 'Ju' | 'Sa', targetSign: number, w: { start: number; end: number }, mode: 'iast') => EngineRequest
  doubleTransitRequest: (api: JyotishApi, tabId: string, chart: RiverAsk, x: number, ref: RiverRef, w: { start: number; end: number }) => EngineRequest
  noteRiverTab: (natal: ChartResult, tabId: string) => void
}

/** The engine behind the bridge: each call answered by the engine's own function, as the main process answers it. */
const ok = <T,>(f: () => T): Promise<{ ok: true; value: T }> => Promise.resolve({ ok: true, value: f() })
const engine = {
  bhavaLinks: (r: Parameters<typeof bhavaLinks>[0]) => ok(() => bhavaLinks(r)),
  transitSignSpans: (r: Parameters<typeof transitSignSpans>[0]) => ok(() => transitSignSpans(r)),
  gocaraAspectSpans: (r: Parameters<typeof gocaraAspectSpans>[0]) => ok(() => gocaraAspectSpans(r)),
  doubleTransitSpans: (r: Parameters<typeof doubleTransitSpans>[0]) => ok(() => doubleTransitSpans(r)),
} as unknown as JyotishApi

let s: CalcSettings
let natal: ChartResult
let rows: DashaCandidateRow[]
let ketu: DashaCandidateRow
let D: Data

/** An unknown-time chart at New Delhi (E15-V02's place) on a date. */
function unknownChart(year: number, month: number, day: number): ChartResult {
  type V = { id: string; input: { place: { lat: number; lon: number; elevation: number; tz: string } } }
  const v = (JSON.parse(readFileSync(resolve('test/fixtures/external/E15.json'), 'utf8')) as { vectors: V[] }).vectors.find((q) => q.id === 'E15-V02')!
  const input: ChartInput = { name: 'E15-V02', dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place: { name: 'E15-V02', ...v.input.place }, timeMode: 'zone', timeKnown: false }
  return computeChart(input, s, { sensitivity: false })
}

beforeAll(async () => {
  initEphemeris(resolve('resources/ephe'))
  s = mergeCalcSettings({})
  natal = unknownChart(2025, 10, 8)
  const st = dashaCandidateState(natal, 'vimshottari')
  if (st.kind !== 'choose') throw new Error(st.kind)
  rows = st.rows
  ketu = rows.find((r) => r.working)!
  D = (await import(/* @vite-ignore */ SRC + 'instruments/river/data' + '.ts')) as Data
}, 60_000)

/** The engine's PDs of every AD of a tree (the treegrid's loader, `expandDasha`), as `childrenOf` gives them once loaded. */
function loadedKids(chart: ChartResult): (p: DashaPeriod) => DashaPeriod[] | undefined {
  const kids = new Map<string, DashaPeriod[]>()
  return (p) => {
    if (p.children) return p.children
    if (p.level !== 2) return undefined
    let k = kids.get(periodId(p))
    if (!k) {
      k = expandDasha(expandRequest(chart, p))
      kids.set(periodId(p), k)
    }
    return k
  }
}

/**
 * The River server-rendered under the working seed, as the Daśā view mounts it (`chart` the tab's own chart): its spoken
 * list (the drawing in words, its first line the svg's name) and its failure note. The drawing itself is measured on the
 * page, so it is not rendered here; the e2e reads it (dashas.mjs, the working seed's River).
 */
async function river(childrenOf: (p: DashaPeriod) => DashaPeriod[] | undefined): Promise<{ spoken: string[]; failed: string | null }> {
  const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as {
    AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
    NowProvider: (p: { fixedJd?: number; children: El }) => El
  }
  const { WorkspaceProvider } = (await import(/* @vite-ignore */ SRC + 'shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: El }) => El }
  const { BhavaRiver } = (await import(/* @vite-ignore */ SRC + 'instruments/river/BhavaRiver' + '.tsx')) as { BhavaRiver: (p: Record<string, unknown>) => El }
  const Dc = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as { dashaZone: (c: ChartResult) => unknown; birthAnchor: (c: ChartResult, t: DashaTree, z: unknown) => unknown }
  const tree = natal.dashas.vimshottari
  const zone = Dc.dashaZone(natal)
  const el = createElement(BhavaRiver, { chart: natal, natal, tabId: null, tree, childrenOf, load: async () => undefined, selected: null, onSelect: () => undefined, now: NOW, zone, birth: Dc.birthAnchor(natal, tree, zone), bodyRoom: null })
  const html = renderToStaticMarkup(createElement(AppProvider, { api: engine, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NowProvider, { fixedJd: NOW, children: createElement(WorkspaceProvider, { children: el }) }) }))
  const text = (h: string): string => h.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
  const list = /class="visually-hidden inst-spoken">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? ''
  const spoken = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]!))
  const failed = /<p class="br-failed t3" role="status">([\s\S]*?)<\/p>/.exec(html)?.[1]
  return { spoken, failed: failed === undefined ? null : text(failed) }
}

/** The window the River's gocara lanes ask for on its default view (the running MD at NOW, from birth). */
function laneWindow(): { start: number; end: number } {
  const tree = natal.dashas.vimshottari
  const [md] = treeLevels(tree, periodId)
  const life = lifeSpan(md)
  return transitWindow(defaultWindow(md, NOW), tree.jdBirthUt, life)!
}

describe('Bhāva River: the working-moment seed asks with a known time (C165)', () => {
  it('asks the seed’s birth with its time known, the working moment to the second; the engine refuses the tab’s unknown-time input for DA1, DA3 and GO3', () => {
    expect([natal.input.timeKnown, String(ketu.c.seedLord), ketu.at]).toEqual([false, 'Ke', natal.unknownTime!.workingJdUt])
    const ask = riverAsk(natal, natal, ketu)
    expect(ask.input.timeKnown).toBe(true)
    expect(ask.input.dateTime).toEqual({ year: 2025, month: 10, day: 8, hour: 12, minute: 0, second: 0 })
    expect(ask.settings).toBe(natal.settings)
    // the refusals the River met before C165 (its card said only `Link bodies could not be computed`)
    const unknown = { input: natal.input, settings: natal.settings }
    expect(() => bhavaLinks({ ...unknown, reference: REF })).toThrow(/bhavaLinks: the birth time is unknown/)
    expect(() => expandDashaWindow({ ...unknown, system: 'vimshottari', startJdUt: ketu.at, endJdUt: ketu.at + 1000, depth: 3 })).toThrow(/expandDashaWindow: the birth time is unknown/)
    expect(() => doubleTransitSpans({ ...unknown, x: X, reference: REF, variant: 'x', startJdUt: ketu.at, endJdUt: ketu.at + 1000 })).toThrow(/the Moon changes sign during the birth date/)
    // the asked birth is answered: X from Candra is Makara (vector above)
    expect(bhavaLinks({ ...ask, reference: REF }).houses[X - 1]!.sign).toBe(9)
    // every other seed's chart already has a known time, and is asked as it is
    for (const r of rows.filter((q) => !q.working)) {
      const cand = computeChart(candidateInput(natal, r.at), s, { sensitivity: false })
      expect(riverAsk(cand, natal, r)).toBe(cand)
    }
  })

  it('the Guru lane’s spans are the engine’s at the asked birth, as pyswisseph places Jupiter in Karka (within 10 min)', () => {
    const ask = riverAsk(natal, natal, ketu)
    const w = laneWindow()
    const go2 = gocaraAspectSpans({ ...ask, body: 'Ju', targetSign: 9, startJdUt: w.start, endJdUt: w.end })
    const ut = (y: number, m: number, d: number, h: number): number => 2440587.5 + Date.UTC(y, m - 1, d) / 86400000 + h / 24
    const want = [
      [ut(2025, 10, 18, 14.3), ut(2025, 12, 5, 11.93)],
      [ut(2026, 6, 1, 20.33), ut(2026, 10, 31, 6.54)],
    ]
    const seven = go2.aspect.filter((q) => q.nth === 7)
    for (const [a, b] of want) expect(seven.some((q) => Math.abs(q.start - a!) < 600 * SEC && Math.abs(q.end - b!) < 600 * SEC)).toBe(true)
  })

  it('under the working seed the River says its card, links, all-three row and gocara lanes from the engine’s answers to its known-time requests: nothing computing, nothing failed', async () => {
    const ask = riverAsk(natal, natal, ketu)
    const w = laneWindow()
    const reqs = [D.linksRequest(engine, 'none', ask, REF), D.signSpansRequest(engine, 'none', ask, w), D.aspectSpansRequest(engine, 'none', ask, 'Ju', 9, w, 'iast'), D.aspectSpansRequest(engine, 'none', ask, 'Sa', 9, w, 'iast'), D.doubleTransitRequest(engine, 'none', ask, X, REF, w)]
    for (const r of reqs) await ENGINE_CACHE.request(r)
    const r = await river(loadedKids(natal))
    expect(r.failed).toBeNull()
    expect(r.spoken[0]).toMatch(/ Daśā links to bhāva 10 from Candra: mahādaśā Ketu has no link to 10; /)
    expect(r.spoken.filter((l) => /computing|could not be computed/.test(l))).toEqual([])
    expect(r.spoken[1]).toMatch(/^Promise card: bhāva 10, Karma, Makara, the 10th from Candra: /)
    const ju = r.spoken.filter((l) => l.startsWith('Guru (Bṛhaspati) in gocara: '))
    expect(ju).toContain('Guru (Bṛhaspati) in gocara: in Karka, aspecting 10, the 7th sign from Guru (Bṛhaspati), 2025-10-18 to 2025-12-05.')
    expect(ju).toContain('Guru (Bṛhaspati) in gocara: in Karka, aspecting 10, the 7th sign from Guru (Bṛhaspati), 2026-06-02 to 2026-10-31.')
  })
})

describe('Bhāva River: a failed request is said and drawn as failed, never as running (C165)', () => {
  it('a refused DA1: its series and every series waiting on it say `could not be computed`, and the card’s note names every one by its spoken name, the Promise card included (C172(b))', async () => {
    const ask = riverAsk(natal, natal, ketu)
    // the cache emptied of the answers the test above gave, then DA1 refused
    ENGINE_CACHE.prune(new Set())
    const refused = { ...D.linksRequest(engine, 'none', ask, REF), run: () => Promise.reject(new Error('refused')) }
    await ENGINE_CACHE.request(refused).catch(() => undefined)
    expect(ENGINE_CACHE.entry(refused.key)?.status).toBe('failed')
    const r = await river(loadedKids(natal))
    const blocked = [LABEL.links, LABEL.stack, 'Guru (Bṛhaspati) in gocara', 'Śani in gocara']
    expect(r.spoken[0]).toContain('Daśā links to bhāva 10 from Candra: could not be computed.')
    for (const l of [LABEL.card, ...blocked]) expect(r.spoken).toContain(standInText(l, true))
    // the double transit's GO3, asked once DA1 has failed (it reads no X sign), is the one series still on its way
    expect(r.spoken.filter((l) => l.endsWith(': computing'))).toEqual([standInText(LABEL.both, false)])
    // the card's DA1 rows wait on DA1 alone here (no graha's sign is open over Ketu's span), held as `Link bodies` while
    // pending; failed, the note names them `Promise card`, as the spoken list does, never folded into `Link bodies`
    const named = [LABEL.links, LABEL.card, ...blocked.slice(1)]
    expect(r.failed).toBe(`${named.slice(0, -1).join(', ')} and ${named.at(-1)!} could not be computed; the daśā tree below is the engine's output.`)
    const said = r.spoken.filter((l) => l.endsWith(': could not be computed')).map((l) => l.slice(0, -': could not be computed'.length))
    expect([...said].sort()).toEqual([...named].sort())
  })

  it('the words: one series or several in the note, the card’s DA1 rows, the PD row’s name', () => {
    expect(failedNote([LABEL.links])).toBe("Link bodies could not be computed; the daśā tree below is the engine's output.")
    expect(failedNote([LABEL.links, LABEL.pd, LABEL.stack])).toBe("Link bodies, Pratyantardaśā row and All three levels could not be computed; the daśā tree below is the engine's output.")
    expect(cardLines('Promise card: bhāva 10.', [], null, LABEL.card, true)).toEqual(['Promise card: bhāva 10.', 'Promise card: could not be computed'])
    expect(rowName('PD', null, standInText(LABEL.pd, true))).toBe('PD row: Pratyantardaśā row: could not be computed')
  })

  it('the period inspector’s Link rows and the treegrid’s Link cells say a refused DA1 could not be computed, and computing only while it is on its way', async () => {
    const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
      NowProvider: (p: { fixedJd?: number; children: El }) => El
    }
    const { PeriodInspector } = (await import(/* @vite-ignore */ SRC + 'components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const Dc = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as { DashaTreeGrid: (p: Record<string, unknown>) => El; dashaZone: (c: ChartResult) => unknown }
    const wrap = (children: El): string => renderToStaticMarkup(createElement(AppProvider, { api: engine, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NowProvider, { fixedJd: NOW, children }) }))
    // the tab's lanes on Bhāva, its river noted for the inspector (data.ts `useRiverTab`)
    const at = (tab: string): string => {
      setView(tab, RIVER_ID, { segment: 'bhava' })
      D.noteRiverTab(natal, tab)
      const md = natal.dashas.vimshottari.periods.find((p) => !p.zeroLength && p.startJdUt <= NOW && NOW < p.endJdUt)!
      const h = wrap(createElement(PeriodInspector, { chart: natal, p: md }))
      return /data-sec="river-link"[\s\S]*?<dd[^>]*>([\s\S]*?)<\/dd>/.exec(h)?.[1] ?? ''
    }
    // on its way (nothing asked yet): computing
    expect(at('c165-pending')).toBe('<span class="t3">computing</span>')
    const refused = { ...D.linksRequest(engine, 'c165-failed', riverAsk(natal, natal, ketu), REF), run: () => Promise.reject(new Error('refused')) }
    await ENGINE_CACHE.request(refused).catch(() => undefined)
    expect(at('c165-failed')).toBe('<span class="t3">could not be computed</span>')
    // the treegrid's cell reads the same view of DA1
    const tree = natal.dashas.vimshottari
    const mds = flattenTree(tree, new Set(), (p) => p.children)
    const link = { x: X, ref: REF, jdBirth: tree.jdBirthUt, house: null, open: { ref: false, signs: [] }, at: null, unsure: null, opt: { shown: [], facts: null } }
    const grid = (failed: boolean): string[] =>
      [...wrap(createElement(Dc.DashaTreeGrid, { chart: natal, birthChart: natal, seed: null, tree, rows: mds, now: NOW, zone: Dc.dashaZone(natal), running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [], link: { ...link, failed } })).matchAll(/<td role="gridcell" class="c-link">([\s\S]*?)<\/td>/g)].map((m) => m[1]!)
    expect(mds.length).toBeGreaterThan(0)
    expect(grid(false)).toEqual(mds.map(() => '<span class="t3">computing</span>'))
    expect(grid(true)).toEqual(mds.map(() => '<span class="t3">could not be computed</span>'))
  })
})

describe('Bhāva River: the working seed’s PD row reads the tree’s own loader, the one request not asked at candidateInput (C172(a), IN-river §11.1)', () => {
  it('no birth in whole seconds gives the working moment’s tree again: on New Delhi 1987-08-23 the asked birth is 11:59:59 and DA3 there answers no AD of the tree, while the loader’s PDs tile the tree’s ADs', () => {
    const c = unknownChart(1987, 8, 23)
    const st = dashaCandidateState(c, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const w = st.rows.find((r) => r.working)!
    const ask = riverAsk(c, c, w)
    // the working moment's UT1 lies a fraction of a second before 12:00:00 UTC-clock time, and the input keeps whole seconds
    expect(ask.input.dateTime).toEqual({ year: 1987, month: 8, day: 23, hour: 11, minute: 59, second: 59 })
    const tree = c.dashas.vimshottari
    const ads = tree.periods.flatMap((p) => p.children ?? [])
    const ids = new Set(ads.map(periodId))
    const win = expandDashaWindow({ ...ask, system: 'vimshottari', startJdUt: tree.jdBirthUt, endJdUt: tree.jdBirthUt + 3000, depth: 3 })
    const got = win.flatMap((m) => m.children ?? []).map(periodId)
    expect(got.length).toBeGreaterThan(0)
    expect(got.filter((id) => ids.has(id))).toEqual([])
    // the loader asks with the tree's own birth: each AD's PDs run from its start to its end
    for (const a of ads.filter((p) => p.endJdUt > tree.jdBirthUt).slice(0, 6)) {
      const pds = expandDasha(expandRequest(c, a))
      expect([pds[0]!.startJdUt, pds.at(-1)!.endJdUt]).toEqual([a.startJdUt, a.endJdUt])
    }
  })
})
