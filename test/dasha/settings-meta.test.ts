/**
 * Settings catalogue unit `dasha` (src/renderer/src/model/settingsMeta/dasha.ts) against docs/spec/dashas.md
 * (E14 fix rounds 3 and 4):
 * - `calendarYear` is offered exactly when the three paths a `calendarYear` tree takes in the app work (dashas §1.2.2,
 *   §2.4, §8 item 23; docs/spec/redesign/E14.md "Not for merge" items 1, 2 and 4):
 *   1. a level expanded on demand reaches the engine with the tree's calendar zone: the renderer's request
 *      (model/dasha.ts `expandRequest`), a structured clone (IPC), the main-process validator
 *      (src/main/validate/engine.ts `expandDashaRequest`), then `expandDasha`;
 *   2. the workspace's period restore (shell/workspace.tsx `refocusPeriod`) finds a PD again through that same path;
 *   3. the renderer's wall-time reader (model/time.ts `wallParts`, in the zone `chartZone` gives) reads each Chara
 *      anniversary at the entered birth wall time (§1.2.2: an anniversary keeps the birth wall time).
 *   At E14 fix round 4 none of the three worked, so the option is hidden and the AIFAS position of
 *   `dasha.chara.yearLength` says it is not offered yet. On 2026-12-08 paths 1 and 2 work and path 3 does not
 *   (dashas §8 item 23). Fixing one path alone (e.g. the validator) changes nothing
 *   here; the test fails the day all three work, so the option (and the clause) change in the same change. The
 *   failure message lists which paths work.
 * - The DISPUTED settings (dashas §1.2, §1.2.3, §1.3, §3, §4.2, §4.3) name at least two positions each, and every
 *   citation and quotation in them is one the spec records.
 * - Start star 4 is kṣema (PVR §16.4.1 as quoted in dashas §2.6).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult, DashaPeriod } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart } from '@engine/chart'
import { expandDasha } from '@engine/dasha'
import { YEAR_LENGTHS } from '@shared/settings/dasha'
import { expandDashaRequest } from '../../src/main/validate/engine'
import { expandRequest } from '../../src/renderer/src/model/dasha'
import { chartZone, wallParts } from '../../src/renderer/src/model/time'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/dasha'
import { S } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const SPEC = readFileSync(resolve('docs/spec/dashas.md'), 'utf8')
const item = (key: string) => {
  const it = ITEMS.find((x) => x.technical.key === key)
  if (it === undefined) throw new Error(`no settings item ${key}`)
  return it
}
const values = (key: string): (string | number)[] => (item(key).options ?? []).map((o) => o.value)

/** `api.expandDasha` as the app runs it, without Electron: a structured clone (IPC), the main-process validator, the engine. */
const ipcApi: Pick<JyotishApi, 'expandDasha'> = {
  expandDasha: async (req) => {
    try {
      return { ok: true, value: expandDasha(expandDashaRequest(structuredClone(req))) }
    } catch (e) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: e instanceof Error ? e.message : String(e) } }
    }
  },
}

/**
 * shell/workspace.tsx is .tsx, which vitest transforms but the node tsconfig (no JSX) does not compile, so it is loaded
 * at run time by a computed path with its signature here (as test/ui/openChart.test.ts loads SavedChartChip).
 */
type WorkspaceModule = { refocusPeriod: (api: Pick<JyotishApi, 'expandDasha'>, chart: ChartResult, old: DashaPeriod) => Promise<DashaPeriod | null> }
const WORKSPACE = '../../src/renderer/src/shell/workspace' + '.tsx'

const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
/** Wall parts as a view truncates them: `YYYY-MM-DD HH:MM:SS`. */
const shown = (p: { year: number; month: number; day: number; hour: number; minute: number; second: number }): string =>
  `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(Math.floor(p.second))}`

