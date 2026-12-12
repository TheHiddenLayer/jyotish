/**
 * Settings composer: validation, merge and tolerant (versioned) load of the calculation and display settings.
 *
 * Defaults and schema are not defined here: every settings unit (src/shared/settings/<unit>.ts) owns its keys'
 * DEFAULTS, SCHEMA, UPGRADES, DEFAULT_CHANGES and REMOVED, and src/shared/settings/index.ts composes them (the
 * renderer cannot import engine code but needs the defaults). Every key of every spec's settings table is there with
 * its DEFAULT (the first value listed in the spec, or the value the spec marks DEFAULT); DISPUTED items use the
 * stated default and the alternative stays selectable. This module keeps the engine's settings API.
 */
import type { CalcSettings, DeepPartial, DisplaySettings } from '@shared/types'
import {
  applyEpochUpgrades,
  CALC_SETTINGS_SCHEMA,
  DEFAULT_CALC_SETTINGS,
  DEFAULT_DISPLAY_SETTINGS,
  DISPLAY_SETTINGS_SCHEMA,
  isRecord,
  type Leaf,
  type SchemaNode,
  type SettingsScope,
  type SettingsUnit,
} from '@shared/settings'

export {
  applyKpPreset,
  CALC_SETTINGS_SCHEMA,
  CURRENT_DEFAULTS_EPOCH,
  dashaYearDays,
  DEFAULT_CALC_SETTINGS,
  DEFAULT_DISPLAY_SETTINGS,
  DISPLAY_SETTINGS_SCHEMA,
  effectiveChalitSystem,
} from '@shared/settings'

// ---------------------------------------------------------------------------------------------------
// Validation and merge
// ---------------------------------------------------------------------------------------------------

export class SettingsError extends Error {
  readonly code = 'INVALID_SETTINGS' as const
  readonly issues: string[]
  constructor(issues: string[]) {
    super(`Invalid settings: ${issues.join('; ')}`)
    this.name = 'SettingsError'
    this.issues = issues
  }
}

const characters = (n: number): string => (n === 1 ? '1 character' : `${n} characters`)

function checkLeaf(leaf: Leaf, v: unknown, path: string, issues: string[]): void {
  switch (leaf.kind) {
    case 'enum':
      if (!leaf.values.includes(v as string | number)) {
        issues.push(`${path}: ${JSON.stringify(v)} is not one of ${leaf.values.map((x) => JSON.stringify(x)).join(', ')}`)
      }
      return
    case 'number':
      if (v === null && leaf.nullable === true) return
      if (typeof v !== 'number' || !Number.isFinite(v)) issues.push(`${path}: expected a finite number${leaf.nullable === true ? ' or null' : ''}`)
      else if (v < leaf.min || v > leaf.max) issues.push(`${path}: ${v} outside [${leaf.min}, ${leaf.max}]`)
      else if (leaf.integer && !Number.isInteger(v)) issues.push(`${path}: expected an integer`)
      return
    case 'boolean':
      if (typeof v !== 'boolean') issues.push(`${path}: expected a boolean`)
      return
    case 'literal':
      if (v !== leaf.value) issues.push(`${path}: expected ${JSON.stringify(leaf.value)}`)
      return
    case 'enumArray':
      if (!Array.isArray(v)) issues.push(`${path}: expected an array`)
      else {
        if (v.length < leaf.minLength) issues.push(`${path}: too few entries`)
        v.forEach((x, i) => {
          if (!leaf.values.includes(x as string | number)) issues.push(`${path}[${i}]: ${JSON.stringify(x)} is not allowed`)
        })
        if (new Set(v).size !== v.length) issues.push(`${path}: duplicate entries`)
      }
      return
    case 'string':
      if (typeof v !== 'string') issues.push(`${path}: expected a string`)
      else if (v.length === 0 && leaf.minLength > 0) issues.push(`${path}: must not be empty`)
      else if (v.length < leaf.minLength) issues.push(`${path}: shorter than ${characters(leaf.minLength)}`)
      else if (v.length > leaf.maxLength) issues.push(`${path}: longer than ${characters(leaf.maxLength)}`)
      else if (leaf.pattern !== undefined && !leaf.pattern.test(v)) issues.push(`${path}: ${JSON.stringify(v)} is not in the expected format`)
      return
    case 'nullableRecord':
      if (v === null) return
      if (!isRecord(v)) {
        issues.push(`${path}: expected an object or null`)
        return
      }
      for (const [k, f] of Object.entries(leaf.fields)) {
        if (!Object.hasOwn(v, k)) issues.push(`${path}.${k}: missing`)
        else checkLeaf(f, v[k], `${path}.${k}`, issues)
      }
      for (const k of Object.keys(v)) if (!Object.hasOwn(leaf.fields, k)) issues.push(`${path}.${k}: unknown key`)
      return
  }
}

