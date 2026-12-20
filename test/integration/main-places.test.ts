/**
 * Gazetteer (src/main/places.ts, plan E16): search ranking (D4 aliases, districts, regional preference) and nearest
 * places, over a small synthetic index and over the real resources/geo/places.json built by scripts/build-geo.mjs from
 * GeoNames cities15000 and scripts/geo-aliases.json (the build's alias filters are checked against the real search).
 * Also the IPC handlers, the stored-place validator and the latency budget.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IPC } from '@shared/api'
import type { NearestPlace, Place, PlaceHit } from '@shared/types'
import {
  ALIAS_JOIN_FACTOR,
  distanceKm,
  EARTH_RADIUS_KM,
  editDistance,
  fold,
  fuzzyPrefix,
  maxEdits,
  PlaceIndex,
  REGION_FACTOR,
  SOUTH_ASIA,
  type PlaceRow,
} from '../../src/main/places'
import { invokeHandler } from '../../src/main/handlers'
import { placeHandlers } from '../../src/main/handlers/places'
import * as V from '../../src/main/validate'

const ROWS: PlaceRow[] = JSON.parse(readFileSync(resolve('resources/geo/places.json'), 'utf8')) as PlaceRow[]
const REAL = PlaceIndex.fromJson(readFileSync(resolve('resources/geo/places.json'), 'utf8'))
const BY_ID = new Map(ROWS.map((r) => [r.i, r]))
const withoutAlternates = (r: PlaceRow): PlaceRow => {
  const bare = { ...r }
  delete bare.al
  return bare
}
/** The real database without its GeoNames alternate names: what the build's step 4 asks. */
const STRIPPED = new PlaceIndex(ROWS.map(withoutAlternates))
/** Folded GeoNames alternate name → the rows holding it. */
const alternateHolders = (): Map<string, PlaceRow[]> => {
  const holders = new Map<string, PlaceRow[]>()
  for (const r of ROWS) for (const a of r.al ?? []) holders.set(fold(a), [...(holders.get(fold(a)) ?? []), r])
  return holders
}

interface CuratedAlias { alias: string; geonameId: number; name: string; cc: string; source: string; note: string }
interface CuratedDistrict { geonameId: number; name: string; cc: string; within: number; withinName: string; source: string; note: string }
const CURATED = JSON.parse(readFileSync(resolve('scripts/geo-aliases.json'), 'utf8')) as {
  sources: Record<string, string>
  aliases: CuratedAlias[]
  exclude: CuratedAlias[]
  shared: { alias: string; holders: { geonameId: number; name: string; cc: string }[]; source: string; note: string }[]
  districts: CuratedDistrict[]
}

const row = (i: number, n: string, p: number, extra: Partial<PlaceRow> = {}): PlaceRow => ({
  i, cc: 'IN', n, a: n.normalize('NFD').replace(/[̀-ͯ]/g, ''), r: 'Region', c: 'India',
  lat: 0, lon: 0, tz: 'Asia/Kolkata', p, e: 0, ...extra,
})
const names = (ps: readonly Place[]): string[] => ps.map((p) => p.name)
const first = (q: string): PlaceHit | undefined => REAL.search(q, 1)[0]

/**
 * Runs scripts/build-geo.mjs with `table` as scripts/geo-aliases.json in a scratch directory holding copies of the
 * bundled GeoNames dumps (the build resolves its data from the working directory; resources/geo/places.json is never
 * touched). Returns the exit status, stderr, and the places.json and --report it wrote, if any.
 */
