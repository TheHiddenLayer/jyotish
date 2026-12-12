/**
 * Opening, recomputing and saving charts (plan E17; extracted from App.tsx by U1b). The chart shown always uses the
 * current calculation settings; a saved file's snapshot and time resolution are compared with it and every difference
 * is a warning (model/saved.ts). How a saved chart's birth moment is resolved (`computeSaved`):
 *
 * 1. Its input as stored, under the current settings. When that gives the saved offset, that is the chart: every note
 *    of how the offset was chosen stays (a birth moment that moved at the same offset, through the UTC conversion, is
 *    said).
 * 2. Otherwise, while the time settings that decide the offset (`sameTimeSettings`) are the saved ones, only the zone
 *    data or this version's zone rules differ: the chart keeps the offset saved with it (`pinnedResolution`, astro-core
 *    §4.7 ZR-4, D3) and the chip offers to re-resolve, previewing both and writing the file only on accept.
 * 3. After a deliberate change of those settings the current ones apply, and the chip offers the saved offset. With the
 *    same UTC to JD conversion that is the saved moment; with another, a pin restores the offset but not the moment
 *    (the engine has no instant pin; a deviation from plan-fixes E17 item 3), and the note says by how much it differs.
 * 4. A clock time the current settings give no single offset (a gap or an overlap they create) never locks the chart:
 *    the saved offset is used, as the candidate it matches or, when none does, pinned. An iṣṭakāla the current settings
 *    cannot place is shown at the clock time of its saved moment at the saved offset (whole seconds), and the note says
 *    that clock time and any difference from the saved moment. So no saved chart becomes unopenable.
 *
 * The chart's `input` is the stored input (model/saved.ts `shownInput`): an edit from the tab never writes a reading,
 * a pin or a clock time the open policy chose, except a pin for zone data alone (a rename keeps `file.resolved`).
 *
 * A tab's context is used only while the tab shows the file it was read from (model/saved.ts `tabContext`). One left
 * from a deleted file is dropped at the next recompute (the chart is then the input as entered, an unsaved chart's);
 * one left on a tab saved anew as another file is replaced by that file's, read again. The actions refuse such a
 * context in words, and "Re-resolve and save" writes only a file that is still as it was read.
 *
 * Only zone-mode clock times are pinned (`pinnable`: the engine reads `pinnedResolution` for `timeMode: 'zone'` only,
 * and an unknown birth time has a working moment of its own); a fixed offset or LMT time differs only through
 * `jdConversion`, which the warning says.
 */
import type { JyotishApi, SaveChartRequest } from '@shared/api'
import { jdUtToWallPartsFixed } from '@shared/format'
import { sameValue } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, LocalDateTime, SavedChartFile } from '@shared/types'
import { EngineCallError, unwrap } from '../api'
import { SAMPLE_INPUT } from './sample'
import {
  actsAs,
  chartFingerprint,
  isSavedContext,
  patchOf,
  pinnable,
  pinOf,
  rawChanges,
  reresolveBlock,
  resolvedOf,
  sameInstant,
  sameOffset,
  sameResolution,
  sameTimeSettings,
  savedContext,
  savedSettingsPatch,
  settingChanges,
  shownInput,
  tabContext,
  unpinnedInput,
  unreadableKeys,
  withSavedWarnings,
  type SavedChartContext,
  type SettingChange,
} from './saved'
import type { OpenedChart } from '../shell/workspaceModel'

// The opened chart's shape lives with the workspace state (shell/workspaceModel.ts, DOM-free).
export type { OpenedChart }

export const LAST_KEY = 'jyotish.ui.lastChartId.v1'

export function readLast(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

export function writeLast(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_KEY, id)
    else localStorage.removeItem(LAST_KEY)
  } catch {
    // storage unavailable
  }
}

function isCode(e: unknown, ...codes: string[]): boolean {
  return e instanceof EngineCallError && codes.includes(e.code)
}

function withoutChoice(input: ChartInput): ChartInput {
  const { offsetChoice: _choice, ...rest } = input
  return rest
}

type Computed = { chart: ChartResult; saved: SavedChartContext }

