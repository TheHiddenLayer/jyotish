/**
 * The Pañcāṅga Orrery (T1-01; docs/spec/redesign/IN-orrery.md; INSTRUMENTS-PORT §6.7 S15 unit tests). Every sky value
 * is the engine's own (sunMoonSeries, panchangaCycle and dayPanchanga at Chennai, the reference chart's place); the
 * flag sets of the readout's precedence are synthetic, named as such.
 *
 * - At the 480 dial: the Sun and Moon hands at F1(λ) in the Sky frame and at sunTheta(E) in the Sun frame ± 0.01°;
 *   tithi cell i from sunTheta(12i) to sunTheta(12i + 12); the rings' counts (12 · 27 · 108 · 54 · 30 · 60) and 8 Viṣṭi
 *   from PA4; the yoga pointer at F1 of Y/2.
 * - The Chennai vector (IR-PA §5.3): 2026-12-08 12:00 IST, Amāvāsyā is vṛddhi under discCentreRefracted and
 *   upperLimbRefracted only; under hinduGeometric line 3 names no kṣaya or vṛddhi for it.
 * - Line 3's precedence at 486 px (synthetic flags), S15-A5's polar none-variant, S15-A1's part (i) in the spoken lines;
 *   line 4 on synthetic near sets (R-S); S15-A3 bare; S15-A6 the janma under an unknown time.
 * - Hermite hands against the day record's element ends within 1 s; MORPH at f is θ₀ − f·λ☉ and its last frame is the
 *   cold Sun render, the legend's and the readout's glyphs included; T-FAIL (59 karaṇa cells; a readout naming a kṣaya
 *   the engine does not flag; PA2's flags against a day record that disagrees; an udaya rule broken); the kit's audit.
 * - PA2 at the instant: an answer is read only where its cycles hold the instant; `]` lands on the engine's next new
 *   moon and line 3 is the engine's at it (Delhi, twelve presses); the 2025–2027 sweep at Delhi and London (36 instants
 *   each): line 3 names exactly PA2's flags still to come, and each is the day record's own.
 */
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { calendarYear, dayPanchanga, initEphemeris, mergeCalcSettings, panchangaCycle, sunMoonSeries, vedicDayPanchanga } from '@engine/index'
import type { JyotishApi } from '@shared/api'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { toNumerals } from '@shared/format'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings, CalendarYear, CycleElement, CycleSunrise, DayPanchanga, PanchangaCycle, Place, SunMoonSeries } from '@shared/types'
import { auditPasses, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { checkSaid, firstFailure, pass } from '../../../src/renderer/src/instruments/kit/checks'
import { noonScanAt, scanNoon, type NoonScan } from '../../../src/renderer/src/instruments/kit/format'
import { wrap180, wrap360 } from '../../../src/renderer/src/instruments/kit/frames'
import { DESCENT, grow, type Box, type Mark, type Pt, type Scene, type SceneText } from '../../../src/renderer/src/instruments/kit/scene'
import { RequestCache, jointOf } from '../../../src/renderer/src/instruments/kit/cache'
import { dayRequest, landing, newMoonFrom, pa1Window, pa2Askable, pa2At, pa2Pin, pa2Request, pa3OutWords, pa3Request, yearAnswer, yearAsks, yearCandidates } from '../../../src/renderer/src/instruments/orrery/data'
import { DIAL, INSET, K_MIN, PITCH, dialBox, dialPoint, dialTheta, dialValueAt, orrFold, orrGeometry, sunSpin } from '../../../src/renderer/src/instruments/orrery/geometry'
import { RING_OUT, STUB, dayLines, isChromeText, morphSpin, orrBase, orrGeomAt, orrMorphFrame, orrState, pickLine, standInOf, type DayLinesIn, type LineIn, type OrrInput, type OrrState } from '../../../src/renderer/src/instruments/orrery/layout'
import {
  AVOIDED_YOGAS,
  FLAGS_LABEL,
  LABEL,
  PA2_FIRST,
  PA2_LAST,
  UDAYA_LABEL,
  ariaLabel,
  basisWords,
  chartMarks,
  cellDescription,
  cellLines,
  RING_ORDER,
  curIndex,
  currentAt,
  cycleHolds,
  dayFlagsCheck,
  dayReadoutFlagsCheck,
  janmaText,
  udayaCheck,
  fitForm,
  lineWidth,
  flagsAt,
  flagsCheck,
  instantHead,
  line1Forms,
  line1Spoken,
  line2,
  line2Spoken,
  line2Texts,
  line3Forms,
  line4Forms,
  line5Forms,
  moveWords,
  namedFlags,
  nearAhead,
  nearAll,
  noSunriseWords,
  orrChecks,
  orrSeries,
  pa2OutWords,
  pendingAs,
  reconcile,
  selectedLine,
  skyAt,
  spokenLines,
  standInText,
  udayaLines,
  wantedFlags,
  type Flags,
  type Near,
  type OrrNames,
  type OrrSeries,
  type Ring,
  type Tok,
} from '../../../src/renderer/src/instruments/orrery/model'
import { alignInto, heldWords, inRangeNearest, orrNames, sameClockDaysOn } from '../../../src/renderer/src/instruments/orrery/names'
import { INSTANT_END, INSTANT_MIN, instantInRange } from '../../../src/renderer/src/instruments/kit/bus'
import {
  AD_OFF,
  DAY_MONTH,
  Y_R0,
  Y_SPAN,
  calloutForms,
  dayMonthAt,
  decisiveMargin,
  dayMonthCheck,
  instantOff,
  labelForms,
  runOf,
  spiralOff,
  spiralPoints,
  yGeom,
  yearPlacement,
  yearRecLines,
  monthAt,
  monthText,
  statusWords,
  sunSignAt,
  tableDates,
  wantedYearFlags,
  yearBase,
  yearDrawnCheck,
  yearFlagsCheck,
  yearInspectorLines,
  yearLeftLine,
  yearLeftSpoken,
  yearLine2,
  yearLine3,
  yearLine4,
  yearLines,
  yearMonthAt,
  yearMoveWords,
  yearRec,
  yearRecordChecks,
  yearSpoken,
  yearSpokenRec,
  yearState,
  yearSunTexts,
  type YearRec,
} from '../../../src/renderer/src/instruments/orrery/year'
import { CAP_H, testTextWidth } from '../../../src/renderer/src/model/layout'
import { signAbbr, signEnglish, signName } from '../../../src/renderer/src/model/names'
import { dayHolds, dayTenure, kshayaMonthTitle } from '../../../src/renderer/src/model/panchangaDay'
import { STROKE_CLEAR, strokePieces, sunTheta, wheelTheta } from '../../../src/renderer/src/model/wheel'
import { dayPanchangaZone, type ZoneSpec } from '../../../src/renderer/src/model/time'

const measure = (text: string, size: number, weight: 400 | 500 | 600): number => testTextWidth(text, size, weight)
const CHENNAI: Place = {
  name: 'Chennai',
  lat: 13.0878,
  lon: 80.2785,
  elevation: 6,
  tz: 'Asia/Kolkata',
  countryCode: 'IN',
  admin1: 'Tamil Nadu',
}
const IST: ZoneSpec = {
  kind: 'iana',
  zone: 'Asia/Kolkata',
  label: 'Asia/Kolkata',
}
const jdOf = (iso: string): number => Date.parse(iso) / 86_400_000 + 2440587.5
/** The Chennai vector's instant: 2026-12-08 12:00 IST. */
const T = jdOf('2026-12-08T06:30:00Z')
/** The body at the 480 dial: the card's 520 less its 16 px padding a side; the card's 683 less its 76 px chrome. */
const BODY = { w: 488, h: 607 }
const ROOM = BODY.w - 2

const settingsOf = (definition: 'hinduGeometric' | 'discCentreRefracted' | 'upperLimbRefracted'): CalcSettings => mergeCalcSettings({ core: { sunrise: { definition } } })
const latin = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', IST, null)
const hiNames = orrNames(
  {
    ...DEFAULT_DISPLAY_SETTINGS,
    labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' },
    format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' },
  },
  'hi',
  IST,
  null,
)

let sm: SunMoonSeries
let s: OrrSeries
let day: DayPanchanga
const cycles = {} as Record<'hinduGeometric' | 'discCentreRefracted' | 'upperLimbRefracted', PanchangaCycle>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const def = settingsOf('hinduGeometric')
  const w = pa1Window(T)
  sm = sunMoonSeries({
    place: CHENNAI,
    settings: def,
    startJdUt: w.start,
    endJdUt: w.end,
  })
  const r = orrSeries(sm)
  if (!r.ok) throw new Error('PA1 refused')
  s = r.s
  day = dayPanchanga('2026-12-08', CHENNAI, def)
  for (const d of ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const)
    cycles[d] = panchangaCycle({
      place: CHENNAI,
      settings: settingsOf(d),
      jdUt: T,
    })
})

function input(o: Partial<OrrInput> = {}): OrrInput {
  return {
    view: 'sky',
    orientation: 'aries-top',
    direction: 'anticlockwise',
    lagna: null,
    lagnaTitle: 'The chart’s Lagna',
    sunSign: currentAt(day, T).sunSign,
    janma: [5],
    janmaVaries: false,
    janmaTitle: 'Janma nakṣatra',
    fixed: cycles.hinduGeometric.karana.fixed,
    n: latin,
    bare: false,
    legendWords: {
      janma: 'janma',
      lagna: 'Lagna',
      gandanta: 'gaṇḍānta',
      instant: 'instant',
      elapsed: 'elapsed',
      paksha: 'Śukla · Kṛṣṇa',
      fixed: 'fixed karaṇa',
    },
    ...o,
  }
}

function stateAt(t: number, c: PanchangaCycle, n: OrrNames = latin): OrrState {
  const cur = currentAt(day, t)
  const sky = reconcile(skyAt(s, t)!, cur)
  const fl = flagsAt(c, t)
  const lines: LineIn[] = [
    { forms: line1Forms(t, false, day, n, 'Sunrise') },
    { toks: line2(sky, cur, n) },
    { forms: line3Forms(fl, n) },
    { forms: line4Forms(nearAhead(c, t, day.date), 60, n) },
    { forms: line5Forms(cur, (i) => c.karana.fixed[i] ?? false, n) },
  ]
  return { sky, cur, lines, focus: null, link: null, pick: null }
}

function render(inp: OrrInput, st: OrrState): { base: Scene; scene: Scene; overflow: number[] } {
  const base = orrBase(inp, orrGeomAt(inp, BODY.w, BODY.h, 0), measure)
  const out = orrState(base, inp, orrGeomAt(inp, BODY.w, BODY.h, st.sky!.sun), st, measure)
  return { base, scene: out.scene, overflow: out.overflow }
}

const marks = (sc: Scene): Mark[] => [...sc.static, ...sc.dynamic]
/** The SVG angle of a hand: its outermost point about the dial's centre. */
function handAngle(sc: Scene, cls: string, cx: number, cy: number): number {
  const m = marks(sc).find((x) => x.t === 'path' && x.cls === cls)
  if (!m || m.t !== 'path') throw new Error(`no ${cls}`)
  const pts = m.pieces.flat()
  const far = pts.reduce((a, p) => (Math.hypot(p[0] - cx, p[1] - cy) > Math.hypot(a[0] - cx, a[1] - cy) ? p : a))
  return (Math.atan2(far[1] - cy, far[0] - cx) * 180) / Math.PI
}
const text = (toks: readonly Tok[]): string => toks.map((k) => k.t).join(' ')

describe('the dial at 480 (S15 unit tests: hands, cells, counts)', () => {
  it('the body of 488 × 607 draws the dial at k = 1 with both legend rows', () => {
    const g = orrGeometry(BODY.w, BODY.h)
    expect(g.k).toBe(1)
    expect(g.rows).toBe(2)
    expect(dialBox(1)).toBe(DIAL)
    expect(g.scroll).toBe(false)
  })

  it('the hands at F1(λ) in the Sky frame and at sunTheta(E) in the Sun frame within 0.01°; the tithi cells from sunTheta(12i)', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const sky = st.sky!
    for (const direction of ['anticlockwise', 'clockwise'] as const) {
      const inSky = input({ direction })
      const g = orrGeomAt(inSky, BODY.w, BODY.h, sky.sun)
      const a = render(inSky, st).scene
      expect(Math.abs(wrap180(handAngle(a, 'orr-hand-su', g.cx, g.cy) - wheelTheta(sky.sun, 'aries-top', direction, 0)))).toBeLessThan(0.01)
      expect(Math.abs(wrap180(handAngle(a, 'orr-hand-mo', g.cx, g.cy) - wheelTheta(sky.moon, 'aries-top', direction, 0)))).toBeLessThan(0.01)
      const inSun = input({ direction, view: 'sun' })
      const b = render(inSun, st).scene
      expect(Math.abs(wrap180(handAngle(b, 'orr-hand-su', g.cx, g.cy) - sunTheta(0, direction)))).toBeLessThan(0.01)
      expect(Math.abs(wrap180(handAngle(b, 'orr-hand-mo', g.cx, g.cy) - sunTheta(sky.elong, direction)))).toBeLessThan(0.01)
      // the tithi cells: in the Sun view's base (laid out at λ☉ = 0), cell i from sunTheta(12i) to sunTheta(12i + 12)
      const cells = marks(b).filter((m): m is Extract<Mark, { t: 'sector' }> => m.t === 'sector' && m.data?.tithi !== undefined && /orr-pk/.test(m.cls))
      expect(cells.length).toBe(30)
      for (const c of cells) {
        const i = Number(c.data!.tithi)
        expect(Math.abs(wrap180(c.a0 - sunTheta(12 * i, direction)))).toBeLessThan(1e-9)
        expect(Math.abs(wrap180(c.a1 - sunTheta(12 * i + 12, direction)))).toBeLessThan(1e-9)
      }
    }
  })

  it('counts 12 signs, 27 nakṣatras, 108 pādas, 54 yoga cells, 30 tithis, 60 karaṇas; 8 Viṣṭi from PA4; the yoga pointer at F1 of Y/2', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const { scene } = render(input(), st)
    expect(scene.counts).toMatchObject({
      signCells: 12,
      nakshatraCells: 27,
      padas: 108,
      yogaCells: 54,
      tithiCells: 30,
      karanaCells: 60,
      gandanta: 3,
      janma: 1,
      hands: 2,
    })
    expect(cycles.hinduGeometric.karana.vishti.filter(Boolean).length).toBe(8)
    const checks = orrChecks({
      cells: {
        nakshatra: scene.counts.nakshatraCells!,
        padas: scene.counts.padas!,
      },
      cycle: cycles.hinduGeometric,
      series: { refusal: null, maxErrorDeg: sm.maxErrorDeg },
    })
    expect(firstFailure(checks)).toBeNull()
    expect(checks.map((c) => c.label)).toEqual(['27 nakṣatras · 108 pādas', '60 karaṇas · 8 Viṣṭi', 'udaya ⇔ kṣaya/vṛddhi', expect.stringMatching(/^Sun–Moon series within/)])
    const g = orrGeomAt(input(), BODY.w, BODY.h, st.sky!.sun)
    const yp = scene.dynamic.filter((m) => m.t === 'line' && /orr-yp/.test(m.cls) && !/orr-lg-g/.test(m.cls))
    expect(yp.length).toBe(2)
    const ys = yp.map((m) => (m.t === 'line' ? (Math.atan2(m.p1[1] - g.cy, m.p1[0] - g.cx) * 180) / Math.PI : NaN))
    const m = st.sky!.yogaSum / 2
    for (const v of [m, m + 180]) expect(ys.some((a) => Math.abs(wrap180(a - dialTheta(g.frame, v))) < 0.01)).toBe(true)
  })
})

describe('the Chennai vector (IR-PA §5.3) and line 3 = the engine flags (T-EQ)', () => {
  it('Amāvāsyā (tithi 30) is vṛddhi under discCentreRefracted and upperLimbRefracted only; line 3 names it there, and not under hinduGeometric', () => {
    const tag = 'vriddhi:tithi:29'
    for (const d of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const fl = flagsAt(cycles[d], T)
      expect(wantedFlags(fl)).toContain(tag)
      const forms = line3Forms(fl, latin)
      const i = fitForm(forms, ROOM, measure)
      expect(i).not.toBeNull()
      const toks = forms[i!]!
      expect(namedFlags(toks)).toContain(tag)
      expect(text(toks)).toMatch(/vṛddhi/)
      for (const f of forms) expect(flagsCheck(namedFlags(f), wantedFlags(fl)).ok).toBe(true)
    }
    const fl = flagsAt(cycles.hinduGeometric, T)
    expect(wantedFlags(fl)).not.toContain(tag)
    for (const f of line3Forms(fl, latin)) expect(namedFlags(f)).not.toContain(tag)
  })
})

/** A synthetic cycle element (the readout's precedence is tested on flag sets the engine may never give together). */
const el = (index: number, o: Partial<CycleElement> = {}): CycleElement => ({
  index,
  start: T + index,
  end: T + index + 1,
  sunrises: [],
  kshaya: false,
  vriddhi: false,
  ...o,
})
const flagSet = (
  k: {
    limb: 'tithi' | 'nakshatra' | 'yoga'
    kind: 'kshaya' | 'vriddhi'
    i: number
  }[],
  unclassified: ('tithi' | 'nakshatra' | 'yoga')[] = [],
): Flags => {
  const limbs = ['tithi', 'nakshatra', 'yoga'] as const
  return {
    unclassified: limbs.filter((l) => unclassified.includes(l)),
    classified: limbs.filter((l) => !unclassified.includes(l)),
    flags: [...k.filter((x) => x.kind === 'kshaya'), ...k.filter((x) => x.kind === 'vriddhi')].map((x) => ({
      kind: x.kind,
      limb: x.limb,
      e: el(x.i, { [x.kind]: true }),
      past: false,
    })),
    ends: limbs.filter((l) => !unclassified.includes(l)).map((limb) => ({ limb, end: T + 27 })),
  }
}

describe('line 3’s precedence at 486 px (synthetic flag sets, INSTRUMENTS T1-01 Readout)', () => {
  it('takes the forms in order and only as far as needed, every lossless step before the lossy one, part (i) in every form', () => {
    const sets: Flags[] = [
      flagSet([{ limb: 'tithi', kind: 'vriddhi', i: 29 }]),
      flagSet([
        { limb: 'tithi', kind: 'kshaya', i: 3 },
        { limb: 'nakshatra', kind: 'kshaya', i: 25 },
        { limb: 'yoga', kind: 'vriddhi', i: 20 },
        { limb: 'tithi', kind: 'vriddhi', i: 29 },
      ]),
      flagSet(
        [
          { limb: 'nakshatra', kind: 'kshaya', i: 25 },
          { limb: 'nakshatra', kind: 'vriddhi', i: 2 },
          { limb: 'nakshatra', kind: 'vriddhi', i: 14 },
        ],
        ['tithi', 'yoga'],
      ),
      flagSet(
        Array.from({ length: 6 }, (_, i) => ({
          limb: 'nakshatra' as const,
          kind: 'kshaya' as const,
          i: 20 + i,
        })),
        ['tithi', 'yoga'],
      ),
    ]
    for (const fl of sets) {
      const forms = line3Forms(fl, latin)
      const widths = forms.map((f) => lineWidth(f, measure))
      // at 486 px: the first form that fits, every one before it overflowing; none fitting fails closed (step 4)
      const i = fitForm(forms, ROOM, measure)
      if (i === null) expect(widths.every((w) => w > ROOM)).toBe(true)
      else {
        expect(widths[i]).toBeLessThanOrEqual(ROOM)
        for (let j = 0; j < i; j++) expect(widths[j]).toBeGreaterThan(ROOM)
      }
      // only as far as needed at every room: with the room of form j, a form at or before j is taken, and none with less
      for (let j = 0; j < forms.length; j++) {
        const k = fitForm(forms, widths[j]!, measure)
        expect(k).not.toBeNull()
        expect(k!).toBeLessThanOrEqual(j)
        expect(fitForm(forms, Math.min(...widths) - 0.5, measure)).toBeNull()
      }
      for (const f of forms) {
        if (fl.unclassified.length) expect(text(f)).toMatch(/not classified \((a day of the cycle has no sunrise|no sunrise)\)/)
        expect(text(f)).not.toMatch(/\bno udaya\b/)
        expect(flagsCheck(namedFlags(f), wantedFlags(fl)).ok).toBe(true)
      }
      // counts come only after every named form: a counts form is never before a named one
      const kinds = forms.map((f) => (f.some((k) => /^\d+ (tithi|nakṣatra|yoga)/.test(k.t)) ? 'count' : 'named'))
      expect(kinds.join(',')).toMatch(/^(named,)*named(,count)*$/)
      // part (i)'s short form only after every long-part-(i) form
      const shortOne = forms.map((f) => /not classified \(no sunrise\)/.test(text(f)))
      const firstShort = shortOne.indexOf(true)
      if (fl.unclassified.length) expect(firstShort).toBeGreaterThan(0)
      expect(firstShort === -1 || shortOne.slice(firstShort).every(Boolean)).toBe(true)
      // the lossy step last: a counts form only after every form with part (i) short (where part (i) is set)
      if (fl.unclassified.length && kinds.includes('count')) expect(kinds.indexOf('count')).toBeGreaterThan(firstShort)
    }
  })

  it('S15-A5: polar, the tithi and yoga cycles unclassified and nothing still to come in the nakṣatra cycle: `nakṣatra: no kṣaya or vṛddhi` at step (1) (ruling C20; never the comma form), before part (i)’s short form, no count form', () => {
    const fl = flagSet([], ['tithi', 'yoga'])
    const forms = line3Forms(fl, latin)
    // the forms in the precedence's order: the long line, step (1) part (ii)'s none-variant short form, then step (2)
    // part (i)'s short form; no count form (nothing to count) and no further step
    expect(forms.map(text)).toEqual([
      'tithi, yoga: not classified (a day of the cycle has no sunrise) · nakṣatra: no kṣaya or vṛddhi still to come',
      'tithi, yoga: not classified (a day of the cycle has no sunrise) · nakṣatra: no kṣaya or vṛddhi',
      'tithi, yoga: not classified (no sunrise) · nakṣatra: no kṣaya or vṛddhi',
    ])
    // step (1) is taken before step (2): at any room the long line does not fit but step (1)'s form does, it is taken
    const w = forms.map((f) => lineWidth(f, measure))
    expect(fitForm(forms, w[1]!, measure)).toBe(1)
    expect(fitForm(forms, w[0]! - 0.5, measure)).toBe(1)
    expect(fitForm(forms, w[1]! - 0.5, measure)).toBe(2)
    // the shortest form is the none-variant with part (i) short: it never fails closed where that fits (in the app's
    // Inter it fits 486 px, which the e2e's polar fixture reads); the test measure (0.6 em a code point) is wider
    expect(fitForm(forms, w[2]!, measure)).toBe(2)
  })

  it('S15-A1: the spoken lines state part (i) in its long form only, never a short form and never `no udaya`', () => {
    const fl = flagSet([], ['tithi', 'yoga'])
    const cur = currentAt(day, T)
    const lines = spokenLines(
      {
        head: ariaLabel(T, null, cur, latin),
        line1: 'Now',
        sky: null,
        cur,
        fl,
        near: [],
        standIn: { line2: null, line3: null },
        frame: 'Sky frame',
        janma: 'janma',
        noSunrise: 'No sunrise at this place for this date',
      },
      latin,
    )
    expect(lines).toContain('tithi, yoga: not classified (a day of the cycle has no sunrise)')
    expect(lines.join('\n')).not.toMatch(/\(no sunrise\)|no udaya/)
  })

  it('T-FAIL: a readout naming a kṣaya the engine does not flag fails closed; so does a karaṇa ring of 59 cells', () => {
    const fl = flagSet([{ limb: 'tithi', kind: 'vriddhi', i: 29 }])
    expect(flagsCheck(['kshaya:tithi:3', 'vriddhi:tithi:29'], wantedFlags(fl)).ok).toBe(false)
    const c = cycles.hinduGeometric
    const short = {
      ...c,
      karana: {
        ...c.karana,
        names: c.karana.names.slice(0, 59),
        vishti: c.karana.vishti.slice(0, 59),
      },
    }
    const f = firstFailure(
      orrChecks({
        cells: { nakshatra: 27, padas: 108 },
        cycle: short,
        series: null,
      }),
    )
    expect(f?.withheldText).toMatch(/59 karaṇa cells/)
  })
})

describe('line 4, the near words (R-S; synthetic near sets)', () => {
  const sunrise = (k: number): CycleSunrise => ({
    jdUt: T + 0.5 + k,
    date: `2026-12-${String(9 + k).padStart(2, '0')}`,
    elong: 0,
    moonLon: 0,
    yogaSum: 0,
    udaya: { tithi: 0, nakshatra: 0, yoga: 0 },
    nearBoundary: [],
  })
  const limbsOf = [['nakshatra'], ['tithi', 'yoga'], ['tithi', 'nakshatra', 'yoga']] as const
  it('the soonest near sunrise’s full date and limb are visible text at every count 1–5 over 1–3 limbs, the rest `and N more` with each in its title; the widest form fits 486 px in Latin and under Devanagari', () => {
    for (const n of [latin, hiNames])
      for (let count = 1; count <= 5; count++)
        for (const limbs of limbsOf) {
          const near: Near[] = Array.from({ length: count }, (_, k) => ({
            s: sunrise(k),
            limbs: [...limbs],
          }))
          const forms = line4Forms(near, 60, n)
          const i = fitForm(forms, ROOM, measure)
          expect(i).not.toBeNull()
          const toks = forms[i!]!
          const first = toks.find((k) => k.data?.near !== undefined)!
          expect(first.t).toContain(n.date(near[0]!.s.jdUt))
          expect(first.t).toContain(limbs.map((l) => (l === 'nakshatra' ? 'nakṣatra' : l)).join(', '))
          const all = text(toks)
          expect(all).not.toMatch(/\d+ sunrises? near an end/)
          expect(all).not.toMatch(/(^|\s)\d\d-\d\d(\s|$)/)
          if (count > 1 && i === forms.length - 1) {
            const more = toks.at(-1)!
            expect(more.t).toBe(`and ${n.num(String(count - 1))} more`)
            for (const q of near.slice(1)) expect(more.title).toContain(n.dateTime(q.s.jdUt))
          }
        }
  })

  it('with none near the line is empty, and the readout’s line places are the same either way', () => {
    expect(line4Forms([], 60, latin)).toEqual([[]])
    const st = stateAt(T, cycles.hinduGeometric)
    const none = {
      ...st,
      lines: st.lines.map((l, k) => (k === 3 ? { forms: [[]] } : l)),
    }
    const some = {
      ...st,
      lines: st.lines.map((l, k) =>
        k === 3
          ? {
              forms: line4Forms([{ s: sunrise(1), limbs: ['nakshatra'] }], 60, latin),
            }
          : l,
      ),
    }
    const ys = (sc: Scene): number[] => [1, 2, 3, 5].map((ln) => sc.text.find((t) => t.data?.line === ln)!.y)
    const legend = (sc: Scene): number[] => sc.text.filter((t) => t.data?.role === 'legend').map((t) => t.y)
    const a = render(input(), none).scene
    const b = render(input(), some).scene
    expect(ys(a)).toEqual(ys(b))
    expect(legend(a)).toEqual(legend(b))
    expect(a.text.some((t) => t.data?.line === 4)).toBe(false)
    expect(b.text.some((t) => t.data?.line === 4)).toBe(true)
  })
})

