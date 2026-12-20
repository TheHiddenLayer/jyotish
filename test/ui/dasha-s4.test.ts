/**
 * Daśā explorer, Wave 2A (S4 and the U4 fixes of this pass; docs/spec/redesign/U4.md, plan-final §6 S4):
 * - E14-BIRTH-01 (display §9.6.5 item 6): the periods that start at the birth read the birth's wall time, and their
 *   Age at start is `0y 0m 0d`, on the three local-midnight births of the vector, under both of its settings;
 * - the lanes' chips and labels stay inside the strokes that bound their segment, the current outline included, over
 *   generated lanes (seeded; the property, not pinned instants);
 * - the unknown-time candidates the explorer offers (UT-6), and the moment each candidate's periods are computed for.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeChart, expandDasha, initEphemeris, mergeCalcSettings } from '@engine/index'
import { calendarAge, formatLeft, formatTruncated, formatYmd, wallPartsAt, type WallParts } from '../../src/shared/format'
import type { CalcSettings, ChartInput, ChartResult, DashaPeriod, PointId } from '../../src/shared/types'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LANE, LANE_FONT, RUN_DOT, ageAtStart, ashtottariApplicabilityNote, flattenTree, instantWall, layoutLanes, periodDuration, periodId, textExtent, treeHeaderTitle, type BirthAnchor, type DashaNote } from '../../src/renderer/src/model/dasha'
import { birthWallParts, chartZone } from '../../src/renderer/src/model/time'
import { ashtottariApplicabilityOpen, atWorkingMoment, candidateInput, candidateTreeHolds, dashaCandidateState, dashaChooserHint, dashaViewSystem, degMinOpen, pickSeed, pickedSeed, pickedSeedChain, seedBalanceOpen, seedMd1Ends, seedMoon, seedNakshatraOpen, treeSeed, useDashaViewHint, type DashaCandidateRow, type SeedMoon } from '../../src/renderer/src/model/dashaCandidates'
import { VARIES_SR, VARIES_TITLE, cellVaryKeys, ownedHouses } from '../../src/renderer/src/components/planetFacts'
import { pointName } from '../../src/renderer/src/model/names'

initEphemeris(resolve('resources/ephe'))

type Vector = { id: string; input: Record<string, unknown>; expected: Record<string, unknown> }
const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E14.json'), 'utf8')) as { vectors: Vector[] }
const vector = (id: string): Vector => {
  const v = FIX.vectors.find((x) => x.id === id)
  if (!v) throw new Error(`no vector ${id}`)
  return v
}
const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
const dateOf = (w: Pick<WallParts, 'year' | 'month' | 'day'>): string => `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`
const timeOf = (w: WallParts): string => `${pad(w.hour)}:${pad(w.minute)}:${pad(Math.floor(w.second))}`

describe('E14-BIRTH-01: periods that start at the birth (display §9.6.5 item 6)', () => {
  const v = vector('E14-BIRTH-01')
  const cases = v.input['cases'] as { label: string; input: ChartInput }[]
  const patches = v.input['settings'] as Parameters<typeof mergeCalcSettings>[0][]
  it('the vector is the one the request names: three local-midnight births, Chara to level 3, sidereal and calendar years', () => {
    expect(cases.map((c) => c.label)).toEqual(['New York 2005-01-01 00:00 EST', 'Tokyo 1998-07-01 00:00 JST', '2012-03-01 00:00 LMT at 72.8777 E (4 x 72.8777 = 291.5108 min)'])
    expect(patches).toHaveLength(2)
    expect(v.expected['ageFromEnteredDate']).toBe('0y 0m 0d')
  })
  for (const [k, patch] of patches.entries()) {
    for (const c of cases) {
      it(`${c.label}, settings ${k + 1}: MD 1, AD 1 and PD 1 start at the entered wall time, age 0y 0m 0d; every later period has an age`, () => {
        const s: CalcSettings = mergeCalcSettings(patch)
        const chart = computeChart(c.input, s)
        const t = chart.dashas.chara
        const zone = chartZone(chart.input, chart.time)
        const birth: BirthAnchor = { jdUt: t.jdBirthUt, wall: birthWallParts(chart.input, chart.time, zone) }
        const md1 = t.periods[0] as DashaPeriod
        const ad1 = (md1.children ?? [])[0] as DashaPeriod
        const calZone = t.calendarZone ? { calendarZone: t.calendarZone } : {}
        const pdsOf = (ad: DashaPeriod): DashaPeriod[] => expandDasha({ parent: ad, depth: 1, jdBirthUt: t.jdBirthUt, settings: s, ...calZone })
        const pd1 = pdsOf(ad1)[0] as DashaPeriod
        const entered = c.input.dateTime
        // The premise (the defect): read as UTC the start is 23:59:59 the day before, and calendarAge from that throws.
        const read = wallPartsAt(md1.startJdUt, zone)
        expect(dateOf(read) < dateOf(entered)).toBe(true)
        expect(() => calendarAge(entered, read)).toThrow(RangeError)
        for (const p of [md1, ad1, pd1]) {
          expect(p.startJdUt).toBe(t.jdBirthUt)
          const w = instantWall(p.startJdUt, zone, birth)
          expect(`${dateOf(w)} ${timeOf(w)}`).toBe(`${dateOf(entered)} ${timeOf({ ...entered, second: entered.second })}`)
          const age = ageAtStart(p, zone, birth)
          expect(age && formatYmd(age, { form: 'full' })).toBe(v.expected['ageFromEnteredDate'])
        }
        // Every other period of MD 1 (and every later MD) starts after the birth: an age, never a throw, never negative.
        const all = [...t.periods, ...(md1.children ?? []), ...(md1.children ?? []).flatMap(pdsOf)]
        for (const p of all) {
          const age = ageAtStart(p, zone, birth)
          expect(age).not.toBeNull()
          expect(age!.years >= 0 && age!.months >= 0 && age!.days >= 0).toBe(true)
        }
        // A period before the birth (none in Chara) has no age; the next MD's age is its whole years.
        expect(ageAtStart({ startJdUt: t.jdBirthUt - 1e-6 }, zone, birth)).toBeNull()
        const md2 = t.periods.find((p) => !p.zeroLength && p.startJdUt > t.jdBirthUt)!
        expect(ageAtStart(md2, zone, birth)!.years).toBeGreaterThan(0)
      })
    }
  }
  it('New York 2005-01-01 00:00: the period inspector dates Cara MD 1 at the entered wall time, in Starts and in its derivation (QA U4-f2: the inspector read the start as UTC, 2004-12-31)', async () => {
    type El = ReturnType<typeof createElement>
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const s = mergeCalcSettings(patches[0]!)
    const chart = computeChart(cases[0]!.input, s)
    const md1 = chart.dashas.chara.periods[0] as DashaPeriod
    const html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(PeriodInspector, { chart, p: md1 }) }))
    // Read as UTC the start is 2004-12-31 23:59 (the premise above); the inspector reads the birth as entered.
    expect(/<dt>Starts<\/dt><dd><span class="num">([^<]*)<\/span>/.exec(html)?.[1]).toBe('2005-01-01 00:00')
    const step1 = /<ol class="why"><li class="why-step">([\s\S]*?)<\/li>/.exec(html)?.[1] ?? ''
    expect(/<span class="tm">([^<]*)<\/span>/.exec(step1)?.[1]).toBe('2005-01-01')
    expect(html).not.toContain('2004-12-31')
  })
  it('a start after the birth instant that still reads the previous date (within |UT1 − UTC| of a midnight birth) is age 0, not a throw', () => {
    const c = cases[0]!
    const chart = computeChart(c.input, mergeCalcSettings(patches[0]!))
    const zone = chartZone(chart.input, chart.time)
    const birth: BirthAnchor = { jdUt: chart.time.jdUt, wall: birthWallParts(chart.input, chart.time, zone) }
    const later = { startJdUt: chart.time.jdUt + 0.2 / 86_400 }
    expect(dateOf(wallPartsAt(later.startJdUt, zone))).toBe('2004-12-31')
    expect(ageAtStart(later, zone, birth)).toEqual({ years: 0, months: 0, days: 0 })
    // Read with its own wall time (not the birth's): only the birth instant itself takes the birth's wall time.
    expect(dateOf(instantWall(later.startJdUt, zone, birth))).toBe('2004-12-31')
  })
})

// ---------------------------------------------------------------------------------------------------
// The lanes' chips and labels inside their segment's strokes (U4 open item; §4.7 rules 1, 3, 5), over generated lanes
// ---------------------------------------------------------------------------------------------------

/** mulberry32: a small seeded generator, so a failing case is reproducible from its seed. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The dots drawn wider than their run, each on its chip (`wide-ko`): the chip as drawn, its label, and the run's fill
 * span [x, x + w] (the fill of the label's title under the chip's middle). Such a chip is drawn over its run's own edge
 * strokes and no other (model/dasha.ts wideDot).
 */
function wideChips(out: ReturnType<typeof layoutLanes>): { chip: [number, number, number, number]; text: string; span: [number, number] }[] {
  const got: { chip: [number, number, number, number]; text: string; span: [number, number] }[] = []
  let chip: [number, number, number, number] | null = null
  for (const q of out.prims) {
    if (q.k === 'rect' && q.cls.includes(' wide-ko') && !q.cls.startsWith('sel-w')) chip = [q.x, q.y, q.x + q.w, q.y + q.h]
    if (q.k !== 'label') continue
    if (chip) {
      const c = chip
      const mid = (c[0] + c[2]) / 2
      // The run's fill: of the label's title, under the chip, nearest the chip's middle (titles repeat across a lane's cycles).
      const fills = out.prims.flatMap((f) => (f.k === 'rect' && (f.cls === 'seg-a' || f.cls === 'seg-b') && f.title === q.title && f.x < c[2] && c[0] < f.x + f.w && f.y <= c[1] && c[3] <= f.y + f.h ? [f] : []))
      const off = (f: { x: number; w: number }): number => Math.max(0, f.x - mid, mid - (f.x + f.w))
      const fill = fills.sort((a, b) => off(a) - off(b))[0]
      if (!fill) throw new Error(`no fill for the wide dot of “${q.title}”`)
      got.push({ chip: c, text: q.rows.map((r) => r.text).join(' '), span: [fill.x, fill.x + fill.w] })
    }
    chip = null
  }
  return got
}
/**
 * Is a stroke one of a wide dot's own run edges? The boundary at the run's start or end (its centre within 0.6 px of
 * the fill's edge: the boundary sits at round(x) + 0.5, the fill at x to 0.1 px), or a side of the run's own current
 * outline (the outline that starts at the run's start and ends inside it). A neighbour's boundary or outline lies a
 * labelled segment's width away.
 */
function ownEdge(k: { cls: string; b: [number, number, number, number]; rx?: number; rw?: number }, span: [number, number]): boolean {
  const cx = (k.b[0] + k.b[2]) / 2
  if (k.b[2] - k.b[0] > 1 + 1e-6) return false
  if (k.cls === 'boundary') return Math.abs(cx - (span[0] + 0.5)) <= 0.6 || Math.abs(cx - (span[1] + 0.5)) <= 0.6
  if (k.cls === 'cur-o' && k.rx !== undefined && k.rw !== undefined) return Math.abs(k.rx - (span[0] + 0.5)) <= 0.6 && k.rx + k.rw <= span[1] + 0.6
  return false
}

