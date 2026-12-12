/**
 * Settings defaults epoch (D21, D37): the registry of default changes and removals of every unit, the silent upgrade
 * of an older settings object (removals, migrations, added keys), and the pending-change notice (adopt / keep).
 * Pure data and functions (DOM-safe). Frozen hub in Wave 1; units declare their entries in their own file.
 *
 * `settings.json` carries a top-level `defaultsEpoch` (missing = 0, the files written before this machinery). Rules:
 * - A key added at epoch e is filled, when absent from a settings object older than e, with its `legacy` value (the
 *   behaviour-preserving one) or else the current default. Silent: this is not an upgrade issue.
 * - A key removed at epoch e (`REMOVED`) is dropped silently, or moved to `mapTo` when that key is absent.
 * - A default changed at epoch e (`DEFAULT_CHANGES`) never rewrites a stored value. While the stored epoch is below e
 *   and the stored value still equals `from`, the change is pending: the app asks once (adopt all / keep / review).
 *   Adopting or keeping records CURRENT_DEFAULTS_EPOCH, so the question is not asked again; so does any write while
 *   nothing is pending. A change has no other condition: it is offered to every user whose value equals `from` (an
 *   added key gets `from` in every older object: its `legacy` value; schema.ts).
 * - Saved-chart snapshots are upgraded from epoch 0 (added keys only fill what is absent) and never rewritten.
 * - Which epoch a package declares at: schema.ts (every entry of the release that introduces epoch N uses N).
 */
import type { AppSettings, DefaultChangeStep, PendingDefaultChange, SettingLeafValue } from '../types'
import type { DefaultChange, GroupNode, RemovedKey, SettingsScope, SettingsUnit, UpgradeContext } from './schema'
import { deleteAt, getAt, hasAt, isRecord, mergeSchemaFragments, sameValue, schemaAt, setAt } from './schema'
import { CALC_UNITS, DISPLAY_UNITS } from './units'

/**
 * The defaults epoch of this app version. Every `UPGRADES`, `DEFAULT_CHANGES` and `REMOVED` entry that ships in the
 * release introducing epoch N is declared at N; packages therefore declare at CURRENT_DEFAULTS_EPOCH (1 until the
 * release that first carries epoch 1 has shipped: all Wave-1 packages use 1). The bump to N + 1 comes only with the
 * first change after a release containing N has shipped (INT owns it), because a shipped app has recorded N in its
 * users' settings.json and would never offer a later change declared at N. (A settings.json written by a pre-release
 * build at epoch N lacks keys added to N later in the same release; it reports them once as missing, default used.)
 */
export const CURRENT_DEFAULTS_EPOCH = 1

/** A unit's default change, tagged with its settings scope. */
export interface ScopedDefaultChange extends DefaultChange {
  scope: SettingsScope
}

/** A unit's removed key, tagged with its settings scope. */
export interface ScopedRemovedKey extends RemovedKey {
  scope: SettingsScope
}

const unitsOf = (scope: SettingsScope): readonly SettingsUnit[] => (scope === 'calc' ? CALC_UNITS : DISPLAY_UNITS)
const ALL_UNITS: readonly SettingsUnit[] = [...CALC_UNITS, ...DISPLAY_UNITS]

/** Every unit's DEFAULT_CHANGES, oldest epoch first (stable within an epoch: unit order, then declaration order). */
export const DEFAULT_CHANGES: readonly ScopedDefaultChange[] = ALL_UNITS.flatMap((u) =>
  u.DEFAULT_CHANGES.map((c) => ({ ...c, scope: u.scope })),
).sort((a, b) => a.epoch - b.epoch)

/** Every unit's REMOVED, oldest epoch first. */
export const REMOVED_KEYS: readonly ScopedRemovedKey[] = ALL_UNITS.flatMap((u) => u.REMOVED.map((r) => ({ ...r, scope: u.scope }))).sort(
  (a, b) => a.epoch - b.epoch,
)

/**
 * Reads a stored `defaultsEpoch`. Missing = 0 (files written before the epoch existed). Anything other than a
 * non-negative safe integer is reported in `issue` and read as 0, which can only offer more default changes, never
 * apply one. A value above CURRENT_DEFAULTS_EPOCH (written by a newer app version) is returned as is.
 */
export function readDefaultsEpoch(raw: unknown): { epoch: number; issue: string | null } {
  if (raw === undefined) return { epoch: 0, issue: null }
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) return { epoch: raw, issue: null }
  return { epoch: 0, issue: `defaultsEpoch: ${JSON.stringify(raw)} is not a non-negative integer (0 used)` }
}

/**
 * Brings a raw (parsed, unvalidated) settings object of `scope`, written at defaults epoch `fromEpoch`, up to
 * CURRENT_DEFAULTS_EPOCH in place on a private copy, before the tolerant schema load. Returns the copy and the notes
 * of `migrate` steps (informational; never upgrade issues, D37). A non-object is returned unchanged.
 *
 * Per epoch e = 1..CURRENT, units in registry order:
 * 1. for e > fromEpoch: each unit's `UPGRADES[e].migrate` (it still sees the keys removed at e);
 * 2. `REMOVED` entries of epoch e, always (a declared removal is silent at any stored epoch): `mapTo` receives the
 *    value when it is absent, then the key is deleted, and parents it leaves empty are deleted too unless the schema
 *    still has them (a removed group must not linger as an unknown `{}`);
 * 3. for e > fromEpoch: each unit's `UPGRADES[e].added` keys are filled where absent (only inside a parent group
 *    that exists; a missing group stays missing and is reported by the loader).
 *
 * `base` supplies the value of an added key without `legacy` (normally the defaults). `units` and `currentEpoch`
 * default to the registry and this app version (tests pass their own).
 */