describe('the states (S15-A3 bare, S15-A6 unknown time) and the audits', () => {
  it('S15-A3: the bare render sets neither the readout nor the legend nor a key glyph', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const { scene } = render(input({ bare: true }), st)
    expect(scene.text.filter((t) => t.data?.line !== undefined || t.data?.role === 'legend')).toEqual([])
    expect(marks(scene).filter((m) => /orr-lg-g/.test(m.cls))).toEqual([])
    expect(pickLine({ forms: line5Forms(st.cur!, () => false, latin) }, { bare: true }, ROOM, measure)!.some((k) => k.glyph)).toBe(false)
  })

  it('S15-A6: the janma outlines are the candidates, dashed with the Varies mark for two or more and plain for one; no Lagna', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const two = render(input({ janma: [4, 5], janmaVaries: true }), st).scene
    const jan = (sc: Scene): Mark[] => marks(sc).filter((m) => m.t === 'path' && /\borr-jan\b/.test(m.cls) && !/orr-lg-g/.test(m.cls))
    expect(jan(two).length).toBe(2)
    expect(jan(two).every((m) => /orr-jan-v/.test(m.cls))).toBe(true)
    // the shared Varies mark (W16): a dotted 1 px rule under each candidate's label, as wide as it, and under the
    // legend's `janma` (review 3: the outline was dashed but no Varies mark was drawn); its top edge 1 px under the
    // label's box, clear of the IAST under-dots about 2 px under the baseline (review 1: at 3 px under the baseline
    // a dot of the rule met `Puṣ`'s under-dot, and the label read `Pus`)
    const vy = (sc: Scene): Mark[] => marks(sc).filter((m) => m.cls === 'orr-vy')
    const drop = DESCENT * 10 + 1.5
    for (const i of [4, 5]) {
      const label = two.text.find((t) => t.id === `nk${i}`)!
      const rule = vy(two).find((m) => m.data?.vy === i)
      expect(rule?.t === 'line' && [rule.p0[0], rule.p1[0], rule.p0[1], rule.p1[1]]).toEqual([label.box.x0, label.box.x1, label.y + drop, label.y + drop])
      expect(rule?.t === 'line' && rule.p0[1] - 0.5 - label.box.y1).toBeGreaterThanOrEqual(1 - 1e-9)
    }
    const key = two.text.find((t) => t.data?.role === 'legend' && t.text === 'janma')!
    const keyRule = vy(two).find((m) => m.data?.vy === 'legend')
    expect(keyRule?.t === 'line' && [keyRule.p0[0], keyRule.p1[0], keyRule.p0[1]]).toEqual([key.box.x0, key.box.x1, key.y + drop])
    expect(auditScene(two).problems).toEqual([])
    const one = render(input({ janma: [5], janmaVaries: false }), st).scene
    expect(jan(one).length).toBe(1)
    expect(jan(one).every((m) => !/orr-jan-v/.test(m.cls))).toBe(true)
    expect(vy(one)).toEqual([])
    expect(marks(two).filter((m) => /\borr-lg\b/.test(m.cls) && !/orr-lg-g/.test(m.cls))).toEqual([])
    expect(two.text.some((t) => t.text === 'Lagna')).toBe(false)
  })

  it('S15-A6: the chart’s marks under an unknown time are the selector’s: no Lagna and Aries at the top though the chart has a Lagna and the setting asks for it at the left, the janma the candidates; a known time keeps both (review 2: the scenes above were built with no Lagna, so they proved nothing about the rule)', () => {
    const chart = { lagna: { lon: 123.4 }, bodies: { Mo: { nakshatra: { index: 9 } } } }
    const unknownTime = { moonNakshatras: [{ value: 4 }, { value: 5 }, { value: 4 }] }
    type ChartIn = Parameters<typeof chartMarks>[0]
    const known = chartMarks({ ...chart, unknownTime: null } as unknown as ChartIn, 'lagna-left')
    expect(known).toEqual({ lagna: 123.4, orientation: 'lagna-left', janma: [9], janmaVaries: false })
    const unk = chartMarks({ ...chart, unknownTime } as unknown as ChartIn, 'lagna-left')
    expect(unk).toEqual({ lagna: null, orientation: 'aries-top', janma: [4, 5], janmaVaries: true })
    expect(chartMarks(null, 'lagna-left')).toEqual({ lagna: null, orientation: 'aries-top', janma: [], janmaVaries: false })
    // drawn: the known chart's Lagna tick and key; none of either from the unknown-time chart's marks
    const st = stateAt(T, cycles.hinduGeometric)
    const lagnaMarks = (sc: Scene): Mark[] => marks(sc).filter((m) => /\borr-lg\b/.test(m.cls) && !/orr-lg-g/.test(m.cls))
    const withL = render(input({ lagna: known.lagna, orientation: known.orientation, janma: known.janma, janmaVaries: known.janmaVaries }), st).scene
    expect(lagnaMarks(withL).length).toBe(1)
    expect(withL.text.some((t) => t.text === 'Lagna')).toBe(true)
    const noL = render(input({ lagna: unk.lagna, orientation: unk.orientation, janma: unk.janma, janmaVaries: unk.janmaVaries }), st).scene
    expect(lagnaMarks(noL)).toEqual([])
    expect(noL.text.some((t) => t.text === 'Lagna')).toBe(false)
  })

  it('the dial’s focus ring is a circle outside the bezel whose 2 px stroke lies whole in the drawing, in Day and in the Year, at 1440 and 1280 (review 2: the hit box’s square edge stood on the svg’s top edge, its outer half clipped)', () => {
    for (const body of [BODY, BODY_1280])
      for (const scope of ['Day', 'Year'] as const) {
        const inp = scope === 'Day' ? input() : input({ sunSign: null, fixed: null, n: latin })
        const g = orrGeomAt(inp, body.w, body.h, 0)
        const sc = scope === 'Day' ? orrState(orrBase(inp, g, measure), inp, g, stateAt(T, cycles.hinduGeometric), measure).scene : yearBase(inp, { rec: null, shaka: null }, g, measure)
        const dial = sc.hit.find((h) => h.key === 'dial')
        const m = /^M ([\d.]+) ([\d.]+) A ([\d.]+) ([\d.]+) 0 1 0 ([\d.]+) ([\d.]+) A [\d.]+ [\d.]+ 0 1 0 [\d.]+ [\d.]+ Z$/.exec(dial?.outline ?? '')
        expect(m, `${scope} ${body.h}: ${dial?.outline}`).not.toBeNull()
        const num = (i: number): number => Number(m?.[i])
        const [x0, cy, r, ry, x1] = [num(1), num(2), num(3), num(4), num(5)]
        const cx = (x0 + x1) / 2
        expect(ry).toBe(r)
        expect(x1 - x0).toBeCloseTo(2 * r, 9)
        // outside the bezel, inside the drawing with the stroke's outer half (1 px)
        expect(r).toBeGreaterThan(g.R.b)
        expect(cy - r - 1).toBeGreaterThanOrEqual(0)
        expect(cx - r - 1).toBeGreaterThanOrEqual(0)
        expect(cx + r + 1).toBeLessThanOrEqual(sc.w)
        expect(cy + r + 1).toBeLessThanOrEqual(sc.h)
        // the Lagna tick ends at least 1 px inside the ring's 2 px stroke (review 1 of wave 3: it ended on the stroke's
        // inner edge, and read as fused to the ring)
        if (scope === 'Day') {
          const lg = orrState(orrBase(input({ lagna: 123.4 }), g, measure), input({ lagna: 123.4 }), g, stateAt(T, cycles.hinduGeometric), measure).scene
          const tick = marks(lg).find((mk) => /\borr-lg\b/.test(mk.cls) && !/orr-lg-g/.test(mk.cls))
          expect(tick?.t).toBe('line')
          if (tick?.t === 'line') expect(Math.max(Math.hypot(tick.p0[0] - cx, tick.p0[1] - cy), Math.hypot(tick.p1[0] - cx, tick.p1[1] - cy))).toBeLessThanOrEqual(r - 1 - 1 + 1e-9)
        }
      }
  })

  it('the kit’s audit passes in both views, in Latin and Devanagari, with every line fitting', () => {
    for (const n of [latin, hiNames])
      for (const view of ['sky', 'sun'] as const) {
        const { scene, overflow } = render(input({ view, n }), stateAt(T, cycles.discCentreRefracted, n))
        expect(overflow).toEqual([])
        // every Latin ring label has a place in its cell (a Devanagari one too wide under the test measure, 0.6 em a code
        // point, is left out and counted rather than drawn across a stroke; the e2e reads the app's faces)
        if (n === latin) expect(scene.counts.labelsLeft).toBe(0)
        // the full- and new-moon marks in the labels' script, tagged with it (P / A in Latin, पू / अ under Devanagari)
        const pa = [14, 29].map((i) => scene.text.find((t) => t.id === `ti${i}`))
        expect(pa.map((t) => [t?.text, t?.lang])).toEqual(
          n === latin
            ? [
                ['P', 'sa-Latn'],
                ['A', 'sa-Latn'],
              ]
            : [
                ['पू', 'sa-Deva'],
                ['अ', 'sa-Deva'],
              ],
        )
        const a = auditScene(scene)
        expect(a.problems).toEqual([])
        expect(auditPasses(a)).toBe(true)
      }
  })
})

describe('the series against the engine’s element ends; MORPH', () => {
  it('Hermite hands against the day record’s element ends within 1 s (tithi by E, nakṣatra by λ☾, yoga by Y)', () => {
    const at = (f: (t: number) => number, target: number, a: number, b: number): number => {
      let lo = a
      let hi = b
      for (let k = 0; k < 60; k++) {
        const mid = (lo + hi) / 2
        if (wrap180(f(mid) - target) < 0) lo = mid
        else hi = mid
      }
      return (lo + hi) / 2
    }
    const cases = [
      { list: day.tithi, f: (t: number) => s.elong.at(t)!, w: 12 },
      { list: day.nakshatra, f: (t: number) => s.moon.at(t)!, w: 40 / 3 },
      { list: day.yoga, f: (t: number) => s.yoga.at(t)!, w: 40 / 3 },
    ]
    let checked = 0
    for (const c of cases)
      for (const e of c.list) {
        if (e.end < s.start || e.end > s.end) continue
        const target = wrap360(((e.index + 1) * c.w) % 360)
        const got = at(c.f, target, e.end - 0.05, e.end + 0.05)
        expect(Math.abs(got - e.end) * 86400).toBeLessThan(1)
        checked++
      }
    expect(checked).toBeGreaterThanOrEqual(3)
  })

  it('MORPH Sky → Sun: at f the dial is turned by −f·λ☉ in the frame’s sense (θ = θ₀ − f·λ☉) within 1e-9°, the Sun hand with it; its last frame is the cold Sun render', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const sun = st.sky!.sun
    for (const direction of ['anticlockwise', 'clockwise'] as const) {
      const inp = input({ direction })
      const g = orrGeomAt(inp, BODY.w, BODY.h, 0)
      // the frame's sense in SVG degrees: anticlockwise turns against the SVG angle
      const sense = direction === 'anticlockwise' ? -1 : 1
      for (const f of [0, 0.25, 0.5, 1]) {
        const spin = morphSpin(g.frame.sky, sun, f)
        expect(Math.abs(wrap180(spin - sense * -f * sun))).toBeLessThan(1e-9)
        const fr = orrMorphFrame(inp, g, g.frame.sky, spin, st, measure)
        const su = fr.marks.find((m) => m.t === 'path' && m.cls === 'orr-hand-su')!
        const sc = { ...render(inp, st).scene, static: [], dynamic: [su] }
        expect(Math.abs(wrap180(handAngle(sc, 'orr-hand-su', g.cx, g.cy) - (wheelTheta(sun, 'aries-top', direction, 0) - sense * f * sun)))).toBeLessThan(0.01)
      }
    }
    // the last frame against the cold Sun render, a ring focused and a cell linked: every mark (its class, data, title
    // and geometry; sector angles mod 360) and every text of the dial (id, words, place, weight, class, language,
    // title, data) the same. Review 3: the frame dropped the focus wash and the link outline, so the UĀṣā wash vanished
    // for the whole MORPH and came back at the commit, while the test compared only the cells, hands and glyphs.
    const focused: OrrState = {
      ...st,
      focus: 'nakshatra',
      link: { ring: 'tithi', index: 3 },
      pick: { ring: 'yoga', index: 5 },
    }
    const inp = input()
    const g = orrGeomAt(inp, BODY.w, BODY.h, 0)
    const last = orrMorphFrame(inp, g, g.frame.sky, sunSpin(g.frame.sky, sun), focused, measure)
    const cold = render(input({ view: 'sun' }), focused).scene
    const ang = (a: number): number => (Math.round(wrap360(a) * 1e6) % 360_000_000) / 1e6
    const r3 = (_k: string, v: unknown): unknown => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)
    const canon = (m: Mark): string => JSON.stringify(m.t === 'sector' ? { ...m, a0: ang(m.a0), a1: ang(m.a1 - m.a0) } : m, r3)
    const set = (ms: readonly Mark[]): string[] => ms.map(canon).sort()
    expect(set(last.marks)).toEqual(set(marks(cold)))
    expect(last.marks.filter((m) => m.cls === 'orr-sel').length).toBe(1)
    expect(last.marks.filter((m) => m.cls === 'orr-rv').length).toBe(1)
    expect(last.marks.filter((m) => m.cls === 'orr-pick').length).toBe(2)
    const texts = (ts: readonly SceneText[]): string[] => ts.map((t) => JSON.stringify(t, r3)).sort()
    expect(texts(last.texts)).toEqual(texts(cold.text.filter((t) => !isChromeText(t))))
    // the legend's key glyphs and line 5's glyphs are among those marks: the frame hides both layers, so it draws them
    // where they stand at rest (the first build left them out of every frame, the last included); their texts stay
    expect(marks(cold).filter((m) => /orr-lg-g/.test(m.cls)).length).toBeGreaterThanOrEqual(15)
    expect(last.texts.filter(isChromeText)).toEqual([])
  })
})

describe('the review fixes: words, fold, steps (IN-orrery §1, §3, §6, §7)', () => {
  it('line 5: the limb words with `Viṣṭi (Bhadrā)`, then without `(Bhadrā)`, then the names alone; one form each otherwise', () => {
    const cur = currentAt(day, T)
    const words = (f: readonly Tok[]): string =>
      f
        .filter((k) => !k.glyph)
        .map((k) => k.t)
        .join(' ')
    const vishti = {
      ...cur,
      karana: { ...cur.karana!, name: 'Vishti' as const },
    }
    expect(line5Forms(vishti, () => false, latin).map(words)).toEqual([
      `yoga ${latin.yoga(cur.yoga!.index)} · karaṇa Viṣṭi (Bhadrā)`,
      `yoga ${latin.yoga(cur.yoga!.index)} · karaṇa Viṣṭi`,
      `${latin.yoga(cur.yoga!.index)} · Viṣṭi`,
    ])
    const bava = { ...cur, karana: { ...cur.karana!, name: 'Bava' as const } }
    expect(line5Forms(bava, () => false, latin).map(words)).toEqual([`yoga ${latin.yoga(cur.yoga!.index)} · karaṇa Bava`, `${latin.yoga(cur.yoga!.index)} · Bava`])
  })

  it('the janma words carry the Varies form only for two or more candidates (R-U); one is plain', () => {
    expect(janmaText([7, 8], true, null, latin)).toBe(`Janma nakṣatra: the Moon’s over the birth day, ${latin.nak(7)} or ${latin.nak(8)} (unknown birth time: varies)`)
    expect(janmaText([7], false, null, latin)).toBe(`Janma nakṣatra: the Moon’s at birth, ${latin.nak(7)}`)
    expect(janmaText([7], false, null, latin)).not.toMatch(/varies|over the birth day/)
    // the chart's basis named in each branch, the candidates of an unknown time too (review 1 of wave 3: the varies
    // branch dropped it)
    const bases = { chart: 'Raman', calendar: 'Lahiri' }
    expect(janmaText([7, 8], true, bases, latin)).toBe(
      `Janma nakṣatra: the Moon’s over the birth day, ${latin.nak(7)} or ${latin.nak(8)} (unknown birth time: varies; chart basis, Raman; the dial is on the calendar basis, Lahiri)`,
    )
    expect(janmaText([7], false, bases, latin)).toBe(`Janma nakṣatra: the Moon’s at birth, ${latin.nak(7)} (chart basis, Raman; the dial is on the calendar basis, Lahiri)`)
  })

  it('the near words’ title states the seconds in the display’s numerals', () => {
    const near: Near[] = [
      {
        s: {
          jdUt: T + 1,
          date: '2026-12-09',
          elong: 0,
          moonLon: 0,
          yogaSum: 0,
          udaya: { tithi: 0, nakshatra: 0, yoga: 0 },
          nearBoundary: [],
        },
        limbs: ['nakshatra'],
      },
    ]
    expect(line4Forms(near, 60, hiNames)[0]![0]!.title).toMatch(/^Within ६० s /)
    expect(line4Forms(near, 60, latin)[0]![0]!.title).toMatch(/^Within 60 s /)
  })

  it('every language tag follows its text: a Sanskrit name by its script (Devanagari labels with IAST nakṣatra names: those are sa-Latn), an English sign word en (review 3: `Cp` was sa-Latn)', () => {
    const mixed = orrNames(
      {
        ...DEFAULT_DISPLAY_SETTINGS,
        labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' },
        nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: 'iast' },
      },
      'hi',
      IST,
      null,
    )
    const english = orrNames(
      {
        ...DEFAULT_DISPLAY_SETTINGS,
        nakshatra: {
          ...DEFAULT_DISPLAY_SETTINGS.nakshatra,
          nameStyle: 'simple',
        },
      },
      'en',
      IST,
      null,
    )
    const words = new Set(Array.from({ length: 12 }, (_, s) => [signAbbr(s, 'en'), signEnglish(s)]).flat())
    for (const n of [latin, hiNames, mixed, english]) {
      const { scene } = render(input({ n }), stateAt(T, cycles.discCentreRefracted, n))
      const tagged = scene.text.filter((t) => t.lang !== undefined)
      expect(tagged.length).toBeGreaterThan(30)
      const want = (text: string): string => (/[\u0900-\u097F]/.test(text) ? 'sa-Deva' : words.has(text) ? 'en' : 'sa-Latn')
      for (const t of tagged) expect([t.text, t.lang]).toEqual([t.text, want(t.text)])
      // the ring's twelve abbreviations: English under the Latin script, Devanagari under `labels=hi`
      const ring = scene.text.filter((t) => t.data?.sign !== undefined)
      expect(new Set(ring.map((t) => t.lang))).toEqual(new Set([n === latin || n === english ? 'en' : 'sa-Deva']))
    }
    // line 2 names the signs in the label mode: English words in the `en` mode, IAST otherwise
    const line2Signs = (n: OrrNames): (string | undefined)[] =>
      render(input({ n }), stateAt(T, cycles.discCentreRefracted, n))
        .scene.text.filter((t) => t.data?.line === 2 && t.lang !== undefined)
        .map((t) => t.lang)
    expect(new Set(line2Signs(english))).toEqual(new Set(['en']))
    expect(new Set(line2Signs(latin))).toEqual(new Set(['sa-Latn']))
  })

  it('⇧← / ⇧→: the same clock time on the civil day before or after, 23 h across London’s spring change', () => {
    const LONDON: ZoneSpec = {
      kind: 'iana',
      zone: 'Europe/London',
      label: 'Europe/London',
    }
    const t = jdOf('2026-03-28T12:00:00Z')
    expect(Math.round((sameClockDaysOn(t, 1, LONDON) - t) * 24 * 1e6) / 1e6).toBe(23)
    expect(Math.round((sameClockDaysOn(t, 1, IST) - t) * 24 * 1e6) / 1e6).toBe(24)
  })

  it('each instant is named by the zone’s own offset at it, never the day record’s (London 2026: a June new moon `BST` beside a December record, a December one `GMT` beside a June record; review: both read the record’s offset)', () => {
    const LONDON: ZoneSpec = {
      kind: 'iana',
      zone: 'Europe/London',
      label: 'Europe/London',
    }
    const y = calendarYear({
      place: {
        name: 'London',
        lat: 51.50853,
        lon: -0.12574,
        elevation: 25,
        tz: 'Europe/London',
        countryCode: 'GB',
        admin1: 'England',
      },
      settings: mergeCalcSettings({}),
      year: 2026,
    })
    const june = y.months.find((m) => new Date((m.start - 2440587.5) * 86_400_000).toISOString().startsWith('2026-06-15'))!.start
    const dec = y.months.find((m) => new Date((m.start - 2440587.5) * 86_400_000).toISOString().startsWith('2026-12-09'))!.start
    // the names a day record of either season gives (`NameDay` carries its country only: no offset to read)
    const ln = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', LONDON, {
      countryCode: 'GB',
    })
    expect(ln.dateTime(june)).toBe('2026-06-15 03:54 BST')
    expect(ln.dateTime(dec)).toBe('2026-12-09 00:51 GMT')
    expect(yearInspectorLines(y, ln)[0]).toMatch(/^Adhika Jyeṣṭha: 2026-05-16 21:01 BST to 2026-06-15 03:54 BST;/)
    // a zone with no alphabetic name in its country's English names: the instant's own offset, either side of a change
    const SAO: ZoneSpec = {
      kind: 'iana',
      zone: 'America/Sao_Paulo',
      label: 'America/Sao_Paulo',
    }
    const n = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', SAO, {
      countryCode: 'BR',
    })
    expect(n.dateTime(jdOf('2018-01-15T12:00:00Z'))).toBe('2018-01-15 10:00 UTC−02:00')
    expect(n.dateTime(jdOf('2018-06-15T12:00:00Z'))).toBe('2018-06-15 09:00 UTC−03:00')
  })

  it('a body too short for the column ends between two readout lines, never through one (1280 × 800: body 468)', () => {
    for (const H of [440, 468, 480, 500, 520]) {
      const f = orrFold(H)
      const g = orrGeometry(BODY.w, f)
      expect(f).toBeLessThanOrEqual(H)
      // no line's 12 px box crosses the fold
      for (const y of g.lines) expect(y + 6 <= f || y - 6 >= f).toBe(true)
    }
    // a column that fits keeps its height; at 468 the fold is between lines 1 and 2
    expect(orrFold(BODY.h)).toBe(BODY.h)
    const g = orrGeometry(BODY.w, 468)
    expect(orrFold(468)).toBe(Math.floor(g.lines[0]! + PITCH / 2))
  })
})