/** The steps of the open policy for one saved context under one set of settings. */
interface Policy {
  api: JyotishApi
  ctx: SavedChartContext
  calc: CalcSettings
  /** The input as stored, unpinned. */
  input: ChartInput
  compute: (i: ChartInput) => Promise<ChartResult>
  /** The result: the chart with the stored input (`shownInput`), and how its moment was resolved. */
  done: (chart: ChartResult, use: SavedChartContext['use']) => Computed
  /** The stored input with the saved offset pinned. */
  pinned: (use: SavedChartContext['use']) => Promise<Computed>
}

/**
 * The chart of a saved file under `calc`, and the context saying how its birth moment was resolved (header). The
 * chart's `input` is the stored one (`shownInput`), whatever input computed it.
 */
export async function computeSaved(api: JyotishApi, ctx: SavedChartContext, calc: CalcSettings): Promise<Computed> {
  const input = unpinnedInput(ctx.input)
  const compute = async (i: ChartInput): Promise<ChartResult> => unwrap(await api.computeChart({ input: i, settings: calc }))
  const done = (chart: ChartResult, use: SavedChartContext['use']): Computed => {
    const saved: SavedChartContext = { ...ctx, use }
    return { chart: { ...chart, input: shownInput(saved) }, saved }
  }
  const pinned = async (use: SavedChartContext['use']): Promise<Computed> => done(await compute({ ...input, pinnedResolution: pinOf(ctx.resolved) }), use)
  const p: Policy = { api, ctx, calc, input, compute, done, pinned }
  const zone = pinnable(input)
  const sameTime = sameTimeSettings(ctx.settings, calc)

  // The saved offset, kept by the user after a time setting changed (step 3); with the saved time settings back, the
  // policy applies again.
  if (zone && ctx.instant === 'saved' && !sameTime) return pinned({ kind: 'pinned', why: 'saved' })

  let chart: ChartResult
  try {
    chart = await compute(input)
  } catch (e) {
    if (zone && isCode(e, 'TIME_UNRESOLVED')) return sameTime ? pinned({ kind: 'pinned', why: 'tzdata' }) : unresolvedFallback(p)
    if (input.timeMode === 'ishtakala' && isCode(e, 'TIME_ISHTAKALA_RANGE', 'TIME_ISHTAKALA_POLAR')) return ishtakalaFallback(p, e)
    throw e
  }
  // Step 2: with the saved time settings, another offset can only come from the zone data or this version's rules.
  if (zone && sameTime && !sameOffset(chart.time.offsetMinutes, ctx.resolved.offsetMinutes)) return pinned({ kind: 'pinned', why: 'tzdata' })
  return done(chart, { kind: 'current' })
}

/**
 * Step 4: the current time settings give the clock time no single offset. The reading saved with the chart is used: as
 * the candidate it matches (an overlap the current settings also see), else pinned.
 */
async function unresolvedFallback(p: Policy): Promise<Computed> {
  const bare = withoutChoice(p.input)
  const res = unwrap(await p.api.resolveTime({ input: bare, settings: p.calc }))
  if (res.status === 'ok') {
    // Only a stale choice was in the way: the time resolves on its own now.
    return p.done(await p.compute(bare), { kind: 'current' })
  }
  const match = res.candidates.find((c) => sameOffset(c.offsetMinutes, p.ctx.resolved.offsetMinutes))
  if (match) return p.done(await p.compute({ ...bare, offsetChoice: { offsetMinutes: match.offsetMinutes } }), { kind: 'unresolved', status: res.status, reading: 'choice' })
  return p.pinned({ kind: 'unresolved', status: res.status, reading: 'saved' })
}

/**
 * Further than this from the saved moment, a clock time is not the saved moment's: whole seconds, plus |UT1 − UTC|, which
 * is 0 before 1972, under 0.9 s while Swiss Ephemeris has measured values and up to about 1 s where it extrapolates
 * (1.0007 s in August 2030; dashas §1.2.2 "UT1 and UTC").
 */
const MAX_CLOCK_SHIFT_S = 2

/**
 * Step 4, iṣṭakāla: the current settings cannot place it in its Vedic day (another ghaṭī length or sunrise). The file
 * stores no clock time for it (the input's `dateTime` is a placeholder the iṣṭakāla does not read, IK-7), so the chart
 * is computed at the clock time of the saved moment at the saved offset, as a fixed-offset time:
 * - the engine's own wall-clock echo (IK-8) under the settings saved with the chart, when they place the iṣṭakāla at
 *   the saved moment and offset: what the birth data form showed when it was saved;
 * - else the saved moment read on the clock at the saved offset, as the app shows every time (@shared/format).
 * Either is whole seconds; the chart is checked against the saved moment (the note says any difference) and not shown
 * when it is further than MAX_CLOCK_SHIFT_S, so it is never claimed as the saved chart when it is not.
 */
