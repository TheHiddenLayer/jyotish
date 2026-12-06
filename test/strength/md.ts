/**
 * Helpers that read the verbatim test-vector tables of docs/spec/strength.md, so the tests use the spec's vectors
 * exactly as printed (no hand transcription).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const SPEC_PATH = resolve('docs/spec/strength.md')
export const EPHE = resolve('resources/ephe')
export const SPEC_LINES: readonly string[] = readFileSync(SPEC_PATH, 'utf8').split('\n')

export const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
export const SEVEN = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const

export function signOf(abbr: string): number {
  const i = (SIGN_ABBR as readonly string[]).indexOf(abbr.replace(/\*/g, '').trim())
  if (i < 0) throw new Error(`unknown sign "${abbr}"`)
  return i
}

/** Index of the first line (at or after `from`) that contains `marker`. */
export function lineIndex(marker: string, from = 0): number {
  for (let i = from; i < SPEC_LINES.length; i++) if ((SPEC_LINES[i] ?? '').includes(marker)) return i
  throw new Error(`marker not found in strength.md: "${marker}"`)
}

/** Cells of one markdown row (outer pipes removed, cells trimmed; `\|` is not a separator). */
export function cells(row: string): string[] {
  const parts = row
    .replace(/\\\|/g, '¦')
    .split('|')
    .map((c) => c.replace(/¦/g, '|').trim())
  return parts.slice(1, parts.length - 1)
}

export interface MdTable {
  header: string[]
  rows: string[][]
}

/** The `n`-th markdown table (0-based) starting at or after the line containing `marker`. */
export function tableAfter(marker: string, n = 0): MdTable {
  let i = lineIndex(marker)
  let found = -1
  while (i < SPEC_LINES.length) {
    const line = SPEC_LINES[i] ?? ''
    if (line.startsWith('|')) {
      const block: string[] = []
      while (i < SPEC_LINES.length && (SPEC_LINES[i] ?? '').startsWith('|')) block.push(SPEC_LINES[i++] ?? '')
      found++
      if (found === n) {
        const [h, , ...rest] = block
        if (h === undefined) throw new Error('empty table')
        return { header: cells(h), rows: rest.map(cells) }
      }
    } else i++
  }
  throw new Error(`table ${n} after "${marker}" not found`)
}

/** Parse a spec number ("-0.0000", "−3", "**56**", "+60", "+0"). */
export function num(s: string): number {
  const v = Number(s.replace(/−/g, '-').replace(/\*/g, '').replace(/^\+/, '').trim())
  if (Number.isNaN(v)) throw new Error(`not a number: "${s}"`)
  return v
}

export function c(row: readonly string[], i: number): string {
  const v = row[i]
  if (v === undefined) throw new Error(`missing cell ${i} in [${row.join(' | ')}]`)
  return v
}

/** Row of a table whose first cell equals `key` (bold markers ignored). */
export function rowOf(t: MdTable, key: string, keyCol = 0): string[] {
  const r = t.rows.find((x) => c(x, keyCol).replace(/\*/g, '') === key)
  if (r === undefined) throw new Error(`row "${key}" not found`)
  return r
}

/** Parse an occupants line "Ar Ke, Ve · Ge Ma, Su, Me · … · Vi **Lagna** …" into D1 signs (Lagna → As). */
export function parseOccupants(line: string): Record<string, number> {
  const body = line.replace(/^Occupants:\s*/, '').replace(/\.\s*$/, '')
  const out: Record<string, number> = {}
  for (const grp of body.split('·')) {
    const [sign, ...rest] = grp.trim().split(/\s+/)
    if (sign === undefined) continue
    const s = signOf(sign)
    for (const who of rest.join(' ').split(',')) {
      const id = who.replace(/\*/g, '').trim()
      out[id === 'Lagna' ? 'As' : id] = s
    }
  }
  return out
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
