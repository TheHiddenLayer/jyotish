/**
 * Command palette (⌘K; DESIGN §5 Command palette, plan-redesign §3.11): grouped Views / Charts / Commands, fuzzy
 * subsequence match underlined, filtered through `useDeferredValue` (P13), a preview pane, and a footer that lists
 * only the grammar that works. ↑ ↓ move, ↵ runs and closes, ⌘↵ runs and keeps the palette open, Esc closes (focus
 * returns to the opener the shell recorded, else the chart name).
 *
 * The preview is a picture of the selected row, not a second interface: the chart is drawn with the existing
 * ChartView, hidden from assistive technology and inert (the row's accessible name already says what it is), and the
 * pane is not a live region (the combobox announces the active option). A view row previews what the view holds
 * (viewRegistry `preview`, fuller than the row's detail, which the pane never repeats); a chart row its place and birth
 * time, the chart, Lagna and Moon, and the positions; any other row its title. A saved chart's preview is asked for
 * from an effect (`requestPreview`), never fetched while rendering.
 */
import { Fragment, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { formatClock, formatDate, toNumerals } from '@shared/format'
import type { ChartResult } from '@shared/types'
import { ChartView } from '../components/ChartView'
import { Icon } from '../components/Icon'
import { Part } from '../components/PanchangaBlock'
import { Deg, focusDropped, Keys, Nm, restoreFocus, Txt } from '../components/ui'
import { placeText } from '../model/format'
import { nakshatraName, nakshatraNameMode, pointAbbr, signAbbr, signName } from '../model/names'
import { birthWallParts, chartZone, fmtBirth, formatOffset, zoneAbbr } from '../model/time'
import { vargaTitle } from '../model/vargaNames'
import { useApp } from '../state'
import { enterCommand, highlightRuns, paletteQuery, paletteRows, SEARCH_PLACEHOLDER, type Command, type RankedCommand } from './commands'
import { LAGNA_VARIES_TITLE, lagnaFact, moonFact, moonOverDayTitle, PADA_VARIES_TITLE, POSITION_VARIES_TITLE, positionVaries, SIGN_VARIES_TITLE, signVaries, workingMoment, workingWords } from './identity'
import { ariaKeys } from './keymap'

const PGRID = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const

export function CommandPalette(props: {
  commands: readonly Command[]
  onClose: () => void
  previewChart: (c: Command) => ChartResult | null
  /** Ask for the preview of a row whose chart is not computed yet (a saved chart). */
  requestPreview: (c: Command) => void
  /** Where focus goes back on close (the shell records it when it opens the palette). */
  opener: HTMLElement | null
}): React.JSX.Element {
  const { onClose, requestPreview, opener } = props
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  // The selected row, reset to the first whenever the (deferred) query changes.
  const [selState, setSelState] = useState({ q: '', i: 0 })
  const sel = selState.q === deferred ? selState.i : 0
  const setSel = (f: number | ((i: number) => number)): void => setSelState({ q: deferred, i: typeof f === 'function' ? f(sel) : f })
  const input = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const lid = useId()
  const q = paletteQuery(deferred).query
  const groups = useMemo(() => paletteRows(props.commands, deferred), [props.commands, deferred])
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const cur: RankedCommand | undefined = flat[Math.min(sel, flat.length - 1)]
  const indexOf = useMemo(() => new Map(flat.map((it, i) => [it, i])), [flat])

  useEffect(() => {
    input.current?.focus()
    const node = rootRef.current
    return () => {
      // Back to the opener, unless the command that closed the palette has already put focus somewhere (a view's
      // heading, a dialog): only focus the palette's unmount dropped is restored.
      requestAnimationFrame(() => {
        if (focusDropped(node)) restoreFocus(opener)
      })
    }
  }, [opener])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [sel])
  const curCmd = cur?.cmd
  useEffect(() => {
    if (curCmd) requestPreview(curCmd)
  }, [curCmd, requestPreview])

  const run = (c: Command | undefined, keep: boolean): void => {
    if (!c) return
    if (!keep) onClose()
    c.run({ keepOpen: keep })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      onClose()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (flat.length) setSel((s) => (Math.min(s, flat.length - 1) + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // the field's own query, which the deferred list may not have drawn yet (`enterCommand`)
      run(enterCommand(props.commands, query, deferred, sel), e.metaKey || e.ctrlKey)
    } else if (e.key === 'Tab') {
      e.preventDefault() // the palette is modal: focus stays in the field
    }
  }
  const optId = (i: number): string => `${lid}-o${i}`
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={rootRef} className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKey}>
        <div className="pal-in">
          <Icon name="search" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={lid}
            aria-autocomplete="list"
            aria-activedescendant={cur ? optId(indexOf.get(cur) ?? 0) : undefined}
            aria-label="Search charts, views and commands"
            placeholder={SEARCH_PLACEHOLDER}
            value={query}
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="pal-body">
          <div className="pal-list" role="listbox" id={lid} ref={listRef} aria-label="Results">
            {groups.map((g) => (
              <div key={g.group} role="group" aria-label={g.group}>
                <div className="pal-g" aria-hidden="true">
                  {g.group}
                </div>
                {g.items.map((it) => {
                  const i = indexOf.get(it) ?? 0
                  const on = it === cur
                  return (
                    <div
                      key={it.cmd.id}
                      id={optId(i)}
                      role="option"
                      aria-selected={on}
                      // The name is the title, then the detail after a comma; the underlined match runs and the
                      // keycaps are visual only (the chord is in aria-keyshortcuts).
                      aria-label={it.cmd.detail ? `${it.cmd.title}, ${it.cmd.detail}` : it.cmd.title}
                      aria-keyshortcuts={it.cmd.keys ? ariaKeys(it.cmd.keys) : undefined}
                      className="pal-i"
                      onMouseMove={() => sel !== i && setSel(i)}
                      onClick={(e) => run(it.cmd, e.metaKey || e.ctrlKey)}
                    >
                      <Icon name={it.cmd.icon} size={14} />
                      <span className="d">
                        <span className="m">{highlightRuns(it.cmd.title, it.hits).map((r, k) => (r.hit ? <u key={k}>{r.text}</u> : <Txt key={k}>{r.text}</Txt>))}</span>
                        {it.cmd.detail && (
                          <span className="t3">
                            <Txt>{it.cmd.detail}</Txt>
                          </span>
                        )}
                      </span>
                      {it.cmd.keys ? <Keys chord={it.cmd.keys} /> : <span />}
                    </div>
                  )
                })}
              </div>
            ))}
            {!flat.length && <p className="pal-empty">Nothing matches “{q.trim()}”.</p>}
          </div>
          <Preview cmd={cur?.cmd} chart={cur ? props.previewChart(cur.cmd) : null} />
        </div>
        <div className="pal-foot" aria-hidden="true">
          <span>
            <Keys chord="arrowup" />
            <Keys chord="arrowdown" /> move
          </span>
          <span>
            <Keys chord="enter" /> run
          </span>
          <span>
            <Keys chord="mod+enter" /> run, keep open
          </span>
          <span>
            <code>&gt;</code> commands only
          </span>
          <span className="sp" />
          <span>
            <Keys chord="escape" /> close
          </span>
        </div>
      </div>
    </div>
  )
}

