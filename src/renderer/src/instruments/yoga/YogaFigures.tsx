/**
 * T1-09 Yoga Figures (docs/spec/redesign/IN-yoga.md): the selected yoga's participants ringed on the user's own D1 chart
 * (the app's ChartView with its `figure` overlay, R-A), the bhāvas its clauses count lit, dashed or dotted and a badge
 * per clause with a count or a role (IN-yoga §13, from IR-YO's refs), Show how stepping clause by clause and through the
 * cancellations' hatch (`D`, ⇧D, esc; §13.4), the legend of its clauses and cancellations, a row isolating its clause or
 * hatching its cancellation (Enter, esc; §13.10, ruling C13), a caption column beside the chart whose lines and
 * key stand as one block at its foot, so the key (or, with no key, the last line) ends on the chart's last line and the
 * rule line follows within the card's own spacing (S13-A1), its lines fitted by fractional measure (S13-A2), and the
 * rule line with its tags and checks (S13-A3). The checks fail closed: a participant the chart cannot draw withholds
 * the figure (T-FAIL).
 *
 * The registry entry (kit/audit.ts) follows MeasuredMount's protocol (pending at each commit, the first paint timed to
 * the frame after it, the audits once the drawing has stood AUDIT_QUIET_MS, in an idle callback): the chart's own
 * `verify()` problems (DESIGN §4.6, the authority on the chart's type and packing), the rings it drew against the
 * engine's participants, the kit's page audit of the card and the key's drawing (`domAudit`), the counts (ringed,
 * dimmed, participants) and, under an unknown time, the noon scan.
 */
import { Fragment, useCallback, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { toNumerals } from '@shared/format'
import type { ChartResult, DisplaySettings, YogaResultItem } from '@shared/types'
import { ChartView, type FigureOverlay, type FigureVerify } from '../../components/ChartView'
import { angleFmt, factVaries, VARIES_SR, VARIES_TITLE } from '../../components/planetFacts'
import { Badge, Nm, Txt } from '../../components/ui'
import { devaLang, indeterminateOf } from '../../model/labels'
import { BADGE_RX, fallbackInk, PILL_RX, RING_PAD, RING_W, sizeClass, stepShown, type FigureDrawn } from '../../model/chartScene'
import { r2 } from '../../model/geometry'
import { pointAbbr, type LabelMode } from '../../model/names'
import * as Y from '../../model/yogas'
import { useApp } from '../../state'
import { markPending, recordFirstPaint, recordFrame, registerInstrument, unregisterInstrument, type AuditResult } from '../kit/audit'
import { setView, useInstrumentView } from '../kit/bus'
import { handleInstrumentKey, type InstrumentKey } from '../kit/keys'
import { firstFailure, type WithheldCompanion } from '../kit/checks'
import { noonScan } from '../kit/format'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { useSpokenListId } from '../ui/MeasuredMount'
import { PAGE_CLOCK } from '../kit/motion'
import { InstrumentCard } from '../ui/InstrumentCard'
import { AUDIT_IDLE_TIMEOUT_MS, AUDIT_QUIET_MS } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { domAudit } from '../ui/domAudit'
import {
  attachTiming,
  captionRung,
  captionRungs,
  captionRuns,
  CHART_NAME,
  chartFigureLine,
  chartLineOf,
  checkClauses,
  checkDisputes,
  checkRinged,
  CHART_PAD,
  clauseLines,
  dimmedOf,
  disputedTitle,
  headAlone,
  headRuns,
  disputesOf,
  figureMarks,
  fitCaption,
  howLine,
  HOW_RUNGS,
  howSaid,
  howSteps,
  instanceWords,
  keyHeld,
  KEY_KINDS,
  keyMarks,
  legendLines,
  legendOrder,
  listedClauses,
  listedLines,
  runsText,
  RINGED_LEAD,
  ringedGrahas,
  ringedText,
  ringOf,
  rowFit,
  ruleTags,
  section11Of,
  spokenLines,
  statusTitle,
  stepSaid,
  STYLE_WORD,
  swatchSides,
  YOGA_ID,
  YOGA_SURFACE,
  type CaptionRun,
  type FaceMeasure,
  type FigureRule,
  type KeyMarks,
  type ListedLine,
  type PaintFrom,
  type Ring,
} from './model'

/** The card's title, its words joined by a no-break space (the kit's title is an inline flex box; IN-karaka §12 IK). */
const TITLE = 'Yoga\u00a0Figures'
/** The chart's id (selection origin, `data-chart-id`). */
const CHART_ID = 'yo-fig'
/**
 * A Latin text with its Sanskrit words tagged `sa-Latn`: the IAST runs (`Txt`, the words with a diacritic) and the word
 * `graha` (no diacritic, so `Txt` leaves it), as the Overview hint tags it (IN-yoga §2).
 */
function SaText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {text.split(/\b(grahas?)\b/).map((t, i) =>
        i % 2 === 1 ? (
          <span key={i} lang="sa-Latn">
            {t}
          </span>
        ) : t ? (
          <Txt key={i}>{t}</Txt>
        ) : null,
      )}
    </>
  )
}

/** A caption text with its Devanagari runs tagged `sa-Deva` and its Sanskrit Latin runs `sa-Latn` (DESIGN I8, A11Y-008). */
function CapText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {captionRuns(text).map((r, i) =>
        r.deva ? (
          <span key={i} lang="sa-Deva">
            {r.text}
          </span>
        ) : (
          <SaText key={i} text={r.text} />
        ),
      )}
    </>
  )
}

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface YogaFiguresProps {
  chart: ChartResult
  item: YogaResultItem
  /** The chart's edge (`figurePlace`, from the row's height and the card's width). */
  s: number
  /**
   * The withheld sentence's close (IN-yoga §1): the Conditions card named as a card where it stands, the host's whole
   * sentence (IK.md §7).
   */
  companionWhere: WithheldCompanion
  /** The chart tab: Show how's step is kept per tab (R-Q, IN-yoga §13.4); null keeps it in the card. */
  tabId?: string | null
  /** Called after the card's Collapse or Expand is pressed, with the new state (the kit's card; the host's column, §1). */
  onCollapsedChange?: (collapsed: boolean) => void
}

/**
 * The step a view mode names in the tab's bus for this yoga, 0 at rest or for another yoga: Show how's (`how:<item
 * key>:<k>`, IN-yoga §13.4) or a legend row's (`iso:<item key>:<k>`, §13.10).
 */
function stepOf(mode: string | undefined, kind: 'how' | 'iso', key: string): number {
  const at = `${kind}:${key}:`
  const m = mode?.startsWith(at) ? Number(mode.slice(at.length)) : 0
  return Number.isInteger(m) && m > 0 ? m : 0
}

