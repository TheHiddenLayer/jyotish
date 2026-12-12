// The Vaśya-halves record (docs/spec/compatibility.md §10 item 4; E11 fix round 5). PF E11 item 2 asks for a setting
// for "Vashya splits for the Sagittarius and Capricorn halves"; the spec records, with the sources, why none is offered:
// every source that splits these signs splits them at 15°, and the one differing reading (MC 6.23's commentaries) classes
// the signs whole inside MC's relational scheme. The source sentences below were transcribed from the sources themselves
// (BPHS, Sharma tr.; MC-KDJ and MC-MAH djvu text, Devanagari as read given beside each transliteration; TIWARI; the
// PyJHora docstring), not from the spec, and the class lists are TIWARI p. 148's, not the engine's table.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { schemaLeafPaths } from '@shared/settings'
import { DEFAULTS, SCHEMA } from '@shared/settings/matching'
import { vashyaClass } from '@engine/matching'

const SPEC = readFileSync(resolve('docs/spec/compatibility.md'), 'utf8')
const flat = (s: string): string => s.replace(/\s+/g, ' ')

/** §10 item 4, from its number to item 5, whitespace collapsed (the spec wraps at 120 columns). */
function item4(): string {
  const start = SPEC.indexOf('\n4. **Vashya halves.**')
  const end = SPEC.indexOf('\n5. ', start)
  expect(start, '§10 item 4 heading').toBeGreaterThan(0)
  expect(end, '§10 item 5 heading').toBeGreaterThan(start)
  return flat(SPEC.slice(start, end))
}

/** BPHS 4.17–18½ (Sharma tr.), Dhanu. */
const BPHS_DHANU = 'is biped in first half. Its second half is quadruped'
/** BPHS 4.19–20 (Sharma tr.), Makar. */
const BPHS_MAKAR = 'Its first half is quadruped and its second half footless, moving in water'
/** PyJHora compatibility.py, vasiya_porutham docstring. */
const PYJHORA = 'check if less than 15 or greater than 15'
/** TIWARI p. 149, reporting Muhurta Chintamani. */
const TIWARI_149 = 'Gemini, Virgo, Libra and Ist half of Sagittarius are human'
/** MC-KDJ p. 331, Piyūṣadhārā on MC 6.23: "नरराशयो मिथुनकन्यातुला". */
const PIYUSHA_HUMAN = 'mithuna-kanyā-tulāḥ'
/** MC-KDJ p. 331, Piyūṣadhārā on MC 6.23: "जलजाः क[र्]कमकरकुम्भमीनास्तु". */
const PIYUSHA_WATER = 'karka-makara-kumbha-mīnāḥ'
/** MC-MAH p. 101 (printed header १०१), Mahīdhara on MC 6.23: "मनुष्यराशियां ( ३।६।७ )". */
const MAHIDHARA_HUMAN = '3, 6, 7'
/** MC 6.23d (MC-KDJ p. 331): "ज्ञेयं नराणां व्यवहारतोऽन्यत्". */
const MC_623D = "jñeyaṃ narāṇāṃ vyavahārato 'nyat"

