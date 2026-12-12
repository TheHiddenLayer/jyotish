// Builds resources/geo/places.json from the GeoNames dumps in resources/geo (CC BY 4.0, https://www.geonames.org/)
// and the curated corrections in scripts/geo-aliases.json (plan E16, D4). Run from the repository root:
// node scripts/build-geo.mjs [--verbose] [--report <file.json>] (data paths are relative to the working directory;
// --report writes the spellings step 4 drops as redundant, which test/integration/main-places.test.ts checks).
// Columns: https://download.geonames.org/export/dump/readme.txt
//
// The build asks the app's own search (src/main/places.ts, loaded through TypeScript's transpileModule) wherever it
// needs to know what a query finds, so its decisions cannot drift from what the user sees.
//
// Row keys (src/main/places.ts PlaceRow): i geonameId, cc country code, n name, a ASCII name, r admin1 name,
// c country name, lat, lon, tz IANA zone, p population, e elevation (m, or null when not known: `elevationOfRow`);
// optional: ca curated aliases (searched in tiers 0-3; the first is the alternate name shown in results),
//           al GeoNames alternate names (South Asia only; exact match only), ds 1 = district of a larger city.
//
// GeoNames alternate names (column 4) are indexed for IN PK BD NP LK MM BT only (D4). One is kept as `al` only if it
// passes these steps, in order (the build prints how many each removed):
//   1. noise (`noiseReason`): it must be a Latin-script name of 4+ characters and at most 3 words, not a code, not a
//      machine, Cyrillic, Greek or Baltic transliteration, and not a description (an administrative word, or a
//      country or multi-word region name after the name);
//   2. exclusions: scripts/geo-aliases.json "exclude" names, with a cited reason, entries that must not be indexed
//      for one record: a name GeoNames also lists on a different town (Berhampore on Brahmapur), or a spelling of a
//      name that several places bear, listed on one of them only ("Hiderabad" on Hyderabad, Sindh: kept, it would
//      put Sindh before Telangana; excluded, the two rank as the name Hyderabad does);
//   3. shared spellings: a spelling held by two or more places is kept if a curated alias also has it (curated aliases
//      outrank GeoNames alternate names: "Kotah", listed on Quetta, gives Kota first) or if all its holders bear the
//      same primary name ("Hajdarabad" for both Hyderabads: they then rank as that name does). Otherwise
//      scripts/geo-aliases.json must decide it: "exclude" takes it off some holders, or "shared", listing exactly its
//      holders, drops it from all of them ("Jaypur", on Jeypore and Jaipur; the search still reaches Jaipur by its
//      own name). The build fails on any other shared spelling, listing its holders and which of them the search
//      reaches by their own names, and on a "shared" entry whose holders have changed;
//   4. redundant: the search over every place (primary names and curated aliases), without the spelling, already
//      gives its place first (for a spelling that several places of one name hold: one of them, and it is dropped
//      from all). Such an entry changes nothing a user sees. Any other spelling is kept, including one that reaches
//      its place only behind other places, through a partial or fuzzy match: without it, "Faizabad" (listed on
//      Fyzābād) would give Faridabad first, and "Thana" (listed on Thāne) Thanatpin, with Thāne not in the first ten.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const dir = resolve('resources/geo')
const read = (file) => readFileSync(resolve(dir, file), 'utf8')
const args = process.argv.slice(2)
const reportPath = args.includes('--report') ? args[args.indexOf('--report') + 1] : undefined
if (args.includes('--report') && !reportPath) throw new Error('build-geo: --report needs a file name')

// ---- The app's search (src/main/places.ts has no runtime imports, so its transpiled text loads on its own) ----

