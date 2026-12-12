/**
 * Readers for docs/spec/yogas.md, so the tests take the spec's tables exactly as printed (no second transcription).
 * Every reader fails loudly when the text it expects is not there.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SevenPlanetId } from '@shared/types'

export const SPEC_LINES: readonly string[] = readFileSync(resolve('docs/spec/yogas.md'), 'utf8').split('\n')

const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const SEVEN: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

export function lineIndex(marker: string, from = 0): number {
  for (let i = from; i < SPEC_LINES.length; i++) if ((SPEC_LINES[i] ?? '').includes(marker)) return i
  throw new Error(`marker not found in yogas.md: "${marker}"`)
}

/**
 * The text of the paragraph or list item holding `marker`: its line and the continuation lines after it (up to an
 * empty line, a new list item, a table or a heading), joined with spaces.
 */
export function paragraph(marker: string): string {
  const i = lineIndex(marker)
  const out = [SPEC_LINES[i] ?? '']
  for (let j = i + 1; j < SPEC_LINES.length; j++) {
    const l = SPEC_LINES[j] ?? ''
    if (l.trim() === '' || /^\s*(- |\||#)/.test(l)) break
    out.push(l.trim())
  }
  return out.join(' ')
}

/** The lines from the heading containing `marker` up to (not including) the next heading of the same or higher level. */
export function section(marker: string): string[] {
  const i = lineIndex(marker)
  const level = (SPEC_LINES[i] ?? '').match(/^#+/)?.[0].length
  if (level === undefined) throw new Error(`"${marker}" is not on a heading line`)
  let j = i + 1
  while (j < SPEC_LINES.length) {
    const m = (SPEC_LINES[j] ?? '').match(/^#+ /)
    if (m !== null && m[0].trim().length <= level) break
    j++
  }
  return SPEC_LINES.slice(i, j)
}

function cells(row: string): string[] {
  const parts = row.split('|').map((c) => c.trim())
  return parts.slice(1, parts.length - 1)
}

/** Body rows of the first markdown table at or after line `from`. */
export function tableAt(from: number): string[][] {
  let i = from
  while (i < SPEC_LINES.length && !(SPEC_LINES[i] ?? '').startsWith('|')) i++
  const block: string[] = []
  while (i < SPEC_LINES.length && (SPEC_LINES[i] ?? '').startsWith('|')) block.push(SPEC_LINES[i++] ?? '')
  if (block.length < 3) throw new Error(`no table at line ${from + 1}`)
  return block.slice(2).map(cells)
}

/** Body rows of the first table after the line containing `marker`. */
export function tableAfter(marker: string, from = 0): string[][] {
  return tableAt(lineIndex(marker, from))
}

/** The backticked tokens of a text, in order. */
export function ticks(s: string): string[] {
  return [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? '')
}

function sign(code: string): number {
  const i = SIGNS.indexOf(code.trim())
  if (i < 0) throw new Error(`not a sign abbreviation: "${code}"`)
  return i
}

function seven(code: string): SevenPlanetId {
  const p = SEVEN.find((x) => x === code.trim())
  if (p === undefined) throw new Error(`not a graha Su..Sa: "${code}"`)
  return p
}

/** yogas §1.2 table: EXALT, DEBIL, D, E, X per graha (X null for "none"). */
export interface DignityRow {
  exalt: number
  debil: number
  D: SevenPlanetId
  E: SevenPlanetId
  X: SevenPlanetId | null
}

export function dignityTable(): Record<SevenPlanetId, DignityRow> {
  const out = {} as Record<SevenPlanetId, DignityRow>
  for (const row of tableAfter('Exaltation and debilitation signs (strength §B0.1')) {
    const [p, ex, de, d, e, x] = row
    if (p === undefined || ex === undefined || de === undefined || d === undefined || e === undefined || x === undefined) throw new Error(`short row ${row.join('|')}`)
    out[seven(p)] = { exalt: sign(ex), debil: sign(de), D: seven(d), E: seven(e.replace('(itself)', '')), X: x.trim() === 'none' ? null : seven(x) }
  }
  if (Object.keys(out).length !== 7) throw new Error('yogas §1.2 table must have seven rows')
  return out
}

/** yogas §1.2: single sign lords "Ar Ma, Ta Ve, …". */
export function signLords(): string[] {
  const line = paragraph('Single Parashari sign lords')
  const m = line.match(/:\s*(Ar Ma,.*Pi Ju)\./)
  if (m === null || m[1] === undefined) throw new Error('sign lord list not found')
  const lords: string[] = []
  m[1].split(',').forEach((pair, i) => {
    const [s, p] = pair.trim().split(' ')
    if (s === undefined || p === undefined || sign(s) !== i) throw new Error(`sign lord list out of order at "${pair}"`)
    lords.push(seven(p))
  })
  return lords
}

/** yogas §3.2 catalog table rows. */
export interface CatalogRow {
  ids: string[]
  ruleVariants: string[]
  minor: boolean
  sourceText: string[]
  sourceRef: string[]
}

export function catalogTable(): CatalogRow[] {
  return tableAfter('### 3.2 Catalog `core@1`').map((r) => {
    const [, idCell, , variantCell, minorCell, textCell, refCell] = r
    if (idCell === undefined || variantCell === undefined || minorCell === undefined || textCell === undefined || refCell === undefined) {
      throw new Error(`short catalog row ${r.join('|')}`)
    }
    // "`mahapurusha.ruchaka`, `.bhadra`, …" → full ids
    const raw = ticks(idCell)
    const first = raw[0] ?? ''
    const prefix = first.includes('.') ? first.slice(0, first.lastIndexOf('.')) : ''
    const ids = raw.map((t) => (t.startsWith('.') ? `${prefix}${t}` : t))
    return {
      ids,
      ruleVariants: ticks(variantCell),
      minor: /\byes\b/.test(minorCell),
      sourceText: textCell.split(' / ').map((s) => s.trim()),
      sourceRef: refCell.split(' / ').map((s) => s.trim()),
    }
  })
}

/** One `id / group / fact` triple of a rule table. */
export interface SpecCondition {
  id: string
  group: string
  fact: string
}

/** The `id`, `group`, `fact` columns of a condition table (the first three backticked cells of each row). */
export function conditionTable(rows: string[][]): SpecCondition[] {
  return rows.map((r) => {
    const [id, group, fact] = r.map((c) => ticks(c)[0])
    if (id === undefined || group === undefined || fact === undefined) throw new Error(`not an id/group/fact row: ${r.join('|')}`)
    return { id, group, fact }
  })
}

/** The inline "`id` / `group` / `fact` / pass" triples of a text (the §3.5, §3.7, §3.11 and §3.16 rule cells). */
export function inlineConditions(text: string): SpecCondition[] {
  return [...text.matchAll(/`([^`]+)` \/ `([^`]+)` \/ `([^`]+)`/g)].map((m) => ({ id: m[1] ?? '', group: m[2] ?? '', fact: m[3] ?? '' }))
}

/** Rows of a table whose first cell names a yoga by a backticked id, keyed by that id. */
export function rowsById(rows: string[][]): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const r of rows) {
    const id = ticks(r[0] ?? '')[0]
    if (id === undefined) throw new Error(`row without a backticked id: ${r.join('|')}`)
    out.set(id, r)
  }
  return out
}

/** Substitutes placeholder graha names (X, A, B, L, D, E, P, h) in a fact key. */
export function substitute(fact: string, bind: Record<string, string>): string {
  return fact.replace(/\b([A-Z]|h)\b(?=[,)])/g, (m) => bind[m] ?? m)
}

/** yogas §9.4 incidence bands: label tokens and the band. */
export interface BandRow {
  tokens: string[]
  each: boolean
  lo: number
  hi: number
}

export function incidenceBands(): BandRow[] {
  return tableAfter('### 9.4 Incidence guards').map((r) => {
    const [label, , band] = r
    if (label === undefined || band === undefined) throw new Error(`short band row ${r.join('|')}`)
    const m = band.match(/^\[([\d.]+), ([\d.]+)\]/)
    if (m === null) throw new Error(`not a band: "${band}"`)
    return { tokens: ticks(label), each: /\beach\b/.test(label), lo: Number(m[1]), hi: Number(m[2]) }
  })
}
