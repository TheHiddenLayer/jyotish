/**
 * Opening a saved chart (plan E17; data model SavedChartFile, src/shared/types/storage.ts). The app shows every chart
 * with the current calculation settings (the global-settings model, plan-fixes §7 item 3), so a saved chart is
 * recomputed, and whatever the file recorded that the chart shown does not match is said in words, never silently
 * replaced:
 * - the settings snapshot, compared as the settings act (`effectiveCalcSettings`: an upgraded pre-epoch snapshot that
 *   differs from the settings in use only in form is no difference): SAVED_SETTINGS_DIFFER;
 * - the time resolution. With the saved time settings (`sameTimeSettings`) a chart keeps the offset saved with it
 *   (`pinnedResolution`, astro-core §4.7 ZR-4) when today's zone data or this version's zone rules give another, and
 *   offers to re-resolve; after a deliberate change of those settings the current ones apply and the saved offset is
 *   offered; a clock time the current settings cannot resolve falls back to the saved reading, and an iṣṭakāla they
 *   cannot place to the clock time of the saved moment, so no saved chart becomes unopenable: SAVED_RESOLUTION_DIFFERS.
 *   Wherever the moment shown is not the saved one to the millisecond, the note says by how much and why;
 * - a file written by a newer app (SAVED_BY_NEWER_APP), the results recorded at save time (SAVED_RESULTS_CHANGED,
 *   info) and snapshot values this version cannot read (SAVED_SETTINGS_UNREADABLE, D37: invalid values only). The
 *   library puts a default in place of such a value; that default is never shown as the chart's saved value, never
 *   compared and never applied (`unreadableKeys`): what was saved there is unknown, and the notice says so.
 *
 * The chart a tab shows carries the file's input as stored (`shownInput`): how its moment was computed (a pin, a
 * reading the current settings needed, the clock time of an iṣṭakāla) is `SavedChartContext.use`, never written back by
 * an edit. Only a pin for zone data or zone rules alone stays on it, so a rename keeps `file.resolved` (item 7).
 *
 * A context belongs to the file it was read from (`SavedChartContext.id`). A tab uses it only while it shows that file
 * (`tabContext`: its `savedId` is the context's id); a context left on a tab whose file was deleted, or that was saved
 * anew as another file, is never compared, offered or written (plan-final E17 review, round 2).
 *
 * The words come from the Settings catalogue (labels, option names) through shell/defaultsText.ts, so a key path, a raw
 * value or a glyph no bundled face has (U+2192) never reaches the banner. Formatting and lookups only (D24): every value
 * compared is engine output or the file's own record.
 */
import type {
  CalcSettings,
  ChartFingerprint,
  ChartInput,
  ChartResult,
  ChartWarning,
  DashaPeriod,
  DeepPartial,
  LocalDateTime,
  OffsetSource,
  PinnedResolution,
  PlanetId,
  SavedChartFile,
  SettingLeafValue,
  SettingsSnapshotIssue,
  TimeStatus,
} from '@shared/types'
import { CALC_SETTINGS_SCHEMA, effectiveCalcSettings, getAt, isRecord, sameValue, schemaLeafPaths } from '@shared/settings'
import { labelOf, metaOf, valueText } from '../shell/defaultsText'
import type { OpenedChart } from '../shell/workspaceModel'
import { currentPath } from './dasha'
import { plural } from './format'
import { pointName, type LabelMode } from './names'
import { clockText, MONTH_NAMES } from './parseInput'
import { formatOffset } from './time'

// ---------------------------------------------------------------------------------------------------
// The opened file
// ---------------------------------------------------------------------------------------------------

/** A clock time the current settings cannot resolve to one offset (astro-core §4.3). */
export type UnresolvedStatus = Exclude<TimeStatus, 'ok'>

/**
 * How the birth moment of the chart showing was resolved:
 * - `current`: by the current settings and zone data (the chart file's `input`, as entered);
 * - `pinned`: with the offset saved with the chart (`pinnedResolution`), because only the zone data differs (`tzdata`)
 *   or because the user asked for the saved birth moment after changing a time setting (`saved`);
 * - `unresolved`: the current settings give the clock time no single offset (a gap or an overlap they create); the
 *   saved reading is used, as the matching candidate (`choice`) or, when no candidate matches, pinned (`saved`);
 * - `ishtakala`: the current settings cannot place an iṣṭakāla in its Vedic day; the chart is computed at `wall`, the
 *   clock time of the saved moment at the saved offset (whole seconds).
 */
export type ResolutionUse =
  | { kind: 'current' }
  | { kind: 'pinned'; why: 'tzdata' | 'saved' }
  | { kind: 'unresolved'; status: UnresolvedStatus | null; reading: 'choice' | 'saved' }
  | { kind: 'ishtakala'; wall: LocalDateTime }

/**
 * What a tab keeps of the saved file it shows (`OpenedChart.saved`): the snapshot and the resolution it is compared
 * with, the input as stored (what a re-resolution recomputes and writes back), and how its birth moment is resolved.
 */
export interface SavedChartContext extends Pick<SavedChartFile, 'settings' | 'resolved'> {
  /** The library id of the file it was read from: a tab's own only while the tab's `savedId` is this id (`tabContext`). */
  id: string
  /** When that file was last written: a re-resolution writes the file only while it is still as read (`acceptReresolution`). */
  modifiedAtIso: string
  /** The file's input as stored, never with a `pinnedResolution` (the open policy decides that). */
  input: ChartInput
  /** Version of the app that wrote the file. */
  appVersion: string
  /** Results recorded at save time, when the file has them. */
  fingerprint: ChartFingerprint | null
  /** Snapshot values the library could not load as stored (plan E1, D37); only `invalid` ones are said. */
  issues: readonly Pick<SettingsSnapshotIssue, 'kind' | 'path'>[]
  /**
   * The stored snapshot is not this version's form (`SavedChartFile.rawSettings`: the upgrade added or dropped keys):
   * a file written from `settings` stores it in this version's form, which acts the same.
   */
  upgraded: boolean
  /** The user's choice for this tab: follow the open policy, or keep the saved birth moment (a time setting changed). */
  instant: 'auto' | 'saved'
  /** How the chart showing was resolved (set with every computation). */
  use: ResolutionUse
}

