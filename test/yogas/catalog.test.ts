/**
 * Constructed fixtures (docs/spec/yogas.md §9.1): for every yoga of `core@1` at least one positive and one negative
 * chart built from placed longitudes, every house value of every house set, the §9.1 special cases, a complete
 * hand-derived result for one chart, and the DSL interpreter's own semantics (§3.0). Every expected value below was
 * worked out by hand from the spec clause named next to it; none was read from the engine.
 */
import { describe, expect, it } from 'vitest'
import type { SevenPlanetId, YogaCondition } from '@shared/types'
import { CORE_1_IDS, evaluateYogas } from '@engine/yogas'
import { all, any, cond, count, evaluateRule, hemmed, inHouseFrom, not, onlyNature, passes, rasiAspectsNode, validateRule, type Rule } from '@engine/yogas/dsl'
import { factKey, factKeysRead, readFact, type Fact } from '@engine/yogas/facts'
import { FIXTURE, at, BASE, cond as condOf, factsOf, item, maybeItem, mismatches, place, placedOf, settingsOf, yogasOf, type Placed } from './helpers'
import { dignityTable, signLords } from './spec'

// ---------------------------------------------------------------------------------------------------
// A complete hand-derived result (BASE: Aries Lagna; Su Ta, Mo Le, Ma Sg, Me Ta, Ju Vi, Ve Ge, Sa Aq, Ra Pi, Ke Vi)
// ---------------------------------------------------------------------------------------------------

