/**
 * The Yogas view's words (docs/spec/redesign/S2.md §11.2; owner S2): `model/yogas.ts` against the spec's own tables
 * (S2 §6.2, §6.4, §6.5, §6.8; functional §1.5, §2.9, read from the spec files so a copy edit there fails here) and
 * against the engine (every item, condition, cancellation and trace line of the charts below resolves to words, and no
 * produced string carries an engine id).
 *
 * Charts: E2E Chennai 1980-03-15 06:45 (the e2e chart), Chennai 2000-08-09 16:00 (the Gajakesarī fixture), Chennai
 * 1991-10-25 10:30 (Jupiter with Venus, the Sun's nīcabhaṅga, a Sun–Venus parivartana), and Ananya 1987-08-23 with the
 * birth time unknown; each under both values of `yogas.gajakesari`, `yogas.kemadruma` and `yogas.functional.basis`.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, DisplaySettings, FunctionalPlanet, PlanetId, YogaCondition, YogaResultItem } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { functionalFor } from '@engine/functional'
import { curly } from '../../src/renderer/src/shell/defaultsText'
import { flagYogas, FUNCTIONAL_FLAGS, roleWord, VARIES_SR, VARIES_TITLE, yogaCounted } from '../../src/renderer/src/components/planetFacts'
import { referenceName } from '../../src/renderer/src/model/compare'
import { dignityLabel, labelModeOf, type LabelMode } from '../../src/renderer/src/model/names'
import { grahaName } from '../../src/renderer/src/model/nameForms'
import { ordinal } from '../../src/renderer/src/model/saturnCycle'
import * as Y from '../../src/renderer/src/model/yogas'
import { CALC_SETTING_CATALOGUE } from '../../src/renderer/src/model/settingsMeta'
import { digitKeys, presentSections, SECTION_DEFS, sectionByDigit, sectionDef } from '../../src/renderer/src/shell/viewRegistry'
import { findDuplicates, KEYMAP, resolveKey } from '../../src/renderer/src/shell/keymap'

initEphemeris(resolve('resources/ephe'))

const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
const input = (name: string, year: number, month: number, day: number, hour: number, minute: number, timeKnown = true): ChartInput => ({
  name,
  dateTime: { year, month, day, hour, minute, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  ...(timeKnown ? {} : { timeKnown: false }),
})
const INPUTS = {
  e2e1980: input('E2E Chennai 1980', 1980, 3, 15, 6, 45),
  gaja2000: input('E2E Gajakesarī, Chennai 2000', 2000, 8, 9, 16, 0),
  c1991: input('Chennai 1991', 1991, 10, 25, 10, 30),
  ananyaUnknown: input('E2E Ananya, time unknown', 1987, 8, 23, 12, 0, false),
}
const DEFAULTS = mergeCalcSettings({})
const VARIANTS = mergeCalcSettings({ yogas: { gajakesari: 'moon-kendra', kemadruma: 'bj-13.3', functional: { basis: 'derived' } } })
const charts: { name: string; variant: boolean; chart: ChartResult }[] = []
for (const [name, inp] of Object.entries(INPUTS)) {
  charts.push({ name, variant: false, chart: computeChart(inp, DEFAULTS) })
  charts.push({ name, variant: true, chart: computeChart(inp, VARIANTS) })
}
const chartOf = (name: keyof typeof INPUTS, variant = false): ChartResult => charts.find((c) => c.name === name && c.variant === variant)!.chart
const itemOf = (c: ChartResult, key: string): YogaResultItem => {
  const it = c.yogas!.yogas.find((y) => y.key === key)
  if (!it) throw new Error(`no ${key}`)
  return it
}
const allItems = (): { chart: ChartResult; item: YogaResultItem }[] => charts.flatMap(({ chart }) => chart.yogas!.yogas.map((item) => ({ chart, item })))

// ---------------------------------------------------------------------------------------------------
// The spec's own tables
// ---------------------------------------------------------------------------------------------------

const S2 = readFileSync(resolve('docs/spec/redesign/S2.md'), 'utf8')
const FUNCTIONAL = readFileSync(resolve('docs/spec/functional.md'), 'utf8')

/** The body rows of the first table under the heading that starts with `heading`, split into trimmed cells. */
function specTable(doc: string, heading: string): string[][] {
  const at = doc.indexOf(`\n${heading}`)
  if (at < 0) throw new Error(`no ${heading}`)
  const lines = doc.slice(at + 1).split('\n')
  const start = lines.findIndex((l) => l.startsWith('|'))
  const rows: string[][] = []
  for (const l of lines.slice(start + 2)) {
    if (!l.startsWith('|')) break
    rows.push(l.slice(1, -1).split(' | ').map((c) => c.trim()))
  }
  return rows
}

/**
 * Parts in the spec tables' form: a graha as `` `{Ju}` `` (or the table's placeholder for it, `map`), an ordinal as
 * typed ("6th"), "tārāgraha" as the word.
 */
function specForm(parts: readonly Y.Part[], map: Partial<Record<string, string>> = {}): string {
  return parts
    .map((x) => {
      if (typeof x === 'string') return x
      if ('g' in x) return `\`{${map[x.g] ?? x.g}}\``
      // the Lagna run: the spec's tables write its English text ("the Lagna"), which the Latin label modes show
      if ('la' in x) return x.la
      if ('o' in x) return ordinal(x.o)
      if ('tara' in x) return x.tara
      // the sign and flag runs of functional §2.9's notes, which these tables do not hold: their plain words
      if ('s' in x || 'f' in x) return Y.partPlain(x, 'latin')
      return x.num
    })
    .join('')
}

/** A synthetic item: conditions with the factKeys of the catalogue (engine `yogas/catalog.ts`), values as given. */
function item(id: string, key: string, ruleVariant: string, conds: readonly (readonly [string, string, YogaCondition['value']?])[]): YogaResultItem {
  return {
    key,
    id,
    catalog: 'core@1',
    ruleVariant,
    present: false,
    applicable: true,
    minor: false,
    participants: [],
    conditions: conds.map(([cid, factKey, value]) => ({ id: cid, group: cid, factKey, value: value ?? null, pass: false })),
    cancellations: [],
    modifiers: [],
    source: { text: 'BPHS', ref: '1' },
    flags: [],
  }
}

/** Every (family, condition id) of yogas §3.3–3.16 with its catalogue factKey, as synthetic items. */
const NB_SU = item('neechabhanga', 'neechabhanga:Su', 'nb.a-f', [
  ['debilitated', 'dignity(Su)'],
  ['a.lagna', 'houseFrom(Ve,La)'],
  ['a.moon', 'houseFrom(Ve,Mo)'],
  ['b.lagna', 'houseFrom(Ma,La)'],
  ['b.moon', 'houseFrom(Ma,Mo)'],
  ['c.lagna', 'houseFrom(Sa,La)'],
  ['c.moon', 'houseFrom(Sa,Mo)'],
  ['d', 'fullAspect(Ve,Su)'],
  ['e', 'd9Sign(Su)'],
  ['f', 'exchange(Su,Ve)'],
])
const NB_MO = item('neechabhanga', 'neechabhanga:Mo', 'nb.a-f', [
  ['debilitated', 'dignity(Mo)'],
  ['c.lagna', 'houseFrom(none,La)'],
  ['c.moon', 'houseFrom(none,Mo)'],
])
const flank = (id: string, r: 'Mo' | 'Su', conds: readonly string[]): YogaResultItem =>
  item(id, id, r === 'Mo' ? 'bphs-37.7' : 'bphs-38.1', conds.map((c) => [c, `grahasIn(${c.startsWith('second') ? 2 : 12},${r},TARA)`] as const))
