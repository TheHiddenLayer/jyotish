/**
 * The renderer's mock API (src/renderer/src/mock/mockApi.ts, UI development without Electron) answers the time inputs
 * its light engine does not resolve (the engine does): NOT_IMPLEMENTED on both computeChart and resolveTime, saying the
 * browser preview lacks them, never a chart of the typed clock time.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, ChartWarning, DayPanchanga } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, dayPanchanga, initEphemeris, mergeCalcSettings, vedicDayPanchanga } from '@engine/index'
import { ashtakoota, computeMatch as engineMatch, moonProfile } from '../../src/engine/matching'
import { createMockApi } from '../../src/renderer/src/mock/mockApi'
import { MOCK_DEFAULT_CALC_SETTINGS } from '../../src/renderer/src/mock/defaults'
import { mockAshtakoota, mockDayPanchanga, mockDayWindow, mockMatch, mockMoonProfile } from '../../src/renderer/src/mock/engineLite'
import { doshaRows, kootaRows, kujaHalf, moonFacts, sameMoment, warningNotes } from '../../src/renderer/src/model/compare'

const INPUT: ChartInput = {
  name: 'x',
  dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
  place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('mock API time inputs', () => {
  const api = createMockApi()
  const settings = MOCK_DEFAULT_CALC_SETTINGS
  it('a clock time resolves and computes', async () => {
    expect((await api.resolveTime({ input: INPUT, settings })).ok).toBe(true)
    expect((await api.computeChart({ input: INPUT, settings })).ok).toBe(true)
  })
  it.each([
    // Updated (INT-R): the subject agrees with "is" (it read "Charts … is"), and iṣṭakāla is written in IAST. Updated
    // (INT-R, round 2): "not available yet" said the app lacked them; the engine resolves all three, the preview does not.
    // Updated (INT-R w2a item 12): an unknown birth time is computed now, at its working moment (below), so the preview
    // shows the unknown-time surfaces (the time bar's sentence, the Daśā candidates) instead of refusing the chart.
    ['ishtakala', { ...INPUT, timeMode: 'ishtakala' as const, ishtakala: { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 10, vighati: 0 } }, 'Iṣṭakāla time input is not available in the browser preview'],
    ['pinnedResolution', { ...INPUT, pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana' as const, tzdataVersion: '2025b' } }, 'Reusing a pinned time resolution is not available in the browser preview'],
  ])('%s: NOT_IMPLEMENTED on both channels, saying the browser preview lacks it', async (_label, input, message) => {
    const expected = { ok: false, error: { code: 'NOT_IMPLEMENTED', message } }
    expect(await api.resolveTime({ input, settings })).toEqual(expected)
    expect(await api.computeChart({ input, settings })).toEqual(expected)
  })
  it('an unknown birth time computes at local noon with the engine’s unknown-time shape (INT-R w2a item 12)', async () => {
    const input = { ...INPUT, timeKnown: false }
    const t = await api.resolveTime({ input, settings })
    const r = await api.computeChart({ input, settings })
    if (!t.ok || !r.ok) throw new Error('the unknown-time chart did not compute')
    const c = r.value
    const u = c.unknownTime!
    // Local noon at +05:30 is 06:30 UT; the window is the civil day, 24 h at the one offset.
    expect(t.value.jdUt).toBe(u.workingJdUt)
    expect(c.time.jdUt).toBe(u.workingJdUt)
    expect(new Date(Math.round((u.workingJdUt - 2440587.5) * 86_400_000)).toISOString()).toBe('1990-05-14T06:30:00.000Z')
    expect(u.window.end - u.window.start).toBe(1)
    expect([u.anchor, u.anchorUsed, u.fallback, u.noonResolution]).toEqual(['localNoon', 'localNoon', null, 'single'])
    // The Moon's runs tile the window, in time order; one Viṃśottarī candidate per Moon nakṣatra, its MD1 end ordered.
    for (const runs of [u.moonSigns, u.moonNakshatras]) {
      expect(runs[0]!.start).toBe(u.window.start)
      expect(runs.at(-1)!.end).toBe(u.window.end)
      for (let i = 1; i < runs.length; i++) expect(runs[i]!.start).toBe(runs[i - 1]!.end)
    }
    const vim = u.dashaCandidates.filter((x) => x.system === 'vimshottari')
    expect(vim.map((x) => x.nakshatras[0])).toEqual(u.moonNakshatras.map((x) => x.value))
    for (const x of u.dashaCandidates) expect(x.md1EndEarliest!).toBeLessThanOrEqual(x.md1EndLatest!)
    expect(u.unavailable).toContainEqual({ system: 'chara', reason: 'lagnaSeed' })
    // What the time bar reads (shell/timeline.ts barDashaState) and the banner's TIME_UNKNOWN note.
    expect(c.indeterminate).toEqual([...new Set(c.indeterminate)].sort())
    expect(c.indeterminate).toEqual(expect.arrayContaining(['lagna', 'dashas.vimshottari', 'bodies.Mo.pada']))
    expect(c.warnings[0]).toMatchObject({ code: 'TIME_UNKNOWN', severity: 'warning', message: 'Birth time unknown: the chart is computed for local noon, 12:00:00 (UTC+05:30) on 1990-05-14, as a working assumption.' })
    // A Viṃśottarī seeded from the lagna has no candidates: it says why.
    const lagna = { ...settings, dasha: { ...settings.dasha, vimshottari: { ...settings.dasha.vimshottari, seed: 'lagna' as const } } }
    const l = await api.computeChart({ input, settings: lagna })
    if (!l.ok) throw new Error('the lagna-seeded chart did not compute')
    expect(l.value.unknownTime!.dashaCandidates.some((x) => x.system === 'vimshottari')).toBe(false)
    expect(l.value.unknownTime!.unavailable).toContainEqual({ system: 'vimshottari', reason: 'lagnaSeed' })
  })

  // Added (INT-R residue, ENGINE request): the mock's arcs carried no `latLo` / `latHi`, the one reason the shared type
  // (src/shared/types/unknownTime.ts GrahaArc) kept them optional and planetFacts `latitudeVaries` fell back to "varies"
  // when they were absent. Each arc now has the engine's fields, its latitude range read from the mock's one latitude
  // model (its orbits lie in the ecliptic: `bodies.<P>.lat`, 0), and the nodes' range is 0.
  it('every unknown-time arc carries the engine’s fields, its latitude range from the mock’s latitude model', async () => {
    initEphemeris(resolve('resources/ephe'))
    const input = { ...INPUT, timeKnown: false }
    const r = await api.computeChart({ input, settings })
    if (!r.ok) throw new Error('the unknown-time chart did not compute')
    const engine = computeChart(input, mergeCalcSettings({}))
    const fields = (a: object): string[] => Object.keys(a).sort()
    const arcs = r.value.unknownTime!.arcs
    expect(Object.keys(arcs).sort()).toEqual(Object.keys(engine.unknownTime!.arcs).sort())
    for (const [p, a] of Object.entries(arcs)) {
      expect(fields(a), p).toEqual(fields(engine.unknownTime!.arcs[p as keyof typeof arcs]))
      expect([a.latLo, a.latHi], p).toEqual([r.value.bodies[p as keyof typeof arcs].lat, r.value.bodies[p as keyof typeof arcs].lat])
    }
    expect([arcs.Ra.latLo, arcs.Ra.latHi, arcs.Ke.latLo, arcs.Ke.latHi]).toEqual([0, 0, 0, 0])
  })

  it('a day’s choghaḍiyā spans carry their quality, as the engine’s do (panchanga §15.5)', async () => {
    const r = await api.dayPanchanga({ date: '1990-05-14', place: INPUT.place, settings })
    if (!r.ok || !r.value.choghadiya) throw new Error('no choghaḍiyā')
    const QUALITY = { Udveg: 'unfavourable', Amrit: 'favourable', Rog: 'unfavourable', Labh: 'favourable', Shubh: 'favourable', Chal: 'neutral', Kaal: 'unfavourable' }
    for (const sp of [...r.value.choghadiya.day, ...r.value.choghadiya.night]) expect(sp.quality).toBe(QUALITY[sp.name])
  })

  // Added (U5 request, Wave 2A close): DayPanchanga carries its day window W (panchanga §15.0.3), so the mock's records do
  // too, from their own sunrises; the three forms of W.
  it('a day record carries its day window, as the engine’s does (panchanga §15.0.3)', async () => {
    const r = await api.dayPanchanga({ date: '1990-05-14', place: INPUT.place, settings })
    if (!r.ok || r.value.sun.sunrise === null || r.value.sun.nextSunrise === null) throw new Error('no sunrise')
    expect(r.value.window).toEqual({ start: r.value.sun.sunrise, end: r.value.sun.nextSunrise })
    // Tromsø in the polar night: the record gives no sunrise, so W runs from local mean midnight (0h UT − λ/360).
    const tromso = { ...INPUT.place, name: 'Tromsø', lat: 69.6492, lon: 18.9553, tz: 'Europe/Oslo' }
    const polar = mockDayPanchanga('2026-12-07', tromso, 60, settings)
    expect(polar.sun.sunrise).toBeNull()
    const jd0 = 2461381.5 - 18.9553 / 360
    expect(polar.window.start).toBeCloseTo(jd0, 9)
    expect(polar.window.end - polar.window.start).toBeCloseTo(1, 12)
    // a sunrise without a next one: [sunrise, sunrise + 1 d)
    expect(mockDayWindow('2026-12-07', 18.9553, 2461381.9, null)).toEqual({ start: 2461381.9, end: 2461382.9 })
    // Updated (INT-R Wave 2A close, qa): and through a record, which the helper line above never reached. The last
    // sunrise before the polar night (2026-11-26 on the mock's Sun; 2026-11-27 has none) went to the no-sunrise branch:
    // sunrise null and W from local mean midnight. It keeps its sunrise and runs one day from it (§15.0.3 form 2).
    const last = mockDayPanchanga('2026-11-26', tromso, 60, settings)
    expect(mockDayPanchanga('2026-11-27', tromso, 60, settings).sun.sunrise).toBeNull()
    expect([last.sun.sunrise === null, last.sun.sunset === null, last.sun.nextSunrise]).toEqual([false, false, null])
    expect(last.window.start).toBe(last.sun.sunrise)
    expect(last.window.end - last.window.start).toBe(1)
    // With `instant` (panchanga §15.14) the record is the Hindu day's that holds it: before the date's sunrise, the
    // record of the day before; after it, the date's own.
    const before = await api.dayPanchanga({ date: '1990-05-14', place: INPUT.place, settings, instant: r.value.sun.sunrise - 0.01 })
    const after = await api.dayPanchanga({ date: '2000-01-01', place: INPUT.place, settings, instant: r.value.sun.sunrise + 0.01 })
    if (!before.ok || !after.ok) throw new Error('no record')
    expect(before.value.date).toBe('1990-05-13')
    expect(after.value.date).toBe('1990-05-14')
    for (const [p, t] of [[before.value, r.value.sun.sunrise - 0.01], [after.value, r.value.sun.sunrise + 0.01]] as const) expect(p.window.start <= t && t < p.window.end).toBe(true)
  })

  // Added (INT-R Wave 2A close, qa): a day with its sunrise and sunset but no next sunrise (DAY without NIGHT, panchanga
  // §15.0.2) is partly defined. It keeps its vāra, kālas and day parts, its lists run over W to W's end, and its one
  // SUNRISE_POLAR names the next sunrise with what needs it. The mock's notes and availability are compared with the
  // engine's on the days each one's Sun gives (the two Suns set for the last time on different dates).
  it('the last sunrise before the polar night is partly defined, and every polar note is the engine’s (panchanga §15.0.2)', () => {
    initEphemeris(resolve('resources/ephe'))
    const at = (lat: number): ChartInput['place'] => ({ name: 'Tromsø', lat, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' })
    const p = mockDayPanchanga('2026-11-26', at(69.6492), 60, settings)
    if (p.sun.sunrise === null || p.sun.sunset === null) throw new Error('no sunrise')
    for (const list of [p.tithi, p.nakshatra, p.yoga, p.karana]) {
      expect(list[0]!.start).toBeLessThanOrEqual(p.window.start)
      expect(list.at(-1)!.end).toBeGreaterThanOrEqual(p.window.end)
      expect(list.map((x) => x.pastNextSunrise)).toEqual(list.map((_, i) => i === list.length - 1))
      expect(list.some((x) => x.kshaya)).toBe(false)
    }
    expect([p.vara === null, p.udayaTithi, p.rahuKalam === null, p.abhijit !== null || p.vara?.index === 3]).toEqual([false, p.tithi[0]!.index, false, true])
    expect(p.horas.at(-1)!.end).toBeCloseTo(p.sun.sunset, 9)
    const note = (d: DayPanchanga): ChartWarning[] => d.warnings.filter((w) => w.code === 'SUNRISE_POLAR').map((w) => ({ ...w, message: w.message.replace(d.date, '<date>') }))
    const shape = (d: DayPanchanga): unknown => [d.vara === null, d.muhurtas?.day.length, d.muhurtas?.night.length, d.horas.length, d.choghadiya?.day.length, d.choghadiya?.night.length, d.flags]
    expect(note(p).map((w) => [w.data?.missing, w.message.startsWith('No next sunrise at this place for <date>: ')])).toEqual([['nextSunrise', true]])
    const equal60 = mergeCalcSettings({ panchanga: { hora: { system: 'equal60' }, choghadiya: { enabled: false } } })
    for (const s of [mergeCalcSettings({}), equal60]) {
      // [the engine's latitude and date, the mock's], each that Sun's own day.
      for (const [[le, de], [lm, dm]] of [
        [[69.6492, '2026-11-22'], [69.6492, '2026-11-26']], // Tromsø's last sunrise: a Sunday (engine), a Thursday (mock)
        [[69.25, '2026-11-24'], [70.0, '2026-11-24']], // a last sunrise on a Tuesday, whose second durmuhūrta falls at night
        [[69.6492, '2026-12-07'], [69.6492, '2026-12-07']], // the polar night
      ] as const) {
        const e = dayPanchanga(de, at(le), s)
        const m = mockDayPanchanga(dm, at(lm), 60, s)
        expect(note(m), `${dm} ${s.panchanga.hora.system}`).toEqual(note(e))
        expect(shape(m), `${dm} ${s.panchanga.hora.system}`).toEqual(shape(e))
        if (dm === '2026-11-24') expect([e.vara?.index, m.vara?.index, note(m)[0]!.message.includes('Durmuhūrta')]).toEqual([2, 2, true])
      }
    }
  })

  // Added (INT-R Wave 2A close, qa): with the last sunrise's window now [sunrise, sunrise + 1 d), an instant between local
  // mean midnight and that sunrise is the previous day's, and the next morning is still the last sunrise's day (E5
  // `flags.ishta`); before the first sunrise after the polar night no Vedic day runs (the engine's second branch).
  it('with an instant, the Hindu day that holds it at the edges of the polar night (panchanga §15.14)', async () => {
    initEphemeris(resolve('resources/ephe'))
    const s = mergeCalcSettings({})
    const tromso: ChartInput['place'] = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }
    const ask = async (t: number): Promise<DayPanchanga> => {
      const r = await api.dayPanchanga({ date: '2000-01-01', place: tromso, settings: s, instant: t })
      if (!r.ok) throw new Error(r.error.message)
      expect(r.value.window.start <= t && t < r.value.window.end, `W holds ${t}`).toBe(true)
      return r.value
    }
    const sr = mockDayPanchanga('2026-11-26', tromso, 60, s).sun.sunrise!
    expect((await ask(sr - 0.1)).date).toBe('2026-11-25')
    expect((await ask(sr + 0.9)).date).toBe('2026-11-26')
    const night = await ask(sr + 1.1)
    expect([night.date, night.sun.sunrise]).toEqual(['2026-11-27', null])
    const first = mockDayPanchanga('2027-01-16', tromso, 60, s).sun.sunrise!
    const before = await ask(first - 0.05)
    expect([before.date, before.sun.sunrise, before.vara]).toEqual(['2027-01-16', null, null])
    // The engine's words for the same branch, on its own first sunrise (2027-01-19 at Tromsø).
    const eFirst = dayPanchanga('2027-01-19', tromso, s).sun.sunrise!
    const engine = vedicDayPanchanga(eFirst - 0.05, tromso, s)
    const polar = (d: DayPanchanga): ChartWarning[] => d.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    const [mw, ew] = [polar(before)[0]!, polar(engine)[0]!]
    expect([mw.data?.dateSunrise, ew.data?.dateSunrise]).toEqual([first, eFirst])
    const strip = (w: ChartWarning, date: string): ChartWarning => ({ ...w, message: w.message.replace(date, '<date>'), data: { ...w.data, dateSunrise: 0 } })
    expect(strip(mw, '2027-01-16')).toEqual(strip(ew, '2027-01-19'))
    expect(polar(before)).toHaveLength(1)
  })

  it('the transit ledger: Saturn’s crossings in time order and its zones from the natal Moon (mock of transits §3, §4)', async () => {
    const c = await api.computeChart({ input: INPUT, settings })
    if (!c.ok) throw new Error('no chart')
    const start = c.value.time.jdUt
    const end = start + 40 * 365.25
    const r = await api.transitLedger({ input: INPUT, settings, startJdUt: start, endJdUt: end, bodies: ['Sa'], coalesceKey: 'test' })
    if (!r.ok) throw new Error(r.error.message)
    const L = r.value
    expect(L.bodies).toEqual(['Sa'])
    expect(L.natal.moonSign).toBe(c.value.bodies.Mo.sign)
    expect(L.events.every((e) => e.body === 'Sa' && e.jdUt > start && e.jdUt < end)).toBe(true)
    for (let i = 1; i < L.events.length; i++) expect(L.events[i]!.jdUt).toBeGreaterThanOrEqual(L.events[i - 1]!.jdUt)
    // Forty years: Saturn changes sign about 15 times and stations about 76 times.
    expect(L.events.filter((e) => e.kind === 'sign').length).toBeGreaterThan(10)
    expect(L.events.filter((e) => e.kind === 'station').length).toBeGreaterThan(60)
    const ss = L.saturn.sadeSati
    expect(ss.raw.every((x) => [12, 1, 2].includes(x.house!) && x.phase === [12, 1, 2].indexOf(x.house!) + 1)).toBe(true)
    expect(ss.merged.length).toBeGreaterThan(0)
    for (const m of ss.merged) {
      expect(m.phases[0]!.start).toBe(m.start)
      expect(m.phases.at(-1)!.end).toBe(m.end)
    }
    expect(L.saturn.ashtama.raw.every((x) => x.house === 8)).toBe(true)
  })

  // Added (INT-R w2a f2, prior item 12): computeMatch answered NOT_IMPLEMENTED while views/Compare.tsx calls it, so the
  // preview's Compare route could only show the error. The mock now matches the two charts it computes, in the
  // engine's tables and formats, and the Compare model reads every part of the answer.
  it('chart matching: the two charts the preview computes, matched in the formats the Compare route reads', async () => {
    const groomIn: ChartInput = { ...INPUT, name: 'g', dateTime: { year: 1987, month: 2, day: 3, hour: 7, minute: 5, second: 0 } }
    for (const [bride, groom] of [
      [INPUT, groomIn],
      [{ ...INPUT, timeKnown: false }, groomIn],
    ] as const) {
      const r = await api.computeMatch({ bride, groom, settings })
      if (!r.ok) throw new Error(r.error.message)
      const m = r.value
      const b = await api.computeChart({ input: bride, settings })
      const g = await api.computeChart({ input: groom, settings })
      if (!b.ok || !g.ok) throw new Error('no chart')
      expect(sameMoment(m, b.value, g.value)).toBe(true)
      expect(m.total).toBe(Object.values(m.kootas).reduce((x, k) => x + k.points, 0))
      // Updated (INT-R w2a close, W8): the threshold carries the engine's `meetsVaries` (compatibility §5.2.1), false for
      // two known birth times; with an unknown birth day it says whether some instant of that day crosses 18.
      const known = bride.timeKnown !== false
      expect([m.max, m.partial, m.threshold]).toEqual([36, true, { value: 18, meets: m.total >= 18, meetsVaries: known ? false : expect.any(Boolean) }])
      // §5.2.1: nothing varies between two known times; `open` exactly on the unknown-time partner's profile.
      if (known) expect([m.totalVaries, ...Object.values(m.kootas).map((k) => k.varies), ...m.doshas.slice(0, 3).map((x) => x.varies)]).toEqual(Array(12).fill(false))
      expect([m.profiles.bride.open === undefined, m.profiles.groom.open === undefined]).toEqual([known, true])
      expect(m.doshas.map((d) => d.ruleId)).toEqual(['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA'])
      // What the Compare route draws: none of these throws on the mock's rule IDs or basis strings.
      const D = DEFAULT_DISPLAY_SETTINGS
      expect(kootaRows(m, 'en', D)).toHaveLength(8)
      expect(doshaRows(m, settings, 'en', D)).toHaveLength(4)
      expect(kujaHalf(m.kuja.bride, b.value, settings, 'en', 'latin').rows.length).toBe(settings.matching.kuja.references.length)
      expect(moonFacts(m.profiles.groom, 'en', D).pada).toMatch(/^[1-4]$/)
      // An unknown birth time: its Lagna is not assessed and the match says the time is unknown.
      if (bride.timeKnown === false) {
        expect(m.kuja.bride.unavailable).toEqual(['As'])
        expect(warningNotes(m.warnings).map((w) => w.code)).toContain('MATCH_TIME_UNKNOWN')
      }
    }
    // A time the preview cannot resolve says so, as computeChart does.
    const ik = { ...INPUT, timeMode: 'ishtakala' as const, ishtakala: { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 10, vighati: 0 } }
    expect(await api.computeMatch({ bride: ik, groom: groomIn, settings })).toEqual({ ok: false, error: { code: 'NOT_IMPLEMENTED', message: 'Iṣṭakāla time input is not available in the browser preview' } })
  })

  it('chart matching: the mock’s whole answer (profiles, kūṭas, doṣas, Kuja, warnings) is the engine’s for the same charts (300 seeded pairs)', async () => {
    // A seeded walk over birth moments (Park–Miller), so the pairs cover every sign, nakṣatra, pāda and vaśya half.
    let seed = 20261209
    const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
    const variants: CalcSettings[] = [
      settings,
      mergeCalcSettings({ matching: { ashtakoota: { varnaSame: 'half', taraDirection: 'brideToGroom', ganaTable: 'daivajnaManohara' }, kuja: { houseSet: 'union' } } }),
      mergeCalcSettings({ matching: { ashtakoota: { ganaTable: 'transposed' }, kuja: { houseSet: 'dhaneVyaye', houseBasis: 'chalit', cancellations: ['houseSign', 'leoAquarius', 'ownExalt', 'yutiJupiterMoon', 'jupiterMercury', 'cancerLeo', 'parijata', 'pisAqMc'] } } }),
    ]
    const at = (): ChartInput => {
      const t = Date.UTC(1950, 0, 1) + rnd() * 70 * 365.25 * 86_400_000
      const d = new Date(t)
      return { ...INPUT, dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: 0 }, timeKnown: rnd() < 0.15 ? false : undefined }
    }
    let n = 0
    const seen = { totalVaries: 0, exceptionVaries: 0, holdsSometimes: 0, open: 0 }
    for (let i = 0; i < 300; i++) {
      const s = variants[i % variants.length]!
      const [bi, gi] = [at(), at()]
      const b = await api.computeChart({ input: bi, settings: s })
      const g = await api.computeChart({ input: gi, settings: s })
      if (!b.ok || !g.ok) continue
      const bc: ChartResult = b.value
      const gc: ChartResult = g.value
      expect(mockMoonProfile(bc.bodies.Mo.lon)).toEqual(moonProfile(bc.bodies.Mo.lon))
      expect(mockAshtakoota(mockMoonProfile(bc.bodies.Mo.lon), mockMoonProfile(gc.bodies.Mo.lon), s)).toEqual(ashtakoota(moonProfile(bc.bodies.Mo.lon), moonProfile(gc.bodies.Mo.lon), s))
      const mine = mockMatch(bc, gc, s)
      const eng = engineMatch(bc, gc, s)
      expect(mine).toEqual(eng)
      n += 1
      // Added (INT-R w2a close): count the §5.2.1 / §4.5 branches the walk compared, so a walk of known times only
      // could not pass for the unknown-day ones.
      if (eng.totalVaries === true) seen.totalVaries += 1
      if (eng.doshas.some((x) => x.exceptions.some((e) => e.varies === true))) seen.exceptionVaries += 1
      if ([eng.kuja.bride, eng.kuja.groom].some((k) => k.cancellations.some((c) => c.holds === 'sometimes'))) seen.holdsSometimes += 1
      if (eng.profiles.bride.open !== undefined || eng.profiles.groom.open !== undefined) seen.open += 1
    }
    expect(n).toBeGreaterThan(250)
    expect(Object.values(seen).every((x) => x > 0)).toBe(true)
  })

  it('a channel only the app gives says the browser preview lacks it, never "not available yet"', async () => {
    const r = await api.exportLibrary({})
    expect(r).toEqual({ ok: false, error: { code: 'NOT_IMPLEMENTED', message: 'Library export is not available in the browser preview' } })
  })
})
