/**
 * Yoga Figures, the rings phase (T1-09; docs/spec/redesign/IN-yoga.md; INSTRUMENTS-PORT §6.5 unit tests). Every chart
 * is the engine's own (computeChart): CHART1 of the design (Chennai, 23 Aug 1987 04:52 IST), the instrument states'
 * unknown-time and polar inputs (test/fixtures/instrument-states.json), and 1962-02-04 17:30 IST New Delhi (eight grahas
 * in Capricorn: the crowded cell the rev2 review found). The figure is the app's ChartView with its
 * `figure` overlay; its scenes are laid out on the bundled Inter advances (fixtures/interAdvances.ts), as the app
 * measures them, and held to the chart's own `verify()`.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { houseFrom } from '@shared/astro/houseFrom'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import type { ChartInput, ChartResult, DisplaySettings, PlanetId, YogaResultItem } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { buildScene, fallbackInk, ringable, ringOverhang, verifyScene, type InkOf, type Scene } from '../../../src/renderer/src/model/chartScene'
import { houseOfSign } from '../../../src/renderer/src/model/geometry'
import { chartKey, chartTokenSet, degreeText, focusFlags, NO_OPTIONAL_GROUPS } from '../../../src/renderer/src/model/labels'
import { signAbbr } from '../../../src/renderer/src/model/names'
import * as Y from '../../../src/renderer/src/model/yogas'
import {
  attachSince,
  CAPTION_MIN,
  CARD_CHROME,
  CHART_NAME,
  CHART_PAD,
  captionRungs,
  captionRuns,
  captionWidth,
  chartFigureLine,
  checkDisputes,
  checkRinged,
  DEVA_EM,
  dimmedOf,
  disputedTitle,
  disputesOf,
  EDGE_FLOOR,
  EDGE_MAX,
  figureLine,
  figurePlace,
  fitCaption,
  instanceWords,
  NOTHING_RINGED,
  RINGED_LABEL,
  ringedLine,
  ringOf,
  ROW_GAP,
  ruleTags,
  section11Of,
  SEG_H,
  spokenLines,
  statusRungs,
  type FaceMeasure,
} from '../../../src/renderer/src/instruments/yoga/model'
import { devaTW } from '../fixtures/devaAdvances'
import { interTW } from '../fixtures/interAdvances'

initEphemeris(resolve('resources/ephe'))

type El = ReturnType<typeof createElement>
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<'reference' | 'unknownTime' | 'polar', { input: ChartInput }>

/** CHART1 of the design (DESIGN §9), as the pre-port markup was rendered from it. */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: {
    name: 'Chennai',
    lat: 13 + 5 / 60 + 16 / 3600,
    lon: 80 + 16 / 60 + 42 / 3600,
    elevation: 6,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/** The rev2 review's crowded cell (IN-yoga §2): Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn and Ketu in Capricorn. */
const DELHI1962: ChartInput = {
  name: 'Delhi 1962',
  dateTime: { year: 1962, month: 2, day: 4, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
const c1 = computeChart(CHART1, mergeCalcSettings({}))
const unknown = computeChart(FIXTURE.unknownTime.input, mergeCalcSettings({}))
const polar = computeChart(FIXTURE.polar.input, mergeCalcSettings({}))
const delhi = computeChart(DELHI1962, mergeCalcSettings({}))
const CHARTS = [c1, unknown, polar, delhi] as const
const STYLES = ['north', 'south', 'east'] as const
/** The figure's edges at the sizes the e2e draws it (IN-yoga §1) and its floor and ceiling. */
const SIZES = [EDGE_FLOOR, 402, 522, EDGE_MAX] as const
const yogasOf = (c: ChartResult): YogaResultItem[] => c.yogas?.yogas ?? []
const item = (c: ChartResult, key: string): YogaResultItem => {
  const it = yogasOf(c).find((y) => y.key === key)
  if (!it) throw new Error(`no yoga ${key}`)
  return it
}

// ---------------------------------------------------------------------------------------------------- rendering

const VIEW = '../../../src/renderer/src/components/ChartView'
const STATE = '../../../src/renderer/src/state'
const CARD = '../../../src/renderer/src/instruments/yoga/YogaFigures'

/** Renders `node` inside the app's providers (display settings `display`, the tab's selection `sel`) at DPR 2. */
async function markup(node: El, display: DisplaySettings = DEFAULT_DISPLAY_SETTINGS, sel: unknown = null): Promise<string> {
  const st = (await import(/* @vite-ignore */ STATE + '.tsx')) as {
    AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
    SelectionProvider: (p: { value: unknown; children: El }) => El
  }
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  try {
    return renderToStaticMarkup(
      createElement(st.AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
        children: createElement(st.SelectionProvider, {
          value: sel,
          children: node,
        }),
      }),
    )
  } finally {
    vi.unstubAllGlobals()
  }
}

async function chartView(props: Record<string, unknown>): Promise<El> {
  const { ChartView } = (await import(/* @vite-ignore */ VIEW + '.tsx')) as {
    ChartView: (p: Record<string, unknown>) => El
  }
  return createElement(ChartView, props)
}

async function card(chart: ChartResult, it: YogaResultItem, s = 402): Promise<El> {
  const { YogaFigures } = (await import(/* @vite-ignore */ CARD + '.tsx')) as {
    YogaFigures: (p: { chart: ChartResult; item: YogaResultItem; s: number; companionWhere: string }) => El
  }
  return createElement(YogaFigures, { chart, item: it, s, companionWhere: 'under Conditions' })
}

/**
 * The natal tokens a figure's markup draws: ringed (`g.lbl.sel`, its ring shown), dimmed (`tk dim`), the ring boxes
 * (`pill-sel ring`, every ring-able token's), any other pill, and each abbreviation's place.
 */
function drawn(html: string): {
  ringed: string[]
  dimmed: string[]
  pills: Record<string, string>
  plain: string[]
  texts: Record<string, string>
} {
  const ringed: string[] = []
  const dimmed: string[] = []
  const pills: Record<string, string> = {}
  const plain: string[] = []
  const texts: Record<string, string> = {}
  for (const m of html.matchAll(/<g class="lbl( sel)?" data-kind="natal" data-point="(\w+)" data-id="\w+" data-sign="\d+">(.*?)<\/g>/g)) {
    const [, sel, id, body] = m as unknown as [string, string | undefined, string, string]
    const pill = /<rect class="pill-sel ring" ([^>]*)>/.exec(body)
    if (/<rect class="pill-sel" /.test(body)) plain.push(id)
    if (sel) ringed.push(id)
    if (pill) pills[id] = pill[1]!
    if (/class="lbl-text tk dim"/.test(body)) dimmed.push(id)
    texts[id] = /<text class="lbl-text tk[^"]*" (x="[^"]*" y="[^"]*")/.exec(body)?.[1] ?? ''
  }
  return { ringed: ringed.sort(), dimmed: dimmed.sort(), pills, plain, texts }
}

// ---------------------------------------------------------------------------------------------------- the scene

/** The Devanagari label script (the state coverage's `labels=hi`). */
const HI_DISPLAY: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' } }
/**
 * The sidebearings of the chart's Devanagari runs at 600, per em (lsb, rsb: negative where the ink reaches past the
 * advance), measured in Electron's Chromium on the bundled Noto Sans Devanagari as ChartView measures its ink (canvas
 * `measureText`: lsb = −actualBoundingBoxLeft, rsb = width − actualBoundingBoxRight) at 10 to 16 px, the same per em at
 * every size to 0.001 (2026-12-11, the S13 fix-2 e2e probe). The headline runs 0.014–0.015 em past the advance on the
 * right of every run, ū's hook 0.13 em (सू), ṛ 0.036 (बृ); no run reaches past its left edge. Top and foot are the faces'
 * proportions (`fallbackInk`), which the same probe matched (0.622 / 0.632 headline, 0.841–0.896 with a sign above,
 * 0.268–0.277 under a hanging sign).
 */
const DEVA_SIDEBEARINGS: Readonly<Record<string, readonly [number, number]>> = {
  सू: [0, -0.13], चं: [0, -0.014], मं: [0, -0.015], बु: [0, -0.014], गु: [0, -0.014], बृ: [0, -0.036], शु: [0.025, -0.014],
  श: [0.025, -0.014], रा: [0, -0.014], के: [0, -0.015], ल: [0, -0.015], व: [0, -0.014], अ: [0.027, -0.015], वअ: [0, -0.015],
}
/** The chart's ink under Devanagari labels: `fallbackInk` with the measured sidebearings of each Devanagari run. */
const devaInk: InkOf = (text, size) => {
  const sb = DEVA_SIDEBEARINGS[text]
  return sb ? { ...fallbackInk(text, size), lsb: sb[0] * size, rsb: sb[1] * size } : fallbackInk(text, size)
}

/**
 * The D1 scene ChartView draws for the figure ringing `ring` (ChartView's figure flags: no mark of the focus), in the
 * label script `script`: its abbreviations and marker letters, measured on Inter or the measured Noto Sans Devanagari
 * advances (fixtures/devaAdvances.ts). The Latin scene adds the fixed signs' labels (`fixedSign.showSignLabels`, off
 * by default; South's furniture then takes more of each cell); the Devanagari scene draws the default, the fixture
 * holding no Devanagari sign abbreviation.
 */
function figureScene(chart: ChartResult, ring: readonly string[] | null, style: (typeof STYLES)[number], s: number, dpr = 2, script: 'en' | 'hi' = 'en', ink?: InkOf): Scene {
  const set = chartTokenSet(chart, 'D1', 'lagna', script === 'hi' ? HI_DISPLAY : DEFAULT_DISPLAY_SETTINGS, NO_OPTIONAL_GROUPS, null)
  if (!set) throw new Error('no D1')
  const f = focusFlags(chart, set, null, {
    kind: 'graha',
    grades: 'full-only',
    on: true,
  })
  const rs = ring ? new Set(ring) : null
  const dim = rs && rs.size ? new Set(set.tokens.filter((t) => t.kind === 'natal' && !t.as && t.point !== null && !rs.has(t.id)).map((t) => t.id)) : new Set<string>()
  return buildScene({
    style,
    s,
    pad: 1,
    dpr,
    dark: true,
    set,
    focus: rs ? { focusSign: null, hatchSigns: [], sel: null, dim } : f,
    extraHatch: [],
    lit: [],
    hoverHatch: new Map(),
    kbdSign: null,
    southVariant: 'regular',
    southLagnaMarker: 'corner-slash',
    signLabels: script === 'en',
    frame: true,
    lagnaLordUnderline: true,
    moonRing: true,
    centre:
      style === 'north'
        ? null
        : {
            key: chartKey(set.varga, set.from, DEFAULT_DISPLAY_SETTINGS),
            iast: 'Rāśi',
            deva: null,
            lagna: 'Lagna',
          },
    // the figure draws no degrees (ChartView's figure, IN-yoga §2), and the plain chart it is held to is drawn so too
    detailCap: 'none',
    order: 'longitude',
    markerLetters: script === 'hi' ? { R: 'व', C: 'अ' } : { R: 'R', C: 'C' },
    degText: (deg, d) => degreeText(deg, d, 'latin'),
    signAbbr: (sign) => signAbbr(sign - 1, script),
    numeral: (n) => String(n),
    numbers: null,
    bands: null,
    tw: script === 'hi' ? devaTW : interTW,
    ...(ink ? { ink } : {}),
    ...(rs ? { ring: rs } : {}),
  })
}

/** Every ring set the tests draw: each yoga's participants on the chart, all nine, and each cell's grahas together. */
function ringSets(chart: ChartResult): string[][] {
  const sets = new Map<string, string[]>()
  const add = (r: readonly string[]): void => void sets.set([...r].sort().join(' '), [...r])
  for (const y of yogasOf(chart)) add(ringOf(y).ring)
  add(PLANET_IDS)
  for (let s = 0; s < 12; s++) add(PLANET_IDS.filter((p) => chart.bodies[p].sign === s))
  return [...sets.values()].filter((r) => r.length > 0)
}

// ---------------------------------------------------------------------------------------------------- tests

describe('the overlay on the app chart (IN-yoga §2)', () => {
  // The pre-port build's markup of ChartView on CHART1 (s.13 scratch capture before chartScene.ts and ChartView.tsx
  // were touched): North, South and East at 324 and 270, with no selection, the Moon selected and house 4 selected.
  const PRE_PORT: Readonly<Record<string, string>> = {
    'north 324 none': 'fd7dca22c23ea8995467ba15aa9b15bb14ecff74efc00844cae33c828c6438c2',
    'north 324 graha': '3a4a1e33a7ea751b3ab8ebb26ee043f152a374e60f20acc9f1c6a4983e27d66c',
    'north 324 house': 'cb8b57fba8ea7e57e7766daff5a08ff5c029d77099b8576e83dcdf9851c2eacb',
    'north 270 none': 'b27faae1c64f364baaabc7dc422a55e583927cd03ba4e7ef4df444e94823023c',
    'north 270 graha': '9bb0f0e5f0f68569d38c84ee0c4bf0418410979d3d93180e6af71ef9937404b3',
    'north 270 house': 'f12401bf5c56c1077dfebbcf7ec073dccd599850dabeb3e238b4292edf86ce52',
    'south 324 none': '54a092dc640ecb4c059b403d287665d39c691270caab1b5cdbaf716d50995cd6',
    'south 324 graha': '3b5c39ec076c01dac3992ee723c35a482718cb0bc15987053296eb1e87c21196',
    'south 324 house': 'b5352053e6a6220d8bdd876eecb1f370db7a7a5c5d4abb33c6e91899cc35a3e5',
    'south 270 none': '8a276fde04a18b69b42ca854c6b293bb74de1ef15e8bb21b9da129e74102d7d3',
    'south 270 graha': '2ce369fb9e6f8aa8fbccff5885f347aa237c09a47a792b4ded9ac15a20cef11a',
    'south 270 house': 'c645590f305a054425ebdd24ba75466020d3ef57993a889a1a9cd98577e335d9',
    'east 324 none': '10a89a05dd7e8ec9c69cd5877bebc23cb00a1e23404944cd19f7f37b9c4fa02a',
    'east 324 graha': 'd61d691959f0cb8fb28e15b18b47ffea6866a41e97f04ecc503b24487c7b4d4d',
    'east 324 house': '642a46f72f1c3e7823a94b874eb942bcb9f96141faaaf80f8b961a6bf01cef86',
    'east 270 none': '6dff0bdc0501f4485d596bd33861d82531ca8a43eaae336dcdf712ab4c751a9d',
    'east 270 graha': '3b122ac28345354a036da848de0c5908ca5ddd7b46fd83efeae3c345d050b3df',
    'east 270 house': 'af574b6b54c3e1e7eee80e805db11a350df31406cab1354f727c7abad3179657',
  }

  it('without a figure, ChartView renders the pre-port markup byte for byte (3 styles × 2 sizes × 3 selections)', async () => {
    const sels = {
      none: null,
      graha: { kind: 'graha', code: 'Mo' },
      house: { kind: 'house', h: 4, chartId: 'yo-reg', lagnaSign: 4 },
    }
    const got: Record<string, string> = {}
    for (const style of STYLES)
      for (const s of [324, 270])
        for (const [name, sel] of Object.entries(sels)) {
          const html = await markup(
            await chartView({
              chart: c1,
              varga: 'D1',
              chartId: 'yo-reg',
              title: 'D1 Rāśi',
              size: s,
            }),
            { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
            sel,
          )
          got[`${style} ${s} ${name}`] = createHash('sha256').update(html).digest('hex')
        }
    expect(got).toEqual(PRE_PORT)
  })

  it('T-COUNT: the figure shows exactly the participants’ rings and dims every other natal graha, As never, for every yoga; every graha carries its ring, no focus pill (3 styles × 4 sizes)', async () => {
    for (const style of STYLES)
      for (const s of SIZES)
        for (const y of yogasOf(c1)) {
          const { ring } = ringOf(y)
          const html = await markup(
            await chartView({
              chart: c1,
              varga: 'D1',
              chartId: 'yo-fig',
              title: 'D1 Rāśi',
              size: s,
              table: false,
              figure: { ring, spoken: chartFigureLine(y, ring, 'ringed') },
            }),
            { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
          )
          const d = drawn(html)
          const at = `${style} ${s} ${y.key}`
          expect(d.ringed, at).toEqual([...ring].sort())
          expect(Object.keys(d.pills).sort(), at).toEqual([...PLANET_IDS].sort())
          expect(d.plain, at).toEqual([])
          expect(d.dimmed, at).toEqual(dimmedOf(ring).sort())
          expect(d.dimmed.includes('As'), at).toBe(false)
          expect(html, at).toContain(`data-figure="${ring.join(' ')}"`)
        }
  })

  it('R10: a graha’s ring is the same whichever yoga rings it, and no token moves between yogas', async () => {
    for (const style of STYLES)
      for (const s of SIZES) {
        const pill: Record<string, string> = {}
        let texts: Record<string, string> | null = null
        for (const ring of ringSets(c1)) {
          const d = drawn(
            await markup(
              await chartView({
                chart: c1,
                varga: 'D1',
                chartId: 'yo-fig',
                title: 'D1 Rāśi',
                size: s,
                table: false,
                figure: { ring, spoken: '' },
              }),
              { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
            ),
          )
          texts ??= d.texts
          expect(d.texts, `${style} ${s} ${ring.join(' ')}`).toEqual(texts)
          for (const [id, box] of Object.entries(d.pills)) {
            pill[id] ??= box
            expect(box, `${style} ${s} ${id} in ${ring.join(' ')}`).toBe(pill[id])
          }
        }
      }
  })

  it('verify() holds every ring set, two or more ringed grahas in a cell included (3 styles × 4 edges × DPR 1 and 2; CHART1, unknown time, polar, Delhi 1962)', () => {
    for (const chart of CHARTS)
      for (const ring of ringSets(chart))
        for (const style of STYLES)
          for (const s of SIZES)
            for (const dpr of [1, 2]) {
              const sc = figureScene(chart, ring, style, s, dpr)
              const at = `${chart.input.name} ${style} ${s} dpr ${dpr} ring ${ring.join(' ')}`
              expect(verifyScene(sc.audit), at).toEqual([])
              const natal = sc.tokens.filter((t) => t.kind === 'natal')
              expect(
                natal
                  .filter((t) => t.sel && t.pill)
                  .map((t) => t.id)
                  .sort(),
                at,
              ).toEqual([...ring].filter((p) => natal.some((t) => t.id === p && ringable(t))).sort())
              // every ring-able token's ring is drawn and audited, whatever the set
              expect(sc.audit.regions.flatMap((r) => r.rings ?? []).length, at).toBe(natal.filter(ringable).length)
            }
  })

  // Every edge the figure is drawn at (IN-yoga §1: EDGE_FLOOR to EDGE_MAX). Every ring-able token carries its ring and
  // the packing is the same whatever is ringed (R10, the test above and the next), so verify() of one scene checks every
  // ring against the other ink and each pair of rings: every ring set's case. The packing against the empty ring set
  // and the plain chart's chips are held at the e2e's edges.
  it('verify() holds every ring at every integer edge from the floor to the ceiling (Latin labels, and Devanagari labels on their measured ink × 3 styles × DPR 1 and 2; CHART1, unknown time, polar, Delhi 1962)', () => {
    const chips = (sc: Scene): string[] =>
      verifyScene(sc.audit)
        .filter((x) => x.includes('overflow chip'))
        .map((x) => x.replace(/^D1 \w+ s=\d+: /, ''))
    const where = (sc: Scene): Record<string, string> => Object.fromEntries(sc.tokens.map((t) => [t.id, `${t.abbr.x} ${t.base}`]))
    let n = 0
    for (const script of ['en', 'hi'] as const)
      for (const chart of CHARTS)
        for (const style of STYLES)
          for (let s = EDGE_FLOOR; s <= EDGE_MAX; s++)
            for (const dpr of [1, 2]) {
              const at = `${script} ${chart.input.name} ${style} ${s} dpr ${dpr}`
              const ink = script === 'hi' ? devaInk : undefined
              const all = figureScene(chart, PLANET_IDS, style, s, dpr, script, ink)
              expect(verifyScene(all.audit), at).toEqual([])
              if ((SIZES as readonly number[]).includes(s)) {
                const none = figureScene(chart, [], style, s, dpr, script, ink)
                expect(where(all), at).toEqual(where(none))
                expect(chips(none), at).toEqual(chips(figureScene(chart, null, style, s, dpr, script, ink)))
              }
              n++
            }
    expect(n).toBe(2 * CHARTS.length * 3 * (EDGE_MAX - EDGE_FLOOR + 1) * 2)
  }, 600_000)

  it('the rev2 crowded cell: eight grahas in Capricorn hold their rings in every style at the floor, and a pixel under it South’s touch under Devanagari labels (the floor is the sweep’s)', () => {
    const cap = PLANET_IDS.filter((p) => delhi.bodies[p].sign === delhi.bodies.Su.sign)
    expect(cap.sort()).toEqual(['Ju', 'Ke', 'Ma', 'Me', 'Mo', 'Sa', 'Su', 'Ve'])
    for (const script of ['en', 'hi'] as const)
      for (const style of STYLES) for (const dpr of [1, 2]) expect(verifyScene(figureScene(delhi, PLANET_IDS, style, EDGE_FLOOR, dpr, script, script === 'hi' ? devaInk : undefined).audit), `${script} ${style} ${dpr}`).toEqual([])
    const under = [1, 2].flatMap((dpr) => verifyScene(figureScene(delhi, PLANET_IDS, 'south', EDGE_FLOOR - 1, dpr, 'hi', devaInk).audit))
    expect(under.some((x) => /rings of \w+ and \w+ touch/.test(x))).toBe(true)
  })

  it('ink that reaches past its advance (Devanagari ū, the headline) widens the figure’s gaps and room by the chart’s own overhang, so two rings keep RING_SEP', () => {
    // rev2 fix e2e: under Devanagari labels in North at s = 402 the rings of Su and Ma stood 0.56 px into each other, and
    // Ve's and Su's, Ma's and Me's 0.85 px apart: the packer spaced the tokens by their advances, which सू's ū (0.13 em)
    // and every run's headline (0.015 em) reach past; the faces' proportions (`fallbackInk`) take no sidebearing
    const set = chartTokenSet(c1, 'D1', 'lagna', HI_DISPLAY, NO_OPTIONAL_GROUPS, null)
    const en = chartTokenSet(c1, 'D1', 'lagna', DEFAULT_DISPLAY_SETTINGS, NO_OPTIONAL_GROUPS, null)
    if (!set || !en) throw new Error('no D1')
    const z = { ab: 16, mk: 11 }
    const over = ringOverhang(set.tokens, z, ['व', 'अ', 'वअ'], devaInk)
    expect(over.left).toBe(0)
    expect(over.right).toBeCloseTo(0.13 * 16, 9)
    expect(ringOverhang(en.tokens, z, ['R', 'C', 'RC'], (t, sz) => fallbackInk(t, sz))).toEqual({ left: 0, right: 0 })
    for (const style of STYLES)
      for (const s of SIZES)
        for (const dpr of [1, 2]) {
          const sc = figureScene(c1, PLANET_IDS, style, s, dpr, 'hi', devaInk)
          expect(verifyScene(sc.audit), `${style} ${s} dpr ${dpr}`).toEqual([])
          // the overhang is the chart's, never the ring set's: no token moves between yogas
          expect(figureScene(c1, [], style, s, dpr, 'hi', devaInk).tokens.map((t) => `${t.id} ${t.abbr.x} ${t.base}`)).toEqual(sc.tokens.map((t) => `${t.id} ${t.abbr.x} ${t.base}`))
        }
  })

  it('the overlay stays under T1-09’s 200 nodes: at most five per ring-able graha (its ring and, dark, its halo), whatever is ringed', async () => {
    for (const style of STYLES) {
      const count = (h: string): number => (h.match(/<[a-z]/g) ?? []).length
      const plain = await markup(
        await chartView({
          chart: c1,
          varga: 'D1',
          chartId: 'yo-fig',
          title: 'D1 Rāśi',
          size: 324,
          table: false,
        }),
        { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
      )
      const fig = async (ring: readonly PlanetId[]): Promise<string> =>
        markup(
          await chartView({
            chart: c1,
            varga: 'D1',
            chartId: 'yo-fig',
            title: 'D1 Rāśi',
            size: 324,
            table: false,
            figure: { ring, spoken: 'Figure.' },
          }),
          { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
        )
      const all = await fig(PLANET_IDS)
      const added = count(all) - count(plain)
      expect(added, style).toBeLessThanOrEqual(5 * PLANET_IDS.length + 1)
      expect(added, style).toBeLessThan(200)
      // the rings are drawn whatever is ringed (the cross-fade's outgoing rings): the same nodes with none ringed
      expect(count(await fig([])), style).toBe(count(all))
    }
  })

  it('a house holding ringed grahas says so in its hit, and the chart’s spoken list ends with the figure', async () => {
    const y = item(c1, 'sunapha')
    const { ring, reason } = ringOf(y)
    const html = await markup(
      await chartView({
        chart: c1,
        varga: 'D1',
        chartId: 'yo-fig',
        title: 'D1 Rāśi',
        size: 324,
        table: false,
        figure: { ring, spoken: chartFigureLine(y, ring, reason) },
      }),
    )
    expect(html).toContain('; ringed: Mars, Mercury, Venus"')
    expect(html).toContain('<li>Figure: Sunapha, present; ringed: Moon, Mars, Mercury, Venus; every other graha dimmed.</li></ol>')
    // S2's host check: no text outside its notes holds two sentences
    for (const y2 of yogasOf(c1)) {
      const r = ringOf(y2)
      expect(chartFigureLine(y2, r.ring, r.reason), y2.key).not.toMatch(/[.!?]\s+[A-Z]/)
    }
  })

  it('in the figure, the chart’s title and house lines carry their IAST runs’ lang, and the house lines the numerals in force (IN-yoga §5)', async () => {
    const y = item(c1, 'sunapha')
    const { ring, reason } = ringOf(y)
    const draw = async (numerals: 'latin' | 'devanagari', figure: boolean): Promise<string> =>
      markup(
        await chartView({
          chart: c1,
          varga: 'D1',
          chartId: 'yo-fig',
          title: CHART_NAME,
          size: 324,
          table: false,
          ...(figure ? { figure: { ring, spoken: chartFigureLine(y, ring, reason) } } : {}),
        }),
        { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } },
      )
    const latin = await draw('latin', true)
    expect(latin).toContain('<title lang="sa-Latn">Rāśi</title>')
    expect(latin).toMatch(/<li>House 2, <span lang="sa-Latn">Siṃha<\/span> \(Leo\), lord Sun in house 2;/)
    const deva = await draw('devanagari', true)
    expect(deva).toMatch(/<li>House २, <span lang="sa-Latn">Siṃha<\/span> \(Leo\), lord Sun in house २;/)
    const lines = [...deva.matchAll(/<li>(House .*?)<\/li>/g)].map((m) => m[1]!.replace(/<[^>]*>/g, ''))
    expect(lines).toHaveLength(12)
    for (const l of lines) expect(l, l).not.toMatch(/[0-9]/)
    // without a figure the chart is the pre-port chart (the hashes above): no lang on its title, Latin digits
    const plain = await draw('devanagari', false)
    expect(plain).toContain('<title>Rāśi</title>')
    expect(plain).toMatch(/<li>House 2, Siṃha \(Leo\), lord Sun in house 2;/)
  })

  it('the figure draws no bhāva wash (h-rel, h-lit: the lit bhāvas’ of 2A-3), whatever the focus, for every yoga (3 styles)', async () => {
    const focuses = {
      none: null,
      graha: { kind: 'graha', code: 'Ju' },
      house: { kind: 'house', h: 4, chartId: 'yo-fig', lagnaSign: 4 },
    }
    for (const style of STYLES)
      for (const [name, sel] of Object.entries(focuses))
        for (const y of yogasOf(c1)) {
          const { ring, reason } = ringOf(y)
          const html = await markup(
            await chartView({
              chart: c1,
              varga: 'D1',
              chartId: 'yo-fig',
              title: CHART_NAME,
              size: 324,
              table: false,
              figure: { ring, spoken: chartFigureLine(y, ring, reason) },
            }),
            { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
            sel,
          )
          expect(html, `${style} ${name} ${y.key}`).not.toMatch(/class="h-(rel|lit)"/)
        }
    // the same focus on the plain chart does draw its wash: the test reads the class the chart uses
    const plain = await markup(await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: CHART_NAME, size: 324, table: false }), DEFAULT_DISPLAY_SETTINGS, focuses.house)
    expect(plain).toMatch(/class="h-rel"/)
  })
})

describe('checks and the rule line (IN-yoga §3)', () => {
  it('T-FAIL: a participant the chart’s bodies lack fails “ringed = engine” and withholds the drawing, the companion named where it stands', async () => {
    const y = item(c1, 'amala')
    expect(checkRinged(y, c1, null)).toMatchObject({ ok: true, label: RINGED_LABEL })
    expect(RINGED_LABEL).toBe('ringed = engine')
    const bodies = { ...c1.bodies } as Partial<ChartResult['bodies']>
    delete bodies.Ju
    const broken = { ...c1, bodies } as ChartResult
    const c = checkRinged(y, broken, null)!
    expect(c).toMatchObject({ ok: false, name: 'participants', text: 'ringed = engine: fails' })
    expect(c.withheldText).toBe("participant Ju is not a graha of this chart's bodies, so the chart cannot ring it")
    expect(checkRinged({ participants: ['Xx' as PlanetId], present: true, applicable: true }, c1, null)?.ok).toBe(false)
    const html = await markup(await card(broken, y))
    expect(html).toContain('data-withheld="participants"')
    expect(html).toContain("Instrument withheld: participant Ju is not a graha of this chart&#x27;s bodies, so the chart cannot ring it. The table under Conditions is the engine&#x27;s output.")
    expect(html).not.toContain('<figure class="chart')
  })

  it('“ringed = engine” holds the rings the chart drew to the engine’s participants, and stands aside where the birth time decides them', () => {
    const y = item(c1, 'amala')
    expect(y.participants).toEqual(['Ju'])
    expect(checkRinged(y, c1, ['Ju'])?.ok).toBe(true)
    expect(checkRinged(y, c1, ['Ju', 'Mo'])).toMatchObject({ ok: false, withheldText: "the chart ringed Ju, Mo, the engine's participants are Ju" })
    expect(checkRinged(y, c1, [])).toMatchObject({ ok: false, withheldText: "the chart ringed no graha, the engine's participants are Ju" })
    // an absent yoga: the engine names none, and none drawn holds
    const absent = yogasOf(c1).find((i) => !i.present)!
    expect(checkRinged(absent, c1, [])?.ok).toBe(true)
    // the participants vary with the birth time: nothing is ringed, so no check mark vouches for them
    const vary = { participants: ['Mo', 'Ju'] as PlanetId[], present: true, applicable: 'undetermined' as const, presenceVaries: true, participantsVary: true }
    expect(checkRinged(vary, c1, [])).toBeNull()
    for (const v of yogasOf(unknown).filter((i) => Y.participantsVary(i))) expect(checkRinged(v, unknown, []), v.key).toBeNull()
  })

  it('S13-A3: the rule line gains [disputed] when a yogas section 11 DISPUTED decision shapes the rule, and the checks add “disputes named ✓”', async () => {
    const g = item(c1, 'gajakesari')
    const readings = disputesOf(g)
    expect(readings.map((r) => r.q)).toEqual(['Q20', 'Q5'])
    const title = disputedTitle(g, readings)
    expect(title.startsWith('Disputed, yogas section 11 Q20 and Q5. In force: ')).toBe(true)
    const tags = ruleTags(g, readings)
    // plain spaces: the citation stays one text the host's checks read (yogas.css sets the tag on one line)
    expect(tags.map((t) => t.text)).toEqual(['rule BPHS 36.3', 'disputed'])
    expect(tags.at(-1)).toMatchObject({ kind: 'variant', title })
    expect(checkDisputes(g, readings, title)).toMatchObject({
      ok: true,
      label: 'disputes named',
      text: 'disputes named: holds',
    })
    // the check is held to yogas §11's own table, not to the readings: an id the title leaves out, a §11 row with no
    // reading, and a reading §11 does not list each fail it
    expect(checkDisputes(g, readings, 'Disputed, yogas section 11 Q20.')).toMatchObject({ ok: false, withheldText: 'the tag does not name Q5' })
    expect(checkDisputes(g, readings.slice(0, 1), title)).toMatchObject({ ok: false, withheldText: 'yogas section 11 Q5 has no reading here' })
    expect(checkDisputes(g, [...readings, { q: 'Q4', parts: [] }], `${title} Q4`)).toMatchObject({ ok: false, withheldText: 'the reading Q4 is not a yogas section 11 dispute of this rule' })
    expect(checkDisputes({ id: 'gajakesari', ruleVariant: 'moon-kendra' }, readings, title).ok).toBe(false)
    const html = await markup(await card(c1, g))
    expect(html).toContain('>disputed</span>')
    expect(html).toMatch(/disputes named/)
    // no engine id and no catalogue tag on the rule line (IN-yoga §3)
    expect(html).not.toMatch(/core@1|catalogue/)
    // Sunaphā: no S2 §6.8 reading and no yogas §11 row, so neither the tag nor the check
    const sun = item(c1, 'sunapha')
    expect(disputesOf(sun)).toEqual([])
    expect(section11Of(sun)).toEqual([])
    expect(ruleTags(sun, [])).toEqual([])
    const plain = await markup(await card(c1, sun))
    expect(plain).not.toContain('>disputed</span>')
    expect(plain).not.toMatch(/disputes named/)
    expect(plain).toMatch(/ringed = engine/)
  })

  it('every disputed reading carries its yogas section 11 id (S2 §6.8’s Q column), and every Q is DISPUTED in yogas §11', () => {
    const spec = readFileSync(resolve('docs/spec/yogas.md'), 'utf8')
    const ids: [string, string, string[]][] = [
      ['mahapurusha.hamsa', 'bphs-75.1', ['Q7']],
      ['viparita.harsha', 'pd-6.57', ['Q3', 'Q18']],
      ['gajakesari', 'bphs-36.3', ['Q20', 'Q5']],
      ['gajakesari', 'moon-kendra', ['Q20']],
      ['kemadruma', 'bphs-37.11', ['Q21', 'Q6']],
      ['kemadruma', 'bj-13.3', ['Q21']],
      ['adhi', 'adhi.all-benefics-in-6-7-8', ['Q10']],
      ['amala', 'bphs-36.5', ['Q15', 'Q9']],
      ['chandraMangala', 'raman-6', ['Q12']],
      ['budhaditya', 'raman-24', ['Q13']],
      ['raja', 'kt-association', ['Q1', 'Q22', 'Q23']],
      ['neechabhanga', 'bphs-28', ['Q11', 'Q19']],
    ]
    for (const [id, ruleVariant, qs] of ids) {
      expect(
        Y.ruleDisputes({ id, ruleVariant }).map((r) => r.q),
        id,
      ).toEqual(qs)
      expect(section11Of({ id, ruleVariant }).sort(), `${id} ${ruleVariant}: the figure's own §11 table`).toEqual([...qs].sort())
      for (const q of qs) expect(spec, `${q} in yogas §11`).toMatch(new RegExp(`^\\| ${q} \\|[^\\n]*\\| \\*\\*DISPUTED\\*\\*`, 'm'))
    }
    // every DISPUTED row of yogas §11 is in the figure's table for some yoga, and no other row is
    const disputed = [...spec.matchAll(/^\| (Q\d+) \|[^\n]*\| \*\*DISPUTED\*\*/gm)].map((m) => m[1]!)
    const tabled = new Set(ids.flatMap(([id, ruleVariant]) => section11Of({ id, ruleVariant })))
    expect([...tabled].sort()).toEqual([...new Set(disputed)].sort())
    // every yoga of the three charts: its readings are exactly the table's (the check holds on every item the app draws)
    for (const chart of [c1, unknown, polar])
      for (const y of yogasOf(chart)) {
        const r = disputesOf(y)
        if (r.length || section11Of(y).length) expect(checkDisputes(y, r, disputedTitle(y, r)).ok, y.key).toBe(true)
      }
  })
})

describe('the caption and the card (IN-yoga §1, §4, §5)', () => {
  it('S13-A2: captions fit by fractional measure: a rung 0.1 px wider than its room is replaced, never cut', () => {
    const rungs = {
      name: ['Rāja Ma–Ve', 'Rāja'],
      status: ['Present', 'Present'],
      ringed: ['Ringed: Mars, Venus', 'Ringed: Ma, Ve'],
    }
    // a measure that gives every Latin glyph 6.95 px and every Devanagari one 9 px at 12 px (scaled by size)
    const m: FaceMeasure = (t, px, _w, deva) => [...t].length * (deva ? 9 : 6.95) * (px / 12)
    const w = captionWidth('Ringed: Mars, Venus', 12, 400, m)
    expect(w).toBeCloseTo(19 * 6.95, 9)
    expect(fitCaption(rungs, w, m).ringed).toBe(0)
    expect(fitCaption(rungs, w - 0.1, m).ringed).toBe(1)
    expect(fitCaption(rungs, 0, m)).toEqual({
      name: -1,
      status: -1,
      ringed: -1,
    })
    expect(fitCaption(rungs, null, m)).toEqual({
      name: 0,
      status: 0,
      ringed: 0,
    })
    // a Devanagari run is measured in its own face at 1.1 em (base.css [lang='sa-Deva'])
    expect(captionRuns('Ringed: चन्द्र, गुरु')).toEqual([
      { text: 'Ringed: ', deva: false },
      { text: 'चन्द्र', deva: true },
      { text: ', ', deva: false },
      { text: 'गुरु', deva: true },
    ])
    expect(captionWidth('राज मङ्गल–शुक्र', 13, 600, m)).toBeCloseTo([...'राज मङ्गल–शुक्र'].length * 9 * ((13 * DEVA_EM) / 12), 9)
  })

  it('S13-A1: the segment and the edge from the row’s measured height and column 2’s width (IN-yoga §1), one rule at every size', () => {
    // the rows measured on the reference chart with the Varga-Lagna banner: 644 at 1440 × 900, 544 at 1280 × 800;
    // column 2's inner width 772 − 32 and 652 − 32
    const byHeight = (fill: number): number => fill - SEG_H - ROW_GAP - CARD_CHROME - CHART_PAD
    const byWidth = (inner: number): number => inner - CHART_PAD - 16 - CAPTION_MIN
    expect(figurePlace(644, 'wide', 740)).toEqual({ place: 'segment', s: byWidth(740) })
    expect(figurePlace(644, 'wide', 740).s).toBe(522)
    expect(figurePlace(544, 'compact', 620)).toEqual({ place: 'segment', s: 402 })
    // 1366, 1390 and 1394 × 900 (the wide tier, column 2 narrower): the same segment, never a place of their own
    for (const inner of [654, 678, 682]) expect(figurePlace(644, 'wide', inner)).toEqual({ place: 'segment', s: byWidth(inner) })
    // the height binds where the column is wide: the card fills the row under the segment
    expect(figurePlace(560, 'wide', 900)).toEqual({ place: 'segment', s: byHeight(560) })
    // never under the floor, by height or by width, and never over the ceiling (class L; XL from 600)
    expect(figurePlace(300, 'compact', 620).s).toBe(EDGE_FLOOR)
    expect(figurePlace(800, 'wide', 400).s).toBe(EDGE_FLOOR)
    expect(figurePlace(2000, 'wide', 2000).s).toBe(EDGE_MAX)
    // stacked: no height cap, no segment
    expect(figurePlace(Infinity, 'stacked', 700)).toEqual({ place: 'stacked', s: byWidth(700) })
    expect(figurePlace(Infinity, 'stacked', 828)).toEqual({ place: 'stacked', s: EDGE_MAX })
    expect(figurePlace(Infinity, 'stacked', 500)).toEqual({ place: 'stacked', s: EDGE_FLOOR })
  })

  it('the first paint is timed from the attach after a teardown, never across the time the card stood hidden (IN-yoga §9)', () => {
    // the first mount: from its first render
    expect(attachSince({ since: 100, tornAt: null, recorded: false }, 900)).toBe(100)
    // an Activity hidden at 400 and shown again at 5000, after its first paint was recorded: from the attach
    expect(attachSince({ since: 100, tornAt: 400, recorded: true }, 5000)).toBe(5000)
    // StrictMode's rehearsal (torn down at 120, attached again at 125, before any paint): the first render, the 5 ms
    // torn down left out
    expect(attachSince({ since: 100, tornAt: 120, recorded: false }, 125)).toBe(105)
  })

  it('the status line’s every rung keeps the cancellation, minor and working-moment qualifiers, and its title is always the full status', async () => {
    const base = { present: true, minor: false, cancellations: [] as YogaResultItem['cancellations'], applicable: true as YogaResultItem['applicable'] }
    const cancel = { ...base, cancellations: [{ applies: true }] as unknown as YogaResultItem['cancellations'] }
    expect(statusRungs(base)).toEqual(['Present'])
    expect(statusRungs(cancel)).toEqual(['Present; a cancellation applies, so it is not counted', 'Present; cancelled, not counted', 'Present; cancelled'])
    expect(statusRungs({ ...base, minor: true })).toEqual(['Present; minor, so it is not counted', 'Present; minor, not counted', 'Present; minor'])
    const varies = { applicable: 'undetermined' as const, presenceVaries: true }
    expect(statusRungs({ ...base, ...varies })).toEqual(['Present at the working moment', 'Present, varies'])
    expect(statusRungs({ ...cancel, ...varies })).toEqual(['Present at the working moment; a cancellation applies, so it is not counted', 'Present at the working moment; cancelled, not counted', 'Present, varies; cancelled'])
    expect(statusRungs({ ...base, present: false, ...varies })).toEqual(['Not present at the working moment', 'Not present, varies'])
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const r = statusRungs(y)
        expect(r[0], y.key).toBe(Y.statusText(y))
        const quals = [/cancel/, /minor/, /working moment|varies/].filter((q) => q.test(r[0]!))
        for (const rung of r) for (const q of quals) expect(rung, `${y.key}: ${rung}`).toMatch(q)
      }
    // drawn: the status line's title is the full status whichever rung fits (a varies one led by the varies title)
    const kem = yogasOf(c1).find((i) => i.present && i.cancellations.some((c) => c.applies))
    if (kem) {
      const html = await markup(await card(c1, kem))
      expect(html).toContain(`data-line="status" title="${Y.statusText(kem).replace(/'/g, '&#x27;')}"`)
    }
  })

  it('one name: the list, the caption and the rule line write the instance alike in the label mode (Latin modes), the rule line Latin under Devanagari', () => {
    const iast = { ...DEFAULT_DISPLAY_SETTINGS, nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' } } as DisplaySettings
    for (const y of yogasOf(c1)) {
      const listText = Y.instanceText(Y.instanceLabel(y, 'iast'), 'iast', iast)
      const cap = captionRungs(y, ringOf(y).ring, ringOf(y).reason, 'iast', iast).name[0]
      expect(cap, y.key).toBe(listText)
      expect(instanceWords(y, 'iast', iast, true).full, y.key).toBe(listText)
      expect(instanceWords(y, 'hi', HI_DISPLAY, true).full, y.key).not.toMatch(/[ऀ-ॿ]/u)
    }
    expect(instanceWords(item(c1, 'raja:Ma-Ve'), 'iast', iast, true).full).toBe('Rāja Ma–Ve')
  })

  it('the spoken ringed line names every graha in Latin letters, Rāhu and Ketu included (their English names are their IAST)', () => {
    expect(ringedLine(['Mo', 'Ra', 'Ke'], 'ringed')).toBe('Ringed: Moon, Rahu, Ketu; every other graha dimmed.')
    expect(ringedLine([...PLANET_IDS], 'ringed')).toMatch(/^[\x20-\x7e]+$/)
  })

  it('nothing ringed: the caption and the spoken line give one reason in one wording', () => {
    for (const reason of ['absent', 'varies', 'none'] as const) {
      const y = { id: 'gajakesari', key: 'gajakesari', flags: [], present: reason !== 'absent', minor: false, cancellations: [], applicable: reason === 'varies' ? ('undetermined' as const) : true, presenceVaries: reason === 'varies', participantsVary: reason === 'varies' } as unknown as YogaResultItem
      const cap = captionRungs(y, [], reason, 'iast', DEFAULT_DISPLAY_SETTINGS).ringed
      expect(cap, reason).toEqual(NOTHING_RINGED[reason])
      expect(chartFigureLine(y, [], reason).endsWith(`; ${NOTHING_RINGED[reason][0]!.replace(/^N/, 'n')}.`), reason).toBe(true)
      for (const rung of cap) expect(rung, reason).toMatch(/^No graha ringed/)
    }
  })

  it('renders the card: the chart at s, the caption, the key, the rule line and the spoken list (Latin letters only)', async () => {
    const y = item(c1, 'sunapha')
    const html = await markup(await card(c1, y, 402), {
      ...DEFAULT_DISPLAY_SETTINGS,
      chartStyle: 'north',
    })
    expect(html).toContain('data-inst="yoga"')
    expect(html).toContain('data-s="402"')
    expect(html).toContain('style="height:404px"')
    expect(html).toContain('class="yf-key"')
    expect(html).toContain('ringed: takes part')
    expect(html).toContain('dimmed: every other graha')
    const spoken = /<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? ''
    expect(spoken).toContain('<li>Figure: Sunapha, present.</li>')
    expect(spoken).toContain('<li>Ringed: Moon, Mars, Mercury, Venus; every other graha dimmed.</li>')
    expect(spoken).toContain('<li>Rasi chart, North Indian style, Lagna Cancer</li>')
    // the note: the chart's traditional name, tagged, and the style; never D1
    expect(html).toContain('<span class="inst-note"><span lang="sa-Latn">Rāśi</span> · North Indian</span>')
    expect(html).not.toMatch(/D1 /)
    // the rule line: the source as the conditions card writes it, never its long form
    expect(html).toContain('BPHS 37.7–10')
    expect(html).not.toContain('Bṛhat Parāśara Horā Śāstra')
    // the figure draws no degree (IN-yoga §2)
    expect(html).not.toMatch(/class="lbl-text dg/)
  })

  it('the key: the ring only while a graha is ringed; under an unknown time the varies mark; nothing ringed and the time known, no key', async () => {
    const absent = yogasOf(c1).find((i) => !i.present)!
    const none = await markup(await card(c1, absent))
    expect(none).not.toContain('class="yf-key"')
    expect(none).not.toContain('ringed: takes part')
    const ringed = await markup(await card(c1, item(c1, 'sunapha')))
    expect(ringed).toContain('ringed: takes part')
    expect(ringed).not.toContain('dotted: varies with birth time')
    const absentU = yogasOf(unknown).find((i) => !i.present && !Y.presenceVaries(i))!
    const vy = await markup(await card(unknown, absentU))
    expect(vy).toContain('class="yf-key"')
    expect(vy).not.toContain('ringed: takes part')
    expect(vy).toMatch(/<span class="yf-key-vy" aria-hidden="true"><span class="yo-varies vy"[^>]*>As<\/span><\/span><span>dotted: varies with birth time<\/span>/)
  })

  it('a yoga whose outcome varies with the birth time draws its caption name, status and (when its grahas vary) ringed line in the varies mark, titled and spoken so', async () => {
    const v = yogasOf(unknown).find((i) => Y.presenceVaries(i) && Y.participantsVary(i))
    expect(v).toBeDefined()
    const html = await markup(await card(unknown, v!))
    const name = /<p class="yf-name"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(name).toMatch(/title="The birth time is unknown: this is the working chart’s value, and it changes with the birth time\. /)
    expect(name).toContain('<span class="yo-varies vy">')
    expect(name).toContain('<span class="visually-hidden">, varies with birth time</span>')
    const status = /<p class="yf-line"[^>]*data-line="status"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(status).toContain('<span class="yo-varies vy">')
    expect(status).toContain(Y.statusText(v!))
    const ringedLine = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(ringedLine).toContain('<span class="yo-varies vy">')
    expect(ringedLine).toContain(NOTHING_RINGED.varies[0]!)
    // the rule line shows no `ringed = engine` mark: nothing is ringed, so it vouches for nothing
    expect(html).not.toMatch(/ringed = engine/)
  })

  it('A11Y-008: every spoken line of every yoga is Latin letters only, with no degree, minute or second sign, and one line per instance (CHART1, unknown time, polar, Delhi 1962)', () => {
    for (const chart of CHARTS) {
      const heads = new Set<string>()
      for (const y of yogasOf(chart)) {
        const { ring, reason } = ringOf(y)
        const readings = disputesOf(y)
        const ringedCheck = checkRinged(y, chart, null)
        const rule = { what: instanceWords(y, 'iast', DEFAULT_DISPLAY_SETTINGS, true).full, source: Y.sourceDisplay(y.source).short, tags: ruleTags(y, readings), checks: ringedCheck ? [ringedCheck] : [] }
        const lines = spokenLines({ item: y, ring, reason, chartLine: 'Rasi chart, North Indian style, Lagna Cancer', rule, withheld: null })
        for (const line of [...lines, chartFigureLine(y, ring, reason)]) {
          expect(line, `${y.key}: ${line}`).toBe(line.normalize('NFD'))
          expect(line, `${y.key}: ${line}`).not.toMatch(/[^\x20-\x7e·–’]/u)
        }
        heads.add(figureLine(y).replace(/, (?:not )?present.*$/, ''))
      }
      expect(heads.size, chart.input.name).toBe(yogasOf(chart).length)
    }
    // Rāja Ma–Ve and Rāja Ma–Sa: the abbreviations' Devanagari folded alike (म–श); the IAST names do not
    expect(figureLine(item(c1, 'raja:Ma-Ve'))).toBe('Figure: Raja Mangala–Sukra, present.')
    expect(figureLine(item(c1, 'raja:Ma-Sa'))).toBe('Figure: Raja Mangala–Sani, present.')
  })

  it('A11Y-008 in each label mode: the card’s spoken list and the chart’s figure item are the same Latin lines, one per instance (English, IAST, Devanagari)', async () => {
    const modes = {
      en: { labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' }, nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'simple' } },
      iast: { labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' }, nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' } },
      hi: { labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' }, nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'devanagari' } },
    } as const
    const keys = ['raja:Ma-Ve', 'raja:Ma-Sa', 'dhana:Su-Ma', 'gajakesari', 'sunapha']
    const seen: Record<string, string[]> = {}
    for (const [mode, patch] of Object.entries(modes)) {
      const display = { ...DEFAULT_DISPLAY_SETTINGS, ...patch } as DisplaySettings
      const heads: string[] = []
      for (const key of keys) {
        const html = await markup(await card(c1, item(c1, key)), display)
        const spoken = [...(/<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!)
        const figureItem = /<li>(Figure: [^<]*)<\/li><\/ol>/.exec(html)?.[1] ?? ''
        expect(spoken.length, `${mode} ${key}`).toBeGreaterThan(3)
        expect(figureItem, `${mode} ${key}`).toMatch(/^Figure: /)
        for (const line of [...spoken, figureItem]) expect(line, `${mode} ${key}: ${line}`).not.toMatch(/[^\x20-\x7e·–’]/u)
        // the rule line's words: the instance as the caption and the list write it (Latin under Devanagari labels, where
        // the kit tags no Devanagari run, §12 IK), every marked word tagged (Txt), no Devanagari
        const words = instanceWords(item(c1, key), mode as 'en' | 'iast' | 'hi', display, true).full
        const rule = /<div class="inst-rule">(.*?)<\/div>/.exec(html)?.[1] ?? ''
        expect(rule.replace(/<[^>]*>/g, ''), `${mode} ${key}`).toContain(`Rule · ${words} · `)
        const capName = /<span class="yf-run">(.*?)<\/span>(?:<\/p>|<span class="badge)/.exec(html)?.[1]
        if (mode !== 'hi') expect(capName?.replace(/<[^>]*>/g, ''), `${mode} ${key}`).toBe(words)
        expect(rule, `${mode} ${key}`).not.toMatch(/[ऀ-ॿ]/u)
        for (const w of words.split(/[ –]/).filter((x) => /[^\x20-\x7e]/u.test(x))) expect(rule, `${mode} ${key} ${w}`).toMatch(new RegExp(`<span lang="sa-Latn">[^<]*${w}`))
        heads.push(spoken[0]!)
      }
      expect(new Set(heads).size, mode).toBe(keys.length)
      seen[mode] = heads
    }
    expect(seen.hi).toEqual(seen.iast)
    expect(seen.en).toEqual(seen.iast)
  })
})

describe('unknown time (IN-yoga §6)', () => {
  it('rings the engine’s participants where they hold all day, nothing where the birth time decides them', () => {
    const items = yogasOf(unknown)
    expect(items.length).toBeGreaterThan(0)
    for (const y of items) {
      const { ring, reason } = ringOf(y)
      if (Y.participantsVary(y)) expect([ring, reason], y.key).toEqual([[], 'varies'])
      else expect(ring, y.key).toEqual(y.participants)
    }
    expect(
      ringOf({
        participants: ['Mo', 'Ju'],
        present: true,
        applicable: 'undetermined',
        presenceVaries: true,
        participantsVary: true,
      }),
    ).toEqual({ ring: [], reason: 'varies' })
    expect(ringOf({ participants: [], present: false, applicable: true })).toEqual({ ring: [], reason: 'absent' })
  })
})

describe('houseOfSign (model/geometry.ts)', () => {
  it('is the shared inclusive count from the lagna sign (houseFrom), for all 144 pairs', () => {
    for (let s = 1; s <= 12; s++) for (let l = 1; l <= 12; l++) expect(houseOfSign(s, l)).toBe(houseFrom(s - 1, l - 1))
    expect(houseOfSign(4, 4)).toBe(1)
    expect(houseOfSign(3, 4)).toBe(12)
  })
})
