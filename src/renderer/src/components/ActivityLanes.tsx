/**
 * Home · Daśā activity and Coming up (DESIGN §5 Home; port of prototype screens.js `renderActLanes` and the `act-list`
 * of `homeScreen`). One lane per chart Home gives (charts with a running Viṃśottarī, as many as the column's height
 * allows) from 90 days back to 180 days ahead, with the time bar's clustered markers (◆ MD, ◆ AD, ◇ PD; a stacked glyph
 * for several; faded once passed), and a lane with no change in the window says its running period's end ("Sa MD
 * until 2033-04-22": the row's word, and the next period begins on that date); and the next changes (three, or two when the column is short) across the charts in view within
 * 180 days, each marked with its level's diamond.
 *
 * The plot and its key are two drawings, the key right under the month axis. Their natural height (lanes `LH` apart)
 * is the panel's minimum, which the column's budget counts on; the drawings themselves lie over the panel (absolutely
 * placed), so a panel stretched taller (beside a taller Coming up) never feeds back into its own height: it draws its
 * lanes further apart (`actPitch`, 1.5 × at most) and centres what is left, so no band collects under the key.
 *
 * The geometry is model/library `layoutActivity` (DOM-free, unit-tested); this file measures the panel and draws it.
 * Month ticks are month starts in the system zone (the zone "today" is read in), labelled `Oct`, the year at January,
 * and where January's label is dropped (beside `today`, or past the panel's end) the first month of that year with room
 * writes it (`Feb 2027`: model/library `tickLabels`); a marker's tooltip and the Coming up dates are in each chart's
 * daśā zone, as its own Daśā view shows them. Lookups only (D24).
 *
 * A lane whose computed timeline ends inside the window (the engine computes the periods until age
 * `dasha.maxAgeYears`) draws a cap at that instant and a dashed run after it, titled with the date: not computed
 * further, which is not the end of a daśā; the key names them (`not computed`) whenever a lane draws them. With no lane
 * to draw the panel keeps its two-lane height and says why (no running Viṃśottarī among the charts in view), and an empty
 * Coming up says so in a box of its own, one entry high, as the lanes' panel does (Home shows neither while no chart is
 * in view: the list says why, once).
 *
 * Every marker has one label, anchored to it (model/library `layoutActivity`): right of it on the markers' line, else
 * under it on its lane's callout line, hung from a leader; the key and the level (`Ju PD`, as the time bar writes a
 * change) when every label of the panel fits so, else the PDs' key alone (`Ju`: the hollow ◇, which the key under the
 * lanes names, says PD) with every MD and AD label still whole (`data-form`). An MD's or an AD's label never loses its
 * level: a PD in its way gives up its label first (to its tooltip, `data-bare`), and one the now line alone leaves no
 * room crosses it at its own marker (`data-cross`), the now line breaking around it. Every label carries its marker's
 * x (`data-of`, the marker's `data-at`) and its leader the same, so the page can tie each one to its diamond.
 * The month gridlines and the now line are drawn in pieces that stop at every label's knock-out (its box 2 px wider
 * each side, ascender to descender) and a "through" line's, so none runs through a label or the space between its key
 * and its level; no stroke or halo is painted on the text (a stroke is painted glyph by glyph, and in Devanagari cut
 * one glyph's ink with the next one's: `मं`).
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toNumerals } from '@shared/format'
import { axisTicks } from '../model/dasha'
import type { ChartResult, DashaKey } from '@shared/types'
import { ACT, ACT_END_GW, ACT_TODAY, actHeight, actPitch, changeCountdown, changeKey, layoutActivity, monthTick, type ActKeyItem, type ActLabel } from '../model/library'
import { measureText, useFontsReady } from '../measure'
import { langOf } from '../model/names'
import { systemZone } from '../model/time'
import { diamond, LVL_RANK, MK_SIZE, r1, STACK_DX, type DashaChange, type Lvl } from '../shell/timeline'
import { useApp } from '../state'
import { dashaDate, dashaZone, rulerKey } from './Dasha'
import { Icon } from './Icon'
import { KeyRun } from './PrepBrief'
import { Txt } from './ui'

export interface LaneChart {
  id: string
  name: string
  chart: ChartResult
  /** `changesBetween(mds, now − 90 d, now + 180 d)`. */
  changes: readonly DashaChange[]
  /** The end of the computed timeline (the last MD's end). */
  end: number | null
  /** The deepest running period (lookups of the engine's tree), said when the lane has no change in the window. */
  through: { key: DashaKey; lvl: Lvl; end: number } | null
}

