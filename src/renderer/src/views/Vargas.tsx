/**
 * Vargas (DESIGN §5 Vargas, reference 08): the sixteen Ṣoḍaśavarga charts in a grid, each headed by its key, IAST name
 * and scheme note (the full method and its sources in the header's tooltip), then two cards in the chart cell's size:
 * Viṃśopaka (bars on a scale of 20, ticks at 5, 10 and 15) and "Same sign as D1" (a dot per varga). Below the fold:
 * the extras (vargas §4, secondary sources only, each flagged, the method words in the tile's foot) and the Viṃśopaka
 * bala table per scheme with each graha's contributions under its row.
 *
 * View bar (DESIGN §5 View bar table): Grid / Matrix and the Scheme menu, rendered into the shell's view-bar slot after
 * the chart style (ViewBar `style+slot`); should the slot be hidden they sit at the top of the canvas. `g` / `m` switch Grid and
 * Matrix (single-key shortcuts, D29), and focus that was in the layout they replace moves into the new one; `v` +
 * digits scroll to a varga; a header opens the varga enlarged (a dialog portalled to the document, so it covers the
 * whole window), where `[` and `]` step through the vargas.
 *
 * Every value shown is the engine's (D24); this file formats and looks up words (model/vargaView, model/vargaNames).
 * Numbers follow the Numerals setting. On an unknown-time chart, a value the birth time decides (`chart.indeterminate`)
 * is greyed with a dotted underline (a hollow mark in the Same-sign strip) and read as "varies with birth time".
 */
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { CalcSettings, ChartResult, DisplaySettings, PlanetId, PointId, VargaKey, VimshopakaScheme } from '@shared/types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'
import { citedNumerals } from '@shared/format'
import { ChartView } from '../components/ChartView'
import { Icon } from '../components/Icon'
import { Badge, Chevron, Dialog, Graha, Nm, Segmented, Txt } from '../components/ui'
import { arrowPath, hangsBelow, isDevanagariRun, sizeClass, snapBase, type Ink, type InkOf, type MarkPart } from '../model/chartScene'
import { houseOfSign } from '../model/geometry'
import { horaRules, ringBox, ruleInFrame, type HoraRule, type HoraTokLayout } from '../model/horaRules'
import { mappedSign, selectionVisibleIn } from '../model/interaction'
import { cellOrder, chartTokenSet, focusFlags, GRAHA_ORDER_SPOKEN, GRAHA_ORDER_TITLE, inGrahaOrder, VARIES, type ChartToken, type ChartTokenSet, type FocusObject, type OptionalGroups } from '../model/labels'
import { ARROW_W, baselineRise, rowExtra, SUP_CAP, SUP_RISE, type PackToken, type TextWidth } from '../model/layout'
import { useFontsReady } from '../measure'
import { signAbBeforeName, VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { dignityLabel, pointAbbr, pointEnglish, pointName, signAbbr, signEnglish, signName, type LabelMode } from '../model/names'
import { methodInfo, methodName, methodTitle, partName, VARGA_DEVA, VARGA_NAMES, VARGA_ORDER, vargaTitle } from '../model/vargaNames'
import {
  amsaVaries,
  edgeJudges,
  edgeRestarts,
  edgeSearchStart,
  edgeSearchStep,
  engineSameSign,
  gradeBandsTitle,
  gradesDayTitle,
  horaHalves,
  horaMarks,
  markerLetters,
  matrixRows,
  NO_GROUP,
  NO_GROUP_TITLE,
  NODE_NO_GROUP_TITLE,
  pointWord,
  sameSignRows,
  sameSignVaries,
  scoreDayText,
  scoreRangeTitle,
  shashtiamsaRows,
  signLordVaries,
  signVaries,
  truncFixed,
  UNDETERMINED,
  UNDETERMINED_TITLE,
  vargaSign,
  variesOf,
  VIMSHOPAKA_SCHEMES,
  vimshopakaRows,
  weightsLabel,
  type DayRange,
  type VimshopakaRow,
  type EdgeSearch,
  type HoraHalf,
} from '../model/vargaView'
import type { Command } from '../shell/commands'
import { ViewBarSlot } from '../shell/ViewBar'
import { instrumentView, setView, subscribe, tabIdOf, useInstrumentView } from '../instruments/kit/bus'
import { kitMeasure, useKitFonts } from '../instruments/kit/measure'
import type { MeasureFn } from '../instruments/kit/scene'
import { dottedRingDrawn, isScheme, listSep, scoreWords, STRATA_ID, strataData, unverifiedRules, weightText, type StrataData, type UnverifiedRule } from '../instruments/strata/layout'
import { setOptions } from '../instruments/strata/setControl'
import { Strata } from '../instruments/strata/Strata'
import { useWorkspace } from '../shell/workspace'
import { useApp, useSelection, useSelectionOnly, useVargaSequence, useViewBarSlotElement, useViewCommands } from '../state'
import { requestSettingsSection } from './Settings'
import { VargaMatrix } from './VargaMatrix'

type Layout = 'grid' | 'matrix' | 'strata'


/**
 * The one sentence that says what the varies mark means, wherever the view says it (the unknown-time note at the top and
 * the Viṃśopaka bala note): its colour and its dotted underline, the cue that is not colour (Wave 2A close: the bala
 * note said only “Values in grey change with the birth time.”).
 */
const VARIES_NOTE = 'Values in grey with a dotted underline change within the birth day.'

/** How many frames the refocus after G, M or ⇧S waits for the new layout's target (the strata's mount measures first). */
const REFOCUS_FRAMES = 10

function isTyping(el: Element | null): boolean {
  if (!el) return false
  const t = el.tagName
  if (t === 'TEXTAREA' || t === 'SELECT' || (el as HTMLElement).isContentEditable) return true
  return t === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type)
}

/** Whether the shell shows its view-bar slot on this section (it hides it where it draws its own style controls). */
function useSlotShown(el: HTMLElement | null): boolean {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const read = (): void => setShown(!!el && !el.hidden)
    read()
    if (!el) return
    const mo = new MutationObserver(read)
    mo.observe(el, { attributes: true, attributeFilter: ['hidden'] })
    return () => mo.disconnect()
  }, [el])
  return shown
}

/**
 * The view's numbers in the Numerals setting's digits (display §4.4), as every other view shows them; a citation in a
 * title (`Grades of BPHS 7.26–27`) and a varga's key keep their Latin digits (ruling C23, `@shared/format` `citedNumerals`).
 */
function useNum(): (x: string | number) => string {
  const { display } = useApp()
  const numerals = display.format.numerals
  return useCallback((x: string | number) => citedNumerals(String(x), numerals), [numerals])
}

/**
 * A value an unknown birth time decides: the shared varies mark (ruling W16), greyed over a dotted underline, the
 * unknown-time title, and said so to a screen reader (planetFacts VARIES_SR, VARIES_TITLE). `vy` is the shared mark's
 * class (INT-R's base rule sets its Devanagari underline offset, ruling W18); `vg-varies` the view's own grey and rule.
 */
function Varies({ on, children }: { on: boolean; children: ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <span className="vg-varies vy" title={VARIES_TITLE}>
      {children}
      <span className="visually-hidden">{VARIES_SR}</span>
    </span>
  )
}

/**
 * A value an unknown birth time leaves with none to show (R-K, W16): `undetermined` in the shared varies mark, titled so
 * (vargaView `UNDETERMINED_TITLE`), as the strata and the inspector's section write it.
 */
function Undetermined(): React.JSX.Element {
  return (
    <span className="vg-varies vy" title={UNDETERMINED_TITLE}>
      {UNDETERMINED}
    </span>
  )
}

/** The title of a viśva the birth day changes, written as its range over the day (VA2; IN-strata §4). */
const VISHWA_RANGE_TITLE = 'Lowest and highest viśva over the birth day (the birth time is unknown)'

/**
 * A Viṃśopaka score the birth day changes, as every surface of the view prints it (IN-strata §4, The host surfaces):
 * its range, plain, titled `Over the birth day: …`, the words said after it; `undetermined` in the varies mark where
 * the engine gave no range of a listed score; the score where it holds. Exported for the strata's unit test of an engine
 * without VA2 (the view itself renders only under a window).
 */
export function ScoreDay({ day, num }: { day: DayRange | null; num: (x: string | number) => string }): React.JSX.Element {
  if (day === null) return <Undetermined />
  if (day.lo === day.hi) return <>{num(scoreDayText(day))}</>
  return (
    <span className="vg-rng" title={num(scoreRangeTitle(day))}>
      {num(scoreDayText(day))}
      <span className="visually-hidden"> over the birth day</span>
    </span>
  )
}

/**
 * A Viṃśopaka bar over the birth day (IN-strata §4, The host surfaces): solid to the day's lowest score, then a
 * caution-washed span in a dotted outline to its highest, as the strata draw a band; no fill where no score is known.
 * Ticks at 5, 10 and 15; `cls` is the card's `bar` or the table's `vg-bar`.
 */
function DayBar({ day, cls }: { day: DayRange | null; cls: string }): React.JSX.Element {
  const pct = (x: number): number => Math.max(0, Math.min(100, (x / 20) * 100))
  return (
    <span className={cls}>
      {[25, 50, 75].map((t) => (
        <s key={t} style={{ left: `${t}%` }} />
      ))}
      {day && <i style={{ width: `${pct(day.lo)}%` }} />}
      {day && day.lo < day.hi && <i className="vg-span" style={{ left: `${pct(day.lo)}%`, width: `${pct(day.hi) - pct(day.lo)}%` }} />}
    </span>
  )
}

/**
 * A table cell with nothing to show (ruling W15): a dash in the quiet ink, read "none", never a blank cell that reads as
 * missing data (the enlarged table's Lagna row left its Dignity blank beside the nodes' spoken "not shown").
 */
function NoValue(): React.JSX.Element {
  return (
    <span className="vg-dim">
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">none</span>
    </span>
  )
}

/**
 * Where a Viṃśopaka bar's ticks stand, in the words Strength's Viṃśopaka bala panel uses (cohesion round: the card said
 * "ticks every 5" and the table's note "a tick every 5" beside Strength's "ticks at 5, 10 and 15"; one quantity, one
 * phrase). Its digits follow the Numerals setting where it is shown.
 */
const TICKS_AT = 'ticks at 5, 10 and 15'

/**
 * The Viṃśopaka card's weights, by their author alone: the card is always the Ṣoḍaśavarga, whose only weights are
 * Parāśara's (`weightsLabel`, in full in the table's note and the foot's title). With "weights" the foot needs 205 px of
 * its 177 (QA coh-q1).
 */
const VIM_CARD_WEIGHTS = 'Parāśara'

/**
 * The note on an unknown-time chart, in plain sentences: what is marked as changing within the birth day, and what is
 * drawn for the working moment. Every hollow mark of "Same sign as D1" is the engine's comparison over the birth day
 * (vargaView `sameSignVaries`: `vargas.<K>.<P>.sameAsD1`, judged for every varga), so a hollow mark does change; the
 * Viṃśopaka surfaces print the score's day range (vargaView `vimshopakaDay`, ruling C7), and `undetermined` in the
 * varies mark where the engine gave none, so a grey value does change too.
 *
 * Updated (Wave 2A residue, QA): the engine judged the comparison only in the vargas it compares (D9 by default), and
 * the note said the card "shows the working moment for the other vargas"; it now judges it in all sixteen.
 * Updated (Wave 2A residue round 2, QA, ruling W9): the one note stood over both layouts, so the Matrix's named the
 * Grid's “Same sign as D1” card and its charts, neither on screen, and left the Matrix's own dotted ring unexplained.
 * The note follows the layout: the Grid's names its card and its charts; the Matrix's names its dotted outline (the
 * same comparison, vargaView `outlineVaries`) where one is drawn, and no chart. The shared sentence (`VARIES_NOTE`)
 * stays whole in both, as the Viṃśopaka bala note below repeats it.
 * Updated (S9, T1-04): the strata's note names its own marks, the `undetermined` score and the dotted band
 * (IN-strata §4). Updated (S9 phase 2A-4): the strata draw VA2's day range, so the note names the range between two
 * level lines and the band from the lowest viśva to the highest. Updated (S9-VA review 2): every surface prints a
 * Viṃśopaka score and grade the day decides as its range and bands (IN-strata §4, The host surfaces), which each
 * layout's note says first. Updated (S9 wave 4 review 1): the strata draw the Matrix's dotted ring too, and their note
 * keys it where a cell of any set has one (one text whichever set is shown, IN-strata §4). Updated (S9 wave 4 review 2):
 * the strata's note called that mark a `dotted ring` beside the Matrix's `dotted outline` and keyed the data, so it
 * explained outlines no set drew where their signs were left out for want of room; it is now the Matrix's note, its
 * outline sentence word for word where a set draws one at the card's width, with the strata's own sentence after it.
 */
