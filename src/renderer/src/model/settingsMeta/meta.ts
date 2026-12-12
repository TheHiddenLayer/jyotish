/**
 * Settings catalogue vocabulary: what the Settings view knows about one settings key (label, help, citation, control
 * kind and bounds, DISPUTED sources) and the builders the unit files (settingsMeta/<unit>.ts) use. Frozen hub in
 * Wave 1; each unit file is owned by the package that owns src/shared/settings/<unit>.ts (plan-fixes §4).
 */
import { ALL_VARGA_KEYS } from '@shared/settings'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'

export type SettingKind = 'enum' | 'number' | 'boolean' | 'enumArray' | 'fixed'

export interface SettingOption {
  value: string | number
  label: string
  note?: string
}

/** A named sub-group of an enumArray's options (SettingMeta.optionGroups). */
export interface OptionGroup {
  label: string
  values: readonly (string | number)[]
}

export interface SettingMeta {
  /** What the row is called. */
  label: string
  /** One or two sentences: what the setting changes. Empty when the label says it all. */
  help: string
  /** The spec section(s) (or primary source) that define the key and its default. */
  cite: string
  kind: SettingKind
  /** enum / enumArray choices; for an enum the first option is the default (spec DEFAULT). */
  options?: SettingOption[]
  /**
   * enumArray only: the options in named sub-groups, in this order, each value once and every option in one group. The
   * Settings view draws each group under its own heading (the Ṣoḍaśavarga in its canonical order, then the others).
   */
  optionGroups?: readonly OptionGroup[]
  min?: number
  max?: number
  step?: number
  integer?: boolean
  /**
   * DISPUTED in the spec: the sources disagree. One entry per position: the reading and who holds it. `options`, when
   * present, has one entry per source, in the same order: the option values (of this item's `options`) the source
   * concerns, or null when it concerns every option. A consumer sorts the sources by option from it, never by parsing
   * the prose (U6's Dīptādi disputes; test/ui/settingsMeta-bounds checks the length and that each value is an option).
   */
  disputed?: { sources: string[]; options?: readonly (readonly (string | number)[] | null)[] }
  /** Not confirmed in a primary source (UNVERIFIED in the spec). */
  unverified?: boolean
  /** The UI shows but does not change it (e.g. ambiguityResolution is fixed to 'ask' in the UI, astro-core §4.3). */
  readOnly?: boolean
  /** Technical details, shown in small print only. */
  technical: {
    /** Dotted settings key inside CalcSettings or DisplaySettings, e.g. "core.ayanamsa.mode". */
    key: string
  }
  /**
   * Declared (C1) ahead of its consumer: without effect until then, so the Settings view hides it. Its `cite` is the
   * placeholder SPEC_PENDING (a test keeps an active item from showing a placeholder or a process-document cite).
   */
  inactive?: {
    /** The package whose consumer makes the key take effect; its spec delta defines the key. */
    until: string
    /**
     * The package that removes this flag and puts the spec section in `cite` once `until` has landed: the Wave-1
     * owner of this unit file when `until` is that owner or a Wave-0 package, otherwise S8 (settingsMeta/** in Wave 2A).
     */
    clearedBy: string
    /** Where the decision is recorded (plan documents; never shown). */
    ref: string
  }
}

/** `cite` of an inactive item until its spec section exists (replaced when the item is activated). */
export const SPEC_PENDING = 'spec section pending'

/** Flags of an item declared ahead of its consumer (SettingMeta.inactive). */
export function pending(until: string, clearedBy: string, ref: string): Pick<SettingMeta, 'inactive'> {
  return { inactive: { until, clearedBy, ref } }
}

export interface SettingGroup {
  id: string
  title: string
  spec: string
  items: SettingMeta[]
}

type Opt = string | number | [string | number, string] | [string | number, string, string]
type Flags = Partial<Omit<SettingMeta, 'technical' | 'label' | 'help' | 'cite' | 'kind'>>

export function opts(list: readonly Opt[]): SettingOption[] {
  return list.map((o) => {
    if (Array.isArray(o)) return { value: o[0], label: o[1], ...(o[2] ? { note: o[2] } : {}) }
    return { value: o, label: String(o) }
  })
}

/** An enum setting (first option = default). */
export function en(key: string, label: string, cite: string, help: string, options: readonly Opt[], flags: Flags = {}): SettingMeta {
  return { label, cite, help, kind: 'enum', options: opts(options), ...flags, technical: { key } }
}
/** A number setting with its UI bounds (inside the schema bounds, test/ui/settingsMeta-bounds.test.ts). */
export function nm(key: string, label: string, cite: string, help: string, min: number, max: number, step: number, flags: Flags = {}): SettingMeta {
  return { label, cite, help, kind: 'number', min, max, step, ...flags, technical: { key } }
}
export function bo(key: string, label: string, cite: string, help: string, flags: Flags = {}): SettingMeta {
  return { label, cite, help, kind: 'boolean', ...flags, technical: { key } }
}
/** A multi-select of enum values. */
export function ea(key: string, label: string, cite: string, help: string, options: readonly Opt[], flags: Flags = {}): SettingMeta {
  return { label, cite, help, kind: 'enumArray', options: opts(options), ...flags, technical: { key } }
}
/** A key with a single allowed value: shown, never changed. */
export function fx(key: string, label: string, cite: string, help: string, flags: Flags = {}): SettingMeta {
  return { label, cite, help, kind: 'fixed', readOnly: true, ...flags, technical: { key } }
}

/** Every varga key: the Shodashavarga then the extras. */
export const VARGA_OPTIONS: readonly string[] = ALL_VARGA_KEYS

/**
 * A varga multi-select's sub-groups: the Ṣoḍaśavarga in its canonical order, then the other vargas, leaving out `except`
 * (the vargottama list has no D1).
 */
export function vargaOptionGroups(except: readonly string[] = []): OptionGroup[] {
  const keep = (keys: readonly string[]): string[] => keys.filter((k) => !except.includes(k))
  return [
    { label: 'Ṣoḍaśavarga', values: keep(SHODASHAVARGA_KEYS) },
    { label: 'Other vargas', values: keep(EXTRA_VARGA_KEYS) },
  ]
}
