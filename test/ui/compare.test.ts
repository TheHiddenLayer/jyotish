/**
 * model/compare.ts (S3, docs/spec/redesign/S3.md §10.1), DOM-free: the Compare view's lookups and formats against the
 * engine's own tables and functions, so a changed engine rule, ID or source string fails here rather than on screen;
 * and the Doṣa table rendered to static markup (its rows' order and its empty values), for states no e2e pair shows.
 * The view against the real engine: test/e2e/steps/compare.mjs.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ComputeChartRequest, JyotishApi, Result } from '@shared/api'
import type { CalcSettings, ChartInput, ChartResult, ChartSummary, DisplaySettings, EngineErrorCode, KootaName, KujaResult, MatchResult, SavedChartFile, TimeResolution } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { DIGNITY_NAMES } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { BHAKOOT_EXCEPTIONS, GANA_EXCEPTIONS, GANA_TABLES, KOOTA_NAMES, NADI_EXCEPTIONS, ashtakoota, bhakootDosha, computeMatch, ganaDosha, kootaTotal, kujaDosha, moonProfile, nadiDosha, thresholdOf, type MatchPartner } from '../../src/engine/matching'
import { KUJA_CANCELLATION_RULES } from '../../src/engine/kuja'
import {
  EXCEPTION_SOURCES,
  EXCEPTION_NOTES,
  EXCEPTION_VALUES,
  KOOTA_ROWS,
  PANEL_NAMES,
  ROLE_WORDS,
  atWorkingMoment,
  birthLine,
  catalogueItem,
  conventionChips,
  doshaNote,
  doshaRows,
  housesText,
  kootaRows,
  kujaHalf,
  matchAnnouncement,
  matchInputOf,
  matchRequest,
  moonFacts,
  moreOff,
  moreOffText,
  parseBasis,
  partnerOptions,
  pointsParts,
  pointsSpoken,
  pointsText,
  ruleCopy,
  sameMoment,
  thresholdText,
  UNDETERMINED_TITLE,
  unknownOf,
  VARIES_MAY_TITLE,
  vary,
  varyTitle,
  warningNotes,
  type DoshaRow,
  type KootaRow,
  type NotePart,
  type NoneValue,
  type OpenWord,
  type Part,
} from '../../src/renderer/src/model/compare'
import { factVaries, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'
import { relationName } from '../../src/renderer/src/model/dasha'
import { openSavedChart } from '../../src/renderer/src/model/openChart'
import { isSavedContext } from '../../src/renderer/src/model/saved'
import { RAW_ID } from '../../src/renderer/src/shell/defaultsText'
import { noteRuns } from '../../src/renderer/src/model/panchangaDay'
import { ordinalText } from '../../src/renderer/src/model/yogas'

const text = (parts: readonly NotePart[]): string => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('')
const D: DisplaySettings = DEFAULT_DISPLAY_SETTINGS
const DEVA: DisplaySettings = { ...D, format: { ...D.format, numerals: 'devanagari' } }
const CALC = DEFAULT_CALC_SETTINGS

// E11-TOTAL-02 (TIWARI case study 24): the fixture's own Moons, read from the file so a changed vector fails here.
const E11 = JSON.parse(readFileSync(resolve(__dirname, '../fixtures/external/E11.json'), 'utf8')) as { vectors: { id: string; input: Record<string, unknown>; expected: Record<string, unknown> }[] }
const vector = (id: string): { input: Record<string, unknown>; expected: Record<string, unknown> } => {
  const v = E11.vectors.find((x) => x.id === id)
  if (!v) throw new Error(`no vector ${id}`)
  return v
}
const TOTAL_02 = vector('E11-TOTAL-02').input['moonLon (SWE, Lahiri)'] as { bride: number; groom: number }
const BHAGALPUR = moonProfile(TOTAL_02.bride)
const CHAIBASA = moonProfile(TOTAL_02.groom)

/** A match of two profiles under `calc`, as much of `MatchResult` as the rows read. */
function matchOf(b: ReturnType<typeof moonProfile>, g: ReturnType<typeof moonProfile>, calc: CalcSettings = CALC): MatchResult {
  return { kootas: ashtakoota(b, g, calc), profiles: { bride: b, groom: g } } as unknown as MatchResult
}

