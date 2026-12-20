/**
 * The blocks of a day pañcāṅga shared by the Home Today panel and the Pañcāṅga view (DESIGN §5 Today; plan-redesign
 * §3.4): the limb list (Horā, Tithi, Nakṣatra, Yoga, Karaṇa, each with its end time and "ends"), the kāla grid, the
 * choghaḍiyā header and the calendar lines. Every value is the engine's day record (D24); these are lookups (the
 * element holding now, the next in the list, the previous end) and formatting.
 *
 * An end past midnight reads on the day's own clock as `04:13 +1d`; the full date and zone are in `title`. A field the
 * record does not carry is absent, never guessed.
 */
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { formatClock, formatCountdown, toNumerals, wallDateAt, wallMs, wallPartsOfWallMs, type Numerals } from '@shared/format'
import type { ChartResult, ChartWarning, DayPanchanga, DisplaySettings, SevenPlanetId } from '@shared/types'
import { Badge } from './ui'
import { Icon } from './Icon'
import { eraName } from './planetFacts'
import { useFontsReady } from '../measure'
import { plural } from '../model/format'
import { masaLabel, pointAbbr, sanskritMode, signAbbr, signName, varaLabel, weekdayEnglish, yogaLabel, type LabelMode } from '../model/names'
import {
  ADHIKA_TITLE,
  ADHIKA_WORD,
  AYANA_SYSTEM_WORDS,
  BHADRA_WORD,
  KSHAYA_MONTH_WORD,
  KSHAYA_WORD,
  LIMB_WORDS,
  MASA_SYSTEM_WORDS,
  MONTH_NAMES,
  PAKSHA_WORD,
  RITU_SYSTEM_WORDS,
  SANKRANTI_WORD,
  VRDDHI_WORD,
  qual,
  ayanaName,
  choghadiyaName,
  connectivesOf,
  currentOf,
  dayClock,
  dayFlags,
  dateSunriseOf,
  dayHolds,
  dayNoteText,
  kshayaMonthTitle,
  spanLength,
  karanaParts,
  langOf,
  termLang,
  nakshatraDeva,
  nakshatraLabel,
  nearBoundaryWords,
  noteRuns,
  pakshaName,
  rituName,
  spanAt,
  stripGloss,
  spanDash,
  sunriseWords,
  tithiOwnName,
  varaLineName,
  yogaDeva,
  type Connectives,
  type DayFlag,
} from '../model/panchangaDay'
import { formatOffset, jdToMs, wallParts, zoneAbbr, type ZoneSpec } from '../model/time'
import { KALA_NAMES, clockOpts, horaLordName, useWidth } from './DayScroll'
import { eventJd } from './PanchangaBlock'
import { curly } from '../shell/defaultsText'
import { messageNumerals } from '../shell/warningText'
import { karanaLabel } from '../model/names'

/** Everything a day block reads: the record, now (only when the day holds it), its clock and the label mode. */
export interface DayCtx {
  p: DayPanchanga
  /**
   * Now when the record is the day holding it (`dayHolds`: its window W.start ≤ now < W.end, panchanga §15.0.3, ended at
   * the date's sunrise on §15.14's second-branch record), else null. On a date with no sunrise of its own W runs local
   * mean midnight to local mean midnight, and on a day without a next sunrise from the sunrise for a day (U5 f3: a
   * sunrise-to-next-sunrise test left both without now, so Home named elements that had ended as the current ones and
   * dropped the Horā row and the choghaḍiyā's now).
   */
  now: number | null
  /**
   * `now` is a view instant other than the clock's (the Pañcāṅga view's dial moved it): the companion says `at the
   * instant`, never `now` (IN-orrery §5). Absent: the clock's now.
   */
  atInstant?: boolean
  zone: ZoneSpec
  /** `IST`, else `UTC+05:30`. */
  zoneName: string
  mode: LabelMode
  d: DisplaySettings
  /** `panchanga.masa.display`: which month the one-line calendar names. */
  masaShow: 'both' | 'amanta' | 'purnimanta'
}

export function dayCtx(p: DayPanchanga, nowRaw: number, zone: ZoneSpec, mode: LabelMode, d: DisplaySettings, masaShow: DayCtx['masaShow'], atInstant = false): DayCtx {
  const sr = p.sun.sunrise
  const now = dayHolds(p, nowRaw) ? nowRaw : null
  const at = now ?? sr ?? nowRaw
  const zoneName = zoneAbbr(at, zone, p.place.countryCode, p.civilOffset.minutes) ?? toNumerals(formatOffset(p.civilOffset.minutes), d.format.numerals)
  return { p, now, atInstant, zone, zoneName, mode, d, masaShow }
}

/**
 * The day record with the chart's own instant read as the inspector and the header read it (U5 f1 item 5): every
 * instant of the record equal to `time.jdUt` (to the millisecond the clocks read) becomes the instant of the chart's UTC
 * echo (`eventJd`, components/PanchangaBlock), and every other instant stays as the engine gives it (display §9.6.0;
 * §9.6.5 item 6: no view-level ΔUT1 correction). Only the chart's own birth day can hold that instant: under the
 * sunrise anchor of an unknown time it is the day's sunrise (`unknownTime.workingJdUt`), which the Pañcāṅga view's
 * Sunrise row, vāra line, scroll and strips then name in the minute the inspector names (Chennai 2002-11-17: 06:12,
 * where the UT1 instant read as UTC is 06:11). The record is otherwise unchanged; nothing is recomputed.
 */
export function withChartInstant(p: DayPanchanga, time: Pick<ChartResult['time'], 'jdUt' | 'utcIso'>): DayPanchanga {
  const key = jdToMs(time.jdUt)
  let hit = false
  const walk = (v: unknown): unknown => {
    if (typeof v === 'number') {
      if (!Number.isFinite(v) || jdToMs(v) !== key) return v
      hit = true
      return eventJd(v, time)
    }
    if (Array.isArray(v)) return v.map(walk)
    if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  const out = walk(p) as DayPanchanga
  return hit ? out : p
}

/**
 * A count, a year or any other figure in the chosen numerals (display §4.4; U5 q1: the years, the pāda and the horā count
 * stayed Latin beside Devanagari times).
 */
export const fig = (v: number | string, d: Pick<DisplaySettings, 'format'>): string => toNumerals(String(v), d.format.numerals)

/**
 * `Monday, 7 December 2026` for a civil date "YYYY-MM-DD" (the weekday of the civil date, a calendar lookup), its day and
 * year in the chosen numerals (U5 q1: under Devanagari numerals the heading kept Latin digits beside Devanagari times).
 */
export function longCivilDate(date: string, numerals: Numerals): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return date
  const t = new Date(Date.UTC(2000, Number(m[2]) - 1, Number(m[3])))
  t.setUTCFullYear(Number(m[1]))
  return `${weekdayEnglish(t.getUTCDay())}, ${toNumerals(String(Number(m[3])), numerals)} ${MONTH_NAMES[Number(m[2]) - 1] ?? ''} ${toNumerals(String(Number(m[1])), numerals)}`
}

/** `Tuesday, 8 December 2026, 04:13 IST`: the full instant for a `title`. */
export function longInstant(jd: number, c: Pick<DayCtx, 'zone' | 'zoneName' | 'd' | 'p'>): string {
  const w = wallParts(jd, c.zone)
  const date = `${String(w.year).padStart(4, '0')}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`
  const t = dayClock(jd, c.zone, date, clockOpts(c.d))
  return `${longCivilDate(date, c.d.format.numerals)}, ${t.time} ${c.zoneName}`
}