export function YogaFigures({ chart, item, s, companionWhere, tabId = null, onCollapsedChange }: YogaFiguresProps): React.JSX.Element {
  const { display, mode, announce } = useApp()
  const fonts = useKitFonts()
  const style = display.chartStyle
  const rung = useMemo(() => ringOf(item), [item])
  const ring = rung.ring
  const readings = useMemo(() => disputesOf(item), [item])
  const tags = useMemo(() => ruleTags(item, readings), [item, readings])
  // the rings the chart drew where they were not the engine's participants (`ringed = engine` fails closed, IN-yoga §3)
  const [misdrawn, setMisdrawn] = useState<{
    item: YogaResultItem
    chart: ChartResult
    ringed: string[]
  } | null>(null)
  const drawnBad = misdrawn && misdrawn.item === item && misdrawn.chart === chart ? misdrawn.ringed : null
  // Show how's step (IN-yoga §13.4): the tab's (the view clears it at every yoga change), or the card's own outside a
  // tab, cleared here when the yoga changes, so a yoga picked again starts at rest
  const busMode = useInstrumentView(tabId, YOGA_ID).mode
  const [ownHow, setOwnHow] = useState<{ key: string; mode: string | undefined }>({ key: item.key, mode: undefined })
  if (ownHow.key !== item.key) setOwnHow({ key: item.key, mode: undefined })
  const steps = useMemo(() => howSteps(item), [item])
  const viewMode = tabId ? busMode : ownHow.key === item.key ? ownHow.mode : undefined
  const step = Math.min(stepOf(viewMode, 'how', item.key), steps.length)
  // a legend row isolated (IN-yoga §13.10): its clause's marks alone, or its cancellation hatched over every clause's
  const iso = step > 0 ? 0 : Math.min(stepOf(viewMode, 'iso', item.key), steps.length)
  const setMode = (m: string | undefined): void => {
    if (tabId) setView(tabId, YOGA_ID, { mode: m })
    else setOwnHow({ key: item.key, mode: m })
  }
  // back to rest, said in the app's live region (IN-yoga §13.4, §13.10): the step line's region is emptied then, and an
  // emptied region says nothing, so Show how's return and a cleared isolation say so in the app's words (the chart's
  // and the other instruments' `Selection cleared`)
  const toRest = (): void => {
    if (step > 0) announce(HOW_REST)
    else if (iso > 0) announce(ISO_CLEARED)
    setMode(undefined)
  }
  const goStep = (k: number): void => (k > 0 ? setMode(`how:${item.key}:${k}`) : toRest())
  const goIso = (k: number): void => (k > 0 ? setMode(`iso:${item.key}:${k}`) : toRest())
  // the marks, every step's (Show how holds the later ones off, and shows a cancellation's hatch at its step), so a step
  // reuses the scene; the badges' words in the label script
  const labels = display.labels
  const format = display.format
  const marks = useMemo(() => figureMarks(item, { labels, format }), [item, labels, format])
  const upTo = step > 0 ? step : iso > 0 ? iso : null
  const only = iso > 0 && steps[iso - 1]?.kind === 'clause'
  // what the chart drew of these marks (its badges placed and not, its marked bhāvas), reported after each draw
  const [drawnMarks, setDrawnMarks] = useState<{ chart: ChartResult; marks: typeof marks; s: number; style: string; d: FigureDrawn } | null>(null)
  const drawn = drawnMarks && drawnMarks.marks === marks && drawnMarks.chart === chart && drawnMarks.s === s && drawnMarks.style === display.chartStyle ? drawnMarks : null
  // a listed line's head names its bhāva in the numerals in force, in the varies mark where the engine leaves the houses
  // open (IN-yoga §13.3: the conditions card's Placed row marks the same bhāva so)
  const housesVary = factVaries(chart, 'houses')
  const lang = useMemo(() => ({ mode, display: { labels, format } }), [mode, labels, format])
  const listed = useMemo(() => listedLines(listedClauses(item, drawn?.d.unplaced ?? [], lang), { numerals: format.numerals, varies: housesVary }), [item, drawn, lang, format, housesVary])
  const legend = useMemo(() => legendLines(item, marks, drawn?.d ?? null, lang), [item, marks, drawn, lang])
  const legendRows = useMemo(() => legendOrder(legend, listed), [legend, listed])
  const checks = useMemo(() => {
    const out = [checkRinged(item, chart, drawnBad), checkClauses(item, drawn?.d ?? null)]
    if (readings.length || section11Of(item).length) out.push(checkDisputes(item, readings, disputedTitle(item, readings)))
    return out
  }, [item, chart, drawnBad, drawn, readings])
  const failed = firstFailure(checks)
  // the instance in the label mode on the rule line, as the caption writes it; in Latin letters on the spoken lines
  const words = instanceWords(item, mode, display)
  const said = instanceWords(item, mode, display, true).full
  const rule: FigureRule & { whatShort: string } = {
    what: words.full,
    whatShort: words.name,
    source: Y.sourceDisplay(item.source).short,
    tags,
    checks,
  }
  const lagnaOpen = indeterminateOf(chart).sign('D1', 'As')
  const clauses = useMemo(() => clauseLines(item), [item])
  const spoken = spokenLines({
    item,
    ring: rung,
    chartLine: chartLineOf(style, chart.lagna.sign, lagnaOpen),
    rule,
    said,
    withheld: failed,
    clauses,
  })

  // ------------------------------------------------------------------ the registry (MeasuredMount's protocol)
  // the body's node: a new one each time the card is expanded again, which the audits follow (below)
  const [body, setBody] = useState<HTMLDivElement | null>(null)
  const keyRef = useRef<HTMLUListElement>(null)
  const swatchRef = useRef<SVGSVGElement>(null)
  const report = useRef<FigureVerify | null>(null)
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  // A new figure's render instant (its frame time runs from here to its commit), with what drew it: a Show how step or
  // a legend row's isolation draws a new figure too, so D, ⇧D, Enter and Space are timed as a yoga change is (§9).
  const stamp = useMemo(
    () => ({
      at: PAGE_CLOCK.now(),
      chart,
      item,
      s,
      style,
      display,
      mode,
      fonts,
      upTo,
      only,
    }),
    [chart, item, s, style, display, mode, fonts, upTo, only],
  )
  // The first render: the first paint is timed from here (from the attach, after a teardown: `attachTiming`).
  const [t0] = useState(() => PAGE_CLOCK.now())
  const clock = useRef<{
    quiet: ReturnType<typeof setTimeout> | null
    idle: number | null
    paint: number | null
    painted: boolean
    since: number
    from: PaintFrom
    tornAt: number | null
    recorded: boolean
    framed: object | null
  }>({
    quiet: null,
    idle: null,
    paint: null,
    painted: false,
    since: t0,
    from: 'mount',
    tornAt: null,
    recorded: false,
    framed: null,
  })
  // the key's mark rows: the kinds the chart drew that show at this step, each row of the rest or any step held in its
  // place at rest too, so entering Show how or isolating a row moves nothing of the block (IN-yoga §13.7)
  const keyed = keyMarks(drawn?.d ?? null, upTo, only)
  const held = keyHeld(drawn?.d ?? null, steps.length)
  const hasKey = ring.length > 0 || lagnaOpen || Object.values(held).some(Boolean)
  const runAudits = useEffectEvent((): void => {
    clock.current.idle = null
    const card = body?.closest('[data-inst]') ?? null
    if (!card) return
    const svg = card.querySelector<SVGSVGElement>('figure.chart svg.chart-svg')
    const r = report.current
    const problems: string[] = []
    if (!failed) {
      // the chart's own audit of its drawing, then the rings it drew against the engine's participants (T-COUNT)
      if (!r) problems.push('the chart reported no drawing')
      else {
        problems.push(...r.problems)
        const want = [...ring].sort().join(' ')
        const got = [...r.ringed].sort().join(' ')
        if (want !== got) problems.push(`ringed ${got || 'none'}, the engine's participants ${want || 'none'}`)
        const dimWant = dimmedOf(ring).sort().join(' ')
        const dimGot = [...r.dimmed].sort().join(' ')
        if (dimWant !== dimGot) problems.push(`dimmed ${dimGot || 'none'}, expected ${dimWant || 'none'}`)
      }
      // the kit's page audit of the card, with the key's ring swatch (an empty drawing where the key draws none)
      problems.push(...domAudit(swatchRef.current ?? document.createElementNS(SVG_NS, 'svg'), card))
      // the caption's lines against their column (S13-A2), which the page audit cannot see
      problems.push(...captionSpills(card))
      if (hasKey && !keyRef.current) problems.push('the key is not drawn')
    }
    const drawn = r !== null && !failed
    // the counts are the problems of each kind found above: the chart's verify() names an overlap of two texts
    // (`overlap`) and a stroke too near a text (a rule, a pill, a leader or a separator that `crowds`, `strikes` or
    // `touches` one); the page audits a text cut (`clipped:`) or under 10 px (`small:`)
    const kind = (re: RegExp): number => problems.filter((p) => re.test(p)).length
    const a: AuditResult = {
      texts: svg ? svg.querySelectorAll('text').length : 0,
      strokes: svg ? svg.querySelectorAll('line, path, polygon, rect').length : 0,
      overlaps: kind(/: overlap /),
      clipped: kind(/^clipped: /),
      crossings: kind(/ (crowds|strikes|touches) /),
      small: kind(/^small: /),
      angleErrMax: 0,
      timeErrMax: 0,
      counts: {
        ringed: drawn ? r.ringed.length : 0,
        dimmed: drawn ? r.dimmed.length : 0,
        participants: item.participants.length,
      },
      frames: {},
      problems: [],
    }
    registerInstrument(YOGA_ID, a, {
      nodes: svg ? svg.querySelectorAll('*').length + 1 : 0,
      problems,
      frames: {},
      noon,
    })
  })
  // After each draw: the chart's report, and a ring set that is not the engine's fails `ringed = engine` (the state is
  // set only then, so a figure drawn as the engine says re-renders nothing). ChartView calls it from its layout effect.
  // One callback per figure (its deps change with the yoga), so the figure overlay below stands while the report is
  // stored and the chart, memoised, renders once per yoga change (IN-yoga §9); the marks' report kept as it was where
  // it says the same, so a figure drawn as before re-renders nothing.
  const onVerify = useCallback(
    (r: FigureVerify): void => {
      report.current = r
      if ([...r.ringed].sort().join(' ') !== [...ring].sort().join(' ')) setMisdrawn({ item, chart, ringed: r.ringed })
      setDrawnMarks((prev) => (prev && prev.chart === chart && prev.marks === marks && prev.style === style && prev.s === r.s && JSON.stringify(prev.d) === JSON.stringify(r.marks) ? prev : { chart, marks, s: r.s, style, d: r.marks }))
    },
    [item, chart, ring, marks, style],
  )
  // The effects attach: after a teardown (an Activity hidden and shown again, StrictMode's rehearsal) the next first
  // paint is timed by `attachTiming`, never across the time the card stood hidden, and says whether it is a mount's
  // (IN-yoga §9).
  useLayoutEffect(() => {
    const t = clock.current
    Object.assign(t, attachTiming(t, PAGE_CLOCK.now()))
    if (t.tornAt !== null) t.recorded = false
    t.tornAt = null
    return () => {
      if (t.quiet !== null) clearTimeout(t.quiet)
      if (t.idle !== null) cancelIdleCallback(t.idle)
      if (t.paint !== null) cancelAnimationFrame(t.paint)
      Object.assign(t, {
        quiet: null,
        idle: null,
        paint: null,
        painted: false,
        tornAt: PAGE_CLOCK.now(),
      })
      unregisterInstrument(YOGA_ID)
    }
  }, [])
  // The audits, once the figure has stood quiet (MeasuredMount's protocol): pending until they run. Only while a body is
  // drawn: a collapsed card has no figure and no entry (IN-yoga §9).
  const scheduleAudits = useEffectEvent((): void => {
    const t = clock.current
    markPending(YOGA_ID)
    if (t.quiet !== null) clearTimeout(t.quiet)
    if (t.idle !== null) cancelIdleCallback(t.idle)
    t.idle = null
    t.quiet = setTimeout(() => {
      t.quiet = null
      t.idle = requestIdleCallback(() => runAudits(), {
        timeout: AUDIT_IDLE_TIMEOUT_MS,
      })
    }, AUDIT_QUIET_MS)
  })
  // The commit's layout, done now so the frame time below includes it; whether a body is drawn (none while collapsed).
  const layOut = useEffectEvent((): boolean => {
    if (!body) return false
    void body.getBoundingClientRect()
    return true
  })
  // The first paint, timed from the attach (`since`) to the frame after this commit, registered as a mount's or a show's.
  const firstPaint = useEffectEvent((): void => {
    const t = clock.current
    t.painted = true
    t.paint = requestAnimationFrame(() => {
      t.paint = null
      // an animation frame runs before its paint: a message posted from it is delivered after the paint
      const ch = new MessageChannel()
      ch.port1.onmessage = () => {
        ch.port1.close()
        recordFirstPaint(YOGA_ID, PAGE_CLOCK.now() - t.since, t.from)
        t.recorded = true
      }
      ch.port2.postMessage(null)
    })
  })
  // ------------------------------------------------------------------ the caption's room (fractional, S13-A2)
  // A callback ref: the column is a new node each time the card is expanded again (or a withheld figure is drawn), so
  // the observer follows the node, never a detached one whose width reads 0 (every line would read as not fitting).
  // The node is measured at once as well (its used width, which a transform does not change, as the observer's): a
  // state set in the commit renders again before the paint, so the first frame shows the caption fitted, where the
  // observer's first report came after that paint and the frame showed the widest rungs (wave 3 review 1 #8).
  const [room, setRoom] = useState<number | null>(null)
  const capRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    if (el.getClientRects().length > 0) setRoom(parseFloat(getComputedStyle(el).width))
    const ro = new ResizeObserver((entries) => {
      const w = entries[entries.length - 1]?.contentRect.width
      if (w !== undefined) setRoom(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Each new figure's frame, once it has settled: the commit after the chart's report is stored (that report re-renders
  // the card once before the paint, which the frame includes), or at once where the figure is withheld. Its first paint
  // (or its frame time), then its audits once it has stood. A commit with no body (the card collapsed) draws no figure,
  // so it records nothing (IN-yoga §9). A drawn figure has settled once its caption's room is known too, so the frame
  // timed and audited is the one with the caption fitted (wave 3 review 1 #8).
  const settled = failed !== null || (drawn !== null && room !== null)
  useLayoutEffect(() => {
    const t = clock.current
    if (t.framed === stamp || !settled || !layOut()) return
    t.framed = stamp
    const end = PAGE_CLOCK.now()
    if (!t.painted) firstPaint()
    else recordFrame(YOGA_ID, end - stamp.at)
    scheduleAudits()
  }, [stamp, settled])
  // The body drawn again (the card expanded after a collapse, its view shown again while collapsed and then expanded),
  // or a Show how step or a legend row that shows other marks and words: audited anew, so the registry holds the figure
  // that shows, a figure drawn again with no yoga change included. The body gone (collapsed): the entry goes with it, so
  // no entry stands for a figure no longer drawn, and a yoga changed while collapsed is audited when the card expands.
  useLayoutEffect(() => {
    const t = clock.current
    if (body) {
      if (!t.painted) firstPaint()
      scheduleAudits()
      return
    }
    if (t.quiet !== null) clearTimeout(t.quiet)
    if (t.idle !== null) cancelIdleCallback(t.idle)
    t.quiet = null
    t.idle = null
    unregisterInstrument(YOGA_ID)
  }, [body, upTo, only])

  const rungs = useMemo(() => captionRungs(item, rung, mode, display), [item, rung, mode, display])
  // measured in this render, so a face that arrives (useKitFonts re-renders) fits the caption again
  const measure: FaceMeasure = (text, px, weight, deva) => kitMeasure(text, px, weight, deva ? 'deva' : 'ui')
  const fit = fitCaption(rungs, room, measure)
  // the chart's dotted rings: only while a ring is shown (a nothing-ringed line in the varies mark draws no ring); one
  // object while nothing it carries changes, so the memoised chart renders once per change (IN-yoga §9)
  const varies = rung.varies && ring.length > 0
  const figSpoken = chartFigureLine(item, said, rung)
  const figure = useMemo((): FigureOverlay => ({ ring, varies, spoken: figSpoken, marks, upTo, only, onVerify }), [ring, varies, figSpoken, marks, upTo, only, onVerify])
  // Show how (IN-yoga §13.4): D next (after the last step, rest), ⇧D back, esc rest; none while withheld or collapsed
  const can = !failed && steps.length > 0
  const next = (): void => {
    if (can) goStep(step >= steps.length ? 0 : step + 1)
  }
  const back = (): void => {
    if (can && step > 0) goStep(step - 1)
  }
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    // an event the chart or the legend has handled (the chart's Escape from a graha back to its house) is theirs alone
    // (IN-yoga §5)
    if (!can || !body || e.defaultPrevented) return
    const bindings: InstrumentKey[] = [{ keys: ['d'], run: next }, { keys: ['D'], run: back }, ...(step > 0 || iso > 0 ? [{ keys: ['Escape'], gated: false, run: toRest }] : [])]
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }
  const how = howButton(step, steps.length, can, format.numerals, display.ui.singleKeyShortcuts)
  // Show how's step line, or the isolated legend row's (IN-yoga §13.4, §13.10), at the first rung whose lines stand
  // inside the column above the foot block: its full words, the step and its result, the step alone; a rung is kept
  // for the words, the room and the faces it was picked in, and measured again from the full words when they change.
  // Measured only on a column laid out in the page: a tab shown again lays its content out before its host is
  // attached, where every box reads 0, so the measure waits for the next frame (`howFrame`) rather than take a rung
  // there and keep it (IN-yoga §13.4)
  const howAt = step > 0 ? step : iso
  const howRuns = howAt > 0 ? howLine(item, howAt, lang, step === 0) : null
  const howKey = JSON.stringify([howRuns, room, s, fonts])
  const [howFit, setHowFit] = useState({ key: '', rung: 0 })
  const [howFrame, setHowFrame] = useState(0)
  const howRung = howFit.key === howKey ? howFit.rung : 0
  const howShort = howRung > 0 && howAt > 0 ? howLine(item, howAt, lang, step === 0, howRung) : null
  // the step as a screen reader hears it: the spoken list's words, where the drawn runs write the chart's abbreviations
  const howHeard = howAt > 0 ? howSaid(item, howAt, format.numerals, step === 0) : null
  const howRef = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const line = howRef.current
    const col = line?.parentElement
    if (!line || !col || howAt === 0 || howRung >= HOW_RUNGS - 1) return
    if (col.getClientRects().length === 0) {
      const id = requestAnimationFrame(() => setHowFrame((f) => f + 1))
      return () => cancelAnimationFrame(id)
    }
    // the column lays its block at its foot, so a line its free ground cannot hold rises past its own 4 px under the
    // column's head
    if (line.getBoundingClientRect().top < col.getBoundingClientRect().top + HOW_TOP - 0.5) setHowFit({ key: howKey, rung: howRung + 1 })
  }, [howKey, howRung, howAt, howFrame])
  // a listed or legend row shows at Show how's step as its marks do (IN-yoga §13.3); every row shows while a row is
  // isolated, so another can be chosen
  const rowOn = (k: number): boolean => step === 0 || stepShown(k, step)
  // Esc on the legend clears an isolated row, and only then is the legend's (else the card's or the shell's)
  const clearIso = (): boolean => {
    if (iso === 0) return false
    goIso(0)
    return true
  }
  const statusVaries = Y.presenceVaries(item)
  const sample = dimmedOf(ring)[0]
  // the key's samples in the chart's own token type at this edge (IN-yoga §2)
  const tokenPx = sizeClass(s, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1).ab
  // a line's title: its first rung where it is shortened, led by the varies title where it varies (as the list's row);
  // the status line's by `statusTitle`, which says why its outcome varies (IN-yoga §4)
  const titleOf = (full: string, shortened: boolean, varies: boolean): string | undefined => (varies ? `${VARIES_TITLE} ${full}` : shortened ? full : undefined)

  // a caption line no rung fits is never dropped (ruling C21): its shortest rung wraps at word boundaries instead
  const nameAt = captionRung(fit.name, rungs.name)
  const statusAt = captionRung(fit.status, rungs.status)
  const ringedAt = captionRung(fit.ringed, rungs.ringed)

  const controls = (
    <button type="button" className="btn small yf-how" aria-disabled={!can} aria-label={how.name} aria-keyshortcuts={can && display.ui.singleKeyShortcuts ? 'D Shift+D' : undefined} title={how.title} onClick={next}>
      {/* the three words in one cell, the two not shown hidden in place, so the button keeps the widest one's width and
          its left edge never moves from rest to step to Done (IN-yoga §13.4) */}
      <span className="yf-how-w">
        {HOW_WORDS.map((w) => (
          <span key={w} className={w === how.text ? undefined : 'yf-how-alt'} aria-hidden={w === how.text ? undefined : true}>
            {w}
          </span>
        ))}
      </span>
    </button>
  )
  return (
    <div className="yf-host" onKeyDown={onCardKey}>
      <InstrumentCard id={YOGA_ID} surface={YOGA_SURFACE} title={TITLE} deva="योग" note={<Txt>{`${CHART_NAME} · ${STYLE_WORD[style]} Indian`}</Txt>} controls={controls} spoken={spoken} rule={rule} minW={s + CHART_PAD} className="yf-card" onCollapsedChange={onCollapsedChange}>
        <div ref={setBody} className="yf-body" style={{ height: s + CHART_PAD }}>
          {failed ? (
            <Withheld check={failed} companionWhere={companionWhere} />
          ) : (
            <>
              <div className="yf-chart" style={{ width: s + CHART_PAD }}>
                <FigureChart chart={chart} s={s} figure={figure} />
              </div>
              <div ref={capRef} className="yf-cap">
                {/* Show how's step line (or the isolated legend row's) at the column's head (IN-yoga §13.4): it grows
                    downward into the free ground, so the foot block (the lines, the legend and the key) never moves as
                    D steps; mounted and exposed at rest, empty and out of the column's flow, so the live region stands
                    before step 1 fills it. A screen reader hears the step in the spoken list's words (`howSaid`); the
                    drawn runs, the chart's abbreviations at the rung that fits, are hidden from it */}
                <p ref={howRef} className="yf-how-line" data-line="how" data-rung={howShort === null ? undefined : howRung} aria-live="polite" title={howShort === null || howRuns === null ? undefined : runsText(howRuns)}>
                  {howRuns !== null && (
                    <>
                      <span className="visually-hidden sr-text">{howHeard}</span>
                      <span aria-hidden="true">
                        <CapRuns runs={howShort ?? howRuns} />
                      </span>
                    </>
                  )}
                </p>
                <div className="yf-lines">
                  <p className={`yf-name${nameAt.wrap ? ' wrap' : ''}`} data-rung={nameAt.i} title={titleOf(rungs.name[0]!, nameAt.i > 0, false)}>
                    <span className="yf-run">
                      <NameRun text={rungs.name[nameAt.i]!} name={Y.instanceLabel(item, mode).name} />
                    </span>
                    {Y.instanceLabel(item, mode).unverified && <Badge kind="unverified">Unverified</Badge>}
                  </p>
                  <p className={`yf-line${statusAt.wrap ? ' wrap' : ''}`} data-rung={statusAt.i} data-line="status" title={statusTitle(item, statusAt.i > 0)}>
                    <VariesRun on={statusVaries}>{rungs.status[statusAt.i]!}</VariesRun>
                  </p>
                  {/* the grahas by their abbreviations, titled with their names (IN-yoga §2, §4) */}
                  <p className={`yf-line${ringedAt.wrap ? ' wrap' : ''}`} data-rung={ringedAt.i} data-line="ringed" data-reason={rung.reason} data-varies={rung.varies || undefined} title={rung.reason === 'ringed' ? titleOf(ringedText(rung, mode, display, true), true, rung.varies) : titleOf(rungs.ringed[0]!, ringedAt.i > 0, rung.varies)}>
                    <VariesRun on={rung.varies}>
                      <RingedRun r={rung} text={rungs.ringed[ringedAt.i]!} mode={mode} display={display} />
                    </VariesRun>
                  </p>
                </div>
                {/* the legend under the yoga it explains (IN-yoga §13.10), one per yoga: its keyboard row starts at the
                    first row for each yoga */}
                {legendRows.length > 0 && <Legend key={item.key} lines={legendRows} said={(k) => stepSaid(item, k) ?? ''} rowOn={rowOn} iso={iso} onPick={(k) => goIso(k === iso ? 0 : k)} onClear={clearIso} room={room} measure={measure} />}
                {hasKey && <FigureKey keyRef={keyRef} swatchRef={swatchRef} ringed={ring[0] === undefined ? null : pointAbbr(ring[0], display)} ringVaries={rung.varies} sample={sample === undefined ? null : pointAbbr(sample, display)} varies={lagnaOpen ? pointAbbr('As', display) : null} slot={keySlot(display, tokenPx, measure)} px={tokenPx} measure={measure} marks={keyed} held={held} present={item.present} />}
              </div>
            </>
          )}
        </div>
      </InstrumentCard>
    </div>
  )
}

/** Show how's button words, each drawn in its one cell so the button keeps the widest's width (IN-yoga §13.4). */
const HOW_WORDS = ['Show how', 'Next step', 'Done'] as const
/** The words said when Show how returns to rest, and when an isolated legend row is cleared (IN-yoga §13.4, §13.10). */
const HOW_REST = 'Show how at rest'
const ISO_CLEARED = 'Selection cleared'
/** The step line's top under the caption column's head (yogas.css `.yf-how-line` margin; IN-yoga §13.4). */
const HOW_TOP = 4

/**
 * The caption's lines that run past the caption column's content box (S13-A2, IN-yoga §4), as `clipped:` problems.
 * Each line is one line (`white-space: nowrap`) in a column that clips nothing, so a line the fit took too wide would
 * spill past the column and the card's edge with no scroll width to show it, which the kit's page audit reads; here
 * each line's drawn boxes (its text's, the visually hidden words left out, and its badge's) are read against the
 * column's content box, to 0.5 px.
 */
function captionSpills(card: Element): string[] {
  const cap = card.querySelector('.yf-cap')
  if (!cap) return []
  const cs = getComputedStyle(cap)
  const right = cap.getBoundingClientRect().right - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0)
  const range = document.createRange()
  const out: string[] = []
  for (const p of cap.querySelectorAll('.yf-lines > p')) {
    let far = -Infinity
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!(t.textContent ?? '').trim() || t.parentElement?.closest('.visually-hidden')) continue
      range.selectNodeContents(t)
      for (const q of range.getClientRects()) far = Math.max(far, q.right)
    }
    for (const b of p.querySelectorAll('.badge')) far = Math.max(far, b.getBoundingClientRect().right)
    if (far > right + 0.5) out.push(`clipped: “${(p.textContent ?? '').trim()}” runs ${(far - right).toFixed(2)} px past the caption column`)
  }
  return out
}