const VIM_RANGE_NOTE = 'A Viṃśopaka score the birth time decides is shown as its range over the day, and a grade it decides as the bands the range spans.'
/** The Matrix's sentence for its dotted same-sign outline, which the strata's note says word for word (W17). */
const OUTLINE_NOTE = 'So does a dotted outline: whether the sign is the D1 sign.'
/** The strata's own sentence, after the Matrix's note. */
const STRATA_MARKS = 'In the strata, a score’s range stands between two level lines, and a varga whose viśva the birth time decides rises from its lowest viśva to its highest in a dotted band.'
const UNKNOWN_TIME_NOTE = {
  grid: `${VIM_RANGE_NOTE} ${VARIES_NOTE} So do the hollow marks in “Same sign as D1”. Every chart’s Lagna and houses are drawn for the working moment.`,
  matrix: `${VIM_RANGE_NOTE} ${VARIES_NOTE}`,
  matrixOutline: `${VIM_RANGE_NOTE} ${VARIES_NOTE} ${OUTLINE_NOTE}`,
  strata: `${VIM_RANGE_NOTE} ${VARIES_NOTE} ${STRATA_MARKS}`,
  strataOutline: `${VIM_RANGE_NOTE} ${VARIES_NOTE} ${OUTLINE_NOTE} ${STRATA_MARKS}`,
} as const

/**
 * The unknown-time note of a layout (IN-strata §4, ruling W9): the Matrix's and the strata's name their dotted same-sign
 * outline only where they draw one (`dotted`: the Matrix's rows; the strata's drawn cells in any of the four sets), in
 * one sentence (W17). The strata's is the Matrix's with the strata's own sentence after it.
 */
export function unknownTimeNote(layout: Layout, dotted: boolean): string {
  if (layout === 'grid') return UNKNOWN_TIME_NOTE.grid
  if (layout === 'strata') return dotted ? UNKNOWN_TIME_NOTE.strataOutline : UNKNOWN_TIME_NOTE.strata
  return dotted ? UNKNOWN_TIME_NOTE.matrixOutline : UNKNOWN_TIME_NOTE.matrix
}

/**
 * The UNVERIFIED Viṃśopaka settings in force (strata/layout `unverifiedRules`), each its words, a space and the shared
 * Unverified Badge, the two titled with why, separated by ` · `: the items of the view's rules note, of the Viṃśopaka
 * bala table's note (IN-strata §5, SCOPE C142) and of Strength's Viṃśopaka bala panel note (U6 §2.3, SCOPE C151). Their
 * figures in the Numerals setting's digits, their citations in Latin (C23).
 */
export function RuleItems({ rules }: { rules: readonly UnverifiedRule[] }): React.JSX.Element {
  const num = useNum()
  return (
    <>
      {rules.map((r, i) => (
        <Fragment key={r.text}>
          {i > 0 && ' · '}
          <span className="vg-rule" title={num(r.title)}>
            <Txt>{num(r.text)}</Txt> <Badge kind="unverified">Unverified</Badge>
          </span>
        </Fragment>
      ))}
    </>
  )
}

/**
 * The view's rules note (IN-strata §5, SCOPE C118, C142), above the layout in every layout while an UNVERIFIED
 * Viṃśopaka setting is in force: the Grid's card, the Matrix's column and the table below print the scores the strata
 * draw. The rule line tags these settings and carries no Badge. One text for the chart, whichever set is shown, so a set
 * change never moves the card.
 */
export function RulesNote({ rules }: { rules: readonly UnverifiedRule[] }): React.JSX.Element {
  return (
    <p className="vg-rules">
      <Txt>Viṃśopaka rules in force:</Txt> <RuleItems rules={rules} />
    </p>
  )
}

/**
 * A dotted same-sign outline is drawn in the strata of some set (IN-strata §4, The view's note), of the four sets' data:
 * at the card's body width `w`, a scored row's or a glyph row's cell whose sign the label rule draws (`dottedRingDrawn`;
 * a sign left out for want of room takes its outline with it); before the card has measured its body (null), any such
 * cell of the data. The signs are measured by `measure` (the card's: the faces loaded now, the caller re-rendering as
 * one arrives).
 */
export function strataRingDrawn(sets: readonly StrataData[], w: number | null, measure: MeasureFn): boolean {
  return sets.some((d) => (w === null ? [...d.rows, ...d.glyphs].some((r) => r.cells.some((c) => c.outlineOpen && c.sign !== null)) : dottedRingDrawn(d, w, measure)))
}

/**
 * The strata's note under a known time where a sign of any set changes within the time's uncertainty (VA1, IN-strata
 * §4a): what the dotted caution rule means, and the sets that draw one (`where`), so one text stands whichever set is
 * shown. `within` as the strata write it (W9: `the assumed ±5 min`).
 */
const sensitivityNote = (within: string, many: boolean, where: string): string =>
  `In the strata, a sign over a dotted rule in the caution colour changes within ${within} of the recorded time; this chart has ${many ? 'such signs' : 'such a sign'} in ${where}. The cell’s tooltip and name say when.`

/**
 * A sign as the Overview planet table writes it (PlanetTable `SignCell`): abbreviation + name (`Vi Virgo`, `Ta Vṛṣabha`,
 * `मी मीन`), the abbreviation in the label script at 500, the name in the label mode; where the two are the same word
 * (`कर्क`, `कन्या` in Devanagari) it is written once, as the name (planetFacts `signAbBeforeName`). The varga tables'
 * sign columns use it under the planet table's header, `Rāśi`, so a graha's sign reads alike on every screen (QA coh:
 * the dialog said `Sign` and the name only).
 *
 * Two cells under one `Rāśi` header (colSpan 2): the abbreviations in one column, the names in the next, so every name
 * starts on one line down the table whatever its abbreviation's width, and a name written once stands in the names'
 * column, not the abbreviations' (QA f1 item 6: in Devanagari labels `कन्या` stood where `मी` stood, left of every other
 * name). On a sign the birth time decides both cells are the varies grey and underline; the name's cell says so.
 */
function SignCells({ sign, mode, script, varies = false }: { sign: number; mode: LabelMode; script: 'en' | 'hi'; varies?: boolean }): React.JSX.Element {
  const ab = signAbBeforeName(sign, mode, script)
  const abbr =
    ab === null ? null : (
      <Nm className="sab" mode={script === 'hi' ? 'hi' : 'en'}>
        {ab}
      </Nm>
    )
  return (
    <>
      <td className="vg-sab">
        {abbr && varies ? (
          <span className="vg-varies vy" title={VARIES_TITLE}>
            {abbr}
          </span>
        ) : (
          abbr
        )}
      </td>
      <td className="vg-sname">
        <Varies on={varies}>
          <Nm>{signName(sign, mode)}</Nm>
        </Varies>
      </td>
    </>
  )
}

/**
 * The view's layout (IN-strata §1): in a chart tab the strata's segment on the tab's bus, kept while the tab lives (R-Q;
 * Grid where none is set), read alone so the strata's other writes (its cursor, its set) do not render the view again;
 * outside a tab the view's own. On the bus the e2e's cold view switch presets it before the view first shows (SCOPE
 * C59; IK.md §13 `window.__verify.prepare`), so the view's key mounts the strata afresh.
 */
function useLayout(tabId: string | null): [Layout, (l: Layout) => void] {
  const segmentOf = useCallback(() => instrumentView(tabId, STRATA_ID).segment, [tabId])
  const segment = useSyncExternalStore(subscribe, segmentOf, segmentOf)
  const [own, setOwn] = useState<Layout>('grid')
  const layout: Layout = tabId === null ? own : segment === 'matrix' || segment === 'strata' ? segment : 'grid'
  const setLayout = useCallback((l: Layout) => (tabId === null ? setOwn(l) : setView(tabId, STRATA_ID, { segment: l === 'grid' ? undefined : l })), [tabId])
  return [layout, setLayout]
}

/**
 * The horā figure's tokens (HoraFigure): the D2's token set and its two halves, each listing its natal grahas in the
 * charts' cell order (labels `cellOrder`: graha order under an unknown birth time, whatever `display.labels.order`
 * says, SCOPE C80, C100); null where the D2 is not drawn as its horās (vargaView `horaHalves`).
 */
export function horaFigureOf(chart: ChartResult, display: DisplaySettings, groups: OptionalGroups): { set: ChartTokenSet; halves: HoraHalf[] } | null {
  const vc = chart.vargas.charts.D2
  const set = vc ? chartTokenSet(chart, 'D2', 'lagna', display, groups) : null
  const halves = vc ? horaHalves(set, vc.method, cellOrder(chart, display.labels.order)) : null
  return set && halves ? { set, halves } : null
}

