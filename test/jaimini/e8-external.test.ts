/**
 * Every external vector of test/fixtures/external/E8.json (jaimini-misc §6.2, §7.4, §8.7, §9.3, §9.4): kārakāṃśa and
 * varga ārūḍhas from the Jagannatha Hora printouts in PVR's textbook, the Kerala ghaṭikā table and its worked
 * examples (Phaladīpikā, Prasna Mārga, Bhavan notes), Gulika/Māndi from a Jagannatha Hora calculator page and from
 * JHora printouts (Saptarishis 2023), polar availability against timeanddate.com's Tromsø tables, and the Vedic
 * weekday of the upagrahas at Vorkuta from the JPL Horizons instants recorded in E5.json (E5-VD-13). None of the
 * expected values was produced by this repository's code; the fixture's `script` blocks are not used as expected
 * values. Each vector is read from the fixture and asserted with the tolerance the fixture states.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, DeepPartial, GeoPosition, KarakaCode, PlanetId, VargaChart, VargaKey } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { bodyPositions, initEphemeris, lagnaAndMc, sweDeltaTSeconds, sweJulday } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import { computeVargas } from '@engine/vargas'
import { vedicDayAt } from '@engine/vedicDay'
import {
  KERALA_GHATI_DAY,
  KERALA_GHATI_NIGHT,
  TIME_UPAGRAHA_KEYS,
  charaKarakas,
  computeKarakas,
  computeSpecialLagnas,
  computeUpagrahas,
  upagrahaInstant,
  vargaArudhaSet,
  type UpagrahaDay,
} from '@engine/jaimini'
import { arcsec, sg } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

interface Vector {
  id: string
  kind: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: Record<string, unknown>
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E8.json'), 'utf8')) as {
  package: string
  vectors: Vector[]
  informational: { id: string; assert: boolean }[]
}
const ALL_IDS = FIXTURE.vectors.map((v) => v.id)
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E8.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>

const DEF = mergeCalcSettings({})
const PIDS: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

// ---------------------------------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------------------------------

type D1 = Partial<Record<PlanetId | 'Asc', number>>

/** The printed D1 table: `{ Su: { printed, deg }, … }` → degrees. */
function d1Of(v: Vector): D1 {
  const out: D1 = {}
  for (const [k, x] of Object.entries(rec(v.input.d1))) out[k as PlanetId | 'Asc'] = Number(rec(x).deg)
  return out
}

/** Every single-point shift the fixture says was checked: −0.5′, +0.5′ and +0.99′ of any one printed longitude. */
function shifts(d1: D1): { label: string; d1: D1 }[] {
  const out = [{ label: 'as printed', d1 }]
  for (const k of Object.keys(d1) as (keyof D1)[]) {
    for (const m of [-0.5, 0.5, 0.99]) out.push({ label: `${k} ${m > 0 ? '+' : ''}${m}′`, d1: { ...d1, [k]: (d1[k] ?? NaN) + m / 60 } })
  }
  return out
}

const planetLons = (d1: D1): Partial<Record<PlanetId, number>> => {
  const out: Partial<Record<PlanetId, number>> = {}
  for (const p of PIDS) if (d1[p] !== undefined) out[p] = d1[p]
  return out
}

/** Flat dotted patch (`{"core.sunrise.definition": "…"}`) → nested DeepPartial. */
function patchOf(flat: Record<string, unknown>): DeepPartial<CalcSettings> {
  const out: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(flat)) {
    const keys = path.split('.')
    let node = out
    keys.slice(0, -1).forEach((k) => {
      node[k] = node[k] ?? {}
      node = node[k] as Record<string, unknown>
    })
    node[keys[keys.length - 1] ?? ''] = value
  }
  return out as DeepPartial<CalcSettings>
}

/** UTC offsets (hours) of the zones used by E8.json at the vectors' dates (no DST in any of them; checked below). */
const TZ_OFFSET: Readonly<Record<string, number>> = { 'Asia/Kolkata': 5.5, 'Europe/Oslo': 1, 'Europe/Moscow': 3 }