/**
 * The figure's chart (IN-yoga §2, §5): the app's ChartView with the overlay, its drawing pointing at the card's spoken
 * list as its details (`aria-details`), the list reached in the accessibility tree a line at a time (the kit's
 * protocol, IK.md §11). Inside the card's body, where the card provides the list's id.
 */
function FigureChart({ chart, s, figure }: { chart: ChartResult; s: number; figure: FigureOverlay }): React.JSX.Element {
  const details = useSpokenListId()
  const fig = useMemo(() => ({ ...figure, details }), [figure, details])
  return <ChartView chart={chart} varga="D1" chartId={CHART_ID} title={CHART_NAME} size={s} table={false} figure={fig} />
}

/**
 * The figure's legend (IN-yoga §13.10, ruling C13): one listbox of every Show how step in the rule's order
 * (`legendOrder`): the condition lines (the clauses whose badges or bhāvas stand on the chart, and the listed lines of
 * the clauses not drawn on it, §13.3) by their first step, then each cancellation; each clause or cancellation an
 * option. One Tab stop: ↑/↓ (and ←/→) move through the rows shown, Home and End, Enter or Space (or a click) isolates a
 * clause's marks or hatches a cancellation, again on the same row clears; Esc clears. A row of a later step stands
 * pending at Show how's step as its marks are held off, and is skipped. Each line's continuation hangs 1 em under its
 * first line; a row with the comma after it (inside its box) stands whole on its line where they fit the line it starts
 * (`rowFit`, `.whole`), else it is one box over lines of its own (`.long`), the line break after it setting the next
 * row off, so no row's box is ever cut at a line break; a head stands alone, without its separator, where its first
 * row does not fit beside it (`headAlone`; IN-yoga §13.3, §13.10). Each option is named by its step as the spoken list
 * says it (`said`: `stepSaid`), its drawn runs, the chart's abbreviations, hidden from a screen reader.
 */
