/**
 * Readers for docs/spec/functional.md, so the tests take the spec's hand-made tables and lists exactly as printed (no
 * second transcription). Every reader fails loudly if the text it expects is not there.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SevenPlanetId } from '@shared/types'

export const SPEC_LINES: readonly string[] = readFileSync(resolve('docs/spec/functional.md'), 'utf8').split('\n')
export const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
export const SEVEN: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

export function signOf(code: string): number {
  const i = (SIGN_ABBR as readonly string[]).indexOf(code.trim())
  if (i < 0) throw new Error(`unknown sign "${code}"`)
  return i
}

/** Abbreviation of sign index L (0 = Ar). */
export function abbr(L: number): string {
  const a = SIGN_ABBR[L]
  if (a === undefined) throw new Error(`not a sign index: ${L}`)
  return a
}

export function planet(code: string): SevenPlanetId {
  const p = SEVEN.find((x) => x === code.trim())
  if (p === undefined) throw new Error(`not a planet Su..Sa: "${code}"`)
  return p
}

function lineIndex(marker: string, from = 0): number {
  for (let i = from; i < SPEC_LINES.length; i++) if ((SPEC_LINES[i] ?? '').includes(marker)) return i
  throw new Error(`marker not found in functional.md: "${marker}"`)
}

/** The full text of the line containing `marker`. */
export function lineWith(marker: string): string {
  return SPEC_LINES[lineIndex(marker)] ?? ''
}

/** Lines `from` (inclusive) .. the next line that is empty, joined with spaces. */
export function paragraphFrom(marker: string): string {
  const out: string[] = []
  for (let i = lineIndex(marker); i < SPEC_LINES.length && (SPEC_LINES[i] ?? '') !== ''; i++) out.push(SPEC_LINES[i] ?? '')
  return out.join(' ')
}

function cells(row: string): string[] {
  const parts = row.split('|').map((c) => c.trim())
  return parts.slice(1, parts.length - 1)
}

/** Body rows of the first markdown table at or after the line containing `marker`. */
export function tableAfter(marker: string): string[][] {
  let i = lineIndex(marker)
  while (i < SPEC_LINES.length && !(SPEC_LINES[i] ?? '').startsWith('|')) i++
  const block: string[] = []
  while (i < SPEC_LINES.length && (SPEC_LINES[i] ?? '').startsWith('|')) block.push(SPEC_LINES[i++] ?? '')
  if (block.length < 3) throw new Error(`no table after "${marker}"`)
  return block.slice(2).map(cells)
}

/** The lines of the first fenced code block after `marker`. */
export function codeBlockAfter(marker: string): string[] {
  const start = lineIndex('```', lineIndex(marker)) + 1
  const end = lineIndex('```', start)
  return SPEC_LINES.slice(start, end)
}

/** "Ta Sa, Cn Ma" → [[1, 'Sa'], [3, 'Ma']]. */
export function lagnaPlanetPairs(list: string): [number, SevenPlanetId][] {
  return list
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map((s) => {
      const [l, p, extra] = s.split(' ')
      if (l === undefined || p === undefined || extra !== undefined) throw new Error(`not "<Lagna> <graha>": "${s}"`)
      return [signOf(l), planet(p)]
    })
}

/** The text after "Result: " up to the next ".". */
export function resultList(marker: string): string {
  const m = lineWith(marker).match(/Result: ([^.]*)\./)
  if (m === null || m[1] === undefined) throw new Error(`no "Result:" list on the line of "${marker}"`)
  return m[1]
}
