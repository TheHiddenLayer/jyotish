/**
 * U8a: the Vargas view's words and rows (model/vargaNames, model/vargaView).
 *
 * - Every method the engine can chart a varga with (engine `vargaMethod` over every settings variant) has a name, a
 *   tile caption, a rule and sources in words; no engine id and no "§" ever reaches the screen.
 * - The D60 names column is the engine's `chart.vargas.shashtiamsa[p].name` for the nine grahas, under both
 *   `natureSource` values (Phaladīpikā keeps the odd-sign order in even signs, so it is not the D60 deity).
 * - "Same sign as D1", the matrix and the Viṃśopaka rows are the engine's values, compared or truncated only;
 *   truncation keeps a score the engine's sum leaves a hair under its value (9.2 as 9.1999…) at that value.
 * - On a chart whose birth time is unknown, exactly the values the engine lists in `chart.indeterminate` are marked as
 *   varying; a chart with a known time marks nothing.
 * - Sources and rules use typographic quotes and apostrophes; the Viṃśopaka panel's words are IAST.
 * - Sources name their works in full, spelled as Settings' Technical disclosure spells them (model/sourceNames): never
 *   "BPHS 6.33" or "Narasimha Rao, Vedic Astrology 6.2.20", and Sanskrit titles in IAST (Praśna Mārga, Jagannātha Horā).
 * - The Aṃśa group column says "no group" for a count that makes none, never the Grade column's "Not graded".
 */
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult, PlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { AMSA_GROUP_NAMES, SHASHTIAMSA_NAMES, vargaDeity, vargaMethod, vargaSign, VARGA_DIVISIONS, vimshopakaGrade } from '@engine/vargas'
import {
  amsaGroupIast,
  amsaGroupName,
  deityIast,
  deityName,
  gradeName,
  methodInfo,
  methodName,
  methodTitle,
  VARGA_DEVA,
  VARGA_NAMES,
  VARGA_ORDER,
  vargaTitle,
} from '../../src/renderer/src/model/vargaNames'
import {
  amsaVaries,
  GRADE_BANDS,
  gradeBandsTitle,
  gradeText,
  gradeWords,
  horaHalves,
  horaMarks,
  markerLetters,
  matrixRows,
  NO_GROUP,
  NO_GROUP_TITLE,
  NODE_NO_GROUP_TITLE,
  NOT_GRADED,
  partVaries,
  pointWord,
  sameSignRows,
  scoreDayText,
  scoreRangeTitle,
  shashtiamsaRows,
  signVaries,
  truncFixed,
  UNDETERMINED_TITLE,
  VARGA_ROWS,
  vargaSign as vargaSignOf,
  variesOf,
  vimshopakaRows,
  weightsLabel,
  type DayRange,
  type HoraHalf,
  type MatrixCell,
  type MatrixRow,
} from '../../src/renderer/src/model/vargaView'
import { arrowPath, buildScene, sizeClass, TILE_EDGE } from '../../src/renderer/src/model/chartScene'
import { signAbbr } from '../../src/renderer/src/model/names'
import { interAny } from './fixtures/interAdvances'
import { sourcesText } from '../../src/renderer/src/model/settingsSearch'
import { ITEMS as VARGAS_SETTING_ITEMS } from '../../src/renderer/src/model/settingsMeta/vargas'
import { SHASHTIAMSA_SPELLED, VARIES_SR, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'
import { chartNote, chartTokenSet, degreeText, focusFlags, sortInCell, VARGA_IAST, type ChartTokenSet } from '../../src/renderer/src/model/labels'

initEphemeris(resolve('resources/ephe'))

/** The reference chart of DESIGN 08 (Ananya Rao, Chennai, 23 Aug 1987 04:52 IST). */
const ANANYA: ChartInput = {
  name: 'Ananya Rao',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: {
    name: 'Chennai',
    lat: 13.0878,
    lon: 80.2785,
    elevation: 6,
    tz: 'Asia/Kolkata',
  },
  timeMode: 'zone',
}
const chartWith = (patch: Parameters<typeof mergeCalcSettings>[0] = {}): ChartResult => computeChart(ANANYA, mergeCalcSettings(patch))

/**
 * A Viṃśopaka score the view shows as changing over the birth day (IN-strata §4): a range (`9.15–14.00`) or none known
 * (`undetermined`). The view reads its marks from the day (`vimshopakaDay`), as the strata do, not from a flag of its own.
 */
const scoreMoves = (d: DayRange | null): boolean => d === null || d.lo < d.hi
/** A grade the view shows as changing over the birth day: several grades, or none known. */
const gradeMoves = (g: readonly string[] | null): boolean => g === null || g.length > 1

/** Truncation done on the decimal text of the value at 12 significant digits (independent of truncFixed). */
const truncText = (x: number, dec: number): string => {
  const [i = '0', f = ''] = Math.abs(Number(x.toPrecision(12)))
    .toString()
    .split('.')
  return `${x < 0 ? '-' : ''}${i}${dec ? `.${f.padEnd(dec, '0').slice(0, dec)}` : ''}`
}

/** An engine id or a developer string: camelCase, a run of capitals with underscores, a section sign. */
const RAW = /\b[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|§/
const ENGINE_IDS = [
  'parashara',
  'parivritti',
  'pvrEvenReverse',
  'kashinatha',
  'suprajarama',
  'jagannatha',
  'somanatha',
  'fromAries',
  'pvr',
  'navaNavamsa',
  'd9ThenD12',
  'd12ThenD9',
  'd12ThenD12',
  'ownSignForward',
]

/** Every (varga, method) pair the engine can produce: each settings variant, with and without the parivṛtti override. */
function enginePairs(): [VargaKey, string][] {
  const base = mergeCalcSettings({}).vargas
  const out = new Map<string, [VargaKey, string]>()
  const d2s = ['parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama'] as const
  const d3s = ['parashara', 'jagannatha', 'parivritti', 'somanatha'] as const
  const d60s = ['sign', 'aries'] as const
  const d108s = ['d9ThenD12', 'd12ThenD9', 'parivritti'] as const
  const d144s = ['d12ThenD12', 'parivritti'] as const
  for (const d2 of d2s)
    for (const d3 of d3s)
      for (const countFrom of d60s)
        for (const d108 of d108s)
          for (const d144 of d144s)
            for (const over of [false, true]) {
              const vs: CalcSettings['vargas'] = {
                ...base,
                d2: { method: d2 },
                d3: { method: d3 },
                d60: { countFrom },
                d108: { method: d108 },
                d144: { method: d144 },
                parivrittiOverride: over ? VARGA_ORDER.filter((k) => k !== 'D1') : [],
              }
              for (const k of VARGA_ORDER) {
                const m = vargaMethod(k, vs).method
                out.set(`${k}:${m}`, [k, m])
              }
            }
  return [...out.values()]
}

describe('varga names and method words (model/vargaNames)', () => {
  it('names every varga in IAST with the anusvāra ṃ, and in Devanagari', () => {
    expect(VARGA_ORDER).toEqual([...SHODASHAVARGA_KEYS, 'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150'])
    for (const k of VARGA_ORDER) {
      expect(VARGA_NAMES[k], k).toMatch(/\S/)
      expect(VARGA_NAMES[k], k).not.toMatch(/ṁ|aṁ|ams|amsa/)
      expect(VARGA_DEVA[k], k).toMatch(/[ऀ-ॿ]/)
    }
    expect(vargaTitle('D9')).toBe('D9 Navāṃśa')
    expect(vargaTitle('D60')).toBe('D60 Ṣaṣṭyaṃśa')
  })

  it('describes every method the engine can chart with, in words: no raw id, no "§", never "Other method"', () => {
    const pairs = enginePairs()
    // the engine's method ids all occur
    expect(new Set(pairs.map(([, m]) => m))).toEqual(new Set(ENGINE_IDS))
    for (const [k, m] of pairs) {
      const info = methodInfo(k, m)
      const where = `${k} ${m}`
      for (const t of [info.name, info.caption, info.rule, info.sources, methodTitle(k, m)]) {
        expect(t, where).toMatch(/\S/)
        expect(t, where).not.toMatch(RAW)
        for (const id of ENGINE_IDS) expect(t.split(/[^A-Za-z0-9]+/), `${where}: "${t}"`).not.toContain(id)
      }
      expect(info.name, where).not.toBe('Other method')
      // a tile header holds key, name and caption in 202 px: captions stay short
      expect(info.caption.length, `${where}: "${info.caption}"`).toBeLessThanOrEqual(22)
    }
    for (const id of ENGINE_IDS) expect(methodName(id), id).not.toBe('Other method')
    expect(methodName('someFutureMethod')).toBe('Other method')
  })

  it('captions the sixteen as DESIGN 08 does under the Parāśara scheme', () => {
    const want: Partial<Record<VargaKey, string>> = {
      // Updated: the D1 caption is the chart headings' note (labels RASI_CHART_NOTE, `whole sign`, pinned in labels.test),
      // so one D1 rule has one wording on every screen; DESIGN 08's `sign` was the earlier heading note
      D1: 'whole sign',
      D2: 'Su/Mo halves',
      D3: '1·5·9',
      D4: 'kendras',
      D7: 'odd self · even 7th',
      // Updated (U8a coh): IAST `cara` (c is च; `ch` is छ), as the chart headings (labels VARGA_IAST, cross-pinned below
      // and in labels.test) and the Daśā / Jaimini "Cara" spell it; DESIGN 08's `chara` was English-style romanisation
      D9: 'cara · sthira · dvi',
      D10: 'odd self · even 9th',
      D12: 'from sign',
      D16: 'Ar · Le · Sg',
      D20: 'Ar · Sg · Le',
      D24: 'Le · Cn',
      D27: 'Ar · Cn · Li · Cp',
      D30: 'unequal',
      D40: 'Ar · Li',
      D45: 'Ar · Le · Sg',
      D60: 'from sign',
    }
    for (const k of SHODASHAVARGA_KEYS) {
      expect(methodInfo(k, 'parashara').caption, k).toBe(want[k])
      expect(methodInfo(k, 'parashara').status, k).toBe('classical')
      // Updated (U8a cf1): BPHS ch. 6 is still the first source, now named in full as Settings names it
      expect(methodInfo(k, 'parashara').sources, k).toMatch(/^Bṛhat Parāśara Horā Śāstra 6\./)
    }
  })

  it('one wording per rule (QA coh): a Parāśara tile caption is the chart headings’ note, in IAST (no English ch / sh)', () => {
    // the Vargas tile, the Overview slot and the Kārakāṃśa D9 heading all word the rule as labels' VARGA_IAST note
    const chart = chartWith()
    for (const k of SHODASHAVARGA_KEYS) {
      const caption = methodInfo(k, 'parashara').caption
      expect(caption, k).toBe(VARGA_IAST[k].note)
      expect(caption, k).not.toMatch(/ch|sh/i)
      if (chart.vargas.charts[k]?.method === 'parashara') expect(chartNote(chart, k, 'lagna', methodInfo).text, k).toBe(caption)
    }
    expect(chartNote(chart, 'D9', 'lagna', methodInfo).full).toBe('Parāśara · cara · sthira · dvi')
  })
})

describe('Vargas view rows (model/vargaView) against the engine', () => {
  const chart = chartWith()

  it('the D60 names column is the engine Ṣaṣṭyaṃśa name of the nine grahas, under both nature sources', () => {
    for (const natureSource of ['santhanam', 'phaladeepika'] as const) {
      const c = chartWith({ vargas: { shashtiamsa: { natureSource } } })
      const rows = shashtiamsaRows(c)
      const byPoint = new Map(rows.map((r) => [r.point, r]))
      for (const p of PLANET_IDS) {
        const e = c.vargas.shashtiamsa[p]
        expect(e, `${natureSource} ${p}`).toBeDefined()
        const part0 = c.vargas.charts.D60?.positions[p]?.part
        expect(part0, `${natureSource} ${p}`).toBeDefined()
        expect(byPoint.get(p), `${natureSource} ${p}`).toEqual({
          point: p,
          part: (part0 ?? NaN) + 1,
          number: e?.number,
          name: deityName('D60', e?.name ?? ''),
          deva: SHASHTIAMSA_SPELLED[(e?.number ?? 0) - 1]?.deva,
          nature: e?.nature,
          varies: false,
          natureVaries: false,
          partVaries: false,
        })
        // the Devanagari is the same aṃśa's (QA f1 item 6: the D60 dialog under Devanagari labels): the spelled list's
        // IAST at the engine's number is the row's IAST name
        expect(SHASHTIAMSA_SPELLED[(e?.number ?? 0) - 1]?.iast, `${natureSource} ${p}`).toBe(byPoint.get(p)?.name)
      }
      expect(rows.filter((r) => r.point !== 'As').length, natureSource).toBe(9)
      for (const r of rows) {
        expect(r.part, `${natureSource} ${r.point}`).toBeGreaterThanOrEqual(1)
        expect(r.part, `${natureSource} ${r.point}`).toBeLessThanOrEqual(60)
        // Phaladīpikā numbers every sign forward; Santhanam reverses the even signs (the part is the same either way).
        if (natureSource === 'phaladeepika') expect(r.number, r.point).toBe(r.part)
        else expect([r.part, 61 - (r.part ?? 0)], r.point).toContain(r.number)
      }
    }
    // The enlarged D60's Part column is the part of the sign, not the list number: in an even sign they differ.
    expect(shashtiamsaRows(chartWith()).some((r) => r.part !== r.number)).toBe(true)
    // The sources disagree in even signs, so the column must follow the setting (not the D60 deity, which is fixed).
    const s = shashtiamsaRows(chartWith({ vargas: { shashtiamsa: { natureSource: 'santhanam' } } }))
    const p = shashtiamsaRows(chartWith({ vargas: { shashtiamsa: { natureSource: 'phaladeepika' } } }))
    expect(s.some((r, i) => r.name !== p[i]?.name)).toBe(true)
  })

  it('same sign as D1: one row per point (Lagna first), a dot per varga of the sixteen, D1 always counted', () => {
    const rows = sameSignRows(chart)
    expect(rows.map((r) => r.point)).toEqual(VARGA_ROWS)
    for (const r of rows) {
      const d1 = chart.vargas.charts.D1?.positions[r.point]?.sign
      expect(r.same).toEqual(SHODASHAVARGA_KEYS.map((k) => chart.vargas.charts[k]?.positions[r.point]?.sign === d1))
      // D9 is the engine's own comparison (vargas.vargottama, D9 by default)
      expect(r.same[SHODASHAVARGA_KEYS.indexOf('D9')], r.point).toBe(chart.vargas.vargottama.D9?.[r.point])
      expect(r.count).toBe(r.same.filter(Boolean).length)
      expect(r.same[0], r.point).toBe(true)
      expect(r.count).toBeGreaterThanOrEqual(1)
      expect(r.count).toBeLessThanOrEqual(16)
    }
  })

  it('the matrix: ten rows by the sixteen vargas, signs and arrows from the engine, D1 never outlined', () => {
    const rows = matrixRows(chart, DEFAULT_DISPLAY_SETTINGS)
    expect(rows.length).toBe(10)
    for (const r of rows) {
      expect(r.cells.map((c) => c.varga)).toEqual(SHODASHAVARGA_KEYS)
      for (const c of r.cells) {
        const pos = chart.vargas.charts[c.varga]?.positions[r.point]
        expect(c.sign).toBe(pos?.sign)
        if (c.varga === 'D1') expect(c.sameAsD1).toBe(false)
        else expect(c.sameAsD1).toBe(pos?.sign === chart.vargas.charts.D1?.positions[r.point]?.sign)
        if (r.point === 'As') expect(c.arrow).toBeNull()
        else if (c.varga !== 'D1' && c.arrow) expect(c.arrow === 'up' ? pos?.dignity?.inExaltSign : pos?.dignity?.inDebilSign).toBe(true)
      }
      if (r.point === 'As') expect(r.vimshopaka).toBeNull()
    }
    // markers off: no arrows anywhere
    const off = matrixRows(chart, {
      ...DEFAULT_DISPLAY_SETTINGS,
      markers: { ...DEFAULT_DISPLAY_SETTINGS.markers, exaltDebil: false },
    })
    expect(off.flatMap((r) => r.cells).every((c) => c.arrow === null)).toBe(true)
  })

  it('Viṃśopaka rows: the engine score truncated to 2 places (never rounded up), the day the record’s alone, grades in words', () => {
    for (const scheme of ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as const) {
      const rows = vimshopakaRows(chart, scheme)
      expect(
        rows.map((r) => r.planet),
        scheme,
      ).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'])
      for (const r of rows) {
        const e = chart.vargas.vimshopaka[scheme][r.planet]
        expect(r.score).toBe(e?.score)
        expect(r.day).toEqual({ lo: e?.score, hi: e?.score })
        expect(scoreDayText(r.day)).toBe(truncText(e?.score ?? NaN, 2))
        expect(scoreDayText(r.day)).toMatch(/^\d{1,2}\.\d\d$/)
        expect(r.grades).toEqual([e?.grade])
        expect(r.grade).not.toMatch(RAW)
        const g = chart.vargas.amsaGroups[scheme][r.planet as 'Su']
        expect(r.group).toEqual(g ? { count: g.goodCount, name: g.name === null ? null : amsaGroupName(g.name) } : null)
      }
    }
    const withNodes = vimshopakaRows(chartWith({ vargas: { vimshopaka: { includeNodes: true } } }), 'shodasavarga')
    expect(withNodes.map((r) => r.planet)).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
    expect(withNodes.find((r) => r.planet === 'Ra')?.group).toBeNull()
  })

  it('truncates to the shown places, never rounding up, and keeps a value its float sits a hair under', () => {
    // 9.2 = 368/40, a Viṃśopaka score; its nearest double is 9.19999…, which a bare floor of x × 100 shows as 9.19
    expect(truncFixed(368 / 40, 2)).toBe('9.20')
    expect(truncFixed(9.2, 2)).toBe('9.20')
    expect(truncFixed(7.749999999999998, 2)).toBe('7.75')
    expect(truncFixed(799 / 40, 2)).toBe('19.97')
    expect(truncFixed(1.999, 2)).toBe('1.99')
    expect(truncFixed(0.0049, 2)).toBe('0.00')
    expect(truncFixed(20, 2)).toBe('20.00')
    expect(truncFixed(3.0749999, 3)).toBe('3.074')
    expect(truncFixed(0.1 + 0.2, 1)).toBe('0.3')
    expect(truncFixed(5, 0)).toBe('5')
    for (let k = 0; k <= 800; k++) expect(truncFixed(k / 40, 2), `${k}/40`).toBe(truncText(k / 40, 2))
  })

  it('grade words: the bphs4 keys in words, the santhanam8 names in IAST, never an id ("Not graded" for a key it does not know)', () => {
    expect(gradeWords('notAuspicious')).toBe('Not auspicious')
    expect(gradeWords('whollyFavourable')).toBe('Wholly favourable')
    expect(gradeWords('Atipoorna')).toBe('Atipūrṇa')
    expect(gradeWords('Swalpa')).toBe('Svalpa')
    expect(gradeWords('someNewKey')).toBe('Not graded')
    expect(NOT_GRADED).toBe('Not graded')
    // the Aṃśa group column has its own words: a count of good vargas too small for a group is "no group"
    expect(NO_GROUP).toBe('no group')
    expect(NO_GROUP).not.toBe(NOT_GRADED)
    expect(NO_GROUP_TITLE).toBe('Fewer than two good vargas: no aṃśa group')
    expect(NODE_NO_GROUP_TITLE).toMatch(/seven grahas/)
    // the language of the words, for lang= on the cell
    expect(gradeText('someGood')).toEqual({ text: 'Some good effects', lang: 'en' })
    expect(gradeText('Atimadhya')).toEqual({ text: 'Atimadhya', lang: 'sa' })
    expect(gradeText('Heena')).toEqual({ text: 'Hīna', lang: 'sa' })
    expect(gradeText('someNewKey')).toEqual({ text: 'Not graded', lang: 'en' })
    const s8 = vimshopakaRows(chartWith({ vargas: { vimshopaka: { grading: 'santhanam8' } } }), 'shodasavarga')
    for (const r of s8) expect(r.grade).toMatch(/^(Atipūrṇa|Pūrṇa|Atimadhya|Madhya|Svalpa|Atisvalpa|Hīna|Atihīna)$/)
  })

  // Final nit (Wave 2A): the third BPHS grade read “Mediocre”, worse in today's English than the “Some good effects” below
  // it, so the four bands lost their order. BPHS 7.26–27's sense is the middle grade (R. Santhanam's “mediocre” in its
  // older meaning): “Middling”; the Grade column's title lists every band lowest first, each bound checked here against
  // the engine's own grading, so the title cannot drift from what the cells show.
  it('the BPHS grades read in order (“Middling” between “Some good effects” and “Wholly favourable”); the bands title is the engine’s', () => {
    expect(gradeText('mediocre')).toEqual({ text: 'Middling', lang: 'en' })
    expect(GRADE_BANDS.bphs4.map((b) => gradeWords(b.grade))).toEqual(['Not auspicious', 'Some good effects', 'Middling', 'Wholly favourable'])
    expect(gradeBandsTitle('bphs4')).toBe(
      'Grades of BPHS 7.26–27, lowest first: Not auspicious under 5 · Some good effects 5 to under 10 · Middling 10 to 15 · Wholly favourable over 15',
    )
    expect(gradeBandsTitle('santhanam8')).toBe(
      'Grades of BPHS 7.30–32 on R. Santhanam’s bands, lowest first: Atihīna under 2.5 · Hīna 2.5 to under 5 · Atisvalpa 5 to under 7.5 · ' +
        'Svalpa 7.5 to under 10 · Madhya 10 to under 12.5 · Atimadhya 12.5 to under 15 · Pūrṇa 15 to under 17.5 · Atipūrṇa 17.5 and over',
    )
    const eps = 1e-6
    for (const grading of ['bphs4', 'santhanam8'] as const) {
      const bands = GRADE_BANDS[grading]
      bands.forEach((b, n) => {
        // contiguous and ascending: each band starts where the one before it ends, the bound in exactly one of the two
        const prev = bands[n - 1]
        if (prev) {
          expect(b.lo?.at, `${grading} ${b.grade} starts where ${prev.grade} ends`).toBe(prev.hi?.at)
          expect(b.lo?.incl, `${grading} ${b.grade}: the bound in exactly one band`).toBe(!prev.hi?.incl)
        }
        // every bound and both sides of it graded as the band says, by the engine
        if (b.lo) {
          expect(vimshopakaGrade(b.lo.at + eps, grading), `${grading} ${b.lo.at}+`).toBe(b.grade)
          if (b.lo.incl) expect(vimshopakaGrade(b.lo.at, grading), `${grading} ${b.lo.at}`).toBe(b.grade)
        }
        if (b.hi) {
          expect(vimshopakaGrade(b.hi.at - eps, grading), `${grading} ${b.hi.at}-`).toBe(b.grade)
          if (b.hi.incl) expect(vimshopakaGrade(b.hi.at, grading), `${grading} ${b.hi.at}`).toBe(b.grade)
        }
      })
      expect(vimshopakaGrade(0, grading)).toBe(bands[0]?.grade)
      expect(vimshopakaGrade(20, grading)).toBe(bands.at(-1)?.grade)
    }
  })

  it('the weights note names whose weights a scheme uses (the Saptavarga ones are disputed), as Settings names them', () => {
    expect(weightsLabel('shodasavarga', 'santhanamTable')).toBe('Parāśara weights')
    // QA f1 item 8: the note said “Santhanam’s weights” and Settings “Santhanam’s table” for one setting value; the note
    // now names the option as Settings does, plus “weights”
    expect(weightsLabel('saptavarga', 'santhanamTable')).toBe('Santhanam’s table weights')
    expect(weightsLabel('saptavarga', 'chapter6Order')).toBe('BPHS ch. 6 order weights')
    const opts = VARGAS_SETTING_ITEMS.find((m) => m.technical.key === 'vargas.vimshopaka.saptavargaWeights')?.options ?? []
    expect(opts.map((o) => o.value)).toEqual(['santhanamTable', 'chapter6Order'])
    for (const o of opts) expect(weightsLabel('saptavarga', o.value as 'santhanamTable' | 'chapter6Order')).toBe(`${o.label} weights`)
  })

  it('a row is named in the view’s sentences by its English name, Rāhu and Ketu by their IAST (ruling 14)', () => {
    expect(VARGA_ROWS.map(pointWord)).toEqual(['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rāhu', 'Ketu'])
  })
})

/**
 * Every Viṃśopaka score, grade and amśa group of a birth date, swept with a known time every 5 minutes from 00:00 to
 * 23:55: which ones the day moves. The oracle for "varies" marks is the engine's own values at other times, never the
 * keys.
 */
function sweepDay(input: ChartInput, patch: Parameters<typeof mergeCalcSettings>[0] = {}): { score: Set<string>; grade: Set<string>; group: Set<string> } {
  const seen = new Map<string, Set<string>>()
  const add = (k: string, v: string): void => {
    seen.set(k, (seen.get(k) ?? new Set()).add(v))
  }
  for (let m = 0; m < 24 * 60; m += 5) {
    const c = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour: Math.floor(m / 60), minute: m % 60, second: 0 } }, mergeCalcSettings(patch))
    for (const [scheme, t] of Object.entries(c.vargas.vimshopaka)) {
      for (const [p, v] of Object.entries(t)) {
        add(`score ${scheme} ${p}`, v.score.toFixed(9))
        add(`grade ${scheme} ${p}`, String(v.grade))
      }
    }
    for (const [scheme, t] of Object.entries(c.vargas.amsaGroups)) for (const [p, v] of Object.entries(t)) add(`group ${scheme} ${p}`, `${v.goodCount} ${String(v.name)}`)
  }
  const moving = (kind: string): Set<string> => new Set([...seen].filter(([k, v]) => k.startsWith(kind) && v.size > 1).map(([k]) => k.slice(kind.length + 1)))
  return { score: moving('score'), grade: moving('grade'), group: moving('group') }
}

