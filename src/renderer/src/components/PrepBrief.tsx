/**
 * Home · prep brief for the selected library chart (DESIGN §5 Home "Prep brief"; port of prototype screens.js
 * `prepBrief`): an XS D1 picture in the display's chart style with a two-line caption; Viṃśottarī now (MD / AD / PD,
 * each with its end date, the time left and an elapsed bar); the next changes (the very next one, then the next MD or
 * AD change); the birth pañcāṅga; the States row (combust, retrograde, graha yuddha, the strong dignities and the
 * ātmakāraka).
 *
 * Every value is the engine's (D24): periods are looked up by start ≤ now < end, PD children come from the shared
 * `expandDasha` cache (`childrenOf`), states and dignities are `dignity` / `karakas` fields. Until the running AD's
 * children have come the PD and next-change rows hold their place (no layout shift); a placeholder is only ever a load in
 * flight. A level the tree does not have (`vimshottari.levels` 1 or 2) has no line, and when the computed timeline ends
 * before a second change the brief says so ("Periods computed to <date>").
 *
 * What the engine cannot say is said, never filled in:
 * - an unknown birth time (`input.timeKnown === false`): every fact the engine lists in `indeterminate` is absent
 *   (UT-7). No D1 picture (its lagna and houses would be the noon anchor's): the picture's square shows the chart
 *   style's empty frame, faint, under "Birth time unknown"; the Viṃśottarī block names the seed candidates instead of a
 *   tree (UT-6), the Moon’s nakṣatras over the birth date replace its pāda, the caption's Moon and Sun signs that change
 *   over the day are the day's signs (`Cn/Le`), and each of these, like the pañcāṅga limbs that vary over the day
 *   (`varies over the day`, the intake preview's words), says so (W8, W16: the shared varies mark, dotted grey and
 *   titled). The States row states what holds all day, each state by its own engine key (W14, model/library
 *   `briefStates`), and says when it leaves one out. Statements of fact only: nothing here offers a choice this pass
 *   does not ship;
 * - now past the computed timeline (the engine computes the periods through age `dasha.maxAgeYears`), or a chart cast
 *   for a moment still to come: the block says when, and for the first, to which age the periods are computed.
 *
 * Every state of the brief (computed, an unknown time, still computing, refused by the engine: `BriefPlaceholder`) is
 * the same grid at the same height (`model/library` `BRIEF_H`, 264), its picture's box and frame where the drawn ones
 * lie, so nothing under it moves when the selection changes; a picture grown past the floor takes its room from the
 * picture column's insets (`briefColumn`), so it keeps that height too, unless it is drawn in size class S. With no chart
 * in view Home draws no brief (the list says why).
 *
 * Durations are the Daśā view's, so one instant reads the same on both screens (cohesion review, U7b): a period's time
 * left is its inspector's Remaining (`formatLeft`, `6y 4m 14d left`; under 24 h of elapsed time the clock form,
 * `5h 03m left`, across midnight too: SCOPE ruling 12), the exact countdown in the title; the next changes count down as
 * its Next changes do (`formatCountdown`, `in 41 d`, `in 1y 3m`; under 24 h of elapsed time `in 2h 24m`, never `in 1 d`);
 * a seed candidate's lord's years are the Daśā view's seed chooser's (`7 y`, never the balance-like `7y 0m 0d`), with the
 * engine's range for the end of its first MD under them (`first MD ends 1975-08-13 – 1982-03-29`, `useRangeRung`).
 *
 * In Devanagari mode the States row writes its marks as the planet table does (U3 `StateTags`): retrograde `व`,
 * combust `अ` (display §6.1 `markerText`), the ātmakāraka `आत्म` (the kāraka's own word, `karakaLabel`); never a Latin
 * `R` or `AK` beside Devanagari keys.
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { formatCountdown, toNumerals } from '@shared/format'
import type { ChartResult, DashaPeriod, DisplaySettings, PlanetId } from '@shared/types'
import { measureText, useFontsReady } from '../measure'
import { lordYearsText } from '../model/dasha'
import { BRIEF_EDGES, briefColumn, briefNext, briefStates, chainPending, changeCountdown, changeKey, elapsedPercent, emptyFramePath, isIndeterminate, lagnaWord, moonFacts, nextBriefRung, LIMB_VARIES_TEXT, limbOverDayTitle, padaClause, SUN_SIGN_VARIES_TITLE, sunOverDayTitle, sunSigns, timeLeft, vimshottariState, type BriefLimb } from '../model/library'
import { elapsedFraction, weekdayShort } from '../model/format'
import { dignityLabel, karakaLabel, karanaLabel, langOf, nakshatraName, nakshatraNameMode, pointAbbr, pointEnglish, signAbbr, signName, tithiLabel, varaLabel, weekdayEnglish, yogaLabel, type LabelMode } from '../model/names'
import { markerText } from '../model/labels'
import { vargaTitle } from '../model/vargaNames'
import { weekdayOf } from '../model/parseInput'
import { moonOverDayTitle, PADA_VARIES_TITLE } from '../shell/identity'
import type { DashaChange } from '../shell/timeline'
import { useApp } from '../state'
import { ChartView } from './ChartView'
import { dashaDate, dashaZone, rulerKey } from './Dasha'
import { Icon } from './Icon'
import { polarEventText } from './planetFacts'
import { Deg, Keys, Nm, SrText, Txt } from './ui'

const STYLE_NAME = { north: 'North', south: 'South', east: 'East' } as const
/**
 * The picture's edge: the XS tile floor (ChartView REF_TILE, DESIGN §5 Vargas), not the prototype's 196, which
 * predates D26's 9 px minimum: at 196 a crowded North triangle (the e2e chart's Leo: Ra, Ju R, Ma, Sa) no longer packs
 * and two grahas hide behind a chip, in a picture where the chip cannot be opened. It is the first rung of
 * `BRIEF_EDGES`: a chart not whole there is drawn at the next rung where it is (`useBriefEdge`).
 */