describe('Vaśya halves: no setting, with the sources (compatibility §10 item 4)', () => {
  it('records that no setting is offered and that the 15° split stays', () => {
    const t = item4()
    expect(t).toContain('PF E11 item 2')
    expect(t).toContain('**No setting is offered.**')
    expect(t).toContain('The engine keeps the single 15° split.')
    expect(t).toContain('This remains a deviation from PF E11 item 2')
  })

  it('cites the orchestrator’s ruling, and SCOPE.md holds that ruling (no Vaśya-split setting)', () => {
    const t = item4()
    const heading = 'Orchestrator rulings after the Wave 1 engine integration'
    expect(t).toContain(`docs/plan/SCOPE.md, "${heading}" (2026-12-08), ruling 2 ("Vaśya split (PF E11 item 2): not added")`)
    expect(t).not.toContain('SCOPE.md does not list it')
    // the pointer's target: ruling 2 under that heading in SCOPE.md, giving the same decision and the 15° sources
    const scope = readFileSync(resolve('docs/plan/SCOPE.md'), 'utf8')
    const start = scope.indexOf(`### ${heading} (2026-12-08`)
    expect(start, 'SCOPE.md rulings heading').toBeGreaterThan(0)
    const end = scope.indexOf('\n## ', start)
    const rulings = flat(scope.slice(start, end < 0 ? undefined : end))
    const r2 = /(?:^| )2\. \*\*Vaśya split \(PF E11 item 2\): not added\.\*\*(.*?)(?= 3\. \*\*)/.exec(rulings)?.[1]
    expect(r2, 'SCOPE.md ruling 2').toBeDefined()
    expect(r2).toContain('divides them at 15°')
    expect(r2).toContain('BPHS 4.17–20')
    expect(r2).toContain('compatibility §10 item 4')
  })

  it('every source that splits Sagittarius and Capricorn splits them at the half, in the sources’ own words', () => {
    const t = item4()
    expect(t).toContain(`BPHS 4.17–18½ (Sharma: Dhanu "${BPHS_DHANU}")`)
    expect(t).toContain(`4.19–20 (Makar: "${BPHS_MAKAR}")`)
    expect(t).toContain('TIWARI p. 148')
    expect(t).toContain(`"${PYJHORA}"`)
  })

  it('the differing reading is whole-sign class lists in MC 6.23’s commentaries, with their pages', () => {
    const t = item4()
    expect(t).toContain(`Piyūṣadhārā (MC-KDJ p. 331) names the human signs "${PIYUSHA_HUMAN}"`)
    expect(t).toContain(`water signs "${PIYUSHA_WATER}"`)
    expect(t).toContain('the Pītāmbarā (p. 332)')
    expect(t).toContain(`Mahīdhara (MC-MAH p. 101) gives the human signs as "${MAHIDHARA_HUMAN}"`)
    expect(t).toContain('Śukla')
    expect(t).toContain(`TIWARI p. 149 reads MC otherwise ("${TIWARI_149}")`)
    expect(t).toContain(`MC 6.23d "${MC_623D}"`)
    // Mahīdhara's numbers count from Aries = 1: they name the Piyūṣadhārā's Gemini, Virgo and Libra.
    const signs = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    expect(MAHIDHARA_HUMAN.split(', ').map((n) => signs[Number(n) - 1])).toEqual(['Ge', 'Vi', 'Li'])
  })

  it('§2.2 points to the record and cites the vaśya division on MC-KDJ p. 331', () => {
    const start = SPEC.indexOf('### 2.2 Vashya')
    const end = SPEC.indexOf('### 2.3', start)
    const s22 = flat(SPEC.slice(start, end))
    expect(s22).toContain('(DM, MC-KDJ p. 331: mutual sakhya 2;')
    expect(s22).toContain('(human: Ge, Vi, Li; water: Cn, Cp, Aq, Pi)')
    expect(s22).toContain('(§10 item 4)')
    expect(s22).not.toContain('p. 321')
  })

  it('the matching settings have no Vaśya-split key, and the default has none either', () => {
    // Keys only: the Bhakoot exception value 'rashiVashya' (§3.2) is an exception rule, not a class split.
    const splitKey = /vash|vasy|split|half/i
    const leaves = schemaLeafPaths(SCHEMA)
    expect(leaves).toContain('matching.ashtakoota.ganaTable')
    expect(leaves.filter((p) => splitKey.test(p))).toEqual([])
    const keyPaths = (o: unknown, at: string): string[] =>
      o !== null && typeof o === 'object' && !Array.isArray(o)
        ? Object.entries(o).flatMap(([k, v]) => [`${at}${k}`, ...keyPaths(v, `${at}${k}.`)])
        : []
    const defaultKeys = keyPaths(DEFAULTS, '')
    expect(defaultKeys).toContain('matching.ashtakoota.ganaTable')
    expect(defaultKeys.filter((p) => splitKey.test(p))).toEqual([])
  })

  it('the engine’s classes are TIWARI p. 148’s five lists, Sagittarius and Capricorn halved at 15°', () => {
    // TIWARI p. 148: quadruped "Aries, Taurus, 2nd half of Sagittarius and first half of Capricorn"; human "Gemini,
    // Virgo, Libra, first half of Sagittarius and Aquarius"; water "Cancer, 2nd half of Capricorn and Pisces"; forest
    // "Leo"; keeta "Scorpio". Signs numbered from Aries = 0; [first half, second half].
    const tiwari: readonly (readonly [string, string])[] = [
      ['Chatushpada', 'Chatushpada'], // Ar
      ['Chatushpada', 'Chatushpada'], // Ta
      ['Manava', 'Manava'], // Ge
      ['Jalachara', 'Jalachara'], // Cn
      ['Vanachara', 'Vanachara'], // Le
      ['Manava', 'Manava'], // Vi
      ['Manava', 'Manava'], // Li
      ['Keeta', 'Keeta'], // Sc
      ['Manava', 'Chatushpada'], // Sg
      ['Chatushpada', 'Jalachara'], // Cp
      ['Manava', 'Manava'], // Aq
      ['Jalachara', 'Jalachara'], // Pi
    ]
    expect(tiwari).toHaveLength(12)
    tiwari.forEach(([first, second], sign) => {
      expect([vashyaClass(sign, 0), vashyaClass(sign, 14.5), vashyaClass(sign, 15.5), vashyaClass(sign, 29.5)], `sign ${sign}`).toEqual([
        first,
        first,
        second,
        second,
      ])
    })
  })
})

describe('MC-KDJ pages of MC 6.21–6.23 (printed headers; compatibility §13, E11 fix round 5)', () => {
  type Vec = { id: string; locator?: string }
  const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E11.json'), 'utf8')) as { vectors: Vec[] }
  const loc = (id: string): string => {
    const v = FIX.vectors.find((x) => x.id === id)
    if (v === undefined) throw new Error(`no vector ${id}`)
    return v.locator ?? ''
  }

  it('MC 6.21 and DM’s guṇa list on p. 329, MC 6.22 and DM’s varṇa division on p. 330', () => {
    expect(loc('E11-TOTAL-03')).toMatch(/^MC 6\.21 and DM, p\. 329: /)
    expect(loc('E11-VARNA-01')).toBe('MC 6.22 and Piyushadhara, p. 330; TIWARI p. 147')
    expect(loc('E11-VARNA-02')).toMatch(/; MC-KDJ p\. 330 \(DM\)$/)
    expect(loc('E11-VARNA-03')).toMatch(/^DM quoted under MC 6\.22, p\. 330: /)
    const spec = flat(SPEC)
    expect(spec).toContain('"sapta sad-rāśikūṭake", p. 329')
    expect(spec).not.toMatch(/MC-KDJ p\. 32[01]\b/)
  })
})