/** "YYYY-MM-DDTHH:MM:SS" local → JD UT. */
function jdOfLocal(dateTime: string, tz: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(dateTime)
  const off = TZ_OFFSET[tz]
  if (m === null || off === undefined) throw new Error(`bad local time ${dateTime} ${tz}`)
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number]
  return sweJulday(y, mo, d, h + mi / 60 + s / 3600 - off)
}

/** Local clock seconds-of-day of a JD UT. */
const clockSec = (jdUt: number, tzHours: number): number => {
  const x = jdUt + 0.5 + tzHours / 24
  return (x - Math.floor(x)) * 86400
}
const hmsSec = (s: string): number => {
  const [h, m, sec] = s.split(':').map(Number)
  return (h ?? NaN) * 3600 + (m ?? NaN) * 60 + (sec ?? NaN)
}
function expectClock(jdUt: number | null | undefined, tzHours: number, printed: unknown, tolSec: number): void {
  expect(jdUt).toEqual(expect.any(Number))
  const d = Math.abs(clockSec(jdUt ?? NaN, tzHours) - hmsSec(String(printed)))
  expect(Math.min(d, 86400 - d)).toBeLessThanOrEqual(tolSec)
}

const SIGN_NAME: Readonly<Record<string, string>> = {
  Aries: 'Ar',
  Taurus: 'Ta',
  Gemini: 'Ge',
  Cancer: 'Cn',
  Leo: 'Le',
  Virgo: 'Vi',
  Libra: 'Li',
  Scorpio: 'Sc',
  Sagittarius: 'Sg',
  Capricorn: 'Cp',
  Aquarius: 'Aq',
  Pisces: 'Pi',
}
/** "2 Pi 28' 59.81\"" → degrees. */
function jhoraLon(s: unknown): number {
  const m = /^(\d+) ([A-Z][a-z]) (\d+)' ([\d.]+)"$/.exec(String(s))
  if (m === null) throw new Error(`bad JHora longitude ${String(s)}`)
  return sg(m[2] ?? '') * 30 + Number(m[1]) + Number(m[3]) / 60 + Number(m[4]) / 3600
}

function lonsAt(jdUt: number, geo: GeoPosition, s: CalcSettings): Record<PlanetId, number> {
  const b = bodyPositions(jdUt, geo, s)
  const out = {} as Record<PlanetId, number>
  for (const p of PIDS) out[p] = b[p].lon
  return out
}