describe('the lanes’ chips and labels stay inside their segment’s strokes (generated lanes, seeded)', () => {
  type Box = [number, number, number, number]
  const KEYS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const
  const DEVA: Record<string, string> = { Su: 'सू', Mo: 'चं', Ma: 'मं', Me: 'बु', Ju: 'गु', Ve: 'शु', Sa: 'श', Ra: 'रा', Ke: 'के' }
  const YOG: Record<string, string> = { Su: 'Piṅgalā', Mo: 'Maṅgalā', Ma: 'Bhrāmarī', Me: 'Bhadrikā', Ju: 'Dhanyā', Ve: 'Siddhā', Sa: 'Ulkā', Ra: 'Saṅkaṭā', Ke: 'Saṅkaṭā' }
  const measure = (t: string, px: number, w: 400 | 500 | 600): number => [...t].length * px * (w === 600 ? 0.6 : 0.56)
  const deva = (s: string, px: number): [number, number] => [px * (/[ेैिींँ]|र्/.test(s) ? 0.896 : /[ऀ-ॿ]/.test(s) ? 0.632 : 0.737), px * (/[ुूृ]/.test(s) ? 0.277 : 0.011)]
  const period = (path: string[], a: number, b: number, birth: number): DashaPeriod => ({
    system: 'vimshottari',
    level: path.length,
    key: path[path.length - 1] as DashaPeriod['key'],
    path: path as DashaPeriod['path'],
    startJdUt: a,
    endJdUt: b,
    beforeBirth: b <= birth,
    startYearsFromBirth: (a - birth) / 365.25,
    endYearsFromBirth: (b - birth) / 365.25,
  })
  /** Children of [a, b): n parts with random weights (some tiny, so runs and bands occur). */
  const split = (r: () => number, parent: string[], a: number, b: number, birth: number): DashaPeriod[] => {
    const n = 3 + Math.floor(r() * 10)
    const w = Array.from({ length: n }, () => (r() < 0.25 ? 0.01 + r() * 0.05 : 0.2 + r()))
    const tot = w.reduce((s, x) => s + x, 0)
    const out: DashaPeriod[] = []
    let t = a
    w.forEach((x, i) => {
      const e = i === n - 1 ? b : t + ((b - a) * x) / tot
      out.push(period([...parent, KEYS[Math.floor(r() * 9)]!], t, e, birth))
      t = e
    })
    return out
  }
  /** One generated drawing: a life lane and two zoomed lanes, now often just inside a period's start (the pin over its label). */
  const generate = (seed: number): Parameters<typeof layoutLanes>[0] => {
    const r = rng(seed)
    const W = 806 + Math.floor(r() * 900)
    const t0 = 2_440_000 + r() * 20_000
    const nMd = 4 + Math.floor(r() * 9)
    const birthMode = r()
    const mds: DashaPeriod[] = []
    let t = t0
    const birth0 = birthMode < 0.5 ? t0 : t0 + r() * 3000
    for (let i = 0; i < nMd; i++) {
      const len = 365.25 * (r() < 0.2 ? 0.5 + r() * 2 : 2 + r() * 18)
      mds.push(period([KEYS[i % 9]!], t, t + len, birth0))
      t += len
    }
    const md = mds[Math.floor(r() * nMd)]!
    const ads = split(r, md.path as string[], md.startJdUt, md.endJdUt, birth0)
    const ad = ads[Math.floor(r() * ads.length)]!
    const pds = split(r, ad.path as string[], ad.startJdUt, ad.endJdUt, birth0)
    const px = (W - LANE.rightPad - LANE.L) / (ad.endJdUt - ad.startJdUt)
    const pick = r()
    const target = pick < 0.5 ? pds[Math.floor(r() * pds.length)]! : pick < 0.75 ? ads[Math.floor(r() * ads.length)]! : mds[Math.floor(r() * nMd)]!
    const lanePx = target.level === 3 ? px : target.level === 2 ? (W - LANE.rightPad - LANE.L) / (md.endJdUt - md.startJdUt) : (W - LANE.rightPad - LANE.L) / (t - t0)
    const now = pick < 0.9 ? target.startJdUt + (r() * 40) / lanePx : t0 + r() * (t - t0)
    const script = r()
    const forms = (p: DashaPeriod): string[] => (script < 0.4 ? [String(p.key)] : script < 0.7 ? [DEVA[String(p.key)]!] : [YOG[String(p.key)]!, String(p.key)])
    const sel = (ps: readonly DashaPeriod[]): DashaPeriod | null => (r() < 0.5 ? null : ps[Math.floor(r() * ps.length)]!)
    return {
      W,
      now,
      jdBirth: birth0,
      zone: { kind: 'fixed', offsetMinutes: 330 },
      lanes: [
        { periods: mds, t0, t1: t, gutter: ['Life', 'Mahādaśā'], selected: sel(mds) },
        { periods: ads, t0: md.startJdUt, t1: md.endJdUt, gutter: [`${String(md.key)} MD`, 'Antardaśā'], selected: sel(ads) },
        { periods: pds, t0: ad.startJdUt, t1: ad.endJdUt, gutter: [`${String(ad.key)} AD`, 'Pratyantardaśā'], selected: sel(pds) },
      ],
      forms,
      title: (p) => p.path.join('›'),
      preTitle: () => 'Before birth',
      nowText: 'now 2026-12-07 10:48',
      nowYear: '2026',
      measure,
      ink: script >= 0.4 && script < 0.7 ? deva : undefined,
    }
  }
  /** The pixels a 1 px stroke paints (crisp edges): a vertical line at x, a rect's four edges. */
  const strokes = (out: ReturnType<typeof layoutLanes>): { cls: string; b: Box; rx?: number; rw?: number }[] => {
    const s: { cls: string; b: Box; rx?: number; rw?: number }[] = []
    for (const q of out.prims) {
      if (q.k === 'line' && q.cls === 'seg-o' && q.x1 === q.x2) s.push({ cls: 'boundary', b: [q.x1 - 0.5, q.y1, q.x1 + 0.5, q.y2] })
      if (q.k === 'rect' && (q.cls === 'cur-o' || q.cls === 'seg-o lane-o')) {
        const c = q.cls === 'cur-o' ? 'cur-o' : 'lane-o'
        const rect = { rx: q.x, rw: q.w }
        s.push({ cls: c, b: [q.x - 0.5, q.y - 0.5, q.x + 0.5, q.y + q.h + 0.5], ...rect })
        s.push({ cls: c, b: [q.x + q.w - 0.5, q.y - 0.5, q.x + q.w + 0.5, q.y + q.h + 0.5], ...rect })
        s.push({ cls: c, b: [q.x - 0.5, q.y - 0.5, q.x + q.w + 0.5, q.y + 0.5], ...rect })
        s.push({ cls: c, b: [q.x - 0.5, q.y + q.h - 0.5, q.x + q.w + 0.5, q.y + q.h + 0.5], ...rect })
      }
    }
    return s
  }
  const overlap = (a: Box, b: Box): number => Math.min(Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])))
  const N = 400
  it(`over ${N} generated drawings: no chip covers a stroke, no label's text touches the current outline, and the audit says so`, () => {
    const bad: string[] = []
    let chips = 0
    let curLabels = 0
    let wide = 0
    for (let seed = 1; seed <= N; seed++) {
      const inp = generate(seed)
      const out = layoutLanes(inp)
      const st = strokes(out)
      // A run's dot wider than the run (QA U4-f2: such a run took in its labelled neighbour before) sits on a chip drawn
      // over the run's own edges, as the knock-out chip is over the pin's stem: those strokes alone may run under it.
      const wides = wideChips(out)
      wide += wides.length
      const ownOf = (c: Box): [number, number] | null => wides.find((w) => w.chip.every((v, i) => Math.abs(v - c[i]!) < 1e-6))?.span ?? null
      for (const q of out.prims) {
        if (q.k !== 'rect' || !q.cls.endsWith(' pin-ko')) continue
        chips += 1
        const c: Box = [q.x, q.y, q.x + q.w, q.y + q.h]
        const span = q.cls.includes(' wide-ko') ? ownOf(c) : null
        for (const k of st) if (overlap(c, k.b) > 1e-6 && !(span && ownEdge(k, span))) bad.push(`seed ${seed}: chip [${c.map((v) => v.toFixed(2)).join(', ')}] covers a ${k.cls} stroke [${k.b.map((v) => v.toFixed(2)).join(', ')}]`)
      }
      const cur = st.filter((k) => k.cls === 'cur-o')
      for (const q of out.prims) {
        if (q.k !== 'label') continue
        // A wide dot's own current outline runs under its chip (above): only the part of the dot outside the chip counts.
        const w = wides.find((x) => x.text === q.rows.map((r) => r.text).join(' ') && q.rows[0]!.x >= x.chip[0] && q.rows[0]!.x <= x.chip[2] && q.rows[0]!.y >= x.chip[1] && q.rows[0]!.y <= x.chip[3])
        for (const row of q.rows) {
          const f = row.cls === 'seg-d' ? LANE_FONT.date : LANE_FONT.key
          const [up, down] = textExtent(row.text, f, inp.ink)
          // The text's advance box against the pixels the stroke paints (rule 1 as the audit holds it: its ±0.5 px pad
          // around a text stands for the stroke's half width about its centre line, already in the pixel box here).
          const t: Box = [row.x, row.y - up, row.x + measure(row.text, f.px, f.w), row.y + down]
          const inChip = (k: { b: Box }): boolean => {
            if (!w) return false
            const i: Box = [Math.max(t[0], k.b[0]), Math.max(t[1], k.b[1]), Math.min(t[2], k.b[2]), Math.min(t[3], k.b[3])]
            return i[0] >= w.chip[0] - 1e-6 && i[2] <= w.chip[2] + 1e-6 && i[1] >= w.chip[1] - 1e-6 && i[3] <= w.chip[3] + 1e-6
          }
          const touched = cur.filter((k) => overlap(t, k.b) > 1e-6 && !(w && ownEdge(k, w.span) && inChip(k)))
          for (const k of touched) bad.push(`seed ${seed}: “${row.text}” at ${row.x} touches the current outline [${k.b.map((v) => v.toFixed(2)).join(', ')}]`)
          if (!touched.length && row.cls.includes('cur')) curLabels += 1
        }
      }
      const said = out.errors.filter((e) => /cur-o|chip/.test(e))
      if (said.length) bad.push(`seed ${seed}: audit ${said.join('; ')}`)
    }
    expect(chips).toBeGreaterThan(100)
    expect(curLabels).toBeGreaterThan(100)
    expect(wide).toBeGreaterThan(20)
    expect(bad.slice(0, 12), `${bad.length} failures`).toEqual([])
  })
})

describe('a run mark never takes in a segment that holds its own key (QA U4-f2: Cara `+2` over Mithuna at 1280; generated lanes, seeded)', () => {
  // Cara-like lanes: signs of 1 to 12 years (many of one year, as Vṛṣabha's), at drawing widths from a 200 % zoom's to
  // a wide window's, now and the birth anywhere; one-line life lanes and two-line zoomed lanes; the dot measured as the
  // bundled Inter draws it (600 10.5 px: advance 5.296875, ink 1.00 to 4.28 px across, 4.69 to 1.40 px above the
  // baseline; measured in Electron with getComputedTextLength and canvas TextMetrics), as the drawing passes it
  // (DashaTimeline `dotInk`). Each drawing is also laid out without the ink, as before the drawing has read its face:
  // the dot's box is then its advance over the em box, wider than the dot, and a run narrower than that box and its
  // chip (a one-year sign between a current segment's outline and the lane's end) is reported, not drawn.
  const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
  const KEY_W: Record<string, number> = { Ar: 11.8125, Ta: 12.203125, Ge: 14.078125, Cn: 14.171875 }
  const DOT = 5.296875
  const measure = (t: string, px: number, w: 400 | 500 | 600): number => {
    if (t === RUN_DOT) return (DOT * px) / 10.5
    if (w === 600 && px === 10.5 && KEY_W[t] !== undefined) return KEY_W[t]!
    return [...t].length * px * (w === 600 ? 0.6 : 0.56)
  }
  const DOT_INK = [1.0023994445800781, -4.68603515625, 4.283649444580078, -1.40478515625] as const
  const sign = (k: number, a: number, b: number, birth: number, cycle: number): DashaPeriod => ({
    system: 'chara',
    level: 1,
    key: k as DashaPeriod['key'],
    path: [k] as DashaPeriod['path'],
    startJdUt: a,
    endJdUt: b,
    beforeBirth: b <= birth,
    startYearsFromBirth: (a - birth) / 365.25,
    endYearsFromBirth: (b - birth) / 365.25,
    cycle,
  })
  const generate = (seed: number, ink: boolean): { inp: Parameters<typeof layoutLanes>[0]; forms: (p: DashaPeriod) => string[] } => {
    const r = rng(seed)
    const W = 420 + Math.floor(r() * 1300)
    const t0 = 2_444_000 + r() * 10_000
    const n = 12 + Math.floor(r() * 13)
    const ps: DashaPeriod[] = []
    let t = t0
    for (let i = 0; i < n; i++) {
      const y = r() < 0.3 ? 1 : 1 + Math.floor(r() * 12)
      // Each period its own key (the mark names its members by path); drawn as the sign `key mod 12`.
      ps.push(sign(i, t, t + y * 365.25, t0, 1 + Math.floor(i / 12)))
      t += y * 365.25
    }
    const forms = (p: DashaPeriod): string[] => [SIGNS[Number(p.key) % 12]!]
    const now = r() < 0.8 ? t0 + r() * (t - t0) : t + 400
    const two = r() < 0.4
    // Two lanes: one period over the whole span (its own key, so the marks name each lane's members apart), and the
    // signs zoomed under it.
    const whole = sign(99, t0, t, t0, 1)
    const lanes = two
      ? [
          { periods: [whole], t0, t1: t, gutter: ['Life', 'Mahādaśā'] as const },
          { periods: ps, t0, t1: t, gutter: ['Cn MD', 'Antardaśā'] as const, zoom: { p: whole, label: (d: string) => `${d} MD` } },
        ]
      : [{ periods: ps, t0, t1: t, gutter: ['Life', 'Mahādaśā'] as const }]
    return {
      forms,
      inp: {
        W,
        now,
        jdBirth: r() < 0.5 ? t0 : t0 + r() * 2000,
        zone: { kind: 'fixed', offsetMinutes: 330 },
        lanes,
        forms,
        title: (p) => p.path.join('›'),
        preTitle: () => 'Before birth',
        nowText: 'now 2026-12-07 10:48',
        nowYear: '2026',
        measure,
        dotInk: ink ? DOT_INK : undefined,
      },
    }
  }
  const N = 300
  /** The marks that take in a segment holding its own key, lane by lane. */
  const swallowed = (seed: number, inp: Parameters<typeof layoutLanes>[0], forms: (p: DashaPeriod) => string[], out: ReturnType<typeof layoutLanes>): string[] => {
    const bad: string[] = []
    for (const [li, spec] of inp.lanes.entries()) {
      const R = inp.W - LANE.rightPad
      const X = (jd: number): number => LANE.L + ((jd - spec.t0) / (spec.t1 - spec.t0)) * (R - LANE.L)
      // A segment's room from a + 3 to its end (the current one's: to its outline's inner edge, as the layout holds it).
      const room = (p: DashaPeriod): number => {
        const a = Math.max(X(p.startJdUt), LANE.L)
        const b = Math.min(X(p.endJdUt), R)
        const cur = p.startJdUt <= inp.now && inp.now < p.endJdUt
        return (cur ? Math.round(a) + Math.max(1, Math.round(b - a) - 1) : b) - (a + 3)
      }
      const need = (p: DashaPeriod): number => Math.min(...forms(p).map((k) => measure(k, 10.5, 600))) + 2
      for (const m of out.marks) {
        const members = m.slice(m.indexOf(': ') + 2).split(', ')
        for (const path of members) {
          const p = spec.periods.find((q) => q.path.join('›') === path)
          if (!p || X(p.endJdUt) - X(p.startJdUt) < 2) continue
          if (room(p) >= need(p)) bad.push(`seed ${seed} lane ${li}: “${m}” takes in ${path}, which holds its key (room ${room(p).toFixed(1)} ≥ ${need(p).toFixed(1)})`)
        }
      }
    }
    return bad
  }
  /** The texts a wide dot's chip meets (its own dot aside): a chip painted over a label before it would hide it. */
  const chipOverText = (seed: number, out: ReturnType<typeof layoutLanes>, ink: boolean): string[] => {
    const bad: string[] = []
    const rows = out.prims.flatMap((q) => (q.k === 'label' ? q.rows : []))
    // The dot's box as the layout holds it: its ink, or without it its advance over the em box.
    const dot = ink ? DOT_INK : [0, -10.5 * 0.78, DOT, 10.5 * 0.24]
    for (const w of wideChips(out))
      for (const r of rows) {
        // Its own dot: inside the chip (r1 writes the dot's x to 0.1 px).
        if (r.text === RUN_DOT && r.x + dot[0]! >= w.chip[0] - 0.05 && r.x + dot[2]! <= w.chip[2] + 0.05 && r.y + dot[1]! >= w.chip[1] - 1e-6 && r.y + dot[3]! <= w.chip[3] + 1e-6) continue
        const f = r.cls === 'seg-d' ? LANE_FONT.date : LANE_FONT.key
        const [up, down] = textExtent(r.text, f)
        const t = [r.x, r.y - up, r.x + measure(r.text, f.px, f.w), r.y + down]
        if (t[0]! < w.chip[2] && w.chip[0] < t[2]! && t[1]! < w.chip[3] && w.chip[1] < t[3]!) bad.push(`seed ${seed}: the chip of “${w.text}” at ${w.chip[0]} meets “${r.text}” at ${r.x}`)
      }
    return bad
  }
  it(`over ${N} generated drawings with the dot's ink: every mark's members are too narrow for their own key, every segment is labelled or marked (a dot wider than its run on its chip), and the audit is clean`, () => {
    const bad: string[] = []
    let marks = 0
    let alone = 0
    let wide = 0
    for (let seed = 1; seed <= N; seed++) {
      const { inp, forms } = generate(seed, true)
      const out = layoutLanes(inp)
      bad.push(...swallowed(seed, inp, forms, out), ...chipOverText(seed, out, true))
      marks += out.marks.length
      alone += out.marks.filter((m) => !m.includes(', ')).length
      wide += wideChips(out).length
      if (out.unlabeled.length) bad.push(`seed ${seed}: unlabelled ${out.unlabeled.join('; ')}`)
      if (out.errors.length) bad.push(`seed ${seed}: audit ${out.errors.slice(0, 3).join('; ')}`)
    }
    // The generator makes short signs at every width: marks of one sign and of several occur, and dots wider than their run.
    expect(marks).toBeGreaterThan(200)
    expect(alone).toBeGreaterThan(100)
    expect(wide).toBeGreaterThan(50)
    expect(bad.slice(0, 12), `${bad.length} failures`).toEqual([])
  })
  it(`the same ${N} drawings without the dot's ink: no mark takes in a segment holding its key, and a run its box cannot hold is reported (unlabeled, an audit error), never drawn over a stroke or a label`, () => {
    const bad: string[] = []
    let reported = 0
    for (let seed = 1; seed <= N; seed++) {
      const { inp, forms } = generate(seed, false)
      const out = layoutLanes(inp)
      bad.push(...swallowed(seed, inp, forms, out), ...chipOverText(seed, out, false))
      reported += out.unlabeled.length
      const said = out.errors.filter((e) => e.startsWith('lanes: unlabeled '))
      if (said.length !== out.unlabeled.length) bad.push(`seed ${seed}: ${out.unlabeled.length} unlabelled, ${said.length} said`)
      const other = out.errors.filter((e) => !e.startsWith('lanes: unlabeled '))
      if (other.length) bad.push(`seed ${seed}: audit ${other.slice(0, 3).join('; ')}`)
    }
    // Rare: fewer than one drawing in ten has such a run (a guard that the fallback is not what draws the dots).
    expect(reported).toBeLessThan(N / 10)
    expect(bad.slice(0, 12), `${bad.length} failures`).toEqual([])
  })
})

