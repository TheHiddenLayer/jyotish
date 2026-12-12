/**
 * Settings schema vocabulary shared by every settings unit (src/shared/settings/<unit>.ts), the composer
 * (src/shared/settings/index.ts, src/engine/settings.ts) and the defaults epoch (D21, D37). Pure data and helpers:
 * DOM-safe, no engine imports. Frozen hub in Wave 1.
 *
 * A unit exports, for one scope ('calc' or 'display'):
 * - `DEFAULTS` and `SCHEMA`: fragments rooted at the settings root (e.g. `{ core: { time: … } }`), deep-merged by the
 *   composer in unit order;
 * - `UPGRADES[epoch]`: what an older settings object needs to reach that epoch: an optional `migrate` step and keys
 *   `added` (filled with their behaviour-preserving `legacy` value, silently);
 * - `DEFAULT_CHANGES`: defaults that changed at an epoch; existing users are asked once (`pendingDefaultChanges`).
 *   Every re-default of an existing key needs an entry whose `from` is the previous default, else existing users keep
 *   the old value silently (test/core/settings-epoch.test.ts checks every default of epoch 0);
 * - `REMOVED`: keys removed or moved (`mapTo`) at an epoch; dropped or moved silently (D37).
 *
 * Which epoch to declare: every entry that ships in the release introducing epoch N uses N. Epoch 1 has not shipped
 * yet, so every Wave-1 package declares at CURRENT_DEFAULTS_EPOCH (1): keys it adds in `UPGRADES[1].added` (a key
 * inside a group added whole at 1, such as `matching`, is already covered), defaults it changes in DEFAULT_CHANGES
 * with epoch 1, keys it removes or moves in REMOVED with epoch 1. INT bumps the epoch only for the first change made
 * after a release containing epoch 1 has shipped; see CURRENT_DEFAULTS_EPOCH in epochs.ts.
 *
 * A default change is offered to every user whose stored value equals `from`; a stored value is never rewritten. A key
 * added together with a default change declares `from` as its `legacy` value (D21; see the sky and panchanga units):
 * every existing settings object and chart snapshot keeps the earlier behaviour, also where its current values make
 * the key inert, because the user may change those later; every existing user is then asked once, and the rationale
 * says when the change matters. Never pick who gets `from` by the current values in a `migrate`.
 */
import type { SettingLeafValue } from '../types'

export type SettingScalar = string | number

export type Leaf =
  | { kind: 'enum'; values: readonly SettingScalar[] }
  /** A finite number in `min..max`; also `null` when `nullable` (a value that may be unknown, e.g. an elevation). */
  | { kind: 'number'; min: number; max: number; integer?: boolean; nullable?: true }
  | { kind: 'boolean' }
  | { kind: 'enumArray'; values: readonly SettingScalar[]; minLength: number }
  | { kind: 'literal'; value: SettingScalar }
  /** A string of `minLength..maxLength` UTF-16 code units, matching `pattern` when given. */
  | { kind: 'string'; minLength: number; maxLength: number; pattern?: RegExp }
  /** A record replaced as a whole (never deep-merged), or null; every field required, no other keys. */
  | { kind: 'nullableRecord'; fields: Readonly<Record<string, Leaf>> }

export interface GroupNode {
  kind: 'group'
  children: Readonly<Record<string, SchemaNode>>
}

export type SchemaNode = Leaf | GroupNode

export const e = (...values: SettingScalar[]): Leaf => ({ kind: 'enum', values })
export const num = (min: number, max: number, integer = false): Leaf => ({ kind: 'number', min, max, integer })
export const numOrNull = (min: number, max: number): Leaf => ({ kind: 'number', min, max, integer: false, nullable: true })
export const bool: Leaf = { kind: 'boolean' }
export const lit = (value: SettingScalar): Leaf => ({ kind: 'literal', value })
export const enumArray = (values: readonly SettingScalar[], minLength: number): Leaf => ({ kind: 'enumArray', values, minLength })
export const str = (minLength: number, maxLength: number, pattern?: RegExp): Leaf =>
  pattern === undefined ? { kind: 'string', minLength, maxLength } : { kind: 'string', minLength, maxLength, pattern }