describe('Vargas view on a chart whose birth time is unknown (chart.indeterminate)', () => {
  const known = chartWith()
  const ut = computeChart({ ...ANANYA, timeKnown: false }, mergeCalcSettings({}))
  const keys = new Set(ut.indeterminate ?? [])
  // The D1 exaltation key's two vectors (IR-BT §10.5, unknown-time UT-7.2 `dignity.<P>.exalted`; SCOPE C98, C127), each
  // at Chennai with the time unknown. EX-D-01, 6 Mar 1987: the Moon, Ta 1.75° → 13.94°, is exalted until Ta 3° at
  // 02:25:58 IST and in mūlatrikoṇa at the working noon, the third arrow case. 16 Sep 1987: Mercury, Vi 18.99° → 20.46°,
  // is in mūlatrikoṇa and then its own sign, never exalted: `vargas.D1.Me.dignity` is listed and the exaltation key not
  const unknownOn = (month: number, day: number): ChartResult =>
    computeChart({ ...ANANYA, dateTime: { year: 1987, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }, mergeCalcSettings({}))
  const exD01 = unknownOn(3, 6)
  const exD02 = unknownOn(9, 16)

  it('a chart with a known time marks nothing', () => {
    expect(known.indeterminate).toBeUndefined()
    expect(variesOf(known).any).toBe(false)
    expect(matrixRows(known, DEFAULT_DISPLAY_SETTINGS).some((r) => (r.vimshopaka !== null && scoreMoves(r.vimshopakaDay)) || r.cells.some((c) => c.varies))).toBe(false)
    expect(sameSignRows(known).some((r) => r.countVaries || r.varies.some(Boolean))).toBe(false)
    expect(vimshopakaRows(known, 'shodasavarga').some((r) => scoreMoves(r.day) || gradeMoves(r.grades) || r.groupVaries)).toBe(false)
    expect(shashtiamsaRows(known).some((r) => r.varies || r.natureVaries || r.partVaries)).toBe(false)
  })

  // Updated (U8a cf3): this marked a cell whenever its dignity key varied, but the cell shows only the sign and the
  // exalted / debilitated arrow, and `vargas.<K>.<P>.dignity` also moves with the relation to the sign's lord, which the
  // cell does not show (QA: the Moon in Aquarius all day on 1980-03-15 was marked "varies" in D1 while the D1 tile left
  // it plain). The requirement is now what the cell shows: its sign, the D1 sign it is compared with, its arrow.
  // Updated (U8a Wave 2A close, ruling W8): each fact on its own, and the sign by the engine's sign-only key
  // (`vargas.<K>.<P>.sign`): `vargas.<K>.<P>` is the sign and the part, and marked Saturn's D2 and D24 Cancer, which the
  // e2e day never moves (QA). The outline reads the engine's own comparison where it made one (D9 by default). An
  // engine that lists no sign-only key leaves the sign on the sign-and-part key (never a missed mark; the next test).
  it('the matrix marks each fact of a cell on its own: its sign (sign-only key), its outline, its arrow', () => {
    expect(variesOf(ut).any).toBe(true)
    const keyed = [...keys].some((x) => /^vargas\.D\d+\.[A-Za-z]+\.sign$/.test(x))
    expect(variesOf(ut).signKeyed).toBe(keyed)
    const rows = matrixRows(ut, DEFAULT_DISPLAY_SETTINGS)
    let marked = 0
    let plain = 0
    let heldOutlines = 0
    let openRings = 0
    for (const r of rows) {
      const d1 = keys.has(`vargas.D1.${r.point}`)
      const d1Sign = ut.vargas.charts.D1?.positions[r.point]?.sign
      for (const c of r.cells) {
        const sign = c.varga === 'D1' ? d1 : keys.has(`vargas.${c.varga}.${r.point}${keyed ? '.sign' : ''}`)
        // the D1 arrow alone can change inside the exaltation sign (the D1 partition); a varga's arrow is its sign's.
        // Updated (S9 close-out, SCOPE C98): by the exaltation's own key, `dignity.<P>.exalted` (IR-BT §6.3), on an arrow
        // the markers draw (a node's only with `nodesDignity`). It read `vargas.D1.<P>.dignity` inside the exaltation
        // sign, a key that also moves between two labels short of exaltation (16 Sep 1987, below: Mercury, never exalted)
        const drawn = DEFAULT_DISPLAY_SETTINGS.markers.exaltDebil && (!(r.point === 'Ra' || r.point === 'Ke') || DEFAULT_DISPLAY_SETTINGS.markers.nodesDignity)
        const arrow = !sign && c.varga === 'D1' && r.point !== 'As' && drawn && keys.has(`dignity.${r.point}.exalted`)
        // Updated (Wave 2A residue, ruling W14): the engine's comparison over the day for every varga (`.sameAsD1`), no
        // longer "the D1 sign open" outside the vargas it compares (which marked Saturn's D2, D10 and D24 on 1980-03-15)
        // Updated (Wave 2A residue round 2, QA, rulings W14 and W8): the ring is a shown fact. An open sign that is the
        // D1 sign at the working moment draws a ring, and its open comparison marks that ring (a solid ring stood over
        // the open signs of As D3, D4, D7 and Mo D3, D30 on 1980-03-15, drawn hollow on the Same-sign card); an open
        // sign that is not the D1 sign draws none, and its sign's mark covers it.
        const ringNow = c.varga !== 'D1' && d1Sign !== undefined && ut.vargas.charts[c.varga]?.positions[r.point]?.sign === d1Sign
        const compared = c.varga !== 'D1' && (keys.has(`vargas.${c.varga}.${r.point}.sameAsD1`) || keys.has(`vargas.vargottama.${c.varga}.${r.point}`))
        const outline = compared && (!sign || ringNow)
        expect([c.signVaries, c.outlineVaries, c.arrowVaries], `${r.point} ${c.varga}`).toEqual([sign, outline, arrow])
        expect(c.varies, `${r.point} ${c.varga}`).toBe(sign || outline || arrow)
        expect(c.sameAsD1, `${r.point} ${c.varga}`).toBe(ringNow)
        if (c.outlineVaries && !c.signVaries) heldOutlines++
        if (c.outlineVaries && c.signVaries) openRings++
        if (c.varies) marked++
        else plain++
      }
      const scored = r.point !== 'As' && ut.vargas.vimshopaka.shodasavarga[r.point] !== undefined
      // Updated (U8a f3): per graha, from the engine's keys of the vargas the score is made of (was: the coarse key).
      // Updated (Wave 2A f2): the engine's own per-graha key for the score (unknown-time UT-7.2), now that it lists them
      expect(scored && scoreMoves(r.vimshopakaDay), r.point).toBe(scored && keys.has(`vargas.vimshopaka.shodasavarga.${r.point}`))
      expect(r.vimshopaka === null, r.point).toBe(!scored)
    }
    // the Lagna's every varga sign varies; some graha signs that day do not
    expect(rows[0]?.cells.every((c) => c.signVaries)).toBe(true)
    expect(marked).toBeGreaterThan(16)
    expect(plain).toBeGreaterThan(0)
    // the sign-and-part key is open whenever the D1 sign is (a D1 sign's edge is a part's edge in every varga), so an
    // outline varies on a fixed sign only by the sign-only key (the e2e chart's Saturn, below, has one)
    if (!keyed) expect(heldOutlines).toBe(0)
    // the Lagna's comparison is open in every varga (UT-7.2 "always flagged"), so each varga whose Lagna sign is its D1
    // sign at the working moment draws a dotted ring over the open sign
    expect(openRings).toBeGreaterThan(0)
  })

  it('the D1 cell reads its exaltation key alone: the Moon on 6 Mar 1987 draws the open ↑ with no arrow at noon, Mercury on 16 Sep 1987 nothing (SCOPE C98)', () => {
    const d1Cell = (chart: ChartResult, p: PlanetId): MatrixCell => matrixRows(chart, DEFAULT_DISPLAY_SETTINGS).find((r) => r.point === p)!.cells.find((c) => c.varga === 'D1')!
    const k01 = new Set(exD01.indeterminate)
    const k02 = new Set(exD02.indeterminate)
    expect([k01.has('dignity.Mo.exalted'), k01.has('bodies.Mo.sign'), exD01.dignity.dignity.Mo]).toEqual([true, false, 'moolatrikona'])
    expect([k02.has('vargas.D1.Me.dignity'), k02.has('dignity.Me.exalted'), exD02.dignity.dignity.Me]).toEqual([true, false, 'moolatrikona'])
    const mo = d1Cell(exD01, 'Mo')
    expect([mo.signVaries, mo.arrow, mo.arrowVaries, mo.varies]).toEqual([false, null, true, true])
    const me = d1Cell(exD02, 'Me')
    expect([me.signVaries, me.arrow, me.arrowVaries, me.varies]).toEqual([false, null, false, false])
    // every D1 cell of both days: the arrow varies exactly where the sign holds and the engine lists the key
    for (const chart of [exD01, exD02]) {
      const k = new Set(chart.indeterminate)
      for (const r of matrixRows(chart, DEFAULT_DISPLAY_SETTINGS)) {
        const c = r.cells.find((x) => x.varga === 'D1')!
        const drawn = r.point !== 'As' && (!(r.point === 'Ra' || r.point === 'Ke') || DEFAULT_DISPLAY_SETTINGS.markers.nodesDignity)
        expect(c.arrowVaries, `${chart.input.dateTime.month} ${r.point}`).toBe(!c.signVaries && drawn && k.has(`dignity.${r.point}.exalted`))
      }
    }
  })

  it('the matrix says and draws each fact it marks: the cell class and the spoken words agree with the cell, fact by fact', async () => {
    const VARGA_MATRIX = '../../src/renderer/src/views/VargaMatrix' + '.tsx'
    const STATE = '../../src/renderer/src/state' + '.tsx'
    type El = ReturnType<typeof createElement>
    const { VargaMatrix } = (await import(/* @vite-ignore */ VARGA_MATRIX)) as { VargaMatrix: (p: { chart: ChartResult; onOpen: (v: string) => void }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    // the real keys, then each fact forced on its own: Saturn's D2 sign (the sign-only key), its D9 outline (the
    // vargottama row's key) and its D10 outline (the comparison key every varga has, `.sameAsD1`), and every point's D1
    // arrow inside its exaltation sign
    const forced: ChartResult = {
      ...ut,
      indeterminate: [...(ut.indeterminate ?? []), 'vargas.D2.As.sign', 'vargas.D2.Sa.sign', 'vargas.vargottama.D9.Sa', 'vargas.D10.Sa.sameAsD1'],
    }
    for (const chart of [ut, forced, exD01, exD02]) {
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(VargaMatrix, { chart, onOpen: () => undefined }),
        }),
      )
      const tds = [...html.matchAll(/<td data-rc="(\d+)-(\d+)" data-varga="[^"]*" class="([^"]*)"[^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/td>/g)]
      const rows = matrixRows(chart, DEFAULT_DISPLAY_SETTINGS)
      expect(tds.length).toBe(rows.length * 16)
      for (const [, r, c, klass, said, inner] of tds) {
        const cls = klass ?? ''
        const label = said ?? ''
        const cell = rows[Number(r)]!.cells[Number(c)]!
        const at = `${rows[Number(r)]!.point} ${cell.varga}: ${label}`
        // Wave 2A residue round 2 (ruling W16): every dotted mark carries the unknown-time title, the sign box's for its
        // rule and its ring, the arrow's holder for the arrow's rule; a cell with nothing open carries none
        const title = VARIES_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const signTitled = new RegExp(`class="vm-s[^"]*"[^>]*title="${title}"`).test(inner ?? '')
        const arrowTitled = new RegExp(`class="vm-at" title="${title}"`).test(inner ?? '')
        expect(signTitled, at).toBe(cell.signVaries || cell.outlineVaries)
        // Updated (S9 close-out, SCOPE C98): the third case (no arrow at the working moment while the day decides one,
        // EX-D-01's Moon) draws its open arrow in the titled holder too (vargaView `drawnArrow`); this asked a working
        // moment's arrow as well, which held only while the file's charts had no such cell
        expect(arrowTitled, at).toBe(cell.arrowVaries)
        if (!cell.varies) expect(inner, at).not.toMatch(/title=/)
        expect(cls.split(' ').includes('varies'), at).toBe(cell.signVaries)
        expect(cls.split(' ').includes('ovar'), at).toBe(cell.outlineVaries)
        expect(cls.split(' ').includes('avar'), at).toBe(cell.arrowVaries)
        expect(/, sign varies with birth time(,|$)/.test(label), at).toBe(cell.signVaries)
        // the same-sign ring in the tradition's word on the D9 and in `the D1 sign` elsewhere (ruling W17, vargaView
        // `sameWords`): never the other varga's words
        const ring = cell.varga === 'D9'
          ? /, vargottama \(varies with birth time\)|, whether it is vargottama varies with birth time/
          : /, same sign as D1 \(varies with birth time\)|, whether it is the D1 sign varies with birth time/
        expect(ring.test(label), at).toBe(cell.outlineVaries)
        expect(label, at).not.toMatch(cell.varga === 'D9' ? /same sign as D1|the D1 sign/ : /vargottama/)
        // SCOPE C107 (U8 §3): an arrow drawn on a sign the day decides says its word with the mark, as one that varies on
        // a fixed sign; the plain `exalted` after `sign varies` stated the working moment's dignity as known (R-K)
        expect(/, (exalted|debilitated) \(varies with birth time\)|, whether it is exalted varies with birth time/.test(label), at).toBe(cell.arrowVaries || (cell.signVaries && cell.arrow !== null))
        // a fixed fact is never said to vary
        if (!cell.varies) expect(label, at).not.toMatch(/varies/)
      }
      // the Viṃśopaka column (ruling C7): an unscored point is the dash; a score the day changes is VA2's day range, or
      // `undetermined` in the shared mark where no range is known; a score that holds is the score alone. Never the
      // working moment's score under a varies mark, and the td itself carries no mark of its own
      const vims = [...html.matchAll(/<td class="([^"]*vm-vim[^"]*)">(.*?)<\/td>/g)]
      expect(vims.length).toBe(rows.length)
      vims.forEach(([, klass, inner], i) => {
        const row = rows[i]!
        const day = row.vimshopakaDay
        expect(klass, row.point).toBe('num vm-vim')
        if (row.vimshopaka === null) expect(inner, row.point).toContain('class="vm-none"')
        else if (day === null) expect(inner?.startsWith(`<span class="vg-varies vy" title="${UNDETERMINED_TITLE}">undetermined</span>`), row.point).toBe(true)
        else if (day.lo < day.hi) {
          expect(inner?.startsWith(`<span class="vg-rng" title="${scoreRangeTitle(day)}">`), row.point).toBe(true)
          expect(inner, row.point).not.toContain('vg-varies')
        } else expect(inner, row.point).toBe(String(row.vimshopaka))
        expect(inner?.includes(VARIES_SR), row.point).toBe(false)
      })
      if (chart === forced) {
        const sa = rows.find((x) => x.point === 'Sa')
        const at = (k: VargaKey): MatrixCell | undefined => sa?.cells.find((x) => x.varga === k)
        // an open comparison marks the outline on a fixed sign, and on an open sign whose ring is drawn
        const ring = (x: MatrixCell | undefined): boolean => !x?.signVaries || x.sameAsD1
        expect([at('D2')?.signVaries, at('D9')?.outlineVaries, at('D10')?.outlineVaries]).toEqual([true, ring(at('D9')), ring(at('D10'))])
      }
    }
  })

  it('a varga sign reads the sign-only key wherever the engine lists one, else the sign-and-part key (a "may vary", never a missed one)', () => {
    const withKeys = (list: string[]): ChartResult => ({ ...ut, indeterminate: list })
    const sa = (list: string[]): MatrixCell | undefined =>
      matrixRows(withKeys(list), DEFAULT_DISPLAY_SETTINGS)
        .find((r) => r.point === 'Sa')
        ?.cells.find((c) => c.varga === 'D2')
    // an engine with sign-only keys: the part moving alone leaves the sign plain; the sign key marks it
    expect(variesOf(withKeys(['vargas.D2.As', 'vargas.D2.As.sign', 'vargas.D2.Sa'])).signKeyed).toBe(true)
    expect(sa(['vargas.D2.As', 'vargas.D2.As.sign', 'vargas.D2.Sa'])?.signVaries).toBe(false)
    expect(sa(['vargas.D2.As', 'vargas.D2.As.sign', 'vargas.D2.Sa', 'vargas.D2.Sa.sign'])?.signVaries).toBe(true)
    // an engine without them: the sign-and-part key stands in
    expect(variesOf(withKeys(['vargas.D2.As', 'vargas.D2.Sa', 'bodies.Sa.sign'])).signKeyed).toBe(false)
    expect(sa(['vargas.D2.As', 'vargas.D2.Sa'])?.signVaries).toBe(true)
    expect(sa(['vargas.D2.As'])?.signVaries).toBe(false)
    // D1 is a walk over the signs already, in either engine
    expect(signVaries(variesOf(withKeys(['vargas.D1.Sa'])), 'D1', 'Sa')).toBe(true)
    expect(signVaries(variesOf(withKeys(['vargas.D2.As.sign', 'vargas.D1.Sa'])), 'D1', 'Sa')).toBe(true)
    // the part's own surfaces read the sign-and-part key in either engine
    expect(partVaries(variesOf(withKeys(['vargas.D60.Sa'])), 'D60', 'Sa')).toBe(true)
  })

  /**
   * U8a Wave 2A close (QA, ruling W8): a varga sign is marked exactly where the day moves it. The oracle is the engine's
   * own signs every five minutes of the e2e day (Chennai 15 Mar 1980, unknown time), never the keys: a sign the sweep
   * sees move is marked, and a sign not marked holds at every sample. Saturn crosses from Virgo 0°01′ into Leo that day
   * and keeps Cancer in D2 (Virgo's first half and Leo's second are both the Moon's horā) and in D24: both unmarked,
   * where the sign-and-part key `vargas.<K>.Sa` is open for both. The first half (no missed mark) holds from either
   * engine; the second (no mark where the sign holds) needs the engine's sign-only key (U8a f2 request to ENGINE).
   * The same samples give the other facts the view marks (Wave 2A residue, ruling W14): whether each varga sign is the
   * D1 sign (`same`), each point's deity and lord in each varga (`deity`) and each graha's Ṣaṣṭyaṃśa nature (`nature`).
   */
  let sweep:
    | { e2e: ChartResult; k: Set<string>; seen: Map<string, Set<number>>; same: Map<string, Set<boolean>>; deity: Map<string, Set<string>>; nature: Map<string, Set<string>> }
    | undefined
  const e2eSweep = (): NonNullable<typeof sweep> => {
    if (sweep) return sweep
    const input: ChartInput = {
      name: 'E2E Vargas unknown time',
      dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 },
      place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const e2e = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    const seen = new Map<string, Set<number>>()
    const same = new Map<string, Set<boolean>>()
    const deity = new Map<string, Set<string>>()
    const nature = new Map<string, Set<string>>()
    const add = <T,>(m: Map<string, Set<T>>, key: string, v: T): void => void m.set(key, (m.get(key) ?? new Set<T>()).add(v))
    for (let m = 0; m < 24 * 60; m += 5) {
      const c = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour: Math.floor(m / 60), minute: m % 60 } }, mergeCalcSettings({}))
      for (const K of SHODASHAVARGA_KEYS)
        for (const p of PLANET_IDS) {
          const pos = c.vargas.charts[K]?.positions[p]
          add(seen, `${K} ${p}`, pos?.sign ?? NaN)
          add(same, `${K} ${p}`, pos?.sign === c.vargas.charts.D1?.positions[p]?.sign)
          add(deity, `${K} ${p}`, `${pos?.deity ?? ''}|${pos?.lord ?? ''}`)
        }
      // the Lagna's signs and comparisons (the Matrix outline audit reads its row too)
      for (const K of SHODASHAVARGA_KEYS) {
        add(seen, `${K} As`, vargaSignOf(c, K, 'As') ?? NaN)
        add(same, `${K} As`, vargaSignOf(c, K, 'As') === vargaSignOf(c, 'D1', 'As'))
      }
      for (const p of PLANET_IDS) add(nature, p, c.vargas.shashtiamsa[p]?.nature ?? '')
    }
    sweep = { e2e, k: new Set(e2e.indeterminate ?? []), seen, same, deity, nature }
    return sweep
  }

  it('a varga sign the e2e day moves is always marked, from either engine', () => {
    const { e2e, k, seen } = e2eSweep()
    let moved = 0
    for (const r of matrixRows(e2e, DEFAULT_DISPLAY_SETTINGS)) {
      if (r.point === 'As') continue
      for (const c of r.cells) {
        if ((seen.get(`${c.varga} ${r.point}`)?.size ?? 0) < 2) continue
        expect(c.signVaries, `${r.point} ${c.varga}: the day moves its sign`).toBe(true)
        moved++
      }
    }
    expect(moved).toBeGreaterThan(0)
    // Saturn: D1 Virgo then Leo; D2 and D24 Cancer all day, the sign-and-part key open for both
    expect([...(seen.get('D1 Sa') ?? [])].sort()).toEqual([4, 5])
    expect([...(seen.get('D2 Sa') ?? [])]).toEqual([3])
    expect([...(seen.get('D24 Sa') ?? [])]).toEqual([3])
    expect([k.has('vargas.D2.Sa'), k.has('vargas.D24.Sa')]).toEqual([true, true])
  })

  it('a varga sign the e2e day holds is never marked: Saturn keeps Cancer in D2 and D24 all day, unmarked (the engine’s sign-only key)', () => {
    const { e2e, seen } = e2eSweep()
    const rows = matrixRows(e2e, DEFAULT_DISPLAY_SETTINGS)
    let held = 0
    for (const r of rows) {
      if (r.point === 'As') continue
      for (const c of r.cells) {
        if (c.signVaries) continue
        expect(seen.get(`${c.varga} ${r.point}`)?.size, `${r.point} ${c.varga}: unmarked, its sign holds`).toBe(1)
        held++
      }
    }
    expect(held).toBeGreaterThan(0)
    const sa = rows.find((r) => r.point === 'Sa')
    for (const K of ['D2', 'D24'] as const) expect(sa?.cells.find((c) => c.varga === K)?.signVaries, `Sa ${K}`).toBe(false)
  })

  // U8a brief item 3: a mark per graha. Updated (Wave 2A f2): the engine now lists per-graha keys wherever it sets the
  // coarse key (unknown-time UT-7.2, exact), so the coarse key alone marks no value (it was every graha's mark while the
  // engine listed only it, and marked values the day never moves).
  it('Viṃśopaka score, grade and amśa group are marked per graha, from the engine’s per-graha keys only', () => {
    const withKeys = (list: string[]): ChartResult => ({ ...ut, indeterminate: list })
    const coarse = vimshopakaRows(withKeys(['vargas.vimshopaka', 'vargas.amsaGroups', 'vargas.D9.Mo', 'vargas.D9.Mo.dignity']), 'shodasavarga')
    expect(coarse.length).toBeGreaterThan(6)
    expect(coarse.some((r) => scoreMoves(r.day) || gradeMoves(r.grades) || r.groupVaries)).toBe(false)
    const per = withKeys([
      'vargas.vimshopaka',
      'vargas.vimshopaka.shodasavarga.Mo',
      'vargas.vimshopaka.shodasavarga.Mo.grade',
      'vargas.vimshopaka.saptavarga.Su',
      'vargas.amsaGroups',
      'vargas.amsaGroups.shodasavarga.Ju',
    ])
    const rows = vimshopakaRows(per, 'shodasavarga')
    expect(rows.filter((r) => scoreMoves(r.day)).map((r) => r.planet)).toEqual(['Mo'])
    expect(rows.filter((r) => gradeMoves(r.grades)).map((r) => r.planet)).toEqual(['Mo'])
    expect(rows.filter((r) => r.groupVaries).map((r) => r.planet)).toEqual(['Ju'])
    // each scheme reads its own keys
    expect(vimshopakaRows(per, 'saptavarga').filter((r) => scoreMoves(r.day)).map((r) => r.planet)).toEqual(['Su'])
    // a score that moves inside its grade: the score is marked, the grade is not
    const ve = vimshopakaRows(withKeys(['vargas.vimshopaka', 'vargas.vimshopaka.shodasavarga.Ve']), 'shodasavarga').find((r) => r.planet === 'Ve')
    expect([scoreMoves(ve?.day ?? null), gradeMoves(ve?.grades ?? null)]).toEqual([true, false])
    // the matrix's Ṣoḍaśavarga column reads the same keys
    const matrixMoves = (m: MatrixRow): boolean => m.vimshopaka !== null && scoreMoves(m.vimshopakaDay)
    expect(matrixRows(per, DEFAULT_DISPLAY_SETTINGS).filter(matrixMoves).map((r) => r.point)).toEqual(['Mo'])
    expect(matrixRows(withKeys(['vargas.vimshopaka']), DEFAULT_DISPLAY_SETTINGS).filter(matrixMoves).length).toBe(0)
  })

  // Updated (U8a, w2r f2): the case was the Moon's D1 cell alone, the Moon in Aquarius all day with her dignity key set
  // because Saturn, the sign's lord, changes sign. The engine's dignity key is now set only where the label shown can
  // change (unknownTime.ts `vDignityFlag`), and Saturn in the 7th or the 8th from Aquarius leaves the Moon an enemy all
  // day, so the key is gone and the case no longer holds. The requirement is unchanged and is now read for every cell
  // of the e2e chart whose dignity key is set while its sign stays (D30 and D60 Jupiter, D30 Mars on this engine): the
  // cell is what it is with every dignity key taken away, and one at least is plain.
  it('a dignity the cell does not show leaves it plain: every cell of the e2e chart (1980-03-15) whose dignity changes with the day while its sign stays', () => {
    const e2e = computeChart(
      {
        name: 'E2E Vargas unknown time',
        dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 },
        place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
        timeKnown: false,
      },
      mergeCalcSettings({}),
    )
    const k = new Set(e2e.indeterminate ?? [])
    expect(k.has('vargas.D1.Sa')).toBe(true)
    // the cells whose dignity the engine says changes while their sign does not
    const rows = matrixRows(e2e, DEFAULT_DISPLAY_SETTINGS)
    const cases = rows.flatMap((r) =>
      r.cells.filter((c) => k.has(`vargas.${c.varga}.${r.point}.dignity`) && !k.has(`vargas.${c.varga}.${r.point}`) && !k.has(`vargas.${c.varga}.${r.point}.sign`)).map((c) => ({ p: r.point, c })),
    )
    expect(cases.length).toBeGreaterThan(0)
    // the same chart with no dignity key: each such cell is marked (or not) exactly as before
    const bare = matrixRows({ ...e2e, indeterminate: (e2e.indeterminate ?? []).filter((x) => !/^vargas\.D\d+\.[A-Za-z]+\.dignity$/.test(x)) }, DEFAULT_DISPLAY_SETTINGS)
    for (const { p, c } of cases) {
      const b = bare.find((r) => r.point === p)?.cells.find((x) => x.varga === c.varga)
      expect(c.signVaries, `${p} ${c.varga}`).toBe(false)
      expect([c.varies, c.outlineVaries, c.arrowVaries], `${p} ${c.varga}`).toEqual([b?.varies, b?.outlineVaries, b?.arrowVaries])
    }
    expect(
      cases.some(({ c }) => !c.varies),
      cases.map(({ p, c }) => `${p} ${c.varga} ${c.varies}`).join(', '),
    ).toBe(true)
    const mo = rows.find((r) => r.point === 'Mo')
    expect(mo?.cells.find((c) => c.varga === 'D1')?.varies).toBe(false)
    // a varga whose Moon sign does move is still marked (D9: a part is 3°20′, the Moon moves ~13° a day)
    expect(mo?.cells.find((c) => c.varga === 'D9')?.signVaries).toBe(true)
    // Updated (Wave 2A residue, ruling W14): Saturn's D1 sign moves, so its D1 cell is marked by its sign. Every other
    // cell was marked by its outline wherever the engine had not judged the comparison (a "may vary"); the engine now
    // judges it in every varga, and Saturn's D2, D10 and D24 (Cancer, Taurus, Cancer all day, never Leo or Virgo:
    // unknown-time UT-7.2's vector) are plain
    const sa = matrixRows(e2e, DEFAULT_DISPLAY_SETTINGS).find((r) => r.point === 'Sa')
    expect(sa?.cells.find((c) => c.varga === 'D1')?.signVaries).toBe(true)
    for (const K of ['D2', 'D10', 'D24'] as const) {
      expect(k.has(`vargas.${K}.Sa.sameAsD1`), `Sa ${K} .sameAsD1`).toBe(false)
      expect(sa?.cells.find((c) => c.varga === K)?.varies, `Sa ${K}`).toBe(false)
    }
  })

  // Updated (Wave 2A residue, QA, ruling W14): the hollow marks were the vargottama row's keys alone, which the engine
  // lists only for the vargas it compares (D9 by default), so every other varga's mark was the working moment's. The
  // engine now judges "same sign as D1" over the day for every varga it charts (`vargas.<K>.<P>.sameAsD1`).
  it('"Same sign as D1": hollow exactly where the engine says the comparison varies (vargas.<K>.<P>.sameAsD1, every varga), never inferred from a sign', () => {
    // default settings: the engine compares D9 only, and judges the comparison over the day in every varga
    expect(Object.keys(ut.vargas.vargottama)).toEqual(['D9'])
    let beyondD9 = 0
    for (const r of sameSignRows(ut)) {
      const want = SHODASHAVARGA_KEYS.map((k) => k !== 'D1' && (keys.has(`vargas.${k}.${r.point}.sameAsD1`) || keys.has(`vargas.vargottama.${k}.${r.point}`)))
      expect(r.varies, r.point).toEqual(want)
      expect(r.countVaries, r.point).toBe(want.some(Boolean))
      // the two keys of D9 are one walk
      expect(keys.has(`vargas.D9.${r.point}.sameAsD1`), r.point).toBe(keys.has(`vargas.vargottama.D9.${r.point}`))
      beyondD9 += r.varies.filter((v, i) => v && SHODASHAVARGA_KEYS[i] !== 'D9').length
    }
    expect(beyondD9).toBeGreaterThan(0)
    // the Lagna's comparison always varies, in every varga (UT-7.2 "always flagged")
    expect(sameSignRows(ut)[0]?.varies).toEqual(SHODASHAVARGA_KEYS.map((k) => k !== 'D1'))
  })

  // The oracle is the engine's own signs every five minutes of the e2e day, never the keys: a comparison the day moves is
  // hollow, and a mark that is not hollow holds at every sample (QA: on this chart Venus's D45 count, and the D3 Lagna's
  // and Moon's checks, were plain; Saturn's D2, D10 and D24 stay plain, never its D1 sign).
  it('"Same sign as D1" on the e2e day (Chennai 1980-03-15): a comparison the day moves is hollow, one not hollow holds all day', () => {
    const { e2e, k, same } = e2eSweep()
    const rows = sameSignRows(e2e)
    let moved = 0
    let held = 0
    for (const r of rows) {
      if (r.point === 'As') continue
      SHODASHAVARGA_KEYS.forEach((K, i) => {
        if (K === 'D1') return
        const seenBoth = (same.get(`${K} ${r.point}`)?.size ?? 0) > 1
        if (seenBoth) {
          expect(r.varies[i], `${r.point} ${K}: the day moves the comparison`).toBe(true)
          moved++
        }
        if (!r.varies[i]) {
          expect(seenBoth, `${r.point} ${K}: not hollow, the comparison holds`).toBe(false)
          held++
        }
        expect(r.varies[i], `${r.point} ${K}`).toBe(k.has(`vargas.${K}.${r.point}.sameAsD1`) || k.has(`vargas.vargottama.${K}.${r.point}`))
      })
    }
    expect(moved).toBeGreaterThan(0)
    expect(held).toBeGreaterThan(0)
    const at = (p: string, K: VargaKey): boolean | undefined => rows.find((r) => r.point === p)?.varies[SHODASHAVARGA_KEYS.indexOf(K)]
    expect([at('As', 'D3'), at('Mo', 'D3'), at('Ve', 'D45')]).toEqual([true, true, true])
    expect(rows.find((r) => r.point === 'Ve')?.countVaries).toBe(true)
    expect([at('Sa', 'D2'), at('Sa', 'D10'), at('Sa', 'D24')]).toEqual([false, false, false])
  })

  // Wave 2A residue (QA, ruling W14): the Matrix outline was open wherever the engine had not compared the varga (every
  // varga but D9 by default) and the D1 sign was open, so Saturn's D2, D10 and D24 (Cancer, Taurus, Cancer all day, never
  // its D1 Virgo or Leo) carried a dotted ring saying "whether it is the D1 sign varies with birth time". The oracle is
  // the engine's own charts every five minutes of the day, never the keys: an open outline is a held sign whose
  // "sign = D1" the sweep sees both ways, and a held sign whose "sign = D1" the sweep sees both ways is an open outline.
  // Chennai 1980-03-25 opens the Moon's D2 that way (Cancer all day, her D1 sign from 08:58 IST: unknown-time UT-7.2's
  // second vector).
  // Updated (Wave 2A residue round 2, QA, rulings W14 and W8): an open sign was never marked on its outline, so the e2e
  // day drew a solid "same sign as D1" ring, a settled fact, over the open signs of As D3, D4, D7 (Gemini) and Mo D3, D30
  // (Aquarius), whose comparisons the day moves and the Same-sign card drew hollow. The ring is a shown fact: an open
  // outline is also an open sign that is the D1 sign at the working moment whose "sign = D1" the sweep sees both ways,
  // and a drawn ring the sweep sees both ways is an open outline. The Lagna's row is read too (its comparison is open in
  // every varga, UT-7.2 "always flagged").
  const outlineAudit = (
    chart: ChartResult,
    seen: Map<string, Set<number>>,
    same: Map<string, Set<boolean>>,
  ): { rows: MatrixRow[]; open: string[]; openOnOpenSign: string[]; closed: number } => {
    const rows = matrixRows(chart, DEFAULT_DISPLAY_SETTINGS)
    const open: string[] = []
    const openOnOpenSign: string[] = []
    let closed = 0
    for (const r of rows) {
      for (const c of r.cells) {
        const at = `${c.varga} ${r.point}`
        if (c.varga === 'D1') {
          // D1 is never outlined
          expect(c.outlineVaries, at).toBe(false)
          continue
        }
        const held = seen.get(at)?.size === 1
        const both = (same.get(at)?.size ?? 0) > 1
        if (c.outlineVaries && !c.signVaries) {
          expect([held, both], `${at}: an open outline on a fixed sign is a held sign that is the D1 sign part of the day`).toEqual([true, true])
          open.push(at)
        } else if (c.outlineVaries) {
          expect([c.sameAsD1, both], `${at}: an open outline on an open sign is a drawn ring the day undoes`).toEqual([true, true])
          openOnOpenSign.push(at)
        } else if (!c.signVaries) {
          expect(both, `${at}: a closed outline on a fixed sign holds all day`).toBe(false)
          closed++
        } else if (c.sameAsD1) {
          // a solid ring over an open sign: the comparison holds at every sample
          expect(both, `${at}: a solid ring over an open sign holds all day`).toBe(false)
        }
      }
    }
    return { rows, open, openOnOpenSign, closed }
  }

  it('the Matrix outline on the e2e day (Chennai 1980-03-15): open where a ring is drawn or the varga sign holds and "sign = D1" takes both values; Saturn’s D2, D10 and D24 plain', () => {
    const { e2e, seen, same } = e2eSweep()
    const { rows, open, openOnOpenSign, closed } = outlineAudit(e2e, seen, same)
    expect(open).toEqual([])
    // the QA's five solid rings over open signs (ring.test, a 2-minute sweep) are now the dotted rings
    expect(openOnOpenSign).toEqual(['D3 As', 'D4 As', 'D7 As', 'D3 Mo', 'D30 Mo'])
    expect(closed).toBeGreaterThan(0)
    const sa = rows.find((r) => r.point === 'Sa')
    for (const K of ['D2', 'D10', 'D24'] as const) {
      const c = sa?.cells.find((x) => x.varga === K)
      expect([...(same.get(`${K} Sa`) ?? [])], `Sa ${K}: never the D1 sign`).toEqual([false])
      expect([c?.signVaries, c?.outlineVaries], `Sa ${K}`).toEqual([false, false])
    }
  })

  it('the Matrix outline on Chennai 1980-03-25 (the Moon enters Cancer at 08:58 IST): her D2 Cancer all day is the open outline, from the same sweep', () => {
    const input: ChartInput = {
      name: 'Chennai 1980-03-25',
      dateTime: { year: 1980, month: 3, day: 25, hour: 12, minute: 0, second: 0 },
      place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const chart = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    const seen = new Map<string, Set<number>>()
    const same = new Map<string, Set<boolean>>()
    const add = <T,>(m: Map<string, Set<T>>, key: string, v: T): void => void m.set(key, (m.get(key) ?? new Set<T>()).add(v))
    for (let m = 0; m < 24 * 60; m += 5) {
      const c = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour: Math.floor(m / 60), minute: m % 60 } }, mergeCalcSettings({}))
      for (const K of SHODASHAVARGA_KEYS)
        for (const p of ['As', ...PLANET_IDS] as const) {
          add(seen, `${K} ${p}`, vargaSignOf(c, K, p) ?? NaN)
          add(same, `${K} ${p}`, vargaSignOf(c, K, p) === vargaSignOf(c, 'D1', p))
        }
    }
    const { rows, open, closed } = outlineAudit(chart, seen, same)
    expect(open).toContain('D2 Mo')
    expect(closed).toBeGreaterThan(0)
    const d2 = rows.find((r) => r.point === 'Mo')?.cells.find((c) => c.varga === 'D2')
    expect([d2?.sign, d2?.signVaries, d2?.outlineVaries, d2?.varies]).toEqual([3, false, true, true])
    expect([...(seen.get('D1 Mo') ?? [])].sort()).toEqual([2, 3])
  })

  // Wave 2A residue (QA, ruling W8): the Lagna's deity in the enlarged table was read from `.amsa`, a key the engine
  // lists only for the grahas; the Lagna's whole position is one key, `vargas.<K>.As`.
  it("the Deity column: a graha by its `.amsa` key, the Lagna by its whole position's key; a deity the day moves is marked, one not marked holds", () => {
    const { e2e, k, deity } = e2eSweep()
    const vr = variesOf(e2e)
    let moved = 0
    for (const K of SHODASHAVARGA_KEYS) {
      if (!PLANET_IDS.some((p) => e2e.vargas.charts[K]?.positions[p]?.deity)) continue
      expect(amsaVaries(vr, K, 'As'), `As ${K}`).toBe(k.has(`vargas.${K}.As`))
      expect(amsaVaries(vr, K, 'As'), `As ${K}: the Lagna crosses every part within the day`).toBe(true)
      for (const p of PLANET_IDS) {
        const open = amsaVaries(vr, K, p)
        expect(open, `${p} ${K}`).toBe(k.has(`vargas.${K}.${p}.amsa`))
        if ((deity.get(`${K} ${p}`)?.size ?? 0) > 1) {
          expect(open, `${p} ${K}: the day moves its deity`).toBe(true)
          moved++
        }
      }
    }
    expect(moved).toBeGreaterThan(0)
    // the D3's three deities (Nārada, Agastya, Durvāsā): the Lagna's is marked, keyed by `vargas.D3.As`
    expect([k.has('vargas.D3.As'), k.has('vargas.D3.As.amsa'), amsaVaries(vr, 'D3', 'As')]).toEqual([true, false, true])
  })

  // Wave 2A residue (QA, ruling W14): the D60 Nature column was marked by the Ṣaṣṭyaṃśa's key, which moves with its
  // number and name: Mars (12 Purīṣaka to 11 Māyā), Mercury (31 Mṛtyu to 30 Gulika) and Venus (31 to 33: Mṛtyu, Kāla,
  // Dāvāgni) change their aṃśa on the e2e day and stay malefic all day. The nature has its own key from the engine
  // (`vargas.shashtiamsa.<P>.nature`, requested of ENGINE); an engine without it leaves the nature on the aṃśa's key.
  it('the D60 Nature column: its own key where the engine lists one, else the Ṣaṣṭyaṃśa’s; a nature the day moves is always marked', () => {
    const { e2e, nature } = e2eSweep()
    const withKeys = (list: string[]): ChartResult => ({ ...e2e, indeterminate: list })
    const row = (c: ChartResult, p: string): ReturnType<typeof shashtiamsaRows>[number] | undefined => shashtiamsaRows(c).find((r) => r.point === p)
    // an engine with nature keys (the Lagna's always among them): the aṃśa moving alone leaves the nature plain
    const keyed = withKeys(['vargas.shashtiamsa.As', 'vargas.shashtiamsa.As.nature', 'vargas.shashtiamsa.Su', 'vargas.shashtiamsa.Su.nature', 'vargas.shashtiamsa.Ma'])
    expect(variesOf(keyed).natureKeyed).toBe(true)
    expect([row(keyed, 'Ma')?.varies, row(keyed, 'Ma')?.natureVaries]).toEqual([true, false])
    expect([row(keyed, 'Su')?.varies, row(keyed, 'Su')?.natureVaries, row(keyed, 'As')?.natureVaries]).toEqual([true, true, true])
    // an engine without: the aṃśa's key stands in (a "may vary", never a missed one)
    const bare = withKeys(['vargas.shashtiamsa.As', 'vargas.shashtiamsa.Ma'])
    expect(variesOf(bare).natureKeyed).toBe(false)
    expect([row(bare, 'Ma')?.natureVaries, row(bare, 'Su')?.natureVaries]).toEqual([true, false])
    // the e2e day, from this engine: every nature the day moves is marked
    const rows = shashtiamsaRows(e2e)
    for (const r of rows) {
      if (r.point === 'As') continue
      if ((nature.get(r.point)?.size ?? 0) > 1) expect(r.natureVaries, `${r.point}: the day moves its nature`).toBe(true)
    }
    // the QA's walk: Ma, Me and Ve malefic all day, the Sun both
    for (const p of ['Ma', 'Me', 'Ve']) expect([...(nature.get(p) ?? [])], p).toEqual(['malefic'])
    expect([...(nature.get('Su') ?? [])].sort()).toEqual(['benefic', 'malefic'])
    // and where the engine lists the nature apart, those three are plain, and the column is marked exactly where the
    // day moves the nature (the Lagna crosses every part within the day): Su, Mo and As marked, the other seven plain
    const exact = (c: ChartResult): void => {
      for (const r of shashtiamsaRows(c)) expect(r.natureVaries, `${r.point}: marked iff the day moves its nature`).toBe(r.point === 'As' || (nature.get(r.point)?.size ?? 0) > 1)
    }
    if (variesOf(e2e).natureKeyed) {
      for (const p of ['Ma', 'Me', 'Ve']) expect(row(e2e, p)?.natureVaries, p).toBe(false)
      exact(e2e)
    }
    // the list the requested engine gives this day (worked by hand from vargas §5.1, Santhanam's B/M column): this
    // engine's keys and a nature key for the Lagna, the Sun (59 Bhramaṇa M, 58 Payodhi B from 05:53:56 IST, 57 Amṛta B
    // from 17:56:28) and the Moon (5 Yakṣa B to 35 Yama M); none for Ma, Me, Ve (malefic all day) or Ju, Sa, Ra, Ke
    const requested = withKeys([...(e2e.indeterminate ?? []).filter((x) => !/\.nature$/.test(x)), 'vargas.shashtiamsa.As.nature', 'vargas.shashtiamsa.Su.nature', 'vargas.shashtiamsa.Mo.nature'])
    expect(['As', 'Su', 'Mo', 'Ma', 'Me', 'Ve'].map((p) => row(requested, p)?.varies)).toEqual([true, true, true, true, true, true])
    exact(requested)
  })

  it("with every varga compared, the hollow marks are the engine's keys, and a sign that moves does not make the comparison move", () => {
    const all = SHODASHAVARGA_KEYS.filter((k) => k !== 'D1')
    const ut16 = computeChart({ ...ANANYA, timeKnown: false }, mergeCalcSettings({ vargas: { vargottama: { charts: all } } }))
    const k16 = new Set(ut16.indeterminate ?? [])
    expect(all.filter((k) => ut16.vargas.vargottama[k] !== undefined)).toEqual(all)
    let hollow = 0
    let signOnly = 0
    for (const r of sameSignRows(ut16)) {
      SHODASHAVARGA_KEYS.forEach((k, i) => {
        if (k === 'D1') return
        const engine = k16.has(`vargas.vargottama.${k}.${r.point}`)
        expect(r.varies[i], `${r.point} ${k}`).toBe(engine)
        // the comparison key every varga has is the same walk
        expect(k16.has(`vargas.${k}.${r.point}.sameAsD1`), `${r.point} ${k}`).toBe(engine)
        expect(r.same[i], `${r.point} ${k}`).toBe(ut16.vargas.vargottama[k]?.[r.point])
        if (engine) hollow++
        // the old rule (either sign open) would have drawn this one hollow
        else if (k16.has(`vargas.${k}.${r.point}`) || k16.has(`vargas.D1.${r.point}`)) signOnly++
      })
    }
    expect(hollow).toBeGreaterThan(0)
    // the DESIGN chart has comparisons whose varga sign moves all day while the comparison stays fixed
    expect(signOnly).toBeGreaterThan(0)
  })

  // Updated (U8a f3): the requirement was the coarse key for every graha, which marked scores the day never moves (QA:
  // Ṣaḍvarga Su 12.800, Ve 9.950 and Saptavarga Su 12.050, Ve 11.200 all day on 1980-03-15); it was then each graha's
  // own parts (its sign or dignity open in a varga its score is made of). Updated (Wave 2A f2): each value's own key,
  // which the engine now lists per graha (unknown-time UT-7.2: score, grade and group each exactly when it moves).
  it('Viṃśopaka, Aṃśa groups and the D60 names follow their own keys', () => {
    expect(keys.has('vargas.vimshopaka')).toBe(true)
    let marked = 0
    for (const scheme of ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as const) {
      for (const r of vimshopakaRows(ut, scheme)) {
        expect(scoreMoves(r.day), `${scheme} ${r.planet}`).toBe(keys.has(`vargas.vimshopaka.${scheme}.${r.planet}`))
        expect(gradeMoves(r.grades), `${scheme} ${r.planet}`).toBe(keys.has(`vargas.vimshopaka.${scheme}.${r.planet}.grade`))
        expect(r.groupVaries, `${scheme} ${r.planet}`).toBe(r.group !== null && keys.has(`vargas.amsaGroups.${scheme}.${r.planet}`))
        if (scoreMoves(r.day)) marked++
      }
    }
    // the DESIGN chart's day moves some scores, so the keys are there to read
    expect(marked).toBeGreaterThan(0)
    const d60 = shashtiamsaRows(ut)
    for (const r of d60) expect(r.varies, r.point).toBe(keys.has(`vargas.shashtiamsa.${r.point}`))
    expect(d60.some((r) => r.varies)).toBe(true)
    expect(d60.some((r) => !r.varies)).toBe(true)
  })

  // U8a Wave 2A close: the enlarged D60's Part column was marked by the Ṣaṣṭyaṃśa's key, which does not move where the
  // part does at an odd-to-even sign crossing (Santhanam counts an even sign back: the odd sign's part 60 and the next
  // sign's part 1 are both Candrarekhā, number 60). The oracle is the engine's own part and number every ten minutes of
  // the day, never the keys.
  it('the D60 Part column is marked by the part’s own key: Saturn crosses from Virgo 0° into Leo on the e2e day, part 1 then 60, one Ṣaṣṭyaṃśa all day', () => {
    const input: ChartInput = {
      name: 'E2E Vargas unknown time',
      dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 },
      place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const e2e = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    const k = new Set(e2e.indeterminate ?? [])
    const parts = new Map<PlanetId, Set<number>>(PLANET_IDS.map((p) => [p, new Set()]))
    const numbers = new Map<PlanetId, Set<number>>(PLANET_IDS.map((p) => [p, new Set()]))
    for (let m = 0; m < 24 * 60; m += 10) {
      const c = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour: Math.floor(m / 60), minute: m % 60 } }, mergeCalcSettings({}))
      for (const p of PLANET_IDS) {
        parts.get(p)?.add(c.vargas.charts.D60?.positions[p]?.part ?? NaN)
        numbers.get(p)?.add(c.vargas.shashtiamsa[p]?.number ?? NaN)
      }
    }
    const rows = shashtiamsaRows(e2e)
    for (const r of rows) {
      if (r.point === 'As') continue
      const seen = parts.get(r.point)?.size ?? 0
      expect(r.partVaries, r.point).toBe(k.has(`vargas.D60.${r.point}`))
      // a part the day moves is marked; a part not marked holds all day
      if (seen > 1) expect(r.partVaries, r.point).toBe(true)
      if (!r.partVaries) expect(seen, r.point).toBe(1)
      if ((numbers.get(r.point)?.size ?? 0) > 1) expect(r.varies, r.point).toBe(true)
    }
    const sa = rows.find((r) => r.point === 'Sa')
    expect([...(parts.get('Sa') ?? [])].sort((a, b) => a - b)).toEqual([0, 59])
    expect([...(numbers.get('Sa') ?? [])]).toEqual([60])
    expect([sa?.partVaries, sa?.varies]).toEqual([true, false])
  })
})

