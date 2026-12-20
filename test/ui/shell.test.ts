/**
 * The shell's DOM-free parts: the palette's fuzzy match, ranking and underline runs (shell/commands.ts), the view
 * registry's fixed digits (shell/viewRegistry.ts), the time bar's interval lookup and layout over a real
 * engine daśā tree (shell/timeline.ts; D24: every boundary the bar shows or steps to is an engine `startJdUt`), the
 * workspace reducer's overlay and focus rules (shell/workspaceModel.ts), the changed-defaults sentences over the
 * shared DEFAULT_CHANGES list (shell/defaultsText.ts), the wall-time warning wording (shell/warningText.ts) and the
 * IAST runs of chrome text (model/format.ts).
 */
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, ChartWarning, DashaKey, DashaPeriod, Place } from '@shared/types'
import type { JyotishApi } from '@shared/api'
import type { EngineRequest } from '../../src/renderer/src/instruments/kit/cache'
import { computeChart, dayPanchanga, expandDasha, initEphemeris, mergeCalcSettings } from '@engine/index'
import { mockDayPanchanga } from '../../src/renderer/src/mock/engineLite'
import { enterCommand, fold, fuzzyMatch, GROUP_ORDER, highlightRuns, matchCommand, paletteRows, rankCommands, type Command } from '../../src/renderer/src/shell/commands'
import { digitKeys, presentSections, SECTION_DEFS, sectionByDigit, sectionDef, type SectionId } from '../../src/renderer/src/shell/viewRegistry'
import {
  barDashaState,
  chainAt,
  changesBetween,
  changesState,
  clusterMarks,
  diamond,
  CAPTION_FONT,
  fitCaption,
  fitTicks,
  LAGNA_SEED_LINE,
  LAGNA_SEED_TITLE,
  labelChipBox,
  layoutRibbon,
  MK_SIZE,
  nextAd,
  nowPin,
  PIN,
  pinChipBox,
  placeChangeLabels,
  placeYearLabels,
  resolvePeriod,
  RIBBON_DOT,
  RIBBON_FS,
  stepChange,
  STACK_DX,
  STRIP_INSET,
  STRIP_RULE,
  stripsFit,
  TB,
  touchingMarks,
  windowAds,
  type ChangesState,
  type DashaChange,
} from '../../src/renderer/src/shell/timeline'

import { DEFAULT_CHANGES } from '@shared/settings/epochs'
import { CHART_REQUEST, INITIAL_WORKSPACE, nextTabId, tabOrder, workspaceReducer, type OpenedChart, type WorkspaceState } from '../../src/renderer/src/shell/workspaceModel'
import { forgetOpening, openPending, type SavedChart } from '../../src/renderer/src/shell/opening'
import { changeSentence, CITATION, curly, dmsPrecise, proseText, RAW_ID, technicalText } from '../../src/renderer/src/shell/defaultsText'
import { groupHead, groupNote, groupWarnings, messageNumerals, warningRuns, warningText, zoneSpoken } from '../../src/renderer/src/shell/warningText'
import { degMin, iastRuns } from '../../src/renderer/src/model/format'
import { positionVaries, signVaries } from '../../src/renderer/src/shell/identity'
import { vargaLagnaSign } from '../../src/renderer/src/model/labels'
import { BORN_W, bornKeepsWeekday } from '../../src/renderer/src/shell/bornLine'
import { trackDevicePixel } from '../../src/renderer/src/shell/devicePixel'
import { testMeasure } from '../../src/renderer/src/model/layout'

initEphemeris(resolve('resources/ephe'))

const cmd = (id: string, group: Command['group'], title: string, extra: Partial<Command> = {}): Command => ({ id, group, title, icon: 'note', run: () => undefined, ...extra })

describe('palette matching (commands.ts)', () => {
  it('folds diacritics, so dasha finds Daśā and panchanga finds Pañcāṅga', () => {
    expect(fold('Pañcāṅga')).toBe('pancanga')
    expect(fuzzyMatch('dasa', 'Daśā')).not.toBeNull()
    expect(fuzzyMatch('panc', 'Pañcāṅga')?.hits).toEqual([0, 1, 2, 3])
  })

  it('matches a subsequence in order and fails otherwise', () => {
    expect(fuzzyMatch('vrg', 'Vargas')).not.toBeNull()
    expect(fuzzyMatch('gv', 'Vargas')).toBeNull()
    expect(fuzzyMatch('', 'Vargas')).toEqual({ score: 0, hits: [] })
  })

  it('underlines word starts before mid-word letters, and maps hits back to the unfolded title', () => {
    // "ts" in "Transit styles": T is the first word start; the s of "styles" is a word start, so it wins over the
    // mid-word s of "Transit".
    const m = fuzzyMatch('ts', 'Transit styles')
    expect(m?.hits).toEqual([0, 8])
    const d = fuzzyMatch('ast', 'Aṣṭakavarga')
    expect(d?.hits).toEqual([0, 1, 2]) // ṣ and ṭ fold to s and t; the hits index the original string
    expect(highlightRuns('Aṣṭakavarga', d?.hits ?? [])).toEqual([
      { text: 'Aṣṭ', hit: true },
      { text: 'akavarga', hit: false },
    ])
  })

  it('scores word-start runs above scattered letters', () => {
    const a = fuzzyMatch('ov', 'Overview')!
    const b = fuzzyMatch('ov', 'Show the inspector')
    expect(b).toBeNull()
    const c = fuzzyMatch('se', 'Settings')!
    const e = fuzzyMatch('se', 'Close chart tab')!
    expect(c.score).toBeGreaterThan(e.score)
    expect(a.score).toBeGreaterThan(0)
  })

  it('matches keywords when the title does not, without underlining', () => {
    const c = cmd('view.dashas', 'Views', 'Daśā', { keywords: ['vimshottari'] })
    expect(matchCommand(c, 'vimsh')).toMatchObject({ hits: [] })
    expect(matchCommand(c, 'zzz')).toBeNull()
  })

  it('groups in Views, Charts, Commands order, ranks within a group, caps each group, keeps order for an empty query', () => {
    const cmds = [
      cmd('c1', 'Commands', 'Settings'),
      cmd('v1', 'Views', 'Overview'),
      cmd('h1', 'Charts', 'Delhi 2000 (sample)'),
      cmd('v2', 'Views', 'Vargas'),
      cmd('c2', 'Commands', 'Theme: Light'),
      cmd('c3', 'Commands', 'Theme: High contrast light'),
    ]
    expect(rankCommands(cmds, '').map((g) => g.group)).toEqual(GROUP_ORDER)
    expect(rankCommands(cmds, '')[0]!.items.map((i) => i.cmd.id)).toEqual(['v1', 'v2'])
    const th = rankCommands(cmds, 'theme light')
    expect(th.map((g) => g.group)).toEqual(['Commands'])
    expect(th[0]!.items.map((i) => i.cmd.id)).toEqual(['c2', 'c3'])
    const many = Array.from({ length: 12 }, (_, i) => cmd(`x${i}`, 'Commands', `Command ${i}`))
    expect(rankCommands(many, 'command')[0]!.items).toHaveLength(8)
    expect(rankCommands(many, 'command', 3)[0]!.items).toHaveLength(3)
  })
})

describe('the palette’s Enter (commands.ts enterCommand; S17’s request)', () => {
  const cmds = [cmd('v1', 'Views', 'Overview'), cmd('v2', 'Views', 'Vargas'), cmd('c1', 'Commands', 'Copy chart as text'), cmd('c2', 'Commands', 'Close chart tab')]
  const ids = (text: string): string[] => paletteRows(cmds, text).flatMap((g) => g.items.map((i) => i.cmd.id))

  it('runs the row selected in the list drawn for the query the field holds', () => {
    expect(ids('v')).toEqual(['v2', 'v1'])
    expect(enterCommand(cmds, 'v', 'v', 0)?.id).toBe('v2')
    expect(enterCommand(cmds, 'v', 'v', 1)?.id).toBe('v1')
    // a selection past the end (a list that shrank) takes the last row
    expect(enterCommand(cmds, 'v', 'v', 5)?.id).toBe('v1')
  })

  it('typed and Enter at once, before the deferred list catches up: the first row of the typed query, never the row selected for the one shown', () => {
    expect(enterCommand(cmds, 'clo', 'v', 1)?.id).toBe('c2')
    expect(enterCommand(cmds, 'clo', 'v', 0)?.id).toBe('c2')
    expect(enterCommand(cmds, 'zzz', 'v', 1)).toBeUndefined()
  })

  it('a leading > lists the Commands group alone, in the list and for Enter', () => {
    expect(ids('>')).toEqual(['c1', 'c2'])
    expect(ids('> c')).toEqual(['c1', 'c2'])
    expect(enterCommand(cmds, '>clo', '', 0)?.id).toBe('c2')
  })
})

