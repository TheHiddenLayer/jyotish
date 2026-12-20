/**
 * Chart header identity row (DESIGN §5 Chart header; frozen contract `.chart-header > .chart-name + .chart-meta`):
 * Source Serif name, `Lagna Karka कर्क लग्न 19°24′ · Moon Āśleṣā 1` (names in the label mode; the Devanagari gloss in IAST
 * mode only, after the term), Born and Place lines, and the
 * chips (Edit ⌘E, Time ±, ayanāṃśa value, the saved-chart chip while the chart differs from its file, engine notes,
 * calculation menu). Every value is engine output, formatted.
 *
 * Born reads `Sun 23 Aug 1987 · 04:52:00 IST · UTC+05:30 · Śanivāra, before sunrise`: the zone's short name joins the
 * clock when ICU has an alphabetic one for the offset actually used, and the vāra follows the label mode as everywhere
 * else (model/names: a weekday is translated in English mode, `Saturday`, as the inspector's Vāra row reads it): IAST
 * `Śanivāra`, Devanagari `शनिवार`. In English mode the vāra is the civil weekday already written at the start of the
 * line unless the birth was before sunrise, so it is shown only then (`Saturday, before sunrise`).
 *
 * An unknown birth time (shell/identity.ts) states nothing the birth time decides: the sub line reads `Lagna varies ·
 * Moon Puṣya or Āśleṣā` (the birth date's nakṣatras; `Moon Āśleṣā, pāda varies` when only the pāda changes), the
 * words that vary dotted and titled; Born reads `Sun 1987-08-23 · time unknown · working 12:00 IST (UTC+05:30)`
 * (titled `… computed for local noon, 12:00:00 IST, as a working assumption.`), the working moment from the engine's
 * UTC echo (never its UT1 JD), and no vāra where it changes over the day. The UTC offset is inside the working span, on
 * every date: it is the working moment's, not the date's, and a date the clocks change on holds two (New York
 * 2021-11-07 began on EDT; SCOPE C170). A known time's offset is a field of its own (`· UTC+05:30`), titled with the
 * zone id.
 *
 * Every figure follows `display.format.numerals` (date, clock, UTC offset, degrees, pada, coordinates, elevation, the
 * time uncertainty and the ayanāṃśa chip), so one line never mixes numeral systems.
 *
 * The row is one 44 px line while it fits, first with Edit's label and keycaps, then with the chips compact (Edit the
 * pencil alone). When neither fits (a narrow window, or the window zoomed in, WCAG 1.4.4 / 1.4.10), it folds: still one
 * line, Born / Place behind a `Born` disclosure that opens them on lines of their own under the row; then, tighter, the
 * row's gaps and the chips' padding close up, the Time chip keeps its icon and value and the sub line drops the IAST
 * mode's Devanagari gloss; then the calculation chip is the profile's one word (`Default`, `Custom`), then its icon
 * (its name kept for assistive technology and in its tooltip; the status bar then keeps the profile, which it otherwise
 * lets go first); then the saved-chart chip says its count and what it counts (`⚠ 2 settings`, its long words in its
 * accessible name and the banner); and last the ayanāṃśa chip keeps its name and gives its value to its tooltip and the
 * status bar, so a 200 % window with the saved-chart chip still has a one-line row (the stacked row took three lines of
 * a 400 px viewport). The status bar then keeps the value past its vault state and its versions (statusOrder.ts; INT-R
 * q1: it let the ayanāṃśa go first, and at 200 % the value was on no part of the screen). What says least gives way first: the spacing, the words a chip's icon already says, a gloss of a
 * word the line says, then a name the status bar says instead, the saved-chart chip's long words, and a value the
 * status bar says instead; the saved-chart chip never loses what it counts (QA cohesion: a bare `⚠ 2` beside `ⓘ 4`, no
 * tooltip, said nothing of what it counted). Only when even that line does not fit does it stack: the name, Born / Place and
 * the chips (in their narrowest forms) wrap onto lines of their own and the Born / Place text wraps. No birth value is
 * ever cut short. The decisions are measured (`useRowFit`), not breakpoints, because the row's width depends on the
 * name, the place and the chips.
 */
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ChartResult } from '@shared/types'
import { Icon } from '../components/Icon'
import { SavedChartChip } from '../components/SavedChartChip'
import { VARIES_SR } from '../components/planetFacts'
import { Deg, Keys, LatLon, Nm, SrText } from '../components/ui'
import { useFontsReady, useWholePixelWidths } from '../measure'
import { ayanamsaVariesTitle } from '../model/ayanamsaVaries'
import { accuracyText, ayanamsaName, degMinSec, elevationText, latLonText, placeText, weekdayShort } from '../model/format'
import { nakshatraName, nakshatraNameMode, signName, signNameFull, varaLabel } from '../model/names'
import { weekdayOf } from '../model/parseInput'
import { savedChip } from '../model/saved'
import { InstrumentHeaderChips, useInstrumentHeaderText } from '../instruments/ui/InstrumentHeaderChips'
import { birthWallParts, chartZone, formatOffset, zoneAbbr } from '../model/time'
import { formatClock, formatDate, toNumerals } from '@shared/format'
import { useApp } from '../state'
import { ariaKeys, isSingleKey } from './keymap'
import type { Restated } from './statusOrder'
import { useWorkspace } from './workspace'
import { LAGNA_VARIES_TITLE, lagnaFact, moonFact, moonOverDayTitle, PADA_VARIES_TITLE, varaStated, workingMoment, workingWords } from './identity'
import { InfoNotes, WarningBanner } from './WarningBanner'