describe('T-FAIL on the engine’s own data (udaya rule; PA2 against the day record)', () => {
  it('udayaCheck fails on an element flagged against its sunrise count and on a sunrise outside its cell', () => {
    const c = cycles.discCentreRefracted
    expect(udayaCheck(c).ok).toBe(true)
    const v = c.tithi.elements.findIndex((e) => e.vriddhi)
    const unflagged = {
      ...c,
      tithi: {
        ...c.tithi,
        elements: c.tithi.elements.map((e, i) => (i === v ? { ...e, vriddhi: false } : e)),
      },
    }
    expect(udayaCheck(unflagged).ok).toBe(false)
    expect(udayaCheck(unflagged).withheldText).toMatch(/holds 2 sunrises but is flagged neither/)
    const moved = {
      ...c,
      tithi: {
        ...c.tithi,
        elements: c.tithi.elements.map((e, i) => (i === v ? { ...e, end: e.sunrises[1]! } : e)),
      },
    }
    expect(udayaCheck(moved).ok).toBe(false)
  })

  it('dayFlagsCheck: PA2 agrees with the day record at Chennai; a cycle without the day’s vṛddhi, or with a kṣaya the day lacks, fails closed', () => {
    const c = cycles.hinduGeometric
    expect(dayFlagsCheck(c, day).ok).toBe(true)
    // a day record whose udaya tithi is flagged vṛddhi where PA2 says one sunrise
    const k = day.tithi[0]!
    const tw = c.tithi.elements.find((e) => e.index === k.index)
    if (tw && !tw.vriddhi) expect(dayFlagsCheck(c, { ...day, tithiVriddhi: true }).ok).toBe(false)
    // a cycle flagging a kṣaya inside the day window that the day record does not list
    const sr0 = day.sun.sunrise!
    const sr1 = day.sun.nextSunrise!
    const inside = {
      index: 99,
      start: sr0 + 0.1,
      end: sr1 - 0.1,
      sunrises: [],
      kshaya: true,
      vriddhi: false,
    }
    const bad = {
      ...c,
      yoga: { ...c.yoga, elements: [...c.yoga.elements, inside] },
    }
    const r = dayFlagsCheck(bad, day)
    expect(r.ok).toBe(false)
    expect(r.withheldText).toMatch(/the cycle's kṣaya yoga 100 is not kṣaya in the day/)
  })

  it('dayFlagsCheck: an element starting at the cycle’s end opens the next cycle, whichever search puts it a few ms earlier (the E2E Chennai place, 2027-02-16 07:48 IST)', () => {
    const place: Place = {
      name: 'Chennai',
      lat: 13.08784,
      lon: 80.27847,
      elevation: 14,
      tz: 'Asia/Kolkata',
      countryCode: 'IN',
    }
    const settings = mergeCalcSettings({})
    const t = jdOf('2027-02-16T02:18:00Z')
    const c = panchangaCycle({ place, settings, jdUt: t })
    const p = dayPanchanga('2027-02-16', place, settings)
    // the day's kṣaya Viṣkambha starts where PA2's yoga cycle ends, by the two searches a few ms apart
    const v = p.yoga.find((e) => e.kshaya)!
    expect(v.index).toBe(0)
    expect(Math.abs(v.start - c.yoga.end)).toBeLessThan(1e-6)
    expect(dayFlagsCheck(c, p).ok).toBe(true)
    // which search is the earlier changes with the engine's build (the day record's was 1.5 ms before the cycle's end in
    // the first builds, after it now): the day's start set 3 ms either side of the cycle's end (synthetic, the rest
    // the engine's), it opens the next cycle both ways
    for (const ms of [-3, 3]) {
      const start = c.yoga.end + ms / 86_400_000
      expect(dayFlagsCheck(c, { ...p, yoga: p.yoga.map((e) => (e === v ? { ...e, start } : e)) }).ok).toBe(true)
    }
  })
})

/** A bridge over the engine for the kit's cache (PA2, and the day record holding an instant). */
const bridgeOf = (count: { n: number }): JyotishApi =>
  ({
    panchangaCycle: async (r: { place: Place; settings: CalcSettings; jdUt: number }) => {
      count.n++
      return {
        ok: true,
        value: panchangaCycle({
          place: r.place,
          settings: r.settings,
          jdUt: r.jdUt,
        }),
      }
    },
    dayPanchanga: async (r: { place: Place; settings: CalcSettings; instant: number }) => ({
      ok: true,
      value: vedicDayPanchanga(r.instant, r.place, r.settings),
    }),
  }) as unknown as JyotishApi

const DELHI: Place = {
  name: 'Delhi',
  lat: 28.65195,
  lon: 77.23149,
  elevation: 216,
  tz: 'Asia/Kolkata',
  countryCode: 'IN',
  admin1: 'Delhi',
}
const HOWRAH: Place = {
  name: 'Howrah',
  lat: 22.57688,
  lon: 88.31857,
  elevation: 8,
  tz: 'Asia/Kolkata',
  countryCode: 'IN',
  admin1: 'West Bengal',
}
const LONDON: Place = {
  name: 'London',
  lat: 51.50853,
  lon: -0.12574,
  elevation: 25,
  tz: 'Europe/London',
  countryCode: 'GB',
  admin1: 'England',
}

describe('PA2 at the instant (IN-orrery §3): the answer read, `]`, the 2025–2027 sweep', () => {
  it('an answer is read only where its cycles hold the instant: a minute before a new moon is asked again at the instant itself', async () => {
    const settings = settingsOf('hinduGeometric')
    const cache = new RequestCache()
    const api = bridgeOf({ n: 0 })
    // 2027-02-06 15:56:07 UTC is a new moon (the review's case): 3 s after it, the whole minute lies before it
    const nm = panchangaCycle({
      place: DELHI,
      settings,
      jdUt: jdOf('2027-02-20T00:00:00Z'),
    }).newMoons[0]
    const t = nm + 3 / 86400
    const tab = 'orr-test-minute'
    const m = pa2At(tab, DELHI, settings, t, cache)
    expect(m).toBe(Math.round(t * 1440) / 1440)
    const a = await cache.request(pa2Request(api, tab, DELHI, settings, m))
    if (m < nm) {
      expect(cycleHolds(a, t)).toBe(false)
      // the minute's answer does not hold t: t itself is asked, and its answer holds it
      const x = pa2At(tab, DELHI, settings, t, cache)
      expect(x).toBe(t)
      expect(cycleHolds(await cache.request(pa2Request(api, tab, DELHI, settings, x)), t)).toBe(true)
    } else expect(cycleHolds(a, t)).toBe(true)
  }, 120_000)

  /**
   * `]` (or `[`) pressed `presses` times from `from` at a place, as the card presses it: PA2's new moon, landed where PA2
   * and the day record holding the landing both read the new lunation (`landing`). At each landing the dial reads what
   * line 3 names: the day record's tithi 1 and karaṇa Kiṃstughna, line 2's elongation under 0°01′, the dial's name
   * Śukla Pratipadā, and line 3 the engine's flags of the lunation the landing opens.
   */
  async function pressNewMoons(place: Place, from: string, presses: number, dir: -1 | 1): Promise<{ landed: number[]; moved: number; closed: number }> {
    const settings = settingsOf('hinduGeometric')
    const cache = new RequestCache()
    const api = bridgeOf({ n: 0 })
    const tab = `orr-test-land-${place.name}-${dir}`
    const ask = (jd: number): Promise<PanchangaCycle> => cache.request(pa2Request(api, tab, place, settings, jd))
    const dayAt = (jd: number): Promise<DayPanchanga> => cache.request(dayRequest(api, tab, place, settings, jd))
    const series = new Map<number, OrrSeries>()
    const seriesAt = (t: number): OrrSeries => {
      const w = pa1Window(t)
      if (!series.has(w.start)) {
        const r = orrSeries(
          sunMoonSeries({
            place,
            settings,
            startJdUt: w.start,
            endJdUt: w.end,
          }),
        )
        if (!r.ok) throw new Error('PA1 refused')
        series.set(w.start, r.s)
      }
      return series.get(w.start)!
    }
    let t = jdOf(from)
    let c = await ask(pa2At(tab, place, settings, t, cache))
    const landed: number[] = []
    let moved = 0
    let closed = 0
    for (let k = 0; k < presses; k++) {
      const nm = await newMoonFrom(c, t, dir, ask)
      expect(nm).not.toBeNull()
      expect(dir * (nm! - t)).toBeGreaterThan(k === 0 ? 0 : 29)
      expect(dir * (nm! - t)).toBeLessThan(30)
      const to = await landing(nm!, ask, dayAt)
      expect(to).not.toBeNull()
      // the landing is the new moon itself or at most a second after it (the two answers' few ms)
      expect(to! - nm!).toBeGreaterThanOrEqual(0)
      expect((to! - nm!) * 86400).toBeLessThan(1)
      if (to! > nm!) moved++
      pa2Pin(tab, place, settings, to!)
      t = to!
      landed.push(t)
      const jd = pa2At(tab, place, settings, t, cache)
      expect(jd).toBe(t)
      c = await ask(jd)
      expect(cycleHolds(c, t)).toBe(true)
      // the day record the host shows for the landing (the record holding it, panchanga §15.14)
      const p = vedicDayPanchanga(t, place, settings)
      const cur = currentAt(p, t)
      const at = `${place.name} ${new Date((t - 2440587.5) * 86_400_000).toISOString()}`
      expect([at, cur.tithi?.index, cur.karana?.index]).toEqual([at, 0, 0])
      const sky = reconcile(skyAt(seriesAt(t), t)!, cur)
      expect(sky.elong).toBeLessThan(1 / 60)
      expect(text(line2(sky, cur, latin))).toMatch(/^Elongation 0°00′ /)
      expect(ariaLabel(t, sky, cur, latin)).toMatch(/: Śukla Pratipadā, /)
      const fl = flagsAt(c, t)
      const engine = flagsAt(panchangaCycle({ place, settings, jdUt: t }), t)
      expect(wantedFlags(fl)).toEqual(wantedFlags(engine))
      // line 3 names them in the first form that fits, or fails closed when none does (the unit measure's 0.6 em is
      // wider than the app's faces: Howrah's new moon of 2026-11-09, nine flags to come, fits no form at 486 px)
      const forms = line3Forms(fl, latin)
      const i = fitForm(forms, ROOM, measure)
      if (i === null) {
        closed += 1
        expect(forms.every((f) => lineWidth(f, measure) > ROOM)).toBe(true)
      } else expect(namedFlags(forms[i]!).sort()).toEqual(wantedFlags(engine).sort())
      // PA2 agrees with the day record at the landing (the card's own check)
      expect(dayFlagsCheck(c, p).ok).toBe(true)
    }
    return { landed, moved, closed }
  }

  it('`]` twelve times from 2026-12-12 at Delhi and fourteen from 2026-11-20 at Howrah: each lands on the next new moon, where the day record, line 2, the dial’s name and line 3 all read the new lunation (review 3: 7 of 14 Delhi landings read Amāvāsyā)', async () => {
    const delhi = await pressNewMoons(DELHI, '2026-12-12T08:54:00Z', 12, 1)
    const howrah = await pressNewMoons(HOWRAH, '2026-11-20T08:54:00Z', 14, 1)
    // the review's landings where the day record's tithi 1 began after PA2's new moon move on to it
    expect(delhi.moved + howrah.moved).toBeGreaterThan(0)
    // line 3 fits at every landing of both runs (the `[` run's 2026-11-09 at Howrah fails closed under the unit measure)
    expect([delhi.closed, howrah.closed]).toEqual([0, 0])
    // `[` from a new moon goes to the one before it, not to the same instant
    const back = await pressNewMoons(HOWRAH, '2026-12-07T05:18:00Z', 3, -1)
    expect(back.landed[0]! - back.landed[1]!).toBeGreaterThan(29)
  }, 600_000)

  it('2025–2027 at Delhi and London, 36 instants each: line 3 names exactly PA2’s flags still to come, PA2 agrees with the day record, and each flag named is its own day record’s', () => {
    const settings = settingsOf('hinduGeometric')
    let flagsSeen = 0
    for (const place of [DELHI, LONDON]) {
      const days = new Map<string, DayPanchanga>()
      const dayOf = (date: string): DayPanchanga => {
        const d = days.get(date) ?? dayPanchanga(date, place, settings)
        days.set(date, d)
        return d
      }
      for (let k = 0; k < 36; k++) {
        const date = `${2025 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-15`
        const t = jdOf(`${date}T12:00:00Z`)
        const c = panchangaCycle({ place, settings, jdUt: t })
        const fl = flagsAt(c, t)
        const wanted = wantedFlags(fl)
        for (const f of line3Forms(fl, latin)) expect(flagsCheck(namedFlags(f), wanted).ok).toBe(true)
        const p = dayOf(date)
        expect(p.window.start <= t && t < p.window.end).toBe(true)
        expect(dayFlagsCheck(c, p).ok).toBe(true)
        for (const f of fl.flags.filter((x) => !x.past)) {
          flagsSeen++
          if (f.kind === 'kshaya') {
            const sr = c.sunrises.filter((s) => s.jdUt < f.e.start).at(-1)!
            const list = dayOf(sr.date)[f.limb] as readonly {
              index: number
              start: number
              kshaya: boolean
            }[]
            expect(list.some((x) => x.kshaya && x.index === f.e.index && Math.abs(x.start - f.e.start) < 1e-6)).toBe(true)
          } else {
            const sr = c.sunrises.find((s) => s.jdUt === f.e.sunrises[0])!
            const d = dayOf(sr.date)
            const v = f.limb === 'tithi' ? d.tithiVriddhi : f.limb === 'nakshatra' ? d.nakshatraVriddhi : d.yogaVriddhi
            expect([v, d[f.limb][0]?.index]).toEqual([true, f.e.index])
          }
        }
      }
    }
    expect(flagsSeen).toBeGreaterThan(50)
  }, 900_000)
})

describe('review 2 fixes: line 1 at a record without its sunrise, before sunrise; the cycles’ horizons; the basis; paint order (IN-orrery §2, §3, §7)', () => {
  const TROMSO: Place = {
    name: 'Tromsø',
    lat: 69.6496,
    lon: 18.957,
    elevation: 10,
    tz: 'Europe/Oslo',
    countryCode: 'NO',
    admin1: 'Troms og Finnmark',
  }
  const VORKUTA: Place = {
    name: 'Vorkuta',
    lat: 67.49741,
    lon: 64.06103,
    elevation: 180,
    tz: 'Europe/Moscow',
    countryCode: 'RU',
    admin1: 'Komi',
  }
  const zoneOf = (p: Place): ZoneSpec => ({
    kind: 'iana',
    zone: p.tz,
    label: p.tz,
  })
  /** The record the view's Today source asks for at t (panchanga §15.14), its names, line 1's longest form and the spoken words. */
  const at = (place: Place, iso: string): { p: DayPanchanga; t: number; line1: string[]; spoken: string | null } => {
    const t = jdOf(iso)
    const p = vedicDayPanchanga(t, place, mergeCalcSettings({}))
    const n = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', zoneOf(place), {
      countryCode: p.place.countryCode,
    })
    return {
      p,
      t,
      line1: line1Forms(t, false, p, n, 'Sunrise').map(text),
      spoken: noSunriseWords(p, t, n)?.spoken ?? null,
    }
  }

  it('Tromsø 2027-01-19 09:00 CET (panchanga §15.14’s second branch): line 1 names the date’s own sunrise as the start of its Vedic day, and the record stops holding the instant at it', () => {
    const a = at(TROMSO, '2027-01-19T08:00:00Z')
    expect(a.p.date).toBe('2027-01-19')
    expect(a.p.sun.sunrise).toBeNull()
    expect(a.line1).toEqual(['2027-01-19 09:00 CET · instant · sunrise 11:44 starts this date’s Vedic day', '2027-01-19 09:00 CET · instant · Vedic day from 11:44', '2027-01-19 09:00 CET · instant'])
    expect(a.spoken).toBe('No Vedic day is running at this instant: it is before the sunrise at 2027-01-19 11:44 CET, which starts this date’s Vedic day')
    // the day holding the instant ends at that sunrise (dayTenure), though the record's window runs on to 23:44
    const sr = dayTenure(a.p).end
    expect(sr).toBeLessThan(a.p.window.end)
    expect(dayHolds(a.p, sr - 1 / 1440)).toBe(true)
    expect(dayHolds(a.p, sr + 1 / 1440)).toBe(false)
    expect(a.p.window.start <= sr + 1 / 1440 && sr + 1 / 1440 < a.p.window.end).toBe(true)
  })

  it('Vorkuta 2020-07-07 22:30 and 23:00 MSK (§15.0.5, §15.14): `for this date` with the sunrise that starts the next date’s Vedic day; then the next date’s sunrise named with its date; never `on this date`', () => {
    const a = at(VORKUTA, '2020-07-07T19:30:00Z')
    expect(a.p.date).toBe('2020-07-07')
    expect(a.line1).toEqual([
      '2020-07-07 22:30 UTC+03:00 · instant · No sunrise at this place for this date · 23:03 starts the next date’s Vedic day',
      '2020-07-07 22:30 UTC+03:00 · instant · no sunrise for this date · 23:03 starts the next date’s Vedic day',
      '2020-07-07 22:30 UTC+03:00 · instant · No sunrise at this place for this date',
      '2020-07-07 22:30 UTC+03:00 · instant · no sunrise for this date',
      '2020-07-07 22:30 UTC+03:00 · instant',
    ])
    expect(a.spoken).toBe('No sunrise at this place for this date: the Sun rises at 2020-07-07 23:03 UTC+03:00, but that sunrise starts the next date’s Vedic day')
    const b = at(VORKUTA, '2020-07-07T20:00:00Z')
    expect(b.p.date).toBe('2020-07-08')
    expect(b.line1[0]).toBe('2020-07-07 23:00 UTC+03:00 · instant · sunrise 23:03 starts the Vedic day of 2020-07-08')
    for (const l of [...a.line1, ...b.line1, a.spoken, b.spoken]) expect(l).not.toMatch(/on this date/)
  })

  it('before sunrise the day’s sunrise carries its date, never `today’s` (Chennai 2026-12-22 05:45 IST, the Vedic day of 2026-12-21)', () => {
    const a = at(CHENNAI, '2026-12-22T00:15:00Z')
    expect(a.p.date).toBe('2026-12-21')
    expect(a.line1).toEqual(['2026-12-22 05:45 IST · instant · sunrise 2026-12-21 06:29', '2026-12-22 05:45 IST · instant'])
    expect(a.spoken).toBeNull()
    // after sunrise, on the sunrise's own civil date: `today’s sunrise`
    const b = at(CHENNAI, '2026-12-22T03:30:00Z')
    expect(b.line1[0]).toBe('2026-12-22 09:00 IST · instant · today’s sunrise 06:30')
  })

  it('line 3’s key words and the spoken list name each classified cycle’s end: the three horizons differ', () => {
    const c = cycles.hinduGeometric
    expect(new Set([c.tithi.end, c.nakshatra.end, c.yoga.end]).size).toBe(3)
    const fl = flagsAt(c, T)
    const want = `tithi cycle to ${latin.dateTime(c.tithi.end)}, nakṣatra cycle to ${latin.dateTime(c.nakshatra.end)}, yoga cycle to ${latin.dateTime(c.yoga.end)}`
    const keys = line3Forms(fl, latin).flatMap((f) => f.filter((k) => k.k && /kṣaya|vṛddhi/.test(k.t)))
    expect(keys.length).toBeGreaterThan(0)
    for (const k of keys) expect(k.title).toBe(`Named up to each cycle’s end: ${want}`)
    const spoken = spokenLines(
      {
        head: 'dial',
        line1: 'Now',
        sky: null,
        cur: currentAt(day, T),
        fl,
        near: [],
        standIn: { line2: null, line3: null },
        frame: 'Sky frame',
        janma: 'janma',
        noSunrise: null,
      },
      latin,
    )
    expect(spoken).toContain(`Kṣaya and vṛddhi named up to each cycle’s end: ${want}`)
  })

  it('the 568 px body of a 900 px window keeps both legend rows at k 0.928; a row goes only where the dial would fall under K_MIN', () => {
    const g = orrGeometry(BODY.w, 568)
    expect([g.rows, g.k, g.scroll]).toEqual([2, 0.928, false])
    const h = orrGeometry(BODY.w, 560)
    expect(h.rows).toBe(1)
    expect(h.k).toBeGreaterThanOrEqual(K_MIN)
    expect(orrGeometry(BODY.w, 440)).toMatchObject({
      rows: 0,
      k: K_MIN,
      scroll: true,
    })
  })

  it('chart basis ≠ calendar basis: the legend says `janma: chart basis` and `Lagna: chart basis`, the Lagna tick’s title names both bases', () => {
    expect(basisWords(null)).toEqual({
      janma: 'janma',
      lagna: 'Lagna',
      lagnaTitle: 'The chart’s Lagna',
    })
    const bw = basisWords({ chart: 'Lahiri', calendar: 'Raman' })
    expect(bw).toEqual({
      janma: 'janma: chart basis',
      lagna: 'Lagna: chart basis',
      lagnaTitle: 'The chart’s Lagna on the chart’s basis (Lahiri), not the dial’s calendar basis (Raman)',
    })
    const inp = input({
      lagna: 100,
      lagnaTitle: bw.lagnaTitle,
      legendWords: { ...input().legendWords, janma: bw.janma, lagna: bw.lagna },
    })
    const { scene } = render(inp, stateAt(T, cycles.hinduGeometric))
    const tick = marks(scene).find((m) => m.t === 'line' && /\borr-lg\b/.test(m.cls) && !/orr-lg-g/.test(m.cls))
    expect(tick?.title).toBe(bw.lagnaTitle)
    const legend = scene.text.filter((t) => t.data?.role === 'legend')
    expect(legend.map((t) => t.text)).toEqual(expect.arrayContaining(['janma: chart basis', 'Lagna: chart basis']))
    expect(legend.find((t) => t.text === 'Lagna: chart basis')?.title).toBe(`${bw.lagnaTitle}, outside the zodiac bezel`)
  })

  it('every ring circle is painted after the opaque fills it borders, in the base and the state (Sky and Sun) and in a MORPH frame', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const order = (ms: readonly Mark[]): void => {
      const circles = ms.flatMap((m, i) => (m.t === 'circle' && /\borr-ring\b/.test(m.cls) ? [{ r: m.r, i }] : []))
      expect(circles.length).toBe(8)
      for (const c of circles) {
        const fills = ms.flatMap((m, j) => (m.t === 'sector' && /\binst-(bf|seg)-/.test(m.cls) && (Math.abs(m.r0 - c.r) < 1e-9 || Math.abs(m.r1 - c.r) < 1e-9) ? [j] : []))
        expect(fills.length).toBeGreaterThan(0)
        expect(Math.max(...fills)).toBeLessThan(c.i)
      }
    }
    for (const view of ['sky', 'sun'] as const) order(marks(render(input({ view }), st).scene))
    const inp = input()
    const g = orrGeomAt(inp, BODY.w, BODY.h, 0)
    order(orrMorphFrame(inp, g, g.frame.sky, morphSpin(g.frame.sky, st.sky!.sun, 0.5), st, measure).marks)
  })

  it('the sign labels name their frame (`data-circle`, T-DIR); Śukla cells and swatches carry orr-pk-s, Kṛṣṇa ones orr-pk-k', () => {
    const { scene } = render(input(), stateAt(T, cycles.hinduGeometric))
    const signs = scene.text.filter((t) => t.data?.sign !== undefined)
    expect(signs.length).toBe(12)
    expect(signs.every((t) => t.data?.circle === 'dial')).toBe(true)
    const cells = marks(scene).filter((m) => m.t === 'sector' && /\binst-(bf|seg)-/.test(m.cls) && (m.data?.tithi !== undefined || m.data?.karana !== undefined))
    expect(cells.length).toBe(90)
    for (const m of cells) {
      const sukla = m.data?.tithi !== undefined ? Number(m.data.tithi) < 15 : Number(m.data?.karana) < 30
      expect([/\borr-pk-s\b/.test(m.cls), /\borr-pk-k\b/.test(m.cls)]).toEqual([sukla, !sukla])
    }
    const swatches = marks(scene).filter((m) => m.t === 'rect' && /orr-lg-g/.test(m.cls) && /\binst-(bf|seg)-/.test(m.cls))
    expect(swatches.length).toBeGreaterThan(0)
    for (const m of swatches) expect(/\borr-pk-[sk]\b/.test(m.cls)).toBe(true)
  })
})

describe('review 3 fixes: the Moon hand and the numerals, the pāda marks, the legend, the dark band, the inspector (IN-orrery §2, §3)', () => {
  /** A state with the Sun at `sun` and the elongation `e` (the current tithi ⌊e/12⌋ and nothing else): the hand sweep. */
  const sweepState = (sun: number, e: number): OrrState => ({
    sky: {
      sun,
      moon: wrap360(sun + e),
      elong: e,
      yogaSum: wrap360(2 * sun + e),
      phaseK: 0.5,
    },
    cur: {
      tithi: { ...day.tithi[0]!, index: Math.floor(e / 12) },
      nakshatra: null,
      pada: 0,
      yoga: null,
      karana: null,
      moonSign: null,
      sunSign: null,
    },
    lines: [],
    focus: null,
    link: null,
    pick: null,
  })
  const H = 568
  const inkOf = (t: SceneText): { x0: number; y0: number; x1: number; y1: number } => {
    const y = (t.box.y0 + t.box.y1) / 2
    const h = /^[0-9PA]+$/.test(t.text) ? CAP_H * t.size : t.box.y1 - t.box.y0
    return { x0: t.box.x0, x1: t.box.x1, y0: y - h / 2, y1: y + h / 2 }
  }
  const dialValueOf = (g: ReturnType<typeof orrGeomAt>, p: readonly number[]): number => dialValueAt(g.frame, (Math.atan2(p[1]! - g.cy, p[0]! - g.cx) * 180) / Math.PI)
  const meets = (a: readonly number[], b: readonly number[], box: { x0: number; y0: number; x1: number; y1: number }): boolean => {
    for (let k = 0; k <= 400; k++) {
      const x = a[0]! + ((b[0]! - a[0]!) * k) / 400
      const y = a[1]! + ((b[1]! - a[1]!) * k) / 400
      if (x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1) return true
    }
    return false
  }

  it('each tithi numeral stands at its cell’s place whatever the Moon hand does, and the hand runs whole through the bezel, behind the knock-out chip of the numeral it comes within STROKE_CLEAR of (ruling C117; wave 5, the user: placed clear of the hand by a fresh search at each instant, the numeral the hand neared jumped 0.5 to 7 px between neighbouring frames)', () => {
    const box = (m: Extract<Mark, { t: 'rect' }>): Box => ({ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h })
    /** The least distance from the segment a → b to the box, sampled every 0.02 px or finer. */
    const gapOf = (a: readonly number[], b: readonly number[], q: Box): number => {
      let m = Infinity
      for (let k = 0; k <= 2000; k++) {
        const x = a[0]! + ((b[0]! - a[0]!) * k) / 2000
        const y = a[1]! + ((b[1]! - a[1]!) * k) / 2000
        m = Math.min(m, Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.y0 - y, 0, y - q.y1)))
      }
      return m
    }
    for (const [view, n] of [
      ['sky', latin],
      ['sun', latin],
      ['sky', hiNames],
    ] as const) {
      const inp = input({ view, bare: true, n })
      const base = orrBase(inp, orrGeomAt(inp, BODY.w, H, 0), measure)
      for (let sun = 0; sun < 360; sun += 30) {
        const g = orrGeomAt(inp, BODY.w, H, sun)
        let places: string[] | null = null
        const fitted = new Set<number>()
        // every 1° of elongation, and at the first Sun every 0.05° across one numeral (Play at a day a second moves the
        // hand about 0.2° a frame)
        const es = [...Array.from({ length: 360 }, (_, k) => k + 0.05), ...(sun === 0 ? Array.from({ length: 240 }, (_, k) => 60 + k * 0.05) : [])]
        for (const e of es) {
          const sc = orrState(base, inp, g, sweepState(sun, e), measure).scene
          const hand = sc.dynamic.find((m) => m.t === 'path' && m.cls === 'orr-hand-mo')
          if (hand?.t !== 'path') throw new Error('no Moon hand')
          // whole: one piece inside the Moon glyph, one outside it, never broken round a numeral
          expect(hand.pieces.length).toBe(2)
          expect(hand.beneathChips).toBe(true)
          const out = hand.pieces[1]!
          const [a, b] = [out[0]!, out[out.length - 1]!]
          const nums = sc.text.filter((x) => x.data?.tithi !== undefined)
          expect(nums).toHaveLength(30)
          // every numeral where it stood at the Sun's first instant: the hand moves none of them, by any amount
          const now = nums.map((t) => `${String(t.data?.tithi)} ${t.x} ${t.y}`)
          if (places === null) places = now
          else expect(now).toEqual(places)
          const chips = sc.dynamic.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.data?.chip !== undefined)
          for (const t of nums) {
            const i = Number(t.data?.tithi)
            const chip = chips.find((m) => m.data?.chip === i)
            expect(t.chip !== undefined).toBe(chip !== undefined)
            // a numeral more than 9° from the hand (its chip spans under 4° either side of its middle) has no chip
            if (Math.abs(wrap180(sun + 12 * i + 6 - wrap360(sun + e))) > 9) {
              expect(chip).toBeUndefined()
              continue
            }
            const ko = grow(inkOf(t), STROKE_CLEAR)
            // a chip where the hand comes within STROKE_CLEAR of the ink or meets the em box (0.25 px either side of the
            // line: `meets` samples the hand), none elsewhere; the text and its rect name the same box
            if (meets(a, b, grow(ko, -0.25)) || meets(a, b, grow(t.box, -0.25))) expect(chip).toBeDefined()
            if (!meets(a, b, grow(ko, 0.25)) && !meets(a, b, grow(t.box, 0.25))) expect(chip).toBeUndefined()
            if (!chip) {
              // the hand clears the ink it passes by STROKE_CLEAR
              expect(meets(a, b, grow(inkOf(t), STROKE_CLEAR - 0.25))).toBe(false)
              continue
            }
            // the chip: the ink grown by STROKE_CLEAR, so the hand is never seen nearer the ink; only the current numeral's
            for (const k of ['x0', 'y0', 'x1', 'y1'] as const) expect(Math.abs(box(chip)[k] - ko[k])).toBeLessThan(1e-9)
            expect(i).toBe(Math.floor(e / 12))
            if (!fitted.has(i)) {
              fitted.add(i)
              // inside its cell, more than 1 px from the band's circles and from both boundaries' lines (their 1 px
              // strokes stand half a pixel either side), so it hides no other stroke (once a Sun: the chip is the same
              // box at every elongation)
              for (const v of [sun + 12 * i, sun + 12 * i + 12]) {
                const [p0, p1] = [dialPoint(g.frame, v, g.R.ti), dialPoint(g.frame, v, g.R.to)]
                expect(gapOf(p0, p1, box(chip))).toBeGreaterThan(1)
              }
              const corners = [
                [chip.x, chip.y],
                [chip.x + chip.w, chip.y],
                [chip.x, chip.y + chip.h],
                [chip.x + chip.w, chip.y + chip.h],
              ]
              for (const c of corners) expect(Math.hypot(c[0]! - g.cx, c[1]! - g.cy)).toBeLessThan(g.R.to - 1)
              const nearX = Math.min(Math.max(g.cx, chip.x), chip.x + chip.w)
              const nearY = Math.min(Math.max(g.cy, chip.y), chip.y + chip.h)
              expect(Math.hypot(nearX - g.cx, nearY - g.cy)).toBeGreaterThan(g.R.ti + 1)
            }
            if (!meets(a, b, box(chip))) continue
            // the elapsed wash runs on over the chip to the hand: the chip's part on the wash's side of the hand's line
            // is washed, a polygon inside the chip cut by the line (review 2: the chip cut a notch of bare fill)
            const part = sc.dynamic.find((m) => m.t === 'path' && m.data?.chipWash === i)
            const wash = sc.dynamic.find((m) => m.t === 'sector' && m.cls === 'orr-el-w')
            if (part?.t !== 'path' || wash?.t !== 'sector') throw new Error(`no elapsed wash over the chip of tithi ${i}`)
            const pts = wash.outline.flat()
            const ref = [pts.reduce((q, p) => q + p[0], 0) / pts.length, pts.reduce((q, p) => q + p[1], 0) / pts.length] as const
            const side = (p: readonly number[]): number => (b[0] - a[0]) * (p[1]! - a[1]) - (b[1] - a[1]) * (p[0]! - a[0])
            const s0 = Math.sign(side(ref))
            const poly = part.pieces[0]!
            let area = 0
            poly.forEach((p, k) => {
              const q = poly[(k + 1) % poly.length]!
              area += p[0] * q[1] - q[0] * p[1]
              expect(p[0]).toBeGreaterThanOrEqual(chip.x - 1e-9)
              expect(p[0]).toBeLessThanOrEqual(chip.x + chip.w + 1e-9)
              expect(p[1]).toBeGreaterThanOrEqual(chip.y - 1e-9)
              expect(p[1]).toBeLessThanOrEqual(chip.y + chip.h + 1e-9)
              expect(side(p) * s0).toBeGreaterThanOrEqual(-1e-6)
            })
            expect(part.closed).toBe(true)
            expect(s0).not.toBe(0)
            expect(Math.abs(area / 2)).toBeGreaterThan(0)
            expect(Math.abs(area / 2)).toBeLessThan(chip.w * chip.h)
          }
          if (Number.isInteger(e - 0.05) && (e - 0.05) % 10 === 0) expect(auditScene(sc).problems).toEqual([])
        }
      }
    }
  })

  it('in a janma cell the pāda marks stand on the outline’s inner side (INSET in), so none crosses it; elsewhere on the band’s edge (review 3: they cut it)', () => {
    const inp = input({ janma: [5] })
    const sc = render(inp, stateAt(T, cycles.hinduGeometric)).scene
    const g = orrGeomAt(inp, BODY.w, BODY.h, 0)
    const pd = marks(sc).find((m) => m.t === 'path' && m.cls === 'inst-fu orr-pd')
    if (pd?.t !== 'path') throw new Error('no pāda marks')
    expect(pd.pieces.length).toBe(81)
    const rOf = (p: readonly number[]): number => Math.hypot(p[0]! - g.cx, p[1]! - g.cy)
    let inJanma = 0
    for (const piece of pd.pieces) {
      const lon = wrap360(dialValueOf(g, piece[0]!))
      const janma = Math.floor((lon + 1e-6) / (40 / 3)) === 5
      const outer = Math.max(rOf(piece[0]!), rOf(piece[piece.length - 1]!))
      expect(outer).toBeCloseTo(janma ? g.R.s - INSET : g.R.s, 6)
      if (janma) inJanma += 1
    }
    expect(inJanma).toBe(3)
  })

  it('the legend: the Lagna’s tick stands 5 px from its word, as every key glyph does from its own (review 3: 10.75 px)', () => {
    const { scene } = render(input({ lagna: 100 }), stateAt(T, cycles.hinduGeometric))
    const word = scene.text.find((t) => t.data?.role === 'legend' && t.text === 'Lagna')!
    const tick = marks(scene).find((m) => m.t === 'line' && m.cls === 'orr-lg orr-lg-g')
    if (tick?.t !== 'line') throw new Error('no Lagna key')
    // the tick is 1.5 px wide about its x
    expect(word.box.x0 - (tick.p0[0] + 0.75)).toBeCloseTo(5, 9)
    const janma = scene.text.find((t) => t.data?.role === 'legend' && t.text === 'janma')!
    const box = marks(scene).find((m) => m.t === 'rect' && /\borr-jan\b/.test(m.cls) && /orr-lg-g/.test(m.cls))
    if (box?.t !== 'rect') throw new Error('no janma key')
    // the janma key is drawn as on the dial, its outline 1.5 px inside its cell's edge (a form apart from the instant's
    // single square: colour is never the only signal; review 2), the edge 5 px from the word
    const edge = marks(scene).find((m) => m.t === 'rect' && m.cls === 'inst-fu orr-lg-g' && Math.abs(m.x - (box.x - 1.5)) < 1e-9 && Math.abs(m.y - (box.y - 1.5)) < 1e-9)
    if (edge?.t !== 'rect') throw new Error('no janma cell edge')
    expect([edge.w - box.w, edge.h - box.h]).toEqual([3, 3])
    expect(janma.box.x0 - (edge.x + edge.w)).toBeCloseTo(5, 9)
    const instant = scene.text.find((t) => t.data?.role === 'legend' && t.text === 'instant')!
    const cur = marks(scene).filter((m) => m.t === 'rect' && m.cls === 'orr-cur orr-lg-g' && Math.abs(instant.box.x0 - (m.x + m.w) - 5) < 1e-9)
    expect(cur.length).toBe(1)
  })

  it('the sign band’s alternate signs carry orr-sg-b (the dark theme’s --seg-a; review 3: 2–5 RGB steps under --seg-b)', () => {
    const { base } = render(input(), stateAt(T, cycles.hinduGeometric))
    const band = base.static.filter((m) => m.t === 'sector' && m.r1 === orrGeomAt(input(), BODY.w, BODY.h, 0).R.b)
    expect(band.length).toBe(12)
    band.forEach((m, s) => expect(/\borr-sg-b\b/.test(m.cls)).toBe(s % 2 === 1))
  })

  it('the inspector’s lines (S15-A1, T1-01): part (i) in its long form only, every flag with its sunrises (the ended ones `past`), each cycle’s end and each near sunrise, the spoken list’s own words', () => {
    const c = cycles.discCentreRefracted
    const t = T
    const fl = flagsAt(c, t)
    const near = nearAhead(c, t, day.date)
    const lines = udayaLines(fl, near, latin)
    const spoken = spokenLines(
      {
        head: 'dial',
        line1: 'Now',
        sky: null,
        cur: currentAt(day, t),
        fl,
        near,
        standIn: { line2: null, line3: null },
        frame: 'frame',
        janma: 'janma',
        noSunrise: null,
      },
      latin,
    )
    for (const l of lines) expect(spoken).toContain(l)
    expect(lines.filter((l) => / \(tithi \d+ of 30\): | \(nakṣatra \d+ of 27\): /.test(l) || /: (kṣaya|vṛddhi), /.test(l)).length).toBe(fl.flags.length)
    expect(lines.some((l) => /, past\)$/.test(l))).toBe(fl.flags.some((f) => f.past))
    expect(lines.filter((l) => /^Sunrise .* near an end of the /.test(l)).length).toBe(near.length)
    // polar (synthetic: the tithi and yoga cycles without the classification)
    const polar: PanchangaCycle = {
      ...c,
      tithi: { ...c.tithi, classified: false },
      yoga: { ...c.yoga, classified: false },
    }
    const pl = udayaLines(flagsAt(polar, t), [], latin)
    expect(pl[0]).toBe('tithi, yoga: not classified (a day of the cycle has no sunrise)')
    expect(pl.some((l) => /\(no sunrise\)|no udaya/.test(l))).toBe(false)
  })
})

