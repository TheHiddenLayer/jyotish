/**
 * Chart symbols outside the chart SVG: the "Show as table" toggle with its table glyph, and the chart legend (DESIGN §5
 * Legend), the one drawn legend of the app (issue U2-w2r-7): a key per mark the charts draw, each a drawn sample (the
 * lagna-lord rule at the chart's own offset, the marker run as the size class sets it, the shape-only ↑ / ↓, the focus
 * wash, the hatch, the style's own lagna mark, a transit token and its separator, the truncated degree) and its words,
 * on balanced lines. Every sample is formatted from the chart's own tokens (D24): the legend computes nothing.
 */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { toNumerals } from '@shared/format'
import type { ChartResult, DisplaySettings, PlanetId } from '@shared/types'
import type { Selection } from '../model/interaction'
import { chartTokenSet, degreeText, devaLang, markerText, NO_OPTIONAL_GROUPS, type ChartToken } from '../model/labels'
import { pointAbbr } from '../model/names'
import { DOT_RULE, fallbackInk, hangsBelow, isDevanagariRun, LL_DOTS, markParts, MIN_CHART_FONT, MU_SUP_Y, openLetterSpans, ringDash, sizeClass as classOfEdge, snapStroke, superscriptMarks, VU_Y, wholeDashes } from '../model/chartScene'
import { ruleOffset } from '../model/layout'
import { measureText, useFontsReady } from '../measure'
import { useApp, useSelectionOnly } from '../state'
import { LG_AB, LG_BASE, LG_LORD_BASE, legendDrawn, legendMarkerAt, legendMarkerSample, legendPlan, legendRuleY, type LegendClass, type LegendPlan, type LegendSlot } from './planetFacts'

