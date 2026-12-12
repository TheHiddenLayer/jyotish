/**
 * Offline gazetteer over resources/geo/places.json: GeoNames cities15000 (CC BY 4.0) plus the curated corrections in
 * scripts/geo-aliases.json, built by scripts/build-geo.mjs (plan E16). Pure (no Electron), unit-tested in
 * test/integration/main-places.test.ts. docs/ARCHITECTURE.md §Gazetteer. No runtime imports (type imports only): the
 * build loads this file through TypeScript's transpileModule to ask the same search what each spelling finds.
 *
 * Search. A query is "name[, qualifier…]". Each qualifier must prefix-match the place's region (admin1), country name
 * or ISO country code. The name part is matched, after folding (case, diacritics, spaces), against three kinds of key:
 *   - primary keys (the ASCII name and the native name): tiers 0–4;
 *   - curated aliases (`ca`, e.g. "Bombay" for Mumbai): tiers 0–3, never fuzzy;
 *   - GeoNames alternate names (`al`, indexed for IN PK BD NP LK MM BT only, D4): tier 0 only. They include
 *     exonyms and transliterations ("Kalkutta"), so they answer an exact query but never a partial one.
 * Tiers: 0 exact, 1 prefix, 2 word prefix, 3 substring (query of 3+ characters), 4 fuzzy prefix (Damerau–Levenshtein
 * ≤ 1 for 4–7 characters, ≤ 2 for 8+, against the name prefix of the query's length ±1). Each place takes its best
 * tier; a primary key wins a tie with an alias.
 *
 * Ranking, lower first:
 *   1. tier;
 *   2. key kind (D4, `Hit.rank`): primary-key hits first. A curated alias hit ranks among them only when its place is
 *      at least ALIAS_JOIN_FACTOR times as populous as the largest of them; otherwise directly after them. GeoNames
 *      alternate-name hits come after both, so a curated alias outranks a GeoNames one ("Kotah": Kota, whose curated
 *      alias it is, before Quetta, whose GeoNames record also lists it), and a GeoNames alternate name never outranks
 *      a primary name (they include exonyms that are other places' names: "Puno" for Pune, "New Delhi" for Delhi).
 *      An alias hit carries `matchedAlias`;
 *   3. districts (curated: a name for an area inside a larger city, e.g. Victoria, Hong Kong) after other places;
 *   4. in tiers 1–4 (partial and fuzzy matches), the regional score: population, times REGION_FACTOR for a place in
 *      SOUTH_ASIA, descending. A South Asian place therefore precedes a place elsewhere in the same tier unless that
 *      one is at least REGION_FACTOR times as populous ("chen": Chennai before Chengdu, whose GeoNames population is
 *      the prefecture's). Not in tier 0: a complete name ranks its holders by population alone ("Nazareth": Israel's,
 *      77,445, before Tamil Nadu's, 16,584). Measured effect (factor 5 against 1): no top result changes for the
 *      28,783 full names of places outside South Asia (in tier 0 it changed 9: Nazareth, Mansa, Banga, Lar, Kandi,
 *      Nawa, Kulu, Adra, Maghar, pinned in the tests); for the 3-, 4- and 5-letter prefixes of places outside South
 *      Asia with 100,000+ people, 11.1 %, 4.2 % and 1.3 % change ("mark": Mārkāpur before Markham);
 *   5. population (descending), name, GeoNames id (deterministic).
 *
 * Nearest places: a 1° × 1° grid; the search widens a spherical cap until it holds k places (great-circle distance,
 * mean Earth radius).
 */
import type { NearestPlace, PlaceHit } from '@shared/types'

/** Row format of places.json (keys shortened by build-geo.mjs). */
export interface PlaceRow {
  /** GeoNames id. */
  i: number
  /** ISO 3166-1 alpha-2 country code. */
  cc: string
  /** Name (native spelling, may carry diacritics). */
  n: string
  /** ASCII name. */
  a: string
  /** First-level region (admin1) name; '' when unknown. */
  r: string
  /** Country name. */
  c: string
  lat: number
  lon: number
  /** IANA zone id. */
  tz: string
  /** Population. */
  p: number
  /** Elevation, metres; null when GeoNames gives none (scripts/build-geo.mjs `elevationOfRow`). */
  e: number | null
  /** Curated aliases (scripts/geo-aliases.json); the first is the place's best-known alternate name. */
  ca?: string[]
  /** GeoNames alternate names kept by build-geo.mjs (South Asia only); exact match only. */
  al?: string[]
  /** 1: a district of a larger city (scripts/geo-aliases.json "districts"); ranks after other places. */
  ds?: 1
}