// ---------------------------------------------------------------------------------------------- the Year scope

/**
 * The Year scope (IN-orrery §13; INSTRUMENTS-PORT §6.7 S15 unit tests, Year): PA3's records from the engine at New Delhi
 * (the place is not read by PA3), under the calendar ayanāṃśas IR-PA3 §4 names; every month, flag and margin is the
 * engine's, the expected words are IR-PA3's vectors (§4.2–§4.4, its sources there).
 */
type CalA = CalcSettings['panchanga']['calendarAyanamsa']
const calendarOf = (a?: CalA): CalcSettings => mergeCalcSettings(a ? { panchanga: { calendarAyanamsa: a } } : {})
const yearMemo = new Map<string, YearRec>()
function recOf(year: number, a?: CalA): YearRec {
  const key = `${year}|${a ?? ''}`
  let r = yearMemo.get(key)
  if (!r) {
    const p = yearRec(calendarYear({ place: DELHI, settings: calendarOf(a), year }))
    if (!p.ok) throw new Error(`PA3 ${key}: the Sun series refused`)
    r = p.r
    yearMemo.set(key, r)
  }
  return r
}
/** The middle of a month: an instant inside the record. */
const midOf = (r: YearRec, i: number): number => (r.y.months[i]!.start + r.y.months[i]!.end) / 2
/** The body at 1280 × 800 (IN-orrery §1: 468 px high, so the column scrolls; the width the card's). */
const BODY_1280 = { w: 488, h: 468 }

function yearRender(
  r: YearRec,
  t: number,
  n: OrrNames = latin,
  body: { w: number; h: number } = BODY,
  o: {
    link?: number | null
    focus?: number | null
    shaka?: number | null
  } = {},
) {
  const inp = input({ sunSign: sunSignAt(r.y, t), fixed: null, n })
  const g = orrGeomAt(inp, body.w, body.h, 0)
  const yin = { rec: r, shaka: o.shaka ?? null }
  const base = yearBase(inp, yin, g, measure)
  const out = yearState(
    base,
    inp,
    yin,
    g,
    {
      t,
      lines: yearLines(r, t, false, n),
      link: o.link ?? null,
      focus: o.focus ?? null,
    },
    measure,
  )
  return { base, scene: out.scene, overflow: out.overflow, g, inp }
}
/** A month label's words as drawn (its runs in order, its lines joined by ` / `). */
function labelText(sc: Scene, i: number): string {
  const runs = sc.text.filter((t) => t.id.startsWith(`ym${i}-`))
  const lines = new Map<string, string[]>()
  for (const t of runs) {
    const j = t.id.split('-')[1]!
    lines.set(j, [...(lines.get(j) ?? []), t.text])
  }
  return [...lines.values()].map((l) => l.join(' ')).join(' / ')
}
const calloutText = (sc: Scene, i: number): string =>
  sc.text
    .filter((t) => t.id.startsWith(`yc${i}-`))
    .map((t) => t.text)
    .join(' ')
const form0 = (forms: Tok[][]): string => text(forms[0]!)
/** A readout line's forms (a line built from forms, not pending or fixed tokens). */
function formsOf(l: LineIn | null | undefined): Tok[][] {
  if (!l || !('forms' in l)) throw new Error('a line with no forms')
  return l.forms
}
function segCross(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): boolean {
  const o = (p: readonly number[], q: readonly number[], r: readonly number[]): number => Math.sign((q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!))
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}
/** Whether the segment a b meets the box: an end inside it, or the segment across one of its edges. */
function segMeetsBox(a: readonly number[], b: readonly number[], x: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const inside = (p: readonly number[]): boolean => p[0]! > x.x0 && p[0]! < x.x1 && p[1]! > x.y0 && p[1]! < x.y1
  const c = [
    [x.x0, x.y0],
    [x.x1, x.y0],
    [x.x1, x.y1],
    [x.x0, x.y1],
  ]
  return inside(a) || inside(b) || c.some((p, k) => segCross(a, b, p, c[(k + 1) % 4]!))
}
/** The civil date `d` days after an ISO date. */
const dayAfter = (date: string, d: number): string => new Date(Date.parse(`${date}T12:00:00Z`) + d * 864e5).toISOString().slice(0, 10)

