/**
 * Every external vector of test/fixtures/external/E13a.json (docs/spec/transits.md §10, E13A-X): PAC (IMD Positional
 * Astronomy Centre) nirayana tables, VAYA, Drik Panchang, AstroSage, HinduPad, Wikipedia, Phaladīpikā 26, Phaladīpikā 23,
 * Sūrya Siddhānta 12.31, dekhopanchang and PVR Chart 6. None of the expected values was produced by this repository's
 * code. Each vector is read from the fixture and asserted with the tolerance it states; the last test checks that every
 * vector of the file was asserted (or is a documented `asserted: false` reference).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type {
  AvContributor,
  CalcSettings,
  PlanetId,
  SaturnCycle,
  SaturnRaw,
  SaturnZone,
  SevenPlanetId,
  TransitEvent,
  TransitLedger,
} from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { KAKSHYA_ORDER, kakshyaOf, kakshyaRow } from '@shared/astro/kakshya'
import { AV_CONTRIBUTORS, bavFromPrastara, prastara, savFromBav, type AvSigns } from '@engine/ashtakavarga'
import { signedDiff } from '@engine/math'
import {
  arcClass,
  gochara,
  GOCHARA_FAVOURABLE,
  GOCHARA_VEDHA,
  sadeSatiDegreeWindow,
  saturnCycle,
  transitLedger,
} from '@engine/transits'
import { ALL, ANY_CHART, daysBetween, eventLabel, initEphe, iso, istDate, jdOfUtc, settingsOf, utOfTt } from './helpers'

beforeAll(initEphe)

interface Vector {
  id: string
  asserted: boolean
  input: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E13a.json'), 'utf8')) as { package: string; vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E13a.json has no vector ${id}`)
  if (v.asserted !== true) throw new Error(`${id} is not an asserted vector`)
  tested.add(id)
  return v
}
const ids = (prefix: string): string[] => FIXTURE.vectors.filter((v) => v.asserted).map((v) => v.id).filter((id) => id.startsWith(prefix))
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>
const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(`${what}: not a number`)
  return x
}
const str = (x: unknown, what: string): string => {
  if (typeof x !== 'string') throw new Error(`${what}: not a string`)
  return x
}

// ---------------------------------------------------------------------------------------------------
// Ledger vectors: PAC, VAYA, DRIK (transits §2–§3)
// ---------------------------------------------------------------------------------------------------

interface ExpectedEvent {
  body: PlanetId
  kind: TransitEvent['kind']
  from?: number
  to?: number
  motion?: 'direct' | 'retrograde'
  contrary?: boolean
  station?: 'retrograde' | 'direct'
  lon?: number
  jdTt?: number
  utc?: string
  dateIst?: string
  /** The event's own tolerance in minutes; overrides the vector's `tolerance.minutes` (E13A-X `matching.events`). */
  minutes?: number
}

function sameClass(e: TransitEvent, x: ExpectedEvent): boolean {
  if (e.body !== x.body || e.kind !== x.kind) return false
  if (e.kind === 'station') return e.station === x.station
  return e.from === x.from && e.to === x.to && e.motion === x.motion && e.contrary === x.contrary
}

/** The expected instant in UT (PAC TT converted with the engine ΔT), or null for a civil-date-only event. */
function expectedUt(x: ExpectedEvent): number | null {
  if (x.jdTt !== undefined) return utOfTt(x.jdTt)
  if (x.utc !== undefined) return jdOfUtc(x.utc)
  return null
}

/** Tolerance in seconds of an expected event (PAC per body and kind; VAYA in minutes, or the event's own `minutes`). */
function toleranceSeconds(v: Vector, x: ExpectedEvent): number {
  if (x.minutes !== undefined) return num(x.minutes, `${v.id} event minutes`) * 60
  const tol = rec(v.tolerance)
  if (typeof tol['minutes'] === 'number') return tol['minutes'] * 60
  const perBody = rec(rec(tol['events'])[x.body])
  return num(x.kind === 'station' ? perBody['stationSeconds'] : perBody['crossingSeconds'], `${v.id} tolerance`)
}

