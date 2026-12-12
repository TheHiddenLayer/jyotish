/**
 * T1-09 Yoga Figures, the rings phase (docs/spec/redesign/IN-yoga.md): the selected yoga's participants ringed on the
 * user's own D1 chart (the app's ChartView with its `figure` overlay, R-A), a caption column beside it whose key ends on
 * the chart's last line (S13-A1), its lines fitted by fractional measure (S13-A2), and the rule line with its tags and
 * checks (S13-A3). The checks fail closed: a participant the chart cannot draw withholds the figure (T-FAIL).
 *
 * The registry entry (kit/audit.ts) follows MeasuredMount's protocol (pending at each commit, the first paint timed to
 * the frame after it, the audits once the drawing has stood AUDIT_QUIET_MS, in an idle callback): the chart's own
 * `verify()` problems (DESIGN §4.6, the authority on the chart's type and packing), the rings it drew against the
 * engine's participants, the kit's page audit of the card and the key's drawing (`domAudit`), the counts (ringed,
 * dimmed, participants) and, under an unknown time, the noon scan.
 */
import { useCallback, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChartResult, YogaResultItem } from '@shared/types'
import { ChartView, type FigureOverlay, type FigureVerify } from '../../components/ChartView'
import { angleFmt, VARIES_SR, VARIES_TITLE } from '../../components/planetFacts'
import { Badge, Txt } from '../../components/ui'
import { devaLang, indeterminateOf, VARIES } from '../../model/labels'
import { testMeasure } from '../../model/layout'
import { pointAbbr, signEnglish } from '../../model/names'
import * as Y from '../../model/yogas'
import { useApp } from '../../state'
import { markPending, recordFirstPaint, recordFrame, registerInstrument, unregisterInstrument, type AuditResult } from '../kit/audit'
import { firstFailure } from '../kit/checks'
import { noonScan } from '../kit/format'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { PAGE_CLOCK } from '../kit/motion'
import { InstrumentCard } from '../ui/InstrumentCard'
import { AUDIT_IDLE_TIMEOUT_MS, AUDIT_QUIET_MS } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { domAudit } from '../ui/domAudit'
import { attachSince, captionRungs, captionRuns, CHART_NAME, chartFigureLine, checkDisputes, checkRinged, CHART_PAD, dimmedOf, disputedTitle, disputesOf, fitCaption, instanceWords, latinName, ringOf, ruleTags, section11Of, spokenLines, STYLE_WORD, YOGA_ID, YOGA_SURFACE, type FaceMeasure, type FigureRule } from './model'

/** The card's title, its words joined by a no-break space (the kit's title is an inline flex box; IN-karaka §12 IK). */
const TITLE = 'Yoga\u00a0Figures'
/** The chart's id (selection origin, `data-chart-id`). */
const CHART_ID = 'yo-fig'
/** A caption text with its Devanagari runs tagged `sa-Deva` and its IAST runs `sa-Latn` (DESIGN I8, A11Y-008). */
function CapText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {captionRuns(text).map((r, i) =>
        r.deva ? (
          <span key={i} lang="sa-Deva">
            {r.text}
          </span>
        ) : (
          <Txt key={i}>{r.text}</Txt>
        ),
      )}
    </>
  )
}

const SVG_NS = 'http://www.w3.org/2000/svg'
let devaProbe: SVGTextElement | null = null
const devaCache = new Map<string, number>()

/**
 * A Devanagari run's advance as the caption draws it (base.css `[lang='sa-Deva']`: `--font-deva`), fractional px, read
 * as the kit reads the UI family's (an off-screen SVG `<text>`, `getComputedTextLength`), cached per kit fonts
 * generation `gen`; without a DOM (unit tests), the layout's test measure. The kit measures the UI family only (§12 IK).
 */
function devaMeasure(text: string, px: number, weight: 400 | 600, gen: number): number {
  const key = `${gen}|${weight}|${px}|${text}`
  const hit = devaCache.get(key)
  if (hit !== undefined) return hit
  if (typeof document === 'undefined' || !document.body) return testMeasure(text, px)
  if (!devaProbe?.isConnected) {
    const svg = document.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('width', '1')
    svg.setAttribute('height', '1')
    svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none'
    devaProbe = document.createElementNS(SVG_NS, 'text')
    devaProbe.style.fontFamily = 'var(--font-deva)'
    devaProbe.style.letterSpacing = 'normal'
    svg.appendChild(devaProbe)
    document.body.appendChild(svg)
  }
  devaProbe.style.fontWeight = String(weight)
  devaProbe.style.fontSize = `${px}px`
  devaProbe.textContent = text
  const w = devaProbe.getComputedTextLength()
  if (devaCache.size > 512) devaCache.clear()
  devaCache.set(key, w)
  return w
}

