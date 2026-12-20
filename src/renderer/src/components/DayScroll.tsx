/**
 * The day scroll (DESIGN §5 Today, §4.7; prototype renderDayScroll): sunrise to next sunrise, the day/night bar and
 * hour axis, the Tithi, Nakṣatra, Yoga and Karaṇa lanes (`Kṣaya` chips on the first three, `Bhadrā` on the Viṣṭi
 * karaṇa; a karaṇa is never kṣaya, panchanga §15.13), the Avoid lane (Rāhu, Yama, Gulika hatched, initials knocked
 * out) and the Favour lane (Abhijit outlined, labelled to its right), and one 1 px now line through every lane, broken
 * around each label it would cross. The Pañcāṅga view adds a Horā lane.
 *
 * Every value is the engine's day record (D24); the layout is `layoutDayScroll` (model/panchangaDay.ts) on measured
 * text. A segment that cannot carry a label is named in the limb list and in its `<title>`.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { toNumerals } from '@shared/format'
import type { DayPanchanga, DisplaySettings, SevenPlanetId } from '@shared/types'
import { measureText, useFontsReady } from '../measure'
import { pointAbbr, pointName, yogaLabel, type LabelMode } from '../model/names'
import {
  BHADRA_WORD,
  DS,
  KNOCK_PLATE,
  KSHAYA_WORD,
  dayClock,
  dayScrollX,
  termLang,
  fallbackInk,
  hourTicks,
  karanaParts,
  karanaRungs,
  layoutDayScroll,
  nakshatraLabel,
  nakshatraRungs,
  spanText,
  stripGloss,
  tithiLaneLabels,
  yogaRungs,
  type ClockOpts,
  type InkMeasure,
  type ScrollBlockIn,
  type ScrollLaneIn,
} from '../model/panchangaDay'
import type { ZoneSpec } from '../model/time'

/** The element's content width in whole px, kept while it is hidden (an Activity-hidden view measures 0). */
export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => {
      const x = Math.floor(el.clientWidth)
      if (x > 0) setW(x)
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

let inkCtx: CanvasRenderingContext2D | null | undefined
const inkCache = new Map<string, { ascent: number; descent: number }>()

/**
 * A run's ink as drawn (KNOCK_PLATE): the canvas's `actualBoundingBox` ascent and descent in the UI family at the size
 * and weight the run is set in (the SVG <text> has no ink box of its own); `fallbackInk` without a canvas. `gen` is the
 * fonts generation (useFontsReady), so a box measured on a fallback face is measured again once the faces are in.
 */
export function inkMeasure(gen: number): InkMeasure {
  return (text, px, weight) => {
    const key = `${gen}|${weight}|${px}|${text}`
    const hit = inkCache.get(key)
    if (hit) return hit
    if (inkCtx === undefined) inkCtx = typeof document === 'undefined' ? null : (document.createElement('canvas').getContext('2d') ?? null)
    let m = fallbackInk(text, px, weight)
    if (inkCtx) {
      const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'Inter, sans-serif'
      inkCtx.font = `${weight} ${px}px ${family}`
      const t = inkCtx.measureText(text)
      if (Number.isFinite(t.actualBoundingBoxAscent)) m = { ascent: t.actualBoundingBoxAscent, descent: Math.max(0, t.actualBoundingBoxDescent) }
    }
    inkCache.set(key, m)
    return m
  }
}

export function clockOpts(d: DisplaySettings): ClockOpts {
  return { clock: d.format.clock, numerals: d.format.numerals, pastMidnight: d.format.pastMidnight }
}

/** A graha's name in the label mode, as the Graha component gives it (`Guru`, `Jupiter`, `गुरु`), never the gloss. */
export function horaLordName(code: SevenPlanetId, mode: LabelMode): string {
  return stripGloss(pointName(code, mode))
}

/** The day's limb lanes, avoid and favour blocks (lookups and label ladders over the record). */
export function dayScrollInput(
  p: DayPanchanga,
  mode: LabelMode,
  d: DisplaySettings,
  zone: ZoneSpec,
  withHora: boolean,
): { lanes: ScrollLaneIn[]; avoid: ScrollBlockIn[]; favour: ScrollBlockIn[]; favourNote: string | null } {
  const o = clockOpts(d)
  const span = (q: { start: number; end: number }): string => spanText(dayClock(q.start, zone, p.date, o), dayClock(q.end, zone, p.date, o))
  const kshaya = KSHAYA_WORD[mode]
  // The name and its shorter rungs, distinct within the lane's table and never a graha's code (U5 QA2 #14).
  const rungs = (r: readonly string[]): { full: string; short: string; more: string[] } => ({ full: r[0] ?? '', short: r[1] ?? r[0] ?? '', more: r.slice(2) })
  const lanes: ScrollLaneIn[] = [
    {
      name: 'Tithi',
      segs: p.tithi.map((x) => {
        const l = tithiLaneLabels(x.index + 1, mode, d.format.numerals)
        return { ...x, ...l, tag: x.kshaya ? kshaya : null, title: `${l.full}${x.kshaya ? ` (${kshaya})` : ''} · ${span(x)}` }
      }),
    },
    {
      name: 'Nakṣatra',
      segs: p.nakshatra.map((x) => {
        const n = nakshatraLabel(x.index, mode)
        return { ...x, ...rungs(nakshatraRungs(x.index, mode)), tag: x.kshaya ? kshaya : null, title: `${n}${x.kshaya ? ` (${kshaya})` : ''} · ${span(x)}` }
      }),
    },
    {
      name: 'Yoga',
      segs: p.yoga.map((x) => {
        const n = yogaLabel(x.index, mode)
        return { ...x, ...rungs(yogaRungs(x.index, mode)), tag: x.kshaya ? kshaya : null, title: `${n}${x.kshaya ? ` (${kshaya})` : ''} · ${span(x)}` }
      }),
    },
    {
      name: 'Karaṇa',
      segs: p.karana.map((x) => {
        // Bhadrā only: a karaṇa is never kṣaya (panchanga §15.13), whatever the record's flag says.
        const k = karanaParts(x.name, mode)
        const tag = k.bhadra ? BHADRA_WORD[mode] : null
        return { ...x, ...rungs(karanaRungs(x.name, mode)), tag, title: `${k.name}${tag ? ` (${tag})` : ''} · ${span(x)}` }
      }),
    },
  ]
  if (withHora && p.horas.length) {
    lanes.push({
      name: 'Horā',
      segs: p.horas.map((h) => {
        const a = pointAbbr(h.lord, d)
        return { ...h, full: a, short: a, tag: null, title: `${horaLordName(h.lord, mode)} horā · ${span(h)}` }
      }),
    })
  }
  const kala = (k: keyof typeof KALA_INITIALS, x: { start: number; end: number } | null): ScrollBlockIn[] =>
    x ? [{ ...x, text: KALA_INITIALS[k], more: [KALA_INITIAL[k]], title: `${KALA_NAMES[k]} · ${span(x)}` }] : []
  const avoid = [...kala('rahu', p.rahuKalam), ...kala('yama', p.yamaganda), ...kala('gulika', p.gulikaKalam)]
  // Abhijit: one label on every screen, its whole name to the right of its outline (DESIGN §5 Today: "labelled to the
  // right"; cohesion review 3: the Pañcāṅga's wide block wrote `Abh` inside, Home's narrow one `Abhijit` beside). On a
  // Wednesday the record has none (panchanga §15.3): the lane says so rather than stand empty.
  const favour = p.abhijit ? [{ ...p.abhijit, text: KALA_NAMES.abhijit, title: `${KALA_NAMES.abhijit} muhūrta · ${span(p.abhijit)}` }] : []
  // The term as the kāla grid writes it (IAST, tagged sa-Latn), the rest English, in every label mode.
  const favourNote = !p.abhijit && p.vara?.index === 3 && p.sun.sunrise !== null ? favourNoteParts().join('') : null
  return { lanes, avoid, favour, favourNote }
}

/**
 * The kālas' names (DESIGN §5 Kālas): the kāla grid's keys, IAST in every label mode as the limb list's keys (`Tithi`,
 * `Nakṣatra`) and the choghaḍiyā's title are, while the names of the elements themselves (the tithi, the choghaḍiyā
 * cells) follow the label mode. The lanes name the same periods in the same script (cohesion review: the Devanagari mode
 * wrote `राहु`, `यम`, `गुलि`, `अभिजित्` in the lanes over the grid's `Rāhu kāla` … `Abhijit`).
 */
export const KALA_NAMES = { rahu: 'Rāhu kāla', yama: 'Yamagaṇḍa', gulika: 'Gulika kāla', abhijit: 'Abhijit' } as const

/**
 * The Avoid lane's initials (DESIGN §5 Today: knocked-out initials of Rāhu, Yama, Gulika; cohesion review 3), in every
 * label mode: the initials of the name's two words, the second lower case as the app's two-letter codes are (`Rk` Rāhu
 * kāla, `Yg` Yama-gaṇḍa, `Gk` Gulika kāla), never a graha's code (the Horā lane above and the charts use those: `Rā`
 * read as Ra, Rāhu) nor a sign's. At the 10 px floor (SCOPE I4) they are 12.23, 12.41 and 13.19 px at 600, so a block
 * holds them with 2 px either side from 17.2 px: an eighth of a winter day at Chennai on Home's 404 px column (18.1 px),
 * not at Ujjain or Delhi in December (17.1, 16.6). There the lane takes the first letters (`KALA_INITIAL`; one rung for
 * the whole lane, `layoutDayScroll`). No Devanagari form fits (cohesion review): at 9.5 px 600 `गुलिक` was 22.8 px,
 * `गुलि.` 18.2, `गुलि` 15.1 against the 14.2 px an 18.2 px block leaves inside its 2 px margins, so the only forms that
 * fit were a cut word (`गुलि`) or Guru's code (`गु`).
 */
export const KALA_INITIALS = { rahu: 'Rk', yama: 'Yg', gulika: 'Gk' } as const
/** The Avoid lane's shorter rung: the first letters (R 6.53, Y 7.14, G 7.5 px at 600 10 px), from an 11.5 px block. */
export const KALA_INITIAL = { rahu: 'R', yama: 'Y', gulika: 'G' } as const

/** The Favour lane's note on a Wednesday, when the record has no Abhijit (panchanga §15.3): the term, then English. */
export const FAVOUR_NOTE_WEDNESDAY = { term: KALA_NAMES.abhijit, rest: ' not observed on Wednesday' } as const

/** The note's two runs: the term (sa-Latn, `KALA_NAMES`), then the English words. */
export function favourNoteParts(): readonly [string, string] {
  return [FAVOUR_NOTE_WEDNESDAY.term, FAVOUR_NOTE_WEDNESDAY.rest]
}

const LANE_LANG: Readonly<Record<string, string | undefined>> = { Tithi: 'sa-Latn', Nakṣatra: 'sa-Latn', Yoga: 'sa-Latn', Karaṇa: 'sa-Latn', Horā: 'sa-Latn' }

type DayScrollProps = {
  p: DayPanchanga
  now: number | null
  zone: ZoneSpec
  mode: LabelMode
  d: DisplaySettings
  withHora?: boolean
  className?: string
  /** A lane's element REVEALed from the dial (T-LINK): its span outlined in the accent's line tint over the lane. */
  reveal?: { lane: string; start: number; end: number } | null
}

/**
 * The day scroll runs sunrise to next sunrise: a record without either has none, and nothing is drawn, not even the
 * empty measuring wrapper (U5 request; both callers also guard). The scroll itself is its own component, so its hooks
 * (and `useWidth`'s observer, which attaches to the wrapper when it mounts) start with the wrapper whenever the record
 * gains both sunrises.
 */
export function DayScroll(props: DayScrollProps): React.JSX.Element | null {
  const { sunrise, nextSunrise } = props.p.sun
  return sunrise === null || nextSunrise === null ? null : <DayScrollBody {...props} sr={sunrise} nsr={nextSunrise} />
}

function DayScrollBody(props: DayScrollProps & { sr: number; nsr: number }): React.JSX.Element {
  const { p, now, zone, mode, d, sr, nsr } = props
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const fonts = useFontsReady()
  const hatch = `ds-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const out = useMemo(() => {
    void fonts
    if (!width) return null
    const o = clockOpts(d)
    const inp = dayScrollInput(p, mode, d, zone, !!props.withHora)
    return layoutDayScroll({
      width,
      t0: sr,
      t1: nsr,
      sunset: p.sun.sunset,
      now,
      ticks: hourTicks(sr, nsr, zone),
      clock: (jd) => dayClock(jd, zone, p.date, o).time,
      hourText: (h) => toNumerals(String(h).padStart(2, '0'), d.format.numerals),
      lanes: inp.lanes,
      avoid: inp.avoid,
      favour: inp.favour,
      favourNote: inp.favourNote,
      measure: measureText,
      ink: inkMeasure(fonts),
    })
  }, [fonts, width, sr, nsr, p, mode, d, zone, now, props.withHora])
  const o = clockOpts(d)
  const label = `The day from sunrise ${dayClock(sr, zone, p.date, o).time} to next sunrise ${dayClock(nsr, zone, p.date, o).time}: tithi, nakṣatra, yoga, karaṇa${props.withHora ? ', horā' : ''} and kāla lanes`
  return (
    <div className={`dayscroll${props.className ? ` ${props.className}` : ''}`} ref={ref}>
      {out && (
        <svg className="ds" width={out.width} height={out.height} viewBox={`0 0 ${out.width} ${out.height}`} role="img" aria-label={label} data-audit={JSON.stringify(out.errors)}>
          <defs>
            <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" className="hatch-l" />
            </pattern>
          </defs>
          {out.ticks.map((t, k) => (
            <line key={k} className="tick" x1={t.x} x2={t.x} y1={out.dayBar.y + out.dayBar.h} y2={out.dayBar.y + out.dayBar.h + (t.major ? 4 : 2)} />
          ))}
          <rect className="bgl" x={out.dayBar.x0} y={out.dayBar.y} width={Math.max(0, (out.dayBar.xs ?? out.dayBar.x1) - out.dayBar.x0)} height={out.dayBar.h} rx="1" />
          {out.dayBar.xs !== null && <rect className="night" x={out.dayBar.xs} y={out.dayBar.y} width={Math.max(0, out.dayBar.x1 - out.dayBar.xs)} height={out.dayBar.h} rx="1" />}
          {out.axis.map((a, k) => (
            <text key={k} className={a.kind === 'now' ? 'now-t' : a.kind === 'sun' ? 'tick-t b' : 'tick-t'} x={a.x} y={10} textAnchor={a.anchor}>
              {a.text}
            </text>
          ))}
          <text className="lane-n" x="0" y={out.dayBar.y + 6}>
            Day
          </text>
          {out.lanes.map((lane) => (
            <g key={lane.name}>
              <text className="lane-n" x="0" y={lane.y + 11} lang={LANE_LANG[lane.name]}>
                {lane.name}
              </text>
              <rect className="bgl" x={out.gutter} y={lane.y} width={out.width - out.gutter - 1} height={16} rx="2" />
              {lane.segs.map((s, k) => (
                <g key={k}>
                  {s.hair ? (
                    <line className={`seg-hair${s.cur ? ' cur' : ''}`} x1={s.x} x2={s.x} y1={lane.y + 1} y2={lane.y + 15}>
                      <title>{s.title}</title>
                    </line>
                  ) : (
                    <rect className={`seg${s.cur ? ' cur' : ''}`} x={s.x} y={lane.y + 0.5} width={s.w} height={15} rx="2">
                      <title>{s.title}</title>
                    </rect>
                  )}
                  {s.label && (
                    <text className={`seg-t${s.prev ? ' prev' : ''}`} x={s.lx} y={lane.y + 11.5} lang={lane.name === 'Horā' ? (d.labels.script === 'hi' ? 'sa-Deva' : undefined) : termLang(mode)}>
                      {s.label}
                    </text>
                  )}
                  {s.tag && (
                    <>
                      <rect className="tag-r" x={s.tag.x} y={lane.y + DS.TAG_Y} width={s.tag.w} height={DS.TAG_H} rx="2" />
                      <text className="tag-t" x={s.tag.x + 4} y={lane.y + DS.TAG_BASE} lang={termLang(mode)}>
                        {s.tag.text}
                      </text>
                    </>
                  )}
                </g>
              ))}
            </g>
          ))}
          {out.avoid && (
            <g>
              <text className="lane-n" x="0" y={out.avoid.y + 11}>
                Avoid
              </text>
              <rect className="bgl" x={out.gutter} y={out.avoid.y} width={out.width - out.gutter - 1} height={16} rx="2" />
              {out.avoid.blocks.map((b, k) => (
                <g key={k}>
                  <rect className="kal" fill={`url(#${hatch})`} x={b.x} y={out.avoid!.y + 0.5} width={b.w} height={15} rx="1.5">
                    <title>{b.title}</title>
                  </rect>
                  {/* The initials knocked out of the hatch (KNOCK_PLATE): on a plate their ink box tall where hatch still
                      shows 3 px either side of it, else each glyph on its own halo in the lane's ground. */}
                  {b.plate && <rect className="k-plate" x={b.plate.x} y={b.plate.y} width={b.plate.w} height={b.plate.h} rx={KNOCK_PLATE.r} />}
                  {b.text && (
                    <text className={`k-t${b.halo ? ' halo' : ''}`} x={b.tx} y={out.avoid!.y + 11.5} lang="sa-Latn">
                      {b.text}
                    </text>
                  )}
                </g>
              ))}
            </g>
          )}
          {out.favour && (
            <g>
              <text className="lane-n" x="0" y={out.favour.y + 11}>
                Favour
              </text>
              <rect className="bgl" x={out.gutter} y={out.favour.y} width={out.width - out.gutter - 1} height={16} rx="2" />
              {out.favour.blocks.map((b, k) => (
                <g key={k}>
                  <rect className="fav" x={b.x} y={out.favour!.y + 0.5} width={b.w} height={15} rx="1.5">
                    <title>{b.title}</title>
                  </rect>
                  <text className="k-t" x={b.tx} y={out.favour!.y + 11.5} lang="sa-Latn">
                    {b.text}
                  </text>
                </g>
              ))}
              {out.favour.note && (
                <text className="k-s fav-note" x={out.favour.note.x} y={out.favour.y + 11.5}>
                  <tspan lang="sa-Latn">{favourNoteParts()[0]}</tspan>
                  {favourNoteParts()[1]}
                </text>
              )}
            </g>
          )}
          {props.reveal &&
            (() => {
              const lane = out.lanes.find((l) => l.name === props.reveal!.lane)
              if (!lane) return null
              // the day scroll's own time axis, layoutDayScroll's one formula: the gutter to the last pixel, sunrise to
              // next sunrise
              const X = dayScrollX(out, sr, nsr)
              const x0 = X(props.reveal!.start)
              const x1 = X(props.reveal!.end)
              // its 2 px frame (panchanga.css `.seg-rv`) from the segment's outer edge inward
              return x1 - x0 < 3 ? null : <rect className="seg-rv" data-rv={props.reveal!.lane} x={x0 + 1} y={lane.y + 1} width={x1 - x0 - 2} height={14} rx="2" />
            })()}
          {out.now && (
            <g>
              {out.now.pieces.map(([a, b], k) => (
                <line key={k} className="now" x1={out.now!.x} x2={out.now!.x} y1={a} y2={b} />
              ))}
            </g>
          )}
        </svg>
      )}
    </div>
  )
}