function Legend({ lines, said, rowOn, iso, onPick, onClear, room, measure }: { lines: readonly { line: ListedLine; listed: boolean }[]; said: (k: number) => string; rowOn: (k: number) => boolean; iso: number; onPick: (k: number) => void; onClear: () => boolean; room: number | null; measure: FaceMeasure }): React.JSX.Element {
  const id = useId()
  const optId = (k: number): string => `${id}-${k}`
  const rows = lines.flatMap(({ line }) => line.parts.map((p) => p.step)).filter(rowOn)
  const [act, setAct] = useState<number | null>(null)
  const active = act !== null && rows.includes(act) ? act : iso > 0 && rows.includes(iso) ? iso : (rows[0] ?? null)
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = active === null ? -1 : rows.indexOf(active)
    const to = (k: number | undefined): void => {
      if (k !== undefined) setAct(k)
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to(rows[Math.min(i + 1, rows.length - 1)])
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to(rows[Math.max(i - 1, 0)])
    else if (e.key === 'Home') to(rows[0])
    else if (e.key === 'End') to(rows[rows.length - 1])
    else if ((e.key === 'Enter' || e.key === ' ') && active !== null) onPick(active)
    else if (e.key !== 'Escape' || !onClear()) return
    e.preventDefault()
  }
  return (
    <div className="yf-leg" role="listbox" tabIndex={0} aria-label="Figure legend: Enter isolates a clause or hatches a cancellation, Escape clears" aria-activedescendant={active === null ? undefined : optId(active)} onKeyDown={onKey}>
      <ul className="yf-legend" role="none">
        {lines.map(({ line: l, listed }) => {
          const lineOn = l.parts.some((p) => rowOn(p.step))
          const head = runsText(headRuns(l.head, true))
          const group = listed ? `${l.head.length > 0 ? `${head}, not` : 'Not'} drawn on the chart` : l.head.length > 0 ? head : undefined
          const cls = [listed ? 'yf-listed' : '', lineOn ? '' : 'off'].filter(Boolean).join(' ')
          // a head whose first row does not fit beside it stands alone on its line, without its separator, the rows
          // starting on the next line at the hang (IN-yoga §13.10)
          const alone = headAlone(l, room, measure) === true
          return (
            <li key={l.keys.join(' ')} data-keys={l.keys.join(' ')} className={cls || undefined} aria-hidden={lineOn ? undefined : true} role={group === undefined ? 'none' : 'group'} aria-label={group}>
              {l.head.length > 0 && (
                <span className={`yf-head yf-m${alone ? ' alone' : ''}${lineOn ? '' : ' off'}`} aria-hidden={group === undefined ? undefined : true}>
                  <CapRuns runs={headRuns(l.head, alone)} />
                </span>
              )}
              {alone && <br />}
              <span className="yf-es" role="none">
                {l.parts.map((p, i) => {
                  const on = rowOn(p.step)
                  const fit = rowFit(p.runs, p.end, room, measure, i === 0 && l.head.length === 0)
                  // the clause and the comma after it whole on their line where they fit (`.yf-e.whole`), the comma
                  // inside the option's box after its words (hidden from a screen reader: the option's name is its
                  // clause), shown or pending with it; between two clauses their grounds and a space that takes no
                  // width, where the line may break and which a copy of the legend's text keeps (yogas.css `.yf-sp`); a
                  // clause wider than that one box over lines of its own, with no comma (IN-yoga §13.3, §13.10)
                  return (
                    <Fragment key={p.key}>
                      {i > 0 && (
                        <span className="yf-sp" aria-hidden="true">
                          {' '}
                        </span>
                      )}
                      <span className={fit === null ? 'yf-e' : `yf-e ${fit}`}>
                        <span
                          id={optId(p.step)}
                          role="option"
                          aria-selected={iso === p.step}
                          data-key={p.key}
                          data-step={p.step}
                          className={`yf-m yf-opt${on ? '' : ' off'}${active === p.step ? ' act' : ''}`}
                          aria-hidden={on ? undefined : true}
                          onClick={() => {
                            if (!on) return
                            setAct(p.step)
                            onPick(p.step)
                          }}
                        >
                          <span className="visually-hidden sr-text">{said(p.step)}</span>
                          <span aria-hidden="true">
                            <CapRuns runs={p.runs} />
                          </span>
                          {fit !== 'long' && p.end !== '' && (
                            <span className="yf-comma" aria-hidden="true">
                              {p.end}
                            </span>
                          )}
                        </span>
                      </span>
                    </Fragment>
                  )
                })}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Show how's button (IN-yoga §13.4): its words, its accessible name (the step and the count in the numerals in force)
 * and its title at a step of `n`, naming the keys only while single-key shortcuts are on (D29).
 */
function howButton(step: number, n: number, can: boolean, numerals: DisplaySettings['format']['numerals'], singleKeys: boolean): { text: string; name: string; title: string } {
  if (!can) return { text: 'Show how', name: 'Show how, withheld: a check failed', title: 'Show how is withheld while a check fails' }
  const title = singleKeys ? 'Show how (D) · back (⇧D) · rest (esc)' : 'Show how'
  const of = `${toNumerals(String(step), numerals)} of ${toNumerals(String(n), numerals)}`
  if (step >= n) return { text: 'Done', name: `Done, Show how ${of}: back to rest`, title }
  if (step > 0) return { text: 'Next step', name: `Next step, Show how ${of}`, title }
  return { text: 'Show how', name: 'Show how', title }
}

/**
 * The caption's yoga line at a rung (IN-yoga §2, §4): a Latin name tagged whole as the list tags it (`Nm` in the
 * name's script: `Kemadruma`, `Amala` have no diacritic for `Txt` to find), then the instance's grahas as `CapText`
 * writes them; a Devanagari line is one `sa-Deva` run, as it is measured.
 */
function NameRun({ text, name }: { text: string; name: { text: string; script: LabelMode } }): React.JSX.Element {
  if (name.script === 'hi' || !text.startsWith(name.text)) return <CapText text={text} />
  return (
    <>
      <Nm mode={name.script}>{name.text}</Nm>
      <CapText text={text.slice(name.text.length)} />
    </>
  )
}

/**
 * The caption's ringed line (IN-yoga §2, §4): `Ringed:` and each graha's abbreviation tagged in the script it is
 * written in (`Nm`: a Devanagari one `sa-Deva`), or the nothing-ringed sentence at its rung.
 */
function RingedRun({ r, text, mode, display }: { r: Ring; text: string; mode: LabelMode; display: Pick<DisplaySettings, 'labels'> }): React.JSX.Element {
  if (r.reason !== 'ringed') return <CapText text={text} />
  return (
    <>
      {RINGED_LEAD}
      {ringedGrahas(r, mode, display).map((g, i) => (
        <Fragment key={i}>
          {i > 0 && ', '}
          <Nm mode={g.mode}>{g.text}</Nm>
        </Fragment>
      ))}
    </>
  )
}

/**
 * A caption run the unknown birth time decides (IN-yoga §4, §6): the shared varies mark (`.yo-varies vy`: text-3 over a
 * dotted rule, W16) and ", varies with birth time" for a screen reader, as the list's row draws its name; `title` the
 * mark's own title where its line has none (a listed clause, the step line).
 */
function VariesRun({ on, title, children }: { on: boolean; title?: string; children: React.ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <>
      <span className="yo-varies vy" title={title}>
        {children}
      </span>
      <span className="visually-hidden">{VARIES_SR}</span>
    </>
  )
}

/**
 * An article and the word after it joined by a no-break space, so a wrapped line never ends on `a`, `an` or `the`: the
 * word in this run, or at its end the next run's first word (`a ` before a titled `tārāgraha`, a name's run).
 */
const keepArticles = (t: string): string => t.replace(/(?<![\p{L}\p{M}])(a|an|the) (?=\S|$)/giu, '$1\u00a0')

/**
 * A listed clause's or the step line's runs (IN-yoga §13.3, §13.4): a graha's or the Lagna's name or abbreviation tagged
 * in the mode it is written in (`Nm`), a term S2 titles in its titled span (`tārāgraha`, S2 §6, as the conditions
 * card's), the rest a caption text, its articles kept with the word after them (`keepArticles`); each stretch of runs
 * the birth time decides in one varies mark.
 */
function CapRuns({ runs }: { runs: readonly CaptionRun[] }): React.JSX.Element {
  const groups: CaptionRun[][] = []
  for (const r of runs) {
    const last = groups[groups.length - 1]
    if (last && last[0]!.varies === r.varies) last.push(r)
    else groups.push([r])
  }
  return (
    <>
      {groups.map((g, i) => (
        <VariesRun key={i} on={g[0]!.varies} title={VARIES_TITLE}>
          {g.map((r, j) =>
            r.mode !== undefined ? (
              <Nm key={j} mode={r.mode}>
                {r.text}
              </Nm>
            ) : r.title !== undefined ? (
              <span key={j} className="tara" title={r.title}>
                <CapText text={r.text} />
              </span>
            ) : (
              <CapText key={j} text={keepArticles(r.text)} />
            ),
          )}
        </VariesRun>
      ))}
    </>
  )
}

/**
 * The ring swatch's width: the abbreviation's advance in its own face (the Devanagari family's for a Devanagari
 * abbreviation, as the swatch draws it), RING_PAD each side, and the stroke's outer half each side.
 */
function swatchWidth(text: string, px: number, measure: FaceMeasure): number {
  return r2(measure(text, px, 600, devaLang(text) !== undefined) + 2 * (RING_PAD + RING_W / 2))
}

/** The points the key's samples can show: the nine grahas (ringed or dimmed) and the Ascendant (the varies mark). */
const KEY_POINTS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'As'] as const

/**
 * The key's sample slot (IN-yoga §2, §13.7): the widest ring swatch any of the key's points draws at the token size, and
 * never narrower than a mark swatch, so the key's words start on one line for every yoga, step and isolated row.
 */
function keySlot(display: Pick<DisplaySettings, 'labels'>, px: number, measure: FaceMeasure): number {
  return Math.max(MARK_W, ...KEY_POINTS.map((p) => swatchWidth(pointAbbr(p, display), px, measure)))
}

/** The ring swatch's height: the abbreviation's ink (`fallbackInk`), RING_PAD above and below, and the stroke's outer halves. */
function swatchHeight(text: string, px: number): number {
  const ink = fallbackInk(text, px)
  return r2(ink.top + ink.foot + 2 * (RING_PAD + RING_W / 2))
}

/** The dimmed sample's line and the varies sample's box (yogas.css `.yf-key-dim`: a 16 px line; `.yf-key-vy`: 2 + 14 + 2). */
const KEY_DIM_H = 16
const KEY_VY_H = 18

/**
 * The key's one row height (IN-yoga §2, §13.7): the tallest sample of the rows it holds, the ringed graha's ring swatch
 * at the token size or the varies sample's box, and never under the dimmed sample's 16 px line, so every row's sample
 * and words stand centred in one height and the words step on one pitch at rest, at every step and with any row
 * isolated (the rows held are the yoga's, `keyHeld`); with the key's 2 px between rows (yogas.css) the pitch is 18 px at
 * the least, the mark rows' own before (14 px lines 4 px apart). Only the samples the key shows count: sized by every
 * sample a key could show, and 4 px apart, Delhi 1962's Nīcabhaṅga Ju in East at 1280 × 800, its nine clauses listed,
 * pushed Show how's step line over the card's head by 14 px.
 */
function keyRow(rows: { ringed: string | null; varies: boolean }, px: number): number {
  return Math.max(KEY_DIM_H, rows.varies ? KEY_VY_H : 0, rows.ringed !== null ? swatchHeight(rows.ringed, px) : 0)
}

/**
 * The key (IN-yoga §2), directly under the legend: the figure's mark rows, then while a graha is ringed, the first
 * ringed graha's abbreviation in the chart's token type inside the chart's own ring (dotted where the birth time decides
 * the grahas), `ringed: takes part`, and a dimmed graha's abbreviation in the chart's dim ink at the chart's size,
 * `dimmed: every other graha`; under an unknown birth time, the Ascendant's abbreviation in the shared varies mark,
 * `dotted: varies with birth time`. Shape, not colour, carries the ring; the dim and the dots are second cues, each said
 * in words. Nothing ringed, no mark and the time known: no key (a swatch of a mark the chart does not draw would say
 * nothing). Each sample stands at the start of one fixed slot (`keySlot`), on the caption's left edge, so the words
 * beside the samples start on one line. The mark rows are `held`'s, in `KEY_KINDS`' one order, each shown where `marks`
 * (the step's) has it and pending in its place otherwise (§13.4, §13.7); the hatch by its cancellation's result in
 * `Y.cancelResultWord`'s words for the item (`present`).
 */
function FigureKey({ keyRef, swatchRef, ringed, ringVaries, sample, varies, slot: w, px, measure, marks, held, present }: { keyRef: React.Ref<HTMLUListElement>; swatchRef: React.Ref<SVGSVGElement>; ringed: string | null; ringVaries: boolean; sample: string | null; varies: string | null; slot: number; px: number; measure: FaceMeasure; marks: KeyMarks; held: KeyMarks; present: boolean }): React.JSX.Element {
  const slot = `${w}px`
  const row = keyRow({ ringed, varies: varies !== null }, px)
  const h = { minHeight: `${row}px` }
  const words: Readonly<Record<keyof KeyMarks, string>> = {
    lit: 'lit: a passing clause’s bhāva',
    dash: 'dashed: a failing clause’s bhāva',
    dot: 'dotted edge: a clause that varies',
    pass: 'badge: the clause passes',
    fail: '× badge: the clause fails',
    // a no-break space after `a`, so a row that wraps never ends a line on the article
    veto: `hatched: a\u00a0cancellation that ${Y.cancelResultWord(true, present)}`,
    open: `broken hatch: a\u00a0cancellation that ${Y.cancelResultWord(false, present)}`,
  }
  return (
    <ul ref={keyRef} className="yf-key">
      {KEY_KINDS.map((kind) => held[kind] && <MarkRow key={kind} kind={kind} on={marks[kind]} slot={slot} row={row} words={words[kind]} />)}
      {ringed !== null && (
        <li style={h}>
          <span aria-hidden="true" style={{ width: slot }}>
            <RingSwatch svgRef={swatchRef} text={ringed} varies={ringVaries} px={px} measure={measure} />
          </span>
          <span>ringed: takes part</span>
        </li>
      )}
      {ringed !== null && sample !== null && (
        <li style={h}>
          <span className="yf-key-dim" lang={devaLang(sample)} aria-hidden="true" style={{ width: slot, fontSize: `${px}px` }}>
            {sample}
          </span>
          <span>
            <SaText text="dimmed: every other graha" />
          </span>
        </li>
      )}
      {varies !== null && (
        <li style={h}>
          <span className="yf-key-vy" aria-hidden="true" style={{ width: slot, fontSize: `${px}px` }}>
            <span className="yo-varies vy" lang={devaLang(varies)}>
              {varies}
            </span>
          </span>
          <span>dotted: varies with birth time</span>
        </li>
      )}
    </ul>
  )
}

/** A mark swatch's box: a bhāva's corner or a badge, 18 × 12. */
const MARK_W = 18
const MARK_H = 12

/**
 * One key row of the figure's marks (IN-yoga §13.7): its swatch in the chart's own ink (the lit wash, the dashed or
 * dotted edge with every corner closed, `swatchSides`, a passing or failing badge's outline, the veto hatch whole or
 * broken), at the start of the key's slot, and its words; pending in its place (`on` false) at a Show how step that
 * shows no such mark.
 */
function MarkRow({ kind, on, slot, row, words }: { kind: keyof KeyMarks; on: boolean; slot: string; row: number; words: string }): React.JSX.Element {
  const hatch = useId()
  // an edge's 2 px stroke stands inside the swatch as the chart's stands inside its cell; an outline's 1 px on the half
  const inset = kind === 'dash' || kind === 'dot' ? 1 : 0.5
  return (
    <li data-mark={kind} className={`yf-m${on ? '' : ' off'}`} aria-hidden={on ? undefined : true} style={{ minHeight: `${row}px` }}>
      <span aria-hidden="true" style={{ width: slot }}>
        <svg className="yf-key-svg" width={MARK_W} height={MARK_H} viewBox={`0 0 ${MARK_W} ${MARK_H}`}>
          {(kind === 'veto' || kind === 'open') && (
            <defs>
              <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="5" className={`k-hl${kind === 'open' ? ' open' : ''}`} />
              </pattern>
            </defs>
          )}
          {kind === 'dash' || kind === 'dot' ? (
            <path className={`k-${kind}`} d={swatchSides(kind, MARK_W, MARK_H, inset)} />
          ) : (
            <rect className={`k-${kind}`} x={inset} y={inset} width={MARK_W - 2 * inset} height={MARK_H - 2 * inset} rx={kind === 'pass' || kind === 'fail' ? BADGE_RX : 0} fill={kind === 'veto' || kind === 'open' ? `url(#${hatch})` : undefined} />
          )}
        </svg>
      </span>
      <span>
        <SaText text={words} />
      </span>
    </li>
  )
}

/**
 * A ringed token as the chart draws it (chartScene `ringPill`: RING_PAD round the ink, the RING_W stroke on its centre
 * line), the abbreviation at the chart's token size and weight, its ink from the faces' proportions (`fallbackInk`) and
 * its advance measured as the caption's.
 */
function RingSwatch({ svgRef, text, varies, px, measure }: { svgRef: React.Ref<SVGSVGElement>; text: string; varies: boolean; px: number; measure: FaceMeasure }): React.JSX.Element {
  const ink = fallbackInk(text, px)
  const half = RING_W / 2
  const x = r2(half + RING_PAD)
  const base = r2(half + RING_PAD + ink.top)
  const W = swatchWidth(text, px, measure)
  const H = swatchHeight(text, px)
  return (
    <svg ref={svgRef} className="yf-key-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <rect className={`pill-sel ring${varies ? ' vy' : ''}`} x={half} y={half} width={r2(W - RING_W)} height={r2(H - RING_W)} rx={PILL_RX} />
      <text x={x} y={base} lang={devaLang(text)} style={{ fontSize: `${px}px` }}>
        {text}
      </text>
    </svg>
  )
}
