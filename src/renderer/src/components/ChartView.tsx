/**
 * ChartView: North / South / East Indian chart in SVG (display §5), with §6 labels and markers, §7 crowded-cell layout,
 * §9.1 selection, §9.2 aspect lines, §9.3 synchronised highlights, §9.4 transit overlay, §9.7 keyboard navigation and
 * §12 accessibility (role=group + hidden data table). Also renders the ashtakavarga "chart form" (display §8.4c) when
 * `numbers` is given.
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ChartResult, PointId, VargaKey } from '@shared/types'
import { toNumerals } from '@shared/format'
import { savBand, type SavBand } from '../model/ashtakavarga'
import {
  EAST_LINES,
  NORTH_LINES,
  SOUTH_LINES,
  allSignRegions,
  polyBounds,
  polyPoints,
  shortenSegment,
  southLagnaMarker,
  splitRegionForTransit,
  type GeometryOptions,
  type Poly,
  type Pt,
  type SignRegion,
} from '../model/geometry'
import { aspectAnnouncement, mappedSign, navigate, selectionVisibleIn, type Selection } from '../model/interaction'
import {
  bodiesBySign,
  buildChartBodies,
  buildTransitBodies,
  isVectorMarker,
  labelPlainText,
  labelWidth,
  markerText,
  vargaLagnaSign,
  type ChartBody,
  type MarkerKind,
} from '../model/labels'
import { layoutLabels, type LayoutResult } from '../model/layout'
import { signAbbr, signEnglish } from '../model/names'
import { measureText, useFontsReady } from '../measure'
import { useApp, useSelection } from '../state'

export interface ChartViewProps {
  chart: ChartResult
  varga: VargaKey
  /** Unique id of this chart instance (selection origin, DOM ids). */
  chartId: string
  /** Main title, e.g. "D1 Rāśi". */
  title: string
  subtitle?: string
  transit?: ChartResult | null
  /** Draw transits regardless of `display.transit.overlay`. */
  forceOverlay?: boolean
  /** Ashtakavarga chart form: one number per sign (sign index 0..11), no planet labels. */
  numbers?: readonly number[] | null
  /** Tint AV regions by SAV band (display §8.4c). */
  bands?: boolean
  /** Render smaller with no table toggle (varga grid thumbnails). */
  compact?: boolean
  /** Extra highlight of signs 1..12 (e.g. rasi drishti targets from a table). */
  extraHighlight?: readonly number[]
  className?: string
  footer?: ReactNode
}

interface PlacedBody {
  body: ChartBody | null
  badge: { count: number; s: number } | null
  x: number
  y: number
  w: number
  h: number
  f: number
}

const VECTOR_PATH: Record<string, string> = {
  exalt: 'M5 1 L9 9 L1 9 Z',
  debil: 'M1 1 L9 1 L5 9 Z',
  vargottama: 'M1.5 1.5 H8.5 V8.5 H1.5 Z',
}

const MARKER_CLASS: Record<MarkerKind, string> = {
  retro: 'mk-retro',
  combust: 'mk-combust',
  exalt: 'mk-exalt',
  debil: 'mk-debil',
  vargottama: 'mk-vargottama',
  own: 'mk-own',
  mt: 'mk-own',
}

function layoutCell(region: Poly, bodies: readonly ChartBody[], script: 'en' | 'hi'): LayoutResult {
  const byKey = new Map(bodies.map((b) => [b.key, b]))
  const measure = (text: string, f: number): number => {
    const b = byKey.get(text)
    return b ? labelWidth(b, f, measureText, script) : measureText(text, f)
  }
  return layoutLabels(region, bodies.map((b) => b.key), measure)
}

function placed(result: LayoutResult, bodies: readonly ChartBody[], s: number): PlacedBody[] {
  const byKey = new Map(bodies.map((b) => [b.key, b]))
  const f = result.font ?? 9
  return result.rows.flatMap((row) =>
    row.items.map((it) => ({
      body: it.overflowBadge ? null : (byKey.get(it.text) ?? null),
      badge: it.overflowBadge ? { count: result.overflow, s } : null,
      x: it.x,
      y: it.y,
      w: it.w,
      h: it.h,
      f,
    })),
  )
}