describe('Viṃśopaka “varies” marks against the engine’s own scores over the birth day (QA f3)', () => {
  const E2E: ChartInput = {
    name: 'E2E Vargas unknown time',
    dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 },
    place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  const SCHEMES = ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as const

  it.each([
    ['the e2e chart (Chennai 1980-03-15)', E2E],
    ['DESIGN 08 (Ananya Rao, 1987-08-23)', ANANYA],
  ] as const)('%s: every score, grade and group the day moves is marked, and a mark is never inferred from another graha', (_name, input) => {
    const ut = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    const day = sweepDay(input)
    expect(day.score.size).toBeGreaterThan(0)
    expect(day.grade.size).toBeGreaterThan(0)
    let plain = 0
    for (const scheme of SCHEMES) {
      for (const r of vimshopakaRows(ut, scheme)) {
        const k = `${scheme} ${r.planet}`
        // never a moving score, grade or group left unmarked (an unknown time must not look known)
        if (day.score.has(k)) expect(scoreMoves(r.day), `score ${k}`).toBe(true)
        if (day.grade.has(k)) expect(gradeMoves(r.grades), `grade ${k}`).toBe(true)
        if (day.group.has(k)) expect(r.groupVaries, `group ${k}`).toBe(true)
        if (!scoreMoves(r.day)) plain++
      }
    }
    if (input === E2E) {
      // the scores QA found marked although the whole day leaves them as they are: now plain
      for (const k of ['shadvarga Su', 'shadvarga Ve', 'saptavarga Su', 'saptavarga Ve']) {
        expect(day.score.has(k), k).toBe(false)
        const [scheme, p] = k.split(' ') as [VimshopakaScheme, PlanetId]
        expect(scoreMoves(vimshopakaRows(ut, scheme).find((r) => r.planet === p)?.day ?? null), k).toBe(false)
      }
      expect(plain).toBeGreaterThanOrEqual(4)
    }
  })

  // QA f4: the Grade and Aṃśa group columns carried most of the false marks (16 of the e2e chart's 84 scores, grades and
  // groups marked although the day never moves them: a sign moving in a contributing varga rarely changes the grade band
  // or the good-varga count). Updated (Wave 2A f2): such a mark was worded "may change" while the renderer read the
  // parts; with the engine's per-graha keys no value the day leaves as it is carries a mark at all.
  it.each([
    ['the e2e chart (Chennai 1980-03-15)', E2E],
    ['DESIGN 08 (Ananya Rao, 1987-08-23)', ANANYA],
  ] as const)('%s: no value the day does not move is marked', (_name, input) => {
    const ut = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    const day = sweepDay(input)
    const constantMarked: string[] = []
    for (const scheme of SCHEMES) {
      for (const r of vimshopakaRows(ut, scheme)) {
        const k = `${scheme} ${r.planet}`
        const facts = [
          ['score', scoreMoves(r.day), day.score],
          ['grade', gradeMoves(r.grades), day.grade],
          ['group', r.groupVaries, day.group],
        ] as const
        for (const [fact, marked, moving] of facts) {
          if (marked && !moving.has(k)) constantMarked.push(`${fact} ${k}`)
        }
      }
    }
    expect(constantMarked, 'marked, constant all day').toEqual([])
    if (input === E2E) {
      // the marks QA f4 measured on the e2e chart (a 4-minute sweep), constant all day and now plain: Ṣaḍvarga Ma and Ju
      // keep “Some good effects”, Ṣoḍaśavarga Su “Middling” (once “Mediocre”), Ṣaḍvarga Me's score 10.50 (its D2 and D12 shares trade places)
      const row = (scheme: VimshopakaScheme, p: PlanetId) => vimshopakaRows(ut, scheme).find((r) => r.planet === p)
      const grades = (r: ReturnType<typeof row>): boolean => gradeMoves(r?.grades ?? null)
      expect([grades(row('shadvarga', 'Ma')), grades(row('shadvarga', 'Ju')), grades(row('shodasavarga', 'Su')), scoreMoves(row('shadvarga', 'Me')?.day ?? null)]).toEqual([false, false, false, false])
      for (const k of ['shadvarga Ma', 'shadvarga Ju', 'shodasavarga Su']) expect(day.grade.has(k), k).toBe(false)
      expect(day.score.has('shadvarga Me')).toBe(false)
    }
  })

  // Per-graha keys from the swept facts themselves (the request to E15, landed in Wave 2A): checked here with the keys the
  // day's sweep gives, so the renderer's reading of them is proven both ways (marked exactly when the value moves)
  // independently of the engine's walk.
  it('with per-graha keys, a score, grade or group is marked exactly when the day moves it', () => {
    const ut = computeChart({ ...E2E, timeKnown: false }, mergeCalcSettings({}))
    const day = sweepDay(E2E)
    const keys = [
      ...(ut.indeterminate ?? []),
      ...[...day.score].map((k) => `vargas.vimshopaka.${k.replace(' ', '.')}`),
      ...[...day.grade].map((k) => `vargas.vimshopaka.${k.replace(' ', '.')}.grade`),
      ...[...day.group].map((k) => `vargas.amsaGroups.${k.replace(' ', '.')}`),
    ]
    const per: ChartResult = { ...ut, indeterminate: keys }
    for (const scheme of SCHEMES) {
      for (const r of vimshopakaRows(per, scheme)) {
        const k = `${scheme} ${r.planet}`
        expect(scoreMoves(r.day), `score ${k}`).toBe(day.score.has(k))
        expect(gradeMoves(r.grades), `grade ${k}`).toBe(day.grade.has(k))
        if (r.group !== null) expect(r.groupVaries, `group ${k}`).toBe(day.group.has(k))
      }
    }
    // a chart with a known time: nothing marked
    const known = computeChart({ ...E2E, timeKnown: true }, mergeCalcSettings({}))
    expect(SCHEMES.some((scheme) => vimshopakaRows(known, scheme).some((r) => scoreMoves(r.day) || gradeMoves(r.grades) || r.groupVaries))).toBe(false)
  })

  // The engine's own per-graha keys (unknown-time UT-7.2), checked against the sweep both ways. Updated (Wave 2A f2): this
  // was skipped while the engine listed none; it now lists them, and the view reads nothing else, so the test must run.
  it('the engine’s per-graha keys: a score, grade or group is marked exactly when the day moves it', () => {
    const ut = computeChart({ ...E2E, timeKnown: false }, mergeCalcSettings({}))
    expect((ut.indeterminate ?? []).some((k) => /^vargas\.(?:vimshopaka|amsaGroups)\.\w+\.\w+/.test(k))).toBe(true)
    const day = sweepDay(E2E)
    for (const scheme of SCHEMES) {
      for (const r of vimshopakaRows(ut, scheme)) {
        const k = `${scheme} ${r.planet}`
        expect(scoreMoves(r.day), `score ${k}`).toBe(day.score.has(k))
        expect(gradeMoves(r.grades), `grade ${k}`).toBe(day.grade.has(k))
        if (r.group !== null) expect(r.groupVaries, `group ${k}`).toBe(day.group.has(k))
      }
    }
  })

  it('under the ārūḍha good-varga rule every amśa group is marked (the Lagna moves the Ārūḍha Lagna)', () => {
    const ut = computeChart({ ...E2E, timeKnown: false }, mergeCalcSettings({ vargas: { amsa: { goodVarga: 'bphsWithArudha' } } }))
    for (const scheme of SCHEMES) for (const r of vimshopakaRows(ut, scheme)) expect(r.groupVaries, `${scheme} ${r.planet}`).toBe(r.group !== null)
  })
})