describe('view registry (viewRegistry.ts)', () => {
  it('lists the eight sections of the reconciliation table in order, Notes omitted', () => {
    expect(SECTION_DEFS.map((s) => s.label)).toEqual(['Overview', 'Vargas', 'Daśā', 'Transit', 'Strength', 'Yogas', 'Jaimini', 'Pañcāṅga'])
    // Updated (INT-R): the Strength section's sub-views are Ṣaḍbala and Aṣṭakavarga, on the view bar's segmented
    // control (Strength.tsx StrengthSection); "Strength" inside Strength named nothing new. Updated (INSTRUMENTS-PORT
    // §6.8): the Sūryāntara Dial adds Gati as the third segment.
    expect(sectionDef('strength').subs?.map((s) => s.label)).toEqual(['Ṣaḍbala', 'Aṣṭakavarga', 'Gati'])
    // Updated (INT-R): DESIGN §5 View bar table gives Vargas the chart style, then its own Grid / Matrix and Scheme
    // (the slot), not the label language: `style+slot`.
    expect(SECTION_DEFS.filter((s) => s.right === 'style').map((s) => s.id)).toEqual(['overview'])
    expect(SECTION_DEFS.filter((s) => s.right === 'style+slot').map((s) => s.id)).toEqual(['vargas'])
  })

  it('gives each section its fixed digit: an absent section leaves its digit unbound (absent, not disabled)', () => {
    const noYogas = presentSections((id: SectionId) => id !== 'yogas')
    expect(noYogas.map((s) => `${s.digit} ${s.id}`)).toEqual(['1 overview', '2 vargas', '3 dashas', '4 transits', '5 strength', '7 jaimini', '8 panchanga'])
    expect(sectionByDigit(noYogas, 6)).toBeNull()
    expect(sectionByDigit(noYogas, 7)?.id).toBe('jaimini')
    expect(sectionByDigit(noYogas, 8)?.id).toBe('panchanga')
    expect(sectionByDigit(noYogas, 9)).toBeNull()
    expect(presentSections(() => true).map((s) => s.digit)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(() => sectionDef('notes' as SectionId)).toThrow()
  })

  it('gives every section a palette preview fuller than its row detail, never the detail again', () => {
    for (const s of SECTION_DEFS) {
      expect(s.blurb, s.id).not.toMatch(/\.$/)
      expect(s.preview, s.id).toMatch(/^\S.*\.$/)
      expect(s.preview.length, s.id).toBeGreaterThan(s.blurb.length)
      expect(s.preview.toLowerCase(), s.id).not.toContain(s.blurb.toLowerCase())
    }
  })

  it('names a sub-view in a preview as the control it is, never a tab that does not exist (INT-R q1)', () => {
    // The sub-views are options of the view bar's segmented control ("Strength view"), not tabs.
    for (const s of SECTION_DEFS) expect(s.preview, s.id).not.toMatch(/\btabs?\b/i)
    const strength = sectionDef('strength')
    for (const sub of strength.subs ?? []) expect(strength.preview).toContain(sub.label)
    expect(strength.preview).toContain('in the view bar')
  })

  it('writes the bound view digits for the shortcuts sheet, never implying an absent one (digitKeys)', () => {
    expect(digitKeys(presentSections((id: SectionId) => id !== 'yogas'))).toBe('1 … 5, 7, 8')
    expect(digitKeys(presentSections(() => true))).toBe('1 … 8')
    expect(digitKeys(presentSections((id) => id === 'overview' || id === 'vargas'))).toBe('1, 2')
    expect(digitKeys(presentSections((id) => id !== 'yogas' && id !== 'transits'))).toBe('1 … 3, 5, 7, 8')
  })
})

describe('time bar (timeline.ts) over an engine Viṃśottarī tree', () => {
  const input: ChartInput = {
    name: 'Delhi 2000',
    dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
    place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  const settings = mergeCalcSettings({})
  let chart: ChartResult
  let mds: DashaPeriod[]
  const loaded = new Map<string, DashaPeriod[]>()
  const childrenOf = (p: DashaPeriod): readonly DashaPeriod[] | undefined => p.children ?? loaded.get(p.path.join('/'))
  const load = (p: DashaPeriod): void => void loaded.set(p.path.join('/'), expandDasha({ parent: p, depth: 1, jdBirthUt: chart.dashas.vimshottari.jdBirthUt, settings }))
  // 2026-07-01 00:00 UT
  const NOW = 2461222.5

  beforeAll(() => {
    chart = computeChart(input, settings)
    mds = chart.dashas.vimshottari.periods
    expect(chart.dashas.vimshottari.levelsComputed).toBe(2)
  })

  it('chainAt looks up the running MD › AD › PD (PD once the engine has expanded the AD)', () => {
    const two = chainAt(mds, NOW, childrenOf)
    expect(two).toHaveLength(2)
    const [md, ad] = two as [DashaPeriod, DashaPeriod]
    expect(md.startJdUt <= NOW && NOW < md.endJdUt).toBe(true)
    expect(ad.path.slice(0, 1)).toEqual(md.path)
    load(ad)
    const three = chainAt(mds, NOW, childrenOf)
    expect(three).toHaveLength(3)
    const pd = three[2]!
    expect(pd.startJdUt <= NOW && NOW < pd.endJdUt).toBe(true)
    expect(pd.level).toBe(3)
    expect(chainAt(mds, mds[0]!.startJdUt - 1, childrenOf)).toEqual([])
  })

  it('changesBetween lists engine starts only, one per instant at its highest level, sorted', () => {
    const t1 = NOW + 730
    const ch = changesBetween(mds, NOW, t1, childrenOf)
    expect(ch.length).toBeGreaterThan(0)
    for (let i = 1; i < ch.length; i++) expect(ch[i]!.jd).toBeGreaterThan(ch[i - 1]!.jd)
    const starts = new Set<number>()
    const walk = (ps: readonly DashaPeriod[] | undefined): void => {
      for (const p of ps ?? []) {
        starts.add(p.startJdUt)
        walk(childrenOf(p))
      }
    }
    walk(mds)
    for (const c of ch) {
      expect(starts.has(c.jd)).toBe(true)
      expect(c.jd).toBe(c.period.startJdUt)
      expect(c.jd > NOW && c.jd <= t1).toBe(true)
    }
    // An MD start is an AD and a PD start too: one change, marked MD.
    const mdStart = mds.find((p) => p.startJdUt > mds[0]!.startJdUt)!
    const all = changesBetween(mds, mdStart.startJdUt - 1, mdStart.startJdUt, childrenOf)
    expect(all).toHaveLength(1)
    expect(all[0]!.lvl).toBe('MD')
  })

  it('stepChange steps to the previous and next engine change from a period start or from now', () => {
    const first = mds[0]!
    const last = mds[mds.length - 1]!
    const all = changesBetween(mds, first.startJdUt - 1, last.endJdUt, childrenOf)
    const next = stepChange(all, NOW, 1)!
    const prev = stepChange(all, NOW, -1)!
    expect(next.jd).toBeGreaterThan(NOW)
    expect(prev.jd).toBeLessThan(NOW)
    expect(all.some((c) => c.jd > prev.jd && c.jd < next.jd && c.jd !== NOW)).toBe(false)
    expect(stepChange(all, next.jd, -1)!.jd).toBeLessThan(next.jd)
    expect(stepChange(all, next.jd, 1)!.jd).toBeGreaterThan(next.jd)
    expect(stepChange(all, all[all.length - 1]!.jd, 1)).toBeNull()
    expect(stepChange(all, all[0]!.jd, -1)).toBeNull()
  })

  it('clusterMarks merges diamonds closer than sᵢ + sⱼ + 2 and draws the highest level; nothing left touches', () => {
    const t1 = NOW + 730
    const ch = changesBetween(mds, NOW, t1, childrenOf)
    for (const W of [300, 600, 1200]) {
      const X = (jd: number): number => ((jd - NOW) / (t1 - NOW)) * W
      const cls = clusterMarks(ch, X)
      expect(cls.reduce((n, c) => n + c.items.length, 0)).toBe(ch.length)
      expect(touchingMarks(cls)).toEqual([])
      for (const c of cls) {
        expect(c.items.every((e) => ['MD', 'AD', 'PD'].indexOf(e.lvl) >= ['MD', 'AD', 'PD'].indexOf(c.top.lvl))).toBe(true)
        expect(c.s).toBe(MK_SIZE[c.top.lvl] + (c.items.length > 1 ? STACK_DX : 0))
      }
    }
    // Two changes 3 px apart merge; 20 px apart stay apart.
    const fake = (jd: number, lvl: DashaChange['lvl']): DashaChange => ({ jd, lvl, period: mds[0]!, path: [] })
    expect(clusterMarks([fake(0, 'PD'), fake(3, 'AD')], (x) => x)).toHaveLength(1)
    expect(clusterMarks([fake(0, 'PD'), fake(3, 'AD')], (x) => x)[0]!.top.lvl).toBe('AD')
    expect(clusterMarks([fake(0, 'PD'), fake(20, 'AD')], (x) => x)).toHaveLength(2)
  })

  it('placeChangeLabels gives MD and AD labels priority, keeps 6 px between labels and stays inside the strip', () => {
    const measure = (t: string, px: number): number => t.length * px * 0.6
    const keyText = (k: DashaKey): string => String(k)
    const fake = (jd: number, lvl: DashaChange['lvl'], key: DashaKey): DashaChange => ({ jd, lvl, period: { ...mds[0]!, key }, path: [] })
    // Su at 2 (the next change), Mo at 80 (AD), Ma at 92 (a later PD: no label), Ra at 300 (MD, clamped to the right edge).
    const cls = clusterMarks([fake(2, 'PD', 'Su'), fake(80, 'AD', 'Mo'), fake(92, 'PD', 'Ma'), fake(300, 'MD', 'Ra')], (x) => x)
    const { labels, dropped } = placeChangeLabels(cls, 310, keyText, measure)
    expect(dropped).toEqual([])
    expect(labels.map((l) => l.key)).toEqual(['Ra', 'Mo', 'Su']) // MD, AD, then the next change; later PDs get none
    expect(labels[0]!.x).toBe(310 - measure('Ra MD', 10))
    expect(labels[2]!.x).toBe(0)
    // A crowded AD next to the MD label is reported, never silently lost.
    const crowded = placeChangeLabels(clusterMarks([fake(100, 'MD', 'Ra'), fake(120, 'AD', 'Ju')], (x) => x), 310, keyText, measure)
    expect(crowded.dropped).toEqual(['Ju AD'])
    for (const l of labels) {
      expect(l.x).toBeGreaterThanOrEqual(0)
      expect(l.x + measure(`${l.key} ${l.lvl}`, 10)).toBeLessThanOrEqual(310 + 1e-9)
    }
    const boxes = labels.map((l) => [l.x, l.x + measure(`${l.key} ${l.lvl}`, 10)] as const).sort((a, b) => a[0] - b[0])
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]![0] - boxes[i - 1]![1]).toBeGreaterThanOrEqual(6)
  })

  // Updated (INT-R cohesion, SCOPE I4 "data text ≥ 10 px, no exceptions"): the ribbon labelled at 9 px with an 8.5 px
  // fallback (DESIGN §4.7 rule 8, the prototype's size); it labels at 10 px, and an MD whose key does not fit takes a mark.
  it('layoutRibbon spans the MDs over the strip, outlines the current MD and labels at 10 px, never smaller', () => {
    const keyText = (k: DashaKey): string => String(k)
    const jdBirth = chart.dashas.vimshottari.jdBirthUt
    const fits = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, () => 1)!
    expect(RIBBON_FS).toBe(10)
    expect(fits.fs).toBe(10) // one size at both tiers: never larger, however wide the strip, and never smaller
    expect(fits.marks).toEqual([])
    expect(fits.segs).toHaveLength(mds.length)
    expect(fits.segs[0]!.a).toBeCloseTo(0, 9)
    expect(fits.segs[fits.segs.length - 1]!.b).toBeCloseTo(1100, 9)
    expect(fits.segs.filter((s) => s.cur)).toHaveLength(1)
    expect(fits.cur).not.toBeNull()
    expect(fits.unlabeled).toEqual([])
    expect(fits.pre).not.toBeNull() // the first MD began before birth: hatched up to the birth line
    expect(fits.segs[0]!.tx).toBeCloseTo(fits.pre![1] + 2, 9) // its key starts at the birth line
    expect(fits.segs.every((s) => s.past === s.p.endJdUt <= NOW)).toBe(true)
    // Every key is measured at 10 px: no smaller size is ever tried.
    const sizes = new Set<number>()
    layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (_t, px) => (sizes.add(px), 1))
    expect([...sizes]).toEqual([10])
    // A key without room does not pull every label down; its MD still has a mark: the dot, as for every lone MD
    // (Updated, q3 U4-0: a lone MD's mark was `+1`, "one more" beside nothing; its tooltip names it).
    const k1 = String(mds[1]!.key)
    const stub = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === k1 ? 1e4 : 1))!
    expect(stub.fs).toBe(10)
    expect(stub.segs.map((s) => s.labelled)).toEqual(mds.map((_, i) => i !== 1))
    expect(stub.marks.map((m) => `${m.text} ${m.members.map((p) => String(p.key)).join(' ')}`)).toEqual([`${RIBBON_DOT} ${k1}`])
    expect(stub.unlabeled).toEqual([])
    // Zoomed in: MDs too narrow for their key are merged, run by adjacent run, into a `+n` mark at the run's start whose
    // members its tooltip lists (a lone one into a dot); never a neighbour's key, so no MD is a blank segment.
    const narrow = new Set([3, 4, 7].map((i) => String(mds[i]!.key)))
    const zoomed = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (narrow.has(t) ? 1e4 : 1))!
    expect(zoomed.segs.flatMap((s, i) => (s.labelled ? [] : [i]))).toEqual([3, 4, 7])
    expect(zoomed.marks.map((m) => m.text)).toEqual(['+2', RIBBON_DOT])
    expect(zoomed.marks[0]!.members).toEqual([mds[3], mds[4]])
    expect(zoomed.marks[1]!.members).toEqual([mds[7]])
    expect(zoomed.marks[0]!.tx).toBe(zoomed.segs[3]!.tx)
    expect(zoomed.marks[1]!.tx).toBe(zoomed.segs[7]!.tx)
    expect(zoomed.unlabeled).toEqual([])
    // A key short of the 1.5 px room still drawn when it ends inside its segment (0.5 px short of its end).
    const seg7 = zoomed.segs[7]!
    const inside = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === String(mds[7]!.key) ? seg7.b - seg7.tx - 0.6 : 1))!
    expect(inside.segs[7]!.labelled).toBe(true)
    const past = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === String(mds[7]!.key) ? seg7.b - seg7.tx - 0.4 : 1))!
    expect(past.segs[7]!.labelled).toBe(false)
    // A run too narrow for its `+n` mark is a dot (RIBBON_DOT); it never takes in a labelled neighbour.
    const tight = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (narrow.has(t) || t.startsWith('+') ? 1e4 : 1))!
    expect(RIBBON_DOT).toBe('•')
    expect(tight.marks.map((m) => `${m.text} ${m.members.length}`)).toEqual(['• 2', '• 1'])
    expect(tight.segs.filter((s) => s.labelled)).toHaveLength(mds.length - 3)
    expect(tight.unlabeled).toEqual([])
    // Only a run too narrow even for the dot is left to its tooltips.
    const sliver = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (narrow.has(t) || t.startsWith('+') || t === RIBBON_DOT ? 1e4 : 1))!
    expect(sliver.marks).toEqual([])
    expect(sliver.unlabeled).toEqual([3, 4, 7].map((i) => String(mds[i]!.key)))
    const none = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (_t, px) => px * 1000)!
    expect(none.fs).toBe(10)
    expect(none.marks).toEqual([])
    expect(none.unlabeled).toEqual(mds.map((p) => String(p.key)))
    expect(layoutRibbon([], 0, NOW, 300, keyText, () => 0)).toBeNull()
  })

  it('layoutRibbon names the birth MD over the pre-birth hatch when the years after birth have no room for its key', () => {
    const keyText = (k: DashaKey): string => String(k)
    const jdBirth = chart.dashas.vimshottari.jdBirthUt
    const s0 = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, () => 1)!.segs[0]!
    const k0 = String(mds[0]!.key)
    // wider than the room after the birth line, narrower than the room from the MD's own start
    const w0 = s0.b - s0.tx - 0.5 + 0.25
    expect(s0.b - (s0.a + 2) - 0.5).toBeGreaterThan(w0)
    const over = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === k0 ? w0 : 1))!
    expect(over.segs[0]!.labelled).toBe(true)
    expect(over.segs[0]!.tx).toBeCloseTo(s0.a + 2, 9)
    expect(over.segs[0]!.chip).toEqual(labelChipBox(s0.a + 2, TB.mid + 3.5, w0, RIBBON_FS)) // a knock-out on the hatch
    expect(over.marks).toEqual([])
    // with no room even from its own start, it is a dot where the dot fits (after the birth line first); the cycle's
    // last MD, the same graha, is a dot too under this measure
    const dotted = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === k0 ? 1e4 : 1))!
    expect(dotted.marks[0]!.members).toEqual([mds[0]])
    expect(dotted.marks[0]!.text).toBe(RIBBON_DOT)
    expect(dotted.marks[0]!.tx).toBeCloseTo(s0.tx, 9)
    // an MD born after its own start is the only one that may: any other keeps to its segment
    expect(over.segs.slice(1).every((s) => Math.abs(s.tx - (s.a + 2)) < 1e-9)).toBe(true)
  })

  it('layoutRibbon pins now only within the MDs: after the last one ends (or before the first) there is no pin and no now year', () => {
    const keyText = (k: DashaKey): string => String(k)
    const v = chart.dashas.vimshottari
    const last = mds[mds.length - 1]!
    const after = layoutRibbon(mds, v.jdBirthUt, last.endJdUt + 365, 1100, keyText, () => 1)!
    expect(after.nowX).toBeNull()
    expect(after.pin).toBeNull()
    expect(after.cur).toBeNull()
    expect(after.segs.every((s) => s.past && !s.cur && s.chip === null)).toBe(true)
    const before = layoutRibbon(mds, v.jdBirthUt, mds[0]!.startJdUt - 1, 1100, keyText, () => 1)!
    expect(before.nowX).toBeNull()
    expect(before.pin).toBeNull()
    const within = layoutRibbon(mds, v.jdBirthUt, NOW, 1100, keyText, () => 1)!
    expect(within.nowX).not.toBeNull()
    expect(within.pin).not.toBeNull()
    // The year row without a pin: birth and end, never a now year standing at the ribbon's end (the 1863 chart wrote
    // `2026` at its 1987 end, q3 U4-0).
    const w = (t: string, px: number): number => t.length * px * 0.6
    const ended = placeYearLabels(20.5, null, 370, { birth: 1863, now: 2026, end: 1987 }, w)
    expect(ended.map((y) => `${y.text}${y.now ? '*' : ''}`)).toEqual(['1863', '1987'])
    expect(ended[1]!.anchor).toBe('end')
  })

  it('layoutRibbon with the app\'s own widths: every MD of the sample and Chennai 1980 has its key at 1440, 150 % keeps Ve and Mo', () => {
    // Measured in the built app (measure.ts: SVG text, var(--font-ui) 600, tabular figures) at 9 and 8.5 px, and the
    // ribbon's width there: 358 px at 1440 × 900 and at 1280 × 800, 228 px at 150 % and 100 px at 200 % of 1280 × 800.
    // Updated (INT-R cohesion, SCOPE I4): the ribbon labels at 10 px; its widths are the 9 px ones × 10 / 9 (the build-
    // time advance tables scale linearly: the 8.5 px column is the 9 px one × 8.5 / 9 to the third decimal).
    const w: Record<string, readonly [number, number]> = {
      Ke: [11.305, 10.672],
      Ve: [11.359, 10.727],
      Su: [11.367, 10.734],
      Mo: [13.781, 13.016],
      Ma: [13.469, 12.727],
      Ra: [11, 10.391],
      Ju: [10.734, 10.133],
      Sa: [11.023, 10.414],
      Me: [13.625, 12.867],
      '+n': [11.648, 11],
      '•': [4.531, 4.279],
    }
    const appMeasure = (t: string, px: number): number => {
      const pair = w[t.startsWith('+') ? '+n' : t]
      if (!pair || px !== RIBBON_FS) throw new Error(`no measured width for ${t} at ${px}`)
      return (pair[0] * px) / 9
    }
    const keyText = (k: DashaKey): string => String(k)
    const chennai = computeChart(
      {
        name: 'E2E Chennai 1980',
        dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
        place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 0, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
      },
      settings,
    ).dashas.vimshottari
    const sample = chart.dashas.vimshottari
    const lay = (v: typeof sample, W: number): ReturnType<typeof layoutRibbon> & object => layoutRibbon(v.periods, v.jdBirthUt, NOW, W, keyText, appMeasure)!
    const keys = (L: ReturnType<typeof lay>): string[] => L.segs.filter((s) => s.labelled).map((s) => String(s.p.key))
    // Every MD is drawn with its own key, inside a `+n` mark, or named by its tooltip alone: exactly one of them.
    const once = (L: ReturnType<typeof lay>): void => {
      const marked = L.marks.flatMap((m) => m.members)
      for (const s of L.segs) expect([s.labelled, marked.includes(s.p), L.unlabeled.includes(String(s.p.key)) && !s.labelled && !marked.includes(s.p)].filter(Boolean)).toHaveLength(1)
      for (const m of L.marks) expect(m.members.every((p) => !L.segs.find((s) => s.p === p)!.labelled)).toBe(true)
      // Drawn texts end inside their segment or run, so 2.5 px separate any two.
      const texts = [...L.segs.filter((s) => s.labelled).map((s) => [s.tx, s.tx + appMeasure(keyText(s.p.key), L.fs)] as const), ...L.marks.map((m) => [m.tx, m.tx + m.w] as const)].sort((a, b) => a[0] - b[0])
      for (let i = 1; i < texts.length; i++) expect(texts[i]![0] - texts[i - 1]![1]).toBeGreaterThanOrEqual(2.5 - 1e-9)
    }
    // The sample (born 2000-01-01, eight months before Rāhu ends): Rāhu's stub has no room after the birth line, so its
    // key stands over the pre-birth hatch, from the MD's own start; every MD after it has its own.
    // Updated (INT-R, q3 U4-0): the birth MD was left to its tooltip (or a `+1`); it is named over the hatch now.
    const s1440 = lay(sample, 358)
    expect(String(sample.periods[0]!.key)).toBe('Ra')
    expect(String(sample.periods[1]!.key)).toBe('Ju')
    expect(s1440.fs).toBe(RIBBON_FS)
    expect(keys(s1440)).toEqual(['Ra', 'Ju', 'Sa', 'Me', 'Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra'])
    expect(s1440.segs[0]!.tx).toBeCloseTo(s1440.segs[0]!.a + 2, 9)
    expect(s1440.segs[0]!.chip).not.toBeNull()
    expect(s1440.marks).toEqual([])
    expect(s1440.unlabeled).toEqual([])
    once(s1440)
    // Chennai 1980 (born in the last weeks of a Maṅgala MD): Maṅgala's key over the hatch, then Rāhu and the rest.
    const c1440 = lay(chennai, 358)
    expect(chennai.periods.slice(0, 2).map((p) => String(p.key))).toEqual(['Ma', 'Ra'])
    expect(c1440.fs).toBe(RIBBON_FS)
    expect(keys(c1440)).toEqual(['Ma', 'Ra', 'Ju', 'Sa', 'Me', 'Ke', 'Ve', 'Su', 'Mo', 'Ma'])
    expect(c1440.marks).toEqual([])
    expect(c1440.unlabeled).toEqual([])
    once(c1440)
    // 150 %: Chennai's 20-year Śukra and 10-year Candra MDs keep their keys; the 6- and 7-year ones between them have no
    // room for their keys, so each is a dot rather than a blank segment, and none takes a neighbour's key into a mark.
    // The sample's Rāhu keeps its key over the hatch; Chennai's Maṅgala (7 years in all) is a dot there.
    // Updated (INT-R cohesion, SCOPE I4): at 10 px the sample's Candra no longer fits its segment and joins Sūrya and
    // Maṅgala in a `+3` (Chennai, the E2E chart, keeps both keys).
    const z150c = lay(chennai, 228)
    expect(keys(z150c)).toEqual(['Ra', 'Ju', 'Sa', 'Me', 'Ve', 'Mo'])
    expect(z150c.marks.map((m) => `${m.text} ${m.members.map((p) => String(p.key)).join(' ')}`)).toEqual(['• Ma', '• Ke', '• Su', '• Ma'])
    expect(z150c.marks[0]!.tx).toBeCloseTo(z150c.segs[0]!.a + 2, 9)
    expect(z150c.unlabeled).toEqual([])
    once(z150c)
    const z150s = lay(sample, 228)
    expect(keys(z150s)).toEqual(['Ra', 'Ju', 'Sa', 'Me', 'Ve', 'Ra'])
    expect(z150s.marks.map((m) => `${m.text} ${m.members.map((p) => String(p.key)).join(' ')}`)).toEqual(['• Ke', '+3 Su Mo Ma'])
    expect(z150s.unlabeled).toEqual([])
    once(z150s)
    // 200 %: runs of MDs without room are `+n` marks (a lone one would be a dot); Śani and Śukra keep their keys.
    // Updated (INT-R cohesion, SCOPE I4): at 10 px Chennai's birth Maṅgala joins Rāhu and Guru in a `+3`, so no MD is
    // left to its tooltip alone.
    const z200 = lay(chennai, 100)
    expect(z200.fs).toBe(RIBBON_FS)
    expect(keys(z200)).toEqual(['Sa', 'Ve'])
    expect(z200.marks.map((m) => `${m.text} ${m.members.map((p) => String(p.key)).join(' ')}`)).toEqual(['+3 Ma Ra Ju', '+2 Me Ke', '+3 Su Mo Ma'])
    expect(z200.unlabeled).toEqual([])
    once(z200)
    // The sample at 200 %: no MD of its 100 px ribbon has room for a 10 px key (Śani's 13.8 px segment leaves 11.3 px
    // after its 2 px inset, Śukra's 12.0; their keys are 12.3 and 12.6 px), so all ten are one `+10` mark whose tooltip
    // names them, after the birth line.
    // Updated (INT-R cohesion, SCOPE I4: data text ≥ 10 px, no exceptions): at 9 px Rāhu, Śani, Śukra and the last Rāhu
    // kept their keys; the floor is kept and the keys give way to the mark's tooltip instead.
    // Updated (INT-R q1): all ten were one `+10`, so the running Śani, the one segment outlined in the accent, was an
    // empty box (the e2e saved chart, Chennai 1980 under Raman, has the same MDs at 200 %). The running MD keeps its key,
    // centred on its 13.8 px segment on a knock-out chip, and only the MDs either side merge: `+2 · Sa · +7`.
    const s200 = lay(sample, 100)
    expect(keys(s200)).toEqual(['Sa'])
    const sa = s200.segs[2]!
    expect(sa.cur).toBe(true)
    expect(sa.b - sa.a).toBeLessThan(appMeasure('Sa', RIBBON_FS) + 2.5) // its key does not end inside it by the usual rule
    expect(sa.tx + appMeasure('Sa', RIBBON_FS) / 2).toBeCloseTo((sa.a + sa.b) / 2, 9) // centred on the segment
    expect(sa.chip).toEqual(labelChipBox(sa.tx, TB.mid + 3.5, appMeasure('Sa', RIBBON_FS), RIBBON_FS))
    expect(s200.marks.map((m) => `${m.text} ${m.members.map((p) => String(p.key)).join(' ')}`)).toEqual(['+2 Ra Ju', '+7 Me Ke Ve Su Mo Ma Ra'])
    // `+2` has no room between the birth line and Śani's key, so it starts at Rāhu's own start, over the hatch
    expect(s200.marks[0]!.tx).toBeCloseTo(s200.segs[0]!.a + 2, 9)
    expect(s200.marks[0]!.chip).toEqual(labelChipBox(s200.segs[0]!.a + 2, TB.mid + 3.5, s200.marks[0]!.w, RIBBON_FS))
    expect(s200.marks[0]!.tx + s200.marks[0]!.w).toBeLessThanOrEqual(sa.tx - 2.5)
    expect(s200.marks[1]!.tx).toBeCloseTo(s200.segs[3]!.a + 2, 9)
    expect(s200.unlabeled).toEqual([])
    once(s200)
    // The saved chart of the e2e as the QA round saw it at 200 % (its ribbon 98 px there): the same.
    const s98 = lay(sample, 98)
    expect(keys(s98)).toEqual(['Sa'])
    expect(s98.marks.map((m) => m.text)).toEqual(['+2', '+7'])
    once(s98)
    // Every running MD of the sample from its birth to the end of its MDs keeps its key at 200 %, whichever it is.
    for (const p of sample.periods) {
      const at = (Math.max(p.startJdUt, sample.jdBirthUt) + p.endJdUt) / 2
      const L = layoutRibbon(sample.periods, sample.jdBirthUt, at, 100, keyText, appMeasure)!
      const cur = L.segs.find((s) => s.cur)!
      expect(cur.p).toBe(p)
      expect(cur.labelled).toBe(true)
      once(L)
    }
  })

  // INT-R q1: the running MD's key, centred where it does not end inside its segment, never comes within 2.5 px of
  // another text: a neighbour's key it would crowd gives way (to a mark), and the marks beside it keep clear of it.
  it('layoutRibbon keeps the running MD’s key: a crowded neighbour gives way, the marks beside it keep 2.5 px clear', () => {
    const keyText = (k: DashaKey): string => String(k)
    const jdBirth = chart.dashas.vimshottari.jdBirthUt
    const base = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, () => 1)!
    const ci = base.segs.findIndex((s) => s.cur)
    expect(ci).toBeGreaterThan(0)
    expect(ci).toBeLessThan(mds.length - 1)
    const [prev, cur, next] = [base.segs[ci - 1]!, base.segs[ci]!, base.segs[ci + 1]!]
    const k = (s: typeof cur): string => keyText(s.p.key)
    // The running key 6 px wider than its segment; the previous key just fits its own segment (it ends 0.5 px short).
    const wide: Record<string, number> = { [k(cur)]: cur.b - cur.a + 6, [k(prev)]: prev.b - prev.tx - 0.5 }
    const measure = (t: string): number => wide[t] ?? 1
    const L = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, measure)!
    const c = L.segs[ci]!
    expect(c.labelled).toBe(true)
    expect(c.tx).toBeCloseTo(cur.a - 3, 9)
    expect(c.chip).toEqual(labelChipBox(c.tx, TB.mid + 3.5, wide[k(cur)]!, RIBBON_FS))
    // the previous key would end 2.5 px before the running key starts: it gives way to a dot, which ends 2.5 px clear
    expect(L.segs[ci - 1]!.labelled).toBe(false)
    expect(L.segs[ci + 1]!.labelled).toBe(false)
    const [before, after] = [L.marks.find((m) => m.members.includes(prev.p))!, L.marks.find((m) => m.members.includes(next.p))!]
    expect(before.text).toBe(RIBBON_DOT)
    expect(before.tx + before.w).toBeLessThanOrEqual(c.tx - 2.5 + 1e-9)
    expect(after.tx).toBeCloseTo(c.tx + wide[k(cur)]! + 2.5, 9) // past the key, not at its own start + 2
    expect(after.chip).toBeNull() // no pin crosses it, and it is not over the hatch
    // the other MDs keep their keys
    expect(L.segs.filter((s, i) => Math.abs(i - ci) > 1).every((s) => s.labelled)).toBe(true)
    // A ribbon too narrow for the running key even when centred leaves it to its tooltip, as any MD.
    const none = layoutRibbon(mds, jdBirth, NOW, 1100, keyText, (t) => (t === k(cur) ? 1200 : 1))!
    expect(none.segs[ci]!.labelled).toBe(false)
  })

  // QA cohesion (SCOPE I4): the strips' captions are 10 px; at 200 % of 1280 (ribbon 100 px, 24-month strip 67 px) the
  // full captions ran past their strips, so a narrow strip shows a shorter one, never a cut or smaller one.
  it('fitCaption: the longest caption that fits the strip at 10 px, else the shortest', () => {
    expect(CAPTION_FONT).toEqual([10, 400])
    const seen: number[] = []
    const w = (t: string, px: number): number => (seen.push(px), t.length * px * 0.55)
    const ribbon = ['Life · Viṃśottarī mahādaśā', 'Viṃśottarī mahādaśā', 'Mahādaśā']
    const events = ['Next 24 months · changes', 'Next 24 months', '24 months']
    expect(fitCaption(ribbon, 358, w)).toBe('Life · Viṃśottarī mahādaśā')
    expect(fitCaption(ribbon, 110, w)).toBe('Viṃśottarī mahādaśā')
    expect(fitCaption(events, 358, w)).toBe('Next 24 months · changes')
    expect(fitCaption(events, 67, w)).toBe('24 months')
    expect(fitCaption(events, 20, w)).toBe('24 months')
    expect(new Set(seen)).toEqual(new Set([10]))
  })

  // Port-C review 2 (U1 Time bar, give-way): beside the view instant at 200 % of 1280 both strips had shrunk to their
  // 24 px of padding and pushed the → button past the window's edge; at 150 % the ribbon, at 123 px, lost Śukra's and
  // Candra's keys. The rooms below are the bar's measured ones in that run (strip widths plus 4 × 12 px of padding and
  // the 1 px rule): 1100 CSS px 271 + 181 + 49, 150 % 123 + 82 + 49, 200 % about 15; the caption widths are round
  // figures for the 10 px face (the whole ribbon caption between 123 and 228 px, the shortest of each about 48).
  it('stripsFit: beside the view instant the 24-month strip gives way first, then the ribbon, before a fixed part moves', () => {
    expect([STRIP_INSET, STRIP_RULE]).toEqual([12, 1])
    const caps = { whole: 130, ribbonLeast: 48, changesLeast: 46 }
    const fit = (room: number, grow = 1.5): string => stripsFit({ room, grow, ...caps })
    expect(fit(501)).toBe('both') // 1100 CSS px: 271 and 180 px, the whole caption
    expect(fit(254)).toBe('ribbon') // 150 %: 123 px beside the 24-month strip; alone 230 px, its room without the instant
    expect(fit(15)).toBe('none') // 200 %: no room for even `Mahādaśā`
    // The boundaries, on whole pixels (a strip draws on its floored width): the ribbon beside the 24-month strip at exactly
    // its whole caption, and alone at exactly its shortest.
    expect(stripsFit({ room: 299, grow: 1.5, whole: 150, ribbonLeast: 48, changesLeast: 46 })).toBe('both') // 150 and 100 px
    expect(stripsFit({ room: 298, grow: 1.5, whole: 150, ribbonLeast: 48, changesLeast: 46 })).toBe('ribbon') // 149.4 px
    expect(fit(24 + 48)).toBe('ribbon')
    expect(fit(24 + 48 - 0.5)).toBe('none')
    // The 24-month strip also gives way where it could not write its own shortest caption, the ribbon's whole one fitting.
    expect(stripsFit({ room: 149, grow: 4, whole: 60, ribbonLeast: 48, changesLeast: 46 })).toBe('ribbon')
    expect(stripsFit({ room: 49 + 46 * 5, grow: 4, whole: 60, ribbonLeast: 48, changesLeast: 46 })).toBe('both')
  })

  it('placeYearLabels keeps the now year, drops a birth or end year that would touch it, and centres years on their ticks', () => {
    const w = (t: string, px: number): number => t.length * px * 0.6 // 4 digits: 24 px at 10 (every year label, SCOPE I4)
    const years = { birth: 1980, now: 2026, end: 2100 }
    const spread = placeYearLabels(20.5, 160, 370, years, w)
    expect(spread.map((y) => `${y.text}@${y.x}${y.anchor === 'end' ? '>' : ''}${y.now ? '*' : ''}`)).toEqual(['2026@160*', '1980@20.5', '2100@370>'])
    // Born in 2021, now 2026: the ticks sit 6 px apart and the birth year would overprint the now year ("202026").
    const young = placeYearLabels(2.5, 8, 370, { birth: 2021, now: 2026, end: 2141 }, w)
    expect(young.map((y) => y.text)).toEqual(['2026', '2141'])
    expect(young[0]!.x).toBe(8) // centred on its tick, 4 px into the strip's 12 px side padding (the prototype's overhang)
    // Near the end of a long life the end year goes instead.
    const old = placeYearLabels(1.5, 362, 370, { birth: 1905, now: 2026, end: 2025 }, w)
    expect(old.map((y) => y.text)).toEqual(['2026', '1905'])
    expect(old[0]!.x).toBe(362)
    expect(old[1]!.x).toBe(1.5) // the birth year on its tick, overhanging the strip's left edge by 10.5 px
    // A year that would leave the strip's box (padding included) altogether is moved in to its edge.
    const edge = placeYearLabels(-30, 160, 370, years, w)
    expect(edge.find((y) => y.text === '1980')!.x).toBeCloseTo(24 / 2 - STRIP_INSET, 9)
    // Every placed label lies inside [−12, W + 12] and keeps 6 px from its neighbours.
    for (const set of [spread, young, old, edge]) {
      const boxes = set
        .map((y) => {
          const lw = w(y.text, 10)
          return y.anchor === 'end' ? [y.x - lw, y.x] : [y.x - lw / 2, y.x + lw / 2]
        })
        .sort((a, b) => a[0]! - b[0]!)
      for (const b of boxes) expect(b[0]! >= -STRIP_INSET - 1e-9 && b[1]! <= 370 + STRIP_INSET + 1e-9).toBe(true)
      for (let i = 1; i < boxes.length; i++) expect(boxes[i]![0]! - boxes[i - 1]![1]!).toBeGreaterThanOrEqual(6)
    }
  })

  it('draws the now pin to the §4.7 spec and knocks out a label it crosses', () => {
    const pin = nowPin(100, TB.top, TB.top + TB.h)
    expect(pin.x1 - pin.x0).toBe(PIN.stem)
    expect(pin.d.startsWith(`M${100 - PIN.head / 2} ${TB.top - PIN.over}`)).toBe(true)
    expect(pinChipBox(pin, 95, TB.mid + 3.5, 12, 10)).not.toBeNull()
    expect(pinChipBox(pin, 140, TB.mid + 3.5, 12, 10)).toBeNull()
    expect(diamond(10, 28, 5)).toBe('M10 23L15 28L10 33L5 28Z')
  })
})