/** The input without a pinned resolution (a file written while a pin was kept, an echo of a pinned chart). */
export function unpinnedInput(input: ChartInput): ChartInput {
  const { pinnedResolution: _pin, ...rest } = input
  return rest
}

/** The context of a freshly loaded file. */
export function savedContext(file: SavedChartFile): SavedChartContext {
  return {
    id: file.id,
    modifiedAtIso: file.modifiedAtIso,
    settings: file.settings,
    resolved: file.resolved,
    input: unpinnedInput(file.input),
    appVersion: file.app.version,
    fingerprint: file.fingerprint ?? null,
    issues: file.settingsIssues ?? [],
    upgraded: file.rawSettings !== undefined,
    instant: 'auto',
    use: { kind: 'current' },
  }
}

/**
 * The input of the chart a tab shows for a saved file (and the birth data form's start when it is edited): the input
 * as stored. How the moment was computed stays in `use` and never reaches an edit: a reading the current settings
 * needed, a pin to the saved offset after a time setting changed, or the fixed-offset clock time an unplaceable
 * iṣṭakāla is shown at. Two exceptions:
 * - a pin for zone data or this version's zone rules alone (`pinned`, `tzdata`) stays on the input, so a rename keeps
 *   `file.resolved` (plan-fixes E17 item 7, D3) and the time is not re-resolved silently;
 * - an iṣṭakāla's `dateTime` is the clock time the chart is shown at (`ChartResult.input.dateTime` is the IK-8 echo;
 *   the iṣṭakāla does not read it, astro-core §4.1.1 IK-7).
 */
export function shownInput(ctx: Pick<SavedChartContext, 'input' | 'resolved' | 'use'>): ChartInput {
  const use = ctx.use
  if (use.kind === 'pinned' && use.why === 'tzdata') return { ...ctx.input, pinnedResolution: pinOf(ctx.resolved) }
  if (use.kind === 'ishtakala') return { ...ctx.input, dateTime: use.wall }
  return ctx.input
}

/** Whether a tab's `saved` is a full context (opened by model/openChart.ts) rather than a bare snapshot and resolution. */
export function isSavedContext(s: OpenedChart['saved']): s is SavedChartContext {
  return s !== null && 'id' in s && 'input' in s && 'use' in s && 'instant' in s
}

/**
 * The saved-file context of a tab: its `saved` while that is the context of the file the tab shows (`savedId`), else
 * null. A context stays on a tab whose file was deleted (the workspace clears `savedId` only) and on one saved anew as
 * another file; it then describes a file the tab no longer shows, so nothing may compare with it, offer it or write it.
 */
export function tabContext(o: Pick<OpenedChart, 'saved' | 'savedId'>): SavedChartContext | null {
  return isSavedContext(o.saved) && o.savedId !== null && o.saved.id === o.savedId ? o.saved : null
}

/** A bare snapshot and resolution as a context: the chart's own input, resolved by the current settings. */
function asContext(s: Pick<SavedChartFile, 'settings' | 'resolved'>, chart: Pick<ChartResult, 'input'>): SavedChartContext {
  if (isSavedContext(s)) return s
  return {
    id: '',
    modifiedAtIso: '',
    settings: s.settings,
    resolved: s.resolved,
    input: unpinnedInput(chart.input),
    appVersion: '',
    fingerprint: null,
    issues: [],
    upgraded: false,
    instant: 'auto',
    use: { kind: 'current' },
  }
}

/**
 * The resolution a file records for a chart (astro-core §4.1 step 5): the engine's own time record, verbatim. The same
 * record views/BirthForm.tsx writes (its `resolvedOf`); kept here, DOM-free, so the open policy and its tests need no
 * view (Requests: BirthForm to use this one).
 */
export function resolvedOf(chart: Pick<ChartResult, 'time'>): SavedChartFile['resolved'] {
  const t = chart.time
  return {
    zone: t.zone,
    offsetMinutes: t.offsetMinutes ?? 0,
    offsetSource: t.offsetSource ?? 'iana',
    tzdataVersion: t.tzdataVersion,
    jdUt: t.jdUt,
    jdTt: t.jdTt,
    deltaTSeconds: t.deltaTSeconds ?? 0,
    jdConversion: t.jdConversion,
  }
}

/** The saved resolution as a pin (astro-core §4.7 ZR-4). */
export function pinOf(r: SavedChartFile['resolved']): PinnedResolution {
  return { offsetMinutes: r.offsetMinutes, offsetSource: r.offsetSource, tzdataVersion: r.tzdataVersion }
}

/**
 * The settings that decide a zone-mode resolution are the same: `jdConversion` (astro-core §4.1), `lmtPolicy` (§4.4) and
 * `ambiguityResolution` (§4.3: a repeated or skipped clock time read without asking). Plan-fixes E17 items 2 and 3 name
 * the first two; the third decides the offset of a repeated or skipped time just as deliberately.
 */
export function sameTimeSettings(a: CalcSettings, b: CalcSettings): boolean {
  const x = a.core.time
  const y = b.core.time
  return x.lmtPolicy === y.lmtPolicy && x.jdConversion === y.jdConversion && x.ambiguityResolution === y.ambiguityResolution
}

/**
 * A time the engine resolves from the input's zone (`pinnedResolution` is read for these only): a zone-mode clock time,
 * not an unknown birth time (whose working moment is placed by its own rule, unknown-time UT-4).
 */
export function pinnable(input: ChartInput): boolean {
  return input.timeMode === 'zone' && input.timeKnown !== false
}

/** The tolerance the engine matches offsets with (astro-core §4.3: an `offsetChoice` names a candidate to 1e-9 min). */
const OFFSET_TOL_MIN = 1e-9

export function sameOffset(a: number | null | undefined, b: number): boolean {
  return a !== null && a !== undefined && Math.abs(a - b) <= OFFSET_TOL_MIN
}

/** Below this an instant is the saved one (floating-point noise between app versions is microseconds). */
const SAME_INSTANT_S = 1e-3

/** Seconds from the saved birth moment to the one shown (positive: the chart's moment is later). */
export function instantShiftS(chart: Pick<ChartResult, 'time'>, resolved: Pick<SavedChartFile['resolved'], 'jdUt'>): number {
  return (chart.time.jdUt - resolved.jdUt) * 86400
}

/** Two Julian days are the same instant (to the millisecond). */
export function sameInstant(a: number, b: number): boolean {
  return Math.abs(a - b) * 86400 <= SAME_INSTANT_S
}