describe('the Year scope (IN-orrery §13; S15 unit tests, Year)', () => {
  it('Year: the spiral r = (60 + 130·(t − start)/(end − start))·k at F1(λ☉) within 1e-9, at every vertex of every month (2026 Delhi Lahiri)', () => {
    const r = recOf(2026)
    const { base, g } = yearRender(r, midOf(r, 8))
    const runs = base.static.filter((m) => m.t === 'path' && m.cls === 'orr-yr-sp')
    expect(runs.length).toBe(r.y.months.filter((m) => !m.adhika).length)
    // each run's vertices: its two new moons and every engine sample between them
    const samples = r.y.sun.patches.flatMap((p) => Array.from({ length: p.n }, (_, j) => p.t0 + j * p.stepDays))
    const want = r.y.months.filter((m) => !m.adhika).reduce((a, m) => a + 2 + samples.filter((t) => t > m.start && t < m.end).length, 0)
    let n = 0
    for (const m of runs) {
      if (m.t !== 'path' || !m.frame || !('path' in m.frame)) throw new Error('a run names no path frame')
      expect(m.frame.name).toBe('year')
      const path = m.frame.path[0]!
      m.pieces[0]!.forEach((p, j) => {
        const t = path[j]!.v
        const f = (t - r.y.start) / (r.y.end - r.y.start)
        expect(Math.abs(Math.hypot(p[0] - g.cx, p[1] - g.cy) - (Y_R0 + Y_SPAN * f) * g.k)).toBeLessThan(1e-9)
        const lon = r.sun.at(t)!
        expect(Math.abs(wrap180((Math.atan2(p[1] - g.cy, p[0] - g.cx) * 180) / Math.PI - dialTheta({ sky: g.frame.sky, spin: 0 }, lon)))).toBeLessThan(1e-9)
        n++
      })
    }
    expect(n).toBe(want)
    expect(want).toBeGreaterThan(350)
  })

  it('Year: the adhika arc crosses no saṃkrānti spoke: its λ☉ at every vertex in one sign, and neither stroke meets a spoke (2026 Lahiri, Raman; 1963; 1982; 2029)', () => {
    const cases: [number, CalA | undefined][] = [
      [2026, undefined],
      [2026, 'RAMAN'],
      [1963, undefined],
      [1982, undefined],
      [2029, undefined],
    ]
    for (const [year, a] of cases) {
      const r = recOf(year, a)
      const { base } = yearRender(r, midOf(r, 0))
      const ad = base.static.filter((m) => m.t === 'path' && m.cls === 'orr-yr-ad')
      expect(ad.length, `${year} ${a ?? 'LAHIRI'}`).toBe(2 * r.y.months.filter((m) => m.adhika).length)
      const spokes = base.static.filter((m) => m.t === 'path' && /\borr-yr-spk\b/.test(m.cls))
      expect(spokes.length).toBe(12)
      for (const m of ad) {
        if (m.t !== 'path' || !m.frame || !('path' in m.frame)) throw new Error('an adhika stroke names no path frame')
        const lons = m.frame.path![0]!.map((x) => x.v)
        const s0 = Math.floor(lons[0]! / 30)
        expect(
          lons.every((v) => Math.floor(wrap360(v - 30 * s0) / 30) === 0),
          `${year}: the adhika run leaves its sign`,
        ).toBe(true)
        const pts = m.pieces[0]!
        for (const sp of spokes) {
          if (sp.t !== 'path') continue
          for (const piece of sp.pieces) for (let j = 1; j < pts.length; j++) expect(segCross(pts[j - 1]!, pts[j]!, piece[0]!, piece[piece.length - 1]!)).toBe(false)
        }
      }
    }
  })

  it('Year: each adhika stroke at r(t) ± AD_OFF at F1(λ☉(t)) within 1e-9, one stroke each side, at every vertex (2026 Lahiri, Raman; 1963; 1982)', () => {
    const cases: [number, CalA | undefined][] = [
      [2026, undefined],
      [2026, 'RAMAN'],
      [1963, undefined],
      [1982, undefined],
    ]
    for (const [year, a] of cases) {
      const r = recOf(year, a)
      const { base, g } = yearRender(r, midOf(r, 0))
      const ad = base.static.filter((m) => m.t === 'path' && m.cls === 'orr-yr-ad')
      const sides: number[] = []
      let n = 0
      for (const m of ad) {
        if (m.t !== 'path' || !m.frame || !('path' in m.frame)) throw new Error('an adhika stroke names no path frame')
        const dr = m.data?.dr
        expect(Math.abs(Number(dr)), `${year} ${a ?? 'LAHIRI'}`).toBe(AD_OFF)
        sides.push(Math.sign(Number(dr)))
        const path = m.frame.path[0]!
        m.pieces[0]!.forEach((p, j) => {
          const t = path[j]!.t!
          const f = (t - r.y.start) / (r.y.end - r.y.start)
          expect(Math.abs(Math.hypot(p[0] - g.cx, p[1] - g.cy) - ((Y_R0 + Y_SPAN * f) * g.k + Number(dr)))).toBeLessThan(1e-9)
          expect(Math.abs(path[j]!.v - r.sun.at(t)!)).toBeLessThan(1e-9)
          expect(Math.abs(wrap180((Math.atan2(p[1] - g.cy, p[0] - g.cx) * 180) / Math.PI - dialTheta({ sky: g.frame.sky, spin: 0 }, r.sun.at(t)!)))).toBeLessThan(1e-9)
          n++
        })
      }
      const nAd = r.y.months.filter((m) => m.adhika).length
      expect(sides.sort(), `${year} ${a ?? 'LAHIRI'}`).toEqual([...Array<number>(nAd).fill(-1), ...Array<number>(nAd).fill(1)])
      expect(n).toBeGreaterThan(50)
    }
  })

  it('Year: the spiral’s own check reads every run, elapsed and adhika vertex, every new moon and the instant back on both axes: t from the radius within 1 s of its instant, the angle F1(λ☉(t)) within 0.01° (IN-orrery §13.2; INSTRUMENTS T1-01 Tests)', () => {
    const cases: [number, CalA | undefined][] = [
      [2026, undefined],
      [2026, 'RAMAN'],
      [1963, undefined],
      [1982, undefined],
    ]
    for (const [year, a] of cases)
      for (const body of [BODY, BODY_1280]) {
        const what = `${year} ${a ?? 'LAHIRI'} ${body.h}`
        const r = recOf(year, a)
        const t = midOf(r, 4)
        const { base, scene, g } = yearRender(r, t, latin, body)
        const yg = yGeom(g, r.y)
        const pts = spiralPoints(base.static)
        // every point: the runs' and the adhika strokes' vertices, the J + 1 new moons
        const verts = base.static.reduce((k, m) => k + (m.t === 'path' && /^orr-yr-(sp|ad)$/.test(m.cls) ? m.pieces.reduce((q, l) => q + l.length, 0) : 0), 0)
        expect(pts.length, what).toBe(verts + r.y.months.length + 1)
        expect(
          pts.every((q) => q.t !== undefined),
          what,
        ).toBe(true)
        expect(spiralOff(pts, r, yg), what).toEqual([])
        // the composed scene's counts: the base's points and the instant's (its dot and its run to it)
        const dyn = spiralPoints(scene.dynamic)
        const el = scene.dynamic.find((m) => m.t === 'path' && m.cls === 'orr-yr-el')
        expect(dyn.length, what).toBe((el && el.t === 'path' ? el.pieces[0]!.length : 0) + 1)
        expect([scene.counts.spiralRead, scene.counts.spiralOff], what).toEqual([pts.length + dyn.length, 0])
        expect(instantOff(r, yg, t), what).toBe(0)
        expect(yearDrawnCheck(r.y, scene.counts).ok, what).toBe(true)
      }
  })

  it('Year T-FAIL: the spiral’s own check fails a point 1 px off its radius, a point turned 0.02° about the centre, a point that names no instant, and a drawing it read nothing of', () => {
    const r = recOf(2026)
    const { base, g } = yearRender(r, midOf(r, 4))
    const yg = yGeom(g, r.y)
    const pts = spiralPoints(base.static)
    const k = 40
    const q = pts[k]!
    const out = Math.hypot(q.p[0] - g.cx, q.p[1] - g.cy)
    const u = [(q.p[0] - g.cx) / out, (q.p[1] - g.cy) / out] as const
    const moved = pts.map((x, j) => (j === k ? { ...x, p: [x.p[0] + u[0], x.p[1] + u[1]] as const } : x))
    expect(spiralOff(moved, r, yg)).toHaveLength(1)
    const rot = (p: readonly [number, number], deg: number): [number, number] => {
      const c = Math.cos((deg * Math.PI) / 180)
      const s = Math.sin((deg * Math.PI) / 180)
      return [g.cx + (p[0] - g.cx) * c - (p[1] - g.cy) * s, g.cy + (p[0] - g.cx) * s + (p[1] - g.cy) * c]
    }
    const turned = pts.map((x, j) => (j === 2 * k ? { ...x, p: rot(x.p, 0.02) } : x))
    expect(spiralOff(turned, r, yg)).toHaveLength(1)
    expect(spiralOff([{ ...q, t: undefined }], r, yg)).toHaveLength(1)
    // within the bounds: 0.005° turned holds
    expect(spiralOff([{ ...q, p: rot(q.p, 0.005) }], r, yg)).toEqual([])
    const ok = { ...base.counts, spiralRead: pts.length, spiralOff: 0 }
    expect(yearDrawnCheck(r.y, ok).ok).toBe(true)
    const off = yearDrawnCheck(r.y, { ...ok, spiralOff: 1 })
    expect([off.ok, off.withheldText]).toEqual([false, 'drawn: 14 new moons, 12 spokes, 13 runs, 1 spiral point off the Sun at the time its radius stands for; the record has 13 months'])
    expect(yearDrawnCheck(r.y, ok, 1).ok).toBe(false)
    expect(yearDrawnCheck(r.y, { ...ok, spiralRead: 0 }).ok).toBe(false)
  })

  it('Year: a move says the month it reaches where it is not the month it left, with its status, else `still in` it; the instant alone outside the record (review 2: the Year said the instant alone)', () => {
    const r = recOf(2026)
    const i = r.y.months.findIndex((m) => m.adhika)
    const into = r.y.months[i]!.start + 1 / 24
    expect(yearMoveWords(into, r.y.months[i - 1]!, r.y.months[i]!, latin)).toBe(`${latin.dateTime(into)}: into Adhika Jyeṣṭha; adhika: no saṃkrānti`)
    expect(yearMoveWords(into, r.y.months[i]!, r.y.months[i]!, latin)).toBe(`${latin.dateTime(into)}: still in Adhika Jyeṣṭha`)
    const next = r.y.months[i + 1]!
    expect(yearMoveWords(next.start, r.y.months[i]!, next, latin)).toBe(`${latin.dateTime(next.start)}: into ${latin.masa(next.name, false)}`)
    expect(yearMoveWords(into, null, r.y.months[i]!, latin)).toBe(latin.dateTime(into))
    expect(yearMoveWords(into, r.y.months[i]!, null, latin)).toBe(latin.dateTime(into))
    // a kṣaya month reached names its status as the spoken list does
    const k = recOf(1982)
    const ks = k.y.months.findIndex((m) => m.kshayaFollows)
    expect(ks).toBeGreaterThan(0)
    expect(yearMoveWords(k.y.months[ks]!.start, k.y.months[ks - 1]!, k.y.months[ks]!, latin)).toBe(`${latin.dateTime(k.y.months[ks]!.start)}: into ${latin.masa(k.y.months[ks]!.name, false)}; ${statusWords(k.y.months[ks]!, latin)}`)
  })

  it('Year: 2026 Delhi Lahiri labels `Adhika Jyeṣṭha` with margin 4.48 h (10.7′) before the Mithuna saṃkrānti (IR-PA3 §4.2, the T1-01 acceptance)', () => {
    const r = recOf(2026)
    expect(r.y.months.length).toBe(13)
    const i = r.y.months.findIndex((m) => m.adhika)
    expect(i).toBe(2)
    const { scene } = yearRender(r, midOf(r, i))
    expect(['Adhika Jyeṣṭha', 'Adhika / Jyeṣṭha']).toContain(labelText(scene, i))
    // its callout: the decisive margin, `new moon 4.48 h` / `before Mithuna` (or a narrower form of the same words)
    expect(calloutText(scene, i).replace(/\s+/g, ' ')).toMatch(/^(new moon )?4\.48 h before Mithuna$/)
    expect(form0(yearLine3(r.y, latin))).toBe('Adhika Jyeṣṭha: new moon 4.48 h (10.7′) before Mithuna saṃkrānti')
    expect(form0(yearLine4(r.y, latin))).toBe('No kṣaya month this year')
    // the spoken list names both margins in full, the Vṛṣabha one `after`
    const sp = yearSpoken(r, midOf(r, i), false, latin, 'Sky frame')
    expect(sp).toContain(`Margin at the new moon of ${latin.dateTime(r.y.months[i]!.end)}: new moon 4.48 h (10.7′ of the Sun’s motion) before Mithuna saṃkrānti`)
    expect(sp).toContain(`Margin at the new moon of ${latin.dateTime(r.y.months[i]!.start)}: new moon 43.15 h (104.0′ of the Sun’s motion) after Vṛṣabha saṃkrānti`)
    expect(sp).toContain(`Adhika Jyeṣṭha: ${latin.dateTime(r.y.months[i]!.start)} to ${latin.dateTime(r.y.months[i]!.end)}; adhika: no saṃkrānti`)
    expect(sp[1]).toMatch(/^2026-05-31 \d\d:\d\d \S+: Adhika Jyeṣṭha; Sun Vṛṣabha \d+ degrees \d+ minutes$/)
    expect(sp[0]).toMatch(/^Amānta year from 2026-03-19 06:53 \S+ to 2027-04-07 05:21 \S+: 13 lunations, 1 adhika, 0 kṣaya$/)
    expect(sp.at(-1)).toBe('Sky frame')
    // the record's own lines, kept per record (`yearSpokenRec`), give the list a fresh call gives at any instant
    const kept = yearSpokenRec(r.y, latin)
    for (const t of [midOf(r, i), midOf(r, 0), midOf(r, 12)]) expect(yearSpoken(r, t, true, latin, 'Sky frame', kept)).toEqual(yearSpoken(r, t, true, latin, 'Sky frame'))
    expect(latin.date(r.y.months[i]!.start)).toBe('2026-05-17')
    expect(yearInspectorLines(r.y, latin)[0]).toMatch(
      /^Adhika Jyeṣṭha: 2026-05-17 01:31 .* to 2026-06-15 08:24 .*; adhika: no saṃkrānti; new moon 43\.15 h .*; new moon 4\.48 h \(10\.7′ of the Sun’s motion\) before Mithuna saṃkrānti$/,
    )
  })

  it('Year: under RAMAN, YUKTESHWAR and TRUE_PUSHYA the 2026 adhika month is Āṣāḍha (IR-PA3 §4.2, derived)', () => {
    for (const a of ['RAMAN', 'YUKTESHWAR', 'TRUE_PUSHYA'] as const) {
      const r = recOf(2026, a)
      const i = r.y.months.findIndex((m) => m.adhika)
      const { scene, overflow } = yearRender(r, midOf(r, i))
      expect(['Adhika Āṣāḍha', 'Adhika / Āṣāḍha'], a).toContain(labelText(scene, i))
      expect(form0(yearLine3(r.y, latin)), a).toMatch(/^Adhika Āṣāḍha: new moon \d+\.\d\d h \(\d+\.\d′\) (before|after) \S+ saṃkrānti$/)
      expect(overflow).toEqual([])
    }
  })

  it('Year: 1963 labels the kṣaya month by both names, `Kārttika · kṣaya (Mārgaśīrṣa omitted)`, never the next lunation; Adhika Kārttika before it (IR-PA3 §4.3)', () => {
    const r = recOf(1963)
    const ad = r.y.months.findIndex((m) => m.adhika)
    const ks = r.y.months.findIndex((m) => m.kshayaFollows)
    expect([r.y.months[ad]!.name, r.y.months[ks]!.name, ks]).toEqual([7, 7, ad + 1])
    const { scene } = yearRender(r, midOf(r, ks))
    expect(['Kārttika · kṣaya (Mārgaśīrṣa omitted)', 'Kārttika · kṣaya / (Mārgaśīrṣa omitted)', 'Kārttika · kṣaya / (Mārgaśīrṣa / omitted)']).toContain(labelText(scene, ks))
    expect(['Adhika Kārttika', 'Adhika / Kārttika']).toContain(labelText(scene, ad))
    expect(labelText(scene, ks + 1)).toBe('Pauṣa')
    expect(form0(yearLine4(r.y, latin))).toMatch(/^Kṣaya month Kārttika \(Mārgaśīrṣa omitted\): new moon \d+\.\d\d h \(\d+\.\d′\) (before|after) \S+ saṃkrānti$/)
  })

  it('Year: 1982 names its two adhika months and its kṣaya month on lines 3 and 4, each token flagged with its month (T-EQ in every form)', () => {
    const r = recOf(1982)
    expect(r.y.months.length).toBe(13)
    const l3 = yearLine3(r.y, latin)
    expect(form0(l3)).toMatch(/^Adhika Āśvina: .* · Adhika Phālguna: /)
    expect(form0(yearLine4(r.y, latin))).toMatch(/^Kṣaya month Pauṣa \(Māgha omitted\): /)
    expect(wantedYearFlags(r.y)).toEqual(r.y.months.flatMap((m, i) => [...(m.adhika ? [`adhika:${i}`] : []), ...(m.kshayaFollows ? [`kshaya:${i}`] : [])]))
    expect(wantedYearFlags(r.y).length).toBe(3)
    for (const f of l3)
      expect(
        flagsCheck(
          namedFlags(f),
          wantedYearFlags(r.y).filter((x) => x.startsWith('adhika')),
        ).ok,
      ).toBe(true)
    expect(yearFlagsCheck(r.y, latin).ok).toBe(true)
    expect(yearFlagsCheck(r.y, hiNames).ok).toBe(true)
  })

  it('Year T-EQ: PA3’s month at the day record’s sunrise is the day record’s amānta month (name, adhika, kṣaya), the day of each new moon, the day before and the day after (2026; 1963 and 1982 about their kṣaya months)', () => {
    const settings = calendarOf()
    const cases: [number, number[]][] = [
      [2026, Array.from({ length: 14 }, (_, i) => i)],
      [1963, []],
      [1982, []],
    ]
    let n = 0
    for (const [year, at] of cases) {
      const r = recOf(year)
      const ks = r.y.months.findIndex((m) => m.kshayaFollows)
      const edges = at.length ? at : [ks, ks + 1]
      for (const e of edges) {
        const jd = e < r.y.months.length ? r.y.months[e]!.start : r.y.end
        for (const d of [-1, 0, 1]) {
          const p = dayPanchanga(dayAfter(latin.date(jd), d), DELHI, settings)
          if (dayMonthAt(r.y, p) < 0) continue
          const c = dayMonthCheck(r.y, p, latin)
          expect(c.ok, `${year} ${latin.date(jd)} ${d}: ${c.withheldText}`).toBe(true)
          n++
        }
      }
    }
    expect(n).toBe(50)
  })

  it('Year T-FAIL: a day record naming another month at its sunrise fails `daymonth` and says both', () => {
    const r = recOf(2026)
    const p = dayPanchanga('2026-06-15', DELHI, calendarOf())
    expect(dayMonthCheck(r.y, p, latin).ok).toBe(true)
    const am = p.masa!.amanta
    const c = dayMonthCheck(r.y, { ...p, masa: { ...p.masa!, amanta: { ...am, adhika: !am.adhika } } }, latin)
    expect([c.ok, c.name, c.withheldText]).toEqual([false, 'daymonth', 'the amānta year’s month at the day’s sunrise is Adhika Jyeṣṭha, the day record’s Jyeṣṭha'])
  })

  it('Year line 2 between a new moon and the next sunrise: the instant’s month, then the day’s by sunrise in words, `(day: …)`, with a title; the forms without it last (Howrah 2026-06-15 10:00 IST; IN-orrery §13.4)', () => {
    const r = recOf(2026)
    const t = jdOf('2026-06-15T04:30:00Z')
    const p = dayPanchanga('2026-06-15', HOWRAH, calendarOf())
    expect(dayHolds(p, t)).toBe(true)
    const day = dayMonthAt(r.y, p)
    expect([day, monthAt(r.y, t)]).toEqual([2, 3])
    expect([p.masa!.amanta.name, p.masa!.amanta.adhika]).toEqual([2, true])
    const rec = yearRecLines(r.y, latin)
    const ls = yearLines(r, t, false, latin, rec, day)
    // lines 1, 3 and 4 are the record's, kept: a step builds line 2 alone (review 1: all were built each step)
    expect(ls[0]).toBe(rec.l1)
    expect(ls[2]).toBe(rec.l3)
    expect(ls[3]).toBe(rec.l4)
    const l2 = formsOf(ls[1])
    // (the Sun 7′ short of Mithuna: its saṃkrānti 4.48 h after the 08:24 new moon, about 2.9 h after 10:00)
    const at = latin.dateTime(t)
    expect(at).toMatch(/^2026-06-15 10:00 /)
    expect(l2.map(text)).toEqual([
      `${at} · instant · Jyeṣṭha (day: Adhika Jyeṣṭha) · Sun Vṛṣabha 29°53′`,
      `${at} · Jyeṣṭha (day: Adhika Jyeṣṭha) · Sun Vṛṣabha 29°53′`,
      `${at} · instant · Jyeṣṭha · Sun Vṛṣabha 29°53′`,
      `${at} · Jyeṣṭha · Sun Vṛṣabha 29°53′`,
    ])
    const titled = l2[0]!.filter((k) => k.title)
    expect(titled.map((k) => k.t)).toEqual(['Jyeṣṭha', 'Adhika Jyeṣṭha)'])
    expect(titled[0]!.title).toMatch(/^The instant’s month is Jyeṣṭha, from its new moon at 2026-06-15 08:24 \S+; the day’s month by sunrise is Adhika Jyeṣṭha, the calendar lines’ month$/)
    expect(titled[1]!.title).toBe(titled[0]!.title)
    // the same day before the new moon, and any instant whose month is the day's: no clause
    expect(
      formsOf(yearLines(r, jdOf('2026-06-15T01:00:00Z'), false, latin, undefined, day)[1])
        .map(text)
        .some((f) => f.includes('(day:')),
    ).toBe(false)
    // the spoken list says it too
    expect(yearSpoken(r, t, false, latin, 'Sky frame', yearSpokenRec(r.y, latin), day)[1]).toMatch(
      /^2026-06-15 10:00 \S+: Jyeṣṭha; the instant’s month is Jyeṣṭha, .*; the day’s month by sunrise is Adhika Jyeṣṭha, the calendar lines’ month; Sun Vṛṣabha /,
    )
  })

  it('Year line 1, the legend and the centre: `to`, never U+2192; the Sanskrit words tagged sa-Latn, the English ones not (review 1: `Amānta year`, `saṃkrānti spoke`, `adhika lunation`, `amānta year` each one sa-Latn run)', () => {
    const r = recOf(2026)
    const { scene } = yearRender(r, midOf(r, 2), latin, BODY, { shaka: 1948 })
    const l1 = formsOf(yearLines(r, midOf(r, 2), false, latin)[0])
    expect(text(l1[0]!)).toBe('Amānta year 2026-03-19 to 2027-04-07 · 13 lunations')
    expect(l1.every((f) => f.every((k) => !k.t.includes('\u2192')))).toBe(true)
    expect(l1[0]!.slice(0, 2).map((k) => [k.t, k.lang ?? null])).toEqual([
      ['Amānta', 'sa-Latn'],
      ['year', null],
    ])
    expect(scene.text.some((x) => x.text.includes('\u2192'))).toBe(false)
    const lg = (w: string) => scene.text.find((x) => x.data?.role === 'legend' && x.text === w)
    expect([lg('saṃkrānti')?.lang, lg('spoke')?.lang, lg('adhika')?.lang, lg('lunation')?.lang]).toEqual(['sa-Latn', undefined, 'sa-Latn', undefined])
    const am = scene.text.find((x) => x.id === 'yr-am')
    const yr = scene.text.find((x) => x.id === 'yr-am-y')
    expect([am?.text, am?.lang, yr?.text, yr?.lang]).toEqual(['amānta', 'sa-Latn', 'year', undefined])
  })

  it('Year R-R: nothing painted before PA3 moves when it lands: the sign band and the legend’s first row keep their texts at their anchors, and the legend its keys; the adhika key takes the legend’s second place, and the Sun’s sign alone turns 600 (IN-orrery §13.1’s named exception; review 2: the adhika item, inserted in the one row, moved every later item 60 px)', () => {
    const r = recOf(2026)
    const t = midOf(r, 2)
    expect(r.y.months.some((m) => m.adhika)).toBe(true)
    const at = (x: SceneText): string => JSON.stringify([x.text, x.x, x.y, x.anchor, x.size, x.lang ?? null])
    const keys = (sc: Scene): string[] => sc.static.filter((m) => m.cls.includes('orr-lg-g')).map((m) => JSON.stringify(m))
    for (const body of [BODY, BODY_1280]) {
      const pend = input({ sunSign: null, fixed: null, n: latin })
      const land = input({ sunSign: sunSignAt(r.y, t), fixed: null, n: latin })
      const gL = orrGeomAt(land, body.w, body.h, 0)
      const a = yearBase(pend, { rec: null, shaka: null }, orrGeomAt(pend, body.w, body.h, 0), measure)
      const b = yearBase(land, { rec: r, shaka: null }, gL, measure)
      // (a body too short for the legend has none: orrGeomAt's pick ladder)
      const legend = a.text.filter((x) => x.data?.role === 'legend')
      expect(legend.map((x) => x.text), `${body.h}`).toEqual(gL.legend[0] === undefined ? [] : ['new moon', 'saṃkrānti', 'spoke', 'instant'])
      expect(a.text.length, `${body.h}`).toBeGreaterThanOrEqual(12 + legend.length)
      const moved = a.text.filter((x) => {
        const y = b.text.find((q) => q.id === x.id)
        return !y || at(y) !== at(x)
      })
      expect(
        moved.map((x) => x.id),
        `${body.h}`,
      ).toEqual([])
      const heavier = a.text.flatMap((x) => {
        const y = b.text.find((q) => q.id === x.id)!
        return y.weight === x.weight ? [] : [`${y.text}:${x.weight}→${y.weight}`]
      })
      const sun = sunSignAt(r.y, t)
      expect(heavier, `${body.h}`).toEqual([expect.stringMatching(new RegExp(`^(${latin.sign(sun)}|${latin.signAbbr(sun)}):500→600$`))])
      const kb = keys(b)
      expect(
        keys(a).filter((k) => !kb.includes(k)),
        `${body.h}`,
      ).toEqual([])
      // the adhika key on the second place, below the first row, where the geometry has one
      const ad = b.text.filter((x) => x.data?.role === 'legend' && (x.text === 'adhika' || x.text === 'lunation'))
      if (gL.legend[1] === undefined) expect(ad, `${body.h}`).toEqual([])
      else {
        expect(ad.length, `${body.h}`).toBe(2)
        expect(Math.min(...ad.map((x) => x.y)), `${body.h}`).toBeGreaterThan(Math.max(...legend.map((x) => x.y)))
      }
    }
  })

  it('Year line 2 in the kṣaya month names it as line 4 and the label do, `Kārttika kṣaya (Mārgaśīrṣa omitted)`, shorter `Kārttika kṣaya`, each of its tokens titled with the status; the spoken line says it (1963, 1982; review 2: a bare `kṣaya`, and the spoken line and the dial’s name said nothing of it)', () => {
    const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    for (const [year, kept, dropped] of [
      [1963, 'Kārttika', 'Mārgaśīrṣa'],
      [1982, 'Pauṣa', 'Māgha'],
    ] as const) {
      const r = recOf(year)
      const ks = r.y.months.findIndex((m) => m.kshayaFollows)
      const t = midOf(r, ks)
      const at = esc(latin.dateTime(t))
      const l2 = yearLine2(r, t, false, latin)
      expect(l2.map(text), `${year}`).toEqual([
        expect.stringMatching(new RegExp(`^${at} · instant · ${kept} kṣaya \\(${dropped} omitted\\) · Sun \\S+ \\d+°\\d\\d′$`)),
        expect.stringMatching(new RegExp(`^${at} · ${kept} kṣaya \\(${dropped} omitted\\) · Sun \\S+ \\d+°\\d\\d′$`)),
        expect.stringMatching(new RegExp(`^${at} · ${kept} kṣaya · Sun \\S+ \\d+°\\d\\d′$`)),
      ])
      const title = `${kept}, the kṣaya month (two saṃkrāntis, ${dropped} omitted)`
      expect(
        l2[0]!.filter((k) => k.title).map((k) => [k.t, k.title]),
        `${year}`,
      ).toEqual([
        [kept, title],
        ['kṣaya', title],
        [`(${dropped}`, title],
        ['omitted)', title],
      ])
      expect(
        l2[2]!.filter((k) => k.title).map((k) => k.t),
        `${year}`,
      ).toEqual([kept, 'kṣaya'])
      expect(form0(yearLine4(r.y, latin)), `${year}`).toMatch(new RegExp(`^Kṣaya month ${kept} \\(${dropped} omitted\\): `))
      expect(yearSpoken(r, t, false, latin, 'Sky frame')[1], `${year}`).toMatch(new RegExp(`^${at}: ${kept}, ${esc(title.slice(kept.length + 2))}; Sun `))
    }
  })

  it('Year and the calendar lines name one kṣaya month: the day record’s amānta month in a kṣaya lunation is the Year’s kṣaya month, the lunation and the omitted name line 4 gives (1963-12-01, 1983-01-29; the calendar lines’ tag words are held, IN-orrery §13.5)', () => {
    for (const [year, date, kept, dropped] of [
      [1963, '1963-12-01', 'Kārttika', 'Mārgaśīrṣa'],
      [1982, '1983-01-29', 'Pauṣa', 'Māgha'],
    ] as const) {
      const r = recOf(year)
      const p = dayPanchanga(date, DELHI, calendarOf())
      const ks = r.y.months.findIndex((x) => x.kshayaFollows)
      expect(dayMonthAt(r.y, p), date).toBe(ks)
      expect([p.masa!.amanta.name, p.masa!.amanta.kshayaFollows], date).toEqual([r.y.months[ks]!.name, true])
      expect(latin.masa(p.masa!.amanta.name, false)).toBe(kept)
      expect(form0(yearLine4(r.y, latin)), date).toMatch(new RegExp(`^Kṣaya month ${kept} \\(${dropped} omitted\\): `))
    }
  })

  it('Year labels and callouts write their terms in the label script (`पौष · क्षय (माघ omitted)`, `संक्रान्ति`), and the widest callout is INSTRUMENTS T1-01’s `new moon 4.48 h before` / `Mithuna saṃkrānti` (review 2: a Latin `kṣaya` beside Devanagari names; no callout form said `saṃkrānti`)', () => {
    const r = recOf(1982)
    const ks = r.y.months[r.y.months.findIndex((m) => m.kshayaFollows)]!
    const lines = (f: ReturnType<typeof labelForms>[number]): string[] => f.map((l) => l.map((x) => x.t).join(' '))
    expect(lines(labelForms(ks, latin)[0]!)).toEqual(['Pauṣa · kṣaya (Māgha omitted)'])
    const hi = labelForms(ks, hiNames)[0]![0]!
    expect(hi.map((x) => x.t).join(' ')).toBe(`${hiNames.masa(ks.name, false)} · क्षय (${hiNames.masa((ks.name + 1) % 12, false)} omitted)`)
    // every Devanagari run tagged sa-Deva, no Latin Sanskrit term among them
    expect(hi.filter((x) => /[ऀ-ॿ]/.test(x.t)).every((x) => x.lang === 'sa-Deva')).toBe(true)
    expect(hi.some((x) => x.t === 'kṣaya')).toBe(false)
    const r26 = recOf(2026)
    const ad = r26.y.months.find((m) => m.adhika)!
    const g = decisiveMargin(r26.y, ad)!
    expect(lines(calloutForms(g, latin)[0]!)).toEqual(['new moon 4.48 h before', 'Mithuna saṃkrānti'])
    const hiC = calloutForms(g, hiNames)[0]!
    expect(hiC[1]!.map((x) => [x.t, x.lang ?? null])).toEqual([
      [hiNames.sign(g.sign), 'sa-Deva'],
      ['संक्रान्ति', 'sa-Deva'],
    ])
  })

  it('Year names a time on the place’s clock from the first paint, with no day record: `IST` by the place’s country, London `BST` and `GMT`, and an offset where no abbreviation is known, never the zone’s id (review 2: `Asia/Kolkata` until the day record landed)', () => {
    const kol: ZoneSpec = { kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' }
    const lon: ZoneSpec = { kind: 'iana', zone: 'Europe/London', label: 'Europe/London' }
    const n = (z: ZoneSpec, cc: string | undefined): OrrNames => orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', z, cc === undefined ? null : { countryCode: cc })
    expect(n(kol, 'IN').dateTime(jdOf('2026-12-12T12:09:00Z'))).toBe('2026-12-12 17:39 IST')
    expect(n(lon, 'GB').dateTime(jdOf('2026-06-20T12:00:00Z'))).toBe('2026-06-20 13:00 BST')
    expect(n(lon, 'GB').dateTime(jdOf('2026-12-20T12:00:00Z'))).toBe('2026-12-20 12:00 GMT')
    for (const z of [kol, lon]) expect(n(z, undefined).dateTime(jdOf('2026-12-12T12:09:00Z'))).not.toMatch(/Asia|Kolkata|Europe|London/)
    // a fixed clock (a birthplace mean time) is named by its offset, as the calendar lines name it
    const lmt: ZoneSpec = { kind: 'fixed', offsetMinutes: 353.25, label: 'LMT UTC+05:53:15' }
    expect(n(lmt, 'IN').dateTime(jdOf('1880-06-01T06:00:00Z'))).toBe('1880-06-01 11:53 UTC+05:53:15')
  })

  it('Year table dates: a month-day each, the first date of the next civil year with its year, each new moon and saṃkrānti once in reading order (review 2: `12-09` then `01-08`, the change of year unmarked)', () => {
    const r = recOf(2026)
    const md = tableDates(r.y, latin)
    expect(md.size).toBe(r.y.months.length + 12)
    const jds = [...md.keys()]
    expect(jds).toEqual([...jds].sort((a, b) => a - b))
    const full = [...md.entries()].filter(([, d]) => d.length > 5)
    expect(full.length).toBe(1)
    const [jd, d] = full[0]!
    expect(d).toBe(latin.date(jd))
    expect(d.slice(0, 4)).toBe('2027')
    // the first 2027 date in reading order, every other a month-day
    expect(jds.find((x) => latin.date(x).startsWith('2027'))).toBe(jd)
    expect([...md.values()].filter((x) => x !== d).every((x) => /^\d\d-\d\d$/.test(x))).toBe(true)
  })

  it('Year: the ↑ / ↓ focus is two edges WASH_HALF (3.5 px) either side of its month’s run and nothing on it; the REVEAL wash lies on the run: the two told apart by form, not tint alone (review 2: two 7 px strokes one tint apart)', () => {
    const r = recOf(2026)
    const { scene, g } = yearRender(r, midOf(r, 5), latin, BODY, { focus: 4, link: 7 })
    const yg = yGeom(g, r.y)
    const near = (p: readonly number[], l: readonly { p: readonly number[] }[]): number =>
      Math.min(
        ...l.slice(1).map((q, k) => {
          const a = l[k]!.p
          const b = q.p
          const dx = b[0]! - a[0]!
          const dy = b[1]! - a[1]!
          const u = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / (dx * dx + dy * dy || 1)))
          return Math.hypot(p[0]! - a[0]! - u * dx, p[1]! - a[1]! - u * dy)
        }),
      )
    const pts = (cls: string): (readonly number[])[] => scene.dynamic.flatMap((m) => (m.cls === cls && m.t === 'path' ? m.pieces.flat() : []))
    const runAt = (i: number, dr: number) => runOf(r, yg, r.y.months[i]!.start, r.y.months[i]!.end, dr)!
    const sel = pts('orr-yr-sel')
    expect(sel.length).toBeGreaterThan(10)
    const inner = sel.filter((p) => near(p, runAt(4, -3.5)) < 1e-6)
    const outer = sel.filter((p) => near(p, runAt(4, 3.5)) < 1e-6)
    expect([inner.length > 4, outer.length > 4, inner.length + outer.length]).toEqual([true, true, sel.length])
    expect(Math.min(...sel.map((p) => near(p, runAt(4, 0))))).toBeGreaterThan(3.4)
    const rv = pts('orr-yr-rv')
    expect(rv.length).toBeGreaterThan(4)
    expect(Math.max(...rv.map((p) => near(p, runAt(7, 0))))).toBeLessThan(1e-6)
  })

  it('Year T-FAIL: a record with a flipped adhika flag, a readout naming an adhika the engine does not flag, and a drawing short of a spoke each fail closed', () => {
    const r = recOf(2026)
    expect(yearRecordChecks(r).every((c) => c.ok)).toBe(true)
    // the adhika flag moved to the month after: that month holds a saṃkrānti, the adhika one none
    const moved: CalendarYear = {
      ...r.y,
      months: r.y.months.map((m, i) => ({ ...m, adhika: i === 3 })),
    }
    const c = firstFailure(yearRecordChecks({ ...r, y: moved }))
    expect(c?.ok).toBe(false)
    expect(c?.withheldText).toMatch(/^month 3 holds 0 saṃkrāntis but is flagged neither$/)
    // line 3 drawn from the tampered record, held to the engine's own flags
    const told = yearLine3(moved, latin)
    expect(flagsCheck(namedFlags(told[0]!), wantedYearFlags(r.y)).ok).toBe(false)
    // the drawing's counts: 11 spokes
    const { base } = yearRender(r, midOf(r, 0))
    expect(yearDrawnCheck(r.y, base.counts).ok).toBe(true)
    expect(yearDrawnCheck(r.y, { ...base.counts, spokes: 11 }).ok).toBe(false)
  })

  it('Year checks: each has its own name beside PA2’s `flags` check (the rule line keys its checks by name; S15 r1: two named `flags` left stale chips in the line, `Rule` cut to 0 px)', () => {
    const r = recOf(2026)
    const { base } = yearRender(r, midOf(r, 0))
    const names = [...yearRecordChecks(r), yearDrawnCheck(r.y, base.counts), yearFlagsCheck(r.y, latin), pass('flags', 'readout = engine flags')].map((c) => c.name)
    expect(new Set(names).size).toBe(names.length)
    expect(yearFlagsCheck(r.y, latin).label).toBe('readout = engine months')
  })

  it('Year placement: every month labelled and every decisive margin called out (0 left, in Latin and Devanagari; 1982 Latin at 1280 is IN-orrery §13.3’s known limit, its kṣaya label), no text overlapping or crossing a stroke, at 1440 and 1280 (T-ANG / T-TIME through the audit; review 1: 2018 lost Vaiśākha)', () => {
    const cases: [number, CalA | undefined][] = [
      [2026, undefined],
      [2026, 'RAMAN'],
      [2026, 'YUKTESHWAR'],
      [2026, 'TRUE_PUSHYA'],
      [2018, undefined],
      [1963, undefined],
      [1982, undefined],
      [2029, undefined],
    ]
    for (const [year, a] of cases)
      for (const body of [BODY, BODY_1280])
        for (const n of [latin, hiNames]) {
          const r = recOf(year, a)
          const what = `${year} ${a ?? 'LAHIRI'} ${body.h} ${n === latin ? 'Latin' : 'Devanagari'}`
          const { scene, overflow } = yearRender(r, midOf(r, 1), n, body, {
            shaka: 1948,
          })
          expect(overflow, what).toEqual([])
          // the known limit (IN-orrery §13.3): 1982 in Latin at 1280 leaves out its kṣaya label, Pauṣa, and only it
          const limit = year === 1982 && !a && n === latin && body === BODY_1280
          expect(scene.counts.yearLabelsLeft, what).toBe(limit ? 1 : 0)
          if (limit)
            expect(
              scene.text.some((x) => x.id.startsWith(`ym${r.y.months.findIndex((m) => m.kshayaFollows)}-`)),
              what,
            ).toBe(false)
          // every adhika and kṣaya month's decisive margin is called out wherever the year is drawn
          expect(scene.counts.calloutsLeft, what).toBe(0)
          expect([scene.counts.yearNewMoons, scene.counts.spokes, scene.counts.yearRuns], what).toEqual([r.y.months.length + 1, 12, r.y.months.length])
          const au = auditScene(scene)
          expect(au.problems, what).toEqual([])
          expect(auditPasses(au)).toBe(true)
          // the frames read back: the runs and the instant on the radial time frame, the dots and spokes on the dial
          const nAd = r.y.months.filter((m) => m.adhika).length
          // the runs, the elapsed run and the instant on `year`; the new moons, the spokes and the adhika strokes on `dial`
          expect(au.frames?.year?.marks ?? 0, what).toBe(r.y.months.length - nAd + 2)
          expect(au.frames?.dial?.marks ?? 0, what).toBeGreaterThanOrEqual(r.y.months.length + 1 + 12 + 2 * nAd)
        }
  })

  it('Year placement sweep (Lahiri, 1900–2100): every adhika and kṣaya year at both heights in both scripts places every label and callout but IN-orrery §13.3’s known limit, which line 5 names in words in every form (C21), and stands an adhika or kṣaya label, or a margin callout, across a spoke (a callout: across one other than the saṃkrānti it names) only in its known cases (review 1: 20 of 300 renders left a label out; review 2: 2018’s callout `12.24 h after` / `Vṛṣabha` stood on the Mīna–Meṣa spoke, and 49 of 150 renders put a callout across another spoke; review 3: the sweep ran every year at 1280 in Latin only)', () => {
    const LEFT = new Set(['1982 468 Latin'])
    const ACROSS = new Set([
      ...[1915, 1934, 1953, 1972, 1991, 2010, 2056, 2075, 2094].map((y) => `${y} 468 Latin Adhika Vaiśākha`),
      ...['607 Latin', '468 Latin', '607 Devanagari', '468 Devanagari'].map((b) => `1963 ${b} Kārttika`),
    ])
    const CO_ACROSS = new Set([
      ...[1934, 1953, 1972, 1991, 2010, 2094].map((y) => `${y} 468 Latin Adhika Vaiśākha callout`),
      ...[1934, 1972, 1991, 2010, 2094].map((y) => `${y} 468 Devanagari Adhika Vaiśākha callout`),
      ...['468 Latin', '468 Devanagari', '607 Devanagari'].map((b) => `1963 ${b} Kārttika callout`),
      ...['607 Latin', '607 Devanagari', '468 Devanagari'].flatMap((b) => [`1982 ${b} Pauṣa callout`, `1982 ${b} Adhika Phālguna callout`]),
    ])
    const left: string[] = []
    const across: string[] = []
    const coAcross: string[] = []
    let placed = 0
    for (let year = 1900; year <= 2100; year++) {
      const y = calendarYear({ place: DELHI, settings: calendarOf(), year })
      if (!y.months.some((m) => m.adhika || m.kshayaFollows)) continue
      const p = yearRec(y)
      if (!p.ok) throw new Error(`PA3 ${year}: the Sun series refused`)
      for (const body of [BODY, BODY_1280])
        for (const n of [latin, hiNames]) {
          const what = `${year} ${body.h} ${n === latin ? 'Latin' : 'Devanagari'}`
          const g = orrGeomAt(input({ sunSign: sunSignAt(y, midOf(p.r, 1)), fixed: null, n }), body.w, body.h, 0)
          const P = yearPlacement(p.r, yGeom(g, y), n, measure)
          placed++
          // C21: a text left out is named on line 5, in every form, as exactly the texts left out; none, no line
          const note = yearLeftLine(y, P, n)
          const want = [...P.labelsLeft.map((i) => `label:${i}`), ...P.calloutsLeft.map((i) => `callout:${i}`)]
          if (want.length) {
            left.push(what)
            for (const f of formsOf(note)) expect(f.flatMap((k) => (typeof k.data?.left === 'string' ? [k.data.left] : [])), what).toEqual(want)
          } else expect(note, what).toBeNull()
          y.months.forEach((m, i) => {
            const b = P.labels[i]?.box
            if ((m.adhika || m.kshayaFollows) && b && P.spokes.some(([a, e]) => segMeetsBox(a, e, b))) across.push(`${what} ${monthText(m, latin)}`)
          })
          for (const c of P.callouts) if (P.spokes.some(([a, e], s) => s !== c.g.sign && segMeetsBox(a, e, c.at.box))) coAcross.push(`${what} ${monthText(y.months[c.month]!, latin)} callout`)
        }
    }
    expect(placed).toBe(300)
    expect(left).toEqual([...LEFT])
    expect(across.filter((x) => !ACROSS.has(x))).toEqual([])
    expect(coAcross.filter((x) => !CO_ACROSS.has(x))).toEqual([])
  })

  it('C21: a month label the placement leaves out is named in words on line 5, each token titled with the full words, and in the spoken list and Copy as text (1982 Latin at 1280: Pauṣa; under TRUE_PUSHYA 1936 at both heights: Mārgaśīrṣa, 1955 at 1280: Pauṣa); none left out, no note (review 3: only counted)', () => {
    for (const [year, a, body, kept, dropped] of [
      [1982, undefined, BODY_1280, 'Pauṣa', 'Māgha'],
      [1936, 'TRUE_PUSHYA', BODY, 'Mārgaśīrṣa', 'Pauṣa'],
      [1936, 'TRUE_PUSHYA', BODY_1280, 'Mārgaśīrṣa', 'Pauṣa'],
      [1955, 'TRUE_PUSHYA', BODY_1280, 'Pauṣa', 'Māgha'],
    ] as const) {
      const r = recOf(year, a)
      const what = `${year} ${a ?? 'LAHIRI'} ${body.h}`
      const ks = r.y.months.findIndex((m) => m.kshayaFollows)
      const g = orrGeomAt(input({ sunSign: sunSignAt(r.y, midOf(r, 1)), fixed: null }), body.w, body.h, 0)
      const P = yearPlacement(r, yGeom(g, r.y), latin, measure)
      expect([P.labelsLeft, P.calloutsLeft], what).toEqual([[ks], []])
      const words = `Not drawn on the spiral, no place clear of the other texts and strokes: the label of ${kept}, the kṣaya month (two saṃkrāntis, ${dropped} omitted). The month table names every month`
      expect(yearLeftSpoken(r.y, P, latin), what).toBe(words)
      const note = yearLeftLine(r.y, P, latin)
      const forms = formsOf(note)
      expect(forms.map(text), what).toEqual([
        `Not drawn, no clear place on the spiral: the label of ${kept} kṣaya (${dropped} omitted)`,
        `Not drawn: the label of ${kept} kṣaya (${dropped} omitted)`,
        `Not drawn: ${kept} kṣaya label`,
        `Not drawn: ${kept} kṣaya`,
      ])
      for (const f of forms) expect(f.every((k) => k.title === words), what).toBe(true)
      // line 5 carries it, and the spoken list (Copy as text) says it after the instant's line
      const t = midOf(r, ks)
      expect(yearLines(r, t, false, latin, undefined, -1, note)[4], what).toBe(note)
      expect(yearSpoken(r, t, false, latin, 'Sky frame', undefined, -1, words)[2], what).toBe(words)
    }
    const r = recOf(2026)
    const P = yearPlacement(r, yGeom(orrGeomAt(input({ sunSign: sunSignAt(r.y, midOf(r, 1)), fixed: null }), BODY.w, BODY.h, 0), r.y), latin, measure)
    expect([yearLeftLine(r.y, P, latin), yearLeftSpoken(r.y, P, latin)]).toEqual([null, null])
    expect(yearLines(r, midOf(r, 1), false, latin)[4]).toBeNull()
  })

  it('Year placement: a callout’s leader stands STROKE_CLEAR from every other text’s box in Latin and 1 px more in Devanagari, whose ink runs past the box (2018, 2026, 1963 and 1982 at both heights; review 3: 2018’s `वैशाख` stood 1 px from a leader by its ink)', () => {
    const dPtSeg = (p: readonly number[], a: readonly number[], b: readonly number[]): number => {
      const dx = b[0]! - a[0]!
      const dy = b[1]! - a[1]!
      const u = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(p[0]! - a[0]! - u * dx, p[1]! - a[1]! - u * dy)
    }
    // the least distance from the segment a b to the box (0 where it meets it)
    const dBox = (x: { x0: number; y0: number; x1: number; y1: number }, a: readonly number[], b: readonly number[]): number =>
      segMeetsBox(a, b, x)
        ? 0
        : Math.min(
            ...[
              [x.x0, x.y0],
              [x.x1, x.y0],
              [x.x1, x.y1],
              [x.x0, x.y1],
            ].map((c) => dPtSeg(c, a, b)),
            ...[a, b].map((p) => Math.hypot(Math.max(x.x0 - p[0]!, 0, p[0]! - x.x1), Math.max(x.y0 - p[1]!, 0, p[1]! - x.y1))),
          )
    let leaders = 0
    for (const year of [2018, 2026, 1963, 1982])
      for (const body of [BODY, BODY_1280])
        for (const [n, clear] of [
          [latin, STROKE_CLEAR],
          [hiNames, STROKE_CLEAR + 1],
        ] as const) {
          const r = recOf(year)
          const P = yearPlacement(r, yGeom(orrGeomAt(input({ sunSign: sunSignAt(r.y, midOf(r, 1)), fixed: null, n }), body.w, body.h, 0), r.y), n, measure)
          const boxes = [...P.labels.flatMap((l) => (l ? [l.box] : [])), ...P.callouts.map((c) => c.at.box)]
          for (const c of P.callouts) {
            leaders++
            const near = Math.min(...boxes.filter((b) => b !== c.at.box).map((b) => dBox(b, c.leader[0], c.leader[1])))
            expect(near, `${year} ${body.h} ${n === latin ? 'Latin' : 'Devanagari'} month ${c.month}`).toBeGreaterThanOrEqual(clear)
          }
        }
    expect(leaders).toBeGreaterThanOrEqual(24)
  })

  it('Year line 2 from the new moon after the kṣaya lunation to the next sunrise: the day’s month is the kṣaya month, named with its term, `Pauṣa (day: Kārttika kṣaya)`, the term titled with its status; the spoken line says it (Delhi 1963-12-16 08:30 IST; review 3: `(day: Kārttika)`)', () => {
    const r = recOf(1963)
    const ks = r.y.months.findIndex((m) => m.kshayaFollows)
    const t = jdOf('1963-12-16T03:00:00Z')
    const p = dayPanchanga('1963-12-16', DELHI, calendarOf())
    expect(dayHolds(p, t)).toBe(true)
    const day = dayMonthAt(r.y, p)
    expect([day, monthAt(r.y, t)]).toEqual([ks, ks + 1])
    const l2 = yearLine2(r, t, false, latin, day)
    const status = 'Kārttika, the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)'
    expect(text(l2[0]!)).toMatch(/^1963-12-16 08:30 \S+ · instant · Pauṣa \(day: Kārttika kṣaya\) · Sun /)
    expect(l2[0]!.find((k) => k.t === 'kṣaya)')?.title).toBe(status)
    expect(l2[0]!.find((k) => k.t === 'Kārttika')?.title).toMatch(/; the day’s month by sunrise is Kārttika, the kṣaya month \(two saṃkrāntis, Mārgaśīrṣa omitted\), the calendar lines’ month$/)
    expect(yearSpoken(r, t, false, latin, 'Sky frame', yearSpokenRec(r.y, latin), day)[1]).toContain(`the day’s month by sunrise is ${status}, the calendar lines’ month`)
  })

  it('Year placement: no adhika label stands across a saṃkrānti spoke (2026 Lahiri and Raman, 1963, 1982, 2029; both heights, both scripts; review 1: Adhika Jyeṣṭha across the 30° spoke)', () => {
    const cases: [number, CalA | undefined][] = [
      [2026, undefined],
      [2026, 'RAMAN'],
      [1963, undefined],
      [1982, undefined],
      [2029, undefined],
    ]
    let n = 0
    for (const [year, a] of cases)
      for (const body of [BODY, BODY_1280])
        for (const names of [latin, hiNames]) {
          const r = recOf(year, a)
          const g = orrGeomAt(
            input({
              sunSign: sunSignAt(r.y, midOf(r, 1)),
              fixed: null,
              n: names,
            }),
            body.w,
            body.h,
            0,
          )
          const P = yearPlacement(r, yGeom(g, r.y), names, measure)
          r.y.months.forEach((m, i) => {
            if (!m.adhika) return
            const b = P.labels[i]?.box
            expect(b, `${year} ${a ?? 'LAHIRI'} ${body.h}: month ${i} labelled`).toBeDefined()
            expect(P.spokes.filter(([p, e]) => segMeetsBox(p, e, b!)).length, `${year} ${a ?? 'LAHIRI'} ${body.h} month ${i}`).toBe(0)
            n++
          })
        }
    expect(n).toBe(24)
  })

  it('Year placement: no two texts stand side by side on one baseline (line middles within half a 14 px pitch) nearer than 2 em (20 px): 2026 Devanagari, the render where a label stood 16 px beside a callout line (review 1), and 2018 and 1982', () => {
    for (const [year, n] of [
      [2026, hiNames],
      [2026, latin],
      [2018, hiNames],
      [1982, hiNames],
    ] as const)
      for (const body of [BODY, BODY_1280]) {
        const r = recOf(year)
        const { scene } = yearRender(r, midOf(r, 1), n, body, { shaka: 1948 })
        // each text's lines: a label's or callout's runs, by its owner and line
        const lines = new Map<string, { owner: string; x0: number; x1: number; y0: number; y1: number }>()
        for (const x of scene.text) {
          const m = /^(y[mc]\d+)-(\d+)-/.exec(x.id)
          if (!m) continue
          const k = `${m[1]}-${m[2]}`
          const o = lines.get(k)
          lines.set(
            k,
            o
              ? {
                  owner: m[1]!,
                  x0: Math.min(o.x0, x.box.x0),
                  x1: Math.max(o.x1, x.box.x1),
                  y0: Math.min(o.y0, x.box.y0),
                  y1: Math.max(o.y1, x.box.y1),
                }
              : { owner: m[1]!, ...x.box },
          )
        }
        const all = [...lines.values()]
        expect(all.length).toBeGreaterThan(r.y.months.length)
        const beside: string[] = []
        for (const [j, a] of all.entries())
          for (const b of all.slice(j + 1)) {
            if (a.owner === b.owner) continue
            const gap = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)
            if (gap < 20 && Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2) < 7) beside.push(`${a.owner} and ${b.owner} ${gap.toFixed(1)} px apart`)
          }
        expect(beside, `${year} ${n === latin ? 'Latin' : 'Devanagari'} ${body.h}`).toEqual([])
      }
  })

  it('Year: the instant on its month (the accent dot at r(t), its run from the new moon to it), the wash of a linked month, the month under a point', () => {
    const r = recOf(2026)
    const t = midOf(r, 5)
    const { base, scene, g } = yearRender(r, t, latin, BODY, {
      link: 7,
      focus: 4,
    })
    const dot = scene.dynamic.find((m) => m.t === 'circle' && m.cls === 'orr-yr-vi')
    if (!dot || dot.t !== 'circle') throw new Error('no instant dot')
    const f = (t - r.y.start) / (r.y.end - r.y.start)
    expect(Math.abs(Math.hypot(dot.cx - g.cx, dot.cy - g.cy) - (Y_R0 + Y_SPAN * f) * g.k)).toBeLessThan(1e-9)
    const el = scene.dynamic.find((m) => m.t === 'path' && m.cls === 'orr-yr-el')
    if (!el || el.t !== 'path' || !el.frame || !('path' in el.frame)) throw new Error('no elapsed run')
    const ts = el.frame.path![0]!.map((x) => x.v)
    expect([ts[0], ts[ts.length - 1]]).toEqual([r.y.months[5]!.start, t])
    expect(scene.dynamic.filter((m) => m.cls === 'orr-yr-rv').map((m) => m.data?.sel)).toEqual([7])
    expect(scene.dynamic.filter((m) => m.cls === 'orr-yr-sel').map((m) => m.data?.sel)).toEqual([4])
    expect(monthAt(r.y, t)).toBe(5)
    // the month under a point: a label's middle, a point on a run, a point far from both
    const lab = base.text.find((x) => x.id === 'ym9-0-0')!
    expect(yearMonthAt(base, r, g, (lab.box.x0 + lab.box.x1) / 2, (lab.box.y0 + lab.box.y1) / 2)).toBe(9)
    const run = base.static.find((m) => m.t === 'path' && m.cls === 'orr-yr-sp' && m.data?.month === 11)
    if (!run || run.t !== 'path') throw new Error('no run 11')
    const p = run.pieces[0]![3]!
    expect(yearMonthAt(base, r, g, p[0] + 1, p[1])).toBe(11)
    expect(yearMonthAt(base, r, g, g.cx, g.cy)).toBe(null)
  })

  it('Year T-LINK: every month’s focus and link washes are drawn along at least half its run, the inner turns too (2026, 1963, 1982, 2029; review: the first build drew none for the inner months, its 1 px segments each dropped)', () => {
    const plen = (l: readonly (readonly number[])[]): number => l.slice(1).reduce((a, q, k) => a + Math.hypot(q[0]! - l[k]![0]!, q[1]! - l[k]![1]!), 0)
    for (const year of [2026, 1963, 1982, 2029]) {
      const r = recOf(year)
      for (let i = 0; i < r.y.months.length; i++) {
        const { scene, g } = yearRender(r, midOf(r, 0), latin, BODY, {
          focus: i,
          link: i,
        })
        const run = plen(runOf(r, yGeom(g, r.y), r.y.months[i]!.start, r.y.months[i]!.end)!.map((x) => x.p))
        for (const cls of ['orr-yr-sel', 'orr-yr-rv']) {
          const w = scene.dynamic.filter((m) => m.cls === cls)
          const drawn = w.reduce((a, m) => a + (m.t === 'path' ? m.pieces.reduce((b, l) => b + plen(l), 0) : 0), 0)
          expect(w.length, `${year} month ${i} ${cls}`).toBe(1)
          expect(w[0]!.data?.sel, `${year} month ${i} ${cls}`).toBe(i)
          expect(drawn / run, `${year} month ${i} ${cls}`).toBeGreaterThan(0.5)
        }
      }
    }
  })

  it('Year T-PERF: a placement is kept across mounts (a new names object and a new parse of the same engine record place nothing again), and other words place again (S15 r1: 131 ms first paints, a 28 ms scrub frame)', () => {
    const r = recOf(2026)
    const { g } = yearRender(r, midOf(r, 2))
    const first = yearPlacement(r, yGeom(g, r.y), latin, measure)
    const again = yearRec(r.y)
    if (!again.ok) throw new Error('PA3 2026: the Sun series refused')
    expect(again.r).not.toBe(r)
    expect(yearPlacement(again.r, yGeom(g, r.y), orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', IST, null), measure)).toBe(first)
    expect(yearPlacement(r, yGeom(g, r.y), hiNames, measure)).not.toBe(first)
  })

  it('S15-A3 Year: the bare render sets neither the readout nor the legend, and keeps the spiral, its labels and callout', () => {
    const r = recOf(2026)
    const t = midOf(r, 2)
    const inp = input({
      sunSign: sunSignAt(r.y, t),
      fixed: null,
      n: latin,
      bare: true,
    })
    const g = orrGeomAt(inp, BODY.w, BODY.h, 0)
    const yin = { rec: r, shaka: null }
    const base = yearBase(inp, yin, g, measure)
    const { scene } = yearState(base, inp, yin, g, { t, lines: yearLines(r, t, false, latin), link: null, focus: null }, measure)
    expect(scene.text.filter((x) => x.data?.line !== undefined || x.data?.role === 'legend')).toEqual([])
    expect(marks(scene).filter((m) => /orr-lg-g/.test(m.cls))).toEqual([])
    expect(scene.text.filter((x) => x.data?.role === 'yr-label').length).toBeGreaterThanOrEqual(r.y.months.length)
    expect(scene.text.some((x) => x.data?.callout !== undefined)).toBe(true)
  })

  it('Year requests: the Caitra years asked for an instant by its UT civil month, and the neighbour once every asked record has answered without holding it', async () => {
    expect(yearCandidates(jdOf('2026-06-01T00:00:00Z'))).toEqual([2026])
    expect(yearCandidates(jdOf('2026-02-28T23:00:00Z'))).toEqual([2025])
    expect(yearCandidates(jdOf('2026-03-20T00:00:00Z'))).toEqual([2025, 2026])
    expect(yearCandidates(jdOf('2026-04-30T00:00:00Z'))).toEqual([2025, 2026])
    expect(yearCandidates(jdOf('1800-01-15T00:00:00Z'))).toEqual([])
    expect(yearCandidates(jdOf('2398-12-15T00:00:00Z'))).toEqual([2398])
    // the asks against a cache: a record that holds the instant ends them; every asked record answered without holding
    // it adds its neighbour (the year after when the instant lies at or past the latest end)
    const cache = new RequestCache()
    const settings = calendarOf()
    const api = {
      calendarYear: async (q: { place: Place; settings: CalcSettings; year: number }) => ({ ok: true, value: calendarYear(q) }),
    } as unknown as JyotishApi
    const tab = 'orr-test-year'
    const t = jdOf('2026-12-31T00:00:00Z')
    expect(yearAsks(tab, DELHI, settings, t, cache)).toEqual([2026])
    await cache.request(pa3Request(api, tab, DELHI, settings, 2026))
    expect(yearAsks(tab, DELHI, settings, t, cache)).toEqual([2026])
    // 2027-03-15 (March: both candidates) with 2026 answered and 2027 not yet: 2027 is still pending, nothing more asked
    const march = jdOf('2027-03-15T00:00:00Z')
    expect(yearCandidates(march)).toEqual([2026, 2027])
    expect(yearAsks(tab, DELHI, settings, march, cache)).toEqual([2026, 2027])
    // 2027-04-20 (after 2026's end, 2027-04-07): asks 2027 by its month, which holds it
    await cache.request(pa3Request(api, tab, DELHI, settings, 2027))
    const april = jdOf('2027-04-20T00:00:00Z')
    expect(recOf(2026).y.end).toBeLessThan(april)
    expect(yearAsks(tab, DELHI, settings, april, cache)).toEqual([2026, 2027])
    // a USER-like miss: an instant before 2026's start asked as 2026 alone (a May instant whose record starts later
    // cannot occur under a named mode; forced here through the asks' own rule) adds the year before
    const before = recOf(2026).y.start - 1 / 24
    expect(yearAsks(tab, DELHI, settings, before, cache)).toEqual([2025, 2026])
  }, 120_000)

  it('Year answer: a record that holds the instant answers it while the other year asked still computes or has failed (review 3: from 1 March 00:00 UT the next Caitra year is asked too, and the Year blanked until it computed)', async () => {
    const settings = calendarOf()
    let release: (() => void) | null = null
    const api = {
      calendarYear: async (q: { place: Place; settings: CalcSettings; year: number }) => {
        if (q.year === 2027) await new Promise<void>((r) => (release = r))
        if (q.year === 2028) throw new Error('refused')
        return { ok: true, value: calendarYear(q) }
      },
    } as unknown as JyotishApi
    const cache = new RequestCache()
    const tab = 'orr-test-answer'
    await cache.request(pa3Request(api, tab, DELHI, settings, 2026))
    const asked = (t: number): { years: number[]; reqs: ReturnType<typeof pa3Request>[] } => {
      const years = yearAsks(tab, DELHI, settings, t, cache)
      return { years, reqs: years.map((y) => pa3Request(api, tab, DELHI, settings, y)) }
    }
    // 2027-02-28 23:59 UT: 2026 alone is asked, and answers
    const feb = jdOf('2027-02-28T23:59:00Z')
    expect(asked(feb).years).toEqual([2026])
    // 2027-03-01 00:01 UT: 2026 (which holds it, to 2027-04-07) and 2027, still computing: 2026 answers
    const mar = jdOf('2027-03-01T00:01:00Z')
    const a = asked(mar)
    expect(a.years).toEqual([2026, 2027])
    const inflight = cache.request(a.reqs[1]!)
    expect(cache.entry(a.reqs[1]!.key)?.status).toBe('pending')
    // (the joint state of the two, which the Year read before, is pending here)
    expect(jointOf(cache, a.reqs).status).toBe('pending')
    const got = yearAnswer(cache, a.reqs, a.years, mar)
    expect(got.status).toBe('done')
    expect(got.status === 'done' && [got.year, got.y.start <= mar && mar < got.y.end]).toEqual([2026, true])
    // an instant 2026 does not hold, with 2027 still computing: pending, never 2026
    const may = jdOf('2027-04-20T00:00:00Z')
    expect(yearAnswer(cache, a.reqs, a.years, may)).toEqual({ status: 'pending' })
    // the 2027 call is made once the bridge has resolved (a microtask after the request): it holds before it is released
    await vi.waitFor(() => expect(release).not.toBeNull())
    ;(release as (() => void) | null)?.()
    await inflight
    const got2 = yearAnswer(cache, a.reqs, a.years, may)
    expect(got2.status === 'done' && got2.year).toBe(2027)
    // a year that failed but does not hold the instant withholds nothing; where no answered record holds it, it fails
    const r28 = pa3Request(api, tab, DELHI, settings, 2028)
    await cache.request(r28).catch(() => undefined)
    expect(cache.entry(r28.key)?.status).toBe('failed')
    const withFail = [...a.reqs, r28]
    expect(yearAnswer(cache, withFail, [2026, 2027, 2028], mar).status).toBe('done')
    expect(yearAnswer(cache, [r28], [2028], jdOf('2028-06-01T00:00:00Z')).status).toBe('failed')
    // every year asked answered without holding the instant: outside
    expect(yearAnswer(cache, a.reqs.slice(0, 1), [2026], may)).toEqual({ status: 'out' })
  }, 120_000)
})