/**
 * The wall clock at an instant in the day's zone (no day suffix): the now chip. On the day scroll's rule (`dayClock`:
 * the nearest millisecond, display §9.6.0), so the chip and the scroll's now label always name one minute (U5 q1: at
 * 00:40:00 the chip read `00:39` beside the label's `00:40`, `wallParts` still flooring IANA instants a millisecond early).
 */
export function wallClock(jd: number, c: DayCtx): string {
  return formatClock(wallPartsOfWallMs(wallMs(jd, c.zone)), { clock: c.d.format.clock, numerals: c.d.format.numerals })
}

/** A time on the day's clock: `04:13 +1d` (the suffix quieter), the full instant in `title`. */
export function At({ jd, c, bold = true }: { jd: number; c: DayCtx; bold?: boolean }): React.JSX.Element {
  const t = dayClock(jd, c.zone, c.p.date, clockOpts(c.d))
  const body = (
    <>
      {t.time}
      {t.plus && <span className="plus"> {t.plus}</span>}
    </>
  )
  return bold ? (
    <b className="num" title={longInstant(jd, c)}>
      {body}
    </b>
  ) : (
    <span className="num" title={longInstant(jd, c)}>
      {body}
    </span>
  )
}

/**
 * A span on the day's clock, `05:10–06:58`; each end keeps its own day offset (`05:59 +1d – 07:47 +1d` on the next date,
 * `23:35 – 00:26 +1d` across midnight, `19:00 −1d – 06:32` from the date before), inside its own `At` element, so it
 * reads, wraps and is titled with that time; with an offset the dash is spaced (`spanDash`). Each end's full instant is
 * in its `title`. (U5 f4: an offset shared by both ends was written once, after the span, and read as the end's alone.)
 */
export function AtSpan({ s, c, bold = false }: { s: { start: number; end: number }; c: DayCtx; bold?: boolean }): React.JSX.Element {
  const o = clockOpts(c.d)
  const dash = spanDash(dayClock(s.start, c.zone, c.p.date, o), dayClock(s.end, c.zone, c.p.date, o))
  return (
    <span className="num atspan">
      <At jd={s.start} c={c} bold={bold} />
      {dash}
      <At jd={s.end} c={c} bold={bold} />
    </span>
  )
}

/**
 * A day or night length (`spanLength`): the true span truncated to the minute, the exact span to the second in its
 * title, so `day 11h 15m` under sunrise 06:22 and sunset 17:38 is the span itself (06:22:52 → 17:38:23).
 */
export function SpanLength({ a, b, c, what }: { a: number; b: number; c: Pick<DayCtx, 'd'>; what: string }): React.JSX.Element {
  const s = spanLength(a, b, c.d.format.numerals, what)
  return (
    <b className="num" title={s.title}>
      {s.text}
    </b>
  )
}

/**
 * The day's or the night's length as the record has it (panchanga §15.13 dinamāna, rātrimāna): the span between its two
 * events, else `not computed` (muted) where the record does not compute it (§15.0.2 `flags.unavailable`: a partly polar
 * day keeps its day length and has no night length without a next sunrise). The Pañcāṅga Sun panel's `Day · night`
 * row and the Today panel's `Sunset · day · night` line write both halves through this one path (U5 f2 item 2: both
 * dropped the computed day length, and Home its sunset, on a day without a next sunrise).
 */
export function HalfLength({ c, half }: { c: Pick<DayCtx, 'p' | 'd'>; half: 'day' | 'night' }): React.JSX.Element {
  const { sunrise, sunset, nextSunrise } = c.p.sun
  const [a, b] = half === 'day' ? [sunrise, sunset] : [sunset, nextSunrise]
  const off = c.p.flags.unavailable?.includes(half === 'day' ? 'dinamana' : 'ratrimana') ?? false
  return a !== null && b !== null && !off ? <SpanLength a={a} b={b} c={c} what={half === 'day' ? 'Sunrise to sunset' : 'Sunset to next sunrise'} /> : <span className="t3">not computed</span>
}

/**
 * The one separator (the prototype's `.sep`: `·` in text-4 with 6 px each side). It is written straight after the item
 * it follows, so no line can start with it; the zero-width space after it is where a line may break. Hidden from
 * assistive technology, as the head's separators: the items read as a list without a spoken dot.
 */
export function Sep(): React.JSX.Element {
  return (
    <>
      <span className="sep" aria-hidden="true">
        ·
      </span>
      {'\u200b'}
    </>
  )
}

/** A Sanskrit word's language in the label mode (`termLang`: `sa-Latn` in English too); a graha's or weekday's name takes `langOf`. */
const sa = termLang

/** A qualifier word in the label mode (`south`, `चैत्रादि`, `from Makara saṃkrānti`), quiet (text-3) by default. */
export function QualWord({ q, quiet = true }: { q: { text: string; lang: string | undefined }; quiet?: boolean }): React.JSX.Element {
  return (
    <span className={quiet ? 't3' : undefined} lang={q.lang}>
      {q.text}
    </span>
  )
}

/**
 * A Sanskrit name in the label mode, with its Devanagari gloss in IAST mode (DESIGN §5: `Viśākhā विशाखा`); `sa`
 * (`sa-Latn` in English too).
 */
function Named({ text, deva, mode }: { text: string; deva?: string; mode: LabelMode }): React.JSX.Element {
  return (
    <>
      <span lang={sa(mode)}>{text}</span>
      {deva && mode === 'iast' && (
        <span className="deva-gloss" lang="sa-Deva">
          {deva}
        </span>
      )}
    </>
  )
}

/**
 * An outlined word chip (DESIGN §5 `.ltag`): `Bhadrā`, `Kṣaya`, `Vṛddhi`, `adhika`. `lang` is the word's own language:
 * the label mode's for a Sanskrit word (`langOf`), none for an English one such as `near sunrise`.
 */
export function Ltag({ children, title, tone, lang }: { children: ReactNode; title: string; tone?: 'caution'; lang?: string }): React.JSX.Element {
  return (
    <span className={`ltag${tone ? ` ${tone}` : ''}`} title={title} lang={lang}>
      {children}
    </span>
  )
}

/**
 * The word chips of a day-list element, side by side: Bhadrā (the Viṣṭi karaṇa), Kṣaya (a tithi, nakṣatra or yoga
 * that holds no sunrise; never a karaṇa, panchanga §15.13) and Vṛddhi (the current tithi, nakṣatra or yoga holds this
 * sunrise and the next). Every chip takes this one path, so each keeps a word space from the ink before it (U5 q1: the Vṛddhi
 * chip, written beside the name without one, touched the Devanagari gloss at 0 px).
 */
function ElemTags({ mode, kshaya, bhadra = false, vrddhi = false, name, limb }: { mode: LabelMode; kshaya: boolean; bhadra?: boolean; vrddhi?: boolean; name: string; limb: string }): React.JSX.Element | null {
  if (!kshaya && !bhadra && !vrddhi) return null
  return (
    <>
      {bhadra && (
        <>
          {' '}
          <Ltag lang={sa(mode)} title="The Viṣṭi karaṇa is Bhadrā">
            {BHADRA_WORD[mode]}
          </Ltag>
        </>
      )}
      {kshaya && (
        <>
          {' '}
          <Ltag lang={termLang(mode)} title={`${name} begins after sunrise and ends before the next: no sunrise holds it (kṣaya ${limb})`}>
            {KSHAYA_WORD[mode]}
          </Ltag>
        </>
      )}
      {vrddhi && (
        <>
          {' '}
          <Ltag lang={termLang(mode)} title={`${name} holds this sunrise and the next (vṛddhi ${limb})`}>
            {VRDDHI_WORD[mode]}
          </Ltag>
        </>
      )}
    </>
  )
}

