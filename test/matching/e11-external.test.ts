// Every external vector of test/fixtures/external/E11.json (spec docs/spec/compatibility.md §12) against the engine.
// Expected values come from the fixture (MC-KDJ, TIWARI, TRIVEDI, RAMAN-M printed tables, rules and examples;
// PYJHORA as corroboration; the two TIWARI case studies with Moon longitudes from SWE in a throwaway script), never
// from this code. Where a vector gives only the printed fact (a nakshatra, a sign), the test takes a longitude inside
// it ("representativeLon" when the fixture gives one); where a rule reads a graha the vector does not print, that
// graha is parked where no asserted rule can see it, and the parking is named at the call.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, KujaResult, MatchDosha, MatchResult, MoonProfile } from '@shared/types'
import { computeChart, computeChartForInstant } from '@engine/chart'
import { initEphemeris, withUserDeltaT } from '@engine/ephemeris'
import { assessKuja, computeKuja, KUJA_HOUSE_SETS, type KujaAssessment, type KujaDaySigns, type KujaInput } from '@engine/kuja'
import {
  ashtakoota,
  computeMatch,
  KOOTA_MAX,
  KOOTA_NAMES,
  lordsFriendly,
  matchOfPartners,
  moonProfile,
  nearBoundaryWarning,
  nearestMatchBoundary,
  taraRemainders,
  thresholdOf,
  type MatchPartner,
} from '@engine/matching'
import { signLord } from '@engine/dignity'
import { kujaOf, nakLon, neutralKuja, padaCentre, partnerAt, settingsOf, signIdx, signLon, SIGN_IDS, TEST_MOON_SPEED } from './helpers'

interface Vector {
  id: string
  rule: string
  kind: string
  source: string
  locator: string
  input: Record<string, unknown>
  settings: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: number | Record<string, number>
}

const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E11.json'), 'utf8')) as { package: string; vectors: Vector[] }

function vec(id: string): Vector {
  const v = FIX.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`fixture has no vector ${id}`)
  return v
}

/** Every vector id this file checks; the last test asserts it is the whole fixture. */
const CHECKED = new Set<string>()
function vector(id: string): Vector {
  CHECKED.add(id)
  return vec(id)
}

/** The fixture's own nakshatra vocabulary (E11-YONI-01 input, index order 0..26). */
const NAK_NAMES = vec('E11-YONI-01').input['nakshatras'] as string[]
function nakIdx(name: string): number {
  const i = NAK_NAMES.indexOf(name)
  if (i < 0) throw new Error(`unknown nakshatra ${name}`)
  return i
}

/** The fixture's per-nakshatra yoni and gana (E11-YONI-01, E11-GANA-01): to pick a nakshatra with a given value. */
const YONI_BY_NAK = vec('E11-YONI-01').expected['yoni'] as string[]
const GANA_BY_NAK = vec('E11-GANA-01').expected['gana'] as string[]
const VARNA_BY_SIGN = vec('E11-VARNA-01').expected['varna'] as string[]

const profileOfNak = (name: string): MoonProfile => moonProfile(nakLon(nakIdx(name)))
const profileOfYoni = (yoni: string): MoonProfile => moonProfile(nakLon(YONI_BY_NAK.indexOf(yoni)))
const profileOfGana = (gana: string): MoonProfile => moonProfile(nakLon(GANA_BY_NAK.indexOf(gana)))
const profileOfVarna = (varna: string): MoonProfile => moonProfile(signLon(VARNA_BY_SIGN.indexOf(varna)))
/** Vashya class representatives (compatibility §1.1): signs without a half split. */
const CLASS_SIGN: Record<string, string> = { Chatushpada: 'Ar', Manava: 'Ge', Jalachara: 'Cn', Vanachara: 'Le', Keeta: 'Sc' }
const profileOfClass = (c: string): MoonProfile => moonProfile(signLon(signIdx(CLASS_SIGN[c] as string)))
/** A sign owned by each planet (compatibility §0.2 lords). */
const LORD_SIGN: Record<string, string> = { Su: 'Le', Mo: 'Cn', Ma: 'Ar', Me: 'Ge', Ju: 'Sg', Ve: 'Ta', Sa: 'Cp' }
const profileOfLord = (p: string): MoonProfile => moonProfile(signLon(signIdx(LORD_SIGN[p] as string)))

function dosha(doshas: readonly MatchDosha[], id: string): MatchDosha {
  const d = doshas.find((x) => x.ruleId === id)
  if (d === undefined) throw new Error(`no ${id}`)
  return d
}
function exceptionApplies(d: MatchDosha, ruleId: string): boolean | null {
  const x = d.exceptions.find((e) => e.ruleId === ruleId)
  if (x === undefined) throw new Error(`${d.ruleId} lists no ${ruleId}`)
  return x.applies
}

/** A full match of two synthetic partners at Moon longitudes (default navāṃśa-lord strength false, neutral Kuja). */
function matchAt(bLon: number, gLon: number, s: CalcSettings, b: Partial<MatchPartner> = {}, g: Partial<MatchPartner> = {}) {
  return matchOfPartners(partnerAt(bLon, s, b), partnerAt(gLon, s, g), s)
}

/** The first pada centres with the bride in sign `bs` and the groom in `gs`, with different nāḍīs or the same nāḍī. */
function pairInSigns(bs: number, gs: number, nadiShuddhi: boolean): [number, number] {
  for (let bq = 0; bq < 108; bq++) {
    const bLon = padaCentre(bq)
    const b = moonProfile(bLon)
    if (b.sign !== bs) continue
    for (let gq = 0; gq < 108; gq++) {
      const gLon = padaCentre(gq)
      const g = moonProfile(gLon)
      if (g.sign === gs && (b.nadi !== g.nadi) === nadiShuddhi) return [bLon, gLon]
    }
  }
  throw new Error(`no pada pair in ${SIGN_IDS[bs] as string}/${SIGN_IDS[gs] as string} with nadiShuddhi=${String(nadiShuddhi)}`)
}

// ---------------------------------------------------------------------------------------------------
// Kuja inputs
// ---------------------------------------------------------------------------------------------------

/** Kuja input from printed signs; `park` names the grahas the vector does not print and where they are parked. */
function kujaInput(signs: Record<string, string>, park: Partial<Record<'As' | 'Mo' | 'Ve' | 'Ju' | 'Me', string>> = {}): KujaInput {
  const get = (k: 'As' | 'Mo' | 'Ve' | 'Ma' | 'Ju' | 'Me'): number => {
    const v = signs[k] ?? (k === 'Ma' ? undefined : park[k])
    if (v === undefined) throw new Error(`kuja input: ${k} neither printed nor parked`)
    return signIdx(v)
  }
  const s = { As: get('As'), Mo: get('Mo'), Ve: get('Ve'), Ma: get('Ma'), Ju: get('Ju'), Me: get('Me') }
  // Chalit = whole-sign houses from the Lagna (read only under houseBasis 'chalit').
  const bh = (x: number): number => ((x - s.As + 12) % 12) + 1
  return { signs: s, chalit: { Ma: bh(s.Ma), Mo: bh(s.Mo), Ve: bh(s.Ve) }, timeKnown: true, daySigns: null }
}

/** The same input for an unknown birth time with every graha in one sign all day (its printed or parked sign). */
function oneSignDay(i: KujaInput): KujaInput {
  const g = i.signs
  return { ...i, timeKnown: false, daySigns: { Mo: [g.Mo], Ma: [g.Ma], Ve: [g.Ve], Ju: [g.Ju], Me: [g.Me] } }
}

/**
 * A fixture `byReference` written for one known time (`house`, and `cancelledBy` where printed) in the shape of
 * compatibility §4.5: `houses` = [house], and `cancelled` = some rule cancels (one possibility: §4.5).
 */
function knownTimeShape(byRef: Record<string, Record<string, unknown>>): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(byRef).map(([r, e]) => {
      const { house, ...rest } = e
      const out: Record<string, unknown> = { houses: [house], ...rest }
      if (Array.isArray(e['cancelledBy'])) out['cancelled'] = e['cancelledBy'].length > 0
      return [r, out]
    }),
  )
}

/** The Lagna sign id that puts Mars (sign id `ma`) in house `h` (whole sign). */
const lagnaFor = (h: number, ma: string): string => SIGN_IDS[(((signIdx(ma) - (h - 1)) % 12) + 12) % 12] as string

function cancellation(k: KujaResult, ruleId: string): boolean {
  const c = k.cancellations.find((x) => x.ruleId === ruleId)
  if (c === undefined) throw new Error(`cancellation ${ruleId} not enabled`)
  return c.applies
}

// ---------------------------------------------------------------------------------------------------

describe('E11 external vectors: Moon profile (compatibility §1)', () => {
  it('E11-PROFILE-01 (RAMAN-M): Makhā 2 / Śatabhiṣā 2, sign and navāṃśa lords', () => {
    const v = vector('E11-PROFILE-01')
    const s = settingsOf(v.settings)
    const inp = v.input as Record<'bride' | 'groom', { nakshatra: string; pada: number; representativeLon: number }>
    const exp = v.expected as Record<string, unknown>
    const prof: Record<'bride' | 'groom', MoonProfile> = { bride: moonProfile(inp.bride.representativeLon), groom: moonProfile(inp.groom.representativeLon) }
    for (const who of ['bride', 'groom'] as const) {
      const p = prof[who]
      const e = exp[who] as { sign: string; signLord: string; navamsaSign: string; navamsaLord: string }
      expect(p.nakshatra, who).toBe(nakIdx(inp[who].nakshatra))
      expect(p.pada, who).toBe(inp[who].pada)
      expect(SIGN_IDS[p.sign], who).toBe(e.sign)
      expect(p.signLord, who).toBe(e.signLord)
      expect(SIGN_IDS[p.navamsaSign], who).toBe(e.navamsaSign)
      expect(p.navamsaLord, who).toBe(e.navamsaLord)
    }
    expect(ashtakoota(prof.bride, prof.groom, s).grahaMaitri.points).toBe(exp['grahaMaitri.points'])
    expect(lordsFriendly(prof.bride.navamsaLord, prof.groom.navamsaLord)).toBe(exp['navamsaLordsFriendly'])
  })

  it('E11-VARNA-01 (MC-KDJ): varṇa of each sign', () => {
    const v = vector('E11-VARNA-01')
    const signs = v.input['signs'] as string[]
    expect(signs.map((id) => moonProfile(signLon(signIdx(id))).varna)).toEqual(v.expected['varna'])
  })

  it('E11-VASHYA-01 (TIWARI): vaśya class, including the Sagittarius and Capricorn halves', () => {
    const v = vector('E11-VASHYA-01')
    const moons = v.input['moon'] as { sign: string; degInSign: number }[]
    expect(moons.map((m) => moonProfile(30 * signIdx(m.sign) + m.degInSign).vashya)).toEqual(v.expected['vashya'])
  })

  it('E11-YONI-01, E11-GANA-01, E11-NADI-01 (MC-KDJ): yoni, gaṇa and nāḍī of each nakṣatra', () => {
    for (const [id, field] of [
      ['E11-YONI-01', 'yoni'],
      ['E11-GANA-01', 'gana'],
      ['E11-NADI-01', 'nadi'],
    ] as const) {
      const v = vector(id)
      const naks = v.input['nakshatras'] as string[]
      // Every pada of each nakshatra, so a table row cannot depend on the pada.
      for (let pada = 1; pada <= 4; pada++) {
        expect(naks.map((n) => moonProfile(nakLon(nakIdx(n), pada))[field]), `${id} pada ${pada}`).toEqual(v.expected[field])
      }
    }
  })
})

