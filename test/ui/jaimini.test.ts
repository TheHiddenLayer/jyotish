/**
 * Jaimini view (docs/spec/redesign/U6.md §4):
 * - (U6 fix round 2) a special lagna or a time-based upagraha without a value says which Vedic-day event the engine
 *   found missing (its `SUNRISE_POLAR` warning for that scope), not a fixed "no sunrise", in words (W15: "no next
 *   sunrise", never "— no next sunrise"). Tromsø (69.65° N): a day
 *   whose sunrise exists but whose next sunrise does not (the evening before the polar night), a day without its sunset
 *   or next sunrise (the midnight sun begins), and a day without a sunrise.
 * - (cross-screen cohesion) longitudes read as on every other screen: the sign first, then the position in the sign
 *   with unpadded degrees (DESIGN §2.2), the Overview Longitude cell's own figure; a kāraka's advancement in the same
 *   figures, so Guru advanced 9°17′04″ reads as his Overview cell does (the view wrote `09°17′04″` and `07°17′34″ Pi`).
 * - (cohesion QA) the special lagna and upagraha codes are one scheme: two ASCII letters of the name, the first capital,
 *   and no lowercase l, which the bundled Inter draws as a capital I (Kāla's code read "Kā", the one diacritic code).
 * - (U6 QA) the Strength view's Dīptādi convention lists only the disputes of the scheme in force: under Phaladīpikā no
 *   BPHS Khala or Kopa reading (one tagged "the default"), under BPHS no Phaladīpikā Śakta or relations reading; the
 *   disputes both lists share (Mercury's and the Moon's natures) under both.
 * - (W2) the Strength view's Dīptādi clauses name a relation by the one relation vocabulary (`relationName` on
 *   `DIGNITY_NAMES`, the Daśā "Between the lords" table) in the label mode: "in a sign of its Adhiśatru", never a fixed
 *   English "in a great enemy’s sign" beside IAST state names.
 */
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, CompoundRelation } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import type { DisplaySettings } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { VARIES_SR, VARIES_TITLE, tableLongitude } from '../../src/renderer/src/components/planetFacts'
import { DEEPTADI_STATES } from '@engine/deeptadi'
import { PLANET_IDS } from '@shared/types'
import {
  ARGALA_OUTCOME_WORDS,
  ARGALA_RULE_TEXT,
  DEEPTADI_BASIS,
  DEEPTADI_SCHEME_UNVERIFIED,
  POINT_ROW_NAMES,
  arcInSignText,
  argalaReferenceLabel,
  arudhaSetOf,
  arudhaVargas,
  deeptadiBasis,
  deeptadiClauseText,
  deeptadiClauseWords,
  deeptadiDisputes,
  deeptadiUnverifiedReason,
  KARAKA_VACANT_NO_PITRI,
  KARAKA_VACANT_TIE,
  karakaRows,
  pointRowCode,
  recordMarks,
  polarReason,
  shownLongitude,
  UNDETERMINED_MARKED,
  KARAKAMSHA_UNDETERMINED_MARKED,
  karakamshaTag,
  type PointRowCode,
} from '../../src/renderer/src/model/jaiminiView'
import { UNDETERMINED_TITLE } from '../../src/renderer/src/model/vargaView'
import { VARGA_ORDER } from '../../src/renderer/src/model/vargaNames'
import { relationName } from '../../src/renderer/src/model/dasha'
import { ITEMS as AVASTHA_ITEMS } from '../../src/renderer/src/model/settingsMeta/avastha'

initEphemeris(resolve('resources/ephe'))