async function ishtakalaFallback(p: Policy, cause: unknown): Promise<Computed> {
  const r = p.ctx.resolved
  const wall = (await savedEcho(p)) ?? wallAt(r.jdUt, r.offsetMinutes)
  const { ishtakala: _ik, ...clock } = p.input
  const chart = await p.compute({ ...clock, dateTime: wall, timeMode: 'fixedOffset', fixedOffsetMinutes: r.offsetMinutes })
  if (!sameOffset(chart.time.offsetMinutes, r.offsetMinutes) || Math.abs(chart.time.jdUt - r.jdUt) * 86400 > MAX_CLOCK_SHIFT_S) throw cause
  return p.done(chart, { kind: 'ishtakala', wall })
}

/** The engine's IK-8 echo of the iṣṭakāla under the saved settings, when they place it at the saved moment and offset. */
async function savedEcho(p: Policy): Promise<LocalDateTime | null> {
  try {
    const res = unwrap(await p.api.resolveTime({ input: p.input, settings: p.ctx.settings }))
    const w = res.ishtakala?.wall
    return w && res.jdUt !== null && sameInstant(res.jdUt, p.ctx.resolved.jdUt) && sameOffset(res.offsetMinutes, p.ctx.resolved.offsetMinutes) ? w : null
  } catch {
    return null // the saved settings do not place it either (another engine version): the saved moment's clock reading
  }
}

/** The clock reading of `jdUt` at a fixed offset, whole seconds (truncated, as every time the app shows). */
function wallAt(jdUt: number, offsetMinutes: number): LocalDateTime {
  const w = jdUtToWallPartsFixed(jdUt, offsetMinutes)
  return { year: w.year, month: w.month, day: w.day, hour: w.hour, minute: w.minute, second: Math.floor(w.second) }
}

/** The opened chart of a saved context under `calc`, with its saved-file warnings: the tab of the file `ctx.id`. */
async function openedOf(api: JyotishApi, ctx: SavedChartContext, calc: CalcSettings): Promise<OpenedChart> {
  const r = await computeSaved(api, ctx, calc)
  return { chart: withSavedWarnings(r.chart, r.saved, calc), savedId: ctx.id, calc, saved: r.saved }
}

export async function openSavedChart(api: JyotishApi, id: string, calc: CalcSettings): Promise<OpenedChart> {
  const file = unwrap(await api.loadChart(id))
  return openedOf(api, savedContext(file), calc)
}

export async function computeSample(api: JyotishApi, calc: CalcSettings): Promise<OpenedChart> {
  const chart = unwrap(await api.computeChart({ input: SAMPLE_INPUT, settings: calc }))
  return { chart, savedId: null, calc, saved: null, sample: true }
}

/**
 * Recompute an open chart with new settings. A saved chart goes through its open policy and is compared with its file
 * again. A tab holding the context of another file than its own (a chart whose file was deleted and that was then
 * saved as a new one, Requests: AppShell ⌘S to use `saveToLibrary`) is compared with its own file, read again, as
 * reopening it would be. Any other chart is computed from its input as entered, with nothing to compare: a context left
 * from a deleted file goes, with the pin, reading or clock time its policy chose, and an unsaved chart never keeps a
 * pin (it holds a saved file's offset; there is none, however the workspace forgot the file).
 */
export async function recomputeChart(api: JyotishApi, o: OpenedChart, calc: CalcSettings): Promise<OpenedChart> {
  const own = tabContext(o)
  if (own) return { ...o, ...(await openedOf(api, own, calc)) }
  const left = isSavedContext(o.saved) ? o.saved : null
  if (left && o.savedId) {
    const file = await api.loadChart(o.savedId)
    if (file.ok) return { ...o, ...(await openedOf(api, savedContext(file.value), calc)) }
  }
  if (left) return { ...o, chart: unwrap(await api.computeChart({ input: left.input, settings: calc })), calc, saved: null }
  const input = o.savedId ? o.chart.input : unpinnedInput(o.chart.input)
  const chart = unwrap(await api.computeChart({ input, settings: calc }))
  return { ...o, chart: withSavedWarnings(chart, o.saved, calc), calc }
}