/** The language of a graha or rāśi code in the display's script: a Devanagari code (`गु`, `मक`) is Sanskrit, `sa-Deva`. */
function codeLang(d: DisplaySettings): string | undefined {
  return d.labels.script === 'hi' ? 'sa-Deva' : undefined
}

/** A graha's code (`Ju`, `गु`), tagged in Devanagari (U5 w2r #9: no Devanagari run without its `lang`). */
function Code({ g, c }: { g: Parameters<typeof pointAbbr>[0]; c: Pick<DayCtx, 'd'> }): React.JSX.Element {
  return <span lang={codeLang(c.d)}>{pointAbbr(g, c.d)}</span>
}

/**
 * A muted connective with its time: `since 07:04` / `until 05:55 +1d`. Connectives are English in every label mode
 * (cohesion #5, U5 w2r #6): the Devanagari mode changes only the script of Sanskrit names and terms.
 */
export function TimeWord({ c, jd, word, w, bold = false }: { c: DayCtx; jd: number; word: 'since' | 'until'; w: Connectives; bold?: boolean }): React.JSX.Element {
  return (
    <>
      <span className="t3">{w[word]}</span> <At jd={jd} c={c} bold={bold} />
    </>
  )
}

/** The muted `then` (English in every label mode). */
export function ThenWord({ w }: { w: Connectives }): React.JSX.Element {
  return <span className="t3">{w.then}</span>
}

/** `since 07:04` (English in every label mode). */
function Since({ c, jd, w }: { c: DayCtx; jd: number; w: Connectives }): React.JSX.Element {
  return (
    <>
      {w.since} <At jd={jd} c={c} />
    </>
  )
}

/** The limbs with a ring on the Pañcāṅga Orrery. */
export type RingLimb = 'tithi' | 'nakshatra' | 'yoga' | 'karana'
/** A cell of an Orrery ring as the limb list names it. */
export interface LimbCell {
  limb: RingLimb
  index: number
}
/**
 * The Orrery's marks on the limb list: the cell hovered on the dial (REVEAL), the ring its keys focus, and the selected
 * cell (IN-orrery §5, ruling C70); with `onSelect`, each ring row's key is a button that selects the row's element.
 */
export interface LimbMarks {
  link: LimbCell | null
  focus: RingLimb | null
  sel: LimbCell | null
  onSelect?: (l: LimbCell | null) => void
}

/**
 * One row of the limb list. A limb with a ring on the Pañcāṅga Orrery names it and the element shown (`data-limb`,
 * `data-index`, 0-based), so the dial's cell and this row link both ways (T-LINK) and T-EQ reads the same element.
 * Where the Orrery selects, the row's key is a toggle button (in the Tab order; Enter or a click selects the element's
 * cell on the dial, again clears it, Escape clears it), pressed while the element is the selected cell, and marked as
 * the row is (`data-linked`, `data-selected`).
 */
function Limb({ k, main, next, end, endWord = 'ends', limb, index, mark }: { k: ReactNode; main: ReactNode; next?: ReactNode; end: ReactNode; endWord?: string; limb?: RingLimb; index?: number; mark?: LimbMarks }): React.JSX.Element {
  const on = (l: LimbCell | null | undefined): boolean => limb !== undefined && l?.limb === limb && l.index === index
  const rv = on(mark?.link)
  const fx = limb !== undefined && mark?.focus === limb
  const sel = on(mark?.sel)
  const onSelect = mark?.onSelect
  return (
    <div className={`limb${rv ? ' rv' : ''}${fx ? ' fx' : ''}${sel ? ' sel' : ''}`} role="listitem" data-limb={limb} data-index={index} data-selected={sel ? '' : undefined}>
      <span className="k">
        {onSelect && limb !== undefined && index !== undefined ? (
          <button
            type="button"
            className="limb-k"
            aria-pressed={sel}
            title="Select its cell on the dial (Enter)"
            data-linked={rv ? '' : undefined}
            data-selected={sel ? '' : undefined}
            onClick={() => onSelect(sel ? null : { limb, index })}
            onKeyDown={(e) => {
              if (e.key !== 'Escape' || !mark?.sel) return
              e.preventDefault()
              e.stopPropagation()
              onSelect(null)
            }}
          >
            {k}
          </button>
        ) : (
          k
        )}
      </span>
      <div className="v">
        <div className="main">{main}</div>
        {next && <div className="next">{next}</div>}
      </div>
      <div className="end">
        {end}
        {endWord && <span>{endWord}</span>}
      </div>
    </div>
  )
}

/** A tithi's name as the limb list writes it: `Śukla Caturdaśī`, or `Pūrṇimā` / `Amāvāsyā` alone. */
function tithiText(t: DayPanchanga['tithi'][number], mode: LabelMode): string {
  const t1 = t.index + 1
  const own = tithiOwnName(t1, mode)
  return t1 === 15 || t1 === 30 ? own : `${pakshaName(t.paksha, mode)} ${own}`
}

/**
 * The limb list (DESIGN §5 Today). The Horā row shows only while the day holds now. Every tithi, nakṣatra and yoga the
 * record marks kṣaya carries the word wherever it is named (the current element and "then …"); a karaṇa carries only
 * Bhadrā, on the Viṣṭi karaṇa (panchanga §15.13: karaṇas are never kṣaya); the udaya tithi, nakṣatra and yoga carry
 * Vṛddhi when the record says so.
 */