/** Window of a vector: startUtc/endUtc, or "any window that contains each event by more than 1 day" (± 30 days). */
function windowOf(v: Vector, events: readonly ExpectedEvent[]): [number, number] {
  if (typeof v.input['startUtc'] === 'string') return [jdOfUtc(str(v.input['startUtc'], 'startUtc')), jdOfUtc(str(v.input['endUtc'], 'endUtc'))]
  const ts = events.map((x) => expectedUt(x) ?? jdOfUtc(`${str(x.dateIst, 'dateIst')}T06:30:00Z`))
  return [Math.min(...ts) - 30, Math.max(...ts) + 30]
}

function ledgerOf(v: Vector, events: readonly ExpectedEvent[]): TransitLedger {
  const [t0, t1] = windowOf(v, events)
  expect(v.input['call']).toBe('transitLedger')
  expect(v.input['chart']).toBe('ANY')
  return transitLedger(ANY_CHART, settingsOf(rec(v.input['settings'])), t0, t1, v.input['bodies'] as PlanetId[])
}

function checkLedgerVector(id: string): void {
  const v = vec(id)
  const expEvents = v.expected['events'] as ExpectedEvent[]
  const L = ledgerOf(v, expEvents)
  const bodies = v.input['bodies'] as PlanetId[]
  expect(L.bodies).toEqual(bodies)
  // initial state (PAC): sign, nakshatra, retrograde exact; lon within initialLonDeg
  const initial = v.expected['initial'] as { body: PlanetId; sign: number; nakshatra: number; retrograde: boolean; lon: number }[] | undefined
  if (initial !== undefined) {
    const lonTol = num(rec(v.tolerance)['initialLonDeg'], 'initialLonDeg')
    expect(L.initial.map((s) => s.body)).toEqual(initial.map((s) => s.body))
    initial.forEach((x, i) => {
      const s = L.initial[i]
      expect(s, `${id} initial ${x.body}`).toBeDefined()
      if (s === undefined) return
      expect({ sign: s.sign, nakshatra: s.nakshatra, retrograde: s.retrograde }, `${id} initial ${x.body}`).toEqual({
        sign: x.sign,
        nakshatra: x.nakshatra,
        retrograde: x.retrograde,
      })
      expect(Math.abs(signedDiff(s.lon, x.lon)), `${id} initial ${x.body} lon ${s.lon}`).toBeLessThanOrEqual(lonTol)
    })
  }
  // events: each expected event matches exactly one engine event, one to one
  const used = new Set<TransitEvent>()
  for (const x of expEvents) {
    const ut = expectedUt(x)
    const label = `${id}: expected ${x.body} ${x.kind} ${x.from ?? x.station}→${x.to ?? ''} ${x.utc ?? x.jdTt ?? x.dateIst}`
    const candidates = L.events.filter((e) => {
      if (!sameClass(e, x)) return false
      if (ut === null) return istDate(e.jdUt) === x.dateIst
      return Math.abs(e.jdUt - ut) * 86400 <= toleranceSeconds(v, x)
    })
    expect(candidates.length, `${label}; engine: ${L.events.filter((e) => e.body === x.body && e.kind === x.kind).map(eventLabel).join('; ')}`).toBe(1)
    const e = candidates[0]
    if (e === undefined) continue
    expect(used.has(e), `${label} matched twice`).toBe(false)
    used.add(e)
    if (e.kind === 'station' && x.lon !== undefined) {
      const lonTol = num(rec(rec(rec(v.tolerance)['events'])[x.body])['stationLonDeg'], 'stationLonDeg')
      expect(Math.abs(signedDiff(e.lon, x.lon)), `${label} station lon ${e.lon}`).toBeLessThanOrEqual(lonTol)
    }
  }
  // completeKinds: no other event of those kinds for the vector's bodies in the window
  const complete = v.expected['completeKinds'] as TransitEvent['kind'][]
  for (const kind of complete) {
    const engine = L.events.filter((e) => e.kind === kind && bodies.includes(e.body))
    const expected = expEvents.filter((x) => x.kind === kind)
    expect(engine.length, `${id}: ${kind} events ${engine.map(eventLabel).join('; ')}`).toBe(expected.length)
  }
}

