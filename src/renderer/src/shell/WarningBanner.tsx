/**
 * Chart warnings by tier (D22): `warning` and `error` show as a persistent banner under the identity row, dismissible
 * per chart for the session; `info` notes sit behind the header's "ⓘ n" popover. Engine text, except the two
 * wall-time warnings, which the banner words from the chart's own time resolution (wall time, offsets; the engine's
 * message carries machine instants): "01:30 New York time happened twice on 2021-11-07. UTC−05:00 was used; the
 * other reading is UTC−04:00.", the zone's IANA id its tooltip. Dismissing moves focus to the chart name before the
 * banner goes.
 *
 * One entry per warning code (warningText.ts `groupWarnings`; unknown-time §10.3, §16): notes that share a code but say
 * different things (a polar day's four SUNRISE_POLAR notes, one per module) are listed under one head that says what
 * they share and how many there are (`groupHead`), never as four lines that each repeat the cause. The head is the
 * cause every note states, in the engine's own words (a day can lack its next sunrise and keep its own; W4, no renderer
 * copy), and each note then drops it (`groupNote`), so it says only what its module did not compute. Notes that state
 * different causes are headed by their count and kept whole.
 *
 * Unverified (W6): a note whose rule the engine flags unverified (`UNVERIFIED_RULE`: the D5 … D144 vargas, the BPHS
 * literal-text Aṣṭakavarga table, an undetermined Aṣṭottarī applicability) ends in the shared Unverified tag, in the
 * banner and in the ⓘ popover alike, never as a plain fact (`NoteText`).
 *
 * Numerals: every number the banner and the ⓘ popover show follows `display.format.numerals`, the engine's messages
 * included (warningText.ts `messageNumerals`: dates, clocks, offsets, counts and decimals; identifiers such as `D9`
 * and versions keep their digits).
 *
 * In a short window (media.ts SHORT_QUERY: the app zoomed in) the banner is one line: the first entry (a note, or a
 * group's head), cut at the end of the line with an ellipsis, and a disclosure, `1 more ⌄` (`More ⌄` when the only
 * thing hidden is the rest of that note), that opens every note in full, and closes them again (`Less`). A four-line
 * banner had taken a quarter of a 400 px window (INT-R q1). Nothing is lost: the disclosure says what is hidden and
 * shows it whole.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { toNumerals, type Numerals } from '@shared/format'
import type { ChartResult, ChartWarning } from '@shared/types'
import { Icon } from '../components/Icon'
import { Badge, restoreFocus } from '../components/ui'
import { plural } from '../model/format'
import { useApp } from '../state'
import { SHORT_QUERY, useMedia } from './media'
import { groupHead, groupNote, groupWarnings, messageNumerals, warningRuns } from './warningText'

const dismissed = { set: new Set<string>(), v: 0, subs: new Set<() => void>() }

function chartKey(chart: ChartResult): string {
  const { input } = chart
  return `${input.name}|${JSON.stringify(input.dateTime)}|${input.place.lat},${input.place.lon}`
}

function warnKey(chart: ChartResult, w: ChartWarning): string {
  return `${chartKey(chart)}|${w.code}|${w.message}`
}

function dismissWarnings(keys: readonly string[]): void {
  for (const k of keys) dismissed.set.add(k)
  dismissed.v += 1
  for (const fn of dismissed.subs) fn()
}

function useDismissed(): number {
  return useSyncExternalStore(
    (fn) => {
      dismissed.subs.add(fn)
      return () => {
        dismissed.subs.delete(fn)
      }
    },
    () => dismissed.v,
    () => dismissed.v,
  )
}

/**
 * Whether the banner's first line cuts its warning short (a clamped banner, `clamped`): measured on the first item by
 * a ResizeObserver, whose first callback comes on observe (before paint), so again whenever its box or its text changes.
 */
function useFirstCut(list: RefObject<HTMLUListElement | null>, clamped: boolean, text: string): boolean {
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const li = list.current?.firstElementChild
    if (!clamped || !(li instanceof HTMLElement)) return
    const ro = new ResizeObserver(() => setCut(li.scrollWidth > li.clientWidth + 1))
    ro.observe(li)
    return () => ro.disconnect()
  }, [list, clamped, text])
  return clamped && cut
}

/**
 * A note's text, with the shared Unverified grammar when the engine flags its rule unverified (W6: `UNVERIFIED_RULE`, an
 * item never shown as a plain fact): the statement, then the Unverified tag, the tag and the statement's last word in a
 * no-break tail so the tag never starts a line alone (as components/Dasha.tsx `UnverifiedTail`). Any other note is its
 * text alone.
 */
