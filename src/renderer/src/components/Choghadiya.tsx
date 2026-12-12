/**
 * Cell strips (DESIGN §5 Choghaḍiyā; prototype renderChog): rows of equal cells keyed by a 14 px sun or moon glyph
 * (titled Day / Night). The choghaḍiyā strip draws the quality in the day-scroll grammar, never by colour: favour
 * outlined, neutral plain, avoid hatched with knocked-out text; the running cell has a 1.5 px accent ring. The quality
 * is the engine's (`ChoghadiyaSpan.quality`, panchanga §15.5, on every span it emits): a record without it (the
 * renderer's mock) draws every cell plain (D24: the renderer never assigns it). The horā strip uses the same cells with
 * the lord and start time.
 */
import { useId, useMemo, useRef } from 'react'
import type { ChoghadiyaQuality, ChoghadiyaSpan, DayPanchanga, DisplaySettings } from '@shared/types'
import { ICON_PATHS } from './Icon'
import { clockOpts, horaLordName, inkMeasure, useWidth } from './DayScroll'
import { measureText, useFontsReady } from '../measure'
import { pointAbbr, type LabelMode } from '../model/names'
import { KNOCK_PLATE, choghadiyaName, countWord, dayClock, halvesNote, layoutStrip, spanText, termLang, type CellTone, type StripCellIn, type StripRowKind } from '../model/panchangaDay'
import type { ZoneSpec } from '../model/time'

const TONE: Readonly<Record<ChoghadiyaQuality, CellTone>> = { favourable: 'fav', neutral: 'plain', unfavourable: 'kal' }
const WORD: Readonly<Record<CellTone, string>> = { fav: 'favour', plain: 'neutral', kal: 'avoid' }

/** Whether the record carries the engine's choghaḍiyā quality. */
export function hasChoghadiyaQuality(p: DayPanchanga): boolean {
  const c = p.choghadiya
  return !!c && [...c.day, ...c.night].every((q) => typeof q.quality === 'string')
}

/** The strip's cells: each slot's name in the label mode and, where the record carries it, its quality as the cell's tone. */
export function chogCells(list: readonly ChoghadiyaSpan[], mode: LabelMode, t: (jd: number) => string, withTimes: boolean, span: (q: { start: number; end: number }) => string): StripCellIn[] {
  return list.map((q) => {
    const tone: CellTone = q.quality ? TONE[q.quality] : 'plain'
    const name = choghadiyaName(q.name, mode)
    return { ...q, text: name, sub: withTimes ? t(q.start) : undefined, tone, title: `${name} · ${span(q)}${q.quality ? ` · ${WORD[tone]}` : ''}` }
  })
}

export function ChoghadiyaStrip(props: { p: DayPanchanga; now: number | null; zone: ZoneSpec; mode: LabelMode; d: DisplaySettings; withTimes?: boolean }): React.JSX.Element | null {
  const { p, zone, mode, d } = props
  const o = clockOpts(d)
  const t = (jd: number): string => {
    const c = dayClock(jd, zone, p.date, o)
    return c.plus ? `${c.time} ${c.plus}` : c.time
  }
  const span = (q: { start: number; end: number }): string => spanText(dayClock(q.start, zone, p.date, o), dayClock(q.end, zone, p.date, o))
  const c = p.choghadiya
  if (!c) return null
  const quality = hasChoghadiyaQuality(p)
  const rows = chogRows(c, mode, t, !!props.withTimes, span)
  if (!rows.length) return null
  return (
    <CellStrip
      rows={rows}
      now={props.now}
      twoLine={!!props.withTimes}
      lang={termLang(mode)}
      label={`Choghaḍiyā: ${chogHalvesLabel(c.day.length, c.night.length)}${quality ? '; hatched avoid, outlined favour' : ''}`}
    />
  )
}

/** A row of a cell strip: its glyph kind, its title and its cells. */
export interface StripRow {
  kind: StripRowKind
  title: string
  cells: StripCellIn[]
}

/**
 * The choghaḍiyā strip's rows, Day then Night. A half the record does not compute (panchanga §15.0.2: no next sunrise,
 * so no night) draws no row: never a moon glyph keying no cells (U5 f1 item 2, Tromsø 2025-11-22).
 */
