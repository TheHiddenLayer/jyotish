/**
 * Readers for docs/spec/redesign/IR-YO.md, so the figure tests take its tables exactly as printed (no second
 * transcription): §1's English names, §2.2's roles, §2.4's condition table (fact, test, label template) and §3.1's
 * template table. Every reader fails loudly when the text it expects is not there.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const IR_YO = readFileSync(resolve('docs/spec/redesign/IR-YO.md'), 'utf8')
const LINES = IR_YO.split('\n')

function lineIndex(marker: string): number {
  const i = LINES.findIndex((l) => l.includes(marker))
  if (i < 0) throw new Error(`marker not found in IR-YO.md: "${marker}"`)
  return i
}

/** Body rows (cells trimmed) of the first table at or after the line holding `marker`. */
function tableAfter(marker: string): string[][] {
  let i = lineIndex(marker)
  while (i < LINES.length && !(LINES[i] ?? '').startsWith('|')) i++
  const rows: string[][] = []
  while (i < LINES.length && (LINES[i] ?? '').startsWith('|')) {
    const parts = (LINES[i] ?? '').split('|').map((c) => c.trim())
    rows.push(parts.slice(1, parts.length - 1))
    i++
  }
  if (rows.length < 3) throw new Error(`no table after "${marker}"`)
  return rows.slice(2)
}

/** The backticked tokens of a text, in order. */
const ticks = (s: string): string[] => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? '')

/** §1: `N(p)`, the English name of each graha and of the Lagna (`La`). */
export function englishNames(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of IR_YO.matchAll(/`N\((\w+)\) = "([^"]+)"`/g)) out[m[1] ?? ''] = m[2] ?? ''
  if (Object.keys(out).length !== 10) throw new Error(`IR-YO §1 names ${Object.keys(out).length} of the 10 N(·)`)
  return out
}

/** §1: `ord(n)` for n = 1..12. */
export function ordinals(): string[] {
  const m = IR_YO.match(/`ord\(n\)` = `([^`]+)`/)
  const out = m?.[1]?.split(' ') ?? []
  if (out.length !== 12) throw new Error('IR-YO §1 ordinals not found')
  return out
}

/** §1: the house set `KENDRA`. */
export function kendra(): number[] {
  const m = IR_YO.match(/`KENDRA = ([\d ]+)`/)
  const out = m?.[1]?.split(' ').map(Number) ?? []
  if (out.length !== 4) throw new Error('IR-YO §1 KENDRA not found')
  return out
}

/** §2.2: the role of each (fact name, test) pair, the test as the table writes it (`∈ H`, `≥ 1`, `= true`, …). */
export function roleTable(): Map<string, string | null> {
  const out = new Map<string, string | null>()
  for (const [fact = '', test = '', , , , role = ''] of tableAfter('| Fact (Y §2) | Test | `grahas` | `houses` | `signs` | `role` |')) {
    const name = (ticks(fact)[0] ?? '').replace(/\(.*$/, '')
    const r = ticks(role)[0]
    if (name === '' || r === undefined) throw new Error(`IR-YO §2.2: bad row "${fact}"`)
    const value = r === 'null' ? null : r.replace(/^'|'$/g, '')
    const tests = test === 'any' ? ['any'] : ticks(test)
    for (const t of tests) {
      const k = `${name}|${t}`
      if (out.has(k) && out.get(k) !== value) throw new Error(`IR-YO §2.2: two roles for ${k}`)
      out.set(k, value)
    }
  }
  return out
}

/** §2.2: the closed set of role ids. */
export function roles(): string[] {
  const m = IR_YO.match(/The `role` values form a closed set of ASCII ids: `([^`]+)`/)
  if (m === null || m[1] === undefined) throw new Error('IR-YO §2.2 role list not found')
  return m[1].split(/\s+/)
}

/** §3.1: catalog id → template, with `.x` ids completed from the first id's prefix. */
export function templateTable(): Map<string, string> {
  const out = new Map<string, string>()
  for (const [ids, template] of tableAfter('| Catalog ids (Y §3.2) | `template` |')) {
    const tokens = ticks(ids ?? '')
    const t = ticks(template ?? '')[0]
    const first = tokens[0]
    if (t === undefined || first === undefined) throw new Error(`IR-YO §3.1: bad row "${ids}"`)
    const prefix = first.slice(0, first.indexOf('.') + 1)
    for (const id of tokens) out.set(id.startsWith('.') ? `${prefix.slice(0, -1)}${id}` : id, t)
  }
  return out
}

/** One §2.4 row, per condition id: the fact template, the test, and the label templates (the `none` form for c.*). */
export interface ConditionRow {
  /** The row's catalog ids (`mahapurusha.*` expanded in §3.1's order) or the cancellation's rule id. */
  ids: string[]
  /** What the ids cell assigns to a placeholder per id: `(X = Ma, Me, …)`, `(R = Mo)`, `(h = 6), .sarala (8), …`. */
  assign: Record<string, Record<string, string>>
  /** The condition id. */
  condition: string
  fact: string
  test: string
  label: string
  labelNone: string | null
}