const SYNTHETIC: readonly YogaResultItem[] = [
  ...['ruchaka', 'bhadra', 'hamsa', 'malavya', 'sasa'].map((n, i) => {
    const x = (['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const)[i]!
    return item(`mahapurusha.${n}`, `mahapurusha.${n}`, 'bphs-75.1', [
      ['dignity', `dignity(${x})`],
      ['kendraFromLagna', `houseFrom(${x},La)`],
    ])
  }),
  item('gajakesari', 'gajakesari', 'bphs-36.3', [
    ['kendraFromLagna', 'houseFrom(Ju,La)'],
    ['kendraFromMoon', 'houseFrom(Ju,Mo)'],
    ['beneficConjunct', 'beneficsConjunct(Ju)'],
    ['beneficAspect', 'beneficsFullAspect(Ju)'],
    ['notDebilitated', 'dignity(Ju)'],
    ['notCombust', 'combust(Ju)'],
    ['notEnemySign', 'dignity(Ju)'],
  ]),
  item('gajakesari', 'gajakesari', 'moon-kendra', [['kendraFromMoon', 'houseFrom(Ju,Mo)']]),
  flank('sunapha', 'Mo', ['second', 'twelfthEmpty']),
  flank('anapha', 'Mo', ['twelfth', 'secondEmpty']),
  flank('durudhara', 'Mo', ['second', 'twelfth']),
  flank('vesi', 'Su', ['second', 'twelfthEmpty']),
  flank('vasi', 'Su', ['twelfth', 'secondEmpty']),
  flank('ubhayachari', 'Su', ['second', 'twelfth']),
  item('kemadruma', 'kemadruma', 'bphs-37.11', [
    ['moonSignEmpty', 'grahasIn(1,Mo,TARA)'],
    ['secondEmpty', 'grahasIn(2,Mo,TARA)'],
    ['twelfthEmpty', 'grahasIn(12,Mo,TARA)'],
    ['kendraFromLagnaEmpty', 'grahasInKendra(La,SEVEN_NOT_MO)'],
  ]),
  item('kemadruma', 'kemadruma', 'bj-13.3', [
    ['secondEmpty', 'grahasIn(2,Mo,TARA)'],
    ['twelfthEmpty', 'grahasIn(12,Mo,TARA)'],
  ]),
  item('adhi', 'adhi', 'adhi.all-benefics-in-6-7-8', [
    ['jupiter', 'houseFrom(Ju,Mo)'],
    ['venus', 'houseFrom(Ve,Mo)'],
    ['mercuryMalefic', 'nature(Me)'],
    ['mercury', 'houseFrom(Me,Mo)'],
  ]),
  item('amala', 'amala', 'bphs-36.5', [
    ['tenthFromLagna', 'grahasIn(10,La,ALL)'],
    ['tenthFromMoon', 'grahasIn(10,Mo,ALL)'],
  ]),
  item('sakata', 'sakata', 'pd-6.14', [['moonFromJupiter', 'houseFrom(Mo,Ju)']]),
  item('chandraMangala', 'chandraMangala', 'raman-6', [['conjunct', 'sameSign(Mo,Ma)']]),
  item('budhaditya', 'budhaditya', 'raman-24', [['conjunct', 'sameSign(Su,Me)']]),
  ...(['raja', 'dhana'] as const).map((id) =>
    item(id, `${id}:Ma-Ve`, id === 'raja' ? 'kt-association' : 'dhana.2-11x1-5-9', [
      ['lordshipA', 'housesRuled(Ma)'],
      ['lordshipB', 'housesRuled(Ve)'],
      ['conjunct', 'sameSign(Ma,Ve)'],
      ['mutualAspect', 'mutualFullAspect(Ma,Ve)'],
      ['exchange', 'exchange(Ma,Ve)'],
    ]),
  ),
  ...([
    [6, 'harsha'],
    [8, 'sarala'],
    [12, 'vimala'],
  ] as const).map(([h, n]) =>
    item(`viparita.${n}`, `viparita.${n}`, 'pd-6.57', [
      ['lord', `lordOf(${h})`, 'Ju'],
      ['lordInDusthana', 'houseFrom(Ju,La)', 6],
    ]),
  ),
  NB_SU,
  NB_MO,
  item('parivartana.maha', 'parivartana:Ma-Ve', 'pd-6.32', [
    ['exchange', 'exchange(Ma,Ve)'],
    ['mahaA', 'houseFrom(Ma,La)'],
    ['mahaB', 'houseFrom(Ve,La)'],
  ]),
  item('parivartana.khala', 'parivartana:Ma-Ve', 'pd-6.32', [
    ['exchange', 'exchange(Ma,Ve)'],
    ['noDusthanaA', 'houseFrom(Ma,La)'],
    ['noDusthanaB', 'houseFrom(Ve,La)'],
    ['thirdA', 'houseFrom(Ma,La)'],
    ['thirdB', 'houseFrom(Ve,La)'],
  ]),
  item('parivartana.dainya', 'parivartana:Ma-Ve', 'pd-6.32', [
    ['exchange', 'exchange(Ma,Ve)'],
    ['dusthanaA', 'houseFrom(Ma,La)'],
    ['dusthanaB', 'houseFrom(Ve,La)'],
  ]),
]
const synth = (id: string, variant?: string): YogaResultItem => SYNTHETIC.find((s) => s.id === id && (variant === undefined || s.ruleVariant === variant))!

const CANCEL_IDS = ['kemadruma.cancel.moonConjunct', 'kemadruma.cancel.kendraFromLagna', 'kemadruma.cancel.kendraFromMoon', 'sakata.cancel.moonKendraFromLagna']
const SOURCE_TEXTS = [
  { text: 'BPHS', ref: '36.3-4' },
  { text: 'Phaladeepika', ref: '7.26, 7.28-29' },
  { text: 'Brihat Jataka', ref: '13.3' },
  { text: 'Three Hundred Important Combinations', ref: 'yoga 1' },
  { text: 'core@1 pair table', ref: 'cf. BPHS 41.16' },
]

// ---------------------------------------------------------------------------------------------------
// 1. Completeness from the spec
// ---------------------------------------------------------------------------------------------------

describe('completeness from the spec (S2 §11.2 item 1)', () => {
  it('every (family, condition id) of yogas §3.3–3.16 has a label with every placeholder filled', () => {
    for (const s of SYNTHETIC) {
      for (const c of s.conditions) {
        const l = Y.conditionLabel(s, c)
        expect(l, `${s.key} ${c.id}`).not.toBeNull()
        const t = Y.plainText(l!.parts)
        expect(t, `${s.key} ${c.id}`).not.toMatch(/[{}]|undefined|null/)
      }
      expect(Y.rulePhrase(s), `${s.id} ${s.ruleVariant}`).not.toBeNull()
      expect(Y.yogaName(s.id).known, s.id).toBe(true)
    }
  })

  it('every cancellation ruleId and source text resolves; core@1 is never shown', () => {
    for (const r of CANCEL_IDS) expect(Y.CANCEL_LABELS[r], r).toBeDefined()
    for (const s of SOURCE_TEXTS) {
      const d = Y.sourceDisplay(s)
      expect(d.known, s.text).toBe(true)
      expect(`${d.short} ${d.full}`).not.toContain('core@1')
      expect(`${d.short} ${d.full}`).not.toMatch(/\d-\d/)
    }
    expect(Y.sourceDisplay({ text: 'BPHS', ref: '36.3-4' })).toEqual({ short: 'BPHS 36.3–4', full: 'Bṛhat Parāśara Horā Śāstra 36.3–4', known: true })
    expect(Y.sourceDisplay({ text: 'Three Hundred Important Combinations', ref: 'yoga 1' })).toEqual({
      short: 'Raman, yoga 1',
      full: 'B. V. Raman, Three Hundred Important Combinations, yoga 1',
      known: true,
    })
    expect(Y.sourceDisplay({ text: 'core@1 pair table', ref: 'cf. BPHS 41.16' })).toEqual({
      short: 'Catalogue pair table (cf. BPHS 41.16)',
      full: 'The catalogue’s own pair table, not a classical verse; compare Bṛhat Parāśara Horā Śāstra 41.16',
      known: true,
    })
    expect(Y.sourceDisplay({ text: 'Phaladeepika', ref: '7.26, 7.28-29' }).short).toBe('Phaladīpikā 7.26, 7.28–29')
    expect(Y.sourceDisplay({ text: 'Somewhere', ref: '1-2' })).toEqual({ short: 'Somewhere 1–2', full: 'Somewhere 1–2', known: false })
  })

  it('an unknown id, rule, condition, cancellation or fact reads as words, never as the id', () => {
    expect(Y.yogaName('nabhasa.rajju')).toMatchObject({ iast: 'Unnamed yoga', known: false })
    expect(Y.rulePhrase({ id: 'gajakesari', key: 'gajakesari', ruleVariant: 'other', conditions: [] })).toBeNull()
    const x = item('gajakesari', 'gajakesari', 'bphs-36.3', [['somethingNew', 'houseFrom(Ju,La)']])
    expect(Y.conditionLabel(x, x.conditions[0]!)).toBeNull()
    expect(Y.CANCEL_LABELS['kemadruma.cancel.other']).toBeUndefined()
    expect(Y.factValue({ factKey: 'newFact(Ju)', value: 3 })).toEqual({ k: 'unknown' })
    expect(Y.valueText({ k: 'unknown' })).toBe('—')
  })
})

describe('the spec tables, word for word', () => {
  it('§6.2 rule phrases', () => {
    const rows = specTable(S2, '### 6.2 Rule phrases')
    expect(rows.length).toBe(25)
    for (const [idCell, rule] of rows) {
      const m = /^`([^`]+)`(?: \(`([^`]+)`\))?$/.exec(idCell!)
      expect(m, idCell).not.toBeNull()
      const [, id, variant] = m!
      const expected = rule!.replace(/ \(`[XP]` = .*\)$/, '')
      const targets = id === 'mahapurusha.*' ? SYNTHETIC.filter((s) => s.id.startsWith('mahapurusha.')) : [synth(id!, variant)]
      for (const s of targets) {
        expect(s, idCell).toBeDefined()
        const p = instanceOf1(s)
        const map: Record<string, string> = s.id.startsWith('mahapurusha.') ? { [readX(s)]: 'X' } : s.id === 'neechabhanga' && p ? { [p]: 'P' } : {}
        expect(specForm(Y.rulePhrase(s)!, map), idCell).toBe(expected)
      }
    }
  })

  it('§6.4 condition labels and their titles', () => {
    const rows = specTable(S2, '### 6.4 Condition labels')
    let family = ''
    let checked = 0
    for (const [fam, idCell, labelCell] of rows) {
      if (fam) family = fam
      if (labelCell!.startsWith('as Sunaph')) continue
      const titleM = / \(title: "([^"]+)"\)$/.exec(labelCell!)
      const label = labelCell!.replace(/ \(title: "[^"]+"\)$/, '')
      const ids = idCell!.split(' / ').map((s) => s.replace(/`/g, ''))
      ids.forEach((cid, i) => {
        // `{A}` / `{B}` rows: one label per side.
        let expected = label.replace('`{A}` / `{B}`', i === 0 ? '`{A}`' : '`{B}`')
        const { s, map } = familyItem(family, cid)
        const c = s.conditions.find((k) => k.id === cid)
        expect(c, `${family} ${cid}`).toBeDefined()
        const l = Y.conditionLabel(s, c!)
        expect(l, `${family} ${cid}`).not.toBeNull()
        if (cid === 'lord') expected = expected.replace('`{h}`', '6th')
        if (cid.startsWith('c.')) {
          // c.*: the named form, then (argument `none`) the indefinite form.
          const [named, indefinite] = expected.split('; with `none`: ')
          expect(specForm(l!.parts, map), `${family} ${cid}`).toBe(named)
          const sMo = NB_MO
          const lMo = Y.conditionLabel(sMo, sMo.conditions.find((k) => k.id === cid)!)!
          expect(specForm(lMo.parts, { Mo: 'P' }), `${cid} none`).toBe(indefinite!.replace('`{Mo}`', '`{P}`'))
        } else {
          expect(specForm(l!.parts, map), `${family} ${cid}`).toBe(expected)
        }
        if (titleM) expect(l!.title, `${family} ${cid} title`).toBe(titleM[1])
        checked++
      })
    }
    expect(checked).toBeGreaterThanOrEqual(50)
  })

  it('§6.4 titles named in the prose: nīcabhaṅga sources, the inimical sign, the benefic', () => {
    const t = (s: YogaResultItem, id: string): string | undefined => Y.conditionLabel(s, s.conditions.find((c) => c.id === id)!)!.title
    expect(t(NB_SU, 'a.lagna')).toBe('Phaladīpikā 7.26; Jātaka Pārijāta 7.13')
    expect(t(NB_SU, 'b.moon')).toBe('Phaladīpikā 7.26; Jātaka Pārijāta 7.13')
    expect(t(NB_SU, 'c.lagna')).toBe('Phaladīpikā 7.26, note; Raman, yoga 250')
    expect(t(NB_SU, 'd')).toBe('Phaladīpikā 7.28')
    expect(t(NB_SU, 'e')).toBe('Jātaka Pārijāta 6.35; Raman, yoga 252')
    expect(t(NB_SU, 'f')).toBe('A modern list; no classical source located')
    expect(Y.conditionLabel(NB_SU, NB_SU.conditions.find((c) => c.id === 'f')!)!.unverified).toBe(true)
    const gk = synth('gajakesari', 'bphs-36.3')
    expect(t(gk, 'notEnemySign')).toBe('Inimical: an Enemy or Great enemy sign under the relationship in force. Settings › Dignity, aspects, Jaimini › Relationship.')
    expect(t(gk, 'beneficConjunct')).toBe('Benefic by natural nature: the Moon only when waxing, Mercury by its rule (the Natural column of Functional natures).')
    expect(t(gk, 'beneficAspect')).toBe(t(gk, 'beneficConjunct'))
  })

  it('§6.5 cancellation labels and sources', () => {
    const rows = specTable(S2, '### 6.5 Cancellation labels')
    expect(rows.map((r) => r[0]!.replace(/`/g, ''))).toEqual(CANCEL_IDS)
    for (const [idCell, label, sources] of rows) {
      const c = Y.CANCEL_LABELS[idCell!.replace(/`/g, '')]!
      expect(specForm(c.parts)).toBe(label)
      expect(c.sources.join('; ')).toBe(sources)
    }
    expect(Y.cancelSources([{ ruleId: CANCEL_IDS[0]! }, { ruleId: CANCEL_IDS[1]! }, { ruleId: CANCEL_IDS[2]! }])).toEqual(['Bṛhat Jātaka 13.3', 'Phaladīpikā 6.5', 'Raman, yoga 5'])
  })

  it('§6.8 disputed readings, by id and rule variant, in the table’s order', () => {
    const rows = specTable(S2, '### 6.8 Disputed readings')
    const expectedFor = (s: YogaResultItem): { text: string; both: boolean; setting?: string }[] =>
      rows
        .filter(([idCell]) => {
          const m = /^`([^`]+)`(?: \(`([^`]+)`(?: only)?\))?$/.exec(idCell!)!
          const idOk = m[1] === s.id || (m[1]!.endsWith('.*') && s.id.startsWith(m[1]!.slice(0, -1)))
          return idOk && (m[2] === undefined || m[2] === s.ruleVariant)
        })
        .map(([, q, text]) => {
          // The marker names the pointer function and, after a colon, the sentence it gives (S2 §6: "Settings › … ›
          // …."), which must be the model's own: the spec's copy of a pointer cannot drift from the shown one.
          const set = /\(\+ `settingsSentence\('([^']+)'\)`(?:: "([^"]+)")?\)$/.exec(text!)
          if (set?.[2] !== undefined) expect(Y.settingsSentence(set[1]!), set[1]).toBe(set[2])
          return { text: text!.replace(/ \(\+ `settingsSentence\('[^']+'\)`(?:: "[^"]+")?\)$/, ''), both: q!.includes('*both*'), setting: set?.[1] }
        })
    for (const s of SYNTHETIC) {
      const got = Y.ruleDisputes(s)
      const exp = expectedFor(s)
      expect(got.length, `${s.id} ${s.ruleVariant}`).toBe(exp.length)
      got.forEach((r, i) => {
        expect(specForm(r.parts), `${s.id} ${i}`).toBe(exp[i]!.text)
        expect(!!r.both).toBe(exp[i]!.both)
        // A setting named in the table is offered; Q20 and Q21 offer their own ("the other value of this setting").
        if (exp[i]!.setting) expect(r.setting).toBe(exp[i]!.setting)
        else if (/the other value of this setting/.test(exp[i]!.text)) expect(r.setting).toBe(s.id === 'gajakesari' ? 'yogas.gajakesari' : 'yogas.kemadruma')
        else expect(r.setting).toBeUndefined()
      })
    }
    expect(Y.ruleDisputes(synth('gajakesari', 'bphs-36.3'))).toHaveLength(2)
    expect(Y.ruleDisputes(synth('gajakesari', 'moon-kendra'))).toHaveLength(1)
    const q11 = Y.readingParts(Y.ruleDisputes(synth('neechabhanga'))[0]!)
    expect(q11.lead).toBe('')
    const q20 = Y.readingParts(Y.ruleDisputes(synth('gajakesari', 'bphs-36.3'))[0]!)
    expect(q20.lead).toBe('Other reading, not applied: ')
    expect(q20.tail).toBe(' Settings › Yogas and functional natures › Gajakesarī rule.')
  })

  it('§6.1 names and §6.7 sentences', () => {
    const rows = specTable(S2, '### 6.1 Yoga names')
    expect(rows.length).toBe(Object.keys(Y.YOGA_NAMES).length)
    for (const [idCell, iast, deva, family] of rows) {
      const n = Y.YOGA_NAMES[idCell!.replace(/`/g, '')]!
      expect(n, idCell).toBeDefined()
      expect([n.iast, n.deva, n.family ?? '—']).toEqual([iast, deva, family])
    }
    expect(Y.FLAG_SENTENCES['unverified:yogas.dhana.pairTable']).toBe('The Dhana pair table is the catalogue’s own rule, not a classical verse (compare BPHS 41.16).')
    expect(S2).toContain(Y.FLAG_SENTENCES['unverified:yogas.neechabhanga.f'])
    expect(S2).toContain(Y.APPLICABILITY_SENTENCES['birth-time-unknown'])
    expect(S2).toContain(Y.APPLICABILITY_SENTENCES['positions-vary-in-window'])
    for (const s of [Y.NO_YOGA_PRESENT, Y.YOGAS_MISSING, Y.NATURES_MISSING, Y.CONDITIONS_NOTE, Y.CANCEL_ABSENT_NOTE, Y.COUNT_TITLE, Y.GRAHAS_DT_TITLE, Y.NOT_CLASSIFIED_TITLE]) expect(S2.replace(/\n/g, ' ')).toContain(s)
  })
})

/** The neechabhanga key's graha of a synthetic item. */
function instanceOf1(s: YogaResultItem): PlanetId | undefined {
  return Y.instanceOf(s.key)[0]
}
/** The argument of a mahāpuruṣa item's dignity(X). */
function readX(s: YogaResultItem): string {
  return Y.readFactKey(s.conditions[0]!.factKey)!.args[0]!
}
/** The synthetic item a §6.4 family row reads, and the placeholder map of its grahas. */
function familyItem(family: string, cid: string): { s: YogaResultItem; map: Record<string, string> } {
  switch (family) {
    case 'mahāpuruṣa':
      return { s: synth('mahapurusha.ruchaka'), map: { Ma: 'X' } }
    case 'gajakesari':
      return { s: synth('gajakesari', 'bphs-36.3'), map: {} }
    case 'sunapha, anapha, durudhara':
      return { s: [synth('sunapha'), synth('anapha')].find((x) => x.conditions.some((c) => c.id === cid))!, map: {} }
    case 'kemadruma':
      return { s: synth('kemadruma', 'bphs-37.11'), map: {} }
    case 'raja, dhana':
      return { s: synth('raja'), map: { Ma: 'A', Ve: 'B' } }
    case 'viparita.*':
      return { s: synth('viparita.harsha'), map: { Ju: 'L' } }
    case 'neechabhanga':
      return { s: NB_SU, map: { Su: 'P', Ve: 'D', Ma: 'E', Sa: 'Xc' } }
    case 'parivartana.*':
      return { s: SYNTHETIC.find((x) => x.id.startsWith('parivartana.') && x.conditions.some((c) => c.id === cid))!, map: { Ma: 'A', Ve: 'B' } }
    default:
      return { s: synth(family), map: {} }
  }
}

// ---------------------------------------------------------------------------------------------------
// 2. Completeness from the engine; 3. no raw ids
// ---------------------------------------------------------------------------------------------------

/** Every string the model produces for one item (titles and readings included). */
function itemStrings(chart: ChartResult, it: YogaResultItem): string[] {
  const out: string[] = []
  const n = Y.yogaName(it.id)
  out.push(n.iast, n.deva, n.family ?? '')
  out.push(Y.plainText(Y.rulePhrase(it) ?? [Y.RULE_NOT_DESCRIBED]))
  out.push(Y.ruleInForceTitle(it.id, it.ruleVariant) ?? '')
  const src = Y.sourceDisplay(it.source)
  out.push(src.short, src.full, Y.statusText(it))
  for (const c of it.conditions) {
    const l = Y.conditionLabel(it, c)
    out.push(Y.plainText(l?.parts ?? [Y.CONDITION_NOT_DESCRIBED]), l?.title ?? '')
    const v = Y.factValue(c)
    out.push(Y.valueText(v), v.k === 'dash' ? (v.title ?? '') : '', Y.passWord(c.pass))
  }
  for (const x of it.cancellations) {
    out.push(Y.plainText(Y.CANCEL_LABELS[x.ruleId]?.parts ?? [Y.CANCELLATION_NOT_DESCRIBED]), Y.cancelResultWord(x.applies, it.present))
    for (const c of x.conditions) out.push(Y.valueText(Y.factValue(c)))
  }
  out.push(...Y.cancelSources(it.cancellations))
  for (const f of it.flags) out.push(Y.FLAG_SENTENCES[f])
  if (it.applicabilityReason) out.push(Y.APPLICABILITY_SENTENCES[it.applicabilityReason])
  for (const r of Y.ruleDisputes(it)) {
    const p = Y.readingParts(r)
    out.push(`${p.lead}${Y.plainText(p.parts)}${p.tail}`)
  }
  const runs = Y.placedRuns(chart, it.participants)
  out.push(Y.placedPlain(runs), ...runs.map((r) => Y.placedTitle(r.p, r.sign, r.house, 'latin')))
  return out
}

/** Every string the model produces for one functional record. */
function recordStrings(rec: FunctionalPlanet, L: number, p: PlanetId): string[] {
  const d = Y.derivation(rec, L, p, 'latin')
  const ref = Y.refShown(rec.ref, 'latin')
  return [
    Y.VERDICT_WORDS[rec.verdict],
    ref.short,
    ref.full,
    ...d.rows.flatMap((r) => [r.dt, r.dd]),
    ...d.notes.map((x) => x.text),
    ...Y.FLAG_ORDER.filter((f) => rec.flags[f]).flatMap((f) => [Y.FLAG_NAMES[f], Y.flagTitle(f, rec, 'latin')]),
  ]
}

const FACT_NAMES = /\b(?:houseFrom|grahasIn|grahasInKendra|dignity|combust|nature|beneficsConjunct|beneficsFullAspect|sameSign|fullAspect|mutualFullAspect|exchange|d9Sign|lordOf|housesRuled|rasiAspect)\(/
const CAMEL = /(?<![\p{L}\p{N}])[a-z]+[A-Z][\p{L}\p{N}]*/u
const DOTTED = /(?<![\p{L}\p{N}])[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9]*/u

/** A raw engine id or a developer token in `s`, outside typographic quotes; null when clean. */
function rawToken(s: string, variants: ReadonlySet<string>): string | null {
  const t = s.replace(/“[^”]*”/g, '')
  for (const re of [FACT_NAMES, CAMEL, DOTTED, /core@1|§|undefined|NaN/]) {
    const m = re.exec(t)
    if (m) return m[0]
  }
  for (const v of variants) if (t.includes(v)) return v
  return null
}

describe('completeness from the engine (S2 §11.2 items 2, 3)', () => {
  it('the charts hold the rows the tests rely on', () => {
    expect(chartOf('e2e1980').yogas!.yogas.length).toBe(32)
    expect(itemOf(chartOf('gaja2000'), 'gajakesari').present).toBe(true)
    expect(chartOf('c1991').yogas!.yogas.some((y) => y.key === 'neechabhanga:Su')).toBe(true)
    expect(chartOf('c1991').yogas!.yogas.some((y) => y.id.startsWith('parivartana.'))).toBe(true)
    expect(chartOf('ananyaUnknown').yogas!.presentCount).toBeNull()
  })

  it('every item of every chart resolves: name, rule, source, conditions, values, cancellations, flags, applicability', () => {
    for (const { item: it } of allItems()) {
      expect(Y.yogaName(it.id).known, it.id).toBe(true)
      expect(Y.rulePhrase(it), `${it.id} ${it.ruleVariant}`).not.toBeNull()
      expect(Y.sourceDisplay(it.source).known, `${it.source.text}`).toBe(true)
      for (const c of it.conditions) {
        expect(Y.conditionLabel(it, c), `${it.key} ${c.id}`).not.toBeNull()
        expect(Y.factValue(c).k, `${it.key} ${c.id} ${c.factKey}`).not.toBe('unknown')
      }
      for (const x of it.cancellations) {
        expect(Y.CANCEL_LABELS[x.ruleId], x.ruleId).toBeDefined()
        for (const c of x.conditions) expect(Y.factValue(c).k, `${x.ruleId} ${c.factKey}`).not.toBe('unknown')
      }
      for (const f of it.flags) expect(Y.FLAG_SENTENCES[f], f).toBeDefined()
      if (it.applicable === 'undetermined') expect(Y.APPLICABILITY_SENTENCES[it.applicabilityReason!], it.key).toBeDefined()
      expect(it.modifiers).toEqual([])
    }
  })

  it('every trace line of every functional record (12 Lagnas × 7 grahas × 2 bases, and the charts) is read', () => {
    let lines = 0
    for (const basis of ['bphs34-table', 'derived'] as const) {
      for (let L = 0; L < 12; L++) {
        const f = functionalFor(L, basis)
        for (const p of PLANET_IDS) {
          const rec = f.byPlanet[p]
          if (p === 'Ra' || p === 'Ke') {
            expect(rec).toBeUndefined()
            continue
          }
          for (const l of rec!.trace) {
            expect(Y.readTrace(l), `${L} ${p} ${l}`).not.toBeNull()
            lines++
          }
          const d = Y.derivation(rec!, L, p, 'latin')
          expect(d.unknown, `${L} ${p}`).toEqual([])
          // Houses, Derived, BPHS 34 table and Shown always exist (trace lines 1–4).
          expect(d.rows.slice(0, 4).map((r) => r.key)).toEqual(['houses', 'derived', 'table', 'shown'])
          // Every dd starts with a capital, or with the ordinal of its first house ("7th kendra …", S2 §5.2).
          expect(d.rows.every((r) => /^[A-Z0-9]/.test(r.dd)), `${L} ${p}`).toBe(true)
        }
      }
    }
    expect(lines).toBeGreaterThan(12 * 7 * 2 * 4)
  })

  it('no produced string carries an engine id, core@1, §, undefined, NaN or a camelCase token', () => {
    const variants = new Set(allItems().map(({ item: it }) => it.ruleVariant))
    const offences: string[] = []
    const check = (s: string, where: string): void => {
      const t = rawToken(s, variants)
      if (t) offences.push(`${where}: ${t} in “${s}”`)
    }
    for (const { chart, item: it } of allItems()) for (const s of itemStrings(chart, it)) check(s, it.key)
    for (const s of SYNTHETIC) for (const x of itemStrings(chartOf('e2e1980'), s)) check(x, s.key)
    for (const basis of ['bphs34-table', 'derived'] as const)
      for (let L = 0; L < 12; L++) {
        const f = functionalFor(L, basis)
        for (const p of PLANET_IDS) if (f.byPlanet[p]) for (const s of recordStrings(f.byPlanet[p]!, L, p)) check(s, `${L} ${p}`)
      }
    for (const { chart } of charts)
      for (const p of PLANET_IDS) check(Y.naturalTitle(chart.natures!.byPlanet[p], { varies: true, tieBreakMessage: chart.warnings.find((w) => w.code === 'NATURE_TIE_BREAK')?.message ?? null }), p)
    expect(offences).toEqual([])
    // The checker itself catches each kind.
    expect(rawToken('houseFrom(Ju,La)', variants)).toBe('houseFrom(')
    expect(rawToken('kendraFromMoon fails', variants)).toBe('kendraFromMoon')
    expect(rawToken('see c.lagna', variants)).toBe('c.lagna')
    expect(rawToken('bphs-36.3 rule', variants)).toBe('bphs-36.3')
    expect(rawToken('Jupiter’s “dignity” and second house', variants)).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------
// 4. Values
// ---------------------------------------------------------------------------------------------------

describe('values (S2 §6.6)', () => {
  it('houseFrom: ordinals under both numerals; null with each title', () => {
    expect(Y.factValue({ factKey: 'houseFrom(Ju,La)', value: 9 })).toEqual({ k: 'ord', n: 9 })
    expect(Y.valueText({ k: 'ord', n: 9 })).toBe('9th')
    expect(Y.valueText({ k: 'ord', n: 9 }, 'devanagari')).toBe('ninth')
    expect([1, 2, 3, 11, 12].map((n) => Y.ordinalText(n, 'latin'))).toEqual(['1st', '2nd', '3rd', '11th', '12th'])
    expect([1, 2, 3, 11, 12].map((n) => Y.ordinalText(n, 'devanagari'))).toEqual(['first', 'second', 'third', 'eleventh', 'twelfth'])
    expect(Y.factValue({ factKey: 'houseFrom(Mo,Mo)', value: null })).toEqual({ k: 'dash', title: 'Not counted from itself' })
    expect(Y.factValue({ factKey: 'houseFrom(none,La)', value: null })).toEqual({ k: 'dash', title: 'No graha is exalted in this sign' })
  })

  it('lists, dignities, words, signs, lords and house lists', () => {
    expect(Y.valueText(Y.factValue({ factKey: 'grahasIn(2,Mo,TARA)', value: [] }))).toBe('none')
    expect(Y.valueText(Y.factValue({ factKey: 'beneficsFullAspect(Ju)', value: ['Mo', 'Ve'] }))).toBe('Mo, Ve')
    expect(Y.factValue({ factKey: 'dignity(Ju)', value: 'greatFriend' })).toEqual({ k: 'dignity', key: 'greatFriend' })
    expect(Y.factValue({ factKey: 'dignity(Ju)', value: 'none' })).toEqual({ k: 'dash' })
    expect(['en', 'iast', 'hi'].map((m) => dignityLabel('greatFriend', m as 'en')!.full)).toEqual(['Great friend', 'Adhimitra', 'अधिमित्र'])
    expect(Y.valueText(Y.factValue({ factKey: 'nature(Me)', value: 'malefic' }))).toBe('Malefic')
    expect(Y.valueText(Y.factValue({ factKey: 'combust(Ju)', value: false }))).toBe('not combust')
    expect(Y.valueText(Y.factValue({ factKey: 'sameSign(Mo,Ma)', value: true }))).toBe('one sign')
    expect(Y.valueText(Y.factValue({ factKey: 'sameSign(Mo,Ma)', value: false }))).toBe('different signs')
    expect(Y.valueText(Y.factValue({ factKey: 'fullAspect(Ve,Su)', value: false }))).toBe('no aspect')
    expect(Y.valueText(Y.factValue({ factKey: 'mutualFullAspect(Ma,Ve)', value: true }))).toBe('mutual aspect')
    expect(Y.valueText(Y.factValue({ factKey: 'exchange(Ma,Ve)', value: false }))).toBe('no exchange')
    expect(Y.factValue({ factKey: 'd9Sign(Su)', value: 0 })).toEqual({ k: 'sign', s: 0 })
    expect(Y.factValue({ factKey: 'lordOf(6)', value: 'Ju' })).toEqual({ k: 'graha', p: 'Ju' })
    expect(Y.valueText(Y.factValue({ factKey: 'housesRuled(Ma)', value: [7, 10] }))).toBe('7, 10')
    expect(Y.valueText(Y.factValue({ factKey: 'housesRuled(Ma)', value: [7, 10] }), 'devanagari')).toBe('७, १०')
    // A value of the wrong shape is unknown, never shown raw.
    expect(Y.factValue({ factKey: 'houseFrom(Ju,La)', value: 'x' })).toEqual({ k: 'unknown' })
    expect(Y.factValue({ factKey: 'dignity(Ju)', value: 'grand' })).toEqual({ k: 'unknown' })
  })

  it('ordinals typed in a normative string follow the numerals', () => {
    expect(Y.ordinalWords('Lord of the 3rd, 6th or 11th (34.4)', 'devanagari')).toBe('Lord of the third, sixth or eleventh (34.4)')
    expect(Y.ordinalWords('Lord of the 3rd, 6th or 11th (34.4)', 'latin')).toBe('Lord of the 3rd, 6th or 11th (34.4)')
  })
})

// ---------------------------------------------------------------------------------------------------
// 5. Groups and letters; status
// ---------------------------------------------------------------------------------------------------

describe('groups, letters and status (S2 §4.1, §6.7)', () => {
  it('letters by first appearance', () => {
    const c1991 = chartOf('c1991')
    const nb = itemOf(c1991, 'neechabhanga:Su')
    expect(Y.groupLetters(nb.conditions)).toEqual(['A', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'])
    expect(Y.groupLetters(itemOf(chartOf('e2e1980'), 'gajakesari').conditions)).toEqual(['A', 'A', 'B', 'B', 'C', 'D', 'E'])
  })

  it('list groups split by present, engine order kept; the no-yoga-present state', () => {
    for (const { chart } of charts) {
      const ys = chart.yogas!.yogas
      const g = Y.listGroups(ys)
      expect(g.present.map((y) => y.key)).toEqual(ys.filter((y) => y.present).map((y) => y.key))
      expect(g.absent.map((y) => y.key)).toEqual(ys.filter((y) => !y.present).map((y) => y.key))
    }
    const none = Y.listGroups(chartOf('e2e1980').yogas!.yogas.map((y) => ({ ...y, present: false })))
    expect(none.present).toEqual([])
    expect(none.absent).toHaveLength(32)
  })

  it('status from the engine booleans', () => {
    const base = { present: true, applicable: true as boolean | 'undetermined', minor: false, cancellations: [] as { applies: boolean }[] }
    expect(Y.statusText(base as never)).toBe('Present')
    expect(Y.statusText({ ...base, cancellations: [{ applies: false }, { applies: true }] } as never)).toBe('Present; a cancellation applies, so it is not counted')
    expect(Y.statusText({ ...base, minor: true } as never)).toBe('Present; minor, so it is not counted')
    expect(Y.statusText({ ...base, present: false, cancellations: [{ applies: true }] } as never)).toBe('Not present')
    expect(Y.statusText({ ...base, applicable: 'undetermined' } as never)).toBe('Present at the working moment')
    expect(Y.statusText({ ...base, applicable: 'undetermined', minor: true } as never)).toBe('Present at the working moment; minor, so it is not counted')
    expect(Y.statusText({ ...base, present: false, applicable: 'undetermined' } as never)).toBe('Not present at the working moment')
    expect(Y.countNote(13, 'latin')).toBe('13 counted')
    expect(Y.countNote(13, 'devanagari')).toBe('१३ counted')
    expect(Y.countNote(null, 'latin')).toBe('not counted')
    // A group's heading is the plain word under any birth time (ruling W8, QA S2-q1/38): each row marks its own outcome
    // (the row test below), so the heading never marks the rows the engine decides for the whole birth day. Under an
    // unknown time its title (only) says the rows are grouped at the working moment, and what a dotted row says.
    expect([Y.groupTitle(true), Y.groupTitle(false)]).toEqual(['Present', 'Not present'])
    expect([Y.groupHeadTitle(true, false), Y.groupHeadTitle(false, false)]).toEqual([null, null])
    expect(Y.groupHeadTitle(true, true)).toBe('Present at the working moment. A dotted yoga’s outcome varies with the birth time; every other yoga here is present at every instant of the birth date.')
    expect(Y.groupHeadTitle(false, true)).toBe('Not present at the working moment. A dotted yoga’s outcome varies with the birth time; every other yoga here is not present at any instant of the birth date.')
    const k = itemOf(chartOf('gaja2000'), 'kemadruma')
    expect(Y.cancelled(k)).toBe(true)
    expect(Y.statusText(k)).toBe('Present; a cancellation applies, so it is not counted')
    expect(Y.cancelled(itemOf(chartOf('e2e1980'), 'kemadruma'))).toBe(false)
  })

  it('option ids replace non-alphanumerics', () => {
    expect(Y.optionId('t1', 'raja:Ma-Ve')).toBe('t1-yo-raja-Ma-Ve')
    expect(Y.optionId('t1', 'mahapurusha.hamsa')).toBe('t1-yo-mahapurusha-hamsa')
  })
})

// ---------------------------------------------------------------------------------------------------
// 6. Functional strings
// ---------------------------------------------------------------------------------------------------

/** functional §2.9's text as the view writes it: typographic quotes and apostrophes, mūlatrikoṇa (Ruling 14). */
const shown = (s: string): string => curly(s).replace(/moolatrikoṇa/g, 'mūlatrikoṇa')

describe('functional strings (functional §1.5, §2.9; S2 §5, §6.9)', () => {
  const sec29 = FUNCTIONAL.slice(FUNCTIONAL.indexOf('### 2.9 Display strings'))
  const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']

  it('verdicts, flags, conflict, kinds, classes, named killers', () => {
    expect(Object.values(Y.VERDICT_WORDS)).toEqual(['Auspicious', 'Slightly auspicious', 'Neutral', 'Malefic'])
    for (const v of Object.values(Y.VERDICT_WORDS)) expect(sec29).toContain(`"${v}"`)
    expect(Y.FLAG_ORDER.map((f) => Y.FLAG_NAMES[f])).toEqual(['Yogakāraka', 'Rājayoga-kāraka', 'Māraka', 'Bādhaka', 'Kendrādhipatya doṣa'])
    expect(sec29).toContain(`"${Y.CONFLICT_TEXT}"`)
    for (const [k, v] of [
      ['graded', '19'],
      ['association', '19'],
      ['yoga-named', '19'],
      ['excluded', '25'],
      ['excluded', '37'],
      ['silent', ''],
    ] as const)
      expect(sec29.replace(/\n/g, ' ')).toContain(`"${Y.kindText(k, v)}"`)
    expect(Y.kindText('excluded', '19')).toBeNull()
    // The class words name the house sets (functional §0: trikoṇa, kendra, triṣaḍāya, sāhacarya, randhra), never a list
    // of ordinals: a list repeated the house's own ordinal before it in the Houses row ("8th 8th", "6th 3rd/6th/11th",
    // QA S2-q1). §2.9's class tokens carry the same words (amended with S2 §12 R15).
    expect(Y.CLASS_WORDS).toEqual({ kona: 'trikoṇa', 'kendra-benefic': 'kendra (natural benefic)', 'kendra-malefic': 'kendra (natural malefic)', trishadaya: 'triṣaḍāya', sahacarya: 'sāhacarya', randhra: 'randhra' })
    for (const [k, w] of Object.entries(Y.CLASS_WORDS)) expect(sec29.replace(/\n/g, ' '), k).toContain(`\`${k}\` "${w}"`)
    expect(Y.namedKiller('37', 'stated')).toBe('Named a killer (BPHS 34.37)')
    expect(Y.namedKiller('39', 'notIndependent')).toBe('Named a killer, not by himself (BPHS 34.39)')
    expect(Y.namedKiller('24', 'conditional')).toBe('Named a killer acting through association (BPHS 34.24)')
  })

  it('all nine rule labels, word for word', () => {
    const rows = specTable(FUNCTIONAL, 'Rule labels:')
    expect(rows).toHaveLength(9)
    for (const [id, label] of rows) expect(Y.RULE_LABELS[id!.replace(/`/g, '')]).toBe(label)
    expect(Object.keys(Y.RULE_LABELS)).toHaveLength(9)
  })

  it('every dispute text, selected by line, record and (Q6) ref, word for word', () => {
    const rows = specTable(FUNCTIONAL, 'Dispute lines (§2.7)')
    expect(rows).toHaveLength(13)
    for (const [line, rec, text] of rows) {
      const q = /^`disputed (Q\d+)`$/.exec(line!)![1] as 'Q4' | 'Q6' | 'Q14' | 'Q15'
      const want = shown(text!.slice(1, -1))
      const refM = /^ref `([^`]+)`/.exec(rec!)
      if (refM) {
        // Li Mo and Cp Mo under each basis: the ref decides.
        for (const L of [6, 9]) {
          const ref = refM[1] === 'BPHS 34.<v>' ? `BPHS 34.${L === 6 ? 33 : 39}` : refM[1]!
          expect(Y.disputeText(q, L, 'Mo', ref), `${q} ${SIGNS[L]} Mo ${ref}`).toBe(want.replace('34.<v>', ref.replace('BPHS ', '')))
        }
      } else {
        const [s, p] = rec!.split(' ')
        expect(Y.disputeText(q, SIGNS.indexOf(s!), p as PlanetId, 'BPHS 34.1'), `${q} ${rec}`).toBe(want)
      }
    }
    // The engine's records select them: Li Mo has Q4 and Q6; Ar Mo one text under both bases.
    for (const basis of ['bphs34-table', 'derived'] as const) {
      const li = functionalFor(6, basis).byPlanet.Mo!
      expect(li.trace.filter((l) => l.startsWith('disputed'))).toEqual(['disputed Q4', 'disputed Q6'])
      expect(Y.derivation(li, 6, 'Mo', 'latin').notes.map((n) => n.kind)).toEqual(['disputed', 'disputed'])
      const ar = Y.derivation(functionalFor(0, basis).byPlanet.Mo!, 0, 'Mo', 'latin').notes
      expect(ar).toHaveLength(1)
      expect(ar[0]!.text).toMatch(/^BPHS 34\.19–22 does not grade the Moon/)
    }
    expect(Y.derivation(functionalFor(9, 'derived').byPlanet.Mo!, 9, 'Mo', 'latin').notes.at(-1)!.text).toMatch(/^This verdict follows BPHS 34\.10/)
    expect(Y.derivation(functionalFor(9, 'bphs34-table').byPlanet.Mo!, 9, 'Mo', 'latin').notes.at(-1)!.text).toMatch(/^The verdict shown comes from BPHS 34\.39\./)
  })

  it('the qualification text (Ar Ju), word for word', () => {
    const rows = specTable(FUNCTIONAL, 'Qualification lines (§2.7')
    expect(rows).toHaveLength(1)
    expect(Y.qualificationText('21', 'dependence')).toBe(shown(rows[0]![2]!.slice(1, -1)))
    const ar = Y.derivation(functionalFor(0, 'bphs34-table').byPlanet.Ju!, 0, 'Ju', 'latin')
    // the note carries its runs (S2 §5.2) beside the plain text, which is §2.9's word for word
    expect(ar.notes[0]).toEqual({ kind: 'qualified', text: Y.qualificationText('21', 'dependence'), parts: Y.qualificationParts('21', 'dependence') })
  })

  // QA S2-q1/61: the Disputed and Qualified notes printed §2.9's English ("Jupiter", "Mars", "Pisces") in every label
  // mode, under a Devanagari "गुरु · लग्न lord" head, while the readings write a graha as a run. Each note now names every
  // graha, sign, Lagna and flag as a run, and its plain text stays §2.9's word for word (the tests above).
  it('the §2.9 notes write each graha, sign, Lagna and flag as a run; only a quoted translation keeps English names', () => {
    const NAMES = /(?<!\p{L})(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rāhu|Ketu|Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces|Lagna|Yogakāraka|Rājayoga-kāraka|Kendrādhipatya doṣa|Bādhaka)(?!\p{L})/u
    const all: [string, readonly Y.Part[]][] = [['qualified 34.21', Y.qualificationParts('21', 'dependence')!]]
    for (const [line, rec] of specTable(FUNCTIONAL, 'Dispute lines (§2.7)')) {
      const q = /^`disputed (Q\d+)`$/.exec(line!)![1] as 'Q4' | 'Q6' | 'Q14' | 'Q15'
      const refM = /^ref `([^`]+)`/.exec(rec!)
      // Li Mo and Cp Mo under each basis: the ref decides (as the word-for-word test above)
      if (refM)
        for (const L of [6, 9]) {
          const ref = refM[1] === 'BPHS 34.<v>' ? `BPHS 34.${L === 6 ? 33 : 39}` : refM[1]!
          all.push([`${q} ${SIGNS[L]} Mo ${ref}`, Y.disputeParts(q, L, 'Mo', ref)!])
        }
      else {
        const [sgn, p] = rec!.split(' ')
        all.push([`${q} ${rec}`, Y.disputeParts(q, SIGNS.indexOf(sgn!), p as PlanetId, 'BPHS 34.1')!])
      }
    }
    // the qualification, the 11 record rows, and the 2 ref rows for Li Mo and Cp Mo each
    expect(all).toHaveLength(1 + 11 + 2 * 2)
    for (const [k, parts] of all) {
      expect(parts, k).not.toBeNull()
      const literal = parts.filter((x): x is string => typeof x === 'string').join('|').replace(/“[^”]*”/g, '“…”')
      expect(literal, k).not.toMatch(NAMES)
      expect(parts.some((x) => typeof x === 'object' && 'g' in x), k).toBe(true)
    }
    // the runs a record's note holds: Pisces Jupiter's Q4 names Ju, Ma, the Lagna and Pisces; the Libra Moon's Q6 the flag
    const pi = Y.disputeParts('Q4', 11, 'Ju', 'BPHS 34.43')!
    expect(pi.filter((x) => typeof x !== 'string')).toEqual([{ g: 'Ju' }, { g: 'Ma' }, { la: 'Lagna' }, { g: 'Ju' }, { s: 11 }])
    expect(Y.disputeParts('Q6', 6, 'Mo', 'BPHS 34.33')!.filter((x) => typeof x !== 'string')).toEqual([{ f: 'kendradhipati' }, { g: 'Mo' }, { g: 'Mo', bare: true }])
    // Devanagari numerals: the typed ordinals become words in the runs and the plain text alike
    const viSa = Y.derivation(functionalFor(5, 'bphs34-table').byPlanet.Sa!, 5, 'Sa', 'devanagari').notes.find((n) => n.kind === 'disputed')!
    expect(viSa.text).toContain('lord of the fifth, a trikoṇa, which prevails over the sixth')
    expect(viSa.parts.filter((x): x is string => typeof x === 'string').join('')).not.toMatch(/\d(?:st|nd|rd|th)\b/)
  })

  it('natural reason lines and the tie-break title', () => {
    const sec15 = FUNCTIONAL.slice(FUNCTIONAL.indexOf('### 1.5 Display strings')).replace(/\n/g, ' ')
    for (const id of ['fixed-benefic', 'fixed-malefic', 'node-malefic', 'mercury-alone', 'mercury-majority', 'mercury-any-malefic', 'mercury-tie-nearest', 'mercury-tie-nearest-equidistant', 'mercury-tie-benefic', 'mercury-tie-malefic'])
      expect(sec15).toContain(`\`${id}\` "${Y.natureReason({ nature: 'benefic', ruleId: id })}"`)
    expect(Y.natureReason({ nature: 'benefic', ruleId: 'moon-paksha' })).toBe('Waxing Moon')
    expect(Y.natureReason({ nature: 'malefic', ruleId: 'moon-paksha' })).toBe('Waning Moon')
    expect(Y.natureReason({ nature: 'malefic', ruleId: 'other' })).toBeNull()
    const n = { nature: 'malefic' as const, ruleId: 'mercury-tie-nearest', basis: { coTenants: ['Mo', 'Su'] as PlanetId[], tieBreakUsed: true } }
    expect(Y.naturalTitle(n, { varies: false, tieBreakMessage: "Mercury's natural nature was decided by its nearest co-tenant, Sun." })).toBe(
      'Tie: nearest co-tenant decides: Moon, Sun. Mercury’s natural nature was decided by its nearest co-tenant, Sun.',
    )
    expect(Y.naturalTitle({ ...n, ruleId: 'mercury-majority' }, { varies: true, tieBreakMessage: 'x' })).toBe('Varies with birth time: the working chart’s nature. Majority of co-tenants: Moon, Sun.')
  })

  it('derivation rows (S2 §5.2) for Sagittarius Mercury and Pisces Jupiter', () => {
    const me = functionalFor(8, 'bphs34-table').byPlanet.Me!
    const d = Y.derivation(me, 8, 'Me', 'latin')
    const row = (k: string): string | undefined => d.rows.find((r) => r.key === k)?.dd
    expect(row('houses')).toBe('7th kendra (natural benefic) · 10th kendra (natural benefic)')
    expect(row('derived')).toBe('Natural benefic ruling a kendra (34.2, 34.10) · Malefic')
    expect(row('table')).toBe('BPHS 34.37 · Named as a yoga-giver · Auspicious')
    expect(row('shown')).toBe('Auspicious · BPHS 34.37')
    expect(d.rows.find((r) => r.key === 'shown')!.conflict).toBe(true)
    expect(row('kendradhipati')).toBe('Lord of the 7th and 10th')
    expect(row('rajayoga')).toBe('Named a yoga-giver (BPHS 34.37)')
    expect(row('maraka')).toMatch(/^Lord of the 7th/)
    expect(row('badhaka')).toBe('Lord of the 7th, the bādhaka house for a dual Lagna')
    expect(Y.flagTitle('badhaka', me, 'latin')).toBe('Lord of the 7th, the bādhaka house for a dual Lagna (P. V. R. Narasimha Rao)')
    expect(Y.flagTitle('rajayogaKaraka', me, 'latin')).toBe('Named a yoga-giver for this Lagna (BPHS 34.37)')
    expect(Y.recordNotes(me)).toEqual({ differs: true, disputed: true, qualified: false })
    const dv = Y.derivation(me, 8, 'Me', 'devanagari')
    expect(dv.rows.find((r) => r.key === 'houses')!.dd).toBe('Seventh kendra (natural benefic) · tenth kendra (natural benefic)')
    const derived = Y.derivation(functionalFor(8, 'derived').byPlanet.Me!, 8, 'Me', 'latin')
    expect(derived.rows.find((r) => r.key === 'shown')!.dd).toBe('Malefic · Derived: Natural benefic ruling a kendra (34.2, 34.10)')
    expect(Y.refShown('derived:34.2-kona', 'latin')).toEqual({ short: 'Derived', full: 'Derived: Trikoṇa lord (34.2–3)', derived: true })
    expect(Y.refShown('BPHS 34.43', 'latin')).toEqual({ short: 'BPHS 34.43', full: 'BPHS 34.43', derived: false })
    const yk = Y.derivation(functionalFor(4, 'bphs34-table').byPlanet.Ma!, 4, 'Ma', 'latin')
    expect(yk.rows.find((r) => r.key === 'yogakaraka')!.dd).toBe('Lord of the 4th and 9th')
    expect(Y.lagnaLord(functionalFor(11, 'bphs34-table').byPlanet)).toBe('Ju')
    expect(Y.basisLabel('bphs34-table')).toBe('BPHS ch. 34 table')
    expect(Y.basisLabel('derived')).toBe('Derived from lordship')
  })

  // QA S2-q1: the class word was a list of ordinals after the house's own ordinal, so an Aries or Libra Lagna's default
  // card (the Lagna lord) read "1st trikoṇa · 8th 8th", and the 2nd and 6th lords "2nd 2nd/12th", "6th 3rd/6th/11th".
  it('the Houses row names each house once, then its class (an 8th lord, a 2nd lord, a 6th lord; 12 Lagnas × 7 grahas × 2 bases)', () => {
    const houses = (L: number, p: PlanetId, numerals: 'latin' | 'devanagari' = 'latin'): Y.DerivRow => Y.derivation(functionalFor(L, 'bphs34-table').byPlanet[p]!, L, p, numerals).rows.find((r) => r.key === 'houses')!
    expect(houses(0, 'Ma').dd).toBe('1st trikoṇa · 8th randhra')
    expect(houses(6, 'Ve').dd).toBe('1st trikoṇa · 8th randhra')
    expect(houses(2, 'Mo').dd).toBe('2nd sāhacarya')
    expect(houses(4, 'Me').dd).toBe('2nd sāhacarya · 11th triṣaḍāya')
    expect(houses(1, 'Ve').dd).toBe('1st trikoṇa · 6th triṣaḍāya')
    expect(houses(0, 'Ma', 'devanagari').dd).toBe('First trikoṇa · eighth randhra')
    // each run's title says which houses its class holds (functional §0 "House sets")
    expect(houses(0, 'Ma').runs.map((r) => r.title)).toEqual(['Trikoṇa: the 1st, 5th and 9th houses', 'Randhra: the 8th house'])
    expect(houses(4, 'Me').runs.map((r) => r.title)).toEqual(['Sāhacarya: the 2nd and 12th houses, whose lords give results by association (BPHS 34.5)', 'Triṣaḍāya: the 3rd, 6th and 11th houses'])
    expect(Y.classTitle('kendra-benefic', 'devanagari')).toBe('Kendra: the fourth, seventh and tenth houses (the 1st is counted as a trikoṇa)')
    const ORDINAL = /^(\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)$/i
    for (const basis of ['bphs34-table', 'derived'] as const)
      for (let L = 0; L < 12; L++)
        for (const p of PLANET_IDS) {
          const rec = functionalFor(L, basis).byPlanet[p]
          if (!rec) continue
          for (const numerals of ['latin', 'devanagari'] as const) {
            const row = Y.derivation(rec, L, p, numerals).rows.find((r) => r.key === 'houses')!
            expect(row.runs).toHaveLength(rec.housesRuled.length)
            // one ordinal per run, the house's own, and every run titled with its class's houses
            for (const [i, r] of row.runs.entries()) {
              const words = r.text.split(/[\s/(),]+/).filter(Boolean)
              expect(words.filter((w) => ORDINAL.test(w)), `${basis} ${L} ${p} ${numerals} "${r.text}"`).toHaveLength(1)
              expect(r.text.toLowerCase().startsWith(Y.ordinalText(rec.housesRuled[i]!, numerals))).toBe(true)
              expect(r.title, r.text).toMatch(/^(Trikoṇa|Kendra|Triṣaḍāya|Sāhacarya|Randhra): the /)
            }
          }
        }
  })

  // Ruling W8 on the Derivation card: under an unknown birth time a run is marked by the engine key that decides it.
  // Changed for ruling W14 (QA S2-q1/49): the verse citations read `functional` too. Each Lagna has its own verse of
  // BPHS ch. 34 (34.36 for Scorpio, 34.35 for Libra, …), so the BPHS 34 table row and the Shown row's ref change with the
  // Lagna; left plain, the card dotted a verdict in one row and left the same verdict plain in the row above it.
  it('each derivation run names the engine key the Lagna decides it by; the verse citations read functional', () => {
    const want: Record<Y.DerivRow['key'], (string | undefined)[] | 'functional'> = {
      houses: ['houses'],
      derived: ['functional', 'functional'],
      table: 'functional',
      shown: ['functional', 'functional'],
      yogakaraka: 'functional',
      kendradhipati: 'functional',
      rajayoga: 'functional',
      maraka: 'functional',
      badhaka: 'functional',
    }
    const seen = new Set<string>()
    for (const basis of ['bphs34-table', 'derived'] as const)
      for (let L = 0; L < 12; L++)
        for (const p of PLANET_IDS) {
          const rec = functionalFor(L, basis).byPlanet[p]
          if (!rec) continue
          for (const r of Y.derivation(rec, L, p, 'latin').rows) {
            seen.add(r.key)
            const w = want[r.key]
            const reads = r.runs.map((x) => x.reads)
            if (w === 'functional') expect(reads.every((x) => x === 'functional'), `${L} ${p} ${r.key}`).toBe(true)
            else if (r.key === 'houses') expect(reads.every((x) => x === 'houses'), `${L} ${p}`).toBe(true)
            else expect(reads, `${L} ${p} ${r.key}`).toEqual(w)
          }
        }
    expect([...seen].sort()).toEqual(Object.keys(want).sort())
  })
})

// ---------------------------------------------------------------------------------------------------
// 7. Relation; 8. Placed; 9. cancellation words; 10. rule phrases
// ---------------------------------------------------------------------------------------------------

describe('relation to the focused graha (S2 §2, §9)', () => {
  it('participants take part; the rule’s own arguments name; a value never relates', () => {
    const c = chartOf('e2e1980')
    expect(Y.relationOf(itemOf(c, 'raja:Mo-Ju'), 'Ju')).toBe('part')
    const hamsa = itemOf(c, 'mahapurusha.hamsa')
    const gaja = itemOf(c, 'gajakesari')
    expect([hamsa.present, gaja.present]).toEqual([false, false])
    expect(Y.relationOf(hamsa, 'Ju')).toBe('named')
    expect(Y.relationOf(gaja, 'Ju')).toBe('named')
    expect(Y.relationOf(itemOf(c, 'mahapurusha.ruchaka'), 'Ju')).toBe('none')
    // Chennai 2000 has raja:Su-Ju absent: its key names both.
    const rsj = itemOf(chartOf('gaja2000'), 'raja:Su-Ju')
    expect(rsj.present).toBe(false)
    expect(Y.relationOf(rsj, 'Su')).toBe('named')
    // La, none, numbers and set names never relate; a graha only in a value (Kemadruma's cancellation lists) does not.
    const k = itemOf(c, 'kemadruma')
    const inValues = k.cancellations.flatMap((x) => x.conditions.flatMap((cc) => (Array.isArray(cc.value) ? (cc.value as string[]) : [])))
    const onlyInValue = PLANET_IDS.find((p) => inValues.includes(p) && p !== 'Mo')
    expect(onlyInValue).toBeDefined()
    expect(Y.relationOf(k, onlyInValue!)).toBe('none')
    expect(Y.readFactKey('grahasInKendra(La,SEVEN_NOT_MO)')!.args.filter(Y.isGraha)).toEqual([])
    expect(Y.readFactKey('houseFrom(none,La)')!.args.filter(Y.isGraha)).toEqual([])
    expect(Y.readFactKey('grahasIn(2,Mo,TARA)')!.args.filter(Y.isGraha)).toEqual(['Mo'])
  })
})

describe('Placed (S2 §4.2)', () => {
  it('every participant of every chart: its sign and whole-sign house, as the chart gives them', () => {
    for (const { chart, item: it } of allItems()) {
      const runs = Y.placedRuns(chart, it.participants)
      expect(runs.map((r) => r.p)).toEqual(it.participants)
      for (const r of runs) {
        expect(r.sign).toBe(chart.bodies[r.p].sign)
        expect(r.house).toBe(((r.sign - chart.lagna.sign + 12) % 12) + 1)
      }
      if (!it.participants.length) expect(Y.placedPlain(runs)).toBe('—')
    }
    const g = itemOf(chartOf('gaja2000'), 'gajakesari')
    expect(Y.placedPlain(Y.placedRuns(chartOf('gaja2000'), g.participants))).toBe('Mo Sc 12th, Ju Ta 6th')
    expect(Y.placedTitle('Mo', 10, 12, 'latin')).toBe('The Moon in Aquarius, the 12th house from the Lagna (whole sign)')
    expect(Y.placedPlain(Y.placedRuns(chartOf('gaja2000'), g.participants), 'devanagari')).toBe('Mo Sc twelfth, Ju Ta sixth')
  })
})

describe('cancellation words by presence (S2 §4.2)', () => {
  it('present: applies / does not apply; absent: holds / does not hold', () => {
    expect([Y.cancelResultWord(true, true), Y.cancelResultWord(false, true), Y.cancelResultWord(true, false), Y.cancelResultWord(false, false)]).toEqual([
      'applies',
      'does not apply',
      'holds',
      'does not hold',
    ])
    const k = itemOf(chartOf('e2e1980'), 'kemadruma')
    expect(k.present).toBe(false)
    expect(k.cancellations.map((x) => Y.cancelResultWord(x.applies, k.present))).toEqual(['holds', 'does not hold', 'holds'])
    const k2 = itemOf(chartOf('gaja2000'), 'kemadruma')
    expect(k2.present).toBe(true)
    expect(Y.cancelResultWord(k2.cancellations.find((x) => x.ruleId === 'kemadruma.cancel.kendraFromMoon')!.applies, true)).toBe('applies')
  })
})

describe('rule phrases (S2 §6.2)', () => {
  it('each parivartana class, both Gajakesarī and both Kemadruma variants', () => {
    const plain = (s: YogaResultItem): string => Y.plainText(Y.rulePhrase(s)!)
    expect(plain(synth('parivartana.maha'))).toBe('Two grahas in each other’s signs, neither in the 3rd, 6th, 8th or 12th')
    expect(plain(synth('parivartana.khala'))).toBe('Two grahas in each other’s signs, one in the 3rd, neither in the 6th, 8th or 12th')
    expect(plain(synth('parivartana.dainya'))).toBe('Two grahas in each other’s signs, one or both in the 6th, 8th or 12th')
    expect(plain(synth('gajakesari', 'bphs-36.3'))).toBe('Jupiter in a kendra from the Lagna or the Moon, joined or aspected by a benefic, not debilitated, combust or in an inimical sign')
    expect(plain(synth('gajakesari', 'moon-kendra'))).toBe('Jupiter in a kendra from the Moon only')
    expect(plain(synth('kemadruma', 'bj-13.3'))).toBe('No tārāgraha in the 2nd or the 12th from the Moon')
    expect(plain(synth('budhaditya'))).toBe('The Sun and Mercury in one sign')
    expect(Y.plainText(Y.rulePhrase(synth('budhaditya'))!, 'devanagari')).toBe('The Sun and Mercury in one sign')
    for (const { item: it } of allItems()) {
      if (!it.id.startsWith('parivartana.')) continue
      expect(plain(it)).toBe(plain(synth(it.id)))
    }
    // The variant in force is named by its Settings option label, which cites the passage (S2 §6.2: "BPHS 36.3–4").
    expect(Y.ruleInForceTitle('gajakesari', 'bphs-36.3')).toBe('Rule in force: BPHS 36.3–4. Settings › Yogas and functional natures › Gajakesarī rule.')
    expect(Y.ruleInForceTitle('kemadruma', 'bj-13.3')).toBe('Rule in force: Bṛhat Jātaka 13.3. Settings › Yogas and functional natures › Kemadruma rule.')
    expect(Y.ruleInForceTitle('amala', 'bphs-36.5')).toBeNull()
  })

  it('a setting pointer keeps its group whole: "Settings › <group> › <label>." for every calculation setting', () => {
    // QA (S2-q1, 26-yogas-gajakesari-partial): "Settings: Dignity, aspects, Jaimini, Relationship." read as four items.
    // Every key of the catalogue: the sentence splits on "›" into exactly the group title and the label, whatever
    // commas either holds, so a reader can tell which group to open.
    let withComma = 0
    for (const grp of CALC_SETTING_CATALOGUE) {
      for (const item of grp.items) {
        const s = Y.settingsSentence(item.technical.key)
        expect(s.endsWith('.')).toBe(true)
        expect(s.slice(0, -1).split(' › ')).toEqual(['Settings', grp.title, item.label])
        if (grp.title.includes(',')) withComma += 1
      }
    }
    expect(withComma).toBeGreaterThan(0)
    expect(Y.settingsSentence('jaimini.dignity.relationshipMode')).toBe('Settings › Dignity, aspects, Jaimini › Relationship.')
    expect(Y.settingsSentence('no.such.key')).toBe('')
  })

  it('the row title: family and rule, or the rule alone', () => {
    const s = synth('sunapha')
    const n = Y.yogaName(s.id)
    expect(`${n.family}: ${Y.plainText(Y.rulePhrase(s)!)}`).toBe('Candra yoga (BPHS ch. 37): A tārāgraha in the 2nd from the Moon, none in the 12th')
  })
})

describe('the section and its keys (S2 §8, §12)', () => {
  it('Yogas is section 6 with its two sub-views in the view bar slot; with every view present the bar reads 1 … 8', () => {
    const y = sectionDef('yogas')
    expect([y.digit, y.label, y.right, y.subs?.map((x) => `${x.id}:${x.label}`)]).toEqual([6, 'Yogas', 'slot', ['list:Combinations', 'natures:Functional natures']])
    expect(y.aliases).toEqual(['yoga', 'combinations', 'raja yoga', 'functional', 'yogakaraka', 'maraka'])
    expect(y.blurb).toBe('Yogas with their conditions, and functional natures')
    expect(y.preview.endsWith('.') && !y.preview.includes(y.blurb) && y.preview.includes('in the view bar') && !/\btab\b/.test(y.preview)).toBe(true)
    const all = presentSections(() => true)
    expect(all.map((s) => `${s.digit} ${s.label}`).join(', ')).toBe('1 Overview, 2 Vargas, 3 Daśā, 4 Transit, 5 Strength, 6 Yogas, 7 Jaimini, 8 Pañcāṅga')
    expect(digitKeys(all)).toBe('1 … 8')
    expect(sectionByDigit(all, 6)?.id).toBe('yogas')
    expect(new Set(SECTION_DEFS.map((s) => s.digit)).size).toBe(SECTION_DEFS.length)
  })

  it('the Transit preview writes gocara (Ruling 14), and "gochara" stays an alias a user may type', () => {
    const t = sectionDef('transits')
    expect(t.preview).toContain('(gocara)')
    expect(t.preview).not.toMatch(/gochara/i)
    expect(t.aliases).toContain('gochara')
  })

  it('the list keys: ↑ ↓ Home End in the yogas scope, element keys, not gated, no clash', () => {
    const own = KEYMAP.filter((b) => b.scope === 'yogas')
    expect(own.map((b) => `${b.id}|${b.keys}|${b.group}|${b.handler}|${b.gated ?? false}`)).toEqual(['yogas.move|arrowup arrowdown|Yogas|element|false', 'yogas.ends|home end|Yogas|element|false'])
    expect(findDuplicates(KEYMAP)).toEqual([])
    // The focused listbox handles them (and stops them), so the shell resolves none of them in the yogas scope alone.
    const st = { typing: false, singleKeys: true, seq: null }
    for (const chord of ['arrowup', 'arrowdown', 'home', 'end']) expect(resolveKey(KEYMAP, chord, ['yogas'], st)).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------
// The list's scroll (S2 §8), a property over generated lists
// ---------------------------------------------------------------------------------------------------

/** A top-level rule's declarations in yogas.css (`selector {` at column 0, so never one inside an `@container`). */
function cssDecls(css: string, selector: string): Record<string, string> {
  const at = css.indexOf(`\n${selector} {`)
  if (at < 0) throw new Error(`yogas.css has no top-level rule ${selector}`)
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at))
  return Object.fromEntries(
    body
      .split(';')
      .map((d) => d.trim())
      .filter((d) => d && !d.startsWith('/*'))
      .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]),
  )
}
const px = (v: string | undefined): number => (v === undefined ? NaN : parseFloat(v))
/** `padding` shorthand ⇒ [top, right, bottom, left]. */
function padding(v: string | undefined): [number, number, number, number] {
  const p = (v ?? '0').split(/\s+/).map((x) => parseFloat(x) || 0)
  return [p[0]!, p[1] ?? p[0]!, p[2] ?? p[0]!, p[3] ?? p[1] ?? p[0]!]
}
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('the list keeps the selection and its group in view (S2 §4.1, §8)', () => {
  // The geometry the browser lays out, read from the stylesheet itself: the listbox's paddings, the heading's and the
  // row's heights, and whether the heading sticks (`position: sticky`, its `top`) inside its group (`.yo-grp`).
  const css = readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')
  const lb = cssDecls(css, '.view-yogas .yo-lb')
  const ghCss = cssDecls(css, '.view-yogas .yo-gh')
  const [padTop, , padBottom] = padding(lb.padding)
  const H = px(ghCss.height)
  const R = px(cssDecls(css, '.view-yogas .yo-opt').height)
  const stickyTop = ghCss.position === 'sticky' ? px(ghCss.top) : null

  /** One generated list: its groups (Present may be empty), each a heading then its rows, as the listbox lays them out. */
  function layout(nPresent: number, nAbsent: number): { groups: { top: number; bottom: number }[]; rows: { top: number; g: number; first: boolean }[]; scrollH: number } {
    const groups: { top: number; bottom: number }[] = []
    const rows: { top: number; g: number; first: boolean }[] = []
    let y = padTop
    for (const n of [nPresent, nAbsent]) {
      if (!n) continue
      const top = y
      y += H
      for (let i = 0; i < n; i++, y += R) rows.push({ top: y, g: groups.length, first: i === 0 })
      groups.push({ top, bottom: y })
    }
    return { groups, rows, scrollH: y + padBottom }
  }
  /** Where a group's heading is drawn at `scrollTop` (content coordinates): in place, or stuck inside its group. */
  const headAt = (gr: { top: number; bottom: number }, scrollTop: number): number => (stickyTop === null ? gr.top : Math.min(Math.max(gr.top, scrollTop + stickyTop), gr.bottom - H))

  it('the stylesheet gives the geometry the property reads', () => {
    expect([padTop, padBottom, H, R]).toEqual([0, 12, 28, 24])
  })

  it('over 300 generated lists and 9000 selections: the row shows whole below its heading, its heading whole, every visible row its group’s heading, with the least scroll', () => {
    const rnd = mulberry32(0x5e2)
    const offences: string[] = []
    for (let n = 0; n < 300; n++) {
      const nPresent = Math.floor(rnd() * 31)
      const nAbsent = 1 + Math.floor(rnd() * 35)
      const L = layout(nPresent, nAbsent)
      // From the stacked tier's floor (a head, a row and the padding) to taller than the whole list.
      const viewH = H + R + padBottom + Math.floor(rnd() * (L.scrollH + 60))
      let scrollTop = 0
      let sel = Math.floor(rnd() * L.rows.length)
      for (let k = 0; k < 30; k++) {
        const r = L.rows[sel]!
        const gr = L.groups[r.g]!
        const box = { scrollTop, viewH, padTop, padBottom, scrollH: Math.max(L.scrollH, viewH) }
        const shownBefore = r.top >= headAt(gr, scrollTop) + H - 1e-9 && r.top + R <= scrollTop + viewH - padBottom + 1e-9 && headAt(gr, scrollTop) >= scrollTop - 1e-9
        const s = Y.revealScrollTop(box, { top: r.top, h: R }, { h: H, stickyTop })
        const tag = `list ${n} (${nPresent}+${nAbsent} rows, view ${viewH}) move ${k}: row ${sel} at ${r.top}, scrollTop ${scrollTop} → ${s}`
        const head = headAt(gr, s)
        if (s < 0 || s > Math.max(0, L.scrollH - viewH) + 1e-9) offences.push(`${tag}: scrolled out of range`)
        if (r.top < head + H - 1e-9 || r.top + R > s + viewH - padBottom + 1e-9) offences.push(`${tag}: the row is not whole below its heading (heading at ${head})`)
        if (head < s - 1e-9 || head + H > s + viewH + 1e-9) offences.push(`${tag}: its group heading is cut (heading at ${head})`)
        for (const o of L.rows) {
          const og = L.groups[o.g]!
          const oh = headAt(og, s)
          // a row with any part in view that no heading covers has its group's heading whole in view
          const lo = Math.max(o.top, s, ...L.groups.map((x) => headAt(x, s)).filter((t) => t <= o.top && t + H > o.top).map((t) => t + H))
          const hi = Math.min(o.top + R, s + viewH)
          if (hi - lo > 1e-9 && (oh < s - 1e-9 || oh + H > s + viewH + 1e-9)) {
            offences.push(`${tag}: row ${L.rows.indexOf(o)} shows with its group heading out of view`)
            break
          }
        }
        if (shownBefore && Math.abs(s - scrollTop) > 1e-9) offences.push(`${tag}: scrolled though the row already showed`)
        scrollTop = s
        // the next selection: ↑ ↓ Home End, or a jump (a click, a settings change's fallback, a remount)
        const m = rnd()
        sel = m < 0.35 ? Math.min(L.rows.length - 1, sel + 1) : m < 0.7 ? Math.max(0, sel - 1) : m < 0.75 ? 0 : m < 0.8 ? L.rows.length - 1 : Math.floor(rnd() * L.rows.length)
      }
    }
    expect(offences.slice(0, 6), `${offences.length} offences`).toEqual([])
  })
})

describe('one name per point and per role in every label mode (cohesion with the header and the inspector)', () => {
  const MODES: readonly LabelMode[] = ['en', 'iast', 'hi']

  it('the flags are the inspector’s Roles table, named in the label mode’s Sanskrit script', () => {
    expect(Y.FLAG_ORDER).toEqual(FUNCTIONAL_FLAGS.map((f) => f.key))
    for (const f of FUNCTIONAL_FLAGS) expect(Y.FLAG_FORMS[f.key], f.key).toEqual({ iast: f.word, deva: f.deva })
    for (const m of MODES) for (const f of FUNCTIONAL_FLAGS) expect(Y.flagName(f.key, m), `${f.key} ${m}`).toBe(roleWord(f, m))
    expect(Y.FLAG_ORDER.map((f) => Y.flagName(f, 'hi'))).toEqual(['योगकारक', 'राजयोगकारक', 'मारक', 'बाधक', 'केन्द्राधिपत्य दोष'])
    expect(Y.FLAG_ORDER.map((f) => Y.flagName(f, 'iast'))).toEqual(Y.FLAG_ORDER.map((f) => Y.FLAG_NAMES[f]))
    expect(Y.FLAG_ORDER.map((f) => Y.flagName(f, 'en'))).toEqual(Y.FLAG_ORDER.map((f) => Y.FLAG_NAMES[f]))
  })

  it('the Lagna run is the inspector’s Kuja name for the Lagna: Lagna, लग्न; "the" only in the Latin modes', () => {
    for (const m of MODES) {
      const t = Y.lagnaText('the Lagna', m)
      expect(t.name, m).toBe(referenceName('As', m).text)
      expect(t.article, m).toBe(m === 'hi' ? '' : 'the ')
      expect(Y.lagnaText('Lagna', m).article, m).toBe('')
    }
    expect(Y.lagnaText('the Lagna', 'hi')).toEqual({ article: '', name: 'लग्न', script: 'hi' })
  })

  // Literal "Lagna" in shown copy would stay Latin in Devanagari mode beside लग्न in the header ("मीन Lagna"): every
  // mention is the Lagna run. Excepted, with their reason: functional §2.9's dispute and qualification prose (normative,
  // verbatim; it names the sign in English too, "for Sagittarius Lagna", one English phrase) and the titles (English by
  // the §6 conventions).
  const LAGNA_WORD = /(?<!\p{L})Lagna(?!\p{L})/u
  const literal = (parts: readonly Y.Part[]): string[] => parts.flatMap((x) => (typeof x === 'string' && LAGNA_WORD.test(x) ? [x] : []))

  it('no shown yoga copy writes the Lagna as literal text', () => {
    const off: string[] = []
    const items = [...SYNTHETIC, ...allItems().map((x) => x.item)]
    for (const it of items) {
      off.push(...literal(Y.rulePhrase(it) ?? []).map((x) => `${it.key} rule: ${x}`))
      for (const c of it.conditions) off.push(...literal(Y.conditionLabel(it, c)?.parts ?? []).map((x) => `${it.key} ${c.id}: ${x}`))
      for (const r of Y.ruleDisputes(it)) off.push(...literal(r.parts).map((x) => `${it.key} reading: ${x}`))
    }
    for (const [id, l] of Object.entries(Y.CANCEL_LABELS)) off.push(...literal(l.parts).map((x) => `${id}: ${x}`))
    for (const [r, parts] of Object.entries(Y.APPLICABILITY_PARTS)) off.push(...literal(parts).map((x) => `${r}: ${x}`))
    expect(off).toEqual([])
    // and the runs are there: the Gajakesarī rule and its Lagna row, the Bādhaka row
    const gaja = SYNTHETIC.find((x) => x.id === 'gajakesari')!
    expect(Y.rulePhrase(gaja)!.some((x) => typeof x === 'object' && 'la' in x)).toBe(true)
    expect(Y.APPLICABILITY_PARTS['birth-time-unknown'].some((x) => typeof x === 'object' && 'la' in x)).toBe(true)
  })

  it('no derivation row writes the Lagna as literal text (12 Lagnas × 7 grahas × 2 bases)', () => {
    const off: string[] = []
    let badhaka = 0
    for (const basis of ['bphs34-table', 'derived'] as const)
      for (let L = 0; L < 12; L++) {
        const fn = functionalFor(L, basis)
        for (const p of PLANET_IDS) {
          const rec = fn.byPlanet[p]
          if (!rec) continue
          for (const r of Y.derivation(rec, L, p, 'latin').rows) {
            // The row's runs (S2 §5.2): a run that names the Lagna carries it as a run; `dd` is the runs' text.
            for (const x of r.runs) {
              if (x.parts) {
                off.push(...literal(x.parts).map((y) => `${basis} ${L} ${p} ${r.key}: ${y}`))
                expect(x.text).toBe(Y.plainText(x.parts))
              } else if (LAGNA_WORD.test(x.text)) off.push(`${basis} ${L} ${p} ${r.key}: ${x.text}`)
            }
            expect(r.dd).toBe(r.runs.map((x) => x.text).join(' · '))
            if (r.key === 'badhaka') badhaka += 1
            // a flag's row names the flag, which the view writes in the label mode
            expect(r.flag === undefined ? r.dt : Y.FLAG_NAMES[r.flag], `${r.key}`).toBe(r.dt)
            expect(['yogakaraka', 'kendradhipati', 'rajayoga', 'maraka', 'badhaka'].includes(r.key)).toBe(r.flag !== undefined)
          }
        }
      }
    expect(off).toEqual([])
    expect(badhaka).toBeGreaterThan(0)
  })
})

// Ruling W1: the Yogas list and the inspector's Flags line name an instance through one formatter (`Y.instanceLabel`),
// its grahas written by `GrahaShort` on both surfaces. Before it the Flags line wrote `राज चं–बु` (the short forms) beside
// the list's `राज चन्द्र–बुध` for the same item (cohesion review, shots 42 and 441).
describe('one name per yoga instance, on the list and the inspector’s Flags line (ruling W1)', () => {
  type El = ReturnType<typeof createElement>
  const YOGAS_VIEW = '../../src/renderer/src/views/Yogas' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const MODES: readonly LabelMode[] = ['en', 'iast', 'hi']
  const displayOf = (m: LabelMode): DisplaySettings => ({
    ...DEFAULT_DISPLAY_SETTINGS,
    labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: m === 'hi' ? 'hi' : 'en' },
    nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: m === 'en' ? 'simple' : m === 'iast' ? 'iast' : 'devanagari' },
  })
  // Chennai 2000 has the Moon's nīcabhaṅga (its participants include the grahas that cancel the debilitation); the e2e
  // chart has the Moon–Mercury Rāja yoga, the pair shot 42's Flags line wrote in short forms.
  const nbMo = itemOf(chartOf('gaja2000'), 'neechabhanga:Mo')
  const rajaMoMe = itemOf(chartOf('e2e1980'), 'raja:Mo-Me')
  const WORDS: Readonly<Record<LabelMode, readonly [string, string]>> = {
    en: ['Nīcabhaṅga Mo', 'Rāja Mo–Me'],
    iast: ['Nīcabhaṅga Mo', 'Rāja Mo–Me'],
    hi: ['नीचभङ्ग चन्द्र', 'राज चन्द्र–बुध'],
  }
  const text = (html: string): string => html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&')
  const render = async (label: Y.InstanceLabel, m: LabelMode): Promise<string> => {
    const { InstanceName } = (await import(/* @vite-ignore */ YOGAS_VIEW)) as { InstanceName: (p: { label: Y.InstanceLabel }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: displayOf(m) }, children: createElement(InstanceName, { label }) }))
  }

  it('names a Nīcabhaṅga by its debilitated graha and a Rāja by its pair, in each label mode’s script and graha form', () => {
    for (const m of MODES) {
      const d = displayOf(m)
      expect(labelModeOf(d), m).toBe(m)
      const [nb, rj] = [Y.instanceLabel(nbMo, m), Y.instanceLabel(rajaMoMe, m)]
      expect(nbMo.participants.length, 'the nīcabhaṅga’s participants include its cancelling grahas').toBeGreaterThan(1)
      expect(nb.grahas, m).toEqual(['Mo'])
      expect(rj.grahas, m).toEqual(['Mo', 'Me'])
      expect([nb.name.script, rj.name.script], m).toEqual(m === 'hi' ? ['hi', 'hi'] : ['iast', 'iast'])
      expect([Y.instanceText(nb, m, d), Y.instanceText(rj, m, d)], m).toEqual(WORDS[m])
    }
  })

  it('the list row writes exactly those words (InstanceName, GrahaShort under the label mode in force)', async () => {
    for (const m of MODES)
      for (const it of [nbMo, rajaMoMe]) {
        const l = Y.instanceLabel(it, m)
        const html = await render(l, m)
        expect(text(html), `${it.key} ${m}`).toBe(Y.instanceText(l, m, displayOf(m)))
        // the name's run is tagged in its script
        expect(html, `${it.key} ${m}`).toContain(`lang="${m === 'hi' ? 'sa-Deva' : 'sa-Latn'}"`)
      }
  })

  it('the Flags line’s data names each counted instance with the formatter’s grahas, on every chart', () => {
    let n = 0
    for (const { chart } of charts) {
      const flags = flagYogas(chart)
      if (flags === null) continue
      const counted = chart.yogas!.yogas.filter(yogaCounted)
      for (const it of counted) {
        const fam = flags.find((f) => f.id === it.id)
        expect(fam, it.key).toBeDefined()
        expect(fam!.instances, it.key).toContainEqual(Y.instanceLabel(it, 'en').grahas)
        n += 1
      }
    }
    expect(n).toBeGreaterThan(0)
  })

  it('marks an instance unverified exactly when the engine flags it', () => {
    for (const { item: it } of allItems()) expect(Y.instanceLabel(it, 'en').unverified, it.key).toBe(it.flags.some((f) => f.startsWith('unverified:')))
    expect(Y.instanceLabel(nbMo, 'en').unverified).toBe(nbMo.flags.length > 0)
    expect(Y.instanceLabel({ id: 'no.such', key: 'no.such', flags: [] }, 'hi').name).toEqual({ text: Y.UNNAMED, script: 'en' })
  })
})

describe('ordinals inside a sentence (S2 §6.6)', () => {
  it('keep their case under Devanagari numerals: "in the second from", the run as the view writes it', () => {
    expect(Y.partPlain({ o: 2 }, 'devanagari')).toBe('second')
    expect(Y.partPlain({ o: 2, cap: true }, 'devanagari')).toBe('Second')
    expect(Y.partPlain({ o: 12 }, 'latin')).toBe('12th')
    const sunapha = SYNTHETIC.find((x) => x.id === 'sunapha')!
    expect(Y.rulePhrase(sunapha)!.map((x) => Y.partPlain(x, 'devanagari')).join('')).toBe('A tārāgraha in the second from the Moon, none in the twelfth')
  })
})

describe('values the working Lagna decides (an unknown birth time; yogas §1.2, §2, §4)', () => {
  it('by the fact key: a count from the Lagna and a house lordship read it; a count from a graha, a sign or a dignity does not', () => {
    for (const k of ['houseFrom(Ju,La)', 'houseFrom(Ve,La)', 'grahasIn(10,La,ALL)', 'grahasInKendra(La,TARA)', 'grahasInKendra(La,SEVEN_NOT_MO)', 'lordOf(6)', 'lordOf(12)', 'housesRuled(Ma)', 'houseFrom(none,La)']) expect(Y.readsLagna(k), k).toBe(true)
    for (const k of ['houseFrom(Ju,Mo)', 'houseFrom(Mo,Ju)', 'houseFrom(none,Mo)', 'grahasIn(10,Mo,ALL)', 'grahasIn(2,Su,TARA)', 'dignity(Ju)', 'combust(Ju)', 'nature(Me)', 'd9Sign(Su)', 'exchange(Ma,Ve)', 'sameSign(Mo,Ma)', 'mutualFullAspect(Ma,Ve)', 'fullAspect(Ve,Su)', 'beneficsConjunct(Ju)', 'beneficsFullAspect(Ju)', 'not a key', ''])
      expect(Y.readsLagna(k), k).toBe(false)
    // a value it has: `houseFrom(none,La)` has none at any Lagna (yogas §2), so its "—" is not the working Lagna's
    expect(Y.valueReadsLagna({ factKey: 'houseFrom(none,La)', value: null })).toBe(false)
    expect(Y.valueReadsLagna({ factKey: 'houseFrom(Sa,La)', value: 10 })).toBe(true)
    expect(Y.valueReadsLagna({ factKey: 'grahasIn(10,La,ALL)', value: [] })).toBe(true)
    expect(Y.valueReadsLagna({ factKey: 'housesRuled(Ma)', value: [1, 6] })).toBe(true)
    expect(Y.valueReadsLagna({ factKey: 'grahasIn(10,Mo,ALL)', value: ['Ve'] })).toBe(false)
  })

  // Ruling W8 (QA S2-q1/44: Amala's "10th from the Lagna" Value dotted, its "fails" plain): a result the working Lagna
  // decides is marked as its Value is; a lordship's "passes" holds at every Lagna (yogas §3.12, §3.14: "always") and is
  // never marked, though its value is.
  it('results the working Lagna decides: a count from the Lagna with a value; never a lordship, never a count from a graha', () => {
    expect(Y.passReadsLagna({ factKey: 'grahasIn(10,La,ALL)', value: ['Su', 'Ma', 'Me', 'Ve'] })).toBe(true)
    expect(Y.passReadsLagna({ factKey: 'grahasIn(10,La,ALL)', value: [] })).toBe(true)
    expect(Y.passReadsLagna({ factKey: 'houseFrom(Ju,La)', value: 6 })).toBe(true)
    expect(Y.passReadsLagna({ factKey: 'grahasInKendra(La,TARA)', value: ['Ma'] })).toBe(true)
    expect(Y.passReadsLagna({ factKey: 'houseFrom(none,La)', value: null })).toBe(false)
    for (const [factKey, value] of [
      ['lordOf(6)', 'Ma'],
      ['housesRuled(Ma)', [1, 6]],
      ['grahasIn(10,Mo,ALL)', ['Ju']],
      ['houseFrom(Ju,Mo)', 10],
      ['sameSign(Su,Ma)', true],
      ['dignity(Ju)', 'neutral'],
    ] as const)
      expect(Y.passReadsLagna({ factKey, value: value as YogaCondition['value'] }), factKey).toBe(false)
    // the engine bears both halves out on every chart: a lordship row always passes, and a dotted result always stands
    // beside a dotted Value (never a mark on the result alone)
    let lordships = 0
    let counts = 0
    for (const { item } of allItems()) {
      for (const c of [...item.conditions, ...item.cancellations.flatMap((k) => k.conditions)]) {
        const fk = Y.readFactKey(c.factKey)!
        if (fk.name === 'lordOf' || fk.name === 'housesRuled') {
          lordships += 1
          expect(c.pass, `${item.key} ${c.id}`).toBe(true)
          expect(Y.passReadsLagna(c), `${item.key} ${c.id}`).toBe(false)
        }
        if (Y.passReadsLagna(c)) {
          counts += 1
          expect(Y.valueReadsLagna(c), `${item.key} ${c.id}`).toBe(true)
        }
      }
    }
    expect(lordships).toBeGreaterThan(0)
    expect(counts).toBeGreaterThan(0)
    // Amala on the unknown-time Ananya chart: row A counts from the Lagna (Value and Result marked), row B from the Moon
    const amala = itemOf(chartOf('ananyaUnknown'), 'amala')
    expect(amala.conditions.map((c) => [c.id, Y.valueReadsLagna(c), Y.passReadsLagna(c)])).toEqual([
      ['tenthFromLagna', true, true],
      ['tenthFromMoon', false, false],
    ])
  })

  // The engine decides an unknown-time item's reason by its own `readsLagna` over the rule's facts (yogas/dsl.ts
  // `ruleReadsLagna`, conditions and cancellations): the view's reading of the keys must give the same answer for every
  // item, or a row would be dotted that the engine calls Moon-only (or the reverse).
  it('over 120 generated unknown-time charts (60 dates × both rule variants): an item has a Lagna row exactly when the engine says birth-time-unknown', () => {
    const rnd = mulberry32(0x1a6a)
    const PLACES = [CHENNAI, { name: 'Oslo', lat: 59.9139, lon: 10.7522, elevation: 23, tz: 'Europe/Oslo' }, { name: 'Lima', lat: -12.0464, lon: -77.0428, elevation: 154, tz: 'America/Lima' }]
    const off: string[] = []
    const seen = { lagna: 0, moon: 0, lordshipOnly: 0, cancelOnly: 0, ids: new Set<string>() }
    for (let i = 0; i < 60; i++) {
      const year = 1900 + Math.floor(rnd() * 150)
      const month = 1 + Math.floor(rnd() * 12)
      const day = 1 + Math.floor(rnd() * 28)
      const place = PLACES[Math.floor(rnd() * PLACES.length)]!
      const inp: ChartInput = { name: `gen ${i}`, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone', timeKnown: false }
      for (const s of [DEFAULTS, VARIANTS]) {
        const c = computeChart(inp, s)
        expect(c.indeterminate, `${inp.name}`).toContain('houses')
        for (const it of c.yogas!.yogas) {
          const own = it.conditions.some((x) => Y.readsLagna(x.factKey))
          const cancel = it.cancellations.some((k) => k.conditions.some((x) => Y.readsLagna(x.factKey)))
          const want = it.applicabilityReason === 'birth-time-unknown'
          if (own || cancel) seen.ids.add(it.id)
          if (want) seen.lagna += 1
          else seen.moon += 1
          if (want && !own) seen.cancelOnly += 1
          if (want && own && it.conditions.every((x) => !Y.readFactKey(x.factKey)?.args.includes('La'))) seen.lordshipOnly += 1
          if (own || cancel) {
            if (!want) off.push(`${year}-${month}-${day} ${place.name} ${it.key} ${it.ruleVariant}: a Lagna row, engine ${it.applicabilityReason}`)
          } else if (want) off.push(`${year}-${month}-${day} ${place.name} ${it.key} ${it.ruleVariant}: no Lagna row, engine ${it.applicabilityReason}`)
        }
      }
    }
    expect(off.slice(0, 8)).toEqual([])
    // the generated charts reach every way an item reads the Lagna: its own rows, a lordship alone (Rāja, Dhana), and a
    // cancellation alone (Kemadruma under bj-13.3); and the Moon-only items
    expect(seen.lagna).toBeGreaterThan(0)
    expect(seen.moon).toBeGreaterThan(0)
    expect(seen.lordshipOnly).toBeGreaterThan(0)
    expect(seen.cancelOnly).toBeGreaterThan(0)
    for (const id of ['raja', 'dhana', 'amala', 'kemadruma', 'gajakesari', 'neechabhanga']) expect(seen.ids.has(id), id).toBe(true)
  })
})

describe('the view draws in the app’s own type stacks (S2 §3; tokens.css, base.css)', () => {
  // Added (Wave 2A close, INT-R requests): the Yogas root put the view face 'Noto Sans Devanagari Figures' (115 %) ahead
  // of base.css in its own --font-ui and --font-display, so its Devanagari numerals drew at another scale than the
  // status bar's and the time bar's. One scale app-wide: base.css's digit faces (117 %), read through tokens.css's
  // stacks, so yogas.css redefines neither stack and declares no face.
  const css = readFileSync(resolve('src/renderer/src/styles/views/yogas.css'), 'utf8')
  it('yogas.css sets no --font-ui or --font-display and declares no @font-face; the root reads var(--font-ui)', () => {
    expect(css.match(/--font-(?:ui|display)\s*:[^;]*/g) ?? []).toEqual([])
    expect(css.includes('@font-face')).toBe(false)
    expect(css.includes('Devanagari Figures')).toBe(false)
    expect(cssDecls(css, '.view-yogas.yo-root')['font-family']).toBe('var(--font-ui)')
  })
})

// Ruling W8 (QA S2-q3/38): under an unknown birth time a yoga whose every fact holds over the birth day is stated plainly.
// The engine decides it per item (yogas §4: `applicable`, `applicabilityReason`; on 1987-08-23 no graha changes sign, so
// Sunaphā is applicable and the Rāja pairs, read from the Lagna, are not); the view follows each item's own fields and
// never the chart's `timeKnown`. Sunaphā's card has no varies tag, reads "Present" and states no unknown-time sentence,
// while its Placed houses (the Lagna's, `houses` indeterminate) stay dotted; an undetermined item keeps its marks. In the
// list each row marks its own outcome (its name dotted exactly when `presenceVaries`), and the group headings stay the
// plain "Present" / "Not present" (QA S2-q1/38: "Present at the working moment" headed Sunaphā, whose card read
// "Present"), the grouping instant said in their title.
describe('unknown birth time: the card and the list follow each item’s own applicability (ruling W8)', () => {
  type El = ReturnType<typeof createElement>
  const YOGAS_VIEW = '../../src/renderer/src/views/Yogas' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  const base = chartOf('ananyaUnknown')
  /** The chart with the items `pick` selects set to `applicable` (with the engine's reason when undetermined). */
  const withApplicability = (pick: (it: YogaResultItem) => boolean, applicable: true | 'undetermined'): ChartResult => {
    const c = structuredClone(base)
    c.yogas!.yogas = c.yogas!.yogas.map((it) => {
      if (!pick(it)) return it
      const { applicabilityReason: _drop, ...rest } = it
      return applicable === true ? { ...rest, applicable } : { ...rest, applicable, applicabilityReason: 'positions-vary-in-window' as const }
    })
    return c
  }
  const render = async (chart: ChartResult, sub: 'list' | 'natures' = 'list'): Promise<string> => {
    const { Yogas } = (await import(/* @vite-ignore */ YOGAS_VIEW)) as { Yogas: (p: { chart: ChartResult; sub?: string; idPrefix: string }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const view = createElement(Yogas, { chart, sub, idPrefix: 't' })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(WorkspaceProvider, { children: view }) }))
  }
  const text = (html: string): string => html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&')
  /** The selected card (the first Present row by default) and its head. */
  const card = (html: string): { key: string; head: string; body: string } => {
    const at = html.indexOf('<section class="panel yo-card"')
    const s = html.slice(at, html.indexOf('</section>', at))
    return { key: /data-yoga="([^"]+)"/.exec(s)?.[1] ?? '', head: s.slice(0, s.indexOf('</header>')), body: s }
  }
  /** The listbox's group headings, in order (the words: the count and its spoken words left out). */
  const headings = (html: string): string[] =>
    [...html.matchAll(/class="yo-gh[^"]*"[^>]*>(.*?)<\/div>/g)].map((m) =>
      text(m[1]!.replace(/<span class="visually-hidden">[^<]*<\/span>/g, ''))
        .replace(/\d+$/, '')
        .trim(),
    )
  /** The headings' titles, in order ('' for none). */
  const headTitles = (html: string): string[] => [...html.matchAll(/<div class="yo-gh"( title="([^"]*)")?>/g)].map((m) => m[2] ?? '')
  /**
   * Each list row's own varies marks: `data-varies`, the dotted name (`.yo-varies` holding the instance), the spoken
   * ", varies with birth time", and whether its title leads with the varies title.
   */
  const rowMarks = (html: string): { key: string; attr: boolean; dotted: boolean; sr: boolean; titled: boolean; name: string }[] =>
    [...html.matchAll(/<div ([^>]*role="option"[^>]*)>(.*?)<\/div>/g)].map((m) => {
      const attrs = m[1]!
      const body = m[2]!
      return {
        key: /data-key="([^"]+)"/.exec(attrs)?.[1] ?? '',
        attr: /data-varies="true"/.test(attrs),
        dotted: /<span class="yo-varies vy"><span class="yo-nm">/.test(body),
        sr: body.includes(`<span class="visually-hidden">${VARIES_SR}</span>`),
        titled: (/ title="([^"]*)"/.exec(attrs)?.[1] ?? '').startsWith(VARIES_TITLE),
        name: text(/<span class="yo-nm">(.*?)<\/span><\/span>(?:<span class="visually-hidden">|<span class="yo-tags">)/.exec(body)?.[1] ?? ''),
      }
    })
  /** The marks every row must carry: all four exactly when the engine says its outcome can vary. */
  const expectRowMarks = (html: string, chart: ChartResult, label: string): number => {
    const got = rowMarks(html)
    expect(got.map((r) => r.key), label).toEqual(Y.listGroups(chart.yogas!.yogas).present.concat(Y.listGroups(chart.yogas!.yogas).absent).map((y) => y.key))
    let n = 0
    for (const r of got) {
      const v = Y.presenceVaries(itemOf(chart, r.key))
      expect([r.attr, r.dotted, r.sr, r.titled], `${label}: ${r.key}`).toEqual([v, v, v, v])
      if (v) n += 1
    }
    return n
  }
  const housesDotted = (body: string): number => body.match(/class="yo-run" data-varies="house"/g)?.length ?? 0

  it('the engine (yogas §4 vectors): Sunaphā present and applicable, the first Present row; the present Rāja pairs undetermined, from the Lagna', () => {
    expect(base.indeterminate).toContain('houses')
    expect(Y.listGroups(base.yogas!.yogas).present[0]?.key).toBe('sunapha')
    const sun = itemOf(base, 'sunapha')
    expect([sun.present, sun.applicable, sun.applicabilityReason]).toEqual([true, true, undefined])
    const raja = base.yogas!.yogas.filter((y) => y.id === 'raja' && y.present)
    expect(raja.length).toBeGreaterThan(0)
    for (const r of raja) expect([r.applicable, r.applicabilityReason], r.key).toEqual(['undetermined', 'birth-time-unknown'])
  })

  it('as computed: Sunaphā has no tag, reads "Present", no unknown-time sentence; its Placed houses stay dotted; its row is plain under the plain "Present" heading, and the undetermined Rāja pairs whose outcome varies are dotted', async () => {
    const html = await render(base)
    const c = card(html)
    expect(c.key).toBe('sunapha')
    expect(c.head).not.toContain('tag varies')
    expect(text(c.head)).toMatch(/Present$/)
    expect(text(c.body)).not.toContain('The birth time is unknown')
    expect(housesDotted(c.body)).toBe(itemOf(base, 'sunapha').participants.length)
    // QA S2-q1/38: the heading over Sunaphā said "Present at the working moment" while its card said "Present"
    expect(headings(html)).toEqual(['Present', 'Not present'])
    expect(headTitles(html)).toEqual([Y.groupHeadTitle(true, true), Y.groupHeadTitle(false, true)])
    const marks = rowMarks(html)
    // the yogas §4.1 vectors: Sunaphā, Amala and Budhāditya decided for the whole birth day; Rāja Su–Ma open
    for (const key of ['sunapha', 'amala', 'budhaditya', 'mahapurusha.ruchaka']) expect(marks.find((r) => r.key === key), key).toMatchObject({ attr: false, dotted: false, sr: false, titled: false })
    expect(marks.find((r) => r.key === 'raja:Su-Ma')).toMatchObject({ attr: true, dotted: true, sr: true, titled: true, name: 'Rāja Su–Ma' })
    const n = expectRowMarks(html, base, 'E2E Ananya')
    expect(n).toBe(base.yogas!.yogas.filter(Y.presenceVaries).length)
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThan(base.yogas!.yogas.length)
  })

  it('Sunaphā undetermined (as on a day the Moon changes sign): the tag, "Present at the working moment" and the sentence', async () => {
    const c = card(await render(withApplicability((it) => it.key === 'sunapha', 'undetermined')))
    expect(c.key).toBe('sunapha')
    expect(c.head).toContain('tag varies')
    expect(text(c.head)).toContain('Present at the working moment')
    expect(text(c.body)).toContain('The birth time is unknown')
  })

  it('each row marks its own outcome and the headings stay plain, whichever items the engine decides', async () => {
    for (const [form, chart] of [
      ['present decided', withApplicability((it) => it.present, true)],
      ['absent decided', withApplicability((it) => !it.present, true)],
      ['Sunaphā open', withApplicability((it) => it.key === 'sunapha', 'undetermined')],
    ] as const) {
      const html = await render(chart)
      expect(headings(html), form).toEqual(['Present', 'Not present'])
      expectRowMarks(html, chart, form)
    }
    // a known birth time: no marks and no heading title
    const known = chartOf('e2e1980')
    const html = await render(known)
    expect(headTitles(html)).toEqual(['', ''])
    expect(expectRowMarks(html, known, 'E2E Chennai 1980')).toBe(0)
  })

  // QA S2-q1 (ruling W8): `undetermined` says that a fact an item reads varies over the birth day, not that its outcome
  // does. On 1987-08-23 Rucaka is absent at every instant (Mars in Leo all day) and Amala present at every instant with
  // Jupiter alone (QA probe, 72 instants), yet both read the Lagna. The engine's presence-level decision (yogas §4.1, S2
  // §12 R14, landed 2026-12-09: `presenceVaries`, `participantsVary`) says so per item; the tag, the status, the
  // sentence, the group heading and the Grahas fact follow it, and each Lagna-read Value and Result stays dotted. The
  // base chart carries the engine's decision, so an open outcome is built here, never taken from the fixture.
  type Decision = Pick<YogaResultItem, 'presenceVaries' | 'participantsVary'>
  /** The chart with only `key`'s item (so its card is the one shown), the engine's own fields overridden by `decision`. */
  const only = (key: string, decision: Decision): ChartResult => {
    const c = structuredClone(base)
    c.yogas!.yogas = c.yogas!.yogas.filter((it) => it.key === key).map((it) => ({ ...it, ...decision }))
    return c
  }
  /** The item without the engine's window fields (an undetermined item the engine has not decided). */
  const undecided = (it: YogaResultItem): YogaResultItem => {
    const { presenceVaries: _p, participantsVary: _v, ...rest } = it
    return rest
  }
  /** The chart with only `key`'s item, without the window fields. */
  const onlyUndecided = (key: string): ChartResult => {
    const c = structuredClone(base)
    c.yogas!.yogas = c.yogas!.yogas.filter((it) => it.key === key).map(undecided)
    return c
  }
  /** A conditions row's Value and Result cells: how many dotted runs each holds. */
  const rowDots = (body: string, cond: string): number[] => {
    const tr = new RegExp(`<tr[^>]*data-cond="${cond}"[^>]*>(.*?)</tr>`).exec(body)?.[1] ?? ''
    return [...tr.matchAll(/<td[^>]*>(.*?)<\/td>/g)].slice(-2).map((m) => m[1]!.match(/class="yo-varies vy"/g)?.length ?? 0)
  }
  const grahasDd = (body: string): string => /<dd class="yo-grahas"[^>]*>.*?<\/dd>/.exec(body)?.[0] ?? ''

  it('the presence-level decision, by the model: only an undetermined item can vary; the participants only where the engine says', () => {
    expect(Y.presenceVaries({ applicable: true })).toBe(false)
    expect(Y.presenceVaries({ applicable: true, presenceVaries: true })).toBe(false)
    expect(Y.presenceVaries({ applicable: 'undetermined' })).toBe(true)
    expect(Y.presenceVaries({ applicable: 'undetermined', presenceVaries: true })).toBe(true)
    expect(Y.presenceVaries({ applicable: 'undetermined', presenceVaries: false })).toBe(false)
    expect(Y.participantsVary({ applicable: true })).toBe(false)
    expect(Y.participantsVary({ applicable: 'undetermined' })).toBe(false)
    expect(Y.participantsVary({ applicable: 'undetermined', presenceVaries: true })).toBe(false)
    expect(Y.participantsVary({ applicable: 'undetermined', presenceVaries: true, participantsVary: true })).toBe(true)
    expect(Y.participantsVary({ applicable: true, participantsVary: true })).toBe(false)
    expect(Y.participantsVary({ applicable: 'undetermined', presenceVaries: false, participantsVary: true })).toBe(true)
    expect(Y.participantsVary({ applicable: 'undetermined', presenceVaries: true, participantsVary: false })).toBe(false)
    // the engine decides both over the window (yogas §4.1 vectors): Rucaka absent and Amala present with [Ju] at every instant
    const ruchaka = itemOf(base, 'mahapurusha.ruchaka')
    expect([ruchaka.present, ruchaka.applicable, ruchaka.applicabilityReason, ruchaka.presenceVaries, ruchaka.participantsVary]).toEqual([false, 'undetermined', 'birth-time-unknown', false, false])
    const amala = itemOf(base, 'amala')
    expect([amala.present, amala.applicable, amala.presenceVaries, amala.participantsVary, amala.participants]).toEqual([true, 'undetermined', false, false, ['Ju']])
    expect(Y.statusText(ruchaka)).toBe('Not present')
    expect(Y.unknownTimeReason(ruchaka)).toBeNull()
    expect(Y.presenceVaries(ruchaka)).toBe(false)
    expect(Y.statusText(amala)).toBe('Present')
    expect(Y.presenceVaries(amala)).toBe(false)
    // an open outcome (the engine's `presenceVaries: true`, as for a chart with no window) and an undecided item: the marks
    for (const open of [{ ...ruchaka, presenceVaries: true }, undecided(ruchaka)]) {
      expect(Y.statusText(open)).toBe('Not present at the working moment')
      expect(Y.unknownTimeReason(open)).toBe('birth-time-unknown')
      expect(Y.presenceVaries(open)).toBe(true)
    }
  })

  it('Rucaka and Amala decided over the window: no tag, "Not present" / "Present", no sentence, the plain heading; Amala\'s row A Value and Result stay dotted', async () => {
    for (const [key, status] of [
      ['mahapurusha.ruchaka', 'Not present'],
      ['amala', 'Present'],
    ] as const) {
      // open: the marks of an outcome that may vary, whether the engine says so (`presenceVaries: true`, with the
      // participants it then also states as varying, yogas §4.1) or leaves the item undecided (no window fields)
      for (const [form, chart] of [
        ['engine open', only(key, { presenceVaries: true, participantsVary: true })],
        ['undecided', onlyUndecided(key)],
      ] as const) {
        const before = await render(chart)
        const b = card(before)
        expect(b.key, form).toBe(key)
        expect(b.head, form).toContain('tag varies')
        expect(text(b.head), form).toMatch(new RegExp(`${status} at the working moment$`))
        expect(text(b.body), form).toContain('this rule reads the Lagna: the yoga is evaluated at the working moment only.')
        // the list: the plain heading over the row, which carries the mark itself (QA S2-q1/38)
        expect(headings(before), form).toEqual([status])
        expect(rowMarks(before), form).toMatchObject([{ key, attr: true, dotted: true, sr: true, titled: true }])
        // the Grahas fact by `participantsVary` alone: the renderer infers nothing from `undetermined` (Amala's Jupiter
        // is the same all day)
        expect(grahasDd(b.body).includes('varies'), form).toBe(form === 'engine open')
        if (key === 'amala') expect([rowDots(b.body, 'tenthFromLagna'), rowDots(b.body, 'tenthFromMoon')], form).toEqual([[1, 1], [0, 0]])
      }
      // as the engine gives it (decided over the window): none of them
      const html = await render(only(key, {}))
      const c = card(html)
      expect(c.key).toBe(key)
      expect(c.head).not.toContain('tag varies')
      expect(text(c.head)).toMatch(new RegExp(`(?<!Not )${status}$`))
      expect(text(c.body)).not.toContain('The birth time is unknown')
      expect(headings(html)).toEqual([status])
      expect(rowMarks(html)).toMatchObject([{ key, attr: false, dotted: false, sr: false, titled: false }])
      expect(grahasDd(c.body)).not.toContain('varies')
      if (key === 'amala') {
        expect(text(grahasDd(c.body))).toContain('Ju')
        expect(rowDots(c.body, 'tenthFromLagna')).toEqual([1, 1])
        expect(rowDots(c.body, 'tenthFromMoon')).toEqual([0, 0])
      }
    }
  })

  it('the Grahas fact is dotted exactly when the engine says the participants can vary, its outcome decided or not', async () => {
    const dotted = (body: string): { btn: number; sr: number } => ({ btn: grahasDd(body).match(/<button[^>]*data-varies="true"/g)?.length ?? 0, sr: grahasDd(body).match(/varies with birth time/g)?.length ?? 0 })
    const sun = itemOf(base, 'sunapha')
    // Sunaphā is applicable (nothing it reads varies): plain
    expect(dotted(card(await render(only('sunapha', {}))).body)).toEqual({ btn: 0, sr: 0 })
    // its outcome decided but its grahas not (a tārāgraha leaving the 2nd on some day): each button dotted and spoken
    const und = structuredClone(base)
    und.yogas!.yogas = [{ ...sun, applicable: 'undetermined', applicabilityReason: 'positions-vary-in-window', presenceVaries: false, participantsVary: true } as YogaResultItem]
    const c = card(await render(und))
    expect(c.head).not.toContain('tag varies')
    expect(dotted(c.body)).toEqual({ btn: sun.participants.length, sr: sun.participants.length })
    // an absent item that forms at another instant: the empty value (ruling W15: "—" seen, "none" spoken; it read the word
    // "none" beside the card's "—" Placed and Functional) keeps the varies mark, titled, and its spoken words follow
    // inside it (the "—" is the shared mark itself, so beside other marks of one run it stands at their depth, W18; the
    // spoken words stay in that one element, so the dd's empty value is one item on one line, e2e `ddLineStarts`)
    const r = card(await render(only('mahapurusha.ruchaka', { presenceVaries: true, participantsVary: true }))).body
    expect(grahasDd(r)).toContain(`<span class="t3 yo-varies vy" title="${VARIES_TITLE}"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span><span class="visually-hidden">${VARIES_SR}</span></span>`)
    expect(text(grahasDd(r))).toBe('—none, varies with birth time')
    const plain = grahasDd(card(await render(only('mahapurusha.ruchaka', { presenceVaries: true }))).body)
    expect(dotted(plain)).toEqual({ btn: 0, sr: 0 })
    expect(plain).toContain('<span class="t3"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>')
  })

  // QA S2-q1 (ruling W8): the Derivation card stated plain the facts the natures table above it dots ("Houses 1st trikoṇa
  // · 6th …", "Shown Neutral · BPHS 34.36"). Each run the working Lagna decides is dotted by its engine key.
  // Changed for ruling W14 (QA S2-q1/49): the BPHS 34 table row, the Shown row's ref and its conflict tag are the working
  // Lagna's too (each Lagna has its own verse), and dotted; they were left plain under the head's tag.
  // Changed for W18 (the gate's css-scope test; QA S2-q3 52): the conflict tag's word was a `.yo-varies` inside the frame,
  // dotted by a 2 px rule of this view's own; the tag itself is now the mark (`tag vy`), its word drawn by base.css's one
  // rule for a marked tag, so a row's marks are its dotted runs and its marked frames. The tag's word is `aria-hidden` and
  // spoken from a visually hidden copy, so the row's seen text leaves the hidden copies out; the row's one ", varies with
  // birth time" follows the tag, the row's last word.
  it('the Derivation card dots what the Lagna decides (houses, derived rule, the verse, verdicts, flags, the conflict tag)', async () => {
    const deriv = (html: string): string => {
      const at = html.indexOf('<section class="panel fn-deriv"')
      return html.slice(at, html.indexOf('</section>', at))
    }
    const MARK = /class="(?:yo-varies|tag|tag [^"]*|badge [^"]*) vy"/g
    const seen = (h: string): string => text(h.replace(/<span class="visually-hidden">[^<]*<\/span>/g, ''))
    const rows = (sec: string): Record<string, { dt: number; dd: number; sr: number; text: string }> =>
      Object.fromEntries(
        [...sec.matchAll(/<dt>(.*?)<\/dt><dd data-row="([^"]+)"[^>]*>(.*?)<\/dd>/g)].map((m) => [
          m[2]!,
          { dt: m[1]!.match(MARK)?.length ?? 0, dd: m[3]!.match(MARK)?.length ?? 0, sr: m[3]!.match(/varies with birth time/g)?.length ?? 0, text: seen(m[3]!) },
        ]),
      )
    expect(base.indeterminate).toEqual(expect.arrayContaining(['houses', 'functional', 'lagna']))
    const fn = base.functional!
    const lord = Y.lagnaLord(fn.byPlanet)!
    const d = Y.derivation(fn.byPlanet[lord]!, fn.lagnaSign, lord, 'latin')
    const got = rows(deriv(await render(base, 'natures')))
    expect(Object.keys(got)).toEqual(d.rows.map((r) => r.key))
    for (const r of d.rows) {
      const g = got[r.key]!
      // every run read from a key, and the conflict tag's word (one spoken ", varies with birth time" a row)
      const runs = r.runs.filter((x) => x.reads !== undefined).length
      const want = runs + (r.conflict ? 1 : 0)
      expect([g.dd, g.sr, g.dt], r.key).toEqual([want, runs > 0 ? 1 : 0, r.flag ? 1 : 0])
      expect(g.text.replace(Y.CONFLICT_TEXT, ''), r.key).toBe(r.dd)
    }
    const shown = d.rows.find((r) => r.key === 'shown')!
    const table = d.rows.find((r) => r.key === 'table')!
    expect([got.houses!.dd, got.table!.dd, got.shown!.dd]).toEqual([fn.byPlanet[lord]!.housesRuled.length, table.runs.length, 2 + (shown.conflict ? 1 : 0)])
    // the Scorpio Lagna's Mars (E2E Ananya): BPHS 34.36 grades him Neutral, the derivation Auspicious; the conflict tag dotted
    expect([fn.lagnaSign, lord, shown.conflict, table.dd]).toEqual([7, 'Ma', true, 'BPHS 34.36 · Graded in the verse · Neutral'])
    expect(deriv(await render(base, 'natures'))).toContain(
      `<span class="tag vy" data-varies="true" title="${VARIES_TITLE}"><span aria-hidden="true">${Y.CONFLICT_TEXT}</span><span class="visually-hidden">${Y.CONFLICT_TEXT}</span></span><span class="visually-hidden">${VARIES_SR}</span></dd>`,
    )
    // no mark of this view's own inside a frame: the frame is the mark (W18)
    expect(deriv(await render(base, 'natures'))).not.toMatch(/class="(?:tag|badge)[^"]*"[^>]*>(?:(?!<\/span>).)*yo-varies/)
    // a known birth time marks nothing
    const known = rows(deriv(await render(chartOf('e2e1980'), 'natures')))
    expect(Object.values(known).every((g) => g.dt + g.dd + g.sr === 0)).toBe(true)
  })
})

