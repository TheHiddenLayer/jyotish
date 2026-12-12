/**
 * Every external vector of test/fixtures/external/E10a.json (docs/spec/functional.md §4): printed examples (Raman,
 * AIFAS), the V. P. Jain chart as transcribed in PyJHora, a polar-night chart from Drik Panchang positions, and the
 * classical text of BPHS ch. 34 / 44 with PVR's tables. None of the expected values was produced by this repository's
 * code. "contrast" and "published" blocks are other authors and are never asserted as expected values; a contrast
 * table is used only to require a dispute line where it disagrees with a default that no nature word of the verse gives
 * (functional §2.7), and to check that the readings the spec's §2.9 texts and §5 attribute to its authors are theirs.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, DeepPartial, FunctionalPlanet, PlanetId, SevenPlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { badhakaHouse, BPHS34_TABLE, functionalFor, housesRuled } from '@engine/functional'
import { computeNatures, natureTieWarning } from '@engine/natures'
import { abbr, planet, SEVEN, SIGN_ABBR, signOf, tableAfter } from './spec'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

interface Vector {
  id: string
  input: Record<string, unknown>
  settings?: Record<string, unknown>[]
  expected: Record<string, unknown>
  contrast?: Record<string, unknown>
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E10a.json'), 'utf8')) as { package: string; vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E10a.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Record<string, unknown> => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error(`not an object: ${JSON.stringify(x)}`)
  return x as Record<string, unknown>
}
const arr = (x: unknown): unknown[] => {
  if (!Array.isArray(x)) throw new Error(`not an array: ${JSON.stringify(x)}`)
  return x
}
const str = (x: unknown): string => {
  if (typeof x !== 'string') throw new Error(`not a string: ${JSON.stringify(x)}`)
  return x
}

/** {"a.b.c": v} → {a: {b: {c: v}}} merged over the defaults. */
function settingsOf(flat: Record<string, unknown> = {}): CalcSettings {
  const patch: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split('.')
    let node = patch
    parts.slice(0, -1).forEach((k) => {
      node[k] = node[k] ?? {}
      node = rec(node[k])
    })
    node[parts[parts.length - 1] ?? ''] = value
  }
  return mergeCalcSettings(patch as DeepPartial<CalcSettings>)
}

/** "180°53′55″", "311°17′", "Cp 7°52′", "Sc 21°10′23.65″" → degrees [0, 360). */
function lon(s: string): number {
  const m = s.match(/^(?:([A-Z][a-z]) )?(\d+)°(\d+)′(?:([\d.]+)″)?$/)
  if (m === null) throw new Error(`not a longitude: ${s}`)
  const deg = Number(m[2]) + Number(m[3]) / 60 + Number(m[4] ?? 0) / 3600
  return m[1] === undefined ? deg : 30 * signOf(m[1]) + deg
}

function lonsOf(sidereal: Record<string, unknown>): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) out[p] = lon(str(sidereal[p]))
  return out
}

/** A list-valued expected field runs in parallel with the settings list (fixture policy); coTenants is a list itself. */
function pick(field: string, value: unknown, i: number): unknown {
  if (field === 'coTenants') return Array.isArray(value) && Array.isArray(value[0]) ? value[i] : value
  return Array.isArray(value) ? value[i] : value
}

/** The engine's nature record flattened as the fixture writes it. */
function flat(n: ReturnType<typeof computeNatures>['result']['byPlanet'][PlanetId]): Record<string, unknown> {
  return { nature: n.nature, ruleId: n.ruleId, coTenants: n.basis.coTenants, tieBreakUsed: n.basis.tieBreakUsed }
}

/** Asserts every field the fixture gives for each planet (a partial record is checked on its own fields). */
function expectNatures(byPlanet: Record<string, unknown>, got: ReturnType<typeof computeNatures>['result']['byPlanet'], i: number, tag: string): void {
  for (const [p, want] of Object.entries(byPlanet)) {
    const g = flat(got[p as PlanetId])
    for (const [field, value] of Object.entries(rec(want))) expect(g[field], `${tag} ${p}.${field}`).toEqual(pick(field, value, i))
  }
}