export function DayLimbs({ c, withHora = true, withVara = false, mark, fixedEnds = false }: { c: DayCtx; withHora?: boolean; withVara?: boolean; mark?: LimbMarks; fixedEnds?: boolean }): React.JSX.Element {
  const { p, now, mode } = c
  const w = connectivesOf(mode)
  const rows: React.JSX.Element[] = []
  const hi = now !== null ? spanAt(p.horas, now) : -1
  if (withHora && hi >= 0) {
    const h = p.horas[hi]!
    const nx = p.horas[hi + 1]
    rows.push(
      <Limb
        key="hora"
        k={<span lang="sa-Latn">Horā</span>}
        main={
          <>
            <b lang={codeLang(c.d)}>{pointAbbr(h.lord, c.d)}</b> <span lang={langOf(mode)}>{horaLordName(h.lord, mode)}</span>{' '}
            <span className="t3 sm num">
              {fig(hi + 1, c.d)} {w.of} {fig(p.horas.length, c.d)}
            </span>
          </>
        }
        next={
          <>
            {nx && (
              <>
                {w.then} <Code g={nx.lord} c={c} />
              </>
            )}
            {nx && p.vara && <Sep />}
            {p.vara && (
              <>
                <span lang={w.termLang}>{w.vara}</span> {w.lord} <Code g={p.vara.lord as SevenPlanetId} c={c} />
              </>
            )}
          </>
        }
        end={<At jd={h.end} c={c} />}
      />,
    )
  }
  const ti = currentOf(p.tithi, now)
  if (ti) {
    const t1 = ti.item.index + 1
    const nx = p.tithi[ti.index + 1]
    const name = tithiText(ti.item, mode)
    rows.push(
      <Limb
        key="tithi"
        limb="tithi"
        index={ti.item.index}
        mark={mark}
        k={<span lang="sa-Latn">Tithi</span>}
        main={
          <>
            <Named text={name} deva={tithiOwnName(t1, 'hi')} mode={mode} />
            <ElemTags mode={mode} kshaya={ti.item.kshaya} vrddhi={ti.index === 0 && p.tithiVriddhi} name={name} limb="tithi" />
          </>
        }
        next={nx && (
          <span className="nowrap">
            {w.then} <Named text={tithiOwnName(nx.index + 1, mode)} mode={mode} />
            <ElemTags mode={mode} kshaya={nx.kshaya} name={tithiText(nx, mode)} limb="tithi" />
          </span>
        )}
        end={<At jd={ti.item.end} c={c} />}
      />,
    )
  }
  if (withVara && p.vara) {
    const v = p.vara
    rows.push(
      <Limb
        key="vara"
        k={<span lang="sa-Latn">Vāra</span>}
        // The vāra's Sanskrit name in every label mode, as the vāra line over the list writes it and as every other limb
        // keeps its own (U5 q1: English mode wrote `Saturday` here under the line's `Śanivāra`, the weekday named two
        // ways on one screen): IAST in English mode too.
        main={<Named text={varaLabel(v.index, sanskritMode(mode))} deva={varaLabel(v.index, 'hi')} mode={mode} />}
        next={
          <>
            {/* The civil weekday beside an IAST name (IAST and English modes); in Devanagari the name is the weekday's
                own (शनिवार), and an English word would mix scripts on the line (U5 cf2 #21). */}
            {mode !== 'hi' && (
              <>
                {weekdayEnglish(v.index)}
                <Sep />
              </>
            )}
            {w.lord} <Code g={v.lord} c={c} />
          </>
        }
        // The vāra ends at the next sunrise. Without one the end column says so in the Sun panel's words (`Next sunrise
        // none`), muted on the time's line with no `ends` under it, never a bare dash (U5 f2 item 1).
        end={p.sun.nextSunrise !== null ? <At jd={p.sun.nextSunrise} c={c} /> : <span className="end-none">no next sunrise</span>}
        endWord={p.sun.nextSunrise !== null ? 'ends' : ''}
      />,
    )
  }
  const na = currentOf(p.nakshatra, now)
  if (na) {
    const n = na.item
    const at = now ?? p.sun.sunrise
    const padaIdx = at === null ? -1 : n.padaEnds.findIndex((e) => at < e)
    const pada = padaIdx + 1
    // Pada 1 began with the nakṣatra itself; a later pada with the end of the one before it.
    const since = pada === 1 ? n.start : pada > 1 ? (n.padaEnds[pada - 2] ?? null) : null
    const nx = p.nakshatra[na.index + 1]
    const name = nakshatraLabel(n.index, mode)
    rows.push(
      <Limb
        key="nak"
        limb="nakshatra"
        index={na.item.index}
        mark={mark}
        k={<span lang="sa-Latn">Nakṣatra</span>}
        main={
          <>
            <Named text={name} deva={nakshatraDeva(n.index)} mode={mode} />
            <ElemTags mode={mode} kshaya={n.kshaya} vrddhi={na.index === 0 && p.nakshatraVriddhi} name={name} limb="nakṣatra" />
            <span className="dp-lord">
              <Sep />
              <span className="nowrap">
                {w.lord} <Code g={n.lord} c={c} />
              </span>
            </span>
          </>
        }
        next={
          // Each item of the line holds together and the line breaks only after a separator (U5 f3: in the 404 px
          // Home column `then Mṛgaśirā` broke between its words, `then` ending the line).
          <>
            {pada > 0 && (
              <span className="nowrap">
                <span lang={w.termLang}>{w.pada}</span> {fig(pada, c.d)}
                {now === null && <> {w.atSunrise}</>}
                {since !== null && (
                  <>
                    {now === null ? ', ' : ' '}
                    <Since c={c} jd={since} w={w} />
                  </>
                )}
              </span>
            )}
            {pada > 0 && nx && <Sep />}
            {nx && (
              <span className="nowrap">
                {w.then} <Named text={nakshatraLabel(nx.index, mode)} mode={mode} />
                <ElemTags mode={mode} kshaya={nx.kshaya} name={nakshatraLabel(nx.index, mode)} limb="nakṣatra" />
              </span>
            )}
          </>
        }
        end={<At jd={n.end} c={c} />}
      />,
    )
  }
  const yo = currentOf(p.yoga, now)
  if (yo) {
    const prev = yo.index > 0 ? p.yoga[yo.index - 1] : undefined
    const nx = p.yoga[yo.index + 1]
    const name = yogaLabel(yo.item.index, mode)
    // "X ended 07:46" once a yoga has ended today (the prototype); the next one is named when nothing ended yet, and
    // always when it is kṣaya (otherwise a kṣaya yoga would go unnamed on Home).
    const thenShown = nx && (!prev || nx.kshaya)
    rows.push(
      <Limb
        key="yoga"
        limb="yoga"
        index={yo.item.index}
        mark={mark}
        k={<span lang="sa-Latn">Yoga</span>}
        main={
          <>
            <Named text={name} deva={yogaDeva(yo.item.index)} mode={mode} />
            <ElemTags mode={mode} kshaya={yo.item.kshaya} vrddhi={yo.index === 0 && p.yogaVriddhi} name={name} limb="yoga" />
          </>
        }
        next={
          (prev || thenShown) && (
            <>
              {prev && (
                <span className="nowrap">
                  <Named text={yogaLabel(prev.index, mode)} mode={mode} /> {w.ended} <At jd={prev.end} c={c} />
                </span>
              )}
              {prev && thenShown && <Sep />}
              {thenShown && nx && (
                <span className="nowrap">
                  {w.then} <Named text={yogaLabel(nx.index, mode)} mode={mode} />
                  <ElemTags mode={mode} kshaya={nx.kshaya} name={yogaLabel(nx.index, mode)} limb="yoga" />
                </span>
              )}
            </>
          )
        }
        end={<At jd={yo.item.end} c={c} />}
      />,
    )
  }
  const ka = currentOf(p.karana, now)
  if (ka) {
    const k = karanaParts(ka.item.name, mode)
    const n1 = p.karana[ka.index + 1]
    const n2 = p.karana[ka.index + 2]
    // A karaṇa carries Bhadrā (the Viṣṭi karaṇa) and never Kṣaya: no almanac tags a karaṇa kṣaya, and the position
    // rule would fire almost every day (panchanga §15.13, decision 5), whatever the record's flag says.
    const tagsOf = (x: (typeof p.karana)[number]): React.JSX.Element => {
      const kp = karanaParts(x.name, mode)
      return <ElemTags mode={mode} kshaya={false} bhadra={kp.bhadra} name={kp.name} limb="karaṇa" />
    }
    rows.push(
      <Limb
        key="karana"
        limb="karana"
        index={ka.item.index}
        mark={mark}
        k={<span lang="sa-Latn">Karaṇa</span>}
        main={
          <>
            <Named text={k.name} deva={stripGloss(karanaLabel(ka.item.name, 'hi'))} mode={mode} />
            {tagsOf(ka.item)}
          </>
        }
        next={
          n1 && (
            <>
              <span className="nowrap">
                {w.then} <Named text={karanaParts(n1.name, mode).name} mode={mode} />
                {tagsOf(n1)}
              </span>
              {n2 && (
                <>
                  <Sep />
                  <span className="nowrap">
                    <Named text={karanaParts(n2.name, mode).name} mode={mode} />
                    {tagsOf(n2)}
                  </span>
                </>
              )}
            </>
          )
        }
        end={<At jd={ka.item.end} c={c} />}
      />,
    )
  }
  return (
    <div className={`limbs${fixedEnds ? ' limbs-fx' : ''}`} role="list" aria-label="The five limbs">
      {fixedEnds && <EndSizer c={c} />}
      {rows}
    </div>
  )
}