export function ChartView(props: ChartViewProps): React.JSX.Element {
  const { chart, varga, chartId, title, subtitle, transit, forceOverlay, numbers, bands, compact, extraHighlight } = props
  const { display, groups, announce } = useApp()
  const { selection, hover, select, setHover } = useSelection()
  const fontsGen = useFontsReady()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const lagnaSign = vargaLagnaSign(chart, varga)
  const script = display.labels.script
  const style = display.chartStyle
  const geom: GeometryOptions = useMemo(
    () => ({
      style,
      southVariant: display.south.variant,
      showSignLabels: display.fixedSign.showSignLabels,
      northSignNumberPosition: display.north.signNumberPosition,
    }),
    [style, display.south.variant, display.fixedSign.showSignLabels, display.north.signNumberPosition],
  )
  const L = lagnaSign ?? 1
  const regions = useMemo(() => allSignRegions(L, geom), [L, geom])
  const natal = useMemo(() => (numbers ? [] : buildChartBodies(chart, varga, display, groups)), [chart, varga, display, groups, numbers])
  const overlayOn = !numbers && !!transit && varga === 'D1' && (forceOverlay || display.transit.overlay)
  const transitBodies = useMemo(() => (overlayOn && transit ? buildTransitBodies(transit, display) : []), [overlayOn, transit, display])
  const natalBySign = useMemo(() => bodiesBySign(natal, display.labels.order), [natal, display.labels.order])
  const transitBySign = useMemo(() => bodiesBySign(transitBodies, display.labels.order), [transitBodies, display.labels.order])

  const layouts = useMemo(() => {
    void fontsGen
    const out = new Map<number, { natal: PlacedBody[]; transit: PlacedBody[]; sep: number | null; region: SignRegion }>()
    for (const r of regions) {
      const nb = natalBySign.get(r.s) ?? []
      const tb = transitBySign.get(r.s) ?? []
      if (overlayOn) {
        const split = splitRegionForTransit(r.labelRegion)
        out.set(r.s, {
          natal: placed(layoutCell(split.natal, nb, script), nb, r.s),
          transit: placed(layoutCell(split.transit, tb, script), tb, r.s),
          sep: split.separatorY,
          region: r,
        })
      } else {
        out.set(r.s, { natal: placed(layoutCell(r.labelRegion, nb, script), nb, r.s), transit: [], sep: null, region: r })
      }
    }
    return out
  }, [regions, natalBySign, transitBySign, overlayOn, script, fontsGen])

  // ------------------------------------------------------------------ selection / highlight
  const signOfPoint = (code: PointId, which: 'natal' | 'transit' = 'natal'): number | null => {
    const list = which === 'natal' ? natal : transitBodies
    return list.find((b) => b.point === code)?.sign ?? null
  }
  const sync = display.sync.selection
  const highlightFor = (sel: Selection): number | null => {
    if (!sel || !selectionVisibleIn(sel, chartId, sync)) return null
    if (sel.kind === 'graha') return signOfPoint(sel.code)
    if (sel.kind === 'house' && !sync && sel.chartId !== chartId) return null
    return mappedSign(sel, L, display.sync.houseMapping)
  }
  const selectedSign = highlightFor(selection)
  const hoverSign = highlightFor(hover)
  const selectedGraha = selection?.kind === 'graha' && selectionVisibleIn(selection, chartId, sync) ? selection.code : null
  const hoverGraha = hover?.kind === 'graha' && selectionVisibleIn(hover, chartId, sync) ? hover.code : null

  // ------------------------------------------------------------------ aspects (display §9.2)
  const aspectGraha: PointId | null = display.aspects.mode === 'off' || numbers ? null : (hoverGraha ?? selectedGraha)
  const aspectLines = useMemo(() => {
    if (!aspectGraha || aspectGraha === 'As') return []
    const from = natal.find((b) => b.point === aspectGraha)
    if (!from) return []
    const anchor = (s: number): Pt => (regions[s - 1] as SignRegion).anchor
    if (display.aspects.kind === 'rasi') {
      const targets = chart.dignity.rasiAspects[from.sign - 1] ?? []
      return targets.map((t) => ({ to: t + 1, grade: 1 as number, rasi: true, a: anchor(from.sign), b: anchor(t + 1) }))
    }
    // Graha drishti is computed by the engine from D1 positions; it is drawn on the D1 chart only.
    if (varga !== 'D1') return []
    return chart.dignity.grahaAspects
      .filter((a) => a.from === aspectGraha && (display.aspects.grades === 'all' || a.grade === 1))
      .map((a) => ({ to: a.toSign + 1, grade: a.grade as number, rasi: false, a: anchor(from.sign), b: anchor(a.toSign + 1) }))
  }, [aspectGraha, natal, regions, display.aspects.kind, display.aspects.grades, chart, varga])
  const aspectTargets = new Set(aspectLines.map((l) => l.to))

  const announceAspects = (code: PointId): void => {
    if (display.aspects.mode === 'off' || code === 'As') return
    const from = natal.find((b) => b.point === code)
    if (!from) return
    let targets: number[]
    if (display.aspects.kind === 'rasi') targets = (chart.dignity.rasiAspects[from.sign - 1] ?? []).map((t) => t + 1)
    else if (varga === 'D1') targets = chart.dignity.grahaAspects.filter((a) => a.from === code && (display.aspects.grades === 'all' || a.grade === 1)).map((a) => a.toSign + 1)
    else return
    announce(aspectAnnouncement(code, targets, L))
  }

  // ------------------------------------------------------------------ keyboard (display §9.7)
  const [focusSign, setFocusSign] = useState<number>(L)
  const [hasFocus, setHasFocus] = useState(false)
  const [popover, setPopover] = useState<number | null>(null)
  const cellRefs = useRef(new Map<number, SVGGElement>())
  const wrapRef = useRef<HTMLDivElement>(null)

  const cellSelection = (s: number): Selection =>
    style === 'north' ? { kind: 'house', h: regions[s - 1]?.h ?? 1, chartId, lagnaSign: L } : { kind: 'sign', s, chartId }

  const selectGraha = (code: PointId): void => {
    const same = selection?.kind === 'graha' && selection.code === code
    select(same ? null : { kind: 'graha', code, chartId })
    if (!same) announceAspects(code)
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    if (e.key === 'Escape') {
      if (popover !== null) setPopover(null)
      else select(null)
      return
    }
    const target = e.target as Element
    const onCell = target.getAttribute('data-cell') !== null
    if (!onCell) return
    if (e.key === 'Enter') {
      e.preventDefault()
      select(cellSelection(focusSign))
      return
    }
    if (e.key === ' ') {
      e.preventDefault()
      const first = (natalBySign.get(focusSign) ?? []).find((b) => b.point && b.point !== 'As')
      if (first?.point) selectGraha(first.point)
      return
    }
    const next = navigate(focusSign, e.key, { style, mode: display.a11y.chartArrowMode, southVariant: display.south.variant, lagnaSign: L })
    if (next === null) return
    e.preventDefault()
    setFocusSign(next)
    cellRefs.current.get(next)?.focus()
  }

  // ------------------------------------------------------------------ rendering helpers
  const titleId = `${uid}-title`
  const descId = `${uid}-desc`
  const summary = useMemo(() => {
    if (numbers) return `${title}: ${regions.map((r) => `${signEnglish(r.s - 1)} ${numbers[r.s - 1] ?? 0}`).join('; ')}`
    const occupied = regions.filter((r) => (natalBySign.get(r.s) ?? []).length > 0)
    return `${title}. ${occupied.map((r) => `${style === 'north' ? `House ${r.h}` : signEnglish(r.s - 1)}: ${(natalBySign.get(r.s) ?? []).map((b) => b.accessibleName.split(',')[0]).join(', ')}`).join('. ')}`
  }, [numbers, title, regions, natalBySign, style])

  const bandFill = (b: SavBand): string => (b === 'A' ? 'var(--c-exalt)' : b === 'B' ? 'var(--c-combust)' : 'var(--c-debil)')

  const renderLabel = (p: PlacedBody, kind: 'natal' | 'transit'): ReactNode => {
    const cy = p.y + p.h / 2
    if (p.badge) {
      const s = p.badge.s
      const h = regions[s - 1]?.h ?? 0
      return (
        <g
          key={`badge-${s}-${kind}`}
          role="button"
          tabIndex={hasFocus && focusSign === s ? 0 : -1}
          aria-label={`${p.badge.count} more bodies in ${style === 'north' ? `house ${h}` : signEnglish(s - 1)}`}
          className="badge-btn"
          onClick={(e) => {
            e.stopPropagation()
            setPopover(s)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              setPopover(s)
            }
          }}
        >
          <rect x={p.x - 2} y={p.y} width={p.w + 4} height={p.h} rx={3} className="badge-rect" />
          <text x={p.x} y={cy} fontSize={p.f} dominantBaseline="central" className="badge-text">
            {toNumerals(`+${p.badge.count}`, display.format.numerals)}
          </text>
        </g>
      )
    }
    const b = p.body
    if (!b) return null
    const f = p.f
    const main = `${b.name}${b.deg}`
    let cursor = p.x + measureText(main, f)
    const markerEls: ReactNode[] = []
    b.markers.forEach((m, i) => {
      const t = markerText(m, script)
      if (t !== null && !isVectorMarker(m)) {
        markerEls.push(
          <text key={i} x={cursor} y={cy - 0.32 * f} fontSize={0.75 * f} dominantBaseline="central" className={`mk ${MARKER_CLASS[m]}`}>
            {t}
          </text>,
        )
        cursor += measureText(t, 0.75 * f)
      } else {
        cursor += 0.15 * f
        const sc = 0.07 * f
        markerEls.push(
          <path
            key={i}
            d={VECTOR_PATH[m]}
            transform={`translate(${cursor} ${cy - 0.42 * f}) scale(${sc})`}
            className={`mkv ${MARKER_CLASS[m]}`}
            vectorEffect={m === 'vargottama' ? 'non-scaling-stroke' : undefined}
          />,
        )
        cursor += 0.7 * f
      }
    })
    const isSel = b.point !== null && kind === 'natal' && selectedGraha === b.point
    const isHover = b.point !== null && kind === 'natal' && hoverGraha === b.point
    const hitPad = Math.max(0, (24 - p.h) / 2)
    return (
      <g
        key={b.key}
        role="button"
        tabIndex={hasFocus && focusSign === b.sign ? 0 : -1}
        aria-label={b.accessibleName}
        aria-pressed={isSel}
        data-point={b.point ?? b.key}
        data-kind={kind}
        className={`lbl lbl-${b.group}${isSel ? ' sel' : ''}${isHover ? ' hov' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          if (b.point) selectGraha(b.point)
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && b.point) {
            e.preventDefault()
            e.stopPropagation()
            selectGraha(b.point)
          } else if (e.key === 'Escape') {
            e.stopPropagation()
            cellRefs.current.get(b.sign)?.focus()
          }
        }}
        onMouseEnter={() => {
          if (b.point && kind === 'natal') {
            setHover({ kind: 'graha', code: b.point, chartId })
            if (display.aspects.mode === 'hover') announceAspects(b.point)
          }
        }}
        onMouseLeave={() => setHover(null)}
      >
        <title>{b.accessibleName}</title>
        <rect x={p.x - 2} y={p.y - hitPad} width={p.w + 4} height={p.h + 2 * hitPad} className="hit" />
        {isSel && <rect x={p.x - 2.5} y={p.y + 0.5} width={p.w + 5} height={p.h - 1} rx={3} className="sel-outline" />}
        <text x={p.x} y={cy} fontSize={f} dominantBaseline="central" className={`lbl-text${kind === 'transit' ? ' transit' : ''}`}>
          {main}
        </text>
        {markerEls}
      </g>
    )
  }

  // ------------------------------------------------------------------ main SVG
  const frameLines = style === 'north' ? NORTH_LINES : style === 'south' ? SOUTH_LINES : EAST_LINES
  const showFrame = style !== 'east' || display.east.frame
  const lagnaLine = style === 'south' && !numbers ? southLagnaMarker(L, display.south.variant, display.south.lagnaMarker) : null
  const centreTitle = style !== 'north'

  if (lagnaSign === null) {
    return (
      <figure className={`chart chart-missing ${props.className ?? ''}`}>
        <div className="chart-missing-box">{varga} was not computed by the engine.</div>
        <figcaption>{title}</figcaption>
      </figure>
    )
  }

  const popRegion = popover !== null ? layouts.get(popover) : undefined
  const popBodies = popover !== null ? [...(natalBySign.get(popover) ?? []), ...(transitBySign.get(popover) ?? [])] : []
  const popB = popRegion ? polyBounds(popRegion.region.outline) : null

  return (
    <figure className={`chart chart-${style}${compact ? ' compact' : ''} ${props.className ?? ''}`} ref={wrapRef} data-varga={varga} data-chart-id={chartId}>
      <div className="chart-svg-wrap">
        <svg
          viewBox="0 0 400 400"
          role="group"
          aria-roledescription="chart"
          aria-labelledby={titleId}
          aria-describedby={descId}
          className="chart-svg"
          onKeyDown={onKeyDown}
          onFocus={() => setHasFocus(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHasFocus(false)
          }}
          onMouseLeave={() => setHover(null)}
        >
          <title id={titleId}>{`${title}${subtitle ? `, ${subtitle}` : ''}`}</title>
          <desc id={descId}>{summary}</desc>
          <defs>
            <marker id={`${uid}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 0 L8 4 L0 8 Z" className="arrowhead" />
            </marker>
            <pattern id={`${uid}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="pat-line" />
            </pattern>
            <pattern id={`${uid}-dots`} width="7" height="7" patternUnits="userSpaceOnUse">
              <circle cx="3.5" cy="3.5" r="1.1" className="pat-dot" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="400" height="400" className="chart-bg" />

          {/* region fills: lagna tint (East), AV bands, highlights */}
          {regions.map((r) => {
            const fills: ReactNode[] = []
            const pts = polyPoints(r.outline)
            if (style === 'east' && r.s === L && !numbers) fills.push(<polygon key="lf" points={pts} className="fill-lagna" />)
            if (numbers && bands) {
              const b = savBand(numbers[r.s - 1] ?? 0)
              fills.push(<polygon key="band" points={pts} style={{ fill: bandFill(b) }} className="fill-band" />)
              if (b === 'B') fills.push(<polygon key="pat" points={pts} fill={`url(#${uid}-hatch)`} className="fill-pattern" />)
              if (b === 'C') fills.push(<polygon key="pat" points={pts} fill={`url(#${uid}-dots)`} className="fill-pattern" />)
            }
            if (aspectTargets.has(r.s)) fills.push(<polygon key="asp" points={pts} className="fill-aspect" />)
            if (extraHighlight?.includes(r.s)) fills.push(<polygon key="xh" points={pts} className="fill-aspect" />)
            if (hoverSign === r.s && selectedSign !== r.s) fills.push(<polygon key="hv" points={pts} className="fill-hover" />)
            if (selectedSign === r.s) fills.push(<polygon key="sel" points={pts} className="fill-select" />)
            return <g key={r.s}>{fills}</g>
          })}

          {/* aspect lines beneath the chart lines and labels */}
          <g className="aspects" aria-hidden="true">
            {aspectLines.map((l, i) => {
              const seg = shortenSegment(l.a, l.b, 18)
              if (!seg) return null
              const cls = l.rasi ? 'asp-rasi' : l.grade === 1 ? 'asp-full' : l.grade === 0.75 ? 'asp-75' : l.grade === 0.5 ? 'asp-50' : 'asp-25'
              return <line key={i} x1={seg[0][0]} y1={seg[0][1]} x2={seg[1][0]} y2={seg[1][1]} className={`asp ${cls}`} markerEnd={`url(#${uid}-arrow)`} />
            })}
          </g>

          {/* chart lines */}
          <g className="chart-lines" aria-hidden="true">
            {frameLines.map(([x1, y1, x2, y2], i) => (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="ln" />
            ))}
            {showFrame && <rect x="10" y="10" width="380" height="380" className="frame" />}
            {lagnaLine && <line x1={lagnaLine[0]} y1={lagnaLine[1]} x2={lagnaLine[2]} y2={lagnaLine[3]} className="lagna-mark" />}
          </g>

          {/* sign numbers (North) / optional sign labels (South, East) */}
          <g className="sign-text" aria-hidden="true">
            {regions.map((r) =>
              r.signText ? (
                <text key={r.s} x={r.signText.at[0]} y={r.signText.at[1]} textAnchor={r.signText.anchor} dominantBaseline="central" className={style === 'north' ? 'sign-num' : 'sign-abbr'}>
                  {style === 'north' ? toNumerals(String(r.s), display.format.numerals) : signAbbr(r.s - 1, script)}
                </text>
              ) : null,
            )}
          </g>

          {/* centre title for South / East */}
          {centreTitle && (
            <g className="centre-title" aria-hidden="true">
              <text x="200" y={compact ? 196 : 186} textAnchor="middle" className="ct-main">
                {title}
              </text>
              {subtitle && !compact && (
                <text x="200" y="208" textAnchor="middle" className="ct-sub">
                  {subtitle}
                </text>
              )}
            </g>
          )}

          {/* cells: hit-targets and keyboard focus (roving tabindex) */}
          <g className="cells">
            {regions.map((r) => {
              const list = natalBySign.get(r.s) ?? []
              const name = style === 'north' ? `House ${r.h}, ${signEnglish(r.s - 1)}` : `${signEnglish(r.s - 1)}, house ${r.h}`
              const content = numbers ? `${numbers[r.s - 1] ?? 0} points` : list.length ? list.map((b) => b.accessibleName).join('; ') : 'empty'
              return (
                <g
                  key={r.s}
                  ref={(el) => {
                    if (el) cellRefs.current.set(r.s, el)
                    else cellRefs.current.delete(r.s)
                  }}
                  data-cell={r.s}
                  role="button"
                  tabIndex={focusSign === r.s ? 0 : -1}
                  aria-label={`${name}: ${content}`}
                  aria-pressed={selectedSign === r.s}
                  className="cell"
                  onFocus={() => setFocusSign(r.s)}
                  onClick={() => {
                    const sel = cellSelection(r.s)
                    const same = selectedSign === r.s && selection?.kind !== 'graha'
                    select(same ? null : sel)
                  }}
                  onMouseEnter={() => setHover(cellSelection(r.s))}
                >
                  <polygon points={polyPoints(r.outline)} className="cell-hit" />
                </g>
              )
            })}
          </g>

          {/* AV numbers */}
          {numbers && (
            <g className="av-numbers" aria-hidden="true">
              {regions.map((r) => (
                <text key={r.s} x={r.anchor[0]} y={r.anchor[1]} textAnchor="middle" dominantBaseline="central" className="av-num">
                  {toNumerals(String(numbers[r.s - 1] ?? 0), display.format.numerals)}
                </text>
              ))}
            </g>
          )}

          {/* labels */}
          <g className={`labels${script === 'hi' ? ' deva' : ''}`} lang={script === 'hi' ? 'hi' : undefined}>
            {[...layouts.values()].map((cell) => (
              <g key={cell.region.s}>
                {cell.natal.map((p) => renderLabel(p, 'natal'))}
                {cell.sep !== null && cell.transit.length > 0 && <TransitSeparator region={cell.region} y={cell.sep} />}
                {cell.transit.map((p) => renderLabel(p, 'transit'))}
              </g>
            ))}
          </g>

          {/* keyboard focus ring above everything (display §11.3: 3 px select + 1 px inner bg) */}
          {hasFocus && (
            <g className="focus-ring" aria-hidden="true">
              <polygon points={polyPoints((regions[focusSign - 1] as SignRegion).outline)} className="focus-outer" />
              <polygon points={polyPoints((regions[focusSign - 1] as SignRegion).outline)} className="focus-inner" />
            </g>
          )}
        </svg>
        {popover !== null && popB && (
          <div
            className="chart-popover"
            role="dialog"
            aria-label={`All bodies in ${style === 'north' ? `house ${popRegion?.region.h ?? ''}` : signEnglish(popover - 1)}`}
            style={{ left: `${(Math.min(popB.xmax, 300) / 400) * 100}%`, top: `${(popB.ymin / 400) * 100}%` }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setPopover(null)
                cellRefs.current.get(popover)?.focus()
              }
            }}
          >
            <ul>
              {popBodies.map((b) => (
                <li key={b.key}>
                  <button type="button" className="linklike" onClick={() => b.point && selectGraha(b.point)}>
                    {labelPlainText(b, script)}
                  </button>
                  <span className="muted small"> {b.accessibleName}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn small" autoFocus onClick={() => setPopover(null)}>
              Close
            </button>
          </div>
        )}
      </div>
      {!centreTitle && (
        <figcaption className="chart-caption">
          <strong>{title}</strong>
          {subtitle && <span className="muted"> · {subtitle}</span>}
        </figcaption>
      )}
      {centreTitle && compact && <figcaption className="visually-hidden">{title}</figcaption>}
      {!compact && <HiddenDataTable regions={regions} bySign={natalBySign} transitBySign={transitBySign} numbers={numbers ?? null} style={style} title={title} script={script} />}
      {props.footer}
    </figure>
  )
}