describe('the green-up fixes (IN-orrery §2, §3, §6)', () => {
  it('a focused tithi ring marks its current cell by a 2 px arc on its inner edge, the elapsed wash kept (review 1: nothing marked it)', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const i = st.cur!.tithi!.index
    const sc = render(input(), { ...st, focus: 'tithi' }).scene
    const arcs = marks(sc).filter((m) => m.cls === 'orr-sel-a')
    expect(arcs.map((m) => m.data?.sel)).toEqual([`tithi:${i}`])
    expect(marks(sc).filter((m) => m.cls === 'orr-sel')).toEqual([])
    expect(marks(sc).some((m) => m.cls === 'orr-el-w')).toBe(true)
    // the other rings keep their wash
    const nak = render(input(), { ...st, focus: 'nakshatra' }).scene
    expect(marks(nak).filter((m) => m.cls === 'orr-sel').map((m) => m.data?.sel)).toEqual([`nakshatra:${st.cur!.nakshatra!.index}`])
    expect(marks(nak).filter((m) => m.cls === 'orr-sel-a')).toEqual([])
  })

  it('the spoken list names every near sunrise of the cycles, ended ones `(past)`; line 4 only those still to come or today’s (T1-01 States)', () => {
    const c = cycles.hinduGeometric
    expect(c.tithi.classified).toBe(true)
    const inTithi = c.sunrises.filter((x) => x.jdUt >= c.tithi.start && x.jdUt < c.tithi.end)
    // two sunrises inside the cycle and an instant between them (the fixture's T lies in the cycle's last day)
    expect(inTithi.length).toBeGreaterThan(12)
    const [before, after] = [inTithi[10]!, inTithi[11]!]
    const t = (before.jdUt + after.jdUt) / 2
    const marked = { ...c, sunrises: c.sunrises.map((x) => (x === before || x === after ? { ...x, nearBoundary: [...x.nearBoundary, 'tithi:sunrise'] } : x)) }
    const all = nearAll(marked, t).filter((q) => q.s.jdUt === before.jdUt || q.s.jdUt === after.jdUt)
    expect(all.map((q) => [q.s.jdUt, q.past])).toEqual([
      [before.jdUt, true],
      [after.jdUt, false],
    ])
    const ahead = nearAhead(marked, t, null).map((q) => q.s.jdUt)
    expect(ahead).toContain(after.jdUt)
    expect(ahead).not.toContain(before.jdUt)
    const fl = flagsAt(marked, t)
    const words = spokenLines({ head: 'head', line1: 'Now', sky: null, cur: null, fl, near: nearAll(marked, t), standIn: { line2: null, line3: null }, frame: 'f', janma: 'j', noSunrise: null }, latin)
    expect(words).toContain(`Sunrise ${latin.dateTime(before.jdUt)} (past) near an end of the tithi: its udaya element may flip`)
    expect(words).toContain(`Sunrise ${latin.dateTime(after.jdUt)} near an end of the tithi: its udaya element may flip`)
    expect(udayaLines(fl, nearAll(marked, t), latin).some((l) => l.includes('(past)'))).toBe(true)
  })

  it('the spoken list says each pending request as the readout does, and opens with the dial’s name, never a bare colon (R-R, IK §11)', () => {
    const head = `Pañcāṅga at ${latin.dateTime(T)}: Day record: computing`
    const words = spokenLines({ head, line1: 'Now', sky: null, cur: null, fl: null, near: [], standIn: { line2: 'Sun–Moon series: computing', line3: 'Pañcāṅga cycles: computing' }, frame: 'Sky frame', janma: 'janma', noSunrise: null }, latin)
    expect(words).toEqual([head, 'Now', 'Sun–Moon series: computing', 'Pañcāṅga cycles: computing', 'janma', 'Sky frame'])
    expect(words.some((l) => /:\s*$/.test(l))).toBe(false)
    // with its values, line 2 is spoken and no pending words stand
    const st = stateAt(T, cycles.hinduGeometric)
    const full = spokenLines({ head: ariaLabel(T, st.sky, st.cur!, latin), line1: line1Spoken(true, day.sun.sunrise, latin), sky: st.sky, cur: st.cur, fl: flagsAt(cycles.hinduGeometric, T), near: [], standIn: { line2: null, line3: null }, frame: 'Sky frame', janma: 'janma', noSunrise: null }, latin)
    expect(full[0]).toBe(ariaLabel(T, st.sky, st.cur!, latin))
    // line 1 spoken after the dial's name, as the Year's list says `now` (review 1: the Day's list left it out)
    expect(full[1]).toBe(`Now; the day from sunrise ${latin.dateTime(day.sun.sunrise!)}`)
    expect(full[2]).toMatch(/^Elongation /)
    expect(full.join('\n')).not.toMatch(/computing/)
  })

  it('a move announces the instant and the limbs that changed, or that none did (T-A11Y; review 2: the keys were silent)', () => {
    const a = currentAt(day, T)
    expect(moveWords(T, a, a, latin)).toBe(`${latin.dateTime(T)}: no limb changed`)
    const b = { ...a, karana: { ...a.karana!, index: (a.karana!.index + 1) % 60, name: 'Bava' as const }, pada: a.pada === 4 ? 1 : a.pada + 1 }
    expect(moveWords(T, a, b, latin)).toBe(`${latin.dateTime(T)}: nakṣatra ${latin.nak(b.nakshatra!.index)} pāda ${b.pada}; karaṇa ${latin.karana('Bava')}`)
    // a reading not yet known (the day record pending): the instant alone
    expect(moveWords(T, null, a, latin)).toBe(latin.dateTime(T))
  })
})

describe('the sign band under Devanagari labels (IN-orrery §2; review 2)', () => {
  it('writes each sign by its whole Devanagari name, never a short form cut mid-word', () => {
    const band = Array.from({ length: 12 }, (_, s) => hiNames.signAbbr(s))
    expect(band).toEqual(Array.from({ length: 12 }, (_, s) => signName(s, 'hi')))
    expect(band).toContain('मकर')
    expect(band).toContain('वृश्चिक')
    expect(band).not.toContain('मक')
    expect(band).not.toContain('वृश्चि')
    // the Latin label script keeps the abbreviation
    expect(latin.signAbbr(9)).toBe(signAbbr(9, 'en'))
  })
})

describe('review 1 of the fix round (S15)', () => {
  /** A span printed `a°mm′[ss″]–b°mm′[ss″]` at a line's end, in degrees. */
  const spanOf = (l: string): [number, number] => {
    const m = /(\d+)°(\d\d)′(?:(\d\d)″)?–(\d+)°(\d\d)′(?:(\d\d)″)?$/.exec(l)
    if (!m) throw new Error(`no span in ${l}`)
    const deg = (d: string, mm: string, ss: string | undefined): number => (Number(d) * 3600 + Number(mm) * 60 + Number(ss ?? 0)) / 3600
    return [deg(m[1]!, m[2]!, m[3]), deg(m[4]!, m[5]!, m[6])]
  }

  it('the inspector’s cells at the instant: the nakṣatra, the pāda and the yoga, each span from whole arc-seconds (R-D), Vyatīpāta and Vaidhṛti `avoided` (R-C; review 1: neither was built)', async () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const cur = st.cur!
    const sky = st.sky!
    const lines = cellLines(cur, latin)
    expect(lines.length).toBe(3)
    // the instant's own values lie inside the spans printed (parsed back): the Moon in its nakṣatra and pāda, the
    // Sun's and the Moon's sum in its yoga
    const [n0, n1] = spanOf(lines[0]!)
    const [p0, p1] = spanOf(lines[1]!)
    const [y0, y1] = spanOf(lines[2]!)
    expect(sky.moon >= n0 && sky.moon < n1, `${sky.moon} in ${lines[0]}`).toBe(true)
    expect(sky.moon >= p0 && sky.moon < p1, `${sky.moon} in ${lines[1]}`).toBe(true)
    const sum = wrap360(sky.sun + sky.moon)
    expect(sum >= y0 && sum < y1, `${sum} in ${lines[2]}`).toBe(true)
    expect([n1 - n0, p1 - p0, y1 - y0].map((x) => Math.round(x * 3600))).toEqual([48000, 12000, 48000])
    // the last cells of each ring, Vyatīpāta among the yogas: panchanga §5's table, 213°20′00″ to 226°40′00″
    const at = (nak: number, pada: number, yoga: number) => cellLines({ ...cur, nakshatra: { ...cur.nakshatra!, index: nak }, pada, yoga: { ...cur.yoga!, index: yoga } }, latin)
    expect(at(26, 4, 16)).toEqual([
      `${latin.nak(26)} (nakṣatra 27 of 27): the Moon’s sidereal longitude in 346°40′–360°00′`,
      `${latin.nak(26)} pāda 4: the Moon’s sidereal longitude in 356°40′–360°00′`,
      `${latin.yoga(16)} (yoga 17 of 27), avoided: the Sun’s and the Moon’s sidereal longitudes summed in 213°20′–226°40′`,
    ])
    expect(at(0, 1, 26)[2]).toBe(`${latin.yoga(26)} (yoga 27 of 27), avoided: the Sun’s and the Moon’s sidereal longitudes summed in 346°40′–360°00′`)
    expect(AVOIDED_YOGAS).toEqual([16, 26])
    for (let i = 0; i < 27; i++) expect(at(0, 1, i)[2]!.includes(', avoided:'), `yoga ${i + 1}`).toBe(i === 16 || i === 26)
    // the display's numerals throughout
    expect(cellLines(cur, hiNames).join(' ')).not.toMatch(/[0-9]/)
    // drawn in the inspector, each Devanagari name is tagged `sa-Deva` (base.css sets it as the limb list's names) and no
    // Devanagari letter stands outside one; the Devanagari digits are numbers and stay plain (kit/rule `ruleRuns`;
    // IN-orrery §3; review 2 of wave 3: set through `Txt`, the names stood untagged)
    // (the .tsx module loaded at run time, as the companion's parts are below: the unit tests' compiler sets no JSX)
    type Lines = { InspectorLines: (p: { lines: readonly string[] }) => ReturnType<typeof createElement> }
    const { InspectorLines } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/orrery/inspector' + '.tsx')) as Lines
    const letter = /[\u0900-\u0965\u0970-\u097F]/u
    const hiLines = cellLines(cur, hiNames)
    const html = renderToStaticMarkup(createElement(InspectorLines, { lines: hiLines }))
    const tagged = [...html.matchAll(/<span lang="sa-Deva">([^<]*)<\/span>/g)].map((m) => m[1]!)
    expect(tagged).toContain(hiNames.yoga(cur.yoga!.index))
    expect(tagged.every((t) => letter.test(t))).toBe(true)
    expect(html.replace(/<span lang="sa-Deva">[^<]*<\/span>/g, '')).not.toMatch(letter)
    expect(html).toMatch(/[०-९]/)
    expect(html.match(/<li>/g)?.length).toBe(3)
    // past the engine's pāda ends no pāda is named; no record, no lines
    expect(cellLines({ ...cur, pada: 0 }, latin).length).toBe(2)
    expect(cellLines({ ...cur, nakshatra: null, yoga: null }, latin)).toEqual([])
  })

  it('line 1 spoken: now or moved from now, and the sunrise the day is reckoned from (review 1: the Day’s spoken list left it out)', () => {
    expect(line1Spoken(true, day.sun.sunrise, latin)).toBe(`Now; the day from sunrise ${latin.dateTime(day.sun.sunrise!)}`)
    expect(line1Spoken(false, day.sun.sunrise, latin)).toBe(`Moved from now; the day from sunrise ${latin.dateTime(day.sun.sunrise!)}`)
    // no sunrise (its own words stand on their line) or the record computing: the state alone
    expect(line1Spoken(false, null, latin)).toBe('Moved from now')
  })

  it('Year: the twelve saṃkrānti spokes are drawn whole, the same elements before PA3 lands and after, under the knock-out chips of the labels and callouts; the audit passes (review 1: broken round the texts once PA3 landed, they moved under the cold switch’s check)', () => {
    const spk = (sc: Scene): Mark[] => sc.static.filter((m) => m.t === 'path' && /\borr-yr-spk\b/.test(m.cls))
    for (const year of [1982, 2026, 2018]) {
      const r = recOf(year)
      const t = midOf(r, 2)
      for (const body of [BODY, BODY_1280])
        for (const n of [latin, hiNames]) {
          const what = `${year} ${body.h} ${n === latin ? 'Latin' : 'Devanagari'}`
          const pend = input({ sunSign: null, fixed: null, n })
          const a = yearBase(pend, { rec: null, shaka: null }, orrGeomAt(pend, body.w, body.h, 0), measure)
          const { base: b, scene } = yearRender(r, t, n, body)
          expect(spk(a).map((m) => JSON.stringify(m)), what).toEqual(spk(b).map((m) => JSON.stringify(m)))
          expect(spk(b).length, what).toBe(12)
          // each spoke one segment from r 60k to the band's inner edge, passing behind the chips
          for (const m of spk(b)) {
            if (m.t !== 'path') throw new Error('a spoke is no path')
            expect([m.pieces.length, m.pieces[0]!.length, m.beneathChips], what).toEqual([1, 2, true])
          }
          // a chip under each label and callout drawn: its text's box grown by STROKE_CLEAR, painted over the spokes
          const ko = b.static.filter((m) => m.t === 'rect' && /\borr-yr-ko\b/.test(m.cls))
          const placed = new Set(b.text.filter((x) => x.data?.role === 'yr-label' || x.data?.callout !== undefined).map((x) => JSON.stringify(x.chip)))
          expect(ko.length, what).toBe(placed.size)
          for (const m of ko) {
            if (m.t !== 'rect') continue
            expect(placed.has(JSON.stringify({ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h })), what).toBe(true)
          }
          const last = Math.max(...spk(b).map((m) => b.static.indexOf(m)))
          expect(ko.every((m) => b.static.indexOf(m) > last), what).toBe(true)
          expect(auditScene(scene).problems, what).toEqual([])
        }
    }
  })

  it('Year: no piece of a spoke shorter than STUB stands between two chips, or between one and the spoke’s end: a bridge chip covers it (review 1 of wave 3: 1982 at 1280 × 800, 3.75 px of the Meṣa spoke between `Phālguna`’s chip and a callout’s)', () => {
    let bridged = 0
    for (const year of [1982, 2026, 2018, 1963, 1972, 2056])
      for (const body of [BODY, BODY_1280])
        for (const n of [latin, hiNames]) {
          const what = `${year} ${body.h} ${n === latin ? 'Latin' : 'Devanagari'}`
          const r = recOf(year)
          const { base: b, scene } = yearRender(r, midOf(r, 2), n, body)
          const boxOf = (m: Mark): Box => (m.t === 'rect' ? { x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h } : { x0: 0, y0: 0, x1: 0, y1: 0 })
          const ko = b.static.filter((m) => m.t === 'rect' && /\borr-yr-ko\b/.test(m.cls)).map(boxOf)
          const br = b.static.filter((m) => m.t === 'rect' && /\borr-yr-br\b/.test(m.cls))
          bridged += br.length
          for (const m of b.static.filter((x) => x.t === 'path' && /\borr-yr-spk\b/.test(x.cls))) {
            if (m.t !== 'path') continue
            const [a, e] = m.pieces[0] as [Pt, Pt]
            const len = (p: readonly Pt[]): number => Math.hypot(p[1]![0] - p[0]![0], p[1]![1] - p[0]![1])
            // without the bridges a short piece may stand (the case the bridge covers); with them, none
            const seen = strokePieces(a, e, [...ko, ...br.map(boxOf)])
            if (seen.length === 1 && Math.abs(len(seen[0]!) - len([a, e])) < 1e-6) continue
            expect(seen.filter((q) => len(q) < STUB).map((q) => len(q).toFixed(2)), `${what}: spoke ${m.data?.spoke}`).toEqual([])
            // each bridge on its spoke covers a piece the label and callout chips left shorter than STUB
            for (const q of br.filter((x) => x.data?.spoke === m.data?.spoke)) {
              const qb = boxOf(q)
              expect(strokePieces(a, e, ko).some((p) => len(p) < STUB && Math.min(p[0][0], p[1][0]) >= qb.x0 - 1e-6 && Math.max(p[0][0], p[1][0]) <= qb.x1 + 1e-6 && Math.min(p[0][1], p[1][1]) >= qb.y0 - 1e-6 && Math.max(p[0][1], p[1][1]) <= qb.y1 + 1e-6), what).toBe(true)
            }
          }
          expect(auditScene(scene).problems, what).toEqual([])
        }
    // the unit tests' text measure meets the case in 1972 (Latin) and 2056 (Devanagari) at 1280 × 800 (the app's faces
    // met it in 1982, where the e2e reads it)
    const bridgesOf = (year: number, n: OrrNames): unknown[] => {
      const r = recOf(year)
      return yearRender(r, midOf(r, 2), n, BODY_1280).base.static.filter((m) => m.t === 'rect' && /\borr-yr-br\b/.test(m.cls)).map((m) => m.data?.spoke)
    }
    expect(bridgesOf(1972, latin)).toEqual([11])
    expect(bridgesOf(2056, hiNames)).toEqual([2])
    expect(bridged).toBeGreaterThan(0)
  })

  it('Year: the kṣaya month’s titles end in ruling C35’s sentence, never `kṣaya follows` (the run’s, the label’s, the callout’s and the spoken list’s; review 1)', () => {
    for (const year of [1963, 1982]) {
      const r = recOf(year)
      const ks = r.y.months.findIndex((m) => m.kshayaFollows)
      const sentence = kshayaMonthTitle(r.y.months[ks]!.name)
      const { scene } = yearRender(r, midOf(r, ks))
      const titled = [...marks(scene).filter((m) => m.data?.month === ks && 'title' in m && m.title), ...scene.text.filter((x) => x.data?.month === ks && x.title)].map((x) => x.title!)
      expect(titled.length, `${year}`).toBeGreaterThan(0)
      for (const tl of titled) {
        expect(tl.endsWith(`. ${sentence}`), `${year}: ${tl}`).toBe(true)
        expect(tl, `${year}`).not.toMatch(/kṣaya follows/)
      }
      const rec = yearSpokenRec(r.y, latin)
      const line = rec.body.find((l) => l.startsWith(`${monthText(r.y.months[ks]!, latin)}:`))!
      expect(line.endsWith(`. ${sentence}`), line).toBe(true)
    }
  })

  it('Year: the centre writes its Sanskrit terms in the label script, `शक` and `अमान्त` tagged sa-Deva under Devanagari labels, `year` English (review 1: `Śaka 1948` / `amānta year` stood in IAST among Devanagari names)', () => {
    const r = recOf(2026)
    const t = midOf(r, 2)
    const centre = (n: OrrNames) => {
      const { scene } = yearRender(r, t, n, BODY, { shaka: 1948 })
      return ['yr-saka', 'yr-am', 'yr-am-y'].map((id) => {
        const x = scene.text.find((q) => q.id === id)!
        return [x.text, x.lang ?? null]
      })
    }
    expect(centre(latin)).toEqual([
      ['Śaka 1948', 'sa-Latn'],
      ['amānta', 'sa-Latn'],
      ['year', null],
    ])
    expect(centre(hiNames)).toEqual([
      ['शक १९४८', 'sa-Deva'],
      ['अमान्त', 'sa-Deva'],
      ['year', null],
    ])
  })
})