describe('PAC-NL26 (IMD Positional Astronomy Centre nirayana tables, 2026): complete annual and loop ledgers', () => {
  for (const id of ids('PAC-')) it(id, () => checkLedgerVector(id))
})

describe('VAYA transit archive: Saturn 2022–2034, Jupiter 2025, mean nodes 2025 (UT ± 3 min; the two plan-fixes E13 instants ± 2 min)', () => {
  for (const id of ids('VAYA-')) it(id, () => checkLedgerVector(id))

  it('plan-fixes E13: Saturn into Pisces 2025-03-29T16:15Z and Jupiter into Gemini 2025-05-14T17:06Z are checked to ± 2 min', () => {
    const pf = [
      { id: 'VAYA-SA-SIGN', body: 'Sa', from: 10, to: 11, utc: '2025-03-29T16:15Z' },
      { id: 'VAYA-JU-2025', body: 'Ju', from: 1, to: 2, utc: '2025-05-14T17:06Z' },
    ] as const
    for (const p of pf) {
      const v = FIXTURE.vectors.find((x) => x.id === p.id)
      const x = (v?.expected['events'] as ExpectedEvent[] | undefined)?.find((e) => e.utc === p.utc)
      expect(x, `${p.id} ${p.utc}`).toMatchObject({ body: p.body, kind: 'sign', from: p.from, to: p.to, minutes: 2 })
      const t = jdOfUtc(p.utc)
      const L = transitLedger(ANY_CHART, settingsOf({}), t - 30, t + 30, [p.body])
      const hit = L.events.filter((e) => e.kind === 'sign' && e.from === p.from && e.to === p.to)
      expect(hit.length, p.utc).toBe(1)
      expect(Math.abs((hit[0]?.jdUt ?? 0) - t) * 1440, `${p.utc}: engine ${iso(hit[0]?.jdUt ?? 0)}`).toBeLessThanOrEqual(2)
    }
  })
})

describe('Drik Panchang: civil dates (IST) of Saturn and Jupiter crossings', () => {
  for (const id of ids('DRIK-')) it(id, () => checkLedgerVector(id))
})

// ---------------------------------------------------------------------------------------------------
// Saturn cycle vectors (transits §4)
// ---------------------------------------------------------------------------------------------------

type Edge = string | { dateIst: string }

function checkEdge(actual: number, expected: Edge, minutes: number, what: string): void {
  if (typeof expected === 'string') {
    expect(Math.abs(actual - jdOfUtc(expected)) * 1440, `${what}: engine ${iso(actual)} vs ${expected}`).toBeLessThanOrEqual(minutes)
  } else expect(istDate(actual), `${what}: engine ${iso(actual)}`).toBe(expected.dateIst)
}

function cycleOf(v: Vector): SaturnCycle {
  expect(v.input['call']).toBe('saturnCycle')
  const natal = rec(v.input['natal'])
  return saturnCycle(
    { moonSign: num(natal['moonSign'], 'moonSign'), moonLon: num(natal['moonLon'], 'moonLon'), lagnaSign: num(natal['lagnaSign'], 'lagnaSign') },
    jdOfUtc(str(v.input['startUtc'], 'startUtc')),
    jdOfUtc(str(v.input['endUtc'], 'endUtc')),
    settingsOf(rec(v.input['settings'])),
  )
}

interface ExpectedRaw {
  start: Edge
  end: Edge
  openStart: boolean
  openEnd: boolean
  sign: number | null
  house: number | null
  phase: 1 | 2 | 3 | null
}
interface ExpectedMerged {
  start: Edge
  end: Edge
  openStart: boolean
  openEnd: boolean
  phases: { phase: 1 | 2 | 3; start: Edge; end: Edge }[]
}

