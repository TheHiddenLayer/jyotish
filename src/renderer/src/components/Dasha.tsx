/**
 * Daśā views: tree grid drill-down (display §8.2), horizontal timeline with "now" marker (display §9.6) and the
 * running-period summary. Dates are the engine's; the display only formats them and finds start ≤ now < end.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type WheelEvent } from 'react'
import { formatDurationYmd, timelineX } from '@shared/format'
import type { ChartResult, DashaKey, DashaPeriod, DashaSystem, DashaTree } from '@shared/types'
import { unwrap, errorText } from '../api'
import { currentPath, dashaRuler, isCurrentPeriod, periodId, treeSpan } from '../model/dasha'
import { LEVEL_NAMES, YOGINI_PLANET, pointAbbr, signAbbr, signName, yoginiLabel } from '../model/names'
import { UTC_ZONE, chartZone, fmtDate, fmtDateTime, systemZone, type ZoneSpec } from '../model/time'
import { useApp, useNow } from '../state'
import { Chevron, Chip, Graha, Nm } from './ui'

export function dashaZone(chart: ChartResult): ZoneSpec {
  const z = chart.settings.dasha.dasha.displayTimeZone
  if (z === 'utc') return UTC_ZONE
  if (z === 'system') return systemZone()
  return chartZone(chart.input, chart.time)
}

export function RulerLabel({ system, k, full = true }: { system: DashaSystem; k: DashaKey; full?: boolean }): React.JSX.Element {
  const { mode, display } = useApp()
  const r = dashaRuler(system, k)
  if (r.kind === 'planet') return <Graha code={r.id} full={full} />
  if (r.kind === 'sign') return <Nm>{signName(r.sign0, mode)}</Nm>
  return (
    <span>
      {yoginiLabel(r.name)} <span className="muted">({pointAbbr(YOGINI_PLANET[r.name], display)})</span>
    </span>
  )
}

/**
 * Short ruler label. Signs use the display §2.2 abbreviations (Ar Ta … Cn … Cp …), which are unique; plain prefixes are
 * not ("Ca" would be both Cancer and Capricorn). `tiny`: at most 2 characters and still unique, for narrow timeline
 * bars (a yoginī is then shown by its planet, because Bhrāmarī and Bhadrikā share their first letters).
 */
function rulerShort(system: DashaSystem, k: DashaKey, display: ReturnType<typeof useApp>['display'], tiny = false): string {
  const r = dashaRuler(system, k)
  if (r.kind === 'planet') return pointAbbr(r.id, display)
  if (r.kind === 'sign') return signAbbr(r.sign0, 'en')
  return tiny ? pointAbbr(YOGINI_PLANET[r.name], display) : r.name.slice(0, 4)
}

/**
 * Lazy children (dashas §2.4 `expandDasha`), cached per chart and shared by every daśā view through a tiny external
 * store, so a period expanded in the tree also appears on the timeline.
 */
const childCache = new WeakMap<ChartResult, Map<string, DashaPeriod[]>>()
const pendingLoads = new WeakMap<ChartResult, Set<string>>()
let cacheVersion = 0
const cacheListeners = new Set<() => void>()
function subscribeCache(fn: () => void): () => void {
  cacheListeners.add(fn)
  return () => {
    cacheListeners.delete(fn)
  }
}
function getCacheVersion(): number {
  return cacheVersion
}
function cacheFor(chart: ChartResult): Map<string, DashaPeriod[]> {
  let m = childCache.get(chart)
  if (!m) {
    m = new Map()
    childCache.set(chart, m)
  }
  return m
}