describe('the eight kūṭas and their copy', () => {
  it('1. KOOTA_ROWS are the engine’s KOOTA_NAMES, in MC 6.21 order', () => {
    expect(KOOTA_ROWS.map((r) => r.name)).toEqual([...KOOTA_NAMES])
  })

  it('2. every rule ID the engine can emit has copy, and each exception’s setting value is the engine’s', () => {
    const ids = new Set<string>()
    // Every kūṭa rule ID: each setting combination over a spread of Moon pairs (every nakṣatra against a fixed partner).
    for (const varnaSame of ['full', 'half'] as const)
      for (const taraDirection of ['both', 'brideToGroom'] as const)
        for (const ganaTable of Object.keys(GANA_TABLES) as (keyof typeof GANA_TABLES)[]) {
          const calc = mergeCalcSettings({ matching: { ashtakoota: { varnaSame, taraDirection, ganaTable } } })
          for (let i = 0; i < 108; i++) for (const k of Object.values(ashtakoota(moonProfile(i * (360 / 108) + 1), moonProfile(200.5), calc))) ids.add(k.ruleId)
        }
    for (const t of Object.values(GANA_TABLES)) ids.add(t.ruleId)
    for (const id of ['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA', 'KUJA-X-SAMYA', 'KUJA-X-NATAL-CANCELLED']) ids.add(id)
    for (const r of [...NADI_EXCEPTIONS, ...BHAKOOT_EXCEPTIONS, ...GANA_EXCEPTIONS, ...KUJA_CANCELLATION_RULES]) ids.add(r.ruleId)
    // The §8.2 kūṭa IDs, each reached above (a rule the engine no longer emits fails here, as a new one fails below).
    for (const id of ['KOOTA-VARNA-MC', 'KOOTA-VARNA-MC-HALF', 'KOOTA-VASHYA-5CLASS', 'KOOTA-TARA-BOTH', 'KOOTA-TARA-BRIDE-TO-GROOM', 'KOOTA-YONI-14', 'KOOTA-MAITRI-NAISARGIKA', 'KOOTA-GANA-PITAMBARA', 'KOOTA-GANA-DM', 'KOOTA-BHAKOOT-MC', 'KOOTA-NADI-MC'])
      expect(ids.has(id), id).toBe(true)
    for (const id of ids) {
      const c = ruleCopy(id)
      expect([c.label.length > 0, c.source.length > 0, c.sourceFull.length > 0], id).toEqual([true, true, true])
    }
    expect(() => ruleCopy('KOOTA-NEW')).toThrow(RangeError)
    // The rule-ID → setting-value table is the engine's {value, ruleId} pairs, every one and nothing else.
    const engine = [
      ...NADI_EXCEPTIONS.map((r) => [r.ruleId, { key: 'matching.doshas.nadiExceptions', value: r.value }] as const),
      ...BHAKOOT_EXCEPTIONS.map((r) => [r.ruleId, { key: 'matching.doshas.bhakootExceptions', value: r.value }] as const),
      ...GANA_EXCEPTIONS.map((r) => [r.ruleId, { key: 'matching.doshas.ganaExceptions', value: r.value }] as const),
      ...KUJA_CANCELLATION_RULES.map((r) => [r.ruleId, { key: 'matching.kuja.cancellations', value: r.value }] as const),
    ]
    expect(EXCEPTION_VALUES).toEqual(Object.fromEntries(engine))
  })

  it('2. each shown source names the engine source’s work and verse or page (S3 §8.3’s comparison)', () => {
    const SPELLING: readonly [string, string][] = [
      ['Cintāmaṇi', 'Chintamani'],
      ['Vasiṣṭha', 'Vasishtha'],
      ['Kaśyapa', 'Kashyapa'],
      ['Candrikā', 'Chandrika'],
    ]
    const plain = (s: string): string => SPELLING.reduce((x, [a, b]) => x.replaceAll(a, b), s).normalize('NFD').replace(/\p{M}/gu, '')
    const numbers = (s: string): string[] => s.match(/\d+/g) ?? []
    const names = (s: string): string[] => s.match(/\b[A-Z][a-z]+\b/g) ?? []
    const engine = new Map<string, string>([...NADI_EXCEPTIONS, ...BHAKOOT_EXCEPTIONS, ...GANA_EXCEPTIONS, ...KUJA_CANCELLATION_RULES].map((r) => [r.ruleId, r.source]))
    // The two match-level rows, from the engine's own Kuja doṣa (both partners with the doṣa, so both rows are emitted).
    const has = { kuja: { byReference: {} } as KujaResult, kujaStatus: { has: true, cancelled: true } } as Parameters<typeof kujaDosha>[0]
    for (const e of kujaDosha(has, has).exceptions) engine.set(e.ruleId, e.source)
    expect([...engine.keys()].sort()).toEqual(Object.keys(EXCEPTION_SOURCES).sort())
    for (const [id, src] of engine) {
      // KUJA-X-NATAL-CANCELLED's engine string cites this project's spec ("compatibility §4.4"), which no screen shows
      // (S3 §8.3: S3's own words, Request E11); every other shown source is held to the engine's.
      if (id === 'KUJA-X-NATAL-CANCELLED') continue
      const shown = plain(EXCEPTION_SOURCES[id] ?? '')
      expect(numbers(shown), `${id} numbers`).toEqual(numbers(src))
      for (const n of names(src)) expect(shown, `${id} names ${n}`).toMatch(new RegExp(`\\b${n}\\b`))
      expect(ruleCopy(id).source).toBe(EXCEPTION_SOURCES[id])
    }
  })

  it('10. no copy shows a rule ID, a setting key or value, or “§”', () => {
    const ids = [...Object.keys(EXCEPTION_SOURCES), 'KOOTA-VARNA-MC', 'KOOTA-VARNA-MC-HALF', 'KOOTA-VASHYA-5CLASS', 'KOOTA-TARA-BOTH', 'KOOTA-TARA-BRIDE-TO-GROOM', 'KOOTA-YONI-14', 'KOOTA-MAITRI-NAISARGIKA', 'KOOTA-GANA-PITAMBARA', 'KOOTA-GANA-DM', 'KOOTA-GANA-TRANSPOSED', 'KOOTA-BHAKOOT-MC', 'KOOTA-NADI-MC', 'DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA']
    const strings: string[] = ids.flatMap((id) => {
      const c = ruleCopy(id)
      return [c.label, c.source, c.sourceFull]
    })
    for (const mode of ['en', 'iast', 'hi'] as const) {
      for (const c of conventionChips(CALC, mode, 'latin')) strings.push(c.k, text(c.v), text(c.full), ...c.sources)
      for (const r of kootaRows(matchOf(BHAGALPUR, CHAIBASA), mode, D)) strings.push(r.label.text, r.bride?.text ?? '', r.groom?.text ?? '', text(r.between?.parts ?? []), r.between?.title ?? '')
    }
    for (const r of Object.values(ROLE_WORDS)) strings.push(r.word, r.title)
    for (const p of Object.values(PANEL_NAMES)) strings.push(p.iast, p.devanagari)
    strings.push(moreOffText(3, 'cancellation', 'latin') ?? '', moreOffText(1, 'exception', 'latin') ?? '', matchAnnouncement({ total: 8, max: 36, partial: true, totalVaries: false }, 'latin'))
    strings.push(VARIES_MAY_TITLE, UNDETERMINED_TITLE, thresholdText({ threshold: { value: 18, meets: false, meetsVaries: true } }, 'latin', true), doshaNote([{ state: 'absent', varies: 'changes' }]))
    for (const s of strings) {
      expect(RAW_ID.test(s), s).toBe(false)
      expect(s, s).not.toContain('§')
    }
  })

  it('IAST: S3’s own copy writes c for च, never the ASCII “ch” (Pītāmbarā cakra, as Nakṣatra cakra and bhāva calita)', () => {
    expect(ruleCopy('KOOTA-GANA-PITAMBARA').label).toBe('Pītāmbarā cakra')
    // S3's own strings: the kūṭa and doṣa rule copy and the exception sources (the catalogue's labels are S8's).
    const ids = [...Object.keys(EXCEPTION_SOURCES).filter((id) => id.startsWith('KUJA-X-SAMYA') || id.startsWith('KUJA-X-NATAL')), 'KOOTA-VARNA-MC', 'KOOTA-VARNA-MC-HALF', 'KOOTA-VASHYA-5CLASS', 'KOOTA-TARA-BOTH', 'KOOTA-TARA-BRIDE-TO-GROOM', 'KOOTA-YONI-14', 'KOOTA-MAITRI-NAISARGIKA', 'KOOTA-GANA-PITAMBARA', 'KOOTA-GANA-DM', 'KOOTA-GANA-TRANSPOSED', 'KOOTA-BHAKOOT-MC', 'KOOTA-NADI-MC', 'DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA']
    const own = [...ids.flatMap((id) => Object.values(ruleCopy(id))), ...Object.values(EXCEPTION_SOURCES)]
    for (const s of own) expect(s, s).not.toMatch(/\b(chakra|chalit|Chintamani|Muhurta)\b/i)
  })

  it('one rule, one spelling: the Gaṇa chip’s value is the Rule column’s label for the table in force (W7, U8a’s cakra)', () => {
    // KOOTA-GANA-PITAMBARA first (the default): the chip read "Pītāmbarā chakra" from the catalogue beside the Rule
    // column's "Pītāmbarā cakra" until the catalogue was corrected; the other two tables are held to the same rule.
    expect(GANA_TABLES.pitambara.ruleId).toBe('KOOTA-GANA-PITAMBARA')
    for (const t of Object.keys(GANA_TABLES) as (keyof typeof GANA_TABLES)[]) {
      const calc = mergeCalcSettings({ matching: { ashtakoota: { ganaTable: t } } })
      for (const mode of ['en', 'iast', 'hi'] as const) {
        const chip = conventionChips(calc, mode, 'latin').find((c) => c.key === 'gana')
        expect(text(chip?.v ?? []), `${t} ${mode}`).toBe(ruleCopy(GANA_TABLES[t].ruleId).label)
      }
    }
    expect(text(conventionChips(CALC, 'en', 'latin').find((c) => c.key === 'gana')?.v ?? [])).toBe('Pītāmbarā cakra')
  })

  it('the open chip’s first line is the chip’s own key and value, one colon (never “Varṇa: equal varṇas: 1 point”)', () => {
    for (const mode of ['en', 'iast', 'hi'] as const)
      for (const c of conventionChips(CALC, mode, 'latin')) {
        const full = text(c.full)
        expect(full.startsWith(`${c.k}: ${text(c.v)}`), full).toBe(true)
        expect(full.match(/: /g), full).toHaveLength(1)
        expect(full.endsWith('.'), full).toBe(true)
      }
    expect(text(conventionChips(CALC, 'en', 'latin')[0]?.full ?? [])).toBe('Equal varṇas: 1 point.')
    expect(text(conventionChips(CALC, 'en', 'latin')[3]?.full ?? [])).toBe('Kuja houses: 1, 4, 7, 8, 12 (the “lagne vyaye…” verse).')
  })

  it('Devanagari numerals: the figures of a rule label, an exception label and a chip are Devanagari, a source’s stay Latin (U6 §1, S3 §5)', () => {
    // Wave 2A QA: "Groom equal or higher 1", "2/12, 5/9, 6/8 give 0", "Friendly 6/8 pairs" and the chips "1 point",
    // "1, 4, 7, 8, 12" stayed Latin beside the Between box's "६/८" and the guṇas' "१". U6 §1 Numerals keeps Latin digits
    // for citations only (verse and page numbers), and words replace an ordinal that would meet a Devanagari digit.
    const LATIN = /[0-9]/
    const MIXED = /[०-९](?:st|nd|rd|th)\b/
    const toLatin = (x: string): string => x.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x0966))
    const ids = [...Object.keys(EXCEPTION_SOURCES), 'KOOTA-VARNA-MC', 'KOOTA-VARNA-MC-HALF', 'KOOTA-VASHYA-5CLASS', 'KOOTA-TARA-BOTH', 'KOOTA-TARA-BRIDE-TO-GROOM', 'KOOTA-YONI-14', 'KOOTA-MAITRI-NAISARGIKA', 'KOOTA-GANA-PITAMBARA', 'KOOTA-GANA-DM', 'KOOTA-GANA-TRANSPOSED', 'KOOTA-BHAKOOT-MC', 'KOOTA-NADI-MC', 'DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA']
    for (const id of ids) {
      const l = ruleCopy(id)
      const d = ruleCopy(id, 'devanagari')
      expect(d.label, id).not.toMatch(LATIN)
      expect(d.label, id).not.toMatch(MIXED)
      // The source and its fuller citation are citations: unchanged.
      expect([d.source, d.sourceFull], id).toEqual([l.source, l.sourceFull])
      // Only the figures change (an ordinal becomes its word, below).
      if (!/\d(?:st|nd|rd|th)\b/.test(l.label)) expect(toLatin(d.label), id).toBe(l.label)
    }
    expect(['KOOTA-VARNA-MC', 'KOOTA-VARNA-MC-HALF', 'KOOTA-BHAKOOT-MC', 'KOOTA-NADI-MC', 'DOSHA-BHAKOOT', 'BHAKOOT-X-MITRA-SHADASHTAKA', 'BHAKOOT-X-SHUBHA-DVIRDVADASHA', 'KUJA-X-7PI-8AQ'].map((id) => ruleCopy(id, 'devanagari').label)).toEqual([
      'Groom equal or higher १',
      'Groom higher १, equal ½',
      '२/१२, ५/९, ६/८ give ०',
      'Same nāḍī gives ०',
      'Signs २/१२, ५/९ or ६/८',
      'Friendly ६/८ pairs',
      'Auspicious २/१२ pairs',
      'Mars seventh in Pisces or eighth in Aquarius',
    ])
    // The rows build their Rule cells and exception labels in the numerals in force: E11-TOTAL-02's kūṭas and its
    // Nāḍī, Bhakūṭa (6/8) and Gaṇa doṣas, every exception on (the defaults), and a Kuja half with every cancellation.
    const kootas = ashtakoota(BHAGALPUR, CHAIBASA, CALC)
    const noKuja = { references: [], unavailable: [], byReference: {} } as unknown as KujaResult
    const partner = (profile: typeof BHAGALPUR): MatchPartner => ({ profile, navamsaLordStrong: false, kuja: noKuja, kujaStatus: { has: false, cancelled: false }, moonSpeed: 13, timeKnown: true, unknownTimeCounts: null })
    const m = { ...matchOf(BHAGALPUR, CHAIBASA), doshas: [nadiDosha(BHAGALPUR, CHAIBASA, kootas, CALC), bhakootDosha(partner(BHAGALPUR), partner(CHAIBASA), kootas, CALC), ganaDosha(BHAGALPUR, CHAIBASA, kootas, CALC)] } as MatchResult
    const rows = doshaRows(m, CALC, 'en', DEVA)
    expect(rows.map((r) => r.exceptions.length)).toEqual([NADI_EXCEPTIONS.length, BHAKOOT_EXCEPTIONS.length, GANA_EXCEPTIONS.length])
    const labels = [...kootaRows(m, 'en', DEVA).map((r) => r.rule.label), ...rows.flatMap((r) => [r.rule.label, ...r.exceptions.map((e) => e.label)])]
    for (const l of labels) expect(l, l).not.toMatch(LATIN)
    expect(labels).toEqual(expect.arrayContaining(['Groom equal or higher १', '२/१२, ५/९, ६/८ give ०', 'Signs २/१२, ५/९ or ६/८', 'Friendly ६/८ pairs', 'Auspicious २/१२ pairs']))
    const allCancellations: KujaResult = {
      houseSet: 'lagneVyaye',
      houseBasis: 'wholeSign',
      houses: [1, 4, 7, 8, 12],
      references: ['As'],
      unavailable: [],
      byReference: { As: { houses: [7], inSet: true, cancelledBy: [], cancelled: false } },
      cancellations: KUJA_CANCELLATION_RULES.map((r) => ({ ruleId: r.ruleId, source: '', applies: false, references: [], holds: 'never' as const })),
    }
    const half = kujaHalf(allCancellations, { input: {} } as Pick<ChartResult, 'input'>, CALC, 'en', 'devanagari')
    for (const l of half.lines) expect(l.label, l.ruleId).not.toMatch(LATIN)
    expect(half.lines.find((l) => l.ruleId === 'KUJA-X-7PI-8AQ')?.label).toBe('Mars seventh in Pisces or eighth in Aquarius')
    expect([half.houses, half.rows[0]?.marsIn]).toEqual(['१, ४, ७, ८, १२', 'seventh'])
    // The chips: the value and a note that states data follow the numerals; a note that cites its source keeps its
    // Latin verse (a `Cite` part); the disputed sources are citations, unchanged.
    const outside = (parts: readonly NotePart[]): string => parts.map((x) => (typeof x === 'string' ? x : 'cite' in x ? '' : x.text)).join('')
    const calcs = [
      CALC,
      ...(Object.keys(GANA_TABLES) as (keyof typeof GANA_TABLES)[]).map((ganaTable) => mergeCalcSettings({ matching: { ashtakoota: { ganaTable, varnaSame: 'half', taraDirection: 'brideToGroom' } } })),
      ...(['dhaneVyaye', 'union'] as const).map((houseSet) => mergeCalcSettings({ matching: { kuja: { houseSet, houseBasis: 'chalit' } } })),
    ]
    for (const calc of calcs)
      for (const mode of ['en', 'iast', 'hi'] as const)
        for (const c of conventionChips(calc, mode, 'devanagari')) {
          expect(outside(c.v), `${c.key} ${mode}`).not.toMatch(LATIN)
          expect(outside(c.full), `${c.key} ${mode}`).not.toMatch(LATIN)
        }
    const deva = conventionChips(CALC, 'en', 'devanagari')
    const latin = conventionChips(CALC, 'en', 'latin')
    expect(deva.map((c) => text(c.v))).toEqual(['१ point', 'Both ways', 'Pītāmbarā cakra', '१, ४, ७, ८, १२', 'Lagna, Moon, Venus', 'Whole sign'])
    expect(text(deva[0]?.full ?? [])).toBe('Equal varṇas: १ point.')
    expect(text(deva[3]?.full ?? [])).toBe('Kuja houses: १, ४, ७, ८, १२ (the “lagne vyaye…” verse).')
    expect(deva[1]?.full).toEqual(['Tārā: Both ways', ' (', { text: 'Muhūrta Cintāmaṇi 6.24', cite: true }, ')', '.'])
    expect(text(deva[2]?.full ?? [])).toBe('Gaṇa: Pītāmbarā cakra (१ point for a Rākṣasa groom with a Deva bride).')
    expect(deva.map((c) => c.sources)).toEqual(latin.map((c) => c.sources))
    // Latin numerals: the same sentences as before, the citations still parts of their own.
    expect(latin.map((c) => text(c.full))).toEqual(deva.map((c) => toLatin(text(c.full))))
  })
})

describe('parseBasis and the figures', () => {
  it('3. reads every basis format of compatibility §2 and §3.4', () => {
    expect(parseBasis('varna', 'Shudra/Brahmin')).toEqual({ kind: 'classes', bride: 'Shudra', groom: 'Brahmin' })
    expect(parseBasis('tara', '3/8')).toEqual({ kind: 'counts', bg: 3, gb: 8 })
    expect(parseBasis('grahaMaitri', 'Me/Ma N/E')).toEqual({ kind: 'lords', bride: 'Me', groom: 'Ma', rel: ['N', 'E'] })
    expect(parseBasis('grahaMaitri', 'Ve/Ve same')).toEqual({ kind: 'lords', bride: 'Ve', groom: 'Ve', rel: 'same' })
    expect(parseBasis('bhakoot', '6/8')).toEqual({ kind: 'counts', bg: 6, gb: 8 })
    expect(parseBasis('kuja', 'As,Ve/-')).toEqual({ kind: 'kuja', bride: [{ ref: 'As', sure: true }, { ref: 'Ve', sure: true }], groom: [] })
    expect(parseBasis('kuja', 'As?/Mo,Ve')).toEqual({ kind: 'kuja', bride: [{ ref: 'As', sure: false }], groom: [{ ref: 'Mo', sure: true }, { ref: 'Ve', sure: true }] })
    expect(parseBasis('kuja', 'As?,Mo?,Ve?/-')).toEqual({ kind: 'kuja', bride: [{ ref: 'As', sure: false }, { ref: 'Mo', sure: false }, { ref: 'Ve', sure: false }], groom: [] })
    for (const [name, bad] of [
      ['varna', 'Shudra-Brahmin'],
      ['tara', '3/'],
      ['grahaMaitri', 'Me/Ma X/E'],
      ['tara', '10/3'],
      ['varna', 'Deva/Brahmin'],
      ['kuja', 'Mo,As/-'],
    ] as const)
      expect(() => parseBasis(name, bad), bad).toThrow(new RangeError(`compare: unreadable ${name} basis "${bad}"`))
  })

  it('4. pointsParts: the half as “½” in its own slot, the integer part in the numerals in force', () => {
    expect([0, 0.5, 1, 1.5, 36].map((x) => pointsText(x, 'latin'))).toEqual(['0', '½', '1', '1½', '36'])
    expect(pointsParts(0.5, 'latin')).toEqual({ whole: '', half: true })
    expect(pointsParts(1.5, 'devanagari')).toEqual({ whole: '१', half: true })
    expect(pointsText(1.5, 'devanagari')).toBe('१½')
    expect(pointsSpoken(1.5, 'latin')).toBe('1 and a half')
    expect(pointsSpoken(0.5, 'latin')).toBe('a half')
    expect(() => pointsParts(0.25, 'latin')).toThrow(RangeError)
    expect(matchAnnouncement({ total: 8, max: 36, partial: true, totalVaries: false }, 'latin')).toBe('Aṣṭakūṭa: 8 of 36 guṇas, partial.')
  })
})