// Added (INT-R w2a, blocker): with an unknown birth time the bar showed the working moment's MD › AD › PD as the
// native's, though the engine lists `dashas.vimshottari` as indeterminate and chooses no tree (unknown-time UT-6, UT-7).
describe('time bar for an unknown birth time (timeline.ts barDashaState)', () => {
  const input: ChartInput = {
    name: 'Delhi 2000 unknown time',
    dateTime: { year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 },
    place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }

  it('a known time states the daśā; an unknown one names the engine’s Viṃśottarī seed candidates instead', () => {
    const known = computeChart(input, mergeCalcSettings({}))
    expect(barDashaState(known)).toEqual({ kind: 'known' })
    const u = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
    expect(u.indeterminate).toContain('dashas.vimshottari')
    const n = u.unknownTime!.dashaCandidates.filter((c) => c.system === 'vimshottari').length
    expect(n).toBeGreaterThan(0)
    expect(barDashaState(u)).toEqual({ kind: 'unknownTime', candidates: n, lagnaSeed: false })
  })

  it('a Viṃśottarī seeded from the Lagna has no candidate, and says why', () => {
    const u = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({ dasha: { vimshottari: { seed: 'lagna' } } }))
    expect(barDashaState(u)).toEqual({ kind: 'unknownTime', candidates: 0, lagnaSeed: true })
    // Cohesion #23: `Lagna` capitalised in the chain's line and its title (they wrote `seeded from the lagna`).
    expect(LAGNA_SEED_LINE).toBe('Viṃśottarī seeded from the Lagna')
    expect(LAGNA_SEED_TITLE).toBe('The Viṃśottarī is seeded from the Lagna, which depends on the birth time; the birth time is unknown')
  })

  it('TimeBar reads it before any lookup, and states no lord, date or change while it is unknown', () => {
    const src = readFileSync(resolve('src/renderer/src/shell/TimeBar.tsx'), 'utf8')
    expect(src).toMatch(/const dasha = barDashaState\(chart\)/)
    // the chain, the change list the arrows step through, the PD loads and the 24-month strip's state are all gated on it
    expect(src).toMatch(/unknown \? \[\] : chainAt\(/)
    expect(src).toMatch(/!unknown && first && last \? changesBetween\(/)
    expect(src).toMatch(/if \(unknown\) return\n\s+const next = nextAd\(tree\.periods, end24, childrenOf\)\n\s+for \(const ad of \[\.\.\.windowAds\(/)
    expect(src).toMatch(/\(unknown \? null : changesState\(tree\.periods, now, end24, childrenOf, failed\)\)/)
    // both strips say it in words instead of drawing the working moment's tree
    expect(src).toMatch(/if \(unknown\) return <Sentence caption=\{RIBBON_CAPTION\} options=\{UNKNOWN_RIBBON\}/)
    expect(src).toMatch(/const RIBBON_CAPTION = \[`Life · \$\{SYSTEM\} mahādaśā`/)
    expect(src).toMatch(/if \(unknown\) return <Sentence caption=\{caption\} options=\{UNKNOWN_CHANGES\}/)
  })
})

describe('time bar month ticks (fitTicks)', () => {
  // Digits at ~5.5 px each (a format-only stand-in for the 10 px face): "2027-06" is ~38 px wide.
  const measure = (t: string): number => t.length * 5.5
  it('keeps every tick that fits and drops one that would overprint or leave the strip', () => {
    const ticks = [
      { x: 60, text: '2027-06' },
      { x: 120, text: '2027-12' },
      { x: 180, text: '2028-06' },
    ]
    expect(fitTicks(ticks, 240, measure)).toEqual(ticks)
    // A zoomed-in window: the strip is 100 px and the ticks 25 px apart.
    const tight = [
      { x: 25, text: '2027-06' },
      { x: 50, text: '2027-12' },
      { x: 75, text: '2028-06' },
    ]
    const kept = fitTicks(tight, 100, measure)
    expect(kept.map((t) => t.text)).toEqual(['2027-06', '2028-06'])
    for (let i = 1; i < kept.length; i++) expect(kept[i]!.x - kept[i - 1]!.x).toBeGreaterThanOrEqual(38.5 + 6)
    // A label that would cross the strip's edge is dropped, not clamped over its neighbour.
    expect(fitTicks([{ x: 10, text: '2027-06' }], 100, measure)).toEqual([])
  })
})

describe('workspace (workspace.tsx): overlays survive closes and async opens; focus follows a recomputed chart', () => {
  const input: ChartInput = {
    name: 'Delhi 2000',
    dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
    place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  const lahiri = mergeCalcSettings({})
  const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
  let a: ChartResult
  let b: ChartResult
  const opened = (chart: ChartResult, savedId: string | null = null, calc = lahiri): { chart: ChartResult; savedId: string | null; calc: typeof lahiri; saved: null } => ({ chart, savedId, calc, saved: null })
  const NOW = 2461222.5

  beforeAll(() => {
    a = computeChart(input, lahiri)
    b = computeChart(input, raman)
  })

  const twoTabs = (): WorkspaceState => {
    let s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x') })
    s = workspaceReducer(s, { t: 'open', chart: opened(a, 'y') })
    return s
  }

  it('closing a tab keeps a new-chart intake open; closing the tab an edit intake belongs to closes it', () => {
    let s = twoTabs()
    const t1 = s.tabs[0]!
    const t2 = s.tabs[1]!
    s = workspaceReducer(s, { t: 'overlay', overlay: { kind: 'intake', edit: false } })
    const closed = workspaceReducer(s, { t: 'close', id: t2.id })
    expect(closed.overlay).toEqual({ kind: 'intake', edit: false })
    expect(closed.active).toBe(t1.id)
    const fresh = twoTabs()
    s = workspaceReducer(workspaceReducer(fresh, { t: 'activate', id: fresh.tabs[0]!.id }), { t: 'overlay', overlay: { kind: 'intake', edit: true } })
    expect(workspaceReducer(s, { t: 'close', id: s.active }).overlay).toBeNull()
    // Closing another tab leaves the edit intake alone.
    const other = s.tabs.find((t) => t.id !== s.active)!
    expect(workspaceReducer(s, { t: 'close', id: other.id }).overlay).toEqual({ kind: 'intake', edit: true })
  })

  it('an async open that started before the intake opened lands underneath it (the form is never wiped)', () => {
    const since = INITIAL_WORKSPACE.overlayEpoch
    const typing = workspaceReducer(INITIAL_WORKSPACE, { t: 'overlay', overlay: { kind: 'intake', edit: false } })
    expect(typing.overlayEpoch).toBe(since + 1)
    const late = workspaceReducer(typing, { t: 'open', chart: opened(a, 'boot'), since })
    expect(late.overlay).toEqual({ kind: 'intake', edit: false })
    expect(late.tabs).toHaveLength(1)
    // An open started while the overlay was already showing (the palette, the library) replaces it as before.
    const now = workspaceReducer(typing, { t: 'open', chart: opened(a, 'lib'), since: typing.overlayEpoch })
    expect(now.overlay).toBeNull()
    // Under an edit intake the active tab (the one being edited) stays active.
    let e = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x') })
    const editing = e.active
    const epoch = e.overlayEpoch
    e = workspaceReducer(e, { t: 'overlay', overlay: { kind: 'intake', edit: true } })
    e = workspaceReducer(e, { t: 'open', chart: opened(a, 'y'), since: epoch })
    expect(e.active).toBe(editing)
    expect(e.overlay).toEqual({ kind: 'intake', edit: true })
  })

  it('the boot chart lands behind a view the user chose while it computed (U3 §1; S15’s request), and shows where none was chosen', () => {
    const since = INITIAL_WORKSPACE.overlayEpoch
    const boot = (s: WorkspaceState): WorkspaceState => workspaceReducer(s, { t: 'open', chart: opened(a, 'boot'), since, behind: true })
    // nothing chosen: it shows
    const shown = boot(INITIAL_WORKSPACE)
    expect([shown.active, shown.tabs.length]).toEqual([shown.tabs[0]!.id, 1])
    // Home pressed on Home: Home stays, the tab joins the strip
    const home = boot(workspaceReducer(INITIAL_WORKSPACE, { t: 'activate', id: 'home' }))
    expect([home.active, home.tabs.length, home.overlay]).toEqual(['home', 1, null])
    // a library chart opened meanwhile stays shown
    const lib = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(b, 'lib') })
    const libThen = boot(lib)
    expect([libThen.active, libThen.tabs.map((t) => t.savedId)]).toEqual([lib.active, ['lib', 'boot']])
    // an Expand's opening tab stays shown, the boot chart's tab after it in the strip
    const id = nextTabId()
    const exp = workspaceReducer(workspaceReducer(INITIAL_WORKSPACE, { t: 'overlay', overlay: { kind: 'intake', edit: false } }), { t: 'opening', tab: { id, input, preview: null } })
    const behindExp = boot(exp)
    expect([behindExp.active, tabOrder(behindExp)]).toEqual([id, [id, behindExp.tabs[0]!.id]])
    // an intake still open: the tab lands underneath it, as before
    const typing = boot(workspaceReducer(INITIAL_WORKSPACE, { t: 'overlay', overlay: { kind: 'intake', edit: false } }))
    expect(typing.overlay).toEqual({ kind: 'intake', edit: false })
    expect(typing.active).toBe(typing.tabs[0]!.id)
    // another async open (a library chart's, no `behind`) still shows over a view chosen meanwhile
    const later = workspaceReducer(home, { t: 'open', chart: opened(b, 'lib2'), since })
    expect(later.active).toBe(later.tabs.at(-1)!.id)
  })

  it('an opening tab (SCOPE C106, C129) shows at once, closes the sheet, and takes its chart under its own id', () => {
    // Expand's press: the sheet over a chart tab, the new chart's tab opened before its chart exists
    let s = workspaceReducer(twoTabs(), { t: 'overlay', overlay: { kind: 'intake', edit: false } })
    const before = s.tabs.map((t) => t.id)
    const id = nextTabId()
    expect(before).not.toContain(id)
    s = workspaceReducer(s, { t: 'opening', tab: { id, input, preview: null } })
    expect(s.active).toBe(id)
    expect(s.overlay).toBeNull()
    expect(s.tabs.map((t) => t.id)).toEqual(before)
    expect(tabOrder(s)).toEqual([...before, id])
    // the next new tab never takes the opening tab's id
    const third = workspaceReducer(s, { t: 'open', chart: opened(a, 'z') })
    expect(third.tabs.at(-1)!.id).not.toBe(id)
    // the user opens Settings meanwhile: the landing leaves the overlay and the showing tab alone
    const settings = workspaceReducer(s, { t: 'overlay', overlay: { kind: 'settings' } })
    const landedUnder = workspaceReducer(settings, { t: 'open', chart: opened(a, 'new'), into: id })
    expect(landedUnder.overlay).toEqual({ kind: 'settings' })
    expect(landedUnder.active).toBe(id)
    // it lands: the same id, now a chart tab on its Overview at the strip's end, and the showing one
    const landed = workspaceReducer(s, { t: 'open', chart: opened(a, 'new'), into: id })
    expect(landed.openings).toEqual([])
    const t = landed.tabs.at(-1)!
    expect([t.id, t.section, t.visited, t.savedId, t.chart]).toEqual([id, 'overview', ['overview'], 'new', a])
    expect(landed.active).toBe(id)
    expect(landed.recent).toBe(id)
    expect(tabOrder(landed)).toEqual([...before, id])
    // closed while its chart was computed: the neighbour shows, and the late landing opens nothing
    const closed = workspaceReducer(s, { t: 'close', id })
    expect(closed.openings).toEqual([])
    expect(closed.active).toBe(before.at(-1))
    expect(workspaceReducer(closed, { t: 'open', chart: opened(a, 'new'), into: id })).toBe(closed)
    // an opening tab alone: closing it shows Home
    const alone = workspaceReducer(INITIAL_WORKSPACE, { t: 'opening', tab: { id: nextTabId(), input, preview: null } })
    expect(workspaceReducer(alone, { t: 'close', id: alone.active }).active).toBe('home')
  })

  it('an opening tab keeps its place in the strip (U3 §1): a tab opened meanwhile goes after it, and it lands where it stands', () => {
    const s0 = twoTabs()
    const before = [...tabOrder(s0)]
    const first = nextTabId()
    let s = workspaceReducer(s0, { t: 'opening', tab: { id: first, input, preview: null } })
    // a library chart opened while it computes is drawn after it
    s = workspaceReducer(s, { t: 'open', chart: opened(b, 'lib') })
    const lib = s.active
    expect(tabOrder(s)).toEqual([...before, first, lib])
    // a second Expand that lands first never passes the first
    const second = nextTabId()
    s = workspaceReducer(s, { t: 'opening', tab: { id: second, input, preview: null } })
    s = workspaceReducer(s, { t: 'open', chart: opened(a, 'second'), into: second })
    expect(tabOrder(s)).toEqual([...before, first, lib, second])
    expect(s.tabs.map((t) => t.id)).toEqual([...before, lib, second])
    // the first lands in its own place, the chart tabs in the strip's order (⌘1 … ⌘9 and the palette count by it)
    s = workspaceReducer(s, { t: 'open', chart: opened(a, 'first'), into: first })
    expect(tabOrder(s)).toEqual([...before, first, lib, second])
    expect(s.tabs.map((t) => t.id)).toEqual([...before, first, lib, second])
    // a close leaves the others in place, and its neighbour in the strip shows
    const closed = workspaceReducer(workspaceReducer(s, { t: 'activate', id: lib }), { t: 'close', id: lib })
    expect([tabOrder(closed), closed.active]).toEqual([[...before, first, second], second])
  })

  it('Expand’s landing (shell/opening.ts; U3 §1): held, then the tab takes its chart; closed meanwhile it opens nothing; a failure closes it and says why', async () => {
    const { RequestCache } = await import('../../src/renderer/src/instruments/kit/cache')
    const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
    /** An Expand over two chart tabs, its chart's request held (the e2e's `hold('the chart')`). */
    const start = (run: () => Promise<SavedChart>) => {
      const cache = new RequestCache()
      cache.hold(CHART_REQUEST)
      const h = { s: twoTabs(), acts: [] as string[], last: [] as (string | null)[], attached: [] as (string | null)[], failed: [] as unknown[], then: [] as string[] }
      const strip = [...tabOrder(h.s)]
      const done = openPending(
        { input, preview: null, run, then: (id) => h.then.push(id) },
        {
          cache,
          calc: lahiri,
          dispatch: (x) => {
            h.acts.push(x.t)
            h.s = workspaceReducer(h.s, x)
          },
          writeLast: (id) => h.last.push(id),
          attach: (c) => h.attached.push(c.id),
          fail: (e) => h.failed.push(e),
        },
      )
      return { cache, h, strip, id: h.s.active, done }
    }
    // it lands: shown at once on the Sandhi state's step, held, then the chart under the tab's own id
    const ok = start(() => Promise.resolve({ chart: a, id: 'new' }))
    expect([tabOrder(ok.h.s), ok.h.then]).toEqual([[...ok.strip, ok.id], [ok.id]])
    await tick()
    expect(ok.h.s.openings.map((o) => o.id)).toEqual([ok.id])
    ok.cache.hold(null)
    await ok.done
    expect(ok.h.acts).toEqual(['opening', 'libraryStale', 'open'])
    expect(ok.h.s.tabs.at(-1)).toMatchObject({ id: ok.id, savedId: 'new', chart: a, section: 'overview' })
    expect([ok.h.s.openings, ok.h.last, ok.h.attached, ok.h.failed]).toEqual([[], ['new'], ['new'], []])
    // closed while held (AppShell `closeTab`): the chart is in the library, and no tab opens for it, and the chart the
    // next launch opens stays as it was
    const shut = start(() => Promise.resolve({ chart: a, id: 'kept' }))
    forgetOpening(shut.id)
    shut.h.s = workspaceReducer(shut.h.s, { t: 'close', id: shut.id })
    shut.cache.hold(null)
    await shut.done
    expect(shut.h.acts).toEqual(['opening', 'libraryStale'])
    expect([tabOrder(shut.h.s), shut.h.s.openings, shut.h.last, shut.h.attached, shut.h.failed]).toEqual([shut.strip, [], [], [], []])
    // a failure: held as an answer is, then the tab closes and the sheet's words are said
    const err = new Error('The chart was not saved: the disk is full. Its birth data is kept: New chart opens it again.')
    const bad = start(() => Promise.reject(err))
    await tick()
    expect(bad.h.s.openings.map((o) => o.id)).toEqual([bad.id])
    bad.cache.hold(null)
    await bad.done
    expect(bad.h.acts).toEqual(['opening', 'close'])
    expect([tabOrder(bad.h.s), bad.h.s.active, bad.h.failed, bad.h.last, bad.h.attached]).toEqual([bad.strip, bad.strip.at(-1), [err], [], []])
  })

  it('a recompute re-resolves the period focus by path in the new tree and refreshes a bhāva selection’s lagna', () => {
    let s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x') })
    const id = s.active
    const [, ad] = chainAt(a.dashas.vimshottari.periods, NOW, (p) => p.children) as [DashaPeriod, DashaPeriod]
    s = workspaceReducer(s, { t: 'period', id, period: ad })
    const r = workspaceReducer(s, { t: 'replace', id, chart: opened(b, 'x', raman) })
    const p = r.tabs[0]!.period!
    expect(p.path).toEqual(ad.path)
    expect(p.level).toBe(2)
    // It is the new tree's period (Raman moves the Moon, so every boundary moves), not the old object.
    const md = b.dashas.vimshottari.periods.find((m) => m.key === ad.path[0] && m.children?.includes(p))
    expect(md).toBeDefined()
    expect(p.startJdUt).not.toBe(ad.startJdUt)
    // A bhāva selection in D9 takes the new chart's D9 lagna sign.
    let h = workspaceReducer(s, { t: 'selection', id, selection: { kind: 'house', h: 4, chartId: 'ov-D9', lagnaSign: vargaLagnaSign(a, 'D9')! } })
    h = workspaceReducer(h, { t: 'replace', id, chart: opened(b, 'x', raman) })
    const sel = h.tabs[0]!.selection
    expect(sel?.kind === 'house' && sel.lagnaSign).toBe(vargaLagnaSign(b, 'D9'))
    // A chart for another birth instant clears the period.
    const other = computeChart({ ...input, dateTime: { ...input.dateTime, year: 2001 } }, lahiri)
    expect(workspaceReducer(s, { t: 'replace', id, chart: opened(other, 'x') }).tabs[0]!.period).toBeNull()
  })

  it('resolvePeriod walks the path level by level and gives null for a path the new tree does not have', () => {
    const mds = b.dashas.vimshottari.periods
    const [md, ad] = chainAt(a.dashas.vimshottari.periods, NOW, (p) => p.children) as [DashaPeriod, DashaPeriod]
    expect(resolvePeriod(mds, md, (p) => p.children)?.key).toBe(md.key)
    expect(resolvePeriod(mds, ad, (p) => p.children)?.path).toEqual(ad.path)
    expect(resolvePeriod(mds, { ...ad, path: [ad.path[0]!, 'XX' as DashaKey] }, (p) => p.children)).toBeNull()
    // A PD whose AD the new tree has not expanded: null (AppShell expands it through the engine first).
    expect(resolvePeriod(mds, { ...ad, path: [...ad.path, ad.path[1]!], level: 3 }, (p) => p.children)).toBeNull()
  })

  it('a late recompute or save writes the chart, never the section, sub-views or focus captured when it started', () => {
    let s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x') })
    const id = s.active
    const captured = s.tabs[0]!
    // The user moves on while the recompute runs; model/openChart returns the tab it was given, with its chart replaced.
    s = workspaceReducer(s, { t: 'section', id, section: 'dashas' })
    s = workspaceReducer(s, { t: 'sub', id, section: 'dashas', sub: 'yogini' })
    const r = workspaceReducer(s, { t: 'replace', id, chart: { ...captured, chart: b, calc: raman } })
    const t = r.tabs[0]!
    expect(t.chart).toBe(b)
    expect(t.calc).toBe(raman)
    expect(t.section).toBe('dashas')
    expect(t.sub).toEqual({ dashas: 'yogini' })
    expect(t.visited).toEqual(['overview', 'dashas'])
  })

  // S16's request (SCOPE C59): the kit's open of a saved chart for a cold view switch opens Strength on Gati
  it('a new tab opens on the section and sub-view it is given; a tab already open on the chart keeps its own', () => {
    const s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x'), section: 'strength', sub: 'gati' })
    const t = s.tabs[0]!
    expect([s.active, t.section, t.sub, t.visited]).toEqual([t.id, 'strength', { strength: 'gati' }, ['strength']])
    // no sub: the section's default (none stored)
    expect(workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'y'), section: 'strength' }).tabs[0]!.sub).toEqual({})
    // the same file again: its tab is activated as it stands, its section and sub-views untouched
    const again = workspaceReducer(s, { t: 'open', chart: opened(a, 'x'), section: 'dashas', sub: 'yogini' })
    expect(again.tabs).toHaveLength(1)
    expect([again.tabs[0]!.section, again.tabs[0]!.sub]).toEqual(['strength', { strength: 'gati' }])
  })

  it('a chart the intake just saved takes its file’s context only while its tab still shows that very chart', () => {
    const s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a, 'x') })
    const id = s.active
    const ctx = { settings: lahiri, resolved: { jdUt: a.time.jdUt, offsetMinutes: a.time.offsetMinutes } } as unknown as OpenedChart['saved']
    const attached = workspaceReducer(s, { t: 'attachSaved', was: a, chart: { chart: a, savedId: 'x', calc: lahiri, saved: ctx } })
    expect(attached.tabs[0]!.saved).toBe(ctx)
    expect(attached.tabs[0]!.id).toBe(id)
    // Recomputed meanwhile (another chart object), or another file: left as it is.
    const moved = workspaceReducer(s, { t: 'replace', id, chart: opened(b, 'x', raman) })
    expect(workspaceReducer(moved, { t: 'attachSaved', was: a, chart: { chart: a, savedId: 'x', calc: lahiri, saved: ctx } })).toEqual(moved)
    expect(workspaceReducer(s, { t: 'attachSaved', was: a, chart: { chart: a, savedId: 'y', calc: lahiri, saved: ctx } }).tabs[0]!.saved).toBeNull()
  })

  /**
   * INT-R w2a item 5: ⌘S with Daśā hidden dropped the PD the time bar had focused. The saved tab is the chart spread
   * (`openedAfterSave`), so `carryFocus` looked the PD up by path in the eager tree, which stops at the AD, and found
   * nothing. The PD below is expanded by the engine, as the time bar expands it.
   */
  const pdOf = (chart: ChartResult): DashaPeriod => {
    const [, ad] = chainAt(chart.dashas.vimshottari.periods, NOW, (p) => p.children) as [DashaPeriod, DashaPeriod]
    const kids = expandDasha({ parent: ad, depth: 1, jdBirthUt: chart.dashas.vimshottari.jdBirthUt, settings: chart.settings })
    return kids.find((p) => p.startJdUt <= NOW && NOW < p.endJdUt)!
  }

  it('⌘S and a file attached after an intake save keep a PD below the eager levels (the same daśā tree)', () => {
    const pd = pdOf(a)
    expect(pd.level).toBe(3)
    expect(pd.level).toBeGreaterThan(a.dashas.vimshottari.levelsComputed)
    let s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: opened(a) })
    const id = s.active
    s = workspaceReducer(s, { t: 'period', id, period: pd })
    // ⌘S: `saveToLibrary` gives the tab `openedAfterSave(file, chart)`, a spread of the chart with the file's input.
    const saved = { ...a, input: { ...a.input } }
    const r = workspaceReducer(s, { t: 'replace', id, chart: opened(saved, 'f1') })
    expect(r.tabs[0]!.period).toBe(pd)
    expect(r.tabs[0]!.savedId).toBe('f1')
    // The intake's save: the file read back is attached to the very chart the tab shows.
    const at = workspaceReducer(s, { t: 'attachSaved', was: a, chart: opened(saved, 'f1') })
    expect(at.tabs[0]!.period).toBe(pd)
    // A new tree (another ayanāṃśa) still looks the path up; the eager tree alone cannot find a PD (`carriedPeriod`).
    expect(workspaceReducer(s, { t: 'replace', id, chart: opened(b, null, raman) }).tabs[0]!.period).toBeNull()
  })

  it('carriedPeriod: the reducer’s carry when it suffices, else the PD expanded in the new tree (every replace)', async () => {
    const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
    type Carried = (api: JyotishApi, t: { chart: ChartResult; period: DashaPeriod | null }, next: ChartResult) => Promise<DashaPeriod | null | undefined>
    const { carriedPeriod } = (await import(/* @vite-ignore */ WORKSPACE)) as { carriedPeriod: Carried }
    let calls = 0
    const api = {
      expandDasha: (req: Parameters<JyotishApi['expandDasha']>[0]) => {
        calls += 1
        return Promise.resolve({ ok: true as const, value: expandDasha(req) })
      },
    } as unknown as JyotishApi
    const pd = pdOf(a)
    const [, ad] = chainAt(a.dashas.vimshottari.periods, NOW, (p) => p.children) as [DashaPeriod, DashaPeriod]
    // Nothing to expand: no period, the same chart, the same tree (⌘S), another instant, an eager period.
    expect(await carriedPeriod(api, { chart: a, period: null }, b)).toBeUndefined()
    expect(await carriedPeriod(api, { chart: a, period: pd }, a)).toBeUndefined()
    expect(await carriedPeriod(api, { chart: a, period: pd }, { ...a, input: { ...a.input } })).toBeUndefined()
    const other = computeChart({ ...input, dateTime: { ...input.dateTime, year: 2001 } }, lahiri)
    expect(await carriedPeriod(api, { chart: a, period: pd }, other)).toBeUndefined()
    expect(await carriedPeriod(api, { chart: a, period: ad }, b)).toBeUndefined()
    expect(calls).toBe(0)
    // A PD in a new tree: the same path, the new tree's boundaries.
    const moved = await carriedPeriod(api, { chart: a, period: pd }, b)
    expect(calls).toBeGreaterThan(0)
    expect(moved?.path).toEqual(pd.path)
    expect(moved?.level).toBe(3)
    expect(moved?.startJdUt).not.toBe(pd.startJdUt)
    // An expansion that fails gives null (the focus is dropped, never left pointing at the old tree).
    const broken = { expandDasha: () => Promise.reject(new Error('down')) } as unknown as JyotishApi
    expect(await carriedPeriod(broken, { chart: a, period: pd }, b)).toBeNull()
    // Every replace in the shell goes through it.
    const shell = readFileSync(resolve(__dirname, '../../src/renderer/src/shell/AppShell.tsx'), 'utf8')
    const chip = readFileSync(resolve(__dirname, '../../src/renderer/src/components/SavedChartChip.tsx'), 'utf8')
    for (const src of [shell, chip]) expect(src).not.toMatch(/t: 'replace'/)
    expect(shell.match(/replaceAction\(/g)?.length).toBeGreaterThanOrEqual(3)
    expect(chip.match(/replaceAction\(/g)?.length).toBe(2)
  })
})