export function chogRows(c: NonNullable<DayPanchanga['choghadiya']>, mode: LabelMode, t: (jd: number) => string, withTimes: boolean, span: (q: { start: number; end: number }) => string): StripRow[] {
  const rows: StripRow[] = [
    { kind: 'day', title: 'Day', cells: chogCells(c.day, mode, t, withTimes, span) },
    { kind: 'night', title: 'Night', cells: chogCells(c.night, mode, t, withTimes, span) },
  ]
  return rows.filter((r) => r.cells.length > 0)
}

/** The strip's spoken count from the record (`eight day and eight night periods`, `eight day periods`). */
export function chogHalvesLabel(day: number, night: number): string {
  const parts: string[] = []
  if (day > 0) parts.push(`${countWord(day)} day`)
  if (night > 0) parts.push(`${countWord(night)} night`)
  return `${parts.join(' and ')} periods`
}

/**
 * Whether the record's horās follow the day and night (`panchanga.hora.system = unequal`: the twelfth ends at sunset),
 * or are 24 equal hours from sunrise (`equal60`, which runs across sunset). A comparison of the record's own instants.
 */
export function horasFollowDay(p: Pick<DayPanchanga, 'horas' | 'sun'>): boolean {
  const twelfth = p.horas[11]
  return !!twelfth && p.sun.sunset !== null && Math.abs(twelfth.end - p.sun.sunset) * 86_400 < 1
}

export function HoraStrip(props: { p: DayPanchanga; now: number | null; zone: ZoneSpec; mode: LabelMode; d: DisplaySettings }): React.JSX.Element | null {
  const { p, zone, mode, d } = props
  const o = clockOpts(d)
  const t = (jd: number): string => {
    const c = dayClock(jd, zone, p.date, o)
    return c.plus ? `${c.time} ${c.plus}` : c.time
  }
  const span = (q: { start: number; end: number }): string => spanText(dayClock(q.start, zone, p.date, o), dayClock(q.end, zone, p.date, o))
  if (!horaStripShown(p)) return null
  const rows = horaRows(p, d, mode, t, span)
  return (
    <CellStrip
      rows={rows}
      now={props.now}
      twoLine
      lang={d.labels.script === 'hi' ? 'sa-Deva' : undefined}
      label={`Horās: ${horaNoteText(p, ' and ')}, each with its lord and start time`}
    />
  )
}

/**
 * The horā strip's rows: a row per twelve, 24 horās or the twelve of the day where the record has no next sunrise
 * (panchanga §15.0.2: the night's are not computed; U5 f1 item 2), never an empty row. Horās that follow the day are
 * Day and Night; equal hours run across sunset, so their rows are the first and last twelve, keyed by a clock and titled
 * by their range.
 */
export function horaRows(p: Pick<DayPanchanga, 'horas' | 'sun'>, d: DisplaySettings, mode: LabelMode, t: (jd: number) => string, span: (q: { start: number; end: number }) => string): StripRow[] {
  const cells = (list: typeof p.horas): StripCellIn[] =>
    list.map((h) => ({ ...h, text: pointAbbr(h.lord, d), sub: t(h.start), tone: 'plain', title: `${horaLordName(h.lord, mode)} horā · ${span(h)}` }))
  const day = horasFollowDay(p)
  const range = (list: typeof p.horas, first: number): string => `Horās ${first}–${first + list.length - 1}, ${span({ start: list[0]!.start, end: list[list.length - 1]!.end })}`
  const rows: StripRow[] = []
  for (let i = 0; i < p.horas.length; i += 12) {
    const list = p.horas.slice(i, i + 12)
    const night = i >= 12
    rows.push({ kind: day ? (night ? 'night' : 'day') : 'clock', title: day ? (night ? 'Night' : 'Day') : range(list, i + 1), cells: cells(list) })
  }
  return rows
}

/** Whether the record's horās make a strip: all 24, or the twelve of the day where the night's are not computed. */
export function horaStripShown(p: Pick<DayPanchanga, 'horas'>): boolean {
  return p.horas.length === 24 || p.horas.length === 12
}