/**
 * Expands a second template written with an ellipsis: `… from {Mo}` keeps the first up to its last " from "; `{B} …`
 * replaces the first's leading placeholder.
 */
function expand(first: string, second: string): string {
  if (second.startsWith('… ')) {
    const tail = second.slice(2)
    const word = tail.split(' ')[0] ?? ''
    const at = first.lastIndexOf(` ${word} `)
    if (at < 0) throw new Error(`IR-YO §2.4: "${second}" has no "${word}" in "${first}"`)
    return `${first.slice(0, at + 1)}${tail}`
  }
  if (second.endsWith(' …')) {
    const head = second.slice(0, -2)
    const m = first.match(/^\{\w+\}/)
    if (m === null) throw new Error(`IR-YO §2.4: "${first}" starts with no placeholder`)
    return `${head}${first.slice(m[0].length)}`
  }
  return second
}

/** Splits a cell of `a` / `b` alternatives into its backticked parts, expanded. */
function alternatives(cell: string): string[] {
  const parts = ticks(cell)
  const first = parts[0]
  if (first === undefined) return []
  return parts.map((p, i) => (i === 0 ? p : expand(first, p)))
}

/**
 * The ids of a §2.4 ids cell and what it assigns per id. Groups are separated by `;`; a group's `(V = a, b, …)` gives
 * each id of the group its value in order (one value: every id), and `(h = 6)`, `(8)` after an id give that id its h.
 * `mahapurusha.*` is expanded to §3.1's Mahāpuruṣa ids, in order.
 */
function idsOf(cell: string): { ids: string[]; assign: Record<string, Record<string, string>> } {
  const ids: string[] = []
  const assign: Record<string, Record<string, string>> = {}
  const first = ticks(cell)[0] ?? ''
  const prefix = first.includes('.') ? first.slice(0, first.indexOf('.')) : first
  for (const group of cell.split(';')) {
    const own = ticks(group)
      .filter((t) => !/^(bphs-|bj-|moon-kendra)/.test(t))
      .map((t) => (t.startsWith('.') ? `${prefix}${t}` : t))
    const expanded = own.flatMap((t) => (t === 'mahapurusha.*' ? [...templateTable()].filter(([, v]) => v === 'mahapurusha').map(([k]) => k) : [t]))
    ids.push(...expanded)
    const m = group.match(/\((\w+) = ([^)]+)\)/)
    if (m !== null && m[1] !== undefined && m[2] !== undefined) {
      const values = m[2].split(', ')
      expanded.forEach((id, i) => {
        const v = values.length === 1 ? values[0] : values[i]
        if (v === undefined) throw new Error(`IR-YO §2.4: no ${m[1]} for ${id}`)
        assign[id] = { ...assign[id], [m[1] as string]: v }
      })
    }
    for (const h of group.matchAll(/`([^`]+)` \((?:h = )?(\d+)\)/g)) {
      const id = (h[1] ?? '').startsWith('.') ? `${prefix}${h[1]}` : (h[1] ?? '')
      assign[id] = { ...assign[id], h: h[2] ?? '' }
    }
  }
  return { ids, assign }
}

/** §2.4: every row, one entry per condition id, `as above` resolved to the previous row of that condition id. */
export function conditionTable(): ConditionRow[] {
  const out: ConditionRow[] = []
  let ids: string[] = []
  let assign: Record<string, Record<string, string>> = {}
  for (const [idsCell = '', condCell = '', factCell = '', testCell = '', labelCell = ''] of tableAfter('| Catalog ids | Condition | Fact | Test | Label template |')) {
    if (idsCell !== '') ({ ids, assign } = idsOf(idsCell.replace(/^cancellation /, '')))
    const conds = ticks(condCell)
    const above = factCell.trim() === 'as above'
    const [main = '', none] = labelCell.split('; with `none`: ')
    const facts = above ? [] : alternatives(factCell.replace(/, `Xc` = `none` for P = Mo$/, ''))
    const labels = above ? [] : alternatives(main)
    const nones = none === undefined ? [] : alternatives(none)
    conds.forEach((condition, i) => {
      if (above) {
        const prev = [...out].reverse().find((r) => r.condition === condition)
        if (prev === undefined) throw new Error(`IR-YO §2.4: "${condition}" is "as above" with no row above`)
        out.push({ ...prev, ids, assign })
        return
      }
      const fact = facts[i] ?? facts[0]
      const label = labels[i] ?? labels[0]
      const test = ticks(testCell)[0]
      if (fact === undefined || label === undefined || test === undefined) throw new Error(`IR-YO §2.4: incomplete row for "${condition}"`)
      out.push({ ids, assign, condition, fact, test, label, labelNone: nones[i] ?? null })
    })
  }
  return out
}
