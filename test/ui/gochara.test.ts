/**
 * The Transit view's gocara table (plan-redesign §3.5, U5 acceptance 2): the kakṣyā, BAV and SAV lookups against a
 * hand-checked fixture, and the classification taken from the shared `gochara` (D24; SCOPE ruling 14: Gocara in words).
 *
 * Natal: the mock fixture (display §13.3 Chart A): Moon in Tulā (6), Lagna Mithuna (2), SAV
 * [28,23,24,29,31,26,26,23,34,30,33,30] = 337. Hand-checked rows (transits §6: kakṣyā = floor(deg · 8 / 30) in the order
 * Sa Ju Ma Su Ve Me Mo Lagna; bindu = prastāra[body][lord][sign]):
 *   Sa 95.5°   Karka 5°30′   → part 1 (5.5·8/30 = 1.47) Ju; prastāra Sa←Ju [3] = 1; BAV Sa[3] = 6; SAV[3] = 29
 *   Ma 273.75° Makara 3°45′  → part 1 exactly (half-open) Ju; prastāra Ma←Ju [9] = 1; BAV Ma[9] = 2; SAV[9] = 30
 *   Mo 359.999° Mīna 29°59′  → part 7 Lagna; prastāra Mo←As [11] = 1; BAV Mo[11] = 8; SAV[11] = 30
 *   Ju 0°      Meṣa 0°       → part 0 Sa; prastāra Ju←Sa [0] = 1; BAV Ju[0] = 5; SAV[0] = 28
 *   Ra 101.19° Karka 11°11′  → part 2 Ma; no aṣṭakavarga of its own: bindu and BAV null; SAV[3] = 29
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '../../src/shared/constants'
import type { ChartResult, DisplaySettings, PlanetId } from '../../src/shared/types'
import { fixtureChart } from '../../src/renderer/src/mock/fixture'
import { gocharaRows, nodeRuleTitle, savStrip, settingPointer } from '../../src/renderer/src/model/gochara'
import { CALC_SETTING_GROUPS } from '../../src/renderer/src/model/settingsMeta'

const natal = fixtureChart()

function transitAt(lons: Partial<Record<PlanetId, number>>): ChartResult {
  const t = structuredClone(natal)
  for (const [p, lon] of Object.entries(lons) as [PlanetId, number][]) {
    const b = t.bodies[p]
    b.lon = lon
    b.sign = Math.floor(lon / 30)
    b.degInSign = lon - 30 * b.sign
  }
  return t
}

describe('kakṣyā, BAV and SAV lookups (hand-checked)', () => {
  const t = transitAt({ Sa: 95.5, Ma: 273.75, Mo: 359.999, Ju: 0, Ra: 101.187424 })
  const rows = gocharaRows(natal, t, DEFAULT_DISPLAY_SETTINGS)
  const row = (p: PlanetId) => {
    const r = rows.find((x) => x.body === p)
    if (!r) throw new Error(p)
    return r
  }
  it('graha order, nine rows', () => {
    expect(rows.map((r) => r.body)).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
  })
  it.each([
    ['Sa', 3, 1, 'Ju', 1, 6, 29],
    ['Ma', 9, 1, 'Ju', 1, 2, 30],
    ['Mo', 11, 7, 'As', 1, 8, 30],
    ['Ju', 0, 0, 'Sa', 1, 5, 28],
    ['Ra', 3, 2, 'Ma', null, null, 29],
  ] as const)('%s: sign %i, kakṣyā %i (%s), bindu %s, BAV %s, SAV %i', (p, sign, index, lord, bindu, bav, sav) => {
    const k = row(p).kakshya
    expect(k.sign).toBe(sign)
    expect(k.index).toBe(index)
    expect(k.lord).toBe(lord)
    expect(k.bindu).toBe(bindu)
    expect(k.bav).toBe(bav)
    expect(k.sav).toBe(sav)
  })
  it('houses from the natal Moon (Tulā) and Lagna (Mithuna)', () => {
    expect(row('Sa').houseFromMoon).toBe(10)
    expect(row('Sa').houseFromLagna).toBe(2)
    expect(row('Ju').houseFromMoon).toBe(7)
    expect(row('Ju').favourable).toBe(true) // Jupiter is good in the 7th from the Moon (transits §5.2)
  })
})

describe('SAV strip', () => {
  it('twelve signs summing to 337, with the transiting grahas in each', () => {
    const t = transitAt({ Sa: 95.5 })
    const s = savStrip(natal, t)
    expect(s).toHaveLength(12)
    expect(s.reduce((a, c) => a + c.sav, 0)).toBe(337)
    expect(s[3]?.bodies).toContain('Sa')
    expect(s.flatMap((c) => c.bodies).sort()).toEqual(['Ju', 'Ke', 'Ma', 'Me', 'Mo', 'Ra', 'Sa', 'Su', 'Ve'])
  })
  it('a sign\'s transiting grahas read in the D1\'s order inside a house: by degree, or Sun to Ketu (U5 cf2 #20)', () => {
    // Scorpio holds Me 218.92, Mo 225.55 and Su 232.10 (the review's sky): the D1 reads tMe tMo tSu.
    const t = transitAt({ Su: 232.1, Mo: 225.55, Me: 218.92, Ma: 130.28, Ju: 122.75, Ve: 188.53, Sa: 343.7, Ra: 299.85, Ke: 119.85 })
    const sc = (o: 'longitude' | 'canonical'): string[] => savStrip(natal, t, o)[7]!.bodies
    expect(sc('longitude')).toEqual(['Me', 'Mo', 'Su'])
    expect(sc('canonical')).toEqual(['Su', 'Mo', 'Me'])
    expect(savStrip(natal, t, 'longitude')[4]!.bodies.slice(0, 2)).toEqual(['Ju', 'Ma'])
  })
  it('without a transit chart the cells carry no grahas', () => {
    expect(savStrip(natal, null).every((c) => c.bodies.length === 0)).toBe(true)
  })
})

/**
 * The legends' keys (U5 cf2 #4, #7, #8; cohesion review 5: drawn samples in the Overview legend's grammar, not
 * "term: meaning" prose). The modules are .tsx, loaded the way the choghaḍiyā test loads its own. The fixture's D1
 * draws Me with the combust marker and Sa with the retrograde one; its transit twin draws tSa retrograde and no transit
 * token carries C (labels buildTransitBodies keys no combustion). A key's `text` is its sample's letters, then its words.
 */