describe('Vargas sources: named in full, as Settings names them', () => {
  const sources = (): string[] => enginePairs().map(([k, m]) => methodInfo(k, m).sources)

  it('BPHS and P. V. R. Narasimha Rao’s textbook are written out, each in the spelling Settings’ Technical disclosure gives', () => {
    expect(methodInfo('D9', 'parashara').sources).toBe(`${sourcesText('BPHS 6.12')}; ${sourcesText('PVR §6.2.9')}`)
    expect(methodInfo('D9', 'parashara').sources).toBe('Bṛhat Parāśara Horā Śāstra 6.12; P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 6.2.9')
    // Updated (U8a f2): a translator in full, as Settings names him (QA f2: one form everywhere, “R. Santhanam”)
    expect(methodInfo('D60', 'parashara').sources).toBe(`${sourcesText('BPHS 6.33')} (R. Santhanam’s note); ${sourcesText('PVR §6.2.20')}`)
    expect(methodInfo('D60', 'fromAries').sources).toBe(sourcesText('BPHS 6.33'))
    expect(methodInfo('D5', 'pvr').sources).toBe(sourcesText('PVR §6.2.5'))
    // his articles keep their printed titles, after his name in the same style
    expect(methodInfo('D2', 'pvrEvenReverse').sources).toBe('P. V. R. Narasimha Rao, “Parasara’s Hora Chart Decoded”')
    for (const t of sources()) {
      // no abbreviated work, no initials without spaces, no textbook cited by bare number
      expect(t).not.toMatch(/\bBPHS\b|\bPVR\b|P\.V\.R\.|Vedic Astrology(?!: An Integrated Approach, section \d)/)
      // every Narasimha Rao citation names him with his initials
      for (const m of t.matchAll(/Narasimha Rao/g)) expect(t.slice(Math.max(0, (m.index ?? 0) - 9), m.index), t).toBe('P. V. R. ')
    }
  })

  it('Sanskrit titles are in IAST: Praśna Mārga, Jagannātha Horā', () => {
    const all = sources().join(' | ')
    expect(all).toContain('Praśna Mārga')
    expect(all).toContain('Jagannātha Horā')
    expect(all).not.toMatch(/Prasna Marga|Jagannatha Hora|Prasna Mārga/)
  })
})