// ---------------------------------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------------------------------

/**
 * The save request of a computed chart: its input (unpinned: the pin's offset is the `resolved` record), the engine's
 * resolution, the settings it was computed with and its key results (`fingerprint`, plan-fixes E17 item 6).
 * views/BirthForm.tsx builds the same request (Requests: I2 to use this one).
 */
export function saveRequestOf(chart: ChartResult, input: ChartInput = chart.input, id?: string): SaveChartRequest {
  const req: SaveChartRequest = { ...(id ? { id } : {}), input: unpinnedInput(input), resolved: resolvedOf(chart), settings: chart.settings }
  const fingerprint = chartFingerprint(chart)
  return fingerprint ? { ...req, fingerprint } : req
}

/**
 * The tab of a chart just saved as `file` (computed as `chart` under `calc`): a saved chart from then on, compared with
 * its file on every recompute, as if it had been opened (`saved` is its context, not null). A chart computed with a pin
 * (a rename of a chart pinned for zone data, item 7) keeps saying so. Requests: AppShell (⌘S, `onComputed`) to use it.
 */
export function openedAfterSave(file: SavedChartFile, chart: ChartResult, calc: CalcSettings): OpenedChart {
  const use: SavedChartContext['use'] = chart.input.timeMode === 'zone' && chart.input.pinnedResolution ? { kind: 'pinned', why: 'tzdata' } : { kind: 'current' }
  const saved: SavedChartContext = { ...savedContext(file), use }
  return { chart: withSavedWarnings({ ...chart, input: shownInput(saved) }, saved, calc), savedId: file.id, calc, saved }
}

/** Save an unsaved chart to the library: the opened chart it becomes (`openedAfterSave`). */
export async function saveToLibrary(api: JyotishApi, o: OpenedChart): Promise<OpenedChart> {
  const file = unwrap(await api.saveChart(saveRequestOf(o.chart)))
  return { ...o, ...openedAfterSave(file, o.chart, o.calc), sample: false }
}

/** Save an unsaved chart to the library (⌘S); returns its new library id (`saveToLibrary` returns the whole tab). */
export async function saveOpenedChart(api: JyotishApi, o: OpenedChart): Promise<string> {
  return unwrap(await api.saveChart(saveRequestOf(o.chart))).id
}

// ---------------------------------------------------------------------------------------------------
// The chip's actions
// ---------------------------------------------------------------------------------------------------

/** Why an action of the chip is refused, in words a toast can carry after its own lead. */
export const NOT_IN_LIBRARY = 'This chart is not saved in the library.'
export const FILE_CHANGED = 'The chart file changed after this chart was opened; open the chart from the library again.'

/**
 * The context of the file a tab shows (`tabContext`), or a refusal: a chart not in the library (never saved, or its
 * file deleted), or a tab that holds another file's context (saved anew after its file was deleted).
 */
function ownContext(o: Pick<OpenedChart, 'saved' | 'savedId'>): SavedChartContext {
  const ctx = tabContext(o)
  if (ctx) return ctx
  throw new Error(o.savedId ? FILE_CHANGED : NOT_IN_LIBRARY)
}

/**
 * The saved offset (`saved`) or the current settings' one (`auto`) for a chart whose time settings changed (the
 * chip's "Use the offset saved with this chart" / "Use the birth moment of the current settings"). Nothing is
 * written. Like `acceptReresolution`, it returns the opened chart's own fields only (a tab's view state is the
 * workspace's). Refused for a tab that does not show the file its context was read from (`ownContext`).
 */
export async function setSavedInstant(api: JyotishApi, o: OpenedChart, calc: CalcSettings, instant: SavedChartContext['instant']): Promise<OpenedChart> {
  return openedOf(api, { ...ownContext(o), instant }, calc)
}

/**
 * The chart under today's zone data and this version's rules, for the re-resolution preview: the input as stored,
 * unpinned. Null when they give the clock time no single offset (it cannot be re-resolved without a choice). Refused
 * for a tab that does not show the file its context was read from (`ownContext`).
 */
export async function reresolvedChart(api: JyotishApi, o: OpenedChart, calc: CalcSettings): Promise<ChartResult | null> {
  const ctx = ownContext(o)
  try {
    return unwrap(await api.computeChart({ input: unpinnedInput(ctx.input), settings: calc }))
  } catch (e) {
    if (isCode(e, 'TIME_UNRESOLVED')) return null
    throw e
  }
}