describe('changed-defaults notice words (defaultsText.ts) over the shared DEFAULT_CHANGES', () => {
  it('has at least one entry to check', () => {
    expect(DEFAULT_CHANGES.length).toBeGreaterThan(0)
  })

  it.each(DEFAULT_CHANGES.map((c) => [`${c.scope}:${c.key}`, c] as const))('%s reads in words: a label and both values, no raw identifier', (_k, c) => {
    const t = changeSentence(c)
    expect(t.label).not.toMatch(RAW_ID)
    expect(t.label).not.toContain('.')
    expect(t.rest).not.toBe('the default has changed.')
    expect(t.rest).toMatch(/ becomes .+\.$/)
    expect(t.rest).not.toMatch(RAW_ID)
    // An option's label is quoted as Settings shows it; a number is not.
    const [from, to] = t.rest.replace(/\.$/, '').split(' becomes ') as [string, string]
    for (const [v, raw] of [
      [from, c.from],
      [to, c.to],
    ] as const)
      expect(v).toMatch(typeof raw === 'number' || typeof raw === 'boolean' ? /^[^“”]+$/ : /^“[^“”]+”$/)
  })

  it('quotes option labels and names published sources in full, without the project’s own spec sections', () => {
    expect(changeSentence({ scope: 'calc', key: 'panchanga.calendarAyanamsa', from: 'chart', to: 'LAHIRI' })).toEqual({ label: 'Calendar ayanāṃśa', rest: '“Same as the chart” becomes “Lahiri”.' })
    expect(technicalText('astro-core §2.4.1 (USER mode); SE-PRG 11.1', [])).toBe('Swiss Ephemeris Programmer’s Documentation, section 11.1')
    expect(technicalText('astro-core §2.4.1 (USER mode); SE-GEN 2.8.11', [])).toBe('Swiss Ephemeris General Documentation, section 2.8.11')
    expect(technicalText('strength §B3.2; B. V. Raman, Graha and Bhava Balas §53', ['Graha and Bhava Balas §53'])).toBe('B. V. Raman, Graha and Bhava Balas, section 53')
    expect(technicalText('jaimini-misc §9.3', ['BPHS 3.70'])).toBe('Bṛhat Parāśara Horā Śāstra 3.70')
    expect(technicalText('panchanga §2.5', [])).toBe('') // nothing published to name: no Technical details row
  })

  it('reads the user ayanāṃśa to the precision it is published to, truncated', () => {
    expect(dmsPrecise(23.250182778)).toBe('23°15′00.6580″')
    expect(dmsPrecise(23.25022119942527)).toBe('23°15′00.7963″')
    expect(dmsPrecise(-0.5)).toBe('−0°30′00.0000″')
  })

  it('RAW_ID catches camelCase and ALL_CAPS identifiers, not words or abbreviations', () => {
    for (const raw of ['ramanAshtami', 'byNature', 'SE_SIDM_USER', 'LAHIRI', 'TRUE_CITRA']) expect(raw).toMatch(RAW_ID)
    for (const ok of ['Aṣṭamī to Aṣṭamī', 'Lahiri', 'Same as the chart', 'IST', 'UTC']) expect(ok).not.toMatch(RAW_ID)
  })

  it.each(DEFAULT_CHANGES.map((c) => [`${c.scope}:${c.key}`, c] as const))('%s: the rationale reads for people, its citations go to Technical details', (_k, c) => {
    const { text, cites } = proseText(c.rationale, { date: 'iso', numerals: 'latin' })
    const t = changeSentence(c)
    for (const shown of [text, t.label, t.rest]) {
      expect(shown).not.toMatch(/['"]/) // typographic apostrophes and quotes only
      expect(shown).not.toMatch(/§|\bUSER\b|\(BPHS|textbook\)/) // no section signs, mode ids or citation asides
    }
    expect(text).not.toMatch(/\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/)
    const tech = technicalText(c.source, cites)
    expect(tech).not.toMatch(/§|\bUSER\b|\b[a-z]+(?:-[a-z]+)* §|\bSE-(?:PRG|GEN)\b|\bBPHS\b|['"]/) // readable: no spec sections, ids or citation keys
    for (const cite of cites) expect(tech).toContain(cite.replace(/^BPHS /, 'Bṛhat Parāśara Horā Śāstra ').replace(/ §(\S+)/, ', section $1'))
  })

  it('proseText takes citation asides out, names ayanāṃśa ids, formats dates and curls quotes', () => {
    const p = proseText("Gulika stays at the start of Saturn's part (BPHS 3.70). Raman's rule (Graha and Bhava Balas §53) for the USER mode (with nutation) on 21 March 1956.", { date: 'dmy', numerals: 'latin' })
    expect(p.text).toBe('Gulika stays at the start of Saturn’s part. Raman’s rule for the User-defined mode (with nutation) on 21-03-1956.')
    expect(p.cites).toEqual(['BPHS 3.70', 'Graha and Bhava Balas §53'])
    for (const cite of ['PVR textbook', 'Jagannātha Horā convention', 'BPHS 3.70', 'strength §B3.2']) expect(cite).toMatch(CITATION)
    for (const aside of ['with nutation', 'Swiss Ephemeris default', 'the calendar']) expect(aside).not.toMatch(CITATION)
    expect(curly(`'Saved' "Ananya Rao". Saturn's`)).toBe('‘Saved’ “Ananya Rao”. Saturn’s')
  })
})

/**
 * User-visible strings in the U1b-owned renderer sources (the shell, ui.tsx, ErrorBoundary, the format / names / time
 * models, App and state) use typographic quotes: a string or JSX text holding an ASCII ' or " fails, except a CSS
 * selector passed to querySelector / querySelectorAll / closest / matches.
 */
describe('typographic quotes in user-visible strings', () => {
  const SRC = resolve('src/renderer/src')
  const SELECTOR_CALLS = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches'])
  const files = [
    ...readdirSync(resolve(SRC, 'shell')).filter((f) => /\.tsx?$/.test(f)).map((f) => `shell/${f}`),
    'components/ui.tsx',
    'components/ErrorBoundary.tsx',
    'model/format.ts',
    'model/names.ts',
    'model/time.ts',
    'App.tsx',
    'state.tsx',
  ]
  it.each(files)('%s', (f) => {
    const src = readFileSync(resolve(SRC, f), 'utf8')
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const bad: string[] = []
    const isSelector = (n: ts.Node): boolean => {
      const call = n.parent
      if (!call || !ts.isCallExpression(call) || !call.arguments.includes(n as ts.Expression)) return false
      const callee = call.expression
      return ts.isPropertyAccessExpression(callee) && SELECTOR_CALLS.has(callee.name.text)
    }
    const visit = (n: ts.Node): void => {
      const text =
        ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)
          ? n.text
          : null
      if (text !== null && /['"]/.test(text) && !(ts.isStringLiteral(n) && isSelector(n)) && !ts.isImportDeclaration(n.parent)) {
        bad.push(`${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${text.slice(0, 80)}`)
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
    expect(bad).toEqual([])
  })
})

describe('wall-time warnings (warningText.ts)', () => {
  const base = {
    input: { ...({} as ChartResult['input']), dateTime: { year: 2021, month: 11, day: 7, hour: 1, minute: 30, second: 0 } },
  }
  it('an ambiguous time names the wall time, the zone, the offset used and the other reading', () => {
    const time = { ...({} as ChartResult['time']), zone: 'America/New_York', offsetMinutes: -300, candidates: [{ offsetMinutes: -240 }, { offsetMinutes: -300 }] as ChartResult['time']['candidates'], gap: null }
    expect(warningText({ ...base, time }, { code: 'TIME_AMBIGUOUS', message: 'raw' })).toBe('01:30 New York time happened twice on 2021-11-07. UTC−05:00 was used; the other reading is UTC−04:00.')
    // The zone is named as people say it; its IANA id is the run's tooltip.
    expect(warningRuns({ ...base, time }, { code: 'TIME_AMBIGUOUS', message: 'raw' })[1]).toEqual({ text: 'New York time', title: 'America/New_York' })
  })
  it('a nonexistent time names the jump and the offset used', () => {
    const time = {
      ...({} as ChartResult['time']),
      zone: 'America/New_York',
      offsetMinutes: -300,
      candidates: [] as ChartResult['time']['candidates'],
      gap: { offsetBefore: -300, offsetAfter: -240, transitionUtcIso: '2021-03-14T07:00:00Z', wallBefore: '2021-03-14T02:00:00', wallAfter: '2021-03-14T03:00:00' },
    }
    const input = { ...base.input, dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 } }
    expect(warningText({ input, time }, { code: 'TIME_NONEXISTENT', message: 'raw' })).toBe(
      '02:30 New York time did not occur on 2021-03-14. Clocks jumped from 02:00 to 03:00. UTC−05:00 was used; the other reading is UTC−04:00.',
    )
  })
  it('names a zone by its city, or by its generic name when its id has none', () => {
    expect(zoneSpoken('America/Argentina/Buenos_Aires')).toBe('Buenos Aires time')
    expect(zoneSpoken('Asia/Kolkata')).toBe('Kolkata time')
    expect(zoneSpoken('EST5EDT')).toBe('Eastern Time')
    expect(zoneSpoken('NoSuchZone')).toBe('NoSuchZone')
  })
  it('any other warning is the engine’s message', () => {
    const time = { ...({} as ChartResult['time']), zone: 'Asia/Kolkata', offsetMinutes: 330, candidates: [] as ChartResult['time']['candidates'], gap: null }
    expect(warningText({ ...base, time }, { code: 'DASHA_ZERO_LENGTH', message: 'Engine words.' })).toBe('Engine words.')
  })
  // Added (INT-R Wave 2A close): the banner and the ⓘ popover printed the engine's straight apostrophes (`Saturn's part`,
  // `Raman's notes`, `the birthplace's mean time`) where Compare and the Pañcāṅga notes print them typographic. Both now
  // print a note through warningRuns, which curls it once; angles keep their primes (the engine writes ′ and ″).
  it('prints the engine’s message with typographic apostrophes and quotes, its primes untouched', () => {
    const time = { ...({} as ChartResult['time']), zone: 'Asia/Kolkata', offsetMinutes: 330, candidates: [] as ChartResult['time']['candidates'], gap: null }
    const run = (message: string): string => warningText({ ...base, time }, { code: 'UPAGRAHA_CONVENTION', message })
    expect(run("Gulika: rising degree at the start of Saturn's part (Praśna Mārga, Raman's notes).")).toBe('Gulika: rising degree at the start of Saturn’s part (Praśna Mārga, Raman’s notes).')
    expect(run('Zone placeholder offset used: tzdb gives no local time ("-00") for Etc/Unknown')).toBe('Zone placeholder offset used: tzdb gives no local time (“-00”) for Etc/Unknown')
    expect(run('The Moon is 0°12′30″ before the boundary.')).toBe('The Moon is 0°12′30″ before the boundary.')
    expect(warningRuns({ ...base, time }, { code: 'SUNRISE_POLAR', message: "the birthplace's mean time" })).toEqual([{ text: 'the birthplace’s mean time' }])
  })
})

// Added (INT-R w2a): the banner showed one line per warning, so a polar chart had four SUNRISE_POLAR lines, each
// repeating the cause (unknown-time §10.3, §16 U1b/S1 acceptance: one entry per code, listing its notes). And the
// engine's messages kept Latin digits in the Devanagari numerals.
describe('banner entries by warning code and the numbers of a message (warningText.ts)', () => {
  it('Tromsø 2026-12-07 12:00 (known time, defaults): one SUNRISE_POLAR entry with its four notes, in the engine’s order', () => {
    const chart = computeChart(
      { name: 'Tromsø', dateTime: { year: 2026, month: 12, day: 7, hour: 12, minute: 0, second: 0 }, place: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const banner = chart.warnings.filter((w) => w.severity !== 'info')
    expect(banner.filter((w) => w.code === 'SUNRISE_POLAR')).toHaveLength(4)
    const groups = groupWarnings(banner)
    expect(groups.map((g) => g.code)).toEqual(['SUNRISE_POLAR'])
    expect(groups[0]!.notes).toEqual(banner.filter((w) => w.code === 'SUNRISE_POLAR'))
    expect(groups[0]!.notes.map((w) => w.source)).toEqual(['jaimini-misc §8.7', 'jaimini-misc §9.4', 'panchanga §7; astro-core §6.2', 'strength §B3.0'])
    // Updated (INT-R w2a f2): the head is read from the notes (groupHead takes the notes, not their number), and each
    // note drops the cause the head states. Updated (INT-R Wave 2A close, W4): the head is the cause the engine's notes
    // state, read from their messages (the clause after ': ', before a parenthesis or the full stop), not a renderer
    // template over `data.missing`; the expectation is derived from the engine's messages the same way.
    const causes = groups[0]!.notes.map((w) => w.message.slice(w.message.indexOf(': ') + 2).replace(/( \([^)]*\))?\.$/, ''))
    expect(new Set(causes).size).toBe(1)
    expect(groups[0]!.notes.every((w) => w.data?.missing === 'sunrise') && /\bno sunrise\b/.test(causes[0]!)).toBe(true)
    const head = groupHead('SUNRISE_POLAR', groups[0]!.notes, 'latin')
    expect(head).toEqual({ text: causes[0]!.charAt(0).toUpperCase() + causes[0]!.slice(1), count: '4 notes', cause: causes[0] })
    expect(groupHead('SUNRISE_POLAR', groups[0]!.notes, 'devanagari').count).toBe('४ notes')
    expect(groups[0]!.notes.map((w) => groupNote(w.message, head.cause))).toEqual([
      // Updated (Cohesion #23): the engine's jaimini-misc §8.7 message writes `Ghaṭī Lagnas`, title case as display §2.
      'Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed.',
      'Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed.',
      // Updated (engine cohesion pass, 2026-12-09): panchanga §7 now states the cause in the siblings' words, so its note
      // drops it like the others (it was kept whole, "No sunrise/sunset at this place (birth day): … are undefined.").
      // Updated (INT-R Wave 2A close, W4): the §7 list now names the §15.0.2 table's rows ("the kṣaya/vṛddhi tags",
      // "Choghaḍiyā"; panchanga.md:739-743), as the engine (panchanga.ts POLAR_NOT_COMPUTED) and the oracle twin write it.
      'The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are not computed.',
      'Ṣaḍbala and Bhāva bala are not computed (Tribhāga, Vāra and Horā bala need the sunrise).',
    ])
  })

  // Added (INT-R w2a f2, blocker): the head was fixed text, "This Vedic day has no sunrise at this place", which is false
  // for a day that has its sunrise and lacks the next one, and contradicted every note under it.
  it('Tromsø 1990-11-23 22:00 (a night before the polar night): two notes lacking the next sunrise, headed as such', () => {
    const chart = computeChart(
      { name: 'Tromsø', dateTime: { year: 1990, month: 11, day: 23, hour: 22, minute: 0, second: 0 }, place: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const groups = groupWarnings(chart.warnings.filter((w) => w.severity !== 'info'))
    const polar = groups.find((g) => g.code === 'SUNRISE_POLAR')!
    expect(polar.notes.map((w) => [w.source, w.data?.missing])).toEqual([
      ['jaimini-misc §9.4', 'nextSunrise'],
      ['strength §B3.0', 'nextSunrise'],
    ])
    // Updated (INT-R Wave 2A close, W4): the expected head derived from the engine's messages, as above.
    const causes = polar.notes.map((w) => w.message.slice(w.message.indexOf(': ') + 2).replace(/( \([^)]*\))?\.$/, ''))
    expect(new Set(causes).size === 1 && /\bno next sunrise\b/.test(causes[0]!)).toBe(true)
    const head = groupHead('SUNRISE_POLAR', polar.notes, 'latin')
    expect(head).toEqual({ text: causes[0]!.charAt(0).toUpperCase() + causes[0]!.slice(1), count: '2 notes', cause: causes[0] })
    expect(polar.notes.map((w) => groupNote(w.message, head.cause))).toEqual([
      'Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed.',
      'Ṣaḍbala and Bhāva bala are not computed (the night thirds of Tribhāga bala need the next sunrise).',
    ])
  })

  // Added (INT-R Wave 2A close, W4): the browser mock's day record said "… sunrise-based values are undefined." where
  // the engine's day record says what it does not compute; a renderer twin reads the engine's message, word for word.
  it('the mock’s polar day record carries the engine’s SUNRISE_POLAR (Tromsø 2026-12-07, polar night in both)', () => {
    const place = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }
    const settings = mergeCalcSettings({})
    const engine = dayPanchanga('2026-12-07', place, settings).warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    const mock = mockDayPanchanga('2026-12-07', place, 60, settings).warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(engine).toHaveLength(1)
    expect(mock).toEqual(engine)
    expect(mock[0]!.message).not.toMatch(/undefined/)
  })

  // Updated (INT-R Wave 2A close, W4): the head was a renderer template over `data.missing` ("This Vedic day has no
  // ${events} at this place", its own event words) and a fixed neutral sentence for mixed notes ("The Sun does not rise
  // and set as usual here on this Vedic day"). Had the engine reworded its clause, the banner would have shown the old
  // wording as the head and every note would have repeated the new one. The head is now the clause the notes state.
  it('the head is the cause every note states, in the engine’s words; notes stating different causes are counted and kept whole', () => {
    const polar = (message: string, code = 'SUNRISE_POLAR'): Pick<ChartWarning, 'code' | 'message'> => ({ code: code as ChartWarning['code'], message })
    const a = polar('X is not computed: this Vedic day has no next sunrise at this place.')
    const b = polar('Y is not computed: this Vedic day has no sunset or next sunrise at this place.')
    const mixed = groupHead('SUNRISE_POLAR', [a, b], 'latin')
    expect(mixed).toEqual({ text: '2 related notes', count: '', cause: null })
    expect([a, b].map((w) => groupNote(w.message, mixed.cause))).toEqual([a.message, b.message])
    // The same cause: it is the head, and each note drops it; "need it" names the event the cause says is missing.
    const c = polar('Z are not computed: this Vedic day has no sunset or next sunrise at this place (Tribhāga bala needs it).')
    const two = groupHead('SUNRISE_POLAR', [b, c], 'latin')
    expect(two).toEqual({ text: 'This Vedic day has no sunset or next sunrise at this place', count: '2 notes', cause: 'this Vedic day has no sunset or next sunrise at this place' })
    expect([b, c].map((w) => groupNote(w.message, two.cause))).toEqual(['Y is not computed.', 'Z are not computed (Tribhāga bala needs the sunset or next sunrise).'])
    // A reworded cause: the head follows the engine. A "need it" the cause does not resolve keeps its note whole, so no
    // note is left saying "it" about a cause it no longer states.
    const r1 = polar('P are not computed: the Sun stays below the horizon all this day here.')
    const r2 = polar('Q are not computed: the Sun stays below the horizon all this day here (R needs it).')
    const re = groupHead('SUNRISE_POLAR', [r1, r2], 'latin')
    expect(re.text).toBe('The Sun stays below the horizon all this day here')
    expect([r1, r2].map((w) => groupNote(w.message, re.cause))).toEqual(['P are not computed.', r2.message])
    // A clause that only begins with the cause is not it; a note stating no cause leaves the group counted.
    expect(groupNote('P are not computed: the Sun stays below the horizon all this day here and there.', re.cause)).toBe('P are not computed: the Sun stays below the horizon all this day here and there.')
    expect(groupHead('SUNRISE_POLAR', [polar('No sunrise/sunset …'), a], 'latin').cause).toBeNull()
    // Only SUNRISE_POLAR notes are worded with their cause; another code with a shared clause is counted.
    expect(groupHead('OTHER_CODE', [polar('A: same clause.', 'OTHER_CODE'), polar('B: same clause.', 'OTHER_CODE')], 'latin')).toEqual({ text: '2 related notes', count: '', cause: null })
    // The head is engine text: typographic apostrophes, and its numbers in the display's numerals, as a note's are.
    const d = groupHead('SUNRISE_POLAR', [polar("A: the Sun's rise on 2026-12-07 is missing."), polar("B: the Sun's rise on 2026-12-07 is missing.")], 'devanagari')
    expect([d.text, d.count, d.cause]).toEqual(['The Sun’s rise on २०२६-१२-०७ is missing', '२ notes', "the Sun's rise on 2026-12-07 is missing"])
  })

  it('keeps every note and the order of first appearance; a code without a head of its own is never shown', () => {
    const w = (code: string, message: string): Pick<ChartWarning, 'code' | 'message'> => ({ code: code as ChartWarning['code'], message })
    const g = groupWarnings([w('A_CODE', 'a1'), w('B_CODE', 'b1'), w('A_CODE', 'a2'), w('C_CODE', 'c1'), w('B_CODE', 'b2')])
    expect(g.map((x) => [x.code, x.notes.map((n) => n.message)])).toEqual([
      ['A_CODE', ['a1', 'a2']],
      ['B_CODE', ['b1', 'b2']],
      ['C_CODE', ['c1']],
    ])
    expect(groupHead('B_CODE', g[1]!.notes, 'latin')).toEqual({ text: '2 related notes', count: '', cause: null })
    expect(groupHead('B_CODE', g[1]!.notes, 'devanagari').text).toBe('२ related notes')
  })

  it('writes a message’s numbers in Devanagari digits and keeps identifiers as written', () => {
    const d = (t: string): string => messageNumerals(t, 'devanagari')
    expect(messageNumerals('Before 1880 at 05:30', 'latin')).toBe('Before 1880 at 05:30')
    expect(d('01:30 New York time happened twice on 2021-11-07. UTC−05:00 was used')).toBe('०१:३० New York time happened twice on २०२१-११-०७. UTC−०५:०० was used')
    expect(d('difference up to about 1 s; 0.81 s; in 13h 42m')).toBe('difference up to about १ s; ०.८१ s; in १३h ४२m')
    expect(d('D5, D6, D8, D11, D81, D108, D144: rules from secondary sources only')).toBe('D5, D6, D8, D11, D81, D108, D144: rules from secondary sources only')
    expect(d('saved by Jyotish 0.2.0 (tzdata 2025b, Swiss Ephemeris 2.10.04), 3 values')).toBe('saved by Jyotish 0.2.0 (tzdata 2025b, Swiss Ephemeris 2.10.04), ३ values')
  })

  it('keeps a citation in a message in Latin digits as printed, the message’s figures in the display’s numerals (ruling C23)', () => {
    const d = (t: string): string => messageNumerals(t, 'devanagari')
    // the engine's notes as written (jaimini.ts, dasha/ashtottari.ts, ashtakavarga.ts): before, `BPHS ३२.१३-१७`
    expect(d('Cara kāraka scheme sevenMatruPutraSame is an UNVERIFIED interpretation of BPHS 32.13-17.')).toBe('Cara kāraka scheme sevenMatruPutraSame is an UNVERIFIED interpretation of BPHS 32.13-17.')
    expect(d('Upapada by Lagna parity is known only through the BPHS 30 translator note (UNVERIFIED).')).toBe('Upapada by Lagna parity is known only through the BPHS 30 translator note (UNVERIFIED).')
    expect(d('Dīptādi Phaladīpikā ch. 3: the varga test of Śānta and Khala is held by no source (UNVERIFIED).')).toBe('Dīptādi Phaladīpikā ch. 3: the varga test of Śānta and Khala is held by no source (UNVERIFIED).')
    expect(d('Aṣṭottarī pakṣa/day-night applicability: BPHS translations attach verse 46.23 to different daśās.')).toBe('Aṣṭottarī pakṣa/day-night applicability: BPHS translations attach verse 46.23 to different daśās.')
    // a figure beside a citation still takes the setting's digits
    expect(d('Aṣṭakavarga: BPHS literal-text table (known errata; Jupiter total 54, SAV 335) — traceability only')).toBe('Aṣṭakavarga: BPHS literal-text table (known errata; Jupiter total ५४, SAV ३३५) — traceability only')
    expect(d('BPHS 26.2–5, 52–60 and §15.12, p. 106, pp. 99–100; 3 notes')).toBe('BPHS 26.2–5, 52–60 and §15.12, p. 106, pp. 99–100; ३ notes')
    expect(messageNumerals('BPHS 30; 3 notes', 'latin')).toBe('BPHS 30; 3 notes')
  })

  // Port-C review 2 (ruling C23: one shared helper that skips citations): the shell's pattern is the union of the three
  // the app had, its own, the river's (`PD 15.1 against 15.5`, `D10`) and the Vargas view's (`BPHS-S p. 101`, `vargas
  // section 7.3`, `the chapter 6 order`, a no-break space between a tag's words); every other figure takes the setting.
  it('keeps every citation the river and the Vargas view write in Latin digits too (C23, the one helper’s pattern)', () => {
    const d = (t: string): string => messageNumerals(t, 'devanagari')
    const kept = [
      'BPHS 32.13-17',
      'Phaladīpikā ch. 3',
      '§15.12',
      'pp. 99–100',
      'PD 15.1 against 15.5',
      'PD 15.1 against PD 15.5',
      'D10',
      'D108',
      'BPHS 26.2–5, 52–60',
      'BPHS 46.195–199',
      'BPHS 7.26–27',
      'Bṛhat Parāśara Horā Śāstra 7.17–27',
      'BPHS-S p. 101',
      'BPHS ch. 6',
      'BPHS\u00A047',
      'vargas section 7.3',
      'chapter 6',
    ]
    for (const c of kept) expect(d(`${c}; 3 notes`), c).toBe(`${c}; ३ notes`)
    expect(d('disputed (PD 15.1 against PD 15.5) in 2 places')).toBe('disputed (PD 15.1 against PD 15.5) in २ places')
    expect(d('the chapter 6 order of 12 vargas')).toBe('the chapter 6 order of १२ vargas')
    expect(d('Ma AD 2027-03-16 · 6 y, D9 of 16')).toBe('Ma AD २०२७-०३-१६ · ६ y, D9 of १६')
    // a figure after `against` with no citation before it, and a place word that is part of another word, are not citations
    expect(d('15 against 16; epoch 3; at 5 p.m.')).toBe('१५ against १६; epoch ३; at ५ p.m.')
  })

  it('WarningBanner groups by code and writes every message through messageNumerals (banner and ⓘ popover)', () => {
    const src = readFileSync(resolve('src/renderer/src/shell/WarningBanner.tsx'), 'utf8')
    expect(src).toMatch(/const groups = groupWarnings\(list\)/)
    // Updated (INT-R Wave 2A close): one builder, `noteRuns` (warningRuns, so typographic apostrophes, then
    // messageNumerals), prints a note in the banner and in the ⓘ popover; the popover had printed `w.message` raw.
    expect(src).toMatch(/return warningRuns\(chart, w\)\.map\(/)
    expect(src).toMatch(/messageNumerals\(r\.text, numerals\)/)
    expect(src).toMatch(/<NoteText code=\{w\.code\} runs=\{noteRuns\(chart, cause === null \? w : /)
    expect(src).toMatch(/<NoteText code=\{w\.code\} runs=\{noteRuns\(chart, w, display\.format\.numerals\)\} \/>/)
    expect(src).not.toMatch(/w\.message, display/)
    expect(src).not.toMatch(/WORDED/)
  })
})

describe('IAST runs of chrome text (format.ts iastRuns)', () => {
  it('tags words with an IAST mark and the spaces between them, never a neighbouring English word', () => {
    expect(iastRuns('Daśā year 365.25 d')).toEqual([
      { text: 'Daśā', sa: true },
      { text: ' year 365.25 d', sa: false },
    ])
    expect(iastRuns('Whole-sign rāśi · Śrīpati bhāva')).toEqual([
      { text: 'Whole-sign ', sa: false },
      { text: 'rāśi', sa: true },
      { text: ' · ', sa: false },
      { text: 'Śrīpati bhāva', sa: true },
    ])
    expect(iastRuns('Overview')).toEqual([{ text: 'Overview', sa: false }])
  })
})

describe('Devanagari text in the shell is tagged sa-Deva (display §2.2; INT-R w2a item 11)', () => {
  it('no shell file writes lang="hi" (the view bar’s देवनागरी option read as Hindi)', () => {
    const dir = resolve(__dirname, '../../src/renderer/src/shell')
    const bad = readdirSync(dir)
      .filter((f) => f.endsWith('.tsx'))
      .filter((f) => /lang=["']hi["']/.test(readFileSync(resolve(dir, f), 'utf8')))
    expect(bad).toEqual([])
    expect(readFileSync(resolve(dir, 'ViewBar.tsx'), 'utf8')).toMatch(/<span lang="sa-Deva" className="deva-label">/)
  })
})

describe('Home’s Born line under W11’s `±15 min` (shell/bornLine bornKeepsWeekday)', () => {
  // Measured here by model/layout's 0.6·f per character rule (`testMeasure`): 6.6 px a character at 11 px, a `.sep`
  // 18.6 px. In the app the table's column holds the widest line whole (BORN_W; e2e steps/shell.mjs measures the drawn
  // line and the widest one, 157.99 px, in the cell): the rule is the fallback for a narrower cell (zoom, the narrow
  // tiers, an LMT offset).
  const m = (text: string, f: number): number => testMeasure(text, f)
  it('the table’s column is as wide as the widest line DESIGN §896 gives the row (157.99 px measured), with room to spare', () => {
    expect(BORN_W).toBe(160)
  })
  it('keeps the weekday while the whole line fits the cell', () => {
    expect(bornKeepsWeekday('Sun', 'UTC+05:30', null, m)).toBe(true) // 97.8 px
    expect(bornKeepsWeekday('Sun', 'UTC+05:30', '±15\u00a0min', m, 170)).toBe(true) // 162.6 px in a wider cell
  })
  it('drops the weekday, never the offset or the uncertainty, when the line would be cut', () => {
    expect(bornKeepsWeekday('Sun', 'UTC+05:30', '±15\u00a0min', m, 146)).toBe(false) // 162.6 px > 146 (a narrow cell)
    expect(bornKeepsWeekday('Sun', 'UTC+05:30', '±15\u00a0min', m, 162)).toBe(false)
    expect(bornKeepsWeekday('Sun', 'UTC+05:30', '±15\u00a0min', m, 162.1)).toBe(true) // within the half pixel
    expect(bornKeepsWeekday('Wed', 'LMT UTC+05:08:50', '±60\u00a0min', m)).toBe(false) // an LMT offset in the table's column
  })
  it('the row reads the weekday out when it is not drawn', () => {
    const src = readFileSync(resolve(__dirname, '../../src/renderer/src/shell/Library.tsx'), 'utf8')
    expect(src).toMatch(/wd !== null && !wdShown && <span className="visually-hidden">/)
  })
})

// Added (INT-R residue, W14): the palette preview's positions were marked `varies` with one tag over all ten, Jupiter
// and Saturn included, whose text reads the same all day (`Ju Ar 6°01′`, `Sa Sc 20°51′` on 23 Aug 1987), beside a
// chart that leaves them unmarked. Each cell is now decided by its own text at the two ends of the engine's range.
describe('the palette preview marks a position only where its text can change over the birth date (identity.ts positionVaries)', () => {
  const arc = (lo: number, hi: number): NonNullable<ChartResult['unknownTime']>['arcs']['Su'] => ({ startLon: lo, endLon: hi, lo, hi, stations: [] })
  const withArc = (lo: number, hi: number): Pick<ChartResult, 'unknownTime' | 'indeterminate'> =>
    ({ unknownTime: { arcs: { Ju: arc(lo, hi) } } as unknown as ChartResult['unknownTime'], indeterminate: [] }) as Pick<ChartResult, 'unknownTime' | 'indeterminate'>
  it('hand-worked ends: the sign and the truncated degree and minute in it', () => {
    // 6°01′02.4″ and 6°01′54″: both `Ar 6°01′`
    expect(positionVaries(withArc(6 + 1 / 60 + 2.4 / 3600, 6 + 1 / 60 + 54 / 3600), 'Ju')).toBe(false)
    // 6°00′59.9″ is `Ar 6°00′`, 6°01′00.1″ is `Ar 6°01′`: a tenth of a second apart, two texts
    expect(positionVaries(withArc(6 + 59.9 / 3600, 6 + 1 / 60 + 0.1 / 3600), 'Ju')).toBe(true)
    // 229°59′59″ is `Sc 19°59′`, 230°00′01″ is `Sc 20°00′`
    expect(positionVaries(withArc(229 + 59 / 60 + 59 / 3600, 230 + 1 / 3600), 'Ju')).toBe(true)
    // across a sign's cusp at the same written minute is still two signs: `Ar 29°59′` and `Ta 0°00′`
    expect(positionVaries(withArc(29.9999, 30.0001), 'Ju')).toBe(true)
    // a range past 0° Aries (`hi` > 360): `Pi 29°59′` and `Ar 0°00′`
    expect(positionVaries(withArc(359.999, 360.001), 'Ju')).toBe(true)
  })
  it('a known birth time marks nothing; a graha with no range from the engine is marked (nothing says it holds)', () => {
    expect(positionVaries({ unknownTime: undefined, indeterminate: undefined }, 'Ju')).toBe(false)
    expect(positionVaries(withArc(6.02, 6.03), 'Sa')).toBe(true)
  })
  it('23 Aug 1987, Chennai, time unknown (the e2e chart): Jupiter and Saturn read the same all day, the other grahas do not', () => {
    const u = computeChart(
      {
        name: 'E2E Time bar unknown time',
        dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 },
        place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
        timeKnown: false,
      },
      mergeCalcSettings({}),
    )
    const marked = (['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((p) => positionVaries(u, p))
    expect(marked).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ve', 'Ra', 'Ke'])
    // the working moment's text, the one the cell shows, is the text at both ends
    expect(degMin(u.bodies.Ju.degInSign)).toBe('6°01′')
    expect(u.bodies.Ju.sign).toBe(0)
    expect(degMin(u.bodies.Sa.degInSign)).toBe('20°51′')
    expect(u.bodies.Sa.sign).toBe(7)
  })
  it('15 Mar 1980, Chennai, time unknown (the W18 rule check): all nine move over the day, so all ten cells are marked', () => {
    const u = computeChart(
      {
        name: 'E2E Devanagari unknown time',
        dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 },
        place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
        timeKnown: false,
      },
      mergeCalcSettings({}),
    )
    expect((['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((p) => !positionVaries(u, p))).toEqual([])
    // Saturn retrograde across the Kanyā–Siṃha cusp: the two ends are in two signs
    const sa = u.unknownTime!.arcs.Sa
    expect([Math.floor(sa.lo / 30), Math.floor((sa.hi % 360) / 30)]).toEqual([4, 5])
  })
  // Updated (INT-R residue, W14 per shown fact; QA final 1150): the grid marked whole cells, so a graha's key, a sign
  // held all day and the degrees came under one dotted rule (`गु सिं 9°15′`). Each part is now its own mark: the sign
  // by its key (`signVaries`), the degrees by their range (`positionVaries`), the key never; the grid is one varies line
  // (base.css `.vy-line`, W18), so every rule in it lies at one depth.
  it('the grid marks part by part, never a cell or the grid as a whole, and is one varies line', () => {
    const src = readFileSync(resolve('src/renderer/src/shell/CommandPalette.tsx'), 'utf8')
    expect(src).toMatch(/<div className="pgrid vy-line">/)
    expect(src).toMatch(/<Part on=\{signVaries\(c, p\)\} vyTitle=\{SIGN_VARIES_TITLE\}>/)
    expect(src).toMatch(/<Part on=\{positionVaries\(c, p\)\} vyTitle=\{POSITION_VARIES_TITLE\}>/)
    const css = readFileSync(resolve('src/renderer/src/styles/shell.css'), 'utf8')
    expect(css).not.toMatch(/\.pgrid\.vy(?![-\w])/)
    expect(css).not.toMatch(/\.pgrid > span\.vy/)
    expect(css).toMatch(/\.pgrid \.vy \{/)
  })
  it('a sign is marked by the engine’s key for it (identity.ts signVaries), never on a known birth time', () => {
    const u = { unknownTime: {} as ChartResult['unknownTime'], indeterminate: ['lagna', 'bodies.Sa.sign', 'bodies.Mo.nakshatra'] }
    expect(signVaries(u, 'Sa')).toBe(true)
    // Jupiter's position moves over the day, but its sign is not listed: the sign holds
    expect(signVaries(u, 'Ju')).toBe(false)
    expect(signVaries(u, 'Mo')).toBe(false)
    expect(signVaries({ unknownTime: undefined, indeterminate: undefined }, 'Sa')).toBe(false)
  })
})

/**
 * Added (INT-R residue, U6 request; W15): the one empty value is one shared component, ui.tsx `None`: an em dash in
 * text-3 that a screen reader hears as "none" (`SrText`, left out of a selection, so a copy reads the `—` that is seen),
 * with a title only when the caller says why the value is empty. Five views wrote their own copy, differing in wrapper
 * and class (Daśā's had no wrapper and no text-3; the inspector's took `.none`). Their owners now import ui.tsx's (U3
 * Inspector, U4 Dasha and DashaInspector, U6 Jaimini and Strength, S3 Compare), and no module defines its own.
 */
describe('the one empty value (ui.tsx None, W15)', () => {
  type NoneFn = (p: { title?: string }) => ReturnType<typeof import('react').createElement>
  let None: NoneFn
  let render: (el: ReturnType<typeof import('react').createElement>) => string
  let h: typeof import('react').createElement
  beforeAll(async () => {
    None = ((await import(/* @vite-ignore */ '../../src/renderer/src/components/ui' + '.tsx')) as { None: NoneFn }).None
    render = (await import('react-dom/server')).renderToStaticMarkup
    h = (await import('react')).createElement
  }, 60_000)
  it('an em dash in text-3, spoken "none", titled only when a reason is given', () => {
    expect(render(h(None, {}))).toBe('<span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>')
    expect(render(h(None, { title: 'Not in the set.' }))).toBe(
      '<span class="t3" title="Not in the set."><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>',
    )
  })
  it('no renderer module defines its own empty value beside it', () => {
    const SRC = resolve('src/renderer/src')
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(resolve(d, e.name)) : /\.tsx?$/.test(e.name) ? [resolve(d, e.name)] : []))
    const own = walk(SRC)
      .filter((f) => !f.endsWith('components/ui.tsx') && /\bfunction None\s*\(/.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(SRC.length + 1))
      .sort()
    expect(own).toEqual([])
  })
})

/**
 * Added (INT-R residue, QA: with a seed picked the time bar read `Seed के picked · periods in Daśā` while the Daśā view
 * showed Aṣṭottarī with its own `Seed रा`, two seeds on one screen and nothing saying whose each was; W10). The picked
 * line wrote its own words (`Seed`, the key, `picked`) beside the model's (`pickedSeedChain().what`, the line the column
 * is sized by, `data-lines`), so a change of the model's words reached the sizing line and not the line shown. Now the
 * line shown is the model's `what` as written, its IAST runs tagged and the seed's key set apart in the key's own script
 * (TimeBar `SeedWords`), whatever the words are.
 */
describe('the time bar’s picked-seed words are the model’s (TimeBar SeedWords, W10)', () => {
  type El = ReturnType<typeof import('react').createElement>
  type Seed = { what: string; key: string; keyMode: 'en' | 'iast' | 'hi' }
  let SeedWords: (p: { seed: Seed }) => El
  let wrap: (el: El) => string
  beforeAll(async () => {
    SeedWords = ((await import(/* @vite-ignore */ '../../src/renderer/src/shell/TimeBar' + '.tsx')) as { SeedWords: typeof SeedWords }).SeedWords
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { DEFAULT_DISPLAY_SETTINGS } = await import('@shared/settings')
    const render = (await import('react-dom/server')).renderToStaticMarkup
    const h = (await import('react')).createElement
    // the words alone, out of the provider's own markup (its live region)
    wrap = (el) => /<i>(.*?)<\/i>/.exec(render(h(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }, children: h('i', null, el) })))?.[1] ?? ''
  }, 60_000)
  const text = (html: string): string => html.replace(/<[^>]+>/g, '')
  it('writes the model’s words as they are, the system’s IAST name tagged and the key set apart in its own script', async () => {
    const h = (await import('react')).createElement
    const deva = wrap(h(SeedWords, { seed: { what: 'Viṃśottarī seed के', key: 'के', keyMode: 'hi' } }))
    expect(text(deva)).toBe('Viṃśottarī seed के')
    expect(deva).toBe('<span lang="sa-Latn">Viṃśottarī</span> seed <span lang="sa-Deva" class="cu-key deva">के</span>')
    const latin = wrap(h(SeedWords, { seed: { what: 'Viṃśottarī seed Me', key: 'Me', keyMode: 'en' } }))
    expect(latin).toBe('<span lang="sa-Latn">Viṃśottarī</span> seed <span class="cu-key">Me</span>')
    // whatever the model's words, they are the words shown (the key where they place it)
    for (const what of ['Seed Me picked', 'Me seed of Viṃśottarī']) expect(text(wrap(h(SeedWords, { seed: { what, key: 'Me', keyMode: 'en' } })))).toBe(what)
    expect(wrap(h(SeedWords, { seed: { what: 'Seed Me picked', key: 'Me', keyMode: 'en' } }))).toBe('Seed <span class="cu-key">Me</span> picked')
  })
})

/**
 * Port-C wave 4 review 1 (U1 Time bar; R-R "moves nothing", SCOPE C61, C62): the running AD's PDs come one engine call
 * after a new tab's first paint, and their level then widened the chain (`flex: none`), moving the life ribbon and the
 * change strip beside it (S12's Expand runs: `div.tb-ribbon 241,829 448×47 → 352,829 436×47` at 1280 × 900). Until they
 * come the PD level is a pending slot (`PdSlot`) laid out as the level that lands (`Level`), its lord and date the AD's
 * own laid out invisibly, and every level's lord and date boxes are as wide as the widest key and date can be
 * (`widestOf`, `data-widest`), so the level that lands takes exactly the slot's room whatever its lord and date. The
 * pixel check is the shell e2e's (`the time bar moves nothing when the running PD lands`).
 */
describe('the time bar’s pending PD slot is laid out as the PD level that lands (U1 Time bar)', () => {
  type El = ReturnType<typeof import('react').createElement>
  // TimeBar's exports as this test uses them (a .tsx module: the test's tsconfig has no JSX, so its types are restated)
  type Widest = { lord: string; date: string }
  type Bar = {
    widestOf: (keyText: (k: DashaKey) => string, num: (s: string) => string) => Widest
    Level: (p: Record<string, unknown>) => El
    PdSlot: (p: Record<string, unknown>) => El
    PD_COMPUTING: string
    PD_NOT_COMPUTED: string
  }
  let bar: Bar
  let render: (el: El) => string
  const input: ChartInput = {
    name: 'Chennai 1980',
    dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
    place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  let chart: ChartResult
  beforeAll(async () => {
    bar = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/TimeBar' + '.tsx')) as Bar
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { DEFAULT_DISPLAY_SETTINGS } = await import('@shared/settings')
    const toMarkup = (await import('react-dom/server')).renderToStaticMarkup
    const h = (await import('react')).createElement
    // the element alone, out of the provider's own markup (its live region after it)
    render = (el) =>
      /<i>(.*)<\/i><div class="visually-hidden" aria-live="polite"/s.exec(
        toMarkup(
          h(AppProvider, {
            api: {} as JyotishApi,
            mock: true,
            initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
            children: h('i', null, el),
          }),
        ),
      )?.[1] ?? ''
    chart = computeChart(input, mergeCalcSettings({}))
  }, 60_000)

  it('sizes every level’s lord and date by the widest key and date of the script and numerals', async () => {
    const { pointAbbr } = await import('../../src/renderer/src/model/names')
    const { toNumerals } = await import('@shared/format')
    const { DEFAULT_DISPLAY_SETTINGS } = await import('@shared/settings')
    for (const script of ['en', 'hi'] as const) {
      for (const numerals of ['latin', 'devanagari'] as const) {
        const d = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script } }
        const w = bar.widestOf((k) => pointAbbr(k as never, d), (x) => toNumerals(x, numerals))
        expect(w.lord.split('\n')).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'].map((p) => pointAbbr(p as never, d)))
        const dates = w.date.split('\n')
        expect(dates).toHaveLength(10)
        expect(dates[7]).toBe(toNumerals('7777-77-77', numerals))
        if (numerals === 'devanagari') expect(dates.every((x) => !/[0-9]/.test(x))).toBe(true)
      }
    }
  })

  it('draws the pending slot as the landed level: the same boxes, its lord and date laid out unseen, its words said', async () => {
    const h = (await import('react')).createElement
    const { pointAbbr } = await import('../../src/renderer/src/model/names')
    const { toNumerals } = await import('@shared/format')
    const { DEFAULT_DISPLAY_SETTINGS } = await import('@shared/settings')
    const { displayZone } = await import('../../src/renderer/src/model/time')
    const md = chart.dashas.vimshottari.periods[3]!
    const ad = md.children![2]!
    const pds = expandDasha({ parent: ad, depth: 1, jdBirthUt: chart.dashas.vimshottari.jdBirthUt, settings: chart.settings })
    expect(pds.length).toBe(9)
    const zone = displayZone(chart.input, chart.time, DEFAULT_DISPLAY_SETTINGS)
    const keyText = (k: DashaKey): string => pointAbbr(k as never, DEFAULT_DISPLAY_SETTINGS)
    const num = (x: string): string => toNumerals(x, 'latin')
    const widest = bar.widestOf(keyText, num)
    const common = { zone, keyText, keyLang: undefined, num, widest }
    const slot = render(h(bar.PdSlot, { ...common, ad, failed: false }))
    const refused = render(h(bar.PdSlot, { ...common, ad, failed: true }))
    // the skeleton of a level: its elements and classes in order, the slot's `tb-tpl` and the row's aria-hidden aside
    const skeleton = (html: string): string[] =>
      [...html.matchAll(/<(\w+)((?:\s[\w-]+="[^"]*")*)\s*\/?>/g)].map((m) => `${m[1]}.${/class="([^"]*)"/.exec(m[2] ?? '')?.[1]?.replace(/\s*tb-tpl/g, '') ?? ''}${/data-widest="([^"]*)"/.test(m[2] ?? '') ? '[widest]' : ''}`)
    for (const pd of pds) {
      const drawn = render(h(bar.Level, { ...common, lk: 'PD', p: pd, now: pd.startJdUt + 1, yearDays: chart.dashas.vimshottari.yearDays, numerals: 'latin' }))
      expect(skeleton(slot), pd.key as string).toEqual(skeleton(drawn))
      // the same widest strings on both, so the boxes take one width whatever the lord and the date
      expect([...slot.matchAll(/data-widest="([^"]*)"/g)].map((m) => m[1])).toEqual([...drawn.matchAll(/data-widest="([^"]*)"/g)].map((m) => m[1]))
    }
    expect([...slot.matchAll(/data-widest="([^"]*)"/g)].map((m) => m[1])).toEqual([widest.lord, widest.date])
    // pending: the key drawn, the AD's lord and end date laid out unseen, an empty underline, the words said
    expect(slot).toContain('data-pending="PD"')
    expect(slot).toMatch(/<div class="row" aria-hidden="true"><span class="lk">PD<\/span><span class="lord tb-tpl"[^>]*>/)
    expect(slot).toContain(`>${keyText(ad.key)}</span>`)
    expect(slot).toMatch(/<span class="until tb-tpl">until <b class="num"[^>]*>\d{4}-\d\d-\d\d<\/b><\/span>/)
    expect(slot).toContain('<i style="width:0%"></i>')
    expect(slot).toContain(`<span class="visually-hidden">${bar.PD_COMPUTING}</span>`)
    expect(slot).toContain(`title="Viṃśottarī ${bar.PD_COMPUTING}"`)
    expect(refused).toContain(`<span class="visually-hidden">${bar.PD_NOT_COMPUTED}</span>`)
    expect([bar.PD_COMPUTING, bar.PD_NOT_COMPUTED]).toEqual(['PD: computing', 'PD: not computed'])
    // the bar draws it exactly while the running AD's PDs are not in, after the levels it has
    const src = readFileSync(resolve('src/renderer/src/shell/TimeBar.tsx'), 'utf8')
    expect(src).toMatch(/const pdAwaited = chain\.length === 2 && !childrenOf\(chain\[1\]!\) \? chain\[1\]! : null/)
    expect(src).toMatch(/\{pdAwaited && <PdSlot ad=\{pdAwaited\} failed=\{failed\(pdAwaited\)\}/)
    // the stylesheet lays the widest strings out under the shown text, unseen, and hides the slot's template
    const css = readFileSync(resolve('src/renderer/src/styles/shell.css'), 'utf8')
    expect(css).toContain('.lvl .lord[data-widest]::after,\n.lvl .until b[data-widest]::after {\n  content: attr(data-widest);\n  height: 0;\n  overflow: hidden;\n  visibility: hidden;\n  white-space: pre;\n}')
    expect(css).toContain('.lvl .tb-tpl {\n  visibility: hidden;\n}')
  })
})

/**
 * Port-C wave 4 review 2 (U1 Time bar, the strip paints whole; R-R: a partial paint is a wrong paint): the 24-month
 * strip drew and named the MD and AD changes at a new tab's first paint and the PD changes one engine call later, as
 * each AD's PDs came (`expandDasha`): for Chennai 15 Mar 1980 06:45 at 2026-12-14 07:30 UT, one change (`AD Sa › Ra`),
 * then ten. It is now pending until the PDs of every AD of its window have come or been refused (`changesState`), then
 * draws every change at once, naming the ADs whose PDs were refused. The frame-by-frame check is the shell e2e's.
 */
describe('the 24-month strip paints whole: pending until every AD of its window has its PDs (U1 Time bar; timeline changesState)', () => {
  type El = ReturnType<typeof import('react').createElement>
  // TimeBar's exports as this test uses them (a .tsx module: its types restated, as above)
  type Bar = { Changes24: (p: Record<string, unknown>) => El; CHANGES_SERIES: string; CHANGES_COMPUTING: readonly string[] }
  let bar: Bar
  let render: (el: El) => string
  const input: ChartInput = {
    name: 'E2E PD landing',
    dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
    place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  // 2026-12-14 07:30 UT, and the window's end two years on
  const now = 2461388.5 + 7.5 / 24
  const end = now + 730.5
  let chart: ChartResult
  beforeAll(async () => {
    bar = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/TimeBar' + '.tsx')) as Bar
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { DEFAULT_DISPLAY_SETTINGS } = await import('@shared/settings')
    const toMarkup = (await import('react-dom/server')).renderToStaticMarkup
    const h = (await import('react')).createElement
    render = (el) =>
      /<i>(.*)<\/i><div class="visually-hidden" aria-live="polite"/s.exec(
        toMarkup(h(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS }, children: h('i', null, el) })),
      )?.[1] ?? ''
    chart = computeChart(input, mergeCalcSettings({}))
  }, 60_000)
  const expand = (ad: DashaPeriod): DashaPeriod[] => expandDasha({ parent: ad, depth: 1, jdBirthUt: chart.dashas.vimshottari.jdBirthUt, settings: chart.settings })
  const fmt = (cs: readonly DashaChange[]): string => cs.map((c) => `${c.lvl} ${c.path.join('›')}`).join('; ')

  it('is pending while any AD of the window lacks its PDs, then lists every change at once', () => {
    const mds = chart.dashas.vimshottari.periods
    const loaded = new Map<DashaPeriod, DashaPeriod[]>()
    const childrenOf = (p: DashaPeriod): DashaPeriod[] | undefined => p.children ?? loaded.get(p)
    const ads = windowAds(mds, now, end, childrenOf)
    expect(ads.map((a) => a.path.join('›'))).toEqual(['Sa›Ma', 'Sa›Ra'])
    // the defect: what the strip drew and named at the first paint, the MD and AD changes alone
    expect(fmt(changesBetween(mds, now, end, childrenOf))).toBe('AD Sa›Ra')
    expect(changesState(mds, now, end, childrenOf, () => false)).toEqual({ kind: 'pending', awaited: ads })
    // one AD's PDs in: still pending, on the other
    loaded.set(ads[0]!, expand(ads[0]!))
    expect(changesState(mds, now, end, childrenOf, () => false)).toEqual({ kind: 'pending', awaited: [ads[1]] })
    // both in: every change, the PD ones with them
    loaded.set(ads[1]!, expand(ads[1]!))
    const all = changesState(mds, now, end, childrenOf, () => false)
    expect(all.kind).toBe('final')
    if (all.kind !== 'final') return
    expect(all.refused).toEqual([])
    expect(fmt(all.events)).toBe('PD Sa›Ma›Ju; PD Sa›Ma›Sa; PD Sa›Ma›Me; PD Sa›Ma›Ke; PD Sa›Ma›Ve; PD Sa›Ma›Su; PD Sa›Ma›Mo; AD Sa›Ra; PD Sa›Ra›Ju; PD Sa›Ra›Sa')
    expect(all.events).toEqual(changesBetween(mds, now, end, childrenOf))
  })

  it('names the ADs whose PDs the engine refused, and draws the rest whole; a tree without PDs is never pending', () => {
    const mds = chart.dashas.vimshottari.periods
    const loaded = new Map<DashaPeriod, DashaPeriod[]>()
    const childrenOf = (p: DashaPeriod): DashaPeriod[] | undefined => p.children ?? loaded.get(p)
    const [first, second] = windowAds(mds, now, end, childrenOf)
    loaded.set(first!, expand(first!))
    const refused = (p: DashaPeriod): boolean => p === second
    const st = changesState(mds, now, end, childrenOf, refused)
    expect(st.kind).toBe('final')
    if (st.kind !== 'final') return
    expect(st.refused).toEqual([second])
    expect(fmt(st.events)).toBe('PD Sa›Ma›Ju; PD Sa›Ma›Sa; PD Sa›Ma›Me; PD Sa›Ma›Ke; PD Sa›Ma›Ve; PD Sa›Ma›Su; PD Sa›Ma›Mo; AD Sa›Ra')
    // Viṃśottarī to two levels: the engine gives an AD no PDs (an empty list), so the strip is whole at once
    const two = computeChart(input, mergeCalcSettings({ dasha: { vimshottari: { levels: 2 } } }))
    const twoLoaded = new Map<DashaPeriod, DashaPeriod[]>()
    const twoKids = (p: DashaPeriod): DashaPeriod[] | undefined => p.children ?? twoLoaded.get(p)
    for (const ad of windowAds(two.dashas.vimshottari.periods, now, end, twoKids)) twoLoaded.set(ad, expandDasha({ parent: ad, depth: 1, jdBirthUt: two.dashas.vimshottari.jdBirthUt, settings: two.settings }))
    expect([...twoLoaded.values()]).toEqual([[], []])
    const twoSt = changesState(two.dashas.vimshottari.periods, now, end, twoKids, () => false)
    expect(twoSt.kind === 'final' ? fmt(twoSt.events) : twoSt.kind).toBe('AD Sa›Ra')
  })

  it('asks ahead the PDs of the next AD to enter the window, so the clock’s advance finds them in hand', () => {
    const mds = chart.dashas.vimshottari.periods
    const kids = (p: DashaPeriod): DashaPeriod[] | undefined => p.children
    const ads = windowAds(mds, now, end, kids)
    const next = nextAd(mds, end, kids)!
    expect(next.path.join('›')).toBe('Sa›Ju')
    expect(ads).not.toContain(next)
    // it starts where the window's last AD ends, after the window: the next to enter as the window moves on
    expect(next.startJdUt).toBe(ads[ads.length - 1]!.endJdUt)
    expect(next.startJdUt).toBeGreaterThan(end)
    expect(windowAds(mds, now + (next.startJdUt - end), next.startJdUt, kids)).toContain(next)
    // past the last MD there is none
    expect(nextAd(mds, mds[mds.length - 1]!.endJdUt, kids)).toBeNull()
  })

  it('draws as its state: pending (its series named, its name saying it computes), whole, or whole with the refused ADs named', async () => {
    const h = (await import('react')).createElement
    const mds = chart.dashas.vimshottari.periods
    const loaded = new Map<DashaPeriod, DashaPeriod[]>()
    const childrenOf = (p: DashaPeriod): DashaPeriod[] | undefined => p.children ?? loaded.get(p)
    const ads = windowAds(mds, now, end, childrenOf)
    const attrs = (changes: ChangesState | null): { pending: string | null; label: string } => {
      const html = render(h(bar.Changes24, { chart, now, end, selected: null, changes }))
      return { pending: /data-pending="([^"]*)"/.exec(html)?.[1] ?? null, label: (/aria-label="([^"]*)"/.exec(html)?.[1] ?? '').replace(/&#x27;/g, "'") }
    }
    expect([bar.CHANGES_SERIES, [...bar.CHANGES_COMPUTING]]).toEqual(['Daśā changes', ['Daśā changes: computing', 'Changes: computing', 'Computing']])
    expect(attrs(changesState(mds, now, end, childrenOf, () => false))).toEqual({ pending: 'Daśā changes', label: 'Daśā changes in the next 24 months: computing' })
    for (const ad of ads) loaded.set(ad, expand(ad))
    const whole = attrs(changesState(mds, now, end, childrenOf, () => false))
    expect(whole.pending).toBeNull()
    // every change of the window, in the chart's zone (IST), PD ones among them
    const listed = 'Viṃśottarī PD Sa › Ma › Ju · 2027-01-18; Viṃśottarī PD Sa › Ma › Sa · 2027-03-12; Viṃśottarī PD Sa › Ma › Me · 2027-05-16; Viṃśottarī PD Sa › Ma › Ke · 2027-07-12; Viṃśottarī PD Sa › Ma › Ve · 2027-08-05; Viṃśottarī PD Sa › Ma › Su · 2027-10-11; Viṃśottarī PD Sa › Ma › Mo · 2027-10-31; Viṃśottarī AD Sa › Ra · 2027-12-04; Viṃśottarī PD Sa › Ra › Ju · 2028-05-08; Viṃśottarī PD Sa › Ra › Sa · 2028-09-24'
    expect(whole.label).toBe(`Daśā changes in the next 24 months: ${listed}`)
    loaded.delete(ads[1]!)
    const named = attrs(changesState(mds, now, end, childrenOf, (p) => p === ads[1]))
    expect(named.pending).toBeNull()
    expect(named.label).toBe(`Daśā changes in the next 24 months: ${listed.split('; Viṃśottarī PD Sa › Ra')[0]}; PD not computed for AD Sa › Ra`)
    // an unknown birth time states no change, pending or not
    expect(attrs(null)).toEqual({ pending: null, label: 'Daśā changes in the next 24 months: they depend on the birth time, which is unknown' })
  })
})

/**
 * Port-C wave 4 review 1 (S15 items 45 and 68; IK.md §13): Home's Today panel and the Pañcāṅga view's follow mode asked
 * the day holding now straight from the engine (`api.dayPanchanga`), past the kit's cache, so the Orrery could neither
 * share that record nor have the e2e's cold start reach it. `useTodaySource` now sends the Orrery's own day
 * request (`todayRequest` → orrery/data `dayRequest`) through `ENGINE_CACHE` on the view route: one key for an instant
 * both ask, and a surface's `coalesceKey` still on its call.
 */
describe('the day holding now goes through the kit’s cache as the Orrery’s day request (TodayPanel todayRequest)', () => {
  const place = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
  const settings = mergeCalcSettings({})
  // 2026-12-15 04:00 UT (JD 2461389.5 is that date's 00:00 UT): 09:30 IST on the 15th at the place
  const jd = 2461389.5 + 4 / 24
  it('keys, labels and sends the request as the Orrery does, the surface’s coalesceKey on its call', async () => {
    // TodayPanel's export as this test uses it (a .tsx module: its type restated, as for TimeBar above)
    type Panel = { todayRequest: (api: JyotishApi, tabId: string | null, place: Place, settings: CalcSettings, instant: number, coalesceKey?: string) => EngineRequest<unknown> }
    const { todayRequest } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/TodayPanel' + '.tsx')) as Panel
    const { dayRequest, ORRERY_ID, LABEL } = await import('../../src/renderer/src/instruments/orrery/data')
    const { RequestCache } = await import('../../src/renderer/src/instruments/kit/cache')
    const calls: { who: string; req: Record<string, unknown> }[] = []
    // each answer a record of its own, so a shared entry is seen by identity
    const apiOf = (who: string): JyotishApi => ({ dayPanchanga: (req: Record<string, unknown>) => (calls.push({ who, req }), Promise.resolve({ ok: true, value: { from: who } })) }) as unknown as JyotishApi
    const host = todayRequest(apiOf('host'), 'tab-7', place, settings, jd, 'panchanga-jy-tab-7')
    const orrery = dayRequest(apiOf('orrery'), 'tab-7', place, settings, jd)
    expect([host.key, host.tabId, host.label, host.years]).toEqual([orrery.key, 'tab-7', LABEL.day, 0])
    // Home names no tab: the key the Orrery gives a request of no tab
    expect(todayRequest(apiOf('home'), null, place, settings, jd).key).toBe(dayRequest(apiOf('x'), ORRERY_ID, place, settings, jd).key)
    // one entry for an instant both ask: the host's request answers the Orrery's, which sends nothing
    const cache = new RequestCache()
    const a = await cache.request(host)
    const b = await cache.request(orrery)
    expect(b).toBe(a)
    expect(a).toEqual({ from: 'host' })
    expect(calls.map((c) => c.who)).toEqual(['host'])
    expect(calls[0]!.req).toEqual({ date: '2026-12-15', instant: jd, place, settings, coalesceKey: 'panchanga-jy-tab-7' })
    // without a coalesceKey the call carries none
    await new RequestCache().request(todayRequest(apiOf('home'), null, place, settings, jd))
    expect(calls[1]!.who).toBe('home')
    expect('coalesceKey' in calls[1]!.req).toBe(false)
    // the hook asks through the cache alone, never the engine directly
    const src = readFileSync(resolve('src/renderer/src/components/TodayPanel.tsx'), 'utf8')
    expect(src).toMatch(/\(instant\) => ENGINE_CACHE\.request\(todayRequest\(api, tabId, place as Place, calc, instant, coalesceKey\)\)/)
    expect(src).not.toMatch(/await api\.dayPanchanga\(/)
  })

  // Port-C wave 4 review 2 (U5 §3): the spec and todayRequest's comment said the e2e's holds reach the host's day. A hold
  // keeps the shared entry pending, which the Orrery's card reads; the host awaits the request's own answer, which comes.
  it('a hold of `Day record` keeps the shared entry pending, not the answer the host awaits', async () => {
    type Panel = { todayRequest: (api: JyotishApi, tabId: string | null, place: Place, settings: CalcSettings, instant: number) => EngineRequest<unknown> }
    const { todayRequest } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/TodayPanel' + '.tsx')) as Panel
    const { LABEL } = await import('../../src/renderer/src/instruments/orrery/data')
    const { RequestCache } = await import('../../src/renderer/src/instruments/kit/cache')
    const api = { dayPanchanga: () => Promise.resolve({ ok: true, value: { day: 1 } }) } as unknown as JyotishApi
    const req = todayRequest(api, 'tab-7', place, settings, jd)
    const cache = new RequestCache()
    cache.hold(LABEL.day)
    const got = await cache.request(req)
    expect(got).toEqual({ day: 1 })
    expect(cache.entry(req.key)?.status).toBe('pending')
    cache.hold(null)
    expect(cache.entry(req.key)?.status).toBe('done')
  })
})

// Added (INT-R residue f2, the View menu's zoom): base.css snaps the varies mark's dotted tile to `--dpx`, one device
// pixel in CSS px. The shell writes it on the root from devicePixelRatio and writes it again whenever the ratio changes
// (⌘+ and ⌘− step the zoom level by 0.5: 2x × 1.2^0.5 = 2.19089, × 1.2 = 2.4), each time listening on a resolution query
// for the ratio then current, and stops listening when it is stopped.
describe('trackDevicePixel: --dpx follows devicePixelRatio across zoom', () => {
  it('writes 1 / ratio px at once and again on each change of the ratio, re-armed at the new ratio', () => {
    let ratio = 2
    const set: string[] = []
    const queries: { q: string; fns: Set<() => void> }[] = []
    const stop = trackDevicePixel({
      ratio: () => ratio,
      matchMedia: (q) => {
        const e = { q, fns: new Set<() => void>() }
        queries.push(e)
        return {
          addEventListener: (_: string, fn: () => void) => void e.fns.add(fn),
          removeEventListener: (_: string, fn: () => void) => void e.fns.delete(fn),
        }
      },
      root: { style: { setProperty: (k: string, v: string) => void set.push(`${k} ${v}`) } },
    })
    expect(set).toEqual(['--dpx 0.5px'])
    expect(queries.map((e) => e.q)).toEqual(['(resolution: 2dppx)'])
    const live = (): string[] => queries.filter((e) => e.fns.size > 0).map((e) => e.q)
    for (const z of [Math.pow(1.2, 0.5), 1.2]) {
      ratio = 2 * z
      for (const fn of [...queries.at(-1)!.fns]) fn()
    }
    expect(set).toEqual(['--dpx 0.5px', `--dpx ${1 / (2 * Math.pow(1.2, 0.5))}px`, `--dpx ${1 / 2.4}px`])
    expect(queries.map((e) => e.q)).toEqual(['(resolution: 2dppx)', `(resolution: ${2 * Math.pow(1.2, 0.5)}dppx)`, '(resolution: 2.4dppx)'])
    expect(live()).toEqual(['(resolution: 2.4dppx)'])
    stop()
    expect(live()).toEqual([])
  })
})