describe('E11 external vectors: the eight kūṭas (compatibility §2)', () => {
  it('E11-VARNA-02 (TIWARI table, varnaSame full) and E11-VARNA-03 (MC-KDJ, half)', () => {
    const v2 = vector('E11-VARNA-02')
    const s2 = settingsOf(v2.settings)
    const cols = v2.input['columns'] as string[]
    for (const [bride, row] of Object.entries(v2.expected['table'] as Record<string, number[]>)) {
      const got = cols.map((groom) => ashtakoota(profileOfVarna(bride), profileOfVarna(groom), s2).varna)
      expect(got.map((k) => k.points), bride).toEqual(row)
      for (const [i, k] of got.entries()) {
        expect(k.basis).toBe(`${bride}/${cols[i] as string}`)
        expect(k.ruleId).toBe('KOOTA-VARNA-MC')
      }
    }
    const v3 = vector('E11-VARNA-03')
    const s3 = settingsOf(v3.settings)
    const pairs = v3.input['pairs'] as { bride: string; groom: string }[]
    const got = pairs.map((p) => ashtakoota(profileOfVarna(p.bride), profileOfVarna(p.groom), s3).varna)
    expect(got.map((k) => k.points)).toEqual(v3.expected['points'])
    for (const k of got) expect(k.ruleId).toBe('KOOTA-VARNA-MC-HALF')
  })

  it('E11-VASHYA-02 (TIWARI): the 5×5 vaśya table, rows bride', () => {
    const v = vector('E11-VASHYA-02')
    const s = settingsOf(v.settings)
    const cols = v.input['columns'] as string[]
    for (const [bride, row] of Object.entries(v.expected['table'] as Record<string, number[]>)) {
      const got = cols.map((groom) => ashtakoota(profileOfClass(bride), profileOfClass(groom), s).vashya)
      expect(got.map((k) => k.points), bride).toEqual(row)
      for (const [i, k] of got.entries()) expect(k.basis).toBe(`${bride}/${cols[i] as string}`)
    }
  })

  it('E11-TARA-01 (MC 6.24, both ways) and E11-TARA-02 (Kaśyapa, bride to groom)', () => {
    const v1 = vector('E11-TARA-01')
    const s1 = settingsOf(v1.settings)
    const p1 = (v1.input['pairs'] as { bride: string; groom: string }[]).map((p) => ashtakoota(profileOfNak(p.bride), profileOfNak(p.groom), s1).tara)
    expect(p1.map((k) => k.basis)).toEqual(v1.expected['r_bg/r_gb'])
    expect(p1.map((k) => k.points)).toEqual(v1.expected['points'])
    for (const k of p1) expect(k.ruleId).toBe('KOOTA-TARA-BOTH')
    const v2 = vector('E11-TARA-02')
    const s2 = settingsOf(v2.settings)
    const pairs2 = v2.input['pairs'] as { bride: string; groom: string }[]
    const p2 = pairs2.map((p) => ashtakoota(profileOfNak(p.bride), profileOfNak(p.groom), s2).tara)
    expect(pairs2.map((p) => taraRemainders(profileOfNak(p.bride), profileOfNak(p.groom)).rBg)).toEqual(v2.expected['r_bg'])
    expect(p2.map((k) => k.points)).toEqual(v2.expected['points'])
    for (const k of p2) expect(k.ruleId).toBe('KOOTA-TARA-BRIDE-TO-GROOM')
  })

  it('E11-YONI-02 (great enemies 0), E11-YONI-03 (same yoni 4)', () => {
    for (const id of ['E11-YONI-02', 'E11-YONI-03']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const pairs = v.input['pairs'] as { bride: string; groom: string }[]
      expect(pairs.map((p) => ashtakoota(profileOfNak(p.bride), profileOfNak(p.groom), s).yoni.points), id).toEqual(v.expected['points'])
    }
    // E11-YONI-02's yoni names are those of its nakshatra pairs (the seven MC 6.26 pairs).
    const v = vec('E11-YONI-02')
    const names = (v.input['pairs'] as { bride: string; groom: string }[]).map((p) => `${profileOfNak(p.bride).yoni}-${profileOfNak(p.groom).yoni}`)
    expect(names).toEqual(v.input['yoniPairs'])
  })

  it('E11-YONI-04, E11-YONI-05 (PYJHORA, corroborating): off-enemy cells and the two disputed cells', () => {
    const v4 = vector('E11-YONI-04')
    const s4 = settingsOf(v4.settings)
    const pairs4 = (v4.input['pairs'] as string[]).map((p) => p.split('-') as [string, string])
    expect(pairs4.map(([a, b]) => ashtakoota(profileOfYoni(a), profileOfYoni(b), s4).yoni.points)).toEqual(v4.expected['points'])
    // The table is symmetric (INV-040): the reverse order gives the same cells.
    expect(pairs4.map(([a, b]) => ashtakoota(profileOfYoni(b), profileOfYoni(a), s4).yoni.points)).toEqual(v4.expected['points'])
    const v5 = vector('E11-YONI-05')
    const s5 = settingsOf(v5.settings)
    const pairs5 = v5.input['pairs'] as { bride: string; groom: string }[]
    expect(pairs5.map((p) => ashtakoota(profileOfYoni(p.bride), profileOfYoni(p.groom), s5).yoni.points)).toEqual(v5.expected['points'])
  })

  it('E11-MAITRI-01 (TIWARI ready reckoner; OCR-lost cells skipped), E11-MAITRI-02 (Su–Mo = 5), E11-MAITRI-03 (RAMAN-M)', () => {
    const v1 = vector('E11-MAITRI-01')
    const s1 = settingsOf(v1.settings)
    const cols = v1.input['columns'] as string[]
    let compared = 0
    for (const [bride, row] of Object.entries(v1.expected['table'] as Record<string, (number | null)[]>)) {
      for (const [i, want] of row.entries()) {
        if (want === null) continue // lost in the OCR of TIWARI p. 152
        const groom = cols[i] as string
        expect(ashtakoota(profileOfLord(bride), profileOfLord(groom), s1).grahaMaitri.points, `${bride}/${groom}`).toBe(want)
        compared++
      }
    }
    expect(compared).toBe(47)
    const v2 = vector('E11-MAITRI-02')
    const inp = v2.input as Record<'bride' | 'groom', { sign: string }>
    const k = ashtakoota(moonProfile(signLon(signIdx(inp.bride.sign))), moonProfile(signLon(signIdx(inp.groom.sign))), settingsOf(v2.settings)).grahaMaitri
    expect(k.points).toBe(v2.expected['points'])
    expect(k.basis).toBe(v2.expected['basis'])
    expect(k.ruleId).toBe('KOOTA-MAITRI-NAISARGIKA')
    // E11-MAITRI-03: Mṛgaśirā in Taurus (its Taurus part, 53°20′–60°) and Dhaniṣṭhā in Capricorn (293°20′–300°).
    const v3 = vector('E11-MAITRI-03')
    const b = moonProfile(55)
    const g = moonProfile(295)
    expect([NAK_NAMES[b.nakshatra], SIGN_IDS[b.sign], NAK_NAMES[g.nakshatra], SIGN_IDS[g.sign]]).toEqual(['Mrigashira', 'Ta', 'Dhanishtha', 'Cp'])
    expect(ashtakoota(b, g, settingsOf(v3.settings)).grahaMaitri.points).toBe(v3.expected['points'])
  })

  it('E11-GANA-02/03/04: the three gaṇa tables, rows bride', () => {
    for (const [id, ruleId] of [
      ['E11-GANA-02', 'KOOTA-GANA-PITAMBARA'],
      ['E11-GANA-03', 'KOOTA-GANA-DM'],
      ['E11-GANA-04', 'KOOTA-GANA-TRANSPOSED'],
    ] as const) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const cols = v.input['columns'] as string[]
      for (const [bride, row] of Object.entries(v.expected['table'] as Record<string, number[]>)) {
        const got = cols.map((groom) => ashtakoota(profileOfGana(bride), profileOfGana(groom), s).gana)
        expect(got.map((k) => k.points), `${id} ${bride}`).toEqual(row)
        for (const [i, k] of got.entries()) {
          expect(k.ruleId).toBe(ruleId)
          expect(k.basis).toBe(`${bride}/${cols[i] as string}`)
        }
      }
    }
  })

  it('E11-BHAKOOT-01 (MC-KDJ Pītāmbarā cakra rows Ar–Cn)', () => {
    const v = vector('E11-BHAKOOT-01')
    const s = settingsOf(v.settings)
    const cols = v.input['columns'] as string[]
    for (const bride of v.input['rowsSigns'] as string[]) {
      const got = cols.map((groom) => ashtakoota(moonProfile(signLon(signIdx(bride))), moonProfile(signLon(signIdx(groom))), s).bhakoot.points)
      expect(got, bride).toEqual(v.expected[bride])
    }
  })

  it('E11-NADI-02 (RAMAN-M): Mṛgaśirā / Dhaniṣṭhā both Madhya, 0 points', () => {
    const v = vector('E11-NADI-02')
    const [bn, gn] = v.input['bride/groom'] as [string, string]
    const b = profileOfNak(bn)
    const g = profileOfNak(gn)
    expect([b.nadi, g.nadi]).toEqual(v.expected['nadi'])
    expect(ashtakoota(b, g, settingsOf(v.settings)).nadi.points).toBe(v.expected['points'])
  })

  it('E11-NADI-03 (MC-KDJ p. 345): Aśvinī–Hasta, same nāḍī rejects every bhakūṭa exception', () => {
    const v = vector('E11-NADI-03')
    const s = settingsOf(v.settings)
    const inp = v.input as Record<'bride' | 'groom', { nakshatra: string; representativeLon: number }>
    // Every exception that could apply is given its best chance: both navāṃśa lords strong.
    const m = matchAt(inp.bride.representativeLon, inp.groom.representativeLon, s, { navamsaLordStrong: true }, { navamsaLordStrong: true })
    expect(NAK_NAMES[m.profiles.bride.nakshatra]).toBe(inp.bride.nakshatra)
    expect(NAK_NAMES[m.profiles.groom.nakshatra]).toBe(inp.groom.nakshatra)
    expect(m.kootas.nadi.points).toBe(v.expected['nadi.points'])
    expect(m.kootas.bhakoot.basis).toBe(v.expected['bhakoot.basis'])
    const nadi = dosha(m.doshas, 'DOSHA-NADI')
    const bhak = dosha(m.doshas, 'DOSHA-BHAKOOT')
    expect(nadi.present).toBe(v.expected['DOSHA-NADI.present'])
    expect(bhak.present).toBe(v.expected['DOSHA-BHAKOOT.present'])
    // "every … exception applies: false": all eight bhakūṭa and all three nāḍī exceptions are listed, none applies.
    expect(v.expected['everyBhakootException.applies']).toBe(false)
    expect(v.expected['everyNadiException.applies']).toBe(false)
    expect(bhak.exceptions).toHaveLength(8)
    expect(bhak.exceptions.filter((e) => e.applies)).toEqual([])
    expect(nadi.exceptions).toHaveLength(3)
    expect(nadi.exceptions.filter((e) => e.applies)).toEqual([])
  })

  it('E11-TOTAL-03 (MC 6.21): maxima 1..8, sum 36', () => {
    const v = vector('E11-TOTAL-03')
    expect(KOOTA_MAX).toEqual(v.expected['max'])
    expect(KOOTA_NAMES.reduce((a, k) => a + KOOTA_MAX[k], 0)).toBe(v.expected['sum'])
    const m = matchAt(10, 200, settingsOf(v.settings))
    expect(Object.keys(m.kootas)).toEqual(Object.keys(v.expected['max'] as object))
    for (const k of KOOTA_NAMES) expect(m.kootas[k].max).toBe((v.expected['max'] as Record<string, number>)[k])
    expect(m.max).toBe(v.expected['sum'])
  })

  it('E11-THRESH-01 (TIWARI p. 147): 18 is the first total that meets the convention', () => {
    const v = vector('E11-THRESH-01')
    expect((v.input['totals'] as number[]).map((t) => thresholdOf(t).meets)).toEqual(v.expected['meets'])
    for (const t of v.input['totals'] as number[]) expect(thresholdOf(t).value).toBe(18)
  })
})