/** A validated leaf value, copied (arrays and records are never shared with the caller's object). */
function copyLeaf(v: unknown): unknown {
  return typeof v === 'object' && v !== null ? structuredClone(v) : v
}

/** Validate a COMPLETE value against a schema; returns the list of issues (empty = valid). Unknown keys are issues. */
function validateNode(node: SchemaNode, v: unknown, path: string, issues: string[]): void {
  if (node.kind !== 'group') {
    checkLeaf(node, v, path, issues)
    return
  }
  if (!isRecord(v)) {
    issues.push(`${path || '(root)'}: expected an object`)
    return
  }
  for (const [k, child] of Object.entries(node.children)) {
    const p = path ? `${path}.${k}` : k
    if (!(k in v)) issues.push(`${p}: missing`)
    else validateNode(child, v[k], p, issues)
  }
  for (const k of Object.keys(v)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key`)
  }
}

/** Merge a partial patch onto a base, validating every supplied leaf. Unknown keys are rejected. */
function mergeNode(node: SchemaNode, base: unknown, patch: unknown, path: string, issues: string[]): unknown {
  if (patch === undefined) return structuredClone(base)
  if (node.kind !== 'group') {
    checkLeaf(node, patch, path, issues)
    return copyLeaf(patch)
  }
  if (!isRecord(patch)) {
    issues.push(`${path || '(root)'}: expected an object`)
    return structuredClone(base)
  }
  const baseRec = isRecord(base) ? base : {}
  const out: Record<string, unknown> = {}
  for (const [k, child] of Object.entries(node.children)) {
    out[k] = mergeNode(child, baseRec[k], patch[k], path ? `${path}.${k}` : k, issues)
  }
  for (const k of Object.keys(patch)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key`)
  }
  return out
}

/**
 * Tolerant counterpart of mergeNode for PERSISTED data written by another app version: a missing key keeps the base
 * (default) value, an unknown key is dropped and an invalid leaf keeps the base value. Every such case is reported in
 * `issues`; nothing is dropped or defaulted without a line there. (Keys added, removed or moved by a declared epoch
 * step were already handled, silently, by applyEpochUpgrades.)
 */
