/**
 * Settings unit `yuddha` (W1 owner E7a): the single graha-yuddha group `core.grahaYuddha` (astro-core §7.4.1) and the
 * Yuddha bala amount `strength.shadbala.yuddha.method` (strength §B3.6).
 *
 * Defaults epoch 1 (astro-core §7.4.8; D20, D21, D37): the epoch-0 groups `jaimini.yuddha` (jaimini-misc §12) and
 * `strength.shadbala.yuddha.{victor, venusAlwaysWins}` are REMOVED (`mapTo` where one key has one target), after the
 * `migrate` step below has merged them into `core.grahaYuddha` key by key (precedence core > jaimini > strength) and
 * noted every conflict and every behaviour change. `core.grahaYuddha.excludeCombust` is added with its default.
 */
import type { YuddhaSettingsUnit, YuddhaVictorRule } from '../types'
import type { DefaultChange, RemovedKey, UpgradeContext, Upgrades } from './schema'
import { bool, e, g, isRecord, num } from './schema'

export const DEFAULTS: YuddhaSettingsUnit = {
  core: {
    // astro-core §7.4.1
    grahaYuddha: { maxSeparationDeg: 1.0, victorRule: 'northernLatitude', venusAlwaysWins: false, excludeCombust: false },
  },
  strength: {
    shadbala: {
      yuddha: { method: 'bphs' }, // strength §B3.6
    },
  },
}

/** astro-core §7.4.1 victor rules, default first. */
const VICTOR_RULES: readonly YuddhaVictorRule[] = ['northernLatitude', 'lesserLongitude', 'higherLongitude', 'brightness']

export const SCHEMA = g({
  core: g({
    grahaYuddha: g({
      maxSeparationDeg: num(0, 30),
      victorRule: e(...VICTOR_RULES),
      venusAlwaysWins: bool,
      excludeCombust: bool,
    }),
  }),
  strength: g({
    shadbala: g({
      yuddha: g({
        method: e('bphs', 'ramanDiameter'),
      }),
    }),
  }),
})

// ---------------------------------------------------------------------------------------------------
// Epoch 1: merge of the three epoch-0 groups (astro-core §7.4.8)
// ---------------------------------------------------------------------------------------------------

type Field = 'maxSeparationDeg' | 'victorRule' | 'venusAlwaysWins'
type FieldValue = number | string | boolean
/** The merged triple and the triples epoch 0 used. */
interface Triple {
  maxSeparationDeg: number
  victorRule: string
  venusAlwaysWins: boolean
}

const FIELDS: readonly Field[] = ['maxSeparationDeg', 'victorRule', 'venusAlwaysWins']
const NEW_DEFAULT: Triple = { maxSeparationDeg: 1.0, victorRule: 'northernLatitude', venusAlwaysWins: false }

const C_PATH = 'core.grahaYuddha'
const J_PATH = 'jaimini.yuddha'
const S_PATH = 'strength.shadbala.yuddha'

/** One candidate value of a merged field: the epoch-0 key it comes from, its stored value and its meaning. */
interface Candidate {
  key: string
  stored: unknown
  value: FieldValue
  fromCore: boolean
}

const validSep = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 30
const validBool = (v: unknown): v is boolean => typeof v === 'boolean'
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === 'string' && (values as readonly string[]).includes(v)
const validCoreRule = oneOf(VICTOR_RULES)
const validJaiminiRule = oneOf(['northernLatitude', 'brightness', 'latitudeVenusAlwaysWins'] as const)
const validStrengthVictor = oneOf(['northernLatitude', 'higherLongitude'] as const)

function groupAt(raw: Record<string, unknown>, path: string): Record<string, unknown> | undefined {
  let o: unknown = raw
  for (const k of path.split('.')) {
    if (!isRecord(o) || !Object.hasOwn(o, k)) return undefined
    o = o[k]
  }
  return isRecord(o) ? o : undefined
}

/** A present key's stored value, or undefined. */
const own = (g0: Record<string, unknown> | undefined, k: string): unknown => (g0 !== undefined && Object.hasOwn(g0, k) ? g0[k] : undefined)

/**
 * astro-core §7.4.8 `migrate`: merges `core.grahaYuddha` (C), `jaimini.yuddha` (J) and `strength.shadbala.yuddha` (S)
 * of an epoch-0 settings object into C, key by key, with precedence C > J > S. Only valid, customised values (different
 * from the new defaults) are candidates; the first one wins and every other customised candidate with another value is
 * reported in a note. Behaviour notes compare the merged triple with what epoch 0 used for `DignityResult.yuddha` and
 * for Shadbala. Writes nothing and notes nothing when C is absent or not an object (the loader then reports that group).
 * Idempotent on its own output.
 */
