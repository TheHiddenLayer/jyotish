/** Parsed §B12.2 full-chart vectors (V1–V5) of docs/spec/strength.md, read verbatim from the spec. */
import type { PlanetId, SevenPlanetId, StarPlanetId, VedicDay, YuddhaPair } from '@shared/types'
import { STAR_PLANET_IDS } from '@shared/types'
import { VARA_LORDS } from '@shared/constants'
import type { StrengthInput } from '@engine/shadbala'
import { norm, signedDiff, varaOfSunrise } from '@engine/math'
import { c, lineIndex, num, rowOf, SEVEN, SPEC_LINES, tableAfter, type MdTable } from './md'

export interface ChartVector {
  id: string
  lat: number
  lon: number
  jdUt: number
  ayanamsa: number
  asc: number
  mc: number
  sunrise: number
  sunset: number
  nextSunrise: number
  hourAngle: number
  planets: Record<SevenPlanetId, { sid: number; trop: number; lat: number }>
  rahu: number
  derived: {
    nature: Record<SevenPlanetId, number>
    tribhaga: { period: 'day' | 'night'; part: number }
    abda: string
    masa: string
    vara: string
    hora: string
    horaIndex: number
    yuddha: { victor: string; loser: string; amount: number } | null
  }
  components: MdTable
  saptavargaByVarga: Record<SevenPlanetId, number[]>
  bhava: { cls: string; table: MdTable } | null
}

function triple(s: string): number[] {
  return s.split('/').map((x) => num(x))
}

/** One row of the §B12.2 "Stale cells after E7b" table: a printed cell and its value under the E7b defaults. */
export interface StaleCell {
  chart: string
  row: string
  planet: string
  printed: string
  after: string
}

/** The §B12.2 "Changed cells" table (strength.md), verbatim. */
export function staleCells(): StaleCell[] {
  return tableAfter('Changed cells (DEFAULT settings after E7b').rows.map((r) => ({ chart: c(r, 0), row: c(r, 1), planet: c(r, 2), printed: c(r, 3), after: c(r, 4) }))
}

/** One row of the §B12.2 "Changed Bhava-bala cells" table: bhava number and column name of the Bhava-bala table. */
export interface StaleBhavaCell {
  chart: string
  bhava: string
  column: string
  printed: string
  after: string
}

/** The §B12.2 "Changed Bhava-bala cells" table (strength.md), verbatim. */
export function staleBhavaCells(): StaleBhavaCell[] {
  return tableAfter('Changed Bhava-bala cells (DEFAULT settings after E7b').rows.map((r) => ({
    chart: c(r, 0),
    bhava: c(r, 1),
    column: c(r, 2),
    printed: c(r, 3),
    after: c(r, 4),
  }))
}

/**
 * Which printed cells a test replaces (§B12.2): 'default' replaces every changed cell (the DEFAULT settings after E7b);
 * 'byNature' (a test pinned to the pre-E7b `moonMode`) replaces only the Ishta and Kashta rows, and no Bhava-bala cell.
 */
export type VectorCells = 'default' | 'byNature'

/**
 * The component table with the E7b changed cells applied. Each replaced cell must read exactly the "Printed" value,
 * so a mis-transcribed row in the stale table fails loudly instead of overriding the wrong cell.
 */
function withStaleCells(id: string, t: MdTable, cells: VectorCells): MdTable {
  const rows = t.rows.map((r) => [...r])
  for (const s of staleCells()) {
    if (s.chart !== id) continue
    const r = rows.find((x) => x[0] === s.row)
    const col = t.header.indexOf(s.planet)
    if (r === undefined || col < 0) throw new Error(`stale cell ${id} ${s.row} ${s.planet}: no such cell`)
    if (r[col] !== s.printed) throw new Error(`stale cell ${id} ${s.row} ${s.planet}: printed ${r[col] ?? ''}, table says ${s.printed}`)
    if (cells === 'default' || s.row === 'ishta' || s.row === 'kashta') r[col] = s.after
  }
  return { header: t.header, rows }
}

/** The Bhava-bala table with the changed Bhava-bala cells applied (checked against "Printed" first, as above). */
function withStaleBhavaCells(id: string, t: MdTable, cells: VectorCells): MdTable {
  const rows = t.rows.map((r) => [...r])
  for (const s of staleBhavaCells()) {
    if (s.chart !== id) continue
    const r = rows.find((x) => x[0] === s.bhava)
    const col = t.header.indexOf(s.column)
    if (r === undefined || col < 0) throw new Error(`stale bhava cell ${id} ${s.bhava} ${s.column}: no such cell`)
    if (r[col] !== s.printed) throw new Error(`stale bhava cell ${id} ${s.bhava} ${s.column}: printed ${r[col] ?? ''}, table says ${s.printed}`)
    if (cells === 'default') r[col] = s.after
  }
  return { header: t.header, rows }
}