describe('the rows', () => {
  it('5. swapping the roles swaps the cells and changes only Varṇa, Vaśya and Gaṇa (E11-TOTAL-02: 8, then 5)', () => {
    expect([BHAGALPUR.nakshatra, BHAGALPUR.pada, CHAIBASA.nakshatra, CHAIBASA.pada]).toEqual([6, 1, 17, 4])
    const a = matchOf(BHAGALPUR, CHAIBASA)
    const b = matchOf(CHAIBASA, BHAGALPUR)
    const total = (m: MatchResult): number => Object.values(m.kootas).reduce((s, k) => s + k.points, 0)
    expect([total(a), total(b)]).toEqual([8, 5])
    const ra = kootaRows(a, 'en', D)
    const rb = kootaRows(b, 'en', D)
    expect(ra).toHaveLength(8)
    expect(ra.map((r) => pointsText(a.kootas[r.name].points, 'latin'))).toEqual(['1', '1', '1½', '3', '½', '1', '0', '0'])
    for (const [i, r] of ra.entries()) {
      const s = rb[i]
      if (!s) throw new Error('row missing')
      expect([s.bride, s.groom], r.name).toEqual([r.groom, r.bride])
      const changed = a.kootas[r.name].points !== b.kootas[r.name].points
      expect(changed, r.name).toBe(['varna', 'vashya', 'gana'].includes(r.name))
      if (changed) expect([a.kootas[r.name].points, b.kootas[r.name].points], r.name).toEqual([1, 0])
    }
    const between = (rows: ReturnType<typeof kootaRows>, name: string): string => {
      const r = rows.find((x) => x.name === name)
      return `${r?.between?.box ?? ''} ${text(r?.between?.parts ?? [])}`.trim()
    }
    expect([between(ra, 'tara'), between(rb, 'tara')]).toEqual(['3/8 Vipat / Mitra', '8/3 Mitra / Vipat'])
    expect([between(ra, 'bhakoot'), between(rb, 'bhakoot')]).toEqual(['6/8 ṣaṣṭhāṣṭaka', '8/6 ṣaṣṭhāṣṭaka'])
    // The lords' relation in the dignity names every other view writes it with (DIGNITY_NAMES: the Grahas table's
    // Dignity column, the inspector), per label mode and in its casing; cohesion round: "neutral / enemy" in lowercase
    // English in every mode beside "Sama", "Śatru" and "Neutral" elsewhere.
    expect(between(ra, 'grahaMaitri')).toBe('Neutral / Enemy')
    expect(between(kootaRows(a, 'iast', D), 'grahaMaitri')).toBe('Sama / Śatru')
    expect(between(kootaRows(a, 'hi', D), 'grahaMaitri')).toBe('सम / शत्रु')
    // The words are the shared table's, not a copy of it (a relabel there shows here).
    for (const [mode, f] of [['en', 'english'], ['iast', 'iast'], ['hi', 'devanagari']] as const)
      expect(between(kootaRows(a, mode, D), 'grahaMaitri'), mode).toBe(`${DIGNITY_NAMES.neutral[f]} / ${DIGNITY_NAMES.enemy[f]}`)
    // W2, one relation vocabulary: each word is the Daśā "Between the lords" table's own (model/dasha.ts relationName),
    // for every relation letter the basis can carry (F, N, E), in every label mode.
    const LETTER = { F: 'friend', N: 'neutral', E: 'enemy' } as const
    for (const mode of ['en', 'iast', 'hi'] as const)
      for (const [x, key] of Object.entries(LETTER) as ['F' | 'N' | 'E', (typeof LETTER)['F' | 'N' | 'E']][]) {
        const m = { kootas: { ...a.kootas, grahaMaitri: { ...a.kootas.grahaMaitri, basis: `Me/Ma ${x}/${x}` } }, profiles: a.profiles } as MatchResult
        const words = (kootaRows(m, mode, D).find((r) => r.name === 'grahaMaitri')?.between?.parts ?? []).filter((p) => typeof p !== 'string')
        expect(words.map((p) => (typeof p === 'string' ? p : p.text)), `${mode} ${x}`).toEqual([relationName(key, mode).text, relationName(key, mode).text])
      }
    const rel = (mode: 'en' | 'iast' | 'hi'): Part[] => kootaRows(a, mode, D).find((r) => r.name === 'grahaMaitri')?.between?.parts ?? []
    // A name as [text, lang]; a word in the varies mark (`OpenWord`) or an empty value (`NoneValue`), never in a
    // relation, would show as itself and fail.
    const said = (p: Part): string | [string, string | undefined] | OpenWord | NoneValue => (typeof p === 'string' || 'word' in p || 'none' in p ? p : [p.text, p.lang])
    expect(rel('en').map(said)).toEqual([['Neutral', undefined], ' / ', ['Enemy', undefined]])
    expect(rel('iast').map(said)).toEqual([['Sama', 'sa-Latn'], ' / ', ['Śatru', 'sa-Latn']])
    expect(rel('hi').map(said)).toEqual([['सम', 'sa-Deva'], ' / ', ['शत्रु', 'sa-Deva']])
    // Each word's title: its other forms and the direction it is read in; the cell's title the whole sentence.
    expect(rel('iast').filter((p) => typeof p !== 'string').map((p) => (typeof p === 'string' || 'word' in p || 'none' in p ? p : p.other))).toEqual([
      'सम · neutral: Mercury regards Mars as neutral (naisargika)',
      'शत्रु · enemy: Mars regards Mercury as an enemy (naisargika)',
    ])
    expect(ra.find((r) => r.name === 'grahaMaitri')?.between?.title).toBe('Mercury regards Mars as neutral; Mars regards Mercury as an enemy (naisargika)')
    // The cells of the e2e's pair (S3 §10.2 step 3), in English label mode.
    expect(ra.map((r) => [r.bride?.text, r.groom?.text])).toEqual([
      ['Śūdra', 'Brāhmaṇa'],
      ['Mānava', 'Kīṭa'],
      ['Punarvasu', 'Jyeṣṭhā'],
      ['Cat', 'Deer'],
      ['Mercury', 'Mars'],
      ['Deva', 'Rākṣasa'],
      ['Gemini', 'Scorpio'],
      ['Ādi', 'Ādi'],
    ])
    expect(ra[0]?.rule.label).toBe('Groom equal or higher 1')
    expect(ra.map((r) => r.max)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    // Devanagari numerals: the box and the maximum, never the "½".
    const deva = kootaRows(a, 'hi', DEVA)
    expect(between(deva, 'tara').startsWith('३/८ ')).toBe(true)
    expect(deva.find((r) => r.name === 'yoni')?.bride?.lang).toBe('sa-Deva')
  })

  it('6. kujaHalf: a null is never “no”; an unavailable reference is not assessed; cancellation lines', () => {
    const base: KujaResult = {
      houseSet: 'lagneVyaye',
      houseBasis: 'wholeSign',
      houses: [1, 2, 4, 7, 8, 12],
      references: ['As', 'Mo', 'Ve'],
      unavailable: ['As'],
      byReference: {
        As: { houses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], inSet: null, cancelledBy: [], cancelled: null },
        Mo: { houses: [11, 12], inSet: null, cancelledBy: [], cancelled: null },
        Ve: { houses: [2], inSet: true, cancelledBy: [], cancelled: false },
      },
      cancellations: [
        { ruleId: 'KUJA-X-JU-ME', source: '', applies: true, references: ['As', 'Mo'], holds: 'always' },
        { ruleId: 'KUJA-X-LEO-AQ', source: '', applies: false, references: [], holds: 'sometimes' },
      ],
    }
    const unknown = { input: { timeKnown: false } } as Pick<ChartResult, 'input'>
    const known = { input: {} } as Pick<ChartResult, 'input'>
    const h = kujaHalf(base, unknown, CALC, 'en', 'latin')
    expect(h.rows.map((r) => [r.ref, r.unavailable, r.marsIn, r.inSet, r.cancelled])).toEqual([
      ['As', true, housesText(base.byReference.As?.houses ?? [], 'latin'), 'undetermined', 'cancellation undetermined'],
      ['Mo', false, '11th or 12th', 'undetermined', 'cancellation undetermined'],
      ['Ve', false, '2nd', 'yes', 'no'],
    ])
    // Mars in states the day's houses in words, which no moment of the day changes: the row carries nothing that would
    // mark it (ruling W14; it was a "varies" tag beside the words that already said so).
    expect(h.rows.every((r) => !('varies' in r))).toBe(true)
    const cancelledAs = kujaHalf({ ...base, byReference: { ...base.byReference, As: { houses: [1], inSet: null, cancelledBy: ['KUJA-X-JU-ME'], cancelled: true } } }, unknown, CALC, 'en', 'latin')
    expect(cancelledAs.rows[0]?.cancelled).toBe('yes, whatever the house')
    // A reference out of the set has no Cancelled cell ("—"); no null reads "no", "absent" or "not in the set".
    const out = kujaHalf({ ...base, byReference: { ...base.byReference, Ve: { houses: [2], inSet: false, cancelledBy: [], cancelled: false } } }, unknown, CALC, 'en', 'latin')
    expect(out.rows[2]?.cancelled).toBeNull()
    for (const r of [...h.rows, ...cancelledAs.rows]) if (r.ref !== 'Ve') expect([r.inSet, r.cancelled]).not.toContain('no')
    expect(housesText([11, 12, 1], 'latin')).toBe('11th, 12th or 1st')
    // Under Devanagari numerals the houses are words (U6 §1 Numerals: words replace an ordinal that would meet a
    // Devanagari digit; S2 §6's `ordinalText`, as the Yogas view writes "eleventh"). This line pinned "११th or १२th", a
    // Devanagari figure with a Latin suffix that no other view writes (Wave 2A QA).
    expect(housesText([11, 12], 'devanagari')).toBe('eleventh or twelfth')
    expect(housesText([11, 12, 1], 'devanagari')).toBe('eleventh, twelfth or first')
    expect(housesText([7], 'devanagari')).toBe('seventh')
    for (let n = 1; n <= 12; n++) {
      expect(housesText([n], 'devanagari'), `house ${n}`).toBe(ordinalText(n, 'devanagari'))
      expect(housesText([n], 'devanagari'), `house ${n}`).not.toMatch(/[0-9०-९]/)
    }
    expect(kujaHalf(base, unknown, CALC, 'en', 'devanagari').rows.map((r) => r.marsIn)).toEqual([housesText(base.byReference.As?.houses ?? [], 'devanagari'), 'eleventh or twelfth', 'second'])
    const line = (half: ReturnType<typeof kujaHalf>, id: string): string => {
      const l = half.lines.find((x) => x.ruleId === id)
      if (!l) return ''
      const o = l.outcome
      return o.kind === 'cancels' ? `cancels it from ${text(o.refs)}` : o.kind
    }
    expect(line(h, 'KUJA-X-JU-ME')).toBe('cancels it from the Lagna (whatever the house) and the Moon')
    expect(line(kujaHalf(base, unknown, CALC, 'iast', 'latin'), 'KUJA-X-JU-ME')).toBe('cancels it from Lagna (whatever the house) and Candra')
    // 'sometimes' with the time unknown: it holds in some possibilities, from no reference all day: "undetermined", as
    // the table's "cancellation undetermined" for the same day-dependence (rulings W16, W17).
    expect(line(h, 'KUJA-X-LEO-AQ')).toBe('undetermined')
    // The engine's `holds` (compatibility §4.5): 'never' is a certain "does not apply" with the time unknown too (cohesion:
    // "Mars in Leo or Aquarius — not shown to hold all day" with Mars in Sagittarius all day); 'sometimes' is not a "no".
    const held = (holds: 'never' | 'sometimes'): KujaResult => ({ ...base, cancellations: base.cancellations.map((c) => (c.applies ? { ...c, holds: 'always' as const } : { ...c, holds })) })
    expect(line(kujaHalf(held('never'), unknown, CALC, 'en', 'latin'), 'KUJA-X-LEO-AQ')).toBe('no')
    expect(line(kujaHalf(held('never'), known, CALC, 'en', 'latin'), 'KUJA-X-LEO-AQ')).toBe('no')
    expect(line(kujaHalf(held('sometimes'), unknown, CALC, 'en', 'latin'), 'KUJA-X-LEO-AQ')).toBe('undetermined')
    expect(line(kujaHalf(held('never'), unknown, CALC, 'en', 'latin'), 'KUJA-X-JU-ME')).toBe('cancels it from the Lagna (whatever the house) and the Moon')
    const none = { ...base, byReference: { As: { houses: [3], inSet: false, cancelledBy: [], cancelled: false }, Mo: { houses: [3], inSet: false, cancelledBy: [], cancelled: false }, Ve: { houses: [3], inSet: false, cancelledBy: [], cancelled: false } } }
    expect(line(kujaHalf(none, known, CALC, 'en', 'latin'), 'KUJA-X-LEO-AQ')).toBe('nothing')
    expect(h.lines[0]?.label).toBe(ruleCopy('KUJA-X-JU-ME').label)
    expect(h.moreOff).toBe('3 more cancellations are turned off in Settings')
    expect(kujaHalf({ ...base, cancellations: [] }, known, CALC, 'en', 'latin').noneEnabled).toBe(true)
  })

  it('6. E11-KUJA-DAY-01: the bride’s half equals the vector’s printed facts (lines without the engine’s `holds`)', () => {
    // The bride's `holds` over the same day and pair (E11-VARIES-01, compatibility §4.5).
    const HOLDS = vector('E11-VARIES-01').expected['brideKujaHolds'] as Record<string, 'always' | 'sometimes' | 'never'>
    const exp = vector('E11-KUJA-DAY-01').expected['bride'] as {
      unavailable: ('As' | 'Mo' | 'Ve')[]
      byReference: Record<'As' | 'Mo' | 'Ve', { houses: number[]; inSet: boolean | null; cancelledBy: string[]; cancelled: boolean | null }>
      cancellations: Record<string, ('As' | 'Mo' | 'Ve')[]>
    }
    const k: KujaResult = {
      houseSet: 'lagneVyaye',
      houseBasis: 'wholeSign',
      houses: [1, 2, 4, 7, 8, 12],
      references: ['As', 'Mo', 'Ve'],
      unavailable: exp.unavailable,
      byReference: exp.byReference,
      cancellations: Object.entries(exp.cancellations).map(([ruleId, references]) => ({ ruleId, source: '', applies: references.length > 0, references, holds: HOLDS[ruleId] ?? 'always' })),
    }
    const h = kujaHalf(k, { input: { timeKnown: false } } as Pick<ChartResult, 'input'>, CALC, 'en', 'latin')
    expect(h.rows.map((r) => [r.from.text, r.unavailable, r.unavailable ? null : r.marsIn, r.inSet, r.cancelled])).toEqual([
      ['Lagna', true, null, 'undetermined', 'yes, whatever the house'],
      ['Moon', false, '11th or 12th', 'undetermined', 'yes'],
      ['Venus', false, '2nd', 'no', null],
    ])
    const ju = h.lines.find((l) => l.ruleId === 'KUJA-X-JU-ME')
    expect(ju?.outcome.kind === 'cancels' ? text(ju.outcome.refs) : ju?.outcome.kind).toBe('the Lagna (whatever the house) and the Moon')
    expect(h.lines.filter((l) => l.ruleId !== 'KUJA-X-JU-ME').map((l) => [l.ruleId, l.outcome.kind])).toEqual([
      ['KUJA-X-HOUSE-SIGN', 'undetermined'],
      ['KUJA-X-LEO-AQ', 'no'],
      ['KUJA-X-OWN-EXALT', 'no'],
      ['KUJA-X-YUTI-JU-MO', 'no'],
    ])
  })

  it('7. the Kuja doṣa basis: unavailable and undetermined references said so (E11-KUJA-DAY-01)', () => {
    const k = (unavailable: KujaResult['unavailable']): KujaResult => ({ unavailable }) as KujaResult
    const m = {
      profiles: { bride: BHAGALPUR, groom: CHAIBASA },
      doshas: [{ ruleId: 'DOSHA-KUJA', present: true, basis: 'As?,Mo?/As,Mo,Ve', exceptions: [{ ruleId: 'KUJA-X-SAMYA', source: '', applies: null }] }],
      kuja: { bride: k(['As']), groom: k([]) },
    } as unknown as MatchResult
    const [row] = doshaRows(m, CALC, 'en', D)
    expect(text(row?.basis.parts ?? [])).toBe('Lagna not assessed, Moon undetermined / Lagna, Moon, Venus')
    // W16: "undetermined" is a word in the shared varies mark (`OpenWord`), as the State column's; "not assessed" (the
    // engine leaves the Lagna out: certain) and the reference names (which never vary) are plain.
    const kinds = (parts: readonly Part[]): string[] => parts.map((p) => (typeof p === 'string' ? `"${p}"` : 'none' in p ? `(${p.text}: ${p.title})` : 'word' in p ? `[${p.text}]` : p.open ? `{${p.text}}` : p.text))
    expect(kinds(row?.basis.parts ?? []).join('')).toBe('Lagna" not assessed"", "Moon" "[undetermined]" / "Lagna", "Moon", "Venus')
    expect(row?.halves?.map((h) => h.map(kinds))).toEqual([
      [
        ['Lagna', '" not assessed"'],
        ['Moon', '" "', '[undetermined]'],
      ],
      [['Lagna'], ['Moon'], ['Venus']],
    ])
    expect([row?.state, row?.exceptions[0]?.state, row?.moreOff]).toEqual(['present', 'undetermined', null])
    expect(row?.rule.source).not.toBe('')
    // W15: a partner with no reference in the set (the engine's `-`) has the empty value of every view, the shared
    // `None` ("—" spoken "none", why in its title), as the Kuja panel's out-of-set Cancelled cells: never the word
    // "none", which wrote the same empty fact a second way on one screen ("none / Lagna, Venus", "none / none"). One
    // empty half is the bride's (or groom's) own value in the halves grammar of "Ādi / Ādi", not a "—" before words.
    const kujaRow = (basis: string): DoshaRow | undefined => doshaRows({ ...m, doshas: [{ ruleId: 'DOSHA-KUJA', present: basis !== '-/-', basis, exceptions: [] }] } as unknown as MatchResult, CALC, 'en', D)[0]
    const one = kujaRow('-/As,Ve')
    expect(text(one?.basis.parts ?? [])).toBe('— / Lagna, Venus')
    expect(one?.halves?.map((h) => h.map(kinds))).toEqual([[['(—: No reference has Mars in the set)']], [['Lagna'], ['Venus']]])
    expect(kujaRow('As/-')?.halves?.map((h) => h.map(kinds))).toEqual([[['Lagna']], [['(—: No reference has Mars in the set)']]])
    // Both empty: the whole cell is one empty value (no halves), never "— / —".
    const both = kujaRow('-/-')
    expect([both?.halves, both?.basis.parts.map((p) => (typeof p !== 'string' && 'none' in p ? [p.text, p.title] : p)), both?.state]).toEqual([null, [['—', 'No reference of either partner has Mars in the set']], 'absent'])
  })

  it('12. moreOff: the defaults leave no doṣa exception and three Kuja cancellations off; none said under an absent doṣa', () => {
    expect((['nadi', 'bhakoot', 'gana', 'kuja'] as const).map((x) => moreOff(x, CALC))).toEqual([0, 0, 0, 3])
    expect(moreOffText(3, 'cancellation', 'latin')).toBe('3 more cancellations are turned off in Settings')
    expect(moreOffText(0, 'exception', 'latin')).toBeNull()
    const oneOff = mergeCalcSettings({ matching: { doshas: { bhakootExceptions: CALC.matching.doshas.bhakootExceptions.slice(1) } } })
    const bhakoot = (present: boolean | null): MatchResult => ({ profiles: { bride: BHAGALPUR, groom: CHAIBASA }, doshas: [{ ruleId: 'DOSHA-BHAKOOT', present, basis: '6/8', exceptions: [] }] }) as unknown as MatchResult
    expect(doshaRows(bhakoot(true), oneOff, 'en', D)[0]?.moreOff).toBe('1 more exception is turned off in Settings')
    expect(doshaRows(bhakoot(null), oneOff, 'en', D)[0]?.moreOff).toBe('1 more exception is turned off in Settings')
    expect(doshaRows(bhakoot(false), oneOff, 'en', D)[0]?.moreOff).toBeNull()
    expect(doshaRows(bhakoot(true), CALC, 'en', D)[0]?.moreOff).toBeNull()
  })

  it('13. the condition every Bhakūṭa exception shares is said under them: the nāḍīs differ (S3 §3.7; compatibility §3.2)', () => {
    // E11-TOTAL-02, the e2e's seed pair: both nāḍīs Ādi, so no Bhakūṭa exception counts, though the navāṃśa lords on the
    // cards above, Mars (Aries) and Jupiter (Pisces), are mutual naisargika friends (Wave 2A residue: "Navāṃśa lords the
    // same or mutual friends — does not apply" read as the app's error, the condition being said only in Settings).
    const kootas = ashtakoota(BHAGALPUR, CHAIBASA, CALC)
    const noKuja = { references: [], unavailable: [], byReference: {} } as unknown as KujaResult
    const partner = (profile: typeof BHAGALPUR): MatchPartner => ({ profile, navamsaLordStrong: false, kuja: noKuja, kujaStatus: { has: false, cancelled: false }, moonSpeed: 13, timeKnown: true, unknownTimeCounts: null })
    const pair = (groom: typeof CHAIBASA): MatchResult => ({ ...matchOf(BHAGALPUR, groom), doshas: [nadiDosha(BHAGALPUR, groom, kootas, CALC), bhakootDosha(partner(BHAGALPUR), partner(groom), kootas, CALC), ganaDosha(BHAGALPUR, groom, kootas, CALC)] }) as MatchResult
    const amsha = (m: MatchResult): string | undefined => doshaRows(m, CALC, 'en', D)[1]?.exceptions.find((e) => e.ruleId === 'BHAKOOT-X-AMSHESHA-MAITRI')?.state
    const m = pair(CHAIBASA)
    expect([BHAGALPUR.nadi, CHAIBASA.nadi, BHAGALPUR.navamsaLord, CHAIBASA.navamsaLord, kootas.bhakoot.basis]).toEqual(['Adi', 'Adi', 'Ma', 'Ju', '6/8'])
    expect(amsha(m)).toBe('does not apply')
    // The rule the sentence states, read from the engine: the same Moons with the groom's nāḍī alone made different,
    // and the navāṃśa lords' friendship then counts.
    expect(amsha(pair({ ...CHAIBASA, nadi: 'Madhya' }))).toBe('applies')
    const note = 'Each exception counts only when the nāḍīs differ (Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32).'
    expect(EXCEPTION_NOTES).toEqual({ 'DOSHA-BHAKOOT': note })
    expect(doshaRows(m, CALC, 'en', D).map((r) => [r.ruleId, r.note])).toEqual([
      ['DOSHA-NADI', null],
      ['DOSHA-BHAKOOT', note],
      ['DOSHA-GANA', null],
    ])
    // The settings catalogue says the same condition on the same authority, so the two cannot drift apart.
    const [, condition, work, verse] = /^Each exception (counts only when the nāḍīs differ) \((Pīyūṣadhārā) on (Muhūrta Cintāmaṇi 6\.32)\)\.$/.exec(note) ?? []
    const help = catalogueItem('matching.doshas.bhakootExceptions').help
    expect([condition, work, verse].every((x) => !!x && help.includes(x)), help).toBe(true)
    // Every mode and both numerals: the sentence is English prose with IAST names, and the verse a citation in Latin digits.
    for (const mode of ['en', 'iast', 'hi'] as const) for (const d of [D, DEVA]) expect(doshaRows(m, CALC, mode, d)[1]?.note, `${mode} ${d.format.numerals}`).toBe(note)
    // Only under listed exceptions: none under an absent Bhakūṭa (no exception is listed), none when the settings turn
    // every one off (the "8 more exceptions" row alone), and one under an undetermined Bhakūṭa.
    const bhakoot = (present: boolean | null, n: number): MatchResult =>
      ({ profiles: m.profiles, doshas: [{ ruleId: 'DOSHA-BHAKOOT', present, basis: '6/8', exceptions: BHAKOOT_EXCEPTIONS.slice(0, n).map((r) => ({ ruleId: r.ruleId, source: r.source, applies: present === null ? null : false })) }] }) as unknown as MatchResult
    const allOff = mergeCalcSettings({ matching: { doshas: { bhakootExceptions: [] } } })
    expect(doshaRows(bhakoot(false, 0), CALC, 'en', D)[0]?.note).toBeNull()
    expect([doshaRows(bhakoot(true, 0), allOff, 'en', D)[0]?.note, doshaRows(bhakoot(true, 0), allOff, 'en', D)[0]?.moreOff]).toEqual([null, '8 more exceptions are turned off in Settings'])
    expect(doshaRows(bhakoot(null, 8), CALC, 'en', D)[0]?.note).toBe(note)
  })

  it('14. the Doṣa table as drawn: the condition row right under the Bhakūṭa exceptions; the Kuja Basis empty values (W15)', async () => {
    type El = ReturnType<typeof createElement>
    const { Doshas } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Compare' + '.tsx')) as { Doshas: (p: { rows: readonly DoshaRow[] }) => El }
    const kootas = ashtakoota(BHAGALPUR, CHAIBASA, CALC)
    const noKuja = { references: [], unavailable: [], byReference: {} } as unknown as KujaResult
    const partner = (profile: typeof BHAGALPUR): MatchPartner => ({ profile, navamsaLordStrong: false, kuja: noKuja, kujaStatus: { has: false, cancelled: false }, moonSpeed: 13, timeKnown: true, unknownTimeCounts: null })
    const kuja = (basis: string): MatchResult['doshas'][number] => ({ ruleId: 'DOSHA-KUJA', present: basis !== '-/-', basis, exceptions: [] }) as unknown as MatchResult['doshas'][number]
    const m = (basis: string): MatchResult =>
      ({ ...matchOf(BHAGALPUR, CHAIBASA), kuja: { bride: noKuja, groom: noKuja }, doshas: [nadiDosha(BHAGALPUR, CHAIBASA, kootas, CALC), bhakootDosha(partner(BHAGALPUR), partner(CHAIBASA), kootas, CALC), ganaDosha(BHAGALPUR, CHAIBASA, kootas, CALC), kuja(basis)] }) as MatchResult
    const html = (basis: string): string => renderToStaticMarkup(createElement(Doshas, { rows: doshaRows(m(basis), CALC, 'en', D) }))
    const strip = (x: string): string => x.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    // What the eye reads (the visually hidden words left out) and what is spoken (the aria-hidden glyphs left out).
    const drawn = (x: string): string => strip(x.replace(/<span class="visually-hidden sr-text">[^<]*<\/span>/g, ''))
    const spoken = (x: string): string => strip(x.replace(/<span aria-hidden="true">[^<]*<\/span>/g, ''))
    const one = html('-/As,Ve')
    const rows = [...one.matchAll(/<tr class="([^"]+)">(.*?)<\/tr>/g)].map((x) => ({ kind: x[1], cells: x[2] ?? '' }))
    // The Bhakūṭa group (its doṣa row and eight exceptions), then the condition row, then the Gaṇa doṣa.
    expect(rows.map((r) => r.kind).join(' ')).toBe(['dosha', ...Array(3).fill('exc'), 'dosha', ...Array(8).fill('exc'), 'note', 'dosha', ...Array(3).fill('exc'), 'dosha'].join(' '))
    const noteRow = rows.find((r) => r.kind === 'note')?.cells ?? ''
    expect(noteRow.startsWith('<td colSpan="4">')).toBe(true)
    expect(strip(noteRow)).toBe('Each exception counts only when the nāḍīs differ (Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32).')
    // Its IAST words in sa-Latn (the shared Txt's runs), the verse kept on one line.
    for (const w of ['nāḍīs', 'Pīyūṣadhārā', 'Muhūrta Cintāmaṇi']) expect(noteRow).toMatch(new RegExp(`<span lang="sa-Latn">[(]?${w}</span>`))
    expect(noteRow).toContain('<span class="nowrap">6.32</span>')
    // The Kuja Basis: the bride's half is the shared empty value ("—" in text-3, spoken "none", why in its title), then
    // the groom's references, in the halves grammar; the word "none" is never drawn.
    const basis = (x: string): string => /<td class="basis">(.*?)<\/td>/g.exec(x.slice(x.lastIndexOf('<tr class="dosha">')))?.[1] ?? ''
    const half = basis(one)
    expect([drawn(half), spoken(half)]).toEqual(['— / Lagna, Venus', 'none / Lagna, Venus'])
    expect(half).toContain('<span class="t3" title="No reference has Mars in the set"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>')
    // Neither partner with a reference: one empty value for the cell, not "— / —".
    const both = basis(html('-/-'))
    expect([drawn(both), spoken(both)]).toEqual(['—', 'none'])
    expect(both).toBe('<span class="t3" title="No reference of either partner has Mars in the set"><span aria-hidden="true">—</span><span class="visually-hidden sr-text">none</span></span>')
  })

  // Added (W2R residue, final-crops 1060): an open count's box drew its own dotted rule 1 px under the baseline (an atomic
  // box, which the mark around it does not underline), and the slash of "10/4" ran through it. The box is now the shared
  // varies mark on a framed code (`tag vy`), which base.css's one rule for a marked tag or badge draws inside the frame;
  // the figure is drawn `aria-hidden` and spoken from a visually hidden copy. Amended (Wave 2A residue, QA finS3-f2-pre
  // 58, 59): base.css draws an inline mark's rule as a background of the mark's own box, so a mark around the box and its
  // words ruled under the box's corners and across the 6 px between them, and its `.vy *` rule put out the frame's own
  // rule; each mark now holds only what it marks: the box (titled) beside the words' own mark, never inside it, and the
  // count says ", varies with birth time" once, after its last part. A certain box is the plain box it always was.
  it('15. an open count’s box is the shared marked frame beside its words’ mark, said once; a certain box is plain (W16, W18)', async () => {
    type El = ReturnType<typeof createElement>
    const { Doshas } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Compare' + '.tsx')) as { Doshas: (p: { rows: readonly DoshaRow[] }) => El }
    const kootas = ashtakoota(BHAGALPUR, CHAIBASA, CALC)
    const noKuja = { references: [], unavailable: [], byReference: {} } as unknown as KujaResult
    const partner = (profile: typeof BHAGALPUR): MatchPartner => ({ profile, navamsaLordStrong: false, kuja: noKuja, kujaStatus: { has: false, cancelled: false }, moonSpeed: 13, timeKnown: true, unknownTimeCounts: null })
    const m = { ...matchOf(BHAGALPUR, CHAIBASA), kuja: { bride: noKuja, groom: noKuja }, doshas: [bhakootDosha(partner(BHAGALPUR), partner(CHAIBASA), kootas, CALC)] } as MatchResult
    const basisOf = (mr: MatchResult, unknown: { bride: boolean; groom: boolean }): string =>
      /<td class="basis">([\s\S]*?)<\/td>/.exec(renderToStaticMarkup(createElement(Doshas, { rows: doshaRows(mr, CALC, 'en', D, unknown) })))?.[1] ?? ''
    const basis = (unknown: { bride: boolean; groom: boolean }): string => basisOf(m, unknown)
    const count = kootas.bhakoot.basis
    expect(count).toMatch(/^\d+\/\d+$/)
    const strip = (x: string): string => x.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    const drawn = (x: string): string => strip(x.replace(/<span class="visually-hidden[^"]*">[^<]*<\/span>/g, ''))
    const spoken = (x: string): string => strip(x.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, ''))
    // Known times: the plain box, no mark anywhere in the cell.
    const certain = basis({ bride: false, groom: false })
    expect(certain.startsWith(`<span class="cmp-bt"><span class="cmp-nm num">${count}</span>`)).toBe(true)
    expect(certain).not.toMatch(/\bvy\b|\btag\b/)
    // The bride's time unknown (her Moon's sign open all day). This pair's count has its term (E11-TOTAL-02's Bhakūṭa
    // gives 0, a ṣaṣṭhāṣṭaka, navātmaja or dvirdvādaśa count): the box first, the marked frame with its figure drawn
    // aria-hidden and spoken from a copy, titled, never inside a mark; then the term in a mark of its own, titled alike,
    // holding no box; one ", varies with birth time", the words' mark's last child.
    const open = basis({ bride: true, groom: false })
    const title = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
    const frame = `<span class="cmp-nm tag vy" title="${title}"><span aria-hidden="true" class="num">${count}</span><span class="visually-hidden">${count}</span></span>`
    expect(open.startsWith(`<span class="cmp-bt">${frame}<span class="vy" title="${title}"><span class="t3">`)).toBe(true)
    expect(open.match(/class="[^"]*\bvy\b[^"]*"/g)).toEqual(['class="cmp-nm tag vy"', 'class="vy"'])
    expect(open.slice(frame.length).includes('cmp-nm')).toBe(false)
    expect(open.match(/varies with birth time/g)).toHaveLength(1)
    expect(open.endsWith('<span class="visually-hidden sr-text">, varies with birth time</span></span></span>')).toBe(true)
    // What the eye reads and what is spoken are the same count as the plain box's, the mark's words after it.
    expect(drawn(open)).toBe(drawn(certain))
    expect(spoken(open)).toBe(`${spoken(certain)}, varies with birth time`)
    // A count with no term (E11-VARIES-01's 10/4): the box is the count's only mark, and it says the words itself.
    const bare = { ...m, doshas: m.doshas.map((x) => ({ ...x, basis: '10/4' })) } as MatchResult
    const bareCertain = basisOf(bare, { bride: false, groom: false })
    expect(bareCertain).toBe('<span class="cmp-bt"><span class="cmp-nm num">10/4</span></span>')
    const bareOpen = basisOf(bare, { bride: true, groom: false })
    expect(bareOpen).toBe(
      `<span class="cmp-bt"><span class="cmp-nm tag vy" title="${title}"><span aria-hidden="true" class="num">10/4</span><span class="visually-hidden">10/4</span><span class="visually-hidden sr-text">, varies with birth time</span></span></span>`,
    )
    expect([drawn(bareOpen), spoken(bareOpen)]).toEqual(['10/4', '10/4, varies with birth time'])
  })
})