// Ruling W14 (QA S2-q1): "varies" is decided per shown fact. A fact that restates one the engine says can change over the
// birth day is marked where it is shown, never left plain under a card-wide tag, and the list head carries no card-wide
// tag over rows decided for the whole day. Hand-worked from the engine's own fields on E2E Ananya (1987-08-23, time
// unknown; yogas §4.1 vectors): `raja:Su-Ma` and the three Viparītas have `participantsVary: true`, Amala `false`; the
// chart's `houses`, `lagna` and `functional` are indeterminate; 7 of the 37 items' outcomes can vary.
describe('unknown birth time: each shown fact marks itself (ruling W14)', () => {
  type El = ReturnType<typeof createElement>
  const YOGAS_VIEW = '../../src/renderer/src/views/Yogas' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  const base = chartOf('ananyaUnknown')
  const render = async (chart: ChartResult, sub: 'list' | 'natures' = 'list'): Promise<string> => {
    const { Yogas } = (await import(/* @vite-ignore */ YOGAS_VIEW)) as { Yogas: (p: { chart: ChartResult; sub?: string; idPrefix: string }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const view = createElement(Yogas, { chart, sub, idPrefix: 't' })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(WorkspaceProvider, { children: view }) }))
  }
  const text = (html: string): string => html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&')
  const SR = `<span class="visually-hidden">${VARIES_SR}</span>`
  const DOT = 'class="yo-varies vy"'
  /** The element of `tag` that opens at `at`, whole (its nested elements of the same tag counted). */
  const outerAt = (html: string, at: number, tag = 'span'): string => {
    const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g')
    re.lastIndex = at
    let depth = 0
    for (let m = re.exec(html); m; m = re.exec(html)) {
      depth += m[0] === `</${tag}>` ? -1 : 1
      if (depth === 0) return html.slice(at, m.index + m[0].length)
    }
    return html.slice(at)
  }
  /** Every element of the markup that opens with `open`, whole. */
  const every = (html: string, open: string, tag = 'span'): string[] => {
    const out: string[] = []
    for (let at = html.indexOf(open); at >= 0; at = html.indexOf(open, at + 1)) out.push(outerAt(html, at, tag))
    return out
  }
  const count = (html: string, s: string): number => html.split(s).length - 1
  /** The conditions card of the chart holding only `key`'s item. */
  const cardOf = async (chart: ChartResult, key: string): Promise<string> => {
    const c = structuredClone(chart)
    c.yogas!.yogas = c.yogas!.yogas.filter((it) => it.key === key)
    const html = await render(c)
    return outerAt(html, html.indexOf('<section class="panel yo-card"'), 'section')
  }
  const dd = (card: string, cls: string): string => outerAt(card, card.indexOf(`<dd class="${cls}"`), 'dd')
  /** A fact's runs: their `data-varies`, title, dotted marks, spoken words, and whether the graha leads as a mark. */
  const runsOf = (ddHtml: string): { varies: string; title: string; dots: number; sr: number; grahaDotted: boolean; text: string }[] =>
    every(ddHtml, '<span class="yo-run"').map((r) => {
      const open = r.slice(0, r.indexOf('>') + 1)
      return {
        varies: /data-varies="([^"]*)"/.exec(open)?.[1] ?? '',
        title: /title="([^"]*)"/.exec(open)?.[1] ?? '',
        dots: count(r, 'yo-varies vy'),
        sr: count(r, SR),
        grahaDotted: r.slice(open.length).startsWith(`<span ${DOT}>`),
        text: text(r.replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, '')),
      }
    })

  it('the engine fields the vectors rest on (yogas §4.1)', () => {
    expect(base.indeterminate).toEqual(expect.arrayContaining(['houses', 'lagna', 'functional']))
    const at = (k: string): YogaResultItem => itemOf(base, k)
    expect([at('raja:Su-Ma').present, at('raja:Su-Ma').participants, Y.participantsVary(at('raja:Su-Ma'))]).toEqual([true, ['Su', 'Ma'], true])
    for (const k of ['viparita.harsha', 'viparita.sarala', 'viparita.vimala']) expect([at(k).present, Y.participantsVary(at(k)), Y.presenceVaries(at(k))], k).toEqual([false, true, true])
    expect([at('amala').participants, Y.participantsVary(at('amala'))]).toEqual([['Ju'], false])
  })

  // QA S2-q1/45, /56: Grahas was dotted while Placed and Functional, which restate the same participants, stayed plain.
  it('Placed and Functional mark each participant (or the empty value) exactly when Grahas does', async () => {
    // Rāja Su–Ma: each run's graha leads as a mark, beside the house (Placed) and the verdict (Functional); one title and
    // one spoken ", varies with birth time" a run
    const raja = await cardOf(base, 'raja:Su-Ma')
    const placed = runsOf(dd(raja, 'yo-placed'))
    expect(placed.map((r) => [r.varies, r.grahaDotted, r.dots, r.sr, r.title.startsWith(`${VARIES_TITLE} `)])).toEqual([
      ['graha house', true, 2, 1, true],
      ['graha house', true, 2, 1, true],
    ])
    expect(placed.map((r) => r.text)).toEqual(['Su Le 10th', 'Ma Le 10th'])
    const fnRuns = runsOf(dd(raja, 'yo-fn'))
    expect(fnRuns.map((r) => [r.varies, r.grahaDotted, r.dots, r.sr, r.title])).toEqual([
      ['graha verdict', true, 2, 1, VARIES_TITLE],
      ['graha verdict', true, 2, 1, VARIES_TITLE],
    ])
    expect(fnRuns.map((r) => r.text)).toEqual(['Su Auspicious', 'Ma Neutral'])
    // Amala: Jupiter all day (participantsVary false): the graha plain, its house and verdict dotted by their own keys
    const amala = await cardOf(base, 'amala')
    expect(runsOf(dd(amala, 'yo-placed')).map((r) => [r.varies, r.grahaDotted, r.dots, r.sr])).toEqual([['house', false, 1, 1]])
    expect(runsOf(dd(amala, 'yo-fn')).map((r) => [r.varies, r.grahaDotted, r.dots, r.sr])).toEqual([['verdict', false, 1, 1]])
    // Harṣa, absent now and present at other Lagnas: Grahas, Placed and Functional the one varying empty value, spoken
    // "none, varies with birth time"
    const harsha = await cardOf(base, 'viparita.harsha')
    for (const cls of ['yo-grahas', 'yo-placed', 'yo-fn']) {
      const d = dd(harsha, cls)
      expect([count(d, 'class="t3 yo-varies vy"'), count(d, SR), text(d.replace(/<span aria-hidden="true">—<\/span>/g, ''))], cls).toEqual([1, 1, `none${VARIES_SR}`])
    }
    // a known birth time marks nothing
    const known = chartOf('e2e1980')
    const kr = known.yogas!.yogas.find((y) => y.present && y.participants.length > 1)!
    const kc = await cardOf(known, kr.key)
    expect([...runsOf(dd(kc, 'yo-placed')), ...runsOf(dd(kc, 'yo-fn'))].every((r) => r.varies === '' && r.dots === 0 && r.sr === 0)).toBe(true)
  })

  // QA S2-q1/45: "Ma in the 6th, 8th or 12th" plain directly under row A's dotted Value "Ma" (the 6th lord).
  it('a Viparīta label names the lord it reads from the Lagna as a run read from the Lagna, drawn as that Value', async () => {
    for (const k of ['viparita.harsha', 'viparita.sarala', 'viparita.vimala']) {
      const it = itemOf(base, k)
      const lord = it.conditions.find((c) => c.id === 'lord')!
      const c = it.conditions.find((x) => x.id === 'lordInDusthana')!
      expect(Y.conditionLabel(it, c)!.parts[0], k).toEqual({ g: lord.value, lagna: true })
      expect(Y.plainText(Y.conditionLabel(it, c)!.parts), k).toBe(`${Y.grahaPlain(lord.value as PlanetId)} in the 6th, 8th or 12th`.replace(/^the /, 'The '))
      const card = await cardOf(base, k)
      const row = outerAt(card, card.indexOf(`<tr data-cond="lordInDusthana"`), 'tr')
      const lbl = outerAt(row, row.indexOf('<td class="yo-lbl"'), 'td')
      expect(lbl.slice(0, lbl.indexOf('>') + 1), k).toBe(`<td class="yo-lbl" data-varies="lagna" title="${VARIES_TITLE}">`)
      expect([count(lbl, 'class="yo-varies vy" data-varies="lagna"'), count(lbl, SR)], k).toEqual([1, 1])
      // row A's Value states the same graha, dotted by the same key
      const rowA = outerAt(card, card.indexOf(`<tr data-cond="lord"`), 'tr')
      expect(count(rowA, 'data-varies="lagna"'), k).toBe(1)
      // its other label, "Lord of the 6th", reads nothing from the Lagna
      expect(rowA, k).not.toContain('<td class="yo-lbl" data-varies')
    }
    // a known birth time: the same run plain
    const known = chartOf('e2e1980')
    const v = known.yogas!.yogas.find((y) => y.id.startsWith('viparita.'))!
    const kc = await cardOf(known, v.key)
    const kl = outerAt(kc, kc.indexOf('<tr data-cond="lordInDusthana"'), 'tr')
    expect([kl.includes('data-varies'), kl.includes(VARIES_SR)]).toEqual([false, false])
  })

  // QA S2-q1/48: "Present 7" and "Not present 30" plain while 7 rows under them can change group; the list head's
  // card-wide tag stood over 30 rows the engine decides for the whole day.
  it('the list head writes "not counted" as the shared varies mark and no tag; the group counts are marked when a row can change group', async () => {
    const listHead = (html: string): string => {
      const at = html.indexOf('<section class="panel yo-list"')
      return outerAt(html, html.indexOf('<header', at), 'header')
    }
    const counts = (html: string): string[] => every(html, '<span class="n"')
    const html = await render(base)
    const head = listHead(html)
    expect(head).not.toContain('tag varies')
    expect(head).toContain(`<span class="yo-varies vy" title="${Y.NOT_COUNTED_TITLE} ${Y.COUNT_TITLE}">not counted</span>${SR}`)
    expect(Y.groupCountsVary(base.yogas!.presentCount, base.yogas!.yogas)).toBe(true)
    const g = Y.listGroups(base.yogas!.yogas)
    expect(counts(html)).toEqual([g.present, g.absent].map((x) => `<span class="n" data-varies="true"><span ${DOT} title="${VARIES_TITLE}">${x.length}</span>${SR}</span>`))
    expect([g.present.length, g.absent.length, base.yogas!.yogas.filter(Y.presenceVaries).length]).toEqual([7, 30, 7])
    // every outcome decided over the day: the groups cannot change, so their counts are plain ("not counted" stays the
    // engine's mark: a cancellation may still change what is counted)
    const decided = structuredClone(base)
    decided.yogas!.yogas = decided.yogas!.yogas.map((it) => (it.applicable === 'undetermined' ? { ...it, presenceVaries: false, participantsVary: false } : it))
    const dh = await render(decided)
    expect(counts(dh)).toEqual([g.present, g.absent].map((x) => `<span class="n">${x.length}</span>`))
    expect(listHead(dh)).toContain('>not counted</span>')
    // a known birth time: the engine's count, plain, and plain group counts
    const known = chartOf('e2e1980')
    const kh = await render(known)
    expect(listHead(kh)).not.toContain('vy')
    expect(text(listHead(kh))).toContain(`${known.yogas!.presentCount} counted`)
    expect(counts(kh).every((c) => !c.includes('vy'))).toBe(true)
  })

  // QA w2r residue (YogaOption tags): the list row's `cancelled` tag was always the plain tag, while whether a listed
  // cancellation applies is part of the outcome the engine decides over the day (yogas §4.1). Kemadruma under `bj-13.3`
  // on Chennai 1987-04-07 is cancelled at the working moment by `kendraFromLagna` alone, and the Lagna decides it: at
  // 07:00, 14:00 and 20:00 of that day it is present with no cancellation in force (counted), at 02:00 absent. On
  // 1987-04-11 `kendraFromMoon` cancels it all day (decided). Under the default `bphs-37.11` Kemadruma also reads the
  // kendras from the Lagna, so on 1987-01-13 the tag stands at some instants only. The tag is marked on its frame with
  // the row (rulings W14, W16, W18), spoken once by the row's own ", varies with birth time"; `minor` stays plain.
  it('the cancelled tag is marked on its frame exactly when the row’s outcome can vary; minor stays plain', async () => {
    const BJ = mergeCalcSettings({ yogas: { kemadruma: 'bj-13.3' } })
    const at = (y: number, m: number, d: number, hour: number, unknown: boolean, settings = BJ): ChartResult => computeChart(input(`Chennai ${y}-${m}-${d}`, y, m, d, hour, 0, !unknown), settings)
    const kem = (c: ChartResult): YogaResultItem => itemOf(c, 'kemadruma')
    const applying = (it: YogaResultItem): string[] => it.cancellations.filter((x) => x.applies).map((x) => x.ruleId)
    // the engine's facts the cases rest on (yogas §3.6, §4.1)
    const open = at(1987, 4, 7, 12, true)
    expect([kem(open).present, kem(open).applicable, kem(open).applicabilityReason, kem(open).presenceVaries, applying(kem(open))]).toEqual([true, 'undetermined', 'birth-time-unknown', true, ['kemadruma.cancel.kendraFromLagna']])
    for (const h of [7, 14, 20]) expect([kem(at(1987, 4, 7, h, false)).present, Y.cancelled(kem(at(1987, 4, 7, h, false)))], `1987-04-07 ${h}:00`).toEqual([true, false])
    expect(kem(at(1987, 4, 7, 2, false)).present).toBe(false)
    const decided = at(1987, 4, 11, 12, true)
    expect([kem(decided).present, kem(decided).applicable, kem(decided).presenceVaries, applying(kem(decided))]).toEqual([true, 'undetermined', false, ['kemadruma.cancel.kendraFromLagna', 'kemadruma.cancel.kendraFromMoon']])
    const deflt = at(1987, 1, 13, 12, true, DEFAULTS)
    expect([kem(deflt).ruleVariant, kem(deflt).present, kem(deflt).presenceVaries, applying(kem(deflt))]).toEqual(['bphs-37.11', true, true, ['kemadruma.cancel.kendraFromMoon']])

    /** The list row of `key`: its opening tag's attributes, its body, and its tags cell. */
    const row = (html: string, key: string): { attrs: string; body: string; tags: string } => {
      const m = [...html.matchAll(/<div ([^>]*role="option"[^>]*)>(.*?)<\/div>/g)].find((x) => x[1]!.includes(`data-key="${key}"`))
      const body = m?.[2] ?? ''
      return { attrs: m?.[1] ?? '', body, tags: outerAt(body, body.indexOf('<span class="yo-tags"')) }
    }
    const MARKED = `<span class="yo-tags"><span class="tag vy" data-varies="true" title="${VARIES_TITLE}"><span aria-hidden="true">cancelled</span><span class="visually-hidden">cancelled</span></span></span>`
    const PLAIN = '<span class="yo-tags"><span class="tag">cancelled</span></span>'
    for (const [label, chart, want] of [
      ['1987-04-07 bj-13.3 (kendraFromLagna alone)', open, MARKED],
      ['1987-01-13 bphs-37.11', deflt, MARKED],
      ['1987-04-11 bj-13.3 (kendraFromMoon all day)', decided, PLAIN],
      ['E2E Gajakesarī 2000 (known time)', chartOf('gaja2000'), PLAIN],
    ] as const) {
      expect(Y.cancelled(kem(chart)), label).toBe(true)
      const r = row(await render(chart), 'kemadruma')
      const v = Y.presenceVaries(kem(chart))
      expect(r.tags, label).toBe(want)
      // the row speaks ", varies with birth time" once, after its name; the tag speaks its word alone
      expect([/data-varies="true"/.test(r.attrs), count(r.body, SR)], label).toEqual(v ? [true, 1] : [false, 0])
    }
    // the issue's fixture: present, undetermined, `presenceVaries: true`, one applying cancellation; then decided
    const item = kem(open)
    const fixture = (pv: boolean): ChartResult => {
      const c = structuredClone(open)
      c.yogas!.yogas = c.yogas!.yogas.map((it) => (it.key === 'kemadruma' ? { ...it, presenceVaries: pv } : it))
      return c
    }
    expect(item.cancellations.filter((x) => x.applies).length).toBe(1)
    expect(row(await render(fixture(true)), 'kemadruma').tags).toBe(MARKED)
    expect(row(await render(fixture(false)), 'kemadruma').tags).toBe(PLAIN)
    // `minor` is fixed by the yoga's id (Budhāditya, yogas §3.11): plain on a row whose outcome can vary
    const bud = structuredClone(base)
    bud.yogas!.yogas = bud.yogas!.yogas.map((it) => (it.key === 'budhaditya' ? { ...it, applicable: 'undetermined' as const, applicabilityReason: 'positions-vary-in-window' as const, presenceVaries: true } : it))
    const br = row(await render(bud), 'budhaditya')
    expect([itemOf(bud, 'budhaditya').minor, /data-varies="true"/.test(br.attrs), br.tags]).toEqual([true, true, '<span class="yo-tags"><span class="tag">minor</span></span>'])
  })

  // QA S2-q1/49: the by-verdict lists, the natures table's Source and Notes and the Derivation's verse were plain under
  // the cards' tags while the table dotted the same verdicts and flags.
  it('the natures page: by-verdict lists, Source and Notes marked; Not classified and the nodes plain; Source plain where its word cannot change', async () => {
    const html = await render(base, 'natures')
    const verdict = outerAt(html, html.indexOf('<section class="panel fn-verdict"'), 'section')
    const rows = every(verdict, '<dd data-row=', 'dd')
    expect(rows.length).toBe(Y.VERDICTS.length + Y.FLAG_ORDER.length + 1)
    for (const r of rows) {
      const key = /data-row="([^"]+)"/.exec(r)![1]!
      const btns = every(r, '<button', 'button')
      if (key === 'nodes') {
        expect([r.includes('data-varies'), r.includes('vy'), btns.length], key).toEqual([false, false, 2])
        continue
      }
      expect(r.startsWith(`<dd data-row="${key}" data-varies="true"`), key).toBe(true)
      if (btns.length) for (const b of btns) expect([b.includes('data-varies="true"'), b.includes(`title="${VARIES_TITLE} `), count(b, SR)], `${key} ${b.slice(0, 40)}`).toEqual([true, true, 1])
      else expect(count(r, 'class="t3 yo-varies vy"'), key).toBe(1)
    }
    const table = outerAt(html, html.indexOf('<section class="panel fn-table"'), 'section')
    for (const p of PLANET_IDS) {
      const tr = outerAt(table, table.indexOf(`<tr data-graha="${p}"`), 'tr')
      const src = outerAt(tr, tr.indexOf('<td class="fn-src"'), 'td')
      const notes = outerAt(tr, tr.indexOf('<td class="fn-notes'), 'td')
      const rec = base.functional!.byPlanet[p]
      if (!rec) {
        expect([src.includes('vy'), notes.includes('vy')], p).toEqual([false, false])
        continue
      }
      // Source: the verse the working Lagna cites, dotted and spoken once
      expect([src.includes('data-varies="true"'), count(src, DOT), count(src, SR), text(src.replace(SR, ''))], p).toEqual([true, 1, 1, Y.refShown(rec.ref, 'latin').short])
      // Notes: each tag marked on its frame (W18: base.css's one rule for a marked tag or badge draws its word's rule; no
      // `.yo-varies` of this view's own inside it), spoken once a tag. Changed for W18 (the gate's css-scope test, QA
      // S2-q3 52): the word was a `.yo-varies` inside the frame, dotted by a 2 px rule of yogas.css's own.
      const tags = Number(rec.conflict) + Number(rec.trace.some((l) => l.startsWith('disputed '))) + Number(rec.trace.some((l) => l.startsWith('qualified ')))
      expect([count(notes, ' vy" data-varies="true"'), count(notes, 'yo-varies'), count(notes, VARIES_SR)], p).toEqual([tags, 0, tags])
      // Flags: each chip marked on its frame, its word (the flag's IAST name, `sa-Latn` on the drawn word itself, where
      // base.css reads a Devanagari word's depth) `aria-hidden` and spoken from a visually hidden copy, then ", varies
      // with birth time"; the chip's title led by the varies title
      const flags = outerAt(tr, tr.indexOf('<td class="fn-flags'), 'td')
      const on = Y.FLAG_ORDER.filter((f) => rec.flags[f])
      expect([count(flags, 'class="tag vy"'), count(flags, 'yo-varies'), count(flags, VARIES_SR)], p).toEqual([on.length, 0, on.length])
      for (const f of on) {
        const chip = outerAt(flags, flags.indexOf(`<span class="tag vy" data-flag="${f}"`))
        const name = Y.FLAG_NAMES[f]
        expect([chip.startsWith(`<span class="tag vy" data-flag="${f}" data-varies="true" title="${VARIES_TITLE} `), chip.endsWith(`"><span aria-hidden="true" lang="sa-Latn">${name}</span><span class="visually-hidden"><span lang="sa-Latn">${name}</span>${VARIES_SR}</span></span>`)], `${p} ${f}`).toEqual([true, true])
      }
    }
    // Mars (Scorpio Lagna, its lord): differs, marked (shot 49)
    const ma = outerAt(table, table.indexOf('<tr data-graha="Ma"'), 'tr')
    expect(ma).toContain(`<span class="tag fn-differs vy" data-varies="true" title="${VARIES_TITLE} ${Y.CONFLICT_TEXT}"><span aria-hidden="true">differs</span><span class="visually-hidden">${Y.CONFLICT_TEXT}${VARIES_SR}</span></span>`)
    // the Sun (BPHS 34.35 names him only with the Moon): differs and Disputed, the badge marked on the shared Badge's frame
    const su = outerAt(table, table.indexOf('<tr data-graha="Su"'), 'tr')
    expect(su).toContain(`<span class="badge badge-disputed vy" data-varies="true" title="${VARIES_TITLE}"><span aria-hidden="true">Disputed</span><span class="visually-hidden">Disputed${VARIES_SR}</span></span></td>`)
    // no frame of the page holds a mark of its own: every tag and badge is the mark or plain (W18)
    for (const open of ['<span class="tag', '<span class="badge']) for (const fr of every(html, open)) expect(fr.includes('yo-varies'), fr.slice(0, 80)).toBe(false)
    // the derived basis: every Source cell reads "Derived" at every Lagna (functional §2.5), so it is plain; the Notes
    // tags still vary
    const dv = chartOf('ananyaUnknown', true)
    expect(dv.functional!.basis).toBe('derived')
    expect(Y.sourceWordVaries('derived')).toBe(false)
    const dt = await render(dv, 'natures')
    const dsrc = every(dt, '<td class="fn-src"', 'td')
    expect(dsrc.length).toBe(9)
    expect(dsrc.every((c) => !c.includes('vy'))).toBe(true)
    expect(dsrc.filter((c) => text(c) === 'Derived').length).toBe(7)
    // a known birth time marks nothing on the page
    const kh = await render(chartOf('e2e1980'), 'natures')
    expect(kh.includes('yo-varies')).toBe(false)
  })
})