describe('the unknown-time candidates the explorer offers (UT-6, UX-011) and the birth each one’s periods are computed for', () => {
  type E15 = { id: string; input: { place: { lat: number; lon: number; elevation: number; tz: string }; date: string; settings: Parameters<typeof mergeCalcSettings>[0] } }
  const E15 = JSON.parse(readFileSync(resolve('test/fixtures/external/E15.json'), 'utf8')) as { vectors: E15[] }
  const unknownChart = (id: string, extra: Parameters<typeof mergeCalcSettings>[0] = {}): { input: ChartInput; s: CalcSettings; chart: ReturnType<typeof computeChart> } => {
    const v = E15.vectors.find((x) => x.id === id)!
    const [y, m, d] = v.input.date.split('-').map(Number) as [number, number, number]
    const input: ChartInput = { name: id, dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place: { name: id, ...v.input.place }, timeMode: 'zone', timeKnown: false }
    const s = mergeCalcSettings({ ...v.input.settings, ...extra } as Parameters<typeof mergeCalcSettings>[0])
    return { input, s, chart: computeChart(input, s, { sensitivity: false }) }
  }
  // E15-V01: three Viṃśottarī seeds in New Delhi on 2026-12-25 (Ārdrā, Punarvasu, Puṣya); E15-V05: two Aṣṭottarī
  // groups (Ma, Me); E15-V36: Buffalo 1883-11-18 under calendar years, the day across the birthplace clock's change from
  // local mean time to EST at 17:00Z (so a candidate's clock time is on the segment of its own instant).
  for (const id of ['E15-V01', 'E15-V05', 'E15-V36']) {
    it(`${id}: each system's candidates, one holding the working moment; each candidate's computed tree is a birth in its span with its seed lord, its first MD ending within the engine's bounds`, () => {
      const { s, chart } = unknownChart(id)
      expect(dashaCandidateState(chart, 'chara')).toEqual({ kind: 'unavailable', reason: 'lagnaSeed' })
      let rows = 0
      for (const system of ['vimshottari', 'yogini', 'ashtottari'] as const) {
        const st = dashaCandidateState(chart, system)
        if (st.kind !== 'choose') throw new Error(`${system}: ${st.kind}`)
        expect(st.rows.length).toBeGreaterThanOrEqual(1)
        expect(st.rows.length).toBeLessThanOrEqual(system === 'ashtottari' ? 2 : 3)
        expect(new Set(st.rows.map((r) => r.id)).size).toBe(st.rows.length)
        expect(st.rows.filter((r) => r.working)).toHaveLength(1)
        for (const r of st.rows) {
          rows += 1
          expect(r.at).toBeGreaterThanOrEqual(r.c.utWindow.start)
          expect(r.at).toBeLessThan(r.c.utWindow.end)
          // The working candidate's tree is the chart's own.
          const tree = r.working ? chart.dashas[system] : computeChart(candidateInput(chart, r.at), s, { sensitivity: false }).dashas[system]
          if (r.working) expect(r.at).toBe(chart.unknownTime!.workingJdUt)
          expect(candidateTreeHolds(tree, r)).toBe(true)
          const md1 = tree.periods.find((p) => p.startJdUt <= tree.jdBirthUt && tree.jdBirthUt < p.endJdUt)!
          if (r.c.md1EndEarliest !== null) expect(md1.endJdUt).toBeGreaterThanOrEqual(r.c.md1EndEarliest - 1e-6)
          if (r.c.md1EndLatest !== null) expect(md1.endJdUt).toBeLessThanOrEqual(r.c.md1EndLatest + 1e-6)
        }
      }
      if (id === 'E15-V01') expect(dashaCandidateState(chart, 'vimshottari')).toMatchObject({ rows: [{ c: { seedLord: 'Ra' } }, { c: { seedLord: 'Ju' } }, { c: { seedLord: 'Sa' } }] })
      expect(rows).toBeGreaterThanOrEqual(3)
    })
  }
  it('a candidate computed away from the working moment is a birth on a whole minute of the chart’s clock, read on the segment in force at its instant, and resolves back to it', () => {
    const { s, chart } = unknownChart('E15-V36')
    const rows = (['vimshottari', 'yogini', 'ashtottari'] as const).flatMap((system) => (dashaCandidateState(chart, system) as { rows: { working: boolean; at: number }[] }).rows)
    for (const r of rows.filter((x) => !x.working)) expect(candidateInput(chart, r.at).dateTime.second).toBe(0)
    // Buffalo kept its mean time (−5:15:30.809) until 17:00Z, then EST: one instant on each side of the change.
    const jd = (h: number): number => Date.UTC(1883, 10, 18, h) / 86_400_000 + 2_440_587.5
    for (const [h, off] of [
      [8, -315.51348],
      [20, -300],
    ] as const) {
      const inp = candidateInput(chart, jd(h))
      expect(inp.timeKnown).toBe(true)
      expect(inp.ishtakala).toBeUndefined()
      expect(inp.pinnedResolution).toBeUndefined()
      expect(inp.offsetChoice?.offsetMinutes).toBeCloseTo(off, 4)
      const back = computeChart(inp, s, { sensitivity: false })
      expect(Math.abs(back.time.jdUt - jd(h)) * 86_400).toBeLessThan(2)
    }
  })
  it('the seed picked is kept per chart trees and system, and the inspector’s empty state says what the chooser asks for until one is (QA U4-f2: it said “select a period in the tree” over the chooser)', () => {
    const { chart } = unknownChart('E15-V01')
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const words = (h: ReturnType<typeof dashaChooserHint>): string | null => h && h.map((x) => (typeof x === 'string' ? x : x.sa)).join('')
    expect(pickedSeed(chart, 'vimshottari')).toBeNull()
    expect(words(dashaChooserHint({ state: st, row: null }))).toBe('Pick a seed to draw its periods; then select a period in the tree.')
    expect(words(dashaChooserHint({ state: dashaCandidateState(chart, 'chara'), row: null }))).toBe('While the birth time is unknown this system has no periods to draw. Choose another daśā system in the view bar.')
    const row = st.rows.find((r) => !r.working)!
    pickSeed(chart, 'vimshottari', row.id)
    expect(pickedSeed(chart, 'vimshottari')).toBe(row.id)
    expect(pickedSeed(chart, 'yogini')).toBeNull()
    // A tree drawn: the inspector's own hint (or the period) stands.
    expect(dashaChooserHint({ state: st, row })).toBeNull()
    // ⌘S and a file read back give the tab a new chart object around the same trees: the pick stays; a recompute does not.
    expect(pickedSeed({ ...chart }, 'vimshottari')).toBe(row.id)
    expect(pickedSeed(unknownChart('E15-V01').chart, 'vimshottari')).toBeNull()
    pickSeed(chart, 'vimshottari', null)
    expect(pickedSeed(chart, 'vimshottari')).toBeNull()
  })
  it('the inspector’s empty state over the Daśā view follows the tab’s system and the pick (QA U4-q1: over the chooser it pointed at the tree, Now and the Sibling and Level keys, none of them drawn)', () => {
    type El = ReturnType<typeof createElement>
    const { chart } = unknownChart('E15-V01')
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const Probe = ({ sub }: { sub: string | undefined }): El => {
      const h = useDashaViewHint(chart, sub)
      return createElement('i', null, h ? h.map((x) => (typeof x === 'string' ? x : x.sa)).join('') : 'none')
    }
    const hint = (sub: string | undefined): string => /<i>([\s\S]*)<\/i>/.exec(renderToStaticMarkup(createElement(Probe, { sub })))![1]!
    const PICK = 'Pick a seed to draw its periods; then select a period in the tree.'
    try {
      // The Daśā view's default system (no sub-view yet), and each system with seeds: the chooser's hint.
      for (const sub of [undefined, 'vimshottari', 'yogini', 'ashtottari']) expect(hint(sub), String(sub)).toBe(PICK)
      // Cara (a lagna seed): no periods to draw, another system to choose.
      expect(hint('chara')).toBe('While the birth time is unknown this system has no periods to draw. Choose another daśā system in the view bar.')
      // A Viṃśottarī seed picked: its tree is drawn, the section's own hint stands (null); the other systems still choose.
      pickSeed(chart, 'vimshottari', st.rows[0]!.id)
      expect(hint(undefined)).toBe('none')
      expect(hint('vimshottari')).toBe('none')
      expect(hint('yogini')).toBe(PICK)
      // A known birth time: always the section's own hint.
      const known = computeChart({ ...chart.input, timeKnown: true }, mergeCalcSettings({}), { sensitivity: false })
      const KnownProbe = (): El => createElement('i', null, useDashaViewHint(known, undefined) ? 'hint' : 'none')
      expect(renderToStaticMarkup(createElement(KnownProbe))).toBe('<i>none</i>')
    } finally {
      pickSeed(chart, 'vimshottari', null)
    }
  })
  it('whose birth a tree assumes is read from the tree, not the pick: the chart’s own tree is the working seed’s, a candidate birth’s tree its seed’s; a known time and a lagna seed name none', () => {
    const { s, chart } = unknownChart('E15-V01')
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const working = st.rows.find((r) => r.working)!
    expect(treeSeed(chart, 'vimshottari', chart.dashas.vimshottari)).toEqual({ row: working })
    expect(atWorkingMoment(chart, chart.dashas.vimshottari)).toBe(true)
    for (const r of st.rows.filter((x) => !x.working)) {
      const tree = computeChart(candidateInput(chart, r.at), s, { sensitivity: false }).dashas.vimshottari
      // Whatever is picked (nothing, this seed, another): the tree says whose it is.
      for (const pick of [null, r.id, working.id]) {
        pickSeed(chart, 'vimshottari', pick)
        expect(treeSeed(chart, 'vimshottari', tree)?.row?.id).toBe(r.id)
      }
      expect(atWorkingMoment(chart, tree)).toBe(false)
    }
    pickSeed(chart, 'vimshottari', null)
    // Cara is seeded by the lagna: its tree (the working moment's, never drawn) assumes a birth no seed gives.
    expect(treeSeed(chart, 'chara', chart.dashas.chara)).toEqual({ row: null })
    const known = computeChart({ ...chart.input, timeKnown: true }, s, { sensitivity: false })
    for (const system of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) expect(treeSeed(known, system, known.dashas[system])).toBeNull()
  })
  it('the period inspector names the seed whose birth a period’s dates assume, in every section (QA: seed Budha’s dates read as the chart’s in Overview); a known time has no such line', async () => {
    type El = ReturnType<typeof createElement>
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { notePeriodChart } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as { notePeriodChart: (p: DashaPeriod, c: ChartResult) => void }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart } = unknownChart('E15-V01')
    const render = (p: DashaPeriod, natal: ChartResult = chart): string =>
      renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(PeriodInspector, { chart: natal, p }) }))
    const line = (html: string): string | null => {
      const m = /<p class="ins-seed">([\s\S]*?)<\/p>/.exec(html)
      return m ? m[1]!.replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]+>/g, '').trim() : null
    }
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    // E15-V01 (New Delhi 2026-12-25, working moment 12:00 IST): the Moon in Ārdrā, Punarvasu and Puṣya; Rāhu, Guru, Śani.
    expect(st.rows.map((r) => [String(r.c.seedLord), r.working])).toEqual([
      ['Ra', false],
      ['Ju', true],
      ['Sa', false],
    ])
    // The working seed: the chart's own tree, its MD and a PD.
    const own = chart.dashas.vimshottari.periods.find((p) => !p.zeroLength)!
    expect(line(render(own))).toBe('Birth time unknown. Seed Guru: these periods are for a birth at 2026-12-25 12:00, the working moment.')
    // A seed away from the working moment: a PD of its candidate birth's tree, as the explorer notes it.
    const ra = st.rows[0]!
    const cand = computeChart(candidateInput(chart, ra.at), s, { sensitivity: false })
    const zone = chartZone(chart.input, chart.time)
    const at = wallPartsAt(ra.at, zone)
    const md = cand.dashas.vimshottari.periods.find((p) => !p.zeroLength && p.key === 'Ra')!
    const ad = (md.children ?? [])[1] as DashaPeriod
    const pd = expandDasha({ parent: ad, depth: 1, jdBirthUt: cand.dashas.vimshottari.jdBirthUt, settings: s })[2] as DashaPeriod
    for (const p of [md, ad, pd]) {
      notePeriodChart(p, cand)
      const html = render(p)
      expect(line(html)).toBe(`Birth time unknown. Seed Rāhu: these periods are for a birth at ${dateOf(at)} ${pad(at.hour)}:${pad(at.minute)}, the middle of its span.`)
      // The line sits under the subtitle, before Starts.
      expect(html.indexOf('class="ins-seed"')).toBeGreaterThan(html.indexOf('class="ins-sub"'))
      expect(html.indexOf('class="ins-seed"')).toBeLessThan(html.indexOf('<dt>Starts</dt>'))
    }
    // The span's middle on a whole minute of the chart's clock (spanMiddle), before the working moment.
    expect(at.second).toBe(0)
    expect(ra.at).toBeLessThan(chart.unknownTime!.workingJdUt)
    // A known birth time: no seed line.
    const known = computeChart({ ...chart.input, timeKnown: true }, s, { sensitivity: false })
    expect(line(render(known.dashas.vimshottari.periods.find((p) => !p.zeroLength)!, known))).toBeNull()
  })
  it('what a seed fixes of the Moon is the engine’s span holding the seed’s whole span (W10): one sign, one nakṣatra; a span across a sign leaves the sign open', () => {
    const rowsOf = (chart: ChartResult, system: 'vimshottari' | 'yogini' | 'ashtottari'): Extract<ReturnType<typeof dashaCandidateState>, { kind: 'choose' }>['rows'] => {
      const st = dashaCandidateState(chart, system)
      if (st.kind !== 'choose') throw new Error(st.kind)
      return st.rows
    }
    const fixed = (m: SeedMoon): [string, number | null, number | null] => [String(m.row.c.seedLord), m.sign, m.nakshatra]
    // E15-V02, the e2e chart (New Delhi 2025-10-08): the Moon in Revatī (346°40′–360°, wholly in Mīna), then Aśvinī and
    // Bharaṇī (0°–26°40′, wholly in Meṣa), the day's one change of sign at the end of Revatī.
    const v02 = unknownChart('E15-V02').chart
    expect(v02.unknownTime!.moonSigns.map((m) => m.value)).toEqual([11, 0])
    expect(rowsOf(v02, 'vimshottari').map((r) => fixed(seedMoon(v02, r)))).toEqual([
      ['Me', 11, 26],
      ['Ke', 0, 0],
      ['Ve', 0, 1],
    ])
    expect(rowsOf(v02, 'yogini').map((r) => fixed(seedMoon(v02, r)))).toEqual([
      ['Ulka', 11, 26],
      ['Bhramari', 0, 0],
      ['Bhadrika', 0, 1],
    ])
    // One Aṣṭottarī group (Rāhu: Uttarabhādrapadā to Bharaṇī) holds the whole day, across Mīna and Meṣa: nothing fixed.
    expect(rowsOf(v02, 'ashtottari').map((r) => fixed(seedMoon(v02, r)))).toEqual([['Ra', null, null]])
    // E15-V01 (New Delhi 2026-12-25): Ārdrā (66°40′–80°, in Mithuna), Punarvasu (80°–93°20′, across Mithuna and Karka at
    // 90°) and Puṣya (93°20′–106°40′, in Karka). Guru's seed holds one nakṣatra and two signs: its sign stays open.
    const v01 = unknownChart('E15-V01').chart
    expect(rowsOf(v01, 'vimshottari').map((r) => fixed(seedMoon(v01, r)))).toEqual([
      ['Ra', 2, 5],
      ['Ju', null, 6],
      ['Sa', 3, 7],
    ])
  })
  it('a picked seed’s tree and inspector state the Moon its span fixes, unmarked, the seed in the title; a fact its span leaves open stays open (QA: seed Budha’s Candra rows read `—`, its pairs the working moment’s Moon in Aśvinī)', async () => {
    type El = ReturnType<typeof createElement>
    const { DashaTreeGrid, notePeriodChart } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      DashaTreeGrid: (p: Record<string, unknown>) => El
      notePeriodChart: (p: DashaPeriod, c: ChartResult) => void
    }
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart } = unknownChart('E15-V02')
    const wrap = (children: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children }))
    const zone = chartZone(chart.input, chart.time)
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const [me, ke] = st.rows as [(typeof st.rows)[number], (typeof st.rows)[number]]
    expect([String(me.c.seedLord), me.working, String(ke.c.seedLord), ke.working]).toEqual(['Me', false, 'Ke', true])
    const asht = dashaCandidateState(chart, 'ashtottari')
    if (asht.kind !== 'choose') throw new Error(asht.kind)
    const ra = asht.rows[0]!
    const cand = computeChart(candidateInput(chart, me.at), s, { sensitivity: false })
    const meAt = wallPartsAt(me.at, zone)
    const BUDHA = 'With seed Budha picked: the Moon in Revatī (Pi) until 01:28.'
    const BHAVA = 'Its bhāva depends on the birth time.'
    const SPANS = 'The sign of Candra depends on the birth time: Pi until 01:28, Ar from 01:28.'
    const AT_BUDHA = `The birth time is unknown: this is the value for a birth at ${dateOf(meAt)} ${pad(meAt.hour)}:${pad(meAt.minute)}, the birth these periods assume, and it changes with the birth time.`

    // The tree: every Candra row's Lord natal cell (MD and AD rows of the seed's tree, every MD open): its text (the
    // words for a screen reader left out), the cell's title, and the shared Varies mark over an open sign with its title
    // (null when the sign is certain).
    const lordNatal = (tree: ChartResult['dashas']['vimshottari'], birthChart: ChartResult, seed: SeedMoon | null): { text: string; title: string; mark: string | null }[] => {
      const rows = flattenTree(tree, new Set(tree.periods.map(periodId)), (p) => p.children)
      const html = wrap(createElement(DashaTreeGrid, { chart, birthChart, seed, tree, rows, now: tree.jdBirthUt, zone, running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }))
      return [...html.matchAll(/<tr [^>]*>([\s\S]*?)<\/tr>/g)]
        .filter((m) => /<b[^>]*>(<span[^>]*>)?Mo(<\/span>)?<\/b>/.test(m[1]!))
        .map((m) => {
          const cell = /<td role="gridcell" class="num natal"( title="([^"]*)")?>([\s\S]*?)<\/td>/.exec(m[1]!)!
          const text = cell[3]!.replace(/<span class="visually-hidden[^"]*">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')
          return { text, title: cell[2] ?? '', mark: /^<span class="vy" title="([^"]*)">/.exec(cell[3]!)?.[1] ?? null }
        })
    }
    const budhaTree = cand.dashas.vimshottari
    const budhaRows = lordNatal(budhaTree, cand, seedMoon(chart, me))
    expect(budhaRows.length).toBeGreaterThanOrEqual(2)
    for (const r of budhaRows) expect(r).toEqual({ text: 'Pi', title: `${BUDHA} ${BHAVA}`, mark: null })
    // The same tree read without the seed (the day's spans, as before the pick fixed them): open, the sign of the birth
    // the tree assumes (Budha's, in Revatī: Pi) in the shared Varies mark, why in its title. W15/W16 (updated, QA w2r
    // U4-q1): it read a bare `—`, which is "none", beside the inspector's marked sign for the same period.
    for (const r of lordNatal(budhaTree, cand, null)) expect(r).toEqual({ text: 'Pi', title: `${SPANS} ${BHAVA}`, mark: `${SPANS} ${BHAVA}` })
    // The working seed, Ketu (Aśvinī, wholly in Meṣa): the chart's own tree, Candra in Ar.
    for (const r of lordNatal(chart.dashas.vimshottari, chart, seedMoon(chart, ke))) {
      expect(r.text).toBe('Ar')
      expect(r.mark).toBeNull()
      expect(r.title).toMatch(/^With seed Ketu picked: the Moon in Aśvinī \(Ar\) from 01:28 to \d\d:\d\d\. Its bhāva depends on the birth time\.$/)
    }
    // Aṣṭottarī's one group holds Mīna and Meṣa: Candra stays open, the working chart's Ar (the inspector's Lords row reads
    // the same sign, marked), the day's spans in its title; said to a screen reader with the mark's words.
    const raRows = lordNatal(chart.dashas.ashtottari, chart, seedMoon(chart, ra))
    expect(raRows.length).toBeGreaterThanOrEqual(1)
    expect(chart.bodies.Mo.sign).toBe(0)
    for (const r of raRows) expect(r).toEqual({ text: 'Ar', title: `${SPANS} ${BHAVA}`, mark: `${SPANS} ${BHAVA}` })
    const raHtml = wrap(
      createElement(DashaTreeGrid, {
        chart,
        birthChart: chart,
        seed: seedMoon(chart, ra),
        tree: chart.dashas.ashtottari,
        rows: flattenTree(chart.dashas.ashtottari, new Set(chart.dashas.ashtottari.periods.map(periodId)), (p) => p.children),
        now: chart.dashas.ashtottari.jdBirthUt,
        zone,
        running: [],
        selectedId: null,
        label: 'periods',
        onToggle: () => undefined,
        onSelect: () => undefined,
        scroll: [],
      }),
    )
    expect(raHtml).toContain(`<span class="vy" title="${SPANS} ${BHAVA}"><span>Ar</span><span class="visually-hidden sr-text">${VARIES_SR}</span></span><span class="visually-hidden">, ${SPANS} ${BHAVA}</span>`)

    // The inspector: AD Candra in MD Budha of seed Budha's tree (Budha in Tulā, the Moon in Revatī under the seed).
    const mdMe = budhaTree.periods.find((p) => !p.zeroLength && p.key === 'Me')!
    const adMo = (mdMe.children ?? []).find((p) => p.key === 'Mo')!
    notePeriodChart(mdMe, cand)
    notePeriodChart(adMo, cand)
    expect([chart.bodies.Me.sign, chart.bodies.Mo.sign, cand.bodies.Mo.sign, cand.bodies.Mo.nakshatra.index]).toEqual([6, 0, 11, 26])
    const html = wrap(createElement(PeriodInspector, { chart, p: adMo }))
    const section = (h3: string): string => {
      const i = html.indexOf(`<h3 class="ins-h3">${h3}`)
      return i < 0 ? '' : html.slice(i, html.indexOf('</section>', i))
    }
    const between = section('Between the lords')
    // Tulā to Mīna is the 6th sign, Mīna to Tulā the 8th (the working moment's Meṣa gave 7/7), certain under the seed.
    expect(/<span class="fx" title="([^"]*)"><span class="num pr-nm">6\/8<\/span>/.exec(between)?.[1]).toBe(BUDHA)
    // The count and its name keep the header's gap inside the certain span as inside an open one (QA of this fix: the
    // span set `8/6duḥsthāna` close up at 1440).
    expect(readFileSync(resolve('src/renderer/src/styles/views/dashas.css'), 'utf8')).toMatch(/\.view-dashas\.dx-ins \.pr-h > \.vy,\n\.view-dashas\.dx-ins \.pr-h > \.fx \{\n {2}display: inline-flex;\n {2}align-items: baseline;\n {2}gap: 6px;/)
    // The compound reads the same two signs: Budha to Candra Adhiśatru (natural enemy, Mīna 6th from Tulā), Candra to
    // Budha Sama (natural friend, Tulā 8th from Mīna); unmarked (it was marked for the day's change of the Moon's sign).
    expect([...between.matchAll(/data-rel="(\w+)"/g)].map((m) => m[1])).toEqual(['enemy', 'friend', 'greatEnemy', 'neutral'])
    expect(between).not.toContain('class="vy"')
    // Star lords: the Moon in Revatī (Budha), the seed's own, certain; never the working moment's Aśvinī (Ketu).
    const star = between.slice(between.indexOf('star lords'))
    expect(star.replace(/<[^>]+>/g, '')).toContain('Mo in Revatī (Me)')
    expect(star).not.toContain('Aśvinī')
    expect(star).toContain(`<span class="fx" title="${BUDHA}">`)
    // Lords in the natal chart, one row per lord (`.lord-r`, with the line hook `.vy-line`, W18): the Moon's sign Pi,
    // certain; its degree is the seed's birth's (in Revatī: 26°40′ on), open.
    const lordRows = (sec: string): Record<string, string> =>
      Object.fromEntries(
        sec
          .split('<div class="lord-r vy-line">')
          .slice(1)
          .map((r) => [/^<span class="tag"[^>]*>[^<]*<\/span><b><span[^>]*>(\w+)<\/span><\/b>/.exec(r)?.[1] ?? '?', r]),
      )
    const lords = section('Lords in the natal chart')
    const moRow = lordRows(lords).Mo ?? ''
    expect(/<span class="fx" title="([^"]*)"><span[^>]*>Pi<\/span><\/span>/.exec(moRow)?.[1]).toBe(BUDHA)
    const deg = /<span class="vy" title="([^"]*)">(\d+)°(\d+)′/.exec(moRow)
    expect(deg?.[1]).toBe(AT_BUDHA)
    expect(Number(deg?.[2]) * 60 + Number(deg?.[3])).toBeGreaterThanOrEqual(26 * 60 + 40)
    // The rest of Candra's row is the seed's birth's too (QA w2r #8: it read `H5 owns 8` with no Vg, the working moment's
    // Dhanus Lagna beside the seed's Mīna). Hand-worked from pyswisseph (Lahiri, New Delhi 2025-10-08): the Lagna at the
    // seed's birth is in Karka (97.28° at 00:44; 244.12°, Dhanus, at the 12:00 working moment), so Mīna is the 9th and
    // Karka, Candra's own sign, the 1st; the Moon at 359.54° is in Revatī's last pāda, whose navāṃśa is Mīna: vargottama.
    // The bhāva and the houses owned open (the span moves the Lagna from Mithuna into Karka), titled as the seed's birth's.
    expect([cand.houses.houseOf.Mo, ownedHouses(cand, 'Mo'), cand.vargas.vargottama.D9?.Mo]).toEqual([9, [1], true])
    expect([chart.houses.houseOf.Mo, ownedHouses(chart, 'Mo'), chart.vargas.vargottama.D9?.Mo === true]).toEqual([5, [8], false])
    const bhava = /<span class="vy" title="([^"]*)">H(\d+)/.exec(moRow)
    expect([bhava?.[1], Number(bhava?.[2])]).toEqual([AT_BUDHA, cand.houses.houseOf.Mo])
    const ownsMo = /<span class="t3"><span class="ow">owns <span class="vy" title="([^"]*)">([^<]*)</.exec(moRow)
    expect([ownsMo?.[1], ownsMo?.[2]]).toEqual([AT_BUDHA, ownedHouses(cand, 'Mo').join(', ')])
    // W14 (updated, QA w2r U4 r3q, reopened U4 item 2): under a seed a fact is marked by what the engine leaves open over
    // the seed's span (unknown-time UT-6.4: the candidate's own `indeterminate` and `arcs`), not over the day. Candra's Vg
    // was drawn open (grey and dotted) though the Moon is in Mīna in D1 and D9 all along Budha's span: pyswisseph 2.10
    // (Lahiri) 359.08° at 00:00, 359.54° at 00:44 and 359.999° at 01:28, Revatī's last pāda (navāṃśa Mīna) until it
    // leaves Revatī at 01:28:12. The engine leaves `vargas.vargottama.D9.Mo` out of the span's keys (the day lists it), so
    // the tag keeps its ink and its own words; never a wrapper over the group, which marked a tag certain all day.
    expect(chart.indeterminate).toContain('vargas.vargottama.D9.Mo')
    expect(me.c.indeterminate).not.toContain('vargas.vargottama.D9.Mo')
    const state = moRow.slice(moRow.indexOf('<span class="rt">'))
    expect(state).not.toMatch(/^<span class="rt"><span class="vy"/)
    expect(state).not.toContain('tag vy')
    const vg = /<span class="tag" data-tag="Vg" title="([^"]*)">[\s\S]*?<span class="visually-hidden">([^<]*)<\/span><\/span>/.exec(state)
    expect(vg?.[1]).toBe('Vargottama (same sign in D1 and D9)')
    // The tag's mark is base.css's `.tag.vy` alone (W18): dashas.css names no `.tag.vy`, and its own dotted rule leaves a
    // tag out, since at base's weight and later in the cascade it would underline the tag's box and so its code, a second
    // rule on the g's tail (measured in e2e dashas with the interim copy deleted and the view rule unscoped: 0 px clear).
    const dashasCss = readFileSync(resolve('src/renderer/src/styles/views/dashas.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(dashasCss).not.toMatch(/\.tag\.vy/)
    const dotted = [...dashasCss.matchAll(/([^{}]+)\{([^}]*text-decoration-style:\s*dotted[^}]*)\}/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim()))
    expect(dotted.filter((x) => /\.vy$/.test(x))).toEqual([])
    expect(dotted).toContain('.view-dashas .vy:not(.tag)')
    expect(vg?.[2]).toBe('vargottama')
    expect([...state.matchAll(/data-tag="(\w+)"/g)].map((m) => m[1])).toEqual(['Vg'])
    // A candidate without the span's keys (the renderer mock's; `unknownTimeAlternatives`') is marked by the day, its
    // open tag titled as the seed's birth's, as the row's degree, bhāva and owns marks are (W10; QA w2r U4-r3q: it closed
    // with the working chart's sentence, VARIES_TITLE, beside them).
    const bare = { ...chart, unknownTime: { ...chart.unknownTime!, dashaCandidates: chart.unknownTime!.dashaCandidates.map(({ indeterminate: _k, arcs: _a, ...c }) => c) } }
    const bareHtml = wrap(createElement(PeriodInspector, { chart: bare, p: adMo }))
    const bareMo = lordRows(bareHtml.slice(bareHtml.indexOf('<h3 class="ins-h3">Lords in the natal chart'))).Mo ?? ''
    const bareVg = /<span class="tag vy" data-tag="Vg" title="([^"]*)">[\s\S]*?<span class="visually-hidden">([^<]*)<\/span><\/span>/.exec(bareMo)
    expect([bareVg?.[1], bareVg?.[2]]).toEqual([`Vargottama (same sign in D1 and D9). ${AT_BUDHA}`, `vargottama${VARIES_SR}`])
    expect(bareVg?.[1]).not.toContain(VARIES_TITLE)
    // Budha's own row (its sign the day leaves alone): the sign plain, untitled; only the degree open, the seed's birth's.
    const meRow = lordRows(lords).Me ?? ''
    expect(meRow).toMatch(/^<span class="tag"[^>]*>AD|^<span class="tag"[^>]*>MD/)
    expect(meRow).toMatch(/<b><span[^>]*>Me<\/span><\/b><span class="num"><span[^>]*>Li<\/span> <span class="vy" title="[^"]*">\d+°\d+′/)
    expect(/<span class="vy" title="([^"]*)">\d+°/.exec(meRow)?.[1]).toBe(AT_BUDHA)

    // One birth per card (QA w2r U4-q1, shots 73-79): under seed Budha a PD of Candra in AD Śukra of MD Ketu read the Moon
    // at the seed's birth (`Mo Pi · H9 owns 1`) beside Ketu and Śukra at the working moment (`Ke Le · H9`, `Ve Le · H9
    // owns 6, 11`), Leo and Pisces in one house, the working moment's Dhanus Lagna, which Budha's span (00:00–01:28) rules
    // out: over it the Lagna is Mithuna to about 00:08, then Karka, so Leo is the 3rd, then the 2nd. Every row is now the
    // seed's birth's. Hand-worked from pyswisseph 2.10 (Lahiri, mean node, New Delhi 2025-10-08 00:44 IST): Ascendant
    // 97.30° (Karka 7°18′); Ketu 142.46° (Le 22°27′), Śukra 148.24° (Le 28°14′): Leo is the 2nd from Karka; Śukra owns
    // Tulā (4th) and Vṛṣabha (11th). At 00:00 the Ascendant is 87.89° (Mithuna, Leo the 3rd); at the 12:00 working moment
    // 244.12° (Dhanus): Leo the 9th, Śukra owning the 6th and 11th.
    const mdKe = budhaTree.periods.find((p) => !p.zeroLength && p.key === 'Ke')!
    const adVe = (mdKe.children ?? []).find((p) => p.key === 'Ve')!
    // The PDs of AD Śukra, as the explorer loads them (useDashaChildren reads a period's `children` first).
    adVe.children ??= expandDasha({ parent: adVe, depth: 1, jdBirthUt: budhaTree.jdBirthUt, settings: s })
    const pdMo = adVe.children.find((p) => p.key === 'Mo')!
    for (const p of [mdKe, adVe, pdMo]) notePeriodChart(p, cand)
    expect([cand.lagna.sign, cand.bodies.Ke.sign, cand.bodies.Ve.sign, cand.houses.houseOf.Ke, cand.houses.houseOf.Ve, ownedHouses(cand, 'Ve')]).toEqual([3, 4, 4, 2, 2, [4, 11]])
    expect([chart.lagna.sign, chart.houses.houseOf.Ke, chart.houses.houseOf.Ve, ownedHouses(chart, 'Ve')]).toEqual([8, 9, 9, [6, 11]])
    expect(Math.trunc(cand.bodies.Ve.degInSign * 60)).toBe(28 * 60 + 14)
    const htmlK = wrap(createElement(PeriodInspector, { chart, p: pdMo }))
    const lordsK = htmlK.slice(htmlK.indexOf('<h3 class="ins-h3">Lords in the natal chart'))
    const rowsK = lordRows(lordsK.slice(0, lordsK.indexOf('</section>')))
    expect(Object.keys(rowsK)).toEqual(['Ke', 'Ve', 'Mo'])
    // Each row's position, bhāva and houses owned, with the marks' titles (the visible text only).
    const read = (r: string): { pos: string; bhava: string | null; owns: string; titles: string[] } => ({
      pos: (/<span class="num">([\s\S]*?)<\/span><span class="t3">/.exec(r)?.[1] ?? '').replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ''),
      bhava: /<span class="vy" title="[^"]*">H(\d+)/.exec(r)?.[1] ?? null,
      owns: (/<span class="ow">owns ([\s\S]*?)<\/span><\/span><span class="rt">/.exec(r)?.[1] ?? '').replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ''),
      titles: [...r.matchAll(/<span class="vy" title="([^"]*)">/g)].map((m) => m[1]!),
    })
    const keK = read(rowsK.Ke!)
    const veK = read(rowsK.Ve!)
    const moK = read(rowsK.Mo!)
    expect([keK.pos.slice(0, 3), keK.bhava, veK.pos, veK.bhava, veK.owns, moK.pos.slice(0, 3), moK.bhava, moK.owns]).toEqual(['Le ', '2', 'Le 28°14′ · H2', '2', '4, 11', 'Pi ', '9', '1'])
    expect([Number(keK.bhava), Number(veK.bhava), Number(moK.bhava)]).toEqual([cand.houses.houseOf.Ke, cand.houses.houseOf.Ve, cand.houses.houseOf.Mo])
    expect(veK.owns).toBe(ownedHouses(cand, 'Ve').join(', '))
    // Ketu owns no sign: `—`, spoken "none", never marked; the shared empty value (ui.tsx `None`, W15: its dash in
    // text-3, `.t3`; it was Dasha.tsx's own copy, the one without that wrapper).
    expect(rowsK.Ke).toContain('<span class="ow">owns <span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span></span>')
    // Every open fact of every row titled as the seed's birth's; Leo, certain all day, unmarked in both rows.
    for (const r of [keK, veK, moK]) for (const t of r.titles) expect(t).toBe(AT_BUDHA)
    // W14 (reopened U4 item 2): a degree is marked where its text can change over the seed's span (the engine's arc over
    // the span, its two ends as the row writes them). Śukra 148.2055° to 148.2812° (`28°12′` to `28°16′`) and the Moon
    // (`29°04′` to `29°59′`) open beside their bhāva and houses owned; Ketu (mean node) 142.4654° to 142.4621°, `22°27′` at
    // both ends (pyswisseph 2.10, Lahiri: Le 22°27′ at 00:00, 00:44 and 01:28 IST; Le 22°26′ at 12:00), plain with the
    // seed named (`.fx`), so only its bhāva is open (it was marked with the day's degree, which reads `22°24′` by 24:00).
    expect([keK.titles.length, veK.titles.length, moK.titles.length]).toEqual([1, 3, 3])
    const SPAN_BUDHA = 'With seed Budha picked: this holds for every birth until 01:28.'
    expect(rowsK.Ke).toMatch(new RegExp(`<span class="num"><span[^>]*>Le</span> <span class="fx" title="${SPAN_BUDHA.replace(/[.()]/g, '\\$&')}">22°27′</span> · <span class="vy"`))
    expect(rowsK.Ve).toMatch(/<span class="num"><span[^>]*>Le<\/span> <span class="vy" title="[^"]*">28°14′/)
    // The engine's own span facts (unknown-time UT-6.4 vector, New Delhi 2025-10-08): the Moon's sign, nakṣatra and
    // vargottama left out over Budha's span, the Lagna and the houses kept; Ketu's degree text the same at the span's two
    // ends, not at the day's.
    for (const k of ['bodies.Mo.sign', 'bodies.Mo.nakshatra', 'vargas.vargottama.D9.Mo']) {
      expect(chart.indeterminate).toContain(k)
      expect(me.c.indeterminate).not.toContain(k)
    }
    for (const k of ['lagna', 'houses']) expect(me.c.indeterminate).toContain(k)
    expect([me.c.arcs!.Ke.lo, me.c.arcs!.Ke.hi].map((x) => Number(x.toFixed(4)))).toEqual([142.4621, 142.4654])
    expect([degMinOpen(me.c.arcs!.Ke), degMinOpen(chart.unknownTime!.arcs.Ke), degMinOpen(me.c.arcs!.Ve), degMinOpen(me.c.arcs!.Mo)]).toEqual([false, true, true, true])
    // The same row read without the span's keys (a candidate without them) marks the degree by the day: open.
    const bareK = wrap(createElement(PeriodInspector, { chart: bare, p: pdMo }))
    const bareKe = lordRows(bareK.slice(bareK.indexOf('<h3 class="ins-h3">Lords in the natal chart'))).Ke ?? ''
    expect(bareKe).toMatch(/<span class="num"><span[^>]*>Le<\/span> <span class="vy" title="[^"]*">22°27′/)

    // Aṣṭottarī (the working group, across Mīna and Meṣa): the pair and the Moon stay open, the working chart's.
    const mdRa = chart.dashas.ashtottari.periods.find((p) => !p.zeroLength && p.key === 'Ra')!
    const adMoA = (mdRa.children ?? []).find((p) => p.key === 'Mo')!
    const htmlA = wrap(createElement(PeriodInspector, { chart, p: adMoA }))
    const betweenA = htmlA.slice(htmlA.indexOf('<h3 class="ins-h3">Between the lords'))
    expect(/<span class="vy" title="([^"]*)"><span class="num pr-nm">/.exec(betweenA)?.[1]).toBe(VARIES_TITLE)
    expect(betweenA.slice(betweenA.indexOf('star lords')).replace(/<[^>]+>/g, '')).toContain('Mo in Aśvinī (Ke), varies with birth time')
    // W15: Rāhu owns no sign here; its owns reads `—`, spoken as “none” (never silent, never the word beside the dash);
    // the dash certain at every birth time, so never marked.
    const lordsA = htmlA.slice(htmlA.indexOf('<h3 class="ins-h3">Lords in the natal chart'))
    const raRow = lordRows(lordsA.slice(0, lordsA.indexOf('</section>'))).Ra ?? ''
    expect(raRow).toContain('<span class="t3"><span class="ow">owns <span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span></span></span>')
  })
  it('under a seed any lord’s fact is marked by the seed’s span, not only the Moon’s: a sign the day leaves open and the span fixes is plain, the span named, in the tree, Between the lords and Lords in the natal chart (W14, UT-6.4)', async () => {
    type El = ReturnType<typeof createElement>
    const { DashaTreeGrid, notePeriodChart } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      DashaTreeGrid: (p: Record<string, unknown>) => El
      notePeriodChart: (p: DashaPeriod, c: ChartResult) => void
    }
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart: natal } = unknownChart('E15-V02')
    // E15-V02 moves no sign but the Moon's over the day, so Budha's sign is made open over the day here (as on a day it
    // changes sign) while seed Budha's span, as the engine gives it, leaves it out: the renderer's reading of the two
    // lists, not the engine's.
    expect(natal.indeterminate).not.toContain('bodies.Me.sign')
    const chart: ChartResult = { ...natal, indeterminate: [...natal.indeterminate!, 'bodies.Me.sign'].sort() }
    const wrap = (children: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children }))
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const me = st.rows[0]!
    expect([String(me.c.seedLord), me.c.indeterminate?.includes('bodies.Me.sign')]).toEqual(['Me', false])
    const cand = computeChart(candidateInput(chart, me.at), s, { sensitivity: false })
    const tree = cand.dashas.vimshottari
    const SPAN = 'With seed Budha picked: this holds for every birth until 01:28.'
    const BHAVA = 'Its bhāva depends on the birth time.'
    // The tree: MD Budha's Lord natal reads Li, plain, the span named (with the day's spans it would be open).
    const rows = flattenTree(tree, new Set<string>(), (p) => p.children)
    const html = wrap(createElement(DashaTreeGrid, { chart, birthChart: cand, seed: seedMoon(chart, me), tree, rows, now: tree.jdBirthUt, zone: chartZone(chart.input, chart.time), running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }))
    const meCell = [...html.matchAll(/<tr [^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]!).find((r) => /<b[^>]*>(<span[^>]*>)?Me(<\/span>)?<\/b>/.test(r))
    const cell = /<td role="gridcell" class="num natal" title="([^"]*)">([\s\S]*?)<\/td>/.exec(meCell ?? '')
    expect(cell?.[1]).toBe(`${SPAN} ${BHAVA}`)
    expect(cell?.[2]).not.toContain('class="vy"')
    expect((cell?.[2] ?? '').replace(/<span class="visually-hidden[^"]*">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')).toBe('Li')
    // The inspector, AD Candra in MD Budha: the pair's count (6/8) names the span, since Budha's sign is open over the day
    // too (the Moon's words alone would leave Budha's out); Budha's own sign in Lords in the natal chart likewise.
    const mdMe = tree.periods.find((p) => !p.zeroLength && p.key === 'Me')!
    const adMo = (mdMe.children ?? []).find((p) => p.key === 'Mo')!
    for (const p of [mdMe, adMo]) notePeriodChart(p, cand)
    const ins = wrap(createElement(PeriodInspector, { chart, p: adMo }))
    expect(/<span class="fx" title="([^"]*)"><span class="num pr-nm">6\/8<\/span>/.exec(ins)?.[1]).toBe(SPAN)
    const lords = ins.slice(ins.indexOf('<h3 class="ins-h3">Lords in the natal chart'))
    const meRow = lords.split('<div class="lord-r vy-line">').find((r) => /^<span class="tag"[^>]*>[^<]*<\/span><b><span[^>]*>Me<\/span><\/b>/.test(r)) ?? ''
    expect(/<span class="num"><span class="fx" title="([^"]*)"><span[^>]*>Li<\/span><\/span>/.exec(meRow)?.[1]).toBe(SPAN)
  })
  it('under seed Śukra the Lagna keeps its sign, so a lord’s bhāva and houses owned are read by their own keys over the span: certain, the seed named, in the tree and in Lords in the natal chart (W14; QA w2r reqU4-q1: every bhāva hidden as open)', async () => {
    type El = ReturnType<typeof createElement>
    const { DashaTreeGrid, notePeriodChart } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      DashaTreeGrid: (p: Record<string, unknown>) => El
      notePeriodChart: (p: DashaPeriod, c: ChartResult) => void
    }
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart: natal } = unknownChart('E15-V02')
    const wrap = (children: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children }))
    const zone = chartZone(natal.input, natal.time)
    const st0 = dashaCandidateState(natal, 'vimshottari')
    if (st0.kind !== 'choose') throw new Error(st0.kind)
    const ve0 = st0.rows[2]!
    expect([String(ve0.c.seedLord), ve0.c.nakshatras, ve0.working]).toEqual(['Ve', [1], false])
    // The premise, worked by hand from pyswisseph 2.10 (Lahiri, mean node; the vector's place, 28.63576 N 77.22445 E,
    // IST): the Moon enters Bharaṇī at 22:45:00.8 (the engine's span starts 22:45:00.58); the Ascendant is Ge 12°20′
    // then, Ge 20°37′ at 23:22:30 and Ge 28°44′ at 24:00, in Mithuna at every minute between, so every graha's
    // whole-sign house is the same all along: Su Vi 4, Mo Ar 11, Ma Li 5, Me Li 5, Ju Ge 1 (29°06′), Ve Le 3 (29°22′),
    // Sa Pi 10, Ra Aq 9, Ke Le 3; Śukra owns the 5th and 12th, Candra the 2nd. The engine's charts at the span's two ends
    // and at the seed's birth agree.
    const HOUSES = { Su: 4, Mo: 11, Ma: 5, Me: 5, Ju: 1, Ve: 3, Sa: 10, Ra: 9, Ke: 3 } as const
    const SECOND = 1 / 86_400
    const at = [ve0.c.utWindow.start + SECOND, ve0.at, ve0.c.utWindow.end - SECOND].map((jd) => computeChart(candidateInput(natal, jd), s, { sensitivity: false }))
    for (const c of at) {
      expect(c.lagna.sign).toBe(2)
      expect(Object.fromEntries(Object.keys(HOUSES).map((p) => [p, c.houses.houseOf[p as keyof typeof HOUSES]]))).toEqual(HOUSES)
      expect([ownedHouses(c, 'Ve'), ownedHouses(c, 'Mo')]).toEqual([[5, 12], [2]])
    }
    const cand = at[1]!
    // The renderer's reading: a lord's bhāva by the Grahas table's keys for its Bhāva cell, its houses owned by its Owns
    // cell's (planetFacts `cellVaryKeys`), never by the whole `lagna` record. The span's keys as the engine is to give them
    // (requested: a per-item key for the whole-sign placement, listed only where the Lagna's sign changes over the
    // window): seed Śukra's own, less the bhāva and houses-owned keys, which the span leaves out (the premise above).
    const placement = new Set((['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).flatMap((p) => [...cellVaryKeys(p, 'bhava'), ...cellVaryKeys(p, 'owns')]))
    const keys = ve0.c.indeterminate!.filter((k) => !placement.has(k))
    expect(keys).toContain('lagna')
    for (const p of ['Mo', 'Ve'] as const) for (const k of [...cellVaryKeys(p, 'bhava'), ...cellVaryKeys(p, 'owns')]) expect(natal.indeterminate).toContain(k)
    const chart: ChartResult = { ...natal, unknownTime: { ...natal.unknownTime!, dashaCandidates: natal.unknownTime!.dashaCandidates.map((c) => (c === ve0.c ? { ...c, indeterminate: keys } : c)) } }
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const ve = st.rows[2]!
    const SPAN = 'With seed Śukra picked: this holds for every birth from 22:45 to the day’s end.'
    const MOON = 'With seed Śukra picked: the Moon in Bharaṇī (Ar) from 22:45 to the day’s end.'
    // The tree: every row's Lord natal, its sign and bhāva, plain; the seed named in the cell's title and to a screen
    // reader (the Moon's own words beside it, then her bhāva's).
    const tree = cand.dashas.vimshottari
    expect(tree.periods.find((p) => !p.zeroLength)?.key).toBe('Ve')
    const rows = flattenTree(tree, new Set(tree.periods.map(periodId)), (p) => p.children)
    const html = wrap(createElement(DashaTreeGrid, { chart, birthChart: cand, seed: seedMoon(chart, ve), tree, rows, now: tree.jdBirthUt, zone, running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }))
    const cells = [...html.matchAll(/<tr [^>]*>([\s\S]*?)<\/tr>/g)].flatMap((m) => {
      const lord = /<b[^>]*>(?:<span[^>]*>)?(\w\w)(?:<\/span>)?<\/b>/.exec(m[1]!)?.[1] ?? '?'
      const cell = /<td role="gridcell" class="num natal"(?: title="([^"]*)")?>([\s\S]*?)<\/td>/.exec(m[1]!)
      if (!cell) return []
      return [{ lord, title: cell[1] ?? '', sr: /<span class="visually-hidden">, ([^<]*)<\/span>$/.exec(cell[2]!)?.[1] ?? '', text: cell[2]!.replace(/<span class="visually-hidden[^"]*">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, ''), marked: cell[2]!.includes('class="vy"') }]
    })
    expect(new Set(cells.map((c) => c.lord))).toEqual(new Set(Object.keys(HOUSES)))
    const SIGN = { Su: 'Vi', Mo: 'Ar', Ma: 'Li', Me: 'Li', Ju: 'Ge', Ve: 'Le', Sa: 'Pi', Ra: 'Aq', Ke: 'Le' } as Record<string, string>
    for (const c of cells) {
      expect(c, c.lord).toEqual({ lord: c.lord, title: c.lord === 'Mo' ? `${MOON} Its bhāva holds for every birth in that span.` : SPAN, sr: c.lord === 'Mo' ? `${MOON} Its bhāva holds for every birth in that span.` : SPAN, text: `${SIGN[c.lord]} · H${HOUSES[c.lord as keyof typeof HOUSES]}`, marked: false })
    }
    // The span that leaves the bhāva's keys listed (the engine's today, and seed Ketu's, over which the Lagna passes
    // every sign): the bhāva left out and said open, as under seed Budha.
    const openHtml = wrap(createElement(DashaTreeGrid, { chart: natal, birthChart: cand, seed: seedMoon(natal, ve0), tree, rows, now: tree.jdBirthUt, zone, running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }))
    const kept = ve0.c.indeterminate!.some((k) => placement.has(k))
    const openCells = [...openHtml.matchAll(/<td role="gridcell" class="num natal"(?: title="([^"]*)")?>([\s\S]*?)<\/td>/g)]
    expect(openCells).toHaveLength(cells.length)
    for (const m of openCells) {
      const text = m[2]!.replace(/<span class="visually-hidden[^"]*">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')
      expect(/ · H\d+$/.test(text)).toBe(!kept)
      if (kept) expect(m[1]).toMatch(/Its bhāva depends on the birth time\.$/)
    }

    // Lords in the natal chart, AD Candra in MD Śukra: each bhāva and houses owned the seed's birth's, plain with the seed
    // named (`.fx`), as the tree's; the signs certain all day (Le) or fixed by the seed (the Moon's Ar, her words).
    const mdVe = tree.periods.find((p) => !p.zeroLength && p.key === 'Ve')!
    const adMo = (mdVe.children ?? []).find((p) => p.key === 'Mo')!
    for (const p of [mdVe, adMo]) notePeriodChart(p, cand)
    const ins = wrap(createElement(PeriodInspector, { chart, p: adMo }))
    const lords = ins.slice(ins.indexOf('<h3 class="ins-h3">Lords in the natal chart'))
    const lordRow = (k: string): string => lords.split('<div class="lord-r vy-line">').find((r) => new RegExp(`^<span class="tag"[^>]*>[^<]*</span><b><span[^>]*>${k}</span></b>`).test(r)) ?? ''
    const esc = (x: string): string => x.replace(/[.()]/g, '\\$&')
    expect(lordRow('Ve')).toMatch(new RegExp(` · <span class="fx" title="${esc(SPAN)}">H3</span></span><span class="t3"><span class="ow">owns <span class="fx" title="${esc(SPAN)}">5, 12</span></span></span>`))
    expect(lordRow('Mo')).toMatch(new RegExp(`^<span class="tag"[^>]*>AD</span><b><span[^>]*>Mo</span></b><span class="num"><span class="fx" title="${esc(MOON)}"><span[^>]*>Ar</span></span> `))
    expect(lordRow('Mo')).toMatch(new RegExp(` · <span class="fx" title="${esc(SPAN)}">H11</span></span><span class="t3"><span class="ow">owns <span class="fx" title="${esc(SPAN)}">2</span></span></span>`))
    for (const k of ['Ve', 'Mo']) expect(lordRow(k)).not.toMatch(/<span class="vy" title="[^"]*">H\d/)
  })
  it('Lords in the natal chart says where a state tag it does not show may come at another birth time, in the Grahas table’s words (QA w2r reqU4-q1: Candra under seed Ketu and the Aṣṭottarī seed Rāhu, vargottama from 01:28 to 06:47:53 IST, said nothing)', async () => {
    type El = ReturnType<typeof createElement>
    const { notePeriodChart } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as { notePeriodChart: (p: DashaPeriod, c: ChartResult) => void }
    const { PeriodInspector } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const { PlanetTable } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/PlanetTable' + '.tsx')) as { PlanetTable: (p: { chart: ChartResult; sort: { key: string; dir: 1 | -1 }; onSort: () => void }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: El }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart } = unknownChart('E15-V02')
    const wrap = (children: El): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(WorkspaceProvider, { children }) }))
    /** Lords in the natal chart's row of `k`: its state (`.rt`) title, spoken words and tags. */
    const stateOf = (html: string, k: string): { title: string | null; sr: string | null; tags: string[] } => {
      const lords = html.slice(html.indexOf('<h3 class="ins-h3">Lords in the natal chart'))
      const row = lords.split('<div class="lord-r vy-line">').find((r) => new RegExp(`^<span class="tag"[^>]*>[^<]*</span><b><span[^>]*>${k}</span></b>`).test(r)) ?? ''
      const rt = /<span class="rt"(?: title="([^"]*)")?>([\s\S]*?)<\/span><\/div>/.exec(row)
      const sr = /<span class="visually-hidden sr-text">((?:(?!<span class="visually-hidden)[\s\S])*)<\/span>$/.exec(rt?.[2] ?? '')?.[1]
      return { title: rt?.[1] ?? null, sr: sr === undefined ? null : sr.replace(/<[^>]+>/g, ''), tags: [...(rt?.[2] ?? '').matchAll(/data-tag="(\w+)"/g)].map((m) => m[1]!) }
    }
    // The Grahas table's State cell of the Moon on the working chart (the Moon not vargottama at 12:00, Ar 6°35′ in the
    // Vṛṣabha navāṃśa; vargottama in Mīna to 01:28:12 and in Meṣa from then to 06:47:53, the engine's D9 spans): the
    // words a tag not shown may come with.
    expect([chart.indeterminate, chart.vargas.vargottama.D9?.Mo === true]).toEqual([expect.arrayContaining(['vargas.vargottama.D9.Mo']), false])
    const table = wrap(createElement(PlanetTable, { chart, sort: { key: 'canonical', dir: 1 }, onSort: () => undefined }))
    const moTr = table.split('<tr').find((x) => x.includes('data-graha="Mo"'))!
    const TABLE_TITLE = /<td class="[^"]*state[^"]*" title="([^"]*)">/.exec(moTr)?.[1]
    expect(TABLE_TITLE).toMatch(/^The birth time is unknown: at another birth time this graha may carry a state tag it does not carry here\.$/)
    expect(moTr).toContain(VARIES_SR)
    // Seed Ketu (the working seed: the chart's own tree, 01:28:12–22:45:00), AD Candra in MD Ketu: the engine leaves
    // the Moon's vargottama open over Ketu's span (01:28 to 06:47:53 lies in it). No tag shown, so the state says a tag
    // may come: the table's title, and to a screen reader `a state not shown`.
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const [me, ke] = st.rows as [(typeof st.rows)[number], (typeof st.rows)[number]]
    expect([String(ke.c.seedLord), ke.working, ke.c.indeterminate?.includes('vargas.vargottama.D9.Mo')]).toEqual(['Ke', true, true])
    const mdKe = chart.dashas.vimshottari.periods.find((p) => !p.zeroLength && p.key === 'Ke')!
    const adMo = (mdKe.children ?? []).find((p) => p.key === 'Mo')!
    const ketu = stateOf(wrap(createElement(PeriodInspector, { chart, p: adMo })), 'Mo')
    expect(ketu).toEqual({ title: TABLE_TITLE, sr: ', a state not shown varies with birth time', tags: [] })
    // The Aṣṭottarī seed Rāhu (the whole day), AD Candra in MD Rāhu: the same.
    const mdRa = chart.dashas.ashtottari.periods.find((p) => !p.zeroLength && p.key === 'Ra')!
    const adMoA = (mdRa.children ?? []).find((p) => p.key === 'Mo')!
    expect(stateOf(wrap(createElement(PeriodInspector, { chart, p: adMoA })), 'Mo')).toEqual({ title: TABLE_TITLE, sr: ', a state not shown varies with birth time', tags: [] })
    // Seed Budha (00:00–01:28:12): the Moon vargottama in Mīna all along, her Vg shown, and no other tag can come; Ketu
    // (mean node, retrograde at every instant) none either: no title, no words.
    const cand = computeChart(candidateInput(chart, me.at), s, { sensitivity: false })
    const budha = cand.dashas.vimshottari
    const mdMe = budha.periods.find((p) => !p.zeroLength && p.key === 'Me')!
    const adMoB = (mdMe.children ?? []).find((p) => p.key === 'Mo')!
    for (const p of [mdMe, adMoB]) notePeriodChart(p, cand)
    const budhaHtml = wrap(createElement(PeriodInspector, { chart, p: adMoB }))
    expect(stateOf(budhaHtml, 'Mo')).toEqual({ title: null, sr: null, tags: ['Vg'] })
    expect(stateOf(budhaHtml, 'Me').title).toBeNull()
    // A row read at a seed's birth away from the working moment names that birth, as its open facts do (W10): Budha's
    // own row with a combust flag the span leaves open (the renderer's reading of the span's list, not the engine's:
    // Mercury is 12.7° from the Sun that day).
    const flagged: ChartResult = { ...chart, indeterminate: [...chart.indeterminate!, 'dignity.combustion.Me'].sort(), unknownTime: { ...chart.unknownTime!, dashaCandidates: chart.unknownTime!.dashaCandidates.map((c) => (c === me.c ? { ...c, indeterminate: [...c.indeterminate!, 'dignity.combustion.Me'].sort() } : c)) } }
    const meAt = wallPartsAt(me.at, chartZone(chart.input, chart.time))
    expect(stateOf(wrap(createElement(PeriodInspector, { chart: flagged, p: adMoB })), 'Me')).toEqual({
      title: `The birth time is unknown: at another birth time this graha may carry a state tag it does not carry for a birth at ${dateOf(meAt)} ${pad(meAt.hour)}:${pad(meAt.minute)}, the birth these periods assume.`,
      sr: ', a state not shown varies with birth time',
      tags: [],
    })
  })
  it('the Seed chip’s nakṣatra is open only where the picked seed’s span holds more than one (W16): the Aṣṭottarī group, never a Viṃśottarī or Yoginī seed', () => {
    const { chart } = unknownChart('E15-V02')
    const rows = (['vimshottari', 'yogini', 'ashtottari'] as const).flatMap((sys) => {
      const st = dashaCandidateState(chart, sys)
      if (st.kind !== 'choose') throw new Error(st.kind)
      return st.rows
    })
    expect(rows.map((r) => [r.c.system, String(r.c.seedLord), r.c.nakshatras.join(' '), seedNakshatraOpen(r, r.c.system)])).toEqual([
      ['vimshottari', 'Me', '26', false],
      ['vimshottari', 'Ke', '0', false],
      ['vimshottari', 'Ve', '1', false],
      ['yogini', 'Ulka', '26', false],
      ['yogini', 'Bhramari', '0', false],
      ['yogini', 'Bhadrika', '1', false],
      ['ashtottari', 'Ra', '26 0 1', true],
    ])
    // Another system's seed, and no seed (a known time): none.
    expect(seedNakshatraOpen(rows[6]!, 'vimshottari')).toBe(false)
    expect(seedNakshatraOpen(null, 'ashtottari')).toBe(false)
    // A group whose span holds its nakṣatra twice (a repeated clock date) is one nakṣatra.
    expect(seedNakshatraOpen({ c: { ...rows[6]!.c, nakshatras: [0, 0] } }, 'ashtottari')).toBe(false)
  })
  it('the elapsed share and the Birth balance are marked under a seed whose first mahādaśā’s end moves over its span, the range the note beneath writes (W8, W14; QA w2r finU4-q1: plain beside the marked nakṣatra); one date where both ends read alike', async () => {
    const D = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      dashaDate: (jd: number, zone: unknown, display: typeof DEFAULT_DISPLAY_SETTINGS) => string
      dashaZone: (c: ChartResult) => unknown
      seedRangeTitle: (row: DashaCandidateRow, natal: ChartResult, display: typeof DEFAULT_DISPLAY_SETTINGS, mode: 'en' | 'iast' | 'hi') => string
    }
    const { chart } = unknownChart('E15-V02')
    const zone = D.dashaZone(chart)
    const date = (jd: number): string => D.dashaDate(jd, zone, DEFAULT_DISPLAY_SETTINGS)
    const rowsOf = (sys: 'vimshottari' | 'ashtottari'): DashaCandidateRow[] => {
      const st = dashaCandidateState(chart, sys)
      if (st.kind !== 'choose') throw new Error(st.kind)
      return st.rows
    }
    const [budha] = rowsOf('vimshottari')
    const [rahu] = rowsOf('ashtottari')
    // Worked by hand (pyswisseph 2.10.03 with the SE files, Lahiri; New Delhi, IST; unknown-time §6.4: the Moon at Pi
    // 29°04′52″ at 00:00, in Aśvinī from 01:28:12.94). Seed Budha (Revatī 346°40′–360°, 17 y, years of 365.25 d),
    // [00:00, 01:28:12.94): at 00:00 the Moon is at 359.0811°, elapsed (359.0811 − 346.6667) / 13.3333 = 0.93108,
    // balance 0.06892 × 17 = 1.1716 y = 427.92 d, so the first MD ends 2026-12-09 22:02 IST; at the egress the share is
    // 1 and it ends then, 2025-10-08 01:28. The share runs from 93.10 % to 100 %, the balance from 1y 2m to 0d.
    expect(String(budha!.c.seedLord)).toBe('Me')
    expect(seedMd1Ends(budha!, date)).toEqual({ earliest: '2025-10-08', latest: '2026-12-09', open: true })
    expect(seedBalanceOpen(budha!, 'vimshottari', date)).toBe(true)
    // The Aṣṭottarī seed Rāhu (12 y; arc27: his group Uttarabhādrapadā to Bharaṇī, from 333°20′, 53°20′), all day: at
    // 00:00 elapsed (359.0811 − 333.3333) / 53.3333 = 0.48277, balance 6.2067 y = 2267.01 d, to 2031-12-23 00:21 IST; at
    // 24:00 the Moon is at 14.1171°, elapsed 0.76470, balance 2.8236 y = 1031.34 d from 2025-10-09 00:00, to 2028-08-05
    // 08:03 IST.
    expect(String(rahu!.c.seedLord)).toBe('Ra')
    expect(seedMd1Ends(rahu!, date)).toEqual({ earliest: '2028-08-05', latest: '2031-12-23', open: true })
    expect(seedBalanceOpen(rahu!, 'ashtottari', date)).toBe(true)
    // Another system's seed, and no seed (a known time): plain.
    expect(seedBalanceOpen(budha!, 'ashtottari', date)).toBe(false)
    expect(seedBalanceOpen(null, 'vimshottari', date)).toBe(false)
    // Both ends on one date (a span of seconds at the day's edge: 10:00 and 10:30 IST on 2026-12-09): certain, one date.
    const ten = Date.UTC(2026, 11, 9, 4, 30) / 86_400_000 + 2_440_587.5
    const tight = { c: { ...budha!.c, md1EndEarliest: ten, md1EndLatest: ten + 0.5 / 24 } }
    expect(seedMd1Ends(tight, date)).toEqual({ earliest: '2026-12-09', latest: '2026-12-09', open: false })
    expect(seedBalanceOpen(tight, 'vimshottari', date)).toBe(false)
    // A bound the engine leaves undefined (dashas R1): any span moves the share (unknown-time §6.3), so open; an empty one not.
    const unbounded = { c: { ...budha!.c, md1EndEarliest: null, md1EndLatest: null } }
    expect(seedMd1Ends(unbounded, date)).toBeNull()
    expect(seedBalanceOpen(unbounded, 'vimshottari', date)).toBe(true)
    expect(seedBalanceOpen({ c: { ...unbounded.c, utWindow: { start: 1, end: 1 } } }, 'vimshottari', date)).toBe(false)
    // The marks' title: the birth the periods assume, where it lies in the span, and the range the note gives.
    expect(D.seedRangeTitle(budha!, chart, DEFAULT_DISPLAY_SETTINGS, 'iast')).toBe(
      'The birth time is unknown: this is the value for a birth at 2025-10-08 00:44, the middle of the span of seed Budha, and it changes with the birth time; over that span the first mahādaśā ends between 2025-10-08 and 2026-12-09.',
    )
    expect(D.seedRangeTitle(rahu!, chart, DEFAULT_DISPLAY_SETTINGS, 'iast')).toBe(
      'The birth time is unknown: this is the value for a birth at 2025-10-08 12:00, the working moment, in the span of seed Rāhu, and it changes with the birth time; over that span the first mahādaśā ends between 2028-08-05 and 2031-12-23.',
    )
  })
  /**
   * The Daśā view server-rendered with `id` picked as `system`'s seed on `chart` (the tab's unknown-time chart): the fact
   * line's birth-time sensitivity (`<li data-k="sens">`), the shared Varies mark in it (title, figure, spoken words) or
   * null. The working moment's seed is the one whose tree mounts at once (its birth is the tab's chart); another seed's
   * tree waits for the engine in an effect, which a server render does not run.
   */
  const sensFact = async (chart: ChartResult, s: CalcSettings, system: 'vimshottari' | 'ashtottari', id: string): Promise<{ fact: string; mark: { title: string; fig: string; sr: string } | null }> => {
    type El = ReturnType<typeof createElement>
    const SRC = '../../src/renderer/src/'
    const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
      NowProvider: (p: { fixedJd?: number; children: El }) => El
    }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ SRC + 'shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: El }) => El }
    const { Dashas } = (await import(/* @vite-ignore */ SRC + 'views/Dashas' + '.tsx')) as { Dashas: (p: { chart: ChartResult; sub?: string }) => El }
    pickSeed(chart, system, id)
    try {
      const view = createElement(Dashas, { chart, sub: system })
      const html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NowProvider, { fixedJd: chart.time.jdUt, children: createElement(WorkspaceProvider, { children: view }) }) }))
      const fact = /<li data-k="sens"[^>]*>([\s\S]*?)<\/li>/.exec(html)?.[1] ?? ''
      const m = /<span class="vy" title="([^"]*)">([\s\S]*?)<span class="visually-hidden sr-text">([^<]*)<\/span><\/span>/.exec(fact)
      return { fact, mark: m ? { title: m[1]!, fig: m[2]!.replace(/<[^>]*>/g, ''), sr: m[3]! } : null }
    } finally {
      pickSeed(chart, system, null)
    }
  }
  it('the birth-time sensitivity is drawn in the Varies mark under the working seed Ketu, whose least and greatest over its span print otherwise at two places, its title naming the birth and that range; plain under the Aṣṭottarī seed Rāhu, alike at both ends (C145, unknown-time UT-6.5)', async () => {
    const D = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      seedRate: (row: Pick<DashaCandidateRow, 'c'> | null, system: string, text: (x: number) => string) => { open: boolean; ends: readonly [string, string] | null } | null
      seedRateTitle: (row: DashaCandidateRow, rate: { open: boolean; ends: readonly [string, string] | null }, unit: string, yearLength: ChartResult['dashas']['vimshottari']['yearLength'], natal: ChartResult, display: typeof DEFAULT_DISPLAY_SETTINGS, mode: 'en' | 'iast' | 'hi') => string
    }
    const { s, chart } = unknownChart('E15-V02')
    const rowsOf = (sys: 'vimshottari' | 'yogini' | 'ashtottari'): DashaCandidateRow[] => {
      const st = dashaCandidateState(chart, sys)
      if (st.kind !== 'choose') throw new Error(st.kind)
      return st.rows
    }
    // the Daśā view's chip: signed, two places, truncated (Dashas.tsx)
    const chip = (x: number): string => `${x < 0 ? '−' : '+'}${formatTruncated(Math.abs(x), 2)}`
    const [budha, ketu, sukra] = rowsOf('vimshottari')
    const [rahu] = rowsOf('ashtottari')
    // UT-6.5 vector (pyswisseph, derived): Ketu −2.003844 to −1.997154 (the Moon's speed turning at 20:46 IST), Śukra
    // −5.726357 to −5.726023, Budha −4.851223 to −4.848668; the Aṣṭottarī Rāhu (engine) −0.858393 to −0.855075.
    expect([budha, ketu, sukra].map((r) => String(r!.c.seedLord))).toEqual(['Me', 'Ke', 'Ve'])
    expect([ketu!.working, String(rahu!.c.seedLord), rahu!.working]).toEqual([true, 'Ra', true])
    expect(D.seedRate(ketu!, 'vimshottari', chip)).toEqual({ open: true, ends: ['−2.00', '−1.99'] })
    expect(D.seedRate(budha!, 'vimshottari', chip)).toEqual({ open: true, ends: ['−4.85', '−4.84'] })
    expect(D.seedRate(sukra!, 'vimshottari', chip)).toEqual({ open: false, ends: ['−5.72', '−5.72'] })
    expect(D.seedRate(rahu!, 'ashtottari', chip)).toEqual({ open: false, ends: ['−0.85', '−0.85'] })
    // Another system's seed, and no seed (a known time): no rate of a seed.
    expect(D.seedRate(ketu!, 'yogini', chip)).toBeNull()
    expect(D.seedRate(null, 'vimshottari', chip)).toBeNull()
    // Without the engine's range: any span moves it, so open with no ends; an empty one not.
    const unranged = { c: { ...ketu!.c, sensitivityRange: null } }
    expect(D.seedRate(unranged, 'vimshottari', chip)).toEqual({ open: true, ends: null })
    expect(D.seedRate({ c: { ...unranged.c, utWindow: { start: 1, end: 1 } } }, 'vimshottari', chip)).toEqual({ open: false, ends: null })
    // The title of a seed away from the working moment names the middle of its span; under a linear year a missing
    // range (dashas R1, no valid read) gives no range and no reason.
    expect(D.seedRateTitle(budha!, D.seedRate(budha!, 'vimshottari', chip)!, 'd', 'sidereal', chart, DEFAULT_DISPLAY_SETTINGS, 'iast')).toBe(
      'The birth time is unknown: this is the value for a birth at 2025-10-08 00:44, the middle of the span of seed Budha, and it changes with the birth time; over that span it is between −4.85 d and −4.84 d.',
    )
    expect(D.seedRateTitle(ketu!, { open: true, ends: null }, 'd', 'sidereal', chart, DEFAULT_DISPLAY_SETTINGS, 'iast')).toBe(
      'The birth time is unknown: this is the value for a birth at 2025-10-08 12:00, the working moment, in the span of seed Ketu, and it changes with the birth time.',
    )
    // The drawn fact line under the working seed Ketu: the figure and its unit in the mark, its title the birth the
    // periods assume, where it lies in the span and the range as printed, and a screen reader hearing that it varies.
    const ke = await sensFact(chart, s, 'vimshottari', ketu!.id)
    expect(chip(chart.dashas.vimshottari.seedSensitivity!.daysPerMinute)).toBe('−2.00')
    expect(ke.mark).toEqual({
      title: 'The birth time is unknown: this is the value for a birth at 2025-10-08 12:00, the working moment, in the span of seed Ketu, and it changes with the birth time; over that span it is between −2.00 d and −1.99 d.',
      fig: '−2.00 d',
      sr: ', varies with birth time',
    })
    // Under the Aṣṭottarī seed Rāhu (all day, the working moment's): the figure plain, nothing said of a range.
    const ra = await sensFact(chart, s, 'ashtottari', rahu!.id)
    expect(chip(chart.dashas.ashtottari.seedSensitivity!.daysPerMinute)).toBe('−0.85')
    expect(ra.fact.replace(/<[^>]*>/g, '')).toContain('−0.85 d')
    expect(ra.mark).toBeNull()
    expect(ra.fact).not.toContain('class="vy"')
    expect(ra.fact).not.toContain('varies with birth time')
  })
  it('C150: under a year that is not linear the engine gives no range, so the sensitivity is marked under any seed with a span, and its title says the range is not worked out under that year, named as Settings names it (C158)', async () => {
    const year = { calendarYear: '“Calendar years (birth anniversaries)”', trueSolarSidereal: '“True solar return”' } as const
    for (const y of ['calendarYear', 'trueSolarSidereal'] as const) {
      const { s, chart } = unknownChart('E15-V02', { dasha: { dasha: { yearLength: y } } } as Parameters<typeof mergeCalcSettings>[0])
      for (const sys of ['vimshottari', 'ashtottari'] as const) {
        const st = dashaCandidateState(chart, sys)
        if (st.kind !== 'choose') throw new Error(st.kind)
        const row = st.rows.find((r) => r.working)!
        expect(row.c.sensitivityRange, `${y} ${sys}`).toBeNull()
        const fact = await sensFact(chart, s, sys, row.id)
        const d = chart.dashas[sys].seedSensitivity!.daysPerMinute
        expect(fact.mark, `${y} ${sys}`).toEqual({
          title: `The birth time is unknown: this is the value for a birth at 2025-10-08 12:00, the working moment, in the span of seed ${sys === 'vimshottari' ? 'Ketu' : 'Rāhu'}, and it changes with the birth time; its range over that span is not worked out under the Daśā year length ${year[y]}.`,
          fig: `${d < 0 ? '−' : '+'}${formatTruncated(Math.abs(d), 2)} d`,
          sr: ', varies with birth time',
        })
      }
    }
  })
  it('a degree is marked where its text, truncated to the minute, can change over an arc: its two ends compared with their signs (W14, `degMinOpen`)', () => {
    // Both ends in one minute of one sign: certain; a minute, a sign or 0° Meṣa between them: open; no arc, or a whole
    // sign of range: open.
    expect(degMinOpen({ lo: 10.001, hi: 10.016 })).toBe(false)
    expect(degMinOpen({ lo: 10.001, hi: 10.017 })).toBe(true)
    expect(degMinOpen({ lo: 29.999, hi: 30.0001 })).toBe(true)
    expect(degMinOpen({ lo: 359.99, hi: 360.001 })).toBe(true)
    expect(degMinOpen({ lo: 142.46212, hi: 142.46537 })).toBe(false)
    expect(degMinOpen({ lo: 0, hi: 360 })).toBe(true)
    expect(degMinOpen(undefined)).toBe(true)
  })
  it('the tree’s Lord natal of a period with no lord reads `—`, spoken “none” (W15: never a bare dash, never the word beside it); a lord’s sign and house read plain', async () => {
    type El = ReturnType<typeof createElement>
    const { DashaTreeGrid } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as { DashaTreeGrid: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart: unknown } = unknownChart('E15-V02')
    const chart = computeChart({ ...unknown.input, timeKnown: true }, s, { sensitivity: false })
    const zone = chartZone(chart.input, chart.time)
    const cells = (tree: ChartResult['dashas']['chara']): string[] => {
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(DashaTreeGrid, { chart, tree, rows: flattenTree(tree, new Set<string>(), (p) => p.children), now: tree.jdBirthUt, zone, running: [], selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }),
        }),
      )
      return [...html.matchAll(/<td role="gridcell" class="num natal"[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]!)
    }
    // Cara's MDs, each sign's lord as the engine counted to (`chara.lordUsed`): a sign and its whole-sign house.
    const cara = chart.dashas.chara
    const own = cells(cara)
    expect(own).toHaveLength(cara.periods.length)
    for (const c of own) expect(c).toMatch(/^<span>(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)<\/span> · H(1[0-2]|[1-9])$/)
    // The same periods with no lord to read (a sign the engine names no lord for): each cell is the empty value, the
    // shared one (ui.tsx `None`, W15: its dash in text-3 under the cell's text-1 numerals, `.t3`; Dasha.tsx's own copy
    // had no wrapper and drew the dash in the cell's ink).
    const info = cara.chara!
    const none = cells({ ...cara, chara: { ...info, lordUsed: [] as unknown as typeof info.lordUsed } })
    expect(none).toHaveLength(cara.periods.length)
    for (const c of none) expect(c).toBe('<span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>')
  })
  it('the Daśā view’s system for a sub-view id; the time bar’s words once a Viṃśottarī seed is picked', () => {
    expect(dashaViewSystem(undefined)).toBe('vimshottari')
    expect(dashaViewSystem('yogini')).toBe('yogini')
    expect(dashaViewSystem('chara')).toBe('chara')
    expect(dashaViewSystem('toString')).toBe('vimshottari')
    // Updated (W10, INT-R residue e2e: the bar read `Seed Sa picked · periods in Daśā` beside the Daśā view's own
    // Aṣṭottarī `Seed रा`, two seeds on one screen and nothing saying whose each was): `what` names the seed's system,
    // the invitation's words (`3 Viṃśottarī seeds · pick one in Daśā`) with the seed in place of the count, the key last.
    expect(pickedSeedChain({ key: 'Me', name: 'Budha', of: 3, at: '2025-10-08 00:44', working: false }, 'latin')).toEqual({
      what: 'Viṃśottarī seed Me',
      go: 'periods',
      title: 'Birth time unknown: the Daśā view draws seed Budha, one of 3 Viṃśottarī seeds, for a birth at 2025-10-08 00:44, the middle of its span. Open the Daśā view to read its periods or to pick another seed.',
    })
    expect(pickedSeedChain({ key: 'Ra', name: 'Rāhu', of: 1, at: '2026-12-25 12:00', working: true }, 'latin').title).toBe(
      'Birth time unknown: the Daśā view draws seed Rāhu, the one Viṃśottarī seed of the day, for a birth at 2026-12-25 12:00, the working moment. Open the Daśā view to read its periods.',
    )
    expect(pickedSeedChain({ key: 'बु', name: 'बुध', of: 3, at: '२०२५-१०-०८ ००:४४', working: false }, 'devanagari').title).toContain('one of ३ Viṃśottarī seeds')
  })
  it('the time bar’s chain follows the Viṃśottarī seed picked in the Daśā view: the Seed button’s key, the note’s name and the birth its periods assume, in the display’s script and numerals; none while the chooser shows (QA U4-q1: the bar asked “pick one in Daśā” after the pick)', async () => {
    type El = ReturnType<typeof createElement>
    type Chain = { key: string; keyMode: string; what: string; go: string; title: string } | null
    type View = { state: ReturnType<typeof dashaCandidateState>; row: Extract<ReturnType<typeof dashaCandidateState>, { kind: 'choose' }>['rows'][number] | null }
    const { seedChain, usePickedSeedChain } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      seedChain: (c: ChartResult, v: View, d: typeof DEFAULT_DISPLAY_SETTINGS, m: 'en' | 'iast' | 'hi') => Chain
      usePickedSeedChain: (c: ChartResult) => Chain
    }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { s, chart } = unknownChart('E15-V01')
    const st = dashaCandidateState(chart, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const d = DEFAULT_DISPLAY_SETTINGS
    // E15-V01 (New Delhi 2026-12-25, working moment 12:00 IST): Rāhu, Guru (the working moment's) and Śani.
    const [ra, ju] = st.rows as [(typeof st.rows)[number], (typeof st.rows)[number]]
    expect([String(ra.c.seedLord), ra.working, String(ju.c.seedLord), ju.working]).toEqual(['Ra', false, 'Ju', true])
    // The chooser shows: the bar keeps its invitation.
    expect(seedChain(chart, { state: st, row: null }, d, 'iast')).toBeNull()
    const at = wallPartsAt(ra.at, chartZone(chart.input, chart.time))
    expect(seedChain(chart, { state: st, row: ra }, d, 'iast')).toEqual({
      key: 'Ra',
      keyMode: 'en',
      what: 'Viṃśottarī seed Ra',
      go: 'periods',
      title: `Birth time unknown: the Daśā view draws seed Rāhu, one of 3 Viṃśottarī seeds, for a birth at ${dateOf(at)} ${pad(at.hour)}:${pad(at.minute)}, the middle of its span. Open the Daśā view to read its periods or to pick another seed.`,
    })
    expect(seedChain(chart, { state: st, row: ju }, d, 'iast')?.title).toBe(
      'Birth time unknown: the Daśā view draws seed Guru, one of 3 Viṃśottarī seeds, for a birth at 2026-12-25 12:00, the working moment. Open the Daśā view to read its periods or to pick another seed.',
    )
    // The Devanagari script and numerals: the key as the Seed button writes it, tagged; the count and the birth in its numerals.
    const hi = { ...d, labels: { ...d.labels, script: 'hi' as const }, format: { ...d.format, numerals: 'devanagari' as const } }
    const deva = seedChain(chart, { state: st, row: ju }, hi, 'hi')
    expect([deva?.key, deva?.keyMode, deva?.what]).toEqual(['गु', 'hi', 'Viṃśottarī seed गु'])
    expect(deva?.title).toContain('one of ३ Viṃśottarī seeds, for a birth at २०२६-१२-२५ १२:००, the working moment.')
    // No seed to pick (a lagna seed) and a known birth time: no chain.
    const lagna = unknownChart('E15-V01', { dasha: { vimshottari: { seed: 'lagna' } } } as Parameters<typeof mergeCalcSettings>[0]).chart
    expect(seedChain(lagna, { state: dashaCandidateState(lagna, 'vimshottari'), row: null }, d, 'iast')).toBeNull()
    const known = computeChart({ ...chart.input, timeKnown: true }, s, { sensitivity: false })
    expect(seedChain(known, { state: dashaCandidateState(known, 'vimshottari'), row: null }, d, 'iast')).toBeNull()
    // The hook reads the one store the Daśā view writes: a Viṃśottarī pick names its seed, its removal and a pick in
    // another system (the bar is always Viṃśottarī) name none.
    const Probe = (): El => {
      const c = usePickedSeedChain(chart)
      return createElement('i', { title: c?.title ?? '' }, c ? c.what : 'none')
    }
    const render = (): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: d }, children: createElement(Probe) }))
    const yo = dashaCandidateState(chart, 'yogini')
    if (yo.kind !== 'choose') throw new Error(yo.kind)
    try {
      expect(render()).toContain('>none</i>')
      pickSeed(chart, 'vimshottari', ra.id)
      expect(render()).toContain('>Viṃśottarī seed Ra</i>')
      pickSeed(chart, 'vimshottari', ju.id)
      expect(render()).toContain('>Viṃśottarī seed Ju</i>')
      pickSeed(chart, 'vimshottari', null)
      pickSeed(chart, 'yogini', yo.rows[0]!.id)
      expect(render()).toContain('>none</i>')
    } finally {
      pickSeed(chart, 'vimshottari', null)
      pickSeed(chart, 'yogini', null)
    }
  })
  it('a Viṃśottarī seeded by the lagna and a known birth time offer no candidates', () => {
    const { chart } = unknownChart('E15-V01', { dasha: { vimshottari: { seed: 'lagna' } } } as Parameters<typeof mergeCalcSettings>[0])
    expect(dashaCandidateState(chart, 'vimshottari')).toEqual({ kind: 'unavailable', reason: 'lagnaSeed' })
    expect(dashaCandidateState(chart, 'yogini').kind).toBe('choose')
    const known = computeChart({ ...chart.input, timeKnown: true }, mergeCalcSettings({}), { sensitivity: false })
    for (const system of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) expect(dashaCandidateState(known, system)).toEqual({ kind: 'known' })
  })

  // QA w2r U4 (major): on an unknown birth time the Aṣṭottarī note read `Aṣṭottarī applies to this chart under the rule
  // “Rāhu from the Lagna lord”.` as a plain fact, though both conditional rules read what the birth time moves
  // (unknown-time UT-6.1 item 3: "Its applicability is itself indeterminate").
  const ashAt = (rule: 'rahuFromLagnaLord' | 'pakshaDayNight', hour: number, minute: number): ChartResult => {
    const { input } = unknownChart('E15-V02')
    return computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute } }, mergeCalcSettings({ dasha: { ashtottari: { applicability: rule } } } as Parameters<typeof mergeCalcSettings>[0]), { sensitivity: false })
  }
  it('the Aṣṭottarī applicability changes over the birth day (dashas §4.4; worked by hand, New Delhi 2025-10-08 IST, the chart of the e2e unknown-time step)', () => {
    // Rāhu sits in Kumbha all day. The rule: Rāhu not in the Lagna, and counted inclusively from the sign of the Lagna's
    // one Parāśari lord, in 1, 4, 7, 10, 5 or 9. The Lagna crosses every sign in the day, so its lord and the count move.
    const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
    const cases: [hour: number, minute: number, lagna: number, lordSign: number, applies: boolean][] = [
      [1, 0, 3, 11, false], // Karka; Candra in Mīna: count 12
      [2, 0, 3, 0, false], // Karka; Candra in Meṣa from 01:28: count 11
      [3, 30, 4, 5, false], // Siṃha; Sūrya in Kanyā: count 6
      [6, 0, 5, 6, true], // Kanyā; Budha in Tulā: count 5
      [12, 0, 8, 2, true], // Dhanus, the working moment; Guru in Mithuna: count 9
      [14, 30, 9, 11, false], // Makara; Śani in Mīna: count 12
      [16, 0, 10, 11, false], // Kumbha: Rāhu in the Lagna (and Śani in Mīna, count 12)
      [18, 0, 11, 2, true], // Mīna; Guru in Mithuna: count 9
    ]
    for (const [hour, minute, lagna, lordSign, applies] of cases) {
      const c = ashAt('rahuFromLagnaLord', hour, minute)
      const lord = LORD[c.lagna.sign]!
      const count = ((c.bodies.Ra.sign - c.bodies[lord].sign + 12) % 12) + 1
      expect([c.lagna.sign, c.bodies[lord].sign, c.bodies.Ra.sign, c.dashas.ashtottari.applicable], `${hour}:${minute}`).toEqual([lagna, lordSign, 10, applies])
      expect(c.bodies.Ra.sign !== c.lagna.sign && [1, 4, 5, 7, 9, 10].includes(count)).toBe(applies)
    }
    // Pakṣa + day/night: (day and kṛṣṇa) or (night and śukla). The day after the full moon of 7 October is kṛṣṇa all
    // day, so a day birth applies and a night birth does not.
    for (const [hour, dayNight, applies] of [
      [3, 'night', false],
      [12, 'day', true],
      [21, 'night', false],
    ] as const) {
      const c = ashAt('pakshaDayNight', hour, 0)
      expect([c.panchanga.paksha, c.panchanga.dayNight, c.dashas.ashtottari.applicable], `${hour}:00`).toEqual(['krishna', dayNight, applies])
    }
  })

  it('while the birth time is unknown the Aṣṭottarī note says its applicability depends on the birth time, the value of the birth the periods assume in the shared Varies mark (W8, W10, W16); a known time keeps the plain sentence; `always` has none', async () => {
    type El = ReturnType<typeof createElement>
    const D = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Dasha' + '.tsx')) as {
      DashaNoteBody: (p: { note: DashaNote }) => El
      dashaDateTime: (jd: number, zone: unknown, display: typeof DEFAULT_DISPLAY_SETTINGS) => string
      dashaZone: (c: ChartResult) => unknown
      seedVariesTitle: (row: { at: number }, natal: ChartResult, display: typeof DEFAULT_DISPLAY_SETTINGS) => string
    }
    const html = (note: DashaNote): string => renderToStaticMarkup(createElement(D.DashaNoteBody, { note }))
    /** The words a reader sees (the screen reader's words left out), and the marked words with their title. */
    const seen = (h: string): { text: string; mark: string | null; title: string | null; sr: string | null } => {
      const m = /<span class="vy" title="([^"]*)">([\s\S]*?)<span class="visually-hidden sr-text">([\s\S]*?)<\/span><\/span>/.exec(h)
      const strip = (s: string): string => s.replace(/<span class="visually-hidden[^"]*">[\s\S]*?<\/span><\/span>/g, '</span>').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"')
      return { text: strip(h), mark: m ? m[2]!.replace(/<[^>]+>/g, '') : null, title: m ? m[1]! : null, sr: m ? m[3]!.replace(/<[^>]+>/g, '') : null }
    }
    const iast = { point: (id: PointId) => pointName(id, 'iast') }
    const deva = { point: (id: PointId) => pointName(id, 'hi') }
    const AT = (birth: string): string => `The birth time is unknown: this is the value for a birth at ${birth}, the birth these periods assume, and it changes with the birth time.`

    // The e2e chart: one Aṣṭottarī seed (Rāhu's group holds the whole day), the working moment's, so its tree is the
    // chart's own, at 12:00, when the rule applies.
    const { chart } = unknownChart('E15-V02')
    expect(ashtottariApplicabilityOpen(chart)).toBe(true)
    const st = dashaCandidateState(chart, 'ashtottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    expect(st.rows.map((r) => [String(r.c.seedLord), r.working])).toEqual([['Ra', true]])
    const row = st.rows[0]!
    const birth = D.dashaDateTime(row.at, D.dashaZone(chart), DEFAULT_DISPLAY_SETTINGS)
    expect(birth).toBe('2025-10-08 12:00')
    const open = { birth, title: D.seedVariesTitle(row, chart, DEFAULT_DISPLAY_SETTINGS) }
    expect(open.title).toBe(AT('2025-10-08 12:00'))
    const tree = chart.dashas.ashtottari
    expect(tree.applicable).toBe(true)
    const note = ashtottariApplicabilityNote(tree, chart.settings.dasha.ashtottari.applicability, iast, open)!
    expect(note.text).toBe('Whether Aṣṭottarī applies under the rule “Rāhu from the Lagna lord” depends on the birth time; for a birth at 2025-10-08 12:00 it applies.')
    expect(note.text.slice(note.open!.start, note.open!.end)).toBe('applies')
    expect(note.open!.start).toBe(note.text.lastIndexOf('applies'))
    expect([note.severity, note.unverified, note.undecided]).toEqual(['info', false, undefined])
    expect(seen(html(note))).toEqual({ text: note.text, mark: 'applies', title: AT('2025-10-08 12:00'), sr: VARIES_SR })
    // In Devanagari the rule names Rāhu as the tree does (`राहु`, its own face and language); the mark is the same.
    const hiNote = ashtottariApplicabilityNote(tree, 'rahuFromLagnaLord', deva, open)!
    const hiHtml = html(hiNote)
    expect(hiHtml).toContain('<span lang="sa-Deva" class="deva">राहु</span>')
    expect(seen(hiHtml)).toEqual({ text: 'Whether Aṣṭottarī applies under the rule “राहु from the Lagna lord” depends on the birth time; for a birth at 2025-10-08 12:00 it applies.', mark: 'applies', title: AT('2025-10-08 12:00'), sr: VARIES_SR })

    // A birth of the day the rule does not apply to (14:30, Makara rising): the value and the periods shown regardless.
    const late = ashAt('rahuFromLagnaLord', 14, 30).dashas.ashtottari
    const no = ashtottariApplicabilityNote(late, 'rahuFromLagnaLord', iast, { birth: '2025-10-08 14:30', title: AT('2025-10-08 14:30') })!
    expect(no.text).toBe('Whether Aṣṭottarī applies under the rule “Rāhu from the Lagna lord” depends on the birth time; for a birth at 2025-10-08 14:30 it does not apply. The periods are shown regardless.')
    expect(seen(html(no))).toEqual({ text: no.text, mark: 'does not apply', title: AT('2025-10-08 14:30'), sr: VARIES_SR })

    // Pakṣa + day/night on the same unknown day: the working moment is a day birth in the kṛṣṇa pakṣa.
    const pd = unknownChart('E15-V02', { dasha: { ashtottari: { applicability: 'pakshaDayNight' } } } as Parameters<typeof mergeCalcSettings>[0]).chart
    expect(ashtottariApplicabilityOpen(pd)).toBe(true)
    const pdNote = ashtottariApplicabilityNote(pd.dashas.ashtottari, pd.settings.dasha.ashtottari.applicability, iast, open)!
    expect(seen(html(pdNote))).toEqual({ text: 'Whether Aṣṭottarī applies under the rule “Pakṣa + day/night” depends on the birth time; for a birth at 2025-10-08 12:00 it applies.', mark: 'applies', title: AT('2025-10-08 12:00'), sr: VARIES_SR })

    // A seed away from the working moment (E15-V05: two Aṣṭottarī groups): its tree is a birth in its own span, whose
    // flag the note gives, that birth named as the seed note names it.
    const v5 = unknownChart('E15-V05')
    const st5 = dashaCandidateState(v5.chart, 'ashtottari')
    if (st5.kind !== 'choose') throw new Error(st5.kind)
    const away = st5.rows.find((r) => !r.working)!
    const awayTree = computeChart(candidateInput(v5.chart, away.at), v5.s, { sensitivity: false }).dashas.ashtottari
    const awayBirth = D.dashaDateTime(away.at, D.dashaZone(v5.chart), DEFAULT_DISPLAY_SETTINGS)
    const awayNote = ashtottariApplicabilityNote(awayTree, v5.s.dasha.ashtottari.applicability, iast, { birth: awayBirth, title: D.seedVariesTitle(away, v5.chart, DEFAULT_DISPLAY_SETTINGS) })!
    expect(typeof awayTree.applicable).toBe('boolean')
    expect(seen(html(awayNote))).toMatchObject({ mark: awayTree.applicable ? 'applies' : 'does not apply', title: AT(awayBirth) })
    expect(awayNote.text).toContain(`for a birth at ${awayBirth} it ${awayTree.applicable ? 'applies' : 'does not apply'}.`)

    // A known birth time: the chart's fact, plain, under either value; the engine lists no open key.
    const known = ashAt('rahuFromLagnaLord', 12, 0)
    expect(ashtottariApplicabilityOpen(known)).toBe(false)
    const plain = ashtottariApplicabilityNote(known.dashas.ashtottari, 'rahuFromLagnaLord', iast, null)!
    expect([plain.text, plain.open]).toEqual(['Aṣṭottarī applies to this chart under the rule “Rāhu from the Lagna lord”.', undefined])
    expect(seen(html(plain))).toEqual({ text: plain.text, mark: null, title: null, sr: null })
    expect(ashtottariApplicabilityNote(late, 'rahuFromLagnaLord', iast, null)!.text).toBe('Aṣṭottarī does not apply to this chart under the rule “Rāhu from the Lagna lord”; the periods are shown regardless.')
    // `always` applies by definition: no note, whatever the birth time. An undecided flag is the engine's note's to say.
    expect(ashtottariApplicabilityNote({ applicable: true, applicabilityRule: 'always' }, 'always', iast, open)).toBeNull()
    expect(ashtottariApplicabilityNote({ applicable: true }, 'always', iast, null)).toBeNull()
    expect(ashtottariApplicabilityNote({ applicable: undefined }, 'rahuFromLagnaLord', iast, open)).toBeNull()
    const undecided = ashtottariApplicabilityNote({ applicable: null, applicabilityRule: 'pakshaDayNight' }, 'pakshaDayNight', iast, open)!
    expect([undecided.undecided, undecided.open]).toEqual([true, undefined])
  })
})