describe('E11 external vectors: TIWARI case studies (compatibility §2, §3.1, §5.1)', () => {
  beforeAll(() => initEphemeris(resolve('resources/ephe')))

  interface Birth {
    date: string
    time: string
    tz: string
    place: string
  }
  type Who = 'bride' | 'groom'
  interface CaseInput {
    bride: Birth
    groom: Birth
    'moonLon (SWE, Lahiri)': Record<Who, number>
    sweInstant: Record<Who, { jdUt: number; deltaTDays: number }>
  }
  const coords = (b: Birth): { lat: number; lon: number } => {
    const m = /\(([\d.]+) N, ([\d.]+) E/.exec(b.place)
    if (m === null) throw new Error(`no coordinates in ${b.place}`)
    return { lat: Number(m[1]), lon: Number(m[2]) }
  }
  /** The app path: printed civil date and clock time in the printed zone (coordinates from the fixture's place note). */
  function civilInput(name: string, b: Birth): ChartInput {
    const [year, month, day] = b.date.split('-').map(Number) as [number, number, number]
    const [hour, minute] = b.time.split(':').map(Number) as [number, number]
    return { name, dateTime: { year, month, day, hour, minute, second: 0 }, place: { name: b.place.split(' (')[0] as string, ...coords(b), elevation: 0, tz: b.tz }, timeMode: 'zone' }
  }
  /** The SWE script's instant and ΔT (fixture `sweInstant`), fixed in SE as the cross-check harness does. */
  function sweChart(name: string, b: Birth, at: { jdUt: number; deltaTDays: number }, s: CalcSettings): ChartResult {
    const c = coords(b)
    const kase = { id: name, jd_ut: at.jdUt, lat: c.lat, lon: c.lon, alt: 0, tz_offset_hours: 5.5 }
    return withUserDeltaT(at.deltaTDays, () => computeChartForInstant(kase, s, () => at.deltaTDays * 86400))
  }
  function charts(v: Vector): { s: CalcSettings; swe: Record<Who, ChartResult>; app: Record<Who, ChartResult> } {
    const s = settingsOf(v.settings)
    const inp = v.input as unknown as CaseInput
    const tol = (v.tolerance as Record<string, number>)['moonLon'] as number
    const swe = { bride: sweChart('bride', inp.bride, inp.sweInstant.bride, s), groom: sweChart('groom', inp.groom, inp.sweInstant.groom, s) }
    for (const who of ['bride', 'groom'] as const) {
      expect(Math.abs(swe[who].bodies.Mo.lon - inp['moonLon (SWE, Lahiri)'][who]), `${who} Moon`).toBeLessThanOrEqual(tol)
    }
    const app = {
      bride: computeChart(civilInput('bride', inp.bride), s, { sensitivity: false }),
      groom: computeChart(civilInput('groom', inp.groom), s, { sensitivity: false }),
    }
    return { s, swe, app }
  }
  const profileText = (p: MoonProfile): string => `${NAK_NAMES[p.nakshatra] as string} ${p.pada}, ${SIGN_IDS[p.sign] as string}`
  const breakdown = (m: MatchResult): Record<string, number> => Object.fromEntries(KOOTA_NAMES.map((k) => [k, m.kootas[k].points]))

  it('E11-TOTAL-01 (TIWARI case 23): printed total 28, pada-bheda, groom near Viśākhā', () => {
    const v = vector('E11-TOTAL-01')
    const { s, swe, app } = charts(v)
    const exp = v.expected as { total: number; kootas: Record<string, number>; profiles: Record<Who, string>; 'DOSHA-NADI': Record<string, boolean>; warnings: Record<string, unknown>[] }
    const arcTol = (v.tolerance as Record<string, number>)['arcmin'] as number
    // Both paths reproduce the printed facts; the warning's arc is compared at the fixture's instant only (the app
    // path's Moon differs by the UTC-to-UT1 step and the ΔT table, fixture `sweInstant`).
    for (const [path, c] of [
      ['swe', swe],
      ['app', app],
    ] as const) {
      const m = computeMatch(c.bride, c.groom, s)
      expect(profileText(m.profiles.bride), path).toBe(exp.profiles.bride)
      expect(profileText(m.profiles.groom), path).toBe(exp.profiles.groom)
      expect(breakdown(m), path).toEqual(exp.kootas)
      expect(m.total, path).toBe(exp.total)
      expect(m.threshold.meets, path).toBe(true)
      expect(m.partial, path).toBe(true)
      const nadi = dosha(m.doshas, 'DOSHA-NADI')
      expect(nadi.present, path).toBe(exp['DOSHA-NADI']['present'])
      for (const id of ['NADI-X-PADA-BHEDA', 'NADI-X-RASHI-AIKYA', 'NADI-X-NAKSHATRA-AIKYA']) expect(exceptionApplies(nadi, id), `${path} ${id}`).toBe(exp['DOSHA-NADI'][id])
      expect(m.warnings.map((w) => w.code), path).toEqual(exp.warnings.map((w) => w['code']))
      for (const [i, w] of exp.warnings.entries()) {
        const d = m.warnings[i]?.data ?? {}
        expect([d['partner'], d['boundaryLon'], d['kind']], path).toEqual([w['partner'], w['boundaryLon'], w['kind']])
        if (path === 'swe') {
          expect(Math.abs((d['arcmin'] as number) - (w['arcmin'] as number)), 'arcmin').toBeLessThanOrEqual(arcTol)
          // §5.1 text, its time from the Moon speed of the fixture's SWE script (the engine's speed at that instant).
          expect(Math.abs(c.groom.bodies.Mo.speedLon - (w['moonSpeed (SWE, deg/day)'] as number)), 'Moon speed').toBeLessThanOrEqual(1e-5)
          expect(m.warnings[i]?.message, 'message').toBe(w['message'])
        }
      }
    }
  })

  it('E11-TOTAL-02 (TIWARI case 24): printed total 8 only under the Pītāmbarā gaṇa table', () => {
    const v = vector('E11-TOTAL-02')
    const { s, swe, app } = charts(v)
    const exp = v.expected as { total: number; kootas: Record<string, number>; profiles: Record<Who, string>; totalUnderOtherGanaTables: Record<string, number> }
    const full = (p: MoonProfile): string => `${profileText(p)} (${p.vashya}, ${p.yoni}, ${p.gana}, ${p.nadi})`
    for (const [path, c] of [
      ['swe', swe],
      ['app', app],
    ] as const) {
      const m = computeMatch(c.bride, c.groom, s)
      expect(full(m.profiles.bride), path).toBe(exp.profiles.bride)
      expect(full(m.profiles.groom), path).toBe(exp.profiles.groom)
      expect(breakdown(m), path).toEqual(exp.kootas)
      expect(m.total, path).toBe(exp.total)
      expect(m.threshold.meets, path).toBe(false)
      expect(m.warnings, path).toEqual([]) // the groom is 27′ from the Mūla boundary
      for (const [table, total] of Object.entries(exp.totalUnderOtherGanaTables)) {
        const s2 = settingsOf({ ...v.settings, 'matching.ashtakoota.ganaTable': table })
        expect(computeMatch(c.bride, c.groom, s2).total, `${path} ${table}`).toBe(total)
      }
    }
  })
})

describe('E11 external vectors: doṣa exceptions (compatibility §3)', () => {
  it('E11-NADIX-01..05 (MC 6.37, Pīyūṣadhārā and Keśavārka examples)', () => {
    for (const id of ['E11-NADIX-01', 'E11-NADIX-02', 'E11-NADIX-03', 'E11-NADIX-04', 'E11-NADIX-05']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const inp = v.input as Record<'bride' | 'groom', { representativeLon: number; nakshatra: string; pada: number; sign: string }>
      const m = matchAt(inp.bride.representativeLon, inp.groom.representativeLon, s)
      for (const who of ['bride', 'groom'] as const) {
        const p = m.profiles[who]
        expect([NAK_NAMES[p.nakshatra], p.pada, SIGN_IDS[p.sign]], `${id} ${who}`).toEqual([inp[who].nakshatra, inp[who].pada, inp[who].sign])
        expect(p.nadi, `${id} ${who}`).toBe(v.expected['nadi'])
      }
      const nadi = dosha(m.doshas, 'DOSHA-NADI')
      expect(nadi.present, id).toBe(v.expected['DOSHA-NADI.present'])
      for (const x of ['NADI-X-RASHI-AIKYA', 'NADI-X-NAKSHATRA-AIKYA', 'NADI-X-PADA-BHEDA']) expect(exceptionApplies(nadi, x), `${id} ${x}`).toBe(v.expected[x])
      if ('DOSHA-GANA.present' in v.expected) {
        const gana = dosha(m.doshas, 'DOSHA-GANA')
        expect(gana.present, id).toBe(v.expected['DOSHA-GANA.present'])
        expect(exceptionApplies(gana, 'GANA-X-RASHI-AIKYA'), id).toBe(v.expected['GANA-X-RASHI-AIKYA'])
      }
      // MC 6.37 exceptions never change the nāḍī points (§2.8).
      expect(m.kootas.nadi.points).toBe(0)
    }
  })

  it('E11-BHAKX-01 (ekādhipatya pairs; never in 5/9)', () => {
    const v = vector('E11-BHAKX-01')
    const s = settingsOf(v.settings)
    const pairs = v.input['pairs'] as [string, string][]
    const kinds = v.input['bhakoot'] as string[]
    for (const [i, [a, b]] of pairs.entries()) {
      expect(signLord(signIdx(a)) === signLord(signIdx(b)), `${a}-${b}`).toBe((v.expected['sameLord'] as boolean[])[i])
      for (const shuddhi of [true, false]) {
        const [bl, gl] = pairInSigns(signIdx(a), signIdx(b), shuddhi)
        const m = matchAt(bl, gl, s)
        const bh = dosha(m.doshas, 'DOSHA-BHAKOOT')
        expect(new Set(m.kootas.bhakoot.basis.split('/')), `${a}-${b}`).toEqual(new Set((kinds[i] as string).split('/')))
        expect(bh.present).toBe(true)
        // "true when the two nadis differ (nadi-shuddhi)"
        expect(exceptionApplies(bh, 'BHAKOOT-X-EKADHIPATYA'), `${a}-${b} shuddhi=${shuddhi}`).toBe(shuddhi)
      }
    }
    // No pair of signs 5/9 apart has one lord.
    let fiveNine = 0
    for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) if ((y - x + 12) % 12 === 4 && signLord(x) === signLord(y)) fiveNine++
    expect(fiveNine).toBe(v.expected['fivenineSameLordPairs'])
  })

  it('E11-BHAKX-02 (rāśīśa maitrī: Pi–Le, Ar–Sg, Pi–Ar)', () => {
    const v = vector('E11-BHAKX-02')
    const s = settingsOf(v.settings)
    const pairs = v.input['pairs'] as [string, string][]
    for (const [i, [a, b]] of pairs.entries()) {
      const lords = [signLord(signIdx(a)), signLord(signIdx(b))]
      expect(lords).toEqual((v.expected['lords'] as string[][])[i])
      expect(lordsFriendly(lords[0] as never, lords[1] as never)).toBe((v.expected['mutualFriends'] as boolean[])[i])
      const [bl, gl] = pairInSigns(signIdx(a), signIdx(b), true)
      const m = matchAt(bl, gl, s)
      expect(new Set(m.kootas.bhakoot.basis.split('/'))).toEqual(new Set(((v.input['bhakoot'] as string[])[i] as string).split('/')))
      expect(exceptionApplies(dosha(m.doshas, 'DOSHA-BHAKOOT'), 'BHAKOOT-X-RASHISHA-MAITRI'), `${a}-${b}`).toBe(true)
    }
  })

  it('E11-BHAKX-03 (MC-KDJ p. 345): Bharaṇī 1 / Hasta 1, friendly navāṃśa lords', () => {
    const v = vector('E11-BHAKX-03')
    const s = settingsOf(v.settings)
    const [x, y] = v.input['bride/groom (order not printed)'] as { nakshatra: string; pada: number; representativeLon: number }[] as [
      { nakshatra: string; pada: number; representativeLon: number },
      { nakshatra: string; pada: number; representativeLon: number },
    ]
    // The order is not printed: both orders (every listed flag is symmetric, INV-040).
    for (const [b, g, basis] of [
      [x, y, '6/8'],
      [y, x, '8/6'],
    ] as const) {
      const m = matchAt(b.representativeLon, g.representativeLon, s)
      expect([NAK_NAMES[m.profiles.bride.nakshatra], m.profiles.bride.pada]).toEqual([b.nakshatra, b.pada])
      expect(m.kootas.bhakoot.basis).toBe(basis)
      const bh = dosha(m.doshas, 'DOSHA-BHAKOOT')
      expect(bh.present).toBe(v.expected['DOSHA-BHAKOOT.present'])
      for (const id of ['BHAKOOT-X-AMSHESHA-MAITRI', 'BHAKOOT-X-EKADHIPATYA', 'BHAKOOT-X-RASHISHA-MAITRI', 'BHAKOOT-X-TARA-SHUDDHI', 'BHAKOOT-X-MITRA-SHADASHTAKA']) {
        expect(exceptionApplies(bh, id), id).toBe(v.expected[id])
      }
    }
    const m = matchAt(x.representativeLon, y.representativeLon, s)
    expect(v.expected['bhakoot.basis']).toBe('6/8')
    expect([m.profiles.bride.navamsaLord, m.profiles.groom.navamsaLord]).toEqual(v.expected['navamsaLords'])
    expect([m.profiles.bride.nadi, m.profiles.groom.nadi]).toEqual(v.expected['nadi'])
  })

  it('E11-BHAKX-04 (mitra vs vaira ṣaḍaṣṭaka) and E11-BHAKX-05 (auspicious vs inauspicious dvirdvādaśa)', () => {
    for (const [id, rule, lists, expKey] of [
      ['E11-BHAKX-04', 'BHAKOOT-X-MITRA-SHADASHTAKA', ['mitra', 'vaira'], 'BHAKOOT-X-MITRA-SHADASHTAKA (nadis differ)'],
      ['E11-BHAKX-05', 'BHAKOOT-X-SHUBHA-DVIRDVADASHA', ['good', 'bad'], 'applies (nadis differ)'],
    ] as const) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      for (const list of lists) {
        const pairs = v.input[list] as [string, string][]
        const want = (v.expected[expKey] as Record<string, boolean[]>)[list] as boolean[]
        for (const [i, [a, b]] of pairs.entries()) {
          for (const [bs, gs] of [
            [a, b],
            [b, a],
          ] as const) {
            const [bl, gl] = pairInSigns(signIdx(bs), signIdx(gs), true)
            const m = matchAt(bl, gl, s)
            const bh = dosha(m.doshas, 'DOSHA-BHAKOOT')
            expect(bh.present, `${id} ${bs}-${gs}`).toBe(true)
            expect(exceptionApplies(bh, rule), `${id} ${list} ${bs}-${gs}`).toBe(want[i])
          }
        }
      }
    }
    // BHAKX-04 parity check: the sign from which the other is 6th is even (sign number) for mitra, odd for vaira.
    const v4 = vec('E11-BHAKX-04')
    const sixthFrom = ([a, b]: [string, string]): number => ((signIdx(b) - signIdx(a) + 12) % 12 === 5 ? signIdx(a) : signIdx(b))
    const evenNumber = (i: number): boolean => (i + 1) % 2 === 0
    expect((v4.input['mitra'] as [string, string][]).every((p) => evenNumber(sixthFrom(p)))).toBe(true)
    expect((v4.input['vaira'] as [string, string][]).every((p) => !evenNumber(sixthFrom(p)))).toBe(true)
  })

  it('E11-BHAKX-06 (tārā-śuddhi: mutual tārās among 2, 4, 6, 8, 9)', () => {
    const v = vector('E11-BHAKX-06')
    const s = settingsOf(v.settings)
    const rBgs = v.input['r_bg'] as number[]
    const wantGb = v.expected['r_gb'] as number[]
    const wantShuddhi = v.expected['taraShuddhi'] as boolean[]
    for (const [i, r] of rBgs.entries()) {
      // The first pada pair with this r_bg, a bhakūṭa doṣa and different nāḍīs (so the exception is evaluated).
      let found = false
      for (let bq = 0; bq < 108 && !found; bq++) {
        for (let gq = 0; gq < 108 && !found; gq++) {
          const bl = ((bq + 0.5) * 10) / 3
          const gl = ((gq + 0.5) * 10) / 3
          const b = moonProfile(bl)
          const g = moonProfile(gl)
          if (taraRemainders(b, g).rBg !== r || b.nadi === g.nadi) continue
          const m = matchAt(bl, gl, s)
          const bh = dosha(m.doshas, 'DOSHA-BHAKOOT')
          if (!bh.present) continue
          found = true
          expect(taraRemainders(b, g).rGb, `r_bg ${r}`).toBe(wantGb[i])
          expect(exceptionApplies(bh, 'BHAKOOT-X-TARA-SHUDDHI'), `r_bg ${r}`).toBe(wantShuddhi[i])
        }
      }
      expect(found, `a pair with r_bg ${r}`).toBe(true)
    }
  })

  it('E11-BHAKX-07 (TIWARI reading: full vaśya cancels)', () => {
    const v = vector('E11-BHAKX-07')
    const s = settingsOf(v.settings)
    const pairs = v.input['pairs'] as { bride: { sign: string }; groom: { sign: string } }[]
    for (const [i, p] of pairs.entries()) {
      const [bl, gl] = pairInSigns(signIdx(p.bride.sign), signIdx(p.groom.sign), true)
      const m = matchAt(bl, gl, s)
      // The fixture names the relation (unordered); the basis is directional, bride first.
      expect(new Set(m.kootas.bhakoot.basis.split('/'))).toEqual(new Set(((v.expected['bhakoot'] as string[])[i] as string).split('/')))
      expect(m.kootas.vashya.points).toBe((v.expected['vashya.points'] as number[])[i])
      expect(exceptionApplies(dosha(m.doshas, 'DOSHA-BHAKOOT'), 'BHAKOOT-X-RASHI-VASHYA')).toBe((v.expected['rashiVashya'] as boolean[])[i])
    }
  })

  it('E11-GANAX-01, E11-GANAX-02 (gaṇa exceptions)', () => {
    for (const id of ['E11-GANAX-01', 'E11-GANAX-02']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const inp = v.input as Record<'bride' | 'groom', { nakshatra: string; pada: number; sign: string; representativeLon: number }>
      const m = matchAt(inp.bride.representativeLon, inp.groom.representativeLon, s)
      for (const who of ['bride', 'groom'] as const) {
        const p = m.profiles[who]
        expect([NAK_NAMES[p.nakshatra], p.pada, SIGN_IDS[p.sign]], `${id} ${who}`).toEqual([inp[who].nakshatra, inp[who].pada, inp[who].sign])
      }
      expect([m.profiles.bride.gana, m.profiles.groom.gana]).toEqual(v.expected['gana'])
      expect([m.profiles.bride.signLord, m.profiles.groom.signLord]).toEqual(v.expected['signLords'])
      expect([m.profiles.bride.navamsaLord, m.profiles.groom.navamsaLord]).toEqual(v.expected['navamsaLords'])
      expect(m.kootas.bhakoot.points).toBe(v.expected['bhakoot.points'])
      if ('bhakoot.basis' in v.expected) expect(m.kootas.bhakoot.basis).toBe(v.expected['bhakoot.basis'])
      const gana = dosha(m.doshas, 'DOSHA-GANA')
      expect(gana.present).toBe(v.expected['DOSHA-GANA.present'])
      for (const x of ['GANA-X-LORDS-MAITRI', 'GANA-X-GARGA', 'GANA-X-RASHI-AIKYA']) expect(exceptionApplies(gana, x), `${id} ${x}`).toBe(v.expected[x])
    }
  })
})