const TROMSO = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' }
const tromso = (month: number, day: number, hour: number, patch: Parameters<typeof mergeCalcSettings>[0] = {}): ChartResult =>
  computeChart({ name: 'x', dateTime: { year: 1990, month, day, hour, minute: 0, second: 0 }, place: TROMSO, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings(patch))

describe('polarReason', () => {
  it('1990-11-23 22:00: the day has its sunrise but no next sunrise, so the timed upagrahas say so; the special lagnas are computed', () => {
    const c = tromso(11, 23, 22)
    expect(c.upagrahas.gulika).toBeNull()
    // Updated (W15): the reason is words, never a value that starts with "—" and runs on in words ("— no next sunrise").
    expect(polarReason(c, 'upagrahas')).toEqual({
      text: 'no next sunrise',
      title: 'Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has no next sunrise at this place.',
    })
    // The same screen says the birth is some hours after sunrise: the sunrise exists.
    expect(c.specialLagnas.elapsedMinutes).toBeGreaterThan(600)
    expect(c.specialLagnas.bhava).not.toBeNull()
    // Updated (W15): no reason is null, drawn as the one empty value ("—" spoken "none"), not a "—" string.
    expect(polarReason(c, 'specialLagnas')).toEqual({ text: null, title: undefined })
  })

  it('1990-11-23 22:00 with vedicDay ghaṭīs: the special lagnas need the next sunrise too, and say so beside the elapsed time', () => {
    const c = tromso(11, 23, 22, { jaimini: { specialLagna: { ghatiUnit: 'vedicDay' } } })
    expect(c.specialLagnas.elapsedMinutes).toBeGreaterThan(600)
    expect(c.specialLagnas.bhava).toBeNull()
    const r = polarReason(c, 'specialLagnas')
    expect(r.text).toBe('no next sunrise')
    // Updated (Cohesion #23): the engine's jaimini-misc §8.7 message writes `Ghaṭī Lagnas`, title case as display §2,
    // and the title is the engine's own message (W4: no renderer copy), as shell.test.ts and special-lagnas.test.ts read it.
    expect(r.title).toBe('Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no next sunrise at this place.')
  })

  it('1990-05-22 23:00: the midnight sun begins, no sunset or next sunrise', () => {
    expect(polarReason(tromso(5, 22, 23), 'upagrahas').text).toBe('no sunset or next sunrise')
  })

  it('1990-12-15 12:00: the polar night, no sunrise', () => {
    const c = tromso(12, 15, 12)
    expect(polarReason(c, 'upagrahas').text).toBe('no sunrise')
    expect(polarReason(c, 'specialLagnas').text).toBe('no sunrise')
    expect(c.specialLagnas.elapsedMinutes).toBeNull()
  })

  it('reads nothing into a chart the engine left whole', () => {
    const c = tromso(3, 21, 12)
    expect(c.upagrahas.gulika).not.toBeNull()
    expect(polarReason(c, 'upagrahas')).toEqual({ text: null, title: undefined })
  })
})

const D: DisplaySettings = DEFAULT_DISPLAY_SETTINGS
const withFormat = (f: Partial<DisplaySettings['format']>): DisplaySettings => ({ ...D, format: { ...D.format, ...f } })

/** The e2e golden chart (E2E Chennai 1980: 1980-03-15 06:45 IST, Chennai 13.08784° N 80.27847° E, 14 m). */
const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
const chennai = (): ChartResult => computeChart({ name: 'E2E Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))

describe('shownLongitude: the sign first, then the Overview Longitude cell', () => {
  const c = chennai()

  it('special lagnas and upagrahas: sign index and unpadded figure (Bhāva Lagna Pi 7°17′34″, Ghaṭī Lagna Ar 2°23′34″)', () => {
    expect(shownLongitude(c.specialLagnas.bhava ?? Number.NaN, D)).toEqual({ sign: 11, figure: '7°17′34″' })
    expect(shownLongitude(c.specialLagnas.ghati ?? Number.NaN, D)).toEqual({ sign: 0, figure: '2°23′34″' })
    expect(shownLongitude(c.specialLagnas.hora ?? Number.NaN, D)).toEqual({ sign: 11, figure: '13°34′04″' })
    expect(shownLongitude(c.upagrahas.upaketu, D).figure).toBe('1°02′07″')
  })

  it('a graha reads exactly as its Overview Longitude cell and in the sign the engine gives it', () => {
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      const b = c.bodies[p]
      expect(shownLongitude(b.lon, D)).toEqual({ sign: b.sign, figure: tableLongitude(b.lon, D) })
    }
  })

  it('never a leading zero, in any sign format; the absolute styles write the whole longitude with no sign', () => {
    for (const longitude of ['sign-dms', 'jh'] as const) {
      const r = shownLongitude(337.29298031376294, withFormat({ longitude }))
      expect(r).toEqual({ sign: 11, figure: '7°17′34″' })
    }
    expect(shownLongitude(337.29298031376294, withFormat({ longitude: 'absolute-dms' }))).toEqual({ sign: null, figure: '337°17′34″' })
    expect(shownLongitude(337.29298031376294, withFormat({ longitude: 'decimal' }))).toEqual({ sign: null, figure: '337.292980' })
  })

  it('rounding keeps the sign (KEEP_SIGN): 29°59′59.7″ of Aries rounds within Aries', () => {
    expect(shownLongitude(29 + 59 / 60 + 59.7 / 3600, withFormat({ angleRounding: 'round-sec-keep-sign' }))).toEqual({ sign: 0, figure: '29°59′59″' })
    expect(shownLongitude(29 + 59 / 60 + 59.7 / 3600, D)).toEqual({ sign: 0, figure: '29°59′59″' })
  })

  it('seconds decimals are cut, and the numerals follow the setting', () => {
    expect(shownLongitude(337.29298031376294, withFormat({ secondsDecimals: 2 })).figure).toBe('7°17′34.72″')
    expect(shownLongitude(337.29298031376294, withFormat({ numerals: 'devanagari' })).figure).toBe('७°१७′३४″')
  })
})

describe('arcInSignText: a kāraka’s advancement in the same figures', () => {
  const c = chennai()
  const adv = (p: string): number => c.karakas.assignments.find((a) => a.planet === p)?.advancement ?? Number.NaN

  it('unpadded, and equal to the graha’s Overview Longitude cell (Guru 9°17′04″, Candra 6°28′07″, Sūrya 1°02′07″)', () => {
    expect(arcInSignText(adv('Ju'), D)).toBe('9°17′04″')
    expect(arcInSignText(adv('Mo'), D)).toBe('6°28′07″')
    expect(arcInSignText(adv('Su'), D)).toBe('1°02′07″')
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect(arcInSignText(adv(p), D)).toBe(tableLongitude(c.bodies[p].lon, D))
  })

  it('Rāhu counts from the end of the sign: 30° less his degree (4.396468°, 4°23′47.29″ cut to 4°23′47″; 25.603531°, 25°36′12″)', () => {
    expect(arcInSignText(c.bodies.Ra.degInSign, D)).toBe('4°23′47″')
    expect(arcInSignText(adv('Ra'), D)).toBe('25°36′12″')
  })

  it('rounding never writes 30° for an arc short of it; a full 30° reads 30°00′00″', () => {
    expect(arcInSignText(29.999999, withFormat({ angleRounding: 'round-sec-keep-sign' }))).toBe('29°59′59″')
    expect(arcInSignText(30, D)).toBe('30°00′00″')
    expect(arcInSignText(adv('Sa'), withFormat({ numerals: 'devanagari' }))).toBe('२९°५९′४०″')
  })
})

describe('pointRowCode: the special lagna and upagraha codes are one scheme', () => {
  const codes = (Object.keys(POINT_ROW_NAMES) as PointRowCode[]).map((c) => ({ c, shown: pointRowCode(c), iast: POINT_ROW_NAMES[c].iast }))
  // The IAST name in ASCII letters ("Śrī lagna" → "sri lagna"), to read a code's letters in it.
  const ascii = (s: string): string => s.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase()

  it('every code is two ASCII letters, the first a capital, with no lowercase l (Inter draws l and I alike)', () => {
    for (const { c, shown } of codes) {
      expect(shown, c).toMatch(/^[A-Z][A-Za-z]$/)
      expect(shown, c).not.toMatch(/l/)
    }
  })

  it('each code is two letters of its name, in order, the first the name’s first; no two rows share a code', () => {
    for (const { c, shown, iast } of codes) {
      const name = ascii(iast)
      expect(name[0], c).toBe(shown[0]?.toLowerCase())
      expect(name.indexOf(shown[1]?.toLowerCase() ?? '?', 1), `${c} ${shown} in ${iast}`).toBeGreaterThan(0)
    }
    expect(new Set(codes.map((x) => x.shown)).size).toBe(codes.length)
  })

  it('Kāla is "Ka" (the engine keys it Kl); every other row writes the engine’s code', () => {
    expect(pointRowCode('Kl')).toBe('Ka')
    expect(codes.filter((x) => x.shown !== x.c).map((x) => x.c)).toEqual(['Kl'])
  })
})

/**
 * S6 (plan-final §6): the Jaimini view's varga ārūḍha selector, Argalā table and the Strength view's Dīptādi row read
 * the engine's sets and ids, and only put them in words (D24). Charts at seeded dates and places (a fixed LCG), so the
 * words are known to cover every rule, outcome and Dīptādi clause the engine produces, not only one chart's.
 */
describe('S6 words: varga ārūḍhas, argalā, Dīptādi', () => {
  const PLACES = [
    { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' },
    { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London' },
    { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' },
    TROMSO,
  ]
  let seed = 20261209
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const charts: ChartResult[] = Array.from({ length: 48 }, (_, i) =>
    computeChart(
      {
        name: `s${i}`,
        dateTime: { year: 1900 + Math.floor(rnd() * 200), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28), hour: Math.floor(rnd() * 24), minute: Math.floor(rnd() * 60), second: 0 },
        place: PLACES[i % PLACES.length] ?? TROMSO,
        timeMode: 'zone',
      } satisfies ChartInput,
      mergeCalcSettings(i % 2 ? { jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } } : {}),
    ),
  )

  it('the varga choices are the charted vargas in the app order, D1 first; D1 is the top-level set, another its own', () => {
    for (const c of charts) {
      const vs = arudhaVargas(c)
      expect(vs[0]).toBe('D1')
      expect(vs).toEqual(VARGA_ORDER.filter((k) => c.arudhas.byVarga?.[k] !== undefined))
      expect(vs).toContain('D9')
      expect(arudhaSetOf(c, 'D1')).toBe(c.arudhas)
      for (const k of vs.slice(1)) expect(arudhaSetOf(c, k)).toBe(c.arudhas.byVarga?.[k])
    }
  })

  it('a set computed without the vargas offers no choice and shows the D1 set', () => {
    const c = charts[0] ?? tromso(11, 23, 22)
    const bare = { arudhas: { ...c.arudhas, byVarga: undefined } }
    expect(arudhaVargas(bare)).toEqual([])
    expect(arudhaSetOf(bare, 'D9')).toBe(bare.arudhas)
  })

  it('every argalā entry the engine gives has its rule in words and its outcome in words; a tie never reads as a win', () => {
    const rules = new Set<string>()
    const outcomes = new Set<string>()
    for (const c of charts) {
      const by = c.argala?.byReference
      expect(by).toBeDefined()
      if (!by) continue
      const refs = Object.keys(by)
      expect(refs).toHaveLength(13)
      for (const at of Object.values(by)) {
        expect(at.entries.length).toBeGreaterThanOrEqual(4)
        for (const e of at.entries) {
          rules.add(e.rule)
          outcomes.add(e.outcome)
          expect(ARGALA_RULE_TEXT[e.rule].name.length).toBeGreaterThan(0)
          expect(ARGALA_OUTCOME_WORDS[e.outcome]).toBeTruthy()
        }
      }
    }
    // the seeded charts reach every rule and outcome, so none is worded by guess
    expect([...rules].sort()).toEqual(Object.keys(ARGALA_RULE_TEXT).sort())
    expect([...outcomes].sort()).toEqual(Object.keys(ARGALA_OUTCOME_WORDS).sort())
    expect(ARGALA_OUTCOME_WORDS.tie).toBe('tie (strength not compared)')
    expect(ARGALA_RULE_TEXT['points.argala.vipareeta'].title).toMatch(/disputed/)
    expect(argalaReferenceLabel('AL')).toBe('AL')
    expect(argalaReferenceLabel(7)).toBe('7')
  })

  it('every Dīptādi clause of both schemes has its basis in words, cited to its own verse; an unknown id has none', () => {
    const ids = Object.values(DEEPTADI_STATES).flatMap((t) => t.map((d) => d.ruleId))
    expect(Object.keys(DEEPTADI_BASIS).sort()).toEqual([...ids].sort())
    for (const id of ids) {
      const b = deeptadiBasis(id)
      expect(b, id).not.toBeNull()
      const [, book, ch, v] = /^(BPHS|PD)(\d+)\.(\d+)\//.exec(id) ?? []
      expect(b?.verse, id).toBe(`${book === 'PD' ? 'Phaladīpikā' : 'BPHS'} ${ch}.${v}`)
    }
    expect(deeptadiBasis('BPHS45.8/unknown')).toBeNull()
  })

  it('W2: a clause names its relation by the one relation vocabulary (relationName on DIGNITY_NAMES) in every label mode, never by fixed English words', () => {
    // The relation each clause holds on, from the spec's "Holds when" column (jaimini-misc §11.3.4 BPHS 45, §11.3.5
    // Phaladīpikā 3: suhṛd = friend or great friend, śatru = enemy or great enemy, the varga clauses in a neutral's sign),
    // independent of the view's table. Every other clause names no relation.
    const RELS: Readonly<Record<string, readonly CompoundRelation[]>> = {
      'BPHS45.8/adhimitra': ['greatFriend'],
      'BPHS45.8/mitra': ['friend'],
      'BPHS45.8/sama': ['neutral'],
      'BPHS45.9/shatru': ['enemy'],
      'BPHS45.9/khala-griha': ['greatEnemy'],
      'PD3.18/suhrid': ['friend', 'greatFriend'],
      'PD3.18/saumya-varga': ['neutral'],
      'PD3.19/papa-varga': ['neutral'],
      'PD3.19/shatru-griha': ['enemy', 'greatEnemy'],
    }
    for (const id of Object.keys(DEEPTADI_BASIS)) {
      const b = deeptadiBasis(id)!
      for (const mode of ['en', 'iast', 'hi'] as const) {
        const words = deeptadiClauseWords(b, mode)
        const rels = words.filter((w) => 'rel' in w)
        const said = `${id} ${mode}`
        expect(rels.map((w) => ('rel' in w ? w.rel : null)), said).toEqual(RELS[id] ?? [])
        for (const w of rels) {
          if (!('rel' in w)) continue
          // the word is the Daśā "Between the lords" table's own, in the label mode, with its English for the tooltip
          expect(w.text, said).toBe(relationName(w.rel, mode).text)
          expect(w.english, said).toBe(relationName(w.rel, 'en').text)
        }
        // the connective words carry no relation word of their own (the clauses wrote "in a great enemy’s sign")
        const own = words.filter((w) => !('rel' in w)).map((w) => w.text).join('|')
        expect(own, said).not.toMatch(/friend|neutral|enemy/i)
        // English relation words only in the English mode; the Devanagari mode writes the relation in Devanagari
        if (mode !== 'en') expect(deeptadiClauseText(b, mode), said).not.toMatch(/friend|neutral|enemy/i)
        if (mode === 'hi' && rels.length) expect(rels.every((w) => /^[\u0900-\u097F]+$/.test(w.text)), said).toBe(true)
      }
    }
    // as read, in the three modes (capitalised as the English tables are: `Great enemy`)
    const khala = deeptadiBasis('BPHS45.9/khala-griha')!
    expect(deeptadiClauseText(khala, 'en')).toBe('in a sign of its Great enemy')
    expect(deeptadiClauseText(khala, 'iast')).toBe('in a sign of its Adhiśatru')
    expect(deeptadiClauseText(khala, 'hi')).toBe('in a sign of its अधिशत्रु')
    expect(deeptadiClauseText(deeptadiBasis('PD3.19/shatru-griha')!, 'iast')).toBe('in a sign of its Śatru or Adhiśatru')
    expect(deeptadiClauseText(deeptadiBasis('PD3.19/papa-varga')!, 'iast')).toBe('in a sign of its Sama, in malefic vargas')
    expect(deeptadiClauseText(deeptadiBasis('PD3.18/sphuta-rashmi')!, 'hi')).toBe('retrograde')
  })

  it('exactly the Phaladīpikā varga clauses (Śānta, Khala) are unverified, with the reason; every verse-stated clause is not (W6)', () => {
    // jaimini-misc §11.3.9 Q6 names the two states whose clause no source holds: PD Śānta and Khala (by the engine's keys).
    const want = DEEPTADI_STATES.phaladeepika3.filter((d) => d.key === 'shanta' || d.key === 'khala').map((d) => d.ruleId)
    expect(want.sort()).toEqual(['PD3.18/saumya-varga', 'PD3.19/papa-varga'])
    const flagged = Object.entries(DEEPTADI_BASIS)
      .filter(([, b]) => b.unverified !== undefined)
      .map(([id]) => id)
    expect(flagged.sort()).toEqual(want)
    for (const id of want) {
      const why = deeptadiBasis(id)?.unverified ?? ''
      // the shared tag's tooltip grammar ("Unverified: …"), naming the app's own test and that no source states it
      expect(why, id).toMatch(/^Unverified: /)
      expect(why, id).toMatch(/ṣaḍvarga test/)
      expect(why, id).toMatch(/this app’s construction, which no source states\./)
      expect(why, id).not.toMatch(/'/)
    }
  })

  it('a scheme is unverified exactly when one of its clauses is; its chip reason names the varga test and what rests on it', () => {
    for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
      const has = DEEPTADI_STATES[scheme].some((d) => deeptadiBasis(d.ruleId)?.unverified !== undefined)
      expect(DEEPTADI_SCHEME_UNVERIFIED[scheme] !== null, scheme).toBe(has)
    }
    expect(Object.keys(DEEPTADI_SCHEME_UNVERIFIED).sort()).toEqual(Object.keys(DEEPTADI_STATES).sort())
    const pd = DEEPTADI_SCHEME_UNVERIFIED.phaladeepika3 ?? ''
    expect(pd).toMatch(/^Unverified: Śānta and Khala rest on a varga test/)
    // Updated (Wave 2A residue, W6): the engine names every state that rests on the test (`restsOnVargaTest`,
    // jaimini-misc §11.3.1) and each such row is tagged, so the chip says what rests on it, no longer "may rest on it".
    expect(pd).toMatch(/A Śakta raised from Khala, or a Nipīḍita lowered from Śānta, in a neutral’s sign rests on it too\.$/)
    expect(pd).not.toMatch(/\bmay\b/)
    expect(pd).not.toMatch(/'/)
  })

  it('W6: a Dīptādi state is tagged Unverified exactly when its clause is the varga test or the engine marks it restsOnVargaTest', () => {
    // The helper, by the engine's own fields: the clause's reason first, else the scheme's for a state resting on the test.
    const vargaReason = deeptadiBasis('PD3.19/papa-varga')!.unverified
    expect(deeptadiUnverifiedReason({ ruleId: 'PD3.19/papa-varga', restsOnVargaTest: true }, 'phaladeepika3')).toBe(vargaReason)
    expect(deeptadiUnverifiedReason({ ruleId: 'PD3.18/sphuta-rashmi', restsOnVargaTest: true }, 'phaladeepika3')).toBe(DEEPTADI_SCHEME_UNVERIFIED.phaladeepika3)
    expect(deeptadiUnverifiedReason({ ruleId: 'PD3.18/sphuta-rashmi' }, 'phaladeepika3')).toBeUndefined()
    expect(deeptadiUnverifiedReason({ ruleId: 'BPHS45.8/svocca' }, 'bphs45')).toBeUndefined()
    // On computed charts: the tag set equals the varga-clause states plus the engine's restsOnVargaTest states, and the
    // reference chart of jaimini-misc §11.3.1 (1980-03-15 06:45 IST Chennai) tags Su (Śānta), Ma and Ju (Śakta).
    const chennai = computeChart(
      { name: 'ref', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' } satisfies ChartInput,
      mergeCalcSettings({ jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } }),
    )
    let rests = 0
    for (const c of [chennai, ...charts]) {
      const dp = c.avasthas.deeptadi
      if (!dp) continue
      for (const p of PLANET_IDS) {
        const st = dp.byPlanet[p]
        if (!st) continue
        const why = deeptadiUnverifiedReason(st, dp.scheme)
        const varga = deeptadiBasis(st.ruleId)?.unverified !== undefined
        expect(why !== undefined, `${c.input.name} ${p} ${st.ruleId}`).toBe(varga || st.restsOnVargaTest === true)
        if (st.restsOnVargaTest && !varga) {
          rests++
          expect(why).toBe(DEEPTADI_SCHEME_UNVERIFIED[dp.scheme])
        }
      }
    }
    expect(rests).toBeGreaterThan(0)
    const tagged = PLANET_IDS.filter((p) => {
      const st = chennai.avasthas.deeptadi?.byPlanet[p]
      return st ? deeptadiUnverifiedReason(st, 'phaladeepika3') !== undefined : false
    })
    expect(tagged).toEqual(['Su', 'Ma', 'Ju'])
    expect(['Ma', 'Ju'].map((p) => chennai.avasthas.deeptadi?.byPlanet[p as 'Ma']?.iast)).toEqual(['Śakta', 'Śakta'])
  })

  it('the seeded Phaladīpikā charts reach a varga clause, so the tag is drawn on real charts (not only in the table)', () => {
    const reached = charts.flatMap((c) => Object.values(c.avasthas.deeptadi?.byPlanet ?? {}).filter((d) => d !== null && deeptadiBasis(d.ruleId)?.unverified !== undefined))
    expect(reached.length).toBeGreaterThan(0)
    for (const c of charts)
      if (c.avasthas.deeptadi?.scheme === 'bphs45') for (const d of Object.values(c.avasthas.deeptadi.byPlanet)) expect(d === null || deeptadiBasis(d.ruleId)?.unverified === undefined).toBe(true)
  })

  it('each chart’s Dīptādi states (seven grahas; none for the nodes) all have their basis', () => {
    for (const c of charts) {
      const dp = c.avasthas.deeptadi
      expect(dp).toBeDefined()
      for (const p of PLANET_IDS) {
        const st = dp?.byPlanet[p]
        if (p === 'Ra' || p === 'Ke') expect(st).toBeNull()
        else expect(deeptadiBasis(st?.ruleId ?? '')).not.toBeNull()
      }
    }
  })
})

describe('deeptadiDisputes: the Dīptādi convention lists the disputes of the scheme in force (U6 QA)', () => {
  const item = AVASTHA_ITEMS.find((i) => i.technical.key === 'jaimini.avastha.deeptadiScheme')
  const disputed = item?.disputed
  const sources = disputed?.sources ?? []
  // The catalogue's entries by what they dispute, read here from their words (independent of the filter, which looks up
  // the catalogue's `disputed.options` and never reads the prose): a state or rule of one list only (BPHS's Khala and
  // Kopa; Phaladīpikā's Śakta and its relations), or a nature both lists use (Mercury's and the Moon's, in BPHS Vikala
  // and the Phaladīpikā varga test).
  const bphsOnly = sources.filter((x) => /^BPHS (Khala|Kopa) /.test(x))
  const pdOnly = sources.filter((x) => /^Phaladīpikā (Śakta|relations) /.test(x))
  const shared = sources.filter((x) => /^(Mercury’s|The Moon’s) nature in BPHS Vikala and the Phaladīpikā varga test, /.test(x))

  it('the 13 catalogue entries are each one of those three kinds, and the filter lists each under the schemes it disputes', () => {
    expect(sources).toHaveLength(13)
    expect([bphsOnly.length, pdOnly.length, shared.length]).toEqual([5, 4, 4])
    const bphs = deeptadiDisputes(disputed, 'bphs45')
    const pd = deeptadiDisputes(disputed, 'phaladeepika3')
    for (const x of bphsOnly) expect([bphs.includes(x), pd.includes(x)], x).toEqual([true, false])
    for (const x of pdOnly) expect([bphs.includes(x), pd.includes(x)], x).toEqual([false, true])
    for (const x of shared) expect([bphs.includes(x), pd.includes(x)], x).toEqual([true, true])
  })

  it('Phaladīpikā: no BPHS Khala or Kopa reading (nor its "the default"); its own and the shared ones, in order', () => {
    const got = deeptadiDisputes(disputed, 'phaladeepika3')
    expect(got).toEqual(sources.filter((x) => !bphsOnly.includes(x)))
    expect(got.some((x) => /Khala|Kopa/.test(x))).toBe(false)
    expect(got.filter((x) => x.startsWith('Phaladīpikā '))).toEqual(pdOnly)
    expect(shared.every((x) => got.includes(x))).toBe(true)
  })

  it('BPHS: no Phaladīpikā Śakta or relations reading; its own and the shared ones, in order', () => {
    const got = deeptadiDisputes(disputed, 'bphs45')
    expect(got).toEqual(sources.filter((x) => !pdOnly.includes(x)))
    expect(got.some((x) => /^Phaladīpikā /.test(x) || /Śakta/.test(x))).toBe(false)
    expect(got.filter((x) => x.startsWith('BPHS '))).toEqual(bphsOnly)
    expect(shared.every((x) => got.includes(x))).toBe(true)
  })

  it('a source is sorted by its disputed.options entry, never by its words; null or no entry concerns both lists', () => {
    // Prose that names the other scheme, or none, or both in another order: the options entry alone decides.
    const a = 'BPHS Khala: concerns Phaladīpikā only'
    const b = 'Khala (BPHS) in an enemy’s sign: a source'
    const c = 'Combustion orbs: a source'
    const d = 'Phaladīpikā Śakta: concerns both'
    const e = 'Kopa: no entry'
    const reworded = { sources: [a, b, c, d, e], options: [['phaladeepika3'], ['bphs45'], null, ['bphs45', 'phaladeepika3']] }
    expect(deeptadiDisputes(reworded, 'bphs45')).toEqual([b, c, d, e])
    expect(deeptadiDisputes(reworded, 'phaladeepika3')).toEqual([a, c, d, e])
    // A catalogue item that does not sort its sources lists them all, as Settings does; no DISPUTED record, none.
    expect(deeptadiDisputes({ sources: [a, b] }, 'bphs45')).toEqual([a, b])
    expect(deeptadiDisputes(undefined, 'phaladeepika3')).toEqual([])
  })
})

describe('W15: a vacant kāraka role says why in words, never "none" beside the empty value', () => {
  const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
  const chart = (patch: Parameters<typeof mergeCalcSettings>[0]): ChartResult =>
    computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings(patch))

  it('the seven-kāraka scheme without Pitṛ lists a vacant PiK after the MK, in words (the view wrote "none in the 7-kāraka scheme" beside "—")', () => {
    const rows = karakaRows(chart({ jaimini: { karaka: { scheme: 'sevenNoPitri' } } }).karakas)
    expect(rows.map((r) => r.karaka)).toEqual(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'])
    const pik = rows.find((r) => r.karaka === 'PiK')!
    expect(pik).toEqual({ karaka: 'PiK', planets: [], advancement: null, vacant: KARAKA_VACANT_NO_PITRI })
    expect(KARAKA_VACANT_NO_PITRI).toBe('vacant: the seven-kāraka scheme has no Pitṛkāraka')
    for (const words of [KARAKA_VACANT_NO_PITRI, KARAKA_VACANT_TIE]) expect(words).not.toMatch(/\bnone\b|—/)
    // every other role holds its graha
    expect(rows.filter((r) => r.karaka !== 'PiK').every((r) => r.planets.length === 1 && r.vacant === null)).toBe(true)
  })

  it('the eight-kāraka scheme has a PiK of its own and no vacant row', () => {
    const rows = karakaRows(chart({}).karakas)
    expect(rows.map((r) => r.karaka)).toEqual(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'])
    expect(rows.every((r) => r.vacant === null && r.planets.length === 1)).toBe(true)
  })

  it('a role left by a tie is vacant with its own words', () => {
    const rows = karakaRows({ scheme: 'eight', assignments: [{ karaka: 'AK', planet: 'Su', advancement: 20 }, { karaka: 'AmK', planet: null, advancement: null }] } as unknown as ChartResult['karakas'])
    expect(rows.find((r) => r.karaka === 'AmK')?.vacant).toBe(KARAKA_VACANT_TIE)
  })

  it('the rendered PiK row writes the words alone, no "—" or "none" beside them', async () => {
    type El = ReturnType<typeof createElement>
    const { Jaimini } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Jaimini' + '.tsx')) as { Jaimini: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    // the view's D9 (ChartView) reads the device pixel ratio as it first renders
    const render = (c: ChartResult): string => {
      vi.stubGlobal('window', { devicePixelRatio: 1 })
      try {
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Jaimini, { chart: c }) }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
    const html = render(chart({ jaimini: { karaka: { scheme: 'sevenNoPitri' } } }))
    const at = html.indexOf('<span class="kc">PiK</span>')
    expect(at).toBeGreaterThan(0)
    const row = html.slice(at, html.indexOf('</tr>', at))
    const [graha, adv] = row
      .split('<td')
      .slice(1)
      .map((td) => td.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ''))
    // the role's cell: the words alone (W15: the "none" read beside the advancement's "—" said the same twice)
    expect(graha).toBe('vacant: the seven-kāraka scheme has no Pitṛkāraka')
    // the advancement: the one empty value, "—" with "none" for a screen reader only
    expect(adv).toBe('—none')
    expect(row.slice(row.lastIndexOf('<td'))).toContain('<span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span>')
  })
})

describe('W14: a record the engine judges only as a whole (recordMarks)', () => {
  it('the record key alone: whole, and no item marked', () => {
    const m = recordMarks({ indeterminate: ['karakas', 'arudhas', 'argala', 'bodies.Mo.sign'] }, 'karakas')
    expect([m.whole, m.item('AK'), m.item('karakamsha')]).toEqual([true, false, false])
  })

  it('an item key makes the record per item: only that item is marked, the record key beside it marks nothing more', () => {
    const k = recordMarks({ indeterminate: ['karakas', 'karakas.AK', 'karakas.Ju.advancement'] }, 'karakas')
    expect([k.whole, k.item('AK'), k.item('Ju.advancement'), k.item('AmK')]).toEqual([false, true, true, false])
    const a = recordMarks({ indeterminate: ['arudhas', 'arudhas.D1.A1'] }, 'arudhas')
    expect([a.whole, a.item('D1.A1'), a.item('D1.A1.lord'), a.item('D9.A1')]).toEqual([false, true, false, false])
    // a key of another record with the same stem is not this record's item
    const g = recordMarks({ indeterminate: ['argala', 'argalaX.1'] }, 'argala')
    expect([g.whole, g.item('1')]).toEqual([true, false])
  })

  it('not listed (a known birth time, or the engine certain of it all day): nothing', () => {
    for (const indeterminate of [undefined, [], ['arudhas']]) {
      const m = recordMarks({ indeterminate }, 'karakas')
      expect([m.whole, m.item('AK')]).toEqual([false, false])
    }
  })

  type El = ReturnType<typeof createElement>
  const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
  const at = (hour: number, timeKnown: boolean): ChartResult => computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour, minute: 0, second: 0 }, timeKnown, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
  /** The Jaimini view rendered to static markup in the app's provider (the view's own imports load lazily: `.tsx`). */
  const renderer = async (): Promise<(chart: ChartResult) => string> => {
    const { Jaimini } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Jaimini' + '.tsx')) as { Jaimini: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    return (chart) => {
      vi.stubGlobal('window', { devicePixelRatio: 1 })
      try {
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Jaimini, { chart }) }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
  }
  const section = (h: string, cls: string): string => {
    const i = h.indexOf(`<section class="panel ${cls}"`)
    return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i))
  }
  const text = (x: string): string => x.replace(/<span class="visually-hidden sr-text">.*?<\/span>/g, '').replace(/<[^>]+>/g, '').trim()
  /** Per card: the marked column heads' text, the value cells marked, the marked facts outside a table, the tag's title. */
  const marks = (h: string, cls: string): { heads: string[]; cells: number; facts: number; tag: string | null; titles: string[] } => {
    const sec = section(h, cls)
    const thead = sec.slice(sec.indexOf('<thead>'), sec.indexOf('</thead>'))
    const ths = thead.split(/<th[\s>]/).slice(1)
    const tbody = sec.slice(sec.indexOf('<tbody>'), sec.indexOf('</tbody>'))
    const outside = sec.replace(/<table[\s\S]*?<\/table>/g, '').replace(/<header[\s\S]*?<\/header>/, '')
    const tag = /<span class="tag varies"[^>]*title="([^"]*)"/.exec(sec)?.[1] ?? null
    return {
      heads: ths.filter((t) => t.includes('<span class="vy">')).map((t) => text(`<th ${t.slice(0, t.indexOf('</th>'))}`)),
      cells: (tbody.match(/<td class="[^"]*\bvy\b/g) ?? []).length,
      facts: (outside.match(/<span class="vy" title=/g) ?? []).length,
      tag,
      titles: [...ths.filter((t) => t.includes('<span class="vy">')).map((t) => /title="([^"]*)"/.exec(t)?.[1] ?? '')],
    }
  }

  it('rendered from the record keys alone: the named column heads and the facts outside the tables carry the mark with "may change", no value cell does', async () => {
    const render = await renderer()
    // The engine judged these records only as wholes on the e2e unknown-time chart until it listed their items (the W14
    // request of ENGINE, now answered: below, the chart's own list marks no head). The record-only state is the engine's
    // own list without the item keys, so the whole-record path stays held to its words.
    const engine = at(12, false)
    const own = engine.indeterminate ?? []
    expect(['karakas.AK', 'karakas.karakamsha', 'arudhas.D1.A1', 'argala.1'].every((k) => own.includes(k))).toBe(true)
    const listed = render(engine)
    for (const cls of ['jm-k', 'jm-a', 'jm-ag']) expect(marks(listed, cls).heads, cls).toEqual([])
    const unk = render({ ...engine, indeterminate: own.filter((k) => !/^(karakas|arudhas|argala)\./.test(k)) })
    expect(['karakas', 'arudhas', 'argala'].every((k) => own.includes(k))).toBe(true)
    const k = marks(unk, 'jm-k')
    expect(k.heads).toEqual(['Graha', 'Advanced'])
    expect([k.cells, k.facts]).toEqual([0, 0])
    expect(k.titles[0]).toBe('The graha holding each role may change within the birth day: the engine judges the cara kārakas for the day as a whole, not role by role.')
    expect(k.tag).toMatch(/the engine judges the cara kārakas for the day as a whole, so any of these values may change\.$/)
    // no value is marked, so the tag says nothing of marked values (the shared clause, jaiminiView `VARIES_MARKED_VALUES`)
    expect(k.tag).not.toMatch(/Values with a dotted underline|Values in grey/)
    const kk = marks(unk, 'jm-kk')
    expect([kk.heads, kk.cells, kk.facts]).toEqual([[], 0, 2])
    const a = marks(unk, 'jm-a')
    expect(a.heads).toEqual(['Rāśi', 'Lord used'])
    // the AL and the UL, and the Scorpio and Aquarius co-lord decisions
    expect([a.cells, a.facts]).toEqual([0, 4])
    const ag = marks(unk, 'jm-ag')
    expect(ag.heads).toEqual(['Argalā', 'Virodhārgalā', 'Outcome'])
    expect([ag.cells, ag.facts]).toEqual([0, 1])
    // W18: the Upagraha's two tables are one line group (base.css `.vy-line`): a Sun-based row's figure and the by-time
    // row's sign beside it draw their rules at one depth (QA: Dh 2 px above Gk in Devanagari); e2e jaimini.mjs `bandRules`
    expect(section(unk, 'jm-u')).toContain('<div class="jm-body jm-ucols vy-line">')
    // a known birth time: no mark, no tag
    const known = render(at(12, true))
    for (const cls of ['jm-k', 'jm-kk', 'jm-a', 'jm-ag']) expect(marks(known, cls), cls).toEqual({ heads: [], cells: 0, facts: 0, tag: null, titles: [] })
  })

  it('per-item keys (the W14 request of ENGINE): each fact by its own key, no column head marked, the tag over marked values only', async () => {
    const render = await renderer()
    const base = at(12, false)
    // At 12:00 IST the e2e chart's Ātmakāraka is Saturn and its Putrakāraka Jupiter (Saturn enters Leo at 05:07:40 IST).
    expect([base.karakas.byPlanet.Sa, base.karakas.byPlanet.Ju]).toEqual(['AK', 'PK'])
    const others = (base.indeterminate ?? []).filter((k) => !/^(karakas|arudhas|argala)(\.|$)/.test(k))
    const items = ['karakas', 'karakas.AK', 'karakas.Ju.advancement', 'karakas.karakamsha', 'arudhas', 'arudhas.D1.A1', 'arudhas.D1.A5.lord', 'arudhas.D1.colord.scorpio', 'argala', 'argala.1', 'argala.1.4/10']
    const h = render({ ...base, indeterminate: [...others, ...items] })
    // Kārakas (changed, Port-C, IN-karaka §7 and §12, R-U): the table shows no working-chart value under the unknown
    // time: the AK row's holder (its role's key) and every advancement read `undetermined` in the shared Varies mark
    // (W16), so no value cell carries the working-chart mark; each other row names its holder
    const k = marks(h, 'jm-k')
    expect([k.heads, k.cells, k.facts]).toEqual([[], 0, 0])
    expect(k.tag).toBe(UNDETERMINED_MARKED)
    const und = new RegExp(`<span class="vy" title="${UNDETERMINED_TITLE}">undetermined</span>`, 'g')
    const kRows = section(h, 'jm-k').split('<tr').filter((r) => r.includes('<th scope="row"'))
    expect(kRows.map((r) => (r.match(und) ?? []).length)).toEqual([2, 1, 1, 1, 1, 1, 1, 1])
    expect(kRows.map((r) => /data-graha="([^"]+)"/.exec(r)?.[1] ?? null)).toEqual([null, ...karakaRows(base.karakas).slice(1).map((r) => r.planets.join(' ') || null)])
    expect(section(h, 'jm-k')).not.toContain(`title="${VARIES_TITLE}"`)
    expect(section(h, 'jm-k')).not.toContain(VARIES_SR)
    // Kārakāṃśa: both facts `undetermined` by their keys, with the unknown-time title, never the "may change" words
    const kk = marks(h, 'jm-kk')
    expect([kk.heads, kk.cells, kk.facts]).toEqual([[], 0, 2])
    // the tag scoped to the two kāraka lines, then what the card's D9 chart's dots mean (IN-karaka §13.6)
    expect(kk.tag).toBe(karakamshaTag(KARAKAMSHA_UNDETERMINED_MARKED, true))
    expect((section(h, 'jm-kk').match(und) ?? []).length).toBe(2)
    expect(section(h, 'jm-kk')).not.toContain('may change')
    // Ārūḍhas: A1's sign (its cell and the AL fact), A5's lord, the Scorpio co-lord decision; A12 (UL) stays plain
    const a = marks(h, 'jm-a')
    expect([a.heads, a.cells, a.facts]).toEqual([[], 2, 2])
    expect(section(h, 'jm-a')).not.toContain('may change')
    // Argalā from bhāva 1: the reference's sign, and the 4/10 pair's four cells and its outcome
    const ag = marks(h, 'jm-ag')
    expect([ag.heads, ag.cells, ag.facts]).toEqual([[], 5, 1])
    expect(section(h, 'jm-ag')).not.toContain('may change')
  })

  it('the Upagraha card: a Sun-based row’s figure by `upagrahas.<name>`, its sign by `upagrahas.<name>.sign`, the tag over the marks (W14)', async () => {
    const render = await renderer()
    const day = (d: number, timeKnown = false): ChartResult => computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: d, hour: 12, minute: 0, second: 0 }, timeKnown, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
    /** Per Sun-based row: its code, then whether its sign cell and its figure cell carry the shared varies mark. */
    const sunRows = (h: string): [string, boolean, boolean][] => {
      const sec = section(h, 'jm-u')
      const at = sec.indexOf('<table class="ptable jm-ut jm-lt sun">')
      const tbody = sec.slice(sec.indexOf('<tbody>', at), sec.indexOf('</tbody>', at))
      return tbody
        .split('<tr')
        .slice(1)
        .map((tr) => {
          const tds = tr.split(/<td[\s>]/).slice(1)
          const vy = (td: string | undefined): boolean => /^class="[^"]*\bvy\b/.test(td ?? '')
          return [/<span class="kc">(.*?)<\/span>/.exec(tr)?.[1] ?? '?', vy(tds[0]), vy(tds[1])]
        })
    }
    const tag = (h: string): string | null => /<span class="tag varies"[^>]*title="([^"]*)"/.exec(section(h, 'jm-u'))?.[1] ?? null
    // The vectors of unknown-time UT-7.2 (`upagrahas.<name>.sign`; pyswisseph, Lahiri, worked by hand, Chennai with an
    // unknown time). The Sun never stands still, so every figure is marked; a sign only on a day its point crosses one.
    // 1980-03-16: the Sun Pi 1.75° → 2.75°, Dhūma Cn 15.08° → 16.08°: no sign moves.
    expect(sunRows(render(day(16)))).toEqual([
      ['Dh', false, true],
      ['Vy', false, true],
      ['Pv', false, true],
      ['IC', false, true],
      ['UK', false, true],
    ])
    // 1980-03-31: the Sun Pi 16.63° → 17.61° passes 16°40′: Dhūma Cn → Le, Vyatīpāta Sg → Sc, Pariveṣa Ge → Ta,
    // Indracāpa Cp → Aq; Upaketu (Aq 16.63° → 17.61°) keeps its sign.
    const d31 = render(day(31))
    expect(sunRows(d31)).toEqual([
      ['Dh', true, true],
      ['Vy', true, true],
      ['Pv', true, true],
      ['IC', true, true],
      ['UK', false, true],
    ])
    // 1980-03-14, the Mīna saṃkrānti (the Sun Aq 29.76° → Pi 0.76°): Upaketu Cp 29.76° → Aq 0.76° alone.
    expect(sunRows(render(day(14)))).toEqual([
      ['Dh', false, true],
      ['Vy', false, true],
      ['Pv', false, true],
      ['IC', false, true],
      ['UK', true, true],
    ])
    // the head's tag summarises marked values only, and says so
    expect(tag(d31)).toBe('The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.')
    // a marked cell carries the unknown-time title; a screen reader hears the varies words once, after the longitude's
    // figure (the sign and the figure are read as one longitude, and the figure is marked whenever its sign is)
    const dh = section(d31, 'jm-u').split('<tr').find((tr) => tr.includes('<span class="kc">Dh</span>')) ?? ''
    expect((dh.match(new RegExp(`title="[^"]*${VARIES_TITLE}"`, 'g')) ?? []).length).toBe(2)
    expect((dh.match(new RegExp(VARIES_SR, 'g')) ?? []).length).toBe(1)
    // a known birth time: nothing marked, no tag
    const known = render(day(31, true))
    expect(sunRows(known).flatMap(([, s, f]) => [s, f]).some(Boolean)).toBe(false)
    expect(tag(known)).toBeNull()
  })

  it('the e2e unknown-time chart: the three records vary on this day, and each is judged whole exactly when the engine lists none of its items', () => {
    // Changed (Wave 2A residue, W14): the check was "records only, so whole", the engine's interim state; the per-item
    // keys requested of ENGINE (`karakas.<role>`, `arudhas.<K>.A<n>`, `argala.<R>.<a>/<b>` …) make the same chart per
    // item, which the test above renders. The requirement either way: the record key stays listed (the Inspector and the
    // Library read it), and the view judges the record whole only without item keys.
    const unk = at(12, false)
    for (const r of ['karakas', 'arudhas', 'argala'] as const) {
      expect(unk.indeterminate, r).toContain(r)
      const items = (unk.indeterminate ?? []).filter((k) => k.startsWith(`${r}.`))
      expect(recordMarks(unk, r).whole, r).toBe(items.length === 0)
    }
  })
})
