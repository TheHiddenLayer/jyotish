/**
 * Application root: loads the API (real bridge, or, in dev builds only, the mock when `window.jyotish` is undefined),
 * the settings, and renders the shell: header (chart style, label mode, theme), sidebar (saved charts, new chart),
 * workspace tabs, status bar, toasts, and the help dialog (keyboard shortcuts and credits).
 */
import { useCallback, useEffect, useId, useState } from 'react'
import type { AppInfo } from '@shared/api'
import type { AppSettings, CalcSettings, ChartResult, ChartSummary, DisplaySettings, SavedChartFile } from '@shared/types'
import { BridgeError, errorText, loadApi, unwrap, type ApiHandle } from './api'
import { Badge, Dialog, Empty, Segmented, TabPanel, Tabs } from './components/ui'
import { labelModePatch, type LabelMode } from './model/names'
import { SAMPLE_INPUT } from './model/sample'
import { AppProvider, NowProvider, SelectionProvider, useApp, type Toast } from './state'
import { useTheme } from './theme'
import { Ashtakavarga } from './views/Ashtakavarga'
import { BirthForm, type ComputedChart } from './views/BirthForm'
import { withSavedWarnings } from './model/saved'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Dashas } from './views/Dashas'
import { Jaimini } from './views/Jaimini'
import { ChartHeader, Overview } from './views/Overview'
import { PanchangaView } from './views/Panchanga'
import { SettingsView } from './views/Settings'
import { Strength } from './views/Strength'
import { Transits } from './views/Transits'
import { Vargas } from './views/Vargas'

type Boot = { state: 'loading' } | { state: 'error'; message: string; bridge: boolean } | { state: 'ready'; handle: ApiHandle; settings: AppSettings }