/** 16 px table glyph (the Icon set's 1.5 px stroke, round caps and joins). */
export function TableGlyph(): React.JSX.Element {
  return (
    <svg className="chart-tt-glyph" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.75 3.25h10.5v9.5H2.75zM2.75 6.5h10.5M2.75 9.75h10.5M6.5 3.25v9.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The "Show as table" toggle (DESIGN §6: hit targets ≥ 24 px): a quiet 24 × 24 icon button, `aria-pressed`, that
 * swaps the chart for a table of the same houses. ChartView draws it in its own heading; a caller that draws the slot
 * header itself (Overview) can place it there and drive ChartView's `table` / `onTable` props. The name stays "Show as
 * table" in both states: `aria-pressed` alone says whether the table shows (a toggle button never renames itself).
 */
export function ChartTableToggle({ pressed, onToggle, className }: { pressed: boolean; onToggle: () => void; className?: string }): React.JSX.Element {
  const label = 'Show as table'
  return (
    <button type="button" className={`chart-tt${className ? ` ${className}` : ''}`} aria-pressed={pressed} aria-label={label} title={label} onClick={onToggle}>
      <TableGlyph />
    </button>
  )
}

/** The paper between two keys of a legend line (DESIGN §5 Legend: 16 px, no separator glyph). */
export const LEGEND_KEY_GAP = 16

/**
 * One key of a drawn legend (DESIGN §5 Legend): a drawn sample of the mark, 14 px high, then its words, 6 px apart.
 * `key` names the mark (`data-key`, for the e2e: the chart legend's lagna, lord, markers, arrows, focus, hatch, mark,
 * transit, tsep, deg); `mark` the style's own lagna mark (`data-mark`: ring, corner-slash, full-diagonal, edge); `text`
 * the key's plain text (the sample's letters, then the words).
 */
export interface LegendKey {
  key: string
  mark?: string
  text: string
  swatch: ReactNode
  words: ReactNode
}

/**
 * The class a legend's samples follow (`LegendClass`) and the charts' numeral size (`sn`: North's Moon ring is drawn
 * round the numeral at r = 0.92 × sn, so its sample is too). Absent `sn`: the 10 px floor.
 */
export type ChartLegendClass = LegendClass & { sn?: number }

/** The size class the legend's samples follow: chartScene's class of the charts' edge `s` at their DPR. */
export function legendClassAt(s: number, dpr: number): ChartLegendClass {
  const z = classOfEdge(s, dpr)
  return { k: z.k, mk: z.mk, superscript: z.superscript, marks: z.marks, arrows: z.arrows, dpr, sn: z.sn }
}

/**
 * The Moon ring's legend sample at the charts' numeral size `sn` (never under the floor): the numeral at `px`, the ring
 * r = 0.92 × px round it as chartScene draws it, centred in a swatch 2r + 1 wide; the numeral's baseline puts its
 * figures' middle (0.727 em cap height) on the swatch's 7 px middle.
 */
export function legendRingSample(sn: number | undefined): { px: number; r: number; cx: number; w: number; base: number } {
  const px = Math.max(MIN_CHART_FONT, sn ?? MIN_CHART_FONT)
  const r = r2(0.92 * px)
  return { px, r, cx: r2(r + 0.5), w: Math.ceil(2 * r + 1), base: r2(7 + (0.727 * px) / 2) }
}

/** A legend sample: an svg `width` wide and 14 high, painting outside its box where a mark reaches past it. */
export function legendSwatch(width: number, inner: ReactNode): React.JSX.Element {
  const w = Math.ceil(width)
  return (
    <svg className="lg-sw" width={w} height="14" viewBox={`0 0 ${w} 14`} aria-hidden="true">
      {inner}
    </svg>
  )
}

/** The legend's degree size (chart.css `.lg-dg`: the 10 px floor, SCOPE I4); the ring's numeral is `legendRingSample`'s. */
const LG_DG = 10
/** The degree's lead after its abbreviation (DESIGN §4.3 token width: `2.5 + tw(deg)`). */
const DEG_LEAD = 2.5

/** What the legend explains: the charts it stands under, as ChartView is given them. */
export interface LegendInput {
  chart: ChartResult
  /** The charts the legend stands under (their varga, reference and chart id: `legendDrawn` reads their tokens and focus). */
  slots: readonly LegendSlot[]
  /** The transit chart overlaid on the D1 (the Transit view): its tokens' R and C count, and its `t` and separator keys show. */
  transit?: ChartResult | null
  /**
   * The charts' size class at their DPR (marker size and placement; C and the arrows only where the class draws them;
   * the Moon ring's numeral size, `sn`).
   */
  z: ChartLegendClass
  /** Whether a chart draws degrees (its figure's `data-deg`): false, no degrees key. */
  deg: boolean
  display: DisplaySettings
  selection: Selection
}

/** The hatch key's words for the dṛṣṭi the charts hatch (D1 and Candra only: aspects are D1 facts). */
function hatchWords(h: NonNullable<LegendPlan['hatch']>): React.JSX.Element {
  const what =
    h === 'full' ? (
      <>
        full <span lang="sa-Latn">dṛṣṭi</span>
      </>
    ) : h === 'rasi' ? (
      <span lang="sa-Latn">rāśi dṛṣṭi</span>
    ) : (
      <>
        <span lang="sa-Latn">graha dṛṣṭi</span>, every grade
      </>
    )
  return (
    <>
      {what} · D1, <span lang="sa-Latn">Candra</span>
    </>
  )
}

/**
 * The chart legend's keys (DESIGN §5 Legend: "it explains only what the slots draw"), one grammar for every view that
 * draws a chart (issue U2-w2r-7: the Overview's legend line, the Transit view's D1 caption and an unused third copy
 * had drifted apart). Only what the charts draw, under the display settings (`legendPlan`) narrowed by what their
 * tokens and focus draw (`legendDrawn`; on the Transit view the transit tokens' R and C count too): the Lagna's
 * saffron abbreviation; the lagna lord's rule (`chartAids.lagnaLordUnderline`); R and C, each only where a drawn token
 * carries it, with a sample token set as the class sets its marker run (`legendMarkerAt`: D26 size and tracking, a
 * superscript from M up and a Devanagari run in every class, a Latin run raised to the cap line in XS and S); ↑ and ↓ likewise; the focus bhāva's wash and the hatch
 * (named for its dṛṣṭi) only while a focus draws them; the style's own lagna mark (North's Moon's-sign ring, South's
 * corner slash or diagonal, East's inner edge); a `t` transit token and the dashed separator where a transit chart is
 * overlaid; the truncated degree where a chart draws degrees. Every sample is this chart's own, formatted from its
 * tokens (D24); the legend computes nothing. Devanagari runs are tagged `sa-Deva` (DESIGN I8).
 */
export function chartLegendKeys(o: LegendInput): LegendKey[] {
  const d = o.display
  const d1 = chartTokenSet(o.chart, 'D1', 'lagna', d, NO_OPTIONAL_GROUPS, o.transit ?? null)
  if (!d1) return []
  const tr = o.transit ? d1.transit : []
  const seen = legendDrawn(o.chart, o.slots, d, o.selection)
  const plan = legendPlan(d, o.z, { ...seen, R: seen.R || tr.some((t) => t.retro), C: seen.C || tr.some((t) => t.combust) })
  const hi = d.labels.script === 'hi'
  const lang = hi ? 'sa-Deva' : undefined
  const R = markerText('retro', d.labels.script) ?? 'R'
  const C = markerText('combust', d.labels.script) ?? 'C'
  const w = (t: string, f: number, weight: 400 | 500 | 600): number => Math.ceil(measureText(t, f, weight) * 100) / 100
  const unknown = d1.lagnaVaries ? ' (time unknown)' : ''
  const L = <span lang="sa-Latn">Lagna</span>
  const keys: LegendKey[] = []
  // a sample token whose sign is open is drawn as the chart draws it (Wave 2A close, QA U2-q1 item 2): grey (`vy`) over
  // the dotted "varies" underline of whole dashes under its abbreviation, inside its foot (VU_Y), or in the rule's slot
  // under one that hangs below the line (chartScene `SceneToken.vu`)
  const vuOf = (ab: string, wAb: number, base = LG_BASE): ReactNode => {
    const y = snapStroke(base + (hangsBelow(ab) ? ruleOffset(true, LG_AB) : VU_Y), 1, o.z.dpr)
    const u = wholeDashes(0, wAb, 0, wAb, DOT_RULE, o.z.dpr)
    return <line className="lg-vu" x1={r2(u.x1)} x2={r2(u.x2)} y1={y} y2={y} />
  }

  // the Lagna's As: saffron, or grey over its dotted underline where the lagna is open, as every chart and the Grahas
  // table draw it (the saffron As beside "(time unknown)" was drawn nowhere else on screen)
  const As = pointAbbr('As', d)
  const wAs = w(As, LG_AB, 600)
  keys.push({
    key: 'lagna',
    text: `${As} Lagna${unknown}`,
    swatch: legendSwatch(
      wAs,
      <>
        <text className={`lg-ab as${d1.lagnaVaries ? ' vy' : ''}`} x="0" y={LG_BASE} lang={lang}>
          {As}
        </text>
        {d1.lagnaVaries && vuOf(As, wAs)}
      </>,
    ),
    words: (
      <>
        <span lang="sa-Latn">Lagna</span>
        {unknown}
      </>
    ),
  })

  if (plan.lord) {
    const Lo = pointAbbr(d1.lagnaLord, d)
    const wLo = w(Lo, LG_AB, 600)
    const y = legendRuleY(Lo, o.z.dpr)
    // the D1 draws its lord's rule dotted while its lagna, or the lord's own sign, is open (chartScene `ll.varies`); the
    // sample draws it so, in the chart's own dash (chart.css `.ll.vy`), and the words say why, as the lagna's key does
    // the lord's own sign open: its abbreviation grey too, as the chart's token (`.tk.vy`); a dotted rule is whole dashes
    const loOpen = d1.tokens.some((t) => t.ll && t.varies)
    const llOpen = d1.lagnaVaries || loOpen
    const llUnknown = llOpen ? ' (time unknown)' : ''
    const llX = llOpen ? wholeDashes(0, wLo, 0, wLo, LL_DOTS, o.z.dpr) : { x1: 0, x2: wLo }
    keys.push({
      key: 'lord',
      text: `${Lo} Lagna lord${llUnknown}`,
      swatch: legendSwatch(
        wLo,
        <>
          <text className={`lg-ab${loOpen ? ' vy' : ''}`} x="0" y={LG_LORD_BASE} lang={lang}>
            {Lo}
          </text>
          <line className={`lg-ll${llOpen ? ' vy' : ''}`} x1={r2(llX.x1)} x2={r2(llX.x2)} y1={y} y2={y} />
        </>,
      ),
      words: (
        <>
          {L} lord{llUnknown}
        </>
      ),
    })
  }

  // unknown time: the marks the slot charts draw open on a token whose sign is fixed (chartScene `SceneToken.mu`: grey
  // over a dotted rule of its own), the R, the C and the D1 arrow, each only where the class draws it. Their keys say
  // "(time unknown)", as the lagna's do, and draw the open mark as the charts draw it (Wave 2A U2-f3 item 2)
  const open = { R: false, C: false, up: false, down: false }
  // the arrows drawn on a token whose sign is fixed, and on one whose sign is open (drawn grey, the whole token open)
  const fixedArrow = { up: false, down: false }
  const openArrow = { up: false, down: false }
  for (const slot of o.slots) {
    for (const t of chartTokenSet(o.chart, slot.varga, slot.from, d)?.tokens ?? []) {
      if (t.kind !== 'natal') continue
      if (t.varies) {
        openArrow.up ||= t.arrow === 'up'
        openArrow.down ||= t.arrow === 'down'
        continue
      }
      fixedArrow.up ||= t.arrow === 'up'
      fixedArrow.down ||= t.arrow === 'down'
      open.R ||= plan.R && t.retro && t.retroVaries
      open.C ||= plan.C && t.combust && t.combustVaries
      open.up ||= plan.up && t.arrow === 'up' && t.arrowVaries
      open.down ||= plan.down && t.arrow === 'down' && t.arrowVaries
    }
  }
  // an arrow drawn only on tokens whose sign is open (Wave 2A close, QA finU2-q1: on Chennai 16 Mar 1980, time
  // unknown, the D9's Mo↑ and Ve↓ were the only arrows on screen, both grey, while the key drew them in ink and plain):
  // its sample is open and its word says "(time unknown)", as the marker key's whole-open sample does
  open.up ||= plan.up && !fixedArrow.up && openArrow.up
  open.down ||= plan.down && !fixedArrow.down && openArrow.down
  const unknownOf = (on: boolean): string => (on ? ' (time unknown)' : '')

  // the marker sample: a drawn token that carries the run (a natal D1 one first, else a transit one with its `t`); a D1
  // token whose run has an open letter where one is drawn, so the sample shows the open form the words name
  const runOf = (list: readonly ChartToken[]) => (p: PlanetId) => {
    const t = list.find((q) => q.point === p)
    return [...(t?.retro ? (['retro'] as const) : []), ...(t?.combust ? (['combust'] as const) : [])]
  }
  const openTok =
    d1.tokens.find((t) => t.kind === 'natal' && !t.varies && open.C && t.combust && t.combustVaries) ??
    d1.tokens.find((t) => t.kind === 'natal' && !t.varies && open.R && t.retro && t.retroVaries) ??
    null
  const openSample = openTok?.point && openTok.point !== 'As' ? { p: openTok.point, run: runOf(d1.tokens)(openTok.point).filter((k) => k !== 'combust' || plan.C) } : null
  // else a token whose sign is fixed (Wave 2A close, QA U2-q1 item 2: on Chennai 16 Mar 1980 the sample was the Moon's
  // `MoC` in ink, while every chart drew that Moon grey over its dotted underline): the first carrying the C where one is
  // drawn, else the first carrying the R; a token whose sign is open only where no fixed one carries what it does
  const fixedSample = legendMarkerSample(runOf(d1.tokens.filter((t) => !t.varies)), plan.C)
  const anySample = legendMarkerSample(runOf(d1.tokens), plan.C)
  const plainSample = fixedSample && (fixedSample.run.includes('combust') || !anySample?.run.includes('combust')) ? fixedSample : anySample
  const natalSample = plan.R || plan.C ? (openSample ?? plainSample) : null
  const trSample = plan.R || plan.C ? (natalSample ? null : legendMarkerSample(runOf(tr), plan.C)) : null
  // a sample whose sign is open is drawn so, whole (grey over its dotted underline, its run grey, no mark rule), and
  // the letters of its run say "(time unknown)", as the charts mark them open
  const wholeOpen = !!natalSample && d1.tokens.some((t) => t.kind === 'natal' && t.point === natalSample.p && t.varies)
  if (wholeOpen && natalSample) {
    open.R ||= natalSample.run.includes('retro')
    open.C ||= natalSample.run.includes('combust')
  }
  if (plan.R || plan.C) {
    const sample = natalSample ?? trSample
    let swatch: ReactNode = null
    let sampleText = ''
    if (sample) {
      const ab = `${trSample ? 't' : ''}${pointAbbr(sample.p, d)}`
      const run = sample.run.map((k) => (k === 'combust' ? C : R)).join('')
      // the charts' own placement of the run in this script (chartScene `superscriptMarks`: a Devanagari run is a
      // superscript in every class, issue U2-w2c-1); the host's class is read from the charts' edge alone
      const superscript = superscriptMarks(o.z.k, isDevanagariRun(run))
      const wAb = w(ab, LG_AB, trSample ? 500 : 600)
      const at = legendMarkerAt(wAb, { ...o.z, superscript })
      const wRun = measureText(run, at.size, 600) + at.ls * ([...run].length - 1)
      // its open letters (the D1 token's own), grey over their dotted rule where the charts draw it: under a
      // superscript's own baseline (MU_SUP_Y), else on the row's line (chartScene `SceneToken.mu`), whole dashes inside
      // the letters' advance (`wholeDashes`)
      const tok = openSample && sample === openSample ? openTok : null
      const parts = tok ? markParts(run, tok, { R, C }) : [{ text: run, vy: false }]
      const tw = (t: string, f: number, weight: 400 | 500 | 600, ls = 0): number => measureText(t, f, weight) + ls * [...t].length
      const spans = openLetterSpans({ x: at.x, y: at.y, size: at.size, ls: at.ls, parts }, tw, (t, f) => fallbackInk(t, f)).map((u) => wholeDashes(u.x1, u.x2, u.lo, u.hi, DOT_RULE, o.z.dpr))
      const muY = snapStroke(superscript ? at.y + MU_SUP_Y : LG_BASE + VU_Y, 1, o.z.dpr)
      const vy = wholeOpen ? ' vy' : ''
      sampleText = `${ab}${run} `
      swatch = legendSwatch(
        at.x + wRun,
        <>
          <text className={`lg-ab${trSample ? ' tr' : ''}${vy}`} x="0" y={LG_BASE} lang={lang}>
            {ab}
          </text>
          {wholeOpen && vuOf(ab, wAb)}
          <text className={`lg-mk${vy}`} x={r2(at.x)} y={at.y} lang={lang} style={{ fontSize: `${at.size}px`, letterSpacing: `${at.ls}px` }}>
            {spans.length
              ? parts.map((q, i) => (
                  <tspan key={i} className={q.vy ? 'vy' : undefined}>
                    {q.text}
                  </tspan>
                ))
              : run}
          </text>
          {spans.map((u, i) => (
            <line key={`mu${i}`} className="lg-mu" x1={r2(u.x1)} x2={r2(u.x2)} y1={muY} y2={muY} />
          ))}
        </>,
      )
    }
    const letter = (x: string): React.JSX.Element => (
      <b lang={lang} className={hi ? 'deva' : undefined}>
        {x}
      </b>
    )
    keys.push({
      key: 'markers',
      text: `${sampleText}${plan.R ? `${R} retrograde${unknownOf(open.R)}` : ''}${plan.R && plan.C ? ' · ' : ''}${plan.C ? `${C} combust${unknownOf(open.C)}` : ''}`,
      swatch,
      words: (
        <>
          {plan.R && (
            <>
              {letter(R)} retrograde{unknownOf(open.R)}
            </>
          )}
          {plan.R && plan.C && ' · '}
          {plan.C && (
            <>
              {letter(C)} combust{unknownOf(open.C)}
            </>
          )}
        </>
      ),
    })
  }

  if (plan.arrows) {
    // the arrows the tokens carry, each with its word: ↑ exalted, ↓ debilitated, or both. An arrow drawn open is drawn
    // so in the sample too: grey over a dotted rule of its own on the row's line (the charts' VU_Y under the baseline),
    // the pair raised 1.5 px so its 1.3 px round caps keep the charts' 1 px of ground over the rule
    const words = [...(plan.up ? [`exalted${unknownOf(open.up)}`] : []), ...(plan.down ? [`debilitated${unknownOf(open.down)}`] : [])].join(' · ')
    const raise = open.up || open.down
    const muY = snapStroke(LG_BASE + VU_Y, 1, o.z.dpr)
    // each arrow's centre: 4, or the down arrow at 12 beside an up arrow; its ink ±2.95 (the chevron and its caps), its
    // dotted rule whole dashes under that ink inside the arrow's 8 px (chartScene: the arrow's advance). With both
    // arrows ruled (w2r #28) each rule is bounded to its shaft ± 2.5 (two dashes): under the full 8 px the up rule's
    // 1…7 and the down rule's 9…15 left 2 px between them, barely the pattern's 1.5 px gap, and read as one run under
    // "↑↓"; bounded, 4.5 px (at DPR 2, 2.5…6 and 10.5…14) part them, at least twice the gap. A lone rule keeps the 8 px.
    const cxDown = plan.up ? 12 : 4
    const paired = open.up && open.down
    const arrowRule = (cx: number): React.JSX.Element => {
      const u = paired ? wholeDashes(cx - 2.5, cx + 2.5, cx - 2.5, cx + 2.5, DOT_RULE, o.z.dpr) : wholeDashes(cx - 2.95, cx + 2.95, cx - 4, cx + 4, DOT_RULE, o.z.dpr)
      return <line className="lg-mu" x1={r2(u.x1)} x2={r2(u.x2)} y1={muY} y2={muY} />
    }
    keys.push({
      key: 'arrows',
      text: words,
      swatch: legendSwatch(
        plan.up && plan.down ? 16 : 8,
        <>
          <g transform={raise ? 'translate(0 -1.5)' : undefined}>
            {plan.up && <path className={`lg-arw${open.up ? ' vy' : ''}`} data-dir="up" d="M4 12V3M1.7 5.4 4 3l2.3 2.4" />}
            {plan.down && <path className={`lg-arw${open.down ? ' vy' : ''}`} data-dir="down" d={plan.up ? 'M12 3v9M9.7 9.6 12 12l2.3-2.4' : 'M4 3v9M1.7 9.6 4 12l2.3-2.4'} />}
          </g>
          {open.up && arrowRule(4)}
          {open.down && arrowRule(cxDown)}
        </>,
      ),
      words,
    })
  }

  if (plan.focus) {
    keys.push({
      key: 'focus',
      text: 'focus bhāva',
      swatch: legendSwatch(16, <rect className="lg-focus" x=".5" y="1.5" width="15" height="11" rx="2" />),
      words: (
        <>
          focus <span lang="sa-Latn">bhāva</span>
        </>
      ),
    })
  }

  if (plan.hatch) {
    keys.push({
      key: 'hatch',
      text: `${plan.hatch === 'rasi' ? 'rāśi dṛṣṭi' : plan.hatch === 'graha' ? 'graha dṛṣṭi, every grade' : 'full dṛṣṭi'} · D1, Candra`,
      swatch: <span className="lg-hatch" aria-hidden="true" />,
      words: hatchWords(plan.hatch),
    })
  }

  if (plan.mark === 'ring') {
    // the charts' ring (chartScene: r = 0.92 × the numeral's size) round the Moon's sign's numeral, at the charts' own
    // numeral size (the Transit view's caption drew it so; the legend had a fixed 9 px numeral and a 8.28 px ring).
    // Unknown time (Wave 2A close, QA U2-q1 item 1, ruling W8): a chart whose Moon's sign is open dashes its ring grey
    // (chartScene `Scene.ring.varies`); the sample is then an open ring as drawn, the D1's where it is open, else that of
    // the first slot chart that draws one (a D9's: the Moon crosses a navāṃśa every few hours), dashed alike and worded
    // "(time unknown)". A Candra lagna chart draws no ring (its house 1 is the Moon's sign).
    const ringSets = [d1, ...o.slots.filter((sl) => sl.from !== 'moon' && sl.varga !== 'D1').map((sl) => chartTokenSet(o.chart, sl.varga, 'lagna', d))]
    const moonOpen = (st: typeof d1 | null): boolean => !!st?.tokens.some((t) => t.kind === 'natal' && t.point === 'Mo' && t.varies)
    const openSet = ringSets.find(moonOpen) ?? null
    const n = toNumerals(String((openSet ?? d1).moonSign), d.format.numerals)
    const ring = legendRingSample(o.z.sn)
    const ringUnknown = openSet ? ' (time unknown)' : ''
    keys.push({
      key: 'mark',
      mark: 'ring',
      text: `${n} Moon’s sign${ringUnknown}`,
      swatch: legendSwatch(
        ring.w,
        <>
          <circle className={`lg-ring${openSet ? ' vy' : ''}`} cx={ring.cx} cy="7" r={ring.r} style={openSet ? ({ '--ring-dash': `${ringDash(ring.r).toFixed(4)}px` } as CSSProperties) : undefined} />
          <text className="lg-num" x={ring.cx} y={ring.base} textAnchor="middle" style={{ fontSize: `${ring.px}px` }} lang={d.format.numerals === 'devanagari' ? 'sa-Deva' : undefined}>
            {n}
          </text>
        </>,
      ),
      words: `Moon’s sign${ringUnknown}`,
    })
  } else if (plan.mark) {
    // a cell of the chart's line and fill with the lagna's own mark: South's two slashes across its top-left corner or
    // its full diagonal (chartScene `lagnaLines`), East's 1.5 px inner edge (`lagnaEdge`); dashed as the chart dashes
    // it while the lagna is open (chart.css `.lagna-mark.vy`, `.lagna-edge.vy`)
    const m = plan.mark
    const vy = d1.lagnaVaries ? ' vy' : ''
    keys.push({
      key: 'mark',
      mark: m,
      text: `Lagna sign${unknown}`,
      swatch: legendSwatch(
        16,
        <>
          <rect className="lg-cell" x=".5" y="1.5" width="15" height="11" />
          {m === 'corner-slash' && <path className={`lg-slash${vy}`} d="M4.5 1.5 .5 5.5M9 1.5 .5 10" />}
          {m === 'full-diagonal' && <path className={`lg-slash${vy}`} d="M.5 1.5 15.5 12.5" />}
          {m === 'edge' && <rect className={`lg-edge${vy}`} x="1.25" y="2.25" width="13.5" height="9.5" />}
        </>,
      ),
      words: (
        <>
          {L} sign{unknown}
        </>
      ),
    })
  }

  if (o.transit && tr.length) {
    const t = tr.find((q) => q.point === 'Su')?.abbr ?? `t${pointAbbr('Su', d)}`
    keys.push({
      key: 'transit',
      text: `${t} transit`,
      swatch: legendSwatch(
        w(t, LG_AB, 500),
        <text className="lg-ab tr" x="0" y={LG_BASE} lang={lang}>
          {t}
        </text>,
      ),
      words: 'transit',
    })
    // the dashed line between a house's natal and transit tokens, where a house holds both
    if (tr.some((t1) => d1.tokens.some((n) => n.sign === t1.sign))) {
      keys.push({ key: 'tsep', text: 'natal above, transits below', swatch: legendSwatch(16, <line className="lg-tsep" x1="0" x2="16" y1="7.5" y2="7.5" />), words: 'natal above, transits below' })
    }
  }

  if (o.deg) {
    // the marker sample's graha, else the lagna lord: a token whose sign is fixed, as the sample draws it in ink (an open
    // one's degree is grey in the charts); else the first fixed graha
    const fixedTok = (p: PlanetId | undefined): ChartToken | undefined => (p ? d1.tokens.find((t) => t.kind === 'natal' && t.point === p && !t.varies) : undefined)
    const tok = fixedTok(natalSample?.p) ?? fixedTok(d1.lagnaLord) ?? d1.tokens.find((t) => t.kind === 'natal' && !t.as && !t.varies && t.deg !== null)
    const deg = degreeText(tok?.deg ?? null, 'deg', d.format.numerals)
    if (tok && deg) {
      const wAb = w(tok.abbr, LG_AB, 600)
      keys.push({
        key: 'deg',
        text: `${tok.abbr} ${deg} degrees truncated`,
        swatch: legendSwatch(
          wAb + DEG_LEAD + w(deg, LG_DG, 400),
          <>
            <text className="lg-ab" x="0" y={LG_BASE} lang={lang}>
              {tok.abbr}
            </text>
            <text className="lg-dg" x={r2(wAb + DEG_LEAD)} y={LG_BASE} lang={devaLang(deg)}>
              {deg}
            </text>
          </>,
        ),
        words: 'degrees truncated',
      })
    }
  }
  return keys
}

/**
 * Lines for one legend: the keys' measured widths and the gap between keys, in the fewest lines the width allows,
 * balanced (the partition whose longest line is shortest). A key never breaks; a key wider than the room has a line of
 * its own.
 */
export function legendLines(widths: readonly number[], gap: number, avail: number): number[][] {
  const n = widths.length
  if (n === 0) return []
  const lineW = (a: number, b: number): number => widths.slice(a, b).reduce((x, y) => x + y, 0) + gap * (b - a - 1)
  let best: { lines: number[][]; max: number } | null = null
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const lines: number[][] = [[0]]
    for (let k = 1; k < n; k++) {
      if (mask & (1 << (k - 1))) lines.push([k])
      else lines[lines.length - 1]?.push(k)
    }
    const ws = lines.map((l) => lineW(l[0] as number, (l[l.length - 1] as number) + 1))
    if (!lines.every((l, i) => (ws[i] as number) <= avail + 0.5 || l.length === 1)) continue
    const max = Math.max(...ws)
    if (!best || lines.length < best.lines.length || (lines.length === best.lines.length && max < best.max - 1e-6)) best = { lines, max }
  }
  return best?.lines ?? widths.map((_, k) => [k])
}

/** A legend's chosen lines and the signature (`legendSig`) they were measured under. */
export interface LegendLayout {
  sig: string
  lines: number[][]
}

/** The signature a legend's lines are measured under: its room, the fonts generation and its keys' texts. */
export function legendSig(avail: number, fonts: number, keys: readonly Pick<LegendKey, 'text'>[]): string {
  return `${avail}|${fonts}|${keys.map((k) => k.text).join('\u0001')}`
}

/**
 * The room a legend lays its lines out in: its box's client width as the ResizeObserver reports it, 0 while the box is
 * hidden (issue U2-q1: the room ignored the hidden box's 0 and kept 400, so a legend whose keys changed while its view
 * was hidden behind Settings was laid out at that stale room from keys measured at 0 px, one 671.6 px line, and on
 * return nothing changed its signature). With the 0 recorded, the return's tick changes the signature and the keys are
 * measured again, shown.
 */
export function legendRoom(clientWidth: number): number {
  return clientWidth > 0 ? clientWidth : 0
}

/**
 * The legend's next layout: the lines `legendLines` chooses from the keys' measured widths in the room `avail`, stored
 * under the signature `sig`; the layout it has where that is already `sig`'s, where there is no room (hidden), or where
 * a key measures 0 px (a box hidden before its ResizeObserver says so: a layout from those widths is one line).
 */
export function legendLayoutStep(lay: LegendLayout | null, sig: string, avail: number, widths: () => readonly number[]): LegendLayout | null {
  if (!(avail > 0) || lay?.sig === sig) return lay
  const ws = widths()
  if (!ws.every((w) => w > 0)) return lay
  return { sig, lines: legendLines(ws, LEGEND_KEY_GAP, avail) }
}

/**
 * The chart legend as drawn (DESIGN §5 Legend): its keys KEY_GAP apart on one line; a legend wider than its box breaks
 * into balanced lines at key boundaries, chosen from the keys' measured widths before paint (`legendLines`).
 */
export function ChartLegendView({ keys, style, sizeClass, className }: { keys: readonly LegendKey[]; style?: DisplaySettings['chartStyle']; sizeClass?: string; className?: string }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const fonts = useFontsReady()
  const [avail, setAvail] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => setAvail(legendRoom(el.clientWidth))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const sig = legendSig(avail, fonts, keys)
  const [lay, setLay] = useState<LegendLayout | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const width = (k: number): number => el.querySelector<HTMLElement>(`.lk[data-i="${k}"]`)?.getBoundingClientRect().width ?? 0
    const next = legendLayoutStep(lay, sig, avail, () => keys.map((_, k) => width(k)))
    if (next !== lay) setLay(next)
  }, [sig, avail, keys, lay])
  // before the first measure (and while it runs again) the legend is one line
  const lines = lay?.sig === sig ? lay.lines : [keys.map((_, k) => k)]
  return (
    <div ref={ref} className={`chart-legend${className ? ` ${className}` : ''}`} role="note" aria-label="Chart legend" data-style={style} data-sc={sizeClass}>
      {lines.map((line, i) => (
        <span key={i} className="lg-line">
          {line.map((k) => {
            const key = keys[k] as LegendKey
            return (
              <span key={key.key} className={`lk lk-${key.key}`} data-key={key.key} data-mark={key.mark} data-i={k}>
                {key.swatch}
                <span>{key.words}</span>
              </span>
            )
          })}
        </span>
      ))}
    </div>
  )
}