export const nullableRecord = (fields: Record<string, Leaf>): Leaf => ({ kind: 'nullableRecord', fields })
export const g = (children: Record<string, SchemaNode>): GroupNode => ({ kind: 'group', children })

/** Which settings object a unit belongs to (`AppSettings.calc` or `AppSettings.display`). */
export type SettingsScope = 'calc' | 'display'

/** A key added at an epoch. `legacy` is the value existing settings get (omitted = the current default). */
export interface AddedKey {
  /** Dotted path; may name a whole group (filled from `legacy` or the defaults). */
  key: string
  legacy?: unknown
}

/** Collects informational notes of a `migrate` step (e.g. a merged group). Notes are never upgrade issues (D37). */
export interface UpgradeContext {
  note(message: string): void
}

/** What a settings object of an older epoch needs to reach this epoch. Every step must be idempotent. */
export interface UpgradeStep {
  added?: readonly AddedKey[]
  /**
   * Runs on a private copy of the raw object before this epoch's REMOVED and `added` (so it still sees the removed
   * keys); must be presence-conditional (raw data may lack any key) and leave valid or absent values only.
   */
  migrate?: (raw: Record<string, unknown>, ctx: UpgradeContext) => void
}

/** UPGRADES[epoch] for epochs 1..CURRENT_DEFAULTS_EPOCH. */
export type Upgrades = Readonly<Record<number, UpgradeStep>>

/** A default that changed at `epoch` (D21). `to` must equal the current default unless a later change follows. */
export interface DefaultChange {
  key: string
  from: SettingLeafValue
  to: SettingLeafValue
  epoch: number
  /** Shown in the one-time notice: what changes and why, in words a user can read (no plan or process references). */
  rationale: string
  /** The spec section (or primary source) that defines the new default; shown to the user with the rationale. */
  source: string
}

/** A key removed at `epoch` (D37): dropped silently, or its value moved to `mapTo` when that key is absent. */
export interface RemovedKey {
  key: string
  epoch: number
  mapTo?: string
}

/** The runtime side of one settings unit. */
export interface SettingsUnit {
  name: string
  scope: SettingsScope
  /** Fragment rooted at the settings root (an object; typed by the unit as its `<Unit>SettingsUnit`). */
  DEFAULTS: object
  SCHEMA: GroupNode
  UPGRADES: Upgrades
  DEFAULT_CHANGES: readonly DefaultChange[]
  REMOVED: readonly RemovedKey[]
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Value at a dotted path, or undefined. */
export function getAt(root: unknown, path: string): unknown {
  let o: unknown = root
  for (const k of path.split('.')) {
    if (!isRecord(o) || !Object.hasOwn(o, k)) return undefined
    o = o[k]
  }
  return o
}

/**
 * Set the value at a dotted path when its parent group exists as an object (returns false and changes nothing
 * otherwise: a missing parent is reported by the tolerant loader as one missing group, not filled piecemeal).
 */
export function setAt(root: unknown, path: string, value: unknown): boolean {
  const keys = path.split('.')
  const last = keys.pop() as string
  const parent = keys.length === 0 ? root : getAt(root, keys.join('.'))
  if (!isRecord(parent)) return false
  parent[last] = value
  return true
}

/** Delete the value at a dotted path; returns the removed value (undefined when absent). */
export function deleteAt(root: unknown, path: string): unknown {
  const keys = path.split('.')
  const last = keys.pop() as string
  const parent = keys.length === 0 ? root : getAt(root, keys.join('.'))
  if (!isRecord(parent) || !Object.hasOwn(parent, last)) return undefined
  const v = parent[last]
  delete parent[last]
  return v
}

/** Structural equality of settings values (JSON data: scalars, null, arrays, plain records). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameValue(x, b[i]))
  }
  if (isRecord(a) && isRecord(b)) {
    const ka = Object.keys(a)
    return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && sameValue(a[k], b[k]))
  }
  return false
}

/** True when the dotted path exists (the value may be null). */
export function hasAt(root: unknown, path: string): boolean {
  const keys = path.split('.')
  const last = keys.pop() as string
  const parent = keys.length === 0 ? root : getAt(root, keys.join('.'))
  return isRecord(parent) && Object.hasOwn(parent, last)
}

/** Schema node at a dotted path, or undefined. */
export function schemaAt(schema: SchemaNode, path: string): SchemaNode | undefined {
  let n: SchemaNode | undefined = schema
  for (const k of path.split('.')) {
    if (n === undefined || n.kind !== 'group' || !Object.hasOwn(n.children, k)) return undefined
    n = n.children[k]
  }
  return n
}

/** Dotted paths of every leaf of a schema (groups expanded), in schema order. */
export function schemaLeafPaths(schema: SchemaNode, prefix = ''): string[] {
  if (schema.kind !== 'group') return [prefix]
  return Object.entries(schema.children).flatMap(([k, c]) => schemaLeafPaths(c, prefix ? `${prefix}.${k}` : k))
}

/**
 * Deep merge of unit DEFAULTS fragments in order. Two fragments may share groups but never a leaf: a second
 * definition of the same leaf (or a leaf where another fragment has a group) is a programming error and throws.
 */
export function mergeFragments(fragments: readonly object[], what: string): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const put = (target: Record<string, unknown>, src: object, path: string): void => {
    for (const [k, v] of Object.entries(src)) {
      const p = path ? `${path}.${k}` : k
      if (!Object.hasOwn(target, k)) {
        target[k] = structuredClone(v)
        continue
      }
      const cur = target[k]
      if (isRecord(cur) && isRecord(v)) put(cur, v, p)
      else throw new Error(`settings ${what}: ${p} is defined by two units`)
    }
  }
  for (const f of fragments) put(out, f, '')
  return out
}