describe('the selection and the companion’s fixed boxes (IN-orrery §1, §5; rulings C62, C70)', () => {
  const c = (): PanchangaCycle => cycles.hinduGeometric
  // the companion's parts, rendered on the server (the .tsx module is loaded at run time, as test/ui/panchangaDay.test.ts
  // loads it: the unit tests' compiler sets no JSX); its props as the view passes them
  type Cell = { limb: 'tithi' | 'nakshatra' | 'yoga' | 'karana'; index: number }
  type Ctx = { d: typeof DEFAULT_DISPLAY_SETTINGS }
  type Parts = {
    DayLimbs: (p: { c: Ctx; withHora?: boolean; withVara?: boolean; mark?: { link: Cell | null; focus: Cell['limb'] | null; sel: Cell | null; onSelect?: (l: Cell | null) => void }; fixedEnds?: boolean }) => ReturnType<typeof createElement>
    DayShiftNote: (p: { c: Ctx; reserve?: boolean }) => ReturnType<typeof createElement> | null
    dayCtx: (p: DayPanchanga, nowRaw: number, zone: ZoneSpec, mode: 'iast', d: typeof DEFAULT_DISPLAY_SETTINGS, masaShow: 'amanta') => Ctx
  }
  const parts = async (): Promise<Parts> => (await import(/* @vite-ignore */ '../../../src/renderer/src/components/DayParts' + '.tsx')) as Parts
  it('each ring’s current cell is a hit target of its own, keyed by its ring and in the drawn order (sign, nakṣatra, yoga, tithi, karaṇa) in both frames, outlined by its sector, the yoga’s on its near copy; no later target covers an earlier one’s centre, so every target’s centre reaches it; a step into the next cell keeps each key (review 1 of wave 3: a key of ring and index replaced the focused target, and the boxes’ area order put the rings in another order in each frame)', () => {
    const st = stateAt(T, c())
    for (const view of ['sky', 'sun'] as const) {
      const { scene } = render(input({ view }), st)
      const cells = scene.hit.filter((h) => h.key !== 'dial')
      expect(cells.map((h) => h.key), view).toEqual([...RING_ORDER])
      cells.forEach((h, i) => {
        expect(h.outline, h.key).toMatch(/^M[-\d.]+ [-\d.]+A/)
        expect(h.data, h.key).toEqual({ ring: h.key, index: curIndex(st.cur, h.key as Ring) })
        // (≥ 24 px as the DOM audit's target check reads it, to its 0.01 px)
        expect(Math.min(h.box.x1 - h.box.x0, h.box.y1 - h.box.y0), h.key).toBeGreaterThanOrEqual(24 - 0.01)
        const [mx, my] = [(h.box.x0 + h.box.x1) / 2, (h.box.y0 + h.box.y1) / 2]
        const over = cells.slice(i + 1).filter((u) => mx >= u.box.x0 && mx <= u.box.x1 && my >= u.box.y0 && my <= u.box.y1)
        expect(over.map((u) => u.key), `${view}: ${h.key}'s centre`).toEqual([])
        // its centre (where a click on it lands) lies in its own cell, by the card's reading of a point (radius and angle)
        const g = orrGeomAt(input({ view }), BODY.w, BODY.h, st.sky!.sun)
        const R = g.R
        const r = Math.hypot(mx - g.cx, my - g.cy)
        const v = dialValueAt(g.frame, (Math.atan2(my - g.cy, mx - g.cx) * 180) / Math.PI)
        const E = wrap360(v - st.sky!.sun)
        const [ring, idx] = [h.key, Number(h.data?.['index'])]
        const at =
          ring === 'sign'
            ? r >= R.s && r <= R.b && Math.floor(v / 30) % 12
            : ring === 'nakshatra'
              ? r >= R.n && r < R.s && Math.floor((v * 27) / 360) % 27
              : ring === 'yoga'
                ? r >= R.yi && r <= R.yo && Math.floor((v * 54) / 360) % 27
                : ring === 'tithi'
                  ? r >= R.ti && r <= R.to && Math.floor(E / 12) % 30
                  : r >= R.ki && r < R.ko && Math.floor(E / 6) % 60
        expect(at, `${view}: ${h.key}'s centre at r ${r.toFixed(1)}`).toBe(idx)
        // its focus ring: the cell's sector grown RING_OUT px on every side (its arcs RING_OUT outside the ring's edges,
        // its radial edges RING_OUT px or more outside the current cell's at the ring's inner arc), so the 2 px ring
        // stands 1 px clear of the cell and of the selection frame inside it (review 1 of wave 3: on the edge it read
        // as the frame)
        const [e0, e1] = ring === 'sign' ? [R.s, R.b] : ring === 'nakshatra' ? [R.n, R.s] : ring === 'yoga' ? [R.yi, R.yo] : ring === 'tithi' ? [R.ti, R.to] : [R.ki, R.ko]
        const radii = [...(h.outline ?? '').matchAll(/A([-\d.]+) /g)].map((m) => Number(m[1]))
        expect(radii.length, h.key).toBe(2)
        expect(Math.max(...radii), h.key).toBeCloseTo(e1 + RING_OUT, 1)
        expect(Math.min(...radii), h.key).toBeCloseTo(e0 - RING_OUT, 1)
        const curCell = marks(scene).find((m) => m.cls === 'orr-cur' && m.data?.limb === ring)
        const cellPts = curCell?.t === 'sector' ? curCell.outline.flat() : []
        const ringPts = [...(h.outline ?? '').matchAll(/([-\d.]+) ([-\d.]+)(?=[ALZ])/g)].map((m) => [Number(m[1]), Number(m[2])] as const)
        expect(cellPts.length, h.key).toBeGreaterThan(0)
        expect(ringPts.length, h.key).toBe(4)
        const mid = Math.atan2(cellPts.reduce((a, q) => a + q[1], 0) / cellPts.length - g.cy, cellPts.reduce((a, q) => a + q[0], 0) / cellPts.length - g.cx)
        const half = (pts: readonly (readonly [number, number])[]): number => Math.max(...pts.map((q) => Math.abs(wrap180(((Math.atan2(q[1] - g.cy, q[0] - g.cx) - mid) * 180) / Math.PI))))
        const out = (((half(ringPts) - half(cellPts)) * Math.PI) / 180) * (e0 - RING_OUT)
        expect(out, `${view}: ${h.key}'s ring past its cell's radial edges at r ${e0 - RING_OUT}`).toBeGreaterThanOrEqual(RING_OUT - 0.01)
        expect(out, h.key).toBeLessThanOrEqual(RING_OUT + 0.05)
      })
      // the yoga's target stands on the copy its current outline is drawn on
      const yg = cells.find((h) => h.key === 'yoga')!
      const cur = marks(scene).filter((m) => m.cls === 'orr-cur' && m.data?.limb === 'yoga')
      expect(cur.length).toBe(1)
      const ys = cur[0]!.t === 'sector' ? cur[0]!.outline.flat() : []
      const [cx, cy] = [ys.reduce((a, p) => a + p[0], 0) / ys.length, ys.reduce((a, p) => a + p[1], 0) / ys.length]
      expect(cx >= yg.box.x0 && cx <= yg.box.x1 && cy >= yg.box.y0 && cy <= yg.box.y1, view).toBe(true)
    }
    // 16.8 h on (inside the day record; the elongation moves past at least one 6° karaṇa cell): a cell index changes and
    // every key stays its ring
    const on = stateAt(T + 0.7, c())
    const keyed = (x: OrrState) => render(input(), x).scene.hit.filter((h) => h.key !== 'dial')
    expect(keyed(on).map((h) => h.key)).toEqual(keyed(st).map((h) => h.key))
    expect(RING_ORDER.some((r) => curIndex(on.cur, r) !== curIndex(st.cur, r))).toBe(true)
    // none before PA1's values (no sky): the dial alone
    const inp = input()
    const pending = orrState(orrBase(inp, orrGeomAt(inp, BODY.w, BODY.h, 0), measure), inp, orrGeomAt(inp, BODY.w, BODY.h, 0), { ...st, sky: null }, measure).scene
    expect(pending.hit.map((h) => h.key)).toEqual(['dial'])
  })

  it('the selected cell is framed 2 px inside its edges (`orr-pick`), the yoga’s on both its copies; none with no selection; any cell of a ring, current or not', () => {
    const st = stateAt(T, c())
    const picks = (pick: OrrState['pick']) => marks(render(input(), { ...st, pick }).scene).filter((m) => m.cls === 'orr-pick')
    expect(picks(null)).toEqual([])
    const t = picks({ ring: 'tithi', index: 4 })
    expect(t.map((m) => m.data?.pick)).toEqual(['tithi:4'])
    expect(t[0]!.t === 'sector' && t[0]!.stroked).toBe(true)
    expect(picks({ ring: 'yoga', index: 5 }).map((m) => m.data?.pick)).toEqual(['yoga:5', 'yoga:5'])
    expect(picks({ ring: 'sign', index: 11 }).length).toBe(1)
    // inside the cell: 1 px in from each radius (its 2 px stroke from the edge to 2 px in)
    const g = orrGeomAt(input(), BODY.w, BODY.h, st.sky!.sun)
    const k = picks({ ring: 'karana', index: 7 })[0]!
    expect(k.t === 'sector' ? [k.r0, k.r1] : []).toEqual([g.R.ki + 1, g.R.ko - 1])
  })

  it('the inspector’s selected cell: its name, number and span in whole arc-seconds of the quantity its ring divides; a karaṇa by PA4’s name, its number alone without it', () => {
    const names = c().karana.names
    expect(selectedLine('tithi', 4, names, latin)).toMatch(/^Selected: .+ \(tithi 5 of 30\): the Moon’s elongation from the Sun in 48°00′–60°00′$/)
    expect(selectedLine('karana', 1, names, latin)).toBe(`Selected: ${latin.karana(names[1]!)} (karaṇa 2 of 60): the Moon’s elongation from the Sun in 6°00′–12°00′`)
    expect(selectedLine('karana', 1, null, latin)).toBe('Selected: karaṇa 2 of 60: the Moon’s elongation from the Sun in 6°00′–12°00′')
    expect(selectedLine('sign', 0, names, latin)).toBe(`Selected: ${latin.sign(0)} (rāśi 1 of 12): the sidereal longitude in 0°00′–30°00′`)
    expect(selectedLine('nakshatra', 26, names, latin)).toMatch(/^Selected: Revatī \(nakṣatra 27 of 27\): the Moon’s sidereal longitude in 346°40′–360°00′$/)
    expect(selectedLine('yoga', 16, names, latin)).toMatch(/^Selected: .+ \(yoga 17 of 27\), avoided: the Sun’s and the Moon’s sidereal longitudes summed in 213°20′–226°40′$/)
    expect(selectedLine('yoga', 15, names, latin)).not.toMatch(/avoided/)
    expect(selectedLine('tithi', 4, names, hiNames)).toMatch(/\(tithi ५ of ३०\): the Moon’s elongation from the Sun in ४८°००′–६०°००′$/)
  })

  it('the limb list: with the Orrery’s selection each ring row’s key is a toggle button, pressed on the selected element’s row (`.limb.sel`), marked where the dial REVEALs it; the Vāra row’s key stays words; Home’s list has neither', async () => {
    const { DayLimbs, dayCtx } = await parts()
    const ctx = dayCtx(day, T, IST, 'iast', DEFAULT_DISPLAY_SETTINGS, 'amanta')
    const cur = currentAt(day, T)
    const mark = { link: { limb: 'nakshatra' as const, index: cur.nakshatra!.index }, focus: null, sel: { limb: 'tithi' as const, index: cur.tithi!.index }, onSelect: () => undefined }
    const html = renderToStaticMarkup(createElement(DayLimbs, { c: ctx, withHora: false, withVara: true, mark }))
    const rows = html.split('role="listitem"').slice(1)
    const rowOf = (k: string): string => rows.find((r) => r.includes(`data-limb="${k}"`)) ?? ''
    expect(html).toMatch(/class="limb sel" role="listitem" data-limb="tithi"/)
    expect(rowOf('tithi')).toMatch(/^ data-limb="tithi" data-index="\d+" data-selected=""><span class="k"><button type="button" class="limb-k" aria-pressed="true" title="Select its cell on the dial \(Enter\)" data-selected=""><span lang="sa-Latn">Tithi<\/span><\/button>/)
    expect(rowOf('nakshatra')).toMatch(/<button type="button" class="limb-k" aria-pressed="false" title="Select its cell on the dial \(Enter\)" data-linked=""><span lang="sa-Latn">Nakṣatra<\/span><\/button>/)
    for (const k of ['yoga', 'karana']) expect(rowOf(k), k).toMatch(/<button type="button" class="limb-k" aria-pressed="false"/)
    const vara = rows.find((r) => r.includes('>Vāra<'))!
    expect(vara).not.toMatch(/<button/)
    // Home: no selection, so plain keys
    const home = renderToStaticMarkup(createElement(DayLimbs, { c: ctx, withHora: false, withVara: true }))
    expect(home).not.toMatch(/<button|limb-sz|limbs-fx/)
  })

  it('the view’s end column is sized by every end the clock format and the numerals write (`+1d` and `−1d` at either half of the day), in one invisible cell; the head keeps the note’s row empty when the day needs none (C62)', async () => {
    const { DayLimbs, DayShiftNote, dayCtx } = await parts()
    const ctx = dayCtx(day, T, IST, 'iast', DEFAULT_DISPLAY_SETTINGS, 'amanta')
    const sizer = (d: typeof DEFAULT_DISPLAY_SETTINGS): string => {
      const html = renderToStaticMarkup(createElement(DayLimbs, { c: { ...ctx, d }, withHora: false, withVara: true, fixedEnds: true }))
      expect(html.startsWith('<div class="limbs limbs-fx" role="list" aria-label="The five limbs"><div class="limb-sz" aria-hidden="true">')).toBe(true)
      return (/<div class="limb-sz" aria-hidden="true">(.*?)<\/div>/.exec(html)?.[1] ?? '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
    }
    expect(sizer(DEFAULT_DISPLAY_SETTINGS)).toBe('|00:00| +1d|00:00| −1d|12:00| +1d|12:00| −1d|')
    expect(sizer({ ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, clock: '12h', numerals: 'devanagari' } })).toBe('|१२:०० AM| +१d|१२:०० AM| −१d|१२:०० PM| +१d|१२:०० PM| −१d|')
    // the note's row: kept empty (no words, hidden from assistive technology) where the day needs no note; nothing on Home
    expect(renderToStaticMarkup(createElement(DayShiftNote, { c: ctx, reserve: true }))).toBe('<div class="hday-sp" aria-hidden="true"></div>')
    expect(renderToStaticMarkup(createElement(DayShiftNote, { c: ctx }))).toBe('')
  })

  it('the yoga row carries the Vṛddhi chip on the day PA5 flags its udaya yoga vṛddhi, as the tithi and nakṣatra rows do (U5 §4; review 1 of wave 3: the day flag line named a vṛddhi yoga whose row had none)', async () => {
    const { DayLimbs, dayCtx } = await parts()
    // Delhi 2025-08-02 (engine): Śukla holds both sunrises; at 17:47 IST it is the current yoga, the day's first
    const vd = dayPanchanga('2025-08-02', DELHI, settingsOf('hinduGeometric'))
    expect(vd.yogaVriddhi).toBe(true)
    const yogaRow = (p: DayPanchanga, at: number): string => {
      const html = renderToStaticMarkup(createElement(DayLimbs, { c: dayCtx(p, at, IST, 'iast', DEFAULT_DISPLAY_SETTINGS, 'amanta'), withHora: false, withVara: true }))
      return html.split('role="listitem"').find((r) => r.includes('data-limb="yoga"')) ?? ''
    }
    const at = jdOf('2025-08-02T12:17:00Z')
    expect(currentAt(vd, at).yoga?.index).toBe(vd.yoga[0]!.index)
    expect(yogaRow(vd, at)).toMatch(/<span class="ltag" title="Śukla holds this sunrise and the next \(vṛddhi yoga\)" lang="sa-Latn">Vṛddhi<\/span>/)
    // and none where the flag is not set (the Chennai day)
    expect(day.yogaVriddhi).toBe(false)
    expect(yogaRow(day, T)).not.toMatch(/Vṛddhi/)
  })
})

describe('wave 4: the pending checks, the cell targets’ words, the noon scan at the view instant (IN-orrery §4, §5, §7; rulings C76, IK.md §4, §9)', () => {
  it('Day: every check stands from the first paint, pending until its request lands, under the name and label it lands with, heard `computing` (ruling C76; wave 3: the rule line named one check, then `5 checks`, and its chip went from 141 to 63 px)', () => {
    const cells = { nakshatra: 27, padas: 108 }
    const landed = orrChecks({ cells, cycle: cycles.hinduGeometric, series: { refusal: null, maxErrorDeg: sm.maxErrorDeg } })
    const pend = orrChecks({ cells, cycle: 'pending', series: 'pending' })
    expect(pend.map((c) => [c.name, c.label])).toEqual(landed.map((c) => [c.name, c.label]))
    expect(pend.map((c) => c.pending === true)).toEqual([false, true, true, true])
    pend.forEach((c, i) => {
      if (c.pending) expect(c.text).toBe(`${checkSaid(landed[i]!)}: computing`)
    })
    // pending is neither held nor failed: nothing is withheld for it
    expect(firstFailure(pend)).toBeNull()
    // the host's fifth, the flags check, pending likewise under the label it lands with
    const flags = pendingAs(pass('flags', FLAGS_LABEL))
    expect([flags.name, flags.label, flags.pending, flags.text]).toEqual(['flags', dayFlagsCheck(cycles.hinduGeometric, day).label, true, 'readout = engine flags: computing'])
    expect(landed[2]!.label).toBe(UDAYA_LABEL)
    // a request not asked or failed runs no check: none stands pending for good
    expect(orrChecks({ cells, cycle: null, series: null }).map((c) => c.name)).toEqual([landed[0]!.name])
  })

  it('Year: the day-month check pending under the label it lands with (ruling C76)', () => {
    const p = pendingAs(pass('daymonth', DAY_MONTH))
    expect([p.name, p.label, p.pending, p.text]).toEqual(['daymonth', 'year month = day month', true, 'year month = day month: computing'])
  })

  it('each ring target laid over its current cell’s label carries that label’s pointer words, so a pointer over the label reads them as before (titleHit, IK.md §4; wave 3: the target hid the sign’s, the nakṣatra’s and the tithi numeral’s titles); the yoga and karaṇa cells hold no label and their targets no words', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    for (const view of ['sky', 'sun'] as const)
      for (const inp of [input({ view }), input({ view, janma: [curIndex(st.cur, 'nakshatra')!] })]) {
        const { scene } = render(inp, st)
        const cells = scene.hit.filter((h) => h.key !== 'dial')
        expect(cells.filter((h) => h.title !== undefined).map((h) => h.key), view).toEqual(['sign', 'nakshatra', 'tithi'])
        for (const h of cells.filter((x) => x.title !== undefined)) {
          // the label under it: a text whose centre the target's box holds, with the same words
          const under = scene.text.filter((x) => {
            const [mx, my] = [(x.box.x0 + x.box.x1) / 2, (x.box.y0 + x.box.y1) / 2]
            return x.title !== undefined && mx >= h.box.x0 && mx <= h.box.x1 && my >= h.box.y0 && my <= h.box.y1
          })
          expect(under.length, `${view}: ${h.key}`).toBeGreaterThan(0)
          expect(
            under.map((x) => x.title),
            `${view}: ${h.key}`,
          ).toContain(h.title)
        }
        const sign = cells.find((h) => h.key === 'sign')!
        expect(sign.title, view).toBe(curIndex(st.cur, 'sign') === st.cur!.sunSign ? `${latin.sign(st.cur!.sunSign!)}: the Sun’s sign (bold)` : latin.sign(curIndex(st.cur, 'sign')!))
        const nak = cells.find((h) => h.key === 'nakshatra')!
        expect(nak.title, view).toBe(inp.janma.includes(curIndex(st.cur, 'nakshatra')!) ? `${latin.nak(curIndex(st.cur, 'nakshatra')!)} · ${inp.janmaTitle}` : latin.nak(curIndex(st.cur, 'nakshatra')!))
      }
  })

  it('the noon scan sets aside the view instant’s sky as the card and the spoken list hold it, and nothing else (IK.md §9 `noonScanAt`; run S15-w3-fix2-r2: the readout’s `5°19′` at the view instant read as the Hora Lagna’s noon value)', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const [sky, cur] = [st.sky!, st.cur!]
    for (const n of [latin, hiNames]) {
      const { scene } = render(input({ n }), { ...st, lines: [st.lines[0]!, { toks: line2(sky, cur, n) }, ...st.lines.slice(2)] })
      // the card's text as the e2e reads it (`noonTexts`): its textContent (each <text> with its <title>), then each
      // element's own text, one space apart
      const content = scene.text.map((x) => `${x.text}${x.title ?? ''}`).join('')
      const parts = scene.text.flatMap((x) => [x.text, ...(x.title !== undefined ? [x.title] : [])]).join(' ')
      const spoken = spokenLines({ head: 'head', line1: 'Now', sky, cur, fl: null, near: [], standIn: { line2: null, line3: null }, frame: 'Sky frame', janma: 'janma', noSunrise: null }, latin)
      const page = `${content} ${parts}\n${spoken.join('\n')}`
      const at = line2Texts(sky, cur, n, latin)
      expect(at.length).toBe(3)
      expect(content).toContain(at[0])
      expect(parts).toContain(at[1])
      expect(spoken).toContain(at[2])
      // a scan whose noon value prints as the Moon's in-sign degree at the instant (synthetic: the coincidence of run
      // S15-w3-fix2-r2): found where the instant's texts are not set aside, not where they are, and found again written
      // anywhere else
      const toks = line2(sky, cur, n)
      const moonDeg = toks[toks.findIndex((k) => k.t === 'Moon') + 2]!.t
      const scan: NoonScan = { ends: [], values: [{ graha: 'HL', format: 'D°MM′ in sign', text: moonDeg }], instants: [] }
      expect(scanNoon(page, scan).map((f) => f.found)).toEqual([moonDeg])
      expect(scanNoon(page, noonScanAt(scan, at))).toEqual([])
      expect(scanNoon(`${page}\nInspector: ${moonDeg}`, noonScanAt(scan, at)).map((f) => f.found)).toEqual([moonDeg])
    }
  })

  it('Year: the Sun of line 2 at the instant, as the card and the spoken list hold it; none outside the series', () => {
    const r = recOf(2026)
    const t = midOf(r, 4)
    const at = yearSunTexts(r, t, latin, latin)
    expect(at.length).toBe(3)
    const l2 = yearLine2(r, t, false, latin)
    for (const f of l2) {
      expect(f.map((k) => k.t).join('')).toContain(at[0])
      expect(f.map((k) => k.t).join(' ')).toContain(at[1])
    }
    expect(at[0]).toMatch(/^Sun\S+\d+°\d\d′$/)
    expect(yearSpoken(r, t, false, latin, 'Sky frame')[1]).toContain(`; ${at[2]}`)
    expect(yearSunTexts(r, r.y.months[0]!.start - 400, latin, latin)).toEqual([])
  })

  it('line 2’s spoken angles, Day’s and the Year’s Sun, write the display’s numerals (SCOPE C163: the spoken list follows INSTRUMENTS §1.10; IN-orrery §3; detail-QA round 2 fix pass: the kit’s `angleSpoken` wrote `Elongation 88 degrees 52 minutes` under Devanagari numerals)', () => {
    // the spoken list's names: IAST, with the display's numerals (Orrery.tsx `spokenN`)
    const said = orrNames({ ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' } }, 'iast', IST, null)
    const st = stateAt(T, cycles.hinduGeometric)
    const day = line2Spoken(st.sky!, st.cur!, said)
    expect(day).toBe(toNumerals(line2Spoken(st.sky!, st.cur!, latin), 'devanagari'))
    expect(day).toMatch(/^Elongation [\u0966-\u096F]+ degrees [\u0966-\u096F]+ minutes; Sun \S+ [\u0966-\u096F]+ degrees/)
    expect(day).not.toMatch(/[0-9]/)
    const r = recOf(2026)
    const t = midOf(r, 4)
    const sun = yearSunTexts(r, t, hiNames, said)[2]!
    expect(sun).toBe(toNumerals(yearSunTexts(r, t, latin, latin)[2]!, 'devanagari'))
    expect(sun).toMatch(/^Sun \S+ [\u0966-\u096F]+ degrees [\u0966-\u096F]+ minutes$/)
    expect(yearSpoken(r, t, false, said, 'Sky frame')[1]).toContain(`; ${sun}`)
  })
})