function KeyGlyph({ it }: { it: ActKeyItem }): React.JSX.Element | null {
  switch (it.kind) {
    case 'MD':
      return <path className="mk-md" d={diamond(it.x + MK_SIZE.MD, 0, MK_SIZE.MD)} />
    case 'AD':
      return <path className="mk-ad" d={diamond(it.x + MK_SIZE.AD, 0, MK_SIZE.AD)} />
    case 'PD':
      return <path className="mk-pd" d={diamond(it.x + MK_SIZE.PD, 0, MK_SIZE.PD)} />
    case 'stack':
      return (
        <>
          <path className="mk-stack" d={diamond(it.x + MK_SIZE.AD + STACK_DX, 0, MK_SIZE.AD)} />
          <path className="mk-ad" d={diamond(it.x + MK_SIZE.AD, 0, MK_SIZE.AD)} />
        </>
      )
    case 'end': {
      // The lanes' cap (12 px there, 9 here: the key's line) and the start of the dashed run after it.
      const x = Math.floor(it.x) + 0.5
      return (
        <>
          <line className="end-run" x1={x + 3} x2={it.x + ACT_END_GW} y1={0.5} y2={0.5} />
          <line className="end-cap" x1={x} x2={x} y1={-4.5} y2={4.5} />
        </>
      )
    }
    default:
      return null
  }
}

/**
 * A label's text: the key (bold), then the level when the panel writes it (`Ju PD`; an MD's and an AD's always). No
 * stroke and no halo: the month gridlines and the now line are drawn in pieces that stop at its knock-out
 * (model/library `labelKnockout`), the space between its words included.
 */
function LabelText({ l, keyLang }: { l: ActLabel; keyLang: string | undefined }): React.JSX.Element {
  return (
    <text className="ev-t" x={l.x} y={l.y} data-of={l.of} data-side={l.side} data-cross={l.cross ? '' : undefined}>
      <tspan className="b" lang={keyLang}>
        {l.key}
      </tspan>
      {l.full && (
        <>
          {' '}
          <tspan className="w">{l.lvl}</tspan>
        </>
      )}
    </text>
  )
}

/** A vertical line drawn in its pieces (model/library `linePieces`): one `<line>` per piece, all of one class and x. */
function Pieces({ x, ys, cls }: { x: number; ys: readonly (readonly [number, number])[]; cls: string }): React.JSX.Element {
  return (
    <>
      {ys.map(([y1, y2]) => (
        <line key={`${cls}${x}|${y1}`} className={cls} x1={x} x2={x} y1={y1} y2={y2} />
      ))}
    </>
  )
}

/** The panel's two-lane height, which an empty panel keeps (the column's budget counts on it). */
const EMPTY_H = actHeight(2)

/** The key's line in its own drawing: 8 px down (the plot's month labels end 18 px under the last lane). */
const KEY_Y = 8

/** The panel's padding (library.css `.act-lanes`): the drawings lie inside it. */
const PAD = { top: 8, right: 12, bottom: 6, left: 12 } as const

/**
 * The lanes of the charts given (Home chooses them and counts the rest in the panel's head). With none: while the
 * charts compute, the panel holds its place; then one line says there is nothing to draw (no running Viṃśottarī among
 * the charts in view). `soon`: the changes Coming up lists (`<chart id>|<instant>`), whose PD labels go first.
 */
