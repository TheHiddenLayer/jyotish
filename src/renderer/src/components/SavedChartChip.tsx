/**
 * Save state of the open chart (plan-redesign §2.1 status bar: "Saved", "Sample chart, not saved", "Not saved"), and the
 * saved-chart chip of the chart header (plan-fixes E17 item 5).
 *
 * The chip shows on every section of a tab whose chart differs from its saved file, in settings ("Saved with other
 * settings", with how many) or in its birth moment ("Time zone data changed", "Birth time resolution changed", "Birth
 * moment changed"); it is absent otherwise and for an unsaved chart. Its popover (U1b's `.pop-anchor` / `.popover` /
 * `.pop-list` / `.menu-i`, as the header's ⓘ notes and calculation menu) lists each difference in words and offers what
 * model/saved.ts says applies (`chipActions`): apply the chart's saved settings to the app (with Undo, and saying what
 * did not apply, and what was left as it is because its saved value cannot be read), re-resolve (a preview of both
 * resolutions, written to the file only on accept, with the dialog saying exactly what is written), the saved offset or
 * the current settings' one, or the birth data form. All of it reads the tab's own context (`tabContext`): a tab whose
 * file was deleted, or that was saved anew as another file, has no chip.
 * Every value comes from the engine or the file (D24); this file formats and dispatches only. `SavedChipMenu` and
 * `ReresolveTable` are the chip's and the dialog's content, rendered by test/ui/openChart.test.ts.
 */
import { useEffect, useId, useRef, useState } from 'react'
import type { ChartResult } from '@shared/types'
import { EngineCallError } from '../api'
import { plural } from '../model/format'
import { signName, type LabelMode } from '../model/names'
import { acceptReresolution, applySavedSettings, reresolvedChart, setSavedInstant } from '../model/openChart'
import {
  chipActions,
  listText,
  notAppliedText,
  offsetPair,
  reresolveCopy,
  reresolveSide,
  runningText,
  savedChip,
  settingChangeText,
  tabContext,
  type ChipAction,
  type ReresolveSide,
  type SavedChip,
} from '../model/saved'
import { carriedPeriod, replaceAction, useWorkspace, type ChartTab } from '../shell/workspace'
import { useApp, useNow } from '../state'
import { Icon } from './Icon'
import { Deg, Dialog, Nm, Txt } from './ui'

export type SaveState = 'saved' | 'sample' | 'unsaved'

export function saveStateText(s: SaveState): string {
  return s === 'saved' ? 'Saved' : s === 'sample' ? 'Sample chart, not saved' : 'Not saved'
}

/** An error's message for a toast (an engine error's code is for the log, not the reader). */
function messageOf(e: unknown): string {
  return e instanceof EngineCallError || e instanceof Error ? e.message : String(e)
}

/** How many differences a toast names before `and n more`. */
const TOAST_CHANGES = 2

/**
 * The popover's content: each setting that differs, one bullet each, so the list holds exactly what the chip counts
 * (`Saved with other settings 2`, two bullets); then the birth moment's note, which is what those settings (or the zone
 * data) do to the time, not another setting, under a rule and without a bullet (it was a third bullet under a 2); then
 * the menu of what applies (`chipActions`, in that order).
 */
