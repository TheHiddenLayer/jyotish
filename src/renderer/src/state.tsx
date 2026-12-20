/**
 * Application-wide React state (plan-redesign §2.2; P2, P7, P9): API handle, settings (calc + display) with
 * display patches coalesced and persisted after 300 ms idle, label mode, the injectable clock ("now", display §8.2)
 * ticking on minute boundaries and paused while the window is hidden, the selection with hover in an external store,
 * toasts, the polite live region (display §12), the dirty guard, and the view-command and view-bar slot registries
 * that views use to extend the palette and the view bar.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { JyotishApi } from '@shared/api'
import type { AppSettings, CalcSettings, DeepPartial, DisplaySettings } from '@shared/types'
import { errorText, unwrap } from './api'
import { labelModeOf, type LabelMode } from './model/names'
import type { Selection } from './model/interaction'
import { NO_OPTIONAL_GROUPS, type OptionalGroups } from './model/labels'
import { msToJd } from './model/time'
import type { Command } from './shell/commands'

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
  /** Replace the settings with ones the main process returned (D21 adopt / keep). */
  applySettings: (s: AppSettings) => void
  groups: OptionalGroups
  setGroups: (g: OptionalGroups) => void
  announce: (msg: string) => void
  notify: (msg: ToastText, kind?: ToastKind, action?: ToastAction) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const v = useContext(AppContext)
  if (!v) throw new Error('useApp outside provider')
  return v
}

// ---------------------------------------------------------------------------------------------------
// Clock (display §8.2 "now comes from an injectable clock"; plan-redesign §2.2: minute boundaries, paused if hidden)
// ---------------------------------------------------------------------------------------------------

const NowContext = createContext<number>(msToJd(Date.now()))

export function NowProvider({ children, fixedJd }: { children: ReactNode; fixedJd?: number }): React.JSX.Element {
  const [now, setNow] = useState(() => fixedJd ?? msToJd(Date.now()))
  useEffect(() => {
    if (fixedJd !== undefined) return
    let timer: number | undefined
    const schedule = (): void => {
      window.clearTimeout(timer)
      if (document.hidden) return
      // Fire just after the next minute boundary, so "now" reads the new minute everywhere at once.
      timer = window.setTimeout(
        () => {
          setNow(msToJd(Date.now()))
          schedule()
        },
        60_000 - (Date.now() % 60_000) + 20,
      )
    }
    const onVis = (): void => {
      if (!document.hidden) setNow(msToJd(Date.now()))
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [fixedJd])
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>
}

export function useNow(): number {
  return useContext(NowContext)
}

// ---------------------------------------------------------------------------------------------------
// Selection (display §9.1). Hover lives in an external store (P2): only hover readers re-render on pointer moves.
// ---------------------------------------------------------------------------------------------------

export interface SelectionValue {
  selection: Selection
  hover: Selection
  select: (s: Selection) => void
  setHover: (s: Selection) => void
}

interface HoverStore {
  get: () => Selection
  set: (s: Selection) => void
  subscribe: (fn: () => void) => () => void
}

function createHoverStore(): HoverStore {
  let value: Selection = null
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set: (s) => {
      if (s === value || (s && value && JSON.stringify(s) === JSON.stringify(value))) return
      value = s
      for (const fn of subs) fn()
    },
    subscribe: (fn) => {
      subs.add(fn)
      return () => {
        subs.delete(fn)
      }
    },
  }
}

const NULL_HOVER = createHoverStore()
const SelectionContext = createContext<{ selection: Selection; select: (s: Selection) => void; hover: HoverStore }>({ selection: null, select: () => undefined, hover: NULL_HOVER })

/** Selection for one chart tab; `onChange` lets the workspace keep it per tab (each tab keeps its own focus). */
export function SelectionProvider({ children, value, onChange }: { children: ReactNode; value?: Selection; onChange?: (s: Selection) => void }): React.JSX.Element {
  const [own, setOwn] = useState<Selection>(null)
  const selection = value === undefined ? own : value
  const [hover] = useState(createHoverStore)
  const select = useCallback(
    (s: Selection) => {
      if (onChange) onChange(s)
      else setOwn(s)
    },
    [onChange],
  )
  const ctx = useMemo(() => ({ selection, select, hover }), [selection, select, hover])
  return <SelectionContext.Provider value={ctx}>{children}</SelectionContext.Provider>
}

export function useSelection(): SelectionValue {
  const { selection, select, hover } = useContext(SelectionContext)
  const h = useSyncExternalStore(hover.subscribe, hover.get, hover.get)
  return { selection, hover: h, select, setHover: hover.set }
}

/** Selection without subscribing to hover (P2). */
export function useSelectionOnly(): Pick<SelectionValue, 'selection' | 'select'> {
  const { selection, select } = useContext(SelectionContext)
  return { selection, select }
}

// ---------------------------------------------------------------------------------------------------
// Toasts (DESIGN §5 Small parts: 6 s, paused on hover or focus; role=status)
// ---------------------------------------------------------------------------------------------------

export type ToastKind = 'info' | 'success' | 'error'
export interface ToastAction {
  label: string
  run: () => void
}
/** A toast's text: plain, or with its object (a chart name) set in bold, DESIGN §5 Toast ("Saved **Ananya Rao**."). */
export type ToastText = string | { pre?: string; obj: string; post?: string }
export interface Toast {
  id: number
  msg: ToastText
  kind: ToastKind
  action?: ToastAction
  ms: number
}

type ToastListener = () => void
const toastState = { list: [] as Toast[], seq: 0, subs: new Set<ToastListener>() }
function emitToasts(): void {
  for (const fn of toastState.subs) fn()
}
export const toastStore = {
  push(msg: ToastText, kind: ToastKind, action?: ToastAction): void {
    toastState.seq += 1
    toastState.list = [...toastState.list, { id: toastState.seq, msg, kind, action, ms: kind === 'error' ? 10_000 : 6_000 }].slice(-4)
    emitToasts()
  },
  dismiss(id: number): void {
    toastState.list = toastState.list.filter((t) => t.id !== id)
    emitToasts()
  },
  subscribe(fn: ToastListener): () => void {
    toastState.subs.add(fn)
    return () => {
      toastState.subs.delete(fn)
    }
  },
  get: (): Toast[] => toastState.list,
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.get)
}