// QA S2-q1/61: the Derivation card's Disputed note named "Jupiter", "Mars" and "Pisces" in English under a Devanagari
// "गुरु · लग्न lord" head. The view draws the note's runs as every other graha mention of the view: `GrahaShort` (the
// abbreviation in the Latin label modes, the name in Devanagari), the sign by its name in the label mode, the Lagna as
// `लग्न` in Devanagari; a quotation of a translation stays the translator's English.
describe('the Derivation card’s §2.9 notes in each label mode (S2 §5.2, §7)', () => {
  type El = ReturnType<typeof createElement>
  const YOGAS_VIEW = '../../src/renderer/src/views/Yogas' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  const displayOf = (m: LabelMode): DisplaySettings => ({
    ...DEFAULT_DISPLAY_SETTINGS,
    labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: m === 'hi' ? 'hi' : 'en' },
    nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: m === 'en' ? 'simple' : m === 'iast' ? 'iast' : 'devanagari' },
  })
  const text = (html: string): string => html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&')
  /**
   * The Derivation card's notes on the Functional natures page, as shown (tags stripped), in label mode `m`: the Lagna
   * lord's, or `focus`'s when a graha is focused (the app's selection, as a press on its button sets it).
   */
  const notes = async (chart: ChartResult, m: LabelMode, focus?: PlanetId): Promise<{ html: string; text: string; attrs: string }[]> => {
    const html = await naturesPage(chart, m, focus)
    const at = html.indexOf('<section class="panel fn-deriv"')
    const sec = html.slice(at, html.indexOf('</section>', at))
    return [...sec.matchAll(/<p class="yo-note" (data-note="[^"]+"[^>]*)>(.*?)<\/p>/g)].map((x) => ({ html: x[2]!, text: text(x[2]!), attrs: x[1]! }))
  }
  /** The Functional natures page in label mode `m`, `focus` focused. */
  const naturesPage = async (chart: ChartResult, m: LabelMode, focus?: PlanetId): Promise<string> => {
    const { Yogas } = (await import(/* @vite-ignore */ YOGAS_VIEW)) as { Yogas: (p: { chart: ChartResult; sub?: string; idPrefix: string }) => El }
    const { AppProvider, SelectionProvider } = (await import(/* @vite-ignore */ STATE)) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
      SelectionProvider: (p: { value?: { kind: 'graha'; code: PlanetId }; children: El }) => El
    }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const yogas = createElement(Yogas, { chart, sub: 'natures', idPrefix: 't' })
    const view = focus ? createElement(SelectionProvider, { value: { kind: 'graha', code: focus }, children: yogas }) : yogas
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: displayOf(m) }, children: createElement(WorkspaceProvider, { children: view }) }))
  }

  it('E2E Chennai 1980 (Pisces Lagna, its lord Jupiter): the Q4 Pi Ju note writes Ju, Ma, the Lagna and Pisces as the card does', async () => {
    const chart = chartOf('e2e1980')
    expect([chart.functional!.lagnaSign, Y.lagnaLord(chart.functional!.byPlanet)]).toEqual([11, 'Ju'])
    const want: Record<LabelMode, string> = {
      en: 'Disputed BPHS 34.43 names Ju only with Ma, as the yogakārakas, and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does (“a very favourable planet”); P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list Ju neutral for Pisces.',
      iast: 'Disputed BPHS 34.43 names Ju only with Ma, as the yogakārakas, and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does (“a very favourable planet”); P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list Ju neutral for Mīna.',
      hi: `Disputed BPHS 34.43 names ${grahaName('Ju', 'hi')} only with ${grahaName('Ma', 'hi')}, as the yogakārakas, and puts him in neither nature list. The per-लग्न table reads the naming as auspicious, as Santhanam does (“a very favourable planet”); P. V. R. Narasimha Rao and B. V. Raman’s table (as transcribed in PyJHora) list ${grahaName('Ju', 'hi')} neutral for मीन.`,
    }
    for (const m of ['en', 'iast', 'hi'] as const) {
      const ns = await notes(chart, m)
      expect(ns, m).toHaveLength(1)
      expect(ns[0]!.text, m).toBe(want[m])
      // every Devanagari run is tagged, and so is the IAST sign name
      if (m === 'hi') expect(ns[0]!.html.match(/lang="sa-Deva"/g)?.length, m).toBe(5)
      if (m === 'iast') expect(ns[0]!.html, m).toContain('<span lang="sa-Latn">Mīna</span>')
    }
  })

  // QA finalFix (w2r #33): a graha run the sentence qualifies itself (`bare`: "a waning Moon", "the Libra Moon") was drawn
  // as the abbreviation, so the Latin modes read "a waning Mo owning a kendra" and "the Libra Mo" ("the Tulā Mo" in
  // IAST). It is a noun of the prose: its name in the label mode ("Moon", "Candra"); Devanagari writes every graha run
  // by its name already. The plain runs beside it keep the abbreviation ("names Mo only with Me").
  it('a graha the sentence qualifies is named, not abbreviated, in the Latin modes (Q6 Ar Mo, Q4 Li Mo; S2 §5.2)', async () => {
    const withLagna = (s: number): ChartResult => ({ ...chartOf('e2e1980'), functional: functionalFor(s, 'bphs34-table') })
    // Aries Lagna: the Moon rules the 4th, a kendra (BPHS 34.19–22 does not grade her)
    const ar = { en: '', iast: '', hi: '' }
    const li = { en: [] as string[], iast: [] as string[], hi: [] as string[] }
    for (const m of ['en', 'iast', 'hi'] as const) {
      const a = (await notes(withLagna(0), m, 'Mo')).filter((n) => n.text.includes('BPHS 34.19–22 does not grade'))
      expect(a, `Ar Mo ${m}`).toHaveLength(1)
      ar[m] = a[0]!.text
      li[m] = (await notes(withLagna(6), m, 'Mo')).map((n) => n.text)
      // the bare run in IAST is tagged as Sanskrit, as every IAST name of the view
      if (m === 'iast') expect(a[0]!.html, m).toContain('a waning <span lang="sa-Latn">Candra</span> owning a kendra')
    }
    const ar6 = (mo: string, bare: string, lagna: string): string =>
      `Disputed BPHS 34.19–22 does not grade ${mo} for ${lagna}, so this verdict is the derivation, which follows BPHS 34.10: it counts ${mo} among the benefics blemished by owning a kendra, whatever her phase. Santhanam’s note to 34.19–22 says the sage does not discuss her and that, as an angular ruler, she gives mixed results according to association; B. V. Raman’s table (as transcribed in PyJHora) lists her neutral; P. V. R. Narasimha Rao treats a waning ${bare} owning a kendra as neutral, and Santhanam’s note to 34.2–7 a weak one.`
    expect(ar.en).toBe(ar6('Mo', 'Moon', 'Aries Lagna'))
    expect(ar.iast).toBe(ar6('Mo', 'Candra', 'Meṣa Lagna'))
    expect(ar.hi).toBe(ar6('चन्द्र', 'चन्द्र', 'मेष लग्न'))
    // Libra Lagna: BPHS 34.33 names the Moon only with Mercury
    const li4 = (mo: string, me: string, lagna: string, sign: string, bare: string): string =>
      `Disputed BPHS 34.33 names ${mo} only with ${me}, as the two makers of a rājayoga, and puts her in neither the auspicious nor the malefic list. The per-${lagna} table reads the naming as auspicious, as it does for every planet named only as a yoga-giver, but no source consulted grades the ${sign} ${bare} so: Santhanam’s translation does not grade her, B. V. Raman’s table (as transcribed in PyJHora) lists her malefic, and P. V. R. Narasimha Rao malefic if waxing and neutral if waning.`
    expect(li.en).toContain(li4('Mo', 'Me', 'Lagna', 'Libra', 'Moon'))
    expect(li.iast).toContain(li4('Mo', 'Me', 'Lagna', 'Tulā', 'Candra'))
    expect(li.hi).toContain(li4('चन्द्र', 'बुध', 'लग्न', 'तुला', 'चन्द्र'))
    // no Latin note writes an adjective before an abbreviation of the Moon
    for (const t of [ar.en, ar.iast, ...li.en, ...li.iast]) expect(t).not.toMatch(/\b(waning|waxing|Libra|Tulā) Mo\b/)
  })

  // QA S2-q2 (ruling W14): on an unknown-time chart the note stated the working Lagna's dispute plain ("… lists Su neutral
  // for Vṛścika") under a head whose sign is dotted, while the table dotted the same graha's Disputed tag. The note is the
  // working Lagna's (each Lagna its own verse, dispute and qualification): its tag marked, its sentence one dotted run,
  // both titled, spoken once a note (after the sentence); the words are the plain note's.
  // Changed for W18 (the gate's css-scope test; QA S2-q3 52): the tag's word was a `.yo-varies` inside the frame, dotted by
  // a 2 px rule of yogas.css's own; the frame itself is now the mark (`tag first vy`, `badge badge-disputed vy`), its word
  // drawn by base.css's one rule for a marked tag or badge, `aria-hidden` and spoken from a visually hidden copy (without
  // ", varies with birth time": the note says it once, after the sentence).
  it('under an unknown birth time each note is the working Lagna’s: the tag and the sentence marked, titled, spoken once', async () => {
    const DOT = `<span class="yo-varies vy" title="${VARIES_TITLE}">`
    const SR = `<span class="visually-hidden">${VARIES_SR}</span>`
    const frame = (open: string, word: string): string => `<span class="${open} vy" data-varies="true" title="${VARIES_TITLE}"><span aria-hidden="true">${word}</span><span class="visually-hidden">${word}</span></span> `
    const QUALIFIED = frame('tag first', 'Qualified by the verse')
    const DISPUTED = frame('badge badge-disputed', 'Disputed')
    // as seen (the visually hidden copies left out) and as spoken (the `aria-hidden` words left out)
    const shown = (h: string): string => text(h.replace(/<span class="visually-hidden">[^<]*<\/span>/g, ''))
    const spoken = (h: string): string => text(h.replace(/<span aria-hidden="true">[^<]*<\/span>/g, ''))
    const count = (h: string, x: string): number => h.split(x).length - 1
    const unk = chartOf('ananyaUnknown')
    expect(unk.indeterminate).toEqual(expect.arrayContaining(['functional', 'lagna']))
    // the same chart with its functional natures decided: the plain note, word for word what the dotted one says
    const decided: ChartResult = { ...unk, indeterminate: unk.indeterminate!.filter((k) => k !== 'functional') }
    // E2E Ananya (Scorpio Lagna), the Sun focused: BPHS 34.35 names him only with the Moon (Q-dispute, S2-q2's probe)
    expect([unk.functional!.lagnaSign, unk.functional!.byPlanet.Su!.trace.some((l) => l.startsWith('disputed '))]).toEqual([7, true])
    let seen = 0
    for (const m of ['en', 'iast', 'hi'] as const) {
      for (const g of PLANET_IDS) {
        if (!unk.functional!.byPlanet[g]) continue
        const ns = await notes(unk, m, g)
        const plain = await notes(decided, m, g)
        expect(ns.length, `${g} ${m}`).toBe(plain.length)
        ns.forEach((n, i) => {
          seen += 1
          const p = plain[i]!
          expect([n.attrs.includes('data-varies="true"'), p.attrs.includes('data-varies')], `${g} ${m} ${i}`).toEqual([true, false])
          // two marks (the tag, the sentence), each titled; spoken once, after the sentence
          expect([count(n.html, 'yo-varies'), count(n.html, DOT), count(n.html, ` vy" data-varies="true" title="${VARIES_TITLE}">`), count(n.html, VARIES_SR), n.html.endsWith(`</span>${SR}`)], `${g} ${m} ${i}`).toEqual([1, 1, 1, 1, true])
          const tag = n.attrs.includes('data-note="qualified"') ? QUALIFIED : DISPUTED
          expect(n.html.startsWith(`${tag}${DOT}`), `${g} ${m} ${i}`).toBe(true)
          // the sentence's runs are the plain note's, inside the one dotted run
          expect(n.html, `${g} ${m} ${i}`).toBe(`${tag}${DOT}${p.html.slice(p.html.indexOf('</span> ') + 8)}</span>${SR}`)
          expect([shown(n.html), spoken(n.html)], `${g} ${m} ${i}`).toEqual([p.text, `${p.text}${VARIES_SR}`])
          // the plain note carries no mark
          expect([count(p.html, 'yo-varies'), count(p.html, VARIES_SR)], `${g} ${m} ${i}`).toEqual([0, 0])
        })
      }
    }
    expect(seen).toBeGreaterThan(0)
    // the Sun's note names the working Lagna's sign inside the dotted run, as the head dots it
    const su = await notes(unk, 'iast', 'Su')
    expect(su).toHaveLength(1)
    expect(spoken(su[0]!.html)).toBe(
      `Disputed BPHS 34.35 names Su only with Mo, as the yogakārakas, and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does (“the best yogakarakas”) and as B. V. Raman’s table (as transcribed in PyJHora) lists him; P. V. R. Narasimha Rao lists Su neutral for Vṛścika.${VARIES_SR}`,
    )
    expect(su[0]!.html.startsWith(`${DISPUTED}${DOT}`)).toBe(true)
    expect(su[0]!.html.endsWith(`<span lang="sa-Latn">Vṛścika</span>.</span>${SR}`)).toBe(true)
    // a qualification under an unknown time (an Aries working Lagna: BPHS 34.21 qualifies Jupiter)
    const ar: ChartResult = { ...unk, functional: functionalFor(0, 'bphs34-table') }
    const q = (await notes(ar, 'en', 'Ju')).filter((n) => n.attrs.includes('data-note="qualified"'))
    expect(q).toHaveLength(1)
    expect(q[0]!.html.startsWith(`${QUALIFIED}${DOT}BPHS 34.21 adds that `)).toBe(true)
    expect([count(q[0]!.html, VARIES_SR), q[0]!.html.endsWith(`</span>${SR}`)]).toEqual([1, true])
    // a known birth time marks nothing: E2E Chennai 1980's Jupiter (Pisces Lagna lord) note is plain, in every mode
    for (const m of ['en', 'iast', 'hi'] as const) {
      const k = await notes(chartOf('e2e1980'), m)
      expect(k, m).toHaveLength(1)
      expect([k[0]!.attrs, count(k[0]!.html, 'yo-varies'), count(k[0]!.html, VARIES_SR), k[0]!.html.startsWith('<span class="badge badge-disputed">Disputed</span> ')], m).toEqual(['data-note="disputed"', 0, 0, true])
    }
  })

  // W18 (the gate's css-scope test; QA S2-q3 52): a Flags chip whose verdict the working Lagna decides is the shared mark
  // on its frame (`tag vy`), so base.css's one rule draws its word's rule inside the frame, at a Devanagari word's own
  // depth where the drawn word carries `sa-Deva` (`.deva`): the word's `lang` is on the `aria-hidden` child itself, as
  // PlanetTable's state tags write व and वर्गो. A decided chip is the plain tag with the name in the label mode's script.
  it('a Flags chip is marked on its frame, its drawn word in the label mode’s script, in every mode', async () => {
    const unk = chartOf('ananyaUnknown')
    const decided: ChartResult = { ...unk, indeterminate: unk.indeterminate!.filter((k) => k !== 'functional') }
    const chips = (html: string): string[] => {
      const at = html.indexOf('<section class="panel fn-table"')
      const sec = html.slice(at, html.indexOf('</section>', at))
      return [...sec.matchAll(/<td class="fn-flags c-flags">(.*?)<\/td>/g)].flatMap((x) => x[1]!.split(/(?=<span class="tag)/).filter(Boolean))
    }
    let n = 0
    for (const m of ['en', 'iast', 'hi'] as const) {
      const sa = m === 'hi' ? 'lang="sa-Deva" class="deva"' : 'lang="sa-Latn"'
      const on = chips(await naturesPage(unk, m))
      const off = chips(await naturesPage(decided, m))
      expect([on.length, off.length], m).toEqual([off.length, on.length])
      expect(on.length, m).toBeGreaterThan(0)
      on.forEach((c, i) => {
        n += 1
        const f = /data-flag="([^"]+)"/.exec(c)![1] as keyof typeof Y.FLAG_FORMS
        const name = Y.flagName(f, m)
        expect(c, `${m} ${f}`).toMatch(new RegExp(`^<span class="tag vy" data-flag="${f}" data-varies="true" title="${VARIES_TITLE} [^"]+"><span aria-hidden="true" ${sa}>${name}</span><span class="visually-hidden"><span ${sa}>${name}</span>${VARIES_SR}</span></span>$`))
        expect(off[i], `${m} ${f}`).toMatch(new RegExp(`^<span class="tag" data-flag="${f}" title="[^"]+"><span ${sa}>${name}</span></span>$`))
      })
    }
    expect(n).toBeGreaterThan(0)
  })

  it('a quotation keeps the translator’s words in every mode (Ar Ju, the qualification)', () => {
    const ju = functionalFor(0, 'bphs34-table').byPlanet.Ju!
    expect(ju.trace).toContain('qualified 34.21 dependence')
    const ns = Y.derivation(ju, 0, 'Ju', 'latin').notes
    expect(ns.map((n) => n.kind)).toEqual(['qualified'])
    // the runs as the Devanagari label mode writes them (the graha's name, `लग्न`); the quotation is literal text
    const hi = ns[0]!.parts.map((x) => (typeof x === 'string' ? x : 'g' in x ? grahaName(x.g as PlanetId, 'hi') : 'la' in x ? 'लग्न' : '?')).join('')
    expect(hi).toBe(`BPHS 34.21 adds that ${grahaName('Ju', 'hi')} gives evil results when he depends on a malefic: in Santhanam’s translation, “If Jupiter is at the disposal of a malefic, he will surely give inauspicious results”, and his note says his good results are stalled if another adversary captures him. Whether that holds depends on the chart’s placements, which the per-लग्न table does not examine, so the verdict shown does not apply it.`)
  })
})