/** The chart shows the resolution saved with it: the same offset, the same birth moment. */
export function sameResolution(chart: Pick<ChartResult, 'time'>, resolved: SavedChartFile['resolved']): boolean {
  return sameOffset(chart.time.offsetMinutes, resolved.offsetMinutes) && sameInstant(chart.time.jdUt, resolved.jdUt)
}

/**
 * The input of an edit keeps the pinned resolution of the chart it edits when the birth data is unchanged (a rename, a
 * note; plan-fixes E17 item 7), so saving it keeps `file.resolved`. Any change to the date, time, place, time mode or
 * a resolution choice drops it: the new birth data is resolved afresh.
 */
export function keepPinnedResolution(initial: ChartInput, next: ChartInput): ChartInput {
  const pin = initial.pinnedResolution
  const same =
    pin !== undefined &&
    sameValue(initial.dateTime, next.dateTime) &&
    initial.place.lat === next.place.lat &&
    initial.place.lon === next.place.lon &&
    initial.place.tz === next.place.tz &&
    initial.timeMode === next.timeMode &&
    initial.fixedOffsetMinutes === next.fixedOffsetMinutes &&
    sameValue(initial.offsetChoice ?? null, next.offsetChoice ?? null) &&
    sameValue(initial.ishtakala ?? null, next.ishtakala ?? null) &&
    (initial.timeKnown ?? true) === (next.timeKnown ?? true)
  return same && pin ? { ...next, pinnedResolution: pin } : unpinnedInput(next)
}

// ---------------------------------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------------------------------

/** Glyphs no bundled face has (e2e lib/fonts.mjs NOT_IN_CMAP) in Settings copy, as words. */
const GLYPH_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\s*→\s*/g, ' to '],
  [/\s*←\s*/g, ' from '],
  [/\s*≥\s*/g, ' at least '],
  [/\s*≤\s*/g, ' at most '],
]

export function inWords(s: string): string {
  return GLYPH_WORDS.reduce((t, [re, w]) => t.replace(re, w), s)
}

/** A setting's name as Settings shows it (never its key path). */
export function settingLabel(key: string): string {
  return inWords(labelOf(metaOf({ scope: 'calc', key }), key))
}

/**
 * A setting's value in words, or null when nothing describes it plainly: an option's name or an ayanāṃśa's name in
 * typographic quotes, a number, on / off; a short list of options by their names. An option named by an identifier
 * (`swe_julday`) is left out rather than shown.
 */