describe('legend keys', () => {
  type Key = { text: string; swatch: unknown; words: unknown }
  // U5 converge-2: the Transit D1's legend is U2's ChartLegend (`chartLegendKeys` for the view's one D1 slot and its
  // transit chart), no longer the view's own `d1CaptionKeys`; the same requirements, read from the keys it draws.
  type LKey = { key: string; text: string; swatch: unknown }
  type LegendIn = { chart: ChartResult; slots: { varga: 'D1'; from: 'lagna'; chartId: string }[]; transit?: ChartResult | null; z: unknown; deg: boolean; display: DisplaySettings; selection: null }
  type SymbolsModule = { chartLegendKeys: (o: LegendIn) => LKey[]; legendClassAt: (s: number, dpr: number) => unknown }
  type WheelModule = { captionLines: (widths: readonly number[], sep: number, avail: number) => number[][]; wheelCaption: (withTransits: boolean, lagnaVaries: boolean) => Key[] }
  const symbols = async (): Promise<SymbolsModule> => (await import(/* @vite-ignore */ '../../src/renderer/src/components/chartSymbols' + '.tsx')) as SymbolsModule
  const wheel = async (): Promise<WheelModule> => (await import(/* @vite-ignore */ '../../src/renderer/src/components/NakshatraWheel' + '.tsx')) as WheelModule
  const texts = (ks: { text: string }[]): string[] => ks.map((k) => k.text)
  const keyed = (ks: { text: string }[]): { R: boolean; C: boolean } => ({ R: ks.some((k) => /\bR retrograde\b/.test(k.text)), C: ks.some((k) => /\bC combust\b/.test(k.text)) })
  const quiet = (c: ChartResult, retro = false): ChartResult => {
    const q = structuredClone(c)
    for (const p of Object.keys(q.dignity.combustion) as PlanetId[]) q.dignity.combustion[p]!.combust = false
    if (!retro) for (const b of Object.values(q.bodies)) (b as { retrograde: boolean }).retrograde = false
    return q
  }
  // The Transit view's D1 as drawn at M (400 px, DPR 2), its slot and its transit chart (Transits.tsx).
  const d1Legend = async (d: DisplaySettings, chart: ChartResult, transit: ChartResult | null): Promise<LKey[]> => {
    const m = await symbols()
    return m.chartLegendKeys({ chart, slots: [{ varga: 'D1', from: 'lagna', chartId: 'tr-D1' }], transit, z: m.legendClassAt(400, 2), deg: false, display: d, selection: null })
  }

  it('the D1 keys C and R only where a drawn token carries the marker (cf2 #7), each key a drawn sample', async () => {
    const d = DEFAULT_DISPLAY_SETTINGS
    const ks = await d1Legend(d, natal, natal)
    expect(ks.every((k) => k.swatch !== null && k.swatch !== undefined)).toBe(true)
    expect(keyed(ks)).toEqual({ R: true, C: true })
    expect(texts(ks).find((t) => /retrograde/.test(t))).toMatch(/R retrograde · C combust$/)
    // No natal token combust, but the transit chart's own combustion says Me is (U2 w2r-1, model/labels
    // `buildTransitBodies`: a transit token draws C from the transit chart's combustion): C is keyed.
    const transitCombust = structuredClone(natal)
    expect(Object.values(transitCombust.dignity.combustion).some((c) => c?.combust)).toBe(true)
    expect(keyed(await d1Legend(d, quiet(natal, true), transitCombust))).toEqual({ R: true, C: true })
    // Neither chart combust: no C.
    expect(keyed(await d1Legend(d, quiet(natal, true), quiet(natal, true)))).toEqual({ R: true, C: false })
    // Nothing retrograde on either chart: no R either.
    expect(keyed(await d1Legend(d, quiet(natal), quiet(natal)))).toEqual({ R: false, C: false })
    // Retrograde only on a transit token: R is keyed.
    expect(keyed(await d1Legend(d, quiet(natal), quiet(natal, true)))).toEqual({ R: true, C: false })
    // The marker off: no key, though the token would carry it.
    expect(keyed(await d1Legend({ ...d, markers: { ...d.markers, combust: false } }, natal, natal)).C).toBe(false)
  })
  it('the D1 legend: the saffron As, the lagna lord, the lagna mark, then the t token and the dashed line only with a transit chart', async () => {
    const withT = await d1Legend(DEFAULT_DISPLAY_SETTINGS, quiet(natal), quiet(natal))
    expect(texts(withT)[0]).toBe('As Lagna')
    // Cohesion #23 (the requirement updated with U2's chartSymbols): one capitalisation of Lagna, the name, in every
    // key, as `As Lagna` writes it; the keys read `lagna lord` and `lagna sign` before it.
    expect(texts(withT)[1]).toMatch(/^[A-Z][a-z] Lagna lord$/)
    // The default style's own lagna mark (South's slash); North keys its Moon's-sign ring instead.
    expect(withT.find((k) => k.key === 'mark')?.text).toBe('Lagna sign')
    const north = { ...DEFAULT_DISPLAY_SETTINGS, chartStyle: 'north' as const, chartAids: { ...DEFAULT_DISPLAY_SETTINGS.chartAids, moonRing: true } }
    expect((await d1Legend(north, quiet(natal), quiet(natal))).find((k) => k.key === 'mark')?.text).toBe(`${natal.bodies.Mo.sign + 1} Moon’s sign`)
    expect(withT.filter((k) => k.key === 'transit' || k.key === 'tsep').map((k) => k.text)).toEqual(['tSu transit', 'natal above, transits below'])
    const alone = await d1Legend(DEFAULT_DISPLAY_SETTINGS, natal, null)
    expect(alone.some((k) => /transit/.test(k.text))).toBe(false)
  })
  it('the wheel legend: its Lagna line, then the dashed ring the transits stand inside (or the rings); no Lagna key under an unknown time', async () => {
    const { wheelCaption } = await wheel()
    expect(texts(wheelCaption(true, false))).toEqual(['Lagna', 'transits inside'])
    expect(texts(wheelCaption(false, false))).toEqual(['Lagna', 'signs, nakṣatras, grahas'])
    // under an unknown birth time the natal ring draws no Lagna, so the caption keys none (R-K; IN-strands §9)
    expect(texts(wheelCaption(false, true))).toEqual(['signs, nakṣatras, grahas'])
    expect(texts(wheelCaption(true, true))).toEqual(['transits inside'])
  })
  it('a legend breaks at key boundaries into the fewest lines, balanced (cf2 #4)', async () => {
    const { captionLines } = await wheel()
    expect(captionLines([], 10, 100)).toEqual([])
    expect(captionLines([30, 40, 20], 10, 110)).toEqual([[0, 1, 2]])
    expect(captionLines([50, 50, 50, 50], 10, 120)).toEqual([[0, 1], [2, 3]])
    // Two lines either way; [0] | [1 2 3] has the shorter longest line (120 against 130).
    expect(captionLines([100, 20, 20, 60], 10, 130)).toEqual([[0], [1, 2, 3]])
    // A key wider than the room stands alone: nothing narrower can be made of it.
    expect(captionLines([300, 40], 10, 200)).toEqual([[0], [1]])
    let seed = 7
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let n = 0; n < 300; n++) {
      const widths = Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => 20 + rnd() * 160)
      const avail = 120 + rnd() * 300
      const lines = captionLines(widths, 9, avail)
      expect(lines.flat()).toEqual(widths.map((_, k) => k))
      const w = (l: number[]): number => l.reduce((a, k) => a + widths[k]!, 0) + 9 * (l.length - 1)
      for (const l of lines) expect(l.length === 1 || w(l) <= avail + 0.5).toBe(true)
      // Fewest lines: first-fit packing gives the minimum count for an ordered row.
      let greedy = 0
      let cur = Infinity
      for (const x of widths) {
        if (cur + 9 + x <= avail + 0.5) cur += 9 + x
        else {
          greedy++
          cur = x
        }
      }
      expect(lines.length).toBe(greedy)
    }
  })
})