/** The outcome of "Apply this chart’s saved settings". */
export interface AppliedSettings {
  /** The settings that changed (as read back). */
  count: number
  /** Restores every setting that changed to the value in use before (with KP's preset keys when it sets KP). */
  undo: DeepPartial<CalcSettings>
  /** The settings that still act otherwise than the snapshot (empty: the settings in use now act as it does). */
  remaining: SettingChange[]
  /** The settings left as they are because this version cannot read their saved values (`unreadableKeys`). */
  skipped: string[]
}

/**
 * "Apply this chart’s saved settings" (plan-fixes E17 item 4): patches the global settings (`savedSettingsPatch`;
 * through the app's `setCalc`, which reports a rejection itself), then reads them back. Null when nothing differs or
 * nothing changed (the save was rejected). Otherwise what changed, an undo built from the read-back (so it restores
 * whatever the store changed, a preset included), what still differs, so success is only claimed when it is true, and
 * the settings it did not touch because their saved values cannot be read (the default in their place was not saved).
 */
export async function applySavedSettings(
  api: JyotishApi,
  saved: Pick<SavedChartContext, 'settings' | 'issues'>,
  current: CalcSettings,
  setCalc: (patch: DeepPartial<CalcSettings>) => Promise<void>,
): Promise<AppliedSettings | null> {
  const skipped = unreadableKeys(saved.issues)
  const { patch, count } = savedSettingsPatch(saved.settings, current, skipped)
  if (count === 0) return null
  await setCalc(patch)
  const after = unwrap(await api.getSettings()).calc
  const changed = rawChanges(current, after)
  if (changed.length === 0) return null
  return { count: changed.length, undo: patchOf(current, changed), remaining: settingChanges(saved.settings, after, skipped), skipped }
}

/**
 * The file is still as this context read it (its write time and everything the context took from it): a write from
 * the context then replaces only what it says it replaces. Refused in words when the file is gone or was written since.
 */
async function assertAsRead(api: JyotishApi, ctx: SavedChartContext): Promise<void> {
  const r = await api.loadChart(ctx.id)
  if (!r.ok && r.error.code === 'NOT_FOUND') throw new Error(NOT_IN_LIBRARY)
  const now = savedContext(unwrap(r))
  if (!sameValue(now, { ...ctx, instant: now.instant, use: now.use })) throw new Error(FILE_CHANGED)
}

/**
 * Accept the re-resolution (plan-fixes E17 item 2): the file is written with today's resolution of its own input and
 * the results it gives (recorded under the settings saved with the chart, which decide the same resolution: the
 * re-resolution is offered only with the saved time settings). Its input and settings snapshot are written back as
 * this version read them (model/saved.ts `reresolveCopy` says so; Requests: E1/C2 for a write of `resolved` alone).
 * Refused for a tab that does not show the file its context was read from (`ownContext`), for a file deleted or written
 * since it was read (`assertAsRead`: its input and snapshot would be overwritten with older ones), and for a file whose
 * data this version would drop (`reresolveBlock`). The tab then shows the re-resolved chart.
 */
export async function acceptReresolution(api: JyotishApi, o: OpenedChart, calc: CalcSettings, reresolved: ChartResult): Promise<OpenedChart> {
  const ctx = ownContext(o)
  await assertAsRead(api, ctx)
  if (reresolveBlock(ctx, reresolved)) throw new Error('Saving this chart here would lose data this version cannot read.')
  const input = unpinnedInput(ctx.input)
  const resolved = resolvedOf(reresolved)
  // The results are recorded from the chart computed as the file will say: the snapshot's settings, this resolution.
  const asSaved = actsAs(ctx.settings, calc) ? reresolved : unwrap(await api.computeChart({ input, settings: ctx.settings }))
  const fingerprint = sameResolution(asSaved, resolved) ? chartFingerprint(asSaved) : null
  const req: SaveChartRequest = { id: ctx.id, input, resolved, settings: ctx.settings, ...(fingerprint ? { fingerprint } : {}) }
  // The file as written: this version's form, this app's version, no load issues (a refused file never gets here).
  const file = unwrap(await api.saveChart(req))
  return openedOf(api, savedContext(file), calc)
}
