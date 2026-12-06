/** Tiny helpers to parse the verbatim markdown tables of the specs in tests. */

export const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const

/** Sign abbreviation (optionally wrapped in **bold**) → index 0..11. */
export function signOf(abbr: string): number {
  const a = abbr.replace(/\*/g, '').trim()
  const i = (SIGN_ABBR as readonly string[]).indexOf(a)
  if (i < 0) throw new Error(`unknown sign abbreviation "${abbr}"`)
  return i
}

/** Cells of one markdown row (outer pipes removed, cells trimmed). */
export function cells(row: string): string[] {
  // an escaped pipe (`\|`) inside a cell is not a separator
  const parts = row
    .replace(/\\\|/g, '\u00a6')
    .split('|')
    .map((c) => c.replace(/\u00a6/g, '|').trim())
  return parts.slice(1, parts.length - 1)
}

/** Header cells and body rows of a markdown table (separator row dropped). */
export function parseTable(rows: readonly string[]): { header: string[]; body: string[][] } {
  const [h, sep, ...rest] = rows
  if (h === undefined || sep === undefined || !/^\|[\s:|-]+\|$/.test(sep)) throw new Error('not a markdown table')
  return { header: cells(h), body: rest.map(cells) }
}

/** Cell accessor that never returns undefined. */
export function cell(row: readonly string[], i: number): string {
  const v = row[i]
  if (v === undefined) throw new Error(`missing cell ${i} in [${row.join(' | ')}]`)
  return v
}

/** Deterministic PRNG (mulberry32) for reproducible random sweeps. */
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

/** "13°25'" / "12°58'" / "4°32'30\"" style → decimal degrees. */
export function dms(deg: number, min = 0, sec = 0): number {
  return deg + min / 60 + sec / 3600
}

/** Parse a spec number that may use U+2212 minus and a leading plus. */
export function num(s: string): number {
  const v = Number(s.replace(/\u2212/g, '-').replace(/\*/g, '').trim())
  if (Number.isNaN(v)) throw new Error(`not a number: "${s}"`)
  return v
}