describe('a PD’s Duration counts daśā months (display §9.6.1), and the tree says so', () => {
  it('Ra MD › Sa AD › Ke PD (18 × 19 × 7 / 120² y = 60.72 d): `1m 30d`, a month of 30.43 d and 30 days, never rounded up to `2m 0d`', () => {
    const Y = 365.256363004
    const years = (18 * 19 * 7) / 14_400
    const p = { startYearsFromBirth: 10, endYearsFromBirth: 10 + years, startJdUt: 0, endJdUt: years * Y }
    expect(years * Y).toBeCloseTo(60.724, 3)
    expect(periodDuration(p, Y, null)).toBe('1m 30d')
    // §9.6.1: 0 ≤ d < Y/12 (truncated). `2m 0d` would be 60.877 d, 0.152 d (3.65 h) longer than the period.
    expect(((2 * Y) / 12 - years * Y) * 24).toBeCloseTo(3.653, 3)
    expect(treeHeaderTitle('Duration', Y)).toBe('Length in daśā years, months and days: a month is a twelfth of the daśā year, 30.43 d, so 1m 30d is under two months')
    expect(treeHeaderTitle('Age at start', Y)).toBe('Calendar years, months and days from the birth date')
    expect(treeHeaderTitle('Start', Y)).toBeUndefined()
  })
})