export function App(): React.JSX.Element {
  const [boot, setBoot] = useState<Boot>({ state: 'loading' })
  const [toasts, setToasts] = useState<Toast[]>([])
  useEffect(() => {
    let alive = true
    const run = async (): Promise<void> => {
      try {
        const handle = await loadApi()
        const settings = unwrap(await handle.api.getSettings())
        if (alive) setBoot({ state: 'ready', handle, settings })
      } catch (e) {
        if (alive) setBoot({ state: 'error', message: errorText(e), bridge: e instanceof BridgeError })
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [])

  if (boot.state === 'loading') return <div className="boot">Loading…</div>
  if (boot.state === 'error') {
    return (
      <div className="boot error" role="alert">
        <h1>Jyotish could not start</h1>
        <p>{boot.message}</p>
        {boot.bridge && <p className="muted">The preload bridge does not expose the full API. The mock engine is available only in development (`npm run dev`, renderer opened in a plain browser).</p>}
      </div>
    )
  }
  return (
    <AppProvider api={boot.handle.api} mock={boot.handle.mock} initialSettings={boot.settings} onToasts={setToasts}>
      <NowProvider>
        <SelectionProvider>
          <Shell />
        </SelectionProvider>
      </NowProvider>
      <Toasts list={toasts} />
    </AppProvider>
  )
}

function Toasts({ list }: { list: Toast[] }): React.JSX.Element {
  return (
    <div className="toasts" role="region" aria-label="Notifications">
      {list.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

type TabId = 'overview' | 'vargas' | 'dashas' | 'panchanga' | 'ashtakavarga' | 'strength' | 'jaimini' | 'transits' | 'settings'

const TABS: readonly { id: TabId; label: string; needsChart: boolean }[] = [
  { id: 'overview', label: 'Overview', needsChart: true },
  { id: 'vargas', label: 'Vargas', needsChart: true },
  { id: 'dashas', label: 'Daśās', needsChart: true },
  { id: 'panchanga', label: 'Pañcāṅga', needsChart: false },
  { id: 'ashtakavarga', label: 'Aṣṭakavarga', needsChart: true },
  { id: 'strength', label: 'Strength', needsChart: true },
  { id: 'jaimini', label: 'Jaimini', needsChart: true },
  { id: 'transits', label: 'Transits', needsChart: true },
  { id: 'settings', label: 'Settings', needsChart: false },
]

const LAST_KEY = 'jyotish.ui.lastChartId.v1'
/** display §3 `display.chartStyle`: "A first-run dialog MUST ask the user to choose." Set once the user has answered. */
const STYLE_ASKED_KEY = 'jyotish.ui.chartStyleAsked.v1'

function readStyleAsked(): boolean {
  try {
    return localStorage.getItem(STYLE_ASKED_KEY) === '1'
  } catch {
    return true // storage unavailable: do not nag on every start
  }
}

function writeStyleAsked(): void {
  try {
    localStorage.setItem(STYLE_ASKED_KEY, '1')
  } catch {
    // storage unavailable
  }
}

interface Current {
  chart: ChartResult
  id: string | null
  /** The settings object the chart was computed with (recompute when the app settings change). */
  calc: CalcSettings
  /** Snapshot and resolution of the opened saved file, compared on every (re)computation (model/saved.ts). */
  saved: Pick<SavedChartFile, 'settings' | 'resolved'> | null
}

function readLast(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

function writeLast(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_KEY, id)
    else localStorage.removeItem(LAST_KEY)
  } catch {
    // storage unavailable
  }
}

function Shell(): React.JSX.Element {
  const { api, mock, calc, display, setDisplay, mode, notify } = useApp()
  useTheme(display)
  const [current, setCurrent] = useState<Current | null>(null)
  const [booting, setBooting] = useState(true)
  const [form, setForm] = useState<'new' | 'edit' | null>(null)
  const [tab, setTab] = useState<TabId>('overview')
  const [library, setLibrary] = useState<ChartSummary[]>([])
  const [libVersion, setLibVersion] = useState(0)
  const [help, setHelp] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<ChartSummary | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [askStyle, setAskStyle] = useState(() => !readStyleAsked())
  const tabPrefix = useId()

  // Saved-chart library.
  useEffect(() => {
    let alive = true
    api.listCharts().then(
      (r) => {
        if (!alive) return
        if (r.ok) setLibrary(r.value)
        else notify(`Chart library unavailable: ${r.error.message}`, 'error')
      },
      (e: unknown) => alive && notify(errorText(e), 'error'),
    )
    return () => {
      alive = false
    }
  }, [api, libVersion, notify])

  useEffect(() => {
    let alive = true
    api.getAppInfo().then(
      (r) => {
        if (alive && r.ok) setInfo(r.value)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [api])

  const openSaved = useCallback(
    async (id: string, settings: CalcSettings): Promise<Current | null> => {
      const file = unwrap(await api.loadChart(id))
      const chart = unwrap(await api.computeChart({ input: file.input, settings }))
      // The chart is shown with the current settings; a different saved snapshot or time resolution is surfaced.
      const saved = { settings: file.settings, resolved: file.resolved }
      return { chart: withSavedWarnings(chart, saved, settings), id: file.id, calc: settings, saved }
    },
    [api],
  )

  // First chart: the last opened saved chart, else the sample chart (display §13.3 Chart A).
  const [bootCalc] = useState(calc)
  useEffect(() => {
    let alive = true
    const run = async (): Promise<void> => {
      const last = readLast()
      try {
        if (last) {
          const c = await openSaved(last, bootCalc)
          if (alive && c) setCurrent(c)
          return
        }
      } catch {
        writeLast(null)
      }
      try {
        const chart = unwrap(await api.computeChart({ input: SAMPLE_INPUT, settings: bootCalc }))
        if (alive) setCurrent({ chart, id: null, calc: bootCalc, saved: null })
      } catch (e) {
        if (alive) {
          notify(`Sample chart could not be computed: ${errorText(e)}`, 'error')
          setForm('new')
        }
      }
    }
    void run().finally(() => alive && setBooting(false))
    return () => {
      alive = false
    }
  }, [api, bootCalc, notify, openSaved])

  // Recompute the open chart when calculation settings change.
  useEffect(() => {
    if (!current || current.calc === calc) return
    let alive = true
    api.computeChart({ input: current.chart.input, settings: calc }).then(
      (r) => {
        if (!alive) return
        if (r.ok) setCurrent({ chart: withSavedWarnings(r.value, current.saved, calc), id: current.id, calc, saved: current.saved })
        else {
          notify(`Recalculation failed: ${r.error.message}`, 'error')
          setCurrent({ ...current, calc })
        }
      },
      (e: unknown) => {
        if (alive) notify(errorText(e), 'error')
      },
    )
    return () => {
      alive = false
    }
  }, [api, calc, current, notify])

  const onComputed = (c: ComputedChart): void => {
    // Just computed (and saved, if c.id) with the current settings: nothing to compare.
    setCurrent({ chart: c.chart, id: c.id, calc, saved: null })
    writeLast(c.id)
    setForm(null)
    setTab('overview')
    setLibVersion((v) => v + 1)
  }

  const open = (id: string): void => {
    openSaved(id, calc).then(
      (c) => {
        if (!c) return
        setCurrent(c)
        writeLast(c.id)
        setForm(null)
      },
      (e: unknown) => notify(`Could not open the chart: ${errorText(e)}`, 'error'),
    )
  }

  const doDelete = (s: ChartSummary): void => {
    setConfirmDelete(null)
    api.deleteChart(s.id).then(
      (r) => {
        if (!r.ok) {
          notify(`Delete failed: ${r.error.message}`, 'error')
          return
        }
        notify(`Deleted "${s.name}".`)
        if (current?.id === s.id) {
          setCurrent({ ...current, id: null })
          writeLast(null)
        }
        setLibVersion((v) => v + 1)
      },
      (e: unknown) => notify(errorText(e), 'error'),
    )
  }

  // Global shortcuts: Ctrl/Cmd+1..9 tabs, Ctrl/Cmd+N new chart, "?" help.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[1-9]$/.test(e.key)) {
        const t = TABS[Number(e.key) - 1]
        if (t) {
          e.preventDefault()
          setForm(null)
          setTab(t.id)
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setForm('new')
      } else if (e.key === '?' && !typing) {
        e.preventDefault()
        setHelp(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const chart = current?.chart ?? null
  const tabDef = TABS.find((t) => t.id === tab)

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <div className="brand">Jyotish</div>
        <div className="header-controls">
          <Segmented<DisplaySettings['chartStyle']>
            label="Chart style"
            small
            value={display.chartStyle}
            onChange={(v) => setDisplay({ chartStyle: v })}
            options={[
              { value: 'north', label: 'North' },
              { value: 'south', label: 'South' },
              { value: 'east', label: 'East' },
            ]}
          />
          <Segmented<LabelMode>
            label="Label language"
            small
            value={mode}
            onChange={(v) => setDisplay(labelModePatch(v))}
            options={[
              { value: 'en', label: 'English' },
              { value: 'iast', label: 'IAST' },
              { value: 'hi', label: <span lang="hi" className="deva">देवनागरी</span>, title: 'Devanagari' },
            ]}
          />
          <label className="small theme-pick">
            Theme{' '}
            <select value={display.theme} onChange={(e) => setDisplay({ theme: e.target.value as DisplaySettings['theme'] })}>
              <option value="system">System</option>
              <option value="parchment-light">Parchment light</option>
              <option value="parchment-dark">Parchment dark</option>
              <option value="hc-light">High contrast light</option>
              <option value="hc-dark">High contrast dark</option>
            </select>
          </label>
          <button type="button" className="icon-btn" aria-label="Help: keyboard shortcuts and credits" title="Help: keyboard shortcuts and credits (?)" onClick={() => setHelp(true)}>
            ?
          </button>
        </div>
      </header>

      <nav className="sidebar" aria-label="Charts">
        <button type="button" className="btn primary block" onClick={() => setForm('new')}>
          New chart
        </button>
        {chart && (
          <button type="button" className="btn block" onClick={() => setForm('edit')}>
            Edit birth data
          </button>
        )}
        <h2 className="side-h">Saved charts</h2>
        {library.length === 0 ? (
          <p className="muted small">No saved charts yet.</p>
        ) : (
          <ul className="chart-list">
            {library.map((s) => (
              <li key={s.id} className={current?.id === s.id ? 'active' : undefined}>
                <button type="button" className="chart-item" onClick={() => open(s.id)} aria-current={current?.id === s.id ? 'true' : undefined}>
                  <span className="ci-name">{s.name}</span>
                  <span className="ci-meta muted small">
                    {s.wallTime} · {s.placeName}
                  </span>
                </button>
                <button type="button" className="icon-btn small" aria-label={`Delete ${s.name}`} title="Delete" onClick={() => setConfirmDelete(s)}>
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="1.8" fill="none" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <main id="main" className="workspace" tabIndex={-1}>
        {form ? (
          <section aria-labelledby="form-h" className="form-wrap">
            <h1 id="form-h">{form === 'new' ? 'New chart' : 'Edit birth data'}</h1>
            <BirthForm
              key={form}
              initial={form === 'edit' ? chart?.input : null}
              editingId={form === 'edit' ? (current?.id ?? null) : null}
              onDone={onComputed}
              onCancel={chart ? () => setForm(null) : undefined}
            />
          </section>
        ) : (
          <>
            {chart && <ChartHeader chart={chart} />}
            <Tabs label="Workspace" idPrefix={tabPrefix} value={tab} onChange={setTab} tabs={TABS.map((t, i) => ({ id: t.id, label: t.label, hint: `Ctrl/Cmd+${i + 1}` }))} className="workspace-tabs" />
            <TabPanel id={tab} idPrefix={tabPrefix} className="tab-panel">
              {tabDef?.needsChart && !chart ? (
                <Empty>
                  {booting ? (
                    'Computing…'
                  ) : (
                    <>
                      No chart open.{' '}
                      <button type="button" className="linklike" onClick={() => setForm('new')}>
                        Enter birth data
                      </button>
                    </>
                  )}
                </Empty>
              ) : (
                <ErrorBoundary resetKey={`${tab}|${chart?.time.jdUt ?? ''}|${chart?.input.place.name ?? ''}`} label={tab}>
                  <TabContent tab={tab} chart={chart} />
                </ErrorBoundary>
              )}
            </TabPanel>
          </>
        )}
      </main>

      <footer className="status-bar">
        {mock && (
          <Badge kind="mock">MOCK ENGINE</Badge>
        )}
        {mock && <span className="muted small">Approximate preview data (window.jyotish is not available).</span>}
        <span className="spacer" />
        <span className="small">{calc.core.ayanamsa.mode}</span>
        <span className="small">{calc.core.nodes.type} nodes</span>
        {info && <span className="muted small">v{info.appVersion} · SE {info.sweVersion} · tzdata {info.tzdataVersion}</span>}
      </footer>

      {askStyle && (
        <ChartStyleDialog
          current={display.chartStyle}
          onChoose={(v) => {
            setDisplay({ chartStyle: v })
            writeStyleAsked()
            setAskStyle(false)
          }}
        />
      )}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {confirmDelete && (
        <Dialog
          title="Delete saved chart?"
          onClose={() => setConfirmDelete(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setConfirmDelete(null)} autoFocus>
                Cancel
              </button>
              <button type="button" className="btn danger" onClick={() => doDelete(confirmDelete)}>
                Delete
              </button>
            </>
          }
        >
          <p>
            &ldquo;{confirmDelete.name}&rdquo; ({confirmDelete.wallTime}, {confirmDelete.placeName}) will be removed from the chart library.
          </p>
        </Dialog>
      )}
    </div>
  )
}

function TabContent({ tab, chart }: { tab: TabId; chart: ChartResult | null }): React.JSX.Element | null {
  if (tab === 'panchanga') return <PanchangaView chart={chart} />
  if (tab === 'settings') return <SettingsView />
  if (!chart) return null
  switch (tab) {
    case 'overview':
      return <Overview chart={chart} />
    case 'vargas':
      return <Vargas chart={chart} />
    case 'dashas':
      return <Dashas chart={chart} />
    case 'ashtakavarga':
      return <Ashtakavarga chart={chart} />
    case 'strength':
      return <Strength chart={chart} />
    case 'jaimini':
      return <Jaimini chart={chart} />
    case 'transits':
      return <Transits chart={chart} />
    default:
      return null
  }
}

const STYLE_CHOICES: readonly { value: DisplaySettings['chartStyle']; name: string; text: string }[] = [
  { value: 'north', name: 'North Indian', text: 'House-fixed diamond: the lagna is always the top-centre house; numbers give the sign in each house.' },
  { value: 'south', name: 'South Indian', text: 'Sign-fixed 4 × 4 grid: Pisces top-left, signs clockwise; the lagna cell carries a slash.' },
  { value: 'east', name: 'East Indian (Bengal)', text: 'Sign-fixed 3 × 3 grid: Aries top-centre, signs anticlockwise; corner cells split diagonally.' },
]

/** First-run choice of chart style (display §3); can be changed any time in the header. */
function ChartStyleDialog({ current, onChoose }: { current: DisplaySettings['chartStyle']; onChoose: (v: DisplaySettings['chartStyle']) => void }): React.JSX.Element {
  return (
    <Dialog title="Choose your chart style" onClose={() => onChoose(current)}>
      <p>Charts can be drawn in the three traditional regional forms. You can switch at any time with the Chart style control in the header.</p>
      <ul className="choice-list">
        {STYLE_CHOICES.map((c) => (
          <li key={c.value}>
            <button type="button" className="btn choice" onClick={() => onChoose(c.value)} autoFocus={c.value === current}>
              <strong>{c.name}</strong>
              {c.value === current && <span className="muted small"> (default)</span>}
              <span className="small"> {c.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}

/**
 * Help ("?"): keyboard shortcuts, then credits. GeoNames data is CC BY 4.0 and must be attributed in the UI. Links use
 * target="_blank": the main process denies the new window and opens only https:// URLs via shell.openExternal.
 */
function HelpDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const rows: [string, string][] = [
    ['Ctrl/Cmd + 1 … 9', 'Switch workspace tab'],
    ['Ctrl/Cmd + N', 'New chart'],
    ['?', 'This help'],
    ['Esc', 'Close dialog or popover; clear chart selection'],
    ['Tab', 'Enter a chart (one stop per chart)'],
    ['Arrow keys', 'Move between chart cells (display §9.7)'],
    ['1 … 9, 0, -, =', 'Jump to sign / house 1 … 12'],
    ['Home / End', 'Lagna cell / 7th house'],
    ['Enter / Space', 'Select the focused cell or graha'],
    ['+ / − on timeline', 'Zoom the daśā timeline; arrows pan, Home centres on now'],
  ]
  return (
    <Dialog title="Help" onClose={onClose}>
      <h3 className="h-small">Keyboard shortcuts</h3>
      <table className="data-table compact">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">
                <kbd>{k}</kbd>
              </th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="h-small">Credits</h3>
      <ul className="small">
        <li>
          Places:{' '}
          <a className="linklike" href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>{' '}
          (place data, licensed under{' '}
          <a className="linklike" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          ).
        </li>
        <li>
          Ephemeris:{' '}
          <a className="linklike" href="https://www.astro.com/swisseph/" target="_blank" rel="noreferrer">
            Swiss Ephemeris
          </a>{' '}
          by Astrodienst AG, dual-licensed under the GNU AGPL v3 or the Swiss Ephemeris Professional License.
        </li>
        <li>Calculation rules: every rule is cited to its source in the specifications in docs/spec.</li>
      </ul>
    </Dialog>
  )
}