export function Vargas({ chart, idPrefix }: { chart: ChartResult; idPrefix?: string }): React.JSX.Element {
  const tabId = tabIdOf(idPrefix ?? '')
  const [layout, setLayout] = useLayout(tabId)
  const { display, mode, notify, groups } = useApp()
  const singleKeys = display.ui.singleKeyShortcuts
  const [enlarged, setEnlarged] = useState<VargaKey | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const charted = useMemo(() => VARGA_ORDER.filter((k) => chart.vargas.charts[k]), [chart])
  const sixteen = useMemo(() => SHODASHAVARGA_KEYS.filter((k) => chart.vargas.charts[k]), [chart])
  const extras = useMemo(() => EXTRA_VARGA_KEYS.filter((k) => chart.vargas.charts[k]), [chart])
  // the Parāśara D2 is drawn as its two horās (HoraFigure), every other tile as a chart
  const hora = useMemo(() => horaFigureOf(chart, display, groups), [chart, display, groups])
  // the grid's one edge (U8.md §3): every chart tile judged, the horā figure drawn at it
  const chartTiles = useMemo(() => [...sixteen.filter((k) => !(k === 'D2' && hora)), ...extras], [sixteen, extras, hora])
  const dpr = useDpr()
  const { search, judge, onJudged } = useTileEdge(chartTiles, chart, display, groups, dpr)
  const unknownTime = chart.indeterminate !== undefined
  // the strata card's body width, as its mount measures it (null until it has); a face that arrives re-renders the view,
  // and the strata's signs are measured again in it (which signs fit can change)
  const [strataW, setStrataW] = useState<number | null>(null)
  useKitFonts()
  const strataSets = useMemo(() => (unknownTime && layout === 'strata' ? VIMSHOPAKA_SCHEMES.map((s) => strataData(chart, s.id, display, mode)) : null), [chart, display, layout, mode, unknownTime])
  const matrixDotted = useMemo(() => unknownTime && layout === 'matrix' && matrixRows(chart, display).some((r) => r.cells.some((c) => c.outlineVaries)), [chart, display, layout, unknownTime])
  // the Matrix draws a dotted outline somewhere, or the strata one in some set at the card's width (each note names it
  // only then, ruling W9; the strata's one text whichever set is shown, so a set change never moves the card)
  const dotted = matrixDotted || (strataSets !== null && strataRingDrawn(strataSets, strataW, kitMeasure))
  // under a known time in the strata, a sign of any set that changes within the time's uncertainty (VA1): the note names
  // its dotted caution rule and the sets that draw it, one text whichever set is shown, so a set change never moves the
  // card (IN-strata §4a)
  const sensNote = useMemo(() => {
    if (layout !== 'strata' || unknownTime) return null
    const moving = VIMSHOPAKA_SCHEMES.map((s) => strataData(chart, s.id, display, mode)).filter((d) => [...d.rows, ...d.glyphs].some((r) => r.cells.some((c) => c.changes)))
    const within = moving[0]?.within ?? null
    if (within === null) return null
    const cells = new Set(moving.flatMap((d) => [...d.rows, ...d.glyphs].flatMap((r) => r.cells.filter((c) => c.changes).map((c) => `${r.graha}:${c.varga}`))))
    const where = moving.length === VIMSHOPAKA_SCHEMES.length ? 'every set' : moving.map((d, i) => `${listSep(i, moving.length)}the ${d.schemeName}`).join('')
    return moving[0]!.figs(sensitivityNote(within, cells.size > 1, where))
  }, [chart, display, layout, mode, unknownTime])
  // in every layout, the UNVERIFIED Viṃśopaka settings in force, each beside its Badge (the strata's rule line carries
  // none; SCOPE C118, C142, IN-strata §5): one text for the chart, whichever set is shown
  const rules = useMemo(() => unverifiedRules(chart.settings.vargas.vimshopaka), [chart])
  // The varga whose control had focus when G / M replaced its layout: focus goes to that varga in the new one.
  const refocus = useRef<VargaKey | null>(null)

  // `v` + digits: scroll to that varga's tile (grid) and focus its header, or open it from the matrix or the strata.
  const onSequence = useCallback(
    (n: number) => {
      const v = `D${n}` as VargaKey
      if (!chart.vargas.charts[v]) {
        notify(`D${n} is not a varga this chart has.`)
        return
      }
      if (layout === 'matrix' || layout === 'strata') {
        setEnlarged(v)
        return
      }
      const btn = rootRef.current?.querySelector<HTMLElement>(`[data-enlarge="${v}"]`)
      btn?.scrollIntoView({ block: 'nearest' })
      btn?.focus({ preventScroll: true })
    },
    [chart, layout, notify],
  )
  useVargaSequence(onSequence)

  const cmds = useMemo<Command[]>(
    () => [
      {
        id: 'vargas.layout.grid',
        group: 'Commands',
        title: 'Vargas: grid of charts',
        detail: layout === 'grid' ? 'showing' : undefined,
        keys: singleKeys ? 'g' : undefined,
        keywords: ['varga', 'grid', 'charts'],
        icon: 'grid',
        run: () => setLayout('grid'),
      },
      {
        id: 'vargas.layout.matrix',
        group: 'Commands',
        title: 'Vargas: matrix of every varga sign',
        detail: layout === 'matrix' ? 'showing' : undefined,
        keys: singleKeys ? 'm' : undefined,
        keywords: ['varga', 'matrix', 'table', 'signs'],
        icon: 'grid',
        run: () => setLayout('matrix'),
      },
      {
        id: 'vargas.layout.strata',
        group: 'Commands',
        title: 'Vargas: Varga Strata (Viṃśopaka)',
        detail: layout === 'strata' ? 'showing' : undefined,
        keys: singleKeys ? 'shift+s' : undefined,
        keywords: ['varga', 'strata', 'vimshopaka', 'viṃśopaka', 'score', 'weights'],
        icon: 'scale',
        run: () => setLayout('strata'),
      },
      ...charted.map((v): Command => ({
        id: `vargas.enlarge.${v}`,
        group: 'Commands',
        title: `Enlarge ${vargaTitle(v)}`,
        keywords: ['varga', 'enlarge', VARGA_NAMES[v], v.toLowerCase()],
        icon: 'grid',
        run: () => setEnlarged(v),
      })),
    ],
    [charted, layout, singleKeys, setLayout],
  )
  useViewCommands('vargas', cmds)

  // Plain keys (DESIGN §6): g grid, m matrix, ⇧S strata (R2: `s` cycles the chart style). Inert while typing, inside a
  // widget that owns its keys, under a modal, while this view is hidden, and when single-key shortcuts are off (D29).
  // The matrix is a grid that owns only arrows, Home / End, Enter and Space, and the strata own the same keys, so G, M
  // and ⇧S still work from one of their cells.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || !singleKeys) return
      const root = rootRef.current
      if (!root || !root.getClientRects().length || root.closest('[inert]')) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const a = document.activeElement
      const owner = a?.closest('[role="grid"], [role="radiogroup"], [role="tablist"], [role="listbox"], [role="menu"], [role="dialog"], [role="slider"], .inspector, .timebar')
      if (isTyping(a) || (owner && !owner.matches('table.vmatrix'))) return
      const next: Layout | null = e.shiftKey ? (e.code === 'KeyS' ? 'strata' : null) : e.code === 'KeyG' ? 'grid' : e.code === 'KeyM' ? 'matrix' : null
      if (!next) return
      e.preventDefault()
      // Focus in the layout this switch removes (a tile header, a matrix cell, a strata cell: an SVG element) moves into
      // the new one.
      const part = a instanceof Element && root.contains(a) ? a.closest('[data-layout-part]') : null
      if (part && part.getAttribute('data-layout-part') !== next) {
        const v = a?.closest('[data-varga-cell], [data-varga]')
        refocus.current = ((v?.getAttribute('data-varga-cell') ?? v?.getAttribute('data-varga')) as VargaKey | null) ?? 'D1'
      }
      setLayout(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [singleKeys, setLayout])

  useEffect(() => {
    const v = refocus.current
    const root = rootRef.current
    if (!v || !root) return
    refocus.current = null
    const find = (): HTMLElement | SVGElement | null => {
      if (layout === 'grid') return root.querySelector<HTMLElement>(`[data-enlarge="${v}"]`) ?? root.querySelector<HTMLElement>('[data-enlarge]')
      if (layout === 'matrix') return root.querySelector<HTMLElement>(`table.vmatrix td[data-varga="${v}"]`) ?? root.querySelector<HTMLElement>('table.vmatrix td[data-rc="0-0"]')
      // the strata's cell of that varga in the cursor's row, else the cursor's cell
      const stop = root.querySelector<SVGElement>('[data-inst="strata"] [data-hit][tabindex="0"]')
      return root.querySelector<SVGElement>(`[data-inst="strata"] [data-hit="${stop?.getAttribute('data-graha') ?? ''}:${v}"]`) ?? stop
    }
    // the strata draw once their mount has measured its box, a frame or two after the switch
    let frame = 0
    let tries = 0
    const go = (): void => {
      const target = find()
      if (target) {
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'nearest' })
      } else if (++tries < REFOCUS_FRAMES) frame = requestAnimationFrame(go)
    }
    go()
    return () => cancelAnimationFrame(frame)
  }, [layout])

  const slotEl = useViewBarSlotElement()
  const slotShown = useSlotShown(slotEl)
  const controls = (slot: boolean): React.JSX.Element => <ViewControls layout={layout} onLayout={setLayout} singleKeys={singleKeys} slot={slot} />

  // the search's record, for the e2e: every edge judged and the tiles not whole there (`202:D1 D3;…;206:`)
  const edgeLog = search.log.map((p) => `${p.e}:${p.not.join(' ')}`).join(';')
  return (
    <div
      className="view-vargas vg-root"
      ref={rootRef}
      style={{ '--vg-edge': `${search.edge}px` } as CSSProperties}
      data-edge={search.edge}
      data-edge-search={search.probe === null ? 'settled' : 'running'}
      data-edge-log={edgeLog}
    >
      {slotShown ? (
        <ViewBarSlot>
          <div ref={watchWrap} className="view-vargas vg-vb">
            {controls(true)}
          </div>
        </ViewBarSlot>
      ) : (
        <div className="vg-vb vg-inline">{controls(false)}</div>
      )}
      {unknownTime && (
        <p className="vg-ut">
          <span className="badge badge-varies">Birth time unknown</span>
          {/* the badge and the note are two sentences to a copy and a screen reader (IN-strata §4) */}
          <span className="visually-hidden">. </span>
          <span>
            <Txt>{unknownTimeNote(layout, dotted)}</Txt>
          </span>
        </p>
      )}
      {sensNote && (
        <p className="vg-ut vg-sens">
          <span>
            <Txt>{sensNote}</Txt>
          </span>
        </p>
      )}
      {rules.length > 0 && <RulesNote rules={rules} />}
      {layout === 'grid' ? (
        <section className="vg-sec" aria-label="Ṣoḍaśavarga" data-layout-part="grid">
          <div className="vgrid">
            {sixteen.map((k) => (
              <Tile key={k} chart={chart} varga={k} onEnlarge={setEnlarged} edge={search.edge} judge={judge(k)} onJudged={onJudged} hora={k === 'D2' ? hora : null} />
            ))}
            <VimshopakaCard chart={chart} />
            <SameSignCard chart={chart} singleKeys={singleKeys} />
          </div>
        </section>
      ) : layout === 'matrix' ? (
        <VargaMatrix chart={chart} onOpen={setEnlarged} />
      ) : (
        <section className="vg-sec vg-strata" aria-label="Varga Strata" data-layout-part="strata">
          <Strata chart={chart} tabId={tabId} onOpen={setEnlarged} onBodyWidth={setStrataW} />
        </section>
      )}
      {layout === 'grid' && extras.length > 0 && (
        <section className="vg-sec vg-extras" aria-labelledby="vg-extras-h" data-layout-part="grid">
          <div className="vg-sec-h">
            <h2 id="vg-extras-h" className="vg-h2">
              Other vargas
            </h2>
            <span className="vg-h2-note">not in BPHS ch. 6; secondary sources only</span>
          </div>
          <div className="vgrid">
            {extras.map((k) => (
              <Tile key={k} chart={chart} varga={k} onEnlarge={setEnlarged} extra edge={search.edge} judge={judge(k)} onJudged={onJudged} hora={null} />
            ))}
          </div>
        </section>
      )}
      <VimshopakaPanel chart={chart} tabId={tabId} />
      {enlarged &&
        chart.vargas.charts[enlarged] &&
        // Portalled: the workspace's `contain: layout paint` would make it the dialog's containing block and clip it.
        createPortal(<Enlarged chart={chart} varga={enlarged} order={charted} onStep={setEnlarged} onClose={() => setEnlarged(null)} singleKeys={singleKeys} />, document.body)}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// View-bar controls: Grid / Matrix / Strata, Scheme
// ---------------------------------------------------------------------------------------------------

/**
 * The slot's controls open with a divider after the shell's chart style. When the bar wraps them onto a line of their
 * own (200% zoom, a narrow window), that divider would open the line with nothing on its left, so it is hidden
 * (`data-wrapped`, vargas.css). Where hiding it would let the controls fit back on the first line (a band 17 px wide),
 * a right margin of the divider's width keeps them where they are: each check ends in the state it started from, so
 * the ResizeObserver never loops. Used as a ref callback (React 19 runs the returned cleanup on unmount).
 */
function watchWrap(el: HTMLDivElement | null): (() => void) | undefined {
  const slot = el?.parentElement
  const bar = slot?.parentElement
  const lead = el?.querySelector<HTMLElement>(':scope > .vg-lead')
  if (!el || !slot || !bar || !lead) return undefined
  const wrapped = (): boolean => {
    const prev = slot.previousElementSibling
    return prev instanceof HTMLElement && slot.getBoundingClientRect().top >= prev.getBoundingClientRect().bottom - 1
  }
  const check = (): void => {
    el.removeAttribute('data-wrapped')
    el.style.removeProperty('--vg-lead-w')
    if (getComputedStyle(lead).display === 'none' || !wrapped()) return
    const cs = getComputedStyle(lead)
    const width = lead.getBoundingClientRect().width + parseFloat(cs.marginLeft) + parseFloat(cs.marginRight)
    el.setAttribute('data-wrapped', '')
    if (!wrapped()) el.style.setProperty('--vg-lead-w', `${width}px`)
  }
  check()
  const ro = new ResizeObserver(check)
  ro.observe(bar)
  return () => ro.disconnect()
}

/**
 * Grid / Matrix / Strata (words alone, as Strength's three segments are: with DESIGN's glyphs the third segment wrapped
 * the 1440 view bar; IN-strata §1) and the Scheme menu, divided as the bar's other groups are. In the shell's slot they open with their own
 * divider, drawn only where the shell's chart style comes before the slot (vargas.css; the shell draws none of its
 * own there, ViewBar `style+slot`), so the bar has exactly one divider between each pair of groups (e2e).
 */
function ViewControls({ layout, onLayout, singleKeys, slot }: { layout: Layout; onLayout: (l: Layout) => void; singleKeys: boolean; slot: boolean }): React.JSX.Element {
  return (
    <>
      {slot && <span className="vdiv vg-lead" aria-hidden="true" />}
      <Segmented<Layout>
        label="Vargas view"
        small
        value={layout}
        onChange={onLayout}
        options={[
          { value: 'grid', label: 'Grid', title: singleKeys ? 'Grid (G)' : 'Grid' },
          { value: 'matrix', label: 'Matrix', title: singleKeys ? 'Matrix (M)' : 'Matrix' },
          { value: 'strata', label: 'Strata', title: singleKeys ? 'Strata (⇧S)' : 'Strata' },
        ]}
      />
      <span className="vdiv" aria-hidden="true" />
      <SchemeMenu />
    </>
  )
}

/** The Scheme menu's distance from its button, and the least room it keeps from the window's edges. */
const MENU_GAP = 6
const MENU_EDGE = 8
/** The Scheme menu before it is placed (the layout effect sets its side, offset and height, then shows it). */
const MENU_START: CSSProperties = {
  position: 'fixed',
  left: 0,
  top: 0,
  right: 'auto',
  visibility: 'hidden',
}

type D2 = CalcSettings['vargas']['d2']['method']
type D3 = CalcSettings['vargas']['d3']['method']
type D60 = CalcSettings['vargas']['d60']['countFrom']
const D2_METHODS: readonly D2[] = ['parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama']
const D3_METHODS: readonly D3[] = ['parashara', 'jagannatha', 'parivritti', 'somanatha']

interface SchemeItem {
  key: string
  label: string
  checked: boolean
  run: () => Promise<void>
  /** The saved settings hold the choice (setCalc reports a refusal itself and resolves either way). */
  holds: (c: CalcSettings) => boolean
  done: string
}

/** The Scheme menu (DESIGN 08 `Scheme Parāśara ⌄`): the methods a reader switches most, the rest in Settings. */
function SchemeMenu(): React.JSX.Element {
  const { calc, setCalc, notify, api } = useApp()
  const ws = useWorkspace()
  const vs = calc.vargas
  // Where focus lands when the menu opens: the checked item (click, Enter, Space), or the first / last (↓ / ↑).
  const [open, setOpen] = useState<false | 'checked' | 'first' | 'last'>(false)
  const btn = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const parashara = vs.d2.method === 'parashara' && vs.d3.method === 'parashara' && vs.d60.countFrom === 'sign' && vs.parivrittiOverride.length === 0
  // Where the menu sits: portalled to the document (the canvas's overflow and `contain: layout paint` would clip it), fixed
  // under the button and right-aligned with it, flipped above it when the room below is smaller than the menu and the
  // room above larger, and never taller than the room on its side (it scrolls inside itself then). Measured and placed
  // before the first paint; until then it is hidden.
  useLayoutEffect(() => {
    const b = btn.current?.getBoundingClientRect()
    const m = menu.current
    if (!open || !b || !m) return
    const h = m.scrollHeight
    const w = m.offsetWidth
    const below = window.innerHeight - b.bottom - MENU_GAP - MENU_EDGE
    const above = b.top - MENU_GAP - MENU_EDGE
    const down = h <= below || below >= above
    m.style.left = `${Math.max(MENU_EDGE, Math.min(b.right - w, window.innerWidth - w - MENU_EDGE))}px`
    m.style.top = down ? `${b.bottom + MENU_GAP}px` : 'auto'
    m.style.bottom = down ? 'auto' : `${window.innerHeight - b.top + MENU_GAP}px`
    m.style.maxHeight = `${Math.max(0, Math.floor(down ? below : above))}px`
    m.style.visibility = 'visible'
  }, [open])
  useEffect(() => {
    if (!open) return
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    const first = open === 'first' ? items[0] : open === 'last' ? items[items.length - 1] : (menu.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? items[0])
    first?.focus()
    const onDown = (e: MouseEvent): void => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false)
    }
    // The menu is fixed where the button was: a scroll under it (not its own), a resize or zoom, or leaving the window
    // closes it, as a native menu does.
    const onScroll = (e: Event): void => {
      if (!(e.target instanceof Node && menu.current?.contains(e.target))) setOpen(false)
    }
    const onAway = (): void => setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onAway)
    window.addEventListener('blur', onAway)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onAway)
      window.removeEventListener('blur', onAway)
    }
  }, [open])
  const pick = (it: SchemeItem): void => {
    setOpen(false)
    btn.current?.focus()
    if (it.checked) return
    void it.run().then(async () => {
      const s = await api.getSettings()
      if (s.ok && it.holds(s.value.calc)) notify(it.done)
    })
  }
  const off = (v: CalcSettings['vargas'], k: VargaKey): boolean => !v.parivrittiOverride.includes(k)
  const groups: { label: string; items: SchemeItem[] }[] = [
    {
      label: 'All sixteen',
      items: [
        {
          key: 'all',
          label: 'Parāśara for every varga',
          checked: parashara,
          run: () =>
            setCalc({
              vargas: {
                d2: { method: 'parashara' },
                d3: { method: 'parashara' },
                d60: { countFrom: 'sign' },
                parivrittiOverride: [],
              },
            }),
          holds: (c) => c.vargas.d2.method === 'parashara' && c.vargas.d3.method === 'parashara' && c.vargas.d60.countFrom === 'sign' && c.vargas.parivrittiOverride.length === 0,
          done: 'Every varga now uses the Parāśara method.',
        },
      ],
    },
    {
      label: 'D2 Horā',
      items: D2_METHODS.map((m) => ({
        key: `d2-${m}`,
        label: methodName(m),
        checked: vs.d2.method === m && off(vs, 'D2'),
        run: () =>
          setCalc({
            vargas: {
              d2: { method: m },
              parivrittiOverride: vs.parivrittiOverride.filter((k) => k !== 'D2'),
            },
          }),
        holds: (c) => c.vargas.d2.method === m && off(c.vargas, 'D2'),
        done: `D2 Horā now uses ${methodName(m)}.`,
      })),
    },
    {
      label: 'D3 Drekkāṇa',
      items: D3_METHODS.filter((m) => m !== 'somanatha' || vs.experimental || vs.d3.method === 'somanatha').map((m) => ({
        key: `d3-${m}`,
        label: m === 'somanatha' ? `${methodName(m)} (experimental)` : methodName(m),
        checked: vs.d3.method === m && off(vs, 'D3'),
        run: () =>
          setCalc({
            vargas: {
              d3: { method: m },
              parivrittiOverride: vs.parivrittiOverride.filter((k) => k !== 'D3'),
            },
          }),
        holds: (c) => c.vargas.d3.method === m && off(c.vargas, 'D3'),
        done: `D3 Drekkāṇa now uses ${methodName(m)}.`,
      })),
    },
    {
      label: 'D60 Ṣaṣṭyaṃśa',
      items: (['sign', 'aries'] as const satisfies readonly D60[]).map((c) => ({
        key: `d60-${c}`,
        label: c === 'sign' ? 'Counted from the sign' : 'Counted from Aries',
        checked: vs.d60.countFrom === c && off(vs, 'D60'),
        run: () =>
          setCalc({
            vargas: {
              d60: { countFrom: c },
              parivrittiOverride: vs.parivrittiOverride.filter((k) => k !== 'D60'),
            },
          }),
        holds: (s) => s.vargas.d60.countFrom === c && off(s.vargas, 'D60'),
        done: `D60 Ṣaṣṭyaṃśa is now counted from ${c === 'sign' ? 'the sign' : 'Aries'}.`,
      })),
    },
  ]
  const openSettings = (): void => {
    setOpen(false)
    btn.current?.focus()
    requestSettingsSection('calc:vargas')
    ws.dispatch({ t: 'overlay', overlay: { kind: 'settings' } })
  }
  return (
    <span
      className="pop-anchor"
      onKeyDown={(e) => {
        if (!open) return
        const list = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
        const i = list.indexOf(document.activeElement as HTMLElement)
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          setOpen(false)
          btn.current?.focus()
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
        } else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault()
          list[e.key === 'Home' ? 0 : list.length - 1]?.focus()
        } else if (e.key === 'Tab') {
          // the menu lives at the end of the document: Tab from it closes it and returns to its button
          e.preventDefault()
          setOpen(false)
          btn.current?.focus()
        }
      }}
    >
      <button
        ref={btn}
        type="button"
        className="ctl vg-scheme"
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => (o ? false : 'checked'))}
        onKeyDown={(e) => {
          // APG menu button: ↓ opens on the first item, ↑ on the last.
          if (open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
          e.preventDefault()
          e.stopPropagation()
          setOpen(e.key === 'ArrowDown' ? 'first' : 'last')
        }}
      >
        <span className="lbl">Scheme</span> {parashara ? <span lang="sa-Latn">Parāśara</span> : <span>Custom</span>}
        <Icon name="chevd" size={12} />
      </button>
      {open &&
        createPortal(
          <div ref={menu} id={menuId} className="view-vargas popover menu vg-menu" role="menu" aria-label="Varga scheme" style={MENU_START}>
            {groups.map((g) => (
              <div key={g.label} role="group" aria-label={g.label} className="vg-menu-g">
                <div className="vg-menu-h" aria-hidden="true">
                  <Nm mode="iast">{g.label}</Nm>
                </div>
                {g.items.map((it) => (
                  <button key={it.key} type="button" role="menuitemradio" aria-checked={it.checked} tabIndex={-1} className="menu-i" onClick={() => pick(it)}>
                    <span className="vg-check" aria-hidden="true">
                      {it.checked && <Icon name="check" size={12} />}
                    </span>
                    <span>
                      <Txt>{it.label}</Txt>
                    </span>
                  </button>
                ))}
              </div>
            ))}
            <div className="vg-menu-sep" role="separator" />
            <button type="button" role="menuitem" tabIndex={-1} className="menu-i" onClick={openSettings}>
              <span className="vg-check" aria-hidden="true" />
              <span>Every varga setting…</span>
            </button>
          </div>,
          document.body,
        )}
    </span>
  )
}