describe('review 1 of wave 4: nothing moves as the day record lands, a failed request said, the bus’s range at a date in range, the cell targets’ descriptions (IN-orrery §2 to §5)', () => {
  it('the tithi numerals, their chips, the sign labels, the hands and the yoga’s radial stand where they stood before the day record named the current cells; only the current numeral’s weight changes (R-R; review 1 of wave 4: measured at 500 until the record landed, the current numeral and its chip moved in the cold view switch)', () => {
    const def = settingsOf('hinduGeometric')
    const recs = ['2026-12-06', '2026-12-07', '2026-12-08'].map((d) => dayPanchanga(d, CHENNAI, def))
    // a measure whose 600 runs wider than its 500, as the faces' do (the test measure is weight-blind, so it could not
    // see the defect)
    const weighed = (text: string, size: number, weight: 400 | 500 | 600): number => measure(text, size, weight) * (weight === 600 ? 1.06 : 1)
    const bases = new Map<string, Scene>()
    const drawn = (inp: OrrInput, st: OrrState): Scene => {
      const k = `${inp.view} ${String(inp.sunSign)}`
      if (!bases.has(k)) bases.set(k, orrBase(inp, orrGeomAt(inp, BODY.w, BODY.h, 0), weighed))
      return orrState(bases.get(k)!, inp, orrGeomAt(inp, BODY.w, BODY.h, st.sky!.sun), st, weighed).scene
    }
    // what must not move: each numeral's and sign label's anchor, each chip's box, the hands and the yoga's radial
    const standing = (sc: Scene): { texts: string[]; chips: string[]; strokes: string[] } => ({
      texts: sc.text.filter((x) => /^(ti|sg)\d+$/.test(x.id)).map((x) => `${x.id} ${x.x} ${x.y} ${x.anchor}`),
      chips: marks(sc).flatMap((m) => (m.t === 'rect' && m.data?.chip !== undefined ? [`${String(m.data.chip)} ${m.x} ${m.y} ${m.w} ${m.h}`] : [])),
      strokes: marks(sc).flatMap((m) => (m.t === 'path' && /orr-hand|orr-yc/.test(m.cls) ? [`${m.cls} ${JSON.stringify(m.pieces)}`] : [])),
    })
    let chipped = 0
    let compared = 0
    for (const view of ['sky', 'sun'] as const)
      for (const rec of recs)
        for (let t = rec.window.start; t < rec.window.end; t += 1 / 48) {
          const cur = currentAt(rec, t)
          const sky = reconcile(skyAt(s, t)!, cur)
          const blank = { lines: [], focus: null, link: null, pick: null }
          const before = drawn(input({ view, bare: true, sunSign: null }), { ...blank, sky, cur: null })
          const after = drawn(input({ view, bare: true, sunSign: cur.sunSign }), { ...blank, sky, cur })
          expect(standing(after), `${view} at JD ${t}`).toEqual(standing(before))
          const i = cur.tithi!.index
          expect([before.text.find((x) => x.id === `ti${i}`)?.weight, after.text.find((x) => x.id === `ti${i}`)?.weight]).toEqual([500, 600])
          if (standing(after).chips.some((c) => c.startsWith(`${i} `))) chipped += 1
          compared += 1
        }
    // three days at every half hour in both frames, the review's case among them: the Moon hand meeting the current
    // numeral, which stands on its chip
    expect(compared).toBeGreaterThanOrEqual(280)
    expect(chipped).toBeGreaterThan(4)
  })

  it('a failed request says so once, never `computing`: the day record on line 1 after the instant, lines 2 and 5 then empty (PA1 on line 2 where that failed too), PA1 on line 2, PA2 on line 3, each unmarked, so nothing reads as still to land; the spoken list says each once (IK.md §11; IN-orrery §3; review 1 of wave 4: a failed day record read `Day record: computing` beside the companion’s error; review 2: lines 1, 2 and 5 each said it, and no line named the instant)', () => {
    const st = stateAt(T, cycles.hinduGeometric)
    const fl = flagsAt(cycles.hinduGeometric, T)
    const none = { pa1: false, pa2: false, day: false }
    const base: DayLinesIn = { t: T, isNow: false, pt: null, sky: st.sky, cur: null, series: true, fl, near: [], askable: true, failed: none, n: latin, sunriseTitle: 'Sunrise', nearSecs: 60, fixed: null }
    const said = (ls: LineIn[]): (string | null)[] => ls.map((l) => pickLine(l, { bare: false }, ROOM, measure)?.map((k) => k.t).join(' ') ?? null)
    const marked = (ls: LineIn[]): unknown[] => ls.map((l) => pickLine(l, { bare: false }, ROOM, measure)?.find((k) => k.data?.pending !== undefined)?.data?.pending ?? null)
    // computing: the day record waited on, and marked as the named exception
    const waits = dayLines(base)
    expect([said(waits)[0], said(waits)[1], said(waits)[4]]).toEqual(Array(3).fill('Day record: computing'))
    expect([marked(waits)[0], marked(waits)[1], marked(waits)[4]]).toEqual(Array(3).fill(LABEL.day))
    // failed: said once, on line 1 after the instant, unmarked; lines 2 and 5 keep their places, empty
    const FAILED = 'Day record: could not be computed'
    const failed = dayLines({ ...base, failed: { ...none, day: true } })
    expect([said(failed)[0], said(failed)[1], said(failed)[4]]).toEqual([`${latin.dateTime(T)} · instant · ${FAILED}`, '', ''])
    expect([failed[1], failed[4]]).toEqual([null, null])
    expect(said(failed).filter((x) => x?.includes(FAILED))).toHaveLength(1)
    expect(marked(failed)).toEqual([null, null, null, null, null])
    expect(said(failed).filter((x) => x !== null && /computing/.test(x))).toEqual([])
    // now: the head says so; a line too narrow for the head and the words keeps the words alone
    expect(said(dayLines({ ...base, isNow: true, failed: { ...none, day: true } }))[0]).toBe(`${latin.dateTime(T)} · now · ${FAILED}`)
    const narrow = lineWidth([{ t: FAILED, k: true }], measure)
    expect(pickLine(failed[0]!, { bare: false }, narrow, measure)?.map((k) => k.t)).toEqual([FAILED])
    // the day record and PA1 both failed: line 2 names PA1, line 5 empty
    const both = dayLines({ ...base, sky: null, series: false, failed: { ...none, day: true, pa1: true } })
    expect([said(both)[1], said(both)[4]]).toEqual(['Sun–Moon series: could not be computed', ''])
    // PA1 failed with no series held: line 2; PA2 failed: line 3
    const cur = currentAt(day, T)
    const pa1 = dayLines({ ...base, pt: day, cur, sky: null, series: false, failed: { ...none, pa1: true } })
    expect([said(pa1)[1], marked(pa1)[1]]).toEqual(['Sun–Moon series: could not be computed', null])
    const pa2 = dayLines({ ...base, pt: day, cur, fl: null, failed: { ...none, pa2: true } })
    expect([said(pa2)[2], marked(pa2)[2], said(pa2)[3]]).toEqual(['Pañcāṅga cycles: could not be computed', null, ''])
    // with every answer in, no stand-in
    expect(dayLines({ ...base, pt: day, cur }).map(standInOf)).toEqual([null, null, null, null, null])
    // the spoken list says the line's stand-in words, a failed request's once: the dial's name, its first line, says
    // the day record failed, and line 2's place says nothing more
    expect([standInOf(waits[1]), standInOf(failed[1]), standInOf(pa2[2])]).toEqual(['Day record: computing', null, 'Pañcāṅga cycles: could not be computed'])
    const words = spokenLines(
      { head: `Pañcāṅga at ${latin.dateTime(T)}: ${standInText(LABEL.day, true)}`, line1: 'Moved from now', sky: st.sky, cur: null, fl, near: [], standIn: { line2: standInOf(failed[1]), line3: standInOf(failed[2]) }, frame: 'Sky frame', janma: 'janma', noSunrise: null },
      latin,
    )
    expect(words[0]).toBe(`Pañcāṅga at ${latin.dateTime(T)}: ${FAILED}`)
    expect(words.filter((w) => w.includes(FAILED))).toHaveLength(1)
    expect(words.filter((w) => /computing/.test(w))).toEqual([])
  })

  it('the Day’s flags check is pending until PA2 and the day record have both answered, never held before (C76; review 1 of wave 4: it stood ✓ while the day record computed); with the day record failed it is not run, so it never stands pending for good', () => {
    const c = cycles.hinduGeometric
    const fl = flagsAt(c, T)
    const at = (o: Partial<Parameters<typeof dayReadoutFlagsCheck>[0]>): ReturnType<typeof dayReadoutFlagsCheck> => dayReadoutFlagsCheck({ cycle: c, fl, pt: day, dayFailed: false, n: latin, ...o })
    expect(at({})).toEqual(dayFlagsCheck(c, day))
    for (const o of [{ pt: null }, { cycle: 'pending' as const, fl: null, pt: null }, { cycle: 'pending' as const, fl: null }]) {
      const p = at(o)
      expect([p?.name, p?.label, p?.pending, p?.ok]).toEqual(['flags', FLAGS_LABEL, true, true])
    }
    expect(at({ pt: null, dayFailed: true })).toBeNull()
    expect(at({ cycle: 'pending', fl: null, pt: null, dayFailed: true })).toBeNull()
    expect(at({ cycle: null, fl: null })).toBeNull()
  })

  it('a date in range takes an instant in the bus’s range: the same clock where the range holds it, else the range’s nearest instant, said (SCOPE C90, R-G; review 1 of wave 4: at Los Angeles before sunrise 2399-11-30 was refused while the kit said it was supported)', () => {
    const LA: ZoneSpec = { kind: 'iana', zone: 'America/Los_Angeles', label: 'America/Los_Angeles' }
    // the view at Los Angeles on 2026-12-20 05:00 PST, before the day's sunrise: its day is 2026-12-19
    const t = jdOf('2026-12-20T13:00:00Z')
    const days = Math.round((Date.UTC(2399, 10, 30) - Date.UTC(2026, 11, 19)) / 86_400_000)
    const same = sameClockDaysOn(t, days, LA)
    // the same clock on the Vedic day of 2399-11-30 is 2399-12-01 05:00 PST, past the range's end
    expect(same).toBeCloseTo(jdOf('2399-12-01T13:00:00Z'), 9)
    expect(same).toBeGreaterThanOrEqual(INSTANT_END)
    // so the move takes the range's last whole minute, 2399-11-30 15:59 PST, inside that date's day
    expect(inRangeNearest(same)).toBe(INSTANT_END - 1 / 1440)
    expect(inRangeNearest(same)).toBeCloseTo(jdOf('2399-11-30T23:59:00Z'), 9)
    // at the start, the range's first instant; inside it, the same clock
    expect(inRangeNearest(INSTANT_MIN - 0.25)).toBe(INSTANT_MIN)
    expect(inRangeNearest(t)).toBe(t)
    // and the move says so where the same clock does not stand (R-G; review 2 of wave 4: the clock moved 05:00 to 15:59
    // PST and nothing was said), on the place's clock; nothing where it stands
    const la = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', LA, { countryCode: 'US' })
    expect(heldWords(same, la.dateTime)).toBe('The same clock time lies past the supported range: the view moves to its last minute, 2399-11-30 15:59 PST')
    expect(heldWords(INSTANT_MIN - 0.25, la.dateTime)).toBe(`The same clock time lies before the supported range: the view moves to its first instant, ${la.dateTime(INSTANT_MIN)}`)
    expect(heldWords(t, la.dateTime)).toBeNull()
  })

  it('the move into a landed date’s record takes an instant in the bus’s range: at Tokyo, 1800-02-01 entered from 1801-01-08 07:10 local mean time takes the range’s first instant, and says so (SCOPE C146; detail-QA round 1: the record’s sunrise, before the range, went to the bus unclamped and was refused)', () => {
    const TOKYO: Place = { name: 'Tokyo', lat: 35.6895, lon: 139.69171, elevation: 44, tz: 'Asia/Tokyo', countryCode: 'JP' }
    const rec = dayPanchanga('1800-02-01', TOKYO, settingsOf('hinduGeometric'))
    const zone = dayPanchangaZone(rec)
    // the record's clock is Tokyo's mean time, UT + 4 × 139.69171° (558.77 min, 9:18:46)
    expect(rec.civilOffset.birthplaceLmt).toBe(true)
    expect(rec.civilOffset.minutes).toBeCloseTo(4 * 139.69171, 6)
    const lmt = (iso: string): number => jdOf(iso) - rec.civilOffset.minutes / 1440
    // the day starts at its sunrise, before the range's first instant (1800-02-01 00:00 UT, 09:18:46 on its clock), which
    // lies inside it
    expect(rec.sun.sunrise).not.toBeNull()
    expect(rec.window.start).toBe(rec.sun.sunrise)
    expect(rec.window.start).toBeLessThan(INSTANT_MIN)
    expect(dayHolds(rec, INSTANT_MIN)).toBe(true)
    // the instant the entered date moved: from 1801-01-08 07:10, the same clock on 1800-02-02, after that day's sunrise,
    // so outside this record; the same clock a day back is in it but before the range, so the sunrise stands in, and the
    // bus's range holds it at the range's first instant
    const t = lmt('1800-02-02T07:10:00Z')
    expect(t).toBeGreaterThanOrEqual(rec.window.end)
    const a = alignInto(rec, t, zone)
    expect(a.from).toBe(rec.sun.sunrise)
    expect(a.at).toBe(INSTANT_MIN)
    expect(instantInRange(a.at) && dayHolds(rec, a.at)).toBe(true)
    const tokyo = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', zone, { countryCode: 'JP' })
    expect(tokyo.dateTime(INSTANT_MIN)).toMatch(/^1800-02-01 09:18 /)
    expect(heldWords(a.from, tokyo.dateTime)).toBe(`The same clock time lies before the supported range: the view moves to its first instant, ${tokyo.dateTime(INSTANT_MIN)}`)
    // where the same clock a day back holds the record inside the range (12:00 on 1800-02-02), it stands, said nothing
    const noon = alignInto(rec, lmt('1800-02-02T12:00:00Z'), zone)
    expect(noon.from).toBeCloseTo(lmt('1800-02-01T12:00:00Z'), 9)
    expect(noon.at).toBe(noon.from)
    expect(heldWords(noon.from, tokyo.dateTime)).toBeNull()
  })

  it('PA2 is asked where its 70 days on each side lie inside the ephemeris, from JD_UT_MIN + 70 d to JD_UT_MAX − 70 d, as the engine refuses it: 39 days into the supported range it is not asked, 40 days in it is (SCOPE C163; IN-orrery §3; detail-QA round 2: the words said “within 70 days of the supported range’s end”)', () => {
    expect([PA2_FIRST, PA2_LAST]).toEqual([JD_UT_MIN + 70, JD_UT_MAX - 70])
    // derived by hand: 2378496.548 + 70 = JD 2378566.548, 1800-03-12 00:00 UT (JD 2378566.5) + 0.048 d (69.12 min);
    // 2597641.493 − 70 = JD 2597571.493, 2399-10-23 00:00 UT (JD 2597571.5) − 0.007 d (10.08 min)
    expect(PA2_FIRST).toBeCloseTo(jdOf('1800-03-12T01:09:07.200Z'), 8)
    expect(PA2_LAST).toBeCloseTo(jdOf('2399-10-22T23:49:55.200Z'), 8)
    const min = 1 / 1440
    expect([PA2_FIRST - min, PA2_FIRST, PA2_FIRST + min].map(pa2Askable)).toEqual([false, true, true])
    expect([PA2_LAST - min, PA2_LAST, PA2_LAST + min].map(pa2Askable)).toEqual([true, true, false])
    // the supported range (1800-02-01 to 2399-12-01 00:00 UT) holds 39.05 and 39.01 days PA2 cannot be asked in
    expect([INSTANT_MIN + 39, INSTANT_MIN + 40, INSTANT_END - 39, INSTANT_END - 40].map(pa2Askable)).toEqual([false, true, false, true])
    // the engine draws the same line: it refuses a minute outside each limit and answers a minute inside (IR-PA §1)
    const def = settingsOf('hinduGeometric')
    const ask = (jdUt: number) => (): PanchangaCycle => panchangaCycle({ place: CHENNAI, settings: def, jdUt })
    expect(ask(PA2_FIRST - min)).toThrow(/70 days of ephemeris on each side/)
    expect(ask(PA2_LAST + min)).toThrow(/70 days of ephemeris on each side/)
    expect(cycleHolds(ask(PA2_FIRST + min)(), PA2_FIRST + min)).toBe(true)
    expect(cycleHolds(ask(PA2_LAST - min)(), PA2_LAST - min)).toBe(true)
  })

  it('wherever PA2 is asked, `pa2At` asks it at an instant the engine answers: from PA2_FIRST to 01:09:30 UT, and from 23:49:30 UT to PA2_LAST, the whole minute nearest the instant lies outside, so the instant itself is asked (SCOPE C163; IN-orrery §3; detail-QA round 2’s verify: at Tokyo 1800-03-12 10:28:00 to 10:28:16 on its mean time, the minute the words name, and at Los Angeles 2399-10-22 16:49:30 to 16:49:55 PDT, PA2 was asked at that minute and refused)', () => {
    const TOKYO: Place = { name: 'Tokyo', lat: 35.6895, lon: 139.69171, elevation: 44, tz: 'Asia/Tokyo', countryCode: 'JP' }
    const LA: Place = { name: 'Los Angeles', lat: 34.0522, lon: -118.2437, elevation: 89, tz: 'America/Los_Angeles', countryCode: 'US' }
    const def = settingsOf('hinduGeometric')
    const rec = dayPanchanga('1800-02-01', TOKYO, def)
    // Tokyo's mean time is UT + 9:18:46.01, so 10:28:00 and 10:28:16 there are 01:09:13.99 and 01:09:29.99 UT
    const lmt = (iso: string): number => jdOf(iso) - rec.civilOffset.minutes / 1440
    const at = (place: Place, t: number): number => pa2At(`orr-test-limit-${place.name}-${t}`, place, def, t, new RequestCache())
    const minute = (t: number): number => Math.round(t * 1440) / 1440
    // each instant is asked, its nearest whole minute (01:09:00 UT before PA2_FIRST, 23:50:00 UT after PA2_LAST) is not:
    // PA2 is asked at the instant itself, which the engine answers, its three cycles holding it
    const edges: [Place, number][] = [
      [TOKYO, PA2_FIRST],
      [TOKYO, lmt('1800-03-12T10:28:00Z')],
      [TOKYO, lmt('1800-03-12T10:28:16Z')],
      [LA, jdOf('2399-10-22T23:49:31Z')],
      [LA, jdOf('2399-10-22T23:49:55Z')],
      [LA, PA2_LAST],
    ]
    for (const [place, t] of edges) {
      expect([pa2Askable(t), pa2Askable(minute(t))]).toEqual([true, false])
      const jd = at(place, t)
      expect(jd).toBe(t)
      expect(cycleHolds(panchangaCycle({ place, settings: def, jdUt: jd }), t)).toBe(true)
    }
    // where the nearest whole minute lies inside, it is asked (a scrub inside one lunation asks once): 10:28:20 at Tokyo
    // (01:09:33.99 UT) asks 01:10 UT, 23:49:29 UT at Los Angeles asks 23:49 UT
    const inside: [Place, number, string][] = [
      [TOKYO, lmt('1800-03-12T10:28:20Z'), '1800-03-12T01:10:00Z'],
      [LA, jdOf('2399-10-22T23:49:29Z'), '2399-10-22T23:49:00Z'],
    ]
    for (const [place, t, iso] of inside) {
      expect(at(place, t)).toBe(minute(t))
      expect(minute(t)).toBeCloseTo(jdOf(iso), 8)
      expect(pa2Askable(minute(t))).toBe(true)
    }
  }, 120_000)

  it('where PA2 is not asked, line 3 names the nearer limit on line 1’s clock in the display’s numerals with the reason, in full where it fits, else in short titled with the full words; line 4 is empty, and the spoken list says the full words in line 3’s place (SCOPE C163, C173(b); IN-orrery §3; detail-QA round 2: line 3 was empty, and the inspector alone named the range’s end, 600 years off, in Latin digits; the third fix pass’s verify: the end named a minute line 1 read while PA2 was not asked)', () => {
    const TOKYO: Place = { name: 'Tokyo', lat: 35.6895, lon: 139.69171, elevation: 44, tz: 'Asia/Tokyo', countryCode: 'JP' }
    const rec = dayPanchanga('1800-02-01', TOKYO, settingsOf('hinduGeometric'))
    const tokyo = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', dayPanchangaZone(rec), { countryCode: 'JP' })
    const lmt = (iso: string): number => jdOf(iso) - rec.civilOffset.minutes / 1440
    const REASON = 'the cycles need 70 days of ephemeris on each side of the instant'
    // the start, on Tokyo's local mean time (UT + 9:18:46): PA2_FIRST is 10:27:53.2 there, so the clock's first whole
    // minute at or after it is 10:28, which is asked, and the minute before is not
    const start = pa2OutWords(INSTANT_MIN, tokyo)
    expect(start).toEqual({ full: `Kṣaya and vṛddhi are computed from 1800-03-12 10:28 UTC+09:18:46: ${REASON}`, short: 'Kṣaya and vṛddhi: computed from 1800-03-12 10:28 UTC+09:18:46' })
    expect([lmt('1800-03-12T10:27:00Z'), lmt('1800-03-12T10:28:00Z')].map(pa2Askable)).toEqual([false, true])
    // the end, at Los Angeles: PA2_LAST is 16:49:55.2 PDT, so the last whole minute every instant of which is asked is
    // 16:48 (SCOPE C173(b)); 16:49 is asked only to 16:49:55.2. The same words at every instant past it
    const LA: ZoneSpec = { kind: 'iana', zone: 'America/Los_Angeles', label: 'America/Los_Angeles' }
    const la = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', LA, { countryCode: 'US' })
    const end = pa2OutWords(INSTANT_END - 1 / 1440, la)
    expect(end).toEqual({ full: `Kṣaya and vṛddhi are computed up to 2399-10-22 16:48 PDT: ${REASON}`, short: 'Kṣaya and vṛddhi: computed up to 2399-10-22 16:48 PDT' })
    expect(pa2OutWords(PA2_LAST + 1 / 1440, la)).toEqual(end)
    const ends = ['23:48:00', '23:48:59.999', '23:49:55', '23:49:56', '23:50:00'].map((x) => jdOf(`2399-10-22T${x}Z`))
    expect(ends.map(pa2Askable)).toEqual([true, true, true, false, false])
    // the third fix pass's verify: at 23:49:56 UT line 1 reads 16:49 PDT and PA2 is not asked, so the words name 16:48,
    // never the minute line 1 shows (the review's words named 16:49 there)
    const past = jdOf('2399-10-22T23:49:56Z')
    expect([pa2Askable(past), instantHead(past, false, la)[0]?.t]).toEqual([false, '2399-10-22 16:49 PDT'])
    expect(pa2OutWords(past, la)).toEqual(end)
    expect(end.full).not.toContain(instantHead(past, false, la)[0]!.t)
    // the start's mirror: the minute named is asked whole, the minute before is not (Tokyo 10:27:53.2 is PA2_FIRST)
    expect(start.full).not.toContain(instantHead(PA2_FIRST - 1 / 86_400, false, tokyo)[0]!.t)
    // under Devanagari numerals every figure is the display's, the words otherwise the Latin ones (IST: PA2_LAST is
    // 2399-10-23 05:19:55.2, so the words name 05:18)
    const iast = orrNames(DEFAULT_DISPLAY_SETTINGS, 'iast', IST, null)
    for (const t of [INSTANT_MIN, INSTANT_END - 1 / 1440]) {
      const hi = pa2OutWords(t, hiNames)
      expect(hi).toEqual({ full: toNumerals(pa2OutWords(t, iast).full, 'devanagari'), short: toNumerals(pa2OutWords(t, iast).short, 'devanagari') })
      expect(`${hi.full} ${hi.short}`).not.toMatch(/[0-9]/)
    }
    expect(pa2OutWords(INSTANT_END - 1 / 1440, hiNames).short).toBe('Kṣaya and vṛddhi: computed up to २३९९-१०-२३ ०५:१८ IST')
    // line 3: the short words at the card's 486 px, the full words their title, in the key ink; the full words where
    // they fit; line 4 empty; no stand-in of a request (nothing is computing or failed)
    const none = { pa1: false, pa2: false, day: false }
    const base: DayLinesIn = { t: INSTANT_MIN, isNow: false, pt: null, sky: null, cur: null, series: false, fl: null, near: [], askable: false, failed: none, n: tokyo, sunriseTitle: 'Sunrise', nearSecs: 60, fixed: null }
    const ls = dayLines(base)
    expect(pickLine(ls[2]!, { bare: false }, ROOM, measure)).toEqual([{ t: start.short, k: true, title: start.full }])
    expect(pickLine(ls[2]!, { bare: false }, lineWidth([{ t: start.full }], measure), measure)).toEqual([{ t: start.full, k: true }])
    expect([ls[3], standInOf(ls[2])]).toEqual([null, null])
    // its short form fits at 486 px at the end and under Devanagari numerals too
    for (const n of [la, hiNames]) {
      const l3 = dayLines({ ...base, t: INSTANT_END - 1 / 1440, n })[2]!
      expect(pickLine(l3, { bare: false }, ROOM, measure)?.[0]?.t).toBe(pa2OutWords(INSTANT_END - 1 / 1440, n).short)
    }
    // where PA2 is asked, line 3 is its own (pending here), never these words
    expect(standInOf(dayLines({ ...base, t: PA2_FIRST + 1 / 1440, askable: true })[2])).toBe('Pañcāṅga cycles: computing')
    // the spoken list says the full words in line 3's place (Orrery.tsx passes them as its stand-in), once
    const words = spokenLines({ head: 'Pañcāṅga at …', line1: 'Moved from now', sky: null, cur: null, fl: null, near: [], standIn: { line2: null, line3: start.full }, frame: 'Sky frame', janma: 'janma', noSunrise: null }, tokyo)
    expect(words.filter((w) => w === start.full)).toHaveLength(1)
  })

  it('the Year’s words outside PA3’s years set the years in the display’s numerals (SCOPE C163; IN-orrery §13.1; detail-QA round 2: `1800 to 2398` stayed Latin beside `१ February १८००`)', () => {
    expect(pa3OutWords(latin)).toEqual({ full: 'The amānta year is not computed: the instant lies outside the calendar years 1800 to 2398', short: 'No amānta year: the instant lies outside 1800 to 2398' })
    expect(pa3OutWords(hiNames)).toEqual({ full: 'The amānta year is not computed: the instant lies outside the calendar years १८०० to २३९८', short: 'No amānta year: the instant lies outside १८०० to २३९८' })
  })

  it('a ring’s current-cell target is described only by what its pointer words add, in the spoken list’s words: the Sun’s sign on the rāśi ring, the janma words on a janma nakṣatra, else nothing (IN-orrery §5; review 1 of wave 4: its `<title>` repeated the name in the label mode’s names and said `(bold)`)', () => {
    const janma = 'Janma nakṣatra: the Moon’s at birth, Ārdrā'
    expect(cellDescription('sign', 7, 7, [5], janma)).toBe('also the Sun’s sign')
    expect(cellDescription('sign', 8, 7, [5], janma)).toBe('')
    expect(cellDescription('nakshatra', 5, 7, [5], janma)).toBe(janma)
    expect(cellDescription('nakshatra', 6, 7, [5], janma)).toBe('')
    for (const r of ['tithi', 'yoga', 'karana'] as const) expect(cellDescription(r, 5, 5, [5], janma)).toBe('')
  })
})