function upgradeNode(node: SchemaNode, base: unknown, raw: unknown, path: string, issues: string[]): unknown {
  if (node.kind !== 'group') {
    const leafIssues: string[] = []
    checkLeaf(node, raw, path, leafIssues)
    if (leafIssues.length > 0) {
      issues.push(...leafIssues.map((i) => `${i} (default kept)`))
      return structuredClone(base)
    }
    return copyLeaf(raw)
  }
  const baseRec = isRecord(base) ? base : {}
  if (!isRecord(raw)) {
    issues.push(`${path || '(root)'}: expected an object (defaults kept)`)
    return structuredClone(base)
  }
  const out: Record<string, unknown> = {}
  for (const [k, child] of Object.entries(node.children)) {
    const p = path ? `${path}.${k}` : k
    if (!(k in raw)) {
      issues.push(`${p}: missing (default used)`)
      out[k] = structuredClone(baseRec[k])
    } else out[k] = upgradeNode(child, baseRec[k], raw[k], p, issues)
  }
  for (const k of Object.keys(raw)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key (dropped)`)
  }
  return out
}

/** Result of a tolerant load: the settings, one line per value not taken from `raw`, and epoch-migration notes. */
export interface UpgradeResult<T> {
  settings: T
  /** Invalid, missing or unknown keys (each replaced by the base value or dropped). Empty = loaded as stored. */
  issues: string[]
  /** Informational notes of declared migration steps (D37: never issues). */
  notes: string[]
}

/** The epoch registry an upgrade runs against: the app's own unless a test supplies synthetic units. */
export interface EpochRegistry {
  units: readonly SettingsUnit[]
  currentEpoch: number
}

function upgrade<T>(scope: SettingsScope, schema: SchemaNode, raw: unknown, base: T, fromEpoch: number, registry?: EpochRegistry): UpgradeResult<T> {
  const issues: string[] = []
  const up = applyEpochUpgrades(scope, raw, base, fromEpoch, registry?.units, registry?.currentEpoch)
  const settings = upgradeNode(schema, base, up.raw, '', issues) as T
  return { settings, issues, notes: up.notes }
}

/**
 * Load persisted calculation settings that may predate or postdate this version's schema (settings file, chart-file
 * snapshot). `fromEpoch` is the defaults epoch the object was written at (settings.json `defaultsEpoch`; 0 for chart
 * snapshots and files from before the epoch): keys added since then are filled silently with their
 * behaviour-preserving value and declared removals are dropped silently (D21, D37). Then known valid keys are kept and
 * everything else comes from `base` (default: the defaults) and is listed in `issues`. Use mergeCalcSettings for user
 * input, which rejects instead. `registry` replaces the app's units and epoch (tests only); the schema stays the app's.
 */
export function upgradeCalcSettings(
  raw: unknown,
  base: CalcSettings = DEFAULT_CALC_SETTINGS,
  fromEpoch = 0,
  registry?: EpochRegistry,
): UpgradeResult<CalcSettings> {
  return upgrade('calc', CALC_SETTINGS_SCHEMA, raw, base, fromEpoch, registry)
}

/** Display-settings counterpart of upgradeCalcSettings. */
export function upgradeDisplaySettings(
  raw: unknown,
  base: DisplaySettings = DEFAULT_DISPLAY_SETTINGS,
  fromEpoch = 0,
  registry?: EpochRegistry,
): UpgradeResult<DisplaySettings> {
  return upgrade('display', DISPLAY_SETTINGS_SCHEMA, raw, base, fromEpoch, registry)
}

/** Issues for a complete CalcSettings object (empty array = valid). */
export function validateCalcSettings(s: unknown): string[] {
  const issues: string[] = []
  validateNode(CALC_SETTINGS_SCHEMA, s, '', issues)
  return issues
}

/** Issues for a complete DisplaySettings object (empty array = valid). */
export function validateDisplaySettings(s: unknown): string[] {
  const issues: string[] = []
  validateNode(DISPLAY_SETTINGS_SCHEMA, s, '', issues)
  return issues
}

/** Fresh deep copy of the defaults. */
export function defaultCalcSettings(): CalcSettings {
  return structuredClone(DEFAULT_CALC_SETTINGS)
}

export function defaultDisplaySettings(): DisplaySettings {
  return structuredClone(DEFAULT_DISPLAY_SETTINGS)
}

/**
 * Apply a partial patch to `base` (default: the defaults). Throws SettingsError listing every invalid or unknown key;
 * never silently drops or coerces a value.
 */
export function mergeCalcSettings(patch: DeepPartial<CalcSettings> | undefined, base: CalcSettings = DEFAULT_CALC_SETTINGS): CalcSettings {
  const issues: string[] = []
  const merged = mergeNode(CALC_SETTINGS_SCHEMA, base, patch ?? {}, '', issues) as CalcSettings
  if (issues.length > 0) throw new SettingsError(issues)
  return merged
}

export function mergeDisplaySettings(
  patch: DeepPartial<DisplaySettings> | undefined,
  base: DisplaySettings = DEFAULT_DISPLAY_SETTINGS,
): DisplaySettings {
  const issues: string[] = []
  const merged = mergeNode(DISPLAY_SETTINGS_SCHEMA, base, patch ?? {}, '', issues) as DisplaySettings
  if (issues.length > 0) throw new SettingsError(issues)
  return merged
}

/** Throw SettingsError unless `s` is a complete, valid CalcSettings. */
export function assertCalcSettings(s: unknown): asserts s is CalcSettings {
  const issues = validateCalcSettings(s)
  if (issues.length > 0) throw new SettingsError(issues)
}