// QA final2/663 (ruling W15): the yoga card mixed its empty tokens. Grahas read "none" while Placed and Functional read
// "—" on the same card, and the "—" said nothing to a screen reader. One token now (S2 §6.6 "The empty value"): "—" in
// text-3, hidden from a screen reader, then a visually hidden "none" (`SrText`), for every fact value and table cell with
// nothing to show; sentences keep their words ("None in this rule.").
describe('the empty value, one token on every card and page (ruling W15, S2 §6.6)', () => {
  type El = ReturnType<typeof createElement>
  const YOGAS_VIEW = '../../src/renderer/src/views/Yogas' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'
  const EMPTY = '<span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span>'
  const displayOf = (m: LabelMode): DisplaySettings => ({
    ...DEFAULT_DISPLAY_SETTINGS,
    labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: m === 'hi' ? 'hi' : 'en' },
    nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, nameStyle: m === 'en' ? 'simple' : m === 'iast' ? 'iast' : 'devanagari' },
  })
  const render = async (chart: ChartResult, sub: 'list' | 'natures', m: LabelMode): Promise<string> => {
    const { Yogas } = (await import(/* @vite-ignore */ YOGAS_VIEW)) as { Yogas: (p: { chart: ChartResult; sub?: string; idPrefix: string }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    const view = createElement(Yogas, { chart, sub, idPrefix: 't' })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: displayOf(m) }, children: createElement(WorkspaceProvider, { children: view }) }))
  }
  /** The conditions card of a chart holding only `item` (the card shown is its only row's). */
  const cardOf = async (chart: ChartResult, item: YogaResultItem, m: LabelMode): Promise<string> => {
    const html = await render({ ...chart, yogas: { ...chart.yogas!, yogas: [item] } }, 'list', m)
    const at = html.indexOf('<section class="panel yo-card"')
    return html.slice(at, html.indexOf('</section>', at))
  }
  /** The markup as seen: spoken-only runs (`.visually-hidden`) left out. */
  const seen = (html: string): string => html.replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, '')
  const dd = (card: string, cls: string): string => new RegExp(`<dd class="${cls}"[^>]*>(.*?)</dd>`).exec(card)?.[1] ?? ''
  /** Every "—" of the markup is the empty value, and no value cell or fact shows the word "none". */
  const audit = (html: string, label: string): number => {
    const dashes = html.match(/—/g)?.length ?? 0
    expect(html.split(EMPTY).length - 1, `${label}: every "—" is the empty value`).toBe(dashes)
    expect(seen(html), `${label}: no value shows the word "none"`).not.toMatch(/>none</)
    return dashes
  }

  it('every card of every chart, in each label mode: Grahas, Placed, Functional and the Values write one empty value', async () => {
    let n = 0
    let absent = 0
    for (const name of ['e2e1980', 'ananyaUnknown', 'gaja2000'] as const) {
      const chart = chartOf(name)
      for (const item of chart.yogas!.yogas) {
        for (const m of ['en', 'iast', 'hi'] as const) {
          if (m !== 'en' && name !== 'e2e1980') continue
          const card = await cardOf(chart, item, m)
          n += audit(card, `${name} ${item.key} ${m}`)
          if (!item.participants.length) {
            absent += 1
            // the absent item's Grahas, Placed and Functional: one token, the same (QA final2/663); where the engine says
            // the participants can vary (a Viparīta on E2E Ananya), the same varying token in all three (ruling W14)
            for (const cls of ['yo-grahas', 'yo-placed', 'yo-fn']) expect(seen(dd(card, cls)).replace(/<[^>]*>/g, ''), `${item.key} ${cls}`).toBe('—')
            const want = Y.participantsVary(item) ? `<span class="t3 yo-varies vy" title="${VARIES_TITLE}">${EMPTY}<span class="visually-hidden">${VARIES_SR}</span></span>` : `<span class="t3">${EMPTY}</span>`
            for (const cls of ['yo-grahas', 'yo-placed', 'yo-fn']) expect(dd(card, cls), `${item.key} ${cls}`).toBe(want)
          }
        }
      }
    }
    expect(n).toBeGreaterThan(50)
    expect(absent).toBeGreaterThan(20)
  })

  it('a Value with nothing in it is the empty value, a "—" with a reason keeps its title, and a sentence keeps its words', async () => {
    const c = chartOf('e2e1980')
    // Gajakesarī (absent on E2E Chennai 1980): its benefic-with-Jupiter row lists no graha
    const g = itemOf(c, 'gajakesari')
    const row = (card: string, id: string): string => new RegExp(`<tr[^>]*data-cond="${id}"[^>]*>(.*?)</tr>`).exec(card)?.[1] ?? ''
    const empties = g.conditions.filter((x) => Array.isArray(x.value) && x.value.length === 0)
    expect(empties.length).toBeGreaterThan(0)
    const card = await cardOf(c, g, 'en')
    for (const x of empties) expect(row(card, x.id), x.id).toContain(`<td class="yo-val"><span class="t3">${EMPTY}</span></td>`)
    // a count not made (houseFrom null) says why in its title
    const nb = allItems().find(({ item }) => item.conditions.some((x) => x.value === null && x.factKey.startsWith('houseFrom(')))
    expect(nb, 'a chart with a houseFrom count not made').toBeDefined()
    const x = nb!.item.conditions.find((y) => y.value === null && y.factKey.startsWith('houseFrom('))!
    const why = (Y.factValue(x) as { title?: string }).title
    expect(why).toBeTruthy()
    expect(row(await cardOf(nb!.chart, nb!.item, 'en'), x.id)).toContain(`<span class="t3" title="${why}">${EMPTY}</span>`)
    expect(card).toContain('<p class="yo-note yo-none-rule">None in this rule.</p>')
  })

  it('the natures page: the nodes’ Lord of and every by-verdict row without a graha', async () => {
    for (const name of ['e2e1980', 'ananyaUnknown', 'c1991'] as const) {
      for (const variant of [false, true]) {
        const chart = chartOf(name, variant)
        const html = await render(chart, 'natures', 'en')
        audit(html, `${name} natures`)
        for (const p of ['Ra', 'Ke'] as const) expect(new RegExp(`<tr data-graha="${p}"[^>]*>.*?<td class="fn-lord"[^>]*>(.*?)</td>`).exec(html)?.[1], `${name} ${p}`).toBe(`<span class="t3">${EMPTY}</span>`)
        const fn = chart.functional!
        const verdict = html.slice(html.indexOf('<section class="panel fn-verdict"'))
        const rows = [...verdict.matchAll(/<dd data-row="([^"]+)"[^>]*>(.*?)<\/dd>/g)].filter((x) => !x[2]!.includes('yo-g'))
        const want = [...Y.VERDICTS.filter((v) => !PLANET_IDS.some((p) => fn.byPlanet[p]?.verdict === v)), ...Y.FLAG_ORDER.filter((f) => !PLANET_IDS.some((p) => fn.byPlanet[p]?.flags[f]))]
        expect(rows.map((x) => x[1]), `${name} ${variant}`).toEqual(want)
        // under an unknown birth time the row is the working Lagna's and can hold grahas at another (ruling W14)
        const empty = chart.indeterminate?.includes('functional') ? `<span class="t3 yo-varies vy" title="${VARIES_TITLE}">${EMPTY}<span class="visually-hidden">${VARIES_SR}</span></span>` : `<span class="t3">${EMPTY}</span>`
        for (const x of rows) expect(x[2], `${name} ${x[1]}`).toBe(empty)
      }
    }
  })
})