describe('E11 external vectors: natal Kuja (compatibility §4) and the match-level Kuja doṣa (§3.4)', () => {
  it('E11-KUJA-SET-01/02/03: the three house sets', () => {
    for (const id of ['E11-KUJA-SET-01', 'E11-KUJA-SET-02', 'E11-KUJA-SET-03']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      expect(KUJA_HOUSE_SETS[s.matching.kuja.houseSet], id).toEqual(v.expected['houses'])
      expect(neutralKuja(s).houses, id).toEqual(v.expected['houses'])
    }
  })

  it('E11-KUJA-REF-01 (RAMAN-M): Lagna, Moon and Venus counted separately', () => {
    const v = vector('E11-KUJA-REF-01')
    // Jupiter and Mercury are not printed: parked in Aries, where neither is with Mars (Cp) nor aspects it.
    const k = computeKuja(kujaInput(v.input['signs'] as Record<string, string>, { Ju: 'Ar', Me: 'Ar' }), settingsOf(v.settings))
    expect(k.byReference).toEqual(knownTimeShape(v.expected['byReference'] as Record<string, Record<string, unknown>>))
    expect(k.references).toEqual(['As', 'Mo', 'Ve'])
    expect(k.unavailable).toEqual([])
  })

  it('E11-KUJA-X-01 (TRIVEDI): Mars 7th in Cancer from a Capricorn Lagna', () => {
    const v = vector('E11-KUJA-X-01')
    // Not printed and not asserted: Mo, Ve, Ju, Me parked in Taurus.
    const k = computeKuja(kujaInput(v.input['signs'] as Record<string, string>, { Mo: 'Ta', Ve: 'Ta', Ju: 'Ta', Me: 'Ta' }), settingsOf(v.settings))
    expect(k.byReference).toMatchObject(knownTimeShape(v.expected['byReference'] as Record<string, Record<string, unknown>>))
    for (const id of ['KUJA-X-HOUSE-SIGN', 'KUJA-X-LEO-AQ', 'KUJA-X-OWN-EXALT']) expect(cancellation(k, id), id).toBe(v.expected[id])
  })

  it('E11-KUJA-X-02 (TRIVEDI preface): Mars 7th in Scorpio, aspected by Jupiter from each sign that aspects Scorpio', () => {
    const v = vector('E11-KUJA-X-02')
    const s = settingsOf(v.settings)
    for (const ju of ['Cn', 'Ta', 'Pi']) {
      // Not printed: Mo, Ve in Ar; Mercury in Ge (neither with Mars nor aspecting Scorpio), so only Jupiter can apply.
      const k = computeKuja(kujaInput({ ...(v.input['signs'] as Record<string, string>), Ju: ju }, { Mo: 'Ar', Ve: 'Ar', Me: 'Ge' }), s)
      expect(k.byReference).toMatchObject(knownTimeShape(v.expected['byReference'] as Record<string, Record<string, unknown>>))
      for (const id of ['KUJA-X-OWN-EXALT', 'KUJA-X-JU-ME', 'KUJA-X-HOUSE-SIGN']) expect(cancellation(k, id), `${id} Ju ${ju}`).toBe(v.expected[id])
    }
  })

  it('E11-KUJA-X-03 (TRIVEDI horoscopes 61, 76 and preface): all eight cancellations enabled', () => {
    const v = vector('E11-KUJA-X-03')
    const s = settingsOf(v.settings)
    for (const [i, c] of (v.input['charts'] as Record<string, string>[]).entries()) {
      // Not printed: Mo, Ve, Ju, Me parked in Ge (no asserted rule reads them).
      const k = computeKuja(kujaInput(c, { Mo: 'Ge', Ve: 'Ge', Ju: 'Ge', Me: 'Ge' }), s)
      expect(k.byReference.As?.houses).toEqual([(v.expected['house'] as number[])[i]])
      expect(k.byReference.As?.inSet).toBe(true)
      for (const id of ['KUJA-X-HOUSE-SIGN', 'KUJA-X-OWN-EXALT', 'KUJA-X-PARIJATA', 'KUJA-X-7PI-8AQ']) {
        expect(cancellation(k, id), `${id} chart ${i}`).toBe((v.expected[id] as boolean[])[i])
      }
    }
  })

  it('E11-KUJA-X-04 (RAMAN-M pp. 99–100): the house-and-sign list and Leo/Aquarius', () => {
    const v = vector('E11-KUJA-X-04')
    const s = settingsOf({ ...v.settings, 'matching.kuja.references': ['As'] })
    const park = { Mo: 'Ge', Ve: 'Ge', Ju: 'Ge', Me: 'Ge' }
    for (const [i, [h, ma]] of (v.input['houseSign'] as [number, string][]).entries()) {
      const k = computeKuja(kujaInput({ Ma: ma, As: lagnaFor(h, ma) }, park), s)
      expect(k.byReference.As?.houses).toEqual([h])
      expect(k.byReference.As?.inSet).toBe(true)
      expect(cancellation(k, 'KUJA-X-HOUSE-SIGN'), `${h} ${ma}`).toBe((v.expected['KUJA-X-HOUSE-SIGN'] as boolean[])[i])
    }
    for (const [i, ma] of (v.input['leoAq'] as string[]).entries()) {
      const k = computeKuja(kujaInput({ Ma: ma, As: ma }, park), s)
      expect(cancellation(k, 'KUJA-X-LEO-AQ'), ma).toBe((v.expected['KUJA-X-LEO-AQ'] as boolean[])[i])
    }
  })

  it('E11-KUJA-X-05 (RAMAN-M: with Jupiter or the Moon) and E11-KUJA-X-06 (Jātaka Candrikā: with or aspected by Jupiter or Mercury)', () => {
    for (const [id, rule] of [
      ['E11-KUJA-X-05', 'KUJA-X-YUTI-JU-MO'],
      ['E11-KUJA-X-06', 'KUJA-X-JU-ME'],
    ] as const) {
      const v = vector(id)
      const s = settingsOf({ ...v.settings, 'matching.kuja.references': ['As'] })
      for (const [i, c] of (v.input['cases'] as Record<string, string>[]).entries()) {
        // Lagna = Mars's sign (house 1, in the set). Unprinted grahas parked in Aries: Jupiter there aspects Le, Li,
        // Sg and Mercury Li, so neither is with, or aspects, Mars in Gemini; the Moon in Aries is not with Mars.
        const k = computeKuja(kujaInput({ ...c, As: c['Ma'] as string }, { Mo: 'Ar', Ve: 'Ar', Ju: 'Ar', Me: 'Ar' }), s)
        expect(cancellation(k, rule), `${id} case ${i}`).toBe((v.expected[rule] as boolean[])[i])
      }
    }
  })

  it('E11-KUJA-X-07/08/09 (TRIVEDI; default-off rules enabled one at a time)', () => {
    const park = { Mo: 'Ge', Ve: 'Ge', Ju: 'Ge', Me: 'Ge' }
    const v7 = vector('E11-KUJA-X-07')
    const s7 = settingsOf({ ...v7.settings, 'matching.kuja.references': ['As'] })
    for (const [i, ma] of (v7.input['Ma'] as string[]).entries()) {
      const k = computeKuja(kujaInput({ Ma: ma, As: ma }, park), s7)
      expect(k.cancellations.map((c) => c.ruleId)).toEqual(['KUJA-X-CN-LE'])
      expect(cancellation(k, 'KUJA-X-CN-LE'), ma).toBe((v7.expected['KUJA-X-CN-LE'] as boolean[])[i])
    }
    for (const [id, rule] of [
      ['E11-KUJA-X-08', 'KUJA-X-PARIJATA'],
      ['E11-KUJA-X-09', 'KUJA-X-7PI-8AQ'],
    ] as const) {
      const v = vector(id)
      const s = settingsOf({ ...v.settings, 'matching.kuja.references': ['As'] })
      for (const [i, [h, ma]] of (v.input['houseSign'] as [number, string][]).entries()) {
        const k = computeKuja(kujaInput({ Ma: ma, As: lagnaFor(h, ma) }, park), s)
        expect(k.byReference.As?.inSet).toBe(true)
        expect(k.cancellations.map((c) => c.ruleId)).toEqual([rule])
        expect(cancellation(k, rule), `${id} ${h} ${ma}`).toBe((v.expected[rule] as boolean[])[i])
      }
    }
  })

  it('E11-KUJA-SAMYA-01 (RAMAN-M p. 99): Kuja in both charts', () => {
    const v = vector('E11-KUJA-SAMYA-01')
    const s = settingsOf(v.settings)
    // Bride: Mars (Ar) in the set from the Lagna only (Lagna Ar → 1st; Moon Pi → 2nd; Venus Aq → 3rd).
    // Groom: from the Moon and Venus only (Lagna Pi → 2nd; Moon Ar → 1st; Venus Li → 7th). Ju, Me parked in Ge.
    const ab = assessKuja(kujaInput({ Ma: 'Ar', As: 'Ar', Mo: 'Pi', Ve: 'Aq' }, { Ju: 'Ge', Me: 'Ge' }), s)
    const ag = assessKuja(kujaInput({ Ma: 'Ar', As: 'Pi', Mo: 'Ar', Ve: 'Li' }, { Ju: 'Ge', Me: 'Ge' }), s)
    const [bride, groom] = [ab.result, ag.result]
    const inp = v.input as Record<'bride' | 'groom', { inSetReferences: string[] }>
    expect((['As', 'Mo', 'Ve'] as const).filter((r) => bride.byReference[r]?.inSet === true)).toEqual(inp.bride.inSetReferences)
    expect((['As', 'Mo', 'Ve'] as const).filter((r) => groom.byReference[r]?.inSet === true)).toEqual(inp.groom.inSetReferences)
    const m = matchOfPartners(partnerAt(10, s, kujaOf(ab)), partnerAt(200, s, kujaOf(ag)), s)
    const k = dosha(m.doshas, 'DOSHA-KUJA')
    const exp = v.expected['DOSHA-KUJA'] as { present: boolean; basis: string; 'KUJA-X-SAMYA': boolean }
    expect(k.present).toBe(exp.present)
    expect(k.basis).toBe(exp.basis)
    expect(exceptionApplies(k, 'KUJA-X-SAMYA')).toBe(exp['KUJA-X-SAMYA'])
    expect(m.kuja).toEqual({ bride, groom })
  })

  /** The §3.4 facts of a vector's partner, read from its natal Kuja. */
  const refsOf = (k: KujaResult): { inSetReferences: string[]; unavailableReferences: string[] } => ({
    inSetReferences: (['As', 'Mo', 'Ve'] as const).filter((r) => k.byReference[r]?.inSet === true),
    unavailableReferences: [...k.unavailable],
  })
  type SamyaInput = Record<'bride' | 'groom', { timeKnown: boolean; inSetReferences: string[]; unavailableReferences: string[] }>
  type SamyaExpected = { present: boolean | null; basis: string; 'KUJA-X-SAMYA': boolean | null }

  it('E11-KUJA-SAMYA-02 (RAMAN-M p. 99): the bride’s Lagna not assessed, the groom in the set — sāmya undetermined', () => {
    const v = vector('E11-KUJA-SAMYA-02')
    const s = settingsOf(v.settings)
    const inp = v.input as unknown as SamyaInput
    // Bride (time unknown, every graha in one sign all day): Mars in Ge, 3rd from the Moon (Ar) and from Venus (Ar);
    // the Lagna cannot be computed. Groom: Mars (Ar) 1st from the Moon (Ar), 7th from Venus (Li), 2nd from the Lagna
    // (Pi). Ju, Me parked in Ge.
    expect([inp.bride.timeKnown, inp.groom.timeKnown]).toEqual([false, true])
    const ab = assessKuja(oneSignDay(kujaInput({ Ma: 'Ge', Mo: 'Ar', Ve: 'Ar' }, { As: 'Ar', Ju: 'Ge', Me: 'Ge' })), s)
    const ag = assessKuja(kujaInput({ Ma: 'Ar', As: 'Pi', Mo: 'Ar', Ve: 'Li' }, { Ju: 'Ge', Me: 'Ge' }), s)
    const [bride, groom] = [ab.result, ag.result]
    expect(refsOf(bride)).toEqual({ inSetReferences: inp.bride.inSetReferences, unavailableReferences: inp.bride.unavailableReferences })
    expect(refsOf(groom)).toEqual({ inSetReferences: inp.groom.inSetReferences, unavailableReferences: inp.groom.unavailableReferences })
    const exp = v.expected['DOSHA-KUJA'] as SamyaExpected
    for (const [b, g, basis] of [
      [ab, ag, exp.basis],
      [ag, ab, exp.basis.split('/').reverse().join('/')], // roles swapped: the same verdicts (INV-040)
    ] as const) {
      const k = dosha(matchOfPartners(partnerAt(10, s, kujaOf(b)), partnerAt(200, s, kujaOf(g)), s).doshas, 'DOSHA-KUJA')
      expect(k.present).toBe(exp.present)
      expect(k.basis).toBe(basis)
      expect(exceptionApplies(k, 'KUJA-X-SAMYA')).toBe(exp['KUJA-X-SAMYA'])
    }
  })

  it('E11-KUJA-SAMYA-03 (RAMAN-M p. 99): chalit, the bride not assessed, the groom without Kuja — present undetermined, sāmya false', () => {
    const v = vector('E11-KUJA-SAMYA-03')
    const s = settingsOf(v.settings)
    expect(s.matching.kuja.houseBasis).toBe('chalit')
    const inp = v.input as unknown as SamyaInput
    // Bride (time unknown, every graha in one sign all day): no bhāva can be computed. Groom: Lagna Ar; Mars in Ge
    // (bhāva 3), Moon and Venus in Ar (bhāva 1), so Mars is 3rd from every reference. Ju, Me parked in Ge.
    expect([inp.bride.timeKnown, inp.groom.timeKnown]).toEqual([false, true])
    const ab = assessKuja(oneSignDay(kujaInput({ Ma: 'Ge', Mo: 'Ar', Ve: 'Ar' }, { As: 'Ar', Ju: 'Ge', Me: 'Ge' })), s)
    const ag = assessKuja(kujaInput({ Ma: 'Ge', As: 'Ar', Mo: 'Ar', Ve: 'Ar' }, { Ju: 'Ge', Me: 'Ge' }), s)
    const [bride, groom] = [ab.result, ag.result]
    expect(refsOf(bride)).toEqual({ inSetReferences: inp.bride.inSetReferences, unavailableReferences: inp.bride.unavailableReferences })
    expect(refsOf(groom)).toEqual({ inSetReferences: inp.groom.inSetReferences, unavailableReferences: inp.groom.unavailableReferences })
    const exp = v.expected['DOSHA-KUJA'] as SamyaExpected
    for (const [b, g, basis] of [
      [ab, ag, exp.basis],
      [ag, ab, exp.basis.split('/').reverse().join('/')],
    ] as const) {
      const k = dosha(matchOfPartners(partnerAt(10, s, kujaOf(b)), partnerAt(200, s, kujaOf(g)), s).doshas, 'DOSHA-KUJA')
      expect(k.present).toBe(exp.present)
      expect(k.basis).toBe(basis)
      expect(exceptionApplies(k, 'KUJA-X-SAMYA')).toBe(exp['KUJA-X-SAMYA'])
    }
  })

  it('E11-KUJA-CHALIT-01 (TRIVEDI p. 37): 9th in the rāśi chart, 8th in the bhāva chart', () => {
    const v = vector('E11-KUJA-CHALIT-01')
    const inp = v.input as { wholeSignHouseOfMars: number; chalitBhavaOfMars: number; reference: string }
    expect(inp.reference).toBe('As')
    // Lagna Ar, Mars in the sign 9th from it (Sg) but in the 8th bhāva; the other grahas parked in Ge (bhāva 3).
    const input: KujaInput = {
      signs: { As: 0, Mo: 2, Ve: 2, Ma: inp.wholeSignHouseOfMars - 1, Ju: 2, Me: 2 },
      chalit: { Ma: inp.chalitBhavaOfMars, Mo: 3, Ve: 3 },
      timeKnown: true,
      daySigns: null,
    }
    for (const basis of ['wholeSign', 'chalit'] as const) {
      const k = computeKuja(input, settingsOf({ ...v.settings, 'matching.kuja.houseBasis': basis }))
      expect(k.houseBasis).toBe(basis)
      expect(k.byReference.As).toMatchObject(knownTimeShape({ As: (v.expected as Record<string, Record<string, unknown>>)[basis] as Record<string, unknown> })['As'] as object)
    }
  })
})