function buildGeo(table: unknown): { status: number | null; stderr: string; places?: string; report?: string } {
  const dir = mkdtempSync(join(tmpdir(), 'build-geo-'))
  try {
    mkdirSync(join(dir, 'scripts'))
    mkdirSync(join(dir, 'resources', 'geo'), { recursive: true })
    for (const f of ['cities15000.txt', 'admin1CodesASCII.txt', 'countryInfo.txt']) {
      copyFileSync(resolve('resources/geo', f), join(dir, 'resources', 'geo', f))
    }
    writeFileSync(join(dir, 'scripts', 'geo-aliases.json'), JSON.stringify(table))
    const report = join(dir, 'report.json')
    const run = spawnSync(process.execPath, [resolve('scripts/build-geo.mjs'), '--report', report], { cwd: dir, encoding: 'utf8' })
    const out = join(dir, 'resources', 'geo', 'places.json')
    return {
      status: run.status,
      stderr: run.stderr,
      ...(existsSync(out) ? { places: readFileSync(out, 'utf8') } : {}),
      ...(existsSync(report) ? { report: readFileSync(report, 'utf8') } : {}),
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

describe('fold / editDistance / fuzzyPrefix', () => {
  it('folds case, diacritics and spaces', () => {
    expect(fold('  Zürich   Stadt ')).toBe('zurich stadt')
    expect(fold('São Paulo')).toBe('sao paulo')
  })
  it('Damerau–Levenshtein (OSA) distance', () => {
    expect(editDistance('ujjain', 'ujjain', 2)).toBe(0)
    expect(editDistance('ujjian', 'ujjain', 2)).toBe(1) // transposition
    expect(editDistance('ujain', 'ujjain', 2)).toBe(1) // insertion
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBe(3) // early exit above max
    expect(editDistance('ca', 'abc', 3)).toBe(3) // OSA, not unrestricted Damerau (which gives 2)
  })
  it('edit budget by query length: 0 below 4 characters, 1 for 4–7, 2 for 8+', () => {
    expect([1, 3, 4, 7, 8, 20].map(maxEdits)).toEqual([0, 0, 1, 1, 2, 2])
  })
  it('the banded fuzzyPrefix equals editDistance over the prefixes of length |q| − 1 … |q| + 1 (2,000 random pairs)', () => {
    let seed = 20261207
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return Math.floor((seed / 2147483648) * n)
    }
    const word = (len: number): string => Array.from({ length: len }, () => 'abcd'[rnd(4)]).join('')
    /** `s` after `n` random substitutions, insertions, deletions or adjacent transpositions. */
    const mutate = (s: string, n: number): string => {
      let out = s
      for (let e = 0; e < n; e++) {
        const at = rnd(out.length + 1)
        const op = rnd(4)
        if (op === 0) out = out.slice(0, at) + 'abcd'[rnd(4)] + out.slice(at + 1)
        else if (op === 1) out = out.slice(0, at) + 'abcd'[rnd(4)] + out.slice(at)
        else if (op === 2) out = out.slice(0, at) + out.slice(at + 1)
        else if (at + 1 < out.length) out = out.slice(0, at) + out.charAt(at + 1) + out.charAt(at) + out.slice(at + 2)
      }
      return out
    }
    let agree = 0
    let positives = 0
    for (let t = 0; t < 2000; t++) {
      const q = word(1 + rnd(10))
      const k = t % 2 === 0 ? word(rnd(13)) : mutate(q, rnd(4)) + word(rnd(4))
      const me = maxEdits(q.length)
      const reference = [q.length - 1, q.length, q.length + 1].some(
        (n) => me > 0 && n >= 1 && n <= k.length && editDistance(q, k.slice(0, n), me) <= me,
      )
      if (fuzzyPrefix(q, k, me) === reference) agree++
      if (reference) positives++
    }
    expect(agree).toBe(2000)
    expect(positives).toBeGreaterThan(200) // the sample exercises both outcomes
  })
  it('the head-character filter in front of fuzzyPrefix never rejects a match (budgets 1–3, alphabets of 2–26 letters)', () => {
    let seed = 1789
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return Math.floor((seed / 2147483648) * n)
    }
    let checked = 0
    let positives = 0
    const wrong: string[] = []
    for (const alphabet of ['ab', 'abcdefgh', 'abcdefghijklmnopqrstuvwxyz']) {
      const word = (len: number): string => Array.from({ length: len }, () => alphabet[rnd(alphabet.length)]).join('')
      for (let t = 0; t < 4000; t++) {
        const q = word(1 + rnd(12))
        let k = q
        for (let e = rnd(4); e > 0; e--) {
          const at = rnd(k.length + 1)
          const op = rnd(3)
          k = op === 0 ? k.slice(0, at) + word(1) + k.slice(at + 1) : op === 1 ? k.slice(0, at) + word(1) + k.slice(at) : k.slice(0, at) + k.slice(at + 1)
        }
        if (t % 2 === 1) k = word(rnd(14))
        k += word(rnd(4))
        for (const me of [1, 2, 3]) {
          const reference = [q.length - 1, q.length, q.length + 1].some((n) => n >= 1 && n <= k.length && editDistance(q, k.slice(0, n), me) <= me)
          if (fuzzyPrefix(q, k, me) !== reference) wrong.push(`${q} ${k} ${me}`)
          if (reference) positives++
          checked++
        }
      }
    }
    expect(wrong).toEqual([])
    expect(checked).toBe(36000)
    expect(positives).toBeGreaterThan(8000)
  })
})

describe('ranking (synthetic)', () => {
  const idx = new PlaceIndex([
    row(1, 'Delhi', 100),
    row(2, 'New Delhi', 300),
    row(3, 'Delhi Cantonment', 50),
    row(4, 'Adelhide', 900),
    row(5, 'Delft', 400, { cc: 'NL', c: 'Netherlands', r: 'South Holland', tz: 'Europe/Amsterdam' }),
  ])
  it('exact < prefix < word prefix < substring, then population', () => {
    expect(names(idx.search('delhi', 10))).toEqual(['Delhi', 'Delhi Cantonment', 'New Delhi', 'Adelhide'])
  })
  it('fuzzy prefix (one edit for 4–7 chars)', () => {
    expect(names(idx.search('dleh', 10))).toContain('Delhi')
  })
  it('qualifiers after a comma filter by region / country / code', () => {
    expect(names(idx.search('del, netherlands', 10))).toEqual(['Delft'])
    expect(names(idx.search('del, nl', 10))).toEqual(['Delft'])
  })
  it('limit and empty query', () => {
    expect(idx.search('del', 2)).toHaveLength(2)
    expect(idx.search('   ', 10)).toEqual([])
    expect(idx.search(', india', 10)).toEqual([])
  })
  it('maps rows to Place with the search-result annotations', () => {
    expect(idx.search('delft', 1)[0]).toEqual({
      name: 'Delft', lat: 0, lon: 0, elevation: 0, tz: 'Europe/Amsterdam', countryCode: 'NL', admin1: 'South Holland', geonameId: 5,
      country: 'Netherlands', population: 400,
    })
  })
})

describe('aliases (D4, synthetic)', () => {
  const AU = { cc: 'AU', c: 'Australia', r: 'Victoria', tz: 'Australia/Melbourne' }
  it('a curated alias joins the exact tier only at ≥ 10× the largest primary-exact holder', () => {
    const at = (p: number): string[] =>
      names(new PlaceIndex([row(1, 'Kolkata', p, { ca: ['Calcutta'] }), row(2, 'Calcutta', 1000, AU)]).search('calcutta', 5))
    expect(ALIAS_JOIN_FACTOR).toBe(10)
    expect(at(10_000)).toEqual(['Kolkata', 'Calcutta'])
    expect(at(9_999)).toEqual(['Calcutta', 'Kolkata'])
  })
  it('an alias hit carries matchedAlias; altName is the first curated alias', () => {
    const idx = new PlaceIndex([row(1, 'Mumbai', 100, { ca: ['Bombay', 'Bambai'], al: ['Mumbaj'] })])
    expect(idx.search('bombay', 1)[0]).toMatchObject({ name: 'Mumbai', matchedAlias: 'Bombay', altName: 'Bombay' })
    expect(idx.search('bambai', 1)[0]).toMatchObject({ matchedAlias: 'Bambai', altName: 'Bombay' })
    expect(idx.search('mumbaj', 1)[0]).toMatchObject({ matchedAlias: 'Mumbaj', altName: 'Bombay' })
    const plain = idx.search('mumbai', 1)[0]
    expect(plain?.altName).toBe('Bombay')
    expect(plain).not.toHaveProperty('matchedAlias')
  })
  it('curated aliases match in tiers 0–3; GeoNames alternate names only exactly; neither fuzzily', () => {
    const idx = new PlaceIndex([row(1, 'Varanasi', 100, { ca: ['Banaras'], al: ['Kashi Nagari'] })])
    expect(names(idx.search('bana', 5))).toEqual(['Varanasi']) // curated prefix
    expect(names(idx.search('aras', 5))).toEqual(['Varanasi']) // curated substring
    expect(names(idx.search('kashi nagari', 5))).toEqual(['Varanasi']) // GeoNames exact
    expect(idx.search('kashi', 5)).toEqual([]) // GeoNames: no prefix
    expect(idx.search('nagari', 5)).toEqual([]) // GeoNames: no word prefix
    expect(idx.search('banarax', 5)).toEqual([]) // aliases are never fuzzy
    expect(names(idx.search('varanasx', 5))).toEqual(['Varanasi']) // primary names are
  })
  it('a curated alias outranks a GeoNames alternate name of another place, whatever their populations ("Kotah")', () => {
    const PK = { cc: 'PK', c: 'Pakistan', tz: 'Asia/Karachi' }
    const curated = new PlaceIndex([row(1, 'Quetta', 1_565_546, { ...PK, al: ['Kotah'] }), row(2, 'Kota', 1_001_694, { ca: ['Kotah'] })])
    expect(curated.search('kotah', 5).map((p) => [p.name, p.matchedAlias])).toEqual([['Kota', 'Kotah'], ['Quetta', 'Kotah']])
    // Two GeoNames holders rank by population: the case the build refuses unless scripts/geo-aliases.json decides it.
    const uncurated = new PlaceIndex([row(1, 'Quetta', 1_565_546, { ...PK, al: ['Kotah'] }), row(2, 'Kota', 1_001_694, { al: ['Kotah'] })])
    expect(names(uncurated.search('kotah', 5))).toEqual(['Quetta', 'Kota'])
  })
  it('within a tier: primary names, then curated aliases that do not join them, then GeoNames alternate names', () => {
    const idx = new PlaceIndex([
      row(1, 'Calcutta', 35_864, { cc: 'ZA', c: 'South Africa', tz: 'Africa/Johannesburg' }),
      row(2, 'Kolkata', 300_000, { ca: ['Calcutta'] }), // < 10 × 35,864: does not join
      row(3, 'Elsewhere', 9_000_000, { al: ['Calcutta'] }),
    ])
    expect(names(idx.search('calcutta', 5))).toEqual(['Calcutta', 'Kolkata', 'Elsewhere'])
    // In a tier without primary-name hits too: the curated alias first.
    expect(names(idx.search('calcutta, india', 5))).toEqual(['Kolkata', 'Elsewhere'])
  })
  it('a GeoNames alternate name never outranks a primary-exact holder ("New Delhi" is not Delhi)', () => {
    const idx = new PlaceIndex([row(1, 'Delhi', 11_000_000, { al: ['New Delhi'] }), row(2, 'New Delhi', 300_000)])
    expect(names(idx.search('new delhi', 5))).toEqual(['New Delhi', 'Delhi'])
    expect(idx.search('new delhi', 5)[1]?.matchedAlias).toBe('New Delhi')
  })
  it('a non-joining alias hit ranks directly after its tier, before the next tier', () => {
    const idx = new PlaceIndex([
      row(1, 'Pune', 3_000_000, { ca: ['Poona'] }),
      row(2, 'Poona', 400_000, AU),
      row(3, 'Poonamalle', 60_000),
    ])
    expect(names(idx.search('poona', 5))).toEqual(['Poona', 'Pune', 'Poonamalle'])
  })
  it('a primary key wins a tie with an alias of the same place', () => {
    const idx = new PlaceIndex([row(1, 'Kochi', 600_000, { ca: ['Cochin'] })])
    expect(idx.search('ko', 1)[0]).not.toHaveProperty('matchedAlias')
    expect(idx.search('co', 1)[0]?.matchedAlias).toBe('Cochin')
  })
  it('qualifiers apply to alias hits', () => {
    const idx = new PlaceIndex([row(1, 'Kolkata', 4_600_000, { ca: ['Calcutta'] }), row(2, 'Calcutta', 35_000, { ...AU, cc: 'ZA', c: 'South Africa' })])
    expect(names(idx.search('calcutta, in', 5))).toEqual(['Kolkata'])
    expect(names(idx.search('calcutta, south africa', 5))).toEqual(['Calcutta'])
  })
})

describe('districts and the regional preference (synthetic)', () => {
  it('a curated district ranks after the other places of its tier', () => {
    const idx = new PlaceIndex([
      row(1, 'Victoria', 956_800, { cc: 'HK', c: 'Hong Kong', ds: 1 }),
      row(2, 'Victoria', 289_625, { cc: 'CA', c: 'Canada' }),
      row(3, 'Victoria', 67_574, { cc: 'US', c: 'United States' }),
      row(4, 'Victoriaville', 2_000_000, { cc: 'CA', c: 'Canada' }),
    ])
    expect(idx.search('victoria', 5).map((p) => p.countryCode)).toEqual(['CA', 'US', 'HK', 'CA'])
  })
  it(`a South Asian place precedes a place elsewhere in its tier unless that one is ≥ ${REGION_FACTOR}× as populous`, () => {
    expect([...SOUTH_ASIA].sort()).toEqual(['BD', 'BT', 'IN', 'LK', 'MM', 'NP', 'PK'])
    const at = (p: number): string[] =>
      names(new PlaceIndex([row(1, 'Chennai', 1_000_000), row(2, 'Chengdu', p, { cc: 'CN', c: 'China' })]).search('chen', 5))
    expect(at(REGION_FACTOR * 1_000_000 - 1)).toEqual(['Chennai', 'Chengdu'])
    expect(at(REGION_FACTOR * 1_000_000)).toEqual(['Chengdu', 'Chennai'])
  })
  it('not for a complete name: the exact tier ranks by population ("Nazareth": Israel before Tamil Nadu)', () => {
    const idx = new PlaceIndex([row(1, 'Nazareth', 16_584, { r: 'Tamil Nadu' }), row(2, 'Nazareth', 77_445, { cc: 'IL', c: 'Israel', tz: 'Asia/Jerusalem' })])
    expect(idx.search('nazareth', 2).map((p) => p.countryCode)).toEqual(['IL', 'IN'])
    expect(idx.search('nazar', 2).map((p) => p.countryCode)).toEqual(['IN', 'IL']) // prefix: 5 × 16,584 > 77,445
  })
  it('within a tier: regional score, then population, then name, then GeoNames id', () => {
    const PH = { cc: 'PH', c: 'Philippines' }
    const idx = new PlaceIndex([
      row(3, 'Bagod', 100, PH),
      row(2, 'Bago', 100, { cc: 'MM', c: 'Myanmar' }), // score 500
      row(1, 'Bago', 100, PH),
      row(4, 'Bago', 200, PH),
      row(5, 'Bago', 500, PH), // score 500, more populous than #2
      row(6, 'Bago', 100, PH),
    ])
    expect(idx.search('bag', 6).map((p) => p.geonameId)).toEqual([5, 2, 4, 1, 6, 3])
  })
})

describe('real GeoNames database', () => {
  it('loads every row', () => {
    expect(REAL.size).toBe(ROWS.length)
    expect(REAL.size).toBeGreaterThan(30000)
  })
  it('rejects a malformed places.json', () => {
    const good = row(1, 'Ujjain', 1)
    expect(() => PlaceIndex.fromJson('{}')).toThrow(/JSON array/)
    expect(() => PlaceIndex.fromJson(JSON.stringify([good, { ...good, ca: 'Avanti' }]))).toThrow(/1 malformed rows/)
    expect(() => PlaceIndex.fromJson(JSON.stringify([{ ...good, ds: 2 }]))).toThrow(/1 malformed rows/)
    expect(PlaceIndex.fromJson(JSON.stringify([{ ...good, ca: ['Avanti'], al: [], ds: 1 }])).size).toBe(1)
  })
  it('Ujjain (exact), with its IANA zone and elevation', () => {
    const p = REAL.search('Ujjain', 5)[0]
    expect(p).toMatchObject({ name: 'Ujjain', countryCode: 'IN', tz: 'Asia/Kolkata', admin1: 'Madhya Pradesh', country: 'India' })
    expect(p?.lat).toBeCloseTo(23.18, 1)
  })
  it('prefix search ranks by population (Mumbai first for "mum")', () => {
    expect(first('mum')?.name).toBe('Mumbai')
  })
  it('ASCII query finds a native name with diacritics', () => {
    expect(names(REAL.search('zurich', 3))).toContain('Zürich')
  })
  it('typo tolerance', () => {
    expect(names(REAL.search('varanasy', 3))).toContain('Varanasi')
  })
  it('qualifier disambiguates (London, Canada)', () => {
    const p = REAL.search('london, canada', 1)[0]
    expect(p?.countryCode).toBe('CA')
    expect(p?.tz).toBe('America/Toronto')
  })
  it('no row carries the GeoNames -9999 "no data" elevation, and every row lies within the validators\' heights (SCOPE C49: −500 m to 9000 m)', () => {
    expect(ROWS.filter((r) => !(r.e === null || (Number.isFinite(r.e) && r.e >= -500 && r.e <= 9000)))).toEqual([])
  })
  it('an elevation GeoNames does not give is null, never 0 (astro-core §4.1 PL-3, 2026-12-09)', () => {
    // GeoNames cities15000 columns 16 (elevation) and 17 (dem, -9999 = no data), read here from the source dump:
    // null exactly where both are missing. Until 2026-12-09 these rows said 0 m, which claimed sea level.
    const src = new Map<number, [string, string]>()
    for (const line of readFileSync(resolve('resources/geo/cities15000.txt'), 'utf8').split('\n')) {
      const f = line.split('\t')
      if (f.length > 16) src.set(Number(f[0]), [f[15] ?? '', f[16] ?? ''])
    }
    const unknown = ROWS.filter((r) => r.e === null).map((r) => r.i)
    expect(unknown).toEqual(ROWS.filter((r) => src.get(r.i)?.[0] === '' && src.get(r.i)?.[1] === '-9999').map((r) => r.i))
    expect(unknown).toHaveLength(57)
    for (const [id, name] of [[3133895, 'Tromsø'], [3633009, 'Maracaibo'], [2993458, 'Monaco']] as const) {
      expect(BY_ID.get(id)?.e, name).toBeNull()
      const hit = REAL.search(name, 5).find((p) => p.geonameId === id)
      expect(hit?.elevation, name).toBeNull()
      // the stored place keeps "not known": the validator accepts null (and still rejects a non-number)
      expect(V.place(hit).elevation, name).toBeNull()
    }
    expect(() => V.place({ ...BY_ID.get(3133895), name: 'Tromsø', elevation: 'high', tz: 'Europe/Oslo' })).toThrow(/elevation: expected a finite number/)
  })
  it('a placeholder 0 that the terrain model contradicts by 30 m or more takes the terrain height; a plausible 0 stays (astro-core §4.1 PL-3)', () => {
    // Changed 2026-12-09 (Wave 2A engine QA): the bound was 100 m, which kept Bukit Bintang (Kuala Lumpur, dem 56) and
    // Loboc (Bohol, dem 47) at 0 and printed "0 m" for them. GeoNames cities15000 has 29 rows whose elevation column is
    // exactly 0; their dem values fall in two groups, -18 … 18 and 47 and above, with nothing between. Hand-checked
    // vectors from the dump (columns 16 and 17):
    const vectors: [number, string, number][] = [
      [11048860, 'Chagni', 1637], // Ethiopian highlands: elevation 0, dem 1637
      [11054704, 'Józsefváros', 110], // Budapest district: elevation 0, dem 110
      [11054399, 'Bukit Bintang', 56], // Kuala Lumpur: elevation 0, dem 56
      [1705871, 'Loboc', 47], // Bohol, inland on the Loboc river: elevation 0, dem 47
      [4335045, 'New Orleans', 0], // elevation 0, dem 18: the city lies at about -2 to +6 m, dem reads its roofs
      [3374333, 'Praia', 0], // elevation 0, dem 18
      [6941548, 'Ypenburg', 0], // Dutch polder: elevation 0, dem -4
      [11054411, 'Bandar Sunway', 0], // elevation 0, dem -18: the terrain model does not contradict sea level
    ]
    for (const [id, name, e] of vectors) expect(BY_ID.get(id)?.e, name).toBe(e)
    expect(REAL.search('New Orleans', 1)[0]?.elevation).toBe(0)
    // the rule over every explicit 0 in the dump: kept iff |dem| < 30, else the dem height
    let zeros = 0
    for (const line of readFileSync(resolve('resources/geo/cities15000.txt'), 'utf8').split('\n')) {
      const f = line.split('\t')
      if (f[15] !== '0') continue
      zeros++
      const dem = Number(f[16])
      const row = BY_ID.get(Number(f[0]))
      if (row === undefined) continue
      expect(row.e, f[1]).toBe(Math.abs(dem) >= 30 ? dem : 0)
    }
    expect(zeros).toBe(29)
  })
})

describe('historical names (plan E16 tests)', () => {
  it.each([
    ['Bombay', 'Mumbai', 1275339],
    ['Calcutta', 'Kolkata', 1275004],
    ['Madras', 'Chennai', 1264527],
    ['Bangalore', 'Bengaluru', 1277333],
    ['Poona', 'Pune', 1259229],
    ['Allahabad', 'Prayagraj', 1278994],
    ['Baroda', 'Vadodara', 1253573],
    ['Benares', 'Varanasi', 1253405],
    ['Calicut', 'Kozhikode', 1265873],
  ])('%s → %s (%i) first, showing the alias', (q, name, id) => {
    expect(first(q)).toMatchObject({ name, geonameId: id, countryCode: 'IN', matchedAlias: q })
  })
  it.each([
    'Mysore', 'Trivandrum', 'Banaras', 'Cawnpore', 'Gauhati', 'Cochin', 'Pondicherry', 'Simla', 'Tanjore', 'Trichy',
    'Trichur', 'Quilon', 'Palghat', 'Bezwada', 'Jubbulpore', 'Ootacamund', 'Belgaum', 'Gurgaon', 'Hubli', 'Dacca',
  ])('%s resolves to its curated place first', (q) => {
    const c = CURATED.aliases.find((a) => a.alias === q)
    expect(c, `${q} is in scripts/geo-aliases.json`).toBeDefined()
    expect(first(q)).toMatchObject({ name: c?.name, geonameId: c?.geonameId, matchedAlias: q })
  })
  it('every curated alias, typed in full, gives its own place first', () => {
    const wrong = CURATED.aliases.filter((c) => {
      const p = first(c.alias)
      return p?.geonameId !== c.geonameId || p.matchedAlias !== c.alias
    })
    expect(wrong.map((c) => c.alias)).toEqual([])
  })
  it('"Calcutta, IN" → Kolkata; the South African Calcutta stays reachable', () => {
    expect(REAL.search('Calcutta, IN', 5).map((p) => p.geonameId)).toEqual([1275004])
    expect(REAL.search('Calcutta', 2).map((p) => p.countryCode)).toEqual(['IN', 'ZA'])
    expect(first('Calcutta, ZA')).toMatchObject({ name: 'Calcutta', countryCode: 'ZA' })
    expect(first('Calcutta, ZA')).not.toHaveProperty('matchedAlias')
  })
  it('typing a historical name: the alias place leads from the first letters on', () => {
    for (const q of ['bom', 'bomb', 'bomba', 'bombay']) expect(first(q)?.name, q).toBe('Mumbai')
    for (const q of ['calc', 'calcu', 'calcut', 'calcutt']) expect(first(q)?.name, q).toBe('Kolkata')
  })
  it('the alternate name is offered with the primary name (Chennai · Madras)', () => {
    expect(first('Chennai')).toMatchObject({ name: 'Chennai', altName: 'Madras' })
    expect(first('Chennai')).not.toHaveProperty('matchedAlias')
  })
  it('GeoNames alternate names answer exact queries (German Kalkutta → Kolkata)', () => {
    expect(first('Kalkutta')).toMatchObject({ name: 'Kolkata', matchedAlias: 'Kalkutta' })
  })
  it.each([
    ['Lahaur', 'Lahore', 1172451],
    ['Indaur', 'Indore', 1269743],
    ['Bhaganagar', 'Hyderabad', 1269843],
    ['Amadavad', 'Ahmedabad', 1279233],
    ['Haora', 'Howrah', 1270396],
    ['Navanagar', 'Jamnagar', 1269317],
    ['Kantipur', 'Kathmandu', 1283240],
    ['Chandrapur', 'Chānda', 1274693],
    ['Ilahabad', 'Prayagraj', 1278994],
  ])('the alias filters keep the GeoNames name %s (→ %s, %i)', (q, name, id) => {
    expect(first(q)).toMatchObject({ name, geonameId: id, matchedAlias: q })
  })
})

describe('shared and near spellings (E16 fix round: places listed under one another\'s names)', () => {
  it('Kotah → Kota, Rajasthan (its former name), not Quetta, whose GeoNames record also lists it', () => {
    const r = REAL.search('Kotah', 3)
    expect(r[0]).toMatchObject({ name: 'Kota', geonameId: 1266049, countryCode: 'IN', tz: 'Asia/Kolkata', matchedAlias: 'Kotah' })
    expect(r[1]).toMatchObject({ name: 'Quetta', countryCode: 'PK', matchedAlias: 'Kotah' })
  })
  it('Chittor → Chittorgarh, Rajasthan, by its curated alias; Chittoor, Andhra Pradesh, whose GeoNames record lists it, follows', () => {
    const r = REAL.search('Chittor', 2)
    expect(r[0]).toMatchObject({ name: 'Chittorgarh', geonameId: 1274040, matchedAlias: 'Chittor' })
    expect(r[1]).toMatchObject({ name: 'Chittoor', geonameId: 1274033, matchedAlias: 'Chittor' })
  })
  // GeoNames lists Hiderabad and Haydarabad on Sindh's record only and Hajderabad on both; all three spell the name both
  // cities bear, so the search ranks them as it ranks that name (Hiderabad, Haydarabad: cited exclusions).
  it.each(['Hiderabad', 'Haydarabad', 'Hajderabad'])('%s → Hyderabad, Telangana, then Hyderabad, Sindh (spellings of the name both bear)', (q) => {
    const r = REAL.search(q, 2)
    expect(r.map((p) => [p.geonameId, p.tz])).toEqual([[1269843, 'Asia/Kolkata'], [1176734, 'Asia/Karachi']])
    expect(r[0]).not.toHaveProperty('matchedAlias')
  })
  it('Berhampore → Baharampur, West Bengal, only; Berhampur → Brahmapur, Odisha', () => {
    expect(REAL.search('Berhampore', 5).map((p) => [p.geonameId, p.matchedAlias])).toEqual([[1277820, 'Berhampore']])
    expect(first('Berhampur')).toMatchObject({ name: 'Brahmapur', geonameId: 1275198, matchedAlias: 'Berhampur' })
  })
  it('exclusions: Dilli → Delhi; Islamabad → Islamabad, then Anantnag; Tatanagar → Jamshedpur; Kymore → Kaimori; Rajnagar', () => {
    expect(REAL.search('Dilli', 3).filter((p) => p.matchedAlias).map((p) => p.geonameId)).toEqual([1273294])
    expect(REAL.search('Islamabad', 3).filter((p) => p.matchedAlias).map((p) => p.name)).toEqual(['Anantnag'])
    expect(first('Islamabad')).toMatchObject({ name: 'Islamabad', countryCode: 'PK' })
    expect(first('Tatanagar')).toMatchObject({ name: 'Jamshedpur', matchedAlias: 'Tatanagar' })
    expect(REAL.search('Kymore', 5).map((p) => p.geonameId)).toEqual([1268615])
    expect(REAL.search('Rajnagar', 5).map((p) => p.name)).not.toContain('Sylhet')
    expect(first('Rajnagar')).toMatchObject({ name: 'Brajarajnagar', countryCode: 'IN' })
  })
  it.each([
    ['Godzhra', 'Godhra', 'Gujarat'], // Russian Годжра, listed on Gojra, Pakistan
    ['Godzra', 'Godhra', 'Gujarat'],
    ['Deogarkh', 'Deogarh', 'Odisha'], // Russian Деогарх, listed on Deoghar, Jharkhand
    ['Manijkhand', 'Malajkhand', 'Madhya Pradesh'], // listed on Manjhand, Sindh
  ])('the transliteration %s no longer takes over: → %s, %s', (q, name, admin1) => {
    expect(first(q)).toMatchObject({ name, admin1 })
    expect(first(q)).not.toHaveProperty('matchedAlias')
  })
  it.each([
    ['Benaras', 'Varanasi', 1253405],
    ['Bambai', 'Mumbai', 1275339],
  ])('the frequent variant %s → %s (%i)', (q, name, id) => {
    expect(first(q)).toMatchObject({ name, geonameId: id, matchedAlias: q })
  })
})

// E16 fix round 2. Each spelling is a GeoNames alternate name of its place that the search also finds without it, but
// only behind other places, through a partial or fuzzy match ("Faizabad" gave Faridabad, then Hafizabad, Pakistan). The
// intake picks the first row on Enter, so the build keeps such a spelling.
describe('GeoNames alternate names that the search finds only behind other places (kept)', () => {
  it.each([
    ['Faizabad', 'Fyzābād', 1271976, 'Faridabad'],
    ['Chhapra', 'Chāpra', 1274353, 'Chhaprauli'],
    ['Muradabad', 'Morādābād', 1262801, 'Murādābād Pahāri'],
    ['Thana', 'Thāne', 1254661, 'Thanatpin'],
    ['Deli', 'Delhi', 1273294, 'Delicias'],
    ['Daka', 'Dhaka', 1185241, 'Dakar'],
    ['Bellari', 'Ballari', 1276509, 'Bellaria-Igea Marina'],
    ['Kolam', 'Kollam', 1259091, 'Volokolamsk'],
    ['Suri', 'Siuri', 1255955, 'Suriāpet'],
    ['Gale', 'Galle', 1246294, 'Galesong'],
  ])('%s → %s (%i), shown with the spelling; without it, %s first', (q, name, id, without) => {
    expect(first(q)).toMatchObject({ name, geonameId: id, matchedAlias: q })
    expect(STRIPPED.search(q, 1)[0]?.name).toBe(without)
  })
  it('Thana → Thāne, which the search without the spelling leaves out of its first ten', () => {
    expect(STRIPPED.search('Thana', 10).map((p) => p.geonameId)).not.toContain(1254661)
    expect(REAL.search('Thana', 10).map((p) => p.geonameId)[0]).toBe(1254661)
  })
})

describe('unchanged results (plan E16 tests)', () => {
  it('Salem → Salem, Tamil Nadu', () => {
    expect(first('Salem')).toMatchObject({ name: 'Salem', countryCode: 'IN', admin1: 'Tamil Nadu' })
  })
  it('Victoria → Victoria, Canada (not Hong Kong)', () => {
    expect(first('Victoria')).toMatchObject({ name: 'Victoria', countryCode: 'CA', admin1: 'British Columbia', tz: 'America/Vancouver' })
    expect(REAL.search('Victoria', 10).map((p) => p.countryCode)).toContain('HK')
  })
  it('Delhi → Delhi', () => {
    expect(first('Delhi')).toMatchObject({ name: 'Delhi', countryCode: 'IN', geonameId: 1273294 })
  })
  it('New Delhi → New Delhi (a GeoNames alias of Delhi does not take it over)', () => {
    expect(first('New Delhi')).toMatchObject({ name: 'New Delhi', geonameId: 1261481 })
    expect(first('New Delhi')).not.toHaveProperty('matchedAlias')
  })
  it('Paris → Paris, France', () => {
    expect(first('Paris')).toMatchObject({ name: 'Paris', countryCode: 'FR' })
  })
  it('Hubli does not return Dublin first', () => {
    const r = REAL.search('Hubli', 5)
    expect(r[0]).toMatchObject({ name: 'Hubballi', geonameId: 1269920 })
    expect(r[0]?.name).not.toBe('Dublin')
  })
  it('"Chen" → Chennai first (the intake stale-Enter check types "Chen")', () => {
    expect(first('Chen')?.name).toBe('Chennai')
  })
  it('Hyderabad → Hyderabad, Telangana; Kochi → Kochi, Kerala (not Japan)', () => {
    expect(first('Hyderabad')).toMatchObject({ countryCode: 'IN', admin1: 'Telangana' })
    expect(first('Kochi')).toMatchObject({ countryCode: 'IN', admin1: 'Kerala' })
  })
  // The nine complete names shared by a South Asian place and a more populous place elsewhere: the regional preference
  // (tiers 1–4 only) leaves them in population order, as before E16.
  it.each([
    ['Nazareth', 'IL'], ['Mansa', 'ZM'], ['Banga', 'PH'], ['Lar', 'IR'], ['Kandi', 'BJ'],
    ['Nawa', 'SY'], ['Kulu', 'TR'], ['Adra', 'ES'], ['Maghar', 'IL'],
  ])('%s → the %s place first (population order for a complete name)', (q, cc) => {
    const r = REAL.search(q, 3)
    expect(r[0]?.countryCode).toBe(cc)
    expect(r.some((p) => p.countryCode === 'IN')).toBe(true)
  })
})

describe('built data (scripts/build-geo.mjs, scripts/geo-aliases.json)', () => {
  it('GeoNames alternate names are indexed for IN PK BD NP LK MM BT only (D4)', () => {
    const outside = ROWS.filter((r) => r.al !== undefined && !SOUTH_ASIA.has(r.cc))
    expect(outside.map((r) => `${r.n} ${r.cc}`)).toEqual([])
    // 1,443 places hold 2,356 (build of 2026-12-07): the names that change what the search gives first.
    expect(ROWS.filter((r) => r.al !== undefined).length).toBeGreaterThan(1000)
  })
  it('kept GeoNames alternate names follow the alias rules', () => {
    const bad = ROWS.flatMap((r) => r.al ?? []).filter(
      (s) =>
        s.length < 4 ||
        s.split(' ').length > 3 ||
        /\s{2,}/.test(s) ||
        s.includes(' - ') ||
        !/^\p{Lu}/u.test(s) ||
        s === s.toUpperCase() ||
        !/^[\p{Script=Latin}\p{M} .-]+$/u.test(s) ||
        !/^[a-z][a-z .-]*$/.test(fold(s)),
    )
    expect(bad).toEqual([])
  })
  it('no kept GeoNames alternate name is a Cyrillic, Greek or Baltic transliteration or a description', () => {
    const words = /(^|[ -])(district|zila|zilla|tehsil|taluka?|upazila|huyen|division|province|lungsod|dakbayan|piirkond|shaary|ward)([ -]|$)/
    const noise = ROWS.flatMap((r) =>
      (r.al ?? []).filter((s) => {
        const f = fold(s)
        const stem = f.replace(/(as|is|us|ys)$/, '')
        return (
          /dz/.test(f) || // Дж, Дз, Polish dz: "Dzhamshehdpur", "Godzhra", "Gaurigandzh", "Udzaina"
          /(^|[ -])(?:[bdgkpt]|ch)kh/.test(f) || // consonant + х: "Bkhopal", "Chkhatarpur"
          /[bcdfgjklmnpqrstvwxz]kh($|[ -])/.test(f) || // "Deogarkh", "Meratkh", "Majmensingkh"
          ['ludkhijana', 'gandkhidkham', 'vardkha', 'lakkhnau', 'manijkhand'].includes(f) || // х as "kh" mid-word
          /(^|[ -])n[kt]/.test(f) || // Γκ, Ντ: "Nkournkaon", "Ntaka"
          words.test(f) || // "Lakshmipur Zila", "Kulgam Tehsil", "Huyen Bhola"
          / (pakistan|india|bangladesh|nepal|sri lanka|myanmar|bhutan)$/.test(f) || // "Hyderabad i Pakistan"
          (r.r.includes(' ') && f.endsWith(` ${fold(r.r)}`)) || // "Indore Madhya Pradesh"
          (stem !== f && stem === fold(r.a)) // "Bhopalas", "Multanas"
        )
      }),
    )
    expect(noise).toEqual([])
  })
  it('every kept GeoNames alternate name changes the first result: without it, the search gives another place first', () => {
    // The build's step 4, checked with the real search over every place. A spelling held by several places (all of one
    // name, see below) is decided for all of them, so it is redundant when any of its holders comes first.
    const redundant: string[] = []
    for (const [k, rs] of alternateHolders()) {
      // A spelling from which the search does not find any holder at all cannot give one first.
      if (!rs.some((r) => new PlaceIndex([withoutAlternates(r)]).search(k, 1).length > 0)) continue
      const p = STRIPPED.search(k, 1)[0]
      if (rs.some((r) => r.i === p?.geonameId)) redundant.push(`${k} (${rs.map((r) => r.n).join(', ')})`)
    }
    expect(redundant).toEqual([])
  })
  it('no kept GeoNames alternate name overrides the search\'s choice among places of one name, unless it is the place\'s own name', () => {
    // A spelling of a name that several places bear, listed by GeoNames on one of them only, does not say which one is
    // meant: when the search without it gives another place of that name first, scripts/geo-aliases.json excludes it
    // ("Hiderabad", on Hyderabad, Sindh; "Chetpet", on one of two Chetputs). A spelling that names its own place
    // rather than the name is kept:
    const own = new Map([
      ['kheragarh', 1267173], // Kheragarh, Agra district (26.94° N, 77.82° E); Khairagarh, Chhattisgarh, is 1267174
    ])
    const namesakes = new Map<string, number>()
    for (const r of ROWS) namesakes.set(fold(r.a), (namesakes.get(fold(r.a)) ?? 0) + 1)
    const overriding: string[] = []
    for (const [k, rs] of alternateHolders()) {
      const named = rs.filter((r) => (namesakes.get(fold(r.a)) ?? 0) > 1 && own.get(k) !== r.i)
      if (named.length === 0) continue
      const id = STRIPPED.search(k, 1)[0]?.geonameId
      const q = id === undefined ? undefined : BY_ID.get(id)
      if (q === undefined || rs.includes(q)) continue
      for (const r of named) if (fold(q.a) === fold(r.a)) overriding.push(`${k} on ${r.n} (${r.r}, ${r.i}), over ${q.n} (${q.r}, ${q.i})`)
    }
    expect(overriding).toEqual([])
    for (const [k, i] of own) {
      expect((BY_ID.get(i)?.al ?? []).map(fold), k).toContain(k)
      expect(first(k), k).toMatchObject({ geonameId: i })
    }
  })
  it('a GeoNames alternate name held by several places is also a curated alias, or renders their common name', () => {
    const holders = alternateHolders()
    const curated = new Set(CURATED.aliases.map((c) => fold(c.alias)))
    const undecided = [...holders]
      .filter(([k, rs]) => rs.length > 1 && !curated.has(k) && new Set(rs.map((r) => fold(r.a))).size > 1)
      .map(([k, rs]) => `${k}: ${rs.map((r) => r.n).join(' | ')}`)
    expect(undecided).toEqual([])
    expect([...holders].filter(([, rs]) => rs.length > 1).length).toBeGreaterThan(0) // the case exists ("Hajdarabad")
  })
  it('every "shared" decision lists its holders, which then none hold it; the search still gives the places its note names', () => {
    expect(CURATED.shared.length).toBeGreaterThan(0)
    for (const x of CURATED.shared) {
      expect(x.holders.length, x.alias).toBeGreaterThan(1)
      for (const h of x.holders) {
        const r = ROWS.find((y) => y.i === h.geonameId)
        expect(r, `${x.alias} ${h.geonameId}`).toMatchObject({ n: h.name, cc: h.cc })
        expect((r?.al ?? []).map(fold), x.alias).not.toContain(fold(x.alias))
      }
      expect(CURATED.sources[x.source], x.alias).toBeDefined()
      // "…; the search reaches each by its own name" or "…; the search reaches A and B by their own names[, …]": the
      // places named are among the first ten results for the spelling.
      const reached = /; the search reaches (.+?) by (?:its|their) own names?/.exec(x.note)?.[1]
      expect(reached, x.alias).toBeDefined()
      const named = reached === 'each' ? x.holders.map((h) => h.name) : (reached ?? '').split(/, | and /)
      const top = REAL.search(x.alias, 10).map((p) => p.geonameId)
      for (const name of named) {
        const h = x.holders.find((y) => y.name === name)
        expect(h, `${x.alias}: ${name} is a holder`).toBeDefined()
        expect(top, `${x.alias}: ${name} among the first ten`).toContain(h?.geonameId)
      }
    }
    // "Jaypur" (on Jeypore and Jaipur) is dropped from both; the query still gives Jaipur, by its own name.
    expect(first('Jaypur')).toMatchObject({ name: 'Jaipur', admin1: 'Rajasthan' })
    expect(first('Jaypur')).not.toHaveProperty('matchedAlias')
  })
  it('the build fails on a shared spelling that geo-aliases.json does not decide, and writes nothing', () => {
    const table = {
      ...CURATED,
      aliases: CURATED.aliases.filter((c) => c.alias !== 'Kotah'),
      shared: CURATED.shared.filter((x) => x.alias !== 'Jaypur'),
    }
    const run = buildGeo(table)
    expect(run.status).toBe(1)
    expect(run.stderr).toMatch(/kotah: Kota \(Rajasthan, IN, GeoNames 1266049.*\| Quetta \(Balochistan, PK/)
    expect(run.stderr).toMatch(/jaypur: Jeypore \(Odisha.*\| Jaipur \(Rajasthan, IN, GeoNames 1269515, population \d+\), reached/)
    expect(run.places).toBeUndefined()
  })
  it('every exclusion names its record, cites a source and keeps the name off that record only', () => {
    expect(CURATED.exclude.length).toBeGreaterThan(0)
    for (const x of CURATED.exclude) {
      const r = ROWS.find((y) => y.i === x.geonameId)
      expect(r, x.alias).toMatchObject({ n: x.name, cc: x.cc })
      expect((r?.al ?? []).map(fold), x.alias).not.toContain(fold(x.alias))
      expect(CURATED.sources[x.source], x.alias).toMatch(/https:\/\//)
      expect(x.note.length, x.alias).toBeGreaterThan(0)
    }
  })
  it('no alias repeats its own primary name or another alias of the same place', () => {
    const bad = ROWS.filter((r) => {
      const keys = [fold(r.n), fold(r.a), ...(r.ca ?? []).map(fold), ...(r.al ?? []).map(fold)]
      return new Set(keys).size !== keys.length - (fold(r.n) === fold(r.a) ? 1 : 0)
    })
    expect(bad.map((r) => r.n)).toEqual([])
  })
  it('every curated alias sits, in table order, on the row it names; every source is cited', () => {
    for (const c of CURATED.aliases) {
      const r = ROWS.find((x) => x.i === c.geonameId)
      expect(r, c.alias).toMatchObject({ n: c.name, cc: c.cc })
      expect(r?.ca, c.alias).toContain(c.alias)
      expect(CURATED.sources[c.source], c.alias).toMatch(/https:\/\//)
      expect(c.note.length, c.alias).toBeGreaterThan(0)
    }
    for (const r of ROWS.filter((x) => x.ca)) {
      expect(r.ca).toEqual(CURATED.aliases.filter((c) => c.geonameId === r.i).map((c) => c.alias))
    }
  })
  it('the curated table covers the PF E16 list of historical names', () => {
    const required = [
      'Bombay', 'Madras', 'Calcutta', 'Poona', 'Bangalore', 'Mysore', 'Trivandrum', 'Benares', 'Banaras', 'Cawnpore',
      'Gauhati', 'Baroda', 'Calicut', 'Cochin', 'Pondicherry', 'Simla', 'Tanjore', 'Trichy', 'Trichur', 'Quilon',
      'Palghat', 'Bezwada', 'Jubbulpore', 'Ootacamund', 'Belgaum', 'Gurgaon', 'Hubli', 'Allahabad', 'Dacca',
    ]
    const have = new Set(CURATED.aliases.map((c) => c.alias))
    expect(required.filter((a) => !have.has(a))).toEqual([])
  })
  it('curated districts are flagged on their rows and lie within their city', () => {
    for (const d of CURATED.districts) {
      const r = ROWS.find((x) => x.i === d.geonameId)
      const city = ROWS.find((x) => x.i === d.within)
      expect(r).toMatchObject({ n: d.name, cc: d.cc, ds: 1 })
      expect(city).toMatchObject({ n: d.withinName })
      expect(distanceKm(r?.lat ?? 0, r?.lon ?? 0, city?.lat ?? 90, city?.lon ?? 0)).toBeLessThan(10)
    }
    expect(ROWS.filter((r) => r.ds === 1).map((r) => r.i)).toEqual(CURATED.districts.map((d) => d.geonameId))
  })
})

describe('the build: reproducible, and each spelling it drops as redundant already gives its place first', () => {
  let run: ReturnType<typeof buildGeo> = { status: null, stderr: '' }
  beforeAll(() => {
    run = buildGeo(CURATED)
  }, 120_000)
  it('resources/geo/places.json is what scripts/build-geo.mjs writes from the bundled dumps and scripts/geo-aliases.json', () => {
    expect(run.status, run.stderr).toBe(0)
    const fresh = run.places === readFileSync(resolve('resources/geo/places.json'), 'utf8')
    expect(fresh, 'resources/geo/places.json is stale: run npm run geo:build').toBe(true)
  })
  it('every spelling dropped as redundant gives its own place first, searched over the whole database', () => {
    const report = JSON.parse(run.report ?? '{}') as { redundant?: { alias: string; holders: number[] }[] }
    const dropped = report.redundant ?? []
    expect(dropped.length).toBeGreaterThan(1000) // 1,757 spellings (build of 2026-12-07)
    const wrong: string[] = []
    for (const { alias, holders } of dropped) {
      const rs = holders.map((i) => BY_ID.get(i))
      // Several holders of one spelling bear one primary name (step 3) and are decided together: one of them is first.
      const name = fold(rs[0]?.a ?? '')
      if (rs.some((r) => r === undefined || fold(r.a) !== name)) wrong.push(`${alias}: holders ${holders.join(', ')}`)
      if (rs.some((r) => (r?.al ?? []).map(fold).includes(fold(alias)))) wrong.push(`${alias}: still indexed`)
      const p = REAL.search(alias, 1)[0]
      if (p?.geonameId === undefined || !holders.includes(p.geonameId)) {
        wrong.push(`${alias} → ${p?.name} (${p?.admin1}, ${p?.countryCode}), not ${rs.map((r) => r?.n).join(' / ')}`)
      }
    }
    expect(wrong).toEqual([])
  })
})

describe('nearestPlaces (plan E16 item 4)', () => {
  // A fixture around the antimeridian, the equator and the north pole, with hand-computed distances.
  const fixture = new PlaceIndex([
    row(1, 'East', 10, { lat: 0, lon: 179.9, cc: 'FJ', tz: 'Pacific/Fiji' }),
    row(2, 'West', 20, { lat: 0, lon: -179.9, cc: 'WS', tz: 'Pacific/Apia' }),
    row(3, 'Origin', 30, { lat: 0, lon: 0, cc: 'GH', tz: 'Africa/Accra' }),
    row(4, 'Pole', 40, { lat: 89.9, lon: 45, cc: 'NO', tz: 'Arctic/Longyearbyen' }),
    row(5, 'Pole Twin', 50, { lat: 89.9, lon: -135, cc: 'NO', tz: 'Arctic/Longyearbyen' }),
    row(6, 'Tie', 5, { lat: 1, lon: 0, cc: 'GH', tz: 'Africa/Accra' }),
    row(7, 'Tie Big', 500, { lat: -1, lon: 0, cc: 'GH', tz: 'Africa/Accra' }),
  ])
  const km = (deg: number): number => (deg * Math.PI * EARTH_RADIUS_KM) / 180

  it('wraps the antimeridian: 0.2° of longitude on the equator', () => {
    const r = fixture.nearest(0, 179.95, 2)
    expect(r.map((x) => x.place.name)).toEqual(['East', 'West'])
    expect(r[0]?.distanceKm).toBeCloseTo(km(0.05), 6)
    expect(r[1]?.distanceKm).toBeCloseTo(km(0.15), 6)
    expect(r[1]?.tz).toBe('Pacific/Apia')
  })
  it('crosses the pole: two points 0.1° from it on opposite meridians are 0.2° apart', () => {
    const r = fixture.nearest(89.9, 45, 2)
    expect(r.map((x) => x.place.name)).toEqual(['Pole', 'Pole Twin'])
    expect(r[0]?.distanceKm).toBe(0)
    expect(r[1]?.distanceKm).toBeCloseTo(km(0.2), 6)
  })
  it('equal distances: the more populous place first', () => {
    expect(fixture.nearest(0, 0, 3).map((x) => x.place.name)).toEqual(['Origin', 'Tie Big', 'Tie'])
  })
  it('k larger than the index returns every place, nearest first; k < 1 returns none', () => {
    const r = fixture.nearest(10, 10, 20)
    expect(r).toHaveLength(7)
    expect(r.map((x) => x.distanceKm)).toEqual([...r.map((x) => x.distanceKm)].sort((a, b) => a - b))
    expect(fixture.nearest(0, 0, 0)).toEqual([])
  })
  it('results carry the place, its zone and the annotations', () => {
    const r: NearestPlace[] = fixture.nearest(0, 0, 1)
    expect(r[0]).toEqual({
      place: { name: 'Origin', lat: 0, lon: 0, elevation: 0, tz: 'Africa/Accra', countryCode: 'GH', admin1: 'Region', geonameId: 3, country: 'India', population: 30 },
      distanceKm: 0,
      tz: 'Africa/Accra',
    })
  })
  it('equals a brute-force scan of the real database at 300 random points, including both poles', () => {
    let seed = 42
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const points: [number, number][] = [[90, 0], [-90, 0], [0, 180], [0, -180], [23.18, 75.78]]
    for (let t = 0; t < 295; t++) points.push([rnd() * 180 - 90, rnd() * 360 - 180])
    for (const [lat, lon] of points) {
      const k = 1 + Math.floor(rnd() * 20)
      const brute = ROWS.map((r) => ({ r, d: distanceKm(lat, lon, r.lat, r.lon) }))
        .sort((x, y) => x.d - y.d || y.r.p - x.r.p || x.r.i - y.r.i)
        .slice(0, k)
      const got = REAL.nearest(lat, lon, k)
      expect(got.map((x) => x.place.geonameId), `${lat},${lon} k=${k}`).toEqual(brute.map((x) => x.r.i))
      expect(got.map((x) => x.distanceKm)).toEqual(brute.map((x) => x.d))
    }
  })
  it('Ujjain: the nearest place to its own coordinates, then places within 60 km on Asia/Kolkata', () => {
    const u = first('Ujjain') as Place
    const r = REAL.nearest(u.lat, u.lon, 5)
    expect(r[0]).toMatchObject({ distanceKm: 0, tz: 'Asia/Kolkata', place: { name: 'Ujjain', geonameId: u.geonameId } })
    expect(r.every((x) => x.tz === 'Asia/Kolkata')).toBe(true)
    expect(r[1]?.distanceKm).toBeGreaterThan(0)
    expect(r[1]?.distanceKm).toBeLessThan(60)
  })
  it('haversine: a quarter meridian is πR/2', () => {
    expect(distanceKm(0, 0, 90, 0)).toBeCloseTo((Math.PI * EARTH_RADIUS_KM) / 2, 9)
    expect(distanceKm(0, -180, 0, 180)).toBeCloseTo(0, 9)
  })
})

describe('IPC handlers and validation', () => {
  const index = new PlaceIndex([
    row(1, 'Ujjain', 515_215, { lat: 23.18239, lon: 75.77643, r: 'Madhya Pradesh', e: 494 }),
    row(2, 'Indore', 1_837_041, { lat: 22.71792, lon: 75.8333, r: 'Madhya Pradesh', e: 550 }),
  ])
  const H = placeHandlers({ places: async () => index })

  it('nearestPlaces answers the k nearest places', async () => {
    const r = await invokeHandler(H[IPC.nearestPlaces] as (arg: unknown) => unknown, { lat: 23.18, lon: 75.78, k: 2 })
    expect(r.ok).toBe(true)
    if (r.ok) expect((r.value as NearestPlace[]).map((x) => x.place.name)).toEqual(['Ujjain', 'Indore'])
  })
  it('nearestPlaces validates its request first', async () => {
    for (const bad of [{ lat: 91, lon: 0, k: 1 }, { lat: 0, lon: 181, k: 1 }, { lat: 0, lon: 0, k: 21 }, { lat: 0, lon: 0, k: 0 }, { lat: 0, lon: 0 }]) {
      expect(await invokeHandler(H[IPC.nearestPlaces] as (arg: unknown) => unknown, bad)).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    }
  })
  it('searchPlaces answers ranked places', async () => {
    const r = await invokeHandler(H[IPC.searchPlaces] as (arg: unknown) => unknown, { query: 'ujj', limit: 5 })
    expect(r).toMatchObject({ ok: true, value: [{ name: 'Ujjain', population: 515_215, country: 'India' }] })
  })
  it('a stored place drops the search-result annotations', () => {
    const hit: PlaceHit = { ...(REAL.search('Bombay', 1)[0] as PlaceHit) }
    expect(hit).toMatchObject({ matchedAlias: 'Bombay', altName: 'Bombay', country: 'India' })
    expect(hit.population).toBeGreaterThan(10_000_000)
    expect(V.place(hit)).toEqual({
      name: 'Mumbai', lat: hit.lat, lon: hit.lon, elevation: hit.elevation, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Maharashtra', geonameId: 1275339,
    })
  })
})

describe('latency budget (plan E16 acceptance: search p95 ≤ 20 ms)', () => {
  // The budget is a property of the code, defined on a quiet machine. The suite runs in parallel with the rest of the
  // tests (vitest forks: one process per file), and with every core busy a query's wall time includes the time this
  // process waits for a core: measured 2026-12-09 with 16 busy loops on 11 cores, the best wall-time p95 of five
  // rounds was 20.0 and 21.6 ms while the same rounds took 8.9 and 9.5 ms of CPU. So each query is timed by the CPU
  // time of this process (`process.cpuUsage`, every thread: the search, its allocations and the garbage collector's
  // helpers; other processes' load is not counted). On a quiet machine the two agree (5.36 against 5.42 ms, 5.11 against
  // 5.11); under load only the wall time takes the wait. Isolation, not a looser bound: the search is synchronous and
  // in memory, so all of its cost is CPU time, and the budget stays 20 ms. Warm-up: every query twice first (JIT and
  // caches for all 300, not the first 30), then the best p95 of five rounds: a regression shows in every round.
  it('300 queries of 3, 6 and full-name length over the real database: best of five rounds, in CPU time', () => {
    let seed = 7
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const queries: string[] = ['chen', 'calcutta', 'bombay', 'qwertyu', 'zzzzzzzzz', 'xqz']
    for (let t = 0; t < 98; t++) {
      const r = ROWS[Math.floor(rnd() * ROWS.length)] as PlaceRow
      const a = r.a.toLowerCase()
      queries.push(a.slice(0, 3), a.slice(0, 6), a)
    }
    expect(queries).toHaveLength(300)
    for (let pass = 0; pass < 2; pass++) for (const q of queries) REAL.search(q, 8) // warm-up (JIT, caches)
    const p95 = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(0.95 * xs.length)] as number
    const cpuP95s: number[] = []
    const wallP95s: number[] = []
    for (let round = 0; round < 5; round++) {
      const cpu: number[] = []
      const wall: number[] = []
      for (const q of queries) {
        const c0 = process.cpuUsage()
        const t0 = performance.now()
        REAL.search(q, 8)
        const t1 = performance.now()
        const c = process.cpuUsage(c0)
        cpu.push((c.user + c.system) / 1000)
        wall.push(t1 - t0)
      }
      cpuP95s.push(p95(cpu))
      wallP95s.push(p95(wall))
    }
    const shown = (xs: number[]): string => xs.map((x) => x.toFixed(2)).join(', ')
    expect(Math.min(...cpuP95s), `p95 per round, CPU ms: ${shown(cpuP95s)}; wall ms (not judged): ${shown(wallP95s)}`).toBeLessThanOrEqual(20)
  })
})