// ---------------------------------------------------------------------------------------------------
// Dirty guard (plan-redesign §2.2): BirthForm registers; the shell asks before navigating away.
// ---------------------------------------------------------------------------------------------------

const dirtyGuards = new Map<number, string>()
let dirtySeq = 0

/** Register unsaved edits under `label` while `isDirty`; the shell confirms "Discard changes to ‘label’?" first. */
export function useDirtyGuard(isDirty: boolean, label: string): void {
  useEffect(() => {
    if (!isDirty) return
    dirtySeq += 1
    const id = dirtySeq
    dirtyGuards.set(id, label)
    return () => {
      dirtyGuards.delete(id)
    }
  }, [isDirty, label])
}

const dirtyChecks = new Map<number, () => string | null>()

/**
 * Register a check asked at the moment of navigating: it returns the label of edits that would be lost, or null. The
 * shell uses it for the intake (AppShell `IntakeSection` compares the form's fields with what they held when it
 * opened) until BirthForm registers its own state with `useDirtyGuard`.
 */
export function useDirtyCheck(check: () => string | null): void {
  useEffect(() => {
    dirtySeq += 1
    const id = dirtySeq
    dirtyChecks.set(id, check)
    return () => {
      dirtyChecks.delete(id)
    }
  }, [check])
}

/** The label of the first registered dirty editor, or null when nothing would be lost. */
export function dirtyLabel(): string | null {
  for (const v of dirtyGuards.values()) return v
  for (const check of dirtyChecks.values()) {
    const label = check()
    if (label) return label
  }
  return null
}

// ---------------------------------------------------------------------------------------------------
// View commands (palette entries a view adds while it is showing) and the view-bar slot (DESIGN §5 View bar).
// ---------------------------------------------------------------------------------------------------

type CmdListener = () => void
const viewCmds = { map: new Map<string, readonly Command[]>(), list: [] as Command[], subs: new Set<CmdListener>() }
function emitCmds(): void {
  viewCmds.list = [...viewCmds.map.values()].flat()
  for (const fn of viewCmds.subs) fn()
}

/** A view adds commands to the palette while it is mounted and visible (`key` = the view id). */
export function useViewCommands(key: string, cmds: readonly Command[]): void {
  useEffect(() => {
    viewCmds.map.set(key, cmds)
    emitCmds()
    return () => {
      viewCmds.map.delete(key)
      emitCmds()
    }
  }, [key, cmds])
}

export function useRegisteredViewCommands(): readonly Command[] {
  return useSyncExternalStore(
    (fn) => {
      viewCmds.subs.add(fn)
      return () => {
        viewCmds.subs.delete(fn)
      }
    },
    () => viewCmds.list,
    () => viewCmds.list,
  )
}

/** The view bar's right-side slot element (portal target), set by ViewBar, read by `ViewBarSlot`. */
const slotStore = { el: null as HTMLElement | null, subs: new Set<() => void>() }
export function setViewBarSlotElement(el: HTMLElement | null): void {
  if (slotStore.el === el) return
  slotStore.el = el
  for (const fn of slotStore.subs) fn()
}
export function useViewBarSlotElement(): HTMLElement | null {
  return useSyncExternalStore(
    (fn) => {
      slotStore.subs.add(fn)
      return () => {
        slotStore.subs.delete(fn)
      }
    },
    () => slotStore.el,
    () => slotStore.el,
  )
}

/** Varga-by-number sequences (`v` + digits): the showing view registers the handler (U3 Overview slot 2, U8 Vargas). */
const vargaSeq = { handler: null as ((n: number) => void) | null }
export function useVargaSequence(handler: ((n: number) => void) | null): void {
  useEffect(() => {
    vargaSeq.handler = handler
    return () => {
      if (vargaSeq.handler === handler) vargaSeq.handler = null
    }
  }, [handler])
}
export function runVargaSequence(n: number): boolean {
  if (!vargaSeq.handler) return false
  vargaSeq.handler(n)
  return true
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

export function mergeDeep<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) out[k] = mergeDeep(out[k], v)
  return out as T
}

