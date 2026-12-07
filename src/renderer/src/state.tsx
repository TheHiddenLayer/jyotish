/**
 * Application-wide React state: API handle, settings (calc + display), label mode, the injectable clock ("now",
 * display §8.2), the shared selection (display §9.1/§9.3), and the polite live region (display §12).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { JyotishApi } from '@shared/api'
import type { AppSettings, CalcSettings, DeepPartial, DisplaySettings } from '@shared/types'
import { errorText, unwrap } from './api'
import { labelModeOf, type LabelMode } from './model/names'
import type { Selection } from './model/interaction'
import { NO_OPTIONAL_GROUPS, type OptionalGroups } from './model/labels'
import { msToJd } from './model/time'

export interface AppContextValue {
  api: JyotishApi
  mock: boolean
  settings: AppSettings
  display: DisplaySettings
  calc: CalcSettings
  mode: LabelMode
  setDisplay: (patch: DeepPartial<DisplaySettings>) => void
  setCalc: (patch: DeepPartial<CalcSettings>) => Promise<void>
  resetSettings: (which: 'calc' | 'display') => Promise<void>
  groups: OptionalGroups
  setGroups: (g: OptionalGroups) => void
  announce: (msg: string) => void
  notify: (msg: string, kind?: 'info' | 'error') => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const v = useContext(AppContext)
  if (!v) throw new Error('useApp outside provider')
  return v
}

// ---------------------------------------------------------------------------------------------------
// Clock (injectable; display §8.2 "now comes from an injectable clock")
// ---------------------------------------------------------------------------------------------------

const BOOT_NOW = msToJd(Date.now())
const NowContext = createContext<number>(BOOT_NOW)

export function NowProvider({ children, fixedJd }: { children: ReactNode; fixedJd?: number }): React.JSX.Element {
  const [now, setNow] = useState(fixedJd ?? BOOT_NOW)
  useEffect(() => {
    if (fixedJd !== undefined) return
    const id = window.setInterval(() => setNow(msToJd(Date.now())), 30_000)
    return () => window.clearInterval(id)
  }, [fixedJd])
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>
}

export function useNow(): number {
  return useContext(NowContext)
}

// ---------------------------------------------------------------------------------------------------
// Selection (display §9.1)
// ---------------------------------------------------------------------------------------------------

export interface SelectionValue {
  selection: Selection
  hover: Selection
  select: (s: Selection) => void
  setHover: (s: Selection) => void
}

const SelectionContext = createContext<SelectionValue>({ selection: null, hover: null, select: () => undefined, setHover: () => undefined })

export function SelectionProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [selection, setSelection] = useState<Selection>(null)
  const [hover, setHoverState] = useState<Selection>(null)
  const select = useCallback((s: Selection) => setSelection(s), [])
  const setHover = useCallback((s: Selection) => setHoverState(s), [])
  const value = useMemo(() => ({ selection, hover, select, setHover }), [selection, hover, select, setHover])
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>
}

export function useSelection(): SelectionValue {
  return useContext(SelectionContext)
}

// ---------------------------------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------------------------------

const GROUPS_KEY = 'jyotish.ui.optionalGroups.v1'

function loadGroups(): OptionalGroups {
  try {
    const raw = localStorage.getItem(GROUPS_KEY)
    return raw ? { ...NO_OPTIONAL_GROUPS, ...(JSON.parse(raw) as Partial<OptionalGroups>) } : NO_OPTIONAL_GROUPS
  } catch {
    return NO_OPTIONAL_GROUPS
  }
}

function mergeDeep<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) out[k] = mergeDeep(out[k], v)
  return out as T
}

export interface Toast {
  id: number
  msg: string
  kind: 'info' | 'error'
}

export function AppProvider(props: {
  api: JyotishApi
  mock: boolean
  initialSettings: AppSettings
  children: ReactNode
  onToasts: (t: Toast[]) => void
}): React.JSX.Element {
  const { api, mock, initialSettings, children, onToasts } = props
  const [settings, setSettings] = useState<AppSettings>(initialSettings)
  const [groups, setGroupsState] = useState<OptionalGroups>(loadGroups)
  const [liveText, setLiveText] = useState('')
  const liveTimer = useRef<number | undefined>(undefined)
  const toasts = useRef<Toast[]>([])
  const toastId = useRef(0)

  const notify = useCallback(
    (msg: string, kind: 'info' | 'error' = 'info') => {
      toastId.current += 1
      const t: Toast = { id: toastId.current, msg, kind }
      toasts.current = [...toasts.current, t].slice(-4)
      onToasts(toasts.current)
      window.setTimeout(() => {
        toasts.current = toasts.current.filter((x) => x.id !== t.id)
        onToasts(toasts.current)
      }, kind === 'error' ? 9000 : 4000)
    },
    [onToasts],
  )

  const setDisplay = useCallback(
    (patch: DeepPartial<DisplaySettings>) => {
      setSettings((s) => ({ ...s, display: mergeDeep(s.display, patch) }))
      api.saveSettings({ display: patch }).then(
        (r) => {
          if (!r.ok) notify(`Display settings not saved: ${r.error.message}`, 'error')
        },
        (e: unknown) => notify(errorText(e), 'error'),
      )
    },
    [api, notify],
  )

  const setCalc = useCallback(
    async (patch: DeepPartial<CalcSettings>) => {
      try {
        const merged = unwrap(await api.saveSettings({ calc: patch }))
        // Only the calc part comes from the server (it may add the KP preset, astro-core §5.3); display changes are
        // applied optimistically by setDisplay and must not be reverted by a calc save that overlapped them.
        setSettings((s) => ({ ...s, calc: merged.calc }))
      } catch (e) {
        notify(`Setting rejected: ${errorText(e)}`, 'error')
      }
    },
    [api, notify],
  )

  const resetSettings = useCallback(
    async (which: 'calc' | 'display') => {
      try {
        const defaults = unwrap(await api.getDefaultSettings())
        const merged = unwrap(await api.saveSettings(which === 'calc' ? { calc: defaults.calc as DeepPartial<CalcSettings> } : { display: defaults.display as DeepPartial<DisplaySettings> }))
        setSettings(merged)
        notify(which === 'calc' ? 'Calculation settings reset to defaults.' : 'Display settings reset to defaults.')
      } catch (e) {
        notify(errorText(e), 'error')
      }
    },
    [api, notify],
  )

  const setGroups = useCallback((g: OptionalGroups) => {
    setGroupsState(g)
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(g))
    } catch {
      // storage unavailable: keep in memory
    }
  }, [])

  const announce = useCallback((msg: string) => {
    window.clearTimeout(liveTimer.current)
    // display §12: one polite live region, debounced 250 ms.
    liveTimer.current = window.setTimeout(() => setLiveText(msg), 250)
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      api,
      mock,
      settings,
      display: settings.display,
      calc: settings.calc,
      mode: labelModeOf(settings.display),
      setDisplay,
      setCalc,
      resetSettings,
      groups,
      setGroups,
      announce,
      notify,
    }),
    [api, mock, settings, setDisplay, setCalc, resetSettings, groups, setGroups, announce, notify],
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="visually-hidden" aria-live="polite" role="status">
        {liveText}
      </div>
    </AppContext.Provider>
  )
}