export function migrateYuddhaGroups(raw: Record<string, unknown>, ctx: UpgradeContext): void {
  const C = groupAt(raw, C_PATH)
  if (C === undefined) return
  const J = groupAt(raw, J_PATH)
  const S = groupAt(raw, S_PATH)
  const jrStored = own(J, 'winnerRule')
  const jr = validJaiminiRule(jrStored) ? jrStored : undefined

  const candidates: Record<Field, Candidate[]> = { maxSeparationDeg: [], victorRule: [], venusAlwaysWins: [] }
  const add = (field: Field, key: string, stored: unknown, value: FieldValue | undefined, fromCore = false): void => {
    if (value !== undefined) candidates[field].push({ key, stored, value, fromCore })
  }
  const cSep = own(C, 'maxSeparationDeg')
  const jSep = own(J, 'maxSeparationDeg')
  add('maxSeparationDeg', `${C_PATH}.maxSeparationDeg`, cSep, validSep(cSep) ? cSep : undefined, true)
  add('maxSeparationDeg', `${J_PATH}.maxSeparationDeg`, jSep, validSep(jSep) ? jSep : undefined)
  const cRule = own(C, 'victorRule')
  const sVictor = own(S, 'victor')
  add('victorRule', `${C_PATH}.victorRule`, cRule, validCoreRule(cRule) ? cRule : undefined, true)
  add('victorRule', `${J_PATH}.winnerRule`, jrStored, jr === undefined ? undefined : jr === 'brightness' ? 'brightness' : 'northernLatitude')
  add('victorRule', `${S_PATH}.victor`, sVictor, validStrengthVictor(sVictor) ? sVictor : undefined)
  const cVenus = own(C, 'venusAlwaysWins')
  const sVenus = own(S, 'venusAlwaysWins')
  add('venusAlwaysWins', `${C_PATH}.venusAlwaysWins`, cVenus, validBool(cVenus) ? cVenus : undefined, true)
  add('venusAlwaysWins', `${J_PATH}.winnerRule`, jrStored, jr === undefined ? undefined : jr === 'latitudeVenusAlwaysWins')
  add('venusAlwaysWins', `${S_PATH}.venusAlwaysWins`, sVenus, validBool(sVenus) ? sVenus : undefined)

  const merged: Triple = { ...NEW_DEFAULT }
  for (const field of FIELDS) {
    const customised = candidates[field].filter((c) => c.value !== NEW_DEFAULT[field])
    const chosen = customised[0]
    if (chosen === undefined) continue
    setField(merged, field, chosen.value)
    if (!chosen.fromCore) C[field] = chosen.value
    const dropped = customised.slice(1).filter((c) => c.value !== chosen.value)
    if (dropped.length > 0) {
      ctx.note(
        `${C_PATH}.${field}: kept ${chosen.key} = ${JSON.stringify(chosen.stored)}; dropped ` +
          `${dropped.map((c) => `${c.key} = ${JSON.stringify(c.stored)}`).join(', ')} (graha yuddha settings merged; astro-core §7.4)`,
      )
    }
  }

  // What epoch 0 used (an invalid stored value was read as its default by the epoch-0 loader).
  const jSep0 = validSep(jSep) ? jSep : 1.0
  const jaiminiCustomised = jSep0 !== 1.0 || (jr ?? 'northernLatitude') !== 'northernLatitude'
  const dignity0: Triple = jaiminiCustomised
    ? { maxSeparationDeg: jSep0, victorRule: jr === 'brightness' ? 'brightness' : 'northernLatitude', venusAlwaysWins: jr === 'latitudeVenusAlwaysWins' }
    : {
        maxSeparationDeg: validSep(cSep) ? cSep : 1.0,
        victorRule: validCoreRule(cRule) ? cRule : 'northernLatitude',
        venusAlwaysWins: validBool(cVenus) ? cVenus : false,
      }
  const shadbala0: Triple = {
    maxSeparationDeg: 1.0,
    victorRule: validStrengthVictor(sVictor) ? sVictor : 'northernLatitude',
    venusAlwaysWins: validBool(sVenus) ? sVenus : false,
  }
  const now = `separation < ${String(merged.maxSeparationDeg)}°, victor ${merged.victorRule}, Venus always wins ${String(merged.venusAlwaysWins)}`
  if (!sameTriple(merged, dignity0)) {
    ctx.note(`Graha yuddha now uses ${now} (was < ${String(dignity0.maxSeparationDeg)}°, ${dignity0.victorRule}, ${String(dignity0.venusAlwaysWins)}) (astro-core §7.4)`)
  }
  if (!sameTriple(merged, shadbala0)) {
    ctx.note(
      `Yuddha bala now uses ${now} (was < 1°, ${shadbala0.victorRule}, ${String(shadbala0.venusAlwaysWins)}) (astro-core §7.4; strength §B3.6)`,
    )
  }
}

function setField(t: Triple, field: Field, value: FieldValue): void {
  if (field === 'maxSeparationDeg' && typeof value === 'number') t.maxSeparationDeg = value
  else if (field === 'victorRule' && typeof value === 'string') t.victorRule = value
  else if (field === 'venusAlwaysWins' && typeof value === 'boolean') t.venusAlwaysWins = value
  else throw new Error(`yuddha migrate: ${field} cannot take ${JSON.stringify(value)}`)
}

const sameTriple = (x: Triple, y: Triple): boolean =>
  x.maxSeparationDeg === y.maxSeparationDeg && x.victorRule === y.victorRule && x.venusAlwaysWins === y.venusAlwaysWins

export const UPGRADES: Upgrades = {
  1: {
    migrate: migrateYuddhaGroups,
    added: [{ key: 'core.grahaYuddha.excludeCombust', legacy: false }],
  },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

/** astro-core §7.4.8: the epoch-0 keys the merged group replaces. */
export const REMOVED: readonly RemovedKey[] = [
  { key: 'jaimini.yuddha.maxSeparationDeg', epoch: 1, mapTo: 'core.grahaYuddha.maxSeparationDeg' },
  { key: 'jaimini.yuddha.winnerRule', epoch: 1 },
  { key: 'strength.shadbala.yuddha.victor', epoch: 1, mapTo: 'core.grahaYuddha.victorRule' },
  { key: 'strength.shadbala.yuddha.venusAlwaysWins', epoch: 1, mapTo: 'core.grahaYuddha.venusAlwaysWins' },
]