export function useDashaChildren(chart: ChartResult): {
  childrenOf: (p: DashaPeriod) => DashaPeriod[] | undefined
  load: (p: DashaPeriod, depth?: number) => Promise<DashaPeriod[] | undefined>
  version: number
} {
  const { api, notify } = useApp()
  const version = useSyncExternalStore(subscribeCache, getCacheVersion, getCacheVersion)
  const childrenOf = useCallback(
    (p: DashaPeriod): DashaPeriod[] | undefined => {
      void version
      return p.children ?? cacheFor(chart).get(periodId(p))
    },
    [chart, version],
  )
  const load = useCallback(
    async (p: DashaPeriod, depth = 1): Promise<DashaPeriod[] | undefined> => {
      const id = periodId(p)
      const cache = cacheFor(chart)
      const have = p.children ?? cache.get(id)
      if (have) return have
      let pend = pendingLoads.get(chart)
      if (!pend) {
        pend = new Set()
        pendingLoads.set(chart, pend)
      }
      if (pend.has(id)) return undefined
      pend.add(id)
      try {
        const { lat, lon, elevation } = chart.input.place
        const geo = { lat, lon, elevation } // the chart's observer (topocentric dasha boundaries, astro-core §2.1)
        const kids = unwrap(await api.expandDasha({ parent: p, depth, jdBirthUt: chart.time.jdUt, settings: chart.settings, geo }))
        const put = (parent: DashaPeriod, list: DashaPeriod[]): void => {
          cache.set(periodId(parent), list)
          for (const k of list) if (k.children) put(k, k.children)
        }
        put(p, kids)
        cacheVersion += 1
        for (const fn of cacheListeners) fn()
        return kids
      } catch (e) {
        notify(`Could not expand daśā: ${errorText(e)}`, 'error')
        return undefined
      } finally {
        pend.delete(id)
      }
    },
    [api, chart, notify],
  )
  return { childrenOf, load, version }
}

interface FlatRow {
  p: DashaPeriod
  id: string
  level: number
  parentId: string | null
  expandable: boolean
  expanded: boolean
}