describe('dasha settings catalogue against the spec (E14 fix rounds 3 and 4)', () => {
  it('calendarYear is offered exactly when the on-demand levels, the period restore and the wall-time reader all work', async () => {
    const input: ChartInput = {
      name: 'ipc',
      dateTime: { year: 1990, month: 6, day: 15, hour: 15, minute: 0, second: 0 },
      place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const settings = S({ dasha: { dasha: { yearLength: 'calendarYear' } } })
    const chart = computeChart(input, settings)
    const tree = chart.dashas.vimshottari
    expect(tree.calendarZone).toBeDefined()
    const md = tree.periods[1] as DashaPeriod
    const ad = (md.children ?? [])[0] as DashaPeriod
    // Premise: the tree is eager to the AD only, so a PD always comes from an on-demand expansion.
    expect(ad.children).toBeUndefined()

    // 1. The request the Daśā views send for the PDs of an AD, as it arrives in the main process (structured clone).
    const sent = structuredClone(expandRequest(chart, ad, 1))
    expect(sent.calendarZone).toEqual(tree.calendarZone)
    let validator = true
    try {
      expect(expandDasha(expandDashaRequest(sent)).length).toBeGreaterThan(0)
    } catch {
      validator = false
    }

    // 2. The workspace's period restore of a PD (the time bar's selection after a recompute), through the same path.
    // The PD itself comes from the engine directly, with the tree's calendar zone (no IPC).
    const pd = expandDasha(expandRequest(chart, ad, 1))[1] as DashaPeriod
    expect(pd.level).toBe(3)
    const { refocusPeriod } = (await import(/* @vite-ignore */ WORKSPACE)) as WorkspaceModule
    const workspace = await refocusPeriod(ipcApi, chart, pd).then(
      (got) => got !== null && got.path.join() === pd.path.join() && got.startJdUt === pd.startJdUt && got.endJdUt === pd.endJdUt,
      () => false,
    )

    // 3. Every Chara MD after the first starts on an anniversary (Chara years are whole), which §1.2.2 puts at the
    // entered birth wall time; the reader the views share (model/time.ts) must show exactly that. The New York birth
    // is one where the floor rule of the deprecated jdUtToWallParts reads 14:59:59.999… (§9.6.0).
    let wallTime = true
    for (const b of [
      input,
      { ...input, name: 'ny', dateTime: { ...input.dateTime, year: 1985 }, place: { name: 'New York', lat: 40.71, lon: -74.01, elevation: 0, tz: 'America/New_York' } },
    ] as ChartInput[]) {
      const c = computeChart(b, settings)
      const zone = chartZone(c.input, c.time)
      expect(zone).toMatchObject({ kind: 'iana', zone: b.place.tz })
      const mds = c.dashas.chara.periods.filter((p) => p.startYearsFromBirth >= 1)
      expect(mds.length).toBeGreaterThan(10)
      for (const p of mds) {
        const birthday = `${pad(b.dateTime.year + p.startYearsFromBirth, 4)}-06-15 15:00:00`
        if (shown(wallParts(p.startJdUt, zone)) !== birthday) wallTime = false
      }
    }

    const paths = { validator, workspace, wallTime }
    const ready = validator && workspace && wallTime
    const offered = values('dasha.dasha.yearLength').includes('calendarYear')
    const offeredChara = values('dasha.chara.yearLength').includes('calendarYear')
    expect({ offered, offeredChara }, `offer calendarYear in Settings exactly when all three paths work (dashas §8 item 23): ${JSON.stringify(paths)}`).toEqual({
      offered: ready,
      offeredChara: ready,
    })
    // The AIFAS position names the calendar-years reading; while it cannot be picked, the line says so.
    const aifas = (item('dasha.chara.yearLength').disputed?.sources ?? []).filter((x) => x.startsWith('Birth anniversaries (calendar years): '))
    expect(aifas).toHaveLength(1)
    expect((aifas[0] as string).includes('Not offered yet'), 'the AIFAS position says "Not offered yet" exactly while calendarYear is hidden').toBe(!offeredChara)
    // Every other year length is offered, in the spec's order, default first.
    expect(values('dasha.dasha.yearLength')).toEqual(YEAR_LENGTHS.filter((y) => offered || y !== 'calendarYear'))
    expect(values('dasha.chara.yearLength')).toEqual(['inherit', ...YEAR_LENGTHS.filter((y) => offered || y !== 'calendarYear')])
  })

  it('the DISPUTED settings list two or more positions, each citing and quoting only what the spec records', () => {
    const disputed = ITEMS.filter((x) => x.disputed !== undefined).map((x) => x.technical.key)
    for (const key of [
      'dasha.dasha.yearLength',
      'dasha.chara.yearLength',
      'dasha.dasha.balanceMethod',
      'dasha.yogini.subdivision',
      'dasha.ashtottari.nakshatraScheme',
      'dasha.ashtottari.antardashaStart',
    ]) {
      expect(disputed, key).toContain(key)
    }
    // Citation forms the catalogue uses, and how dashas.md writes them (PD = Phaladeepika, dashas §0.1). The catalogue
    // writes its sources in IAST and in full (U8a brief item 1): “Phaladīpikā”, and a book’s section as “section 16.2”,
    // which the spec writes “§16.2”.
    // The Sūrya Siddhānta in Burgess's translation is SSB in dashas.md, its first chapter in Roman (“SSB I.37”).
    // Wave 2A close: the catalogue cites a classical text in one form, chapter and verse in Arabic numerals
    // (test/ui/settings.test.ts, “Phaladīpikā 19.4”, never “XIX.4”), while dashas.md keeps its Roman chapters
    // (“PD XIX.4”, §1.2); the alias converts the chapter so the spec lookup is unchanged.
    const ROMAN: readonly (readonly [number, string])[] = [[40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
    const roman = (n: number): string => {
      let out = ''
      for (const [v, s] of ROMAN) for (; n >= v; n -= v) out += s
      return out
    }
    const alias = (c: string): string =>
      c
        .replace(/^Phaladīpikā (\d+)\./, (_, ch: string) => `PD ${roman(Number(ch))}.`)
        .replace(/^section /, '§')
        .replace(/^Sūrya Siddhānta 1\./, 'SSB I.')
    const CITATION = /BPHS \d+\.\d+(?:-\d+)?|Phaladīpikā \d+\.\d+|Sūrya Siddhānta \d+\.\d+|(?:§|section )\d+(?:\.\d+)+|Table \d+|PyJHora|AIFAS|Parashara’s Light|Unlocking the Power of Parasara’s Chara Dasa/g
    for (const it of ITEMS) {
      if (it.disputed === undefined) continue
      const key = it.technical.key
      expect(it.disputed.sources.length, key).toBeGreaterThanOrEqual(2)
      for (const src of it.disputed.sources) {
        const cites = src.match(CITATION) ?? []
        expect(cites.length, `${key}: "${src}" names no source`).toBeGreaterThan(0)
        for (const c of cites) {
          const inSpec = alias(c)
          expect(SPEC.includes(inSpec) || SPEC.includes(inSpec.replaceAll('’', "'")), `${key}: ${c} is not in dashas.md`).toBe(true)
        }
        // Quotations: every quoted phrase (parts around an ellipsis) is the spec's own quotation. The catalogue quotes
        // with typographic marks (U8a brief item 1), so a straight quote is an error, not a quotation to check.
        expect(src.includes('"'), `${key}: "${src}" has a straight quote`).toBe(false)
        for (const [, q] of src.matchAll(/“([^”]+)”/g)) {
          for (const part of (q as string).split('…').map((x) => x.trim()).filter((x) => x.length > 0)) {
            expect(SPEC.includes(part), `${key}: "${part}" is not quoted in dashas.md`).toBe(true)
          }
        }
      }
    }
  })

  it('start star 4 is kṣema, 5 utpanna, 8 ādhāna (PVR §16.4.1 in dashas §2.6)', () => {
    expect(SPEC).toContain('These 3 stars are called kshema, utpanna and adhana stars.')
    expect((item('dasha.vimshottari.startStar').options ?? []).map((o) => [o.value, o.label])).toEqual([
      [1, '1 (janma)'],
      [4, '4 (kṣema)'],
      [5, '5 (utpanna)'],
      [8, '8 (ādhāna)'],
    ])
  })
})