/** D4: an alias hit joins its tier's primary-key hits only at this population ratio or above. */
export const ALIAS_JOIN_FACTOR = 10
/** The countries whose GeoNames alternate names are indexed (D4) and whose places get the regional preference. */
export const SOUTH_ASIA: ReadonlySet<string> = new Set(['IN', 'PK', 'BD', 'NP', 'LK', 'MM', 'BT'])
/** Population multiplier of a South Asian place when ranking within a tier. */
export const REGION_FACTOR = 5
/** Mean Earth radius (IUGG R1), km. */
export const EARTH_RADIUS_KM = 6371.0088

/** Characters that separate the words of a name for the word-prefix tier. */
const WORD_SPLIT = /[\s\-'’.()]+/

interface Key {
  key: string
  words: string[]
}

interface Entry {
  row: PlaceRow
  /** Folded primary keys. */
  keys: Key[]
  /** Folded curated aliases, with the alias as written. */
  curated: (Key & { alias: string })[]
  /** Folded region, country name and country code. */
  quals: string[]
  /** Population × the regional factor. */
  score: number
}

interface Hit {
  e: Entry
  tier: number
  /** The alias that matched, when the hit is an alias hit. */
  alias: string | null
  /** Whether that alias is curated (scripts/geo-aliases.json) rather than a GeoNames alternate name. */
  curated: boolean
  /**
   * Order within the tier (D4): 0 a primary-key hit, or a curated alias hit that joins them (≥ ALIAS_JOIN_FACTOR ×
   * the tier's most populous primary-key hit); 1 any other curated alias hit; 2 a GeoNames alternate-name hit.
   */
  rank: 0 | 1 | 2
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

const isStringArray = (x: unknown): boolean => Array.isArray(x) && x.every((s) => typeof s === 'string')

function isRow(x: unknown): x is PlaceRow {
  if (typeof x !== 'object' || x === null) return false
  const r = x as Record<string, unknown>
  return (
    typeof r['i'] === 'number' &&
    typeof r['cc'] === 'string' &&
    typeof r['n'] === 'string' &&
    typeof r['a'] === 'string' &&
    typeof r['r'] === 'string' &&
    typeof r['c'] === 'string' &&
    typeof r['tz'] === 'string' &&
    typeof r['lat'] === 'number' &&
    typeof r['lon'] === 'number' &&
    typeof r['p'] === 'number' &&
    (typeof r['e'] === 'number' || r['e'] === null) &&
    (r['ca'] === undefined || isStringArray(r['ca'])) &&
    (r['al'] === undefined || isStringArray(r['al'])) &&
    (r['ds'] === undefined || r['ds'] === 1)
  )
}

/** Optimal-string-alignment (Damerau–Levenshtein) distance with an early exit above `max` (returns max + 1). */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const n = a.length
  const m = b.length
  let prev2 = new Int32Array(m + 1)
  let prev = Int32Array.from({ length: m + 1 }, (_, j) => j)
  let cur = new Int32Array(m + 1)
  for (let i = 1; i <= n; i++) {
    cur[0] = i
    let rowMin = i
    for (let j = 1; j <= m; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1
      let v = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + cost)
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
        v = Math.min(v, (prev2[j - 2] as number) + 1)
      }
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    ;[prev2, prev, cur] = [prev, cur, prev2]
  }
  return prev[m] as number
}

/** Fuzzy-tier edit budget for a query of `len` characters. */
export function maxEdits(len: number): number {
  return len >= 8 ? 2 : len >= 4 ? 1 : 0
}

/** Three scratch rows for `fuzzyPrefix` with a query of `n` characters (reused across keys within one search). */
export type FuzzyRows = [Int32Array, Int32Array, Int32Array]
export function fuzzyRows(n: number): FuzzyRows {
  return [new Int32Array(n + 3), new Int32Array(n + 3), new Int32Array(n + 3)]
}

