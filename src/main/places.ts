/**
 * Offline place search over resources/geo/places.json (GeoNames cities15000, CC-BY 4.0; built by
 * scripts/build-geo.mjs). Pure (no Electron), unit-tested in test/integration/main-places.test.ts.
 *
 * Query "name[, qualifier…]": the name part is matched against the ASCII name and the diacritic-folded native name;
 * each qualifier must prefix-match the region (admin1), the country name or the ISO country code.
 * Ranking tiers (lower is better), then population (descending), then name, then GeoNames id (deterministic):
 *   0 exact   1 prefix   2 word prefix   3 substring (query ≥ 3 chars)   4 fuzzy prefix (Damerau–Levenshtein ≤ 1 for
 *   4–7 characters, ≤ 2 for 8+; the query is compared with the name prefix of the same length ±1).
 */
import type { Place } from '@shared/types'

/** Row format of places.json (keys shortened by build-geo.mjs). */
export interface PlaceRow {
  i: number
  cc: string
  n: string
  a: string
  r: string
  c: string
  lat: number
  lon: number
  tz: string
  p: number
  e: number
}

interface Entry {
  row: PlaceRow
  keys: string[]
  quals: string[]
}

/** Lower-case, strip diacritics (NFD + combining marks), collapse whitespace. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function isRow(x: unknown): x is PlaceRow {
  if (typeof x !== 'object' || x === null) return false
  const r = x as Record<string, unknown>
  return (
    typeof r['n'] === 'string' &&
    typeof r['a'] === 'string' &&
    typeof r['tz'] === 'string' &&
    typeof r['lat'] === 'number' &&
    typeof r['lon'] === 'number' &&
    typeof r['p'] === 'number'
  )
}

/** Optimal-string-alignment (Damerau–Levenshtein) distance with an early exit above `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const n = a.length
  const m = b.length
  let prev2 = new Array<number>(m + 1).fill(0)
  let prev = Array.from({ length: m + 1 }, (_, j) => j)
  for (let i = 1; i <= n; i++) {
    const cur = new Array<number>(m + 1).fill(0)
    cur[0] = i
    let rowMin = cur[0]
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, (prev2[j - 2] ?? 0) + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[m] ?? max + 1
}

function maxEdits(len: number): number {
  return len >= 8 ? 2 : len >= 4 ? 1 : 0
}

function tierOf(keys: readonly string[], q: string): number {
  let best = 5
  for (const k of keys) {
    if (k === q) return 0
    if (k.startsWith(q)) best = Math.min(best, 1)
    else if (best > 2 && k.split(/[\s\-'’.()]+/).some((w) => w.startsWith(q))) best = 2
    else if (best > 3 && q.length >= 3 && k.includes(q)) best = 3
  }
  if (best < 5) return best
  const me = maxEdits(q.length)
  if (me === 0) return 5
  for (const k of keys) {
    for (const len of [q.length - 1, q.length, q.length + 1]) {
      if (len < 1 || len > k.length) continue
      if (editDistance(q, k.slice(0, len), me) <= me) return 4
    }
  }
  return 5
}

export class PlaceIndex {
  private readonly entries: Entry[]

  constructor(rows: readonly PlaceRow[]) {
    this.entries = rows.map((row) => {
      const keys = [...new Set([fold(row.a), fold(row.n)].filter((k) => k.length > 0))]
      const quals = [fold(row.r), fold(row.c), fold(row.cc)].filter((k) => k.length > 0)
      return { row, keys, quals }
    })
  }

  static fromJson(text: string): PlaceIndex {
    const raw: unknown = JSON.parse(text)
    if (!Array.isArray(raw)) throw new Error('places.json must hold a JSON array')
    const rows = raw.filter(isRow)
    if (rows.length !== raw.length) throw new Error(`places.json: ${raw.length - rows.length} malformed rows`)
    return new PlaceIndex(rows)
  }

  get size(): number {
    return this.entries.length
  }

  search(query: string, limit: number): Place[] {
    const parts = query.split(',').map(fold)
    const q = parts[0] ?? ''
    const quals = parts.slice(1).filter((p) => p.length > 0)
    if (q.length === 0) return []
    const hits: { e: Entry; tier: number }[] = []
    for (const e of this.entries) {
      if (quals.length > 0 && !quals.every((ql) => e.quals.some((x) => x.startsWith(ql)))) continue
      const tier = tierOf(e.keys, q)
      if (tier < 5) hits.push({ e, tier })
    }
    hits.sort((x, y) => x.tier - y.tier || y.e.row.p - x.e.row.p || x.e.row.n.localeCompare(y.e.row.n) || x.e.row.i - y.e.row.i)
    return hits.slice(0, limit).map(({ e }) => toPlace(e.row))
  }
}

export function toPlace(r: PlaceRow): Place {
  const p: Place = { name: r.n, lat: r.lat, lon: r.lon, elevation: r.e, tz: r.tz }
  if (r.cc) p.countryCode = r.cc
  if (r.r) p.admin1 = r.r
  if (Number.isInteger(r.i)) p.geonameId = r.i
  return p
}