/** P9: display patches coalesce and persist after this much idle time. */
export const DISPLAY_SAVE_IDLE_MS = 300

/**
 * The page's verify object as the display save's e2e hook writes to it (structural, as kit/audit's `VerifyHost`): the
 * kit makes it at module load (`{ instruments: {} }`, its registry), and the provider adds `flushDisplay` while mounted.
 */
interface FlushHost {
  __verify?: { instruments: Record<string, unknown>; flushDisplay?: () => Promise<boolean> }
}

export function AppProvider(props: { api: JyotishApi; mock: boolean; initialSettings: AppSettings; children: ReactNode }): React.JSX.Element {
  const { api, mock, initialSettings, children } = props
  const [settings, setSettings] = useState<AppSettings>(initialSettings)
  const [groups, setGroupsState] = useState<OptionalGroups>(loadGroups)
  const [liveText, setLiveText] = useState('')
  const liveTimer = useRef<number | undefined>(undefined)
  const pendingDisplay = useRef<DeepPartial<DisplaySettings> | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  /** The display save in flight, until it settles: a flush with nothing pending answers as it. */
  const savingDisplay = useRef<Promise<boolean> | null>(null)

  const notify = useCallback((msg: ToastText, kind: ToastKind = 'info', action?: ToastAction) => toastStore.push(msg, kind, action), [])

  // Saves the pending display patch now; true once a patch is stored, false where none was pending or the save failed.
  // With none pending while the last save is still in flight (the idle timer took the patch), it answers as that save.
  const flushDisplay = useCallback((): Promise<boolean> => {
    window.clearTimeout(saveTimer.current)
    const patch = pendingDisplay.current
    pendingDisplay.current = null
    if (!patch) return savingDisplay.current ?? Promise.resolve(false)
    const saving = api.saveSettings({ display: patch }).then(
      (r) => {
        if (!r.ok) notify(`Display settings not saved: ${r.error.message}`, 'error')
        return r.ok
      },
      (e: unknown) => {
        notify(errorText(e), 'error')
        return false
      },
    )
    savingDisplay.current = saving
    void saving.then(() => {
      if (savingDisplay.current === saving) savingDisplay.current = null
    })
    return saving
  }, [api, notify])

  useEffect(() => {
    const onHide = (): void => void flushDisplay()
    window.addEventListener('pagehide', onHide)
    // The e2e's flush (IK.md §16 `window.__verify.flushDisplay`, harness `flushDisplayHook`): a step reads the settings
    // it begins on once the app's pending display save is stored, never by waiting out the 300 ms idle (review 1 of
    // wave 4: two reads 350 ms apart read a save that came late under load as unsaved).
    const host = window as unknown as FlushHost
    const v = (host.__verify ??= { instruments: {} })
    v.flushDisplay = flushDisplay
    return () => {
      window.removeEventListener('pagehide', onHide)
      if (v.flushDisplay === flushDisplay) delete v.flushDisplay
      void flushDisplay()
    }
  }, [flushDisplay])

  const setDisplay = useCallback(
    (patch: DeepPartial<DisplaySettings>) => {
      setSettings((s) => ({ ...s, display: mergeDeep(s.display, patch) }))
      pendingDisplay.current = mergeDeep(pendingDisplay.current ?? {}, patch)
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => void flushDisplay(), DISPLAY_SAVE_IDLE_MS)
    },
    [flushDisplay],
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
        void flushDisplay()
        const defaults = unwrap(await api.getDefaultSettings())
        const merged = unwrap(
          await api.saveSettings(which === 'calc' ? { calc: defaults.calc as DeepPartial<CalcSettings> } : { display: defaults.display as DeepPartial<DisplaySettings> }),
        )
        setSettings(merged)
        notify(which === 'calc' ? 'Calculation settings reset to defaults.' : 'Display settings reset to defaults.', 'success')
      } catch (e) {
        notify(errorText(e), 'error')
      }
    },
    [api, notify, flushDisplay],
  )

  const applySettings = useCallback((s: AppSettings) => setSettings(s), [])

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
    // display §12: one polite live region, debounced 250 ms; cleared first and re-set on the next frame so a
    // repeated identical message is spoken again (plan-redesign §2.2). The clear is committed at once (`flushSync`): a
    // clear left to React's scheduler could be batched with the frame's set into one commit, and the region, already
    // holding the message, would then not change, so the repeat went unheard (S16, S17: 1 press in 15 at 1280).
    liveTimer.current = window.setTimeout(() => {
      flushSync(() => setLiveText(''))
      requestAnimationFrame(() => setLiveText(msg))
    }, 250)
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
      applySettings,
      groups,
      setGroups,
      announce,
      notify,
    }),
    [api, mock, settings, setDisplay, setCalc, resetSettings, applySettings, groups, setGroups, announce, notify],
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