export interface ChartHeaderProps {
  chart: ChartResult
  /** "Default calculation" or "Custom calculation" (no profile store yet). */
  profile: string
  /** The profile's one word, "Default" or "Custom": the calculation chip's name in a `brief` row. */
  profileShort: string
  /**
   * Told what the header says on the screen of the status bar's items (shell/statusOrder.ts `Restated`), so the status
   * bar keeps what the header does not say: the profile while the calculation chip shows its name (in full or its one
   * word; not from the `lean` row on) and the chip is wholly on the screen, the ayanāṃśa while its chip is wholly on
   * the screen. In a short window the header scrolls with the content (AppShell `chead-flow`), so a chip scrolled out
   * of the content region says nothing (INT-R q3: scrolled, the profile and the ayanāṃśa were on no part of the screen).
   */
  onRestated?: (said: Restated) => void
  onEdit: () => void
  /**
   * Opens the Overview's Sandhi state (IN-sandhi §2): given when the chart has a ladder (its sensitivity windows or an
   * unknown time), and then the Time chip is a button that calls it.
   */
  onSandhi?: () => void
  onSettings: () => void
  onShortcuts: () => void
  onHelp: () => void
}

/**
 * How far the row's items reach past its content box, in px (0 while they fit). Unstacked, nothing in the row shrinks
 * and the chips' auto margin is 0 once they meet the Born / Place block, so this is exactly what the line lacks; an
 * item reaching into the row's 16 px end padding counts (the scroll width would not see it).
 */
function overflowOf(el: HTMLElement): number {
  const end = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth - parseFloat(getComputedStyle(el).paddingRight)
  let far = end
  for (const c of el.children) {
    const r = c.getBoundingClientRect()
    if (r.width > 0) far = Math.max(far, r.right)
  }
  return Math.max(far - end, el.scrollWidth - el.clientWidth)
}