export function SavedChipMenu({ chip, onRun }: { chip: SavedChip; onRun: (a: ChipAction['id']) => void }): React.JSX.Element {
  const actions = chipActions(chip)
  return (
    <>
      {chip.changes.length > 0 && (
        <ul className="pop-list">
          {chip.changes.map((c) => (
            <li key={c.key}>
              <Txt>{settingChangeText(c)}</Txt>
            </li>
          ))}
        </ul>
      )}
      {chip.time && (
        <p className={`pop-note${chip.changes.length > 0 ? ' after' : ''}`}>
          <Txt>{chip.time.text}</Txt>
        </p>
      )}
      {actions.length > 0 && (
        <div className="menu">
          {actions.map((a) => (
            <button key={a.id} type="button" className="menu-i" onClick={() => onRun(a.id)}>
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export function SavedChartChip(): React.JSX.Element | null {
  const { activeTab: tab, dispatch } = useWorkspace()
  const { api, calc, setCalc, notify, announce } = useApp()
  // Open state belongs to one tab: switching tabs closes the popover and the preview.
  const [openFor, setOpenFor] = useState<string | null>(null)
  const [previewFor, setPreviewFor] = useState<ChartTab | null>(null)
  const busy = useRef(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const id = useId()
  const ctx = tab ? tabContext(tab) : null
  const chip = tab ? savedChip(tab) : null
  const open = chip !== null && tab !== null && openFor === tab.id
  useEffect(() => {
    if (!open) return
    pop.current?.querySelector<HTMLElement>('.menu-i')?.focus()
    const onDown = (e: MouseEvent): void => {
      if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpenFor(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])
  if (!tab || !chip || !ctx) return previewFor && previewFor.id === tab?.id ? <ReresolveDialog at={previewFor} onClose={() => setPreviewFor(null)} /> : null

  const name = tab.chart.input.name
  const instant = async (which: 'saved' | 'auto', said: string): Promise<void> => {
    try {
      const o = await setSavedInstant(api, tab, calc, which)
      dispatch(replaceAction(tab.id, o, await carriedPeriod(api, tab, o.chart)))
      announce(said)
    } catch (e) {
      notify(`The chart could not be recomputed: ${messageOf(e)}`, 'error')
    }
  }
  const apply = async (): Promise<void> => {
    try {
      const done = await applySavedSettings(api, ctx, calc, setCalc)
      if (!done) return // nothing changed: setCalc said why
      const undo = { label: 'Undo', run: () => void setCalc(done.undo) }
      // The settings whose saved values cannot be read stay as they are, and the toast says so.
      const kept = notAppliedText(done.skipped, TOAST_CHANGES)
      const also = kept ? ` ${kept}` : ''
      const left = done.remaining
      if (left.length === 0) {
        notify({ pre: 'Applied the settings saved with ', obj: name, post: ` (${plural(done.count, 'setting')}); they now apply to every chart.${also}` }, 'success', undo)
        return
      }
      const named = left.slice(0, TOAST_CHANGES).map(settingChangeText)
      notify({ pre: 'Applied the settings saved with ', obj: name, post: ` in part; still different: ${listText(named, left.length - named.length)}.${also}` }, 'error', undo)
    } catch (e) {
      notify(`The saved settings could not be applied: ${messageOf(e)}`, 'error')
    }
  }
  // An action closes the popover and returns focus to the chip first, so a dialog it opens restores focus there.
  const run = (a: ChipAction['id']): void => {
    setOpenFor(null)
    btn.current?.focus()
    if (busy.current) return
    const work: Promise<void> | void =
      a === 'apply'
        ? apply()
        : a === 'reresolve'
          ? setPreviewFor(tab)
          : a === 'useSaved'
            ? instant('saved', 'Shown with the offset saved with this chart.')
            : a === 'useCurrent'
              ? instant('auto', 'Shown at the birth moment of the current settings.')
              : dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: true } })
    busy.current = true
    void Promise.resolve(work).finally(() => {
      busy.current = false
    })
  }

  return (
    <>
      <span
        className="pop-anchor"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation()
            e.nativeEvent.stopImmediatePropagation()
            setOpenFor(null)
            btn.current?.focus()
          }
        }}
        onBlur={(e) => {
          if (open && !e.currentTarget.contains(e.relatedTarget as Node | null) && e.relatedTarget !== null) setOpenFor(null)
        }}
      >
        <button
          ref={btn}
          type="button"
          className="hchip"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-haspopup="dialog"
          aria-label={chip.count ? `${chip.label}: ${plural(chip.count, 'setting')}` : chip.label}
          onClick={() => setOpenFor(open ? null : tab.id)}
        >
          <Icon name="warn" size={12} />
          {/* A `terse` identity row (shell.css) draws a settings chip's count and noun as one phrase, `⚠ 2 settings`,
              for its long words and count: it always says what it counts. */}
          <span className={chip.count !== null ? 'sc-long' : undefined}>{chip.label}</span>
          {chip.count !== null && (
            <>
              <b className="num sc-long">{chip.count}</b>
              <span className="sc-short">
                <b className="num">{chip.count}</b> {chip.count === 1 ? 'setting' : 'settings'}
              </span>
            </>
          )}
        </button>
        {open && (
          <div ref={pop} id={id} className="popover" role="dialog" aria-label={chip.label}>
            <SavedChipMenu chip={chip} onRun={run} />
          </div>
        )}
      </span>
      {previewFor && previewFor.id === tab.id && <ReresolveDialog at={previewFor} onClose={() => setPreviewFor(null)} />}
    </>
  )
}

/** The Lagna and running-periods cells of one side of the preview. */
function sideCells(side: ReresolveSide, mode: LabelMode): { lagna: React.JSX.Element; running: React.JSX.Element } {
  return {
    lagna: side.lagna ? (
      <>
        <Nm mode={mode}>{signName(side.lagna.sign, mode)}</Nm> <Deg value={side.lagna.degInSign} />
      </>
    ) : (
      <>—</>
    ),
    running: <Nm mode={mode}>{runningText(side.running, mode)}</Nm>,
  }
}

/** The preview's table: the offset, the Lagna and the Viṃśottarī periods running now, as saved and as re-resolved. */
export function ReresolveTable({ saved, fresh, savedOffset, mode }: { saved: ReresolveSide; fresh: ReresolveSide; savedOffset: number; mode: LabelMode }): React.JSX.Element {
  const [offSaved, offNow] = offsetPair(savedOffset, fresh.offsetMinutes ?? savedOffset)
  const a = sideCells(saved, mode)
  const b = sideCells(fresh, mode)
  return (
    <table className="data-table compact">
      <thead>
        <tr>
          <td />
          <th scope="col">Saved</th>
          <th scope="col">Re-resolved</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Offset</th>
          <td>
            <span className="num">{offSaved}</span>
          </td>
          <td>
            <span className="num">{offNow}</span>
          </td>
        </tr>
        <tr>
          <th scope="row">Lagna</th>
          <td>{a.lagna}</td>
          <td>{b.lagna}</td>
        </tr>
        <tr>
          <th scope="row">
            <Txt>Viṃśottarī now</Txt>
          </th>
          <td>{a.running}</td>
          <td>{b.running}</td>
        </tr>
      </tbody>
    </table>
  )
}

/**
 * "Re-resolve" (plan-fixes E17 item 2): the offset, the Lagna and the Viṃśottarī periods running now, as saved and as
 * re-resolved; the file is written only on "Re-resolve and save", and the dialog says exactly what that writes
 * (`reresolveCopy`). "Keep saved" has the focus.
 */
function ReresolveDialog({ at, onClose }: { at: ChartTab; onClose: () => void }): React.JSX.Element | null {
  const { api, calc, mode, notify } = useApp()
  const { dispatch } = useWorkspace()
  const now = useNow()
  const keep = useRef<HTMLButtonElement>(null)
  const [next, setNext] = useState<{ chart: ChartResult | null } | { error: string } | null>(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let alive = true
    reresolvedChart(api, at, calc).then(
      (chart) => alive && setNext({ chart }),
      (e: unknown) => alive && setNext({ error: messageOf(e) }),
    )
    return () => {
      alive = false
    }
  }, [api, at, calc])
  const ctx = tabContext(at)
  if (!ctx) return null
  const copy = reresolveCopy(ctx, at.chart)
  const chart = next && 'chart' in next ? next.chart : null
  const accept = async (c: ChartResult): Promise<void> => {
    if (saving) return
    setSaving(true)
    try {
      const o = await acceptReresolution(api, at, calc, c)
      dispatch(replaceAction(at.id, o, await carriedPeriod(api, at, o.chart)))
      dispatch({ t: 'libraryStale' })
      notify({ pre: 'Re-resolved ', obj: at.chart.input.name, post: copy.done }, 'success')
      onClose()
    } catch (e) {
      setSaving(false)
      notify(`The re-resolved chart was not saved: ${messageOf(e)}`, 'error')
    }
  }
  return (
    <Dialog
      title={copy.title}
      onClose={onClose}
      initialFocus={keep}
      footer={
        <>
          <button ref={keep} type="button" className="btn" onClick={onClose}>
            Keep saved
          </button>
          {chart && (
            <button type="button" className="btn primary" aria-disabled={saving || undefined} onClick={() => void accept(chart)}>
              Re-resolve and save
            </button>
          )}
        </>
      }
    >
      <p>{copy.lead}</p>
      {next === null ? (
        <p className="muted">Computing…</p>
      ) : 'error' in next ? (
        <p>The chart could not be re-resolved: {next.error}</p>
      ) : chart === null ? (
        <p>This clock time has no single offset now, so it cannot be re-resolved here. Edit the birth data to choose a reading.</p>
      ) : (
        <>
          <ReresolveTable saved={reresolveSide(at.chart, now)} fresh={reresolveSide(chart, now)} savedOffset={ctx.resolved.offsetMinutes} mode={mode} />
          <p>{copy.writes}</p>
        </>
      )}
    </Dialog>
  )
}