describe('E11 external vectors: Kuja over an unknown birth day (compatibility §3.4, §4.3, §4.5, §5.2)', () => {
  beforeAll(() => initEphemeris(resolve('resources/ephe')))

  interface DayBirth {
    date: string
    time: string | null
    timeKnown?: boolean
    tz: string
    place: string
  }
  interface PartnerExpected {
    unavailable: string[]
    byReference: KujaResult['byReference']
    cancellations?: Record<string, string[]>
    MATCH_TIME_UNKNOWN?: string
  }
  interface DoshaExpected {
    present: boolean | null
    basis: string
    'KUJA-X-SAMYA': boolean | null
    'KUJA-X-NATAL-CANCELLED': boolean | null
  }
  const SWE_GROOM = 'groom (SWE, Lahiri; Lagna by swe.houses_ex)'

  /** The app path for a fixture birth: civil date (and clock time; noon when the time is unknown) in the printed zone. */
  function birthInput(name: string, b: DayBirth): ChartInput {
    const m = /\(([\d.]+) N, ([\d.]+) E/.exec(b.place)
    if (m === null) throw new Error(`no coordinates in ${b.place}`)
    const [year, month, day] = b.date.split('-').map(Number) as [number, number, number]
    const [hour, minute] = b.time === null ? [12, 0] : (b.time.split(':').map(Number) as [number, number])
    const place = { name: b.place.split(' (')[0] as string, lat: Number(m[1]), lon: Number(m[2]), elevation: 0, tz: b.tz }
    return { name, dateTime: { year, month, day, hour, minute, second: 0 }, place, timeMode: 'zone', ...(b.timeKnown === false ? { timeKnown: false } : {}) }
  }
  /** The signs an arc meets (compatibility §4.3 S_P), written out here: floor(lo/30) … floor(hi/30), mod 12. */
  const arcSigns = (a: { lo: number; hi: number }): string[] => {
    const out = new Set<number>()
    for (let k = Math.floor(a.lo / 30); k <= Math.floor(a.hi / 30); k++) out.add(((k % 12) + 12) % 12)
    return [...out].sort((x, y) => x - y).map((i) => SIGN_IDS[i] as string)
  }
  const sign = (lon: number): string => SIGN_IDS[Math.floor((((lon % 360) + 360) % 360) / 30)] as string

  function checkPartner(who: string, k: KujaResult, e: PartnerExpected): void {
    expect(k.unavailable, who).toEqual(e.unavailable)
    expect(k.byReference, who).toEqual(e.byReference)
    if (e.cancellations !== undefined) {
      expect(Object.fromEntries(k.cancellations.map((c) => [c.ruleId, c.references])), who).toEqual(e.cancellations)
      for (const c of k.cancellations) expect(c.applies, `${who} ${c.ruleId}`).toBe(c.references.length > 0)
    }
  }
  function checkDosha(who: string, m: MatchResult, e: DoshaExpected): void {
    const d = dosha(m.doshas, 'DOSHA-KUJA')
    expect([d.present, d.basis], who).toEqual([e.present, e.basis])
    expect([exceptionApplies(d, 'KUJA-X-SAMYA'), exceptionApplies(d, 'KUJA-X-NATAL-CANCELLED')], who).toEqual([e['KUJA-X-SAMYA'], e['KUJA-X-NATAL-CANCELLED']])
  }

  it('E11-KUJA-DAY-01, E11-KUJA-DAY-02 (computed charts; the day signs and the groom from SWE)', () => {
    for (const id of ['E11-KUJA-DAY-01', 'E11-KUJA-DAY-02']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const inp = v.input
      const dayKey = Object.keys(inp).find((k) => k.startsWith('bride day (SWE'))
      if (dayKey === undefined) throw new Error(`${id}: no SWE day`)
      const day = inp[dayKey] as Record<'Mo' | 'Ma' | 'Ve' | 'Ju' | 'Me' | 'nakshatras', string[]> & Record<'moonLon00h' | 'moonLon24h', number>
      const swe = inp[SWE_GROOM] as Record<'As' | 'Mo' | 'Ma' | 'Ve' | 'Ju' | 'Me', [string, number]>
      const bride = computeChart(birthInput('bride', inp['bride'] as DayBirth), s, { sensitivity: false })
      const groom = computeChart(birthInput('groom', inp['groom'] as DayBirth), s, { sensitivity: false })
      // The app's birth day and the groom's chart are the ones SWE gives (signs; the groom's longitudes within 0.01°).
      const u = bride.unknownTime
      if (u === undefined || u === null) throw new Error(`${id}: the bride has no unknownTime`)
      expect(u.moonSigns.map((a) => SIGN_IDS[a.value]), `${id} Mo`).toEqual(day.Mo)
      for (const p of ['Ma', 'Ve', 'Ju', 'Me'] as const) expect(arcSigns(u.arcs[p]), `${id} ${p}`).toEqual(day[p])
      expect(u.moonNakshatras.map((a) => NAK_NAMES[a.value]), `${id} nakṣatras`).toEqual(day.nakshatras)
      // The day's Moon at 00:00 and 24:00 IST as SWE gives it, to 1e-3° (Wave 2A close: both 24:00 values were misquoted
      // by about 0.005° and nothing read them).
      expect(Math.abs(u.arcs.Mo.lo - day.moonLon00h), `${id} Moon at 00:00`).toBeLessThan(1e-3)
      expect(Math.abs(u.arcs.Mo.hi - day.moonLon24h), `${id} Moon at 24:00`).toBeLessThan(1e-3)
      const glon = { As: groom.lagna.lon, Mo: groom.bodies.Mo.lon, Ma: groom.bodies.Ma.lon, Ve: groom.bodies.Ve.lon, Ju: groom.bodies.Ju.lon, Me: groom.bodies.Me.lon }
      for (const [p, [sg, lon]] of Object.entries(swe)) {
        const got = glon[p as keyof typeof glon]
        expect(sign(got), `${id} groom ${p}`).toBe(sg)
        expect(Math.abs(got - lon), `${id} groom ${p} longitude`).toBeLessThan(0.01)
      }
      const m = computeMatch(bride, groom, s)
      const e = v.expected as { bride: PartnerExpected; groom: PartnerExpected; 'DOSHA-KUJA': DoshaExpected }
      checkPartner(`${id} bride`, m.kuja.bride, e.bride)
      checkPartner(`${id} groom`, m.kuja.groom, e.groom)
      checkDosha(id, m, e['DOSHA-KUJA'])
      expect(m.warnings.find((w) => w.code === 'MATCH_TIME_UNKNOWN' && w.data?.['partner'] === 'bride')?.message, id).toBe(e.bride.MATCH_TIME_UNKNOWN)
      expect(m.warnings.some((w) => w.code === 'MATCH_TIME_UNKNOWN' && w.data?.['partner'] === 'groom'), id).toBe(false)
    }
  })

  it('E11-NEAR-02 (computed charts; the facts from SWE): an unknown birth time near a boundary gets MATCH_TIME_UNKNOWN only (§5.1, §5.2)', () => {
    const v = vector('E11-NEAR-02')
    const s = settingsOf(v.settings)
    const inp = v.input
    const day = inp['bride day (SWE, Lahiri), 1990-01-02 00:00-24:00 IST'] as Record<'Mo' | 'Ma' | 'Ve' | 'Ju' | 'Me' | 'nakshatras', string[]> & {
      moonLon00h: number
      moonLon24h: number
      moonLonNoon: number
      noonArcminToBoundary: number
      boundaryLon: number
    }
    const sweGroom = inp['groom (SWE, Lahiri)'] as { Mo: number }
    const bride = computeChart(birthInput('bride', inp['bride'] as DayBirth), s, { sensitivity: false })
    const groom = computeChart(birthInput('groom', inp['groom'] as DayBirth), s, { sensitivity: false })
    // The app's facts are SWE's: the bride's working-moment (noon) Moon inside the 10′ orb, her day, the groom's Moon.
    // (The app converts civil UTC to UT1 and uses SE 2.10.04's ΔT: its Moon differs from the script's by ~1e-5°, §12.)
    expect(Math.abs(bride.bodies.Mo.lon - day.moonLonNoon)).toBeLessThan(1e-3)
    const near = nearestMatchBoundary(bride.bodies.Mo.lon)
    expect(near.boundaryLon).toBe(day.boundaryLon)
    expect(Math.abs(near.arcmin - day.noonArcminToBoundary)).toBeLessThan(0.01)
    // With a known birth time the same Moon would fire (the precondition the convention removes).
    expect(nearBoundaryWarning('bride', bride.bodies.Mo.lon, bride.bodies.Mo.speedLon)?.data?.['boundaryLon']).toBe(day.boundaryLon)
    const u = bride.unknownTime
    if (u === undefined || u === null) throw new Error('E11-NEAR-02: the bride has no unknownTime')
    expect(u.moonSigns.map((a) => SIGN_IDS[a.value])).toEqual(day.Mo)
    expect(u.moonNakshatras.map((a) => NAK_NAMES[a.value])).toEqual(day.nakshatras)
    for (const p of ['Ma', 'Ve', 'Ju', 'Me'] as const) expect(arcSigns(u.arcs[p]), p).toEqual(day[p])
    // The Moon's arc over the day (§5.2.1 reads it), to 1e-3° as the groom's Moon: the app's UT1 and ΔT move the Moon
    // by about 1e-5° (Wave 2A close: the 0.01° this check had hid a misquoted 24:00 Moon in E11-VARIES-01).
    expect([Math.abs(u.arcs.Mo.lo - day.moonLon00h) < 1e-3, Math.abs(u.arcs.Mo.hi - day.moonLon24h) < 1e-3]).toEqual([true, true])
    expect(Math.abs(groom.bodies.Mo.lon - sweGroom.Mo)).toBeLessThan(1e-3)
    const e = v.expected as { warnings: [string, string][]; MATCH_TIME_UNKNOWN: { data: Record<string, unknown>; message: string }; swappedWarnings: [string, string][] }
    const m = computeMatch(bride, groom, s)
    expect(m.warnings.map((w) => [w.code, w.data?.['partner']])).toEqual(e.warnings)
    expect(m.warnings[0]?.data).toEqual(e.MATCH_TIME_UNKNOWN.data)
    expect(m.warnings[0]?.message).toBe(e.MATCH_TIME_UNKNOWN.message)
    const w = computeMatch(groom, bride, s)
    expect(w.warnings.map((x) => [x.code, x.data?.['partner']])).toEqual(e.swappedWarnings)
    expect(w.warnings[0]?.message).toBe(e.MATCH_TIME_UNKNOWN.message.replace("The bride's", "The groom's"))
  })

  it('E11-VARIES-01 (computed charts; the facts from SWE): what the birth day changes, kūṭa by kūṭa (§5.2.1), and the Kuja `holds` (§4.5)', () => {
    const v = vector('E11-VARIES-01')
    const s = settingsOf(v.settings)
    const inp = v.input
    const day = inp['bride day (SWE, Lahiri), 1992-01-08 00:00-24:00 IST'] as { moonLon00h: number; moonLon24h: number } & Record<'Su' | 'Me' | 'Ve' | 'Ma', string[]>
    const sweGroom = inp['groom (SWE, Lahiri)'] as { Mo: [string, number]; nakshatra: string; pada: number; navamsaSign: string }
    type Cell = { cell: string; arc: [number, number]; varna: string; vashya: string; yoni: string; gana: string; nadi: string; navamsaLord: string | string[]; points: Record<string, number>; taraBasis: string; bhakootBasis: string; total: number }
    const e = v.expected as {
      cells: Cell[]
      kootaVaries: Record<string, boolean>
      totalVaries: boolean
      meetsVaries: boolean
      doshaVaries: Record<string, boolean>
      ganaExceptionVaries: Record<string, boolean>
      brideOpen: Record<string, boolean>
      swappedKootaVaries: Record<string, boolean>
      brideKujaHolds: Record<string, string>
      groomKujaHolds: Record<string, string>
    }
    const bride = computeChart(birthInput('bride', inp['bride'] as DayBirth), s, { sensitivity: false })
    const groom = computeChart(birthInput('groom', inp['groom'] as DayBirth), s, { sensitivity: false })
    const u = bride.unknownTime
    if (u === undefined || u === null) throw new Error('E11-VARIES-01: the bride has no unknownTime')
    // The app's day is SWE's: the Moon's arc over the window (to 1e-3° as the groom's Moon; the app's UT1 and ΔT move it
    // by about 1e-5°) and the day signs of her possible navāṃśa lords (the Moon's own is its cell's sign, §5.2.1).
    expect(Math.abs(u.arcs.Mo.lo - day.moonLon00h)).toBeLessThan(1e-3)
    expect(Math.abs(u.arcs.Mo.hi - day.moonLon24h)).toBeLessThan(1e-3)
    for (const p of ['Su', 'Me', 'Ve', 'Ma'] as const) expect(arcSigns(u.arcs[p]), p).toEqual(day[p])
    const g = moonProfile(groom.bodies.Mo.lon)
    expect(Math.abs(groom.bodies.Mo.lon - sweGroom.Mo[1])).toBeLessThan(1e-3)
    expect([SIGN_IDS[g.sign], NAK_NAMES[g.nakshatra], g.pada, SIGN_IDS[g.navamsaSign]]).toEqual([sweGroom.Mo[0], sweGroom.nakshatra, sweGroom.pada, sweGroom.navamsaSign])
    // The hand table (§5.2.1): every Moon inside each row's arc has the row's profile and kūṭa points against the groom.
    for (const c of e.cells) {
      for (let j = 0; j < 8; j++) {
        const lon = c.arc[0] + ((c.arc[1] - c.arc[0]) * (j + 0.5)) / 8
        const p = moonProfile(lon)
        const lords = typeof c.navamsaLord === 'string' ? [c.navamsaLord] : c.navamsaLord
        expect([p.varna, p.vashya, p.yoni, p.gana, p.nadi], `${c.cell} ${lon}`).toEqual([c.varna, c.vashya, c.yoni, c.gana, c.nadi])
        expect(lords, `${c.cell} ${lon}`).toContain(p.navamsaLord)
        const k = ashtakoota(p, g, s)
        expect(Object.fromEntries(KOOTA_NAMES.map((n) => [n, k[n].points])), `${c.cell} ${lon}`).toEqual(c.points)
        expect([k.tara.basis, k.bhakoot.basis], `${c.cell} ${lon}`).toEqual([c.taraBasis, c.bhakootBasis])
        expect(KOOTA_NAMES.reduce((a, n) => a + k[n].points, 0)).toBe(c.total)
      }
    }
    const m = computeMatch(bride, groom, s)
    const variesOf = (r: MatchResult): Record<string, boolean | undefined> => Object.fromEntries(KOOTA_NAMES.map((n) => [n, r.kootas[n].varies]))
    expect(variesOf(m)).toEqual(e.kootaVaries)
    expect([m.totalVaries, m.threshold.meetsVaries]).toEqual([e.totalVaries, e.meetsVaries])
    expect(e.cells.map((c) => c.total)).toContain(m.total)
    for (const [id, want] of Object.entries(e.doshaVaries)) expect(dosha(m.doshas, id).varies, id).toBe(want)
    expect(dosha(m.doshas, 'DOSHA-KUJA').varies).toBeUndefined()
    expect(dosha(m.doshas, 'DOSHA-KUJA').exceptions.map((x) => x.varies)).toEqual([undefined, undefined])
    // The working moment (local noon) is in Dhaniṣṭhā 2, Capricorn: the gaṇa doṣa is present, so its rows are listed.
    const gana = dosha(m.doshas, 'DOSHA-GANA')
    expect([m.profiles.bride.nakshatra, m.profiles.bride.pada, m.profiles.bride.sign, gana.present]).toEqual([nakIdx('Dhanishtha'), 2, signIdx('Cp'), true])
    expect(Object.fromEntries(gana.exceptions.map((x) => [x.ruleId, x.varies]))).toEqual(e.ganaExceptionVaries)
    expect(m.profiles.bride.open).toEqual(e.brideOpen)
    expect(m.profiles.groom.open).toBeUndefined()
    // Roles swapped: varṇa no longer varies (a Vaiśya or Śūdra groom against a Śūdra bride scores 1 either way).
    const w = computeMatch(groom, bride, s)
    expect(variesOf(w)).toEqual(e.swappedKootaVaries)
    expect([w.profiles.bride.open, w.profiles.groom.open]).toEqual([undefined, e.brideOpen])
    const holdsOf = (k: KujaResult): Record<string, string | undefined> => Object.fromEntries(k.cancellations.map((c) => [c.ruleId, c.holds]))
    expect(holdsOf(m.kuja.bride)).toEqual(e.brideKujaHolds)
    expect(holdsOf(m.kuja.groom)).toEqual(e.groomKujaHolds)
    // Soundness on real charts: the bride born at known times spread over the day. Every fact the unknown-time match
    // marks as not varying is the known-time match's, and every known-time total is one of the table's.
    for (const time of ['00:05', '06:00', '13:40', '13:50', '23:55']) {
      const known = computeChart(birthInput('bride', { ...(inp['bride'] as DayBirth), time, timeKnown: true }), s, { sensitivity: false })
      const mk = computeMatch(known, groom, s)
      expect(Object.values(variesOf(mk)).every((x) => x === false), time).toBe(true)
      expect([mk.totalVaries, mk.threshold.meetsVaries, mk.profiles.bride.open], time).toEqual([false, false, undefined])
      for (const n of KOOTA_NAMES) if (m.kootas[n].varies === false) expect(mk.kootas[n].points, `${time} ${n}`).toBe(m.kootas[n].points)
      expect(e.cells.map((c) => c.total), time).toContain(mk.total)
      expect(mk.threshold.meets, time).toBe(true)
    }
  })

  it('E11-KUJA-DAY-03, E11-KUJA-DAY-04 (representative day signs; a cancellation that holds in every house, or only in some)', () => {
    type Day = Record<'Mo' | 'Ma' | 'Ve' | 'Ju' | 'Me', string[]>
    interface Groom {
      signs: Record<'As' | 'Mo' | 'Ve' | 'Ma' | 'Ju' | 'Me', string>
      chalitBhava?: { Ma: number; Mo: number; Ve: number }
    }
    // Unknown time: the Lagna (and, under chalit, every bhāva) is not read; the working-moment signs are the first day signs.
    const dayInput = (d: Day): KujaInput => {
      const ds: KujaDaySigns = { Mo: d.Mo.map(signIdx), Ma: d.Ma.map(signIdx), Ve: d.Ve.map(signIdx), Ju: d.Ju.map(signIdx), Me: d.Me.map(signIdx) }
      const f = (xs: readonly number[]): number => xs[0] as number
      return { signs: { As: 0, Mo: f(ds.Mo), Ve: f(ds.Ve), Ma: f(ds.Ma), Ju: f(ds.Ju), Me: f(ds.Me) }, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: ds }
    }
    const groomInput = (g: Groom): KujaInput => {
      const i = kujaInput(g.signs)
      return g.chalitBhava === undefined ? i : { ...i, chalit: g.chalitBhava }
    }
    const run = (id: string, s: CalcSettings, b: KujaAssessment, g: KujaAssessment, eb: PartnerExpected, ed: DoshaExpected): void => {
      checkPartner(`${id} bride`, b.result, eb)
      const m = matchOfPartners(partnerAt(10, s, { ...kujaOf(b), timeKnown: false }), partnerAt(200, s, kujaOf(g)), s)
      checkDosha(id, m, ed)
      // Roles swapped: the same verdicts, the basis reversed (INV-040).
      const w = dosha(matchOfPartners(partnerAt(10, s, kujaOf(g)), partnerAt(200, s, { ...kujaOf(b), timeKnown: false }), s).doshas, 'DOSHA-KUJA')
      const d = dosha(m.doshas, 'DOSHA-KUJA')
      expect([w.present, w.basis, w.exceptions], `${id} swapped`).toEqual([d.present, d.basis.split('/').reverse().join('/'), d.exceptions])
    }
    for (const id of ['E11-KUJA-DAY-03', 'E11-KUJA-DAY-04']) {
      const v = vector(id)
      const s = settingsOf(v.settings)
      const inp = v.input as { bride: { timeKnown: boolean; daySigns: Day }; groom: Groom & { timeKnown: boolean }; chalitVariant?: { settings: Record<string, unknown>; bride: { daySigns: Day } } }
      const e = v.expected as { bride: PartnerExpected; 'DOSHA-KUJA': DoshaExpected; chalitVariant?: { bride: PartnerExpected; 'DOSHA-KUJA': DoshaExpected } }
      expect([inp.bride.timeKnown, inp.groom.timeKnown]).toEqual([false, true])
      run(id, s, assessKuja(dayInput(inp.bride.daySigns), s), assessKuja(groomInput(inp.groom), s), e.bride, e['DOSHA-KUJA'])
      if (inp.chalitVariant !== undefined) {
        const sc = settingsOf({ ...v.settings, ...inp.chalitVariant.settings })
        const ec = e.chalitVariant
        if (ec === undefined) throw new Error(`${id}: chalitVariant without its expected values`)
        run(`${id} chalit`, sc, assessKuja(dayInput(inp.chalitVariant.bride.daySigns), sc), assessKuja(groomInput(inp.groom), sc), ec.bride, ec['DOSHA-KUJA'])
      }
    }
  })
})

describe('E11 external vectors: MATCH_NEAR_BOUNDARY (compatibility §5.1; the 10′ orb is an app convention)', () => {
  it('E11-NEAR-01', () => {
    const v = vector('E11-NEAR-01')
    const tol = (v.tolerance as Record<string, number>)['arcmin'] as number
    const e = v.expected as { fires: boolean[]; boundaryLon: number[]; kind: string[]; arcmin: number[] }
    for (const [i, lon] of (v.input['moonLon'] as number[]).entries()) {
      const n = nearestMatchBoundary(lon)
      expect(n.boundaryLon, String(lon)).toBe(e.boundaryLon[i])
      expect(n.kind, String(lon)).toBe(e.kind[i])
      expect(Math.abs(n.arcmin - (e.arcmin[i] as number)), String(lon)).toBeLessThanOrEqual(tol)
      const w = nearBoundaryWarning('bride', lon, TEST_MOON_SPEED)
      expect(w !== null, String(lon)).toBe(e.fires[i])
      if (w !== null) expect(w.data).toMatchObject({ partner: 'bride', boundaryLon: e.boundaryLon[i], kind: e.kind[i] })
    }
  })
})

describe('E11.json coverage', () => {
  it('every vector of the fixture is checked above', () => {
    expect(FIX.package).toBe('E11')
    expect(FIX.vectors.map((v) => v.id).filter((id) => !CHECKED.has(id))).toEqual([])
  })
  it('every vector names a declared source; the unknown-time convention vectors are labelled as conventions', () => {
    const declared = Object.keys((FIX as unknown as { sources: Record<string, string> }).sources)
    expect(FIX.vectors.filter((v) => !declared.includes(v.source)).map((v) => v.id)).toEqual([])
    // The three-valued Kuja outcomes (unknown birth time) are an [IMPL] convention (compatibility §3.4, §4.3, §10 item
    // 23): SWE (inputs) and the printed base rules go in the locator, never in `source` (§12).
    for (const id of ['E11-KUJA-SAMYA-02', 'E11-KUJA-SAMYA-03', 'E11-KUJA-DAY-03', 'E11-KUJA-DAY-04']) expect([vec(id).kind, vec(id).source], id).toEqual(['convention+printed-rule', 'SPEC'])
    for (const id of ['E11-KUJA-DAY-01', 'E11-KUJA-DAY-02', 'E11-VARIES-01']) {
      expect([vec(id).kind, vec(id).source], id).toEqual(['convention+computed-input', 'SPEC'])
      expect(vec(id).locator, id).toMatch(/Inputs: SWE /)
    }
    expect([vec('E11-NEAR-02').kind, vec('E11-NEAR-02').source]).toEqual(['convention+computed-input', 'PLAN'])
    // §12: a convention's outcome has no external source, so every convention vector names PLAN or SPEC.
    const conventions = FIX.vectors.filter((v) => v.kind.startsWith('convention'))
    // Nine since the Wave 2A close: E11-VARIES-01 (§5.2.1, ruling W8) is the ninth.
    expect(conventions.length).toBe(9)
    expect(conventions.filter((v) => v.source !== 'PLAN' && v.source !== 'SPEC').map((v) => [v.id, v.source])).toEqual([])
    // and every vector naming PLAN or SPEC is a convention
    expect(FIX.vectors.filter((v) => (v.source === 'PLAN' || v.source === 'SPEC') && !v.kind.startsWith('convention')).map((v) => v.id)).toEqual([])
  })
})