export interface YogaFiguresProps {
  chart: ChartResult
  item: YogaResultItem
  /** The chart's edge (`figurePlace`, from the row's height and the card's width). */
  s: number
  /** Where the conditions card stands, for the withheld sentence (`under Conditions` in the segment, `below` stacked). */
  companionWhere: string
}

export function YogaFigures({ chart, item, s, companionWhere }: YogaFiguresProps): React.JSX.Element {
  const { display, mode } = useApp()
  const fonts = useKitFonts()
  const style = display.chartStyle
  const { ring, reason } = useMemo(() => ringOf(item), [item])
  const readings = useMemo(() => disputesOf(item), [item])
  const tags = useMemo(() => ruleTags(item, readings), [item, readings])
  // the rings the chart drew where they were not the engine's participants (`ringed = engine` fails closed, IN-yoga §3)
  const [misdrawn, setMisdrawn] = useState<{ item: YogaResultItem; chart: ChartResult; ringed: string[] } | null>(null)
  const drawnBad = misdrawn && misdrawn.item === item && misdrawn.chart === chart ? misdrawn.ringed : null
  const checks = useMemo(() => {
    const ringed = checkRinged(item, chart, drawnBad)
    const out = ringed ? [ringed] : []
    if (readings.length || section11Of(item).length) out.push(checkDisputes(item, readings, disputedTitle(item, readings)))
    return out
  }, [item, chart, drawnBad, readings])
  const failed = firstFailure(checks)
  const words = instanceWords(item, mode, display, true)
  const rule: FigureRule & { whatShort: string } = { what: words.full, whatShort: words.name, source: Y.sourceDisplay(item.source).short, tags, checks }
  const lagnaOpen = indeterminateOf(chart).sign('D1', 'As')
  const chartLine = `${latinName(CHART_NAME)} chart, ${STYLE_WORD[style]} Indian style, Lagna ${signEnglish(chart.lagna.sign)}${lagnaOpen ? ` (${VARIES})` : ''}`
  const spoken = spokenLines({ item, ring, reason, chartLine, rule, withheld: failed })

  // ------------------------------------------------------------------ the registry (MeasuredMount's protocol)
  // the body's node: a new one each time the card is expanded again, which the audits follow (below)
  const [body, setBody] = useState<HTMLDivElement | null>(null)
  const keyRef = useRef<HTMLUListElement>(null)
  const swatchRef = useRef<SVGSVGElement>(null)
  const report = useRef<FigureVerify | null>(null)
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  // A new figure's render instant (its frame time runs from here to its commit), with what drew it.
  const stamp = useMemo(() => ({ at: PAGE_CLOCK.now(), chart, item, s, style, display, mode, fonts }), [chart, item, s, style, display, mode, fonts])
  // The first render: the first paint is timed from here (from the attach, after a teardown: `attachSince`).
  const [t0] = useState(() => PAGE_CLOCK.now())
  const clock = useRef<{ quiet: ReturnType<typeof setTimeout> | null; idle: number | null; paint: number | null; painted: boolean; since: number; tornAt: number | null; recorded: boolean }>({ quiet: null, idle: null, paint: null, painted: false, since: t0, tornAt: null, recorded: false })
  const hasKey = ring.length > 0 || lagnaOpen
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
      if (hasKey && !keyRef.current) problems.push('the key is not drawn')
    }
    const drawn = r !== null && !failed
    const a: AuditResult = {
      texts: svg ? svg.querySelectorAll('text').length : 0,
      strokes: svg ? svg.querySelectorAll('line, path, polygon, rect').length : 0,
      overlaps: 0,
      clipped: 0,
      crossings: 0,
      small: 0,
      angleErrMax: 0,
      timeErrMax: 0,
      counts: { ringed: drawn ? r.ringed.length : 0, dimmed: drawn ? r.dimmed.length : 0, participants: item.participants.length },
      frames: {},
      problems: [],
    }
    registerInstrument(YOGA_ID, a, { nodes: svg ? svg.querySelectorAll('*').length + 1 : 0, problems, frames: {}, noon })
  })
  // After each draw: the chart's report, and a ring set that is not the engine's fails `ringed = engine` (the state is
  // set only then, so a figure drawn as the engine says re-renders nothing). ChartView calls it from its layout effect
  // through an effect event, so it is this render's.
  const onVerify = (r: FigureVerify): void => {
    report.current = r
    if (Y.participantsVary(item)) return
    if ([...r.ringed].sort().join(' ') !== [...ring].sort().join(' ')) setMisdrawn({ item, chart, ringed: r.ringed })
  }
  // The effects attach: after a teardown (an Activity hidden and shown again, StrictMode's rehearsal) the next first
  // paint is timed by `attachSince`, never across the time the card stood hidden (IN-yoga §9).
  useLayoutEffect(() => {
    const t = clock.current
    t.since = attachSince(t, PAGE_CLOCK.now())
    if (t.tornAt !== null) t.recorded = false
    t.tornAt = null
    return () => {
      if (t.quiet !== null) clearTimeout(t.quiet)
      if (t.idle !== null) cancelIdleCallback(t.idle)
      if (t.paint !== null) cancelAnimationFrame(t.paint)
      Object.assign(t, { quiet: null, idle: null, paint: null, painted: false, tornAt: PAGE_CLOCK.now() })
      unregisterInstrument(YOGA_ID)
    }
  }, [])
  // The audits, once the figure has stood quiet (MeasuredMount's protocol): pending until they run.
  const scheduleAudits = useEffectEvent((): void => {
    const t = clock.current
    markPending(YOGA_ID)
    if (t.quiet !== null) clearTimeout(t.quiet)
    if (t.idle !== null) cancelIdleCallback(t.idle)
    t.idle = null
    t.quiet = setTimeout(() => {
      t.quiet = null
      t.idle = requestIdleCallback(() => runAudits(), { timeout: AUDIT_IDLE_TIMEOUT_MS })
    }, AUDIT_QUIET_MS)
  })
  // The commit's layout, done now so the frame time below includes it.
  const layOut = useEffectEvent((): void => void body?.getBoundingClientRect())
  // Each new figure's commit: its first paint (or its frame time), then its audits once it has stood.
  useLayoutEffect(() => {
    const t = clock.current
    layOut()
    const end = PAGE_CLOCK.now()
    if (!t.painted) {
      t.painted = true
      t.paint = requestAnimationFrame(() => {
        t.paint = null
        // an animation frame runs before its paint: a message posted from it is delivered after the paint
        const ch = new MessageChannel()
        ch.port1.onmessage = () => {
          ch.port1.close()
          recordFirstPaint(YOGA_ID, PAGE_CLOCK.now() - t.since)
          t.recorded = true
        }
        ch.port2.postMessage(null)
      })
    } else recordFrame(YOGA_ID, end - stamp.at)
    scheduleAudits()
  }, [stamp])
  // The body drawn again (the card expanded after a collapse, its view shown again while collapsed and then expanded):
  // audited anew, so the registry holds the figure that shows (the rev2 fix e2e: collapsed, switched away and back,
  // then expanded, the figure stood unregistered until the next yoga, a draw that changed no figure)
  useLayoutEffect(() => {
    if (body) scheduleAudits()
  }, [body])

  // ------------------------------------------------------------------ the caption's room (fractional, S13-A2)
  // A callback ref: the column is a new node each time the card is expanded again (or a withheld figure is drawn), so
  // the observer follows the node, never a detached one whose width reads 0 (the rev2 probe: every line dropped).
  const [room, setRoom] = useState<number | null>(null)
  const capRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const w = entries[entries.length - 1]?.contentRect.width
      if (w !== undefined) setRoom(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rungs = useMemo(() => captionRungs(item, ring, reason, mode, display), [item, ring, reason, mode, display])
  // measured in this render, so a face that arrives (useKitFonts re-renders) fits the caption again
  const measure: FaceMeasure = (text, px, weight, deva) => (deva ? devaMeasure(text, px, weight, fonts) : kitMeasure(text, px, weight))
  const fit = fitCaption(rungs, room, measure)
  const figure: FigureOverlay = { ring, spoken: chartFigureLine(item, ring, reason), onVerify }
  const statusVaries = Y.presenceVaries(item)
  const sample = dimmedOf(ring)[0]
  // a shortened rung's title is its line's first (a varies line's led by the varies title, as the list's row)
  const titleOf = (full: string, shortened: boolean, varies: boolean): string | undefined => (varies ? `${VARIES_TITLE} ${full}` : shortened ? full : undefined)

  return (
    <InstrumentCard id={YOGA_ID} surface={YOGA_SURFACE} title={TITLE} deva="योग" note={<Txt>{`${CHART_NAME} · ${STYLE_WORD[style]} Indian`}</Txt>} spoken={spoken} rule={rule} minW={s + CHART_PAD} className="yf-card">
      <div ref={setBody} className="yf-body" style={{ height: s + CHART_PAD }}>
        {failed ? (
          <Withheld check={failed} companionWhere={companionWhere} />
        ) : (
          <>
            <div className="yf-chart" style={{ width: s + CHART_PAD }}>
              <ChartView chart={chart} varga="D1" chartId={CHART_ID} title={CHART_NAME} size={s} table={false} figure={figure} />
            </div>
            <div ref={capRef} className="yf-cap">
              <div className="yf-lines">
                {fit.name >= 0 && (
                  <p className="yf-name" data-rung={fit.name} title={titleOf(rungs.name[0]!, fit.name > 0, statusVaries)}>
                    <span className="yf-run">
                      <VariesRun on={statusVaries}>
                        <CapText text={rungs.name[fit.name]!} />
                      </VariesRun>
                    </span>
                    {Y.instanceLabel(item, mode).unverified && <Badge kind="unverified">Unverified</Badge>}
                  </p>
                )}
                {fit.status >= 0 && (
                  <p className="yf-line" data-rung={fit.status} data-line="status" title={statusVaries ? `${VARIES_TITLE} ${rungs.status[0]!}` : rungs.status[0]}>
                    <VariesRun on={statusVaries}>{rungs.status[fit.status]!}</VariesRun>
                  </p>
                )}
                {fit.ringed >= 0 && (
                  <p className="yf-line" data-rung={fit.ringed} data-line="ringed" data-reason={reason} title={titleOf(rungs.ringed[0]!, fit.ringed > 0, reason === 'varies')}>
                    <VariesRun on={reason === 'varies'}>
                      <CapText text={rungs.ringed[fit.ringed]!} />
                    </VariesRun>
                  </p>
                )}
              </div>
              {hasKey && <FigureKey keyRef={keyRef} swatchRef={swatchRef} ringed={ring.length > 0} sample={sample === undefined ? null : pointAbbr(sample, display)} varies={lagnaOpen ? pointAbbr('As', display) : null} />}
            </div>
          </>
        )}
      </div>
    </InstrumentCard>
  )
}