describe('Vargas words: a rule in words is the rule the engine charts', () => {
  it('Suprajarama: odd sign → the lord’s day sign, then the 11th lord’s night sign; even sign → the lord’s night sign, then the 11th lord’s day sign', () => {
    // QA f2: the rule read “the second [half goes] to the lord of the 11th”, a graha, not a sign. Checked here on every one
    // of the 24 entries of the engine's RS-D2 table; the day and night signs are the Kāśīnātha table's (vargas §3.1),
    // typed from the spec, sign indices Ar = 0.
    expect(methodInfo('D2', 'suprajarama').rule).toBe(
      'A fixed table: in an odd sign the first half goes to the sign lord’s day sign and the second to the night sign of the lord of the 11th; in an even sign, to the lord’s night sign and to the 11th lord’s day sign.',
    )
    const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
    const DAY: Readonly<Record<(typeof LORD)[number], number>> = { Su: 4, Mo: 3, Ma: 7, Me: 5, Ju: 11, Ve: 6, Sa: 10 }
    const NIGHT: Readonly<Record<(typeof LORD)[number], number>> = { Su: 4, Mo: 3, Ma: 0, Me: 2, Ju: 8, Ve: 1, Sa: 9 }
    const settings = mergeCalcSettings({ vargas: { d2: { method: 'suprajarama' } } })
    for (let s = 0; s < 12; s += 1) {
      const odd = s % 2 === 0 // Aries, the 1st sign, is odd
      const lord = LORD[s] as (typeof LORD)[number]
      const eleventh = LORD[(s + 10) % 12] as (typeof LORD)[number]
      expect([vargaSign(s * 30 + 7.5, 'D2', settings), vargaSign(s * 30 + 22.5, 'D2', settings)], `sign ${s}`).toEqual(odd ? [DAY[lord], NIGHT[eleventh]] : [NIGHT[lord], DAY[eleventh]])
    }
  })
})