/**
 * The limb list's end column sized independent of the day's values (`DayLimbs`' `fixedEnds`, the Pañcāṅga view's; ruling
 * C62): the widest end the clock format and the numerals write, a time at either half of the day with `+1d` or `−1d`,
 * stacked in one invisible cell of the list's shared end column, so a record whose ends carry an offset and one whose
 * ends do not set the value column at one width.
 */
function EndSizer({ c }: { c: DayCtx }): React.JSX.Element {
  const o = clockOpts(c.d)
  const forms = [0, 12].flatMap((hour) => ['+1d', '−1d'].map((plus) => ({ time: formatClock({ hour, minute: 0, second: 0 }, o), plus: toNumerals(plus, o.numerals) })))
  return (
    <div className="limb-sz" aria-hidden="true">
      {forms.map((f) => (
        <b key={`${f.time} ${f.plus}`} className="num">
          {f.time}
          <span className="plus"> {f.plus}</span>
        </b>
      ))}
    </div>
  )
}

/**
 * The day's kṣaya and vṛddhi elements in words (plan-redesign §3.4 "kṣaya tithi today"): every one the record marks,
 * whether or not it holds now, so a day other than today still says it. Absent when the day has none.
 */
export function DayFlagLine({ c }: { c: DayCtx }): React.JSX.Element | null {
  const { p, mode } = c
  const flags = dayFlags(p)
  if (!flags.length) return null
  const nameOf = (f: DayFlag): string => {
    if (f.limb === 'tithi') {
      const t = p.tithi[f.at]
      return t ? tithiText(t, mode) : ''
    }
    const e = f.limb === 'nakshatra' ? p.nakshatra[f.at] : p.yoga[f.at]
    if (!e) return ''
    return f.limb === 'nakshatra' ? nakshatraLabel(e.index, mode) : yogaLabel(e.index, mode)
  }
  return (
    <p className="pv-flag">
      {flags.map((f, k) => {
        const name = nameOf(f)
        const limbIast = LIMB_WORDS[f.limb].iast
        const limb = qual(LIMB_WORDS[f.limb], mode)
        const title = f.kind === 'kshaya' ? `${name} begins after sunrise and ends before the next: no sunrise holds it (kṣaya ${limbIast})` : `${name} holds this sunrise and the next (vṛddhi ${limbIast})`
        return (
          <span key={k} className="fl">
            <Ltag lang={termLang(mode)} title={title}>
              {f.kind === 'kshaya' ? KSHAYA_WORD[mode] : VRDDHI_WORD[mode]}
            </Ltag>{' '}
            <span lang={limb.lang}>{limb.text}</span> <span lang={sa(mode)}>{name}</span>
            {k < flags.length - 1 && <Sep />}
          </span>
        )
      })}
    </p>
  )
}

/**
 * The kṣaya-month tag (ruling C35): `kṣaya` alone, in the label mode's script, on the lunation `name` that holds two
 * saṃkrāntis; its title names the month dropped from the year.
 */
export function KshayaMonthTag({ mode, name }: { mode: LabelMode; name: number }): React.JSX.Element {
  const t = qual(KSHAYA_MONTH_WORD, mode)
  return (
    <Ltag tone="caution" title={kshayaMonthTitle(name)}>
      <span lang={t.lang}>{t.text}</span>
    </Ltag>
  )
}

/**
 * Kāla state: `passed`, `now` (accent) or `in 2h 36m` (DESIGN §5 Kālas); at a view instant other than now `before the
 * instant`, `at the instant` (accent) or `after the instant`; none when the day does not hold the instant.
 */
function KalaState({ c, s }: { c: DayCtx; s: { start: number; end: number } }): React.JSX.Element | null {
  if (c.now === null) return null
  const holds = c.now >= s.start && c.now < s.end
  if (c.atInstant) return <span className={`state${holds ? ' now' : ''}`}>{holds ? 'at the instant' : c.now >= s.end ? 'before the instant' : 'after the instant'}</span>
  if (holds) return <span className="state now">now</span>
  if (c.now >= s.end) return <span className="state">passed</span>
  const cd = formatCountdown(c.now, s.start, c.zone, { numerals: c.d.format.numerals })
  return (
    <span className="state" title={cd.exact}>
      {cd.text}
    </span>
  )
}

function Kala({ c, name, icon, s, none, badge }: { c: DayCtx; name: string; icon: 'av' | 'fv'; s: { start: number; end: number } | null; none?: string; badge?: ReactNode }): React.JSX.Element | null {
  if (!s && !none) return null
  return (
    <div className="kal">
      <span className="k">
        <i className={icon} aria-hidden="true" />
        <span lang="sa-Latn">{name}</span>
        {badge}
      </span>
      <span className="v num">
        {s ? (
          <>
            <AtSpan s={s} c={c} />
            <KalaState c={c} s={s} />
          </>
        ) : (
          <span className="t3">{none}</span>
        )}
      </span>
    </div>
  )
}

/** Whether the record carries the engine's UNVERIFIED note for the rule at `source` (panchanga §13.4, §15.3, §15.4). */
export function unverifiedAt(p: DayPanchanga, source: string): boolean {
  return p.warnings.some((w) => w.code === 'UNVERIFIED_RULE' && w.source === source)
}

/**
 * The kāla grid (DESIGN §5): Rāhu kāla, Yamagaṇḍa, Gulika kāla (avoid, hatched key), Abhijit (favour, outlined key). The
 * names are the grid's keys, IAST in every label mode, and the day scroll's lanes name the same periods from the same
 * table (`KALA_NAMES`, `KALA_INITIALS`).
 */
export function DayKalas({ c }: { c: DayCtx }): React.JSX.Element | null {
  const { p } = c
  const abhijitNone = p.vara?.index === 3 && p.sun.sunrise !== null ? 'not observed on Wednesday' : undefined
  // A date with no sunrise of its own has no kāla: no grid, not an empty one under its rule (U5 f2: Home's Today panel
  // drew the grid's rule over nothing on Tromsø 2026-12-20; the Pañcāṅga view omits the panel there).
  if (!p.rahuKalam && !p.yamaganda && !p.gulikaKalam && !p.abhijit && !abhijitNone) return null
  return (
    <div className="kalams">
      <Kala c={c} name={KALA_NAMES.rahu} icon="av" s={p.rahuKalam} />
      <Kala c={c} name={KALA_NAMES.yama} icon="av" s={p.yamaganda} />
      <Kala c={c} name={KALA_NAMES.gulika} icon="av" s={p.gulikaKalam} />
      <Kala
        c={c}
        name={KALA_NAMES.abhijit}
        icon="fv"
        s={p.abhijit}
        none={abhijitNone}
        badge={p.abhijit && unverifiedAt(p, 'panchanga §15.3') ? <Badge kind="unverified">Unverified</Badge> : undefined}
      />
    </div>
  )
}