function NoteText({ code, runs }: { code: string; runs: readonly React.ReactNode[] }): React.JSX.Element {
  if (code !== 'UNVERIFIED_RULE') return <>{runs}</>
  // An UNVERIFIED_RULE message is one text run (warningRuns splits only the wall-time warnings); its last word joins the tag.
  const last = runs[runs.length - 1]
  const cut = typeof last === 'string' ? last.search(/\S+\s*$/) : -1
  const head = typeof last === 'string' && cut >= 0 ? [...runs.slice(0, -1), last.slice(0, cut)] : runs
  const word = typeof last === 'string' && cut >= 0 ? last.slice(cut).trimEnd() : ''
  return (
    <>
      {head}
      <span className="uv-tail">
        {word}{' '}
        <Badge kind="unverified">Unverified</Badge>
      </span>
    </>
  )
}

/**
 * A note's sentence as runs, the one way the banner and the ⓘ popover print a note: the banner's own words for the
 * wall-time warnings, else the engine's message with typographic apostrophes (warningText.ts `warningRuns`), its
 * numbers in the display's numerals; a zone run carries its IANA id as its title.
 */
function noteRuns(chart: ChartResult, w: Pick<ChartWarning, 'code' | 'message'>, numerals: Numerals): React.ReactNode[] {
  return warningRuns(chart, w).map((r, j) =>
    r.title ? (
      <span key={j} className="wb-zone" title={r.title}>
        {r.text}
      </span>
    ) : (
      messageNumerals(r.text, numerals)
    ),
  )
}

export function WarningBanner({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  useDismissed()
  const { display } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const short = useMedia(SHORT_QUERY)
  const [open, setOpen] = useState(false)
  const list = chart.warnings.filter((w) => w.severity !== 'info' && !dismissed.set.has(warnKey(chart, w)))
  const clamped = short && !open
  const cut = useFirstCut(listRef, clamped, list.map((w) => w.message).join('|'))
  if (!list.length) return null
  const numerals = display.format.numerals
  const groups = groupWarnings(list)
  const error = list.some((w) => w.severity === 'error')
  const dismiss = (): void => {
    if (ref.current?.contains(document.activeElement)) restoreFocus(null)
    dismissWarnings(list.map((w) => warnKey(chart, w)))
  }
  // A note's sentence (`noteRuns`), less the cause its group's head states.
  const sentence = (w: ChartWarning, cause: string | null = null): React.ReactNode => (
    <NoteText code={w.code} runs={noteRuns(chart, cause === null ? w : { ...w, message: groupNote(w.message, cause) }, numerals)} />
  )
  // The disclosure: in a short window, while anything is hidden (another note, or the rest of the first), or open. A
  // clamped banner shows its first entry's first line: a single note, or a group's head with all its notes hidden.
  const first = groups[0]!
  const hidden = list.length - (first.notes.length === 1 ? 1 : 0)
  const disclose = short && (open || hidden > 0 || cut)
  const discLabel = open ? 'Less' : hidden > 0 ? `${toNumerals(String(hidden), numerals)} more` : 'More'
  return (
    <div ref={ref} className={`wbanner ${error ? 'error' : 'warn'}${clamped ? ' clamped' : ''}`} role={error ? 'alert' : 'status'}>
      <Icon name="warn" size={14} />
      <ul ref={listRef} id={listId} className="wb-list">
        {groups.map((g) => {
          if (g.notes.length === 1) return <li key={g.code}>{sentence(g.notes[0]!)}</li>
          const head = groupHead(g.code, g.notes, numerals)
          return (
            <li key={g.code} className="wb-group">
              <span className="wb-head">
                {head.text}
                {head.count && <span className="wb-count"> · {head.count}</span>}
              </span>
              <ul className="wb-notes">
                {g.notes.map((w, i) => (
                  <li key={i}>{sentence(w, head.cause)}</li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {disclose && (
        <button
          type="button"
          className="btn small wb-more"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((o) => !o)}
        >
          {discLabel}
          <Icon name="chevd" size={12} />
        </button>
      )}
      <button type="button" className="btn small" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  )
}

/** The header's "ⓘ n" chip: info-tier notes in a popover (Esc or a click outside closes it). */
export function InfoNotes({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const notes = chart.warnings.filter((w) => w.severity === 'info')
  const { display } = useApp()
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
  if (!notes.length) return null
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
      <button
        ref={btn}
        type="button"
        className="hchip"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${plural(notes.length, 'note')} from the engine`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="info" size={12} />
        <b className="num">{toNumerals(String(notes.length), display.format.numerals)}</b>
      </button>
      {open && (
        <div ref={pop} id={id} className="popover" role="dialog" aria-label="Notes from the engine">
          <ul className="pop-list">
            {notes.map((w, i) => (
              <li key={i}>
                <NoteText code={w.code} runs={noteRuns(chart, w, display.format.numerals)} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </span>
  )
}