/**
 * A caption run the unknown birth time decides (IN-yoga §4, §6): the shared varies mark (`.yo-varies vy`: text-3 over a
 * dotted rule, W16) and ", varies with birth time" for a screen reader, as the list's row draws its name.
 */
function VariesRun({ on, children }: { on: boolean; children: React.ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <>
      <span className="yo-varies vy">{children}</span>
      <span className="visually-hidden">{VARIES_SR}</span>
    </>
  )
}

/**
 * The key (IN-yoga §2), at the caption's foot so its last line ends on the chart's: while a graha is ringed, a ring drawn
 * with the chart's own ring class, `ringed: takes part`, and a dimmed graha's abbreviation in the chart's dim ink,
 * `dimmed: every other graha`; under an unknown birth time, the Ascendant's abbreviation in the shared varies mark,
 * `dotted: varies with birth time`. Shape, not colour, carries the ring; the dim and the dots are second cues, each said
 * in words. Nothing ringed and the time known: no key (a swatch of a mark the chart does not draw would say nothing).
 */
function FigureKey({ keyRef, swatchRef, ringed, sample, varies }: { keyRef: React.Ref<HTMLUListElement>; swatchRef: React.Ref<SVGSVGElement>; ringed: boolean; sample: string | null; varies: string | null }): React.JSX.Element {
  return (
    <ul ref={keyRef} className="yf-key">
      {ringed && (
        <li>
          <svg ref={swatchRef} className="yf-key-svg" width={22} height={14} viewBox="0 0 22 14" aria-hidden="true">
            <rect className="pill-sel ring" x={0.75} y={0.75} width={20.5} height={12.5} rx={3.5} />
          </svg>
          <span>ringed: takes part</span>
        </li>
      )}
      {ringed && sample !== null && (
        <li>
          <span className="yf-key-dim" lang={devaLang(sample)} aria-hidden="true">
            {sample}
          </span>
          <span>dimmed: every other graha</span>
        </li>
      )}
      {varies !== null && (
        <li>
          <span className="yf-key-vy" aria-hidden="true">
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
