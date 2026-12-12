/**
 * Settings (plan-redesign §3.9, redesign U8 §2). A vertical tablist "Settings section" on the left: the app's own
 * sections (Appearance, Display, Names and formats, Keyboard, Home place), then the calculation sections (the first
 * named "Calculation"). On the right, a sticky bar with "Find a setting" (across every section, matches highlighted)
 * and "Reset this section", then the section's rows.
 *
 * A row is the setting's label and one-line help, its control, a "Modified" mark with a reset-to-default button when the
 * value is not the default, a Disputed tag with the sources that disagree, an Unverified tag, a note when the
 * shipped default changed since the value was set (D21, shell/DefaultsNotice), and a collapsed "Technical" disclosure
 * holding the settings key and the published sources it cites (the project's own spec sections are not shown). Keys
 * and citations appear nowhere else. A select shows the option's name only ("· default" marks the default); the chosen
 * option's note is a line under the help, "<option> — <note>" (a dash, so a note that opens with its own "Moon:" never
 * reads as a double colon). A number shows its value no finer than its step, its range under it, and says, under that,
 * when a typed value is out of range (the typed text stays), in two clauses that break only between them. Text with
 * IAST words tags them `lang="sa-Latn"` (Txt; the search highlight keeps the tagging).
 *
 * A row is one line of label, Modified mark and control on one baseline, the controls flush with the card's right
 * edge (a switch's On / Off in a fixed width before its box, so every box is in one column on that edge); help, notes
 * and Technical under the label. A check-box group takes the row's width, right under the label and help (Technical
 * stays the row's last part).
 *
 * Focus never drops to the page: a row's reset hands it to the row's control, "Reset this section" stays focusable
 * (aria-disabled when nothing differs), and "Clear the home place" hands it to the place field.
 *
 * "Reset every calculation / display setting" asks first, naming how many settings differ from the defaults (a
 * dialog), and its confirmation offers Undo (the toast's action, DESIGN §5 Toast). The display reset keeps the home
 * place, which has its own section and its own Clear; it also turns the extra chart points off.
 *
 * Calculation changes go through `setCalc` (validated by the engine; the open charts are recomputed); display changes
 * through `setDisplay` (never a computed value).
 */
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toHomePlace } from '@shared/settings/display'
import type { CalcSettings, DeepPartial, DisplaySettings, PendingDefaultChange } from '@shared/types'
import { Icon } from '../components/Icon'
import { PlaceSearch } from '../components/PlaceSearch'
import { Badge, Chevron, Dialog, Txt } from '../components/ui'
import { errorText, unwrap } from '../api'
import { getPath, setPath, type SettingMeta, type SettingOption } from '../model/settingsMeta'
import { latLonText } from '../model/format'
import { NO_OPTIONAL_GROUPS, type OptionalGroups } from '../model/labels'
import {
  changedSettings,
  defaultOf,
  fieldText,
  hitCount,
  isModified,
  markedRuns,
  optionMatches,
  optionText,
  rangeErrorClauses,
  rangeRuns,
  rangeText,
  sameSetting,
  searchSettings,
  sectionById,
  SETTINGS_SECTIONS,
  sourcesText,
  type SettingsScope,
  type SettingsSection,
} from '../model/settingsSearch'
import { changeSentence, curly } from '../shell/defaultsText'
import { useApp } from '../state'

/** The section the next Settings view opens on (a view's "Every varga setting…"), and the last one shown. */
const nav = { requested: null as string | null, last: 'calc:core' }

/** Open Settings on a section (`calc:vargas`): call before opening the Settings route. */
export function requestSettingsSection(id: string): void {
  if (sectionById(id)) nav.requested = id
}

const APP_SECTIONS = SETTINGS_SECTIONS.filter((s) => s.kind === 'app')

/** The line under a section's heading: what its settings change (each app section its own, every calculation one alike). */
const LEDES: Readonly<Record<string, string>> = {
  'app:appearance': 'These change how things look, never a computed value.',
  'app:display': 'These change what the charts and tables show, never a computed value.',
  'app:names': 'These change how names, numbers, dates and times are written, never a computed value.',
  'app:keyboard': 'These change which keys do what, never a computed value.',
  'app:home': 'The place for Home’s Today panel, the Pañcāṅga view and the observer in the Transit view, in place of a chart’s birthplace.',
}
const CALC_LEDE = 'Changing a value here recomputes the open charts.'
const CALC_SECTIONS = SETTINGS_SECTIONS.filter((s) => s.kind === 'calc')