/** `now Roga until 12:00 · then Udvega` while the day holds now (`at 14:24 Roga …` at another view instant); nothing otherwise. */
export function ChoghadiyaNow({ c }: { c: DayCtx }): React.JSX.Element | null {
  const { p, now, mode } = c
  const all = p.choghadiya ? [...p.choghadiya.day, ...p.choghadiya.night] : []
  const i = now !== null ? spanAt(all, now) : -1
  const cur = all[i]
  const nx = all[i + 1]
  if (!cur) return null
  const w = connectivesOf(mode)
  return (
    <span className="chog-now">
      {c.atInstant && now !== null ? (
        <>
          at <At jd={now} c={c} />
        </>
      ) : (
        w.now
      )}{' '}
      <b lang={sa(mode)}>{choghadiyaName(cur.name, mode)}</b> <span className="t3">{w.until}</span> <At jd={cur.end} c={c} />
      {nx && (
        <span className="t3">
          <Sep />
          {w.then} <span lang={sa(mode)}>{choghadiyaName(nx.name, mode)}</span>
        </span>
      )}
    </span>
  )
}

/** The Home choghaḍiyā header (DESIGN §5 Today; the prototype's `.chog-h`): the name, then what holds now. */
export function ChoghadiyaHead({ c, title = 'Choghaḍiyā' }: { c: DayCtx; title?: string }): React.JSX.Element {
  return (
    <div className="chog-h">
      <span className="k" lang="sa-Latn">
        {title}
      </span>
      <span className="grow" />
      <ChoghadiyaNow c={c} />
    </div>
  )
}

/**
 * The Moon sign holding `at` and since when, from the record's Moon-sign list: the entry's own `start` (U5 converge-2:
 * the engine sets it on every entry, panchanga §16.1, §15.13: the first entry's true ingress, the others the previous
 * entry's end); a record from before it existed falls back to the previous entry's end, and has none for the first.
 * With no instant (a polar day: no sunrise), the sign at the civil day's start, the list's first entry.
 */
export function moonSignAt(p: DayPanchanga, at: number | null): { i: number; index: number; since: number | null } | null {
  const i = at === null ? (p.moonRashi.length ? 0 : -1) : p.moonRashi.findIndex((m) => at < m.end)
  if (i < 0) return null
  const m = p.moonRashi[i]!
  return { i, index: m.index, since: m.start ?? (i > 0 ? p.moonRashi[i - 1]!.end : null) }
}

/**
 * The calendar lines (DESIGN §5: four lines, each one line, never split mid-item): month · pakṣa · ṛtu · ayana /
 * Sunset · day · night / Moon since · Sun / Śaka · VS · Kali.
 *
 * On a saṃkrānti day the record's Sun sign is the one at sunrise, the sign the Sun leaves: the line says `Sun Sg until
 * 21:10`, and once the saṃkrānti has passed on the day holding now, `Sun saṃkrānti 21:10` (the record does not name
 * the sign entered; Requests).
 */