export function settingValue(key: string, v: unknown): string | null {
  const m = metaOf({ scope: 'calc', key })
  if (Array.isArray(v)) {
    if (v.length === 0) return 'none'
    if (v.length > 4) return null
    const names = v.map((x) => settingValue(key, x))
    return names.every((n): n is string => n !== null) ? names.join(', ') : null
  }
  if (v === null || (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean')) return null
  const t = valueText(m, key, v as SettingLeafValue)
  return t === null || /_/.test(t) ? null : inWords(t)
}

/** One setting that differs between a saved snapshot and the settings in use. */
export interface SettingChange {
  key: string
  label: string
  /** The saved and current values in words, or null when nothing describes them. */
  saved: string | null
  now: string | null
}

/**
 * The settings whose saved values this version cannot read (D37 `invalid`, the library's `settingsIssues`, plan E1),
 * as leaf keys in the schema's order: the snapshot holds the default in their place. A group that is not an object (or
 * a snapshot that is not one, `(root)`) stands for every setting in it. `unknown` and `missing` keys are an upgrade,
 * not damage (a declared removal or move never reaches the list at all).
 */
export function unreadableKeys(issues: readonly Pick<SettingsSnapshotIssue, 'kind' | 'path'>[]): string[] {
  const bad = issues.filter((i) => i.kind === 'invalid').map((i) => i.path)
  if (bad.length === 0) return []
  return schemaLeafPaths(CALC_SETTINGS_SCHEMA).filter((p) => bad.some((q) => q === '(root)' || q === p || p.startsWith(`${q}.`)))
}

/**
 * The snapshot as far as it is known: its unreadable values (`unreadableKeys`) taken from the settings in use, so the
 * default the library put in their place is never compared, listed as the chart's saved value or applied.
 */
function knownSnapshot(saved: CalcSettings, current: CalcSettings, unreadable: readonly string[]): CalcSettings {
  return unreadable.length === 0 ? saved : withValues(saved, current, unreadable)
}

/**
 * The settings that differ between a saved snapshot and the settings in use, in the schema's order (the Settings
 * view's order). A setting is listed when it acts differently (C1 `effectiveCalcSettings`) and its stored values differ
 * too: one whose stored value is the same on both sides acts differently only through another setting, which is listed
 * itself (the calendar ayanāṃśa “Same as the chart” follows the chart’s ayanāṃśa; the user-defined ayanāṃśa’s values
 * act only while it is chosen), so the notice never says “saved X, now X”. A key a later version removed (D37) is in
 * neither upgraded object and is never listed, and neither is a value this version cannot read (`unreadable`, from
 * `unreadableKeys`): SAVED_SETTINGS_UNREADABLE names those, and the default in its place is not what was saved.
 */
export function settingChanges(saved: CalcSettings, current: CalcSettings, unreadable: readonly string[] = []): SettingChange[] {
  const known = knownSnapshot(saved, current, unreadable)
  const a = effectiveCalcSettings(known)
  const b = effectiveCalcSettings(current)
  return schemaLeafPaths(CALC_SETTINGS_SCHEMA)
    .filter((p) => !sameValue(getAt(a, p), getAt(b, p)) && !sameValue(getAt(known, p), getAt(current, p)))
    .map((key) => ({ key, label: settingLabel(key), saved: settingValue(key, getAt(known, key)), now: settingValue(key, getAt(current, key)) }))
}

/** The settings act as the snapshot does (C1 `effectiveCalcSettings`; no result can differ through them). */
export function actsAs(saved: CalcSettings, current: CalcSettings): boolean {
  return sameValue(effectiveCalcSettings(saved), effectiveCalcSettings(current))
}

/** `Ayanāṃśa (saved “Lahiri”, now “Raman”)`, or the name alone when a value has no words. */
export function settingChangeText(c: SettingChange): string {
  return c.saved !== null && c.now !== null ? `${c.label} (saved ${c.saved}, now ${c.now})` : c.label
}

/** Items of a list in a sentence: `A; B; and 3 more` (items may hold commas of their own). */
export function listText(items: readonly string[], more: number): string {
  return more > 0 ? `${items.join('; ')}; and ${more} more` : items.join('; ')
}

/** How many differences the banner names before `and n more` (the chip lists them all). */
export const BANNER_CHANGES = 3

/** Two offsets side by side, both to the second when either has seconds (plan-fixes E17 item 5: ±HH:MM:SS). */
export function offsetPair(a: number, b: number): [string, string] {
  const secs = (m: number): boolean => Math.round(Math.abs(m) * 60) % 60 !== 0
  return secs(a) || secs(b) ? [offsetSec(a), offsetSec(b)] : [formatOffset(a), formatOffset(b)]
}

/** An offset to the second: `UTC+05:30:00`. */
function offsetSec(m: number): string {
  const base = formatOffset(m)
  return /:\d\d:\d\d$/.test(base) ? base : `${base}:00`
}

/** Where an offset came from, in words (astro-core §4.1 step 5 `OffsetSource`). */
export function offsetSourceText(s: OffsetSource | null): string {
  switch (s) {
    case 'iana':
      return 'the time zone’s rules'
    case 'iana-choice':
      return 'the reading chosen for a repeated or skipped clock time'
    case 'iana-zoneLmt':
      return 'the time zone’s local mean time'
    case 'birthplaceLmt':
      return 'the birthplace’s local mean time'
    case 'territoryLegal':
      return 'the legal time of the birthplace’s territory'
    case 'lmt':
      return 'local mean time'
    case 'fixedOffset':
      return 'a fixed offset'
    case null:
      return 'no single offset'
  }
}

/**
 * A span of time in words, `1 h 2 min 10 s`, `19 min 32 s`, to the second as the offsets beside it are (formatOffset
 * rounds to the second, so the span between two shown offsets reads as their difference); below a minute to the
 * millisecond, `0.466 s`.
 */
export function spanText(seconds: number): string {
  const s = Math.abs(seconds)
  const ms = Math.round(s * 1000) / 1000
  if (ms < 60) return `${ms} s`
  const t = Math.round(s)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const r = t % 60
  return [h ? `${h} h` : '', m ? `${m} min` : '', r ? `${r} s` : ''].filter(Boolean).join(' ')
}

/** `19 min 32 s later` / `0.466 s earlier` (positive seconds: later). */
function shiftText(seconds: number): string {
  return `${spanText(seconds)} ${seconds > 0 ? 'later' : 'earlier'}`
}

/** A clock time the current settings cannot resolve, in words. */
function unresolvedText(status: UnresolvedStatus | null): string {
  return status === 'ambiguous' ? 'occurred twice (the clocks went back)' : status === 'nonexistent' ? 'did not occur (the clocks skipped it)' : 'has no single offset'
}

/** The version of the zone data the running app reads (astro-core §4.7 ZR-1; under a pin, not `time.tzdataVersion`). */
export function runtimeTzdataVersion(chart: Pick<ChartResult, 'time' | 'meta'>): string {
  return chart.time.zoneRules?.version ?? chart.meta.tzdataVersion
}

/** The runtime's zone data in words, as the status bar says it (astro-core §4.7 ZR-1: `tzdata 2026e (ICU)`). */
export function runtimeTzdata(chart: Pick<ChartResult, 'time' | 'meta'>): string {
  return `tzdata ${runtimeTzdataVersion(chart)} (ICU)`
}

/**
 * A pin for the zone alone was saved with the zone data the app reads now: the offset differs because this version
 * reads the clock time by other rules (astro-core E4b: territories, second LMT lines), not because the data changed.
 */
export function sameZoneData(ctx: Pick<SavedChartContext, 'resolved'>, chart: Pick<ChartResult, 'time' | 'meta'>): boolean {
  return ctx.resolved.tzdataVersion === runtimeTzdataVersion(chart)
}

/** `21 March 2000, 06:04:57`: a clock reading in words (whole seconds). */
export function wallText(w: LocalDateTime): string {
  return `${w.day} ${MONTH_NAMES[w.month - 1] ?? String(w.month)} ${w.year}, ${clockText(w)}`
}

/** The setting `time.jdConversion` by its Settings name, in words (“UTC to JD conversion”). */
function jdConversionText(): string {
  return settingLabel('core.time.jdConversion')
}

/**
 * Why a birth moment differs from the saved one at the same offset: an unknown time's working moment, an iṣṭakāla's
 * ghaṭī or sunrise (its instant is counted from a sunrise, astro-core §4.1.1, so the UTC conversion does not move it),
 * the UTC to JD conversion setting, or this version's conversion itself (ΔT).
 */
function shiftCause(chart: Pick<ChartResult, 'input' | 'time'>, ctx: Pick<SavedChartContext, 'settings' | 'resolved'>): string {
  if (chart.input.timeKnown === false) return 'the moment used for an unknown birth time differs'
  const ik = chart.time.ishtakala
  if (ik) return ik.ghatiUnit !== ctx.settings.core.time.ishtakalaGhatiUnit ? 'the length of a ghaṭī differs' : 'the sunrise the iṣṭakāla is counted from differs'
  if (ctx.resolved.jdConversion !== chart.time.jdConversion) return `the ${jdConversionText()} differs`
  return 'the conversion from UTC to Universal Time differs in this version'
}

/**
 * `0.466 s later than the birth moment saved with it: the UTC to JD conversion differs` when the moment shown at the
 * saved offset is not the saved one; null when it is (to the millisecond).
 */
function movedText(chart: Pick<ChartResult, 'input' | 'time'>, ctx: Pick<SavedChartContext, 'settings' | 'resolved'>): string | null {
  return sameInstant(chart.time.jdUt, ctx.resolved.jdUt) ? null : `${shiftText(instantShiftS(chart, ctx.resolved))} than the birth moment saved with it: ${shiftCause(chart, ctx)}`
}

// ---------------------------------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------------------------------

/** SAVED_SETTINGS_DIFFER, or null when the snapshot acts like the settings in use. */
export function settingsDifferWarning(changes: readonly SettingChange[]): ChartWarning | null {
  if (changes.length === 0) return null
  const named = changes.slice(0, BANNER_CHANGES).map(settingChangeText)
  return {
    code: 'SAVED_SETTINGS_DIFFER',
    severity: 'warning',
    message: `This chart was saved with other calculation settings and is shown with the current ones: ${listText(named, changes.length - named.length)}.`,
    source: 'SavedChartFile.settings (compared as they act: effectiveCalcSettings)',
    data: { differingKeys: changes.length },
  }
}

/** What the chip offers for the birth moment (TimeNote.action). */
export type TimeAction = 'reresolve' | 'useSaved' | 'useCurrent' | 'edit'

/** The time note of a saved chart: what the chart shows against what was saved (null: the saved resolution, as is). */
export interface TimeNote {
  severity: 'warning' | 'info'
  text: string
  /**
   * What the chip offers: re-resolve with today's zone data or this version's rules, the saved offset, the current
   * settings' one, or the birth data form (a clock time with no reading matching the saved one, whose resolution prompt
   * chooses one; an iṣṭakāla the current settings cannot place).
   */
  action: TimeAction | null
  /** The action in words, as the chip's menu says it (null with no action). */
  label: string | null
}

const EDIT_LABEL = 'Edit the birth data…'

/**
 * Why “Re-resolve” cannot write this file without losing what it holds (null: it can): a file a newer version wrote
 * (its unknown data would be dropped), or a snapshot with values this version cannot read (defaults would be written in
 * their place). A save writes the whole file from what this version read (main/storage.ts `save`).
 */
export function reresolveBlock(ctx: Pick<SavedChartContext, 'appVersion' | 'issues'>, chart: Pick<ChartResult, 'meta'>): 'newerApp' | 'unreadable' | null {
  if (ctx.appVersion && chart.meta.appVersion && compareVersions(ctx.appVersion, chart.meta.appVersion) > 0) return 'newerApp'
  if (ctx.issues.some((i) => i.kind === 'invalid')) return 'unreadable'
  return null
}

/** The chip's words for a re-resolution: with today's zone data, or with this version's rules over the same data. */
export function reresolveLabel(ctx: Pick<SavedChartContext, 'resolved'>, chart: Pick<ChartResult, 'time' | 'meta'>): string {
  return sameZoneData(ctx, chart) ? 'Re-resolve with this version’s rules…' : 'Re-resolve with the current time zone data…'
}

export function timeNote(ctx: SavedChartContext, chart: Pick<ChartResult, 'input' | 'time' | 'meta'>): TimeNote | null {
  const r = ctx.resolved
  const t = chart.time
  const use = ctx.use
  const zone = pinnable(chart.input)
  const note = (severity: TimeNote['severity'], text: string, action: TimeAction | null = null, label: string | null = null): TimeNote => ({
    severity,
    text,
    action,
    label: action ? label : null,
  })
  switch (use.kind) {
    case 'pinned': {
      const u = t.unpinned
      const known = u && u.offsetMinutes !== null && u.jdUt !== null ? { offset: u.offsetMinutes, source: u.offsetSource, jdUt: u.jdUt } : null
      const [saved, now] = offsetPair(r.offsetMinutes, known?.offset ?? r.offsetMinutes)
      if (use.why === 'tzdata') {
        // The engine says whether today's rules give the pinned offset (astro-core §4.7 ZR-4 `unpinned.drift`, D24).
        if (u && !u.drift) return null
        const later = known ? `, which would make the birth moment ${shiftText((known.jdUt - t.jdUt) * 86400)}` : ''
        const text = sameZoneData(ctx, chart)
          ? `Shown with the offset saved with this chart, ${saved} (${offsetSourceText(r.offsetSource)}). With the same time zone data, ${runtimeTzdata(chart)}, this version of Jyotish ${
              known ? `reads this clock time as ${now} (${offsetSourceText(known.source)})${later}` : 'gives this clock time no single offset'
            }.`
          : `Shown with the offset saved with this chart, ${saved}, from tzdata ${r.tzdataVersion}. The time zone data in use now, ${runtimeTzdata(chart)}, ${
              known ? `gives ${now}${later}` : 'does not give this clock time a single offset'
            }.`
        if (!known) return note('warning', text)
        const block = reresolveBlock(ctx, chart)
        if (block === 'newerApp') return note('warning', `${text} Re-resolving is not offered: saving the chart here would drop what Jyotish ${ctx.appVersion} stored in it.`)
        if (block === 'unreadable') return note('warning', `${text} Re-resolving is not offered: saving the chart here would write defaults for the settings this version cannot read.`)
        return note('warning', text, 'reresolve', reresolveLabel(ctx, chart))
      }
      const today = known ? `give ${now} (${offsetSourceText(known.source)})` : 'give this clock time no single offset'
      const moved = movedText(chart, ctx)
      const lead = moved
        ? `Shown with the offset saved with this chart, ${saved} (${offsetSourceText(r.offsetSource)}), ${moved}.`
        : `Shown at the birth moment saved with this chart, ${saved} (${offsetSourceText(r.offsetSource)}).`
      return note('info', `${lead} The current settings ${today}.`, 'useCurrent', 'Use the birth moment of the current settings')
    }
    case 'unresolved': {
      const [saved] = offsetPair(r.offsetMinutes, r.offsetMinutes)
      const moved = movedText(chart, ctx)
      if (use.reading === 'choice') {
        return note('warning', `With the current settings this clock time ${unresolvedText(use.status)}; the reading saved with this chart, ${saved}, is used${moved ? ` (${moved})` : ''}.`)
      }
      const shown = moved ? `with that offset, ${saved} (${moved})` : `at the saved birth moment, ${saved}`
      return note(
        'warning',
        `With the current settings this clock time ${unresolvedText(use.status)}, and no reading matches the offset saved with this chart, so it is shown ${shown}. Edit the birth data to choose a reading.`,
        'edit',
        EDIT_LABEL,
      )
    }
    case 'ishtakala': {
      const [offset] = offsetPair(r.offsetMinutes, r.offsetMinutes)
      const shift = instantShiftS(chart, r)
      const off = sameInstant(t.jdUt, r.jdUt) ? '' : Math.abs(shift) < 1 ? ` (to the second: ${shiftText(shift)})` : ` (${shiftText(shift)})`
      return note(
        'warning',
        `With the current settings this iṣṭakāla cannot be placed in its Vedic day (from one sunrise to the next), so the chart is shown at the clock time of the birth moment saved with it, ${wallText(use.wall)} at ${offset}${off}.`,
        'edit',
        EDIT_LABEL,
      )
    }
    case 'current': {
      if (sameResolution(chart, r)) return null
      const shift = instantShiftS(chart, r)
      const now = t.offsetMinutes
      if (now !== null && !sameOffset(now, r.offsetMinutes)) {
        const [saved, cur] = offsetPair(r.offsetMinutes, now)
        // With another UTC to JD conversion the saved offset no longer gives the saved moment to the second.
        const label = r.jdConversion !== t.jdConversion ? 'Use the offset saved with this chart' : 'Use the birth moment saved with this chart'
        return note(
          'warning',
          `Resolved with the current settings, the birth time is ${cur} (${offsetSourceText(t.offsetSource)}); this chart was saved with ${saved} (${offsetSourceText(r.offsetSource)}), so the birth moment is now ${shiftText(shift)}.`,
          zone ? 'useSaved' : null,
          label,
        )
      }
      return note(
        'warning',
        `Resolved with the current settings, the birth moment is ${shiftText(shift)} than the one saved with this chart, at the same offset (${formatOffset(r.offsetMinutes)}): ${shiftCause(chart, ctx)}.`,
      )
    }
  }
}

/** SAVED_BY_NEWER_APP: the file was written by a newer version of the app than this one. */
export function newerAppWarning(fileVersion: string, appVersion: string): ChartWarning | null {
  if (!fileVersion || !appVersion || compareVersions(fileVersion, appVersion) <= 0) return null
  return {
    code: 'SAVED_BY_NEWER_APP',
    severity: 'warning',
    message: `This chart was saved by Jyotish ${fileVersion}, a newer version than this one (${appVersion}): settings or data that version stored and this one does not know are not used.`,
    source: 'SavedChartFile.app.version',
    data: { savedBy: fileVersion, appVersion },
  }
}

/** Numeric dotted versions compared part by part (`0.10.0` > `0.9.2`); a pre-release suffix is ignored. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string): number[] => v.split(/[-+]/)[0]!.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : 0))
  const pa = parts(a)
  const pb = parts(b)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return Math.sign(d)
  }
  return 0
}

/**
 * SAVED_SETTINGS_UNREADABLE (D37): only for `invalid` values of the snapshot (`unreadableKeys`), each setting named
 * once by its Settings name. The chart is computed with the settings in use, as every chart is; what was saved for these
 * is unknown, so it is neither compared (SAVED_SETTINGS_DIFFER leaves them out) nor applied.
 */
export function unreadableSettingsWarning(issues: readonly Pick<SettingsSnapshotIssue, 'kind' | 'path'>[]): ChartWarning | null {
  const bad = unreadableKeys(issues)
  if (bad.length === 0) return null
  const named = bad.slice(0, BANNER_CHANGES).map(settingLabel)
  const one = bad.length === 1
  return {
    code: 'SAVED_SETTINGS_UNREADABLE',
    severity: 'warning',
    message: `This chart’s saved settings hold ${plural(bad.length, 'value')} this version cannot read: ${listText(named, bad.length - named.length)}. The chart is shown with the current ${
      one ? 'value, which may differ from the saved one' : 'values, which may differ from the saved ones'
    }.`,
    source: 'SavedChartFile.settings (upgrade issues, D37)',
    data: { invalidKeys: bad.length },
  }
}

/**
 * The “Apply this chart’s saved settings” toast’s words for the settings it left as they are because their saved
 * values cannot be read (`unreadableKeys`), naming the first `max`; empty when there are none.
 */
export function notAppliedText(keys: readonly string[], max = 2): string {
  if (keys.length === 0) return ''
  const named = keys.slice(0, max).map(settingLabel)
  const list = listText(named, keys.length - named.length)
  return keys.length === 1
    ? `Left as it is, because this version cannot read the value saved with the chart: ${list}.`
    : `Left as they are, because this version cannot read the values saved with the chart: ${list}.`
}

// ---------------------------------------------------------------------------------------------------
// Fingerprint (plan-fixes E17 item 6)
// ---------------------------------------------------------------------------------------------------

/** The UT day (0h UT) a Julian day falls in, as the JD of its start. */
function dayStart(jd: number): number {
  return Math.floor(jd + 0.5) - 0.5
}

/** Key results of a chart, looked up from the engine's output (D24), to record at save time. */
export function chartFingerprint(chart: ChartResult): ChartFingerprint | null {
  const vim = chart.dashas.vimshottari
  const [md, ad] = currentPath(vim.periods, chart.time.jdUt)
  const d9 = chart.vargas.charts.D9
  if (!md || !ad || !d9) return null
  return {
    lagnaSign: chart.lagna.sign,
    d9LagnaSign: d9.lagnaSign,
    moonNakshatra: chart.bodies.Mo.nakshatra.index,
    moonPada: chart.bodies.Mo.nakshatra.pada,
    vimshottariAtBirth: { md: md.key as PlanetId, ad: ad.key as PlanetId },
    mdBoundaries: vim.periods
      .filter((p) => p.endJdUt > chart.time.jdUt)
      .slice(0, 3)
      .map((p) => dayStart(p.endJdUt)),
    appVersion: chart.meta.appVersion,
    sweVersion: chart.meta.sweVersion,
    tzdbVersion: chart.time.zoneRules?.version ?? chart.meta.tzdataVersion,
  }
}

/** The facts of two fingerprints that differ, in words. */
export function fingerprintChanges(saved: ChartFingerprint, now: ChartFingerprint): string[] {
  const out: string[] = []
  if (saved.lagnaSign !== now.lagnaSign) out.push('the Lagna sign')
  if (saved.d9LagnaSign !== now.d9LagnaSign) out.push('the Navāṃśa Lagna sign')
  if (saved.moonNakshatra !== now.moonNakshatra) out.push('the Moon’s nakṣatra')
  else if (saved.moonPada !== now.moonPada) out.push('the Moon’s pada')
  if (!sameValue(saved.vimshottariAtBirth, now.vimshottariAtBirth)) out.push('the Viṃśottarī periods at birth')
  if (!sameValue(saved.mdBoundaries, now.mdBoundaries)) out.push('the dates of the first Viṃśottarī mahādaśās')
  return out
}

/** SAVED_RESULTS_CHANGED (info): results recorded at save time that the chart shown no longer has. */
export function resultsChangedWarning(saved: ChartFingerprint | null, chart: ChartResult): ChartWarning | null {
  const now = saved ? chartFingerprint(chart) : null
  if (!saved || !now) return null
  const facts = fingerprintChanges(saved, now)
  if (facts.length === 0) return null
  const versions = (
    [
      ['Jyotish', saved.appVersion, now.appVersion],
      ['Swiss Ephemeris', saved.sweVersion, now.sweVersion],
      ['tzdata', saved.tzdbVersion, now.tzdbVersion],
    ] as const
  ).filter(([, a, b]) => a !== b)
  const was = versions.map(([n, a]) => `${n} ${a}`).join(', ')
  const is = versions.map(([n, , b]) => `${n} ${b}`).join(', ')
  const lead = facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts[facts.length - 1]}` : facts[0]
  return {
    code: 'SAVED_RESULTS_CHANGED',
    severity: 'info',
    message: `Results changed since this chart was saved: ${lead}.${versions.length ? ` It was saved with ${was}; this is ${is}.` : ''}`,
    source: 'SavedChartFile.fingerprint',
    data: { changed: facts.length },
  }
}

// ---------------------------------------------------------------------------------------------------
// The chart with its saved-file warnings
// ---------------------------------------------------------------------------------------------------

/**
 * Every warning comparing a saved chart with the chart shown under `settings`, in banner order. The recorded results
 * are compared only while the chart is known to be computed as it was saved (settings that act the same, none of them
 * unreadable, the saved birth moment): otherwise the results differ for a reason the other warnings already give.
 */
export function savedChartWarnings(saved: Pick<SavedChartFile, 'settings' | 'resolved'>, chart: ChartResult, settings: CalcSettings): ChartWarning[] {
  const ctx = asContext(saved, chart)
  const unreadable = unreadableKeys(ctx.issues)
  const changes = settingChanges(ctx.settings, settings, unreadable)
  const note = timeNote(ctx, chart)
  const time: ChartWarning | null = note
    ? { code: 'SAVED_RESOLUTION_DIFFERS', severity: note.severity, message: note.text, source: 'astro-core §4.1 step 5, §4.7 ZR-4', data: { savedJdUt: ctx.resolved.jdUt, jdUt: chart.time.jdUt, use: ctx.use.kind } }
    : null
  const asSaved = unreadable.length === 0 && actsAs(ctx.settings, settings) && sameResolution(chart, ctx.resolved)
  return [
    newerAppWarning(ctx.appVersion, chart.meta.appVersion),
    unreadableSettingsWarning(ctx.issues),
    settingsDifferWarning(changes),
    time,
    asSaved ? resultsChangedWarning(ctx.fingerprint, chart) : null,
  ].filter((w): w is ChartWarning => w !== null)
}

/** The warnings this module writes (a chart compared again sheds the ones of its earlier comparison). */
const SAVED_CODES: ReadonlySet<ChartWarning['code']> = new Set(['SAVED_BY_NEWER_APP', 'SAVED_SETTINGS_UNREADABLE', 'SAVED_SETTINGS_DIFFER', 'SAVED_RESOLUTION_DIFFERS', 'SAVED_RESULTS_CHANGED'])

/**
 * The chart with the saved-file comparison warnings first, in place of any an earlier comparison left on it (a chart
 * compared with another file, or with none); the same object when there is nothing to add or drop.
 */
export function withSavedWarnings(chart: ChartResult, saved: Pick<SavedChartFile, 'settings' | 'resolved'> | null, settings: CalcSettings): ChartResult {
  const own = chart.warnings.filter((w) => !SAVED_CODES.has(w.code))
  const extra = saved === null ? [] : savedChartWarnings(saved, chart, settings)
  return extra.length === 0 && own.length === chart.warnings.length ? chart : { ...chart, warnings: [...extra, ...own] }
}

// ---------------------------------------------------------------------------------------------------
// The chip (components/SavedChartChip.tsx): what it says and offers
// ---------------------------------------------------------------------------------------------------

export interface SavedChip {
  /** `Saved with other settings`, `Time zone data changed`, `Birth time resolution changed` or `Birth moment changed`. */
  label: string
  /** The number of settings that differ, shown after the label; null when none do. */
  count: number | null
  changes: SettingChange[]
  time: TimeNote | null
}

/**
 * The saved-chart chip of a tab (plan-fixes E17 item 5): shown on every section while the chart differs from its file
 * in settings or in time resolution, null otherwise (and for an unsaved chart, or a tab that no longer shows the file
 * its context was read from: `tabContext`). A chart pinned to its saved offset says “Time zone data changed” only when
 * the zone data did; with the same data, this version reads the clock time by other rules (the charts astro-core E4b
 * lists under “Saved charts that re-resolve differently”). A saved value this version cannot read is not a difference
 * it can name (`settingChanges`); the banner says it.
 */
export function savedChip(o: Pick<OpenedChart, 'chart' | 'saved' | 'savedId' | 'calc'>): SavedChip | null {
  const ctx = tabContext(o)
  if (!ctx) return null
  const changes = settingChanges(ctx.settings, o.calc, unreadableKeys(ctx.issues))
  const time = timeNote(ctx, o.chart)
  if (changes.length === 0 && !time) return null
  const use = ctx.use
  const label = changes.length
    ? 'Saved with other settings'
    : use.kind === 'pinned' && use.why === 'tzdata'
      ? sameZoneData(ctx, o.chart)
        ? 'Birth time resolution changed'
        : 'Time zone data changed'
      : 'Birth moment changed'
  return { label, count: changes.length || null, changes, time }
}

/** One entry of the chip's menu. */
export interface ChipAction {
  id: 'apply' | TimeAction
  label: string
}

/** What the chip's menu offers, in this order: the chart's saved settings, then what its time note offers. */
export function chipActions(chip: SavedChip): ChipAction[] {
  const out: ChipAction[] = []
  if (chip.changes.length) out.push({ id: 'apply', label: 'Apply this chart’s saved settings' })
  if (chip.time?.action && chip.time.label) out.push({ id: chip.time.action, label: chip.time.label })
  return out
}

/** The re-resolution dialog's words: its title, what it is about, exactly what accepting writes, and the toast after. */
export interface ReresolveCopy {
  title: string
  lead: string
  writes: string
  /** The toast after accepting, after the chart's name: `Re-resolved <name> …`. */
  done: string
}

export function reresolveCopy(ctx: Pick<SavedChartContext, 'resolved' | 'upgraded'>, chart: Pick<ChartResult, 'time' | 'meta'>): ReresolveCopy {
  const same = sameZoneData(ctx, chart)
  const [saved] = offsetPair(ctx.resolved.offsetMinutes, ctx.resolved.offsetMinutes)
  return {
    title: same ? 'Re-resolve with this version’s rules' : 'Re-resolve with the current time zone data',
    lead: same
      ? `This chart is shown with the offset saved with it, ${saved}. With the same time zone data, ${runtimeTzdata(chart)}, this version of Jyotish reads its birth time with another offset.`
      : `This chart is shown with the offset saved with it, ${saved}, from tzdata ${ctx.resolved.tzdataVersion}. The time zone data in use now, ${runtimeTzdata(chart)}, gives another offset for its birth time.`,
    // main/storage.ts `save` writes the whole file from what this version read: say exactly what changes.
    writes: ctx.upgraded
      ? 'Re-resolving saves the new offset and birth moment in the chart file, with the results they give. The birth data stays as entered, and the settings saved with the chart are written in this version’s form, which acts the same.'
      : 'Re-resolving saves the new offset and birth moment in the chart file, with the results they give; the birth data and the settings saved with the chart stay as they are.',
    done: same ? ' with this version’s rules and saved it.' : ' with the current time zone data and saved it.',
  }
}

// ---------------------------------------------------------------------------------------------------
// “Apply this chart’s saved settings” (plan-fixes E17 item 4)
// ---------------------------------------------------------------------------------------------------

/**
 * Turning KP on applies its preset (KRISHNAMURTI, Placidus) to the ayanāṃśa and the bhāva system unless the same patch
 * sets them (main/settingsStore.ts `saveNow`, astro-core §5.3); a patch or undo that sets KP sets both explicitly.
 */
const KP_KEY = 'core.kp.enabled'
const KP_PRESET_KEYS: readonly string[] = ['core.ayanamsa.mode', 'core.houses.bhavaSystem']

/** The stored values that differ between two settings objects (leaf paths, in the schema's order). */
export function rawChanges(a: CalcSettings, b: CalcSettings): string[] {
  return schemaLeafPaths(CALC_SETTINGS_SCHEMA).filter((p) => !sameValue(getAt(a, p), getAt(b, p)))
}

/** A patch setting `keys` to `target`'s values, with the KP preset's keys whenever it sets KP. */
export function patchOf(target: CalcSettings, keys: Iterable<string>): DeepPartial<CalcSettings> {
  const all = new Set(keys)
  if (all.has(KP_KEY)) for (const k of KP_PRESET_KEYS) all.add(k)
  const out: Record<string, unknown> = {}
  for (const k of all) setPath(out, k, structuredClone(getAt(target, k)))
  return out as DeepPartial<CalcSettings>
}

/** `base` with `keys` set to `target`'s values (a local preview of a patch's values; the store's preset aside). */
function withValues(base: CalcSettings, target: CalcSettings, keys: Iterable<string>): CalcSettings {
  const out = structuredClone(base) as unknown as Record<string, unknown>
  for (const k of keys) setPath(out, k, structuredClone(getAt(target, k)))
  return out as unknown as CalcSettings
}

/**
 * A patch of the global settings that makes them act as the snapshot does, and the patch that undoes it. It sets each
 * listed setting (`settingChanges`) to the value the file stores, and any other stored value that acts only once those
 * are set (a user-defined ayanāṃśa’s values equal to the defaults it reads while unused), and nothing else; with KP, the
 * preset's keys explicitly (`patchOf`). A value this version cannot read (`unreadable`, from `unreadableKeys`) is never
 * set: the snapshot holds a default there, not what was saved, so the setting in use stays (with KP, explicitly).
 * `keys`: the settings it changes (`count` of them).
 */
export function savedSettingsPatch(
  saved: CalcSettings,
  current: CalcSettings,
  unreadable: readonly string[] = [],
): { patch: DeepPartial<CalcSettings>; undo: DeepPartial<CalcSettings>; keys: string[]; count: number } {
  const known = knownSnapshot(saved, current, unreadable)
  const keys = new Set(settingChanges(known, current).map((c) => c.key))
  const goal = effectiveCalcSettings(known)
  const raw = rawChanges(known, current)
  for (;;) {
    const acted = effectiveCalcSettings(withValues(current, known, keys))
    if (sameValue(acted, goal)) break
    const rest = raw.filter((p) => !keys.has(p))
    if (rest.length === 0) break
    const direct = rest.filter((p) => !sameValue(getAt(acted, p), getAt(goal, p)))
    for (const p of direct.length ? direct : rest) keys.add(p)
  }
  const ordered = raw.filter((p) => keys.has(p))
  return { patch: patchOf(known, ordered), undo: patchOf(current, ordered), keys: ordered, count: ordered.length }
}

function setPath(o: Record<string, unknown>, path: string, v: unknown): void {
  const parts = path.split('.')
  let at = o
  for (const p of parts.slice(0, -1)) {
    const next = at[p]
    if (isRecord(next)) at = next
    else {
      const made: Record<string, unknown> = {}
      at[p] = made
      at = made
    }
  }
  at[parts[parts.length - 1]!] = v
}

/** One side of the re-resolution preview: the offset, the Lagna and the Viṃśottarī periods running now. */
export interface ReresolveSide {
  offsetMinutes: number | null
  lagna: { sign: number; degInSign: number } | null
  running: DashaPeriod[]
}

/** A side of the preview from a chart (null: today's zone data gives the clock time no single offset). */
export function reresolveSide(chart: ChartResult | null, now: number): ReresolveSide {
  if (!chart) return { offsetMinutes: null, lagna: null, running: [] }
  return {
    offsetMinutes: chart.time.offsetMinutes,
    lagna: { sign: chart.lagna.sign, degInSign: chart.lagna.degInSign },
    running: currentPath(chart.dashas.vimshottari.periods, now).slice(0, 2),
  }
}

/** The running mahādaśā and antardaśā lords, `Venus › Mars` (the time bar's chain separator). */
export function runningText(periods: readonly DashaPeriod[], mode: LabelMode): string {
  return periods.length ? periods.map((p) => (typeof p.key === 'string' ? pointName(p.key as PlanetId, mode) : String(p.key))).join(' › ') : '—'
}