function checkZone(actual: SaturnZone, expected: { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes: number, what: string): void {
  expect(actual.raw.length, `${what} raw count`).toBe(expected.raw.length)
  expected.raw.forEach((x, i) => {
    const r = actual.raw[i] as SaturnRaw
    checkEdge(r.start, x.start, minutes, `${what} raw ${i} start`)
    checkEdge(r.end, x.end, minutes, `${what} raw ${i} end`)
    expect({ openStart: r.openStart, openEnd: r.openEnd, sign: r.sign, house: r.house, phase: r.phase }, `${what} raw ${i}`).toEqual({
      openStart: x.openStart,
      openEnd: x.openEnd,
      sign: x.sign,
      house: x.house,
      phase: x.phase,
    })
  })
  expect(actual.merged.length, `${what} merged count`).toBe(expected.merged.length)
  expected.merged.forEach((x, i) => {
    const m = actual.merged[i]
    if (m === undefined) return
    checkEdge(m.start, x.start, minutes, `${what} merged ${i} start`)
    checkEdge(m.end, x.end, minutes, `${what} merged ${i} end`)
    expect({ openStart: m.openStart, openEnd: m.openEnd }).toEqual({ openStart: x.openStart, openEnd: x.openEnd })
    expect(m.phases.map((p) => p.phase), `${what} merged ${i} phases`).toEqual(x.phases.map((p) => p.phase))
    x.phases.forEach((p, j) => {
      const a = m.phases[j]
      if (a === undefined) return
      checkEdge(a.start, p.start, minutes, `${what} merged ${i} phase ${p.phase} start`)
      checkEdge(a.end, p.end, minutes, `${what} merged ${i} phase ${p.phase} end`)
    })
  })
}

/** Printed AS-SS dates "… 2025-03-30 … 2027-06-02" → [start, end]. */
function printedDates(s: string): [string, string] {
  const m = s.match(/(\d{4}-\d{2}-\d{2}) … (\d{4}-\d{2}-\d{2})/)
  if (m === null || m[1] === undefined || m[2] === undefined) throw new Error(`no dates in "${s}"`)
  return [m[1], m[2]]
}

describe('Sāṛhe Sātī, Aṣṭama, Ḍhaiyā and Kaṇṭaka Śani (transits §4)', () => {
  it('SADE-PI-VAYA: Moon in Pisces, raw intervals, same-edge passage merge, merged span and phases', () => {
    const v = vec('SADE-PI-VAYA')
    const c = cycleOf(v)
    const minutes = num(rec(v.tolerance)['instantMinutes'], 'instantMinutes')
    const e = v.expected as unknown as Record<'sadeSati' | 'ashtama' | 'kantaka' | 'dhaiya', { raw: ExpectedRaw[]; merged: ExpectedMerged[] }>
    expect(c.sadeSati.basis).toBe('sign')
    expect({ reference: c.sadeSati.reference, referenceSign: c.sadeSati.referenceSign }).toEqual({ reference: 'moon', referenceSign: 11 })
    checkZone(c.sadeSati, e.sadeSati, minutes, 'sadeSati')
    checkZone(c.ashtama, e.ashtama, minutes, 'ashtama')
    checkZone(c.kantaka, e.kantaka, minutes, 'kantaka')
    checkZone(c.dhaiya, e.dhaiya, minutes, 'dhaiya')
  })

  it('SADE-PI-AS: AstroSage rows 7–13 (IST dates ± 1 day), signs and phases', () => {
    const v = vec('SADE-PI-AS')
    const c = cycleOf(v)
    const days = num(rec(v.tolerance)['days'], 'days')
    const rows = rec(v.expected['sadeSati'])['raw'] as { startDate: string; endDate: string; sign: number; phase: number }[]
    expect(c.sadeSati.raw.length).toBe(rows.length)
    rows.forEach((x, i) => {
      const r = c.sadeSati.raw[i] as SaturnRaw
      expect({ sign: r.sign, phase: r.phase }, `row ${i}`).toEqual({ sign: x.sign, phase: x.phase })
      expect(Math.abs(daysBetween(x.startDate, istDate(r.start))), `row ${i} start ${istDate(r.start)} vs ${x.startDate}`).toBeLessThanOrEqual(days)
      expect(Math.abs(daysBetween(x.endDate, istDate(r.end))), `row ${i} end ${istDate(r.end)} vs ${x.endDate}`).toBeLessThanOrEqual(days)
    })
  })

  it('SADE-PI-HP: HinduPad phase lists (exact IST dates), a subset of the raw intervals', () => {
    const v = vec('SADE-PI-HP')
    const c = cycleOf(v)
    const rows = rec(v.expected['sadeSati'])['rawSubset'] as { startDate: string; endDate: string; phase: number }[]
    for (const x of rows) {
      const hits = c.sadeSati.raw.filter((r) => r.phase === x.phase && istDate(r.start) === x.startDate && istDate(r.end) === x.endDate)
      expect(hits.length, `phase ${x.phase} ${x.startDate} … ${x.endDate}; engine ${c.sadeSati.raw.map((r) => `${r.phase} ${istDate(r.start)}…${istDate(r.end)}`).join(', ')}`).toBe(1)
    }
    // open question 5: the engine also lists the 2022 stint that HP-SS omits
    expect(c.sadeSati.raw.length).toBe(rows.length + 1)
  })

  it('DHAIYA-LE-8: Moon in Leo, aṣṭama = ḍhaiyā house 8 joined through the far edge; AstroSage small panoti dates', () => {
    const v = vec('DHAIYA-LE-8')
    const c = cycleOf(v)
    const minutes = num(rec(v.tolerance)['instantMinutes'], 'instantMinutes')
    const printedDays = num(rec(v.tolerance)['printedDays'], 'printedDays')
    const e = v.expected
    checkZone(c.ashtama, e['ashtama'] as { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes, 'ashtama')
    expect(rec(e['dhaiya'])['raw']).toBe('same as ashtama (house 8)')
    expect(c.dhaiya.raw).toEqual(c.ashtama.raw)
    expect(c.dhaiya.merged).toEqual(c.ashtama.merged)
    checkZone(c.kantaka, e['kantaka'] as { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes, 'kantaka')
    checkZone(c.sadeSati, e['sadeSati'] as { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes, 'sadeSati')
    const printed = rec(e['printed'])['AS-SS leo.asp'] as string[]
    expect(printed.length).toBe(c.dhaiya.raw.length)
    printed.forEach((p, i) => {
      const [s, en] = printedDates(p)
      const r = c.dhaiya.raw[i] as SaturnRaw
      expect(Math.abs(daysBetween(s, istDate(r.start))), p).toBeLessThanOrEqual(printedDays)
      expect(Math.abs(daysBetween(en, istDate(r.end))), p).toBeLessThanOrEqual(printedDays)
    })
  })

  it('DHAIYA-PI-4: Moon in Pisces 2033, ḍhaiyā and kaṇṭaka house 4 (Gemini); AstroSage row 14', () => {
    const v = vec('DHAIYA-PI-4')
    const c = cycleOf(v)
    const minutes = num(rec(v.tolerance)['instantMinutes'], 'instantMinutes')
    const printedDays = num(rec(v.tolerance)['printedDays'], 'printedDays')
    const e = v.expected as Record<string, { raw: ExpectedRaw[]; merged: ExpectedMerged[] }>
    checkZone(c.dhaiya, e['dhaiya'] as { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes, 'dhaiya')
    checkZone(c.kantaka, e['kantaka'] as { raw: ExpectedRaw[]; merged: ExpectedMerged[] }, minutes, 'kantaka')
    const [s, en] = printedDates(str(rec(v.expected['printed'])['AS-SS pisces.asp row 14'], 'row 14'))
    const m = c.dhaiya.merged[0]
    expect(m).toBeDefined()
    if (m === undefined) return
    expect(Math.abs(daysBetween(s, istDate(m.start)))).toBeLessThanOrEqual(printedDays)
    expect(Math.abs(daysBetween(en, istDate(m.end)))).toBeLessThanOrEqual(printedDays)
  })

  it('KANTAKA-PD117: kaṇṭaka houses are 4, 7, 10 from the natal Moon and 1, 4, 7, 10 from the Lagna (over a full Saturn cycle)', () => {
    const v = vec('KANTAKA-PD117')
    for (const reference of ['moon', 'lagna'] as const) {
      const houses = v.expected[reference === 'moon' ? 'kantakaHouses' : 'kantakaHousesFromLagna'] as number[]
      const c = saturnCycle({ moonSign: 2, moonLon: 75, lagnaSign: 7 }, jdOfUtc('1995-01-01T00:00:00Z'), jdOfUtc('2026-01-01T00:00:00Z'), settingsOf({ 'transits.kantaka.reference': reference }))
      const R = reference === 'moon' ? 2 : 7
      expect(c.kantaka.referenceSign).toBe(R)
      expect([...new Set(c.kantaka.raw.map((r) => r.house))].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(houses)
      for (const r of c.kantaka.raw) expect(r.sign).toBe(((R + (r.house ?? 0) - 1) % 12 + 12) % 12)
    }
  })

  it('SADE-DEG-WP: the degree window is [λMo − 45°, λMo + 45°), half-open', () => {
    const v = vec('SADE-DEG-WP')
    const moonLon = num(v.input['natalMoonLon'], 'natalMoonLon')
    const w = sadeSatiDegreeWindow(moonLon)
    expect(w.startLon).toBe(num(v.expected['windowStartLon'], 'windowStartLon'))
    expect(w.endLon).toBe(num(v.expected['windowEndLon'], 'windowEndLon'))
    for (const x of v.expected['inZone'] as { saturnLon: number; in: boolean }[]) {
      const a = arcClass(x.saturnLon, w.b0)
      expect(a >= 0 && a <= 2, `Saturn at ${x.saturnLon}: arc ${a}`).toBe(x.in)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Gocara (transits §5; Phaladīpikā 26)
// ---------------------------------------------------------------------------------------------------

const EXEMPT_BY: Record<string, PlanetId | null> = {
  'not obstructed by Saturn': 'Sa',
  'not obstructed by the Sun': 'Su',
  'not obstructed by Mercury': 'Me',
  'not obstructed by the Moon': 'Mo',
  none: null,
}

/** Transit signs with `p` in house h and every other graha in house v, counted from a Moon in sign `moon`. */
function placed(moon: number, p: PlanetId, h: number, v: number): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const q of ALL) out[q] = (moon + (q === p ? h : v) - 1) % 12
  return out
}

describe('Gocara from the natal Moon (Phaladīpikā 26)', () => {
  it('PD26-FAV: favourable houses of the nine grahas (the nodes like the Sun, 26.2)', () => {
    const v = vec('PD26-FAV')
    const fav = v.expected['favourableHouses'] as Record<PlanetId, number[]>
    const S = settingsOf(rec(v.input['settings']))
    for (const p of SEVEN_PLANET_IDS) expect([...GOCHARA_FAVOURABLE[p]].sort((a, b) => a - b), p).toEqual(fav[p])
    // behaviour: every house of every graha, for two Moon signs
    for (const moon of [0, 7]) {
      for (const p of ALL) {
        for (let h = 1; h <= 12; h += 1) {
          const row = gochara({ moonSign: moon, lagnaSign: 0 }, placed(moon, p, h, h), S).find((r) => r.body === p)
          expect(row?.houseFromMoon).toBe(h)
          expect(row?.favourable, `${p} in house ${h}`).toBe((fav[p] ?? []).includes(h))
        }
      }
    }
  })

  for (const id of ids('PD26-VEDHA-')) {
    it(`${id}: vedha pairs and exemption`, () => {
      const v = vec(id)
      const pairs = v.expected['pairs'] as Record<SevenPlanetId, Record<string, number>>
      const exemption = v.expected['exemption'] as Record<SevenPlanetId, string>
      const S = settingsOf({})
      for (const [p, table] of Object.entries(pairs) as [SevenPlanetId, Record<string, number>][]) {
        const expectedTable = Object.fromEntries(Object.entries(table).map(([h, x]) => [Number(h), x]))
        expect({ ...GOCHARA_VEDHA[p] }, `${p} table`).toEqual(expectedTable)
        // the favourable houses of the table are exactly the keys of the pairs
        expect([...GOCHARA_FAVOURABLE[p]].sort((a, b) => a - b)).toEqual(Object.keys(table).map(Number).sort((a, b) => a - b))
        const exemptQ = EXEMPT_BY[exemption[p] ?? '']
        expect(exemptQ, `${p} exemption text "${exemption[p]}"`).not.toBeUndefined()
        for (const [hs, vh] of Object.entries(table)) {
          const h = Number(hs)
          for (const moon of [0, 5, 11]) {
            const row = gochara({ moonSign: moon, lagnaSign: 3 }, placed(moon, p, h, vh), S).find((r) => r.body === p)
            expect(row?.vedhaHouse, `${p} in ${h}`).toBe(vh)
            // every other graha sits in the vedha house: all of the seven obstruct except the exempt one; nodes never
            const want = SEVEN_PLANET_IDS.filter((q) => q !== p && q !== exemptQ)
            expect(row?.vedhaBy, `${p} in ${h}, others in ${vh}`).toEqual(want)
            expect(row?.obstructed).toBe(want.length > 0)
          }
        }
      }
    })
  }

  // The PD26-CASE vectors are hand applications of PD 26.2–26.8 to a constructed input with `settings: {}` (CASE-1's rule
  // text: "node in the 10th favourable as the Sun"): the DEFAULT node rule is `asSun` (PD 26.2, "Rahu and Ketu are
  // similar to the Sun"; SCOPE.md ruling 1, 2026-12-08). Under the DISPUTED `asSaturn` the same rows hold except the one
  // cell PD 26.2 changes: Saturn's row has no 10th, so CASE-1's Rāhu in the 10th is not favourable (no vedha either way:
  // the nodes have none under the DEFAULT `transits.vedha.nodes = 'excluded'`, PD 26.3–26.8).
  const PD26_CASE_AS_SATURN_DELTA: Record<string, Record<string, Record<string, unknown>>> = {
    'PD26-CASE-1': { Ra: { favourable: false } },
    'PD26-CASE-2': {},
  }
  for (const id of ['PD26-CASE-1', 'PD26-CASE-2']) {
    const run = (s: CalcSettings): unknown => {
      const v = vec(id)
      const natal = rec(v.input['natal'])
      return gochara(
        { moonSign: num(natal['moonSign'], 'moonSign'), lagnaSign: num(natal['lagnaSign'], 'lagnaSign') },
        v.input['transitSigns'] as Record<PlanetId, number>,
        s,
      )
    }
    it(`${id}: composed case under the DEFAULT settings (nodes as the Sun, PD 26.2)`, () => {
      const v = vec(id)
      expect(rec(v.input['settings'])).toEqual({})
      const S = settingsOf(rec(v.input['settings']))
      expect(S.transits.gochara.nodes).toBe('asSun')
      expect(run(S)).toEqual(v.expected['rows'])
    })
    it(`${id}: composed case under the DISPUTED asSaturn: the vector's rows with Saturn's houses for the nodes`, () => {
      const v = vec(id)
      const delta = PD26_CASE_AS_SATURN_DELTA[id] ?? {}
      const want = (v.expected['rows'] as Record<string, unknown>[]).map((r) => ({ ...r, ...(delta[String(r['body'])] ?? {}) }))
      expect(run(settingsOf({ ...rec(v.input['settings']), 'transits.gochara.nodes': 'asSaturn' }))).toEqual(want)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// Kakṣyā (transits §6)
// ---------------------------------------------------------------------------------------------------

describe('Kakṣyā (Phaladīpikā 23.16–19, Sūrya Siddhānta 12.31)', () => {
  it('KAK-ORDER: the lords of the eight parts, in order', () => {
    const v = vec('KAK-ORDER')
    const degs = v.input['degInSign'] as number[]
    const got = degs.map((d) => kakshyaOf(d))
    expect(got.map((k) => k.index)).toEqual(v.expected['index'])
    expect(got.map((k) => k.lord)).toEqual(v.expected['lord'])
    expect([...KAKSHYA_ORDER]).toEqual(v.expected['lord'])
    // the same inside every sign
    for (let s = 0; s < 12; s += 1) expect(degs.map((d) => kakshyaOf(s * 30 + d).lord)).toEqual(v.expected['lord'])
  })

  it('KAK-DEKHO-RANGES: ranges, from inclusive and to exclusive', () => {
    const v = vec('KAK-DEKHO-RANGES')
    const ranges = v.expected['ranges'] as { lord: AvContributor; fromDeg: number; toDeg: number }[]
    ranges.forEach((r, i) => {
      for (const s of [0, 4, 11]) {
        expect(kakshyaOf(s * 30 + r.fromDeg).lord, `${r.lord} from ${r.fromDeg}`).toBe(r.lord)
        expect(kakshyaOf(s * 30 + r.toDeg - 1e-9).lord, `${r.lord} to ${r.toDeg} − ε`).toBe(r.lord)
        const next = ranges[i + 1]
        if (next !== undefined) expect(kakshyaOf(s * 30 + r.toDeg).lord, `${r.toDeg} belongs to the next part`).toBe(next.lord)
      }
    })
  })

  it('KAK-PVR-C6: bindu of the kakṣyā lord from the published prastāra; BAV and SAV columns', () => {
    const v = vec('KAK-PVR-C6')
    const cs = rec(v.input['contributorSigns'])
    const signs: AvSigns = {
      Su: num(cs['Su'], 'Su'),
      Mo: num(cs['Mo'], 'Mo'),
      Ma: num(cs['Ma'], 'Ma'),
      Me: num(cs['Me'], 'Me'),
      Ju: num(cs['Ju'], 'Ju'),
      Ve: num(cs['Ve'], 'Ve'),
      Sa: num(cs['Sa'], 'Sa'),
      As: num(cs['La'], 'La'),
    }
    const prast = {} as Record<SevenPlanetId, Record<AvContributor, number[]>>
    const bav = {} as Record<SevenPlanetId, number[]>
    for (const T of SEVEN_PLANET_IDS) {
      prast[T] = prastara(T, signs)
      bav[T] = bavFromPrastara(prast[T] as never)
    }
    const av = { prastara: prast, bav, sav: savFromBav(bav as never) } as never
    // the printed prastāra columns (contributor order) are what the engine's prastāra gives (strength §A8.1)
    const printed = rec(v.input['printedColumns'])
    const col = (T: SevenPlanetId, sign: number): number[] => AV_CONTRIBUTORS.map((c) => (prast[T][c] as number[])[sign] as number)
    expect(col('Su', 0)).toEqual(printed["Sun's prastara, Aries (contributor order Su Mo Ma Me Ju Ve Sa La)"])
    expect(col('Me', 2)).toEqual(printed["Mercury's prastara, Gemini"])
    const cases = v.input['cases'] as { body: PlanetId; lon: number }[]
    expect(cases.map((c) => kakshyaRow(c.body, c.lon, av))).toEqual(v.expected['rows'])
  })
})

it('every asserted vector of E13a.json is asserted above; the rest are documented references', () => {
  const asserted = FIXTURE.vectors.filter((v) => v.asserted).map((v) => v.id)
  expect(asserted.filter((id) => !tested.has(id))).toEqual([])
  expect(asserted.length).toBe(40)
  const reference = FIXTURE.vectors.filter((v) => !v.asserted)
  expect(reference.map((v) => v.id)).toEqual(['DRIK-SA-STATION-2025'])
  for (const r of reference) expect(typeof (r as unknown as Record<string, unknown>)['reason']).toBe('string')
})
