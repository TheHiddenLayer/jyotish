/** Parsed §B12.2 full-chart vectors (V1–V5) of docs/spec/strength.md, read verbatim from the spec. */
import type { PlanetId, SevenPlanetId } from '@shared/types'
import type { StrengthInput } from '@engine/shadbala'
import { norm } from '@engine/math'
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

export function chartVector(id: 'V1' | 'V2' | 'V3' | 'V4' | 'V5'): ChartVector {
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
    if (bm !== null && bm[1] === id && bm[2] !== undefined) bhava = { cls: bm[2], table: tableAfter(line, 0) }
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
    components: tableAfter(marker, 1),
    saptavargaByVarga: sv,
    bhava,
  }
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
    sunrise: v.sunrise,
    sunset: v.sunset,
    nextSunrise: v.nextSunrise,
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