/** Whether `q[i] === k[j]` for some i, j ≤ `me`: the filter in front of `fuzzyPrefix`'s programme. */
function sharesHead(q: string, k: string, me: number): boolean {
  const ni = Math.min(me, q.length - 1)
  const nj = Math.min(me, k.length - 1)
  for (let i = 0; i <= ni; i++) {
    const c = q.charCodeAt(i)
    for (let j = 0; j <= nj; j++) if (k.charCodeAt(j) === c) return true
  }
  return false
}

/**
 * Whether some prefix of `k` of length |q| − 1, |q| or |q| + 1 (and at least 1) lies within `me` OSA edits of `q`.
 * Equals `[q.length - 1, q.length, q.length + 1].some((n) => n >= 1 && n <= k.length && editDistance(q, k.slice(0, n),
 * me) <= me)`, computed as one banded dynamic programme (cells with |i − j| > me can never be within budget).
 *
 * When |q| > me, a cheap filter runs first: in an alignment of cost ≤ me, the first character of `q` that is kept or
 * transposed, q[i], has only edited characters before it, so i ≤ me, and it meets the prefix at a position j ≤ me
 * (each earlier prefix character is a substitution or an insertion); a transposition meets k[j + 1] at cost + 1. If
 * no such character exists, every character of `q` is edited, which costs |q| > me. So some q[i] equals some k[j] with
 * i, j ≤ me (`sharesHead`), or the answer is false.
 */
export function fuzzyPrefix(q: string, k: string, me: number, rows: FuzzyRows = fuzzyRows(q.length)): boolean {
  const n = q.length
  const m = Math.min(k.length, n + 1)
  if (me <= 0 || n === 0 || m < Math.max(1, n - 1)) return false
  if (n > me && !sharesHead(q, k, me)) return false
  const INF = me + 1
  let [prev2, prev, cur] = rows
  prev2.fill(INF, 0, m + 2)
  prev.fill(INF, 0, m + 2)
  cur.fill(INF, 0, m + 2)
  for (let j = 0; j <= Math.min(m, me); j++) prev[j] = j
  for (let i = 1; i <= n; i++) {
    const lo = Math.max(1, i - me)
    const hi = Math.min(m, i + me)
    cur[0] = i <= me ? i : INF
    if (lo > 1) cur[lo - 1] = INF
    let rowMin = lo === 1 ? (cur[0] as number) : INF
    for (let j = lo; j <= hi; j++) {
      const cost = q.charCodeAt(i - 1) === k.charCodeAt(j - 1) ? 0 : 1
      let v = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + cost)
      if (i > 1 && j > 1 && q.charCodeAt(i - 1) === k.charCodeAt(j - 2) && q.charCodeAt(i - 2) === k.charCodeAt(j - 1)) {
        v = Math.min(v, (prev2[j - 2] as number) + 1)
      }
      if (v > INF) v = INF
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (hi + 1 <= m) cur[hi + 1] = INF
    if (rowMin > me) return false
    ;[prev2, prev, cur] = [prev, cur, prev2]
  }
  for (const len of [n - 1, n, n + 1]) if (len >= 1 && len <= m && (prev[len] as number) <= me) return true
  return false
}

function keyOf(s: string): Key {
  const key = fold(s)
  return { key, words: key.split(WORD_SPLIT).filter((w) => w.length > 0) }
}

/**
 * Tier 0–3 of `q` against one key, or 5 when none applies: 0 exact, 1 prefix, 2 word prefix, 3 substring (3+
 * characters). Each of them contains `q`, so one `indexOf` settles most keys.
 */
function partialTier(k: Key, q: string): number {
  const at = k.key.indexOf(q)
  if (at < 0) return 5
  if (at === 0) return k.key.length === q.length ? 0 : 1
  for (const w of k.words) if (w.startsWith(q)) return 2
  return q.length >= 3 ? 3 : 5
}

const collator = new Intl.Collator('en')

/** Great-circle distance (haversine), km. */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

const cellLat = (lat: number): number => Math.min(179, Math.max(0, Math.floor(lat + 90)))
const cellLon = (lon: number): number => (((Math.floor(lon + 180) % 360) + 360) % 360)

export class PlaceIndex {
  private readonly entries: Entry[]
  /** Folded alias → entries holding it (curated and GeoNames aliases), for the exact tier. */
  private readonly exactAlias = new Map<string, { e: Entry; alias: string; curated: boolean }[]>()
  /** Entries with curated aliases (searched in tiers 1–3 too). */
  private readonly curatedEntries: Entry[]
  /** 1° × 1° cells (latitude cell × 360 + longitude cell) → entries. */
  private readonly grid = new Map<number, Entry[]>()