function Preview({ cmd, chart }: { cmd: Command | undefined; chart: ChartResult | null }): React.JSX.Element {
  if (!cmd) return <div className="pal-prev" />
  const text = cmd.preview?.kind === 'text' ? cmd.preview.text : null
  return (
    <div className="pal-prev">
      <div className="pt">
        <Txt>{cmd.title}</Txt>
      </div>
      {text && (
        <p className="rule">
          <Txt>{text}</Txt>
        </p>
      )}
      {chart && <ChartPreview chart={chart} />}
    </div>
  )
}

/**
 * A chart row's preview: the chart header's Born grammar, the chart, its Lagna and Moon, and the positions. An unknown
 * birth time states nothing it decides (shell/identity.ts, as the header): `time unknown`, then the working moment with
 * its own offset inside one span under the header's title, `working 12:00 IST (UTC+05:30)`, never the offset as a field
 * of its own (SCOPE C170, C175: New York's 2021-11-07 began on EDT, and such a field read as the date's one offset);
 * `Lagna varies · Moon Puṣya or Āśleṣā`, `As varies`, and the other positions, the working moment's, each part marked
 * where its text can change (PositionsGrid). Every figure in the display's numerals (the offset and the pāda were Latin
 * beside Devanagari dates).
 */
function ChartPreview({ chart: c }: { chart: ChartResult }): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  const zone = chartZone(c.input, c.time)
  const abbr = zoneAbbr(c.time.jdUt, zone, c.input.place.countryCode, c.time.offsetMinutes)
  const offset = toNumerals(c.time.offsetMinutes !== null ? formatOffset(c.time.offsetMinutes) : zone.label, numerals)
  const working = workingMoment(c, zone)
  return (
    <>
      {/* The chart header's Born grammar: the zone's short name joins the clock; a known time's offset is its own item,
          an unknown time's is the working moment's, inside its span (C170, C175). */}
      <p className="rule">
        {placeText(c.input.place)} ·{' '}
        {working ? (
          <>
            <span className="num">{formatDate(birthWallParts(c.input, c.time, zone), display.format.date, numerals)}</span> · <span className="nw">time unknown</span> ·{' '}
            <span
              className="nw"
              title={`The birth time is unknown: the chart is ${workingWords(working)}, ${formatClock(working.wall, { clock: display.format.clock, showSeconds: true, numerals })}${abbr ? ` ${abbr}` : ''}, as a working assumption.`}
            >
              working{' '}
              <span className="num">
                {formatClock(working.wall, { clock: display.format.clock, numerals })}
                {abbr && ` ${abbr}`} ({offset})
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="num">
              {fmtBirth(c.input, c.time, zone, display, false)}
              {abbr && ` ${abbr}`}
            </span>{' '}
            · <span className="num">{offset}</span>
          </>
        )}
      </p>
      {/* A picture of the chart: the row names it; nothing in it takes focus or is read twice. */}
      <div className="pal-chart" aria-hidden="true" inert>
        <ChartView chart={c} varga="D1" chartId="palette-preview" title={vargaTitle('D1')} compact reference />
      </div>
      <PreviewFacts chart={c} />
      <PositionsGrid chart={c} />
    </>
  )
}