export function SettingsView(): React.JSX.Element {
  const { calc, display, setCalc, setDisplay, groups, setGroups, notify, api } = useApp()
  const [section, setSection] = useState(() => nav.requested ?? nav.last)
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState<readonly PendingDefaultChange[]>([])
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())
  const current = sectionById(section) ?? SETTINGS_SECTIONS[0]!

  useEffect(() => {
    nav.requested = null
  }, [])
  useEffect(() => {
    nav.last = section
  }, [section])
  useEffect(() => {
    let alive = true
    api.pendingDefaultChanges().then(
      (r) => {
        if (alive && r.ok) setPending(r.value)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [api])

  // A calculation setting changes only once the main process has saved it. Until the last save is back, a control
  // shows the value just chosen, so a second quick click (another box of the same list) builds on the first instead
  // of on the value before it, and a box does not spring back while the open charts are recomputed.
  const [chosen, setChosen] = useState<ReadonlyMap<string, unknown>>(() => new Map())
  const saveSeq = useRef(0)
  const valueOf = (scope: SettingsScope, key: string): unknown => (scope === 'calc' && chosen.has(key) ? chosen.get(key) : getPath(scope === 'calc' ? calc : display, key))
  const change = (scope: SettingsScope, key: string, v: unknown): void => {
    const patch = setPath({}, key, v)
    if (scope === 'display') {
      setDisplay(patch as DeepPartial<DisplaySettings>)
      return
    }
    const seq = ++saveSeq.current
    setChosen((m) => new Map(m).set(key, v))
    void setCalc(patch as DeepPartial<CalcSettings>).finally(() => {
      if (saveSeq.current === seq) setChosen(new Map())
    })
  }
  const modified = (s: SettingsSection): SettingMeta[] => (s.scope ? s.items.filter((m) => isModified(s.scope!, m.technical.key, valueOf(s.scope!, m.technical.key))) : [])
  const resetSection = (s: SettingsSection): void => {
    if (!s.scope) return
    let patch: Record<string, unknown> = {}
    for (const m of modified(s)) patch = setPath(patch, m.technical.key, defaultOf(s.scope, m.technical.key))
    if (s.scope === 'calc') void setCalc(patch as DeepPartial<CalcSettings>)
    else setDisplay(patch as DeepPartial<DisplaySettings>)
  }

  // "Reset every … setting": the scope waiting for its confirmation, and how many settings it would change
  const [confirmReset, setConfirmReset] = useState<SettingsScope | null>(null)
  const groupsOn = (Object.keys(NO_OPTIONAL_GROUPS) as (keyof OptionalGroups)[]).filter((k) => groups[k] !== NO_OPTIONAL_GROUPS[k])
  const changedCount = (scope: SettingsScope): number => (scope === 'calc' ? changedSettings('calc', calc).length : changedSettings('display', display).length + groupsOn.length)
  /** Back to the defaults (the home place kept), confirmed with an Undo that restores what was there. */
  const resetEvery = async (scope: SettingsScope): Promise<void> => {
    setConfirmReset(null)
    try {
      const defaults = unwrap(await api.getDefaultSettings())
      if (scope === 'calc') {
        const before = calc
        await setCalc(defaults.calc as DeepPartial<CalcSettings>)
        // setCalc reports a refusal itself; the reset is confirmed only once the saved settings hold it
        const now = await api.getSettings()
        if (!now.ok || !sameSetting(now.value.calc, defaults.calc)) return
        notify('Calculation settings reset to their defaults.', 'success', {
          label: 'Undo',
          run: () => {
            void setCalc(before as DeepPartial<CalcSettings>).then(async () => {
              const back = await api.getSettings()
              if (back.ok && sameSetting(back.value.calc, before)) notify('Calculation settings restored.', 'success')
            })
          },
        })
      } else {
        const before = { display, groups }
        setDisplay({ ...defaults.display, home: display.home } as DeepPartial<DisplaySettings>)
        setGroups(NO_OPTIONAL_GROUPS)
        notify('Display settings reset to their defaults; the home place is kept.', 'success', {
          label: 'Undo',
          run: () => {
            setDisplay(before.display as DeepPartial<DisplaySettings>)
            setGroups(before.groups)
            notify('Display settings restored.', 'success')
          },
        })
      }
    } catch (e) {
      notify(errorText(e), 'error')
    }
  }

  const hits = useMemo(() => searchSettings(query), [query])
  const searching = query.trim().length > 0
  const nHits = hitCount(hits)

  const order = SETTINGS_SECTIONS.map((s) => s.id)
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = order.indexOf(section)
    let j = -1
    if (e.key === 'ArrowDown') j = (i + 1) % order.length
    else if (e.key === 'ArrowUp') j = (i - 1 + order.length) % order.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = order.length - 1
    if (j < 0) return
    e.preventDefault()
    const id = order[j]!
    setSection(id)
    setQuery('')
    tabRefs.current.get(id)?.focus()
  }
  const tab = (s: SettingsSection): React.JSX.Element => (
    <button
      key={s.id}
      ref={(el) => {
        if (el) tabRefs.current.set(s.id, el)
        else tabRefs.current.delete(s.id)
      }}
      type="button"
      role="tab"
      id={`${prefix}-tab-${s.id}`}
      // while Find a setting shows its results no section is shown, so none is selected
      aria-selected={!searching && s.id === section}
      aria-controls={searching ? undefined : `${prefix}-panel`}
      tabIndex={s.id === section ? 0 : -1}
      className="st-tab"
      onClick={() => {
        setSection(s.id)
        setQuery('')
      }}
    >
      <span>
        <Txt>{s.tab}</Txt>
      </span>
      {modified(s).length > 0 && (
        <>
          <span className="st-tab-dot" aria-hidden="true" />
          <span className="visually-hidden">, has changed settings</span>
        </>
      )}
    </button>
  )

  const rows = (s: SettingsSection, items: readonly SettingMeta[]): ReactNode =>
    s.scope &&
    items.map((m) => (
      <SettingRow
        key={`${s.id}:${m.technical.key}`}
        meta={m}
        scope={s.scope!}
        value={valueOf(s.scope!, m.technical.key)}
        query={query}
        pending={pending.find((c) => c.scope === s.scope && c.key === m.technical.key)}
        onChange={(v) => change(s.scope!, m.technical.key, v)}
      />
    ))

  return (
    <div className="view-settings st-root">
      <nav className="st-nav" aria-label="Settings sections">
        <div role="tablist" aria-label="Settings section" aria-orientation="vertical" className="st-tabs" onKeyDown={onTabKey}>
          <div className="st-cap" aria-hidden="true">
            Look and feel
          </div>
          {APP_SECTIONS.map(tab)}
          <div className="st-cap" aria-hidden="true">
            Computation
          </div>
          {CALC_SECTIONS.map(tab)}
        </div>
      </nav>
      <div className="st-main">
        <div className="st-bar">
          <label className="st-find">
            <Icon name="search" size={14} />
            <input
              type="search"
              value={query}
              placeholder="Find a setting"
              aria-label="Find a setting"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.stopPropagation()
                  e.nativeEvent.stopImmediatePropagation()
                  setQuery('')
                }
              }}
            />
          </label>
          <span className="st-count" role="status">
            {searching && nHits > 0 ? nHits === 1 ? '1 setting' : `${nHits} settings` : searching ? <span className="visually-hidden">No setting matches</span> : ''}
          </span>
          <span className="grow" />
          {!searching && current.scope && (
            // aria-disabled, not disabled: the button keeps focus when its own reset leaves nothing to reset
            <button
              type="button"
              className="btn small"
              aria-disabled={modified(current).length === 0 || undefined}
              title={modified(current).length === 0 ? 'Every setting here has its default value' : undefined}
              onClick={() => {
                if (modified(current).length > 0) resetSection(current)
              }}
            >
              Reset this section
            </button>
          )}
        </div>
        {searching ? (
          <div className="st-results" aria-label="Settings found">
            {hits.length === 0 && (
              <div className="empty-well">
                <Icon name="search" size={14} />
                <p className="st-none">No setting matches “{query.trim()}”. Try another word, or browse the sections.</p>
              </div>
            )}
            {hits.map((h) => (
              <section key={h.section.id} className="st-sec" aria-labelledby={`${prefix}-r-${h.section.id}`}>
                <h2 id={`${prefix}-r-${h.section.id}`} className="st-h">
                  <Hl text={h.section.title} q={query} />
                </h2>
                {h.whole && h.section.id === 'app:home' ? <HomePlaceRow query={query} /> : <Rows>{rows(h.section, h.items)}</Rows>}
              </section>
            ))}
          </div>
        ) : (
          <div role="tabpanel" id={`${prefix}-panel`} aria-labelledby={`${prefix}-tab-${current.id}`} className="st-sec" tabIndex={-1}>
            <h2 className="st-h">
              <Txt>{current.title}</Txt>
            </h2>
            <p className="st-lede">
              <Txt>{current.kind === 'calc' ? CALC_LEDE : (LEDES[current.id] ?? LEDES['app:appearance']!)}</Txt>
            </p>
            {current.id === 'app:home' ? <HomePlaceRow query="" /> : <Rows>{rows(current, current.items)}</Rows>}
            {current.id === 'app:display' && <OptionalGroups />}
            {current.scope && (
              <div className="st-foot">
                {/* aria-disabled, not disabled: it keeps the focus it had when the reset leaves nothing to reset */}
                <button
                  type="button"
                  className="btn small"
                  aria-disabled={changedCount(current.scope) === 0 || undefined}
                  title={changedCount(current.scope) === 0 ? `Every ${current.scope === 'calc' ? 'calculation' : 'display'} setting has its default value` : undefined}
                  onClick={() => {
                    if (current.scope && changedCount(current.scope) > 0) setConfirmReset(current.scope)
                  }}
                >
                  {current.scope === 'calc' ? 'Reset every calculation setting' : 'Reset every display setting'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {confirmReset &&
        createPortal(
          <ResetEveryDialog
            scope={confirmReset}
            count={changedCount(confirmReset)}
            groupsOn={confirmReset === 'display' && groupsOn.length > 0}
            home={display.home.place?.name ?? null}
            onCancel={() => setConfirmReset(null)}
            onReset={() => void resetEvery(confirmReset)}
          />,
          document.body,
        )}
    </div>
  )
}

/** "Reset every calculation / display setting?": how many differ from the defaults, and what the reset leaves alone. */
function ResetEveryDialog(props: { scope: SettingsScope; count: number; groupsOn: boolean; home: string | null; onCancel: () => void; onReset: () => void }): React.JSX.Element {
  const { scope, count, groupsOn, home } = props
  const what = scope === 'calc' ? 'calculation' : 'display'
  const one = count === 1
  return (
    <Dialog
      title={`Reset ${count} changed ${what} ${one ? 'setting' : 'settings'}?`}
      onClose={props.onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={props.onCancel} autoFocus>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={props.onReset}>
            Reset
          </button>
        </>
      }
    >
      <p>
        {scope === 'calc'
          ? `${one ? 'It goes' : 'They go'} back to the defaults, and the open charts are recomputed.`
          : `${one ? 'It goes' : 'They go'} back to the defaults${groupsOn ? ', and the extra points in charts are turned off' : ''}.`}{' '}
        {scope === 'display' && (
          <>
            {home ? (
              <>
                The home place, <Txt>{home}</Txt>, is kept: it has its own section.{' '}
              </>
            ) : (
              'The home place is not touched: it has its own section. '
            )}
          </>
        )}
        You can undo the reset from the notice that follows it.
      </p>
    </Dialog>
  )
}

/**
 * A cited chapter and verse or section stays with the name before it: the space between them becomes a no-break space,
 * so “Phaladīpikā 19.4”, “BPHS 27.32–33” or “section 16.2” is never split over two lines (Wave 2A close: “Phaladīpikā”
 * ended a line and “19.4” began the next at 1280). One character for one, so the query's marks keep their places;
 * the IAST name and the number are separate runs (markedRuns), which a wrapper span could not join.
 */
function tieCitations(text: string): string {
  return text.replace(/(?<=\p{L}) (?=\d+(?:\.\d+)+(?!\d))/gu, '\u00A0')
}

/**
 * A text with the query's words marked and its IAST words tagged `lang="sa-Latn"` (an empty query marks nothing, so
 * this is also the help's renderer); an arrow (U+2192 is in no bundled face) is drawn as the SVG arrow. Quotes and
 * apostrophes are typographic (the query alike, so "Santhanam's" still marks).
 */
function Hl({ text, q }: { text: string; q: string }): React.JSX.Element {
  const runs = markedRuns(tieCitations(curly(text)), curly(q))
  // a numeric range (BPHS 27.21–23) is never broken after its en dash (rangeRuns)
  const ranges = (t: string): ReactNode => {
    const rr = rangeRuns(t)
    return rr.every((x) => !x.keep)
      ? t
      : rr.map((x, k) =>
          x.keep ? (
            <span key={k} className="st-nobr">
              {x.text}
            </span>
          ) : (
            <Fragment key={k}>{x.text}</Fragment>
          ),
        )
  }
  const arrows = (t: string): ReactNode =>
    t.includes('→')
      ? t.split('→').map((part, j) => (
          <span key={j}>
            {j > 0 && (
              <>
                <Icon name="arrowr" size={10} className="st-arrow" />
                <span className="visually-hidden">to</span>
              </>
            )}
            {ranges(part)}
          </span>
        ))
      : ranges(t)
  return (
    <>
      {runs.map((r, i) => {
        const inner = r.sa ? <span lang="sa-Latn">{arrows(r.text)}</span> : arrows(r.text)
        return r.hit ? <mark key={i}>{inner}</mark> : <span key={i}>{inner}</span>
      })}
    </>
  )
}

/**
 * The row's Technical disclosure: the settings key, and the published sources the setting cites (named in full; the
 * project's own spec sections are not shown, as in the defaults notice). Its content exists only while it is open
 * (Chromium lays out a closed <details>' content under content-visibility, so a key path would still be in the page).
 */
function Technical({ settingKey, cite }: { settingKey: string; cite?: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const sources = cite ? sourcesText(cite) : ''
  return (
    <details className="st-tech" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <Chevron dir={open ? 'down' : 'right'} size={10} />
        Technical
      </summary>
      {open && (
        <dl>
          <dt>Key</dt>
          <dd>
            <code>{settingKey}</code>
          </dd>
          {sources && (
            <>
              <dt>Sources</dt>
              <dd>
                <Txt>{sources}</Txt>
              </dd>
            </>
          )}
        </dl>
      )}
    </details>
  )
}

/** The counter-clockwise arrow of "reset to default" (↺ is not in the bundled fonts). */
function ResetIcon(): React.JSX.Element {
  return (
    <svg className="ico" width={14} height={14} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3.25 8a4.75 4.75 0 1 0 1.4-3.36M3.25 2.75v2.5h2.5" fill="none" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Sets a group's `--st-select-w` to the natural width of its widest select (each one measured at `width: auto`). */
function fitSelects(el: HTMLElement | null): void {
  if (el === null) return
  el.style.removeProperty('--st-select-w')
  const widths = [...el.querySelectorAll<HTMLSelectElement>(':scope > .st-row > .st-c > select')].map((x) => x.getBoundingClientRect().width)
  if (widths.length > 0) el.style.setProperty('--st-select-w', `${Math.ceil(Math.max(...widths))}px`)
}

/**
 * A section's rows. Its selects share one width (U8a brief item 9): the natural width of the widest, inside the 200 to
 * 300 px the CSS allows, so the selects of a section line up on both edges instead of ending ragged. Measured on every
 * render (the rows a search shows change with each word) and again once the fonts have loaded.
 */
function Rows(props: { children: ReactNode }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => fitSelects(ref.current))
  // the fonts load once; every later render measures in the layout effect above
  useEffect(() => {
    let live = true
    void document.fonts.ready.then(() => {
      if (live) fitSelects(ref.current)
    })
    return () => {
      live = false
    }
  }, [])
  return (
    <div ref={ref} className="st-rows">
      {props.children}
    </div>
  )
}

function SettingRow(props: { meta: SettingMeta; scope: SettingsScope; value: unknown; query: string; pending: PendingDefaultChange | undefined; onChange: (v: unknown) => void }): React.JSX.Element {
  const { meta, scope, value, query, onChange } = props
  const id = useId()
  const key = meta.technical.key
  const def = defaultOf(scope, key)
  const isMod = isModified(scope, key, value)
  const wide = meta.kind === 'enumArray'
  // A search hit found through an option (not the label): name the option, marked, so the row shows why it matched.
  const optHits = useMemo(() => (query.trim() ? optionMatches(meta, query) : []), [meta, query])
  const helpId = meta.help ? `${id}-help` : undefined
  // The chosen option's note (a citation or a caution): a line under the help, never in the select's own text.
  const chosen = meta.kind === 'enum' ? meta.options?.find((o) => sameSetting(o.value, value)) : undefined
  const noteId = chosen?.note ? `${id}-note` : undefined
  const describedBy = [helpId, noteId].filter(Boolean).join(' ') || undefined
  // A changed default (D21): shown while the value is still the old default.
  const newDefault = props.pending && sameSetting(value, props.pending.from) ? changeSentence(props.pending).rest : null
  /** Back to the default, focus on the row's control (the reset button that had it goes away with the change). */
  const toDefault = (): void => {
    onChange(def)
    const el = document.getElementById(id)
    const target = el instanceof HTMLFieldSetElement ? el.querySelector<HTMLElement>('input') : el
    target?.focus()
  }

  let control: ReactNode
  switch (meta.kind) {
    case 'boolean':
      control = (
        // the word, then the box: the box ends on the control column's edge, where the selects and fields end
        <span className="st-switch">
          <span aria-hidden="true">{value === true ? 'On' : 'Off'}</span>
          <input id={id} type="checkbox" checked={value === true} disabled={meta.readOnly} aria-describedby={describedBy} onChange={(e) => onChange(e.target.checked)} />
        </span>
      )
      break
    case 'enum':
      control = (
        <select
          id={id}
          value={String(value)}
          disabled={meta.readOnly}
          aria-describedby={describedBy}
          title={chosen?.note}
          onChange={(e) => {
            const opt = meta.options?.find((o) => String(o.value) === e.target.value)
            if (opt) onChange(opt.value)
          }}
        >
          {meta.options?.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {optionText(meta, o)}
              {sameSetting(o.value, def) ? ' · default' : ''}
            </option>
          ))}
        </select>
      )
      break
    case 'number':
      control = <NumberInput id={id} meta={meta} value={typeof value === 'number' ? value : 0} describedBy={describedBy} onChange={onChange} />
      break
    case 'enumArray': {
      const arr = Array.isArray(value) ? (value as unknown[]) : []
      const box = (o: SettingOption): React.JSX.Element => (
        <label key={String(o.value)}>
          <input type="checkbox" checked={arr.includes(o.value)} disabled={meta.readOnly} onChange={(e) => onChange(e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} />
          <span>
            <Txt>{optionText(meta, o)}</Txt>
          </span>
        </label>
      )
      const options = meta.options ?? []
      control = meta.optionGroups ? (
        // Named sub-groups (the Ṣoḍaśavarga in its order, then the other vargas): one fieldset each, with its legend.
        <fieldset id={id} className="st-multi-groups" aria-labelledby={`${id}-label`} aria-describedby={describedBy}>
          {meta.optionGroups.map((g) => (
            <fieldset key={g.label} className="st-multi">
              <legend className="st-multi-h">
                <Txt>{g.label}</Txt>
              </legend>
              {g.values.flatMap((v) => options.filter((o) => o.value === v)).map(box)}
            </fieldset>
          ))}
        </fieldset>
      ) : (
        <fieldset id={id} className="st-multi" aria-labelledby={`${id}-label`} aria-describedby={describedBy}>
          {options.map(box)}
        </fieldset>
      )
      break
    }
    default:
      control = (
        <span id={id} className="st-fixed">
          Fixed
        </span>
      )
  }

  return (
    <div className={`st-row${wide ? ' wide' : ''}${isMod ? ' mod' : ''}`} data-key={`${scope}.${key}`}>
      <div className="st-l">
        <div className="st-lh">
          <label htmlFor={meta.kind === 'enumArray' ? undefined : id} id={`${id}-label`} className="st-label">
            <Hl text={meta.label} q={query} />
          </label>
          {meta.disputed && <Badge kind="disputed">Disputed</Badge>}
          {meta.unverified && <Badge kind="unverified">Unverified</Badge>}
          {meta.readOnly && meta.kind !== 'fixed' && <span className="badge badge-fixed">Fixed</span>}
        </div>
        {meta.help && (
          <p className="st-help" id={helpId}>
            <Hl text={meta.help} q="" />
          </p>
        )}
        {/* a check-box group is the row's whole width: right under its label and help, Technical last */}
        {wide && <div className="st-c st-c-wide">{control}</div>}
        {chosen?.note && (
          <p className="st-note" id={noteId}>
            <Hl text={`${optionText(meta, chosen)} — ${chosen.note}`} q={query} />
          </p>
        )}
        {optHits.length > 0 && (
          <p className="st-optmatch">
            {optHits.length > 1 ? 'Options: ' : 'Option: '}
            {optHits.map((t, i) => (
              <span key={t}>
                {i > 0 && ', '}
                <Hl text={t} q={query} />
              </span>
            ))}
          </p>
        )}
        {meta.disputed && (
          <ul className="st-disp" aria-label="Sources that disagree">
            {meta.disputed.sources.map((s) => (
              <li key={s}>
                <Hl text={s} q={query} />
              </li>
            ))}
          </ul>
        )}
        {newDefault && (
          <p className="st-new">
            <span>
              The default changed:{' '}
              <span>
                <Txt>{newDefault}</Txt>
              </span>
            </span>
            <button type="button" className="btn small" onClick={toDefault}>
              Use the new default
            </button>
          </p>
        )}
        <Technical settingKey={`${scope}.${key}`} cite={meta.cite} />
      </div>
      <div className="st-m">
        {isMod && (
          <>
            <span className="st-mod">
              <i aria-hidden="true" />
              Modified
            </span>
            <button type="button" className="icon-btn st-reset" aria-label={`Reset ${meta.label} to its default`} title="Reset to the default" onClick={toDefault}>
              <ResetIcon />
            </button>
          </>
        )}
      </div>
      {!wide && <div className="st-c">{control}</div>}
    </div>
  )
}

/**
 * A number field with its range under it. A value out of range (or not a number, or not whole where it must be) is
 * not committed and not thrown away: the typed text stays, the field is marked invalid and the line under it says what
 * it takes, politely announced. Esc puts the current value back.
 */
function NumberInput({ id, meta, value, describedBy, onChange }: { id: string; meta: SettingMeta; value: number; describedBy?: string; onChange: (v: unknown) => void }): React.JSX.Element {
  // The value no finer than the step (23.250221, not 23.25022119942527); committed only once the reader changes it, so
  // the stored precision stays until then.
  const asText = fieldText(meta, value)
  const [text, setText] = useState(asText)
  const [shown, setShown] = useState(value)
  // Set by a commit that was refused; cleared by a good commit or a new value from outside.
  const [refused, setRefused] = useState(false)
  if (shown !== value) {
    setShown(value)
    setText(asText)
    setRefused(false)
  }
  const parsed = Number(text)
  const bad =
    text.trim() === '' ||
    !Number.isFinite(parsed) ||
    (meta.min !== undefined && parsed < meta.min) ||
    (meta.max !== undefined && parsed > meta.max) ||
    (meta.integer === true && !Number.isInteger(parsed))
  const error = refused && bad
  const commit = (): void => {
    if (bad) {
      setRefused(true)
      return
    }
    setRefused(false)
    if (text.trim() !== asText && parsed !== value) onChange(parsed)
  }
  const range = rangeText(meta)
  // A Julian-day range ends in its dates, "(1800-01-01 to 2399-12-31)": they wrap as one piece, never split
  const paren = range ? range.indexOf(' (') : -1
  const rangeId = `${id}-range`
  const errId = `${id}-err`
  return (
    <span className="st-num">
      <input
        id={id}
        type="number"
        value={text}
        min={meta.min}
        max={meta.max}
        step={meta.step}
        disabled={meta.readOnly}
        aria-invalid={error || undefined}
        aria-describedby={[describedBy, range ? rangeId : null, error ? errId : null].filter(Boolean).join(' ') || undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          else if (e.key === 'Escape' && (refused || text !== asText)) {
            e.stopPropagation()
            e.nativeEvent.stopImmediatePropagation()
            setText(asText)
            setRefused(false)
          }
        }}
      />
      {range && (
        <span id={rangeId} className="st-range">
          {paren < 0 ? (
            range
          ) : (
            <>
              {range.slice(0, paren)} <span className="st-range-d">{range.slice(paren + 1)}</span>
            </>
          )}
        </span>
      )}
      {/* each clause on one line where the two do not fit on one: "Enter a whole number from 1 to 250;" over "the
          setting stays 120.", never a clause's last words alone (settings.css .st-err-c) */}
      <span id={errId} className="st-err" aria-live="polite">
        {error &&
          rangeErrorClauses(meta, value).map((c, i) => (
            <span key={i}>
              {i > 0 && ' '}
              <span className="st-err-c">{c}</span>
            </span>
          ))}
      </span>
    </span>
  )
}

/** The Home place help while none is set: who uses which place instead, whole without the section's note (Find). */
const HOME_UNSET = 'Not set: Home’s Today panel uses the birthplace of the chart shown last; the Pañcāṅga view and the Transit view use the open chart’s birthplace.'

/** Home place (`display.home.place`): picked from the gazetteer, stored as its five fields (toHomePlace). */
function HomePlaceRow({ query }: { query: string }): React.JSX.Element {
  const { display, setDisplay } = useApp()
  const place = display.home.place
  const [gen, setGen] = useState(0)
  // "Clear the home place" goes away with the place: focus moves to the (remounted) place field.
  const focusField = useRef(false)
  useEffect(() => {
    if (!focusField.current) return
    focusField.current = false
    document.getElementById('settings-home-input')?.focus()
  }, [gen])
  return (
    <div className="st-rows">
      <div className="st-row wide home" data-key="display.home.place">
        <div className="st-l">
          <div className="st-lh">
            <span className="st-label">
              <Hl text="Place" q={query} />
            </span>
          </div>
          <p className="st-help">
            {place ? (
              <>
                <Txt>{place.name}</Txt>, <span className="num">{latLonText(place.lat, place.lon)}</span>, {place.tz}
              </>
            ) : (
              // Self-contained: Find shows this row without its section's note.
              <Txt>{HOME_UNSET}</Txt>
            )}
          </p>
          <div className="st-home">
            <PlaceSearch key={gen} label={place ? 'Change the home place' : 'Choose a home place'} value={null} onPick={(p) => setDisplay({ home: { place: toHomePlace(p) } })} id="settings-home" />
            {place && (
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setDisplay({ home: { place: null } })
                  focusField.current = true
                  setGen((g) => g + 1)
                }}
              >
                Clear the home place
              </button>
            )}
          </div>
          <Technical settingKey="display.home.place" />
        </div>
      </div>
    </div>
  )
}

/** The optional chart groups (display §6.2): kept by the renderer, not in DisplaySettings. */
function OptionalGroups(): React.JSX.Element {
  const { groups, setGroups } = useApp()
  const list = [
    // each named as display §2 names it (Horā Lagna, Ghaṭī Lagna, Bhāva Lagna), as the calculation items name the Lagna
    ['specialLagnas', 'Special lagnas in charts', 'The Horā, Ghaṭī and Bhāva Lagnas (HL, GL, BL).'],
    ['arudhas', 'Ārūḍhas in charts', 'The twelve ārūḍha padas (AL, A2 … A11, UL), in the Rāśi chart only.'],
    ['upagrahas', 'Upagrahas in charts', 'Māndi, Gulika and the Sun-based upagrahas (Dhūma, Vyatīpāta, Pariveṣa, Indracāpa, Upaketu).'],
  ] as const
  return (
    <section className="st-sub" aria-labelledby="st-opt-h">
      <h3 id="st-opt-h" className="st-h3">
        Extra points in charts
      </h3>
      <div className="st-rows">
        {list.map(([k, label, help]) => (
          <div key={k} className="st-row">
            <div className="st-l">
              <div className="st-lh">
                <label htmlFor={`st-opt-${k}`} className="st-label">
                  <Txt>{label}</Txt>
                </label>
              </div>
              <p className="st-help">
                <Txt>{help}</Txt>
              </p>
            </div>
            <div className="st-m" />
            <div className="st-c">
              <span className="st-switch">
                <span aria-hidden="true">{groups[k] ? 'On' : 'Off'}</span>
                <input id={`st-opt-${k}`} type="checkbox" checked={groups[k]} onChange={(e) => setGroups({ ...groups, [k]: e.target.checked })} />
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