/**
 * How the row is laid out, widest first:
 * - `full`: one line, Edit with its label and keycaps;
 * - `compact`: one line, the chips without keycaps and Edit the pencil alone;
 * - `folded`: one line, the compact chips, Born / Place behind a disclosure; the calculation chip keeps its name (INT-R
 *   q2: at 150 % the folded row had about 265 px to spare and still drew the chip as its icon, so the profile was on
 *   no part of the screen);
 * - `tight`: `folded`, and the row closes up: its gaps (22 to 12 px) and the chips' gaps and padding; the Time chip
 *   keeps its clock and `±5 min` (its word stays in the tooltip); the sub line drops the Devanagari gloss of the IAST mode
 *   (`Lagna Mīna 10°05′`: the gloss names the sign the line already names; Devanagari mode's lagna is its own name and
 *   stays). A 1280 px window at 200 % with the saved-chart chip needed about 650 px of its 640 before these (INT-R f3);
 * - `brief`: `tight`, and the calculation chip the profile's one word, `Default` or `Custom` (its full name for
 *   assistive technology and in its tooltip). The word is what the chip has to say, whether the chart runs on the
 *   default or a custom calculation, in about 70 px less (INT-R q3: the sample chart at 200 % had about 95 px to spare
 *   in the `lean` row, and the status bar, whose long save state left it no room, dropped the profile too);
 * - `lean`: `tight`, and the calculation chip its sliders icon and chevron (its name for assistive technology and in
 *   its tooltip; the status bar keeps the profile meanwhile: `onRestated`);
 * - `terse`: `lean`, and a settings saved-chart chip its sign, count and noun, `⚠ 2 settings` (its long words stay in its
 *   accessible name, and the banner under the row says them in full); a time chip (no count) keeps its words. It never
 *   draws a bare `⚠ 2`: beside `ⓘ 4` and over a banner of warnings that read as two warnings (INT-R q2, QA cohesion);
 * - `bare`: `terse`, and the ayanāṃśa chip its name (`Raman`), its value in its tooltip and for assistive technology;
 *   the status bar keeps the ayanāṃśa meanwhile (`onRestated`). E2E Chennai 1980 with the saved-chart chip does not
 *   fit its 635 px row at 1280 × 200 % as `terse` and fits as `bare` (name 219, Born 60, chips 256 px); at 175 % it
 *   is `terse` (INT-R cohesion);
 * - `stacked`: name, Born / Place and the chips on lines of their own, the chips in their `bare` forms (a stacked row
 *   is a last resort: it should take as few lines as it can).
 *
 * The chips give way by fit, not by breakpoint (the row's width depends on the name, the place and the chips): the row
 * takes the first one-line form whose line fits, and stacks only when none does. On one line nothing in the row
 * shrinks, so its client width plus its overflow is the width that line needs; each line's need is kept with the
 * content it was measured for, so the row goes back to a wider form only when that form's line fits again (a change of
 * content starts again from `full`).
 *
 * The row is measured on every resize and whenever `content` changes. A one-line row's box is a fixed 44 px, so new,
 * wider content (another chart tab's name and place, a label-mode switch, a new ayanāṃśa value) never resizes it and
 * a ResizeObserver alone would not notice: `content` is every text the row shows (ChartHeader `rowContent`). A commit
 * of new content or a new form is measured in its layout effect, before the paint, and the form it sets is drawn and
 * measured in turn before the frame (U1 Zoom): the observer's first callback came a frame after each form was painted,
 * so a new chart drew its row in every form it passed through (S12's R-R report, Port-C wave 4). The observer follows
 * resizes.
 */
type RowFit = 'full' | 'compact' | 'folded' | 'tight' | 'brief' | 'lean' | 'terse' | 'bare' | 'stacked'
/** The one-line forms, widest first. */
const LINES = ['full', 'compact', 'folded', 'tight', 'brief', 'lean', 'terse', 'bare'] as const
type LineFit = (typeof LINES)[number]

/**
 * The row's classes for a form: each narrower one-line form is the one before it and more (`.idrow.folded` styles
 * every folded form, `.tight` the closed-up ones, `.terse` the saved-chart chip's short words, `.bare` the last; tests
 * read them).
 */
const ROW_CLASS: Record<RowFit, string> = {
  full: '',
  compact: ' compact',
  folded: ' folded',
  tight: ' folded tight',
  brief: ' folded tight brief',
  lean: ' folded tight lean',
  terse: ' folded tight lean terse',
  bare: ' folded tight lean terse bare',
  stacked: ' stacked',
}