/** Deep merge of schema fragments (groups merge their children; a leaf defined twice throws). */
export function mergeSchemaFragments(fragments: readonly GroupNode[], what: string): GroupNode {
  const merge = (a: GroupNode, b: GroupNode, path: string): GroupNode => {
    const children: Record<string, SchemaNode> = { ...a.children }
    for (const [k, c] of Object.entries(b.children)) {
      const p = path ? `${path}.${k}` : k
      const cur = children[k]
      if (cur === undefined) children[k] = c
      else if (cur.kind === 'group' && c.kind === 'group') children[k] = merge(cur, c, p)
      else throw new Error(`settings ${what} schema: ${p} is defined by two units`)
    }
    return { kind: 'group', children }
  }
  return fragments.reduce((acc, f) => merge(acc, f, ''), g({}))
}

/**
 * Reorder object keys after `order` (a nested template of key lists): listed keys first in the listed order, then
 * the rest in insertion order. Cosmetic only (settings.json stays readable and diffs stay small); values untouched.
 */
export interface KeyOrder {
  keys: readonly string[]
  nested?: Readonly<Record<string, KeyOrder>>
}

export function orderKeys<T>(value: T, order: KeyOrder): T {
  if (!isRecord(value)) return value
  const out: Record<string, unknown> = {}
  const keys = [...order.keys.filter((k) => Object.hasOwn(value, k)), ...Object.keys(value).filter((k) => !order.keys.includes(k))]
  for (const k of keys) {
    const sub = order.nested?.[k]
    out[k] = sub ? orderKeys(value[k], sub) : value[k]
  }
  return out as T
}

/** orderKeys for a schema group (orders `children`). */
export function orderSchema(node: GroupNode, order: KeyOrder): GroupNode {
  const children: Record<string, SchemaNode> = {}
  const keys = [...order.keys.filter((k) => Object.hasOwn(node.children, k)), ...Object.keys(node.children).filter((k) => !order.keys.includes(k))]
  for (const k of keys) {
    const c = node.children[k] as SchemaNode
    const sub = order.nested?.[k]
    children[k] = sub && c.kind === 'group' ? orderSchema(c, sub) : c
  }
  return { kind: 'group', children }
}