const BRIEF_EDGE = BRIEF_EDGES[0]!
/** The three levels the brief shows, by depth. */
const LEVELS = ['MD', 'AD', 'PD'] as const
type Level = (typeof LEVELS)[number]
/** The pañcāṅga values' font (12 px, 400). */
const KV_FS = 12
/**
 * The words before a seed candidate's first-MD end range (an unknown birth time), longest first: the first whose line
 * is whole is drawn (`useRangeRung`); past the last, the range is in the row's title only.
 */
const RANGE_FORMS = ['first MD ends', 'ends'] as const

/** ChartView's pad around the chart edge (its `PAD`, DESIGN §4.2 `pad`). */
const BRIEF_PAD = 1
/** The drawing's box: the edge plus the pad each side (204). */
const PIC = BRIEF_EDGE + 2 * BRIEF_PAD

/**
 * The picture column for a picture box of `box` px, as library.css reads it (`.brief`, `.bchart`, `.bpic`): the box, the
 * insets above it, between it and the caption and under the caption, and so the brief's height (`model/library`
 * `briefColumn`: `BRIEF_H` for every XS picture).
 */
function columnVars(box: number): CSSProperties {
  const c = briefColumn(box)
  return { '--brief-pic': `${box}px`, '--brief-pt': `${c.top}px`, '--brief-gap': `${c.gap}px`, '--brief-pb': `${c.bottom}px` } as CSSProperties
}

/** The device pixel ratio, followed as the window moves between screens (as ChartView follows it). */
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

/**
 * The drawn picture's edge (ChartView `onFit`, the one rule every compact host reads: U2.md §6). A picture has no grid
 * to double in, so a chart that does not draw every body at its class's own type at the tile floor (a "+n" chip, a
 * protected token without room, crowded type: at DPR 1 the e2e chart's East D1 folds Ma and Sa) is drawn at the next
 * rung of `BRIEF_EDGES` where it does: ChartView judges the chart at the edge it is drawn at (`fitEdge` = `size`) and
 * says so before paint, so a rung it is not whole at is never painted. A new chart, display, device scale or font
 * generation starts again at the floor, so a chart whole at 202 is always drawn at 202.
 */
function useBriefEdge(chart: ChartResult, display: DisplaySettings, dpr: number, fonts: number): { edge: number; onFit: (fits: boolean) => void } {
  const [at, setAt] = useState<{ chart: ChartResult; display: DisplaySettings; dpr: number; fonts: number; rung: number } | null>(null)
  const rung = at !== null && at.chart === chart && at.display === display && at.dpr === dpr && at.fonts === fonts ? at.rung : 0
  const onFit = useCallback(
    (fits: boolean): void => {
      const to = nextBriefRung(rung, fits)
      if (to !== rung) setAt({ chart, display, dpr, fonts, rung: to })
    },
    [chart, display, dpr, fonts, rung],
  )
  return { edge: BRIEF_EDGES[rung]!, onFit }
}

/**
 * Which of `RANGE_FORMS` the seed candidates write their first-MD end range in (an unknown birth time), as an index:
 * the first form whose every line is whole in the column; past the last (`RANGE_FORMS.length`), none, each range then in
 * its row's title only. None too when the range lines are what would grow the brief past its one height (three seeds, a
 * fast Moon over a long day: the running chain's height holds the note and two seeds with their ranges); where the
 * brief is taller than that height without them (the stacked tiers of a narrow library) they stay. Measured as drawn,
 * before paint, as `useBriefEdge` judges its picture; a new chart, display, font generation or brief width starts again
 * at the longest form.
 */
function useRangeRung(ref: React.RefObject<HTMLElement | null>, chart: ChartResult, display: DisplaySettings, fonts: number): number {
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => setW(el.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  const [at, setAt] = useState<{ chart: ChartResult; display: DisplaySettings; fonts: number; w: number; rung: number } | null>(null)
  const rung = at !== null && at.chart === chart && at.display === display && at.fonts === fonts && at.w === w ? at.rung : 0
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || rung >= RANGE_FORMS.length) return
    const lines = [...el.querySelectorAll<HTMLElement>('.bcands .brange')]
    if (!lines.length) return
    const tall = (): boolean => el.offsetHeight > parseFloat(getComputedStyle(el).minHeight) + 0.5
    // The brief's height with the range lines, and without them (`data-measure-range` hides them for the reading).
    const withThem = tall()
    el.dataset.measureRange = ''
    const without = tall()
    delete el.dataset.measureRange
    const grows = withThem && !without
    const cut = lines.some((l) => l.scrollWidth > l.clientWidth + 0.5)
    if (grows || cut) setAt({ chart, display, fonts, w, rung: grows ? RANGE_FORMS.length : rung + 1 })
  }, [ref, chart, display, fonts, w, rung])
  return rung
}

/** A clock struck through: the birth time is unknown (the shared icon set's `clock`, with a slash). */
const CLOCK_OFF = 'M8 13.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM8 5v3l2 1.25M2.5 2.5l11 11'