export function applyEpochUpgrades(
  scope: SettingsScope,
  raw: unknown,
  base: unknown,
  fromEpoch: number,
  units: readonly SettingsUnit[] = unitsOf(scope),
  currentEpoch: number = CURRENT_DEFAULTS_EPOCH,
): { raw: unknown; notes: string[] } {
  const notes: string[] = []
  if (!isRecord(raw)) return { raw, notes }
  const out = structuredClone(raw)
  const ctx: UpgradeContext = { note: (m) => notes.push(m) }
  for (let e = 1; e <= currentEpoch; e++) {
    const upgrading = e > fromEpoch
    if (upgrading) for (const u of units) u.UPGRADES[e]?.migrate?.(out, ctx)
    for (const u of units) for (const r of u.REMOVED) if (r.epoch === e) applyRemoved(out, r, () => schemaOfUnits(units, scope))
    if (!upgrading) continue
    for (const u of units) {
      for (const a of u.UPGRADES[e]?.added ?? []) {
        if (hasAt(out, a.key)) continue
        const v = Object.hasOwn(a, 'legacy') ? a.legacy : getAt(base, a.key)
        if (v !== undefined) setAt(out, a.key, structuredClone(v))
      }
    }
  }
  return { raw: out, notes }
}

const schemaCache = new WeakMap<readonly SettingsUnit[], GroupNode>()

/** The composed schema of `units` (cached per registry array). */
function schemaOfUnits(units: readonly SettingsUnit[], scope: SettingsScope): GroupNode {
  let s = schemaCache.get(units)
  if (s === undefined) {
    s = mergeSchemaFragments(
      units.map((u) => u.SCHEMA),
      scope,
    )
    schemaCache.set(units, s)
  }
  return s
}

function applyRemoved(raw: Record<string, unknown>, r: RemovedKey, schema: () => GroupNode): void {
  if (!hasAt(raw, r.key)) return
  const v = getAt(raw, r.key)
  if (r.mapTo !== undefined && !hasAt(raw, r.mapTo)) setAt(raw, r.mapTo, structuredClone(v))
  deleteAt(raw, r.key)
  // Delete parents the removal left empty that the schema no longer has (else an unknown `{}` would be reported).
  const keys = r.key.split('.')
  for (let n = keys.length - 1; n > 0; n--) {
    const p = keys.slice(0, n).join('.')
    const g = getAt(raw, p)
    if (!isRecord(g) || Object.keys(g).length > 0 || schemaAt(schema(), p) !== undefined) break
    deleteAt(raw, p)
  }
}

/** The settings object of `scope` inside AppSettings. */
const scopeOf = (s: AppSettings, scope: SettingsScope): unknown => (scope === 'calc' ? s.calc : s.display)

/**
 * Default changes pending for `settings` stored at `storedEpoch` (D21): for each key, the changes of later epochs are
 * chained from the current value (`from` must equal the value reached so far); a key whose chain reaches a value
 * other than its current one is pending. Order: registry order of the key's first step. Stored values are never
 * changed here. `changes` defaults to the registry (tests pass their own).
 */
export function pendingDefaultChanges(
  settings: AppSettings,
  storedEpoch: number,
  changes: readonly ScopedDefaultChange[] = DEFAULT_CHANGES,
): PendingDefaultChange[] {
  const byId = new Map<string, ScopedDefaultChange[]>()
  for (const c of changes) {
    if (c.epoch <= storedEpoch) continue
    const id = `${c.scope}.${c.key}`
    const list = byId.get(id)
    if (list === undefined) byId.set(id, [c])
    else list.push(c)
  }
  const out: PendingDefaultChange[] = []
  for (const [id, chain] of byId) {
    const first = chain[0] as ScopedDefaultChange
    const root = scopeOf(settings, first.scope)
    if (!hasAt(root, first.key)) continue
    const current = getAt(root, first.key)
    let value: unknown = current
    const steps: DefaultChangeStep[] = []
    for (const c of chain) {
      if (!sameValue(value, c.from)) continue
      steps.push({ epoch: c.epoch, from: c.from, to: c.to, rationale: c.rationale, source: c.source })
      value = c.to
    }
    if (steps.length === 0 || sameValue(value, current)) continue
    out.push({
      id,
      scope: first.scope,
      key: first.key,
      from: structuredClone(current) as SettingLeafValue,
      to: structuredClone(value) as SettingLeafValue,
      steps,
    })
  }
  return out
}

/**
 * Adopts the pending changes named by `ids` (ids not pending now are returned in `ignored` and change nothing, so a
 * stale notice can never overwrite a value the user has since chosen). The caller records CURRENT_DEFAULTS_EPOCH
 * afterwards whatever was adopted: "keep current" is `ids = []`. `changes` defaults to the registry.
 */
export function adoptDefaultChanges(
  settings: AppSettings,
  storedEpoch: number,
  ids: readonly string[],
  changes: readonly ScopedDefaultChange[] = DEFAULT_CHANGES,
): { settings: AppSettings; adopted: string[]; ignored: string[] } {
  const pending = new Map(pendingDefaultChanges(settings, storedEpoch, changes).map((p) => [p.id, p]))
  const next = structuredClone(settings)
  const adopted: string[] = []
  const ignored: string[] = []
  for (const id of new Set(ids)) {
    const p = pending.get(id)
    if (p === undefined) {
      ignored.push(id)
      continue
    }
    setAt(scopeOf(next, p.scope), p.key, structuredClone(p.to))
    adopted.push(id)
  }
  return { settings: next, adopted, ignored }
}