// ---------------------------------------------------------------------------------------------------
// Tiles and cards
// ---------------------------------------------------------------------------------------------------

/**
 * Rounds of the edge search judged in one chain of commits: React refuses more than 50 nested updates (a layout effect's
 * update re-renders before the commit ends), so after this many the next round starts from a microtask, a new chain,
 * still before paint.
 */
const ROUNDS_PER_CHAIN = 30

/**
 * The grid's one tile edge (U8.md §3 "One edge"; vargaView `EdgeSearch`): every chart tile is judged by its own
 * ChartView (`fitEdge`, `onFit`, the one rule every host reads) at the edge the search asks, from the tile floor up, one
 * pixel at a time, and the tiles are drawn at the least edge every one of them is whole at. Only the tiles found not
 * whole judge the edges after the first, and an edge they all hold is judged by every tile before it is taken, so a
 * round costs one scene per judge. The rounds run before paint (a judge answers in its layout effect; ROUNDS_PER_CHAIN
 * at a time, then a microtask), and the tiles stay drawn at the last edge until the search settles. A new chart, new
 * display settings, another device pixel ratio or another set of tiles starts it again, and so does a tile no longer
 * whole at the drawn edge (its fonts arrived).
 */
function useTileEdge(
  tiles: readonly VargaKey[],
  chart: ChartResult,
  display: DisplaySettings,
  groups: unknown,
  dpr: number,
): { search: EdgeSearch; judge: (v: VargaKey) => TileJudge; onJudged: (v: VargaKey, at: number, round: number, fits: boolean) => void } {
  const [search, setSearch] = useState<EdgeSearch>(() => edgeSearchStart())
  // the search as last set (state lags a commit; a second answer in the same commit must not step it twice)
  const live = useRef(search)
  const tilesRef = useRef(tiles)
  const answers = useRef(new Map<VargaKey, { at: number; round: number; fits: boolean }>())
  const chain = useRef({ rounds: 0, open: false })
  const put = useCallback((next: EdgeSearch) => {
    live.current = next
    const c = chain.current
    // the chain's rounds all run in this task; the microtask after it starts the count again
    if (!c.open) {
      c.open = true
      queueMicrotask(() => {
        c.rounds = 0
        c.open = false
      })
    }
    c.rounds += 1
    if (c.rounds <= ROUNDS_PER_CHAIN) setSearch(next)
    // flushSync: an update from a microtask would otherwise wait for the scheduler, after a paint
    else queueMicrotask(() => flushSync(() => setSearch(next)))
  }, [])
  const restart = useCallback(() => {
    answers.current.clear()
    const s = live.current
    put(edgeSearchStart(s.edge, s.round + 1))
  }, [put])
  useLayoutEffect(() => {
    tilesRef.current = tiles
  }, [tiles])
  // a new array of the same tiles is not a new grid
  const tilesKey = tiles.join(' ')
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    restart()
  }, [tilesKey, chart, display, groups, dpr, restart])
  const onJudged = useCallback(
    (v: VargaKey, at: number, round: number, fits: boolean) => {
      answers.current.set(v, { at, round, fits })
      const s = live.current
      if (s.probe === null) {
        if (edgeRestarts(s, v, at, fits)) restart()
        return
      }
      if (round !== s.round || at !== s.probe) return
      const judges = edgeJudges(s, tilesRef.current) as readonly VargaKey[]
      const got = judges.map((j) => answers.current.get(j))
      if (got.some((a) => a === undefined || a.round !== s.round || a.at !== s.probe)) return
      put(edgeSearchStep(s, judges.filter((_, i) => got[i]?.fits === false)))
    },
    [put, restart],
  )
  const judges = useMemo(() => new Set(edgeJudges(search, tiles)), [search, tiles])
  const judge = useCallback(
    (v: VargaKey): TileJudge => (search.probe !== null && judges.has(v) ? { at: search.probe, round: search.round } : { at: search.edge, round: -1 }),
    [search, judges],
  )
  return { search, judge, onJudged }
}

/**
 * How a chart tile is judged in the grid's edge search (`useTileEdge`): the edge its chart is judged at (ChartView
 * `fitEdge`) and the round it answers for, -1 when it is not a judge of the current round (it is then judged at the
 * drawn edge, which costs nothing: the drawn scene answers).
 */
interface TileJudge {
  at: number
  round: number
}

/**
 * A varga tile: the 24 px "Enlarge" header (key, IAST name and, for the sixteen, the method caption or the flag on
 * the right) over the chart. An extra's header holds the key and name only; its foot holds the method caption and the
 * flag, so a long name (D144 Dvādaśa-dvādaśāṃśa) and its method never share one tile width.
 *
 * Every tile of the view is drawn at the grid's one edge (`edge`, `useTileEdge`: the least edge from the 202 px tile
 * floor at which every chart tile is whole, U8.md §3 "One edge"), its chart judged at the edge the search asks of it
 * (`judge`) and its answer passed back (`onJudged`). No tile is drawn double: the grid's small multiples share one edge,
 * so every frame stands on its row's and its column's lines, and the tiles read in BPHS order.
 */
function Tile({
  chart,
  varga,
  onEnlarge,
  extra,
  edge,
  judge,
  onJudged,
  hora,
}: {
  chart: ChartResult
  varga: VargaKey
  onEnlarge: (v: VargaKey) => void
  extra?: boolean
  edge: number
  judge: TileJudge
  onJudged: (v: VargaKey, at: number, round: number, fits: boolean) => void
  hora: { set: ChartTokenSet; halves: readonly HoraHalf[] } | null
}): React.JSX.Element {
  const vc = chart.vargas.charts[varga]
  const method = vc?.method ?? 'parashara'
  const m = methodInfo(varga, method)
  const flagged = vc?.experimental ? 'experimental' : vc?.unverified ? 'unverified' : null
  const flagWord = flagged === 'experimental' ? 'Experimental' : flagged === 'unverified' ? 'Unverified' : null
  const { at, round } = judge
  const onFit = useCallback((fits: boolean) => onJudged(varga, at, round, fits), [onJudged, varga, at, round])
  return (
    <div className={`vcell${extra ? ' extra-varga' : ''}`} data-varga-cell={varga}>
      <button
        type="button"
        className="vcell-h"
        data-enlarge={varga}
        aria-label={`Enlarge ${vargaTitle(varga)}${flagWord ? `, ${flagWord.toLowerCase()}` : ''}`}
        title={methodTitle(varga, method)}
        onClick={() => onEnlarge(varga)}
      >
        <span className="k">{varga}</span>
        <span className="n" lang="sa-Latn">
          {VARGA_NAMES[varga]}
        </span>
        {!extra && (
          <span className="sch">
            {flagged ? (
              <Badge kind={flagged}>{flagWord}</Badge>
            ) : (
              <span>
                <Txt>{m.caption}</Txt>
              </span>
            )}
          </span>
        )}
      </button>
      <div className="vchart">
        {hora ? (
          <HoraFigure chart={chart} halves={hora.halves} set={hora.set} chartId={`vg-${varga}`} title={vargaTitle(varga)} edge={edge} />
        ) : (
          <ChartView chart={chart} varga={varga} chartId={`vg-${varga}`} title={vargaTitle(varga)} compact size={edge} fitEdge={at} onFit={onFit} />
        )}
      </div>
      {extra && (
        <div className="vcell-f">
          <span className="vcell-f-t">
            <Txt>{m.caption}</Txt>
          </span>
          {flagged && <Badge kind={flagged}>{flagWord}</Badge>}
        </div>
      )}
    </div>
  )
}