describe('BASE chart, every item worked by hand', () => {
  // Houses from Aries: Su 2, Mo 5, Ma 9, Me 2, Ju 6, Ve 3, Sa 11, Ra 12, Ke 6. The Moon is waxing (elongation 90°),
  // so benefic; Mercury shares Taurus with the Sun only, so malefic (strength §B0.3 majority).
  // Lords from Aries: 1 Ma, 2 Ve, 3 Me, 4 Mo, 5 Su, 6 Me, 7 Ve, 8 Ma, 9 Ju, 10 Sa, 11 Sa, 12 Ju.
  // KL = {Ma, Mo, Ve, Sa}, TL = {Ma, Su, Ju} (§3.12); WL = {Ve, Sa}, PL = {Ma, Su, Ju} (§3.13).
  const r = yogasOf(BASE)
  it('item keys in the §5.1 order, with the candidate pairs of an Aries Lagna', () => {
    expect(r.yogas.map((y) => y.key)).toEqual([
      'mahapurusha.ruchaka', 'mahapurusha.bhadra', 'mahapurusha.hamsa', 'mahapurusha.malavya', 'mahapurusha.sasa',
      'gajakesari', 'sunapha', 'anapha', 'durudhara', 'kemadruma', 'vesi', 'vasi', 'ubhayachari', 'adhi', 'amala',
      'sakata', 'chandraMangala', 'budhaditya',
      'raja:Su-Mo', 'raja:Su-Ma', 'raja:Su-Ve', 'raja:Su-Sa', 'raja:Mo-Ma', 'raja:Mo-Ju', 'raja:Ma-Ju', 'raja:Ma-Ve',
      'raja:Ma-Sa', 'raja:Ju-Ve', 'raja:Ju-Sa',
      'dhana:Su-Ve', 'dhana:Su-Sa', 'dhana:Ma-Ve', 'dhana:Ma-Sa', 'dhana:Ju-Ve', 'dhana:Ju-Sa',
      'viparita.harsha', 'viparita.sarala', 'viparita.vimala',
      'parivartana:Me-Ve', // Me in Ta (Venus's), Ve in Ge (Mercury's); no graha is debilitated, so no neecha-bhanga item
    ])
  })
  it('exactly these are present', () => {
    // Sunaphā: Ju in Vi, the 2nd from the Moon (Ke there is not counted); Veśi: Ve in Ge, the 2nd from the Sun;
    // Śakaṭa: Moon in Le, the 12th from Ju in Vi, Moon in the 5th (no cancellation); Budhāditya: Su and Me in Ta;
    // Ma (Sg) and Ve (Ge) aspect each other by the 7th: Rāja (Ma lord 1/8, Ve lord 2/7) and Dhana (Ve lord 2, Ma lord 1);
    // Vimala: Ju, lord of the 12th, in the 6th; Me–Ve exchange from the 2nd and the 3rd: Khala.
    expect(r.yogas.filter((y) => y.present).map((y) => y.key)).toEqual([
      'sunapha', 'vesi', 'sakata', 'budhaditya', 'raja:Ma-Ve', 'dhana:Ma-Ve', 'viparita.vimala', 'parivartana:Me-Ve',
    ])
    expect(item(r, 'parivartana:Me-Ve').id).toBe('parivartana.khala')
    expect(item(r, 'sunapha').participants).toEqual(['Mo', 'Ju'])
    expect(item(r, 'vesi').participants).toEqual(['Su', 'Ve'])
    expect(item(r, 'viparita.vimala').participants).toEqual(['Ju'])
    expect(condOf(item(r, 'raja:Ma-Ve'), 'mutualAspect')).toMatchObject({ value: true, pass: true })
  })
  it('presentCount = 7 (Budhāditya is minor and not counted, §5.3)', () => {
    expect(r.presentCount).toBe(7)
  })
  it('Kemadruma is absent and its cancellations are still evaluated (§3.0)', () => {
    const k = item(r, 'kemadruma')
    expect(k.present).toBe(false)
    expect(k.participants).toEqual([])
    expect(k.cancellations.map((c) => [c.ruleId, c.applies])).toEqual([
      ['kemadruma.cancel.moonConjunct', false],
      ['kemadruma.cancel.kendraFromLagna', false],
      ['kemadruma.cancel.kendraFromMoon', true], // Sa in Aq (7th) and Me in Ta (10th) from the Moon
    ])
    expect(condOf(item(r, 'gajakesari'), 'notEnemySign')).toMatchObject({ value: 'greatEnemy', pass: false }) // Ju in Vi, Me temporal enemy
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.3 Pañca Mahāpuruṣa: every sign for every graha (Aries Lagna, so house = sign + 1)
// ---------------------------------------------------------------------------------------------------

describe('§3.3 Mahāpuruṣa: each graha in each of the twelve signs', () => {
  const t = dignityTable()
  const lords = signLords()
  // The Lagna is each graha's first own sign, so that an own sign falls in a kendra (house = sign − Lagna + 1).
  const yogaOf: Record<string, [SevenPlanetId, number]> = { ruchaka: ['Ma', 0], bhadra: ['Me', 2], hamsa: ['Ju', 8], malavya: ['Ve', 1], sasa: ['Sa', 9] }
  for (const [name, [x, lagna]] of Object.entries(yogaOf)) {
    it(`mahapurusha.${name}: present iff ${x} is in an own or exaltation sign (spec §1.2 tables) and in a kendra`, () => {
      let positives = 0
      for (let s = 0; s < 12; s++) {
        const y = item(yogasOf(place(BASE, { La: lagna * 30 + 5, [x]: s * 30 + 15 })), `mahapurusha.${name}`)
        const dignified = lords[s] === x || t[x].exalt === s
        const house = ((s - lagna + 12) % 12) + 1
        const kendra = [1, 4, 7, 10].includes(house)
        expect(condOf(y, 'dignity').pass, `${x} in sign ${s}`).toBe(dignified)
        expect(condOf(y, 'kendraFromLagna'), `${x} in sign ${s}`).toMatchObject({ value: house, pass: kendra })
        expect(y.present, `${x} in sign ${s}`).toBe(dignified && kendra)
        expect(y.participants).toEqual(dignified && kendra ? [x] : [])
        if (y.present) positives++
      }
      expect(positives, 'at least one positive per yoga').toBeGreaterThan(0)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// §3.4 Gajakesari
// ---------------------------------------------------------------------------------------------------

describe('§3.4 Gajakesari (bphs-36.3)', () => {
  // Ju exalted in Cn (4th from Ar), the waxing Moon in Cp aspects it (7th); Su in Sc, far from Ju.
  const POS: Placed = { lagna: at('Ar', 5), lon: { Su: at('Sc', 10), Mo: at('Cp', 10), Ma: at('Sg', 10), Me: at('Sc', 20), Ju: at('Cn', 10), Ve: at('Ge', 10), Sa: at('Aq', 10), Ra: at('Pi', 15), Ke: at('Vi', 15) } }
  it('positive by Lagna and Moon kendras and a benefic aspect; participants Mo, Ju', () => {
    const y = item(yogasOf(POS), 'gajakesari')
    expect(y.present).toBe(true)
    expect(y.participants).toEqual(['Mo', 'Ju'])
    expect(condOf(y, 'kendraFromMoon')).toMatchObject({ value: 7, pass: true })
    expect(condOf(y, 'beneficAspect')).toMatchObject({ value: ['Mo'], pass: true })
    expect(condOf(y, 'beneficConjunct')).toMatchObject({ value: [], pass: false })
  })
  it('the same chart with the Moon waning: the Moon is no longer a benefic, so no benefic contact', () => {
    // Su moved to Pi: elongation 280 − 340 = 300° (waning)
    const y = item(yogasOf(place(POS, { Su: at('Pi', 10), Me: at('Pi', 20) })), 'gajakesari')
    expect(condOf(y, 'beneficAspect')).toMatchObject({ value: [], pass: false })
    expect(y.present).toBe(false)
  })
  it('negative by the kendra group only: Ju in Le (5th from Ar, 3rd from the Moon in Ge) with Ve', () => {
    const p: Placed = { lagna: at('Ar', 5), lon: { Su: at('Sg', 10), Mo: at('Ge', 20), Ma: at('Cp', 10), Me: at('Sg', 15), Ju: at('Le', 10), Ve: at('Le', 20), Sa: at('Aq', 10), Ra: at('Pi', 15), Ke: at('Vi', 15) } }
    const y = item(yogasOf(p), 'gajakesari')
    expect(y.present).toBe(false)
    const failingGroups = [...new Set(y.conditions.map((c) => c.group))].filter((g) => !y.conditions.some((c) => c.group === g && c.pass))
    expect(failingGroups).toEqual(['kendra'])
    expect([condOf(y, 'kendraFromLagna').value, condOf(y, 'kendraFromMoon').value]).toEqual([5, 3])
    expect(condOf(y, 'beneficConjunct')).toMatchObject({ value: ['Ve'], pass: true })
    expect(condOf(y, 'notEnemySign')).toMatchObject({ value: 'neutral', pass: true }) // Su friend, temporal enemy (5th)
  })
  it('combustion is strict: Ju exactly 11° from the Sun is not combust, 10.5° is (astro-core §7.2 default orb 11)', () => {
    expect(condOf(item(yogasOf(place(POS, { Su: at('Cn', 21) })), 'gajakesari'), 'notCombust')).toMatchObject({ value: false, pass: true })
    expect(condOf(item(yogasOf(place(POS, { Su: at('Cn', 20.5) })), 'gajakesari'), 'notCombust')).toMatchObject({ value: true, pass: false })
  })
  it('moon-kendra: only houseFrom(Ju,Mo) ∈ KENDRA; every kendra and no other house', () => {
    for (let s = 0; s < 12; s++) {
      const y = item(yogasOf(place(POS, { Mo: s * 30 + 15 }), { yogas: { gajakesari: 'moon-kendra' } }), 'gajakesari')
      const h = ((3 - s + 12) % 12) + 1
      // IR-YO §2.2 (∈ H): the kendras from the Moon, counted from the Aries Lagna; §2.4 label; §4.2 fact (W: the 1st
      // from the Moon reads "with the Moon", §9 D14)
      const kendras = [0, 3, 6, 9].map((k) => ((s + k) % 12) + 1).sort((a, b) => a - b)
      const refs = { grahas: ['Ju'], houses: kendras, signs: [], from: 'Mo', count: h, role: null, veto: false }
      const fact = h === 1 ? 'Jupiter with the Moon' : `Jupiter in house ${h} from the Moon`
      expect(y.conditions).toEqual([
        { id: 'kendraFromMoon', group: 'kendra', factKey: 'houseFrom(Ju,Mo)', value: h, pass: [1, 4, 7, 10].includes(h), refs, label: 'Jupiter in a kendra from the Moon', fact },
      ])
      expect(y.participants).toEqual(y.present ? ['Mo', 'Ju'] : [])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.5 Sunaphā / Anaphā / Durudharā, §3.6 Kemadruma, §3.7 Veśi / Vāśi / Ubhayacarī
// ---------------------------------------------------------------------------------------------------

/** BASE with Ju moved to Sg: the 2nd (Vi, only Ke) and the 12th (Cn) from the Moon in Le hold no tārā graha. */
const CLEAN = place(BASE, { Ju: at('Sg', 20) })
/** CLEAN with Ve moved to Le: the 2nd (Ge) and the 12th (Ar) from the Sun in Ta hold no tārā graha. */
const SUN_CLEAN = place(CLEAN, { Ve: at('Le', 20) })
const TARA: readonly SevenPlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa']

describe('§3.5 Sunaphā, Anaphā, Durudharā (mutually exclusive)', () => {
  it('CLEAN: none of the three; Kemadruma present though Ke is in the 2nd (nodes excluded, §3.6)', () => {
    const r = yogasOf(CLEAN)
    for (const id of ['sunapha', 'anapha', 'durudhara']) expect(item(r, id).present, id).toBe(false)
    expect(item(r, 'kemadruma').present).toBe(true)
    expect(condOf(item(r, 'kemadruma'), 'secondEmpty')).toMatchObject({ value: [], pass: true })
  })
  for (const x of TARA) {
    it(`${x} alone in the 2nd gives Sunaphā [Mo, ${x}], in the 12th Anaphā, with the Sun in the 12th still Sunaphā`, () => {
      const s2 = yogasOf(place(CLEAN, { [x]: at('Vi', 25) }))
      expect(item(s2, 'sunapha')).toMatchObject({ present: true, participants: ['Mo', x] })
      expect([item(s2, 'anapha').present, item(s2, 'durudhara').present, item(s2, 'kemadruma').present]).toEqual([false, false, false])
      const s12 = yogasOf(place(CLEAN, { [x]: at('Cn', 25) }))
      expect(item(s12, 'anapha')).toMatchObject({ present: true, participants: ['Mo', x] })
      expect([item(s12, 'sunapha').present, item(s12, 'durudhara').present]).toEqual([false, false])
    })
  }
  it('one tārā graha on each side gives Durudharā only, participants in CANON order', () => {
    const r = yogasOf(place(CLEAN, { Sa: at('Vi', 25), Ma: at('Cn', 5) }))
    expect(item(r, 'durudhara')).toMatchObject({ present: true, participants: ['Mo', 'Ma', 'Sa'] })
    expect([item(r, 'sunapha').present, item(r, 'anapha').present]).toEqual([false, false])
  })
  it('§9.1: the Sun alone in the 2nd from the Moon: Sunaphā absent, Kemadruma present (both variants)', () => {
    const p = place(CLEAN, { Su: at('Vi', 5) })
    expect(item(yogasOf(p), 'sunapha').present).toBe(false)
    expect(item(yogasOf(p), 'kemadruma').present).toBe(true)
    expect(item(yogasOf(p, { yogas: { kemadruma: 'bj-13.3' } }), 'kemadruma').present).toBe(true)
  })
})

describe('§3.6 Kemadruma', () => {
  it('bphs-37.11: each of its four conditions alone defeats it', () => {
    const base = yogasOf(CLEAN)
    expect(item(base, 'kemadruma').present).toBe(true)
    // The Moon's sign, 2nd and 12th always cover the three kendra classes, so the Lagna is chosen per case to keep
    // the other three conditions passing. Virgo Lagna: kendras Ge, Vi, Sg, Pi; the others parked outside them.
    const VIRGO: Placed = { lagna: at('Vi', 5), lon: { Su: at('Ta', 10), Mo: at('Le', 10), Ma: at('Ar', 10), Me: at('Ta', 25), Ju: at('Cp', 20), Ve: at('Li', 10), Sa: at('Aq', 10), Ra: at('Ar', 15), Ke: at('Li', 15) } }
    expect(item(yogasOf(VIRGO), 'kemadruma').present).toBe(true)
    const cases: [string, Placed][] = [
      ['moonSignEmpty', place(CLEAN, { Sa: at('Le', 25) })],
      ['secondEmpty', place(CLEAN, { Sa: at('Vi', 25) })],
      ['twelfthEmpty', place(VIRGO, { Sa: at('Cn', 25) })],
      ['kendraFromLagnaEmpty', place(CLEAN, { Su: at('Li', 5) })], // the Sun counts in the Lagna clause (BPHS 37.11)
    ]
    for (const [id, p] of cases) {
      const y = item(yogasOf(p), 'kemadruma')
      expect(y.present, id).toBe(false)
      expect(y.conditions.filter((c) => !c.pass).map((c) => c.id), id).toEqual([id])
    }
  })
  it('a node in a kendra from the Lagna does not defeat bphs-37.11 (nodes excluded)', () => {
    const y = item(yogasOf(place(CLEAN, { Ra: at('Cn', 15), Ke: at('Cp', 15) })), 'kemadruma')
    expect(condOf(y, 'kendraFromLagnaEmpty')).toMatchObject({ value: [], pass: true })
    expect(y.present).toBe(true)
  })
  it('cancellations: kendraFromLagna alone, kendraFromMoon alone; moonConjunct always brings kendraFromMoon (the Moon’s sign is its 1st kendra)', () => {
    const bj = { yogas: { kemadruma: 'bj-13.3' as const } }
    const applies = (p: Placed): boolean[] => item(yogasOf(p, bj), 'kemadruma').cancellations.map((c) => c.applies)
    // CLEAN: Me Ta (10th) and Sa Aq (7th) from the Moon in Le
    const quiet = place(CLEAN, { Me: at('Ge', 20), Sa: at('Ge', 25) }) // Ge: the 11th from the Moon, the 3rd from Ar
    expect(applies(quiet)).toEqual([false, false, false])
    expect(applies(place(quiet, { Sa: at('Li', 10) }))).toEqual([false, true, false]) // Li: 7th from Ar, 3rd from Le
    expect(applies(place(quiet, { Sa: at('Sc', 10) }))).toEqual([false, false, true]) // Sc: 4th from Le, 8th from Ar
    expect(applies(place(quiet, { Sa: at('Le', 25) }))).toEqual([true, false, true]) // with the Moon
    // the cancellations never change `present` (bj-13.3 still present with all three applying)
    const y = item(yogasOf(place(quiet, { Sa: at('Ar', 25), Ma: at('Le', 25) }), bj), 'kemadruma')
    expect([y.present, ...y.cancellations.map((c) => c.applies)]).toEqual([true, true, true, true])
  })
})

describe('§3.7 Veśi, Vāśi, Ubhayacarī (mutually exclusive)', () => {
  it('SUN_CLEAN: none of the three', () => {
    const r = yogasOf(SUN_CLEAN)
    for (const id of ['vesi', 'vasi', 'ubhayachari']) expect(item(r, id).present, id).toBe(false)
  })
  for (const x of TARA) {
    it(`${x} alone in the 2nd from the Sun gives Veśi, in the 12th Vāśi`, () => {
      expect(item(yogasOf(place(SUN_CLEAN, { [x]: at('Ge', 25) })), 'vesi')).toMatchObject({ present: true, participants: ['Su', x] })
      expect(item(yogasOf(place(SUN_CLEAN, { [x]: at('Ar', 25) })), 'vasi')).toMatchObject({ present: true, participants: ['Su', x] })
    })
  }
  it('the Moon or a node in the 2nd from the Sun does not count', () => {
    expect(item(yogasOf(place(SUN_CLEAN, { Mo: at('Ge', 25) })), 'vesi').present).toBe(false)
    expect(item(yogasOf(place(SUN_CLEAN, { Ra: at('Ge', 25), Ke: at('Sg', 25) })), 'vesi').present).toBe(false)
  })
  it('both sides: Ubhayacarī only', () => {
    const r = yogasOf(place(SUN_CLEAN, { Ve: at('Ge', 25), Me: at('Ar', 25) }))
    expect(item(r, 'ubhayachari')).toMatchObject({ present: true, participants: ['Su', 'Me', 'Ve'] })
    expect([item(r, 'vesi').present, item(r, 'vasi').present]).toEqual([false, false])
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.8 Adhi, §3.9 Amala, §3.10 Śakaṭa, §3.11 Chandra-Maṅgala and Budhāditya
// ---------------------------------------------------------------------------------------------------

describe('§3.8 Adhi', () => {
  it('each of the 6th, 7th and 8th from the Moon counts for Ju and Ve; the 5th and 9th do not', () => {
    // Moon in Le; Me alone in Ge (benefic) and placed in the 7th (Aq) so that only Ju and Ve decide
    for (const [hJu, hVe] of [[6, 7], [7, 8], [8, 6], [6, 6], [5, 7], [7, 9]] as const) {
      const sign = (h: number): number => ((4 + h - 1) % 12) * 30 + 12
      const p = place(BASE, { Me: at('Aq', 3), Sa: at('Ge', 10), Ju: sign(hJu), Ve: sign(hVe) + 5 })
      const y = item(yogasOf(p), 'adhi')
      expect([condOf(y, 'jupiter').value, condOf(y, 'venus').value]).toEqual([hJu, hVe])
      const want = [6, 7, 8].includes(hJu) && [6, 7, 8].includes(hVe)
      expect(y.present, `${hJu}/${hVe}`).toBe(want)
    }
  })
})

describe('§3.9 Amala (only benefics in the 10th from the Lagna or the Moon)', () => {
  // Aries Lagna: the 10th is Cp. Moon in Le (waxing, Su in Ge): its 10th is Ta.
  const A: Placed = { lagna: at('Ar', 5), lon: { Su: at('Ge', 10), Mo: at('Le', 10), Ma: at('Sg', 10), Me: at('Ge', 20), Ju: at('Vi', 10), Ve: at('Ta', 10), Sa: at('Aq', 10), Ra: at('Pi', 15), Ke: at('Vi', 15) } }
  it('positive from the Moon only (Ve alone in Ta); participants [Ve]', () => {
    const y = item(yogasOf(A), 'amala')
    expect(condOf(y, 'tenthFromLagna')).toMatchObject({ value: [], pass: false })
    expect(condOf(y, 'tenthFromMoon')).toMatchObject({ value: ['Ve'], pass: true })
    expect(y.participants).toEqual(['Ve'])
  })
  it('a malefic, or a malefic with a benefic, defeats it', () => {
    expect(condOf(item(yogasOf(place(A, { Ve: at('Ge', 25), Sa: at('Ta', 20) })), 'amala'), 'tenthFromMoon')).toMatchObject({ value: ['Sa'], pass: false })
    expect(item(yogasOf(place(A, { Sa: at('Ta', 20) })), 'amala')).toMatchObject({ present: false })
  })
  it('the Moon in the 10th from the Lagna counts with its own nature (waxing passes, waning fails)', () => {
    const waxing: Placed = { lagna: at('Ar', 5), lon: { Su: at('Sc', 10), Mo: at('Cp', 10), Ma: at('Sg', 10), Me: at('Sc', 20), Ju: at('Vi', 10), Ve: at('Ge', 10), Sa: at('Aq', 10), Ra: at('Ta', 15), Ke: at('Sc', 15) } }
    expect(item(yogasOf(waxing), 'amala')).toMatchObject({ present: true, participants: ['Mo'] })
    const waning = place(waxing, { Su: at('Pi', 10), Me: at('Pi', 20) })
    expect(condOf(item(yogasOf(waning), 'amala'), 'tenthFromLagna')).toMatchObject({ value: ['Mo'], pass: false })
  })
})

describe('§3.10 Śakaṭa', () => {
  // BASE: Ju in Vi. The Moon's house from Jupiter decides; the Lagna (Ar) kendras decide the cancellation.
  const cases: [number, string, boolean, boolean][] = [
    // [house of Mo from Ju, Moon sign, present, cancellation applies]
    [6, 'Aq', true, false],
    [8, 'Ar', true, true],
    [12, 'Le', true, false],
    [7, 'Pi', false, false],
    [1, 'Vi', false, false],
    [5, 'Cp', false, true],
  ]
  for (const [h, sign, present, cancelled] of cases) {
    it(`the Moon ${h === 1 ? 'with' : `${h}th from`} Jupiter (Moon in ${sign}): present ${present}, cancellation ${cancelled}`, () => {
      const y = item(yogasOf(place(BASE, { Mo: at(sign as 'Ar', 12) })), 'sakata')
      expect(condOf(y, 'moonFromJupiter')).toMatchObject({ value: h, pass: present })
      expect(y.cancellations.map((c) => [c.ruleId, c.applies])).toEqual([['sakata.cancel.moonKendraFromLagna', cancelled]])
      expect(y.participants).toEqual(present ? ['Mo', 'Ju'] : [])
    })
  }
})

describe('§3.11 Chandra-Maṅgala and Budhāditya (sign-based, no orb)', () => {
  it('Chandra-Maṅgala: same sign at any distance; adjacent signs across a boundary do not count', () => {
    expect(item(yogasOf(place(BASE, { Ma: at('Le', 29.9) })), 'chandraMangala')).toMatchObject({ present: true, participants: ['Mo', 'Ma'] })
    expect(item(yogasOf(place(BASE, { Mo: at('Le', 29.9), Ma: at('Vi', 0) })), 'chandraMangala').present).toBe(false)
  })
  it('Budhāditya: Su Ar 29° and Me Ta 1° do not form it (§3.11 text); Su and Me in one sign do; it is minor', () => {
    const neg = item(yogasOf(place(BASE, { Su: at('Ar', 29), Me: at('Ta', 1) })), 'budhaditya')
    expect(neg).toMatchObject({ present: false, minor: true, participants: [] })
    const pos = item(yogasOf(place(BASE, { Su: at('Ta', 0), Me: at('Ta', 29.99) })), 'budhaditya')
    expect(pos).toMatchObject({ present: true, minor: true, participants: ['Su', 'Me'] })
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.12 Rāja, §3.13 Dhana
// ---------------------------------------------------------------------------------------------------

describe('§3.12 Rāja and §3.13 Dhana', () => {
  /** yogas §5.3: the keys of the items that enter presentCount. */
  const counted = (r: ReturnType<typeof yogasOf>): string[] =>
    r.yogas.filter((y) => y.present && y.applicable === true && !y.minor && !y.cancellations.some((c) => c.applies)).map((y) => y.key)
  it('Rāja by mutual aspect (Ma in Cn, Ju in Cp: 7th from each other); one-way aspect is not association', () => {
    const mutual = item(yogasOf(place(BASE, { Ma: at('Cn', 10), Ju: at('Cp', 10) })), 'raja:Ma-Ju')
    expect(mutual).toMatchObject({ present: true, participants: ['Ma', 'Ju'] })
    expect(mutual.conditions.map((c) => [c.id, c.value, c.pass])).toEqual([
      ['lordshipA', [1, 8], true],
      ['lordshipB', [9, 12], true],
      ['conjunct', false, false],
      ['mutualAspect', true, true],
      ['exchange', false, false],
    ])
    // Ju in Le aspects Ar by its 9th; Ma in Ar aspects Cn, Li, Sc only: one-way
    const oneWay = item(yogasOf(place(BASE, { Ma: at('Ar', 10), Ju: at('Le', 10) })), 'raja:Ma-Ju')
    expect(oneWay.present).toBe(false)
    expect(condOf(oneWay, 'mutualAspect')).toMatchObject({ value: false, pass: false })
  })
  it('Rāja by conjunction in a duḥsthāna: present with no cancellation (any house, BPHS 41.28 and 39.37, §11 Q1)', () => {
    // Su (5th lord) and Mo (4th lord) together in Vi, the 6th from Ar: BPHS 39.37 pair (1), the 4th lord joining the 5th
    const y = item(yogasOf(place(BASE, { Su: at('Vi', 3), Mo: at('Vi', 20) })), 'raja:Su-Mo')
    expect(y).toMatchObject({ present: true, participants: ['Su', 'Mo'], cancellations: [], source: { text: 'BPHS', ref: '41.28' } })
    expect(condOf(y, 'conjunct')).toMatchObject({ value: true, pass: true })
  })
  it('§3.12: the Sun and the Moon joined in each of the twelve houses from Ar: present, no cancellation, counted', () => {
    // Su (5th lord) and Mo (4th lord) moved together through the twelve signs; Lagna Ar, so house = sign + 1
    for (let h = 1; h <= 12; h++) {
      const r = yogasOf(place(BASE, { Su: (h - 1) * 30 + 3, Mo: (h - 1) * 30 + 20 }))
      const y = item(r, 'raja:Su-Mo')
      expect([y.present, y.cancellations], `house ${h}`).toEqual([true, []])
      expect(counted(r), `house ${h}`).toContain('raja:Su-Mo')
      expect(r.presentCount, `house ${h}`).toBe(counted(r).length)
    }
  })
  it('§3.12: mutual aspect by special aspects counts (not only the 7th); a one-way aspect does not (BPHS 41.28 notes)', () => {
    // Leo Lagna: Ma (4th/9th lord) in Pi, Sa (6th/7th lord) in Ge: Mars aspects Ge by its 4th, Saturn Pi by its 10th
    const leo = place(BASE, { La: at('Le', 5), Ma: at('Pi', 15), Sa: at('Ge', 10), Ve: at('Li', 10) })
    const r = yogasOf(leo)
    const ms = item(r, 'raja:Ma-Sa')
    expect(ms.conditions.map((c) => [c.id, c.value, c.pass])).toEqual([
      ['lordshipA', [4, 9], true],
      ['lordshipB', [6, 7], true],
      ['conjunct', false, false],
      ['mutualAspect', true, true],
      ['exchange', false, false],
    ])
    expect([ms.present, ms.cancellations]).toEqual([true, []])
    expect(counted(r)).toContain('raja:Ma-Sa')
    // Ma in Pi aspects Li by its 8th; Ve (3rd/10th lord) in Li aspects Ar only: one-way, no association
    const mv = item(r, 'raja:Ma-Ve')
    expect([mv.present, condOf(mv, 'mutualAspect').value, mv.cancellations]).toEqual([false, false, []])
  })
  it('§3.12: an exchange in a duḥsthāna is an association; a pair with no association is absent; no item lists a cancellation', () => {
    // exchange: Ju (9th/12th lord) in Sc (8th) and Ma (1st/8th lord) in Pi (12th)
    const ex = item(yogasOf(place(BASE, { Ju: at('Sc', 10), Ma: at('Pi', 10) })), 'raja:Ma-Ju')
    expect([ex.present, condOf(ex, 'exchange').pass, ex.cancellations]).toEqual([true, true, []])
    // no association: Su Ta, Mo Le are 4th from each other, no aspect between them
    const none = item(yogasOf(BASE), 'raja:Su-Mo')
    expect([none.present, none.participants, none.cancellations]).toEqual([false, [], []])
    for (const y of yogasOf(BASE).yogas.filter((x) => x.id === 'raja')) expect(y.cancellations, y.key).toEqual([])
  })
  it('the candidates depend only on the Lagna sign: an Aries Lagna gives 11 Rāja and 6 Dhana pairs for any placement', () => {
    for (const p of [BASE, CLEAN, SUN_CLEAN, place(BASE, { Ma: at('Cn', 10), Ju: at('Cp', 10) })]) {
      const r = yogasOf(p)
      expect(r.yogas.filter((y) => y.id === 'raja')).toHaveLength(11)
      expect(r.yogas.filter((y) => y.id === 'dhana').map((y) => y.key)).toEqual(['dhana:Su-Ve', 'dhana:Su-Sa', 'dhana:Ma-Ve', 'dhana:Ma-Sa', 'dhana:Ju-Ve', 'dhana:Ju-Sa'])
    }
  })
  it('Cancer Lagna: Mars owns the 5th and the 10th and is a Rāja candidate with every other lord, never with itself', () => {
    // Lords from Cn: 1 Mo, 4 Ve, 5 Ma, 7 Sa, 9 Ju, 10 Ma. KL = {Mo, Ve, Sa, Ma}, TL = {Mo, Ma, Ju}.
    const r = yogasOf(place(BASE, { La: at('Cn', 5) }))
    expect(r.yogas.filter((y) => y.id === 'raja').map((y) => y.key)).toEqual([
      'raja:Mo-Ma', 'raja:Mo-Ju', 'raja:Mo-Ve', 'raja:Mo-Sa', 'raja:Ma-Ju', 'raja:Ma-Ve', 'raja:Ma-Sa', 'raja:Ju-Ve', 'raja:Ju-Sa',
    ])
    // WL = {Su (2), Ve (11)}, PL = {Mo, Ma, Ju}
    expect(r.yogas.filter((y) => y.id === 'dhana').map((y) => y.key)).toEqual(['dhana:Su-Mo', 'dhana:Su-Ma', 'dhana:Su-Ju', 'dhana:Mo-Ve', 'dhana:Ma-Ve', 'dhana:Ju-Ve'])
  })
  it('Dhana by conjunction (Su, 5th lord, with Ve, 2nd lord, in any sign); no cancellation, the pair-table source and flag', () => {
    const y = item(yogasOf(place(BASE, { Su: at('Ge', 3) })), 'dhana:Su-Ve')
    expect(y).toMatchObject({ present: true, participants: ['Su', 'Ve'], cancellations: [] })
    expect(y.source).toEqual({ text: 'core@1 pair table', ref: 'cf. BPHS 41.16' })
    expect(y.flags).toEqual(['unverified:yogas.dhana.pairTable'])
  })
  it('§5.4: every Dhana item is flagged, present or not; no Rāja item is', () => {
    const r = yogasOf(BASE)
    for (const y of r.yogas.filter((x) => x.id === 'dhana')) expect(y.flags, y.key).toEqual(['unverified:yogas.dhana.pairTable'])
    expect(r.yogas.filter((x) => x.id === 'dhana' && !x.present).length).toBeGreaterThan(0)
    for (const y of r.yogas.filter((x) => x.id !== 'dhana')) expect(y.flags, y.key).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.14 Viparīta, §3.15 Neecha-bhanga, §3.16 Parivartana
// ---------------------------------------------------------------------------------------------------

describe('§3.14 Viparīta: the lord of the 6th, 8th or 12th in any of the 6th, 8th, 12th', () => {
  // Aries Lagna: lords Me (6), Ma (8), Ju (12)
  for (const [id, lord] of [['viparita.harsha', 'Me'], ['viparita.sarala', 'Ma'], ['viparita.vimala', 'Ju']] as const) {
    it(`${id}: ${lord} in each house`, () => {
      for (let h = 1; h <= 12; h++) {
        const y = item(yogasOf(place(BASE, { [lord]: (h - 1) * 30 + 17 })), id)
        expect(condOf(y, 'lord')).toMatchObject({ value: lord, pass: true })
        expect(condOf(y, 'lordInDusthana')).toMatchObject({ value: h, pass: [6, 8, 12].includes(h) })
        expect(y.participants).toEqual(y.present ? [lord] : [])
      }
    })
  }
})

describe('§3.15 Neecha-bhanga', () => {
  it('one item per debilitated graha, in CANON order, none for an undebilitated chart', () => {
    expect(yogasOf(BASE).yogas.filter((y) => y.id === 'neechabhanga')).toEqual([])
    const r = yogasOf(place(BASE, { Sa: at('Ar', 25), Su: at('Li', 10), Me: at('Li', 20) }))
    expect(r.yogas.filter((y) => y.id === 'neechabhanga').map((y) => y.key)).toEqual(['neechabhanga:Su', 'neechabhanga:Sa'])
  })
  it('a debilitated Mars: D is the Moon, so a.moon reads houseFrom(Mo,Mo) and is null (self-reference, §3.15)', () => {
    const y = item(yogasOf(place(BASE, { Ma: at('Cn', 10) })), 'neechabhanga:Ma')
    // IR-YO §5 self-reference: the counted graha only, no bhāva, no count
    expect(condOf(y, 'a.moon')).toEqual({
      id: 'a.moon', group: 'bhanga', factKey: 'houseFrom(Mo,Mo)', value: null, pass: false,
      refs: { grahas: ['Mo'], houses: [], signs: [], from: 'Mo', count: null, role: null, veto: false },
      label: 'Dispositor the Moon in a kendra from the Moon', fact: 'The Moon not counted from itself',
    })
    expect(condOf(y, 'a.lagna')).toMatchObject({ factKey: 'houseFrom(Mo,La)', value: 5, pass: false })
  })
  it('a debilitated Jupiter: E is the Moon, so b.moon reads houseFrom(Mo,Mo) and is null (self-reference, §3.15)', () => {
    // Ju in Cp; D = Sa (Aq: 11th from Ar, 7th from Le), E = Mo (Le: 5th from Ar)
    const y = item(yogasOf(place(BASE, { Ju: at('Cp', 10) })), 'neechabhanga:Ju')
    expect(condOf(y, 'b.moon')).toEqual({
      id: 'b.moon', group: 'bhanga', factKey: 'houseFrom(Mo,Mo)', value: null, pass: false,
      refs: { grahas: ['Mo'], houses: [], signs: [], from: 'Mo', count: null, role: null, veto: false },
      label: 'The Moon, lord of Jupiter’s exaltation sign, in a kendra from the Moon', fact: 'The Moon not counted from itself',
    })
    expect(condOf(y, 'b.lagna')).toMatchObject({ factKey: 'houseFrom(Mo,La)', value: 5, pass: false })
    expect(condOf(y, 'a.moon')).toMatchObject({ factKey: 'houseFrom(Sa,Mo)', value: 7, pass: true })
    expect([y.present, y.participants]).toEqual([true, ['Ju', 'Sa']])
  })
  it('a debilitated Moon: X is undefined, so c.lagna and c.moon read houseFrom(none,·) and are null', () => {
    // Mo in Sc; D = Ma (Sg: 9th from Ar, 2nd from Sc), E = Ve (Ge: 3rd from Ar, 8th from Sc); Ma in Sg aspects Pi,
    // Ge, Cn; Mo at Sc 10 = 220°: floor(220 · 9 / 30) = 66 ≡ 6 (Li navāṃśa, not Ta); Ma not in Cn: no exchange
    const p = place(BASE, { Mo: at('Sc', 10) })
    const y = item(yogasOf(p), 'neechabhanga:Mo')
    // IR-YO §5 `none`: no graha, no bhāva, the reference kept; the label's indefinite form
    expect(condOf(y, 'c.lagna')).toEqual({
      id: 'c.lagna', group: 'bhanga', factKey: 'houseFrom(none,La)', value: null, pass: false,
      refs: { grahas: [], houses: [], signs: [], from: 'As', count: null, role: null, veto: false },
      label: 'A graha exalted in the Moon’s debilitation sign, in a kendra from the Lagna', fact: 'No graha of the seven exalted in the Moon’s debilitation sign',
    })
    expect(condOf(y, 'c.moon')).toEqual({
      id: 'c.moon', group: 'bhanga', factKey: 'houseFrom(none,Mo)', value: null, pass: false,
      refs: { grahas: [], houses: [], signs: [], from: 'Mo', count: null, role: null, veto: false },
      label: 'A graha exalted in the Moon’s debilitation sign, in a kendra from the Moon', fact: 'No graha of the seven exalted in the Moon’s debilitation sign',
    })
    expect(condOf(y, 'e')).toMatchObject({ factKey: 'd9Sign(Mo)', value: 6, pass: false })
    expect([y.present, y.participants]).toEqual([false, []])
    // Ma in Aq is the 4th from Sc: a.moon
    const z = item(yogasOf(place(p, { Ma: at('Aq', 10) })), 'neechabhanga:Mo')
    expect(condOf(z, 'a.moon')).toMatchObject({ factKey: 'houseFrom(Ma,Mo)', value: 4, pass: true })
    expect([z.present, z.participants]).toEqual([true, ['Mo', 'Ma']])
  })
  it('a debilitated Mercury: E is Mercury itself, read literally (b.lagna = its own house)', () => {
    // Me in Pi (12th from Ar); D = Ju (Vi, 6th; its 7th aspect falls on Pi: d), X = Ve (Ar, 1st: c.lagna)
    const y = item(yogasOf(place(BASE, { Me: at('Pi', 3), Ve: at('Ar', 10) })), 'neechabhanga:Me')
    expect(condOf(y, 'b.lagna')).toMatchObject({ factKey: 'houseFrom(Me,La)', value: 12, pass: false })
    expect(condOf(y, 'b.moon')).toMatchObject({ factKey: 'houseFrom(Me,Mo)', value: 8, pass: false })
    expect(condOf(y, 'c.lagna')).toMatchObject({ factKey: 'houseFrom(Ve,La)', value: 1, pass: true })
    expect(condOf(y, 'd')).toMatchObject({ factKey: 'fullAspect(Ju,Me)', value: true, pass: true })
    expect(y.participants).toEqual(['Me', 'Ju', 'Ve'])
  })
  // §9.1: each of a.lagna … f passing, here each one alone. The Sun debilitated in Li: D = Ve, E = Ma, X = Sa (§1.2).
  // NB = BASE with Su in Li 10 and Sa moved to Ge (3rd from Ar, 11th from Le): Ve Ge (3rd / 11th), Ma Sg (9th / 5th),
  // Sa Ge (3rd / 11th) from Ar / Le; Ve in Ge aspects Sg, not Li; Su at Li 10 is in the Cp navāṃśa; no exchange.
  const NB = place(BASE, { Su: at('Li', 10), Sa: at('Ge', 10) })
  const BHANGA = ['a.lagna', 'a.moon', 'b.lagna', 'b.moon', 'c.lagna', 'c.moon', 'd', 'e', 'f']
  const sun = (p: Placed): ReturnType<typeof item> => item(yogasOf(p), 'neechabhanga:Su')
  it('NB: no bhanga condition passes, so the item is absent (negative)', () => {
    const y = sun(NB)
    expect([y.present, BHANGA.filter((id) => condOf(y, id).pass)]).toEqual([false, []])
  })
  const ALONE: [string, Placed, string, number | boolean, string[]][] = [
    ['a.lagna', place(NB, { Ve: at('Cn', 10) }), 'houseFrom(Ve,La)', 4, ['Su', 'Ve']], // Cn: 4th from Ar, 12th from Le
    ['a.moon', place(NB, { Ve: at('Sc', 10) }), 'houseFrom(Ve,Mo)', 4, ['Su', 'Ve']], // Sc: 8th from Ar, 4th from Le
    ['b.lagna', place(NB, { Ma: at('Cp', 10) }), 'houseFrom(Ma,La)', 10, ['Su', 'Ma']], // Cp: 10th from Ar, 6th from Le
    ['b.moon', place(NB, { Ma: at('Ta', 10) }), 'houseFrom(Ma,Mo)', 10, ['Su', 'Ma']], // Ta: 2nd from Ar, 10th from Le
    ['c.lagna', place(NB, { Sa: at('Cn', 10) }), 'houseFrom(Sa,La)', 4, ['Su', 'Sa']], // Cn: 4th from Ar, 12th from Le
    ['c.moon', place(NB, { Sa: at('Aq', 10) }), 'houseFrom(Sa,Mo)', 7, ['Su', 'Sa']], // Aq: 11th from Ar, 7th from Le
    // Ve in Ar aspects Li (7th); with a Ta Lagna, Ar is the 12th from the Lagna and the 9th from Le, so a.* fail
    ['d', place(NB, { Ve: at('Ar', 10), La: at('Ta', 5) }), 'fullAspect(Ve,Su)', true, ['Su', 'Ve']],
    // Li 21° = 201°: floor(201 · 9 / 30) = 60 ≡ 0 (mod 12), the Ar navāṃśa = EXALT[Su]
    ['e', place(NB, { Su: at('Li', 21) }), 'd9Sign(Su)', 0, ['Su']],
    // Su in Li (Venus's) and Ve in Le (the Sun's); the Moon moved to Cn so Ve in Le is not a kendra from it (2nd)
    ['f', place(NB, { Ve: at('Le', 10), Mo: at('Cn', 10) }), 'exchange(Su,Ve)', true, ['Su', 'Ve']],
  ]
  for (const [id, p, factKey, value, participants] of ALONE) {
    it(`condition ${id} alone (${factKey} = ${String(value)})`, () => {
      const y = sun(p)
      expect(condOf(y, id)).toMatchObject({ group: 'bhanga', factKey, value, pass: true })
      expect(BHANGA.filter((c) => condOf(y, c).pass)).toEqual([id])
      expect([y.present, y.participants]).toEqual([true, participants])
      // §5.4: only an item whose f passes carries the unverified flag; §3.2: the source cites PD 7.26, 7.28-29
      expect(y.flags).toEqual(id === 'f' ? ['unverified:yogas.neechabhanga.f'] : [])
      expect(y.source).toEqual({ text: 'Phaladeepika', ref: '7.26, 7.28-29' })
    })
  }
  it('§5.4: f passing together with another condition still flags the item; NB (absent) has no flag', () => {
    // the f chart with the Moon back in Le: Ve in Le is then also the 1st (a kendra) from the Moon, so a.moon passes
    const y = sun(place(NB, { Ve: at('Le', 10) }))
    expect(BHANGA.filter((c) => condOf(y, c).pass)).toEqual(['a.moon', 'f'])
    expect([y.present, y.participants, y.flags]).toEqual([true, ['Su', 'Ve'], ['unverified:yogas.neechabhanga.f']])
    expect(sun(NB).flags).toEqual([])
  })
  it('condition d is an aspect, not a conjunction: the dispositor in the debilitated graha’s sign does not pass d', () => {
    // Su debilitated in Li with its dispositor Ve; Ve is in its own sign, not aspecting it
    const y = item(yogasOf(place(BASE, { Su: at('Li', 10), Me: at('Li', 20), Ve: at('Li', 25) })), 'neechabhanga:Su')
    expect(condOf(y, 'd')).toMatchObject({ factKey: 'fullAspect(Ve,Su)', value: false, pass: false })
  })
})

describe('§3.16 Parivartana', () => {
  it('three exchanges at once (the most possible), each Mahā from an Aries Lagna', () => {
    // Su Cn / Mo Le (houses 4, 5); Ma Ta / Ve Ar (2, 1); Ju Cp / Sa Sg (10, 9)
    const p: Placed = { lagna: at('Ar', 5), lon: { Su: at('Cn', 10), Mo: at('Le', 10), Ma: at('Ta', 10), Me: at('Ge', 10), Ju: at('Cp', 10), Ve: at('Ar', 10), Sa: at('Sg', 10), Ra: at('Pi', 15), Ke: at('Vi', 15) } }
    const items = yogasOf(p).yogas.filter((y) => y.id.startsWith('parivartana.'))
    expect(items.map((y) => [y.key, y.id, y.present])).toEqual([
      ['parivartana:Su-Mo', 'parivartana.maha', true],
      ['parivartana:Ma-Ve', 'parivartana.maha', true],
      ['parivartana:Ju-Sa', 'parivartana.maha', true],
    ])
  })
  it('a graha in its own sign is not an exchange (Me in Ge)', () => {
    const r = yogasOf(place(BASE, { Me: at('Ge', 20) }))
    expect(maybeItem(r, 'parivartana:Me-Ve')).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------------------------------
// §4 Applicability, §5 output
// ---------------------------------------------------------------------------------------------------

describe('§4 applicability (unknown birth time)', () => {
  // §4: items whose conditions or cancellations read the Lagna → birth-time-unknown; the rest → positions-vary-in-window
  const LAGNA = /^(mahapurusha\.|kemadruma$|amala$|sakata$|raja:|dhana:|viparita\.|neechabhanga:|parivartana:)/
  it('without the chart’s indeterminate keys (no window), every item is undetermined, with the §4 reason; present and the conditions are still evaluated', () => {
    for (const gk of ['bphs-36.3', 'moon-kendra'] as const) {
      for (const kd of ['bphs-37.11', 'bj-13.3'] as const) {
        const p = place(BASE, { Ma: at('Cn', 10) }) // adds a neecha-bhanga item
        const known = yogasOf(p, { yogas: { gajakesari: gk, kemadruma: kd } })
        const unknown = yogasOf({ ...p, timeKnown: false }, { yogas: { gajakesari: gk, kemadruma: kd } })
        expect(unknown.yogas.map((y) => y.key)).toEqual(known.yogas.map((y) => y.key))
        unknown.yogas.forEach((y, i) => {
          const lagna = LAGNA.test(y.key) || (y.key === 'gajakesari' && gk === 'bphs-36.3')
          expect(y.applicable, y.key).toBe('undetermined')
          expect(y.applicabilityReason, `${y.key} ${gk} ${kd}`).toBe(lagna ? 'birth-time-unknown' : 'positions-vary-in-window')
          const k = known.yogas[i]
          // §4.1 (Wave 2A close, S2 R14): an undetermined item carries the presence-level fields; with no window both
          // are true. Updated: the comparison with the known item leaves them out (a known item has neither).
          // IR-YO §4.4 (2026-12-12): likewise each condition's valueVaries and passVaries and each cancellation's
          // appliesVaries; with no window each is true, but a null value's two and a lordship's passVaries are false.
          const { presenceVaries, participantsVary, ...rest } = y
          expect([presenceVaries, participantsVary], y.key).toEqual([true, true])
          expect(k !== undefined && ('presenceVaries' in k || 'participantsVary' in k)).toBe(false)
          const lordship = (c: YogaCondition): boolean => /^(lordOf|housesRuled)\(/.test(c.factKey)
          const plain = (c: YogaCondition): YogaCondition => {
            const { valueVaries, passVaries, ...base } = c
            expect([valueVaries, passVaries], `${y.key} ${c.id}`).toEqual([c.value !== null, c.value !== null && !lordship(c)])
            return base
          }
          const cancellations = rest.cancellations.map(({ appliesVaries, ...r }) => {
            expect(appliesVaries, `${y.key} ${r.ruleId}`).toBe(true)
            return { ...r, conditions: r.conditions.map(plain) }
          })
          expect({ ...rest, conditions: rest.conditions.map(plain), cancellations, applicable: true, applicabilityReason: undefined }).toEqual({ ...k, applicabilityReason: undefined })
          expect(k?.applicable).toBe(true)
          expect(k !== undefined && 'applicabilityReason' in k).toBe(false)
        })
        // §5.3: no count is stated when every item is undetermined; the known chart has an integer count
        expect(unknown.presentCount).toBeNull()
        expect(Number.isInteger(known.presentCount)).toBe(true)
      }
    }
  })

  // §4 with the chart's indeterminate keys: an item is applicable iff no key its facts read (the §4 table) is listed.
  // BASE: Su Ta, Mo Le, Ma Sg, Me Ta, Ju Vi, Ve Ge, Sa Aq. What each position item reads, by the §4 table:
  //   sunapha/anapha/durudhara: sign Mo + signs of TARA (Ma Me Ju Ve Sa); vesi/vasi/ubhayachari: sign Su + TARA;
  //   adhi: signs Mo Ju Ve Me + natures.Me; chandraMangala: Mo, Ma; budhaditya: Su, Me; gajakesari (moon-kendra): Mo, Ju.
  const POSITION = ['gajakesari', 'sunapha', 'anapha', 'durudhara', 'vesi', 'vasi', 'ubhayachari', 'adhi', 'chandraMangala', 'budhaditya']
  const under = (keys: string[]): Map<string, true | string | undefined> => {
    const s = settingsOf({ yogas: { gajakesari: 'moon-kendra' } })
    const r = evaluateYogas(factsOf(BASE, s), s.yogas, false, new Set(keys))
    expect(r.presentCount).toBeNull()
    return new Map(r.yogas.map((y) => [y.key, y.applicable === true ? true : y.applicabilityReason]))
  }
  const expectApplicable = (m: Map<string, true | string | undefined>, applicable: string[]): void => {
    for (const [key, v] of m) {
      if (applicable.includes(key)) expect(v, key).toBe(true)
      else expect(v, key).toBe(LAGNA.test(key) ? 'birth-time-unknown' : 'positions-vary-in-window')
    }
  }
  it('only the Lagna indeterminate: every position item is applicable, every Lagna item undetermined', () => {
    expectApplicable(under(['lagna', 'houses', 'yogas']), POSITION)
  })
  it('the Moon’s sign: the Moon’s items fall out; the Sun’s and Budhāditya stay', () => {
    expectApplicable(under(['lagna', 'bodies.Mo.sign']), ['vesi', 'vasi', 'ubhayachari', 'budhaditya'])
  })
  it('Jupiter’s sign (a tārā graha): every flanking item, Adhi and Gajakesari fall out', () => {
    expectApplicable(under(['lagna', 'bodies.Ju.sign']), ['chandraMangala', 'budhaditya'])
  })
  it('Mercury’s nature: only Adhi falls out (ORC-B1 reads it); a count of grahas does not read natures', () => {
    expectApplicable(under(['lagna', 'natures.Me']), POSITION.filter((k) => k !== 'adhi'))
  })
  it('a combustion, its orb, a nakṣatra or a varga key read by no position item changes nothing', () => {
    expectApplicable(under(['lagna', 'dignity.combustion.Ju', 'dignity.combustion.Ju.orb', 'bodies.Mo.nakshatra', 'vargas.D9.Ju', 'vargas.D9.Ju.sign', 'natures.Mo']), POSITION)
  })

  it('the §4 facts-to-keys table, fact by fact', () => {
    const k = (f: Fact, n = false): string[] => factKeysRead(f, n)
    expect(k({ kind: 'houseFrom', x: null, r: 'Mo' })).toEqual([])
    expect(k({ kind: 'houseFrom', x: 'Mo', r: 'Mo' })).toEqual([])
    expect(k({ kind: 'houseFrom', x: 'Ju', r: 'La' })).toEqual(['bodies.Ju.sign', 'lagna'])
    expect(k({ kind: 'grahasIn', n: 2, r: 'Mo', set: 'TARA' })).toEqual(['bodies.Mo.sign', 'bodies.Ma.sign', 'bodies.Me.sign', 'bodies.Ju.sign', 'bodies.Ve.sign', 'bodies.Sa.sign'])
    expect(k({ kind: 'grahasIn', n: 10, r: 'Mo', set: 'SEVEN' }, true)).toEqual([
      'bodies.Mo.sign',
      ...['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].map((p) => `bodies.${p}.sign`),
      ...['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].map((p) => `natures.${p}`),
    ])
    expect(k({ kind: 'grahasInKendra', r: 'La', set: 'SEVEN_NOT_MO' })).toEqual(['lagna', ...['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].map((p) => `bodies.${p}.sign`)])
    expect(k({ kind: 'dignity', x: 'Ju' })).toEqual(['vargas.D1.Ju.dignity'])
    expect(k({ kind: 'combust', x: 'Ju' })).toEqual(['dignity.combustion.Ju'])
    expect(k({ kind: 'nature', x: 'Me' })).toEqual(['natures.Me'])
    const others = ['Su', 'Mo', 'Ma', 'Me', 'Ve', 'Sa']
    expect(k({ kind: 'beneficsConjunct', x: 'Ju' })).toEqual(['bodies.Ju.sign', ...others.map((p) => `bodies.${p}.sign`), ...others.map((p) => `natures.${p}`)])
    expect(k({ kind: 'beneficsFullAspect', x: 'Ju' })).toEqual(k({ kind: 'beneficsConjunct', x: 'Ju' }))
    for (const kind of ['sameSign', 'rasiAspect'] as const) expect(k({ kind, a: 'Su', b: 'Me' })).toEqual(['bodies.Su.sign', 'bodies.Me.sign'])
    for (const kind of ['fullAspect', 'mutualFullAspect', 'exchange'] as const) expect(k({ kind, a: 'Ma', b: 'Ve' })).toEqual(['bodies.Ma.sign', 'bodies.Ve.sign'])
    // the D9 sign alone (UT-7.2 `vargas.<K>.<P>.sign`, Wave 2A close): a change of part that keeps the sign moves no fact
    expect(k({ kind: 'd9Sign', x: 'Ve' })).toEqual(['vargas.D9.Ve.sign'])
    expect(k({ kind: 'lordOf', h: 10 })).toEqual(['lagna'])
    expect(k({ kind: 'housesRuled', x: 'Sa' })).toEqual(['lagna'])
  })
})

describe('§5 output contract', () => {
  it('every catalog id is shipped and each has a positive and a negative fixture among the vectors and the fixtures here', () => {
    // positives/negatives gathered over the E10b.json chart vectors and the constructed charts of this file
    const charts: { p: Placed; patch: object }[] = [
      ...FIXTURE.vectors.filter((v) => v.tier !== 'enumeration').flatMap((v) => Object.values(v.runs ?? {}).map((patch) => ({ p: placedOf(v), patch }))),
      { p: BASE, patch: {} },
      { p: CLEAN, patch: {} },
      { p: SUN_CLEAN, patch: {} },
      { p: place(BASE, { Ma: at('Cn', 10), Ju: at('Cp', 10) }), patch: {} },
      { p: place(BASE, { Me: at('Ge', 20) }), patch: {} },
    ]
    const pos = new Set<string>()
    const neg = new Set<string>()
    for (const { p, patch } of charts) {
      const r = yogasOf(p, patch)
      for (const y of r.yogas) (y.present ? pos : neg).add(y.id)
      // an exchange-class yoga is negative where no item exists
      for (const id of ['parivartana.maha', 'parivartana.khala', 'parivartana.dainya', 'neechabhanga']) if (!r.yogas.some((y) => y.id === id && y.present)) neg.add(id)
    }
    for (const id of CORE_1_IDS) {
      expect(pos.has(id), `${id} positive`).toBe(true)
      expect(neg.has(id), `${id} negative`).toBe(true)
    }
  })
  it('an unknown birth time states no count (null, §5.3) although items are present at the working moment', () => {
    const r = yogasOf(place(BASE, { timeKnown: false }))
    expect(r.presentCount).toBeNull()
    expect(r.yogas.filter((y) => y.present).map((y) => y.key)).toEqual([
      'sunapha', 'vesi', 'sakata', 'budhaditya', 'raja:Ma-Ve', 'dhana:Ma-Ve', 'viparita.vimala', 'parivartana:Me-Ve',
    ])
    expect(r.catalog).toBe('core@1')
  })
  it('minor yogas never count: BASE with Budhāditya present counts 7 of its 8 present items', () => {
    const r = yogasOf(BASE)
    expect([r.yogas.filter((y) => y.present).length, r.presentCount, item(r, 'budhaditya').present]).toEqual([8, 7, true])
  })
  it('the evaluator rejects a catalog other than core@1', () => {
    const s = settingsOf()
    expect(() => evaluateYogas(factsOf(BASE, s), { ...s.yogas, catalog: 'core@2' as 'core@1' }, true)).toThrow(/unknown catalog/)
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.0 the DSL interpreter
// ---------------------------------------------------------------------------------------------------

describe('§3.0 DSL semantics', () => {
  const facts = factsOf(BASE, settingsOf())
  it('fact keys follow the §2 grammar', () => {
    const keys: [Fact, string][] = [
      [{ kind: 'houseFrom', x: 'Ju', r: 'Mo' }, 'houseFrom(Ju,Mo)'],
      [{ kind: 'houseFrom', x: null, r: 'La' }, 'houseFrom(none,La)'],
      [{ kind: 'grahasIn', n: 2, r: 'Mo', set: 'TARA' }, 'grahasIn(2,Mo,TARA)'],
      [{ kind: 'grahasInKendra', r: 'La', set: 'SEVEN_NOT_MO' }, 'grahasInKendra(La,SEVEN_NOT_MO)'],
      [{ kind: 'beneficsFullAspect', x: 'Ju' }, 'beneficsFullAspect(Ju)'],
      [{ kind: 'mutualFullAspect', a: 'Ma', b: 'Ve' }, 'mutualFullAspect(Ma,Ve)'],
      [{ kind: 'lordOf', h: 12 }, 'lordOf(12)'],
      [{ kind: 'housesRuled', x: 'Ma' }, 'housesRuled(Ma)'],
      [{ kind: 'd9Sign', x: 'Su' }, 'd9Sign(Su)'],
      [{ kind: 'rasiAspect', a: 'Su', b: 'Mo' }, 'rasiAspect(Su,Mo)'],
    ]
    for (const [f, k] of keys) expect(factKey(f)).toBe(k)
  })
  it('values: houses 1..12, a body from itself and `none` are null, lists in CANON order, nodes own nothing', () => {
    expect(readFact({ kind: 'houseFrom', x: 'Ju', r: 'Mo' }, facts)).toBe(2)
    expect(readFact({ kind: 'houseFrom', x: 'Mo', r: 'Mo' }, facts)).toBeNull()
    expect(readFact({ kind: 'houseFrom', x: null, r: 'Mo' }, facts)).toBeNull()
    expect(readFact({ kind: 'grahasIn', n: 2, r: 'La', set: 'ALL' }, facts)).toEqual(['Su', 'Me'])
    expect(readFact({ kind: 'grahasIn', n: 6, r: 'La', set: 'ALL' }, facts)).toEqual(['Ju', 'Ke'])
    expect(readFact({ kind: 'housesRuled', x: 'Ra' }, facts)).toEqual([])
    expect(readFact({ kind: 'housesRuled', x: 'Sa' }, facts)).toEqual([10, 11])
    expect(() => readFact({ kind: 'lordOf', h: 13 }, facts)).toThrow(RangeError)
    expect(() => readFact({ kind: 'grahasIn', n: 0, r: 'Mo', set: 'TARA' }, facts)).toThrow(RangeError)
  })
  it('§2: R is never a member of its own count (BASE: Mo alone in Le; Su, Me in Ta and Sa in Aq are kendras from it)', () => {
    expect(readFact({ kind: 'grahasIn', n: 1, r: 'Mo', set: 'ALL' }, facts)).toEqual([])
    expect(readFact({ kind: 'grahasInKendra', r: 'Mo', set: 'SEVEN' }, facts)).toEqual(['Su', 'Me', 'Sa'])
  })
  it('§2: Rāhu and Ketu are malefic (read from ChartResult.natures, functional §1.2)', () => {
    expect([facts.nature.Ra, facts.nature.Ke]).toEqual(['malefic', 'malefic'])
  })
  it('rasi aspect (jaimini-misc §5): Ta (fixed) aspects the movable signs except Ar (adjacent previous): Cn, Li, Cp', () => {
    // BASE: Su in Ta. Le is fixed, so not aspected; Ar is the excluded adjacent movable sign.
    const ve = (sign: Parameters<typeof at>[0]): unknown => readFact(rasiAspectsNode('Su', 'Ve').fact, factsOf(place(BASE, { Ve: at(sign, 10) }), settingsOf()))
    expect([ve('Cn'), ve('Li'), ve('Cp'), ve('Ar'), ve('Le')]).toEqual([true, true, true, false, false])
  })
  it('a null value never passes, also under `not`; `always` needs a value', () => {
    for (const t of [{ op: 'always' }, { op: 'not', test: { op: 'in', values: [1] } }, { op: 'eq', value: 1 }] as const) expect(passes(t, null, facts)).toBe(false)
    expect(passes({ op: 'always' }, 3, facts)).toBe(true)
  })
  it('only-nature needs a non-empty list; count compares lengths', () => {
    expect(passes(onlyNature(10, 'La', 'ALL', 'benefic').test, [], facts)).toBe(false)
    expect(passes(onlyNature(10, 'La', 'ALL', 'benefic').test, ['Ju', 'Ve'], facts)).toBe(true)
    expect(passes(onlyNature(10, 'La', 'ALL', 'benefic').test, ['Ju', 'Ra'], facts)).toBe(false)
    expect(passes(count('TARA', 2, 'Mo', 'eq', 2).test, ['Ma', 'Ju'], facts)).toBe(true)
    expect(passes(count('TARA', 2, 'Mo', 'le', 1).test, ['Ma', 'Ju'], facts)).toBe(false)
  })
  it('CNF: OR within a group, AND across groups, every condition evaluated (no short-circuit)', () => {
    const rule: Rule = all(
      any('g1', cond('first', inHouseFrom('Ju', 'La', [1])), cond('second', inHouseFrom('Ju', 'La', [6]))),
      any('g2', cond('third', not(inHouseFrom('Sa', 'La', [11])))),
      hemmed('Mo', 'TARA'),
    )
    const r = evaluateRule(rule, facts)
    expect(r.conditions.map((c) => [c.id, c.group, c.pass])).toEqual([
      ['first', 'g1', false],
      ['second', 'g1', true],
      ['third', 'g2', false],
      ['second', 'second', true],
      ['twelfth', 'twelfth', false],
    ])
    expect(r.holds).toBe(false)
  })
  it('malformed rules are rejected', () => {
    expect(() => validateRule([any('g')], 'x')).toThrow(/empty/)
    expect(() => validateRule([any('g', cond('a', inHouseFrom('Ju', 'La', [1]))), any('g', cond('b', inHouseFrom('Ju', 'La', [1])))], 'x')).toThrow(/appears twice/)
    expect(() => validateRule([any('g', cond('a', inHouseFrom('Ju', 'La', [1])), cond('a', inHouseFrom('Ju', 'La', [2])))], 'x')).toThrow(/appears twice/)
  })
})

describe('E10b.json vectors also pass through mismatches() strictly (self-test of the checker)', () => {
  it('a wrong value, a wrong pass, a missing item and a wrong presentCount are each reported', () => {
    const r = yogasOf(BASE)
    const bad = mismatches(
      {
        sunapha: { present: false, conditions: { second: { value: ['Ma'], pass: false } } },
        'raja:Su-Ju': {},
        $presentCount: 6,
      },
      r,
      'self',
    )
    expect(bad.map((m) => m.where)).toEqual(['self sunapha.present', 'self sunapha.conditions.second.value', 'self sunapha.conditions.second.pass', 'self raja:Su-Ju', 'self presentCount'])
  })
})