export function ActivityLanes({ lanes, now, pending, soon }: { lanes: readonly LaneChart[]; now: number; pending: boolean; soon?: ReadonlySet<string> }): React.JSX.Element {
  const { display } = useApp()
  const fontsGen = useFontsReady()
  const box = useRef<HTMLDivElement>(null)
  // The drawing area's width and height (the panel's inner box): the width sets the layout, the height only the
  // lanes' pitch (the drawings lie over the panel, so neither can feed back into the box).
  const [area, setArea] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = Math.floor(el.clientWidth - PAD.left - PAD.right)
      const h = el.clientHeight - PAD.top - PAD.bottom
      setArea((o) => (w <= 0 ? null : o && o.w === w && Math.abs(o.h - h) < 0.5 ? o : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const W = area?.w ?? null
  const keyText = useMemo(() => (k: DashaKey) => rulerKey('vimshottari', k, display), [display])
  // A lord's key in Devanagari takes its script's face (base.css `svg [lang='sa-Deva']`, the size kept), as the time bar's.
  const keyLang = display.labels.script === 'hi' ? langOf('hi') : undefined
  /** The layout at a pitch (the natural one at `LH`). */
  const layAt = useMemo(() => {
    void fontsGen
    if (W === null) return null
    const zone = systemZone()
    const ticks = axisTicks(now - ACT.back, now + ACT.ahead, 1, zone).map((t) => {
      const [y, m] = t.label.split('-').map(Number)
      return monthTick(t.jd, y ?? 0, m ?? 1, display.format.numerals)
    })
    // The key lists the levels the trees have (`vimshottari.levels` 1 or 2 draws no PD, 1 no AD).
    const levels = lanes.reduce((m, l) => Math.max(m, l.chart.dashas.vimshottari.maxLevels), 1)
    const input = lanes.map((l) => ({
      id: l.id,
      name: l.name,
      changes: l.changes,
      end: l.end,
      through: l.through
        ? {
            key: keyText(l.through.key),
            rest: `${l.through.lvl} until ${dashaDate(l.through.end, dashaZone(l.chart), display)}`,
          }
        : null,
      soon: soon ? l.changes.filter((e) => soon.has(`${l.id}|${e.jd}`)).map((e) => e.jd) : [],
    }))
    return (pitch: number) =>
      layoutActivity({
        W,
        now,
        lanes: input,
        ticks,
        keyText,
        measure: measureText,
        levels,
        pitch,
      })
  }, [W, now, lanes, keyText, fontsGen, display, soon])
  const natural = useMemo(() => layAt?.(ACT.LH) ?? null, [layAt])
  // The spare height (a panel stretched beside a taller Coming up) goes into the lanes' pitch, then above and below.
  const fit = natural && area ? actPitch(lanes.length, natural.H, area.h) : { pitch: ACT.LH, top: 0 }
  const L = useMemo(() => (layAt && natural ? (fit.pitch === ACT.LH ? natural : layAt(fit.pitch)) : null), [layAt, natural, fit.pitch])
  const byId = new Map(lanes.map((l) => [l.id, l]))
  const tip = (l: LaneChart, e: DashaChange): string => `${e.lvl} ${e.path.map(keyText).join(' › ')} · ${dashaDate(e.jd, dashaZone(l.chart), display)}`
  const endTip = (l: LaneChart): string =>
    l.end === null
      ? ''
      : `Viṃśottarī computed to ${dashaDate(l.end, dashaZone(l.chart), display)}: no period is computed after it (Generate up to age ${toNumerals(String(l.chart.settings.dasha.dasha.maxAgeYears), display.format.numerals)}, in Settings › Daśā systems)`
  if (!lanes.length)
    return (
      <div ref={box} className="act-lanes empty" data-lanes={0} data-key-overrun={0} data-touching="" style={{ minHeight: EMPTY_H }}>
        {!pending && (
          <p className="act-none">
            <Icon name="timeline" size={14} />
            <span>
              <Txt>No running Viṃśottarī periods to draw</Txt>
            </span>
          </p>
        )}
      </div>
    )
  return (
    <div
      ref={box}
      className="act-lanes"
      data-lanes={lanes.length}
      data-gutter={L?.G}
      data-pitch={L?.pitch}
      data-key-overrun={L?.keyOverrun ?? 0}
      data-touching={L?.touching.join('; ') ?? ''}
      data-form={L?.form}
      data-bare={L?.bare.join('; ') ?? ''}
      data-soon-bare={L?.soonBare.join('; ') ?? ''}
      style={natural ? { minHeight: natural.H + PAD.top + PAD.bottom } : undefined}
    >
      {L && (
        <div className="act-draw" style={{ top: PAD.top + fit.top }}>
          <svg
            className="act-plot"
            width={L.W}
            height={L.plot}
            viewBox={`0 0 ${L.W} ${L.plot}`}
            role="img"
            aria-label={`Daśā changes of ${lanes.length === 1 ? 'one chart' : `${lanes.length} charts`} from 90 days ago to 180 days ahead`}
          >
            {L.ticks.map((t) => (
              <Pieces key={`t${t.x}`} x={t.x} ys={t.ys} cls="tick" />
            ))}
            {L.rows.map((row) => {
              const lane = byId.get(row.id)
              return (
                <g key={row.id} className="lane">
                  <line className="row-l" x1={0} x2={L.W} y1={row.y + L.pitch + 0.5} y2={row.y + L.pitch + 0.5} />
                  <text className="lane-n" x={0} y={row.cy + 4}>
                    {row.name !== row.full && <title>{row.full}</title>}
                    {row.name}
                  </text>
                  {row.endX !== null && lane && (
                    <g className="lane-end">
                      <title>{endTip(lane)}</title>
                      <line className="end-run" x1={row.endX + 3} x2={L.W} y1={row.cy + 0.5} y2={row.cy + 0.5} />
                      <line className="end-cap" x1={row.endX} x2={row.endX} y1={row.cy - ACT.capH / 2} y2={row.cy + ACT.capH / 2} />
                    </g>
                  )}
                  {row.marks.map((m) => (
                    <g key={`m${m.cl.x}`} className={`mkg${m.past ? ' mk-past' : ''}`} data-at={r1(m.cl.x)} data-bare={m.bare ? '' : undefined}>
                      <title>{lane ? m.cl.items.map((e) => tip(lane, e)).join('\n') : ''}</title>
                      {m.stack && <path className="mk-stack" d={m.stack} />}
                      <path className={`mk-${m.cl.top.lvl.toLowerCase()}`} d={m.d} />
                    </g>
                  ))}
                  {row.thru && (
                    <g className="lane-thru">
                      <text x={row.thru.x} y={row.cy + 4}>
                        <tspan className="b">{row.thru.key}</tspan> {row.thru.rest}
                      </text>
                    </g>
                  )}
                  {row.labels.map((l) =>
                    l.lead ? <line key={`d${l.of}`} className="leader" x1={l.lead.x1} y1={l.lead.y1} x2={l.lead.x2} y2={l.lead.y2} data-of={l.of} /> : null,
                  )}
                  {row.labels.map((l) => (
                    <LabelText key={`l${l.of}`} l={l} keyLang={keyLang} />
                  ))}
                </g>
              )
            })}
            {L.ticks.map((t) =>
              t.label ? (
                <text key={`tl${t.x}`} className="tick-t" x={r1(t.x + 3)} y={L.yb + 12}>
                  {t.label}
                </text>
              ) : null,
            )}
            <Pieces x={L.nowX} ys={L.now} cls="now" />
            <text className="now-t" x={L.nowX} y={L.yb + 12} textAnchor="middle">
              {ACT_TODAY}
            </text>
          </svg>
          <svg className="act-keys" width={L.W} height={L.keyH} viewBox={`0 0 ${L.W} ${L.keyH}`} aria-hidden="true" focusable="false">
            <g className="act-key" transform={`translate(0 ${KEY_Y})`}>
              {L.key.map((it) => (
                <g key={it.text} transform={it.y ? `translate(0 ${it.y})` : undefined}>
                  <KeyGlyph it={it} />
                  <text className="legend-t" x={it.tx} y={3.5}>
                    {it.text}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        </div>
      )}
    </div>
  )
}

export interface UpItem {
  id: string
  name: string
  chart: ChartResult
  e: DashaChange
}

/** How many changes Coming up lists (Home trims it to two before it takes a library row away). */
export const UP_ROWS = 3

/** A change's level as the lanes draw it (◆ MD, a smaller ◆ AD, ◇ PD), in the 14 px icon box. */
function LevelMark({ lvl }: { lvl: Lvl }): React.JSX.Element {
  return (
    <svg className="ico lvl-mk" width={14} height={14} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <path className={`mk-${lvl.toLowerCase()}`} d={diamond(7, 7, MK_SIZE[lvl])} />
    </svg>
  )
}

/**
 * The next changes across the charts in view: the level's diamond, name, level and path (the changing lord in bold),
 * date and countdown, in columns shared by every row (a subgrid), so the dates and the countdowns line up whatever their
 * widths. The list's box (`.up-box`) takes the column's remaining height (the column ends on the Today panel's line);
 * a full list (`fill`) shares it among its rows, 60 px a row at most, and a shorter one keeps its rows' own height
 * rather than stretch one row over the whole panel. Nothing to list: one centred line in a box of its own, at least one
 * entry high, as tall as the room left (stacked, or beside the lanes). `shown`: how many are shown (Library `fit` may
 * trim to two); the rest stay in the list, drawn only while `fit` measures (`.up-x`), so each layout's height is
 * measured rather than guessed. The head says when the window holds more (Library).
 */
export function ComingUp({
  items,
  shown = items.length,
  now,
  pending,
  fill,
}: {
  items: readonly UpItem[]
  shown?: number
  now: number
  pending: boolean
  fill: boolean
}): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  if (!items.length)
    return (
      <p className="act-none up-none">
        <Icon name="layers" size={14} />
        <span>{pending ? 'Looking ahead…' : <Txt>{`No daśā changes in the next ${toNumerals(String(ACT.ahead), numerals)} days`}</Txt>}</span>
      </p>
    )
  return (
    <div className="up-box">
      <ul className={fill ? 'act-list fill' : 'act-list'} style={{ '--up-n': Math.min(shown, items.length) } as React.CSSProperties} aria-label="Coming up">
        {items.map(({ id, name, chart, e }, i) => {
          const zone = dashaZone(chart)
          const path = e.path.slice(0, LVL_RANK[e.lvl] + 1)
          const cd = changeCountdown(now, e.jd, zone, numerals)
          const k = changeKey(e)
          const keys = path.map((p) => rulerKey('vimshottari', p, display))
          const date = dashaDate(e.jd, zone, display)
          return (
            <li key={`${id}${e.jd}`} className={i < shown ? 'act' : 'act up-x'}>
              <LevelMark lvl={e.lvl} />
              <span className="act-t" title={`${name} · ${e.lvl} ${keys.join(' › ')}${k !== undefined ? `: ${e.lvl} of ${rulerKey('vimshottari', k, display)} begins` : ''}`}>
                <b className="act-n">{name}</b>
                <span className="act-p">
                  <span className="sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="t3">{e.lvl}</span>{' '}
                  <span className="dpath">
                    {keys.map((t, i) => (
                      <span key={i}>
                        {i > 0 && <span className="pth">›</span>}
                        {i === keys.length - 1 ? (
                          <b>
                            <KeyRun text={t} />
                          </b>
                        ) : (
                          <span className="t3">
                            <KeyRun text={t} />
                          </span>
                        )}
                      </span>
                    ))}
                  </span>
                </span>
              </span>
              <span className="when-d num">{date}</span>
              <span className="when-c num" title={cd.exact}>
                {cd.text}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