function TransitSeparator({ region, y }: { region: SignRegion; y: number }): React.JSX.Element | null {
  const pts = region.labelRegion
  const xs: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i] as Pt
    const b = pts[(i + 1) % pts.length] as Pt
    if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
  }
  if (xs.length < 2) return null
  return <line x1={Math.min(...xs) + 4} x2={Math.max(...xs) - 4} y1={y} y2={y} className="transit-sep" aria-hidden="true" />
}

/** display §12 HiddenDataTable: a visually hidden (not display:none) table of every cell, with a "Show as table" toggle. */
function HiddenDataTable(props: {
  regions: readonly SignRegion[]
  bySign: Map<number, ChartBody[]>
  transitBySign: Map<number, ChartBody[]>
  numbers: readonly number[] | null
  style: string
  title: string
  script: 'en' | 'hi'
}): React.JSX.Element {
  const [shown, setShown] = useState(false)
  const rows = [...props.regions].sort((a, b) => (props.style === 'north' ? a.h - b.h : a.s - b.s))
  return (
    <div className="chart-table-wrap">
      <button type="button" className="linklike small" aria-expanded={shown} onClick={() => setShown(!shown)}>
        {shown ? 'Hide table' : 'Show as table'}
      </button>
      {/* The hiding wrapper is a div: a table ignores `width: 1px` and would widen the figure's scrollable overflow. */}
      <div className={shown ? 'chart-table' : 'visually-hidden'}>
        <table className="data-table compact">
          <caption className={shown ? 'muted small' : undefined}>{props.title}</caption>
          <thead>
            <tr>
              <th scope="col">House</th>
              <th scope="col">Sign</th>
              <th scope="col">{props.numbers ? 'Points' : 'Bodies'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.s}>
                <th scope="row">{r.h}</th>
                <td>{signEnglish(r.s - 1)}</td>
                <td>
                  {props.numbers
                    ? (props.numbers[r.s - 1] ?? 0)
                    : [...(props.bySign.get(r.s) ?? []), ...(props.transitBySign.get(r.s) ?? [])].map((b) => b.accessibleName).join('; ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