// Cohesion review: the Disputed tag's pointer said `Rāhu and Ketu in gochara` (ASCII), a setting no screen names.
// U5 f1 item 4: the pointer is a path, `Settings › <group> › <label>`, as Yogas (`settingsSentence`), Library and
// PrepBrief write it; the comma join (`Settings: Transit (gocara), Rāhu and Ketu in gocara.`) read as a list wherever a
// group title holds commas of its own (`Dignity, aspects, Jaimini`). One path grammar in the app.
describe('the node rule’s Disputed title points at the setting as the Settings view names it', () => {
  it('names the group and the label from the catalogue, in IAST, as a › path', () => {
    const g = CALC_SETTING_GROUPS.find((x) => x.items.some((i) => i.technical.key === 'transits.gochara.nodes'))!
    const label = g.items.find((i) => i.technical.key === 'transits.gochara.nodes')!.label
    expect(label).toBe('Rāhu and Ketu in gocara')
    expect(settingPointer('transits.gochara.nodes')).toBe(`${g.title} › ${label}`)
    // a group title with commas stays one step of the path
    const commaGroup = CALC_SETTING_GROUPS.find((x) => x.title.includes(','))
    if (commaGroup) expect(settingPointer(commaGroup.items[0]!.technical.key)).toBe(`${commaGroup.title} › ${commaGroup.items[0]!.label}`)
    for (const n of ['asSun', 'asSaturn'] as const) {
      expect(nodeRuleTitle(n).endsWith(`Settings › ${g.title} › Rāhu and Ketu in gocara.`), n).toBe(true)
      expect(nodeRuleTitle(n), n).not.toMatch(/Settings:|, Rāhu and Ketu/)
      expect(nodeRuleTitle(n), n).not.toMatch(/gochara/)
    }
    expect(settingPointer('no.such.key')).toBe('')
  })
  // U5 f2 item 3: the Pañcāṅga foot's sunrise title read `Settings: Hindu (disc centre, no refraction)`, the retired form
  // naming an option value; it now ends `Settings › <group> › Sunrise definition.` from this pointer, so the key must hold.
  it('points at the sunrise definition the Pañcāṅga foot names', () => {
    const g = CALC_SETTING_GROUPS.find((x) => x.items.some((i) => i.technical.key === 'core.sunrise.definition'))!
    expect(g.items.find((i) => i.technical.key === 'core.sunrise.definition')!.label).toBe('Sunrise definition')
    expect(settingPointer('core.sunrise.definition')).toBe(`${g.title} › Sunrise definition`)
  })
})
