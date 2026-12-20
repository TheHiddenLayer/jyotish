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
import { DUSTHANA, KENDRA } from '@engine/yogas/facts'
import { BADGE_H, BADGE_PX, BADGE_RX, boxGap, buildScene, edgeSides, fallbackInk, figShown, figureDrawn, figureEdgeSides, LEADER_FOOT, LEADER_SHORT, PILL_RX, polygonSides, RING_HALF, sameSide, SIDE_SNAP, RING_OUT, ringable, ringOverhang, sidesPath, stepShown, verifyScene, type FigureMark, type FigureMarks, type InkOf, type Scene } from '../../../src/renderer/src/model/chartScene'
import type { TextWidth } from '../../../src/renderer/src/model/layout'
import { houseOfSign } from '../../../src/renderer/src/model/geometry'
import { factVaries, VARIES_TITLE } from '../../../src/renderer/src/components/planetFacts'
import { chartKey, chartTokenSet, degreeText, focusFlags, NO_OPTIONAL_GROUPS, VARIES } from '../../../src/renderer/src/model/labels'
import { grahaName } from '../../../src/renderer/src/model/nameForms'
import { pointAbbr, pointEnglish, pointName, signAbbr, type LabelMode } from '../../../src/renderer/src/model/names'
import * as Y from '../../../src/renderer/src/model/yogas'
import {
  attachTiming,
  badgeSubject,
  badgeWords,
  CAPTION_MIN,
  CARD_CHROME,
  CHART_NAME,
  CHART_PAD,
  captionRung,
  captionRungs,
  captionRuns,
  captionWidth,
  chartFigureLine,
  chartLineOf,
  checkClauses,
  checkDisputes,
  checkRinged,
  CLAUSES_LABEL,
  clauseLines,
  clauseSentence,
  dimmedOf,
  disputedTitle,
  disputesOf,
  EDGE_FLOOR,
  EDGE_MAX,
  figureLine,
  figureMarks,
  figurePlace,
  fitCaption,
  headAlone,
  headRuns,
  HEAD_SEP,
  howLine,
  HOW_RUNGS,
  HOUSE_TESTS,
  howSaid,
  howSteps,
  instanceWords,
  KEY_KINDS,
  keyHeld,
  keyMarks,
  legendLines,
  legendOrder,
  labelVaries,
  latinName,
  listedClauses,
  listedLines,
  listedText,
  noPlace,
  NOTHING_RINGED,
  RINGED_LABEL,
  RINGED_LEAD,
  ringedLine,
  ringedText,
  ringOf,
  ROW_HANG,
  ROW_PAD,
  rowFit,
  ruleTags,
  runsText,
  section11Of,
  shownClauses,
  spokenLines,
  statusReason,
  statusRungs,
  statusTitle,
  stepSaid,
  swatchSides,
  noPlaceFactParts,
  type CaptionLang,
  type CaptionRun,
  type FaceMeasure,
  type FigureRuleTag,
  type HeadForm,
  variantTitle,
} from '../../../src/renderer/src/instruments/yoga/model'
import { DEVA_EM } from '../../../src/renderer/src/instruments/kit/fit'
import { RULE_IN_FORCE, ruleInForce, tagSaid } from '../../../src/renderer/src/instruments/kit/rule'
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
  place: {
    name: 'New Delhi',
    lat: 28.6139,
    lon: 77.209,
    elevation: 216,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/**
 * The e2e's Gajakesarī chart (Chennai, 9 Aug 2000 16:00 IST): Kemadruma present under bphs-37.11, its passing `none of the
 * seven but Mo` standing in Sagittarius, the Lagna's sign, beside Ketu (IN-yoga §13.2: the nodes are not counted).
 */
const CHENNAI2000: ChartInput = {
  name: 'Chennai 2000',
  dateTime: { year: 2000, month: 8, day: 9, hour: 16, minute: 0, second: 0 },
  place: {
    name: 'Chennai',
    lat: 13 + 5 / 60 + 16 / 3600,
    lon: 80 + 16 / 60 + 42 / 3600,
    elevation: 14,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/**
 * The app's sample chart (New Delhi, 1 Jan 2000 17:30 IST, Gemini Lagna; display §13.3 Chart A): Saturn in Aries and
 * Mars in Aquarius exchanged, Mahā by its two bhāvas, the class yogas §11 Q24 verifies (SCOPE C91); its absent
 * Gajakesarī and Adhi each fail with an alternative of a group that holds (SCOPE C94).
 */
const DELHI2000: ChartInput = {
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: {
    name: 'New Delhi',
    lat: 28.6139,
    lon: 77.209,
    elevation: 216,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/**
 * A chart whose Nīcabhaṅga holds by navāṃśa (New Delhi, 20 Mar 1990 12:00 IST): Mercury debilitated in Pisces and in
 * Virgo, its exaltation sign, in the navāṃśa, so the present item draws its passing `exalted in navāṃśa` (SCOPE C94).
 */
const DELHI1990: ChartInput = {
  name: 'Delhi 1990',
  dateTime: { year: 1990, month: 3, day: 20, hour: 12, minute: 0, second: 0 },
  place: {
    name: 'New Delhi',
    lat: 28.6139,
    lon: 77.209,
    elevation: 216,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/**
 * A chart whose Nīcabhaṅga fails (New Delhi, 18 Jun 1997 12:00 IST, Leo Lagna): the Moon debilitated in Scorpio and no
 * cancellation holding, so the absent item shows its failing `bhanga` group (SCOPE C94): `× aspects Mo` (dispositor
 * Mars, in Virgo) drawn, and the two clauses of no place, no graha of the seven exalted in Scorpio, listed in words.
 */
const DELHI1997: ChartInput = {
  name: 'Delhi 1997',
  dateTime: { year: 1997, month: 6, day: 18, hour: 12, minute: 0, second: 0 },
  place: {
    name: 'New Delhi',
    lat: 28.6139,
    lon: 77.209,
    elevation: 216,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
/**
 * A chart whose Nīcabhaṅga fails with a clause of no place (New Delhi, 11 Feb 1995 18:00 IST): Mars debilitated in
 * the Cancer Lagna, its dispositor the Moon, so the absent item lists `Dispositor Mo in a kendra from Mo` in words, the
 * Moon never counted from itself (IR-YO §3.2; SCOPE C94).
 */
const DELHI1995: ChartInput = {
  name: 'Delhi 1995',
  dateTime: { year: 1995, month: 2, day: 11, hour: 18, minute: 0, second: 0 },
  place: {
    name: 'New Delhi',
    lat: 28.6139,
    lon: 77.209,
    elevation: 216,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
const c1 = computeChart(CHART1, mergeCalcSettings({}))
const unknown = computeChart(FIXTURE.unknownTime.input, mergeCalcSettings({}))
const polar = computeChart(FIXTURE.polar.input, mergeCalcSettings({}))
const delhi = computeChart(DELHI1962, mergeCalcSettings({}))
const chennai2000 = computeChart(CHENNAI2000, mergeCalcSettings({}))
const delhi2000 = computeChart(DELHI2000, mergeCalcSettings({}))
const delhi1990 = computeChart(DELHI1990, mergeCalcSettings({}))
const delhi1997 = computeChart(DELHI1997, mergeCalcSettings({}))
const delhi1995 = computeChart(DELHI1995, mergeCalcSettings({}))
const CHARTS = [c1, unknown, polar, delhi] as const
/** The charts every badge property is checked over: the four, and those whose clauses SCOPE C94 would otherwise hide. */
const BADGE_CHARTS = [...CHARTS, chennai2000, delhi1990, delhi1995, delhi1997] as const
const STYLES = ['north', 'south', 'east'] as const
/** The figure's edges at the sizes the e2e draws it (IN-yoga §1) and its floor and ceiling. */
const SIZES = [EDGE_FLOOR, 402, 522, EDGE_MAX] as const
const yogasOf = (c: ChartResult): YogaResultItem[] => c.yogas?.yogas ?? []
/** A listed line's head on a known-time chart (Latin numerals, the houses fixed), and on the unknown-time chart. */
const KNOWN_HEAD: HeadForm = { numerals: 'latin', varies: false }
const UNKNOWN_HEAD: HeadForm = { numerals: 'latin', varies: true }
/** The instance as the rule line writes it under the default labels (IN-yoga §3), and as the spoken lines say it (§5). */
const ruleWhat = (y: Pick<YogaResultItem, 'id' | 'key' | 'flags'>): string => instanceWords(y, 'iast', DEFAULT_DISPLAY_SETTINGS).full
const saidOf = (y: Pick<YogaResultItem, 'id' | 'key' | 'flags'>): string => instanceWords(y, 'iast', DEFAULT_DISPLAY_SETTINGS, true).full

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
    YogaFigures: (p: { chart: ChartResult; item: YogaResultItem; s: number; companionWhere: { sentence: string } }) => El
  }
  return createElement(YogaFigures, {
    chart,
    item: it,
    s,
    companionWhere: { sentence: "The Conditions card is the engine's output." },
  })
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
  cells: Record<string, string>
} {
  const ringed: string[] = []
  const dimmed: string[] = []
  const pills: Record<string, string> = {}
  const plain: string[] = []
  const texts: Record<string, string> = {}
  const cells: Record<string, string> = {}
  for (const m of html.matchAll(/<g class="lbl( sel)?" data-kind="natal" data-point="(\w+)" data-id="\w+" data-sign="(\d+)">(.*?)<\/g>/g)) {
    const [, sel, id, sign, body] = m as unknown as [string, string | undefined, string, string, string]
    cells[id] = sign
    const pill = /<rect class="pill-sel ring" ([^>]*)>/.exec(body)
    if (/<rect class="pill-sel" /.test(body)) plain.push(id)
    if (sel) ringed.push(id)
    if (pill) pills[id] = pill[1]!
    if (/class="lbl-text tk dim"/.test(body)) dimmed.push(id)
    texts[id] = /<text class="lbl-text tk[^"]*" (x="[^"]*" y="[^"]*")/.exec(body)?.[1] ?? ''
  }
  return {
    ringed: ringed.sort(),
    dimmed: dimmed.sort(),
    pills,
    plain,
    texts,
    cells,
  }
}

// ---------------------------------------------------------------------------------------------------- the scene

/** The Devanagari label script (the state coverage's `labels=hi`). */
const HI_DISPLAY: DisplaySettings = {
  ...DEFAULT_DISPLAY_SETTINGS,
  labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' },
}
/** The caption's words in the English label mode, and under Devanagari labels (the label mode and script both `hi`). */
const EN: CaptionLang = { mode: 'en', display: DEFAULT_DISPLAY_SETTINGS }
const HI_LANG: CaptionLang = { mode: 'hi', display: HI_DISPLAY }
/** The stretches of a line's runs in the varies mark, each as one text. */
const marked = (runs: readonly CaptionRun[]): string[] =>
  runs.reduce<{ out: string[]; on: boolean }>((a, r) => (r.varies ? (a.on ? { out: [...a.out.slice(0, -1), a.out[a.out.length - 1] + r.text], on: true } : { out: [...a.out, r.text], on: true }) : { out: a.out, on: false }), { out: [], on: false }).out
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
function figureScene(chart: ChartResult, ring: readonly string[] | null, style: (typeof STYLES)[number], s: number, dpr = 2, script: 'en' | 'hi' = 'en', ink?: InkOf, marks?: FigureMarks): Scene {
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
    tw: script === 'hi' ? figureDevaTW : figureTW,
    ...(ink ? { ink } : {}),
    ...(rs ? { ring: rs } : {}),
    ...(marks ? { marks } : {}),
  })
}

/**
 * The badges' advances (IN-yoga §13.2: 500 10 px in the UI family, `chart.css .fbdg text`: Inter, and Noto Sans
 * Devanagari for a Devanagari abbreviation under Devanagari labels), every badge's words the four charts, the reference
 * fixture and the Chennai 2000 chart draw in either label script, by its own graha or by another its clause names: the
 * bundled faces in src/renderer/src/assets/fonts loaded by base.css's @font-face rules, measured in Electron's Chromium
 * (a hidden window) with an SVG <text> and getComputedTextLength(), as the shared tables (fixtures/interAdvances.ts,
 * fixtures/devaAdvances.ts) were, on 2026-12-12; the same probe gave 500 11 px `Lagna` 32.148 (the Inter table's
 * 32.15) and 500 10 px `tचं` 9.922 (the Devanagari table's). Measured whole again after the third review (the words
 * `with Mo`, `not in inimical sign`, IN-yoga §13.2), when the probe read some Inter runs 0.008 px wider than before
 * (`2 from Mo` 49.422, was 49.414) and the Devanagari ones alike. `× with a benefic` read from the app's own drawn
 * badge, getComputedTextLength() in e2e run S13-green-r3 (Gajakesarī at 1440; the probe reads it 76.516). The words of a
 * `houseFrom` clause's required places (`kendra from As`, `× 6, 8 or 12 from Ju`) and `aspected by a benefic` (IN-yoga
 * §13.2, S13 fix after review 1) measured by the same probe on 2026-12-13 (Electron 45, the bundled Inter and Noto Sans
 * Devanagari 500, tabular figures), which read `2 from Mo` 49.422 and `× 4 from Ju` 55.188 as the table holds them.
 * Amala's words with both halves of its test (`10 from As: occupied, benefics only`, S13 fix after review 2) measured by
 * the same probe on 2026-12-13, which read `2 from Mo` 49.422 and `× 10 from As: benefics only` 132.219 as the table
 * held them.
 */
const BADGE_ADVANCES: Readonly<Record<string, number>> = {
  "10 from As: occupied, benefics only": 172.781, "10 from Mo: occupied, benefics only": 175.516,
  "10 from चं: occupied, benefics only": 166.859, "10 from ल: occupied, benefics only": 167.297, "12 from Su": 53.203, "12 from सू": 47.672, "2 from Mo": 49.422,
  "2 from Su": 46.719, "2 from चं": 40.766, "2 from सू": 41.188, "6, 8 or 12 from As": 86.766,
  "6, 8 or 12 from ल": 81.297, "aspected by a benefic": 105.797, "aspects Ju": 52.047, "aspects गु": 46.078,
  "debilitated": 50.297, "exchange": 46.563, "kendra from As": 73.141, "kendra from Mo": 75.875,
  "kendra from चं": 67.234, "kendra from ल": 67.672, "lord of 1": 40.109, "lord of 10": 46.594, "lord of 11": 46.594,
  "lord of 12": 46.594, "lord of 2": 40.109, "lord of 4": 40.109, "lord of 5": 40.109, "lord of 5, 10": 58.438,
  "lord of 7": 40.109, "lord of 7, 10": 58.438, "lord of 8": 40.109, "lord of 9": 40.109, "mutual aspect": 67.5,
  "no tārāgraha": 60.766, "none of the seven but Mo": 121.797, "none of the seven but चं": 113.141,
  "not combust": 59.828, "not debilitated": 68.438, "not in inimical sign": 88.688, "one sign": 40.734,
  "own, mūlatrikoṇa or exalted": 131.828, "× 10 from As: occupied, benefics only": 181.938,
  "× 10 from Mo: occupied, benefics only": 184.672, "× 10 from चं: occupied, benefics only": 176.031,
  "× 10 from ल: occupied, benefics only": 176.469, "× 12 from Mo": 65.063, "× 12 from Su": 62.359, "× 12 from चं": 56.406,
  "× 12 from सू": 56.828, "× 2 from Mo": 58.578, "× 2 from Su": 55.891, "× 2 from चं": 49.938, "× 2 from सू": 50.344,
  "× 6, 7 or 8 from Mo": 92.188, "× 6, 7 or 8 from चं": 83.531, "× 6, 8 or 12 from As": 95.938,
  "× 6, 8 or 12 from Ju": 95.266, "× 6, 8 or 12 from गु": 89.281, "× 6, 8 or 12 from ल": 90.453,
  "× aspected by Ma": 85.344, "× aspected by Mo": 85.703, "× aspected by Sa": 82.672,
  "× aspected by a benefic": 114.953, "× aspected by चं": 77.063, "× aspected by मं": 76.672,
  "× aspected by श": 77.563, "× aspects Ju": 61.219, "× aspects Ma": 64.25, "× aspects Mo": 64.609,
  "× aspects गु": 55.234, "× aspects चं": 55.969, "× aspects मं": 55.578, "× exalted in navāṃśa": 100.906,
  "× exchange": 55.734, "× kendra from As": 82.313, "× kendra from Mo": 85.047, "× kendra from चं": 76.391,
  "× kendra from ल": 76.828, "× malefic": 44.234, "× mutual aspect": 76.656, "× no tārāgraha": 69.922,
  "× none of the seven but Mo": 130.953, "× none of the seven but चं": 122.313, "× not combust": 69,
  "× not debilitated": 77.594, "× one sign": 49.891, "× own, mūlatrikoṇa or exalted": 140.984,
  "× with a benefic": 76.508,
}
/** A face's advances with the badges' from their table (a run in neither throws: none is guessed). */
const withBadges =
  (base: TextWidth): TextWidth =>
  (text, size, weight, ls = 0) => {
    const v = weight === 500 && size === BADGE_PX ? BADGE_ADVANCES[text] : undefined
    return v === undefined ? base(text, size, weight, ls) : v + ls * [...text].length
  }
/** The figure's advances: Inter's, and the measured Noto Sans Devanagari runs under Devanagari labels, with the badges'. */
const figureTW = withBadges(interTW)
const figureDevaTW = withBadges(devaTW)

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
          const r = ringOf(y)
          const { ring } = r
          const html = await markup(
            await chartView({
              chart: c1,
              varga: 'D1',
              chartId: 'yo-fig',
              title: 'D1 Rāśi',
              size: s,
              table: false,
              figure: { ring, spoken: chartFigureLine(y, ruleWhat(y), r) },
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
          // the rings of one row of a cell share one top and one bottom, whatever marks their grahas carry (IN-yoga §2)
          const rows = new Map<string, Set<string>>()
          for (const [id, attrs] of Object.entries(d.pills)) {
            const base = `${d.cells[id]} ${/y="([^"]*)"/.exec(d.texts[id]!)![1]}`
            const box = `${/y="([^"]*)"/.exec(attrs)![1]} ${/height="([^"]*)"/.exec(attrs)![1]}`
            rows.set(base, (rows.get(base) ?? new Set()).add(box))
          }
          for (const [base, boxes] of rows) expect([...boxes], `${at} row ${base}`).toHaveLength(1)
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
    const r = ringOf(y)
    const { ring } = r
    const html = await markup(
      await chartView({
        chart: c1,
        varga: 'D1',
        chartId: 'yo-fig',
        title: 'D1 Rāśi',
        size: 324,
        table: false,
        figure: { ring, spoken: chartFigureLine(y, ruleWhat(y), r) },
      }),
    )
    expect(html).toContain('; ringed: Mars, Mercury, Venus"')
    expect(html).toContain('<li>Figure: Sunapha, present; ringed: Moon, Mars, Mercury, Venus; every other graha dimmed.</li></ol>')
    // S2's host check: no text outside its notes holds two sentences
    for (const y2 of yogasOf(c1)) {
      expect(chartFigureLine(y2, ruleWhat(y2), ringOf(y2)), y2.key).not.toMatch(/[.!?]\s+[A-Z]/)
    }
  })

  it('in the figure, the chart’s title and house lines carry their IAST runs’ lang, and the house lines the numerals in force (IN-yoga §5)', async () => {
    const y = item(c1, 'sunapha')
    const r = ringOf(y)
    const { ring } = r
    const draw = async (numerals: 'latin' | 'devanagari', figure: boolean): Promise<string> =>
      markup(
        await chartView({
          chart: c1,
          varga: 'D1',
          chartId: 'yo-fig',
          title: CHART_NAME,
          size: 324,
          table: false,
          ...(figure ? { figure: { ring, spoken: chartFigureLine(y, ruleWhat(y), r) } } : {}),
        }),
        {
          ...DEFAULT_DISPLAY_SETTINGS,
          format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals },
        },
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
          const r = ringOf(y)
          const { ring } = r
          const html = await markup(
            await chartView({
              chart: c1,
              varga: 'D1',
              chartId: 'yo-fig',
              title: CHART_NAME,
              size: 324,
              table: false,
              figure: { ring, spoken: chartFigureLine(y, ruleWhat(y), r) },
            }),
            { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
            sel,
          )
          expect(html, `${style} ${name} ${y.key}`).not.toMatch(/class="h-(rel|lit)"/)
        }
    // the same focus on the plain chart does draw its wash: the test reads the class the chart uses
    const plain = await markup(
      await chartView({
        chart: c1,
        varga: 'D1',
        chartId: 'yo-fig',
        title: CHART_NAME,
        size: 324,
        table: false,
      }),
      DEFAULT_DISPLAY_SETTINGS,
      focuses.house,
    )
    expect(plain).toMatch(/class="h-rel"/)
  })

  it('the selected graha is drawn in reverse inside its ring’s stroke, a participant’s ring whole round it, never a rule in the ring’s ground (IN-yoga §2)', async () => {
    const y = item(c1, 'sunapha')
    const r = ringOf(y)
    const props = { chart: c1, varga: 'D1', chartId: 'yo-fig', title: CHART_NAME, size: 402, table: false, figure: { ring: r.ring, spoken: chartFigureLine(y, ruleWhat(y), r) } }
    // a participant (the Moon) and a dimmed graha (Jupiter)
    for (const code of ['Mo', 'Ju'] as const) {
      const html = await markup(await chartView(props), DEFAULT_DISPLAY_SETTINGS, { kind: 'graha', code })
      const g = new RegExp(`<g class="lbl(?: sel)? fsel" data-kind="natal" data-point="${code}"[^>]*>(.*?)</g>`).exec(html)
      expect(g, code).not.toBeNull()
      const body = g![1]!
      // the reversed ground is the ring's place inset by its half stroke: 2 px from the ink, the ring's stroke whole outside it
      const ring = /<rect class="pill-sel ring" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/.exec(body)!.slice(1).map(Number)
      const fsel = /<rect class="fsel" aria-hidden="true" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"/.exec(body)!.slice(1).map(Number)
      expect(fsel[0]! - ring[0]!, code).toBeCloseTo(RING_HALF, 2)
      expect(fsel[1]! - ring[1]!, code).toBeCloseTo(RING_HALF, 2)
      expect(ring[0]! + ring[2]! - (fsel[0]! + fsel[2]!), code).toBeCloseTo(RING_HALF, 2)
      expect(ring[1]! + ring[3]! - (fsel[1]! + fsel[3]!), code).toBeCloseTo(RING_HALF, 2)
      expect(fsel[4], code).toBeCloseTo(PILL_RX - RING_HALF, 2)
      // drawn under the ink: the ring, then the reversed ground, then the token's text
      expect(body.indexOf('class="fsel"'), code).toBeLessThan(body.indexOf('class="lbl-text'))
      expect(html, code).not.toMatch(/<line class="fsel"/)
      expect(html.match(/class="fsel"/g)?.length, code).toBe(1)
      expect(html, code).toContain(`; ${code === 'Mo' ? 'Moon' : 'Jupiter'} selected`)
    }
    // no figure, no reversed graha: the plain chart's own pill
    const plain = await markup(await chartView({ ...props, figure: undefined }), DEFAULT_DISPLAY_SETTINGS, { kind: 'graha', code: 'Mo' })
    expect(plain).not.toContain('fsel')
  })

  it('chart.css: every mark of the focus in a figure is neutral: the house’s keyboard ring, the token ring, the hover’s ink and the reversed selection (IN-yoga §2)', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const body = (sel: string): string => {
      const i = css.indexOf(`${sel} {`)
      expect(i, sel).toBeGreaterThan(-1)
      return css.slice(i, css.indexOf('}', i))
    }
    expect(body('figure.chart[data-figure] .chart-svg .kring')).toMatch(/stroke: var\(--text-1\);/)
    expect(body('figure.chart[data-figure] .chart-svg .tring')).toMatch(/stroke: var\(--text-2\);/)
    expect(body('figure.chart[data-figure] .chart-svg .fsel')).toMatch(/fill: var\(--text-1\);\s*stroke: none;/)
    expect(body('figure.chart[data-figure] .chart-svg .lbl.fsel :is(.tk, .mk, .mk .vy)')).toMatch(/fill: var\(--chart-fill\);/)
    expect(body('figure.chart[data-figure] .chart-svg .lbl.fsel :is(.ll, .vu, .mu, .arw)')).toMatch(/stroke: var\(--chart-fill\);/)
    // the hover's ink: --text-1 on every graha's token but the selected one's (its ink stays reversed); never the accent
    const hover = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'].map((p) => `figure.chart[data-figure] .chart-svg[data-hover-point='${p}'] .lbl[data-kind='natal'][data-point='${p}']:not(.fsel) .tk`)
    const block = css.slice(css.indexOf(hover[0]!))
    expect(block.slice(0, block.indexOf('{')).split(',').map((x) => x.trim())).toEqual(hover)
    expect(block.slice(block.indexOf('{'), block.indexOf('}'))).toMatch(/^\{\s*fill: var\(--text-1\);\s*$/)
    // none of the figure's focus marks is in the accent
    for (const m of css.matchAll(/(figure\.chart\[data-figure\][^{]*)\{([^}]*)\}/g)) expect(m[2], m[1]).not.toMatch(/--accent/)
  })
})

describe('checks and the rule line (IN-yoga §3)', () => {
  it('T-FAIL: a participant the chart’s bodies lack fails “ringed = engine” and withholds the drawing, the companion named where it stands', async () => {
    const y = item(c1, 'amala')
    expect(checkRinged(y, c1, null)).toMatchObject({
      ok: true,
      label: RINGED_LABEL,
    })
    expect(RINGED_LABEL).toBe('ringed = engine')
    const bodies = { ...c1.bodies } as Partial<ChartResult['bodies']>
    delete bodies.Ju
    const broken = { ...c1, bodies } as ChartResult
    const c = checkRinged(y, broken, null)!
    expect(c).toMatchObject({
      ok: false,
      name: 'participants',
      text: 'ringed = engine: fails',
    })
    expect(c.withheldText).toBe("participant Ju is not a graha of this chart's bodies, so the chart cannot ring it")
    expect(checkRinged({ participants: ['Xx' as PlanetId], present: true, applicable: true }, c1, null)?.ok).toBe(false)
    const html = await markup(await card(broken, y))
    expect(html).toContain('data-withheld="participants"')
    expect(html).toContain("Instrument withheld: participant Ju is not a graha of this chart&#x27;s bodies, so the chart cannot ring it. The Conditions card is the engine&#x27;s output.")
    // the companion named as the card it is, never a table (IK.md §7; fix after review 2, IK's request)
    expect(html).not.toContain('The table')
    expect(html).not.toContain('<figure class="chart')
  })

  it('“ringed = engine” holds the rings the chart drew to the engine’s participants, the working moment’s where the birth time decides them', () => {
    const y = item(c1, 'amala')
    expect(y.participants).toEqual(['Ju'])
    expect(checkRinged(y, c1, ['Ju'])?.ok).toBe(true)
    expect(checkRinged(y, c1, ['Ju', 'Mo'])).toMatchObject({
      ok: false,
      withheldText: "the chart ringed Ju, Mo, the engine's participants are Ju",
    })
    expect(checkRinged(y, c1, [])).toMatchObject({
      ok: false,
      withheldText: "the chart ringed no graha, the engine's participants are Ju",
    })
    // an absent yoga: the engine names none, and none drawn holds
    const absent = yogasOf(c1).find((i) => !i.present)!
    expect(checkRinged(absent, c1, [])?.ok).toBe(true)
    // the participants vary with the birth time: the working moment's are ringed (dotted), and the check holds them
    const vary = {
      participants: ['Mo', 'Ju'] as PlanetId[],
      present: true,
      applicable: 'undetermined' as const,
      presenceVaries: true,
      participantsVary: true,
    }
    expect(ringOf(vary)).toEqual({
      ring: ['Mo', 'Ju'],
      reason: 'ringed',
      varies: true,
    })
    expect(checkRinged(vary, c1, ['Ju', 'Mo']).ok).toBe(true)
    expect(checkRinged(vary, c1, []).ok).toBe(false)
    const varied = yogasOf(unknown).filter((i) => Y.participantsVary(i))
    expect(varied.length).toBeGreaterThan(0)
    for (const v of varied) expect(checkRinged(v, unknown, v.participants).ok, v.key).toBe(true)
  })

  it('S13-A3: the rule line gains [disputed] when a yogas section 11 DISPUTED decision shapes the rule, and the checks add “disputes named ✓”', async () => {
    const g = item(c1, 'gajakesari')
    const readings = disputesOf(g)
    expect(readings.map((r) => r.q)).toEqual(['Q20', 'Q5'])
    const title = disputedTitle(g, readings)
    // the dispute by its readings and sources, never a developer spec's section or question numbers (IN-yoga §3)
    expect(title.startsWith('Disputed. In force: ')).toBe(true)
    expect(title).not.toMatch(/\bQ\d+\b|section 11|§/)
    const tags = ruleTags(g, readings)
    // the Settings option's words are the line's source (`BPHS 36.3–4`), so the tag is the kit's `rule in force`: the
    // citation is never drawn twice (SCOPE C89; wave 3 drew `BPHS 36.3–4 [rule BPHS 36.3–4]`), titled with the rule in
    // force, the setting's other value and where it is set; the kit's line sets the tags as given, so the spoken lines
    // say what is drawn (IN-yoga §3)
    expect(Y.sourceDisplay(g.source).short).toBe('BPHS 36.3–4')
    expect(tags.map((t) => t.text)).toEqual([RULE_IN_FORCE, 'disputed'])
    expect(tags[0]).toEqual({ text: 'rule in force', kind: 'variant', title: 'Rule in force: BPHS 36.3–4. The other value of this setting: Raman, yoga 1 (from the Moon only). Settings › Yogas and functional natures › Gajakesarī rule.' })
    expect(ruleInForce(tags, Y.sourceDisplay(g.source).short)).toEqual(tags)
    const sayRule = (y: YogaResultItem, t: readonly FigureRuleTag[]): string => spokenLines({ item: y, ring: ringOf(y), chartLine: 'Chart.', rule: { what: ruleWhat(y), source: Y.sourceDisplay(y.source).short, checks: [], tags: t }, said: saidOf(y), withheld: null }).find((l) => l.startsWith('Rule · '))!
    expect(sayRule(g, tags)).toBe('Rule · Gajakesari · BPHS 36.3–4 · rule in force · disputed')
    // the other variants: an option named by its rule's source is `rule in force` (both of Kemadruma's); one whose words
    // begin with the source draws `rule in force` and its other words (Raman's option beside the source `Raman, yoga 1`:
    // SCOPE C108; reviews 1 and 2 of wave 4 found `Raman, yoga 1 [rule Raman, yoga 1 (from the Moon only)]`)
    const v = computeChart(CHART1, mergeCalcSettings({ yogas: { gajakesari: 'moon-kendra', kemadruma: 'bj-13.3' } }))
    expect(Y.sourceDisplay(item(v, 'gajakesari').source).short).toBe('Raman, yoga 1')
    for (const [y, text, other, label] of [
      [item(c1, 'kemadruma'), RULE_IN_FORCE, 'Bṛhat Jātaka 13.3', 'Kemadruma'],
      [item(v, 'kemadruma'), RULE_IN_FORCE, 'BPHS 37.11–13', 'Kemadruma'],
      [item(v, 'gajakesari'), 'rule in force (from the Moon only)', 'BPHS 36.3–4', 'Gajakesarī'],
    ] as const) {
      const t = ruleTags(y, disputesOf(y))
      expect(t[0], `${y.key} ${y.ruleVariant}`).toEqual({ text, kind: 'variant', title: `Rule in force: ${Y.optionLabel(Y.VARIANT_SETTING[y.id]!, y.ruleVariant)}. The other value of this setting: ${other}. Settings › Yogas and functional natures › ${label} rule.` })
      expect(ruleInForce(t, Y.sourceDisplay(y.source).short)).toEqual(t)
    }
    // each tag said as the rule line draws it and its hidden words say it (the kit's `tagSaid`: `rule in force (…)` says
    // its own kind); review 2 of wave 4: the spoken list said `rule Raman, …` where the line was heard `in force: rule …`
    expect(sayRule(item(v, 'gajakesari'), ruleTags(item(v, 'gajakesari'), disputesOf(item(v, 'gajakesari'))))).toBe('Rule · Gajakesari · Raman, yoga 1 · rule in force (from the Moon only) · disputed')
    // an option whose words do not begin with the line's source is the kit's variant tag in those words, heard after the
    // variant's kind words (IK.md §11); no option does today, so the rule's source is set to another verse here
    const elsewhere = { ...item(v, 'gajakesari'), source: { text: 'Phaladeepika', ref: '6.14' } }
    const kept = ruleTags(elsewhere, disputesOf(elsewhere))
    expect(kept[0]).toEqual({ text: 'Raman, yoga 1 (from the Moon only)', kind: 'variant', title: ruleTags(item(v, 'gajakesari'), [])[0]!.title })
    expect(ruleInForce(kept, Y.sourceDisplay(elsewhere.source).short)).toEqual(kept)
    expect(sayRule(elsewhere, kept)).toBe('Rule · Gajakesari · Phaladipika 6.14 · in force: Raman, yoga 1 (from the Moon only) · disputed')
    expect(variantTitle('amala', 'bphs-36.5')).toBeNull()
    // the dispute is the kit's kind `disputed`, heard `disputed`, never after `in force:` (review 1 and 2 of wave 4: kind
    // `variant` was heard `in force: disputed`, the dispute said to be the rule applied)
    expect(tags.at(-1)).toMatchObject({ kind: 'disputed', title })
    expect(tagSaid(tags.at(-1)!)).toBe('disputed')
    expect(checkDisputes(g, readings, title)).toMatchObject({
      ok: true,
      label: 'disputes named',
      text: 'disputes named: holds',
    })
    // the check is held to yogas §11's own table, not to the readings: a reading the title leaves out, a §11 row with no
    // reading, and a reading §11 does not list each fail it
    const lastReading = title.slice(title.lastIndexOf(' ', title.length - 30))
    expect(checkDisputes(g, readings, title.replace(lastReading, ''))).toMatchObject({
      ok: false,
      withheldText: 'the tag does not state the reading Q5',
    })
    expect(checkDisputes(g, readings.slice(0, 1), title)).toMatchObject({
      ok: false,
      withheldText: 'yogas section 11 Q5 has no reading here',
    })
    expect(checkDisputes(g, [...readings, { q: 'Q4', parts: [] }], title)).toMatchObject({
      ok: false,
      withheldText: 'the reading Q4 is not a yogas section 11 dispute of this rule',
    })
    expect(checkDisputes({ id: 'gajakesari', ruleVariant: 'moon-kendra' }, readings, title).ok).toBe(false)
    const html = await markup(await card(c1, g))
    expect(html).toContain('>disputed</span>')
    expect(html).toContain('>rule in force</span>')
    expect(html).not.toContain('rule BPHS')
    expect(html).toMatch(/disputes named/)
    // the rule line as a screen reader hears it, on every rule line of CHART1 and on Gajakesarī's other rule: each tag
    // after its hidden kind words, the dispute's `;` alone (heard `disputed`, never `in force: disputed`, reviews 1 and 2
    // of wave 4), its chip the kit's `inst-tag-disputed`; and the tags so heard are the spoken list's rule line (§3, §5)
    const moonKendra = computeChart(CHART1, mergeCalcSettings({ yogas: { gajakesari: 'moon-kendra' } }))
    let disputedLines = 0
    for (const [chart, y] of [...yogasOf(c1).map((q) => [c1, q] as const), [moonKendra, item(moonKendra, 'gajakesari')] as const]) {
      const h = await markup(await card(chart, y))
      const line = h.slice(h.indexOf('class="inst-rule'), h.indexOf('class="inst-rl-checks'))
      const heard = [...line.matchAll(/<span class="visually-hidden sr-text">([^<]*)<\/span><span class="inst-tag inst-tag-(\w+)"[^>]*><span>([^<]*)<\/span><\/span>/g)].map(([, kind, cls, text]) => ({ said: kind === ';' ? text! : `${kind!.replace(/^; /, '')} ${text!}`, cls }))
      const spoken = [...h.slice(h.indexOf('inst-spoken')).matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!).find((l) => l.startsWith('Rule · '))
      const t = ruleTags(y, disputesOf(y))
      expect(heard.map((x) => x.cls), y.key).toEqual(t.map((x) => x.kind))
      expect(spoken, y.key).toBe(`Rule · ${latinName(saidOf(y))} · ${latinName(Y.sourceDisplay(y.source).short)}${heard.map((x) => ` · ${latinName(x.said)}`).join('')}`)
      expect(heard.filter((x) => x.cls === 'disputed').map((x) => x.said), y.key).toEqual(t.some((x) => x.kind === 'disputed') ? ['disputed'] : [])
      if (t.some((x) => x.kind === 'disputed')) disputedLines++
    }
    expect(disputedLines).toBeGreaterThan(10)
    // SCOPE C108: under `moon-kendra` the line draws its citation once, then `rule in force (from the Moon only)`
    const mk = await markup(await card(moonKendra, item(moonKendra, 'gajakesari')))
    const mkLine = mk.slice(mk.indexOf('>', mk.indexOf('class="inst-rule')) + 1, mk.lastIndexOf('<', mk.indexOf('class="inst-rl-checks')))
    // the drawn words: the visually hidden spoken parts removed (one level of runs inside them) and the markup stripped
    // (the tag chips' words stay)
    const mkDrawn = mkLine.replace(/<span class="visually-hidden[^"]*">(?:[^<]|<span[^>]*>[^<]*<\/span>)*<\/span>/g, '').replace(/<[^>]*>/g, '')
    expect(mkLine).toContain('<span>rule in force (from the Moon only)</span>')
    expect(mkDrawn).toBe('Rule · Gajakesarī · Raman, yoga 1rule in force (from the Moon only)disputed')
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

  it('every disputed reading carries its yogas section 11 id (S2 §6.8’s Q column), and every Q is DISPUTED in yogas §11', async () => {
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
    // yogas §11 Q24 is VERIFIED (SCOPE C91: Phaladīpikā 6.32's counts class the 66 pairs of bhāvas): a parivartana has no
    // reading, no `disputed` tag and no `disputes named` check, on every class (wave 3 named Q24 as DISPUTED)
    expect(spec).toMatch(/^\| Q24 \|[^\n]*\| \[VERIFIED PD 6\.32\] \|/m)
    const pv = yogasOf(delhi2000).filter((y) => y.id.startsWith('parivartana.'))
    expect(pv.map((y) => `${y.key} ${y.id}`)).toEqual(['parivartana:Ma-Sa parivartana.maha'])
    for (const y of pv) {
      expect(disputesOf(y)).toEqual([])
      expect(section11Of(y)).toEqual([])
      expect(ruleTags(y, disputesOf(y))).toEqual([])
    }
    for (const id of ['parivartana.maha', 'parivartana.khala', 'parivartana.dainya']) {
      expect(Y.ruleDisputes({ id, ruleVariant: 'pd-6.32' }), id).toEqual([])
      expect(section11Of({ id, ruleVariant: 'pd-6.32' }), id).toEqual([])
    }
    const html = await markup(await card(delhi2000, pv[0]!))
    expect(html).not.toContain('>disputed</span>')
    expect(html).not.toMatch(/disputes named/)
  })
})

describe('the caption and the card (IN-yoga §1, §4, §5)', () => {
  it('S13-A2: captions fit by fractional measure: a rung 0.1 px wider than its room is replaced, never cut', () => {
    const rungs = {
      name: ['Rāja Ma–Ve', 'Rāja'],
      status: ['Present', 'Present'],
      ringed: ['No graha ringed: none named', 'No graha ringed'],
    }
    // a measure that gives every Latin glyph 6.95 px and every Devanagari one 9 px at 12 px (scaled by size)
    const m: FaceMeasure = (t, px, _w, deva) => [...t].length * (deva ? 9 : 6.95) * (px / 12)
    const w = captionWidth('No graha ringed: none named', 12, 400, m)
    expect(w).toBeCloseTo(27 * 6.95, 9)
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
    // column 2's inner width 772 − 32 and 652 − 32. The segment stands in the view bar (A8, C58), so the card takes the
    // row from its top: the height less the card's chrome and the chart's pad, nothing for a segment row (wave 3,
    // review 1 #7: the build took 28 + 8 px more)
    const byHeight = (fill: number): number => fill - CARD_CHROME - CHART_PAD
    const byWidth = (inner: number): number => inner - CHART_PAD - 16 - CAPTION_MIN
    expect(figurePlace(644, 'wide', 740)).toEqual({
      place: 'segment',
      s: byWidth(740),
    })
    expect(figurePlace(644, 'wide', 740).s).toBe(522)
    expect(figurePlace(544, 'compact', 620)).toEqual({
      place: 'segment',
      s: 402,
    })
    // 1366, 1390 and 1394 × 900 (the wide tier, column 2 narrower): the same segment, never a place of their own
    for (const inner of [654, 678, 682])
      expect(figurePlace(644, 'wide', inner)).toEqual({
        place: 'segment',
        s: byWidth(inner),
      })
    // the height binds where the column is wide: the card fills the row (560 − 76 − 2)
    expect(figurePlace(560, 'wide', 900)).toEqual({
      place: 'segment',
      s: byHeight(560),
    })
    expect(figurePlace(560, 'wide', 900).s).toBe(482)
    // never under the floor, by height or by width, and never over the ceiling (class L; XL from 600)
    expect(figurePlace(300, 'compact', 620).s).toBe(EDGE_FLOOR)
    expect(figurePlace(800, 'wide', 400).s).toBe(EDGE_FLOOR)
    expect(figurePlace(2000, 'wide', 2000).s).toBe(EDGE_MAX)
    // stacked: no height cap, no segment
    expect(figurePlace(Infinity, 'stacked', 700)).toEqual({
      place: 'stacked',
      s: byWidth(700),
    })
    expect(figurePlace(Infinity, 'stacked', 828)).toEqual({
      place: 'stacked',
      s: EDGE_MAX,
    })
    expect(figurePlace(Infinity, 'stacked', 500)).toEqual({
      place: 'stacked',
      s: EDGE_FLOOR,
    })
  })

  it('the first paint is timed from the attach after a teardown, never across the time the card stood hidden, and says whether it is a mount’s (IN-yoga §9; IK.md §7 firstPaintFrom)', () => {
    // the first mount: from its first render, a mount's
    expect(attachTiming({ since: 100, tornAt: null, recorded: false, from: 'mount' }, 900)).toEqual({ since: 100, from: 'mount' })
    // an Activity hidden at 400 and shown again at 5000, after its first paint was recorded: from the attach, a show's
    // (fix after review 2: the card said neither, so the kit's T-PERF could not tell a re-show from a cold mount)
    expect(attachTiming({ since: 100, tornAt: 400, recorded: true, from: 'mount' }, 5000)).toEqual({ since: 5000, from: 'show' })
    // StrictMode's rehearsal (torn down at 120, attached again at 125, before any paint): the first render, the 5 ms
    // torn down left out, still a mount's
    expect(attachTiming({ since: 100, tornAt: 120, recorded: false, from: 'mount' }, 125)).toEqual({ since: 105, from: 'mount' })
    // a show torn down again before its paint stays a show's
    expect(attachTiming({ since: 5000, tornAt: 5010, recorded: false, from: 'show' }, 5020)).toEqual({ since: 5010, from: 'show' })
  })

  it('the status line’s every rung keeps the cancellation, minor and working-moment qualifiers, and its title is always the full status', async () => {
    const base = {
      present: true,
      minor: false,
      cancellations: [] as YogaResultItem['cancellations'],
      applicable: true as YogaResultItem['applicable'],
    }
    const cancel = {
      ...base,
      cancellations: [{ applies: true }] as unknown as YogaResultItem['cancellations'],
    }
    expect(statusRungs(base)).toEqual(['Present'])
    expect(statusRungs(cancel)).toEqual(['Present; a cancellation applies, so it is not counted', 'Present; cancelled, not counted', 'Present; cancelled'])
    expect(statusRungs({ ...base, minor: true })).toEqual(['Present; minor, so it is not counted', 'Present; minor, not counted', 'Present; minor'])
    const varies = {
      applicable: 'undetermined' as const,
      presenceVaries: true,
    }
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
    // drawn at its first rung (no room measured yet), the status line carries no title that repeats it (the rev3 build
    // titled `Present` with `Present`); a shortened or varying line is titled with the full status (IN-yoga §2)
    for (const y of [item(c1, 'sunapha'), ...yogasOf(c1).filter((i) => i.cancellations.some((c) => c.applies))]) {
      const html = await markup(await card(c1, y))
      expect(/<p class="yf-line" data-rung="0" data-line="status"( title=)?/.exec(html)?.[1], y.key).toBeUndefined()
    }
    // Updated (S13 fix after review 2, IN-yoga §4): a varying line's title says why its outcome varies, the engine's
    // reason in the conditions card's sentence, before the full status
    const v = yogasOf(unknown).find((i) => Y.presenceVaries(i) && Y.unknownTimeReason(i) !== null)!
    const vh = await markup(await card(unknown, v))
    expect(vh).toContain(`data-line="status" title="The birth time is unknown: this is the working chart’s value, and it changes with the birth time. ${Y.APPLICABILITY_SENTENCES[Y.unknownTimeReason(v)!]} ${Y.statusText(v)}"`.replace(/'/g, '&#x27;'))
  })

  it('one name: the list, the caption and the rule line write the instance alike in every label mode, Devanagari included; the spoken lines say it in Latin letters', async () => {
    const iast = {
      ...DEFAULT_DISPLAY_SETTINGS,
      nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' },
    } as DisplaySettings
    for (const [mode, display] of [['iast', iast], ['hi', HI_DISPLAY]] as const)
      for (const y of yogasOf(c1)) {
        const listText = Y.instanceText(Y.instanceLabel(y, mode), mode, display)
        const cap = captionRungs(y, ringOf(y), mode, display).name[0]
        expect(cap, `${mode} ${y.key}`).toBe(listText)
        expect(instanceWords(y, mode, display).full, `${mode} ${y.key}`).toBe(listText)
        expect(instanceWords(y, mode, display, true).full, `${mode} ${y.key}`).not.toMatch(/[ऀ-ॿ]/u)
      }
    expect(instanceWords(item(c1, 'raja:Ma-Ve'), 'iast', iast).full).toBe('Rāja Ma–Ve')
    // under Devanagari labels the rule line names the yoga as the caption does, its Devanagari run tagged sa-Deva
    // (RuleLine), never in a second script
    const sun = yogasOf(c1).find((y) => y.id === 'sunapha') ?? yogasOf(c1)[0]!
    const hi = instanceWords(sun, 'hi', HI_DISPLAY).full
    expect(hi).toMatch(/[ऀ-ॿ]/u)
    const html = await markup(await card(c1, sun), HI_DISPLAY)
    const rule = /<div class="inst-rule[^"]*"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? ''
    expect(rule).toContain('lang="sa-Deva"')
    expect(rule.replace(/<[^>]+>/g, '')).toContain(hi)
    expect(rule.replace(/<[^>]+>/g, '')).not.toContain(instanceWords(sun, 'hi', HI_DISPLAY, true).full)
  })

  it('the spoken ringed line names every graha in Latin letters, Rāhu and Ketu included (their English names are their IAST)', () => {
    expect(ringedLine({ ring: ['Mo', 'Ra', 'Ke'], reason: 'ringed', varies: false })).toBe('Ringed: Moon, Rahu, Ketu; every other graha dimmed.')
    expect(ringedLine({ ring: [...PLANET_IDS], reason: 'ringed', varies: false })).toMatch(/^[\x20-\x7e]+$/)
    // where the birth time decides the grahas, the line carries the varies words (IN-yoga §5, §6)
    expect(ringedLine({ ring: ['Su', 'Ma'], reason: 'ringed', varies: true })).toBe('Ringed: Sun, Mars (varies with birth time); every other graha dimmed.')
  })

  it('nothing ringed: the caption and the spoken line give one reason in one wording; an absent yoga’s never repeats “not present” (IN-yoga §4)', () => {
    for (const reason of ['absent', 'none'] as const) {
      const y = {
        id: 'gajakesari',
        key: 'gajakesari',
        flags: [],
        participants: [],
        present: reason !== 'absent',
        minor: false,
        cancellations: [],
        applicable: true,
      } as unknown as YogaResultItem
      const r = ringOf(y)
      expect(r, reason).toEqual({ ring: [], reason, varies: false })
      const cap = captionRungs(y, r, 'iast', DEFAULT_DISPLAY_SETTINGS).ringed
      expect(cap, reason).toEqual(NOTHING_RINGED[reason])
      expect(chartFigureLine(y, 'Gajakesarī', r).endsWith(`; ${NOTHING_RINGED[reason][0]!.replace(/^N/, 'n')}.`), reason).toBe(true)
      for (const rung of cap) expect(rung, reason).toMatch(/^No graha ringed/)
    }
    expect(NOTHING_RINGED.absent).toEqual(['No graha ringed'])
    for (const chart of CHARTS)
      for (const y of yogasOf(chart).filter((i) => !i.present)) {
        const lines = [figureLine(y, ruleWhat(y)), ringedLine(ringOf(y))]
        expect(lines.join(' ').match(/not present/g)?.length ?? 0, `${y.key}: ${lines.join(' ')}`).toBe(1)
      }
  })

  it('the ringed line writes each graha as the chart, its badges and its key do, one rung at every width and in every label mode, titled with the names (IN-yoga §2, §4; review 1 of wave 4)', async () => {
    const m: FaceMeasure = (t, px, _w, deva) => [...t].length * (deva ? 9 : 6.95) * (px / 12)
    const english: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' } }
    const modes: [LabelMode, DisplaySettings][] = [
      ['iast', DEFAULT_DISPLAY_SETTINGS],
      ['en', english],
      ['hi', HI_DISPLAY],
    ]
    let lines = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const r = ringOf(y)
        if (r.reason !== 'ringed') continue
        for (const [mode, display] of modes) {
          const ab = r.ring.map((p) => pointAbbr(p, display))
          const want = `${RINGED_LEAD}${ab.join(', ')}`
          expect(captionRungs(y, r, mode, display).ringed, `${y.key} ${mode}`).toEqual([want])
          expect(ringedText(r, mode, display, true), `${y.key} ${mode}`).toBe(`${RINGED_LEAD}${r.ring.map((p) => grahaName(p, mode)).join(', ')}`)
          // the columns of the audited widths and tiers (170 to 220 px) and one it does not fit: the same words, wrapped
          // where none fits (ruling C21), never another vocabulary
          for (const room of [150, 170, 200, 220, captionWidth(want, 12, 400, m) - 0.1]) {
            const at = captionRung(fitCaption(captionRungs(y, r, mode, display), room, m).ringed, [want])
            expect(at.i, `${y.key} ${mode} ${room}`).toBe(0)
          }
          lines += 1
        }
      }
    expect(lines).toBeGreaterThan(20)
    // one card, one form per graha: the ringed line's abbreviations are the chart's tokens' and the key's sample, its
    // title the names (Sunaphā on CHART1, the Moon, Mars, Mercury and Venus; in IAST and under Devanagari labels)
    const sun = item(c1, 'sunapha')
    for (const [mode, display] of modes.filter(([x]) => x !== 'en')) {
      const html = await markup(await card(c1, sun), display)
      const line = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(html)
      const title = /<p class="yf-line"[^>]*title="([^"]*)"[^>]*data-line="ringed"|<p class="yf-line"[^>]*data-line="ringed"[^>]*title="([^"]*)"/.exec(html)
      const words = (line?.[1] ?? '').replace(/<[^>]+>/g, '')
      const ab = ringOf(sun).ring.map((p) => pointAbbr(p, display))
      expect(words, mode).toBe(`${RINGED_LEAD}${ab.join(', ')}`)
      expect(title?.[1] ?? title?.[2], mode).toBe(ringedText(ringOf(sun), mode, display, true))
      const tokens = [...html.matchAll(/<text [^>]*class="lbl-text tk[^"]*"[^>]*>([^<]*)<\/text>/g)].map((x) => x[1])
      for (const a of ab) expect(tokens, `${mode} ${a}`).toContain(a)
      expect(/<ul class="yf-key"[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '', mode).toContain(`>${ab[0]}<`)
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
    const spoken = /<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? ''
    expect(spoken).toContain('<li>Figure: Sunapha, present.</li>')
    expect(spoken).toContain('<li>Ringed: Moon, Mars, Mercury, Venus; every other graha dimmed.</li>')
    expect(spoken).toContain('<li>Rasi, North Indian chart, Lagna Cancer</li>')
    // the chart line is the chart's own accessible name with its marks folded (IN-yoga §5)
    const label = /<svg[^>]* aria-label="([^"]*)"/.exec(html)?.[1] ?? ''
    expect(label).toBe('Rāśi, North Indian chart, Lagna Cancer')
    expect(chartLineOf('north', c1.lagna.sign, false)).toBe(latinName(label))
    // the key: the first ringed graha's abbreviation inside the chart's ring, at the chart's token size (IN-yoga §2)
    expect(html).toMatch(/<svg class="yf-key-svg"[^>]*><rect class="pill-sel ring"[^>]*><\/rect><text [^>]*style="font-size:\d+px"[^>]*>Mo<\/text><\/svg>/)
    // the dimmed sample centred in the swatch's width, so the key's words start on one line; the ring swatch in the
    // same slot (IN-yoga §2: under Devanagari labels it stood 2.5 px left of the other rows outside it)
    const swatchW = /<svg class="yf-key-svg" width="([\d.]+)"/.exec(html)?.[1] ?? 'none'
    expect(html).toMatch(new RegExp(`<span class="yf-key-dim"[^>]*style="width:${swatchW.replace('.', '\\.')}px;font-size:\\d+px"[^>]*>Su</span>`))
    expect(html).toMatch(new RegExp(`<li style="min-height:[\\d.]+px"><span aria-hidden="true" style="width:${swatchW.replace('.', '\\.')}px"><svg class="yf-key-svg" width="${swatchW.replace('.', '\\.')}"`))
    // every key row stands in one height, the tallest sample's of the rows it holds and 16 px at the least (the ring
    // swatch or the dimmed sample's 16 px line here; no varies row, so not its 18 px box): the words step on one pitch
    // at rest, at every step and isolation (wave 3 review 1 #15: each row as tall as its sample, a four-row key's
    // baselines stepped 18, 19.5 and 20.5 px); the rows 2 px apart (the pitch 18 px at the least)
    const key = /<ul class="yf-key">(.*?)<\/ul>/.exec(html)?.[1] ?? ''
    const rows = [...key.matchAll(/<li(?: [^>]*)?>/g)].map((m) => /style="min-height:([\d.]+)px"/.exec(m[0])?.[1] ?? 'none')
    const swatchH = Number(/<svg class="yf-key-svg" width="[\d.]+" height="([\d.]+)"/.exec(key)?.[1] ?? NaN)
    expect(rows.length).toBeGreaterThanOrEqual(2)
    expect(new Set(rows).size, rows.join(' ')).toBe(1)
    expect(Number(rows[0])).toBe(Math.max(16, swatchH))
    expect(readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')).toMatch(/\.view-yogas \.yf-key \{\n {2}display: flex;\n {2}flex-direction: column;\n {2}gap: 2px;/)
    // the word graha tagged as the Overview hint tags it (IN-yoga §2)
    expect(html).toContain('dimmed: every other <span lang="sa-Latn">graha</span>')
    // the note: the chart's traditional name, tagged, and the style; never D1
    expect(html).toContain('<span class="inst-note"><span lang="sa-Latn">Rāśi</span> · North Indian</span>')
    expect(html).not.toMatch(/D1 /)
    // the rule line: the source as the conditions card writes it, never its long form
    expect(html).toContain('BPHS 37.7–10')
    expect(html).not.toContain('Bṛhat Parāśara Horā Śāstra')
    // the figure draws no degree (IN-yoga §2)
    expect(html).not.toMatch(/class="lbl-text dg/)
  })

  it('the caption tags its Sanskrit words as the list does: the yoga’s name whole (Kemadruma, Amala carry no diacritic); each ringed graha’s abbreviation in its script, a Latin one untagged', async () => {
    const iast: DisplaySettings = {
      ...DEFAULT_DISPLAY_SETTINGS,
      labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' },
      nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' },
    }
    let names = 0
    let grahas = 0
    for (const y of yogasOf(c1)) {
      const html = await markup(await card(c1, y), iast)
      const nameLine = /<p class="yf-name"[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? ''
      const nm = Y.instanceLabel(y, 'iast').name
      expect(nameLine, y.key).toContain(nm.script === 'iast' ? `<span lang="sa-Latn">${nm.text}</span>` : nm.text)
      names += 1
      const r = ringOf(y)
      if (r.reason !== 'ringed') continue
      const ringed = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? ''
      expect(ringed, y.key).toBe(`Ringed: ${r.ring.map((p) => `<span>${pointAbbr(p, iast)}</span>`).join(', ')}`)
      grahas += r.ring.length
    }
    expect(names).toBeGreaterThan(20)
    expect(grahas).toBeGreaterThan(5)
    // under Devanagari labels the line is one sa-Deva run, as it is measured (captionRuns)
    const hi = await markup(await card(c1, item(c1, 'sunapha')), {
      ...HI_DISPLAY,
      nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'devanagari' },
    })
    expect(/<p class="yf-name"[^>]*>(.*?)<\/p>/.exec(hi)?.[1]).toContain(`<span lang="sa-Deva">${Y.instanceLabel(item(c1, 'sunapha'), 'hi').name.text}</span>`)
    // and each Devanagari abbreviation of the ringed line tagged sa-Deva
    const hiRinged = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(hi)?.[1] ?? ''
    expect(hiRinged).toBe(`Ringed: ${ringOf(item(c1, 'sunapha')).ring.map((p) => `<span lang="sa-Deva" class="deva">${pointAbbr(p, HI_DISPLAY)}</span>`).join(', ')}`)
  })

  // Updated (S13 2A-3 review fix, IN-yoga §13.7): the key's mark rows are what the chart drew at the step (S13-F11), read
  // from its report; the card's markup before the chart's first report holds none, and with nothing ringed and the time
  // known no key at all (the review build keyed the marks requested, drawn or not)
  it('the key: the ring only while a graha is ringed; under an unknown time the varies mark; no mark row before the chart has reported what it drew', async () => {
    const absent = yogasOf(c1).find((i) => !i.present)!
    const none = await markup(await card(c1, absent))
    expect(none).not.toContain('ringed: takes part')
    expect(figureMarks(absent, DEFAULT_DISPLAY_SETTINGS).badges.length).toBeGreaterThan(0)
    expect(none).not.toContain('data-mark=')
    expect(none).not.toContain('class="yf-key"')
    const ringed = await markup(await card(c1, item(c1, 'sunapha')))
    expect(ringed).toContain('ringed: takes part')
    expect(ringed).not.toContain('dotted: varies with birth time')
    const absentU = yogasOf(unknown).find((i) => !i.present && !Y.presenceVaries(i))!
    const vy = await markup(await card(unknown, absentU))
    expect(vy).toContain('class="yf-key"')
    expect(vy).not.toContain('ringed: takes part')
    // each sample stands centred in the key's one slot, so the words of every row start on one line
    expect(vy).toMatch(/<span class="yf-key-vy" aria-hidden="true" style="width:\d+(?:\.\d+)?px;font-size:\d+(?:\.\d+)?px"><span class="yo-varies vy"[^>]*>As<\/span><\/span><span>dotted: varies with birth time<\/span>/)
  })

  it('a yoga whose outcome varies with the birth time marks its status (never its name), rings its working-moment grahas dotted where they vary, and says so in every spoken line (IN-yoga §2, §5, §6)', async () => {
    const v = yogasOf(unknown).find((i) => Y.presenceVaries(i) && Y.participantsVary(i) && i.participants.length > 0)
    expect(v).toBeDefined()
    const html = await markup(await card(unknown, v!))
    // the name cannot vary (W8): no varies mark, no varies title
    const name = /<p class="yf-name"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(name).not.toContain('vy')
    expect(name).not.toContain('varies with birth time')
    const status = /<p class="yf-line"[^>]*data-line="status"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(status).toContain('<span class="yo-varies vy">')
    expect(status).toContain(Y.statusText(v!))
    const ringed = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(ringed).toContain('data-varies="true"')
    expect(ringed).toContain('<span class="yo-varies vy">')
    expect(ringed).toMatch(/Ringed: /)
    // the chart rings the working moment's grahas, dotted (data-figure-varies), and the check holds them
    expect(html).toContain(`data-figure="${v!.participants.join(' ')}"`)
    expect(html).toContain('data-figure-varies=""')
    expect(drawn(html).ringed).toEqual([...v!.participants].sort())
    expect(html).toMatch(/ringed = engine/)
    expect(html).toMatch(/<rect class="pill-sel ring vy"/)
    // every spoken line that states the presence or the grahas carries the varies words (R-K)
    const spoken = [...(/<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!)
    expect(spoken[0]).toMatch(/^Figure: .*, (?:not )?present at the working moment \(varies with birth time\)\.$/)
    // Updated (S13 fix after review 2, IN-yoga §5): then why, the engine's reason in the conditions card's sentence
    expect(spoken[1]).toBe(latinName(statusReason(v!)!))
    expect(spoken[2]).toMatch(/^Ringed: .* \(varies with birth time\); every other graha dimmed\.$/)
    const figureItem = /<li>(Figure: [^<]*)<\/li><\/ol>/.exec(html)?.[1] ?? ''
    expect(figureItem).toMatch(/at the working moment \(varies with birth time\); ringed: .* \(varies with birth time\);/)
  })

  it('A11Y-008: every spoken line of every yoga is Latin letters only, with no degree, minute or second sign, and one line per instance (CHART1, unknown time, polar, Delhi 1962)', () => {
    for (const chart of CHARTS) {
      const heads = new Set<string>()
      for (const y of yogasOf(chart)) {
        const r = ringOf(y)
        const readings = disputesOf(y)
        const rule = {
          what: ruleWhat(y),
          source: Y.sourceDisplay(y.source).short,
          tags: ruleTags(y, readings),
          checks: [checkRinged(y, chart, null)],
        }
        // Updated (S13 2A-3, IN-yoga §13.6): the clause lines are spoken too, on the card and in the chart's figure item
        const clauses = clauseLines(y)
        const lines = spokenLines({
          item: y,
          ring: r,
          chartLine: chartLineOf('north', chart.lagna.sign, false),
          rule,
          said: saidOf(y),
          withheld: null,
          clauses,
        })
        for (const line of [...lines, chartFigureLine(y, saidOf(y), r)]) {
          expect(line, `${y.key}: ${line}`).toBe(line.normalize('NFD'))
          expect(line, `${y.key}: ${line}`).not.toMatch(/[^\x20-\x7e·–’]/u)
        }
        // one spoken form per instance on every line: line 1's instance is the rule line's (IN-yoga §5)
        const inst = latinName(rule.what)
        expect(lines[0]!.startsWith(`Figure: ${inst}`), `${y.key}: ${lines[0]}`).toBe(true)
        expect(lines.find((l) => l.startsWith('Rule · '))!.startsWith(`Rule · ${inst} · `), y.key).toBe(true)
        expect(chartFigureLine(y, rule.what, r).startsWith(`Figure: ${inst}`), y.key).toBe(true)
        heads.add(figureLine(y, rule.what).replace(/, (?:not )?present.*$/, ''))
      }
      expect(heads.size, chart.input.name).toBe(yogasOf(chart).length)
    }
    // Rāja Ma–Ve and Rāja Ma–Sa: one line each, spoken as the rule line writes them
    expect(figureLine(item(c1, 'raja:Ma-Ve'), ruleWhat(item(c1, 'raja:Ma-Ve')))).toBe('Figure: Raja Ma–Ve, present.')
    expect(figureLine(item(c1, 'raja:Ma-Sa'), ruleWhat(item(c1, 'raja:Ma-Sa')))).toBe('Figure: Raja Ma–Sa, present.')
  })

  it('A11Y-008 in each label mode: the card’s spoken list and the chart’s figure item are the same Latin lines, one per instance (English, IAST, Devanagari)', async () => {
    const modes = {
      en: {
        labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' },
        nakshatra: {
          ...DEFAULT_DISPLAY_SETTINGS.nakshatra,
          nameStyle: 'simple',
        },
      },
      iast: {
        labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'en' },
        nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' },
      },
      hi: {
        labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' },
        nakshatra: {
          ...DEFAULT_DISPLAY_SETTINGS.nakshatra,
          nameStyle: 'devanagari',
        },
      },
    } as const
    const keys = ['raja:Ma-Ve', 'raja:Ma-Sa', 'dhana:Su-Ma', 'gajakesari', 'sunapha']
    const seen: Record<string, string[]> = {}
    for (const [mode, patch] of Object.entries(modes)) {
      const display = {
        ...DEFAULT_DISPLAY_SETTINGS,
        ...patch,
      } as DisplaySettings
      const heads: string[] = []
      for (const key of keys) {
        const html = await markup(await card(c1, item(c1, key)), display)
        const spoken = [...(/<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!)
        const figureItem = /<li>(Figure: [^<]*)<\/li><\/ol>/.exec(html)?.[1] ?? ''
        expect(spoken.length, `${mode} ${key}`).toBeGreaterThan(3)
        expect(figureItem, `${mode} ${key}`).toMatch(/^Figure: /)
        for (const line of [...spoken, figureItem]) expect(line, `${mode} ${key}: ${line}`).not.toMatch(/[^\x20-\x7e·–’]/u)
        // the rule line's words: the instance as the caption and the list write it in every label mode (its Devanagari
        // run tagged sa-Deva by RuleLine), every marked Latin word tagged (Txt); the spoken rule line in Latin letters
        const words = instanceWords(item(c1, key), mode as 'en' | 'iast' | 'hi', display).full
        const rule = /<div class="inst-rule">(.*?)<\/div>/.exec(html)?.[1] ?? ''
        expect(rule.replace(/<[^>]*>/g, ''), `${mode} ${key}`).toContain(`Rule · ${words} · `)
        const capName = /<span class="yf-run">(.*?)<\/span>(?:<\/p>|<span class="badge)/.exec(html)?.[1]
        if (mode !== 'hi') expect(capName?.replace(/<[^>]*>/g, ''), `${mode} ${key}`).toBe(words)
        if (mode === 'hi') expect(rule, `${mode} ${key}`).toMatch(/<span lang="sa-Deva">[ऀ-ॿ]/u)
        else expect(rule, `${mode} ${key}`).not.toMatch(/[ऀ-ॿ]/u)
        for (const w of words.split(/[ –]/).filter((x) => /[^\x20-\x7e]/u.test(x) && !/[ऀ-ॿ]/u.test(x))) expect(rule, `${mode} ${key} ${w}`).toMatch(new RegExp(`<span lang="sa-Latn">[^<]*${w}`))
        expect(spoken.find((l) => l.startsWith('Rule · ')), `${mode} ${key}`).toContain(`Rule · ${latinName(instanceWords(item(c1, key), mode as 'en' | 'iast' | 'hi', display, true).full)} · `)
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
  it('rings the engine’s participants at the working moment, dotted exactly where the birth time decides them', () => {
    const items = yogasOf(unknown)
    expect(items.length).toBeGreaterThan(0)
    for (const y of items) {
      const r = ringOf(y)
      expect(r.ring, y.key).toEqual(y.participants)
      // the participants vary whether or not any is ringed now: the nothing-ringed line too (rev1 review: Harṣa)
      expect(r.varies, y.key).toBe(Y.participantsVary(y))
      expect(ringedLine(r).includes(VARIES), y.key).toBe(Y.participantsVary(y))
    }
    // the rev3 review's case: a Rāja or Dhana pair named by its grahas, present only part of the day, rings them
    const pair = items.find((y) => /^(raja|dhana):/.test(y.key) && Y.participantsVary(y) && y.participants.length > 0)
    expect(pair).toBeDefined()
    expect(ringOf(pair!).ring).toEqual(pair!.participants)
    expect(ringOf({ participants: [], present: false, applicable: true })).toEqual({ ring: [], reason: 'absent', varies: false })
  })

  it('an absent yoga whose grahas vary with the birth time (Harṣa, Sarala, Vimala) says nothing is ringed in the varies mark, seen and spoken, and draws no dotted ring', async () => {
    const empty = yogasOf(unknown).filter((y) => y.participants.length === 0 && Y.participantsVary(y))
    expect(empty.map((y) => y.key).sort()).toEqual(['viparita.harsha', 'viparita.sarala', 'viparita.vimala'])
    for (const y of empty) {
      const html = await markup(await card(unknown, y))
      const line = /<p class="yf-line"[^>]*data-line="ringed"[^>]*>(.*?)<\/p>/.exec(html)?.[0] ?? ''
      expect(line, y.key).toContain('data-reason="absent"')
      expect(line, y.key).toContain('data-varies="true"')
      expect(line, y.key).toContain(`title="${VARIES_TITLE} No graha ringed"`)
      expect(line, y.key).toMatch(/<span class="yo-varies vy">No <span lang="sa-Latn">graha<\/span> ringed<\/span><span class="visually-hidden">, varies with birth time<\/span>/)
      const spoken = [...(/<ul id="[^"]*" class="visually-hidden inst-spoken">(.*?)<\/ul>/.exec(html)?.[1] ?? '').matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]!)
      // after the figure's line and, where its outcome varies, why (IN-yoga §5)
      expect(spoken[statusReason(y) === null ? 1 : 2], y.key).toBe(`No graha ringed (${VARIES}).`)
      // Updated (S13 green-up, IN-yoga §13.6): the chart's figure item ends with the ringed clause; the clause sentences
      // are the card's spoken list's, which describes the drawing (so each is heard once)
      expect(html, y.key).toMatch(new RegExp(`<li>Figure: [^<]*; no graha ringed \\(${VARIES}\\)\\.</li></ol>`))
      // the chart's dots mark a shown ring only: none here
      expect(html, y.key).not.toContain('data-figure-varies')
      expect(drawn(html).ringed, y.key).toEqual([])
    }
  })

  it('where the birth time decides the ringed grahas, the hit of a house holding them says so with the varies words (R-K, IN-yoga §5)', async () => {
    const y = item(unknown, 'raja:Su-Ma')
    const r = ringOf(y)
    expect(r.varies).toBe(true)
    const props = { chart: unknown, varga: 'D1', chartId: 'yo-fig', title: CHART_NAME, size: 402, table: false }
    const dotted = await markup(await chartView({ ...props, figure: { ring: r.ring, varies: true, spoken: chartFigureLine(y, ruleWhat(y), r) } }))
    expect(dotted).toMatch(new RegExp(`; ringed: Sun, Mars \\(${VARIES}\\)"`))
    expect(dotted).not.toMatch(/; ringed: Sun, Mars"/)
    // a solid figure's hit names its ringed grahas plain
    const solid = await markup(await chartView({ ...props, figure: { ring: r.ring, spoken: chartFigureLine(y, ruleWhat(y), r) } }))
    expect(solid).toMatch(/; ringed: Sun, Mars"/)
  })

  it('the South and East centre names the Lagna’s sign alone under an unknown time, no working degree (R-U); a known time keeps its degree', async () => {
    for (const style of ['south', 'east'] as const) {
      for (const chart of [unknown, c1]) {
        const html = await markup(
          await chartView({
            chart,
            varga: 'D1',
            chartId: 'c',
            title: 'D1 Rāśi',
            size: 324,
            table: false,
          }),
          { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
        )
        const lagna = />(Lagna [^<]*)<\/text>/.exec(html)?.[1]
        expect(lagna, style).toBeDefined()
        if (chart === unknown) expect(lagna, `${style} unknown`).toMatch(/^Lagna [A-Z][a-z]$/)
        else expect(lagna, `${style} known`).toMatch(/^Lagna [A-Z][a-z] \d+°\d+′$/)
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------- the figures

describe('the figures (IN-yoga §13, phase 2A-3)', () => {
  // IR-YO §3.2's marks stated over the item's fields here, not through the model: the shown clauses (SCOPE C94: a present
  // item's passing conditions; an absent item's conditions of its groups that fail, a group holding when one of its
  // conditions passes), then the unions
  const shown = (y: YogaResultItem): YogaResultItem['conditions'] => {
    const holding = new Set(y.conditions.filter((c) => c.pass).map((c) => c.group))
    return y.conditions.filter((c) => (y.present ? c.pass : !holding.has(c.group)))
  }
  const housesOf = (cs: readonly YogaResultItem['conditions'][number][]): number[] => [...new Set(cs.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)
  const vary = (c: YogaResultItem['conditions'][number]): boolean => c.valueVaries === true || c.passVaries === true
  const uniq = (m: readonly FigureMark[]): number[] => [...new Set(m.map((x) => x.house))].sort((a, b) => a - b)
  const figureView = async (chart: ChartResult, y: YogaResultItem, style: (typeof STYLES)[number], upTo: number | null = null, s = 402): Promise<string> =>
    markup(
      await chartView({
        chart,
        varga: 'D1',
        chartId: 'yo-fig',
        title: 'D1 Rāśi',
        size: s,
        table: false,
        figure: { ring: ringOf(y).ring, spoken: '', marks: figureMarks(y, DEFAULT_DISPLAY_SETTINGS), upTo },
      }),
      { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: style },
    )
  const housesIn = (html: string, re: RegExp): number[] => [...html.matchAll(re)].map((m) => Number(m[1])).sort((a, b) => a - b)

  it('S13-F1: lit = ∪ refs.houses of the shown passing clauses (a present item; none of an absent one), drawn as fig-lit on --bg-active under the lines (4 charts, every yoga)', async () => {
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) expect(uniq(figureMarks(y, DEFAULT_DISPLAY_SETTINGS).lit), `${chart.input.name} ${y.key}`).toEqual(y.present ? housesOf(y.conditions.filter((c) => c.pass)) : [])
    const sun = item(c1, 'sunapha')
    expect(uniq(figureMarks(sun, DEFAULT_DISPLAY_SETTINGS).lit)).toEqual([2, 12])
    for (const style of STYLES) {
      const html = await figureView(c1, sun, style)
      expect(housesIn(html, /<polygon [^>]*class="fig-lit fig-m" data-house="(\d+)"/g), style).toEqual([2, 12])
      // under the lines: the fill comes before the chart's own lines
      expect(html.indexOf('fig-lit'), style).toBeLessThan(html.indexOf('class="chart-lines'))
    }
    const css = readFileSync(resolve('src/renderer/src/styles/chart.css'), 'utf8')
    expect(css).toMatch(/\.chart-svg \.fig-lit \{\n {2}fill: var\(--bg-active\);\n\}/)
  })

  it('S13-F20: Show how’s step line and each legend row are heard in the spoken list’s words, where they draw the chart’s abbreviations (IN-yoga §13.4, §13.10; review 2 of wave 4)', () => {
    // every step of every yoga on the four charts: heard as its line of the card's spoken list (`clauseLines`), after the
    // step line's own lead and count, an absent item's cancellation with S2's note as the drawn line has it; Latin letters
    let steps = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const lines = clauseLines(y)
        const all = howSteps(y)
        for (const [i, h] of all.entries()) {
          const said = stepSaid(y, i + 1)!
          expect(lines, `${chart.input.name} ${y.key} step ${i + 1}`).toContain(said)
          expect(said).toMatch(/^[\x20-\x7e·–’]+$/u)
          const note = h.kind === 'cancel' && !y.present ? ` ${Y.CANCEL_ABSENT_NOTE}` : ''
          for (const legend of [false, true]) expect(howSaid(y, i + 1, 'latin', legend)).toBe(`${runsText(howLine(y, i + 1, EN, legend, 2)!)} · ${said}${note}`)
          steps++
        }
        expect(stepSaid(y, all.length + 1)).toBeNull()
        expect(howSaid(y, 0, 'latin')).toBeNull()
      }
    expect(steps).toBeGreaterThan(100)
    // drawn in the chart's abbreviations, heard in words: Kemadruma's step 2 and a cancellation's isolated row, the count
    // in the numerals in force as the button's name says it
    const kem = item(c1, 'kemadruma')
    expect(runsText(howLine(kem, 2, EN)!)).toBe('Show how · 2 of 5 · None of the seven grahas but Mo in a kendra from As: fails')
    expect(howSaid(kem, 2, 'latin')).toBe('Show how · 2 of 5 · None of the seven grahas but the Moon in a kendra from the Lagna: fails. Jupiter in house 10 from the Lagna.')
    expect(howSaid(kem, 4, 'devanagari', true)).toBe(`Hatched · ४ of ५ · Cancelled if: A taragraha in a kendra from the Lagna: holds. ${Y.CANCEL_ABSENT_NOTE}`)
    // a legend row drawn as its badge (`Ma lord of 5`-like words) is heard as its clause
    const rmv = item(c1, 'raja:Ma-Ve')
    expect(stepSaid(rmv, 1)).toBe('Houses Mars rules: passes. Mars rules houses 5 and 10.')
    // the varies words heard up to the result's full stop exactly where the step line marks a run (IN-yoga §13.4, R-K);
    // the fact after it, which the line does not draw, says its own
    let varied = 0
    for (const y of yogasOf(unknown))
      for (const k of howSteps(y).map((_, i) => i + 1)) {
        const heard = howSaid(y, k, 'latin')!
        const result = /: (?:passes|fails|holds|does not hold|applies|does not apply)(?:, varies with birth time)?\./.exec(heard)
        expect(result, `${y.key} step ${k}: “${heard}”`).not.toBeNull()
        const on = marked(howLine(y, k, EN)!).length > 0
        expect(heard.slice(0, result!.index + result![0].length).includes(VARIES), `${y.key} step ${k}: “${heard}”`).toBe(on)
        if (on) varied++
      }
    expect(varied).toBeGreaterThan(0)
  })

  it('S13-F19: the figure shows the clauses that decide the result (SCOPE C94): a present item its passing clauses, an absent one the clauses of its failing groups; a failing alternative of a group that holds is drawn, stepped and spoken in neither', () => {
    const CH = { CHART1: c1, unknown, polar, 'Delhi 1962': delhi, 'Delhi 2000': delhi2000, 'Chennai 2000': chennai2000 }
    let alternatives = 0
    for (const [name, chart] of Object.entries(CH))
      for (const y of yogasOf(chart)) {
        const at = `${name} ${y.key}`
        const ids = shownClauses(y).map(({ c }) => c.id)
        expect(ids, at).toEqual(shown(y).map((c) => c.id))
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        // a present item dashes nothing, an absent one lights nothing (IR-YO §3.2 Overlaps)
        if (y.present) expect([m.dash, shownClauses(y).filter(({ c }) => !c.pass)], at).toEqual([[], []])
        else expect([m.lit, shownClauses(y).filter(({ c }) => c.pass)], at).toEqual([[], []])
        // a failing condition of a group that holds: no step, no badge, no spoken line
        for (const c of y.conditions.filter((q) => !q.pass && y.conditions.some((o) => o.group === q.group && o.pass))) {
          alternatives++
          expect(ids, `${at} ${c.id}`).not.toContain(c.id)
          expect(m.badges.map((b) => b.key), `${at} ${c.id}`).not.toContain(`${y.key}/${c.id}`)
          expect(clauseLines(y).some((l) => l.startsWith(`${latinName(c.label ?? '')}:`)), `${at} ${c.id}`).toBe(false)
        }
      }
    expect(alternatives).toBeGreaterThan(0)
    // the review's cases (review 2 of wave 3): CHART1's absent Adhi fails by Jupiter and Venus, not by Mercury, whose own
    // `mercuryMalefic` passes (ORC-B1)
    const adhi = item(c1, 'adhi')
    expect(adhi.conditions.find((c) => c.id === 'mercuryMalefic')?.pass).toBe(true)
    expect(shownClauses(adhi).map(({ c }) => c.id)).toEqual(['jupiter', 'venus'])
    expect(clauseLines(adhi).join(' ')).not.toContain('Mercury in the 6th, 7th or 8th from the Moon')
    // E2E Ananya's absent Gajakesarī under `bphs-36.3`: its kendra group holds by the Moon (Jupiter in house 10 from it),
    // so it speaks the two failing clauses of its benefic group, IR-YO §8(h)'s lines, with no varies words
    const gk = item(unknown, 'gajakesari')
    expect(gk.conditions.filter((c) => c.group === 'kendra').map((c) => `${c.id} ${c.pass}`)).toEqual(['kendraFromLagna false', 'kendraFromMoon true'])
    expect(clauseLines(gk)).toEqual(['A benefic with Jupiter: fails. No benefic with Jupiter.', 'A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter.'])
    expect(howSteps(gk).map((h) => (h.kind === 'clause' ? h.clause.c.id : h.rule.ruleId))).toEqual(['beneficConjunct', 'beneficAspect'])
    // Delhi 1962's absent Gajakesarī fails as debilitated and combust, not by the benefic aspect its conjunction makes up for
    expect(shownClauses(item(delhi, 'gajakesari')).map(({ c }) => c.id)).toEqual(['notDebilitated', 'notCombust'])
    // present items: CHART1's Rāja Ma–Ve lights bhāva 2 by its conjunction and dashes it nowhere (the review build dashed
    // it by the failing `mutualAspect` and `exchange`); Delhi 1962's Nīcabhaṅga Ju lights bhāva 7 at every step it shows
    const rmv = item(c1, 'raja:Ma-Ve')
    expect(shownClauses(rmv).map(({ c }) => c.id)).toEqual(['lordshipA', 'lordshipB', 'conjunct'])
    expect(uniq(figureMarks(rmv, DEFAULT_DISPLAY_SETTINGS).lit)).toEqual([2, 4, 5])
    expect(figureMarks(rmv, DEFAULT_DISPLAY_SETTINGS).dash).toEqual([])
    const nb = item(delhi, 'neechabhanga:Ju')
    expect(shownClauses(nb).map(({ c }) => c.id)).toEqual(['debilitated', 'a.lagna', 'a.moon', 'b.lagna', 'c.lagna', 'c.moon'])
    expect(figureMarks(nb, DEFAULT_DISPLAY_SETTINGS).dash).toEqual([])
  })

  it('S13-F2: dashed = ∪ refs.houses of the shown failing clauses, dotted exactly where a shown clause varies with the birth time; East’s Lagna cell’s edge on its band (4 charts, every yoga)', async () => {
    let dotted = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        const at = `${chart.input.name} ${y.key}`
        const fails = shown(y).filter((c) => !c.pass)
        // IR-YO §3.2's dashed set is the dashed edges and the dotted edges of failing clauses together (a varying clause
        // is dotted whatever its result)
        expect(uniq([...m.dash, ...m.dot.filter((d) => fails.some((c) => vary(c) && c.refs?.houses.includes(d.house)))]), at).toEqual(housesOf(fails))
        expect(uniq(m.dash), at).toEqual(housesOf(fails.filter((c) => !vary(c))))
        expect(uniq(m.dot), at).toEqual(housesOf(shown(y).filter(vary)))
        dotted += m.dot.length
      }
    // the unknown time draws dotted edges; a known time none
    expect(dotted).toBeGreaterThan(0)
    for (const chart of [c1, polar, delhi]) for (const y of yogasOf(chart)) expect(figureMarks(y, DEFAULT_DISPLAY_SETTINGS).dot, `${chart.input.name} ${y.key}`).toEqual([])
    const kem = item(c1, 'kemadruma')
    expect(uniq(figureMarks(kem, DEFAULT_DISPLAY_SETTINGS).dash)).toEqual([1, 2, 4, 7, 10])
    for (const style of STYLES) {
      const html = await figureView(c1, kem, style)
      // each in its cell's group (its sides whole or halved, S13-F14); East's Lagna cell (bhāva 1) over its Lagna edge, in
      // the edge's clip (IN-yoga §13.1)
      const own = housesIn(html, /<g data-house="(\d+)"><clipPath[^>]*>.*?<\/clipPath><path [^>]*class="fig-edge dash fig-m"/g)
      const overLagna = housesIn(html, /class="lagna-edge"[^>]*><\/polygon><g class="fig-edges lg" data-house="(\d+)"[^>]*><polygon [^>]*class="fig-edge gnd fig-m" clip-path="url\(#[^)]+-lc\)"><\/polygon><path [^>]*class="fig-edge dash fig-m" clip-path="url\(#[^)]+-lc\)"/g)
      expect([...own, ...overLagna].sort((a, b) => a - b), style).toEqual([1, 2, 4, 7, 10])
      expect(overLagna, style).toEqual(style === 'east' ? [1] : [])
      expect(html, style).not.toContain('fig-edge dot')
    }
    // a failing clause's dash is one no open mark of the chart draws (East's open Lagna edge is 4 / 3); East's Lagna cell
    // keeps the dots' proportion at its 3 px stroke; the key's swatch draws the chart's dash (IN-yoga §13.1)
    const chartCss = readFileSync(resolve('src/renderer/src/styles/chart.css'), 'utf8')
    expect(chartCss).toMatch(/\.chart-svg \.fig-edge\.dash \{\n {2}stroke: var\(--text-2\);\n {2}stroke-dasharray: 6 2;\n\}/)
    expect(chartCss).toMatch(/\.chart-svg \.lagna-edge\.vy,\n\.chart-legend \.lg-edge\.vy \{\n {2}stroke-dasharray: 4 3;\n\}/)
    expect([...chartCss.matchAll(/stroke-dasharray: 6 2;/g)].length).toBe(1)
    expect(chartCss).toMatch(/\.chart-svg \.fig-edges\.lg \.fig-edge\.dot \{\n {2}stroke-dasharray: 0\.01 5\.25;\n\}/)
    expect(readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')).toMatch(/\.view-yogas \.yf-key-svg \.k-dash \{\n {2}fill: none;\n {2}stroke: var\(--text-2\);\n {2}stroke-width: 2;\n {2}stroke-dasharray: 6 2;\n\}/)
    // East's Lagna cell lays its band with the cell's own ground before its edge (review 3: the dashes' gaps showed the
    // Lagna's ink, 1.48:1 in light, 1.01:1 in dark): the chart's fill, then the lit wash where the cell is lit, each
    // shown exactly while the edge is; no other cell draws a ground (IN-yoga §13.1)
    let grounded = 0
    let litGround = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const upTo of [null, ...howSteps(y).map((_, i) => i + 1)]) {
          const html = await figureView(chart, y, 'east', upTo)
          const at = `${chart.input.name} ${y.key} step ${upTo}`
          const lg = /<g class="fig-edges lg" data-house="1"[^>]*>(.*?)<\/g>/
          expect(html.replace(lg, ''), at).not.toContain('fig-edge gnd')
          const g = lg.exec(html)
          if (!g) break
          const marks = [...g[1]!.matchAll(/class="fig-edge ([a-z ]+?) fig-m( off)?"/g)].map((m) => ({ kind: m[1]!, on: m[2] === undefined }))
          const lit = /class="fig-lit fig-m(?: off)?" data-house="1"/.test(html)
          const litOn = /class="fig-lit fig-m" data-house="1"/.test(html)
          const edges = marks.filter((m) => m.kind === 'dash' || m.kind === 'dot')
          expect(marks.map((m) => m.kind), at).toEqual(['gnd', ...(lit ? ['gnd lit'] : []), ...edges.map((m) => m.kind)])
          const edgeOn = edges.some((m) => m.on)
          expect(marks[0]!.on, at).toBe(edgeOn)
          if (lit) expect(marks[1]!.on, at).toBe(edgeOn && litOn)
          grounded++
          if (lit) litGround++
        }
    expect(grounded).toBeGreaterThan(0)
    expect(litGround).toBeGreaterThan(0)
    expect(chartCss).toMatch(/\.chart-svg \.fig-edges\.lg \.fig-edge\.gnd \{\n {2}stroke: var\(--chart-fill\);\n\}\n\n\.chart-svg \.fig-edges\.lg \.fig-edge\.gnd\.lit \{\n {2}stroke: var\(--bg-active\);\n\}/)
    const vy = yogasOf(unknown).find((y) => figureMarks(y, DEFAULT_DISPLAY_SETTINGS).dot.length > 0)!
    const html = await figureView(unknown, vy, 'north')
    expect(housesIn(html, /<g data-house="(\d+)"><clipPath[^>]*>.*?<\/clipPath><path [^>]*class="fig-edge dot fig-m"/g)).toEqual(uniq(figureMarks(vy, DEFAULT_DISPLAY_SETTINGS).dot))
  })

  // Added (S13 fix after review 2, IN-yoga §13.1): every side was clipped inside its own cell, so a side two edged
  // bhāvas share drew 2 px and every other side 1 px (North's shared kendra half-diagonals read bold beside thin sides)
  it('S13-F15: every side of a figure edge is one weight: a side another bhāva edges at the step as two halves clipped inside their cells, every other side whole by its one cell; the cells’ sides meet end to end or not at all (IN-yoga §13.1)', async () => {
    const ends = (d: string): number[] => d.match(/-?[\d.]+/g)!.map(Number)
    let shared = 0
    for (const style of STYLES)
      for (const s of SIZES) {
        const cells = figureScene(c1, null, style, s).cells
        const sides = cells.flatMap((c) => polygonSides(c.hover).map((d) => ({ sign: c.sign, d })))
        for (const a of sides)
          for (const b of sides) {
            if (a.sign >= b.sign) continue
            const [ax, ay, bx, by] = ends(a.d) as [number, number, number, number]
            const [cx, cy, dx, dy] = ends(b.d) as [number, number, number, number]
            const len = Math.hypot(bx - ax, by - ay)
            const off = (x: number, y: number): number => Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / len
            if (off(cx, cy) > 0.01 || off(dx, dy) > 0.01) continue
            // on one line: the length they share must be none, or the two sides must be one, to the snapping of their ends
            const t = (x: number, y: number): number => ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len
            const lap = Math.min(len, Math.max(t(cx, cy), t(dx, dy))) - Math.max(0, Math.min(t(cx, cy), t(dx, dy)))
            // sides meeting end to end overlap by their corners' snapping at most (East at 395: 0.17 px)
            if (lap <= SIDE_SNAP) continue
            expect(sameSide(a.d, b.d), `${style} ${s}: ${a.sign} ${a.d} and ${b.sign} ${b.d}`).toBe(true)
            shared++
          }
      }
    expect(shared).toBeGreaterThan(0)
    // the sides at each step: a side drawn whole is drawn by no other cell shown at that step; a side in halves by the
    // one other cell with that side (each clipped inside its own), or it bounds East's Lagna cell, whose edge stands on
    // its band (Kemadruma's five bhāvas: the kendras share half-diagonals in North)
    let halves = 0
    let wholes = 0
    for (const chart of [c1, unknown])
      for (const y of yogasOf(chart))
        for (const style of STYLES) {
          const sc = figureScene(chart, ringOf(y).ring, style, 402, 2, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS))
          const lagna = sc.lagnaEdge === null ? null : (sc.cells.find((c) => c.vis === sc.lagnaEdge)?.sign ?? null)
          for (const upTo of [null, ...howSteps(y).map((_, i) => i + 1)])
            for (const only of upTo === null ? [false] : [false, true]) {
              const edges = figureEdgeSides(sc.cells, lagna, upTo, only)
              const on = sc.cells.filter((c) => c.sign !== lagna && c.fig && edges.has(c.sign) && ((o) => o.dash || o.dot)(figShown(c.fig, upTo, only)))
              const drawn = on.flatMap((c) => [false, true].flatMap((half) => ((half ? edges.get(c.sign)!.halves : edges.get(c.sign)!.whole).match(/M[^M]+/g) ?? []).map((d) => ({ sign: c.sign, half, d }))))
              const lagnaSides = lagna === null ? [] : polygonSides(sc.cells.find((c) => c.sign === lagna)!.hover)
              for (const x of drawn) {
                const at = `${chart.input.name} ${y.key} ${style} step ${upTo}${only ? ' only' : ''} ${x.sign} ${x.d}`
                const others = drawn.filter((o) => o.sign !== x.sign && sameSide(o.d, x.d))
                const byLagna = lagnaSides.some((e) => sameSide(e, x.d))
                if (!x.half) {
                  expect([others.length, byLagna], at).toEqual([0, false])
                  wholes++
                } else {
                  expect(others.length + (byLagna ? 1 : 0), at).toBe(1)
                  expect(others.every((o) => o.half), at).toBe(true)
                  halves++
                }
              }
            }
        }
    expect(halves).toBeGreaterThan(0)
    expect(wholes).toBeGreaterThan(0)
    expect(edgeSides('0,0 10,0 10,10', (d) => d === 'M0 0L10 0')).toEqual({ whole: 'M10 0L10 10M0 0L10 10', halves: 'M0 0L10 0' })
    // drawn so: Kemadruma in North, a whole side unclipped and a shared one in halves, clipped to the cell
    const kem = item(c1, 'kemadruma')
    const html = await figureView(c1, kem, 'north')
    expect(html).toMatch(/<path d="[^"]+" class="fig-edge dash fig-m"><\/path>/)
    expect(html).toMatch(/<path d="[^"]+" class="fig-edge dash fig-m" clip-path="url\(#[^)]+-fe\d+\)"><\/path>/)
  })

  // Added (S13 fix after review 2, IN-yoga §4, §5): the status line's title said only that the value changes with the
  // birth time, never why, while the conditions card said why (`applicabilityReason`)
  it('S13-F16: where the outcome varies, the status line’s title and the spoken lines give the engine’s reason in the conditions card’s sentence; elsewhere neither does', () => {
    const rsm = item(unknown, 'raja:Su-Ma')
    expect(Y.presenceVaries(rsm)).toBe(true)
    const reason = Y.unknownTimeReason(rsm)
    expect(reason).not.toBeNull()
    const sentence = Y.APPLICABILITY_SENTENCES[reason!]
    expect(statusReason(rsm)).toBe(sentence)
    for (const shortened of [false, true]) expect(statusTitle(rsm, shortened)).toBe(`${VARIES_TITLE} ${sentence} ${Y.statusText(rsm)}`)
    const said = instanceWords(rsm, 'iast', DEFAULT_DISPLAY_SETTINGS, true).full
    const rule = { what: said, source: '', checks: [], tags: [] }
    const lines = spokenLines({ item: rsm, ring: ringOf(rsm), chartLine: 'Chart.', rule, said, withheld: null })
    expect(lines[0]).toBe(figureLine(rsm, said))
    expect(lines[1]).toBe(latinName(sentence))
    expect(lines[1]).toMatch(/^The birth time is unknown/)
    // every item whose outcome varies and has a reason says it; no other item does
    let varies = 0
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart)) {
        const r = statusReason(y)
        const w = instanceWords(y, 'iast', DEFAULT_DISPLAY_SETTINGS, true).full
        const sp = spokenLines({ item: y, ring: ringOf(y), chartLine: 'Chart.', rule: { what: w, source: '', checks: [], tags: [] }, said: w, withheld: null })
        if (Y.presenceVaries(y) && y.applicabilityReason) {
          expect(r, y.key).toBe(Y.APPLICABILITY_SENTENCES[y.applicabilityReason])
          expect(sp[1], y.key).toBe(latinName(r!))
          varies++
        } else {
          expect(r, y.key).toBeNull()
          expect(statusTitle(y, false), y.key).toBe(Y.presenceVaries(y) ? `${VARIES_TITLE} ${Y.statusText(y)}` : undefined)
          expect(statusTitle(y, true), y.key).toBe(Y.presenceVaries(y) ? `${VARIES_TITLE} ${Y.statusText(y)}` : Y.statusText(y))
          expect(sp[1], y.key).toBe(ringedLine(ringOf(y)))
        }
      }
    expect(varies).toBeGreaterThan(0)
  })

  // Added (S13 fix after review 2, IN-yoga §13.10): the fix-2 build led only a counted set by its place, so Kemadruma's
  // `× none of the seven but Mo` said no where and Sunaphā's `2 from Mo` no what
  it('S13-F17: every legend or listed row of a graha list names its place and its test, read alone (4 charts and Chennai 2000, every yoga)', () => {
    const PLACE = /^(?:\d+ from (?:As|Mo|Su)|with (?:Mo|Su)|kendra from (?:As|Mo)) /
    const TEST = /^(?:× )?(?:no tārāgraha|a tārāgraha|none of the seven but Mo|one of the seven but Mo|no graha|a graha|occupied, benefics only)$/
    let rows = 0
    for (const chart of [...CHARTS, chennai2000])
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        // every badge listed (no room on a tiny chart) and every badge placed, as the legend writes each
        const listed = listedClauses(y, m.badges.map((b) => ({ ...b, at: 1 })), EN)
        const d = figureDrawn(figureScene(chart, ringOf(y).ring, 'north', 522, 2, 'en', undefined, m))
        const legend = legendLines(y, m, d, EN).flatMap((l) => l.parts)
        for (const r of [...listed, ...legend]) {
          // a cancellation's row is no condition's
          const c = y.conditions.find((q) => `${y.key}/${q.id}` === r.key)
          if (!c || !['grahasIn', 'grahasInKendra'].includes(Y.readFactKey(c.factKey)?.name ?? '')) continue
          const text = runsText(r.runs)
          const place = PLACE.exec(text)
          expect(place, `${y.key} ${text}`).not.toBeNull()
          expect(text.slice(place![0].length), `${y.key} ${text}`).toMatch(TEST)
          expect(text.slice(place![0].length).startsWith('×'), `${y.key} ${text}`).toBe(!c.pass)
          rows++
        }
      }
    expect(rows).toBeGreaterThan(0)
    // the review's: Kemadruma's kendra row and Sunaphā's counted row, each with its place and its test
    const kem = item(c1, 'kemadruma')
    const km = figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)
    const kd = figureDrawn(figureScene(c1, ringOf(kem).ring, 'north', 522, 2, 'en', undefined, km))
    expect(legendLines(kem, km, kd, EN).flatMap((l) => l.parts.map((p) => runsText(p.runs)))).toContain('kendra from As × none of the seven but Mo')
    const sun = item(c1, 'sunapha')
    const sm = figureMarks(sun, DEFAULT_DISPLAY_SETTINGS)
    const texts = [...legendLines(sun, sm, figureDrawn(figureScene(c1, ringOf(sun).ring, 'north', 522, 2, 'en', undefined, sm)), EN).flatMap((l) => l.parts.map((p) => runsText(p.runs))), ...listedClauses(sun, sm.badges.map((b) => ({ ...b, at: 1 })), EN).map((l) => runsText(l.runs))]
    expect(texts).toContain('2 from Mo a tārāgraha')
    // Amala's: both halves of its test, its place first
    const am = item(c1, 'amala')
    const amTexts = listedClauses(am, figureMarks(am, DEFAULT_DISPLAY_SETTINGS).badges.map((b) => ({ ...b, at: 1 })), EN).map((l) => runsText(l.runs))
    expect(amTexts.some((t) => /^10 from As (?:× )?occupied, benefics only$/.test(t)), amTexts.join(' | ')).toBe(true)
  })

  // Added (wave 3 review 1 #12, S2 §6): "tārāgraha" names the five wherever it appears, as the conditions card's word
  // does: no badge, legend row, listed line or Show how line of the figure carried the title
  it('the term tārāgraha carries its title (Mars, Mercury, Jupiter, Venus or Saturn) in the figure’s badges, legend rows, listed lines and Show how lines, and nothing else does', async () => {
    const TERM = /[Tt]ārāgrahas?/
    const titled = (runs: readonly CaptionRun[]): void => {
      for (const r of runs) {
        if (r.title !== undefined) {
          expect(r.title, runsText(runs)).toBe(Y.TARA_TITLE)
          expect(r.text, runsText(runs)).toMatch(/^[Tt]ārāgrahas?$/)
        } else expect(TERM.test(r.text), `${runsText(runs)}: “${r.text}” untitled`).toBe(false)
      }
    }
    let badges = 0
    let lines = 0
    for (const chart of [c1, polar, delhi])
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        for (const b of m.badges) {
          expect(b.title, `${y.key} ${b.text}`).toBe(TERM.test(b.text) ? Y.TARA_TITLE : undefined)
          if (b.title !== undefined) badges++
        }
        const d = figureDrawn(figureScene(chart, ringOf(y).ring, 'north', 522, 2, 'en', undefined, m))
        for (const l of legendLines(y, m, d, EN)) for (const p of l.parts) titled(p.runs)
        for (const l of listedClauses(y, m.badges.map((b) => ({ ...b, at: 1 })), EN)) titled(l.runs)
        for (let k = 1; k <= howSteps(y).length; k++) {
          const h = howLine(y, k, EN)
          if (h === null) continue
          titled(h)
          if (h.some((r) => r.title !== undefined)) lines++
        }
      }
    expect(badges).toBeGreaterThan(0)
    expect(lines).toBeGreaterThan(0)
    // Sunaphā's counted row: `2 from Mo a ` then the titled term; the chart's badge carries an SVG title
    const sun = item(c1, 'sunapha')
    const sm = figureMarks(sun, DEFAULT_DISPLAY_SETTINGS)
    const row = legendLines(sun, sm, figureDrawn(figureScene(c1, ringOf(sun).ring, 'north', 522, 2, 'en', undefined, sm)), EN)
      .flatMap((l) => l.parts)
      .find((p) => runsText(p.runs) === '2 from Mo a tārāgraha')
    expect(row?.runs).toEqual([
      { text: '2 from Mo a ', varies: false },
      { text: 'tārāgraha', varies: false, title: Y.TARA_TITLE },
    ])
    const html = await figureView(c1, sun, 'north')
    expect(html).toMatch(new RegExp(`<g class="fbdg[^"]*\\bttl\\b[^"]*"[^>]*><title>${Y.TARA_TITLE}</title>`))
    // a badge has the hover title exactly where its words hold the term (its class `ttl`, which lets its box take the pointer)
    const gs = [...html.matchAll(/<g class="(fbdg [^"]*)"[^>]*>(<title>)?/g)]
    expect(gs.length).toBeGreaterThan(1)
    for (const g of gs) expect(/\bttl\b/.test(g[1]!), g[0]).toBe(g[2] !== undefined)
  })

  // Added (S13 fix after review 2, IN-yoga §13.3, §13.10): a wrapped row's fragments had no ground at the break and
  // touched, and the fix-2 build broke short clauses mid-phrase; a row now stands whole on its line or is one box
  it('S13-F18: a legend row stands whole where its words, its box’s right ground and the comma after it fit the column less the hang, else it is one box over lines of its own; none before the column is known; the hang and the box as the stylesheet draws them', () => {
    const m: FaceMeasure = (text) => [...text].length * 6
    const runs: CaptionRun[] = [{ text: 'Ju × exchange', varies: false }]
    const w = 13 * 6 + ROW_PAD + 6
    expect(rowFit(runs, ',', null, m)).toBeNull()
    expect(rowFit(runs, ',', w + ROW_HANG, m)).toBe('whole')
    expect(rowFit(runs, ',', w + ROW_HANG - 0.01, m)).toBe('long')
    expect(rowFit(runs, '', w + ROW_HANG - 6, m)).toBe('whole')
    // the first row of a line with no head starts the line's first line, which hangs nothing: the whole column (wave 3
    // review 1 #5: measured against the hung lines, it went long 12 px early)
    expect(rowFit(runs, ',', w, m, true)).toBe('whole')
    expect(rowFit(runs, ',', w - 0.01, m, true)).toBe('long')
    expect(rowFit(runs, ',', w, m)).toBe('long')
    // a head stands alone where its first row, with its separator and the row's ground on both sides (beside a head the
    // row keeps its left ground), does not fit the column; alone, it drops its separator (wave 3 review 1 #6, #14: a line
    // read `Conditions ·` with nothing after the dot)
    const head: CaptionRun[] = [{ text: `Conditions${HEAD_SEP}`, varies: false }]
    const line = { head, parts: [{ key: 'k', step: 1, runs, end: ',' }] }
    const beside = 'Conditions · '.length * 6 + 2 * ROW_PAD + 'Ju × exchange,'.length * 6
    expect(HEAD_SEP).toBe(' · ')
    expect(headAlone(line, null, m)).toBeNull()
    expect(headAlone(line, beside, m)).toBe(false)
    expect(headAlone(line, beside - 0.01, m)).toBe(true)
    expect(headAlone({ head: [], parts: line.parts }, 1, m)).toBe(false)
    expect(headAlone({ head, parts: [] }, 1000, m)).toBe(true)
    expect(headRuns(head, true)).toEqual([{ text: 'Conditions', varies: false }])
    expect(headRuns(head, false)).toEqual(head)
    expect(headRuns([{ text: '7', varies: true }, { text: HEAD_SEP, varies: false }], true)).toEqual([{ text: '7', varies: true }])
    // a Devanagari run at DEVA_EM of the line's size, as `captionWidth` measures a caption line
    const deva: CaptionRun[] = [{ text: 'गु', varies: false, mode: 'hi' }]
    expect(rowFit(deva, '', 2 * 6 * DEVA_EM + ROW_PAD + ROW_HANG, (t, px) => [...t].length * px * 0.5)).toBe('whole')
    const css = readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')
    expect(ROW_HANG).toBe(12)
    expect(css).toMatch(/\.view-yogas \.yf-legend > li \{\n {2}padding-left: 1em;\n {2}text-indent: -1em;\n\}/)
    expect(css).toMatch(/\.view-yogas \.yf-opt \{\n {2}margin-left: -2px;\n {2}padding: 1px 2px;/)
    // two rows on one line apart by their grounds alone: 2 px after a row followed by another, and between them a space
    // that takes no width and adds nothing to the line box, so the boxes meet and the words stand 4 px apart (review 2
    // of wave 3) while the legend's text holds the space (review 1 of wave 4: `lord of 4,Ma–Ve` with a `<wbr>` alone)
    expect(css).toMatch(/\.view-yogas \.yf-legend \.yf-e:not\(:last-child\) \{\n {2}margin-right: 2px;\n\}/)
    expect(css).toMatch(/\.view-yogas \.yf-legend \.yf-sp \{\n {2}font-size: 0;\n {2}line-height: 0;\n\}/)
    expect(readFileSync(resolve('src/renderer/src/instruments/yoga/YogaFigures.tsx'), 'utf8')).toMatch(/\{i > 0 && \(\n\s*<span className="yf-sp" aria-hidden="true">\n\s*\{' '\}\n\s*<\/span>\n\s*\)\}/)
    // beside a head the first row keeps its left ground (ROW_PAD on both sides in `headAlone`); a long row that starts
    // a headless line takes the hang too, so every long box ends its ground past the column
    expect(css).toMatch(/\.view-yogas \.yf-legend \.yf-head \+ \.yf-es > \.yf-e:first-child > \.yf-opt \{\n {2}margin-left: 0;\n\}/)
    expect(css).toMatch(/\.view-yogas \.yf-legend \.yf-e\.long > \.yf-opt \{\n {2}display: inline-block;\n {2}box-sizing: border-box;\n {2}width: calc\(100% \+ 4px\);/)
    expect(css).toMatch(/\.view-yogas \.yf-legend > li > \.yf-es:first-child > \.yf-e\.long:first-child > \.yf-opt \{\n {2}width: calc\(100% \+ 1em \+ 4px\);\n\}/)
    expect(css).toMatch(/\.view-yogas \.yf-legend \.yf-e\.whole \{\n {2}white-space: nowrap;\n\}/)
    expect(css).toMatch(/\.view-yogas \.yf-leg:focus-visible \.yf-opt\.act \{\n {2}outline: 1px dashed var\(--text-2\);\n {2}outline-offset: -1px;\n\}/)
    expect(css).not.toMatch(/yf-hd/)
    // the model sizes a Devanagari run by the kit's own DEVA_EM (kit/fit.ts, which it imports: no copy to drift)
    expect(captionWidth('गु', 12, 400, (_t, px) => px)).toBe(12 * DEVA_EM)
  })

  it('S13-F3: one badge per shown clause with a count or a role, in IN-yoga §13.2’s words, each placed on the chart or listed in words (4 charts, every yoga, 3 styles × 4 edges)', () => {
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        const at = `${chart.input.name} ${y.key}`
        const want = shown(y).filter((c) => c.refs && (c.refs.count !== null || c.refs.role !== null))
        expect(
          m.badges.map((b) => b.key),
          at,
        ).toEqual(shownClauses(y).filter(({ c }) => want.includes(c)).map(({ c }) => `${y.key}/${c.id}`))
        for (const b of m.badges) {
          // the words say the result by shape: × before a failing clause's, none before a passing one's; never ⇄ or "empty"
          expect(b.text.startsWith('× '), `${at} ${b.text}`).toBe(!b.pass)
          expect(b.text, at).not.toMatch(/⇄|empty/)
        }
        for (const style of STYLES)
          for (const s of SIZES) {
            const sc = figureScene(chart, ringOf(y).ring, style, s, 2, 'en', undefined, m)
            expect([...sc.badges.map((b) => b.key), ...sc.unplaced.map((b) => b.key)].sort(), `${at} ${style} ${s}`).toEqual(m.badges.map((b) => b.key).sort())
            // listed in words: the badges with no room, then the clauses with no place
            expect(
              listedClauses(y, sc.unplaced, EN).map((l) => l.key),
              `${at} ${style} ${s}`,
            ).toEqual([...sc.unplaced.map((b) => b.key), ...shownClauses(y).filter(({ c }) => noPlace(c)).map(({ c }) => `${y.key}/${c.id}`)])
          }
      }
    // the words, by refs (IN-yoga §13.2's table), on the reference charts
    const words = (chart: ChartResult, key: string, d: DisplaySettings = DEFAULT_DISPLAY_SETTINGS): string[] => figureMarks(item(chart, key), d).badges.map((b) => b.text)
    expect(words(c1, 'sunapha')).toEqual(['2 from Mo', 'no tārāgraha'])
    // Kemadruma's set is the seven grahas but the Moon, Rāhu and Ketu not counted (yogas §11 Q17): a node in the bhāva
    // never makes the words false (the Chennai 2000 chart's passing badge stands in the Lagna's sign, beside Ketu)
    expect(words(c1, 'kemadruma')).toEqual(['× no tārāgraha', '× none of the seven but Mo'])
    const k2 = item(chennai2000, 'kemadruma')
    expect(k2.present).toBe(true)
    expect(words(chennai2000, 'kemadruma')).toContain('none of the seven but Mo')
    expect(chennai2000.bodies.Ke.sign).toBe(chennai2000.lagna.sign)
    // a benefic aspecting Jupiter is Jupiter `aspected by a benefic`, never `benefic aspect` (read as Jupiter's own)
    expect(words(c1, 'gajakesari')).toEqual(['× with a benefic', '× aspected by a benefic'])
    // a houseFrom badge words the places its clause requires, which × denies (the Moon is in the 4th from Jupiter):
    // never the place found, which × would leave reading as a fact denied
    expect(words(c1, 'sakata')).toEqual(['× 6, 8 or 12 from Ju'])
    // a present Rāja draws its passing clauses (SCOPE C94): its lordships and the association that holds; an absent one
    // the association group that fails, each of its three ways denied
    expect(words(c1, 'raja:Ma-Ve')).toEqual(['lord of 5', 'lord of 4', 'one sign'])
    expect(words(c1, 'raja:Ma-Ju')).toEqual(['× one sign', '× mutual aspect', '× exchange'])
    // Amala's two clauses, which stand in one bhāva when the Moon is in the Lagna, told apart by their reference
    const amala = yogasOf(c1).find((y) => y.id === 'amala')!
    expect(words(c1, amala.key)).toEqual(figureMarks(amala, DEFAULT_DISPLAY_SETTINGS).badges.map((b) => b.text))
    const am = shownClauses(amala).filter(({ c }) => c.refs?.role === 'onlyBenefic')
    // both halves of the engine's test, occupied and only by benefics (fix after review 2: `× 10 from As: benefics only`
    // over an empty 10th read as true, no malefic there)
    expect(am.map(({ c }) => badgeWords(c, DEFAULT_DISPLAY_SETTINGS)!.replace(/^× /, ''))).toEqual(['10 from As: occupied, benefics only', '10 from Mo: occupied, benefics only'])
    // a present Nīcabhaṅga draws only its passing clauses (SCOPE C94), so `exalted in navāṃśa` needs a chart where it holds
    const nbMe = yogasOf(delhi1990).find((y) => y.key === 'neechabhanga:Me')!
    expect(nbMe.present).toBe(true)
    expect(delhi1990.bodies.Me.sign).toBe(11)
    expect(nbMe.conditions.find((c) => c.id === 'e')).toMatchObject({ pass: true, refs: { grahas: ['Me'], signs: [5], role: 'navamsha' } })
    expect(words(delhi1990, 'neechabhanga:Me')).toContain('exalted in navāṃśa')
    // and `aspects X` (a dispositor's aspect) a chart where no cancellation holds: the absent item's failing group
    const nbMo = yogasOf(delhi1997).find((y) => y.key === 'neechabhanga:Mo')!
    expect(nbMo.present).toBe(false)
    expect(delhi1997.bodies.Mo.sign).toBe(7)
    expect(shownClauses(nbMo).map(({ c }) => c.id)).toEqual(['a.lagna', 'a.moon', 'b.lagna', 'b.moon', 'c.lagna', 'c.moon', 'd', 'e', 'f'])
    expect(words(delhi1997, 'neechabhanga:Mo')).toContain('× aspects Mo')
    const all = new Set(BADGE_CHARTS.flatMap((c) => yogasOf(c).flatMap((y) => figureMarks(y, DEFAULT_DISPLAY_SETTINGS).badges.map((b) => b.text.replace(/^× /, '')))))
    for (const w of ['own, mūlatrikoṇa or exalted', 'not debilitated', 'debilitated', 'not combust', 'malefic', '10 from As: occupied, benefics only', 'exalted in navāṃśa', 'aspects Mo', 'aspected by a benefic', 'none of the seven but Mo', 'kendra from As', '6, 8 or 12 from As']) expect(all.has(w), w).toBe(true)
    for (const w of ['benefic aspect']) expect(all.has(w), w).toBe(false)
    // × has one reading on every badge: a houseFrom clause's words are its required places (HOUSE_TESTS), so a badge
    // never states the place found; a graha list's count is the place it counts, the requirement
    let counted = 0
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const { c } of shownClauses(y)) {
          if (Y.readFactKey(c.factKey)?.name !== 'houseFrom' || !c.refs || c.refs.count === null) continue
          counted++
          const t = HOUSE_TESTS[c.id]
          expect(t, `${y.key} ${c.id}`).toBeDefined()
          const w = badgeWords(c, DEFAULT_DISPLAY_SETTINGS)!.replace(/^× /, '')
          // the place found is not the requirement's words unless the clause requires exactly that place
          expect(w.startsWith(`${c.refs.count} from`) && !(t!.houses.length === 1 && t!.houses[0] === c.refs.count && !t!.not), `${y.key} ${c.id}: ${w}`).toBe(false)
          // the clause passes exactly when the place found is (or, with not, is not) one of the required places
          expect(t!.houses.includes(c.refs.count) !== (t!.not === true), `${y.key} ${c.id} at ${c.refs.count}`).toBe(c.pass)
        }
    expect(counted).toBeGreaterThan(0)
    // HOUSE_TESTS holds the catalog's own sets: every `inHouseFrom` condition of a yoga (a cancellation's has no badge)
    const catalog = readFileSync(resolve('src/engine/yogas/catalog.ts'), 'utf8')
    const sets: Readonly<Record<string, readonly number[]>> = { KENDRA, DUSTHANA, SIX_SEVEN_EIGHT: JSON.parse(/const SIX_SEVEN_EIGHT = (\[[\d, ]+\])/.exec(catalog)![1]!) as number[] }
    const found: Record<string, { houses: readonly number[]; not?: true }> = {}
    for (const line of catalog.split('\n')) {
      if (line.includes('ruleId:')) continue
      for (const m of line.matchAll(/cond\('([\w.]+)', (not\()?inHouseFrom\([^,]+, '\w+', (\w+|\[[\d, ]+\])\)/g)) found[m[1]!] = { houses: sets[m[3]!] ?? (JSON.parse(m[3]!) as number[]), ...(m[2] ? { not: true as const } : {}) }
    }
    expect(Object.keys(found).length).toBeGreaterThan(15)
    expect(HOUSE_TESTS).toEqual(found)
    // in the label script: the abbreviations the chart's tokens beside them are drawn in, never a Latin one beside ल
    expect(words(c1, 'sunapha', HI_DISPLAY)).toEqual(['2 from चं', 'no tārāgraha'])
    expect(words(c1, 'sakata', HI_DISPLAY)).toEqual(['× 6, 8 or 12 from गु'])
    expect(words(c1, 'kemadruma', HI_DISPLAY)).toEqual(['× no tārāgraha', '× none of the seven but चं'])
    const LATIN_ABBR = /\b(?:As|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const b of figureMarks(y, HI_DISPLAY).badges) for (const w of [b.text, ...Object.values(b.by)]) expect(w, `${chart.input.name} ${y.key}`).not.toMatch(LATIN_ABBR)
    // a badge's own graha is its fact's first graha argument, never the refs' first (canonical order, IR-YO §2.2):
    // Delhi 1997's absent Nīcabhaṅga Mo clause d, `fullAspect(Ma,Mo)`, is Mars's, `aspects Mo` (by the Moon `aspected
    // by Ma`); Mars stands in Virgo, the 2nd from the Leo Lagna
    const nb = item(delhi1997, 'neechabhanga:Mo')
    const d = shownClauses(nb).find(({ c }) => c.factKey === 'fullAspect(Ma,Mo)')!.c
    expect(d.refs!.grahas).toEqual(['Mo', 'Ma'])
    expect(badgeSubject(d)).toBe('Ma')
    const db = figureMarks(nb, DEFAULT_DISPLAY_SETTINGS).badges.find((b) => b.key === `${nb.key}/${d.id}`)!
    expect({ text: db.text, subject: db.subject, names: db.names, by: db.by }).toEqual({ text: '× aspects Mo', subject: 'Ma', names: ['Ma', 'Mo'], by: { Mo: '× aspected by Ma' } })
    expect([delhi1997.lagna.sign, delhi1997.bodies.Ma.sign]).toEqual([4, 5])
    expect(listedLines(listedClauses(nb, [{ ...db, at: 2 }], EN), KNOWN_HEAD).map(listedText)[0]).toBe('Bhāva 2 · Ma × aspects Mo')
    // Gajakesarī's benefic badges are Jupiter's (`beneficsConjunct(Ju)`, `beneficsFullAspect(Ju)`), whatever the benefics
    expect(figureMarks(item(c1, 'gajakesari'), DEFAULT_DISPLAY_SETTINGS).badges.map((b) => b.subject)).toEqual(['Ju', 'Ju'])
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const b of figureMarks(y, DEFAULT_DISPLAY_SETTINGS).badges) {
          const c = y.conditions.find((q) => `${y.key}/${q.id}` === b.key)!
          const first = Y.readFactKey(c.factKey)!.args.find((a) => (c.refs!.grahas as readonly string[]).includes(a))
          if (b.subject !== null && c.refs!.grahas.length > 1) expect(b.subject, `${chart.input.name} ${b.key}`).toBe(first)
          // its words never name its own graha, nor another graha's the words it would stand by there
          if (b.subject !== null) expect(b.text, `${chart.input.name} ${b.key}`).not.toMatch(new RegExp(`\\b${b.subject}\\b`))
          for (const [g, w] of Object.entries(b.by)) expect(w, `${chart.input.name} ${b.key} by ${g}`).not.toMatch(new RegExp(`\\b${g}\\b`))
        }
    // listed in words, one line per bhāva the badges would have stood in, a graha's led by its abbreviation (§13.3)
    const lost = figureMarks(item(c1, 'raja:Ma-Ve'), DEFAULT_DISPLAY_SETTINGS).badges.map((b) => ({ ...b, at: b.subject === null ? b.house : 2 }))
    const rmv = listedLines(listedClauses(item(c1, 'raja:Ma-Ve'), lost, EN), KNOWN_HEAD)
    expect(rmv.map((l) => ({ keys: l.keys, text: listedText(l) }))).toEqual([
      {
        keys: lost.map((b) => b.key),
        text: 'Bhāva 2 · Ma lord of 5, Ve lord of 4, Ma–Ve one sign',
      },
    ])
    expect(listedLines(listedClauses(item(c1, 'raja:Ma-Ve'), lost, HI_LANG), KNOWN_HEAD).map(listedText)).toEqual(['Bhāva 2 · मं lord of 5, शु lord of 4, मं–शु one sign'])
    // a clause with no place: its label, result and fact, as IR-YO §3.2 lists it
    const nbMa = item(delhi1995, 'neechabhanga:Ma')
    expect([nbMa.present, delhi1995.lagna.sign, delhi1995.bodies.Ma.sign]).toEqual([false, 3, 3])
    const bare = shownClauses(nbMa).filter(({ c }) => noPlace(c))
    expect(bare.map(({ c }) => c.id)).toEqual(['a.moon'])
    const bareText = listedLines(listedClauses(nbMa, [], EN), KNOWN_HEAD).map(listedText)
    expect(bareText).toEqual(['Dispositor Mo in a kendra from Mo: fails. Mo not counted from itself.'])
    // and a clause about no graha: Delhi 1997's, no graha of the seven exalted in the Moon's debilitation sign
    expect(listedLines(listedClauses(nb, [], EN), KNOWN_HEAD).map(listedText)).toEqual([
      'A graha exalted in Mo’s debilitation sign, in a kendra from As: fails. No graha of the seven exalted in Mo’s debilitation sign.',
      'A graha exalted in Mo’s debilitation sign, in a kendra from Mo: fails. No graha of the seven exalted in Mo’s debilitation sign.',
    ])
    // its label and its fact are S2's runs in the label mode (as the conditions card's Condition column), whose plain
    // English is the engine's `label` and `fact` word for word (IN-yoga §13.3; the review build wrote the engine's English
    // `the Moon` under Devanagari labels)
    let bares = 0
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const { c } of shownClauses(y).filter(({ c: q }) => noPlace(q))) {
          expect(Y.plainText(Y.conditionLabel(y, c)!.parts), `${chart.input.name} ${y.key}/${c.id}`).toBe(c.label)
          if (c.fact) expect(Y.plainText(noPlaceFactParts(y, c)!), `${chart.input.name} ${y.key}/${c.id}`).toBe(c.fact)
          bares++
        }
    expect(bares).toBeGreaterThan(1)
    const hiBare = listedLines(listedClauses(nbMa, [], HI_LANG), KNOWN_HEAD)
    expect(hiBare.map(listedText)).toEqual(['Dispositor चं in a kendra from चं: fails. चं not counted from itself.'])
    const hiRuns = hiBare.flatMap((l) => l.parts.flatMap((q) => q.runs))
    expect(hiRuns.filter((r) => r.mode !== undefined).every((r) => r.mode === 'hi' && /^[\u0900-\u097F]+$/u.test(r.text))).toBe(true)
    expect(hiRuns.filter((r) => r.mode === undefined).map((r) => r.text).join('')).not.toMatch(/\b(?:Moon|Mars|Mo|Ma)\b/)
    // a lordship's words are its ref's houses; a count's its count and reference
    const lord = yogasOf(c1).flatMap((y) => shownClauses(y)).find(({ c }) => c.refs?.role === 'lord')!.c
    expect(badgeWords(lord, DEFAULT_DISPLAY_SETTINGS)).toBe(`${lord.pass ? '' : '× '}lord of ${lord.refs!.houses.join(', ')}`)
    // a houseFrom clause's words are its required places (above; a counted place of 1 from a graha reads `with` it, IR-YO
    // §9 D14: S13-F13's Kemadruma rows); the dignity words are the label's (`not in inimical sign`)
    let inimical = 0
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const { c } of shownClauses(y)) {
          const at = `${chart.input.name} ${y.key}/${c.id}`
          const x = c.pass ? '' : '× '
          if (c.id === 'notEnemySign' && c.refs?.role === 'dignity') {
            inimical++
            expect(badgeWords(c, DEFAULT_DISPLAY_SETTINGS), at).toBe(`${x}not in inimical sign`)
          }
        }
    expect(inimical).toBeGreaterThan(0)
    // a listed line's comma ends the clause before it, its box's last glyph (wave 3 review 1 #4: after the box it stood a
    // word space off), so a wrap comes after the comma and a line never starts with one (§13.3; the fix build began
    // East's Delhi line `, Mo 7 from As`)
    expect(rmv[0]!.parts.map((q) => q.end)).toEqual([',', ',', ''])
  })

  it('S13-F3: under an unknown time a listed clause’s words are in the varies mark exactly where the engine says its clause varies, its lead only where its graha is the varying value, and every line’s bhāva (IN-yoga §13.3, R-K)', () => {
    // the head's lookup: the engine leaves the houses open on the unknown-time chart, on no known one
    expect(factVaries(unknown, 'houses')).toBe(true)
    for (const chart of [c1, polar, delhi, chennai2000]) expect(factVaries(chart, 'houses'), chart.input.name).toBe(false)
    let inMark = 0
    let plain = 0
    let heads = 0
    for (const y of yogasOf(unknown))
      for (const style of STYLES)
        for (const s of SIZES)
          for (const dpr of [1, 2]) {
            const sc = figureScene(unknown, ringOf(y).ring, style, s, dpr, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS))
            const listed = listedClauses(y, sc.unplaced, EN)
            for (const l of listed) {
              const c = y.conditions.find((q) => `${y.key}/${q.id}` === l.key)!
              const b = sc.unplaced.find((q) => q.key === l.key)
              const at = `${y.key} ${style} ${s} dpr ${dpr} ${l.key}`
              // a badge's lead apart from its words: the graha marked only where it is the clause's varying value (a
              // lord the engine names, or a label restating one); the words whole where the clause varies; a no-place
              // clause its result and its fact
              // a symmetric relation's lead names both its grahas, its own first (`Su–Me one sign`, IN-yoga §13.3)
              const who = b?.subject ? [b.subject, ...(['sameSign', 'mutualFullAspect', 'exchange'].includes(Y.readFactKey(c.factKey)?.name ?? '') ? c.refs!.grahas.filter((g) => g !== b.subject) : [])].join('–') : ''
              const lead = b?.subject ? ((Y.readFactKey(c.factKey)?.name === 'lordOf' && c.valueVaries === true) || labelVaries(y, c) ? [who] : []) : []
              // a graha list's row: its place plain (the rule's own), its test with its `×` in the mark (§13.10)
              const list = !b?.subject && ['grahasIn', 'grahasInKendra'].includes(Y.readFactKey(c.factKey)?.name ?? '')
              const test = list ? l.runs[l.runs.length - 1]!.text : b?.text
              if (list) expect(l.runs[0], at).toMatchObject({ varies: false })
              const words = noPlace(c) ? [...(c.passVaries ? [Y.passWord(c.pass)] : []), ...(c.valueVaries && c.fact ? [runsText(l.runs).split('. ')[1]!.replace(/\.$/, '')] : [])] : c.valueVaries || c.passVaries ? [test!] : []
              expect(marked(l.runs), at).toEqual([...lead, ...words])
              if (b?.subject) expect(runsText(l.runs), at).toBe(`${who} ${b.text}`)
              inMark += lead.length + words.length
              plain += l.runs.filter((r) => !r.varies).length
            }
            // every line's bhāva in the varies mark (counted from the working Lagna), its words plain
            for (const line of listedLines(listed, UNKNOWN_HEAD))
              if (line.keys.some((k) => sc.unplaced.some((q) => q.key === k))) {
                const h = sc.unplaced.find((q) => q.key === line.keys[0])!.at
                expect(line.head, `${y.key} ${style} ${s} ${line.keys.join(' ')}`).toEqual([
                  { text: 'Bhāva ', varies: false },
                  { text: String(h), varies: true },
                  { text: ' · ', varies: false },
                ])
                heads++
              } else expect(line.head).toEqual([])
          }
    expect(inMark).toBeGreaterThan(0)
    expect(plain).toBeGreaterThan(0)
    expect(heads).toBeGreaterThan(0)
    // the review's: Rāja Su–Ma at 402 in East lists Su's lordship, `Su` plain (the fact's own argument), `lord of 10`
    // in the mark, under `Bhāva 10` in the mark
    const rsm = item(unknown, 'raja:Su-Ma')
    const sc = figureScene(unknown, ringOf(rsm).ring, 'east', 402, 2, 'en', undefined, figureMarks(rsm, DEFAULT_DISPLAY_SETTINGS))
    const su = listedClauses(rsm, sc.unplaced, EN).find((l) => runsText(l.runs).startsWith('Su lord of'))
    expect(su?.runs).toEqual([
      { text: 'Su ', varies: false },
      { text: 'lord of 10', varies: true },
    ])
    expect(listedLines(listedClauses(rsm, sc.unplaced, EN), UNKNOWN_HEAD).find((l) => l.keys.includes(su!.key))?.head[1]).toEqual({ text: '10', varies: true })
    // Viparīta's lord is the varying value: listed, the clause whose label restates the lord (`lordInDusthana`, the failing
    // group of the absent Harṣa) marks its lead, and so does the `lord` clause itself, with its words (`lordOf(6)`; drawn
    // as a present item's, which shows its passing clauses, SCOPE C94)
    const vh = item(unknown, 'viparita.harsha')
    const listedOf = (y: YogaResultItem): ReturnType<typeof listedClauses> =>
      listedClauses(
        y,
        figureMarks(y, DEFAULT_DISPLAY_SETTINGS).badges.map((b) => ({ ...b, at: 6 })),
        EN,
      )
    expect(listedOf(vh).find((l) => l.key === `${vh.key}/lordInDusthana`)?.runs[0]).toEqual({ text: 'Ma', varies: true })
    const vp = { ...vh, present: true }
    expect(listedOf(vp).find((l) => l.key === `${vp.key}/lord`)?.runs[0]).toEqual({ text: 'Ma', varies: true })
  })

  it('S13-F3: under Devanagari numerals the badges’ numbers and the listed lines’ bhāvas are in Devanagari digits, as the chart numbers its cells; the digits stay in the plain run (IN-yoga §13.2, §13.3)', async () => {
    const DEVA_NUM: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' } }
    const words = (key: string): string[] => figureMarks(item(c1, key), DEVA_NUM).badges.map((b) => b.text)
    expect(words('sunapha')).toEqual(['२ from Mo', 'no tārāgraha'])
    expect(words('sakata')).toEqual(['× ६, ८ or १२ from Ju'])
    expect(words('raja:Ma-Ve')).toEqual(['lord of ५', 'lord of ४', 'one sign'])
    for (const chart of BADGE_CHARTS)
      for (const y of yogasOf(chart))
        for (const b of figureMarks(y, DEVA_NUM).badges) for (const w of [b.text, ...Object.values(b.by)]) expect(w, `${chart.input.name} ${y.key}`).not.toMatch(/[0-9]/)
    const lost = figureMarks(item(c1, 'raja:Ma-Ve'), DEVA_NUM).badges.map((b) => ({ ...b, at: 2 }))
    expect(listedLines(listedClauses(item(c1, 'raja:Ma-Ve'), lost, { mode: 'en', display: DEVA_NUM }), { numerals: 'devanagari', varies: false }).map(listedText)).toEqual(['Bhāva २ · Ma lord of ५, Ve lord of ४, Ma–Ve one sign'])
    // the digits are numbers, not Sanskrit: the caption's runs and the chart's badge keep them out of `sa-Deva`
    expect(captionRuns('Bhāva १० · ')).toEqual([{ text: 'Bhāva १० · ', deva: false }])
    expect(captionRuns('Bhāva १० · मं lord of ५')).toEqual([
      { text: 'Bhāva १० · ', deva: false },
      { text: 'मं', deva: true },
      { text: ' lord of ५', deva: false },
    ])
    const y = item(c1, 'sunapha')
    const html = await markup(
      await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: 522, table: false, figure: { ring: ringOf(y).ring, spoken: '', marks: figureMarks(y, DEVA_NUM), upTo: null } }),
      { ...DEVA_NUM, chartStyle: 'north' },
    )
    const texts = [...html.matchAll(/<g class="fbdg[^"]*"[^>]*>.*?<text [^>]*>(.*?)<\/text>/g)].map((m) => m[1]!)
    expect(texts).toContain('२ from Mo')
  })

  it('S13-F3: a badge stands by its graha (or, about no graha, in its bhāva), and reads as its own: by nearness, or by a leader from its outline to 2 px short of its graha’s mark (4 charts, every yoga, 3 styles × 4 edges)', () => {
    let led = 0
    let near = 0
    let moved = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        for (const style of STYLES)
          for (const s of SIZES) {
            const sc = figureScene(chart, ringOf(y).ring, style, s, 2, 'en', undefined, m)
            const at = `${chart.input.name} ${y.key} ${style} ${s}`
            for (const b of sc.badges) {
              const spec = m.badges.find((q) => q.key === b.key)!
              const cell = sc.cells.find((c) => c.sign === b.sign)!
              const tokenSign = (id: string | null): number | undefined => sc.tokens.find((t) => t.kind === 'natal' && t.id === id)?.sign
              // about no graha: in its bhāva, or (a graha list over several bhāvas) in its first listed graha's cell
              if (spec.subject === null) {
                if (spec.cellOf === null) expect(cell.house, `${at} ${b.key}`).toBe(spec.house)
                else expect(b.sign, `${at} ${b.key}`).toBe(tokenSign(spec.cellOf))
              } else {
                // by its graha or, a relation's, by another graha it names, in the words that stand there
                expect(spec.names, `${at} ${b.key}`).toContain(b.subject)
                expect(tokenSign(b.subject), `${at} ${b.key}`).toBe(b.sign)
                expect(b.text, `${at} ${b.key}`).toBe(b.subject === spec.subject ? spec.text : spec.by[b.subject!])
                if (b.subject !== spec.subject) moved++
              }
              // on the device grid, 14 px high, its text inside it
              expect(b.box.y1 - b.box.y0).toBe(BADGE_H)
              expect([b.box.x0 * 2, b.box.y0 * 2].every(Number.isInteger), `${at} ${b.key}`).toBe(true)
              if (b.leader) {
                led++
                expect(b.subject, `${at} ${b.key}`).not.toBeNull()
                const own = sc.tokens.find((t) => t.kind === 'natal' && t.id === b.subject)!
                expect(boxGap({ x0: Math.min(b.leader.x1, b.leader.x2), y0: Math.min(b.leader.y1, b.leader.y2), x1: Math.max(b.leader.x1, b.leader.x2), y1: Math.max(b.leader.y1, b.leader.y2) }, own.ink), `${at} ${b.key}`).toBeGreaterThanOrEqual(LEADER_SHORT - 0.01)
                // its foot on the outline's straight run, past the corner radius by a pixel; and centred on no token its
                // clause does not name that stands as near as its own graha's ink (it would read as that graha's)
                const down = b.leader.x1 === b.leader.x2
                expect(down ? Math.min(b.leader.x1 - b.box.x0, b.box.x1 - b.leader.x1) : Math.min(b.leader.y1 - b.box.y0, b.box.y1 - b.leader.y1), `${at} ${b.key}`).toBeGreaterThanOrEqual(LEADER_FOOT - 0.01)
                const c = down ? (b.box.x0 + b.box.x1) / 2 : (b.box.y0 + b.box.y1) / 2
                const on = sc.tokens.filter((t) => t.kind === 'natal' && t.sign === b.sign && !spec.names.includes(t.id) && (down ? t.ink.x0 <= c && c <= t.ink.x1 : t.ink.y0 <= c && c <= t.ink.y1) && boxGap(b.box, t.ink) <= boxGap(b.box, own.ink))
                expect(on.map((t) => t.id), `${at} ${b.key}`).toEqual([])
              } else near++
            }
          }
      }
    // both readings occur: most badges stand by their graha alone, a crowded row's take a leader; a relation's badge
    // stands by its other graha where its own has no room
    expect(LEADER_FOOT).toBe(BADGE_RX + 1)
    expect(near).toBeGreaterThan(led)
    expect(led).toBeGreaterThan(0)
    expect(moved).toBeGreaterThan(0)
    // CHART1's failing Kemadruma kendra clause stands where Jupiter, which breaks it, stands (bhāva 10), never in bhāva 1
    const kem = item(c1, 'kemadruma')
    const kb = figureMarks(kem, DEFAULT_DISPLAY_SETTINGS).badges.find((b) => b.key === 'kemadruma/kendraFromLagnaEmpty')!
    expect({ subject: kb.subject, cellOf: kb.cellOf, house: kb.house }).toEqual({ subject: null, cellOf: 'Ju', house: 1 })
    let inJu = 0
    for (const style of STYLES)
      for (const s of SIZES) {
        const sc = figureScene(c1, ringOf(kem).ring, style, s, 2, 'en', undefined, figureMarks(kem, DEFAULT_DISPLAY_SETTINGS))
        const placed = sc.badges.find((b) => b.key === kb.key)
        const lost = sc.unplaced.find((b) => b.key === kb.key)
        if (placed) {
          inJu++
          expect(sc.cells.find((c) => c.sign === placed.sign)?.house, `${style} ${s}`).toBe(10)
        } else expect(lost?.at, `${style} ${s}`).toBe(10)
      }
    expect(inJu).toBeGreaterThan(0)
  })

  it('S13-F4: the veto hatch is a cancellation’s ∪ refs.houses, drawn at that cancellation’s Show how step only, with the chart’s own masked hatch, revealed as a mark of its step', async () => {
    const kem = item(c1, 'kemadruma')
    const steps = howSteps(kem)
    expect(steps.map((h) => h.kind)).toEqual(['clause', 'clause', 'cancel', 'cancel', 'cancel'])
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const at = `${chart.input.name} ${y.key}`
        expect(figureMarks(y, DEFAULT_DISPLAY_SETTINGS).veto, at).toEqual(
          howSteps(y).flatMap((h) => (h.kind === 'cancel' ? housesOf(h.rule.conditions).map((house) => ({ house, step: h.step, varies: h.rule.conditions.some((c) => vary(c) && (c.refs?.houses ?? []).includes(house)), holds: h.rule.applies })) : [])),
        )
      }
    const sc = figureScene(c1, ringOf(kem).ring, 'north', 402, 2, 'en', undefined, figureMarks(kem, DEFAULT_DISPLAY_SETTINGS))
    for (const [i, h] of steps.entries()) {
      const want = h.kind === 'cancel' ? housesOf(h.rule.conditions) : []
      expect(want.length > 0 || h.kind === 'clause', `step ${i + 1}`).toBe(true)
      expect(sc.cells.filter((c) => c.fig?.veto.includes(i + 1)).map((c) => c.house).sort((a, b) => a - b), `step ${i + 1}`).toEqual(want)
      // drawn at every step, shown at its own: the step's hatch on, every other cancellation's held off; whole where the
      // cancellation holds, broken where it does not (IN-yoga §13.1: the shape says the result, not the step line alone)
      const html = await figureView(c1, kem, 'north', i + 1)
      const open = h.kind === 'cancel' && !h.rule.applies
      expect(housesIn(html, /<polygon [^>]*class="hatch fig-m" data-house="(\d+)"/g), `step ${i + 1}`).toEqual(open ? [] : want)
      expect(housesIn(html, /<polygon [^>]*fill="url\(#[^)]+-hatch-o\)" class="hatch open fig-m" data-house="(\d+)"/g), `step ${i + 1}`).toEqual(open ? want : [])
      expect(sc.cells.filter((c) => c.fig?.vetoOpen.includes(i + 1)).map((c) => c.house).sort((a, b) => a - b), `step ${i + 1}`).toEqual(open ? want : [])
      if (h.kind === 'cancel') {
        const shown = sc.cells.filter((c) => want.includes(c.house)).map((c) => figShown(c.fig!, i + 1))
        for (const f of shown) expect({ veto: f.veto, open: f.open }, `step ${i + 1}`).toEqual({ veto: !open, open })
        expect(keyMarks(figureDrawn(sc), i + 1), `step ${i + 1}`).toMatchObject({ veto: !open, open })
        // an absent item's step line ends with S2's note: none of its cancellations is in force
        expect(runsText(howLine(kem, i + 1, EN)!), `step ${i + 1}`).toMatch(new RegExp(`: ${Y.cancelResultWord(h.rule.applies, false)}\\. ${Y.CANCEL_ABSENT_NOTE.replace(/[.;]/g, '\\$&')}$`))
      }
    }
    // CHART1's absent Kemadruma: the Moon's cancellation does not hold (its hatch broken), the two kendra ones hold
    expect(kem.present).toBe(false)
    expect(kem.cancellations.map((k) => k.applies)).toEqual([false, true, true])
    // every cancellation's step line on the four charts ends with its result on a present item, with the note on an absent one
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const h of howSteps(y))
          if (h.kind === 'cancel') expect(runsText(howLine(y, h.step, EN)!).endsWith(y.present ? `: ${Y.cancelResultWord(h.rule.applies, true)}` : Y.CANCEL_ABSENT_NOTE), `${chart.input.name} ${y.key}`).toBe(true)
    // at rest no hatch shows; each stands held off, so it comes in over the explain duration at its step
    const rest = await figureView(c1, kem, 'north')
    expect(rest).not.toMatch(/class="hatch(?: open)? fig-m"/)
    expect(housesIn(rest, /<polygon [^>]*class="hatch(?: open)? fig-m off" data-house="(\d+)"/g)).toEqual(figureMarks(kem, DEFAULT_DISPLAY_SETTINGS).veto.map((v) => v.house).sort((a, b) => a - b))
    expect(rest).toMatch(/<g class="hatches"[^>]*mask="url\(#[^)]+\)"/)
    expect(rest, 'a known time: no cancellation edge dotted').not.toContain('fig-edge dot')
    // the unknown time (IN-yoga §13.1): a cancellation whose condition the birth time decides dots its bhāvas' edge with
    // the hatch at its step, held off at every other (the review's: Śakaṭa's `moonKendraFromLagna` and Kemadruma's
    // `kendraFromLagna`, the noon Lagna's kendras 1, 4, 7 and 10)
    let varying = 0
    for (const key of ['sakata', 'kemadruma']) {
      const y = item(unknown, key)
      const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
      const sc = figureScene(unknown, ringOf(y).ring, 'north', 402, 2, 'en', undefined, m)
      const own = new Set(m.dot.map((d) => d.house))
      for (const h of howSteps(y)) {
        if (h.kind !== 'cancel') continue
        const want = housesOf(h.rule.conditions.filter(vary))
        varying += want.length
        expect(sc.cells.filter((c) => c.fig?.vetoDot.includes(h.step)).map((c) => c.house).sort((a, b) => a - b), `${key} step ${h.step}`).toEqual(want)
        for (const c of sc.cells.filter((q) => want.includes(q.house))) expect(figShown(c.fig!, h.step), `${key} step ${h.step} bhāva ${c.house}`).toMatchObject({ dot: true, dash: false, veto: h.rule.applies, open: !h.rule.applies })
        // drawn: dotted at its step with the hatch; the key keys the dotted edge and the hatch there
        const html = await figureView(unknown, y, 'north', h.step)
        const dotted = housesIn(html, /<g data-house="(\d+)"><clipPath[^>]*><polygon [^>]*><\/polygon><\/clipPath><path [^>]*class="fig-edge dot fig-m"/g)
        for (const house of want) expect(dotted, `${key} step ${h.step}`).toContain(house)
        expect(keyMarks(figureDrawn(sc), h.step), `${key} step ${h.step}`).toMatchObject({ ...(want.length > 0 ? { dot: true } : {}), veto: h.rule.applies, open: !h.rule.applies })
        // at rest a bhāva dotted by the cancellation alone stands held off
        const restHtml = await figureView(unknown, y, 'north')
        const restOn = housesIn(restHtml, /<g data-house="(\d+)"><clipPath[^>]*><polygon [^>]*><\/polygon><\/clipPath><path [^>]*class="fig-edge dot fig-m"/g)
        for (const house of want.filter((x) => !own.has(x))) expect(restOn, `${key} rest`).not.toContain(house)
      }
    }
    expect(varying).toBeGreaterThan(0)
    expect(figureMarks(item(unknown, 'sakata'), DEFAULT_DISPLAY_SETTINGS).veto.filter((v) => v.varies).map((v) => v.house)).toEqual(expect.arrayContaining([1, 4, 7, 10]))
  })

  it('S13-F5: the marks never move the chart: every token and ring stands where it stands with no marks, for every yoga (4 charts × 3 styles × 4 edges)', () => {
    const where = (sc: Scene): string => JSON.stringify([sc.tokens.map((t) => [t.id, t.abbr.x, t.base]), sc.audit.regions.flatMap((r) => r.rings ?? [])])
    for (const chart of CHARTS)
      for (const style of STYLES)
        for (const s of SIZES) {
          const plain = where(figureScene(chart, PLANET_IDS, style, s, 2))
          for (const y of yogasOf(chart)) expect(where(figureScene(chart, PLANET_IDS, style, s, 2, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS))), `${chart.input.name} ${y.key} ${style} ${s}`).toBe(plain)
        }
  })

  it('S13-F6: verify() holds with every yoga’s badges and leaders in North, South and East at 395, 402, 522 and 599, DPR 1 and 2 (CHART1, unknown time, polar, Delhi 1962)', () => {
    let n = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
        for (const style of STYLES)
          for (const s of SIZES)
            for (const dpr of [1, 2]) {
              const sc = figureScene(chart, ringOf(y).ring, style, s, dpr, 'en', undefined, m)
              expect(verifyScene(sc.audit), `${chart.input.name} ${y.key} ${style} ${s} dpr ${dpr}`).toEqual([])
              n += sc.badges.length
            }
      }
    expect(n).toBeGreaterThan(0)
    // under Devanagari labels, the badges in the label script on the measured Noto Sans Devanagari advances; and the
    // Chennai 2000 chart, whose passing Kemadruma badge stands beside Ketu
    let hi = 0
    for (const chart of [...CHARTS, chennai2000])
      for (const y of yogasOf(chart))
        for (const style of STYLES)
          for (const s of SIZES) {
            const sc = figureScene(chart, ringOf(y).ring, style, s, 2, 'hi', undefined, figureMarks(y, HI_DISPLAY))
            expect(verifyScene(sc.audit), `${chart.input.name} ${y.key} ${style} ${s} Devanagari`).toEqual([])
            hi += sc.badges.filter((b) => /[\u0900-\u097F]/u.test(b.text)).length
            if (chart === chennai2000) expect(verifyScene(figureScene(chart, ringOf(y).ring, style, s, 2, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS)).audit), `${y.key} ${style} ${s}`).toEqual([])
          }
    expect(hi).toBeGreaterThan(0)
  })

  it('S13-F6: verify() names a badge that crowds a token, stands nearer a graha its clause does not name, or whose leader stops short of its graha', () => {
    const y = item(c1, 'gajakesari')
    const sc = figureScene(c1, ringOf(y).ring, 'north', 522, 2, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS))
    const r = sc.audit.regions.find((q) => (q.badges ?? []).length > 0)!
    const b = r.badges![0]!
    const tok = r.boxes.find((q) => q.id !== b.subject && r.boxes.length > 1) ?? r.boxes[0]!
    const moved = { ...sc.audit, regions: sc.audit.regions.map((q) => (q === r ? { ...q, badges: [{ ...b, x0: tok.x0, x1: tok.x0 + (b.x1 - b.x0), y0: tok.y0, y1: tok.y0 + BADGE_H }] } : q)) }
    expect(verifyScene(moved).join('\n')).toMatch(/the badge gajakesari\/\w+ crowds/)
    const far = { ...sc.audit, regions: sc.audit.regions.map((q) => (q === r ? { ...q, badges: [{ ...b, leader: { x1: b.x0 + 4, y1: b.y1, x2: b.x0 + 4, y2: b.y1 + 1 } }] } : q)) }
    expect(verifyScene(far).join('\n')).toMatch(/its leader does not run from the badge to 2 px short of its graha/)
    // a led badge: its leader's foot moved into the outline's corner, and a token its clause does not name set under its
    // centre as near as its own graha
    const ledScene = SIZES.flatMap((sz) => STYLES.map((st) => figureScene(delhi, ringOf(item(delhi, 'neechabhanga:Ju')).ring, st, sz, 2, 'en', undefined, figureMarks(item(delhi, 'neechabhanga:Ju'), DEFAULT_DISPLAY_SETTINGS)))).find((q) => q.audit.regions.some((g) => (g.badges ?? []).some((x) => x.leader !== null)))!
    expect(ledScene).toBeDefined()
    const lr = ledScene.audit.regions.find((g) => (g.badges ?? []).some((x) => x.leader !== null))!
    const lb = lr.badges!.find((x) => x.leader !== null)!
    const down = lb.leader!.x1 === lb.leader!.x2
    const corner = down ? { ...lb.leader!, x1: lb.x0 + 1.5, x2: lb.x0 + 1.5 } : { ...lb.leader!, y1: lb.y0 + 1.5, y2: lb.y0 + 1.5 }
    const withLeader = (l: typeof lb): typeof ledScene.audit => ({ ...ledScene.audit, regions: ledScene.audit.regions.map((g) => (g === lr ? { ...g, badges: g.badges!.map((x) => (x === lb ? l : x)) } : g)) })
    expect(verifyScene(withLeader({ ...lb, leader: corner })).join('\n')).toMatch(new RegExp(`the badge ${lb.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: its leader meets the badge 1\\.5 px from its end \\(4 at least\\)`))
    const cx = (lb.x0 + lb.x1) / 2
    const cy = (lb.y0 + lb.y1) / 2
    const twin = down ? { id: 'Xx', x0: cx - 1, x1: cx + 1, y0: lb.anchor.y0, y1: lb.anchor.y1 } : { id: 'Xx', x0: lb.anchor.x0, x1: lb.anchor.x1, y0: cy - 1, y1: cy + 1 }
    expect(verifyScene(withLeader({ ...lb, grahas: [...lb.grahas, twin] })).join('\n')).toMatch(/stands centred on Xx, which its clause does not name, as near as its own graha/)
    // review 3: a led badge whose centre leaves its graha's mark across the leader (Delhi 1962 East at 402 stood its
    // `debilitated` past the end of Ju's pill), and a badge read by nearness whose centre stands nearer a token its clause
    // does not name than its own mark's (Delhi 1962 North at 1440: the Moon's `7 from As` centred over the Sun's ink)
    const w = lb.x1 - lb.x0
    const h = lb.y1 - lb.y0
    const past = down ? { ...lb, x0: lb.mark.x1 + 1, x1: lb.mark.x1 + 1 + w } : { ...lb, y0: lb.mark.y1 + 1, y1: lb.mark.y1 + 1 + h }
    expect(verifyScene(withLeader(lb)).join('\n')).not.toMatch(/is not centred over its graha's mark/)
    expect(verifyScene(withLeader(past)).join('\n')).toMatch(new RegExp(`the badge ${lb.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} is not centred over its graha's mark across its leader`))
    const away = { x0: b.x1 + 20, x1: b.x1 + 30, y0: b.y1 + 20, y1: b.y1 + 30 }
    const offCentre = { ...b, mark: away, anchor: away, leader: null }
    const withBadge = (q: typeof b): typeof sc.audit => ({ ...sc.audit, regions: sc.audit.regions.map((g) => (g === r ? { ...g, badges: [q] } : g)) })
    const twinNear = { id: 'Xx', x0: b.x0 - 15, x1: b.x0 - 5, y0: b.y0 - 15, y1: b.y0 - 5 }
    expect(verifyScene(withBadge({ ...offCentre, grahas: offCentre.grahas.filter((g) => offCentre.names.includes(g.id)) })).join('\n')).not.toMatch(/stands centred nearer/)
    expect(verifyScene(withBadge({ ...offCentre, grahas: [...offCentre.grahas.filter((g) => offCentre.names.includes(g.id)), twinNear] })).join('\n')).toMatch(/the badge gajakesari\/\w+ stands centred nearer Xx, which its clause does not name, than its own mark/)
    // a badge beside a token row stands on it (its centre within BADGE_ROW_TOL of the row's ink centre), and badges side
    // by side in a cell share a top (IN-yoga §13.2): a badge set 3 px off its row, and a second badge 2 px lower beside it
    const row = { x0: b.x1 + 10, x1: b.x1 + 20, y0: b.y0 + 1, y1: b.y1 - 1 }
    const onRow = { ...b, rows: [row] }
    expect(verifyScene(withBadge(onRow)).join('\n')).not.toMatch(/off the centre of the token row/)
    expect(verifyScene(withBadge({ ...onRow, y0: b.y0 + 3, y1: b.y1 + 3 })).join('\n')).toMatch(/the badge gajakesari\/\w+ stands 3 px off the centre of the token row beside it/)
    const pair = { ...sc.audit, regions: sc.audit.regions.map((g) => (g === r ? { ...g, badges: [{ ...b, rows: [] }, { ...b, id: 'twin', rows: [], x0: b.x1 + 40, x1: b.x1 + 40 + (b.x1 - b.x0), y0: b.y0 + 2, y1: b.y1 + 2 }] } : g)) }
    expect(verifyScene(pair).join('\n')).toMatch(/the badge gajakesari\/\w+ and the badge twin beside it have tops 2 px apart/)
    // (the sweep, S13-F6 above, holds both on every scene of the four charts)
    // the review's: Delhi 1962's Nīcabhaṅga Ju in East at 402 (1280 × 800) places a badge in the free ground under its
    // rings, between the cell's furniture, where the full-width band and one place per row placed none of nine
    const east = figureScene(delhi, ringOf(item(delhi, 'neechabhanga:Ju')).ring, 'east', 402, 2, 'en', undefined, figureMarks(item(delhi, 'neechabhanga:Ju'), DEFAULT_DISPLAY_SETTINGS))
    expect(east.badges.map((b) => b.key)).toContain('neechabhanga:Ju/debilitated')
    expect(verifyScene(east.audit)).toEqual([])
    // and at 522 (1440 × 900) in every style, East's at 402 above: `debilitated` on the chart by Jupiter (the review's
    // East at 1280 listed all eight in words). At 402 North and South list it, the crowded cell's known limit (C18, C21)
    const nb = item(delhi, 'neechabhanga:Ju')
    for (const [style, s] of [...STYLES.map((st) => [st, 522] as const), ['east', 402] as const]) {
      const sc = figureScene(delhi, ringOf(nb).ring, style, s, 2, 'en', undefined, figureMarks(nb, DEFAULT_DISPLAY_SETTINGS))
      expect(sc.badges.map((b) => b.key), `${style} at ${s}`).toContain('neechabhanga:Ju/debilitated')
    }
  })

  // at every edge the figure is drawn at (§1): the badges placed, and with them the overlay's nodes, grow with the edge
  // (the review's: counted at 402 alone, where most of Delhi 1962's are listed)
  it('S13-F7: the overlay with every mark stays under T1-09’s 200 nodes, for every yoga of CHART1 and Delhi 1962 (3 styles, every edge of SIZES)', async () => {
    const count = (h: string): number => (h.match(/<[a-z]/g) ?? []).length
    for (const s of SIZES)
      for (const style of STYLES) {
        const plain = count(
          await markup(await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: s, table: false }), {
            ...DEFAULT_DISPLAY_SETTINGS,
            chartStyle: style,
          }),
        )
        for (const chart of [c1, delhi])
          for (const y of yogasOf(chart)) {
            const added = count(await figureView(chart, y, style, null, s)) - plain
            expect(added, `${chart.input.name} ${y.key} ${style} at ${s}`).toBeLessThan(200)
          }
      }
  }, 600_000)

  it('S13-F8: T-FAIL a clause without refs fails “every clause drawn” and withholds the figure; a clause the chart did not draw fails it after the draw', async () => {
    const y = item(c1, 'sunapha')
    expect(CLAUSES_LABEL).toBe('every clause drawn')
    expect(checkClauses(y, null)).toMatchObject({ ok: true, label: CLAUSES_LABEL })
    const bare = { ...y, conditions: y.conditions.map((c, i) => (i === 0 ? { ...c, refs: undefined } : c)) }
    const c = checkClauses(bare, null)!
    expect(c).toMatchObject({ ok: false, name: 'clauses', text: 'every clause drawn: fails' })
    expect(c.withheldText).toBe(`the clause ${y.conditions[0]!.id} has no refs, so the figure cannot draw it`)
    const html = await markup(await card(c1, bare))
    expect(html).toContain('data-withheld="clauses"')
    expect(html).not.toContain('<figure class="chart')
    // the draw reported: a badge neither placed nor listed, or a bhāva not marked, fails the check
    const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
    const all = { placed: m.badges.map((b) => ({ key: b.key, pass: b.pass, step: b.step })), unplaced: [], cells: [2, 12].map((house) => ({ house, fig: { lit: [1], dash: [], dot: [], veto: [], vetoDot: [], vetoOpen: [] } })) }
    expect(checkClauses(y, all)?.ok).toBe(true)
    expect(checkClauses(y, { ...all, placed: all.placed.slice(1) })?.withheldText).toBe(`the badge of ${m.badges[0]!.key.split('/')[1]} is neither on the chart nor listed`)
    expect(checkClauses(y, { ...all, cells: all.cells.slice(0, 1) })?.withheldText).toBe('bhāva 12 is not marked')
    // the chart's own report of every yoga holds the check
    for (const chart of CHARTS)
      for (const it of yogasOf(chart)) expect(checkClauses(it, figureDrawn(figureScene(chart, ringOf(it).ring, 'south', 402, 2, 'en', undefined, figureMarks(it, DEFAULT_DISPLAY_SETTINGS))))?.ok, `${chart.input.name} ${it.key}`).toBe(true)
    // a clause with no place counts as drawn by its words (IR-YO §3.2)
    for (const chart of CHARTS)
      for (const it of yogasOf(chart))
        for (const { c: q } of shownClauses(it)) if (noPlace(q)) expect(listedClauses(it, [], EN).some((l) => l.key === `${it.key}/${q.id}`), `${it.key}/${q.id}`).toBe(true)
  })

  it('S13-F9: each shown clause is spoken as IR-YO §4.2 writes it, the varies words where the engine’s fields say so, then each cancellation and its clauses (both reference charts)', async () => {
    const gk = item(c1, 'gajakesari')
    expect(gk.ruleVariant).toBe('bphs-36.3')
    expect(clauseLines(gk)[0]).toBe('A benefic with Jupiter: fails. No benefic with Jupiter.')
    // whole lines, so a failing alternative of a group that holds is never heard (IR-YO §11 R4's lines to assert, §8 (h));
    // Viparīta's lordInDusthana restates its lord, so its label varies with it (IR-YO §4.2 item 3)
    expect(clauseLines(item(unknown, 'mahapurusha.hamsa'))).toEqual([
      'Jupiter in own, mulatrikona or exaltation sign: fails. Jupiter in a neutral sign.',
      'Jupiter in a kendra from the Lagna: fails, varies with birth time. Jupiter in house 6 from the Lagna, varies with birth time.',
    ])
    expect(clauseLines(item(unknown, 'viparita.harsha'))).toEqual(['Mars in the 6th, 8th or 12th, varies with birth time: fails, varies with birth time. Mars in house 10 from the Lagna, varies with birth time.'])
    expect(clauseLines(item(c1, 'kemadruma'))).toEqual([
      'No taragraha in the 2nd from the Moon: fails. Mars, Mercury and Venus in house 2 from the Moon.',
      'None of the seven grahas but the Moon in a kendra from the Lagna: fails. Jupiter in house 10 from the Lagna.',
      'Cancelled if: A taragraha with the Moon: does not hold.',
      'A taragraha with the Moon: fails. No taragraha with the Moon.',
      'Cancelled if: A taragraha in a kendra from the Lagna: holds.',
      'A taragraha in a kendra from the Lagna: passes. Jupiter in house 10 from the Lagna.',
      'Cancelled if: A taragraha in a kendra from the Moon: holds.',
      'A taragraha in a kendra from the Moon: passes. Jupiter in house 10 from the Moon.',
    ])
    // the sentence's varies words follow the fields one by one
    const c0 = shownClauses(gk)[0]!.c
    expect(clauseSentence({ ...c0, passVaries: true })).toBe('A benefic with Jupiter: fails, varies with birth time. No benefic with Jupiter.')
    expect(clauseSentence({ ...c0, valueVaries: true })).toBe('A benefic with Jupiter: fails. No benefic with Jupiter, varies with birth time.')
    // the card's spoken list carries them after the ringed line, in Latin letters; the chart's figure item does not
    // (S13 green-up: the list is the drawing's, so a clause said in both was heard twice)
    const r = ringOf(gk)
    const lines = spokenLines({ item: gk, ring: r, chartLine: 'Chart.', rule: { what: ruleWhat(gk), source: '', checks: [], tags: [] }, said: saidOf(gk), withheld: null, clauses: clauseLines(gk) })
    expect(lines.slice(1, 3 + clauseLines(gk).length)).toEqual([ringedLine(r), ...clauseLines(gk), 'Chart.'])
    expect(chartFigureLine(gk, saidOf(gk), r)).not.toContain('A benefic with Jupiter')
    const html = await markup(await card(c1, gk))
    const listId = /<ul id="([^"]*)" class="visually-hidden inst-spoken">/.exec(html)?.[1]
    expect(listId).toBeTruthy()
    // the drawing points at the list as its details, never as its description, and the list is not aria-hidden (IK.md
    // §11; fix after review 2: a list as a description is cut short by the browser after about a hundred nodes)
    expect(html).toContain(`aria-details="${listId}"`)
    expect(html).not.toContain('aria-describedby')
    expect(html).not.toMatch(/<ul[^>]*inst-spoken[^>]*aria-hidden/)
    // Latin letters only (A11Y-008's set: printable ASCII, the middle dot, the en dash and the apostrophe)
    for (const chart of CHARTS) for (const y of yogasOf(chart)) for (const l of clauseLines(y)) expect(l, `${y.key}`).toMatch(/^[\x20-\x7e·–’]+$/u)
  })

  it('S13-F10: Show how steps through the shown clauses in group order, then each cancellation; step k draws the marks of steps 1..k, the rest held off (opacity), and names the step', async () => {
    const kem = item(c1, 'kemadruma')
    expect(howSteps(kem).map((h) => (h.kind === 'clause' ? h.clause.c.id : h.rule.ruleId))).toEqual(['secondEmpty', 'kendraFromLagnaEmpty', ...kem.cancellations.map((k) => k.ruleId)])
    // the label and the cancellation's words in the label mode, as the conditions card writes them (S2's parts): the
    // grahas and the Lagna as runs of their own, each with its mode, and the term "tārāgraha" a run with its title (S2 §6)
    expect(howLine(kem, 1, EN)).toEqual([
      { text: 'Show how · 1 of 5 · No ', varies: false },
      { text: 'tārāgraha', varies: false, title: Y.TARA_TITLE },
      { text: ' in the 2nd from ', varies: false },
      { text: 'Mo', varies: false, mode: 'en' },
      { text: ': fails', varies: false },
    ])
    expect(runsText(howLine(kem, 3, EN)!)).toBe(`Show how · 3 of 5 · Cancelled if: A tārāgraha with Mo: does not hold. ${Y.CANCEL_ABSENT_NOTE}`)
    // the Lagna by its abbreviation, as the badges write it (`kendra from As`; review 2 of wave 4: `the Lagna` here
    // beside the badges' `As`)
    expect(runsText(howLine(kem, 2, EN)!)).toBe('Show how · 2 of 5 · None of the seven grahas but Mo in a kendra from As: fails')
    expect(howLine(kem, 2, EN)!.filter((r) => r.mode !== undefined)).toEqual([
      { text: 'Mo', varies: false, mode: 'en' },
      { text: 'As', varies: false, mode: 'en' },
    ])
    expect(howLine(kem, 6, EN)).toBeNull()
    expect(howLine(kem, 0, EN)).toBeNull()
    // the shorter rungs, where the column's free ground cannot hold the full words (IN-yoga §13.4): the step and its
    // result (a cancellation's without S2's note), then the step alone; a legend row's led by its own word
    expect(HOW_RUNGS).toBe(3)
    expect(runsText(howLine(kem, 1, EN, false, 1)!)).toBe('Show how · 1 of 5 · fails')
    expect(runsText(howLine(kem, 3, EN, false, 1)!)).toBe('Show how · 3 of 5 · does not hold')
    expect(runsText(howLine(kem, 3, EN, true, 1)!)).toBe('Hatched · 3 of 5 · does not hold')
    expect(howLine(kem, 2, EN, true, 2)).toEqual([{ text: 'Isolated · 2 of 5', varies: false }])
    expect(runsText(howLine(kem, 2, { ...EN, display: { ...EN.display, format: { ...EN.display.format, numerals: 'devanagari' } } }, false, 2)!)).toBe('Show how · २ of ५')
    // under Devanagari labels the grahas and the Lagna by the chart's Devanagari abbreviations, tagged so, never the
    // English the engine's label has (the review's: `No tārāgraha in the 2nd from the Moon` beside `सुनफा`)
    expect(runsText(howLine(kem, 1, HI_LANG)!)).toBe('Show how · 1 of 5 · No tārāgraha in the 2nd from चं: fails')
    expect(runsText(howLine(kem, 2, HI_LANG)!)).toBe('Show how · 2 of 5 · None of the seven grahas but चं in a kendra from ल: fails')
    expect(runsText(howLine(kem, 4, HI_LANG)!)).toBe(`Show how · 4 of 5 · Cancelled if: A tārāgraha in a kendra from ल: holds. ${Y.CANCEL_ABSENT_NOTE}`)
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const step of howSteps(y).map((_, i) => i + 1)) {
          const runs = howLine(y, step, HI_LANG)!
          const at = `${chart.input.name} ${y.key} step ${step}`
          for (const r of runs.filter((q) => q.mode !== undefined)) expect({ mode: r.mode, deva: /^[\u0900-\u097F]+$/u.test(r.text) }, at).toEqual({ mode: 'hi', deva: true })
          expect(runs.filter((q) => q.mode === undefined).map((q) => q.text).join(''), at).not.toMatch(/\b(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rāhu|Ketu|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke|As)\b/)
        }
    // one card names a graha one way (review 2 of wave 3: the step line wrote `गुरु` beside the legend's and the chart's
    // `गु`), and the Lagna (review 2 of wave 4: the step line and the cancellation rows wrote `the Lagna`, `लग्न`, beside
    // the badges' `As`, `ल`): in every label mode, every graha and the Lagna in the step lines, the legend's rows, the
    // listed lines and the badges is the chart's abbreviation in the label script, never a name (the ringed line alone
    // names the ringed grahas, its first rung)
    const NAMES = [...PLANET_IDS.flatMap((p) => [grahaName(p, 'hi'), grahaName(p, 'iast'), grahaName(p, 'en')]), pointName('As', 'hi'), pointName('As', 'iast'), pointEnglish('As')]
    const nameIn = new RegExp(`(?<![\\p{L}\\p{M}])(?:${NAMES.join('|')})(?![\\p{L}\\p{M}])`, 'u')
    let worded = 0
    for (const lang of [EN, { mode: 'iast', display: DEFAULT_DISPLAY_SETTINGS } as CaptionLang, HI_LANG])
      for (const chart of CHARTS)
        for (const y of yogasOf(chart)) {
          const marks = figureMarks(y, lang.display)
          const all = marks.badges.map((b) => ({ ...b, at: b.house }))
          const lines = [
            ...howSteps(y).flatMap((_, i) => [howLine(y, i + 1, lang)!, howLine(y, i + 1, lang, true)!]),
            ...legendLines(y, marks, { placed: [], unplaced: [], cells: [] }, lang).flatMap((l) => l.parts.map((q) => q.runs)),
            ...listedClauses(y, all, lang).map((l) => l.runs),
            ...marks.badges.map((b): CaptionRun[] => [{ text: b.text, varies: false }]),
          ]
          for (const runs of lines) {
            const text = runsText(runs)
            expect(text, `${lang.mode} ${chart.input.name} ${y.key}: “${text}”`).not.toMatch(nameIn)
            worded++
          }
        }
    expect(worded).toBeGreaterThan(300)
    expect(runsText(howLine(item(c1, 'gajakesari'), 1, HI_LANG)!)).toBe('Show how · 1 of 2 · A benefic with गु: fails')
    // under Devanagari numerals the step, the count and the ordinals: digits in Devanagari, the ordinals as words (U6 §1)
    const devaNum: CaptionLang = { mode: 'en', display: { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' } } }
    expect(runsText(howLine(kem, 1, devaNum)!)).toBe('Show how · १ of ५ · No tārāgraha in the second from Mo: fails')
    for (const chart of CHARTS) for (const y of yogasOf(chart)) for (const step of howSteps(y).map((_, i) => i + 1)) expect(runsText(howLine(y, step, devaNum)!), `${chart.input.name} ${y.key} step ${step}`).not.toMatch(/[0-9]/)
    // under an unknown time the step's result is in the varies mark where the engine says so, and the label where it
    // restates a varying lord (IN-yoga §13.4, R-K): what is seen and what is spoken agree
    const ku = item(unknown, 'kemadruma')
    expect(marked(howLine(ku, 2, EN)!)).toEqual(['fails'])
    expect(clauseLines(ku)[1]).toMatch(/: fails, varies with birth time\. /)
    expect(runsText(howLine(ku, 4, EN)!)).toMatch(/^Show how · 4 of 5 · Cancelled if: A tārāgraha in a kendra from As: holds/)
    expect(marked(howLine(ku, 4, EN)!)).toEqual(['holds'])
    // Viparīta's label restates its lord, which the working Lagna decides: the lord alone is marked, never the
    // duḥsthānas, which are the rule's own (the review build marked `Mars in the 6th, 8th or 12th` whole)
    const vh = item(unknown, 'viparita.harsha')
    expect(howLine(vh, 1, EN)).toEqual([
      { text: `Show how · 1 of ${howSteps(vh).length} · `, varies: false },
      { text: 'Ma', varies: true, mode: 'en' },
      { text: ' in the 6th, 8th or 12th: ', varies: false },
      { text: 'fails', varies: true },
    ])
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const [i, h] of howSteps(y).entries()) {
          const lord = h.kind === 'clause' && labelVaries(y, h.clause.c) ? [y.conditions.find((q) => q.id === 'lord')!.value as string] : []
          const want = h.kind === 'cancel' ? (h.rule.appliesVaries ? [Y.cancelResultWord(h.rule.applies, y.present)] : []) : [...lord, ...(h.clause.c.passVaries ? [Y.passWord(h.clause.c.pass)] : [])]
          expect(marked(howLine(y, i + 1, EN)!), `${chart.input.name} ${y.key} step ${i + 1}`).toEqual(want)
        }
    for (const chart of CHARTS)
      for (const y of yogasOf(chart)) {
        const sc = shownClauses(y)
        expect(
          sc.map((x) => x.step),
          y.key,
        ).toEqual(sc.map((_, i) => i + 1))
        // group order: each group's clauses together, the groups as their letters run
        const letters = sc.map(({ c }) => Y.groupLetters(y.conditions)[y.conditions.indexOf(c)] ?? '')
        expect(letters, y.key).toEqual([...letters].sort())
      }
    // step 1 of Kemadruma: the 2nd's dashed edge and badge on, the kendras' held off; each badge off past the step
    for (const style of STYLES) {
      const html = await figureView(c1, kem, style, 1, 522)
      expect(html, style).toMatch(/<g data-house="2"><clipPath[^>]*>.*?<\/clipPath><path [^>]*class="fig-edge dash fig-m"/)
      expect(html, style).toMatch(/<g data-house="10"><clipPath[^>]*>.*?<\/clipPath><path [^>]*class="fig-edge dash fig-m off"/)
      const drawnBadges = [...html.matchAll(/<g class="fbdg fig-m (?:pass|fail)( vy)?(?: ttl)?( off)?" data-key="([^"]+)"/g)].map((m) => ({ key: m[3]!, off: m[2] !== undefined }))
      expect(drawnBadges.length, style).toBeGreaterThan(0)
      for (const b of drawnBadges) expect(b.off, `${style} ${b.key}`).toBe(figureMarks(kem, DEFAULT_DISPLAY_SETTINGS).badges.find((q) => q.key === b.key)!.step > 1)
    }
    // at rest every mark shows but the cancellations' hatches (S13-F4); the motion is opacity only, on the explain
    // duration in and the quick one out
    expect((await figureView(c1, kem, 'north')).replace(/<polygon [^>]*class="hatch(?: open)? fig-m off"[^>]*>/g, '')).not.toMatch(/fig-m off/)
    const css = readFileSync(resolve('src/renderer/src/styles/chart.css'), 'utf8')
    expect(css).toMatch(/\.chart-svg \.fig-m \{\n {2}transition: opacity var\(--dur-explain\) var\(--ease-enter\);\n\}/)
    expect(css).toMatch(/\.chart-svg \.fig-m\.off \{\n {2}opacity: 0;\n {2}transition: opacity var\(--dur-quick\) var\(--ease-exit\);\n\}/)
    // the card at rest: the Show how button, the step line's live region mounted and empty (exposed, out of the
    // column's flow, so step 1 is announced into a region that stood before it); a withheld figure keeps the button
    // disabled. The title names the keys only while single-key shortcuts are on (D29)
    const card0 = await markup(await card(c1, kem))
    // the button names its keys to assistive technology too, only while they work (aria-keyshortcuts); its three words
    // in one cell, the two not shown hidden in place, so its width never changes from rest to step to Done
    expect(card0).toMatch(/<button type="button" class="btn small yf-how" aria-disabled="false" aria-label="Show how" aria-keyshortcuts="D Shift\+D" title="Show how \(D\) · back \(⇧D\) · rest \(esc\)"><span class="yf-how-w"><span>Show how<\/span><span class="yf-how-alt" aria-hidden="true">Next step<\/span><span class="yf-how-alt" aria-hidden="true">Done<\/span><\/span><\/button>/)
    expect(card0).toContain('<p class="yf-how-line" data-line="how" aria-live="polite"></p>')
    const noKeys = await markup(await card(c1, kem), { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: false } })
    expect(noKeys).toMatch(/<button type="button" class="btn small yf-how" aria-disabled="false" aria-label="Show how" title="Show how"><span class="yf-how-w"><span>Show how<\/span><span class="yf-how-alt" aria-hidden="true">Next step<\/span><span class="yf-how-alt" aria-hidden="true">Done<\/span><\/span><\/button>/)
    expect(readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')).toMatch(/\.view-yogas \.yf-how-line:empty \{\n {2}position: absolute;\n {2}width: 1px;\n {2}height: 1px;\n {2}overflow: hidden;\n {2}clip-path: inset\(50%\);\n\}/)
    // the step line at the column's head, apart from the foot block, so the foot never moves as D steps (IN-yoga §13.4)
    expect(card0).toMatch(/<div class="yf-cap"><p class="yf-how-line" data-line="how"/)
    // 4 px under the column's head, clear of the Show how button's focus ring
    expect(readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')).toMatch(/\.view-yogas \.yf-how-line \{\n {2}margin: 4px 0 auto;/)
    // the listed clauses step with their marks (IN-yoga §13.3): Delhi 1962's Nīcabhaṅga Ju at step 1 holds off the
    // words of every later step; a line's clauses stand in step order, so what shows at a step is a line's first clauses
    const nb = item(delhi, 'neechabhanga:Ju')
    let later = 0
    for (const style of STYLES)
      for (const s of SIZES) {
        const sc = figureScene(delhi, ringOf(nb).ring, style, s, 2, 'en', undefined, figureMarks(nb, DEFAULT_DISPLAY_SETTINGS))
        for (const l of listedLines(listedClauses(nb, sc.unplaced, EN), KNOWN_HEAD)) {
          const st = l.parts.map((p) => p.step)
          expect(st, `${style} ${s} ${l.keys.join(' ')}`).toEqual([...st].sort((a, b) => a - b))
          for (const p of l.parts) expect(p.step, p.key).toBe(shownClauses(nb).find(({ c }) => `${nb.key}/${c.id}` === p.key)!.step)
          later += l.parts.filter((p) => !stepShown(p.step, 1)).length
        }
      }
    expect(later).toBeGreaterThan(0)
    const yc = readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')
    // the legend's rows and the key's rows of a later step pending in their places at the kit's reveal opacity (IN-yoga
    // §13.3, §13.4, §13.7: no band opens between the foot block's texts), on the marks' reveal timing
    expect(yc).toMatch(/\.view-yogas \.yf-legend \.yf-m,\n\.view-yogas \.yf-key \.yf-m \{\n {2}transition: opacity var\(--dur-explain\) var\(--ease-enter\);\n\}/)
    expect(yc).toMatch(/\.view-yogas \.yf-legend \.yf-m\.off,\n\.view-yogas \.yf-key \.yf-m\.off \{\n {2}opacity: 0\.38;\n {2}transition: opacity var\(--dur-quick\) var\(--ease-exit\);\n\}/)
    expect(readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')).toMatch(/\.inst-svg\.inst-revealing \.inst-rv \{\n {2}opacity: 0\.38;/)
  })

  it('S13-F11: the key’s mark rows are the kinds the chart drew at the step: a dotted edge replaces the dashed one, a badge listed in words or a mark held off keys nothing (IN-yoga §13.7)', () => {
    expect(keyMarks(null, null)).toEqual({ lit: false, dash: false, dot: false, pass: false, fail: false, veto: false, open: false })
    // at rest, stated over each scene's cells and badges: the dashed row only where a dashed edge is not replaced
    let replaced = 0
    let listedOnly = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const style of STYLES)
          for (const s of [402, 522]) {
            const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
            const sc = figureScene(chart, ringOf(y).ring, style, s, 2, 'en', undefined, m)
            const figs = sc.cells.flatMap((c) => (c.fig ? [c.fig] : []))
            const k = keyMarks(figureDrawn(sc), null)
            expect(k, `${chart.input.name} ${y.key} ${style} ${s}`).toEqual({
              lit: figs.some((f) => f.lit.length > 0),
              dash: figs.some((f) => f.dash.length > 0 && f.dot.length === 0),
              dot: figs.some((f) => f.dot.length > 0),
              pass: sc.badges.some((b) => b.pass),
              fail: sc.badges.some((b) => !b.pass),
              veto: false,
              open: false,
            })
            if (m.dash.length > 0 && !k.dash) replaced++
            if (m.badges.some((b) => !b.pass) && !k.fail) listedOnly++
          }
    expect(replaced).toBeGreaterThan(0)
    expect(listedOnly).toBeGreaterThan(0)
    // the unknown-time Kemadruma: its one dashed bhāva (the 2nd from the Moon, a fixed clause) is also a kendra its varying
    // clause dots, so at rest it keys no dash (the review's case was Rāja Su–Ma, whose failing alternatives C94 no longer
    // draws); at Show how's step 1, the fixed clause alone, the dash keys and the later step's dots do not
    const ku = item(unknown, 'kemadruma')
    expect(figureMarks(ku, DEFAULT_DISPLAY_SETTINGS).dash.length).toBeGreaterThan(0)
    for (const style of STYLES) {
      const d = figureDrawn(figureScene(unknown, ringOf(ku).ring, style, 522, 2, 'en', undefined, figureMarks(ku, DEFAULT_DISPLAY_SETTINGS)))
      expect(keyMarks(d, null), style).toMatchObject({ dash: false, dot: true })
      expect(keyMarks(d, 1), style).toMatchObject({ dash: true, dot: false })
    }
    // Delhi 1962's Nīcabhaṅga Ju at 402: where every failing badge is listed, no × badge row
    const nb = item(delhi, 'neechabhanga:Ju')
    const nbScenes = STYLES.map((style) => figureScene(delhi, ringOf(nb).ring, style, 402, 2, 'en', undefined, figureMarks(nb, DEFAULT_DISPLAY_SETTINGS)))
    const allListed = nbScenes.filter((sc) => !sc.badges.some((b) => !b.pass))
    expect(allListed.length).toBeGreaterThan(0)
    for (const sc of allListed) expect(keyMarks(figureDrawn(sc), null).fail).toBe(false)
    // the cancellation's hatch keys at its step only
    const kem = item(c1, 'kemadruma')
    const ks = figureDrawn(figureScene(c1, ringOf(kem).ring, 'north', 522, 2, 'en', undefined, figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)))
    // the whole hatch keys at a cancellation that holds, the broken hatch at one that does not (CHART1's first does not)
    expect(howSteps(kem).map((h, i) => keyMarks(ks, i + 1).veto)).toEqual(howSteps(kem).map((h) => h.kind === 'cancel' && h.rule.applies))
    expect(howSteps(kem).map((h, i) => keyMarks(ks, i + 1).open)).toEqual(howSteps(kem).map((h) => h.kind === 'cancel' && !h.rule.applies))
    expect(keyMarks(ks, null)).toMatchObject({ veto: false, open: false })
  })

  // Added (S13 2A-3 review 2, IN-yoga §13.4, §13.7): the key's rows hold their places while Show how is on, so nothing of
  // the caption's foot block moves as D steps (the review build added the hatch's row at Kemadruma's first cancellation
  // and took Rāja Ma–Sa's dashed and failing rows out at its step 1: the lines above the key rose and fell a row)
  // Fix after review 2: the rows only a step shows came in pending at the first step or isolation, and the end-justified
  // foot block rose 64 px under the pointer, so a second click on the row just isolated landed on another row
  it('S13-F11: the key holds a row for every kind the rest or any step shows, at rest too, so nothing of the foot block moves from rest to a step or an isolation (IN-yoga §13.7)', () => {
    let more = 0
    for (const key of ['kemadruma', 'mahapurusha.ruchaka', 'sakata'])
      for (const style of STYLES) {
        const it = item(c1, key)
        const n = howSteps(it).length
        const d = figureDrawn(figureScene(c1, ringOf(it).ring, style, 522, 2, 'en', undefined, figureMarks(it, DEFAULT_DISPLAY_SETTINGS)))
        const rows = keyHeld(d, n)
        // more rows held at rest than the rest's marks alone key (Kemadruma's hatch)
        if (JSON.stringify(rows) !== JSON.stringify(keyMarks(d, null))) more++
        for (const k of [null, ...howSteps(it).map((_, i) => i + 1)])
          for (const [kind, on] of Object.entries(keyMarks(d, k))) if (on) expect(rows[kind as keyof typeof rows], `${key} ${style} step ${k} ${kind}`).toBe(true)
        // a step that shows fewer kinds than the held rows: Ruchaka's step 1, Kemadruma's and Śakaṭa's clause steps (the
        // hatch's row held off)
        expect(howSteps(it).some((_, i) => JSON.stringify(keyMarks(d, i + 1)) !== JSON.stringify(rows)), `${key} ${style}`).toBe(true)
      }
    const kem = item(c1, 'kemadruma')
    const ks = figureDrawn(figureScene(c1, ringOf(kem).ring, 'north', 522, 2, 'en', undefined, figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)))
    expect(keyHeld(ks, howSteps(kem).length)).toEqual({ ...keyMarks(ks, null), veto: true, open: true })
    expect(more).toBeGreaterThan(0)
  })

  // Added (S13 green-up, ruling C13; IN-yoga §13.10): the figure's legend and a row isolated
  it('S13-F12: the legend names every Show how step once with the listed lines; an isolated clause shows its own marks alone, an isolated cancellation hatches over every clause', async () => {
    const stepOfH = (h: ReturnType<typeof howSteps>[number]): number => (h.kind === 'clause' ? h.clause.step : h.step)
    let rows = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const style of STYLES) {
          const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
          const d = figureDrawn(figureScene(chart, ringOf(y).ring, style, 402, 2, 'en', undefined, m))
          const legend = legendLines(y, m, d, EN)
          const listed = listedLines(listedClauses(y, d.unplaced, EN), KNOWN_HEAD)
          const named = [...legend, ...listed].flatMap((l) => l.parts.map((p) => p.step)).sort((a, b) => a - b)
          expect(named, `${chart.input.name} ${y.key} ${style}`).toEqual(howSteps(y).map(stepOfH))
          rows += named.length
          // the legend's own clauses are the ones on the chart: none of them listed
          const on = new Set(d.placed.map((b) => b.key))
          for (const l of legend.filter((x) => x.head.length > 0)) for (const p of l.parts) expect(on.has(p.key) || !m.badges.some((b) => b.key === p.key), `${y.key} ${p.key}`).toBe(true)
        }
    expect(rows).toBeGreaterThan(0)
    // CHART1's Kemadruma: its cancellations each a line of their own, in S2's words with the result
    const kem = item(c1, 'kemadruma')
    const km = figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)
    const kd = figureDrawn(figureScene(c1, ringOf(kem).ring, 'north', 522, 2, 'en', undefined, km))
    const cancels = legendLines(kem, km, kd, EN)
      .filter((l) => l.head.length === 0)
      .map(listedText)
    expect(cancels.length).toBe(kem.cancellations.length)
    cancels.forEach((t, i) => expect(t).toMatch(new RegExp(`^Cancelled if: .+: ${Y.cancelResultWord(kem.cancellations[i]!.applies, false)}$`)))
    // the step line of a legend row: `Isolated` for a clause, `Hatched` for a cancellation
    expect(runsText(howLine(kem, 1, EN, true)!)).toMatch(/^Isolated · 1 of 5 · /)
    expect(runsText(howLine(kem, 4, EN, true)!)).toMatch(/^Hatched · 4 of 5 · Cancelled if: /)
    // isolation in the chart: Rāja Ma–Ve's clauses one at a time, each step's marks alone, every other held off
    const rmv = item(c1, 'raja:Ma-Ve')
    const rm = figureMarks(rmv, DEFAULT_DISPLAY_SETTINGS)
    const isoView = async (k: number): Promise<string> =>
      markup(await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: 522, table: false, figure: { ring: ringOf(rmv).ring, spoken: '', marks: rm, upTo: k, only: true } }), { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: 'north' })
    const housesIn = (html: string, re: RegExp): number[] => [...html.matchAll(re)].map((x) => Number(x[1])).sort((a, b) => a - b)
    for (const { c, step } of shownClauses(rmv)) {
      const html = await isoView(step)
      const own = [...new Set(c.refs?.houses ?? [])].sort((a, b) => a - b)
      expect(housesIn(html, /class="fig-lit fig-m" data-house="(\d+)"/g), `step ${step}`).toEqual(c.pass ? own : [])
      expect(housesIn(html, /<g data-house="(\d+)"><clipPath[^>]*>.*?<\/clipPath><path [^>]*class="fig-edge dash fig-m"/g), `step ${step}`).toEqual(c.pass ? [] : own)
      const shown = [...html.matchAll(/class="fbdg fig-m (?:pass|fail)(?: vy)?(?: ttl)?" data-key="([^"]+)"/g)].map((x) => x[1])
      expect(shown, `step ${step}`).toEqual(rm.badges.filter((b) => b.step === step).map((b) => b.key).filter((key) => html.includes(`data-key="${key}"`)))
    }
    // an isolated cancellation is Show how's step: every clause's marks and its hatch
    const kemIso = await markup(await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: 522, table: false, figure: { ring: ringOf(kem).ring, spoken: '', marks: km, upTo: 4, only: false } }), { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: 'north' })
    expect(kemIso).toMatch(/class="hatch fig-m" data-house="\d+" data-step="4"/)
    expect(kemIso.replace(/<polygon [^>]*class="hatch(?: open)? fig-m off"[^>]*>/g, '')).not.toMatch(/fig-m off/)
    // stepShown and figShown with `only`: a mark of that step alone
    expect([1, 2, 3].map((k) => stepShown(k, 2, true))).toEqual([false, true, false])
    expect(figShown({ lit: [1, 3], dash: [2], dot: [], veto: [], vetoDot: [], vetoOpen: [] }, 3, true)).toEqual({ lit: true, dash: false, dot: false, veto: false, open: false })
    expect(figShown({ lit: [1, 3], dash: [2], dot: [], veto: [], vetoDot: [], vetoOpen: [] }, 2, true)).toEqual({ lit: false, dash: true, dot: false, veto: false, open: false })
    // the card's listbox is drawn from the chart's report, which a static render has not: the e2e reads it in the app
  })

  it('S13-F13 (fix after review 1): the key names its mark rows in one order at every step and size; a row a step does not show stands pending in its place; the legend lists its lines in the rule’s order, no two rows of one yoga alike; a caption line no rung fits wraps its shortest (ruling C21)', async () => {
    expect(KEY_KINDS).toEqual(['lit', 'dash', 'dot', 'pass', 'fail', 'veto', 'open'])
    let steps = 0
    for (const chart of CHARTS)
      for (const y of yogasOf(chart))
        for (const s of SIZES) {
          const m = figureMarks(y, DEFAULT_DISPLAY_SETTINGS)
          const d = figureDrawn(figureScene(chart, ringOf(y).ring, 'north', s, 2, 'en', undefined, m))
          const n = howSteps(y).length
          const at = `${chart.input.name} ${y.key} ${s}`
          // the rows held are one set at rest and at every step (none taken out or added, so none moves), and hold every
          // kind the rest or the step shows, its clause's alone included (an isolated row)
          for (let k = 0; k <= n; k++) {
            steps++
            for (const shown of k === 0 ? [keyMarks(d, null)] : [keyMarks(d, k), keyMarks(d, k, true)])
              for (const kind of KEY_KINDS) if (shown[kind]) expect(keyHeld(d, n)[kind], `${at} step ${k} ${kind}`).toBe(true)
          }
          // the legend: the condition lines by their first step, then the cancellations; every row's words its own
          const lines = legendOrder(legendLines(y, m, d, EN), listedLines(listedClauses(y, d.unplaced, EN), KNOWN_HEAD))
          const first = lines.map(({ line }) => Math.min(...line.parts.map((p) => p.step)))
          const cancels = lines.filter(({ line, listed }) => !listed && line.head.length === 0).length
          expect(first.slice(0, lines.length - cancels), at).toEqual([...first.slice(0, lines.length - cancels)].sort((p, q) => p - q))
          expect(lines.slice(lines.length - cancels).every(({ line }) => line.parts.every((p) => howSteps(y)[p.step - 1]?.kind === 'cancel')), at).toBe(true)
          const rows = lines.flatMap(({ line }) => line.parts.map((p) => `${runsText(line.head)}${runsText(p.runs)}`))
          expect(new Set(rows).size, `${at}: ${rows.join(' | ')}`).toBe(rows.length)
        }
    expect(steps).toBeGreaterThan(0)
    // Kemadruma failing in both of its places: each `no tārāgraha` row led by the place it counts
    const kem = item(c1, 'kemadruma')
    const km = figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)
    const kd = figureDrawn(figureScene(c1, ringOf(kem).ring, 'north', 522, 2, 'en', undefined, km))
    const own = legendLines(kem, km, kd, EN).find((l) => l.head.length > 0)
    expect(own && runsText(own.head)).toBe('Conditions · ')
    expect(own!.parts.map((p) => runsText(p.runs))).toEqual(['2 from Mo × no tārāgraha', 'kendra from As × none of the seven but Mo'])
    // Chennai 2000's present Kemadruma: its three passing `no tārāgraha` rows (the Moon's sign, the 2nd and the 12th from
    // it) told apart by their places, wherever each stands (on the chart or listed)
    const k2 = item(chennai2000, 'kemadruma')
    const k2m = figureMarks(k2, DEFAULT_DISPLAY_SETTINGS)
    for (const style of STYLES) {
      const k2d = figureDrawn(figureScene(chennai2000, ringOf(k2).ring, style, 402, 2, 'en', undefined, k2m))
      const texts = [...legendLines(k2, k2m, k2d, EN), ...listedLines(listedClauses(k2, k2d.unplaced, EN), KNOWN_HEAD)].flatMap((l) => l.parts.map((p) => runsText(p.runs))).filter((t) => t.includes('no tārāgraha'))
      expect(texts.sort(), style).toEqual(['12 from Mo no tārāgraha', '2 from Mo no tārāgraha', 'with Mo no tārāgraha'])
    }
    // under Devanagari labels the places in the label script (a graha list's place: `with` the graha it counts from)
    const k2h = figureMarks(k2, HI_DISPLAY)
    const k2hd = figureDrawn(figureScene(chennai2000, ringOf(k2).ring, 'north', 402, 2, 'hi', undefined, k2h))
    const hiTexts = [...legendLines(k2, k2h, k2hd, HI_LANG), ...listedLines(listedClauses(k2, k2hd.unplaced, HI_LANG), KNOWN_HEAD)].flatMap((l) => l.parts.map((p) => runsText(p.runs))).filter((t) => t.includes('no tārāgraha'))
    expect(hiTexts.sort()).toEqual(['12 from चं no tārāgraha', '2 from चं no tārāgraha', 'with चं no tārāgraha'])
    // (the key's rows stand above its samples' rows: read in the app by the e2e, the mark rows needing the chart's report)
    expect(captionRung(1, ['a', 'b'])).toEqual({ i: 1, wrap: false })
    expect(captionRung(-1, ['a', 'b'])).toEqual({ i: 1, wrap: true })
    expect(readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')).toMatch(/\.view-yogas \.yf-name\.wrap \.yf-run,\n\.view-yogas \.yf-line\.wrap \{\n {2}white-space: normal;\n\}/)
  })

  it('S13-F14 (green-up): a leader is crisp on the device grid; a dashed edge dashes each side from its lesser end, the key’s swatch closes every corner; the figure edge keeps RING_OUT from every ring shown; South’s Lagna lines are cut out of the hatch (the keyboard ring on the token’s ring: the e2e, which has the keyboard)', async () => {
    // DPR 2: a 1 px leader centred on a boundary between two device pixels (whole device px at 2×); DPR 1: on a centre
    let led = 0
    for (const dpr of [1, 2])
      for (const chart of CHARTS)
        for (const y of yogasOf(chart))
          for (const style of STYLES) {
            const sc = figureScene(chart, ringOf(y).ring, style, 402, dpr, 'en', undefined, figureMarks(y, DEFAULT_DISPLAY_SETTINGS))
            for (const b of sc.badges) {
              if (!b.leader) continue
              led++
              const v = b.leader.x1 === b.leader.x2 ? b.leader.x1 : b.leader.y1
              const frac = (((v * dpr) % 1) + 1) % 1
              expect(Math.abs(frac - (dpr === 1 ? 0.5 : 0)) < 1e-6 || Math.abs(frac - 1) < 1e-6, `${y.key} ${style} dpr ${dpr} leader at ${v}`).toBe(true)
            }
          }
    expect(led).toBeGreaterThan(0)
    // each side a subpath from its lesser end, so two bhāvas edged on one line dash it in one phase
    expect(sidesPath('10,0 0,0 0,5')).toBe('M0 0L10 0M0 0L0 5M0 5L10 0')
    // the key's dashed swatch: each side the box's full length, so the dashes' ends meet over every corner; the dotted
    // one: each side clockwise from its own corner, its first dot on that corner
    expect(swatchSides('dash', 18, 12, 1)).toBe('M0 1H18M17 0V12M0 11H18M1 0V12')
    expect(swatchSides('dot', 18, 12, 1)).toBe('M1 1H17M17 1V11M17 11H1M1 11V1')
    // the knock-out round each ring shown, in a figure with an edged bhāva: the unknown-time Rāja Su–Ma, its lit bhāvas
    // dotted where its clauses vary (a present item dashes nothing since SCOPE C94, so no known-time figure rings and edges)
    const rmv = item(unknown, 'raja:Su-Ma')
    expect(figureMarks(rmv, DEFAULT_DISPLAY_SETTINGS).dot.length).toBeGreaterThan(0)
    expect(ringOf(rmv).ring.length).toBeGreaterThan(0)
    const html = await markup(await chartView({ chart: unknown, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: 522, table: false, figure: { ring: ringOf(rmv).ring, spoken: '', marks: figureMarks(rmv, DEFAULT_DISPLAY_SETTINGS), upTo: null } }), { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: 'north' })
    const fek = /<mask id="([^"]+-fek)"[^>]*>(.*?)<\/mask>/.exec(html)
    expect(fek).toBeTruthy()
    const windows = [...fek![2]!.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" style="fill:#000"/g)]
    expect(windows.length).toBe(ringOf(rmv).ring.length)
    expect(Number(windows[0]![5])).toBeCloseTo(PILL_RX + RING_HALF + RING_OUT, 6)
    expect(html).toContain(`<g class="fig-edges" aria-hidden="true" mask="url(#${fek![1]})">`)
    // South, a cancellation's step: the Lagna's corner lines cut out of the hatch, never two more of its lines
    const kem = item(c1, 'kemadruma')
    const km = figureMarks(kem, DEFAULT_DISPLAY_SETTINGS)
    const south = await markup(await chartView({ chart: c1, varga: 'D1', chartId: 'yo-fig', title: 'D1 Rāśi', size: 522, table: false, figure: { ring: ringOf(kem).ring, spoken: '', marks: km, upTo: 4 } }), { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: 'south' })
    const ko = /<mask id="[^"]+-ko"[^>]*>(.*?)<\/mask>/.exec(south)![1]!
    expect([...south.matchAll(/class="lagna-mark/g)].length).toBeGreaterThan(0)
    expect([...ko.matchAll(/<polygon points="[^"]+" style="fill:#000">/g)].length).toBe([...south.matchAll(/class="lagna-mark/g)].length)
  })
})

describe('houseOfSign (model/geometry.ts)', () => {
  it('is the shared inclusive count from the lagna sign (houseFrom), for all 144 pairs', () => {
    for (let s = 1; s <= 12; s++) for (let l = 1; l <= 12; l++) expect(houseOfSign(s, l)).toBe(houseFrom(s - 1, l - 1))
    expect(houseOfSign(4, 4)).toBe(1)
    expect(houseOfSign(3, 4)).toBe(12)
  })
})