/**
 * What the record's horās are, in words from its own count and instants (`horasFollowDay`): `twelve of the day, twelve
 * of the night`, `twelve of the day` (no next sunrise: the night's are not computed), or `24 equal hours from sunrise`.
 */
export function horaNoteText(p: Pick<DayPanchanga, 'horas' | 'sun'>, sep: ', ' | ' and ' = ', '): string {
  const n = p.horas.length
  if (!horasFollowDay(p)) return `${n} equal hours from sunrise`
  return halvesNote(Math.min(n, 12), Math.max(0, n - 12), sep)
}

const ROW_ICON: Readonly<Record<StripRowKind, 'sun' | 'moon' | 'clock'>> = { day: 'sun', night: 'moon', clock: 'clock' }

export function CellStrip(props: { rows: readonly { kind: StripRowKind; title?: string; cells: readonly StripCellIn[] }[]; now: number | null; twoLine: boolean; label: string; lang?: string }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const fonts = useFontsReady()
  const hatch = `ch-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const out = useMemo(() => {
    void fonts
    return width ? layoutStrip({ width, rows: props.rows, now: props.now, twoLine: props.twoLine, measure: measureText, ink: inkMeasure(fonts) }) : null
  }, [fonts, width, props.rows, props.now, props.twoLine])
  return (
    <div className="chog-s" ref={ref}>
      {out && (
        <svg className="ds" width={out.width} height={out.height} viewBox={`0 0 ${out.width} ${out.height}`} role="img" aria-label={props.label} data-audit={JSON.stringify(out.errors)}>
          <defs>
            <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" className="hatch-l" />
            </pattern>
          </defs>
          {out.rows.map((row, ri) => (
            <g key={ri}>
              <g className="chog-i" transform={`translate(0 ${row.y + (out.rowH - 14) / 2}) scale(0.875)`}>
                <title>{row.title ?? (row.kind === 'day' ? 'Day' : row.kind === 'night' ? 'Night' : '')}</title>
                <path d={ICON_PATHS[ROW_ICON[row.kind]]} />
              </g>
              {row.cells.map((c, k) => (
                <g key={k}>
                  <rect className={c.tone === 'kal' ? 'kal ch' : c.tone === 'fav' ? 'fav' : 'seg'} fill={c.tone === 'kal' ? `url(#${hatch})` : undefined} x={c.x} y={row.y + 0.5} width={c.w} height={out.rowH - 1} rx="1.5">
                    <title>{c.title}</title>
                  </rect>
                  {/* The running cell's 1.5 px ring inside the cell (U5 QA2 #24): its outer edge on the cell's own
                      outline, never over the neighbour's or past the strip's rows. */}
                  {c.cur && <rect className="cur-o" x={c.x + 0.25} y={row.y + 0.75} width={Math.max(0, c.w - 0.5)} height={out.rowH - 1.5} rx="1.25" />}
                  {/* An avoid cell's text knocked out of the hatch (KNOCK_PLATE): plates in the strip's ground where
                      hatch still shows round them, else each glyph on its own halo. */}
                  {c.knock?.name.plate && <rect className="k-plate ch" x={c.knock.name.plate.x} y={c.knock.name.plate.y} width={c.knock.name.plate.w} height={c.knock.name.plate.h} rx={KNOCK_PLATE.r} />}
                  {c.knock?.sub?.plate && <rect className="k-plate ch" x={c.knock.sub.plate.x} y={c.knock.sub.plate.y} width={c.knock.sub.plate.w} height={c.knock.sub.plate.h} rx={KNOCK_PLATE.r} />}
                  <text className={`k-t${c.prev ? ' prev' : ''}${c.cur ? ' now' : ''}${c.knock?.name.halo ? ' halo ch' : ''}`} x={c.cx} y={row.y + 11.5} textAnchor="middle" lang={props.lang}>
                    {c.text}
                  </text>
                  {c.sub && (
                    <text className={`k-s${c.prev ? ' prev' : ''}${c.knock?.sub?.halo ? ' halo ch' : ''}`} x={c.cx} y={row.y + 24} textAnchor="middle">
                      {c.sub}
                    </text>
                  )}
                </g>
              ))}
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