describe('the working moment: what the unknown birth day changes is marked, and only that (S3 §6; ruling W8)', () => {
  /** A seeded generator (mulberry32), so the generated pairs are the same on every run. */
  const mulberry32 = (seed: number): (() => number) => {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  const NO_KUJA = { references: [], unavailable: [], byReference: {} } as unknown as KujaResult
  const BRIDE_UNKNOWN = { bride: true, groom: false } as const
  const KNOWN = { bride: false, groom: false } as const

  it('240 seeded pairs: each guṇa, the total, the threshold and the Moon-read doṣa states follow the engine’s own fields; Kuja and an undetermined state never', () => {
    const rand = mulberry32(20261209)
    const tri = (): boolean | null => [true, false, null][Math.floor(rand() * 3)] ?? null
    const coin = (): boolean => rand() < 0.5
    let changes = 0
    let held = 0
    let kujaUndetermined = 0
    for (let i = 0; i < 240; i++) {
      const b = moonProfile(rand() * 360)
      const g = moonProfile(rand() * 360)
      const kootas = ashtakoota(b, g, CALC)
      const total = kootaTotal(kootas)
      const partner = (profile: typeof b): MatchPartner => ({ profile, navamsaLordStrong: rand() < 0.5, kuja: NO_KUJA, kujaStatus: { has: tri(), cancelled: tri() }, moonSpeed: 13, timeKnown: false, unknownTimeCounts: null })
      const pb = partner(b)
      const pg = partner(g)
      // A result without the §5.2.1 fields (a hand-built or mock one: "absent = not computed, say may").
      const bare = {
        profiles: { bride: b, groom: g },
        kootas,
        total,
        max: 36,
        partial: true,
        threshold: thresholdOf(total),
        doshas: [nadiDosha(b, g, kootas, CALC), bhakootDosha(pb, pg, kootas, CALC), ganaDosha(b, g, kootas, CALC), kujaDosha(pb, pg)],
        kuja: { bride: NO_KUJA, groom: NO_KUJA },
        warnings: [],
      } as unknown as MatchResult
      for (const unknown of [BRIDE_UNKNOWN, KNOWN]) {
        const wm = unknown.bride
        const may = wm ? 'may' : null
        expect(kootaRows(bare, 'en', D, unknown).map((r) => r.varies)).toEqual(Array(8).fill(may))
        expect(thresholdText(bare, 'latin', wm).endsWith(' at the working moment')).toBe(wm)
        expect(matchAnnouncement(bare, 'latin', wm).includes(' at the working moment')).toBe(wm)
        for (const r of doshaRows(bare, CALC, 'en', D, unknown)) {
          const moon = r.ruleId !== 'DOSHA-KUJA'
          expect(r.varies, `${i} ${r.ruleId} ${r.state}`).toBe(moon && r.state !== 'undetermined' ? may : null)
          for (const e of r.exceptions) expect(e.varies, `${i} ${e.ruleId} ${e.state}`).toBe(moon && e.state !== 'undetermined' ? may : null)
        }
      }
      // The engine's fields, as computeMatch sets them: each value is marked exactly when its field is true.
      const kv = Object.fromEntries(Object.keys(kootas).map((k) => [k, coin()])) as Record<KootaName, boolean>
      const m = {
        ...bare,
        kootas: Object.fromEntries(Object.entries(kootas).map(([k, x]) => [k, { ...x, varies: kv[k as KootaName] }])),
        totalVaries: coin(),
        threshold: { ...bare.threshold, meetsVaries: coin() },
        doshas: bare.doshas.map((d) => (d.ruleId === 'DOSHA-KUJA' ? d : { ...d, varies: coin(), exceptions: d.exceptions.map((e) => ({ ...e, varies: coin() })) })),
      } as MatchResult
      for (const unknown of [BRIDE_UNKNOWN, KNOWN]) {
        const wm = unknown.bride
        const rows = kootaRows(m, 'en', D, unknown)
        expect(rows.map((r) => r.varies)).toEqual(KOOTA_NAMES.map((k) => (kv[k] ? 'changes' : null)))
        expect(thresholdText(m, 'latin', wm).endsWith(' at the working moment')).toBe(m.threshold.meetsVaries)
        expect(matchAnnouncement(m, 'latin', wm).includes(' at the working moment')).toBe(m.totalVaries)
        const ds = doshaRows(m, CALC, 'en', D, unknown)
        for (const [j, r] of ds.entries()) {
          const d = m.doshas[j]
          if (!d) throw new Error('doṣa missing')
          const moon = r.ruleId !== 'DOSHA-KUJA'
          expect(r.varies, `${i} ${r.ruleId} ${r.state}`).toBe(moon && d.present !== null && d.varies ? 'changes' : null)
          for (const [x, e] of r.exceptions.entries()) expect(e.varies, `${i} ${e.ruleId}`).toBe(moon && d.exceptions[x]?.applies !== null && d.exceptions[x]?.varies ? 'changes' : null)
          if (r.varies === 'changes') changes++
          if (moon && r.varies === null && r.state !== 'undetermined') held++
          if (!moon && (r.state === 'undetermined' || r.exceptions.some((e) => e.state === 'undetermined'))) kujaUndetermined++
        }
        const none = ds.every((r) => r.state === 'absent')
        const moment = ds.some((r) => r.varies !== null)
        expect(doshaNote(ds).startsWith(none ? (moment ? 'No doṣa is present at the working moment. ' : 'No doṣa is present. ') : 'Listed apart')).toBe(true)
      }
    }
    // The generated pairs reach every kind: a Moon-read state the day changes, one it holds all day, and Kuja left to
    // the engine's own "undetermined".
    expect([changes > 0, held > 0, kujaUndetermined > 0]).toEqual([true, true, true])
  })

  it('a shown chart with an unknown birth time puts the match at the working moment; the words', () => {
    const known = { input: { timeKnown: true } } as Pick<ChartResult, 'input'>
    const unknown = { input: { timeKnown: false } } as Pick<ChartResult, 'input'>
    expect([atWorkingMoment(known, known), atWorkingMoment(unknown, known), atWorkingMoment(known, unknown), atWorkingMoment({ input: {} } as Pick<ChartResult, 'input'>, known)]).toEqual([false, true, true, false])
    expect([unknownOf(unknown, known), unknownOf(known, unknown), unknownOf(known, known)]).toEqual([BRIDE_UNKNOWN, { bride: false, groom: true }, KNOWN])
    expect(thresholdText({ threshold: { value: 18, meets: true, meetsVaries: false } }, 'latin')).toBe('Threshold 18 (a convention): met')
    expect(thresholdText({ threshold: { value: 18, meets: false, meetsVaries: true } }, 'devanagari', true)).toBe('Threshold १८ (a convention): not met at the working moment')
    // A total the day changes while every value meets 18 (E11-VARIES-01: 22, 24½, 20): "met", all day.
    expect(thresholdText({ threshold: { value: 18, meets: true, meetsVaries: false } }, 'latin', true)).toBe('Threshold 18 (a convention): met')
    expect(thresholdText({ threshold: { value: 18, meets: false, meetsVaries: true } }, 'latin', true)).toBe('Threshold 18 (a convention): not met at the working moment')
    expect(matchAnnouncement({ total: 24.5, max: 36, partial: true, totalVaries: true }, 'latin', true)).toBe('Aṣṭakūṭa: 24 and a half of 36 guṇas at the working moment, partial.')
    expect(matchAnnouncement({ total: 24.5, max: 36, partial: true, totalVaries: false }, 'latin', true)).toBe('Aṣṭakūṭa: 24 and a half of 36 guṇas, partial.')
    // The engine says which values the day changes: their mark has the shared unknown-time title (ruling W16, one
    // grammar for "varies" on every surface; it was a word tag with a title of its own); "may" only where it did not say.
    expect([vary(true, true), vary(false, true), vary(undefined, true), vary(undefined, false), vary(true, false)]).toEqual(['changes', null, 'may', null, 'changes'])
    expect(varyTitle('changes')).toBe(VARIES_TITLE)
    expect(varyTitle('may')).toBe(VARIES_MAY_TITLE)
    expect(VARIES_TITLE).toMatch(/\bchanges\b/)
    expect(VARIES_TITLE).not.toMatch(/\bmay\b/)
    // The "may" title is the shared title's own words up to its claim, then "may give another" in its place: never the
    // claim that the value changes, which the engine has not made.
    const lead = VARIES_TITLE.slice(0, VARIES_TITLE.indexOf(', and '))
    expect(lead).toBe('The birth time is unknown: this is the working chart’s value')
    expect(VARIES_MAY_TITLE).toBe(`${lead}, and another time of that day may give another.`)
    expect(VARIES_MAY_TITLE).not.toMatch(/\bchanges\b/)
    // "undetermined" is no working chart's value (the QA finding: at the working moment the bride's Mars of
    // E11-KUJA-DAY-01 is 12th from her Moon, in the set), so its title says what the moments of the day do instead.
    expect(UNDETERMINED_TITLE).toBe('The birth time is unknown: this holds at some times of that day and not at others.')
    expect(UNDETERMINED_TITLE).not.toMatch(/working chart’s value|working moment/)
  })
})

// ---------------------------------------------------------------------------------------------------
// The card's Moon line on an unknown birth time: every fact the day leaves open is marked, and only those (cohesion
// round: "Dhaniṣṭhā 2 | Navāṃśa Virgo | Lords Saturn, Mercury" stated as certain beside one tag on the Moon).
// ---------------------------------------------------------------------------------------------------

describe('the Moon line of an unknown birth time (S3 §3.3)', () => {
  initEphemeris(resolve('resources/ephe'))
  const S = { ...CALC }
  const unknownChart = (y: number, m: number, d: number, place: ChartInput['place']): ChartResult =>
    computeChart({ name: 'x', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone', timeKnown: false }, S, { sensitivity: false })
  const DELHI: ChartInput['place'] = { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' }
  const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
  /** What the Moon's arc over the day covers, by plain arithmetic on the engine's arc ends (UT-8): signs, nakṣatra pādas, navāṃśas. */
  const covered = (lo: number, hi: number, width: number): number[] => {
    const out: number[] = []
    for (let k = Math.floor(lo / width); k * width < hi; k++) out.push(k)
    return out
  }

  const knownChart = computeChart({ name: 'k', dateTime: { year: 1990, month: 3, day: 15, hour: 14, minute: 30, second: 0 }, place: DELHI, timeMode: 'zone' }, S, { sensitivity: false })
  /** The partners of a match whose birth time is unknown. */
  const unknownIn = (bride: ChartResult, groom: ChartResult): { bride: boolean; groom: boolean } => ({ bride: bride.input.timeKnown === false, groom: groom.input.timeKnown === false })

  it('E11-KUJA-DAY-01 with Delhi 1990 (E11-VARIES-01): only what the day changes is marked, from the engine’s fields', () => {
    // The vector's own day (SWE, Lahiri, printed with it): Mo Cp → Aq, Śravaṇa → Dhaniṣṭhā, 293.219° → 305.0708°.
    const day = vector('E11-KUJA-DAY-01').input['bride day (SWE, Lahiri), 1992-01-08 00:00-24:00 IST'] as { Mo: string[]; nakshatras: string[]; moonLon00h: number; moonLon24h: number }
    expect([day.Mo, day.nakshatras]).toEqual([
      ['Cp', 'Aq'],
      ['Shravana', 'Dhanishtha'],
    ])
    // The expectations are the fixture's (E11-VARIES-01, compatibility §5.2.1), read, not typed here.
    const x = vector('E11-VARIES-01').expected as {
      cells: { points: Record<KootaName, number>; total: number; taraBasis: string; bhakootBasis: string }[]
      kootaVaries: Record<KootaName, boolean>
      swappedKootaVaries: Record<KootaName, boolean>
      totalVaries: boolean
      meetsVaries: boolean
      doshaVaries: Record<string, boolean>
      ganaExceptionVaries: Record<string, boolean>
      brideOpen: Record<string, boolean>
      brideKujaHolds: Record<string, string>
    }
    const changes = (r: Record<string, boolean>): Record<string, 'changes' | null> => Object.fromEntries(Object.entries(r).map(([k, b]) => [k, b ? 'changes' : null]))
    const bride = unknownChart(1992, 1, 8, DELHI)
    const m = computeMatch(bride, knownChart, S)
    const u = unknownIn(bride, knownChart)
    // Saturn rules both of the day's signs, so Grahamaitrī holds all day and the other seven kūṭas change; the total
    // changes (22, 24½, 20) but meets 18 throughout.
    const rows = kootaRows(m, 'en', D, u)
    expect(Object.fromEntries(rows.map((r) => [r.name, r.varies]))).toEqual(changes(x.kootaVaries))
    expect(Object.fromEntries(rows.map((r) => [r.name, r.varies]))).toEqual({ varna: 'changes', vashya: 'changes', tara: 'changes', yoni: 'changes', grahaMaitri: null, gana: 'changes', bhakoot: 'changes', nadi: 'changes' })
    expect(x.cells.map((c) => c.total)).toEqual([22, 24.5, 20])
    expect([m.totalVaries, m.threshold.meets, m.threshold.meetsVaries]).toEqual([x.totalVaries, true, x.meetsVaries])
    // The roles swapped (the day as the groom's): Varṇa compares the groom's class against the bride's, and Delhi
    // 1990's Śūdra bride against a Vaiśya or Śūdra groom scores 1 all day, so Varṇa holds too.
    const sw = computeMatch(knownChart, bride, S)
    expect(Object.fromEntries(kootaRows(sw, 'en', D, unknownIn(knownChart, bride)).map((r) => [r.name, r.varies]))).toEqual(changes(x.swappedKootaVaries))
    expect(thresholdText(m, 'latin', true)).toBe('Threshold 18 (a convention): met')
    expect(matchAnnouncement(m, 'latin', true)).toBe(`Aṣṭakūṭa: ${pointsSpoken(m.total, 'latin')} of 36 guṇas at the working moment, partial.`)
    // The working moment (local noon): Dhaniṣṭhā in Capricorn, the table's second cell row.
    expect(rows.map((r) => m.kootas[r.name].points)).toEqual(rows.map((r) => x.cells[1]?.points[r.name]))
    expect(rows.map((r) => pointsText(m.kootas[r.name].points, 'latin'))).toEqual(['0', '½', '3', '1', '5', '0', '7', '8'])
    // The bride's Moon facts: every one open but the sign lord (Saturn all day); the groom (a known time) has no record.
    expect(m.profiles.bride.open).toEqual(x.brideOpen)
    expect(m.profiles.groom.open).toBeUndefined()
    // The card and the Grahas table mark one fact alike: the card's open facts are the chart's own indeterminate keys.
    expect([m.profiles.bride.open?.sign, m.profiles.bride.open?.nakshatra, m.profiles.bride.open?.navamsaSign]).toEqual([factVaries(bride, 'bodies.Mo.sign'), factVaries(bride, 'bodies.Mo.nakshatra'), factVaries(bride, 'vargas.D9.Mo')])
    const v = moonFacts(m.profiles.bride, 'en', D, true).varies
    expect(v).toEqual({ sign: true, deg: true, nakshatra: true, pada: true, navamsa: true, signLord: false, navamsaLord: true })
    expect(Object.values(moonFacts(m.profiles.groom, 'en', D, false).varies).some(Boolean)).toBe(false)
    // The navāṃśas of the printed day: Cancer to Scorpio, five lords; the sign lord Saturn all day.
    expect(covered(day.moonLon00h, day.moonLon24h, 10 / 3).map((n) => LORD[n % 12])).toEqual(['Mo', 'Su', 'Me', 'Ve', 'Ma'])
    expect(new Set(day.Mo.map((s) => LORD[['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'].indexOf(s)]))).toEqual(new Set(['Sa']))
    // Every Bride cell states a fact the day changes (the class cells too: Vaiśya → Śūdra, Jalacara → Mānava, Lion →
    // Monkey, Rākṣasa → Deva, Madhya → Antya), except Grahamaitrī's Saturn; no Groom cell is marked.
    const none = { bride: false, groom: false }
    const open = { bride: true, groom: false }
    expect(Object.fromEntries(rows.map((r) => [r.name, r.open]))).toEqual({ varna: open, vashya: open, tara: open, yoni: open, grahaMaitri: none, gana: open, bhakoot: open, nadi: open })
    expect(rows.map((r) => r.bride?.text)).toEqual(['Vaiśya', 'Jalacara', 'Dhaniṣṭhā', 'Lion', 'Saturn', 'Rākṣasa', 'Capricorn', 'Madhya'])
    // The Between counts the day changes are marked, box and words as one open fact (ruling W8; the QA finding: an
    // unmarked "2/9 Sampat / Parama-mitra" and "10/4" beside tagged guṇas): the vector's cells give Tārā 3/8 in Śravaṇa
    // and 2/9 in Dhaniṣṭhā, Bhakūṭa 10/4 in Capricorn and 9/5 in Aquarius; the working moment's are the second cell's.
    // The lords' relation (Saturn and Venus all day) is not marked.
    const between = (k: KootaName): KootaRow['between'] | undefined => rows.find((r) => r.name === k)?.between
    expect([x.cells.map((c) => c.taraBasis), x.cells.map((c) => c.bhakootBasis)]).toEqual([
      ['3/8', '2/9', '2/9'],
      ['10/4', '10/4', '9/5'],
    ])
    expect([between('tara')?.box, between('bhakoot')?.box]).toEqual([x.cells[1]?.taraBasis, x.cells[1]?.bhakootBasis])
    expect(Object.fromEntries(rows.map((r) => [r.name, r.between?.open ?? null]))).toEqual({ varna: null, vashya: null, tara: true, yoni: null, grahaMaitri: false, gana: null, bhakoot: true, nadi: null })
    expect(new Set(x.cells.map((c) => c.taraBasis)).size > 1 && new Set(x.cells.map((c) => c.bhakootBasis)).size > 1).toBe(true)
    // The Moon-read doṣas all change over the day (nāḍī only in Śravaṇa, bhakūṭa only in Aquarius, gaṇa absent only in
    // Śravaṇa); of the gaṇa exceptions, the lords' friendship and Garga's change and the same sign never holds.
    const ds = doshaRows(m, S, 'en', D, u)
    expect(Object.fromEntries(ds.slice(0, 3).map((r) => [r.ruleId, r.varies]))).toEqual(changes(x.doshaVaries))
    expect(Object.fromEntries((ds[2]?.exceptions ?? []).map((e) => [e.ruleId, e.varies]))).toEqual(changes(x.ganaExceptionVaries))
    expect(ds.map((r) => [r.ruleId, r.state, r.varies])).toEqual([
      ['DOSHA-NADI', 'absent', 'changes'],
      ['DOSHA-BHAKOOT', 'absent', 'changes'],
      ['DOSHA-GANA', 'present', 'changes'],
      ['DOSHA-KUJA', 'present', null],
    ])
    expect(ds[2]?.exceptions.map((e) => [e.ruleId, e.state, e.varies])).toEqual([
      ['GANA-X-LORDS-MAITRI', 'does not apply', 'changes'],
      ['GANA-X-GARGA', m.doshas[2]?.exceptions[1]?.applies ? 'applies' : 'does not apply', 'changes'],
      ['GANA-X-RASHI-AIKYA', 'does not apply', null],
    ])
    expect(ds[3]?.exceptions.every((e) => e.varies === null)).toBe(true)
    expect(doshaNote(ds)).toBe('Listed apart: no doṣa or exception changes the guṇas.')
    // The Bhakūṭa doṣa's Basis states the same count beside its marked state (a dotted "absent"), marked as its Between
    // cell is; the class bases carry their marks on the names, the Kuja basis on its "undetermined" (W16).
    expect([ds[1]?.basis.box, ds[1]?.basis.parts.length]).toEqual([x.cells[1]?.bhakootBasis, 0])
    expect(ds.map((r) => [r.ruleId, r.basis.open])).toEqual([
      ['DOSHA-NADI', false],
      ['DOSHA-BHAKOOT', true],
      ['DOSHA-GANA', false],
      ['DOSHA-KUJA', false],
    ])
    // The Gaṇa and Nāḍī doṣa bases name the same classes as the kūṭa cells, marked alike: the bride's, not the groom's.
    const marked = (r: (typeof ds)[number] | undefined): [string, boolean][] => (r?.halves ?? []).flat(2).flatMap((p) => (typeof p === 'string' ? [] : [[p.text, 'word' in p || ('open' in p && p.open === true)] as [string, boolean]]))
    expect([marked(ds[0]), marked(ds[2])]).toEqual([
      [
        ['Madhya', true],
        ['Antya', false],
      ],
      [
        ['Rākṣasa', true],
        ['Deva', false],
      ],
    ])
    // Her Kuja basis (E11-KUJA-DAY-01: the Lagna not assessed, the Moon's place in the set undetermined): only the word
    // "undetermined" is in the varies mark (W16), never a reference; his (a known time) marks nothing.
    expect(marked(ds[3])).toEqual([
      ['Lagna', false],
      ['Moon', false],
      ['undetermined', true],
      ['Lagna', false],
      ['Moon', false],
      ['Venus', false],
    ])
    // Her Kuja cancellations, by how much of the day each holds (compatibility §4.5's example): Jupiter or Mercury
    // cancels whatever the house; the Lagna's house exemption may hold for part of the day; Mars is never in Leo or
    // Aquarius, in its own or exaltation sign, nor with Jupiter or the Moon: a certain "does not apply".
    const half = kujaHalf(m.kuja.bride, bride, S, 'en', 'latin')
    expect(Object.fromEntries(m.kuja.bride.cancellations.map((c) => [c.ruleId, c.holds]))).toEqual(x.brideKujaHolds)
    expect(Object.fromEntries(half.lines.map((l) => [l.ruleId, l.outcome.kind]))).toEqual({ 'KUJA-X-HOUSE-SIGN': 'undetermined', 'KUJA-X-LEO-AQ': 'no', 'KUJA-X-OWN-EXALT': 'no', 'KUJA-X-YUTI-JU-MO': 'no', 'KUJA-X-JU-ME': 'cancels' })
    // A known pair: nothing marked, every line definite.
    const k = computeMatch(knownChart, knownChart, S)
    expect(kootaRows(k, 'en', D).every((r) => r.varies === null && !r.open.bride && !r.open.groom && r.between?.open !== true)).toBe(true)
    expect(doshaRows(k, S, 'en', D).every((r) => r.varies === null && !r.basis.open && r.exceptions.every((e) => e.varies === null))).toBe(true)
    expect(kujaHalf(k.kuja.bride, knownChart, S, 'en', 'latin').lines.every((l) => l.outcome.kind !== 'undetermined')).toBe(true)
  })

  it('200 seeded unknown-time days: a fact is marked exactly when the Moon’s arc over the day changes it, alike on the card and in the cells', () => {
    const PLACES: ChartInput['place'][] = [
      DELHI,
      { name: 'London', lat: 51.5, lon: -0.12, elevation: 0, tz: 'Europe/London' },
      { name: 'New York', lat: 40.71, lon: -74.0, elevation: 0, tz: 'America/New_York' },
      { name: 'Sydney', lat: -33.87, lon: 151.21, elevation: 0, tz: 'Australia/Sydney' },
      { name: 'Reykjavik', lat: 64.15, lon: -21.94, elevation: 0, tz: 'Atlantic/Reykjavik' },
      { name: 'Honolulu', lat: 21.31, lon: -157.86, elevation: 0, tz: 'Pacific/Honolulu' },
    ]
    let seed = 20261209
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const seen = { signOpen: 0, signLordCertain: 0, nakshatraCertainPadaOpen: 0, classCertain: 0, taraOnly: 0 }
    const CLASSES = ['varna', 'vashya', 'yoni', 'gana', 'nadi'] as const
    for (let i = 0; i < 200; i++) {
      const y = 1900 + Math.floor(rnd() * 150)
      const mo = 1 + Math.floor(rnd() * 12)
      const d = 1 + Math.floor(rnd() * 28)
      const place = PLACES[Math.floor(rnd() * PLACES.length)]!
      const chart = unknownChart(y, mo, d, place)
      const arc = chart.unknownTime?.arcs.Mo
      if (!arc) throw new Error(`${y}-${mo}-${d} ${place.name}: no Moon arc`)
      const at = `${y}-${mo}-${d} ${place.name}`
      const signs = covered(arc.lo, arc.hi, 30).map((k) => k % 12)
      const nakshatras = covered(arc.lo, arc.hi, 40 / 3)
      const padas = covered(arc.lo, arc.hi, 10 / 3)
      const navamsas = padas.map((k) => k % 12)
      const asBride = i % 2 === 0
      const m = asBride ? computeMatch(chart, knownChart, S) : computeMatch(knownChart, chart, S)
      const own = asBride ? m.profiles.bride : m.profiles.groom
      const v = moonFacts(own, 'en', D, true).varies
      expect(v.deg, at).toBe(true)
      expect(v.sign, at).toBe(signs.length > 1)
      expect(v.nakshatra, at).toBe(nakshatras.length > 1)
      expect(v.pada, at).toBe(padas.length > 1)
      expect(v.navamsa, at).toBe(navamsas.length > 1)
      expect(v.signLord, at).toBe(new Set(signs.map((s) => LORD[s])).size > 1)
      expect(v.navamsaLord, at).toBe(new Set(navamsas.map((s) => LORD[s])).size > 1)
      // …and as the chart's own record marks the same facts on the other screens (the Grahas table, the header).
      expect([v.sign, v.nakshatra, v.navamsa], at).toEqual([factVaries(chart, 'bodies.Mo.sign'), factVaries(chart, 'bodies.Mo.nakshatra'), factVaries(chart, 'vargas.D9.Mo')])
      if (v.sign) seen.signOpen++
      if (v.sign && !v.signLord) seen.signLordCertain++
      if (v.pada && !v.nakshatra) seen.nakshatraCertainPadaOpen++
      // The Aṣṭakūṭa cells: Tārā's nakṣatra, Bhakūṭa's sign and Grahamaitrī's sign lord exactly when the arc changes
      // them, each class cell exactly when the engine says its class changes, on the unknown partner's side only.
      const rows = kootaRows(m, 'en', D, { bride: asBride, groom: !asBride })
      const o = own.open
      if (!o) throw new Error(`${at}: no open record`)
      const want: Record<string, boolean> = { tara: nakshatras.length > 1, bhakoot: signs.length > 1, grahaMaitri: new Set(signs.map((s) => LORD[s])).size > 1, varna: o.varna, vashya: o.vashya, yoni: o.yoni, gana: o.gana, nadi: o.nadi }
      for (const r of rows) {
        const mark = want[r.name] ?? false
        expect(r.open, `${at} ${r.name}`).toEqual(asBride ? { bride: mark, groom: false } : { bride: false, groom: mark })
        // A kūṭa whose points the engine says the day changes is marked; one it holds all day is not.
        expect(r.varies, `${at} ${r.name}`).toBe(m.kootas[r.name].varies ? 'changes' : null)
      }
      // Tārā's and Bhakūṭa's Between counts are marked exactly when the day gives the pair more than one count, counted
      // here from the arc against the known partner's Moon (the nakṣatra count's remainder by 9, the sign count by 12),
      // not from the engine's open facts the model reads; the lords' relation is never marked from them.
      const known = asBride ? m.profiles.groom : m.profiles.bride
      const taraCounts = new Set(nakshatras.map((k) => (((known.nakshatra - (k % 27)) % 27) + 27) % 9))
      const bhakootCounts = new Set(signs.map((s) => (((known.sign - s) % 12) + 12) % 12))
      const betweenOpen = Object.fromEntries(rows.map((r) => [r.name, r.between?.open]))
      expect([betweenOpen.tara, betweenOpen.bhakoot, betweenOpen.grahaMaitri], at).toEqual([taraCounts.size > 1, bhakootCounts.size > 1, false])
      const bhakootBasis = doshaRows(m, S, 'en', D, { bride: asBride, groom: !asBride })[1]?.basis
      expect([bhakootBasis?.box, bhakootBasis?.open], at).toEqual([rows.find((r) => r.name === 'bhakoot')?.between?.box, bhakootCounts.size > 1])
      if (taraCounts.size > 1 && bhakootCounts.size === 1) seen.taraOnly++
      // A class certain all day although the sign or nakṣatra changes (e.g. two nakṣatras of one gaṇa).
      if ((v.sign || v.nakshatra) && CLASSES.some((c) => !o[c])) seen.classCertain++
    }
    // The generated days reach both kinds of sign day, and Capricorn-to-Aquarius days, which keep their sign lord.
    expect(seen.signOpen).toBeGreaterThan(40)
    expect(seen.signLordCertain).toBeGreaterThan(0)
    // …and days whose pāda moves inside one nakṣatra, which keep the nakṣatra (and the Tārā row's) certain.
    expect(seen.nakshatraCertainPadaOpen).toBeGreaterThan(0)
    // …and days whose Moon changes sign or nakṣatra while some class stays: a class cell left unmarked.
    expect(seen.classCertain).toBeGreaterThan(0)
    // …and days whose Tārā count changes while the Bhakūṭa count holds (the nakṣatra moves inside one sign).
    expect(seen.taraOnly).toBeGreaterThan(0)
  }, 120_000)
})

// ---------------------------------------------------------------------------------------------------
// 8. matchInputOf against the real open policy (a recording fake API, model/openChart.ts computeSaved).
// ---------------------------------------------------------------------------------------------------

type Answer = { offsetMinutes: number; jdUt: number } | { error: EngineErrorCode }

const INPUT: ChartInput = {
  name: 'Test',
  dateTime: { year: 1930, month: 7, day: 15, hour: 12, minute: 0, second: 0 },
  place: { name: 'Amsterdam', lat: 52.37, lon: 4.9, elevation: 0, tz: 'Europe/Amsterdam' },
  timeMode: 'zone',
}
const RESOLVED: SavedChartFile['resolved'] = {
  zone: 'Europe/Amsterdam',
  offsetMinutes: 79.533,
  offsetSource: 'iana',
  tzdataVersion: '2019c',
  jdUt: 2426172.94,
  jdTt: 2426172.9403,
  deltaTSeconds: 24,
  jdConversion: 'utcToJd',
}
const SAVED = { offsetMinutes: RESOLVED.offsetMinutes, jdUt: RESOLVED.jdUt }
const ECHO = { year: 1930, month: 7, day: 15, hour: 11, minute: 58, second: 7 }
const JULDAY = mergeCalcSettings({ core: { time: { jdConversion: 'julday' } } })

function fakeChart(input: ChartInput, settings: CalcSettings, a: { offsetMinutes: number; jdUt: number }): ChartResult {
  // The engine computes an offset choice at the offset chosen (TimeResolution candidates are exact values).
  const offsetMinutes = input.offsetChoice?.offsetMinutes ?? a.offsetMinutes
  const time = { zone: input.place.tz, offsetMinutes, offsetSource: 'iana', tzdataVersion: '2025b', jdUt: a.jdUt, jdTt: a.jdUt, deltaTSeconds: 69, jdConversion: settings.core.time.jdConversion }
  return { input, settings, time, warnings: [], meta: { appVersion: '1.0.0', tzdataVersion: '2025b', sweVersion: '2.10' } } as unknown as ChartResult
}

function fakeApi(file: SavedChartFile, answer: (input: ChartInput) => Answer, resolveAnswer?: () => Partial<TimeResolution> | { error: EngineErrorCode }): { api: JyotishApi; computed: ChartInput[] } {
  const computed: ChartInput[] = []
  const err = <T>(code: EngineErrorCode): Result<T> => ({ ok: false, error: { code, message: `${code} (fake)` } })
  const api = {
    async computeChart(req: ComputeChartRequest): Promise<Result<ChartResult>> {
      computed.push(req.input)
      const a = answer(req.input)
      return 'error' in a ? err(a.error) : { ok: true, value: fakeChart(req.input, req.settings, a) }
    },
    async resolveTime(): Promise<Result<TimeResolution>> {
      const r = resolveAnswer?.()
      if (r && 'error' in r) return err(r.error)
      return { ok: true, value: { status: 'ok', candidates: [], ...r } as TimeResolution }
    },
    async loadChart(): Promise<Result<SavedChartFile>> {
      return { ok: true, value: file }
    },
  }
  return { api: api as unknown as JyotishApi, computed }
}

const fileOf = (input: ChartInput): SavedChartFile => ({ schemaVersion: 1, id: 'id-1', createdAtIso: '', modifiedAtIso: '', app: { name: 'jyotish', version: '1.0.0' }, input, resolved: RESOLVED, settings: DEFAULT_CALC_SETTINGS }) as SavedChartFile

describe('8. matchInputOf: the input that computed the chart on screen', () => {
  const withChoice: ChartInput = { ...INPUT, offsetChoice: { offsetMinutes: 120 } }
  const IK: ChartInput = { ...INPUT, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1930, month: 7, day: 15 }, ghati: 70, vighati: 0 } }
  const cases: [string, ChartInput, (i: ChartInput) => Answer, CalcSettings, string, (() => Partial<TimeResolution> | { error: EngineErrorCode })?][] = [
    ['current', INPUT, () => SAVED, DEFAULT_CALC_SETTINGS, 'current'],
    ['current after a stale offset choice (the TIME_UNRESOLVED fallback)', withChoice, (i) => (i.offsetChoice ? { error: 'TIME_UNRESOLVED' } : SAVED), JULDAY, 'current'],
    ['pinned for zone data', INPUT, (i) => (i.pinnedResolution ? SAVED : { offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }), DEFAULT_CALC_SETTINGS, 'pinned'],
    ['unresolved, reading the choice', INPUT, (i) => (i.offsetChoice ? SAVED : { error: 'TIME_UNRESOLVED' }), JULDAY, 'unresolved', () => ({ status: 'ambiguous', candidates: [{ offsetMinutes: 19.533 }, { offsetMinutes: 79.533 + 1e-10 }] as TimeResolution['candidates'] })],
    ['unresolved, reading the saved offset', INPUT, (i) => (i.pinnedResolution ? SAVED : { error: 'TIME_UNRESOLVED' }), JULDAY, 'unresolved', () => ({ status: 'nonexistent', candidates: [{ offsetMinutes: 0 }] as TimeResolution['candidates'] })],
    ['iṣṭakāla', IK, (i) => (i.timeMode === 'ishtakala' ? { error: 'TIME_ISHTAKALA_RANGE' } : { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt }), DEFAULT_CALC_SETTINGS, 'ishtakala', () => ({ status: 'ok', jdUt: RESOLVED.jdUt, offsetMinutes: 79.533, ishtakala: { wall: ECHO } as TimeResolution['ishtakala'] })],
  ]
  for (const [what, input, answer, calc, kind, resolver] of cases)
    it(what, async () => {
      const f = fakeApi(fileOf(input), answer, resolver)
      const o = await openSavedChart(f.api, 'id-1', calc)
      expect(isSavedContext(o.saved) ? o.saved.use.kind : null).toBe(kind)
      expect(matchInputOf(o)).toEqual(f.computed.at(-1))
      // The tab whose file was deleted (`forgetSaved`: savedId null, the context kept): still the computing input.
      expect(matchInputOf({ ...o, savedId: null } as typeof o)).toEqual(f.computed.at(-1))
    })

  it('pinned for the saved moment (the user kept it), and an unsaved chart’s own input', async () => {
    const file = fileOf(INPUT)
    const f = fakeApi(file, () => SAVED)
    const api = f.api as unknown as { loadChart: () => Promise<Result<SavedChartFile>> }
    api.loadChart = async () => ({ ok: true, value: file })
    const o = await openSavedChart(f.api, 'id-1', DEFAULT_CALC_SETTINGS)
    const kept = { ...o, saved: isSavedContext(o.saved) ? { ...o.saved, instant: 'saved' as const, use: { kind: 'pinned' as const, why: 'saved' as const } } : o.saved }
    expect(matchInputOf(kept)).toEqual({ ...INPUT, pinnedResolution: { offsetMinutes: 79.533, offsetSource: 'iana', tzdataVersion: '2019c' } })
    expect(matchInputOf({ chart: o.chart, saved: null })).toBe(o.chart.input)
    const req = matchRequest({ chart: o.chart, saved: null }, kept, 'groom', CALC)
    expect([req.bride, req.groom, req.settings]).toEqual([matchInputOf(kept), o.chart.input, CALC])
  })
})

describe('the card notes and the match banner (S3 §3.3, §3.4)', () => {
  it('warningNotes: the banner tiers only, typographic quotes, every number in the display’s numerals; identifiers keep theirs (display §4.4)', () => {
    // The engine's sensitivity wording (src/engine/sensitivity.ts: `within`, `spanText`, a figure bound to its unit by
    // U+00A0) and a polar date note's ISO date, as the Pañcāṅga and Today notes format them (DayParts `dayNotes`).
    const NB = '\u00a0'
    const ws = [
      { severity: 'warning' as const, code: 'VARGA_LAGNA_UNSTABLE', message: `Varga Lagna changes within the assumed ±5${NB}min birth-time uncertainty: D10 3${NB}min 50${NB}s after` },
      { severity: 'warning' as const, code: 'SUNRISE_POLAR', message: "No sunrise at this place for 2026-12-20: the day's kālas are not computed" },
      { severity: 'info' as const, code: 'TIME_HISTORICAL_ZONE', message: 'Offsets before 1970 come from the runtime zone data' },
    ]
    expect(warningNotes(ws, 'devanagari')).toEqual([
      { severity: 'warning', code: 'VARGA_LAGNA_UNSTABLE', text: `Varga Lagna changes within the assumed ±५${NB}min birth-time uncertainty: D10 ३${NB}min ५०${NB}s after` },
      { severity: 'warning', code: 'SUNRISE_POLAR', text: 'No sunrise at this place for २०२६-१२-२०: the day’s kālas are not computed' },
    ])
    expect(warningNotes(ws, 'latin').map((n) => n.text)).toEqual([ws[0]?.message, 'No sunrise at this place for 2026-12-20: the day’s kālas are not computed'])
    // The note's data runs stay whole in either numerals (the NoteText no-break spans): the duration with its `D10` and
    // its `after`, the date.
    const keep = (t: string): string[] => noteRuns(t).filter((r) => r.keep).map((r) => r.text)
    const [deva, polar] = warningNotes(ws, 'devanagari')
    expect(keep(deva?.text ?? '')).toEqual([`±५${NB}min`, `D10 ३${NB}min ५०${NB}s after`])
    expect(keep(polar?.text ?? '')).toEqual(['२०२६-१२-२०'])
  })

  it('a computed chart’s notes under Devanagari numerals: no Latin figure outside an identifier, and the message otherwise unchanged', () => {
    initEphemeris(resolve('resources/ephe'))
    // Bhagalpur 1957 (E11-TOTAL-02's bride, the e2e pair), with its sensitivity notes.
    const chart = computeChart(
      { name: 'Bhagalpur 1957', dateTime: { year: 1957, month: 10, day: 16, hour: 4, minute: 38, second: 0 }, place: { name: 'Bhagalpur', lat: 25.2445, lon: 86.9718, elevation: 0, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
      CALC,
    )
    const latin = warningNotes(chart.warnings, 'latin')
    const deva = warningNotes(chart.warnings, 'devanagari')
    expect(latin.some((n) => /\d/.test(n.text))).toBe(true)
    const back = (t: string): string => t.replace(/[\u0966-\u096F]/g, (c) => String(c.charCodeAt(0) - 0x0966))
    for (const [i, n] of deva.entries()) {
      expect(back(n.text), n.text).toBe(latin[i]?.text)
      // A Latin figure only inside an identifier joined to a letter before it (`D10`).
      expect(n.text.replace(/(?<=\p{L}\d*)\d/gu, ''), n.text).not.toMatch(/\d/)
    }
  })
})

describe('the identity guard and the setup', () => {
  it('9. sameMoment: false when a Moon differs by 1e-6°', () => {
    const m = { profiles: { bride: { lon: 81.348578 }, groom: { lon: 359.9999999999 } } } as MatchResult
    const chart = (lon: number): Pick<ChartResult, 'bodies'> => ({ bodies: { Mo: { lon } } }) as unknown as Pick<ChartResult, 'bodies'>
    expect(sameMoment(m, chart(81.348578), chart(0))).toBe(true)
    expect(sameMoment(m, chart(81.348578 + 1e-6), chart(0))).toBe(false)
    expect(sameMoment(m, chart(81.348578), chart(1e-6))).toBe(false)
  })

  it('11. partnerOptions: the tab’s own file left out; a repeated name told apart by birth and place', () => {
    const s = (id: string, name: string, wallTime: string): ChartSummary => ({ id, name, wallTime, placeName: 'Delhi', modifiedAtIso: '' })
    const list = [s('own', 'Bhagalpur 1957', '1957-10-16 04:38:00'), s('a', 'Delhi 1990', '1990-03-15 14:30:00'), s('b', 'Delhi 1990', '1990-03-16 09:00:00'), s('c', 'Chaibasa 1952', '1952-12-17 03:36:00')]
    expect(partnerOptions(list, 'own', D)).toEqual([
      { id: 'a', text: 'Delhi 1990 · 1990-03-15 14:30 · Delhi' },
      { id: 'b', text: 'Delhi 1990 · 1990-03-16 09:00 · Delhi' },
      { id: 'c', text: 'Chaibasa 1952' },
    ])
    expect(partnerOptions(list, null, D)).toHaveLength(4)
    expect(partnerOptions(list, 'own', DEVA)[0]?.text).toBe('Delhi 1990 · १९९०-०३-१५ १४:३० · Delhi')
  })

  it('13. birthLine: the date, clock and zone of the chart header’s Born line; an unknown time said so', () => {
    const jdUt = (vector('E11-TOTAL-02').input['sweInstant'] as { bride: { jdUt: number } }).bride.jdUt
    const input = {
      name: 'Bhagalpur 1957',
      dateTime: { year: 1957, month: 10, day: 16, hour: 4, minute: 38, second: 0 },
      place: { name: 'Bhagalpur', lat: 25.2445, lon: 86.9718, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    } as ChartInput
    const time = { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', jdUt } as ChartResult['time']
    // S3 §10.1 item 13 printed "IST" here; the zone's short name is ICU's (as on the chart header's Born line), and
    // ICU's India metazone starts in 1970, so a 1957 birth reads its offset. A 1980 birth reads IST.
    expect(birthLine({ input, time }, D)).toEqual({ text: '1957-10-16 04:38 UTC+05:30 · Bhagalpur', zoneId: 'Asia/Kolkata' })
    const jd1980 = Date.UTC(1980, 2, 15, 1, 15) / 86400000 + 2440587.5
    expect(birthLine({ input: { ...input, dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 } }, time: { ...time, jdUt: jd1980 } }, D).text).toBe('1980-03-15 06:45 IST · Bhagalpur')
    expect(birthLine({ input: { ...input, timeKnown: false }, time }, D).text).toBe('1957-10-16 · birth time unknown · Bhagalpur')
    const fixed = birthLine({ input: { ...input, timeMode: 'fixedOffset', fixedOffsetMinutes: 330 }, time: { ...time, offsetSource: 'fixedOffset' } }, D)
    expect(fixed.text).toMatch(/^1957-10-16 04:38 \S+ · Bhagalpur$/)
    expect(fixed.text).not.toMatch(/04:38 · /)
    expect(fixed.zoneId).toBeNull()
  })
})

// Added (W2R residue, final-crops 1060): compare.css drew an open count's box's rule itself, 1 px under the baseline,
// outside the shared depth (`--vy-offset`) and outside base.css's marked frame, and the slash of "10/4" ran through it;
// css-scope.test.ts read only rules inside a `.tag` or `.badge`, and the box was neither. The box is now base.css's marked
// frame (`.cmp-nm.tag.vy`). This sheet draws no rule on the box or inside it, every varies rule it draws is at the shared
// depth, its rule for the shared `.vy` leaves the marked frame to base.css, and its tag rule (the card head's "this
// chart") cannot reach the box (at its 17 px and 10.5 px the open figure shrank: e2e finS3-f1, first run).
describe('compare.css: the boxed count is drawn by base.css’s marked frame alone (W16, W18)', () => {
  const css = readFileSync(resolve(__dirname, '../../src/renderer/src/styles/views/compare.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  /** Every selector with its declarations, @media bodies included (the sheet nests one level). */
  const rules = (text: string): { selector: string; body: string }[] => {
    const out: { selector: string; body: string }[] = []
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open < 0) break
      let depth = 0
      let j = open
      for (; j < text.length; j++) {
        if (text[j] === '{') depth++
        else if (text[j] === '}' && --depth === 0) break
      }
      const head = text.slice(i, open).trim()
      const body = text.slice(open + 1, j)
      if (head.startsWith('@media')) out.push(...rules(body))
      else if (!head.startsWith('@')) for (const s of head.split(',')) out.push({ selector: s.trim().replace(/\s+/g, ' '), body })
      i = j + 1
    }
    return out
  }
  const all = rules(css)
  const DRAWS = /(^|;)\s*(text-decoration(-[\w-]+)?|text-underline-offset)\s*:/
  it('reads the sheet', () => {
    expect(all.length).toBeGreaterThan(100)
    expect(all.some((r) => r.selector === '.view-compare .cmp-nm')).toBe(true)
  })
  it('no rule draws a decoration on the box or inside it', () => {
    expect(all.filter((r) => /\.cmp-nm\b/.test(r.selector) && DRAWS.test(r.body)).map((r) => r.selector)).toEqual([])
  })
  it('every varies rule the sheet draws is at the shared depth, var(--vy-offset)', () => {
    const offsets = all.filter((r) => /\.vy\b/.test(r.selector) && /text-underline-offset\s*:/.test(r.body))
    expect(offsets.length).toBeGreaterThan(0)
    expect(offsets.filter((r) => !/text-underline-offset\s*:\s*var\(--vy-offset\)\s*(;|$)/.test(r.body.trim())).map((r) => r.selector)).toEqual([])
  })
  it('the table’s mark rule leaves the marked frame out, and the tag rule is the card head’s', () => {
    const table = all.filter((r) => /\.ptable \.vy\b/.test(r.selector) && /text-decoration-line\s*:\s*underline/.test(r.body))
    expect(table.map((r) => r.selector)).toEqual(['.view-compare .ptable .vy:not(.tag)', '.view-compare .ptable .vy .frac'])
    expect(all.filter((r) => /\.tag\b/.test(r.selector.replace(/:not\([^)]*\)/g, ''))).map((r) => r.selector)).toEqual(['.view-compare .cmp-head .tag'])
  })
})