/**
 * The picture's square with no picture (an unknown birth time, a chart computing or refused): the chart style's empty
 * frame, faint, exactly where ChartView draws its frame at the brief's edge (`emptyFramePath`: the same centre lines,
 * snapped to the same device pixels), and when there is something to say, a glyph and two lines.
 */
function NoPicture({ glyph, title, sub }: { glyph?: 'clockOff' | 'warn'; title?: string; sub?: string }): React.JSX.Element {
  const { display } = useApp()
  const dpr = useDpr()
  return (
    <div className="bpic none" title={title && sub ? `${title}: ${sub}` : undefined}>
      <svg className="bframe" width={PIC} height={PIC} viewBox={`0 0 ${PIC} ${PIC}`} aria-hidden="true" focusable="false">
        <path d={emptyFramePath(display.chartStyle, BRIEF_EDGE, BRIEF_PAD, dpr)} />
      </svg>
      {title && (
        <div className="bwhy">
          {glyph === 'warn' ? (
            <Icon name="warn" size={14} />
          ) : glyph === 'clockOff' ? (
            <svg className="ico" width={14} height={14} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d={CLOCK_OFF} fill="none" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
          <b>{title}</b>
          {sub && <span>{sub}</span>}
        </div>
      )}
    </div>
  )
}

/**
 * A refusal, as the library row and the brief both say it: the red warning glyph, the lead in bold red, then the reason
 * and what to do in the body colour (`text-wrap: pretty`, so no word is left alone on the last line).
 */
export function Refusal({ className, reason, action, title }: { className: string; reason: string; action?: string; title?: string }): React.JSX.Element {
  const { display } = useApp()
  // Its figures (`Dates from 1 February 1800 …`) in the display's numerals, as the warning banner writes the engine's.
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  return (
    <div className={className} title={title !== undefined ? num(title) : undefined}>
      <Icon name="warn" size={14} />
      <p>
        <b>Couldn’t compute this chart.</b> {num(reason)}
        {action && ` ${num(action)}`}
      </p>
    </div>
  )
}

/**
 * The brief of a chart that has not come: still computing (`error` undefined: the frame alone, "Computing <name>…" and
 * Open chart, which does not wait), or refused by the engine (its reason and what to do in the body, Delete… in the
 * head's action slot). The same grid and height as a computed brief.
 */
export function BriefPlaceholder(props: {
  name: string
  error?: string
  action?: string
  onOpen: () => void
  onDelete: () => void
  onContextMenu?: (e: React.MouseEvent) => void
}): React.JSX.Element {
  const { name, error } = props
  return (
    <section className={`brief pending${error !== undefined ? ' refused' : ''}`} aria-labelledby="brief-h" aria-busy={error === undefined} onContextMenu={props.onContextMenu}>
      <div className="bchart">
        {error !== undefined ? <NoPicture glyph="warn" title="Not computed" sub="no D1 to draw" /> : <NoPicture />}
        <div className="bcap" />
      </div>
      <div className="bbody">
        <div className="bhead">
          <h2 id="brief-h" title={`Prep brief · ${name}`}>
            Prep brief · <span className="bname">{name}</span>
          </h2>
          <span className="grow" />
          {error !== undefined ? (
            <button type="button" className="lbtn outline sm" onClick={props.onDelete} title={`Delete ${name}…`}>
              Delete…
            </button>
          ) : (
            <button type="button" className="lbtn outline sm" onClick={props.onOpen} title={`Open ${name}`}>
              Open chart
              <Keys chord="enter" />
            </button>
          )}
        </div>
        <div className="bsec bwide">
          {error !== undefined ? (
            <Refusal className="bfail" reason={error} action={props.action} />
          ) : (
            <p className="bnote t3">{`Computing ${name}…`}</p>
          )}
        </div>
      </div>
    </section>
  )
}

/**
 * The term `lagnaWord` in its label mode's script and face: `लग्न` in Devanagari (`Nm`, the name's face), else `Lagna`
 * tagged `sa-Latn`. One word for the library row's Lagna · Moon cell (Library `LagnaLine`) and the brief's caption, so
 * no Home surface writes the Latin term beside a Devanagari value (Wave 2A close, U7b: the caption wrote
 * `Lagna मी 8°38′` under the row's `मीन लग्न`).
 */
export function LagnaWord({ mode }: { mode: LabelMode }): React.JSX.Element {
  return mode === 'hi' ? <Nm mode="hi">{lagnaWord(mode)}</Nm> : <span lang="sa-Latn">{lagnaWord(mode)}</span>
}

/** Devanagari letters and marks (the digits, U+0966-096F, are figures in their own face, base.css, and stay untagged). */
const DEVA_LETTERS = /[\u0900-\u0965\u0970-\u097F]/

/**
 * A key in the label script (a graha's `Sa`, a sign's `Pi`, a daśā lord's): in Devanagari (`श`, `मी`) tagged sa-Deva and
 * set in its face at the label size (`Nm`, base.css I8: 1.1 em), as the time bar's keys, the palette's positions and the
 * term `लग्न` beside them; a Latin key is plain text (`Sa` is not an IAST word). One treatment for every key Home draws:
 * the caption's signs, the row's and the brief's daśā lords, Coming up's paths and the States row (polish w2r #29: the
 * keys were untagged text in the UI face at 1 em).
 */
export function KeyRun({ text }: { text: string }): React.JSX.Element {
  return DEVA_LETTERS.test(text) ? <Nm mode="hi">{text}</Nm> : <>{text}</>
}

/**
 * Runs' width as `KeyRun` and `Nm` draw them: the whole line at `fs`, each Devanagari run widened to 1.1 em (base.css
 * I8). Measured whole, never run by run: the probe is SVG text, which drops a run's leading and trailing spaces.
 */
function runWidth(runs: readonly string[], fs: number, weight: 400 | 500 | 600 = 400): number {
  return runs.filter((r) => DEVA_LETTERS.test(r)).reduce((w, r) => w + measureText(r, 1.1 * fs, weight) - measureText(r, fs, weight), measureText(runs.join(''), fs, weight))
}

/**
 * The picture's two-line caption: `Lagna Pi 8°38′ · Moon Aq 6°28′` over `Sun Cp 24°10′ · D1 Rāśi, North`, each a
 * label before its key and degree. Its words are in three registers, the app's convention (polish, w2r #29), and the
 * library row (Library `LagnaLine`, `MoonLine`) and the palette's preview (CommandPalette `PreviewFacts`,
 * `PositionsGrid`) write each the same way in every label mode:
 * - the term `Lagna` in the label mode's script (`LagnaWord`: `लग्न` in Devanagari, as the chart header and the row);
 * - the keys `Moon` and `Sun`, English words in every mode, as the chart header's `Moon`; the sign keys and degrees
 *   after them are the label script's (`signAbbr`: `लग्न मी 8°38′ · Moon कुं 6°28′` in Devanagari, the preview's grid);
 * - the chart's name `D1 Rāśi` in IAST in every mode (`vargaTitle`, the palette preview's chart title), as panel titles
 *   keep their IAST (Panchanga `PanelTitle`).
 * test/ui/library-row.test.ts holds the three surfaces to the same words in each mode, so a change moves all three.
 * On an unknown birth time (W8) there is no Lagna; a Moon or Sun sign the engine marks indeterminate is written as the
 * birth date's signs in time order (`Cn/Le`), dotted grey and titled (`.vy`) as the Nakṣatra cell beside it and the
 * library row write what the birth time decides; a sign the engine finds the same all day is plain (it cannot vary).
 * Exported for test/ui/library-row.test.ts.
 */
export function BriefCaption({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const ind = (k: string): boolean => isIndeterminate(chart, k)
  const timeUnknown = chart.input.timeKnown === false
  const lagnaKnown = !ind('lagna')
  const moon = moonFacts(chart)
  const sun = sunSigns(chart)
  // A sign key in the label script (`KeyRun`: in Devanagari tagged sa-Deva in its face, as the term beside it).
  const pos = (p: { sign: number; degInSign: number }): React.JSX.Element => (
    <>
      <KeyRun text={signAbbr(p.sign, script)} /> <Deg value={p.degInSign} />
    </>
  )
  const signs = (xs: readonly number[]): React.JSX.Element => <KeyRun text={xs.map((x) => signAbbr(x, script)).join('/')} />
  return (
    <div className="bcap">
      {/* Two lines, each its own block (library.css `.bcap .bl`), so a line can give its dotted rule room (W18). */}
      <span className="bl">
        {lagnaKnown && (
          <>
            <span className="nw">
              <LagnaWord mode={mode} /> <span className="lg num">{pos(chart.lagna)}</span>
            </span>
            <span className="sep">·</span>
          </>
        )}
        <span className="nw">
          Moon{' '}
          {moon.signs.length > 1 ? (
            <b className="num vy" title={moonOverDayTitle(moon.signs.map((x) => signName(x, mode)))}>
              {signs(moon.signs)}
            </b>
          ) : (
            <b className="num">{timeUnknown ? signs(moon.signs) : pos(chart.bodies.Mo)}</b>
          )}
        </span>
      </span>
      <span className="bl">
        <span className="nw">
          Sun{' '}
          {!ind('bodies.Su.sign') ? (
            <b className="num">{timeUnknown ? signs([chart.bodies.Su.sign]) : pos(chart.bodies.Su)}</b>
          ) : sun.length > 1 ? (
            <b className="num vy" title={sunOverDayTitle(sun.map((x) => signName(x, mode)))}>
              {signs(sun)}
            </b>
          ) : (
            <b className="vy" title={SUN_SIGN_VARIES_TITLE}>
              varies
            </b>
          )}
        </span>
        <span className="sep">·</span>
        <span className="nw">{lagnaKnown ? <Txt>{`${vargaTitle('D1')}, ${STYLE_NAME[display.chartStyle]}`}</Txt> : 'birth time unknown'}</span>
      </span>
    </div>
  )
}

export function PrepBrief(props: {
  chart: ChartResult
  now: number
  childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined
  onOpen: () => void
  onContextMenu?: (e: React.MouseEvent) => void
}): React.JSX.Element {
  const { chart, now, childrenOf } = props
  const { display, mode } = useApp()
  const fontsGen = useFontsReady()
  const dpr = useDpr()
  const fit = useBriefEdge(chart, display, dpr, fontsGen)
  const briefRef = useRef<HTMLElement>(null)
  const rangeRung = useRangeRung(briefRef, chart, display, fontsGen)
  const tree = chart.dashas.vimshottari
  const zone = dashaZone(chart)
  const numerals = display.format.numerals
  /** A figure in the display's numerals (Settings › Numerals), as the dates and countdowns beside it. */
  const num = (x: string | number): string => toNumerals(String(x), numerals)
  const key = (k: DashaPeriod['key']): string => rulerKey('vimshottari', k, display)
  const vim = vimshottariState(chart, now, childrenOf)
  // A placeholder only while the running chain waits for its children (an expandDasha in flight), never for a level the
  // tree does not have.
  const pending = chainPending(vim, childrenOf)
  const next = vim.kind === 'running' && !pending ? briefNext(tree.periods, now, childrenOf) : null
  const lord = (p: PlanetId): string => pointAbbr(p, display)
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const ind = (k: string): boolean => isIndeterminate(chart, k)
  const moon = moonFacts(chart)
  const name = chart.input.name

  // ----- the head: "for today’s session" gives way whole when the name needs its room (the name then wraps, never cut)
  const headRef = useRef<HTMLDivElement>(null)
  const [tight, setTight] = useState(false)
  useLayoutEffect(() => {
    const head = headRef.current
    if (!head) return
    const check = (): void => {
      head.dataset.measure = ''
      const h2 = head.querySelector('h2')
      const over = !!h2 && (h2.scrollWidth > h2.clientWidth + 0.5 || head.scrollWidth > head.clientWidth + 0.5)
      delete head.dataset.measure
      setTight(over)
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(head)
    return () => ro.disconnect()
  }, [name, fontsGen])

  // ----- the Nakṣatra value: its short form (`UBha 2`) when the whole does not fit the column, never an ellipsis
  const kvRef = useRef<HTMLDListElement>(null)
  const [kvW, setKvW] = useState<number | null>(null)
  useLayoutEffect(() => {
    const dl = kvRef.current
    if (!dl) return
    const dd = (): HTMLElement | null => dl.querySelector('dd')
    const read = (): void => setKvW(dd()?.clientWidth ?? null)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(dl)
    return () => ro.disconnect()
  }, [])

  /** A period line's place, held while its periods load. */
  const hold = (lvl: Level): React.JSX.Element => (
    <div className="bline" key={lvl} aria-hidden="true">
      <span className="tag">{lvl}</span>
      <b />
      <span />
      <span />
      <div className="mbar" />
    </div>
  )
  const line = (lvl: Level, p: DashaPeriod): React.JSX.Element => {
    const left = timeLeft(now, p.endJdUt, zone, numerals)
    const f = elapsedFraction(p.startJdUt, p.endJdUt, now)
    return (
      <div className="bline" key={lvl}>
        <span className="tag">{lvl}</span>
        <b>
          <KeyRun text={key(p.key)} />
        </b>
        <span className="num t1">{dashaDate(p.endJdUt, zone, display)}</span>
        <span className="num t3" title={formatCountdown(now, p.endJdUt, zone, { numerals }).exact}>
          {left ?? ''}
        </span>
        <div className="mbar" role="meter" aria-label={`${lvl} elapsed`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={elapsedPercent(f)}>
          <i style={{ width: `${(f * 100).toFixed(1)}%` }} />
        </div>
      </div>
    )
  }
  /** A next-change row's place, held while the running chain's periods load. */
  const holdNext = (lvl: Level, i: number): React.JSX.Element => (
    <div className="bline nx" key={`n${i}`} aria-hidden="true">
      <span className="tag">{lvl}</span>
      <b />
      <span />
      <span />
    </div>
  )
  const nextRow = (e: DashaChange, i: number): React.JSX.Element => {
    const k = changeKey(e)
    const cd = changeCountdown(now, e.jd, zone, numerals)
    return (
      <div className="bline nx" key={`n${i}`}>
        <span className="tag">{e.lvl}</span>
        <b>{k !== undefined && <KeyRun text={key(k)} />}</b>
        <span className="num t1">{dashaDate(e.jd, zone, display)}</span>
        <span className="num t3" title={cd.exact}>
          {cd.text}
        </span>
      </div>
    )
  }
  /**
   * In place of a change the timeline does not reach: a footer under the rows (muted, over a hairline; not a row, so it
   * is not read as a change), saying that no period is computed after the timeline's end.
   */
  const endRow = (jd: number): React.JSX.Element => {
    const cd = changeCountdown(now, jd, zone, numerals)
    return (
      <div
        className="nx-end"
        key="end"
        title={`No Viṃśottarī period is computed after this date: the periods are computed through age ${num(chart.settings.dasha.dasha.maxAgeYears)} (Settings › Daśā systems › Generate up to age)`}
      >
        Periods computed to <span className="num">{dashaDate(jd, zone, display)}</span>
        <span className="sep">·</span>
        <span className="num" title={cd.exact}>
          {cd.text}
        </span>
      </div>
    )
  }

  // ----- Viṃśottarī: the running chain, or why there is none
  const vimBlock = ((): React.JSX.Element => {
    switch (vim.kind) {
      case 'none':
        return (
          <p className="bnote">
            <Txt>No Viṃśottarī period is computed for this moment.</Txt>
          </p>
        )
      case 'running':
        // As deep as the tree goes (MD, AD, PD): a level it has but whose periods have not come holds its place.
        return (
          <>
            {LEVELS.slice(0, vim.depth).map((lvl, i) => {
              const p = vim.chain[i]
              return p ? line(lvl, p) : pending ? hold(lvl) : null
            })}
            <div className="eyebrow nx-h">Next changes</div>
            {next ? (
              <>
                {next.changes.map(nextRow)}
                {next.end !== null && endRow(next.end)}
              </>
            ) : (
              <>
                {holdNext(LEVELS[vim.depth - 1] ?? 'MD', 0)}
                {holdNext(vim.depth > 1 ? 'AD' : 'MD', 1)}
              </>
            )}
          </>
        )
      case 'unknownTime': {
        const n = vim.candidates.length
        if (n === 0)
          return (
            <p className="bnote">
              <Txt>No Viṃśottarī: it is seeded from the Lagna, which depends on the birth time.</Txt>
            </p>
          )
        return (
          <>
            <p className="bnote">
              <Txt>
                {n === 1
                  ? 'Birth time unknown, so no running periods. The seed, the Moon’s nakṣatra at birth, is the same all day:'
                  : `Birth time unknown, so no running periods. The seed is the Moon’s nakṣatra at birth, one of ${num(n)} over the birth date:`}
              </Txt>
            </p>
            <ul className="bcands">
              {vim.candidates.map((c) => {
                const from = c.nakshatras.map((i) => nakshatraName(i, display)).join(', ')
                // The seed lord's years as the Daśā view's chooser writes them (`7 y`, model/dasha `lordYearsText`, the
                // one formatter of a lord's years), never the balance-like `7y 0m 0d` (QA U7b f2: read as the time left
                // at birth, which the engine says is unknown); under them, the engine's range for the first MD's end
                // (UT-6.3), as the chooser's "First mahādaśā ends" column.
                const span = c.md1EndEarliest !== null && c.md1EndLatest !== null ? [dashaDate(c.md1EndEarliest, zone, display), dashaDate(c.md1EndLatest, zone, display)] : null
                const ends = span ? `${span[0]} – ${span[1]}` : null
                const years = lordYearsText(c.years, numerals)
                return (
                  <li
                    key={`${String(c.seedLord)}${c.utWindow.start}`}
                    title={`${key(c.seedLord)} MD, ${num(c.years)} years, from ${from}${span ? `: the first MD ends between ${span[0]} and ${span[1]}, depending on the birth time` : ''}`}
                  >
                    <span className="tag">MD</span>
                    <b>
                      <KeyRun text={key(c.seedLord)} />
                    </b>
                    <span className="num t3">{years}</span>
                    <span className="t2">
                      from <Nm>{from}</Nm>
                    </span>
                    {ends !== null && rangeRung < RANGE_FORMS.length && (
                      <span className="brange t3">
                        {RANGE_FORMS[rangeRung]} <span className="num">{ends}</span>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )
      }
      case 'pastTimeline':
        // What ended is the computed timeline (dashas §1.5: periods until age `dasha.maxAgeYears`), never "a cycle".
        return (
          <p className="bnote">
            <Txt>{`The Viṃśottarī periods are computed through age ${num(vim.toAge)}; the last one ended on `}</Txt>
            <span className="num t1">{dashaDate(vim.jd, zone, display)}</span>.<span className="t3"> Set by Generate up to age, in Settings › Daśā systems.</span>
          </p>
        )
      case 'notBegun':
        return (
          <p className="bnote">
            <Txt>The chart is cast for a moment still to come: its Viṃśottarī begins on </Txt>
            <span className="num t1">{dashaDate(vim.jd, zone, display)}</span>.
          </p>
        )
    }
  })()

  // ----- birth pañcāṅga
  const P = chart.panchanga
  const civilWd = weekdayOf({ year: chart.input.dateTime.year, month: chart.input.dateTime.month, day: chart.input.dateTime.day })
  // A limb the engine flags (`panchanga.<limb>`): `varies over the day` under the shared varies mark, titled with the
  // limb (W16; model/library `limbOverDayTitle`), as the intake preview writes its flagged Tithi and as the Nakṣatra
  // beside it is marked. QA U7b r1q1: a plain grey `depends on the birth time`, the Daśā's wording, with no rule or title.
  const varies = (limb: BriefLimb): React.JSX.Element => (
    <span className="vy" title={limbOverDayTitle(limb)}>
      {LIMB_VARIES_TEXT}
    </span>
  )
  // No vāra: the birth's Vedic day has no sunrise at the place (SUNRISE_POLAR). Why, in the engine's words (W4: no fixed
  // renderer copy; planetFacts `polarEventText`, as the Overview's Vāra row writes it), and the civil weekday of the date
  // as entered, said as such, always in view: on one line where it has room (`Sat · civil · no sunrise at this place`),
  // else on two (`two`: the engine's clause in words, `no sunrise at this place`, over `Sat · civil`; library.css `.kv2
  // .lines2`, the value and its label spanning two rows of the list's pitch, in the column's spare height under Karaṇa,
  // so the brief keeps its one height). QA U7b f2: the narrow form left the weekday to the title alone at 1440 and 1280.
  // W15: a value never starts with `—` followed by words (`—` is the empty value), so the clause has no leading dash. The
  // title always holds the engine's whole sentence and the civil weekday. Measured as it is drawn, never an ellipsis.
  const polar = ((): { node: React.JSX.Element; title: string; two: boolean } | null => {
    if (P.vara !== null) return null
    const why = polarEventText(chart, 'sunrise')
    const wd = weekdayShort(civilWd)
    const civil = `The civil weekday is ${weekdayEnglish(civilWd)}.`
    const weekday = (
      <>
        {wd}
        <span className="t3"> · civil</span>
      </>
    )
    // Not expected (the engine raises the birth pañcāṅga's note whenever the day has no sunrise): the weekday alone.
    if (why === null) return { node: weekday, title: civil, two: false }
    void fontsGen
    const whole = kvW === null || measureText(`${wd} · civil · ${why.text}`, KV_FS, 400) <= kvW + 0.5
    return {
      node: whole ? (
        <>
          {wd}
          <span className="t3"> · civil · {why.text}</span>
        </>
      ) : (
        <>
          <span className="t3">{why.text}</span>
          <span>{weekday}</span>
        </>
      ),
      title: `${why.title} ${civil}`,
      two: !whole,
    }
  })()
  /** The Vāra's value on two lines (the polar night's narrow form), unless the birth time decides the vāra. */
  const varaTwo = !ind('panchanga.vara') && polar?.two === true
  const nk = ((): { node: React.JSX.Element; title: string } => {
    if (ind('panchanga.nakshatra') && moon.nakshatras.length > 1) {
      const names = moon.nakshatras.map((i) => nakshatraName(i, display))
      const all = names.join(' or ')
      // The birth date's nakṣatras are a stated day-range, true at every birth time on the date: written plain and titled
      // on the words, as the header, Library row, palette and inspector write them (shell/identity.ts, W8); the names in
      // their own script and tag (`nakshatraNameMode`: a Devanagari name style beside Latin labels is sa-Deva).
      const title = moonOverDayTitle(names)
      return {
        node: (
          <span title={title}>
            <Nm mode={nakshatraNameMode(display)}>{all}</Nm>
          </span>
        ),
        title,
      }
    }
    const style = (short: boolean): Pick<DisplaySettings, 'nakshatra' | 'labels'> => (short ? { nakshatra: { nameStyle: 'short' }, labels: display.labels } : display)
    const nm = (short: boolean): string => nakshatraName(P.nakshatra.index, style(short))
    const padaKnown = !ind('panchanga.nakshatra')
    // The pāda in the display's numerals (`Dhaniṣṭhā ४`), as the chart header writes it; or, when the birth time decides
    // it, `, pāda varies`, dotted and titled as the row, the header and the palette write it (QA U7b f2: the cell wrote
    // `Mūla · lord Ke`, the pāda dropped unmarked). Measured as it is drawn.
    const padaText = num(P.nakshatra.pada)
    const pada = padaKnown ? ` ${padaText}` : ', pāda varies'
    const lordKey = lord(P.nakshatra.lord)
    // Too long for the column: the lord goes first (it follows from the nakṣatra), then the name takes its short form;
    // the pāda (or `pāda varies`) always stays. The title holds the whole (`Āśleṣā, pāda 1, lord Mercury`: model/library
    // `padaClause`). Measured as drawn: a Devanagari name and lord at 1.1 em (`runWidth`).
    void fontsGen
    const fits = (runs: readonly string[]): boolean => kvW === null || runWidth(runs, KV_FS) <= kvW + 0.5
    const withLord = fits([nm(false), pada, ' · lord ', lordKey])
    const short = !withLord && !fits([nm(false), pada])
    return {
      node: (
        <>
          <Nm mode={nakshatraNameMode(style(short))}>{nm(short)}</Nm>
          {padaKnown ? (
            <>
              {' '}
              <span className="num">{padaText}</span>
            </>
          ) : (
            <>
              ,{' '}
              <span className="vy" title={PADA_VARIES_TITLE}>
                pāda varies
              </span>
            </>
          )}
          {withLord && (
            <span className="t3">
              {' · lord '}
              <KeyRun text={lordKey} />
            </span>
          )}
        </>
      ),
      title: `${nm(false)}${padaClause(padaKnown ? P.nakshatra.pada : null, numerals)}, lord ${pointEnglish(P.nakshatra.lord)}`,
    }
  })()

  // ----- States: each state decided by the engine's own key for it (W14; model/library `briefStates`), what may be gone
  // at another birth time left out, and the row says so
  const { combust, retro, yuddha, strong, ak, partial } = briefStates(chart, display)
  const names = (ps: readonly PlanetId[]): string => ps.map(pointEnglish).join(', ')
  // A state's mark as the planet table writes it (U3 StateTags): in Devanagari mode retrograde व, combust अ and the
  // ātmakāraka आत्म (the kāraka's own word less its कारक, as the planet table's Kāraka column has it); Yd in every mode.
  // Tagged as the planet table tags them (`langOf`: `sa-Deva`).
  const deva = script === 'hi'
  const mark = (latin: string, hi: string | null): React.JSX.Element =>
    deva && hi !== null ? (
      <span className="tag" aria-hidden="true">
        <span lang={langOf('hi')}>{hi}</span>
      </span>
    ) : (
      <span className="tag" aria-hidden="true">
        {latin}
      </span>
    )
  /** Keys for the eye (`KeyRun`, Devanagari tagged in its face), their English for a screen reader (as `Spoken`). */
  const spokenKeys = (ps: readonly PlanetId[], spoken: string, between = ', '): React.JSX.Element => (
    <span>
      <span aria-hidden="true">
        {ps.map((p, i) => (
          <Fragment key={p}>
            {i > 0 && between}
            <KeyRun text={lord(p)} />
          </Fragment>
        ))}
      </span>
      <SrText>{spoken}</SrText>
    </span>
  )
  const states: React.JSX.Element[] = []
  if (combust.length)
    states.push(
      <span className="st-i" key="c" title={`Combust: ${names(combust)}`}>
        {mark('C', markerText('combust', 'hi'))}
        {spokenKeys(combust, `Combust: ${names(combust)}`)}
      </span>,
    )
  if (retro.length)
    states.push(
      <span className="st-i" key="r" title={`Retrograde: ${names(retro)}`}>
        {mark('R', markerText('retro', 'hi'))}
        {spokenKeys(retro, `Retrograde: ${names(retro)}`)}
      </span>,
    )
  for (const y of yuddha) {
    const lost = y.winner === y.a ? y.b : y.a
    states.push(
      <span className="st-i" key={`y${y.a}${y.b}`} title={`Graha yuddha (planetary war): ${pointEnglish(y.winner)} won over ${pointEnglish(lost)}`}>
        {mark('Yd', null)}
        {spokenKeys([y.winner, lost], `Graha yuddha: ${pointEnglish(y.winner)} won over ${pointEnglish(lost)}`, ' won over ')}
      </span>,
    )
  }
  for (const { p, k } of strong) {
    const d = dignityLabel(k, mode)
    states.push(
      <span className="st-i" key={`d${p}`}>
        {spokenKeys([p], pointEnglish(p))}{' '}
        <Nm className="t2" title={dignityLabel(k, 'en')?.full}>
          {d?.full ?? ''}
        </Nm>
      </span>,
    )
  }
  if (ak)
    states.push(
      <span className="st-i" key="ak" title={`Ātmakāraka: ${pointEnglish(ak)}`}>
        {mark('AK', karakaLabel('AK', 'hi').replace(/कारक$/u, ''))}
        {spokenKeys([ak], `Ātmakāraka: ${pointEnglish(ak)}`)}
      </span>,
    )

  const lagnaKnown = !ind('lagna')
  // The picture's box (`--brief-pic`, library.css: the drawn edge and the pad each side, 204 at the floor) and, for a
  // chart drawn above the floor (`useBriefEdge`), the picture column's insets that make its room (`briefColumn`): the
  // brief keeps its one height for every XS picture; the column is as wide as the box.
  const picBox: CSSProperties | undefined = lagnaKnown && fit.edge !== BRIEF_EDGE ? columnVars(fit.edge + 2 * BRIEF_PAD) : undefined
  return (
    <section ref={briefRef} className="brief" aria-labelledby="brief-h" onContextMenu={props.onContextMenu} style={picBox}>
      <div className="bchart">
        {lagnaKnown ? (
          // A picture: the caption and the sections beside it say what it shows; nothing in it takes focus. Mounted
          // afresh at each rung, so it is drawn at its edge from its first frame (never at the last rung's, then grown).
          <div className="bpic" aria-hidden="true" inert>
            <ChartView key={fit.edge} chart={chart} varga="D1" chartId="home-brief" title={vargaTitle('D1')} compact size={fit.edge} fitEdge={fit.edge} onFit={fit.onFit} />
          </div>
        ) : (
          <NoPicture glyph="clockOff" title="Birth time unknown" sub="no Lagna or houses to draw" />
        )}
        <BriefCaption chart={chart} />
      </div>
      <div className="bbody">
        <div className={`bhead${tight ? ' tight' : ''}`} ref={headRef}>
          <h2 id="brief-h" title={`Prep brief · ${name}`}>
            Prep brief · <span className="bname">{name}</span>
          </h2>
          <span className="t3 bfor">for today’s session</span>
          <span className="grow" />
          <button type="button" className="lbtn outline sm" onClick={props.onOpen} title={`Open ${name}`}>
            Open chart
            <Keys chord="enter" />
          </button>
        </div>
        <div className="bsec">
          <div className="eyebrow">
            <Txt>{vim.kind === 'running' ? 'Viṃśottarī now · ends' : 'Viṃśottarī'}</Txt>
          </div>
          {vimBlock}
        </div>
        <div className="bsec">
          <div className="eyebrow">
            <Txt>Birth pañcāṅga</Txt>
          </div>
          <dl className="kv2" ref={kvRef}>
            <dt className={varaTwo ? 'lines2' : undefined}>
              <Nm mode="iast">Vāra</Nm>
            </dt>
            <dd className={varaTwo ? 'lines2' : undefined}>
              {ind('panchanga.vara') ? (
                varies('vāra')
              ) : P.vara ? (
                <>
                  <Nm>{varaLabel(P.vara.index, mode)}</Nm>
                  {P.vara.differsFromCivil && <span className="t3"> · before sunrise</span>}
                </>
              ) : (
                polar && (
                  <span title={polar.title} data-polar="">
                    {polar.node}
                  </span>
                )
              )}
            </dd>
            <dt>
              <Nm mode="iast">Tithi</Nm>
            </dt>
            <dd>{ind('panchanga.tithi') ? varies('tithi') : <Nm>{tithiLabel(P.tithi.index + 1, mode)}</Nm>}</dd>
            <dt>
              <Nm mode="iast">Nakṣatra</Nm>
            </dt>
            <dd title={nk.title}>{nk.node}</dd>
            <dt>
              <Nm mode="iast">Yoga</Nm>
            </dt>
            <dd>{ind('panchanga.yoga') ? varies('yoga') : <Nm>{yogaLabel(P.yoga.index, mode)}</Nm>}</dd>
            <dt>
              <Nm mode="iast">Karaṇa</Nm>
            </dt>
            <dd>{ind('panchanga.karana') ? varies('karaṇa') : <Nm>{karanaLabel(P.karana.name, mode)}</Nm>}</dd>
          </dl>
        </div>
        <div className="bsec states-sec">
          <div className="eyebrow">States</div>
          <div className="states">
            {states.length ? states : !partial && <span className="t3">None of note</span>}
            {partial && <span className="t3">{states.length ? 'others depend on the birth time' : 'They depend on the birth time'}</span>}
          </div>
        </div>
      </div>
    </section>
  )
}