/**
 * The preview's positions (`As Sc 2°44′`, the grahas' signs and degrees), in the label script as the chart, the facts
 * line and the inspector write them (`ल मी 8°38′`, `सू सिं 5°55′` in Devanagari, each Devanagari run tagged `sa-Deva`
 * in its face; INT-R w2a close: the grid alone had kept Latin keys and signs under a Devanagari chart). An unknown birth
 * time: the positions are the working moment's, and each PART of a cell is marked on its own, by the fact it states
 * (W14), as the Overview's Rāśi and Longitude cells and the inspector's position split them: the graha's key never (a
 * graha is always itself); its sign where the engine lists `bodies.<P>.sign` (`signVaries`: Saturn at 29°58′ Leo
 * retrograde on 15 Mar 1980, Virgo before dawn); its degrees where their text can change over the birth date
 * (`positionVaries`: the engine's range of the longitude written at both ends). Each mark is the shared varies mark
 * (`Part`: greyed, dotted, titled, said), so `गु सिं 9°15′` dots `9°15′` alone and Jupiter's Siṃha, held all day, keeps
 * its ink (residue QA 1150: one mark over key, sign and degrees had dotted all three). A graha that reads the same all
 * day (Jupiter `Ar 6°01′` on 23 Aug 1987) is stated plain. The lagna's degree is stated nowhere, as the facts line and
 * the header leave it out: where the birth time decides its sign its cell says `As varies` (`ल varies`, as the header's
 * `लग्न varies`), the word `varies` marked and titled as the header's, the key in the text ink (never the saffron of a
 * fixed lagna); where the sign holds all day it names the sign alone, plain. The grid is one varies line (base.css
 * `.vy-line`, W18): its marks sit in different cells, so the line gives every rule in it one depth (0.42em of the
 * grid's 11 px where any mark holds Devanagari).
 */