/**
 * What a host gives the legend for the charts' class (`ChartLegendProps`): the class itself (`z`, the Overview's, read
 * from its slots' figures), or the edge the charts are drawn at and their DPR (`edge`, the Transit view's measured D1
 * edge; `dpr` defaults to the window's), whose class `legendClassAt` gives.
 */
export type LegendClassSource = { z: ChartLegendClass; edge?: undefined; dpr?: undefined } | { z?: undefined; edge: number; dpr?: number }

/** The legend's class from its host's props (`LegendClassSource`). */
export function legendClassOf(p: LegendClassSource, windowDpr: number): ChartLegendClass {
  return p.z ?? legendClassAt(p.edge, p.dpr ?? windowDpr)
}

/** ChartLegend's props: the charts it stands under, their class (or edge), whether they draw degrees (default none). */
export type ChartLegendProps = Omit<LegendInput, 'display' | 'selection' | 'z' | 'deg'> & LegendClassSource & { deg?: boolean; className?: string }

/**
 * The chart legend under a view's charts (DESIGN §5 Legend; issue U2-w2r-7): the one drawn legend of the app, for the
 * Overview's slots (`z` from their figures, `deg`) and the Transit view's D1 (`edge`, `transit`) alike
 * (`chartLegendKeys` under the app's display and selection).
 */
export function ChartLegend(props: ChartLegendProps): React.JSX.Element {
  const { display } = useApp()
  const { selection } = useSelectionOnly()
  const fonts = useFontsReady()
  const { chart, slots, transit, deg = false, className } = props
  const winDpr = typeof window === 'undefined' ? 2 : window.devicePixelRatio || 1
  const { z: zIn, edge, dpr } = props
  const z = useMemo(() => legendClassOf(zIn ? { z: zIn } : { edge: edge as number, ...(dpr !== undefined ? { dpr } : {}) }, winDpr), [zIn, edge, dpr, winDpr])
  const keys = useMemo(() => {
    void fonts
    return chartLegendKeys({ chart, slots, transit, z, deg, display, selection })
  }, [chart, slots, transit, z, deg, display, selection, fonts])
  return <ChartLegendView keys={keys} style={display.chartStyle} sizeClass={z.k} className={className} />
}

/** A coordinate to a hundredth of a pixel (the svg attributes stay short). */
function r2(v: number): number {
  return Math.round(v * 100) / 100
}