export function chartVector(id: 'V1' | 'V2' | 'V3' | 'V4' | 'V5', cells: VectorCells = 'default'): ChartVector {
  const start = lineIndex(`#### ${id} `)
  const head = SPEC_LINES[start] ?? ''
  const m = head.match(/lat (-?[\d.]+), lon (-?[\d.]+)/)
  if (m === null || m[1] === undefined || m[2] === undefined) throw new Error(head)
  const marker = `#### ${id} `
  const inp = tableAfter(marker, 0)
  const q = (k: string): string => c(rowOf(inp, k), 1)
  const [sunrise, sunset, nextSunrise] = triple(q('sunrise / sunset / next sunrise (JD_UT)'))
  const planets = {} as ChartVector['planets']
  for (const p of SEVEN) {
    const [sid, trop, lat] = triple(q(`${p} sid / trop / lat`))
    if (sid === undefined || trop === undefined || lat === undefined) throw new Error(p)
    planets[p] = { sid, trop, lat }
  }

  const dLine = SPEC_LINES[lineIndex('Derived:', start)] ?? ''
  const nature = {} as Record<SevenPlanetId, number>
  for (const p of SEVEN) {
    const mm = dLine.match(new RegExp(`${p} ([+-]1)`))
    if (mm === null || mm[1] === undefined) throw new Error(`nature ${p}`)
    nature[p] = Number(mm[1])
  }
  const tri = dLine.match(/tribhaga part \('(day|night)', (\d)\)/)
  const lord = (k: string): string => (dLine.match(new RegExp(`${k} (\\w\\w)`)) ?? [])[1] ?? ''
  const horaM = dLine.match(/hora (\w\w) \(index (\d+)\)/)
  const war = dLine.match(/yuddha (\w\w) beats (\w\w) by (\d+\.\d+)/)
  if (tri === null || horaM === null) throw new Error(dLine)

  const svLine = SPEC_LINES[lineIndex('Saptavargaja per varga', start)] ?? ''
  const sv = {} as Record<SevenPlanetId, number[]>
  for (const p of SEVEN) {
    const mm = svLine.match(new RegExp(`${p} ([\\d,]+)`))
    if (mm === null || mm[1] === undefined) throw new Error(`sv ${p}`)
    sv[p] = mm[1].split(',').map(Number)
  }

  let bhava: ChartVector['bhava'] = null
  const next = id === 'V5' ? SPEC_LINES.length : lineIndex('#### V', start + 1)
  for (let i = start; i < next; i++) {
    const line = SPEC_LINES[i] ?? ''
    const bm = line.match(/^Bhava bala \((V\d); birth-time class = (\w+);/)
    if (bm !== null && bm[1] === id && bm[2] !== undefined) bhava = { cls: bm[2], table: withStaleBhavaCells(id, tableAfter(line, 0), cells) }
  }

  return {
    id,
    lat: Number(m[1]),
    lon: Number(m[2]),
    jdUt: num(q('JD_UT')),
    ayanamsa: num(q('ayanamsa')),
    asc: num(q('Asc (sid)')),
    mc: num(q('MC (sid)')),
    sunrise: sunrise ?? NaN,
    sunset: sunset ?? NaN,
    nextSunrise: nextSunrise ?? NaN,
    hourAngle: num(q('Sun hour angle H (deg, + west)')),
    planets,
    rahu: num(q('Rahu (true node, sid)')),
    derived: {
      nature,
      tribhaga: { period: tri[1] as 'day' | 'night', part: Number(tri[2]) },
      abda: lord('abda'),
      masa: lord('masa'),
      vara: lord('vara'),
      hora: horaM[1] ?? '',
      horaIndex: Number(horaM[2]),
      yuddha: war === null ? null : { victor: war[1] ?? '', loser: war[2] ?? '', amount: Number(war[3]) },
    },
    components: withStaleCells(id, tableAfter(marker, 1), cells),
    saptavargaByVarga: sv,
    bhava,
  }
}

/**
 * A VedicDay (the `vedicDayAt` contract, astro-core §6.4.3) from explicit events. The vara is the weekday of the sunrise
 * by the engine's `varaOfSunrise` (astro-core §6.2), present whenever the sunrise is. Flags, `dayNight` and `missing`
 * follow the contract: dayParts iff a sunset (sunrise < sunset < end); night iff a sunset and a next sunrise; no
 * sunrise means no day at all (`missing = ['sunrise']`), else `missing` = the null members of [sunset, nextSunrise].
 */
export function vedicDayOf(t: number, sunrise: number | null, sunset: number | null, nextSunrise: number | null, lonEast: number): VedicDay {
  if (sunrise === null) {
    return {
      sunrise: null,
      sunset: null,
      nextSunrise: null,
      vara: null,
      dayNight: null,
      flags: { dayParts: false, ishta: false, night: false },
      missing: ['sunrise'],
    }
  }
  const end = nextSunrise ?? sunrise + 1
  const ss = sunset !== null && sunrise < sunset && sunset < end ? sunset : null
  const dayParts = ss !== null
  const night = ss !== null && nextSunrise !== null
  const index = varaOfSunrise(sunrise, lonEast, 0)
  const lord = VARA_LORDS[index]
  if (lord === undefined) throw new RangeError(`weekday ${index}`)
  const missing: VedicDay['missing'] = []
  if (ss === null) missing.push('sunset')
  if (nextSunrise === null) missing.push('nextSunrise')
  return {
    sunrise,
    sunset: ss,
    nextSunrise,
    vara: { index, lord },
    dayNight: dayParts && t < ss ? 'day' : night && t >= ss ? 'night' : null,
    flags: { dayParts, ishta: sunrise <= t && t < end, night },
    missing,
  }
}

/**
 * The war of a §B12.2 vector as a `DignityResult.yuddha` pair (strength §B3.6: an input of the strength unit), from the
 * spec's derived row ("yuddha X beats Y") and the printed latitudes; the DEFAULT rule `northernLatitude` decided it.
 */
export function vectorWars(v: ChartVector): YuddhaPair[] {
  const w = v.derived.yuddha
  if (w === null) return []
  const victor = w.victor as StarPlanetId
  const loser = w.loser as StarPlanetId
  // `a` before `b` in STAR order (Ma, Me, Ju, Ve, Sa), as DignityResult.yuddha lists them
  const [a, b] = STAR_PLANET_IDS.indexOf(victor) < STAR_PLANET_IDS.indexOf(loser) ? [victor, loser] : [loser, victor]
  return [
    {
      a,
      b,
      separationDeg: Math.abs(signedDiff(v.planets[a].sid, v.planets[b].sid)),
      latA: v.planets[a].lat,
      latB: v.planets[b].lat,
      magA: null,
      magB: null,
      winner: victor,
      loser,
      rule: 'northernLatitude',
    },
  ]
}

/** Pure-layer StrengthInput from the vector's printed inputs (jdTt supplied by the caller, e.g. via SE ΔT). */
export function inputFromVector(v: ChartVector, jdTt: number, obliquity = 23.44): StrengthInput {
  const planets = {} as Record<PlanetId, { lon: number; lat: number; tropicalLon: number }>
  for (const p of SEVEN) planets[p] = { lon: v.planets[p].sid, lat: v.planets[p].lat, tropicalLon: v.planets[p].trop }
  planets.Ra = { lon: v.rahu, lat: 0, tropicalLon: norm(v.rahu + v.ayanamsa) }
  planets.Ke = { lon: norm(v.rahu + 180), lat: 0, tropicalLon: norm(v.rahu + 180 + v.ayanamsa) }
  return {
    jdUt: v.jdUt,
    jdTt,
    geo: { lat: v.lat, lon: v.lon },
    planets,
    asc: v.asc,
    mc: v.mc,
    sunHourAngle: v.hourAngle,
    obliquity,
    day: vedicDayOf(v.jdUt, v.sunrise, v.sunset, v.nextSunrise, v.lon),
    yuddha: vectorWars(v),
  }
}

/** Component rows of the §B12.2 tables and the ShadbalaPlanet field each maps to. */
export const COMPONENT_FIELDS: readonly (readonly [string, string])[] = [
  ['uchcha', 'uchcha'],
  ['saptavargaja', 'saptavargaja'],
  ['ojayugma', 'ojayugma'],
  ['kendradi', 'kendradi'],
  ['drekkana', 'drekkana'],
  ['sthana', 'sthana'],
  ['dig', 'dig'],
  ['natonnata', 'natonnata'],
  ['paksha', 'paksha'],
  ['tribhaga', 'tribhaga'],
  ['abda', 'abda'],
  ['masa', 'masa'],
  ['vara', 'vara'],
  ['hora', 'hora'],
  ['ayana', 'ayana'],
  ['yuddha', 'yuddha'],
  ['kala', 'kala'],
  ['cheshta', 'cheshta'],
  ['naisargika', 'naisargika'],
  ['drik', 'drik'],
  ['total', 'total'],
  ['rupas', 'rupas'],
  ['ratio', 'ratio'],
  ['ishta', 'ishta'],
  ['kashta', 'kashta'],
]