export function PositionsGrid({ chart: c }: { chart: ChartResult }): React.JSX.Element {
  const { display } = useApp()
  const L = lagnaFact(c)
  const script = display.labels.script
  const run = (text: string): React.ReactNode => (script === 'hi' ? <Nm mode="hi">{text}</Nm> : text)
  return (
    <div className="pgrid vy-line">
      {PGRID.map((p) => {
        // the lagna's key in the lagna hue only where its sign is stated: an open lagna's As is never the saffron of a
        // fixed one (the chart beside it greys its As, chart.css `.tk.vy`; the facts line writes `Lagna varies` plain)
        const key = <b className={p === 'As' && L.kind !== 'varies' ? 'lg' : undefined}>{run(pointAbbr(p, display))}</b>
        if (p === 'As') {
          if (L.kind === 'varies')
            return (
              <span key={p}>
                {key}{' '}
                <span className="vy" title={LAGNA_VARIES_TITLE}>
                  varies
                </span>
              </span>
            )
          return (
            <span key={p}>
              {key} {run(signAbbr(L.sign, script))}
              {L.kind === 'known' && (
                <>
                  {' '}
                  <Deg value={L.degInSign} />
                </>
              )}
            </span>
          )
        }
        const pos = c.bodies[p]
        return (
          <span key={p}>
            {key}{' '}
            <Part on={signVaries(c, p)} vyTitle={SIGN_VARIES_TITLE}>
              {run(signAbbr(pos.sign, script))}
            </Part>{' '}
            <Part on={positionVaries(c, p)} vyTitle={POSITION_VARIES_TITLE}>
              <Deg value={pos.degInSign} />
            </Part>
          </span>
        )
      })}
    </div>
  )
}

/**
 * The preview's Lagna and Moon, built as the chart header's sub line builds them (ChartHeader): the lagna in the label
 * mode (in Devanagari `<sign> लग्न`, `लग्न varies`), the nakṣatras in their own script and tag (`nakshatraNameMode`: a
 * Devanagari name style beside Latin labels is `sa-Deva`, set in its face; the preview wrote it untagged in the label
 * mode's), and on an unknown birth time the same words and marks (identity.ts: `varies` marked, the birth date's
 * nakṣatras a stated day-range, plain and titled). `Lagna` and `Moon` are keys.
 */
export function PreviewFacts({ chart: c }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const L = lagnaFact(c)
  const M = moonFact(c)
  const naks = M.nakshatras.map((i) => nakshatraName(i, display))
  const nakMode = nakshatraNameMode(display)
  const deg = L.kind === 'known' && (
    <>
      {' '}
      <Deg value={L.degInSign} />
    </>
  )
  return (
    <p className="facts">
      {L.kind === 'varies' ? (
        <>
          {mode === 'hi' ? <Nm mode="hi">लग्न</Nm> : <span lang="sa-Latn">Lagna</span>}{' '}
          <span className="vy" title={LAGNA_VARIES_TITLE}>
            varies
          </span>
        </>
      ) : mode === 'hi' ? (
        // the header's Devanagari order, the sign before the word (`कर्क लग्न`); the sign and degree take the lagna hue
        <>
          <Nm mode="hi">
            <span className="lg">{signName(L.sign, 'hi')}</span> लग्न
          </Nm>
          {deg && <span className="lg">{deg}</span>}
        </>
      ) : (
        <>
          <span lang="sa-Latn">Lagna</span>{' '}
          <span className="lg">
            <Nm>{signName(L.sign, mode)}</Nm>
            {deg}
          </span>
        </>
      )}{' '}
      · Moon{' '}
      {naks.length > 1 ? (
        // the birth date's nakṣatras: a stated day-range, true at every birth time, plain and titled (identity.ts)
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
              <span className="num">{toNumerals(String(M.pada), display.format.numerals)}</span>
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
    </p>
  )
}