const ts = createRequire(import.meta.url)('typescript')
const placesSource = readFileSync(new URL('../src/main/places.ts', import.meta.url), 'utf8')
const placesJs = ts.transpileModule(placesSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
/** @type {typeof import('../src/main/places')} */
const places = await import(`data:text/javascript;base64,${Buffer.from(placesJs).toString('base64')}`)
const { PlaceIndex, editDistance, fold, maxEdits } = places
/** D4: GeoNames alternate names are indexed only for these countries (places.ts SOUTH_ASIA). */
const ALIAS_COUNTRIES = places.SOUTH_ASIA

// ---- Inputs ----

const countries = new Map()
for (const line of read('countryInfo.txt').split('\n')) {
  if (!line || line.startsWith('#')) continue
  const f = line.split('\t')
  countries.set(f[0], f[4])
}
const admin1 = new Map()
for (const line of read('admin1CodesASCII.txt').split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  admin1.set(f[0], f[1])
}

// ---- 1. Noise ----

/**
 * Words that make a GeoNames entry a description rather than a name: administrative units and "city" in the
 * languages GeoNames carries for South Asian records ("Lakshmipur Zila", "Kulgam Tehsil", "Huyen Bhola",
 * "Lungsod ng Mumbai", "Mandalay piirkond", "Akhmadabad shaary", "Districte de Bijapur", "Aung San Ward"). Not
 * "township", "railway" or "station": GeoNames names places "Srisailam Project RFC Township", "Lumding Railway Colony".
 */
const DESCRIPTIVE_WORDS = new Set([
  'district', 'districte', 'distrikt', 'distrito', 'distretto', 'zila', 'zilla', 'zillah', 'tehsil', 'tahsil', 'taluk',
  'taluka', 'taluq', 'upazila', 'huyen', 'division', 'province', 'provincia', 'territoire', 'territory', 'municipality',
  'corporation', 'okrug', 'oblast', 'lungsod', 'dakbayan', 'faritani', 'piirkond', 'shaary', 'khot', 'ward',
])
/** Folded country names (countryInfo.txt), for entries qualified by a country ("Hyderabad i Pakistan"). */
const COUNTRY_NAMES = [...new Set([...countries.values()].map(fold))].filter((c) => c.length >= 4)
/**
 * Transliteration patterns (folded): Russian Дж / Дз and Polish / Hungarian dz(s) anywhere ("Dzhamshedpur",
 * "Godzhra", "Gaurigandzh", "Udzaina", "Tandzsavur"), Russian consonant + х for an aspirate at the start of a word
 * ("Bkhopal", "Tkhana", "Chkhatarpur") or at its end ("Deogarkh", "Meratkh", "Majmensingkh"), Greek Γκ / Ντ for g / d
 * ("Nkournkaon", "Ntaka"). The build checks that none of them matches a South Asian primary name; consonant + kh inside
 * a word does ("Satkhira", "Sindkhed Raja", "Mudkhed", "Gadkhol", "Pangkham"), so that case is RUSSIAN_KH, per place.
 */
const TRANSLITERATION = [/dz/, /(^|[ -])(?:[bdgkpt]|ch)kh/, /[bcdfgjklmnpqrstvwxz]kh($|[ -])/, /(^|[ -])n[kt]/]
/** Lithuanian / Latvian nominative endings, when what precedes them is the place's own name ("Bhopalas", "Mumbajus"). */
const BALTIC_ENDINGS = ['as', 'is', 'us', 'ys']
/**
 * Russian х written "kh" after a consonant ("Ludkhijana", "Gandkhidkham", "Vardkha", "Lakkhnau"): noise when the name
 * with "kh" read as "h" is within the search's edit budget of the place's own name or another Latin alternate name.
 */
const RUSSIAN_KH = /[bcdfgjklmnpqrstvwxz]kh/
/** A folded name without spaces and hyphens, for comparing "Toba-Tek-Singkh" with "toba tek singh". */
const squash = (k) => k.replace(/[ -]/g, '')

/** Why a word pattern marks the folded name `folded` as noise, or null. */
function patternNoise(folded) {
  if (TRANSLITERATION.some((re) => re.test(folded))) return 'transliteration'
  if (folded.split(/[ -]+/).some((w) => DESCRIPTIVE_WORDS.has(w))) return 'descriptive word'
  if (COUNTRY_NAMES.some((c) => folded.endsWith(` ${c}`))) return 'qualifier'
  return null
}

/**
 * Why a GeoNames alternate name of a place is noise (plan E16 item 1), or null to keep it: it must be Latin-script,
 * 4+ characters, at most 3 words, capitalised, not an all-capitals code (IATA / ICAO), and free of transliteration
 * noise. GeoNames' lower-case Latin entries ("bmbyy", "mumba'i") and apostrophe forms ("Kal'kutta") are machine or
 * Cyrillic transliterations, "Chennai - cennai" pairs a name with one, a name whose folded form keeps non-ASCII
 * letters ("Kəlkətə") can never match a folded ASCII query, and a run of spaces ("Feni  Bangladesh") is a data error.
 * `ownKeys`: the place's folded primary names and other Latin alternate names, for the Baltic and RUSSIAN_KH tests; `region`:
 * its folded admin1 name, which qualifies an entry when it has two or more words ("Indore Madhya Pradesh").
 */
function noiseReason(name, ownKeys = [], region = '') {
  if (/\s{2,}/.test(name)) return 'format'
  const s = name.trim()
  if (s.length < 4) return 'format'
  if (!/^[\p{Script=Latin}\p{M} .-]+$/u.test(s)) return 'format'
  if (!/^\p{Lu}/u.test(s) || s === s.toUpperCase()) return 'format'
  if (s.includes(' - ') || s.split(' ').length > 3) return 'format'
  const f = fold(s)
  if (!/^[a-z][a-z .-]*$/.test(f)) return 'format'
  const p = patternNoise(f)
  if (p) return p
  if (region.includes(' ') && f.endsWith(` ${region}`)) return 'qualifier'
  for (const end of BALTIC_ENDINGS) {
    if (!f.endsWith(end)) continue
    const stem = f.slice(0, -end.length)
    const me = maxEdits(stem.length)
    if (ownKeys.some((k) => k !== f && editDistance(stem, k, me) <= me)) return 'transliteration'
  }
  if (RUSSIAN_KH.test(f)) {
    const h = squash(f.replace(/kh/g, 'h'))
    const me = maxEdits(h.length)
    if (ownKeys.some((k) => k !== f && editDistance(h, squash(k), me) <= me)) return 'transliteration'
  }
  return null
}

// ---- Curated table ----

const curated = JSON.parse(readFileSync(resolve('scripts/geo-aliases.json'), 'utf8'))
const cite = (what, source) => {
  if (!(source in curated.sources)) throw new Error(`geo-aliases.json: ${what}: unknown source "${source}"`)
}
const curatedById = new Map()
for (const c of curated.aliases) {
  cite(c.alias, c.source)
  if (noiseReason(c.alias)) throw new Error(`geo-aliases.json: ${c.alias}: fails the alias rules (${noiseReason(c.alias)})`)
  const list = curatedById.get(c.geonameId) ?? []
  list.push(c)
  curatedById.set(c.geonameId, list)
}
const excludeById = new Map()
for (const x of curated.exclude) {
  cite(`exclude ${x.alias}`, x.source)
  const list = excludeById.get(x.geonameId) ?? []
  list.push(x)
  excludeById.set(x.geonameId, list)
}
const districts = new Map(curated.districts.map((d) => [d.geonameId, d]))
const drift = (what, c, name, cc, i) => {
  if (c.name !== name || c.cc !== cc) throw new Error(`geo-aliases.json: ${what}: GeoNames ${i} is now "${name}" (${cc}), not "${c.name}" (${c.cc})`)
}

// ---- Rows ----

/**
 * A placeholder 0 (below) is one the terrain model contradicts by at least this many metres. 30 m covers the terrain
 * model's own error (SRTM's absolute height error is under 16 m at 90%: Farr et al. 2007, Rev. Geophys. 45, RG2004)
 * and its reading of roofs and canopy over a city at sea level (New Orleans and Praia read 18 m). In cities15000 the
 * 29 explicit zeros have dem values from -18 to 18, then 47 and above, with nothing between: 30 m separates them.
 */
const PLACEHOLDER_ZERO_M = 30

/**
 * A row's elevation in metres, or null when GeoNames gives none (astro-core §4.1 PL-3: the engine reads null as 0 m,
 * and the app says "unknown" instead of claiming sea level). GeoNames has two columns: `elevation` (often empty) and
 * `dem`, its terrain model's height (-9999 where the model has no data). The elevation column is used when given,
 * else the terrain model. An elevation column of exactly 0 that the terrain model puts 30 m or more away is a
 * placeholder, not a height, and the terrain model is used instead: Chagni, Ethiopia (0 against 1637 m), Shahrak-e Qods
 * (0 against 1465 m), Alvand (1243), Józsefváros (110), Bukit Bintang, Kuala Lumpur (56) and Loboc (47). A 0 the
 * terrain model agrees with to within 30 m is kept, 23 rows from Bandar Sunway (dem -18) and Ypenburg (-4) to New
 * Orleans and Praia (18; New Orleans lies at about -2 to +6 m). Neither column: null (Tromsø, Maracaibo, Monaco).
 * Changed 2026-12-09: the unknown case was written as 0 until then; the placeholder bound was 100 m, which kept Bukit
 * Bintang and Loboc at 0.
 */
function elevationOfRow(elev, dem) {
  const d = dem === '' ? Number.NaN : Number(dem)
  const terrain = Number.isFinite(d) && d > -1000 ? d : null
  const e = elev === '' ? Number.NaN : Number(elev)
  if (Number.isFinite(e) && e > -1000) {
    if (e === 0 && terrain !== null && Math.abs(terrain) >= PLACEHOLDER_ZERO_M) return terrain
    return e
  }
  return terrain
}

const out = []
const seen = new Set()
/** Per row with alternate names: its GeoNames alternate names (column 4, split). */
const alternatesOf = new Map()
for (const line of read('cities15000.txt').split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  const [id, name, ascii, alternates, lat, lon, , , cc, , a1, , , , pop, elev, dem, tz] = f
  const i = Number(id)
  const row = {
    i,
    cc,
    n: name,
    a: ascii,
    r: admin1.get(`${cc}.${a1}`) ?? '',
    c: countries.get(cc) ?? cc,
    lat: Number(lat),
    lon: Number(lon),
    tz,
    p: Number(pop),
    e: elevationOfRow(elev, dem),
  }
  const own = new Set([fold(name), fold(ascii)])
  const cur = curatedById.get(i) ?? []
  for (const c of cur) {
    drift(c.alias, c, name, cc, i)
    if (own.has(fold(c.alias))) throw new Error(`geo-aliases.json: ${c.alias}: same as the primary name of GeoNames ${i}`)
    own.add(fold(c.alias))
    seen.add(c)
  }
  if (cur.length > 0) row.ca = cur.map((c) => c.alias)
  if (ALIAS_COUNTRIES.has(cc)) alternatesOf.set(row, alternates.split(',').map((s) => s.trim()).filter((s) => s.length > 0))
  const d = districts.get(i)
  if (d) {
    drift(`district ${i}`, d, name, cc, i)
    row.ds = 1
    seen.add(d)
  }
  out.push(row)
}

// ---- GeoNames alternate names ----

// Self-check: no transliteration or descriptive-word pattern of the noise filter matches a real South Asian place name.
// (The country-qualifier pattern does match one: GeoNames' primary name "Kurkali Sindh Pakistan" is so qualified.)
for (const row of alternatesOf.keys()) {
  for (const key of new Set([fold(row.n), fold(row.a)])) {
    const p = patternNoise(key)
    if (p && p !== 'qualifier') throw new Error(`build-geo: the ${p} filter matches the primary name "${key}" (GeoNames ${row.i}); narrow it`)
  }
}

/**
 * Whether the search finds `row` from the folded query `q` at all, through its own names (primary names in tiers 0–4,
 * curated aliases in tiers 0–3): the search over this place alone, where the fuzzy tier always runs. Rows have no
 * `al` until step 4.
 */
const reaches = (row, q) => new PlaceIndex([row]).search(q, 1).length > 0

const removed = { format: 0, transliteration: 0, 'descriptive word': 0, qualifier: 0, excluded: 0, shared: 0, redundant: 0 }

// 1-2. Noise, then the curated exclusions.
const usedExcludes = new Set()
/** Per row: its alternate names that pass the noise filter and are not excluded, as written and folded. */
const candidates = new Map()
for (const [row, alternates] of alternatesOf) {
  const own = new Set([fold(row.n), fold(row.a), ...(row.ca ?? []).map(fold)])
  const latin = alternates.map(fold).filter((k) => /^[a-z][a-z .-]*$/.test(k))
  const ownKeys = [...new Set([fold(row.n), fold(row.a), ...latin])]
  const excluded = new Map((excludeById.get(row.i) ?? []).map((x) => [fold(x.alias), x]))
  for (const x of excluded.values()) drift(`exclude ${x.alias}`, x, row.n, row.cc, row.i)
  const list = []
  for (const s of alternates) {
    const k = fold(s)
    if (own.has(k)) continue
    const noise = noiseReason(s, ownKeys, fold(row.r))
    if (noise) {
      removed[noise]++
      continue
    }
    own.add(k)
    const x = excluded.get(k)
    if (x) {
      removed.excluded++
      usedExcludes.add(x)
      continue
    }
    list.push({ s: s.trim(), k })
  }
  candidates.set(row, list)
}
for (const x of curated.exclude) {
  if (!usedExcludes.has(x)) {
    throw new Error(`geo-aliases.json: exclude ${x.alias} (GeoNames ${x.geonameId}): that record no longer lists it (or the noise filter drops it); delete the entry`)
  }
}

// 3. Spellings held by several places.
const curatedKeys = new Set(curated.aliases.map((c) => fold(c.alias)))
/** Folded alternate name → the rows holding it. */
const holders = new Map()
for (const [row, list] of candidates) {
  for (const { k } of list) {
    const rows = holders.get(k) ?? []
    rows.push(row)
    holders.set(k, rows)
  }
}
/** All rows bear the same primary name: the spelling renders that name ("Hajdarabad" for both Hyderabads). */
const sameName = (rows) => new Set(rows.map((r) => fold(r.a))).size === 1
/** Curated "shared" decisions: folded spelling → the entry that drops it from all its holders. */
const sharedDecided = new Map()
for (const x of curated.shared) {
  cite(`shared ${x.alias}`, x.source)
  sharedDecided.set(fold(x.alias), x)
}
const ambiguous = new Set()
const undecided = []
for (const [k, rows] of holders) {
  if (rows.length < 2 || curatedKeys.has(k) || sameName(rows)) continue
  const x = sharedDecided.get(k)
  const ids = rows.map((r) => r.i).sort((a, b) => a - b)
  if (x && JSON.stringify(x.holders.map((h) => h.geonameId).sort((a, b) => a - b)) === JSON.stringify(ids)) {
    for (const h of x.holders) {
      const r = rows.find((y) => y.i === h.geonameId)
      drift(`shared ${x.alias}`, h, r.n, r.cc, r.i)
    }
    ambiguous.add(k)
    sharedDecided.delete(k)
  } else {
    undecided.push([k, rows])
  }
}
if (undecided.length > 0) {
  const lines = undecided.map(([k, rows]) => `  ${k}: ${rows.map((r) => `${r.n} (${r.r}, ${r.cc}, GeoNames ${r.i}, population ${r.p})${reaches(r, k) ? ', reached by its own names' : ''}`).join(' | ')}`)
  throw new Error(
    'build-geo: GeoNames alternate names held by several places; decide each in scripts/geo-aliases.json ' +
      `("exclude" to take it off some holders, a curated alias to pick one, or "shared" with exactly these holders to drop it from all):\n${lines.join('\n')}`,
  )
}
for (const x of sharedDecided.values()) {
  throw new Error(`geo-aliases.json: shared ${x.alias}: no longer held by exactly the listed places (or the noise filter drops it); update or delete the entry`)
}

// 4. Redundant spellings: the search over every place, without the spelling, already gives (one of) its holders
// first. Several holders of one spelling (step 3: they bear one primary name, or the spelling is also a curated alias,
// whose place then comes first) are decided together: dropped from all when one of them comes first (they then rank
// as their name does), kept on all otherwise. What is left is the row's `al`.
const everyPlace = new PlaceIndex(out)
/** Folded spelling → whether it is redundant. */
const redundant = new Map()
/** Spellings whose holders the search finds, but not first: kept. */
let behind = 0
for (const [k, rows] of holders) {
  if (ambiguous.has(k)) continue
  // A spelling from which the search does not find any holder at all cannot give one first: kept without a search.
  if (!rows.some((r) => reaches(r, k))) continue
  // The first result does not depend on the limit: the fuzzy tier ranks last and, with limit 1, runs exactly when
  // tiers 0–3 find nothing.
  const first = everyPlace.search(k, 1)[0]
  const isRedundant = first !== undefined && rows.some((r) => r.i === first.geonameId)
  redundant.set(k, isRedundant)
  if (!isRedundant) behind++
}
/** --report: each redundant spelling, as the first holder writes it, with its holders. */
const report = { redundant: [] }
for (const [row, list] of candidates) {
  const al = []
  for (const { s, k } of list) {
    if (ambiguous.has(k)) removed.shared++
    else if (redundant.get(k) === true) {
      removed.redundant++
      if (holders.get(k)[0] === row) report.redundant.push({ alias: s, holders: holders.get(k).map((r) => r.i) })
    } else al.push(s)
  }
  if (al.length > 0) row.al = al
}

for (const c of [...curated.aliases, ...curated.districts]) {
  if (!seen.has(c)) throw new Error(`geo-aliases.json: GeoNames ${c.geonameId} (${c.name}) is not in cities15000.txt`)
}
out.sort((x, y) => y.p - x.p || x.i - y.i)
const json = JSON.stringify(out)
writeFileSync(resolve(dir, 'places.json'), json)

const sha = (file) => createHash('sha256').update(readFileSync(resolve(dir, file))).digest('hex')
const alCount = out.reduce((s, r) => s + (r.al?.length ?? 0), 0)
const shared = new Map()
for (const r of out) for (const a of r.al ?? []) shared.set(fold(a), (shared.get(fold(a)) ?? 0) + 1)
console.log(
  `wrote ${out.length} places · ${curated.aliases.length} curated aliases on ${out.filter((r) => r.ca).length} places · ` +
    `${alCount} GeoNames alternate names on ${out.filter((r) => r.al).length} places · ${(Buffer.byteLength(json) / 1e6).toFixed(2)} MB`,
)
console.log(`  GeoNames alternate names removed: ${Object.entries(removed).map(([k, v]) => `${k} ${v}`).join(', ')}`)
console.log(`  kept although the search finds their place without them, because it gives another place first: ${behind} spellings`)
console.log(`  held by several places: ${[...shared.values()].filter((n) => n > 1).length} (each a curated alias too, or a rendering of its holders' common name)`)
if (reportPath) writeFileSync(reportPath, `${JSON.stringify(report)}\n`)
if (args.includes('--verbose')) {
  for (const k of [...ambiguous].sort()) console.log(`  shared, dropped: ${k}: ${(holders.get(k) ?? []).map((r) => `${r.n} (${r.cc})${reaches(r, k) ? ' reached' : ''}`).join(' | ')}`)
}
for (const file of ['cities15000.txt', 'admin1CodesASCII.txt', 'countryInfo.txt']) console.log(`  sha256 ${sha(file)}  ${file}`)