/** The device pixel ratio, re-read when it changes (a zoom or a move to another display), as ChartView reads it. */
function useDpr(): number {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const on = (): void => setDpr(window.devicePixelRatio || 1)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [dpr])
  return dpr
}

/** SCOPE I4: the smallest data text, 10 px. */
const DATA_MIN = 10

let faceCtx: CanvasRenderingContext2D | null | undefined
const faceInkCache = new Map<string, Ink>()

/**
 * Advance and ink of a run in a laid-out element's own face (its computed family: Inter, or the Devanagari face of a
 * `lang` run), as ChartView measures a chart's glyphs (canvas TextMetrics, `actualBoundingBox`). Null without a canvas.
 */
function faceMeasure(family: string, gen: number): { tw: TextWidth; ink: InkOf } | null {
  if (faceCtx === undefined) faceCtx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  const ctx = faceCtx
  if (!ctx) return null
  return {
    tw: (text, size, weight, ls = 0) => {
      ctx.font = `${weight} ${size}px ${family}`
      return ctx.measureText(text).width + ls * [...text].length
    },
    ink: (text, size, weight) => {
      const key = `${gen}|${family}|${weight}|${size}|${text}`
      const hit = faceInkCache.get(key)
      if (hit) return hit
      ctx.font = `${weight} ${size}px ${family}`
      const m = ctx.measureText(text)
      const ink = { lsb: -m.actualBoundingBoxLeft, rsb: m.width - m.actualBoundingBoxRight, top: m.actualBoundingBoxAscent, foot: m.actualBoundingBoxDescent }
      faceInkCache.set(key, ink)
      return ink
    },
  }
}

/** A horā token's drawn rules and keyboard ring (HoraFigure lays them out after measuring). */
interface HoraTokGeo {
  /** In the frame of the figure's rules SVG (`vg-hora-rl`), placed from its origin as painted (horaRules `ruleInFrame`). */
  rules: HoraRule[]
  /** The ring's insets from the token's box: the ink box's edges less 2.5 px, each on the device grid. */
  ring: { t: number; r: number; b: number; l: number }
}

/** A value to 1/64 px, Chromium's layout unit: two measures of one layout compare equal. */
const lu = (v: number): number => Math.round(v * 64) / 64

/**
 * The horā tokens' rules and rings from the tokens as laid out (model/horaRules): each token's baseline (a 0 × 0
 * inline-block probe stands on it), its abbreviation's advance and face, its run's and its arrow's place, then the
 * rules placed as a chart places them, moved into the frame of the figure's one rules SVG (`frame`), and the ring round
 * the whole ink, turned into the token box's px.
 */
function measureHora(
  halves: readonly HoraHalf[],
  els: ReadonlyMap<string, HTMLElement>,
  frame: SVGSVGElement | null,
  o: { lagnaVaries: boolean; superscript: boolean; dpr: number; llDrawn: boolean; gen: number; ab: number; marks: (t: ChartToken) => { parts: readonly MarkPart[] } },
): Record<string, HoraTokGeo> | null {
  const out: Record<string, HoraTokGeo> = {}
  // the rules SVG's origin as laid out; a figure not laid out (0 × 0) has nothing to measure
  const fr = frame?.getBoundingClientRect()
  if (!fr || fr.width === 0 || fr.height === 0) return null
  const origin = { x: fr.left, y: fr.top }
  for (const h of halves) {
    const lay: HoraTokLayout[] = []
    let tw: TextWidth | null = null
    let ink: InkOf | null = null
    let mkTw: TextWidth | null = null
    let mkInk: InkOf | null = null
    for (const t of h.tokens) {
      const el = els.get(t.id)
      const ab = el?.querySelector<HTMLElement>(':scope > .ab')
      const abProbe = ab?.querySelector<HTMLElement>(':scope > .bl')
      // a token not laid out (out of the document, or under `display: none`) has no boxes to measure
      if (!el || !ab || !abProbe || el.getClientRects().length === 0) return null
      const st = getComputedStyle(ab)
      const face = faceMeasure(st.fontFamily, o.gen)
      if (!face) return null
      tw ??= face.tw
      ink ??= face.ink
      const r = ab.getBoundingClientRect()
      const mkEl = el.querySelector<HTMLElement>(':scope > .mk')
      const mkProbe = mkEl?.querySelector<HTMLElement>(':scope > .bl')
      let mk: HoraTokLayout['mk'] = null
      if (mkEl && mkProbe) {
        const ms = getComputedStyle(mkEl)
        const mf = faceMeasure(ms.fontFamily, o.gen)
        if (!mf) return null
        mkTw ??= mf.tw
        mkInk ??= mf.ink
        const mr = mkEl.getBoundingClientRect()
        const ls = parseFloat(ms.letterSpacing)
        mk = { x: mr.left, w: mr.width, base: mkProbe.getBoundingClientRect().top, size: parseFloat(ms.fontSize), ls: Number.isFinite(ls) ? ls : 0, text: mkEl.textContent ?? '', parts: o.marks(t).parts }
      }
      const arEl = el.querySelector<SVGSVGElement>(':scope > svg.arw')
      let arrow: HoraTokLayout['arrow'] = null
      if (arEl) {
        const ar = arEl.getBoundingClientRect()
        // the room its rule may take: from the end of what stands before it (the run less its trailing tracking, or the
        // abbreviation) to the drawing's right edge
        const lo = mk ? mk.x + mk.w - mk.ls : r.right
        arrow = { x: ar.left, foot: ar.bottom, ab: o.ab, lo, hi: ar.right, varies: t.arrowVaries && !t.varies }
      }
      lay.push({
        id: t.id,
        x: r.left,
        wa: r.width,
        base: abProbe.getBoundingClientRect().top,
        abbr: t.abbr,
        size: parseFloat(st.fontSize),
        weight: (Number(st.fontWeight) >= 600 ? 600 : Number(st.fontWeight) >= 500 ? 500 : 400) as 400 | 500 | 600,
        hang: hangsBelow(t.abbr),
        ll: t.ll && o.llDrawn,
        varies: t.varies,
        mk,
        arrow,
      })
    }
    if (!tw || !ink) continue
    const placed = horaRules(lay, { lagnaVaries: o.lagnaVaries, superscript: o.superscript, dpr: o.dpr, tw, ink, mkTw: mkTw ?? tw, mkInk: mkInk ?? ink })
    for (const [id, g] of placed) {
      const el = els.get(id)
      if (!el) continue
      const b = el.getBoundingClientRect()
      const ring = ringBox(g.ink, o.dpr)
      out[id] = {
        rules: g.rules.map((q) => ruleInFrame(q, origin, o.dpr)),
        ring: { t: lu(ring.y0 - b.top), r: lu(b.right - ring.x1), b: lu(b.bottom - ring.y1), l: lu(ring.x0 - b.left) },
      }
    }
  }
  return out
}

/** A horā's name: `Sun’s horā` in English labels, `Sūrya horā` in IAST, `सूर्य होरा` in Devanagari. */
function horaName(lord: PlanetId, mode: LabelMode): { text: string; lang: string | undefined } {
  if (mode === 'en') return { text: `${pointName(lord, 'en')}’s horā`, lang: undefined }
  return mode === 'hi' ? { text: `${pointName(lord, 'hi')} होरा`, lang: 'sa-Deva' } : { text: `${pointName(lord, 'iast')} horā`, lang: 'sa-Latn' }
}

/**
 * A horā token's ↑ / ↓ dignity arrow, the chart's own shape (chartScene `arrowPath`: 0.66 ab tall, its top 0.72 ab over
 * the baseline, arms ±2.3 px, ARROW_W wide, a 1.3 px round stroke in neutral ink, never red or green), set 1.5 px after
 * the abbreviation or its marker run as the packer sets it (layout `tokenWidth`). The drawing's foot is the token's
 * baseline (a flex item's synthesized baseline is its bottom edge), so the arrow stands where a chart draws it.
 */
function HoraArrow({ dir, ab }: { dir: 'up' | 'down'; ab: number }): React.JSX.Element {
  // the ink's top over the baseline: the arrow's top and half its stroke
  const h = Math.ceil(0.72 * ab + 0.65)
  return (
    <svg className="arw" data-dir={dir} width={ARROW_W} height={h} viewBox={`0 0 ${ARROW_W} ${h}`} aria-hidden="true" focusable="false">
      <path d={arrowPath(0, h, dir, ab)} />
    </svg>
  )
}

/**
 * The Parāśara D2 tile drawn as the text reads it (BPHS 6.5–6; vargaView `horaHalves`): one frame at the grid's edge
 * (202 px at the tile floor) on the tile's lines, split in two by a chart line, the Sun's horā (Leo) above the Moon's
 * (Cancer). Each half names its sign and horā in the corner, as a South chart names its signs, and holds its tokens set
 * exactly as the neighbouring tiles set theirs (chartScene's size class at that edge and device pixel ratio: 600 abbreviations,
 * the class's marks, `horaMarks`: R in XS, and from S up R, C and the ↑ / ↓ arrow, the marker run raised as the charts
 * raise it, a Latin suffix to the cap line and a Devanagari व as a superscript, the rows a
 * chart's pitch apart, the Lagna in --lagna, the Lagna lord's rule, the "varies" grey and dotted rule of an unknown time,
 * secondary points at 500 in --text-2), centred under the corner caption. It answers the focus as a varga tile does
 * (ChartView `compact`): the half holding the focused graha, or the house focused in another chart counted from this
 * chart's own Lagna, takes the focus wash, and the grahas unrelated to a focused graha are dimmed; no pill.
 *
 * It is operated as a chart is (ChartView, DESIGN §6): the two halves are its hit shapes (a house each, s × s/2,
 * the pointer targets), one Tab stop between them; ← → (and Home / End) move between the halves, ↑ ↓ step a 1.5 px
 * accent ring through a half's tokens (each spoken as it is reached), Enter or Space selects the ringed graha or else
 * the half's house, Esc steps back from a token to its half. A click on a token selects its graha, elsewhere in a half
 * its house; a second click clears it ("Selection cleared"). The tokens are virtual items, as a chart's are.
 * Twelve-house D2 (the enlarged dialog, the Matrix, the Overview slots, and every other D2 method) is unchanged.
 * Under an unknown birth time each half lists its natal grahas in graha order, as every chart card does (SCOPE C80,
 * C100; labels `inGrahaOrder`): each such graha's token is titled `GRAHA_ORDER_TITLE`, and the figure's name ends once
 * with `GRAHA_ORDER_SPOKEN` (it holds no transit band).
 */