export function DashaTreeGrid({ chart, tree }: { chart: ChartResult; tree: DashaTree }): React.JSX.Element {
  const { display } = useApp()
  const now = useNow()
  const zone = dashaZone(chart)
  const { childrenOf, load } = useDashaChildren(chart)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(currentPath(tree.periods, now).map(periodId)))
  const [focusId, setFocusId] = useState<string | null>(null)
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>())

  // Load and open the running path down to the configured depth (display §8.2: current path expanded).
  useEffect(() => {
    let alive = true
    const walk = async (): Promise<void> => {
      let level: DashaPeriod[] | undefined = tree.periods
      const opened: string[] = []
      while (level && alive) {
        const cur: DashaPeriod | undefined = level.find((p) => isCurrentPeriod(p, now))
        if (!cur || cur.level >= tree.maxLevels) break
        opened.push(periodId(cur))
        level = cur.children ?? (await load(cur))
      }
      if (alive && opened.length) setExpanded((s) => new Set([...s, ...opened]))
    }
    void walk()
    return () => {
      alive = false
    }
  }, [tree, now, load])

  const rows = useMemo(() => {
    const out: FlatRow[] = []
    const add = (list: readonly DashaPeriod[], parentId: string | null): void => {
      for (const p of list) {
        if (p.zeroLength) continue
        const id = periodId(p)
        const isOpen = expanded.has(id)
        out.push({ p, id, level: p.level, parentId, expandable: p.level < tree.maxLevels, expanded: isOpen })
        const kids = childrenOf(p)
        if (isOpen && kids) add(kids, id)
      }
    }
    add(tree.periods, null)
    return out
  }, [tree, expanded, childrenOf])

  const toggle = (r: FlatRow, open?: boolean): void => {
    const willOpen = open ?? !r.expanded
    if (willOpen && !childrenOf(r.p)) void load(r.p)
    setExpanded((s) => {
      const n = new Set(s)
      if (willOpen) n.add(r.id)
      else n.delete(r.id)
      return n
    })
  }

  const focusRow = (id: string | undefined): void => {
    if (!id) return
    setFocusId(id)
    rowRefs.current.get(id)?.focus()
  }

  const onKey = (e: KeyboardEvent<HTMLTableRowElement>, r: FlatRow, i: number): void => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        focusRow(rows[i + 1]?.id)
        break
      case 'ArrowUp':
        e.preventDefault()
        focusRow(rows[i - 1]?.id)
        break
      case 'ArrowRight':
        e.preventDefault()
        if (r.expandable && !r.expanded) toggle(r, true)
        else if (r.expanded) focusRow(rows[i + 1]?.id)
        break
      case 'ArrowLeft':
        e.preventDefault()
        if (r.expanded) toggle(r, false)
        else focusRow(r.parentId ?? undefined)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        if (r.expandable) toggle(r)
        break
      case 'Home':
        e.preventDefault()
        focusRow(rows[0]?.id)
        break
      case 'End':
        e.preventDefault()
        focusRow(rows[rows.length - 1]?.id)
        break
    }
  }

  const firstMd = tree.periods.find((p) => !p.zeroLength)
  const activeFocus = focusId ?? rows.find((r) => isCurrentPeriod(r.p, now))?.id ?? rows[0]?.id

  return (
    <div className="table-wrap">
      <table role="treegrid" aria-label={`${tree.system} daśā periods`} className="data-table dasha-tree">
        <thead>
          <tr>
            <th scope="col">Lord</th>
            <th scope="col" className="num">Start</th>
            <th scope="col" className="num">End</th>
            <th scope="col" className="num">Duration</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const cur = isCurrentPeriod(r.p, now)
            const lvl = LEVEL_NAMES[r.level - 1]
            return (
              <tr
                key={r.id}
                ref={(el) => {
                  if (el) rowRefs.current.set(r.id, el)
                  else rowRefs.current.delete(r.id)
                }}
                role="row"
                aria-level={r.level}
                aria-expanded={r.expandable ? r.expanded : undefined}
                aria-current={cur ? 'true' : undefined}
                tabIndex={activeFocus === r.id ? 0 : -1}
                className={`lvl-${r.level}${cur ? ' current' : ''}${r.p.beforeBirth ? ' before-birth' : ''}`}
                onKeyDown={(e) => onKey(e, r, i)}
                onFocus={() => setFocusId(r.id)}
              >
                <td role="gridcell" style={{ paddingLeft: `${8 + (r.level - 1) * 18}px` }}>
                  {r.expandable ? (
                    <button type="button" tabIndex={-1} className="twisty" aria-label={r.expanded ? 'Collapse' : 'Expand'} onClick={() => toggle(r)}>
                      <Chevron dir={r.expanded ? 'down' : 'right'} />
                    </button>
                  ) : (
                    <span className="twisty-sp" />
                  )}
                  <span className="lvl-tag" title={lvl?.long}>
                    {lvl?.short}
                  </span>{' '}
                  <span className="ruler-path">
                    {r.p.path.slice(0, -1).map((k, j) => (
                      <span key={j} className="muted">
                        {rulerShort(r.p.system, k, display)}/
                      </span>
                    ))}
                  </span>
                  <RulerLabel system={r.p.system} k={r.p.key} />
                  {cur && (
                    <>
                      {' '}
                      <Chip tone="accent">now</Chip>
                    </>
                  )}
                  {r.p.cycle && r.p.cycle > 1 && r.level === 1 && <span className="muted small"> (cycle {r.p.cycle})</span>}
                  {firstMd && r.p === firstMd && (
                    <span className="muted small"> balance {formatDurationYmd(tree.balanceYears * tree.yearDays, tree.yearDays, display.format.numerals)}</span>
                  )}
                </td>
                <td role="gridcell" className="num" title={fmtDateTime(r.p.startJdUt, zone, display, true)}>
                  {fmtDateTime(r.p.startJdUt, zone, display)}
                </td>
                <td role="gridcell" className="num" title={fmtDateTime(r.p.endJdUt, zone, display, true)}>
                  {fmtDateTime(r.p.endJdUt, zone, display)}
                </td>
                <td role="gridcell" className="num">
                  {formatDurationYmd(r.p.endJdUt - r.p.startJdUt, tree.yearDays, display.format.numerals)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="muted small">
        Times in {zone.label}. End = the exact instant the next period starts (display §8.2). Year = {tree.yearDays.toFixed(6)} days ({tree.yearLength}).
        Durations are a y-m-d display convention (display §9.6).
      </p>
    </div>
  )
}

/** Running periods (MD → deepest level) with dates. */
export function CurrentDasha({ chart, system = 'vimshottari' }: { chart: ChartResult; system?: DashaSystem }): React.JSX.Element {
  const { display } = useApp()
  const now = useNow()
  const tree = chart.dashas[system]
  const zone = dashaZone(chart)
  const { childrenOf, load } = useDashaChildren(chart)
  const path: DashaPeriod[] = []
  let level: readonly DashaPeriod[] | undefined = tree.periods
  while (level) {
    const cur: DashaPeriod | undefined = level.find((p) => isCurrentPeriod(p, now))
    if (!cur) break
    path.push(cur)
    level = childrenOf(cur)
  }
  const deepest = path[path.length - 1]
  const needLoad = deepest && deepest.level < tree.maxLevels && !childrenOf(deepest)
  useEffect(() => {
    if (needLoad && deepest) void load(deepest, tree.maxLevels - deepest.level)
  }, [needLoad, deepest, load, tree.maxLevels])
  if (!path.length) return <p className="muted">No running period at this instant.</p>
  return (
    <ol className="current-dasha">
      {path.map((p) => (
        <li key={periodId(p)}>
          <span className="lvl-tag" title={LEVEL_NAMES[p.level - 1]?.long}>
            {LEVEL_NAMES[p.level - 1]?.short}
          </span>{' '}
          <RulerLabel system={system} k={p.key} />
          <span className="muted small num">
            {' '}
            {fmtDate(p.startJdUt, zone, display)} – {fmtDate(p.endJdUt, zone, display)}
          </span>
        </li>
      ))}
    </ol>
  )
}

type Zoom = 'all' | 'md' | 'ad'

/** display §9.6 horizontal timeline. */
export function DashaTimeline({ chart, tree, compact }: { chart: ChartResult; tree: DashaTree; compact?: boolean }): React.JSX.Element {
  const { display } = useApp()
  const now = useNow()
  const zone = dashaZone(chart)
  const { childrenOf, load } = useDashaChildren(chart)
  const span = treeSpan(tree.periods) ?? { jd0: chart.time.jdUt, jd1: chart.time.jdUt + 365.25 * 120 }
  const [win, setWin] = useState<{ jd0: number; jd1: number; zoom: Zoom }>({ jd0: span.jd0, jd1: span.jd1, zoom: 'all' })
  // The SVG is drawn in CSS pixels (viewBox = measured size), so text and bars are never stretched non-uniformly.
  const wrapRef = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(1000)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = (): void => setW(Math.max(200, Math.round(el.clientWidth)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /** Left gutter for the level names (MD / AD / PD), so they never overlap the bars. */
  const G = 34
  const tracks = Math.min(compact ? 2 : 3, tree.maxLevels)
  const trackH = 26
  const top = 22
  const H = top + tracks * (trackH + 6) + 8
  const path = currentPath(tree.periods, now)

  const md = path[0]
  const ad = path[1]
  useEffect(() => {
    if (ad && !childrenOf(ad) && !compact) void load(ad)
  }, [ad, childrenOf, load, compact])

  const setZoom = (z: Zoom): void => {
    if (z === 'md' && md) setWin({ jd0: md.startJdUt, jd1: md.endJdUt, zoom: z })
    else if (z === 'ad' && ad) setWin({ jd0: ad.startJdUt, jd1: ad.endJdUt, zoom: z })
    else setWin({ jd0: span.jd0, jd1: span.jd1, zoom: 'all' })
  }
  const pan = (frac: number): void => {
    const d = (win.jd1 - win.jd0) * frac
    setWin((w) => ({ ...w, jd0: w.jd0 + d, jd1: w.jd1 + d }))
  }
  const zoomBy = (factor: number, centre = (win.jd0 + win.jd1) / 2): void => {
    const half = ((win.jd1 - win.jd0) * factor) / 2
    const minHalf = 15
    const h = Math.max(minHalf, Math.min(half, (span.jd1 - span.jd0) / 2 + 3650))
    setWin({ jd0: centre - h, jd1: centre + h, zoom: win.zoom })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === '+' || e.key === '=') zoomBy(0.5)
    else if (e.key === '-' || e.key === '_') zoomBy(2)
    else if (e.key === 'ArrowLeft') pan(-0.1)
    else if (e.key === 'ArrowRight') pan(0.1)
    else if (e.key === 'Home') zoomBy(1, now)
    else return
    e.preventDefault()
  }
  const onWheel = (e: WheelEvent<SVGSVGElement>): void => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < Math.abs(e.deltaX)) {
      pan(e.deltaX > 0 ? 0.05 : -0.05)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left - G) / (rect.width - G)))
    zoomBy(e.deltaY > 0 ? 1.25 : 0.8, win.jd0 + frac * (win.jd1 - win.jd0))
  }

  const x = (jd: number): number => timelineX(jd, G, W - G, win.jd0, win.jd1)
  const levelRows: DashaPeriod[][] = [tree.periods.filter((p) => !p.zeroLength)]
  // Zero-length periods (chara 0-year MD and its zero-length ADs, dashas §5.4) are hidden on every track.
  const visible = (p: DashaPeriod): boolean => !p.zeroLength && p.endJdUt > win.jd0 && p.startJdUt < win.jd1
  if (tracks >= 2) levelRows.push(tree.periods.filter(visible).flatMap((p) => childrenOf(p) ?? []))
  if (tracks >= 3) levelRows.push((levelRows[1] ?? []).filter(visible).flatMap((p) => childrenOf(p) ?? []))
  const nowX = x(now)
  const nowIn = nowX >= G && nowX <= W

  return (
    <div className="timeline" tabIndex={0} role="group" aria-label={`${tree.system} daśā timeline. Plus and minus zoom, arrows pan, Home centres on now.`} onKeyDown={onKey}>
      <div className="timeline-tools">
        <span className="muted small">Zoom</span>
        <button type="button" className={`btn small${win.zoom === 'all' ? ' on' : ''}`} onClick={() => setZoom('all')}>
          Whole life
        </button>
        <button type="button" className={`btn small${win.zoom === 'md' ? ' on' : ''}`} onClick={() => setZoom('md')} disabled={!md}>
          Current MD
        </button>
        <button type="button" className={`btn small${win.zoom === 'ad' ? ' on' : ''}`} onClick={() => setZoom('ad')} disabled={!ad}>
          Current AD
        </button>
        <button type="button" className="btn small" onClick={() => zoomBy(1, now)} title="Home">
          Now
        </button>
        <span className="muted small num">
          {fmtDate(win.jd0, zone, display)} – {fmtDate(win.jd1, zone, display)}
        </span>
      </div>
      <div ref={wrapRef} className="timeline-svg-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="timeline-svg" onWheel={onWheel} aria-hidden="true">
          {levelRows.map((list, li) => (
            <g key={li} transform={`translate(0 ${top + li * (trackH + 6)})`}>
              <text x={2} y={trackH / 2} dominantBaseline="central" className="tl-level">
                {LEVEL_NAMES[li]?.short}
              </text>
              {list.filter(visible).map((p) => {
                const x0 = Math.max(G, x(p.startJdUt))
                const x1 = Math.min(W, x(p.endJdUt))
                const w = x1 - x0
                const cur = isCurrentPeriod(p, now)
                const label = rulerShort(p.system, p.key, display, w < 60)
                return (
                  <g key={periodId(p)} className={`tl-bar${cur ? ' current' : ''}${p.beforeBirth ? ' before-birth' : ''}`}>
                    <title>{`${p.path.map((k) => rulerShort(p.system, k, display)).join('/')}: ${fmtDateTime(p.startJdUt, zone, display)} – ${fmtDateTime(p.endJdUt, zone, display)} (${formatDurationYmd(p.endJdUt - p.startJdUt, tree.yearDays)})`}</title>
                    <rect x={x0} y={0} width={Math.max(0.5, w)} height={trackH} className={`tl-rect key-${String(p.key)}`} />
                    {w > 18 && (
                      <text x={x0 + w / 2} y={trackH / 2} textAnchor="middle" dominantBaseline="central" className="tl-text">
                        {label}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          ))}
          {nowIn ? (
            <g className="tl-now">
              <line x1={nowX} x2={nowX} y1={12} y2={H - 4} />
              <rect x={Math.min(W - 128, nowX + 3)} y={0} width={124} height={16} rx={3} className="tl-now-chip" />
              <text x={Math.min(W - 128, nowX + 3) + 62} y={8.5} textAnchor="middle" dominantBaseline="central" className="tl-now-text">
                now {fmtDate(now, zone, display)}
              </text>
            </g>
          ) : (
            <g className="tl-now" transform={`translate(${nowX < G ? G + 6 : W - 60} 2)`}>
              <path d={nowX < G ? 'M8 2 L2 8 L8 14' : 'M44 2 L50 8 L44 14'} className="tl-chev" />
              <text x={nowX < G ? 14 : 2} y={8} dominantBaseline="central" className="tl-now-edge">
                now
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}