describe('the inspector’s Remaining is one of formatLeft’s forms (the e2e check `REMAINING`, test/e2e/steps/dashas.mjs)', () => {
  // The e2e step's pattern, exactly: calendar `1y 10m 19d`, `3m 9d`, `1d`; clock `13h 42m`, `49m`, `<1m` (display §9.6.3).
  const REMAINING = /^(\d+y \d+m \d+d|\d+m \d+d|\d+d|\d+h \d\dm|\d+m|<1m)$/
  it('over 20 000 seeded (now, end) pairs every formatLeft text matches it, and every form occurs; forms formatLeft never writes do not', () => {
    const r = rng(7)
    const bad: string[] = []
    const forms = new Set<string>()
    for (let i = 0; i < 20_000; i++) {
      const now = 2_461_000 + r() * 400
      const k = r()
      const end = now + (k < 0.2 ? r() / 1440 : k < 0.4 ? r() * 1.5 : k < 0.7 ? r() * 60 : r() * 4000)
      const s = formatLeft(now, end, { kind: 'iana', zone: 'Asia/Kolkata' })
      if (s === null) continue
      forms.add(s.replace(/\d+/g, 'N'))
      if (!REMAINING.test(s)) bad.push(s)
    }
    expect(bad.slice(0, 5)).toEqual([])
    expect([...forms].sort()).toEqual(['<Nm', 'Nd', 'Nh Nm', 'Nm', 'Nm Nd', 'Ny Nm Nd'])
    for (const never of ['1y 3d', '1y', '1y 2m', '1h', '13h 4m', '3d 4h', 'in 3 d', '']) expect(REMAINING.test(never), never).toBe(false)
  })
})