export function HoraFigure({ chart, halves, set, chartId, title, edge }: { chart: ChartResult; halves: readonly HoraHalf[]; set: ChartTokenSet; chartId: string; title: string; edge: number }): React.JSX.Element {
  const { display, mode, announce } = useApp()
  const { selection, select } = useSelectionOnly()
  const dpr = useDpr()
  // the faces' generation: the tokens are measured again once the bundled faces are in
  const fontsGen = useFontsReady()
  const boxRef = useRef<HTMLDivElement>(null)
  // each token's element, for the rules and the ring placed from the tokens as laid out (`measureHora`)
  const tokEls = useRef(new Map<string, HTMLElement>())
  // the one SVG every rule of the figure is drawn in (`vg-hora-rl`), placed from its origin as painted
  const rulesRef = useRef<SVGSVGElement>(null)
  const [geo, setGeo] = useState<{ key: string; map: Readonly<Record<string, HoraTokGeo>> }>({ key: '', map: {} })
  const [width, setWidth] = useState<number | null>(null)
  // bumped whenever the tile's track is laid out anew (a resize, or the tab put back in the document: Settings, Home
  // or another tab was in front), so the rules and rings are measured from the tokens as they then stand
  const [laidOut, setLaidOut] = useState(0)
  useLayoutEffect(() => {
    const el = boxRef.current?.parentElement
    if (!el) return
    const ro = new ResizeObserver(() => {
      setWidth(el.getBoundingClientRect().width || null)
      setLaidOut((n) => n + 1)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // the tile's edge, as ChartView measures a compact chart given `size`: the grid's edge, or less where the track is
  // narrower; the type is the neighbouring charts' (the size class at the grid's edge)
  const s = width === null ? edge : Math.max(120, Math.min(edge, Math.floor(width) - 2))
  const script = display.labels.script
  const deva = script === 'hi' ? 'sa-Deva' : undefined
  const letters = useMemo(() => markerLetters(script), [script])
  // the class the charts draw this run in (chartScene `buildScene`): a Devanagari run is a superscript in every class
  // (`superscriptMarks`, issue U2-w2c-1: on its token's baseline व joined the headline, retrograde Saturn read `शव`)
  const z = useMemo(() => sizeClass(edge, dpr, isDevanagariRun(letters.R + letters.C)), [edge, dpr, letters])
  const llDrawn = display.chartAids.lagnaLordUnderline
  // a half's tokens as the chart packer reads them (chartScene `packToken`), for the row pitch the charts keep: the
  // class's marks (R in XS; R, C and the arrow from S up, `horaMarks`)
  const packOf = (t: ChartToken): PackToken => {
    const hm = horaMarks(t, z, letters)
    return {
      id: t.id,
      abbr: t.abbr,
      mk: hm.mk,
      arrow: hm.arrow,
      degText: () => '',
      kind: t.kind,
      as: t.as,
      ll: t.ll && llDrawn,
      sel: false,
      vu: t.varies && !(t.ll && llDrawn) && hangsBelow(t.abbr),
      hang: hangsBelow(t.abbr),
    }
  }
  const aspects = { kind: display.aspects.kind, grades: display.aspects.grades, on: display.aspects.mode !== 'off' }
  const focus: FocusObject = useMemo(() => {
    if (!selection || !selectionVisibleIn(selection, chartId, display.sync.selection)) return null
    if (selection.kind === 'graha') return { kind: 'graha', code: selection.code }
    const sign = mappedSign(selection, set.lagnaSign, display.sync.houseMapping)
    return sign === null ? null : { kind: 'sign', sign, dimD1: true }
  }, [selection, chartId, display.sync.selection, display.sync.houseMapping, set.lagnaSign])
  const flags = focusFlags(chart, set, focus, aspects)
  const selected = focus?.kind === 'graha' ? focus.code : null
  // the inclusive count from the Lagna's sign, both 1-based (IR-SKY R23: the shared count, not a copy of it)
  const houseOf = (sign: number): number => houseOfSign(sign, set.lagnaSign)

  // keyboard: the half that is the Tab stop, and the token ringed in it (a virtual item)
  const [kbd, setKbd] = useState<number>(halves[0]?.sign ?? 5)
  const [ring, setRing] = useState<string | null>(null)
  const halfRefs = useRef(new Map<number, HTMLDivElement>())
  const selectGraha = (code: PointId): void => {
    const same = selected === code
    select(same ? null : { kind: 'graha', code, chartId })
    announce(same ? 'Selection cleared' : `${pointEnglish(code)} selected`)
  }
  const selectHouse = (sign: number): void => {
    const same = focus?.kind === 'sign' && focus.sign === sign
    select(same ? null : { kind: 'house', h: houseOf(sign), chartId, lagnaSign: set.lagnaSign })
    if (same) announce('Selection cleared')
  }
  const halfWords = (h: HoraHalf): string => {
    const signWords = `${signName(h.sign - 1, mode === 'hi' ? 'iast' : mode)}${mode === 'en' ? '' : ` (${signEnglish(h.sign - 1)})`}`
    return `${horaName(h.lord, 'en').text}, ${signWords}`
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, h: HoraHalf): void => {
    const list = h.tokens
    const cur = ring === null ? null : (list.find((t) => t.id === ring) ?? null)
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (cur && cur.kind === 'natal' && cur.point) selectGraha(cur.point)
      else selectHouse(h.sign)
      return
    }
    if (e.key === 'Escape' && cur) {
      // back from the graha to its half; the next Escape is the shell's (clear the focus)
      e.preventDefault()
      e.stopPropagation()
      setRing(null)
      announce(halfWords(h))
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!list.length) {
        announce(`${halfWords(h)}, empty`)
        return
      }
      const i = cur ? list.indexOf(cur) : -1
      const j = e.key === 'ArrowDown' ? (i + 1) % list.length : i <= 0 ? list.length - 1 : i - 1
      const t = list[j]
      setRing(t?.id ?? null)
      if (t) announce(t.spoken)
      return
    }
    const at = halves.indexOf(h)
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? halves.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const next = halves[(to + halves.length) % halves.length]
    if (!next) return
    setKbd(next.sign)
    setRing(null)
    halfRefs.current.get(next.sign)?.focus()
  }
  const half = s / 2
  const lagnaOpen = set.lagnaVaries ? ` (${VARIES})` : ''
  // the order basis a natal graha states in its title where the halves list them in graha order (SCOPE C80, C100)
  const basis = inGrahaOrder(chart) ? GRAHA_ORDER_TITLE : null
  const label = `${title}, the Sun’s and the Moon’s horās, Lagna ${signEnglish(set.lagnaSign - 1)}${lagnaOpen}${basis !== null ? `. ${GRAHA_ORDER_SPOKEN}` : ''}`
  // SCOPE I4: data text is 10 px or more, so the R run and a secondary point keep that floor where the class's DPR 2
  // sizes are 9 px (the charts' own 9 px markers are U2's, tolerated in its type audit as an open item)
  const ab = Math.max(DATA_MIN, z.ab)
  const mk = Math.max(DATA_MIN, z.mk)
  // The R run rises from its token's baseline as every chart raises it (chartScene: `SUP_RISE · ab` for a superscript,
  // after its 1 px lead; a Latin XS / S suffix to the token's cap line, `baselineRise`, with no lead), so `MaR` never
  // reads as one word on the baseline and a Devanagari व never joins its graha's headline (`शव`, issue U2-w2c-1). The
  // rise is whole device pixels, as a chart snaps its run's baseline (`snapBase`), so the run stands as far off its
  // token here as in the tile beside it (3.86 px is drawn 4 at DPR 2).
  const rise = snapBase(z.superscript ? SUP_RISE * ab : baselineRise(ab, mk), dpr)
  const style = {
    '--hr-ab': `${ab}px`,
    '--hr-mk': `${mk}px`,
    '--hr-sec': `${Math.max(DATA_MIN, z.sec)}px`,
    '--hr-row': `${z.row}px`,
    '--hr-gap': `${z.gap}px`,
    '--hr-mk-ls': `${z.mkLs}px`,
    '--hr-mk-gap': `${z.mkGap ?? z.gap}px`,
    '--hr-mk-rise': `${rise}px`,
    '--hr-mk-lead': `${z.mkLead}px`,
    width: s + 2,
    height: s + 2,
  } as CSSProperties
  // The row pitch the packer keeps, from the sizes drawn here: the 10 px floor can set the R run at the token's own size
  // (an XS class's 9 px run), and a Latin run raised to the cap line then tops the 0.78 ab the packer allows a glyph
  // (`llExtra`): the run's ink top (its rise and SUP_CAP of its size, snap included) is the class's `supTop`, so a run
  // under a rule keeps LL_CLEAR from it and one under a glyph SUP_CLEAR (`supExtra`), Latin as Devanagari (w2r #25).
  const zDrawn = { ...z, ab, mk, sec: Math.max(DATA_MIN, z.sec), supTop: rise + SUP_CAP * mk + z.snapPad }
  // once the tokens are laid out (and again whenever what lays them out changes: the tokens, the class, the tile's edge,
  // the faces, the device pixel ratio, the track laid out anew): the rules and the rings from the tokens as laid out,
  // set only when they move. A tile not laid out (out of the document, or under `display: none`) has no boxes, so
  // `measureHora` gives nothing and the tile keeps what it had; the track's ResizeObserver measures it again once it is
  // laid out (`laidOut`). A tab shown again is laid out before these effects run: its host joins the document first
  // (AppShell `HostAttach`, SCOPE C147). Before C147 it joined after them, every box was 0 × 0 at the origin, and the
  // w2r f3 run drew the unknown-time chart's dotted rules 1 px long at each token's corner on the way back from Settings.
  useLayoutEffect(() => {
    const map = measureHora(halves, tokEls.current, rulesRef.current, { lagnaVaries: set.lagnaVaries, superscript: z.superscript, dpr, llDrawn, gen: fontsGen, ab, marks: (t) => horaMarks(t, z, letters) })
    if (!map) return
    const key = JSON.stringify(map)
    setGeo((g) => (g.key === key ? g : { key, map }))
  }, [halves, set.lagnaVaries, z, dpr, llDrawn, fontsGen, ab, letters, s, laidOut])
  return (
    <div ref={boxRef} className="vg-hora-box">
      <figure className="vg-hora" role="group" aria-roledescription="chart" aria-label={label} data-varga="D2" data-chart-id={chartId} data-s={s} style={style}>
        <svg className="vg-hora-svg" width={s + 2} height={s + 2} viewBox={`0 0 ${s + 2} ${s + 2}`} aria-hidden="true" focusable="false">
          <rect className="vg-hora-bg" x={1} y={1} width={s} height={s} />
          {halves.map((h, i) =>
            flags.focusSign === h.sign ? <rect key={h.sign} className="vg-hora-wash" data-sign={h.sign} x={1} y={1 + i * half} width={s} height={half} /> : null,
          )}
          <line className="vg-hora-ln" x1={1} y1={1 + half} x2={1 + s} y2={1 + half} />
          <rect className="frame" x={1} y={1} width={s} height={s} />
        </svg>
        {halves.map((h, i) => {
          const nm = horaName(h.lord, mode)
          const spokenSel = selected && h.tokens.some((t) => t.point === selected) ? `; ${pointEnglish(selected)} selected` : ''
          const spoken = `${halfWords(h)}, house ${houseOf(h.sign)}${lagnaOpen}${h.tokens.length ? `; ${h.tokens.map((t) => t.spoken).join(', ')}` : '; empty'}${spokenSel}`
          return (
            <div
              key={h.sign}
              ref={(el) => {
                if (el) halfRefs.current.set(h.sign, el)
                else halfRefs.current.delete(h.sign)
              }}
              className="vg-hora-half"
              role="button"
              tabIndex={h.sign === kbd ? 0 : -1}
              aria-pressed={focus?.kind === 'sign' && focus.sign === h.sign}
              aria-label={spoken}
              data-sign={h.sign}
              style={{ top: 1 + i * half, height: half }}
              onKeyDown={(e) => onKeyDown(e, h)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setRing(null)
              }}
              onClick={(e) => {
                setKbd(h.sign)
                const tok = (e.target as Element).closest<HTMLElement>('.tk[data-point]')
                const code = tok?.getAttribute('data-point') as PointId | null | undefined
                if (code) selectGraha(code)
                else selectHouse(h.sign)
              }}
            >
              <span className="vg-hora-cap" aria-hidden="true">
                <span className="sa" lang={deva}>
                  {signAbbr(h.sign - 1, script)}
                </span>
                {' · '}
                <span lang={nm.lang}>{nm.text}</span>
              </span>
              {/* rows one pitch apart as a chart's (layout `rowExtra`): a superscript clears the row above it, the
                  Lagna lord's rule the row below */}
              <span className="vg-hora-toks" aria-hidden="true" style={{ '--hr-row-gap': `${rowExtra(h.tokens.map(packOf), zDrawn)}px` } as CSSProperties}>
                {h.tokens.map((t) => {
                  const dim = flags.dim.has(t.id)
                  const natal = t.kind === 'natal' && t.point !== null
                  const cls = `tk${t.as ? ' as' : ''}${t.kind === 'secondary' ? ' sec' : ''}${dim ? ' dim' : ''}${t.varies ? ' vy' : ''}${t.id === ring ? ' ring' : ''}${natal && t.point === selected ? ' sel' : ''}`
                  // the class's marks (chartScene: R in XS; R, C and the ↑ / ↓ arrow from S up). A run whose letters
                  // are all open greys whole; one of which only some letters are open greys those alone (ChartView)
                  const hm = horaMarks(t, z, letters)
                  const runOpen = hm.parts.length > 0 && hm.parts.every((q) => q.vy)
                  const g = geo.map[t.id]
                  // the ring 1 px round the token's whole ink (its glyphs, run, arrow and rules), from the measured ink
                  const ringAt = g ? ({ '--ink-t': `${g.ring.t + 2.5}px`, '--ink-r': `${g.ring.r + 2.5}px`, '--ink-b': `${g.ring.b + 2.5}px`, '--ink-l': `${g.ring.l + 2.5}px` } as CSSProperties) : undefined
                  return (
                    <span
                      key={t.id}
                      ref={(el) => {
                        if (el) tokEls.current.set(t.id, el)
                        else tokEls.current.delete(t.id)
                      }}
                      className={cls}
                      data-id={t.id}
                      data-point={natal ? (t.point ?? undefined) : undefined}
                      title={basis !== null && natal && !t.as ? basis : undefined}
                      style={ringAt}
                    >
                      {/* `.bl`: a 0 × 0 probe on the run's baseline, from which the rules are placed */}
                      <span className="ab" lang={deva}>
                        <i className="bl" />
                        {t.abbr}
                      </span>
                      {hm.mk && (
                        <span className={`mk${runOpen ? ' vy' : ''}`} lang={deva}>
                          <i className="bl" />
                          {!runOpen && hm.parts.some((q) => q.vy)
                            ? hm.parts.map((q, i) => (
                                <span key={i} className={q.vy ? 'vy' : undefined}>
                                  {q.text}
                                </span>
                              ))
                            : hm.mk}
                        </span>
                      )}
                      {/* a varga's arrow is its sign's (labels `Open.arrow` is D1's alone): open exactly when the token is */}
                      {hm.arrow && <HoraArrow dir={hm.arrow} ab={ab} />}
                    </span>
                  )
                })}
              </span>
            </div>
          )
        })}
        {/* The rules as a chart draws them (model/horaRules): the Lagna lord's, the open sign's underline, an open
            letter's dotted rule; whole dashes on the device grid. All in one SVG over the figure, as a chart's are in
            its one SVG, each token's in a group named by its id: drawn in a 1 × 1 SVG on each token, at the token's
            fractional origin, every rule was painted half a device pixel off the grid (Wave 2A residue, QA). */}
        <svg ref={rulesRef} className="vg-hora-rl" width={s + 2} height={s + 2} viewBox={`0 0 ${s + 2} ${s + 2}`} aria-hidden="true" focusable="false">
          {halves.flatMap((h) =>
            h.tokens.map((t) => {
              const g = geo.map[t.id]
              if (!g || g.rules.length === 0) return null
              return (
                <g key={t.id} data-tk={t.id} data-half={h.sign}>
                  {g.rules.map((q, i) => (
                    <line key={i} className={q.cls} data-of={q.cls === 'mu' ? 'mark' : 'abbr'} x1={q.x1} x2={q.x2} y1={q.y} y2={q.y} strokeDasharray={q.dash ? `${q.dash.dash} ${q.dash.gap}` : undefined} />
                  ))}
                </g>
              )
            }),
          )}
        </svg>
      </figure>
    </div>
  )
}

function VimshopakaCard({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { calc } = useApp()
  const num = useNum()
  const rows = vimshopakaRows(chart, 'shodasavarga')
  // the UNVERIFIED settings in force, named in the foot's title: the one-line foot has no room for their Badges, which
  // the view's rules note above the grid draws (SCOPE C142, IN-strata §5)
  const rules = unverifiedRules(chart.settings.vargas.vimshopaka)
  const rulesSaid = rules.length > 0 ? `. Unverified rules in force: ${rules.map((r) => r.text).join('; ')}.` : ''
  // the score column as wide as the widest score text the card prints (a day's range is about twice a score's), at
  // least its 34 px, so every bar of the card keeps one length (IN-strata §4, The host surfaces)
  const scoreW = Math.max(34, ...rows.map((r) => Math.ceil(kitMeasure(num(scoreDayText(r.day)), 11, 400)) + 1))
  return (
    <div className="vcell extra" role="group" aria-label="Viṃśopaka, Ṣoḍaśavarga, of 20" style={{ '--vb-r': `${scoreW}px` } as CSSProperties}>
      <div className="vcell-h is-label">
        <span className="k" lang="sa-Latn">
          Viṃśopaka
        </span>{' '}
        <span className="sch">
          {num(16)} vargas · of {num(20)}
        </span>
      </div>
      <div className={`xcard${rows.length > 7 ? ' dense' : ''}`}>
        {rows.map((r) => (
          <div key={r.planet} className="vb" title={num(cardTitle(r.day, r.grades, r.grade, calc.vargas.vimshopaka.grading))}>
            <b>
              <Graha code={r.planet} full={false} />
            </b>
            <DayBar day={r.day} cls="bar" />
            <span className="r num">
              <ScoreDay day={r.day} num={num} />
            </span>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="empty-well vg-empty">
            <Icon name="scale" size={14} />
            <p>No scores for this chart.</p>
          </div>
        )}
        {/* the one tick phrase of every Viṃśopaka bar (this card, the table's heading, Strength's panel): TICKS_AT. The
            weights are named by their author alone (VIM_CARD_WEIGHTS): "Parāśara weights · ticks at 5, 10 and 15" is
            205 px at 11 px, and the foot is one 177 px line (QA coh-q1: it was cut at "10 ar"). The table's note under
            the grid names them in full. */}
        <div className="foot" title={num(`${weightsLabel('shodasavarga', calc.vargas.vimshopaka.saptavargaWeights)} · ${TICKS_AT}${rulesSaid}`)}>
          <span lang="sa-Latn">{VIM_CARD_WEIGHTS}</span> · {num(TICKS_AT)}
        </div>
      </div>
    </div>
  )
}

/**
 * A Viṃśopaka card row's title: the score and grade over the birth day, as the table prints them (`9.82 of 20: Some good
 * effects`; `12.57 to 16.52 of 20 over the birth day: Middling and Wholly favourable`; `undetermined`).
 */
function cardTitle(day: DayRange | null, grades: readonly string[] | null, grade: string, grading: CalcSettings['vargas']['vimshopaka']['grading']): string {
  const score = day === null ? UNDETERMINED : day.lo === day.hi ? `${scoreDayText(day)} of 20` : `${truncFixed(day.lo, 2)} to ${truncFixed(day.hi, 2)} of 20 over the birth day`
  const g = scoreWords({ grading }, { scoreDay: day, grades: grades === null ? null : [...grades] })
  return `${score}: ${grades === null ? UNDETERMINED : (g.grades ?? grade)}`
}

/**
 * The Viṃśopaka bala table's grade over the birth day (IN-strata §4, The host surfaces; T1-04: the word alone, a day's
 * span `bands a–b of 4`): the word where the day takes one grade; `bands a–b of 4`, titled with the grades' words, where
 * it takes several; `undetermined` in the varies mark where the engine gave no grades of a listed grade. Exported as
 * `ScoreDay` is.
 */
export function GradeDay({ r, grading, num }: { r: VimshopakaRow; grading: CalcSettings['vargas']['vimshopaka']['grading']; num: (x: string | number) => string }): React.JSX.Element {
  if (r.grades === null) return <Undetermined />
  const w = scoreWords({ grading }, { scoreDay: r.day, grades: [...r.grades] })
  if (w.grades !== null && w.band !== null)
    return (
      <span className="vg-rng" title={num(gradesDayTitle(grading, w.grades))}>
        {num(w.band)}
        <span className="visually-hidden">{`: ${w.grades}, over the birth day`}</span>
      </span>
    )
  return r.gradeLang === 'sa' ? <span lang="sa-Latn">{r.grade}</span> : <>{r.grade}</>
}

function SameSignCard({ chart, singleKeys }: { chart: ChartResult; singleKeys: boolean }): React.JSX.Element {
  const { display } = useApp()
  const num = useNum()
  const rows = sameSignRows(chart)
  return (
    <div className="vcell extra" role="group" aria-label="Same sign as D1, of 16 vargas">
      <div className="vcell-h is-label">
        <span className="k">Same sign as D1</span> <span className="sch">of {num(16)}</span>
      </div>
      <div className="xcard">
        {rows.map((r) => {
          const kept = SHODASHAVARGA_KEYS.filter((_, i) => r.same[i])
          const open = SHODASHAVARGA_KEYS.filter((_, i) => r.varies[i])
          return (
            <div key={r.point} className="sd">
              <b className={r.point === 'As' ? 'lg' : undefined} aria-hidden="true">
                {pointAbbr(r.point, display)}
              </b>
              <span className="dots" aria-hidden="true">
                {r.same.map((on, i) => (
                  <i key={SHODASHAVARGA_KEYS[i]} className={r.varies[i] ? 'vary' : on ? 'on' : undefined} />
                ))}
              </span>
              <span className={`r num${r.countVaries ? ' vg-varies' : ''}`} aria-hidden="true">
                {num(r.count)}
              </span>
              <span className="visually-hidden">{`${pointWord(r.point)}: ${r.count} of 16 (${kept.join(', ')})${open.length ? `; varies with birth time in ${open.join(', ')}` : ''}`}</span>
            </div>
          )
        })}
        <div className="foot">
          {singleKeys ? (
            <>
              <kbd>M</kbd> matrix: every varga sign
            </>
          ) : (
            'Matrix: every varga sign'
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// Viṃśopaka bala table
// ---------------------------------------------------------------------------------------------------

/**
 * A Viṃśopaka bala row's graha (S9, IN-strata §7): a quiet 24 px button, as Strength's graha cell, that selects the
 * graha (the tab's focus object; the strata and the inspector follow) and marks it hovered in the app's hover store, so
 * the strata's cells of that graha are linked; the strata's hover marks it back (`data-linked`, its row washed).
 */
function GrahaSel({ p }: { p: PlanetId }): React.JSX.Element {
  const { selection, hover, select, setHover } = useSelection()
  const on = selection?.kind === 'graha' && selection.code === p
  const linked = hover?.kind === 'graha' && hover.code === p
  return (
    <button
      type="button"
      className="vg-gsel"
      data-graha={p}
      {...(linked ? { 'data-linked': '' } : {})}
      {...(on ? { 'data-selected': '' } : {})}
      aria-pressed={on}
      onClick={() => select(on ? null : { kind: 'graha', code: p })}
      onMouseEnter={() => setHover({ kind: 'graha', code: p })}
      onMouseLeave={() => setHover(null)}
    >
      <Graha code={p} />
    </button>
  )
}

/**
 * The Viṃśopaka bala table: the tab's one varga set (the bus's strata mode, IN-strata §7), so the table and the strata
 * show one set in every layout; its control writes the same value.
 */
function VimshopakaPanel({ chart, tabId }: { chart: ChartResult; tabId: string | null }): React.JSX.Element {
  const { calc, mode, display } = useApp()
  const num = useNum()
  const stored = useInstrumentView(tabId, STRATA_ID).mode
  const scheme: VimshopakaScheme = isScheme(stored) ? stored : 'shodasavarga'
  // the graha whose contributions are disclosed, in the set they were opened in: a set change from either control closes it
  const [open, setOpen] = useState<{ scheme: VimshopakaScheme; planet: PlanetId } | null>(null)
  const detailId = useId()
  const rows = vimshopakaRows(chart, scheme)
  const vr = useMemo(() => variesOf(chart), [chart])
  const sch = VIMSHOPAKA_SCHEMES.find((s) => s.id === scheme)
  const grading = calc.vargas.vimshopaka.grading
  // the varies mark drawn in the table: an aṃśa group the day changes, or a score or grade it changes that the engine
  // gave no day range of (`undetermined`); a range is printed plain (IN-strata §4, The host surfaces)
  const anyVaries = rows.some((r) => r.groupVaries || r.day === null || r.grades === null)
  // the view's rules note's items, in the note under the heading (SCOPE C142, IN-strata §5); while one names the
  // Saptavarga weights, the count phrase under the Saptavarga drops its weights clause, so the note names that setting
  // once (C152)
  const rules = unverifiedRules(chart.settings.vargas.vimshopaka)
  const weightsRuled = scheme === 'saptavarga' && rules.some((r) => r.setting === 'weights')
  return (
    <section className="vg-sec vg-vim" aria-labelledby="vg-vim-h">
      <div className="vg-vim-in">
        {/* Strength's panel heading for the same quantity (PanelHead): the IAST name, its Devanagari gloss, then the
            scale and its ticks in the note, outside the heading's name */}
        <div className="vg-sec-h">
          <h2 id="vg-vim-h" className="vg-h2">
            <span lang="sa-Latn">Viṃśopaka bala</span>
            <span className="deva-gloss" lang="sa-Deva">
              विंशोपक
            </span>
          </h2>
          <span className="vg-h2-note">{num(`of 20 · ${TICKS_AT}`)}</span>
          {/* the card's control's options (one value per tab, one wording: IN-strata §7) */}
          <Segmented<VimshopakaScheme>
            label="Varga set"
            small
            value={scheme}
            onChange={(v) => {
              if (tabId !== null) setView(tabId, STRATA_ID, { mode: v })
            }}
            options={setOptions(num)}
          />
        </div>
        <p className="vg-note">
          {num(sch?.count ?? 0)} vargas
          {!weightsRuled && (
            <>
              , <Txt>{weightsLabel(scheme, calc.vargas.vimshopaka.saptavargaWeights)}</Txt>
            </>
          )}
          .
          {rules.length > 0 && (
            <>
              {' Rules in force: '}
              <RuleItems rules={rules} />.
            </>
          )}
          {anyVaries && ` ${VARIES_NOTE}`}
        </p>
        {rows.length === 0 ? (
          <div className="empty-well vg-empty">
            <Icon name="scale" size={14} />
            <p>
              No <span lang="sa-Latn">Viṃśopaka</span> scores in the <span lang="sa-Latn">{sch?.name}</span>. Choose another set above.
            </p>
          </div>
        ) : (
          <table className="data-table vg-vtable">
            <thead>
              <tr>
                <th scope="col" className="vg-graha">
                  Graha
                </th>
                <th scope="col" className="num vg-score">
                  Score
                </th>
                <th scope="col" className="vg-barcol">
                  <span className="visually-hidden">Bar</span>
                </th>
                <th scope="col" className="vg-grade" title={num(gradeBandsTitle(calc.vargas.vimshopaka.grading))}>
                  Grade
                </th>
                <th scope="col" title="Aṃśa group: how many of the set’s vargas are good for the graha">
                  <span lang="sa-Latn">Aṃśa</span> group
                </th>
                <th scope="col" className="vg-act">
                  <span className="visually-hidden">Contributions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isOpen = open?.scheme === scheme && open.planet === r.planet
                const detail = isOpen ? chart.vargas.vimshopaka[scheme][r.planet] : undefined
                // under an unknown time, each contribution's sign and viśva as the strata read them (IN-strata §4)
                const row = isOpen ? strataData(chart, scheme, display, mode).rows.find((x) => x.graha === r.planet) : undefined
                const cells = row?.cells
                const name = pointWord(r.planet)
                return [
                  <tr key={r.planet} className={isOpen ? 'open' : undefined}>
                    <th scope="row">
                      <GrahaSel p={r.planet} />
                    </th>
                    {/* the score and grade over the birth day, as the strata print them: a range and the bands it spans
                        where the day changes them (IN-strata §4, The host surfaces) */}
                    <td className="num">
                      <ScoreDay day={r.day} num={num} />
                    </td>
                    <td className="vg-barcol" aria-hidden="true">
                      <DayBar day={r.day} cls="vg-bar" />
                    </td>
                    <td>
                      <GradeDay r={r} grading={grading} num={num} />
                    </td>
                    <td>
                      {/* the count of good vargas, then the group it makes; fewer than two make none: "no group", dim
                          (never "Not graded", which the Grade column beside it would seem to contradict); a node has no
                          count: "—", said and titled */}
                      {r.group ? (
                        <Varies on={r.groupVaries}>
                          <span className="num">{num(r.group.count)}</span>
                          <span className="vg-dim"> · </span>
                          {r.group.name ? (
                            <span lang="sa-Latn">{r.group.name}</span>
                          ) : (
                            <span className="vg-dim" title={NO_GROUP_TITLE}>
                              {NO_GROUP}
                            </span>
                          )}
                        </Varies>
                      ) : (
                        <span className="vg-dim" title={NODE_NO_GROUP_TITLE}>
                          <span aria-hidden="true">—</span>
                          <span className="visually-hidden">{NO_GROUP}</span>
                        </span>
                      )}
                    </td>
                    <td className="vg-act">
                      {/* a disclosure: one name and one width whichever state, aria-expanded and the chevron say it; a
                          quiet 24 px row control (vargas.css), as Strength's graha buttons, so the row keeps 24 px */}
                      <button
                        type="button"
                        className="vg-contrib"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? detailId : undefined}
                        aria-label={`Contributions for ${name}`}
                        onClick={() => setOpen(isOpen ? null : { scheme, planet: r.planet })}
                      >
                        Contributions
                        <Chevron dir={isOpen ? 'up' : 'down'} size={10} />
                      </button>
                    </td>
                  </tr>,
                  detail && (
                    <tr key={`${r.planet}-detail`} className="vg-detail">
                      <td colSpan={6}>
                        <table id={detailId} className="data-table compact vg-ctable">
                          <caption>
                            <Graha code={r.planet} />: contributions in the <span lang="sa-Latn">{sch?.name}</span>
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Varga</th>
                              <th scope="col" className="num">
                                Weight
                              </th>
                              <th scope="col" colSpan={2}>
                                <span lang="sa-Latn">Rāśi</span>
                              </th>
                              <th scope="col">Lord</th>
                              <th scope="col" className="num" title="Points the sign gives, of 20">
                                <span lang="sa-Latn">Viśva</span>
                              </th>
                              <th scope="col" className="num" title="Weight × viśva ÷ 20">
                                Points
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.contributions.map((c, j) => {
                              // a sign the birth day decides is the working moment's, marked (W16); its lord is marked
                              // where the lord itself varies: in the D2 and the D30 the strata's lord (the engine's part
                              // key), elsewhere the engine's sign-lord key, so a lord two of the day's signs share stays
                              // plain beside its marked sign (W8); a viśva the day decides is the day's range (VA2), and
                              // the points from it undetermined, the engine giving no range of them: no noon value (R-K,
                              // R-U; IN-strata §3, §4)
                              const cell = cells?.[j]
                              const signOpen = cell?.signOpen ?? false
                              const lordOpen = cell?.marks.lord ? cell.marks.lordOpen : signLordVaries(vr, c.varga, r.planet)
                              return (
                                <tr key={c.varga}>
                                  <th scope="row">
                                    {c.varga} <span lang="sa-Latn">{VARGA_NAMES[c.varga]}</span>
                                  </th>
                                  {/* a whole weight pads an invisible `.0` (vargas.css) so its units digit stands under a half weight's */}
                                  <td className="num vg-w" data-pad={Number.isInteger(c.weight) ? `.${num(0)}` : undefined}>
                                    {num(weightText(c.weight))}
                                  </td>
                                  <SignCells sign={c.sign} mode={mode} script={display.labels.script} varies={signOpen} />
                                  <td>
                                    <Varies on={lordOpen}>
                                      <Graha code={c.signLord} full={false} />
                                    </Varies>
                                  </td>
                                  {cell?.open ? (
                                    <>
                                      <td className="num">
                                        {cell.day ? (
                                          <span title={VISHWA_RANGE_TITLE}>{num(`${cell.day.lo}–${cell.day.hi}`)}</span>
                                        ) : (
                                          <Undetermined />
                                        )}
                                      </td>
                                      <td className="num">
                                        <Undetermined />
                                      </td>
                                    </>
                                  ) : (
                                    <>
                                      <td className="num">{num(c.vishwa)}</td>
                                      <td className="num">{num(truncFixed(c.points, 3))}</td>
                                    </>
                                  )}
                                </tr>
                              )
                            })}
                          </tbody>
                          <tfoot>
                            <tr>
                              <th scope="row" colSpan={6}>
                                Total
                              </th>
                              {/* two decimals, as the row above shows the score; a hidden third digit (vargas.css) lines its point up with the Points column's */}
                              <td className="num vg-total" data-pad={num(0)}>
                                {/* the row's score: the day's range, plain, where the day changes it (IN-strata §4) */}
                                <ScoreDay day={r.day} num={num} />
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </td>
                    </tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
// Enlarged varga
// ---------------------------------------------------------------------------------------------------

function Enlarged(props: { chart: ChartResult; varga: VargaKey; order: readonly VargaKey[]; onStep: (v: VargaKey) => void; onClose: () => void; singleKeys: boolean }): React.JSX.Element {
  const { chart, varga, order, onStep, singleKeys } = props
  const { mode, display } = useApp()
  const num = useNum()
  const vc = chart.vargas.charts[varga]
  // A node's dignity is disputed: shown only under the Display setting, as in every other dignity column.
  const nodesDignity = display.markers.nodesDignity
  const method = vc?.method ?? 'parashara'
  const m = methodInfo(varga, method)
  const i = order.indexOf(varga)
  const prev = order[(i - 1 + order.length) % order.length] ?? varga
  const next = order[(i + 1) % order.length] ?? varga
  const isD60 = varga === 'D60'
  const sa = useMemo(() => new Map(shashtiamsaRows(chart).map((r) => [r.point, r])), [chart])
  const vr = useMemo(() => variesOf(chart), [chart])
  const points: PointId[] = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  const anyDeity = !isD60 && points.some((p) => vc?.positions[p]?.deity)
  // D1 against itself says nothing; D9 has its own name for it (vargottama).
  const sameCol = varga === 'D1' ? null : varga === 'D9' ? 'Vargottama' : 'Same sign as D1'

  // `[` and `]` step to the previous / next varga while the dialog is open (single-key shortcuts, D29).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!singleKeys || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
      if (isTyping(document.activeElement)) return
      if (e.key === '[') onStep(prev)
      else if (e.key === ']') onStep(next)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [singleKeys, onStep, prev, next])

  return (
    <Dialog
      title={
        <>
          {varga} <span lang="sa-Latn">{VARGA_NAMES[varga]}</span>{' '}
          <span className="deva" lang="sa-Deva">
            {VARGA_DEVA[varga]}
          </span>
        </>
      }
      onClose={props.onClose}
      wide
      // the title, not a control: the dialog opens with no ring on anything, and the first Tab goes to Close
      initialFocus="title"
      className="view-vargas vg-dialog"
      footer={
        <div className="vg-step">
          <button type="button" className="btn small" onClick={() => onStep(prev)} aria-keyshortcuts={singleKeys ? '[' : undefined} aria-label={`Previous: ${vargaTitle(prev)}`}>
            <Icon name="arrowl" size={12} />
            {prev}
            {singleKeys && <kbd aria-hidden="true">[</kbd>}
          </button>
          <button type="button" className="btn small" onClick={() => onStep(next)} aria-keyshortcuts={singleKeys ? ']' : undefined} aria-label={`Next: ${vargaTitle(next)}`}>
            {next}
            <Icon name="arrowr" size={12} />
            {singleKeys && <kbd aria-hidden="true">]</kbd>}
          </button>
        </div>
      }
    >
      <div className="vg-big">
        <div className="vg-big-chart">
          {/* ChartView's chart-card heading: the chart's name and, on the right, "Show as table", in a row above the
              frame, so the toggle and its focus ring never lie on the drawing */}
          <ChartView
            chart={chart}
            varga={varga}
            chartId={`vg-big-${varga}`}
            title={vargaTitle(varga)}
            subtitle={chart.input.name}
            size={400}
            heading={<span className="vg-big-who">{chart.input.name}</span>}
            caption={false}
          />
        </div>
        <div className="vg-big-side">
          <dl className="vg-method">
            <dt>Method</dt>
            <dd>
              <span>
                <Txt>{m.name}</Txt>
              </span>
              {vc?.experimental && <Badge kind="experimental">Experimental</Badge>}
              {vc?.unverified && <Badge kind="unverified">Unverified</Badge>}
            </dd>
            <dt>Rule</dt>
            <dd>
              <span>
                <Txt>{m.rule}</Txt>
              </span>
            </dd>
            <dt>Sources</dt>
            <dd>
              <span>
                <Txt>{m.sources}</Txt>
              </span>
            </dd>
          </dl>
          <table className="data-table compact vg-ptable">
            <caption className="visually-hidden">{`${vargaTitle(varga)}: every graha`}</caption>
            <thead>
              <tr>
                <th scope="col">Graha</th>
                <th scope="col" colSpan={2}>
                  <span lang="sa-Latn">Rāśi</span>
                </th>
                <th scope="col">Dignity</th>
                {sameCol && (
                  <th scope="col" className="vg-c" title={varga === 'D9' ? 'The graha is in the same sign in D1 and D9' : `The graha is in the same sign in D1 and ${varga}`}>
                    {sameCol}
                  </th>
                )}
                {isD60 && (
                  <>
                    <th scope="col" className="num" title="The part of the sign the graha is in, 1 to 60">
                      Part
                    </th>
                    <th scope="col">
                      <span lang="sa-Latn">Ṣaṣṭyaṃśa</span>
                    </th>
                    <th scope="col">Nature</th>
                  </>
                )}
                {anyDeity && <th scope="col">Deity</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((p) => {
                const pos = vc?.positions[p]
                if (!pos) return null
                const nodeHidden = (p === 'Ra' || p === 'Ke') && !nodesDignity
                const dig = pos.dignity && !nodeHidden ? dignityLabel(pos.dignity.display, mode) : null
                // the engine's comparison (vargas.vargottama) where it made one; its open flag only from the engine
                const same = engineSameSign(chart, varga, p) ?? vargaSign(chart, 'D1', p) === pos.sign
                const sameVaries = sameSignVaries(vr, varga, p)
                const s = sa.get(p)
                return (
                  <tr key={p} data-point={p}>
                    <th scope="row">
                      <Graha code={p} />
                    </th>
                    <SignCells sign={pos.sign} mode={mode} script={display.labels.script} varies={signVaries(vr, varga, p)} />
                    <td className="vg-dig">
                      {nodeHidden ? (
                        <span className="vg-dim" title="The dignity of Rāhu and Ketu is disputed; Settings, Display turns it on.">
                          <span aria-hidden="true">—</span>
                          <span className="visually-hidden">not shown</span>
                        </span>
                      ) : dig ? (
                        <Varies on={vr.has(`vargas.${varga}.${p}.dignity`)}>
                          <Nm>{dig.full}</Nm>
                        </Varies>
                      ) : (
                        // the Lagna has no dignity: a dash read "none", never a blank cell (ruling W15)
                        <NoValue />
                      )}
                    </td>
                    {sameCol && (
                      <td className="vg-c">
                        {/* a fixed "no" keeps the check column's blank look, and a screen reader hears it (ruling W15).
                            An open one draws the dotted rule an open check carries, over a 12 px box with no glyph: a
                            blank cell read as a settled "no" where the birth time decides it (Wave 2A residue, QA,
                            rulings W8 and W16) */}
                        {same ? (
                          <Varies on={sameVaries}>
                            <Icon name="check" size={12} />
                            <span className="visually-hidden">yes</span>
                          </Varies>
                        ) : sameVaries ? (
                          <Varies on>
                            <span className="vg-nobox" aria-hidden="true" />
                            <span className="visually-hidden">no</span>
                          </Varies>
                        ) : (
                          <span className="visually-hidden">no</span>
                        )}
                      </td>
                    )}
                    {isD60 && (
                      <>
                        <td className="num">{s && s.part !== null ? <Varies on={s.partVaries}>{num(s.part)}</Varies> : <NoValue />}</td>
                        {/* the aṃśa's name in the label script: Devanagari under Devanagari labels (planetFacts
                            SHASHTIAMSA_SPELLED, the Inspector's D60 row's spelling), else IAST (it has no English name).
                            Its nature is written in English in every label mode, as Strength writes benefic and malefic */}
                        <td className="vg-sa-name">
                          {s ? (
                            <Varies on={s.varies}>
                              {mode === 'hi' && s.deva !== null ? (
                                <span className="deva" lang="sa-Deva">
                                  {s.deva}
                                </span>
                              ) : (
                                <span lang="sa-Latn">{s.name}</span>
                              )}
                            </Varies>
                          ) : (
                            <NoValue />
                          )}
                        </td>
                        {/* the nature by its own key: an aṃśa that changes within the day can stay malefic all day */}
                        <td>{s ? <Varies on={s.natureVaries}>{s.nature === 'benefic' ? 'Benefic' : 'Malefic'}</Varies> : <NoValue />}</td>
                      </>
                    )}
                    {anyDeity && (
                      <td className="vg-deity">
                        {/* the part's name in the label script, as the D60 column's and the Strata's (SCOPE C37,
                            model/vargaNames partName): Devanagari under Devanagari labels, else IAST */}
                        {pos.deity ? (
                          <Varies on={amsaVaries(vr, varga, p)}>
                            {mode === 'hi' ? (
                              <span className="deva" lang="sa-Deva">
                                {partName(varga, pos.deity, mode)}
                              </span>
                            ) : (
                              <span lang="sa-Latn">{partName(varga, pos.deity, mode)}</span>
                            )}
                          </Varies>
                        ) : (
                          <NoValue />
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Dialog>
  )
}