function useRowFit(row: RefObject<HTMLElement | null>, content: string, fit: RowFit, setFit: (f: RowFit) => void): void {
  const need = useRef<{ text: string } & Partial<Record<LineFit, number>>>({ text: '' })
  useLayoutEffect(() => {
    const el = row.current
    if (!el) return
    const measure = (): void => {
      if (need.current.text !== content) {
        // New content: every need is unknown, so start again from the widest form.
        need.current = { text: content }
        if (fit !== 'full') {
          setFit('full')
          return
        }
      }
      const n = need.current
      const room = el.clientWidth + 0.5
      // the widest one-line form known to fit the room now
      const widest = LINES.find((f) => (n[f] ?? Infinity) <= room)
      if (fit !== 'stacked') {
        const over = overflowOf(el)
        n[fit] = el.clientWidth + over
        const i = LINES.indexOf(fit)
        if (over > 0.5) setFit(LINES[i + 1] ?? 'stacked')
        else if (widest !== undefined && LINES.indexOf(widest) < i) setFit(widest)
      } else if (n.bare === undefined) setFit('full') // stacked before the narrowest line was measured
      else if (widest !== undefined) setFit(widest)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [row, fit, content, setFit])
}

/**
 * The identity row of a tab whose chart is still computed and saved (workspace `OpeningTab`; SCOPE C129): the name the
 * sheet gave, and `Computing…` in the sub line's place. It is the chart's row at the chart's height, so nothing under
 * it moves when the chart lands; the name keeps its place and the rest of the row then comes in. Under it, the warning
 * banner the chart will carry, from the intake's preview of the same instant (`OpeningTab.preview`): a Lagna that
 * changes inside the birth-time window, the very case an Expand opens, carries one.
 */
export function OpeningHeader({ name, preview }: { name: string; preview: ChartResult | null }): React.JSX.Element {
  return (
    <>
      <div className="idrow chart-header" aria-busy="true">
        <div className="id-name">
          <h1 className="chart-name" tabIndex={-1}>
            {name}
          </h1>
          <div className="sub">Computing…</div>
        </div>
      </div>
      {preview && <WarningBanner chart={preview} />}
    </>
  )
}

export function ChartHeader(props: ChartHeaderProps): React.JSX.Element {
  const { chart } = props
  const { display, mode } = useApp()
  const fontsGen = useFontsReady()
  const row = useRef<HTMLDivElement>(null)
  const { input, time, lagna, panchanga, ayanamsa } = chart
  const zone = chartZone(input, time)
  const wall = birthWallParts(input, time, zone)
  const fmt = display.format
  const date = formatDate(wall, fmt.date, fmt.numerals)
  const clock = formatClock(wall, { clock: fmt.clock, showSeconds: true, numerals: fmt.numerals })
  const abbr = zoneAbbr(time.jdUt, zone, input.place.countryCode, time.offsetMinutes)
  const num = (x: string | number): string => toNumerals(String(x), fmt.numerals)
  const offset = num(zone.kind === 'iana' ? (time.offsetMinutes !== null ? formatOffset(time.offsetMinutes) : zone.label) : zone.label)
  const vara = panchanga.vara
  // The civil weekday the Born line starts with: the engine's where it has a vāra (the weekday that vāra is compared
  // with); else the weekday of the date the line prints. A day without sunrise has no vāra, but its date keeps its
  // weekday at any latitude (Tromsø 2026-12-07 is a Monday; the line read `Born 2026-12-07 · 12:00:00 CET`), as the
  // library row and the prep brief already write it (parseInput `weekdayOf`: civil calendar arithmetic, not a vāra).
  const civilWd = vara?.civilWeekday ?? weekdayOf(wall)
  // English mode writes the vāra only where it is not the civil weekday the line starts with (before sunrise); no mode
  // writes it where an unknown birth time decides it (identity.ts `varaStated`).
  const showVara = !!vara && varaStated(chart) && (mode !== 'en' || vara.differsFromCivil)
  // An unknown birth time (identity.ts): the lagna's sign varies (no degree), the Moon's nakṣatra is the birth date's
  // list where it changes and its pāda is left out where it changes, and the clock is the working moment's, said so.
  const L = lagnaFact(chart)
  const M = moonFact(chart)
  const working = workingMoment(chart, zone)
  // `working 12:00` (the minute, as the inspector writes it); its title gives the second and the anchor in the banner's
  // words. The line stays about as long as a known time's: `time unknown · computed for local noon 12:00:00 IST` folded
  // the 1280 row behind its Born disclosure.
  const workingClock = working ? formatClock(working.wall, { clock: fmt.clock, numerals: fmt.numerals }) : ''
  const workingTitle = working
    ? `The birth time is unknown: the chart is ${workingWords(working)}, ${formatClock(working.wall, { clock: fmt.clock, showSeconds: true, numerals: fmt.numerals })}${abbr ? ` ${abbr}` : ''}, as a working assumption.`
    : ''
  const acc = accuracyText(input)
  const accText = acc && acc !== 'unknown' ? num(acc) : acc
  // The sub line's names follow the label mode, as every other name in the app does (the inspector's Birth block,
  // the tables): `Lagna Karka कर्क लग्न 19°24′ · Moon Āśleṣā 1` in IAST, the Devanagari gloss after the term it glosses
  // as in the panel titles (`Rāśi राशि`); `Lagna Cancer 19°24′ · Moon Ashlesha 1` in English, with no gloss (DESIGN:
  // an English line carries no Sanskrit gloss naming another word). `Lagna` and `Moon` are keys, the UI's vocabulary in
  // every mode. In Devanagari mode the lagna is written `कर्क लग्न` alone. The sign is in its primary form; display
  // §2.2's alias (`Karkaṭa`) is the tooltip.
  const naks = M.nakshatras.map((i) => nakshatraName(i, display))
  const nakMode = nakshatraNameMode(display)
  const varaText = vara && showVara ? varaLabel(vara.index, mode) : ''
  const lagnaName = signName(lagna.sign, mode)
  const lagnaFull = signNameFull(lagna.sign, mode)
  // The saved-chart chip (components/SavedChartChip, plan-fixes E17 item 5) reads the active tab itself; its words are
  // part of the row's content, so the row is measured again when it appears, goes or changes its count.
  const { activeTab } = useWorkspace()
  const chip = activeTab ? savedChip(activeTab) : null
  // The instrument kit's bus-driven chip (INSTRUMENTS-PORT §3.3: a trial birth time, `Trial +4:12`); '' and nothing
  // drawn while the tab's bus holds no trial offset.
  const instrumentChip = useInstrumentHeaderText(activeTab?.id ?? null)
  // Every text the row shows (useRowFit measures again when any of it changes).
  const rowContent = [
    fontsGen,
    mode,
    fmt.numerals,
    input.name,
    L.kind,
    lagna.sign,
    degMinSec(lagna.degInSign),
    naks.join('/'),
    M.pada,
    workingClock,
    workingTitle,
    civilWd,
    date,
    clock,
    abbr,
    offset,
    varaText,
    chart.meta.topocentric,
    placeText(input.place),
    latLonText(input.place.lat, input.place.lon),
    elevationText(input.place.elevation),
    acc,
    ayanamsa.mode,
    degMinSec(ayanamsa.displayDeg),
    chart.warnings.length,
    chip?.label,
    chip?.count,
    props.profile,
    // only while drawn, so the row's content is exactly as it was without a trial offset
    ...(instrumentChip ? [instrumentChip] : []),
  ].join('|')
  const [fit, setFit] = useState<RowFit>('full')
  // Whole-pixel chip widths, so every chip edge lies on a pixel (the chips are pushed to the row's integral end). Their
  // layout effect runs before the fit's, so each form is measured with its own chips' widths, not the last form's.
  useWholePixelWidths(row, '.id-chips > .hchip, .id-chips > .pop-anchor > .hchip', `${rowContent}|${fit}`)
  useRowFit(row, rowContent, fit, setFit)
  // The folded row's Born / Place disclosure: closed until asked for, and left as it was while the row stays folded.
  const [metaOpen, setMetaOpen] = useState(false)
  const metaId = useId()
  // Born / Place behind the disclosure in every folded form; the calculation chip its one word in a `brief` row and its
  // icon from `lean` on.
  const folded = fit === 'folded' || fit === 'tight' || fit === 'brief' || fit === 'lean' || fit === 'terse' || fit === 'bare'
  const calcName: CalcName = fit === 'lean' || fit === 'terse' || fit === 'bare' || fit === 'stacked' ? 'icon' : fit === 'brief' ? 'word' : 'full'
  // The ayanāṃśa chip keeps its name and gives its value to its tooltip and the status bar in a `bare` (or stacked)
  // row: the status bar then keeps the ayanāṃśa, which it lets go first only while the chip shows the value.
  const ayValue = fit !== 'bare' && fit !== 'stacked'
  // Under an unknown birth time the value is the working moment's: where the range over the birth date prints two values
  // (UT-8.1, C149) it takes the Varies mark in every form (heard and titled where the row gives it to the tooltip).
  const ayVaries = ayanamsaVariesTitle(chart, (d) => num(degMinSec(d)))
  const seen = useChipsSeen(row)
  const { onRestated } = props
  const sayProfile = calcName !== 'icon' && seen.profile
  const sayAyanamsa = ayValue && seen.ayanamsa
  useEffect(() => {
    onRestated?.({ profile: sayProfile, ayanamsa: sayAyanamsa })
  }, [sayProfile, sayAyanamsa, onRestated])
  // Born / Place: in the row, or under it behind the folded row's disclosure.
  const meta = (
    <dl className="id-meta chart-meta" id={metaId}>
      <dt>Born</dt>
      <dd>
        {weekdayShort(civilWd)}{' '}
        <span className="num">{date}</span>
        <span className="sep">·</span>
        {working ? (
          // An unknown birth time: no born clock; the working moment, said as such (the banner's words in its title),
          // its offset inside it, the working moment's and not the date's (SCOPE C170).
          <>
            <b>time unknown</b>
            <span className="sep">·</span>
            <span title={workingTitle}>
              working{' '}
              <span className="num">
                {workingClock}
                {abbr && ` ${abbr}`} ({offset})
              </span>
            </span>
          </>
        ) : (
          <>
            <b className="num">
              {clock}
              {abbr && <span title={zone.kind === 'iana' ? zone.zone : undefined}> {abbr}</span>}
            </b>
            <span className="sep">·</span>
            <span className="num" title={zone.kind === 'iana' ? zone.zone : undefined}>
              {offset}
            </span>
          </>
        )}
        {vara && showVara && (
          <>
            <span className="sep">·</span>
            <Nm>{varaText}</Nm>
            {vara.differsFromCivil ? ', before sunrise' : ''}
          </>
        )}
        {chart.meta.topocentric && (
          <>
            <span className="sep">·</span>Topocentric
          </>
        )}
      </dd>
      <dt>Place</dt>
      <dd>
        {placeText(input.place)}
        <span className="sep">·</span>
        <LatLon lat={input.place.lat} lon={input.place.lon} />
        <span className="sep">·</span>
        {/* An unknown elevation is said in words (model/format `elevationText`), never "0 m"; figures are tabular. */}
        {input.place.elevation === null ? <span>{elevationText(null)}</span> : <span className="num">{num(elevationText(input.place.elevation))}</span>}
      </dd>
    </dl>
  )
  return (
    <>
      <div ref={row} className={`idrow chart-header${ROW_CLASS[fit]}`}>
        <div className="id-name">
          <h1 className="chart-name" tabIndex={-1}>
            {input.name}
          </h1>
          <div className="sub">
            {L.kind === 'varies' ? (
              // An unknown birth time decides the lagna's sign: the line says it varies and names no sign or degree
              // (the Overview's grammar: the word, the dotted underline and the title, never colour alone).
              <>
                {mode === 'hi' ? (
                  <span lang="sa-Deva" className="deva-label">
                    लग्न
                  </span>
                ) : (
                  <span lang="sa-Latn">Lagna</span>
                )}{' '}
                <span className="vy" title={LAGNA_VARIES_TITLE}>
                  varies
                </span>
              </>
            ) : mode === 'hi' ? (
              <span lang="sa-Deva" className="deva-label">
                {signName(lagna.sign, 'hi')} लग्न
              </span>
            ) : (
              <>
                <span lang="sa-Latn">Lagna</span> <Nm title={lagnaFull !== lagnaName ? lagnaFull : undefined}>{lagnaName}</Nm>
                {/* the Devanagari gloss follows the term it glosses, as in the panel titles (`Rāśi राशि`); English
                    mode has none: there the line names the sign in English and a Sanskrit gloss would name another word;
                    a tight row (shell.css `.idrow.tight .gloss`) drops it */}
                {mode === 'iast' && (
                  <>
                    {' '}
                    <span lang="sa-Deva" className="deva-label gloss">
                      {signName(lagna.sign, 'hi')} लग्न
                    </span>
                  </>
                )}
              </>
            )}
            {L.kind === 'known' && (
              <>
                {' '}
                <Deg value={L.degInSign} />
              </>
            )}
            <span className="sep">·</span>Moon{' '}
            {naks.length > 1 ? (
              // the nakṣatras the Moon passes over the birth date (the engine's list, in time order), one of which is the
              // native's: a stated day-range, true at every birth time on the date, so plain, its title saying so
              // (identity.ts; the inspector's Birth block and the Compare Kuja table write such a range plain)
              <span title={moonOverDayTitle(naks)}>
                {naks.map((n, i) => (
                  <Fragment key={i}>
                    {i > 0 && ' or '}
                    <Nm mode={nakMode}>{n}</Nm>
                  </Fragment>
                ))}
              </span>
            ) : (
              <>
                <Nm mode={nakMode}>{naks[0]}</Nm>
                {M.pada !== null ? (
                  <>
                    {' '}
                    <span className="num">{num(M.pada)}</span>
                  </>
                ) : (
                  <>
                    ,{' '}
                    <span className="vy" title={PADA_VARIES_TITLE}>
                      pāda varies
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        {folded ? (
          <button type="button" className="hchip id-disc" aria-expanded={metaOpen} aria-controls={metaId} title="Birth date, time and place" onClick={() => setMetaOpen((o) => !o)}>
            <span className="hchip-t">Born</span>
            <Icon name="chevd" size={12} />
          </button>
        ) : (
          meta
        )}
        <div className="id-chips">
          {/* A compact row (useRowFit, shell.css `.idrow.compact`): the label and keycaps give way and the chip is the
              pencil alone; the name, the tooltip and aria-keyshortcuts keep the words and the chord. */}
          <button type="button" className="hchip edit" aria-label="Edit birth data" aria-keyshortcuts="Meta+E" title="Edit birth data (Command-E)" onClick={props.onEdit}>
            <Icon name="pencil" size={12} />
            <span className="hchip-t">Edit</span>
            <Keys chord="mod+e" />
          </button>
          {/* A tight or stacked row keeps the clock and the value; the word stays in the tooltip (and, on the button, in
              its accessible name, which starts with the words drawn). With a ladder to show, the chip opens the
              Overview's Sandhi state (IN-sandhi §2). */}
          {acc &&
            (props.onSandhi ? (
              <button
                type="button"
                className="hchip acc"
                aria-label={`Time ${acc === 'unknown' ? 'unknown' : acc}: birth-time sensitivity`}
                title={`${acc === 'unknown' ? 'Birth time unknown' : `Birth time accurate to ${acc}`}: show the birth-time sensitivity (Sandhi Ladder)`}
                onClick={props.onSandhi}
              >
                <Icon name="clock" size={12} />
                <span className="hchip-t">Time</span> <b className="num">{accText}</b>
              </button>
            ) : (
              <span className="hchip acc" title={acc === 'unknown' ? 'Birth time unknown' : `Birth time accurate to ${acc}`}>
                <Icon name="clock" size={12} />
                <span className="hchip-t">Time</span> <b className="num">{accText}</b>
              </span>
            ))}
          <InstrumentHeaderChips tabId={activeTab?.id ?? null} />
          <span
            className="hchip ayan"
            title={`Ayanāṃśa${ayValue ? '' : ` ${ayanamsaName(ayanamsa.mode)} ${num(degMinSec(ayanamsa.displayDeg))}`}, ${chart.settings.core.ayanamsa.display === 'true' ? 'true (with nutation)' : 'mean'}${ayVaries ? `. ${ayVaries}` : ''}`}
          >
            {ayanamsaName(ayanamsa.mode)}{' '}
            {ayVaries ? (
              <span className={ayValue ? 'vy' : 'vy visually-hidden'} title={ayVaries}>
                <Deg value={ayanamsa.displayDeg} unit="dms" bold />
                <SrText>{VARIES_SR}</SrText>
              </span>
            ) : (
              <Deg value={ayanamsa.displayDeg} unit="dms" bold className={ayValue ? 'num' : 'num visually-hidden'} />
            )}
          </span>
          <SavedChartChip />
          <InfoNotes chart={chart} />
          <CalcMenu profile={props.profile} short={props.profileShort} name={calcName} onSettings={props.onSettings} onShortcuts={props.onShortcuts} onHelp={props.onHelp} />
        </div>
      </div>
      {folded && (
        <div className="id-fold" hidden={!metaOpen}>
          {meta}
        </div>
      )}
      <WarningBanner chart={chart} />
    </>
  )
}

/**
 * How the calculation chip names the profile: in `full` ("Default calculation"), by its one `word` ("Default": a
 * `brief` identity row), or not at all (`icon`: a lean, terse, bare or stacked row, the sliders icon and chevron alone).
 */
type CalcName = 'full' | 'word' | 'icon'

/** The share of a chip that must be on the screen for it to count as seen (useChipsSeen). */
const SEEN_RATIO = 0.99

/**
 * Which of the chips that say a status bar item again are wholly on the screen: the calculation chip (`.hchip.profile`)
 * and the ayanāṃśa chip (`.hchip.ayan`). The observer's root is the viewport, and an intersection is clipped by every
 * scrolling ancestor, so a chip the content region (a short window's flowing header) has scrolled out, even in part,
 * is not seen. Its threshold is just under 1 because a ratio at a fractional zoom can fall a hair short of 1 for a
 * chip that is whole (a cut under a quarter pixel of a 24 px chip is not a cut anyone sees).
 */
function useChipsSeen(row: RefObject<HTMLElement | null>): Restated {
  const [seen, setSeen] = useState<Restated>({ profile: true, ayanamsa: true })
  useEffect(() => {
    const el = row.current
    if (!el) return
    const chips = new Map<Element, keyof Restated>()
    const profile = el.querySelector('.id-chips .hchip.profile')
    const ayanamsa = el.querySelector('.id-chips .hchip.ayan')
    if (profile) chips.set(profile, 'profile')
    if (ayanamsa) chips.set(ayanamsa, 'ayanamsa')
    const io = new IntersectionObserver(
      (entries) => {
        const next: Partial<Restated> = {}
        for (const e of entries) {
          const k = chips.get(e.target)
          if (k) next[k] = e.isIntersecting && e.intersectionRatio >= SEEN_RATIO
        }
        setSeen((p) => {
          const n = { ...p, ...next }
          return n.profile === p.profile && n.ayanamsa === p.ayanamsa ? p : n
        })
      },
      { threshold: SEEN_RATIO },
    )
    for (const c of chips.keys()) io.observe(c)
    return () => io.disconnect()
  }, [row])
  return seen
}

/**
 * The calculation chip and its menu (APG menu button: Settings, Keyboard shortcuts, Help). In a `word` or `icon` chip
 * (CalcName) the full name stays in the tooltip and, visually hidden (the shared `.visually-hidden`, never display:
 * none), in the button's accessible name.
 */
export function CalcMenu(props: { profile: string; short: string; name?: CalcName; onSettings: () => void; onShortcuts: () => void; onHelp: () => void }): React.JSX.Element {
  const name = props.name ?? 'full'
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDown = (e: MouseEvent): void => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])
  const pick = (f: () => void): void => {
    setOpen(false)
    // Focus returns to the chip first, so a dialog the item opens restores focus there when it closes.
    btn.current?.focus()
    f()
  }
  const { display } = useApp()
  // A single-key chord is inert while single-key shortcuts are off (D29), so the item does not advertise it then.
  const live = (chord: string): string | undefined => (isSingleKey(chord) && !display.ui.singleKeyShortcuts ? undefined : chord)
  const items: { label: string; chord?: string; run: () => void }[] = [
    { label: 'Calculation settings…', chord: live('mod+,'), run: props.onSettings },
    { label: 'Keyboard shortcuts', chord: live('?'), run: props.onShortcuts },
    { label: 'Help and credits', run: props.onHelp },
  ]
  return (
    <span
      className="pop-anchor"
      onKeyDown={(e) => {
        if (!open) return
        const list = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        const i = list.indexOf(document.activeElement as HTMLElement)
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          setOpen(false)
          btn.current?.focus()
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
        } else if (e.key === 'Tab') setOpen(false)
      }}
    >
      <button
        ref={btn}
        type="button"
        className="hchip profile"
        aria-haspopup="menu"
        aria-expanded={open}
        title={name !== 'full' ? props.profile : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="sliders" size={12} />
        {name === 'word' ? (
          <>
            <b aria-hidden="true">{props.short}</b>
            <span className="visually-hidden">{props.profile}</span>
          </>
        ) : (
          <b className={name === 'icon' ? 'visually-hidden' : undefined}>{props.profile}</b>
        )}
        <Icon name="chevd" size={12} />
      </button>
      {open && (
        <div ref={menu} className="popover menu" role="menu" aria-label="Calculation">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-i"
              aria-keyshortcuts={it.chord ? ariaKeys(it.chord) : undefined}
              onClick={() => pick(it.run)}
            >
              <span>{it.label}</span>
              {it.chord && <Keys chord={it.chord} />}
            </button>
          ))}
        </div>
      )}
    </span>
  )
}