  constructor(rows: readonly PlaceRow[]) {
    this.entries = rows.map((row) => {
      const primary = [...new Set([fold(row.a), fold(row.n)])].filter((k) => k.length > 0)
      const keys = primary.map(keyOf)
      const curated = (row.ca ?? []).map((alias) => ({ ...keyOf(alias), alias })).filter((k) => k.key.length > 0)
      const quals = [fold(row.r), fold(row.c), fold(row.cc)].filter((k) => k.length > 0)
      const score = row.p * (SOUTH_ASIA.has(row.cc) ? REGION_FACTOR : 1)
      return { row, keys, curated, quals, score }
    })
    for (const e of this.entries) {
      const own = new Set(e.keys.map((k) => k.key))
      const aliases = [...(e.row.ca ?? []).map((alias) => ({ alias, curated: true })), ...(e.row.al ?? []).map((alias) => ({ alias, curated: false }))]
      for (const { alias, curated } of aliases) {
        const k = fold(alias)
        if (k.length === 0 || own.has(k)) continue
        own.add(k)
        const list = this.exactAlias.get(k) ?? []
        list.push({ e, alias, curated })
        this.exactAlias.set(k, list)
      }
      const cell = cellLat(e.row.lat) * 360 + cellLon(e.row.lon)
      const list = this.grid.get(cell) ?? []
      list.push(e)
      this.grid.set(cell, list)
    }
    this.curatedEntries = this.entries.filter((e) => e.curated.length > 0)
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

  search(query: string, limit: number): PlaceHit[] {
    const parts = query.split(',').map(fold)
    const q = parts[0] ?? ''
    const quals = parts.slice(1).filter((p) => p.length > 0)
    if (q.length === 0 || limit < 1) return []
    const admits = (e: Entry): boolean => quals.every((ql) => e.quals.some((x) => x.startsWith(ql)))

    const hits = new Map<Entry, Hit>()
    const offer = (h: Hit): void => {
      const old = hits.get(h.e)
      if (!old || h.tier < old.tier) hits.set(h.e, h)
    }
    // Primary keys, tiers 0–3.
    for (const e of this.entries) {
      if (quals.length > 0 && !admits(e)) continue
      let tier = 5
      for (const k of e.keys) tier = Math.min(tier, partialTier(k, q))
      if (tier < 5) hits.set(e, { e, tier, alias: null, curated: false, rank: 0 })
    }
    // Aliases: exact (curated and GeoNames), then curated tiers 1–3. A primary key wins a tie.
    for (const { e, alias, curated } of this.exactAlias.get(q) ?? []) if (admits(e)) offer({ e, tier: 0, alias, curated, rank: curated ? 0 : 2 })
    for (const e of this.curatedEntries) {
      if (!admits(e)) continue
      for (const k of e.curated) {
        const tier = partialTier(k, q)
        if (tier < 5) offer({ e, tier, alias: k.alias, curated: true, rank: 0 })
      }
    }
    // D4: a curated alias hit joins its tier's primary-key hits only when ≥ ALIAS_JOIN_FACTOR × the most populous of
    // them; a GeoNames alternate name never does (they include exonyms that are other places' names: "Puno",
    // "New Delhi") and follows the curated alias hits too.
    const maxPrimary = [0, 0, 0, 0]
    const anyPrimary = [false, false, false, false]
    for (const h of hits.values()) {
      if (h.alias !== null) continue
      maxPrimary[h.tier] = Math.max(maxPrimary[h.tier] as number, h.e.row.p)
      anyPrimary[h.tier] = true
    }
    for (const h of hits.values()) {
      if (h.alias === null) continue
      if (!h.curated) h.rank = 2
      else if (anyPrimary[h.tier] && h.e.row.p < ALIAS_JOIN_FACTOR * (maxPrimary[h.tier] as number)) h.rank = 1
    }
    // Fuzzy tier (primary keys only); it ranks last, so it is needed only when tiers 0–3 leave room.
    const me = maxEdits(q.length)
    if (hits.size < limit && me > 0) {
      const rows = fuzzyRows(q.length)
      for (const e of this.entries) {
        if (hits.has(e) || (quals.length > 0 && !admits(e))) continue
        for (const k of e.keys) {
          if (!fuzzyPrefix(q, k.key, me, rows)) continue
          hits.set(e, { e, tier: 4, alias: null, curated: false, rank: 0 })
          break
        }
      }
    }
    // The regional score applies to partial and fuzzy matches only: a complete name ranks its holders by population.
    const score = (h: Hit): number => (h.tier === 0 ? h.e.row.p : h.e.score)
    const ranked = [...hits.values()].sort(
      (x, y) =>
        x.tier - y.tier ||
        x.rank - y.rank ||
        (x.e.row.ds ?? 0) - (y.e.row.ds ?? 0) ||
        score(y) - score(x) ||
        y.e.row.p - x.e.row.p ||
        collator.compare(x.e.row.n, y.e.row.n) ||
        x.e.row.i - y.e.row.i,
    )
    return ranked.slice(0, limit).map((h) => {
      const p = toPlaceHit(h.e.row)
      if (h.alias !== null) p.matchedAlias = h.alias
      return p
    })
  }

  /**
   * The `k` places nearest to (lat, lon), nearest first (ties: more populous first, then GeoNames id). Exact: the
   * search widens a spherical cap of radius D (doubling from 25 km) and stops once the cap holds k places, since every
   * place outside the cap's bounding cells is farther than D.
   */
  nearest(lat: number, lon: number, k: number): NearestPlace[] {
    if (k < 1 || this.entries.length === 0) return []
    const want = Math.min(k, this.entries.length)
    for (let d = 25; ; d *= 2) {
      const all = d >= Math.PI * EARTH_RADIUS_KM
      const found: { e: Entry; km: number }[] = []
      for (const e of all ? this.entries : this.cellsWithin(lat, lon, d)) {
        const km = distanceKm(lat, lon, e.row.lat, e.row.lon)
        if (all || km <= d) found.push({ e, km })
      }
      if (found.length >= want || all) {
        found.sort((x, y) => x.km - y.km || y.e.row.p - x.e.row.p || x.e.row.i - y.e.row.i)
        return found.slice(0, want).map(({ e, km }) => ({ place: toPlaceHit(e.row), distanceKm: km, tz: e.row.tz }))
      }
    }
  }

  /** Entries in the grid cells covering the cap of radius `d` km around (lat, lon). */
  private cellsWithin(lat: number, lon: number, d: number): Entry[] {
    const delta = d / EARTH_RADIUS_KM
    const deg = (delta * 180) / Math.PI + 1e-9 // margin against rounding at the cap's edge
    const latMin = lat - deg
    const latMax = lat + deg
    const cosLat = Math.cos((lat * Math.PI) / 180)
    // The cap's longitude half-width (Matuschek); the whole circle when the cap reaches a pole.
    const ratio = cosLat > 0 ? Math.sin(delta) / cosLat : Infinity
    const fullLon = latMin <= -90 || latMax >= 90 || delta >= Math.PI / 2 || ratio >= 1
    const dLon = fullLon ? 180 : (Math.asin(ratio) * 180) / Math.PI + 1e-9
    const out: Entry[] = []
    const lonCells = fullLon ? 360 : Math.min(360, Math.floor(lon + dLon + 180) - Math.floor(lon - dLon + 180) + 1)
    const lon0 = fullLon ? 0 : Math.floor(lon - dLon + 180)
    for (let la = cellLat(latMin); la <= cellLat(latMax); la++) {
      for (let s = 0; s < lonCells; s++) {
        const list = this.grid.get(la * 360 + (((lon0 + s) % 360) + 360) % 360)
        if (list) for (const e of list) out.push(e)
      }
    }
    return out
  }
}

/** A gazetteer row as a search result: the place's stored fields plus the annotations (country, population, altName). */
export function toPlaceHit(r: PlaceRow): PlaceHit {
  const p: PlaceHit = { name: r.n, lat: r.lat, lon: r.lon, elevation: r.e, tz: r.tz }
  if (r.cc) p.countryCode = r.cc
  if (r.r) p.admin1 = r.r
  if (Number.isInteger(r.i)) p.geonameId = r.i
  if (r.c) p.country = r.c
  if (Number.isFinite(r.p) && r.p > 0) p.population = r.p
  const alt = r.ca?.[0]
  if (alt !== undefined) p.altName = alt
  return p
}