it('the zone offsets used here hold at every E8 local time (Intl)', () => {
  const cases: [string, string][] = [
    ['1990-01-01T12:00:00', 'Asia/Kolkata'],
    ['2023-01-26T14:00:00', 'Asia/Kolkata'],
    ['2026-11-27T11:30:00', 'Europe/Oslo'],
    ['2026-12-07T12:00:00', 'Europe/Oslo'],
    ['2020-07-07T23:00:00', 'Europe/Moscow'],
    ['2020-07-07T23:30:00', 'Europe/Moscow'],
  ]
  for (const [dt, tz] of cases) {
    const ms = (jdOfLocal(dt, tz) - 2440587.5) * 86400000
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(Math.round(ms)))
    const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? ''
    expect(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`).toBe(dt)
  }
})

// ---------------------------------------------------------------------------------------------------
// Kārakāṃśa (§6.2)
// ---------------------------------------------------------------------------------------------------

describe('E8-KK kārakāṃśa', () => {
  it.each(['E8-KK-01', 'E8-KK-02', 'E8-KK-03', 'E8-KK-04'])('%s (printed longitudes; robust to the printout rounding)', (id) => {
    const v = vec(id)
    const want = rec(v.expected)
    const kk = rec(want.karakamsha)
    const published = rec(rec(FIXTURE.vectors.find((x) => x.id === id)).published)
    for (const { label, d1 } of shifts(d1Of(v))) {
      const r = charaKarakas(planetLons(d1), DEF)
      const ak = r.assignments.filter((a) => a.karaka === 'AK').map((a) => a.planet)
      expect(ak, label).toEqual(want.atmakaraka)
      expect(r.karakamsha?.candidates.map((c) => [c.planet, c.d9Sign]), label).toEqual(kk.candidates)
      expect(r.karakamsha?.ambiguous, label).toBe(kk.ambiguous)
      expect(r.karakamsha?.ruleId, label).toBe(kk.ruleId)
      // the printout's chara karaka of every graha (the smallest advancement gap is 14′, so no shift changes them)
      expect(r.byPlanet, label).toEqual(published.charaKarakas)
    }
    expect((kk.candidateSignNames as string[]).map(sg)).toEqual((kk.candidates as [string, number][]).map((c) => c[1]))
    expect(sg(String(published.navamsaSignOfAK))).toBe((kk.candidates as [string, number][])[0]?.[1])
  })

  it('E8-KK-06 (constructed AK tie): shared AK, AmK vacant, two candidates, one KARAKA_TIE warning', () => {
    const v = vec('E8-KK-06')
    const want = rec(v.expected)
    const lons = planetLons(d1Of(v))
    const r = charaKarakas(lons, DEF)
    const groups: Record<string, PlanetId[] | null> = {}
    for (const a of r.assignments) {
      const g = groups[a.karaka] ?? null
      groups[a.karaka] = a.planet === null ? g : [...(g ?? []), a.planet]
    }
    expect(groups).toEqual(want.assignments)
    const kk = rec(want.karakamsha)
    expect(r.karakamsha?.candidates.map((c) => [c.planet, c.d9Sign])).toEqual(kk.candidates)
    expect((kk.candidateSignNames as string[]).map(sg)).toEqual((kk.candidates as [string, number][]).map((c) => c[1]))
    expect(r.karakamsha?.ambiguous).toBe(kk.ambiguous)
    expect(r.karakamsha?.ruleId).toBe(kk.ruleId)
    // computeKarakas needs Ketu's longitude in its signature; Ketu never participates (§6.1), so any value will do
    const w: ChartWarning[] = []
    computeKarakas({ ...(lons as Record<PlanetId, number>), Ke: 165 }, DEF, w)
    expect(w.map((x) => ({ code: x.code, severity: x.severity, data: x.data }))).toEqual(want.warnings)
    expect(w.map((x) => x.data?.['karaka'] as KarakaCode)).toEqual(['AK'])
  })
})

// ---------------------------------------------------------------------------------------------------
// Varga ārūḍhas (§7.4)
// ---------------------------------------------------------------------------------------------------

function vargaCharts(d1: D1, s: CalcSettings): Partial<Record<VargaKey, VargaChart>> {
  const points: Partial<Record<PlanetId | 'As', number>> = { As: d1.Asc, ...planetLons(d1) }
  return computeVargas({ points, settings: s, warnings: [] }).charts
}

describe('E8-VA varga ārūḍhas (printed D1 longitudes; robust to the printout rounding)', () => {
  type Exp = {
    lagnaSign: number
    al?: number
    ul?: number
    ulHouse?: 2 | 12
    padas?: number[]
    coLords?: { scorpio?: [PlanetId, number]; aquarius?: [PlanetId, number] }
    notAsserted?: string[]
  }
  function check(chart: VargaChart, want: Exp, label: string, s: CalcSettings = DEF, skipCoLord?: 'scorpio'): void {
    const r = vargaArudhaSet(chart, s)
    expect(chart.lagnaSign, label).toBe(want.lagnaSign)
    if (want.al !== undefined) expect(r.al, label).toBe(want.al)
    if (want.ul !== undefined) expect(r.ul, label).toBe(want.ul)
    if (want.ulHouse !== undefined) expect(r.ulHouse, label).toBe(want.ulHouse)
    if (want.padas !== undefined) {
      const skip = new Set((want.notAsserted ?? []).map((a) => Number(a.slice(1))))
      want.padas.forEach((sign, i) => {
        if (!skip.has(i + 1)) expect(r.padas[i]?.sign, `${label} A${i + 1}`).toBe(sign)
      })
    }
    for (const k of ['scorpio', 'aquarius'] as const) {
      const c = want.coLords?.[k]
      if (c !== undefined && k !== skipCoLord) expect([r.coLords[k].lord, r.coLords[k].rule], `${label} ${k}`).toEqual(c)
    }
  }

  it.each(['E8-VA-01', 'E8-VA-02', 'E8-VA-03', 'E8-VA-05', 'E8-VA-06', 'E8-VA-07'])('%s', (id) => {
    const v = vec(id)
    const key = String(v.input.varga) as VargaKey
    const want = v.expected as unknown as Exp
    for (const { label, d1 } of shifts(d1Of(v))) {
      const chart = vargaCharts(d1, DEF)[key]
      if (chart === undefined) throw new Error(`${key} not charted`)
      // E8-VA-06: ME (6 Ge 40) sits on a navamsa boundary. Rule 2 for the Scorpio co-lord counts ME's aspect on MA
      // (Example 73), so that co-lord holds only with ME as printed; AL, UL and the Aquarius co-lord hold for every
      // shift (spec T-VA VA-06)
      const meShift = id === 'E8-VA-06' && label.startsWith('Me ')
      check(chart, want, `${id} ${key} ${label}`, DEF, meShift ? 'scorpio' : undefined)
    }
    // names given alongside the indices agree with them
    const e = rec(v.expected)
    if (e.alName !== undefined) expect(sg(String(e.alName))).toBe(want.al)
    if (e.ulName !== undefined) expect(sg(String(e.ulName))).toBe(want.ul)
    if (e.padaNames !== undefined) expect((e.padaNames as string[]).map(sg)).toEqual(want.padas)
  })

  it('E8-VA-04 (D4, D9, D10, D24 of one chart)', () => {
    const v = vec('E8-VA-04')
    const keys = v.input.varga as VargaKey[]
    for (const { label, d1 } of shifts(d1Of(v))) {
      const charts = vargaCharts(d1, DEF)
      for (const key of keys) {
        const chart = charts[key]
        if (chart === undefined) throw new Error(`${key} not charted`)
        check(chart, rec(v.expected)[key] as Exp, `${key} ${label}`)
      }
    }
  })

  it('T-VA VA-03 and VA-06 under parashariSingle (spec §13): AL Pi and AL Sc', () => {
    const single = mergeCalcSettings({ jaimini: { arudha: { coLord: 'parashariSingle' } } })
    for (const [id, al] of [
      ['E8-VA-03', 'Pi'],
      ['E8-VA-06', 'Sc'],
    ] as const) {
      const v = FIXTURE.vectors.find((x) => x.id === id) as Vector
      const chart = vargaCharts(d1Of(v), single)[String(v.input.varga) as VargaKey] as VargaChart
      expect(vargaArudhaSet(chart, single).al, id).toBe(sg(al))
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Gulika and Māndi (§9.3)
// ---------------------------------------------------------------------------------------------------

describe('E8-MD Gulika and Māndi', () => {
  // Synthetic days on a local clock: J0 is local midnight (the zone does not matter for these instants)
  const J0 = 2460000.5
  const at = (hms: string): number => J0 + hmsSec(hms) / 86400
  const KERALA = mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } })
  const GULIKA_END = mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'end' } } })
  const GULIKA_MID = mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'middle' } } })
  /** |instant − local clock| in milliseconds. */
  const msOff = (jd: number, hms: string): number => Math.abs(jd - at(hms)) * 86400000

  it('E8-MD-01 the table and its identity', () => {
    const want = vec('E8-MD-01').expected
    expect(KERALA_GHATI_DAY).toEqual(want.T_DAY)
    expect(KERALA_GHATI_NIGHT).toEqual(want.T_NIGHT)
    for (let w = 0; w < 7; w++) expect(KERALA_GHATI_NIGHT[w]).toBe(KERALA_GHATI_DAY[(w + 4) % 7])
  })

  it('E8-MD-02 Sunday of 32 ghaṭīs: 27.73 ghaṭīs after sunrise, 16:45:36', () => {
    const v = vec('E8-MD-02')
    const i = v.input
    expect(i.point).toBe('keralaGhatiTable')
    const day: UpagrahaDay = { sunrise: at(String(i.start)), sunset: at(String(i.end)), nextSunrise: at(String(i.start)) + 1, weekday: Number(i.weekday) }
    expect(((day.sunset - day.sunrise) * 1440) / 24).toBeCloseTo(Number(i.lengthGhati), 6) // JD resolution ~5e-10 d
    const r = upagrahaInstant(at('12:00:00'), day, 'mandi', KERALA)
    expect(r.night).toBe(i.night)
    const ghati = ((r.instantJdUt - day.sunrise) * 1440) / 24
    expect(Math.abs(ghati - Number(v.expected.published))).toBeLessThanOrEqual(0.005)
    expect(ghati).toBeCloseTo(Number(v.expected.ghatiAfterStart), 7)
    expect(msOff(r.instantJdUt, String(v.expected.instantLocal))).toBeLessThanOrEqual(1)
  })

  it('E8-MD-03 Saturday night of 34 ghaṭīs: 15.86 ghaṭīs (truncated) = 6 h 20 m 48 s after sunset', () => {
    const v = vec('E8-MD-03')
    const i = v.input
    const nightMin = Number(i.lengthGhati) * 24
    const sunset = at('18:00:00')
    const day: UpagrahaDay = { sunrise: at('06:00:00'), sunset, nextSunrise: sunset + nightMin / 1440, weekday: Number(i.weekday) }
    const r = upagrahaInstant(sunset + 0.1, day, 'mandi', KERALA)
    expect(r.night).toBe(true)
    const ghati = ((r.instantJdUt - sunset) * 1440) / 24
    expect(Math.floor(ghati * 100) / 100).toBe(Number(v.expected.published))
    expect(Math.abs(ghati - Number(v.expected.published))).toBeLessThanOrEqual(0.01)
    expect(ghati).toBeCloseTo(Number(v.expected.ghatiAfterStart), 7)
    const [h, m, s] = (String(v.expected.offsetAfterSunset).match(/\d+/g) ?? []).map(Number) as [number, number, number]
    expect(Math.abs((r.instantJdUt - sunset) * 86400 - (h * 3600 + m * 60 + s)) * 1000).toBeLessThanOrEqual(1)
  })

  it('E8-MD-04 Friday of 30 ghaṭīs: Māndi table 08:24:00 (6 ghaṭīs), Gulika end 09:00:00 (7½), start 07:30, middle 08:15', () => {
    const v = vec('E8-MD-04')
    const i = v.input
    const day: UpagrahaDay = { sunrise: at(String(i.start)), sunset: at(String(i.end)), nextSunrise: at(String(i.start)) + 1, weekday: Number(i.weekday) }
    const t = at('12:00:00')
    const want = rec(v.expected)
    const md = upagrahaInstant(t, day, 'mandi', KERALA)
    const mdWant = rec(want.mandi_keralaGhatiTable)
    expect(msOff(md.instantJdUt, String(mdWant.instantLocal))).toBeLessThanOrEqual(1)
    expect(((md.instantJdUt - day.sunrise) * 1440) / 24).toBeCloseTo(Number(mdWant.ghatiAfterStart), 7)
    expect(md.portion).toBe(mdWant.portion)
    const ge = upagrahaInstant(t, day, 'gulika', GULIKA_END)
    const geWant = rec(want.gulika_end)
    expect(msOff(ge.instantJdUt, String(geWant.instantLocal))).toBeLessThanOrEqual(1)
    expect(((ge.instantJdUt - day.sunrise) * 1440) / 24).toBeCloseTo(Number(geWant.ghatiAfterStart), 7)
    expect(ge.portion).toBe(geWant.portion)
    const derived = rec(want.derived_not_published)
    expect(msOff(upagrahaInstant(t, day, 'gulika', DEF).instantJdUt, String(derived.gulika_start))).toBeLessThanOrEqual(1)
    expect(msOff(upagrahaInstant(t, day, 'gulika', GULIKA_MID).instantJdUt, String(derived.middle))).toBeLessThanOrEqual(1)
    expect(msOff(upagrahaInstant(t, day, 'mandi', DEF).instantJdUt, String(derived.middle))).toBeLessThanOrEqual(1)
  })

  it('E8-MD-05 Mumbai Sunday (12 h 56 m day): Māndi table 17:32:32, Gulika start 16:02:00 (7th part)', () => {
    const v = vec('E8-MD-05')
    const i = v.input
    const day: UpagrahaDay = { sunrise: at(String(i.start)), sunset: at(String(i.end)), nextSunrise: at(String(i.start)) + 1, weekday: Number(i.weekday) }
    const t = at('12:00:00')
    const want = rec(v.expected)
    const md = upagrahaInstant(t, day, 'mandi', KERALA)
    expect(msOff(md.instantJdUt, String(rec(want.mandi_keralaGhatiTable).instantLocal))).toBeLessThanOrEqual(1)
    expect(Math.abs((md.instantJdUt - day.sunrise) * 86400 - hmsSec('11:12:32')) * 1000).toBeLessThanOrEqual(1)
    const g = upagrahaInstant(t, day, 'gulika', DEF)
    expect(msOff(g.instantJdUt, String(rec(want.gulika_start).instantLocal))).toBeLessThanOrEqual(1)
    expect(g.portion).toBe(rec(want.gulika_start).portion)
  })

  it('E8-MD-06 Chennai 1990-01-01 12:00 IST, defaults: sunrise, sunset, Saturn part, Gulika (start) and Māndi (middle)', () => {
    const v = vec('E8-MD-06')
    const i = v.input
    const tz = TZ_OFFSET[String(i.tz)] ?? NaN
    const geo = i.place as GeoPosition
    const jd = jdOfLocal(String(i.dateTime), String(i.tz))
    const want = rec(v.expected)
    const day = vedicDayAt(jd, geo, DEF)
    expectClock(day.sunrise, tz, want.sunriseLocal, 2)
    expectClock(day.sunset, tz, want.sunsetLocal, 2)
    const lons = lonsAt(jd, geo, DEF)
    const w: ChartWarning[] = []
    const r = computeUpagrahas(jd, geo, DEF, lons.Su, w)
    const part = rec(want.saturnPart)
    expect(r.gulika?.portion).toBe(part.portion)
    expect(r.mandi?.portion).toBe(part.portion)
    expect(r.gulika?.night).toBe(false)
    expectClock(r.gulika?.instantJdUt, tz, part.startLocal, 2)
    expectClock(r.mandi?.instantJdUt, tz, part.middleLocal, 2)
    expectClock(computeUpagrahas(jd, geo, GULIKA_END, lons.Su, []).gulika?.instantJdUt, tz, part.endLocal, 2)
    // the page truncates to the arcminute: |engine − (printed + 0.5′)| ≤ 1′
    for (const k of ['gulika', 'mandi'] as const) {
      const floorMin = Number(rec(want[k]).lonArcminFloor)
      expect(Math.abs((r[k]?.lon ?? NaN) * 60 - (floorMin + 0.5)), k).toBeLessThanOrEqual(1)
    }
    expect(r.gulikaEqualsMandi).toBe(want.gulikaEqualsMandi)
    expect(w.map((x) => x.code)).toEqual(['UPAGRAHA_CONVENTION'])
    // the printed names agree with the arcminute values
    expect(String(rec(want.gulika).printed).split(' ')[0]).toBe('Aries')
    expect(SIGN_NAME[String(rec(want.mandi).printed).split(' ')[0] ?? '']).toBe('Ar')
  })

  it.each(['E8-MD-07', 'E8-MD-08', 'E8-MD-09'])('%s Ahmedabad, JHora Gulika ±1′ (start, defaults)', (id) => {
    const v = vec(id)
    const i = v.input
    const place = rec(i.place)
    const geo: GeoPosition = { lat: Number(place.lat), lon: Number(place.lon), elevation: Number(place.elevation) }
    const jd = jdOfLocal(String(i.dateTime), String(i.tz))
    expect(i.settings).toBe('defaults')
    const r = computeUpagrahas(jd, geo, DEF, lonsAt(jd, geo, DEF).Su, [])
    const g = rec(rec(v.expected).gulika)
    expect(r.gulika?.night).toBe(g.night)
    expect(arcsec(r.gulika?.lon ?? NaN, jhoraLon(g.printed))).toBeLessThanOrEqual(60)
  })
})

// ---------------------------------------------------------------------------------------------------
// Polar availability (§8.7, §9.4)
// ---------------------------------------------------------------------------------------------------

describe('E8-PO polar availability (Tromsø, Vorkuta)', () => {
  type Want = { number?: string[]; null?: string[] }
  it.each(['E8-PO-01', 'E8-PO-02', 'E8-PO-03', 'E8-PO-04', 'E8-PO-05', 'E8-PO-06'])('%s', (id) => {
    const v = vec(id)
    const i = v.input
    const place = rec(i.place)
    const geo: GeoPosition = { lat: Number(place.lat), lon: Number(place.lon), elevation: Number(place.elevation) }
    const jd = jdOfLocal(String(i.dateTime), String(place.tz))
    const want = rec(v.expected)
    const patches = i.settings as Record<string, unknown>[]
    expect(patches.length).toBeGreaterThan(0)
    for (const patch of patches) {
      const s = mergeCalcSettings(patchOf(patch))
      const label = JSON.stringify(patch)
      const lons = lonsAt(jd, geo, s)
      const w: ChartWarning[] = []
      const sl = computeSpecialLagnas(jd, geo, s, lons, lagnaAndMc(jd, geo, s).lagna, w)
      const up = computeUpagrahas(jd, geo, s, lons.Su, w)
      const day = vedicDayAt(jd, geo, s)
      // "number" for a time-based upagraha means a defined TimeUpagraha (its longitude a number)
      const fields = (obj: Record<string, unknown>, spec: Want, what: string): void => {
        for (const k of spec.number ?? []) {
          const x = obj[k]
          const n = x !== null && typeof x === 'object' ? (x as Record<string, unknown>).lon : x
          expect(n, `${label} ${what}.${k}`).toEqual(expect.any(Number))
        }
        for (const k of spec.null ?? []) expect(obj[k], `${label} ${what}.${k}`).toBeNull()
      }
      fields(sl as unknown as Record<string, unknown>, rec(want.specialLagnas) as Want, 'specialLagnas')
      fields(up as unknown as Record<string, unknown>, rec(want.upagrahas) as Want, 'upagrahas')
      const wu = rec(want.upagrahas)
      if (wu.gulikaEqualsMandi !== undefined) expect(up.gulikaEqualsMandi, label).toBe(wu.gulikaEqualsMandi)
      if (wu.night !== undefined) for (const k of TIME_UPAGRAHA_KEYS) expect(up[k]?.night, `${label} ${k}`).toBe(wu.night)
      if (wu.saturnPortion !== undefined) {
        expect(up.gulika?.portion, label).toBe(wu.saturnPortion)
        expect(up.mandi?.portion, label).toBe(wu.saturnPortion)
      }
      if (want.vedicWeekday !== undefined) expect(day.vara?.index, label).toBe(want.vedicWeekday)
      if (want.dayBirth !== undefined) expect(day.dayNight === 'day', label).toBe(want.dayBirth)
      const vd = want.vedicDay === undefined ? undefined : rec(want.vedicDay)
      if (vd !== undefined) {
        expect(day.sunrise, label).toBe(vd.sunrise)
        expect(day.missing, label).toEqual(vd.missing)
      }
      // warnings: every listed one present exactly (code, severity, data); absent codes (or code + scope) absent
      const ws = rec(want.warnings)
      const got = w.map((x) => ({ code: x.code, severity: x.severity, data: x.data }))
      const present = (ws.present ?? []) as { code: string }[]
      for (const p of present) expect(got, label).toContainEqual(p)
      // nothing else of these codes: one SUNRISE_POLAR per listed scope, no extra
      for (const code of ['SUNRISE_POLAR', 'UPAGRAHA_CONVENTION']) {
        expect(got.filter((g) => g.code === code), `${label} ${code}`).toEqual(present.filter((p) => p.code === code))
      }
      for (const a of (ws.absent ?? []) as string[]) {
        const m = /^(\w+)(?: with data\.scope (\w+))?$/.exec(a)
        if (m === null) throw new Error(`unparsed absent ${a}`)
        const hit = w.filter((x) => x.code === m[1] && (m[2] === undefined || x.data?.['scope'] === m[2]))
        expect(hit, `${label} absent ${a}`).toEqual([])
      }
    }
  })
})

describe('E8-PO-05 Vorkuta: the upagrahas take the Vedic weekday (civil weekday + 1, astro-core §6.4.3 G6)', () => {
  // Tuesday 2020-07-07 23:30 MSK follows the 23:04 MSK sunrise that ends the midnight sun: Wednesday's Vedic day.
  const v = vec('E8-PO-05')
  const place = rec(v.input.place)
  const geo: GeoPosition = { lat: Number(place.lat), lon: Number(place.lon), elevation: Number(place.elevation) }
  const tz = TZ_OFFSET[String(place.tz)] ?? NaN
  const jd = jdOfLocal(String(v.input.dateTime), String(place.tz))
  const want = rec(v.expected)
  const inst = rec(want.instants)
  const portions = rec(inst.portions)
  const jdUt = rec(inst.jdUt)
  const TOL_DAYS = 60 / 86400 // the fixture's 60 s: JPL topocentric airless vs SE geocentric hinduGeometric

  it('the civil weekday is Tuesday and the Vedic day is Wednesday', () => {
    const [y, m, d] = String(v.input.dateTime).slice(0, 10).split('-').map(Number) as [number, number, number]
    expect(new Date(Date.UTC(y, m - 1, d)).getUTCDay()).toBe(want.civilWeekday)
    expect(vedicDayAt(jd, geo, DEF).vara?.index).toBe(want.vedicWeekday)
  })

  const check = (label: string, up: ReturnType<typeof computeUpagrahas>, elapsedMinutes: number | null): void => {
    for (const k of TIME_UPAGRAHA_KEYS) {
      const u = up[k]
      expect(u?.portion, `${label} ${k} portion`).toBe(portions[k])
      expect(u?.night, `${label} ${k} night`).toBe(false)
      expect(Math.abs((u?.instantJdUt ?? NaN) - Number(jdUt[k])), `${label} ${k} instant`).toBeLessThanOrEqual(TOL_DAYS)
      // the fixture's UTC strings (0.1 s) agree with its JD values (1e-7 d)
      expectClock(Number(jdUt[k]), 0, String(rec(inst.utc)[k]).slice(11, 21), 0.06)
    }
    expect(Math.abs((elapsedMinutes ?? NaN) - Number(want.elapsedMinutes)), `${label} elapsedMinutes`).toBeLessThanOrEqual(1)
  }

  it('computeUpagrahas / computeSpecialLagnas: Saturn the 4th part, every instant within 60 s of the JPL arithmetic', () => {
    const lons = lonsAt(jd, geo, DEF)
    const sl = computeSpecialLagnas(jd, geo, DEF, lons, lagnaAndMc(jd, geo, DEF).lagna, [])
    check('jaimini', computeUpagrahas(jd, geo, DEF, lons.Su, []), sl.elapsedMinutes)
  })

  it("the whole chart (chart.ts passes the seam's Vedic day) gives the same parts and instants", () => {
    const c = computeChartForInstant({ id: 'E8-PO-05', jd_ut: jd, lat: geo.lat, lon: geo.lon, alt: 0, tz_offset_hours: tz }, DEF, sweDeltaTSeconds)
    check('chart', c.upagrahas, c.specialLagnas.elapsedMinutes)
    expect(c.warnings.filter((w) => w.code === 'SUNRISE_POLAR')).toEqual([])
  })

  it("discriminates: with Tuesday's lords Gulika would start 2 h 54 min later", () => {
    const sr = vedicDayAt(jd, geo, DEF)
    const part = ((sr.sunset ?? NaN) - (sr.sunrise ?? NaN)) / 8
    const g = computeUpagrahas(jd, geo, DEF, lonsAt(jd, geo, DEF).Su, []).gulika?.instantJdUt ?? NaN
    expect(Math.abs(g + part - ((sr.sunrise ?? NaN) + 4 * part))).toBeLessThan(1e-9) // Tuesday: Saturn the 5th part
    expect(part * 1440).toBeGreaterThan(170)
  })
})

it('every vector of E8.json is asserted above; informational entries are not', () => {
  expect(FIXTURE.package).toBe('E8')
  expect([...tested].sort()).toEqual([...ALL_IDS].sort())
  expect(FIXTURE.informational.every((x) => x.assert === false)).toBe(true)
})