export function DayCalendar({ c }: { c: DayCtx }): React.JSX.Element {
  const { p, mode, d } = c
  const sr = p.sun.sunrise
  const ss = p.sun.sunset
  const moon = moonSignAt(p, c.now ?? sr)
  const masa = p.masa
  const shown = masa ? (c.masaShow === 'purnimanta' ? masa.purnimanta : masa.amanta) : null
  const sk = p.sunRashi.sankrantiToday
  const sunName = signName(p.sunRashi.index, mode)
  return (
    <div className="calline">
      {masa && shown && (
        <div>
          <span>
            <span lang={sa(mode)}>{masaLabel(shown.name, false, mode)}</span>{' '}
            <QualWord q={qual(MASA_SYSTEM_WORDS[c.masaShow === 'purnimanta' ? 'purnimanta' : 'amanta'], mode)} />
            {shown.adhika && (
              <>
                {' '}
                <Ltag tone="caution" title={ADHIKA_TITLE} lang={sa(mode)}>
                  {ADHIKA_WORD[mode]}
                </Ltag>
              </>
            )}
            {c.masaShow !== 'purnimanta' && masa.amanta.kshayaFollows && (
              <>
                {' '}
                <KshayaMonthTag mode={mode} name={masa.amanta.name} />
              </>
            )}
          </span>
          {p.paksha && (
            <span>
              <span lang={sa(mode)}>{pakshaName(p.paksha, mode)}</span> <QualWord q={qual(PAKSHA_WORD, mode)} quiet={false} />
            </span>
          )}
          {p.ritu && (
            <span title={p.rituSystem ? `Ṛtu ${RITU_SYSTEM_WORDS[p.rituSystem]}` : undefined}>
              <span lang={sa(mode)}>{rituName(p.ritu, mode)}</span>
            </span>
          )}
          {p.ayana && (
            <span title={p.ayanaSystem ? `${ayanaName(p.ayana, 'iast')} ${AYANA_SYSTEM_WORDS[p.ayanaSystem][p.ayana]}` : undefined}>
              <span lang={sa(mode)}>{ayanaName(p.ayana, mode)}</span>
            </span>
          )}
        </div>
      )}
      {/* Every event the record has, on a day with its sunrise (U5 f2 item 2: the whole line was dropped without a next
          sunrise, so Home showed no sunset at all): the sunset, or `none` as the Pañcāṅga Sun panel says; the day and
          night lengths with a sunset, the night `not computed` without a next sunrise (`HalfLength`). A date with no
          sunrise of its own says so on the vāra line, and its record has no sunset either (§15.0.1). */}
      {sr !== null && (
        <div>
          <span>Sunset {ss !== null ? <At jd={ss} c={c} /> : <span className="t3">none</span>}</span>
          {ss !== null && (
            <>
              <span>
                day <HalfLength c={c} half="day" />
              </span>
              <span>
                night <HalfLength c={c} half="night" />
              </span>
            </>
          )}
        </div>
      )}
      <div>
        {moon && (
          <span>
            Moon <b title={signName(moon.index, mode)} lang={codeLang(d)}>{signAbbr(moon.index, d.labels.script)}</b>
            {moon.since !== null && (
              <>
                {' '}
                <TimeWord c={c} jd={moon.since} word="since" w={connectivesOf(mode)} />
              </>
            )}
          </span>
        )}
        {sk === null ? (
          <span>
            Sun <b title={sunName} lang={codeLang(d)}>{signAbbr(p.sunRashi.index, d.labels.script)}</b>
          </span>
        ) : c.now !== null && c.now >= sk ? (
          <span title={`The Sun left ${sunName} at its saṃkrānti`}>
            Sun <QualWord q={qual(SANKRANTI_WORD, mode)} /> <At jd={sk} c={c} bold={false} />
          </span>
        ) : (
          <span title={`The Sun leaves ${sunName} at its saṃkrānti`}>
            Sun <b lang={codeLang(d)}>{signAbbr(p.sunRashi.index, d.labels.script)}</b> <TimeWord c={c} jd={sk} word="until" w={connectivesOf(mode)} />
          </span>
        )}
      </div>
      {p.year && (
        <div>
          {/* U5 converge-2: the eras' names in the label mode (Devanagari in Devanagari mode), each tagged (Kali had no tag). */}
          {(
            [
              ['shaka', p.year.shaka],
              ['vikrama', p.year.vsChaitradi],
              ['kali', p.year.kali],
            ] as const
          ).map(([k, y]) => (
            <span key={k}>
              <span lang={termLang(mode)}>{eraName(k, mode)}</span> <b className="num">{fig(y, d)}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** The rungs of the vāra line's ladder: the whole line, then without the sunrise definition, then wrapped. */
const VARA_FULL = 0
const VARA_NO_DEFINITION = 1
const VARA_WRAPPED = 2

/**
 * One item of the vāra line; every item after the first opens with its separator (clipped when it starts a line), its
 * box `sepPad` px wider, the dot centred in it, where the head holds the place still (`fixedName`).
 */
function VaraItem({ first = false, className, title, itemRef, minWidth, sepPad, children }: { first?: boolean; className?: string; title?: string; itemRef?: Ref<HTMLSpanElement>; minWidth?: number; sepPad?: number; children: ReactNode }): React.JSX.Element {
  return (
    <span ref={itemRef} className={`vi${className ? ` ${className}` : ''}`} title={title} style={minWidth === undefined ? undefined : { minWidth }}>
      {!first && (
        <span className="vsep" aria-hidden="true" style={sepPad ? { width: `calc(var(--vsep) + ${sepPad}px)` } : undefined}>
          ·
        </span>
      )}
      {children}
    </span>
  )
}

/**
 * `Somavāra सोमवार · Chennai · sunrise 06:22 Hindu geometric` (DESIGN §5 Today, in the limbs' order). Never cut to an ellipsis: a measured
 * ladder (DESIGN §4.7's label grammar) shows the whole line; when it does not fit, the line without the sunrise
 * definition (it stays in the sunrise's `title`, and the view's foot names it); when that does not fit either, the
 * whole line wrapped at item boundaries, a separator never starting a line. The vāra, the place and the sunrise time
 * are never dropped or cut. The rung is chosen before paint and again whenever the width, the fonts or the text change.
 * With `fixedName` (the Pañcāṅga view's head; ruling C62) the place stands where the widest of the seven vāra items in
 * the label mode would put it, so the place and the sunrise after it stand still from one day to the next: the
 * difference widens the place's separator, its dot centred between the vāra's word and the place (review 1 of wave 3:
 * the difference before the dot; review 2: after it, the dot against the word); on the wrapped rung the vāra item is
 * held at the widest width instead.
 */
export function VaraLine({ c, place, sunriseTitle, fixedName = false }: { c: DayCtx; place: string; sunriseTitle: string; fixedName?: boolean }): React.JSX.Element {
  const { p, mode, d } = c
  const ref = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const width = useWidth(ref)
  const fonts = useFontsReady()
  const sr = p.sun.sunrise
  const dateSr = sr === null ? dateSunriseOf(p) : null
  // `sunrise 06:13 Hindu geometric` in every label mode: the definition is English prose, so it stays English beside
  // Devanagari names (cohesion #5, U5 w2r #6); the place keeps its own name.
  const sw = sunriseWords(p.sunriseDefinition)
  // the seven vāra items' widths (fixedName), measured before paint for the faces and the label mode in use
  const nameKey = `${fonts}|${mode}`
  const [nameW, setNameW] = useState<({ key: string } & VaraItemWidths) | null>(null)
  const held = fixedName && p.vara && nameW?.key === nameKey ? nameW : null
  const widest = held && held.ws.length ? Math.max(...held.ws) : null
  useLayoutEffect(() => {
    const el = nameRef.current
    if (!fixedName || !el || nameW?.key === nameKey) return
    setNameW({ key: nameKey, ...varaItemWidths(el, mode) })
  }, [fixedName, nameKey, nameW, mode])
  const key = [width, fonts, p.vara?.index ?? '-', mode, place, sw.definition, sr ?? '-', dateSr ?? '-', d.format.clock, d.format.numerals, d.format.pastMidnight, widest ?? '-'].join('|')
  const [fit, setFit] = useState<{ key: string; rung: number }>({ key: '', rung: VARA_FULL })
  const rung = fit.key === key ? fit.rung : VARA_FULL
  // the widest item's width less this one's: in the place's separator on one line, in the held item when wrapped
  const slack = held && widest !== null && p.vara ? widest - (held.ws[p.vara.index] ?? widest) : 0
  const minName = held && widest !== null && rung === VARA_WRAPPED ? widest + held.pad : undefined
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || rung >= VARA_WRAPPED) return
    // One line that does not fit: the next rung (each step is measured again before paint).
    if (el.scrollWidth > el.clientWidth + 0.5) setFit({ key, rung: rung + 1 })
  }, [key, rung])
  // The vāra's Sanskrit name, IAST in English mode too (`Śanivāra शनिवार`), as every Sanskrit name in the app
  // (model/names). The IAST name leads and its Devanagari follows as a gloss, the order of the limb list's Vāra row, every
  // other limb (`Viśākhā विशाखा`) and every panel title (`Rāśi राशि`): one order on the screen (cohesion review; DESIGN
  // §5 Today's `सोमवार Somavāra` is corrected by U5.md §4).
  const varaName = p.vara ? varaLineName(p.vara.index, mode, (i) => varaLabel(i, 'iast'), (i) => varaLabel(i, 'hi')) : ''
  return (
    <div ref={ref} className={`vara${rung === VARA_WRAPPED ? ' wrap' : ''}`} data-rung={rung}>
      <div className="vara-in">
        {p.vara && (
          <VaraItem first itemRef={nameRef} minWidth={minName}>
            <span className="vn" lang={sa(mode)}>
              {varaName}
            </span>
            {mode !== 'hi' && (
              <span className="deva-v" lang="sa-Deva">
                {varaLabel(p.vara.index, 'hi')}
              </span>
            )}
          </VaraItem>
        )}
        <VaraItem first={!p.vara} className="place" sepPad={rung === VARA_WRAPPED ? 0 : slack}>
          {place}
        </VaraItem>
        {sr !== null ? (
          <VaraItem title={sunriseTitle}>
            {sw.word} <At jd={sr} c={c} />
            {rung !== VARA_NO_DEFINITION && <> {sw.definition}</>}
          </VaraItem>
        ) : dateSr !== null ? (
          // panchanga §15.14's second branch (`dateSunriseOf`): the date has its sunrise, and this record is the day
          // before it, from local mean midnight (Tromsø 2027-01-19 before 11:44): the sunrise is named as the start of the
          // date's Vedic day, never denied; the engine's SUNRISE_POLAR message says what is not computed.
          <VaraItem title={`${sunriseTitle}. It starts this date’s Vedic day`}>
            Vedic day from {sw.word} <At jd={dateSr} c={c} />
            {rung !== VARA_NO_DEFINITION && <> {sw.definition}</>}
          </VaraItem>
        ) : (
          // The engine's claim (panchanga §15.0.2 `No sunrise at this place for <date>`): the date has no sunrise of its
          // own, which stays true where the Sun rises during it for another date (§15.0.5, Vorkuta 2020-07-07 23:04).
          <VaraItem>no sunrise at this place for this date</VaraItem>
        )}
      </div>
    </div>
  )
}

/** The seven vāra items' widths by vāra index, and the first item's left padding (the line's leading separator box). */
type VaraItemWidths = { ws: number[]; pad: number }

/**
 * The seven vāra items as the line sets its first (the name, and outside Devanagari mode its Devanagari gloss): copies
 * of the item with each name, laid out beside it and removed before paint; their widths without the item's own left
 * padding, and that padding.
 */
function varaItemWidths(item: HTMLElement, mode: LabelMode): VaraItemWidths {
  const pad = parseFloat(getComputedStyle(item).paddingLeft)
  const row = item.parentElement
  if (!row) return { ws: [], pad }
  const copies = Array.from({ length: 7 }, (_, i) => {
    const q = item.cloneNode(true) as HTMLElement
    q.style.cssText = 'position: absolute; visibility: hidden; min-width: 0; padding-left: 0'
    const vn = q.querySelector('.vn')
    if (vn) vn.textContent = varaLineName(i, mode, (j) => varaLabel(j, 'iast'), (j) => varaLabel(j, 'hi'))
    const dv = q.querySelector('.deva-v')
    if (dv) dv.textContent = varaLabel(i, 'hi')
    row.appendChild(q)
    return q
  })
  const ws = copies.map((q) => q.getBoundingClientRect().width)
  for (const q of copies) q.remove()
  return { ws, pad }
}

/**
 * The note under the vāra line (`dayNoteText`): between midnight and the next sunrise the day shown is the Vedic day
 * that began on the civil date before now's, and the line says so in the chart header's words, so the heading's date
 * and the time bar's Now chip never disagree without a word (cohesion review); a date with no sunrise of its own says
 * the same of local mean midnight. Nothing otherwise (with `reserve`, an empty row of the note's height): where no
 * Vedic day is running the engine's `SUNRISE_POLAR` message says so (W4), never a sentence of the renderer's.
 */
export function DayShiftNote({ c, id, reserve = false }: { c: DayCtx; id?: string; reserve?: boolean }): React.JSX.Element | null {
  const text = dayNoteText(c.p, c.now, c.zone, c.d.format.numerals)
  // (the Pañcāṅga view's head: a new day record moves nothing below it, ruling C62)
  if (text === null) return reserve ? <div className="hday-sp" aria-hidden="true" /> : null
  return (
    <p className="hday" id={id}>
      {text}
    </p>
  )
}

/** The calendar date of an instant on the day's clock (for "today" checks). */
export function civilOf(jd: number, zone: ZoneSpec): string {
  const w = wallDateAt(jd, zone)
  return `${String(w.year).padStart(4, '0')}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------------------------------
// The day record's warnings (D22 tiers)
// ---------------------------------------------------------------------------------------------------

/** A warning of the day record as the view words it. */
export interface DayNote {
  severity: ChartWarning['severity']
  code: string
  text: string
}

/**
 * The record's `warnings` in words (D22): the engine's message, except the two the view words from the record itself
 * (the engine's text carries flag ids): PANCHANGA_NEAR_BOUNDARY (from `flags.nearBoundary`, with the threshold the
 * record was computed with) and MASA_NEAR_BOUNDARY. SUNRISE_POLAR is the engine's own message (W4; panchanga §15.0.2,
 * already in the display IAST): it names what is missing and only what the record does not compute, so a day that has
 * its sunrise and lacks the next (Tromsø 2025-11-22) keeps its vāra, kālas and day horās in the note as on the screen,
 * and a date whose sunrise belongs to another date says why (§15.0.5, Vorkuta 2020-07-07). No fixed copy stands in.
 * Formatting only, as the chart's banner and Compare format the engine's notes: typographic apostrophes (`curly`) and
 * every number in the display's numerals (`messageNumerals`, display §4.4; identifiers such as `D9` keep theirs), so a
 * polar date's `2026-12-20` is not the one Latin figure under Devanagari numerals.
 */
export function dayNotes(p: DayPanchanga, nearSeconds: number, numerals: Numerals = 'latin'): DayNote[] {
  const out: DayNote[] = []
  for (const w of p.warnings) {
    let text = curly(w.message)
    if (w.code === 'PANCHANGA_NEAR_BOUNDARY') {
      const words = nearBoundaryWords(
        p.flags.nearBoundary.filter((x) => x !== 'masa'),
        nearSeconds,
      )
      if (!words.length) continue // only the month: MASA_NEAR_BOUNDARY says it
      text = words.join(' ')
    } else if (w.code === 'MASA_NEAR_BOUNDARY') {
      text = nearBoundaryWords(['masa'], nearSeconds).join(' ')
    }
    out.push({ severity: w.severity, code: w.code, text: messageNumerals(text, numerals) })
  }
  return out
}

/**
 * A failed computation (DESIGN §5 Empty state, errors: U5 QA2 #16): a sunken well with a faint ring, the warning icon
 * and the sentence in --negative, and what to do next: "Try again" re-runs the request, and the sentence names the
 * other way out (another date, time or place).
 */
export function ErrorWell({ children, onRetry }: { children: ReactNode; onRetry?: () => void }): React.JSX.Element {
  return (
    <div className="err-well" role="alert">
      <Icon name="warn" size={14} />
      <p>{children}</p>
      {onRetry && (
        <button type="button" className="linkbtn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

/**
 * A note's sentences with each data run on one line (`noteRuns`, `KEEP_RUN`; U5 f1 item 3): the prose wraps at its
 * spaces, a date, a clock time with its offset or a duration with its `after` never splits (`1992-01-` / `08`).
 */
export function NoteText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {noteRuns(text).map((r, k) =>
        r.keep ? (
          <span key={k} className="nowrap">
            {r.text}
          </span>
        ) : (
          <Fragment key={k}>{r.text}</Fragment>
        ),
      )}
    </>
  )
}

/** The warning and error tier inline (D22; DESIGN §5 Callouts: the caution wash in a 35 % caution ring, an icon and the
 *  sentences; an error in the negative ink). */
export function DayWarnings({ notes }: { notes: readonly DayNote[] }): React.JSX.Element | null {
  const list = notes.filter((n) => n.severity !== 'info')
  if (!list.length) return null
  const error = list.some((n) => n.severity === 'error')
  return (
    <div className={`pv-warn${error ? ' error' : ''}`} role={error ? 'alert' : 'status'}>
      <Icon name="warn" size={14} />
      <ul>
        {list.map((n, i) => (
          <li key={i}>
            <NoteText text={n.text} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The info tier behind an "ⓘ n" chip (D22, as the chart header's InfoNotes): Esc or a click outside closes it. */
export function DayInfoNotes({ notes, d }: { notes: readonly DayNote[]; d: Pick<DisplaySettings, 'format'> }): React.JSX.Element | null {
  const list = notes.filter((n) => n.severity === 'info')
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])
  if (!list.length) return null
  return (
    <span
      className="pop-anchor"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          setOpen(false)
          btn.current?.focus()
        }
      }}
    >
      <button ref={btn} type="button" className="hchip" aria-expanded={open} aria-controls={id} aria-label={`${plural(list.length, 'note')} from the engine`} onClick={() => setOpen((o) => !o)}>
        <Icon name="info" size={12} />
        <b className="num">{fig(list.length, d)}</b>
      </button>
      {open && (
        <div ref={pop} id={id} className="popover" role="dialog" aria-label="Notes from the engine">
          <ul className="pop-list">
            {list.map((n, i) => (
              <li key={i}>
                <NoteText text={n.text} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </span>
  )
}