describe('Vargas words: typographic quotes and IAST', () => {
  it('no straight quote or apostrophe in any method name, caption, rule or source', () => {
    for (const [k, m] of enginePairs()) {
      const info = methodInfo(k, m)
      for (const t of [info.name, info.caption, info.rule, info.sources, methodTitle(k, m)]) expect(t, `${k} ${m}`).not.toMatch(/['"]/)
    }
    for (const k of VARGA_ORDER) expect(vargaTitle(k), k).not.toMatch(/['"]/)
  })
})

/** IAST with the anusvāra always ṃ, never ṁ or a nasal written as m before a consonant (DESIGN §5 Vargas). */
const IAST_WORD = /^[A-ZĀĪŪṚŚṢa-zāīūṛṝḷṃḥṅñṭḍṇśṣ ()-]+$/u

describe('deity, amśa, grade and amśa-group names are shown in IAST (model/vargaNames)', () => {
  it('every deity the engine gives for a part of a sign, in every varga and sign, has an IAST name', () => {
    const seen = new Set<string>()
    for (const v of VARGA_ORDER) {
      const n = VARGA_DIVISIONS[v]
      for (let s = 0; s < 12; s++)
        for (let p = 0; p < n; p++) {
          const e = vargaDeity(v, s, ((p + 0.5) * 30) / n)
          if (e === undefined) continue
          seen.add(`${v}:${e}`)
          const shown = deityIast(v, e)
          expect(shown, `${v} ${e} has no IAST name`).toBeDefined()
          expect(shown, `${v} ${e}`).toMatch(IAST_WORD)
          expect(shown, `${v} ${e}`).not.toMatch(/ṁ|sh|aa|ee|oo|w/u)
          expect(deityName(v, e)).toBe(shown)
        }
    }
    expect(seen.size).toBeGreaterThan(100)
    // the varga decides the reading of a spelling two lists share
    expect(deityName('D20', 'Anala')).toBe('Analā')
    expect(deityName('D24', 'Anala')).toBe('Anala')
    expect(deityName('D20', 'Ghora')).toBe('Ghorā')
    expect(deityName('D60', 'Ghora')).toBe('Ghora')
    expect(deityName('D60', 'Maya')).toBe('Māyā')
    expect(deityName('D24', 'Maya')).toBe('Maya')
    expect(deityName('D9', 'Rakshasa')).toBe('Rākṣasa')
    expect(deityName('D12', 'Aswini Kumara')).toBe('Aśvinīkumāra')
    // a spelling no table holds is shown as the engine gives it, never dropped
    expect(deityName('D9', 'Unlisted')).toBe('Unlisted')
  })

  it('every one of the sixty D60 amśas has an IAST name', () => {
    for (const e of SHASHTIAMSA_NAMES) {
      const shown = deityIast('D60', e)
      expect(shown, `D60 ${e} has no IAST name`).toBeDefined()
      expect(shown, e).toMatch(IAST_WORD)
      expect(shown, e).not.toMatch(/ṁ|sh|aa|ee|oo|w/u)
    }
    expect(deityName('D60', 'Apampathi')).toBe('Apāṃpati')
    expect(deityName('D60', 'Vamsakshaya')).toBe('Vaṃśakṣaya')
    expect(deityName('D60', 'Chandrarekha (Indurekha)')).toBe('Candrarekhā (Indurekhā)')
  })

  it('every santhanam8 grade and every amśa group has an IAST name', () => {
    for (let x = 0; x <= 20; x += 0.25) {
      const g = vimshopakaGrade(x, 'santhanam8')
      expect(gradeName(g), g).toMatch(IAST_WORD)
    }
    for (const names of Object.values(AMSA_GROUP_NAMES))
      for (const n of names) {
        if (n === null) continue
        expect(amsaGroupIast(n), `${n} has no IAST name`).toMatch(IAST_WORD)
        expect(amsaGroupIast(n), n).not.toMatch(/ṁ|sh|aa|ee|oo|w/u)
      }
    expect(amsaGroupName('Kimsuka')).toBe('Kiṃśuka')
    expect(amsaGroupName('Simhasana')).toBe('Siṃhāsana')
    expect(amsaGroupName('Sri Vallabha')).toBe('Śrīvallabha')
  })
})

/**
 * U8a f4 (QA coh-q3, U8.md §1.2): the Parāśara D2 tile is drawn as its two horās. vargaView `horaHalves` groups the
 * engine's D2 tokens by sign, Leo (the Sun's horā) over Cancer (the Moon's), and gives up (null: the twelve-house chart)
 * for any other method or any token outside those two signs. Over a sweep of births the engine's Parāśara D2 always
 * puts every point in Cancer or Leo (BPHS 6.5–6), so the horā form is drawn for every chart, every graha in its half.
 */
describe('the Parāśara D2 as its two horās (model/vargaView horaHalves)', () => {
  const D = DEFAULT_DISPLAY_SETTINGS
  const ALL_GROUPS = { specialLagnas: true, arudhas: true, upagrahas: true }

  it('the e2e and reference charts: Leo (Su) over Cancer (Mo), each point in the half of its engine D2 sign', () => {
    const E2E: ChartInput = { ...ANANYA, name: 'E2E Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { ...ANANYA.place, elevation: 14 } }
    for (const c of [chartWith(), computeChart(E2E, mergeCalcSettings({}))]) {
      const set = chartTokenSet(c, 'D2', 'lagna', D)
      const h = horaHalves(set, c.vargas.charts.D2?.method ?? '', 'longitude')
      expect(h, c.input.name).not.toBeNull()
      expect(h?.map((x) => [x.sign, x.lord])).toEqual([
        [5, 'Su'],
        [4, 'Mo'],
      ])
      for (const p of ['As', ...PLANET_IDS] as const) {
        const sign = (c.vargas.charts.D2?.positions[p]?.sign ?? NaN) + 1
        const half = h?.find((x) => x.tokens.some((t) => t.point === p))
        expect(half?.sign, `${c.input.name} ${p}`).toBe(sign)
      }
      expect(h?.reduce((n, x) => n + x.tokens.length, 0)).toBe(10)
      // the cell order of the charts: As first, then by degree
      for (const x of h ?? []) expect(x.tokens.map((t) => t.id)).toEqual(sortInCell(x.tokens, 'longitude').map((t) => t.id))
    }
    // the e2e chart (QA coh-q3, against the oracle): As Su Ve Sa in Cancer, Mo Ma Me Ju Ra Ke in Leo
    const e2e = horaHalves(chartTokenSet(computeChart(E2E, mergeCalcSettings({})), 'D2', 'lagna', D), 'parashara', 'canonical')
    expect(e2e?.map((x) => x.tokens.map((t) => t.id).join(' '))).toEqual(['Mo Ma Me Ju Ra Ke', 'As Su Ve Sa'])
  })

  it('any other D2 method, another varga, or a token outside Cancer and Leo is a twelve-house chart (null)', () => {
    for (const method of ['parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama'] as const) {
      const c = chartWith({ vargas: { d2: { method } } })
      expect(horaHalves(chartTokenSet(c, 'D2', 'lagna', D), c.vargas.charts.D2?.method ?? '', 'longitude'), method).toBeNull()
    }
    const c = chartWith()
    expect(horaHalves(chartTokenSet(c, 'D3', 'lagna', D), 'parashara', 'longitude')).toBeNull()
    expect(horaHalves(chartTokenSet(c, 'D2', 'moon', D), 'parashara', 'longitude')).toBeNull()
    const set = chartTokenSet(c, 'D2', 'lagna', D)
    expect(set).not.toBeNull()
    if (set) expect(horaHalves({ ...set, tokens: set.tokens.map((t, i) => (i === 1 ? { ...t, sign: 6 } : t)) }, 'parashara', 'longitude')).toBeNull()
  })

  /**
   * U8a Wave 2A close (QA: the horā tile drew the R alone in every class, so where the grid's one edge rises into S,
   * 216 px and up, Jupiter exalted and Mars debilitated in Cancer, the Moon's horā, lost their arrows in this tile
   * alone): a horā token draws the marks chartScene draws for a token at the same size class (DESIGN §4.1, D26): the R
   * alone in XS; the R, the C and the ↑ / ↓ arrow from S up. The oracle is chartScene's own scene of the same tokens at
   * the same edge, never horaMarks' rule restated. A varga token is never combust (combustion is a D1 fact,
   * labels `chartTokenSet`), so Mercury is made combust here to drive the C path, in both the scene and the horā.
   */
  it('draws the marks chartScene draws at its class: the R alone in XS; the R, the C and the arrow from S up (Jupiter R ↑ and Mars ↓ in Cancer)', async () => {
    const c = computeChart({ ...ANANYA, name: 'Chennai 10 Nov 1952', dateTime: { year: 1952, month: 11, day: 10, hour: 6, minute: 0, second: 0 } }, mergeCalcSettings({}))
    // the engine's facts the case rests on: Jupiter retrograde and exalted, Mars debilitated, both in the Moon's horā
    const d2 = c.vargas.charts.D2?.positions
    expect([d2?.Ju?.sign, d2?.Ju?.dignity?.inExaltSign, c.bodies.Ju.retrograde, d2?.Ma?.sign, d2?.Ma?.dignity?.inDebilSign]).toEqual([3, true, true, 3, true])
    const base = chartTokenSet(c, 'D2', 'lagna', D)
    if (!base) throw new Error('no D2 token set')
    expect(base.tokens.some((t) => t.combust)).toBe(false)
    const set = { ...base, tokens: base.tokens.map((t) => (t.id === 'Me' ? { ...t, combust: true } : t)) }
    const letters = markerLetters('en')
    const scene = (e: number): Map<string, { mk: string; arrow: boolean }> => {
      const sc = buildScene({
        style: 'south',
        s: e,
        pad: 1,
        dpr: 2,
        dark: true,
        set,
        focus: focusFlags(c, set, null, { kind: D.aspects.kind, grades: D.aspects.grades, on: D.aspects.mode !== 'off' }),
        extraHatch: [],
        lit: [],
        hoverHatch: new Map(),
        kbdSign: null,
        southVariant: D.south.variant,
        southLagnaMarker: D.south.lagnaMarker,
        signLabels: D.fixedSign.showSignLabels,
        frame: true,
        lagnaLordUnderline: D.chartAids.lagnaLordUnderline,
        moonRing: D.chartAids.moonRing,
        centre: null,
        detailCap: 'none',
        order: D.labels.order,
        markerLetters: letters,
        degText: (deg, d) => degreeText(deg, d, D.format.numerals),
        signAbbr: (sign) => signAbbr(sign - 1, D.labels.script),
        numeral: (n) => String(n),
        numbers: null,
        bands: null,
        tw: interAny,
        floor: TILE_EDGE,
      })
      return new Map(sc.tokens.filter((t) => !t.chip).map((t) => [t.id, { mk: t.mk?.text ?? '', arrow: t.arrow !== null }]))
    }
    for (const e of [202, 215, 216, 230, 323, 324, 444]) {
      const z = sizeClass(e, 2)
      const drawn = scene(e)
      for (const t of set.tokens) {
        const want = drawn.get(t.id)
        if (!want) continue
        const hm = horaMarks(t, z, letters)
        expect({ mk: hm.mk, arrow: hm.arrow !== null }, `${t.id} at ${e} (${z.k})`).toEqual(want)
      }
      // the three cases are drawn by the scene at this edge, so the comparison above covered them
      for (const id of ['Ju', 'Ma', 'Me']) expect(drawn.has(id), `${id} drawn at ${e}`).toBe(true)
    }
    const at = (e: number, id: string): ReturnType<typeof horaMarks> => horaMarks(set.tokens.find((t) => t.id === id)!, sizeClass(e, 2), letters)
    expect([at(202, 'Ju'), at(202, 'Ma'), at(202, 'Me')].map((m) => `${m.mk}${m.arrow ?? ''}`)).toEqual(['R', '', ''])
    expect([at(230, 'Ju'), at(230, 'Ma'), at(230, 'Me')].map((m) => `${m.mk}${m.arrow ?? ''}`)).toEqual(['Rup', 'down', 'C'])

    // The tile itself at a forced S edge (230) and at the floor (202): Jupiter's R and up arrow, Mars's down arrow and
    // Mercury's C at S, the chart's arrow shape (chartScene `arrowPath` at the class's size); none of them at XS
    const VARGAS_VIEW = '../../src/renderer/src/views/Vargas' + '.tsx'
    const STATE = '../../src/renderer/src/state' + '.tsx'
    type El = ReturnType<typeof createElement>
    const { HoraFigure } = (await import(/* @vite-ignore */ VARGAS_VIEW)) as { HoraFigure: (p: { chart: ChartResult; halves: readonly HoraHalf[]; set: ChartTokenSet; chartId: string; title: string; edge: number }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const halves = horaHalves(set, 'parashara', D.labels.order)
    if (!halves) throw new Error('no horā halves')
    const g = globalThis as { window?: unknown }
    const render = (e: number): string => {
      // the figure reads the device pixel ratio on its first render (its listener is an effect, which a static render skips)
      g.window = { devicePixelRatio: 2 }
      try {
        return renderToStaticMarkup(
          createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: D }, children: createElement(HoraFigure, { chart: c, halves, set, chartId: 't', title: 'D2 Horā', edge: e }) }),
        )
      } finally {
        delete g.window
      }
    }
    // a token's markup: from its data-id to the next token's
    const tok = (html: string, id: string): string => html.split('data-id="').find((x) => x.startsWith(`${id}"`)) ?? ''
    // Updated (U8a, w2r #12): a run starts with its baseline probe (`<i class="bl">`, from which the horā tile places its
    // rules as a chart's), so a run's markup is the probe then its letters
    const run = (letters: string): string => `<span class="mk"><i class="bl"></i>${letters}</span>`
    const s = render(230)
    const xs = render(202)
    const z = sizeClass(230, 2)
    const ab = Math.max(10, z.ab)
    const h = Math.ceil(0.72 * ab + 0.65)
    expect(tok(s, 'Ju')).toContain(run('R'))
    expect(tok(s, 'Ju')).toContain(`data-dir="up"`)
    expect(tok(s, 'Ju')).toContain(`d="${arrowPath(0, h, 'up', ab)}"`)
    expect(tok(s, 'Ma')).toContain(`d="${arrowPath(0, h, 'down', ab)}"`)
    expect(tok(s, 'Me')).toContain(run('C'))
    for (const id of ['Ju', 'Ma', 'Me']) expect(tok(xs, id), id).not.toContain('class="arw"')
    expect(tok(xs, 'Ju')).toContain(run('R'))
    expect(tok(xs, 'Me')).not.toContain('class="mk"')
    // only Jupiter and Mars are exalted or debilitated here: two arrows at S, none at XS
    expect(s.match(/class="arw"/g)?.length).toBe(2)
    expect(xs.match(/class="arw"/g)).toBeNull()
  })

  it('over 96 births and every extra point group, the Parāśara D2 is always the two horās', () => {
    let n = 0
    for (let i = 0; i < 96; i += 1) {
      const input: ChartInput = {
        ...ANANYA,
        name: `sweep ${i}`,
        dateTime: { year: 1900 + ((i * 37) % 200), month: 1 + ((i * 5) % 12), day: 1 + ((i * 11) % 28), hour: (i * 7) % 24, minute: (i * 13) % 60, second: 0 },
      }
      const c = computeChart(input, mergeCalcSettings({}))
      const h = horaHalves(chartTokenSet(c, 'D2', 'lagna', D, ALL_GROUPS), c.vargas.charts.D2?.method ?? '', 'longitude')
      expect(h, input.name).not.toBeNull()
      expect(h?.reduce((k, x) => k + x.tokens.filter((t) => t.kind === 'natal').length, 0), input.name).toBe(10)
      n += 1
    }
    expect(n).toBe(96)
  })
})