/** The fixture's warning record: the chart warning without its message. */
function warningsOf(c: ReturnType<typeof computeNatures>): unknown[] {
  const w = natureTieWarning(c)
  return w === null ? [] : [{ code: w.code, severity: w.severity, data: w.data }]
}

// ---------------------------------------------------------------------------------------------------
// §1 natural natures
// ---------------------------------------------------------------------------------------------------

describe('E10a.json: natural natures (functional §1)', () => {
  it('E10a-NAT-01 Raman Standard Horoscope: Mercury with only the Sun is malefic under every Mercury rule (ORC-B1)', () => {
    const v = vec('E10a-NAT-01')
    const l = lonsOf(rec(v.input.sidereal))
    for (const p of PLANET_IDS) expect(SIGN_ABBR[Math.floor(l[p] / 30)], p).toBe(rec(v.input.signs)[p])
    const settings = v.settings ?? []
    expect(settings).toHaveLength(3)
    settings.forEach((s, i) => {
      const c = computeNatures(l, settingsOf(s).strength.common)
      expectNatures(rec(v.expected.byPlanet), c.result.byPlanet, i, `settings[${i}]`)
      expect(warningsOf(c)).toEqual(v.expected.warnings)
    })
  })

  it('E10a-NAT-02 AIFAS: Mercury with the Sun and Ketu is malefic (majority, nodes off, anyMalefic)', () => {
    const v = vec('E10a-NAT-02')
    const l = lonsOf(rec(v.input.sidereal))
    const settings = v.settings ?? []
    expect(settings).toHaveLength(3)
    settings.forEach((s, i) => expectNatures({ Me: v.expected.Me }, computeNatures(l, settingsOf(s).strength.common).result.byPlanet, i, `settings[${i}]`))
  })

  it('E10a-NAT-03 V. P. Jain: 1–1 tie (Ju 8′, Sa 4°10′): nearest → benefic with the warning; benefic / malefic / anyMalefic', () => {
    const v = vec('E10a-NAT-03')
    const l = lonsOf(rec(v.input.sidereal))
    expect(SIGN_ABBR[Math.floor(l.Me / 30)]).toBe(v.input.mercurySign)
    const settings = v.settings ?? []
    const wantMe = arr(v.expected.Me)
    const wantW = arr(v.expected.warnings)
    expect(settings).toHaveLength(4)
    settings.forEach((s, i) => {
      const c = computeNatures(l, settingsOf(s).strength.common)
      expect(flat(c.result.byPlanet.Me), `settings[${i}]`).toEqual(wantMe[i])
      expect(warningsOf(c), `settings[${i}]`).toEqual(wantW[i])
    })
  })

  describe('E10a-NAT-04 polar night (Tromsø, 2025-12-07 06:30 UT): natures and functional are computed', () => {
    let c: ChartResult
    const v = vec('E10a-NAT-04')
    beforeAll(() => {
      const place = rec(v.input.place)
      c = computeChart(
        {
          name: 'E10a-NAT-04',
          dateTime: { year: 2025, month: 12, day: 7, hour: 7, minute: 30, second: 0 },
          place: { name: str(place.name), lat: Number(place.lat), lon: Number(place.lon), elevation: 0, tz: str(place.tz) },
          timeMode: 'zone',
        },
        settingsOf(rec(v.settings?.[0] ?? {})),
      )
    })

    it('the chart is the almanac moment, in polar night', () => {
      expect(v.input.instantUt).toBe('2025-12-07T06:30:00Z')
      expect(c.time.utcIso?.startsWith('2025-12-07T06:30:00')).toBe(true)
      expect(c.warnings.some((w) => w.code === 'SUNRISE_POLAR')).toBe(true)
      expect(c.strength.shadbala).toBeNull()
      // every body in Drik Panchang's sign (the closest is 8′45″ from a boundary; Drik and the engine differ by seconds)
      const drik = rec(v.input.siderealLahiri)
      for (const p of PLANET_IDS) {
        const key = p === 'Ra' ? 'RaMean' : p === 'Ke' ? 'KeMean' : p
        expect(SIGN_ABBR[c.bodies[p].sign], p).toBe(str(drik[key]).slice(0, 2))
        expect(Math.abs(c.bodies[p].lon - lon(str(drik[key]))), `${p} vs Drik`).toBeLessThan(1 / 60)
      }
    })

    it('natures: nine records as expected (waning Moon; Mercury malefic with Su, Ma, Ve)', () => {
      expect(v.expected.naturesDefined).toBe(true)
      const n = c.natures?.byPlanet
      if (n === undefined) throw new Error('natures not computed for the polar chart')
      expect(Object.keys(n)).toEqual(PLANET_IDS)
      expectNatures(rec(v.expected.byPlanet), n, 0, 'polar')
    })

    it('functional: seven records for the Lagna sign (§4 "Polar chart")', () => {
      const f = c.functional
      if (f === undefined) throw new Error('functional not computed for the polar chart')
      expect(f.lagnaSign).toBe(c.lagna.sign)
      expect(Object.keys(f.byPlanet)).toEqual(SEVEN)
      expect(f).toEqual(functionalFor(c.lagna.sign, 'bphs34-table'))
      // this moment has a Libra Lagna and a waning Moon (Kṛṣṇa Tṛtīyā): the Moon's "auspicious" (34.33, yoga-named) is
      // never shown without the readings that differ (§2.7 Q4: no source grades her so; Q6: PVR's waning Moon neutral)
      expect(c.lagna.sign).toBe(6)
      expect(c.natures?.byPlanet.Mo.nature).toBe('malefic')
      expect(f.byPlanet.Mo).toMatchObject({ verdict: 'auspicious', ref: 'BPHS 34.33', conflict: true })
      expect(f.byPlanet.Mo?.trace.slice(-2)).toEqual(['disputed Q4', 'disputed Q6'])
    })
  })

  it('E10a-NAT-05 Rahu and Ketu are malefic (BPHS 3.11), in any chart', () => {
    const v = vec('E10a-NAT-05')
    expect(v.input.anyChart).toBe(true)
    const charts = [lonsOf(rec(vec('E10a-NAT-01').input.sidereal)), lonsOf(rec(vec('E10a-NAT-03').input.sidereal))]
    for (const l of charts) {
      for (const s of [{}, { 'strength.common.nodesCountForMercury': false }]) {
        const n = computeNatures(l, settingsOf(s).strength.common).result.byPlanet
        for (const p of ['Ra', 'Ke'] as const) expect(flat(n[p])).toEqual(v.expected[p])
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §2 functional natures
// ---------------------------------------------------------------------------------------------------

function lagnaRecords(L: number, basis: 'bphs34-table' | 'derived'): Record<SevenPlanetId, FunctionalPlanet> {
  const out = {} as Record<SevenPlanetId, FunctionalPlanet>
  const f = functionalFor(L, basis).byPlanet
  for (const p of SEVEN) {
    const r = f[p]
    if (r === undefined) throw new Error(`no ${p}`)
    out[p] = r
  }
  return out
}

describe('E10a.json: the BPHS 34 table per Lagna (functional §2.4, FN-01..12)', () => {
  for (let L = 0; L < 12; L++) {
    const id = `E10a-FN-${String(L + 1).padStart(2, '0')}`
    it(`${id} ${SIGN_ABBR[L]}: cells, named rājayoga-kārakas and killers, maraka and kendrādhipati flags`, () => {
      const v = vec(id)
      expect(v.input.lagnaSign).toBe(L)
      const settings = v.settings ?? []
      expect(settings).toHaveLength(1)
      const s = settingsOf(settings[0])
      expect(s.yogas.functional.basis).toBe('bphs34-table')
      const r = lagnaRecords(L, s.yogas.functional.basis)
      for (const [p, w] of Object.entries(rec(v.expected.tableCells))) {
        const want = rec(w)
        const g = r[planet(p)]
        const cell = BPHS34_TABLE[L]?.[planet(p)]
        expect(g.housesRuled, `${p} houses`).toEqual(want.housesRuled)
        expect(housesRuled(L, planet(p))).toEqual(want.housesRuled)
        expect(cell?.kind, `${p} kind`).toBe(want.kind)
        if (want.kind === 'silent') {
          expect(cell?.verdict).toBeNull()
          expect(want.verdict).toBeNull()
          expect(want.ref).toBeNull()
          // the default verdict of a silent cell is the derivation's (§2.5)
          expect(g.ref.startsWith('derived:'), `${p} ref`).toBe(true)
          expect(g.trace).toContainEqual(expect.stringMatching(/^table 34\.\d+-\d+ silent$/))
        } else {
          expect(g.verdict, `${p} verdict`).toBe(want.verdict)
          expect(g.ref, `${p} ref`).toBe(want.ref)
          expect(g.trace, `${p} table line`).toContainEqual(`table ${str(want.ref).replace('BPHS ', '')} ${str(want.kind)} ${str(want.verdict)}`)
        }
      }
      // rājayoga-kārakas named in the verse
      const raja = arr(v.expected.rajayogaKarakaNamed).map(rec)
      expect(SEVEN.filter((p) => r[p].flags.rajayogaKaraka)).toEqual(SEVEN.filter((p) => raja.some((x) => x.planet === p)))
      for (const x of raja) expect(r[planet(str(x.planet))].trace).toContainEqual(`rajayoga ${str(x.ref).replace('BPHS ', '')}`)
      // killers named, with the qualifier (each planet once)
      const killers = arr(v.expected.marakaNamed).map(rec)
      for (const p of SEVEN) {
        const k = killers.filter((x) => x.planet === p)
        const lines = r[p].trace.filter((t) => t.startsWith('maraka named '))
        expect(lines, `${p} maraka named`).toEqual(k.map((x) => `maraka named ${str(x.ref).replace('BPHS ', '')} ${str(x.qualifier)}`))
      }
      // graded planets whose grade the verse qualifies by a condition (§2.4.3, Q16): the trace line, and the verse's
      // full Devanagari in the vector (34.21's first half was once cut with "…")
      const qualified = arr(v.expected.qualifiedNamed).map(rec)
      const sanskrit = str(rec(v).sanskrit)
      for (const p of SEVEN) {
        const q = qualified.filter((x) => x.planet === p)
        const lines = r[p].trace.filter((t) => t.startsWith('qualified '))
        expect(lines, `${p} qualified`).toEqual(q.map((x) => `qualified ${str(x.ref).replace('BPHS ', '')} ${str(x.condition)}`))
        for (const x of q) {
          const verse = str(x.ref).replace('BPHS 34.', '')
          expect(sanskrit).toContain(`${verse} `)
          expect(sanskrit).not.toContain(`${verse} …`)
          expect(r[p].verdict, `${p}: the condition does not change the graded verdict`).toBe(rec(rec(v.expected.tableCells)[p]).verdict)
        }
      }
      // flags as listed (planet order of the list is not significant)
      const set = (x: unknown): SevenPlanetId[] => SEVEN.filter((p) => arr(x).includes(p))
      expect(SEVEN.filter((p) => r[p].flags.maraka)).toEqual(set(v.expected['flags.maraka']))
      expect(SEVEN.filter((p) => r[p].flags.kendradhipati)).toEqual(set(v.expected['flags.kendradhipati']))
      // §2.7 dispute lines: a default verdict not given by a nature word of the verse (kinds yoga-named, excluded,
      // silent) that a contrast table grades otherwise must carry a dispute line (no unrecorded disagreement). A planet
      // absent from a contrast table (PVR's Moon for Ar, Li, Cp) is graded by paksha there, so it always differs.
      const contrast = rec(v.contrast)
      const BUCKET: Record<string, FunctionalPlanet['verdict']> = { benefic: 'auspicious', neutral: 'neutral', malefic: 'malefic' }
      for (const p of SEVEN) {
        const kind = BPHS34_TABLE[L]?.[p].kind
        if (kind === 'graded' || kind === 'association') continue
        const readings = ['PVR-Table30-via-PYJ', 'Raman-via-PYJ'].map((k) => {
          const t = rec(contrast[k])
          const b = Object.keys(BUCKET).find((x) => arr(t[x]).includes(p))
          return b === undefined ? 'paksha' : BUCKET[b]
        })
        const differs = readings.some((x) => x !== r[p].verdict)
        const disputes = r[p].trace.filter((t) => t.startsWith('disputed '))
        if (differs) expect(disputes.length, `${abbr(L)} ${p}: ${r[p].verdict} vs contrast ${readings.join('/')}`).toBeGreaterThan(0)
      }
    })
  }
})

describe('E10a.json: the readings the spec cites for its open questions (functional §2.9, §5 Q6, Q7, Q16)', () => {
  it('E10a-FN-01 34.21: the full first half in the Devanagari, and Aries Jupiter qualified by it', () => {
    const v = vec('E10a-FN-01')
    // BPHS-SKT 34.21: "पारतन्त्र्येण जीवस्य पापकर्मापि निश्चितम् । शुक्रः साक्षान्निहन्ता स्यान्मारकत्वेन लक्षितः"
    expect(str(rec(v).sanskrit)).toContain('21 पारतन्त्र्येण जीवस्य पापकर्मापि निश्चितम् । शुक्रः साक्षान्निहन्ता')
    expect(v.expected.qualifiedNamed).toEqual([{ planet: 'Ju', ref: 'BPHS 34.21', condition: 'dependence' }])
    expect(lagnaRecords(0, 'bphs34-table').Ju.trace).toContain('qualified 34.21 dependence')
  })

  it('E10a-FN-01 Ar Mo: the disputed Q6 text names the readings that differ from her verdict in any phase', () => {
    const v = vec('E10a-FN-01')
    const mo = lagnaRecords(0, 'bphs34-table').Mo
    expect(mo).toMatchObject({ verdict: 'malefic', ref: 'derived:34.10-kendradhipatya' })
    expect(mo.trace).toContain('disputed Q6')
    const row = tableAfter('| Line | Record | Text |').find((r) => r[0] === '`disputed Q6`' && r[1] === 'Ar Mo')
    const text = row?.[2] ?? ''
    // Raman (via PyJHora, bvr[0] neutrals = (1,), the Moon) lists her neutral whatever her phase
    expect(arr(rec(rec(v.contrast)['Raman-via-PYJ']).neutral)).toContain('Mo')
    expect(text).toContain("B. V. Raman's table (as transcribed in PyJHora) lists her neutral")
    // Santhanam p. 348: the sage does not discuss her; mixed results according to association (an angular ruler)
    expect(str(rec(v).notes)).toContain('mixed results by association')
    expect(text).toContain('the sage does not discuss her and that, as an angular ruler, she gives mixed results according to association')
    // PVR: no Moon entry for Aries (graded by paksha): the waning-Moon reading is named too
    expect(Object.values(rec(rec(v.contrast)['PVR-Table30-via-PYJ'])).some((x) => Array.isArray(x) && x.includes('Mo'))).toBe(false)
    expect(text).toContain('P. V. R. Narasimha Rao treats a waning Moon owning a kendra as neutral')
  })

  it('Q7: Santhanam joins 34.28 / 34.30 (two killers) and splits 34.32; PVR and Raman list Cn Sa, Cn Su and Le Mo neutral', () => {
    const named = (id: string): string[] => arr(vec(id).expected.marakaNamed).map((x) => `${str(rec(x).planet)} ${str(rec(x).qualifier)}`)
    expect(named('E10a-FN-04')).toEqual(['Su conditional', 'Sa conditional'])
    expect(named('E10a-FN-05')).toEqual(['Mo conditional', 'Sa conditional'])
    expect(named('E10a-FN-06')).toEqual(['Ve stated'])
    for (const [id, planets] of [['E10a-FN-04', ['Su', 'Sa']], ['E10a-FN-05', ['Mo']]] as const) {
      const c = rec(vec(id).contrast)
      for (const t of ['PVR-Table30-via-PYJ', 'Raman-via-PYJ']) for (const p of planets) expect(arr(rec(c[t]).neutral), `${id} ${t} ${p}`).toContain(p)
    }
    // the literal reading's Cn Sa would be silent and take the derivation (R4) malefic, which neither table gives
    const cnSa = lagnaRecords(3, 'derived').Sa
    expect(cnSa).toMatchObject({ verdict: 'malefic', ref: 'derived:34.6-randhra-trimadaya' })
    // Le Mo (houses [12], hand-derived in FN-05) is a māraka only by the naming in 34.30
    const leMo = rec(rec(vec('E10a-FN-05').expected.tableCells).Mo)
    expect(leMo.housesRuled).toEqual([12])
    expect(arr(vec('E10a-FN-05').expected['flags.maraka'])).toContain('Mo')
  })
})

describe('E10a.json: derivation, bādhaka and māraka (functional §2.3, §2.6)', () => {
  it('E10a-FD-01 yogakārakas per Lagna (PVR Table 30, R2)', () => {
    const v = vec('E10a-FD-01')
    const want = rec(v.expected.yogakaraka)
    for (let L = 0; L < 12; L++) {
      const r = lagnaRecords(L, 'derived')
      const yk = SEVEN.filter((p) => r[p].flags.yogakaraka)
      expect(yk, abbr(L)).toEqual(want[abbr(L)])
      for (const p of yk) {
        expect(r[p].verdict).toBe(v.expected.derivedVerdictOfYogakaraka)
        expect(r[p].ref).toBe(`derived:${str(v.expected.ruleId)}`)
      }
    }
  })

  for (const id of ['E10a-FD-02', 'E10a-FD-03', 'E10a-FD-04']) {
    it(`${id} derived verdicts of the listed cases`, () => {
      const v = vec(id)
      const s = settingsOf(v.settings?.[0])
      expect(s.yogas.functional.basis).toBe('derived')
      const cases = arr(v.input.cases).map(rec)
      const want = arr(v.expected.derived).map(rec)
      expect(want).toHaveLength(cases.length)
      cases.forEach((cs, i) => {
        const L = signOf(str(cs.lagna))
        const p = planet(str(cs.planet))
        const g = lagnaRecords(L, s.yogas.functional.basis)[p]
        const w = want[i] ?? {}
        expect(g.housesRuled, `${str(cs.lagna)} ${p}`).toEqual(cs.housesRuled)
        expect(g.verdict, `${str(cs.lagna)} ${p}`).toBe(w.verdict)
        expect(g.ref, `${str(cs.lagna)} ${p}`).toBe(`derived:${str(w.ruleId)}`)
        if ('kendradhipati' in w) expect(g.flags.kendradhipati, `${str(cs.lagna)} ${p}`).toBe(w.kendradhipati)
      })
    })
  }

  it('E10a-BD-01 the twelve bādhakas (PVR §13.3, Table 31)', () => {
    const v = vec('E10a-BD-01')
    const house = rec(v.expected.badhakaHouse)
    const lord = rec(v.expected.badhaka)
    for (let L = 0; L < 12; L++) {
      const a = abbr(L)
      expect(badhakaHouse(L), a).toBe(house[a])
      const r = lagnaRecords(L, 'bphs34-table')
      expect(SEVEN.filter((p) => r[p].flags.badhaka), a).toEqual([lord[a]])
      expect(r[planet(str(lord[a]))].trace).toContainEqual(`badhaka ${String(house[a])}`)
    }
  })

  it('E10a-MK-01 lords of the 2nd and 7th are mārakas, with the trace lines', () => {
    const v = vec('E10a-MK-01')
    const cases = arr(v.input.cases).map(rec)
    const maraka = arr(v.expected.maraka)
    const lines = arr(v.expected.traceMarakaLines)
    cases.forEach((cs, i) => {
      const g = lagnaRecords(signOf(str(cs.lagna)), 'bphs34-table')[planet(str(cs.planet))]
      expect(g.housesRuled).toEqual(cs.housesRuled)
      expect(g.flags.maraka).toBe(maraka[i])
      expect(g.trace.filter((t) => t.startsWith('maraka '))).toEqual(lines[i])
    })
  })
})

describe('E10a.json coverage', () => {
  it('every vector of the fixture was asserted above (23 vectors)', () => {
    expect(FIXTURE.package).toBe('E10a')
    expect(FIXTURE.vectors).toHaveLength(23)
    expect([...tested].sort()).toEqual(FIXTURE.vectors.map((v) => v.id).sort())
  })
})
